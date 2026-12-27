import type { SourceKind } from './ir.js';

/** 扩展名优先,内容嗅探兜底;qgz/zip 由 Task 4 的 qgis 适配器内部再细分。 */
export function detectSource(absPath: string, content: Buffer): SourceKind {
  const lower = absPath.toLowerCase();
  if (/\.(qgs|qgz|qml|qlr|qpt)$/.test(lower)) return 'qgis';
  if (/\.(lyrx|mapx|pagx|lpkx|mpkx)$/.test(lower)) return 'lyrx';
  if (/\.(aprx|mxd|lyr)$/.test(lower)) throw new Error('请先在 ArcGIS Pro 中导出 .lyrx 或 .mapx 文件。');
  if (lower.endsWith('.stylx')) return 'stylx';
  if (lower.endsWith('.sld') || lower.endsWith('.xml')) {
    if (looksLikeSld(content)) return 'sld';
    if (looksLikeQgs(content)) return 'qgis';
  }
  if (content.toString('utf8').includes('"layerDefinitions"')) return 'lyrx';
  if (looksLikeStyleJson(content)) return 'style';
  if (looksLikeSld(content)) return 'sld';
  if (looksLikeQgs(content)) return 'qgis';
  if (content.length >= 4 && content.subarray(0, 4).equals(Buffer.from([0x50, 0x4b, 0x03, 0x04]))) {
    return 'qgis';
  }
  throw new Error(`无法识别的输入格式: ${absPath}`);
}

function looksLikeStyleJson(content: Buffer): boolean {
  const text = content.toString('utf8');
  return text.includes('"layers"') && text.includes('"version"');
}

function looksLikeSld(content: Buffer): boolean {
  return content.toString('utf8').includes('StyledLayerDescriptor');
}

function looksLikeQgs(content: Buffer): boolean {
  return content.toString('utf8').includes('<qgis');
}
