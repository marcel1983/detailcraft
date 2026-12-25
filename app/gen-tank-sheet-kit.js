/* SPDX-License-Identifier: Apache-2.0 */
/**
 * gen-tank-sheet-kit.js — what the sheets TK-n.1 and TK-n.2 of a tank share (gen-tank-sheet.js, gen-tank-sheet-shell.js). The sheet of the bottom, TK-n.3, is older and keeps its own. No DOM. Paper millimeters.
 *
 *   tankPart(state, g) → { r (buildGen), U (tank-unroll.js) }, or null when the form cannot be made          has(g, what) → 'gen:z1:general' | 'gen:z1:shell' for a tank, else ''
 *   nearest(size, room) → the denominator of the largest scale at which size goes into room: with steps between the usual ones, for a tank is long and low
 *   rows(S, x, y, heads, list, ends) → the y under it          a table with the right end of each column (the first one is written from the left, at x)
 *   lines(S, x, y, w, texts, { h, gap, floor }) → { y, left }      sentences one under the other, w wide; left: how many had no room
 *   letter(S, s, [x, y], { keep, far, from }) puts a letter in a ring with a line to that point, where nothing is drawn; keep: boxes to stay out of; far: the ones that still count when there is no room near it
 *   broken(S, a, b) the sign that something goes on, across the edge a-b          changed(state, g) → how many of its pieces and welds are not as the form made them
 *   chain(vals, step) → do the figures of a chain of dimensions fit between its ticks, step(v) in paper mm          lift(S, dir) moves the figure just written by dimH or dimV ('h', 'v') clear of the ends of its ticks
 *   markOf(ctx, g) → (key) => mark          idOf(ctx, g) → (key) => member id          weldIn(ctx, g) → (key) => the weld of the model, to draw its symbol
 *   spread(ys, gap, low) → the same heights, rising, moved as little as it takes to be `gap` apart and none under `low`
 *   courseGroups(U, mark) → [{ list: [1, 3], c }] courses that are alike in height, plate, steel, seams and marks, told once
 */
import { buildGen } from './gen-kinds.js';
import { buildOpts } from './gen-truss-ends.js';
import { genLosses } from './gen-make.js';
import { unrollTank } from './tank-unroll.js';
import { textWidth } from './pdf.js';
import { dimStyle, lenText } from './dim-style.js';

export const LINE = { w: 0.35 }, THIN = { w: 0.18 }, HID = { w: 0.18, dash: [1.6, 0.9] }, AXIS = { w: 0.13, dash: [4, 1, 0.6, 1] };
export const has = (g, what) => (g?.kind === 'tank' ? `gen:${g.id}:${what}` : '');
export const r1 = (v) => Math.round(v * 10) / 10, deg = (a) => String(Math.round(a * 100) / 100) + '°';

const STEPS = [1, 2, 5, 10, 20, 25, 50, 75, 100, 125, 150, 200, 250, 300, 400, 500, 750, 1000, 2000];
export const nearest = (size, room) => STEPS.find((n) => size / n <= room) || STEPS.at(-1);

const DONE = new WeakMap();   // a form is worked out once for its sheets: an entry is replaced when it changes
export function tankPart(state, g) {
  if (g?.kind !== 'tank') return null; const own = JSON.stringify(state.profiles || 0), had = DONE.get(g.rec); if (had?.own === own) return had.v;
  const opts = buildOpts(state, g.rec), r = buildGen(g.rec, opts), v = r.problems.some((p) => p.hard) ? null : { r, U: unrollTank(r, g.rec, opts.profileOf), profileOf: opts.profileOf }; DONE.set(g.rec, { own, v }); return v;
}
export const changed = (state, g) => { const l = genLosses(state, g); return l.changed.length + l.gone.length + l.out; };

export const idOf = ({ state }, g) => { const m = new Map(state.members.filter((q) => q.gen?.startsWith(g.id + ':')).map((q) => [q.gen.slice(g.id.length + 1), q.id])); return (key) => m.get(key) || null; };
export const markOf = (ctx, g) => { const id = idOf(ctx, g); return (key) => ctx.marks.partMark.get(id(key)) || ''; };
export const weldIn = ({ built }, g) => (key) => { const id = g.made?.w?.[key]?.[0]; return id ? built.welds.find((w) => w.hand && (w.id === id || w.hand === id)) || null : null; };

export function courseGroups(U, mark = () => '') {
  const by = new Map(); for (const c of U.courses) { const k = [mark(c), c.h, c.t, c.mat, c.by, Math.round(c.seams[0].a * 1e4), Math.round(c.L * 10), Math.round(c.w * 10)].join('|'); (by.get(k) || by.set(k, { list: [], c }).get(k)).list.push(c.n); } return [...by.values()];
}

export const chain = (vals, step) => vals.length > 2 && vals.every((v, i) => !i || step(v - vals[i - 1]) >= textWidth(lenText(v - vals[i - 1]), dimStyle().h) + 2.2);
export const lift = (S, dir) => { const it = S.items.at(-1); if (dir === 'h') it.y += 0.5; else it.x -= 0.5; };

export function spread(ys, gap, low = -Infinity) {
  const runs = []; for (const y of ys) { let q = { n: 1, y }; for (let p = runs.at(-1); p && p.y + p.n * gap > q.y; p = runs.at(-1)) { runs.pop(); q = { n: p.n + q.n, y: (p.n * p.y + q.n * (q.y - p.n * gap)) / (p.n + q.n) }; } runs.push(q); }
  const out = runs.flatMap((q) => Array.from({ length: q.n }, (_, i) => q.y + i * gap)); out.forEach((y, i) => { out[i] = Math.max(y, i ? out[i - 1] + gap : low); }); return out;
}

export function rows(S, x, y, heads, list, ends, h = 2.1, step = 4) {
  heads.forEach((s, k) => S.T(s, x + ends[k], y, h, { bold: true, align: k ? 'right' : 'left' })); S.P([[x, y - 1.6], [x + ends.at(-1), y - 1.6]], THIN);
  list.forEach((r, j) => r.forEach((v, k) => S.T(v, x + ends[k], y - 5 - j * step, h, { align: k ? 'right' : 'left' }))); return y - 5 - list.length * step;
}
/** A sentence in lines no wider than w: by the letters themselves, not by how many they are. */
export function wrapTo(text, w, h) { const out = ['']; for (const q of String(text).split(' ')) { const l = out.at(-1); if (l && textWidth(l + ' ' + q, h) > w) out.push(q); else out[out.length - 1] = l ? l + ' ' + q : q; } return out; }
export function lines(S, x, y, w, texts, { h = 2, gap = 1.1, floor = 14 } = {}) {
  let left = 0; for (const s of texts) { const l = wrapTo(s, w, h); if (left || y - (l.length - 1) * h * 1.55 < floor) { left++; continue; } for (const q of l) { S.T(q, x, y, h); y -= h * 1.55; } y -= gap; } return { y, left };
}
/** What its pieces of a table need in width: the right end of each column, with `air` between them. */
export function endsOf(heads, list, { h = 2.1, air = 3.2 } = {}) { let x = 0; return heads.map((s, k) => { const w = Math.max(textWidth(s, h, true), ...list.map((r) => textWidth(r[k], h))); if (!k) { x = w; return 0; } x += air + w; return x; }); }

export function broken(S, [x0, y0], [x1, y1], size = 1.2) {
  const L = Math.hypot(x1 - x0, y1 - y0), u = [(x1 - x0) / L, (y1 - y0) / L], v = [-u[1], u[0]], at = (d, o) => [x0 + u[0] * d + v[0] * o, y0 + u[1] * d + v[1] * o], m = L / 2, k = Math.min(size, L / 4);
  S.P([at(-2, 0), at(m - k, 0), at(m - k / 2, size), at(m + k / 2, -size), at(m + k, 0), at(L + 2, 0)], THIN);
}

const cross = ([ax, ay], [bx, by], b) => { let s = 0, e = 1; for (const [p, d, lo, hi] of [[ax, bx - ax, b.x0, b.x1], [ay, by - ay, b.y0, b.y1]]) { if (Math.abs(d) < 1e-9) { if (p < lo || p > hi) return false; continue; } const m = (lo - p) / d, n = (hi - p) / d; s = Math.max(s, Math.min(m, n)); e = Math.min(e, Math.max(m, n)); } return s <= e; };
export function wordBox(it, pad = 0.4) { const w = textWidth(it.s, it.h, it.bold), dx = it.align === 'center' ? -w / 2 : it.align === 'right' ? -w : 0, up = Math.abs(it.rot || 0) > 1; return up ? { x0: it.x - it.h - pad, x1: it.x + it.h * 0.25 + pad, y0: it.y + dx - pad, y1: it.y + dx + w + pad } : { x0: it.x + dx - pad, x1: it.x + dx + w + pad, y0: it.y - 0.25 * it.h - pad, y1: it.y + it.h * 0.8 + pad }; }
/** Is a box free of all that is drawn: words, lines and rings; or, with `words`, of words only. */
export function free(S, b, keep = [], words = false) {
  const meet = (q) => q.x0 < b.x1 && b.x0 < q.x1 && q.y0 < b.y1 && b.y0 < q.y1; if (keep.some(meet)) return false;
  return !S.items.some((it) => (it.k === 'text' ? meet(wordBox(it)) : words ? false : it.k === 'circle' ? (() => { const c = [Math.max(b.x0, Math.min(b.x1, it.c[0])), Math.max(b.y0, Math.min(b.y1, it.c[1]))], near = Math.hypot(c[0] - it.c[0], c[1] - it.c[1]), far = Math.max(...[b.x0, b.x1].flatMap((x) => [b.y0, b.y1].map((y) => Math.hypot(x - it.c[0], y - it.c[1])))); return near <= it.r && far >= it.r; })() : it.k === 'path' && it.pts.some((p, i) => { const q = it.pts[i + 1] || (it.closed ? it.pts[0] : null); return q && cross(p, q, b); })));
}
export function letter(S, s, [x, y], { keep = [], far = null, from = 0 } = {}) {
  const R = 2.4, words = S.items.filter((it) => it.k === 'text').map((it) => wordBox(it)); let at = null;
  // near it first, with a line over no word; on a crowded drawing as far as there is room, then over the lines, and in the end over anything, but never off the sheet
  for (const [most, out, over, on, step] of [[46, keep, false], ...(far ? [[220, far, false], [220, far, true], [400, far, true, false, 1], [220, far, false, true], [400, far, true, true, 1]] : [])]) for (let d = 5; d < most && !at; d += step || 1.5) for (let k = 0, n = step ? 72 : 24; k < n && !at; k++) { const a = from + (k % 2 ? -1 : 1) * Math.ceil(k / 2) * 2 * Math.PI / n, c = [x + d * Math.cos(a), y + d * Math.sin(a)], b = { x0: c[0] - R - 0.6, x1: c[0] + R + 0.6, y0: c[1] - R - 0.6, y1: c[1] + R + 0.6 }; if (free(S, b, out, on) && (over || !words.some((w) => cross([x, y], c, w)))) at = [c, d, a]; }
  const [c, d, a] = at || [[x + 6 * Math.cos(from), y + 6 * Math.sin(from)], 6, from]; S.C([x, y], 0.5, { w: 0.25, fill: true }); S.P([[x, y], [x + (d - R) * Math.cos(a), y + (d - R) * Math.sin(a)]], THIN); S.C(c, R, { w: 0.25 }); S.T(s, c[0], c[1] - 0.9, 2.6, { bold: true, align: 'center' }); return !!at;
}
