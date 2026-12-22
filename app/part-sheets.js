/* SPDX-License-Identifier: Apache-2.0 */
/**
 * part-sheets.js — several small parts on one sheet (state.partSheets, sheet-state.js; sheetSetup.pack says which). No DOM.
 *
 *   packSheets(sheets, ctx) → the part drawings as they are issued. sheets: shop.js shopSet's, one per part mark; ctx.info what shopSet was called with. A packed
 *       sheet takes the place of its parts' own: { id 'parts:<id>', number, kind: 'shop', covers: [marks], partMarks: [marks], … } with the fields every sheet of
 *       shopSet has. issues.js planIssue stores `covers`, and revsByNumber gives each of those marks the sheet's revision (the KISS file asks by part mark).
 *       A sheet of its own is drawn with ctx.kit.sheetBuilder() inside ctx.kit.withSheet({ paper, block, office }) (ctx.info has them), and ctx.finish({ id, kind, S, scale, title(ctx, id), … }) gives it
 *       its notes, moves, hash, clouds and title block as every other: title draws it, ctx.kit.sheetTitle(S, { title, subtitle, number, plain, scale, model, ref, date, no, sheet }, revisions, hash)
 *       whichever block is in use. The sheets are given back as they came: nothing is packed yet.
 */
export function packSheets(sheets, ctx) { return sheets; }
