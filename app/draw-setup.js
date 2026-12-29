/* SPDX-License-Identifier: Apache-2.0 */
/**
 * draw-setup.js — the drawing setup as a whole: every setting that decides what the sheets look like, so a project can keep it (state.sheetSetup) and two
 * people get the same sheets from one file. No DOM, no state of its own.
 *
 *   SETUP_KEYS         the settings it is made of, as detailcraft.js readSettings names them; sheet-state.js drawOptions puts the project's over the browser's
 *   setupOf(settings)  → those of `settings`, every one said, for tx.setSheetSetup
 *   NO_SETUP           the same keys, all null: tx.setSheetSetup(NO_SETUP) takes the setup out of the project and leaves the rest (dimRules, fields …)
 *   hasSetup(state)    → 'all' the project keeps every one · 'some' (its sheet size, say, or not every dimension setting) · 'none'
 *   patchFor(state, k, v, was) → what a setting changed to v changes in the project, or null when it is the browser's. For `dims` only what differs from `was`,
 *                      the dimensions in force before, and only what the project says itself
 *   browserDims(state, own, v, was) → the dimensions to keep in the browser (own: its present ones) when v is not the project's: what the project says is not copied there
 *   cleanNest(o)       → a valid set of cut list settings: with shop splices on, the assembly drawings tell them, so they are a part of the setup
 */
import { DIM_DEFAULTS, cleanDims } from './dim-style.js';

export const NEST_DEFAULTS = Object.freeze({ stock: [6000, 12000], kerf: 3, trim: 0, keep: 500, sheet: Object.freeze([3000, 1500]) });
export function cleanNest(o) {
  const st = (Array.isArray(o?.stock) ? o.stock : []).map(Number).filter((x) => x >= 100 && x <= 30000).slice(0, 8);
  const nb = (x, lo, hi, d) => (Number.isFinite(Number(x)) && Number(x) >= lo && Number(x) <= hi ? Number(x) : d);
  const sh = (Array.isArray(o?.sheet) ? o.sheet : []).map(Number), ownSheet = sh.length === 2 && sh.every((x) => x >= 100 && x <= 30000) && sh.join() !== NEST_DEFAULTS.sheet.join();   // the plate sheets of the cut list; said only when it is another size
  return { stock: st.length ? st : [...NEST_DEFAULTS.stock], kerf: nb(o?.kerf, 0, 20, 3), trim: nb(o?.trim, 0, 500, 0), keep: nb(o?.keep, 0, 30000, 500),
    stockBy: typeof o?.stockBy === 'string' ? o.stockBy.slice(0, 300) : '',
    splice: o?.splice === true, spliceMin: nb(o?.spliceMin, 100, 10000, 1000), spliceGap: nb(o?.spliceGap, 0, 20, 0), spliceNot: typeof o?.spliceNot === 'string' ? o.spliceNot.slice(0, 200) : '', ...(ownSheet ? { sheet: sh } : {}) };
}

export const SETUP_KEYS = Object.freeze(['paper', 'block', 'asmDims', 'layout', 'sections', 'below', 'approval', 'places', 'nest', 'dims']);
export const NO_SETUP = Object.freeze(Object.fromEntries(SETUP_KEYS.map((k) => [k, null])));
export function setupOf(s) {
  return { paper: s.paper, block: s.block, asmDims: s.asmDims, layout: s.layout, sections: !!s.sections, below: !!s.below, approval: !!s.approval, places: !!s.places, nest: cleanNest(s.nest), dims: cleanDims(s.dims) };
}
export function hasSetup(state) {
  const s = state?.sheetSetup, n = SETUP_KEYS.filter((k) => s?.[k] !== undefined).length;
  return n === SETUP_KEYS.length && Object.keys(DIM_DEFAULTS).every((k) => s.dims[k] !== undefined) ? 'all' : n ? 'some' : 'none';
}
export function patchFor(state, k, v, was) {
  const mine = SETUP_KEYS.includes(k) ? state?.sheetSetup?.[k] : undefined;
  if (mine === undefined) return null;
  if (k !== 'dims') return { [k]: v };
  const moved = movedDims(v, was);
  return Object.keys(moved).some((q) => !Object.hasOwn(mine, q)) ? null : { dims: { ...mine, ...moved } };   // null: one the project says nothing of
}
const movedDims = (v, was) => { const a = cleanDims(was), b = cleanDims(v); return Object.fromEntries(Object.entries(b).filter(([k, x]) => x !== a[k])); };
export const browserDims = (state, own, v, was) => (state?.sheetSetup?.dims ? cleanDims({ ...own, ...movedDims(v, was) }) : v);
