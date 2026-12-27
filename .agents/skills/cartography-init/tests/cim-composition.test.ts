import { required } from './helpers.js';
import { expect, it } from 'vitest';
import { cimSymbolToStyle } from '#src/adapters/cim';

const pt = (value: number): string => `${value}pt`;
const stroke = { type: 'CIMSolidStroke', color: [255, 0, 0, 255], width: 1 };

it('keeps enabled paint and effects in order, including zeroes and independent offsets', () => {
  const result = required(
    cimSymbolToStyle({
      type: 'CIMLineSymbol',
      symbolLayers: [
        Object.assign({}, stroke, { enable: false }),
        Object.assign({}, stroke, {
          offsetX: 0,
          offsetY: -3,
          capStyle: 'Round',
          joinStyle: 'Miter',
          effects: [
            { type: 'CIMGeometricEffectDashes', dashTemplate: [3, 1], offsetAlongLine: 0 },
            { type: 'CIMGeometricEffectWave', amplitude: 4, period: 9, waveform: 'Sinus', seed: 0 },
            { type: 'CIMGeometricEffectReverse', enable: false },
          ],
        }),
        Object.assign({}, stroke, { width: 5, effects: [{ type: 'CIMGeometricEffectOffset', offset: 2 }] }),
      ],
      effects: [{ type: 'CIMGeometricEffectReverse', reverse: false }],
    }),
  );
  expect(result.style.composition).toMatchObject([
    {
      kind: 'stroke',
      color: '#ff0000',
      width: pt(1),
      offsetX: pt(0),
      offsetY: pt(-3),
      cap: 'round',
      join: 'miter',
      effects: [
        { kind: 'dash', pattern: [pt(3), pt(1)], phase: pt(0) },
        { kind: 'wave', amplitude: pt(4), period: pt(9), waveform: 'sinus', seed: 0 },
      ],
    },
    { kind: 'stroke', width: pt(5), effects: [{ kind: 'offset', offset: pt(2) }] },
    { kind: 'symbol-effects', effects: [{ kind: 'reverse', reverse: false }] },
  ]);
  expect(result.skippedReasons).toEqual([]);
});

it('keeps glyph paint, vector artwork and placement independent of renderer metadata', () => {
  const symbol = { type: 'CIMLineSymbol', symbolLayers: [stroke] };
  const result = required(
    cimSymbolToStyle({
      type: 'CIMPointSymbol',
      symbolLayers: [
        { type: 'CIMCharacterMarker', characterIndex: 9733, fontFamilyName: 'Symbols', size: 8, symbol },
        {
          type: 'CIMVectorMarker',
          frame: { xmin: 1, ymin: 2, xmax: 5, ymax: 6 },
          rotation: 15,
          primitiveName: 'secret',
          markerPlacement: {
            type: 'CIMMarkerPlacementAlongLineSameSize',
            angleToLine: false,
            placementTemplate: [10, 3],
            endings: 'WithMarkers',
          },
          markerGraphics: [
            {
              geometry: {
                paths: [
                  [
                    [1, 2],
                    [5, 6],
                  ],
                ],
                spatialReference: { wkid: 42 },
              },
              symbol,
              textString: 'secret',
            },
          ],
        },
        { type: 'CIMPictureMarker', url: 'file:///secret.png', size: 7 },
      ],
    }),
  );
  expect(result.style.composition).toMatchObject([
    { kind: 'glyph', glyph: '★', fontFamily: 'Symbols', size: pt(8), layers: [{ kind: 'stroke' }] },
    {
      kind: 'vector',
      frame: [1, 2, 5, 6],
      rotation: 15,
      placement: { kind: 'along-line', alignToLine: false, intervals: [pt(10), pt(3)] },
      artwork: [
        {
          kind: 'polyline',
          coordinates: [
            [
              [1, 2],
              [5, 6],
            ],
          ],
          layers: [{ kind: 'stroke', width: pt(1) }],
        },
      ],
    },
    { kind: 'picture-marker', size: pt(7) },
  ]);
  expect(JSON.stringify(result.style)).not.toMatch(/secret|CIM|wkid|primitiveName|markerGraphics/);
});

it('retains gradient endpoints and reports unknown effects', () => {
  const result = required(
    cimSymbolToStyle({
      type: 'CIMPolygonSymbol',
      symbolLayers: [
        {
          type: 'CIMGradientFill',
          gradientMethod: 'Linear',
          colorRamp: { fromColor: [255, 0, 0], toColor: [0, 0, 255] },
        },
      ],
      effects: [{ type: 'CIMGeometricEffectUnknown' }],
    }),
  );
  expect(result.style.composition).toMatchObject([
    { kind: 'gradient', method: 'linear', colors: ['#ff0000', '#0000ff'] },
  ]);
  expect(result.skippedReasons).toContain('Unsupported CIM geometric effect: CIMGeometricEffectUnknown');
});

it('distinguishes default dash lengths from invalid custom lengths', () => {
  const result = required(
    cimSymbolToStyle({
      type: 'CIMLineSymbol',
      symbolLayers: [stroke],
      effects: [
        { type: 'CIMGeometricEffectDashes', lineDashEnding: 'NoConstraint' },
        { type: 'CIMGeometricEffectDashes', dashTemplate: [-2, 1] },
      ],
    }),
  );
  expect(required(result.style.composition).at(-1)).toEqual({
    kind: 'symbol-effects',
    effects: [{ kind: 'dash', pattern: 'default', ends: 'no-constraint' }],
  });
  expect(result.style.dash).toBeUndefined();
  expect(result.records.filter((record) => record.kind === 'effect').map((record) => record.status)).toEqual([
    'approximated',
    'unsupported',
  ]);
});
