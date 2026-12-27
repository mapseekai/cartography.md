---
version: "0.4.0"
name: "Imported cartographic design"
colors:
  layer0-fillcolor: "#66a443"
  layer0-strokecolor: "#000000"
  layer1-fillcolor: "#66a443"
  layer1-strokecolor: "#000000"
  layer2-fillcolor: "#66a443"
  layer2-strokecolor: "#000000"
  layer3-fillcolor: "#66a443"
  layer3-strokecolor: "#000000"
  layer4-fillcolor: "#66a443"
  layer4-strokecolor: "#000000"
sizes:
  layer0-size: "2mm"
  layer1-size: "2mm"
  layer2-size: "2mm"
  layer3-size: "2mm"
  layer4-size: "2mm"
elements:
  layer0:
    geometry: "point"
    fillColor: "{colors.layer0-fillcolor}"
    strokeColor: "{colors.layer0-strokecolor}"
    size: "{sizes.layer0-size}"
  layer1:
    geometry: "point"
    fillColor: "{colors.layer1-fillcolor}"
    strokeColor: "{colors.layer1-strokecolor}"
    size: "{sizes.layer1-size}"
  layer2:
    geometry: "point"
    fillColor: "{colors.layer2-fillcolor}"
    strokeColor: "{colors.layer2-strokecolor}"
    size: "{sizes.layer2-size}"
  layer3:
    geometry: "point"
    fillColor: "{colors.layer3-fillcolor}"
    strokeColor: "{colors.layer3-strokecolor}"
    size: "{sizes.layer3-size}"
  layer4:
    geometry: "point"
    fillColor: "{colors.layer4-fillcolor}"
    strokeColor: "{colors.layer4-strokecolor}"
    size: "{sizes.layer4-size}"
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

### layer0

> TODO(agent): 确认用途、使用边界、family/role、状态冲突与尺度不变量。
### layer1

> TODO(agent): 确认用途、使用边界、family/role、状态冲突与尺度不变量。
### layer2

> TODO(agent): 确认用途、使用边界、family/role、状态冲突与尺度不变量。
### layer3

> TODO(agent): 确认用途、使用边界、family/role、状态冲突与尺度不变量。
### layer4

> TODO(agent): 确认用途、使用边界、family/role、状态冲突与尺度不变量。
> TODO(agent): 只有明确证据才能填写角色与状态；不按名称、颜色或排列推断。

## Do's and Don'ts

> TODO(agent): 说明最容易破坏视觉身份的错误；语义状态优先于操作反馈和装饰。
