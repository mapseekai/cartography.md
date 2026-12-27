# 更新日志

## 0.4.5 - 2026-12-27

### 仓库技能

- 修正 ArcGIS 简化样式中的标记尺寸和笔宽。完整组合保留局部框、图形和锚点，绘制时只需应用一次变换。
- 保留分层间距、效果顺序和标记整圆路径。报告区分已保留的参数与仍需视觉核对的符号。
- 修正 QGIS 面边界宽度和预设虚线。报告将选择性遮罩关联到目标图层，并保留分类顺序、灰度拉伸设置和布局细节。

使用此标签下的 `cartography-init` 仓库技能重新生成草稿和报告即可应用修复。npm 包提供 CLI 和 API，文档格式仍为 `0.4.0`。

## 0.4.4 - 2026-12-27

### 仓库技能

- 修复 ArcGIS 导入时标记内部样式覆盖主线描边或面填色、产生额外套线的问题。保留标记曲线路径、分层偏移和多部件放置设置。
- 保留 QGIS 图案原点、裁剪方式、随机种子和标注遮罩样式。遮罩目标、栅格对比度范围和布局坐标保留在导入报告中。
- 导入报告会区分已保留的局部几何和画笔属性，以及仍需视觉核对的父符号。重新生成草稿和报告即可应用这些修复。

导入修复随仓库中的 `cartography-init` 技能交付。npm 包提供 CLI 和 API，文档格式保持为 `0.4.0`。

## 0.4.3 - 2026-12-27

### CLI 和 npm 包

- 修复校验含大型符号集合的文档时触发的 `RangeError`。文档格式保持为 `0.4.0`。

### 仓库技能

- 增强 ArcGIS 和 QGIS 导入，保留分类条件、符号层、单位、透明度和标注样式。新增对 QGIS 样式、图层定义、布局模板及部分 ArcGIS 地图和归档文件的支持。
- 导入报告新增源对象清单和校验结果。桌面样式没有可用内容时，保留诊断并停止写入草稿。旧报告需要重新生成后再运行 `--check-report`。

## 0.4.2 - 2026-12-27

### 修复

- 比较文档时报告同名章节的变化，并区分空数组和空对象。
- 保留代码示例之后的标题，忽略 Markdown 中作为示例的引用。改进章节别名匹配和排版子字段的引用识别。
- 拒绝非法 UTF-8 输入、未加引号的 YAML 引用和错误的 RGB 写法。解析 Token 引用时保留尾随换行。
- 将 SLD 规则绑定到正确的符号，仅从缩放级别表达式提取缩放提示。
- 在提前结束采样前覆盖不同缩放级别，报告未观测到要素的级别，并拒绝空 TileJSON 输入。

### 工具链

- 更新依赖和 CI。CLI 继续支持 Node.js 20，文档格式保持为 `0.4.0`。

## 0.4.1 - 2026-09-12

### Fixed

- 加固 YAML 表示层检查、Markdown 章节边界、Token 循环检测、语义 diff 路径和原型安全查找。
- 保留 ArcGIS CIM 颜色 Alpha、跨瓦片字段缺失证据，并修正文档中的初始化器 CLI 调用方式。

## 0.4.0 - 2026-09-07

### Breaking

- 包版本和格式版本均为 0.4.0；消费者必须使用新视觉语义，0.3.0 文档需语义审查，不自动升级。

### Changed

- 明确主体尺寸、每侧套线、向外轮廓与光晕、描边宽度、颜色优先级、间距/偏移语境及透明度合成。
- 明确稳定基础表达、语义尺度替换和不变量、角色/状态职责、显式组合状态与冲突优先级。
- 增加专题表达、编写与迁移指南、适配契约及技术网络/统计专题示例；修订 Quiet Atlas 与 Agent 决策顺序。

### Tooling

- 修正初始化器分组、半径到直径换算、保守角色/状态处理、完整 Typography 比较和扩展保留。
- 区分相同值与相同设计语义，报告共享候选；来源、统计和尺度事实移入报告，默认九章并保留缺少证据的 TODO。
- 同步 Schema、API、版本诊断与回归测试。

cartography.md 的所有重要变更都将记录在此。

English: [CHANGELOG.md](CHANGELOG.md)

格式与 npm 包遵循语义化版本。`0.1` 与 `0.2.0` 均为内部草案，从未发布或存档；`0.3.0` 是第一条公开版本线。

## 0.3.1-rc.1 - 2026-09-02

### 新增

- 新增由标签触发的 npm OIDC Trusted Publishing、精确 tarball 校验、有界 registry 验证和幂等 GitHub 预发布创建。
- 新增受保护的发布标签，以及正式版 `latest`、预发布版 `next` 的通道选择。

### 变更

- 将 npm/CLI 的 `VERSION` 与 `FORMAT_VERSION` 分离，使包实现可以独立发布，同时 CARTOGRAPHY.md 与 JSON Schema 格式契约继续保持 0.3.0。

### 修复

- 加固手动重试、标签 SHA 绑定、npm integrity 冲突处理、历史标签 CI 和 npm 12 pack 兼容性。

## 0.3.0 - 2026-09-01

### 破坏性变更

- 以根级 `colors`、`typography`、`widths`、`sizes`、`opacities`、`spacing`、`dashes` 和 `elements` 组取代 `tokens` 包装层。
- 新增 `spacing`、`dashes` 与可复用 `elements`；MapElement 现要求 `geometry` 和至少一个核心样式属性。
- Typography 增加 `fontStyle`、`textTransform`、`fontFeature` 与 `fontVariation`；新增 `DashPattern`，其解析后成员须为偶数并保持单位一致。
- 收紧 Dimension 语法：核心尺寸不再接受 `rem` 或 `%`。
- 以 `{colors.ink}` 等根级引用取代旧引用路径；引用现支持数组索引、禁止元数据根，并进行深度解析。
- 规范 Markdown 章节由十二个缩减为九个：Overview、Colors、Typography & Labels、Composition & Density、Layering & Depth、Geometry & Symbols、Scale & Generalization、Map Elements 与 Do's and Don'ts。
- `omitted` 对象改为封闭对象；删除 `locale`、`accessibility` 和 `extensions` 的标准字段地位。取消 contrast pair 的机器校验；对比度与包容性设计指引应写入正文。
- 发布 schema 改名为 `schema/cartography-front-matter.schema.json`，其 `$id` 为 `urn:cartography-md:schema:front-matter:0.3.0`。
- 新增覆盖 0.3.0 格式的附录 B 符合性测试集。
- 本次为破坏性升级：不保留 `0.2.0` 兼容层、字段别名或旧规则 ID。

## 0.2.0 - 2026-08-29

### 新增

- 面向持久制图视觉身份的自包含 `CARTOGRAPHY.md` 格式，把确定性 YAML front matter 与 prose-first Markdown 章节结合起来。
- 开放设计 token、精确 `{path.to.token}` 引用、声明式无障碍对比关系、有理由的章节省略，以及未知扩展保留。
- 覆盖意图、层级、色彩、字体与标注、几何与符号、比例尺与综合、构图、交互状态、无障碍、评审原则和 Do's and Don'ts 的规范章节。
- TypeScript 解析器、Zod schema、生成式 JSON Schema、文档 linter、引用解析、语义 diff、规则目录和包内规范。
- `parse`、`lint`、`diff`、`rules` 和 `spec` CLI 命令，以及结构化 finding、严格模式和稳定退出码。
- 可独立 lint 的 Quiet Atlas 示例、双语公共与规范文档，以及 Agent 工作流指引。

### 边界

- 核心验证只覆盖单份 `CARTOGRAPHY.md` 及其可确定的内部关系。
- 当前任务、数据检查、目标专属生产和输出评审仍属于核心包之外的运行时职责。
- 核心包不包含目标专属生产依赖，也不为从未发布的 `0.1` 草案提供兼容层。
