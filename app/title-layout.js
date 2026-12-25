/* SPDX-License-Identifier: Apache-2.0 */
/**
 * title-layout.js — the project's own title block (state.sheetSetup.title and logo, sheet-state.js). No DOM.
 *
 *   drawTitle(S, paper, fields, ctx) → true when it drew the title block, or { tbHash }: 8 hex digits of what it says, kept with an issue; false leaves it to the built-in ones (drawings.js titleBlock and sideTitle,
 *       shop.js titleBlock). The last step of every sheet: nothing it draws counts as a change. S has P, T, C and items; paper is the sheet (paper.js
 *       withStrip: w, h, k, strip, key), whose room for the block is the built-in one's: 160 x 42 mm in the corner (180 x 54 on a part drawing), or the strip.
 *       fields: { title, subtitle, sheet, number, rev, date, scale, model, ref, project, client, drawn, status, revisions: [issue] } and, of a part, { mark, assembly,
 *       profile, material, length, quantity, weight, weightTotal }, every one a text. A sheet's own values: ctx.recs.sheetOpts.get(sheet id).fields; the sheet: fields.id.
 *       It draws none yet: it only keeps in S.cad where the title block starts among the items and what it says, for a CAD file (cad-sheet.js).
 */
export function drawTitle(S, paper, fields, ctx) { if (S.cad) Object.assign(S.cad, { titleAt: S.items.length, fields }); return false; }
