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
- qgis/projectlayers/maplayer[0]/renderer-v2[0]/symbols/symbol[1] · symbol-definition · approximated · element-2 · Reference mapped to ordered symbol layers
- qgis/projectlayers/maplayer[0]/renderer-v2[0]/rules/rule[0] · rule · externalized · element-1 · Rule condition, siblings and scales
- qgis/projectlayers/maplayer[0]/renderer-v2[0]/symbols/symbol[0]/use[0] · symbol · approximated · element-1 · Ordered QGIS symbol layers reduced to visual properties
- qgis/projectlayers/maplayer[0]/renderer-v2[0]/symbols/symbol[0]/use[0]/layer[0] · symbol-layer · approximated · element-1 · QGIS SimpleLine — native placement, joins, effects and drawing order require source review
- qgis/projectlayers/maplayer[0]/renderer-v2[0]/symbols/symbol[0]/use[0]/layer[0]/Option[1] · override · externalized · element-1 · Data-defined property
- qgis/projectlayers/maplayer[0]/renderer-v2[0]/rules/rule[1] · rule · externalized · element-2 · Rule condition, siblings and scales
- qgis/projectlayers/maplayer[0]/renderer-v2[0]/symbols/symbol[1]/use[0] · symbol · approximated · element-2 · Ordered QGIS symbol layers reduced to visual properties
- qgis/projectlayers/maplayer[0]/renderer-v2[0]/symbols/symbol[1]/use[0]/layer[0] · symbol-layer · approximated · element-2 · QGIS SimpleLine — native placement, joins, effects and drawing order require source review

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
- target tile source url/type: 桌面样式不含瓦片源定义,转换需另行供给
- crs/tiling: 坐标参考与切片方案未定
- glyphs: 字体供给未定
- sprites: 符号精灵图供给未定

## 下一步：Agent 补写清单
- 补写 binding 分诊：主干道+"lanes" * 0.8
- 补写 binding 分诊：主干道+"highway" = 'primary'
- 补写 binding 分诊：居住区道路+"highway" = 'residential'
- 补写未决项：target tile source url/type
- 补写未决项：crs/tiling
- 补写未决项：glyphs
- 补写未决项：sprites
