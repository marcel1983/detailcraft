/* SPDX-License-Identifier: Apache-2.0 */
/**
 * dim-adjust.js — dimensions moved or hidden on a sheet, kept in the model file (state.dimEdits) so they come back each time
 * the set is made. No DOM.
 *
 *   tracker(items, dims) → { begin(view, dir, from, sig), end(), groups }
 *       a sheet builder calls begin before it draws a dimension, a chain or a row of them and end after; nested calls join the
 *       outer group. dir 'h' (the line runs across, it moves up or down) or 'v' (it moves left or right); from = where its
 *       extension lines start (paper y for 'h', x for 'v'); sig = what it measures (its value, or its stations), in model mm
 *   applyEdits(sheet, groups, edits) → { items, dims, adjust }   the sheet with its edits ({ key, hide?, shift? }) applied;
 *       adjust = { groups: [{ key, dir, label, box, shift, hidden }], lost: [keys of edits with nothing left to apply to] }
 *   dimKey(group, n) → the key: view, direction, what it measures and, for two the same, which one (n)
 *   cleanDimEdit(x) → a valid { id, sheet, key, hide?, shift?, add? } or null
 *   frame(view, X, Y, box) → how a view maps its model coordinates to the paper (X, Y linear, box its paper extents)
 *
 * A dimension added on the sheet (edit.add = { view, dir, a, b, off }) joins two points of the steel the sheet draws: a hole's
 * centre or a corner of a part (sheet.adjust.snaps lists them). a and b are the view's model coordinates, so its figure is
 * the model's distance between them along dir; when either point is no longer drawn there, the edit is lost.
 *
 * The figures are never changed here: a moved dimension keeps its value, its extension lines stretch from the steel to its
 * new place. A dimension is known by what it measures, so when the model changes what it measured, its edit no longer
 * applies: the dimension is drawn as made and the edit is listed as lost, never put on another dimension.
 */
import { dimStyle, spread as far } from './dim-style.js';
import { textWidth } from './pdf.js';

export const MAX_SHIFT = 200;   // paper mm a dimension may move
const SNAP = 0.05;              // paper mm: an added dimension's point is still drawn there

export function tracker(items, dims) {
  const groups = [], frames = [];
  let open = null, depth = 0;
  return {
    groups, frames,
    /** A view of the sheet: its model coordinates on the paper, for the dimensions added between its points. */
    frame(view, X, Y, box) { frames.push(frame(view, X, Y, box)); },
    begin(view, dir, from, sig) {
      if (open) { depth++; return; }
      open = { view: String(view || ''), dir, from, sig: String(sig), i0: items.length, d0: dims.length };
    },
    end() {
      if (depth) { depth--; return; }
      if (!open) return;
      open.i1 = items.length; open.d1 = dims.length;
      if (open.i1 > open.i0) groups.push(open);
      open = null;
    },
  };
}

export function frame(view, X, Y, box) {
  const ax = X(0), ay = Y(0);
  return { view, ax, bx: X(1) - ax, ay, by: Y(1) - ay, box: { x0: Math.min(box[0], box[2]) - 2, y0: Math.min(box[1], box[3]) - 2, x1: Math.max(box[0], box[2]) + 2, y1: Math.max(box[1], box[3]) + 2 } };
}
const toPaper = (f, p) => [f.ax + f.bx * p[0], f.ay + f.by * p[1]];
const toModel = (f, p) => [(p[0] - f.ax) / f.bx, (p[1] - f.ay) / f.by];
const inBox = (b, p) => p[0] >= b.x0 && p[0] <= b.x1 && p[1] >= b.y0 && p[1] <= b.y1;
const r3 = (v) => Math.round(v * 1000) / 1000;

/** The points of the steel an added dimension can join: hole centres and the corners of drawn parts, outside any dimension. */
function snapsOf(items, groups, frames) {
  const inDim = new Set();
  for (const g of groups) for (let i = g.i0; i < g.i1; i++) inDim.add(i);
  const out = [], seen = new Set();
  const add = (p, kind) => {
    const f = frames.find((q) => inBox(q.box, p));
    if (!f) return;
    const k = f.view + ':' + Math.round(p[0] * 100) + ',' + Math.round(p[1] * 100);
    if (seen.has(k)) return;
    seen.add(k);
    out.push({ view: f.view, p, m: toModel(f, p).map(r3), kind });
  };
  items.forEach((it, i) => {
    if (inDim.has(i)) return;
    if (it.k === 'circle' && !it.fill) add(it.c, 'hole');
    else if (it.k === 'path' && (it.w ?? 0.35) >= 0.3 && !it.dash) for (const p of it.pts) add(p, 'corner');
  });
  return out;
}

/** An added dimension's items, drawn between paper points pa and pb; returns them and its box. */
function drawAdded(e, pa, pb, value) {
  const { dir } = e.add, off = e.add.off + (e.shift || 0), H = dimStyle().h, k = dir === 'h' ? 1 : 0, j = 1 - k;
  const sg = off < 0 ? -1 : 1, base = sg < 0 ? Math.min(pa[k], pb[k]) : Math.max(pa[k], pb[k]), at = base + off;
  const P = (q) => (k ? q : [q[1], q[0]]);   // (along, across) to paper
  const thin = { w: 0.18 }, items = [];
  const path = (pts, o = thin) => items.push({ k: 'path', pts: pts.map(P), w: o.w, dash: null, closed: false, fill: false });
  for (const p of [pa, pb]) path([[p[j], p[k] + sg * 1], [p[j], at + sg * 1.5]]);
  path([[pa[j], at], [pb[j], at]]);
  for (const p of [pa, pb]) path([[p[j] - 0.9, at - 0.9], [p[j] + 0.9, at + 0.9]], { w: 0.35 });
  const label = String(Math.round(value)), mid = (pa[j] + pb[j]) / 2, fits = Math.abs(pb[j] - pa[j]) >= textWidth(label, H) + 1;
  const tAt = P([mid, at + (fits ? far(0.8) : sg * far(3.2))]);
  items.push(k ? { k: 'text', s: label, x: tAt[0], y: tAt[1], h: H, align: 'center', rot: 0, bold: false } : { k: 'text', s: label, x: at - far(0.8), y: mid, h: H, align: 'center', rot: Math.PI / 2, bold: false });
  return { items, label };
}

export const dimKey = (g, n) => g.view + '|' + g.dir + '|' + g.sig + (n ? '#' + n : '');
export const sigOf = (vals) => vals.map((v) => Math.round(v * 2) / 2).join(',');   // to half a millimetre

/** The box of a list of items (paper mm). */
function boxOf(list) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  const add = (x, y) => { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); };
  for (const it of list) {
    if (it.k === 'path') for (const p of it.pts) add(p[0], p[1]);
    else if (it.k === 'circle') { add(it.c[0] - it.r, it.c[1] - it.r); add(it.c[0] + it.r, it.c[1] + it.r); }
    else if (it.k === 'text') {   // rough: enough to click on it
      const w = it.s.length * it.h * 0.55, rot = Math.abs(Math.sin(it.rot || 0)) > 0.5;
      const dx = it.align === 'center' ? -w / 2 : it.align === 'right' ? -w : 0;
      if (rot) { add(it.x - it.h, it.y + dx); add(it.x, it.y + dx + w); } else { add(it.x + dx, it.y); add(it.x + dx + w, it.y + it.h); }
    }
  }
  return { x0, y0, x1, y1 };
}

/** A copy of an item moved by `d` across a dimension of direction `dir`; extension lines keep their start at `from`. */
function moved(it, dir, from, d) {
  const k = dir === 'h' ? 1 : 0;
  if (it.k === 'text') return dir === 'h' ? { ...it, y: it.y + d } : { ...it, x: it.x + d };
  if (it.k === 'circle') { const c = [...it.c]; c[k] += d; return { ...it, c }; }
  return { ...it, pts: it.pts.map((p) => { if (Math.abs(p[k] - from) < 0.01) return p; const q = [...p]; q[k] += d; return q; }) };
}

export function applyEdits(sheet, groups, edits = [], frames = []) {
  const snaps = snapsOf(sheet.items, groups, frames), adds = edits.filter((e) => e.add);
  edits = edits.filter((e) => !e.add);
  const seen = new Map(), keyed = groups.map((g) => { const base = dimKey(g, 0), n = seen.get(base) || 0; seen.set(base, n + 1); return { ...g, key: dimKey(g, n) }; });
  const by = new Map(edits.map((e) => [e.key, e]));
  const drop = new Set(), dropDims = new Set(), items = [...sheet.items];
  for (const g of keyed) {
    const e = by.get(g.key);
    g.shift = e?.shift || 0; g.hidden = !!e?.hide;
    if (g.hidden) { for (let i = g.i0; i < g.i1; i++) drop.add(i); for (let i = g.d0; i < g.d1; i++) dropDims.add(i); }
    else if (g.shift) for (let i = g.i0; i < g.i1; i++) items[i] = moved(items[i], g.dir, g.from, g.shift);
  }
  const keys = new Set(keyed.map((g) => g.key));
  const adjust = {
    groups: keyed.map((g) => ({ key: g.key, dir: g.dir, shift: g.shift, hidden: g.hidden, box: boxOf(items.slice(g.i0, g.i1)), label: items.slice(g.i0, g.i1).filter((i) => i.k === 'text').map((i) => i.s).slice(0, 6).join(' ') })),
    lost: edits.filter((e) => !keys.has(e.key)).map((e) => e.key),
    snaps: snaps.map((s) => ({ view: s.view, p: s.p, m: s.m, kind: s.kind })),
  };
  // dimensions added between two points: drawn only while both points are still drawn where the model puts them
  const extra = [], extraDims = [];
  for (const e of adds) {
    const f = frames.find((q) => q.view === e.add.view), pa = f && toPaper(f, e.add.a), pb = f && toPaper(f, e.add.b);
    const there = (p) => snaps.some((s) => s.view === f.view && Math.hypot(s.p[0] - p[0], s.p[1] - p[1]) < SNAP);
    if (!f || !there(pa) || !there(pb)) { adjust.lost.push(e.key); continue; }
    const k = e.add.dir === 'h' ? 0 : 1, value = Math.abs(e.add.b[k] - e.add.a[k]);
    const d = drawAdded(e, pa, pb, value);
    extra.push(...d.items);
    extraDims.push({ dir: e.add.dir, value: Math.round(value), view: e.add.view, added: true });
    adjust.groups.push({ key: e.key, dir: e.add.dir, shift: e.shift || 0, hidden: false, box: boxOf(d.items), label: d.label, add: e.add });
  }
  if (!drop.size && !edits.some((e) => e.shift) && !extra.length) return { items: sheet.items, dims: sheet.dims, adjust };
  return { items: [...items.filter((_, i) => !drop.has(i)), ...extra], dims: [...(sheet.dims || []).filter((_, i) => !dropDims.has(i)), ...extraDims], adjust };
}

export function cleanDimEdit(x) {
  if (!x || typeof x !== 'object') return null;
  const sheet = typeof x.sheet === 'string' ? x.sheet.slice(0, 120) : '', key = typeof x.key === 'string' ? x.key.slice(0, 400) : '';
  if (!sheet || !key) return null;
  const out = { id: sheet + '|' + key, sheet, key };
  if (x.hide === true) out.hide = true;
  const s = Number(x.shift);
  if (Number.isFinite(s) && Math.abs(s) >= 0.25) out.shift = Math.round(Math.max(-MAX_SHIFT, Math.min(MAX_SHIFT, s)) * 2) / 2;
  const a = x.add, pt = (p) => Array.isArray(p) && p.length === 2 && p.every((v) => Number.isFinite(v) && Math.abs(v) < 1e6);
  if (a && typeof a === 'object' && typeof a.view === 'string' && a.view.length <= 40 && (a.dir === 'h' || a.dir === 'v') && pt(a.a) && pt(a.b) && Number.isFinite(Number(a.off))) {
    const off = Math.max(-MAX_SHIFT, Math.min(MAX_SHIFT, Number(a.off)));
    if (Math.abs(a.b[a.dir === 'h' ? 0 : 1] - a.a[a.dir === 'h' ? 0 : 1]) >= 0.5 && Math.abs(off) >= 2) { out.add = { view: a.view, dir: a.dir, a: a.a.map(r3), b: a.b.map(r3), off }; delete out.hide; }
  }
  return out.hide || out.shift || out.add ? out : null;
}
