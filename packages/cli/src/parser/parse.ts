import {isAlias, isMap, isScalar, LineCounter, parseDocument, visit, type Document} from 'yaml';
import {cartographySchema, RESERVED_ELEMENT_PROPERTIES, type CartographyConfig} from '#core/schema/cartography';
import type {Finding, MarkdownSection, ParsedCartography} from '#core/model/types';
import {exactTokenReference, isRecord, validReferencePath, walkObject} from '#core/utils/object';
import {scanTopLevelSections} from './markdown.js';
import {canonicalSectionName} from './sections.js';
import {FORMAT_VERSION} from '#core/version';

const RESERVED_ELEMENT_PROPERTY_SET: Record<string, true> = Object.fromEntries(
  RESERVED_ELEMENT_PROPERTIES.map((name) => [name, true]),
);

function errorFinding(ruleId: string, message: string, line?: number): Finding {
  const finding: Finding = {ruleId, severity: 'error', message};
  if (line) finding.line = line;
  return finding;
}

/** Line-level representation checks for the deterministic YAML profile (§4). */
function checkYamlLines(yamlSource: string, findings: Finding[]): void {
  for (const [index, line] of yamlSource.split('\n').entries()) {
    const lineNumber = index + 2;
    if (/^[ \t]*\t/.test(line)) {
      findings.push(errorFinding('yaml-tab-indentation-prohibited', 'Tab indentation is not permitted in front matter.', lineNumber));
    }
    if (/^%(?:YAML|TAG)\b/.test(line)) {
      findings.push(errorFinding('yaml-directive-prohibited', 'YAML directives are not permitted.', lineNumber));
    }
    if (/^\.\.\.(?:[ \t]|$)/.test(line)) {
      findings.push(errorFinding('yaml-document-end-prohibited', 'YAML document end markers are not permitted.', lineNumber));
    }
  }
}

/** Check YAML nodes so syntax-like text in strings and comments stays literal. */
function checkYamlKeys(document: Document, findings: Finding[], lineCounter: LineCounter): void {
  function lineOf(range: readonly number[] | null | undefined): number | undefined {
    if (range && typeof range[0] === 'number') return lineCounter.linePos(range[0]).line + 1;
  }

  visit(document, {
    Pair(_, pair) {
      const key = pair.key;
      if (!key) {
        findings.push(errorFinding('yaml-non-string-key', 'Every mapping key must be a non-empty string.'));
        return;
      }
      if (!isScalar(key) || typeof key.value !== 'string' || !/\P{White_Space}/u.test(key.value)) {
        findings.push(errorFinding('yaml-non-string-key', 'Every mapping key must be a non-empty string.'));
        return;
      }
      if (/^\{[\s\S]*\}$/.test(key.value.trim())) {
        findings.push(errorFinding('reference-as-mapping-key', 'Token references are not allowed as mapping keys.'));
      }
      const line = lineOf(key.range);
      if (key.type === 'PLAIN' && key.value === '<<') {
        findings.push(errorFinding('yaml-merge-key-prohibited', 'YAML merge keys are not permitted.', line));
      }
      const value = pair.value;
      if (isScalar(value) && value.source === '' && /^[0-9A-Fa-f]{3,8}(?:[ \t]*(?:#.*)?)$/.test(value.comment ?? '') &&
          value.range && lineCounter.linePos(value.range[0]).line + 1 === line) {
        findings.push(errorFinding('yaml-hex-color-unquoted', 'Hex colors beginning with # must be quoted.', line));
      }
    },
    Node(_, node) {
      const line = lineOf(node.range);
      if (isAlias(node) || ('anchor' in node && typeof node.anchor !== 'undefined')) {
        findings.push(errorFinding('yaml-alias-prohibited', 'YAML anchors and aliases are not permitted.', line));
      }
      if (typeof node.tag !== 'undefined') {
        findings.push(errorFinding('yaml-custom-tag-prohibited', 'YAML tags are not permitted.', line));
      }
      // An unquoted `{path.to.token}` parses as a single-pair flow mapping with a null value.
      const pair = isMap(node) && node.flow && node.items.length === 1 ? node.items[0] : null;
      const flowReference = pair && (pair.value === null || typeof pair.value === 'undefined') && isScalar(pair.key) && pair.key.type === 'PLAIN' &&
        typeof pair.key.value === 'string' && validReferencePath(pair.key.value);
      const unquotedScalar = isScalar(node) && node.type !== 'QUOTE_SINGLE' && node.type !== 'QUOTE_DOUBLE' &&
        exactTokenReference(node.value);
      if (flowReference || unquotedScalar) {
        findings.push(errorFinding('yaml-reference-unquoted', 'Token references must be quoted YAML strings.', line));
      }
    },
  });
}

function validateFrontmatter(raw: unknown, findings: Finding[]): CartographyConfig | undefined {
  if (typeof raw === 'undefined') return;
  if (!isRecord(raw)) {
    findings.push(errorFinding('yaml-syntax', 'Front matter must parse to a single mapping.'));
  }
  for (const entry of walkObject(raw)) {
    if (typeof entry.value === 'number' && !Number.isFinite(entry.value)) {
      findings.push(errorFinding('yaml-non-finite-number-prohibited', 'Non-finite numbers are not permitted.'));
    }
  }

  const result = cartographySchema.safeParse(raw);
  if (result.success) return result.data;
  for (const issue of result.error.issues) {
    const path = issue.path.length > 0 ? issue.path.join('.') : '$';
    if (path === 'version') {
      findings.push({ruleId: 'schema', severity: 'error', path,
        message: `Unsupported format version. Expected ${FORMAT_VERSION}; older documents require semantic migration, not just a version edit.`});
      continue;
    }
    const lastKey = issue.path[issue.path.length - 1];
    // Exact reserved MapElement property names are rejected by the schema;
    // re-tag them with the dedicated boundary diagnostic for clarity (§9.5).
    if (issue.path[0] === 'elements' && typeof lastKey === 'string' && Object.hasOwn(RESERVED_ELEMENT_PROPERTY_SET, lastKey)) {
      findings.push({
        ruleId: 'element-reserved-property',
        severity: 'error',
        path,
        message: `The MapElement property "${lastKey}" is a reserved data-binding property name.`,
      });
      continue;
    }
    findings.push({ruleId: 'schema', severity: 'error', path, message: issue.message});
  }
}

export function parseCartography(source: string): ParsedCartography<CartographyConfig> {
  const findings: Finding[] = [];
  const bom = source.startsWith('\uFEFF');
  const normalized = source.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
  if (bom) {
    findings.push(errorFinding('yaml-bom-prohibited', 'A UTF-8 BOM is not permitted.'));
  }
  let rawFrontmatter: unknown;
  const lines = normalized.split('\n');

  if (lines[0] !== '---') {
    return {
      source: normalized,
      rawFrontmatter,
      body: normalized,
      bodyStartLine: 1,
      findings: [
        ...findings,
        errorFinding('frontmatter-required', 'The document must begin with an exact front matter delimiter.', 1),
      ],
      sections: [],
    };
  }

  const closeIndex = lines.slice(1).findIndex((line) => line === '---');
  if (closeIndex < 0) {
    return {
      source: normalized,
      rawFrontmatter,
      body: '',
      bodyStartLine: 1,
      findings: [
        ...findings,
        errorFinding('frontmatter-unclosed', 'The front matter opening delimiter has no matching closing delimiter.', 1),
      ],
      sections: [],
    };
  }

  const closing = closeIndex + 1;
  const yamlSource = lines.slice(1, closing).join('\n');
  const body = lines.slice(closing + 1).join('\n');

  checkYamlLines(yamlSource, findings);

  // The yaml package defaults to the YAML 1.2 core schema: timestamps and
  // YAML 1.1 booleans stay strings, matching the restricted profile in §4.
  const lineCounter = new LineCounter();
  const document = parseDocument(yamlSource, {prettyErrors: true, uniqueKeys: true, lineCounter});
  for (const error of document.errors) {
    const start = error.linePos && error.linePos[0];
    findings.push(errorFinding('yaml-syntax', error.message, start && start.line + 1));
  }

  checkYamlKeys(document, findings, lineCounter);

  try {
    rawFrontmatter = document.toJS({maxAliasCount: 0});
  } catch (error) {
    findings.push(errorFinding('yaml-alias-prohibited', error instanceof Error ? error.message : String(error)));
  }

  const config = validateFrontmatter(rawFrontmatter, findings);
  const sections: MarkdownSection[] = scanTopLevelSections(body, closing + 1).map((item) => ({
    heading: item.heading,
    canonicalHeading: canonicalSectionName(item.heading) ?? item.heading,
    line: item.line,
    body: item.body,
  }));

  const seen = new Set<string>();
  for (const section of sections) {
    const canonical = canonicalSectionName(section.heading);
    if (!canonical) continue;
    if (seen.has(canonical)) {
      findings.push(errorFinding('duplicate-section', `The standard section "${canonical}" appears more than once.`, section.line));
    }
    seen.add(canonical);
  }

  const parsed: ParsedCartography<CartographyConfig> = {
    source: normalized,
    rawFrontmatter,
    body,
    bodyStartLine: closing + 2,
    sections,
    findings,
  };
  if (config) parsed.config = config;
  return parsed;
}
