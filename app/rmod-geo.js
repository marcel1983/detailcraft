/* SPDX-License-Identifier: Apache-2.0 */
/**
 * rmod-geo.js — finding in a reference model (rmod-flat.js, laid as rmod-rec.js says): the piece under the pointer, the corner or edge near it, its box. No DOM.
 *
 *   geoOf(flat) → { tree, tri(i) }                       the tree of its pieces, and of the triangles of one, each made once
 *   laid(r, flat) → { at(local) → mm, in(mm) → local, dir(mm vector) → local, M, k }      local: flat.pos, from its origin
 *   hitModel(flat, L, o, d, { shown, far, planes }) → { t, i, p, n } | null           o, d (unit): mm; shown: Uint8Array of its pieces
 *   catchPoint(flat, L, o, d, S, x, y, { shown, most, wide, far, planes, kinds }) → { p, kind: 'end' | 'mid' | 'on', i, d } | null    S(mm) → { x, y, behind } on the screen; wide: mm for `most` pixels there
 *   boxOfPiece(flat, L, i) → { lo, hi } in mm
 *   shownOf(r, flat) → Uint8Array                        which of its pieces are shown, by its groups and pieces switched off
 */
import { boxTree, alongRay, rayTri, triTree } from './rmod-tree.js';
import { place3, BY } from './rmod-rec.js';

const memo = new WeakMap();
export function geoOf(flat) { let g = memo.get(flat); if (!g) { const by = new Map(); g = { tree: boxTree(flat.box, flat.n), tri(i) { let t = by.get(i); if (!t) { if (by.size > 4000) by.clear(); by.set(i, t = triTree(flat.pos, flat.idx, flat.ts[i], flat.ts[i + 1])); } return t; } }; memo.set(flat, g); } return g; }
export function laid(r, flat) {
  const P = place3(r), o = P.at(flat.origin), { M } = P, kk = r.k * r.k;
  return { M, k: r.k, o, at: (p) => [0, 1, 2].map((i) => o[i] + M[i][0] * p[0] + M[i][1] * p[1] + M[i][2] * p[2]), dir: (v) => [0, 1, 2].map((i) => (M[0][i] * v[0] + M[1][i] * v[1] + M[2][i] * v[2]) / kk),
    in: (p) => { const x = p[0] - o[0], y = p[1] - o[1], z = p[2] - o[2]; return [0, 1, 2].map((i) => (M[0][i] * x + M[1][i] * y + M[2][i] * z) / kk); } };
}
const cut = (planes, p) => planes.some((c) => c.n[0] * p[0] + c.n[1] * p[1] + c.n[2] * p[2] + c.d < 0);
export function hitModel(flat, L, o, d, { shown = null, far = Infinity, planes = [] } = {}) {
  const G = geoOf(flat), O = L.in(o), D = L.dir(d); let best = null;
  alongRay(G.tree, O, D, (i, f) => { if (shown && !shown[i]) return f; const t0 = flat.ts[i]; return alongRay(G.tri(i), O, D, (q, g) => {
    const t = 3 * (q + t0), h = rayTri(O, D, flat.pos, flat.idx[t], flat.idx[t + 1], flat.idx[t + 2]); if (!h || h[0] >= g) return g;
    if (planes.length && cut(planes, o.map((v, k) => v + d[k] * h[0]))) return g; best = { t: h[0], i, tri: q + t0 }; return h[0]; }, f); }, far);
  if (!best) return null;
  const [a, b, c] = [0, 1, 2].map((k) => { const v = 3 * flat.idx[3 * best.tri + k]; return L.at([flat.pos[v], flat.pos[v + 1], flat.pos[v + 2]]); }), u = b.map((v, k) => v - a[k]), w = c.map((v, k) => v - a[k]), n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], l = Math.hypot(...n) || 1;
  return { t: best.t, i: best.i, tri: best.tri, p: o.map((v, k) => v + d[k] * best.t), n: n.map((v) => v / l) };
}
const RANK = { end: 0, mid: 4, on: 9 };   // a corner a little farther is meant before the middle, and that before any point of the edge
export function catchPoint(flat, L, o, d, S, x, y, { shown = null, most = 14, wide = 200, far = Infinity, planes = [], kinds = null } = {}) {
  const G = geoOf(flat), hit = hitModel(flat, L, o, d, { shown, far, planes }), O = L.in(o), D = L.dir(d), fat = wide / L.k, B = flat.box, list = [];
  const limit = Math.min(far, hit ? hit.t : Infinity) + wide * 1.5;
  // the pieces the pointer passes near: their boxes, made larger by as much as it catches
  const T = G.tree; if (!T.n) return null; const s = [0];
  while (s.length && list.length < 4000) { const a = s.pop(), k = 6 * a; if (!near(T.box, k, O, D, fat, limit)) continue; if (T.b[a] >= 0x80000000) { for (let q = T.a[a], e = q + T.b[a] - 0x80000000; q < e; q++) { const i = T.order[q]; if ((!shown || shown[i]) && near(B, 6 * i, O, D, fat, limit)) list.push(i); } } else s.push(T.a[a], T.b[a]); }
  let best = null, budget = 400000; const take = (p, kind, i, dist) => { const sc = dist + RANK[kind]; if (dist > most || (best && sc >= best.sc) || (kinds && !kinds.includes(kind))) return; const depth = (p[0] - o[0]) * d[0] + (p[1] - o[1]) * d[1] + (p[2] - o[2]) * d[2]; if (depth > limit || depth < 0 || (planes.length && cut(planes, p))) return; best = { p, kind, i, d: dist, sc }; };
  if (hit) list.sort((a, b) => (b === hit.i) - (a === hit.i));
  for (const i of list) for (let e = flat.es[i]; e < flat.es[i + 1] && budget > 0; e++, budget--) {
    const a = 3 * flat.edges[2 * e], b = 3 * flat.edges[2 * e + 1], A = L.at([flat.pos[a], flat.pos[a + 1], flat.pos[a + 2]]), C = L.at([flat.pos[b], flat.pos[b + 1], flat.pos[b + 2]]), p = S(A), q = S(C); if (p.behind || q.behind) continue;
    const ux = q.x - p.x, uy = q.y - p.y, l2 = ux * ux + uy * uy, t = l2 > 0 ? Math.max(0, Math.min(1, ((x - p.x) * ux + (y - p.y) * uy) / l2)) : 0, off = Math.hypot(p.x + ux * t - x, p.y + uy * t - y); if (off > most) continue;
    take(A, 'end', i, Math.hypot(p.x - x, p.y - y)); take(C, 'end', i, Math.hypot(q.x - x, q.y - y)); const m = A.map((v, k) => (v + C[k]) / 2), sm = S(m); take(m, 'mid', i, Math.hypot(sm.x - x, sm.y - y));
    if (!kinds || kinds.includes('on')) { const w = along(A, C, o, d); take(w, 'on', i, off); }
  }
  return best;
}
/** The point of a segment nearest to a line of sight. */
function along(A, B, o, d) { const u = B.map((v, i) => v - A[i]), w = A.map((v, i) => v - o[i]), a = u[0] ** 2 + u[1] ** 2 + u[2] ** 2, b = u[0] * d[0] + u[1] * d[1] + u[2] * d[2], c = d[0] ** 2 + d[1] ** 2 + d[2] ** 2, e = u[0] * w[0] + u[1] * w[1] + u[2] * w[2], f = d[0] * w[0] + d[1] * w[1] + d[2] * w[2], k = a * c - b * b, t = k > 1e-12 ? Math.max(0, Math.min(1, (b * f - c * e) / k)) : 0; return A.map((v, i) => v + u[i] * t); }
function near(B, k, o, d, fat, limit) { let n = 0, f = limit; for (let a = 0; a < 3; a++) { const lo = B[k + a] - fat, hi = B[k + a + 3] + fat; if (Math.abs(d[a]) < 1e-12 * 1) { if (o[a] < lo || o[a] > hi) return false; continue; } let p = (lo - o[a]) / d[a], q = (hi - o[a]) / d[a]; if (p > q) [p, q] = [q, p]; if (p > n) n = p; if (q < f) f = q; if (n > f) return false; } return true; }
export function boxOfPiece(flat, L, i) { const B = flat.box, k = 6 * i, lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity]; for (let c = 0; c < 8; c++) { const p = L.at([B[k + (c & 1 ? 3 : 0)], B[k + 1 + (c & 2 ? 3 : 0)], B[k + 2 + (c & 4 ? 3 : 0)]]); for (let a = 0; a < 3; a++) { lo[a] = Math.min(lo[a], p[a]); hi[a] = Math.max(hi[a], p[a]); } } return { lo, hi }; }
export function shownOf(r, flat) {
  const out = new Uint8Array(flat.n).fill(1); if (r.gone?.length) { const G = new Set(r.gone); for (let i = 0; i < flat.n; i++) if (G.has(flat.keys[i])) out[i] = 0; }
  for (const g of BY) if (r.off?.[g]?.length) { const no = new Set(r.off[g]), w = flat.groups[g].map((n) => no.has(n)); for (let i = 0; i < flat.n; i++) if (w[flat.of[g][i]]) out[i] = 0; }
  return out;
}
