/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — marks and codes only; cover-list.js words them */
/**
 * cover/marks.js — the marks of the sheets of roofs, walls and decks: RS1, WS1, DK1. Sheets that are ordered and delivered alike have one mark, wherever they lie. No DOM.
 *
 *   coverMarks(state, built) → { rows, of }        over all the surfaces of the job (built.covers, cover-build.js), whatever is asked for of it. Kept while they are the same
 *     rows   [{ mark, prefix, form, shape: its name, own, t, label, finish, colour, len, wide, ripped, cuts: [[u0, u1, s0, s1]], site, metre, ids: [piece ids] }]    by prefix and number
 *              len: as it is ordered        wide: how wide it is, after ripping        cuts: what is taken out of its edges, from its own lower left corner        site: its end is not square, so it is cut on site
 *     of     Map(piece id → mark)         piece id: pieceId(made, piece), 'l1.12.2': surface, column, row
 *   keptCovers(state, built, sheets) → the records for state.keptMarks (kept-marks.js) of the marks on these drawings (cover-sheet.js `coverMarks`), 'cover:RS1'. An issued mark stays; null = all of them
 *   movesIssued(state, id) → has a drawing of this surface been issued: then a new start line gives its sheets other numbers of column, and the person is asked first
 *
 * A shape by the assistant (shapes.js isProfile) may be changed while it is in use: a sheet that is folded otherwise is another one, though it has the same length. When all the sheets of an issued mark were changed so, they keep it,
 * as every piece does (kept-marks.js, 2): that is a revision of the same drawing.
 *
 * A hole that is cut on site (`siteHole`) does not make another mark: that sheet is ordered and delivered whole.
 */
import { claimKept, printOf } from '../kept-marks.js';
import { shapeOf, isProfile } from './shapes.js';

export const PREFIX = Object.freeze({ roof: 'RS', wall: 'WS', deck: 'DK' });
export const pieceId = (made, p) => made.id + '.' + p.key;
const ORDER = Object.values(PREFIX), r1 = (v) => Math.round(v * 10) / 10 + 0, r0 = (v) => Math.round(v) + 0, byWord = new Intl.Collator('en', { numeric: true }).compare;

/** What the sheet is as it is ordered. */
function kindOf(made, p, own) {
  const { w, shape: s } = made, shape = shapeOf(w.shape, own);
  return { prefix: PREFIX[made.kind], shape: shape?.name || '', own: w.shape, cover: r1(made.shape.cover), ...(isProfile(s) ? { folds: [s.form, s.pitch, s.depth, s.top ?? null, s.base ?? null, s.lapped ?? null, s.sideLap ?? null, s.legs || null, ...(s.form === 'seam' ? [s.seam] : [])] } : {}), t: made.t ?? null, label: w.label || '', finish: w.finish || '', colour: w.colour || '', len: r1(p.order), wide: r1(p.wide), ripped: p.wide < made.shape.cover - 0.5, metre: made.metre,
    cuts: p.notches.filter((h) => !h.site).map((h) => [h.u0 - p.u0, h.u1 - p.u0, h.s0 - p.s0, h.s1 - p.s0].map(r0)).sort((a, b) => a[2] - b[2] || a[0] - b[0]), site: !!p.site };
}
/** What makes two of them the same. */
const formOf = (k) => JSON.stringify([k.prefix, k.own, k.cover, k.t, k.label, k.finish, k.colour, k.len, k.wide, k.cuts, k.site ? 1 : 0, k.metre === null ? null : Math.round(k.metre * 1000), ...(k.folds ? [k.folds] : [])]);

const KEPT = new WeakMap();
export function coverMarks(state, built) {
  const covers = built?.covers; if (!covers?.size) return { rows: [], of: new Map() };
  const had = KEPT.get(covers); if (had && had.kept === state.keptMarks && had.own === state.coverShapes) return had.out;
  const by = new Map(), of = new Map();
  for (const made of covers.values()) for (const p of made.laid.pieces) { const k = kindOf(made, p, state.coverShapes), form = formOf(k), q = by.get(form); if (q) q.ids.push(pieceId(made, p)); else by.set(form, { ...k, form, ids: [pieceId(made, p)] }); }
  // whole sheets first, then the ripped ones, then those with something cut out; the longest first
  const list = [...by.values()].sort((a, b) => ORDER.indexOf(a.prefix) - ORDER.indexOf(b.prefix) || byWord(a.shape, b.shape) || (a.t ?? 99) - (b.t ?? 99) || byWord(a.finish + '|' + a.colour, b.finish + '|' + b.colour) || (a.cuts.length || a.site ? 1 : 0) - (b.cuts.length || b.site ? 1 : 0) || a.ripped - b.ripped || b.len - a.len || b.wide - a.wide || (a.form < b.form ? -1 : 1));
  const groups = new Map(list.map((k) => [{ print: printOf(k.form), ids: k.ids, phase: 1, letters: k.prefix }, k])), { marks, taken } = claimKept([...groups.keys()], state.keptMarks, 'cover'), next = {};
  for (const [g, k] of groups) { let m = marks.get(g); if (!m) do m = k.prefix + (next[k.prefix] = (next[k.prefix] || 0) + 1); while (taken.has(m)); k.mark = m; for (const id of k.ids) of.set(id, m); }
  const out = { rows: list.sort((a, b) => ORDER.indexOf(a.prefix) - ORDER.indexOf(b.prefix) || byWord(a.mark, b.mark)), of };
  KEPT.set(covers, { kept: state.keptMarks, own: state.coverShapes, out }); return out;
}

export function keptCovers(state, built, sheets = null) {
  const want = sheets && new Set(sheets.flatMap((s) => s.coverMarks || [])); if (want && !want.size) return [];
  return coverMarks(state, built).rows.filter((k) => !want || want.has(k.mark)).map((k) => ({ id: 'cover:' + k.mark, m: k.mark, p: 1, s: printOf(k.form), ids: [...k.ids] }));
}
export const isCoverMark = (k) => String(k?.id).startsWith('cover:');
export const movesIssued = (state, id) => (state.issues || []).some((x) => x.sheet === 'cover:' + id || x.sheet?.startsWith('cover:' + id + ':'));
