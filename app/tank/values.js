/* SPDX-License-Identifier: Apache-2.0 */
/**
 * tank/values.js — the figures of the standards that the calculation of a vertical welded tank uses, each with its clause, page and edition. No DOM, no imports.
 * One column for each edition: another edition is another column, never a change of this one. Every figure here was read on the page itself. Only what the calculation needs is here;
 * a steel or a row that is not, is typed by the engineer or answered "not checked".
 *
 *   IN, FT, PSI                     mm in an inch, mm in a foot, MPa in a psi
 *   STANDARDS[code] → { family, doc, year, edition, old }      'api650-13' | 'api650-10' | 'awwa-d100-21'          isApi(code)      apiOf(steel, code) → its figures in that edition of API 650, or null
 *   REF[code][what] → { clause, page (printed), pdf }  where it is written
 *   LEAST_SHELL[code], LEAST_SHOP[code]      least thickness of the shell by diameter, [si, us] figures in pairs
 *   STEELS                          the steels the program knows; findSteel(name, code) → one of them or null (code: also those that only that edition lists); steelId(name) → the same text for every way of writing one steel
 *   gradeOf(name, code), gradesOver(fy, fu)  the national grade a name says ('S235JR') or null; the national grades that are at least as strong as a steel
 *   RING_T                          annular plate by first course and test stress
 *   FOOT, FILLET, LAP, THREE        welds and laps of the bottom (welds.js)
 *   PLATES                          plates one can usually buy, in mm: a start, to be changed to what the shop buys
 */
export const IN = 25.4, FT = 304.8, PSI = 0.00689475729;

export const STANDARDS = Object.freeze({
  'api650-13': { family: 'api650', doc: 'API 650', edition: '13', year: '2020', errata: '1', old: false },
  'api650-10': { family: 'api650', doc: 'API 650', edition: '10', year: '1998-2003', old: true },
  'awwa-d100-21': { family: 'awwa', doc: 'ANSI/AWWA D100-21', edition: '2021', year: '2021', old: false },
});

export const isApi = (code) => STANDARDS[code]?.family === 'api650';

const r = (clause, page, pdf) => Object.freeze({ clause, page, pdf });
/** `T:3-2` in a clause is table 3-2 and `A:F` appendix F, `F:5.3c` figure 5.3c: the words are the reader's (words.js). */
export const REF = Object.freeze({
  'api650-13': Object.freeze({   // March 2020, with Errata 1 of January 2021
    steel: r('4.1.2', '4-1', 26), tmax: r('4.2.2, 4.2.4, 4.2.5, T:4.2', '4-2, 4-3, 4-5', 27), most: r('4.2.1.4', '4-2', 27), national: r('4.2.6', '4-4', 29), groups: r('T:4.4', '4-11', 36), angle: r('5.1.5.9 e', '5-9', 52), vacuum: r('5.2.1 b', '5-9', 52), corrosion: r('5.3.2.1', '5-12', 55),
    approve: r('5.3.5', '5-14', 57), bottom: r('5.4.1', '5-14', 57), beyond: r('5.4.2', '5-14', 57), ringNeed: r('5.5.1', '5-15', 58), ringWide: r('5.5.2', '5-15', 58), ringT: r('5.5.3, T:5.1', '5-16', 59), ringWhole: r('5.5.5', '5-16', 59), least: r('5.6.1.1', '5-17', 60), narrow: r('5.6.1.2', '5-17', 60), above: r('5.6.1.3', '5-17', 60),
    step: r('5.6.1.3, 7.2.3.2', '5-18, 7-4', 61), taper: r('7.2.3.3', '7-4', 161), stress: r('5.6.2.1, T:5.2', '5-18', 61), test: r('5.6.2.2, T:5.2', '5-18', 61), dmax: r('5.6.3.1', '5-20', 63), shell: r('5.6.3.2', '5-20', 63),
    appA: r('A.4.1', 'A-6', 191), appAG: r('A.3.2', 'A-6', 191), appAE: r('A.3.4', 'A-6', 191), appAt: r('A.1.1', 'A-1', 186), appAs: r('A.1.3', 'A-1', 186), appALeast: r('A.4.2, 5.6.1.1', 'A-7', 192),
    shopD: r('J.1.1', 'J-1', 339), shopThick: r('J.2.2', 'J-1', 339), shopLap: r('J.3.1.1', 'J-1', 339), shopBottom: r('J.3.2.1', 'J-1', 339), shopBeyond: r('J.3.2.3', 'J-1', 339), shop: r('J.3.3', 'J-2', 340), shopRoof: r('J.3.5.1', 'J-2', 340), shopCA: r('J.3.7.1', 'J-3', 341),
    foot: r('5.1.5.7 a', '5-8', 51), footRing: r('5.1.5.7 b, F:5.3c', '5-8, 5-6', 51), passes: r('5.1.3.6.2', '5-2', 45), passesBig: r('5.1.3.6.1', '5-2', 45), fillet: r('5.1.3.3', '5-2', 45), lapped: r('5.1.3.5', '5-2', 45), three: r('5.1.5.4.2, 5.1.5.5', '5-4, 5-7', 47), lapEnds: r('5.1.5.4.3', '5-6', 49), stag: r('5.1.5.2 b', '5-3', 46), butt: r('5.1.5.5', '5-7', 50), ringJoint: r('5.1.5.6', '5-8', 51),
    openTop: r('5.9.1.2', '5-81', 124), openAngle: r('5.9.3.1', '5-81', 124), curb: r('5.9.5.2', '5-81', 124), openWind: r('5.9.5', '5-81', 124),
  }),
  'api650-10': Object.freeze({
    units: r('1.1.3', '1-1', 15), steel: r('2.1.1', '2-1', 21), under: r('2.2.1.2.3', '2-1', 21), tmax: r('2.2.2', '2-1', 21), most: r('2.2.1.4', '2-1', 21), groups: r('T:2-3', '2-6', 26),
    angle: r('3.1.5.9 e', '3-4', 36), vacuum: r('3.2.4', '3-4', 36), corrosion: r('3.3.2', '3-5', 37), bottom: r('3.4.1', '3-5', 37), beyond: r('3.4.2', '3-5', 37),
    ringNeed: r('3.5.1', '3-5', 37), ringWide: r('3.5.2', '3-6', 38), ringT: r('3.5.3, T:3-1', '3-6', 38), least: r('3.6.1.1', '3-6', 38), above: r('3.6.1.5', '3-6', 38),
    stress: r('3.6.2.1, T:3-2', '3-7', 39), test: r('3.6.2.2, T:3-2', '3-7', 39), shell: r('3.6.3.2', '3-7', 39), dmax: r('3.6.3.1', '3-7', 39),
    appA: r('A.4.1', 'A-1', 105), appAG: r('A.3.2', 'A-1', 105), appAE: r('A.3.4', 'A-1', 105), appAt: r('A.1.1', 'A-1', 105), appAs: r('A.1.3', 'A-1', 105), shopCA: r('J.3.7.1', 'J-2', 184), national: r('2.2.5', '2-3', 23), ringWhole: r('3.5.5', '3-6', 38), narrow: r('3.6.1.2', '3-6', 38), shopRoof: r('J.3.5.1', 'J-1', 183), shopD: r('J.1.1', 'J-1', 183), shop: r('J.3.3', 'J-1', 183), shopLap: r('J.3.1.1', 'J-1', 183), shopBottom: r('J.3.2.1', 'J-1', 183),
    foot: r('3.1.5.7 a', '3-2', 34), footRing: r('3.1.5.7 b', '3-3', 35), passes: r('3.1.5.7 c', '3-3', 35), fillet: r('3.1.3.3', '3-1', 33), lapped: r('3.1.3.5', '3-1', 33), three: r('3.1.5.4, 3.1.5.5', '3-2', 34),
    openTop: r('3.9.1', '3-34', 66), openAngle: r('3.9.3.1', '3-34', 66), curb: r('3.9.3.2', '3-39', 71), openWind: r('3.9.6', '3-39', 71),
  }),
  'awwa-d100-21': Object.freeze({
    steel: r('2.2.3', '8', 32), tmax: r('2.2.3.1', '9', 33), level: r('1.2', '2', 26), roof: r('1.1.1', '1', 25), classes: r('3.2, T:4', '19', 43), stress: r('3.2, T:5', '19', 43), topAngle: r('3.5.2', '32', 56),
    shell: r('3.7', '37', 61), metric: r('3.14', '50', 74), joint: r('T:11', '38', 62), corrosion: r('3.9.1', '44', 68), corrosionBottom: r('3.9.3', '44', 68), least: r('3.10.3, T:12', '45', 69), bottom: r('3.10.1', '45', 69),
    ringWide: r('3.10.8', '46', 70), lap: r('8.6.1', '65', 89), beyond: r('8.7', '65', 89), foot: r('8.7, T:14', '65', 89), fillet: r('8.14.1', '67', 91), lapped: r('8.13', '67', 91), three: r('8.6', '65', 89), water: r('11.10.3', '86', 110),
  }),
});

/** Coefficients of the shell formulas: k D (H - off) G / (S E). In m, MPa and mm, or in ft, psi and in. */
export const SHELL_K = Object.freeze({ si: { k: 4.9, off: 0.3 }, us: { k: 2.6, off: 1 } });
/** Appendix A: one stress for every steel of section 2 (`weak`: the least yield and tensile strength among them, MPa: tables 2-2 and 3-2), joint efficiency 0.85 or 0.70, plates to 12.5 mm (1/2 in.). */
export const APP_A = Object.freeze({ S: { si: 145, us: 21000 }, E: [0.85, 0.7], tmax: { 'api650-13': { si: 13, us: 0.5 }, 'api650-10': { si: 12.5, us: 0.5 } }, weak: { fy: 205, fu: 360 } });
/** Shell plates are at least this wide, unless the buyer agrees to less (3.6.1.2): m, ft. */
export const NARROW = Object.freeze([1800, 72 * IN]);
export const D_MOST = Object.freeze({ 'api650-13': { basic: { si: 61, us: 200 }, shop: { si: 6, us: 20 } }, 'api650-10': { basic: { si: 60, us: 200 }, shop: { si: 6, us: 20 } } });
/** AWWA D100-21: stress of shell plates of class 1 and 2, the yield they start from, efficiency of a butt joint with complete penetration. */
export const D100 = Object.freeze({ s: { si: 103.4, us: 15000 }, fy: { si: 206.8, us: 30000 }, E: 0.85 });

/** Least nominal thickness of the shell: [diameter in m, in ft, whether the limit itself belongs to this row, [mm, in]]; hMost: shell height in m and ft for which the row holds. */
const SHELL_650 = [[15, 50, false, [5, 3 / 16]], [36, 120, false, [6, 1 / 4]], [60, 200, true, [8, 5 / 16]], [Infinity, Infinity, true, [10, 3 / 8]]];
export const LEAST_SHELL = Object.freeze({
  'api650-13': SHELL_650,   // read again in the 13th: the same
  'api650-10': SHELL_650,
  'awwa-d100-21': [[6.1, 20, true, [4.76, 3 / 16]], [15.2, 50, true, [4.76, 3 / 16], [14.6, 48]], [36.6, 120, true, [6.35, 1 / 4]], [61, 200, true, [7.94, 5 / 16]], [Infinity, Infinity, true, [9.52, 3 / 8]]],
});
/** The lowest course of a tank between two diameters, both left out [m, ft], is at least this (13th ed., 5.6.1.1 note 4). */
export const LEAST_LOW = Object.freeze({ 'api650-13': { over: [3.2, 10.5], under: [15, 50], pair: [6, 1 / 4] } });
/** One course on another (13th ed., 7.2.3.2, 7.2.3.3): how far the upper plate may stand out over the lower one, a part of its thickness and a most; thinner than `small`, that; and the difference from which it is tapered. */
export const STEP = Object.freeze({ part: 0.2, most: [3, 1 / 8], small: [8, 5 / 16], smallMost: [1.5, 1 / 16], taper: [3, 1 / 8] });
export const LEAST_SHOP = Object.freeze({ 'api650-13': [[3.2, 10.5, true, [4.8, 3 / 16]], [Infinity, Infinity, true, [6, 0.236]]], 'api650-10': [[3.2, 10.5, true, [5, 3 / 16]], [Infinity, Infinity, true, [6, 1 / 4]]] });
export const LEAST_BOTTOM = Object.freeze({ 'api650-13': [6, 0.236], 'api650-10': [6, 1 / 4], 'awwa-d100-21': [6.35, 1 / 4] });
/** D100-21: a lapped bottom is no thicker than this. */
export const LAP_MOST = Object.freeze([9.5, 3 / 8]);
/** Annular plate, API 650 10th: [first course to mm, in; test stress to 190 MPa (27 000 psi); to 210 (30 000)]. Thicker courses and higher stresses are in the table of the standard and not here. */
export const RING_T = Object.freeze({
  'api650-13': { si: { cols: [190, 210, 220, 250], rows: [[19, 6, 6, 7, 9], [25, 6, 7, 10, 11], [32, 6, 9, 12, 14], [40, 8, 11, 14, 17], [45, 9, 13, 16, 19]] },
    us: { cols: [27000, 30000, 32000, 36000], rows: [[0.75, 0.236, 0.236, 9 / 32, 11 / 32], [1, 0.236, 9 / 32, 3 / 8, 7 / 16], [1.25, 0.236, 11 / 32, 15 / 32, 9 / 16], [1.5, 5 / 16, 7 / 16, 9 / 16, 11 / 16], [1.75, 11 / 32, 1 / 2, 5 / 8, 3 / 4]] } },
  'api650-10': { si: { cols: [190, 210], rows: [[19, 6, 6], [25, 6, 7], [32, 6, 9]] }, us: { cols: [27000, 30000], rows: [[0.75, 1 / 4, 1 / 4], [1, 1 / 4, 9 / 32], [1.25, 1 / 4, 11 / 32]] } } });
/** Its width: inside to the lapped joint, outside the shell, and k t / sqrt(H G), or 2 t sqrt(Fy / (2 Y G H)) with Y the density of water [MPa/m, psi/ft]; HG: the table of its thickness holds to this H G [m, ft]. */
export const RING_W = Object.freeze({ 'api650-13': { inside: [600, 24], outside: [50, 2], Y: { si: 9.81 / 1000, us: 62.4 / 144 }, HG: [23, 75] }, 'api650-10': { inside: [600, 24], outside: [50, 2], k: { si: 215, us: 390 } }, 'awwa-d100-21': { inside: [457, 18], outside: [25, 1] } });
/** With these stresses or less in the first course a lapped bottom is enough also for steels of groups IV to VI (3.5.1). */
export const RING_FREE = Object.freeze({ 'api650-13': { si: [160, 171], us: [23200, 24900] }, 'api650-10': { si: [160, 172], us: [23200, 24900] } });
/** Top angle under a supported roof: [diameter to m, ft, [leg mm, in], [thickness mm, in]]. */
export const TOP_ANGLE = Object.freeze({ 'api650-13': [[11, 35, [50, 2], [5, 3 / 16]], [18, 60, [50, 2], [6, 1 / 4]], [Infinity, Infinity, [75, 3], [10, 3 / 8]]], 'api650-10': [[11, 35, [51, 2], [4.8, 3 / 16]], [18, 60, [51, 2], [6.4, 1 / 4]], [Infinity, Infinity, [76, 3], [9.5, 3 / 8]]] });
export const OPEN_ANGLE = Object.freeze({ 'api650-13': [[65, 2.5], [6, 1 / 4]], 'api650-10': [[64, 2.5], [6.4, 1 / 4]] });
/** Curb angle (for a shell of 5 mm the 13th prints 6 mm in one system and 3/16 in. in the other: each is given as it is) when the ring is more than 600 mm (2 ft) under the top: shell of 5 mm (3/16 in.), thicker. */
export const CURB = Object.freeze({ 'api650-13': { far: [600, 24], thin: [[65, 2.5], [6, 3 / 16]], thick: [[75, 3], [6, 1 / 4]] }, 'api650-10': { far: [600, 24], thin: [[64, 2.5], [4.8, 3 / 16]], thick: [[76, 3], [6.4, 1 / 4]] } });

/** A ring no farther than this under the top has its angle compared with the one the standard asks for there (API 650, 13th ed. 5.9.5.2, 10th ed. 3.9.3.2). */
export const NEAR_TOP = 600;

/** Fillet between shell and bottom, each side: [shell plate to mm, in, whether the limit itself belongs to this row, [least mm, in]]; most: no larger than this, and the bottom or annular plate it holds for. */
const FOOT_650 = [[5, 3 / 16, true, [5, 3 / 16]], [20, 3 / 4, true, [6, 1 / 4]], [32, 1.25, true, [8, 5 / 16]], [45, 1.75, true, [10, 3 / 8]]];
export const FOOT = Object.freeze({
  'api650-13': { most: [13, 1 / 2], rows: FOOT_650, split: { even: [25, 1] } },   // split: over that, fillet and groove; the same size each to this plate
  'api650-10': { most: [12.5, 1 / 2], rows: FOOT_650 },
  'awwa-d100-21': { most: [13, 1 / 2], rows: [[6.35, 1 / 4, false, [4.7, 3 / 16]], [19.05, 3 / 4, true, [6.4, 1 / 4]], [31.8, 1.25, true, [7.9, 5 / 16]], [50.8, 2, true, [9.5, 3 / 8]]] },
});
/** Any fillet: full on plate to 5 mm (3/16 in.); on thicker plate a third of the thinner one, and this at least. */
export const FILLET = Object.freeze([5, 3 / 16]);
/** A lap welded on one side: 5 times the thinner plate, and no more than this has to be. */
export const LAP = Object.freeze({ times: 5, most: [25, 1] });
/** Places where three plates of a bottom meet: from each other and from the shell. */
export const THREE = Object.freeze({ 'api650-13': [300, 12], 'api650-10': [300, 12], 'awwa-d100-21': [305, 12] });

/** API: least yield and tensile strength [MPa, psi], design and test stress [MPa, psi], thickest plate [mm, in], group IV or higher; `grade`: of national standards, only with the buyer's approval (2.2.5). D100: thickest shell plate in tension [mm, in]; `killed`: over this it has to be killed, fine grain. */
const S = (name, alias, api, d100, more = {}) => Object.freeze({ name, alias, api, d100, ...more });
/** S275 and S355 of ISO 630 and EN 10025 as the 13th edition lists them (tables 4.4, 5.2; 4.2.4, 4.2.5). fyBy: the yield strength by thickness, [to mm, in, [MPa, psi]]. `+N` and `+AR` only say how the plate was delivered. */
const F275 = { fy: [275, 39900], fu: [410, 59500], Sd: [164, 23800], St: [176, 25500], tmax: [40, 1.5], high: true, fyBy: [[16, 0.625, [275, 39900]], [40, 1.5, [265, 38400]]] }, F355 = { fy: [355, 51500], fu: [470, 68100], Sd: [188, 27200], St: [201, 29200], tmax: [45, 1.75], high: true, fyBy: [[16, 0.625, [355, 51500]], [40, 1.5, [345, 50000]], [50, 2, [335, 48600]]] };
const NOW = [['S275', F275, ['C', 'D', 'J0', 'J2']], ['S355', F355, ['C', 'D', 'J0', 'J2', 'K2']]].flatMap(([g, f, q]) => q.flatMap((k) => (/^[JK]/.test(k) ? ['', '+N', '+AR'] : ['']).map((s) => S(g + k + s, [], null, null, { only: 'api650-13', api13: f }))));
export const STEELS = Object.freeze([
  S('A36', ['A36M'], { fy: [250, 36000], fu: [400, 58000], Sd: [160, 23200], St: [171, 24900], tmax: [40, 1.5], high: false }, { tmax: [51, 2], killed: [38, 1.5] }),
  S('A283 C', ['A283MC'], { fy: [205, 30000], fu: [380, 55000], Sd: [137, 20000], St: [154, 22500], tmax: [25, 1], high: false }, { tmax: [25, 1] }),
  S('A283 D', ['A283MD'], null, { tmax: [19, 0.75] }),
  S('A285 C', ['A285MC'], { fy: [205, 30000], fu: [380, 55000], Sd: [137, 20000], St: [154, 22500], tmax: [25, 1], high: false }, null),
  S('A516-55', ['A516M380'], { fy: [205, 30000], fu: [380, 55000], Sd: [137, 20000], St: [154, 22500], tmax: [40, 1.5], high: false }, null),
  S('A516-60', ['A516M415'], { fy: [220, 32000], fu: [415, 60000], Sd: [147, 21300], St: [165, 24000], tmax: [40, 1.5], high: false }, null),
  S('A516-65', ['A516M450'], { fy: [240, 35000], fu: [450, 65000], Sd: [160, 23300], St: [180, 26300], tmax: [40, 1.5], high: true }, null),
  S('A516-70', ['A516M485'], { fy: [260, 38000], fu: [485, 70000], Sd: [173, 25300], St: [195, 28500], tmax: [40, 1.5], high: true }, null),
  S('A573-58', ['A573M400'], { fy: [220, 32000], fu: [400, 58000], Sd: [147, 21300], St: [165, 24000], tmax: [40, 1.5], high: false }, { tmax: [38, 1.5] }),
  S('A573-65', ['A573M450'], { fy: [240, 35000], fu: [450, 65000], Sd: [160, 23300], St: [180, 26300], tmax: [40, 1.5], high: true }, null),
  S('A573-70', ['A573M485'], { fy: [290, 42000], fu: [485, 70000], Sd: [193, 28000], St: [208, 30000], tmax: [40, 1.5], high: true }, null),
  S('E 275 C', ['E275D'], { fy: [265, 38400], fu: [410, 59500], Sd: [164, 23800], St: [175, 25500], tmax: [40, 1.5], high: true }, null, { api13: { ...F275, was: 'S275C' } }),
  S('E 355 C', ['E355D'], { fy: [345, 50000], fu: [490, 71000], Sd: [196, 28400], St: [210, 30400], tmax: [45, 1.75], high: true }, null, { api13: { ...F355, was: 'S355C' } }),
  S('Grade 235', [], { grade: 235, fy: [235, 34000], fu: [365, 52600], Sd: [137, 20000], St: [154, 22500], tmax: [20, 0.75], high: false }, null),
  S('Grade 250', [], { grade: 250, fy: [250, 36000], fu: [400, 58300], Sd: [157, 22700], St: [171, 25000], tmax: [40, 1.5], high: false }, null),
  S('Grade 275', [], { grade: 275, fy: [275, 40000], fu: [430, 62600], Sd: [167, 24000], St: [184, 26800], tmax: [40, 1.5], high: true }, null),
  ...NOW,
]);
export const apiOf = (steel, code) => (!isApi(code) ? null : code === 'api650-10' ? steel?.api ?? null : steel?.api13 ?? steel?.api ?? null);
/** The thickest shell plate of all, API 650 2.2.1.4. */
export const API_MOST = Object.freeze([45, 1.75]);
/** 'ASTM A516 Gr. 70', 'a516-70', 'A516GR70' and 'A516M Gr. 70' are one name; the letter of the metric edition (A516M) says nothing of the steel. */
export const steelKey = (s) => String(s ?? '').toUpperCase().replace(/ASTM/g, '').replace(/(?<![A-Z])(?:GRADE|GRADO|GR)(?:(?=\d|[A-Z](?![A-Z]))|(?![A-Z]))\.?/g, ' ').replace(/[^A-Z0-9]/g, '').replace(/^(A\d{2,3})M(?=\d|[A-Z]?$)/, '$1');
const BY = new Map(STEELS.flatMap((s) => [s.name, ...s.alias].map((k) => [steelKey(k), s])));
/** 'A516/A516M Gr. 70' is one steel under its two numbers; 'A36/A572' is not, and is not known. */
const single = (s) => String(s ?? '').replace(/\b(A\s*(\d{2,3})M?)\s*\/\s*(?:ASTM\s*)?A\s*(\d{2,3})M?(?![\dA-Z])/gi, (all, one, a, b) => (a === b ? one : all));
/** A steel that only a later edition lists is known only to that one. */
export const findSteel = (name, code = '') => { const s = BY.get(steelKey(single(name))) || null; return s?.only && s.only !== code ? null : s; };
export const steelId = (name) => findSteel(name)?.name ?? steelKey(single(name));
const GRADES = STEELS.filter((s) => s.api?.grade).map((s) => s.api);
/** The 13th lists S275 only in qualities C, D, J0 and J2: any other is taken as grade 250, for grade 275 asks for 430 MPa of tensile strength and S275 has 410 (our reading of 4.2.6 and table 4.2; the note `jr` says so). */
export const gradeOf = (name, code = '') => { const m = /^(?:S|Q|FE)?(235|250|275)(?!\d)/.exec(steelKey(name)); return m ? GRADES.find((g) => g.grade === (code === 'api650-13' && m[1] === '275' ? 250 : Number(m[1]))) : null; };
/** The least yield strength of a plate `t` thick, in MPa or psi, by the table of the edition or as it was typed (the higher one: the annular plate gets wider with it); null when it is not known. */
export function yieldOf(name, t, v) {
  const us = v.units === 'us', i = us ? 1 : 0, f = apiOf(findSteel(name, v.code), v.code), own = v.steels.find((s) => steelId(s.name) === steelId(name)), u = us ? 1 / PSI : 1, by = f?.fyBy?.find((q) => t <= Math.max(q[0], q[1] * IN) + 0.005)?.[2] ?? f?.fy, g = f || own ? null : gradeOf(name);
  const all = [by?.[i], own ? own.fy * u : null, g ? g.fy[i] : null, !f && !own && /^S355(?!\d)/.test(steelKey(name)) ? F355.fy[i] : null].filter((x) => x !== null && x !== undefined); return all.length ? Math.max(...all) : null;
}
export const gradesOver = (fy, fu) => GRADES.filter((g) => fy <= g.fy[0] * 1.005 && fu <= g.fu[0] * 1.005);

/** 3/16, 1/4, 5/16, 3/8, 7/16 and 1/2 in. */
export const PLATES = Object.freeze([3, 4, 5, 6, 7, 8].map((n) => Math.round(n * IN / 16 * 1e4) / 1e4));
