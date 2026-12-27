import { consolidate, type Consolidated } from './consolidate.js';
import { emitDocument } from './emit.js';
import type { ExtractedStyle } from './ir.js';
import { buildReport, formatMarkdown, type Validation } from './report.js';
import { verifyDocument } from './verify.js';

export interface InitResult {
  document: string;
  reportJson: string;
  reportMarkdown: string;
  ir: ExtractedStyle;
  consolidated: Consolidated;
}

export class VerificationError extends Error {
  public constructor(
    errors: string[],
    public readonly reportJson: string,
    public readonly reportMarkdown: string,
  ) {
    super(`无法生成 CARTOGRAPHY.md:\n${errors.join('\n')}`);
    this.name = 'VerificationError';
  }
}

/** Consolidate extracted facts, emit the draft, and reject it unless the linter accepts it. */
export function initializeDocument(ir: ExtractedStyle, options: { name?: string; sourceFile: string }): InitResult {
  const consolidated = consolidate(ir);
  const document = emitDocument(consolidated, ir, {
    name: options.name ?? 'Imported cartographic design',
    sourceFile: options.sourceFile,
  });
  const verification = verifyDocument(document, options.sourceFile);
  const errors = verification.errors;
  const empty =
    consolidated.elements.length === 0 && Object.values(consolidated.tokens).every((group) => !Object.keys(group).length);
  let status: Validation['status'] = verification.ok ? 'passed' : 'failed';
  if (empty && ['qgis', 'lyrx', 'stylx'].includes(ir.source.kind)) {
    status = ir.skipped.length || ir.inventory.length ? 'failed' : 'empty';
    errors.push(status === 'empty' ? '来源中没有样式。' : '没有可转换的样式，请查看来源清单。');
  }
  const report = buildReport(ir, consolidated, options.sourceFile, { status, errors });
  const reportJson = JSON.stringify(report, null, 2) + '\n';
  const reportMarkdown = formatMarkdown(report);
  if (status !== 'passed') throw new VerificationError(errors, reportJson, reportMarkdown);
  return { document, reportJson, reportMarkdown, ir, consolidated };
}
