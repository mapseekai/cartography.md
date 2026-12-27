# ArcGIS 与 QGIS 导入验收

2026-12-27 · 以 5d62df3 为修复前基线 · 目标格式 0.4.0

原有 28 例与新增 4 例都符合预期。30 份草稿单独通过 lint，另 2 例仅生成诊断。heat.lyrx 只有渲染器类型，没有可提取的视觉参数。category.qgs 唯一类别已关闭。两者生成命令均返回 1。全部 32 份都有 Markdown 和 JSON 报告。

## 怎样读这些数字

- [原始审查](../gis/coverage.md) 和 [源样本清单](../gis/sources.json) 保留了修复前语义及来源。[转换回放](../gis/after.mjs) 在构建 CLI 后从项目根运行。[核对脚本](verify.py) 校验样本 SHA-256、路径唯一性、符号引用、预期返回值、字段和视觉属性。
- ArcGIS 的 35 组唯一值条件逐个与源字段和元组比较通过。样式库 2,916 条中 2,664 条关联设计元素，252 条独立标注放置配置保留在源文件中。所有输入共检查了 35,153 处符号引用，包括父子项重复指向同一元素的情况。
- QGIS 的新旧属性写法生成相同文档。分类、分级、规则和标注在报告保留运行时条件。对照用例核对了 12px、0.4 透明度、3px/2px 虚线、Arial 12pt 和 2mm 光晕。
- 清单共记载 27,061 条近似、6,916 条保留、1,273 条外置、2 条不支持。包括嵌套部件，不能除以元素数估算保真度。两条不支持分别来自空热力渲染器和缺少可用符号的标注。单个图层可同时含已保留信息与待核对的子项。
- 只有 2 份报告无需分诊即可通过检查。其他 30 份需要处理绑定、近似、缺项或输入失败。没有代替制图者选择丢弃、编造设计意图或假定原生渲染一致。仍需以相同数据、字体、视域、尺寸和比例尺核对原生结果。

## 逐样本对照

样本链接打开对应的 Markdown 报告。下表列出前后设计元素数、近似的清单记录数和未人工分诊时的报告状态。空白基线用“新增”标示。

| 输入 | 修复前 | 修复后 | 近似记录 | 草稿 | 报告 |
|---|---:|---:|---:|---|---|
| [Fire_Stations.lyrx](../gis/after-9tF7ws/Fire_Stations.lyrx.out/INIT_REPORT.md) | 1 | 2 | 6 | 通过 | 待处理 |
| [FlowLines.lyrx](../gis/after-9tF7ws/FlowLines.lyrx.out/INIT_REPORT.md) | 4 | 6 | 25 | 通过 | 待处理 |
| [Flow_and_Propagation_-_Lines.lyrx](../gis/after-9tF7ws/Flow_and_Propagation_-_Lines.lyrx.out/INIT_REPORT.md) | 20 | 22 | 104 | 通过 | 待处理 |
| [Flow_and_Propagation_-_Points.lyrx](../gis/after-9tF7ws/Flow_and_Propagation_-_Points.lyrx.out/INIT_REPORT.md) | 8 | 10 | 38 | 通过 | 待处理 |
| [FlowArrows.lyrx](../gis/after-9tF7ws/FlowArrows.lyrx.out/INIT_REPORT.md) | 3 | 5 | 22 | 通过 | 待处理 |
| [test_project_values.qgz](../gis/after-9tF7ws/test_project_values.qgz.out/INIT_REPORT.md) | 5 | 5 | 20 | 通过 | 待处理 |
| [test_project_annotation_item.qgz](../gis/after-9tF7ws/test_project_annotation_item.qgz.out/INIT_REPORT.md) | 1 | 2 | 7 | 通过 | 待处理 |
| [selective_masking_fill_symbollayer.qgz](../gis/after-9tF7ws/selective_masking_fill_symbollayer.qgz.out/INIT_REPORT.md) | 失败 | 8 | 39 | 通过 | 待处理 |
| [test_project_legend_rule.qgs](../gis/after-9tF7ws/test_project_legend_rule.qgs.out/INIT_REPORT.md) | 0 | 2 | 7 | 通过 | 待处理 |
| [test_opacity_project.qgs](../gis/after-9tF7ws/test_opacity_project.qgs.out/INIT_REPORT.md) | 6 | 7 | 25 | 通过 | 待处理 |
| [simple_line_dashed.qml](../gis/after-9tF7ws/simple_line_dashed.qml.out/INIT_REPORT.md) | 0 | 1 | 4 | 通过 | 待处理 |
| [categorized.qml](../gis/after-9tF7ws/categorized.qml.out/INIT_REPORT.md) | 0 | 25 | 76 | 通过 | 待处理 |
| [template.stylx](../gis/after-9tF7ws/template.stylx.out/INIT_REPORT.md) | 0 | 2664 | 26624 | 通过 | 待处理 |
| [arcgis-min.lyrx](../gis/after-9tF7ws/arcgis-min.lyrx.out/INIT_REPORT.md) | 2 | 2 | 2 | 通过 | 待处理 |
| [qgis-min.qgs](../gis/after-9tF7ws/qgis-min.qgs.out/INIT_REPORT.md) | 1 | 1 | 0 | 通过 | 通过 |
| [qgis-rulebased.qgs](../gis/after-9tF7ws/qgis-rulebased.qgs.out/INIT_REPORT.md) | 2 | 2 | 3 | 通过 | 待处理 |
| [breaks.lyrx](../gis/after-9tF7ws/breaks.lyrx.out/INIT_REPORT.md) | 0 | 1 | 0 | 通过 | 待处理 |
| [classBreaks.lyrx](../gis/after-9tF7ws/classBreaks.lyrx.out/INIT_REPORT.md) | 1 | 1 | 0 | 通过 | 待处理 |
| [stack.lyrx](../gis/after-9tF7ws/stack.lyrx.out/INIT_REPORT.md) | 1 | 1 | 2 | 通过 | 待处理 |
| [heat.lyrx](../gis/after-9tF7ws/heat.lyrx.out/INIT_REPORT.md) | 0 | 0 | 0 | 拒绝 | 待处理 |
| [true.qgs](../gis/after-9tF7ws/true.qgs.out/INIT_REPORT.md) | 2 | 2 | 3 | 通过 | 待处理 |
| [rule-control.qgs](../gis/after-9tF7ws/rule-control.qgs.out/INIT_REPORT.md) | 2 | 2 | 7 | 通过 | 待处理 |
| [option.qgs](../gis/after-9tF7ws/option.qgs.out/INIT_REPORT.md) | 失败 | 1 | 0 | 通过 | 通过 |
| [graduated.qgs](../gis/after-9tF7ws/graduated.qgs.out/INIT_REPORT.md) | 1 | 1 | 1 | 通过 | 待处理 |
| [category.qgs](../gis/after-9tF7ws/category.qgs.out/INIT_REPORT.md) | 1 | 0 | 0 | 拒绝 | 待处理 |
| [marker.qgs](../gis/after-9tF7ws/marker.qgs.out/INIT_REPORT.md) | 1 | 1 | 4 | 通过 | 待处理 |
| [dash.qgs](../gis/after-9tF7ws/dash.qgs.out/INIT_REPORT.md) | 1 | 1 | 4 | 通过 | 待处理 |
| [label.qgs](../gis/after-9tF7ws/label.qgs.out/INIT_REPORT.md) | 2 | 2 | 3 | 通过 | 待处理 |
| [2x_template_label.qpt](../gis/after-9tF7ws/2x_template_label.qpt.out/INIT_REPORT.md) | 新增 | 1 | 2 | 通过 | 待处理 |
| [2x_template_map.qpt](../gis/after-9tF7ws/2x_template_map.qpt.out/INIT_REPORT.md) | 新增 | 2 | 6 | 通过 | 待处理 |
| [invalid_source.qlr](../gis/after-9tF7ws/invalid_source.qlr.out/INIT_REPORT.md) | 新增 | 5 | 16 | 通过 | 待处理 |
| [test-project-print_layout_with_group-qgis_330.qgz](../gis/after-9tF7ws/test-project-print_layout_with_group-qgis_330.qgz.out/INIT_REPORT.md) | 新增 | 4 | 11 | 通过 | 待处理 |

## 复验

在仓库根目录构建 CLI，使用当前工作区留存的样本。第二步会产生新的输出目录，最后一步应使用新目录路径。

```sh
pnpm run build
node --import ./packages/cli/node_modules/tsx/dist/loader.mjs .audit/gis/after.mjs
python3 .audit/gis-fix/verify.py .audit/gis/after-9tF7ws
```

[修复前结果](../gis/probe-W9rKPH/results.json) · [修复后结果](../gis/after-9tF7ws/results.json) · [最终回放日志](accepted.log)
