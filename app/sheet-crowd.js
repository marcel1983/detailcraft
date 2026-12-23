/* SPDX-License-Identifier: Apache-2.0 */
/**
 * sheet-crowd.js — whether a plan or an elevation is too full for its paper: how many of its words are printed over other words. The sheet itself stays as it is;
 * the drawings window says it beside the list of papers (part-sheets-ui.js). No DOM.
 *   crowd(sheet) → how many words are on others, 0 for any other kind of sheet and for a few that touch
 */
import { KIT } from './drawings.js';

const KINDS = new Set(['plan', 'elevation', 'approval']), FEW = 3, TOUCH = 0.35;   // mm two words may share: letters do not fill their box
const DONE = new WeakMap();
export function crowd(s) {
  if (!s || !KINDS.has(s.kind)) return 0; if (DONE.has(s)) return DONE.get(s);
  const l = s.items.filter((i) => i.k === 'text' && i.s.trim()).map((i) => { const b = KIT.textBox(i.s, i.x, i.y, i.h, i); return { x0: b.x0 + TOUCH, x1: b.x1 - TOUCH, y0: b.y0 + TOUCH, y1: b.y1 - TOUCH }; }).sort((a, b) => a.x0 - b.x0), on = new Set();
  for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length && l[j].x0 < l[i].x1; j++) if (l[i].y0 < l[j].y1 && l[j].y0 < l[i].y1) { on.add(i); on.add(j); }
  const n = on.size > FEW ? on.size : 0; DONE.set(s, n); return n;
}
