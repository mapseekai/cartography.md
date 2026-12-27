import { createHash } from 'node:crypto';
import { unzipSync } from 'fflate';
import { parseLyrx, parseStylx } from './adapters/arcgis.js';
import { parseQgis } from './adapters/qgis.js';
import type { ExtractedStyle, SourceKind, SourceRecord } from './ir.js';

function extractArchive(input: Buffer, kind: SourceKind, entries: SourceRecord[]): Buffer {
  const names: string[] = [];
  const documents = unzipSync(input, {
    filter(entry) {
      if (entry.name.endsWith('/')) return false;
      const selected = kind === 'qgis' ? /\.qgs$/i.test(entry.name) : /\.(lyrx|mapx|pagx)$/i.test(entry.name);
      if (selected) names.push(entry.name);
      entries.push({
        kind: 'archive-member', path: 'archive/' + entry.name,
        status: 'externalized', reason: selected ? '样式入口' : '辅助数据或资源保留在源归档中',
        metadata: { bytes: entry.originalSize },
      });
      return selected;
    },
  });
  if (kind === 'lyrx' && !names.length) {
    const json = unzipSync(input, { filter: entry => /\.json$/i.test(entry.name) });
    Object.assign(documents, json);
    names.push(...Object.keys(json));
  }
  const [name] = names;
  if (!name || names.length !== 1) throw new Error(`归档包含 ${names.length} 个候选文档，请单独导入目标样式文件。`);
  return Buffer.from(documents[name]!);
}

function parseCim(input: Buffer, file: string): ExtractedStyle {
  const text = new TextDecoder('utf-8', { fatal: true }).decode(input);
  const doc: unknown = JSON.parse(text);
  if (!doc || typeof doc !== 'object' || !('layerDefinitions' in doc) || !Array.isArray(doc.layerDefinitions)) {
    throw new Error('CIM 文档缺少 layerDefinitions。');
  }
  const ir = parseLyrx(Buffer.from(text), file);
  const map = 'mapDefinition' in doc ? doc.mapDefinition : undefined;
  if (map && typeof map === 'object') {
    const scale = 'referenceScale' in map ? map.referenceScale : undefined;
    if (typeof scale === 'number' && scale > 0) ir.scaleHints.push({ fact: 'referenceScale ' + scale });
    ir.inventory.push({
      kind: 'map', path: 'mapDefinition', status: 'externalized',
      reason: '原生地图设置和图层顺序保留在源文件',
      metadata: { referenceScale: scale, layerOrder: 'layers' in map ? map.layers : [] },
    });
  }
  for (const key of ['layoutDefinition', 'mapDefinitions', 'standaloneTableDefinitions']) {
    if (Object.hasOwn(doc, key)) ir.inventory.push({ path: key, kind: key, status: 'externalized', reason: '保留原生工程配置' });
  }
  return ir;
}

export function parseDesktop(kind: 'qgis' | 'lyrx' | 'stylx', input: Buffer, file: string): ExtractedStyle {
  const members: SourceRecord[] = [];
  const archived = input.subarray(0, 4).equals(Buffer.from([80, 75, 3, 4]));
  const data = archived && kind !== 'stylx' ? extractArchive(input, kind, members) : input;
  const ir = kind === 'qgis' ? parseQgis(data, file) : kind === 'stylx' ? parseStylx(data, file) : parseCim(data, file);
  ir.source.sha256 = createHash('sha256').update(input).digest('hex');
  ir.inventory = [...members, ...ir.inventory];
  return ir;
}
