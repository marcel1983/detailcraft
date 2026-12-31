/* SPDX-License-Identifier: Apache-2.0 */
/**
 * sheet-state.js — what a person adds to or changes on the drawing sheets, as the model file keeps it: the records' shapes and
 * their cleaners. No DOM. Everything here is untrusted (a file, a colleague's edit), so each cleaner builds a new record field by field.
 *
 * Every key is absent when there is nothing in it, and a model without any of them draws exactly as before.
 *
 *   state.annots      [{ id 'n12', sheet, own?, view?, kind, anchor?, ends?, off?, pts?, text?, h?, bold?, align?, box?, wrap?, w?, dash?, weld?, last? }]
 *                     kind: note | leader | weld | line | rect | cloud | circle. off, pts: paper mm from the anchor. wrap: the width a text
 *                     breaks at. last: where it was drawn last (paper mm), to find an orphan again.
 *   state.sheetEdits  [{ id, sheet, own?, kind: view|mark|weld, key, d?, hide?, tail?, ends?, over?, was?, names? }]   names: the marks its parts had, once one is gone. key: an item's `mk` for a mark or
 *                     a weld, its `vw` for a view (drawings.js sheetBuilder). over: a WELD drawn instead; was: the weldForm it was made over.
 *   state.sheetOpts   [{ id, sheet, own?, paper?, scale?, dims?, asmDims?, layout?, sections?, below?, fields? }]   one sheet's own settings.
 *                     scale: { views, depth, width, sections, ends, details }, 1:n each (sheet-context.js sheetScale). dims: only the keys that differ.
 *   state.userViews   [{ id 'v4', kind: section|detail|saved, name, src: { sheet, own?, view }, on, onOwn?, line?, dir?, depth?, c?, r?, shape?, frame?, scale?, auto?, off?, at? }]
 *                     on: the sheet it is drawn on (null: a sheet of its own).
 *   state.partSheets  [{ id 'y3', number, parts: [part id, '' for a cell left empty], forms?: { part id: print of its form }, moved?: [part id], movedRev?: { part id: revision }, paper?, cols? }]
 *   state.sheetSetup  { v: 1, paper?, block?, dims?, asmDims?, layout?, sections?, below?, approval?, places?, nest?, fields?, values?, logo?, title?, dimRules?, pack?, memberWelds?, rollNote?, planConcrete?, sheetGen?, says?, north?, heights?, siteSpare? }   sheetGen: 2 = the sheets are written the newer way, 3 = the lists of bars too (sheet-gen.js) · planConcrete: true = the concrete is drawn on the general plans, the project's only · the four after it: what else the sheets say (sheet-says.js)
 *                     the project's own; it wins over the settings of the browser (drawOptions).
 *
 *   ANCHOR = { t:'part', part, mark, p:[x,u,v], from:'start'|'end', asm:[..], sig? } | { t:'view', view, m:[a,b] } | { t:'grid', x, y, z } | { t:'paper', at:[x,y] }
 *            resolved by sheet-anchor.js.
 *   WELD   = { arrow: SIDE|null, other: SIDE|null, around?, field?, stagger?, tail? }
 *
 *   own: the id of the sheet's main part (sheet.own). A mark changes when the model is renumbered; the part's id does not, so
 *   sheet-anchor.js sheetOf finds the sheet by `own`, and by `sheet` only when that part is gone.
 *
 *   SHEET_LISTS                 the lists: { prefix? , max, clean(x) → the record or null }. model.js reads them, tx.setSheetRecord writes them,
 *                               live.js sends them. A list with a prefix has ids from tx.nextId; in the others the id says what the record is about
 *   SHEET_KEYS                  their names
 *   usesSheets(state)           has any of them: the file is then written as model.js VERSION_SHEETS, which an older build refuses, instead of
 *                               dropping the notes when it saves. sheetSetup alone does not: it changes how sheets look and no content is lost
 *   recordId(list, x)          the id a record of one of the lists without a prefix has, also when nothing is left in it
 *   recId(sheet, own, …rest)    the id of a record about one thing of a sheet, the same after the sheet's mark changes
 *   drawOptions(state, settings) the settings a set is drawn with: the browser's, under what sheetSetup says
 */
import { cleanDims, saidCurves } from './dim-style.js';
import { isPaperKey } from './paper.js';
import { SETUP_KEYS, cleanNest } from './draw-setup.js';
import { cleanSays } from './sheet-says.js';
import { GENS } from './sheet-gen.js';

export const ANNOT_KINDS = ['note', 'leader', 'weld', 'line', 'rect', 'cloud', 'circle'];
export const WELD_TYPES = ['fillet', 'square', 'v', 'bevel', 'u', 'j', 'flare-v', 'flare-bevel', 'plug', 'spot', 'seam', 'back', 'backing', 'surfacing'];
export const SCALE_KEYS = ['views', 'depth', 'width', 'sections', 'ends', 'details'];
const ID = /^[\w.:-]{1,80}$/, KEY = /^[\w-]{1,40}$/, HEX = /^[0-9A-F]{8}$/;

const r2 = (v) => Math.round(v * 100) / 100 + 0;
const words = (v, n) => (typeof v === 'string' || typeof v === 'number' ? String(v).replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, n) : '');
const lines = (v, n) => (typeof v === 'string' ? v.replace(/\r\n?/g, '\n').replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, ' ').slice(0, n) : '');
const num = (v, lo, hi) => (typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi ? r2(v) : null);
const vec = (v, n, max = 1e7) => (Array.isArray(v) && v.length === n && v.every((q) => typeof q === 'number' && Number.isFinite(q) && Math.abs(q) <= max) ? v.map(r2) : null);
const oneOf = (v, list) => (list.includes(v) ? v : null);
const list = (v, max, fn) => (Array.isArray(v) ? v.slice(0, max).map(fn).filter((x) => x !== null && x !== undefined) : []);
const isObj = (o) => !!o && typeof o === 'object' && !Array.isArray(o);
/** The entries of `o` that say something. */
const said = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== null && v !== undefined && v !== '' && v !== false && !(Array.isArray(v) && !v.length)));

/** The id a record about one thing of a sheet has: by the main part where the sheet has one, so two sheets that swap marks keep their own. */
export const recId = (sheet, own, ...rest) => { const q = /^(assembly|shop):[^:]*(:.*)?$/.exec(sheet); return [own && q ? q[1] + '~' + own + (q[2] || '') : sheet, ...rest].join('|'); };
const place = (x) => { const sheet = words(x.sheet, 120), own = typeof x.own === 'string' && ID.test(x.own) ? x.own : ''; const piece = own ? words(x.piece, 60) : ''; return sheet ? { sheet, ...(own ? { own } : {}), ...(piece ? { piece } : {}) } : null; };

export function cleanAnchor(a) {
  if (!isObj(a)) return null;
  if (a.t === 'part') {
    const p = vec(a.p, 3), asm = vec(a.asm, 3);
    if (!ID.test(a.part) || !p || !asm) return null;
    return { t: 'part', part: a.part, mark: words(a.mark, 30), p, from: a.from === 'end' ? 'end' : 'start', asm, ...(words(a.piece, 60) ? { piece: words(a.piece, 60) } : {}), ...(HEX.test(a.sig) ? { sig: a.sig } : {}) };
  }
  if (a.t === 'view') { const view = words(a.view, 80), m = vec(a.m, 2); return view && m ? { t: 'view', view, m } : null; }
  if (a.t === 'grid') { const x = words(a.x, 8), y = words(a.y, 8), z = num(a.z ?? 0, -1e7, 1e7); return (x || y) && z !== null ? { t: 'grid', ...(typeof a.g === 'string' && /^a\d{1,20}$/.test(a.g) ? { g: a.g } : {}), ...said({ x, y }), z } : null; }
  if (a.t === 'paper') { const at = vec(a.at, 2, 5000); return at ? { t: 'paper', at } : null; }
  return null;
}

function cleanSide(s) {
  if (!isObj(s) || !WELD_TYPES.includes(s.type)) return null;
  const mm = (v) => num(v, 0.01, 1e5);
  return { type: s.type, ...said({ size: mm(s.size), size2: mm(s.size2), length: mm(s.length), pitch: mm(s.pitch), count: Number.isInteger(s.count) ? num(s.count, 1, 9999) : null, angle: num(s.angle, 1, 180), root: num(s.root, 0, 100), S: mm(s.S), E: mm(s.E),
    contour: oneOf(s.contour, ['flush', 'convex', 'concave']), finish: oneOf(s.finish, ['C', 'G', 'H', 'M', 'P', 'R', 'U']) }) };
}
export function cleanWeld(w) {
  if (!isObj(w)) return null;
  const arrow = cleanSide(w.arrow), other = cleanSide(w.other);
  return arrow || other || words(w.tail, 80) ? { arrow, other, ...said({ around: w.around === true, field: w.field === true, stagger: w.stagger === true, tail: words(w.tail, 80) }) } : null;
}

function cleanAnnot(x) {
  if (!isObj(x) || !ANNOT_KINDS.includes(x.kind)) return null;
  const at = place(x), anchor = cleanAnchor(x.anchor), pts = list(x.pts, 400, (p) => vec(p, 2, 5000)), text = lines(x.text, 4000), weld = cleanWeld(x.weld);
  if (!at || (['note', 'leader'].includes(x.kind) && !text.trim()) || (x.kind === 'weld' && !weld) || (['line', 'cloud'].includes(x.kind) && pts.length < 2) || (['rect', 'circle'].includes(x.kind) && !pts.length)) return null;
  return { ...at, kind: x.kind, ...said({ view: words(x.view, 80), anchor, ends: list(x.ends, 20, cleanAnchor), off: vec(x.off, 2, 5000), pts, text, h: num(x.h, 1, 30), bold: x.bold === true,
    align: oneOf(x.align, ['left', 'center', 'right']), box: x.box === true, wrap: num(x.wrap, 5, 2000), w: num(x.w, 0.05, 2), dash: list(x.dash, 6, (v) => num(v, 0.1, 100)), weld, last: vec(x.last, 2, 5000) }) };
}

function cleanSheetEdit(x) {
  const at = isObj(x) && place(x), key = isObj(x) ? words(x.key, 300) : '';
  if (!at || !key || !['view', 'mark', 'weld'].includes(x.kind)) return null;
  const d = vec(x.d, 2, 5000), over = x.kind === 'weld' ? cleanWeld(x.over) : null;
  const out = said({ d: d && (d[0] || d[1]) ? d : null, hide: x.hide === true, tail: x.kind === 'weld' ? words(x.tail, 80) : '', ends: x.kind === 'weld' ? list(x.ends, 20, cleanAnchor) : [], over, was: over ? words(x.was, 600) : '' });
  return Object.keys(out).length ? { id: recId(at.sheet, at.own, x.kind, key), ...at, ...(at.own && typeof x.old === 'string' && ID.test(x.old) ? { old: x.old } : {}), kind: x.kind, key, ...out, ...said({ names: words(x.names, 120) }) } : null;
}

/** Dimension settings with only the keys `o` gives (dim-style.js cleanDims says what each may be). */
export function someDims(o) {
  if (!isObj(o)) return null;
  const all = cleanDims(o), out = {};
  for (const k of Object.keys(all)) if (Object.hasOwn(o, k) && (all[k] === o[k] || all[k] === Number(o[k]))) out[k] = all[k];
  Object.assign(out, saidCurves(o));
  return Object.keys(out).length ? out : null;
}
const texts = (o, max) => { const out = {}; if (isObj(o)) for (const [k, v] of Object.entries(o).slice(0, 60)) { const s = KEY.test(k) && k !== '__proto__' ? words(v, max) : ''; if (s) out[k] = s; } return Object.keys(out).length ? out : null; };
const flag = (v) => (typeof v === 'boolean' ? v : null);
/** What a sheet and the project can both say. Unlike the rest, a switch that is off is kept: it can turn off what the settings turn on. */
const drawing = (o) => Object.fromEntries(Object.entries({ paper: isPaperKey(o.paper) ? o.paper : null, dims: someDims(o.dims), asmDims: oneOf(o.asmDims, ['all', 'plates', 'locate']), layout: oneOf(o.layout, ['standard', 'stacked']), sections: flag(o.sections), below: flag(o.below) }).filter(([, v]) => v !== null));

function cleanSheetOpts(x) {
  const at = isObj(x) && place(x);
  if (!at) return null;
  const scale = {};
  if (isObj(x.scale)) for (const k of SCALE_KEYS) { const n = num(x.scale[k], 0.5, 10000); if (n !== null) scale[k] = n; }
  const fields = texts(x.fields, 200), out = { ...drawing(x), ...(Object.keys(scale).length ? { scale } : {}), ...(fields ? { fields } : {}) };
  return Object.keys(out).length ? { id: recId(at.sheet, at.own), ...at, ...out } : null;
}

function cleanUserView(x) {
  if (!isObj(x) || !['section', 'detail', 'saved'].includes(x.kind)) return null;
  const from = isObj(x.src) && place(x.src), name = words(x.name, 40), line = list(x.line, 2, cleanAnchor), c = cleanAnchor(x.c), f = isObj(x.frame) ? x.frame : null;
  const frame = f && [f.o, f.R, f.U, f.N].every((v) => vec(v, 3)) && vec(f.win, 4) ? { o: vec(f.o, 3), ...Object.fromEntries(['R', 'U', 'N'].map((k) => [k, f[k].map((v) => Math.round(v * 1e6) / 1e6)])), win: vec(f.win, 4), ...Object.fromEntries(['near', 'far'].map((k) => [k, num(f[k], -1e7, 1e7)]).filter(([, v]) => v !== null)) } : null;
  if (!name || (x.kind === 'section' && (!from || line.length !== 2)) || (x.kind === 'detail' && (!from || !c || num(x.r, 1, 1e6) === null)) || (x.kind === 'saved' && !frame)) return null;
  const on = words(x.on, 120) || null;
  return { kind: x.kind, name, ...(from ? { src: { ...from, view: words(x.src.view, 80) } } : {}), on, ...said({ onOwn: on && ID.test(x.onOwn) ? x.onOwn : '', onPiece: on && ID.test(x.onOwn) ? words(x.onPiece, 60) : '', line, dir: x.dir === 1 || x.dir === -1 ? x.dir : null, depth: num(x.depth, 1, 1e7), c, r: num(x.r, 1, 1e6), shape: oneOf(x.shape, ['circle', 'rect']), frame, scale: num(x.scale, 0.5, 10000), auto: x.kind === 'detail' ? num(x.auto, 0.5, 10000) : null, off: x.kind === 'detail' ? vec(x.off, 2, 1e6) : null, at: vec(x.at, 2, 5000) }) };
}

function cleanPartSheet(x) {
  if (!isObj(x)) return null;
  const seen = new Set(), parts = list(x.parts, 60, (v) => (v === '' ? '' : typeof v === 'string' && ID.test(v) && !seen.has(v) && seen.add(v) ? v : null)), number = words(x.number, 30);
  const forms = isObj(x.forms) ? Object.fromEntries(parts.filter((id) => id && Object.hasOwn(x.forms, id) && /^[0-9A-F]{16}$/.test(x.forms[id])).map((id) => [id, x.forms[id]])) : {};
  const moved = Array.isArray(x.moved) ? parts.filter((id) => id && x.moved.includes(id)) : [], revs = isObj(x.movedRev) ? Object.fromEntries(moved.filter((id) => Object.hasOwn(x.movedRev, id) && words(x.movedRev[id], 10)).map((id) => [id, words(x.movedRev[id], 10)])) : {};
  return seen.size && number ? { number, parts, ...(Object.keys(forms).length ? { forms } : {}), ...(Object.keys(revs).length ? { movedRev: revs } : {}), ...said({ moved, paper: isPaperKey(x.paper) ? x.paper : null, cols: Number.isInteger(x.cols) ? num(x.cols, 1, 12) : null }) } : null;
}

/** The project's title block: a table in mm whose cells may span rows and columns. A cell outside it, or over another one, is left out. */
function cleanLayout(o) {
  if (!isObj(o)) return null;
  const mm = (v) => num(v, 1, 1000), cols = list(o.cols, 24, mm), rows = list(o.rows, 40, mm), taken = new Set();
  if (!cols.length || !rows.length) return null;
  const cells = list(o.cells, 400, (c) => {
    if (!isObj(c) || !['field', 'text', 'logo', 'revisions', 'sign', 'blank'].includes(c.kind)) return null;
    const [r, k, rs, cs] = [c.r, c.c, c.rs ?? 1, c.cs ?? 1];
    if (![r, k, rs, cs].every(Number.isInteger) || r < 0 || k < 0 || rs < 1 || cs < 1 || r + rs > rows.length || k + cs > cols.length) return null;
    const own = []; for (let i = r; i < r + rs; i++) for (let j = k; j < k + cs; j++) own.push(i + ',' + j);
    if (own.some((q) => taken.has(q))) return null;
    own.forEach((q) => taken.add(q));
    return { r, c: k, rs, cs, kind: c.kind, ...said({ field: words(c.field, 48), label: words(c.label, 60), text: lines(c.text, 400), h: num(c.h, 1, 30), bold: c.bold === true, align: oneOf(c.align, ['left', 'center', 'right']) }) };
  });
  return cells.length ? { place: o.place === 'side' ? 'side' : 'corner', cols, rows, cells } : null;
}

/** What a kind of part or sheet may have of its own (dim-rules.js): dimension settings, asmDims, where a row counts from and its least space. */
function cleanRules(o) {
  const out = {};
  if (isObj(o)) for (const [k, v] of Object.entries(o).slice(0, 40)) {
    if (!KEY.test(k) || k === '__proto__' || !isObj(v)) continue;
    const q = { ...someDims(v), ...said({ asmDims: oneOf(v.asmDims, ['all', 'plates', 'locate']), ord: oneOf(v.ord, ['start', 'end', 'center']), minGap: num(v.minGap, 0, 50) }) };
    if (Object.keys(q).length) out[k] = q;
  }
  return Object.keys(out).length ? out : null;
}
function cleanPack(o) {
  if (!isObj(o)) return null;
  const out = said({ kinds: list(o.kinds, 10, (k) => (typeof k === 'string' && KEY.test(k) ? k : null)), maxSize: vec(o.maxSize, 2, 1e5), minScale: num(o.minScale, 0.5, 1000), perSheet: Number.isInteger(o.perSheet) ? num(o.perSheet, 1, 60) : null, order: oneOf(o.order, ['mark', 'thickness', 'profile', 'size']) });
  for (const k of ['on', 'sameScale', 'group']) if (typeof o[k] === 'boolean') out[k] = o[k];
  return Object.keys(out).length ? out : null;
}
export function cleanSetup(o) {
  if (!isObj(o)) return null;
  const g = isObj(o.logo) ? o.logo : null, names = new Set();
  // approval, places and nest are only the project's: they add sheets, a table and the shop splices to the set (draw-setup.js)
  const rollNote = words(o.rollNote, 200), out = { ...drawing(o), ...Object.fromEntries(['approval', 'places'].filter((k) => flag(o[k]) !== null).map((k) => [k, o[k]])), ...(isObj(o.nest) ? { nest: cleanNest(o.nest) } : {}), ...(typeof o.block === 'string' && /^(side|corner|tpl:[\w-]{1,32})$/.test(o.block) ? { block: o.block } : {}), ...said({
    fields: list(o.fields, 60, (f) => { const key = isObj(f) ? words(f.key, 40) : ''; if (!KEY.test(key) || names.has(key)) return null; names.add(key); return { key, label: words(f.label, 60) || key, scope: f.scope === 'sheet' ? 'sheet' : 'project' }; }),
    values: texts(o.values, 400), logo: g && /^[\w-]{8,80}$/.test(g.hash) && vec(g.px, 2, 20000) ? { hash: g.hash, px: vec(g.px, 2, 20000), name: words(g.name, 120) } : null,
    title: cleanLayout(o.title), dimRules: cleanRules(o.dimRules), pack: cleanPack(o.pack) }), ...(typeof o.memberWelds === 'boolean' ? { memberWelds: o.memberWelds } : {}), ...(rollNote ? { rollNote } : {}), ...(o.planConcrete === true ? { planConcrete: true } : {}), ...(o.genericWalls === false ? { genericWalls: false } : {}), ...(GENS.includes(o.sheetGen) ? { sheetGen: o.sheetGen } : {}), ...cleanSays(o) };
  return Object.keys(out).length ? { v: 1, ...out } : null;
}

export const SHEET_LISTS = Object.freeze({
  annots: { prefix: 'n', max: 50000, clean: cleanAnnot },
  sheetEdits: { max: 50000, clean: cleanSheetEdit },
  sheetOpts: { max: 20000, clean: cleanSheetOpts },
  userViews: { prefix: 'v', max: 5000, clean: cleanUserView },
  partSheets: { prefix: 'y', max: 5000, clean: cleanPartSheet },
});
export const recordId = (list, x) => (list === 'sheetEdits' ? recId(words(x?.sheet, 120), x?.own, x?.kind, words(x?.key, 300)) : recId(words(x?.sheet, 120), x?.own));
export const SHEET_KEYS = Object.freeze(Object.keys(SHEET_LISTS));
export const usesSheets = (state) => SHEET_KEYS.some((k) => state?.[k]?.length);

export function drawOptions(state, settings) {
  const s = state?.sheetSetup;
  if (!s) return settings;
  const out = { ...settings };
  for (const k of SETUP_KEYS) if (k !== 'dims' && s[k] !== undefined) out[k] = s[k];
  if (s.dims) out.dims = { ...settings.dims, ...s.dims };
  return out;
}
