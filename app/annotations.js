/* SPDX-License-Identifier: Apache-2.0 */
/**
 * annotations.js — the notes, leaders, weld symbols and lines a person puts on a sheet (state.annots, sheet-state.js). No DOM.
 *
 *   drawAnnots(sheet, ctx)   step 5 of the finish (sheet-context.js), after the views are where they go and before the hash. It draws the records
 *       ctx.recs.annots.get(sheet.id) on sheet.S, each inside S.inView(record.view) so its items carry the view, and:
 *         finds each anchor with resolveAnchor(anchor, record.view, S.views, ctx); one that is not found goes to orphan(sheet, 'annots', id, why), undrawn;
 *         gives each note a region 'note:<id>' (S.region) and a print under the same key (S.prints.set), so an issue keeps it and a new or changed
 *         one is clouded (model.js cleanIssue and drawings.js revisionClouds read those keys).
 *       Nothing is drawn yet.
 */
export function drawAnnots(sheet, ctx) {}
