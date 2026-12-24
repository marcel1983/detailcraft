/* SPDX-License-Identifier: Apache-2.0 */
/**
 * roll-sheet.js — where the view of a piece as rolled goes (roll-view.js): in the room its drawing has left, when it is not much smaller there than on a sheet of its own; else on
 * a sheet that follows it, `shop:<mark>:r1` or `assembly:<mark>:r1`. No DOM. Paper mm.
 *
 *   pageOf(R, SHEET, corner) → { box, plan } on a sheet of its own; corner: { w, h } the room its title block takes, or null. plan: null when the paper is too small for it
 *   roomOf(R, boxes, area, page) → { box, plan } in the room left between `boxes`, or null: none good enough
 *   rolledShop(part, kit, SHEET, corner, notes) → { R, page } for a part drawing, or null for a part that is not rolled
 *   ROLLED     the letter and number a rolled view's own sheet has after its drawing's id · onPage(number) → that sheet's number
 */
import { freeRoom } from './freeroom.js';
import { dimStyle } from './dim-style.js';
import { planRolled, rolledOf } from './roll-view.js';

export const ROLLED = ':r1', onPage = (number) => number + ' R';
const WORSE = 2;   // how much smaller it may be beside the piece as cut than on a sheet of its own

export function pageOf(R, SHEET, corner) {
  const box = { x0: 18, y0: 14, x1: SHEET.w - 16, y1: SHEET.h - 33 }, foot = !corner ? null : { w: SHEET.w - corner.w - 24, h: corner.h };
  return { box, plan: planRolled(R, box.x1 - box.x0, box.y1 - box.y0, { least: 0, foot: foot && foot.w > 60 ? foot : foot && { w: 1, h: corner.h } }) };
}
export function roomOf(R, boxes, area, page) {
  const most = page.plan ? page.plan.n * WORSE : Infinity, at = (w, h) => (w < 90 || h < 60 ? null : planRolled(R, w - 4, h - 4, { letters: [2.8, 2.5, 2.2], column: false })), room = freeRoom(boxes, area, (w, h) => { const q = at(w, h); return q && q.n <= most ? 1e6 / q.n + 1e3 / (w * h) : 0; });
  return room && { box: { x0: room.x0 + 2, y0: room.y0 + 2, x1: room.x1 - 2, y1: room.y1 - 2 }, plan: at(room.x1 - room.x0, room.y1 - room.y0) };
}
export function rolledShop(part, kit, SHEET, corner, notes = []) {
  const R = part.curve && !part.rolled ? rolledOf({ part, offsets: dimStyle().offsets || 0, notes }, kit) : null;
  return R && { R, page: pageOf(R, SHEET, corner) };
}
