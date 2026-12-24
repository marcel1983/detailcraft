/* SPDX-License-Identifier: Apache-2.0 */
/**
 * shell-solid.js — a formed plate (shell.js) as the solids the outputs and the checks ask for. No DOM. Millimeters.
 *   shellView(part)            for hidden-line views (solidview.js partSolid)
 *   shellFacets(S, part)       for STEP (step-part.js): { facets, notes }; a cylinder or a cone without cut ends or openings has its true surfaces, any other plane pieces
 *   shellClash(part)           for the clash check (clash.js): [{ frame, L, loops, box, … }], one prism for each piece
 *   shellSoup(part)            triangles in the part's frame [u, v, x …] (ifc.js) → { P: [[u, v, x]], tris: [[a, b, c]] }
 *   shellShaded(part)          the same for the 3D view: { pos, nor } nine numbers a triangle, its two faces shaded as the round ones they are
 */
import { worldMesh, meshOf, trianglesOf } from './shell-mesh.js';
import { facet } from './step-solid.js';
import { off } from './step-brep.js';
import { add, sub, mul, dot, cross, norm } from './geom.js';

export function shellView(part) {
  const m = worldMesh(part), faces = m.faces.map((f) => ({ loops: [f.v.map((i) => m.P[i])], n: f.n, d: dot(f.n, m.P[f.v[0]]) }));
  return { faces, edges: m.edges.map((e) => ({ a: m.P[e.a], b: m.P[e.b], f: e.f.map((i) => faces[i]), sharp: e.sharp, hole: false })), ends: faces.filter((_, i) => m.faces[i].kind !== 'in' && m.faces[i].kind !== 'hole'), part, plate: true };
}

/** A point in the member's frame as the part has it: [x, u, v]. */
const own = (V) => (p) => { const q = sub(p, V.frame.o); return [dot(q, V.frame.x), dot(q, V.frame.u), dot(q, V.frame.v)]; };
const turnedAll = (rec) => rec.kind === 'cone' && !rec.gap && Math.abs(rec.to - rec.from - 360) < 1e-6;

export function shellFacets(S, part) {
  const V = part.shell, { rec, H, t } = V, m = meshOf(V), at = own(V), P = m.P.map(at), out = [], round = rec.kind === 'cone' && rec.s0.a === undefined && rec.s1.a === undefined && !rec.off && !rec.cut0 && !rec.cut1 && !rec.ops;
  const whole = turnedAll(rec), planes = [];   // a whole turn closed on itself: its two seam faces touch, so it is one ring
  let on = () => null;
  if (round) {   // a whole turn is two halves, as step-solid.js makes a tube: a face never closes on itself
    const k = (rec.s1.r - rec.s0.r) / H, w = Math.hypot(1, k), a = at(add(V.frame.o, [0, 0, 1])), e = rec.from * Math.PI / 180, dir = [Math.cos(e), Math.sin(e), 0], o = at([0, 0, 0]), n = at(add(V.frame.o, [-dir[1], dir[0], 0])), seam = whole ? { n, d: dot(n, o) } : null;
    const along = (r, z, tt) => [0, 1].map((half) => (half && !whole ? null : S.add({ ...(tt === 0 ? { k: 'cyl', o: at([0, 0, z]), a, r } : { k: 'cone', o: at([0, 0, z]), a, r, t: tt }), ...(seam ? { seam } : {}) })));
    const by = { out: along(rec.s0.r + t / 2 * w, 0, k), in: along(rec.s0.r - t / 2 * w, 0, k), ...(k ? { A: along(rec.s0.r, 0, -1 / k), B: along(rec.s1.r, H, -1 / k) } : {}) };
    on = (kind, c) => (by[kind] ? by[kind][whole && dot(c, n) - seam.d < 0 ? 1 : 0] : null);
  }
  const plane = (v) => {   // its own plane, or that of a face made just before that it is truly in
    const q = facet(v, 0), had = planes.find((p) => dot(p.n, q.n) > 1 - 1e-12 && v.every((g) => Math.abs(dot(g, p.n) - p.d) < 1e-6)); if (had) return { ...q, s: had.s, n: had.n, d: had.d };
    const s = S.add({ k: 'plane', n: q.n, d: q.d }); planes.unshift({ s, n: q.n, d: q.d }); if (planes.length > 12) planes.pop(); return { ...q, s };
  };
  for (const f of m.faces) {
    if (whole && (f.kind === '0' || f.kind === '1')) continue;
    const v = f.v.map((i) => P[i]), c = mul(v.reduce(add), 1 / v.length), s = on(f.kind, c);
    if (s !== null) { const q = facet(v, s); out.push(dot(off(S.list[s], c).n, q.n) < 0 ? { ...q, f: true } : q); continue; }
    const h = facet(v, 0); if (v.every((p) => Math.abs(dot(p, h.n) - h.d) < 1e-6)) out.push(plane(v)); else for (const q of trianglesOf(f, m.P)) out.push(plane(q.map((i) => P[i])));
  }
  return { facets: out, notes: round ? [] : ['formed'] };
}

export function shellClash(part) {
  const m = worldMesh(part), t = part.shell.t, out = [];
  for (const f of m.faces) {
    if (f.kind !== 'out') continue; const p = f.v.map((i) => m.P[i]), n = f.n; let e = sub(p[1], p[0]); for (let i = 1; i < p.length; i++) { const d = sub(p[(i + 1) % p.length], p[i]); if (dot(d, d) > dot(e, e)) e = d; }
    const u = norm(e), v = cross(n, u), o = sub(p[0], mul(n, t)), loop = p.map((q) => { const d = sub(q, p[0]); return [dot(d, u), dot(d, v)]; }), at = (k) => { const l = loop.map((q) => q[k]); return [Math.min(...l), Math.max(...l)]; }, [u0, u1] = at(0), [v0, v1] = at(1);
    out.push({ frame: { o, x: n, u, v }, L: t, loops: [loop], voff: 0, cuts: [], depth: v1 - v0, lug: false, box: { c: add(o, add(mul(n, t / 2), add(mul(u, (u0 + u1) / 2), mul(v, (v0 + v1) / 2)))), ax: [n, u, v], h: [t / 2, (u1 - u0) / 2, (v1 - v0) / 2] } });
  }
  return out;
}

export function shellSoup(part) {
  const m = meshOf(part.shell), at = own(part.shell); return { P: m.P.map((p) => { const [x, u, v] = at(p); return [u, v, x]; }), tris: m.faces.flatMap((f) => trianglesOf(f, m.P)), faces: m.faces };
}

export function shellShaded(part) {
  const V = part.shell, m = meshOf(V), at = own(V), pos = [], nor = [], sum = new Map(), key = (f, i) => f.kind + i, smooth = (f) => f.kind === 'out' || f.kind === 'in';
  for (const f of m.faces) if (smooth(f)) for (const i of f.v) sum.set(key(f, i), add(sum.get(key(f, i)) || [0, 0, 0], f.n));
  for (const f of m.faces) for (const q of trianglesOf(f, m.P)) for (const i of q) { const n = smooth(f) ? norm(sum.get(key(f, i))) : f.n, [x, u, v] = at(m.P[i]), [nx, nu, nv] = at(add(V.frame.o, n)); pos.push(u, v, x); nor.push(nu, nv, nx); }
  return { pos, nor };
}
