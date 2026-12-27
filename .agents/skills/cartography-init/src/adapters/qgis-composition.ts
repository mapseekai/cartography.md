import type { CoreStyleProps, VisualPart } from '#src/ir';
import { color, units, attr, enabled, first, nodes, numeric, off, on, type XmlNode } from './qgis-xml.js';

function options(node: XmlNode): Map<string, string> {
  const result = new Map<string, string>();
  for (const prop of nodes(node.prop)) result.set(attr(prop, 'k') ?? '', attr(prop, 'v') ?? '');
  for (const option of nodes((first(node.Option) ?? {}).Option))
    result.set(attr(option, 'name') ?? '', attr(option, 'value') ?? '');
  return result;
}

function dimension(part: VisualPart, name: string, raw: string | undefined, unitName = 'MM'): void {
  const value = numeric(raw);
  const unit = units.get(unitName);
  if (typeof value !== 'undefined' && unit) part[name] = value + unit;
}

function shadowEffects(node: XmlNode): VisualPart[] {
  const effects: VisualPart[] = [];
  for (const child of nodes(node.effect)) {
    if (!enabled(child)) continue;
    const type = attr(child, 'type');
    if (type === 'effectStack') {
      effects.push(...shadowEffects(child));
      continue;
    }
    if (type !== 'dropShadow' && type !== 'innerShadow') continue;
    const props = options(child);
    const shadow: VisualPart = { kind: type === 'dropShadow' ? 'shadow' : 'inner shadow' };
    const ink = color(props.get('color'));
    if (ink) shadow.color = ink;
    const angle = numeric(props.get('offset_angle'));
    const opacity = numeric(props.get('opacity'));
    if (typeof angle !== 'undefined') shadow.angle = angle;
    if (typeof opacity !== 'undefined' && opacity >= 0 && opacity <= 1) shadow.opacity = opacity;
    dimension(shadow, 'distance', props.get('offset_distance'), props.get('offset_unit'));
    dimension(shadow, 'blur', props.get('blur_level'), props.get('blur_unit'));
    effects.push(shadow);
  }
  return effects;
}

function gradient(part: VisualPart, props: Map<string, string>, layer: XmlNode): void {
  const gradientType = ['linear', 'radial', 'conical'][numeric(props.get('gradient_type') ?? props.get('type')) ?? -1];
  if (gradientType) part.gradientType = gradientType;
  const ramp = first(layer.colorramp);
  const useRamp = on(props.get('gradient_color_type') ?? props.get('color_type')) || (!!ramp && !props.has('color2'));
  const colors = useRamp && ramp ? options(ramp) : props;
  const start = color(colors.get(useRamp ? 'color1' : 'color'));
  const end = color(colors.get('color2'));
  const stops = [];
  if (start) stops.push({ position: 0, color: start });
  for (const entry of (colors.get('stops') ?? '').split(':')) {
    const [positionText, rawColor] = entry.split(';');
    const position = numeric(positionText);
    const ink = color(rawColor);
    if (ink && typeof position !== 'undefined' && position >= 0 && position <= 1) stops.push({ position, color: ink });
  }
  if (end) stops.push({ position: 1, color: end });
  if (stops.length) part.stops = stops.toSorted((a, b) => a.position - b.position);
}

const patterns = new Set([
  'LinePatternFill',
  'PointPatternFill',
  'RandomMarkerFill',
  'CentroidFill',
  'MarkerLine',
  'HashedLine',
]);
const gradients = new Set(['GradientFill', 'ShapeburstFill', 'Lineburst']);
const caps = new Map([
  ['flat', 'butt'],
  ['square', 'square'],
  ['round', 'round'],
]);
const joins = new Map([
  ['miter', 'miter'],
  ['bevel', 'bevel'],
  ['round', 'round'],
]);

function kind(type: string): string {
  if (patterns.has(type)) return 'pattern';
  if (gradients.has(type)) return 'gradient';
  if (type.endsWith('Marker')) return 'marker';
  if (type.endsWith('Line')) return 'stroke';
  if (type.endsWith('Fill')) return 'fill';
  return 'group';
}

function styledPart(type: string, style: CoreStyleProps): VisualPart {
  const part: VisualPart = { kind: kind(type) };
  for (const key of [
    'fillColor',
    'strokeColor',
    'outlineColor',
    'opacity',
    'fillOpacity',
    'strokeOpacity',
    'pattern',
  ] as const) {
    if (typeof style[key] !== 'undefined') part[key] = style[key];
  }
  if (
    style.symbol &&
    ((type !== 'SimpleMarker' && type !== 'EllipseMarker') ||
      /^(?:circle|square|triangle|diamond|cross|cross2|star|pentagon|hexagon|rectangle|line|arrow|ellipse|half_square|semi_circle)$/i.test(
        style.symbol,
      ))
  ) {
    part.symbol = style.symbol;
  }
  for (const key of ['strokeWidth', 'outlineWidth', 'size', 'spacing', 'offset'] as const) {
    const value = style[key];
    if (value) part[key] = value.value + value.unit;
  }
  if (style.dash) part.dash = style.dash.map((item) => item.value + item.unit);
  if (style.composition) part.composition = style.composition;

  return part;
}

function placement(part: VisualPart, props: Map<string, string>): void {
  const rotation = numeric(props.get('angle') ?? props.get('rotation'));
  if (typeof rotation !== 'undefined') part.rotation = rotation;
  const join = joins.get(props.get('joinstyle') ?? props.get('join_style') ?? '');
  const cap = caps.get(props.get('capstyle') ?? props.get('cap_style') ?? '');
  if (join) part.join = join;
  if (cap) part.cap = cap;
  const rawOffset = props.get('offset');
  if (!rawOffset) return;
  const offset = rawOffset.split(',');
  if (offset.length === 2) {
    dimension(part, 'offsetX', offset[0], props.get('offset_unit'));
    dimension(part, 'offsetY', offset[1], props.get('offset_unit'));
  } else if (offset.length === 1) {
    dimension(part, 'offset', offset[0], props.get('offset_unit'));
  }
}

function flag(part: VisualPart, key: string, value: string | undefined): void {
  if (on(value)) part[key] = true;
  else if (off(value)) part[key] = false;
}

function patternOrigin(type: string, part: VisualPart, props: Map<string, string>): void {
  if (type === 'LinePatternFill' || type === 'PointPatternFill') {
    const origin = props.get('coordinate_reference');
    if (origin === 'feature' || origin === 'viewport') part.origin = origin;
    const clip = props.get('clip_mode');
    if (
      clip &&
      ['during_render', 'before_render', 'no', 'shape', 'centroid_within', 'completely_within', 'no_clipping'].includes(
        clip,
      )
    )
      part.clipping = clip.replaceAll('_', '-');
  }
  if (type === 'PointPatternFill' || type === 'RandomMarkerFill') {
    const seed = numeric(props.get('seed'));
    if (typeof seed === 'number' && Number.isSafeInteger(seed) && seed >= 0) part.seed = seed;
  }
  if (type === 'CentroidFill' || type === 'RandomMarkerFill') flag(part, 'clip', props.get('clip_points'));
}

function patternPart(
  type: string,
  part: VisualPart,
  props: Map<string, string>,
  measure: (name: string, key: string) => void,
): void {
  patternOrigin(type, part, props);
  if (type === 'PointPatternFill') {
    for (const axis of ['x', 'y']) {
      const suffix = axis.toUpperCase();
      measure('spacing' + suffix, 'distance_' + axis);
      measure('offset' + suffix, 'offset_' + axis);
      measure('displacement' + suffix, 'displacement_' + axis);
      measure('jitter' + suffix, 'random_deviation_' + axis);
    }
  } else if (type === 'RandomMarkerFill') {
    const count = numeric(props.get('point_count'));
    if (Number.isSafeInteger(count) && typeof count !== 'undefined' && count >= 0) part.count = count;
    const method = props.get('count_method');
    if (off(method)) part.countMode = 'absolute';
    if (on(method)) part.countMode = 'density';
    measure('densityArea', 'density_area');
    if (part.densityArea) part.areaUnitPower = 2;
  } else if (type === 'CentroidFill') {
    if (on(props.get('point_on_surface'))) part.placement = 'interior';
    else if (off(props.get('point_on_surface'))) part.placement = 'centroid';
    flag(part, 'perPart', props.get('point_on_all_parts'));
    flag(part, 'clipCurrentPart', props.get('clip_on_current_part_only'));
  }
}

function penDetails(
  part: VisualPart,
  type: string,
  style: CoreStyleProps,
  props: Map<string, string>,
  layer: XmlNode,
): void {
  const pass = numeric(attr(layer, 'pass'));
  if (typeof pass === 'number' && Number.isSafeInteger(pass) && pass >= 0) part.pass = pass;
  if ((style.strokeWidth && style.strokeWidth.value === 0) || (style.outlineWidth && style.outlineWidth.value === 0))
    part.zeroWidth = 'cosmetic';
  if (type !== 'SimpleMarker' && type !== 'SimpleFill') return;
  const pen = props.get('outline_style');
  if (pen && ['solid', 'no', 'dash', 'dot', 'dash dot', 'dash dot dot'].includes(pen)) part.pen = pen;
  if (type === 'SimpleMarker' && pen === 'solid' && style.outlineWidth) {
    part.penWidth = style.outlineWidth.value + style.outlineWidth.unit;
    part.outlineWidth = style.outlineWidth.value / 2 + style.outlineWidth.unit;
  }
  if (type === 'SimpleFill' && style.strokeWidth) part.strokeAlignment = 'center';
}

export function visualPart(
  type: string,
  props: Map<string, string>,
  style: CoreStyleProps,
  layer: XmlNode,
): VisualPart {
  const part = styledPart(type, style);
  placement(part, props);
  penDetails(part, type, style, props, layer);
  const measure = (name: string, key: string): void => dimension(part, name, props.get(key), props.get(key + '_unit'));
  if (type === 'MarkerLine' || type === 'HashedLine') {
    measure('spacing', 'interval');
    measure('startOffset', 'offset_along_line');
    measure('hatchLength', 'hash_length');
    const angle = numeric(props.get('hash_angle'));
    if (typeof angle !== 'undefined') part.hatchAngle = angle;
    if (on(props.get('rotate'))) part.followLine = true;
    if (off(props.get('rotate'))) part.followLine = false;
  } else if (type === 'SimpleLine') {
    if (style.dash || style.pattern) measure('dashOffset', 'dash_pattern_offset');
    if (numeric(props.get('offset'))) part.reference = 'geometry-normal';
    measure('trimStart', 'trim_distance_start');
    measure('trimEnd', 'trim_distance_end');
    flag(part, 'inside', props.get('draw_inside_polygon'));
    flag(part, 'alignDashes', props.get('align_dash_pattern'));
    flag(part, 'adjustCorners', props.get('tweak_dash_pattern_on_corners'));
  } else if (type === 'SimpleMarker') {
    const x = ['left', 'center', 'right'][numeric(props.get('horizontal_anchor_point')) ?? -1];
    const y = ['top', 'center', 'bottom', 'baseline'][numeric(props.get('vertical_anchor_point')) ?? -1];
    if (x) part.anchorX = x;
    if (y) part.anchorY = y;
    const scale = props.get('scale_method');
    if (scale === 'area' || scale === 'diameter') part.scaleMethod = scale;
  } else if (type === 'EllipseMarker') {
    measure('width', 'symbol_width');
    measure('height', 'symbol_height');
  } else if (gradients.has(type)) gradient(part, props, layer);
  else patternPart(type, part, props, measure);

  const effects = shadowEffects(layer);
  if (effects.length) part.effects = effects;
  return part;
}
