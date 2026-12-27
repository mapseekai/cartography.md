import Database from 'better-sqlite3';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { desktopStyle, readDesktopDocument } from '../desktop.js';
import { extractAdvanced } from './arcgis-advanced.js';
import { cimColorToCss, cimSymbolToStyle, disabled, isNode, node, nodes, numberOf, select, stringOf } from './cim.js';
import { type ExtractedElement, type ExtractedStyle, type BindingItem, type SourceRecord } from '../ir.js';

type CimNode = Record<string, unknown>;

export function parseLyrx(buffer: Buffer, fileName: string): ExtractedStyle {
  const extracted = desktopStyle('lyrx', fileName, buffer);
  const document: unknown = JSON.parse(readDesktopDocument(buffer, extracted));
  if (!isNode(document) || (!Array.isArray(document.layerDefinitions) && !isNode(document.layerDefinitions)))
    throw new Error('CIM 文档缺少 layerDefinitions。');
  const definitions = Array.isArray(document.layerDefinitions) ? document.layerDefinitions : [document.layerDefinitions];
  mapContext(document, extracted);
  for (const [index, layer] of definitions.entries()) {
    const path = 'layerDefinitions[' + index + ']';
    if (isNode(layer)) extractLayer(layer, path, extracted);
    else extracted.inventory.push({ path, kind: 'layer', status: 'unsupported', reason: 'Malformed layer definition' });
  }
  for (const key of ['layers', 'tables', 'binaryReferences', 'layout']) {
    if (document[key])
      extracted.inventory.push({
        path: key,
        kind: 'document-property',
        status: 'externalized',
        reason: 'Native document references and order',
      });
  }
  return extracted;
}

export function parseStylx(buffer: Buffer, fileName: string): ExtractedStyle {
  const directory = mkdtempSync(path.join(tmpdir(), 'cartography-stylx-'));
  const file = path.join(directory, 'input.stylx');
  writeFileSync(file, buffer);

  let database: Database.Database | undefined;
  try {
    database = new Database(file, { readonly: true, fileMustExist: true });
    const itemsTable = database.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'ITEMS'").get();
    if (!itemsTable) throw new Error('.stylx database does not contain an ITEMS table');

    const extracted = desktopStyle('stylx', fileName, buffer);
    const items = database.prepare(
      'SELECT NAME AS name, CATEGORY AS category, CONTENT AS content FROM ITEMS ORDER BY rowid',
    );
    let i = 0;
    for (const item of items.iterate()) {
      const path = 'ITEMS[' + i++ + ']';
      if (isNode(item)) extractStylxItem(item, path, extracted);
      else extracted.inventory.push({ path, kind: 'item', status: 'unsupported', reason: 'Malformed style row' });
    }
    return extracted;
  } finally {
    database?.close();
    rmSync(directory, { recursive: true, force: true });
  }
}

function extractStylxItem(item: CimNode, path: string, ir: ExtractedStyle): void {
  const name = stringOf(item.name) ?? 'Unnamed symbol';
  const category = stringOf(item.category);
  const record = start(ir, path, 'item', { name, category });
  let content: unknown;
  try {
    const text = Buffer.isBuffer(item.content) ? item.content.toString('utf8') : stringOf(item.content);
    content = JSON.parse((text ?? '').replace(/\0+$/, ''));
  } catch {
    unsupported(ir, record, name, 'Invalid .stylx item JSON');
    return;
  }
  const obj = node(content);
  const swatch = cimColorToCss(obj);
  if (swatch) {
    ir.colors.push({ value: swatch, nameHint: name, usedBy: [] });
    record.metadata = { name, category, color: swatch };
    return;
  }
  if (obj?.type === 'CIMMaplexLabelPlacementProperties' || obj?.type === 'CIMStandardLabelPlacementProperties') {
    record.status = 'externalized';
    record.reason = 'Standalone label placement has no text symbol';
    record.metadata = {
      ...record.metadata,
      ...select(obj, ['type', 'featureType', 'labelPriority', 'primaryOffset', 'primaryOffsetUnit']),
    };
    return;
  }
  const indices = extractElement(obj, path + '.CONTENT', name, category, ir);
  record.elementIndices = indices;
  if (!indices.length) {
    record.status = 'unsupported';
    record.reason = 'Style item has no convertible visual properties';
  }
}

function mapContext(doc: CimNode, ir: ExtractedStyle): void {
  const map = 'mapDefinition' in doc ? doc.mapDefinition : undefined;
  if (map && typeof map === 'object') {
    const scale = 'referenceScale' in map ? map.referenceScale : undefined;
    if (typeof scale === 'number' && scale > 0) ir.scaleHints.push({ fact: 'referenceScale ' + scale });
    ir.inventory.push({
      kind: 'map',
      path: 'mapDefinition',
      status: 'externalized',
      reason: '原生地图设置和图层顺序保留在源文件',
      metadata: { referenceScale: scale, layerOrder: 'layers' in map ? map.layers : [] },
    });
  }
  for (const key of ['layoutDefinition', 'mapDefinitions', 'standaloneTableDefinitions']) {
    if (Object.hasOwn(doc, key))
      ir.inventory.push({ path: key, kind: key, status: 'externalized', reason: '保留原生工程配置' });
  }
}

function collectFacts(element: ExtractedElement, extracted: ExtractedStyle): void {
  for (const color of [
    element.style.color,
    element.style.fillColor,
    element.style.strokeColor,
    element.style.haloColor,
    element.style.outlineColor,
    element.style.casingColor,
  ]) {
    if (color) extracted.colors.push({ value: color, nameHint: element.name, usedBy: [element.name] });
  }
  for (const width of [
    element.style.strokeWidth,
    element.style.haloWidth,
    element.style.outlineWidth,
    element.style.casingWidth,
  ]) {
    if (width) extracted.widths.push({ value: width, nameHint: element.name, usedBy: [element.name] });
  }
  if (element.style.size)
    extracted.sizes.push({ value: element.style.size, nameHint: element.name, usedBy: [element.name] });
  if (element.style.spacing)
    extracted.spacing.push({ value: element.style.spacing, nameHint: element.name, usedBy: [element.name] });
  if (element.style.offset?.value)
    extracted.unresolved.push({
      topic: 'offset',
      detail: `${element.name}: confirm reference, axis and signed direction before completing the design prose`,
    });
  if (element.style.dash)
    extracted.dashes.push({ pattern: element.style.dash, nameHint: element.name, usedBy: [element.name] });
}

function start(ir: ExtractedStyle, path: string, kind: string, metadata: CimNode): SourceRecord {
  const record: SourceRecord = { path, kind, status: 'preserved', metadata };
  ir.inventory.push(record);
  return record;
}

function unsupported(ir: ExtractedStyle, record: SourceRecord, name: string, reason: string): void {
  record.status = 'unsupported';
  record.reason = reason;
  record.elementIndices = [];
  ir.skipped.push({ source: ir.source.kind, layer: name, reason });
}

function range(ir: ExtractedStyle, first: number): number[] {
  return Array.from({ length: ir.elements.length - first }, (_, i) => first + i);
}

function extractElement(
  reference: CimNode | undefined,
  path: string,
  name: string,
  family: string | undefined,
  ir: ExtractedStyle,
  active = true,
): number[] {
  const wrapped = node(reference?.symbol) && (reference?.type === 'CIMSymbolReference' || !reference?.type);
  const symbol = wrapped ? node(reference?.symbol) : reference;
  const base = wrapped ? path + '.symbol' : path;
  const record = start(
    ir,
    base,
    'symbol',
    select(symbol ?? {}, [
      'type',
      'fontFamilyName',
      'fontStyleName',
      'height',
      'haloSize',
      'angle',
      'scaleX',
      'angleAlignment',
      'horizontalAlignment',
      'verticalAlignment',
      'callout',
      'textCase',
    ]),
  );
  const indices: number[] = [];
  record.elementIndices = indices;
  const native = symbol && cimSymbolToStyle(symbol);
  const enabled = active && !disabled(reference ?? {}) && !disabled(symbol ?? {});
  for (const entry of native?.records ?? []) {
    const item = { ...entry, path: base + entry.path, elementIndices: indices };
    if (!enabled) {
      item.status = 'externalized';
      item.reason = 'Inactive parent';
    }
    ir.inventory.push(item);
  }
  if (!enabled) {
    record.status = 'externalized';
    record.reason = 'Inactive class or symbol';
    return indices;
  }
  if (!native || (!Object.keys(native.style).some((key) => key !== 'composition') && !native.rawTypography)) {
    const reason = native
      ? 'No active representable symbol properties'
      : 'Unsupported CIM symbol: ' + (stringOf(symbol?.type) ?? 'unknown');
    unsupported(ir, record, name, reason);
    return indices;
  }
  if (native.records.some((r) => r.status !== 'preserved') || native.skippedReasons.length || native.geometry === 'label') {
    record.status = 'approximated';
    record.reason = 'Native symbol details and composition retained in source';
  }
  const element: ExtractedElement = { name, geometry: native.geometry, style: native.style, scaleHints: [] };
  if (family) element.family = family;
  if (native.rawTypography) {
    element.rawTypography = { ...native.rawTypography, nameHint: name, usedBy: [name] };
    ir.typography.push(element.rawTypography);
  }
  indices.push(ir.elements.push(element) - 1);
  for (const reason of native.skippedReasons) ir.skipped.push({ source: ir.source.kind, layer: name, reason, detail: base });
  collectFacts(element, ir);
  if (wrapped && reference) {
    mappings(reference, path, name, indices, ir);
    extras(reference, path, indices, ir, [
      'scaleDependentSizeVariation',
      'scaleDependentSizeVariationStops',
      'symbolName',
      'symbolURI',
    ]);
  }
  return indices;
}

function extras(source: CimNode, path: string, indices: number[], ir: ExtractedStyle, keys: string[]): void {
  for (const key of keys) {
    if (source[key] === undefined) continue;
    for (const [i, value] of (Array.isArray(source[key]) ? source[key] : [source[key]]).entries()) {
      const suffix = Array.isArray(source[key]) ? '[' + i + ']' : '';
      const metadata = select(node(value) ?? {}, [
        'type',
        'name',
        'enable',
        'priority',
        'visible',
        'minScale',
        'maxScale',
        'field',
        'expression',
        'whereClause',
        'normalizationField',
        'heading',
        'method',
        'labelPriority',
        'linePlacementMethod',
        'pointPlacementMethod',
        'polygonPlacementMethod',
        'primaryOffset',
        'primaryOffsetUnit',
        'featureWeight',
      ]);
      ir.inventory.push({
        path: path + '.' + key + suffix,
        kind: key,
        status: 'externalized',
        reason: 'Native CIM ' + key,
        metadata,
        elementIndices: indices,
      });
    }
  }
}

function bind(
  ir: ExtractedStyle,
  name: string,
  kind: BindingItem['kind'],
  expression: string,
  elementIndices: number[],
  condition: CimNode,
  family?: string,
): void {
  ir.bindings.push({
    source: ir.source.kind,
    layer: name,
    kind,
    expression,
    elementIndices,
    condition,
    ...(family ? { family } : {}),
  });
}

function mappings(source: CimNode, path: string, name: string, indices: number[], ir: ExtractedStyle): void {
  for (const key of ['whereClause', 'definitionExpression', 'definitionQuery', 'sqlQuery', 'filterExpression']) {
    const value = stringOf(source[key]);
    if (value) bind(ir, name, 'filter', value, indices, { path: path + '.' + key });
  }
  for (const key of [
    'attributeMapping',
    'attributeMappings',
    'primitiveOverrides',
    'visualVariables',
    'displayFilters',
    'fieldOverrides',
  ]) {
    for (const [i, item] of nodes(source[key]).entries()) {
      const base = path + '.' + key + '[' + i + ']';
      const metadata = select(item, [
        'type',
        'name',
        'field',
        'fieldName',
        'primitiveName',
        'propertyName',
        'expression',
        'whereClause',
        'valueExpression',
        'minScale',
        'maxScale',
        'normalizationField',
        'rotationType',
        'valueExpressionInfo',
        'stops',
      ]);
      ir.inventory.push({
        path: base,
        kind: key,
        status: 'externalized',
        reason: 'Native CIM ' + key,
        metadata,
        elementIndices: indices,
      });
      const expr =
        stringOf(item.expression) ??
        stringOf(node(item.valueExpressionInfo)?.expression) ??
        stringOf(item.valueExpression) ??
        stringOf(item.whereClause) ??
        stringOf(item.field);
      const target = stringOf(item.propertyName) ?? stringOf(item.target);
      if (expr)
        bind(
          ir,
          name,
          key === 'displayFilters' ? 'filter' : 'field-override',
          target ? target + ': ' + expr : expr,
          indices,
          { path: base, ...metadata },
        );
      else if (key === 'attributeMapping' || key === 'attributeMappings') {
        for (const [field, value] of Object.entries(item)) {
          if (field !== 'type' && stringOf(value))
            bind(ir, name, 'field-override', field + ': ' + String(value), indices, { path: base, field });
        }
      }
    }
  }
}

function applyScales(source: CimNode, path: string, indices: number[], ir: ExtractedStyle): void {
  for (const key of ['minScale', 'maxScale', 'referenceScale', 'minimumScale', 'maximumScale']) {
    const value = numberOf(source[key]);
    if (value === undefined) continue;
    const hint = { fact: path + '.' + key + ' = ' + value };
    ir.scaleHints.push(hint);
    for (const index of indices) ir.elements[index]?.scaleHints.push(hint);
  }
}

function extractLayer(layer: CimNode, path: string, ir: ExtractedStyle): void {
  const name = stringOf(layer.name) ?? 'Unnamed layer';
  const first = ir.elements.length;
  const record = start(
    ir,
    path,
    'layer',
    select(layer, [
      'type',
      'name',
      'visibility',
      'labelVisibility',
      'minScale',
      'maxScale',
      'referenceScale',
      'transparency',
      'scaleSymbols',
      'layers',
      'blendingMode',
      'featureBlendingMode',
      'displayFiltersType',
      'serviceLayerID',
    ]),
  );
  const table = node(layer.featureTable);
  const connection = node(table?.dataConnection);
  if (connection) {
    const providerType = stringOf(connection.type);
    ir.datasources.push({
      source: 'lyrx',
      layer: name,
      identity: path + '.featureTable.dataConnection',
      ...(providerType ? { providerType } : {}),
    });
  }
  const renderer = node(layer.renderer);
  if (renderer) extractRenderer(renderer, path + '.renderer', name, ir);
  if (isNode(layer.colorizer)) extractAdvanced(layer.colorizer, path + '.colorizer', name, ir);
  if (isNode(layer.symbol)) extractElement(layer.symbol, path + '.symbol', name, undefined, ir);
  const featureIndices = range(ir, first);
  if (
    renderer &&
    ['CIMSimpleRenderer', 'CIMUniqueValueRenderer', 'CIMClassBreaksRenderer'].includes(stringOf(renderer.type) ?? '')
  ) {
    mappings(renderer, path + '.renderer', name, featureIndices, ir);
  }
  for (const [i, label] of nodes(layer.labelClasses).entries()) {
    const base = path + '.labelClasses[' + i + ']';
    const labelName = stringOf(label.name) ?? name + ' label ' + (i + 1);
    const info = start(
      ir,
      base,
      'label-class',
      select(label, [
        'name',
        'visibility',
        'expressionEngine',
        'featuresToLabel',
        'priority',
        'minScale',
        'maxScale',
        'useCodedValue',
        'whereClause',
        'expression',
      ]),
    );
    const active = layer.labelVisibility !== false && !disabled(label);
    const key = label.textSymbol ? 'textSymbol' : 'symbol';
    const indices = extractElement(node(label[key]), base + '.' + key, labelName, name, ir, active);
    info.elementIndices = indices;
    info.status = 'externalized';
    info.reason = active ? 'Native label placement, priority and expression' : 'Disabled label class';
    const expression = stringOf(label.expression) ?? stringOf(label.labelExpression);
    if (expression) bind(ir, labelName, 'field-ref', expression, indices, { path: base, active, ...info.metadata }, name);
    mappings(label, base, labelName, indices, ir);
    applyScales(label, base, indices, ir);
    extras(label, base, indices, ir, [
      'maplexLabelPlacementProperties',
      'standardLabelPlacementProperties',
      'labelPlacementProperties',
      'callout',
      'placement',
      'priority',
    ]);
  }
  const indices = range(ir, first);
  record.elementIndices = indices;
  if (table) mappings(table, path + '.featureTable', name, indices, ir);
  mappings(layer, path, name, indices, ir);
  applyScales(layer, path, indices, ir);
  const transparency = numberOf(layer.transparency);
  if (transparency !== undefined && transparency >= 0 && transparency <= 100) {
    for (const element of ir.elements.slice(first)) {
      element.style.opacity = (element.style.opacity ?? 1) * ((100 - transparency) / 100);
      ir.opacities.push({ value: element.style.opacity, usedBy: [element.name], nameHint: element.name });
    }
  }
  extras(layer, path, indices, ir, [
    'symbolLayerDrawing',
    'layer3DProperties',
    'layerElevation',
    'maskingLayerPaths',
    'featureReduction',
    'charts',
    'layerEffects',
    'effects',
    'layerBlendingMode',
    'layerMasks',
    'featureBlendingMode',
    'scaleRanges',
    'layers',
    'labelVisibility',
    'visibility',
    'displayFilterInfo',
  ]);
  if (!renderer && !layer.colorizer && !layer.symbol) {
    if (layer.type === 'CIMGroupLayer') {
      record.status = 'externalized';
      record.reason = 'Native group order and visibility';
    } else if (!indices.length)
      unsupported(ir, record, name, 'Missing CIM renderer: ' + (stringOf(layer.type) ?? 'unknown'));
  }
  if (layer.visibility === false && record.status === 'preserved') {
    record.status = 'externalized';
    record.reason = 'Layer hidden in source; configured symbols retained for reuse';
  }
}

function extractRenderer(renderer: CimNode, path: string, name: string, ir: ExtractedStyle): void {
  if (!['CIMSimpleRenderer', 'CIMUniqueValueRenderer', 'CIMClassBreaksRenderer'].includes(stringOf(renderer.type) ?? '')) {
    extractAdvanced(renderer, path, name, ir);
    return;
  }
  const first = ir.elements.length;
  const record = start(
    ir,
    path,
    'renderer',
    select(renderer, [
      'type',
      'useDefaultSymbol',
      'isDefaultSymbolVisible',
      'defaultLabel',
      'fields',
      'field',
      'minimumBreak',
      'normalizationField',
      'normalizationType',
      'valueExpressionInfo',
    ]),
  );
  const active = !disabled(renderer);
  if (renderer.type === 'CIMSimpleRenderer')
    extractElement(node(renderer.symbol), path + '.symbol', name, undefined, ir, active);
  else {
    if (renderer.type === 'CIMUniqueValueRenderer') uniqueClasses(renderer, path, name, active, ir);
    else breakClasses(renderer, path, name, active, ir);
    if (renderer.defaultSymbol || renderer.useDefaultSymbol || renderer.showOtherValues) {
      const enabled =
        active &&
        renderer.useDefaultSymbol !== false &&
        renderer.isDefaultSymbolVisible !== false &&
        renderer.showOtherValues !== false;
      const label = stringOf(renderer.defaultLabel) ?? name + ' default';
      const indices = extractElement(node(renderer.defaultSymbol), path + '.defaultSymbol', label, name, ir, enabled);
      bind(
        ir,
        label,
        'field-ref',
        'All other values',
        indices,
        { path: path + '.defaultSymbol', default: true, active: enabled, ...record.metadata },
        name,
      );
    }
  }
  record.elementIndices = range(ir, first);
  if (renderer.type === 'CIMSimpleRenderer' && renderer.label)
    record.metadata = { ...record.metadata, label: renderer.label };
  if (!active) {
    record.status = 'externalized';
    record.reason = 'Disabled renderer';
  } else if (!record.elementIndices.length) unsupported(ir, record, name, 'Renderer has no usable active symbol');
  extras(renderer, path, record.elementIndices, ir, [
    'colorRamp',
    'symbolTemplate',
    'backgroundSymbol',
    'alternateSymbols',
    'rotationExpressionInfo',
    'sizeExpressionInfo',
    'symbolLayerDrawing',
    'authoringInfo',
    'exclusionSymbol',
    'exclusionClause',
  ]);
}

function uniqueClasses(renderer: CimNode, path: string, family: string, active: boolean, ir: ExtractedStyle): void {
  const fields = Array.isArray(renderer.fields) ? renderer.fields : renderer.field ? [renderer.field] : [];
  const formula = stringOf(node(renderer.valueExpressionInfo)?.expression) ?? stringOf(renderer.valueExpression);
  const columns = formula ? [formula] : fields;
  const groups = nodes(renderer.groups);
  let count = 0;
  function classes(items: unknown, base: string, parent: CimNode, enabled: boolean): void {
    for (const [index, item] of nodes(items).entries()) {
      const key = base + '[' + index + ']';
      count++;
      const name = stringOf(item.label) ?? stringOf(item.name) ?? family + ' ' + count;
      const visible = enabled && !disabled(item);
      const values = Array.isArray(item.values) ? item.values : [item.values ?? item.value];
      const tuples = values.map((value) => (isNode(value) ? value.fieldValues : Array.isArray(value) ? value : [value]));
      const valid =
        columns.length > 0 &&
        columns.every((field) => typeof field === 'string' && field.trim()) &&
        tuples.length > 0 &&
        tuples.every(
          (tuple) =>
            Array.isArray(tuple) &&
            tuple.length > 0 &&
            tuple.length === columns.length &&
            tuple.every((v) => v === null || ['string', 'number', 'boolean'].includes(typeof v)),
        );
      const condition = {
        path: key,
        fields,
        tuples,
        active: visible,
        ...parent,
        ...select(item, ['visible', 'label', 'minScale', 'maxScale']),
        ...select(renderer, ['valueExpressionInfo', 'valueExpression', 'fieldDelimiter']),
      };
      const record = start(ir, key, 'unique-value-class', condition);
      const indices = extractElement(node(item.symbol), key + '.symbol', name, family, ir, visible);
      record.elementIndices = indices;
      if (!visible) {
        record.status = 'externalized';
        record.reason = 'Disabled unique value class';
      } else if (!valid || !indices.length) {
        record.status = 'unresolved';
        record.reason = 'Invalid field tuple or missing class style';
      }
      const left = columns.length === 1 ? stringOf(columns[0]) : undefined;
      const expression = valid
        ? tuples
            .map((tuple) => {
              if (
                left &&
                Array.isArray(tuple) &&
                tuple.length === 1 &&
                typeof tuple[0] === 'string' &&
                /^[a-zA-Z0-9_-]+$/.test(tuple[0])
              )
                return left + ' = ' + tuple[0];
              return JSON.stringify(columns) + ' = ' + JSON.stringify(tuple);
            })
            .join(' OR ')
        : 'Unresolved unique value at ' + key;
      bind(ir, name, 'field-ref', expression, indices, condition, family);
      mappings(item, key, name, indices, ir);
      applyScales(item, key, indices, ir);
      extras(item, key, indices, ir, ['alternateSymbols', 'symbolPatch']);
    }
  }
  for (const [i, group] of groups.entries()) {
    const key = path + '.groups[' + i + ']';
    const first = ir.elements.length;
    const info = start(ir, key, 'group', select(group, ['heading', 'name', 'visible']));
    classes(group.classes, key + '.classes', { groupPath: key, heading: group.heading }, active && !disabled(group));
    info.elementIndices = range(ir, first);
    if (disabled(group)) {
      info.status = 'externalized';
      info.reason = 'Disabled group';
    }
  }
  classes(renderer.uniqueValues, path + '.uniqueValues', {}, active);
  classes(renderer.classes, path + '.classes', {}, active);
}

function breakClasses(renderer: CimNode, path: string, family: string, active: boolean, ir: ExtractedStyle): void {
  const key = renderer.breaks !== undefined ? 'breaks' : 'classBreaks';
  if (renderer.breaks !== undefined && renderer.classBreaks !== undefined) {
    ir.inventory.push({
      path: path + '.classBreaks',
      kind: 'breaks',
      status: 'externalized',
      reason: 'Both break arrays supplied; native breaks took precedence',
      metadata: { conflict: JSON.stringify(renderer.breaks) !== JSON.stringify(renderer.classBreaks) },
    });
  }
  const field = stringOf(renderer.field) ?? (Array.isArray(renderer.fields) ? stringOf(renderer.fields[0]) : undefined);
  const normalization = select(renderer, [
    'normalizationField',
    'normalizationType',
    'normalizationTotal',
    'normalizationValue',
    'valueExpressionInfo',
    'valueExpression',
    'minimumBreak',
    'classificationMethod',
    'breakCount',
  ]);
  let previous = numberOf(renderer.minimumBreak ?? renderer.minValue ?? renderer.minimum);
  for (const [i, item] of nodes(renderer[key]).entries()) {
    const base = path + '.' + key + '[' + i + ']';
    const name = stringOf(item.label) ?? family + ' ' + (i + 1);
    const enabled = active && !disabled(item);
    const lowerBound = numberOf(item.lowerBound ?? item.classMinValue) ?? previous;
    const upperBound = numberOf(item.upperBound ?? item.classMaxValue ?? item.maxValue);
    const lowerInclusive = item.lowerInclusive ?? item.isLowerBoundInclusive ?? i === 0;
    const upperInclusive = item.upperInclusive ?? item.isUpperBoundInclusive ?? true;
    const condition = {
      path: base,
      field,
      lowerBound,
      upperBound,
      lowerInclusive,
      upperInclusive,
      active: enabled,
      ...normalization,
      ...select(item, ['label', 'visible', 'minScale', 'maxScale']),
    };
    const info = start(ir, base, 'class-break', condition);
    const indices = extractElement(node(item.symbol), base + '.symbol', name, family, ir, enabled);
    info.elementIndices = indices;
    if (!enabled) {
      info.status = 'externalized';
      info.reason = 'Disabled class break';
    } else if (lowerBound === undefined || upperBound === undefined || upperBound < lowerBound || !indices.length) {
      info.status = 'unresolved';
      info.reason = 'Incomplete interval, reversed bounds or missing symbol';
    }
    const variable = stringOf(node(renderer.valueExpressionInfo)?.expression) ?? stringOf(renderer.valueExpression) ?? field;
    if (enabled && !variable) {
      info.status = 'unresolved';
      info.reason = 'Missing classification field or expression';
    }
    const clauses = [];
    if (variable && lowerBound !== undefined) clauses.push(variable + (lowerInclusive ? ' >= ' : ' > ') + lowerBound);
    if (variable && upperBound !== undefined) clauses.push(variable + (upperInclusive ? ' <= ' : ' < ') + upperBound);
    const suffix =
      renderer.normalizationField || renderer.normalizationType
        ? ' (normalization: ' + JSON.stringify(normalization) + ')'
        : '';
    bind(
      ir,
      name,
      'field-ref',
      (clauses.join(' AND ') || 'Unresolved interval at ' + base) + suffix,
      indices,
      condition,
      family,
    );
    previous = upperBound;
    mappings(item, base, name, indices, ir);
    applyScales(item, base, indices, ir);
    extras(item, base, indices, ir, ['alternateSymbols', 'symbolPatch']);
  }
}
