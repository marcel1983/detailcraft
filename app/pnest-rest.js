/* SPDX-License-Identifier: Apache-2.0 */
/**
 * pnest-rest.js — what is left of a sheet and can be kept for the next job. No DOM. Millimeters.
 *
 * The sheet is cut in bands along its length, at the edges of the pieces; in each band everything to the right of the last piece is free. The cut that parts the remnant from the rest goes up in steps:
 * with one corner it is a straight cut across, with more it follows the pieces. The largest answer is found among all of them, no piece of it narrower than the least size asked.
 *
 *   restOf(sheet, items: [{ o: loop as it lies }], { clear, min: [long, short], steps }) → [{ out: loop, area }] the largest first
 *       clear: how far the cut stays from the pieces; steps: how many heights the cut may have (1: straight)
 */
import { loopArea, loopBox } from './plate.js';
import { chords } from './pnest-geo.js';

const r1 = (v) => Math.round(v * 10) / 10 + 0;
/** The farthest right a loop reaches between two heights, and the least left: [x0, x1] or null. */
function reach(poly, y0, y1) {
  let a = Infinity, b = -Infinity; const see = (x) => { if (x < a) a = x; if (x > b) b = x; };
  for (let i = 0; i < poly.length; i++) { const p = poly[i], q = poly[(i + 1) % poly.length]; if (Math.max(p[1], q[1]) < y0 || Math.min(p[1], q[1]) > y1) continue; const at = (y) => p[0] + (q[0] - p[0]) * (y - p[1]) / (q[1] - p[1]); if (p[1] >= y0 && p[1] <= y1) see(p[0]); if (q[1] >= y0 && q[1] <= y1) see(q[0]); if (p[1] !== q[1]) for (const y of [y0, y1]) if ((p[1] - y) * (q[1] - y) < 0) see(at(y)); }
  return b >= a ? [a, b] : null;
}
export function restOf(sheet, items, { clear = 5, min = [300, 300], steps = 2 } = {}) {
  const out = sheet.out || [[0, 0], [sheet.L, 0], [sheet.L, sheet.W], [0, sheet.W]], E = loopBox(out), fine = (l) => chords(l, 0.02), edge = fine(out), solid = [...items.map((q) => fine(q.o)), ...(sheet.open || []).map((l) => fine(l))], tall = [];
  const ys = [E.y0, E.y1]; for (const p of solid) { const b = p.reduce((s, q) => [Math.min(s[0], q[1]), Math.max(s[1], q[1])], [Infinity, -Infinity]); ys.push(b[0] - clear, b[1] + clear); tall.push(b); } if (sheet.out) for (const p of edge) ys.push(p[1]);
  let Y = [...new Set(ys.filter((y) => y >= E.y0 && y <= E.y1).map(r1))].sort((a, b) => a - b); if (Y.length > 90) { const s = (E.y1 - E.y0) / 80; Y = [E.y0, ...Array.from({ length: 79 }, (_, i) => r1(E.y0 + s * (i + 1))), E.y1]; }
  const n = Y.length - 1, X = [], R = [];
  for (let i = 0; i < n; i++) {
    const y0 = Y[i], y1 = Y[i + 1]; let x = E.x0, r = E.x1; solid.forEach((p, k) => { if (tall[k][1] + clear <= y0 + 0.05 || tall[k][0] - clear >= y1 - 0.05) return; const q = reach(p, y0 - clear, y1 + clear); if (q) x = Math.max(x, q[1] + clear); });
    if (sheet.out) { const cuts = [y0 + 1e-3, y1 - 1e-3, (y0 + y1) / 2].map((y) => { const c = []; for (let k = 0; k < edge.length; k++) { const p = edge[k], q = edge[(k + 1) % edge.length]; if ((p[1] > y) !== (q[1] > y)) c.push(p[0] + (q[0] - p[0]) * (y - p[1]) / (q[1] - p[1])); } return c.sort((a, b) => a - b); }); r = Math.min(...cuts.map((c) => c.at(-1) ?? E.x0)); x = Math.max(x, ...cuts.map((c) => c.at(-2) ?? E.x1)); }
    X.push(x); R.push(r);
  }
  // the best cut of the bands in at most `steps` runs of one x each; a run too small to keep is left as scrap
  const [long, short] = [Math.max(...min), Math.min(...min)], S = Math.max(1, steps), worth = Array.from({ length: n }, () => []);
  for (let i = 0; i < n; i++) { let x = -Infinity, r = Infinity; for (let j = i; j < n; j++) { x = Math.max(x, X[j]); r = Math.min(r, R[j]); const h = Y[j + 1] - Y[i], w = r - x; worth[i][j] = { v: w >= short && h >= short && Math.max(w, h) >= long ? w * h : 0, x, r }; } }
  const best = Array.from({ length: S + 1 }, () => new Array(n + 1).fill(null)); for (let s = 0; s <= S; s++) best[s][n] = { v: 0 };
  for (let i = n - 1; i >= 0; i--) for (let s = 0; s <= S; s++) { let b = { v: best[s][i + 1].v, skip: true }; if (s) for (let j = i; j < n; j++) { const w = worth[i][j]; if (!(w.v > 0)) continue; const v = w.v + best[s - 1][j + 1].v; if (v > b.v + 1) b = { v, j, w }; } best[s][i] = b; }
  const runs = []; for (let i = 0, s = S; i < n;) { const b = best[s][i]; if (b.skip || !b.w) { i++; continue; } runs.push({ x: b.w.x, r: b.w.r, y0: Y[i], y1: Y[b.j + 1], next: b.j + 1, i }); i = b.j + 1; s--; }
  const groups = []; for (const q of runs) { const g = groups.at(-1), p = g?.at(-1); if (p && p.next === q.i && Math.min(p.r, q.r) - Math.max(p.x, q.x) >= short) g.push(q); else groups.push([q]); }
  return groups.map((g) => {
    const L = [], T = []; for (const q of g) { L.push([q.x, q.y0], [q.x, q.y1]); T.push([q.r, q.y0], [q.r, q.y1]); } const loop = [...T, ...L.reverse()].map((p) => p.map(r1)), o = loop.filter((p, i) => { const a = loop[(i + loop.length - 1) % loop.length], b = loop[(i + 1) % loop.length]; return Math.abs((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0])) > 0.01; });
    return { out: o, area: Math.abs(loopArea(o)) };
  }).sort((a, b) => b.area - a.area);
}
