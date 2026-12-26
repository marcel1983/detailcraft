/* SPDX-License-Identifier: Apache-2.0 */
/**
 * sheet-context.js — what the sheet being drawn has of its own, and the map of the hooks. No DOM.
 *
 * A set is made sheet by sheet: drawings.js makeSet (plans, elevations, anchor plan, site details, approval sheets, assemblies, stairs) and
 * shop.js shopSet (one part mark each). Both call the hooks below at the same places, so a feature lives in its own file and changes neither.
 * Each hook is a function of its own module that does nothing yet, or nothing without data in the model.
 *
 *   when                              function (file)                                      gives
 *   every sheet, before it is drawn   dimsFor(what, sheetId, ctx)      dim-rules.js        dimension settings of this sheet, or null
 *   every choice of a scale           sheetScale(which, auto)          here                1:n; the sheet's own when it fits
 *   a part drawing's welds            shopWelds(part, o)               member-welds.js     [{ w, other, mark }] for its symbols
 *   a member's own drawing            drawMemberWelds(S, part, o)      member-welds.js     how many welds are not drawn
 *   after the last sheet of the set   extraSheets(ctx)                 user-views.js       more sheets, numbered after the others
 *   after the last part drawing       packSheets(sheets, ctx)          part-sheets.js      the part drawings, some on one sheet
 *   the finish of each sheet (sheet-finish.js finishSheet), in this order:
 *     1                               drawUserViews(sheet, ctx)        user-views.js       adds only: applyEdits knows the items by position
 *     2                               applyEdits                       dim-adjust.js       dimensions moved, hidden, added
 *     3                               moveMarks(sheet, ctx)            sheet-moves.js      marks and weld symbols
 *     4                               moveViews(sheet, ctx)            sheet-moves.js      whole views (sheet-finish.js shiftView)
 *     5                               drawAnnots(sheet, ctx)           annotations.js      notes, leaders, welds, lines
 *     6                               contentHash                      issues.js           from here on nothing counts as a change
 *     7                               revision clouds                  drawings.js
 *     8                               drawTitle(S, paper, fields, ctx) title-layout.js     true, or { tbHash }, when it drew the title block itself
 *   the sheet on the screen           TOOLS                            sheet-tools.js      what the pointer can do on it (sheet-canvas.js)
 *
 *   ctx (one per set) = { state, built, marks, recs, kit, info?, finish? }: recs = recordsOf(state, marks); kit = what drawings.js draws with (its KIT); info =
 *     what shopSet was called with, and finish(r) the last steps of a part drawing (shop.js finished), only there. shopDrawing alone, without a state in its info, has no records and draws as it always did.
 *   what = { kind, part? }: kind 'plan' | 'elevation' | 'anchor' | 'field' | 'assembly' | 'stair' | 'shop', part the assembly's main part or the part drawn.
 *   sheet, while it is made = { id, kind, own?, title, scale, S, opts, … }: S as drawings.js sheetBuilder says (items with their tags vw and mk, views,
 *     marks, regions, prints, orphans); opts = optionsFor's, so what follows is drawn with the same paper and dimensions.
 *
 *   recordsOf(state, marks) → { dimEdits, sheetEdits, annots, sheetOpts, userViews, userCuts }: Maps of sheet id → its records, by where their
 *     sheet is now (sheet-anchor.js sheetOf); sheetOpts one record each; userViews by the sheet they are drawn on (key '' = one of their own),
 *     userCuts by the sheet they are cut on
 *   optionsFor(ctx, id, what) → { paper?, dims?, asmDims?, layout?, sections?, below?, scale?, letters?, welds?, rollNote? }, only what differs from the set's.
 *     letters: the names of the sections a person cut on the sheet or put on it, which its lettered sections skip (node-sections.js)
 *     welds: weldsChanged(ctx, id), the ids of the welds whose symbol a person changed on this sheet only, which its notes do not say otherwise (not those out of date)
 *     rollNote: the project's own words on how far a rolled piece may be off, for its view as rolled (roll-view.js)
 *   onSheet(o, fn) → fn() with o as the sheet drawn on: o.scale for sheetScale; sheetNow() → it. o.said collects the scales that did not fit:
 *     [{ which, want, used }]; the finished sheet has them as `scaleNotes`
 *   sheetScale(which, auto, fits = n ≥ auto) → which: 'views' (its main views), 'depth' and 'width' (across a member, where they differ), 'sections',
 *     'ends', 'details'. atOneScale(fn): in it, 'depth' and 'width' are the sheet's 'views'. auto is the largest scale that fits, so one with a larger denominator does too
 */
import { sheetOf, onOf } from './sheet-anchor.js';
import { dimsFor } from './dim-rules.js';
import { formOf } from './weld-symbol.js';
import { says } from './sheet-says.js';

const PAGE = /^(assembly:.*):r7([1-9]\d{0,2})?$/;   // weld-typ.js pageOf: the sheets of symbols of an assembly
/** What a person changed on the sheets of symbols of each assembly: Map its id → [{ …record, page }]. */
function symbolPages(recs) {
  if (!recs.pages) { recs.pages = new Map(); for (const [id, l] of recs.sheetEdits) { const q = PAGE.exec(id); if (q) recs.pages.set(q[1], [...(recs.pages.get(q[1]) || []), ...l.filter((r) => r.kind === 'weld').map((r) => ({ ...r, page: +(q[2] || 0) }))]); } }
  return recs.pages;
}

export function recordsOf(state, marks) {
  const by = (list, id = (x) => sheetOf(x, marks)) => { const m = new Map(); for (const x of list || []) { const k = id(x); if (k === null) continue; if (!m.has(k)) m.set(k, []); m.get(k).push(x); } return m; };
  const { dimEdits, sheetEdits, annots, sheetOpts, userViews } = state || {};
  return { dimEdits: by(dimEdits), sheetEdits: by(sheetEdits), annots: by(annots), sheetOpts: new Map((sheetOpts || []).map((x) => [sheetOf(x, marks), x])),
    userViews: by(userViews, (v) => (v.on ? sheetOf(onOf(v), marks) : '')), userCuts: by(userViews, (v) => (v.src ? sheetOf(v.src, marks) : null)) };
}

/** The welds (drawings.js weldId) whose symbol a person changed on that sheet, by the record's own key and as long as the model says what it said then. Only these are drawn changed (annotations.js), and the words of the sheet send to them. */
export function weldsChanged(ctx, id) {
  const out = new Set(), of = ctx.built && ctx.kit?.weldId;
  for (const r of ctx.recs?.sheetEdits.get(id) || []) if (r.kind === 'weld' && r.over && !r.old) {
    const key = r.key.split('|').slice(2).join('|').replace(/#\d+$/, ''), now = of ? ctx.built.welds.filter((w) => of(w) === key) : [];
    if (!now.length || formOf(now) === r.was) out.add(key);
  }
  return out;
}

export function optionsFor(ctx, id, what) {
  const rec = ctx.recs?.sheetOpts.get(id), out = {}, dims = dimsFor(what, id, ctx);
  if (rec) for (const k of ['paper', 'asmDims', 'layout', 'sections', 'below', 'scale']) if (rec[k] !== undefined) out[k] = rec[k];
  const own = [...(ctx.recs?.userCuts.get(id) || []), ...(ctx.recs?.userViews.get(id) || [])].filter((v) => v.kind === 'section').map((v) => v.name);
  if (own.length) out.letters = new Set(own);
  const typ = says(ctx.state, 'typ'), pages = (typ && ctx.recs && symbolPages(ctx.recs).get(id)) || [], welds = weldsChanged(ctx, id);
  for (const page of new Set(pages.map((r) => r.page))) for (const w of weldsChanged(ctx, id + ':r7' + (page || ''))) { if (!welds.has(w)) (out.weldPages ||= new Set()).add(w); welds.add(w); }
  if (welds.size) out.welds = welds;
  const moved = typ ? [...(ctx.recs?.sheetEdits.get(id) || []).filter((r) => r.kind === 'weld'), ...pages] : [];   // alike welds said once (weld-typ.js): a symbol that a person changed, moved or hid is asked for by its weld
  if (moved.length) out.weldEdits = moved;
  if (ctx.state?.sheetSetup?.rollNote) out.rollNote = ctx.state.sheetSetup.rollNote;
  if (dims) { out.dims = dims; if (dims.asmDims && !out.asmDims) out.asmDims = dims.asmDims; }
  return out;
}

let now = {};
export const sheetNow = () => now;
export function onSheet(o, fn) {
  const was = now;
  now = o;
  try { return fn(); } finally { now = was; }
}
/** fn() with every view of an assembly or a part at one scale, along it and across it: what a viewport of a CAD file can show (cad-ui.js). */
let one = false, along = 1;
export function atOneScale(fn) { const was = one; one = true; try { return fn(); } finally { one = was; } }
export function sheetScale(which, auto, fits) {
  if (one && (which === 'depth' || which === 'width')) return along;
  const n = scaleFor(which, auto, fits);
  if (which === 'views') along = n;
  return n;
}
function scaleFor(which, auto, fits = (n) => n >= auto) {
  const want = now.scale?.[which];
  if (!want || want === auto) return auto;
  if (fits(want)) return want;
  if (now.said && !now.said.some((q) => q.which === which)) now.said.push({ which, want, used: auto });
  return auto;
}
