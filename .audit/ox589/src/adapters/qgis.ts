import { XMLParser } from 'fast-xml-parser';
import { desktopStyle, readDesktopDocument } from '../desktop.js';
import type { ExtractedStyle, SourceRecord } from '../ir.js';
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
  const key = ['qgis', 'qlr', 'Layout', 'Composer'].find((tag) => parsed[tag] !== undefined);
  if (!key) throw new Error('Expected QGIS project, style, layout or layer definition');
  extractProject(parsed, extracted);
  const root = first(parsed[key]) ?? {};
  const scope = { ir: extracted, path: key, name: 'Unnamed layer', enabled: true };
  if (key === 'qgis' || key === 'qlr') extractLayers(scope, root);
  return extracted;
}

interface TreeLayer {
  visible: boolean;
  row: SourceRecord;
}

function walkTree(scope: Scope, node: XmlNode, layers: Map<string, TreeLayer[]>) {
  for (const tag of ['layer-tree-group', 'layer-tree-layer']) {
    for (const [index, item] of nodes(node[tag]).entries()) {
      const checked = attr(item, 'checked');
      const visible = scope.enabled && checked !== 'Qt::Unchecked' && !off(checked);
      const target = { ...scope, path: scope.path + '/' + tag + '[' + index + ']', enabled: visible };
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

function extractLayers(scope: Scope, root: XmlNode): void {
  const tree = new Map<string, TreeLayer[]>();
  const found = new Set<string>();
  walkTree(scope, root, tree);
  for (const container of ['projectlayers', 'maplayers', '']) {
    const group = container ? first(root[container]) : root;
    for (const [index, layer] of nodes(group?.maplayer).entries()) {
      const id = text(layer.id) ?? attr(layer, 'id');
      const links = id ? tree.get(id) : undefined;
      if (id) found.add(id);
      const target = {
        ...scope,
        path: [scope.path, container, 'maplayer[' + index + ']'].filter(Boolean).join('/'),
        name: text(layer.layername) ?? attr(layer, 'name') ?? scope.name,
        enabled: true,
        visible: !links || links.some((link) => link.visible),
      };
      const start = scope.ir.elements.length;
      extractMapLayer(target, layer);
      for (const link of links ?? []) {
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
  if (
    root['renderer-v2'] !== undefined ||
    root.pipe !== undefined ||
    root.rasterrenderer !== undefined ||
    root.labeling !== undefined ||
    legacyLabels(root) !== undefined
  ) {
    extractMapLayer({ ...scope, name: 'Standalone style' }, root);
  }
  const main = first(root['main-annotation-layer']);
  if (main) extractAnnotations({ ...scope, path: scope.path + '/main-annotation-layer' }, main);
  const annotations = first(root.Annotations);
  if (annotations) {
    for (const [tag, entries] of Object.entries(annotations)) {
      if (tag.startsWith('@_')) continue;
      for (const [index, item] of nodes(entries).entries()) {
        const target = { ...scope, path: scope.path + '/Annotations/' + tag + '[' + index + ']' };
        record(target, 'annotation', 'externalized', 'Native annotation document, frame and map anchor retained in project');
        const common = first(item.AnnotationItem) ?? item;
        for (const key of ['markerSymbol', 'fillSymbol', 'lineSymbol']) {
          for (const [i, symbol] of nodes(first(common[key])?.symbol).entries()) {
            extractSymbol({ ...target, path: target.path + '/' + key + '/symbol[' + i + ']', enabled: false }, symbol);
          }
        }
      }
    }
  }
}

function extractAnnotations(scope: Scope, node: XmlNode): void {
  const items = nodes(first(node.items)?.item);
  for (const [index, item] of items.entries()) {
    const target = {
      ...scope,
      path: scope.path + '/items/item[' + index + ']',
      name: scope.name + ' annotation ' + (index + 1),
      enabled: scope.enabled && enabled(item),
    };
    const start = scope.ir.elements.length;
    const row = record(target, 'annotation', 'externalized', 'Native annotation placement and content', {
      type: attr(item, 'type'),
      id: attr(item, 'id'),
    });
    for (const [i, symbol] of nodes(item.symbol).entries())
      extractSymbol({ ...target, path: target.path + '/symbol[' + i + ']' }, symbol);
    row.elementIndices = since(scope, start);
    if (row.elementIndices.length) row.status = 'approximated';
  }
}

function legacyLabels(node: XmlNode): XmlNode | undefined {
  const props = new Map<string, string>();
  for (const entry of nodes(first(node.customproperties)?.property)) {
    const key = attr(entry, 'key');
    const value = attr(entry, 'value');
    if (key?.startsWith('labeling/') && value) props.set(key.slice(9), value);
  }
  const active = props.get('enabled');
  if (!active) return;
  const style: XmlNode = {};
  for (const name of ['fieldName', 'isExpression', 'fontFamily', 'fontSize', 'fontItalic', 'bufferDraw', 'bufferSize']) {
    const value = props.get(name);
    if (value) style['@_' + name] = value;
  }
  if (on(props.get('fontSizeInMapUnits'))) style['@_fontSizeUnit'] = 'MapUnit';
  if (on(props.get('bufferSizeInMapUnits'))) style['@_bufferSizeUnit'] = 'MapUnit';
  const transparency = numeric(props.get('textTransp'));
  if (transparency !== undefined) style['@_textOpacity'] = String(1 - transparency / 100);
  for (const key of ['textColor', 'bufferColor']) {
    const rgb = ['R', 'G', 'B'].map(channel => props.get(key + channel));
    if (rgb.every(Boolean)) style['@_' + key] = [...rgb, props.get(key + 'A') ?? '255'].join(',');
  }
  return { '@_type': 'pal', '@_enabled': active, 'text-style': style };
}

function extractMapLayer(scope: Scope, node: XmlNode): void {
  const { ir, name, path } = scope;
  const start = ir.elements.length;
  const provider = text(node.provider);
  if (node.datasource !== undefined || provider) {
    const providerType = provider && /^[a-zA-Z0-9_.-]+$/.test(provider) ? provider : 'unknown';
    ir.datasources.push({
      source: 'qgis',
      layer: name,
      identity: providerType + ':' + (text(node.id) ?? attr(node, 'id') ?? path),
      providerType,
    });
  }
  const alpha = opacity({ ...scope, path: path + '/layerOpacity' }, text(node.layerOpacity));
  const target = { ...scope, enabled: scope.enabled && enabled(node), ...(alpha === undefined ? {} : { opacity: alpha }) };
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
  const renderers = nodes(node['renderer-v2']);
  for (const key of ['renderer-3d', 'renderer3D']) {
    for (const [index, renderer] of nodes(node[key]).entries()) {
      const location = path + '/' + key + '[' + index + ']';
      const mesh = record(
        { ...target, path: location },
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
          { ...target, path: location + '/material[' + i + ']' },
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
      mesh.elementIndices = since(scope, begin);
    }
  }
  const pipe = first(node.pipe);
  const rasterRenderers = nodes(pipe?.rasterrenderer ?? node.rasterrenderer);
  for (const [index, renderer] of renderers.entries())
    extractRenderer({ ...target, path: path + '/renderer-v2[' + index + ']' }, renderer);
  for (const [index, renderer] of rasterRenderers.entries()) {
    raster({ ...target, path: path + (pipe ? '/pipe' : '') + '/rasterrenderer[' + index + ']' }, renderer);
  }
  if (pipe)
    external(
      { ...scope, path: path + '/pipe' },
      pipe,
      ['brightnesscontrast', 'huesaturation', 'rasterresampler', 'rasterresampling', 'resampling', 'rasterprojector'],
      'Raster processing pipeline',
    );
  const labels = nodes(node.labeling);
  const [stub] = labels;
  const legacy = !labels.length || (labels.length === 1 && stub && attr(stub, 'type') === 'simple' &&
    !stub.settings && !stub.rules && !stub['text-style']) ? legacyLabels(node) : undefined;
  for (const [index, labeling] of (legacy ? [legacy] : labels).entries()) {
    extractLabeling(
      {
        ...target,
        path: path + (legacy ? '/customproperties/labeling' : '/labeling[' + index + ']'),
        enabled: target.enabled && !off(attr(node, 'labelsEnabled')) && enabled(labeling) && (!legacy || !stub || enabled(stub)),
      },
      labeling,
    );
  }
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
  overrides(target, first(node.data_defined_properties) ?? {}, row.elementIndices);
  const subset = text(node.subsetString) ?? text(node.subset);
  if (subset) bind(target, 'filter', subset, row.elementIndices, { type: 'subset' });
  if (on(attr(node, 'hasScaleBasedVisibilityFlag'))) {
    const fact =
      'QGIS minScale=' +
      (attr(node, 'minScale') ?? attr(node, 'minimumScale') ?? '?') +
      ', maxScale=' +
      (attr(node, 'maxScale') ?? attr(node, 'maximumScale') ?? '?');
    ir.scaleHints.push({ fact });
    for (const index of row.elementIndices) ir.elements[index]?.scaleHints.push({ fact });
  }
  if (target.enabled && !renderers.length && !rasterRenderers.length && !row.elementIndices.length) {
    row.status =
      attr(node, 'geometry') === 'No geometry' || attr(node, 'geometry') === 'NoGeometry' ? 'externalized' : 'unsupported';
    row.reason = 'Layer has no recognized active renderer: ' + type;
    if (row.status === 'unsupported') ir.skipped.push({ source: 'qgis', layer: name, reason: row.reason, detail: path });
  }
}
