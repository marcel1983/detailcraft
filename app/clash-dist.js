/* SPDX-License-Identifier: Apache-2.0 */
/**
 * clash-dist.js — how far apart two solids are, or how far one is in the other, from their triangles; not from their boxes. No DOM. Millimeters.
 *
 *   solid(pos, idx, { closed = true, signed = false }) → S         signed: its faces look outward, body by body (a reference model); else inside is told by counting faces
 *   between(A, B, { near = 0, tol = 0 }) → { d, at, pa, pb, open? } | null
 *     d > 0   the least distance, when it is under `near`; pa on A, pb on B
 *     d < 0   −d is how far the deepest point found of one is inside the other (from it to the other's nearest face); at: that point
 *     d = 0   they touch, or are in each other by no more than `tol`
 *     open    one of them is only faces: that they cross is known, how deep is not (d is 0 and `cross` true)
 *   cuts(A, B) → [x, y, z] | null     do their faces cross, or is one wholly in the other: only whether, and a corner of a triangle near it
 *   insideOf(S, p) → bool      surfaceNear(S, p, far) → { d, p }
 *
 * How: the two trees of triangles are gone down together, leaving pairs of boxes farther apart than what was found. When two triangles cross, every edge of each that enters the other
 * is cut where it goes in and out, and the deepest point of each stretch inside is looked for, to 0.02 mm. A thing wholly inside another is found by one of its points.
 */
import { triTree, inBox, alongRay, nearestTo, rayTri } from './rmod-tree.js';

export function solid(pos, idx, { closed = true, signed = false } = {}) {
  const S = { pos, idx, n: idx.length / 3, closed: !!closed, signed, tree: triTree(pos, idx, 0, idx.length / 3), lo: [Infinity, Infinity, Infinity], hi: [-Infinity, -Infinity, -Infinity] };
  for (let i = 0; i < idx.length; i++) for (let k = 0; k < 3; k++) { const v = pos[3 * idx[i] + k]; if (v < S.lo[k]) S.lo[k] = v; if (v > S.hi[k]) S.hi[k] = v; } return S;
}
const P = (S, i) => { const k = 3 * S.idx[i]; return [S.pos[k], S.pos[k + 1], S.pos[k + 2]]; };
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len = (a) => Math.sqrt(dot(a, a)), at = (a, u, t) => [a[0] + u[0] * t, a[1] + u[1] * t, a[2] + u[2] * t];
const clamp = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);

/** The point of triangle a b c nearest to p. */
export function onTri(p, a, b, c) {
  const ab = sub(b, a), ac = sub(c, a), ap = sub(p, a), d1 = dot(ab, ap), d2 = dot(ac, ap); if (d1 <= 0 && d2 <= 0) return a;
  const bp = sub(p, b), d3 = dot(ab, bp), d4 = dot(ac, bp); if (d3 >= 0 && d4 <= d3) return b;
  const vc = d1 * d4 - d3 * d2; if (vc <= 0 && d1 >= 0 && d3 <= 0) return at(a, ab, d1 / (d1 - d3) || 0);
  const cp = sub(p, c), d5 = dot(ab, cp), d6 = dot(ac, cp); if (d6 >= 0 && d5 <= d6) return c;
  const vb = d5 * d2 - d1 * d6; if (vb <= 0 && d2 >= 0 && d6 <= 0) return at(a, ac, d2 / (d2 - d6) || 0);
  const va = d3 * d6 - d5 * d4; if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) return at(b, sub(c, b), (d4 - d3) / (d4 - d3 + d5 - d6) || 0);
  const k = 1 / (va + vb + vc); return [0, 1, 2].map((i) => a[i] + ab[i] * vb * k + ac[i] * vc * k);
}
function segSeg(p, q, r, s) {
  const u = sub(q, p), v = sub(s, r), w = sub(p, r), a = dot(u, u), e = dot(v, v), f = dot(v, w), c = dot(u, w), b = dot(u, v), k = a * e - b * b; let x = k > 1e-12 * a * e ? clamp((b * f - c * e) / k) : 0, y = e > 0 ? (b * x + f) / e : 0;
  if (y < 0) { y = 0; x = a > 0 ? clamp(-c / a) : 0; } else if (y > 1) { y = 1; x = a > 0 ? clamp((b - c) / a) : 0; } const A = at(p, u, x), B = at(r, v, y); return [len(sub(A, B)), A, B];
}
/** Whether the piece p → q goes through triangle a b c. */
function pierces(p, q, a, b, c) { const d = sub(q, p), ab = sub(b, a), ac = sub(c, a), n = [ab[1] * ac[2] - ab[2] * ac[1], ab[2] * ac[0] - ab[0] * ac[2], ab[0] * ac[1] - ab[1] * ac[0]], k = dot(n, d), s = dot(n, sub(a, p)); if (k === 0 || (k > 0 ? s < 0 || s > k : s > 0 || s < k)) return false;
  const h = at(p, d, s / k), v = sub(h, a), d00 = dot(ab, ab), d01 = dot(ab, ac), d11 = dot(ac, ac), d20 = dot(v, ab), d21 = dot(v, ac), m = d00 * d11 - d01 * d01, x = (d11 * d20 - d01 * d21) / m, y = (d00 * d21 - d01 * d20) / m; return x >= 0 && y >= 0 && x + y <= 1; }
function triTri(A, B, best) {
  let r = best; const keep = (d, pa, pb) => { if (!r || d < r.d) r = { d, pa, pb }; };
  for (let i = 0; i < 3; i++) { if (pierces(A[i], A[(i + 1) % 3], ...B)) return { d: 0, pa: A[i], pb: A[i], cross: true }; if (pierces(B[i], B[(i + 1) % 3], ...A)) return { d: 0, pa: B[i], pb: B[i], cross: true }; }
  for (let i = 0; i < 3; i++) { const q = onTri(A[i], ...B); keep(len(sub(A[i], q)), A[i], q); const w = onTri(B[i], ...A); keep(len(sub(B[i], w)), w, B[i]); for (let j = 0; j < 3; j++) { const [d, x, y] = segSeg(A[i], A[(i + 1) % 3], B[j], B[(j + 1) % 3]); keep(d, x, y); } }
  return r;
}
const apart = (X, i, Y, j) => { let s = 0; i *= 6; j *= 6; for (let k = 0; k < 3; k++) { const d = Math.max(X[i + k] - Y[j + k + 3], Y[j + k] - X[i + k + 3], 0); s += d * d; } return Math.sqrt(s); };
/** The least distance between the faces of the two, not looking beyond `far`; stops at the first pair that crosses. */
function facesApart(A, B, far) {
  const S = A.tree, T = B.tree; let best = null, lim = far; if (!S.n || !T.n) return null; const todo = [[0, 0, apart(S.box, 0, T.box, 0)]];
  while (todo.length) {
    const [i, j, e] = todo.pop(); if (e > lim) continue; const li = S.b[i] >= 0x80000000, lj = T.b[j] >= 0x80000000;
    if (li && lj) { for (let p = S.a[i], pe = p + S.b[i] - 0x80000000; p < pe; p++) { const t = 3 * S.order[p], X = [P(A, t), P(A, t + 1), P(A, t + 2)]; for (let q = T.a[j], qe = q + T.b[j] - 0x80000000; q < qe; q++) { const u = 3 * T.order[q], r = triTri(X, [P(B, u), P(B, u + 1), P(B, u + 2)], best); if (r?.cross) return r; if (r && r.d <= lim) { best = r; lim = r.d; } } } continue; }
    const size = (X, k) => X[6 * k + 3] - X[6 * k] + X[6 * k + 4] - X[6 * k + 1] + X[6 * k + 5] - X[6 * k + 2];
    const next = lj || (!li && size(S.box, i) >= size(T.box, j)) ? [[S.a[i], j], [S.b[i], j]] : [[i, T.a[j]], [i, T.b[j]]], d = next.map(([x, y]) => apart(S.box, x, T.box, y)); if (d[0] < d[1]) todo.push([...next[1], d[1]], [...next[0], d[0]]); else todo.push([...next[0], d[0]], [...next[1], d[1]]);
  }
  return best;
}
const RAYS = [[0.5773, 0.5211, 0.6287], [-0.3511, 0.8123, 0.4659], [0.2417, -0.4391, -0.8653]];
export function insideOf(S, p) {
  for (let k = 0; k < 3; k++) if (p[k] < S.lo[k] || p[k] > S.hi[k]) return false; let yes = 0;
  for (const d of RAYS) { let n = 0; alongRay(S.tree, p, d, (t, far) => { const h = rayTri(p, d, S.pos, S.idx[3 * t], S.idx[3 * t + 1], S.idx[3 * t + 2]); if (h) n += S.signed ? h[1] : 1; return far; }); if (S.signed ? n !== 0 : n % 2) yes++; }
  return yes >= 2;   // a ray along an edge counts wrong: two of three
}
export function surfaceNear(S, p, far = Infinity) { let q = null; const d = nearestTo(S.tree, p, (t, f) => { const w = onTri(p, P(S, 3 * t), P(S, 3 * t + 1), P(S, 3 * t + 2)), e = len(sub(p, w)); if (e < f) { q = w; return e; } return f; }, far); return q && { d, p: q }; }

const FINE = 0.02;
/** The deepest of the points of A's edges that are inside B: { d, at } or null. */
function deepest(A, B, budget) {
  let best = null; const seen = new Set(), list = [], lo = B.lo.map((v) => v - 1e-6), hi = B.hi.map((v) => v + 1e-6); inBox(A.tree, lo, hi, (t) => { list.push(t); return list.length > budget; });
  const measure = (p, sure) => { if (!sure && !insideOf(B, p)) return 0; const s = surfaceNear(B, p); if (s && (!best || s.d > best.d)) best = { d: s.d, at: p, p: s.p }; return s ? s.d : 0; };
  // how deep a stretch goes changes by no more than one goes along it: halved as long as a part of it could be deeper than what was found
  const along = (p, d, a, b) => { const m = measure(at(p, d, (a + b) / 2)); if (!m) return; const todo = [[a, b, m]]; for (let n = 0; todo.length && n < 200; n++) { const [s, e, v] = todo.shift(), h = (e - s) / 2, c = (s + e) / 2; if (v + h <= best.d + FINE || h < FINE) continue; for (const [x, y] of [[s, c], [c, e]]) { const w = measure(at(p, d, (x + y) / 2), true); if (w + h / 2 > best.d + FINE) todo.push([x, y, w]); } } };
  for (const t of list) for (let j = 0; j < 3; j++) {
    const a = A.idx[3 * t + j], b = A.idx[3 * t + (j + 1) % 3], k = a < b ? a * 4294967 + b : b * 4294967 + a; if (seen.has(k)) continue; seen.add(k);
    const p = P(A, 3 * t + j), q = P(A, 3 * t + (j + 1) % 3), u = sub(q, p), L = len(u); if (!(L > 0)) continue; const d = u.map((v) => v / L), cuts = [0, L]; let out = false;
    for (let i = 0; i < 3; i++) if (Math.max(p[i], q[i]) < B.lo[i] || Math.min(p[i], q[i]) > B.hi[i]) out = true; if (out) continue;
    alongRay(B.tree, p, d, (x, far) => { const h = rayTri(p, d, B.pos, B.idx[3 * x], B.idx[3 * x + 1], B.idx[3 * x + 2]); if (h && h[0] < L) cuts.push(h[0]); return far; }, L);
    cuts.sort((x, y) => x - y); for (let i = 1; i < cuts.length; i++) if (cuts[i] - cuts[i - 1] > 1e-6 && (!best || (cuts[i] - cuts[i - 1]) > 1e-3)) along(p, d, cuts[i - 1], cuts[i]); if (B.closed) { measure(p); measure(q); }
  }
  return best;
}
export function cuts(A, B) { const f = facesApart(A, B, 1e-3); return f?.cross ? f.pa : B.closed && insideOf(B, P(A, 0)) ? P(A, 0) : A.closed && insideOf(A, P(B, 0)) ? P(B, 0) : null; }
export function between(A, B, { near = 0, tol = 0 } = {}) {
  const f = facesApart(A, B, Math.max(near, 1e-3)), whole = !f?.cross && ((B.closed && insideOf(B, P(A, 0))) || (A.closed && insideOf(A, P(B, 0))));
  if (f?.cross || whole || (f && f.d < 1e-3)) {
    const x = B.closed ? deepest(A, B, 4000) : null, y = A.closed ? deepest(B, A, 4000) : null, best = !y || (x && x.d >= y.d) ? x : y;
    if (best && best.d > tol) return { d: -best.d, at: best.at, pa: best.at, pb: best.p };
    if (!best && f?.cross && (!A.closed || !B.closed)) return { d: 0, at: f.pa, pa: f.pa, pb: f.pb, open: true, cross: true };
    if (!f) return null; return { d: 0, at: f.pa, pa: f.pa, pb: f.pb, ...(!A.closed || !B.closed ? { open: true } : {}) };
  }
  return f && f.d <= near ? { d: f.d, at: f.pa.map((v, i) => (v + f.pb[i]) / 2), pa: f.pa, pb: f.pb } : null;
}
