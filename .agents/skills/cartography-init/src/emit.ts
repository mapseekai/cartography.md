import type { Consolidated, ConsolidatedElement, TypographyToken } from './consolidate.js';
import type { ExtractedStyle } from './ir.js';

type YamlScalar = string | number | boolean | null;
const dimensionMarker = Symbol('dimension');
interface YamlDimension {
  [dimensionMarker]: true;
  value: string;
}
type YamlValue = YamlScalar | YamlDimension | YamlValue[] | { [key: string]: YamlValue };

function formatDimension({ value, unit }: { value: number; unit: string }): YamlDimension {
  return { [dimensionMarker]: true, value: `${value}${unit}` };
}

function isDimension(value: YamlValue): value is YamlDimension {
  return typeof value === 'object' && value !== null && !Array.isArray(value) && dimensionMarker in value;
}

function quoted(value: string): string {
  return JSON.stringify(value);
}

/** Emits the intentionally small YAML subset used by CARTOGRAPHY.md front matter. */
function emitYaml(value: YamlValue, indent = 0): string[] {
  if (isDimension(value)) return [quoted(value.value)];
  if (Array.isArray(value)) return [`[${value.map(item => {
    if (isDimension(item)) return quoted(item.value);
    return JSON.stringify(item);
  }).join(', ')}]`];
  if (typeof value !== 'object' || value === null) return [JSON.stringify(value)];

  const lines: string[] = [];
  for (const [key, child] of Object.entries(value)) {
    const prefix = `${' '.repeat(indent)}${/^[A-Za-z_][A-Za-z0-9_-]*$/.test(key) && !/^(true|false|null)$/i.test(key) ? key : quoted(key)}:`;
    if (typeof child === 'object' && child !== null && !Array.isArray(child) && !isDimension(child)) {
      if (Object.keys(child).length === 0) lines.push(`${prefix} {}`);
      else lines.push(prefix, ...emitYaml(child, indent + 2));
    } else {
      lines.push(`${prefix} ${emitYaml(child, indent)[0]}`);
    }
  }
  return lines;
}

function typographyYaml(token: TypographyToken): YamlValue {
  const result = Object.assign({}, token as Record<string, YamlValue>);
  result.fontSize = formatDimension(token.fontSize);
  if (token.letterSpacing) result.letterSpacing = formatDimension(token.letterSpacing);
  if (typeof token.lineHeight === 'object') result.lineHeight = formatDimension(token.lineHeight);
  return result;
}

function elementYaml(element: ConsolidatedElement): YamlValue {
  const style: Record<string, YamlValue> = { geometry: element.geometry };
  for (const key of ['family', 'role', 'state', 'layerRole'] as const) {
    if (typeof element[key] === 'string') style[key] = element[key];
  }
  for (const [property, token] of Object.entries(element.style)) {
    if (Array.isArray(token)) style[property] = token;
    else if (token) {
      const group = property === 'typography' ? 'typography'
        : property === 'dash' ? 'dashes'
          : ['color', 'fillColor', 'strokeColor', 'outlineColor', 'casingColor', 'haloColor'].includes(property) ? 'colors'
            : ['strokeWidth', 'outlineWidth', 'casingWidth', 'haloWidth'].includes(property) ? 'widths'
              : property === 'size' ? 'sizes'
                : property === 'spacing' ? 'spacing'
              : ['opacity', 'fillOpacity', 'strokeOpacity'].includes(property) ? 'opacities'
                : null;
      style[property] = group ? `{${group}.${token}}` : token;
    }
  }

  if (element.composition) style.composition = element.composition;
  return style;
}

function section(title: string, body: string[]): string {
  return `## ${title}\n\n${body.join('\n')}`;
}

/**
 * Produces a self-contained CARTOGRAPHY.md draft from consolidated visual facts.
 * Runtime bindings and datasource identities deliberately remain out of the document.
 */
export function emitDocument(c: Consolidated, ir: ExtractedStyle, opts: { name: string; sourceFile: string }): string {
  const tokens: Record<string, YamlValue> = {version: '0.4.0', name: opts.name};
  if (Object.keys(c.tokens.colors).length) tokens.colors = c.tokens.colors;
  if (Object.keys(c.tokens.widths).length) {
    tokens.widths = Object.fromEntries(Object.entries(c.tokens.widths).map(([name, value]) => [name, formatDimension(value)]));
  }
  for (const group of ['sizes', 'spacing'] as const) {
    if (Object.keys(c.tokens[group]).length) tokens[group] = Object.fromEntries(Object.entries(c.tokens[group]).map(([name, value]) => [name, formatDimension(value)]));
  }
  if (Object.keys(c.tokens.dashes).length) {
    tokens.dashes = Object.fromEntries(Object.entries(c.tokens.dashes).map(([name, values]) => [name, values.map(formatDimension)]));
  }
  if (Object.keys(c.tokens.opacities).length) tokens.opacities = c.tokens.opacities;
  if (Object.keys(c.tokens.typography).length) {
    tokens.typography = Object.fromEntries(Object.entries(c.tokens.typography).map(([name, value]) => [name, typographyYaml(value)]));
  }

  tokens.elements = Object.fromEntries(c.elements.map(element => [element.name, elementYaml(element)]));
  const sections = [
    section('Overview', ['> TODO(agent): 说明稳定视觉身份、主题和适用边界。']),
    section('Colors', ['> TODO(agent): 说明颜色的稳定语义、禁用组合与冗余视觉通道。']),
    section('Typography & Labels', ['> TODO(agent): 说明标注层级、拥挤时的保留与舍弃顺序。']),
    section('Composition & Density', ['> TODO(agent): 说明主体、上下文、留白与密度取舍。']),
    section('Layering & Depth', ['> TODO(agent): 说明概念视觉层级与遮挡原则。']),
    section('Geometry & Symbols', [
      ...((ir.source.kind === 'stylx' || ir.source.kind === 'lyrx') && c.elements.some((element) => element.composition)
        ? [
            '组合样式与基础字段择一绘制。标记的 offsetX 沿局部横轴，正值向右，负值向左。offsetY 正值向上，负值向下。点和文字的基础 offset 表示横向偏移。geometry-normal 仅作用于所属几何，按有向路径的原始符号保留法向距离，反向或改变环方向时需核对偏移侧。沿线间距和晕线间距分别以所属图层为准。',
          ]
        : []),
      ...((ir.source.kind === 'stylx' || ir.source.kind === 'lyrx') && c.elements.some((element) => element.composition)
        ? [
            '局部绘图以原始 frame 和 artwork 为准。projection.scale 将局部坐标转为点，centerDelta 为未旋转、未应用锚点和偏移的主体中心相对框中心的差值。按 scaleArtwork 决定笔宽是否同比缩放。基础字段已换算，不再套用此变换。',
          ]
        : []),
      ...(ir.source.kind === 'qgis' && c.elements.some((element) => element.composition)
        ? [
            '基础样式与组合样式择一绘制。面边界 strokeWidth 取整支笔宽。点的 penWidth 表示原始居中画笔，outlineWidth 只取向外厚度。cosmetic 使用设备细线，no 关闭画笔。选择性遮罩只作用于报告中已解析的目标。',
          ]
        : []),
      '> TODO(agent): 说明符号家族；size 为旋转前主体长边。为非零 offset 定义参照、方向和正负含义，为 spacing 定义间距类型。',
    ]),
    section('Scale & Generalization', ['> TODO(agent): 指定基础表达所在阶段、overview / regional / local / detail 的 Token 替换与显隐、可变化属性及不变量。']),
    section('Map Elements', [
      ...c.elements.map(element => `### ${element.name}\n\n> TODO(agent): 确认用途、使用边界、family/role、状态冲突与尺度不变量。`),
      '> TODO(agent): 只有明确证据才能填写角色与状态；不按名称、颜色或排列推断。',
    ]),
    section("Do's and Don'ts", ['> TODO(agent): 说明最容易破坏视觉身份的错误；语义状态优先于操作反馈和装饰。']),
  ];
  return `---\n${emitYaml(tokens).join('\n')}\n---\n\n${sections.join('\n\n')}\n`;
}
