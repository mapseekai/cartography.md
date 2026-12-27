# 初始化报告

- 来源：qgis / test_project_legend_rule.qgs
- 文件：test_project_legend_rule.qgs

## validation
passed

## inventory
原生内容请按路径在原文件中核对。近似、外部保留及未支持项均不代表视觉等价。
- qgis/mapcanvas[0] · mapcanvas · externalized · 保留工程视图、坐标系和绘制配置
- qgis/layerorder[0] · layerorder · externalized · 保留工程视图、坐标系和绘制配置
- qgis/layer-tree-group[0] · layer-tree-group · externalized · Layer tree and visibility
- qgis/layer-tree-group[0]/layer-tree-layer[0] · layer-tree-layer · externalized · rule0, rule1 · Layer tree and visibility
- qgis/projectlayers/maplayer[0] · maplayer · preserved · rule0, rule1 · Current map layer style
- qgis/projectlayers/maplayer[0]/renderer-v2[0] · renderer · approximated · rule0, rule1 · Renderer dispatch and native settings retained outside design
- qgis/projectlayers/maplayer[0]/renderer-v2[0]/symbols/symbol[0] · symbol-definition · approximated · rule0 · Reference mapped to ordered symbol layers
- qgis/projectlayers/maplayer[0]/renderer-v2[0]/symbols/symbol[1] · symbol-definition · approximated · rule1 · Reference mapped to ordered symbol layers
- qgis/projectlayers/maplayer[0]/renderer-v2[0]/rules/rule[0] · rule · externalized · rule0 · Rule condition, siblings and scales
- qgis/projectlayers/maplayer[0]/renderer-v2[0]/symbols/symbol[0]/use[0] · symbol · approximated · rule0 · Ordered QGIS symbol layers reduced to visual properties
- qgis/projectlayers/maplayer[0]/renderer-v2[0]/symbols/symbol[0]/use[0]/layer[0] · symbol-layer · approximated · rule0 · QGIS SimpleMarker — native placement, joins, effects and drawing order require source review
- qgis/projectlayers/maplayer[0]/renderer-v2[0]/symbols/symbol[0]/use[0]/layer[0]/effect · effect · externalized · Native paint effect
- qgis/projectlayers/maplayer[0]/renderer-v2[0]/rules/rule[1] · rule · externalized · rule1 · Rule condition, siblings and scales
- qgis/projectlayers/maplayer[0]/renderer-v2[0]/symbols/symbol[1]/use[0] · symbol · approximated · rule1 · Ordered QGIS symbol layers reduced to visual properties
- qgis/projectlayers/maplayer[0]/renderer-v2[0]/symbols/symbol[1]/use[0]/layer[0] · symbol-layer · approximated · rule1 · QGIS SimpleMarker — native placement, joins, effects and drawing order require source review
- qgis/projectlayers/maplayer[0]/renderer-v2[0]/effect[0] · effect · externalized · Native renderer options and source templates
- qgis/projectlayers/maplayer[0]/map-layer-style-manager[0] · map-layer-style-manager · externalized · Native layer settings, drawing options or alternate styles
- qgis/projectlayers/maplayer[0]/blendMode[0] · blendMode · externalized · Native layer settings, drawing options or alternate styles
- qgis/projectlayers/maplayer[0]/featureBlendMode[0] · featureBlendMode · externalized · Native layer settings, drawing options or alternate styles
- qgis/projectlayers/maplayer[0]/customproperties[0] · customproperties · externalized · Native layer settings, drawing options or alternate styles
- qgis/projectlayers/maplayer[0]/SingleCategoryDiagramRenderer[0] · SingleCategoryDiagramRenderer · externalized · Native layer settings, drawing options or alternate styles
- qgis/projectlayers/maplayer[0]/DiagramLayerSettings[0] · DiagramLayerSettings · externalized · Native layer settings, drawing options or alternate styles

## skipped
- 无

## statistics
- Elements: 2; colors: 4; skipped: 0

## scaleHints
- 无

## notes
- Shared-value candidate: colors.rule0-outlinecolor and colors.rule1-outlinecolor; confirm design semantics before merging.
- Shared-value candidate: widths.rule0-outlinewidth and widths.rule1-outlinewidth; confirm design semantics before merging.
- Shared-value candidate: opacities.rule0-opacity and opacities.rule1-opacity; confirm design semantics before merging.
- Extracted 2 elements. Unconfirmed roles and states omitted; equal values do not establish shared semantics.

## datasources
- qgis/testlayer èé: ogr:testlayer20150528120452665 (ogr)

## bindings
- qgis/rule0 [filter]: Unconditional rule → rule0
- qgis/rule1 [filter]: Unconditional rule → rule1

## unresolved
- target tile source url/type: 如需使用瓦片，请另行确认目标数据源
- crs/tiling: 核对目标坐标参考与切片方案
- glyphs: 核对目标字体供给
- sprites: 核对目标图标资源

## 下一步：Agent 补写清单
- 核对来源：qgis/projectlayers/maplayer[0]/renderer-v2[0] (approximated)
- 核对来源：qgis/projectlayers/maplayer[0]/renderer-v2[0]/symbols/symbol[0] (approximated)
- 核对来源：qgis/projectlayers/maplayer[0]/renderer-v2[0]/symbols/symbol[1] (approximated)
- 核对来源：qgis/projectlayers/maplayer[0]/renderer-v2[0]/symbols/symbol[0]/use[0] (approximated)
- 核对来源：qgis/projectlayers/maplayer[0]/renderer-v2[0]/symbols/symbol[0]/use[0]/layer[0] (approximated)
- 核对来源：qgis/projectlayers/maplayer[0]/renderer-v2[0]/symbols/symbol[1]/use[0] (approximated)
- 核对来源：qgis/projectlayers/maplayer[0]/renderer-v2[0]/symbols/symbol[1]/use[0]/layer[0] (approximated)
- 补写 binding 分诊：rule0+Unconditional rule
- 补写 binding 分诊：rule1+Unconditional rule
- 补写未决项：target tile source url/type
- 补写未决项：crs/tiling
- 补写未决项：glyphs
- 补写未决项：sprites
