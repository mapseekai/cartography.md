// Run after pnpm build with node --import ./packages/cli/node_modules/tsx/dist/loader.mjs .audit/review-cases.mjs
import {strict as assert} from 'node:assert';
import {spawnSync} from 'node:child_process';
import {mkdtemp, rm, writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {create} from '../.agents/skills/data-profile/node_modules/@mapbox/mvt-fixtures/index.js';
import {parseSld} from '../.agents/skills/cartography-init/src/adapters/sld.ts';
import {parseStyleJson} from '../.agents/skills/cartography-init/src/adapters/style-json.ts';
import {initializeDocument} from '../.agents/skills/cartography-init/src/init.ts';
import {generateProfile} from '../.agents/skills/data-profile/src/generate.ts';
import {tileCandidates} from '../.agents/skills/data-profile/src/sampling.ts';
import {discoverStyle} from '../.agents/skills/data-profile/src/style.ts';
import {diffCartography, lint} from '../packages/cli/dist/api.js';

const document = (yaml = '', body = '## Overview\nText') =>
  '---\nversion: "0.4.0"\nname: Road\n' + yaml + '\n---\n' + body + '\n';
const observations = [];
async function withTempDir(run) {
  const dir = await mkdtemp(join(tmpdir(), 'cartography-review-'));
  try { return await run(dir); }
  finally { await rm(dir, {recursive: true, force: true}); }
}
function record(id, observed, problem) {
  observations.push({id, problem, observed});
}
const control = lint(document());
assert.equal(control.valid, true);
assert.equal(lint(document('', '## Overview\nX\n## Overview\nY')).valid, false);
assert.deepEqual(diffCartography(document(), document('', '## Overview\nNew')).sections.modified, ['Overview']);

const before = document('', '## Custom\nX\n## Custom\nY');
const after = before.replace('\nX\n', '\nZ\n');
assert.ok(lint(before).valid && lint(after).valid);
const repeated = diffCartography(before, after).sections;
const empty = diffCartography(document('custom: {}'), document('custom: []')).values;
record('R01', {repeated, empty}, !repeated.modified.includes('Custom') || !empty.modified.includes('$.custom'));

const fence = '\x60\x60\x60';
const swallowed = lint(document('', fence + 'html\n<!--\n' + fence + '\n## Overview\nX\n## Overview\nY'));
const heading = lint(document('omitted: [Colors]', '## Colors <!-- note -->\nX'));
record('R02', {sections: swallowed.sections, valid: swallowed.valid, omittedConflictValid: heading.valid},
  swallowed.valid || heading.valid);

const rule = (kind, color) => '<Rule><Filter><PropertyIsEqualTo><PropertyName>kind</PropertyName><Literal>' +
  kind + '</Literal></PropertyIsEqualTo></Filter><LineSymbolizer><Stroke><CssParameter name="stroke">' +
  color + '</CssParameter></Stroke></LineSymbolizer></Rule>';
const sld = '<StyledLayerDescriptor><NamedLayer><UserStyle><FeatureTypeStyle>' +
  rule('river', '#0000ff') + rule('road', '#ff0000') +
  '</FeatureTypeStyle></UserStyle></NamedLayer></StyledLayerDescriptor>';
const converted = initializeDocument(parseSld(sld), {sourceFile: 'two.sld'});
const bindings = JSON.parse(converted.reportJson).bindings;
const symbols = converted.consolidated.elements.map(({name}) => name);
assert.equal(symbols.length, 2);
assert.equal(bindings.length, 2);
record('R03', {symbols, bindings}, bindings[0].symbolRef === bindings[1].symbolRef);

const observedAt = '2026-08-29T00:00:00Z';
const options = {observedAt, tileTemplate: './tiles/{z}/{x}/{y}.pbf', bounds: [-180,-85,180,85], maxRequests: 24};
const point = (name) => create({layers: [{version: 2, name, keys: [], values: [], extent: 4096,
  features: [{id: 1, tags: [], type: 1, geometry: [9, 50, 34]}]}]}).buffer;
const sample = async (zooms, fetchTile) => generateProfile({...options, zooms}, {fetchTile});
const byZoom = async ({z}) => point(z === 4 ? 'land' : 'poi');
assert.ok((await sample([12], byZoom)).sources.default.layers.poi);
const mixed = await sample([4, 12], byZoom);
const layers = Object.keys(mixed.sources.default.layers);
const {requested, decoded, stopReason} = mixed.sampling;
const local = await withTempDir(async dir => {
  const tileTemplate = join(dir, '{z}-{x}-{y}.pbf');
  const zooms = [4, 12];
  const candidates = tileCandidates(options.bounds, zooms);
  for (const {z,x,y} of candidates) {
    await writeFile(join(dir, z+'-'+x+'-'+y+'.pbf'), await byZoom({z}));
  }
  const control = await generateProfile({...options, tileTemplate, zooms:[12]});
  assert.ok(control.sources.default.layers.poi);
  const profile = await generateProfile({...options, tileTemplate, zooms});
  const {requested, decoded, stopReason, coordinates} = profile.sampling;
  return {available:candidates.length, layers:Object.keys(profile.sources.default.layers),
    requested, decoded, stopReason, observedZooms:[...new Set(coordinates.map(c=>c.z))],
    unresolved:profile.unresolved.map(u=>u.code)};
});
record('R04', {injected:{layers, requested, decoded, stopReason, unresolved: mixed.unresolved},local},
  !local.layers.includes('poi') && local.unresolved.length === 0);

const quoted = lint(document('', '> ' + fence + '\n> {colors.bad}\n> ' + fence));
const multiline = lint(document('', 'See \x60a\n{colors.bad}\x60'));
record('R05', {blockQuoteValid: quoted.valid, codeSpanValid: multiline.valid}, !quoted.valid || !multiline.valid);

const curved = lint(document('omitted: ["Do’s and Don’ts"]'));
const duplicate = lint(document('', '## Do’s and Don’ts\nX\n## Dos and Donts\nY'));
const invisible = lint(document('omitted: [Colors]', '## Col\u200bors\nX'));
record('R06', {omittedValid: curved.valid, duplicateValid: duplicate.valid, invisibleValid: invisible.valid},
  !curved.valid || duplicate.valid || invisible.valid);

const block = lint(document('colors:\n  ink: red\n  copy: |-\n    {colors.ink}'));
const flow = lint(document('custom: {flag}'));
const end = lint(document('... # end'));
record('R07', {blockValid: block.valid, flowValid: flow.valid, endMarkerValid: end.valid},
  block.valid || !flow.valid || end.valid);

const marker = lint(document('colors: {ink: red}\ncustom: {marker: "{colors.ink}\n"}'.replace('}\n"', '}\\n"')));
record('R08', {valid: marker.valid, marker: marker.resolved?.custom?.marker}, marker.valid);
const rgb = ['rgb(1 2 3 4)', 'rgb(1, 2 3)'].filter((value) => lint(document('colors: {ink: "' + value + '"}')).valid);
record('R09', {accepted: rgb}, rgb.length > 0);

const invalidBytes = Buffer.concat([Buffer.from('---\nversion: "0.4.0"\nname: Road\ndescription: abc'),
  Buffer.from([255]), Buffer.from('\n---\n## Overview\nX\n')]);
const result = spawnSync(process.execPath, ['packages/cli/dist/cli.js','lint','-'], {input: invalidBytes, encoding: 'utf8'});
assert.ifError(result.error);
const disk = await withTempDir(async dir => {
  const path = join(dir, 'CARTOGRAPHY.md');
  await writeFile(path,invalidBytes);
  const check = spawnSync(process.execPath, ['packages/cli/dist/cli.js','lint',path], {encoding:'utf8'});
  assert.ifError(check.error);
  return {status:check.status,replacement:check.stdout.includes('abc�')};
});
record('R10', {stdin:{status: result.status, replacement: result.stdout.includes('abc�')},disk},
  result.status === 0 || disk.status === 0);

let sourceNames;
try {
  const fake = await generateProfile({observedAt, tileJsonPath: 'empty.json'}, {readText: async () => '{}'});
  sourceNames = Object.keys(fake.sources);
} catch (error) {
  if (!error.message.includes('usable profile evidence')) throw error;
}
record('R11', {sourceNames}, sourceNames !== undefined);
const noFeatures = await sample([0], async () => new Uint8Array());
record('R12', {sampling: noFeatures.sampling, unresolved: noFeatures.unresolved}, noFeatures.unresolved.length === 0);

const style = {version: 8, sources: {roads: {type:'vector'}}, layers: [{id:'road', type:'line', source:'roads',
  'source-layer':'lines', paint: {'line-color':'#ffffff',
    'line-width':['interpolate',['linear'],['get','population'],100,1,5000,4]}}]};
const hints = JSON.parse(initializeDocument(parseStyleJson(JSON.stringify(style)), {sourceFile:'style.json'}).reportJson).scaleHints;
record('R13', hints, hints.some(({fact}) => fact.includes('zoom 5000')));

const pointStyle = {version:8, sources:{cities:{type:'vector',tiles:['https://example.org/{z}/{x}/{y}.pbf']}},
  layers:[{id:'cities',type:'circle',source:'cities','source-layer':'place', filter:['==','$type','Point'],
    paint:{'circle-color':['get','color',['literal',{color:'#fff'}]], 'circle-radius':['get','radius']}}]};
const fields = Object.keys(discoverStyle(pointStyle,'style.json').sources.cities.layers.place.fields);
assert.ok(fields.includes('radius'));
record('R14', fields, fields.includes('$type') || fields.includes('color'));
const font = lint(document('typography: {body: {fontFamily: Arial, fontSize: 12px}}', '## Overview\n{typography.body.fontSize}'));
assert.ok(font.valid);
const unused = font.findings.filter(({ruleId}) => ruleId === 'unused-token').map(({path}) => path);
record('R15', unused, unused.includes('typography.body'));
assert.equal(observations.length, 15);
console.log(JSON.stringify(observations, null, 2));
