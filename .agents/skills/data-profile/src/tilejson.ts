import type {
  Evidence,
  FieldFact,
  FieldType,
  LayerFact,
  ProfileFragment,
  SourceFact,
  UnresolvedItem,
} from './types.js';
import {sanitizeReference} from './sanitize.js';

function record<T>(): Record<string, T> {
  return Object.create(null) as Record<string, T>;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (value === null || typeof value !== 'object') {
    return false;
  }

  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

function evidence(input: string, location: string): Evidence {
  return {kind: 'tilejson-declared', input, location};
}

function addUnresolved(
  unresolved: UnresolvedItem[],
  input: string,
  code: string,
  location: string,
  message: string,
): void {
  unresolved.push({code, location, message, evidence: [evidence(input, location)]});
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function isDeclaredTuple<N extends 3 | 4>(
  value: unknown,
  length: N,
): value is N extends 4 ? [number, number, number, number] : [number, number, number] {
  return Array.isArray(value) && value.length === length && value.every(isFiniteNumber);
}

function sourceFact(type: string, input: string): SourceFact {
  return {type, tileTemplates: [], layers: record<LayerFact>(), evidence: [evidence(input, '#')]};
}

function layerFact(input: string, location: string): LayerFact {
  return {
    geometries: ['unknown'],
    stableIdObserved: false,
    fields: record<FieldFact>(),
    evidence: [evidence(input, location)],
  };
}

function normalizeFieldType(declaration: unknown): FieldType | undefined {
  if (typeof declaration !== 'string') {
    return;
  }

  const normalized = declaration.toLowerCase();
  if (normalized.includes('integer')) return 'integer';
  if (normalized.includes('number')) return 'number';
  if (normalized.includes('string')) return 'string';
  if (normalized.includes('boolean')) return 'boolean';
  if (normalized.includes('json')) return 'json';
  return;
}

function fieldFact(input: string, location: string, type: FieldType): FieldFact {
  return {
    types: [type],
    categories: [],
    missingObserved: false,
    nullObserved: false,
    evidence: [evidence(input, location)],
  };
}

function discoverLayers(
  vectorLayers: unknown[],
  source: SourceFact,
  input: string,
  unresolved: UnresolvedItem[],
): void {
  for (const [index, vectorLayer] of vectorLayers.entries()) {
    const location = `#/vector_layers/${index}`;
    if (!isPlainObject(vectorLayer) || typeof vectorLayer.id !== 'string' || !vectorLayer.id.trim()) {
      addUnresolved(
        unresolved,
        input,
        'tilejson-vector-layer-invalid',
        location,
        'A TileJSON vector layer needs a non-empty string id to be profiled.',
      );
      continue;
    }

    const layer = layerFact(input, location);
    source.layers[vectorLayer.id] = layer;
    if (isFiniteNumber(vectorLayer.minzoom)) layer.minzoom = vectorLayer.minzoom;
    if (isFiniteNumber(vectorLayer.maxzoom)) layer.maxzoom = vectorLayer.maxzoom;
    if (!isPlainObject(vectorLayer.fields)) continue;

    for (const [fieldName, declaration] of Object.entries(vectorLayer.fields)) {
      const fieldLocation = `${location}/fields/${fieldName}`;
      const type = normalizeFieldType(declaration) ?? 'unknown';
      layer.fields[fieldName] = fieldFact(input, fieldLocation, type);
      if (type === 'unknown') {
        addUnresolved(
          unresolved,
          input,
          'tilejson-field-type-unknown',
          fieldLocation,
          'A TileJSON field type declaration is not recognized by the profile model.',
        );
      }
    }
  }
}

function hasDeclarations(source: SourceFact): boolean {
  return (
    Boolean(source.bounds) || Boolean(source.center) ||
    typeof source.minzoom === 'number' || typeof source.maxzoom === 'number' ||
    source.tileTemplates.length > 0 || Object.keys(source.layers).length > 0
  );
}

/**
 * Discovers metadata explicitly declared by a plain TileJSON document. It does
 * not fetch tiles and never represents declarations as observed tile values.
 */
export function discoverTileJson(tileJson: unknown, sourceId: string, input: string): ProfileFragment {
  const sanitizedInput = sanitizeReference(input);
  const fragment: ProfileFragment = {
    inputs: [sanitizedInput.value],
    sources: record<SourceFact>(),
    unresolved: [],
  };
  if (sanitizedInput.credentialRedacted) {
    addUnresolved(
      fragment.unresolved,
      sanitizedInput.value,
      'credential-redacted',
      '#',
      'Credentials or sensitive URL data was redacted before this input was retained.',
    );
  }
  if (!isPlainObject(tileJson)) {
    addUnresolved(
      fragment.unresolved,
      sanitizedInput.value,
      'tilejson-not-plain-object',
      '#',
      'The TileJSON document is not a plain object and cannot be inspected.',
    );
    return fragment;
  }

  const vectorLayers = tileJson.vector_layers;
  const hasVectorLayers = Array.isArray(vectorLayers);
  const source = sourceFact(hasVectorLayers ? 'vector' : 'unknown', sanitizedInput.value);

  const {bounds, center} = tileJson;
  if (isDeclaredTuple(bounds, 4)) source.bounds = [...bounds];
  if (isDeclaredTuple(center, 3)) source.center = [...center];
  if (isFiniteNumber(tileJson.minzoom)) source.minzoom = tileJson.minzoom;
  if (isFiniteNumber(tileJson.maxzoom)) source.maxzoom = tileJson.maxzoom;

  if (Array.isArray(tileJson.tiles)) {
    for (const [index, template] of tileJson.tiles.entries()) {
      if (typeof template !== 'string' || !template.trim()) continue;
      const location = `#/tiles/${index}`;
      const sanitized = sanitizeReference(template);
      source.tileTemplates.push(sanitized.value);
      if (sanitized.credentialRedacted) {
        addUnresolved(
          fragment.unresolved,
          sanitizedInput.value,
          'credential-redacted',
          location,
          'Credentials or sensitive URL data was redacted before this tile template was retained.',
        );
      }
      if (!sanitized.validHttpUrl && !sanitized.explicitLocalTemplate) {
        addUnresolved(
          fragment.unresolved,
          sanitizedInput.value,
          'tile-template-not-inspectable',
          location,
          'The tile template is neither HTTP(S) nor an explicit local path and cannot be inspected.',
        );
      }
    }
  }

  if (hasVectorLayers) discoverLayers(vectorLayers, source, sanitizedInput.value, fragment.unresolved);

  if (hasDeclarations(source)) {
    fragment.sources[sourceId] = source;
  } else {
    addUnresolved(
      fragment.unresolved,
      sanitizedInput.value,
      'tilejson-no-declarations',
      '#',
      'The TileJSON document contains no usable source or layer declarations.',
    );
  }
  return fragment;
}
