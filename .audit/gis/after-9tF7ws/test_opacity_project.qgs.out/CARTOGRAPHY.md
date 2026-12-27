---
version: "0.4.0"
name: "Imported cartographic design"
colors:
  testlayer-fillcolor: "#66a443"
  testlayer-outlinecolor: "#000000"
  testlayer3-fillcolor: "#e77148"
  testlayer3-outlinecolor: "#232323"
  testlayer2-fillcolor: "#b7484b"
  testlayer2-outlinecolor: "#232323"
  testlayer-2-fillcolor: "#987db7"
  testlayer-2-outlinecolor: "#232323"
  exclude_attribute-fillcolor: "#66a443"
  exclude_attribute-outlinecolor: "#000000"
  fields_alias-fillcolor: "#66a443"
  fields_alias-outlinecolor: "#000000"
widths:
  testlayer-outlinewidth: "0mm"
  testlayer3-outlinewidth: "0mm"
  testlayer2-outlinewidth: "0mm"
  testlayer-2-outlinewidth: "0mm"
  exclude_attribute-outlinewidth: "0mm"
  fields_alias-outlinewidth: "0mm"
sizes:
  testlayer-size: "2mm"
  testlayer3-size: "2mm"
  testlayer2-size: "2mm"
  testlayer-2-size: "2mm"
  exclude_attribute-size: "2mm"
  fields_alias-size: "2mm"
opacities:
  landsat-opacity: 1
  testlayer-opacity: 0.5
  testlayer3-opacity: 0.8
  testlayer2-opacity: 1
  testlayer-2-opacity: 1
  exclude_attribute-opacity: 1
  fields_alias-opacity: 1
elements:
  landsat:
    geometry: "raster"
    pattern: "black to white gradient"
    opacity: "{opacities.landsat-opacity}"
  testlayer:
    geometry: "point"
    fillColor: "{colors.testlayer-fillcolor}"
    outlineColor: "{colors.testlayer-outlinecolor}"
    outlineWidth: "{widths.testlayer-outlinewidth}"
    size: "{sizes.testlayer-size}"
    symbol: "circle"
    opacity: "{opacities.testlayer-opacity}"
    composition: [{"kind":"marker","fillColor":"#66a443","outlineColor":"#000000","symbol":"circle","outlineWidth":"0mm","size":"2mm","rotation":0,"join":"bevel","offsetX":"0mm","offsetY":"0mm"}]
  testlayer3:
    geometry: "point"
    fillColor: "{colors.testlayer3-fillcolor}"
    outlineColor: "{colors.testlayer3-outlinecolor}"
    outlineWidth: "{widths.testlayer3-outlinewidth}"
    size: "{sizes.testlayer3-size}"
    symbol: "circle"
    opacity: "{opacities.testlayer3-opacity}"
    composition: [{"kind":"marker","fillColor":"#e77148","outlineColor":"#232323","symbol":"circle","outlineWidth":"0mm","size":"2mm","rotation":0,"join":"bevel","offsetX":"0mm","offsetY":"0mm"}]
  testlayer2:
    geometry: "point"
    fillColor: "{colors.testlayer2-fillcolor}"
    outlineColor: "{colors.testlayer2-outlinecolor}"
    outlineWidth: "{widths.testlayer2-outlinewidth}"
    size: "{sizes.testlayer2-size}"
    symbol: "circle"
    opacity: "{opacities.testlayer2-opacity}"
    composition: [{"kind":"marker","fillColor":"#b7484b","outlineColor":"#232323","symbol":"circle","outlineWidth":"0mm","size":"2mm","rotation":0,"join":"bevel","offsetX":"0mm","offsetY":"0mm"}]
  testlayer-2:
    geometry: "point"
    fillColor: "{colors.testlayer-2-fillcolor}"
    outlineColor: "{colors.testlayer-2-outlinecolor}"
    outlineWidth: "{widths.testlayer-2-outlinewidth}"
    size: "{sizes.testlayer-2-size}"
    symbol: "circle"
    opacity: "{opacities.testlayer-2-opacity}"
    composition: [{"kind":"marker","fillColor":"#987db7","outlineColor":"#232323","symbol":"circle","outlineWidth":"0mm","size":"2mm","rotation":0,"join":"bevel","offsetX":"0mm","offsetY":"0mm"}]
  exclude_attribute:
    geometry: "point"
    fillColor: "{colors.exclude_attribute-fillcolor}"
    outlineColor: "{colors.exclude_attribute-outlinecolor}"
    outlineWidth: "{widths.exclude_attribute-outlinewidth}"
    size: "{sizes.exclude_attribute-size}"
    symbol: "circle"
    opacity: "{opacities.exclude_attribute-opacity}"
    composition: [{"kind":"marker","fillColor":"#66a443","outlineColor":"#000000","symbol":"circle","outlineWidth":"0mm","size":"2mm","rotation":0,"join":"bevel","offsetX":"0mm","offsetY":"0mm"}]
  fields_alias:
    geometry: "point"
    fillColor: "{colors.fields_alias-fillcolor}"
    outlineColor: "{colors.fields_alias-outlinecolor}"
    outlineWidth: "{widths.fields_alias-outlinewidth}"
    size: "{sizes.fields_alias-size}"
    symbol: "circle"
    opacity: "{opacities.fields_alias-opacity}"
    composition: [{"kind":"marker","fillColor":"#66a443","outlineColor":"#000000","symbol":"circle","outlineWidth":"0mm","size":"2mm","rotation":0,"join":"bevel","offsetX":"0mm","offsetY":"0mm"}]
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

### landsat

> TODO(agent): 确认用途、使用边界、family/role、状态冲突与尺度不变量。
### testlayer

> TODO(agent): 确认用途、使用边界、family/role、状态冲突与尺度不变量。
### testlayer3

> TODO(agent): 确认用途、使用边界、family/role、状态冲突与尺度不变量。
### testlayer2

> TODO(agent): 确认用途、使用边界、family/role、状态冲突与尺度不变量。
### testlayer-2

> TODO(agent): 确认用途、使用边界、family/role、状态冲突与尺度不变量。
### exclude_attribute

> TODO(agent): 确认用途、使用边界、family/role、状态冲突与尺度不变量。
### fields_alias

> TODO(agent): 确认用途、使用边界、family/role、状态冲突与尺度不变量。
> TODO(agent): 只有明确证据才能填写角色与状态；不按名称、颜色或排列推断。

## Do's and Don'ts

> TODO(agent): 说明最容易破坏视觉身份的错误；语义状态优先于操作反馈和装饰。
