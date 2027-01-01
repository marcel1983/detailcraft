/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — geometry only */
/**
 * mas/confined-body.js — a confined wall (confined.js) as bodies and lines in the model: its panels of pieces, and each castillo and dala apart. No DOM. Millimetres, of the model.
 * Where everything is comes from confinedOf; here it only gets a shape. A castillo owns its volume over its whole height, a dala what is between castillos, the pieces the rest: no two of them share any.
 *
 *   confinedPieces(w, walls) → { mesh, edges, lines, parts: [{ id, type, kind: 'k' | 'd', why, mesh, edges, m3 }] }
 *     mesh, parts[].mesh: { pos: [x, y, z, …], idx }, one or more closed bodies; edges, lines: [[p, q]], the true edges and the top of each course on both faces, as piecesOf of mas-body.js
 *   homeBars(item) → [{ home, key, group, pts }]        the bars of one wall (an item of rcBuild(state).masonry) one by one; home: the id of the castillo or dala it is in
 *     key: what comes after 'masonry<id>:' in the name that the IFC file and the clash check know it by
 */
import { confinedOf, frameOf } from './confined.js';
import { courseLines } from './mas-body.js';

const E = 0.01, uniq = (l) => [...l].sort((a, b) => a - b).filter((v, i, q) => !i || v - q[i - 1] > E);

/** A straight slab of these x and z, off[0] to off[1] through, with what is open left out: closed, without a face between its parts. open: [{ at, sill, w, h }] from its corner; one may be as wide as the slab. */
function slab(at, x0, x1, z0, z1, off, open = []) {
  const pos = [], idx = [], edges = [], keys = new Map(), L = x1 - x0, H = z1 - z0, inside = (v, m) => v > E && v < m - E;
  const xs = uniq([0, L, ...open.flatMap((o) => [o.at, o.at + o.w]).filter((v) => inside(v, L))]), zs = uniq([0, H, ...open.flatMap((o) => [o.sill, o.sill + o.h]).filter((v) => inside(v, H))]);
  const full = (i, k) => i >= 0 && k >= 0 && i < xs.length - 1 && k < zs.length - 1 && !open.some((o) => { const x = (xs[i] + xs[i + 1]) / 2, z = (zs[k] + zs[k + 1]) / 2; return x > o.at && x < o.at + o.w && z > o.sill && z < o.sill + o.h; });
  const p = (i, s, k) => { const key = i + ',' + s + ',' + k; let n = keys.get(key); if (n === undefined) { n = pos.length / 3; keys.set(key, n); pos.push(...at(x0 + xs[i], off[s], z0 + zs[k])); } return n; }, xyz = (n) => pos.slice(3 * n, 3 * n + 3), quad = (a, b, c, d) => idx.push(a, b, c, a, c, d);
  for (let i = 0; i < xs.length - 1; i++) for (let k = 0; k < zs.length - 1; k++) {
    if (!full(i, k)) continue; const q = (s) => [p(i, s, k), p(i + 1, s, k), p(i + 1, s, k + 1), p(i, s, k + 1)], R = q(0), F = q(1); quad(...R); quad(F[3], F[2], F[1], F[0]);
    for (const [di, dk, a, b] of [[0, -1, 0, 1], [1, 0, 1, 2], [0, 1, 2, 3], [-1, 0, 3, 0]]) if (!full(i + di, k + dk)) { quad(R[b], R[a], F[a], F[b]); edges.push([R[a], R[b]], [F[a], F[b]]); }
  }
  for (let i = 0; i < xs.length; i++) for (let k = 0; k < zs.length; k++) { const c = [full(i - 1, k - 1), full(i, k - 1), full(i, k), full(i - 1, k)], n = c.filter(Boolean).length; if (n === 1 || n === 3 || (n === 2 && c[0] === c[2])) edges.push([p(i, 0, k), p(i, 1, k)]); }
  return { mesh: { pos, idx }, edges: edges.map(([a, b]) => [xyz(a), xyz(b)]) };
}
function joined(list) {
  const mesh = { pos: [], idx: [] }, edges = [];
  for (const s of list) { const n = mesh.pos.length / 3; for (const v of s.mesh.pos) mesh.pos.push(v); for (const i of s.mesh.idx) mesh.idx.push(n + i); edges.push(...s.edges); }
  return { mesh, edges };
}

export function confinedPieces(w, walls) {
  const C = confinedOf(w, walls), { at } = frameOf(w), lines = [], half = (t) => [-t / 2, t / 2], off = half(C.t);
  for (const P of C.panels) for (const { z, runs } of courseLines(P.w, P.lay)) for (const f of off) for (const [p, q] of runs) lines.push([at(P.x0 + p, f, P.z0 + z), at(P.x0 + q, f, P.z0 + z)]);
  return { ...joined(C.panels.map((P) => slab(at, P.x0, P.x1, P.z0, P.z1, off, P.w.open))), lines, parts: [
    ...C.ks.map((k) => ({ id: k.id, type: k.type, kind: 'k', why: k.why, ...slab(at, k.x0, k.x1, k.z0, k.z1, half(k.across)), m3: (k.x1 - k.x0) * k.across * (k.z1 - k.z0) / 1e9 })),
    ...C.ds.map((d) => ({ id: d.id, type: d.type, kind: 'd', why: d.why, ...joined(d.spans.filter((s) => s.x1 - s.x0 > E).map((s) => slab(at, s.x0, s.x1, d.z0, d.z1, half(d.across)))), m3: d.spans.reduce((s, q) => s + q.x1 - q.x0, 0) * d.across * (d.z1 - d.z0) / 1e9 }))] };
}

export function homeBars(item) {
  const n = new Map(), out = [];
  for (const group of item?.res.groups || []) group.polys.forEach((pts, i) => { const home = group.homes?.[i] || '', k = home + ':bar:' + group.role, at = n.get(k) || 0; n.set(k, at + 1); out.push({ home, key: k + ':' + at, group, pts }); });
  return out;
}
