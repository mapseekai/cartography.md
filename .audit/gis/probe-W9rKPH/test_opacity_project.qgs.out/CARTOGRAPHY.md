---
version: "0.4.0"
name: "Imported cartographic design"
colors:
  testlayer-fillcolor: "#66a443"
  testlayer-strokecolor: "#000000"
  testlayer3-fillcolor: "#e77148"
  testlayer3-strokecolor: "#232323"
  testlayer2-fillcolor: "#b7484b"
  testlayer2-strokecolor: "#232323"
  testlayer-2-fillcolor: "#987db7"
  testlayer-2-strokecolor: "#232323"
  exclude_attribute-fillcolor: "#66a443"
  exclude_attribute-strokecolor: "#000000"
  fields_alias-fillcolor: "#66a443"
  fields_alias-strokecolor: "#000000"
sizes:
  testlayer-size: "2mm"
  testlayer3-size: "2mm"
  testlayer2-size: "2mm"
  testlayer-2-size: "2mm"
  exclude_attribute-size: "2mm"
  fields_alias-size: "2mm"
elements:
  testlayer:
    geometry: "point"
    fillColor: "{colors.testlayer-fillcolor}"
    strokeColor: "{colors.testlayer-strokecolor}"
    size: "{sizes.testlayer-size}"
  testlayer3:
    geometry: "point"
    fillColor: "{colors.testlayer3-fillcolor}"
    strokeColor: "{colors.testlayer3-strokecolor}"
    size: "{sizes.testlayer3-size}"
  testlayer2:
    geometry: "point"
    fillColor: "{colors.testlayer2-fillcolor}"
    strokeColor: "{colors.testlayer2-strokecolor}"
    size: "{sizes.testlayer2-size}"
  testlayer-2:
    geometry: "point"
    fillColor: "{colors.testlayer-2-fillcolor}"
    strokeColor: "{colors.testlayer-2-strokecolor}"
    size: "{sizes.testlayer-2-size}"
  exclude_attribute:
    geometry: "point"
    fillColor: "{colors.exclude_attribute-fillcolor}"
    strokeColor: "{colors.exclude_attribute-strokecolor}"
    size: "{sizes.exclude_attribute-size}"
  fields_alias:
    geometry: "point"
    fillColor: "{colors.fields_alias-fillcolor}"
    strokeColor: "{colors.fields_alias-strokecolor}"
    size: "{sizes.fields_alias-size}"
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
