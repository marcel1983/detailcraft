/* SPDX-License-Identifier: Apache-2.0 */
/**
 * aisc/hss.js — the wall of a tube a plate is welded to, and the slotted end of a tube on a plate: ANSI/AISC 360-22 Chapter K, J3.11, D3, and the AISC Manual, Parts 9 and 10.
 * No DOM. N, mm, MPa. t is the design wall (B4.2: 0.93 of the nominal where the standard asks for it; designWall says so).
 *
 *   designWall(grade, prof) → { t, factor }
 *   shearTab({ B, t, fy, fu, lp }) → { S: the moment R·e the wall holds (Manual Eq. 10-10) | null, slender, limit }         a single plate on a rectangular tube's face
 *   transverse({ round, D, B, t, fy, Bp, tp, fyp, Qf, lend }) → S          a plate across the tube, pulling square to it (K2-1a; K1-1 the plate's own effective width)
 *   longitudinal({ round, D, B, H, t, fy, lb, tp, Qf, lend }) → S           a plate along the tube (K2-2a; on a flat wall the yield lines of Manual Eq. 9-44)
 *   chordQf({ fc, A, S: Sx, Pr, Mr, plate }) → { Qf, U }                         K1-3, K1-6
 *   slotLag({ round, D, t, B, H, l, tp }) → { U, xbar }                     Table D3.1 cases 5 and 6
 */
import { S, E, YIELD, SHEAR, RUPTURE } from './strength.js';

/** Tubes to A1085 and A1065 have the wall they are named by; the rest are made thinner (B4.2). The tables of the AISC Manual give the thinner wall already, and the area with it. */
export const designWall = (grade, { t, source = '' }) => { const full = source === 'aisc' || /A\s?1085|A\s?1065/i.test(grade || ''); return { t: full ? t : 0.93 * t, factor: full ? 1 : 0.93 }; };

export function shearTab({ B, t, fy, fu, lp }) {
  const flat = (B - 3 * t) / t, limit = 1.4 * Math.sqrt(E / fy), M = fu * t * lp * lp / 5;
  return { slender: flat, limit, ok: flat <= limit, S: S('M 10-10', M, ...RUPTURE, [['F_u', fu, 'MPa'], ['t', t, 'mm'], ['l_p', lp, 'mm']]) };
}
export function chordQf({ fc, A, Sx, Pr = 0, Mr = 0, tension = false }) { const U = tension ? 0 : Math.min(1, Math.abs(Pr / (fc * A) + (Mr ? Mr / (fc * Sx) : 0))); return { U, Qf: Math.max(0, 1 - 0.3 * U * (1 + U)) }; }
/** Outside the limits of Table K2.1A or K2.2A the equations say nothing. */
export function roundLimits({ D, t, fy, fu }) { return D / t > 50 ? 'k-dt' : fy > 52 * 6.8948 + 0.5 || fy / fu > 0.8 + 1e-6 ? 'k-steel' : null; }
const near = (Rn, lend, need) => (lend !== undefined && lend < need ? 0.5 * Rn : Rn);

export function transverse({ D, t, fy, Bp, Qf = 1, lend }) {
  const beta = Bp / D; if (beta <= 0.2 || beta > 1) return null;
  const Rn = near(fy * t * t * 5.5 / (1 - 0.81 * beta) * Qf, lend, D * (1.25 - beta / 2));
  return S('K2-1a', Rn, ...YIELD, [['D', D, 'mm'], ['t', t, 'mm'], ['F_y', fy, 'MPa'], ['B_b', Bp, 'mm'], ['Q_f', Qf, '']]);
}
export function effectivePlate({ B, t, fy, Bp, tp, fyp }) { const Be = Math.min(Bp, 10 / (B / t) * (fy * t) / (fyp * tp) * Bp); return { Be, s: S('K1-1', fyp * tp * Be, ...YIELD, [['B', B, 'mm'], ['t', t, 'mm'], ['F_y', fy, 'MPa'], ['B_b', Bp, 'mm'], ['t_b', tp, 'mm'], ['F_{yb}', fyp, 'MPa'], ['B_e', Be, 'mm']]) }; }
export function longitudinalRound({ D, t, fy, lb, tp, Qf = 1, lend }) {
  const Rn = near(5.5 * fy * t * t * (1 + 0.25 * lb / D) * Qf, lend, D * (1.25 - tp / D / 2));
  return S('K2-2a', Rn, ...YIELD, [['D', D, 'mm'], ['t', t, 'mm'], ['F_y', fy, 'MPa'], ['l_b', lb, 'mm'], ['Q_f', Qf, '']]);
}
/** A plate along the middle of a flat wall, pulled or pushed square to it: yield lines, the wall fixed at its corners. */
export function longitudinalFlat({ B, t, fy, lb, tp, Qf = 1, lend }) {
  const w = B - 3 * t, a = (w - tp) / 2, T = B; if (!(a > 0)) return null;
  const Rn = near(t * t * fy / 2 * (2 * a * (4 * Math.sqrt(T * a * a / (2 * a)) + lb) / (a * a)) * Qf, lend, 2 * Math.sqrt(T * a * a / (2 * a)));
  return S('M 9-44', Rn, ...SHEAR, [['T', T, 'mm'], ['t', t, 'mm'], ['F_y', fy, 'MPa'], ['a=b', a, 'mm'], ['l', lb, 'mm'], ['Q_f', Qf, '']]);
}

export function slotLag({ round, D, t, B, H, l, tp }) {
  if (round) { const R = D / 2 - t / 2, th = Math.PI / 2 - Math.asin(Math.min(1, tp / 2 / R)), xbar = R * Math.sin(th) / th - tp / 2; return { xbar, U: (1 + (xbar / l) ** 3.2) ** -10 }; }
  const xbar = B / 2 - (2 * (B / 2) ** 2 + tp * H - 2 * t * t) / (2 * H + 4 * (B / 2) - 4 * t);
  return { xbar, U: Math.max(0, 1 - xbar / l) };
}
/** The shear a wall takes along a weld on it, both sides of one fillet line pair: yielding and rupture of the wall (J4.2), length l, n lines. */
export const wallShear = ({ t, l, n, fy, fu }) => [S('J4-3', 0.6 * fy * t * l * n, ...SHEAR, [['F_y', fy, 'MPa'], ['t', t, 'mm'], ['l', l, 'mm'], ['n', n, '']]), S('J4-4', 0.6 * fu * t * l * n, ...RUPTURE, [['F_u', fu, 'MPa'], ['t', t, 'mm'], ['l', l, 'mm'], ['n', n, '']])];
