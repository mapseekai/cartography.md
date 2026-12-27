export function isRecord(value: unknown): value is Record<string, unknown> { return typeof value === 'object' && value !== null && !Array.isArray(value); }
export interface WalkEntry { path: string; value: unknown; }
function collectEntries(value: unknown, path: string, entries: WalkEntry[]): void {
  entries.push({path, value});
  if (Array.isArray(value)) {
    for (const [index, item] of value.entries()) {
      if (index in value) collectEntries(item, `${path}[${index}]`, entries);
    }
  } else if (isRecord(value)) {
    for (const key of Object.keys(value)) collectEntries(value[key], `${path}.${key}`, entries);
  }
}
export function walkObject(value: unknown, path = '$'): WalkEntry[] {
  const entries: WalkEntry[] = [];
  collectEntries(value, path, entries);
  return entries;
}
export const TOKEN_IDENTIFIER_SOURCE = '[A-Za-z0-9_-]+';
export const INDEX_SOURCE = '\\[(?:0|[1-9][0-9]*)\\]';
export const REFERENCE_PATH_SOURCE = `${TOKEN_IDENTIFIER_SOURCE}(?:(?:\\.${TOKEN_IDENTIFIER_SOURCE})|(?:${INDEX_SOURCE}))+`;
export const REFERENCE_PATTERN = new RegExp(`^\\{(${REFERENCE_PATH_SOURCE})\\}$`);
const candidatePattern = /\{([^{}\r\n]*)\}/g;
const metadataRoots = new Set(['version', 'name', 'description', 'omitted']);
type Step = {kind: 'key'; name: string} | {kind: 'index'; index: number};
export function validReferencePath(path: string): boolean { return new RegExp(`^${REFERENCE_PATH_SOURCE}$`).test(path); }
export function parseReferencePath(path: string): Step[] | undefined {
  if (!validReferencePath(path)) return;
  const steps: Step[] = [];
  for (const match of path.matchAll(/([A-Za-z0-9_-]+)|\[([0-9]+)\]/g)) {
    const [, key, index] = match;
    if (key) steps.push({kind: 'key', name: key});
    else if (index) steps.push({kind: 'index', index: Number(index)});
  }
  return steps;
}

export function exactTokenReference(value: unknown): string | undefined {
  if (typeof value !== 'string') return;
  const match = REFERENCE_PATTERN.exec(value);
  if (match) return match[1];
}

export function extractTokenReferenceCandidates(value: string): string[] {
  return Array.from(value.matchAll(candidatePattern), (match) => match[1] ?? '');
}
export function extractTokenReferences(value: string): string[] { return extractTokenReferenceCandidates(value).filter(validReferencePath); }
export interface TokenReferenceMatch { path: string; index: number; }
/** Reference-shaped brace spans with their offsets in the scanned text. */
export function extractTokenReferenceMatches(value: string): TokenReferenceMatch[] {
  return [...value.matchAll(candidatePattern)].flatMap((match) => {
    const path = match[1];
    return path && validReferencePath(path) ? [{path, index: match.index}] : [];
  });
}
export function extractInvalidTokenReferences(value: string): string[] { return extractTokenReferenceCandidates(value).filter((path) => (/^[A-Za-z0-9_-]+(?:\.|\[)/.test(path) || !/\s/u.test(path)) && !validReferencePath(path)); }
export function getAtPath(root: unknown, path: string): {found: boolean; value?: unknown} {
  const steps = parseReferencePath(path); if (!steps) return {found: false}; let current = root;
  for (const step of steps) { if (step.kind === 'index') { if (!Array.isArray(current) || step.index >= current.length || !Object.hasOwn(current, step.index)) return {found: false}; current = current[step.index]; } else { if (!isRecord(current) || !Object.prototype.hasOwnProperty.call(current, step.name)) return {found: false}; current = current[step.name]; } }
  return {found: true, value: current};
}
export type ResolutionReason = 'broken' | 'illegal-index' | 'traverses-reference' | 'metadata-root' | 'invalid-syntax' | 'cycle' | 'depth-limit';
export interface Resolution { resolved: boolean; value?: unknown; path?: string; cycle?: boolean; reason?: ResolutionReason; }
function lookupReference(root: unknown, path: string): Resolution {
  const steps = parseReferencePath(path);
  if (!steps) return {resolved: false, reason: 'invalid-syntax'};
  const first = steps[0];
  if (!first || first.kind !== 'key') return {resolved: false, reason: 'invalid-syntax'};
  if (metadataRoots.has(first.name)) return {resolved: false, reason: 'metadata-root'};
  let current = root;
  for (const [index, step] of steps.entries()) {
    if (index > 0 && exactTokenReference(current)) return {resolved: false, reason: 'traverses-reference'};
    if (step.kind === 'index') {
      if (!Array.isArray(current)) return {resolved: false, reason: 'illegal-index'};
      if (step.index >= current.length || !Object.hasOwn(current, step.index)) return {resolved: false, reason: 'broken'};
      current = current[step.index];
    } else {
      if (!isRecord(current) || !Object.hasOwn(current, step.name)) return {resolved: false, reason: 'broken'};
      current = current[step.name];
    }
  }
  return {resolved: true, value: current, path};
}

function resolvePath(root: unknown, path: string, seen: Set<string>, depth: number, memo: Map<string, Resolution>): Resolution {
  if (depth >= 100) return {resolved: false, reason: 'depth-limit'};
  if (seen.has(path)) return {resolved: false, path, cycle: true, reason: 'cycle'};
  // Keep depth in the cache key so a short branch cannot bypass the hop limit on a longer one.
  const memoKey = `${depth}:${path}`;
  const cached = memo.get(memoKey); if (cached) return cached;
  const target = lookupReference(root, path);
  if (!target.resolved) return target;
  const current = target.value;
  seen.add(path);
  const next = exactTokenReference(current);
  let result: Resolution;
  if (next) result = resolvePath(root, next, seen, depth + 1, memo);
  else {
    result = target;
    // Validate composite descendants without materializing the expanded reference graph.
    const pending = [current];
    while (pending.length > 0) {
      const value = pending.pop();
      const reference = exactTokenReference(value);
      if (reference) {
        const descendant = resolvePath(root, reference, seen, depth + 1, memo);
        if (!descendant.resolved) { result = descendant; break; }
      } else if (Array.isArray(value)) { for (const item of value) pending.push(item); }
      else if (isRecord(value)) { for (const item of Object.values(value)) pending.push(item); }
    }
  }
  seen.delete(path);
  if (result.resolved) memo.set(memoKey, result);
  return result;
}
export function resolveTokenReference(root: unknown, path: string): Resolution { return resolvePath(root, path, new Set(), 0, new Map()); }
export function resolveTokenValue(root: unknown, valueOrRef: unknown): Resolution { const ref = exactTokenReference(valueOrRef); return ref ? resolveTokenReference(root, ref) : {resolved: true, value: valueOrRef}; }
export function resolveReferencesDeep(value: unknown, root: unknown = value, seen = new Set<string>()): unknown {
  const ref = exactTokenReference(value); if (ref) { if (seen.has(ref)) return value; const result = resolveTokenReference(root, ref); return result.resolved ? resolveReferencesDeep(result.value, root, new Set([...seen, ref])) : value; }
  if (Array.isArray(value)) return value.map((item) => resolveReferencesDeep(item, root, seen));
  if (isRecord(value)) return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, resolveReferencesDeep(item, root, seen)]));
  return value;
}
export function flattenLeaves(value: unknown, path = '$'): Record<string, unknown> {
  if (Array.isArray(value)) {
    if (value.length === 0) return {[path]: value};
    return Object.assign({}, ...value.map((item, index) => flattenLeaves(item, `${path}[${index}]`)));
  }
  if (isRecord(value) && Object.keys(value).length > 0) return Object.assign({}, ...Object.entries(value).map(([key, item]) => {
    const segment = /^[A-Za-z0-9_-]+$/.test(key) ? `.${key}` : `[${JSON.stringify(key)}]`;
    return flattenLeaves(item, `${path}${segment}`);
  }));
  return {[path]: value};
}
export function valueAtRelativePath(root: unknown, path: string): unknown { return getAtPath(root, path.replace(/^\$\.?/, '')).value; }
export function containsValue(value: unknown, predicate: (candidate: unknown) => boolean): boolean { return walkObject(value).some((entry) => predicate(entry.value)); }
export function stableStringify(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(',')}]`;
  if (isRecord(value)) {
    const entries = Object.keys(value).toSorted().map((key) => `${JSON.stringify(key)}:${stableStringify(value[key])}`);
    return `{${entries.join(',')}}`;
  }
  return JSON.stringify(value);
}
