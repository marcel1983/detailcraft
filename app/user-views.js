/* SPDX-License-Identifier: Apache-2.0 */
/**
 * user-views.js — the sections, details and saved views a person asks for (state.userViews, sheet-state.js). No DOM.
 *
 *   drawUserViews(sheet, ctx)   step 1 of the finish (sheet-context.js): draws ctx.recs.userViews.get(sheet.id) on this sheet and the cut lines and
 *       circles of ctx.recs.userCuts.get(sheet.id). It may only add items. Each view is drawn in S.inView('uv:<id>', …) with S.view('uv:<id>', …) and, for
 *       dimensions added on it, S.track.frame of the same name; then dimensions, notes, moves and clouds work in it as in any other
 *   extraSheets(ctx) → [sheet]   sheets for the views that go on none (recs.userViews.get('')), made with ctx.kit inside ctx.kit.withSheet: { id, kind,
 *       number 'D-01', title, scale, S }. They come after every other sheet, whose numbers count their place in the set
 *   Nothing is drawn yet.
 */
export function drawUserViews(sheet, ctx) {}
export function extraSheets(ctx) { return []; }
