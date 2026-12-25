/* SPDX-License-Identifier: Apache-2.0 */
/**
 * shell-near.js — how far a point is from the steel of a formed plate, without looking at each of its faces. No DOM. Millimeters.
 *   meshGap(mesh, w, near) → the distance from point w to the solid of shell-mesh.js worldMesh: 0 inside or on it; farther than `near`: Infinity
 *   farFrom(box, mesh, d)  → is a box [x0, x1, y0, y1, z0, z1] more than d from all of it? (never yes when it is not so sure)
 *   boxOf(points)          → that box
 *
 * The faces of a mesh follow each other along the plate, so a run of them lies close together: a box round every run, and a box round every two of those, let a whole run be
 * passed over at once. The faces that are left are looked at in the order they have, each with the same sums, so the answer is the same to the last figure as when all are.
 */
const RUN = 4, TREES = new WeakMap();   // faces in the smallest box; kept with the mesh, which nothing changes

export function boxOf(pts) {
  const b = [Infinity, -Infinity, Infinity, -Infinity, Infinity, -Infinity];
  for (const p of pts) for (let k = 0; k < 3; k++) { if (p[k] < b[2 * k]) b[2 * k] = p[k]; if (p[k] > b[2 * k + 1]) b[2 * k + 1] = p[k]; }
  return b;
}
/** The boxes one after the other: a box, then those inside it; next: the one to go to when it is passed over; from, to: its faces, of the smallest ones only (else to is 0). */
function treeOf(mesh) {
  let T = TREES.get(mesh); if (T) return T;
  const { P, faces } = mesh, own = faces.map((f) => boxOf(f.v.map((i) => P[i]))), box = [], next = [], from = [], to = [];
  const put = (a, b) => {
    const i = next.length; box.push(...boxOf(own.slice(a, b).flatMap((q) => [[q[0], q[2], q[4]], [q[1], q[3], q[5]]]))); next.push(0); from.push(a); to.push(b - a <= RUN ? b : 0);
    if (b - a > RUN) { const m = (a + b) >> 1; put(a, m); put(m, b); }
    next[i] = next.length;
  };
  if (faces.length) put(0, faces.length);
  T = { own: Float64Array.from(own.flat()), box: Float64Array.from(box), next, from, to }; TREES.set(mesh, T); return T;
}
/** The square of the distance from a point to box number i of a list. */
function off2(B, i, x, y, z) {
  const k = 6 * i, dx = Math.max(B[k] - x, x - B[k + 1], 0), dy = Math.max(B[k + 2] - y, y - B[k + 3], 0), dz = Math.max(B[k + 4] - z, z - B[k + 5], 0);
  return dx * dx + dy * dy + dz * dz;
}
export function meshGap(mesh, w, near = Infinity) {
  const { own, box, next, from, to } = treeOf(mesh), { P, faces } = mesh, x = w[0], y = w[1], z = w[2]; let best = Infinity, inside = 0;
  for (let i = 0; i < next.length;) {
    let lim = Math.min(best, near) + 1e-9;
    if (off2(box, i, x, y, z) > lim * lim) { i = next[i]; continue; }
    for (let j = from[i]; j < to[i]; j++) {
      lim = Math.min(best, near) + 1e-9; if (off2(own, j, x, y, z) > lim * lim) continue;
      const { v, n } = faces[j], a = P[v[0]], h = (x - a[0]) * n[0] + (y - a[1]) * n[1] + (z - a[2]) * n[2], qx = x - n[0] * h, qy = y - n[1] * h, qz = z - n[2] * h; let isIn = true, e = Infinity;   // q: straight under the point, in the plane of the face
      for (let k0 = 0; k0 < v.length; k0++) {
        const p = P[v[k0]], r = P[v[(k0 + 1) % v.length]], d0 = r[0] - p[0], d1 = r[1] - p[1], d2 = r[2] - p[2], s0 = qx - p[0], s1 = qy - p[1], s2 = qz - p[2];
        if ((d1 * s2 - d2 * s1) * n[0] + (d2 * s0 - d0 * s2) * n[1] + (d0 * s1 - d1 * s0) * n[2] < 0) isIn = false;
        const k = Math.max(0, Math.min(1, ((x - p[0]) * d0 + (y - p[1]) * d1 + (z - p[2]) * d2) / (d0 * d0 + d1 * d1 + d2 * d2 || 1)));
        e = Math.min(e, Math.hypot(x - (p[0] + d0 * k), y - (p[1] + d1 * k), z - (p[2] + d2 * k)));
      }
      const g = isIn ? Math.abs(h) : e; if (g < best - 1e-9) { best = g; inside = isIn ? h : 1; }
    }
    i++;
  }
  return inside <= 0 ? (best === Infinity ? Infinity : 0) : best;
}
export function farFrom(b, mesh, d) {
  const { box } = treeOf(mesh); if (!box.length) return false;
  return [0, 2, 4].some((k) => box[k] - b[k + 1] > d || b[k] - box[k + 1] > d);
}
