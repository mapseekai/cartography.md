import {expect, it} from 'vitest';
import {lint} from '#core/linter/index';
import {maskMarkdownReferenceLiterals, scanTopLevelSections} from '#core/parser/markdown';
import {canonicalSectionName} from '#core/parser/sections';

const doc = (body: string, yaml = ''): string => `---\nversion: "0.4.0"\nname: Road\n${yaml}\n---\n${body}`;

it('keeps a tab-indented continuation inside the list fence', () => {
  const body = '- ```\n\t{colors.bad}\n  ```\n\n## Overview\nA\n## Overview\nB';
  expect(scanTopLevelSections(body, 0).map(({line}) => line)).toEqual([5, 7]);
  const errors = lint(doc(body)).findings.filter(({severity}) => severity === 'error');
  expect(errors.map(({ruleId}) => ruleId)).toEqual(['duplicate-section']);
});

it('keeps comment syntax in code local and preserves real section boundaries', () => {
  const body = '## Overview\n```html\n<!--\n```\n## Overview\nText';
  expect(lint(doc(body)).findings).toContainEqual(expect.objectContaining({ruleId: 'duplicate-section'}));
  expect(scanTopLevelSections(body, 5)).toEqual([
    {heading: 'Overview', line: 6, body: '```html\n<!--\n```'},
    {heading: 'Overview', line: 10, body: 'Text'},
  ]);
});

it('retains visible heading text around comments and skips headings inside comments', () => {
  const body = '<!--\n```\n## Overview\n-->\n## Col<!-- hidden -->ors <!-- note -->\nText';
  expect(scanTopLevelSections(body, 0)).toEqual([{heading: 'Colors', line: 5, body: 'Text'}]);
  expect(lint(doc(body, 'omitted: [Colors]')).findings).toContainEqual(expect.objectContaining({ruleId: 'omitted-sections'}));
});

it('keeps heading code visible and comment markers inside examples inert', () => {
  const body = '## `<!--`\n    <!--\n<script>\n<!--\n</script>\n## Colors <!-- note --> ##\nText';
  expect(scanTopLevelSections(body, 0).map(({heading}) => heading)).toEqual(['`<!--`', 'Colors']);
});

it.each([
  '> ```\n> {colors.bad}\n> ```',
  '- > ~~~html\n  > <!-- {colors.bad}\n  > ~~~',
  '> - ```\n>   {colors.bad}\n>   ```',
  '- item\n\n    ```\n    {colors.bad}\n    ```',
  'See `a\n{colors.bad}`',
  'See `a\n2. {colors.bad}`',
  'See ``a ` <!--\n{colors.bad}``',
])('masks only literal references and preserves source positions in %s', (example) => {
  const body = example + '\n## Colors\n🌳 {colors.real}';
  expect(lint(doc(example)).valid).toBe(true);
  const masked = maskMarkdownReferenceLiterals(body);
  expect(masked).not.toContain('{colors.bad}');
  expect(masked.indexOf('{colors.real}')).toBe(body.indexOf('{colors.real}'));
  expect(scanTopLevelSections(body, 0).map(({heading}) => heading)).toEqual(['Colors']);
  expect(lint(doc(body)).findings.filter(({ruleId}) => ruleId === 'token-reference')).toMatchObject([
    {line: body.split('\n').length + 5},
  ]);
});

it.each([
  '> ```\n> literal\n{colors.real}',
  'See `unclosed\n{colors.real}\n\nend`',
  'See `unclosed\n## {colors.real}\nend`',
  'See `unclosed\n1. {colors.real}`',
  'See ``unclosed {colors.real}`',
  '> visible {colors.real}',
  'See `start\n---\n{colors.real} end`',
  'See `start\n\n[label]: /url\n{colors.real} end`',
])('keeps visible prose after unmatched delimiters or container boundaries in %s', (body) => {
  expect(maskMarkdownReferenceLiterals(body)).toContain('{colors.real}');
});

it('ignores real comments across blank lines, quoted code and section markers', () => {
  const body = '<!--\n\n> ```\n## Overview\n{colors.bad}\n--> {colors.real}';
  expect(scanTopLevelSections(body, 0)).toEqual([]);
  expect(maskMarkdownReferenceLiterals(body).trim()).toBe('{colors.real}');
});

it.each(['‘', '’', 'ʼ'])('matches %s in headings and omitted sections', (mark) => {
  const name = `Do${mark}s and Don${mark}ts`;
  expect(lint(doc('## Overview\nText', `omitted: ["${name}"]`)).valid).toBe(true);
  expect(lint(doc(`## ${name}\nX\n## Dos and Donts\nY`)).findings)
    .toContainEqual(expect.objectContaining({ruleId: 'duplicate-section'}));
});

it('ignores default-ignorable characters only in section matching', () => {
  expect(canonicalSectionName('Col\u200bors')).toBe('Colors');
  expect(canonicalSectionName('\u0085Co\u00adlor\ufe0fs\u0085')).toBe('Colors');
  expect(lint(doc('## Col\u200bors\nX', 'omitted: [Colors]')).valid).toBe(false);
  expect(lint(doc('Use {colors.INK}', 'colors:\n  ink: "#111111"')).valid).toBe(false);
});
