# TypeScript API

**包：** `@mapseekai/cartography.md`（`0.4.2`） · **格式版本：** `0.4.0` · **English:** [api.md](api.md)

公共 API 用于解析、校验、解析引用并比较 `CARTOGRAPHY.md` 文档。文档校验失败以结构化 finding 返回，不抛出异常。

## 导入

```ts
import {
  DEFAULT_RULES,
  FORMAT_VERSION,
  VERSION,
  cartographySchema,
  diffCartography,
  getRuleCatalog,
  getSpecification,
  lint,
  lintCartography,
  lintFile,
  parseCartography,
  resolveReferences,
  type CartographyConfig,
  type LintOptions,
  type LintReport,
} from '@mapseekai/cartography.md';
```

## 公共值与函数

| 导出 | 签名 | 用途 |
| --- | --- | --- |
| `VERSION` | `"0.4.2"` | npm 包与 CLI 发布版本。 |
| `FORMAT_VERSION` | `"0.4.0"` | 受支持的 `CARTOGRAPHY.md` front matter 与 Schema 版本。 |
| `DEFAULT_RULES` | `LintRule[]` | 内置文档规则；未提供同 ID 自定义规则时由 `lint` 执行。 |
| `parseCartography` | `(source: string) => ParsedCartography<CartographyConfig>` | 解析 front matter 与 Markdown 章节，返回解析诊断。 |
| `cartographySchema` | Zod schema | 校验 `0.4.0` front matter 对象。 |
| `lint` | `(source: string, options?: LintOptions) => LintReport` | 对源码字符串运行解析检查与文档规则。 |
| `lintCartography` | `(source: string, options?: LintOptions) => LintReport` | `lint` 的别名。 |
| `lintFile` | `(file: string, options?: LintFileOptions) => Promise<LintReport>` | 读取 UTF-8 文件（传 `'-'` 时读取标准输入）并校验，在报告中记录 `document.path`。 |
| `resolveReferences` | `(frontmatter: unknown) => unknown` | 返回深拷贝并尽可能解析精确 Token 引用。 |
| `diffCartography` | `(beforeSource: string, afterSource: string, options?) => CartographyDiffReport` | 比较解析后的 front matter 叶子路径、规范化章节与诊断数量。 |
| `getSpecification` | `() => string` | 返回随包提供的规范文本。 |
| `getRuleCatalog` | `() => RuleDescriptor[]` | 返回内置规则目录副本。 |

`0.4.0` 保留未知根键与扩展属性。不支持的文档版本会在 `version` 路径返回 `schema` 诊断，不会隐式升级 `0.3.0` 文档。语义细节见[视觉语义](visual-semantics.md)与 [0.3 → 0.4 迁移说明](migrations/0.3-to-0.4.zh-CN.md)。

文件读取失败，或文件、标准输入含有非法 UTF-8 字节时，`lintFile` 返回的 Promise 会被拒绝。合法编码的 UTF-8 BOM 会保留到解析阶段，触发 `yaml-bom-prohibited` 诊断。

`diffCartography` 将空数组和空对象视为不同的叶子值。同名自定义章节按出现顺序比较所有正文。只要仍保留这个标题，修改、删除或调换其中的章节都会在 `sections.modified` 中报告一次该标题。

## `parseCartography(source)`

拒绝禁止的 YAML 表示层特性，用 `cartographySchema` 校验 front matter，提取顶层 `##` 章节，规范化已识别标题，并报告重复的规范章节。

```ts
const parsed = parseCartography(`---
version: "0.4.0"
name: Quiet Atlas
colors:
  ink: "#24303A"
---

## Overview

Warm paper and restrained ink.
`);

console.log(parsed.config?.name); // Quiet Atlas
console.log(parsed.sections[0]?.canonicalHeading); // Overview
```

解析与 Schema 错误记录在 `parsed.findings` 中。

## `cartographySchema`

`0.4.0` front matter 的 Zod 结构模型，与 `schema/cartography-front-matter.schema.json`（`$id`：`urn:cartography-md:schema:front-matter:0.4.0`）保持一致。

```ts
const result = cartographySchema.safeParse({
  version: '0.4.0',
  name: 'Quiet Atlas',
  colors: {ink: '#24303A'},
});
```

该 Schema 采用 pass-through：未知根键会被保留。Linter 另行通过 `unknown-root-key` 报告自定义根键，通过 `root-key-case-conflict` 报告仅大小写不同的疑似拼写错误。

## `lint(source, options?)`

执行解析检查与合并后的规则集，排序并汇总诊断级别；配置有效时解析精确引用，并计算 `valid`。

```ts
const report = lint(source, {
  sourcePath: 'CARTOGRAPHY.md',
  strict: true,
  maxDocumentBytes: 256_000,
});
```

### `LintOptions`

```ts
interface LintOptions {
  sourcePath?: string;
  strict?: boolean;
  rules?: LintRule[];
  maxDocumentBytes?: number;
}
```

- `strict`：默认 `false`；设为 `true` 时，warning 会使 `valid` 为 `false`。
- `maxDocumentBytes`：默认 `512_000`。该检查属于事后提示，在完整输入读入后才执行；接收不受信任输入前需由调用方先限制字节数或流大小。

### `LintReport`

```ts
interface LintReport {
  valid: boolean;
  strict: boolean;
  findings: Finding[];
  summary: FindingSummary;
  cartography?: CartographyConfig;
  resolved?: unknown;
  sections: string[];
  document: {path?: string; name?: string; version?: string};
}
```

无 error（严格模式下同时无 warning）时 `valid` 为 `true`。`info` 诊断不影响有效性。

## `resolveReferences(frontmatter)`

递归解析精确的根级引用，返回新的深拷贝而不修改输入对象。

```ts
const resolved = resolveReferences({
  colors: {ink: '#24303A', label: '{colors.ink}'},
  symbols: {facility: {fallbacks: ['circle', 'square']}},
  choice: '{symbols.facility.fallbacks[0]}',
});
```

引用路径要求根段后至少跟一个属性名或数字索引。元数据根（`version`、`name`、`description`、`omitted`）不可引用。缺失路径、非法索引、中间引用、畸形路径与循环在此保持未解析，并由 `lint` 报告。

## 规则目录

`getRuleCatalog()` 返回以下内置规则 ID 与默认级别：

- **错误：** `frontmatter-required`、`frontmatter-unclosed`、`yaml-syntax`、`yaml-bom-prohibited`、`yaml-alias-prohibited`、`yaml-custom-tag-prohibited`、`yaml-merge-key-prohibited`、`yaml-tab-indentation-prohibited`、`yaml-directive-prohibited`、`yaml-document-end-prohibited`、`yaml-non-finite-number-prohibited`、`yaml-non-string-key`、`yaml-reference-unquoted`、`yaml-hex-color-unquoted`、`reference-as-mapping-key`、`schema`、`duplicate-section`、`omitted-sections`、`token-reference`、`color-token`、`known-token-type`、`dash-pattern`、`element-reserved-property`、`resource-limit`、`rule-execution`。
- **警告：** `document-size`、`empty-section`、`section-order`、`root-key-case-conflict`、`data-binding-suspicion`。
- **提示：** `missing-sections`、`unknown-root-key`、`empty-token-group`、`unused-token`、`undocumented-element`、`contract-summary`。

## Schema 推导类型

```ts
type TokenReference = string;
type OmittedSection = string | {section: string; reason?: string};
type TypographyToken = TokenReference | {
  fontFamily: string | string[] | TokenReference;
  fontSize: string | TokenReference;
  fontWeight?: number | 'normal' | 'bold' | TokenReference;
  lineHeight?: number | string | TokenReference;
  letterSpacing?: string | TokenReference;
  fontStyle?: string | TokenReference;
  textTransform?: string | TokenReference;
  fontFeature?: string | TokenReference;
  fontVariation?: string | TokenReference;
  [key: string]: unknown;
};
type MapElement = {geometry: string; [key: string]: unknown};
interface CartographyConfig {
  version: '0.4.0';
  name: string;
  description?: string;
  omitted?: OmittedSection[];
  colors?: Record<string, string>;
  typography?: Record<string, TypographyToken>;
  widths?: Record<string, string>;
  sizes?: Record<string, string>;
  opacities?: Record<string, number | TokenReference>;
  spacing?: Record<string, string>;
  dashes?: Record<string, string[] | TokenReference>;
  elements?: Record<string, MapElement>;
  [key: string]: unknown;
}
```

以上类型别名由 Zod 推导，不替代运行时 Schema 校验。
