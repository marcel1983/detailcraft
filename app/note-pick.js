/* SPDX-License-Identifier: Apache-2.0 */
/**
 * note-pick.js — what is under the pointer on a sheet, for the notes (notes-ui.js). No DOM.
 *
 *   pickPoint(sheet, p, ctx, { snap = true, steel = true, grid = true, px = 0 }) → { at, anchor, view, on } what an arrow put at p holds on to. at: the point it goes to (a hole or
 *       corner within 2.5 mm, else a line of the steel within 1.5 mm, or a few pixels, else p); anchor: on the smallest part there, else the crossing of grid lines within
 *       2.5 mm, else the view (outside them all, on a sheet with several parts, the nearest one of the part in whose space p is), else the paper; view: the view's id or null; on: 'part' | 'grid' | 'view' | 'paper'
 *   anchorAs(kind, sheet, p, ctx) → the same held by the thing asked for, or null when there is none at p
 *   noteAt(sheet, p) → the id of the note drawn at p, or null; weldAt(sheet, p) → the weld symbol (one of sheet.marks) at p, or null
 *   px: how many mm of paper a pixel of the screen is: a sheet drawn small reaches farther
 *   ctx = { state, built, marks }
 */
import { partAnchor, viewAnchor, viewAt, toView, toPaper, viewId, resolveAnchor } from './sheet-anchor.js';
import { cross } from './geom.js';
import { elevationOf } from './elevations.js';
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
function gridUnder(v, p, ctx, reach = 2.5, sheetId = '') {
  if (v.space !== 'world') return null;
  const more = furtherUnder(v, p, ctx, reach, sheetId); if (more?.only) return more.best;
  const own = firstUnder(v, p, ctx, reach); return !more?.best || (own && gap(own.at, p) <= gap(more.best.at, p)) ? own : more.best;
}
/** The same of the further grids (grids.js): their crossings on a plan; on an elevation of one of their lines, that line's crossings alone (only). */
function furtherUnder(v, p, ctx, reach, sheetId) {
  const { state } = ctx; if (!state.moreGrids?.length) return null;
  const E = /^(approval:)?elevation:a\d/.test(sheetId) && v.id === 'elevation' ? elevationOf(state, sheetId.replace(/^(approval:)?elevation:/, '')) : null, plan = Math.abs(cross(v.R, v.U)[2]) > 0.99;
  if (!E && !plan) return null;
  let best = null, d = reach; const z = E ? Math.round((p[1] - v.ay) / v.by * 100) / 100 : 0;
  const look = (a) => { const r = resolveAnchor(a, v.id, [v], ctx); if (!r.ok) return; const at = E ? [r.at[0], p[1]] : r.at, e = gap(at, p); if (e < d) { d = e; best = { a, at }; } };
  if (E) { const [, g, axis, own] = /^(a\d+):([xy]):(.+)$/s.exec(E.name), G = state.moreGrids.find((q) => q.id === g); for (const l of G[axis === 'x' ? 'y' : 'x']) look({ t: 'grid', g, x: axis === 'x' ? own : l.label, y: axis === 'x' ? l.label : own, z }); }
  else for (const G of state.moreGrids) for (const x of G.x) for (const y of G.y) look({ t: 'grid', g: G.id, x: x.label, y: y.label, z });
  return { only: !!E, best: best && { at: best.at, anchor: best.a } };
}
function firstUnder(v, p, ctx, reach) {
  const seen = (i) => Math.abs(v.R[i]) > 0.99 || Math.abs(v.U[i]) > 0.99, { x, y } = ctx.state.grids, sx = seen(0), sy = seen(1), plan = sx && sy;
  let best = null, d = reach;
  const look = (a) => { const r = resolveAnchor(a, v.id, [v], ctx); if (r.ok) { const e = plan ? gap(r.at, p) : Math.abs(r.at[0] - p[0]); if (e < d) { d = e; best = { a, at: plan ? r.at : [r.at[0], p[1]] }; } } };
  if (plan) { for (const g of x) for (const h of y) look({ t: 'grid', x: g.label, y: h.label, z: 0 }); return best && { at: best.at, anchor: best.a }; }
  // an elevation: the grid lines it sees as lines, at the height of the point
  const z = Math.round((p[1] - v.ay) / v.by * 100) / 100;
  if (sx || sy) for (const g of sx ? x : y) look({ t: 'grid', [sx ? 'x' : 'y']: g.label, z });
  return best && { at: best.at, anchor: best.a };
}

/** How near a press must be, mm: to a hole or corner, to a line. A large sheet is drawn small on the screen, so never less than a few of its pixels. */
const NEAR = { point: (px) => Math.min(12, Math.max(2.5, 6 * px)), edge: (px) => Math.min(9, Math.max(1.5, 5 * px)) };
/** A view ends close to its steel, so a press on that edge can land just outside it: the nearest view, or null. */
function viewBeside(views, p, reach) {
  let best = null, d = reach;
  for (const v of views || []) { const b = v.box, e = Math.hypot(Math.max(b.x0 - p[0], 0, p[0] - b.x1), Math.max(b.y0 - p[1], 0, p[1] - b.y1)); if (e <= d) { d = e; best = v; } }
  return best;
}
/** On a sheet with several parts, the view nearest to p of the part in whose space p is: what stands beside a part is about that one, and goes where it goes. */
function viewInCell(sheet, p) {
  const c = sheet.cells?.find((q) => q && p[0] >= q.box.x0 && p[0] <= q.box.x1 && p[1] >= q.box.y0 && p[1] <= q.box.y1), ids = c && ['part', 'leg', 'sect'].map((k) => viewId(k, { id: c.name }));
  return c ? viewBeside(sheet.views.filter((v) => ids.includes(v.id)), p, Infinity) : null;
}
export function pickPoint(sheet, p, ctx, { snap = true, steel = true, grid = true, px = 0 } = {}) {
  const paper = () => ({ at: p, anchor: { t: 'paper', at: p.map((q) => Math.round(q * 100) / 100) }, view: null, on: 'paper' });
  const own = viewAt(sheet.views, p), v = own || (steel ? viewBeside(sheet.views, p, NEAR.edge(px)) : null);
  const held = own || viewInCell(sheet, p), free = () => (held ? { at: p, anchor: viewAnchor(held, p), view: held.id, on: 'view' } : paper());
  if (!v) return free();
  let at = p, hit = false;
  if (snap && steel) {
    let d = NEAR.point(px);
    for (const s of sheet.adjust?.snaps || []) if (s.view === v.id) { const e = gap(s.p, p); if (e < d) { d = e; at = s.p; hit = true; } }
    if (!hit) { d = NEAR.edge(px); for (const it of sheet.items) if (it.vw === v.id && !it.dim && !it.mk && !it.note && it.k !== 'text') { const q = nearestOn(it, p), e = q ? gap(q, p) : Infinity; if (e < d) { d = e; at = q; } } }
  }
  if (steel) {
    const g = grid && !hit ? gridUnder(v, p, ctx, 2.5, sheet.id) : null;
    // a line of the drawing can lie a hair outside the part it bounds: a little toward the pointer, then toward the part
    for (const q of [at, p]) { const a = partUnder(sheet, v, q, ctx); if (a) return { at: q, anchor: a, view: v.id, on: 'part' }; }
    if (g) return { ...g, view: v.id, on: 'grid' };
  }
  return free();
}
export function anchorAs(kind, sheet, p, ctx, px = 0) {
  if (kind === 'paper') return { at: p, anchor: { t: 'paper', at: p.map((q) => Math.round(q * 100) / 100) }, view: null, on: 'paper' };
  const v = viewAt(sheet.views, p) || (kind === 'part' || kind === 'view' ? viewBeside(sheet.views, p, NEAR.edge(px)) || (kind === 'view' ? viewInCell(sheet, p) : null) : null);
  if (!v) return null;
  if (kind === 'view') return { at: p, anchor: viewAnchor(v, p), view: v.id, on: 'view' };
  if (kind === 'grid') { const g = gridUnder(v, p, ctx, Infinity, sheet.id); return g && { ...g, view: v.id, on: 'grid' }; }   // the nearest one, however far: a note can stand beside it
  const q = pickPoint(sheet, p, ctx, { grid: false, px });
  return q.on === 'part' ? q : null;
}

const nearest = (items, p, key, reach) => { let best = null, d = reach; for (const it of items) { const k = it[key]; if (!k) continue; const e = reachOf(it, p); if (e < d || (e === 0 && d === 0)) { d = e; best = k; } } return best; };
export const noteAt = (sheet, p, px = 0) => nearest(sheet?.items || [], p, 'note', Math.min(8, Math.max(1.4, 5 * px)));
export function weldAt(sheet, p, px = 0) {
  const welds = new Map((sheet?.marks || []).filter((m) => m.kind === 'weld').map((m) => [m.key, m]));
  return welds.get(nearest((sheet?.items || []).filter((it) => welds.has(it.mk)), p, 'mk', Math.min(8, Math.max(1.8, 5 * px)))) || null;
}
