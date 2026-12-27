---
version: "0.4.0"
name: "Imported cartographic design"
colors:
  against-digitized-direcction-color: "#e60000"
  with-digitized-direcction-color: "#4ce600"
  indeterminate-fillcolor: "#cccccc"
  indeterminate-outlinecolor: "#000000"
  bi-directional-fillcolor: "#000000"
  bi-directional-outlinecolor: "#ffffff"
  all-other-values-strokecolor: "#828282"
  class-1-color: "#000000"
widths:
  indeterminate-outlinewidth: "0.5pt"
  bi-directional-outlinewidth: "0.5pt"
  all-other-values-strokewidth: "1pt"
  class-1-halowidth: "1pt"
sizes:
  against-digitized-direcction-size: "12pt"
  with-digitized-direcction-size: "12pt"
  indeterminate-size: "6pt"
  bi-directional-size: "6pt"
spacing:
  against-digitized-direcction-spacing: "60pt"
  with-digitized-direcction-spacing: "60pt"
  indeterminate-spacing: "60pt"
  bi-directional-spacing: "60pt"
typography:
  class-1-typography:
    fontFamily: ["Tahoma"]
    fontSize: "10pt"
elements:
  against-digitized-direcction:
    geometry: "line"
    family: "FlowLines"
    symbol: "Ä"
    size: "{sizes.against-digitized-direcction-size}"
    color: "{colors.against-digitized-direcction-color}"
    spacing: "{spacing.against-digitized-direcction-spacing}"
  with-digitized-direcction:
    geometry: "line"
    family: "FlowLines"
    symbol: "D"
    size: "{sizes.with-digitized-direcction-size}"
    color: "{colors.with-digitized-direcction-color}"
    spacing: "{spacing.with-digitized-direcction-spacing}"
  indeterminate:
    geometry: "line"
    family: "FlowLines"
    symbol: "New_66f8f494-d575-4745-bff1-67527be3e79f"
    size: "{sizes.indeterminate-size}"
    fillColor: "{colors.indeterminate-fillcolor}"
    outlineColor: "{colors.indeterminate-outlinecolor}"
    outlineWidth: "{widths.indeterminate-outlinewidth}"
    spacing: "{spacing.indeterminate-spacing}"
  bi-directional:
    geometry: "line"
    family: "FlowLines"
    symbol: "New_d5985d96-334b-416d-958d-1500d0867f1c"
    size: "{sizes.bi-directional-size}"
    fillColor: "{colors.bi-directional-fillcolor}"
    outlineColor: "{colors.bi-directional-outlinecolor}"
    outlineWidth: "{widths.bi-directional-outlinewidth}"
    spacing: "{spacing.bi-directional-spacing}"
  all-other-values:
    geometry: "line"
    family: "FlowLines"
    strokeColor: "{colors.all-other-values-strokecolor}"
    strokeWidth: "{widths.all-other-values-strokewidth}"
  class-1:
    geometry: "label"
    family: "FlowLines"
    color: "{colors.class-1-color}"
    haloWidth: "{widths.class-1-halowidth}"
    typography: "{typography.class-1-typography}"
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

### against-digitized-direcction

> TODO(agent): 确认用途、使用边界、family/role、状态冲突与尺度不变量。
### with-digitized-direcction

> TODO(agent): 确认用途、使用边界、family/role、状态冲突与尺度不变量。
### indeterminate

> TODO(agent): 确认用途、使用边界、family/role、状态冲突与尺度不变量。
### bi-directional

> TODO(agent): 确认用途、使用边界、family/role、状态冲突与尺度不变量。
### all-other-values

> TODO(agent): 确认用途、使用边界、family/role、状态冲突与尺度不变量。
### class-1

> TODO(agent): 确认用途、使用边界、family/role、状态冲突与尺度不变量。
> TODO(agent): 只有明确证据才能填写角色与状态；不按名称、颜色或排列推断。

## Do's and Don'ts

> TODO(agent): 说明最容易破坏视觉身份的错误；语义状态优先于操作反馈和装饰。
