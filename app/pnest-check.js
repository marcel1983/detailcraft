/* SPDX-License-Identifier: Apache-2.0 */
/**
 * pnest-check.js — a second look at pieces laid on a sheet, by another way than the one that laid them (pnest-fill.js): the real edges, one against the other, with their distances. Slow and plain on
 * purpose. No DOM. Millimeters.
 *
 *   checkSheet(sheet { L, W, out?, open? }, items [{ shape, x, y, a }], { gap, edge }) → [{ k: 'over' | 'near' | 'out' | 'edge', i, j?, d }]
 *       'over' two pieces run into each other · 'near' nearer than gap (d: how near) · 'out' off the sheet · 'edge' nearer to its edge than asked
 *   checkAll(job, result) → [{ sheet, … }] or { k: 'lost' | 'twice' | 'turn' | 'stock' }: also that every piece is there once, turned as its rule lets it, and no sheet used more often than there is
 *   edges(loop) → the loop as short straight edges        apart(P, Q, far) → the least distance between two such, far at most
 */
import { arcOf, inPolygon, loopBox } from './plate.js';
import { placed, edges } from './pnest-geo.js';
export { edges };
import { gapOf, edgeOf } from './pnest-run.js';

const SLIP = 0.05;   // how much of a distance is only rounding
function pointSeg(p, a, b) { const x = b[0] - a[0], y = b[1] - a[1], l = x * x + y * y, t = l ? Math.max(0, Math.min(1, ((p[0] - a[0]) * x + (p[1] - a[1]) * y) / l)) : 0; return Math.hypot(p[0] - a[0] - t * x, p[1] - a[1] - t * y); }
const side = (a, b, p) => (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]);
/** How far two edges are from each other; 0 when they cross. */
function segSeg(a, b, c, d) { if (side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0) return 0; return Math.min(pointSeg(a, c, d), pointSeg(b, c, d), pointSeg(c, a, b), pointSeg(d, a, b)); }
/** The least distance between the edges of two polygons, as far as `far` matters. */
export function apart(P, Q, far) {
  let best = far; const q = Q.map((c, i) => { const d = Q[(i + 1) % Q.length]; return [c, d, Math.min(c[0], d[0]), Math.max(c[0], d[0]), Math.min(c[1], d[1]), Math.max(c[1], d[1])]; });
  P.forEach((a, i) => { const b = P[(i + 1) % P.length], x0 = Math.min(a[0], b[0]) - best, x1 = Math.max(a[0], b[0]) + best, y0 = Math.min(a[1], b[1]) - best, y1 = Math.max(a[1], b[1]) + best; for (const [c, d, u0, u1, v0, v1] of q) { if (u0 > x1 || u1 < x0 || v0 > y1 || v1 < y0) continue; const s = segSeg(a, b, c, d); if (s < best) best = s; } });
  return best;
}
/** Do two outlines really cross, not only touch: an edge of each passes the other by more than rounding on both sides. With no margin asked, a distance of 0 does not say it. */
function crossed(P, Q) {
  const past = (a, b, c, d) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (!(l > 0)) return false; const u = side(a, b, c) / l, v = side(a, b, d) / l; return Math.min(u, v) < -SLIP && Math.max(u, v) > SLIP; };
  return P.some((a, i) => { const b = P[(i + 1) % P.length]; return Q.some((c, j) => { const d = Q[(j + 1) % Q.length]; return Math.min(a[0], b[0]) <= Math.max(c[0], d[0]) && Math.max(a[0], b[0]) >= Math.min(c[0], d[0]) && Math.min(a[1], b[1]) <= Math.max(c[1], d[1]) && Math.max(a[1], b[1]) >= Math.min(c[1], d[1]) && past(a, b, c, d) && past(c, d, a, b); }); });
}
const mid = (P) => { const [a, b] = P, l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, s = P.reduce((n, p, i) => { const q = P[(i + 1) % P.length]; return n + p[0] * q[1] - q[0] * p[1]; }, 0) > 0 ? 1 : -1; return [(a[0] + b[0]) / 2 - s * (b[1] - a[1]) / l * 1e-3, (a[1] + b[1]) / 2 + s * (b[0] - a[0]) / l * 1e-3]; };   // a point just inside

export function checkSheet(sheet, items, { gap = 0, edge = 0 } = {}) {
  const out = [], P = items.map((q) => { const s = placed(q.shape, q), o = edges(s.o); return { o, i: [...s.i, ...s.h.map(([x, y, d, run, dir]) => (run ? null : [[x - d / 2, y, 1], [x + d / 2, y, 1]])).filter(Boolean)].map(edges), b: loopBox(s.o), in: mid(o) }; });
  const rim = edges(sheet.out || [[0, 0], [sheet.L, 0], [sheet.L, sheet.W], [0, sheet.W]]), gone = (sheet.open || []).map(edges);
  P.forEach((p, i) => {
    const plain = !sheet.out && Math.min(p.b.x0, p.b.y0, sheet.L - p.b.x1, sheet.W - p.b.y1);
    if (sheet.out ? !inPolygon(p.in, rim) || p.o.some((q) => !inPolygon(q, rim) && Math.min(...rim.map((a, k) => pointSeg(q, a, rim[(k + 1) % rim.length]))) > SLIP) || crossed(p.o, rim) : plain < -SLIP) { out.push({ k: 'out', i }); return; }
    const d = sheet.out ? apart(p.o, rim, edge + 1) : plain; if (d < edge - SLIP) out.push({ k: 'edge', i, d }); for (const g of gone) { const round = p.i.find((l) => inPolygon(g[0], l)); if (inPolygon(p.in, g) || (!round && inPolygon(g[0], p.o)) || crossed(p.o, g) || (round && crossed(round, g))) { out.push({ k: 'out', i }); break; } const s = Math.min(apart(p.o, g, edge + 1), round ? apart(round, g, edge + 1) : Infinity); if (s < edge - SLIP) { out.push({ k: s <= 0 ? 'out' : 'edge', i, d: s }); break; } }
  });
  for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) {
    const a = P[i], b = P[j]; if (a.b.x0 > b.b.x1 + gap || b.b.x0 > a.b.x1 + gap || a.b.y0 > b.b.y1 + gap || b.b.y0 > a.b.y1 + gap) continue;
    let d = apart(a.o, b.o, gap + 1); const sit = (p, q) => { if (!inPolygon(p.in, q.o)) return null; const hole = q.i.find((l) => inPolygon(p.in, l)); if (!hole) return 0; return apart(p.o, hole, gap + 1); };   // one in an opening of the other
    if (d > 0) for (const s of [sit(a, b), sit(b, a)]) if (s !== null) d = Math.min(d, s);
    const over = (d <= 1e-6 && gap > 0) || overlap(a, b, d); if (over || d < gap - SLIP) out.push({ k: over ? 'over' : 'near', i, j, d });
  }
  return out;
}
/** With nothing asked between them two pieces may touch: they run into each other when one has a point well inside the other. */
function overlap(a, b, d) { if (d > 1e-6) return false; const deep = (p, q) => [...p.o, p.in].some((x) => inPolygon(x, q.o) && !q.i.some((l) => inPolygon(x, l)) && Math.min(...q.o.map((c, k) => pointSeg(x, c, q.o[(k + 1) % q.o.length]))) > SLIP); return deep(a, b) || deep(b, a); }

export function checkAll(job, r) {
  const out = [], opt = { gap: gapOf(job.set), edge: edgeOf(job.set) }, seen = job.groups.map(() => new Map()), used = job.groups.map(() => new Map());
  const turns = (s, a) => { const q = ((a % 360) + 360) % 360; return s.along ? q % 180 === 0 : job.set.turn === 'none' ? q === 0 : job.set.turn === '180' ? q % 180 === 0 : job.set.turn === '90' ? q % 90 === 0 : true; };
  r.sheets.forEach((s, n) => {
    const g = job.groups[s.g], sheet = s.sheet || g.stock[s.src]; if (!s.sheet && s.held === undefined) used[s.g].set(s.src, (used[s.g].get(s.src) || 0) + 1);
    for (const f of checkSheet(sheet, s.items.map((q) => ({ ...q, shape: job.shapes[q.k] })), opt)) if (!(s.items[f.i].fix && (f.j === undefined || s.items[f.j].fix))) out.push({ sheet: n, ...f });   // what the person fixed is the person's
    for (const q of s.items) { if (!q.fix && !turns(job.shapes[q.k], q.a)) out.push({ sheet: n, k: 'turn', i: s.items.indexOf(q) }); if (!q.fix) seen[s.g].set(q.k, (seen[s.g].get(q.k) || 0) + 1); }
  });
  job.groups.forEach((g, gi) => {
    const miss = new Map(); for (const q of r.left) if (q.g === gi) miss.set(q.k, (miss.get(q.k) || 0) + q.n); for (const p of g.parts) { const n = (seen[gi].get(p.k) || 0) + (miss.get(p.k) || 0); if (n < p.n) out.push({ k: 'lost', part: p.k }); if (n > p.n) out.push({ k: 'twice', part: p.k }); }
    for (const [i, n] of used[gi]) if (!g.stock[i].buy && n > (g.stock[i].have || 0)) out.push({ k: 'stock', src: i });
  });
  return out;
}
