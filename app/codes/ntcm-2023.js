/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — numbers and clauses only; the app words them (mas/confined-words.js) */
/**
 * codes/ntcm-2023.js — what the Mexican norm for masonry of 2023 (NTC-Mampostería 2023) asks of the DETAILING of a confined wall. Pure, no import. Millimetres, MPa.
 * None of it says that a wall is strong enough: strength, stability, foundation and earthquake are not looked at.
 *
 * THE TEXT THAT WAS READ IS NOT THE OFFICIAL COPY. Every number here has to be compared with the text of the Gaceta Oficial of Mexico City before it is relied on (NTCM.official: false; the sheets say it from there).
 *
 *   NTCM                     { id, name, edition, official }
 *   RULES[id]                { clause, state, from, compares }
 *     state      'two': the value is in two public texts, `from`. They are of one family of norms, so that says it was read rightly, not that two opinions agree
 *                'one': in one text        'proposal': a choice of this program, or a rule of another edition
 *     compares   what is set against what
 *   thickness(small) slender spacing(free) castilloSize(small, t) dalaSize(small, t) leastSteel(fc, fy, b, h) tieSpacing({ t, hc, Av, fy, quarter }) endZone(free, hc, small) hook(db) tieTail(db)
 *   mostBar(side) cover() clear(db) lapOf({ db, fc, fy, c, one }) lapTies(hc) lapPlace(free) framed(small) TOOTH
 *
 * The texts: 2023 = this norm · 2017 = its edition of 2017 · CEV = Código de Edificación de Vivienda 2017 · INIFED = norm of school buildings, June 2024 · UNAM = course notes on the norm for concrete, 2019.
 * small: the class of small buildings of 1.6.1. Never "type I" or "type II": those two names changed places between 2017 and 2023.
 */
export const NTCM = Object.freeze({ id: 'ntcm-2023', name: 'NTC-M 2023', edition: 2023, official: false });

const R = (clause, state, from, compares) => Object.freeze({ clause, state, from: Object.freeze(from), compares });
export const RULES = Object.freeze({
  'thick': R('6.1.3, 12.4.1', 'two', ['2023', '2017 5.1.4'], 'thickness of the piece'),
  'slender': R('6.1.3', 'two', ['2023', '2017 5.1.4', 'INIFED'], 'free height between floor and roof dala over the thickness'),
  'k-place': R('6.2.1.1.a', 'two', ['2023', 'CEV 2305.1.1'], 'a castillo at ends and crossings'),
  'k-space': R('6.2.1.1.a', 'proposal', ['2023', 'CEV 2305.1.1'], 'spacing of castillos. The limit is in two texts; that it goes from centre to centre is a proposal, the clause does not say'),
  'k-size': R('6.2.1.1.b, 12.4.2.1', 'two', ['2023', '2017 5.1.1'], 'sides of a castillo, along and across'),
  'k-size-cross': R('6.2.1.1.b', 'one', ['2023'], 'sides of a castillo that two walls share: the 150 in one direction only'),
  'k-wall': R('6.2.1.1.b', 'two', ['2023', '2017 5.1.1'], 'least side of a castillo and thickness of the walls that it is in'),
  'd-place': R('6.2.1.2.a', 'two', ['2023', 'CEV 2305.1.1'], 'a dala at the top and at the bottom of the wall'),
  'd-size': R('6.2.1.2.b, 12.4.2.2', 'one', ['2023'], 'height and width of a dala'),
  'd-wall': R('6.2.1.2.b', 'two', ['2023', '2017 5.1.1'], 'width of a dala and thickness of the wall'),
  'd-space': R('6.2.1.2.a', 'proposal', ['2023', 'CEV 2305.1.1'], 'spacing of dalas. The limit is in two texts; that it goes from centre to centre is a proposal'),
  'concrete': R('6.2.1.3.1', 'two', ['2023', 'INIFED'], 'strength of the concrete of castillos and dalas'),
  'steel-k': R('6.2.2.2', 'two', ['2023', '2017 5.1.1', 'CEV 2305.1.1'], 'area of the long bars, and four of them at least'),
  'steel-d': R('6.2.2.2', 'two', ['2023', '2017 5.1.1', 'CEV 2305.1.1'], 'area of the long bars, and four of them at least'),
  'tie-k': R('6.2.2.3, 12.4.2.3', 'two', ['2023', '2017 5.1.1', 'CEV 2305.1.1'], 'spacing of ties'),
  'tie-d': R('6.2.2.3, 12.4.2.3', 'two', ['2023', '2017 5.1.1', 'CEV 2305.1.1'], 'spacing of ties'),
  'tie-end': R('6.2.3.2', 'two', ['2023', '2017 5.1.1'], 'spacing of the ties at both ends of a castillo; general class only'),
  'tie-lap': R('4.2.7.5.2', 'two', ['2023', '2017 3.3.7.1'], 'spacing of ties along the lap of a castillo'),
  'tie-hook': R('4.2.5.4', 'two', ['2023', 'CEV 2303.4.4.2'], 'hooks of a tie'),
  'bar-hook': R('', 'two', ['INIFED, concrete, 6.1.2.2', 'CEV 2303.4.4.1'], 'straight end of the hook of a long bar'),
  'bar-most': R('4.2.2.1.2', 'two', ['2023', 'CEV 2303.4.1.1'], 'largest bar and least side'),
  'cover': R('4.2.4.1.1', 'two', ['2023', 'CEV 2303.4.3.1', 'INIFED 2.2'], 'cover inside a building'),
  'clear': R('4.2.3', 'two', ['2023', '2017 3.3.3', 'CEV 2303.4.2'], 'clear distance between long bars'),
  'lap-place': R('4.2.7.5.2', 'two', ['2023', '2017 3.3.7.1'], 'place of the lap of a castillo in the first storey'),
  'lap-short': R('4.2.7.5.3', 'proposal', ['INIFED, concrete, 6.1.2.1 and 6.6.1.2', 'UNAM 5.2.1'], 'length of a lap: both texts have the rule of 2017; that of 2023 was not read'),
  'lap-half': R('4.2.7.5.3', 'two', ['2023', '2017 3.3.7.1'], 'bars lapped at one place of a castillo'),
  'lap-dala': R('4.2.7.2', 'two', ['2023', 'CEV 2303.4.5.6'], 'bars lapped at one place of a dala'),
  'open-frame': R('6.2.5.1, 12.4.2.4', 'two', ['2023', '2017 5.1.3'], 'castillos and dalas round an opening with a large side'),
  'open-many': R('6.2.5.2', 'one', ['2023'], 'more than one small opening in one panel'),
  'open-full': R('6.2.5.3', 'two', ['2023', '2017 5.1.3'], 'castillos beside an opening go over the whole height'),
  'sill': R('6.2.5.4', 'two', ['2023', '2017 5.1.3'], 'steel of a sill in place of a dala: 29 kN'),
  'toothed': R('10.2.4.3.1', 'one', ['2023'], 'depth of the teeth at the edge of the wall: 30'),
  'into': R('9.4.4', 'two', ['2023', 'INIFED 5.1'], 'castillo into a foundation of stone: 400. No public value was found for one of concrete'),
  'pipes': R('10.2.4.6.3', 'two', ['2023', 'CEV 2303.5'], 'pipes in a castillo: none'),
});

/** Least thickness. 120: 2023 6.1.3 and 2017 5.1.4. 100 in a small building: 2023 12.4.1 and 2017 5.1.4. */
export const thickness = (small) => (small ? 100 : 120);
/** Most free height over thickness. 2023 6.1.3 and 2017 5.1.4. */
export const slender = 25;
/** Most distance of castillos: 1.5 of the free height, and 4000. 2023 6.2.1.1.a and CEV 2305.1.1. */
export const spacing = (free) => Math.min(1.5 * free, 4000);
/** Most distance of dalas. 2023 6.2.1.2.a and CEV 2305.1.1. */
export const DALA_MOST = 3000;
/** Least sides: along the wall and across it, then no side under the thickness of the wall. 150, 120 and 100: 2023 6.2.1.1.b, 12.4.2.1 and 2017 5.1.1. */
export const castilloSize = (small, t) => ({ along: 150, across: small ? 100 : 120, wall: t });
/** Least height and width. 150, 120 and 100: 2023 6.2.1.2.b and 12.4.2.2, one source. That it is no thinner than the wall: also 2017 5.1.1. */
export const dalaSize = (small, t) => ({ h: 150, across: small ? 100 : 120, wall: t });
/** Least strength of the concrete. 2023 6.2.1.3.1 and INIFED. */
export const LEAST_FC = 20;
/** Least number of long bars. 2023 6.2.2.2 and 2017 5.1.1 (CEV still says 3). */
export const LEAST_BARS = 4;
/** Least area of the long bars, mm². 2023 6.2.2.2 and CEV 2305.1.1. */
export const leastSteel = (fc, fy, b, h) => 0.2 * fc / fy * b * h;
/** Most spacing of ties: 1.5 t and 200 (2023 6.2.2.3, 2017 5.1.1), and by the area of their two legs (2023 6.2.2.3, CEV 2305.1.1). quarter: ties of 1/4 in. in a small building, which 12.4.2.3 takes without the third: one source. */
export const tieSpacing = ({ t, hc, Av, fy, quarter = false }) => Math.min(1.5 * t, 200, quarter ? Infinity : fy * hc * Av / 10000);
/** Length of the zone at each end of a castillo and the spacing in it: a sixth of the free height, 400 at least, half the side. 2023 6.2.3.2 and 2017 5.1.1. Small buildings have none: 2023, table 12.1.3. */
export const endZone = (free, hc, small) => (small ? null : { len: Math.max(free / 6, 400), s: hc / 2 });
/** Straight end of the hook of a long bar: 12 diameters at 90°, 4 at 180°. INIFED 6.1.2.2 and CEV 2303.4.4.1. */
export const hook = (db, deg = 90) => (deg === 180 ? 4 : 12) * db;
/** Straight end of each hook of a tie, at 135°: 6 diameters and 35. 2023 4.2.5.4 and CEV 2303.4.4.2. */
export const tieTail = (db) => Math.max(6 * db, 35);
/** Largest bar: a sixth of the least side. 2023 4.2.2.1.2 and CEV 2303.4.1.1. */
export const mostBar = (side) => side / 6;
/** Least cover inside a building: 20 to long bars (2023 4.2.4.1.1, CEV 2303.4.3.1), 10 to ties (2023 4.2.4.1.1, INIFED 2.2). */
export const cover = () => ({ bar: 20, tie: 10 });
/** Least clear distance between bars: one diameter and 25. 2023 4.2.3 and CEV 2303.4.2. */
export const clear = (db) => Math.max(db, 25);
/** Most spacing of ties along the lap of a castillo. 2023 4.2.7.5.2 and 2017 3.3.7.1. */
export const lapTies = (hc) => hc / 2;
/** Where the lap of a castillo may be, from the bottom of the free height: its middle third. 2023 4.2.7.5.2 and 2017. */
export const lapPlace = (free) => [free / 3, 2 * free / 3];
/** Least depth of the teeth at the edge of the wall. 2023 10.2.4.3.1, one source. */
export const TOOTH = 30;
/** An opening with a side over this has castillos and dalas round it. 400: 2023 6.2.5.1 and 2017 5.1.3. 600: 2023 12.4.2.4 and 2017. */
export const framed = (small) => (small ? 600 : 400);

/** The lap of two bars, up to the next 10 mm: THE RULE OF 2017, a proposal. INIFED, concrete, 6.1.2.1, 6.6.1.2 and table 4, and UNAM 5.2.1, in kg/cm² and cm: as fy / (3 c √f'c), not under 0.11 db fy / √f'c; 0.8 of it
 *  up to No. 6; 30 at least; the lap is 1.33 of that, and not under 0.01 fy - 6 diameters. one: more than half of the bars are lapped there, 20 diameters more (2023 4.2.7.5.3, 2017 3.3.7.1).
 *  c: the lesser of the distance from the middle of the bar to the nearest face and half the distance between the middles of two bars (both texts). What ties give (Ktr) is left out, which makes it longer and never shorter. The area is π db² / 4, not the rounded one of a table of bars. 1 MPa is taken as 10 kg/cm², as those texts do. The 1.3 for level bars over 300 of fresh concrete is not in it. */
export function lapOf({ db, fc, fy, c, one = false }) {
  const d = db / 10, F = Math.sqrt(fc * 10), Y = fy * 10, L = Math.max(Math.PI * d * d / 4 * Y / (3 * (c / 10) * F), 0.11 * d * Y / F) * (db <= 19.1 ? 0.8 : 1);
  return Math.ceil((Math.max(1.33 * Math.max(30, L), (0.01 * Y - 6) * d) * 10 + (one ? 20 * db : 0)) / 10 - 1e-6) * 10;
}
