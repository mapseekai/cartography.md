---
version: "0.4.0"
name: "Imported cartographic design"
colors:
  with-digitized-direcction-color: "#000000"
  with-digitized-direcction-strokecolor: "#000000"
  against-digitized-direcction-color: "#000000"
  against-digitized-direcction-strokecolor: "#000000"
  indeterminate-fillcolor: "#cccccc"
  indeterminate-outlinecolor: "#000000"
  indeterminate-strokecolor: "#cccccc"
  all-other-values-strokecolor: "#828282"
  class-1-color: "#000000"
widths:
  with-digitized-direcction-strokewidth: "1pt"
  against-digitized-direcction-strokewidth: "1pt"
  indeterminate-outlinewidth: "0.5pt"
  indeterminate-strokewidth: "2pt"
  all-other-values-strokewidth: "1pt"
  class-1-halowidth: "1pt"
sizes:
  with-digitized-direcction-size: "10pt"
  against-digitized-direcction-size: "10pt"
  indeterminate-size: "6pt"
spacing:
  indeterminate-spacing: "60pt"
typography:
  class-1-typography:
    fontFamily: ["Tahoma"]
    fontSize: "10pt"
elements:
  with-digitized-direcction:
    geometry: "line"
    family: "FlowArrows"
    symbol: "D"
    size: "{sizes.with-digitized-direcction-size}"
    color: "{colors.with-digitized-direcction-color}"
    strokeColor: "{colors.with-digitized-direcction-strokecolor}"
    strokeWidth: "{widths.with-digitized-direcction-strokewidth}"
  against-digitized-direcction:
    geometry: "line"
    family: "FlowArrows"
    symbol: "D"
    size: "{sizes.against-digitized-direcction-size}"
    color: "{colors.against-digitized-direcction-color}"
    strokeColor: "{colors.against-digitized-direcction-strokecolor}"
    strokeWidth: "{widths.against-digitized-direcction-strokewidth}"
  indeterminate:
    geometry: "line"
    family: "FlowArrows"
    symbol: "Group 5"
    size: "{sizes.indeterminate-size}"
    fillColor: "{colors.indeterminate-fillcolor}"
    outlineColor: "{colors.indeterminate-outlinecolor}"
    outlineWidth: "{widths.indeterminate-outlinewidth}"
    spacing: "{spacing.indeterminate-spacing}"
    strokeColor: "{colors.indeterminate-strokecolor}"
    strokeWidth: "{widths.indeterminate-strokewidth}"
  all-other-values:
    geometry: "line"
    family: "FlowArrows"
    strokeColor: "{colors.all-other-values-strokecolor}"
    strokeWidth: "{widths.all-other-values-strokewidth}"
  class-1:
    geometry: "label"
    family: "FlowArrows"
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

### with-digitized-direcction

> TODO(agent): 确认用途、使用边界、family/role、状态冲突与尺度不变量。
### against-digitized-direcction

> TODO(agent): 确认用途、使用边界、family/role、状态冲突与尺度不变量。
### indeterminate

> TODO(agent): 确认用途、使用边界、family/role、状态冲突与尺度不变量。
### all-other-values

> TODO(agent): 确认用途、使用边界、family/role、状态冲突与尺度不变量。
### class-1

> TODO(agent): 确认用途、使用边界、family/role、状态冲突与尺度不变量。
> TODO(agent): 只有明确证据才能填写角色与状态；不按名称、颜色或排列推断。

## Do's and Don'ts

> TODO(agent): 说明最容易破坏视觉身份的错误；语义状态优先于操作反馈和装饰。
