/* SPDX-License-Identifier: Apache-2.0 */
/**
 * step-solid.js — solids whose every facet knows the true surface it lies on, and cutting one out of another. No DOM. Millimeters.
 *
 * A Solid holds flat convex facets { v: [[x, y, z] …] counterclockwise from outside, s: number of its surface, f: true when the solid is on the other
 * side of the surface than where it was made (the wall of a hole) }, and the surfaces themselves:
 *   { k: 'plane', n, d }                     points p with p·n = d
 *   { k: 'cyl', o, a, r }                    a round one about the line through o along a
 *   { k: 'cone', o, a, r, t }                its radius at height h over o is r + t·h
 *   { k: 'torus', o, a, R, r }               a tube of radius r whose middle runs round the axis at R
 * Round surfaces are cut into facets whose corners lie on them; step-brep.js puts the true surface back.
 *   prism(S, loops, F, z0, z1)   the loops ([x, y, bulge] as plate.js) drawn in the frame F { O, X, Y, Z } (X × Y = Z) from height z0 to z1; a height may be
 *                                a number or { c, kx, ky } (a slanted end)
 *   frustum(S, F, r0, r1, z0, z1)
 *   subtract(A, B) / unite(A, B)   with a binary space partition; only what is inside the box of B is looked at
 */
import { arcOf } from './plate.js';
import { earcut } from './usd/earcut.js';
import { add3 as add, sub3 as sub, cross3 as cross, dot3 as dot, scale3 as mul } from './geom-vec.js';

const EPS = 1e-5, ON = 0, FRONT = 1, BACK = 2;
const unit = (a) => { const l = Math.hypot(a[0], a[1], a[2]); return l > 0 ? [a[0] / l, a[1] / l, a[2] / l] : [0, 0, 0]; };
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

/** The plane of a facet: Newell's normal, so a long thin one is not lost. */
export function planeOf(v) {
  let x = 0, y = 0, z = 0;
  for (let i = 0; i < v.length; i++) { const p = v[i], q = v[(i + 1) % v.length]; x += (p[1] - q[1]) * (p[2] + q[2]); y += (p[2] - q[2]) * (p[0] + q[0]); z += (p[0] - q[0]) * (p[1] + q[1]); }
  const n = unit([x, y, z]);
  return { n, d: v.reduce((s, p) => s + dot(p, n), 0) / v.length, area: Math.hypot(x, y, z) / 2 };
}

/** The surfaces of one part: a flat one is the same surface however often it is met (the two faces of it told apart by `f`). */
export class Surfaces {
  constructor(fine = 1) { this.list = []; this.planes = new Map(); this.fine = fine; }   // fine: how many facets a round face gets, 1 the usual
  plane(n, d) {
    let f = false;
    if (n[0] < -1e-9 || (Math.abs(n[0]) <= 1e-9 && (n[1] < -1e-9 || (Math.abs(n[1]) <= 1e-9 && n[2] < 0)))) { n = mul(n, -1); d = -d; f = true; }
    const k = [0, 1, 2].map((i) => Math.round(n[i] * 1e4)), at = Math.round(d * 100);
    for (const i of [at, at - 1, at + 1]) for (const s of this.planes.get(k + '|' + i) || []) { const q = this.list[s]; if (Math.abs(q.d - d) < 1e-4 && Math.hypot(...sub(q.n, n)) < 1e-7) return { s, f }; }
    const s = this.list.push({ k: 'plane', n, d }) - 1, key = k + '|' + at;
    if (!this.planes.has(key)) this.planes.set(key, []);
    this.planes.get(key).push(s);
    return { s, f };
  }
  add(surface) { return this.list.push(surface) - 1; }
}

/** A facet that lies on surface s. */
export const facet = (v, s, f = false) => { const q = planeOf(v); return { v, s, f, n: q.n, d: q.d }; };
/** A flat facet on its own plane. */
export function flat(S, v, out) { const q = planeOf(v); if (!(q.area > 1e-9)) return; const { s, f } = S.plane(q.n, q.d); out.push({ v, s, f, n: q.n, d: q.d }); }

/** One loop as points, and which edge each of them starts: [{ p, arc }]. Arcs are cut at half circles, so a round face never closes on itself. */
export function walk(loop, fine = 1) {
  const out = [], n = loop.length;
  for (let i = 0; i < n; i++) {
    const a = loop[i], b = loop[(i + 1) % n], g = arcOf(a, b, a[2] || 0);
    if (!g) { if (Math.hypot(b[0] - a[0], b[1] - a[1]) > 1e-7) out.push({ p: [a[0], a[1]], arc: null }); continue; }
    const parts = Math.abs(g.sweep) > Math.PI * 1.0001 ? 2 : 1;
    for (let k = 0; k < parts; k++) {
      const id = { c: g.c, r: g.r, out: g.sweep > 0, from: g.a0 }, sweep = g.sweep / parts, a0 = g.a0 + sweep * k;
      const m = Math.max(2, Math.ceil(Math.abs(sweep) / Math.min(Math.PI / 12, 2 * Math.acos(Math.max(0.5, 1 - 0.25 / g.r))) * fine));
      for (let j = 0; j < m; j++) { const t = a0 + sweep * j / m; out.push({ p: j || k ? [g.c[0] + g.r * Math.cos(t), g.c[1] + g.r * Math.sin(t)] : [a[0], a[1]], arc: id }); }
    }
  }
  return out;
}
export const areaOf = (w) => w.reduce((s, q, i) => { const r = w[(i + 1) % w.length]; return s + q.p[0] * r.p[1] - r.p[0] * q.p[1]; }, 0) / 2;
export const back = (loop) => { const n = loop.length; return loop.map((_, j) => { const p = loop[(n - j) % n], k = loop[(n - j - 1) % n][2] || 0; return k ? [p[0], p[1], -k] : [p[0], p[1]]; }); };

export function prism(S, loops, F, z0, z1) {
  const out = [], high = (z) => (typeof z === 'number' ? () => z : (x, y) => z.c + z.kx * x + z.ky * y), h0 = high(z0), h1 = high(z1);
  const at = (p, z) => add(add(add(F.O, mul(F.X, p[0])), mul(F.Y, p[1])), mul(F.Z, z));
  const ws = loops.map((l, k) => { const w = walk(l, S.fine); return (areaOf(w) > 0) === (k === 0) ? w : walk(back(l), S.fine); });
  const seen = new Map(), halves = [];
  const seamOf = (g) => { const had = halves.find((h) => Math.hypot(h.c[0] - g.c[0], h.c[1] - g.c[1]) < 1e-9 && Math.abs(h.r - g.r) < 1e-9 && Math.abs(Math.sin(h.from - g.from)) < 1e-9); if (had) return had.seam; const n = add(mul(F.X, -Math.sin(g.from)), mul(F.Y, Math.cos(g.from))), seam = { n, d: dot(n, at(g.c, 0)) }; halves.push({ ...g, seam }); return seam; };
  for (const w of ws) for (let i = 0; i < w.length; i++) {
    const p = w[i].p, q = w[(i + 1) % w.length].p, g = w[i].arc, v = [at(p, h0(...p)), at(q, h0(...q)), at(q, h1(...q)), at(p, h1(...p))];
    if (!g) { flat(S, v, out); continue; }
    if (!seen.has(g)) seen.set(g, S.add({ k: 'cyl', o: at(g.c, 0), a: F.Z, r: g.r, seam: seamOf(g) }));
    out.push(facet(v, seen.get(g), !g.out));
  }
  const pts = ws.flatMap((w) => w.map((q) => q.p)), flatPts = pts.flat(), holes = [];
  let k = 0;
  ws.forEach((w, i) => { if (i) holes.push(k); k += w.length; });
  const t = earcut(flatPts, holes);
  // an end's own plane, not that of each of its triangles: a thin one would be a hair off
  const end = (z, sg) => { const c = typeof z === 'number' ? { c: z, kx: 0, ky: 0 } : z, n = mul(unit(sub(F.Z, add(mul(F.X, c.kx), mul(F.Y, c.ky)))), sg), d = dot(at([0, 0], c.c), n); return { n, d, ...S.plane(n, d) }; };
  const C0 = end(z0, -1), C1 = end(z1, 1), cap = (v, c, l) => l.push({ v, s: c.s, f: c.f, n: c.n, d: c.d });
  for (let i = 0; i < t.length; i += 3) {
    let [a, b, c] = [pts[t[i]], pts[t[i + 1]], pts[t[i + 2]]];
    const turn = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
    if (Math.abs(turn) < 1e-9) continue;
    if (turn < 0) [b, c] = [c, b];
    cap([a, b, c].map((p) => at(p, h1(...p))), C1, out);
    cap([a, c, b].map((p) => at(p, h0(...p))), C0, out);
  }
  return out;
}

export function frustum(S, F, r0, r1, z0, z1) {
  const n = 24, t = (r1 - r0) / (z1 - z0), out = [], at = (r, i, z) => add(add(add(F.O, mul(F.X, r * Math.cos(2 * Math.PI * i / n))), mul(F.Y, r * Math.sin(2 * Math.PI * i / n))), mul(F.Z, z));
  const half = [0, 1].map(() => S.add({ k: 'cone', o: add(F.O, mul(F.Z, z0)), a: F.Z, r: r0, t }));
  for (let i = 0; i < n; i++) { const j = i + 1 === n ? 0 : i + 1; out.push(facet([at(r0, i, z0), at(r0, j, z0), at(r1, j, z1), at(r1, i, z1)], half[i < n / 2 ? 0 : 1])); }
  const ring = (r, z) => Array.from({ length: n }, (_, i) => at(r, i, z));
  flat(S, ring(r1, z1), out); flat(S, ring(r0, z0).reverse(), out);
  return out;
}

// ---- the partition ----

const turned = (p) => ({ v: [...p.v].reverse(), s: p.s, f: !p.f, n: mul(p.n, -1), d: -p.d });
/** One facet against a plane: into the lists it belongs to. */
function split(pl, p, coF, coB, front, behind) {
  let type = 0;
  const v = p.v, n = v.length, ty = new Array(n), ds = new Array(n);
  for (let i = 0; i < n; i++) { const t = v[i][0] * pl.n[0] + v[i][1] * pl.n[1] + v[i][2] * pl.n[2] - pl.d; ds[i] = t; ty[i] = t < -EPS ? BACK : t > EPS ? FRONT : ON; type |= ty[i]; }
  if (type === ON) { (dot(pl.n, p.n) > 0 ? coF : coB).push(p); return; }
  if (type === FRONT) { front.push(p); return; }
  if (type === BACK) { behind.push(p); return; }
  const f = [], b = [];
  for (let i = 0; i < n; i++) {
    const j = i + 1 === n ? 0 : i + 1;
    if (ty[i] !== BACK) f.push(v[i]);
    if (ty[i] !== FRONT) b.push(v[i]);
    if ((ty[i] | ty[j]) === 3) { const m = mix(v[i], v[j], ds[i] / (ds[i] - ds[j])); f.push(m); b.push(m); }
  }
  if (f.length >= 3) front.push({ v: f, s: p.s, f: p.f, n: p.n, d: p.d });
  if (b.length >= 3) behind.push({ v: b, s: p.s, f: p.f, n: p.n, d: p.d });
}

class Node {
  constructor(list) { this.pl = null; this.front = null; this.back = null; this.on = []; if (list?.length) this.build(list); }
  build(first) {
    const stack = [[this, first]];
    while (stack.length) {
      const [nd, list] = stack.pop();
      if (!nd.pl) { const p = list[list.length >> 1]; nd.pl = { n: p.n, d: p.d }; }
      const f = [], b = [];
      for (const p of list) split(nd.pl, p, nd.on, nd.on, f, b);
      if (f.length) { nd.front ||= new Node(); stack.push([nd.front, f]); }
      if (b.length) { nd.back ||= new Node(); stack.push([nd.back, b]); }
    }
  }
  each(fn) { const stack = [this]; while (stack.length) { const nd = stack.pop(); fn(nd); if (nd.front) stack.push(nd.front); if (nd.back) stack.push(nd.back); } }
  invert() { this.each((nd) => { nd.on = nd.on.map(turned); if (nd.pl) nd.pl = { n: mul(nd.pl.n, -1), d: -nd.pl.d }; [nd.front, nd.back] = [nd.back, nd.front]; }); return this; }
  /** What of the list is not inside this solid. */
  outside(list) {
    const out = [], stack = [[this, list]];
    while (stack.length) {
      const [nd, l] = stack.pop();
      if (!nd.pl) { for (const p of l) out.push(p); continue; }
      const f = [], b = [];
      for (const p of l) split(nd.pl, p, f, b, f, b);
      if (f.length) { if (nd.front) stack.push([nd.front, f]); else for (const p of f) out.push(p); }
      if (b.length && nd.back) stack.push([nd.back, b]);
    }
    return out;
  }
  clip(o) { this.each((nd) => { nd.on = o.outside(nd.on); }); return this; }
  all() { const out = []; this.each((nd) => { for (const p of nd.on) out.push(p); }); return out; }
}

function boxOf(list) {
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (const p of list) for (const q of p.v) for (let i = 0; i < 3; i++) { if (q[i] < lo[i]) lo[i] = q[i]; if (q[i] > hi[i]) hi[i] = q[i]; }
  return { lo, hi };
}

/** A less B. */
export function subtract(A, B) {
  if (!A.length || !B.length) return A;
  const { lo, hi } = boxOf(B), far = [], near = [];
  for (let i = 0; i < 3; i++) { lo[i] -= 0.37; hi[i] += 0.41; }
  const walls = [0, 1, 2].flatMap((i) => [{ n: [0, 1, 2].map((k) => (k === i ? 1 : 0)), d: hi[i] }, { n: [0, 1, 2].map((k) => (k === i ? -1 : 0)), d: -lo[i] }]);
  for (const p of A) {
    const b = boxOf([p]);
    if ([0, 1, 2].some((i) => b.lo[i] > hi[i] || b.hi[i] < lo[i])) { far.push(p); continue; }
    let rest = [p];
    for (const w of walls) { const f = [], bk = []; for (const q of rest) split(w, q, bk, bk, f, bk); far.push(...f); rest = bk; if (!rest.length) break; }
    near.push(...rest);
  }
  if (!near.length) return A;   // nothing of A's skin there: B is outside it (a cut never lies wholly in the steel)
  const a = new Node(near), b = new Node(B);
  a.invert(); a.clip(b); b.clip(a); b.invert(); b.clip(a); b.invert();
  a.build(b.all()); a.invert();
  return [...far, ...a.all()];
}
export function unite(A, B) {
  const a = new Node(A), b = new Node(B);
  a.clip(b); b.clip(a); b.invert(); b.clip(a); b.invert();
  a.build(b.all());
  return a.all();
}
/** The volume inside the facets (mm³). */
export function volumeOf(list) {
  let s = 0;
  for (const { v } of list) for (let i = 1; i + 1 < v.length; i++) s += dot(v[0], cross(v[i], v[i + 1]));
  return s / 6;
}
