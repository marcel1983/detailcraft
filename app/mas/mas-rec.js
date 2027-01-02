/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — geometry and refusal codes only; the app words them (mas-words.js) */
/**
 * mas/mas-rec.js — a wall laid by pieces, of block or brick: its record, read strictly. Pure: no DOM, no words. Millimetres. In a list of its own, state.masonry.
 * Courses, pieces and cuts are worked out each time (mas-lay.js) and never stored. Its body is that of a generic wall: bodyOf gives the view that the functions of gwall.js take.
 *
 *   { id 'i<n>', phase, no, name?, a: [x, y], b: [x, y], side?: 'left' | 'right', z0, z1,
 *     piece: { key?, l, h, t, cells?, cell?: [along, across], from? }, joint, head, bond: 'running' | 'stack', start: 'a' | 'b' | number, open?, waste?: { pieces, mortar }, mortar?, way? }
 *     a, b, side, z0, z1, open, no, name   as in gwall.js. It is straight and its top is level
 *     piece   l, h, t of the piece itself, without joints. key: of the list (mas-pieces.js), only while the sizes are those of the list. from: the paper that a typed size came from
 *     joint   lies under each course; head stands between two pieces
 *     start   the end at which course 1 begins with a whole piece; a number: how far from a one of its whole pieces begins
 *     waste   percent, of the pieces and of the mortar. Not there: nothing is added        mortar   litres for 1 m²; only when somebody typed it
 *     way     what the wall is detailed by besides its pieces: 'confined', with conf (confined-rec.js). WAYS has who reads each: a wall with another is refused, and the file with it (model.js)
 *
 *   checkMasonry(x) → { ok, w } | { why, vars }     untrusted; w without id and phase        cleanMasonry(x) → w | null        patchMasonry(w, patch) → as checkMasonry; null takes a field away
 *   mostOf(w) → how many pieces it has at most; all walls of a project together: LIMITS.total        roomFor(list, w, but) → is there room for it beside those, without the one with the id `but`
 *   usesMasonry(state)          must the file say so: there is such a wall, or a rule of the clash check that is written names them
 *   bodyOf(w)                   for gwall.js and gwall-edit.js        moveMasonry(w, f, flipped) → w somewhere else; flipped: f is a mirror. Start and openings are counted from a, so they stay
 *   fromGeneric(g, piece, o) → { ok, w, was: its thickness } | { why, vars }        of a generic wall, without its number. o: other fields of the record
 *   numberedMasonry(w, list) → w with a number that none of the list has
 *   numbersFor(got, list) → Map(wall of got → its number beside those of the list), rising as their own did; empty when none is confined: of two that cross the lower number has the castillo (confined-place.js), so a copy keeps who that is
 */
import { checkGeneric, moveGeneric, numberedGeneric } from '../gwall.js';
import { sameSizes, jointOf } from './mas-pieces.js';
import { checkConfined } from './confined-rec.js';   // castillos and dalas

export const LIMITS = Object.freeze({ walls: 1000, pieces: 200000, total: 1000000, l0: 50, l1: 1000, h0: 30, h1: 500, t0: 50, t1: 600, joint0: 3, joint1: 30, cells: 4, waste: 50, mortar: 200, from: 120 });
/** The letter of the marks of bars in such a wall: that of no other kind in KIND_LETTER (rc/schedule.js), nor that of the footings. */
export const MASONRY_LETTER = 'M';
/** way → { check(x) → { ok, more: fields of the record } | { why, vars } }. Bars in the cells ('cells') are not read yet. */
export const WAYS = { confined: { check: checkConfined } };
const r3 = (v) => Math.round(v * 1000) / 1000 + 0, no = (why, vars = {}) => ({ why, vars }), isNum = (v) => typeof v === 'number' && Number.isFinite(v), within = (v, lo, hi) => isNum(v) && v >= lo - 1e-9 && v <= hi + 1e-9, given = (v) => v !== undefined && v !== null;

function cleanPiece(p) {
  const L = LIMITS; if (!p || typeof p !== 'object' || !within(p.l, L.l0, L.l1) || !within(p.h, L.h0, L.h1) || !within(p.t, L.t0, L.t1)) return null;
  const q = { l: r3(p.l), h: r3(p.h), t: r3(p.t) }, c = p.cell, from = typeof p.from === 'string' ? p.from.replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, ' ').trim().slice(0, L.from).trim() : '';
  return { ...(sameSizes({ ...q, key: p.key }) ? { key: p.key } : {}), ...q, ...(Number.isInteger(p.cells) && p.cells >= 0 && p.cells <= L.cells ? { cells: p.cells } : {}), ...(Array.isArray(c) && c.length === 2 && c.every((v) => isNum(v) && v > 0) && c[0] < q.l && c[1] < q.t ? { cell: [r3(c[0]), r3(c[1])] } : {}), ...(from ? { from } : {}) };
}

/** What gwall.js takes: a wall as thick as its piece. */
export const bodyOf = (w) => ({ type: 'masonry', ...(w.no ? { no: w.no } : {}), ...(w.name ? { name: w.name } : {}), a: w.a, b: w.b, ...(w.side ? { side: w.side } : {}), z0: w.z0, z1: w.z1, t: w.piece.t, ...(w.open?.length ? { open: w.open } : {}) });

export const mostOf = (w) => (Math.ceil(Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]) / (w.piece.l + w.head)) + 1) * Math.ceil((w.z1 - w.z0) / (w.piece.h + w.joint));
export const roomFor = (list, w, but = null) => list.reduce((n, x) => n + (x.id === but ? 0 : mostOf(x)), mostOf(w)) <= LIMITS.total;

export function checkMasonry(x) {
  if (!x || typeof x !== 'object') return no('what');
  const way = given(x.way) ? (typeof x.way === 'string' && Object.hasOwn(WAYS, x.way) ? WAYS[x.way].check(x) : no('way')) : given(x.conf) || given(x.cells) ? no('way') : { ok: true };
  if (!way.ok) return way;
  if (given(x.rise) && x.rise !== 0) return no('curved');
  if (given(x.tops)) return no('sloped');
  const L = LIMITS, piece = cleanPiece(x.piece); if (!piece) return no('piece', { l0: L.l0, l1: L.l1, h0: L.h0, h1: L.h1, t0: L.t0, t1: L.t1 });
  const usual = jointOf(piece), joint = given(x.joint) ? x.joint : usual, head = given(x.head) ? x.head : usual; if (![joint, head].every((v) => within(v, L.joint0, L.joint1))) return no('joint', { min: L.joint0, max: L.joint1 });
  const body = checkGeneric({ ...bodyOf({ ...x, piece, open: null }), ...(given(x.open) ? { open: x.open } : {}) }); if (!body.ok) return body;
  const { no: n, name, a, b, side, z0, z1, open } = body.w, M = piece.l + head, most = mostOf({ a, b, z0, z1, piece, joint, head }); if (most > L.pieces) return no('pieces', { n: L.pieces });
  const start = x.start === 'b' ? 'b' : isNum(x.start) && Math.abs(x.start) < 1e7 ? r3(x.start >= 0 && x.start <= M ? x.start : ((x.start % M) + M) % M) : 'a';   // the joints come back every l + head
  const part = (v) => (given(v) ? v : 0), W = given(x.waste) ? [part(x.waste.pieces), part(x.waste.mortar)] : [0, 0]; if (!W.every((v) => within(v, 0, L.waste))) return no('waste', { max: L.waste });
  if (given(x.mortar) && !(isNum(x.mortar) && r3(x.mortar) > 0 && x.mortar <= L.mortar)) return no('mortar', { max: L.mortar });
  return { ok: true, w: { ...(n ? { no: n } : {}), ...(name ? { name } : {}), a, b, ...(side ? { side } : {}), z0, z1, piece, joint: r3(joint), head: r3(head), bond: x.bond === 'stack' ? 'stack' : 'running', start, ...(open ? { open } : {}), ...(W[0] || W[1] ? { waste: { pieces: r3(W[0]), mortar: r3(W[1]) } } : {}), ...(given(x.mortar) ? { mortar: r3(x.mortar) } : {}), ...(given(x.way) ? { way: x.way, ...way.more } : {}) } };
}
export function cleanMasonry(x) { const r = checkMasonry(x); return r.ok ? r.w : null; }
export const patchMasonry = (w, patch) => checkMasonry({ ...w, ...patch });

export const usesMasonry = (s) => !!(s?.masonry?.length || s?.clashRules?.some((r) => r.a === 'masonry' || r.b === 'masonry'));

export const moveMasonry = (w, f, flipped = false) => moveGeneric(w, f, flipped);
export function fromGeneric(g, piece, o = {}) {
  const { a, b, side, z0, z1, open, name, rise, tops } = g, r = checkMasonry({ a, b, side, z0, z1, open, name, rise, tops, piece, ...o });
  return r.ok ? { ...r, was: g.t } : r;
}
export const numberedMasonry = (w, list = []) => numberedGeneric(w, list);
export function numbersFor(got = [], list = []) {
  const out = new Map(); if (!got.some((w) => w.way === 'confined')) return out;
  const taken = new Set(list.map((w) => w.no)); let most = Math.max(0, ...list.map((w) => w.no || 0)), last = 0;
  for (const w of [...got].sort((a, b) => (a.no || 0) - (b.no || 0))) { const n = w.no > last && !taken.has(w.no) ? w.no : Math.max(most, last) + 1; out.set(w, n); last = n; most = Math.max(most, n); }
  return out;
}
