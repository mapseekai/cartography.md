# 初始化报告

- 来源：qgis / qgis-rulebased.qgs
- 文件：qgis-rulebased.qgs

## skipped
- 无

## statistics
- Elements: 2; colors: 2; skipped: 0

## scaleHints
- 无

## notes
- Extracted 2 elements. Unconfirmed roles and states omitted; equal values do not establish shared semantics.

## datasources
- qgis/roads: ogr:/data/roads.shp (ogr)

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
