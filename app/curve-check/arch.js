/* SPDX-License-Identifier: Apache-2.0 */
/**
 * curve-check/arch.js — what the curve does to buckling, to sideways buckling of a beam and to twist, from AISC Design Guide 33 (2018). No DOM. N, mm, MPa, radians.
 * "In the plane" is the plane of the bend; "out of it" is across that plane. S = section.js sectionOf, o = the axis a member bends about when it moves out of the plane ('x' or 'y').
 *
 *   archOf(R, angle)                    → { H, Ls, Ld, rise } of an arc between its two feet; rise = H / Ls
 *   inPlane(arch, feet, r)              → { K } the length factor of a whole arch, 'pinned' | 'fixed'; or { why: 'rise' | 'snap' } when the guide's values do not hold      6.4.1
 *   outFactor(S, o, Ldb, th)            → { Co, Ko }                                                    between places that hold it out of the plane and against twist      6-6, 6-7
 *   ltbIn(S, Ldb, R, closing)           → Cb of an I bent in the plane of its web by a moment that closes (inner flange pressed) or opens the bend                         6-12a, 6-13
 *   ltbOut(th)                          → Cb of a beam curved in plan                                                                                                     7-24
 *   grows(P, Pe, alpha), growsFlange(M, Me, alpha) → the second-order factors; never over PAST: a load that near the elastic one fails by its own row                                           6-10, 7-37
 *   flangeMoments(line, holds, ho)      → what twist does to one flange, taken as a beam of its own that spans between the places held against twist                      7.5.2
 *        line = [{ s, T }] along the member; → fn(s) = the larger moment of two answers: ends of the member free to warp, and held against it
 */
import { elasticLtb } from './section.js';

const PI = Math.PI, PAST = 10;

export function archOf(R, th) {
  const H = R * (1 - Math.cos(th / 2)), Ls = 2 * R * Math.sin(th / 2);
  return { H, Ls, Ld: R * th, rise: Ls > 0 ? H / Ls : Infinity };
}

// DG33 Table 6-1: the least Ls / ri at H / Ls 0.10, 0.15, 0.20 for which a flat arch does not snap through
const SNAP = { pinned: [59, 36, 35], fixed: [150, 71, 68] };
export function inPlane({ rise, Ls }, feet, r) {
  if (!(rise >= 0.1 - 1e-9 && rise <= 0.5 + 1e-6)) return { why: 'rise' };
  if (rise <= 0.2) {
    const q = SNAP[feet], f = (rise - 0.1) / 0.05, i = Math.max(0, Math.min(1, Math.floor(f))), least = q[i] + (q[i + 1] - q[i]) * (f - i);
    if (Ls / r < least) return { why: 'snap', least };
  }
  return { K: feet === 'fixed' ? 0.40 : rise < 0.3 ? 0.55 : 0.60 };
}

export function outFactor(S, o, Ldb, th) {
  const Co = (S.G * S.J / S.E + S.Cw * (PI / Ldb) ** 2) / S[o].I, a = (th / PI) ** 2;
  return { Co, Ko: Math.sqrt(1 + a / Co) / (1 - a) };
}

export function ltbIn(S, Ldb, R, closing) {
  const Cy = S.E * S.y.I, Cz = S.G * S.J + PI * PI * S.E * S.Cw / Ldb ** 2, Mes = elasticLtb(S, Ldb), Ca = (Cy + Cz) / (2 * R * Mes), root = Math.sqrt(1 + Ca * Ca - Cy * Cz / (R * Mes) ** 2);
  return { Cb: root + (closing ? Ca : -Ca), Ca, Mes };
}
export const ltbOut = (th) => (th <= PI / 8 ? 1 : th >= PI ? 0 : (1 - (th / PI) ** 2) ** 2);

export const grows = (P, Pe, alpha) => (alpha * P >= Pe * (1 - 1 / PAST) ? PAST : 1 / (1 - alpha * P / Pe));
export const growsFlange = (M, Me, alpha) => (alpha * M >= Me * (1 - 0.85 / PAST) ? PAST : Math.max(1, 0.85 / (1 - alpha * M / Me)));

export function flangeMoments(line, holds, ho) {
  // F(s) = ∫T ds / ho and G = ∫F ds, exact for a twist that runs straight between the stations
  const N = line.length, F = [0], Q = [0];
  for (let i = 1; i < N; i++) {
    const h = line[i].s - line[i - 1].s, a = line[i - 1].T / ho, b = line[i].T / ho;
    F.push(F[i - 1] + h * (a + b) / 2); Q.push(Q[i - 1] + h * F[i - 1] + h * h * (2 * a + b) / 6);
  }
  const at = (s) => {
    let lo = 0, hi = N - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (line[m].s <= s) lo = m; else hi = m; }
    const h = Math.max(0, s - line[lo].s), w = line[hi].s - line[lo].s, a = line[lo].T / ho, k = w > 0 ? (line[hi].T / ho - a) / w : 0;
    return { F: F[lo] + a * h + k * h * h / 2, Q: Q[lo] + F[lo] * h + a * h * h / 2 + k * h ** 3 / 6 };
  };
  const n = holds.length, ends = holds.map(at), len = holds.slice(1).map((s, i) => s - holds[i]);
  /** m(s) = F(s) − F(a) + c·(s − a) + m(a) in a span: the slopes of the flange agree over every hold. */
  const solve = (fixed) => {
    const A = Array.from({ length: n }, () => new Array(n).fill(0)), b = new Array(n).fill(0);
    len.forEach((l, i) => {
      const a = ends[i], z = ends[i + 1], f = z.F - a.F, q = z.Q - a.Q - a.F * l;            // the area under F − F(a)
      // its bending as a simple span: m0 = F − F(a) − f·x/l;  the turn at each end is ∫m0·(1 − x/l) and ∫m0·x/l
      const xq = moment(at, holds[i], holds[i + 1], a.F), right = xq / l - f * l / 3, left = q - f * l / 2 - right;
      A[i][i] += l / 3; A[i][i + 1] += l / 6; b[i] -= left; A[i + 1][i + 1] += l / 3; A[i + 1][i] += l / 6; b[i + 1] -= right;
    });
    if (!fixed) for (const i of [0, n - 1]) { A[i].fill(0); A[i][i] = 1; b[i] = 0; }
    for (let i = 1; i < n; i++) { const k = A[i][i - 1] / A[i - 1][i - 1]; A[i][i] -= k * A[i - 1][i]; b[i] -= k * b[i - 1]; A[i][i - 1] = 0; }
    const m = new Array(n).fill(0); for (let i = n - 1; i >= 0; i--) m[i] = (b[i] - (i + 1 < n ? A[i][i + 1] * m[i + 1] : 0)) / A[i][i];
    return m;
  };
  const both = [solve(false), solve(true)];
  return (s) => {
    let i = 0; while (i < n - 2 && s > holds[i + 1]) i++;
    const x = (s - holds[i]) / len[i], m0 = at(s).F - ends[i].F - (ends[i + 1].F - ends[i].F) * x;
    return Math.max(...both.map((m) => Math.abs(m0 + m[i] * (1 - x) + m[i + 1] * x)));
  };
}

const G4 = [[-0.8611363115940526, 0.3478548451374538], [-0.3399810435848563, 0.6521451548625461], [0.3399810435848563, 0.6521451548625461], [0.8611363115940526, 0.3478548451374538]];
/** ∫ (F(s) − F(a))·(s − a) ds from a to z. */
function moment(at, a, z, Fa) {
  const n = 64, h = (z - a) / n / 2; let t = 0;
  for (let i = 0; i < n; i++) for (const [g, w] of G4) { const s = a + h * (2 * i + 1 + g); t += w * h * (at(s).F - Fa) * (s - a); }
  return t;
}
