const blank = (text: string): string => text.replace(/[^\n]/g, ' ');

/** CommonMark block-level tag names (HTML block type 6). */
const BLOCK_TAGS = new Set([
  'address', 'article', 'aside', 'base', 'basefont', 'blockquote', 'body', 'caption', 'center',
  'col', 'colgroup', 'dd', 'details', 'dialog', 'dir', 'div', 'dl', 'dt', 'fieldset', 'figcaption',
  'figure', 'footer', 'form', 'frame', 'frameset', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'head',
  'header', 'hr', 'html', 'iframe', 'legend', 'li', 'link', 'main', 'menu', 'menuitem', 'nav',
  'noframes', 'ol', 'optgroup', 'option', 'p', 'param', 'search', 'section', 'summary', 'table',
  'tbody', 'td', 'tfoot', 'th', 'thead', 'title', 'tr', 'track', 'ul',
]);

type HtmlBlockKind = 'scriptish' | 'processing' | 'declaration' | 'cdata' | 'tag';

/** Classify a CommonMark HTML block start at line beginning (indent ≤ 3), or return undefined. */
function htmlBlockStart(line: string): {kind: HtmlBlockKind; closer?: RegExp} | undefined {
  const match = /^ {0,3}(<.*)$/.exec(line);
  if (!match || !match[1]) return;
  const trimmed = match[1];
  const scriptish = /^<(script|pre|style)(?=[\s>]|$)/i.exec(trimmed);
  if (scriptish && scriptish[1]) return {kind: 'scriptish', closer: new RegExp(`</${scriptish[1]}\\s*>`, 'i')};
  if (trimmed.startsWith('<?')) return {kind: 'processing'};
  if (/^<![A-Za-z]/.test(trimmed)) return {kind: 'declaration'};
  if (trimmed.startsWith('<![CDATA[')) return {kind: 'cdata'};
  const tag = /^<\/?([A-Za-z][A-Za-z0-9-]*)(?=[\s/>]|$)/.exec(trimmed);
  if (tag && tag[1] && BLOCK_TAGS.has(tag[1].toLowerCase())) return {kind: 'tag'};
}

/** Whether an open HTML block ends on this line; `tag` blocks end at a blank line. */
function htmlBlockEnds(line: string, kind: HtmlBlockKind, closer?: RegExp): boolean {
  if (kind === 'tag') return /^\s*$/.test(line);
  if (kind === 'processing') return line.includes('?>');
  if (kind === 'declaration') return line.includes('>');
  if (kind === 'cdata') return line.includes(']]>');
  return Boolean(closer && closer.test(line));
}

export interface ScannedHeading {
  heading: string;
  line: number;
  body: string;
}

const HEADING_PATTERN = /^ {0,3}##(?!#)(?:[ \t]+(.*?))?[ \t]*$/;

/** Keep code delimiters literal inside comments and comment delimiters literal inside code. */
function maskInline(text: string, startsInComment: boolean): {visible: string; masked: string; inComment: boolean} {
  let inComment = startsInComment;
  // Index the next equal-length delimiter so unmatched runs never hide prose.
  const next = new Map<number, number>();
  const last = new Map<number, number>();
  for (const run of text.matchAll(/`+/g)) {
    const length = run[0].length;
    const previous = last.get(length);
    if (typeof previous === 'number') next.set(previous, run.index + length);
    last.set(length, run.index);
  }

  let cursor = 0;
  let visible = '';
  let masked = '';
  const tokens = /<!--|`+|\\[`<\\]/g;
  while (cursor < text.length) {
    if (inComment) {
      const end = text.indexOf('-->', cursor);
      const after = end < 0 ? text.length : end + 3;
      masked += blank(text.slice(cursor, after));
      cursor = after;
      inComment = end < 0;
      continue;
    }
    tokens.lastIndex = cursor;
    const token = tokens.exec(text);
    if (!token) break;
    const prefix = text.slice(cursor, token.index);
    visible += prefix;
    masked += prefix;
    if (token[0] === '<!--') {
      inComment = true;
      masked += '    ';
      cursor = tokens.lastIndex;
    } else {
      const close = next.get(token.index);
      cursor = close ?? tokens.lastIndex;
      const span = text.slice(token.index, cursor);
      visible += span;
      masked += typeof close === 'number' ? blank(span) : span;
    }
  }
  return {visible: visible + text.slice(cursor), masked: masked + text.slice(cursor), inComment};
}

const QUOTE = /^ {0,3}>[ \t]?/;
const LIST = /^ {0,3}(?:[-+*]|\d{1,9}[.)])(?:[ \t]{1,4}(?=\S)|[ \t]|$)/;
const INTERRUPTING_LIST = /^ {0,3}(?:[-+*]|0{0,8}1[.)])[ \t]+\S/;
const FENCE = /^ {0,3}(`{3,}(?!`)(?=[^`]*$)|~{3,})/;
const ATX = /^ {0,3}#{1,6}(?:[ \t]|$)/;
const COMMENT_START = /^ {0,3}<!--/;
const DIVIDER = /^ {0,3}(?:=+|-+|(?:-[ \t]*){3,}|(?:\*[ \t]*){3,}|(?:_[ \t]*){3,})[ \t]*$/;

/** Expand tabs only for block indentation. Inline scans still use the original offsets. */
function blockLine(line: string): string {
  let added = 0;
  return line.replace(/\t/g, (_, offset: number) => {
    const width = 4 - ((offset + added) % 4);
    added += width - 1;
    return ' '.repeat(width);
  });
}

interface MarkdownScan {
  starts: Array<{index: number; heading: string}>;
  masked: string[];
}

interface BlockState {
  containers: RegExp[];
  fenceEnd: RegExp | null;
  htmlBlock: ReturnType<typeof htmlBlockStart> | null;
  inComment: boolean;
}

// Fences and HTML blocks cannot outlive the quote or list that opened them.
function continueContainers(raw: string, state: BlockState): string {
  let line = raw;
  for (const [depth, prefix] of state.containers.entries()) {
    const continuation = prefix.exec(line);
    if (!continuation) {
      if (!line.trim() && prefix !== QUOTE) break;
      state.containers.length = depth;
      state.fenceEnd = null;
      state.htmlBlock = null;
      state.inComment = false;
      break;
    }
    line = line.slice(continuation[0].length);
  }
  return line;
}

function openContainers(raw: string, containers: RegExp[]): string {
  let line = raw;
  while (!DIVIDER.test(line)) {
    const marker = QUOTE.exec(line) ?? LIST.exec(line);
    if (!marker) break;
    const width = marker[0].length;
    containers.push(marker[0].includes('>') ? QUOTE : new RegExp('^ {' + width + '}'));
    line = line.slice(width);
  }
  return line;
}

function inlineContent(raw: string, state: BlockState): string | null {
  let line = continueContainers(blockLine(raw), state);
  if (state.fenceEnd) {
    if (state.fenceEnd.test(line)) state.fenceEnd = null;
    return null;
  }
  if (state.htmlBlock) {
    const {kind, closer} = state.htmlBlock;
    if (htmlBlockEnds(line, kind, closer)) state.htmlBlock = null;
    return null;
  }
  if (state.inComment) return line;

  line = openContainers(line, state.containers);
  if (!line.trim() || /^ {4}/.test(line)) return null;
  const match = FENCE.exec(line);
  if (match && match[1]) {
    const fence = match[1];
    state.fenceEnd = new RegExp('^ {0,3}' + fence[0] + '{' + fence.length + ',}[ \\t]*$');
    return null;
  }
  const block = htmlBlockStart(line);
  if (block) {
    if (!htmlBlockEnds(line, block.kind, block.closer)) state.htmlBlock = block;
    return null;
  }
  return /^ {0,3}\[[^\]]+\]:/.test(line) ? null : line;
}

// Code spans can cross soft line breaks within the same paragraph.
function paragraphEnd(lines: string[], start: number, containers: RegExp[]): number {
  let index = start;
  while (index + 1 < lines.length) {
    let rest = blockLine(lines[index + 1] ?? '');
    for (const prefix of containers) rest = rest.replace(prefix, '');
    if (!rest.trim() || ATX.test(rest) || QUOTE.test(rest) || INTERRUPTING_LIST.test(rest) ||
        FENCE.test(rest) || htmlBlockStart(rest) || COMMENT_START.test(rest) || DIVIDER.test(rest)) break;
    index += 1;
  }
  return index;
}

/** Both consumers use the same block boundaries and literal precedence (§10.3, §11.1). */
function scanMarkdown(lines: string[]): MarkdownScan {
  const starts: MarkdownScan['starts'] = [];
  const masked = lines.map(blank);
  const state: BlockState = {containers: [], fenceEnd: null, htmlBlock: null, inComment: false};
  for (let index = 0; index < lines.length; index += 1) {
    const line = inlineContent(lines[index] ?? '', state);
    if (line === null) continue;
    const first = index;
    if (!state.inComment && !ATX.test(line) && !COMMENT_START.test(line) && !DIVIDER.test(line)) {
      index = paragraphEnd(lines, index, state.containers);
    }
    const text = lines.slice(first, index + 1).join('\n');
    const inline = maskInline(text, state.inComment);
    if (!state.inComment && !state.containers.length && HEADING_PATTERN.test(line)) {
      const match = HEADING_PATTERN.exec(inline.visible);
      const heading = ((match && match[1]) ?? '').replace(/[ \t]+#+[ \t]*$/, '').trim();
      starts.push({index: first, heading});
    }
    state.inComment = inline.inComment;
    for (const [offset, content] of inline.masked.split('\n').entries()) {
      masked[first + offset] = content;
    }
  }
  return {starts, masked};
}

/** Mask reference exclusions without moving source offsets (§10.3). */
export function maskMarkdownReferenceLiterals(markdown: string): string {
  return scanMarkdown(markdown.split('\n')).masked.map((line) => {
    const withoutTags = line.replace(/<\/?[A-Za-z][^>]*>/g, blank);
    const visible = withoutTags.replace(/(!?\[[^\]]*\])(\([^)]*\)|\[[^\]]*\])/g,
      (_, label: string, target: string) => label + blank(target));
    return visible.replace(/(\\+)\{/g, (match, slashes: string) =>
      slashes.length % 2 === 1 ? blank(match) : match,
    );
  }).join('\n');
}

/** Keep original source bodies between top-level ATX headings (§11.1). */
export function scanTopLevelSections(markdown: string, lineOffset: number): ScannedHeading[] {
  const lines = markdown.split('\n');
  const {starts} = scanMarkdown(lines);

  return starts.map((start, index) => {
    const next = starts[index + 1];
    return {
      heading: start.heading,
      line: lineOffset + start.index + 1,
      body: lines.slice(start.index + 1, next ? next.index : lines.length).join('\n'),
    };
  });
}
