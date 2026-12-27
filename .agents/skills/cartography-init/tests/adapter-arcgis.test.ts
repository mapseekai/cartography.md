import Database from 'better-sqlite3';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { parseLyrx, parseStylx } from '#src/adapters/arcgis';
import { cimSymbolToStyle } from '#src/adapters/cim';
import { initializeDocument } from '#src/init';
import { loadFixture, makeStylx, required } from './helpers.js';

describe('parseLyrx', () => {
  it.each([
    ['CIMRGBColor', [255, 0, 0], [255, 0, 0], '#ff0000'],
    ['CIMGrayColor', [128], [128, 128, 128], '#808080'],
    ['CIMHSVColor', [120, 100, 100], [0, 255, 0], '#00ff00'],
  ] as const)('preserves %s alpha in generated color tokens', (type, values, channels, opaque) => {
    const alphas = [0, 50, 100];
    const ir = parseLyrx(
      Buffer.from(
        JSON.stringify({
          layerDefinitions: alphas.map((alpha) => ({
            name: `water-${alpha}`,
            renderer: {
              type: 'CIMSimpleRenderer',
              symbol: {
                symbol: {
                  type: 'CIMPolygonSymbol',
                  symbolLayers: [{ type: 'CIMSolidFill', color: { type, values: [...values, alpha] } }],
                },
              },
            },
          })),
        }),
      ),
      'alpha.lyrx',
    );
    const expected = alphas.map((alpha) => (alpha === 100 ? opaque : `rgba(${channels.join(', ')}, ${alpha / 100})`));

    expect(ir.elements.map((element) => element.style.fillColor)).toEqual(expected);
    const result = initializeDocument(ir, { sourceFile: 'alpha.lyrx' });
    expect(Object.values(result.consolidated.tokens.colors)).toEqual(expected);
    for (const color of expected) expect(result.document).toContain(color);
    expect(ir.skipped).toEqual([]);
  });

  it('extracts CIM solid stroke/fill with pt units and hex colors', () => {
    const ir = parseLyrx(loadFixture('arcgis-min.lyrx'), 'arcgis-min.lyrx');
    expect(ir.source.kind).toBe('lyrx');
    const roads = required(ir.elements.find((e) => e.name === 'roads'));
    expect(roads.geometry).toBe('line');
    expect(roads.style.strokeColor).toBe('#3388ff');
    expect(roads.style.strokeWidth).toEqual({ value: 1.5, unit: 'pt' });
    const water = required(ir.elements.find((e) => e.name === 'water'));
    expect(water.geometry).toBe('polygon');
    expect(water.style.fillColor).toBe('#d8ecff');
  });

  it('skips unsupported CIM effects with reasons', () => {
    const ir = parseLyrx(loadFixture('arcgis-min.lyrx'), 'arcgis-min.lyrx');
    for (const skipped of ir.skipped) expect(skipped.reason.length).toBeGreaterThan(0);
  });

  it('binds CIM unique-value group values to their renderer field', () => {
    const ir = parseLyrx(
      Buffer.from(
        JSON.stringify({
          layerDefinitions: [
            {
              name: 'land use',
              renderer: {
                type: 'CIMUniqueValueRenderer',
                fields: ['kind'],
                groups: [
                  {
                    classes: [
                      {
                        label: 'park',
                        values: [['park']],
                        symbol: { symbol: { type: 'CIMPolygonSymbol', symbolLayers: [] } },
                      },
                    ],
                  },
                ],
              },
            },
          ],
        }),
      ),
      'unique.lyrx',
    );

    expect(ir.bindings).toContainEqual({
      source: 'lyrx',
      layer: 'park',
      family: 'land use',
      kind: 'field-ref',
      expression: 'kind = park',
      condition: expect.objectContaining({ fields: ['kind'], tuples: [['park']] }),
      elementIndices: [],
    });
  });

  it('records unsupported CIM symbols as skipped', () => {
    const ir = parseLyrx(
      Buffer.from(
        JSON.stringify({
          layerDefinitions: [
            {
              name: 'mesh',
              renderer: { type: 'CIMSimpleRenderer', symbol: { symbol: { type: 'CIMMeshSymbol', symbolLayers: [] } } },
            },
          ],
        }),
      ),
      'unsupported.lyrx',
    );

    expect(ir.skipped).toContainEqual({
      source: 'lyrx',
      layer: 'mesh',
      reason: 'Unsupported CIM symbol: CIMMeshSymbol',
    });
  });

  it('keeps both CIM offset axes in the glyph composition', () => {
    const result = required(
      cimSymbolToStyle({
        type: 'CIMPointSymbol',
        symbolLayers: [{ type: 'CIMCharacterMarker', character: 'A', size: 8, xoffset: 2, yoffset: 3 }],
      }),
    );

    expect(result.style.composition).toMatchObject([{ kind: 'glyph', offsetX: '2pt', offsetY: '3pt' }]);
    expect(result.skippedReasons).toEqual([]);
  });
});

function makeEmptyStylx(): Buffer {
  const dir = mkdtempSync(path.join(tmpdir(), 'stylx-'));
  const file = path.join(dir, 'empty.stylx');
  const db = new Database(file);
  db.close();
  return readFileSync(file);
}

describe('parseStylx', () => {
  it('extracts named symbols from a stylx sqlite file', () => {
    const ir = parseStylx(makeStylx(), 'test.stylx');

    expect(ir.source.kind).toBe('stylx');
    const element = required(ir.elements.find((candidate) => candidate.name === 'major-road'));
    expect(element.style.strokeColor).toBe('#3388ff');
    expect(element.style.strokeWidth).toEqual({ value: 1.5, unit: 'pt' });
  });

  it('skips malformed and unsupported category items', () => {
    const ir = parseStylx(
      makeStylx([
        { category: 'Symbols', name: 'broken', content: '{' },
        { category: 'Other', name: 'ignored', content: '{}' },
      ]),
      'test.stylx',
    );

    expect(ir.skipped).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ source: 'stylx', layer: 'broken' }),
        expect.objectContaining({ source: 'stylx', layer: 'ignored' }),
      ]),
    );
  });

  it('rejects a database without an ITEMS table', () => {
    expect(() => parseStylx(makeEmptyStylx(), 'empty.stylx')).toThrow('ITEMS table');
  });
});

const line = { type: 'CIMLineSymbol', symbolLayers: [{ type: 'CIMSolidStroke', width: 2, color: [255, 0, 0, 255] }] };
function render(renderer: unknown, layer = {}): ReturnType<typeof parseLyrx> {
  return parseLyrx(
    Buffer.from(JSON.stringify({ layerDefinitions: [Object.assign({ name: 'roads' }, layer, { renderer })] })),
    'test.lyrx',
  );
}

it('keeps tuples, duplicate labels, inactive classes and default distinct', () => {
  const values = [{ fieldValues: ['A', 0] }, { fieldValues: [null, ''] }];
  const ir = render({
    type: 'CIMUniqueValueRenderer',
    fields: ['a', 'b'],
    groups: [
      {
        classes: [
          { label: 'same', values, symbol: line },
          { label: 'same', values: [{ fieldValues: ['B', 1] }], symbol: line },
          { label: 'off', visible: false, values, symbol: line },
        ],
      },
    ],
    useDefaultSymbol: true,
    defaultSymbol: line,
  });
  expect(ir.bindings.map((b) => b.elementIndices)).toEqual([[0], [1], [], [2]]);
  expect(required(ir.bindings[0]).condition).toMatchObject({
    fields: ['a', 'b'],
    tuples: [
      ['A', 0],
      [null, ''],
    ],
  });
  expect(JSON.stringify(ir.bindings)).not.toContain('[object Object]');
  expect(required(ir.bindings.at(-1)).condition).toMatchObject({ default: true });
  expect(new Set(ir.inventory.map((i) => i.path)).size).toBe(ir.inventory.length);
});

it.each(['breaks', 'classBreaks'])('tracks lower and upper bounds of %s', (key) => {
  const ir = render({
    type: 'CIMClassBreaksRenderer',
    field: 'speed',
    minimumBreak: 0,
    normalizationField: 'total',
    [key]: [
      { upperBound: 5, symbol: line },
      { upperBound: 10, symbol: line },
    ],
  });
  expect(required(ir.bindings[0]).condition).toMatchObject({
    lowerBound: 0,
    lowerInclusive: true,
    upperBound: 5,
    upperInclusive: true,
    normalizationField: 'total',
  });
  expect(required(ir.bindings[1]).condition).toMatchObject({ lowerBound: 5, lowerInclusive: false, upperBound: 10 });
});

it('retains active strokes, scale, transparency, class expressions and native placement', () => {
  const ir = render(
    {
      type: 'CIMSimpleRenderer',
      symbol: Object.assign({}, line, {
        symbolLayers: [
          Object.assign({}, line.symbolLayers[0], {
            width: 5,
            capStyle: 'Round',
            effects: [{ type: 'CIMGeometricEffectDashes', dashTemplate: [4, 2] }],
          }),
          { type: 'CIMSolidStroke', width: 1, enable: false },
        ],
      }),
    },
    {
      minScale: 25000,
      transparency: 20,
      featureTable: { definitionExpression: 'speed > 20' },
      labelVisibility: true,
      labelClasses: [
        {
          expression: '$feature.NAME',
          whereClause: 'flag = 1',
          maplexLabelPlacementProperties: { labelPriority: 3 },
          textSymbol: {
            symbol: {
              type: 'CIMTextSymbol',
              fontFamilyName: 'Arial',
              fontStyleName: 'Bold Italic',
              height: 9,
              haloSize: 1,
              haloSymbol: {
                type: 'CIMPolygonSymbol',
                symbolLayers: [{ type: 'CIMSolidFill', color: [255, 255, 255, 255] }],
              },
            },
          },
        },
      ],
    },
  );
  expect(required(ir.elements[0]).style).toMatchObject({
    opacity: 0.8,
    strokeWidth: { value: 5 },
    dash: [{ value: 4 }, { value: 2 }],
  });
  expect(ir.inventory.some((i) => i.metadata && i.metadata.capStyle === 'Round')).toBe(true);
  expect(required(required(ir.elements[0]).scaleHints[0]).fact).toContain('25000');
  expect(required(ir.elements[1]).rawTypography).toMatchObject({
    fontFamily: ['Arial'],
    fontSize: { value: 9 },
    fontWeight: 'bold',
    fontStyle: 'italic',
  });
  expect(required(ir.elements[1]).style.haloColor).toBe('#ffffff');
  expect(ir.bindings.map((b) => b.expression)).toEqual(
    expect.arrayContaining(['speed > 20', '$feature.NAME', 'flag = 1']),
  );
});

it('reads symbols with arbitrary categories, RGBA arrays and terminal NULs', () => {
  const ir = parseStylx(
    makeStylx(['custom', ''].map((category) => ({ category, name: 'same', content: JSON.stringify(line) + '\0' }))),
    'colors.stylx',
  );
  expect(ir.elements.map((e) => e.style.strokeColor)).toEqual(['#ff0000', '#ff0000']);
  expect(ir.inventory.filter((i) => i.kind === 'item')).toHaveLength(2);
});

it('maps vector graphic fill and outline, records native geometry and offsets', () => {
  const ir = render({
    type: 'CIMSimpleRenderer',
    symbol: {
      type: 'CIMPointSymbol',
      symbolLayers: [
        {
          type: 'CIMVectorMarker',
          offsetX: 2,
          offsetY: 3,
          rotation: 45,
          size: 4,
          markerGraphics: [
            {
              geometry: { rings: [] },
              symbol: {
                type: 'CIMPolygonSymbol',
                symbolLayers: [...line.symbolLayers, { type: 'CIMSolidFill', color: [0, 0, 255, 255] }],
              },
            },
          ],
        },
      ],
    },
  });
  expect(required(ir.elements[0]).style).toMatchObject({
    fillColor: '#0000ff',
    outlineColor: '#ff0000',
    offset: { value: 2 },
  });
  expect(ir.inventory.some((i) => i.path.endsWith('markerGraphics[0].geometry'))).toBe(true);
});

it('retains the per-side width of a casing and records unconvertible layers', () => {
  const ir = render({
    type: 'CIMSimpleRenderer',
    symbol: Object.assign({}, line, {
      symbolLayers: [
        ...line.symbolLayers,
        { type: 'CIMSolidStroke', width: 6, color: [0, 0, 0, 255] },
        { type: 'CIMUnknown' },
      ],
    }),
  });
  expect(required(ir.elements[0]).style).toMatchObject({
    strokeWidth: { value: 2 },
    casingWidth: { value: 2 },
    casingColor: '#000000',
  });
  expect(ir.inventory.some((i) => i.status === 'unsupported')).toBe(true);
});
