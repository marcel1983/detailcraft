/* SPDX-License-Identifier: Apache-2.0 */
/**
 * shell-ui.js — the properties panel of a rolled, conical or twisted plate (shell.js): what it is, its flat size, how true its pattern is, how hard it is to form,
 * and where its sizes are changed.
 *   shellBlock(m, part, tr) → [element]   for member-props-ui.js
 */
import { el } from './ui-util.js';
import { lenText } from './dim-style.js';
import { formedLines } from './shell-sheet.js';
import { isGenTag } from './gen-kinds.js';

export function shellBlock(m, part, tr, built = null) {
  const V = part?.shell; if (!V) return [];
  return [el('div', { className: 'dc-block', dataset: { shell: '' } }, el('p', { className: 'dc-sub' }, tr('shell.ui.title')),
    el('ul', { className: 'dc-list' }, ...[...formedLines(part, (built?.welds || []).find((w) => w.hand && w.between[0] === part.id && w.between[1] === part.id)), tr('shell.ui.flat', { l: lenText(V.L), w: lenText(V.w), a: (V.area / 1e6).toFixed(3) })].map((q) => el('li', {}, q))),
    el('p', { className: 'dc-note' }, tr(m.gen && isGenTag(m.gen) ? 'shell.ui.form' : 'shell.ui.loose')))];
}
