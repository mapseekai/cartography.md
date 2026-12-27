import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { zipSync } from 'fflate';
import { describe, expect, it } from 'vitest';
import { runCli } from '../src/cli.js';
import { parseQgis } from '../src/adapters/qgis.js';
import { initializeDocument, VerificationError } from '../src/init.js';
import { emptyExtracted } from '../src/ir.js';
import { loadFixture, makeTempDir } from './helpers.js';

it('keeps long filters and never promotes a redacted rule to unconditional', () => {
  const filter = 'id IN (' + Array.from({ length: 600 }, (_, i) => i + 1000).join(',') + ')';
  const xml = `<qgis><renderer-v2 type="RuleRenderer"><rules>
    <rule filter="${filter}"><rule symbol="0"/></rule>
    <rule filter="password = secret" symbol="0"/>
  </rules><symbols><symbol type="line" name="0"><layer class="SimpleLine">
    <prop k="line_width" v="1"/>
  </layer></symbol></symbols></renderer-v2></qgis>`;
  const ir = parseQgis(Buffer.from(xml), 'rules.qml');
  expect(ir.bindings.map(item => item.expression)).toEqual([filter, filter, '[redacted filter]']);
  expect(ir.inventory.some(item => item.kind === 'rule' && item.status === 'unresolved')).toBe(true);
});

async function generate(file: string, source: string | Uint8Array) {
  const dir = makeTempDir();
  const input = join(dir, file);
  const output = join(dir, 'CARTOGRAPHY.md');
  const json = join(dir, 'INIT_REPORT.json');
  const md = join(dir, 'INIT_REPORT.md');
  writeFileSync(input, source);
  const code = await runCli(['--input', input, '--output', output, '--report', md, '--report-json', json]);
  return { code, input, output, json, md };
}

describe('GIS import evidence', () => {
  it('reports an unconvertible source without publishing an empty design', async () => {
    const source = JSON.stringify({ layerDefinitions: [{ name: 'a', renderer: { type: 'CIMUnknownRenderer' } }] });
    const { code, output, json, md } = await generate('a.lyrx', source);
    expect(code).toBe(1);
    expect(existsSync(output)).toBe(false);
    expect(readFileSync(md, 'utf8')).toContain('CIMUnknownRenderer');
    expect(JSON.parse(readFileSync(json, 'utf8'))).toMatchObject({
      validation: { status: 'failed' },
      statistics: { elements: 0 },
    });
    expect(await runCli(['--check-report', json])).toBe(1);
  });

  it('separates empty inputs from rejected inputs and keeps diagnostics', async () => {
    const empty = await generate('empty.lyrx', '{"layerDefinitions":[]}');
    expect(empty.code).toBe(1);
    expect(JSON.parse(readFileSync(empty.json, 'utf8')).validation.status).toBe('empty');
    const bad = await generate('broken.lyrx', '{');
    expect(bad.code).toBe(2);
    expect(JSON.parse(readFileSync(bad.json, 'utf8')).validation.status).toBe('parse-error');
    expect(await runCli(['--check-report', bad.json])).toBe(1);
  });

  it('retains source paths, symbol references and lint diagnostics on failure', () => {
    const ir = emptyExtracted({ kind: 'qgis' });
    ir.elements.push({ name: 'road', geometry: 'line', style: {}, scaleHints: [] });
    ir.inventory.push({ path: 'layer/1', kind: 'layer', status: 'approximated', elementIndices: [0] });
    expect.assertions(3);
    try {
      initializeDocument(ir, { sourceFile: 'empty-style.qgs' });
    } catch (error) {
      expect(error).toBeInstanceOf(VerificationError);
      if (!(error instanceof VerificationError)) throw error;
      expect(error.reportMarkdown).toContain('MapElement');
      expect(JSON.parse(error.reportJson).inventory).toContainEqual(
        expect.objectContaining({
          path: 'layer/1',
          symbolRefs: ['road'],
        }),
      );
    }
  });

  it('keeps archive members external and only reads an unambiguous document', async () => {
    const archive = zipSync({ 'main.qgs': loadFixture('qgis-min.qgs'), 'main.qgd': new Uint8Array([1]) });
    const result = await generate('main.qgz', archive);
    expect(result.code).toBe(0);
    const report = JSON.parse(readFileSync(result.json, 'utf8'));
    expect(report.source.sha256).toMatch(/^[a-f0-9]{64}$/);
    expect(report.inventory).toContainEqual(expect.objectContaining({ kind: 'archive-member', status: 'externalized' }));
    expect(readFileSync(result.output, 'utf8')).not.toContain('main.qgd');
    const ambiguous = zipSync({ 'a.qgs': loadFixture('qgis-min.qgs'), 'b.qgs': loadFixture('qgis-min.qgs') });
    expect((await generate('bad.qgz', ambiguous)).code).toBe(2);
  });

  it('recognizes CIM map documents and retains map context outside the design', async () => {
    const layer = JSON.parse(loadFixture('arcgis-min.lyrx').toString());
    const source = JSON.stringify({
      ...layer,
      type: 'CIMMapDocument',
      mapDefinition: { referenceScale: 12500, layers: ['CIMPATH=map/a.xml'] },
    });
    const result = await generate('base.mapx', source);
    expect(result.code).toBe(0);
    expect(readFileSync(result.json, 'utf8')).toContain('12500');
    expect(readFileSync(result.output, 'utf8')).not.toContain('CIMPATH');
  });

  it('rejects a missing inventory or malformed report and prevents path collisions', async () => {
    const result = await generate('roads.qgs', loadFixture('qgis-min.qgs'));
    const before = readFileSync(result.input);
    expect(await runCli(['--input', result.input, '--output', result.input])).toBe(2);
    expect(readFileSync(result.input)).toEqual(before);
    const report = JSON.parse(readFileSync(result.json, 'utf8'));
    report.inventory = [];
    writeFileSync(result.json, JSON.stringify(report));
    expect(await runCli(['--check-report', result.json])).not.toBe(0);
    writeFileSync(result.json, '{"bindings":[]}');
    expect(await runCli(['--check-report', result.json])).toBe(2);
  });
});

it('round-trips visual components without embedding the native program in the draft', async () => {
  const { code, output, json } = await generate('style.lyrx', loadFixture('arcgis-min.lyrx'));
  expect(code).toBe(0);
  const document = readFileSync(output, 'utf8');
  expect(document).toContain('composition:');
  expect(document).toContain('"cap":"round"');
  expect(document).not.toContain('CIMSolidStroke');
  expect(await runCli(['--check-report', json])).toBe(1);
  const report = JSON.parse(readFileSync(json, 'utf8'));
  for (const row of report.inventory) {
    if (row.status === 'approximated') row.triage = { decision: 'runtime', note: 'Match native cap on export' };
  }
  writeFileSync(json, JSON.stringify(report));
  expect(await runCli(['--check-report', json])).toBe(0);
});

it('extracts layout text design but leaves the map title and positions outside', async () => {
  const source =
    '<Composer><Composition><ComposerLabel labelText="PRIVATE_TITLE"><LabelFont description="Vera Sans,13,-1,0" style="Bold"/><FontColor red="0" green="0" blue="0"/></ComposerLabel></Composition></Composer>';
  const { code, output } = await generate('layout.qpt', source);
  expect(code).toBe(0);
  const text = readFileSync(output, 'utf8');
  expect(text).toContain('Vera Sans');
  expect(text).toContain('13pt');
  expect(text).not.toContain('PRIVATE_TITLE');
});

it('retains 3D surface colors but does not turn world distances into page points', async () => {
  const mesh = {
    type: 'CIMMeshSymbol',
    symbolLayers: [
      { type: 'CIMMaterialSymbolLayer', materialMode: 'Replace', color: { type: 'CIMRGBColor', values: [1, 2, 3, 100] } },
    ],
  };
  const line = {
    type: 'CIMLineSymbol',
    useRealWorldSymbolSizes: true,
    symbolLayers: [{ type: 'CIMSolidStroke', width: 23, color: { type: 'CIMRGBColor', values: [255, 0, 0, 100] } }],
  };
  const source = JSON.stringify({
    layerDefinitions: [mesh, line].map((symbol) => ({ renderer: { type: 'CIMSimpleRenderer', symbol } })),
  });
  const { output, json } = await generate('scene.lyrx', source);
  const doc = readFileSync(output, 'utf8');
  expect(doc).toContain('#010203');
  expect(doc).not.toContain('23pt');
  expect(readFileSync(json, 'utf8')).toContain('useRealWorldSymbolSizes');
});

it('reads QGIS material diffuse colors without inventing an extrusion or a texture', async () => {
  const source =
    '<qgis><projectlayers><maplayer type="vector"><layername>roof</layername><renderer-3d type="vector"><symbol type="polygon"><material diffuse="3,2,1,255" shininess="4"/></symbol></renderer-3d></maplayer></projectlayers></qgis>';
  const { output, code } = await generate('scene.qgs', source);
  expect(code).toBe(0);
  expect(readFileSync(output, 'utf8')).toContain('#030201');
});

it('preserves spaces in single and multi-valued classification keys', async () => {
  const xml =
    '<qgis><renderer-v2 type="categorizedSymbol" attr="kind"><categories><category symbol="0" value=" Oak "/><category symbol="0"><value value=" "/><value value=" Fir "/></category></categories><symbols><symbol type="line" name="0"><layer class="SimpleLine"><prop k="line_width" v="1"/></layer></symbol></symbols></renderer-v2></qgis>';
  const { json } = await generate('species.qml', xml);
  expect(JSON.parse(readFileSync(json, 'utf8')).bindings).toMatchObject([
    { condition: { values: [' Oak '] } },
    { condition: { values: [' ', ' Fir '] } },
  ]);
});

it('flags fieldless classes and preserves HSV percentages below two percent', async () => {
  const symbol = {
    type: 'CIMLineSymbol',
    symbolLayers: [{ type: 'CIMSolidStroke', width: 1, color: { type: 'CIMHSVColor', values: [0, 100, 1, 100] } }],
  };
  const layers = [
    { type: 'CIMClassBreaksRenderer', minimumBreak: 0, breaks: [{ upperBound: 2, symbol }] },
    { type: 'CIMUniqueValueRenderer', groups: [{ classes: [{ values: [{ fieldValues: ['Park'] }], symbol }] }] },
  ];
  const { output, json } = await generate(
    'no-fields.lyrx',
    JSON.stringify({ layerDefinitions: layers.map((renderer) => ({ renderer })) }),
  );
  expect(readFileSync(output, 'utf8')).toContain('#030000');
  const report = JSON.parse(readFileSync(json, 'utf8'));
  expect(report.inventory.filter((row: { status: string }) => row.status === 'unresolved')).toHaveLength(2);
  expect(report.bindings).toMatchObject([
    { expression: expect.stringMatching(/Unresolved/) },
    { expression: expect.stringMatching(/Unresolved/) },
  ]);
});
