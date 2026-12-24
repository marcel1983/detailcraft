/* SPDX-License-Identifier: Apache-2.0 */
/**
 * curve-outline.js — the outline of a rolled member as it is seen from any side, also along the plane of its bend, where one part of it stands in front of another. No DOM.
 *
 *   seenOutline(part, xs, P)   → [[[x, y] …] …] closed loops, the outer ones counter-clockwise and the largest first, holes the other way; or null when it does not close.
 *                                 xs: places along the part (curve.js stations) · P: its map from the world to the view (mm)
 *   unionOf(polys)             → the same of convex polygons, each counter-clockwise
 *
 * Between two places the steel is seen as the convex hull of its section at both (the straight piece between them; a section's hollows are not outline). The outline is what
 * is on the edge of one such hull and inside none of the others.
 */
import { rolledPoint } from './curve.js';

const EPS = 1e-3, GRID = 1e-3;   // mm of the model
const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
function hull(pts) {   // rounded: corners one behind the other are in line, not in the order of their last digits
  const r = (v) => Math.round(v * 1e6) / 1e6, p = pts.map((q) => [r(q[0]), r(q[1])]).sort((a, b) => a[0] - b[0] || a[1] - b[1]), half = (l) => { const h = []; for (const q of l) { while (h.length > 1 && cross(h.at(-2), h.at(-1), q) <= 1e-6) h.pop(); h.push(q); } h.pop(); return h; };
  return [...half(p), ...half(p.reverse())];
}
const areaOf = (l) => l.reduce((s, p, i) => { const q = l[(i + 1) % l.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0) / 2;

export function unionOf(polys) {
  const list = polys.map((p) => { const xs = p.map((q) => q[0]), ys = p.map((q) => q[1]); return { p, b: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)], e: p.map((a, i) => { const c = p[(i + 1) % p.length], l = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1; return { a, c, l, n: [(c[1] - a[1]) / l, (a[0] - c[0]) / l] }; }) }; });   // n: outward
  // by cells, so that a long helix does not ask every piece about every other
  const size = Math.max(1, ...list.map((q) => Math.max(q.b[2] - q.b[0], q.b[3] - q.b[1]))), cells = new Map(), key = (i, j) => i + ',' + j, span = (b) => [0, 1, 2, 3].map((k) => Math.floor((b[k] + (k < 2 ? -1 : 1)) / size));
  list.forEach((q, k) => { const [a, b, c, d] = span(q.b); for (let i = a; i <= c; i++) for (let j = b; j <= d; j++) { const s = key(i, j); (cells.get(s) || cells.set(s, []).get(s)).push(k); } });
  const kept = new Map(), id = (p) => Math.round(p[0] / GRID) + ':' + Math.round(p[1] / GRID);
  list.forEach((q, k) => {
    const near = new Set(), [a, b, c, d] = span(q.b); for (let i = a; i <= c; i++) for (let j = b; j <= d; j++) for (const o of cells.get(key(i, j)) || []) if (o !== k) near.add(o);
    const others = [...near].map((o) => ({ ...list[o], first: o < k })).filter((o) => o.b[0] < q.b[2] + 1 && o.b[2] > q.b[0] - 1 && o.b[1] < q.b[3] + 1 && o.b[3] > q.b[1] - 1);
    for (const e of q.e) {
      const at = (t) => [e.a[0] + (e.c[0] - e.a[0]) * t, e.a[1] + (e.c[1] - e.a[1]) * t], cuts = [0, 1], hid = [];
      for (const o of others) {   // where the line a little outside this edge is within the other piece: one stretch, as it is convex
       for (const side of o.first ? [EPS, -EPS] : [EPS]) {   // … or, of two edges that lie one on the other, a little inside it: the first piece's is kept
        let t0 = 0, t1 = 1;
        for (const f of o.e) { const s0 = (e.a[0] + e.n[0] * side - f.a[0]) * f.n[0] + (e.a[1] + e.n[1] * side - f.a[1]) * f.n[1], s1 = (e.c[0] + e.n[0] * side - f.a[0]) * f.n[0] + (e.c[1] + e.n[1] * side - f.a[1]) * f.n[1]; if (s0 > 0 && s1 > 0) { t1 = -1; break; } if (s0 > 0) t0 = Math.max(t0, s0 / (s0 - s1)); else if (s1 > 0) t1 = Math.min(t1, s0 / (s0 - s1)); }
        if (t1 > t0) hid.push([t0, t1]);
       }
      }
      hid.sort((x, y) => x[0] - y[0]); let from = 0; const open = [], tol = 0.06 / e.l;   // specks where three edges cross are left out: the ends of the others are put together over them
      for (const [t0, t1] of hid) { if (t0 > from + tol) open.push([from, t0]); from = Math.max(from, t1); }
      if (from < 1 - tol) open.push([from, 1]);
      for (const [t0, t1] of open) { const s = [at(t0), at(t1)], w = id(s[0]) + '>' + id(s[1]); if (!kept.has(w)) kept.set(w, s); }
    }
  });
  return chained([...kept.values()]);
}

/** Stretches of outline put end to end: from each to the one that starts nearest to where it stops. null: one is left open. */
function chained(list) {
  const REACH = 1.5, cells = new Map(), cell = (v) => Math.floor(v / REACH), left = new Set(list), out = [];   // two edges that meet at a sharp corner are both left short of it, by a little
  for (const s of list) { const k = cell(s[0][0]) + ',' + cell(s[0][1]); (cells.get(k) || cells.set(k, []).get(k)).push(s); }
  const next = (p, d) => {
    let best = null, least = Infinity;
    for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (const s of cells.get((cell(p[0]) + i) + ',' + (cell(p[1]) + j)) || []) {
      if (!left.has(s)) continue; const far = Math.hypot(s[0][0] - p[0], s[0][1] - p[1]); if (far > REACH) continue;
      const e = [s[1][0] - s[0][0], s[1][1] - s[0][1]], turn = Math.abs(Math.atan2(d[0] * e[1] - d[1] * e[0], d[0] * e[0] + d[1] * e[1])), cost = Math.round(far / 0.1) * 10 + turn; if (cost < least) { least = cost; best = s; }
    }
    return best;
  };
  for (const s of list) {
    if (!left.delete(s)) continue;
    const pts = [s[0], s[1]]; let q = s;
    for (;;) {
      const p = pts.at(-1), home = Math.hypot(p[0] - s[0][0], p[1] - s[0][1]), n = next(p, [q[1][0] - q[0][0], q[1][1] - q[0][1]]);
      if (pts.length > 2 && home <= REACH && (!n || home <= Math.hypot(n[0][0] - p[0], n[0][1] - p[1]) + 1e-9)) break;
      if (!n) return null;
      left.delete(n); q = n; if (Math.hypot(n[0][0] - p[0], n[0][1] - p[1]) > 0.05) pts.push(n[0]); pts.push(n[1]);
    }
    const loop = tidy(pts); if (loop.length > 2 && Math.abs(areaOf(loop)) > 1) out.push(loop);
  }
  return out.length ? out.sort((a, b) => Math.abs(areaOf(b)) - Math.abs(areaOf(a))) : null;
}
/** Without points that are one with the one before, or on the line between their neighbors. */
function tidy(pts) {
  const a = pts.filter((p, i) => { const q = pts[(i + 1) % pts.length]; return Math.hypot(p[0] - q[0], p[1] - q[1]) > 0.05; });
  const out = []; let gone = [];   // from the last point kept: what is dropped after it must all lie on the line to the next one
  a.forEach((p, i) => {
    const o = out.at(-1), q = a[(i + 1) % a.length]; if (!o) { out.push(p); return; }
    const l = Math.hypot(q[0] - o[0], q[1] - o[1]); if (l > 1e-9 && [...gone, p].every((r) => Math.abs(cross(o, q, r)) / l <= 0.01)) gone.push(p); else { out.push(p); gone = []; }
  });
  return out;
}

export function seenOutline(part, xs, P) {
  const ring = hull(part.profile.loops[0]), at = xs.map((x) => ring.map(([u, v]) => P(rolledPoint(part, x, u, v)))), polys = [];
  for (let i = 0; i + 1 < at.length; i++) { const h = hull([...at[i], ...at[i + 1]]); if (h.length > 2 && areaOf(h) > 1e-3) polys.push(h); }
  return polys.length ? unionOf(polys) : null;
}
