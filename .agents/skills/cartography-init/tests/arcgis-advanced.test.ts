import { required } from './helpers.js';
import { describe, expect, it } from 'vitest';
import { extractAdvanced } from '#src/adapters/arcgis-advanced';
import { emptyExtracted } from '#src/ir';
import { initializeDocument, VerificationError } from '#src/init';

const red = { type: 'CIMRGBColor', values: [255, 0, 0, 100] };
const blue = { type: 'CIMRGBColor', values: [0, 0, 255, 50] };
const ramp = { type: 'CIMLinearContinuousColorRamp', fromColor: red, toColor: blue };
const fill = { type: 'CIMPolygonSymbol', symbolLayers: [{ type: 'CIMSolidFill', color: red }] };

function extract(renderer: Record<string, unknown>): ReturnType<typeof emptyExtracted> {
  const ir = emptyExtracted({ kind: 'lyrx' });
  const path = String(renderer.type).endsWith('Colorizer') ? 'colorizer' : 'renderer';
  extractAdvanced(renderer, 'layerDefinitions[0].' + path, 'water', ir);
  expect(new Set(ir.inventory.map((item) => item.path)).size).toBe(ir.inventory.length);
  expect(ir.elements.every((element) => Object.keys(element.style).length)).toBe(true);
  const generate = (): ReturnType<typeof initializeDocument> => initializeDocument(ir, { sourceFile: 'water.lyrx' });
  if (ir.elements.length) generate();
  else expect(generate).toThrow(VerificationError);
  return ir;
}

describe('advanced CIM renderers', () => {
  it('keeps ordered multipart heat stops and weights with data outside the design', () => {
    const ir = extract({
      type: 'CIMHeatMapRenderer',
      field: 'weight',
      searchRadius: 16,
      pixelIntensityStops: [0, 20],
      colorScheme: { type: 'CIMMultipartColorRamp', weights: [1], colorRamps: [ramp] },
    });
    expect(ir.elements.map((element) => element.style.color)).toEqual(['#ff0000', 'rgba(0, 0, 255, 0.5)']);
    expect(ir.bindings).toContainEqual(
      expect.objectContaining({
        expression: 'weight',
        elementIndices: [0, 1],
        condition: expect.objectContaining({ searchRadius: 16, pixelIntensityStops: [0, 20] }),
      }),
    );
    expect(ir.inventory).toContainEqual(
      expect.objectContaining({
        path: 'layerDefinitions[0].renderer.colorScheme.colorRamps[0]',
        metadata: expect.objectContaining({ weight: 1 }),
      }),
    );
    expect(initializeDocument(ir, { sourceFile: 'water.lyrx' }).document).not.toContain('pixelIntensityStops');
  });

  it('keeps chart series aligned across disabled layers and identical labels', () => {
    const marker = { type: 'CIMPieChartMarker', parts: [{ polygonSymbol: fill }, { polygonSymbol: fill }] };
    const ir = extract({
      type: 'CIMChartRenderer',
      fieldNames: ['rain', 'snow'],
      fieldLabels: ['water', 'water'],
      chartSymbol: {
        symbol: { type: 'CIMPointSymbol', symbolLayers: [Object.assign({}, marker, { enable: false }), marker] },
      },
    });
    expect(ir.elements).toHaveLength(2);
    expect(ir.bindings.map((item) => [item.expression, item.elementIndices])).toEqual([
      ['rain', [0]],
      ['snow', [1]],
    ]);
    expect(ir.inventory).toContainEqual(
      expect.objectContaining({
        path: 'layerDefinitions[0].renderer.chartSymbol.symbol.symbolLayers[0]',
        elementIndices: [],
      }),
    );
  });

  it('links proportional expressions to the minimum symbol only', () => {
    const ir = extract({
      type: 'CIMProportionalRenderer',
      valueExpressionInfo: { expression: '$feature.water' },
      minDataValue: 0,
      maxDataValue: 12,
      minSymbol: { symbol: fill },
      useDefaultSymbol: false,
      defaultSymbol: { symbol: fill },
    });
    expect(ir.elements).toHaveLength(1);
    expect(ir.bindings[0]).toMatchObject({
      expression: '$feature.water',
      condition: { minDataValue: 0, maxDataValue: 12 },
      elementIndices: [0],
    });
  });

  it('keeps dot density settings and field assignments', () => {
    const ir = extract({
      type: 'CIMDotDensityRenderer',
      fieldNames: ['count'],
      dotValue: 20,
      dotSize: 3,
      randomSeed: 0,
      dotDensitySymbol: {
        symbol: { type: 'CIMPolygonSymbol', symbolLayers: [{ type: 'CIMCharacterMarker', character: 'x', size: 3 }] },
      },
    });
    expect(required(ir.elements[0]).style.size).toEqual({ value: 3, unit: 'pt' });
    expect(ir.bindings[0]).toMatchObject({
      expression: 'count',
      condition: { dotValue: 20, randomSeed: 0 },
      elementIndices: [0],
    });
  });

  it('binds each dot marker to its own field, preserving polygon context', () => {
    const dot = { type: 'CIMCharacterMarker', characterIndex: 65, size: 3 };
    const ir = extract({
      type: 'CIMDotDensityRenderer',
      fieldNames: ['rain', 'snow'],
      dotValue: 4,
      dotDensitySymbol: {
        symbol: Object.assign({}, fill, {
          symbolLayers: [...fill.symbolLayers, Object.assign({}, dot, { enable: false }), dot],
        }),
      },
    });
    expect(ir.elements).toHaveLength(2);
    expect(ir.bindings).toMatchObject([
      { expression: 'rain', elementIndices: [] },
      { expression: 'snow', elementIndices: [1] },
    ]);
    expect(required(ir.inventory.find((item) => item.path.endsWith('symbolLayers[0]'))).elementIndices).toEqual([0]);
  });

  it('retains native variable ranges and expressions on active proportional elements', () => {
    const ir = extract({
      type: 'CIMProportionalRenderer',
      field: 'weight',
      minSymbol: { symbol: fill },
      visualVariables: [
        { type: 'CIMColorVisualVariable', minValue: 0, maxValue: 10, expression: '$feature.code', colorRamp: ramp },
      ],
    });
    expect(ir.bindings[1]).toMatchObject({
      expression: '$feature.code',
      condition: { minValue: 0, maxValue: 10 },
      elementIndices: [0, 1, 2],
    });
  });

  it('keeps disabled renderers out of the draft', () => {
    const ir = extract({ type: 'CIMHeatMapRenderer', enable: false, colorScheme: ramp });
    expect(ir.elements).toEqual([]);
    expect(ir.inventory[0]).toMatchObject({ status: 'externalized' });
  });

  it('retains numeric range boundaries, exclusions and no-data separately', () => {
    const ir = extract({
      type: 'CIMRasterClassifyColorizer',
      field: 'height',
      minimumBreak: -10,
      normalizationField: 'width',
      classBreaks: [
        { upperBound: 0, color: red },
        { upperBound: 12, color: blue },
      ],
      noDataColor: red,
      useExclusionColor: false,
      exclusionColor: blue,
    });
    expect(ir.elements).toHaveLength(3);
    expect(ir.bindings.filter((item) => item.expression === 'height')).toMatchObject([
      { condition: { lowerBound: -10, upperBound: 0, normalizationField: 'width' }, elementIndices: [0] },
      { condition: { lowerBound: 0, upperBound: 12 }, elementIndices: [1] },
    ]);
    expect(required(ir.inventory.find((item) => item.path.endsWith('.noDataColor'))).elementIndices).toEqual([2]);
  });

  it('keeps raster groups, class arrays, and hidden classes separate', () => {
    const ir = extract({
      type: 'CIMRasterUniqueValueColorizer',
      fieldName: 'code',
      groups: [
        {
          heading: 'kinds',
          classes: [
            { values: ['0', '1'], color: red },
            { visible: false, values: ['2'], color: blue },
          ],
        },
      ],
    });
    expect(ir.elements).toHaveLength(1);
    expect(ir.bindings).toMatchObject([
      { condition: { values: ['0', '1'] }, elementIndices: [0] },
      { condition: { values: ['2'], visible: false }, elementIndices: [] },
    ]);
  });

  it('keeps sparse color map entries aligned even with an unsupported color', () => {
    const ir = extract({ type: 'CIMRasterColorMapColorizer', bandID: 0, values: [0, 5, 9], colors: [red, null, blue] });
    expect(ir.elements).toHaveLength(2);
    expect(ir.bindings).toMatchObject([
      { condition: { bandID: 0, value: 0 }, elementIndices: [0] },
      { condition: { value: 5 }, elementIndices: [] },
      { condition: { value: 9 }, elementIndices: [1] },
    ]);
  });

  it('extracts stretch stops, preserving native range and ignoring unused backgrounds', () => {
    const ir = extract({
      type: 'CIMRasterStretchColorizer',
      bandIndex: 0,
      invert: true,
      colorRamp: ramp,
      displayBackgroundValue: false,
      backgroundColor: blue,
      stretchClasses: [{ label: 'zero', value: 0 }],
      connectionString: 'secret',
    });
    expect(ir.elements).toHaveLength(2);
    expect(ir.inventory).toContainEqual(
      expect.objectContaining({
        path: 'layerDefinitions[0].colorizer.stretchClasses[0]',
        metadata: { value: 0, label: 'zero' },
      }),
    );
    expect(JSON.stringify(ir)).not.toContain('secret');
  });

  it.each(['CIMHeatMapRenderer', 'CIMDictionaryRenderer', 'CIMUnknownColorizer'])(
    'accounts for native-only %s',
    (type) => {
      const ir = extract({ type });
      expect(ir.elements).toEqual([]);
      expect(ir.inventory[0]).toMatchObject({ elementIndices: [], reason: expect.any(String) });
      expect(ir.skipped).toHaveLength(1);
    },
  );
});
