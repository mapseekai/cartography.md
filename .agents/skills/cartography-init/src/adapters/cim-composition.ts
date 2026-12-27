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
  fields(part, source, { beginPosition: 'start', randomness: 'randomness' }, scalar);
  const intervals = tuple(source.placementTemplate);
  if (intervals) part.intervals = intervals.map((value) => points(value));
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
    if (typeof template === 'undefined') {
      part.pattern = 'default';
      return part;
    }
    const pattern = tuple(template);
    if (!pattern || !pattern.every((n) => n >= 0) || !pattern.some((n) => n > 0)) return;
    part.pattern = pattern.map((value) => points(value));
  }
  if (kind === 'offset' && !part.offset) return;
  return part;
}

export function localArtwork(geometry: Input): VisualPart | undefined {
  const point = tuple([geometry.x, geometry.y]);
  if (point) return { kind: 'point', coordinates: point };
  const parts = geometry.rings ?? geometry.paths;
  if (!Array.isArray(parts) || !parts.length) return;
  const coordinates: number[][][] = [];
  for (const path of parts) {
    if (!Array.isArray(path) || !path.length) return;
    const line: number[][] = [];
    for (const position of path) {
      const pair = tuple(position);
      if (!pair || pair.length < 2) return;
      line.push(pair.slice(0, 2));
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
