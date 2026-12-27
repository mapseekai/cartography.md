---
version: "0.4.0"
name: "Imported cartographic design"
colors:
  element-1-strokecolor: "#dd8844"
  element-2-strokecolor: "#999999"
widths:
  element-1-strokewidth: "0.5mm"
  element-2-strokewidth: "0.2mm"
elements:
  element-1:
    geometry: "line"
    family: "roads"
    strokeColor: "{colors.element-1-strokecolor}"
    strokeWidth: "{widths.element-1-strokewidth}"
    composition: [{"kind":"stroke","strokeColor":"#dd8844","strokeWidth":"0.5mm"}]
  element-2:
    geometry: "line"
    family: "roads"
    strokeColor: "{colors.element-2-strokecolor}"
    strokeWidth: "{widths.element-2-strokewidth}"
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

### element-1

> TODO(agent): 确认用途、使用边界、family/role、状态冲突与尺度不变量。
### element-2

> TODO(agent): 确认用途、使用边界、family/role、状态冲突与尺度不变量。
> TODO(agent): 只有明确证据才能填写角色与状态；不按名称、颜色或排列推断。

## Do's and Don'ts

> TODO(agent): 说明最容易破坏视觉身份的错误；语义状态优先于操作反馈和装饰。
