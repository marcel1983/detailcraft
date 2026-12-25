/* SPDX-License-Identifier: Apache-2.0 */
/**
 * copy-clock.js — a copy taken from the shop's server knows its own way: which windows changed it and how often. So when a file is brought back it can be told for sure whether it was made from
 * another one that was joined before, or beside it; that two of them look alike says nothing (two people told to make the same change both make it). No DOM.
 *
 *   copyOf.w = { <window>: <changes> }      {} in a fresh copy. Each window that opens the file has a name drawn at random, and the file it writes says how many changes were made in it (model.js toJSON)
 *   cleanClock(x) → the clock, or null      a file without one (an older program made or saved it, or work put back after a crash) stays without: nothing sure can be said of it any more
 *   relation(w, j) → 'later'    all that is in j is, or was, in w: what w does not have was taken out in it
 *                    'kin'      they went apart after they had some changes in common      'other'  two copies, or two files of one, that never saw each other's changes
 *                    'unknown'  one of them has no clock
 *   newWindow() → a name
 */
const NAME = /^[0-9a-f]{12}$/, MOST = 4000;
export function cleanClock(x) {
  if (!x || typeof x !== 'object' || Array.isArray(x)) return null;
  const k = Object.keys(x); if (k.length > MOST || !k.every((n) => NAME.test(n) && Number.isSafeInteger(x[n]) && x[n] > 0)) return null;
  return Object.fromEntries(k.map((n) => [n, x[n]]));
}
export function relation(w, j) {
  if (!w || !j || !Object.keys(j).length) return 'unknown';   // something was joined of it, and it says that nothing was changed in it
  const names = Object.keys(j); return names.every((n) => (w[n] || 0) >= j[n]) ? 'later' : names.some((n) => w[n]) ? 'kin' : 'other';
}
export const newWindow = () => { const a = new Uint8Array(6); globalThis.crypto.getRandomValues(a); return [...a].map((v) => v.toString(16).padStart(2, '0')).join(''); };
/** The clock as a file says it now. mine: { name, from (the version of the model when it was opened) }, or null when nobody counted. */
export function clockNow(w, mine, version) { if (!w || !mine) return null; const n = version - mine.from; return n > 0 ? cleanClock({ ...w, [mine.name]: n }) : w; }
