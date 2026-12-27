import {spawnSync, type SpawnSyncReturns} from 'node:child_process';
import {afterAll, describe, expect, it} from 'vitest';
import {mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';

const cli = fileURLToPath(new URL('../cli.ts', import.meta.url));
const directory = mkdtempSync(join(tmpdir(), 'cartography-cli-'));
const file = join(directory, 'CARTOGRAPHY.md');
const document = '---\nversion: "0.4.0"\nname: CLI test\n---\n\n## Overview\n\nTest.\n';
writeFileSync(file, document);
function run(args: string[], input?: string | Buffer): SpawnSyncReturns<string> {
  const result = spawnSync(process.execPath, ['--import', 'tsx', cli, ...args], {
    cwd: fileURLToPath(new URL('../../', import.meta.url)), encoding: 'utf8', input, timeout: 25_000,
  });
  if (result.error) throw result.error;
  return result;
}

describe('lint CLI', {timeout: 30_000}, () => {
  it('rejects invalid UTF-8 in files and stdin without accepting replacement text', () => {
    const badFile = join(directory, 'bad-encoding.md');
    const bytes = Buffer.from(document);
    bytes[bytes.indexOf('CLI test')] = 0xff;
    writeFileSync(badFile, bytes);
    for (const result of [run(['lint', badFile]), run(['lint', '-'], bytes)]) {
      expect(result.status).toBe(2);
      expect(result.stderr).toMatch(/UTF-8/i);
      expect(result.stdout).toBe('');
    }
    expect(run(['lint', '-'], document.replace('CLI test', 'CLI \uFFFD')).status).toBe(0);
  });

  it('preserves an initial BOM for the parser to diagnose', () => {
    const result = run(['lint', '-'], '\uFEFF' + document);
    expect(result.status).toBe(1);
    expect(JSON.parse(result.stdout).findings).toContainEqual(expect.objectContaining({ruleId: 'yaml-bom-prohibited'}));
  });

  it('prints a JSON lint report', () => expect(JSON.parse(run(['lint', file]).stdout)).toMatchObject({valid: true}));
  it('reads a document from stdin', () => expect(JSON.parse(run(['lint', '-'], document).stdout)).toMatchObject({valid: true}));
  it('applies strict to stdin', () => expect(JSON.parse(run(['lint', '-', '--strict'], document).stdout)).toMatchObject({strict: true}));
  it('prints text reports', () => expect(run(['lint', '-', '--format', 'text'], document).stdout).toContain('CARTOGRAPHY.md validation:'));
  it('rejects a bare dash after a file', () => expect(run(['lint', file, '-']).status).toBe(2));
  it('rejects no-strict', () => expect(run(['lint', file, '--no-strict']).status).toBe(2));
  it('rejects unknown short options', () => expect(run(['lint', file, '-v']).status).toBe(2));
  it('accepts lint options around positional input', () => {
    expect(run(['lint', '--format', 'text', file, '--strict']).status).toBe(0);
    expect(run(['lint', file, '--strict', '--format=text']).status).toBe(0);
  });
});

it('prints the specification or writes it to the requested file', {timeout: 30_000}, () => {
  const expected = readFileSync(new URL('../../../../docs/spec.md', import.meta.url), 'utf8');
  const output = join(directory, 'spec.md');
  expect(run(['spec'])).toMatchObject({status: 0, stdout: expected});
  expect(run(['spec', '--output', output])).toMatchObject({status: 0, stdout: ''});
  expect(readFileSync(output, 'utf8')).toBe(expected);
});

afterAll(() => rmSync(directory, {recursive: true, force: true}));
