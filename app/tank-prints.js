/* SPDX-License-Identifier: Apache-2.0 */
/**
 * tank-prints.js — what the sheets of a tank show beside its form: the marks of its pieces, the symbols of its welds, how many pieces were changed by hand, the north. Two versions of a model with the same form can
 * still need their sheets again (cmp-shop.js). No DOM.
 *   tankPrints(S, g) → { general, shell, bottom, anchor (with chairs), openings (with openings), roof (with the steel of a roof) }, each { says, marks } as text to compare      S: { state, built, marks }, g: the entry of the tank
 *   tankAgain(A, B, was, now) → [[ 'general' | 'shell' | 'bottom' | 'anchor' | 'openings' | 'roof', 'changed' | 'remarked' ]] the sheets that are others though the form is the same
 */
import { changed, idOf, weldIn } from './gen-tank-sheet-kit.js';
import { weldFrom } from './weld-symbol.js';

/** The pieces and the welds each sheet draws, by the first letters of their keys in the form (gen-tank-shell.js, gen-tank-bottom.js, gen-tank-top.js). */
const SHELL = { p: /^(C|O\.)/, w: /^((S|J|T[AB]|G[AB])\d|O\.)/ }, CHAIR = /^Q/, ROOF = /^[XYZ]/;

export function tankPrints(S, g) {
  const id = idOf(S, g), weld = weldIn(S, g), hand = changed(S.state, g), keys = Object.keys(g.made?.m || {}), secs = [g.rec.top?.sec, g.rec.rings?.sec].filter(Boolean), own = (S.state.profiles || []).filter((p) => secs.includes(p.name));
  const side = (k, on, own) => (own ? CHAIR.test(k) : !CHAIR.test(k) && !ROOF.test(k) && on(k)), marks = (on, own) => keys.filter((k) => side(k, (q) => SHELL.p.test(q) === on, own)).map((k) => k + ' ' + (S.marks.partMark.get(id(k)) || '')).join();
  const welds = (on, own) => [...new Set(Object.keys(g.made?.w || {}).filter((k) => side(k, (q) => SHELL.w.test(q) === on, own)).map((k) => { const w = weld(k); return (k.startsWith('O.') ? k : k.replace(/\d.*$/, '')) + ' ' + (w ? JSON.stringify(weldFrom(w)) : ''); }))].sort().join();
  return { general: { says: JSON.stringify([S.state.sheetSetup?.north ?? null, hand, own]), marks: '' }, shell: { says: JSON.stringify([hand, own, welds(true)]), marks: marks(true) }, bottom: { says: welds(false), marks: marks(false) }, ...(g.rec.chairs ? { anchor: { says: JSON.stringify([hand, welds(false, true)]), marks: marks(false, true) } } : {}), ...(g.rec.open ? { openings: openingPrints() } : {}), ...(g.rec.roof ? { roof: roofPrints() } : {}) };
  function roofPrints() { const on = (l) => Object.keys(l || {}).filter((k) => ROOF.test(k)), first = new Map(); for (const k of on(g.made?.w)) { const q = k.replace(/\d.*$/, ''), w = weld(k); first.set(q + JSON.stringify(w ? weldFrom(w) : ''), 1); } return { says: JSON.stringify([hand, [...first.keys()].sort()]), marks: on(g.made?.m).map((k) => k + ' ' + (S.marks.partMark.get(id(k)) || '')).join() }; }
  function openingPrints() { const on = (l) => Object.keys(l || {}).filter((k) => k.startsWith('O.')); return { says: JSON.stringify([hand, on(g.made?.w).map((k) => { const w = weld(k); return k + ' ' + (w ? JSON.stringify(weldFrom(w)) : ''); }).sort().join()]), marks: on(g.made?.m).map((k) => k + ' ' + (S.marks.partMark.get(id(k)) || '')).join() }; }
}

export function tankAgain(A, B, was, now) {
  const a = tankPrints(A, was), b = tankPrints(B, now); return Object.keys(b).filter((k) => a[k]).flatMap((k) => (a[k].says !== b[k].says ? [[k, 'changed']] : a[k].marks !== b[k].marks ? [[k, 'remarked']] : []));
}
