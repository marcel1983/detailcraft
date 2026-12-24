/* SPDX-License-Identifier: Apache-2.0 */
/**
 * curve-clash.js — a member of several runs or a helix as the clash check takes it (clash.js solids): straight pieces, end to end, that follow its line. No DOM.
 *
 *   rolledClash(part, err = 0.5) → [{ frame, L, loops, voff, cuts, box, depth, lug, ends? }]     no fiber of the steel is further than err (mm) from its piece
 *
 * A straight run is one piece. The piece at an end is at least as long as the copes there, which it keeps. An end trimmed on a plane is cut on it.
 */
import { axesAt } from './curve.js';
import { lineOf, stations as onLine } from './curve-line.js';
import { toWorld, add, sub, mul, len, dot, cross, norm } from './geom.js';

export function rolledClash(p, err = 0.5) {
  const c = p.curve, L = p.length, out = Math.hypot(p.profile.width, p.profile.depth) / 2, copes = (p.cuts || []).filter((q) => q.kind === 'cope'), need = (e) => Math.max(0, ...copes.filter((q) => q.end === e).map((q) => q.length)), a = need('start'), b = L - need('end');
  let xs = onLine(lineOf(c), c.a, c.a + L, { err, out, least: 1 }).map((s) => s - c.a).filter((x) => (x <= 0 || x >= a) && (x >= L || x <= b));
  if (xs.length < 2) xs = [0, L];
  const way = (q) => add(add(mul(p.frame.x, q[0]), mul(p.frame.u, q[1])), mul(p.frame.v, q[2])), P = xs.map((x) => toWorld(p.frame, x, 0, 0, 0)), dirs = xs.slice(1).map((_, i) => { const d = sub(P[i + 1], P[i]); return mul(d, 1 / (len(d) || 1)); });
  return dirs.map((x, i) => {
    const v0 = way(axesAt(c, (xs[i] + xs[i + 1]) / 2).ev), v = norm(sub(v0, mul(x, dot(v0, x)))), u = cross(v, x), w = p.profile.width, d = p.profile.depth;
    // the outer fibers of a bend are longer than the line: each piece is made so much longer that no gap is left between two
    const more = (e) => (e ? out * Math.tan(Math.acos(Math.min(1, dot(x, e))) / 2) : 0), g0 = more(dirs[i - 1]), g1 = more(dirs[i + 1]), o = sub(P[i], mul(x, g0)), T = len(sub(P[i + 1], P[i])) + g0 + g1;
    const cuts = copes.filter((q) => (q.end === 'start' ? i === 0 : i === dirs.length - 1));
    const E = p.endCuts, cutBy = (e) => {   // the plane an end is trimmed on, in this piece's own axes
      const q = E?.[e]?.plane; if (!q) return null; const n = way(q.n), k = dot(n, x); if (Math.abs(k) < 0.05) return null;
      const P0 = sub(add(p.frame.o, way(q.p)), o); return { x0: dot(n, P0) / k, ku: -dot(n, u) / k, kv: -dot(n, v) / k };
    };
    const ends = E && (i === 0 || i === dirs.length - 1) ? { start: i === 0 ? cutBy('start') : null, end: i === dirs.length - 1 ? cutBy('end') : null } : null;
    return { ...(ends && (ends.start || ends.end) ? { ends: { endCuts: ends, length: T } } : {}), frame: { o, x, u, v }, L: T, loops: p.profile.loops, voff: p.voff || 0, cuts, depth: d, lug: false, box: { c: add(o, add(mul(x, T / 2), mul(v, p.voff || 0))), ax: [x, u, v], h: [T / 2, w / 2, d / 2] } };
  });
}
