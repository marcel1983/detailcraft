/* SPDX-License-Identifier: Apache-2.0 */
/**
 * rc-ties.js — what a person has to know about closed ties and stirrups with 135° hooks when a bending list is read: earlier versions
 * listed them too short, because each hook began before it had gone round the corner bar (rc/bars.js, closedTie). No DOM.
 *
 *   tieNotes(rb, barLabel, only) → [text]   rb = rcBuild's result; only = one element's id, or null for the whole structure.
 *     First the ties the program makes, with the most each size was short; those that cannot be bent; then those read from a file that are
 *     still short, and bars read from one that double back on themselves. Empty with none.
 *   barsWords({ w, d }) → which bars between the corners, in words
 *   unbendable(rb, barLabel, only) → text or ''   the second of these alone: an IFC file holds their impossible shape too
 */
import { earlierShort, hookMissing } from './rc/bars.js';
import { overbent } from './rc/loose.js';
import { t } from './i18n.js';

/** Bars between the corners of a column or a pedestal in words: { w: [1, 2], d: [1] } → 'along the width 1, 2; along the depth 1'. They are counted from a corner bar, without counting it. */
export const barsWords = (o) => ['w', 'd'].filter((s) => o[s]?.length).map((s) => t('bar2.tie.along-' + s, { list: o[s].join(', ') })).join('; ');   // i18n-ignore: numbers

export function unbendable(rb, barLabel = (n) => n, only = null) {
  const at = (rb?.items || []).filter(({ el, checks }) => (!only || el.id === only) && checks.some((c) => c.code === 'tie-bend')), most = 3;
  if (!at.length) return '';
  const list = at.slice(0, most).map(({ el }) => rb.labels.get(el.id) + ' (' + barLabel((el.stir || el.ties).bar) + ')');   // i18n-ignore: a name and a size
  return t('rc.tie.bend', { list: list.join(', ') + (at.length > most ? ' +' + (at.length - most) : '') });
}

export function tieNotes(rb, barLabel = (n) => n, only = null) {
  const out = [], short = new Map();
  for (const { el, res } of rb?.items || []) {
    if (only && el.id !== only) continue;
    for (const g of res.groups) if (g.shape === 'T' && g.role !== 'edge-tie') { const mm = Math.round(earlierShort(g.polys[0], g.rc)); if (mm > (short.get(g.bar) || 0)) short.set(g.bar, mm); }
  }   // a tie that was not short has both sides under 2.71 rc: its tails never fit, and its checks say so
  if (short.size) out.push(t('rc.tie.was', { list: [...short].map(([bar, mm]) => mm + ' mm (' + barLabel(bar) + ')').join(', ') }));   // i18n-ignore: a size and its millimetres
  const not = unbendable(rb, barLabel, only); if (not) out.push(not);
  if (only) return out;
  let n = 0, most = 0, twice = 0;
  for (const g of rb?.loose || []) for (const pts of g.polys) { const lack = hookMissing(g.shape, pts, g.rc); if (lack) { n++; most = Math.max(most, lack); } if (overbent(pts, g.rc)) twice++; }
  if (n) out.push(t('rc.tie.file', { n, mm: Math.max(1, Math.round(most)) }));
  if (twice) out.push(t('rc.bar.doubled', { n: twice }));
  return out;
}
