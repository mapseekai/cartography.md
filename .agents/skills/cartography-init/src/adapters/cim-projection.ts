import type { CoreStyleProps, VisualPart, VisualValue } from '#src/ir';

type Bounds = { left: number; bottom: number; right: number; top: number };

function extend(box: Bounds, x: number, y: number, radius = 0): void {
  box.left = Math.min(box.left, x - radius);
  box.bottom = Math.min(box.bottom, y - radius);
  box.right = Math.max(box.right, x + radius);
  box.top = Math.max(box.top, y + radius);
}

function parts(value: VisualValue | undefined): VisualPart[] {
  if (!Array.isArray(value)) return [];
  return value.filter((v): v is VisualPart => typeof v === 'object' && 'kind' in v && typeof v.kind === 'string');
}

function includeGeometry(box: Bounds, art: VisualPart): boolean {
  if (art.kind === 'polygon' || art.kind === 'polyline') {
    if (!Array.isArray(art.coordinates)) return false;
    for (const path of art.coordinates) {
      if (!Array.isArray(path)) return false;
      for (const p of path) {
        if (!Array.isArray(p) || typeof p[0] !== 'number' || typeof p[1] !== 'number') return false;
        extend(box, p[0], p[1]);
      }
    }
    return true;
  }
  const paths = parts(art.paths);
  for (const path of paths) {
    const segments = parts(path.segments);
    const arc = segments[0];
    if (segments.length !== 1 || !arc || !arc.fullCircle) return false;
    const c = arc.center;
    const p = path.start;
    if (!Array.isArray(c) || !Array.isArray(p)) return false;
    const [x, y] = c;
    const [u, v] = p;
    if (typeof x !== 'number' || typeof y !== 'number' || typeof u !== 'number' || typeof v !== 'number') return false;
    extend(box, x, y, Math.hypot(u - x, v - y));
  }
  return paths.length > 0;
}

function visible(layer: VisualPart): boolean {
  return typeof layer.color === 'string' && !layer.color.endsWith(', 0)') && layer.width !== '0pt';
}

function preservesBounds(layer: VisualPart): boolean {
  if (layer.kind === 'symbol') return Object.keys(layer).every((key) => key === 'kind' || key === 'angleReference');
  if (layer.kind !== 'stroke' && layer.kind !== 'fill') return false;
  if (layer.offsetX || layer.offsetY || layer.rotation) return false;
  return parts(layer.effects).every((effect) => effect.kind === 'dash');
}

function body(artwork: VisualPart[]): Bounds | undefined {
  const box = { left: Infinity, bottom: Infinity, right: -Infinity, top: -Infinity };
  for (const art of artwork) {
    const layers = parts(art.layers);
    if (!layers.length || !layers.every(preservesBounds)) return;
    if (layers.some(visible) && !includeGeometry(box, art)) return;
  }
  if (box.top >= box.bottom && box.right >= box.left) return box;
}

export function projectMarker(part: VisualPart, size: number, basic: CoreStyleProps | false): void {
  if (part.kind !== 'vector' || typeof part.fitFrame !== 'boolean' || part.effects) return;
  const box = body(parts(part.artwork));
  if (!box) return;
  const width = box.right - box.left;
  const height = box.top - box.bottom;
  const frame = part.fitFrame ? part.frame : [box.left, box.bottom, box.right, box.top];
  if (!Array.isArray(frame)) return;
  const [x0, y0, x1, y1] = frame;
  if (typeof x0 !== 'number' || typeof y0 !== 'number' || typeof x1 !== 'number' || typeof y1 !== 'number') return;
  if (y1 <= y0 || x1 < x0) return;
  const k = size / (y1 - y0);
  const length = Math.max(width, height) * k;
  const dx = ((box.left - x0 + (box.right - x1)) * k) / 2;
  const dy = ((box.bottom - y0 + (box.top - y1)) * k) / 2;
  if (!(k > 0) || ![k, length, dx, dy].every(Number.isFinite)) return;
  // Local geometry, frame and pens remain untouched. The delta precedes anchor, rotation and layer offset.
  part.projection = {
    kind: 'local-to-page',
    scale: k,
    bounds: [box.left, box.bottom, box.right, box.top],
    centerDelta: [dx + 'pt', dy + 'pt'],
  };
  if (!basic) return;
  if (length > 0) basic.size = { value: length, unit: 'pt' };
}

function penScale(part: VisualPart): number | null {
  if (part.scaleArtwork !== true) return 1;
  const transform = part.projection;
  if (typeof transform === 'object' && 'scale' in transform && typeof transform.scale === 'number')
    return transform.scale;
  return null;
}

export function artworkPaint(target: CoreStyleProps, paint: CoreStyleProps, part: VisualPart): void {
  if (paint.fillColor && !paint.fillColor.endsWith(', 0)')) target.fillColor ??= paint.fillColor;
  const projection = part.projection;
  const factor = penScale(part);
  for (const [ink, pen] of [
    ['strokeColor', 'strokeWidth'],
    ['outlineColor', 'outlineWidth'],
  ] as const) {
    if (target[ink] || target[pen]) continue;
    const color = paint[ink];
    const width = paint[pen];
    if (color && color.endsWith(', 0)')) continue;
    if (color) target[ink] = color;
    if (!width || factor === null) continue;
    const outward = pen === 'outlineWidth' && projection && typeof part.scaleArtwork === 'boolean';
    const value = (width.value * factor) / (outward ? 2 : 1);
    if (Number.isFinite(value)) target[pen] = { value, unit: width.unit };
  }
}

export function reconcileSpacing(style: CoreStyleProps, layers: VisualPart[]): void {
  if (!style.spacing) return;
  const values = new Set<string>();
  for (const layer of layers) {
    if (layer.kind === 'hatch' && typeof layer.spacing === 'string') values.add('hatch-' + layer.spacing);
    const place = layer.placement;
    if (typeof place === 'object' && 'intervals' in place && Array.isArray(place.intervals))
      values.add('repeat-' + JSON.stringify(place.intervals));
  }
  if (values.size > 1) delete style.spacing;
}
