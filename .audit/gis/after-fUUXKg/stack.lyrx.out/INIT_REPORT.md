# 初始化报告

- 来源：lyrx / stack.lyrx
- 文件：stack.lyrx

## validation
passed

## inventory
原生内容请按路径在原文件中核对。近似、外部保留及未支持项均不代表视觉等价。
- layerDefinitions[0] · layer · preserved · roads
- layerDefinitions[0].renderer · renderer · preserved · roads
- layerDefinitions[0].renderer.symbol.symbol · symbol · approximated · roads · Native symbol details and composition retained in source
- layerDefinitions[0].renderer.symbol.symbol.symbolLayers[0] · symbol-layer · approximated · roads · Native geometry, drawing order or additional layer properties require the source symbol
- layerDefinitions[0].renderer.symbol.symbol.symbolLayers[0].effects[0] · effect · preserved · roads
- layerDefinitions[0].renderer.symbol.symbol.symbolLayers[1] · symbol-layer · externalized · roads · Disabled symbol layer
- layerDefinitions[0].labelClasses[0] · label-class · externalized · Native label placement, priority and expression
- layerDefinitions[0].labelClasses[0].symbol · symbol · unsupported · Unsupported CIM symbol: unknown

## skipped
- lyrx/roads label 1: Unsupported CIM symbol: unknown

## statistics
- Elements: 1; colors: 1; skipped: 1

## scaleHints
- layerDefinitions[0].minScale = 10000

## notes
- Extracted 1 elements. Unconfirmed roles and states omitted; equal values do not establish shared semantics.

## datasources
- 无

## bindings
- lyrx/roads label 1 [field-ref]: $feature.name → 未匹配元素
- lyrx/roads [filter]: speed > 20 → roads

## unresolved
- target tile source url/type: 如需使用瓦片，请另行确认目标数据源
- crs/tiling: 核对目标坐标参考与切片方案
- glyphs: 核对目标字体供给
- sprites: 核对目标图标资源

## 下一步：Agent 补写清单
- 核对来源：layerDefinitions[0].renderer.symbol.symbol (approximated)
- 核对来源：layerDefinitions[0].renderer.symbol.symbol.symbolLayers[0] (approximated)
- 核对来源：layerDefinitions[0].labelClasses[0].symbol (unsupported)
- 补写 binding 分诊：roads label 1+$feature.name
- 补写 binding 分诊：roads+speed > 20
- 补写未决项：target tile source url/type
- 补写未决项：crs/tiling
- 补写未决项：glyphs
- 补写未决项：sprites
- 确认跳过项：roads label 1 (Unsupported CIM symbol: unknown)
