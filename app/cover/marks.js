/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — marks and codes only; cover-list.js words them */
/**
 * cover/marks.js — the marks of the sheets of roofs, walls and decks: RS1, WS1, DK1, of their skylight sheets: SK1, of their trims: TR1, of the gutters of roofs and their downspouts: GU1, DS1, and of the pour stops of decks: PS1. Sheets that are ordered and delivered alike have one mark, wherever they lie. No DOM.
 *
 *   coverMarks(state, built) → { rows, of, trims, gutters?, downs?, stops? }        over all the surfaces of the job (built.covers, cover-build.js), whatever is asked for of it. Kept while they are the same
 *     rows   [{ mark, prefix, form, shape: its name, own, t, label, finish, colour, len, wide, ripped, cuts: [[u0, u1, s0, s1]], site, metre, ids: [piece ids] }]    by prefix and number
 *              len: as it is ordered        wide: how wide it is, after ripping        cuts: what is taken out of its edges, from its own lower left corner        site: its end is not square, so it is cut on site
 *              of a skylight sheet also sky: true and made: its material in words; its t, colour and metre are those of `sky` of the surface, and never those of the steel sheets
 *     of     Map(piece id → mark)         piece id: pieceId(made, piece), 'l1.12.2': surface, column, row; of a trim 'l1.t.ridge.1.3': surface, edge, run, piece
 *     trims  [{ mark, prefix, form, trim, name, legs, flat, hem, rib, cover, turn, t, label, finish, colour, stock, metre, ids }]      never among the rows, where whoever lists them looks for a length of sheet. Alike are those that are bent alike: how long their edge is does not count, for what is delivered is a piece of `stock`
 *     gutters [{ mark, prefix, form, edge, kind: 'box' | 'half' | 'k', sizes: { w, back, front, lip, foot }, legs, flat, t, label, finish, colour, stock, metre, ids }]      downs [{ mark, prefix, form, pipe: 'rect' | 'round', a, b, flat, t, …, ids }]      both absent when the job has no gutter. Alike is what is delivered alike: a piece of `stock`, wherever it goes. piece ids: 'l1.g.eave.1.3', 'l1.d.eave.1.2.1'
 *     stops  [{ mark, prefix, form, gauge, t, legs, flat, high, lip, leg, finish, stock, miter, metre, ids }]      absent when there is none. Alike by what they are bent to, whatever the length of the edge. piece ids: 'l1.t.c1.0.2', 'l1.t.h0.2.0.1'. Edges of bent plate are members and have the marks of the shop
 *   keptCovers(state, built, sheets) → the records for state.keptMarks (kept-marks.js) of the marks on these drawings (cover-sheet.js `coverMarks`), 'cover:RS1'. An issued mark stays; null = all of them
 *   issuesOf(state, id) → the issues of the drawings that show this surface        movesIssued(state, id) → has a drawing of this surface been issued: then a new start line gives its sheets other numbers of column, and the person is asked first
 *
 * A shape by the assistant (shapes.js isProfile) may be changed while it is in use: a sheet that is folded otherwise is another one, though it has the same length. When all the sheets of an issued mark were changed so, they keep it,
 * as every piece does (kept-marks.js, 2): that is a revision of the same drawing.
 *
 * A hole that is cut on site (`siteHole`) does not make another mark: that sheet is ordered and delivered whole.
 */
import { claimKept, printOf } from '../kept-marks.js';
import { shapeOf, isProfile } from './shapes.js';
import { TRIMS } from './trims.js';
import { roundOf } from './drains.js';
import { DECK, placeOfDeck } from './deck.js';

export const PREFIX = Object.freeze({ roof: 'RS', wall: 'WS', deck: 'DK' });
export const TRIM_PREFIX = 'TR', SKY_PREFIX = 'SK', GUTTER_PREFIX = 'GU', DOWN_PREFIX = 'DS', STOP_PREFIX = 'PS';   // of roofs and walls alike
export const pieceId = (made, p) => made.id + '.' + p.key;
const ORDER = [...Object.values(PREFIX), SKY_PREFIX], r1 = (v) => Math.round(v * 10) / 10 + 0, r0 = (v) => Math.round(v) + 0, byWord = new Intl.Collator('en', { numeric: true }).compare;

/** What the sheet is as it is ordered. */
function kindOf(made, p, own) {
  const { w, shape: s } = made, shape = shapeOf(w.shape, own);
  const own1 = p.sky ? { prefix: SKY_PREFIX, t: w.sky?.t ?? null, label: '', finish: '', colour: w.sky?.colour || '', metre: w.sky?.kg ?? null, sky: true, made: w.sky?.made || '' } : {};
  return { prefix: PREFIX[made.kind], shape: shape?.name || '', own: w.shape, cover: r1(made.shape.cover), ...(isProfile(s) ? { folds: [s.form, s.pitch, s.depth, s.top ?? null, s.base ?? null, s.lapped ?? null, s.sideLap ?? null, s.legs || null, ...(s.form === 'seam' ? [s.seam] : [])] } : {}), t: made.t ?? null, label: w.label || '', finish: w.finish || '', colour: w.colour || '', len: r1(p.order), wide: r1(p.wide), ripped: p.wide < made.shape.cover - 0.5, metre: made.metre,
    cuts: p.notches.filter((h) => !h.site).map((h) => [h.u0 - p.u0, h.u1 - p.u0, h.s0 - p.s0, h.s1 - p.s0].map(r0)).sort((a, b) => a[2] - b[2] || a[0] - b[0]), site: !!p.site, ...own1 };
}
/** What makes two of them the same. */
const formOf = (k) => JSON.stringify([k.prefix, k.own, k.cover, k.t, k.label, k.finish, k.colour, k.len, k.wide, k.cuts, k.site ? 1 : 0, k.metre === null ? null : Math.round(k.metre * 1000), ...(k.folds ? [k.folds] : []), ...(k.sky ? [['sky', k.made]] : [])]);   // a steel sheet says nothing new, or every issued mark would be lost

/** What a trim is as it is made. Angles to half a degree: nobody bends finer, and a wall that is a hair out of square is no other piece. */
function trimOf(q, made) { const { trim, name, hem, rib, cover, t, label, finish, colour, stock } = q, turn = rib ? Math.round(q.turn * 2) / 2 : null, legs = q.legs && q.legs.map(([l, a]) => [r1(l), Math.round(a * 2) / 2 + 0]), metre = q.metre; return { prefix: TRIM_PREFIX, form: JSON.stringify([TRIM_PREFIX, trim, legs, hem, t, label, finish, colour, stock, ...(rib ? [made.w.shape, cover, turn] : []), ...(q.back && name ? ['back'] : [])]), trim, name, legs, flat: q.flat, hem, rib, cover, turn, t, label, finish, colour, stock, metre, ids: [] }; }

/** What a gutter is as it is made, and what a downspout is. */
function gutterOf(g) { const { t, label, finish, colour, stock, metre } = g, sizes = { w: g.w, back: g.back, front: g.front, lip: g.lip, foot: g.foot }, legs = g.legs && g.legs.map(([l, a]) => [r1(l), Math.round(a * 2) / 2 + 0]); return { prefix: GUTTER_PREFIX, form: JSON.stringify([GUTTER_PREFIX, g.form, legs || [g.w, g.back, g.lip], t, label, finish, colour, stock]), edge: g.edge, kind: g.form, sizes, legs, flat: g.flat, t, label, finish, colour, stock, metre, ids: [] }; }
function downOf({ pipe: p, metre }) { const { a, b, t, label, finish, colour, stock } = p; return { prefix: DOWN_PREFIX, form: JSON.stringify([DOWN_PREFIX, p.form, a, b, t, label, finish, colour, stock]), pipe: p.form, a, b, flat: roundOf(p), t, label, finish, colour, stock, metre, ids: [] }; }

/** What a pour stop is as it is made. One without a gauge or an overhang is a piece of its own, for somebody has to say what it is. */
function stopOf(q) { const { gauge, t, flat, high, lip, leg, finish, stock, metre, miter } = q, legs = q.legs && q.legs.map(([l, a]) => [r1(l), a]); return { prefix: STOP_PREFIX, form: JSON.stringify([STOP_PREFIX, gauge, legs || [leg, high, lip, 'open'], finish, stock, miter]), gauge, t, legs, flat, high, lip, leg, finish, stock, miter, metre, ids: [] }; }

const KEPT = new WeakMap();
export function coverMarks(state, built) {
  const covers = built?.covers; if (!covers?.size) return { rows: [], of: new Map(), trims: [] };
  const had = KEPT.get(covers); if (had && had.kept === state.keptMarks && had.own === state.coverShapes && had.trims === state.trimShapes) return had.out;
  const by = new Map(), of = new Map();
  for (const made of covers.values()) for (const p of made.laid.pieces) { const k = kindOf(made, p, state.coverShapes), form = formOf(k), q = by.get(form); if (q) q.ids.push(pieceId(made, p)); else by.set(form, { ...k, form, ids: [pieceId(made, p)] }); }
  // whole sheets first, then the ripped ones, then those with something cut out; the longest first
  const list = [...by.values()].sort((a, b) => ORDER.indexOf(a.prefix) - ORDER.indexOf(b.prefix) || byWord(a.shape, b.shape) || (a.t ?? 99) - (b.t ?? 99) || byWord(a.finish + '|' + a.colour, b.finish + '|' + b.colour) || (a.cuts.length || a.site ? 1 : 0) - (b.cuts.length || b.site ? 1 : 0) || a.ripped - b.ripped || b.len - a.len || b.wide - a.wide || (a.form < b.form ? -1 : 1));
  const bent = new Map(); for (const made of covers.values()) for (const q of made.trims || []) { const k = trimOf(q, made), b = bent.get(k.form) || k; bent.set(k.form, b); for (let i = 1; i <= q.n; i++) b.ids.push(pieceId(made, { key: q.key + '.' + i })); }
  const kinds = Object.keys(TRIMS), at = (k) => { const i = kinds.indexOf(k.trim); return i < 0 ? kinds.length : i; }, trims = [...bent.values()].sort((a, b) => at(a) - at(b) || byWord(a.name, b.name) || (b.flat ?? 0) - (a.flat ?? 0) || (a.form < b.form ? -1 : 1));
  const round = new Map(), pipes = new Map(), add = (by, k, made, key, n) => { const q = by.get(k.form) || k; by.set(k.form, q); for (let i = 1; i <= n; i++) q.ids.push(pieceId(made, { key: key + '.' + i })); }; let wet = false;
  for (const made of covers.values()) for (const g of made.gutters || []) { wet = true; add(round, gutterOf(g), made, g.key, g.n); for (const d of g.downs) if (d.pieces) add(pipes, downOf(d), made, d.key, d.pieces); }
  const broad = (a, b) => b.flat - a.flat || (a.t ?? 99) - (b.t ?? 99) || byWord(a.finish + '|' + a.colour, b.finish + '|' + b.colour) || (a.form < b.form ? -1 : 1), gutters = [...round.values()].sort(broad), downs = [...pipes.values()].sort(broad);
  const edged = new Map(); for (const made of covers.values()) for (const q of made.stops || []) if (q.kind !== 'plate') add(edged, stopOf(q), made, q.key, q.n); const stops = [...edged.values()].sort((a, b) => (b.t ?? 99) - (a.t ?? 99) || (b.flat ?? 0) - (a.flat ?? 0) || byWord(a.finish, b.finish) || (a.form < b.form ? -1 : 1));
  const groups = new Map([...list, ...trims, ...gutters, ...downs, ...stops].map((k) => [{ print: printOf(k.form), ids: k.ids, phase: 1, letters: k.prefix }, k])), { marks, taken } = claimKept([...groups.keys()], state.keptMarks, 'cover'), next = {};
  for (const [g, k] of groups) { let m = marks.get(g); if (!m) do m = k.prefix + (next[k.prefix] = (next[k.prefix] || 0) + 1); while (taken.has(m)); k.mark = m; for (const id of k.ids) of.set(id, m); }
  const out = { rows: list.sort((a, b) => ORDER.indexOf(a.prefix) - ORDER.indexOf(b.prefix) || byWord(a.mark, b.mark)), of, trims: trims.sort((a, b) => byWord(a.mark, b.mark)), ...(wet ? { gutters: gutters.sort((a, b) => byWord(a.mark, b.mark)), downs: downs.sort((a, b) => byWord(a.mark, b.mark)) } : {}), ...(stops.length ? { stops: stops.sort((a, b) => byWord(a.mark, b.mark)) } : {}) };
  KEPT.set(covers, { kept: state.keptMarks, own: state.coverShapes, trims: state.trimShapes, out }); return out;
}

export function keptCovers(state, built, sheets = null) {
  const want = sheets && new Set(sheets.flatMap((s) => s.coverMarks || [])); if (want && !want.size) return [];
  const { rows, trims, gutters = [], downs = [], stops = [] } = coverMarks(state, built); return [...rows, ...trims, ...gutters, ...downs, ...stops].filter((k) => !want || want.has(k.mark)).map((k) => ({ id: 'cover:' + k.mark, m: k.mark, p: 1, s: printOf(k.form), ids: [...k.ids] }));
}
export const isCoverMark = (k) => String(k?.id).startsWith('cover:');
/** The issued drawings that show this surface. A level deck is on the plan of its floor, which goes by the first deck there: the floor is told by the height. */
export function issuesOf(state, id) {
  const L = (state.issues || []).filter((x) => /^(cover|deck):/.test(x.sheet || '')); if (!L.length) return []; const of = (x) => x.sheet.split(':'), list = state.covers || [], at = (k) => { const w = list.find((q) => q.id === k), p = w && placeOfDeck(state, w); return p ? p.plane.o[2] : null; }, z = at(id);
  return L.filter((x) => { const [what, k] = of(x); return k === id || (what === 'deck' && z !== null && (at(k) === null ? false : Math.abs(at(k) - z) <= DECK.level)); });
}
export const movesIssued = (state, id) => issuesOf(state, id).length > 0;
