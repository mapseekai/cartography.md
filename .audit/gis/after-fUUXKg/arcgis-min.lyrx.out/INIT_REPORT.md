# 初始化报告

- 来源：lyrx / arcgis-min.lyrx
- 文件：arcgis-min.lyrx

## validation
passed

## inventory
原生内容请按路径在原文件中核对。近似、外部保留及未支持项均不代表视觉等价。
- layerDefinitions[0] · layer · preserved · roads
- layerDefinitions[0].renderer · renderer · preserved · roads
- layerDefinitions[0].renderer.symbol.symbol · symbol · approximated · roads · Native symbol details and composition retained in source
- layerDefinitions[0].renderer.symbol.symbol.symbolLayers[0] · symbol-layer · approximated · roads · Native geometry, drawing order or additional layer properties require the source symbol
- layerDefinitions[1] · layer · preserved · water
- layerDefinitions[1].renderer · renderer · preserved · water
- layerDefinitions[1].renderer.symbol.symbol · symbol · preserved · water
- layerDefinitions[1].renderer.symbol.symbol.symbolLayers[0] · symbol-layer · preserved · water

## skipped
- 无

## statistics
- Elements: 2; colors: 2; skipped: 0

## scaleHints
- 无

## notes
- Extracted 2 elements. Unconfirmed roles and states omitted; equal values do not establish shared semantics.

## datasources
- 无

## bindings
- 无

## unresolved
- target tile source url/type: 如需使用瓦片，请另行确认目标数据源
- crs/tiling: 核对目标坐标参考与切片方案
- glyphs: 核对目标字体供给
- sprites: 核对目标图标资源

## 下一步：Agent 补写清单
- 核对来源：layerDefinitions[0].renderer.symbol.symbol (approximated)
- 核对来源：layerDefinitions[0].renderer.symbol.symbol.symbolLayers[0] (approximated)
- 补写未决项：target tile source url/type
- 补写未决项：crs/tiling
- 补写未决项：glyphs
- 补写未决项：sprites
