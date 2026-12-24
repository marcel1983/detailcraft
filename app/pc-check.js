/* SPDX-License-Identifier: Apache-2.0 */
/**
 * pc-check.js — our pieces against the points of a laser scan, for the clash rules (clash-run.js), and the least distance from a piece to them. No DOM. Millimeters.
 *
 *   cloudPiece(r) → the cloud as a piece of clash-mesh.js: key 'cloud:<id>', group 'cloud'
 *   hitsOf(piece, C, { kind, gap, limit }) → generator → { d (− how deep the deepest point is in the piece, or + the least distance), at, pa, pb, n (points in it, or nearer than gap) } | null
 *     'touch': points more than `gap` inside the outline around the piece that are in the steel, shut in it (the hollow of a tube) or no farther than `gap` from its faces. The outline and not the
 *     nearest face, as no point is ever deep in a web of 7 mm; and near it, as a scan has a point every so often and the web fits between two. Of a thin plate a third of its thickness is enough. 'clear': points nearer to its faces than `gap`, or in it
 *   leastOf(piece, C, far, limit) → { d, pa (on the steel), pb (the point), in } | null        d 0 or less: the point is in the piece
 *   runCloud(…) is what clashRun calls for a rule that has a cloud on one side
 * A plate that is bent, rolled or twisted (piece.formed) has air inside the outline around it, as a chimney has: only a point in its steel is in it, as deep as it is from its nearest face.
 * Round a rolled member the outline is that of its section, all along its bend (piece.around, curve-part.js).
 * Points stand for surfaces: between two points there may be something that was not measured. What is thinned or limited is said in the notes of the check.
 */
import { insideOf, surfaceNear } from './clash-dist.js';
import { alongRay, rayTri } from './rmod-tree.js';
import { eigen3 } from './pc-fit.js';
import { limitOf } from './pc-geo.js';

export function cloudPiece(r) { return { key: 'cloud:' + r.id, group: 'cloud', name: r.name, mark: '', sort: '', ref: { kind: 'cloud', id: r.id }, conn: '', host: '', guid: '', box: { lo: [...r.p], hi: [...r.p] }, size: [r.q[0] * 1000, r.q[1] * 1000, r.q[2] * 1000, r.count] }; }   // where it lies and how it is turned: moved, a clash that was accepted is looked at again
/** The box alone: a slice or a view is what one looks at, not what the scan says. */
export const boxLimit = (r) => limitOf({ box: r.box, boxOff: r.boxOff });

const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], outlines = new WeakMap();
/** The long way of a piece (from its corners) and the outline around it, seen along that way: { a, u, v, lo, hi (its ends), edges: [[nx, ny, c]] (a point is n·p − c inside), thin (its least width) } */
export function outlineOf(S) {
  let O = outlines.get(S); if (O) return O; const N = S.pos.length / 3, c = [0, 0, 0], m = [[0, 0, 0], [0, 0, 0], [0, 0, 0]]; for (let i = 0; i < S.pos.length; i++) c[i % 3] += S.pos[i] / N; for (let i = 0; i < N; i++) { const d = [0, 1, 2].map((k) => S.pos[3 * i + k] - c[k]); for (let p = 0; p < 3; p++) for (let q = 0; q < 3; q++) m[p][q] += d[p] * d[q]; }
  const a = eigen3(m)[2].u, w = cross(a, Math.abs(a[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0]), l = Math.hypot(...w), u = w.map((v) => v / l), v = cross(a, u); let lo = Infinity, hi = -Infinity; const P = []; for (let i = 0; i < N; i++) { const p = [S.pos[3 * i], S.pos[3 * i + 1], S.pos[3 * i + 2]], t = dot(p, a); if (t < lo) lo = t; if (t > hi) hi = t; P.push([dot(p, u), dot(p, v)]); }
  P.sort((p, q) => p[0] - q[0] || p[1] - q[1]); const turn = (o, p, q) => (p[0] - o[0]) * (q[1] - o[1]) - (p[1] - o[1]) * (q[0] - o[0]), half = (L) => { const h = []; for (const p of L) { while (h.length > 1 && turn(h.at(-2), h.at(-1), p) <= 1e-9) h.pop(); h.push(p); } h.pop(); return h; }, H = [...half(P), ...half([...P].reverse())], edges = []; let thin = hi - lo;
  H.forEach((p, i) => { const q = H[(i + 1) % H.length], L = Math.hypot(q[0] - p[0], q[1] - p[1]); if (L < 1e-6) return; const n = [-(q[1] - p[1]) / L, (q[0] - p[0]) / L], k = n[0] * p[0] + n[1] * p[1]; edges.push([n[0], n[1], k]); thin = Math.min(thin, Math.max(...H.map((r) => n[0] * r[0] + n[1] * r[1] - k))); });
  outlines.set(S, O = { a, u, v, lo, hi, edges, thin }); return O;
}
const deepIn = (O, p) => { const [t, x, y] = O.at ? O.at(p) : [dot(p, O.a), dot(p, O.u), dot(p, O.v)]; let d = Math.min(t - (O.lo || 0), O.hi - t); for (const [a, b, c] of O.edges) d = Math.min(d, a * x + b * y - c); return d; };
/** Shut in by the piece on every side, across its long way: in the hollow of a tube. */
function shutIn(S, O, p) { if (O.at) O = O.axes(p); for (let k = 0; k < 8; k++) { const c = Math.cos(k * Math.PI / 4 + 0.2), s = Math.sin(k * Math.PI / 4 + 0.2), d = [0, 1, 2].map((i) => O.u[i] * c + O.v[i] * s); let hit = false; alongRay(S.tree, p, d, (t, far) => { if (rayTri(p, d, S.pos, S.idx[3 * t], S.idx[3 * t + 1], S.idx[3 * t + 2])) { hit = true; return 0; } return far; }); if (!hit) return false; } return true; }

export function* hitsOf(piece, C, { kind, gap, limit = null }) {
  const S = piece.solid(), e = kind === 'clear' ? gap : 0, near = []; C.forBox(S.lo.map((v) => v - e), S.hi.map((v) => v + e), (x, y, z) => { if (!limit || limit.in(x, y, z)) near.push(x, y, z); }); if (!near.length) return null; let best = null, n = 0, slice = Date.now(); const O = piece.around?.() || outlineOf(S), form = piece.formed || 0, least = kind === 'clear' ? 0 : Math.min(gap, 0.3 * (form || O.thin));
  for (let i = 0; i < near.length; i += 3) {
    const p = [near[i], near[i + 1], near[i + 2]]; if ((i & 63) === 0 && Date.now() - slice > 40) { yield i / near.length; slice = Date.now(); }
    if (form) { const within = S.closed && insideOf(S, p); if (kind === 'touch' && !within) continue; const s = surfaceNear(S, p, within ? Infinity : gap); if (!s || (kind === 'touch' && s.d <= least)) continue; const d = within ? -s.d : s.d; if (d >= gap) continue; n++; if (!best || d < best.d) best = { d, at: p, pa: s.p, pb: p }; continue; }
    const deep = deepIn(O, p); if (kind === 'touch' && !(deep > least)) continue; const within = deep > least && S.closed && (insideOf(S, p) || shutIn(S, O, p)), s = surfaceNear(S, p, within ? Infinity : gap); if (!s) continue; const d = within || kind === 'touch' ? -deep : s.d; if (d >= gap) continue; n++; if (!best || d < best.d) best = { d, at: p, pa: s.p, pb: p };
  }
  return best && { ...best, n };
}
export function leastOf(piece, C, far = 5000, limit = null) {
  const S = piece.solid(), any = nearestBox(C, S, far, limit); if (!any) return null; let best = null, lim = any + 1e-6; const list = []; C.forBox(S.lo.map((v) => v - lim), S.hi.map((v) => v + lim), (x, y, z) => { if (!limit || limit.in(x, y, z)) { let s = 0; const p = [x, y, z]; for (let k = 0; k < 3; k++) { const e = Math.max(S.lo[k] - p[k], p[k] - S.hi[k], 0); s += e * e; } list.push([Math.sqrt(s), p]); } });
  list.sort((a, b) => a[0] - b[0]); for (const [e, p] of list) { if (best && (best.d > 0 ? e > best.d : e > 0)) break; const within = S.closed && insideOf(S, p); if (best && best.d <= 0 && !within) continue; const s = surfaceNear(S, p, best && best.d > 0 && !within ? best.d : Infinity); if (!s) continue; const d = within ? -s.d : s.d; if (!best || d < best.d) best = { d, pa: s.p, pb: p, in: within }; }
  return best && best.d <= far ? best : null;
}
/** A distance no less than the least one: that of some point to the faces. The boxes of the points are looked at in turns, larger and larger. */
function nearestBox(C, S, far, limit) { for (let e = 50; ; e *= 4) { const w = Math.min(e, far); let d = Infinity, tried = 0; C.forBox(S.lo.map((v) => v - w), S.hi.map((v) => v + w), (x, y, z) => { if (limit && !limit.in(x, y, z)) return true; const s = surfaceNear(S, [x, y, z], d); if (s && s.d < d) d = s.d; return ++tried < 200; }); if (d < Infinity) return d; if (w >= far) return null; } }

/** One rule with a cloud on one side. list: [{ r, C }] the clouds it is about; A: the pieces of the other side ({ at: [[set, i]], B }). */
export function* runCloud(rule, A, list, { put, skip, note, row, tell }) {
  let slice = Date.now(); for (const { r, C } of list) { if (C.spacing) note('cloud-thin', { name: r.name, d: Math.round(C.spacing * 10) / 10 }); if (r.box && !r.boxOff) note('cloud-box', { name: r.name }); }
  for (let i = 0; i < A.at.length; i++) {
    const [s, si] = A.at[i], o = 6 * i, e = rule.kind === 'clear' ? rule.gap : 0; let piece = null;
    for (const { r, C, limit } of list) {
      if (A.B[o] - e > C.box[3] || A.B[o + 1] - e > C.box[4] || A.B[o + 2] - e > C.box[5] || A.B[o + 3] + e < C.box[0] || A.B[o + 4] + e < C.box[1] || A.B[o + 5] + e < C.box[2]) continue; piece ||= s.get(si); const b = cloudPiece(r); if (skip(piece, b)) continue; row.near++;
      const g = hitsOf(piece, C, { kind: rule.kind, gap: rule.gap, limit }); let x; for (;;) { x = g.next(); if (x.done) break; yield tell((i + x.value) / A.at.length); } if (x.value) { put(rule, piece, b, x.value); note('cloud-self', { name: r.name }); } if (Date.now() - slice > 40) { yield tell(i / A.at.length); slice = Date.now(); }
    }
  }
}
