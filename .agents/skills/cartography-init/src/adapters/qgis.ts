import { XMLParser } from 'fast-xml-parser';
import { desktopStyle, readDesktopDocument } from '#src/desktop';
import type { ExtractedStyle, SourceRecord } from '#src/ir';
import { extractProject } from './qgis-project.js';
import { extractRenderer, extractLabeling, raster } from './qgis-renderer.js';
import { extractSymbol, opacity } from './qgis-symbol.js';
import {
  color,
  descendants,
  emit,
  attrs,
  attr,
  bind,
  enabled,
  external,
  first,
  isNode,
  nodes,
  numeric,
  off,
  on,
  overrides,
  record,
  since,
  text,
  type Scope,
  type XmlNode,
} from './qgis-xml.js';

interface TreeLayer {
  visible: boolean;
  row: SourceRecord;
}

function walkTree(scope: Scope, node: XmlNode, layers: Map<string, TreeLayer[]>): void {
  for (const tag of ['layer-tree-group', 'layer-tree-layer']) {
    for (const [index, item] of nodes(node[tag]).entries()) {
      const checked = attr(item, 'checked');
      const visible = scope.enabled && checked !== 'Qt::Unchecked' && !off(checked);
      const target = Object.assign({}, scope, { path: scope.path + '/' + tag + '[' + index + ']', enabled: visible });
      const id = attr(item, 'id');
      const row = record(target, tag, 'externalized', 'Layer tree and visibility', {
        id,
        name: attr(item, 'name'),
        checked,
        visible,
      });
      if (tag === 'layer-tree-group') walkTree(target, item, layers);
      else if (id) {
        const existing = layers.get(id) ?? [];
        existing.push({ visible, row });
        layers.set(id, existing);
      }
    }
  }
}

function extractAnnotations(scope: Scope, node: XmlNode): void {
  const items = nodes((first(node.items) ?? {}).item);
  for (const [index, item] of items.entries()) {
    const target = Object.assign({}, scope, {
      path: scope.path + '/items/item[' + index + ']',
      name: scope.name + ' annotation ' + (index + 1),
      enabled: scope.enabled && enabled(item),
    });
    const start = scope.ir.elements.length;
    const row = record(target, 'annotation', 'externalized', 'Native annotation placement and content', {
      type: attr(item, 'type'),
      id: attr(item, 'id'),
      zIndex: attr(item, 'zIndex'),
      geometry: attrs(item).wkt,
      bounds: attrs(item).bounds,
      rotation: attr(item, 'angle'),
      useReferenceScale: attr(item, 'useReferenceScale'),
      referenceScale: attr(item, 'referenceScale'),
    });
    for (const [i, symbol] of nodes(item.symbol).entries())
      extractSymbol(Object.assign({}, target, { path: target.path + '/symbol[' + i + ']' }), symbol);
    row.elementIndices = since(scope, start);
    if (row.elementIndices.length) row.status = 'approximated';
  }
}

function legacyLabels(node: XmlNode): XmlNode | undefined {
  const props = new Map<string, string>();
  for (const entry of nodes((first(node.customproperties) ?? {}).property)) {
    const key = attr(entry, 'key');
    const value = attr(entry, 'value');
    if (key && key.startsWith('labeling/') && value) props.set(key.slice(9), value);
  }
  const active = props.get('enabled');
  if (!active) return;
  const style: XmlNode = {};
  for (const name of [
    'fieldName',
    'isExpression',
    'fontFamily',
    'fontSize',
    'fontItalic',
    'bufferDraw',
    'bufferSize',
  ]) {
    const value = props.get(name);
    if (value) style['@_' + name] = value;
  }
  if (on(props.get('fontSizeInMapUnits'))) style['@_fontSizeUnit'] = 'MapUnit';
  if (on(props.get('bufferSizeInMapUnits'))) style['@_bufferSizeUnit'] = 'MapUnit';
  const transparency = numeric(props.get('textTransp'));
  if (typeof transparency !== 'undefined') style['@_textOpacity'] = String(1 - transparency / 100);
  for (const key of ['textColor', 'bufferColor']) {
    const rgb = ['R', 'G', 'B'].map((channel) => props.get(key + channel));
    if (rgb.every(Boolean)) style['@_' + key] = [...rgb, props.get(key + 'A') ?? '255'].join(',');
  }
  return { '@_type': 'pal', '@_enabled': active, 'text-style': style };
}

function extractDocumentAnnotations(scope: Scope, root: XmlNode): void {
  const main = first(root['main-annotation-layer']);
  if (main) extractAnnotations(Object.assign({}, scope, { path: scope.path + '/main-annotation-layer' }), main);
  const annotations = first(root.Annotations);
  if (annotations) {
    for (const [tag, entries] of Object.entries(annotations)) {
      if (tag.startsWith('@_')) continue;
      for (const [index, item] of nodes(entries).entries()) {
        const target = Object.assign({}, scope, { path: scope.path + '/Annotations/' + tag + '[' + index + ']' });
        record(
          target,
          'annotation',
          'externalized',
          'Native annotation document, frame and map anchor retained in project',
        );
        const common = first(item.AnnotationItem) ?? item;
        for (const key of ['markerSymbol', 'fillSymbol', 'lineSymbol']) {
          for (const [i, symbol] of nodes((first(common[key]) ?? {}).symbol).entries()) {
            extractSymbol(
              Object.assign({}, target, { path: target.path + '/' + key + '/symbol[' + i + ']', enabled: false }),
              symbol,
            );
          }
        }
      }
    }
  }
}

function extractSurfaces(target: Scope, node: XmlNode): void {
  const { ir, name, path } = target;
  for (const key of ['renderer-3d', 'renderer3D']) {
    for (const [index, renderer] of nodes(node[key]).entries()) {
      const location = path + '/' + key + '[' + index + ']';
      const mesh = record(
        Object.assign({}, target, { path: location }),
        '3d-renderer',
        'externalized',
        'Native lighting, extrusion and camera remain in the source scene',
        attrs(renderer),
      );
      const begin = ir.elements.length;
      for (const [i, material] of descendants(renderer, 'material').entries()) {
        const diffuse = color(attr(material, 'diffuse') ?? attr(material, 'color'));
        const active = target.enabled && enabled(renderer) && enabled(material);
        const item = record(
          Object.assign({}, target, { path: location + '/material[' + i + ']' }),
          'material',
          active && diffuse ? 'approximated' : 'externalized',
          'Surface color without scene lighting',
          attrs(material),
        );
        if (diffuse && active) {
          item.elementIndices = [ir.elements.length];
          emit(target, {
            name: name + ' surface ' + (i + 1),
            geometry: 'mixed',
            style: { color: diffuse, composition: [{ kind: 'surface', color: diffuse }] },
            scaleHints: [],
          });
        }
      }
      mesh.elementIndices = since(target, begin);
    }
  }
}

function extractLayerLabels(target: Scope, node: XmlNode): void {
  const labels = nodes(node.labeling);
  const [stub] = labels;

  const simple =
    labels.length === 1 &&
    stub &&
    attr(stub, 'type') === 'simple' &&
    !stub.settings &&
    !stub.rules &&
    !stub['text-style'];
  const legacy = (!labels.length || simple) && legacyLabels(node);
  for (const [index, labeling] of (legacy ? [legacy] : labels).entries()) {
    extractLabeling(
      Object.assign({}, target, {
        path: target.path + (legacy ? '/customproperties/labeling' : '/labeling[' + index + ']'),
        enabled:
          target.enabled &&
          !off(attr(node, 'labelsEnabled')) &&
          enabled(labeling) &&
          (!legacy || !stub || enabled(stub)),
      }),
      labeling,
    );
  }
}

function extractDataSource(scope: Scope, node: XmlNode): void {
  const { ir, name, path } = scope;
  const provider = text(node.provider);
  if (typeof node.datasource !== 'undefined' || provider) {
    const providerType = provider && /^[a-zA-Z0-9_.-]+$/.test(provider) ? provider : 'unknown';
    ir.datasources.push({
      source: 'qgis',
      layer: name,
      identity: providerType + ':' + (text(node.id) ?? attr(node, 'id') ?? path),
      providerType,
    });
  }
}

function extractLayerBindings(target: Scope, node: XmlNode, indices: number[]): void {
  const { ir } = target;
  overrides(target, first(node.data_defined_properties) ?? {}, indices);
  const subset = text(node.subsetString) ?? text(node.subset);
  if (subset) bind(target, 'filter', subset, indices, { type: 'subset' });
  if (on(attr(node, 'hasScaleBasedVisibilityFlag'))) {
    const fact =
      'QGIS minScale=' +
      (attr(node, 'minScale') ?? attr(node, 'minimumScale') ?? '?') +
      ', maxScale=' +
      (attr(node, 'maxScale') ?? attr(node, 'maximumScale') ?? '?');
    ir.scaleHints.push({ fact });
    for (const index of indices) {
      const element = ir.elements[index];
      if (element) element.scaleHints.push({ fact });
    }
  }
}

function extractRenderers(target: Scope, node: XmlNode): boolean {
  const { path } = target;
  const renderers = nodes(node['renderer-v2']);
  extractSurfaces(target, node);
  const pipe = first(node.pipe);
  const rasterRenderers = nodes((pipe ?? {}).rasterrenderer ?? node.rasterrenderer);
  for (const [index, renderer] of renderers.entries())
    extractRenderer(Object.assign({}, target, { path: path + '/renderer-v2[' + index + ']' }), renderer);
  for (const [index, renderer] of rasterRenderers.entries()) {
    raster(
      Object.assign({}, target, { path: path + (pipe ? '/pipe' : '') + '/rasterrenderer[' + index + ']' }),
      renderer,
    );
  }
  if (pipe)
    external(
      Object.assign({}, target, { path: path + '/pipe' }),
      pipe,
      ['brightnesscontrast', 'huesaturation', 'rasterresampler', 'rasterresampling', 'resampling', 'rasterprojector'],
      'Raster processing pipeline',
    );
  return renderers.length > 0 || rasterRenderers.length > 0;
}

function extractMapLayer(scope: Scope, node: XmlNode): void {
  const { ir, name, path } = scope;
  const start = ir.elements.length;
  extractDataSource(scope, node);
  const alpha = opacity(Object.assign({}, scope, { path: path + '/layerOpacity' }), text(node.layerOpacity));
  const target: Scope = Object.assign({}, scope, { enabled: scope.enabled && enabled(node) });
  if (typeof alpha !== 'undefined') target.opacity = alpha;
  const type = attr(node, 'type') ?? 'style';
  const row = record(
    target,
    'maplayer',
    target.enabled ? 'preserved' : 'externalized',
    target.enabled ? 'Current map layer style' : 'Layer or containing group is disabled',
    {
      name,
      id: text(node.id) ?? attr(node, 'id'),
      type,
      alpha,
      enabled: target.enabled,
      visible: scope.visible,
      minScale: attr(node, 'minScale') ?? attr(node, 'minimumScale'),
      maxScale: attr(node, 'maxScale') ?? attr(node, 'maximumScale'),
      scaleBased: attr(node, 'hasScaleBasedVisibilityFlag'),
      labelsEnabled: attr(node, 'labelsEnabled'),
    },
  );
  const hasRenderer = extractRenderers(target, node);
  extractLayerLabels(target, node);
  if (type === 'annotation') extractAnnotations(target, node);
  external(
    target,
    node,
    [
      'map-layer-style-manager',
      'blendMode',
      'featureBlendMode',
      'layerGeometryType',
      'paintEffect',
      'effects',
      'elevation',
      'temporal',
      'labelingEngineSettings',
      'customproperties',
      'geometryOptions',
      'SingleCategoryDiagramRenderer',
      'LinearlyInterpolatedDiagramRenderer',
      'StackedDiagramRenderer',
      'DiagramLayerSettings',
      'selection',
      'vectorjoins',
      'layerDependencies',
      'orderBy',
      'mask',
      'masks',
      'legend',
      'flags',
      'renderer',
      'renderer-v1',
    ],
    'Native layer settings, drawing options or alternate styles',
  );
  row.elementIndices = since(scope, start);
  extractLayerBindings(target, node, row.elementIndices);
  if (target.enabled && !hasRenderer && !row.elementIndices.length) {
    row.status =
      attr(node, 'geometry') === 'No geometry' || attr(node, 'geometry') === 'NoGeometry'
        ? 'externalized'
        : 'unsupported';
    row.reason = 'Layer has no recognized active renderer: ' + type;
    if (row.status === 'unsupported')
      ir.skipped.push({ source: 'qgis', layer: name, reason: row.reason, detail: path });
  }
}

function extractLayers(scope: Scope, root: XmlNode): void {
  const tree = new Map<string, TreeLayer[]>();
  const found = new Set<string>();
  walkTree(scope, root, tree);
  for (const container of ['projectlayers', 'maplayers', '']) {
    const group = container ? first(root[container]) : root;
    for (const [index, layer] of nodes((group ?? {}).maplayer).entries()) {
      const id = text(layer.id) ?? attr(layer, 'id');
      const links = (id && tree.get(id)) || [];
      if (id) found.add(id);
      const target = Object.assign({}, scope, {
        path: [scope.path, container, 'maplayer[' + index + ']'].filter(Boolean).join('/'),
        name: text(layer.layername) ?? attr(layer, 'name') ?? scope.name,
        enabled: true,
        visible: !links.length || links.some((link) => link.visible),
      });
      const start = scope.ir.elements.length;
      extractMapLayer(target, layer);
      for (const link of links) {
        link.row.elementIndices = since(target, start);
      }
    }
  }
  for (const [id, entries] of tree) {
    if (found.has(id)) continue;
    for (const { row } of entries) {
      row.status = 'unresolved';
      row.reason = 'Layer tree reference without an embedded layer definition';
    }
  }
  const standalone = ['renderer-v2', 'pipe', 'rasterrenderer', 'labeling'].some(
    (key) => typeof root[key] !== 'undefined',
  );
  if (standalone || legacyLabels(root)) {
    extractMapLayer(Object.assign({}, scope, { name: 'Standalone style' }), root);
  }
  extractDocumentAnnotations(scope, root);
}

function symbolTargets(ir: ExtractedStyle): Map<string, string[]> {
  const targets = new Map<string, string[]>();
  const layers = new Map<string, string>();
  const seen = new Set<string>();
  const ambiguous = new Set<string>();
  for (const row of ir.inventory) {
    const id = row.metadata && row.metadata.id;
    if (row.kind !== 'maplayer' || typeof id !== 'string') continue;
    if (seen.has(id)) ambiguous.add(id);
    seen.add(id);
  }
  for (const row of ir.inventory) {
    const id = row.metadata && row.metadata.id;
    if (typeof id !== 'string' || !id) continue;
    if (row.kind === 'maplayer') layers.set(row.path, id);
    if (row.kind !== 'symbol-layer' || !row.elementIndices || !row.elementIndices.length) continue;
    const parent = layers.get(row.path.split('/renderer-v2[')[0] ?? '');
    if (!parent || ambiguous.has(parent)) continue;
    const key = JSON.stringify([parent, id]);
    const paths = targets.get(key) ?? [];
    paths.push(row.path);
    targets.set(key, paths);
  }
  return targets;
}

function resolveMasks(ir: ExtractedStyle): void {
  const targets = symbolTargets(ir);
  for (const row of ir.inventory) {
    const data = row.metadata;
    if (
      row.kind !== 'text-mask' ||
      !data ||
      !on(String(data.maskEnabled)) ||
      !row.elementIndices ||
      !row.elementIndices.length
    )
      continue;
    if (typeof data.maskedSymbolLayers !== 'string' || !data.maskedSymbolLayers) continue;
    const ids = data.maskedSymbolLayers.split(';').map((id) => id.trim());
    const selected: string[] = [];
    let valid = ids.length % 2 === 0;
    for (let j = 0; j < ids.length; j += 2) {
      const paths = targets.get(JSON.stringify([ids[j], ids[j + 1]]));
      if (!paths || !paths.length) valid = false;
      else selected.push(...paths);
    }
    data.targetPaths = [...new Set(selected)];
    row.status = valid ? 'approximated' : 'unresolved';
    row.reason = valid
      ? 'Apply the cutout only to the referenced symbol-layer paths'
      : 'One or more mask targets could not be resolved. Do not cut out other layers.';
  }
}

export function parseQgis(buffer: Buffer, fileName: string): ExtractedStyle {
  const extracted = desktopStyle('qgis', fileName, buffer);
  const xml = readDesktopDocument(buffer, extracted);
  const parsed: unknown = new XMLParser({
    ignoreAttributes: false,
    parseTagValue: false,
    trimValues: false,
    isArray: (tagName) =>
      [
        'maplayer',
        'symbol',
        'layer',
        'rule',
        'category',
        'range',
        'prop',
        'Option',
        'layer-tree-layer',
        'layer-tree-group',
        'item',
        'TextAnnotationItem',
        'value',
        'paletteEntry',
        'renderer-v2',
      ].includes(tagName),
  }).parse(xml, true);
  if (!isNode(parsed)) throw new Error('Invalid QGIS XML');
  const key = ['qgis', 'qlr', 'Layout', 'Composer'].find((tag) => typeof parsed[tag] !== 'undefined');
  if (!key) throw new Error('Expected QGIS project, style, layout or layer definition');
  extractProject(parsed, extracted);
  const root = first(parsed[key]) ?? {};
  const scope = { ir: extracted, path: key, name: 'Unnamed layer', enabled: true };
  if (key === 'qgis' || key === 'qlr') extractLayers(scope, root);
  resolveMasks(extracted);
  return extracted;
}
