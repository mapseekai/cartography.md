import type { DimensionUnit, BindingItem, ExtractedElement, ExtractedStyle, SourceRecord } from '#src/ir';

export type XmlNode = Record<string, unknown>;

export interface Scope {
  ir: ExtractedStyle;
  path: string;
  name: string;
  family?: string;
  enabled: boolean;
  opacity?: number;
  visible?: boolean;
}

export function isNode(value: unknown): value is XmlNode {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function nodes(value: unknown): XmlNode[] {
  return (Array.isArray(value) ? value : [value]).filter(isNode);
}

export function first(value: unknown): XmlNode | undefined {
  return nodes(value)[0];
}

export function descendants(node: XmlNode | undefined, tag: string): XmlNode[] {
  if (!node) return [];
  const result = nodes(node[tag]);
  for (const value of Object.values(node)) {
    for (const child of nodes(value)) result.push(...descendants(child, tag));
  }
  return result;
}

export function text(value: unknown): string | undefined {
  if (isNode(value)) return text(value['#text']);
  if (typeof value !== 'string' && typeof value !== 'number') return;
  const trimmed = String(value).trim();
  if (trimmed) return trimmed;
}

export function attr(node: XmlNode | undefined, key: string): string | undefined {
  return text(node && node['@_' + key]);
}

export function attrs(node: XmlNode): Record<string, string> {
  return Object.fromEntries(
    Object.entries(node)
      .filter(
        ([key, value]) =>
          key.startsWith('@_') &&
          typeof value === 'string' &&
          (key === '@_filter' || value.length <= 2048) &&
          !/(?:source|url|uri|password|authcfg|credential|secret|token|imageData|document|base64)/i.test(key) &&
          !/(?:base64:|password\s*=|https?:\/\/[^/\s]*@)/i.test(value),
      )
      .map(([key, value]) => [key.slice(2), String(value)]),
  );
}

export function numeric(value: unknown): number | undefined {
  const result = Number(text(value));
  if (Number.isFinite(result)) return result;
}

export function off(value: string | undefined): boolean {
  return /^(?:0|false|no|Qt::Unchecked|unchecked)$/i.test(value ?? '');
}

export function on(value: string | undefined): boolean {
  return /^(?:1|true|yes|Qt::Checked|checked)$/i.test(value ?? '');
}

export function enabled(node: XmlNode): boolean {
  return ['enabled', 'active', 'render', 'checkstate'].every((key) => !off(attr(node, key)));
}

export function record(
  scope: Scope,
  kind: string,
  status: SourceRecord['status'],
  reason: string,
  metadata?: Record<string, unknown>,
): SourceRecord {
  const row: SourceRecord = { path: scope.path, kind, status, reason, elementIndices: [] };
  if (metadata) row.metadata = metadata;
  scope.ir.inventory.push(row);
  if (status === 'unsupported' || status === 'unresolved') {
    scope.ir.skipped.push({ source: 'qgis', layer: scope.name, reason, detail: scope.path });
  }
  return row;
}

export function external(scope: Scope, node: XmlNode, keys: string[], reason: string): void {
  for (const key of keys) {
    if (typeof node[key] === 'undefined') continue;
    const values = Array.isArray(node[key]) ? node[key] : [node[key]];
    for (const [index, value] of values.entries()) {
      if (value === '') continue;
      const settings = isNode(value) ? attrs(value) : {};
      const visual = Object.fromEntries(
        Object.entries(settings).filter(([property]) =>
          /^(?:placement|placementFlags|priority|zIndex|offsetType|dist|distUnits|xOffset|yOffset|angleOffset|rotation|obstacle|obstacleFactor|obstacleType|displayAll|scaleMin|scaleMax|scaleVisibility|type|enabled|mode|shadowDraw|shadowRadius|shadowColor|shadowOpacity|shapeDraw|shapeType|shapeFillColor|shapeStrokeColor|drawCallout|allowDegradedPlacement|overlapHandling|labelPerPart|mergeLines|limitNumLabels|maxNumLabels)$/i.test(
            property,
          ),
        ),
      );
      if (key === 'text-mask') {
        for (const field of [
          'maskEnabled',
          'maskType',
          'maskJoinStyle',
          'maskSize',
          'maskSizeUnits',
          'maskOpacity',
          'maskedSymbolLayers',
        ]) {
          const setting = settings[field];
          if (typeof setting !== 'undefined') visual[field] = setting;
        }
      }
      record(
        Object.assign({}, scope, { path: scope.path + '/' + key + '[' + index + ']' }),
        key,
        'externalized',
        reason,
        visual,
      );
    }
  }
}

export function since(scope: Scope, start: number): number[] {
  return Array.from({ length: scope.ir.elements.length - start }, (_, offset) => start + offset);
}

export function bind(
  scope: Scope,
  kind: BindingItem['kind'],
  expression: string,
  elementIndices: number[],
  condition: Record<string, unknown>,
): void {
  const binding: BindingItem = {
    source: 'qgis',
    layer: scope.name,
    kind,
    expression,
    elementIndices,
    condition: Object.assign({ path: scope.path }, condition),
  };
  if (scope.family) binding.family = scope.family;
  scope.ir.bindings.push(binding);
}

export function overrides(scope: Scope, node: XmlNode, indices: number[]): void {
  for (const [index, option] of descendants(node, 'Option').entries()) {
    const values = new Map(nodes(option.Option).map((child) => [attr(child, 'name'), attr(child, 'value')]));
    if (!values.has('active')) continue;
    const expression =
      values.get('type') === '2' ? values.get('field') : (values.get('expression') ?? values.get('field'));
    const active = scope.enabled && on(values.get('active'));
    const target = Object.assign({}, scope, { path: scope.path + '/Option[' + index + ']' });
    const row = record(
      target,
      'override',
      active && !expression ? 'unresolved' : 'externalized',
      !active ? 'Disabled override' : expression ? 'Data-defined property' : 'Missing active field or expression',
      { property: attr(option, 'name'), active, type: values.get('type') },
    );
    if (active && expression) {
      row.elementIndices = indices;
      bind(target, 'field-override', expression, indices, { property: attr(option, 'name'), type: values.get('type') });
    }
  }
}

export function emit(scope: Scope, element: ExtractedElement): void {
  const { ir, name } = scope;
  if (scope.family) element.family = scope.family;
  if (typeof scope.opacity !== 'undefined') element.style.opacity = (element.style.opacity ?? 1) * scope.opacity;
  ir.elements.push(element);
  const hint = { nameHint: name, usedBy: [name] };
  const style = element.style;
  for (const value of [
    style.fillColor,
    style.strokeColor,
    style.haloColor,
    style.casingColor,
    style.color,
    style.outlineColor,
  ]) {
    if (value) ir.colors.push(Object.assign({ value }, hint));
  }
  for (const value of [style.strokeWidth, style.casingWidth, style.haloWidth, style.outlineWidth]) {
    if (value) ir.widths.push(Object.assign({ value }, hint));
  }
  if (style.size) ir.sizes.push(Object.assign({ value: style.size }, hint));
  if (style.spacing) ir.spacing.push(Object.assign({ value: style.spacing }, hint));
  if (style.dash) ir.dashes.push(Object.assign({ pattern: style.dash }, hint));
  if (typeof style.opacity !== 'undefined') ir.opacities.push(Object.assign({ value: style.opacity }, hint));
  if (element.rawTypography) ir.typography.push(element.rawTypography);
}

export const units = new Map<string, DimensionUnit>([
  ['MM', 'mm'],
  ['Points', 'pt'],
  ['Point', 'pt'],
  ['Pixels', 'px'],
  ['Pixel', 'px'],
  ['Inches', 'in'],
  ['Inch', 'in'],
]);

export function color(raw: string | undefined): string | undefined {
  if (!raw) return;
  if (/^#[a-f0-9]{6}$/i.test(raw)) return raw;
  const parts = (raw.split(':', 1)[0] ?? '').split(',');
  if (parts.length < 3 || parts.length > 4 || parts.some((part) => !part.trim())) return;
  const values = parts.map(Number);
  if (!values.every((c) => Number.isInteger(c) && c >= 0 && c <= 255)) return;
  const [red, green, blue, alpha = 255] = values;
  if (alpha !== 255) return 'rgba(' + [red, green, blue, alpha / 255].join(', ') + ')';
  return (
    '#' +
    values
      .slice(0, 3)
      .map((channel) => channel.toString(16).padStart(2, '0'))
      .join('')
  );
}
