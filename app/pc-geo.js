/* SPDX-License-Identifier: Apache-2.0 */
/**
 * pc-geo.js — where the points of a cloud are in the model, and which ones are in a place. No DOM. Millimeters of the model.
 *
 *   laidCloud(r, flat) → C      C.forBox(lo, hi, fn(x, y, z, i)), C.forBall(c, rad, fn), C.at(i) → [x, y, z], C.boxes (6 each block), C.box, C.spacing (mm)        kept while r lies where it lay
 *   limitOf(r, plane = null) → { in(x, y, z), miss(lo, hi) } | null        what the box, the slice and the band of a plan or an elevation leave of it; plane: { o, n } of that view
 *   pickPoint(C, o, d, { tol(t), far, limit }) → { p, i, t, off } | null   the point under the pointer: of those in the first surface met, the one nearest to the line
 *   nearestPoint(C, p, far, limit) → { p, d, i } | null
 */
import { place3 } from './rmod-rec.js';
import { bandOf } from './pc-rec.js';

const kept = new WeakMap();
export function laidCloud(r, flat) {
  const key = [r.k, r.up, r.b, r.p, r.q].join('|'), had = kept.get(flat)?.get(key); if (had) return had; const P = place3(r), M = P.M, n = flat.start.length - 1, boxes = new Float64Array(6 * n), org = new Float64Array(3 * n), box = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
  for (let c = 0; c < n; c++) {
    const o = P.at(flat.origin.subarray(3 * c, 3 * c + 3)), B = flat.bounds.subarray(6 * c, 6 * c + 6); org.set(o, 3 * c);
    for (let a = 0; a < 3; a++) { let lo = o[a], hi = o[a]; for (let j = 0; j < 3; j++) { const u = M[a][j] * B[j], v = M[a][j] * B[j + 3]; lo += Math.min(u, v); hi += Math.max(u, v); } boxes[6 * c + a] = lo - 1e-3; boxes[6 * c + a + 3] = hi + 1e-3; box[a] = Math.min(box[a], lo); box[a + 3] = Math.max(box[a + 3], hi); }
  }
  const [[a, b, c], [d, e, f], [g, h, i]] = M, pos = flat.pos;
  const C = {
    r, flat, M, org, boxes, box, blocks: n, spacing: flat.spacing * r.k,
    forBox(lo, hi, fn) {
      for (let q = 0; q < n; q++) {
        const B = 6 * q; if (boxes[B] > hi[0] || boxes[B + 1] > hi[1] || boxes[B + 2] > hi[2] || boxes[B + 3] < lo[0] || boxes[B + 4] < lo[1] || boxes[B + 5] < lo[2]) continue; const X = org[3 * q], Y = org[3 * q + 1], Z = org[3 * q + 2];
        for (let j = flat.start[q], end = flat.start[q + 1], s = 3 * j; j < end; j++, s += 3) { const u = pos[s], v = pos[s + 1], w = pos[s + 2], x = a * u + b * v + c * w + X; if (x < lo[0] || x > hi[0]) continue; const y = d * u + e * v + f * w + Y; if (y < lo[1] || y > hi[1]) continue; const z = g * u + h * v + i * w + Z; if (z < lo[2] || z > hi[2]) continue; if (fn(x, y, z, j) === false) return; }
      }
    },
    forBall(m, rad, fn) { const rr = rad * rad; C.forBox(m.map((v) => v - rad), m.map((v) => v + rad), (x, y, z, j) => { const u = x - m[0], v = y - m[1], w = z - m[2]; if (u * u + v * v + w * w <= rr) return fn(x, y, z, j); return true; }); },
    at(j) { let q = 0, z = n - 1; while (q < z) { const m = (q + z + 1) >> 1; if (flat.start[m] <= j) q = m; else z = m - 1; } const u = pos[3 * j], v = pos[3 * j + 1], w = pos[3 * j + 2]; return [a * u + b * v + c * w + org[3 * q], d * u + e * v + f * w + org[3 * q + 1], g * u + h * v + i * w + org[3 * q + 2]]; },
  };
  if (!kept.has(flat)) kept.set(flat, new Map()); const m = kept.get(flat); if (m.size > 4) m.clear(); m.set(key, C); return C;
}
export function limitOf(r, plane = null) {
  const B = r.box && !r.boxOff ? r.box : null, cuts = []; if (r.slice) cuts.push([r.slice.o, r.slice.n, r.slice.t / 2]); if (plane) cuts.push([plane.o, plane.n, bandOf(r)]); if (!B && !cuts.length) return null; const C = cuts.map(([o, n, h]) => [n[0], n[1], n[2], n[0] * o[0] + n[1] * o[1] + n[2] * o[2], h]);
  return {
    in(x, y, z) { if (B && (x < B[0] || y < B[1] || z < B[2] || x > B[3] || y > B[4] || z > B[5])) return false; for (const c of C) if (Math.abs(c[0] * x + c[1] * y + c[2] * z - c[3]) > c[4]) return false; return true; },
    miss(lo, hi) { if (B && (lo[0] > B[3] || lo[1] > B[4] || lo[2] > B[5] || hi[0] < B[0] || hi[1] < B[1] || hi[2] < B[2])) return true; for (const c of C) { let m = -c[3], e = 0; for (let a = 0; a < 3; a++) { m += c[a] * (lo[a] + hi[a]) / 2; e += Math.abs(c[a]) * (hi[a] - lo[a]) / 2; } if (Math.abs(m) > e + c[4]) return true; } return false; },
  };
}
export function pickPoint(C, o, d, { tol, far = Infinity, limit = null }) {
  const { flat, org, boxes, M } = C, [[a, b, c], [e, f, g], [h, i, j]] = M, hits = []; let first = Infinity;
  for (let q = 0; q < C.blocks; q++) {
    const B = 6 * q, lo = boxes.subarray(B, B + 3), hi = boxes.subarray(B + 3, B + 6); if (limit?.miss(lo, hi)) continue; let out = 0; for (let k = 0; k < 3; k++) out += Math.max(Math.abs(lo[k] - o[k]), Math.abs(hi[k] - o[k])) ** 2; const w = tol(Math.sqrt(out)); let t0 = -Infinity, t1 = far;
    for (let k = 0; k < 3 && t0 <= t1; k++) { if (Math.abs(d[k]) < 1e-12) { if (o[k] < lo[k] - w || o[k] > hi[k] + w) t1 = -Infinity; continue; } const x = (lo[k] - w - o[k]) / d[k], y = (hi[k] + w - o[k]) / d[k]; t0 = Math.max(t0, Math.min(x, y)); t1 = Math.min(t1, Math.max(x, y)); } if (t0 > t1 || t1 < 0 || t0 > first + 1000) continue;
    const X = org[3 * q] - o[0], Y = org[3 * q + 1] - o[1], Z = org[3 * q + 2] - o[2], pos = flat.pos;
    for (let n = flat.start[q], end = flat.start[q + 1], s = 3 * n; n < end; n++, s += 3) { const u = pos[s], v = pos[s + 1], z = pos[s + 2], x = a * u + b * v + c * z + X, y = e * u + f * v + g * z + Y, r = h * u + i * v + j * z + Z, t = x * d[0] + y * d[1] + r * d[2]; if (t <= 0 || t > far) continue; const m = tol(t), off = x * x + y * y + r * r - t * t; if (off > m * m || (limit && !limit.in(x + o[0], y + o[1], r + o[2]))) continue; hits.push(t, Math.sqrt(Math.max(0, off)), n, m); if (t < first) first = t; }
  }
  if (!hits.length) return null; let best = -1, least = Infinity; for (let k = 0; k < hits.length; k += 4) if (hits[k] <= first + 4 * hits[k + 3] + 3 * C.spacing && hits[k + 1] < least) { least = hits[k + 1]; best = k; } return { p: C.at(hits[best + 2]), i: hits[best + 2], t: hits[best], off: least };
}
export function nearestPoint(C, p, far, limit = null) {
  let best = null, lim = far; const { boxes } = C, order = []; for (let q = 0; q < C.blocks; q++) { let s = 0; for (let k = 0; k < 3; k++) { const e = Math.max(boxes[6 * q + k] - p[k], p[k] - boxes[6 * q + k + 3], 0); s += e * e; } if (s <= far * far) order.push([Math.sqrt(s), q]); } order.sort((x, y) => x[0] - y[0]); const { flat, org, M } = C, [[a, b, c], [e, f, g], [h, i, j]] = M;
  for (const [s, q] of order) { if (s > lim) break; const X = org[3 * q] - p[0], Y = org[3 * q + 1] - p[1], Z = org[3 * q + 2] - p[2], pos = flat.pos; for (let n = flat.start[q], w = 3 * n; n < flat.start[q + 1]; n++, w += 3) { const u = pos[w], v = pos[w + 1], z = pos[w + 2], x = a * u + b * v + c * z + X, y = e * u + f * v + g * z + Y, r = h * u + i * v + j * z + Z, l = x * x + y * y + r * r; if (l <= lim * lim && (!limit || limit.in(x + p[0], y + p[1], r + p[2]))) { lim = Math.sqrt(l); best = n; } } }
  return best === null ? null : { p: C.at(best), d: lim, i: best };
}
