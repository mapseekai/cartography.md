import { expect, it } from 'vitest';
import { cimSymbolToStyle } from '#src/adapters/cim';
import { localArtwork } from '#src/adapters/cim-composition';
import { parseQgis } from '#src/adapters/qgis';
import { visualPart } from '#src/adapters/qgis-composition';
import { initializeDocument } from '#src/init';
import { required } from './helpers.js';

const stroke = {
  type: 'CIMSolidStroke',
  color: [0, 226, 0, 255],
  width: 2,
  capStyle: 'Butt',
  joinStyle: 'Miter',
  miterLimit: 10,
};
const fill = { type: 'CIMSolidFill', color: [239, 239, 240, 0] };
const interior = {
  type: 'CIMPolygonSymbol',
  symbolLayers: [
    Object.assign({}, stroke, { width: 0.6, color: [225, 225, 225, 255] }),
    Object.assign({}, fill, { color: [0, 0, 0, 255] }),
  ],
};
const ring = [[[0, 2], { a: [[0, 2], [0, 0], 0, 1] }]];
const marker = {
  type: 'CIMVectorMarker',
  size: 8,
  frame: { xmin: -2, ymin: -2, xmax: 2, ymax: 2 },
  markerGraphics: [{ geometry: { curveRings: ring }, symbol: interior }],
};

function read(type: string, ...symbolLayers: unknown[]): NonNullable<ReturnType<typeof cimSymbolToStyle>> {
  return required(cimSymbolToStyle({ type, symbolLayers }));
}

it('isolates marker ink and width from the enclosing area in either paint order', () => {
  for (const layers of [
    [marker, stroke, fill],
    [stroke, fill, marker],
  ]) {
    const { style } = read('CIMPolygonSymbol', ...layers);
    expect(style).toMatchObject({
      outlineWidth: { value: 2 },
      outlineColor: '#00e200',
      fillColor: 'rgba(239, 239, 240, 0)',
    });
    expect(required(style.composition).find((p) => p.kind === 'vector')).toMatchObject({
      artwork: [
        {
          kind: 'curve-polygon',
          paths: [
            {
              kind: 'ring',
              start: [0, 2],
              segments: [
                {
                  kind: 'circular-arc',
                  end: [0, 2],
                  center: [0, 0],
                  clockwise: true,
                  minor: false,
                  fullCircle: true,
                },
              ],
            },
          ],
          layers: [{ width: '0.6pt', color: '#e1e1e1' }, { color: '#000000' }],
        },
      ],
    });
  }
  const point = read('CIMPointSymbol', marker);
  expect(point.style).toMatchObject({ fillColor: '#000000', outlineWidth: { value: 0.6 } });
  expect(point.records.find((row) => row.kind === 'marker-geometry')).toMatchObject({ status: 'preserved' });
});

it('does not synthesize a filled area, main stroke or casing from a marker', () => {
  const lineMarker = Object.assign({}, marker, {
    markerGraphics: [
      {
        geometry: {
          paths: [
            [
              [0, 0],
              [1, 1],
            ],
          ],
        },
        symbol: { type: 'CIMLineSymbol', symbolLayers: [Object.assign({}, stroke, { width: 1.4 })] },
      },
    ],
  });
  const line = read('CIMLineSymbol', lineMarker, stroke);
  expect(line.style.strokeWidth).toEqual({ value: 2, unit: 'pt' });
  expect(line.style.casingWidth).toBeUndefined();
  expect(read('CIMLineSymbol', lineMarker).style.strokeWidth).toBeUndefined();
  expect(read('CIMPolygonSymbol', marker).style.fillColor).toBeUndefined();
  expect(line.records.find((row) => row.kind === 'marker-geometry')).toMatchObject({ status: 'preserved' });
  expect(line.records.find((row) => row.kind === 'symbol')).toMatchObject({ status: 'preserved' });
  expect(line.records[0]).toMatchObject({ status: 'approximated' });
});

it('keeps curved edges in order and rejects incomplete curve paths without partial conversion', () => {
  expect(
    localArtwork({
      curvePaths: [
        [
          [0, 0],
          [1, 2],
          {
            c: [
              [3, 3],
              [2, 1],
            ],
          },
          {
            b: [
              [5, 6],
              [4, 3],
              [5, 4],
            ],
          },
          { a: [[7, 6], [6, 6], 1, 0, 0, 1, 0.5] },
        ],
      ],
    }),
  ).toMatchObject({
    kind: 'curve-polyline',
    paths: [
      {
        start: [0, 0],
        segments: [
          { kind: 'line', end: [1, 2] },
          { kind: 'circular-arc', end: [3, 3], through: [2, 1] },
          { kind: 'cubic-bezier', end: [5, 6], first: [4, 3], second: [5, 4] },
          { kind: 'elliptic-arc', end: [7, 6], axisRatio: 0.5, clockwise: false },
        ],
      },
    ],
  });
  for (const bad of [
    { a: [[0, 1], [0, 0], 0, 7] },
    { b: [[1, 2]] },
    { a: [[1, 1], [0, 0], 1, 1, 0, 1, -1] },
    {
      c: [
        [0, 1],
        [1, Infinity],
      ],
    },
  ]) {
    expect(localArtwork({ curveRings: [[[1, 0], [2, 1], bad]] })).toBeUndefined();
  }
});

const offset = (value: number): Record<string, unknown> => ({ type: 'CIMGeometricEffectOffset', offset: value, method: 'Square' });

const shifted = (x: number): Record<string, unknown> => Object.assign({}, marker, { offsetX: x });

it('isolates geometry-normal offsets, phases and dashes to the layers that own them', () => {
  const dash = { type: 'CIMGeometricEffectDashes', controlPointEnding: 'HalfPattern', offsetAlongLine: -3 };
  const a = Object.assign({}, stroke, { effects: [offset(7.5), dash] });
  const b = Object.assign({}, stroke, {
    effects: [offset(15), { type: 'CIMGeometricEffectDashes', dashTemplate: [4, 2] }],
  });
  const { style } = read('CIMLineSymbol', a, b);
  expect(style.offset).toBeUndefined();
  expect(style.dash).toBeUndefined();
  const wider = Object.assign({}, stroke, { width: 8 });
  expect(read('CIMLineSymbol', a, wider).style.casingWidth).toBeUndefined();
  expect(read('CIMLineSymbol', stroke, wider).style.casingWidth).toEqual({ value: 3, unit: 'pt' });
  expect(style.composition).toMatchObject([
    {
      effects: [
        { reference: 'geometry-normal', offset: '7.5pt' },
        { pattern: 'solid', corners: 'half-pattern', phase: '-3pt' },
      ],
    },
    { effects: [{ reference: 'geometry-normal', offset: '15pt' }, { pattern: ['4pt', '2pt'] }] },
  ]);
  expect(read('CIMPointSymbol', shifted(-2), shifted(3)).style.offset).toBeUndefined();
  expect(read('CIMPointSymbol', shifted(-2)).style.offset).toEqual({ value: -2, unit: 'pt' });
});

const part = (type: string, placePerPart: boolean): Record<string, unknown> =>
  Object.assign({}, marker, { markerPlacement: { type, placePerPart, seed: 0, keepUpright: false } });

it('retains explicit false, zero seeds and multipart placement for each marker', () => {
  const result = read(
    'CIMLineSymbol',
    part('CIMMarkerPlacementAlongLineSameSize', true),
    part('CIMMarkerPlacementAtRatioPositions', false),
  );
  expect(result.style.composition).toMatchObject([
    { placement: { kind: 'along-line', perPart: true, seed: 0, keepUpright: false } },
    { placement: { kind: 'ratios', perPart: false } },
  ]);
});

it('requires complete local evidence before accepting stroke or graphic fidelity', () => {
  for (const attrs of [
    { width: 0 },
    { joinStyle: 'Other' },
    { height3D: 1 },
    { effects: [{ type: 'CIMGeometricEffectRotate', angle: 5 }] },
  ]) {
    expect(read('CIMLineSymbol', Object.assign({}, stroke, attrs)).records[0]).toMatchObject({
      status: 'approximated',
    });
  }
  const result = read(
    'CIMPointSymbol',
    Object.assign({}, marker, {
      markerGraphics: [
        {
          geometry: {
            paths: [
              [
                [1, 2, 3],
                [4, 5, 6],
              ],
            ],
          },
          symbol: interior,
        },
      ],
    }),
  );
  expect(result.records.find((row) => row.kind === 'marker-geometry')).toMatchObject({ status: 'approximated' });
});

function pattern(kind: string, values: Record<string, string>): ReturnType<typeof visualPart> {
  return visualPart(kind, new Map(Object.entries(values)), {}, {});
}

it('retains QGIS pattern origins, clipping, density and reproducible random seeds', () => {
  expect(
    pattern('RandomMarkerFill', {
      point_count: '10',
      count_method: '0',
      density_area: '250',
      density_area_unit: 'MM',
      seed: '781582456',
      clip_points: '0',
    }),
  ).toMatchObject({ count: 10, countMode: 'absolute', densityArea: '250mm', seed: 781582456, clip: false });
  expect(
    pattern('CentroidFill', {
      clip_points: '1',
      clip_on_current_part_only: '0',
      point_on_all_parts: '0',
      point_on_surface: '1',
    }),
  ).toMatchObject({ clip: true, clipCurrentPart: false, perPart: false, placement: 'interior' });
  expect(pattern('LinePatternFill', { coordinate_reference: 'feature', clip_mode: 'during_render' })).toMatchObject({
    origin: 'feature',
    clipping: 'during-render',
  });
  expect(
    pattern('PointPatternFill', { coordinate_reference: 'viewport', clip_mode: 'shape', seed: '0' }),
  ).toMatchObject({ origin: 'viewport', clipping: 'shape', seed: 0 });
  expect(pattern('RandomMarkerFill', { count_method: '1', seed: '-1' })).toEqual({
    kind: 'pattern',
    countMode: 'density',
  });
});

function parse(extra: string): ReturnType<typeof parseQgis> {
  const body =
    '<prop k="style" v="solid"/><prop k="color" v="255,0,0,255"/><prop k="outline_style" v="solid"/><prop k="outline_color" v="0,0,0,255"/><prop k="outline_width" v="0.26"/><prop k="joinstyle" v="bevel"/><prop k="offset" v="0,0"/>';
  return parseQgis(
    Buffer.from(
      '<qgis><renderer-v2 type="singleSymbol"><symbols><symbol type="fill" name="0"><layer class="SimpleFill">' +
        body +
        extra +
        '</layer></symbol></symbols></renderer-v2></qgis>',
    ),
    'fill.qml',
  );
}

it('keeps the fill join in composition and leaves unknown options for review', () => {
  const known = parse('');
  expect(required(known.elements[0]).style.composition).toMatchObject([
    { join: 'bevel', strokeWidth: '0.26mm', strokeAlignment: 'center' },
  ]);
  expect(known.inventory.find((row) => row.kind === 'symbol-layer')).toMatchObject({ status: 'preserved' });
  expect(
    parse('<prop k="geometryModifier" v="unknown"/>').inventory.find((row) => row.kind === 'symbol-layer'),
  ).toMatchObject({ status: 'approximated' });
});

it('keeps mask targets and raster contrast limits in the report only', () => {
  const xml =
    '<qgis><projectlayers><maplayer type="vector"><layername>towns</layername><labeling type="simple"><settings><text-style fontFamily="Arial" fontSize="9" fontKerning="1" forcedItalic="1"><text-mask maskEnabled="1" maskSize="2.6" maskSizeUnits="MM" maskOpacity="1" maskedSymbolLayers="PRIVATE_TARGET"/></text-style></settings></labeling></maplayer><maplayer type="raster"><layername>image</layername><pipe><rasterrenderer type="singlebandgray" gradient="WhiteToBlack"><contrastEnhancement><minValue>122</minValue><maxValue>130</maxValue><algorithm>StretchToMinimumMaximum</algorithm></contrastEnhancement></rasterrenderer></pipe></maplayer></projectlayers></qgis>';
  const ir = parseQgis(Buffer.from(xml), 'labels.qgs');
  expect(ir.inventory.find((row) => row.kind === 'text-mask')).toMatchObject({
    metadata: { maskedSymbolLayers: 'PRIVATE_TARGET' },
  });
  expect(ir.inventory.find((row) => row.kind === 'raster-renderer')).toMatchObject({
    metadata: { contrast: { minimum: 122, maximum: 130 } },
  });
  const { document } = initializeDocument(ir, { name: 'Test', sourceFile: 'labels.qgs' });
  expect(document).toContain('"width":"2.6mm"');
  expect(document).toContain('"colors":["#ffffff","#000000"]');
  expect(document).not.toMatch(/PRIVATE_TARGET|122|130/);
});
