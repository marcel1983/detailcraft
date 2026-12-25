/* SPDX-License-Identifier: Apache-2.0 */
/**
 * tank-prints.js — what the sheets of a tank show beside its form: the marks of its pieces, the symbols of its welds, how many pieces were changed by hand, the north. Two versions of a model with the same form can
 * still need their sheets again (cmp-shop.js). No DOM.
 *   tankPrints(S, g) → { general, shell, bottom }, each { says, marks } as text to compare      S: { state, built, marks }, g: the entry of the tank
 *   tankAgain(A, B, was, now) → [[ 'general' | 'shell' | 'bottom', 'changed' | 'remarked' ]] the sheets that are others though the form is the same
 */
import { changed, idOf, weldIn } from './gen-tank-sheet-kit.js';
import { weldFrom } from './weld-symbol.js';

/** The pieces and the welds each sheet draws, by the first letters of their keys in the form (gen-tank-shell.js, gen-tank-bottom.js, gen-tank-top.js). */
const SHELL = { p: /^C/, w: /^(S|J|T[AB]|G[AB])\d/ };

export function tankPrints(S, g) {
  const id = idOf(S, g), weld = weldIn(S, g), hand = changed(S.state, g), keys = Object.keys(g.made?.m || {}), secs = [g.rec.top?.sec, g.rec.rings?.sec].filter(Boolean), own = (S.state.profiles || []).filter((p) => secs.includes(p.name));
  const marks = (on) => keys.filter((k) => SHELL.p.test(k) === on).map((k) => k + ' ' + (S.marks.partMark.get(id(k)) || '')).join();
  const welds = (on) => [...new Set(Object.keys(g.made?.w || {}).filter((k) => SHELL.w.test(k) === on).map((k) => { const w = weld(k); return k.replace(/\d.*$/, '') + ' ' + (w ? JSON.stringify(weldFrom(w)) : ''); }))].sort().join();
  return { general: { says: JSON.stringify([S.state.sheetSetup?.north ?? null, hand, own]), marks: '' }, shell: { says: JSON.stringify([hand, own, welds(true)]), marks: marks(true) }, bottom: { says: welds(false), marks: marks(false) } };
}

export function tankAgain(A, B, was, now) {
  const a = tankPrints(A, was), b = tankPrints(B, now); return Object.keys(b).flatMap((k) => (a[k].says !== b[k].says ? [[k, 'changed']] : a[k].marks !== b[k].marks ? [[k, 'remarked']] : []));
}
