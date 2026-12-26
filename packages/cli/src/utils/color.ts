import Color from 'colorjs.io';
import {resolveTokenValue} from './object.js';
const blocked = /^(?:currentcolor|initial|inherit|unset|revert|revert-layer|accentcolor|accentcolortext|activetext|buttonborder|buttonface|buttontext|canvas|canvastext|field|fieldtext|graytext|highlight|highlighttext|linktext|mark|marktext|selecteditem|selecteditemtext|visitedtext)$/i;
export function parseCssColor(value: string): Color | undefined { try { return new Color(value); } catch { return; } }

const numericChannel = /^[+-]?(?:\d+|\d*\.\d+)(?:e[+-]?\d+)?%?$/i;

function validModernChannel(part: string): boolean {
  return numericChannel.test(part) || /^none$/i.test(part);
}

// Color.js accepts mixed legacy/modern separators and a fourth channel without a slash.
function validRgbArguments(args: string): boolean {
  if (args.includes(',')) {
    const channels = args.split(',').map((part) => part.trim());
    if (channels.length !== 3 && channels.length !== 4) return false;
    const [first = ''] = channels;
    const percentages = first.endsWith('%');
    return channels.every((part, index) =>
      numericChannel.test(part) && (index === 3 || part.endsWith('%') === percentages));
  }
  const [rgb = '', alpha, ...extra] = args.split('/');
  const channels = rgb.trim().split(/\s+/);
  return extra.length === 0 && channels.length === 3 && channels.every(validModernChannel) &&
    (typeof alpha === 'undefined' || validModernChannel(alpha.trim()));
}

export function isCoreColor(value: string): boolean {
  const color = value.trim();
  if (blocked.test(color) || /var\s*\(/i.test(color)) return false;
  const rgb = /^rgba?\(([\s\S]*)\)$/i.exec(color);
  if (rgb && !validRgbArguments(rgb[1] ?? '')) return false;
  return Boolean(parseCssColor(color));
}

export function resolveColor(root: unknown, value: unknown): string | undefined {
  const resolved = resolveTokenValue(root, value);
  if (resolved.resolved && typeof resolved.value === 'string') return resolved.value;
}
