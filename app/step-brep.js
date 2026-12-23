/* SPDX-License-Identifier: Apache-2.0 */
/**
 * step-brep.js — from the facets of a solid (step-solid.js) back to its true faces: flat ones, cylinders, cones. No DOM. Millimeters.
 *
 *   brep(S, facets) → { solids: [{ faces: [{ surf, out, ref?, loops: [[{ e, fwd }]] }] }], verts: [[x, y, z]], edges: [{ a, b, k, … }] }   or throws BrepError
 *     surf   the surface; out: its own normal points out of the steel (a cylinder's is away from its axis)
 *     ref    of a round one: the way from its axis where it is cut open, never inside the face
 *     loops  the first is the outer one; each a ring of edges, walked with the steel on the left as seen from outside
 *     edge   a, b: corners; k 'line' | 'circle' { c, n, r, ref } | 'ellipse' { c, n, ref, r1, r2 } | 'spline' { pts: control points, knots }, always from a to b;
 *            a circle or an ellipse runs counterclockwise about n
 * How: corners closer than 0.0005 mm are one; an edge with corners of others on it is cut there; the facets of one surface are put together and what is left
 * on their rim is the face's rim; where the rim changes from one neighbor to the next is a corner, moved onto the true surfaces that meet there; the piece of
 * rim between two corners is the line those two surfaces really meet in. Every edge must be used twice, once each way, or it is not a solid.
 */
import { planeOf } from './step-solid.js';
import { add3 as add, sub3 as sub, cross3 as cross, dot3 as dot, scale3 as mul, len3 as len } from './geom-vec.js';

export class BrepError extends Error { constructor(m) { super(m); this.name = 'BrepError'; } }
const WELD = 5e-4, ONTO = 4e-4;
const unit = (a) => { const l = len(a); return l > 1e-12 ? mul(a, 1 / l) : null; };

/** How far a point is off a surface, and the surface's direction there. */
/** The plane the two halves of a round surface meet in. */
const seamPlane = (ss) => { for (let i = 0; i < ss.length; i++) for (let j = i + 1; j < ss.length; j++) { const a = ss[i], b = ss[j]; if (a.seam && a.seam === b.seam) return [{ k: 'plane', n: a.seam.n, d: a.seam.d }]; } return []; };
export function off(s, p) {
  if (s.k === 'plane') return { d: dot(p, s.n) - s.d, n: s.n };
  const w = sub(p, s.o), h = dot(w, s.a), q = sub(w, mul(s.a, h)), l = len(q), e = l > 1e-9 ? mul(q, 1 / l) : [0, 0, 0];
  if (s.k === 'cyl') return { d: l - s.r, n: e };
  if (s.k === 'torus') { const x = l - s.R, m = Math.hypot(x, h) || 1e-12; return { d: m - s.r, n: add(mul(e, x / m), mul(s.a, h / m)) }; }
  const c = 1 / Math.hypot(1, s.t);
  return { d: (l - s.r - s.t * h) * c, n: mul(sub(e, mul(s.a, s.t)), c) };
}
/** The point nearest p that is on all of the surfaces (each step the shortest one that would reach them). */
function onto(ss, p, most = 1) {
  let q = p;
  for (let k = 0; k < 40; k++) {
    const r = ss.map((s) => off(s, q));
    if (Math.max(...r.map((o) => Math.abs(o.d))) < 1e-9) break;
    const n = r.length, M = r.map((a, i) => r.map((b, j) => dot(a.n, b.n) + (i === j ? 1e-9 : 0))), y = r.map((o) => o.d);
    for (let i = 0; i < n; i++) {   // least change: solve (N Nt) w = d
      let m = i; for (let j = i + 1; j < n; j++) if (Math.abs(M[j][i]) > Math.abs(M[m][i])) m = j;
      [M[i], M[m]] = [M[m], M[i]]; [y[i], y[m]] = [y[m], y[i]];
      if (Math.abs(M[i][i]) < 1e-14) { y[i] = 0; M[i][i] = 1; for (let j = i + 1; j < n; j++) M[i][j] = 0; continue; }
      for (let j = i + 1; j < n; j++) { const f = M[j][i] / M[i][i]; if (f) { for (let c = i; c < n; c++) M[j][c] -= f * M[i][c]; y[j] -= f * y[i]; } }
    }
    for (let i = n - 1; i >= 0; i--) { for (let j = i + 1; j < n; j++) y[i] -= M[i][j] * y[j]; y[i] /= M[i][i]; }
    q = r.reduce((a, o, i) => sub(a, mul(o.n, y[i])), q);
  }
  if (ss.some((s) => Math.abs(off(s, q).d) > 2e-5) || len(sub(p, q)) > most) throw new BrepError('corner');
  return q;
}

/** Corners as numbers, the near ones as one. */
function welder() {
  const pts = [], cells = new Map(), G = 0.01, key = (a, b, c) => a + ',' + b + ',' + c;
  return { pts, id(p) {
    const c = p.map((v) => Math.floor(v / G));
    for (let x = -1; x <= 1; x++) for (let y = -1; y <= 1; y++) for (let z = -1; z <= 1; z++) {
      if ((x < 0 && p[0] - c[0] * G > WELD) || (x > 0 && (c[0] + 1) * G - p[0] > WELD) || (y < 0 && p[1] - c[1] * G > WELD) || (y > 0 && (c[1] + 1) * G - p[1] > WELD) || (z < 0 && p[2] - c[2] * G > WELD) || (z > 0 && (c[2] + 1) * G - p[2] > WELD)) continue;
      for (const i of cells.get(key(c[0] + x, c[1] + y, c[2] + z)) || []) if (len(sub(pts[i], p)) < WELD) return i;
    }
    const k = key(...c), i = pts.push(p) - 1;
    if (!cells.has(k)) cells.set(k, []);
    cells.get(k).push(i);
    return i;
  } };
}

export function brep(S, facets) {
  const W = welder();
  let polys = facets.map((p) => ({ p, ids: p.v.map((q) => W.id(q)) }));
  for (const o of polys) o.ids = o.ids.filter((a, i) => a !== o.ids[(i + 1) % o.ids.length]);
  polys = polys.filter((o) => o.ids.length > 2);
  // an edge with other corners on it is as many edges
  const P = W.pts, axis = [0, 1, 2].map((i) => { let lo = Infinity, hi = -Infinity; for (const q of P) { if (q[i] < lo) lo = q[i]; if (q[i] > hi) hi = q[i]; } return hi - lo; }).reduce((m, v, i, l) => (v > l[m] ? i : m), 0);
  const order = P.map((_, i) => i).sort((a, b) => P[a][axis] - P[b][axis]), keys = order.map((i) => P[i][axis]), cuts = new Map();
  const first = (v) => { let a = 0, b = keys.length; while (a < b) { const m = (a + b) >> 1; if (keys[m] < v) a = m + 1; else b = m; } return a; };
  const between = (a, b) => {
    if (a > b) return [...between(b, a)].reverse();
    const k = a + '-' + b, had = cuts.get(k);
    if (had) return had;
    const p = P[a], d = sub(P[b], p), L = dot(d, d), lo = Math.min(p[axis], P[b][axis]) - ONTO, hi = Math.max(p[axis], P[b][axis]) + ONTO, on = [];
    for (let i = first(lo); i < keys.length && keys[i] <= hi; i++) {
      const j = order[i];
      if (j === a || j === b) continue;
      const w = sub(P[j], p), t = dot(w, d) / L;
      if (t <= 0 || t >= 1) continue;
      const x = w[0] - d[0] * t, y = w[1] - d[1] * t, z = w[2] - d[2] * t;
      if (x * x + y * y + z * z < ONTO * ONTO) on.push([t, j]);
    }
    const r = on.sort((x, y) => x[0] - y[0]).map((q) => q[1]);
    cuts.set(k, r);
    return r;
  };
  for (const o of polys) { const l = []; o.ids.forEach((a, i) => { l.push(a, ...between(a, o.ids[(i + 1) % o.ids.length])); }); o.ids = l; }

  // the facets of one surface that share an edge are one face
  const N = P.length, key = (a, b) => a * N + b, face = polys.map((_, i) => i), top = (i) => { while (face[i] !== i) { face[i] = face[face[i]]; i = face[i]; } return i; };
  const by = new Map();   // surface → its directed edges
  polys.forEach((o, i) => {
    const g = o.p.s * 2 + (o.p.f ? 1 : 0);
    let m = by.get(g); if (!m) by.set(g, m = new Map());
    o.ids.forEach((a, j) => { const b = o.ids[(j + 1) % o.ids.length], r = m.get(key(b, a)); if (r?.length) { const q = r.pop(); face[top(i)] = top(q); } else { const k = key(a, b), l = m.get(k); if (l) l.push(i); else m.set(k, [i]); } });
  });
  const rim = new Map();   // directed edge → its face
  for (const m of by.values()) for (const [k, l] of m) for (const i of l) { if (rim.has(k)) throw new BrepError('edge used twice'); rim.set(k, top(i)); }
  if (!rim.size) throw new BrepError('nothing left');
  const next = new Map();
  for (const [k, f] of rim) { const a = Math.floor(k / N), b = k % N; if (!rim.has(key(b, a))) throw new BrepError('open edge'); const q = f + ':' + a, l = next.get(q); if (l) l.push(b); else next.set(q, [b]); }

  const surfOf = (f) => S.list[polys[f].p.s], normal = (f, p) => { const o = polys[f].p, n = off(S.list[o.s], p).n; return o.f ? mul(n, -1) : n; };
  const rings = new Map();   // face → rings of corners
  for (const [k0, f] of rim) {
    const a0 = Math.floor(k0 / N), q0 = next.get(f + ':' + a0);
    if (!q0?.includes(k0 % N)) continue;
    const ring = [];
    let a = a0, b = k0 % N;
    for (;;) {
      const l = next.get(f + ':' + a); l.splice(l.indexOf(b), 1);
      ring.push(a);
      if (b === a0) break;
      const to = next.get(f + ':' + b);
      if (!to?.length) throw new BrepError('rim');
      let c = to[0];
      if (to.length > 1) {   // two rims touch in this corner: the sharpest turn to the left stays on the same one
        const n = normal(f, P[b]), d = sub(P[b], P[a]), ang = (x) => { const e = sub(P[x], P[b]); let t = Math.atan2(dot(cross(d, e), n), dot(d, e)); if (t > Math.PI - 1e-6) t = -Math.PI; return t; };
        c = to.reduce((m, x) => (ang(x) > ang(m) ? x : m));
      }
      a = b; b = c;
    }
    if (!rings.has(f)) rings.set(f, []);
    rings.get(f).push(ring);
  }

  // a corner is where the rim's neighbor changes
  const beside = (a, b) => rim.get(key(b, a)), corner = new Set();
  for (const l of rings.values()) for (const r of l) for (let i = 0; i < r.length; i++) {
    const a = r[(i + r.length - 1) % r.length], b = r[i], c = r[(i + 1) % r.length];
    if (beside(a, b) !== beside(b, c)) corner.add(b);
  }
  // a rim all along one neighbor has none: two are chosen, the same ones from both sides
  for (const l of rings.values()) for (const r of l) if (!r.some((v) => corner.has(v))) {
    const a = r.reduce((m, v) => Math.min(m, v)), d = (v) => len(sub(P[v], P[a])), b = r.reduce((m, v) => (d(v) > d(m) + 1e-6 || (Math.abs(d(v) - d(m)) <= 1e-6 && v < m) ? v : m));
    corner.add(a); corner.add(b);
  }
  const touch = new Map();
  for (const [k, f] of rim) for (const v of [Math.floor(k / N), k % N]) if (corner.has(v)) { if (!touch.has(v)) touch.set(v, new Set()); touch.get(v).add(polys[f].p.s); }
  const verts = [], vid = new Map();
  for (const v of corner) { const ss = [...touch.get(v)].map((s) => S.list[s]); vid.set(v, verts.push(onto([...ss, ...seamPlane(ss)], P[v], 12)) - 1); }

  const edges = [], known = new Map(), used = [], faces = [];
  for (const [f, l] of rings) {
    const loops = l.map((r) => {
      const n = r.length, at = r.findIndex((v) => corner.has(v));
      if (at < 0) throw new BrepError('ring');
      const w = Array.from({ length: n + 1 }, (_, i) => r[(at + i) % n]), out = [];
      for (let i = 0; i < n;) {
        let j = i + 1;
        while (!corner.has(w[j])) j++;
        const chain = w.slice(i, j + 1), g = beside(w[i], w[i + 1]), m = Math.min(chain[chain.length >> 1], chain[chain.length - 1 - (chain.length >> 1)]), a = chain[0], b = chain[chain.length - 1];
        const mid = chain.length > 2 ? m : -1, k1 = [Math.min(f, g), Math.max(f, g), Math.min(a, b), Math.max(a, b), mid].join(':');
        let e = known.get(k1);
        if (e === undefined) { e = edges.push({ a: vid.get(a), b: vid.get(b), ...meet(surfOf(f), surfOf(g), chain.map((v) => P[v]), verts[vid.get(a)], verts[vid.get(b)]) }) - 1; known.set(k1, e); used[e] = [0, 0]; }
        const fwd = a === b ? used[e][0] === 0 : edges[e].a === vid.get(a);
        used[e][fwd ? 0 : 1]++;
        out.push({ e, fwd });
        i = j;
      }
      return { ring: r, out };
    });
    faces.push({ f, surf: surfOf(f), out: polys[f].p.f !== true, loops });
  }
  if (used.some(([a, b]) => a !== 1 || b !== 1)) throw new BrepError('edge not used both ways');

  const facing = new Map();   // a round face's own side of its axis: where it is cut open to be flat is put opposite, out of the face
  polys.forEach((o, i) => { const f = top(i), s = S.list[o.p.s]; if (s.k === 'plane' || !rings.has(f)) return; const w = sub(mul(o.p.v.reduce((a, b) => add(a, b)), 1 / o.p.v.length), s.o), r = unit(sub(w, mul(s.a, dot(w, s.a)))); if (r) facing.set(f, add(facing.get(f) || [0, 0, 0], mul(r, planeOf(o.p.v).area))); });
  for (const q of faces) {
    if (q.surf.k !== 'plane') q.ref = mul(unit(facing.get(q.f)) || unit(cross(q.surf.a, Math.abs(q.surf.a[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0])), -1);
    if (q.surf.k === 'plane' && !q.out) { q.surf = { k: 'plane', n: mul(q.surf.n, -1), d: -q.surf.d }; q.out = true; }
    const size = (r) => {   // the ring's area, on the surface rolled out
      if (q.surf.k === 'plane') return planeOf(r.map((v) => P[v])).area;
      if (q.surf.k === 'torus') return planeOf(r.map((v) => P[v])).area;
      const s = q.surf, x = unit(Math.abs(s.a[2]) < 0.9 ? cross(s.a, [0, 0, 1]) : cross(s.a, [1, 0, 0])), y = cross(s.a, x);
      let last = null;
      const flat = r.map((v) => { const w = sub(P[v], s.o); let t = Math.atan2(dot(w, y), dot(w, x)); if (last !== null) { while (t - last > Math.PI) t -= 2 * Math.PI; while (t - last < -Math.PI) t += 2 * Math.PI; } last = t; return [t * s.r, dot(w, s.a)]; });
      return Math.abs(flat.reduce((m, p, i) => { const o = flat[(i + 1) % flat.length]; return m + p[0] * o[1] - o[0] * p[1]; }, 0)) / 2;
    };
    if (q.loops.length > 1) q.loops = q.loops.map((l) => [size(l.ring), l]).sort((a, b) => b[0] - a[0]).map((x) => x[1]);
    q.loops = q.loops.map((l) => l.out);
  }
  // pieces that do not touch are solids of their own
  const own = faces.map((_, i) => i), root = (i) => { while (own[i] !== i) i = own[i] = own[own[i]]; return i; }, seen = new Map();
  faces.forEach((q, i) => { for (const l of q.loops) for (const { e } of l) { if (seen.has(e)) own[root(i)] = root(seen.get(e)); else seen.set(e, i); } });
  const solids = new Map();
  faces.forEach((q, i) => { const r = root(i); if (!solids.has(r)) solids.set(r, { faces: [] }); solids.get(r).faces.push({ surf: q.surf, out: q.out, loops: q.loops, ...(q.ref ? { ref: q.ref } : {}) }); });
  return { solids: [...solids.values()], verts, edges };
}

/** The curve two surfaces meet in, from a to b past the points of the chain. */
function meet(s, t, chain, a, b) {
  if (s.k !== 'plane' && t.k === 'plane') return meet(t, s, chain, a, b);
  if (s.k === 'plane' && t.k === 'plane') return { k: 'line' };
  const par = (u, v) => len(cross(u, v)) < 1e-7;
  if (s.k === 'plane') {
    const cs = dot(s.n, t.a);
    if (t.k === 'torus') {
      if (par(s.n, t.a)) { const h = (s.d - dot(s.n, t.o)) / cs, c = add(t.o, mul(t.a, h)); return round(c, t.a, len(sub(a, c)), len(sub(a, c)), unit(sub(a, c)), chain, a, b); }
      if (Math.abs(cs) < 1e-9 && Math.abs(dot(s.n, t.o) - s.d) < 1e-6) { const w = sub(a, t.o), e = unit(sub(w, mul(t.a, dot(w, t.a)))), c = add(t.o, mul(e, t.R)); return round(c, s.n, t.r, t.r, unit(sub(a, c)), chain, a, b); }
    }
    if (t.k === 'cone' && Math.abs(cs) < 1e-9 && Math.abs(dot(s.n, t.o) - s.d) < 1e-6) return { k: 'line' };   // it holds the axis
    if (t.k !== 'torus' && (Math.abs(Math.abs(cs) - 1) < 1e-12 || par(s.n, t.a))) {
      const h = (s.d - dot(s.n, t.o)) / cs, c = add(t.o, mul(t.a, h)), r = t.k === 'cone' ? t.r + t.t * h : t.r;
      return round(c, t.a, r, r, unit(sub(a, c)), chain, a, b);
    }
    if (t.k === 'cyl' && Math.abs(cs) < 1e-7) return { k: 'line' };
    if (t.k === 'cyl') {
      const c = add(t.o, mul(t.a, (s.d - dot(s.n, t.o)) / cs)), big = unit(sub(t.a, mul(s.n, cs)));
      return round(c, s.n, t.r / Math.abs(cs), t.r, big, chain, a, b);
    }
  } else if (par(s.a, t.a)) {
    const apart = sub(t.o, s.o), side = len(sub(apart, mul(s.a, dot(apart, s.a))));
    if (s.k === 'cyl' && t.k === 'cyl') return { k: 'line' };
    if (side < 1e-6) {
      const h = dot(sub(a, s.o), s.a), hb = dot(sub(b, s.o), s.a);
      if (Math.abs(h - hb) > 1e-5 && s.k !== 'torus' && t.k !== 'torus') return { k: 'line' };   // the seam of a cone
      const c = add(s.o, mul(s.a, h)), r = len(sub(a, c));
      return round(c, s.a, r, r, unit(sub(a, c)), chain, a, b);
    }
  }
  // two round faces: a spline through points that are on both, with their true direction there
  const rough = [a, ...chain.slice(1, -1).map((p) => onto([s, t], p, 2)), b], run = [0];
  for (let i = 1; i < rough.length; i++) run.push(run[i - 1] + len(sub(rough[i], rough[i - 1])));
  const all = run[run.length - 1], N = Math.max(8, Math.min(48, 2 * rough.length)), pts = [a];   // even steps: the facets leave long ones beside very short ones
  for (let k = 1, i = 1; k < N; k++) { const at = all * k / N; while (run[i] < at) i++; const q = (at - run[i - 1]) / (run[i] - run[i - 1]); pts.push(onto([s, t], add(mul(rough[i - 1], 1 - q), mul(rough[i], q)), 5)); }
  pts.push(b);
  if (pts.length < 2) throw new BrepError('curve');
  const way = pts.map((p, i) => {
    const q = sub(pts[Math.min(i + 1, pts.length - 1)], pts[Math.max(i - 1, 0)]), n = cross(off(s, p).n, off(t, p).n), l = len(n);
    if (l < 1e-3) return unit(q);
    return mul(n, (dot(n, q) < 0 ? -1 : 1) / l);
  });
  const ctl = [pts[0]], knots = [0];
  for (let i = 1; i < pts.length; i++) {
    const h = len(sub(pts[i], pts[i - 1])), th = 2 * Math.asin(Math.min(1, len(sub(way[i], way[i - 1])) / 2)), arm = th > 1e-6 ? h * 2 / 3 * Math.tan(th / 4) / Math.sin(th / 2) : h / 3;   // as a circle's arc has it
    ctl.push(add(pts[i - 1], mul(way[i - 1], arm)), sub(pts[i], mul(way[i], arm)), pts[i]);
    knots.push(knots[i - 1] + 3 * arm);
  }
  return { k: 'spline', pts: ctl, knots };
}
function round(c, n, r1, r2, ref, chain, a, b) {
  if (!ref) throw new BrepError('round');
  const y = cross(n, ref), at = (p) => { const w = sub(p, c); return Math.atan2(dot(w, y) / r2, dot(w, ref) / r1); };
  let turn = 0, last = at(a);
  for (const p of [...chain.slice(1, -1), b]) { let d = at(p) - last; while (d > Math.PI) d -= 2 * Math.PI; while (d <= -Math.PI) d += 2 * Math.PI; turn += d; last += d; }
  if (Math.abs(turn) < 1e-9) throw new BrepError('round');
  return { k: r1 === r2 ? 'circle' : 'ellipse', c, n: turn > 0 ? n : mul(n, -1), ref, r: r1, r1, r2, sweep: Math.abs(turn) };
}
