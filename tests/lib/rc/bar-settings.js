/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — codes only; the words a person reads come from the app's language file (rc.set.*) */
/**
 * bar-settings.js — what a project may say of its bars beside the settings it always had (elements.js cleanSettings). No DOM. Each key is there only when somebody chose it, so a project
 * that says none of it is stored, drawn and listed as before. Untrusted input: a value that cannot be read is left out and named, never replaced by a likely one.
 *
 *   inner      'rule'                                a new column starts with ties for the bars between its corners (inner-ties.js)
 *   grade      { name, fy }                          the name of the steel that has this fy (MPa), such as "ASTM A706 Gr 60": 40 characters. It says for which fy it was given, so that another fy,
 *                                                    put in later or by somebody else, never takes a name that is not its own
 *   barStock   { '*': [6000, 12000], '#8': [12000] }   lengths the bars are bought in, mm; '*' every other size; absent: the settings' stock length
 *   barCut     { kerf, extra, keep }                 mm: lost at each cut, added to each bar, the shortest rest worth keeping
 *   hookR, hookO   'auto' | 'one'                    how the factors ψr and ψo of a hook are found; absent: the larger values, as before
 *
 *   fit        'x' | 'y'                             how beams meet columns (joints.js): stirrups stop at each column a beam passes, and of two beams of one depth that cross, those that run this way have
 *                                                    their top bars above; absent: as they were before file version 35, stirrups through the columns and all bars at one level
 *   fitGap     mm, 1 to 50                           with fit: the main bars of beams are set beside the bars of the columns, this far from them, and bars that share a place are said (aside.js). The figure is
 *                                                    the project's own: no clause gives it. Absent: bars stay evenly spread, whatever they meet; file version 41
 *   crank      mm, 1 to 2000                         the bars of a column are bent into the lap where the column above is narrower (crank.js), with the upper bend this far under its top. The place is a custom
 *                                                    and no rule of the code, so the figure is the project's own. Absent: they go straight up; file version 45
 *   jointTies  'put' | 'open'                        the ties of a column in its joints with beams (joint-ties.js): 'put' in all of them; 'open' the person says that the frame is no part of what resists
 *                                                    earthquakes and that the building is in no seismic category D, E or F, so joints confined by beams go without. Absent: as before; file version 45
 *   frame      'ordinary' | 'intermediate' | 'special'   the kind of moment frame (ACI 318 chapter 18) somebody says that the columns are of (seismic.js); one column can say another. Never set by the program;
 *                                                    absent: nothing was said, and nothing is checked of it; file version 49
 *   sheet      2 | 3                                 the sheets of the columns are laid out with their names and figures clear of the bars (sheets.js apart); absent: as they were before file version 35. 3: those of
 *                                                    the beams too, and the notes of all broken clear of the title block (sheets.js clear); file version 41
 *
 *   steelNamed(text, fy) → what setRcSettings keeps for a name somebody typed, null for an empty one
 *   cleanBarSettings(s) → { out, bad: [key] }    out: the keys above that s says, cleaned · bad: the keys with something in them that could not be read
 */
export const BAR_KEYS = Object.freeze(['inner', 'grade', 'barStock', 'barCut', 'hookR', 'hookO', 'fit', 'fitGap', 'crank', 'jointTies', 'frame', 'sheet']);
export const CUT_USUAL = Object.freeze({ kerf: 0, extra: 0, keep: 500 });
export const STOCK_MOST = Object.freeze({ lo: 1000, hi: 24000, lengths: 8, names: 40 }), NAME_MOST = 40;
export const GAP_MOST = Object.freeze({ lo: 1, hi: 50, usual: 5 });
export const CRANK_MOST = Object.freeze({ lo: 1, hi: 2000, usual: 50 });
const CUT_MOST = { kerf: 20, extra: 100, keep: 6000 };
const SIZE = /^(\*|#(?:[3-9]|1[01])|H(?:8|10|12|16|20|25|32|40))$/;
const isObj = (o) => !!o && typeof o === 'object' && !Array.isArray(o);
const within = (v, lo, hi) => typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi;
const line = (v) => v.replace(/[\u0000-\u001f\u007f-\u009f\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, ' ').replace(/\s+/g, ' ').trim();

function cleanStock(x) {
  const out = {}; let bad = !isObj(x);
  if (!bad) for (const name of Object.keys(x).sort((a, b) => a.localeCompare(b, 'en', { numeric: true }))) {
    const l = x[name], good = SIZE.test(name) && Array.isArray(l) ? [...new Set(l.slice(0, 100).filter((v) => within(v, STOCK_MOST.lo, STOCK_MOST.hi)))].sort((a, b) => a - b) : [];
    if (!good.length || good.length > STOCK_MOST.lengths || l.some((v) => !within(v, STOCK_MOST.lo, STOCK_MOST.hi))) bad = true;
    if (good.length && Object.keys(out).length < STOCK_MOST.names) out[name] = good.slice(0, STOCK_MOST.lengths);
  }
  return { v: Object.keys(out).length ? out : null, bad };
}
function cleanCut(x) {
  if (!isObj(x)) return { v: null, bad: true };
  const out = { ...CUT_USUAL }; let bad = false;
  for (const k of Object.keys(CUT_USUAL)) if (x[k] !== undefined && x[k] !== null) { if (within(x[k], 0, CUT_MOST[k])) out[k] = x[k] + 0; else bad = true; }
  return { v: Object.keys(out).some((k) => out[k] !== CUT_USUAL[k]) ? out : null, bad };
}
/** A name that is too long is not cut: a shorter one is the name of something else. */
function cleanGrade(x) {
  const name = isObj(x) && typeof x.name === 'string' ? line(x.name) : '', good = name && [...name].length <= NAME_MOST && !/\p{Cs}/u.test(name) && within(x.fy, 200, 700);
  return { v: good ? { name, fy: x.fy } : null, bad: !good };
}
export const steelNamed = (text, fy) => (line(String(text)) ? { name: line(String(text)), fy } : null);
const word = (...may) => (x) => ({ v: may.includes(x) ? x : null, bad: !may.includes(x) });
const CLEAN = {
  fitGap: (x) => ({ v: within(x, GAP_MOST.lo, GAP_MOST.hi) ? x : null, bad: !within(x, GAP_MOST.lo, GAP_MOST.hi) }),
  crank: (x) => ({ v: within(x, CRANK_MOST.lo, CRANK_MOST.hi) ? x : null, bad: !within(x, CRANK_MOST.lo, CRANK_MOST.hi) }),
  jointTies: word('put', 'open'),
  frame: word('ordinary', 'intermediate', 'special'),
  fit: word('x', 'y'), sheet: word(2, 3), inner: word('rule'), hookR: word('auto', 'one'), hookO: word('auto', 'one'), barStock: cleanStock, barCut: cleanCut, grade: cleanGrade,
};

export function cleanBarSettings(s) {
  const out = {}, bad = [];
  if (isObj(s)) for (const k of BAR_KEYS) {
    if (!Object.hasOwn(s, k) || s[k] === undefined || s[k] === null) continue;
    const r = CLEAN[k](s[k]);
    if (r.v !== null) out[k] = r.v;
    if (r.bad) bad.push(k);
  }
  if (!out.fit) delete out.fitGap;   // it is of that way alone
  return { out, bad };
}
