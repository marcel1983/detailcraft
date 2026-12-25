/* SPDX-License-Identifier: Apache-2.0 */
/**
 * tank/sizes.js — ten standard sizes to start a tank from: API Spec 12D, 10th edition (November 1994), table 1 (p. 2, PDF 8) and 3.7, 3.10, 3.12 (p. 4, PDF 10). They are only a start: closed tanks for
 * oil production, with a cleanout door and a small pressure inside, and nothing of that is checked here. The diameter printed is the outside one. No DOM.
 *
 *   SIZES → [{ id, bbl, dia, height, courses, press (kPa), vac (kPa) }]      lengths in mm; bbl: working capacity
 *   startFrom(id) → the fields of a calculation it fills in (not the steel, the liquid nor the loads), or null
 */
import { IN, FT, PSI } from './values.js';

export const SIZE_REF = Object.freeze({ doc: 'API 12D', edition: '10', clause: 'T:1', page: '2', pdf: 8 });
export const BBL = 0.158987294928;   // m³ in a barrel of 42 US gallons
const s = (id, bbl, ft, inch, high, oz) => Object.freeze({ id, bbl, dia: ft * FT + inch * IN, height: high * FT, courses: high / 8, press: oz / 16 * PSI * 1000, vac: 0.5 / 16 * PSI * 1000 });
export const SIZES = Object.freeze([
  s('H-500', 479, 15, 6, 16, 8), s('750', 746, 15, 6, 24, 8), s('L-500', 407, 21, 6, 8, 6), s('H-1000', 923, 21, 6, 16, 6), s('1500', 1438, 21, 6, 24, 6),
  s('L-1000', 784, 29, 9, 8, 4), s('2000', 1774, 29, 9, 16, 4), s('3000', 2764, 29, 9, 24, 4), s('5000', 4916, 38, 8, 24, 3), s('10000', 9938, 55, 0, 24, 3),
]);

/** Shell 3/16 in. (the first 8 ft of the 10 000 at least 1/4), bottom 1/4, top angle 2-1/2 x 2-1/2 x 1/4. Pressure is not filled in: it is offered by `press` and `vac`. */
export function startFrom(id) {
  const z = SIZES.find((x) => x.id === id); if (!z) return null;
  return {
    size: 'api12d-10:' + z.id, dia: z.dia, diaAt: 'out', roof: { kind: 'supported' },
    courses: Array.from({ length: z.courses }, (_, i) => ({ h: 8 * FT, t: z.id === '10000' && i === 0 ? IN / 4 : 3 * IN / 16, mat: '' })),
    bottom: { t: IN / 4 }, top: { a: 2.5 * IN, b: 2.5 * IN, t: IN / 4, at: 'side' },
  };
}
