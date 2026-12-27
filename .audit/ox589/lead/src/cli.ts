import { lstatSync, readFileSync, realpathSync, statSync, writeFileSync } from 'node:fs';
import { stderr, stdout } from 'node:process';
import { basename, dirname, join } from 'node:path';
import { parseQgis } from './adapters/qgis.js';
import { parseLyrx, parseStylx } from './adapters/arcgis.js';
import { parseSld } from './adapters/sld.js';
import { parseStyleJson } from './adapters/style-json.js';
import { detectSource } from './detect.js';
import { initializeDocument, VerificationError } from './init.js';
import type { ExtractedStyle, SourceKind } from './ir.js';
import { checkReportTriage } from './report.js';

const usage = `用法:\n  init --input <path> --output <CARTOGRAPHY.md> [--name <name>] [--report <md>] [--report-json <json>]\n  init --check-report <INIT_REPORT.json>`;

interface InitArgs {
  input: string;
  output: string;
  name?: string;
  report?: string;
  reportJson?: string;
}

function parseArgs(argv: string[]): InitArgs | { checkReport: string } {
  const values: Record<string, string | undefined> = {};
  const supported: Record<string, true> = {
    '--input': true,
    '--output': true,
    '--name': true,
    '--report': true,
    '--report-json': true,
    '--check-report': true,
  };
  for (let index = 0; index < argv.length; index += 2) {
    const flag = argv[index];
    const value = argv[index + 1];
    if (!flag || !supported[flag] || !value || value.startsWith('--') || values[flag]) {
      throw new Error(usage);
    }
    values[flag] = value;
  }
  const checkReport = values['--check-report'];
  if (checkReport) {
    if (Object.keys(values).length !== 1) throw new Error(usage);
    return { checkReport };
  }
  const input = values['--input'];
  const output = values['--output'];
  if (!input || !output) throw new Error(usage);
  const options: InitArgs = { input, output };
  if (values['--name']) options.name = values['--name'];
  if (values['--report']) options.report = values['--report'];
  if (values['--report-json']) options.reportJson = values['--report-json'];
  return options;
}

function parseInput(kind: SourceKind, input: Buffer, fileName: string): ExtractedStyle {
  switch (kind) {
    case 'style':
      return parseStyleJson(input.toString('utf8'), fileName);
    case 'qgis':
      return parseQgis(input, fileName);
    case 'lyrx':
      return parseLyrx(input, fileName);
    case 'stylx':
      return parseStylx(input, fileName);
    case 'sld':
      return parseSld(input.toString('utf8'), fileName);
    default:
      throw new Error('未知的输入类型: ' + String(kind satisfies never));
  }
}

function checkPaths(options: InitArgs): void {
  const seen = new Set<string>();
  for (const file of [options.input, options.output, options.report, options.reportJson]) {
    if (!file) continue;
    const stat = statSync(file, { throwIfNoEntry: false });
    const link = !stat && lstatSync(file, { throwIfNoEntry: false });
    if (link && link.isSymbolicLink()) throw new Error('输出路径指向失效链接。');
    const key = stat ? `${stat.dev}:${stat.ino}` : join(realpathSync(dirname(file)), basename(file)).toLowerCase();
    if (seen.has(key)) throw new Error('输入、文档和报告必须使用不同的文件。');
    seen.add(key);
  }
}

function writeReports(options: InitArgs, report: { reportJson: string; reportMarkdown: string }): void {
  if (options.report) writeFileSync(options.report, report.reportMarkdown);
  if (options.reportJson) writeFileSync(options.reportJson, report.reportJson);
}

function parseWithDiagnostics(options: InitArgs): ExtractedStyle {
  const file = basename(options.input);
  let kind: SourceKind | undefined;
  try {
    const input = readFileSync(options.input);
    kind = detectSource(options.input, input);
    return parseInput(kind, input, file);
  } catch (error) {
    const message =
      error instanceof SyntaxError
        ? '输入中的 JSON 无法解析。'
        : error instanceof Error
          ? error.message
          : '无法解析输入。';
    const diagnostic = {
      source: { kind: kind ?? 'unknown', file },
      validation: { status: 'parse-error', errors: [message] },
      inventory: [],
      bindings: [],
      skipped: [],
      unresolved: [],
      notes: [],
      datasources: [],
      scaleHints: [],
      statistics: { elements: 0, colors: 0, skipped: 0, records: 0, bindings: 0 },
    };
    writeReports(options, {
      reportJson: JSON.stringify(diagnostic, null, 2) + '\n',
      reportMarkdown: '# 初始化失败\n\n' + file + '\n\n' + message + '\n',
    });
    throw error;
  }
}

/** Execute the init CLI without terminating the process, for embedding and tests. */
export function runCliSync(argv: string[]): number {
  let parsed: InitArgs | { checkReport: string };
  try {
    parsed = parseArgs(argv);
  } catch (error) {
    stderr.write((error instanceof Error ? error.message : usage) + '\n');
    return 2;
  }

  if ('checkReport' in parsed) {
    try {
      const triage = checkReportTriage(parsed.checkReport);
      if (!triage.ok)
        stdout.write(
          `报告有 ${triage.pending.length} 个待核对项，列出前 20 项\n${triage.pending.slice(0, 20).join('\n')}\n`,
        );
      return triage.ok ? 0 : 1;
    } catch (error) {
      stderr.write((error instanceof Error ? error.message : String(error)) + '\n');
      return 2;
    }
  }

  try {
    checkPaths(parsed);
    const fileName = basename(parsed.input);
    const ir = parseWithDiagnostics(parsed);
    const result = initializeDocument(
      ir,
      parsed.name ? { name: parsed.name, sourceFile: fileName } : { sourceFile: fileName },
    );

    writeFileSync(parsed.output, result.document);
    writeReports(parsed, result);
    stdout.write(`已生成 ${parsed.output}（${result.consolidated.elements.length} 个元素）。\n`);
    return 0;
  } catch (error) {
    stderr.write((error instanceof Error ? error.message : String(error)) + '\n');
    if (!(error instanceof VerificationError)) return 2;
    try {
      writeReports(parsed, error);
      return 1;
    } catch (writeError) {
      stderr.write((writeError instanceof Error ? writeError.message : '写入报告失败。') + '\n');
      return 2;
    }
  }
}

export function runCli(argv: string[]): Promise<number> {
  return Promise.resolve(runCliSync(argv));
}
