/* SPDX-License-Identifier: Apache-2.0 */
/**
 * note-pick.js — what is under the pointer on a sheet, for the notes (notes-ui.js). No DOM.
 *
 *   pickPoint(sheet, p, ctx, { snap = true, steel = true, grid = true }) → { at, anchor, view, on } what an arrow put at p holds on to. at: the point it goes to (a hole or
 *       corner within 2.5 mm, else a line of the steel within 1.5 mm, else p); anchor: on the smallest part there, else the crossing of grid lines within
 *       2.5 mm, else the view, else the paper; view: the view's id or null; on: 'part' | 'grid' | 'view' | 'paper'
 *   anchorAs(kind, sheet, p, ctx) → the same held by the thing asked for, or null when there is none at p
 *   noteAt(sheet, p) → the id of the note drawn at p, or null; weldAt(sheet, p) → the weld symbol (one of sheet.marks) at p, or null
 *   ctx = { state, built, marks }
 */
import { partAnchor, viewAnchor, viewAt, toView, toPaper, resolveAnchor } from './sheet-anchor.js';
import { textWidth } from './pdf.js';

const gap = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
function onSegment(p, a, b) {
  const dx = b[0] - a[0], dy = b[1] - a[1], L = dx * dx + dy * dy, t = L ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L)) : 0;
  return [a[0] + dx * t, a[1] + dy * t];
}
/** The nearest point of a drawn line or circle to p, or null (a text has none). */
function nearestOn(it, p) {
  if (it.k === 'circle') { const d = gap(p, it.c); return d < 1e-9 ? null : [it.c[0] + (p[0] - it.c[0]) * it.r / d, it.c[1] + (p[1] - it.c[1]) * it.r / d]; }
  if (it.k !== 'path') return null;
  let best = null, d = Infinity;
  for (let i = 0; i < it.pts.length - (it.closed ? 0 : 1); i++) { const q = onSegment(p, it.pts[i], it.pts[(i + 1) % it.pts.length]), e = gap(p, q); if (e < d) { d = e; best = q; } }
  return best;
}
/** How far p is from what an item draws (0: on a text). */
function reachOf(it, p) {
  if (it.k === 'text') {
    const w = textWidth(it.s, it.h, it.bold), a = -(it.rot || 0), dx = p[0] - it.x, dy = p[1] - it.y, u = dx * Math.cos(a) - dy * Math.sin(a), v = dx * Math.sin(a) + dy * Math.cos(a), x0 = it.align === 'center' ? -w / 2 : it.align === 'right' ? -w : 0;
    return Math.hypot(Math.max(x0 - u, 0, u - x0 - w), Math.max(-0.25 * it.h - v, 0, v - it.h));
  }
  const q = nearestOn(it, p);
  return q ? gap(p, q) : Infinity;
}

function partUnder(sheet, v, p, ctx) {
  let best = null, size = Infinity;
  for (const id of v.ids || ctx.built.byId.keys()) {
    const part = ctx.built.byId.get(id); if (!part) continue;
    const s = part.length * Math.max(part.profile.width, part.profile.depth);
    if (s >= size) continue;
    if (v.space === 'world') { const m = toPaper(v, toView(v, part.start.map((q, i) => (q + part.end[i]) / 2))); if (gap(m, p) > (part.length + part.profile.width + part.profile.depth) * Math.abs(v.bx) + 20) continue; }   // nowhere near
    const a = partAnchor(id, v, p, ctx);
    if (a) { best = a; size = s; }
  }
  return best;
}
function gridUnder(v, p, ctx) {
  if (v.space !== 'world') return null;
  const seen = (i) => Math.abs(v.R[i]) > 0.99 || Math.abs(v.U[i]) > 0.99, { x, y } = ctx.state.grids, sx = seen(0), sy = seen(1), plan = sx && sy;
  let best = null, d = 2.5;
  const look = (a) => { const r = resolveAnchor(a, v.id, [v], ctx); if (r.ok) { const e = plan ? gap(r.at, p) : Math.abs(r.at[0] - p[0]); if (e < d) { d = e; best = { a, at: plan ? r.at : [r.at[0], p[1]] }; } } };
  if (plan) { for (const g of x) for (const h of y) look({ t: 'grid', x: g.label, y: h.label, z: 0 }); return best && { at: best.at, anchor: best.a }; }
  // an elevation: the grid lines it sees as lines, at the height of the point
  const z = Math.round((p[1] - v.ay) / v.by * 100) / 100;
  if (sx || sy) for (const g of sx ? x : y) look({ t: 'grid', [sx ? 'x' : 'y']: g.label, z });
  return best && { at: best.at, anchor: best.a };
}

export function pickPoint(sheet, p, ctx, { snap = true, steel = true, grid = true } = {}) {
  const v = viewAt(sheet.views, p);
  if (!v) return { at: p, anchor: { t: 'paper', at: p.map((q) => Math.round(q * 100) / 100) }, view: null, on: 'paper' };
  let at = p, hit = false;
  if (snap && steel) {
    let d = 2.5;
    for (const s of sheet.adjust?.snaps || []) if (s.view === v.id) { const e = gap(s.p, p); if (e < d) { d = e; at = s.p; hit = true; } }
    if (!hit) { d = 1.5; for (const it of sheet.items) if (it.vw === v.id && !it.dim && !it.mk && !it.note && it.k !== 'text') { const q = nearestOn(it, p), e = q ? gap(q, p) : Infinity; if (e < d) { d = e; at = q; } } }
  }
  if (steel) {
    const g = grid && !hit ? gridUnder(v, p, ctx) : null;
    // a line of the drawing can lie a hair outside the part it bounds: a little toward the pointer, then toward the part
    for (const q of [at, p]) { const a = partUnder(sheet, v, q, ctx); if (a) return { at: q, anchor: a, view: v.id, on: 'part' }; }
    if (g) return { ...g, view: v.id, on: 'grid' };
  }
  return { at: p, anchor: viewAnchor(v, p), view: v.id, on: 'view' };
}
export function anchorAs(kind, sheet, p, ctx) {
  if (kind === 'paper') return { at: p, anchor: { t: 'paper', at: p.map((q) => Math.round(q * 100) / 100) }, view: null, on: 'paper' };
  const v = viewAt(sheet.views, p);
  if (!v) return null;
  if (kind === 'view') return { at: p, anchor: viewAnchor(v, p), view: v.id, on: 'view' };
  if (kind === 'grid') {   // the nearest one, however far: a note can stand beside it
    let best = null;
    for (let r = 0; r < 60 && !best; r += 2) for (let i = 0; i < Math.max(1, r * 3) && !best; i++) { const a = i * 2 * Math.PI / Math.max(1, r * 3); best = gridUnder(v, [p[0] + r * Math.cos(a), v.R[2] || v.U[2] ? p[1] : p[1] + r * Math.sin(a)], ctx); }
    return best && { ...best, view: v.id, on: 'grid' };
  }
  const q = pickPoint(sheet, p, ctx, { grid: false });
  return q.on === 'part' ? q : null;
}

const nearest = (items, p, key, reach) => { let best = null, d = reach; for (const it of items) { const k = it[key]; if (!k) continue; const e = reachOf(it, p); if (e < d || (e === 0 && d === 0)) { d = e; best = k; } } return best; };
export const noteAt = (sheet, p) => nearest(sheet?.items || [], p, 'note', 1.4);
export function weldAt(sheet, p) {
  const welds = new Map((sheet?.marks || []).filter((m) => m.kind === 'weld').map((m) => [m.key, m]));
  return welds.get(nearest((sheet?.items || []).filter((it) => welds.has(it.mk)), p, 'mk', 1.8)) || null;
}
