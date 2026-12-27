---
version: "0.4.0"
name: "Imported cartographic design"
colors:
  layout-1-pagecollection-1-layoutitem-1-fillcolor: "#ffffff"
  layout-1-layoutitem-2-color: "#000000"
  layout-1-layoutitem-3-fillcolor: "#ff4b4b"
  layout-1-layoutitem-3-strokecolor: "#000000"
  unnamed-layer-annotation-1-strokecolor: "#987db7"
widths:
  layout-1-layoutitem-3-outlinewidth: "0.3mm"
  unnamed-layer-annotation-1-strokewidth: "0.26mm"
opacities:
  layout-1-pagecollection-1-layoutitem-1-opacity: 1
  layout-1-layoutitem-2-opacity: 1
  layout-1-layoutitem-3-opacity: 1
  unnamed-layer-annotation-1-opacity: 1
typography:
  layout-1-layoutitem-2-typography:
    fontFamily: ["MS Shell Dlg 2"]
    fontSize: "10pt"
elements:
  layout-1-pagecollection-1-layoutitem-1:
    geometry: "polygon"
    fillColor: "{colors.layout-1-pagecollection-1-layoutitem-1-fillcolor}"
    opacity: "{opacities.layout-1-pagecollection-1-layoutitem-1-opacity}"
    composition: [{"kind":"fill","fillColor":"#ffffff","join":"miter","offsetX":"0mm","offsetY":"0mm"}]
  layout-1-layoutitem-2:
    geometry: "label"
    color: "{colors.layout-1-layoutitem-2-color}"
    opacity: "{opacities.layout-1-layoutitem-2-opacity}"
    typography: "{typography.layout-1-layoutitem-2-typography}"
  layout-1-layoutitem-3:
    geometry: "polygon"
    fillColor: "{colors.layout-1-layoutitem-3-fillcolor}"
    strokeColor: "{colors.layout-1-layoutitem-3-strokecolor}"
    outlineWidth: "{widths.layout-1-layoutitem-3-outlinewidth}"
    opacity: "{opacities.layout-1-layoutitem-3-opacity}"
    composition: [{"kind":"fill","fillColor":"#ff4b4b","strokeColor":"#000000","outlineWidth":"0.3mm","join":"miter","offsetX":"0mm","offsetY":"0mm"}]
  unnamed-layer-annotation-1:
    geometry: "line"
    strokeColor: "{colors.unnamed-layer-annotation-1-strokecolor}"
    strokeWidth: "{widths.unnamed-layer-annotation-1-strokewidth}"
    opacity: "{opacities.unnamed-layer-annotation-1-opacity}"
    composition: [{"kind":"stroke","strokeColor":"#987db7","strokeWidth":"0.26mm","join":"bevel","cap":"square","offset":"0mm","trimStart":"0mm","trimEnd":"0mm"}]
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

### layout-1-pagecollection-1-layoutitem-1

> TODO(agent): 确认用途、使用边界、family/role、状态冲突与尺度不变量。
### layout-1-layoutitem-2

> TODO(agent): 确认用途、使用边界、family/role、状态冲突与尺度不变量。
### layout-1-layoutitem-3

> TODO(agent): 确认用途、使用边界、family/role、状态冲突与尺度不变量。
### unnamed-layer-annotation-1

> TODO(agent): 确认用途、使用边界、family/role、状态冲突与尺度不变量。
> TODO(agent): 只有明确证据才能填写角色与状态；不按名称、颜色或排列推断。

## Do's and Don'ts

> TODO(agent): 说明最容易破坏视觉身份的错误；语义状态优先于操作反馈和装饰。
