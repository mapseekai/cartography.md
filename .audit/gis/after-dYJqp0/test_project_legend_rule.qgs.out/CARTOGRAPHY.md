---
version: "0.4.0"
name: "Imported cartographic design"
colors:
  rule0-fillcolor: "#66a443"
  rule0-outlinecolor: "#000000"
  rule1-fillcolor: "#9f7261"
  rule1-outlinecolor: "#000000"
widths:
  rule0-outlinewidth: "0mm"
  rule1-outlinewidth: "0mm"
sizes:
  rule0-size: "2mm"
  rule1-size: "4mm"
opacities:
  rule0-opacity: 1
  rule1-opacity: 1
elements:
  rule0:
    geometry: "point"
    family: "testlayer èé"
    fillColor: "{colors.rule0-fillcolor}"
    outlineColor: "{colors.rule0-outlinecolor}"
    outlineWidth: "{widths.rule0-outlinewidth}"
    size: "{sizes.rule0-size}"
    symbol: "circle"
    opacity: "{opacities.rule0-opacity}"
    composition: [{"kind":"marker","fillColor":"#66a443","outlineColor":"#000000","symbol":"circle","outlineWidth":"0mm","size":"2mm","rotation":0,"join":"bevel","offsetX":"0mm","offsetY":"0mm"}]
  rule1:
    geometry: "point"
    family: "testlayer èé"
    fillColor: "{colors.rule1-fillcolor}"
    outlineColor: "{colors.rule1-outlinecolor}"
    outlineWidth: "{widths.rule1-outlinewidth}"
    size: "{sizes.rule1-size}"
    symbol: "star"
    opacity: "{opacities.rule1-opacity}"
    composition: [{"kind":"marker","fillColor":"#9f7261","outlineColor":"#000000","symbol":"star","outlineWidth":"0mm","size":"4mm","rotation":0,"join":"bevel","offsetX":"0mm","offsetY":"0mm"}]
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

### rule0

> TODO(agent): 确认用途、使用边界、family/role、状态冲突与尺度不变量。
### rule1

> TODO(agent): 确认用途、使用边界、family/role、状态冲突与尺度不变量。
> TODO(agent): 只有明确证据才能填写角色与状态；不按名称、颜色或排列推断。

## Do's and Don'ts

> TODO(agent): 说明最容易破坏视觉身份的错误；语义状态优先于操作反馈和装饰。
