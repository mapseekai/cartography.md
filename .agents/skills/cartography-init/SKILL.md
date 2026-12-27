---
name: cartography-init
description: Use when converting style.json, QGIS (.qgs/.qgz/.qml/.qlr/.qpt), ArcGIS (.lyrx/.stylx/.mapx/.pagx or compatible .lpkx/.mpkx), or SLD into a CARTOGRAPHY.md draft with separate runtime bindings and import reports.
---

# 从既有样式初始化 CARTOGRAPHY.md

将已有地图样式转换为可继续编辑的 CARTOGRAPHY.md 草稿，并把无法成为持久设计规则的运行时细节明确分诊。生成结果不是已完成的迁移：必须完成报告中的补写和分诊后，才可以宣称迁移完成。

## 触发与不触发

在用户要求将既有地图样式提取为 CARTOGRAPHY.md 时使用本技能。保留输入原件与关联资源，后续核对原生效果需要它们。

| 来源 | 可读范围 |
|---|---|
| QGIS | 工程 `.qgs`、只有一个工程入口的 `.qgz`、样式 `.qml`、图层定义 `.qlr`、布局模板 `.qpt`。布局仅提取可识别的视觉项。 |
| ArcGIS | 图层 `.lyrx`、样式库 `.stylx`、可读取图层定义的 `.mapx` / `.pagx`。对 `.lpkx` / `.mpkx` 只读 ZIP 中的单个可识别文档。多入口请先选定并导出目标图层。`.aprx`、`.mxd`、二进制 `.lyr` 需先导出。 |
| 其他 | `style.json` 和 SLD `.sld`。 |

不要用于从零创作、重设计地图语言、或直接编辑已有 CARTOGRAPHY.md 的持久设计决策；这些任务使用 `cartography-md` 技能。不要把初始化器当作数据探测器：数据集、瓦片字段和值域的运行时事实由 `data-profile` 处理。

## 命令

从仓库根目录运行。显式写出全部产物，便于审阅和复现：

```bash
pnpm --filter @cartographymd/init-skill run init -- \
  --input path/to/style.json \
  --output CARTOGRAPHY.md \
  --report INIT_REPORT.md \
  --report-json INIT_REPORT.json
```

可用 `--name "地图名称"` 覆盖草稿名称。输入、草稿和两份报告分别使用不同路径。解析或校验失败时先看报告中的 `validation.errors`。失败不会用无效草稿覆盖旧文档，目录中的旧文档可能来自上次运行。

未指定名称时使用中性占位名 Imported cartographic design；输入文件名保留在报告中，不充当设计系统名称。

检查已完成分诊的报告：

```bash
pnpm --filter @cartographymd/init-skill run init -- \
  --check-report INIT_REPORT.json
```

生成命令返回 `0` 表示草稿通过格式校验。检查命令返回 `0` 表示报告满足分诊要求。`1` 表示草稿无效、无可用样式或仍有待核对项。`2` 表示参数、读写、解析或报告结构错误。旧报告缺少清单或计数时，请从原件重新生成。

## 桌面样式的核对方法

1. 用 `source.sha256` 核对原件。只有 `validation.status` 为 `passed` 时才有有效草稿。`empty`、`failed`、`parse-error` 分别表示无可用样式、校验失败、解析失败。
2. 按 `inventory[].path` 定位源项，结合 `kind`、`reason`、`metadata` 和 `symbolRefs` 追踪元素。清单同时包含父项和子项，统计样式库条目时只数 `kind=item`。核对 `bindings[].condition` 中的字段顺序、值元组、分级边界、父子规则和启用状态。只在报告和运行时保留这些条件。
3. `preserved` 表示该项已提取，仍需检查子项。`externalized` 表示依赖报告或原件。`approximated`、`unsupported`、`unresolved` 及有清单时的 `skipped` 都需要按下表记录决定和非空理由。例如给相应条目加上 `"triage":{"decision":"runtime","note":"在目标引擎中重建标注避让"}`。`lost` 必须修复引用并重新生成。不要删条目或更改统计数来通过检查。
4. 单独处理顶层 `unresolved` 里的字体、图标、坐标系和数据源等部署条件。用相同数据、字体、比例尺和输出尺寸对照原生渲染。报告通过不能证明视觉等价或工程可往返。

### 如何复核组合样式

- 基础样式和可选的 `composition` 择一绘制。先按符号层次核对主线、面边界与填色。线面中的标记只在 `artwork` 内绘制局部图形，不能用标记线宽推算外层套线。多层符号的基础字段只提供简化表达。
- `preserved` 的局部坐标、单层描边或子符号只保证该项声明的二维属性已提取。继续核对父标记的 `frame`、`anchorUnits`、`anchor`、`fitFrame`、`scaleArtwork`、旋转和剪裁。含 Z/M、非空空间参考、真实地面单位或额外效果时需结合报告查原件。
- 对可测量的矢量标记，`projection.bounds` 是主体局部范围，`scale` 是每个局部单位对应的 pt 数。仅按一次比例绘制原始坐标，`scaleArtwork` 为真时同步换算笔宽。`centerDelta` 是图形与参考框的中心差，供只绘制简化主体时定位。按完整局部坐标绘制时不要重复追加。基础字段以首个有效标记为代表，居中轮廓的外扩量取完整笔宽的一半。透明和零宽图元保留在组合中，不扩张试算的主体范围。遇到零宽原生画笔要实测设备行为。
- `preserved` 的效果和放置条目仅保证已识别的局部参数、作用域与顺序可追踪。先按源符号级效果变换几何，再在各层执行所属效果、放置与绘制。重复距、排线间隔分别按层读取；冲突时不输出单个基础间距。保留控制点、相位、路径方向、端点和多部件规则。字体字形以组合内的字体与码位共同匹配。
- 曲线路径从 `start` 开始按 `segments` 顺序连接。圆弧使用圆心及方向，或弧上点。首尾重合的整圆按 `fullCircle` 绘制。椭圆长轴旋转以弧度保存，三次贝塞尔保留两个控制点。详见 [Esri 曲线定义](https://developers.arcgis.com/rest/services-reference/enterprise/geometry-objects/)。
- `geometry-normal` 是所属几何的有向法向偏移。按各层原始方向和符号分别处理，不能合并为一个全局位移。沿线放置需核对 `perPart` 是否在每个部件重新起算。按 [ArcGIS Pro 描边说明](https://pro.arcgis.com/en/pro-app/3.5/help/mapping/layer-properties/stroke-symbol-layers.htm)，缺省虚线模板按连续实线处理，显式周期与相位保留在对应效果中。
- QGIS 图案要核对原点、边界裁剪、逐部件策略和种子。固定种子仍需要相同抽样算法和几何才能还原位置。文字遮罩按报告 `targetPaths` 找到对应符号层。缺失或不明确的目标不得扩展到其他图层。灰度影像按报告 `transfer` 读取波段、范围、方向、越界策略、透明度和源 NoData 掩码。分级按源顺序对闭区间取首个命中，保留禁用类和空隙。数据值和目标 ID 不进入设计文档。

## 工作流

1. **生成**：执行初始化命令，保留 `CARTOGRAPHY.md`、人类可读的 `INIT_REPORT.md` 和机器可读的 `INIT_REPORT.json`。先阅读报告中的 `skipped`、`datasources`、`bindings`、`unresolved` 与后续清单。
2. **读报告**：把转换器提取的内容视为证据而非最终设计。确认每个元素是否具有稳定、面向设计的意义；检查 `skipped` 是否需要人工重建，`unresolved` 是否阻塞使用。
3. **补写草稿**：在 CARTOGRAPHY.md 中补全语义命名、设计意图和必要的 `TODO(agent)` 段落。描述视觉角色、层级、缩放行为和可访问的设计选择，而不是样式源的数据实现。
4. **bindings 分诊**：逐条编辑 `INIT_REPORT.json` 的 `bindings`，在对应项写入 `triage` 决定。每个 binding 必须选择下表三者之一；不要删除原始证据，也不要把 binding 复制进文档。
5. **检查报告**：运行 `pnpm --filter @cartographymd/init-skill run init -- --check-report INIT_REPORT.json`。若退出码为 1，回到分诊步骤；报告没有未决定项前不得继续宣称完成。
6. **验证文档**：运行 `cartographymd lint CARTOGRAPHY.md`。仅在报告分诊通过且 lint 通过后，交付该草稿及其已知未决项。

## bindings 分诊决策表

| 决定 | 标准 | 示例 |
|---|---|---|
| 设计意图 prose | binding 反映跨数据源仍成立的视觉目标，可用不含字段或过滤表达式的自然语言保留 | `class=primary` 驱动更粗道路，可写成“主干道路比普通道路更醒目”，不写 `class` 或表达式 |
| 运行时保留 | binding 是部署时数据契约，必须由应用、样式或 DATA_PROFILE 管理，不能成为持久设计规则 | `population > 100000` 的阈值或 `source-layer` 绑定，保留在运行时配置/数据资料，不进入文档 |
| 显式丢弃 | binding 只是历史样式的偶然细节、无效条件或不再需要的实现噪音 | 旧供应商字段 `legacy_rank` 的过时过滤条件，记录丢弃原因后不迁移 |

## 限制

- 0.4.0 草稿默认保留完整九章，以 Do's and Don'ts 结束；Data & Legend 只能作为附加章节。
- 来源、提取统计、跳过项、具体 zoom/比例尺和转换证据只进入两份 INIT_REPORT。缺少设计意图时保留 TODO(agent)，不得编造理由。
- 核查 widths / sizes / spacing 分组；offset 保持字面值或扩展，明确非零偏移参照、方向和正负含义。size 是旋转前主体包围盒长边（圆形直径）；casingWidth 是每侧厚度。目标不等价时报告替代和损失。
- 不按 family 数量、排列、名称后缀或颜色推断 role/state；无证据时省略。组合状态必须显式定义，语义状态优先于操作反馈。
- 相同数值只是共享 Token 候选，不是语义等价证据。审查报告中的候选后才确认共享；Typography 比较全部核心字段，并保留未知扩展。
- 补写尺度基础阶段、允许变化与不变量，保留精确 Token 定义。只为当前目标所作适配不得自动变成永久组件。
- 格式校验、设计评审、目标验证和视觉评审分别报告；lint 通过不能替代后三者。

- 数据绑定绝不进入 CARTOGRAPHY.md：不得写入 `source-layer`、字段名、过滤表达式、数据画像或其他运行时数据契约。
- 在 `inventory` 和 `skipped` 中检查未转换的 CIM 或符号层。核对可选的 `composition` 扩展与基础样式，避免把同一符号重复绘制。
- 初始化产物是草稿，不是成品。完成语义补写、设计意图、TODO(agent)、bindings 分诊、报告检查与 lint 之前，绝不宣称迁移完成。
- `datasources` 和 `bindings` 是追溯证据，不是文档内容。需要运行时事实时，使用 `data-profile`，且不要反向改写 CARTOGRAPHY.md 以迎合数据。
