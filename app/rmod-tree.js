/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file: nothing here is shown. */
/**
 * rmod-tree.js — a tree of boxes: which pieces or triangles a ray, a box or a point comes near, without looking at them all. No DOM.
 *
 *   boxTree(boxes, n) → tree           boxes: 6 numbers each (x0 y0 z0 x1 y1 z1)
 *   inBox(tree, lo, hi, f)             f(i) for each box that meets [lo, hi]; f returning true stops
 *   alongRay(tree, o, d, f, far)       f(i, far) → the new far (a smaller one when it was hit nearer); → far
 *   nearestTo(tree, p, f, far)         f(i, far) → the new far; boxes farther than it are not looked at; → far
 *   triTree(pos, idx, t0, t1)          the tree of the triangles t0 … t1 - 1 of a mesh, its numbers from t0
 */
const LEAF = 4;
export function boxTree(boxes, n) {
  const order = new Uint32Array(n), mid = new Float64Array(3 * n), cap = Math.max(1, 2 * Math.ceil(n / 2) + 1), box = new Float64Array(6 * cap), a = new Uint32Array(cap), b = new Uint32Array(cap);
  for (let i = 0; i < n; i++) { order[i] = i; for (let k = 0; k < 3; k++) mid[3 * i + k] = (boxes[6 * i + k] + boxes[6 * i + k + 3]) / 2; }
  let count = 0; const todo = n ? [[0, n, -1, 0]] : [];   // from, to, the parent, which of its two
  while (todo.length) {
    const [s, e, up, side] = todo.pop(), at = count++, o = 6 * at; if (up >= 0) { if (side) b[up] = at; else a[up] = at; }
    let x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity, cx0 = Infinity, cy0 = Infinity, cz0 = Infinity, cx1 = -Infinity, cy1 = -Infinity, cz1 = -Infinity;
    for (let q = s; q < e; q++) { const i = 6 * order[q], c = 3 * order[q]; x0 = Math.min(x0, boxes[i]); y0 = Math.min(y0, boxes[i + 1]); z0 = Math.min(z0, boxes[i + 2]); x1 = Math.max(x1, boxes[i + 3]); y1 = Math.max(y1, boxes[i + 4]); z1 = Math.max(z1, boxes[i + 5]); cx0 = Math.min(cx0, mid[c]); cy0 = Math.min(cy0, mid[c + 1]); cz0 = Math.min(cz0, mid[c + 2]); cx1 = Math.max(cx1, mid[c]); cy1 = Math.max(cy1, mid[c + 1]); cz1 = Math.max(cz1, mid[c + 2]); }
    box[o] = x0; box[o + 1] = y0; box[o + 2] = z0; box[o + 3] = x1; box[o + 4] = y1; box[o + 5] = z1;
    if (e - s <= LEAF) { a[at] = s; b[at] = 0x80000000 + (e - s); continue; }
    const dx = cx1 - cx0, dy = cy1 - cy0, dz = cz1 - cz0, k = dx >= dy && dx >= dz ? 0 : dy >= dz ? 1 : 2, cut = [(cx0 + cx1) / 2, (cy0 + cy1) / 2, (cz0 + cz1) / 2][k];
    let i = s, j = e - 1; while (i <= j) { if (mid[3 * order[i] + k] < cut) i++; else { const t = order[i]; order[i] = order[j]; order[j--] = t; } }
    if (i - s < (e - s) / 16 || e - i < (e - s) / 16) { const part = Array.from(order.subarray(s, e)).sort((p, q) => mid[3 * p + k] - mid[3 * q + k]); order.set(part, s); i = (s + e) >> 1; }   // most on one side: by halves
    todo.push([i, e, at, 1], [s, i, at, 0]);
  }
  return { n, box, a, b, order };
}
const leaf = (t, at) => t.b[at] >= 0x80000000;
export function inBox(t, lo, hi, f) {
  if (!t.n) return false; const S = [0], B = t.box;
  while (S.length) {
    const at = S.pop(), o = 6 * at; if (B[o] > hi[0] || B[o + 1] > hi[1] || B[o + 2] > hi[2] || B[o + 3] < lo[0] || B[o + 4] < lo[1] || B[o + 5] < lo[2]) continue;
    if (leaf(t, at)) { for (let q = t.a[at], e = q + t.b[at] - 0x80000000; q < e; q++) if (f(t.order[q])) return true; } else S.push(t.b[at], t.a[at]);
  }
  return false;
}
export function alongRay(t, o, d, f, far = Infinity) {
  if (!t.n) return far; const B = t.box, ix = 1 / d[0], iy = 1 / d[1], iz = 1 / d[2];
  const enter = (at) => { const k = 6 * at; let x0 = (B[k] - o[0]) * ix, x1 = (B[k + 3] - o[0]) * ix, y0 = (B[k + 1] - o[1]) * iy, y1 = (B[k + 4] - o[1]) * iy, z0 = (B[k + 2] - o[2]) * iz, z1 = (B[k + 5] - o[2]) * iz;
    if (x0 !== x0 || x1 !== x1) { x0 = -Infinity; x1 = Infinity; } if (y0 !== y0 || y1 !== y1) { y0 = -Infinity; y1 = Infinity; } if (z0 !== z0 || z1 !== z1) { z0 = -Infinity; z1 = Infinity; }   // along a face of the box
    const n = Math.max(Math.min(x0, x1), Math.min(y0, y1), Math.min(z0, z1), 0), m = Math.min(Math.max(x0, x1), Math.max(y0, y1), Math.max(z0, z1)); return m >= n * (1 - 1e-12) - 1e-9 ? n : Infinity; };
  const S = [0], D = [enter(0)];
  while (S.length) {
    const at = S.pop(), e = D.pop(); if (e > far || e === Infinity) continue;
    if (leaf(t, at)) { for (let q = t.a[at], z = q + t.b[at] - 0x80000000; q < z; q++) far = f(t.order[q], far); continue; }
    const p = t.a[at], r = t.b[at], ep = enter(p), er = enter(r); if (ep < er) { S.push(r, p); D.push(er, ep); } else { S.push(p, r); D.push(ep, er); }
  }
  return far;
}
export function nearestTo(t, p, f, far = Infinity) {
  if (!t.n) return far; const B = t.box, away = (at) => { const k = 6 * at, x = Math.max(B[k] - p[0], 0, p[0] - B[k + 3]), y = Math.max(B[k + 1] - p[1], 0, p[1] - B[k + 4]), z = Math.max(B[k + 2] - p[2], 0, p[2] - B[k + 5]); return Math.sqrt(x * x + y * y + z * z); }, S = [0], D = [away(0)];
  while (S.length) {
    const at = S.pop(), e = D.pop(); if (e >= far) continue;
    if (leaf(t, at)) { for (let q = t.a[at], z = q + t.b[at] - 0x80000000; q < z; q++) far = f(t.order[q], far); continue; }
    const l = t.a[at], r = t.b[at], el = away(l), er = away(r); if (el < er) { S.push(r, l); D.push(er, el); } else { S.push(l, r); D.push(el, er); }
  }
  return far;
}
export function triTree(pos, idx, t0, t1) {
  const n = t1 - t0, B = new Float64Array(6 * n);
  for (let t = 0; t < n; t++) for (let k = 0; k < 3; k++) { const a = pos[3 * idx[3 * (t + t0)] + k], b = pos[3 * idx[3 * (t + t0) + 1] + k], c = pos[3 * idx[3 * (t + t0) + 2] + k]; B[6 * t + k] = Math.min(a, b, c); B[6 * t + k + 3] = Math.max(a, b, c); }
  return boxTree(B, n);
}
/** How far along o + t·d (t > 0) the triangle a b c is met, and from which side (its sign): [t, s] or null. */
export function rayTri(o, d, P, a, b, c) {
  a *= 3; b *= 3; c *= 3; const x0 = P[a], y0 = P[a + 1], z0 = P[a + 2], ex = P[b] - x0, ey = P[b + 1] - y0, ez = P[b + 2] - z0, fx = P[c] - x0, fy = P[c + 1] - y0, fz = P[c + 2] - z0;
  const px = d[1] * fz - d[2] * fy, py = d[2] * fx - d[0] * fz, pz = d[0] * fy - d[1] * fx, k = ex * px + ey * py + ez * pz; if (Math.abs(k) < 1e-14 * (Math.hypot(ex, ey, ez) * Math.hypot(fx, fy, fz) || 1)) return null;
  const sx = o[0] - x0, sy = o[1] - y0, sz = o[2] - z0, u = (sx * px + sy * py + sz * pz) / k; if (u < 0 || u > 1) return null;
  const qx = sy * ez - sz * ey, qy = sz * ex - sx * ez, qz = sx * ey - sy * ex, v = (d[0] * qx + d[1] * qy + d[2] * qz) / k; if (v < 0 || u + v > 1) return null;
  const t = (fx * qx + fy * qy + fz * qz) / k; return t > 0 ? [t, k > 0 ? 1 : -1] : null;
}
