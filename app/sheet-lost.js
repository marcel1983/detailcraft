/* SPDX-License-Identifier: Apache-2.0 */
/**
 * sheet-lost.js — what a person put on the drawings and has nowhere to be drawn now, of every kind. No DOM.
 *
 *   A sheet that is made says itself what found nothing to hold on to on it: sheet.orphans (sheet-finish.js) and sheet.adjust.lost, the keys of the dimensions
 *   moved, hidden or added. Here is the rest, that no sheet can say:
 *   strays({ state, marks, built, ids, shop }) → { annots, dimEdits, sheetEdits, userViews }: the records whose sheet is not there. ids: Set of the sheets of
 *       that window; shop: the part drawings' window (its records are those of 'shop:' and 'parts:'), else the drawing set's. A sheet's own paper and scale
 *       (sheetOpts) are no content and are not looked at, nor what is on an approval sheet while the project makes none
 *   shopIds(state, marks) → the ids the part drawings can have, where the sheets themselves are not at hand
 *   lostOn(sheet, state) → { notes, welds, moves, dims, views }: how many of each kind this sheet leaves out. welds: symbols changed on it whose weld is gone or
 *       says something else now
 *   partsOf(key, marks, record) → the marks of the parts a changed mark or weld symbol is about, also when they are gone
 *   nameOf(sheet id) → the name in it, for a sentence
 */
import { sheetOf, onOf } from './sheet-anchor.js';
import { homeless } from './user-views.js';
import { KIT } from './drawings.js';
import { t } from './i18n.js';

/** What a mark or weld symbol of a sheet is about, by its key: the marks of its parts; those it had (rec.names, sheet-anchor.js rehome) when one is gone. */
export function partsOf(key, marks, rec = null) {
  if (!/^(mark|weld)\|/.test(key)) return key.split('|')[2] || key;   // a level, a hole
  const ids = (key.split('|')[2] || '').replace(/#\d+$/, '').split('+').filter(Boolean), now = ids.map((id) => marks?.partMark.get(id));
  return now.every(Boolean) ? now.join(' – ') : rec?.names || now.map((m) => m || t('lost.part')).join(' – ');
}
const LISTS = ['annots', 'dimEdits', 'sheetEdits'];
const isShop = (id) => /^(shop|parts):/.test(id);
export const nameOf = (id) => String(id).replace(/^[a-z]+:/, '').replace(/~.*$/, '');

export function shopIds(state, marks) {
  return new Set([...marks.parts.map((r) => 'shop:' + r.mark), ...(state.partSheets || []).map((r) => 'parts:' + r.id)]);
}
export function strays({ state, marks, built, ids, shop }) {
  const cx = { state, marks, built, kit: KIT }, approval = [...ids].some((id) => id.startsWith('approval:')), at = (id) => ids.has(id) || (shop && ids.has(id.replace(/:[tr]\d+$/, '')));
  const out = Object.fromEntries(LISTS.map((k) => [k, (state[k] || []).filter((x) => { const id = sheetOf(x, marks); return isShop(id) === !!shop && !at(id) && (approval || !id.startsWith('approval:')); })]));
  out.userViews = (state.userViews || []).filter((v) => v.on && isShop(v.on) === !!shop && (homeless(v, cx) || !(ids.has(sheetOf(onOf(v), marks)) || /^(views|approval):/.test(v.on))));
  return out;
}

export const changedWeld = (e) => e.kind === 'weld' && !!(e.over || e.tail || e.ends || e.hide);
export function lostOn(sheet, state) {
  const o = sheet.orphans || [], rec = new Map((state.sheetEdits || []).map((e) => [e.id, e])), mine = [...new Set(o.filter((x) => x.list === 'sheetEdits').map((x) => x.id))].filter((id) => rec.has(id));
  const welds = mine.filter((id) => changedWeld(rec.get(id))).length;
  return { notes: o.filter((x) => x.list === 'annots').length, welds, moves: mine.length - welds, dims: sheet.adjust?.lost?.length || 0, views: new Set(o.filter((x) => x.list === 'userViews').map((x) => x.id)).size };
}
