import {strict as assert} from 'node:assert';
import {spawnSync} from 'node:child_process';
import {readFileSync, writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {diffCartography, lint, lintFile, parseCartography, resolveReferences} from '@mapseekai/cartography.md';
const make = (body, yaml='') => '---\nversion: "0.4.0"\nname: Test\n' + yaml + '\n---\n' + body;
const before = make('## Custom\nX\n## Custom\nY', 'custom: {}');
const after = make('## Custom\nZ\n## Custom\nY', 'custom: []');
const diff = diffCartography(before,after);
assert.deepEqual(diff.values.modified,['$.custom']);
assert.deepEqual(diff.sections.modified,['Custom']);
const duplicate = make('- ```\n\t{colors.bad}\n  ```\n\n## Overview\nA\n## Overview\nB');
assert.deepEqual(parseCartography(duplicate).sections.map(s=>s.line),[10,12]);
assert.equal(lint(duplicate).valid,false);
assert.ok(lint(make('See `a\n2. {colors.bad}`')).valid);
assert.equal(lint(make('## Col\u200bors <!-- note -->\nX','omitted: [Colors]')).valid,false);
assert.ok(lint(make('## Overview\nText','custom: {flag}')).valid);
assert.equal(lint(make('', '... # end')).valid,false);
assert.equal(lint(make('', 'colors:\n  ink: red\n  copy: |-\n    {colors.ink}')).valid,false);
const marker='{colors.ink}\n';
assert.equal(resolveReferences({colors:{ink:'red'},marker}).marker,marker);
assert.equal(lint(make('','colors: {ink: "rgb(1 2 3 4)"}')).valid,false);
assert.ok(lint(make('','colors: {ink: "rgb(1 2 3 / 50%)"}')).valid);
assert.ok(!lint(make('{typography.body.fontSize}','typography: {body: {fontFamily: Arial, fontSize: 12px}}')).findings.some(f=>f.ruleId==='unused-token'));
const bytes=Buffer.from(before);
bytes[bytes.indexOf('Test')]=0xff;
writeFileSync('invalid.md',bytes);
await assert.rejects(lintFile('invalid.md'), /UTF-8/i);
for (const args of [['lint','-'],['parse','invalid.md'],['diff','invalid.md','-']]) {
  const run=spawnSync('./node_modules/.bin/cartographymd',args,{input:bytes, encoding:'utf8'});
  assert.ifError(run.error);
  assert.equal(run.status,2,run.stderr);
  assert.match(run.stderr,/UTF-8/i);
}
for(const key of ['quiet-atlas','thematic-map','technical-network']){
  const doc=readFileSync(join(process.argv[2], 'examples', key, 'CARTOGRAPHY.md'),'utf8');
  assert.equal(lint(doc).valid,true);
}
console.log(process.version, 'repair checks, lintFile, lint/parse/diff and three examples PASS');
