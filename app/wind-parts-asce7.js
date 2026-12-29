/* SPDX-License-Identifier: Apache-2.0 */
/**
 * wind-parts-asce7.js — wind on one purlin or girt of an enclosed or partially enclosed building no higher than 18.3 m (60 ft): components and cladding, ASCE/SEI 7-16 chapter 30, Part 1.
 * No DOM. An aid until an engineer has reviewed it. mm, m/s, Pa; a pressure is positive toward the surface.
 * The coefficients are those of Figures 30.3-1 and 30.3-2A to D in the form of equations that the standard's own commentary gives (Tables C30.3-1 to C30.3-5), without an overhang.
 *
 *   gcp(table, zone, A) → the coefficient for an effective area A (mm²)      table: 'wall' 'g7' 'g20' 'g27' 'g45', zone 'pos' or one of the table's
 *   windOnParts({ V, exposure, Kzt, enclosure, eave, mean, theta, wide, long, mono }) → { qh, a, h, table, roofZone(e, r, g), roof(zone, A), wall(zone, A), cuts, wallCuts } or { error }
 *       e, r, g: how far a place is from the nearest eave, ridge and gable end, in plan · roof, wall → { in, out }: the greatest pressure and the greatest suction, inside pressure counted
 *       cuts: the distances from a gable end where a zone changes
 */
import { velocityPressure, ENCLOSURES, EXPOSURES, PSF } from './frame/wind-asce7.js';

export const HIGHEST = 18288, LEAST = 16 * PSF;                    // 30.2.2
const SQFT = 92903.04, FOOT = 304.8;
// [area from, area to, coefficient at the first, at the second], straight over the logarithm of the area
const T = {
  wall: { pos: [10, 500, 1, 0.7], 4: [10, 500, -1.1, -0.8], 5: [10, 500, -1.4, -0.8] },
  g7: { pos: [10, 100, 0.3, 0.2], '1i': [100, 1000, -0.9, -0.4], 1: [10, 500, -1.7, -1], 2: [10, 500, -2.3, -1.4], 3: [10, 500, -3.2, -1.4] },
  g20: { pos: [2, 100, 0.7, 0.3], 1: [20, 100, -2, -0.5], '2e': [20, 100, -2, -0.5], '2n': [10, 250, -3, -1], '2r': [10, 250, -3, -1], '3e': [10, 250, -3, -1], '3r': [10, 100, -3.6, -1.8] },
  g27: { pos: [2, 100, 0.7, 0.3], 1: [20, 300, -1.5, -0.8], '2e': [20, 300, -1.5, -0.8], '2n': [10, 150, -2.5, -1.2], '2r': [10, 150, -2.5, -1.2], '3r': [10, 150, -2.5, -1.2], '3e': [4, 50, -3.6, -1.8] },
  g45: { pos: [10, 100, 0.9, 0.5], 1: [10, 100, -1.8, -0.8], '2e': [10, 100, -1.8, -0.8], '2r': [10, 100, -1.8, -0.8], '2n': [10, 200, -2, -1], '3r': [10, 200, -2, -1], '3e': [2, 300, -3.2, -1] },
};
export function gcp(table, zone, A) {
  const [a, b, x, y] = T[table][zone], s = A / SQFT; return s <= a ? x : s >= b ? y : x + (y - x) * Math.log10(s / a) / Math.log10(b / a);
}
export function windOnParts({ V, exposure = 'C', Kzt = 1, enclosure = 'enclosed', eave, mean, theta, wide, long, mono = false }) {
  if (!(V > 0) || !EXPOSURES[exposure] || !(ENCLOSURES[enclosure] > 0)) return { error: 'choice' };
  const h = theta <= 10 ? eave : mean; if (!(h > 0) || h > HIGHEST) return { error: 'high' };
  if (mono && theta > 3) return { error: 'mono' };                 // figures of its own (30.3-5)
  if (theta > 45) return { error: 'steep' };
  const qh = velocityPressure({ V, exposure, z: h, Kzt }), gi = ENCLOSURES[enclosure], least = Math.min(wide, long), a = Math.max(Math.min(0.1 * least, 0.4 * h), 0.04 * least, 3 * FOOT);
  const table = theta <= 7 ? 'g7' : theta <= 20 ? 'g20' : theta <= 27 ? 'g27' : 'g45', cut = theta <= 10 ? 0.9 : 1;
  const both = (pos, neg) => ({ in: Math.max(LEAST, qh * (pos + gi)), out: Math.min(-LEAST, qh * (neg - gi)) });
  const roofZone = table === 'g7' ? (e, _, g) => (Math.min(e, g) < 0.2 * h && Math.max(e, g) < 0.6 * h ? '3' : Math.min(e, g) < 0.6 * h ? '2' : Math.min(e, g) < 1.2 * h ? '1' : '1i')
    : (e, r, g) => (g < a ? (e < a ? '3e' : r < a ? '3r' : '2n') : e < a ? '2e' : r < a ? '2r' : '1');
  return { qh, a, h, table, roofZone, cuts: table === 'g7' ? [0.2 * h, 0.6 * h, 1.2 * h] : [a], wallCuts: [a],
    roof: (z, A) => both(gcp(table, 'pos', A), gcp(table, z, A)), wall: (z, A) => both(cut * gcp('wall', 'pos', A), cut * gcp('wall', z, A)) };
}
