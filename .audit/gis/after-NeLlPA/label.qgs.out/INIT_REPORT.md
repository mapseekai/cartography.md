# 初始化报告

- 来源：qgis / label.qgs
- 文件：label.qgs

## validation
passed

## inventory
原生内容请按路径在原文件中核对。近似、外部保留及未支持项均不代表视觉等价。
- qgis/projectlayers/maplayer[0] · maplayer · preserved · roads, roads-2 · Current map layer style
- qgis/projectlayers/maplayer[0]/renderer-v2[0] · renderer · approximated · roads · Renderer dispatch and native settings retained outside design
- qgis/projectlayers/maplayer[0]/renderer-v2[0]/symbols/symbol[0] · symbol-definition · approximated · roads · Reference mapped to ordered symbol layers
- qgis/projectlayers/maplayer[0]/renderer-v2[0]/symbols/symbol[0]/use[0] · symbol · approximated · roads · Ordered QGIS symbol layers reduced to visual properties
- qgis/projectlayers/maplayer[0]/renderer-v2[0]/symbols/symbol[0]/use[0]/layer[0] · symbol-layer · approximated · roads · QGIS SimpleLine — native placement, joins, effects and drawing order require source review
- qgis/projectlayers/maplayer[0]/labeling[0] · labeling · approximated · roads-2 · Label rules, native placement and collision behavior need review
- qgis/projectlayers/maplayer[0]/labeling[0]/settings[0]/text-style[0] · text-style · approximated · roads-2 · Native text shaping and placement require review
- qgis/projectlayers/maplayer[0]/labeling[0]/settings[0]/text-style[0]/text-buffer · text-buffer · approximated · roads-2 · Buffer units and enabled state tracked independently from font size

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
- qgis/roads [field-ref]: name → roads-2

## unresolved
- target tile source url/type: 桌面样式不含瓦片源定义,转换需另行供给
- crs/tiling: 坐标参考与切片方案未定
- glyphs: 字体供给未定
- sprites: 符号精灵图供给未定

## 下一步：Agent 补写清单
- 补写 binding 分诊：roads+name
- 补写未决项：target tile source url/type
- 补写未决项：crs/tiling
- 补写未决项：glyphs
- 补写未决项：sprites
