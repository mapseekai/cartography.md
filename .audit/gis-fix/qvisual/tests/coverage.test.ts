import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { zipSync } from 'fflate';
import { describe, expect, it } from 'vitest';
import { runCli } from '../src/cli.js';
import { initializeDocument, VerificationError } from '../src/init.js';
import { emptyExtracted } from '../src/ir.js';
import { loadFixture, makeTempDir } from './helpers.js';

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
      validation: { status: 'failed' }, statistics: { elements: 0 },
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
      expect(JSON.parse(error.reportJson).inventory).toContainEqual(expect.objectContaining({
        path: 'layer/1', symbolRefs: ['road'],
      }));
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
    const source = JSON.stringify({ ...layer, type: 'CIMMapDocument', mapDefinition: { referenceScale: 12500, layers: ['CIMPATH=map/a.xml'] } });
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
