/* SPDX-License-Identifier: Apache-2.0 */
/**
 * aisc/boltgroup.js — a force in the plane of any group of bolts. No DOM. N, mm.
 *
 *   elastic(points, F, M) → { v: [[vx, vy]], most, n }       every bolt's force: F shared alike, M about the middle by distance (Manual Eqs. 7-2 to 7-8)
 *   instant(points, F, M) → { v, most, C, center }            the instantaneous center of rotation: each bolt's force from its slip, R = Rult (1 − e^(−10Δ))^0.55, Δ 0.34 in. at the farthest
 *       C: how many bolts' worth the group carries (the Manual's); most: the force on the group over C. With M alone, `Cm` (mm), the Manual's C'
 * points [[x, y]]; F [Fx, Fy] at the group's middle and M (counterclockwise) about it. The answer is what the bolts give, along F and M.
 */
const mid = (P) => [P.reduce((s, p) => s + p[0], 0) / P.length, P.reduce((s, p) => s + p[1], 0) / P.length];

export function elastic(points, F, M = 0) {
  const n = points.length, c = mid(points), Ip = points.reduce((s, p) => s + (p[0] - c[0]) ** 2 + (p[1] - c[1]) ** 2, 0);
  if (!n || (Math.abs(M) > 1e-6 && !(Ip > 1e-9))) return null;   // one bolt holds no moment
  const v = points.map((p) => (Ip > 1e-9 ? [F[0] / n - M * (p[1] - c[1]) / Ip, F[1] / n + M * (p[0] - c[0]) / Ip] : [F[0] / n, F[1] / n]));
  return { v, most: Math.max(...v.map((q) => Math.hypot(...q))), n, Ip };
}

const DMAX = 0.34, part = (D) => (1 - Math.exp(-10 * D)) ** 0.55;
/** The bolts' forces when the group turns about o, as shares of Rult, in the sense of `sg`. The farthest has 0.98 of it, as in the Manual's Tables 7-6 to 7-13. */
function turned(P, o, sg) {
  const r = P.map((p) => Math.hypot(p[0] - o[0], p[1] - o[1])), far = Math.max(...r);
  let X = 0, Y = 0, Mo = 0; const v = P.map((p, i) => {
    if (r[i] < 1e-9) return [0, 0];
    const R = part(DMAX * r[i] / far), q = [-sg * (p[1] - o[1]) / r[i] * R, sg * (p[0] - o[0]) / r[i] * R];
    X += q[0]; Y += q[1]; Mo += p[0] * q[1] - p[1] * q[0]; return q;
  });
  return { v, X, Y, Mo };
}
export function instant(points, F, M = 0) {
  const n = points.length; if (!n) return null;
  const c = mid(points), P = points.map((p) => [p[0] - c[0], p[1] - c[1]]), Pf = Math.hypot(...F), size = Math.max(...P.map((p) => Math.hypot(...p)));
  if (!(size > 1e-9)) return Math.abs(M) > 1e-6 * Math.max(1, Pf) ? null : elastic(points, F, 0) && { ...elastic(points, F, 0), C: n };
  const sg = Math.sign(M) || 1;
  if (Pf < 1e-9 * Math.abs(M) / size || Pf === 0) {   // a moment alone: about the middle
    if (!M) return { v: P.map(() => [0, 0]), most: 0, C: n };
    const t = turned(P, [0, 0], sg), k = M / t.Mo;
    return { v: t.v.map((q) => [q[0] * k, q[1] * k]), most: Math.abs(k), Cm: Math.abs(t.Mo), center: c };
  }
  const e = M / Pf; if (Math.abs(e) < 1e-6 * size) return { ...elastic(points, F, 0), C: n };
  const u = [F[0] / Pf, F[1] / Pf];
  // the center o is where Σ of the bolts' forces has F's direction and line: two equations, solved by Newton's method from the elastic center
  const Ip = P.reduce((s, p) => s + p[0] ** 2 + p[1] ** 2, 0), d0 = Ip / (n * Math.abs(e));
  // turning sg about o moves the middle along F when o lies to the side: o = sg · d · (−uy, ux)
  let o = [-sg * d0 * u[1], sg * d0 * u[0]];
  const err = (q) => { const t = turned(P, q, sg), along = t.X * u[0] + t.Y * u[1], side = -t.X * u[1] + t.Y * u[0]; return { t, along, f: [side, (t.Mo - e * along) / size] }; };
  let best = err(o);
  for (let i = 0; i < 200 && Math.hypot(...best.f) > 1e-10 * n; i++) {
    const h = 1e-6 * (size + Math.hypot(...o)), a = err([o[0] + h, o[1]]).f, b = err([o[0], o[1] + h]).f;
    const J = [[(a[0] - best.f[0]) / h, (b[0] - best.f[0]) / h], [(a[1] - best.f[1]) / h, (b[1] - best.f[1]) / h]], D = J[0][0] * J[1][1] - J[0][1] * J[1][0];
    if (!(Math.abs(D) > 1e-30)) break;
    const step = [-(J[1][1] * best.f[0] - J[0][1] * best.f[1]) / D, -(-J[1][0] * best.f[0] + J[0][0] * best.f[1]) / D];
    let k = 1, next = null;
    for (; k > 1e-6; k /= 2) { const q = [o[0] + k * step[0], o[1] + k * step[1]], t = err(q); if (Math.hypot(...t.f) < Math.hypot(...best.f)) { next = [q, t]; break; } }
    if (!next) break;
    [o, best] = next;
  }
  if (Math.hypot(...best.f) > 1e-5 * n || !(best.along > 0)) return null;   // no answer: the caller says "not checked"
  const k = Pf / best.along;
  return { v: best.t.v.map((q) => [q[0] * k, q[1] * k]), most: k, C: best.along, center: [o[0] + c[0], o[1] + c[1]] };
}
/** The group's middle. */
export const middle = mid;
