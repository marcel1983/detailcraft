/* SPDX-License-Identifier: Apache-2.0
 * conn-solids.mjs — for the tests of connections: are two built parts in the same place, does a weld touch both its parts, do the bolts pass
 * through the holes of every ply. Works on points sampled in the parts' solids: sections with their copes, slots, holes and slanted ends, plates
 * with their outline.  const S = solids({ geom, plate, cuts }) with app/geom.js, app/plate.js and app/part-cuts.js.
 */
export function solids({ geom: g, plate: P, cuts: K }) {
  const memo = new WeakMap();
  const loopsAt = (p, x) => { let m = memo.get(p); if (!m) memo.set(p, m = { by: new Map() }); const k = Math.round(x * 2); if (!m.by.has(k)) m.by.set(k, K.sectionAt(p, x)); return m.by.get(k); };
  const holed = (p, x, u, v, less = 0) => p.holes.some((h) => { const [a, b] = h.face === 'web' ? [x - h.x, v - h.y] : [x - h.x, u - h.y]; if (h.face !== 'web' && h.face !== 'plate' && Math.sign(v) !== (h.face === 'bottom' ? -1 : 1)) return false; if (!h.slot) return Math.hypot(a, b) < h.d / 2 - less; const c = h.slot.a * Math.PI / 180, s = Math.max(-h.slot.run / 2, Math.min(h.slot.run / 2, a * Math.cos(c) + b * Math.sin(c))); return Math.hypot(a - s * Math.cos(c), b - s * Math.sin(c)) < h.d / 2 - less; });
  const coped = (p, x, v) => p.cuts.some((c) => c.kind === 'cope' && (c.end === 'start' ? x < c.length : x > p.length - c.length) && (c.side === 'top' ? v > p.profile.depth / 2 - c.depth : v < -p.profile.depth / 2 + c.depth));
  const isIn = (p, x, u, v) => {
    if (x < g.endX(p, 'start', u, v) || x > g.endX(p, 'end', u, v)) return false;
    if (p.outline) { if (Math.abs(v) > p.profile.depth / 2 || !P.inPolygon([x, u], P.tessellate(p.outline.pts, 6)) || (p.outline.inner || []).some((l) => P.inPolygon([x, u], P.tessellate(l, 6)))) return false; }
    else if (!loopsAt(p, x).some(([o, ...inner]) => P.inPolygon([u, v], o) && !inner.some((h) => P.inPolygon([u, v], h)))) return false;
    return !coped(p, x, v) && !holed(p, x, u, v);
  };
  /** Is a point of the model in the part's steel, `m` or more from its surface? */
  const inside = (p, w, m = 0) => { const { x, u, v } = g.toLocal(p.frame, w, p.voff); return isIn(p, x, u, v) && (!m || [[m, 0, 0], [-m, 0, 0], [0, m, 0], [0, -m, 0], [0, 0, m], [0, 0, -m]].every(([a, b, c]) => isIn(p, x + a, u + b, v + c))); };
  const box = (p) => { const b = [[1e9, 1e9, 1e9], [-1e9, -1e9, -1e9]], w = p.profile.width / 2, d = p.profile.depth / 2, ys = p.outline ? P.tessellate(p.outline.pts, 6).map((q) => q[1]) : [], u0 = Math.min(-w, ...ys), u1 = Math.max(w, ...ys), xs = p.outline ? P.tessellate(p.outline.pts, 6).map((q) => q[0]) : [0, p.length], x0 = Math.min(0, ...xs), x1 = Math.max(p.length, ...xs);
    for (const x of [x0, x1]) for (const u of [u0, u1]) for (const v of [-d, d]) g.toWorld(p.frame, x, u, v, p.voff).forEach((c, k) => { b[0][k] = Math.min(b[0][k], c); b[1][k] = Math.max(b[1][k], c); }); return b; };
  /** A point both parts have steel at (`m` inside each), or null. */
  function overlap(A, B, { m = 0.4, step = 4 } = {}) {
    const a = box(A), b = box(B), lo = a[0].map((v, k) => Math.max(v, b[0][k])), hi = a[1].map((v, k) => Math.min(v, b[1][k]));
    if (lo.some((v, k) => hi[k] - v < 2 * m)) return null;
    const n = lo.map((v, k) => Math.max(3, Math.min(40, Math.ceil((hi[k] - v) / step))));
    for (let i = 0; i < n[0]; i++) for (let j = 0; j < n[1]; j++) for (let k = 0; k < n[2]; k++) { const w = [i, j, k].map((q, c) => lo[c] + (hi[c] - lo[c]) * (q + 0.5) / n[c]); if (inside(A, w) && inside(B, w) && inside(A, w, m) && inside(B, w, m)) return w; }
    return null;
  }
  /** Every pair of these parts that are in the same place: ['a|b at x, y, z']. */
  const clashes = (parts, o) => parts.flatMap((a, i) => parts.slice(i + 1).map((b) => [a, b, overlap(a, b, o)])).filter((r) => r[2]).map(([a, b, w]) => a.id + '|' + b.id + ' at ' + w.map(Math.round));
  /** Do two parts come within `gap` of each other? */
  function touch(A, B, gap = 1.5) {
    const a = box(A), b = box(B), lo = a[0].map((v, k) => Math.max(v, b[0][k]) - gap), hi = a[1].map((v, k) => Math.min(v, b[1][k]) + gap);
    if (lo.some((v, k) => hi[k] < v)) return false;
    const n = lo.map((v, k) => Math.max(5, Math.min(70, Math.ceil((hi[k] - v) / 3)))), near = (p, w) => inside(p, w) || [0, 1, 2].some((k) => [-gap, gap].some((d) => { const q = [...w]; q[k] += d; return inside(p, q); }));
    for (let i = 0; i <= n[0]; i++) for (let j = 0; j <= n[1]; j++) for (let k = 0; k <= n[2]; k++) { const w = [i, j, k].map((q, c) => lo[c] + (hi[c] - lo[c]) * q / n[c]); if (near(A, w) && near(B, w)) return true; }
    return false;
  }
  /** Steel in the way of a bolt's or rod's shank (0.4 smaller than it is) between two places along it. */
  const blocked = (b, parts, from = 0, to = b.length) => { const s = Math.abs(b.axis[2]) > 0.9 ? [1, 0, 0] : g.norm(g.cross(b.axis, [0, 0, 1])), t = g.cross(b.axis, s); return parts.filter((p) => { for (let d = from + 0.5; d < to; d += 2) for (let i = 0; i < 9; i++) { const a = i * Math.PI / 4, r = i === 8 ? 0 : b.d / 2 - 0.2; if (inside(p, g.add(g.add(b.head, g.mul(b.axis, d)), g.add(g.mul(s, r * Math.cos(a)), g.mul(t, r * Math.sin(a)))), 0.05)) return true; } return false; }).map((p) => p.id); };
  return { inside, overlap, clashes, touch, blocked, box };
}
