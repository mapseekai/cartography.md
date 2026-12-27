import type { CoreStyleProps, Dimension, VisualPart, ExtractedType, Geometry } from '#src/ir';
import { visualPart } from './qgis-composition.js';
import {
  color,
  units,
  attr,
  attrs,
  emit,
  enabled,
  first,
  nodes,
  numeric,
  off,
  on,
  overrides,
  record,
  since,
  type Scope,
  type XmlNode,
} from './qgis-xml.js';

export function length(scope: Scope, raw: string | undefined, unitName = 'MM'): Dimension | undefined {
  if (typeof raw === 'undefined') return;
  const value = numeric(raw);
  const unit = units.get(unitName);
  if (typeof value === 'undefined' || (value < 0 && !scope.path.endsWith('/offset')) || !unit) {
    record(scope, 'dimension', 'unsupported', 'Invalid length or unsupported unit: ' + raw + ' ' + unitName);
    return;
  }
  return { value, unit };
}

export function opacity(scope: Scope, raw: string | undefined): number | undefined {
  if (typeof raw === 'undefined') return;
  const value = numeric(raw);
  if (typeof value !== 'undefined' && value >= 0 && value <= 1) return value;
  record(scope, 'opacity', 'unresolved', 'Expected opacity in [0,1]', { raw });
  return;
}

export function properties(node: XmlNode, scope: Scope): Map<string, string> {
  const values = new Map<string, string>();
  const conflicts = new Set<string>();
  function put(key: string | undefined, value: string | undefined): void {
    if (!key || typeof value === 'undefined') return;
    if (values.has(key) && values.get(key) !== value) conflicts.add(key);
    values.set(key, value);
  }
  for (const prop of nodes(node.prop)) put(attr(prop, 'k'), attr(prop, 'v'));
  for (const group of nodes(node.Option)) {
    for (const option of nodes(group.Option)) put(attr(option, 'name'), attr(option, 'value'));
  }
  if (conflicts.size)
    record(
      Object.assign({}, scope, { path: scope.path + '/properties' }),
      'property-conflict',
      'approximated',
      'Conflicting values, modern Option wins over prop: ' + [...conflicts].join(', '),
    );
  return values;
}

function lineDash(scope: Scope, props: Map<string, string>): Dimension[] | undefined {
  const dash = props.get('customdash');
  const flag = props.get('use_custom_dash');
  if (!on(flag) && !(typeof flag === 'undefined' && props.get('line_style') === 'dash' && dash)) return;
  const unit = props.get('customdash_unit') ?? 'MM';
  const mappedUnit = units.get(unit);
  const values = dash
    ? dash
        .trim()
        .split(/[;, ]+/)
        .map(Number)
    : [];
  if (
    !values.length ||
    values.length % 2 ||
    values.some((value) => !Number.isFinite(value) || value <= 0) ||
    !mappedUnit
  ) {
    record(
      Object.assign({}, scope, { path: scope.path + '/customdash' }),
      'dash',
      'unsupported',
      'Invalid dash or unsupported dash unit: ' + unit,
    );
    return;
  }
  return values.map((value) => ({ value, unit: mappedUnit }));
}

const patterns = new Map([
  ['LinePatternFill', 'line hatch'],
  ['PointPatternFill', 'point grid'],
  ['RandomMarkerFill', 'random markers'],
  ['CentroidFill', 'centroid marker'],
  ['GradientFill', 'gradient'],
  ['ShapeburstFill', 'boundary gradient'],
  ['SVGFill', 'vector texture'],
  ['RasterFill', 'image texture'],
  ['MarkerLine', 'repeated markers'],
  ['HashedLine', 'hatches'],
  ['GeometryGenerator', 'generated geometry'],
  ['InterpolatedLine', 'interpolated stroke'],
  ['RasterLine', 'image stroke'],
  ['Lineburst', 'gradient stroke'],
  ['ArrowLine', 'arrow'],
]);

type ColorKey = 'fillColor' | 'strokeColor' | 'outlineColor';
type MeasureKey = 'size' | 'spacing' | 'strokeWidth' | 'outlineWidth' | 'offset';

interface Paint {
  style: CoreStyleProps;
  setColor: (property: ColorKey, raw: string | undefined) => void;
  measure: (property: MeasureKey, key: string) => void;
}

function paint(scope: Scope, props: Map<string, string>): Paint {
  const style: CoreStyleProps = {};
  const setColor = (property: ColorKey, raw: string | undefined): void => {
    if (!raw) return;
    const value = color(raw);
    if (value) style[property] = value;
    else
      record(
        Object.assign({}, scope, { path: scope.path + '/' + property }),
        'color',
        'unsupported',
        'Unsupported QGIS color encoding',
      );
  };
  const measure = (property: MeasureKey, key: string): void => {
    const value = props.get(key);
    if (property === 'offset' && value && value.includes(',')) return;
    const result = length(Object.assign({}, scope, { path: scope.path + '/' + key }), value, props.get(key + '_unit'));
    if (result) style[property] = result;
  };
  return { style, setColor, measure };
}

const penPatterns = new Map([
  ['dash', [4, 2]],
  ['dot', [1, 2]],
  ['dash dot', [4, 2, 1, 2]],
  ['dash dot dot', [4, 2, 1, 2, 1, 2]],
]);

function linePaint(scope: Scope, props: Map<string, string>): CoreStyleProps {
  const { style, setColor, measure } = paint(scope, props);
  if (props.get('line_style') === 'no') return {};
  setColor('strokeColor', props.get('line_color') ?? props.get('color'));
  measure('strokeWidth', props.has('line_width') ? 'line_width' : 'width');
  if (numeric(props.get('offset')))
    record(
      Object.assign({}, scope, { path: scope.path + '/offset' }),
      'line-offset',
      'externalized',
      'Offset depends on source line direction',
      { value: props.get('offset'), unit: props.get('offset_unit') },
    );
  const dash = lineDash(scope, props);
  if (dash) style.dash = dash;
  else if (['dash', 'dot', 'dash dot', 'dash dot dot'].includes(props.get('line_style') ?? '')) {
    const preset = props.get('line_style') ?? '';
    style.pattern = preset + ' stroke';
    const width = style.strokeWidth;
    const factors = penPatterns.get(preset);
    if (
      width &&
      width.value > 0 &&
      factors &&
      !on(props.get('use_custom_dash')) &&
      factors.every((factor) => Number.isFinite(factor * width.value))
    )
      style.dash = factors.map((factor) => ({ value: width.value * factor, unit: width.unit }));
  }
  return style;
}

function shapePaint(scope: Scope, type: string, props: Map<string, string>): CoreStyleProps {
  const { style, setColor, measure } = paint(scope, props);

  if (props.get('style') !== 'no') setColor('fillColor', props.get('color') ?? props.get('fill_color'));
  if (props.get('outline_style') !== 'no') {
    setColor(
      type === 'SimpleFill' ? 'strokeColor' : 'outlineColor',
      props.get('outline_color') ?? props.get('color_border'),
    );
    measure(
      type === 'SimpleFill' ? 'strokeWidth' : 'outlineWidth',
      props.has('outline_width') ? 'outline_width' : 'width_border',
    );
  }
  if (type !== 'SimpleFill') {
    measure('size', 'size');
    const shape = props.get('name') ?? props.get('symbol_name');
    if (shape && /^[a-z][a-z0-9_ -]*$/i.test(shape)) style.symbol = shape;
  } else if (props.get('style') && !['no', 'solid'].includes(props.get('style') ?? '')) {
    style.pattern = 'hatch ' + props.get('style');
  }
  return style;
}

function visual(scope: Scope, type: string, props: Map<string, string>): CoreStyleProps {
  if (type === 'SimpleLine') return linePaint(scope, props);
  if (['SimpleFill', 'SimpleMarker', 'EllipseMarker'].includes(type)) return shapePaint(scope, type, props);
  const { style, setColor, measure } = paint(scope, props);
  if (['SvgMarker', 'RasterMarker', 'FontMarker', 'AnimatedMarker'].includes(type)) {
    style.symbol = type === 'SvgMarker' ? 'vector marker' : type === 'FontMarker' ? 'glyph marker' : 'image marker';
    measure('size', 'size');
    setColor('fillColor', props.get('color'));
    setColor('outlineColor', props.get('outline_color'));
    measure('outlineWidth', 'outline_width');
  } else {
    const pattern = patterns.get(type);
    if (pattern) style.pattern = pattern;
    if (type === 'LinePatternFill') {
      measure('spacing', 'distance');
      measure('strokeWidth', 'line_width');
      setColor('strokeColor', props.get('color'));
    } else if (type === 'MarkerLine') measure('spacing', 'interval');
    else if (type === 'GradientFill' || type === 'ShapeburstFill') setColor('fillColor', props.get('color'));
  }
  return style;
}

function casedLine(base: CoreStyleProps, top: CoreStyleProps): CoreStyleProps | undefined {
  if (!base.strokeColor || base.dash || base.pattern) return;
  if (
    [base, top].some(
      (s) =>
        s.composition &&
        s.composition.some(
          (p) => (typeof p.offset === 'string' && !/^0(?:pt|mm|px|cm|in)$/.test(p.offset)) || p.effects || p.inside,
        ),
    )
  )
    return;
  if ((base.offset && base.offset.value) || (top.offset && top.offset.value)) return;
  const outer = base.strokeWidth;
  const inner = top.strokeWidth;
  if (!outer || !inner || outer.unit !== inner.unit || outer.value <= inner.value) return;
  return Object.assign({}, top, {
    casingWidth: { value: (outer.value - inner.value) / 2, unit: inner.unit },
    casingColor: base.strokeColor,
  });
}

function combine(parts: CoreStyleProps[], geometry: Geometry): CoreStyleProps {
  const [base, top] = parts;
  if (geometry === 'line' && parts.length === 2 && base && top) {
    const line = casedLine(base, top);
    if (line) return line;
  }
  const style: CoreStyleProps = {};
  const names: string[] = [];
  for (const part of parts) {
    if (part.pattern) names.push(part.pattern);
    if (part.strokeColor || part.strokeWidth) {
      delete style.strokeColor;
      delete style.strokeWidth;
      delete style.dash;
    }
    Object.assign(style, part);
  }
  if (names.length) style.pattern = names.join(' + ');
  const intervals = new Set(
    parts.flatMap((p) => (p.spacing ? [[p.pattern, p.spacing.value, p.spacing.unit].join('/')] : [])),
  );
  if (intervals.size > 1) delete style.spacing;
  return style;
}

function recordAsset(target: Scope, type: string, props: Map<string, string>): void {
  const asset = props.get('name') ?? props.get('imageFile') ?? props.get('svgFile');
  if (asset && ['SvgMarker', 'RasterMarker', 'AnimatedMarker', 'SVGFill', 'RasterFill'].includes(type)) {
    const simpleName = asset.split(/[\\/]/).at(-1);
    let file: string | undefined;
    if (simpleName && /^[a-zA-Z0-9_. -]{1,128}\.(?:svg|png|jpe?g|gif|webp)$/i.test(simpleName)) file = simpleName;
    record(
      Object.assign({}, target, { path: target.path + '/asset' }),
      'symbol-asset',
      'externalized',
      'External or embedded marker resource',
      { file },
    );
  }
}

const flatFillKeys = new Set([
  'style',
  'color',
  'outline_style',
  'outline_color',
  'outline_width',
  'outline_width_unit',
  'joinstyle',
  'offset',
  'offset_unit',
  'offset_map_unit_scale',
  'border_width_map_unit_scale',
]);

function completeFill(layer: XmlNode, props: Map<string, string>, style: CoreStyleProps): boolean {
  if (layer.effect || layer.data_defined_properties || (attr(layer, 'pass') ?? '0') !== '0') return false;
  for (const [key, value] of props) {
    if (!flatFillKeys.has(key)) return false;
    if (key.endsWith('_map_unit_scale') && !/^(?:3x:)?0,0,0,0,0,0$/.test(value)) return false;
  }
  return (
    props.get('style') === 'solid' &&
    !!style.fillColor &&
    props.get('outline_style') === 'solid' &&
    !!style.strokeColor &&
    !!style.strokeWidth &&
    style.strokeWidth.value > 0 &&
    ['bevel', 'round', 'miter'].includes(props.get('joinstyle') ?? '') &&
    props.get('offset') === '0,0' &&
    units.has(props.get('offset_unit') ?? 'MM')
  );
}

function recordLayer(
  target: Scope,
  layer: XmlNode,
  type: string,
  props: Map<string, string>,
  nested: XmlNode[],
  style: CoreStyleProps,
): ReturnType<typeof record> {
  const metadata = {
    class: type,
    id: attr(layer, 'id'),
    pass: attr(layer, 'pass'),
    enabled: target.enabled,
    properties: [...props.keys()],
    angle: props.get('angle'),
    join: props.get('joinstyle'),
    cap: props.get('capstyle'),
    rotation: props.get('rotation'),
  };
  const simpleLine =
    type === 'SimpleLine' &&
    !nested.length &&
    typeof layer.effect === 'undefined' &&
    (!props.has('line_style') || props.get('line_style') === 'solid') &&
    [...props.keys()].every((key) => ['line_color', 'line_width', 'line_width_unit', 'line_style'].includes(key));
  const row = record(
    target,
    'symbol-layer',
    !target.enabled ? 'externalized' : Object.keys(style).length || nested.length ? 'approximated' : 'unsupported',
    !target.enabled
      ? 'Disabled symbol layer'
      : 'QGIS ' + type + ' — native placement, joins, effects and drawing order require source review',
    metadata,
  );
  if (
    simpleLine &&
    row.status === 'approximated' &&
    style.strokeColor &&
    style.strokeWidth &&
    style.strokeWidth.value > 0
  ) {
    row.status = 'preserved';
    row.reason = 'Solid stroke color and width';
  }
  if (type === 'SimpleFill' && row.status === 'approximated' && !nested.length && completeFill(layer, props, style)) {
    row.status = 'preserved';
    row.reason = 'Solid fill, outline, join and zero offset retained in composition';
  }
  return row;
}

type SymbolReader = (scope: Scope, symbol: XmlNode) => { geometry: Geometry; style: CoreStyleProps } | undefined;

function nestedParts(
  target: Scope,
  nested: XmlNode[],
  geometry: Geometry,
  type: string,
  style: CoreStyleProps,
  parseSymbol: SymbolReader,
): VisualPart[] {
  const inner: VisualPart[] = [];
  for (const [childIndex, child] of nested.entries()) {
    const sub = parseSymbol(Object.assign({}, target, { path: target.path + '/symbol[' + childIndex + ']' }), child);
    if (!sub || !target.enabled) continue;
    if (sub.style.composition) inner.push(...sub.style.composition);
    if (sub.geometry === 'line' && geometry === 'polygon' && type === 'SimpleFill') Object.assign(style, sub.style);
    else if (sub.geometry === 'line' && type === 'LinePatternFill') {
      if (sub.style.strokeColor) style.strokeColor = sub.style.strokeColor;
      if (sub.style.strokeWidth) style.strokeWidth = sub.style.strokeWidth;
    } else if (sub.geometry === 'point' && patterns.has(type)) {
      if (sub.style.size) style.size = sub.style.size;
      if (sub.style.fillColor) style.color = sub.style.fillColor;
      if (sub.style.symbol) style.symbol = sub.style.symbol;
    }
  }
  return inner;
}

function layerStyle(
  scope: Scope,
  layer: XmlNode,
  geometry: Geometry,
  index: number,
  parseSymbol: SymbolReader,
): CoreStyleProps {
  const type = attr(layer, 'class') ?? 'unknown';
  const target = Object.assign({}, scope, {
    path: scope.path + '/layer[' + index + ']',
    enabled: scope.enabled && enabled(layer),
  });
  const props = properties(layer, target);
  const style = target.enabled ? visual(target, type, props) : {};
  const nested = nodes(layer.symbol);
  recordAsset(target, type, props);
  const row = recordLayer(target, layer, type, props, nested, style);
  const inner = nestedParts(target, nested, geometry, type, style, parseSymbol);
  if (target.enabled && nested.length && !Object.keys(style).length) {
    row.status = 'unsupported';
    row.reason = 'Nested symbol could not be mapped to ' + type;
  }
  if (target.enabled && Object.keys(style).length) {
    row.elementIndices = [scope.ir.elements.length];
    if (inner.length) style.composition = inner;
    style.composition = [visualPart(type, props, style, layer)];
    if (type === 'SimpleMarker' && props.get('outline_style') === 'solid' && style.outlineWidth)
      style.outlineWidth = { value: style.outlineWidth.value / 2, unit: style.outlineWidth.unit };
  }
  if (type === 'GeometryGenerator' && props.get('geometryModifier')) {
    scope.ir.bindings.push({
      source: 'qgis',
      layer: scope.name,
      kind: 'field-override',
      expression: props.get('geometryModifier') ?? '',
      elementIndices: row.elementIndices ?? [],
      condition: { path: scope.path, property: 'geometryModifier' },
    });
  }
  if (typeof layer.effect !== 'undefined')
    record(
      Object.assign({}, target, { path: target.path + '/effect' }),
      'effect',
      'externalized',
      'Native paint effect',
    );
  overrides(target, first(layer.data_defined_properties) ?? {}, row.elementIndices ?? []);
  return style;
}

const geometries = new Map<string, Geometry>([
  ['marker', 'point'],
  ['line', 'line'],
  ['fill', 'polygon'],
  ['hybrid', 'mixed'],
]);

function basicLine(geometry: Geometry, path: string): boolean {
  return geometry === 'line' && !path.includes('/layer[');
}

function symbolStyle(scope: Scope, symbol: XmlNode): { geometry: Geometry; style: CoreStyleProps } | undefined {
  const geometry = geometries.get(attr(symbol, 'type') ?? '');
  const active = scope.enabled && enabled(symbol);
  const target = Object.assign({}, scope, { enabled: active && Boolean(geometry) });
  const row = record(
    scope,
    'symbol',
    !active ? 'externalized' : geometry ? 'approximated' : 'unsupported',
    !active
      ? 'Inactive or unreferenced symbol'
      : geometry
        ? 'Ordered QGIS symbol layers reduced to visual properties'
        : 'Unknown QGIS symbol geometry',
    attrs(symbol),
  );
  const begin = scope.ir.inventory.length;
  const parts = nodes(symbol.layer)
    .map((layer, index) => layerStyle(target, layer, geometry ?? 'mixed', index, symbolStyle))
    .filter((style) => Object.keys(style).length > 0);
  if (target.enabled && !parts.length) {
    row.status = 'unsupported';
    row.reason = 'No active representable symbol layers';
    scope.ir.skipped.push({ source: 'qgis', layer: scope.name, reason: row.reason, detail: scope.path });
  }
  if (!geometry || !parts.length) {
    overrides(target, first(symbol.data_defined_properties) ?? {}, []);
    return;
  }
  if (
    parts.length === 1 &&
    scope.ir.inventory.slice(begin).every((item) => item.status === 'preserved') &&
    !on(attr(symbol, 'force_rhr'))
  ) {
    row.status = 'preserved';
    row.reason = 'Single active visual layer';
  }
  const style = combine(parts, geometry);
  if (row.status === 'preserved' && basicLine(geometry, scope.path)) delete style.composition;
  else style.composition = parts.flatMap((part) => part.composition ?? []);
  const alpha = opacity(Object.assign({}, scope, { path: scope.path + '/@alpha' }), attr(symbol, 'alpha'));
  if (typeof alpha !== 'undefined') style.opacity = alpha;
  row.elementIndices = [scope.ir.elements.length];
  overrides(target, first(symbol.data_defined_properties) ?? {}, row.elementIndices);
  return { geometry, style };
}

export function extractSymbol(scope: Scope, symbol: XmlNode): void {
  const records = scope.ir.inventory.length;
  const bindings = scope.ir.bindings.length;
  const result = symbolStyle(scope, symbol);
  if (result) {
    emit(scope, { name: scope.name, geometry: result.geometry, style: result.style, scaleHints: [] });
    return;
  }
  for (const row of scope.ir.inventory.slice(records)) row.elementIndices = [];
  for (const binding of scope.ir.bindings.slice(bindings)) binding.elementIndices = [];
}

function textPaint(scope: Scope, props: Map<string, string>, buffer: XmlNode | undefined): CoreStyleProps {
  const style: CoreStyleProps = {};
  const ink = color(props.get('textColor') ?? props.get('text-color'));
  if (ink) style.color = ink;
  const alpha = opacity(Object.assign({}, scope, { path: scope.path + '/@textOpacity' }), props.get('textOpacity'));
  if (typeof alpha !== 'undefined') style.opacity = alpha;
  const halo = Object.assign(Object.fromEntries(props), attrs(buffer ?? {}));
  if (scope.enabled && !off(halo.bufferDraw)) {
    const haloColor = color(halo.bufferColor ?? halo['buffer-color']);
    const width = length(
      Object.assign({}, scope, { path: scope.path + '/bufferSize' }),
      halo.bufferSize ?? halo['buffer-size'],
      halo.bufferSizeUnits ?? halo.bufferSizeUnit,
    );
    if (haloColor) style.haloColor = haloColor;
    if (width) style.haloWidth = width;
  }
  return style;
}

function fontFace(props: Map<string, string>, rawTypography: ExtractedType): void {
  if (on(props.get('fontItalic')) || on(props.get('forcedItalic'))) rawTypography.fontStyle = 'italic';
  const weight = numeric(props.get('fontWeight'));
  const named = props.get('namedStyle') ?? '';
  if (on(props.get('forcedBold')) || /\bbold\b/i.test(named)) rawTypography.fontWeight = 'bold';
  else if (typeof weight === 'number' && Number.isInteger(weight)) {
    if (weight >= 100 && weight <= 900 && weight % 100 === 0) rawTypography.fontWeight = weight;
    else if (weight === 75) rawTypography.fontWeight = 'bold';
  }
  if (/\bitalic\b/i.test(named)) rawTypography.fontStyle = 'italic';
}

function labelTypography(scope: Scope, props: Map<string, string>): ExtractedType | undefined {
  const font = props.get('fontFamily') ?? props.get('font-family');
  const size = length(
    Object.assign({}, scope, { path: scope.path + '/fontSize' }),
    props.get('fontSize') ?? props.get('font-size'),
    props.get('fontSizeUnit') ?? props.get('font-size-unit') ?? 'Points',
  );
  if (scope.enabled && font && size && size.value > 0) {
    const rawTypography: ExtractedType = {
      fontFamily: [font],
      fontSize: size,
      nameHint: scope.name,
      usedBy: [scope.name],
    };
    fontFace(props, rawTypography);
    return rawTypography;
  }
}

function labelMask(detail: VisualPart, mask: XmlNode | undefined): void {
  if (on(attr(mask, 'maskEnabled'))) {
    const width = numeric(attr(mask, 'maskSize'));
    const unit = units.get(attr(mask, 'maskSizeUnits') ?? 'MM');
    const alpha = numeric(attr(mask, 'maskOpacity'));
    if (unit && typeof width === 'number' && width >= 0) {
      const cutout: VisualPart = { kind: 'mask', width: width + unit };
      if (attr(mask, 'maskedSymbolLayers')) cutout.scope = 'selected-layers';
      const join = attr(mask, 'maskJoinStyle');
      if (join === '0' || join === '64' || join === '128')
        cutout.join = join === '128' ? 'round' : join === '64' ? 'bevel' : 'miter';
      if (typeof alpha === 'number' && alpha >= 0 && alpha <= 1) cutout.opacity = alpha;
      detail.mask = cutout;
    }
  }
}

function labelEffects(
  detail: VisualPart,
  mask: XmlNode | undefined,
  buffer: XmlNode | undefined,
  props: Map<string, string>,
): void {
  labelMask(detail, mask);
  if (buffer && !off(attr(buffer, 'bufferDraw') ?? props.get('bufferDraw'))) {
    const alpha = numeric(attr(buffer, 'bufferOpacity'));
    if (typeof alpha === 'number' && alpha >= 0 && alpha <= 1) detail.haloOpacity = alpha;
    const hollow = attr(buffer, 'bufferNoFill');
    if (on(hollow) || off(hollow)) detail.haloHollow = on(hollow);
  }
}

function labelDetails(
  node: XmlNode,
  settings: XmlNode,
  buffer: XmlNode | undefined,
  props: Map<string, string>,
): VisualPart[] {
  const detail: VisualPart = { kind: 'text' };
  for (const key of ['fontWordSpacing', 'fontLetterSpacing', 'fontStretch', 'multilineHeight'] as const) {
    const value = numeric(props.get(key));
    if (typeof value === 'number') detail[key] = value;
  }
  for (const [key, property] of [
    ['fontKerning', 'kerning'],
    ['fontUnderline', 'underline'],
    ['fontStrikeout', 'strikeout'],
  ] as const) {
    const value = props.get(key);
    if (on(value) || off(value)) detail[property] = on(value);
  }
  const orientation = props.get('textOrientation');
  if (orientation === 'horizontal' || orientation === 'vertical') detail.orientation = orientation;
  const height = numeric(props.get('multilineHeight'));
  if (props.get('multilineHeightUnit') === 'Percentage' && typeof height === 'number' && height > 0)
    detail.lineHeight = height;
  labelEffects(detail, first(node['text-mask']) ?? first(settings['text-mask']), buffer, props);
  return Object.keys(detail).length > 1 ? [detail] : [];
}

export function extractText(scope: Scope, node: XmlNode, settings: XmlNode): void {
  const props = new Map([...properties(node, scope), ...Object.entries(attrs(node))]);
  const rawTypography = labelTypography(scope, props);
  const buffer = first(node['text-buffer']) ?? first(settings['text-buffer']);
  const style = textPaint(scope, props, buffer);
  const details = labelDetails(node, settings, buffer, props);
  if (details.length) style.composition = details;
  const start = scope.ir.elements.length;
  if (rawTypography) emit(scope, { name: scope.name, geometry: 'label', style, rawTypography, scaleHints: [] });
  const indices = since(scope, start);
  const row = record(
    scope,
    'text-style',
    !scope.enabled ? 'externalized' : indices.length ? 'approximated' : 'unresolved',
    !scope.enabled
      ? 'Disabled labeling'
      : indices.length
        ? 'Native text shaping and placement require review'
        : 'Missing font or valid absolute size',
    attrs(node),
  );
  row.elementIndices = indices;
  const field = props.get('fieldName');
  if (field) {
    scope.ir.bindings.push({
      source: 'qgis',
      layer: scope.name,
      kind: 'field-ref',
      expression: field,
      elementIndices: indices,
      condition: { path: scope.path, isExpression: on(props.get('isExpression')) },
    });
  }
  if (buffer)
    record(
      Object.assign({}, scope, { path: scope.path + '/text-buffer' }),
      'text-buffer',
      off(attrs(buffer).bufferDraw ?? props.get('bufferDraw')) ? 'externalized' : 'approximated',
      'Buffer units and enabled state tracked independently from font size',
      attrs(buffer),
    ).elementIndices = indices;
  overrides(scope, node, indices);
}
