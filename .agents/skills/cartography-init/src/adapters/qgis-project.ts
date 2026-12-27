import type { ExtractedStyle } from '#src/ir';
import { extractSymbol, extractText } from './qgis-symbol.js';
import { attr, attrs, first, nodes, off, on, record, since, type Scope, type XmlNode } from './qgis-xml.js';

function composerText(item: XmlNode): XmlNode | undefined {
  const font = first(item.LabelFont);
  const description = attr(font, 'description');
  if (!description) return;
  const [family, points] = description.split(',');
  const ink = first(item.FontColor);
  return {
    '@_fontFamily': family,
    '@_fontSize': points,
    '@_fontSizeUnit': 'Points',
    '@_namedStyle': attr(font, 'style'),
    '@_textColor': ink && ['red', 'green', 'blue'].map((channel) => attr(ink, channel)).join(','),
  };
}

function legacyMeasure(x?: string, y?: string): string | undefined {
  if (x && y) return [x, y, 'mm'].join(',');
}

function layoutDetails(item: XmlNode): Record<string, unknown> & { active: boolean } {
  const meta = Object.assign({}, attrs(first(item.ComposerItem) ?? {}), attrs(item));
  const active = !off(meta.visibility) && !on(meta.excludeFromExports) && !off(meta.visible);
  const extent = first(item.Extent) ?? first(item.extent);
  return {
    type: meta.type,
    position: meta.position ?? legacyMeasure(meta.x, meta.y),
    positionOnPage: meta.positionOnPage ?? legacyMeasure(meta.pagex, meta.pagey),
    extent: extent && attrs(extent),
    mapRotation: meta.mapRotation,
    scale: meta.scale,
    horizontalAlign: meta.halign ?? meta.hAlign,
    verticalAlign: meta.valign ?? meta.vAlign,
    marginX: meta.marginX,
    marginY: meta.marginY,
    frameWidth: meta.outlineWidth ?? meta.frameWidth,
    frameColor: attrs(first(item.FrameColor) ?? {}),
    backgroundColor: attrs(first(item.BackgroundColor) ?? {}),
    size: meta.size ?? legacyMeasure(meta.width, meta.height),
    page: meta.page,
    referencePoint: meta.referencePoint ?? meta.positionMode,
    opacity: meta.opacity,
    frame: meta.frame,
    background: meta.background,
    group: meta.groupUuid,
    rotation: meta.itemRotation,
    z: meta.zValue,
    active,
    blendMode: meta.blendMode,
  };
}

function layoutItem(scope: Scope, item: XmlNode, kind: string): void {
  const details = layoutDetails(item);
  const { active } = details;
  const start = scope.ir.elements.length;
  const textStyle = first(item['text-style']) ?? composerText(item);
  if (textStyle && active) extractText(Object.assign({}, scope, { path: scope.path + '/text-style' }), textStyle, item);
  if (active) {
    for (const [i, symbol] of nodes(item.symbol).entries()) {
      extractSymbol(Object.assign({}, scope, { path: scope.path + '/symbol[' + i + ']' }), symbol);
    }
  }
  for (const [i, grid] of nodes(item.ComposerMapGrid).entries()) {
    const path = scope.path + '/ComposerMapGrid[' + i + ']';
    const visible = active && !off(attr(grid, 'show'));
    const begin = scope.ir.elements.length;
    for (const key of ['lineStyle', 'markerStyle']) {
      for (const [j, symbol] of nodes((first(grid[key]) ?? {}).symbol).entries()) {
        extractSymbol(
          Object.assign({}, scope, { enabled: visible, path: path + '/' + key + '/symbol[' + j + ']' }),
          symbol,
        );
      }
    }
    record(
      Object.assign({}, scope, { path }),
      'grid',
      'externalized',
      '地图格网参数和注记保留在原布局中',
      attrs(grid),
    ).elementIndices = since(scope, begin);
  }
  const indices = since(scope, start);
  const row = record(
    scope,
    kind,
    indices.length ? 'approximated' : 'externalized',
    '页面坐标、分组、文字内容与绘制顺序保留在原生布局中',
    details,
  );
  row.elementIndices = indices;
}

function layout(scope: Scope, node: XmlNode): void {
  const start = scope.ir.elements.length;
  for (const [tag, value] of Object.entries(node)) {
    if (tag !== 'LayoutItem' && !tag.startsWith('Composer') && tag !== 'PageCollection') continue;
    for (const [i, item] of nodes(value).entries()) {
      const path = scope.path + '/' + tag + '[' + i + ']';
      const child = Object.assign({}, scope, { path, name: scope.name + ' ' + tag + ' ' + (i + 1) });
      if (tag === 'PageCollection') layout(child, item);
      else layoutItem(child, item, tag);
    }
  }
  record(scope, 'layout', 'externalized', '布局、图例和纸张设置保留在原工程').elementIndices = since(scope, start);
}

export function extractProject(parsed: XmlNode, ir: ExtractedStyle): void {
  const project = first(parsed.qgis);
  const layouts = nodes((first(project && project.Layouts) ?? {}).Layout);
  const scope = { ir, path: 'qgis', name: 'layout', enabled: true };
  for (const [i, item] of layouts.entries()) {
    layout(Object.assign({}, scope, { path: 'qgis/Layouts/Layout[' + i + ']', name: 'layout ' + (i + 1) }), item);
  }
  for (const [path, item] of [
    ['Layout', first(parsed.Layout)],
    ['Composer/Composition', first((first(parsed.Composer) ?? {}).Composition)],
  ] as const) {
    if (item) layout(Object.assign({}, scope, { path }), item);
  }
  if (!project) return;
  const themes = nodes((first(project['visibility-presets']) ?? {})['visibility-preset']);
  for (const [i, theme] of themes.entries()) {
    const path = 'qgis/visibility-presets/visibility-preset[' + i + ']';
    record(Object.assign({}, scope, { path }), 'map-theme', 'externalized', '主题中的图层显隐和样式选择保留在原工程', {
      name: attr(theme, 'name'),
      layers: nodes(theme.layer).map((layer) => attrs(layer)),
    });
  }
  for (const key of [
    'mapcanvas',
    'ProjectViewSettings',
    'projectCrs',
    'projectScales',
    'layerorder',
    'mapViewDocks3D',
    'ElevationProperties',
    'relations',
    'transformContext',
  ]) {
    for (const [i, item] of nodes(project[key]).entries()) {
      const path = 'qgis/' + key + '[' + i + ']';
      record(Object.assign({}, scope, { path }), key, 'externalized', '保留工程视图、坐标系和绘制配置', {
        properties: Object.keys(item),
        scale: attr(item, 'scale'),
      });
    }
  }
}
