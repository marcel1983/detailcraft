/* SPDX-License-Identifier: Apache-2.0 */
/**
 * dim-style.js — how a set of part and assembly drawings is dimensioned: a few settings, the same for every sheet. No DOM.
 *
 *   DIM_DEFAULTS   { style: 'auto', group: true, h: 2.2, holes: true, edges: true, heights: true, overall: true, ord: 'start', minGap: 0, … }
 *     style    'auto'    as each row has always done it: a chain, and the positions from the first station under it along the member
 *              'chain'   a chain; the positions only where a figure has no room in it
 *              'running' the positions from the first station only (ordinate dimensions), no chain
 *              'both'    a chain and the positions, everywhere
 *     group    equal spaces in a row of three or more as one figure, "3 @ 75 = 225"
 *     h        the height of the figures, paper mm; the rows stand that much farther apart
 *     holes, edges, heights, overall   which groups are dimensioned: holes along the member, the edges of the parts welded to it
 *              (and a plate's corners), heights across it, the overall length and height
 *     ord      where the running positions count from: 'start' the first station, 'end' the last one, 'center' the middle, to both sides. A row across the
 *              member keeps to its first station with 'end' (dimrows.js)
 *     minGap   the least clear space between two figures of a row, paper mm; 0: as much as they need to be read
 *     units    'mm' millimeters, as always; 'ftin' feet and inches to the nearest 1/16 in. (under a foot in inches: 5 5/8", else 1'-3 1/2"),
 *              plate sizes as PL3/8"x5 5/8"; the model stays in millimeters
 *     weights  'gross' (as always), 'both' or 'net': which weights the lists and the drawings' part list show (net-weight.js)
 *   CURVE_DEFAULTS   { curves: true, offsets: 0 }, for rolled members alone, and in a set only when they are something else, so what was stored before they were is the same:
 *     curves   the radius, chord and rise of an arc on plans and elevations; false: only in words after its mark
 *     offsets  how many points its view as rolled is checked at (OFFSETS; 0: worked out from its length)
 *   lenText(mm) → a length as the sheets write it in the units in use; plateText(name) → a part's profile as written there;
 *   weightText(kg, dec) → a weight: kilograms, or pounds in feet and inches; headText(s) → a column heading with its unit put in step
 *     ("(mm)" → "(ft-in)", "(m)" → "(ft)", "kg" → "lb"); withUnits(dims, fn) → fn run under a style's units alone (the lists)
 *   tenthText(mm) → a length to a tenth of a millimetre; lenValue(s) → a figure read back to millimetres; useUnits(u) → the units in use from here on (sheet-units.js)
 *   unitText(s) → a sheet's text with " mm" dropped after a length written in feet and inches
 *   (dim-rules.js gives a kind of part or sheet, or one sheet, settings of its own)
 *   cleanDims(o) → a whole, valid set (anything else in o is left out)
 *   withDims(o, fn)   runs fn with o as the set's style, then puts the one before back
 *   dimStyle() → the style in use; rowOrd(natural) → the `ord` of a row; spread(mm) → mm made farther apart for a larger figure
 *   offNotes(hasHoles) → i18n keys of the notes a sheet carries for what it leaves undimensioned, so nobody reads a gap as a choice
 *
 * The figures always come from the model: nothing here changes a value, only which ones are shown and how.
 */
export const DIM_DEFAULTS = Object.freeze({ style: 'auto', group: true, h: 2.2, holes: true, edges: true, heights: true, overall: true, ord: 'start', minGap: 0, units: 'mm', weights: 'gross' });
export const CURVE_DEFAULTS = Object.freeze({ curves: true, offsets: 0 });
export const OFFSETS = [0, 5, 7, 9, 11, 13, 17, 21];
/** Those of a set that a file or a rule says itself, the usual ones too: they undo what comes from below. */
export const saidCurves = (o) => ({ ...(typeof o?.curves === 'boolean' ? { curves: o.curves } : {}), ...(OFFSETS.includes(o?.offsets) ? { offsets: o.offsets } : {}) });
export const DIM_UNITS = ['mm', 'ftin'];
export const DIM_WEIGHTS = ['gross', 'both', 'net'];
export const DIM_STYLES = ['auto', 'chain', 'running', 'both'];
export const DIM_HEIGHTS = [2.2, 2.5, 3, 3.5];
export const DIM_ORDS = ['start', 'end', 'center'];
export const DIM_GROUPS = ['holes', 'edges', 'heights', 'overall'];

export function cleanDims(o) {
  const q = o && typeof o === 'object' ? o : {}, out = { ...DIM_DEFAULTS };
  if (DIM_STYLES.includes(q.style)) out.style = q.style;
  const h = Number(q.h);
  if (DIM_HEIGHTS.includes(h)) out.h = h;
  for (const k of ['group', ...DIM_GROUPS]) if (typeof q[k] === 'boolean') out[k] = q[k];
  if (DIM_ORDS.includes(q.ord)) out.ord = q.ord;
  if (typeof q.minGap === 'number' && q.minGap >= 0 && q.minGap <= 50) out.minGap = Math.round(q.minGap * 100) / 100;
  if (DIM_UNITS.includes(q.units)) out.units = q.units;
  if (DIM_WEIGHTS.includes(q.weights)) out.weights = q.weights;
  for (const [k, v] of Object.entries(saidCurves(q))) if (v !== CURVE_DEFAULTS[k]) out[k] = v;
  return out;
}

let cur = DIM_DEFAULTS, base = 'mm';   // base: the units of a style that says none (useUnits)
export const dimStyle = () => cur;
export function withDims(o, fn) {
  const was = cur;
  cur = cleanDims(o); if (base !== 'mm' && !DIM_UNITS.includes(o?.units)) cur.units = base;
  try { return fn(); } finally { cur = was; }
}
export function useUnits(u) { base = u === 'ftin' ? 'ftin' : 'mm'; const q = { ...cur, units: base }; cur = Object.keys(q).every((k) => q[k] === DIM_DEFAULTS[k]) ? DIM_DEFAULTS : q; }
/** A row's `ord` (dimrows.js) under the style: 'auto' keeps the one the row asks for. */
export const rowOrd = (natural) => (cur.style === 'auto' ? natural : cur.style === 'chain' ? 'need' : 'always');
/** A distance on the sheet between dimension lines, for the figure height in use. */
export const spread = (mm) => mm * cur.h / DIM_DEFAULTS.h;
export function offNotes(hasHoles) {
  const out = [];
  if (hasHoles && !cur.holes) out.push('dims.off.holes');
  if (!cur.heights) out.push('dims.off.heights');
  if (!cur.overall) out.push('dims.off.overall');
  return out;
}

/** What a dimension measures, kept on its dimension line for CAD files (dwgout.js writes it as a DIMENSION): its name (the `dim` its
 * pieces carry), 'h' or 'v', where its extension lines start (paper), and model mm per paper mm along it. */
export function dimRec(id, dir, from, value, len) {
  const lfac = Math.abs(len) > 1e-9 ? Math.abs(value / len) : 1;
  return { id, dir, from, lfac: Math.round(lfac * 1000) / 1000 };
}

/** Inches as a fabricator writes them, to the nearest 1/16: 5 5/8, 3/4, 12. */
export function inchText(inch) {
  const n = Math.round(Math.abs(inch) * 16), whole = Math.floor(n / 16);
  let f = n % 16, d = 16;
  while (f && f % 2 === 0) { f /= 2; d /= 2; }
  return (inch < 0 && n ? '-' : '') + (f ? (whole ? whole + ' ' : '') + f + '/' + d : String(whole));
}
/** A length in millimeters as the sheets write it: 4500 in mm; 14'-9 1/8" (a foot or more) or 5 5/8" (less) in feet and inches. */
export function lenText(mm) {
  if (cur.units !== 'ftin') return String(Math.round(mm));
  const n = Math.round(Math.abs(mm) / 25.4 * 16), sg = mm < 0 && n ? '-' : '';
  if (n < 12 * 16) return sg + inchText(n / 16) + '"';
  const i = n % 192;
  return sg + Math.floor(n / 192) + "'-" + (i && i < 16 ? '0 ' : '') + inchText(i / 16) + '"';   // 1'-0 1/16", not 1'-1/16"
}
/** The same to a tenth of a millimetre where the sheets do so (a groove's depth and root, hole places). */
export const tenthText = (mm) => (cur.units === 'ftin' ? lenText(mm) : String(Math.round(mm * 10) / 10 + 0));
/** A dimension figure read back to millimetres: a plain number (millimetres), or feet and inches as written above. NaN for any other text. */
export function lenValue(s) {
  const m = /^\s*(?:(\d+)'-\s*)?(?:(\d+)(?:\s+(?=\d+\/))?)??(?:(\d+)\/(\d+))?"\s*$/.exec(String(s));
  if (m && (m[2] || m[3])) return (Number(m[1] || 0) * 12 + Number(m[2] || 0) + (m[3] ? m[3] / m[4] : 0)) * 25.4;
  const t = String(s).replace(/\s/g, '');
  return t ? Number(t) : NaN;
}
/** A plate's name in feet and inches: PL10x150 → PL3/8"x5 7/8"; any other name, and every name in mm, as it is. */
export function plateText(name) {
  const m = cur.units === 'ftin' && /^PL(\d+(?:\.\d+)?)x(\d+(?:\.\d+)?)$/.exec(String(name));
  if (!m && round && /^PL\d/.test(String(name))) return String(name).replace(/\d+\.\d{2,}/g, (v) => String(Math.round(+v * 10 + 1e-9) / 10));
  return m ? 'PL' + lenText(+m[1]) + 'x' + lenText(+m[2]) : name;
}
/** In feet and inches a sheet's sentence keeps no " mm" after a length that already carries its inch mark. */
export const unitText = (s) => (cur.units === 'ftin' ? String(s).replace(/"\s*(?:mm\b|мм|مم|մմ|მმ|ມມ)/g, '"') : s);

export const LB = 2.2046226218;
/** A weight given in kilograms, as the sheets and lists write it: kilograms, or pounds when they are in feet and inches. */
export const weightText = (kg, dec = 1) => (cur.units === 'ftin' ? kg * LB : kg).toFixed(dec);
export const weightUnit = () => (cur.units === 'ftin' ? 'lb' : 'kg');
/** Meters as the lists write them: meters, or feet when they are in feet and inches. */
export const metersText = (m, dec = 2) => (cur.units === 'ftin' ? m / 0.3048 : m).toFixed(dec);
/** An area given in square meters: square meters, or square feet when the lists are in feet and inches. */
export const areaText = (m2, dec = 2) => (cur.units === 'ftin' ? m2 / 0.09290304 : m2).toFixed(dec);
/** A column heading with its unit in step with the units in use; some languages write the units in their own letters. */
export const headText = (s) => (cur.units !== 'ftin' ? s : String(s).replace(/[(（](?:mm|мм|مم|մմ|მმ|ມມ)[)）]/g, '(ft-in)').replace(/\((?:m|м|م)\)/g, '(ft)').replace(/(?:m|м|م)²/g, 'ft²').replace(/\bk[gq]\b|кг|كجم/g, 'lb'));
/** Runs fn under the units and the weights of a stored style (the lists follow the drawings' there; the rest of the style is the drawings' own). */
export const withUnits = (dims, fn) => withDims({ units: dims?.units, weights: dims?.weights }, fn);
/** Which weights are shown: { gross, net }. */
export const weightCols = () => ({ gross: cur.weights !== 'net', net: cur.weights !== 'gross' });
let round = false;
/** fn() with the sizes of holes and the names of plates to a tenth of a millimetre, as a shop reads them, when `on` (sheet-gen.js). What a machine reads and the lists keep the whole number. */
export function roundSizes(on, fn) { const was = round; round = !!on; try { return fn(); } finally { round = was; } }
export const roundingSizes = () => round;
/** The size of a hole or a slot on a sheet; in inches it is to the sixteenth already. */
export const holeText = (mm) => sizeText(round && cur.units !== 'ftin' && typeof mm === 'number' ? Math.round(mm * 10 + 1e-9) / 10 : mm);
/** A size the lists write unrounded in millimeters (a bolt's diameter, a plate's thickness): as given there, in inches otherwise. */
export const sizeText = (mm) => (cur.units === 'ftin' ? lenText(mm) : String(typeof mm === 'number' ? +mm.toFixed(4) : mm));   // 26.9875, not 26.987499999999997
