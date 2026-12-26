/* SPDX-License-Identifier: Apache-2.0 */
/**
 * tank/wind-values.js — the figures of the standards for the wind on a tank (wind.js, stability.js), each with its clause, page and edition; pairs are [metric, US]. No DOM, no imports.
 * One column for each edition, and each has its own kind of wind speed: the 13th edition of API 650 a gust of 3 seconds, the 10th the fastest mile, AWWA D100-21 the basic speed of ASCE 7-16. A speed of one is never used by another.
 *
 *   KINDS[code] → the kinds of speed it takes          KIND_OF[kind] → the standard it belongs to          UNITS[unit] → km/h in one of it
 *   WIND[code] → its figures          WREF[code][what] → { clause, page, pdf }
 *       girder: how far under the edge a ring still is the one at the top. The standards only say near the top; the one figure they have is that of a ring to walk on, and it is taken as the most (5.9.5.6; 3.9.4; 3.5.1.6)
 *   KZ: [height in ft, exposure C, exposure D] of AWWA D100 table 2          CF: [length over diameter, coefficient] of its table 3
 */
export const KINDS = Object.freeze({ 'api650-13': ['gust3', 'asce05', 'asce10'], 'api650-10': ['fastest'], 'awwa-d100-21': ['basic'] });
export const KIND_OF = Object.freeze(Object.fromEntries(Object.entries(KINDS).flatMap(([code, l]) => l.map((k) => [k, code]))));
export const WIND_KINDS = Object.freeze(Object.keys(KIND_OF));
export const UNITS = Object.freeze({ kmh: 1, ms: 3.6, mph: 1.609344 });
/** The factor that brings a speed of ASCE 7-10 down to the working level that the 13th edition uses (5.2.1 k). */
export const ASCE10 = 0.78;

const API = { drag: [0.24, 5], ref: [1.72, 36], H1: [9.47, 600000], strip: [13.4, 1.47], band: 16, seam: [150, 6], slide: 0.4, spacing: [3000, 120] };
export const WIND = Object.freeze({
  // shell, roof: pressure at the speed V0; ring: that of the shell between rings, to which the drag is added; Z: k H D² / (0.5 Fy), with Fy no more than fyMost; hold: the liquid that holds the shell down (5.11.2.3)
  'api650-13': Object.freeze({ ...API, V0: [190, 120], shell: [0.89, 18.6], roof: [1.48, 31], ring: [1.48, 31], Z: [6, 1.5], fyMost: [210, 30000], thinnest: true, girder: [1225, 48], hold: { flat: [70.4, 0.45], root: [59, 4.67], G: 0.7, wide: [0.0291, 0.365], least: [450, 18], part: 0.035 }, least: 4 }),
  // Z: D² H / 17, or 0.0001 D² H; the speed corrects the result, drag and all
  'api650-10': Object.freeze({ ...API, V0: [160, 100], shell: [0.86, 18], roof: [0.72, 15], Z: [1 / 17, 0.0001], thinnest: false, girder: [1100, 42], dead: 2 / 3, least: 4 }),
  'awwa-d100-21': Object.freeze({ q: [0.613, 0.00256], service: 0.6, G: 0.85, floor: [1436, 30], roofCf: 0.5, Z: [0.06713, 0.0001 / 18], h: [8025, 10.625e6], band: 16, root: 0.78, upright: 16, girder: [1100, 42], seam: [150, 6], spacing: [3048, 120], least: 6 }),
});
export const KZ = Object.freeze([[15, 0.85, 1.03], [20, 0.9, 1.08], [25, 0.94, 1.12], [30, 0.98, 1.16], [40, 1.04, 1.22], [50, 1.09, 1.27], [60, 1.13, 1.31], [70, 1.17, 1.34], [80, 1.21, 1.38], [90, 1.24, 1.4], [100, 1.26, 1.43], [120, 1.31, 1.48], [140, 1.36, 1.52], [160, 1.39, 1.55], [180, 1.43, 1.58], [200, 1.46, 1.61], [250, 1.53, 1.68], [300, 1.59, 1.73]]);
/** For a smooth cylinder: with d sqrt(q) over 2.5 (feet, psf), and under it. */
export const CF = Object.freeze({ over: [[1, 0.5], [7, 0.6], [25, 0.7]], under: [[1, 0.7], [7, 0.8], [25, 1.2]], limit: 2.5 });

const r = (clause, page, pdf) => Object.freeze({ clause, page, pdf });
export const WREF = Object.freeze({
  'api650-13': Object.freeze({
    speed: r('5.2.1 k', '5-10', 53), press: r('5.2.1 k', '5-10', 53), roofed: r('5.2.1 k', '5-10', 53), Z: r('5.9.5.3', '5-82', 125), band: r('5.9.5.5', '5-83', 126), curb: r('5.9.5.2', '5-81', 124), brace: r('5.9.4', '5-81', 124), girder: r('5.9.5.1, 5.9.5.6', '5-81, 5-87', 124), least: r('5.9.3.1', '5-81', 124),
    H1: r('5.9.6.1', '5-88', 131), bare: r('5.9.6.1', '5-88', 131), trans: r('5.9.6.2, 5.9.6.3', '5-89', 132), place: r('5.9.6.3, 5.9.6.4', '5-90', 133), seam: r('5.9.6.5', '5-90', 133), Zi: r('5.9.6.6', '5-90', 133), strip: r('5.9.6.6.2', '5-91', 134),
    over: r('5.11.2.1', '5-100', 143), cone: r('5.11.2.2', '5-101', 144), hold: r('5.11.2.3', '5-101', 144), wide: r('5.11.2.3', '5-101, 5-102', 144), slide: r('5.11.4', '5-102', 145), anchor: r('5.11.3, 5.12.2', '5-102', 145), spacing: r('5.12.2, 5.12.3', '5-102', 145), uplift: r('T:5.20', '5-103', 146),
  }),
  'api650-10': Object.freeze({
    speed: r('3.9.7.1, 3.11.1', '3-40, 3-51', 72), press: r('3.11.1', '3-51', 83), Z: r('3.9.6.1', '3-39', 71), band: r('3.9.6.2', '3-40', 72), curb: r('3.9.3.2', '3-39', 71), brace: r('3.9.5', '3-39', 71), girder: r('3.9.1, 3.9.4', '3-34, 3-39', 66), least: r('3.9.3.1', '3-34', 66), H1: r('3.9.7.1', '3-40', 72), bare: r('3.9.7.1', '3-40', 72), trans: r('3.9.7.2, 3.9.7.3', '3-42', 74),
    place: r('3.9.7.3, 3.9.7.4', '3-42, 3-43', 74), seam: r('3.9.7.5', '3-43', 75), Zi: r('3.9.7.6', '3-43', 75), strip: r('3.9.7.6.2', '3-44', 76), over: r('3.11.2', '3-51', 83), slide: r('3.11.4', '3-51', 83), anchor: r('3.11.3, 3.12.2', '3-51', 83), spacing: r('3.12.3', '3-52', 84), uplift: r('T:3-21', '3-52', 84),
  }),
  'awwa-d100-21': Object.freeze({
    speed: r('3.1.6.1', '13', 37), expo: r('3.1.6.2', '14', 38), press: r('3.1.6.5, 3.1.6.6', '14-16', 38), roofed: r('3.1.6.6, T:3', '16', 40), Z: r('3.5.2', '32', 56), band: r('3.5.2', '32', 56), brace: r('3.5.1.3', '31', 55), girder: r('3.5.1.6', '32', 56), upright: r('3.5.2.1', '33', 57), H1: r('3.5.3, 3.5.3.2', '33, 34', 57), bare: r('3.5.3', '33', 57), trans: r('3.5.3.2', '34', 58), place: r('3.5.3.2', '34, 35', 58),
    Zi: r('3.5.3.3', '35', 59), strip: r('3.5.3.3', '35', 59), over: r('3.8.8.1', '43, 44', 67), slide: r('3.8.6.1', '43', 67), anchor: r('3.8.8.1', '43, 44', 67), spacing: r('3.8.1.2, 3.8.1.3', '39', 63), uplift: r('3.8.8.1', '44', 68),
  }),
});
