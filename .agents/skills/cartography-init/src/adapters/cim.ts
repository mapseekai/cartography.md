import {
  completeOperator,
  localArtwork,
  markerFrame,
  visualEffect,
  visualLayer,
  visualPlacement,
  visualProperties,
} from './cim-composition.js';
import { artworkPaint, projectMarker, reconcileSpacing } from './cim-projection.js';
import type { CoreStyleProps, Dimension, Geometry, ExtractedType, SourceRecord, VisualPart } from '#src/ir';

type CimNode = Record<string, unknown>;

export interface CimSymbolStyle {
  style: CoreStyleProps;
  geometry: Geometry;
  skippedReasons: string[];
  records: SourceRecord[];
  rawTypography?: ExtractedType;
}

export function isNode(value: unknown): value is CimNode {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function numberOf(value: unknown): number | undefined {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
}

export function stringOf(value: unknown): string | undefined {
  if (typeof value === 'string' && value.trim()) return value;
}

export function nodes(value: unknown): CimNode[] {
  return (Array.isArray(value) ? value : [value]).filter(isNode);
}

function numbers(value: unknown): number[] {
  return (Array.isArray(value) ? value : [])
    .map(numberOf)
    .filter((item): item is number => typeof item !== 'undefined');
}

export function node(value: unknown): CimNode | undefined {
  if (isNode(value)) return value;
}

export function select(source: CimNode, keys: string[]): CimNode {
  return Object.fromEntries(keys.filter((key) => typeof source[key] !== 'undefined').map((key) => [key, source[key]]));
}

export function disabled(item: CimNode): boolean {
  return [item.enable, item.enabled, item.visible, item.visibility].includes(false);
}

function hex(red: number, green: number, blue: number): string {
  return `#${[red, green, blue]
    .map((channel) =>
      Math.round(Math.max(0, Math.min(255, channel)))
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')}`;
}

function hsvToHex(hue: number, saturation: number, value: number): string {
  const h = (((hue % 360) + 360) % 360) / 60;
  const s = saturation / 100;
  const v = value / 100;
  const chroma = v * s;
  const x = chroma * (1 - Math.abs((h % 2) - 1));
  const [red, green, blue] =
    h < 1
      ? [chroma, x, 0]
      : h < 2
        ? [x, chroma, 0]
        : h < 3
          ? [0, chroma, x]
          : h < 4
            ? [0, x, chroma]
            : h < 5
              ? [x, 0, chroma]
              : [chroma, 0, x];
  const match = v - chroma;
  return hex((red + match) * 255, (green + match) * 255, (blue + match) * 255);
}

function arrayColor(values: number[]): string | null {
  const [r, g, b, a = 255] = values;
  if (typeof r !== 'number' || typeof g !== 'number' || typeof b !== 'number') return null;
  return a === 255 ? hex(r, g, b) : `rgba(${r}, ${g}, ${b}, ${Math.round((a / 255) * 1000000) / 1000000})`;
}

export function cimColorToCss(color: unknown): string | null {
  if (Array.isArray(color)) return arrayColor(numbers(color));
  if (!isNode(color)) return null;
  const values = numbers(color.values);
  const [first, second, third, fourth] = values;
  if (typeof first !== 'number') return null;
  let rgb: string;
  let channelCount = 3;
  if (color.type === 'CIMGrayColor') {
    rgb = hex(first, first, first);
    channelCount = 1;
  } else if (typeof second !== 'number' || typeof third !== 'number') return null;
  else if (color.type === 'CIMRGBColor') rgb = hex(first, second, third);
  else if (color.type === 'CIMHSVColor') rgb = hsvToHex(first, second, third);
  else if (color.type === 'CIMCMYKColor' && typeof fourth === 'number') {
    const channel = (v: number): number => 255 * (1 - v / 100) * (1 - fourth / 100);
    rgb = hex(channel(first), channel(second), channel(third));
    channelCount = 4;
  } else return null;
  const last = values.at(-1) ?? 100;
  const alpha = values.length > channelCount ? Math.max(0, Math.min(100, last)) / 100 : 1;
  if (alpha === 1) return rgb;
  const channels = [1, 3, 5].map((index) => Number.parseInt(rgb.slice(index, index + 2), 16));
  return `rgba(${channels.join(', ')}, ${alpha})`;
}

function pt(value: number): Dimension {
  return { value, unit: 'pt' };
}

function geometryFor(type: unknown): Geometry | undefined {
  switch (type) {
    case 'CIMLineSymbol':
      return 'line';
    case 'CIMPolygonSymbol':
      return 'polygon';
    case 'CIMPointSymbol':
      return 'point';
    case 'CIMTextSymbol':
      return 'label';
    default:
      return;
  }
}

function paint(symbol: CimSymbolStyle | null): string | undefined {
  if (!symbol) return;
  const { style } = symbol;
  return style.fillColor ?? style.color ?? style.strokeColor;
}

function readOffset(layer: CimNode, result: CimSymbolStyle): void {
  const x = numberOf(layer.offsetX ?? layer.xoffset ?? layer.xOffset);
  if (typeof x === 'number') result.style.offset ??= pt(x);
}

function effectMetadata(effect: CimNode): CimNode {
  return select(effect, [
    'type',
    'enable',
    'primitiveName',
    'geometricEffectArrowType',
    'width',
    'angleTolerance',
    'angle',
    'beginCut',
    'endCut',
    'seed',
    'length',
    'position',
    'reverse',
    'period',
    'amplitude',
    'waveform',
    'fromWidth',
    'toWidth',
    'xScaleFactor',
    'yScaleFactor',
    'offset',
    'method',
    'option',
    'dashTemplate',
    'dashPattern',
    'template',
    'lineDashEnding',
    'controlPointEnding',
    'customEndingOffset',
    'offsetAlongLine',
  ]);
}

function readEffects(value: unknown, base: string, result: CimSymbolStyle, primary = true): VisualPart[] {
  const effects: VisualPart[] = [];
  for (const [i, effect] of nodes(value).entries()) {
    const path = base + '.effects[' + i + ']';
    const metadata = effectMetadata(effect);
    const record: SourceRecord = { path, kind: 'effect', status: 'preserved', metadata };
    result.records.push(record);
    if (disabled(effect)) {
      record.status = 'externalized';
      record.reason = 'Disabled geometric effect';
      continue;
    }
    const part = visualEffect(effect);
    if (!part) {
      record.status = 'unsupported';
      record.reason = 'Unsupported CIM geometric effect: ' + (stringOf(effect.type) ?? 'unknown');
      result.skippedReasons.push(record.reason);
      continue;
    }
    effects.push(part);
    metadata.order = i;
    metadata.scope = base ? 'layer' : 'symbol';
    const complete = completeOperator(effect, part);
    if (part.pattern === 'solid' && complete) {
      record.reason = 'No dash intervals. Continuous stroke with original ending and phase settings.';
      continue;
    }
    if (primary && part.kind === 'dash' && !result.style.dash) {
      const pattern = numbers(effect.dashTemplate ?? effect.dashPattern ?? effect.template);
      if (pattern.length && pattern.every((n) => n > 0)) result.style.dash = pattern.map(pt);
    }
    record.status = complete ? 'preserved' : 'approximated';
    record.reason = complete
      ? 'Ordered effect parameters retained. Rendering belongs to the parent geometry.'
      : 'Confirm incomplete effect parameters, phase and direction in native drawing order';
  }
  return effects;
}

function hasActiveEffects(layer: CimNode): boolean {
  return nodes(layer.effects).some((effect) => !disabled(effect));
}

function canProject(layer: CimNode): boolean {
  return !hasActiveEffects(layer) && (layer.scaleX ?? 1) === 1 && (layer.scaleY ?? 1) === 1;
}

function hasStrokeModifiers(layer: CimNode): boolean {
  return Boolean(
    hasActiveEffects(layer) ||
      layer.offsetX ||
      layer.xoffset ||
      layer.xOffset ||
      layer.offsetY ||
      layer.yoffset ||
      layer.yOffset,
  );
}

function readStroke(result: CimSymbolStyle, color: string | null, width: number | undefined, canCase: boolean): void {
  const { style, geometry } = result;
  if (geometry === 'polygon') {
    if (style.outlineColor || style.outlineWidth) return;
    if (color) style.outlineColor = color;
    if (typeof width === 'number' && width >= 0) style.outlineWidth = pt(width);
    return;
  }
  if (!style.strokeWidth && !style.strokeColor) {
    if (color) style.strokeColor = color;
    if (typeof width === 'number' && width >= 0) style.strokeWidth = pt(width);
    return;
  }
  if (!style.strokeWidth || style.casingWidth || typeof width !== 'number' || width <= style.strokeWidth.value) return;
  if (!canCase || style.offset || style.dash) return;
  style.casingWidth = pt((width - style.strokeWidth.value) / 2);
  if (color) style.casingColor = color;
}

function readGradient(layer: CimNode, path: string, result: CimSymbolStyle, part: VisualPart): void {
  const ramp = node(layer.colorRamp) ?? {};
  const ramps = nodes(ramp.colorRamps);
  const colors = (ramps.length ? ramps : [ramp])
    .flatMap((stop) => [stop.fromColor, stop.toColor])
    .map(cimColorToCss)
    .filter((c) => c !== null);
  if (colors.length) part.colors = colors;
  result.records.push({
    path: path + '.colorRamp',
    kind: 'gradient',
    status: colors.length >= 2 ? 'approximated' : 'unsupported',
    reason: 'Confirm color interpolation and native ramp intervals',
  });
  if (colors.length < 2) result.skippedReasons.push('Incomplete CIM gradient stops');
}

function readPlacement(placement: CimNode, path: string, result: CimSymbolStyle, part: VisualPart): void {
  const properties = select(placement, [
    'type',
    'angleToLine',
    'primitiveName',
    'offsetY',
    'extremityPlacement',
    'relativeTo',
    'method',
    'controlPointPlacement',
    'startPointOffset',
    'customEndingOffset',
    'gridType',
    'clipping',
    'randomness',
    'shiftOddRows',
    'flipFirst',
    'placeOnControlPoints',
    'placeOnRegularVertices',
    'placeOnEndPoints',
    'positionArray',
    'beginPosition',
    'clipAtBoundary',
    'placePerPart',
    'keepUpright',
    'seed',
    'endings',
    'offset',
    'offsetAlongLine',
    'placementTemplate',
    'position',
    'stepX',
    'stepY',
  ]);
  const design = !disabled(placement) && visualPlacement(placement);
  if (design) part.placement = design;
  const complete = design && completeOperator(placement, design);
  result.records.push({
    path: path + '.markerPlacement',
    kind: 'placement',
    status: !design ? 'externalized' : complete ? 'preserved' : 'approximated',
    reason: !design
      ? 'Disabled or unsupported marker placement'
      : complete
        ? 'Placement parameters retained on the owning marker. Check path execution with the parent.'
        : 'Confirm incomplete placement against native geometry',
    metadata: properties,
  });
  if (!design) return;
  const steps = numbers(placement.placementTemplate);
  if (steps.length === 1 && steps[0] && steps[0] > 0) result.style.spacing ??= pt(steps[0]);
}

const strokeFields = new Set([
  'type',
  'name',
  'primitiveName',
  'colorLocked',
  'enable',
  'enabled',
  'visible',
  'visibility',
  'color',
  'width',
  'capStyle',
  'joinStyle',
  'miterLimit',
  'lineStyle3D',
]);

function preservedStroke(layer: CimNode, part: VisualPart): boolean {
  return (
    layer.type === 'CIMSolidStroke' &&
    !!part.color &&
    (numberOf(layer.width) ?? 0) > 0 &&
    (part.cap === 'round' || part.cap === 'butt' || part.cap === 'square') &&
    (part.join === 'round' || part.join === 'bevel' || part.join === 'miter') &&
    typeof part.miterLimit === 'number' &&
    part.miterLimit > 0 &&
    (!('lineStyle3D' in layer) || layer.lineStyle3D === 'Strip') &&
    Object.keys(layer).every((key) => strokeFields.has(key))
  );
}

function simpleCurve(shape: CimNode): boolean {
  const curves = shape.curveRings ?? shape.curvePaths;
  if (!Array.isArray(curves) || Object.keys(shape).length !== 1) return false;
  return curves.every((path) => {
    if (!Array.isArray(path) || path.length !== 2) return false;
    const [first, end] = path;
    if (!Array.isArray(first) || first.length !== 2 || !isNode(end) || !Array.isArray(end.a)) return false;
    const [to, center, minor] = end.a;
    return (
      end.a.length === 4 &&
      Array.isArray(to) &&
      to.length === 2 &&
      Array.isArray(center) &&
      center.length === 2 &&
      minor === 0 &&
      first[0] === to[0] &&
      first[1] === to[1]
    );
  });
}

function localCoordinatesOnly(shape: CimNode): boolean {
  const parts = shape.rings ?? shape.paths;
  const keys = parts ? [shape.rings ? 'rings' : 'paths'] : ['x', 'y'];
  const sr = node(shape.spatialReference);
  if (sr && Object.keys(sr).every((key) => key === 'wkid' && sr.wkid === null)) keys.push('spatialReference');
  if (!Object.keys(shape).every((key) => keys.includes(key))) return false;
  return (
    !parts ||
    (Array.isArray(parts) &&
      parts.every((path) => Array.isArray(path) && path.every((pair) => Array.isArray(pair) && pair.length === 2)))
  );
}

function needsApproximation(layer: CimNode): boolean {
  if (layer.type === 'CIMSolidStroke' && (!layer.color || (numberOf(layer.width) ?? 0) <= 0)) return true;
  const layerType = typeof layer.type === 'string' ? layer.type : '';
  return (
    [
      'CIMMaterialSymbolLayer',
      'CIMHatchFill',
      'CIMGradientFill',
      'CIMPictureMarker',
      'CIMPictureFill',
      'CIMVectorMarker',
      'CIMCharacterMarker',
    ].includes(layerType) ||
    typeof layer.characterIndex !== 'undefined' ||
    Boolean(
      layer.capStyle ||
        layer.joinStyle ||
        layer.rotation ||
        layer.markerPlacement ||
        layer.effects ||
        layer.markerGraphics ||
        layer.offsetY ||
        layer.yoffset ||
        layer.url,
    )
  );
}

function readTypography(sym: CimNode, result: CimSymbolStyle): void {
  const family = stringOf(sym.fontFamilyName);
  const size = numberOf(sym.height ?? sym.size);
  const face = stringOf(sym.fontStyleName) ?? '';
  if (family && size && size > 0) {
    const type: ExtractedType = { fontFamily: [family], fontSize: pt(size), usedBy: [] };
    if (/bold/i.test(face)) type.fontWeight = 'bold';
    if (/italic/i.test(face)) type.fontStyle = 'italic';
    if (/oblique/i.test(face)) type.fontStyle = 'oblique';
    if (sym.textCase === 'Uppercase') type.textTransform = 'uppercase';
    if (sym.textCase === 'Lowercase') type.textTransform = 'lowercase';
    result.rawTypography = type;
  } else result.skippedReasons.push('Incomplete CIM font family or point height');
}

function omitGroundDistances(result: CimSymbolStyle): void {
  for (const record of result.records) {
    if (record.status !== 'preserved') continue;
    record.status = 'approximated';
    record.reason = 'Local composition withheld until ground units and reference scale are known';
  }
  const { color, fillColor, strokeColor, outlineColor, haloColor, casingColor, symbol, pattern } = result.style;
  result.style = Object.fromEntries(
    Object.entries({ color, fillColor, strokeColor, outlineColor, haloColor, casingColor, symbol, pattern }).filter(
      ([, v]) => typeof v !== 'undefined',
    ),
  );
  delete result.rawTypography;
  result.records.push({
    path: '.useRealWorldSymbolSizes',
    kind: 'dimensions',
    status: 'unresolved',
    reason: 'Ground distances require the source map units and reference scale before conversion to page lengths.',
  });
}

function completeLocalSymbol(symbol: CimNode, nested: CimSymbolStyle): boolean {
  return (
    !!nested.style.composition &&
    nested.style.composition.length > 0 &&
    (symbol.type === 'CIMLineSymbol' || symbol.type === 'CIMPolygonSymbol') &&
    Object.keys(symbol).every((key) => key === 'type' || key === 'symbolLayers') &&
    !nested.skippedReasons.length &&
    nested.records.every((row) => row.status === 'preserved')
  );
}

function consistentOffset(offset: Dimension, composition: VisualPart[]): boolean {
  const x = offset.value + offset.unit;
  return composition.every((part) => ['symbol', 'symbol-effects'].includes(part.kind) || (part.offsetX ?? '0pt') === x);
}

class SymbolReader {
  private readonly result: CimSymbolStyle;
  private primaryStroke: CimNode | undefined;

  private constructor(geometry: Geometry) {
    this.result = { geometry, style: {}, records: [], skippedReasons: [] };
  }

  private nestedSymbol(value: unknown, path: string, attached = true): CimSymbolStyle | null {
    const result = this.result;
    const ref = node(value);
    if (!ref) return null;
    const child = node(ref.symbol);
    const symbol = child && !geometryFor(ref.type) ? child : ref;
    const nested = SymbolReader.parse(symbol);
    const base = symbol === ref ? path : path + '.symbol';
    const complete = attached && nested && completeLocalSymbol(symbol, nested);
    result.records.push({
      path: base,
      kind: 'symbol',
      status: complete ? 'preserved' : nested ? 'approximated' : 'unsupported',
      reason: complete
        ? 'Ordered local layers retained in composition'
        : 'Verify sub-symbol in parent coordinate space',
      metadata: { type: symbol.type },
    });
    if (!nested) return null;
    for (const record of nested.records) {
      if (!attached && record.status === 'preserved') {
        record.status = 'approximated';
        record.reason = 'Local paint requires the original marker geometry';
      }
      result.records.push(Object.assign({}, record, { path: base + record.path }));
    }
    result.skippedReasons.push(...nested.skippedReasons);
    return nested;
  }

  private static textProperties(sym: CimNode, part: VisualPart): void {
    visualProperties(sym, part);
    for (const key of ['kerning', 'ligatures', 'extrapolateBaselines', 'drawSoftHyphen'] as const) {
      if (typeof sym[key] === 'boolean') part[key] = sym[key];
    }
    for (const key of ['letterWidth', 'wordSpacing', 'flipAngle'] as const) {
      const value = numberOf(sym[key]);
      if (typeof value !== 'undefined') part[key] = value;
    }
    if (sym.textDirection === 'LTR' || sym.textDirection === 'RTL') part.direction = sym.textDirection.toLowerCase();
    if (sym.blockProgression === 'TTB' || sym.blockProgression === 'BTT')
      part.progression = sym.blockProgression.toLowerCase();
    const shadow = cimColorToCss(sym.shadowColor);
    if (shadow) part.shadowColor = shadow;
    if (sym.verticalGlyphOrientation === 'Right' || sym.verticalGlyphOrientation === 'Upright')
      part.verticalGlyphs = sym.verticalGlyphOrientation.toLowerCase();
    if (sym.lineGapType === 'ExtraLeading') part.lineGap = 'extra-leading';
    if (typeof sym.compatibilityMode === 'boolean') part.compatibilityMode = sym.compatibilityMode;
  }

  private readText(sym: CimNode, part: VisualPart): void {
    const result = this.result;
    SymbolReader.textProperties(sym, part);
    readTypography(sym, result);
    const text = this.nestedSymbol(sym.symbol, '.symbol');
    if (text && text.style.composition) part.layers = text.style.composition;
    const color = paint(text) ?? cimColorToCss(sym.color);
    if (color) result.style.color = color;
    else if (sym.symbol) part.ink = 'unspecified';
    const outline = this.nestedSymbol(sym.haloSymbol, '.haloSymbol');
    if (outline && outline.style.composition) part.halo = outline.style.composition;
    const halo = paint(outline) ?? cimColorToCss(sym.haloColor);
    if (halo) result.style.haloColor = halo;
    const width = numberOf(sym.haloSize);
    if (typeof width === 'number' && width >= 0) result.style.haloWidth = pt(width);
    readOffset(sym, result);
  }

  private readFill(layer: CimNode, path: string, part: VisualPart): void {
    const { style } = this.result;
    style.pattern ??=
      layer.type === 'CIMHatchFill' ? 'hatch' : layer.type === 'CIMGradientFill' ? 'gradient' : 'picture-fill';
    const nested = this.nestedSymbol(layer.lineSymbol, path + '.lineSymbol');
    if (nested && nested.style.composition) part.layers = nested.style.composition;
    if (part.kind === 'gradient') readGradient(layer, path, this.result, part);
    const spacing = numberOf(layer.separation);
    if (spacing && spacing > 0) {
      style.spacing = pt(spacing);
      part.spacingReference = 'hatch-lines';
    }
    if (nested && (!this.primaryStroke || this.result.geometry === 'polygon')) {
      if (nested.style.strokeColor) style.color = nested.style.strokeColor;
      if (nested.style.strokeWidth) style.strokeWidth = nested.style.strokeWidth;
    }
  }

  private graphicGeometry(graphic: CimNode, base: string): { local: VisualPart | false | undefined; exact: boolean } {
    const shape = node(graphic.geometry) ?? {};
    const local = !disabled(graphic) && localArtwork(shape);
    const exact = !!local && (localCoordinatesOnly(shape) || simpleCurve(shape));
    this.result.records.push({
      path: base + '.geometry',
      kind: 'marker-geometry',
      status: exact ? 'preserved' : local ? 'approximated' : 'externalized',
      reason: exact
        ? 'Local XY coordinates retained. Check scaling on the marker layer.'
        : local
          ? 'Verify local curve or dimensional projection'
          : 'Disabled or unsupported marker geometry',
      metadata: { parts: Object.keys(shape) },
    });
    return { local, exact };
  }

  private readArtwork(layer: CimNode, path: string, part: VisualPart, primary: boolean): void {
    const result = this.result;
    const artwork: VisualPart[] = [];
    const paints: CoreStyleProps[] = [];
    let complete = canProject(layer);
    for (const [i, graphic] of nodes(layer.markerGraphics).entries()) {
      const base = path + '.markerGraphics[' + i + ']';
      const { local, exact } = this.graphicGeometry(graphic, base);
      if (disabled(graphic)) continue;
      if (!exact) complete = false;
      const nested = this.nestedSymbol(graphic.symbol, base + '.symbol', !!local);
      if (local) {
        if (nested && nested.style.composition) local.layers = nested.style.composition;
        artwork.push(local);
      }
      if (!nested || nested.skippedReasons.length) complete = false;
      if (nested) paints.push(nested.style);
    }
    if (artwork.length) part.artwork = artwork;
    const size = numberOf(layer.size);
    if (complete && size && size > 0) projectMarker(part, size, primary && result.style);
    if (primary && result.geometry === 'point')
      for (const nestedStyle of paints) artworkPaint(result.style, nestedStyle, part);
  }

  private readMarker(layer: CimNode, path: string, part: VisualPart, color: string | null): void {
    const { style } = this.result;
    const marker = stringOf(part.glyph);
    const size = numberOf(layer.size);
    const primary = !style.symbol;
    if (primary) {
      style.symbol =
        marker ??
        (layer.type === 'CIMCharacterMarker'
          ? 'character-marker'
          : layer.type === 'CIMPictureMarker'
            ? 'picture-marker'
            : 'vector-marker');
      if (size && size > 0) style.size = pt(size);
      if (color) style.color = color;
    }
    const inner = this.nestedSymbol(layer.symbol, path + '.symbol');
    if (inner && inner.style.composition) part.layers = inner.style.composition;
    const tintColor = cimColorToCss(layer.tintColor);
    if (tintColor) part.tint = tintColor;
    const tint = paint(inner) ?? tintColor;
    if (tint) style.color ??= tint;
    markerFrame(part, node(layer.frame) ?? {}, node(layer.anchorPoint) ?? {});

    this.readArtwork(layer, path, part, primary);
  }

  private stroke(layer: CimNode, color: string | null, width: number | undefined): void {
    this.primaryStroke ??= layer;
    const canCase = !hasStrokeModifiers(this.primaryStroke) && !hasStrokeModifiers(layer);
    readStroke(this.result, color, width, canCase);
  }

  private readLayer(layer: CimNode, path: string, part: VisualPart, color: string | null): boolean {
    const result = this.result;
    const { style } = result;
    const width = numberOf(layer.width);
    if (color) part.color = color;
    else if (layer.color) result.skippedReasons.push('Unsupported CIM color');
    switch (layer.type) {
      case 'CIMMaterialSymbolLayer':
        if (!color) return false;
        style.color = color;
        break;
      case 'CIMSolidStroke':
        this.stroke(layer, color, width);
        break;
      case 'CIMSolidFill':
        if (color && !style.fillColor) style.fillColor = color;
        break;
      case 'CIMHatchFill':
      case 'CIMGradientFill':
      case 'CIMPictureFill':
        this.readFill(layer, path, part);
        break;
      case 'CIMCharacterMarker':
      case 'CIMVectorMarker':
      case 'CIMPictureMarker':
        this.readMarker(layer, path, part, color);
        break;
      case 'CIMHaloFill':
        if (color) style.haloColor = color;
        if (typeof width === 'number' && width >= 0) style.haloWidth = pt(width);
        break;
      default:
        return false;
    }
    this.layerEffects(layer, path, part);
    return true;
  }

  private layerEffects(layer: CimNode, path: string, part: VisualPart): void {
    const result = this.result;
    if (result.geometry === 'point') readOffset(layer, result);
    const effects = readEffects(layer.effects, path, result, this.primaryStroke === layer);
    if (effects.length) part.effects = effects;
  }

  private readSymbolLayer(layer: CimNode, path: string, composition: VisualPart[]): void {
    const result = this.result;
    const metadata = select(layer, [
      'type',
      'enable',
      'primitiveName',
      'dominantSizeAxis3D',
      'billboardMode3D',
      'visible',
      'width',
      'size',
      'capStyle',
      'joinStyle',
      'miterLimit',
      'rotation',
      'angle',
      'characterIndex',
      'fontFamilyName',
      'fontStyleName',
      'offsetX',
      'offsetY',
      'xoffset',
      'yoffset',
      'angleAlignment',
      'anchorPoint',
      'anchorPointUnits',
      'frame',
      'separation',
      'markerPlacement',
      'markerSize',
      'respectFrame',
      'scaleSymbolsProportionally',
      'rotateClockwise',
      'lineStyle3D',
      'height3D',
      'depth3D',
      'anchor3D',
      'materialMode',
      'colorLocked',
    ]);
    const record: SourceRecord = { path, kind: 'symbol-layer', status: 'preserved', metadata };
    const color = cimColorToCss(layer.color);
    if (color) metadata.color = color;
    if (layer.type === 'CIMPictureMarker' || layer.type === 'CIMPictureFill') {
      result.records.push({
        path: path + '.resource',
        kind: 'image-resource',
        status: 'externalized',
        reason: 'Native picture reference or embedded image',
        metadata: { embedded: !!layer.picture || !!layer.imageData || (stringOf(layer.url) ?? '').startsWith('data:') },
      });
    }
    result.records.push(record);
    if (disabled(layer)) {
      record.status = 'externalized';
      record.reason = 'Disabled symbol layer';
      return;
    }
    const reasons = result.skippedReasons.length;
    const before = JSON.stringify(result.style);
    const part = visualLayer(layer);
    const mapped = part && this.readLayer(layer, path, part, color);
    if (!mapped) {
      record.status = 'unsupported';
      record.reason = 'Unsupported CIM symbol layer: ' + (stringOf(layer.type) ?? 'unknown');
      result.skippedReasons.push(record.reason);
      return;
    }
    composition.push(part);
    SymbolReader.classifyLayer(
      layer,
      part,
      record,
      color,
      before === JSON.stringify(result.style) || result.skippedReasons.length !== reasons,
    );
    if (layer.markerPlacement) readPlacement(node(layer.markerPlacement) ?? {}, path, result, part);
  }

  private static classifyLayer(
    layer: CimNode,
    part: VisualPart,
    record: SourceRecord,
    color: string | null,
    incomplete: boolean,
  ): void {
    if (part.kind === 'stroke' && layer.width === 0) {
      record.status = 'approximated';
      record.reason = 'Zero width preserved. Resolve the native pen before drawing a hairline.';
      part.zeroWidth = color && color.endsWith(', 0)') ? 'transparent' : 'native';
    } else if (preservedStroke(layer, part)) {
      record.reason = '2D stroke paint and declared joins retained in composition';
    } else if (part.kind === 'glyph') {
      record.status = 'approximated';
      record.reason = 'Verify glyph and font availability before drawing character markers';
    } else if (part.kind === 'vector') {
      record.status = 'approximated';
      record.reason = part.projection
        ? 'Local scale and body center retained. Verify anchor, clipping and the simplified paint.'
        : 'Verify local frame, anchor, rotation and proportional scaling of artwork';
    } else if (needsApproximation(layer) || incomplete) {
      record.status = 'approximated';
      record.reason = 'Native geometry, drawing order or additional layer properties require the source symbol';
    }
  }

  public static parse(sym: CimNode): CimSymbolStyle | null {
    const geometry = sym.type === 'CIMMeshSymbol' && nodes(sym.symbolLayers).length ? 'mixed' : geometryFor(sym.type);
    if (!geometry) return null;
    const reader = new SymbolReader(geometry);
    const result = reader.result;
    const composition: VisualPart[] = [];
    if (geometry === 'label') {
      const text: VisualPart = { kind: 'text' };
      reader.readText(sym, text);
      if (Object.keys(text).length > 1) composition.push(text);
    } else {
      const properties: VisualPart = { kind: 'symbol' };
      visualProperties(sym, properties);
      if (Object.keys(properties).length > 1) composition.push(properties);
    }
    for (const [i, layer] of nodes(sym.symbolLayers).entries()) {
      const path = '.symbolLayers[' + i + ']';
      reader.readSymbolLayer(layer, path, composition);
    }
    const effects = readEffects(sym.effects, '', result);
    if (effects.length) composition.push({ kind: 'symbol-effects', effects });
    if (result.style.offset && geometry === 'point' && !consistentOffset(result.style.offset, composition))
      delete result.style.offset;
    reconcileSpacing(result.style, composition);
    if (sym.useRealWorldSymbolSizes === true) {
      omitGroundDistances(result);
    } else if (composition.length) result.style.composition = composition;
    for (const key of [
      'callout',
      'symbol3DProperties',
      'scaleDependentSizeVariation',
      'shadowSymbol',
      'animation',
      'billboardMode3D',
    ]) {
      if (sym[key])
        result.records.push({ path: '.' + key, kind: key, status: 'externalized', reason: 'Native CIM ' + key });
    }
    return result;
  }
}

export function cimSymbolToStyle(sym: CimNode): CimSymbolStyle | null {
  return SymbolReader.parse(sym);
}
