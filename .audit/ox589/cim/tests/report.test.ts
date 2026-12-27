import { describe, expect, it } from 'vitest';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { checkReportTriage, renderReportJson, renderReportMarkdown } from '#src/report';
import { consolidate } from '#src/consolidate';
import { parseSld } from '#src/adapters/sld';
import { parseStyleJson } from '#src/adapters/style-json';
import { initializeDocument } from '#src/init';
import { emptyExtracted, type ExtractedStyle } from '#src/ir';

function sampleIr(): ExtractedStyle {
  const ir = emptyExtracted({ kind: 'qgis', name: 'Demo' });
  ir.elements.push({ name: 'roads', geometry: 'line', family: 'roads', roleHint: 'primary', style: { strokeColor: '#dd8844' }, scaleHints: [] });
  ir.colors.push({ value: '#dd8844', nameHint: 'roads', usedBy: ['roads'] });
  ir.bindings.push({ source: 'qgis', layer: 'roads', family: 'roads', kind: 'filter', expression: '"highway" = \'primary\'' });
  ir.datasources.push({ source: 'qgis', layer: 'roads', identity: 'ogr:/data/roads.shp', providerType: 'ogr' });
  ir.unresolved.push({ topic: 'target tile source url/type', detail: 'QGIS 工程不含瓦片源定义' });
  ir.skipped.push({ source: 'qgis', layer: 'roads', reason: '嵌套符号层特效' });
  return ir;
}

const line = (color: string): string =>
  `<LineSymbolizer><Stroke><CssParameter name="stroke">${color}</CssParameter></Stroke></LineSymbolizer>`;
const zoom = (low: number, high: number): unknown[] => ['interpolate', ['linear'], ['zoom'], 5, low, 10, high];

describe('report', () => {
  it.each(['', '<Name>Road</Name>'])('keeps filters scoped to each SLD rule and symbolizer (%s)', name => {
    const rule = (kind: string, symbols: string): string =>
      `<Rule>${name}<Filter><PropertyIsEqualTo><PropertyName>kind</PropertyName><Literal>${kind}</Literal></PropertyIsEqualTo></Filter>${symbols}</Rule>`;
    const ir = parseSld(`<StyledLayerDescriptor>
      ${rule('river', line('#0000ff'))}
      ${rule('rail', '')}
      ${rule('road', line('#ff0000') + line('#ffffff'))}
    </StyledLayerDescriptor>`);
    const { reportJson, reportMarkdown, consolidated } = initializeDocument(ir, { sourceFile: 'rules.sld' });
    const { bindings } = JSON.parse(reportJson);
    const [river, road, casing] = consolidated.elements.map(element => element.name);
    expect(consolidated.elements).toHaveLength(3);
    expect(bindings).toMatchObject([{ symbolRef: river }, {}, { symbolRef: road }, { symbolRef: casing }]);
    expect(bindings[1]).not.toHaveProperty('symbolRef');
    for (const binding of bindings) expect(binding).not.toHaveProperty('elementIndices');
    expect(bindings[0].expression).toContain('river');
    expect(bindings[1].expression).toContain('rail');
    for (const binding of bindings.slice(2)) expect(binding.expression).toContain('road');
    for (const element of consolidated.elements) expect(reportMarkdown).toContain(`→ ${element.name}\n`);
  });

  it('keeps ambiguous name-only bindings unmatched even after three occurrences', () => {
    const ir = sampleIr();
    const [element] = ir.elements;
    if (!element) throw new Error('sample element missing');
    ir.elements.push(structuredClone(element), structuredClone(element));
    const json = JSON.parse(renderReportJson(ir, consolidate(ir)));
    expect(json.bindings[0]).not.toHaveProperty('symbolRef');
  });

  it('keeps population stops as data-driven evidence without reporting zoom levels', () => {
    const width = ['interpolate', ['linear'], ['get', 'population'], 100, 1, 5000, 4];
    const ir = parseStyleJson(JSON.stringify({ layers: [
      { id: 'roads', type: 'line', paint: { 'line-color': '#ffffff', 'line-width': width } },
    ] }));
    const { reportJson, reportMarkdown } = initializeDocument(ir, { sourceFile: 'style.json' });
    const report = JSON.parse(reportJson);
    expect(report.scaleHints).toEqual([]);
    expect(report.skipped).toContainEqual(expect.objectContaining({ detail: JSON.stringify(width) }));
    expect(reportMarkdown).not.toContain('zoom 5000');
  });

  it('reports each zoom fact once with the paint property unit', () => {
    const ir = parseStyleJson(JSON.stringify({ layers: [
      { id: 'roads', type: 'line', minzoom: 3, paint: {
        'line-color': '#ffffff', 'line-width': zoom(1, 4), 'line-opacity': zoom(0.2, 1),
      } },
      { id: 'rivers', type: 'line', minzoom: 3, paint: { 'line-color': '#0000ff' } },
    ] }));
    const { reportJson, reportMarkdown } = initializeDocument(ir, { sourceFile: 'style.json' });
    const facts = ['zoom 3 以上可见', 'zoom 5 时 1px,zoom 10 时 4px', 'zoom 5 时 0.2,zoom 10 时 1'];
    expect(JSON.parse(reportJson).scaleHints).toEqual(facts.map(fact => ({ fact })));
    for (const fact of facts) expect(reportMarkdown.split(fact)).toHaveLength(2);
  });

  it('json backfills symbolRef from the name map', () => {
    const ir = sampleIr();
    const json = JSON.parse(renderReportJson(ir, consolidate(ir)));
    expect(json.bindings[0].symbolRef).toBe('roads');
    expect(json.datasources[0].identity).toContain('ogr:');
    expect(json.unresolved).toHaveLength(1);
  });

  it('overwrites an existing symbolRef with the consolidated name', () => {
    const ir = sampleIr();
    const [binding] = ir.bindings;
    if (!binding) throw new Error('sample binding missing');
    binding.symbolRef = 'outdated-roads';
    const consolidated = consolidate(ir);
    consolidated.nameMap.set('roads', 'different');

    const json = JSON.parse(renderReportJson(ir, consolidated));
    expect(json.bindings[0].symbolRef).toBe('different');
  });

  it('markdown lists skipped and a next-steps checklist', () => {
    const md = renderReportMarkdown(sampleIr(), consolidate(sampleIr()));
    expect(md).toContain('嵌套符号层特效');
    expect(md).toContain('bindings');
    expect(md).toContain('补写');
  });

  it.each(['prose', 'runtime', 'discard'])('checkReportTriage accepts the %s decision', decision => {
    const dir = mkdtempSync(path.join(tmpdir(), 'report-'));
    const file = path.join(dir, 'INIT_REPORT.json');
    const ir = sampleIr();
    const triaged = JSON.parse(renderReportJson(ir, consolidate(ir)));
    triaged.bindings[0].triage = { decision, note: '已分诊' };
    writeFileSync(file, JSON.stringify(triaged, null, 2));

    expect(checkReportTriage(file)).toEqual({ ok: true, pending: [] });
  });

  it('checkReportTriage keeps bindings with an invalid decision pending', () => {
    const dir = mkdtempSync(path.join(tmpdir(), 'report-'));
    const file = path.join(dir, 'INIT_REPORT.json');
    const ir = sampleIr();
    const triaged = JSON.parse(renderReportJson(ir, consolidate(ir)));
    triaged.bindings[0].triage = { decision: 'anything', note: '垃圾值' };
    writeFileSync(file, JSON.stringify(triaged, null, 2));

    expect(checkReportTriage(file)).toEqual({
      ok: false,
      pending: ['roads+"highway" = \'primary\''],
    });
  });
});
