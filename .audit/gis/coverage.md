# ArcGIS 与 QGIS 导入 CARTOGRAPHY.md 的覆盖审查

2026-12-27 · [仓库 v0.4.2](https://github.com/mapseekai/cartography.md/tree/5d62df3415475482d4f3c794954d83aed2735f6f) · 目标文档 0.4.0 · 只读核验

**当前适合从简单样式起草视觉规则。含分类、分级、复杂标注和多层符号的工程不能依赖自动导入结果。** 主要风险有三种。第一，源里有设计，生成了空文档，检查仍通过。第二，元素存在，但关联的数据条件或尺寸错误。第三，校验失败时拿不到损失清单。即使只要求迁移可复用的设计，后两类问题依然存在。

## 判断边界

- [cartography-init](../../.agents/skills/cartography-init/SKILL.md) 提取草稿和两份报告。[cartography-md](../../.agents/skills/cartography-md/SKILL.md) 负责结合任务应用设计并验收。[data-profile](../../.agents/skills/data-profile/SKILL.md) 提供数据事实。后两者不会自动重读原始工程来恢复漏项。
- [格式规范 §2](../../docs/spec.md#2-格式定位与边界) 要求设计与运行时分离。颜色、宽度、透明度、排版、符号语义、视觉层级和尺度原则属于设计。数据源、字段、分类值、过滤器、目标表达式应保留在外部报告或目标配置。漏掉原始分类值会阻断应用，即使设计文档不应包含这些值。
- 对每个源对象应明确交代已保留、近似保留、仅外部记录、明确跳过、待确认中的哪一种。当前没有完整的源对象清单，零跳过不能证明全部保留。[报告实现](../../.agents/skills/cartography-init/src/report.ts#L49) 只统计已收集的条目。
- 本审查比较两家公开格式、官方仓库的选定样例、实现和实测输出。这里的“未见”指当前导入路径无对应处理。没有列举两家产品所有年代、插件、私有扩展、所有 XML 和 CIM 字段，不能给出总体百分比。

## ArcGIS

| 范围 | 已保留或仅报告 | 缺口与结果 |
|---|---|---|
| 图层文件 | [.lyrx 入口](../../.agents/skills/cartography-init/src/adapters/arcgis.ts#L11) 遍历 layerDefinitions。能读 JSON，另有 ZIP 内首个匹配文档的回退 | [检测器](../../.agents/skills/cartography-init/src/detect.ts#L4) 无 .aprx、.mapx、.mxd、二进制 .lyr、.lpkx、Web Map 的专用语义。未测试这些边界格式 |
| 样式库 | [.stylx 入口](../../.agents/skills/cartography-init/src/adapters/arcgis.ts#L25) 查询 SQLite ITEMS，先检查 CATEGORY，再解析 JSON | [Esri 允许自定分类或留空](https://pro.arcgis.com/en/pro-app/3.6/help/mapping/layer-properties/save-symbols-in-styles.htm)。仅接受 Symbols、Colors、Labels 会排除真实符号。所测模板 2,916 行全部记为跳过，检查仍返回 0。逐行独立解析出 1,108 个点、652 个线、647 个面、246 个文字、252 个标注放置对象，另 11 行未分类。不能把 2,916 行都算成可迁移符号 |
| 单符号 | [简单渲染](../../.agents/skills/cartography-init/src/adapters/arcgis.ts#L95) 可取符号引用和部分实色样式 | 官方 Fire_Stations 只得到通用 vector-marker 与 4pt。无法据此重建原图标。仓库样例的 Round 线帽也未进入报告 |
| 唯一值 | 能展开组内类别、名称和符号 | [CIM v3 的 values 内含 fieldValues](https://github.com/Esri/cim-spec/blob/main/docs/v3/CIMRenderers.md#cimuniquevalue)。[实现](../../.agents/skills/cartography-init/src/adapters/arcgis.ts#L137) 将对象字符串化，只取首字段。4 个同系列样例共 35 条绑定均含 `[object Object]`，其中 Lines 的第二字段也消失。默认符号、复合键及多值对应关系未保留。分诊检查返回 1 的直接原因是尚未分诊，检查本身不识别内容损坏 |
| 分级 | 代码有 CIMClassBreaksRenderer 分支 | [官方属性为 breaks、minimumBreak](https://github.com/Esri/cim-spec/blob/main/docs/v3/CIMRenderers.md#cimclassbreaksrenderer)，[实现读 classBreaks](../../.agents/skills/cartography-init/src/adapters/arcgis.ts#L149)。同一合成输入只改键名，0 个元素变为 1 个。即使走通也只记录一侧界限，缺完整区间、归一化和默认分支 |
| 其他渲染 | 不认识的 renderer.type 可写 skipped，热力渲染对照为 1 个跳过 | [更多渲染方式](https://pro.arcgis.com/en/pro-app/latest/help/mapping/layer-properties/symbolize-feature-layers.htm) 如图表、点密度、比例符号等无专门转换。无 renderer 时直接返回。视觉变量、表达式、图层树、栅格色带、三维效果无完整提取路径 |
| 颜色与符号层 | [CIM 转换](../../.agents/skills/cartography-init/src/adapters/cim.ts#L11) 支持部分 RGB、Gray、HSV 与 alpha、实线、实填、字符或矢量标记名称与大小、部分 halo、符号级虚线 | [符号规范](https://github.com/Esri/cim-spec/blob/main/docs/v3/CIMSymbols.md) 中的启用开关、标记图形、字符索引、旋转、放置、图层级效果等未保真。offsetX、offsetY 与实现的 xoffset、yoffset 不对应。CMYK、渐变、图片、纹理不能据此还原。合成例中禁用的 1pt 层覆盖了启用的 5pt 层，虚线丢失，跳过数仍为 0 |
| 过滤、标注与尺度 | 部分数据连接和顶层 whereClause、definitionExpression、attributeMapping 进入报告 | [featureTable.definitionExpression](https://github.com/Esri/cim-spec/blob/main/docs/v3/CIMVectorLayers.md#cimfeaturetable) 漏读。labelClasses、标注表达式、Maplex、比例尺可见范围、参考比例尺和图层透明度没有系统提取。识别 CIMTextSymbol 只决定几何类型，未完整读取字体、字形和光晕 |

## QGIS

| 范围 | 已保留或仅报告 | 缺口与结果 |
|---|---|---|
| 工程入口 | [QGS、QGZ 入口](../../.agents/skills/cartography-init/src/adapters/qgis.ts#L20) 读 XML 或压缩包内首个 .qgs，遍历 maplayer。provider 和 datasource 同时存在时写入报告 | [工程文件说明](https://docs.qgis.org/3.44/en/docs/user_manual/introduction/project_files.html)。未还原辅助库、附件、主题、布局、图层组或样式切换。独立 QML、QLR、QPT 无专门入口。实测两个 QML 经内容识别后空转成功，属于声明范围外的误接收 |
| 单符号与属性写法 | SimpleLine、SimpleFill、SimpleMarker 可提取旧 prop 的部分颜色、大小、宽度、轮廓 | [QGIS 3.40 保存属性](https://api.qgis.org/api/3.40/qgssymbollayerutils_8cpp_source.html#l03260) 使用[嵌套 Option](https://api.qgis.org/api/3.40/qgsxmlutils_8cpp_source.html#l00146)。[属性读取](../../.agents/skills/cartography-init/src/adapters/qgis.ts#L164) 只读直接 prop。双写样例能通过。仅将有效 prop 改为等值 Option 即报错。实际复杂 QGZ 同时含图案层和 Option，不能将全部失败只归因于图案层 |
| 规则 | [规则分支](../../.agents/skills/cartography-init/src/adapters/qgis.ts#L62) 支持手写 RuleBased 的首层 filter | [QGIS 3.44 写出 RuleRenderer](https://api.qgis.org/api/3.44/qgsrulebasedrenderer_8cpp_source.html#l01176)。官方工程两条规则原样导入得到 0 元素、0 跳过。只改类型名即得到 2 个。递归父子条件、ELSE 语义、比例尺、启用状态未处理 |
| 分类与分级 | 可按符号编号关联样式 | [类别](https://api.qgis.org/api/3.34/qgscategorizedsymbolrenderer_8cpp_source.html#l00741) 和[分级](https://api.qgis.org/api/3.34/qgsgraduatedsymbolrenderer_8cpp_source.html#l00646) 的 attr、边界和 render 状态未完整保留。对照中已禁用类别仍有样式，绑定只剩 park。speed 的 10 至 100 只剩 10 |
| 尺寸、虚线和透明度 | [单位表](../../.agents/skills/cartography-init/src/adapters/qgis.ts#L16) 支持 MM、Points、Pixels、Inches，缺单位默认 mm，遇到无法映射的单位可记跳过 | [同层只取一个单位](../../.agents/skills/cartography-init/src/adapters/qgis.ts#L109)，轮廓 MM 抢占大小 Pixels，12px 被写成 12mm。symbol alpha 没有迁移。[自定义虚线](https://github.com/qgis/QGIS/blob/final-3_40_0/src/core/symbology/qgslinesymbollayer.cpp#L519-L527) 有独立开关和单位，实现依赖 line_style=dash 和线宽单位 |
| 标注和数据定义 | [首个 text-style](../../.agents/skills/cartography-init/src/adapters/qgis.ts#L131) 的字体、字号、部分同级缓冲属性。符号层 active=1 的部分表达式可进报告 | 对照得到 Arial 和 12pt，未得到字段和[嵌套文字缓冲](https://api.qgis.org/api/3.40/qgstextformat_8cpp_source.html#l00702)。改为 active=true 后覆盖表达式由 1 条变为 0 条。字段型覆盖、规则标注、碰撞、优先级、引线和放置缺失 |
| 复杂符号与图层 | 多个符号层依次写入同一份样式 | [官方符号层](https://docs.qgis.org/3.44/en/docs/user_manual/style_library/symbol_selector.html) 和[其他渲染方式](https://docs.qgis.org/3.44/en/docs/user_manual/working_with_vector/vector_properties.html) 中的 SVG、图片、渐变、填充图案、几何生成器、聚合、位移、热力等无完整对应。未知渲染器可静默返回。栅格、混合、遮罩、绘制顺序和三维样式没有相应迁移机制 |

## 共同问题与修复顺序

以下为本地缺陷草案，适用上述版本，尚未改动实现。每项以表内源文件作为复现输入。

| 建议优先级 | 触发与影响 | 验收条件 |
|---|---|---|
| P0 防止空转和漏报 | [校验先于报告](../../.agents/skills/cartography-init/src/init.ts#L27)，[写文件在校验后](../../.agents/skills/cartography-init/src/cli.ts#L84)。[分诊检查](../../.agents/skills/cartography-init/src/report.ts#L141) 仅遍历已存在的 bindings。零绑定、全部跳过、零要素均可能返回 0 | 在提取前建立源图层、渲染器、规则、符号层的分层清单。每一项有路径、结果与原因。预期有样式却无可用元素时给出明确的不完整状态。合法空工程单列。文档无效时保留诊断报告，禁止交付无效草稿。独立检查迁移完整性，保留原有分诊命令的准确含义 |
| P0 修正错误绑定 | 唯一值、分级、规则、禁用项的业务含义丢失。重名时[名称映射](../../.agents/skills/cartography-init/src/consolidate.ts#L115) 有意消除歧义，但两条导入路径未普遍提供元素索引 | 用稳定源 ID 关联符号和外部绑定。逐条比对字段元组、备选值、上下界与边界语义、父子关系、默认分支和启用状态。拒绝对象占位字符串。对相同名称的两个规则验证各自 symbolRef |
| P0 修正主流输入 | 标准 breaks、RuleRenderer、仅 Option 的样式和自定义分类样式库被漏掉 | 同时读新旧表示，记录冲突。两条规则恢复，两种属性写法输出相同，真实库按类型和内容分流，未支持项逐项明确。不能要求把所有样式库记录强行转成元素 |
| P0 修正视觉误值 | 12px 变成 12mm，已禁用的图层改变线宽 | 按属性解析单位，禁止跨属性借用。先判断启用状态，再处理有序符号层。验证 12px、5pt、原始 alpha 和虚线，无法保真时标记近似及损失 |
| P1 提高视觉保真 | [规范 §9](../../docs/spec.md#92-mapelement-结构) 可表达套线、透明度、图案语义和光晕。当前两个适配器均以扁平样式为主，表达能力未用足 | 区分主线总宽与单侧套线厚度，保留独立透明度、字体、光晕、符号资源引用、比例尺证据与绘制次序。仅在有充分证据时转换为设计属性。无法压平的复合符号保留可追溯的外部表示 |
| P1 设计补写与测试 | [生成器](../../.agents/skills/cartography-init/src/emit.ts#L122) 写出九章待补内容。视觉角色、状态和尺度阶段不能靠顺序推断 | 人工核对语义命名、层级、可访问性和尺度规则。增加不同软件版本保存的样例，断言外部报告、元素属性和失真提示。使用同数据、字体、比例尺与输出尺寸做原生渲染对照 |
| P2 新范围 | 完整工程、制图布局和专用渲染器超出当前草稿用途 | 先明确需要的数据格式与版本。若需要工程往返，另存源文件、资源、原生配置和映射关系。优先明确拒绝误接收的输入 |

## 28 个输入与结果

样本有意覆盖正例和容易失真的结构。上游含 5 份 LYRX、1 份 STYLX、2 份 QGS、3 份 QGZ，另加 2 份范围外 QML。其余为 3 个仓库样例与 12 个合成或变体对照。QGIS 样例取自 release-3_44 分支固定提交，工程自身版本不同。例如规则文件为 2.99.0-Master，复杂填充为 3.29.0-Master。四份唯一值文件来自同系列示例。此处计数只描述这些输入。

生成与分诊两列记录退出码。生成 1 对应文档未通过校验，分诊 1 对应尚有待决定的绑定。无表示没有文件可供检查。点击输入查看上游或本地样本，点击观察结果查看报告或错误。对应目录内还保留实际草稿。

| 输入 | 类型 | 生成 | 元素 | 跳过 | 绑定 | 分诊 | 观察结果 |
|---|---|---:|---:|---:|---:|---:|---|
| [Fire_Stations.lyrx](https://github.com/Esri/arcgis-pro-sdk-community-samples/blob/abd56c5b842318bf3da879c553d9283209cd27e7/Content/QuakeItem/Data/Fire_Stations.lyrx) | 上游 | 0 | 1 | 0 | 0 | 0 | [单符号只得到 vector-marker 和 4pt，缺内部图形](probe-YIsQts/Fire_Stations.lyrx.out/INIT_REPORT.json) |
| [FlowLines.lyrx](https://github.com/Esri/arcgis-pro-sdk-community-samples/blob/abd56c5b842318bf3da879c553d9283209cd27e7/UtilityNetwork/Calculate%20Flow%20Arrows/FlowLines.lyrx) | 上游 | 0 | 4 | 0 | 4 | 1 | [4 条绑定值损坏](probe-YIsQts/FlowLines.lyrx.out/INIT_REPORT.json) |
| [Flow_and_Propagation_-_Lines.lyrx](https://github.com/Esri/arcgis-pro-sdk-community-samples/blob/abd56c5b842318bf3da879c553d9283209cd27e7/UtilityNetwork/Show%20Flow%20Arrows/Flow%20and%20Propagation%20-%20Lines.lyrx) | 上游 | 0 | 20 | 0 | 20 | 1 | [20 条绑定值损坏，两个字段仅保留首个](probe-YIsQts/Flow_and_Propagation_-_Lines.lyrx.out/INIT_REPORT.json) |
| [Flow_and_Propagation_-_Points.lyrx](https://github.com/Esri/arcgis-pro-sdk-community-samples/blob/abd56c5b842318bf3da879c553d9283209cd27e7/UtilityNetwork/Show%20Flow%20Arrows/Flow%20and%20Propagation%20-%20Points.lyrx) | 上游 | 0 | 8 | 0 | 8 | 1 | [8 条绑定值损坏](probe-YIsQts/Flow_and_Propagation_-_Points.lyrx.out/INIT_REPORT.json) |
| [FlowArrows.lyrx](https://github.com/Esri/arcgis-pro-sdk-community-samples/blob/abd56c5b842318bf3da879c553d9283209cd27e7/UtilityNetwork/Show%20Flow%20Arrows/FlowArrows.lyrx) | 上游 | 0 | 3 | 0 | 3 | 1 | [3 条绑定值损坏](probe-YIsQts/FlowArrows.lyrx.out/INIT_REPORT.json) |
| [test_project_values.qgz](https://github.com/qgis/QGIS/blob/8518d238300e556e6184c23e0e4b8ae1f5686d8a/tests/testdata/qgis_server/test_project_values.qgz) | 上游 | 0 | 5 | 0 | 0 | 0 | [5 个双写 prop 与 Option 的点符号可读](probe-YIsQts/test_project_values.qgz.out/INIT_REPORT.json) |
| [test_project_annotation_item.qgz](https://github.com/qgis/QGIS/blob/8518d238300e556e6184c23e0e4b8ae1f5686d8a/tests/testdata/qgis_server/test_project_annotation_item.qgz) | 上游 | 0 | 1 | 0 | 0 | 0 | [得到 1 个点，不代表注记迁移](probe-YIsQts/test_project_annotation_item.qgz.out/INIT_REPORT.json) |
| [selective_masking_fill_symbollayer.qgz](https://github.com/qgis/QGIS/blob/8518d238300e556e6184c23e0e4b8ae1f5686d8a/tests/testdata/selective_masking_fill_symbollayer.qgz) | 上游 | 1 | 无 | 无 | 无 | 无 | [4 个样式均未满足文档要求，未写文件](probe-YIsQts/selective_masking_fill_symbollayer.qgz.out/status.json) |
| [test_project_legend_rule.qgs](https://github.com/qgis/QGIS/blob/8518d238300e556e6184c23e0e4b8ae1f5686d8a/tests/testdata/qgis_server/test_project_legend_rule.qgs) | 上游 | 0 | 0 | 0 | 0 | 0 | [2 条规则全漏](probe-YIsQts/test_project_legend_rule.qgs.out/INIT_REPORT.json) |
| [test_opacity_project.qgs](https://github.com/qgis/QGIS/blob/8518d238300e556e6184c23e0e4b8ae1f5686d8a/tests/testdata/qgis_server/test_opacity_project.qgs) | 上游 | 0 | 6 | 0 | 0 | 0 | [6 个矢量样式，另有栅格未记跳过](probe-YIsQts/test_opacity_project.qgs.out/INIT_REPORT.json) |
| [simple_line_dashed.qml](https://github.com/qgis/QGIS/blob/8518d238300e556e6184c23e0e4b8ae1f5686d8a/tests/testdata/adjacent_tiles/simple_line_dashed.qml) | 边界 | 0 | 0 | 0 | 0 | 0 | [未声明的独立样式，空草稿](probe-YIsQts/simple_line_dashed.qml.out/INIT_REPORT.json) |
| [categorized.qml](https://github.com/qgis/QGIS/blob/8518d238300e556e6184c23e0e4b8ae1f5686d8a/tests/testdata/symbol_layer/categorized.qml) | 边界 | 0 | 0 | 0 | 0 | 0 | [未声明的独立样式，空草稿](probe-YIsQts/categorized.qml.out/INIT_REPORT.json) |
| [template.stylx](https://github.com/Esri/military-features-data/blob/05f2278ff074d2713a1f797c6206b4536ada1712/military-symbology-styles/utils-and-source-data/style-source-files/mil2525d-lines-areas-labels-base-template.stylx) | 上游 | 0 | 0 | 2916 | 0 | 0 | [全部按 CATEGORY 跳过](probe-YIsQts/template.stylx.out/INIT_REPORT.json) |
| [arcgis-min.lyrx](../../.agents/skills/cartography-init/fixtures/arcgis-min.lyrx) | 仓库 | 0 | 2 | 0 | 0 | 0 | [保留实线与实填色，未保留 Round 线帽](probe-YIsQts/arcgis-min.lyrx.out/INIT_REPORT.json) |
| [qgis-min.qgs](../../.agents/skills/cartography-init/fixtures/qgis-min.qgs) | 仓库 | 0 | 1 | 0 | 0 | 0 | [保留 #dd8844 和 0.26mm](probe-YIsQts/qgis-min.qgs.out/INIT_REPORT.json) |
| [qgis-rulebased.qgs](../../.agents/skills/cartography-init/fixtures/qgis-rulebased.qgs) | 仓库 | 0 | 2 | 0 | 3 | 1 | [RuleBased 手写样例，2 个筛选与 1 个覆盖](probe-YIsQts/qgis-rulebased.qgs.out/INIT_REPORT.json) |
| [breaks.lyrx](probe-YIsQts/breaks.lyrx) | 对照 | 0 | 0 | 0 | 0 | 0 | [按 CIM v3 的 breaks，漏掉唯一分级](probe-YIsQts/breaks.lyrx.out/INIT_REPORT.json) |
| [classBreaks.lyrx](probe-YIsQts/classBreaks.lyrx) | 对照 | 0 | 1 | 0 | 1 | 1 | [只替换为 classBreaks，出现 1 级](probe-YIsQts/classBreaks.lyrx.out/INIT_REPORT.json) |
| [stack.lyrx](probe-YIsQts/stack.lyrx) | 对照 | 0 | 1 | 0 | 0 | 0 | [禁用的 1pt 覆盖启用的 5pt，遗漏过滤、标注、虚线、比例尺](probe-YIsQts/stack.lyrx.out/INIT_REPORT.json) |
| [heat.lyrx](probe-YIsQts/heat.lyrx) | 对照 | 0 | 0 | 1 | 0 | 0 | [未支持的渲染器明确记为跳过](probe-YIsQts/heat.lyrx.out/INIT_REPORT.json) |
| [true.qgs](probe-YIsQts/true.qgs) | 对照 | 0 | 2 | 0 | 2 | 1 | [active 从 1 改成 true，少了字段覆盖](probe-YIsQts/true.qgs.out/INIT_REPORT.json) |
| [rule-control.qgs](probe-YIsQts/rule-control.qgs) | 对照 | 0 | 2 | 0 | 0 | 0 | [只改 RuleRenderer 为 RuleBased，恢复 2 个元素](probe-YIsQts/rule-control.qgs.out/INIT_REPORT.json) |
| [option.qgs](probe-YIsQts/option.qgs) | 对照 | 1 | 无 | 无 | 无 | 无 | [只改 prop 为等值 Option，失败且没报告](probe-YIsQts/option.qgs.out/status.json) |
| [graduated.qgs](probe-YIsQts/graduated.qgs) | 对照 | 0 | 1 | 0 | 1 | 1 | [speed 的 10 至 100 只剩 10](probe-YIsQts/graduated.qgs.out/INIT_REPORT.json) |
| [category.qgs](probe-YIsQts/category.qgs) | 对照 | 0 | 1 | 0 | 1 | 1 | [禁用的类别仍生成元素，仅记录 park](probe-YIsQts/category.qgs.out/INIT_REPORT.json) |
| [marker.qgs](probe-YIsQts/marker.qgs) | 对照 | 0 | 1 | 0 | 0 | 0 | [大小 12px 变为 12mm，未保留 0.4 透明度](probe-YIsQts/marker.qgs.out/INIT_REPORT.json) |
| [dash.qgs](probe-YIsQts/dash.qgs) | 对照 | 0 | 1 | 0 | 0 | 0 | [启用自定义虚线，未输出 dash](probe-YIsQts/dash.qgs.out/INIT_REPORT.json) |
| [label.qgs](probe-YIsQts/label.qgs) | 对照 | 0 | 2 | 0 | 0 | 0 | [只见字体和字号，未见字段和文字缓冲](probe-YIsQts/label.qgs.out/INIT_REPORT.json) |

## 验证与复跑

- **格式验证**　28 个输入中 26 个生成的文档通过 lint，包括空草稿。2 个在生成阶段校验失败，均未写出草稿或报告。两次独立运行的 [结果一](probe-YIsQts/results.json) 与 [结果二](probe-B0cVXT/results.json) 相同。
- **设计审查**　已按源文件比对上述语义，发现明确缺口。尚未为具体项目完成九章设计补写。
- **目标验证**　未将草稿反向生成并加载到 ArcGIS Pro 或 QGIS。
- **视觉审查**　未做原生渲染或像素对照。尺寸与颜色结论来自序列化属性比较。[项目验收契约](../../docs/adapter-contracts.md) 要求上述四层结果分别报告。

仓库初始化技能的 12 个测试文件、69 个用例在沙箱外全部通过。[ArcGIS 单测](../../.agents/skills/cartography-init/tests/adapter-arcgis.test.ts#L56) 的唯一值是字符串嵌套数组，[QGIS 样例](../../.agents/skills/cartography-init/fixtures/qgis-rulebased.qgs) 用 RuleBased 和 prop，均未覆盖相应真实结构。首次沙箱运行有两个 pnpm 入口用例失败，未将其计为产品缺陷。

从原仓库根目录复跑，使用本地已安装依赖、已构建的 CLI 及本审查目录。每次生成独立目录。[清单](sources.json) 记录仓库、固定提交、路径和 Git blob。脚本先核对 13 个上游文件，再调用真实 runCli 和 lint。断言固定的是 v0.4.2 的观察值，修复后应更新为预期保真值。

```sh
pnpm --filter @cartographymd/init-skill test
node --import ./packages/cli/node_modules/tsx/dist/loader.mjs .audit/gis/probe.mjs
python3 .audit/gis/check.py
```

[复现脚本](probe.mjs) 生成对照输入与输出。[计数核验](check.py) 默认检查首轮目录，也可传入新目录路径。报告可能含上游样例数据连接信息，分享前应复核。
