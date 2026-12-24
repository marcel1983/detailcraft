/* SPDX-License-Identifier: Apache-2.0 */
/**
 * roll-set.js — what a project says of the drawings of its rolled members: `curves` and `offsets` among its dimension settings (dim-style.js CURVE_DEFAULTS) and its own words
 * on tolerance, sheetSetup.rollNote (sheet-state.js). No DOM.
 *
 *   usesRollSet(state) → does it say any of them? Such a model is written as a newer file (model.js VERSION_CURVED): an older build would drop them without a word
 *   withoutRollSet(state) → the state without them, the given one untouched; null when it has none (older-copy.js)
 */
import { CURVE_DEFAULTS } from './dim-style.js';

const KEYS = Object.keys(CURVE_DEFAULTS), says = (o) => !!o && KEYS.some((k) => o[k] !== undefined);
export function usesRollSet(state) {
  const s = state?.sheetSetup;
  return !!s?.rollNote || says(s?.dims) || Object.values(s?.dimRules || {}).some(says) || (state?.sheetOpts || []).some((x) => says(x.dims));
}
const bare = (o) => { const out = Object.fromEntries(Object.entries(o).filter(([k]) => !KEYS.includes(k))); return Object.keys(out).length ? out : null; };
const put = (o, k, v) => { const { [k]: _, ...rest } = o; return v ? { ...rest, [k]: v } : rest; };
export function withoutRollSet(state) {
  if (!usesRollSet(state)) return null;
  const out = { ...state };
  if (state.sheetSetup) {
    let { rollNote, ...s } = state.sheetSetup;
    if (s.dims) s = put(s, 'dims', bare(s.dims));
    if (s.dimRules) { const r = Object.fromEntries(Object.entries(s.dimRules).map(([k, v]) => [k, bare(v)]).filter(([, v]) => v)); s = put(s, 'dimRules', Object.keys(r).length ? r : null); }
    if (Object.keys(s).some((k) => k !== 'v')) out.sheetSetup = s; else delete out.sheetSetup;
  }
  if (state.sheetOpts) { const l = state.sheetOpts.map((x) => (says(x.dims) ? put(x, 'dims', bare(x.dims)) : x)); out.sheetOpts = l; }
  return out;
}
