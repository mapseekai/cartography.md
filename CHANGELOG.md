# Changelog

All notable changes to cartography.md will be documented here.

中文版：[CHANGELOG.zh-CN.md](CHANGELOG.zh-CN.md)

The format and npm package follow semantic versioning. `0.1` and `0.2.0` were internal drafts that were never published or archived; `0.3.0` is the first public version line.

## 0.4.5 - 2026-12-27

### Repository skills

- Fixed ArcGIS marker sizes and pen widths in simplified styles. The full composition retains the local frame, artwork, and anchor so renderers can apply the transform once.
- Preserved per-layer spacing, effect order, and circular marker paths. Reports distinguish retained parameters from symbols that still need a visual check.
- Fixed QGIS boundary widths and dash presets. Reports now link selective masks to their target layers and retain classification order, grayscale transfer settings, and layout details.

Use the repository's `cartography-init` skill at this tag to regenerate drafts and reports. The npm package provides the CLI and API. The document format remains `0.4.0`.

## 0.4.4 - 2026-12-27

### Repository skills

- Fixed ArcGIS imports where marker artwork could replace a line's stroke or a polygon's fill and create an extra casing. The importer now retains curved marker paths, per-layer offsets, and multipart placement.
- Preserved QGIS pattern origins, clipping, random seeds, and label mask styling. Mask targets, raster contrast limits, and layout coordinates stay in the import report.
- Import reports now distinguish preserved local geometry and paint from parent symbols that still need a visual check. Regenerate drafts and reports to pick up these changes.

The import fixes ship with the repository's `cartography-init` skill. The npm package provides the CLI and API. The document format remains `0.4.0`.

## 0.4.3 - 2026-12-27

### CLI and npm package

- Fixed a range error when validating documents with large symbol collections. The document format remains `0.4.0`.

### Repository skills

- Expanded ArcGIS and QGIS imports to preserve classification conditions, symbol layers, units, opacity and label styling. Added support for QGIS styles, layer definitions and layout templates, plus selected ArcGIS map and archive inputs.
- Added a source inventory and validation results to the import reports. Imports with no usable desktop style now retain diagnostics and stop before writing a draft. Regenerate older reports before running `--check-report`.

## 0.4.2 - 2026-12-27

### Fixed

- Report edits to repeated sections and distinguish empty arrays from empty objects in diffs.
- Preserve headings after code examples and ignore literal references in Markdown. Improve section alias matching and detection of references to typography fields.
- Reject invalid UTF-8 input, unquoted YAML references and malformed RGB values. Keep trailing line breaks significant when resolving tokens.
- Bind SLD rules to the correct symbols and report zoom hints only for zoom expressions.
- Sample across zoom levels before stopping early, report gaps in tile coverage and reject empty TileJSON inputs.

### Tooling

- Updated dependencies and CI. The CLI still supports Node.js 20 and the document format remains `0.4.0`.

## 0.4.1 - 2026-09-12

### Fixed

- Hardened YAML representation checks, Markdown section boundaries, token cycle detection, semantic diff paths, and prototype-safe lookups.
- Preserved ArcGIS CIM color alpha, cross-tile field absence evidence, and documented initializer CLI invocation.

## 0.4.0 - 2026-09-07

### Breaking

- Package and format version become 0.4.0. Consumers must use the new visual semantics; 0.3.0 documents require semantic review and are not automatically upgraded.

### Changed

- Defined body size, per-side casing, outward outlines/halos, stroke width, color precedence, spacing/offset context and compositing opacity.
- Defined stable base expressions, semantic scale substitutions and invariants, role/state responsibilities, explicit combined states and conflict priority.
- Added thematic encoding guidance, authoring and migration guides, adapter contracts, and technical-network/thematic-map examples; revised Quiet Atlas and agent decision order.

### Tooling

- Fixed init dimension grouping, radius-to-diameter conversion, conservative role/state handling, full typography comparison and extension preservation.
- Kept equal-valued semantic tokens separate and reported sharing candidates; moved provenance, statistics and scale facts into reports; emit nine design chapters with evidence-limited TODOs.
- Updated schemas, API docs, version diagnostics and regression coverage.

## 0.3.1-rc.1 - 2026-09-02

### Added

- Added tag-driven npm Trusted Publishing with OIDC, exact-tarball validation, bounded registry verification, and idempotent GitHub prerelease creation.
- Added protected release tags and stable/prerelease channel selection for `latest` and `next`.

### Changed

- Separated the npm/CLI `VERSION` from the `FORMAT_VERSION`, allowing package-only releases while the CARTOGRAPHY.md and JSON Schema contract remains at 0.3.0.

### Fixed

- Hardened manual retry, tag-SHA binding, npm integrity collision handling, historical-tag CI, and npm 12 pack compatibility.

## 0.3.0 - 2026-09-01

### Breaking changes

- Replaced the `tokens` wrapper with root-level `colors`, `typography`, `widths`, `sizes`, `opacities`, `spacing`, `dashes`, and `elements` groups.
- Added `spacing`, `dashes`, and reusable `elements`; MapElement now requires `geometry` and at least one core style property.
- Extended Typography with `fontStyle`, `textTransform`, `fontFeature`, and `fontVariation`; introduced `DashPattern` with even, unit-consistent resolved members.
- Tightened Dimension syntax: core dimensions no longer accept `rem` or `%`.
- Replaced legacy reference paths with root-based references such as `{colors.ink}`; references now support array indexes, forbid metadata roots, and resolve deeply.
- Reduced canonical Markdown chapters from twelve to nine: Overview, Colors, Typography & Labels, Composition & Density, Layering & Depth, Geometry & Symbols, Scale & Generalization, Map Elements, and Do's and Don'ts.
- Made `omitted` objects closed; removed `locale`, `accessibility`, and `extensions` as standard fields. Machine validation of contrast pairs is removed; contrast and inclusive-design guidance belongs in prose.
- Renamed the published schema to `schema/cartography-front-matter.schema.json` with `$id` `urn:cartography-md:schema:front-matter:0.3.0`.
- Added Appendix B conformance coverage for the 0.3.0 format.
- This is a destructive upgrade: no `0.2.0` compatibility layer, field aliases, or legacy rule IDs are retained.

## 0.2.0 - 2026-08-29

### Added

- A self-contained `CARTOGRAPHY.md` format for persistent cartographic visual identity, combining deterministic YAML front matter with prose-first Markdown sections.
- Open design tokens, exact `{path.to.token}` references, declared accessibility contrast pairs, reasoned section omissions, and preservation of unknown extensions.
- Canonical sections for intent, hierarchy, color, typography and labels, geometry and symbols, scale and generalization, composition, interaction states, accessibility, review principles, and Do's and Don'ts.
- A TypeScript parser, Zod schema, generated JSON Schema, document linter, reference resolver, semantic diff, rule catalog, and bundled specification.
- CLI commands `parse`, `lint`, `diff`, `rules`, and `spec`, with structured findings, strict mode, and stable exit codes.
- The independently lintable Quiet Atlas example, bilingual public and normative documentation, and agent workflow guidance.

### Boundaries

- Core validation is restricted to one `CARTOGRAPHY.md` and its deterministic internal relationships.
- Current tasks, data inspection, target-specific production, and output review remain runtime responsibilities outside the core package.
- The package has no target-specific production dependency or compatibility layer for the unreleased `0.1` draft.
