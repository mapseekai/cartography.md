import { cimColorToCss, cimSymbolToStyle, disabled, isNode } from './cim.js';
import type { ExtractedElement, ExtractedStyle, SourceRecord } from '#src/ir';

type Node = Record<string, unknown>;

function node(value: unknown): Node {
  return isNode(value) ? value : {};
}

function list(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

function text(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

function settings(source: Node): Node {
  const keys = [
    'type',
    'field',
    'fieldName',
    'fieldNames',
    'fieldLabels',
    'fieldTotals',
    'expression',
    'normalizationField',
    'normalizationType',
    'normalizationTotal',
    'exclusionClause',
    'exclusionValues',
    'radius',
    'searchRadius',
    'pixelIntensityStops',
    'maxPixelIntensity',
    'autoAdjustPixelIntensity',
    'maxPixelIntensityReferenceScale',
    'referenceScale',
    'dotSize',
    'dotValue',
    'randomSeed',
    'maintainDensity',
    'minDataValue',
    'maxDataValue',
    'flanneryCompensation',
    'maxValue',
    'minValue',
    'minSize',
    'maxSize',
    'sizeValues',
    'dataValues',
    'transparencyValues',
    'rotationTypeZ',
    'axis',
    'target',
    'valueRepresentation',
    'bandIndex',
    'bandID',
    'min',
    'max',
    'classificationMethod',
    'minimumBreak',
    'minimumClassBreak',
    'customStretchMin',
    'customStretchMax',
    'stretchType',
    'invert',
    'useCustomStretchMinMax',
    'gammaValue',
    'redBandIndex',
    'greenBandIndex',
    'blueBandIndex',
    'alphaBandIndex',
    'magnitudeBandIndex',
    'directionBandIndex',
    'backgroundValue',
    'displayBackgroundValue',
    'brightness',
    'contrast',
    'resamplingType',
    'colorScheme',
    'useDefaultColor',
    'isDefaultColorVisible',
    'useExclusionColor',
    'useDefaultSymbol',
    'useExclusionSymbol',
    'weights',
    'colorSpaceType',
    'polarDirection',
    'arrangement',
    'visible',
    'label',
    'heading',
    'value',
  ];
  const result: Node = {};
  for (const key of keys) {
    const value = source[key];
    if (
      typeof value === 'string' ||
      typeof value === 'boolean' ||
      typeof value === 'number' ||
      (Array.isArray(value) &&
        value.every((entry) => entry === null || ['string', 'boolean', 'number'].includes(typeof entry)))
    ) {
      result[key] = value;
    }
  }
  const expression = text(node(source.valueExpressionInfo).expression);
  if (expression) result.valueExpression = expression;
  return result;
}

export function extractAdvanced(renderer: Node, path: string, name: string, ir: ExtractedStyle): void {
  const type = text(renderer.type);
  const raster = type.endsWith('Colorizer') || path.endsWith('.colorizer');
  const params = settings(renderer);
  const start = ir.elements.length;
  const indices: number[] = [];
  const kind = raster ? 'colorizer' : 'renderer';
  const root: SourceRecord = { path, kind, status: 'externalized', metadata: params, elementIndices: indices };
  ir.inventory.push(root);
  if (disabled(renderer)) {
    root.reason = 'Disabled CIM renderer';
    return;
  }

  function record(location: string, category: string, ids: number[], metadata: Node = {}, active = true): void {
    ir.inventory.push({
      path: location,
      kind: category,
      metadata,
      elementIndices: ids,
      status: ids.length ? 'approximated' : 'externalized',
      reason: active ? 'Native CIM rendering and data mapping retained at source' : 'Disabled in source',
    });
  }

  function skip(location: string, category: string, reason: string): void {
    ir.inventory.push({ path: location, kind: category, status: 'unsupported', reason, elementIndices: [] });
    ir.skipped.push({ source: 'lyrx', layer: name, reason, detail: location });
  }

  function bind(expression: unknown, ids: number[], condition: Node, filter = false): void {
    if (!text(expression)) return;
    ir.bindings.push({
      source: 'lyrx',
      layer: name,
      kind: filter ? 'filter' : 'field-ref',
      expression: text(expression),
      condition: Object.assign({}, params, condition),
      elementIndices: ids,
    });
  }

  function color(value: unknown, location: string, label: string, active = true): number[] {
    if (!active) {
      record(location, 'color', [], {}, false);
      return [];
    }
    const css = cimColorToCss(value);
    if (!css) {
      skip(location, 'color', 'Unsupported or missing CIM color');
      return [];
    }
    const id = ir.elements.length;
    const elementName = name + ' ' + label;
    ir.elements.push({ name: elementName, geometry: 'raster', family: name, style: { color: css }, scaleHints: [] });
    ir.colors.push({ value: css, nameHint: elementName, usedBy: [elementName] });
    ir.inventory.push({ path: location, kind: 'color', status: 'preserved', elementIndices: [id] });
    return [id];
  }

  function ramp(value: unknown, location: string, weight?: unknown): number[] {
    const scheme = node(value);
    const ids: number[] = [];
    const metadata = settings(scheme);
    if (typeof weight !== 'undefined') metadata.weight = weight;
    record(location, 'color-ramp', ids, metadata);
    for (const key of ['fromColor', 'toColor']) {
      if (key in scheme) ids.push(...color(scheme[key], location + '.' + key, key));
    }
    for (const [i, stop] of list(scheme.colors).entries()) {
      ids.push(...color(stop, location + '.colors[' + i + ']', 'stop ' + (i + 1)));
    }
    for (const [i, subRamp] of list(scheme.colorRamps).entries()) {
      ids.push(...ramp(subRamp, location + '.colorRamps[' + i + ']', list(scheme.weights)[i]));
    }
    return ids;
  }

  function symbol(value: unknown, location: string, label: string, active = true, layerType?: string): number[] {
    const reference = node(value);
    const source = node(reference.symbol ?? reference);
    const base = reference.symbol ? location + '.symbol' : location;
    if (!active || disabled(reference) || disabled(source)) {
      record(base, 'symbol', [], settings(source), false);
      return [];
    }
    const converted = cimSymbolToStyle(layerType ? { type: layerType, symbolLayers: [source] } : source);
    const ids: number[] = [];
    if (converted && (Object.keys(converted.style).some((key) => key !== 'composition') || converted.rawTypography)) {
      ids.push(ir.elements.length);
      const element: ExtractedElement = {
        name: name + ' ' + label,
        geometry: converted.geometry,
        style: converted.style,
        family: name,
        scaleHints: [],
      };
      if (converted.rawTypography) element.rawTypography = converted.rawTypography;
      ir.elements.push(element);
      record(base, 'symbol', ids, settings(source));
    } else skip(base, 'symbol', 'Unsupported or empty CIM symbol: ' + (text(source.type) || 'unknown'));
    if (!converted) return ids;
    for (const item of converted.records) {
      const suffix = layerType ? item.path.replace(/^\.symbolLayers\[0\]/, '') : item.path;
      if (suffix) {
        const entry = Object.assign({}, item, {
          path: base + suffix,
          elementIndices: item.status === 'externalized' ? [] : ids,
        });
        ir.inventory.push(entry);
      }
    }
    for (const reason of converted.skippedReasons)
      ir.skipped.push({ source: 'lyrx', layer: name, reason, detail: base });
    return ids;
  }

  function series(i: number, ids: number[]): void {
    const expression = text(node(list(renderer.valueExpressionInfos)[i]).expression) || list(renderer.fieldNames)[i];
    bind(expression, ids, { series: i });
  }

  function density(): void {
    const ref = node(renderer.dotDensitySymbol);
    const base = path + '.dotDensitySymbol' + (ref.symbol ? '.symbol' : '');
    const source = node(ref.symbol ?? ref);
    const all: number[] = [];
    const markers: number[][] = [];
    for (const [i, entry] of list(source.symbolLayers).entries()) {
      const layer = node(entry);
      const marker = text(layer.type).endsWith('Marker');
      const location = base + '.symbolLayers[' + i + ']';
      const ids = symbol(
        layer,
        location,
        'dot layer ' + (i + 1),
        !disabled(ref) && !disabled(source),
        marker ? 'CIMPointSymbol' : 'CIMPolygonSymbol',
      );
      if (marker) markers.push(ids);
      all.push(...ids);
    }
    record(base, 'symbol', all, settings(source));
    const count = Math.max(list(renderer.fieldNames).length, list(renderer.valueExpressionInfos).length);
    if (count > 1 || markers.length !== count) {
      ir.inventory.push({
        path: base + '.series',
        kind: 'series-mapping',
        status: markers.length === count ? 'approximated' : 'unresolved',
        reason: 'Verify dot fields against marker order and disabled series in the original legend.',
        metadata: { fields: count, markers: markers.length },
      });
    }
    for (let i = 0; i < count; i += 1) series(i, markers.length === count ? (markers[i] ?? []) : []);
  }

  function chart(): void {
    const ref = node(renderer.chartSymbol);
    const chartPath = path + '.chartSymbol' + (ref.symbol ? '.symbol' : '');
    const chartIds: number[] = [];
    const seriesIds = list(renderer.fieldNames).map((): number[] => []);
    for (const [i, entry] of list(node(ref.symbol ?? ref).symbolLayers).entries()) {
      const layer = node(entry);
      const location = chartPath + '.symbolLayers[' + i + ']';
      const ids: number[] = [];
      record(location, 'chart-marker', ids, settings(layer), !disabled(layer));
      if (disabled(layer)) continue;
      for (const [j, item] of list(layer.parts).entries()) {
        const part = node(item);
        const partPath = location + '.parts[' + j + ']';
        const partIds = symbol(part.polygonSymbol, partPath + '.polygonSymbol', 'part ' + (j + 1));
        record(partPath, 'chart-part', partIds, settings(part));
        ids.push(...partIds);
        if (seriesIds[j]) seriesIds[j].push(...partIds);
      }
      for (const key of ['outlineSymbol', 'axesSymbol', 'aggregateSliceSymbol', 'invalidValuesSymbol']) {
        if (layer[key])
          ids.push(...symbol(layer[key], location + '.' + key, key, layer.showOutline !== false || key !== 'outlineSymbol'));
      }
      chartIds.push(...ids);
    }
    record(chartPath, 'symbol', chartIds);
    for (const [i, ids] of seriesIds.entries()) series(i, ids);
  }

  function classes(): void {
    let lowerBound = renderer.minimumBreak ?? renderer.minimumClassBreak;
    for (const [i, entry] of list(renderer.classBreaks).entries()) {
      const item = node(entry);
      const location = path + '.classBreaks[' + i + ']';
      const condition = Object.assign(settings(item), { lowerBound, upperBound: item.upperBound });
      const ids = item.symbol
        ? symbol(item.symbol, location + '.symbol', 'class ' + (i + 1))
        : color(item.color, location + '.color', 'class ' + (i + 1));
      record(location, 'raster-break', ids, condition);
      bind(text(renderer.field) || 'raster value', ids, condition);
      lowerBound = item.upperBound;
    }
    for (const [i, rawGroup] of list(renderer.groups).entries()) {
      const group = node(rawGroup);
      const location = path + '.groups[' + i + ']';
      const groupIds: number[] = [];
      record(location, 'raster-group', groupIds, settings(group));
      for (const [j, entry] of list(group.classes).entries()) {
        const item = node(entry);
        const child = location + '.classes[' + j + ']';
        const condition = Object.assign(settings(group), settings(item), { values: item.values });
        const ids = color(item.color, child + '.color', 'group ' + (i + 1) + ' class ' + (j + 1), item.visible !== false);
        record(child, 'raster-class', ids, condition, item.visible !== false);
        bind(text(renderer.fieldName) || 'raster value', ids, condition);
        groupIds.push(...ids);
      }
    }
    const values = list(renderer.values);
    const colors = list(renderer.colors);
    for (let i = 0; i < Math.max(values.length, colors.length); i += 1) {
      const ids = color(colors[i], path + '.colors[' + i + ']', 'color ' + (i + 1));
      bind('raster value', ids, { value: values[i], label: list(renderer.labels)[i], index: i });
    }
    for (const [i, item] of list(renderer.stretchClasses).entries()) {
      record(path + '.stretchClasses[' + i + ']', 'stretch-class', [], settings(node(item)));
    }
  }

  function variables(ids: number[]): void {
    for (const [i, value] of list(renderer.visualVariables).entries()) {
      const variable = node(value);
      const location = path + '.visualVariables[' + i + ']';
      const condition = settings(variable);
      record(location, 'visual-variable', ids, condition);
      bind(condition.valueExpression ?? condition.expression ?? condition.field, ids, condition);
      if (variable.colorRamp) ids.push(...ramp(variable.colorRamp, location + '.colorRamp'));
      for (const key of ['visualVariableInfoX', 'visualVariableInfoY', 'visualVariableInfoZ']) {
        if (!variable[key]) continue;
        const info = settings(node(variable[key]));
        record(location + '.' + key, 'rotation', ids, info);
        bind(info.valueExpression ?? info.expression, ids, Object.assign({}, info, { axis: key }));
      }
    }
  }

  function rendererRamps(): void {
    if (renderer.colorScheme && typeof renderer.colorScheme === 'object') ramp(renderer.colorScheme, path + '.colorScheme');
    if (renderer.colorRamp) {
      if (list(renderer.classBreaks).length || list(renderer.groups).length || type === 'CIMChartRenderer') {
        record(path + '.colorRamp', 'authoring-ramp', [], settings(node(renderer.colorRamp)));
      } else ramp(renderer.colorRamp, path + '.colorRamp');
    }
  }

  function rasterColors(): void {
    const enabled = {
      color: true,
      noDataColor: true,
      backgroundColor: renderer.displayBackgroundValue !== false,
      defaultColor: renderer.useDefaultColor !== false && renderer.isDefaultColorVisible !== false,
      exclusionColor: renderer.useExclusionColor !== false,
    };
    for (const [key, active] of Object.entries(enabled)) {
      if (renderer[key]) color(renderer[key], path + '.' + key, key, active);
    }
  }

  for (const key of ['baseSymbol', 'backgroundSymbol', 'symbol']) {
    if (renderer[key]) symbol(renderer[key], path + '.' + key, key);
  }
  if (type === 'CIMChartRenderer') chart();
  if (type === 'CIMDotDensityRenderer') density();
  if (type === 'CIMProportionalRenderer') {
    const ids = symbol(renderer.minSymbol, path + '.minSymbol', 'minimum');
    bind(params.valueExpression ?? params.field, ids, {});
  }
  if (raster) classes();
  if (renderer.defaultSymbol)
    symbol(renderer.defaultSymbol, path + '.defaultSymbol', 'default', renderer.useDefaultSymbol !== false);
  const excluded = renderer.useExclusionSymbol !== false;
  const exclusionIds = renderer.exclusionSymbol
    ? symbol(renderer.exclusionSymbol, path + '.exclusionSymbol', 'exclusion', excluded)
    : [];
  bind(renderer.exclusionClause, exclusionIds, {}, true);

  rendererRamps();
  if (type === 'CIMHeatMapRenderer')
    bind(
      renderer.field,
      ir.elements.slice(start).map((_, i) => start + i),
      {},
    );
  if (raster) rasterColors();
  if (renderer.visualVariables) variables(ir.elements.slice(start).map((_, i) => start + i));
  for (let i = start; i < ir.elements.length; i += 1) indices.push(i);
  bind(renderer.normalizationField, indices, { role: 'normalization' });
  if (indices.length) {
    root.status = 'approximated';
    root.reason =
      'Extracted component styles. Native CIM layout, interpolation and data-driven rendering require the source.';
  } else {
    root.status = 'unsupported';
    root.reason = 'Unsupported or empty CIM renderer: ' + (type || 'unknown');
    ir.skipped.push({ source: 'lyrx', layer: name, reason: root.reason });
  }
}
