/* SPDX-License-Identifier: Apache-2.0 */
/**
 * aisc/flange-forces.js — a concentrated force on a wide flange member: ANSI/AISC 360-22 J10. No DOM. N, mm, MPa.
 *
 *   localBending({ fyf, tf, b, bf, end }) J10-1 · webYielding({ fyw, tw, k, lb, d, end }) J10-2, J10-3 · webCrippling({ fyw, tw, tf, d, lb, end, Qf }) J10-4, J10-5
 *   webBuckling({ fyw, tw, h, end, d }) J10-8 · panelZone({ fy, dc, tw, db, bcf, tcf, Pr, Py, method, deforms }) J10-9 to J10-12 → S
 *   end: from the force to the member's end, mm (Infinity: far)
 */
import { S, E, YIELD, SHEAR, RUPTURE } from './strength.js';

export function localBending({ fyf, tf, b = Infinity, bf, end = Infinity }) {
  if (b < 0.15 * bf) return null;   // the force is on the web's middle: the flange does not bend
  return S('J10-1', 6.25 * fyf * tf * tf * (end < 10 * tf ? 0.5 : 1), ...YIELD, [['F_{yf}', fyf, 'MPa'], ['t_f', tf, 'mm']]);
}
export const webYielding = ({ fyw, tw, k, lb, d, end = Infinity }) => S(end > d ? 'J10-2' : 'J10-3', fyw * tw * ((end > d ? 5 : 2.5) * k + lb), ...SHEAR, [['F_{yw}', fyw, 'MPa'], ['t_w', tw, 'mm'], ['k', k, 'mm'], ['l_b', lb, 'mm']]);
export function webCrippling({ fyw, tw, tf, d, lb, end = Infinity, Qf = 1 }) {
  const root = Math.sqrt(E * fyw * tf / tw), r = (tw / tf) ** 1.5, inputs = [['F_{yw}', fyw, 'MPa'], ['t_w', tw, 'mm'], ['t_f', tf, 'mm'], ['d', d, 'mm'], ['l_b', lb, 'mm'], ['Q_f', Qf, '']];
  if (end >= d / 2) return S('J10-4', 0.8 * tw * tw * (1 + 3 * lb / d * r) * root * Qf, ...RUPTURE, inputs);
  return lb / d <= 0.2 ? S('J10-5a', 0.4 * tw * tw * (1 + 3 * lb / d * r) * root * Qf, ...RUPTURE, inputs) : S('J10-5b', 0.4 * tw * tw * (1 + (4 * lb / d - 0.2) * r) * root * Qf, ...RUPTURE, inputs);
}
export const webBuckling = ({ fyw, tw, h, d, end = Infinity }) => S('J10-8', 24 * tw ** 3 * Math.sqrt(E * fyw) / h * (end < d / 2 ? 0.5 : 1), ...YIELD, [['F_{yw}', fyw, 'MPa'], ['t_w', tw, 'mm'], ['h', h, 'mm']]);
export function panelZone({ fy, dc, tw, db, bcf, tcf, Pr = 0, Py, method, deforms = false }) {
  const a = (method === 'ASD' ? 1.6 : 1) * Math.abs(Pr) / Py, base = 0.6 * fy * dc * tw, k = 1 + 3 * bcf * tcf * tcf / (db * dc * tw), inputs = [['F_y', fy, 'MPa'], ['d_c', dc, 'mm'], ['t_w', tw, 'mm'], ['\\alpha P_r/P_y', a, '']];
  if (!deforms) return a <= 0.4 ? S('J10-9', base, ...YIELD, inputs) : S('J10-10', base * (1.4 - a), ...YIELD, inputs);
  return a <= 0.75 ? S('J10-11', base * k, ...YIELD, inputs) : S('J10-12', base * k * (1.9 - 1.2 * a), ...YIELD, inputs);
}
