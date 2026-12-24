/* SPDX-License-Identifier: Apache-2.0 */
/**
 * curve-mesh.js — a rolled part (one arc, several runs or a helix; curve.js) as closed triangles that follow its curve. No DOM. Millimeters.
 *
 *   rolledMesh(part, { holes = true }) → { P: [[x, y, z] …], tris: [[a, b, c] …] }     in the part's own frame: x along frame.x, y along frame.u, z along frame.v,
 *                                        from the middle of its section at its start; counterclockwise from outside
 *   rolledSoup(part, o) → { pos: [x, y, z …], idx }                                    the same in the model; sew: false leaves its facets as they are, which is enough to measure from
 *   MESH_ERR   no point of the steel is further than this from the mesh (mm): half of it along the curve, half round a tube or a fillet
 *
 * The solid is the one a STEP file gets (step-part.js): its copes, holes and cut ends are in it. Here its flat facets are sewn: every edge is shared by two
 * triangles, so another program takes it for a solid. Used where true surfaces cannot be: distances between pieces, USD files, a helix in an IFC file.
 */
import { partSolid, placeOf } from './step-part.js';
import { cross3 as cross } from './geom-vec.js';

export const MESH_ERR = 0.5;
const GRID = 1e-3, CELL = 1;   // points nearer than this are one

export function rolledMesh(part, { holes = true } = {}) {
  const { facets } = partSolid(holes ? part : { ...part, holes: [] }), P = [], at = new Map();
  // boxes of points; one nearer than GRID to the side of its box is looked for in the next one too
  const key = (a, b, c) => ((a + 131072) * 262144 + (b + 131072)) * 262144 + (c + 131072), near = (v) => { const a = Math.floor(v / CELL), r = v - a * CELL; return r < GRID ? [a, a - 1] : r > CELL - GRID ? [a, a + 1] : [a]; };
  const point = (p) => {
    const A = near(p[0]), B = near(p[1]), C = near(p[2]);
    for (const a of A) for (const b of B) for (const c of C) for (const i of at.get(key(a, b, c)) || []) if (Math.hypot(P[i][0] - p[0], P[i][1] - p[1], P[i][2] - p[2]) < GRID) return i;
    P.push([p[0], p[1], p[2]]); const k = key(A[0], B[0], C[0]), l = at.get(k); if (l) l.push(P.length - 1); else at.set(k, [P.length - 1]); return P.length - 1;
  };
  const faces = []; for (const f of facets) { const l = f.v.map(point).filter((i, k, a) => i !== a[(k + 1) % a.length]); if (l.length > 2) faces.push(l); }
  // a cut leaves corners in the middle of its neighbors' edges: they become corners of those too
  const count = new Map(), side = (a, b) => (a < b ? a + ':' + b : b + ':' + a);
  for (const l of faces) l.forEach((a, k) => { const s = side(a, l[(k + 1) % l.length]); count.set(s, (count.get(s) || 0) + 1); });
  const lone = new Set(); for (const [s, n] of count) if (n % 2) for (const i of s.split(':')) lone.add(Number(i));
  const list = [...lone].sort((a, b) => P[a][0] - P[b][0]), xs = list.map((i) => P[i][0]);
  const between = (a, b) => {
    const A = P[a], d = P[b].map((v, i) => v - A[i]), l = Math.hypot(...d), lo = Math.min(A[0], P[b][0]) - GRID, hi = Math.max(A[0], P[b][0]) + GRID, on = []; let i = 0, z = xs.length; while (i < z) { const m = (i + z) >> 1; if (xs[m] < lo) i = m + 1; else z = m; }
    for (; i < xs.length && xs[i] <= hi; i++) { const q = list[i]; if (q === a || q === b) continue; const w = P[q].map((v, k) => v - A[k]), t = (w[0] * d[0] + w[1] * d[1] + w[2] * d[2]) / l; if (t > GRID && t < l - GRID && Math.hypot(...cross(w, d)) / l < 2 * GRID) on.push([t, q]); }
    return on.sort((p, q) => p[0] - q[0]).map((q) => q[1]);
  };
  const tris = [];
  for (const l of faces) {
    let more = false; const ring = l.flatMap((a, k) => { const b = l[(k + 1) % l.length], add = lone.size && lone.has(a) && lone.has(b) && count.get(side(a, b)) % 2 ? between(a, b) : []; if (add.length) more = true; return [a, ...add]; });
    if (!more) { for (let i = 1; i + 1 < ring.length; i++) tris.push([ring[0], ring[i], ring[i + 1]]); continue; }
    const c = [0, 1, 2].map((k) => l.reduce((s, i) => s + P[i][k], 0) / l.length); P.push(c); const m = P.length - 1;   // convex: seen whole from its middle
    ring.forEach((a, i) => tris.push([a, ring[(i + 1) % ring.length], m]));
  }
  return { P, tris };
}

/** The facets' own corners, not put together: quicker. */
function loose(part) { const P = [], tris = []; for (const { v } of partSolid({ ...part, holes: [] }).facets) { const b = P.length; P.push(...v); for (let i = 1; i + 1 < v.length; i++) tris.push([b, b + i, b + i + 1]); } return { P, tris }; }
export function rolledSoup(part, o = {}) {
  const { P, tris } = o.sew === false ? loose(part) : rolledMesh(part, o), { O, X, Z } = placeOf(part), Y = cross(Z, X), pos = new Array(3 * P.length);
  P.forEach((p, i) => { for (let k = 0; k < 3; k++) pos[3 * i + k] = O[k] + X[k] * p[0] + Y[k] * p[1] + Z[k] * p[2]; });
  return { pos, idx: tris.flat() };
}
