import type { CoreStyleProps, Dimension, VisualPart, ExtractedType, Geometry } from '../ir.js';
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
  if (raw === undefined) return undefined;
  const value = numeric(raw);
  const unit = units.get(unitName);
  if (value === undefined || (value < 0 && !scope.path.endsWith('/offset')) || !unit) {
    record(scope, 'dimension', 'unsupported', 'Invalid length or unsupported unit: ' + raw + ' ' + unitName);
    return undefined;
  }
  return { value, unit };
}

export function opacity(scope: Scope, raw: string | undefined): number | undefined {
  if (raw === undefined) return undefined;
  const value = numeric(raw);
  if (value !== undefined && value >= 0 && value <= 1) return value;
  record(scope, 'opacity', 'unresolved', 'Expected opacity in [0,1]', { raw });
  return undefined;
}

export function properties(node: XmlNode, scope: Scope): Map<string, string> {
  const values = new Map<string, string>();
  const conflicts = new Set<string>();
  function put(key: string | undefined, value: string | undefined) {
    if (!key || value === undefined) return;
    if (values.has(key) && values.get(key) !== value) conflicts.add(key);
    values.set(key, value);
  }
  for (const prop of nodes(node.prop)) put(attr(prop, 'k'), attr(prop, 'v'));
  for (const group of nodes(node.Option)) {
    for (const option of nodes(group.Option)) put(attr(option, 'name'), attr(option, 'value'));
  }
  if (conflicts.size)
    record(
      { ...scope, path: scope.path + '/properties' },
      'property-conflict',
      'approximated',
      'Conflicting values, modern Option wins over prop: ' + [...conflicts].join(', '),
    );
  return values;
}

function lineDash(scope: Scope, props: Map<string, string>): Dimension[] | undefined {
  const dash = props.get('customdash');
  const flag = props.get('use_custom_dash');
  if (!on(flag) && !(flag === undefined && props.get('line_style') === 'dash' && dash)) return undefined;
  const unit = props.get('customdash_unit') ?? 'MM';
  const mappedUnit = units.get(unit);
  const values =
    dash
      ?.trim()
      .split(/[;, ]+/)
      .map(Number) ?? [];
  if (!values.length || values.length % 2 || values.some((value) => !Number.isFinite(value) || value <= 0) || !mappedUnit) {
    record(
      { ...scope, path: scope.path + '/customdash' },
      'dash',
      'unsupported',
      'Invalid dash or unsupported dash unit: ' + unit,
    );
    return undefined;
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

function visual(scope: Scope, type: string, props: Map<string, string>): CoreStyleProps {
  const style: CoreStyleProps = {};
  const setColor = (property: 'fillColor' | 'strokeColor' | 'outlineColor', raw: string | undefined) => {
    if (!raw) return;
    const value = color(raw);
    if (value) style[property] = value;
    else record({ ...scope, path: scope.path + '/' + property }, 'color', 'unsupported', 'Unsupported QGIS color encoding');
  };
  const measure = (property: 'size' | 'spacing' | 'strokeWidth' | 'outlineWidth' | 'offset', key: string) => {
    const value = props.get(key);
    if (property === 'offset' && value?.includes(',')) return;
    const result = length({ ...scope, path: scope.path + '/' + key }, value, props.get(key + '_unit'));
    if (result) style[property] = result;
  };
  if (type === 'SimpleLine') {
    if (props.get('line_style') === 'no') return {};
    setColor('strokeColor', props.get('line_color') ?? props.get('color'));
    measure('strokeWidth', props.has('line_width') ? 'line_width' : 'width');
    if (numeric(props.get('offset')))
      record(
        { ...scope, path: scope.path + '/offset' },
        'line-offset',
        'externalized',
        'Offset depends on source line direction',
        { value: props.get('offset'), unit: props.get('offset_unit') },
      );
    const dash = lineDash(scope, props);
    if (dash) style.dash = dash;
    else if (['dash', 'dot', 'dash dot', 'dash dot dot'].includes(props.get('line_style') ?? '')) {
      style.pattern = props.get('line_style') + ' stroke';
    }
  } else if (type === 'SimpleFill' || type === 'SimpleMarker' || type === 'EllipseMarker') {
    if (props.get('style') !== 'no') setColor('fillColor', props.get('color') ?? props.get('fill_color'));
    if (props.get('outline_style') !== 'no') {
      setColor(
        type === 'SimpleFill' ? 'strokeColor' : 'outlineColor',
        props.get('outline_color') ?? props.get('color_border'),
      );
      measure('outlineWidth', props.has('outline_width') ? 'outline_width' : 'width_border');
    }
    if (type !== 'SimpleFill') {
      measure('size', 'size');
      const shape = props.get('name') ?? props.get('symbol_name');
      if (shape && /^[a-z][a-z0-9_ -]*$/i.test(shape)) style.symbol = shape;
    } else if (props.get('style') && !['no', 'solid'].includes(props.get('style') ?? '')) {
      style.pattern = 'hatch ' + props.get('style');
    }
  } else if (['SvgMarker', 'RasterMarker', 'FontMarker', 'AnimatedMarker'].includes(type)) {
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

function combine(parts: CoreStyleProps[], geometry: Geometry): CoreStyleProps {
  if (geometry === 'line' && parts.length === 2) {
    const [base, top] = parts;
    const outer = base?.strokeWidth;
    const inner = top?.strokeWidth;
    if (
      base?.strokeColor &&
      !base.dash &&
      !base.pattern &&
      !base.offset?.value &&
      !top?.offset?.value &&
      outer &&
      inner &&
      outer.unit === inner.unit &&
      outer.value > inner.value
    ) {
      return {
        ...top,
        casingWidth: { value: (outer.value - inner.value) / 2, unit: inner.unit },
        casingColor: base.strokeColor,
      };
    }
  }
  const style: CoreStyleProps = {};
  const patterns: string[] = [];
  for (const part of parts) {
    if (part.pattern) patterns.push(part.pattern);
    if (part.strokeColor || part.strokeWidth) {
      delete style.strokeColor;
      delete style.strokeWidth;
      delete style.dash;
    }
    Object.assign(style, part);
  }
  if (patterns.length) style.pattern = patterns.join(' + ');
  return style;
}

function layerStyle(scope: Scope, layer: XmlNode, geometry: Geometry, index: number): CoreStyleProps {
  const type = attr(layer, 'class') ?? 'unknown';
  const target = { ...scope, path: scope.path + '/layer[' + index + ']', enabled: scope.enabled && enabled(layer) };
  const props = properties(layer, target);
  const style = target.enabled ? visual(target, type, props) : {};
  const nested = nodes(layer.symbol);
  const asset = props.get('name') ?? props.get('imageFile') ?? props.get('svgFile');
  if (asset && ['SvgMarker', 'RasterMarker', 'AnimatedMarker', 'SVGFill', 'RasterFill'].includes(type)) {
    const simpleName = asset.split(/[\\/]/).at(-1);
    const file =
      simpleName && /^[a-zA-Z0-9_. -]{1,128}\.(?:svg|png|jpe?g|gif|webp)$/i.test(simpleName) ? simpleName : undefined;
    record(
      { ...target, path: target.path + '/asset' },
      'symbol-asset',
      'externalized',
      'External or embedded marker resource',
      { file },
    );
  }
  const metadata = {
    class: type,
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
    layer.effect === undefined &&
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
  if (simpleLine && row.status === 'approximated' && style.strokeColor && style.strokeWidth) {
    row.status = 'preserved';
    row.reason = 'Solid stroke color and width';
  }
  const inner: VisualPart[] = [];
  for (const [childIndex, child] of nested.entries()) {
    const sub = symbolStyle({ ...target, path: target.path + '/symbol[' + childIndex + ']' }, child);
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
  if (target.enabled && nested.length && !Object.keys(style).length) {
    row.status = 'unsupported';
    row.reason = 'Nested symbol could not be mapped to ' + type;
  }
  if (target.enabled && Object.keys(style).length) {
    row.elementIndices = [scope.ir.elements.length];
    if (inner.length) style.composition = inner;
    style.composition = [visualPart(type, props, style, layer)];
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
  if (layer.effect !== undefined)
    record({ ...target, path: target.path + '/effect' }, 'effect', 'externalized', 'Native paint effect');
  overrides(target, first(layer.data_defined_properties) ?? {}, row.elementIndices ?? []);
  return style;
}

const geometries = new Map<string, Geometry>([
  ['marker', 'point'],
  ['line', 'line'],
  ['fill', 'polygon'],
  ['hybrid', 'mixed'],
]);

function symbolStyle(scope: Scope, symbol: XmlNode): { geometry: Geometry; style: CoreStyleProps } | undefined {
  const geometry = geometries.get(attr(symbol, 'type') ?? '');
  const target = { ...scope, enabled: scope.enabled && enabled(symbol) && geometry !== undefined };
  const row = record(
    scope,
    'symbol',
    !scope.enabled || !enabled(symbol) ? 'externalized' : geometry ? 'approximated' : 'unsupported',
    !scope.enabled || !enabled(symbol)
      ? 'Inactive or unreferenced symbol'
      : geometry
        ? 'Ordered QGIS symbol layers reduced to visual properties'
        : 'Unknown QGIS symbol geometry',
    attrs(symbol),
  );
  const begin = scope.ir.inventory.length;
  const parts = nodes(symbol.layer)
    .map((layer, index) => layerStyle(target, layer, geometry ?? 'mixed', index))
    .filter((style) => Object.keys(style).length > 0);
  if (target.enabled && !parts.length) {
    row.status = 'unsupported';
    row.reason = 'No active representable symbol layers';
    scope.ir.skipped.push({ source: 'qgis', layer: scope.name, reason: row.reason, detail: scope.path });
  }
  if (!geometry || !parts.length) {
    overrides(target, first(symbol.data_defined_properties) ?? {}, []);
    return undefined;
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
  if (row.status === 'preserved' && !scope.path.includes('/layer[')) delete style.composition;
  else style.composition = parts.flatMap((part) => part.composition ?? []);
  const alpha = opacity({ ...scope, path: scope.path + '/@alpha' }, attr(symbol, 'alpha'));
  if (alpha !== undefined) style.opacity = alpha;
  row.elementIndices = [scope.ir.elements.length];
  overrides(target, first(symbol.data_defined_properties) ?? {}, row.elementIndices);
  return { geometry, style };
}

export function extractSymbol(scope: Scope, symbol: XmlNode): void {
  const records = scope.ir.inventory.length;
  const bindings = scope.ir.bindings.length;
  const result = symbolStyle(scope, symbol);
  if (result) {
    emit(scope, { name: scope.name, ...result, scaleHints: [] });
    return;
  }
  for (const row of scope.ir.inventory.slice(records)) row.elementIndices = [];
  for (const binding of scope.ir.bindings.slice(bindings)) binding.elementIndices = [];
}

export function extractText(scope: Scope, node: XmlNode, settings: XmlNode): void {
  const props = new Map([...properties(node, scope), ...Object.entries(attrs(node))]);
  const font = props.get('fontFamily') ?? props.get('font-family');
  const size = length(
    { ...scope, path: scope.path + '/fontSize' },
    props.get('fontSize') ?? props.get('font-size'),
    props.get('fontSizeUnit') ?? props.get('font-size-unit') ?? 'Points',
  );
  const style: CoreStyleProps = {};
  const ink = color(props.get('textColor'));
  if (ink) style.color = ink;
  const alpha = opacity({ ...scope, path: scope.path + '/@textOpacity' }, props.get('textOpacity'));
  if (alpha !== undefined) style.opacity = alpha;
  const buffer = first(node['text-buffer']) ?? first(settings['text-buffer']);
  const halo = { ...Object.fromEntries(props), ...attrs(buffer ?? {}) };
  if (scope.enabled && !off(halo.bufferDraw)) {
    const haloColor = color(halo.bufferColor ?? halo['buffer-color']);
    const width = length(
      { ...scope, path: scope.path + '/bufferSize' },
      halo.bufferSize ?? halo['buffer-size'],
      halo.bufferSizeUnits ?? halo.bufferSizeUnit,
    );
    if (haloColor) style.haloColor = haloColor;
    if (width) style.haloWidth = width;
  }
  const start = scope.ir.elements.length;
  if (scope.enabled && font && size && size.value > 0) {
    const rawTypography: ExtractedType = { fontFamily: [font], fontSize: size, nameHint: scope.name, usedBy: [scope.name] };
    if (on(props.get('fontItalic'))) rawTypography.fontStyle = 'italic';
    if (on(props.get('forcedBold')) || props.get('namedStyle') === 'Bold') rawTypography.fontWeight = 'bold';
    emit(scope, { name: scope.name, geometry: 'label', style, rawTypography, scaleHints: [] });
  }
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
      { ...scope, path: scope.path + '/text-buffer' },
      'text-buffer',
      off(halo.bufferDraw) ? 'externalized' : 'approximated',
      'Buffer units and enabled state tracked independently from font size',
      attrs(buffer),
    ).elementIndices = indices;
  overrides(scope, node, indices);
}
