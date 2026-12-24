/* SPDX-License-Identifier: Apache-2.0 */
/**
 * pc-dev.js — how far the steel that stands (the points of a laser scan) is from the steel of the model, piece by piece. No DOM. Millimeters.
 *
 *   devRun({ pieces, clouds, reach, least }) → generator: yields 0 … 1, returns { rows, far: [Float32Array of each cloud: signed mm to the nearest piece, NaN = farther than reach], reach, ms }
 *     pieces: of clash-mesh.js; clouds: [{ r, C, limit }]; reach: how far from a face a point is still taken for the steel
 *     row = { piece, n (points taken for it), mean, p95, most (absolute, mm; NaN when not seen), out, in (the largest outside and inside), at (where the largest is), seen (0 … 1: how much of its length has points),
 *       move: [x, y, z] | null (how far it stands from where it is modeled; NaN in a direction its seen faces do not tell), rest (what is left after that move, 95 %) }
 *   colorOf(d, tol) → [r, g, b] 0 to 255; DEV_STOPS: the steps of the legend
 * A point is of the piece it is nearest to; one past the edge of a face (the floor around a base plate) is of none, nor is one off the faces within FOOT mm of a long piece's end (the floor at a column's foot). Two pieces side by side, or one that stands farther off than `reach`, are not told apart: said by who shows it.
 */
import { insideOf, onTri } from './clash-dist.js';
import { nearestTo } from './rmod-tree.js';
import { eigen3 } from './pc-fit.js';

const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], MOST = 6000, SLOTS = 20, RIM = 3, FOOT = 10, LONG = 300;
/** The nearest point of the faces and which way that face looks. */
function face(S, p, far) {
  let q = null, tri = -1; const P = (i) => { const k = 3 * S.idx[i]; return [S.pos[k], S.pos[k + 1], S.pos[k + 2]]; };
  const d = nearestTo(S.tree, p, (t, f) => { const w = onTri(p, P(3 * t), P(3 * t + 1), P(3 * t + 2)), e = Math.hypot(p[0] - w[0], p[1] - w[1], p[2] - w[2]); if (e < f) { q = w; tri = t; return e; } return f; }, far); if (!q) return null;
  const a = P(3 * tri), b = P(3 * tri + 1), c = P(3 * tri + 2), u = b.map((v, i) => v - a[i]), w = c.map((v, i) => v - a[i]), n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], l = Math.hypot(...n) || 1; return { d, p: q, n: n.map((v) => v / l) };
}
/** The point is past the edge of the face it is nearest to: the floor around a base plate, a wall beside a beam. A step along the face, one way or another, then takes it farther off. */
function beyond(S, p, f) { const n = p.map((v, i) => (v - f.p[i]) / f.d), a = Math.abs(n[2]) < 0.9 ? [n[1], -n[0], 0] : [0, n[2], -n[1]], l = Math.hypot(...a), u = a.map((v) => v / l), w = [n[1] * u[2] - n[2] * u[1], n[2] * u[0] - n[0] * u[2], n[0] * u[1] - n[1] * u[0]], more = 0.3 * (Math.hypot(f.d, 2) - f.d); for (const t of [u, w]) for (const s of [2, -2]) if (!(nearestTo(S.tree, p.map((v, i) => v + s * t[i]), (k, far) => { const P = (i) => { const j = 3 * S.idx[i]; return [S.pos[j], S.pos[j + 1], S.pos[j + 2]]; }, q = p.map((v, i) => v + s * t[i]), c = onTri(q, P(3 * k), P(3 * k + 1), P(3 * k + 2)); return Math.min(far, Math.hypot(q[0] - c[0], q[1] - c[1], q[2] - c[2])); }, f.d + 3) <= f.d + more)) return true; return false; }
/** The move that brings the faces onto the points: least squares across the faces, in turns, as the nearest face changes with it. */
function settle(S, pts, reach) {
  let m = [0, 0, 0], tell = null, use = pts; for (let k = 0; k < 25; k++) {
    const J = [[0, 0, 0], [0, 0, 0], [0, 0, 0]], g = [0, 0, 0]; let n = 0; const far = reach * (k < 8 ? 2 : 1.2); for (const p of use) { const q = [p[0] - m[0], p[1] - m[1], p[2] - m[2]], f = face(S, q, far); if (!f) continue; const v = [q[0] - f.p[0], q[1] - f.p[1], q[2] - f.p[2]], e = dot(v, f.n); if (f.d > 1e-6 && Math.abs(e) < 0.7 * f.d) continue; n++; for (let i = 0; i < 3; i++) { g[i] += f.n[i] * e; for (let j = 0; j < 3; j++) J[i][j] += f.n[i] * f.n[j]; } }
    if (n < 20) return null; const E = eigen3(J); tell = E.map((x) => ({ u: x.u, on: x.v > 0.03 * n })); const step = [0, 0, 0]; for (const [i, x] of E.entries()) if (tell[i].on) { const c = dot(g, x.u) / x.v; for (let a = 0; a < 3; a++) step[a] += c * x.u[a]; } m = m.map((v, i) => v + step[i]); if (Math.hypot(...m) > 2 * reach) return null; if (Math.hypot(...step) < 0.01) break;
  }
  const left = []; for (const p of pts) { const f = face(S, [p[0] - m[0], p[1] - m[1], p[2] - m[2]], 2 * reach); if (f) left.push(f.d); } left.sort((a, b) => a - b);
  // an axis is told when the faces seen look along it, whole or nearly
  const known = (a) => { let s = 0; for (const x of tell) if (x.on) s += x.u[a] ** 2; return s > 0.98; }; return { move: m.map((v, a) => (known(a) ? v : NaN)), rest: left[Math.floor(0.95 * left.length)] ?? NaN };
}
export function* devRun({ pieces, clouds, reach = 50, least = 30 }) {
  const t0 = Date.now(), far = clouds.map(({ C }) => new Float32Array(C.flat.n).fill(NaN)), whose = clouds.map(({ C }) => new Int32Array(C.flat.n).fill(-1)), solids = pieces.map((p) => p.solid()); let slice = Date.now();
  for (let k = 0; k < pieces.length; k++) {
    const S = solids[k], lo = S.lo.map((v) => v - reach), hi = S.hi.map((v) => v + reach); for (const [c, { C, limit }] of clouds.entries()) {
      const near = []; C.forBox(lo, hi, (x, y, z, i) => { if (!limit || limit.in(x, y, z)) near.push(x, y, z, i); });
      for (let j = 0; j < near.length; j += 4) { if ((j & 255) === 0 && Date.now() - slice > 40) { yield 0.7 * (k + j / near.length) / pieces.length; slice = Date.now(); } const i = near[j + 3], p = [near[j], near[j + 1], near[j + 2]], had = Math.abs(far[c][i]), f = face(S, p, had < reach ? had : reach); if (!f) continue; const s = S.closed && insideOf(S, p) ? -1 : 1; far[c][i] = s * f.d; whose[c][i] = f.d > RIM && beyond(S, p, f) ? -2 : k; }
    } if (Date.now() - slice > 40) { yield 0.7 * k / pieces.length; slice = Date.now(); }
  }
  clouds.forEach((_, c) => { const w = whose[c]; for (let i = 0; i < w.length; i++) if (w[i] === -2) far[c][i] = NaN; });   // nearest to that piece, so no other's, but not of its face either
  const lists = pieces.map(() => []); clouds.forEach((_, c) => { const w = whose[c]; for (let i = 0; i < w.length; i++) if (w[i] >= 0) lists[w[i]].push(c, i); });
  const rows = []; for (let k = 0; k < pieces.length; k++) {
    if (Date.now() - slice > 40) { yield 0.7 + 0.3 * k / pieces.length; slice = Date.now(); } let L = lists[k], n = L.length / 2; const S = solids[k], piece = pieces[k], size = S.hi.map((v, a) => v - S.lo[a]), row = { piece, n, mean: NaN, p95: NaN, most: NaN, out: 0, in: 0, at: null, seen: 0, move: null, rest: NaN }; rows.push(row); if (!n) continue;
    // along the piece: its long way, from its own points and not from the box, as it may slope
    let a = null; { let c = [0, 0, 0], N = S.pos.length / 3; for (let i = 0; i < S.pos.length; i++) c[i % 3] += S.pos[i] / N; const m = [[0, 0, 0], [0, 0, 0], [0, 0, 0]]; for (let i = 0; i < N; i++) { const d = [0, 1, 2].map((j) => S.pos[3 * i + j] - c[j]); for (let p = 0; p < 3; p++) for (let q = 0; q < 3; q++) m[p][q] += d[p] * d[q]; } a = eigen3(m)[2].u; } const bar = piece.around?.(), way = (p) => (bar ? bar.at(p)[0] : dot(p, a)); let lo = Infinity, hi = -Infinity; for (let i = 0; i < S.pos.length; i += 3) { const v = S.pos[i] * a[0] + S.pos[i + 1] * a[1] + S.pos[i + 2] * a[2]; lo = Math.min(lo, v); hi = Math.max(hi, v); } if (bar) { lo = 0; hi = bar.hi; }   // a rolled member: along its bend
    if (hi - lo > LONG) {   // off the faces and level with an end of the piece: the floor at a column's foot, the steel a beam comes to; not told apart, so not taken for it
      const keep = []; for (let i = 0; i < L.length; i += 2) { const c = L[i], j = L[i + 1], v = way(clouds[c].C.at(j)); if (Math.abs(far[c][j]) > RIM && (v - lo < FOOT || hi - v < FOOT)) far[c][j] = NaN; else keep.push(c, j); }
      L = keep; n = row.n = L.length / 2; if (!n) continue;
    }
    const slots = new Uint32Array(SLOTS), d = [], some = [], step = Math.max(1, Math.floor(n / MOST)); let sum = 0, top = -1; for (let i = 0; i < n; i++) { const c = L[2 * i], j = L[2 * i + 1], v = far[c][j], e = Math.abs(v), keep = i % step === 0; d.push(e); sum += v; if (v > row.out) row.out = v; if (-v > row.in) row.in = -v; if (e > top) { top = e; row.at = [c, j]; } if (keep || n < 200) { const p = clouds[c].C.at(j); if (keep) some.push(p); slots[Math.max(0, Math.min(SLOTS - 1, Math.floor((way(p) - lo) / (hi - lo || 1) * SLOTS)))]++; } }
    row.at = clouds[row.at[0]].C.at(row.at[1]); row.seen = slots.reduce((s, v) => s + (v > 0 ? 1 : 0), 0) / SLOTS; row.size = size; if (n < least) continue; const q = Float64Array.from(d).sort(); row.mean = sum / n; row.p95 = q[Math.min(n - 1, Math.floor(0.95 * n))]; row.most = top; const m = settle(S, some.length > 1500 ? some.filter((_, i) => i % Math.ceil(some.length / 1500) === 0) : some, reach); if (m) { row.move = m.move; row.rest = m.rest; }
  }
  return { rows, far, reach, ms: Date.now() - t0 };
}
export function devNow(o) { const g = devRun(o); for (;;) { const r = g.next(); if (r.done) return r.value; } }

/** Green within the tolerance; from there to red outside, to blue inside, all of it at three times the tolerance. */
export const DEV_STOPS = Object.freeze([-3, -2, -1, 0, 1, 2, 3]);
export function colorOf(d, tol) { const x = Math.max(-3, Math.min(3, d / tol)), e = Math.abs(x); if (e <= 1) return [40, 160, 90]; const k = (e - 1) / 2, to = x > 0 ? [205, 25, 30] : [25, 70, 200], from = x > 0 ? [240, 190, 40] : [90, 200, 220]; return from.map((v, i) => Math.round(v + (to[i] - v) * k)); }
