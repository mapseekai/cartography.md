import type {CartographyDiffReport, DiffBucket, LintOptions, MarkdownSection} from '#core/model/types';
import {parseCartography} from '#core/parser/parse';
import {flattenLeaves, stableStringify} from '#core/utils/object';
import {lint} from './index.js';

function compareRecords(before: Record<string, unknown>, after: Record<string, unknown>): DiffBucket {
  const beforeKeys = new Set(Object.keys(before));
  const afterKeys = new Set(Object.keys(after));
  return {
    added: [...afterKeys].filter((key) => !beforeKeys.has(key)).toSorted(),
    removed: [...beforeKeys].filter((key) => !afterKeys.has(key)).toSorted(),
    modified: [...beforeKeys]
      .filter((key) => afterKeys.has(key) && stableStringify(before[key]) !== stableStringify(after[key]))
      .toSorted(),
  };
}

function sectionRecord(sections: MarkdownSection[]): Record<string, string[]> {
  const bodies: Record<string, string[]> = Object.create(null);
  for (const {canonicalHeading, body} of sections) {
    (bodies[canonicalHeading] ??= []).push(body);
  }
  return bodies;
}

export function diffCartography(
  beforeSource: string,
  afterSource: string,
  options: {before?: LintOptions; after?: LintOptions} = {},
): CartographyDiffReport {
  const beforeParsed = parseCartography(beforeSource);
  const afterParsed = parseCartography(afterSource);
  const beforeValues = beforeParsed.config ? flattenLeaves(beforeParsed.config) : {};
  const afterValues = afterParsed.config ? flattenLeaves(afterParsed.config) : {};
  const beforeReport = lint(beforeSource, options.before);
  const afterReport = lint(afterSource, options.after);
  const delta = {
    errors: afterReport.summary.errors - beforeReport.summary.errors,
    warnings: afterReport.summary.warnings - beforeReport.summary.warnings,
    infos: afterReport.summary.infos - beforeReport.summary.infos,
  };
  return {
    values: compareRecords(beforeValues, afterValues),
    sections: compareRecords(sectionRecord(beforeParsed.sections), sectionRecord(afterParsed.sections)),
    findings: {
      before: beforeReport.summary,
      after: afterReport.summary,
      delta,
    },
    regression: delta.errors > 0 || delta.warnings > 0,
  };
}
