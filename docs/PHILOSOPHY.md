# Philosophy

cartography.md treats a map design system as persistent visual identity, not a one-off production recipe. A `CARTOGRAPHY.md` should stay useful when the task, dataset, toolchain, and target renderer change.

中文版：[PHILOSOPHY.zh-CN.md](PHILOSOPHY.zh-CN.md)

## Prose carries the design

Cartographic judgment cannot be reduced to a property list. The Markdown body defines the visual world: what feels quiet or urgent, what earns attention, how density is controlled, which tradeoffs protect legibility, and what must never erode the family character.

Generic adjectives do not guide decisions. "Clean and modern" tells an agent almost nothing; "warm paper, pale water, economical ink, and generous label spacing" establishes constraints it can act on.

## Tokens provide stable context

Tokens record exact values where precision and reuse matter: colors, typography, widths, sizes, opacities, spacing, and dash rhythms. They keep prose anchored to a shared vocabulary and prevent small values from drifting across repeated applications.

Token values and meanings stay stable across tasks and renderers. Scale guidance may select another declared token, toggle visibility, or simplify geometry, but it never redefines an existing token. Every reference must resolve inside the same document without changing type; when a token and prose contradict in a machine-checkable way, the token is authoritative and the contradiction should be reported.

## Elements compose tokens into components

Elements assemble tokens into reusable cartographic components—primary line, context label, quiet area. `family`, `role`, and `state` keep coordinated variants together without inventing ad-hoc names.

Elements express design intent only. They never store dataset fields, layer IDs, or renderer properties; binding to real data and renderers belongs in external data profiles and adapters, decided per task and per target.

## Identity survives changing content

A durable design system specifies relationships rather than today's inventory. It defines which semantic roles are quiet, contextual, focal, selected, or alarming without naming current fields or object lists.

Adaptation for a specific dataset or target is not a rewrite of the design system. When a target requires a substitution, report the rationale and semantic loss on that output; do not silently turn task-specific workarounds into permanent rules in `CARTOGRAPHY.md`.

## Hierarchy is the organizing principle

Background, context, subject, focus, and critical state must remain distinguishable through coordinated contrast, weight, size, spacing, and texture. If everything is emphasized, nothing is.

Describe composition and layering as durable relationships: what yields first when density climbs, and what must keep breathing room.

## Scale is progressive disclosure

Describe scale behavior through reading stages—overview, regional, local, detail—rather than renderer-specific zoom thresholds. Broad views preserve spatial structure; closer views reveal local detail while keeping the same visual hierarchy and identity.

## States preserve underlying meaning

Hover, selection, alert, and invalid states must remain distinguishable without erasing an object's base role or hiding nearby context. When meaning is critical, pair hue with redundant channels—shape, outline, pattern, weight, placement, or text—so alerts never collapse into selection.

## Inclusive design is a design constraint

Contrast and inclusive-design guidance live in prose rather than a schema checklist, because redundant encodings, small-size legibility, density tolerance, and critical-state treatment exceed what document linting can verify. State target contrast ratios, non-hue fallbacks, and degradation rules in prose, and evaluate rendered outputs in their real context.

## Preserve what the core does not understand

Custom root fields and unknown properties sit alongside the standard vocabulary without a special extension wrapper. Parsers and tools must preserve unrecognized content rather than dropping it silently; suspected case-only misspellings of standard keys receive warnings.

## Validate only deterministic internal facts

Core validation is strictly document-scoped: restricted YAML syntax, front-matter schema, section structure, reference resolution, resolved types, and declared omissions. It does not judge prose quality, data accuracy, task fit, or rendered output. Keeping that boundary explicit separates automated checks from design and visual review.
