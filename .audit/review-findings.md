# cartography.md 0.4.1 代码审查与依赖升级验证（2026-12-26）

2026-12-26 · 基线 [7396599](https://github.com/mapseekai/cartography.md/commit/73965994ae50ef89e1fb255beff407a955372f38) · 包 0.4.1 · 文档格式 0.4.0 · 本地 macOS ARM64

**R01–R15 已在本地修复。** 用原始输入重放，修复前 15 组均可复现，修复后 0 组。共新增 66 项回归测试。以下保留修复前的触发条件和验收标准，便于后续核对。

## 修复验收

**文档比较和校验**　同名章节第一处改动现在会在 `sections.modified` 中返回 `Custom`，空对象变为空数组也会报告。Markdown 代码块中的注释不再隐藏后续标题。独立复核补测了列表内制表符和以 `2.` 开头的跨行代码。前者现能识别第 5、7 行标题，后者不会误报断链。已核对已注册的 Unicode 别名、YAML 标量与文档结束符、引用换行、RGB 语法和排版子字段。文件与标准输入含非法 UTF-8 时，CLI 都返回退出码 2。

**样式导入和数据画像**　两条未命名 SLD 规则分别绑定到 `unnamed-rule` 和 `unnamed-rule-2`。人口插值不再产生级别提示，字段推断示例只保留 `radius`。本地瓦片样例在 10 次请求内覆盖 z4、z12，读出 `land` 和 `poi`。空 TileJSON 会被拒绝，全空瓦片会留下 `zoom-unobserved`。

**回归测试**　Node 22.14.0、24.24.0 和 26.15.1 各自在全新副本冻结安装，分项通过 467 项测试（CLI 239、数据画像 151、初始化 69、发布 8），以及 schema、类型、构建、包内容和示例检查。高负载下默认命令曾超时，复验时限制并发并将 Vitest 默认单项超时临时调到 60 秒。初始化工具的两个显式 30 秒用例在 Node 22、26 上串行复跑通过，26 直接调用了同版 pnpm 12.31.0 可执行文件。仓库中的测试时限保持原样。

**安装包**　从当前工作区打包，在独立目录安装后，用 Node 20.0.0、20.20.2、22.14.0、24.24.0 和 26.15.1 验证了两个命令入口、5 个公共导出、3 个示例及关键修复。严格的 TypeScript 消费端检查通过。

**Oxlint 复验**　上轮的 507 条警告已清零。使用 Oxlint 1.99.0、相同配置、相同 27 个 TypeScript 文件和 229 条规则，开启类型检查并按警告即失败运行，结果为 0 错误、0 警告。未关闭规则，也未添加忽略注释。这一结论只覆盖本次检查的 27 个文件。

**行为核对**　480 组采样配置的请求顺序和结果与修改前一致。独立复核发现重构中同步打开文件失败会被额外重试，已恢复为 1 次请求并报告 `tile-file-read-failed`。原先合并验证的 3 个响应取消场景分别执行，另加 1 个文件错误回归测试。

**最终验证**　macOS ARM64、Node 22.23.1 上默认 `pnpm check` 一次通过，合计 470 项（CLI 239、数据画像 154、初始化 69、发布 8）。原 15 组回放结果和修复后逐字节一致。源码在没有构建产物时可运行，安装包在 Node 20.0.0 和 22.23.1 通过入口和示例检查。本轮未重跑 Node 24、26 或远端 Linux CI。未提交、推送或发布。

[Oxlint 检查范围](ox/files) · [检查配置](oxlintrc.jsonc) · [修复前](ox/before.json) · [修复后](ox/final.json) · [默认检查](ox/check.log) · [验收记录](oxlint-fixes.tsv)

使用 Oxlint 1.99.0 和 oxlint-tsgolint 7.1.2000，在仓库根目录复查本轮文件。

```sh
oxlint -c .audit/oxlintrc.jsonc --type-aware --no-ignore --deny-warnings $(cat .audit/ox/files)
```

[修复前](before-fixes.json) · [修复后](repaired-final.json) · [修复记录](review-fixes.tsv) · [边界复现](fix-boundaries-red.log) · [边界回归](fix-boundaries-green.log) · [打包安装](fix-consumer.log)

[Node 22](fix-verified-22.14.0.log) · [Node 22 补测](fix-finish-22.14.0.log) · [Node 24](fix-verified-24.24.0.log) · [Node 26](fix-verified-26.15.1.log) · [Node 26 补测](fix-native-26.15.1.log)

在独立目录还原基线并冻结安装，分别构建两版 CLI。对同一批输入比较 CLI、API、样式报告和数据画像的观察结果。15 组输出逐字节相同。分组依据是相关行为和修复位置，优先级为本次审查建议。未向 Linear 提交工单。

## 修复前的 4 组高优先级问题

### R01 · 高 · 同名章节的改动会在比较结果中消失

两个文档各有两个合法的 `## Custom`。只把第一节的 X 改为 Z，第二节保留 Y。两个文档都通过校验，`sections.modified` 仍为空。另一个样例把 `custom` 从空对象改为空数组，`values` 的三个列表也都为空。

按标题建对象时，后面的正文覆盖了前面的正文。展开叶子时，空数组和空对象都没有留下路径。靠 diff 审核变更的工具会漏掉实际修改。

**验收建议**　按标题保留有序正文列表。第一节被修改、删除或两节互换均应看见差异。单独约定空容器的比较方式，建议把空容器记作叶子，使两种类型可以区分。

[diff.ts L18](/Users/zhang/code/cartography.md/packages/cli/src/linter/diff.ts:18) · [object.ts L92](/Users/zhang/code/cartography.md/packages/cli/src/utils/object.ts:92) · [api.md L42](/Users/zhang/code/cartography.md/docs/api.md:42)

### R02 · 高 · 代码示例中的 HTML 注释起始符会让后续章节消失

在 HTML 围栏代码内单独写 `<!--`，闭合围栏后再写两个 `## Overview`。结果为 `sections=[]`、`valid=true`。另一例同时写 `omitted: [Colors]` 和 `## Colors <!-- note -->` 也通过。

扫描器先修改跨行注释状态，再判断是否处于围栏内。只要标题行里出现注释，该行还会被整体跳过。重复章节和省略声明冲突都可能漏报。

**验收建议**　在已有围栏内只识别结束标记。标题中仅屏蔽注释范围，保留可见标题。上述样例应分别报重复章节和省略声明冲突，真实注释里的标题应保持不可见。

[markdown.ts L156](/Users/zhang/code/cartography.md/packages/cli/src/parser/markdown.ts:156) · [spec.md L1049](/Users/zhang/code/cartography.md/docs/spec.md:1049)

### R03 · 高 · 两个未命名的 SLD 规则共用了第二个符号

用两条没有 `Name` 的规则表示蓝色河流和红色道路。生成结果里有两个独立符号，但 `INIT_REPORT.json` 中 river 和 road 的过滤器都指向 `unnamed-rule-2`。

导入器复用了默认显示名，合并时用显示名做映射键，第二条覆盖第一条。后续按报告恢复样式时，河流可能套用道路的符号。

**验收建议**　用来源、规则序号和符号序号维护关联。验证无名规则、同名规则和一条规则下多个符号，确保 river 和 road 分别指回蓝线和红线。

[sld.ts L42](/Users/zhang/code/cartography.md/.agents/skills/cartography-init/src/adapters/sld.ts:42) · [consolidate.ts L112](/Users/zhang/code/cartography.md/.agents/skills/cartography-init/src/consolidate.ts:112) · [report.ts L50](/Users/zhang/code/cartography.md/.agents/skills/cartography-init/src/report.ts:50)

### R04 · 高 · 跨级别采样在读取高缩放级别前就会停止

准备 18 个本地 MVT，z4 的 9 个仅有 land，z12 的 9 个仅有 poi。范围覆盖全球，预算 24 次。联合采样仅读取 9 个 z4 文件，就以 `structure-stable` 停止，`unresolved=[]`，结果只含 land。单独运行 z12 能读到 poi。

候选坐标按缩放级别排序，稳定性却跨所有级别共用。使用并发读取的测试替身时，12 个请求里也只有 9 个结果被解码。用户会拿到缺少高缩放图层的数据画像。

**验收建议**　预算允许时先轮流覆盖每个请求级别，再判断是否稳定。上述样例要保留 land 和 poi。受预算、读取错误或提前停止影响时，报告要指出哪些级别未覆盖。

[sampling.ts L176](/Users/zhang/code/cartography.md/.agents/skills/data-profile/src/sampling.ts:176) · [sampling.ts L691](/Users/zhang/code/cartography.md/.agents/skills/data-profile/src/sampling.ts:691) · [sampling.ts L751](/Users/zhang/code/cartography.md/.agents/skills/data-profile/src/sampling.ts:751) · [SKILL.md L42](/Users/zhang/code/cartography.md/.agents/skills/data-profile/SKILL.md:42)

## 影响校验与报告准确性的 10 组问题

### R05 · 中 · 引用块和跨行代码里的字面量被当成真实引用

把 `{colors.bad}` 写在引用块内的围栏代码里，或放在跨两行的行内代码中。两种文档都被判无效。

按行遮盖代码时遗漏了引用块前缀和跨行状态。示例文档会收到错误的断链提示。

**验收建议**　按 Markdown 容器与代码跨度识别字面量，保留原行号。只有把该文本移回普通段落后才应报断链。

[markdown.ts L85](/Users/zhang/code/cartography.md/packages/cli/src/parser/markdown.ts:85) · [spec.md L1006](/Users/zhang/code/cartography.md/docs/spec.md:1006)

### R06 · 中 · 标题别名和省略声明的 Unicode 处理不完整

`omitted` 使用 `Do’s and Don’ts` 会被拒绝。相同标题与 `Dos and Donts` 并列却未报重复。把零宽空格 U+200B 插到 Colors 中也能漏过省略声明冲突。

正则重复写入 ASCII 撇号，未匹配两种弯撇号。仅进行 NFKC 和小写转换也遗漏了默认可忽略字符。

**验收建议**　标题、别名和 `omitted` 共用 §11.3 的规范化流程。验证 U+2018、U+2019、U+02BC 及默认可忽略字符，同时保持 YAML 键名大小写敏感。

[sections.ts L32](/Users/zhang/code/cartography.md/packages/cli/src/parser/sections.ts:32) · [spec.md L1078](/Users/zhang/code/cartography.md/docs/spec.md:1078)

### R07 · 中 · YAML 的引用和文档结束标记检查有漏报和误报

用 `|-` 块标量把 `{colors.ink}` 赋给 `colors.copy`，未按规定加引号却通过。`... # end` 也通过。反过来，`custom: {flag}` 被报为未加引号的引用，而 flag 不符合含两段以上路径的引用语法。

当前逻辑按单行完全匹配结束标记，并把只有一个空值键的流式映射一概判作引用。它没有核对引用标量的表示样式。

**验收建议**　按节点样式判断单引号和双引号，用完整路径语法区分引用与普通映射，识别带注释的结束标记。验证三个反例，并保留带引号的正常引用。

[parse.ts L27](/Users/zhang/code/cartography.md/packages/cli/src/parser/parse.ts:27) · [parse.ts L68](/Users/zhang/code/cartography.md/packages/cli/src/parser/parse.ts:68) · [spec.md L168](/Users/zhang/code/cartography.md/docs/spec.md:168) · [spec.md L970](/Users/zhang/code/cartography.md/docs/spec.md:970)

### R08 · 中 · 带尾随换行的引用会被改写为目标值

为 `colors.ink` 设值 red，给 `custom.marker` 传入带尾随换行的 `"{colors.ink}\n"`。校验通过，解析后的值变成 `red`。

引用匹配前调用了 `trim()`，丢失了用于判断完整匹配的信息。扩展值可能被静默替换，违反规范用例 V43。

**验收建议**　在原始标量上做完整匹配。仅在识别非法候选时检查去掉空白的副本。上述输入应报错且不能解析为 red，精确引用仍可正常解析。

[object.ts L25](/Users/zhang/code/cartography.md/packages/cli/src/utils/object.ts:25) · [document.ts L186](/Users/zhang/code/cartography.md/packages/cli/src/linter/rules/document.ts:186) · [spec.md L2482](/Users/zhang/code/cartography.md/docs/spec.md:2482)

### R09 · 中 · 不符合 CSS Color 4 的 RGB 语法仍能通过

`rgb(1 2 3 4)` 和 `rgb(1, 2 3)` 均被判为合法颜色。

语义检查依赖颜色库能否构造对象，未严格核对通道和分隔符。下游样式引擎可能拒绝这些值。依据为 [W3C 的 RGB 函数语法](https://www.w3.org/TR/css-color-4/#rgb-functions)。

**验收建议**　拒绝这两种输入，同时接受 `rgb(1 2 3 / 0.5)` 与 `rgb(1, 2, 3)`。为两套合法语法各保留独立正例。

[color.ts L4](/Users/zhang/code/cartography.md/packages/cli/src/utils/color.ts:4) · [spec.md L403](/Users/zhang/code/cartography.md/docs/spec.md:403)

### R10 · 中 · 非法 UTF-8 字节被替换后校验仍返回成功

在 `description` 值 abc 之后追加字节 `0xff`。对同一份原始字节运行文件校验和 `lint -`，两个进程都以 0 退出，输出值被改为 `abc�`。

文件和标准输入都采用容错解码。字符被替换后，文档检查已经无法判断输入是否合法，损坏的数据仍可通过。

**验收建议**　两种入口共用严格解码逻辑。非法字节应产生可读错误并以非零状态退出。合法的 U+FFFD 字符应保留，原有 BOM 检查仍应有效。

[io.ts L14](/Users/zhang/code/cartography.md/packages/cli/src/utils/io.ts:14) · [spec.md L157](/Users/zhang/code/cartography.md/docs/spec.md:157)

### R11 · 中 · 空 TileJSON 被当成有效数据源

仅提供内容为 `{}` 的 TileJSON，生成器成功返回了带有声明证据的 `default` 数据源。

发现阶段在读到实际声明之前就创建了数据源，后续又把存在数据源当成有证据。无内容的输入因而能生成看似可用的画像。

**验收建议**　至少提取到一项有意义的声明才视为可用。单独的空输入应失败且不写文件，混合输入应保留其他有效证据和这次发现失败的原因。

[tilejson.ts L119](/Users/zhang/code/cartography.md/.agents/skills/data-profile/src/tilejson.ts:119) · [generate.ts L56](/Users/zhang/code/cartography.md/.agents/skills/data-profile/src/generate.ts:56) · [SKILL.md L44](/Users/zhang/code/cartography.md/.agents/skills/data-profile/SKILL.md:44)

### R12 · 中 · 全空瓦片没有留下覆盖缺口

只读取一个 z0 的空 MVT。结果有 `decoded=1`、`empty=1`，但 `unresolved=[]`。

覆盖检查只判断证据类型，成功解码一次就满足了该条件。使用者无法从待确认事项看出本次没有观测到任何要素。

**验收建议**　保留空瓦片的采样统计，另外记录全部为空的覆盖缺口。增加空、非空和混合样本的对照测试。

[generate.ts L138](/Users/zhang/code/cartography.md/.agents/skills/data-profile/src/generate.ts:138) · [generate.ts L219](/Users/zhang/code/cartography.md/.agents/skills/data-profile/src/generate.ts:219) · [SKILL.md L110](/Users/zhang/code/cartography.md/.agents/skills/data-profile/SKILL.md:110)

### R13 · 中 · 人口插值被报告成地图缩放级别，且出现两次

线宽按 population 从 100 到 5000 插值。生成报告出现两条相同提示，称 zoom 100 时线宽 1px、zoom 5000 时为 4px。

提取逻辑把数字停靠点直接当成缩放级别，同时在全局和元素级记录同一条事实。数据驱动样式因此会给出错误的比例尺建议。参见 [MapLibre 插值表达式](https://maplibre.org/maplibre-style-spec/expressions/#interpolate)。

**验收建议**　仅对以 zoom 为输入的表达式生成缩放提示，输出单位随样式属性决定。对同一来源只报告一次，保留人口插值的原始含义或标记待确认。

[style-json.ts L175](/Users/zhang/code/cartography.md/.agents/skills/cartography-init/src/adapters/style-json.ts:175) · [report.ts L55](/Users/zhang/code/cartography.md/.agents/skills/cartography-init/src/report.ts:55)

### R14 · 中 · 样式推断引入了两个不存在的要素字段

对同一图层使用旧式几何类型过滤、读取字面量对象的 color 和读取要素的 radius。发现结果含 `$type`、`color`、`radius`。实际只读取了要素字段 radius。

收集器没有区分内建几何键、显式传入的对象和要素本身。依据见 [MapLibre 旧式过滤器](https://maplibre.org/maplibre-style-spec/deprecations/) 和 [get 表达式](https://maplibre.org/maplibre-style-spec/expressions/#get)。

**验收建议**　过滤旧语法中的特殊键，区分 get 和 has 的对象来源。此样例只能产生 radius，仍需递归提取显式对象表达式中真正用到的要素字段。

[style.ts L69](/Users/zhang/code/cartography.md/.agents/skills/data-profile/src/style.ts:69) · [style.ts L119](/Users/zhang/code/cartography.md/.agents/skills/data-profile/src/style.ts:119)

## 影响提示准确性的 1 组问题

### R15 · 低 · 使用排版子字段后，父 Token 仍被提示未使用

正文引用 `{typography.body.fontSize}` 后校验通过，`unused-token` 仍列出 `typography.body`。

规则以整条引用路径匹配两段式 Token 名。该提示不会改变退出码，但可能诱导维护者删除仍在使用的排版定义。

**验收建议**　以解析后的组名和第一个键统计使用情况。子字段引用应计入父 Token，同时保留对真正未使用项的提示。

[cartography.ts L180](/Users/zhang/code/cartography.md/packages/cli/src/linter/rules/cartography.ts:180)

## 升级带来的变化

核对了 4 个工作区清单的 24 项外部直接依赖声明，去重后为 16 个包。12 个升级，4 个原本已是 npm latest。更新了 pnpm、锁文件、发布流程的 npm 和 5 个 GitHub Actions。传递依赖按上游允许的范围解析，保留内部工作区链接。没有改包版本和格式版本。

**开发环境**　Node 22 从 22.14 起，另支持 24.x 和 26 及以上。Node 22.12 实测会在加载 SQLite 原生模块时崩溃，22.14 已通过实际查询与全部测试。依据见 [原生模块构建配置](https://github.com/WiseLibs/better-sqlite3/blob/v13.2.0/binding.gyp#L20) 和 [Node-API 版本表](https://nodejs.org/api/n-api.html#node-api-version-matrix)。CLI 用户仍可使用 Node 20。

**使用差异**　pnpm 12 的内置命令占用了 profile，需显式使用 `run profile`。npm 12 更改了打包结果的 JSON 结构，检查脚本已兼容两种结构。citty 升级后重复传 `--strict` 会返回布尔值，重复传 `--format=json --format=text` 时会输出文本。依赖旧行为的脚本应只传一次选项。

## 依赖升级验证（修复前）

升级前 400 项测试通过。新增 spec 标准输出和文件输出的回归测试后，Node 22.14.0、24.24.0、26.15.1 的全新副本均通过冻结安装、类型检查、构建、CLI 190 项、数据画像 139 项、初始化 64 项、发布逻辑 8 项、包检查和示例校验。复现脚本与这 401 项测试分开执行。

把实际打包的 tgz 装入独立目录后，Node 20.0.0、20.20.2、22.14.0、24.24.0 和 26.15.1 都能运行两个命令入口、加载 5 个公共导出并校验 3 份示例。TypeScript 5.9.3 和 7.1.2 在开启 strict 且关闭 skipLibCheck 时都能编译消费端示例。

额外对改动的 5 个 TS/MJS 文件执行类型感知的 Oxlint。原有两处测试错误已清理，仍有 120 条既有警告。GitNexus 对未索引的测试辅助函数无法给出完整调用关系，另用本地命令和打包实测核对。没有运行远端 Linux Actions、提交、推送或发布。

## 本地复现与证据

从仓库根目录运行以下命令，输出中 `problem: true` 表示行为仍能复现。脚本使用生成的临时 MVT 和内存样例，无须访问真实地图服务。JSON 的 `observed` 字段保留了各个子用例的实际结果。

```sh
pnpm install --frozen-lockfile
pnpm build
node --import ./packages/cli/node_modules/tsx/dist/loader.mjs .audit/review-cases.mjs
```

[复现脚本](review-cases.mjs) · [基线输出](observations-before.json) · [升级后输出](observations.json) · [内容一致性](comparison.log) · [版本对照](resolutions.log) · [重复参数](repeated-flags.log)

[Node 22](confirmed-22.14.0.log) · [Node 24](confirmed-24.24.0.log) · [Node 26](confirmed-26.15.1.log) · [安装包实测](consumer.log) · [消费端类型检查](consumer-types.log) · [决策和更正记录](review-upgrade.tsv)
