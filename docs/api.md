# TypeScript API

**Package:** `@mapseekai/cartography.md` (`0.4.1`) · **Format:** `0.4.0` · **中文版:** [api.zh-CN.md](api.zh-CN.md)

Parses, validates, resolves references, and compares `CARTOGRAPHY.md` documents. Ordinary document invalidity is returned as structured findings rather than thrown exceptions.

## Import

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

## Public values and functions

| Export | Signature | Purpose |
| --- | --- | --- |
| `VERSION` | `"0.4.1"` | npm package and CLI release version. |
| `FORMAT_VERSION` | `"0.4.0"` | Supported `CARTOGRAPHY.md` front-matter and schema version. |
| `DEFAULT_RULES` | `LintRule[]` | Built-in document rules used by `lint` unless overridden by a custom rule with the same ID. |
| `parseCartography` | `(source: string) => ParsedCartography<CartographyConfig>` | Parse front matter and Markdown sections; return parser findings. |
| `cartographySchema` | Zod schema | Validate a `0.4.0` front-matter object. |
| `lint` | `(source: string, options?: LintOptions) => LintReport` | Run parser checks and document rules against a source string. |
| `lintCartography` | `(source: string, options?: LintOptions) => LintReport` | Alias of `lint`. |
| `lintFile` | `(file: string, options?: LintFileOptions) => Promise<LintReport>` | Read UTF-8 text (or stdin when `file` is `'-'`) and lint it, recording `document.path`. |
| `resolveReferences` | `(frontmatter: unknown) => unknown` | Return a deep copy with exact token references resolved where possible. |
| `diffCartography` | `(beforeSource: string, afterSource: string, options?) => CartographyDiffReport` | Compare parsed front-matter leaf paths, normalized sections, and finding counts. |
| `getSpecification` | `() => string` | Return the bundled normative specification. |
| `getRuleCatalog` | `() => RuleDescriptor[]` | Return a copy of the built-in rule catalog. |

Format `0.4.0` preserves unknown root keys and extensions. Unsupported document versions produce a `schema` finding at `version`—`0.3.0` documents are never upgraded implicitly. See [visual semantics](visual-semantics.md) and [0.3 → 0.4 migration](migrations/0.3-to-0.4.md).

`lintFile` rejects unreadable files and invalid UTF-8 byte sequences, including those read from stdin. A valid UTF-8 BOM reaches the parser and produces a `yaml-bom-prohibited` finding.

`diffCartography` treats empty arrays and empty objects as distinct leaves. If a custom heading occurs more than once, it compares all bodies in document order. Editing, removing or reordering occurrences while keeping the heading reports it once in `sections.modified`.

## `parseCartography(source)`

Rejects prohibited YAML representation features, validates front matter with `cartographySchema`, extracts top-level `##` sections, normalizes recognized headings, and reports duplicate canonical sections.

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

Parser and schema errors are returned in `parsed.findings`.

## `cartographySchema`

Zod structural model for `0.4.0` front matter, aligned with `schema/cartography-front-matter.schema.json` (`$id`: `urn:cartography-md:schema:front-matter:0.4.0`).

```ts
const result = cartographySchema.safeParse({
  version: '0.4.0',
  name: 'Quiet Atlas',
  colors: {ink: '#24303A'},
});
```

The schema is pass-through: unknown root keys are preserved. The linter reports custom root keys via `unknown-root-key` and likely case-only misspellings via `root-key-case-conflict`.

## `lint(source, options?)`

Runs parser checks and the merged rule set, sorts findings, summarizes severities, resolves exact references when the configuration is valid, and computes `valid`.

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

- `strict`: defaults to `false`; when `true`, warnings make `valid` false.
- `maxDocumentBytes`: defaults to `512_000`. This check is advisory and runs after the full input is read; enforce byte or stream limits before passing untrusted input.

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

`valid` is `true` when there are zero errors (and zero warnings in strict mode). `info` findings do not affect validity.

## `resolveReferences(frontmatter)`

Recursively resolves exact root-based references and returns a deep copy without mutating the input.

```ts
const resolved = resolveReferences({
  colors: {ink: '#24303A', label: '{colors.ink}'},
  symbols: {facility: {fallbacks: ['circle', 'square']}},
  choice: '{symbols.facility.fallbacks[0]}',
});
```

Paths require a root segment followed by one or more property or numeric index steps. Metadata roots (`version`, `name`, `description`, `omitted`) are not referenceable. Missing paths, invalid indexes, intermediate references, malformed paths, and cycles stay unresolved here and are reported by `lint`.

## Rule catalog

`getRuleCatalog()` returns these built-in rule IDs and default severities:

- **Errors:** `frontmatter-required`, `frontmatter-unclosed`, `yaml-syntax`, `yaml-bom-prohibited`, `yaml-alias-prohibited`, `yaml-custom-tag-prohibited`, `yaml-merge-key-prohibited`, `yaml-tab-indentation-prohibited`, `yaml-directive-prohibited`, `yaml-document-end-prohibited`, `yaml-non-finite-number-prohibited`, `yaml-non-string-key`, `yaml-reference-unquoted`, `yaml-hex-color-unquoted`, `reference-as-mapping-key`, `schema`, `duplicate-section`, `omitted-sections`, `token-reference`, `color-token`, `known-token-type`, `dash-pattern`, `element-reserved-property`, `resource-limit`, `rule-execution`.
- **Warnings:** `document-size`, `empty-section`, `section-order`, `root-key-case-conflict`, `data-binding-suspicion`.
- **Info:** `missing-sections`, `unknown-root-key`, `empty-token-group`, `unused-token`, `undocumented-element`, `contract-summary`.

## Schema-derived types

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

These aliases are inferred from Zod and do not replace runtime schema validation.
