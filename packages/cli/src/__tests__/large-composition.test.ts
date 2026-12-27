import {expect, it} from 'vitest';
import {walkObject} from '#core/utils/object';

it('preserves depth-first paths for a wide symbol library and sparse artwork', () => {
  const parts = Array.from({length: 150_000}, (_, index) => index);
  const sparse: number[] = [];
  sparse[2] = 42;
  const entries = walkObject({parts, sparse}, 'library');
  expect(entries).toHaveLength(150_004);
  expect(entries[2]).toEqual({path: 'library.parts[0]', value: 0});
  expect(entries.at(-3)).toEqual({path: 'library.parts[149999]', value: 149999});
  expect(entries.at(-1)).toEqual({path: 'library.sparse[2]', value: 42});
});
