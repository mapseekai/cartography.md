# 初始化报告

- 来源：lyrx / Fire_Stations.lyrx
- 文件：Fire_Stations.lyrx

## validation
passed

## inventory
原生内容请按路径在原文件中核对。近似、外部保留及未支持项均不代表视觉等价。
- layerDefinitions[0] · layer · preserved · fire_stations, class-1
- layerDefinitions[0].renderer · renderer · preserved · fire_stations
- layerDefinitions[0].renderer.symbol.symbol · symbol · approximated · fire_stations · Native symbol details and composition retained in source
- layerDefinitions[0].renderer.symbol.symbol.symbolLayers[0] · symbol-layer · approximated · fire_stations · Native geometry, drawing order or additional layer properties require the source symbol
- layerDefinitions[0].renderer.symbol.symbol.symbolLayers[0].markerGraphics[0].geometry · marker-geometry · externalized · fire_stations · Disabled or unsupported marker geometry
- layerDefinitions[0].renderer.symbol.symbol.symbolLayers[0].markerGraphics[0].symbol · symbol · approximated · fire_stations · Native sub-symbol is retained in its parent coordinate space
- layerDefinitions[0].renderer.symbol.symbol.symbolLayers[0].markerGraphics[0].symbol.symbolLayers[0] · symbol-layer · approximated · fire_stations · Native geometry, drawing order or additional layer properties require the source symbol
- layerDefinitions[0].renderer.symbol.symbol.symbolLayers[0].markerGraphics[0].symbol.symbolLayers[1] · symbol-layer · preserved · fire_stations
- layerDefinitions[0].labelClasses[0] · label-class · externalized · class-1 · Native label placement, priority and expression
- layerDefinitions[0].labelClasses[0].textSymbol.symbol · symbol · approximated · class-1 · Native symbol details and composition retained in source
- layerDefinitions[0].labelClasses[0].textSymbol.symbol.symbol · symbol · approximated · class-1 · Native sub-symbol is retained in its parent coordinate space
- layerDefinitions[0].labelClasses[0].textSymbol.symbol.symbol.symbolLayers[0] · symbol-layer · preserved · class-1
- layerDefinitions[0].labelClasses[0].textSymbol.symbol.billboardMode3D · billboardMode3D · externalized · class-1 · Native CIM billboardMode3D
- layerDefinitions[0].labelClasses[0].maplexLabelPlacementProperties · maplexLabelPlacementProperties · externalized · class-1 · Native CIM maplexLabelPlacementProperties
- layerDefinitions[0].labelClasses[0].standardLabelPlacementProperties · standardLabelPlacementProperties · externalized · class-1 · Native CIM standardLabelPlacementProperties
- layerDefinitions[0].labelClasses[0].priority · priority · externalized · class-1 · Native CIM priority
- layerDefinitions[0].layerElevation · layerElevation · externalized · fire_stations, class-1 · Native CIM layerElevation
- layerDefinitions[0].visibility · visibility · externalized · fire_stations, class-1 · Native CIM visibility
- layers · document-property · externalized · Native document references and order

## skipped
- 无

## statistics
- Elements: 2; colors: 3; skipped: 0

## scaleHints
- 无

## notes
- Shared-value candidate: colors.fire_stations-outlinecolor and colors.class-1-color; confirm design semantics before merging.
- Extracted 2 elements. Unconfirmed roles and states omitted; equal values do not establish shared semantics.

## datasources
- lyrx/Fire_Stations: layerDefinitions[0].featureTable.dataConnection (CIMStandardDataConnection)

## bindings
- lyrx/Class 1 [field-ref]: $feature.STATION → class-1

## unresolved
- target tile source url/type: 如需使用瓦片，请另行确认目标数据源
- crs/tiling: 核对目标坐标参考与切片方案
- glyphs: 核对目标字体供给
- sprites: 核对目标图标资源

## 下一步：Agent 补写清单
- 核对来源：layerDefinitions[0].renderer.symbol.symbol (approximated)
- 核对来源：layerDefinitions[0].renderer.symbol.symbol.symbolLayers[0] (approximated)
- 核对来源：layerDefinitions[0].renderer.symbol.symbol.symbolLayers[0].markerGraphics[0].symbol (approximated)
- 核对来源：layerDefinitions[0].renderer.symbol.symbol.symbolLayers[0].markerGraphics[0].symbol.symbolLayers[0] (approximated)
- 核对来源：layerDefinitions[0].labelClasses[0].textSymbol.symbol (approximated)
- 核对来源：layerDefinitions[0].labelClasses[0].textSymbol.symbol.symbol (approximated)
- 补写 binding 分诊：Class 1+$feature.STATION
- 补写未决项：target tile source url/type
- 补写未决项：crs/tiling
- 补写未决项：glyphs
- 补写未决项：sprites
