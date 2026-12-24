/* SPDX-License-Identifier: Apache-2.0 */
/**
 * slot-notes.js — what the drawings say of a connection's oversize and slotted holes and of how its bolts are tightened (conn-slots.js). No DOM.
 *
 *   tightWord(n) → 'slip critical' …, or ''                                    n: shTight, or a bolt's own `tight`
 *   slotWords(conn, built, marks, sizeText) → [text]                            one for each kind of hole in each piece, and one for the hardened washers beside the usual one
 *   slotKey(conn) → [] or [text]                                                two joints that differ in these are two details
 */
import { usesSlots, slotSettings } from './conn-slots.js';
import { t } from './i18n.js';

export const tightWord = (n) => (n > 0 && n < 4 ? t('app.conn.choice.shtight.' + n).toLowerCase() : '');
export const slotKey = (c) => (c.params && usesSlots(c) ? [slotSettings(c)] : []);
export function slotWords(c, built, marks, sizeText) {
  if (!c.params || !usesSlots(c)) return [];
  const by = new Map(), bolts = built.bolts.filter((b) => b.conn === c.id || b.also === c.id), out = [];
  for (const p of built.parts) for (const h of p.holes || []) {
    if (h.conn !== c.id || !h.sh) continue;
    const k = [h.sh, sizeText(h.d) + (h.slot ? ' × ' + sizeText(h.d + h.slot.run) : ''), marks.partMark.get(p.id) || ''].join('|'); by.set(k, (by.get(k) || 0) + 1);
  }
  for (const k of by.keys()) { const [sh, size, mark] = k.split('|'); out.push(t('slot.note.' + sh, { size, mark })); }
  const most = (f) => Math.max(0, ...bolts.map((b) => b[f] || 0));
  if (most('thick')) out.push(t('slot.note.thick')); else if (most('rounds')) out.push(t('slot.note.rounds'));
  if (bolts.some((b) => b.pack && (b.pack.head >= 8 || b.pack.nut >= 8)) && built.parts.some((p) => p.washer && p.conn === c.id)) out.push(t('slot.note.plate'));
  return out;
}
