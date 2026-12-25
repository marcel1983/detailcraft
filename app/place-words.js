/* SPDX-License-Identifier: Apache-2.0 */
/**
 * place-words.js — a note of an assembly's sheet that is not the same for every piece with its mark: which piece has what, by the place it goes to (site-places.js). No DOM.
 * Every place is written, never "and 3 more": a direction or a face without paint that is left out is lost.
 *
 *   placeWords(X, row, wordOf) → [{ word, ids, at }]     X: { state, built, marks }; row.ids: the pieces of the mark; wordOf(id) → its words, '' for nothing to say.
 *                                                        The most pieces first; at: 'B/2 (+4000), C/2 (+4000)', the same place once with its number. One entry when they are all alike
 *   wordLines(groups) → [text]                           the lines of the note: the word by itself when the pieces are alike, else '2 at B/2 (+4000), C/2 (+4000): …' for each
 */
import { placeRows } from './site-places.js';
import { lenText } from './dim-style.js';
import { t } from './i18n.js';

const lv = (z) => (z >= 0 ? '+' : '') + lenText(z);
export function placeWords(X, row, wordOf) {
  const by = new Map();
  for (const id of row.ids) { const w = String(wordOf(id) ?? ''), g = by.get(w); if (g) g.push(id); else by.set(w, [id]); }
  return [...by].map(([word, ids]) => ({ word, ids, at: placeRows(X.state, X.built, ids, X.marks).map((r) => (r.pos ? r.pos + ' ' : '') + r.place + ' (' + (r.from === r.to ? lv(r.from) : lv(r.from) + ' / ' + lv(r.to)) + ')' + (r.count > 1 ? ' x' + r.count : '')).join(', ') }))
    .sort((a, b) => b.ids.length - a.ids.length);
}
export const wordLines = (groups) => (groups.length < 2 ? groups.map((g) => g.word) : groups.filter((g) => g.word).map((g) => t('sheet.says.at', { n: g.ids.length, places: g.at, what: g.word }))).filter(Boolean);
