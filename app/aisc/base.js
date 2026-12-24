/* SPDX-License-Identifier: Apache-2.0 */
/**
 * aisc/base.js — a column's base plate on concrete: ANSI/AISC 360-22 J8 and AISC Design Guide 1, 3rd ed. No DOM. N, mm, MPa, N·mm.
 *
 *   bearing({ N, B, fc, A2 }) → S                   J8-1, J8-2: the concrete under the whole plate
 *   lever({ N, B, d, bf, hss }) → { m, n, nn }       the plate's overhangs; nn: between the flanges, of an I section
 *   basePlate({ P, M, N, B, d, bf, tf, hss, f, fc, A2, method }) → { ok, small, Y, T, fp, e, ecrit, m, n, l, mpl, q, why }
 *       P, M: what the method's combinations ask for (P > 0 pushes down); f: from the plate's middle to the anchors in tension
 *       T: the anchors' tension together; mpl: the plate's moment, N·mm per mm; why: 'base-size' the plate cannot carry it at all
 *   plateStrip({ t, fy }) → S per mm of width (DG1): φ Fy t²/4
 *   thicknessFor({ mpl, fy, method })
 */
import { S, YIELD } from './strength.js';

export function bearing({ N, B, fc, A2 }) {
  const A1 = N * B, k = Math.min(2, Math.sqrt(Math.max(1, (A2 || A1) / A1)));
  return S(k > 1 ? 'J8-2' : 'J8-1', 0.85 * fc * k * A1, 0.65, 2.31, [["f'_c", fc, 'MPa'], ['A_1', A1, 'mm2'], ['A_2', Math.max(A2 || A1, A1), 'mm2'], ['\\sqrt{A_2/A_1}', k, '']]);
}
export function lever({ N, B, d, bf, hss }) { const m = (N - 0.95 * d) / 2, n = (B - (hss === 'round' ? 0.8 : hss ? 0.95 : 0.8) * bf) / 2; return { m: hss === 'round' ? (N - 0.8 * d) / 2 : m, n, nn: hss ? 0 : Math.sqrt(d * bf) / 4 }; }
export const plateStrip = ({ t, fy }) => S('DG1 4-14', fy * t * t / 4, ...YIELD, [['F_y', fy, 'MPa'], ['t_p', t, 'mm']]);
export const thicknessFor = ({ mpl, fy, method }) => Math.sqrt(4 * mpl / ((method === 'ASD' ? 1 / 1.67 : 0.9) * fy));

export function basePlate({ P, M, N, B, d, bf, tf = 0, hss, f, fc, A2, method }) {
  const s = bearing({ N, B, fc, A2 }), avail = method === 'ASD' ? s.Rn / s.omega : s.phi * s.Rn, fmax = avail / (N * B), q = fmax * B, { m, n, nn } = lever({ N, B, d, bf, hss }), out = { bearing: s, fmax, q, m, n, nn, T: 0 };
  const strip = (l, fp, Y) => (l <= 0 ? 0 : Y >= l ? fp * l * l / 2 : fp * Y * (l - Y / 2)), side = (fp) => fp * Math.max(0, n) ** 2 / 2, x = f - d / 2 + tf / 2;   // beside the column the pressed strip bends over all of n, however short Y is
  M = Math.abs(M || 0);
  const e = P > 0 ? M / P : 0, ecrit = P > 0 ? N / 2 - P / (2 * q) : 0;
  if (P <= 0) {   // pulled up: every anchor, with the moment's share more on one side; the concrete takes no part while they stay in tension
    const T = -P; if (M > 1e-6 && M > T * f) return large({ e: Infinity, up: T });
    const one = T / 2 + (f > 0 ? M / (2 * f) : 0), l = Math.max(0, x);
    return { ...out, up: true, small: false, Y: 0, T: one, e: T ? M / T : 0, fp: 0, l, mpl: one * l / B, x };
  }
  if (M < 1e-6) {   // the load alone: spread over the plate, with λ of an I section
    const X = hss ? 1 : Math.min(1, 4 * d * bf / (d + bf) ** 2 * P / avail), lam = hss ? 0 : Math.min(1, X >= 1 ? 1 : 2 * Math.sqrt(X) / (1 + Math.sqrt(1 - X))), l = Math.max(m, n, lam * nn), fp = P / (N * B);
    return { ...out, small: true, Y: N, e: 0, ecrit, fp, l, mpl: fp * l * l / 2, lambda: lam };
  }
  if (e <= ecrit + 1e-9) {   // a small moment: the concrete alone
    const Y = N - 2 * e, fp = P / (B * Y), a = strip(m, fp, Y), b = side(fp);
    return { ...out, small: true, Y, e, ecrit, fp, l: a >= b ? m : n, mpl: Math.max(a, b) };
  }
  return large({ e, up: null });
  function large({ e, up }) {
    if (!(f > 0)) return { ...out, e, ecrit, why: 'base-no-anchors' };
    // about the anchors: P (e + f) = q Y (f + N/2 − Y/2)
    const need = up !== null ? M - up * f : P * (e + f), g = f + N / 2, disc = g * g - 2 * need / q;
    if (disc < 0) return { ...out, e, ecrit, why: 'base-size' };
    const Y = g - Math.sqrt(disc), T = q * Y - (up !== null ? -up : P), l = Math.max(0, x), comp = Math.max(strip(m, fmax, Y), side(fmax)), ten = T * l / B;
    return { ...out, small: false, Y, T, e, ecrit, fp: fmax, l: ten > comp ? l : Math.max(m, n), mpl: Math.max(comp, ten), x, tension: ten, compression: comp };
  }
}
