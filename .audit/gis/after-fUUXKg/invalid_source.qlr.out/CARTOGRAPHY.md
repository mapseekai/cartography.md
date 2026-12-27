---
version: "0.4.0"
name: "Imported cartographic design"
colors:
  "1-000-fillcolor": "#ffff7f"
  "1-000-outlinecolor": "#000000"
  "1-001-3-000-fillcolor": "#fad155"
  "1-001-3-000-outlinecolor": "#000000"
  "3-001-4-000-fillcolor": "#f2a72e"
  "3-001-4-000-outlinecolor": "#000000"
  "4-001-10-000-fillcolor": "#ad5313"
  "4-001-10-000-outlinecolor": "#000000"
  "10-001-20-000-fillcolor": "#6b0000"
  "10-001-20-000-outlinecolor": "#000000"
widths:
  "1-000-outlinewidth": "0.5pt"
  "1-001-3-000-outlinewidth": "0.5pt"
  "3-001-4-000-outlinewidth": "0.5pt"
  "4-001-10-000-outlinewidth": "0.5pt"
  "10-001-20-000-outlinewidth": "0.5pt"
sizes:
  "1-000-size": "4pt"
  "1-001-3-000-size": "4pt"
  "3-001-4-000-size": "4pt"
  "4-001-10-000-size": "4pt"
  "10-001-20-000-size": "4pt"
opacities:
  "1-000-opacity": 1
  "1-001-3-000-opacity": 1
  "3-001-4-000-opacity": 1
  "4-001-10-000-opacity": 1
  "10-001-20-000-opacity": 1
elements:
  "1-000":
    geometry: "point"
    family: "points"
    fillColor: "{colors.1-000-fillcolor}"
    outlineColor: "{colors.1-000-outlinecolor}"
    outlineWidth: "{widths.1-000-outlinewidth}"
    size: "{sizes.1-000-size}"
    symbol: "circle"
    opacity: "{opacities.1-000-opacity}"
    composition: [{"kind":"marker","fillColor":"#ffff7f","outlineColor":"#000000","symbol":"circle","outlineWidth":"0.5pt","size":"4pt","rotation":0,"join":"bevel","offsetX":"0pt","offsetY":"0pt"}]
  "1-001-3-000":
    geometry: "point"
    family: "points"
    fillColor: "{colors.1-001-3-000-fillcolor}"
    outlineColor: "{colors.1-001-3-000-outlinecolor}"
    outlineWidth: "{widths.1-001-3-000-outlinewidth}"
    size: "{sizes.1-001-3-000-size}"
    symbol: "circle"
    opacity: "{opacities.1-001-3-000-opacity}"
    composition: [{"kind":"marker","fillColor":"#fad155","outlineColor":"#000000","symbol":"circle","outlineWidth":"0.5pt","size":"4pt","rotation":0,"join":"bevel","offsetX":"0pt","offsetY":"0pt"}]
  "3-001-4-000":
    geometry: "point"
    family: "points"
    fillColor: "{colors.3-001-4-000-fillcolor}"
    outlineColor: "{colors.3-001-4-000-outlinecolor}"
    outlineWidth: "{widths.3-001-4-000-outlinewidth}"
    size: "{sizes.3-001-4-000-size}"
    symbol: "circle"
    opacity: "{opacities.3-001-4-000-opacity}"
    composition: [{"kind":"marker","fillColor":"#f2a72e","outlineColor":"#000000","symbol":"circle","outlineWidth":"0.5pt","size":"4pt","rotation":0,"join":"bevel","offsetX":"0pt","offsetY":"0pt"}]
  "4-001-10-000":
    geometry: "point"
    family: "points"
    fillColor: "{colors.4-001-10-000-fillcolor}"
    outlineColor: "{colors.4-001-10-000-outlinecolor}"
    outlineWidth: "{widths.4-001-10-000-outlinewidth}"
    size: "{sizes.4-001-10-000-size}"
    symbol: "circle"
    opacity: "{opacities.4-001-10-000-opacity}"
    composition: [{"kind":"marker","fillColor":"#ad5313","outlineColor":"#000000","symbol":"circle","outlineWidth":"0.5pt","size":"4pt","rotation":0,"join":"bevel","offsetX":"0pt","offsetY":"0pt"}]
  "10-001-20-000":
    geometry: "point"
    family: "points"
    fillColor: "{colors.10-001-20-000-fillcolor}"
    outlineColor: "{colors.10-001-20-000-outlinecolor}"
    outlineWidth: "{widths.10-001-20-000-outlinewidth}"
    size: "{sizes.10-001-20-000-size}"
    symbol: "circle"
    opacity: "{opacities.10-001-20-000-opacity}"
    composition: [{"kind":"marker","fillColor":"#6b0000","outlineColor":"#000000","symbol":"circle","outlineWidth":"0.5pt","size":"4pt","rotation":0,"join":"bevel","offsetX":"0pt","offsetY":"0pt"}]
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

### 1-000

> TODO(agent): 确认用途、使用边界、family/role、状态冲突与尺度不变量。
### 1-001-3-000

> TODO(agent): 确认用途、使用边界、family/role、状态冲突与尺度不变量。
### 3-001-4-000

> TODO(agent): 确认用途、使用边界、family/role、状态冲突与尺度不变量。
### 4-001-10-000

> TODO(agent): 确认用途、使用边界、family/role、状态冲突与尺度不变量。
### 10-001-20-000

> TODO(agent): 确认用途、使用边界、family/role、状态冲突与尺度不变量。
> TODO(agent): 只有明确证据才能填写角色与状态；不按名称、颜色或排列推断。

## Do's and Don'ts

> TODO(agent): 说明最容易破坏视觉身份的错误；语义状态优先于操作反馈和装饰。
