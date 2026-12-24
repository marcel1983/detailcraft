/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file: nothing here is shown. */
/**
 * rmod-bool.js — one solid taken from another, for the openings and cuts of an IFC reference model (rmod-ifc.js). The readers of ./ifc are made to work with a solid library this app does
 * not ship; `solids` has the few calls they make of it (geo-bool.js: Mesh, Manifold, subtract, add, intersect, getMesh, status). No DOM.
 *
 * Each solid's faces are put in a tree of planes; what of each lies inside or outside the other is told by going down that tree, and the two remains are put together. A body that does not
 * close, or one with more than MOST faces, is refused (`status` is not NoError, or a throw): the reader then cuts only its faces, or leaves it whole and says so.
 */
import { tidyBody } from './rmod-flat.js';

export const MOST = 6000;
/** Until when cuts may be made; after it a solid stays as it is and is counted in `left`. */
export const clock = { until: Infinity, left: 0 };
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/** A flat convex face: its corners and its plane n · p = d. */
function faceOf(v) {
  let x = 0, y = 0, z = 0; for (let i = 0; i < v.length; i++) { const a = v[i], b = v[(i + 1) % v.length]; x += (a[1] - b[1]) * (a[2] + b[2]); y += (a[2] - b[2]) * (a[0] + b[0]); z += (a[0] - b[0]) * (a[1] + b[1]); }
  const l = Math.hypot(x, y, z); if (!(l > 0)) return null; const n = [x / l, y / l, z / l]; return { v, n, d: dot(n, v[0]), w: l };
}
const turned = (f) => ({ v: [...f.v].reverse(), n: f.n.map((x) => -x), d: -f.d, w: f.w });
/** The face cut by the plane of p: what lies on it (looking the same way or the other), before it and behind it. */
function split(p, f, eps, same, other, front, back) {
  let kind = 0; const side = f.v.map((q) => { const t = dot(p.n, q) - p.d, s = t > eps ? 1 : t < -eps ? 2 : 0; kind |= s; return s; });
  if (kind === 0) { (dot(p.n, f.n) > 0 ? same : other).push(f); return; }
  if (kind === 1) { front.push(f); return; }
  if (kind === 2) { back.push(f); return; }
  const F = [], K = [];
  for (let i = 0; i < f.v.length; i++) {
    const j = (i + 1) % f.v.length, a = f.v[i], b = f.v[j]; if (side[i] !== 2) F.push(a); if (side[i] !== 1) K.push(a);
    if ((side[i] | side[j]) === 3) { const t = (p.d - dot(p.n, a)) / (dot(p.n, b) - dot(p.n, a)), q = a.map((x, k) => x + (b[k] - x) * t); F.push(q); K.push(q); }
  }
  if (F.length > 2) front.push({ v: F, n: f.n, d: f.d, w: f.w }); if (K.length > 2) back.push({ v: K, n: f.n, d: f.d, w: f.w });
}
/** The face whose plane is the surest: the largest one it was cut from. The plane of a sliver leans, and far from it that parts faces wrongly and the solid no longer closes. */
function surest(list) { let f = list[list.length >> 1]; for (const g of list) if (g.w > f.w * 1.001) f = g; return f; }
class Tree {
  constructor(faces, eps) { this.eps = eps; this.root = null; this.count = 0; this.add(faces); }
  add(faces) {
    if (!faces.length) return; const todo = [[this.root, faces, (n) => { this.root = n; }]];
    while (todo.length) {
      let [n, list, put] = todo.pop(); if (!n) { const f = surest(list); n = { p: { n: f.n, d: f.d }, on: [], front: null, back: null }; put(n); }
      const F = [], K = []; for (const f of list) split(n.p, f, this.eps, n.on, n.on, F, K); this.count += list.length; if (this.count > 60 * MOST) throw new Error('too many');
      const node = n; if (F.length) todo.push([node.front, F, (x) => { node.front = x; }]); if (K.length) todo.push([node.back, K, (x) => { node.back = x; }]);
    }
  }
  each(f) { const todo = [this.root]; while (todo.length) { const n = todo.pop(); if (n) { f(n); todo.push(n.front, n.back); } } }
  invert() { this.each((n) => { n.on = n.on.map(turned); n.p = { n: n.p.n.map((x) => -x), d: -n.p.d }; const t = n.front; n.front = n.back; n.back = t; }); return this; }
  all() { const out = []; this.each((n) => { for (const f of n.on) out.push(f); }); return out; }
  /** What of these faces is outside this solid. */
  outside(faces) {
    const out = [], todo = [[this.root, faces]];
    while (todo.length) { const [n, list] = todo.pop(), F = [], K = []; for (const f of list) split(n.p, f, this.eps, F, K, F, K); if (n.front) { if (F.length) todo.push([n.front, F]); } else for (const f of F) out.push(f); if (n.back && K.length) todo.push([n.back, K]); }
    return out;
  }
  clip(t) { this.each((n) => { n.on = t.outside(n.on); }); return this; }
}
function less(a, b, eps) { const A = new Tree(a, eps).invert(), B = new Tree(b, eps); A.clip(B); B.clip(A).invert().clip(A).invert(); A.add(B.all()); return A.invert().all(); }
function both(a, b, eps) { const A = new Tree(a, eps), B = new Tree(b, eps); A.clip(B); B.clip(A).invert().clip(A).invert(); return [...A.all(), ...B.all()]; }
function common(a, b, eps) { const A = new Tree(a, eps).invert(), B = new Tree(b, eps); B.clip(A).invert(); A.clip(B); B.clip(A); A.add(B.all()); return A.invert().all(); }

const boxOf = (faces) => { const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity]; for (const f of faces) for (const q of f.v) for (let k = 0; k < 3; k++) { if (q[k] < lo[k]) lo[k] = q[k]; if (q[k] > hi[k]) hi[k] = q[k]; } return { lo, hi }; };
/** The faces cut at the box: what of each is in it, and the rest. */
function atBox(faces, { lo, hi }, eps) {
  let near = []; const far = [];
  for (const f of faces) { let out = false; for (let k = 0; k < 3; k++) { let a = Infinity, b = -Infinity; for (const q of f.v) { if (q[k] < a) a = q[k]; if (q[k] > b) b = q[k]; } if (a > hi[k] || b < lo[k]) out = true; } (out ? far : near).push(f); }
  for (let k = 0; k < 3; k++) for (const s of [1, -1]) { const n = [0, 0, 0]; n[k] = s; const p = { n, d: s > 0 ? hi[k] : -lo[k] }, keep = []; for (const f of near) split(p, f, eps, keep, keep, far, keep); near = keep; }
  return { near, far };
}
/** a less b, only the faces of a around b gone through: a slab with hundreds of holes costs each hole its own, not the slab again. */
function lessNear(a, b, eps) {
  const box = boxOf(b), m = 0.01 * Math.max(...box.hi.map((v, k) => v - box.lo[k])) + 4 * eps; for (let k = 0; k < 3; k++) { box.lo[k] -= m; box.hi[k] += m; }
  const { near, far } = atBox(a, box, eps); return near.length ? [...far, ...less(near, b, eps)] : less(a, b, eps);   // no face near it: all in or all out, which the whole tells
}
class Solid {
  constructor(mesh, faces = null) {
    this.why = 'NoError'; if (faces) { this.f = faces; return; }
    const b = tidyBody(mesh.vertProperties, mesh.triVerts); if (!b || !b.closed) { this.why = 'NotManifold'; this.f = []; return; }
    if (b.idx.length / 3 > MOST) { this.why = 'TooMany'; this.f = []; return; }
    this.f = []; const at = (k) => [b.pos[3 * k], b.pos[3 * k + 1], b.pos[3 * k + 2]]; for (let i = 0; i < b.idx.length; i += 3) { const f = faceOf([at(b.idx[i]), at(b.idx[i + 1]), at(b.idx[i + 2])]); if (f) this.f.push(f); }
  }
  status() { return this.why; }
  with(o, how) {
    if (!this.f.length) return new Solid(null, how === both ? o.f : []); if (!o.f.length) return new Solid(null, how === common ? [] : this.f); if (this.f.length + o.f.length > (how === lessNear ? 31 : 2) * MOST) throw new Error('too many');
    const a = boxOf(this.f), b = boxOf(o.f), size = Math.max(...[0, 1, 2].map((k) => Math.max(a.hi[k], b.hi[k]) - Math.min(a.lo[k], b.lo[k]))), eps = size * 1e-6;
    if ([0, 1, 2].some((k) => a.lo[k] >= b.hi[k] - eps || b.lo[k] >= a.hi[k] - eps)) return new Solid(null, how === lessNear ? this.f : how === both ? [...this.f, ...o.f] : []);
    return new Solid(null, how(this.f, o.f, eps));
  }
  subtract(o) { if (Date.now() > clock.until || this.f.length > 30 * MOST) { clock.left++; return new Solid(null, this.f); } return this.with(o, lessNear); }
  add(o) { return this.with(o, both); }
  intersect(o) { return this.with(o, common); }
  getMesh() { const p = [], t = []; for (const f of this.f) { const n = p.length / 3; for (const q of f.v) p.push(q[0], q[1], q[2]); for (let k = 1; k + 1 < f.v.length; k++) t.push(n, n + k, n + k + 1); } return { vertProperties: p, triVerts: t }; }
  delete() { this.f = []; }
}
/** What setManifold (ifc/geo-bool.js) takes. */
export const solids = { Mesh: class { constructor(o) { Object.assign(this, o); } merge() {} }, Manifold: Solid };
