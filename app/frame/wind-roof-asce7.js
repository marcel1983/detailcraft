/* SPDX-License-Identifier: Apache-2.0 */
/**
 * wind-roof-asce7.js — wind on a gable or monoslope roof by the ASCE 7 directional procedure for the main wind force resisting system
 * (chapter 27, Part 1). DOM-free. An aid until an engineer has reviewed it; not a code check. Nothing is assumed about the site: the speed is the user's.
 * The coefficients are those that independent public pages print (loads-sources.js: wind.roofCp, wind.roofFlat, wind.min8), for slopes to 30°; steeper is refused.
 * Lengths mm, speed m/s, pressure Pa; a pressure is positive toward the roof, negative away from it (uplift).
 *
 *   roofCp(theta, hL)   10° to 30°, wind normal to the ridge → { neg, pos, lee }: the two values of the windward slope, both to be looked at, and that of the leeward one
 *   roofZones(hL)       under 10°, and wind along the ridge at any slope → [{ from, to, neg, pos }]: distances from the windward edge, in mean roof heights
 *   roofWind({ V, exposure, h, L, theta, along, Kzt, Kd, Ke, enclosure, edition }) → { qh, hL, cases: [{ gcpi, cp: 'neg' | 'pos', windward, leeward } | { gcpi, cp, zones: [{ from, to, p }] }] } or { error }
 *       h: mean roof height; L: the building's size along the wind; along: the wind runs along the ridge. from, to in mm (to: null = to the end)
 *   MIN_ROOF: the least wind load on the roof's vertical projection, 8 psf, with 16 psf on the walls at the same time
 * The −1.3 near the edge of a low, tall building may be reduced with area: it is not, which is on the safe side.
 */
import { velocityPressure, ENCLOSURES, EXPOSURES, EDITIONS, G_RIGID, KD_BUILDING, PSF } from './wind-asce7.js';

export const STEEPEST = 30, FLAT = 10, MIN_ROOF = 8 * PSF;
const HL = [0.25, 0.5, 1], ANGLES = [10, 15, 20, 25, 30], LEE_ANGLES = [10, 15, 20];
const NEG = [[-0.7, -0.5, -0.3, -0.2, -0.2], [-0.9, -0.7, -0.4, -0.3, -0.2], [-1.3, -1.0, -0.7, -0.5, -0.3]];
const POS = [[-0.18, 0, 0.2, 0.3, 0.3], [-0.18, -0.18, 0, 0.2, 0.2], [-0.18, -0.18, -0.18, 0, 0.2]];
const LEE = [[-0.3, -0.5, -0.6], [-0.5, -0.5, -0.6], [-0.7, -0.6, -0.6]];
const ZONES = [[0, 0.5, -0.9, -1.3], [0.5, 1, -0.9, -0.7], [1, 2, -0.5, -0.7], [2, null, -0.3, -0.7]];   // from, to (in h), Cp at h/L ≤ 0.5 and ≥ 1

function line(x, X, Y) {
  if (x <= X[0]) return Y[0];
  for (let i = 1; i < X.length; i++) if (x <= X[i]) return Y[i - 1] + (Y[i] - Y[i - 1]) * (x - X[i - 1]) / (X[i] - X[i - 1]);
  return Y[Y.length - 1];
}
const inTable = (T, X, theta, hL) => line(hL, HL, T.map((row) => line(theta, X, row)));

export function roofCp(theta, hL) {
  if (!(theta >= FLAT && theta <= STEEPEST) || !(hL > 0)) return null;
  return { neg: inTable(NEG, ANGLES, theta, hL), pos: inTable(POS, ANGLES, theta, hL), lee: inTable(LEE, LEE_ANGLES, theta, hL) };
}
export const roofZones = (hL) => ZONES.map(([from, to, a, b]) => ({ from, to, neg: line(hL, [0.5, 1], [a, b]), pos: -0.18 }));

export function roofWind({ V, exposure = 'C', h, L, theta = 0, along = false, Kzt = 1, Kd = KD_BUILDING, Ke = 1, enclosure = 'enclosed', edition = '7-16' }) {
  if (!(V > 0)) return { error: 'no-speed' };
  if (!(h > 0) || !(L > 0) || !(theta >= 0)) return { error: 'size' };
  if (!EXPOSURES[exposure] || !Object.hasOwn(ENCLOSURES, enclosure) || !EDITIONS.includes(edition)) return { error: 'choice' };
  if (enclosure === 'open') return { error: 'open' };                         // a roof without walls has coefficients of its own (27.3.2): not here
  if (theta > STEEPEST) return { error: 'steep' };
  const qh = velocityPressure({ V, exposure, z: h, Kzt, Kd, Ke, edition }), hL = h / L, gc = ENCLOSURES[enclosure], cases = [];
  const p = (cp, s) => qh * (G_RIGID * cp - s * gc), slopes = !along && theta >= FLAT ? roofCp(theta, hL) : null, zones = slopes ? null : roofZones(hL);
  for (const s of [1, -1]) for (const cp of ['neg', 'pos']) cases.push(slopes ? { gcpi: s * gc, cp, windward: p(slopes[cp], s), leeward: p(slopes.lee, s) }
    : { gcpi: s * gc, cp, zones: zones.map((z) => ({ from: z.from * h, to: z.to === null ? null : z.to * h, p: p(z[cp], s) })) });
  return { qh, hL, cases };
}
