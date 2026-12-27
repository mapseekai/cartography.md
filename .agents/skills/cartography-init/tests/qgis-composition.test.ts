import { expect, it } from 'vitest';
import { visualPart } from '#src/adapters/qgis-composition';

it('keeps signed offsets, per-axis pattern units and nested marker order', () => {
  const part = visualPart(
    'PointPatternFill',
    new Map(
      Object.entries({
        distance_x: '3',
        distance_y: '5',
        distance_y_unit: 'Pixels',
        angle: '135',
        displacement_x: '-1',
        offset_x: '2',
        offset_y: '-4',
        offset_y_unit: 'Point',
        seed: '1234',
        geometryModifier: 'privateField',
      }),
    ),
    {
      pattern: 'point grid',
      composition: [
        { kind: 'marker', size: '3mm' },
        { kind: 'marker', size: '1mm' },
      ],
    },
    {},
  );
  expect(part).toEqual({
    kind: 'pattern',
    pattern: 'point grid',
    seed: 1234,
    spacingX: '3mm',
    spacingY: '5px',
    rotation: 135,
    displacementX: '-1mm',
    offsetX: '2mm',
    offsetY: '-4pt',
    composition: [
      { kind: 'marker', size: '3mm' },
      { kind: 'marker', size: '1mm' },
    ],
  });
});

it('keeps joins, caps and dash phase independent of stroke width', () => {
  expect(
    visualPart(
      'SimpleLine',
      new Map(
        Object.entries({
          offset: '-1',
          offset_unit: 'Pixels',
          dash_pattern_offset: '0.5',
          joinstyle: 'bevel',
          capstyle: 'flat',
        }),
      ),
      {
        strokeColor: '#000000',
        strokeWidth: { value: 2, unit: 'pt' },
        dash: [
          { value: 3, unit: 'px' },
          { value: 4, unit: 'px' },
        ],
      },
      {},
    ),
  ).toEqual({
    kind: 'stroke',
    offset: '-1px',
    reference: 'geometry-normal',
    dashOffset: '0.5mm',
    join: 'bevel',
    cap: 'butt',
    strokeColor: '#000000',
    strokeWidth: '2pt',
    dash: ['3px', '4px'],
  });
});

it('keeps a marker rotation and its active shadow without asset or field references', () => {
  const layer = {
    effect: {
      '@_type': 'effectStack',
      effect: [
        { '@_type': 'dropShadow', '@_enabled': '0', prop: { '@_k': 'offset_distance', '@_v': '42' } },
        {
          '@_type': 'dropShadow',
          '@_enabled': '1',
          prop: [
            { '@_k': 'offset_distance', '@_v': '2' },
            { '@_k': 'color', '@_v': '10,20,30,255' },
          ],
        },
      ],
    },
  };
  expect(
    visualPart(
      'SvgMarker',
      new Map(
        Object.entries({
          angle: '-15',
          offset: '0,-2',
          offset_unit: 'Pixels',
          name: '/private/icon.svg',
          data: 'base64:abc',
        }),
      ),
      { symbol: 'vector marker' },
      layer,
    ),
  ).toEqual({
    kind: 'marker',
    symbol: 'vector marker',
    rotation: -15,
    offsetX: '0px',
    offsetY: '-2px',
    effects: [{ kind: 'shadow', distance: '2mm', color: '#0a141e' }],
  });
});

it('uses color ramp endpoints and sorted stops while omitting malformed values', () => {
  const layer = {
    colorramp: {
      Option: {
        Option: [
          { '@_name': 'color1', '@_value': '0,0,0,255' },
          { '@_name': 'color2', '@_value': '255,255,255,255' },
          { '@_name': 'stops', '@_value': '0.7;0,255,0,255:0.3;0,0,255,255:2;0,0,0,255' },
        ],
      },
    },
  };
  expect(
    visualPart(
      'GradientFill',
      new Map(
        Object.entries({
          gradient_color_type: '1',
          type: '1',
          offset: '1,2',
          offset_unit: 'MapUnit',
          angle: 'Infinity',
        }),
      ),
      { pattern: 'gradient' },
      layer,
    ),
  ).toEqual({
    kind: 'gradient',
    pattern: 'gradient',
    gradientType: 'radial',
    stops: [
      { position: 0, color: '#000000' },
      { position: 0.3, color: '#0000ff' },
      { position: 0.7, color: '#00ff00' },
      { position: 1, color: '#ffffff' },
    ],
  });
});
