import type { VisualPart, VisualValue } from '#src/ir';

type Input = Record<string, unknown>;

const layers = new Map([
  ['CIMSolidStroke', 'stroke'],
  ['CIMSolidFill', 'fill'],
  ['CIMMaterialSymbolLayer', 'surface'],
  ['CIMHaloFill', 'halo'],
  ['CIMHatchFill', 'hatch'],
  ['CIMGradientFill', 'gradient'],
  ['CIMPictureFill', 'picture-fill'],
  ['CIMCharacterMarker', 'glyph'],
  ['CIMVectorMarker', 'vector'],
  ['CIMPictureMarker', 'picture-marker'],
]);

const effects = new Map([
  ['CIMGeometricEffectDashes', 'dash'],
  ['CIMGeometricEffectOffset', 'offset'],
  ['CIMGeometricEffectArrow', 'arrow'],
  ['CIMGeometricEffectAddControlPoints', 'control-points'],
  ['CIMGeometricEffectCut', 'cut'],
  ['CIMGeometricEffectRotate', 'rotate'],
  ['CIMGeometricEffectWave', 'wave'],
  ['CIMGeometricEffectReverse', 'reverse'],
  ['CIMGeometricEffectTaperedPolygon', 'taper'],
  ['CIMGeometricEffectJog', 'jog'],
  ['CIMGeometricEffectScale', 'scale'],
]);

const placements = new Map([
  ['CIMMarkerPlacementAlongLineSameSize', 'along-line'],
  ['CIMMarkerPlacementAtExtremities', 'ends'],
  ['CIMMarkerPlacementPolygonCenter', 'polygon-center'],
  ['CIMMarkerPlacementOnLine', 'on-line'],
  ['CIMMarkerPlacementOnVertices', 'vertices'],
  ['CIMMarkerPlacementInsidePolygon', 'grid'],
  ['CIMMarkerPlacementAtRatioPositions', 'ratios'],
]);

const options = new Set([
  'Round',
  'Butt',
  'Square',
  'Miter',
  'Bevel',
  'Mitered',
  'Relative',
  'Absolute',
  'Map',
  'Display',
  'FullGap',
  'FullPattern',
  'HalfGap',
  'HalfPattern',
  'NoConstraint',
  'FullDash',
  'HalfDash',
  'Custom',
  'Fast',
  'Accurate',
  'Block',
  'Crossed',
  'OpenEnded',
  'Sinus',
  'Triangle',
  'Sine',
  'Smooth',
  'WithMarkers',
  'WithHalfGap',
  'WithFullGap',
  'WithFullPattern',
  'JustBegin',
  'JustEnd',
  'Both',
  'OnPolygon',
  'LineBeginning',
  'LineEnd',
  'LineMiddle',
  'Fixed',
  'Random',
  'ClipAtBoundary',
  'DoNotTouchBoundary',
  'Linear',
  'Circular',
  'Rectangular',
  'Buffered',
  'Radial',
  'Continuous',
  'Discrete',
  'Center',
  'Left',
  'Right',
  'Top',
  'Bottom',
  'Baseline',
  'Clockwise',
  'CounterClockwise',
]);

function option(value: unknown): string | undefined {
  if (typeof value !== 'string' || !options.has(value)) return;
  return value.replace(/([a-z])([A-Z])/g, '$1-$2').toLowerCase();
}

function points(value: number): string;
function points(value: unknown): string | undefined;
function points(value: unknown): string | undefined {
  if (typeof value === 'number' && Number.isFinite(value)) return `${value}pt`;
}

function tuple(values: unknown): number[] | undefined {
  if (!Array.isArray(values) || !values.length || !values.every((n) => typeof n === 'number' && Number.isFinite(n)))
    return;
  return values;
}

function scalar(value: unknown): number | undefined {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
}

function flag(value: unknown): boolean | undefined {
  if (typeof value === 'boolean') return value;
}

function fields(
  part: VisualPart,
  source: Input,
  mapping: Record<string, string>,
  convert: (value: unknown) => VisualValue | undefined,
): void {
  for (const [key, name] of Object.entries(mapping)) {
    const value = convert(source[key]);
    if (typeof value !== 'undefined') part[name] = value;
  }
}

export function visualProperties(source: Input, part: VisualPart): void {
  fields(
    part,
    source,
    {
      width: 'width',
      size: 'size',
      separation: 'spacing',
      offset: 'offset',
      height: 'height',
      haloSize: 'haloWidth',
      shadowOffsetX: 'shadowX',
      shadowOffsetY: 'shadowY',
    },
    points,
  );
  const x = points(source.offsetX ?? source.xoffset ?? source.xOffset);
  const y = points(source.offsetY ?? source.yoffset ?? source.yOffset);
  if (x) part.offsetX = x;
  if (y) part.offsetY = y;
  fields(
    part,
    source,
    {
      rotation: 'rotation',
      angle: 'angle',
      miterLimit: 'miterLimit',
      scaleX: 'scaleX',
      scaleY: 'scaleY',
      gradientAngle: 'gradientAngle',
      gradientSize: 'gradientSize',
      intervalCount: 'steps',
    },
    scalar,
  );
  fields(
    part,
    source,
    {
      capStyle: 'cap',
      joinStyle: 'join',
      anchorPointUnits: 'anchorUnits',
      angleAlignment: 'angleReference',
      gradientMethod: 'method',
      horizontalAlignment: 'horizontalAlign',
      verticalAlignment: 'verticalAlign',
    },
    option,
  );
  fields(
    part,
    source,
    { rotateClockwise: 'clockwise', respectFrame: 'fitFrame', scaleSymbolsProportionally: 'scaleArtwork' },
    flag,
  );
}

export function visualLayer(source: Input): VisualPart | undefined {
  const kind = typeof source.type === 'string' && layers.get(source.type);
  if (!kind) return;
  const part: VisualPart = { kind };
  visualProperties(source, part);
  if (kind === 'stroke' && source.anchor3D === 'Center') part.anchor3D = 'center';
  fields(part, source, { height3D: 'height3D', depth3D: 'depth3D' }, points);
  if (kind === 'glyph') {
    const index = scalar(source.characterIndex);
    if (
      typeof index !== 'undefined' &&
      Number.isInteger(index) &&
      index > 31 &&
      index <= 0x10ffff &&
      !(index >= 0xd800 && index <= 0xdfff)
    ) {
      part.glyph = String.fromCodePoint(index);
      part.codePoint = index;
    }
    if (typeof source.character === 'string' && Array.from(source.character).length === 1)
      part.glyph = source.character;
    if (typeof source.fontFamilyName === 'string' && /^[\p{L}\p{N} ._-]{1,100}$/u.test(source.fontFamilyName))
      part.fontFamily = source.fontFamilyName;
    if (typeof source.fontStyleName === 'string') {
      if (/bold/i.test(source.fontStyleName)) part.weight = 'bold';
      if (/italic|oblique/i.test(source.fontStyleName)) part.italic = true;
    }
  }
  return part;
}

export function visualPlacement(source: Input): VisualPart | undefined {
  const kind = typeof source.type === 'string' && placements.get(source.type);
  if (!kind) return;
  const part: VisualPart = { kind };
  visualProperties(source, part);
  fields(
    part,
    source,
    {
      angleToLine: 'alignToLine',
      placePerPart: 'perPart',
      keepUpright: 'keepUpright',
      placeOnControlPoints: 'controlPoints',
      placeOnEndPoints: 'endPoints',
      placeOnRegularVertices: 'regularVertices',
      shiftOddRows: 'shiftOddRows',
      flipFirst: 'flipFirst',
      clipAtBoundary: 'clip',
    },
    flag,
  );
  fields(
    part,
    source,
    {
      endings: 'ends',
      controlPointPlacement: 'corners',
      extremityPlacement: 'ends',
      method: 'method',
      relativeTo: 'reference',
      gridType: 'grid',
      clipping: 'clipping',
    },
    option,
  );
  fields(
    part,
    source,
    {
      offsetAlongLine: 'phase',
      customEndingOffset: 'endOffset',
      startPointOffset: 'startOffset',
      stepX: 'stepX',
      stepY: 'stepY',
    },
    points,
  );
  fields(part, source, { beginPosition: 'start', randomness: 'randomness', seed: 'seed' }, scalar);
  const intervals = tuple(source.placementTemplate);
  if (intervals) {
    part.intervals = intervals.map((value) => points(value));
    part.spacingReference = 'path-repeat';
  }
  const ratios = tuple(source.positionArray);
  if (ratios) part.ratios = ratios;
  return part;
}

export function visualEffect(source: Input): VisualPart | undefined {
  const kind = typeof source.type === 'string' && effects.get(source.type);
  if (!kind) return;
  const part: VisualPart = { kind };
  fields(
    part,
    source,
    {
      width: 'width',
      offset: 'offset',
      offsetAlongLine: 'phase',
      customEndingOffset: 'endOffset',
      beginCut: 'startCut',
      endCut: 'endCut',
      amplitude: 'amplitude',
      period: 'period',
      fromWidth: 'startWidth',
      toWidth: 'endWidth',
      length: 'length',
    },
    points,
  );
  fields(
    part,
    source,
    {
      angle: 'angle',
      angleTolerance: 'tolerance',
      seed: 'seed',
      position: 'position',
      xScaleFactor: 'scaleX',
      yScaleFactor: 'scaleY',
    },
    scalar,
  );
  fields(
    part,
    source,
    {
      geometricEffectArrowType: 'shape',
      waveform: 'waveform',
      method: 'method',
      option: 'quality',
      lineDashEnding: 'ends',
      controlPointEnding: 'corners',
    },
    option,
  );
  fields(part, source, { reverse: 'reverse' }, flag);
  if (kind === 'dash') {
    const template = source.dashTemplate ?? source.dashPattern ?? source.template;
    if (typeof template === 'undefined' || (Array.isArray(template) && !template.length)) {
      part.pattern = 'solid';
      return part;
    }
    const pattern = tuple(template);
    if (!pattern || !pattern.every((n) => n >= 0) || !pattern.some((n) => n > 0)) return;
    part.pattern = pattern.map((value) => points(value));
  }
  if (kind === 'offset') {
    if (!part.offset) return;
    part.reference = 'geometry-normal';
  }
  return part;
}

const operatorFields: Record<string, string> = {
  angleToLine: 'alignToLine',
  placePerPart: 'perPart',
  placeOnControlPoints: 'controlPoints',
  placeOnEndPoints: 'endPoints',
  placeOnRegularVertices: 'regularVertices',
  clipAtBoundary: 'clip',
  endings: 'ends',
  controlPointPlacement: 'corners',
  extremityPlacement: 'ends',
  relativeTo: 'reference',
  gridType: 'grid',
  offsetAlongLine: 'phase',
  customEndingOffset: 'endOffset',
  startPointOffset: 'startOffset',
  beginPosition: 'start',
  placementTemplate: 'intervals',
  positionArray: 'ratios',
  beginCut: 'startCut',
  endCut: 'endCut',
  fromWidth: 'startWidth',
  toWidth: 'endWidth',
  angleTolerance: 'tolerance',
  xScaleFactor: 'scaleX',
  yScaleFactor: 'scaleY',
  geometricEffectArrowType: 'shape',
  option: 'quality',
  lineDashEnding: 'ends',
  controlPointEnding: 'corners',
  dashTemplate: 'pattern',
  dashPattern: 'pattern',
  template: 'pattern',
};

const required: Record<string, string[]> = {
  offset: ['offset'],
  dash: ['pattern'],
  arrow: ['shape', 'width'],
  'control-points': ['tolerance'],
  cut: ['startCut', 'endCut'],
  rotate: ['angle'],
  wave: ['period', 'amplitude', 'waveform'],
  reverse: ['reverse'],
  taper: ['startWidth', 'endWidth'],
  jog: ['position', 'length'],
  scale: ['scaleX', 'scaleY'],
  'along-line': ['intervals'],
  ends: ['ends'],
  'on-line': ['reference'],
  'polygon-center': ['method'],
  vertices: ['controlPoints', 'endPoints', 'regularVertices'],
  grid: ['stepX', 'stepY', 'grid'],
  ratios: ['ratios'],
};

function validOperatorUnits(source: Input, kind: string): boolean {
  if (kind === 'along-line') {
    const intervals = tuple(source.placementTemplate);
    return !!intervals && intervals.every((n) => n > 0);
  }
  if (kind === 'grid') return Number(source.stepX) > 0 && Number(source.stepY) > 0;
  if (kind === 'ratios') {
    const ratios = tuple(source.positionArray);
    return !!ratios && ratios.every((n) => n >= 0 && n <= 1);
  }
  if (kind === 'wave') return Number(source.period) > 0;
  return true;
}

// Local parameter coverage only. The owning layer still requires native geometry and drawing order.
export function completeOperator(source: Input, part: VisualPart): boolean {
  const keys = required[part.kind];
  if (!keys || !keys.every((k) => Object.hasOwn(part, k))) return false;
  if (Object.hasOwn(source, 'kind') || Object.hasOwn(source, 'spacingReference')) return false;
  const seen = new Set<string>();
  for (const key of Object.keys(source)) {
    if (key === 'type' || key === 'primitiveName') continue;
    if ((key === 'enable' || key === 'enabled') && source[key] === true) continue;
    const name = operatorFields[key] ?? key;
    if (typeof name !== 'string' || seen.has(name) || !Object.hasOwn(part, name)) return false;
    seen.add(name);
  }
  return validOperatorUnits(source, part.kind);
}

function xy(value: unknown): number[] | undefined {
  const coords = tuple(value);
  if (coords && coords.length >= 2) return coords.slice(0, 2);
}

function arcSegment(data: unknown): VisualPart | undefined {
  if (!Array.isArray(data) || (data.length !== 4 && data.length !== 7)) return;
  const [to, origin, minor, clockwise] = data;
  const target = xy(to);
  const center = xy(origin);
  if (!target || !center || ![0, 1].includes(minor) || ![0, 1].includes(clockwise)) return;
  const arc: VisualPart = { kind: 'circular-arc', end: target, center, minor: minor === 1, clockwise: clockwise === 1 };
  if (data.length === 4) return arc;
  const rotation = scalar(data[4]);
  const radius = scalar(data[5]);
  const ratio = scalar(data[6]);
  if (typeof rotation !== 'number' || !radius || radius <= 0 || !ratio || ratio <= 0 || ratio > 1) return;
  return Object.assign(arc, { kind: 'elliptic-arc', rotationRadians: rotation, semiMajor: radius, axisRatio: ratio });
}

function curveSegment(segment: unknown): VisualPart | undefined {
  const end = xy(segment);
  if (end) return { kind: 'line', end };
  if (!segment || typeof segment !== 'object' || Object.keys(segment).length !== 1) return;
  if ('a' in segment) return arcSegment(segment.a);
  if ('c' in segment && Array.isArray(segment.c) && segment.c.length === 2) {
    const target = xy(segment.c[0]);
    const through = xy(segment.c[1]);
    if (target && through) return { kind: 'circular-arc', end: target, through };
  }
  if ('b' in segment && Array.isArray(segment.b) && segment.b.length === 3) {
    const [target, first, second] = segment.b.map(xy);
    if (target && first && second) return { kind: 'cubic-bezier', end: target, first, second };
  }
}

function curveArtwork(parts: unknown, polygon: boolean): VisualPart | undefined {
  if (!Array.isArray(parts) || !parts.length) return;
  const paths: VisualPart[] = [];
  for (const path of parts) {
    if (!Array.isArray(path) || path.length < 2) return;
    const start = xy(path[0]);
    if (!start) return;
    const segments: VisualPart[] = [];
    let previous = start;
    for (const raw of path.slice(1)) {
      const segment = curveSegment(raw);
      if (!segment) return;
      const end = xy(segment.end);
      if (!end) return;
      if (Array.isArray(segment.center) && !segment.minor && previous[0] === end[0] && previous[1] === end[1]) {
        if (segment.center[0] === end[0] && segment.center[1] === end[1]) return;
        if (segment.kind === 'circular-arc') segment.fullCircle = true;
        else segment.fullEllipse = true;
      }
      segments.push(segment);
      previous = end;
    }
    paths.push({ kind: polygon ? 'ring' : 'path', start, segments });
  }
  return { kind: polygon ? 'curve-polygon' : 'curve-polyline', paths };
}

export function localArtwork(geometry: Input): VisualPart | undefined {
  const point = tuple([geometry.x, geometry.y]);
  if (point) return { kind: 'point', coordinates: point };
  if ('curveRings' in geometry) return curveArtwork(geometry.curveRings, true);
  if ('curvePaths' in geometry) return curveArtwork(geometry.curvePaths, false);
  const parts = geometry.rings ?? geometry.paths;
  if (!Array.isArray(parts) || !parts.length) return;
  const coordinates: number[][][] = [];
  for (const path of parts) {
    if (!Array.isArray(path) || !path.length) return;
    const line: number[][] = [];
    for (const position of path) {
      const pair = xy(position);
      if (!pair) return;
      line.push(pair);
    }
    coordinates.push(line);
  }
  return { kind: geometry.rings ? 'polygon' : 'polyline', coordinates };
}

export function markerFrame(part: VisualPart, frame: Input, anchor: Input): void {
  const bounds = tuple([frame.xmin, frame.ymin, frame.xmax, frame.ymax]);
  if (bounds) part.frame = bounds;
  const origin = tuple([anchor.x, anchor.y]);
  if (origin) part.anchor = part.anchorUnits === 'absolute' ? origin.map((value) => points(value)) : origin;
}
