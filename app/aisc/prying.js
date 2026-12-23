/* SPDX-License-Identifier: Apache-2.0 */
/**
 * aisc/prying.js — a plate, an angle's leg or a flange that bends between the web that pulls it and its bolts (AISC Manual, Part 9, Eqs. 9-23 to 9-42). No DOM. N, mm.
 *
 *   prying({ B, t, fu, b, a, p, d, dh, method }) → { T, Q, t0, delta, alpha, … } | { why }
 *       B: the bolt's available tension with its shear counted, N; b: from the bolt to the face of the pulling part; a: to the edge; p: the length of plate per bolt; dh: the hole
 *       along p; T: the available tension per bolt with the prying counted; t0: the thickness that leaves no prying at B
 *   tributary(s, b, ends) → p per bolt: no more than 1.75 b to each side, half the spacing, the end
 */
export function prying({ B, t, fu, b, a, p, d, dh, method }) {
  const f = method === 'ASD' ? 1 / 1.67 : 0.9;
  if (!(b > d / 2) || !(a > 0) || !(p > dh) || !(t > 0)) return { why: 'prying-shape' };
  const ae = Math.min(a, 1.25 * b), a1 = ae + d / 2, b1 = b - d / 2, rho = b1 / a1, delta = 1 - dh / p, tc = Math.sqrt(4 * B * b1 / (f * p * fu));
  const alpha = ((tc / t) ** 2 - 1) / (delta * (1 + rho)), Q = alpha < 0 ? 1 : alpha <= 1 ? (t / tc) ** 2 * (1 + delta * alpha) : (t / tc) ** 2 * (1 + delta);
  return { T: B * Math.min(1, Q), Q: Math.min(1, Q), t0: tc, delta, alpha, rho, inputs: [['B_c', B, 'N'], ["b'", b1, 'mm'], ["a'", a1, 'mm'], ['p', p, 'mm'], ['t', t, 'mm'], ['F_u', fu, 'MPa'], ['t_c', tc, 'mm'], ['\\delta', delta, ''], ["\\alpha'", alpha, ''], ['Q', Math.min(1, Q), '']] };
}
/** The length of plate a bolt bends, mm: before and after it, each no more than 1.75 b. before, after: half the spacing to the next bolt, or the distance to the end. */
export const tributary = (before, after, b) => Math.min(before, 1.75 * b) + Math.min(after, 1.75 * b);
