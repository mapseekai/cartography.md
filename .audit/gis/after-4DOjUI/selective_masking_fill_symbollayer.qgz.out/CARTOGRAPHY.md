---
version: "0.4.0"
name: "Imported cartographic design"
colors:
  line_pattern_fill-strokecolor: "#000000"
  line_pattern_fill-2-color: "#000000"
  random_generator_fill-color: "#ff0000"
  random_generator_fill-strokecolor: "#000000"
  random_generator_fill-2-color: "#000000"
  centroid_fill-color: "#ff0000"
  centroid_fill-strokecolor: "#000000"
  centroid_fill-2-color: "#000000"
  point_pattern_fill-color: "#ff0000"
  point_pattern_fill-strokecolor: "#000000"
  point_pattern_fill-2-color: "#000000"
widths:
  line_pattern_fill-outlinewidth: "0.46mm"
  random_generator_fill-outlinewidth: "0.46mm"
  centroid_fill-outlinewidth: "0.46mm"
  point_pattern_fill-outlinewidth: "0.46mm"
sizes:
  random_generator_fill-size: "7.6mm"
  centroid_fill-size: "7.6mm"
  point_pattern_fill-size: "2mm"
spacing:
  line_pattern_fill-spacing: "2mm"
opacities:
  line_pattern_fill-opacity: 1
  line_pattern_fill-2-opacity: 1
  random_generator_fill-opacity: 1
  random_generator_fill-2-opacity: 1
  centroid_fill-opacity: 1
  centroid_fill-2-opacity: 1
  point_pattern_fill-opacity: 1
  point_pattern_fill-2-opacity: 1
typography:
  line_pattern_fill-2-typography:
    fontFamily: ["Fira Sans"]
    fontSize: "9pt"
  random_generator_fill-2-typography:
    fontFamily: ["Fira Sans"]
    fontSize: "9pt"
  centroid_fill-2-typography:
    fontFamily: ["Fira Sans"]
    fontSize: "9pt"
  point_pattern_fill-2-typography:
    fontFamily: ["Fira Sans"]
    fontSize: "9pt"
elements:
  line_pattern_fill:
    geometry: "polygon"
    pattern: "line hatch + line hatch"
    spacing: "{spacing.line_pattern_fill-spacing}"
    strokeColor: "{colors.line_pattern_fill-strokecolor}"
    outlineWidth: "{widths.line_pattern_fill-outlinewidth}"
    opacity: "{opacities.line_pattern_fill-opacity}"
    composition: [{"kind":"pattern","strokeColor":"#000000","pattern":"line hatch","strokeWidth":"0.3mm","spacing":"2mm","composition":[{"kind":"stroke","strokeColor":"#000000","strokeWidth":"0.3mm","join":"bevel","cap":"square","offset":"0mm","trimStart":"0mm","trimEnd":"0mm"}],"rotation":45,"offset":"0mm"}, {"kind":"pattern","strokeColor":"#000000","pattern":"line hatch","strokeWidth":"0.3mm","spacing":"2mm","composition":[{"kind":"stroke","strokeColor":"#000000","strokeWidth":"0.3mm","join":"bevel","cap":"square","offset":"0mm","trimStart":"0mm","trimEnd":"0mm"}],"rotation":135,"offset":"0mm"}, {"kind":"fill","strokeColor":"#000000","outlineWidth":"0.46mm","join":"bevel","offsetX":"0mm","offsetY":"0mm"}]
  line_pattern_fill-2:
    geometry: "label"
    color: "{colors.line_pattern_fill-2-color}"
    opacity: "{opacities.line_pattern_fill-2-opacity}"
    typography: "{typography.line_pattern_fill-2-typography}"
  random_generator_fill:
    geometry: "polygon"
    pattern: "random markers"
    size: "{sizes.random_generator_fill-size}"
    color: "{colors.random_generator_fill-color}"
    symbol: "circle"
    strokeColor: "{colors.random_generator_fill-strokecolor}"
    outlineWidth: "{widths.random_generator_fill-outlinewidth}"
    opacity: "{opacities.random_generator_fill-opacity}"
    composition: [{"kind":"pattern","pattern":"random markers","symbol":"circle","size":"7.6mm","composition":[{"kind":"marker","fillColor":"#ff0000","outlineColor":"#232323","symbol":"circle","outlineWidth":"0mm","size":"7.6mm","rotation":0,"join":"bevel","cap":"square","offsetX":"0mm","offsetY":"0mm"}],"count":10}, {"kind":"fill","strokeColor":"#000000","outlineWidth":"0.46mm","join":"bevel","offsetX":"0mm","offsetY":"0mm"}]
  random_generator_fill-2:
    geometry: "label"
    color: "{colors.random_generator_fill-2-color}"
    opacity: "{opacities.random_generator_fill-2-opacity}"
    typography: "{typography.random_generator_fill-2-typography}"
  centroid_fill:
    geometry: "polygon"
    pattern: "centroid marker"
    size: "{sizes.centroid_fill-size}"
    color: "{colors.centroid_fill-color}"
    symbol: "circle"
    strokeColor: "{colors.centroid_fill-strokecolor}"
    outlineWidth: "{widths.centroid_fill-outlinewidth}"
    opacity: "{opacities.centroid_fill-opacity}"
    composition: [{"kind":"pattern","pattern":"centroid marker","symbol":"circle","size":"7.6mm","composition":[{"kind":"marker","fillColor":"#ff0000","outlineColor":"#232323","symbol":"circle","outlineWidth":"0mm","size":"7.6mm","rotation":0,"join":"bevel","cap":"square","offsetX":"0mm","offsetY":"0mm"}],"placement":"centroid","perPart":true}, {"kind":"fill","strokeColor":"#000000","outlineWidth":"0.46mm","join":"bevel","offsetX":"0mm","offsetY":"0mm"}]
  centroid_fill-2:
    geometry: "label"
    color: "{colors.centroid_fill-2-color}"
    opacity: "{opacities.centroid_fill-2-opacity}"
    typography: "{typography.centroid_fill-2-typography}"
  point_pattern_fill:
    geometry: "polygon"
    pattern: "point grid"
    size: "{sizes.point_pattern_fill-size}"
    color: "{colors.point_pattern_fill-color}"
    symbol: "circle"
    strokeColor: "{colors.point_pattern_fill-strokecolor}"
    outlineWidth: "{widths.point_pattern_fill-outlinewidth}"
    opacity: "{opacities.point_pattern_fill-opacity}"
    composition: [{"kind":"pattern","pattern":"point grid","symbol":"circle","size":"2mm","composition":[{"kind":"marker","fillColor":"#ff0000","outlineColor":"#232323","symbol":"circle","outlineWidth":"0mm","size":"2mm","rotation":0,"join":"bevel","cap":"square","offsetX":"0mm","offsetY":"0mm"}],"rotation":135,"spacingX":"3mm","offsetX":"0mm","displacementX":"0mm","jitterX":"0mm","spacingY":"3mm","offsetY":"0mm","displacementY":"0mm","jitterY":"0mm"}, {"kind":"fill","strokeColor":"#000000","outlineWidth":"0.46mm","join":"bevel","offsetX":"0mm","offsetY":"0mm"}]
  point_pattern_fill-2:
    geometry: "label"
    color: "{colors.point_pattern_fill-2-color}"
    opacity: "{opacities.point_pattern_fill-2-opacity}"
    typography: "{typography.point_pattern_fill-2-typography}"
---

## Overview

> TODO(agent): 说明稳定视觉身份、主题和适用边界。

## Colors

> TODO(agent): 说明颜色的稳定语义、禁用组合与冗余视觉通道。

## Typography & Labels

> TODO(agent): 说明标注层级、拥挤时的保留与舍弃顺序。

## Composition & Density

> TODO(agent): 说明主体、上下文、留白与密度取舍。

## Layering & Depth

> TODO(agent): 说明概念视觉层级与遮挡原则。

## Geometry & Symbols

> TODO(agent): 说明符号家族；size 为旋转前主体长边。为非零 offset 定义参照、方向和正负含义，为 spacing 定义间距类型。

## Scale & Generalization

> TODO(agent): 指定基础表达所在阶段、overview / regional / local / detail 的 Token 替换与显隐、可变化属性及不变量。

## Map Elements

### line_pattern_fill

> TODO(agent): 确认用途、使用边界、family/role、状态冲突与尺度不变量。
### line_pattern_fill-2

> TODO(agent): 确认用途、使用边界、family/role、状态冲突与尺度不变量。
### random_generator_fill

> TODO(agent): 确认用途、使用边界、family/role、状态冲突与尺度不变量。
### random_generator_fill-2

> TODO(agent): 确认用途、使用边界、family/role、状态冲突与尺度不变量。
### centroid_fill

> TODO(agent): 确认用途、使用边界、family/role、状态冲突与尺度不变量。
### centroid_fill-2

> TODO(agent): 确认用途、使用边界、family/role、状态冲突与尺度不变量。
### point_pattern_fill

> TODO(agent): 确认用途、使用边界、family/role、状态冲突与尺度不变量。
### point_pattern_fill-2

> TODO(agent): 确认用途、使用边界、family/role、状态冲突与尺度不变量。
> TODO(agent): 只有明确证据才能填写角色与状态；不按名称、颜色或排列推断。

## Do's and Don'ts

> TODO(agent): 说明最容易破坏视觉身份的错误；语义状态优先于操作反馈和装饰。
