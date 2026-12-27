import { extractSymbol, extractText, opacity, properties, length } from './qgis-symbol.js';
import {
  color,
  attr,
  attrs,
  bind,
  emit,
  enabled,
  external,
  first,
  nodes,
  numeric,
  on,
  overrides,
  record,
  since,
  text,
  type Scope,
  type XmlNode,
} from './qgis-xml.js';
import type { CoreStyleProps, SourceRecord } from '#src/ir';

interface Rule {
  node: XmlNode;
  scope: Scope;
}

function ruleAttributes(rule: XmlNode): Record<string, string> {
  const data = attrs(rule);
  if (attr(rule, 'filter') && !data.filter) data.filter = '[redacted filter]';
  return data;
}

function walkRules(
  scope: Scope,
  group: XmlNode,
  visit: (rule: Rule) => void,
  ancestors: Record<string, string>[] = [],
): void {
  const rules = nodes(group.rule);
  const siblings = rules.map(ruleAttributes);
  for (const [index, node] of rules.entries()) {
    const data = siblings[index] ?? {};
    const target = Object.assign({}, scope, {
      path: scope.path + '/rule[' + index + ']',
      name: data.label ?? data.description ?? scope.name,
      enabled: scope.enabled && enabled(node),
    });
    const isElse = (data.filter ?? '').toUpperCase() === 'ELSE' || on(data.else);
    const condition: Record<string, unknown> = Object.fromEntries(Object.entries(data));
    condition.ancestors = ancestors;
    condition.order = index;
    condition.match = 'all-matching-siblings';
    condition.else = isElse;
    condition.enabled = target.enabled;
    if (isElse) condition.siblings = siblings;
    const filters = [...ancestors, data].map((step) => step.filter || (on(step.else) ? 'ELSE' : '')).filter(Boolean);
    const expression = filters
      .map((filter) => (/\bOR\b/i.test(filter) && filters.length > 1 ? '(' + filter + ')' : filter))
      .join(' AND ');
    const start = scope.ir.elements.length;
    const row = record(
      target,
      'rule',
      'externalized',
      target.enabled ? 'Rule condition, siblings and scales' : 'Disabled rule or ancestor',
      condition,
    );
    if (filters.includes('[redacted filter]')) {
      row.status = 'unresolved';
      row.reason = 'Filter omitted from the report. Check this rule in the source project.';
    }
    visit({ node, scope: target });
    walkRules(target, node, visit, [...ancestors, data]);
    const indices = since(scope, start);
    row.elementIndices = indices;
    if (expression || data.scalemindenom || data.scalemaxdenom || typeof data.symbol !== 'undefined') {
      bind(
        target,
        'filter',
        expression || (data.scalemindenom || data.scalemaxdenom ? 'Scale-dependent rule' : 'Unconditional rule'),
        indices,
        condition,
      );
    }
  }
}

interface SymbolEntry {
  symbol: XmlNode;
  row: SourceRecord;
  uses: number;
}

function categoryValues(entry: XmlNode): (string | null)[] {
  const values = nodes(entry.value).map((item) =>
    typeof item['@_value'] === 'string' ? item['@_value'] : (text(item) ?? ''),
  );
  const rawValue = entry['@_value'];
  return values.length ? values : [typeof rawValue === 'string' ? rawValue : null];
}

function extractClassification(
  scope: Scope,
  renderer: XmlNode,
  type: string,
  use: (target: Scope, key: string) => void,
): void {
  const isRange = type === 'graduatedSymbol';
  const tag = isRange ? 'range' : 'category';
  const collection = isRange ? 'ranges' : 'categories';
  const entries = nodes((first(renderer[collection]) ?? {})[tag]);
  const field = attr(renderer, 'attr');
  for (const [index, entry] of entries.entries()) {
    const data = attrs(entry);
    const target = Object.assign({}, scope, {
      path: scope.path + '/' + collection + '/' + tag + '[' + index + ']',
      enabled: scope.enabled && enabled(entry),
      name: data.label || scope.name,
    });
    const classValues = categoryValues(entry);
    const condition: Record<string, unknown> = Object.fromEntries(Object.entries(data));
    condition.attr = field;
    condition.enabled = target.enabled;
    condition.order = index;
    if (isRange) {
      condition.match = 'first-inclusive-range';
      condition.minimum = numeric(data.lower);
      condition.maximum = numeric(data.upper);
    } else {
      condition.values = classValues;
      condition.valueTypes = nodes(entry.value).map((v) => attr(v, 'type') ?? data.type ?? 'unknown');
    }
    const row = record(
      target,
      tag,
      'externalized',
      target.enabled ? 'Classification retained with source renderer' : 'Disabled class',
      condition,
    );
    const start = scope.ir.elements.length;
    use(target, data.symbol ?? '');
    row.elementIndices = since(scope, start);
    const expression = isRange
      ? (field ?? '?') + ' [' + (data.lower ?? '?') + ', ' + (data.upper ?? '?') + ']'
      : (field ?? '?') + ' IN ' + JSON.stringify(classValues);
    bind(target, 'field-ref', expression, row.elementIndices, condition);
    const lower = numeric(data.lower);
    const upper = numeric(data.upper);
    if (!field || (isRange && (typeof lower !== 'number' || typeof upper !== 'number' || lower > upper))) {
      record(
        Object.assign({}, target, { path: target.path + '/classification' }),
        'classification',
        'unresolved',
        'Missing classification field or invalid range limits',
      );
    }
  }
}

function extractClasses(scope: Scope, renderer: XmlNode, type: string): void {
  const symbols = nodes((first(renderer.symbols) ?? {}).symbol).map(
    (symbol, index): SymbolEntry => ({
      symbol,
      uses: 0,
      row: record(
        Object.assign({}, scope, { path: scope.path + '/symbols/symbol[' + index + ']' }),
        'symbol-definition',
        'externalized',
        'Unreferenced symbol',
        { name: attr(symbol, 'name'), type: attr(symbol, 'type') },
      ),
    }),
  );
  const lookup = new Map<string, SymbolEntry>();
  const duplicates = new Set<string>();
  for (const entry of symbols) {
    const key = attr(entry.symbol, 'name') ?? '';
    if (lookup.has(key)) duplicates.add(key);
    lookup.set(key, entry);
  }
  function use(target: Scope, key: string): void {
    const entry = lookup.get(key);
    if (!entry || duplicates.has(key)) {
      record(
        Object.assign({}, target, { path: target.path + '/@symbol' }),
        'symbol-reference',
        'unresolved',
        entry ? 'Ambiguous symbol identifier' : 'Missing symbol definition',
        { key },
      );
      return;
    }
    const start = scope.ir.elements.length;
    const path = entry.row.path + '/use[' + entry.uses + ']';
    entry.uses += 1;
    const itemIndex = scope.ir.inventory.length;
    extractSymbol(Object.assign({}, target, { path }), entry.symbol);
    const indices = since(scope, start);
    if (entry.row.elementIndices) entry.row.elementIndices.push(...indices);
    if (indices.length) {
      entry.row.status = (scope.ir.inventory[itemIndex] ?? {}).status === 'preserved' ? 'preserved' : 'approximated';
      entry.row.reason = 'Reference mapped to ordered symbol layers';
    } else if (target.enabled) {
      entry.row.status = 'unsupported';
      entry.row.reason = 'No usable symbol layers';
    } else if (entry.row.status === 'externalized') entry.row.reason = 'Referenced only by disabled items';
  }

  if (type === 'singleSymbol') {
    const item = symbols[0];
    if (item) use(scope, attr(item.symbol, 'name') ?? '');
    else
      record(
        Object.assign({}, scope, { path: scope.path + '/symbols' }),
        'symbols',
        'unresolved',
        'Missing single symbol',
      );
  } else if (type === 'RuleRenderer' || type === 'RuleBased' || type === 'RuleBasedRenderer') {
    const group = first(renderer.rules) ?? {};
    walkRules(
      Object.assign({}, scope, { path: scope.path + '/rules', enabled: scope.enabled && enabled(group) }),
      group,
      ({ node, scope: target }) => {
        const ref = attr(node, 'symbol');
        if (typeof ref !== 'undefined') use(target, ref);
        else if (!nodes(node.rule).length)
          record(
            Object.assign({}, target, { path: target.path + '/@symbol' }),
            'symbol-reference',
            'unresolved',
            'Leaf rule has no symbol',
          );
      },
      ['filter', 'scalemindenom', 'scalemaxdenom'].some((key) => attr(group, key)) ? [ruleAttributes(group)] : [],
    );
  } else {
    extractClassification(scope, renderer, type, use);
  }
  for (const entry of symbols) {
    if (!entry.uses)
      extractSymbol(Object.assign({}, scope, { path: entry.row.path + '/unused', enabled: false }), entry.symbol);
  }
}

const standard = new Set([
  'singleSymbol',
  'RuleRenderer',
  'RuleBased',
  'RuleBasedRenderer',
  'categorizedSymbol',
  'graduatedSymbol',
]);
const advanced = new Set([
  'heatmapRenderer',
  'heatmap',
  'pointCluster',
  'pointDisplacement',
  'invertedPolygonRenderer',
  'mergedFeatureRenderer',
  '25dRenderer',
]);

function special(scope: Scope, renderer: XmlNode, type: string): void {
  for (const [index, symbol] of nodes(renderer.symbol).entries()) {
    extractSymbol(Object.assign({}, scope, { path: scope.path + '/symbol[' + index + ']' }), symbol);
  }
  if (type === 'heatmapRenderer' || type === 'heatmap') {
    const style: CoreStyleProps = { pattern: 'density gradient' };
    const radius = length(
      Object.assign({}, scope, { path: scope.path + '/@radius' }),
      attr(renderer, 'radius'),
      attr(renderer, 'radius_unit'),
    );
    if (radius) style.spacing = radius;
    const ramp = first(renderer.colorramp);
    if (ramp) {
      const colors = properties(ramp, Object.assign({}, scope, { path: scope.path + '/colorramp' }));
      const start = color(colors.get('color1'));
      const end = color(colors.get('color2'));
      if (start) style.fillColor = start;
      if (end) style.color = end;
    }
    const index = scope.ir.elements.length;
    if (scope.enabled) emit(scope, { name: scope.name, geometry: 'raster', style, scaleHints: [] });
    const weight = attr(renderer, 'weight_expression');
    if (weight) bind(scope, 'field-ref', weight, since(scope, index), { property: 'weight_expression' });
  }
  const font = first(renderer.labelFont);
  if (font)
    record(
      Object.assign({}, scope, { path: scope.path + '/labelFont' }),
      'cluster-label',
      'externalized',
      'Renderer-generated count or displacement label',
    );
}

function recordRenderer(scope: Scope, renderer: XmlNode, type: string, known: boolean): SourceRecord {
  return record(
    scope,
    'renderer',
    !scope.enabled || type === 'nullSymbol' ? 'externalized' : !known ? 'unsupported' : 'approximated',
    !scope.enabled || type === 'nullSymbol'
      ? 'Inactive renderer'
      : !known
        ? 'Unsupported renderer: ' + type
        : advanced.has(type)
          ? 'Native aggregation, displacement or generation retained in source: ' + type
          : 'Renderer dispatch and native settings retained outside design',
    attrs(renderer),
  );
}

function resolveRendererOutput(target: Scope, row: SourceRecord, type: string, before: number): void {
  const indices = row.elementIndices ?? [];
  if (target.enabled && !indices.length) {
    row.status = 'externalized';
    row.reason = 'No active renderer elements, see class and symbol decisions';
  }
  if (
    type === 'singleSymbol' &&
    indices.length &&
    target.ir.inventory.slice(before).every((item) => item.status === 'preserved')
  ) {
    row.status = 'preserved';
    row.reason = 'Single symbol mapped directly';
  }
  if (
    target.enabled &&
    !indices.length &&
    !target.ir.inventory.some(
      (item) => item.path.startsWith(target.path + '/') && ['rule', 'range', 'category'].includes(item.kind),
    )
  ) {
    record(
      Object.assign({}, target, { path: target.path + '/output' }),
      'renderer-output',
      'unresolved',
      'No convertible renderer output: ' + type,
    );
  }
}

export function extractRenderer(scope: Scope, renderer: XmlNode): void {
  const type = attr(renderer, 'type') ?? 'unknown';
  const known = standard.has(type) || advanced.has(type);
  const start = scope.ir.elements.length;
  const target = Object.assign({}, scope, {
    enabled: scope.enabled && known && enabled(renderer) && type !== 'nullSymbol',
  });
  if (type !== 'singleSymbol') target.family = scope.family ?? scope.name;
  const row = recordRenderer(scope, renderer, type, known);
  const before = scope.ir.inventory.length;
  if (standard.has(type)) extractClasses(target, renderer, type);
  else {
    for (const [index, nested] of nodes(renderer['renderer-v2']).entries()) {
      extractRenderer(Object.assign({}, target, { path: scope.path + '/renderer-v2[' + index + ']' }), nested);
    }
    special(target, renderer, type);
    for (const [index, symbol] of nodes((first(renderer.symbols) ?? {}).symbol).entries()) {
      extractSymbol(
        Object.assign({}, target, { path: scope.path + '/symbols/symbol[' + index + ']', enabled: false }),
        symbol,
      );
    }
  }
  for (const [index, symbol] of nodes((first(renderer['source-symbol']) ?? {}).symbol).entries()) {
    extractSymbol(
      Object.assign({}, scope, { path: scope.path + '/source-symbol/symbol[' + index + ']', enabled: false }),
      symbol,
    );
  }
  external(
    scope,
    renderer,
    [
      'effect',
      'orderby',
      'rotation',
      'sizescale',
      'colorramp',
      'source-colorramp',
      'classificationMethod',
      'datadefinedsizelegend',
      'legend-symbols',
    ],
    'Native renderer options and source templates',
  );
  row.elementIndices = since(scope, start);
  overrides(target, first(renderer.data_defined_properties) ?? {}, row.elementIndices);
  resolveRendererOutput(target, row, type, before);
}

export function extractLabeling(scope: Scope, labeling: XmlNode): void {
  const start = scope.ir.elements.length;
  const row = record(
    scope,
    'labeling',
    scope.enabled ? 'approximated' : 'externalized',
    scope.enabled ? 'Label rules, native placement and collision behavior need review' : 'Disabled labels',
    attrs(labeling),
  );
  function settings(target: Scope, group: XmlNode): void {
    const values = nodes(group.settings);
    for (const [index, setting] of (values.length ? values : [group]).entries()) {
      const entry = Object.assign({}, target, { path: target.path + '/settings[' + index + ']' });
      const before = scope.ir.elements.length;
      for (const [i, style] of nodes(setting['text-style']).entries()) {
        const textScope = Object.assign({}, entry, { path: entry.path + '/text-style[' + i + ']' });
        const firstRecord = scope.ir.inventory.length;
        const firstLabel = scope.ir.elements.length;
        extractText(textScope, style, setting);
        external(
          textScope,
          style,
          ['text-mask', 'background', 'shadow', 'substitutions'],
          'Native label effects and masks',
        );
        for (const effect of scope.ir.inventory.slice(firstRecord)) {
          if (effect.kind === 'text-mask') effect.elementIndices = since(scope, firstLabel);
        }
      }
      const settingStart = scope.ir.inventory.length;
      external(
        entry,
        setting,
        [
          'placement',
          'text-mask',
          'rendering',
          'callout',
          'obstacleSettings',
          'thinningSettings',
          'lineSettings',
          'text-format',
          'background',
          'shadow',
        ],
        'Native positioning, collision, priority or callout settings',
      );
      for (const effect of scope.ir.inventory.slice(settingStart)) {
        if (effect.kind === 'text-mask' && (!effect.elementIndices || !effect.elementIndices.length))
          effect.elementIndices = since(scope, before);
      }
      overrides(entry, first(setting.data_defined_properties) ?? {}, since(scope, before));
    }
  }
  settings(scope, labeling);
  const rules = first(labeling.rules);
  if (rules)
    walkRules(Object.assign({}, scope, { path: scope.path + '/rules', family: scope.name }), rules, (rule) =>
      settings(rule.scope, rule.node),
    );
  row.elementIndices = since(scope, start);
  if (scope.enabled && !row.elementIndices.length) {
    row.status = 'unresolved';
    row.reason = 'Labeling without convertible text settings';
  }
}

function extractRasterStops(scope: Scope, renderer: XmlNode, alpha: number | undefined): number {
  const shader = first((first(renderer.rastershader) ?? {}).colorrampshader);
  const palette = first(renderer.colorPalette);
  const stops = palette ? nodes(palette.paletteEntry) : nodes((shader ?? {}).item);
  if (shader)
    record(
      Object.assign({}, scope, { path: scope.path + '/rastershader/colorrampshader' }),
      'ramp',
      'externalized',
      'Native shader limits and interpolation',
      attrs(shader),
    );
  for (const [index, stop] of stops.entries()) {
    const target = Object.assign({}, scope, {
      path:
        scope.path + (palette ? '/colorPalette/paletteEntry[' : '/rastershader/colorrampshader/item[') + index + ']',
    });
    const fillColor = color(attr(stop, 'color'));
    const channel = numeric(attr(stop, 'alpha'));
    const style: CoreStyleProps = {};
    if (fillColor) style.fillColor = fillColor;
    if (typeof alpha !== 'undefined') style.opacity = alpha;
    if (typeof channel !== 'undefined' && channel >= 0 && channel <= 255) style.fillOpacity = channel / 255;
    const before = scope.ir.elements.length;
    if (scope.enabled && fillColor)
      emit(scope, {
        name: scope.name + ' stop ' + (index + 1),
        family: scope.name,
        geometry: 'raster',
        style,
        scaleHints: [],
      });
    const item = record(
      target,
      'raster-stop',
      !scope.enabled ? 'externalized' : fillColor ? 'approximated' : 'unsupported',
      'Raster color stop, continuous interpolation retained in report',
      attrs(stop),
    );
    item.elementIndices = since(scope, before);
    const value = attr(stop, 'value');
    if (value)
      bind(
        target,
        'field-ref',
        'band ' + (attr(renderer, 'band') ?? '?') + ' value ' + value,
        item.elementIndices,
        attrs(stop),
      );
  }
  return stops.length;
}

function transfer(
  row: SourceRecord,
  renderer: XmlNode,
  minimum: number,
  maximum: number,
  reverse: boolean,
  clip: boolean,
): void {
  const band = numeric(attr(renderer, 'grayBand'));
  const alphaBand = numeric(attr(renderer, 'alphaBand'));
  if (!row.metadata || !band || !Number.isSafeInteger(band) || band < 1) return;
  const ramp: Record<string, unknown> = {
    band,
    minimum,
    maximum,
    method: 'linear',
    low: reverse ? 255 : 0,
    high: reverse ? 0 : 255,
    outside: clip ? 'transparent' : 'clamp',
    noData: 'source-mask',
  };
  if (alphaBand && Number.isSafeInteger(alphaBand) && alphaBand > 0) ramp.alphaBand = alphaBand;
  row.metadata.transfer = ramp;
  row.reason = 'Band and transfer function in report. Apply source NoData, transparency and layer opacity.';
}

export function raster(scope: Scope, renderer: XmlNode): void {
  const type = attr(renderer, 'type') ?? 'unknown';
  const alpha = opacity(Object.assign({}, scope, { path: scope.path + '/@opacity' }), attr(renderer, 'opacity'));
  const row = record(
    scope,
    'raster-renderer',
    'externalized',
    'Band assignment, interpolation and pixel transformations require native raster input',
    attrs(renderer),
  );
  const start = scope.ir.elements.length;
  const stopCount = extractRasterStops(scope, renderer, alpha);
  if (type === 'singlebandgray' && scope.enabled) {
    const reverse = attr(renderer, 'gradient') === 'WhiteToBlack';
    const style: CoreStyleProps = { pattern: reverse ? 'white to black gradient' : 'black to white gradient' };
    const contrast = first(renderer.contrastEnhancement);
    if (contrast) {
      const minimum = numeric(text(contrast.minValue));
      const maximum = numeric(text(contrast.maxValue));
      const algorithm = text(contrast.algorithm);
      row.metadata = Object.assign({}, row.metadata, { contrast: { minimum, maximum, algorithm } });
      if (
        typeof minimum === 'number' &&
        typeof maximum === 'number' &&
        maximum > minimum &&
        (algorithm === 'StretchToMinimumMaximum' || algorithm === 'StretchAndClipToMinimumMaximum')
      ) {
        transfer(row, renderer, minimum, maximum, reverse, algorithm === 'StretchAndClipToMinimumMaximum');
        style.composition = [
          {
            kind: 'gradient',
            colors: reverse ? ['#ffffff', '#000000'] : ['#000000', '#ffffff'],
            method: 'linear',
            clip: algorithm === 'StretchAndClipToMinimumMaximum',
          },
        ];
      }
    }
    if (typeof alpha !== 'undefined') style.opacity = alpha;
    emit(scope, {
      name: scope.name,
      geometry: 'raster',
      scaleHints: [],
      style,
    });
  } else if (!stopCount && scope.enabled && type !== 'multibandcolor') {
    record(
      Object.assign({}, scope, { path: scope.path + '/output' }),
      'raster-output',
      'unsupported',
      'Unsupported raster transfer function: ' + type,
    );
  } else if (scope.enabled && typeof alpha !== 'undefined' && !stopCount) {
    emit(scope, { name: scope.name, geometry: 'raster', style: { opacity: alpha }, scaleHints: [] });
  }
  row.elementIndices = since(scope, start);
  if (row.elementIndices.length) row.status = 'approximated';
}
