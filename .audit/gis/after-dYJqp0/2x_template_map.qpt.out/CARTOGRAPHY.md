---
version: "0.4.0"
name: "Imported cartographic design"
colors:
  layout-composermap-1-strokecolor: "#55aa00"
  layout-composermap-1-casingcolor: "#7af500"
  layout-composermap-1-2-fillcolor: "#000000"
  layout-composermap-1-2-outlinecolor: "#000000"
widths:
  layout-composermap-1-strokewidth: "1.36mm"
  layout-composermap-1-casingwidth: "0.09999999999999998mm"
  layout-composermap-1-2-outlinewidth: "0mm"
sizes:
  layout-composermap-1-2-size: "2mm"
opacities:
  layout-composermap-1-opacity: 1
  layout-composermap-1-2-opacity: 1
elements:
  layout-composermap-1:
    geometry: "line"
    strokeColor: "{colors.layout-composermap-1-strokecolor}"
    strokeWidth: "{widths.layout-composermap-1-strokewidth}"
    pattern: "dot stroke"
    casingWidth: "{widths.layout-composermap-1-casingwidth}"
    casingColor: "{colors.layout-composermap-1-casingcolor}"
    opacity: "{opacities.layout-composermap-1-opacity}"
    composition: [{"kind":"stroke","strokeColor":"#7af500","strokeWidth":"1.56mm","join":"round","cap":"round","offset":"0mm"}, {"kind":"stroke","strokeColor":"#55aa00","pattern":"dot stroke","strokeWidth":"1.36mm","join":"round","cap":"round","offset":"0mm"}]
  layout-composermap-1-2:
    geometry: "point"
    fillColor: "{colors.layout-composermap-1-2-fillcolor}"
    outlineColor: "{colors.layout-composermap-1-2-outlinecolor}"
    outlineWidth: "{widths.layout-composermap-1-2-outlinewidth}"
    size: "{sizes.layout-composermap-1-2-size}"
    symbol: "circle"
    opacity: "{opacities.layout-composermap-1-2-opacity}"
    composition: [{"kind":"marker","fillColor":"#000000","outlineColor":"#000000","symbol":"circle","outlineWidth":"0mm","size":"2mm","rotation":0,"join":"bevel","offsetX":"0mm","offsetY":"0mm"}]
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

### layout-composermap-1

> TODO(agent): 确认用途、使用边界、family/role、状态冲突与尺度不变量。
### layout-composermap-1-2

> TODO(agent): 确认用途、使用边界、family/role、状态冲突与尺度不变量。
> TODO(agent): 只有明确证据才能填写角色与状态；不按名称、颜色或排列推断。

## Do's and Don'ts

> TODO(agent): 说明最容易破坏视觉身份的错误；语义状态优先于操作反馈和装饰。
