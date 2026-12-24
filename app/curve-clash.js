/* SPDX-License-Identifier: Apache-2.0 */
/**
 * curve-clash.js — a rolled member (one arc, several runs or a helix) as the clash check takes it (clash.js solids): straight pieces, end to end, that follow its line. No DOM.
 *
 *   rolledClash(part, err = 0.5) → [{ frame, L, loops, voff, cuts, box, depth, lug, open, ends? }]     no fiber of the steel is further than err (mm) from its piece
 *
 * A straight run is one piece; a cope ends where a piece does, and every piece within it has its share of it. An end cut at an angle, or to sit on a tube, is cut on
 * every piece it reaches. open { start, end }: that end is not the steel's: the next piece goes on from it.
 */
import { axesAt, rolledPoint } from './curve.js';
import { lineOf, radii, stations as onLine } from './curve-line.js';
import { copeDepthAt, copeSloped } from './cope.js';
import { add, sub, mul, len, dot, cross, norm, endX } from './geom.js';

/** Where the pieces begin and end, along the part. */
function places(p, err, stops) {
  const c = p.curve, L = p.length, out = Math.hypot(p.profile.width, p.profile.depth) / 2; let xs;
  if (c.kind) {
    const W = lineOf(c); xs = onLine(W, c.a, c.a + L, { err: 0.8 * err, out, least: 1 }).map((s) => s - c.a);
    const turn = Math.max(...radii(W).map((g) => Math.abs(g.twist))), n = Math.ceil(L * turn * out / (0.8 * err));   // a helix: the section turns about the line besides
    if (n >= xs.length) xs = Array.from({ length: n + 1 }, (_, i) => (i === n ? L : L * i / n));
  }
  else {   // along the chord
    const a = (x) => Math.asin(Math.max(-1, Math.min(1, (x - c.x0) / c.R))), a0 = a(0), a1 = a(L), n = Math.max(1, Math.min(400, Math.ceil((a1 - a0) / (2 * Math.acos(Math.max(0, 1 - 0.8 * err / (c.R + out)))))));
    xs = Array.from({ length: n + 1 }, (_, i) => (i === 0 ? 0 : i === n ? L : c.x0 + c.R * Math.sin(a0 + (a1 - a0) * i / n)));
  }
  for (const x of stops) if (x > 1 && x < L - 1) xs.push(x);
  xs = xs.sort((a, b) => a - b).filter((x, i, l) => !i || x - l[i - 1] > 0.5 || stops.includes(x));
  return xs.length < 2 ? [0, L] : xs;
}

export function rolledClash(p, err = 0.5) {
  const L = p.length, w = p.profile.width, d = p.profile.depth, out = Math.hypot(w, d) / 2, E = p.endCuts || {}, copes = (p.cuts || []).filter((q) => q.kind === 'cope').map((q) => (q.end === 'start' ? { ...q, a: 0, b: Math.min(L, q.length) } : { ...q, a: Math.max(0, L - q.length), b: L }));
  const xs = places(p, err, copes.flatMap((q) => [q.a, q.b])), f = p.frame, voff = p.curve.kind ? 0 : p.voff || 0;
  const way = (q) => add(add(mul(f.x, q[0]), mul(f.u, q[1])), mul(f.v, q[2])), mid = (x) => { const A = axesAt(p.curve, x); return add(add(f.o, mul(f.v, voff)), way(A.o)); };
  const P = xs.map(mid), dirs = xs.slice(1).map((_, i) => { const q = sub(P[i + 1], P[i]); return mul(q, 1 / (len(q) || 1)); }), n = dirs.length, corners = [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]];
  // what an end is cut on, in the model, and how far along the part it goes
  const cut = {};
  for (const e of ['start', 'end']) {
    const q = E[e], x0 = e === 'start' ? 0 : L; if (!q) { cut[e] = { n: norm(way(axesAt(p.curve, x0).ex)), p: mid(x0), reach: x0 }; continue; }   // square to the line there, which the piece that ends there is not quite
    if (q.saddle) {   // the other tube stands off the piece's own end
      const A = axesAt(p.curve, x0), at = (v) => way(add(add(mul(A.ex, v[0]), mul(A.eu, v[1])), mul(A.ev, v[2]))), S = q.saddle, rim = p.profile.loops.flatMap((l) => l.map(([u, v]) => endX(p, e, u, v)));
      cut[e] = { S: { ...S, A: at(S.A), P: add(mid(x0), at([S.P[0] - x0, S.P[1], S.P[2]])) }, reach: e === 'start' ? Math.max(...rim) : Math.min(...rim) };
    } else {
      const X = corners.map(([u, v]) => endX(p, e, u, v)), Q = corners.map(([u, v], i) => rolledPoint(p, X[i], u, v)), N = q.plane ? way(q.plane.n) : cross(sub(Q[2], Q[0]), sub(Q[3], Q[1]));
      cut[e] = { n: norm(N), p: q.plane ? add(add(f.o, mul(f.v, voff)), way(q.plane.p)) : mul(Q.reduce(add), 0.25), reach: e === 'start' ? Math.max(...X) : Math.min(...X) };
    }
  }
  const list = dirs.map((x, i) => {
    const v0 = way(axesAt(p.curve, (xs[i] + xs[i + 1]) / 2).ev), v = norm(sub(v0, mul(x, dot(v0, x)))), u = cross(v, x), stop = (s) => copes.some((q) => (q.end === 'start' ? q.b : q.a) === s);
    // the outer fibers of a bend are longer than the line: each piece is made so much longer that no gap is left between two; not into a cope
    const more = (e, s) => (e && !stop(s) ? out * Math.tan(Math.acos(Math.min(1, dot(x, e))) / 2) : 0), tip = (s) => out * Math.tan(Math.acos(Math.min(1, dot(x, way(axesAt(p.curve, s).ex))))), g0 = i ? more(dirs[i - 1], xs[i]) : tip(0), g1 = i < n - 1 ? more(dirs[i + 1], xs[i + 1]) : tip(L), o = sub(P[i], mul(x, g0)), T = len(sub(P[i + 1], P[i])) + g0 + g1, m = (xs[i] + xs[i + 1]) / 2;
    const along = (s) => xs[i] + (s - g0) * (xs[i + 1] - xs[i]) / Math.max(T - g0 - g1, 1e-9);   // from the piece to the part
    const cuts = copes.filter((q) => m > q.a && m < q.b).map((q) => { const at = (s) => copeDepthAt(q, q.end === 'start' ? along(s) : L - along(s)), l = T + 1; return { kind: 'cope', end: 'start', side: q.side, length: l, depth: at(0), ...(copeSloped(q) ? { depthIn: Math.max(at(l), 1e-6) } : {}) }; });
    const face = (e) => {
      const q = cut[e]; if (!q || (e === 'start' ? xs[i] > q.reach + 1 : xs[i + 1] < q.reach - 1)) return null;
      if (q.S) return { saddle: { ...q.S, A: [dot(q.S.A, x), dot(q.S.A, u), dot(q.S.A, v)], P: ((r) => [dot(r, x), dot(r, u), dot(r, v)])(sub(q.S.P, o)) } };
      const k = dot(q.n, x); if (Math.abs(k) < 0.02) return null; return { x0: dot(q.n, sub(q.p, o)) / k, ku: -dot(q.n, u) / k, kv: -dot(q.n, v) / k };
    };
    const ends = { start: face('start'), end: face('end') };
    return { ...(ends.start || ends.end ? { ends: { endCuts: ends, length: T } } : {}), frame: { o, x, u, v }, L: T, loops: p.profile.loops, voff: 0, cuts, depth: d, lug: false, open: { start: i > 0, end: i < n - 1 }, box: { c: add(o, mul(x, T / 2)), ax: [x, u, v], h: [T / 2, w / 2, d / 2] } };
  });
  // a piece all on the far side of a cut is not there
  return list.filter((q) => !q.ends || corners.some(([u, v]) => endX(q.ends, 'end', u, v) - endX(q.ends, 'start', u, v) > 1e-6));
}
