/* SPDX-License-Identifier: Apache-2.0 */
/**
 * frame-cross.js — members of an analytical model that pass through one another with no joint between them, so that no force goes from one to the other. DOM-free.
 *
 *   crossings(model, { tol = 5, most = 200 }) → [{ a, b, at: [x, y, z], gap }]     a, b: the drawn members (from.part); one row for each pair, at the place where they are nearest
 *
 * Straight lines between the joints: a rolled member is looked at as its short straight elements. An end of a member that nothing else touches is not a crossing: it is a
 * loose end, and those are told by their own list.
 */
const partOf = (m) => m.from?.part || m.id;

/** The nearest points of the segments p0-p1 and q0-q1: { gap, s, t, at } (s, t from 0 to 1). */
export function nearest(p0, p1, q0, q1) {
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cut = (v) => Math.min(1, Math.max(0, v));
  const u = sub(p1, p0), v = sub(q1, q0), w = sub(p0, q0), a = dot(u, u), b = dot(u, v), c = dot(v, v), d = dot(u, w), e = dot(v, w), D = a * c - b * b;
  let s = D > 1e-9 * a * c ? cut((b * e - c * d) / D) : 0, t = c > 0 ? (b * s + e) / c : 0;
  if (t < 0 || t > 1 || !(c > 0)) { t = cut(t); s = a > 0 ? cut((b * t - d) / a) : 0; }
  const P = p0.map((x, i) => x + u[i] * s), Q = q0.map((x, i) => x + v[i] * t);
  return { gap: Math.hypot(...sub(P, Q)), s, t, at: P };
}

export function crossings(model, { tol = 5, most = 200 } = {}) {
  const at = new Map(model.nodes.map((n) => [n.id, [n.x, n.y, n.z]])), meet = new Map(), nodesOf = new Map();
  const segs = model.members.filter((m) => at.has(m.i) && at.has(m.j)).map((m) => {
    const p = at.get(m.i), q = at.get(m.j), part = partOf(m);
    for (const n of [m.i, m.j]) { meet.set(n, (meet.get(n) || 0) + 1); if (!nodesOf.has(part)) nodesOf.set(part, new Set()); nodesOf.get(part).add(n); }
    return { m, part, p, q, lo: p.map((v, i) => Math.min(v, q[i]) - tol / 2), hi: p.map((v, i) => Math.max(v, q[i]) + tol / 2) };
  });
  for (const s of model.supports || []) meet.set(s.node, (meet.get(s.node) || 0) + 2);
  // along the longest side of the frame, only those that reach one another there
  const side = (i) => Math.max(...model.nodes.map((n) => n['xyz'[i]])) - Math.min(...model.nodes.map((n) => n['xyz'[i]]));
  if (!segs.length) return [];
  const size = [0, 1, 2].map(side), ax = size.indexOf(Math.max(...size)), out = new Map();
  segs.sort((a, b) => a.lo[ax] - b.lo[ax]);
  let live = [];
  for (const b of segs) {
    live = live.filter((a) => a.hi[ax] >= b.lo[ax]);
    for (const a of live) {
      if (a.part === b.part || [0, 1, 2].some((i) => a.lo[i] > b.hi[i] || b.lo[i] > a.hi[i])) continue;
      if ([a.m.i, a.m.j].some((n) => n === b.m.i || n === b.m.j)) continue;
      const near = nearest(a.p, a.q, b.p, b.q); if (near.gap > tol) continue;
      const end = (x, f) => (f < 1e-9 ? x.m.i : f > 1 - 1e-9 ? x.m.j : null), ends = [end(a, near.s), end(b, near.t)];
      if (ends.some((n) => n && meet.get(n) === 1)) continue;                                      // a loose end beside it
      if ([...nodesOf.get(a.part)].some((n) => nodesOf.get(b.part).has(n) && Math.hypot(...at.get(n).map((v, i) => v - near.at[i])) < 10 * tol)) continue;      // joined right there
      const [p, q] = [a.part, b.part].sort(), key = p + '\n' + q, had = out.get(key);
      if (!had || near.gap < had.gap) out.set(key, { a: p, b: q, at: near.at, gap: near.gap });
      if (out.size >= most) return [...out.values()];
    }
    live.push(b);
  }
  return [...out.values()];
}
