/* SPDX-License-Identifier: Apache-2.0 */
/**
 * tank/stability.js — what keeps a tank from lifting and sliding, apart from what pushes it, so that the wind (wind.js) and the earthquake (quake.js) use the same: its weights, the liquid that holds the shell down, and the
 * anchors with the pull on each. No DOM. Millimeters in; newtons and newton metres out.
 *
 *   weights(D, courses [{ h, t, CA }], { bottom, ring, plate, frame, stiff }) → { shell, shellBare, floor, floorBare, plate, frame, stiff } in N        Bare: less the corrosion allowance; stiff [{ a, b, t, CA }]: the angle at
 *       the top and the rings, by their rectangles and less corrosion; plate, frame: the roof plates (with what is fixed to them)
 *       and the framing that the shell carries, given in kg; bottom { t, CA, R }, ring { t, CA, Ri, Ro }, or null
 *   holdDown(K, { sys, D, H, G, tb, CA, Fy, ref }) → { w (N/m), M (N m), flat, root (both in the unit of `sys`), by 'flat' | 'root', wide (mm), G }      K: WIND[code].hold. API 650, 13th ed. 5.11.2.3
 *       A liquid lighter than 0.7 holds less: the figures printed have the 0.7 in them, so the first goes with G and the second with its square root (201.1 and 99, those of a full tank in Annex E, by 0.35 and its root, give them)
 *   seatOf(K, { i (0 metric, 1 US), d, H, G, t, Fy }) → { w (in N/m or lbf/ft), by, wide (mm: how far in the plate has to reach, within the strip that counts), raw (mm: by its equation alone), far: is that more than the strip }      the same for an earthquake, in the unit of its formulas: K: QUAKE[code]; t: less corrosion; G: with the vertical shaking in it when the standard says so
 *   anchorsOf({ least, spacing }, { U, Do, n }) → { n, need (the fewest: by the distance between them and by the standard), apart (mm), U, each (N), few }      n: how many were typed, or null
 */
import { IN, FT } from './values.js';

export const G0 = 9.80665, STEEL = 7850, LBF = 4.4482216152605;
const kg = (D, h, t) => Math.PI * D * h * Math.max(0, t) * 1e-9 * STEEL, disc = (R, t, Ri = 0) => Math.PI * (R * R - Ri * Ri) * Math.max(0, t) * 1e-9 * STEEL;

export function weights(D, courses, { bottom = null, ring = null, plate = 0, frame = 0, stiff = [] } = {}) {
  const sum = (f) => courses.reduce((a, c) => a + kg(D, c.h, f(c)), 0) * G0, floor = (f) => ((bottom ? disc(bottom.R, f(bottom)) : 0) + (ring ? disc(ring.Ro, f(ring), ring.Ri) : 0)) * G0, bare = (q) => q.t - q.CA;
  return { shell: sum((c) => c.t), shellBare: sum(bare), floor: floor((q) => q.t), floorBare: floor(bare), plate: plate * G0, frame: frame * G0, stiff: stiff.reduce((s, q) => s + Math.PI * D * (q.a + q.b - q.t) * Math.max(0, q.t - q.CA) * 1e-9 * STEEL, 0) * G0 };
}
export function holdDown(K, { sys, D, H, G, tb, CA, Fy }) {
  const i = sys === 'us' ? 1 : 0, L = i ? FT : 1000, T = i ? IN : 1, d = D / L, h = H / L, g = Math.min(G, K.G) / K.G, t = Math.max(0, tb - CA) / T, flat = K.flat[i] * h * d * g, root = K.root[i] * t * Math.sqrt(Fy * h * g), w = Math.min(flat, root), N = w * (i ? LBF / 0.3048 : 1);
  return { w: N, M: N * Math.PI * (D / 1000) ** 2 / 2, flat, root, by: root < flat ? 'root' : 'flat', wide: Math.min(Math.max(i ? K.least[1] * IN : K.least[0], K.wide[i] * t * Math.sqrt(Fy / h) * L), K.part * D), G: Math.min(G, K.G) };
}
export function seatOf(K, { i, d, H, G, t, Fy }) {
  const flat = K.hold.flat[i] * H * d * G, root = K.hold.root[i] * t * Math.sqrt(Fy * H * G), L = i ? FT : 1000, raw = K.wide.k[i] * t * Math.sqrt(Fy / (H * G)) * L; return { w: Math.min(flat, root), by: root < flat ? 'root' : 'flat', wide: Math.min(Math.max(i ? K.wide.least[1] * IN : K.wide.least[0], raw), K.wide.part * d * L), raw, far: raw > K.wide.part * d * L + 0.05 };
}
export function anchorsOf({ least, spacing }, { U, Do, n = null }) {
  const need = Math.max(least, Math.ceil(Math.PI * Do / spacing - 1e-9)), k = n ?? need; return { n: k, need, apart: Math.PI * Do / k, U: Math.max(0, U), each: Math.max(0, U) / k, few: k < need };
}
