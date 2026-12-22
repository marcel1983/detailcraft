/* SPDX-License-Identifier: Apache-2.0 */
/**
 * aisc/materials.js — yield and tensile strengths for connection checks to ANSI/AISC 360-22, each with the product and thickness it holds for and the table
 * it comes from. No DOM, imports nothing.
 *
 *   materialOf(name, { product, thickness, diameter }) → { ok: true, name, product, fy, fu, fyKsi, fuKsi, from, to, source, notes }
 *                                                      | { ok: false, status: 'unknown', reason, name }
 *     product    'shape' | 'plate' | 'bar' | 'hss' | 'hss-rect' | 'hss-round' | 'pipe' | 'rod'
 *     thickness  mm: the plate's, the flange's or leg's, the wall's. diameter: mm, for 'rod' (threaded rods and anchor rods)
 *     fy, fu     MPa: the least values, ksi × 6.894757 (the printed inch values are the base, so 50 ksi gives 344.7, not 345)
 *     from, to   mm: over `from`, up to and including `to`. to = null: the table prints no limit for this product, which is said in `notes`
 *     reason     'grade'      the name is not in the tables, or its grade letter or number is missing where there are several
 *                'product'    the product is missing, or the specification does not cover it
 *                'thickness'  thicker than the specification covers, or not given where the table has a limit
 *   boltStress(name, { d, thread }) → { ok: true, group, fnt, fnv, fnvN, fnvX, fu, …Ksi, source, notes } | { ok: false, … }   (360-22 Table J3.2)
 *     d          mm. thread 'N' or 'X' (threads in or out of the shear plane); the name may say it (A325-N). fnv is null while nobody says it
 *     reason     also 'diameter': not given, or out of the specification's range
 *   materialNames() → the names materialOf knows
 *
 * There is no default anywhere: a caller that gets { ok: false } has nothing to calculate with and must show "not checked".
 */
export const KSI = 6.894757293168;   // MPa in one ksi
const IN = 25.4, SLACK = 0.02;       // mm; so that 38.1 typed as 38.11 is still 1 1/2 in.

const M24 = 'AISC Manual, 16th ed., Table 2-4, pp. 2-56, 2-57', M25 = 'AISC Manual, 16th ed., Table 2-5, pp. 2-58, 2-59', M26 = 'AISC Manual, 16th ed., Table 2-6, pp. 2-60, 2-61';
const J32 = 'ANSI/AISC 360-22 Table J3.2, p. 16.1-137';

// A row: [Fy ksi, Fu ksi, over in., to in. or null]. Where the table gives a range the least value is here.
const row = (fy, fu, to = null, from = 0) => [fy, fu, from, to];
const both = (rows) => ({ plate: rows, bar: rows });
const HSS = ['hss', 'hss-rect', 'hss-round'];
const hollow = (r) => Object.fromEntries(HSS.map((p) => [p, [r]]));

/** Specification → grade ('' where it has none) → product → rows. */
const STEEL = {
  A36: { '': { shape: [row(36, 58)], ...both([row(36, 58, 8), row(32, 58, null, 8)]), rod: [row(36, 58, 15)] } },
  A53: { B: { pipe: [row(35, 60)], 'hss-round': [row(35, 60)] } },
  A500: { B: hollow(row(46, 58)), C: hollow(row(50, 62)), D: hollow(row(36, 58)) },
  A1085: { A: hollow(row(50, 65)) },
  A529: {
    50: { shape: [row(50, 65, 1.5)], plate: [row(50, 65, 1)], bar: [row(50, 65, 3.5)] },
    55: { shape: [row(55, 70, 1.5)], plate: [row(55, 70, 1)], bar: [row(55, 70, 3)] },
  },
  A572: {
    42: { shape: [row(42, 60)], ...both([row(42, 60, 6)]), rod: [row(42, 60, 6)] },
    50: { shape: [row(50, 65)], ...both([row(50, 65, 4)]), rod: [row(50, 65, 4)] },
    55: { shape: [row(55, 70)], ...both([row(55, 70, 2.5)]), rod: [row(55, 70, 2.5)] },
    60: { shape: [row(60, 75, 2)], ...both([row(60, 75, 2.5)]), rod: [row(60, 75, 3.5)] },
    65: { shape: [row(65, 80, 2)], ...both([row(65, 80, 2)]), rod: [row(65, 80, 2)] },
  },
  A588: { '': { shape: [row(50, 70)], plate: [row(50, 70, 4), row(46, 67, 5, 4), row(42, 63, 8, 5)], rod: [row(50, 70, 4), row(46, 67, 5, 4), row(42, 63, 8, 5)] } },
  A913: { 50: { shape: [row(50, 65)] }, 60: { shape: [row(60, 75)] }, 65: { shape: [row(65, 80)] }, 70: { shape: [row(70, 90)] }, 80: { shape: [row(80, 95)] } },
  A992: { '': { shape: [row(50, 65)] } },
  A193: { B7: { rod: [row(105, 125, 2.5), row(95, 115, 4, 2.5), row(75, 100, 7, 4)] } },
  A449: { '': { rod: [row(92, 120, 1), row(81, 105, 1.5, 1), row(58, 90, 3, 1.5)] } },
  F1554: { 36: { rod: [row(36, 58, 4)] }, 55: { rod: [row(55, 75, 4)] }, 105: { rod: [row(105, 125, 3)] } },
};
/** The smallest diameter of a rod's specification, inches, where the table has one. */
const LEAST = { A449: 0.25, F1554: 0.25 };
const SOURCE = { shape: M24, plate: M25, bar: M25, hss: M24, 'hss-rect': M24, 'hss-round': M24, pipe: M24, rod: M26 };
/** The strength a metric designation has in place of the grade (A572M Gr 345). */
const METRIC = { 290: '42', 345: '50', 380: '55', 415: '60', 450: '65', 485: '70', 550: '80' };

const unknown = (reason, name, more) => Object.freeze({ ok: false, status: 'unknown', reason, name: String(name ?? ''), ...more });
const num = (v) => typeof v === 'number' && Number.isFinite(v) && v > 0;
const text = (s) => String(s ?? '').toUpperCase().replace(/\bASTM\b/g, ' ').replace(/\s+/g, ' ').trim();

/** 'A572/A572M Gr. 50', 'A572-50', 'ASTM A572 Grade 50' → ['A572', '50']; null for anything else. */
function parse(name) {
  const m = /^([AF]\d{2,4})(M?)(?:\/\1M)?(?:[ ,-]*(?:GR(?:ADE|\.)?)?[ -]*([A-Z]\d?|\d{2,3}))?$/.exec(text(name));
  if (!m || !STEEL[m[1]]) return null;
  const spec = STEEL[m[1]];
  let grade = m[3] || '';
  if (!spec[grade] && METRIC[grade] && spec[METRIC[grade]]) grade = METRIC[grade];
  if (!grade && m[1] === 'A1085') grade = 'A';                 // it has no other (360-22 Table A3.1, note a)
  return spec[grade] ? [m[1], grade] : null;
}
const nameOf = (spec, grade) => (grade && spec !== 'A1085' ? spec + ' Gr ' + grade : spec);

export const materialNames = () => Object.entries(STEEL).flatMap(([s, grades]) => Object.keys(grades).map((g) => nameOf(s, g)));

export function materialOf(name, { product, thickness, diameter } = {}) {
  const key = parse(name);
  if (!key) return unknown('grade', name);
  const [spec, grade] = key, grades = STEEL[spec][grade], rows = Object.hasOwn(grades, product) ? grades[product] : null;
  if (!rows) return unknown('product', name, { products: Object.keys(grades) });
  const size = product === 'rod' ? diameter : thickness, limited = rows[0][3] !== null || rows.length > 1;
  if (!num(size) && (limited || (size !== undefined && size !== null))) return unknown('thickness', name);
  const t = num(size) ? size / IN : 0, slack = SLACK / IN;
  const r = rows.find(([, , , to]) => to === null || t <= to + slack);
  if (!r || (product === 'rod' && LEAST[spec] && t < LEAST[spec] - slack)) return unknown('thickness', name, { max: (rows[rows.length - 1][3] ?? 0) * IN || null });
  if (spec === 'A449' && t > 1.5 + slack && t < 1.75 - slack) return unknown('thickness', name);      // the table goes from 1 1/2 to 1 3/4 in.
  const notes = r[3] === null && product !== 'plate' && product !== 'bar' ? ['no-thickness-limit-printed'] : [];
  return Object.freeze({
    ok: true, name: nameOf(spec, grade), product, fy: r[0] * KSI, fu: r[1] * KSI, fyKsi: r[0], fuKsi: r[1], from: r[2] * IN, to: r[3] === null ? null : r[3] * IN,
    source: SOURCE[product], notes: Object.freeze(notes),
  });
}

/** Bolt grade → its group in 360-22 J3.2, least tensile strength, and diameters in inches (Manual Table 2-6). M12 is taken with the 1/2 in. bolts (Table J3.3M). */
const BOLTS = {
  A307: ['A307', 60, 0.25, 4], A325: ['120', 120, 0.5, 1.5], F1852: ['120', 120, 0.5, 1.5], F3148: ['144', 144, 0.5, 1.25], A490: ['150', 150, 0.5, 1.5], F2280: ['150', 150, 0.5, 1.5],
};
/** Group → Fnt, Fnv threads in, Fnv threads out, ksi. */
const J3_2 = { A307: [45, 27, 27], 120: [90, 54, 68], 144: [108, 65, 81], 150: [113, 68, 84] };
const BOLT = /^(?:F3125M?(?:\/F3125M)?[ ,-]*(?:GR(?:ADE|\.)?)?[ -]*)?(A325|A490|F1852|F2280|A307|F3148)M?(?: ?GR(?:ADE|\.)? ?(?:A|144))?(?: ?TYPE ?[13])?(?:[ -]*(N|X|SC))?$/;

export function boltStress(name, { d, thread } = {}) {
  const m = BOLT.exec(text(name)), said = thread ?? (m && m[2] !== 'SC' ? m[2] : undefined);
  const way = said === 'N' || said === 'X' ? said : null, pick = (n, x) => (way === 'N' || n === x ? n : way === 'X' ? x : null);
  const out = (group, fuKsi, [t, n, x], source, notes) => Object.freeze({
    ok: true, group, fu: fuKsi * KSI, fuKsi, fnt: t * KSI, fntKsi: t, fnvN: n * KSI, fnvNKsi: n, fnvX: x * KSI, fnvXKsi: x, thread: way,
    fnvKsi: pick(n, x), fnv: pick(n, x) === null ? null : pick(n, x) * KSI, source, notes: Object.freeze(notes),
  });
  if (m) {
    const [group, fu, lo, hi] = BOLTS[m[1]];
    if (!num(d) || d < Math.min(lo * IN, group === 'A307' ? Infinity : 12) - SLACK || d > hi * IN + SLACK) return unknown('diameter', name);
    return out(group, fu, J3_2[group], J32, group === 'A307' ? ['long-grip'] : []);          // note d of the table: less for a grip over five diameters
  }
  const rod = materialOf(name, { product: 'rod', diameter: d });                             // a threaded part: 0.75, 0.450 and 0.563 Fu
  if (!rod.ok) return rod.reason === 'thickness' ? unknown('diameter', name) : rod;
  return out('threaded', rod.fuKsi, [0.75 * rod.fuKsi, 0.45 * rod.fuKsi, 0.563 * rod.fuKsi], J32 + '; ' + rod.source, []);
}
