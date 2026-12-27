import Database from 'better-sqlite3';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { desktopStyle, readDesktopDocument } from '#src/desktop';
import { extractAdvanced } from './arcgis-advanced.js';
import { cimColorToCss, cimSymbolToStyle, disabled, isNode, node, nodes, numberOf, select, stringOf } from './cim.js';
import type { CimSymbolStyle } from './cim.js';
import type { ExtractedElement, ExtractedStyle, BindingItem, DatasourceItem, SourceRecord } from '#src/ir';

type CimNode = Record<string, unknown>;

function mapContext(doc: CimNode, ir: ExtractedStyle): void {
  const map = doc.mapDefinition;
  if (map && typeof map === 'object') {
    let scale: unknown;
    if ('referenceScale' in map) scale = map.referenceScale;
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
  if (element.style.offset && element.style.offset.value)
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

function extras(source: CimNode, path: string, indices: number[], ir: ExtractedStyle, keys: string[]): void {
  for (const key of keys) {
    if (typeof source[key] === 'undefined') continue;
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
  const binding: BindingItem = {
    source: ir.source.kind,
    layer: name,
    kind,
    expression,
    elementIndices,
    condition,
  };
  if (family) binding.family = family;
  ir.bindings.push(binding);
}

function valueExpression(source: CimNode): string | undefined {
  const info = node(source.valueExpressionInfo);
  return stringOf(info && info.expression) ?? stringOf(source.valueExpression);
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
        valueExpression(item) ??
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
          Object.assign({ path: base }, metadata),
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
    if (typeof value === 'undefined') continue;
    const hint = { fact: path + '.' + key + ' = ' + value };
    ir.scaleHints.push(hint);
    for (const index of indices) {
      const element = ir.elements[index];
      if (element) element.scaleHints.push(hint);
    }
  }
}

function recordParts(native: CimSymbolStyle, base: string, indices: number[], enabled: boolean, ir: ExtractedStyle): void {
  for (const entry of native.records) {
    const item = Object.assign({}, entry, { path: base + entry.path, elementIndices: indices });
    if (!enabled) {
      item.status = 'externalized';
      item.reason = 'Inactive parent';
    }
    ir.inventory.push(item);
  }
}

function appendElement(
  native: CimSymbolStyle,
  record: SourceRecord,
  name: string,
  family: string,
  ir: ExtractedStyle,
  indices: number[],
): void {
  if (native.records.some((r) => r.status !== 'preserved') || native.skippedReasons.length || native.geometry === 'label') {
    record.status = 'approximated';
    record.reason = 'Native symbol details and composition retained in source';
  }
  const element: ExtractedElement = { name, geometry: native.geometry, style: native.style, scaleHints: [] };
  if (family) element.family = family;
  if (native.rawTypography) {
    element.rawTypography = Object.assign({}, native.rawTypography, { nameHint: name, usedBy: [name] });
    ir.typography.push(element.rawTypography);
  }
  indices.push(ir.elements.push(element) - 1);
  for (const reason of native.skippedReasons)
    ir.skipped.push({ source: ir.source.kind, layer: name, reason, detail: record.path });
  collectFacts(element, ir);
}

function referencedSymbol(reference: CimNode | undefined): CimNode | undefined {
  if (reference && (!reference.type || reference.type === 'CIMSymbolReference')) return node(reference.symbol);
  return;
}

function hasVisualProperties(native: CimSymbolStyle): boolean {
  return Boolean(native.rawTypography) || Object.keys(native.style).some((key) => key !== 'composition');
}

function extractElement(
  reference: CimNode | undefined,
  path: string,
  name: string,
  ir: ExtractedStyle,
  family = '',
  active = true,
): number[] {
  const wrapped = referencedSymbol(reference);
  const symbol = wrapped ?? reference;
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
  if (native) recordParts(native, base, indices, enabled, ir);
  if (!enabled) {
    record.status = 'externalized';
    record.reason = 'Inactive class or symbol';
    return indices;
  }
  if (!native || !hasVisualProperties(native)) {
    const reason = native
      ? 'No active representable symbol properties'
      : 'Unsupported CIM symbol: ' + (stringOf(symbol && symbol.type) ?? 'unknown');
    unsupported(ir, record, name, reason);
    return indices;
  }
  appendElement(native, record, name, family, ir, indices);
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
  if (obj && (obj.type === 'CIMMaplexLabelPlacementProperties' || obj.type === 'CIMStandardLabelPlacementProperties')) {
    record.status = 'externalized';
    record.reason = 'Standalone label placement has no text symbol';
    record.metadata = Object.assign(
      {},
      record.metadata,
      select(obj, ['type', 'featureType', 'labelPriority', 'primaryOffset', 'primaryOffsetUnit']),
    );
    return;
  }
  const indices = extractElement(obj, path + '.CONTENT', name, ir, category);
  record.elementIndices = indices;
  if (!indices.length) {
    record.status = 'unsupported';
    record.reason = 'Style item has no convertible visual properties';
  }
}

function uniqueClasses(renderer: CimNode, path: string, family: string, active: boolean, ir: ExtractedStyle): void {
  const fields = Array.isArray(renderer.fields) ? renderer.fields : renderer.field ? [renderer.field] : [];
  const formula = valueExpression(renderer);
  const columns = formula ? [formula] : fields;
  const groups = nodes(renderer.groups);
  let count = 0;
  function classes(items: unknown, base: string, parent: CimNode, enabled: boolean): void {
    for (const [index, item] of nodes(items).entries()) {
      const key = base + '[' + index + ']';
      count += 1;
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
      const condition = Object.assign(
        { path: key, fields, tuples, active: visible },
        parent,
        select(item, ['visible', 'label', 'minScale', 'maxScale']),
        select(renderer, ['valueExpressionInfo', 'valueExpression', 'fieldDelimiter']),
      );
      const record = start(ir, key, 'unique-value-class', condition);
      const indices = extractElement(node(item.symbol), key + '.symbol', name, ir, family, visible);
      record.elementIndices = indices;
      if (!visible) {
        record.status = 'externalized';
        record.reason = 'Disabled unique value class';
      } else if (!valid || !indices.length) {
        record.status = 'unresolved';
        record.reason = 'Invalid field tuple or missing class style';
      }
      const left = columns.length === 1 && stringOf(columns[0]);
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

interface BreakInterval {
  lowerBound: number | undefined;
  upperBound: number | undefined;
  lowerInclusive: unknown;
  upperInclusive: unknown;
}

function breakInterval(item: CimNode, previous: number | undefined, i: number): BreakInterval {
  const lowerBound = numberOf(item.lowerBound ?? item.classMinValue) ?? previous;
  const upperBound = numberOf(item.upperBound ?? item.classMaxValue ?? item.maxValue);
  const lowerInclusive = item.lowerInclusive ?? item.isLowerBoundInclusive ?? i === 0;
  const upperInclusive = item.upperInclusive ?? item.isUpperBoundInclusive ?? true;
  return { lowerBound, upperBound, lowerInclusive, upperInclusive };
}

function orderedBounds({ lowerBound, upperBound }: BreakInterval): boolean {
  return typeof lowerBound === 'number' && typeof upperBound === 'number' && upperBound >= lowerBound;
}

function intervalExpression(interval: BreakInterval, variable: string | undefined, base: string): string {
  const { lowerBound, upperBound, lowerInclusive, upperInclusive } = interval;
  const clauses = [];
  if (variable && typeof lowerBound !== 'undefined') clauses.push(variable + (lowerInclusive ? ' >= ' : ' > ') + lowerBound);
  if (variable && typeof upperBound !== 'undefined') clauses.push(variable + (upperInclusive ? ' <= ' : ' < ') + upperBound);
  return clauses.join(' AND ') || 'Unresolved interval at ' + base;
}

function breakClasses(renderer: CimNode, path: string, family: string, active: boolean, ir: ExtractedStyle): void {
  const key = typeof renderer.breaks !== 'undefined' ? 'breaks' : 'classBreaks';
  if (typeof renderer.breaks !== 'undefined' && typeof renderer.classBreaks !== 'undefined') {
    ir.inventory.push({
      path: path + '.classBreaks',
      kind: 'breaks',
      status: 'externalized',
      reason: 'Both break arrays supplied; native breaks took precedence',
      metadata: { conflict: JSON.stringify(renderer.breaks) !== JSON.stringify(renderer.classBreaks) },
    });
  }
  const fields = Array.isArray(renderer.fields) ? renderer.fields : [];
  const field = stringOf(renderer.field) ?? stringOf(fields[0]);
  const variable = valueExpression(renderer) ?? field;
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
  const suffix =
    renderer.normalizationField || renderer.normalizationType
      ? ' (normalization: ' + JSON.stringify(normalization) + ')'
      : '';
  let previous = numberOf(renderer.minimumBreak ?? renderer.minValue ?? renderer.minimum);
  for (const [i, item] of nodes(renderer[key]).entries()) {
    const base = path + '.' + key + '[' + i + ']';
    const name = stringOf(item.label) ?? family + ' ' + (i + 1);
    const enabled = active && !disabled(item);
    const interval = breakInterval(item, previous, i);
    const condition = Object.assign(
      { path: base, field },
      interval,
      { active: enabled },
      normalization,
      select(item, ['label', 'visible', 'minScale', 'maxScale']),
    );
    const info = start(ir, base, 'class-break', condition);
    const indices = extractElement(node(item.symbol), base + '.symbol', name, ir, family, enabled);
    info.elementIndices = indices;
    if (!enabled) {
      info.status = 'externalized';
      info.reason = 'Disabled class break';
    } else if (!orderedBounds(interval) || !indices.length) {
      info.status = 'unresolved';
      info.reason = 'Incomplete interval, reversed bounds or missing symbol';
    }
    if (enabled && !variable) {
      info.status = 'unresolved';
      info.reason = 'Missing classification field or expression';
    }
    const expression = intervalExpression(interval, variable, base) + suffix;
    bind(ir, name, 'field-ref', expression, indices, condition, family);
    previous = interval.upperBound;
    mappings(item, base, name, indices, ir);
    applyScales(item, base, indices, ir);
    extras(item, base, indices, ir, ['alternateSymbols', 'symbolPatch']);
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
    extractElement(node(renderer.symbol), path + '.symbol', name, ir, '', active);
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
      const indices = extractElement(node(renderer.defaultSymbol), path + '.defaultSymbol', label, ir, name, enabled);
      bind(
        ir,
        label,
        'field-ref',
        'All other values',
        indices,
        Object.assign({ path: path + '.defaultSymbol', default: true, active: enabled }, record.metadata),
        name,
      );
    }
  }
  record.elementIndices = range(ir, first);
  if (renderer.type === 'CIMSimpleRenderer' && renderer.label)
    record.metadata = Object.assign({}, record.metadata, { label: renderer.label });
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

function extractLabels(layer: CimNode, path: string, name: string, ir: ExtractedStyle): void {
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
    const indices = extractElement(node(label[key]), base + '.' + key, labelName, ir, name, active);
    info.elementIndices = indices;
    info.status = 'externalized';
    info.reason = active ? 'Native label placement, priority and expression' : 'Disabled label class';
    const expression = stringOf(label.expression) ?? stringOf(label.labelExpression);
    if (expression)
      bind(ir, labelName, 'field-ref', expression, indices, Object.assign({ path: base, active }, info.metadata), name);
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
}

function extractDatasource(table: CimNode, path: string, name: string, ir: ExtractedStyle): void {
  const connection = node(table.dataConnection);
  if (connection) {
    const providerType = stringOf(connection.type);
    const datasource: DatasourceItem = {
      source: 'lyrx',
      layer: name,
      identity: path + '.featureTable.dataConnection',
    };
    if (providerType) datasource.providerType = providerType;
    ir.datasources.push(datasource);
  }
}

function applyTransparency(layer: CimNode, first: number, ir: ExtractedStyle): void {
  const transparency = numberOf(layer.transparency);
  if (typeof transparency !== 'undefined' && transparency >= 0 && transparency <= 100) {
    for (const element of ir.elements.slice(first)) {
      element.style.opacity = (element.style.opacity ?? 1) * ((100 - transparency) / 100);
      ir.opacities.push({ value: element.style.opacity, usedBy: [element.name], nameHint: element.name });
    }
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
  if (table) extractDatasource(table, path, name, ir);
  const renderer = node(layer.renderer);
  if (renderer) extractRenderer(renderer, path + '.renderer', name, ir);
  if (isNode(layer.colorizer)) extractAdvanced(layer.colorizer, path + '.colorizer', name, ir);
  if (isNode(layer.symbol)) extractElement(layer.symbol, path + '.symbol', name, ir);
  const featureIndices = range(ir, first);
  if (
    renderer &&
    ['CIMSimpleRenderer', 'CIMUniqueValueRenderer', 'CIMClassBreaksRenderer'].includes(stringOf(renderer.type) ?? '')
  ) {
    mappings(renderer, path + '.renderer', name, featureIndices, ir);
  }
  extractLabels(layer, path, name, ir);
  const indices = range(ir, first);
  record.elementIndices = indices;
  if (table) mappings(table, path + '.featureTable', name, indices, ir);
  mappings(layer, path, name, indices, ir);
  applyScales(layer, path, indices, ir);
  applyTransparency(layer, first, ir);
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
  const directory = mkdtempSync(join(tmpdir(), 'cartography-stylx-'));
  const file = join(directory, 'input.stylx');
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
      const path = 'ITEMS[' + i + ']';
      i += 1;
      if (isNode(item)) extractStylxItem(item, path, extracted);
      else extracted.inventory.push({ path, kind: 'item', status: 'unsupported', reason: 'Malformed style row' });
    }
    return extracted;
  } finally {
    if (database) database.close();
    rmSync(directory, { recursive: true, force: true });
  }
}
