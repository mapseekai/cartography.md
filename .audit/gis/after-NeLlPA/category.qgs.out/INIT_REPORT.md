# 初始化报告

- 来源：qgis / category.qgs
- 文件：category.qgs

## validation
failed
- 没有可转换的样式，请查看来源清单。

## inventory
原生内容请按路径在原文件中核对。近似、外部保留及未支持项均不代表视觉等价。
- qgis/projectlayers/maplayer[0] · maplayer · preserved · Current map layer style
- qgis/projectlayers/maplayer[0]/renderer-v2[0] · renderer · approximated · Renderer dispatch and native settings retained outside design
- qgis/projectlayers/maplayer[0]/renderer-v2[0]/symbols/symbol[0] · symbol-definition · externalized · Referenced only by disabled items
- qgis/projectlayers/maplayer[0]/renderer-v2[0]/categories/category[0] · category · externalized · Disabled class
- qgis/projectlayers/maplayer[0]/renderer-v2[0]/symbols/symbol[0]/use[0] · symbol · externalized · Inactive or unreferenced symbol
- qgis/projectlayers/maplayer[0]/renderer-v2[0]/symbols/symbol[0]/use[0]/layer[0] · symbol-layer · externalized · Disabled symbol layer

## skipped
- 无

## statistics
- Elements: 0; colors: 0; skipped: 0

## scaleHints
- 无

## notes
- Extracted 0 elements. Unconfirmed roles and states omitted; equal values do not establish shared semantics.

## datasources
- qgis/roads: ogr:l1 (ogr)

## bindings
- qgis/Park [field-ref]: kind IN ["park"] → 未匹配元素

## unresolved
- target tile source url/type: 桌面样式不含瓦片源定义,转换需另行供给
- crs/tiling: 坐标参考与切片方案未定
- glyphs: 字体供给未定
- sprites: 符号精灵图供给未定

## 下一步：Agent 补写清单
- 补写 binding 分诊：Park+kind IN ["park"]
- 补写未决项：target tile source url/type
- 补写未决项：crs/tiling
- 补写未决项：glyphs
- 补写未决项：sprites
