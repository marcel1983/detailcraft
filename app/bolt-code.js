/* SPDX-License-Identifier: Apache-2.0 */
/**
 * bolt-code.js — which code's spacing and edge distances a bolt is held to. No DOM.
 *
 *   boltCode(state, grade, boltClass) → 'aisc' | 'en'
 *     the project's design code when one is chosen (Analysis › Design code, state.analysis.design.code); with none chosen, the bolt's own
 *     grade says: a name of an ASTM specification (A325, A490, A307, F1554 Gr 36, F3125 …) → AISC, a strength class (8.8, 10.9) or anything
 *     else → EN, whose limits this program has always used
 *   connCode(state, conn) → the same for a connection: its bolts' grade, or the class it is checked with (boltClass)
 *   underCode(code, fn)   runs fn (a connection's generator) with that code in use
 *   underEn() → is the code in use EN
 *   enMin(k, d0) → k · d0, the smallest distance EN 1993-1-8 Table 3.3 allows, for a generator's own warnings; under AISC, which bolt-limits.js
 *     looks into on the finished parts, no distance is too small for it
 *   edgeMin(d, d0) → the smallest edge distance under the code in use, for a warning that is about something else (a seat that does not fit):
 *     1.2 d0, or minEdge(d).min; spaceMin(k, d, d0) → k · d0, or 2 2/3 d
 *   minEdge(d) → { min, table }   AISC 360-22 Table J3.4 (inch bolts) or J3.4M; a metric size with no row takes the next larger one's
 */
import { sixteenths } from './fasteners.js';

const IN = 25.4;
/** AISC 360-22 Table J3.4: bolt diameter in sixteenths → minimum edge distance, inches; over 1 1/4 in.: 1 1/4 d. */
const J34 = { 8: 3 / 4, 10: 7 / 8, 12: 1, 14: 9 / 8, 16: 5 / 4, 18: 3 / 2, 20: 13 / 8 };
/** AISC 360-22 Table J3.4M: [bolt diameter, minimum edge distance], mm; over 36: 1.25 d. */
const J34M = [[12, 18], [16, 22], [20, 26], [22, 28], [24, 30], [27, 34], [30, 38], [36, 46]];

/** The sixteenths of an inch bolt, 0 for a metric one. */
export const inch = (d) => { const n = sixteenths(d); return J34[n] || (n > 20 && n % 2 === 0) ? n : 0; };
export function minEdge(d) {
  const n = inch(d);
  if (n) return { min: (J34[n] ? J34[n] * IN : 1.25 * d), table: 'J3.4' };
  const row = J34M.find(([m]) => d <= m + 0.05);
  return { min: row ? row[1] : 1.25 * d, table: 'J3.4M' };
}

const ASTM = /^\s*(?:ASTM\s*)?[AF]\s?\d{2,4}M?\b/i;

export function boltCode(state, grade, boltClass = '') {
  const code = state?.analysis?.design?.code;
  if (code === 'en') return 'en';
  if (code === 'asce-aisc') return 'aisc';
  return !boltClass && ASTM.test(String(grade ?? '')) ? 'aisc' : 'en';
}
export const connCode = (state, c) => boltCode(state, c?.extra?.own ? state?.ownConns?.find((d) => d.id === c.extra.own)?.bolts.find((g) => g.grade)?.grade : c?.params?.grade, c?.params?.boltClass);

let cur = 'en';
export function underCode(code, fn) {
  const was = cur;
  cur = code;
  try { return fn(); } finally { cur = was; }
}
export const underEn = () => cur === 'en';
export const enMin = (k, d0) => (cur === 'en' ? k * d0 : -Infinity);
export const edgeMin = (d, d0) => (cur === 'en' ? 1.2 * d0 : minEdge(d).min);
export const spaceMin = (k, d, d0) => (cur === 'en' ? k * d0 : 8 * d / 3);
