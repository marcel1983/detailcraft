/* SPDX-License-Identifier: Apache-2.0 */
/**
 * cad-set.js — the layers of a CAD file for an office (cad-sheet.js, cad-back.js): one for each kind of thing on a sheet, with names the user chooses. No DOM.
 *
 *   KINDS → [{ id, w, lt, ncs, dc, color }]: the kinds, in the order of the window: line weight in 1/100 mm, line type, the name in each starting set, color (ACI)
 *   LINETYPES → { name: dash in mm of paper }; '' is a continuous line. WEIGHTS: those a DWG can hold
 *   freshSet(start = 'ncs') → a set: { v: 1, start, layers: { kind: { name, color, lt, w, plot, style } }, ps: 'color' | 'named', ctb, stb, units: 'mm' | 'in',
 *     files: 'set' | 'each', format, elev: 'stand' | 'flat', fix } (format: 'dxf' or 'AC1032' …; fix: draw at one scale the sheets that have two)
 *   cleanSet(x) → a set, whatever x is: what cannot be used is as in a fresh one. sameNames(set) → names that two kinds share, which are one layer: the first one's look rules
 *   setFile(set, title) → the text of a settings file; readSetFile(text) → a set, or null when the text is not one
 *   'ncs' has names in the form of the U.S. National CAD Standard (discipline-major-minor). They were not checked against its text.
 */
export const LINETYPES = Object.freeze({ '': null, DC_HIDDEN: [1.5, 1], DC_CENTER: [4, 1, 0.6, 1], DC_GRID: [8, 1.5, 1, 1.5], DC_FOOTING: [2, 1.2], DC_LEVEL: [5, 1.5], DC_SLOPED: [3, 1.5] });
export const WEIGHTS = [0, 5, 9, 13, 15, 18, 20, 25, 30, 35, 40, 50, 53, 60, 70, 80, 90, 100, 106, 120, 140, 158, 200, 211];
const K = (id, ncs, dc, w, color, lt = '') => ({ id, ncs, dc, w, color, lt });
export const KINDS = [
  K('cut', 'S-DETL-MCUT', 'DC-CUT', 50, 4), K('steel', 'S-METL', 'DC-STEEL', 35, 7), K('fine', 'S-DETL-FINE', 'DC-FINE', 18, 8), K('hidden', 'S-DETL-HIDD', 'DC-HIDDEN', 25, 3, 'DC_HIDDEN'),
  K('center', 'S-DETL-CNTR', 'DC-CENTER', 18, 1, 'DC_CENTER'), K('hole', 'S-DETL-BOLT', 'DC-HOLE', 30, 30), K('sloped', 'S-DETL-SLOP', 'DC-SLOPED', 25, 5, 'DC_SLOPED'),
  K('grid', 'S-GRID', 'DC-GRID', 18, 1, 'DC_GRID'), K('bubble', 'S-GRID-IDEN', 'DC-GRID-BUBBLE', 30, 2), K('level', 'S-ANNO-LEVL', 'DC-LEVEL', 18, 2, 'DC_LEVEL'), K('footing', 'S-FNDN', 'DC-FOOTING', 25, 9, 'DC_FOOTING'),
  K('concrete', 'S-CONC', 'DC-CONCRETE', 18, 4), K('generic', 'A-WALL', 'DC-GENERIC', 13, 8), K('masonry', 'A-WALL-MSNR', 'DC-MASONRY', 13, 8),
  K('dims', 'S-ANNO-DIMS', 'DC-DIMS', 18, 2), K('mark', 'S-ANNO-IDEN', 'DC-MARKS', 18, 6), K('weld', 'S-ANNO-SYMB', 'DC-WELDS', 25, 140), K('callout', 'S-ANNO-SECT', 'DC-SECTIONS', 25, 6), K('text', 'S-ANNO-TEXT', 'DC-TEXT', 25, 7),
  K('table', 'S-ANNO-SCHD', 'DC-LISTS', 25, 7), K('title', 'S-ANNO-TTLB', 'DC-TITLE', 18, 7), K('revision', 'S-ANNO-REVS', 'DC-REVISIONS', 35, 1), K('view', 'S-ANNO-NPLT', 'DC-VIEWPORTS', 0, 8),
];
const START = ['ncs', 'dc'], BAD = /[<>/\\":;?*|,=`\u0000-\u001f\u007f]/g;
export const CAD_VERSIONS = ['AC1032', 'AC1027', 'AC1024', 'AC1021', 'AC1018'];   // DWG 2018, 2013, 2010, 2007, 2004
const layer0 = (k, start) => ({ name: k[start], color: k.color, lt: k.lt, w: k.w, plot: k.id !== 'view', style: 'Normal' });

export function freshSet(start = 'ncs') {
  const s = START.includes(start) ? start : 'ncs';
  return { v: 1, start: s, layers: Object.fromEntries(KINDS.map((k) => [k.id, layer0(k, s)])), ps: 'color', ctb: 'monochrome.ctb', stb: '', units: 'mm', files: 'set', format: 'AC1032', elev: 'stand', fix: false };
}

const word = (v, max, d) => { const s = typeof v === 'string' ? v.replace(BAD, '').trim().slice(0, max) : ''; return s || d; };
/** The name of a file of plot styles, with its ending; '' is none. */
const plotFile = (v, end, d) => { if (typeof v !== 'string') return d; const s = v.replace(BAD, '').trim().slice(0, 80); return !s ? '' : s.toLowerCase().endsWith(end) ? s : s + end; };

export function cleanSet(x) {
  if (!x || typeof x !== 'object') return freshSet();
  const out = freshSet(x.start), one = (k, list) => { if (list.includes(x[k])) out[k] = x[k]; };
  one('ps', ['color', 'named']); one('units', ['mm', 'in']); one('files', ['set', 'each']); one('format', [...CAD_VERSIONS, 'dxf']); one('elev', ['stand', 'flat']); one('fix', [true, false]);
  out.ctb = plotFile(x.ctb, '.ctb', out.ctb); out.stb = plotFile(x.stb, '.stb', out.stb);
  for (const k of KINDS) {
    const q = x.layers && typeof x.layers === 'object' && Object.hasOwn(x.layers, k.id) ? x.layers[k.id] : null, l = out.layers[k.id];
    if (!q || typeof q !== 'object') continue;
    const name = word(q.name, 120, l.name);
    l.name = name === '0' || /^defpoints$/i.test(name) ? l.name : name;   // the program's own layers
    if (Number.isInteger(q.color) && q.color >= 1 && q.color <= 255) l.color = q.color;
    if (typeof q.lt === 'string' && Object.hasOwn(LINETYPES, q.lt)) l.lt = q.lt;
    if (WEIGHTS.includes(q.w)) l.w = q.w;
    if (typeof q.plot === 'boolean') l.plot = q.plot;
    l.style = word(q.style, 80, l.style);
  }
  return out;
}
export function sameNames(set) {
  const seen = new Set(), out = new Set();
  for (const k of KINDS) { const n = set.layers[k.id].name.toUpperCase(); if (seen.has(n)) out.add(set.layers[k.id].name); seen.add(n); }
  return [...out];
}
/** The layers as they are written: { list: [{ name, color, lt, w, plot, style }], of: Map(kind → its layer) }, one for each name. */
export function layersOfSet(set) {
  const by = new Map(), of = new Map();
  for (const k of KINDS) { const l = set.layers[k.id], n = l.name.toUpperCase(); if (!by.has(n)) by.set(n, l); of.set(k.id, by.get(n)); }
  return { list: [...by.values()], of };
}

const MAX_FILE = 100000;
export const setFile = (set, title = '') => JSON.stringify({ detailcraft: 'cad-layers', title: String(title).slice(0, 80), ...cleanSet(set) }, null, 1) + '\n';
export function readSetFile(text) {
  if (typeof text !== 'string' || text.length > MAX_FILE) return null;
  try { const x = JSON.parse(text.replace(/^\uFEFF/, '')); return x && x.detailcraft === 'cad-layers' && x.v === 1 && x.layers && typeof x.layers === 'object' && !Array.isArray(x.layers) ? cleanSet(x) : null; } catch { return null; }
}
