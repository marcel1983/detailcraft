/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — geometry only */
/**
 * cover/body.js — the sheets of a surface as faces and lines: what the 3D view draws and what a click hits. Pure: no DOM, no three.js. Millimetres; u across the sheets, s along their ribs, h out of the plane.
 *
 *   edgeOf(made) → the ring the sheets go to, overhangs included          partsOf(ring, holes, u0, u1) → the trapezoids { a, b, lo, hi } between two lines along the ribs
 *   facesIn(ring, holes) → [[[u, s] × 4]]    a whole surface as faces of four corners
 *   foldsOf(shape, from, wide) → [[x0, h0, x1, h1]]     the folds of a sheet from `from` of its section on; a narrow one is cut, one that is wider than its folds goes on flat. Of a shape by legs a fold may stand upright (x1 = x0) or go back (x1 < x0)
 *   fromOf(made, piece) → where in the section of a whole sheet this piece begins: the ribs of a ripped sheet go on from the one beside it, and those of a wave that is turned over
 *   isPlain(piece) → a square end and no notch: one body, made longer or shorter, does for all of them
 *   pieceBody(made, piece, ribs) → [[[u, s, h] × 4]]    faces of one that is cut askew or notched                 pieceLines(made, piece) → [[[u, s], [u, s]]]
 *   pieceAt(made, u, s) → the piece that is on top there, or null (a hole, or past the edge)
 *   blocksOf(made, wide, long) → [{ pieces, mid: [u, s], r }]       neighbours together, so that what is out of sight is not drawn
 */
import { outlineWith, strip } from './lay.js';
import { shapeProfile, turnsOver } from './shapes.js';

const E = 1e-6;
export const edgeOf = (made) => outlineWith(made.ring, made.rules?.over);
export const partsOf = (ring, holes, u0, u1) => strip([ring, ...holes], u0, u1);
const span = (P, k) => { const v = P.map((p) => p[k]); return [Math.min(...v), Math.max(...v)]; };
export function facesIn(ring, holes = []) { const [a, b] = span(ring, 0); return partsOf(ring, holes, a, b).map((t) => [[t.a, t.lo[0]], [t.b, t.lo[1]], [t.b, t.hi[1]], [t.a, t.hi[0]]]); }

const folds = new Map();
export function foldsOf(shape, from, wide) {
  const key = [shape.form, shape.cover, shape.pitch, shape.depth, shape.top, shape.base, shape.low, shape.lapped, shape.form === 'free' ? JSON.stringify(shape.legs) : '', from.toFixed(2), wide.toFixed(2)].join('|'), had = folds.get(key); if (had) return had;
  const { pts } = shapeProfile(shape), end = from + wide, out = []; let x = from; if (shape.form === 'free') { x = cutLegs(pts, from, end, out); pts.length = 0; }
  for (let i = 1; i < pts.length; i++) {
    const [ax, ah] = pts[i - 1], [bx, bh] = pts[i], x0 = Math.max(ax, from), x1 = Math.min(bx, end); if (x1 - x0 < E) continue; const at = (v) => ah + (bh - ah) * (v - ax) / (bx - ax);
    out.push([x0 - from, at(x0), x1 - from, at(x1)]); x = x1;
  }
  if (end - x > E) out.push([x - from, 0, end - from, 0]);
  if (folds.size > 200) folds.clear(); folds.set(key, out); return out;
}
/** The same where the folds go any way: each is cut to the strip by itself. → how far they reach */
function cutLegs(pts, from, end, out) {
  let far = from;
  for (let i = 1; i < pts.length; i++) {
    const [a, b] = [pts[i - 1], pts[i]], d = b[0] - a[0]; if (Math.abs(d) < E) { if (a[0] >= from - E && a[0] <= end + E) out.push([a[0] - from, a[1], a[0] - from, b[1]]); continue; }
    const at = (v) => a[1] + (b[1] - a[1]) * (v - a[0]) / d, inside = (v) => Math.max(from, Math.min(end, v)), x0 = inside(a[0]), x1 = inside(b[0]); if (Math.abs(x1 - x0) < E) continue; out.push([x0 - from, at(x0), x1 - from, at(x1)]); far = Math.max(far, x0, x1);
  }
  return far;
}
export function fromOf(made, p) {
  const W = made.shape.cover, whole = made.laid.pieces.find((q) => Math.abs(q.u1 - q.u0 - W) < 0.01); if (!W || !whole) return 0;
  const k = Math.floor(((p.u0 + p.u1) / 2 - whole.u0) / W + E), a = p.u0 - (whole.u0 + k * W), half = k % 2 && turnsOver(made.shape) ? made.shape.pitch / 2 : 0; return half + (a > 0.01 && a < W ? a : 0);   // a wave that is turned over is one that begins half a wave later
}
export const isPlain = (p) => !p.site && !p.notches?.length;

/** What of the surface this piece is: the trapezoids of its strip, between its two ends. */
function own(made, p, a, b) {
  const out = []; for (const t of partsOf(edgeOf(made), made.holes, a, b)) { const lo = t.lo.map((v) => Math.max(v, p.s0)), hi = t.hi.map((v) => Math.min(v, p.s1)); if (hi[0] - lo[0] > E || hi[1] - lo[1] > E) out.push({ a: t.a, b: t.b, lo, hi: hi.map((v, i) => Math.max(v, lo[i])) }); } return out;
}
export function pieceBody(made, p, ribs) {
  const D = made.shape.depth / 2, list = ribs ? foldsOf(made.shape, fromOf(made, p), p.u1 - p.u0) : [[0, D, p.u1 - p.u0, D]];
  return list.flatMap(([x0, h0, x1, h1]) => {
    if (Math.abs(x1 - x0) < 0.01) { const u = p.u0 + x0, a = Math.max(p.u0, Math.min(p.u1 - 0.1, u - 0.05)); return own(made, p, a, a + 0.1).map((t) => { const lo = (t.lo[0] + t.lo[1]) / 2, hi = (t.hi[0] + t.hi[1]) / 2; return [[u, lo, h0], [u, lo, h1], [u, hi, h1], [u, hi, h0]]; }); }   // upright: as long as the sheet is there
    if (x1 < x0) [x0, h0, x1, h1] = [x1, h1, x0, h0]; const at = (u) => h0 + (h1 - h0) * (u - p.u0 - x0) / (x1 - x0); return own(made, p, p.u0 + x0, p.u0 + x1).map((t) => [[t.a, t.lo[0], at(t.a)], [t.b, t.lo[1], at(t.b)], [t.b, t.hi[1], at(t.b)], [t.a, t.hi[0], at(t.a)]]); });
}
export function pieceLines(made, p) {
  if (isPlain(p)) return [[[p.u0, p.s0], [p.u1, p.s0]], [[p.u1, p.s0], [p.u1, p.s1]], [[p.u1, p.s1], [p.u0, p.s1]], [[p.u0, p.s1], [p.u0, p.s0]]];
  const T = own(made, p, p.u0, p.u1), out = [];
  for (const t of T) {
    out.push([[t.a, t.lo[0]], [t.b, t.lo[1]]], [[t.a, t.hi[0]], [t.b, t.hi[1]]]);
    for (const [u, i] of [[t.a, 0], [t.b, 1]]) {   // its sides, but for what the next part of the same piece goes on from
      let left = [[t.lo[i], t.hi[i]]];
      for (const q of T) if (q !== t && Math.abs((i ? q.a : q.b) - u) < E) { const lo = q.lo[1 - i], hi = q.hi[1 - i]; left = left.flatMap(([a, b]) => [[a, Math.min(b, lo)], [Math.max(a, hi), b]].filter(([x, y]) => y - x > E)); }
      for (const [a, b] of left) if (b - a > E) out.push([[u, a], [u, b]]);
    }
  }
  return out;
}

export const within = (P, u, s) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const a = P[i], b = P[j]; if ((a[1] > s) !== (b[1] > s) && u < (b[0] - a[0]) * (s - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
export function pieceAt(made, u, s) {
  if (!within(edgeOf(made), u, s) || made.holes.some((h) => within(h, u, s))) return null; let best = null;
  for (const p of made.laid.pieces) if (u >= p.u0 - E && u <= p.u1 + E && s >= p.s0 - E && s <= p.s1 + E && (!best || p.row > best.row)) best = p;   // where two lap the upper one is on top
  return best;
}
export function blocksOf(made, wide = 40000, long = 25000) {
  const by = new Map(); for (const p of made.laid.pieces) { const k = Math.floor((p.u0 + p.u1) / 2 / wide) + ',' + Math.floor((p.s0 + p.s1) / 2 / long), l = by.get(k); if (l) l.push(p); else by.set(k, [p]); }
  return [...by.values()].map((pieces) => { const [a, b, c, d] = pieces.reduce((q, p) => [Math.min(q[0], p.u0), Math.max(q[1], p.u1), Math.min(q[2], p.s0), Math.max(q[3], p.s1)], [Infinity, -Infinity, Infinity, -Infinity]); return { pieces, mid: [(a + b) / 2, (c + d) / 2], r: Math.hypot(b - a, d - c) / 2 }; });
}
