/* SPDX-License-Identifier: Apache-2.0 */
/**
 * mas/mas-pieces.js — the pieces that are offered for a wall of block or brick. No DOM. Every size can be typed over; what is not here is typed whole.
 *
 *   PIECES     [{ key, t, h, l (mm, of the piece itself), cells?, joint, proposal }]     proposal: the sizes come from one published table, and change from maker to maker: to be verified on site
 *   piecesIn(units) → the same, those that are usual with those units first ('ftin' or 'mm')
 *   pieceOf(key) → the `piece` of a wall's record, or null        jointOf(piece) → the joint that goes with it in a new wall
 *   sameSizes(piece) → are its sizes those that the list has under its key         toVerify(piece) → is it a proposal that nobody changed
 */
const IN = 25.4;
/**
 * US block: the nominal size less one joint of 3/8 in., so 8 x 8 x 16 in. is 7 5/8 x 7 5/8 x 15 5/8. The joint: TMS 602-16 article 3.3 B.2, and the US Veterans Affairs master specification,
 * section 04 20 00. The sizes themselves are the same in two published dimension tables of US block; no maker is named here.
 */
const us = (n) => ({ key: 'us' + n, t: (n - 3 / 8) * IN, h: 7.625 * IN, l: 15.625 * IN, cells: 2, joint: 0.375 * IN, proposal: false });
/** The others: one published table each, or sources that do not agree. */
const own = (key, t, h, l) => ({ key, t, h, l, joint: 10, proposal: true });
export const PIECES = Object.freeze([own('block15', 143, 194, 397), own('block20', 194, 194, 397), own('block12', 120, 200, 400), own('tabique', 120, 60, 240), own('tabicon', 140, 100, 280), own('multi', 120, 120, 240), us(6), us(8), us(10), us(12)].map((p) => Object.freeze(p)));

const isUs = (p) => p.key.startsWith('us'), find = (key) => PIECES.find((p) => p.key === key) || null;
export const piecesIn = (units) => (units === 'ftin' ? [...PIECES.filter(isUs), ...PIECES.filter((p) => !isUs(p))] : [...PIECES]);
export function pieceOf(key) { const p = find(key); return p && { key: p.key, l: p.l, h: p.h, t: p.t, ...(p.cells ? { cells: p.cells } : {}) }; }
export const jointOf = (piece) => find(piece?.key)?.joint ?? 10;
export function sameSizes(piece) { const p = find(piece?.key); return !!p && ['l', 'h', 't'].every((k) => Math.abs(p[k] - piece[k]) < 0.001); }
export const toVerify = (piece) => sameSizes(piece) && find(piece.key).proposal;
