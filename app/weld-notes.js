/* SPDX-License-Identifier: Apache-2.0 */
/**
 * weld-notes.js — the filler metal of the shop welds in the notes of an assembly's sheet (the word 'filler' of sheet-says.js). No DOM.
 *   fillerNotes({ state, built, marks }, row) → [text]     the one most of its welds have, then those that differ by the marks they join, then those nobody said; [] when nothing was said of any
 * The welds made on site are on other sheets and in the weld report; nothing is said of them here.
 */
import { onSite, kindText } from './weld-list.js';
import { fillerOf } from './weld-filler.js';
import { sizeText, dimStyle } from './dim-style.js';
import { t } from './i18n.js';

const BY = new WeakMap();   // the shop welds of each assembly, once for a model as it stands
function weldsOf(built, marks) {
  const had = BY.get(built); if (had?.marks === marks) return had.by; const by = new Map();
  for (const w of built.welds) if (!onSite(w, marks)) { const k = marks.asmOf.get(w.between[1]); if (!by.has(k)) by.set(k, []); by.get(k).push(w); }
  BY.set(built, { marks, by }); return by;
}
export function fillerNotes({ state, built, marks }, row) {
  if (!state.weldQc) return []; const by = weldsOf(built, marks), unit = dimStyle().units === 'ftin' ? '' : ' mm';
  const sets = row.ids.map((id) => {
    const count = new Map(); for (const w of by.get(id) || []) { const name = fillerOf(state, { hand: w.hand, conn: w.conn, asm: id }, { field: false, kind: w.kind }).name, l = count.get(name) || count.set(name, { n: 0, at: new Set() }).get(name); l.n++; l.at.add([...new Set(w.between)].map((q) => marks.partMark.get(q) || '').filter(Boolean).join(' + ') + ' (' + kindText(w.kind).toLowerCase() + (w.size > 0 ? ' ' + sizeText(w.size) + unit : '') + ')'); }
    return count;
  }), one = (c) => JSON.stringify([...c].map(([k, v]) => [k, [...v.at].sort()]).sort((a, b) => (a[0] < b[0] ? -1 : 1))), first = sets[0]; if (!first || !sets.some((c) => [...c.keys()].some(Boolean))) return [];
  if (sets.some((c) => one(c) !== one(first))) return [t('wfill.sheet.mixed')];
  const named = [...first].filter(([k]) => k).sort((a, b) => b[1].n - a[1].n || (a[0] < b[0] ? -1 : 1)), rest = first.get(''), alone = named.length === 1 && !rest;
  return [t(alone ? 'wfill.sheet.one' : 'wfill.sheet.note', { name: named[0][0] }), ...named.slice(1).map(([name, v]) => t('wfill.sheet.other', { name, what: [...v.at].join('; ') })), ...(rest ? [t('wfill.sheet.unset', { what: [...rest.at].join('; ') })] : [])];
}
