import { expect, it } from 'vitest';
import { cimSymbolToStyle } from '#src/adapters/cim';
import { parseQgis } from '#src/adapters/qgis';
import { initializeDocument } from '#src/init';
import type { CoreStyleProps, ExtractedStyle } from '#src/ir';
import { required } from './helpers.js';

const pen = { type: 'CIMSolidStroke', width: 10, color: [10, 20, 30, 255] };
const line = { type: 'CIMLineSymbol', symbolLayers: [pen] };
const frame = { xmin: -10, ymin: 10, xmax: 90, ymax: 110 };
const paths = [
  [
    [0, 10],
    [80, 30],
  ],
];
const graphic = { geometry: { paths }, symbol: line };
const vector = {
  type: 'CIMVectorMarker',
  frame,
  size: 20,
  respectFrame: true,
  scaleSymbolsProportionally: true,
  markerGraphics: [graphic],
};
const point = (changes: Record<string, unknown>): NonNullable<ReturnType<typeof cimSymbolToStyle>> =>
  required(cimSymbolToStyle({ type: 'CIMPointSymbol', symbolLayers: [Object.assign({}, vector, changes)] }));

it('projects local artwork before rotation without mutating the native frame or applying the anchor twice', () => {
  const style = point({
    anchorPoint: { x: 0.25, y: 0 },
    anchorPointUnits: 'Relative',
    rotation: 90,
    offsetX: -3,
  }).style;
  expect(style).toMatchObject({
    size: { value: 16 },
    strokeWidth: { value: 2 },
    offset: { value: -3 },
    composition: [
      {
        size: '20pt',
        frame: [-10, 10, 90, 110],
        rotation: 90,
        anchor: [0.25, 0],
        projection: { scale: 0.2, bounds: [0, 10, 80, 30], centerDelta: ['0pt', '-8pt'] },
        artwork: [{ coordinates: paths, layers: [{ width: '10pt' }] }],
      },
    ],
  });
  expect(pen.width).toBe(10);
});

it('uses the geometry height without a frame and keeps fixed-width pens absolute', () => {
  expect(point({ respectFrame: false, size: 10, scaleSymbolsProportionally: false }).style).toMatchObject({
    size: { value: 40 },
    strokeWidth: { value: 10 },
    composition: [{ projection: { scale: 0.5, centerDelta: ['0pt', '0pt'] } }],
  });
});

it('projects dashed marker pens without changing their local phase or pattern', () => {
  const dash = { type: 'CIMGeometricEffectDashes', dashTemplate: [10, 20], offsetAlongLine: -3 };
  const symbol = { type: 'CIMLineSymbol', symbolLayers: [Object.assign({}, pen, { effects: [dash] })] };
  const result = point({ markerGraphics: [{ geometry: { paths }, symbol }] });
  expect(result.style.strokeWidth).toEqual({ value: 2, unit: 'pt' });
  expect(result.style.composition).toMatchObject([
    { artwork: [{ layers: [{ effects: [{ pattern: ['10pt', '20pt'], phase: '-3pt' }] }] }] },
  ]);
});

function repeated(distance: number): Record<string, unknown> {
  return Object.assign({}, vector, {
    markerPlacement: {
      type: 'CIMMarkerPlacementAlongLineSameSize',
      placementTemplate: [distance],
      offsetAlongLine: -2,
    },
  });
}

it('keeps hatch ink independent of an area boundary and scopes mixed spacing by layer', () => {
  const hatch = { type: 'CIMHatchFill', separation: 5, lineSymbol: line };
  const edge = Object.assign({}, pen, { width: 2 });
  const result = required(cimSymbolToStyle({ type: 'CIMPolygonSymbol', symbolLayers: [edge, hatch, repeated(5)] }));
  expect(result.style).toMatchObject({ outlineWidth: { value: 2 }, strokeWidth: { value: 10 } });
  expect(result.style.spacing).toBeUndefined();
});

it('projects the circular body and only the outward half of a centered pen', () => {
  const circle = { curveRings: [[[12, 20], { a: [[12, 20], [2, 20], 0, 1] }]] };
  const symbol = { type: 'CIMPolygonSymbol', angleAlignment: 'Map', symbolLayers: [pen] };
  const result = point({ markerGraphics: [{ geometry: circle, symbol }] });
  expect(result.style).toMatchObject({
    size: { value: 4 },
    outlineWidth: { value: 1 },
    composition: [
      {
        projection: { bounds: [-8, 10, 12, 30] },
        artwork: [{ layers: [{ angleReference: 'map' }, { width: '10pt' }] }],
      },
    ],
  });
  expect(result.records.find((r) => r.kind === 'marker-geometry')).toMatchObject({ status: 'preserved' });
});

it('ignores transparent padding and keeps other marker paints scoped', () => {
  const padding = {
    geometry: {
      rings: [
        [
          [-500, -500],
          [500, 500],
        ],
      ],
    },
    symbol: { type: 'CIMPolygonSymbol', symbolLayers: [{ type: 'CIMSolidFill', color: [0, 0, 0, 0] }] },
  };
  const { style } = point({ markerGraphics: [padding, graphic] });
  expect(style.size).toEqual({ value: 16, unit: 'pt' });
  expect(style.fillColor).toBeUndefined();
  expect(required(style.composition)[0]).toMatchObject({
    artwork: [{ layers: [{ color: 'rgba(0, 0, 0, 0)' }] }, { kind: 'polyline' }],
  });
});

it('does not publish local pens as page lengths when a transform cannot be established', () => {
  for (const changes of [
    { frame: Object.assign({}, frame, { ymax: 10 }) },
    {
      markerGraphics: [
        {
          geometry: {
            paths: [
              [
                [0, 10, 3],
                [80, 30, 5],
              ],
            ],
          },
          symbol: line,
        },
      ],
    },
    { effects: [{ type: 'CIMGeometricEffectScale', xScaleFactor: 2, yScaleFactor: 1 }] },
  ]) {
    const { style } = point(changes);
    expect(style.strokeWidth).toBeUndefined();
    expect(required(required(style.composition)[0]).projection).toBeUndefined();
    expect(style.size).toEqual({ value: 20, unit: 'pt' });
  }
});

it('scopes different repeat distances and never exposes marker pens on the host line', () => {
  const result = required(
    cimSymbolToStyle({ type: 'CIMLineSymbol', symbolLayers: [repeated(100), repeated(25), pen] }),
  );
  expect(result.style.spacing).toBeUndefined();
  expect(result.style.strokeWidth).toEqual({ value: 10, unit: 'pt' });
  expect(result.style.composition).toMatchObject([
    { placement: { intervals: ['100pt'], phase: '-2pt', spacingReference: 'path-repeat' } },
    { placement: { intervals: ['25pt'] } },
    { kind: 'stroke' },
  ]);
  expect(result.records.filter((r) => r.kind === 'placement').map((r) => r.status)).toEqual(['preserved', 'preserved']);
});

it('keeps unsupported modifiers under review and distinguishes zero width from transparent ink', () => {
  const effects = [
    { type: 'CIMGeometricEffectOffset', offset: 0, method: 'Square' },
    { type: 'CIMGeometricEffectOffset', offset: 3, method: 'Unmapped' },
    { type: 'CIMGeometricEffectReverse', reverse: false, vendorOption: true },
  ];
  const layer = Object.assign({}, pen, { width: 0, effects });
  const transparent = Object.assign({}, pen, { width: 0, color: [0, 0, 0, 0] });
  const result = required(cimSymbolToStyle({ type: 'CIMLineSymbol', symbolLayers: [layer, transparent] }));
  expect(result.records.filter((r) => r.kind === 'effect').map((r) => r.status)).toEqual([
    'preserved',
    'approximated',
    'approximated',
  ]);
  expect(result.style.composition).toMatchObject([{ zeroWidth: 'native' }, { zeroWidth: 'transparent' }]);
});

function qgis(xml: string): ExtractedStyle {
  return parseQgis(Buffer.from('<qgis>' + xml + '</qgis>'), 'test.qgs');
}

function single(kind: string, layers: string): CoreStyleProps {
  const ir = qgis(
    '<renderer-v2 type="singleSymbol"><symbols><symbol type="' +
      kind +
      '" name="0">' +
      layers +
      '</symbol></symbols></renderer-v2>',
  );
  return required(ir.elements[0]).style;
}

it('expands Qt pen presets in pen units and respects explicit custom intervals', () => {
  const props = '<prop k="line_width" v="2"/><prop k="line_style" v="dash dot dot"/>';
  const stroke = single('line', '<layer class="SimpleLine">' + props + '</layer>');
  expect(stroke.dash).toEqual([8, 4, 2, 4, 2, 4].map((value) => ({ value, unit: 'mm' })));
  const custom = single(
    'line',
    '<layer class="SimpleLine">' + props + '<prop k="use_custom_dash" v="1"/><prop k="customdash" v="3;5"/></layer>',
  );
  expect(custom.dash).toEqual([
    { value: 3, unit: 'mm' },
    { value: 5, unit: 'mm' },
  ]);
});

it('pairs area boundaries with the full pen and distinguishes cosmetic, absent and outward marker pens', () => {
  const outline =
    '<prop k="outline_style" v="solid"/><prop k="outline_width" v="0.46"/><prop k="outline_color" v="1,2,3,255"/>';
  const area = single('fill', '<layer class="SimpleFill">' + outline + '</layer>');
  expect(area.strokeWidth).toEqual({ value: 0.46, unit: 'mm' });
  expect(area.outlineWidth).toBeUndefined();
  const marker = (props: string): CoreStyleProps =>
    single('marker', '<layer class="SimpleMarker"><prop k="size" v="4"/>' + props + '</layer>');
  expect(marker(outline).composition).toMatchObject([{ penWidth: '0.46mm', outlineWidth: '0.23mm' }]);
  expect(marker(outline.replace('0.46', '0')).composition).toMatchObject([{ zeroWidth: 'cosmetic', pen: 'solid' }]);
  expect(marker(outline.replace('solid', 'no')).outlineWidth).toBeUndefined();
});

const maskLayer = (id: string): string =>
  '<maplayer><id>' +
  id +
  '</id><renderer-v2 type="singleSymbol"><symbols><symbol type="line" name="0">' +
  '<layer id="pen" class="SimpleLine"><prop k="line_width" v="1"/></layer></symbol></symbols></renderer-v2></maplayer>';

it('resolves forward references by both layer IDs, rejects partial targets and keeps data out of YAML', () => {
  const text =
    '<maplayer><id>labels</id><labeling type="simple"><settings><text-style fontFamily="Arial" fontSize="9" fontWeight="75">' +
    '<text-mask maskEnabled="1" maskSize="2.6" maskJoinStyle="128" maskedSymbolLayers="private_layer;pen"/></text-style></settings></labeling></maplayer>';
  const run = (id: string): ExtractedStyle =>
    qgis('<projectlayers>' + text + maskLayer('other') + maskLayer(id) + '</projectlayers>');
  const ir = run('private_layer');
  const row = ir.inventory.find((r) => r.kind === 'text-mask');
  expect(row).toMatchObject({
    metadata: { targetPaths: [expect.stringContaining('maplayer[2]/renderer-v2')] },
    elementIndices: [0],
  });
  expect(required(ir.elements[0]).rawTypography).toMatchObject({ fontWeight: 'bold' });
  expect(initializeDocument(ir, { sourceFile: 'test.qgs' }).document).not.toContain('private_layer');
  expect(run('missing').inventory.find((r) => r.kind === 'text-mask')).toMatchObject({ status: 'unresolved' });
});

it('preserves range order, point ranges and gaps without publishing data thresholds', () => {
  const ir = qgis(
    '<renderer-v2 type="graduatedSymbol" attr="private_attr"><ranges>' +
      '<range lower="1" upper="1" symbol="a"/><range lower="1.001" upper="3" symbol="a"/>' +
      '</ranges><symbols><symbol name="a" type="line"><layer class="SimpleLine">' +
      '<prop k="line_width" v="1"/></layer></symbol></symbols></renderer-v2>',
  );
  expect(ir.bindings.map((item) => item.condition)).toMatchObject([
    { order: 0, minimum: 1, maximum: 1, match: 'first-inclusive-range' },
    { order: 1, minimum: 1.001, maximum: 3, match: 'first-inclusive-range' },
  ]);
  expect(initializeDocument(ir, { sourceFile: 'test.qgs' }).document).not.toContain('private_attr');
});

it('retains band, reversed transfer, alpha and clipping in the report only', () => {
  const ir = qgis(
    '<pipe><rasterrenderer type="singlebandgray" gradient="WhiteToBlack" grayBand="3" alphaBand="4">' +
      '<contrastEnhancement><minValue>122</minValue><maxValue>130</maxValue><algorithm>StretchAndClipToMinimumMaximum</algorithm></contrastEnhancement></rasterrenderer></pipe>',
  );
  expect(ir.inventory.find((r) => r.kind === 'raster-renderer')).toMatchObject({
    metadata: {
      transfer: {
        minimum: 122,
        maximum: 130,
        band: 3,
        alphaBand: 4,
        outside: 'transparent',
        low: 255,
        high: 0,
        noData: 'source-mask',
      },
    },
  });
  expect(initializeDocument(ir, { sourceFile: 'test.qgs' }).document).not.toMatch(/122|130|alphaBand|grayBand/);
});
