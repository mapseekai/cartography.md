import { createHash } from 'node:crypto';
import { unzipSync } from 'fflate';
import { emptyExtracted, type ExtractedStyle } from './ir.js';

export function desktopStyle(kind: 'qgis' | 'lyrx' | 'stylx', name: string, input: Buffer): ExtractedStyle {
  const ir = emptyExtracted({ kind, name, sha256: createHash('sha256').update(input).digest('hex') });
  ir.unresolved.push(
    { topic: 'target tile source url/type', detail: '如需使用瓦片，请另行确认目标数据源' },
    { topic: 'crs/tiling', detail: '核对目标坐标参考与切片方案' },
    { topic: 'glyphs', detail: '核对目标字体供给' },
    { topic: 'sprites', detail: '核对目标图标资源' },
  );
  return ir;
}

export function readDesktopDocument(input: Buffer, ir: ExtractedStyle): string {
  const { kind } = ir.source;
  const entries = ir.inventory;
  const decoder = new TextDecoder('utf-8', { fatal: true });
  if (!input.subarray(0, 4).equals(Buffer.from([80, 75, 3, 4]))) return decoder.decode(input);
  const names: string[] = [];
  const documents = unzipSync(input, {
    filter(entry) {
      if (entry.name.endsWith('/')) return false;
      const selected = kind === 'qgis' ? /\.qgs$/i.test(entry.name) : /\.(lyrx|mapx|pagx)$/i.test(entry.name);
      if (selected) names.push(entry.name);
      entries.push({
        kind: 'archive-member',
        path: 'archive/' + entry.name,
        status: 'externalized',
        reason: selected ? '样式入口' : '辅助数据或资源保留在源归档中',
        metadata: { bytes: entry.originalSize },
      });
      return selected;
    },
  });
  if (kind === 'lyrx' && !names.length) {
    const json = unzipSync(input, { filter: (entry) => /\.json$/i.test(entry.name) });
    Object.assign(documents, json);
    names.push(...Object.keys(json));
  }
  const [name] = names;
  if (!name || names.length !== 1) throw new Error(`归档包含 ${names.length} 个候选文档，请单独导入目标样式文件。`);
  const data = documents[name];
  if (!data) throw new Error('归档中未找到入口文件。');
  return decoder.decode(data);
}
