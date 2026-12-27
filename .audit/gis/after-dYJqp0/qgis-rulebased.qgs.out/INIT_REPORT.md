# 初始化报告

- 来源：qgis / qgis-rulebased.qgs
- 文件：qgis-rulebased.qgs

## validation
passed

## inventory
原生内容请按路径在原文件中核对。近似、外部保留及未支持项均不代表视觉等价。
- qgis/projectlayers/maplayer[0] · maplayer · preserved · element-1, element-2 · Current map layer style
- qgis/projectlayers/maplayer[0]/renderer-v2[0] · renderer · approximated · element-1, element-2 · Renderer dispatch and native settings retained outside design
- qgis/projectlayers/maplayer[0]/renderer-v2[0]/symbols/symbol[0] · symbol-definition · approximated · element-1 · Reference mapped to ordered symbol layers
- qgis/projectlayers/maplayer[0]/renderer-v2[0]/symbols/symbol[1] · symbol-definition · preserved · element-2 · Reference mapped to ordered symbol layers
- qgis/projectlayers/maplayer[0]/renderer-v2[0]/rules/rule[0] · rule · externalized · element-1 · Rule condition, siblings and scales
- qgis/projectlayers/maplayer[0]/renderer-v2[0]/symbols/symbol[0]/use[0] · symbol · approximated · element-1 · Ordered QGIS symbol layers reduced to visual properties
- qgis/projectlayers/maplayer[0]/renderer-v2[0]/symbols/symbol[0]/use[0]/layer[0] · symbol-layer · preserved · element-1 · Solid stroke color and width
- qgis/projectlayers/maplayer[0]/renderer-v2[0]/symbols/symbol[0]/use[0]/layer[0]/Option[1] · override · externalized · element-1 · Data-defined property
- qgis/projectlayers/maplayer[0]/renderer-v2[0]/rules/rule[1] · rule · externalized · element-2 · Rule condition, siblings and scales
- qgis/projectlayers/maplayer[0]/renderer-v2[0]/symbols/symbol[1]/use[0] · symbol · preserved · element-2 · Single active visual layer
- qgis/projectlayers/maplayer[0]/renderer-v2[0]/symbols/symbol[1]/use[0]/layer[0] · symbol-layer · preserved · element-2 · Solid stroke color and width

## skipped
- 无

## statistics
- Elements: 2; colors: 2; skipped: 0

## scaleHints
- 无

## notes
- Extracted 2 elements. Unconfirmed roles and states omitted; equal values do not establish shared semantics.

## datasources
- qgis/roads: ogr:l1 (ogr)

## bindings
- qgis/主干道 [field-override]: "lanes" * 0.8 → element-1
- qgis/主干道 [filter]: "highway" = 'primary' → element-1
- qgis/居住区道路 [filter]: "highway" = 'residential' → element-2

## unresolved
- target tile source url/type: 如需使用瓦片，请另行确认目标数据源
- crs/tiling: 核对目标坐标参考与切片方案
- glyphs: 核对目标字体供给
- sprites: 核对目标图标资源

## 下一步：Agent 补写清单
- 核对来源：qgis/projectlayers/maplayer[0]/renderer-v2[0] (approximated)
- 核对来源：qgis/projectlayers/maplayer[0]/renderer-v2[0]/symbols/symbol[0] (approximated)
- 核对来源：qgis/projectlayers/maplayer[0]/renderer-v2[0]/symbols/symbol[0]/use[0] (approximated)
- 补写 binding 分诊：主干道+"lanes" * 0.8
- 补写 binding 分诊：主干道+"highway" = 'primary'
- 补写 binding 分诊：居住区道路+"highway" = 'residential'
- 补写未决项：target tile source url/type
- 补写未决项：crs/tiling
- 补写未决项：glyphs
- 补写未决项：sprites
