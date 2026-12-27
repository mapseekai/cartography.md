import { readFileSync } from 'node:fs';
import type {
  BindingItem,
  BindingTriage,
  DatasourceItem,
  ExtractedStyle,
  ScaleHint,
  SkippedItem,
  SourceRecord,
  UnresolvedItem,
} from './ir.js';
import type { Consolidated } from './consolidate.js';

const triageDecisions: Record<BindingTriage['decision'], true> = {
  prose: true,
  runtime: true,
  discard: true,
};

export interface Validation {
  status: 'passed' | 'empty' | 'failed' | 'parse-error';
  errors: string[];
}

type InventoryEntry = Omit<SourceRecord, 'elementIndices'> & { symbolRefs?: string[] };

interface InitReport {
  source: ExtractedStyle['source'] & { file: string };
  inventory: InventoryEntry[];
  validation?: Validation;
  skipped: SkippedItem[];
  datasources: DatasourceItem[];
  bindings: BindingItem[];
  unresolved: UnresolvedItem[];
  notes: string[];
  scaleHints: ExtractedStyle['scaleHints'];
  statistics: { elements: number; colors: number; skipped: number; records: number; bindings: number };
}

function uniqueScaleHints(ir: ExtractedStyle): ScaleHint[] {
  const hints = new Map<string, ScaleHint>();
  for (const hint of [...ir.scaleHints, ...ir.elements.flatMap((element) => element.scaleHints)]) {
    hints.set(JSON.stringify([hint.fact, hint.stage]), hint);
  }
  return [...hints.values()];
}

export function buildReport(ir: ExtractedStyle, c: Consolidated, sourceFile?: string, validation?: Validation): InitReport {
  const inventory = ir.inventory.map((item) => {
    const entry: InventoryEntry & Pick<SourceRecord, 'elementIndices'> = Object.assign({}, item);
    delete entry.elementIndices;
    if (item.elementIndices) {
      entry.symbolRefs = item.elementIndices.flatMap((index) => (c.elements[index] ? [c.elements[index].name] : []));
      if (entry.symbolRefs.length !== item.elementIndices.length) {
        entry.status = 'lost';
        entry.reason = '引用的设计元素不存在';
      }
    }
    return entry;
  });
  const bindings = ir.bindings.flatMap((item) => {
    const { elementIndices } = item;
    const binding = Object.assign({}, item);
    delete binding.elementIndices;
    if (!elementIndices) {
      const symbolRef = c.nameMap.get(binding.layer);
      if (typeof symbolRef === 'string') binding.symbolRef = symbolRef;
      return [binding];
    }
    // Consolidation preserves extraction order. Each symbol gets its own triage entry.
    if (!elementIndices.length) return [binding];
    return elementIndices.map((index) => {
      const element = c.elements[index];
      return element ? Object.assign({}, binding, { symbolRef: element.name }) : binding;
    });
  });
  const report: InitReport = {
    source: Object.assign({}, ir.source, { name: ir.source.name ?? '', file: sourceFile ?? ir.source.name ?? '' }),
    inventory,
    skipped: ir.skipped,
    datasources: ir.datasources,
    bindings,
    unresolved: ir.unresolved,
    notes: c.notes,
    scaleHints: uniqueScaleHints(ir),
    statistics: {
      records: inventory.length,
      bindings: bindings.length,
      elements: c.elements.length,
      colors: Object.keys(c.tokens.colors).length,
      skipped: ir.skipped.length,
    },
  };
  if (validation) report.validation = validation;
  return report;
}

/** Render the machine-readable INIT_REPORT.json payload with two-space indentation. */
export function renderReportJson(ir: ExtractedStyle, c: Consolidated, sourceFile?: string): string {
  return `${JSON.stringify(buildReport(ir, c, sourceFile), null, 2)}\n`;
}

function bulletList(items: string[]): string {
  return items.length ? items.map((item) => `- ${item}`).join('\n') : '- 无';
}

function needsReview(status: SourceRecord['status']): boolean {
  return status !== 'preserved' && status !== 'externalized';
}

export function formatMarkdown(report: InitReport): string {
  const skipped = report.skipped.map((item) => `${item.source}/${item.layer}: ${item.reason}`);
  const datasources = report.datasources.map(
    (item) => `${item.source}/${item.layer}: ${item.identity}${item.providerType ? ` (${item.providerType})` : ''}`,
  );
  const bindings = report.bindings.map(
    (item) => `${item.source}/${item.layer} [${item.kind}]: ${item.expression} → ${item.symbolRef ?? '未匹配元素'}`,
  );
  const unresolved = report.unresolved.map((item) => `${item.topic}: ${item.detail}`);
  const checklist = [
    ...report.inventory
      .filter((item) => needsReview(item.status))
      .map((item) => '核对来源：' + item.path + ' (' + item.status + ')'),
    ...report.bindings
      .filter((item) => !item.triage || !item.triage.decision)
      .map((item) => `补写 binding 分诊：${item.layer}+${item.expression}`),
    ...report.unresolved.map((item) => `补写未决项：${item.topic}`),
    ...report.skipped.map((item) => `确认跳过项：${item.layer} (${item.reason})`),
  ];

  return [
    '# 初始化报告',
    '',
    `- 来源：${report.source.kind}${report.source.name ? ` / ${report.source.name}` : ''}`,
    `- 文件：${report.source.file}`,
    '',
    ...(report.validation
      ? ['## validation', report.validation.status, ...report.validation.errors.map((error) => '- ' + error), '']
      : []),
    ...(report.inventory.length
      ? [
          '## inventory',
          '原生内容请按路径在原文件中核对。近似、外部保留及未支持项均不代表视觉等价。',
          bulletList(
            report.inventory.map((entry) =>
              [entry.path, entry.kind, entry.status, entry.symbolRefs && entry.symbolRefs.join(', '), entry.reason]
                .filter(Boolean)
                .join(' · '),
            ),
          ),
          '',
        ]
      : []),
    '## skipped',
    bulletList(skipped),
    '',
    '## statistics',
    `- Elements: ${report.statistics.elements}; colors: ${report.statistics.colors}; skipped: ${report.statistics.skipped}`,
    '',
    '## scaleHints',
    bulletList([...new Set(report.scaleHints.map((hint) => hint.fact))]),
    '',
    '## notes',
    bulletList(report.notes),
    '',
    '## datasources',
    bulletList(datasources),
    '',
    '## bindings',
    bulletList(bindings),
    '',
    '## unresolved',
    bulletList(unresolved),
    '',
    '## 下一步：Agent 补写清单',
    bulletList(checklist),
    '',
  ].join('\n');
}

/** Render the human-readable conversion report and Agent follow-up checklist. */
export function renderReportMarkdown(ir: ExtractedStyle, c: Consolidated, sourceFile?: string): string {
  return formatMarkdown(buildReport(ir, c, sourceFile));
}

function validReport(value: unknown): value is InitReport {
  if (!value || typeof value !== 'object') return false;
  const report = value as Partial<InitReport>;
  const stats = report.statistics;
  if (!report.source || typeof report.source.kind !== 'string' || !stats) return false;
  if (!Array.isArray(report.bindings) || !Array.isArray(report.skipped) || !Array.isArray(report.inventory)) return false;
  if (
    report.bindings.length !== stats.bindings ||
    report.skipped.length !== stats.skipped ||
    report.inventory.length !== stats.records ||
    !Number.isInteger(stats.elements) ||
    stats.elements < 0
  )
    return false;
  if (report.source.sha256 && (!report.validation || (!stats.records && report.validation.status === 'passed')))
    return false;
  return (
    new Set(report.inventory.map((item) => item.path)).size === stats.records &&
    report.bindings.every((item) => item && typeof item.expression === 'string' && typeof item.layer === 'string') &&
    report.inventory.every(
      (item) =>
        item &&
        typeof item.path === 'string' &&
        Boolean(item.path) &&
        typeof item.kind === 'string' &&
        ['preserved', 'approximated', 'externalized', 'unsupported', 'unresolved', 'lost'].includes(item.status),
    )
  );
}

function reviewed(item: { triage?: BindingTriage }): boolean {
  const decision = item.triage;
  return Boolean(
    decision && triageDecisions[decision.decision] === true && typeof decision.note === 'string' && decision.note.trim(),
  );
}

export function checkReportTriage(jsonPath: string): { ok: boolean; pending: string[] } {
  const report: unknown = JSON.parse(readFileSync(jsonPath, 'utf8'));
  if (!validReport(report)) throw new Error('报告结构或条目计数不一致，请重新生成。');
  const pending = report.bindings
    .filter(
      (binding) =>
        !binding.expression.trim() ||
        binding.expression.includes('[object Object]') ||
        !binding.triage ||
        triageDecisions[binding.triage.decision] !== true,
    )
    .map((binding) => `${binding.layer}+${binding.expression}`);

  if (report.validation && report.validation.status !== 'passed') pending.push('validation ' + report.validation.status);
  if (report.statistics.elements === 0 && report.statistics.colors === 0) pending.push('未生成可用样式');
  for (const item of report.inventory) {
    if (item.status === 'lost' || (needsReview(item.status) && !reviewed(item))) {
      pending.push(item.status + ' ' + item.path);
    }
  }
  if (report.inventory.length) {
    for (const item of report.skipped) if (!reviewed(item)) pending.push('skipped ' + item.reason);
  }
  return { ok: pending.length === 0, pending };
}
