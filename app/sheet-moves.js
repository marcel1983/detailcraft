/* SPDX-License-Identifier: Apache-2.0 */
/**
 * sheet-moves.js — marks, weld symbols and views moved or hidden on a sheet (state.sheetEdits, sheet-state.js). No DOM.
 *
 *   moveMarks(sheet, ctx)   step 3 of the finish (sheet-context.js). sheet.S.marks lists what can move: { key, kind, id, view, tip, items? }, key being
 *       the `mk` of its items (a label, its leader and arrow, or a whole weld symbol) and tip the paper point it names
 *   moveViews(sheet, ctx)   step 4: records of kind 'view', key = the view's id (S.views, or the `vw` of items without a frame); shiftView of sheet-finish.js
 *       takes along all that belongs to it
 *   Both read ctx.recs.sheetEdits.get(sheet.id); a key that is not on the sheet goes to orphan(sheet, 'sheetEdits', id, 'view' | 'mark').
 *       They may take items away: the dimensions are done by then. Nothing is moved yet.
 */
export function moveMarks(sheet, ctx) {}
export function moveViews(sheet, ctx) {}
