/* SPDX-License-Identifier: Apache-2.0 */
/**
 * rc-ties.js — what a person has to know about closed ties and stirrups with 135° hooks when a bending list is read: earlier versions
 * listed them too short, because each hook began before it had gone round the corner bar (rc/bars.js, closedTie). No DOM.
 *
 *   tieNotes(rb, barLabel, only) → [text]   rb = rcBuild's result; only = one element's id, or null for the whole structure.
 *     First the ties the program makes, with what each size was short; then those read from a file that still are. Empty with neither.
 */
import { earlierShort, hookMissing } from './rc/bars.js';
import { t } from './i18n.js';

export function tieNotes(rb, barLabel = (n) => n, only = null) {
  const out = [], short = new Map();
  for (const { el, res } of rb?.items || []) {
    if (only && el.id !== only) continue;
    for (const g of res.groups) if (g.shape === 'T') short.set(g.bar, Math.max(1, Math.round(earlierShort(g.rc))));
  }
  if (short.size) out.push(t('rc.tie.was', { list: [...short].map(([bar, mm]) => mm + ' mm (' + barLabel(bar) + ')').join(', ') }));   // i18n-ignore: a size and its millimetres
  if (only) return out;
  let n = 0, most = 0;
  for (const g of rb?.loose || []) for (const pts of g.polys) { const lack = hookMissing(g.shape, pts, g.rc); if (lack) { n++; most = Math.max(most, lack); } }
  if (n) out.push(t('rc.tie.file', { n, mm: Math.max(1, Math.round(most)) }));
  return out;
}
