import {
  localArtwork,
  markerFrame,
  visualEffect,
  visualLayer,
  visualPlacement,
  visualProperties,
} from './base-cim-composition.js';
import type { CoreStyleProps, Dimension, Geometry, ExtractedType, SourceRecord, VisualPart } from '../ir.js';

type CimNode = Record<string, unknown>;

export interface CimSymbolStyle {
  style: CoreStyleProps;
  geometry: Geometry;
  skippedReasons: string[];
  records: SourceRecord[];
  rawTypography?: ExtractedType;
}

export function cimColorToCss(color: unknown): string | null {
  if (Array.isArray(color)) {
    const [r, g, b, a = 255] = numbers(color);
    if (r === undefined || g === undefined || b === undefined) return null;
    return a === 255 ? hex(r, g, b) : `rgba(${r}, ${g}, ${b}, ${Math.round((a / 255) * 1000000) / 1000000})`;
  }
  if (!isNode(color)) return null;
  const values = numbers(color.values);
  let rgb: string;
  if (color.type === 'CIMRGBColor' && values.length >= 3) rgb = hex(values[0]!, values[1]!, values[2]!);
  else if (color.type === 'CIMGrayColor' && values.length >= 1) rgb = hex(values[0]!, values[0]!, values[0]!);
  else if (color.type === 'CIMHSVColor' && values.length >= 3) rgb = hsvToHex(values[0]!, values[1]!, values[2]!);
  else if (color.type === 'CIMCMYKColor' && values.length >= 4) {
    const [c = 0, m = 0, y = 0, k = 0] = values;
    const channel = (v: number) => 255 * (1 - v / 100) * (1 - k / 100);
    rgb = hex(channel(c), channel(m), channel(y));
  } else return null;

  const channelCount = color.type === 'CIMGrayColor' ? 1 : color.type === 'CIMCMYKColor' ? 4 : 3;
  const alpha = values.length > channelCount ? Math.max(0, Math.min(100, values.at(-1)!)) / 100 : 1;
  if (alpha === 1) return rgb;
  const channels = [1, 3, 5].map((index) => parseInt(rgb.slice(index, index + 2), 16));
  return `rgba(${channels.join(', ')}, ${alpha})`;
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

function hex(red: number, green: number, blue: number): string {
  return `#${[red, green, blue]
    .map((channel) =>
      Math.round(Math.max(0, Math.min(255, channel)))
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')}`;
}

export function nodes(value: unknown): CimNode[] {
  return (Array.isArray(value) ? value : [value]).filter(isNode);
}

function numbers(value: unknown): number[] {
  return (Array.isArray(value) ? value : []).map(numberOf).filter((item): item is number => item !== undefined);
}

export function numberOf(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isFinite(value) ? value : undefined;
}

export function stringOf(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim() ? value : undefined;
}

export function isNode(value: unknown): value is CimNode {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function node(value: unknown): CimNode | undefined {
  return isNode(value) ? value : undefined;
}

export function select(source: CimNode, keys: string[]): CimNode {
  return Object.fromEntries(keys.filter((key) => source[key] !== undefined).map((key) => [key, source[key]]));
}

export function disabled(item: CimNode): boolean {
  return [item.enable, item.enabled, item.visible, item.visibility].includes(false);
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
      return undefined;
  }
}

function paint(symbol: CimSymbolStyle | null): string | undefined {
  const style = symbol?.style;
  return style?.fillColor ?? style?.color ?? style?.strokeColor;
}

export function cimSymbolToStyle(sym: CimNode): CimSymbolStyle | null {
  const geometry = sym.type === 'CIMMeshSymbol' && nodes(sym.symbolLayers).length ? 'mixed' : geometryFor(sym.type);
  if (!geometry) return null;
  const result: CimSymbolStyle = { geometry, style: {}, records: [], skippedReasons: [] };
  const composition: VisualPart[] = [];
  if (geometry === 'label') {
    const text: VisualPart = { kind: 'text' };
    readText(sym, result, text);
    if (Object.keys(text).length > 1) composition.push(text);
  } else {
    const properties: VisualPart = { kind: 'symbol' };
    visualProperties(sym, properties);
    if (Object.keys(properties).length > 1) composition.push(properties);
  }
  for (const [i, layer] of nodes(sym.symbolLayers).entries()) {
    const path = '.symbolLayers[' + i + ']';
    const metadata = select(layer, [
      'type',
      'enable',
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
      'materialMode',
      'colorLocked',
    ]);
    const record: SourceRecord = { path, kind: 'symbol-layer', status: 'preserved', metadata };
    const css = cimColorToCss(layer.color);
    if (css) metadata.color = css;
    if (layer.type === 'CIMPictureMarker' || layer.type === 'CIMPictureFill') {
      result.records.push({
        path: path + '.resource',
        kind: 'image-resource',
        status: 'externalized',
        reason: 'Native picture reference or embedded image',
        metadata: { embedded: !!layer.picture || !!layer.imageData || stringOf(layer.url)?.startsWith('data:') === true },
      });
    }
    result.records.push(record);
    if (disabled(layer)) {
      record.status = 'externalized';
      record.reason = 'Disabled symbol layer';
      continue;
    }
    const reasons = result.skippedReasons.length;
    const before = JSON.stringify(result.style);
    const part = visualLayer(layer);
    const mapped = part && readLayer(layer, path, result, part);
    if (mapped) composition.push(part);
    if (!mapped) {
      record.status = 'unsupported';
      record.reason = 'Unsupported CIM symbol layer: ' + (stringOf(layer.type) ?? 'unknown');
      result.skippedReasons.push(record.reason);
    } else if (
      layer.type === 'CIMMaterialSymbolLayer' ||
      before === JSON.stringify(result.style) ||
      layer.capStyle ||
      layer.joinStyle ||
      layer.rotation ||
      layer.markerPlacement ||
      layer.effects ||
      layer.markerGraphics ||
      layer.offsetY ||
      layer.yoffset ||
      layer.url ||
      layer.characterIndex !== undefined ||
      layer.type === 'CIMHatchFill' ||
      layer.type === 'CIMGradientFill' ||
      layer.type === 'CIMPictureMarker' ||
      layer.type === 'CIMPictureFill' ||
      layer.type === 'CIMVectorMarker' ||
      layer.type === 'CIMCharacterMarker' ||
      result.skippedReasons.length !== reasons
    ) {
      record.status = 'approximated';
      record.reason = 'Native geometry, drawing order or additional layer properties require the source symbol';
    }
    if (part && layer.markerPlacement) {
      const placement = node(layer.markerPlacement) ?? {};
      const properties = select(placement, [
        'type',
        'angleToLine',
        'endings',
        'offset',
        'offsetAlongLine',
        'placementTemplate',
        'position',
        'stepX',
        'stepY',
      ]);
      const design = disabled(placement) ? undefined : visualPlacement(placement);
      if (design) part.placement = design;
      result.records.push({
        path: path + '.markerPlacement',
        kind: 'placement',
        status: design ? 'approximated' : 'externalized',
        reason: design ? 'Confirm placement against native geometry' : 'Disabled or unsupported marker placement',
        metadata: properties,
      });
      if (!design) continue;
      const steps = numbers(placement.placementTemplate);
      if (steps.length === 1 && steps[0] && steps[0] > 0) result.style.spacing ??= pt(steps[0]);
    }
  }
  const effects = readEffects(sym.effects, '', result);
  if (effects.length) composition.push({ kind: 'symbol-effects', effects });
  if (sym.useRealWorldSymbolSizes === true) {
    const { color, fillColor, strokeColor, outlineColor, haloColor, casingColor, symbol, pattern } = result.style;
    result.style = Object.fromEntries(
      Object.entries({ color, fillColor, strokeColor, outlineColor, haloColor, casingColor, symbol, pattern }).filter(
        ([, v]) => v !== undefined,
      ),
    );
    delete result.rawTypography;
    result.records.push({
      path: '.useRealWorldSymbolSizes',
      kind: 'dimensions',
      status: 'unresolved',
      reason: 'Ground distances require the source map units and reference scale before conversion to page lengths.',
    });
  } else if (composition.length) result.style.composition = composition;
  for (const key of [
    'callout',
    'symbol3DProperties',
    'scaleDependentSizeVariation',
    'shadowSymbol',
    'animation',
    'billboardMode3D',
  ]) {
    if (sym[key]) result.records.push({ path: '.' + key, kind: key, status: 'externalized', reason: 'Native CIM ' + key });
  }
  return result;
}

function nestedSymbol(value: unknown, path: string, result: CimSymbolStyle): CimSymbolStyle | null {
  const ref = node(value);
  if (!ref) return null;
  const symbol = node(ref.symbol) && !geometryFor(ref.type) ? node(ref.symbol) : ref;
  const nested = symbol && cimSymbolToStyle(symbol);
  const base = symbol === ref ? path : path + '.symbol';
  result.records.push({
    path: base,
    kind: 'symbol',
    status: nested ? 'approximated' : 'unsupported',
    reason: 'Native sub-symbol is retained in its parent coordinate space',
    metadata: { type: symbol?.type },
  });
  if (!nested) return null;
  for (const record of nested.records) result.records.push({ ...record, path: base + record.path });
  result.skippedReasons.push(...nested.skippedReasons);
  return nested;
}

function readText(sym: CimNode, result: CimSymbolStyle, part: VisualPart): void {
  visualProperties(sym, part);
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
  const text = nestedSymbol(sym.symbol, '.symbol', result);
  if (text?.style.composition) part.layers = text.style.composition;
  const color = paint(text) ?? cimColorToCss(sym.color);
  if (color) result.style.color = color;
  const outline = nestedSymbol(sym.haloSymbol, '.haloSymbol', result);
  if (outline?.style.composition) part.halo = outline.style.composition;
  const halo = paint(outline) ?? cimColorToCss(sym.haloColor);
  if (halo) result.style.haloColor = halo;
  const width = numberOf(sym.haloSize);
  if (width !== undefined && width >= 0) result.style.haloWidth = pt(width);
  readOffset(sym, result);
}

function readLayer(layer: CimNode, path: string, result: CimSymbolStyle, part: VisualPart): boolean {
  const { style, geometry } = result;
  const color = cimColorToCss(layer.color);
  const width = numberOf(layer.width);
  if (color) part.color = color;
  if (layer.color && !color) result.skippedReasons.push('Unsupported CIM color');
  switch (layer.type) {
    case 'CIMMaterialSymbolLayer':
      if (!color) return false;
      style.color = color;
      break;
    case 'CIMSolidStroke':
      if (geometry === 'polygon') {
        if (!style.outlineColor && !style.outlineWidth) {
          if (color) style.outlineColor = color;
          if (width !== undefined && width >= 0) style.outlineWidth = pt(width);
        }
      } else if (style.strokeWidth || style.strokeColor) {
        if (
          !style.casingWidth &&
          width !== undefined &&
          style.strokeWidth &&
          width > style.strokeWidth.value &&
          !layer.effects &&
          !layer.offsetX &&
          !layer.xoffset &&
          !style.offset &&
          !style.dash
        ) {
          style.casingWidth = pt((width - style.strokeWidth.value) / 2);
          if (color) style.casingColor = color;
        }
      } else {
        if (color) style.strokeColor = color;
        if (width !== undefined && width >= 0) style.strokeWidth = pt(width);
      }
      break;
    case 'CIMSolidFill':
      if (color && !style.fillColor) style.fillColor = color;
      break;
    case 'CIMHatchFill':
    case 'CIMGradientFill':
    case 'CIMPictureFill': {
      style.pattern ??=
        layer.type === 'CIMHatchFill' ? 'hatch' : layer.type === 'CIMGradientFill' ? 'gradient' : 'picture-fill';
      const nested = nestedSymbol(layer.lineSymbol, path + '.lineSymbol', result);
      if (nested?.style.composition) part.layers = nested.style.composition;
      if (part.kind === 'gradient') {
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
      const spacing = numberOf(layer.separation);
      if (spacing && spacing > 0) style.spacing = pt(spacing);
      if (nested?.style.strokeColor) style.color = nested.style.strokeColor;
      if (nested?.style.strokeWidth) style.strokeWidth = nested.style.strokeWidth;
      break;
    }
    case 'CIMCharacterMarker':
    case 'CIMVectorMarker':
    case 'CIMPictureMarker': {
      const marker = stringOf(part.glyph);
      const size = numberOf(layer.size);
      if (!style.symbol) {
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
      const inner = nestedSymbol(layer.symbol, path + '.symbol', result);
      if (inner?.style.composition) part.layers = inner.style.composition;
      const tintColor = cimColorToCss(layer.tintColor);
      if (tintColor) part.tint = tintColor;
      const tint = paint(inner) ?? tintColor;
      if (tint) style.color ??= tint;
      markerFrame(part, node(layer.frame) ?? {}, node(layer.anchorPoint) ?? {});
      const artwork: VisualPart[] = [];
      for (const [i, graphic] of nodes(layer.markerGraphics).entries()) {
        const base = path + '.markerGraphics[' + i + ']';
        const shape = node(graphic.geometry) ?? {};
        const local = disabled(graphic) ? undefined : localArtwork(shape);
        result.records.push({
          path: base + '.geometry',
          kind: 'marker-geometry',
          status: local ? 'approximated' : 'externalized',
          reason: local ? 'Check marker frame scaling' : 'Disabled or unsupported marker geometry',
          metadata: { parts: Object.keys(shape) },
        });
        if (disabled(graphic)) continue;
        const nested = nestedSymbol(graphic.symbol, base + '.symbol', result);
        if (local) {
          if (nested?.style.composition) local.layers = nested.style.composition;
          artwork.push(local);
        }
        if (nested?.style.fillColor) style.fillColor ??= nested.style.fillColor;
        if (nested?.style.outlineColor) style.outlineColor ??= nested.style.outlineColor;
        if (nested?.style.outlineWidth) style.outlineWidth ??= nested.style.outlineWidth;
        if (nested?.style.strokeColor) style.strokeColor ??= nested.style.strokeColor;
        if (nested?.style.strokeWidth) style.strokeWidth ??= nested.style.strokeWidth;
      }
      if (artwork.length) part.artwork = artwork;
      break;
    }
    case 'CIMHaloFill':
      if (color) style.haloColor = color;
      if (width !== undefined && width >= 0) style.haloWidth = pt(width);
      break;
    default:
      return false;
  }
  readOffset(layer, result);
  const effects = readEffects(layer.effects, path, result);
  if (effects.length) part.effects = effects;
  return true;
}

function readOffset(layer: CimNode, result: CimSymbolStyle): void {
  const x = numberOf(layer.offsetX ?? layer.xoffset ?? layer.xOffset);
  if (x !== undefined) result.style.offset ??= pt(x);
}

function readEffects(value: unknown, base: string, result: CimSymbolStyle): VisualPart[] {
  const effects: VisualPart[] = [];
  for (const [i, effect] of nodes(value).entries()) {
    const path = base + '.effects[' + i + ']';
    const metadata = select(effect, [
      'type',
      'enable',
      'offset',
      'method',
      'option',
      'dashTemplate',
      'dashPattern',
      'template',
      'lineDashEnding',
      'offsetAlongLine',
    ]);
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
    const pattern = numbers(effect.dashTemplate ?? effect.dashPattern ?? effect.template);
    if (part.kind === 'dash' && pattern.length && pattern.every((n) => n > 0) && !result.style.dash) {
      result.style.dash = pattern.map(pt);
      if (!effect.lineDashEnding && !effect.offsetAlongLine && !effect.controlPointEnding) continue;
    }
    const offset = numberOf(effect.offset);
    if (part.kind === 'offset' && offset !== undefined) result.style.offset ??= pt(offset);
    record.status = 'approximated';
    record.reason =
      part.pattern === 'default'
        ? 'Native default dash lengths require source confirmation'
        : 'Confirm effect geometry, phase and direction in native drawing order';
  }
  return effects;
}
