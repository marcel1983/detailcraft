/* SPDX-License-Identifier: Apache-2.0 */
/**
 * sheet-says.js — what else a project's sheets say, each thing behind a word of its own, so that a sheet that was issued stays as it is until its project asks for more. No DOM.
 * The words are in state.sheetSetup (sheet-state.js) and count only with the sheets written the newer way (sheet-gen.js); without it they are kept and do nothing.
 *
 *   sheetSetup.says       the words, in the order of SAYS; absent: none
 *   sheetSetup.north      true north, degrees clockwise from the top of a plan, 0 to under 360, to a tenth; absent: not said
 *   sheetSetup.heights    'bottom': the heights of a beam's sheet go from its bottom flange; absent: from the top one
 *   sheetSetup.siteSpare  percent more of each size in the list of site bolts, 0 to 20; absent: 2
 *
 *   SAYS                  every word a file may have. BUILT: those this version can draw
 *   says(state, word)     do the sheets of the project say it
 *   cleanSays(o) → {…}    those four keys of an untrusted setup, only what is valid; what is not is left out, never turned into something else
 *   usesSays(state)       has any of them: model.js writes file version 23
 *   usesFace(state)       has a word that a version which knows only those of file version 23 would drop: model.js writes 27
 *   saysFiller(state)     has the word that came with file version 38
 *   withoutSays(state)    the state without them, the given one untouched; null when it has none (older-copy.js)
 *   unbuilt(state)        the words the project's sheets say and this version cannot draw: they would come out other than they were issued
 *   newSetup(setup)       the setup of a model made in this browser: the newer way, with every word there is
 */
import { SHEET_GEN, sheetGenOn } from './sheet-gen.js';

export const SAYS = Object.freeze(['dir', 'end', 'face', 'tos', 'spots', 'side', 'typ', 'cc', 'one', 'names', 'paint', 'filler']);
export const BUILT = Object.freeze(['dir', 'end', 'face', 'tos', 'spots', 'side', 'typ', 'cc', 'one', 'names', 'paint', 'filler']);
const KEYS = ['says', 'north', 'heights', 'siteSpare'];

export const says = (state, word) => sheetGenOn(state) && Array.isArray(state.sheetSetup.says) && state.sheetSetup.says.includes(word);
export function cleanSays(o) {
  const list = Array.isArray(o?.says) ? SAYS.filter((w) => o.says.includes(w)) : [], out = list.length ? { says: list } : {};
  if (typeof o?.north === 'number' && o.north >= 0 && o.north < 360) out.north = Math.round(o.north * 10) % 3600 / 10 + 0;
  if (o?.heights === 'bottom') out.heights = 'bottom';
  if (Number.isInteger(o?.siteSpare) && o.siteSpare >= 0 && o.siteSpare <= 20) out.siteSpare = o.siteSpare + 0;
  return out;
}
export const usesSays = (state) => KEYS.some((k) => state?.sheetSetup?.[k] !== undefined);
export const usesFace = (state) => Array.isArray(state?.sheetSetup?.says) && state.sheetSetup.says.includes('face');
/** The same of file version 38 (model.js VERSION_FILLER). */
export const saysFiller = (state) => Array.isArray(state?.sheetSetup?.says) && state.sheetSetup.says.includes('filler');
export function withoutSays(state) {
  if (!usesSays(state)) return null;
  const out = { ...state }, s = Object.fromEntries(Object.entries(state.sheetSetup).filter(([k]) => !KEYS.includes(k)));
  if (Object.keys(s).some((k) => k !== 'v')) out.sheetSetup = s; else delete out.sheetSetup;
  return out;
}
export const unbuilt = (state) => (sheetGenOn(state) && Array.isArray(state.sheetSetup.says) ? state.sheetSetup.says.filter((w) => !BUILT.includes(w)) : []);
export const newSetup = (setup) => ({ v: 1, ...setup, sheetGen: SHEET_GEN, planConcrete: true, says: [...BUILT] });
