import {assert, describe, expect, it} from 'vitest';

import {stableJson} from '#src/stable-json';
import {discoverTileJson} from '#src/tilejson';

describe('discoverTileJson', () => {
  it('only attaches the source when a usable declaration survives extraction', () => {
    const empty = discoverTileJson({
      tiles: [' ', false], vector_layers: [{id: ' '}], bounds: [], center: [1], minzoom: null,
    }, 'roads', 'metadata.json');
    expect(Object.keys(empty.sources)).toEqual([]);
    expect(empty.unresolved.map(({code}) => code)).toEqual([
      'tilejson-vector-layer-invalid', 'tilejson-no-declarations',
    ]);
    const declared = discoverTileJson({minzoom: 0}, 'roads', 'metadata.json');
    expect(declared.sources.roads.minzoom).toBe(0);
    expect(declared.unresolved).toEqual([]);
  });

  it('records TileJSON declarations as metadata without treating them as observations', () => {
    const fragment = discoverTileJson(
      {
        tilejson: '3.0.0',
        tiles: ['https://tiles.example/{z}/{x}/{y}.pbf'],
        bounds: [100, 20, 110, 30],
        center: [105, 25, 7],
        minzoom: 4,
        maxzoom: 14,
        vector_layers: [
          {
            id: 'habitat',
            fields: {class: 'String', score: 'Number', rank: 'INTEGER', active: 'Boolean', meta: 'JSON'},
            minzoom: 6,
            maxzoom: 14,
          },
        ],
      },
      'ecology',
      'tilejson.json',
    );

    expect(fragment.sources.ecology).toMatchObject({
      type: 'vector',
      tileTemplates: ['https://tiles.example/{z}/{x}/{y}.pbf'],
      bounds: [100, 20, 110, 30],
      center: [105, 25, 7],
      minzoom: 4,
      maxzoom: 14,
    });
    expect(fragment.sources.ecology.layers.habitat.minzoom).toBe(6);
    expect(fragment.sources.ecology.layers.habitat.maxzoom).toBe(14);
    expect(fragment.sources.ecology.layers.habitat.fields).toMatchObject({
      class: {types: ['string'], categories: [], missingObserved: false, nullObserved: false},
      score: {types: ['number'], categories: [], missingObserved: false, nullObserved: false},
      rank: {types: ['integer'], categories: [], missingObserved: false, nullObserved: false},
      active: {types: ['boolean'], categories: [], missingObserved: false, nullObserved: false},
      meta: {types: ['json'], categories: [], missingObserved: false, nullObserved: false},
    });
    expect(fragment.sources.ecology.evidence[0]).toMatchObject({kind: 'tilejson-declared'});
    expect(fragment.sources.ecology.layers.habitat.evidence[0]).toMatchObject({kind: 'tilejson-declared'});
    expect(fragment.sources.ecology.layers.habitat.fields.score.evidence[0]).toMatchObject({kind: 'tilejson-declared'});
  });

  it('retains only credential-safe templates and marks unknown declarations unresolved', () => {
    const fragment = discoverTileJson(
      {
        tiles: [
          'https://user:password@tiles.example/{z}/{x}/{y}.pbf?token=top-secret#private',
          'mapbox://tileset/{z}/{x}/{y}',
        ],
        vector_layers: [{id: 'places', fields: {kind: 'enum'}}],
      },
      'places',
      'tilejson.json',
    );

    expect(fragment.sources.places.tileTemplates).toEqual([
      'https://tiles.example/{z}/{x}/{y}.pbf',
      'mapbox://tileset/{z}/{x}/{y}',
    ]);
    expect(fragment.sources.places.layers.places.fields.kind.types).toEqual(['unknown']);
    expect(fragment.unresolved.map((item) => item.code)).toEqual(
      expect.arrayContaining([
        'credential-redacted',
        'tile-template-not-inspectable',
        'tilejson-field-type-unknown',
      ]),
    );
    for (const item of fragment.unresolved) {
      expect(item.evidence[0]).toMatchObject({kind: 'tilejson-declared'});
    }
    expect(JSON.stringify(fragment)).not.toContain('user');
    expect(JSON.stringify(fragment)).not.toContain('password');
    expect(JSON.stringify(fragment)).not.toContain('top-secret');
    expect(JSON.stringify(fragment)).not.toContain('token');
    expect(JSON.stringify(fragment)).not.toContain('private');
  });

  it('redacts credentials in the input before it reaches facts or evidence', () => {
    const fragment = discoverTileJson(
      {vector_layers: [{id: 'places', fields: {name: 'String'}}]},
      'places',
      'https://user:password@tiles.example/metadata.json?token=top-secret&client_secret=hidden#private',
    );
    const serialized = stableJson(fragment);

    expect(fragment.inputs).toEqual(['https://tiles.example/metadata.json']);
    expect(fragment.unresolved.map((item) => item.code)).toContain('credential-redacted');
    expect(serialized).not.toContain('user');
    expect(serialized).not.toContain('password');
    expect(serialized).not.toContain('token');
    expect(serialized).not.toContain('top-secret');
    expect(serialized).not.toContain('client_secret');
    expect(serialized).not.toContain('hidden');
    expect(serialized).not.toContain('private');
  });

  it('retains prototype-like source, layer, and field IDs as own enumerable facts', () => {
    const fragment = discoverTileJson(
      {
        vector_layers: [
          {
            id: '__proto__',
            fields: JSON.parse('{"__proto__":"String","constructor":"Number","toString":"JSON"}'),
          },
        ],
      },
      '__proto__',
      'tilejson.json',
    );

    const identifier = '__proto__';
    expect(Object.getPrototypeOf(fragment.sources)).toBeNull();
    expect(Object.prototype.propertyIsEnumerable.call(fragment.sources, identifier)).toBe(true);
    const source = fragment.sources[identifier];
    assert.isDefined(source);
    expect(Object.getPrototypeOf(source.layers)).toBeNull();
    expect(Object.prototype.propertyIsEnumerable.call(source.layers, identifier)).toBe(true);
    const layer = source.layers[identifier];
    assert.isDefined(layer);
    expect(Object.getPrototypeOf(layer.fields)).toBeNull();
    expect(Object.keys(layer.fields)).toEqual(['__proto__', 'constructor', 'toString']);
    expect(stableJson(fragment)).toContain('"__proto__"');
  });
});
