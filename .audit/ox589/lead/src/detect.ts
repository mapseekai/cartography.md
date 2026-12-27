import type { SourceKind } from './ir.js';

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
  if (/^\s*\{/.test(content.toString('utf8')) && /"layerDefinitions"\s*:/.test(content.toString('utf8'))) {
    const doc: unknown = JSON.parse(content.toString('utf8').replace(/^\uFEFF/, ''));
    if (doc && typeof doc === 'object' && 'layerDefinitions' in doc) return 'lyrx';
  }
  if (looksLikeStyleJson(content)) return 'style';
  if (looksLikeSld(content)) return 'sld';
  if (looksLikeQgs(content)) return 'qgis';
  if (content.length >= 4 && content.subarray(0, 4).equals(Buffer.from([0x50, 0x4b, 0x03, 0x04]))) {
    return 'qgis';
  }
  throw new Error(`无法识别的输入格式: ${absPath}`);
}
