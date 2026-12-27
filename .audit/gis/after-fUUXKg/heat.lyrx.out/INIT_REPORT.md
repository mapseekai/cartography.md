# 初始化报告

- 来源：lyrx / heat.lyrx
- 文件：heat.lyrx

## validation
failed
- 没有可转换的样式，请查看来源清单。

## inventory
原生内容请按路径在原文件中核对。近似、外部保留及未支持项均不代表视觉等价。
- layerDefinitions[0] · layer · preserved
- layerDefinitions[0].renderer · renderer · unsupported · Unsupported or empty CIM renderer: CIMHeatMapRenderer

## skipped
- lyrx/roads: Unsupported or empty CIM renderer: CIMHeatMapRenderer

## statistics
- Elements: 0; colors: 0; skipped: 1

## scaleHints
- 无

## notes
- Extracted 0 elements. Unconfirmed roles and states omitted; equal values do not establish shared semantics.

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
- 核对来源：layerDefinitions[0].renderer (unsupported)
- 补写未决项：target tile source url/type
- 补写未决项：crs/tiling
- 补写未决项：glyphs
- 补写未决项：sprites
- 确认跳过项：roads (Unsupported or empty CIM renderer: CIMHeatMapRenderer)
