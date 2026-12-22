/* SPDX-License-Identifier: Apache-2.0 */
/**
 * prep-follow.js — a plate's edge preparations (prep.js) when its outline changes: each one stays on the edge of steel it was made
 * on, whatever number that edge has afterwards. No DOM.
 *
 *   followPreps(preps, from, to) → { preps, lost }
 *       from, to   the outer loop before and after, [[x, y, bulge?], …], both counter-clockwise and in the same axes
 *       preps      with their new `edge`. An edge cut in two by a new corner gives two records, the second without an `id`
 *       lost       how many had no edge left to stay on
 *
 * The corners that did not move tie the two loops together. Between two of them, the same number of corners means moved corners
 * (edge for edge); a different number means corners added or taken away (the edges that still lie on the old one).
 */
import { arcOf } from './plate.js';

const SAME = 0.01;    // mm: a corner that did not move
const ON = 0.05;      // mm: a point on an edge's line or arc
const TURN = Math.cos(Math.PI / 4);   // an edge with both corners moved is the same one when it runs within 45° of before
const mod = (i, n) => ((i % n) + n) % n;
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const edge = (loop, i) => { const a = loop[i], b = loop[(i + 1) % loop.length]; return { a, b, arc: arcOf(a, b, a[2] || 0) }; };

/** Where p is along an edge (0 at its start, 1 at its end), or null when it is not on its line or arc. */
function along(e, p) {
  if (e.arc) {
    const { c, r, a0, sweep } = e.arc;
    if (Math.abs(dist(p, c) - r) > ON) return null;
    const mid = a0 + sweep / 2, off = Math.atan2(Math.sin(Math.atan2(p[1] - c[1], p[0] - c[0]) - mid), Math.cos(Math.atan2(p[1] - c[1], p[0] - c[0]) - mid));
    return 0.5 + off / sweep;
  }
  const dx = e.b[0] - e.a[0], dy = e.b[1] - e.a[1], L = Math.hypot(dx, dy);
  if (L < 1e-6 || Math.abs((p[0] - e.a[0]) * dy - (p[1] - e.a[1]) * dx) / L > ON) return null;
  return ((p[0] - e.a[0]) * dx + (p[1] - e.a[1]) * dy) / (L * L);
}
/** Do two edges share a stretch of the same line or arc, run the same way? */
function sameLine(e, f) {
  if (!e.arc !== !f.arc) return false;
  const s = along(e, f.a), t = along(e, f.b);
  if (s === null || t === null || t <= s) return false;
  return Math.min(1, t) - Math.max(0, s) > 1e-6;
}
const direction = (e) => { const L = dist(e.a, e.b) || 1; return [(e.b[0] - e.a[0]) / L, (e.b[1] - e.a[1]) / L]; };
const sameWay = (e, f) => { const p = direction(e), q = direction(f); return p[0] * q[0] + p[1] * q[1] >= TURN; };

/** The corners both loops have, as [from index, to index] in order round the loop; [] when their order is not the same. */
function anchors(from, to) {
  const out = [];
  from.forEach((p, i) => { const j = to.findIndex((q) => dist(p, q) <= SAME); if (j >= 0) out.push([i, j]); });
  let turns = 0;
  for (let k = 0; k < out.length; k++) if (out[(k + 1) % out.length][1] <= out[k][1]) turns++;
  return turns <= 1 ? out : [];
}

/** No corner in common: with the same number of corners, the turn of the numbering that fits best (0 when it fits as it is). */
function bestShift(from, to) {
  const n = from.length, fits = (k) => from.every((_, i) => sameWay(edge(from, i), edge(to, (i + k) % n)));
  if (fits(0)) return 0;
  let best = 0, least = Infinity;
  for (let k = 0; k < n; k++) { const d = from.reduce((s, p, i) => s + dist(p, to[(i + k) % n]), 0); if (d < least - 1e-6) { least = d; best = k; } }
  return best;
}

/** For each edge of `from`, the edges of `to` it became. alike(i, k): do edges i and k of `from` have the same preparation? */
function edgeMap(from, to, alike) {
  const n = from.length, m = to.length, map = from.map(() => []);
  const online = (i, list) => list.filter((j) => sameLine(edge(from, i), edge(to, j)));
  const pts = anchors(from, to);
  if (!pts.length) {
    const k = n === m ? bestShift(from, to) : null;
    from.forEach((_, i) => { const j = k === null ? -1 : (i + k) % n; map[i] = j >= 0 && sameWay(edge(from, i), edge(to, j)) ? [j] : online(i, to.map((_, x) => x)); });
    return map;
  }
  pts.forEach(([i0, j0], k) => {
    const [i1, j1] = pts[(k + 1) % pts.length];
    const olds = mod(i1 - i0 - 1, n) + 1, news = mod(j1 - j0 - 1, m) + 1;   // edges between this corner and the next one in common
    const list = Array.from({ length: news }, (_, x) => (j0 + x) % m);
    for (let x = 0; x < olds; x++) {
      const i = (i0 + x) % n;
      if (olds === news && (olds <= 2 || x === 0 || x === olds - 1 || sameWay(edge(from, i), edge(to, list[x])))) { map[i] = [list[x]]; continue; }
      map[i] = online(i, list);
      if (!map[i].length && olds === 1 && news === 2) map[i] = list;   // a corner added and pulled off the edge: both halves are that edge
    }
    const a = i0, b = (i0 + 1) % n;
    if (olds === 2 && news === 1 && !map[a].length && !map[b].length && alike(a, b)) map[a] = map[b] = list;   // and put back: one edge again
  });
  return map;
}

export function followPreps(preps, from, to) {
  const same = (a, b) => !!a && !!b && ['type', 'angle', 'land', 'gap', 'side'].every((k) => a[k] === b[k]);
  const on = (i) => preps.find((g) => g.edge === i);
  const map = edgeMap(from, to, (i, k) => same(on(i), on(k))), out = [], taken = new Map();
  let lost = 0;
  for (const g of preps) {
    const at = map[g.edge] || [];
    let kept = false, own = false;
    for (const j of at) {
      const other = taken.get(j);
      if (other) { if (same(other, g)) kept = true; continue; }   // two edges that became one: one preparation
      const rec = { ...g, edge: j };
      if (own) delete rec.id;
      out.push(rec); taken.set(j, rec); kept = own = true;
    }
    if (!kept) lost++;
  }
  return { preps: out.sort((a, b) => a.edge - b.edge), lost };
}
