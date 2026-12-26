/* SPDX-License-Identifier: Apache-2.0 */
/**
 * tank/quake-values.js — the figures of the standards for an earthquake on a tank that stands on the ground (quake.js), each with its clause, page and edition; pairs are [metric, US]. No DOM, no imports.
 * One column for each standard, and each takes only its own inputs: what was typed for one is never used by another. The 10th edition of API 650 works with zones of an older code: its earthquake is not built, on purpose.
 *
 *   QKINDS[code] → the ways to give an earthquake it takes          QKIND_OF[kind] → the standard it belongs to          QASKS[kind] → its figures, in the order they are kept
 *   QGROUPS[code] → { group: its importance factor }          SITES: classes of soil (F: only with a study of the site)          FA, FV: factors of the soil by class, at the accelerations SS_AT, S1_AT, a straight line between them
 *   QUAKE[code] → its figures          QREF[code][what] → { clause, page, pdf }
 *       R: how much the forces come down, [impulsive self-anchored, impulsive with anchors, sloshing]          free: small enough for the standard to ask for no design
 *       hold: the liquid that holds the shell down [N/m, lbf/ft]          wide: how far in the plate has to reach          comp: the shell in compression          hoop: the rings of water
 *       C0 of AWWA D100 (3-16) is printed as 1022 / (195 + R / t): that gives ten times what its own table 10 is made with; 102.2 gives every row of that table, and it is used here
 */
export const QKINDS = Object.freeze({ 'api650-13': ['api-map', 'api-peak'], 'api650-10': [], 'awwa-d100-21': ['awwa-map'] });
export const QKIND_OF = Object.freeze(Object.fromEntries(Object.entries(QKINDS).flatMap(([code, l]) => l.map((k) => [k, code]))));
export const QUAKE_KINDS = Object.freeze(Object.keys(QKIND_OF));
export const QASKS = Object.freeze({ 'api-map': ['ss', 's1', 'tl'], 'api-peak': ['sp'], 'awwa-map': ['ss', 's1', 'tl'] });
export const QGROUPS = Object.freeze({ 'api650-13': Object.freeze({ sug1: 1, sug2: 1.25, sug3: 1.5 }), 'awwa-d100-21': Object.freeze({ rc2: 1, rc3: 1.25, rc4: 1.5 }) });
export const SITES = Object.freeze(['A', 'B', 'C', 'D', 'E', 'F']);

export const SS_AT = Object.freeze([0.25, 0.5, 0.75, 1, 1.25]), S1_AT = Object.freeze([0.1, 0.2, 0.3, 0.4, 0.5]);
export const FA = Object.freeze({ A: [0.8, 0.8, 0.8, 0.8, 0.8], B: [1, 1, 1, 1, 1], C: [1.2, 1.2, 1.1, 1, 1], D: [1.6, 1.4, 1.2, 1.1, 1], E: [2.5, 1.7, 1.2, 0.9, 0.9] });
export const FV = Object.freeze({ A: [0.8, 0.8, 0.8, 0.8, 0.8], B: [1, 1, 1, 1, 1], C: [1.7, 1.6, 1.5, 1.4, 1.3], D: [2.4, 2, 1.8, 1.6, 1.5], E: [3.5, 3.2, 2.8, 2.4, 2.4] });

const HOOP = { deep: [8.48, 4.5], mid: [5.22, 2.77], low: [2.6, 1.39], wave: [1.85, 0.98] };
export const QUAKE = Object.freeze({
  'api650-13': Object.freeze({
    Q: 2 / 3, peak: { ss: 2.5, s1: 1.25, Q: 1, tl: 4, free: 0.05 }, K: 1.5, free: { ss: 0.15, s1: 0.04 }, least: 0.007, strong: [0.6, 0.5], R: [3.5, 4, 2], Av: 0.47,
    hold: { root: [99, 7.9], flat: [201.1, 1.28] }, wide: { k: [0.01723, 0.216], least: [450, 18], part: 0.035 }, comp: { over: [44, 1e6], k: [83, 1e6], add: [7.5, 600] }, hoop: HOOP, slide: 0.4, wave: { at: 4, part: 0.7, sds: 0.33 }, butt: 0.5, weld: 1, least4: 4, spacing: [3000, 120], pull: 3,
  }),
  'awwa-d100-21': Object.freeze({
    Q: 2 / 3, K: 1.5, free: { ss: 0.15, s1: 0.04 }, level: 0.7, strong: 0.36, R: [2.5, 3, 1.5], Av: 0.19, AvBuckle: 0.48,
    hold: { root: [99, 7.9], flat: [201.1, 1.28] }, wide: { k: [0.0172, 0.216], least: [457, 18], part: 0.035 }, FL: { fyMost: [248.2, 36000], a: 233, b: 166, C0: 102.2, c: 195, floor: 0.125, E: [200000, 29e6] }, more: 4 / 3, hoop: { ...HOOP, low: [2.62, 1.39] }, slide: 0.7 * Math.tan(Math.PI / 6), wave: { at: 4, part: 0.7, sds: 0.33 }, least4: 6, spacing: [3048, 120], pull: 4,
  }),
});

const r = (clause, page, pdf) => Object.freeze({ clause, page, pdf });
export const QREF = Object.freeze({
  'api650-13': Object.freeze({
    free: r('E.1', 'E-1', 240), group: r('E.3.1, T:E.5', 'E-6, E-16', 245), study: r('E.4.2', 'E-7', 246), map: r('E.4.1', 'E-7', 246), peak: r('E.4.3', 'E-8', 247), soil: r('E.4.4, T:E.1, T:E.2', 'E-9', 248), Tc: r('E.4.5.2', 'E-13', 252), A: r('E.4.6.1', 'E-14', 253), R: r('T:E.4', 'E-15', 254), W: r('E.6.1.1', 'E-16, E-17', 255), X: r('E.6.1.2', 'E-17, E-18', 256),
    Av: r('E.6.1.3', 'E-18', 257), hoop: r('E.6.1.4', 'E-19, E-20', 258), M: r('E.6.1.5', 'E-20', 259), V: r('E.6.1', 'E-16', 255), hold: r('E.6.2.1.1', 'E-21', 260), J: r('E.6.2.1.1.1, T:E.6', 'E-22', 261), wide: r('E.6.2.1.1.2', 'E-22', 261), butt: r('E.6.2.1.1.3', 'E-23', 262), anchor: r('E.6.2.1.2, 5.12', 'E-23, 5-102', 262), hooked: r('E.6.2.1.2', 'E-23', 262),
    comp: r('E.6.2.2.1', 'E-23', 262), compA: r('E.6.2.2.2', 'E-23, E-24', 262), Fc: r('E.6.2.2.3', 'E-24', 263), found: r('E.6.2.3', 'E-24', 263), hoopMost: r('E.6.2.4', 'E-25', 264), wave: r('E.7.2, T:E.7', 'E-26', 265), slide: r('E.7.6', 'E-28', 267), weld: r('E.7.7', 'E-29', 268), pull: r('5.12.13', '5-106', 149), U: r('T:5.20', '5-103', 146), spacing: r('5.12.2, 5.12.3', '5-102', 145), apart: r('5.12.9', '5-106', 149),
  }),
  'awwa-d100-21': Object.freeze({
    free: r('13.1.1', '96', 120), group: r('3.1.1, 13.2.1, T:21', '11, 97', 35), study: r('13.2.3', '98', 122), map: r('13.2.2', '97', 121), soil: r('13.2.3, 13.2.4, T:22, T:23', '98', 122), Tc: r('13.5.1', '109', 133), A: r('13.2.6.3, 13.2.8.2', '101, 104', 125), R: r('T:24', '99', 123), W: r('13.5.2.2.1', '110, 111', 134), X: r('13.5.2.2.2', '111', 135),
    Av: r('13.5.4.3', '118, 119', 142), hoop: r('13.5.4.2.3', '116, 117', 140), M: r('13.5.2.1', '109', 133), V: r('13.5.3.1', '111', 135), hold: r('13.5.4.1.1', '114', 138), J: r('13.5.4.1', '113', 137), wide: r('13.5.4.1.2', '114, 115', 138), anchor: r('13.5.4.1, 3.8', '113, 39', 137), comp: r('13.5.4.2.1', '115', 139), compA: r('13.5.4.2.2', '116', 140), Fc: r('13.5.4.2.4, 3.4.3.1', '117, 118, 26', 141), C0: r('3.4.3.1, T:10', '26', 50),
    found: r('13.5.3.2', '112', 136), hoopMost: r('13.5.4.2.4', '117', 141), wave: r('13.6, T:25', '119-121', 143), slide: r('13.5.4.6', '119', 143), pull: r('3.8.5.1', '42', 66), U: r('3.8.8.1', '44', 68), spacing: r('3.8.1.2, 3.8.1.3', '39', 63), apart: r('3.3.3.1', '22', 46), courses: r('A.13.5.4.2', '177', 201),
  }),
});
