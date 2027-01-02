/* SPDX-License-Identifier: Apache-2.0 */
/**
 * drawings.js — general-arrangement (GA) and assembly drawings made from the built model, as display
 * lists for pdf.js (one landscape sheet each, mm, y up) and the in-page preview. No DOM.
 *
 *   drawingSet(state, built, marks, { date, paper }) → { sheets: [sheet], ref, paper }
 *   paper: a key of paper.js PAPERS (A4–A1, ANSI B–D; default A3, 0.4 D3). Every position on a sheet comes from its
 *   size: GA views fit the drawing area left by the frame and the title block band; assembly drawings grow their view
 *   rooms with the sheet's height (paper.k) and keep the dimension gaps and text sizes as they are, so a bigger sheet
 *   draws at a larger standard scale. The part list's columns are as wide as their contents.
 *   block (beside paper): 'corner' (the default) or 'side', the title block down the right side (sideblock.js); SHEET.w is then what is left of it.
 *   office (beside paper): the office's name, address lines and drawn by for those two title blocks, as office.js keeps them, and after them the model's own fields
 *   (title-fields.js blockFields); or its own title block
 *   (title-block.js), { block, company, logo, fields, job: [the model's own fields, in words] }, in place of them.
 *   sheet = { id, kind: 'plan'|'elevation'|'anchor'|'field'|'approval'|'assembly', number, title, w, h, items, dims, labels, scale }
 *   The anchor bolt plan (0.4 D18) comes after the GA plans and elevations when the model has base plates.
 *
 * What a person changes on a sheet (dimensions, marks, notes, views, its paper and scale) is in the model and put on each time: the hooks for it,
 * and the order they are called in, are in sheet-context.js. Each drawn item says which view it is in (`vw`) and which mark or weld symbol it is
 * part of (`mk`); no hash or file has those tags. sheet.own is the id of the sheet's main part, sheet.views its views (sheet-anchor.js), sheet.marks its marks,
 * sheet.orphans the records with nothing left to hold on to, sheet.scaleNotes the scales that did not fit (the last two only when there are any).
 *
 * Nothing here is stored: the set is made again from the model every time it is asked for, and each
 * title block carries the model ref (CRC-32 of the saved model text), so a print can be matched to
 * the model it came from.
 *
 * GA plans: one per level that has something on it, looking down; the view takes in everything from
 * halfway to the level below (at most 1 m) to halfway to the level above (at most 1 m). Members whose
 * axis runs into the view (columns in plan, beams crossing an elevation) are drawn as their real
 * section outline (the profile symbol); the others as their outline at scale (the box of their section
 * swept along their length) with a chain center line; sloped members in plan as a dashed line over
 * their full length on the level they reach. Footings dashed. Grid lines with bubbles, overall and
 * chained grid dimensions, assembly marks with the profile (GA drawings label the erection mark).
 * GA elevations: one per grid line that has something within 1 m of it, looking at the line (lettered
 * grids from the −y side, numbered grids from the +x side); level lines with their elevations, chained
 * level heights, crossing grid bubbles and dimensions.
 * Assembly drawings: one per assembly mark: the main part (front view at the web, top view, end views
 * where plates are fixed), its attached plates and their holes, chained dimensions to holes and plate
 * edges from the assembly's start, hole heights and plate hole positions, part list, loose bolts, welds.
 * Scales come from SCALES (ISO 5455 recommended reduction scales 1:2, 1:5, 1:10 × 10ⁿ, plus 1:25 and
 * 1:250, which building drawings also use): the largest that fits. A long thin assembly may get a
 * larger scale across its depth than along its length; the view title then says both.
 * Weld symbols (0.4 D8): AWS A2.4 fillet symbols in each assembly's front view — an arrow to the joint, a reference line,
 * the fillet triangle on the arrow side (below the line, its upright leg on the left), the size to its left and an
 * all-around circle where the weld runs all round; sheet.welds lists them ({ x, y, size, allAround }) for the tests.
 * An attached plate wholly behind the main part's web or top flange is drawn dashed; other outlines overlap. Bolts are not drawn: they are listed,
 * and their holes drawn.
 */
import { sheetRows, countText } from './sent-marks.js';   // how many a sheet is for, when its mark went to production in parts
import { embedSheets } from './embed-sheet.js';
import { textWidth } from './pdf.js';
import { toWorld, toLocal, dot, add, sub, mul, len, norm, cross, endX, frame } from './geom.js';
import { TWIN } from './double-angle.js';
import { getProfile, holeSpot, edgeLines, sizesSaid } from './profiles.js';
import { stairGeometry } from './stair.js';   // 0.10 SU.1814c: the stair sheet reads the generator's layout
import { treadDetail } from './steelstair/steelstair.js';
import { crc32 } from './zip.js';
import { cloudBase } from './issues.js';
import { paperOf, withStrip, paperName, DEFAULT_PAPER } from './paper.js';
import { sideBlock, fitText } from './sideblock.js';
import { drawBlock, autoValues, fieldsOf, listsRevs, blockScales, clearScale } from './title-block.js';
import { gapOf, rowH, rowV, spacings, spread } from './dimrows.js';
import { dimStyle, withDims, offNotes, spread as far, dimRec, lenText, plateText, unitText, weightText, headText, sizeText, holeText, roundSizes, areaText, weightCols } from './dim-style.js';
import { netWeight } from './net-weight.js';
import { tracker, sigOf, frame as frameAt } from './dim-adjust.js';
import { showsGeneric, genericLines } from './gwall-plan.js';
import { showsMasonry, masonryLines } from './mas/mas-plan.js';   // walls of block and brick
import { masonrySheets } from './mas/mas-sheet.js';
import { confinedSheets, confinedRef } from './mas/confined-sheet.js';   // with castillos and dalas
import { phaseCount } from './phase-use.js';
import { onFace } from './sheet-anchor.js';
import { gridsOn, layGrids, bayDiagonals } from './grid-draw.js';
import { wantsOffGrid, hasLines, offNote, leanNote, riseNote, offOnPlan, offOnElevation, drawOffGrid } from './off-grid.js';
import { elevationsOf, ownLevels, othersOn } from './elevations.js';
import { placeOf, gridFor } from './site-places.js';
import { standsOn, linesOf } from './grids.js';
import { recordsOf, optionsFor, onSheet as drawnOn, sheetNow, sheetScale } from './sheet-context.js';   // what a sheet has of its own, and the map of the hooks
import { finishSheet } from './sheet-finish.js';
import { itemsBox } from './annotations.js';
import { issuedElsewhere, plainHashes, roleOf, whereOf } from './sheet-lang.js';
import { extraSheets, fullViews, printOf as printItems } from './user-views.js';
import { coverSheets } from './cover/cover-sheet.js';
import { drawTitle } from './title-layout.js';
import { t, locale } from './i18n.js';
import { weldPending } from './connections.js';
import { kindHas, allParams } from './conn-kinds.js';
import { boltLen } from './bolt-text.js';
import { cellKey } from './cells.js';
import { rodPlaces, plateSize, fourRods, footOf } from './conn-base.js';
import { planWords as anchorWords } from './anchor/plan.js';
import { footGroup } from './own-foot.js';
import { pocketCorners } from './base-footing.js';
import { fieldTypes } from './field-details.js';
import { slotWords, rodSlots, slotKey, tightWord } from './slot-notes.js';
import { drawBracing, bracingChains, bracingWeldTip, bracingNotes } from './bracing-detail.js';   // braces on one gusset
import { endCutNotes, trimNotes, elevationOutline, saddleNotes, slotNotes } from './end-cut.js';
import { boltsOf, looseFor } from './sheet-bolts.js';
import { sheetGenOn, barListOn } from './sheet-gen.js';
import { typGroups, claimTyp, inSection, placeTyp, typSheet, apartInSection, unclear, lookOf, said as saidOnce, weldsNo, otherQuality } from './weld-typ.js';   // alike welds said once
import { sizeOf } from './member-welds.js';
import { says } from './sheet-says.js';   // what else the sheets of the project say
import { planTops, elevTops, planNote, elevNote, offLine, isBeam, lineOf } from './plan-says.js';   // the top of steel on plans and elevations
import { endNotes, markedEnds, signOnSheet, signsOnView } from './marked-end.js';   // the end of each piece the shop marks
import { planConcrete, RC_ON } from './rc-plan.js';   // concrete beams, columns, walls and slabs on the plans
import { faceNotes, faceTitle, columnFaces } from './column-faces.js';   // the faces of a column by letter
import { sideSigns, sideNotes } from './plate-side.js';   // the side of a beam's web its single plate is on
import { lookWords, northWords, putNorth, bandNote } from './sheet-dir.js';   // north and the direction of view
import { turnedOver, turnedNotes, topMark, topOnCamber, secondNote } from './turned-over.js';   // a piece that goes the other way up than it is drawn
import { isPartCut, cutForm, slotsOf, slotLines, notched } from './part-cuts.js';   // slots in tubes
import { carveLook } from './carve-view.js';   // cuts of any shape
import { partSolid, viewOf } from './solidview.js';
import { drawRolled, rolledOf } from './roll-view.js';   // a rolled piece as it comes from the rolls
import { ROLLED, onPage, pageOf, roomOf } from './roll-sheet.js';
import { notesNo, listNo, asmNotesSheet, asmListSheet } from './asm-more-sheet.js';
import { curveDims, seenArcs } from './curve-dims.js';
import { freeRoom } from './freeroom.js';
import { leanPlates, leanViews, leanSheet, leaning, leanNo } from './lean-view.js';   // an end plate that leans, square to itself
import { worldCorners, worldLoops, tessellate } from './plate.js';   // FX.852
import { pastCope, copeIn, copeSloped } from './cope.js';
import { namesOf, putNames, nameNotes } from './hole-names.js';
import { heightsOf, gaugesOf, flangeSets, clearLevel, putHeights, acrossSets, setsWide, putAcross, heightNotes } from './one-flange.js';
import { onSteelOnly } from './on-steel.js';
import { paintArea } from './report.js';
import { edgeWeldPath } from './edge-weld.js';   // FX.1358
import { assemblyNotes } from './prep-draw.js';   // FX.1153 / FX.1154
import { elevDepthOf } from './elevdepth.js';   // DC.132: the depth of an elevation, each side of its grid line
import { holeSize, slotDir, slotForm, slotRing, ringDash } from './slot.js';
import { groove, jointSize, drawJoint } from './splice-joint.js';   // the shop splice of a member
import { VIEWS, viewRows, viewColumns, groupsOf, labelsOf, rowReach, rowBoth, colChain, acrossFigures, acrossText } from './stacked-rows.js';   // drawingSet's layout 'stacked'
import { weldForm, weldThere } from './marks.js';
import { drawZones, zoneNotes, fieldZone, fieldZoneNote } from './sheet-protect.js';
import { isLarge, detailWelds, figures, isSeismicAssembly, assemblyWelds, asmTip } from './seismic-detail.js';   // the site detail of a prequalified connection
import { drawWeld, weldFrom } from './weld-symbol.js';   // the symbols of welds put in by hand
import { handTip, shaped } from './hand-welds.js';
import { nodesOf, sectionsOf, planSections } from './node-sections.js';   // drawingSet's `sections`
import { placeRows } from './site-places.js';   // drawingSet's `places`
import { oneHole, leanStations } from './plate-locate.js';   // asmDims 'locate'
import { rolledPoint, stations, straight, arcBetween, dirAt, runsOf } from './curve.js';   // a member rolled to an arc
import { bandOf, besideArc, curvedPrims, laidStraight } from './curve-view.js';   // … to several runs, or a helix
import { formed, sideLoop, turnAt } from './bend.js';   // a plate bent on a press brake
import { idNumbers } from './history/ids.js';
import { saysOf } from './mark-notes.js';
import { fillerNotes } from './weld-notes.js';   // the filler metal of the welds
import { paintNotes } from './paint-notes.js';   // where a piece gets no paint
import { spanNotes, putSpan } from './beam-ends.js';   // how far a beam's supports are apart, and its set-backs
import { usesProduction, withoutProduction } from './prod-rec.js';
import { usesNests } from './pnest-rec.js';
import { genSheet, hasGenSheet } from './gen-sheet.js';
import { tankSheets, tankSheetId } from './gen-tank-sheet-bottom.js';
import { sheetOfTank, tankSheetsOf } from './gen-tank-sheet.js';
import { chairSheet, chairSheetId } from './gen-tank-sheet-anchor.js';
import { openingSheets, openingSheetId } from './gen-tank-sheet-openings.js';
import { roofSheet, roofSheetId } from './gen-tank-sheet-roof.js';
import { railSheet } from './rail-sheet.js';   // a railing's shop piece
import { stairSheets } from './stair-sheet.js';   // a stair with turns, landings and storeys
import { oneSheet } from './gen-one-sheet.js';   // a rail the shop makes in one
import { formLines, asmLine } from './gen-shop.js';
import { shellSheet } from './shell-asm.js';   // a plate rolled, conical or twisted
import { shellPrims } from './shell-prims.js';
import { worldMesh } from './shell-mesh.js';
import { shopStuds, studNote, camberNote, drawCamber, planWords, studRows, STUD_HEADS } from './studs.js';   // camber and shear studs of composite beams
import { pedSeat, topOf } from './foot-rec.js';   // the pedestals of a footing
import { officeWords, officeBox, hasOffice, OFFICE_BOX, jobWords, jobLines } from './office.js';   // the office's name, address lines and drawn by; the model's own fields
import { logoItem } from './logo.js';   // and its logo
import { blockFields } from './title-fields.js';
import { floorsOf, deckSheets } from './cover/deck-sheet.js';

/** The sheet being drawn on (drawingSet sets it for one set, then puts A3 back). */
export const SHEET = { w: 420, h: 297, key: 'A3', k: 1, strip: 0 };   // strip: the width a title block down the side takes, outside w
export const SCALES = [1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000, 2000, 5000, 10000];
/** The largest standard scale (smallest denominator) at which `size` model mm fits in `room` paper mm. */
export const pickScale = (size, room) => SCALES.find((n) => size / n <= room) || SCALES[SCALES.length - 1];
export const ratio = (n) => '1:' + n;
const fmt = (v) => String(Math.round(v));
const wsz = (v) => (dimStyle().units === 'ftin' ? lenText(v) : String(v));   // a weld's size as given in mm, or in inches
const fmt1 = (v) => (dimStyle().units === 'ftin' ? lenText(v) : String(Math.round(v * 10) / 10));   // a groove's S and E: to a tenth (6.35 → 6.4)
const PLAN_BAND = 1000;   // an elevation's depth is a setting now (elevdepth.js, DC.132)
let AREA = { x0: 15, x1: 405, y0: 58, y1: 270 };        // drawing area above the title block band
let BLOCK = 'corner';   // where the title block goes: in the corner or down the 'side'
const TB = { w: 160, h: 42 };   // the room the block in the corner takes: an office's own may be larger
let OFFICE = null;              // the office's title block: { block (title-block.js template), company, logo, fields }
let WORDS = officeWords([]);    // its name, address and drawn by, for the program's own title blocks
function usePaper(key, block, tpl = null) {
  const p = withStrip(paperOf(key), block, tpl);
  BLOCK = block;
  Object.assign(TB, { w: 160, h: 42 });
  if (tpl) { const k = blockScales(tpl, p).want; Object.assign(TB, p.strip ? { w: 0, h: 0 } : { w: tpl.w * k, h: tpl.h * k }); }
  Object.assign(SHEET, { w: p.w, h: p.h, key: p.key, k: p.k, strip: p.strip });
  AREA = { x0: 15, x1: p.w - 15, y0: p.strip ? 16 : Math.max(58, TB.h + 16), y1: p.h - 27 };
}

/** The kinds whose flange lines the general drawings show where their depth is seen, and on which sides (a tee has its one flange on +v). */
const FLANGED = { I: [1, -1], C: [1, -1], T: [1] };
const STYLE = {
  outline: { w: 0.35 }, thick: { w: 0.5 }, thin: { w: 0.18 },
  hidden: { w: 0.18, dash: [1.5, 1] }, center: { w: 0.13, dash: [4, 1, 0.6, 1] },
  grid: { w: 0.18, dash: [8, 1.5, 1, 1.5] }, footing: { w: 0.18, dash: [2, 1.2] }, level: { w: 0.18, dash: [5, 1.5] },
};

/** The attached part a weld is told at: the plate on a double angle's second angle, not that angle, which goes from end to end. */
const weldBox = (boxes, w, main) => { const l = boxes.filter((b) => w.between.includes(b.part.id)); return l.find((b) => b.part.id !== main.id + TWIN) || l[0]; };
/** What a weld's symbol is known by on a sheet: the parts it joins, its kind and its place on them. */
export const weldId = (w) => [[...(w.between || [])].sort().join('+'), w.kind, w.zone || 0, ...(w.hand ? [w.hand] : [])].join('|');   // one put in by hand has its own id in it: there may be several between two parts

/**
 * A display-list builder with dimensions. Its items carry the view they are in and the mark they are part of, for what a person moves or adds later:
 *   inView(id, fn) → fn(), what it draws being in view `id` (items and regions get `vw`); toView(id | null) the same from here on, for a view drawn in one go.
 *     The ids: 'plan' 'elevation' 'anchor' 'bp:<pattern>' · 'field:<detail>:<n>' · 'front' 'top' 'bottom' 'end:start' 'end:end' 'end:section' 'sec:<letter>' 'stack:T' 'stack:F'
 *     'stack:B' '3d' 'camber' 'joint' · 'flight:<key>' 'tread' · 'part' 'flange' 'section' 'bent' 'saddle:<end>' 'camber' (shop.js) · 'uv:<id>' (user-views.js)
 *   view(id, X, Y, box, look) registers where a view's own coordinates are on the paper (X, Y, box as tracker.frame) and how it looks at the model
 *     (look: o, R, U, space, face, ids, part, off: sheet-anchor.js), in S.views
 *   mark(kind, id, tip, fn) what fn draws is one label or weld symbol that points at `tip`: its items get `mk`, 'mark|<view>|<part id>' or
 *     'weld|<view>|<weldId>' ('level', 'hole', 'diag', 'joint' likewise), '#1' … after it for one that comes again. S.marks lists them: { key, kind, id, view, tip }
 *   as(role, fn) what fn draws is a thing of its own in a CAD file: 'bubble', 'cloud', 'dim', 'cut' (the mark of a section or a detail), 'grid' or 'level' (its items get `rl`, cad-kind.js); a hole's or rod's circle or slot has `hole`: { d, run?, e?, rod? },
 *     its real size, as a small one is drawn larger. S.cad: { scales: { view: n }, titleAt, fields }: the views at 1:n that no view() registers (toView's and inView's last value), and, once the title block is reached, where it is (title-layout.js). A dimension that is one only there has `cd`: the names of those a piece is of (cadDims()), and its line `cdRec`
 *     (cad-dim.js). No hash or kept copy has any of it
 *   prints, orphans: sheet-finish.js
 */
export function sheetBuilder() {
  const items = [], dims = [], labels = [], regions = [], views = [], marked = [], times = new Map();
  let vw = null, mk = null, rl = null;
  const tags = () => (mk || vw || rl ? { ...(vw ? { vw } : {}), ...(mk ? { mk } : {}), ...(rl ? { rl } : {}) } : null), cadOf = (o) => (o.hole || o.cd ? { ...(o.hole ? { hole: o.hole } : {}), ...(o.cd ? { cd: o.cd } : {}), ...(o.cdRec ? { cdRec: o.cdRec } : {}) } : null);
  let nDim = 0;   // the dimensions drawn: each one's pieces carry its name (o.dim), its line what it measures (o.dimRec), for dwgout.js
  let nCad = 0;
  const track = tracker(items, dims);   // which items make each dimension (dim-adjust.js): it can be moved or hidden
  const saying = [];
  const S = {
    items, dims, labels, regions, track, views, marks: marked, prints: new Map(), orphans: [], cad: { scales: {} },
    as(role, fn) { const was = rl; rl = role; try { return fn(); } finally { rl = was; } },
    toView(id, n = 0) { vw = id; if (n) S.cad.scales[id] = n; },
    inView(id, fn, n = 0) { if (n) S.cad.scales[id] = n; const was = vw; vw = id; try { return fn(); } finally { vw = was; } },
    view(id, X, Y, box, { ids = null, ...look }) { const { view, ...at } = frameAt(id, X, Y, box); views.push({ id: view, ...at, ...look, ids: ids && new Set(ids) }); },
    mark(kind, id, tip, fn) {
      const base = [kind, vw || '', id].join('|'), n = times.get(base) || 0, was = mk, w0 = S.welds.length;
      times.set(base, n + 1);
      mk = base + (n ? '#' + n : '');
      marked.push({ key: mk, kind, id: String(id), view: vw || '', tip });
      try { fn(); for (const w of S.welds.slice(w0)) Object.assign(w, tags()); } finally { mk = was; }
    },
    /** Where a part or footing is drawn (paper points), for revision clouds (0.4 D19). key 'part:<id>' / 'footing:<id>'. */
    region(key, pts) {
      if (!pts.length) return;
      const xs = pts.map((q) => q[0]), ys = pts.map((q) => q[1]);
      regions.push({ key, x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys), ...(vw ? { vw } : {}) });
    },
    /** What was drawn since item `from` says something that no part does (a list, the notes, a length): `said` is what, so that it has a cloud of its own when it changed. In one language and one kind of units. */
    says(name, said, from) { saying.push({ key: 'note:say.' + locale() + '.' + (dimStyle().units || 'mm') + '.' + name, print: crc32(new TextEncoder().encode(JSON.stringify(said))).toString(16).toUpperCase().padStart(8, '0'), items: items.slice(from) }); }, saying,
    P(pts, o = {}) { if (pts.length >= 2) items.push({ k: 'path', pts, w: o.w ?? 0.35, dash: o.dash || null, closed: !!o.closed, fill: !!o.fill, ...(o.dim ? { dim: o.dim } : {}), ...(o.dimRec ? { dimRec: o.dimRec } : {}), ...cadOf(o), ...tags() }); },
    T(s, x, y, h = 2.5, o = {}) { items.push({ k: 'text', s: unitText(String(s)), x, y, h, align: o.align || 'left', rot: o.rot || 0, bold: !!o.bold, ...(o.dim ? { dim: o.dim } : {}), ...cadOf(o), ...tags() }); },
    dimId: () => 'd' + (++nDim), cadDims: (n) => Array.from({ length: n }, () => 'c' + (++nCad)),
    C(c, r, o = {}) { items.push({ k: 'circle', c, r, w: o.w ?? 0.3, dash: ringDash(o.dash, r), ...(o.fill === null ? {} : { fill: !!o.fill }), ...cadOf(o), ...tags() }); },
    I(picture, x, y, w, h) { items.push({ ...logoItem(picture, x, y, w, h), ...tags() }); },   // the office's logo, from its lower left corner
    rect(x0, y0, x1, y1, o = {}) { S.P([[x0, y0], [x1, y0], [x1, y1], [x0, y1]], { ...o, closed: true }); },
    /** Horizontal dimension from paper x1 to x2, dimension line at paper y, extension lines from `from`. */
    dimH(x1, x2, y, from, value, view, out = 0, avoid = null, label = lenText(value)) {
      track.begin(view, 'h', from, 'd' + sigOf([value]));
      const sg = y < from ? -1 : 1, id = S.dimId(), dim = [id];
      S.P([[x1, from], [x1, y + sg * 1.5]], { ...STYLE.thin, dim }); S.P([[x2, from], [x2, y + sg * 1.5]], { ...STYLE.thin, dim });
      S.P([[x1, y], [x2, y]], { ...STYLE.thin, dim, dimRec: dimRec(id, 'h', from, value, x2 - x1) });
      for (const x of [x1, x2]) S.P([[x - 0.9, y - 0.9], [x + 0.9, y + 0.9]], { w: 0.35, dim });
      const H = dimStyle().h, tw = textWidth(label, H), fits = Math.abs(x2 - x1) >= tw + 1;
      // too short for its figure: the figure goes outside the end nearer the chain's end
      const tx = fits || !out ? (x1 + x2) / 2 : out < 0 ? Math.min(x1, x2) - tw / 2 - 1.2 : Math.max(x1, x2) + tw / 2 + 1.2;
      let ty = y + (fits || out ? far(0.8) : -far(3.2));
      // in a chain, a figure that would sit on the one before steps away from the drawing (small sheets, close holes)
      if (avoid) { for (let i = 0; i < 3 && avoid.some((b) => overlap(b, textBox(label, tx, ty, H, { align: 'center' }))); i++) ty += sg * far(2.8); avoid.push(textBox(label, tx, ty, H, { align: 'center' })); }
      S.T(label, tx, ty, H, { align: 'center', dim });
      dims.push({ dir: 'h', value: Math.round(value), view });
      track.end();
    },
    dimV(y1, y2, x, from, value, view, out = 0, avoid = null, label = lenText(value)) {
      track.begin(view, 'v', from, 'd' + sigOf([value]));
      const sg = x < from ? -1 : 1, id = S.dimId(), dim = [id];
      S.P([[from, y1], [x + sg * 1.5, y1]], { ...STYLE.thin, dim }); S.P([[from, y2], [x + sg * 1.5, y2]], { ...STYLE.thin, dim });
      S.P([[x, y1], [x, y2]], { ...STYLE.thin, dim, dimRec: dimRec(id, 'v', from, value, y2 - y1) });
      for (const y of [y1, y2]) S.P([[x - 0.9, y - 0.9], [x + 0.9, y + 0.9]], { w: 0.35, dim });
      const H = dimStyle().h, tw = textWidth(label, H), fits = Math.abs(y2 - y1) >= tw + 1;
      const ty = fits || !out ? (y1 + y2) / 2 : out < 0 ? Math.min(y1, y2) - tw / 2 - 1.2 : Math.max(y1, y2) + tw / 2 + 1.2;
      let tx = x - far(0.8);
      const o = { align: 'center', rot: Math.PI / 2, dim };
      if (avoid) { for (let i = 0; i < 3 && avoid.some((b) => overlap(b, textBox(label, tx, ty, H, o))); i++) tx += sg * far(2.8); avoid.push(textBox(label, tx, ty, H, o)); }
      S.T(label, tx, ty, H, o);
      dims.push({ dir: 'v', value: Math.round(value), view });
      track.end();
    },
    /** A chain of horizontal dimensions through model positions `vals` (sorted), mapped by `X`, plus the overall. */
    chainH(vals, X, y, from, step, view) {
      if (vals.length < 2) return;
      track.begin(view, 'h', from, 'c' + sigOf(vals));
      const mid = (vals[0] + vals[vals.length - 1]) / 2;
      const avoid = [];
      if (vals.length > 2) for (let i = 1; i < vals.length; i++) S.dimH(X(vals[i - 1]), X(vals[i]), y, from, vals[i] - vals[i - 1], view, (vals[i - 1] + vals[i]) / 2 < mid ? -1 : 1, avoid);
      S.dimH(X(vals[0]), X(vals[vals.length - 1]), vals.length > 2 ? y + step : y, from, vals[vals.length - 1] - vals[0], view);
      track.end();
    },
    chainV(vals, Y, x, from, step, view) {
      if (vals.length < 2) return;
      track.begin(view, 'v', from, 'c' + sigOf(vals));
      const mid = (vals[0] + vals[vals.length - 1]) / 2;
      const avoid = [];
      if (vals.length > 2) for (let i = 1; i < vals.length; i++) S.dimV(Y(vals[i - 1]), Y(vals[i]), x, from, vals[i] - vals[i - 1], view, (vals[i - 1] + vals[i]) / 2 < mid ? -1 : 1, avoid);
      S.dimV(Y(vals[0]), Y(vals[vals.length - 1]), vals.length > 2 ? x + step : x, from, vals[vals.length - 1] - vals[0], view);
      track.end();
    },
    /** What a row of dimrows.js draws with, its figures counted in `view`. */
    row: (dir, view) => ({ P: S.P, T: S.T, dimId: S.dimId, rec: (value, extra) => dims.push({ dir, value, view, ...extra }), begin: (d, from, sig) => track.begin(view, d, from, sig), end: track.end }),
    label(s, x, y, h = 2.2, o = {}) { S.T(s, x, y, h, o); labels.push(s); S.taken.push(textBox(s, x, y, h, o)); },
    /**
     * Places a label at the first candidate [x, y, o] clear of the labels placed before and of the lines drawn. With none,
     * and `at` (points of what it names), it goes to the nearest clear place with a leader line to one of them: within LEADER_NEAR,
     * or within LEADER_MAX when every candidate is on another label. Else the first candidate clear of labels, or the first.
     * max: farther than LEADER_MAX, for one that must not be printed over another.
     * tail: the end of the label that no line may run through while there is another place, near or by a leader up to max: a line over the sign of a level hides it.
     * `led1`: always with a leader where there is room for one: pieces side by side, whose mark could be read as that of its neighbor.
     */
    labelFree(s, cands, h = 2.2, at = null, led1 = false, max = LEADER_MAX, tail = '') {
      const clear = (b) => !S.taken.some((t) => overlap(t, b));
      const open = led1 ? [] : cands.filter(([x, y, o]) => clear(textBox(s, x, y, h, o)));
      const free = open.find(([x, y, o]) => !linesAt(S, s, x, y, h, o));
      const seen = !free && tail && open.find(([x, y, o]) => !linesAt(S, s, x, y, h, o, 0, tail));
      const led = !free && at ? leaderSpot(S, s, h, at, true, open.length ? LEADER_NEAR : LEADER_MAX) || (open.length ? (tail && !seen ? leaderSpot(S, s, h, at, true, max) || leaderSpot(S, s, h, at, true, max, true) : null) : (max > LEADER_MAX && leaderSpot(S, s, h, at, true, max, true)) || leaderSpot(S, s, h, at, false, max, max > LEADER_MAX)) : null;
      if (led) {
        const { at: p0, end } = led;
        S.C(p0, 0.4, { w: 0.18, fill: true });
        S.P([p0, end], { w: 0.18 });
        S.label(s, led.x, led.y, h, led.o);
        // later labels keep off the leader too
        const n = Math.ceil(led.r / 3), k = (i) => [p0[0] + (end[0] - p0[0]) * i / n, p0[1] + (end[1] - p0[1]) * i / n];
        for (let i = 0; i < n; i++) { const [p, q] = [k(i), k(i + 1)]; S.taken.push({ x0: Math.min(p[0], q[0]), x1: Math.max(p[0], q[0]), y0: Math.min(p[1], q[1]), y1: Math.max(p[1], q[1]), leader: true }); }
        return;
      }
      const [x, y, o] = free || seen || open[0] || cands[0];
      S.label(s, x, y, h, o);
    },
    /**
     * The marks of what stands at one place (paper x, top), written above y (its own top, or the member's when it stands inside it):
     * over the place, or beside it when side is −1 or 1 (a weld's arrow comes from the other side); further off where that spot is
     * taken. Away from its place a mark gets a leader line.
     */
    marksAt(marks, { x, top, y = top, side = 0 }, h = 2.2, o = {}) {
      const s = marks.join(', '), opt = { align: 'center', ...o }, w = textWidth(s, h, opt.bold), x0 = x + side * (w / 2 + 1);
      const ats = [0, 1, 2, 3, 4].flatMap((i) => [0, 4, -4, 8, -8, 12, -12].map((dx) => [x0 + dx, y + 2 + i * (h + 1.4)]));
      const [lx, ly] = ats.find((p) => S.open(textBox(s, p[0], p[1], h, opt))) || ats[0];
      if (lx !== x0 || ly > top + 2.1) {
        const u = ly - 0.6, at = Math.min(Math.max(x, lx - w / 2), lx + w / 2);
        S.P([[x, top], [at, u]], { w: 0.18 });
        S.P([[lx - w / 2, u], [lx + w / 2, u]], { w: 0.18 });
      }
      S.T(s, lx, ly, h, opt);
      labels.push(...marks);
      S.taken.push(textBox(s, lx, ly, h, opt));
    },
    /** Is this box on the sheet, under its heading, and off everything placed before? */
    open: (b) => onSheet(b) && !S.taken.some((t) => overlap(t, b)),
    taken: [],
    welds: [],
    weldSymbol(tip, size, o = {}) { drawWeldSymbol(S, tip, size, o); },   // see drawWeldSymbol
  };
  return S;
}

/**
 * An AWS weld symbol drawn on a sheet S (anything with P, T, C, taken, open and welds), its arrow at tip (paper mm); dir 1 = the reference
 * line runs right, −1 left, the other way or higher where that spot is taken. cjp = { angle, root, bar } (or {} when the preparation is
 * left to the shop): a bevel groove, CJP in the tail. pjp = { angle, root, depth, throat }: a bevel groove with S(E) on its left (AWS A2.4),
 * PENDING in the tail until all are given. The assembly and site sheets use it through S.weldSymbol, the part drawings (shop.js) directly.
 */
export function drawWeldSymbol(S, tip, size, { allAround = false, both = false, tail: more = '', dc = false, cjp = null, pjp = null, hand = null, turn = false, reach = 5, lift = 0, below = false, dir: want = 1 } = {}) {
    const tail = [dc && !hand ? 'DC' : '', more].filter(Boolean).join(' ');   // a demand critical weld (AISC 341)
    if (hand) return drawHandSymbol(S, tip, size, { hand, turn, tail, groove: shaped(cjp || pjp), reach, lift, below, dir: want });
    // no size yet: no fillet is drawn, the tail says it is pending
    const unset = pjp && !(pjp.angle && pjp.depth && pjp.throat);   // a PJP not given yet: its symbol, and PENDING
    const g = (cjp && cjp.angle ? cjp : null) || (pjp && pjp.angle ? pjp : null), root = g && (cjp || g.root > 0) ? String(lenText(g.root)) : '', gw = g ? Math.max(4, (textWidth(root, 1.8) + 0.5) * 2.2) : 0;
    const se = pjp && pjp.depth ? fmt1(pjp.depth) + '(' + (pjp.throat ? fmt1(pjp.throat) : '?') + ')' : '', sw = se ? textWidth(se, 2) + 1 : 0;
    const note = [cjp ? 'CJP' : pjp ? (unset ? t('sheet.weld.tbd') : '') : size ? '' : t('sheet.weld.tbd'), tail].filter(Boolean).join(' '), run = g ? 10 + gw + sw : size ? 14 : 6, far = reach + run + (note ? 3.2 + textWidth(note, 2) : 0);
    const box = (d, up) => ({ x0: tip[0] + Math.min(d * reach, d * far) - 0.5, x1: tip[0] + Math.max(d * reach, d * far) + 0.5, y0: tip[1] + up - (g ? 7 : 3.2), y1: tip[1] + up + (g && g.double ? 7 : both && size || g ? 3.2 : note ? 2 : 0.5) });
    const ups = [...(g ? [] : [6]), 9.5, 13, 16.5, 20].map((up) => up + lift), ways = (below ? [...ups.map((u) => -u), ...ups] : ups).flatMap((up) => [[want, up], [-want, up]]);   // below: a bottom flange's, under its joint first
    const spot = (f, d, u) => ({ x0: tip[0] + d * reach * f, x1: tip[0] + d * reach * f, y0: tip[1] + u * f, y1: tip[1] + u * f });   // a point of the leader
    const through = (d, u) => [0.2, 0.4, 0.6, 0.8].some((f) => S.taken.some((t) => overlap(t, spot(f, d, u))));
    let open = ways.filter(([d, u]) => S.open(box(d, u)));
    if (!open.length) open = [23.5, 27, 30.5, 34].flatMap((up) => [[want, up + lift], [-want, up + lift]]).filter(([d, u]) => S.open(box(d, u)));   // a crowded joint: higher still, not over another symbol
    const [dir, up] = open.find(([d, u]) => !through(d, u)) || open[0] || ways[0];
    const kx = tip[0] + dir * reach, ky = tip[1] + up;                     // the leader's knee = the reference line's start
    // a broken leader: only the part the arrow comes from is beveled
    const ll = Math.hypot(kx - tip[0], ky - tip[1]), jog = (f, o) => [tip[0] + (kx - tip[0]) * f - (ky - tip[1]) / ll * o, tip[1] + (ky - tip[1]) * f + (kx - tip[0]) / ll * o];
    S.P(g ? [tip, jog(0.84, 0.8), jog(0.7, -0.8), [kx, ky]] : [tip, [kx, ky]], { w: 0.18 });
    const a = Math.atan2(ky - tip[1], kx - tip[0]), ah = 1.6, aw = 0.55;   // a filled arrowhead at the joint
    S.P([tip, [tip[0] + ah * Math.cos(a) - aw * Math.sin(a), tip[1] + ah * Math.sin(a) + aw * Math.cos(a)], [tip[0] + ah * Math.cos(a) + aw * Math.sin(a), tip[1] + ah * Math.sin(a) - aw * Math.cos(a)]], { w: 0.18, closed: true, fill: true });
    const rx = kx + dir * run;
    S.P([[kx, ky], [rx, ky]], { w: 0.18 });
    const t0 = Math.min(kx, rx) + 6 + sw;                              // fillet: upright leg on the left, below the line (arrow side), and over it when both sides are welded
    if (g) {   // a bevel groove on the arrow's side: upright leg on the left, the root opening inside, the angle under it; across the line the backing bar, or the weld of the gouged back
      S.P([[t0, ky - 4], [t0, ky], [t0 + gw, ky - 4]], { w: 0.18 });
      if (root) S.T(root, t0 + 0.4, ky - 3.8, 1.8);
      S.T(fmt(g.angle) + '°', t0 + gw / 2, ky - 6.6, 2, { align: 'center' });
      if (se) S.T(se, t0 - 0.8, ky - 2.6, 2, { align: 'right' });   // S(E): the depth of the bevel and the effective throat
      if (g.double) {   // a double bevel: the same groove on the other side of the line too, its S(E) with it; the back is gouged by the joint itself
        S.P([[t0, ky + 4], [t0, ky], [t0 + gw, ky + 4]], { w: 0.18 });
        S.T(fmt(g.angle) + '°', t0 + gw / 2, ky + 5, 2, { align: 'center' });
        if (se) S.T(se, t0 - 0.8, ky + 0.8, 2, { align: 'right' });
      } else
      // across the line the backing bar, or the weld of the gouged back; a partial penetration is welded from the arrow side only
      if (!pjp && g.bar) S.P([[t0, ky], [t0, ky + 1.5], [t0 + gw, ky + 1.5], [t0 + gw, ky]], { w: 0.18 });
      else if (!pjp) S.P([0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => [t0 + gw / 2 - Math.cos(i * Math.PI / 8) * 1.8, ky + Math.sin(i * Math.PI / 8) * 1.8]), { w: 0.18 });
    } else if (size && !cjp && !pjp) for (const sg of both ? [-1, 1] : [-1]) {
      S.P([[t0, ky], [t0, ky + sg * 2.6], [t0 + 2.6, ky]], { w: 0.18, closed: true });
      S.T(wsz(size), t0 - 0.8, sg < 0 ? ky - 2.4 : ky + 0.8, 2, { align: 'right' });
    }
    if (note) weldTail(S, [rx, ky], dir, note);
    S.taken.push(box(dir, up), ...(g ? [0.4, 0.6, 0.8].map((f) => spot(f, dir, up)) : []));   // and a groove's broken leader
    if (allAround) S.C([kx, ky], 1.2, { w: 0.18 });
    S.welds.push({ x: tip[0], y: tip[1], size, allAround, ...(both ? { both } : {}), ...(cjp ? { cjp } : {}), ...(pjp ? { pjp } : {}), ...(note ? { note } : {}) });
}

/** The symbol of a weld put in by hand (hand-welds.js): it may say more than those above (a pitch, two sizes, a plug, site work), so weld-symbol.js draws it, in the first of the same places that is free. */
function drawHandSymbol(S, tip, size, { hand, turn, tail, groove, reach, lift, below, dir: want }) {
  const weld = tail ? { ...hand, tail: [hand.tail, tail].filter(Boolean).join(' ') } : hand, none = { P() {}, C() {}, T() {} }, at = ([d, u, far = reach]) => ({ knee: [tip[0] + d * far, tip[1] + u], dir: d, h: 2 });
  const box = (way) => { const b = drawWeld(none, at(way), weld), up = Math.abs(way[1]) > 0; return { x0: b.x0 - 0.5, x1: b.x1 + 0.5, y0: b.y0 - (up ? 0.4 : 0), y1: b.y1 + 0.4 }; };
  const ups = [...(groove ? [] : [6]), 9.5, 13, 16.5, 20, 23.5, 27, 30.5].map((u) => u + lift), ways = (below ? [...ups.map((u) => -u), ...ups] : ups).flatMap((u) => [[want, u], [-want, u]]);
  const way = ways.find((q) => S.open(box(q))) || (turn && [...[14, 22, 30, 38, 46].flatMap((far) => ways.map(([d, u]) => [d, u, far])), ...ways.map(([d, u]) => [d, -u])].find((q) => S.open(box(q)))) || ways[0];   // turn: with no room over it, farther out or under it
  drawWeld(S, { tips: [tip], ...at(way) }, weld);
  S.taken.push(box(way));
  S.welds.push({ x: tip[0], y: tip[1], size, allAround: !!weld.around, hand: true, ...(weld.tail ? { note: weld.tail } : {}) });
}

/** The tail of a weld symbol, at the end of its reference line, with what it says. */
function weldTail(S, [x, y], dir, text) {
  S.P([[x + dir * 2, y + 2], [x, y], [x + dir * 2, y - 2]], { w: 0.18 });
  S.T(text, x + dir * 2.7, y - 0.7, 2, dir < 0 ? { align: 'right' } : {});
}

/** A weld in words for the notes: its size and place, or that it is still to be decided. */
export const weldWords = (w, marks) => (w.dc ? t('sheet.weld.dc', { weld: plainWords(w, marks) }) : plainWords(w, marks));
const plainWords = (w, marks) => (w.hand ? handWords(w, marks) : (w.run ? (s) => s + ': ' + t(w.run.end > 0 ? 'beamplate.weld.run-end' : 'beamplate.weld.run', { lap: lenText(w.run.lap), end: lenText(w.run.end), l: lenText(w.length) }) : (s) => s)(t(w.kind === 'pjp' ? (weldPending(w) ? 'sheet.weld.pjp.pending' : w.groove?.double ? 'sheet.weld.pjp.double' : 'sheet.weld.pjp') : w.kind === 'cjp' ? 'sheet.weld.cjp' : w.size ? 'sheet.weld' : 'sheet.weld.pending', {
  ...(w.kind === 'pjp' ? { s: fmt1(w.groove?.depth || 0), e: fmt1(w.groove?.throat || 0), angle: fmt(w.groove?.angle || 0), root: w.groove?.root > 0 ? t('sheet.weld.pjp.root', { root: fmt1(w.groove.root) }) : '' } : {}), size: wsz(w.size), where: whereOf(w).toLowerCase(), between: w.between.map((id) => marks.partMark.get(id)).join(' ' + t('sheet.weld.to') + ' '),
  ...(w.kind === 'cjp' ? { how: t('sheet.weld.cjp.' + (!w.groove ? 'wps' : w.groove.double ? 'double' : w.groove.bar ? 'bar' : 'gouge'), w.groove ? { angle: fmt(w.groove.angle), root: lenText(w.groove.root) } : {}) } : {}) })));
/** One put in by hand: its kind and size, the parts, its sides, its pitch, and that it is made on site. */
const handWords = (w, marks) => [t('hweld.words', { kind: handName(w), between: w.between[0] === w.between[1] ? t('hweld.words.self', { mark: marks.partMark.get(w.between[0]) }) : w.between.map((id) => marks.partMark.get(id)).join(' ' + t('sheet.weld.to') + ' ') }), ...(w.sides === 'both' || w.sides === 'stagger' ? [t('hweld.words.' + w.sides)] : []), ...(w.pitch ? [t(w.kind === 'plug' ? 'hweld.words.spacing' : 'hweld.words.pitch', { len: lenText(w.len || 0), pitch: lenText(w.pitch) })] : []), ...(w.allRound ? [t('hweld.words.round')] : []), ...(w.field ? [t('hweld.words.field')] : []), ...(w.tail ? [w.tail] : [])].join(', ');
const handName = (w) => t('hweld.kind.' + w.kind + (w.size || w.kind === 'cjp' ? '' : '.unset'), { size: w.size ? wsz(w.size) + (w.sizeFar ? ' / ' + wsz(w.sizeFar) : '') : '', s: fmt1(w.groove?.depth || 0), e: fmt1(w.groove?.throat || 0) });
/** A text in lines no wider than w mm at height h, broken between words; the lines after the first are set in. */
export function wrapped(text, w, h) {
  const out = [];
  for (const word of text.split(' ')) { const last = out[out.length - 1]; if (last !== undefined && textWidth(last + ' ' + word, h) <= w) out[out.length - 1] = last + ' ' + word; else out.push(out.length ? '   ' + word : word); }
  return out;
}
/** What the symbol of a weld needs to know about it. */
export const weldLook = (w) => ({ ...(w.dc ? { dc: true } : {}), allAround: !!w.allRound, both: !!w.both, ...(w.hand ? { hand: weldFrom(w) } : {}), ...(w.kind === 'cjp' ? { cjp: w.groove || {} } : w.kind === 'pjp' ? { pjp: w.groove || {} } : {}) });

/** Paper box of a text item (axis-aligned around its turned outline), padded 0.4 mm. */
function textBox(s, x, y, h, o = {}) {
  const w = textWidth(s, h, o.bold), a = o.rot || 0, c = Math.cos(a), sn = Math.sin(a);
  const dx = o.align === 'center' ? -w / 2 : o.align === 'right' ? -w : 0;
  const pts = [[dx, -0.25 * h], [dx + w, -0.25 * h], [dx + w, h], [dx, h]].map(([u, v]) => [x + u * c - v * sn, y + u * sn + v * c]);
  return { x0: Math.min(...pts.map((p) => p[0])) - 0.4, x1: Math.max(...pts.map((p) => p[0])) + 0.4, y0: Math.min(...pts.map((p) => p[1])) - 0.4, y1: Math.max(...pts.map((p) => p[1])) + 0.4 };
}
/** Inside the frame and under the sheet's heading. */
const onSheet = (b) => b.x0 > 11 && b.x1 < SHEET.w - 11 && b.y1 < SHEET.h - 26;
const overlap = (a, b) => a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1;

const LEADER_NEAR = 20, LEADER_MAX = 40, LEADER_LEVEL = 80;   // mm on the paper
/** True when the segment p–q meets the box. */
function crossesBox(p, q, b) {
  let t0 = 0, t1 = 1;
  for (const [v, d, lo, hi] of [[p[0], q[0] - p[0], b.x0, b.x1], [p[1], q[1] - p[1], b.y0, b.y1]]) {
    if (Math.abs(d) < 1e-9) { if (v <= lo || v >= hi) return false; continue; }
    const m = (lo - v) / d, n = (hi - v) / d;
    t0 = Math.max(t0, Math.min(m, n)); t1 = Math.min(t1, Math.max(m, n));
  }
  return t1 > t0;
}
/** True when a line or circle of the sheet runs through the letters of a label put at x, y, or within pad mm of them. tail: through those of its end only. */
function linesAt(S, s, x, y, h, o = {}, pad = 0, tail = '') {
  // in the label's own axes, the letters alone: no descender or padding, so a label may stand close to its part
  const w = textWidth(s, h, o.bold), a = o.rot || 0, c = Math.cos(a), sn = Math.sin(a), dx = o.align === 'center' ? -w / 2 : o.align === 'right' ? -w : 0;
  const L = ([px, py]) => [(px - x) * c + (py - y) * sn, (y - py) * -c - (px - x) * sn], box = { x0: dx + (tail ? w - textWidth(tail, h, o.bold) : 0) - pad, x1: dx + w + pad, y0: -pad, y1: 0.72 * h + pad };
  // that box on the sheet: what stays off it cannot run through it
  const xs = [box.x0, box.x1].flatMap((u) => [box.y0, box.y1].map((v) => x + u * c - v * sn)), ys = [box.x0, box.x1].flatMap((u) => [box.y0, box.y1].map((v) => y + u * sn + v * c));
  return itemsIn(S, Math.min(...xs) - 0.01, Math.min(...ys) - 0.01, Math.max(...xs) + 0.01, Math.max(...ys) + 0.01, (it) => {
    if (it.k === 'circle') { const q = L(it.c), near = Math.hypot(Math.max(box.x0 - q[0], 0, q[0] - box.x1), Math.max(box.y0 - q[1], 0, q[1] - box.y1)), far = Math.hypot(Math.max(q[0] - box.x0, box.x1 - q[0]), Math.max(q[1] - box.y0, box.y1 - q[1])); return near < it.r && far > it.r; }
    return crossesBox(L(it.p), L(it.q), box);
  });
}
const CELL = 8;   // mm
/** Is `f` true of one of the line segments { p, q } and circles drawn so far whose box meets x0 … y1? They are kept by paper cells, filled as the sheet grows; one in several cells may be asked again. */
function itemsIn(S, x0, y0, x1, y1, f) {
  const at = (v) => Math.floor(v / CELL), ix = S.index || (S.index = { done: 0, cells: new Map() });
  const put = (o, x0, y0, x1, y1) => {
    o.box = [x0, y0, x1, y1]; const slant = o.p && x1 - x0 > CELL && y1 - y0 > CELL, y = (x) => o.p[1] + (o.q[1] - o.p[1]) * Math.max(0, Math.min(1, (x - o.p[0]) / (o.q[0] - o.p[0])));
    for (let i = at(x0); i <= at(x1); i++) {      // a long slanting line: only the cells it goes through, not all of its box
      const u = slant && y(i * CELL), v = slant && y((i + 1) * CELL), a = slant ? Math.min(u, v) - 0.01 : y0, b = slant ? Math.max(u, v) + 0.01 : y1;
      for (let j = at(a); j <= at(b); j++) { const k = cellKey(i, j), l = ix.cells.get(k); if (l) l.push(o); else ix.cells.set(k, [o]); }
    }
  };
  for (; ix.done < S.items.length; ix.done++) {
    const it = S.items[ix.done];
    if (it.k === 'circle') put({ k: 'circle', c: it.c, r: it.r }, it.c[0] - it.r, it.c[1] - it.r, it.c[0] + it.r, it.c[1] + it.r);
    else if (it.k === 'path') it.pts.forEach((p, i) => { const q = it.pts[i + 1] || (it.closed ? it.pts[0] : null); if (q) put({ k: 'line', p, q }, Math.min(p[0], q[0]), Math.min(p[1], q[1]), Math.max(p[0], q[0]), Math.max(p[1], q[1])); });
  }
  for (let i = at(x0); i <= at(x1); i++) for (let j = at(y0); j <= at(y1); j++) for (const o of ix.cells.get(cellKey(i, j)) || []) if (o.box[0] <= x1 && o.box[2] >= x0 && o.box[1] <= y1 && o.box[3] >= y0 && f(o)) return true;
  return false;
}
/** Is nothing drawn, nor any place taken, in a rectangle of the sheet given by its four corners in turn? box: the one round it. */
function clearRect(S, [o, a, , c], b) {
  const w = Math.hypot(a[0] - o[0], a[1] - o[1]), h = Math.hypot(c[0] - o[0], c[1] - o[1]), L = (p) => [((p[0] - o[0]) * (a[0] - o[0]) + (p[1] - o[1]) * (a[1] - o[1])) / w, ((p[0] - o[0]) * (c[0] - o[0]) + (p[1] - o[1]) * (c[1] - o[1])) / h], r = { x0: 0, x1: w, y0: 0, y1: h };
  return onSheet(b) && !S.taken.some((t) => overlap(t, b)) && !itemsIn(S, b.x0, b.y0, b.x1, b.y1, (it) => { if (it.k !== 'circle') return crossesBox(L(it.p), L(it.q), r); const q = L(it.c); return Math.hypot(Math.max(-q[0], 0, q[0] - w), Math.max(-q[1], 0, q[1] - h)) < it.r; });
}
/**
 * The shortest leader from one of the points `ats` to a place for a level label: the label and the leader clear of the
 * taken boxes, and with clearLines the label clear of the lines drawn. Null when there is none within reach.
 * past: the leader may go over other leaders, but over no word of the sheet, those of its dimensions too.
 */
function leaderSpot(S, s, h, ats, clearLines, reach, past = false) {
  const far = reach + textWidth(s, h) + 2, taken = S.taken.filter((t) => ats.some((q) => t.x0 < q[0] + far && t.x1 > q[0] - far && t.y0 < q[1] + far && t.y1 > q[1] - far));
  // those boxes by cells of the paper, for each try looks only at the ones by its label and its leader; a leader may start inside a box, and that one does not stop it
  const at8 = (v, lo, hi) => Math.floor(Math.max(lo, Math.min(hi, v)) / 8), xs = ats.map((q) => q[0]), ys = ats.map((q) => q[1]), X0 = Math.min(...xs) - far, X1 = Math.max(...xs) + far, Y0 = Math.min(...ys) - far, Y1 = Math.max(...ys) + far, cells = new Map(), w = textWidth(s, h);
  for (const t of taken) for (let i = at8(t.x0, X0, X1); i <= at8(t.x1, X0, X1); i++) for (let j = at8(t.y0, Y0, Y1); j <= at8(t.y1, Y0, Y1); j++) { const k = cellKey(i, j), l = cells.get(k); if (l) l.push(t); else cells.set(k, [t]); }
  const any = (x0, y0, x1, y1, f) => { for (let i = at8(x0 - 0.01, X0, X1), I = at8(x1 + 0.01, X0, X1); i <= I; i++) for (let j = at8(y0 - 0.01, Y0, Y1), J = at8(y1 + 0.01, Y0, Y1); j <= J; j++) { const l = cells.get(cellKey(i, j)); if (l && l.some(f)) return true; } return false; };
  const under = ats.map((q) => new Set(taken.filter((t) => overlap(t, { x0: q[0] - 0.01, x1: q[0] + 0.01, y0: q[1] - 0.01, y1: q[1] + 0.01 }))));
  const words = past ? S.items.filter((q) => q.k === 'text' && q.dim).map((q) => textBox(q.s, q.x, q.y, q.h, q)).filter((t) => t.x0 < X1 && t.x1 > X0 && t.y0 < Y1 && t.y1 > Y0) : null;   // every other word is in taken
  for (let r = 5; r <= reach; r += 1.5) for (const [n, at] of ats.entries()) for (let i = 0; i < 24; i++) {
    const a = (i + 0.5) * Math.PI / 12, end = [at[0] + r * Math.cos(a), at[1] + r * Math.sin(a)], right = end[0] >= at[0];
    const x = end[0] + (right ? 0.6 : -0.6), y = end[1] - 0.36 * h, o = right ? {} : { align: 'right' }, x0 = x + (right ? 0 : -w), b = { x0: x0 - 0.4, x1: x + ((right ? 0 : -w) + w) + 0.4, y0: y + -0.25 * h - 0.4, y1: y + h + 0.4 };   // textBox's, to the last digit
    if (b.x0 < AREA.x0 || b.x1 > AREA.x1 || b.y0 < AREA.y0 || b.y1 > AREA.y1 || any(b.x0, b.y0, b.x1, b.y1, (t) => overlap(t, b))) continue;
    if (any(Math.min(at[0], end[0]), Math.min(at[1], end[1]), Math.max(at[0], end[0]), Math.max(at[1], end[1]), (t) => !under[n].has(t) && !(past && t.leader) && crossesBox(at, end, t))) continue;
    if (words && words.some((t) => overlap(t, b) || crossesBox(at, end, t))) continue;
    if (clearLines && linesAt(S, s, x, y, h, o, 0.7)) continue;   // the margin keeps it from fitting inside another part
    return { x, y, o, at, end, r };
  }
  return null;
}

/** Unique sorted values (within tol). */
export function uniq(vals, tol = 0.5) {
  const s = [...vals].filter(Number.isFinite).sort((a, b) => a - b), o = [];
  for (const v of s) if (!o.length || v - o[o.length - 1] > tol) o.push(v);
  return o;
}

/** Convex hull (Andrew's monotone chain), counter-clockwise. */
export function hull(pts) {
  const p = [...pts].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  if (p.length < 3) return p;
  const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lo = [], up = [];
  for (const q of p) { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], q) <= 1e-9) lo.pop(); lo.push(q); }
  for (let i = p.length - 1; i >= 0; i--) { const q = p[i]; while (up.length >= 2 && cr(up[up.length - 2], up[up.length - 1], q) <= 1e-9) up.pop(); up.push(q); }
  return lo.slice(0, -1).concat(up.slice(0, -1));
}

/**
 * Hidden lines (0.4 D12). runsBehind(pts, closed, occluders) splits a polyline (paper points) where it passes inside any
 * occluder polygon (paper points; concave ones too): [{ pts, hidden }] in order. A point on an occluder's edge (within
 * 0.05 mm) counts as visible, so outlines that meet or share an edge stay drawn.
 */
export function runsBehind(pts, closed, occluders) {
  const segs = [];
  const n = pts.length;
  for (let i = 0; i < (closed ? n : n - 1); i++) segs.push([pts[i], pts[(i + 1) % n]]);
  const out = [];
  const push = (a, b, hidden) => {
    const last = out[out.length - 1];
    if (last && last.hidden === hidden && Math.hypot(last.pts[last.pts.length - 1][0] - a[0], last.pts[last.pts.length - 1][1] - a[1]) < 1e-9) last.pts.push(b);
    else out.push({ pts: [a, b], hidden });
  };
  for (const [a, b] of segs) {
    const ts = [0, 1];
    for (const o of occluders) for (let k = 0; k < o.length; k++) {
      const t = segX(a, b, o[k], o[(k + 1) % o.length]);
      if (t !== null && t > 1e-9 && t < 1 - 1e-9) ts.push(t);
    }
    ts.sort((x, y) => x - y);
    for (let k = 0; k + 1 < ts.length; k++) {
      if (ts[k + 1] - ts[k] < 1e-9) continue;
      const P = (t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
      const m = P((ts[k] + ts[k + 1]) / 2);
      const hidden = occluders.some((o) => inPoly(m, o) && edgeDist(m, o) > 0.05);
      push(P(ts[k]), P(ts[k + 1]), hidden);
    }
  }
  return out;
}
function segX(a, b, c, d) {
  const r = [b[0] - a[0], b[1] - a[1]], q = [d[0] - c[0], d[1] - c[1]];
  const den = r[0] * q[1] - r[1] * q[0];
  if (Math.abs(den) < 1e-12) return null;
  const t = ((c[0] - a[0]) * q[1] - (c[1] - a[1]) * q[0]) / den, u = ((c[0] - a[0]) * r[1] - (c[1] - a[1]) * r[0]) / den;
  return u >= -1e-9 && u <= 1 + 1e-9 ? t : null;
}
function inPoly(p, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i], b = poly[j];
    if ((a[1] > p[1]) !== (b[1] > p[1]) && p[0] < ((b[0] - a[0]) * (p[1] - a[1])) / (b[1] - a[1]) + a[0]) inside = !inside;
  }
  return inside;
}
function edgeDist(p, poly) {
  let best = Infinity;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length], ab = [b[0] - a[0], b[1] - a[1]], L2 = ab[0] * ab[0] + ab[1] * ab[1];
    const k = L2 ? Math.max(0, Math.min(1, ((p[0] - a[0]) * ab[0] + (p[1] - a[1]) * ab[1]) / L2)) : 0;
    best = Math.min(best, Math.hypot(p[0] - a[0] - ab[0] * k, p[1] - a[1] - ab[1] * k));
  }
  return best;
}
let SPLICES = null;                // how the members are spliced in the shop (splice-nc.js, memberSplices)
let STACKED = false;              // assembly drawings in stacked views, each with its own dimensions (stacked-rows.js)
let BELOW = false;                // a third view of the member, from below its main axis, on assembly drawings with room for it
let SECTIONS = false;             // lettered sections at each group of plates in place of the end views (node-sections.js)
let PLACES = null;                // the model state while assembly drawings list where each one goes (site-places.js)
let MODEL = null;                 // { state } of the sheets being drawn: how the project has them written (sheet-gen.js)
const written = () => !!MODEL && sheetGenOn(MODEL.state);
const said = (word) => !!MODEL && says(MODEL.state, word);
/**
 * The way a few things were drawn before: a second weld at one spot had no symbol of its own though it was on both sides and the first was not, and a site detail had
 * room for fewer lines, so a plate could be cut from its list. A sheet issued like that stays like that for as long as nothing else on it changes (asIssued). `met`: a sheet had such a case.
 */
const EARLIER = { on: false, met: false }, asLater = () => { EARLIER.met = true; return !EARLIER.on; };
export function asEarlier(fn) { const was = EARLIER.on; EARLIER.on = true; try { return fn(); } finally { EARLIER.on = was; } }
let UNPLACED = null;             // heights (one-flange.js) that a section of the assembly sheet being drawn has no clear place for: its notes, made before the section, say them
let AWAY = null;                  // keys of the weld groups (weld-typ.js) that have no clear place on the assembly sheet being drawn: they are on the sheet after it
/** The welds of an assembly sheet, those alike together; null without the word 'typ'. */
function typOf(G, marks) {
  if (!said('typ')) return null;
  const TY = typGroups(G, { marks, state: MODEL.state, weldId, edits: sheetNow().weldEdits || [], own: G.main.id, shown: sheetNow().welds });
  for (const g of TY.groups) if (AWAY?.has(g.key) && !g.by) g.away = true;
  return TY;
}
const typNotes = (TY, built, marks, G, row, stacked) => [...TY.kinNotes((w) => weldWords(w, marks), stacked ? 0 : Math.max(0, -G.ext[0][0])), ...otherQuality(MODEL.state, built, marks, row), ...typSee(TY, row)];
/** Which sheet has the symbols that this one has no clear place for: it stays on this one when the other notes go. */
const typSee = (TY, row) => { const away = TY.groups.filter((g) => g.away); return away.length ? [t('typ.sheet.see', { n: away.reduce((n, g) => n + g.n, 0), sheet: weldsNo(row.mark) })] : []; };
/** The sheet drawn again with those groups on a sheet of their own, `more` besides the ones that are there already. */
function withAway(more, fn) { const was = AWAY; AWAY = new Set([...(was || []), ...more.map((g) => g.key)]); try { return fn(); } finally { AWAY = was; } }
let UNCUT = false;               // the lettered sections had no room: the sheet has its end views, and with the words that take room it says so
function withoutCuts(fn) { const was = UNCUT; UNCUT = true; try { return withSheet({ sections: false }, fn); } finally { UNCUT = was; } }
/** What is fixed along a girder or a column (hole-names.js), where the project says it. */
const fixedOf = (built, marks, row) => (said('names') ? namesOf({ state: MODEL.state, built, marks }, row, holeGeom, APPROVAL) : null);
const heightKeys = (l) => (l || []).map((g) => g.vals + '@' + (g.x0 ?? '') + (g.where || '')).join();
/** The sheet drawn again with those heights in its notes; null after a few tries, or when nothing is new. */
function withUnplaced(lost, fn) { const was = UNPLACED, l = [...(was?.list || []), ...lost.filter((g) => !(was?.list || []).some((q) => heightKeys([q]) === heightKeys([g])))]; if (l.length === (was?.list.length || 0)) return null; UNPLACED = { list: l }; try { return fn(); } finally { UNPLACED = was; } }
const typRoom = () => ({ x0: 13, x1: SHEET.w - 13, y0: 13, y1: SHEET.h - 28, fixed: true, far: true, boxes: SHEET.strip ? [] : [{ x0: SHEET.w - TB.w - 122, x1: SHEET.w, y0: 0, y1: Math.max(54, TB.h + 12) }] });
let APPROVAL = false;             // while the approval sheets are drawn: the plans and elevations with each member's section instead of its mark
let ASM_DIMS = 'all';             // what assembly drawings dimension: 'all'; 'plates' = where the attached parts go, the holes being on each part's drawing; 'locate' = the same with one hole of each plate (plate-locate.js)
let ASM_3D = true;                // a 3D view on assembly drawings with room for one
/** A sheet is tried anew: what its last try said of the scales asked for (sheet-context.js) does not count. */
const saidOver = (list = []) => { sheetNow().said?.splice(0, Infinity, ...list); };
let HIDDEN = true;                // hidden-line removal on (drawingSet's hiddenLines; off only to compare in tests)
/**
 * fn() with some of what sheets are drawn with changed, put back after it however it ends: paper, block and office (the sheet, the office's words or title block or null, and the drawing area they leave), area (that
 * alone), dims (dim-style.js), layout, sections, below, places (the state, or null), approval, asmDims, asm3d, hiddenLines, splices, scale and said (sheet-context.js
 * onSheet). What `o` does not name stays. A sheet with options of its own is drawn, and later given its title block, inside this.
 */
export function withSheet(o, fn) {
  const was = [{ ...SHEET }, { ...TB }, OFFICE, WORDS, BLOCK, AREA, SPLICES, STACKED, BELOW, SECTIONS, PLACES, APPROVAL, ASM_DIMS, ASM_3D, HIDDEN, MODEL], has = (k) => o[k] !== undefined;
  try {
    if (has('office')) { OFFICE = o.office?.block ? o.office : null; WORDS = officeWords(o.office); }
    if (has('paper') || has('block') || has('office')) usePaper(o.paper ?? SHEET.key, o.block ?? BLOCK, OFFICE?.block);
    if (has('area')) AREA = o.area;
    if (has('splices')) SPLICES = o.splices;
    if (has('layout')) STACKED = o.layout === 'stacked';
    if (has('below')) BELOW = o.below;
    if (has('sections')) SECTIONS = o.sections;
    if (has('model')) MODEL = o.model;
    if (has('places')) PLACES = o.places;
    if (has('approval')) APPROVAL = o.approval;
    if (has('asmDims')) ASM_DIMS = o.asmDims;
    if (has('asm3d')) ASM_3D = o.asm3d;
    if (has('hiddenLines')) HIDDEN = o.hiddenLines;
    const run = has('scale') ? () => drawnOn({ scale: o.scale, said: o.said || null, letters: o.letters || null, welds: o.welds || null, rollNote: o.rollNote || '', weldEdits: o.weldEdits || null, weldPages: o.weldPages || null }, fn) : fn;
    return o.dims ? withDims(o.dims, run) : run();
  } finally {
    Object.assign(SHEET, was[0]); Object.assign(TB, was[1]);
    [, , OFFICE, WORDS, BLOCK, AREA, SPLICES, STACKED, BELOW, SECTIONS, PLACES, APPROVAL, ASM_DIMS, ASM_3D, HIDDEN, MODEL] = was;
  }
}
/** Draws a polyline with its runs behind occluders left out (hidden = null) or in the hidden style. */
function drawHidden(S, pts, style, closed, occluders, hidden) {
  if (!occluders.length || !HIDDEN) { S.P(pts, { ...style, closed }); return; }
  const runs = runsBehind(pts, closed, occluders);
  if (runs.every((r) => !r.hidden)) { S.P(pts, { ...style, closed }); return; }
  for (const r of runs) if (!r.hidden) S.P(r.pts, style); else if (hidden) S.P(r.pts, hidden);
}

/** Corners of a part's section box swept from t0 to t1 along it (world). */
function boxCorners(part, t0 = 0, t1 = part.length) {
  if (part.shell) return worldMesh(part).P;   // shell.js
  if (part.outline && t0 < 1e-3 && t1 > part.length - 1e-3) return worldCorners(part);   // FX.852: the plate's own corners
  const w = part.profile.width / 2, d = part.profile.depth / 2, out = [];
  if (part.curve?.kind && !part.rolled) return stations(part.curve, t0, t1).flatMap((x) => [[-w, -d], [w, -d], [w, d], [-w, d]].map(([u, v]) => rolledPoint(part, x, u, v)));
  // a plane-cut end (mitre) puts each corner on its cut face
  const at = (t, u, v) => (part.endCuts?.start && Math.abs(t) < 1e-9 ? endX(part, 'start', u, v) : part.endCuts?.end && Math.abs(t - part.length) < 1e-9 ? endX(part, 'end', u, v) : t);
  for (const t of [t0, t1]) for (const [u, v] of [[-w, -d], [w, -d], [w, d], [-w, d]]) out.push(toWorld(part.frame, at(t, u, v), u, v, part.voff));
  return out;
}

/** The corners (world) of a bent plate as it stands: a list for each leg and each bend, in turn. */
export function bentLegs(part) {
  const B = part.bends, t2 = part.profile.t / 2, w = part.profile.width / 2, cuts = [0, ...B.bends.flatMap((q) => [q.s0, q.s1]), part.length];
  return cuts.slice(1).map((end, i) => {   // leg, bend, leg …
    const n = i % 2 ? 8 : 1, pts = [];
    for (let k = 0; k <= n; k++) for (const [u, v] of [[-w, -t2], [w, -t2], [w, t2], [-w, t2]]) { const [V, X] = formed(B, v, cuts[i] + (end - cuts[i]) * k / n); pts.push(toWorld(part.frame, X, u, V, part.voff)); }
    return pts;
  });
}

/** A hole's center (world), axis (world, unit) and the thickness it goes through. */
export function holeGeom(part, h) {
  const f = part.curve?.kind && !part.rolled ? { ...part.frame, ...dirAt(part, h.x) } : part.frame, spot = holeSpot(part.profile, h);
  if (part.bends) { const [v, x] = formed(part.bends, spot.v, h.x), a = turnAt(part.bends, h.x), dir = add(mul(f.x, Math.cos(a)), mul(f.v, Math.sin(a))); return { c: toWorld(f, x, spot.u, v, part.voff), axis: add(mul(f.v, Math.cos(a)), mul(f.x, -Math.sin(a))), t: spot.t, d: h.d, ...(h.slot ? { run: h.slot.run, along: (([c, s]) => add(mul(dir, c), mul(f.u, s)))(slotDir(h)) } : {}) }; }   // a bent plate: where the bends put the hole
  return { c: toWorld(f, h.x, spot.u, spot.v, part.voff), axis: spot.axis === 'u' ? f.u : f.v, t: spot.t, d: h.d, ...(h.slot ? { run: h.slot.run, along: (([c, s]) => add(mul(f.x, c), mul(h.face === 'web' ? f.v : f.u, s)))(slotDir(h)) } : {}) };
}

function frameOfSheet(S) { S.rect(10, 10, SHEET.w - 10, SHEET.h - 10, STYLE.thick); }

function titleBlock(S, tb, ptb = null) {
  const office = WORDS, drawnBy = ptb?.drawnBy ? '' : office.drawnBy;   // a project's own drawn by is printed with its name and client: not two names
  const x0 = SHEET.w - 170, y0 = 10, x1 = SHEET.w - 10, y1 = 52, mid = SHEET.w - 90;
  const box = hasOffice(office) ? x1 - OFFICE_BOX : x1;   // the office's logo, name and address take the right end of the rows
  S.rect(x0, y0, x1, y1, STYLE.thick);
  S.T(tb.title, x0 + 2, y1 - 6, 3.6, { bold: true });
  const under = [tb.subtitle, ...(tb.project || [])].filter(Boolean), job = jobWords(office, tb.project);   // tb.project: the project's name, client and drawn by (SC.7, SuperCad Studio's export set)
  if (job.length) jobLines([...under, ...job], x1 - x0 - 4, [2.2, 1.8], 2).forEach(([s, h], i, all) => S.T(s, x0 + 2, all.length > 1 ? y1 - 9.2 - 2.6 * i : y1 - 10.5, h));
  else if (tb.subtitle || tb.project) S.T(under.join('   '), x0 + 2, y1 - 10.5, 2.2);
  const rows = [[t('sheet.tb.drawing'), tb.number, t('sheet.tb.scale'), tb.scale], [t('sheet.tb.model'), tb.model, t('sheet.tb.model-ref'), tb.ref], [t('sheet.tb.date'), tb.date, t('sheet.tb.sheet'), tb.sheet]];
  S.P([[x0, y1 - 12.5], [x1, y1 - 12.5]], STYLE.thin);
  rows.forEach((r, i) => {
    const y = y1 - 12.5 - (i + 1) * 8.5;
    S.P([[x0, y], [i < rows.length - 1 ? box : x1, y]], STYLE.thin);
    // beside the office's box a long value (a model's name) is written smaller, never into the box
    const [name, nh] = box < x1 ? fitText(r[1], 2.6, mid - x0 - 3, i === 0) : [r[1] || '', 2.6], [value, vh] = box < x1 ? fitText(r[3], 2.6, box - mid - 3) : [r[3] || '', 2.6];
    S.T(r[0], x0 + 2, y + 5.6, 1.8); S.T(name, x0 + 2, y + 1.6, nh, { bold: i === 0 });
    S.T(r[2], mid + 2, y + 5.6, 1.8); S.T(value, mid + 2, y + 1.6, vh);
  });
  const dateRow = y1 - 12.5 - rows.length * 8.5;
  S.P([[mid, dateRow], [mid, y1 - 12.5]], STYLE.thin);   // down to the last row: the footer runs under it
  if (box < x1) officeBox(S, [box, dateRow, x1, y1 - 12.5], office);
  if (drawnBy) {   // who drew it, beside the date
    const [value, h] = fitText(drawnBy, 2.6, mid - x0 - 43);
    S.P([[x0 + 40, dateRow], [x0 + 40, dateRow + 8.5]], STYLE.thin);
    S.T(t('sheet.side.drawn'), x0 + 42, dateRow + 5.6, 1.8); S.T(value, x0 + 42, dateRow + 1.6, h);
  }
  S.T(t(dimStyle().units === 'ftin' ? 'sheet.tb.footer-ftin' : 'sheet.tb.footer'), x0 + 2, y0 + 1, 1.7);
}

/** Where a sheet stands: the note of its last issue, or that it was never issued or has changed since. */
function statusOf(log, hash) {
  const last = log[log.length - 1]; if (log.status) return log.status;   // a sheet that is not issued says where it stands itself (load-sheet.js)
  return !last ? t('issue.st.new') : last.hash !== hash ? t('issue.st.changed', { rev: last.rev, date: last.date }) : last.note || t('issue.st.current', { rev: last.rev, date: last.date });
}
/** The office's own block (title-block.js), k times its size; what every sheet must say and the block leaves out goes under the frame. */
function officeTitle(S, tb, log, hash, ptb, k) {
  const tpl = OFFICE.block, own = OFFICE.fields || {}, has = new Set(fieldsOf(tpl)), side = SHEET.strip > 0, x1 = SHEET.w + SHEET.strip - 10;
  const v = { project: tb.model, ...own, ...(ptb?.project ? { project: ptb.project } : {}), ...(ptb?.client ? { client: ptb.client } : {}), ...(ptb?.drawnBy ? { drawn: ptb.drawnBy } : {}),
    ...autoValues({ number: tb.plain, title: tb.title, subtitle: tb.subtitle, scale: tb.scale, sheet: tb.no, paper: paperName(SHEET.key), date: tb.date, model: tb.model, ref: tb.ref, status: statusOf(log, hash), log, rev: ptb?.revision || '' }) };
  if (!listsRevs(tpl)) revisionTable(S, log);
  drawBlock(S, tpl, side ? SHEET.w - 10 : x1 - tpl.w * k, 10, k, v, OFFICE);
  if (side) S.rect(SHEET.w - 10, 10, x1, SHEET.h - 10, STYLE.thick);
  blockFoot(S, has, { number: tb.number, sheet: tb.sheet, scale: tb.scale, date: tb.date, ref: tb.ref }, x1, t(dimStyle().units === 'ftin' ? 'sheet.tb.footer-ftin' : 'sheet.tb.footer'), jobsLeft(OFFICE.job, has, v));
}
/** Under the sheet's frame: what a title block must say and an office's own does not (drawing, sheet, scale, date, model ref), and the program's note. job: the model's own fields. */
export function blockFoot(S, has, v, x1, note, job = []) {
  const rest = [['drawing', 'number'], ['sheet', 'sheet'], ['scale', 'scale'], ['date', 'date'], ['ref', 'ref']].filter(([f, k]) => !has.has(f) && v[k]).map(([f, k]) => t('tb.f.' + f) + ': ' + v[k]), s = [...rest, note].join('   ');
  footLine(S, s, x1, job);
}
/** That line; the model's own fields go before it, or on a line of their own over it when both do not fit in one. */
export function footLine(S, s, x1, job = []) {
  const all = [...job, s].join('   '), two = job.length && textWidth(all, 1.7) > x1 - 10;
  for (const [q, y] of two ? [[job.join('   '), 7.2], [s, 4.6]] : [[all, 6]]) S.T(q, x1, y, Math.min(1.7, 1.7 * (x1 - 10) / textWidth(q, 1.7)), { align: 'right' });
}
/** The model's own fields that an office's own block does not say already in its project, client or drawn by. */
export const jobsLeft = (job, has, v) => (job || []).filter((s) => !['project', 'client', 'drawn'].some((f) => has.has(f) && v[f] && s.slice(s.indexOf(': ') + 1).trim() === v[f]));
/** What the sheets are given of the office, with the model's own title block fields (title-fields.js) in it. office: its fields (office.js), or its own title block. */
export const officeFor = (office, titleFields) => (office?.block ? { ...office, job: officeWords(blockFields([], titleFields)).job } : blockFields((office || []).filter((f) => !/^job\d$/.test(f.key)), titleFields));

/** The same down the right side, with the revisions, where the sheet stands in its approval, and boxes to sign. */
function sideTitle(S, tb, log, hash, ptb) {
  const status = statusOf(log, hash);
  sideBlock(S, SHEET, { office: WORDS, title: tb.title, sub: tb.subtitle, project: [...(tb.project?.length ? tb.project : [tb.model]), ...jobWords(WORDS, tb.project)], status, revs: log, sign: ptb?.drawnBy || '',
    rows: [[t('sheet.tb.scale'), tb.scale], [t('sheet.tb.date'), tb.date], [t('sheet.tb.model-ref'), tb.ref], [t('sheet.tb.sheet'), tb.sheet]], number: [t('sheet.tb.drawing'), tb.number] });
}

// ---------------------------------------------------------------------------------------------
// General arrangement

const VIEW_DIR = {
  plan: () => ({ R: [1, 0, 0], U: [0, 1, 0], N: [0, 0, 1] }),
  elevY: () => ({ R: [1, 0, 0], U: [0, 0, 1], N: [0, -1, 0] }),   // on a lettered grid (y = at), seen from −y
  elevX: () => ({ R: [0, 1, 0], U: [0, 0, 1], N: [1, 0, 0] }),    // on a numbered grid (x = at), seen from +x
};

/** Parameter range [t0, t1] of a part's axis inside the slab lo ≤ p·A ≤ hi, or null. */
function clipAxis(part, A, lo, hi) {
  const s0 = dot(part.frame.o, A), k = dot(part.frame.x, A), L = part.length;
  if (Math.abs(k) < 1e-9) return s0 >= lo - 1e-6 && s0 <= hi + 1e-6 ? [0, L] : null;
  let a = (lo - s0) / k, b = (hi - s0) / k;
  if (a > b) [a, b] = [b, a];
  const t0 = Math.max(0, a), t1 = Math.min(L, b);
  return t1 - t0 > 1e-6 || (t1 >= t0 && L < 1e-6) ? [t0, t1] : null;
}

/**
 * The model in one GA view: { prims: [{ kind, pts (view mm), style, part, labelAt }], bbox }.
 * view = { kind, R, U, N, A (slab axis), lo, hi }.
 */
function gaContent(state, built, marks, view) {
  const prims = [];
  const P = (p) => [dot(p, view.R), dot(p, view.U)];
  const depthOf = (pts) => { const d = pts.map((p) => dot(p, view.N)); return [Math.min(...d), Math.max(...d)]; };   // toward the viewer
  for (const part of built.parts) {
    if (part.shell) { prims.push(...shellPrims(built, part, view, P, marks.asmOf.get(part.id) === part.id ? marks.byRule?.posOf(part.id) || marks.asmMark.get(part.id) || '' : '', STYLE)); continue; }   // shell.js
    if (view.other?.(part.start, part.end)) continue;
    const x = part.frame.x, par = Math.abs(dot(x, view.N));
    const isMain = marks.asmOf.get(part.id) === part.id;
    const tag = isMain ? (marks.byRule?.posOf(part.id) || marks.asmMark.get(part.id) || '') : '';
    if (part.curve?.kind) { prims.push(...curvedPrims(part, view, P, tag, STYLE)); continue; }   // curve-view.js
    if (view.kind === 'plan' && par > 0.02 && par < 0.98) {
      // sloped member in plan: dashed, full length, on the level its upper end reaches
      const top = part.start[2] >= part.end[2] ? part.start : part.end;
      if (top[2] < view.lo || top[2] > view.hi) continue;
      if (part.bends) { prims.push(...bentPrims(part, view, P, tag)); continue; }
      const a = P(toWorld(part.frame, 0, 0, 0, part.voff)), b = P(toWorld(part.frame, part.length, 0, 0, part.voff));
      const band = part.curve ? bentBand(part, 0, part.length, P) : null, arc = band?.center;
      prims.push({ kind: 'line', pts: arc || [a, b], style: { w: 0.35, dash: [3, 1.5] }, part, tag, along: [a, b], ...(arc ? { arc, across: 0 } : {}), depth: depthOf(band ? band.corners : boxCorners(part)) });
      continue;
    }
    const r = clipAxis(part, view.A, view.lo, view.hi);
    if (!r) continue;
    const depth = depthOf(boxCorners(part, r[0], r[1]));
    // a member slanting through an elevation's band belongs to another elevation: leave it out
    if (view.kind === 'elevation' && par < 0.98 && r[1] - r[0] < part.length - 1e-6) continue;
    if (part.bends) { prims.push(...bentPrims(part, view, P, tag)); continue; }   // bend.js
    if (par >= 0.98) {
      const tm = (r[0] + r[1]) / 2, at = part.curve ? (u, v) => rolledPoint(part, tm, u, v) : (u, v) => toWorld(part.frame, tm, u, v, part.voff);
      for (const loop of part.profile.loops) prims.push({ kind: 'loop', pts: loop.map(([u, v]) => P(at(u, v))), style: STYLE.outline, part, tag, section: true, depth });
      continue;
    }
    if (part.outline && Math.abs(dot(part.frame.v, view.N)) > 0.99) {   // FX.852: seen face on: the true outline (and its cutouts)
      for (const loop of worldLoops(part)) prims.push({ kind: 'loop', pts: loop.map(P), style: STYLE.outline, part, tag, depth });
      continue;
    }
    if (part.curve) {   // rolled (curve.js): the band between its outer edges along the arc
      const band = bentBand(part, r[0], r[1], P), arc = band.center, label = { along: [arc[0], arc[arc.length - 1]], arc, across: band.width }, deep = depthOf(band.corners);
      if (band.width / view.scaleHint < 0.8) prims.push({ kind: 'line', pts: arc, style: STYLE.thick, part, tag, ...label, depth: deep });
      else prims.push({ kind: 'loop', pts: band.loop, style: STYLE.outline, part, tag, ...label, depth: deep });
      if (FLANGED[part.profile.kind] && Math.abs(dot(part.frame.v, view.N)) < 0.02) {
        for (const sg of FLANGED[part.profile.kind]) prims.push({ kind: 'line', pts: stations(part.curve, r[0], r[1]).map((x) => P(rolledPoint(part, x, 0, sg * (part.profile.depth / 2 - part.profile.tf)))), style: STYLE.thin, owner: part.id, depth: deep });
      }
      continue;
    }
    const pts = hull(boxCorners(part, r[0], r[1]).map(P));
    const a = P(toWorld(part.frame, r[0], 0, 0, part.voff)), b = P(toWorld(part.frame, r[1], 0, 0, part.voff));
    const across = hullWidth(pts, a, b);
    if (across / view.scaleHint < 0.8) prims.push({ kind: 'line', pts: [a, b], style: STYLE.thick, part, tag, along: [a, b], depth });   // too thin to outline: one heavy line
    else prims.push({ kind: 'loop', pts, style: STYLE.outline, part, tag, along: [a, b], depth });
    // flange lines where the depth of an I, a channel or a tee shows
    if (FLANGED[part.profile.kind] && Math.abs(dot(part.frame.v, view.N)) < 0.02) {
      for (const sg of FLANGED[part.profile.kind]) {
        const v = sg * (part.profile.depth / 2 - part.profile.tf);
        prims.push({ kind: 'line', pts: [P(toWorld(part.frame, r[0], 0, v, part.voff)), P(toWorld(part.frame, r[1], 0, v, part.voff))], style: STYLE.thin, owner: part.id, depth });
      }
    }
  }
  for (const ft of built.footings) {
    if (view.other?.([ft.f.x, ft.f.y, ft.f.top])) continue;
    const f = ft.f, rot = (f.rotation || 0) * Math.PI / 180, c = Math.cos(rot), s = Math.sin(rot);
    const zs = [f.top - f.H, f.top];
    if (view.kind === 'plan') { if (topOf(f) < view.lo || f.top - f.H > view.hi) continue; }
    else if (Math.abs(dot([f.x, f.y, view.A[2] ? f.top : 0], view.A) - (view.lo + view.hi) / 2) > (view.hi - view.lo) / 2 + Math.max(f.L, f.B) / 2) continue;   // DC.132: half the elevation's depth
    const corners = [];
    for (const z of zs) for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) corners.push([f.x + c * a * f.L / 2 - s * b * f.B / 2, f.y + s * a * f.L / 2 + c * b * f.B / 2, z]);
    prims.push({ kind: 'loop', pts: hull(corners.map(P)), style: STYLE.footing, footing: f, tag: view.kind === 'plan' ? [marks.footingMark?.get(f.id) || '', ...(ft.pockets || []).map(pocketText)].filter(Boolean).join('  ') : '' });
    (f.peds || []).forEach((p, i) => { const q = pedSeat(f, i); prims.push({ kind: 'loop', pts: hull([f.top, q.top].flatMap((z) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => P([q.x + c * a * p.w / 2 - s * b * p.d / 2, q.y + s * a * p.w / 2 + c * b * p.d / 2, z])))), style: STYLE.footing, footing: f }); });   // its pedestals
    for (const Q of ft.pockets || []) prims.push({ kind: 'loop', pts: hull([Q.bottom, Q.top].flatMap((z) => pocketCorners(Q).map(([x, y]) => P([x, y, z])))), style: STYLE.footing, footing: f });   // where a shear lug goes in
  }
  for (const pr of prims) if (pr.tag && pr.part?.curve) { pr.roll = seenArcs(pr.part, P); if (pr.roll && !pr.along) pr.roll.true = false; }   // its radius, chord and rise (curve-dims.js)
  if (view.kind === 'plan') for (const pr of prims) if (pr.tag && pr.part) pr.more = planWords(built, pr.part);   // studs and camber beside the mark
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const pr of prims) for (const [x, y] of pr.pts) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  return { prims, bbox: Number.isFinite(x0) ? { x0, y0, x1, y1 } : null };
}

/** A rolled part from x = a to b in a view: its center line, the outline of its outer edges, its widest width there (view mm) and its corners in the world. */
function bentBand(part, a, b, P) {
  const w = part.profile.width / 2, d = part.profile.depth / 2, xs = stations(part.curve, a, b);
  const center = xs.map((x) => P(rolledPoint(part, x, 0, 0)));
  const A = center[0], B = center[center.length - 1], L = Math.hypot(B[0] - A[0], B[1] - A[1]) || 1, nx = -(B[1] - A[1]) / L, ny = (B[0] - A[0]) / L;
  const hi = [], lo = [], corners = [];
  let width = 0;
  for (const x of xs) {
    const c = [[-w, -d], [w, -d], [w, d], [-w, d]].map(([u, v]) => rolledPoint(part, x, u, v)), q = c.map(P);
    const k = q.map(([qx, qy]) => (qx - A[0]) * nx + (qy - A[1]) * ny);
    hi.push(q[k.indexOf(Math.max(...k))]); lo.push(q[k.indexOf(Math.min(...k))]); corners.push(...c);
    width = Math.max(width, Math.max(...k) - Math.min(...k));
  }
  return { center, loop: [...hi, ...lo.reverse()], width, corners };
}

/** A bent plate (bend.js) in a GA view: seen along its bend lines, its true side; else each leg and each bend outlined, each at its own depth. */
function bentPrims(part, view, P, tag) {
  const B = part.bends;
  const at = (u, v, x) => { const [V, X] = formed(B, v, x); return toWorld(part.frame, X, u, V, part.voff); }, pieces = bentLegs(part);
  const prim = (pts, over) => { const d = over.map((p) => dot(p, view.N)); return { kind: 'loop', pts, style: STYLE.outline, part, depth: [Math.min(...d), Math.max(...d)] }; };
  const cuts = [0, ...B.bends.flatMap((q) => [q.s0, q.s1]), part.length];
  const out = Math.abs(dot(part.frame.u, view.N)) > 0.98
    ? [prim(sideLoop(B, part.profile.t, part.length).map(([x, v]) => P(toWorld(part.frame, x, 0, v, part.voff))), pieces.flat())]
    : pieces.map((pts) => prim(hull(pts.map(P)), pts));
  // the mark is written along the leg that shows longest
  let along = null, best = 0;
  for (let i = 0; i + 1 < cuts.length; i += 2) { const a = P(at(0, 0, cuts[i])), b = P(at(0, 0, cuts[i + 1])), l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l > best) { best = l; along = [a, b]; } }
  Object.assign(out[0], { tag, along });
  return out;
}

/** Width of a projected outline across the line a→b (view mm). */
function hullWidth(pts, a, b) {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
  if (L < 1e-9) return Infinity;
  const nx = -(b[1] - a[1]) / L, ny = (b[0] - a[0]) / L;
  const d = pts.map(([x, y]) => (x - a[0]) * nx + (y - a[1]) * ny);
  return Math.max(...d) - Math.min(...d);
}

/** A shear lug's pocket in a footing in words: its size on plan, how deep and the level of its bottom. */
const pocketText = (Q) => t('base.sheet.pocket-at', { w: lenText(Q.long), t: lenText(Q.wide), d: lenText(Q.top - Q.bottom), z: (Q.bottom >= 0 ? '+' : '') + lenText(Q.bottom) });

/** What the label of a prim is known by: the part, or the footing. */
const labelOf = (pr) => (pr.part ? pr.part.id : 'footing:' + pr.footing.id);
/** A general arrangement's view (S.view): the world as `v` looks at it, M its place on the paper, box = [x0, y0, x1, y1] there; v.at: a point of the plane it stands in (cad-back.js). */
const gaView = (S, id, v, M, box, prims) => S.view(id, (x) => M([x, 0])[0], (y) => M([0, y])[1], box, { o: [0, 0, 0], R: v.R, U: v.U, space: 'world', at: v.at, ids: prims.flatMap((q) => (q.part ? [q.part.id] : [])) });
/** Draws the prims at scale, with labels. M maps view mm → paper. */
function drawPrims(S, prims, M, s) {
  // hidden lines (0.4 D12): a part's lines behind a part wholly in front of it (nearer by 1 mm or more) are left out;
  // occluders are the outlined parts and sections (not footings, not single heavy lines)
  const mapped = prims.map((pr) => pr.pts.map(M));
  const bb = (q) => { const xs = q.map((p) => p[0]), ys = q.map((p) => p[1]); return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]; };
  const occ = prims.map((pr, i) => (pr.kind === 'loop' && pr.part && pr.depth ? { i, id: pr.part.id, near: pr.depth[0], poly: mapped[i], box: bb(mapped[i]) } : null)).filter(Boolean);
  prims.forEach((pr, i) => {
    const q = mapped[i], closed = pr.kind === 'loop';
    const own = pr.part ? pr.part.id : pr.owner;
    let front = [];
    if (pr.depth && !pr.footing) {
      const b = bb(q);
      front = occ.filter((o) => o.id !== own && o.near >= pr.depth[1] + 1 && o.box[0] < b[2] && o.box[2] > b[0] && o.box[1] < b[3] && o.box[3] > b[1]).map((o) => o.poly);
    }
    drawHidden(S, q, pr.style, closed, front, null);
    if (pr.part) S.region('part:' + pr.part.id, q); else if (pr.footing) S.region('footing:' + pr.footing.id, q);
  });
  curveDims(S, KIT, prims, M, s);
  // one label per main part (its first prim), and per footing
  const done = new Set(), boxes = mapped.map(bb);
  for (const pr of prims) {
    if (!pr.tag) continue;
    const key = pr.part ? pr.part.id : pr.footing.id;
    if (done.has(key)) continue;
    done.add(key);
    const from = S.items.length, reach = pr.tos ? LEADER_LEVEL : LEADER_MAX;   // a level must be readable
    const text = pr.part ? (APPROVAL ? '' : pr.tag + ' ') + saidName(pr.part) + (pr.more || '') + (pr.said || '') : pr.tag;
    if (pr.along) {
      const a = M(pr.along[0]), b = M(pr.along[1]);
      let ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
      if (ang > Math.PI / 2 + 1e-6) ang -= Math.PI; else if (ang <= -Math.PI / 2 + 1e-6) ang += Math.PI;
      // half the width the part is drawn with across its axis, then 1.2 mm clear; either side, then along it
      const nx = -Math.sin(ang), ny = Math.cos(ang), tx = Math.cos(ang), ty = Math.sin(ang);
      const half = pr.arc ? pr.across / s / 2 : pr.part ? Math.max(...prims.flatMap((q, i) => (q.part === pr.part ? mapped[i] : [])).map((q) => Math.abs((q[0] - a[0]) * nx + (q[1] - a[1]) * ny))) : 0;
      const off = Math.min(half, 6) + 1.2;
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const at = (k) => (pr.arc ? M(pr.arc[Math.round((k + 0.5) * (pr.arc.length - 1))]) : [(a[0] + b[0]) / 2 + tx * k * len, (a[1] + b[1]) / 2 + ty * k * len]);   // a rolled part's label goes along its arc
      const cands = [];
      for (const along of [0, 0.25, -0.25, 0.4, -0.4]) for (const side of [off, -(off + 2.2), off + 3, -(off + 5.2)]) {
        const q = at(along);
        cands.push([q[0] + nx * side, q[1] + ny * side, { align: 'center', rot: ang }]);
      }
      if (pr.arc) cands.splice(0, cands.length, ...besideArc(pr.arc.map(M), prims.flatMap((q, i) => (q.part === pr.part ? [mapped[i]] : [])), textWidth(text, 2.2)));   // along the line where it bends, clear of all of its steel
      // a leader points at the part where no other part runs, so braces that cross are told apart
      const ats = [0, 0.25, -0.25, 0.4, -0.4].map(at);
      const alone = ats.filter((q) => !prims.some((o, i) => o.part && o.part !== pr.part && boxes[i][0] < q[0] + 1 && boxes[i][2] > q[0] - 1 && boxes[i][1] < q[1] + 1 && boxes[i][3] > q[1] - 1 && mapped[i].some((p, j) => j + 1 < mapped[i].length + (o.kind === 'loop' ? 1 : 0) && crossesBox(p, mapped[i][(j + 1) % mapped[i].length], { x0: q[0] - 1, x1: q[0] + 1, y0: q[1] - 1, y1: q[1] + 1 }))));
      S.mark('mark', labelOf(pr), ats[0], () => S.labelFree(text, cands, 2.2, alone.length ? alone : ats, false, reach, pr.tos ? pr.said.trim() : ''));
    } else {
      let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
      for (const p of pr.pts.map(M)) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); }
      const mid = [(x0 + x1) / 2, (y0 + y1) / 2];
      S.mark('mark', labelOf(pr), mid, () => S.labelFree(text, [[x1 + 1, y1 + 0.8, {}], [x0 - 1, y1 + 0.8, { align: 'right' }], [x1 + 1, y0 - 3, {}], [x0 - 1, y0 - 3, { align: 'right' }], [x1 + 1, y1 + 4, {}], [x0 - 1, y0 - 6, { align: 'right' }]], 2.2, [mid], false, reach, pr.tos ? pr.said.trim() : ''));
    }
    if (pr.tos) sayLevel(S, 'note:tos.' + dimStyle().units + '.' + pr.part.id, pr.tos, S.items.slice(from).filter((q) => q.k === 'text'));
  }
}

/** A level of the steel written on a plan or an elevation, or the note of them all: a cloud of its own when it changes. */
const sayLevel = (S, key, print, items) => S.saying.push({ key, print: crc32(new TextEncoder().encode(print)).toString(16).toUpperCase().padStart(8, '0'), items });
/** The note of the levels, under the title and before the marks, which keep off it. */
function levelNote(S, q, s) {
  if (!q || !s) return;
  const from = S.items.length; S.label(s, AREA.x0 + 2, AREA.y1 + 0.2, 2.2); S.labels.pop();
  sayLevel(S, 'note:tos.' + dimStyle().units, q.print, S.items.slice(from));
}

/** The sign of north on a plan, before its marks; → what writes, after its title, what the sign means. null: these sheets do not say it. */
function northOn(S, state, area, ink) {
  if (!said('dir')) return null;
  const n = state.sheetSetup.north, from = putNorth(S, KIT, n, { area, ink }), sign = S.items.slice(from);
  sayLevel(S, 'note:north', String(n ?? '-'), sign);
  return () => { bandNote(S, KIT, northWords(n)); };
}
/** The marked end of each piece of a plan or an elevation, before its marks; → what writes, after its title, what the triangle is. The sheets for approval have no marks, and so none of it. */
function endsOn(S, X, prims, view, M) {
  if (!said('end') || APPROVAL || !signsOnView(S, X, prims, view, M)) return null;
  return () => { const from = S.items.length; bandNote(S, KIT, t('sheet.end.legend')); sayLevel(S, 'note:ends', 'triangle', S.items.slice(from)); };
}
/**
 * How far what stands on no grid line is from them. Where the project has further grids or marks by their place: before the marks. Where its sheets say so: → what draws it after the marks, which are not
 * to move for it, and → what then writes, after the title, which pieces had no room.
 */
function offLines(S, X, M, prims, of) {
  if (!said('spots')) { if (wantsOffGrid(X.state, X.marks)) drawOffGrid(S, KIT, of(null), M, prims); return null; }
  if (!hasLines(X.state)) return () => () => bandNote(S, KIT, t('sheet.spots.none'), true);
  return () => {
    const dims = of(Object.assign((p) => !!p.asmAs || isBeam(X, p), { line: (p) => lineOf(X, p) })), { leans = [], rising = [] } = dims, left = drawOffGrid(S, KIT, dims, M, prims, true); if (!left.length && !leans.length && !rising.length) return null;
    const say = (key, s) => { const from = S.items.length; bandNote(S, KIT, s, true); sayLevel(S, key, s, S.items.slice(from)); };
    return () => { if (leans.length) say('note:leans', leanNote(X, leans, prims)); if (rising.length) say('note:rising', riseNote(X, rising, prims)); if (left.length) say('note:spots', offNote(X, left, prims, leans)); };
  };
}
/** The side of the web that the single plate, angle or tee of each beam's end is on, after the marks, which are not to move for it; → what writes what the sign means, after the title. */
function sidesOn(S, X, prims, view, M) {
  const q = said('side') && !APPROVAL ? sideSigns(S, X, prims, view, M, (pts, box) => clearRect(S, pts, box)) : null; if (!q) return null;
  return () => sideNotes(q).forEach((s, i) => { const from = S.items.length, out = i || !q.n; bandNote(S, KIT, s, true); sayLevel(S, 'note:side' + (out ? '-out' : ''), out ? q.out.join() : 'side', S.items.slice(from)); });
}
/** The marked end on the piece's own sheet: the sign at the left end of a view, or the right one of a column drawn from its head. */
function endSign(S, built, marks, row, { x0, x1, y, top, over, level = null }) { const q = said('end') && markedEnds({ built, marks }, row); if (q?.any) signOnSheet(S, KIT, { x: q.sheet === 'start' ? x0 : x1, y: level ? level(q.sheet !== 'start') : y, top, right: q.sheet !== 'start', over }); }
const saidEnds = (built, marks, row) => { const X = { state: MODEL?.state, built, marks }; return [...(said('end') ? endNotes(X, row) : []), ...(said('face') ? faceNotes(X, row) : [])]; };   // and the faces of a column
/** The heights of a beam's holes from one flange (one-flange.js), or null: the rows of heights as they were. */
const oneOf = (built, marks, G, holes, n, edges = dimStyle().edges, lean = null) => (said('one') ? heightsOf({ state: MODEL.state, built, marks }, G, { holes, edges, n, lean }) : null);
const spanOf = (built, marks, row, G) => (said('cc') && !APPROVAL ? spanNotes({ state: MODEL.state, built, marks }, row, G.ext[0]) : null);
const facing = (built, marks, row) => { const q = said('face') ? columnFaces({ built, marks }, row) : null; return (view) => faceTitle(q, view); };
/** Which way an elevation looks, after its subtitle where the sheet is wide enough for it. */
function lookOn(S, N) {
  if (!said('dir')) return;
  const s = lookWords(N), sub = S.items[S.items.length - 1], x = sub.x + textWidth(sub.s, 2) + 2.5, from = S.items.length;
  if (x + textWidth(s, 2) <= AREA.x1) S.T(s, x, sub.y, 2); else bandNote(S, KIT, s);
  sayLevel(S, 'note:look', N.map((v) => Math.round(v * 1000) + 0).join(), S.items.slice(from));
}

function gridBubble(S, c, label) {
  if (S.as && !S.bubbling) { S.bubbling = true; try { S.as('bubble', () => gridBubble(S, c, label)); } finally { S.bubbling = false; } return; }   // one thing in a CAD file
  S.C(c, 4, { w: 0.3 });
  S.taken.push({ x0: c[0] - 4.4, x1: c[0] + 4.4, y0: c[1] - 4.4, y1: c[1] + 4.4 });
  const h = Math.min(3.2, 7.2 / textWidth(label, 1)); S.T(label, c[0], c[1] - 1.25 * h / 3.2, h, { align: 'center' });   // a long one is written smaller, inside its circle
}

/** Fit: the scale and the paper origin for a view bbox with paper margins m = {l, r, b, t}. */
function fit(bbox, m) {
  const W = bbox.x1 - bbox.x0, H = bbox.y1 - bbox.y0;
  const roomW = AREA.x1 - AREA.x0 - m.l - m.r, roomH = AREA.y1 - AREA.y0 - m.b - m.t;
  const s = sheetScale('views', SCALES.find((n) => W / n <= roomW && H / n <= roomH) || SCALES[SCALES.length - 1]);
  const ox = AREA.x0 + m.l + (roomW - W / s) / 2 - bbox.x0 / s, oy = AREA.y0 + m.b + (roomH - H / s) / 2 - bbox.y0 / s;
  return { s, M: ([x, y]) => [ox + x / s, oy + y / s] };
}
const grow = (b, x0, y0, x1, y1) => ({ x0: Math.min(b.x0, x0), y0: Math.min(b.y0, y0), x1: Math.max(b.x1, x1), y1: Math.max(b.y1, y1) });

/** Where the steel and the concrete of a plan are (view mm), at every step along them: what the grids' bubbles and spacings keep clear of. */
const inkOf = (prims) => prims.flatMap((q) => { const pts = q.along || q.pts; return pts.flatMap((a, i) => { const b = pts[i + 1] || (q.along ? null : pts[0]); if (!b) return [a]; const n = Math.min(60, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 400)); return Array.from({ length: Math.max(1, n) }, (_, k) => [a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n].map((v, j) => (n ? v : a[j]))); }); });

export function planSheet(state, built, marks, level, i) {
  const lv = [...state.levels].sort((a, b) => a.z - b.z), k = lv.findIndex((l) => l.name === level.name);
  const below = k > 0 ? Math.min(PLAN_BAND, (level.z - lv[k - 1].z) / 2) : PLAN_BAND;
  const above = k < lv.length - 1 ? Math.min(PLAN_BAND, (lv[k + 1].z - level.z) / 2) : PLAN_BAND;
  const view = { kind: 'plan', ...VIEW_DIR.plan(), A: [0, 0, 1], lo: level.z - below, hi: level.z + above, scaleHint: 1e-9 };
  let { prims, bbox } = gaContent(state, built, marks, view);
  const rc = planConcrete(state, view, level.z, KIT);   // null in a project whose plans do not have the concrete
  if (!prims.length && !rc?.alone) return null;
  const body = rc ? rc.pts.map((pts) => ({ pts })) : []; for (const { pts } of body) for (const [x, y] of pts) bbox = bbox ? grow(bbox, x, y, x, y) : { x0: x, y0: y, x1: x, y1: y };
  const several = gridsOn(state, [level]), all = several && layGrids(KIT, several, { pts: inkOf([...prims, ...body]) });   // grid-draw.js; null: the first grid alone, as below
  const gx = several ? [] : state.grids.x, gy = several ? [] : state.grids.y;
  let bb = bbox;
  if (gx.length) bb = grow(bb, Math.min(...gx.map((g) => g.at)), bb.y0, Math.max(...gx.map((g) => g.at)), bb.y1);
  if (gy.length) bb = grow(bb, bb.x0, Math.min(...gy.map((g) => g.at)), bb.x1, Math.max(...gy.map((g) => g.at)));
  const { s, M } = all || fit(bb, { l: gy.length ? 34 : 6, r: gy.length ? 18 : 6, b: gx.length ? 18 : 6, t: gx.length ? 34 : 6 });
  prims = gaContent(state, built, marks, { ...view, scaleHint: s }).prims;
  const S = sheetBuilder();
  frameOfSheet(S);
  const [px0, py0, px1, py1] = all?.box || [...M([bb.x0, bb.y0]), ...M([bb.x1, bb.y1])];
  S.toView('plan');
  gaView(S, 'plan', { ...view, at: [0, 0, level.z] }, M, [px0, py0, px1, py1], prims);
  all?.draw(S);
  // grids
  for (const g of gx) {
    const [x] = M([g.at, 0]);
    S.P([[x, py0 - 6], [x, py1 + 6]], STYLE.grid);
    gridBubble(S, [x, py1 + 10], g.label); gridBubble(S, [x, py0 - 10], g.label);
  }
  for (const g of gy) {
    const [, y] = M([0, g.at]);
    S.P([[px0 - 6, y], [px1 + 6, y]], STYLE.grid);
    gridBubble(S, [px0 - 10, y], g.label); gridBubble(S, [px1 + 10, y], g.label);
  }
  if (gx.length > 1) S.chainH(gx.map((g) => g.at), (v) => M([v, 0])[0], py1 + 19, py1 + 15, 7, 'grids');
  if (gy.length > 1) S.chainV(gy.map((g) => g.at), (v) => M([0, v])[1], px0 - 19, px0 - 15, -7, 'grids');
  const offs = offLines(S, { state, built, marks }, M, prims, (whole) => offOnPlan(state, prims, whole, level.z));
  if (said('tos')) { const q = planTops({ state, built }, prims, view, level.z); levelNote(S, q, q && planNote(q)); }
  const north = northOn(S, state, AREA, [...prims, ...body].map((q) => q.pts.map(M))); rc?.draw(S, M, s, prims);
  const ends = endsOn(S, { state, built, marks }, prims, view, M);
  drawPrims(S, prims, M, s);
  const far = offs?.(), sides = sidesOn(S, { state, built, marks }, prims, view, M); rc?.names(S);
  all?.notes(S);
  S.T(t('sheet.plan.title', { level: level.name }) + ' (' + (level.z >= 0 ? '+' : '') + lenText(level.z) + ')  ' + ratio(s), AREA.x0 + 2, AREA.y1 + 8, 3.5, { bold: true });
  S.T(t(APPROVAL ? 'sheet.plan.sub-approval' : 'sheet.plan.sub', { below: lenText(below), above: lenText(above) }) + (prims.some((p) => p.more) ? '  ' + t('sheet.plan.studs') : ''), AREA.x0 + 2, AREA.y1 + 3.5, 2);
  north?.(); ends?.(); sides?.(); far?.(); rc?.note(S);
  return { id: 'plan:' + level.name, kind: 'plan', title: t('sheet.plan.title', { level: level.name }), scale: ratio(s), S, sortKey: i, band: [view.lo, view.hi], ...(showsGeneric(state) || showsMasonry(state) ? { gw: { view, z: level.z, prims } } : {}) };
}

/** An elevation on a line of the first grid (grid, axis 'x' or 'y'), or, with axis null, on one of elevations.js: a line of a further grid or a named plane. */
export function elevationSheet(state, built, marks, grid, axis, i) {
  const isY = axis === 'y', E = axis ? null : grid;           // a lettered grid: the line y = at
  const dir = E ? { R: E.R, U: E.U, N: E.N } : isY ? VIEW_DIR.elevY() : VIEW_DIR.elevX();
  const A = E ? E.N : isY ? [0, 1, 0] : [1, 0, 0];
  const depth = E ? E.depth : elevDepthOf(state, grid);   // DC.132: this elevation's own depth, else the project's, else 1000 mm
  const view = { kind: 'elevation', ...dir, A, lo: grid.at - depth, hi: grid.at + depth, scaleHint: 1e-9, other: othersOn(state, E ? E.name : axis + ':' + grid.label) };
  let { prims, bbox } = gaContent(state, built, marks, view);
  if (!prims.some((p) => p.part)) return null;
  const by = E?.kind === 'plane' && state.moreGrids?.length && Math.abs(E.N[2]) > 1e-4 ? (l, a, b) => l.filter((g) => g.at > a - 3000 && g.at < b + 3000) : (l) => l;   // a leaning plane goes on for ever: only the lines by its steel
  const mid = E?.center, cross = mid !== undefined ? [{ label: '0', at: mid }, ...E.cross] : E ? by(E.cross, bbox.x0, bbox.x1) : isY ? state.grids.x : state.grids.y, rows = E ? by(E.rows, bbox.y0, bbox.y1) : [];          // grids that cross this one, along R; in a sloping plane also those that lie level in it, along U
  const levels = [...(E ? E.levels : ownLevels(state))].sort((a, b) => a.z - b.z);
  let bb = bbox;
  if (cross.length) bb = grow(bb, Math.min(...cross.map((g) => g.at)), bb.y0, Math.max(...cross.map((g) => g.at)), bb.y1);
  if (rows.length) bb = grow(bb, bb.x0, Math.min(...rows.map((g) => g.at)), bb.x1, Math.max(...rows.map((g) => g.at)));
  if (levels.length) bb = grow(bb, bb.x0, Math.min(...levels.map((l) => l.z)), bb.x1, Math.max(...levels.map((l) => l.z)));
  const { s, M } = fit(bb, { l: levels.length > 1 || rows.length ? 28 : 8, r: 34, b: cross.length > 1 ? 24 : 8, t: cross.length ? 18 : 6 });
  prims = gaContent(state, built, marks, { ...view, scaleHint: s }).prims;
  const S = sheetBuilder();
  frameOfSheet(S);
  const [px0, py0] = M([bb.x0, bb.y0]), [px1, py1] = M([bb.x1, bb.y1]);
  S.toView('elevation');
  gaView(S, 'elevation', { ...view, at: mul(A, grid.at) }, M, [px0, py0, px1, py1], prims);
  for (const g of cross) {
    const [x] = M([g.at, 0]);
    S.P([[x, py0 - 3], [x, py1 + 6]], STYLE.grid);
    gridBubble(S, [x, py1 + 10], g.label);
  }
  for (const g of rows) {
    const [, y] = M([0, g.at]);
    S.P([[px0 - 6, y], [px1 + 3, y]], STYLE.grid);
    gridBubble(S, [px0 - 10, y], g.label);
  }
  for (const l of levels) {
    const [, y] = M([0, l.z]);
    S.P([[px0 - 4, y], [px1 + 8, y]], STYLE.level);
    S.as('level', () => S.P([[px1 + 8, y], [px1 + 10.5, y + 2.5], [px1 + 5.5, y + 2.5]], { w: 0.25, closed: true }));
    S.mark('level', l.name, [px1 + 8, y], () => {
      S.label(l.name, px1 + 12, y + 0.8, 2.5, { bold: true });
      S.label((l.z >= 0 ? '+' : '') + lenText(l.z), px1 + 12, y - 2.8, 2.2);   // a label too: a part's mark keeps clear of it
    });
    S.taken.push({ x0: px1 + 5.5, x1: px1 + 10.5, y0: y, y1: y + 2.5 });
  }
  if (cross.length > 1) S.chainH(cross.map((g) => g.at), (v) => M([v, 0])[0], py0 - 12, py0 - 4, -7, 'grids');
  if (levels.length > 1) S.chainV(levels.map((l) => l.z), (v) => M([0, v])[1], px0 - 14, px0 - 5, -7, 'levels');
  if (rows.length > 1) S.chainV(rows.map((g) => g.at), (v) => M([0, v])[1], px0 - 19, px0 - 15, -7, 'grids');
  const offs = offLines(S, { state, built, marks }, M, prims, (whole) => offOnElevation({ cross, rows, to: (p) => [dot(p, dir.R), dot(p, dir.U)], at: grid.at, leans: !!E && Math.abs(E.N[2]) > 1e-4 }, prims, whole));
  if (said('tos')) { const q = elevTops({ state, built }, prims, view, E && Math.abs(E.N[2]) > 1e-4 ? [] : levels); levelNote(S, q, q && elevNote(q)); }
  const ends = endsOn(S, { state, built, marks }, prims, view, M);
  drawPrims(S, prims, M, s); const far = offs?.();
  if (E) {
    const title = t(E.kind === 'plane' ? 'sheet.elev.title-plane' : 'sheet.elev.title', { grid: E.label }), past = mid !== undefined && bbox.x0 < mid - depth, left = past ? '' : E.ray ? t('sheet.elev.center') : cross[0]?.label;   // past: steel on the far side of a round grid's center
    S.T(title + '  ' + ratio(s), AREA.x0 + 2, AREA.y1 + 8, 3.5, { bold: true });
    S.T(t(E.kind === 'plane' ? 'sheet.elev.sub-plane' : 'sheet.elev.sub-line', { grid: E.label, band: lenText(depth) }) + (left ? '  ' + t('sheet.elev.left', { grid: left }) : past ? '  ' + t('sheet.elev.center-in') : ''), AREA.x0 + 2, AREA.y1 + 3.5, 2);
    lookOn(S, dir.N); ends?.(); far?.();
    return { id: 'elevation:' + E.name, kind: 'elevation', title, scale: ratio(s), S, sortKey: i, ...(showsGeneric(state) || showsMasonry(state) ? { gw: { view, z: 0, prims } } : {}) };
  }
  const from = isY ? t('sheet.elev.from-y') : t('sheet.elev.from-x');
  S.T(t('sheet.elev.title', { grid: grid.label }) + '  ' + ratio(s), AREA.x0 + 2, AREA.y1 + 8, 3.5, { bold: true });
  S.T(t('sheet.elev.sub', { grid: grid.label, from, band: lenText(depth) }), AREA.x0 + 2, AREA.y1 + 3.5, 2);
  lookOn(S, dir.N); ends?.(); far?.();
  return { id: 'elevation:' + axis + ':' + grid.label, kind: 'elevation', title: t('sheet.elev.title', { grid: grid.label }), scale: ratio(s), S, sortKey: i, ...(showsGeneric(state) || showsMasonry(state) ? { gw: { view, z: 0, prims } } : {}) };
}

// ---------------------------------------------------------------------------------------------
// Assembly drawings

/**
 * Everything in an assembly in the main part's own frame: { main, subs, boxes, holes, bolts, welds, ext, studs (those of the shop, studs.js; or null), fieldStuds, left }.
 * Local coordinates [x, u, v]: x along the main part from its cut start, (u, v) from its section center. A rolled main part (curve.js) is taken
 * as cut, before rolling: x is measured along its center line, as on its own shop drawing, and what is welded on moves along with it, unstretched.
 * asBuilt: the main part as the model has it.
 */
export function assemblyGeometry(built, marks, mainId, edgeWelds = MODEL?.state.edgeWelds || []) {
  // a hole or a cope typed off the steel (on-steel.js) is not drawn; `left` names the marks it was left out of
  const left = new Set(), onIt = (p) => { const q = onSteelOnly(p); if (q !== p) left.add(marks.partMark.get(p.id)); return q; };
  const asBuilt = onIt(built.byId.get(mainId)), main = straight(asBuilt);
  const placed = built.parts.filter((p) => p.id !== mainId && marks.asmOf.get(p.id) === mainId).map(onIt);
  let subs = placed, welds = built.welds.filter((w) => w.between.every((id) => id === mainId || marks.asmOf.get(id) === mainId));
  if (asBuilt.curve?.kind) ({ subs, welds } = laidStraight(asBuilt, main, placed, welds));   // each welded-on part as one body where it is on the bar as cut
  const f = main.frame;
  // FX.852: a plate that is the main part of a built-up member (or has its own outline) is drawn with its face to the front:
  // the view's (x, u, v) is the plate's (x, −v, u)
  const face = onFace(main, subs.length > 0);
  const loc = (w) => { const l = toLocal(f, w, main.voff); return face ? [l.x, -l.v, l.u] : [l.x, l.u, l.v]; };
  const dir = (a) => (face ? [dot(a, f.x), -dot(a, f.v), dot(a, f.u)] : [dot(a, f.x), dot(a, f.u), dot(a, f.v)]);
  const c = asBuilt.curve?.kind ? null : asBuilt.curve, L0 = asBuilt.length, along = (x) => (x <= 0 ? x : x >= L0 ? x - L0 + main.length : arcBetween(c, 0, x));
  const middle = (p) => loc(toWorld(p.frame, p.length / 2, 0, 0, p.voff)), shift = new Map(c ? subs.map((p) => { const x = middle(p)[0]; return [p, along(x) - x]; }) : []);
  const on = (p, q) => (shift.get(p) ? [q[0] + shift.get(p), q[1], q[2]] : q);
  const boxes = subs.map((p) => {
    const b = { part: p, pts: boxCorners(p).map((q) => on(p, loc(q))), mark: marks.partMark.get(p.id), center: on(p, middle(p)), n: dir(p.frame.v) };
    if (p.curve && !p.rolled) {   // welded on as it was rolled: its band, not the box round its two ends
      const at = stations(p.curve, 0, p.length); b.curved = (i, j) => bandOf(p, at, (w) => { const q = on(p, loc(w)); return [q[i], q[j]]; }).loops;
      if (!p.curve.kind) b.pts = at.flatMap((x) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => on(p, loc(rolledPoint(p, x, u * p.profile.width / 2, v * p.profile.depth / 2)))));
    }
    if (p.bends) { const at = (q) => on(p, loc(q)); b.legs = bentLegs(p).map((l) => l.map(at)); b.side = sideLoop(p.bends, p.profile.t, p.length).map(([x, v]) => at(toWorld(p.frame, x, 0, v, p.voff))); b.pts = b.legs.flat(); b.wide = dir(p.frame.u); }
    const tube = p.conn && p.profile.kind === 'PL' && built.infos?.get(p.conn)?.tube; if (tube) { b.tube = true; b.thru = tube !== 'face'; }   // a plate on a tube column's wall; thru: through both
    if (p.conn && !p.bends && built.infos?.get(p.conn)?.own) b.own = true;
    return b;
  });
  const holes = [];
  for (const p of [main, ...subs]) for (const h of p.holes) { const g = holeGeom(p, h); holes.push({ part: p, conn: h.conn || p.conn || null, c: on(p, loc(g.c)), a: dir(g.axis), t: g.t, d: g.d, size: holeSize(h, holeText), ...(h.cone ? { cone: h.cone.side } : {}), ...(g.run ? { run: g.run, along: dir(g.along) } : {}) }); }
  const bolts = boltsOf({ state: MODEL?.state, built, marks, gen: written() })(mainId);
  const pd = face ? faceSection(main.profile.t, -main.profile.b / 2, main.profile.b / 2) : main.profile;
  const studs = face ? null : shopStuds(built, mainId), tip = studs ? [[0, 0, studs.side * (pd.depth / 2 + studs.spec.length)]] : [];
  const fieldStuds = !!built.studs?.size && (marks.assemblies.find((a) => a.ids.includes(mainId))?.ids || [mainId]).some((id) => built.studs.get(id)?.spec.where === 'field');
  const all = [[0, -pd.width / 2, -pd.depth / 2], [main.length, pd.width / 2, pd.depth / 2], ...tip, ...boxes.flatMap((b) => b.pts)];
  const ext = [0, 1, 2].map((k) => [Math.min(...all.map((p) => p[k])), Math.max(...all.map((p) => p[k]))]);
  const moved = new Map([...shift].map(([p, d]) => [p.id, d]));
  if (welds.some((w) => w.hand)) {   // those put in by hand from one end to the other, not as they were added: equal pieces give the same drawing whichever of them it is made from, also one that lies the other way
    const at = new Map(welds.filter((w) => w.hand).map((w) => [w, loc(handTip(w)).map((v) => Math.round(v))]));
    welds.sort((p, q) => { const a = at.get(p), b = at.get(q); return !a || !b ? !!a - !!b : a[0] - b[0] || a[2] - b[2] || a[1] - b[1]; });
  }
  const edge = edgesOf(edgeWelds, [main, ...subs]).map(({ w, p, path }) => ({ id: w.id, size: w.size, length: path.length, tip: on(p, loc(path.mid)), mark: marks.partMark.get(p.id) }));
  return { main, asBuilt, subs, placed, boxes, holes, bolts, welds, edge, ext, face, section: pd, left: [...left], studs, fieldStuds, shift: (id) => moved.get(id) || 0, at: loc, handAt: (w) => loc(w.spot || handTip(w)), handEnds: (w) => { const p = w.sides === 'far' && w.pathFar ? w.pathFar : w.path; return [loc(p[0]), loc(p[p.length - 1])]; } };   // shift: how far along the member a part is drawn from its place, on a rolled one
}
/** The fillets along plate edges (edge-weld.js, FX.1358) that are on these parts: [{ w, p, path }]. */
const edgesOf = (list, parts) => (list.length ? list.map((w) => { const p = parts.find((q) => q.id === w.on); return { w, p, path: p && edgeWeldPath(p, w) }; }).filter((q) => q.path) : []);
/** Their symbols, each at the middle of its weld. mid: where the view's middle is on the paper. */
function edgeSymbols(S, G, X, Y, mid) {
  for (const w of G.edge) {
    const tip = [X(w.tip[0]), Y(w.tip[2])];
    if (S.welds.some((q) => Math.hypot(q.x - tip[0], q.y - tip[1]) < 1 && q.size === w.size)) continue;
    S.mark('weld', 'edge|' + w.id, tip, () => S.weldSymbol(tip, w.size, { dir: tip[0] <= mid ? 1 : -1 }));
  }
}
/** What the notes say of them. Pieces of one mark may carry different ones, as the mark does not tell them apart: then the sheet says so. */
function edgeNotes(G, built, marks) {
  const all = MODEL?.state.edgeWelds || []; if (!all.length) return [];
  const by = new Map(), row = marks.assemblies.find((a) => a.ids.includes(G.main.id))?.ids || [];
  for (const w of G.edge) { const k = [w.size, Math.round(w.length), w.mark].join('|'); by.set(k, { w, n: (by.get(k)?.n || 0) + 1 }); }
  const print = (id) => edgesOf(all, built.parts.filter((p) => p.id === id || marks.asmOf.get(p.id) === id)).map(({ w, path }) => [w.size, Math.round(path.length), w.side].join()).sort().join('|');
  return [...[...by.values()].map(({ w, n }) => t('sheet.edgeweld.note', { n, size: wsz(w.size), length: lenText(w.length), mark: w.mark })), ...(new Set(row.map(print)).size > 1 ? [t('sheet.edgeweld.differs')] : [])];
}
/** How a view of an assembly looks at it (S.view): R and U in the assembly's own [x, u, v]; ids the parts it shows (all). */
const asmLook = (G, R, U, ids = [G.main, ...G.subs].map((p) => p.id)) => {
  const f = G.main.frame, ax = G.face ? [f.x, mul(f.v, -1), f.u] : [f.x, f.u, f.v], way = (k) => ax.reduce((a, d, i) => add(a, mul(d, k[i])), [0, 0, 0]);
  return { o: toWorld(f, 0, 0, 0, G.main.voff), R: way(R), U: way(U), space: 'asm', face: G.face, ids, part: (id) => (id === G.main.id ? G.main : (G.asBuilt.curve?.kind && G.subs.find((p) => p.id === id)) || null), off: (id) => (G.shift(id) ? mul(f.x, G.shift(id)) : null) };
};
/** A plate's cross-section seen along it, for the face-on assembly views: t wide, from v = lo to hi. */
const faceSection = (t, lo, hi) => ({ kind: 'PL', width: t, depth: hi - lo, t, loops: [[[-t / 2, lo], [t / 2, lo], [t / 2, hi], [-t / 2, hi]]] });

/** What a view shows of an attached part, i and j being the view's two axes: its outline; of a bent plate its true side, or each leg and each bend. */
function outlinesOf(b, i, j, Fi, Fj) {
  const to = (l) => l.map((q) => [Fi(q[i]), Fj(q[j])]);
  if (b.curved) return b.curved(i, j).map((l) => l.map(([p, q]) => [Fi(p), Fj(q)]));
  return !b.legs ? [hull(to(b.pts))] : Math.abs(b.wide[3 - i - j]) > 0.98 ? [to(b.side)] : b.legs.map((l) => hull(to(l).map((q) => q.map((v) => Math.round(v * 1e6) / 1e6))));   // rounded: corners one behind the other are one corner to hull()
}
/** The section of an open rolled piece that lies along the assembly's main part, as loops in its frame; null for any other. */
function alongMain(G, b) {
  const p = b.part; if (!['L', 'C', 'T', 'I'].includes(p.profile.kind) || p.curve || b.legs || p.cuts?.length || !p.profile.loops?.length || Math.abs(dot(p.frame.x, G.main.frame.x)) < 0.9999) return null;
  return p.profile.loops.map((l) => l.map(([u, v]) => G.at(toWorld(p.frame, 0, u, v, p.voff || 0))));
}
/**
 * Across the member, axis k (1 = u, 2 = v), what places a plate there: of a tube its own faces where a plate stands out of both, and the face nearer to the middle of each plate
 * that lies along it; both edges of a plate bent along the member, where they are within it. Of the user's own connections (b.own) every plate that is off the middle of its width; the front view says the heights.
 */
function acrossStations(G, boxes, k) {
  const half = (k === 1 ? G.section.width : G.section.depth) / 2, out = [];
  for (const b of boxes) {
    if (!b.tube && !(b.own && k === 1) && !(b.legs && Math.abs(b.wide[0]) > 0.98)) continue;
    const v = b.pts.map((q) => q[k]), lo = Math.min(...v), hi = Math.max(...v);
    if (b.legs) { if (lo > -half && hi < half) out.push(-half, lo, hi, half); continue; }
    if (b.own && !b.tube && Math.abs(b.n[k]) <= 0.9999) { if (Math.abs(lo + hi) > 1) out.push(-half, lo, hi, half); continue; }   // of the user's own connection: what is off the middle is said, whichever way it lies
    if (b.thru && lo < -half && hi > half) out.push(-half, half);
    if (Math.abs(b.n[k]) > 0.9999) { const f = Math.abs(lo) < Math.abs(hi) ? lo : hi; if (Math.abs(lo + hi) > 1) out.push(-half, f, half); }
  }
  return out;
}
/**
 * How a plate along the member stands round it when it is not square to it: { a (degrees from the top of the front view, 0 to 180), near (to the reader's side of that view),
 * off (from the member's middle line to the plate's nearer face), up, past: [out on the side of its holes, on the other] for a plate through a round tube }, or null.
 */
function turnOf(G, b) {
  if (!b.part.conn || b.part.profile.kind !== 'PL' || b.part.bends || Math.abs(b.n[0]) > 0.02 || G.face) return null;
  const n = b.n, hs = G.holes.filter((h) => h.part === b.part); if (!hs.length) return null;
  const s = (q) => q[2] * n[1] - q[1] * n[2], sg = Math.sign(s(hs[0].c)) || 1, d = [-n[2] * sg, n[1] * sg], a = Math.acos(Math.max(-1, Math.min(1, d[1]))) * 180 / Math.PI;   // d: from the middle out to its holes
  if (Math.min(a % 90, 90 - a % 90) < 0.06) return null;
  const w = b.pts.map((q) => q[1] * n[1] + q[2] * n[2]), lo = Math.min(...w), hi = Math.max(...w), off = Math.abs(lo) < Math.abs(hi) ? lo : hi, along = b.pts.map((q) => s(q) * sg), p = G.section, at = p.kind === 'CHS' ? Math.sqrt(Math.max(0, p.depth ** 2 / 4 - off * off)) : 0;
  return { a, near: d[0] < 0, d, off: Math.abs(off), up: off * n[2] > 0, past: b.thru && at ? [Math.max(...along) - at, -Math.min(...along) - at] : null };
}
/** The angle of each plate that is not square to a tube, drawn inside it: from the top of the front view, which is up here too. mir: −1 where u runs to the left. */
function drawTurns(S, G, boxes, U, V, n, mir = 1) {
  const p = G.section; if (p.kind !== 'CHS' && p.kind !== 'RHS') return;
  const list = [...new Map(boxes.map((b) => turnOf(G, b)).filter(Boolean).map((q) => [Math.round(q.a * 10) + '|' + q.near, q])).values()].sort((a, b) => a.a - b.a), R = (Math.min(p.width, p.depth) / 2 - p.t) / n, c = [U(0), V(0)];
  if (!list.length || R < 6) return;
  const at = (g, r) => [c[0] + r * Math.sin(g), c[1] + r * Math.cos(g)];
  S.P([c, at(0, R)], STYLE.center);
  const said = [], ray = (q) => q.a * Math.PI / 180 * Math.sign(q.d[0] * mir);
  if (list.length > 2) { for (const q of list) { const m = at(ray(q), R * 0.74); S.P([c, at(ray(q), R * 0.5)], STYLE.thin); S.T(angleText(q.a), m[0], m[1] - 0.72, 2, { align: 'center' }); } return; }   // too many for an arc each: the figure at the end of its line
  list.forEach((q, i) => {
    const g = ray(q), r = R * (list.length > 1 ? 0.4 + 0.22 * i : 0.55), words = angleText(q.a), H = 2, w = textWidth(words, H) + 1, slim = Math.abs(g) * r < w + 1, box = ([x, y]) => textBox(words, x, y - H * 0.36, H, { align: 'center' });
    const spots = slim ? [0, 1, 2].map((k) => at(g + Math.sign(g) * (w / 2 + 1) / r, r + k * 2)) : [0.5, 0.65, 0.8, 0.35].map((f) => at(g * f, r + 1.8)), m = spots.find((p) => !said.some((b) => overlap(b, box(p)))) || spots[0];
    S.P([c, at(g, R)], STYLE.thin); S.P(Array.from({ length: 13 }, (_, k) => at(g * k / 12, r)), STYLE.thin);
    S.T(words, m[0], m[1] - H * 0.36, H, { align: 'center' }); said.push(box(m));
  });
}
const angleText = (a) => String(Math.round(a * 10) / 10) + '°';

/** A row of heights beside a view and the overall height after it. */
function sideRow(S, all, at, line, from, view) {
  const D = dimStyle(), off = all.length > 30 && spread(all.map(at), gapOf()).some((y) => y < 10 || y > SHEET.h - 10);   // so many that their figures would run off the paper (a rail in fifty pieces)
  const vals = D.heights && !off ? all : all.length ? [all[0], all[all.length - 1]] : all;   // heights left out: the overall only
  if (vals.length < 2) return;
  const sg = line < from ? -1 : 1;
  const end = vals.length > 2 ? rowV(S.row('v', view), { vals, at, line, from, ord: 'need' }) : line - sg * far(5);
  const by = S.track.conns;
  S.track.using(null);   // the overall measures the steel, not a connection
  if (D.overall) S.dimV(at(vals[0]), at(vals[vals.length - 1]), end + sg * far(5), vals.length > 2 ? end + sg * 0.5 : from, vals[vals.length - 1] - vals[0], view);
  S.track.using(by);
}

/** The depth of the shape once, in brackets, past the rows of heights; and over all, where something stands past it. */
function oneDepth(S, Y, h2, [v0, v1], x, x1, view) {
  let at = Math.max(x + far(3), x1 + 8); const label = '(' + lenText(2 * h2) + ')', w = textWidth(label, dimStyle().h) / 2 + 0.5, m = Y(0), words = S.items.filter((q) => q.k === 'text').map((q) => textBox(q.s, q.x, q.y, q.h, q));
  for (let k = 0; k < 8 && words.some((b) => b.x0 < at + 0.5 && b.x1 > at - 4 && b.y0 < m + w && b.y1 > m - w); k++) at += 1.5;
  S.dimV(Y(-h2), Y(h2), at, x1 + 1, 2 * h2, view, 0, null, label);
  if (v0 < -h2 - 0.6 || v1 > h2 + 0.6) S.dimV(Y(v0), Y(v1), at + far(5), at + 0.5, v1 - v0, view);
}
/** What is drawn on the sheet so far, for freeRoom: the frame left out, the title block's corner taken. */
function sheetBoxes(S, corner = true) {
  const boxes = S.items.map((it) => {
    if (it.k === 'text') return textBox(it.s, it.x, it.y, it.h, it);
    if (it.k === 'circle') return { x0: it.c[0] - it.r, x1: it.c[0] + it.r, y0: it.c[1] - it.r, y1: it.c[1] + it.r };
    if (it.k === 'image') return { x0: it.x, x1: it.x + it.w, y0: it.y, y1: it.y + it.h };
    const xs = it.pts.map((p) => p[0]), ys = it.pts.map((p) => p[1]);
    return { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) };
  }).filter((b) => b.x1 - b.x0 < SHEET.w - 25 || b.y1 - b.y0 < SHEET.h - 25);   // not the sheet's own frame
  if (corner && !SHEET.strip) boxes.push({ x0: SHEET.w - TB.w - 122, x1: SHEET.w, y0: 0, y1: Math.max(54, TB.h + 12) });   // the title block and the revision table
  return boxes;
}

/**
 * The lettered sections of an assembly drawing, all at one scale, in the free room of the sheet (node-sections.js): the member cut and
 * hatched, the group's parts behind the cut with their marks and weld symbols, the holes seen face on, and the widths and heights.
 * To the right of the views (`beside`), A–A at the top, at 1:10 or larger; else wherever they fit. False, with nothing drawn, when they do not all fit at 1:20 or larger.
 */
/** Is a hole seen along its axis, so that its place in an end view or a section is the true one? As the sheets were, up to 8 degrees off passed for it. */
const square = (h) => Math.abs(h.a[0]) > (written() && h.part.profile.kind === 'PL' ? 0.9999 : 0.99);
/** How far what is seen from the member's end reaches, [left, right, low, high], without what a leaning plate would say too short of itself. */
function trueReach(boxes, ptsOf, own, whole) {
  if (!written() || !boxes.some((b) => leaning(b).some(Boolean))) return whole;
  return [0, 1].flatMap((k) => { const v = [...own, ...boxes.filter((b) => !leaning(b)[k]).flatMap(ptsOf)].map((q) => q[k]); return [Math.min(...v), Math.max(...v)]; });
}
function nodeSections(S, cuts, { G, p, main, holes, noHoles, welds, beside, keep = [], axis = false, TY = null, HT = null }) {
  const H = 2.2, DS = dimStyle(), b2 = p.width / 2, d2 = p.depth / 2;
  const list = cuts.map((c) => {
    const pts = [[-b2, -d2], [b2, d2], ...c.boxes.flatMap((b) => b.pts.map((q) => [q[1], q[2]]))], rg = (k) => [Math.min(...pts.map((q) => q[k])), Math.max(...pts.map((q) => q[k]))];
    const hs = noHoles ? [] : holes.filter((h) => h.part !== main && square(h) && c.boxes.some((b) => b.part === h.part));
    const names = new Map();   // each mark once, at its part furthest to the right
    for (const b of c.boxes) { const at = Math.max(...b.pts.map((q) => q[1])); if (!names.has(b.mark) || names.get(b.mark).at < at) names.set(b.mark, { at, b }); }
    const [u0, u1] = rg(0), [v0, v1] = rg(1), dm = trueReach(c.boxes, (b) => b.pts.map((q) => [q[1], q[2]]), [[-b2, -d2], [b2, d2]], [u0, u1, v0, v1]);
    const tubes = DS.edges ? c.boxes : [], tu = acrossStations(G, tubes, 1), tv = acrossStations(G, tubes, 2);
    return { c, u0, u1, v0, v1, dm, hs, tu, tv, names, ws: sectionWelds(c.boxes, welds, p, G.handAt, TY && ((w) => inSection(TY, w, c.letter)), G), hl: axis ? holeSizes(holes.filter((h) => h.part !== main && Math.abs(h.a[0]) > 0.99 && c.boxes.some((b) => b.part === h.part)), H) : [], us: uniq([dm[0], -b2, b2, dm[1], ...tu, ...hs.map((h) => h.c[1])]), vs: uniq([dm[2], -d2, d2, dm[3], ...tv, ...hs.map((h) => h.c[2])]), wide: Math.max(...[...names.keys()].map((m) => textWidth(m, H))) };
  });
  for (const s of list) { s.wide = Math.max(s.wide, ...s.ws.map((q) => q.wide), ...s.hl.map((q) => q.wide)); s.tall = (s.names.size + s.hl.length) * 4 + s.ws.reduce((a, q) => a + q.tall, 0); }
  if (HT) for (const s of list) { s.sets = DS.heights ? acrossSets(HT, s.hs, s.tv.filter((v) => Math.abs(Math.abs(v) - d2) > 0.6)) : []; s.over = s.dm[2] < -d2 - 0.6 || s.dm[3] > d2 + 0.6; s.left = Math.max(far(20) + 4, setsWide(s.sets) + (s.over ? far(9) : 2)); }
  const under = far(20) + 2, need = (s, n) => ({ w: (s.left || far(20) + 4) + (s.u1 - s.u0) / n + 10 + s.wide, h: 9 + (axis && (s.hs.length || s.tu.length) ? 8 : 0) + Math.max((s.v1 - s.v0) / n, s.tall) + (axis ? 17 : under) });
  const boxes = [...sheetBoxes(S).map((b) => ({ x0: b.x0 - 2, x1: b.x1 + 2, y0: b.y0 - 2, y1: b.y1 + 2 })), ...keep], area = { x0: 14, y0: 14, x1: SHEET.w - 14, y1: SHEET.h - 14 };
  const room = (region, best) => (taken, w, h) => { const r = freeRoom([...boxes, ...taken.map((q) => ({ x0: q.x0 - 3, x1: q.x1 + 3, y0: q.y0 - 3, y1: q.y1 + 3 }))], region, (rw, rh) => (rw >= w && rh >= h ? best(rw, rh) : 0)); return r && { x: r.x0, y: r.y1 }; };
  const column = (taken, w, h) => {   // from the top down, then a column to the right
    const x0 = Math.max(beside.x0, ...taken.map((q) => q.x0)), low = Math.min(beside.y1, ...taken.filter((q) => q.x0 === x0).map((q) => q.y0 - 4)), next = Math.max(beside.x0, ...taken.map((q) => q.x1 + 5));
    for (const [x, y] of [[x0, low], [next, beside.y1]]) if (x + w <= beside.x1 && y - h >= beside.y0 && !boxes.some((b) => b.x0 < x + w && b.x1 > x && b.y0 < y && b.y1 > y - h)) return { x, y };
    return null;
  };
  const scales = SCALES.filter((n) => n >= 5 && n <= 20), smallest = (rw, rh) => 1e6 - Math.min(rw * rh, 9e5) / 1e3;
  const auto = planSections(list, scales.filter((n) => n <= 10), need, column) || planSections(list, scales, need, room(area, smallest));
  let own = null;   // at the scale asked for this sheet, where they all fit
  if (auto?.length) sheetScale('sections', auto[0].n, (n) => !!(own = planSections(list, [n], need, column) || planSections(list, [n], need, room(area, smallest))));
  const plan = own || auto;
  if (!plan) return false;
  list.forEach((s, i) => {
    const { n, x, y } = plan[i], left = s.left || far(20) + 4, U = (u) => x + left + (u - s.u0) / n, V = (v) => y - 9 - (axis && (s.hs.length || s.tu.length) ? 8 : 0) - (s.v1 - v) / n, fr = 'sec:' + s.c.letter;
    S.track.frame(fr, U, V, [U(s.u0), V(s.v0), U(s.u1), V(s.v1)]);
    S.inView(fr, () => {
    S.view(fr, U, V, [U(s.u0), V(s.v0), U(s.u1), V(s.v1)], asmLook(G, [0, 1, 0], [0, 0, 1], [main.id, ...s.c.boxes.map((b) => b.part.id)]));
    for (const loop of hatchLines(p.loops, 2 * n)) S.P(loop.map(([u, v]) => [U(u), V(v)]), STYLE.thin);
    const cut = [p.loops[0].map(([u, v]) => [U(u), V(v)])];
    for (const b of s.c.boxes) { for (const q of outlinesOf(b, 1, 2, U, V)) drawHidden(S, q, STYLE.outline, true, p.kind === 'I' ? cut : [], null); S.region('part:' + b.part.id, hull(b.pts.map((r) => [U(r[1]), V(r[2])]))); }
    for (const loop of p.loops) S.P(loop.map(([u, v]) => [U(u), V(v)]), { ...STYLE.thick, closed: true });
    drawHoles(S, holes.filter((h) => h.part !== main && s.c.boxes.some((b) => b.part === h.part)), 1, 2, 0, U, V, 1 / n);
    drawTurns(S, G, s.c.boxes, U, V, n);
    // the marks and weld symbols in a column to the right, from the top down in the order of what they point at; two whose leaders would cross change places
    const col = [...s.names].map(([mark, { b }]) => { const us = b.pts.map((q) => q[1]), vs = b.pts.map((q) => q[2]), w = Math.max(...us) - Math.min(...us), h = Math.max(...vs) - Math.min(...vs); return { mark, kind: 'mark', id: b.part.id, tall: 4, tip: [U(Math.max(...us) - Math.min(w / 2, 4 * n)), V(Math.max(...vs) - Math.min(h / 2, 4 * n))] }; });
    for (const q of s.hl) col.push({ mark: q.text, kind: 'hole', id: q.h.size, tall: 4, tip: [U(q.h.c[1]), V(q.h.c[2])] });
    for (const q of s.ws) col.push({ weld: q, tall: q.tall, tip: [U(q.at[0]), V(q.at[1])] });
    col.sort((a, q) => q.tip[1] - a.tip[1] || q.tip[0] - a.tip[0]);
    const lx = U(s.u1) + 8, y0 = Math.min(y - 7, Math.max(col[0].tip[1] + 3, V((s.v0 + s.v1) / 2) + s.tall / 2)), ends = () => { let q = y0; return col.map((e) => { q -= e.tall; return [lx - 2, q + e.tall / 2]; }); };
    for (let turn = 0; turn < col.length; turn++) { let moved = false; for (let k = 0; k + 1 < col.length; k++) { const at = ends(); if (segX(col[k].tip, at[k], col[k + 1].tip, at[k + 1])) { [col[k], col[k + 1]] = [col[k + 1], col[k]]; moved = !segX(col[k].tip, at[k], col[k + 1].tip, at[k + 1]) || moved; } } if (!moved) break; }
    const at = ends();
    col.forEach((e, k) => {
      const [kx, ky] = at[k];
      if (e.mark) { S.mark(e.kind, e.id, e.tip, () => { S.C(e.tip, 0.4, { w: 0.18, fill: true }); S.P([e.tip, [kx, ky], [kx + 1.4, ky]], { w: 0.18 }); S.label(e.mark, lx, ky - 0.8, H); }); return; }
      const n0 = S.items.length, g = e.weld.g;
      S.mark('weld', g ? TY.idOf(e.weld.w) : weldId(e.weld.w), e.tip, () => drawWeldSymbol({ ...S, open: () => true, taken: [] }, e.tip, e.weld.w.size, { ...(g ? lookOf(KIT, g, e.weld.w) : weldLook(e.weld.w)), reach: kx - e.tip[0], lift: ky - e.tip[1] - (shaped(e.weld.w.groove) ? 9.5 : 6), dir: 1 }));
      if (g) saidOnce(S, TY, g, e.weld.w, n0, weldId);
      S.taken.push({ x0: kx, x1: kx + e.weld.wide, y0: ky - e.tall / 2, y1: ky + e.tall / 2 });
    });
    S.track.using(null);
    if (axis) {   // from the member's axis: the holes over the section, its edges and the reach to each side under it, heights to the left
      const taken = [], half = (q, w) => q.filter((v) => Math.abs(v) > 0.6 || w), hu = uniq([0, ...s.tu, ...s.hs.map((h) => h.c[1]), ...(s.hs.length ? half([s.dm[0], s.dm[1]].filter((e) => s.hs.some((h) => h.c[1] * e > 0))) : [])], 0.6), hv = uniq([0, ...s.tv, ...s.hs.map((h) => h.c[2])], 0.6);
      S.P([[U(0), V(s.v0) - 2], [U(0), V(s.v1) + 2]], STYLE.center); S.P([[U(s.u0) - 2, V(0)], [U(s.u1) + 2, V(0)]], STYLE.center);
      const flat = (vals, line, from) => { const f = acrossFigures(vals, b2); for (let k = 1; k < vals.length; k++) S.dimH(U(vals[k - 1]), U(vals[k]), line, from, f[k - 1], fr, k === 1 ? -1 : k === vals.length - 1 ? 1 : 0, null, acrossText(f[k - 1])); };
      if (hu.length > 1) flat(hu, V(s.v1) + 5, V(s.v1) + 1);
      const low1 = uniq([s.dm[0], -b2, b2, s.dm[1]], 0.6); flat(low1, V(s.v0) - 6, V(s.v0) - 1); if (low1.length > 2) flat(uniq([s.dm[0], 0, s.dm[1]], 0.6), V(s.v0) - 13, V(s.v0) - 7);
      let xl = U(s.u0) - 6;
      if (HT) oneSection(S, HT, s, U, V, fr, n, x, b2);
      else if (hv.length > 1) { colChain(S.row('v', fr), { vals: uniq([...hv, ...s.c.boxes.filter((b) => s.hs.some((h) => h.part === b.part)).flatMap((b) => { const v = b.pts.map((q) => q[2]); return [Math.min(...v), Math.max(...v)]; })], 0.6), at: V, line: xl, from: U(s.u0) - 1, taken, half: d2 }); xl -= 8; }
      if (!HT) colChain(S.row('v', fr), { vals: uniq([s.dm[2], -d2, d2, s.dm[3]], 0.6), at: V, line: xl, from: U(s.u0) - 1, taken, half: d2 });
    } else {
    const low = s.us.length > 2 ? rowH(S.row('h', fr), { vals: s.us, at: U, line: V(s.v0) - far(6), from: V(s.v0) - 1, ord: 'need' }) : V(s.v0) - 1;
    if (DS.overall) S.dimH(U(s.dm[0]), U(s.dm[1]), low - far(4), low - 0.5, s.dm[1] - s.dm[0], fr);
    if (HT) oneSection(S, HT, s, U, V, fr, n, x, b2); else sideRow(S, s.vs, V, U(s.u0) - 6, U(s.u0) - 1, fr);
    }
    S.T(s.c.letter + '–' + s.c.letter + '  ' + ratio(n), U((s.u0 + s.u1) / 2), y - 5, 2.6, { bold: true, align: 'center' });
    });
    if (TY) unclear(S, TY, fr, true);
  });
  return true;
}
/** The heights of a section from one flange, and how far its plates go past the shape. */
function oneSection(S, HT, s, U, V, fr, n, x, b2) {
  const q = putAcross(S, KIT, HT, s.sets, { U, V, x0: U(s.u0), x1: U(s.u1), id: fr, n, zero: b2, wall: { x0: x - 1, x1: U(s.u1) } });
  if (q.lost.length) (S.heightsLost ||= []).push(...q.lost.map((g) => ({ ...g, kind: 'across', where: fr })));
  if (s.over && dimStyle().overall) S.dimV(V(s.dm[2]), V(s.dm[3]), q.x0 - far(4), Math.min(q.x0 - 0.5, U(s.u0) - 1), s.dm[3] - s.dm[2], fr);
}
/**
 * The welds of a section's parts to the member: [{ w, at: [u, v], wide, tall }], the same weld of parts with one mark once, its arrow at the
 * joint: the flange a grooved weld belongs to, where a plate meets the section, or the section's own edge on an end plate.
 */
function sectionWelds(boxes, welds, p, where = null, typ = null, G = null) {   // where: a weld put in by hand → its place, [x, u, v]; typ: a weld → its group (weld-typ.js), or null when it is said elsewhere
  const out = new Map(), edge = p.loops[0], b2 = p.width / 2, d2 = p.depth / 2, off = (q) => Math.min(...edge.map((a, i) => { const b = edge[(i + 1) % edge.length], dx = b[0] - a[0], dy = b[1] - a[1], f = Math.max(0, Math.min(1, ((q[0] - a[0]) * dx + (q[1] - a[1]) * dy) / (dx * dx + dy * dy || 1))); return Math.hypot(q[0] - a[0] - f * dx, q[1] - a[1] - f * dy); }));
  for (const b of boxes) for (const w of welds) {
    const own0 = typ && typ(w); if (!w.between.includes(b.part.id) || (typ && !own0)) continue;
    const loop = hull(b.pts.map((q) => [q[1], q[2]])), us = loop.map((q) => q[0]), vs = loop.map((q) => q[1]);
    const over = Math.min(...us) < -b2 * 0.5 && Math.max(...us) > b2 * 0.5 && Math.min(...vs) < 0 && Math.max(...vs) > 0;   // an end plate, behind the whole section
    let at;
    if (w.spot && w.between[1] !== b.part.id) continue;   // between two pieces: once, not at each
    if ((w.hand || w.spot) && where) at = where(w).slice(1);
    else if (w.zone) at = [b2 * 0.6, w.zone * d2];
    else if (over) at = p.kind === 'I' && w.zone !== 0 ? [b2, d2 - p.tf / 2] : p.kind === 'I' ? [p.tw / 2, 0] : [Math.max(...edge.map((q) => q[0])), 0];
    else {   // along the plate's outline, the outermost, highest place of what is nearest the section
      const on = loop.flatMap((q, i) => { const r = loop[(i + 1) % loop.length]; return [0.1, 0.3, 0.5, 0.7, 0.9].map((f) => [q[0] + (r[0] - q[0]) * f, q[1] + (r[1] - q[1]) * f]); }).map((q) => ({ q, d: off(q) })), least = Math.min(...on.map((o) => o.d)), by = on.filter((o) => o.d < least + 1).map((o) => o.q);
      at = by.reduce((a, q) => (q[0] > a[0] + 0.5 || (Math.abs(q[0] - a[0]) <= 0.5 && q[1] > a[1]) ? q : a));
    }
    if (typ) { if (out.has(own0) && out.get(own0).at[0] >= at[0] - 0.5) continue; out.set(own0, { w, g: own0, at }); continue; }
    const k = b.mark + '|' + JSON.stringify([w.kind, w.size, w.zone || 0, weldLook(w)]) + (w.hand || w.spot ? '|' + at.map((n) => Math.round(n / 5)) : ''), g = w.groove?.angle;
    if (out.has(k) && out.get(k).at[0] >= at[0] - 0.5) continue;
    const own = w.hand ? drawWeld({ P() {}, C() {}, T() {} }, { knee: [0, 0], dir: 1, h: 2 }, weldFrom(w)) : null;
    out.set(k, { w, at, tall: own ? own.y1 - own.y0 + 2.5 : g ? 13 : 8, wide: own ? own.x1 + 8 : g ? 42 : w.size ? 16 : 8 + textWidth(t('sheet.weld.tbd'), 2) });
  }
  if (typ) { apartInSection(G, out); for (const q of out.values()) { const [wide, [down, up]] = sizeOf({ w: q.w, look: lookOf(KIT, q.g, q.w) }, KIT); Object.assign(q, { wide: wide + 2, tall: 2 * Math.max(down, up) + 1.4 }); } }
  return [...out.values()];
}
/** What two parts must share to stand in one section besides their mark and place: the holes as the section shows them, and their welds. */
function sectionPrint(G) {
  const n = (v, s) => Math.round(Math.round(v * 100) / 100 * s) / s + 0, axis = (a) => (a.find((q) => Math.abs(q) > 0.01) < 0 ? a.map((q) => -q) : a).map((q) => n(q, 100)), open = (a, side) => a.map((q) => n(side === 'far' ? -q : q, 100));
  return (b) => JSON.stringify([
    b.part.preps?.length ? [b.part.preps.map((g) => [g.edge, open(b.n, g.side)]), b.pts.map((q) => [n(q[1], 1), n(q[2], 1)])] : 0,   // a bevel is at one edge and opens to one face
    G.holes.filter((h) => h.part === b.part).map((h) => [n(h.c[1], 1), n(h.c[2], 1), axis(h.a), h.size, ...(h.run ? [axis(h.along)] : []), ...(h.cone ? ['cone', open(h.a, h.cone)] : [])].join()).sort(),
    G.welds.filter((w) => w.between.includes(b.part.id)).map((w) => JSON.stringify([weldForm(w), w.zone || 0, ...(w.hand || w.spot ? [G.handAt(w).slice(1).map(Math.round)] : [])])).sort()]);
}
/** Section lines at 45°, `gap` apart, inside loops (the first the outline, the others its holes): [[a, b]]. */
function hatchLines(loops, gap) {
  const all = loops.flat().map(([u, v]) => v - u), out = [];
  for (let k = Math.ceil(Math.min(...all) / gap) * gap + gap / 3; k < Math.max(...all); k += gap) {
    const at = [];
    for (const l of loops) l.forEach(([u, v], i) => { const [p, q] = l[(i + 1) % l.length], a = v - u - k, b = q - p - k; if ((a < 0) !== (b < 0)) { const f = a / (a - b); at.push(u + (p - u) * f); } });
    at.sort((a, b) => a - b);
    for (let i = 0; i + 1 < at.length; i += 2) if (at[i + 1] - at[i] > 1e-6) out.push([[at[i], at[i] + k], [at[i + 1], at[i + 1] + k]]);
  }
  return out;
}

/** The holes of a section by size, each once, at the one furthest to the right: [{ text, h, wide }]. */
function holeSizes(holes, H) {
  const by = new Map();
  for (const h of holes) if (!by.has(h.size) || by.get(h.size).c[1] < h.c[1] - 1 || (Math.abs(by.get(h.size).c[1] - h.c[1]) <= 1 && h.c[2] < by.get(h.size).c[2])) by.set(h.size, h);
  return [...by].map(([size, h]) => { const text = t('sheet.stack.hole', { d: size }); return { text, h, wide: textWidth(text, H) + 2 }; });
}

/** Where each assembly of this mark goes (site-places.js), beside the part list (`beside`) when the whole table goes there, else in the
 *  smallest free room that takes it, else as many rows as fit. */
/** Where the pieces of a mark go. With the levels of the steel on the plans, one whose top of steel is not on its line has the levels of the line in this table, and its title says so. */
function placesOf(built, row, marks) { const rows = placeRows(PLACES, built, row.ids, marks); if (rows.length && said('tos') && offLine({ state: PLACES, built }, row.ids)) rows[0].line = true; return rows; }
function placesTable(S, rows, mark, count, beside, only = false, named = written() && rows.some((r) => r.ends)) {
  if (!rows.length) return;
  const H = 2.2, lh = 4.4, lv = (z) => (z >= 0 ? '+' : '') + lenText(z), own = !!rows[0].pos, right = [false, !own, true, true];   // own: each with its position number
  // the levels go in the order the place names the ends, which is not the order the member was drawn in: so say the headings, and with the sheets written the newer way each level names its grid
  const plain = !named && !written() && !rows.some((r) => r.turned), head = (own ? ['pos', 'place', 'from', 'to'] : ['place', 'qty', 'from', 'to']).map((k, i) => t('sheet.places.' + k + (i < 2 || plain ? '' : '-name'))), cells = rows.map((r) => [...(own ? [r.pos, r.place] : [r.place, String(r.count)]), ...[r.from, r.to].map((z, i) => lv(z) + (named && r.ends ? ' (' + r.ends[i] + ')' : ''))]);
  const ws = head.map((h, c) => Math.max(textWidth(h, H, true), ...cells.map((r) => textWidth(r[c], H)))), w = ws.reduce((a, x) => a + x + 4, -4), title = t('sheet.places.title', { mark, n: count }) + (rows[0].line ? ', ' + t('sheet.tos.line') : '');
  const layout = (rw, rh) => { const per = Math.floor((rh - 12) / lh) - 1, cols = Math.min(6, Math.floor((rw + 6) / (w + 6))); return per < 1 || cols < 1 || rw < Math.max(textWidth(title, 2.6, true), textWidth(t('sheet.places.more', { n: count }), H)) + 2 ? null : { per, cols: Math.min(cols, Math.ceil(rows.length / per)), all: per * cols >= rows.length }; };
  const boxes = sheetBoxes(S).map((b) => ({ x0: b.x0 - 5, x1: b.x1 + 5, y0: b.y0 - 4, y1: b.y1 + 4 })), all = (rw, rh) => (layout(rw, rh)?.all ? 1e6 - Math.min(rw * rh, 9e5) / 1e3 : 0);
  const room = freeRoom(boxes, beside, (rw, rh) => (all(rw, rh) ? 1e3 + rh : 0)) || !only && freeRoom(boxes, { x0: 15, y0: 15, x1: SHEET.w - 15, y1: SHEET.h - 15 }, (rw, rh) => { const q = layout(rw, rh); return all(rw, rh) || (q ? Math.min((q.per - 1) * q.cols, rows.length) : 0); });
  if (!room) return named ? placesTable(S, rows, mark, count, beside, only, false) : undefined;
  const q = layout(room.x1 - room.x0, room.y1 - room.y0);
  if (named && !q.all) return placesTable(S, rows, mark, count, beside, only, false);   // narrower without
  const per = q.all ? Math.ceil(rows.length / q.cols) : q.per - 1, show = cells.slice(0, per * q.cols), left = rows.slice(show.length).reduce((n, r) => n + r.count, 0);
  if (!show.length) return;
  const y0 = room.y1 - 5;
  S.T(title, room.x0 + 1, y0, 2.6, { bold: true });
  const line = (r, col, k, bold) => { let x = room.x0 + 1 + col * (w + 6); r.forEach((c, i) => { S.T(c, right[i] ? x + ws[i] : x, y0 - 5 - k * lh, H, { bold, align: right[i] ? 'right' : 'left' }); x += ws[i] + 4; }); };
  for (let c = 0; c < q.cols; c++) { line(head, c, 0, true); const x = room.x0 + 1 + c * (w + 6); S.P([[x - 1, y0 - 6.3], [x + w + 1, y0 - 6.3]], STYLE.thin); }
  show.forEach((r, i) => line(r, Math.floor(i / per), i % per + 1, false));
  if (left) S.T(t('sheet.places.more', { n: left }), room.x0 + 1, y0 - 5 - (per + 1) * lh, H);
}

/** The whole assembly from its start, front and top, in the largest room left on the sheet; none when it would be too small to help. */
function view3d(S, G, keep = []) {
  const { main, placed: subs, face } = G, f = main.frame, [x, front, up] = face ? [f.x, f.v, f.u] : [f.x, mul(f.u, -1), f.v];
  const N = norm(add(add(mul(x, -0.55), front), mul(up, 0.6))), U = norm(sub(up, mul(N, dot(up, N)))), R = cross(U, N), o = f.o;
  const solids = [G.asBuilt, ...subs].map(partSolid);   // as it leaves the shop: its bolts and rods are put in on site
  // shop studs: a line each with its head, on the flange that is seen from above
  const st = G.studs && G.studs.side > 0 ? G.studs : null, pegs = st ? st.at.map((a) => [0, st.spec.length].map((h) => toWorld(f, a.x, a.u, main.profile.depth / 2 + h, main.voff))) : [];
  const pts = [...solids.flatMap((s) => s.ends.flatMap((q) => q.loops[0])), ...pegs.map((q) => q[1])].map((p) => sub(p, o)), at = (d) => { const v = pts.map((p) => dot(p, d)); return [Math.min(...v), Math.max(...v)]; };
  const [x0, x1] = at(R), [y0, y1] = at(U), w = x1 - x0, h = y1 - y0, scaleFor = (rw, rh) => SCALES.find((n) => w / n <= rw - 8 && h / n <= rh - 13);
  const room = freeRoom([...sheetBoxes(S), ...keep], { x0: 13, y0: 13, x1: SHEET.w - 13, y1: SHEET.h - 13 }, (rw, rh) => { const n = scaleFor(rw, rh); return n && Math.max(w, h) / n >= 45 ? 1e6 / n + Math.min(rw * rh, 9e4) / 1e5 : 0; });
  if (!room) return false;
  const n = scaleFor(room.x1 - room.x0, room.y1 - room.y0), cx = (room.x0 + room.x1) / 2, cy = (room.y0 + room.y1) / 2 - 2.5, M = (p) => [cx + (p[0] - (x0 + x1) / 2) / n, cy + (p[1] - (y0 + y1) / 2) / n];
  const { lines } = viewOf(solids, { o, R, U, N, win: [x0 - 50, x1 + 50, y0 - 50, y1 + 50], step: Math.max(5, n) });
  S.inView('3d', () => {
  for (const l of lines) S.P(l.map(M), STYLE.thin);
  for (const q of pegs) { const [a, b] = q.map((p) => M([dot(sub(p, o), R), dot(sub(p, o), U)])), hw = STUD_HEADS[st.spec.d].D / 2 / n; S.P([a, b], STYLE.thin); S.P([[b[0] - hw, b[1]], [b[0] + hw, b[1]]], STYLE.outline); }
  S.T(t('sheet.view.3d'), cx, cy + h / n / 2 + 3, 2.4, { bold: true, align: 'center' });
  });
  return true;
}

/** The camber's sketch (studs.js) wherever the sheet has room for it; the note says the same when there is none. */
function camberRoom(S, main, keep = [], turned = null) {
  if (!main.camber) return;
  const room = freeRoom([...sheetBoxes(S), ...keep], { x0: 13, y0: 13, x1: SHEET.w - 13, y1: SHEET.h - 30 }, (w, h) => (w >= 62 && h >= 18 ? 1e4 - w * h : 0));   // the smallest room that will do: the 3D view gets the largest
  if (room) S.inView('camber', () => { const x = (room.x0 + room.x1) / 2 - 25, y = (room.y0 + room.y1) / 2 - 2; drawCamber(S, x, y, 50, main); if (turned && main.camber.axis === 'v' && main.camber.s < 0) topOnCamber(S, x, y, turned); });
}
/** A stud seen from the side: its shank and its head. at(across, mm) → paper x, up(height over the flange, mm) → paper y, n: the scale. */
function studSide(S, s, at, up, n) {
  const h = STUD_HEADS[s.d], neck = s.length - h.T;
  if (s.d / n < 0.7) { S.P([[at(0), up(0)], [at(0), up(s.length)]], STYLE.outline); S.P([[at(-h.D / 2), up(s.length)], [at(h.D / 2), up(s.length)]], STYLE.thick); return; }
  S.P([[at(-s.d / 2), up(0)], [at(-s.d / 2), up(neck)]], STYLE.outline); S.P([[at(s.d / 2), up(0)], [at(s.d / 2), up(neck)]], STYLE.outline);
  S.rect(at(-h.D / 2), up(neck), at(h.D / 2), up(s.length), STYLE.outline);
}

/** Where a filler or a shim goes (conn-splice.js), said when the sheet is drawn: an issued sheet then stands in every language. */
const goesWhere = (q) => t(q.k, { profile: q.profile, flange: q.flange ? t(q.flange) : '', side: q.side ? t(q.side) : '' });
/** The bolts and rods that ship with an assembly (sheet-bolts.js). */
const looseOf = (built, marks, row, view = null) => looseFor({ state: MODEL?.state, built, marks, gen: written(), view }, row);
/** The same on the sheets that are drawn elsewhere and have no list of them (a rail in one piece, a rolled plate): where there is room, else on a sheet that follows. */
function looseThere(made, built, marks, row) {
  const l = [made].flat(), own = l[0]; if (!own || !(written() || own.S.looseOff) || l.some((s) => s.S.saying.some((q) => q.key.endsWith('.loose')) || s.S.looseIn)) return made;
  const lines = looseOf(built, marks, row, own.S.looseView || null).flatMap((q) => wrapped(q, 150, 2.2)); if (!lines.length) return made;
  const w = Math.max(textWidth(t('sheet.loose.title'), 2.4, true), ...lines.map((q) => textWidth(q, 2.2))) + 4, h = 5 + 4.4 * lines.length, area = { x0: 13, y0: 13, x1: SHEET.w - 13, y1: SHEET.h - 28 };
  const put = (S, x, y, list = lines) => { const from = S.items.length; S.T(t('sheet.loose.title'), x, y, 2.4, { bold: true }); list.forEach((q, i) => S.T(q, x, y - 4.4 * (i + 1), 2.2)); S.says('loose', list, from); };
  for (const s of l) { const at = freeRoom(sheetBoxes(s.S), area, (a, b) => (a >= w + 2 && b >= h + 3 ? 1e6 - a * b : 0)); if (at) { put(s.S, at.x0 + 2, at.y1 - 4); return made; } }
  const cap = Math.max(4, Math.floor((SHEET.h - 35 - (SHEET.w - 175 < 22 + w ? TB.h + 14 : 14)) / 4.4)), no = (k) => 'A-' + row.mark + ' T' + (k ? k + 1 : ''), more = [], title = t('sheet.loose.sheet', { mark: row.mark });
  while (lines.length) {   // a sheet ends before the next place, not inside it
    let n = Math.min(cap, lines.length); if (n < lines.length) for (let k = n; k > cap / 2; k--) if (!/^\s/.test(lines[k])) { n = k; break; }
    const S = sheetBuilder(), k = more.length; frameOfSheet(S); S.T(title, 22, SHEET.h - 18, 4.2, { bold: true }); put(S, 22, SHEET.h - 30, lines.splice(0, n)); more.push({ id: own.id + ':r6' + (k || ''), kind: 'assembly', number: no(k), title, scale: '—', S, sortKey: 0 });
  }
  if (own.S.looseOff) own.S.T(t('sheet.loose.see', { sheet: no(0) }), 22, own.S.looseOff, 2.4, { bold: true });
  return [...l, ...more];
}

/** Does the piece go the other way up than its sheet draws it (turned-over.js)? */
const turnedFor = (built, marks, row, G) => (written() ? turnedOver({ built, marks }, row.ids, { face: G.face }) : null);
/** Where the true figures of a leaning end plate are ('.wide': with the word 'one' a plate that is only at an angle in plan has its heights in the view of the web, so only its width is short); views: this kind of sheet has a view square to it; off: the ids of those whose view is on `sheet`. */
const saidLean = (G, views, off = null, sheet = '') => { if (!written()) return []; const own = new Set(views ? leanPlates(G, true) : []); return [...new Map(G.boxes.filter((b) => leaning(b).some(Boolean)).map((b) => [b.mark, t((!own.has(b) ? 'sheet.lean.part' : off?.has(b.part.id) ? 'sheet.lean.see-on' : 'sheet.lean.see') + (said('one') && !leaning(b)[1] ? '.wide' : ''), { mark: b.mark, sheet })])).values()]; };
const saidTurned = (q, built, marks, G) => turnedNotes(q, G.main, (ids) => { const l = placeRows(MODEL.state, built, ids, marks); return l.slice(0, 6).map((r) => r.place).join(', ') + (l.length > 6 ? ' ' + t('sheet.field.more', { n: l.length - 6 }) : ''); });

/** How the members of a part mark are spliced: [] when they are not. */
const splicesOf = (mark) => SPLICES?.of.get(mark) || [];

/** Under a spliced member in the part list, the pieces it is made of, by their cut lengths. Their weight is the member's, so none is
 *  given: it would count twice. When only some of the members with the mark are spliced, how many. */
function spliceRows({ mark, n, part }) {
  return splicesOf(mark).flatMap((q) => {
    const by = new Map();
    q.pieces.forEach((code, i) => { const p = by.get(code) || by.set(code, { n: 0, cut: q.cuts[i] }).get(code); p.n++; });
    return [...by].map(([code, p]) => ['– ' + (q.count < q.total ? t('sheet.splice.part-some', { piece: code, n: q.count, total: q.total }) : code), String(p.n * n), plateText(part.profileName), lenText(p.cut), part.material]);
  });
}

/** What the shop has to know that the views do not say: welds, slots, cuts, bends, holes and copes, each once per part mark. */
function shopNotes(G, marks, stacked = false, rollOn = '') {   // stacked: the view of the web has another name there; rollOn: where the view of a rolled main part is, in words
  const { main, holes } = G, before = stacked ? 0 : Math.max(0, -G.ext[0][0]);   // what stands before the main part's own start: the sheet's dimensions count from there
  const notes = G.left.map((mark) => t('sheet.off-steel', { mark }));
  const mark = marks.partMark.get(main.id), joints = splicesOf(mark);
  for (const q of joints) notes.push(t(q.count < q.total ? 'sheet.splice.some' : 'sheet.splice.note', { mark, n: q.count, total: q.total, pieces: q.pieces.join(' + '), at: q.at.map((v) => lenText(v + before)).join(', '), cuts: q.cuts.map(lenText).join(' + '), root: lenText(SPLICES.gap) }));
  if (joints.length) notes.push(t(groove(SPLICES.gap) ? 'sheet.splice.weld' : 'sheet.splice.weld-wps'));
  const count = (list) => { const m = new Map(); for (const x of list) m.set(x, (m.get(x) || 0) + 1); return m; };
  const own = sheetNow().welds, byHand = (w) => !!own?.has(weldId(w));   // a symbol changed on this sheet only: the notes send to it, not to the model's weld
  for (const [weld, n] of count(G.welds.filter((w) => !byHand(w)).map((w) => weldWords(w, marks))))
    notes.push(t('sheet.weld.note', { weld, n }));
  const onPage = sheetNow().weldPages, saidThere = new Set(G.welds.filter(byHand).map((w) => { const names = [...new Set(w.between)].map((id) => marks.partMark.get(id)).join(' + '); return onPage?.has(weldId(w)) ? t('typ.sheet.here', { marks: names, sheet: weldsNo(marks.asmMark.get(main.id)) }) : t('sheet.weld.here', { marks: names }); }));
  notes.push(...saidThere);
  for (const note of new Set(G.welds.filter((w) => w.slot && !slotsOf([main, ...G.subs].find((q) => q.id === w.between[0]) || {}).some((c) => c.end)).map((w) => t('sheet.tube-slot', { mark: marks.partMark.get(w.between[0]), plate: marks.partMark.get(w.between[1]), t: fmt1(w.slot.t), lap: lenText(w.slot.lap) })))) notes.push(note);
  for (const q of new Map([main, ...G.subs].map((x) => [marks.partMark.get(x.id), x])).values()) for (const n of [...endCutNotes(q), ...trimNotes(q), ...saddleNotes(q), ...slotNotes(q, q === main ? before : 0)]) notes.push(marks.partMark.get(q.id) + ': ' + n);
  for (const q of new Map([main, ...G.subs].filter((x) => x.curve || x.bends || x.shell).map((x) => [marks.partMark.get(x.id), x])).values()) notes.push(t(q.shell ? 'sheet.formed-on' : q.curve ? (q === main ? 'roll.asm.main' : 'roll.asm.sub') : q === main ? 'sheet.bent' : 'sheet.bent-on', { mark: marks.partMark.get(q.id), r: q.curve?.kind ? radiiText(q) : lenText(q.curve ? q.curve.R : 0), n: q.bends ? q.bends.bends.length : 0, where: rollOn }));   // curve.js / bend.js: the views show the main part as cut, the 3D view formed
  notes.push(...zoneNotes(main));
  if (G.welds.some((w) => w.dc)) notes.push(t('sheet.weld.dc.key'));
  if (main.camber) notes.push(camberNote(main), ...(main.camber.axis === 'u' ? [t('camber.flat')] : []));
  for (const [mark, q] of new Map(G.subs.filter((x) => x.camber).map((x) => [marks.partMark.get(x.id), x]))) notes.push(mark + ': ' + camberNote(q));
  for (const s of new Set(G.subs.filter((q) => q.tells).map((q) => marks.partMark.get(q.id) + ': ' + goesWhere(q.tells)))) notes.push(s);   // where a filler or a shim goes
  if (G.studs) notes.push(studNote(G.studs), ...(G.studs.conn ? [t('embed.note.up')] : []));
  if (G.fieldStuds) notes.push(t('studs.sheet.field'));
  // a flange plate of a sloped beam is not square to the column
  for (const note of new Set(G.subs.filter((q) => q.conn && q.profile.kind === 'PL').map((q) => [q, Math.acos(Math.min(1, Math.abs(dot(q.frame.v, main.frame.x)))) * 180 / Math.PI]).filter(([, a]) => a > (main.rolled || main.curve ? 0.5 : 0.06) && a < 45).map(([q, a]) => t('sheet.tilt', { mark: marks.partMark.get(q.id), angle: String(Math.round(a * 10) / 10), rise: fmt(Math.tan(a * Math.PI / 180) * 1000) })))) notes.push(note);
  // a plate along the member that is not square to it: how far round it stands
  for (const note of new Set(G.boxes.map((b) => [b, turnOf(G, b)]).filter(([, q]) => q).map(([b, q]) => t(stacked ? 'sheet.turn.stack' : 'sheet.turn', { mark: b.mark, a: String(Math.round(q.a * 10) / 10), side: t(q.near ? 'sheet.turn.near' : 'sheet.turn.away'), e: lenText(q.off), at: t(q.up ? 'sheet.turn.above' : 'sheet.turn.below') }) + (q.past ? ' ' + t('sheet.turn.past', { a: lenText(q.past[0]), b: lenText(q.past[1]) }) : '')))) notes.push(note);
  // holes per part, said once per part mark
  const perPart = new Map();
  for (const h of holes) if (!h.part.bought) { const k = h.part.id + '|' + h.size; perPart.set(k, (perPart.get(k) || 0) + 1); }
  for (const note of new Set([...perPart].map(([k, n]) => { const [id, d] = k.split('|'); const w = n === 1 && G.subs.find((q) => q.id === id)?.washer; return t(id === main.id ? 'sheet.holes' : w ? 'sheet.holes.one' : 'sheet.holes.each', { n, d, mark: marks.partMark.get(id) }); }))) notes.push(note);
  for (const q of new Map([main, ...G.subs].map((x) => [marks.partMark.get(x.id), x])).values()) for (const c of q.cuts || []) if (c.kind === 'cope') notes.push(t(c.r > 0 ? 'sheet.cope-r' : 'sheet.cope', { mark: marks.partMark.get(q.id), length: lenText(c.length), depth: copeSloped(c) ? t('cope.depths', { end: lenText(c.depth), corner: lenText(copeIn(c)) }) : lenText(c.depth), r: lenText(c.r || 0), side: t('app.side.' + c.side).toLowerCase(), end: t('app.word.' + c.end) }));
  return notes;
}
/** The radii a part of several runs or a helix is rolled to, each once. */
const radiiText = (q) => [...new Set(runsOf(q).filter((r) => r.R).map((r) => lenText(Math.round(r.R))))].join(', ');
/** What the shop has to know of pieces a form made, and the form's own sheet (gen-shop.js). */
const formNotes = (built, marks, G) => (built.forms ? [...[...new Map([G.main, ...G.subs].map((q) => [marks.partMark.get(q.id), q]))].flatMap(([mark, q]) => formLines(built, [q]).map((s) => mark + ': ' + s)), ...[asmLine(built, G.main.id)].filter(Boolean)] : []);
/** The notes on material and finish, once per mark, and where the pieces of the row get no paint. before: how far the sheet's dimensions start before the main part. */
function finishNotes(built, marks, G, row, before) {   // before: none on the stacked views, whose figures start at the cut end
  const { main } = G;
  return [...[...new Map([main, ...G.subs].map((q) => [marks.partMark.get(q.id), q]))].flatMap(([mark, q]) => saysOf(marks, q, mark).map((s) => mark + ': ' + s)).concat(assemblyNotes([...new Map([main, ...G.subs].map((q) => [marks.partMark.get(q.id), q]))].map(([mark]) => ({ part: built.byId.get(marks.parts.find((g) => g.mark === mark)?.ids[0]) || main, mark })))), ...formNotes(built, marks, G), ...(said('filler') ? fillerNotes({ state: MODEL.state, built, marks }, row) : []), ...(said('paint') ? paintNotes({ state: MODEL.state, built, marks }, row, { before, cut: before === undefined }) : [])];
}

/**
 * The assembly drawing in stacked views: the flange, the web and the other flange, one under the other at one scale, each with its own rows of
 * dimensions (stacked-rows.js) from the member's cut end; lettered sections beside them, the part list and the places at the top right, and
 * the 3D view. The largest scale (1:5 to 1:40, whole numbers) at which all of it goes on the sheet. Null when none does, and for a member
 * this layout does not draw yet: with shop-welded studs, rolled, bent, coped, cut at an angle, or built up and seen face on.
 */
function stackedSheet(built, marks, row, told = []) {   // told: the heights in words that a try before this one found no clear place for
  const G = assemblyGeometry(built, marks, row.ids[0]), { main, boxes, holes, face } = G, p = G.section, L = main.length;
  if (face || G.studs || main.curve || main.bends || main.endCuts || (main.cuts || []).length || main.type === 'plate') return null;
  const joints = splicesOf(marks.partMark.get(main.id));
  if (!boxes.length && !joints.length) return null;
  const TY0 = typOf(G, marks), heightsAt = (n) => oneOf(built, marks, G, dimStyle().heights ? holes : [], n, dimStyle().edges && dimStyle().heights), HT = heightsAt(20), NAMES = fixedOf(built, marks, row);   // the three views have their rows of dimensions over them: the names are in the notes
  const loose = looseOf(built, marks, row, () => ({ face, x0: 0 })).flatMap((q) => wrapped(q, 150, 2.1)), turned = turnedFor(built, marks, row, G), bent = G.boxes.some((b) => leanStations(b, p)), ends = saidEnds(built, marks, row), face4 = facing(built, marks, row), whole = [...ends, ...(spanOf(built, marks, row, G)?.notes || []), ...saidTurned(turned, built, marks, G), ...saidLean(G, false), ...shopNotes(G, marks, true), ...edgeNotes(G, built, marks), ...(TY0 ? typNotes(TY0, built, marks, G, row, true) : []), ...(holes.some((h) => h.part !== main) ? [t('sheet.dims-locate')] : []), ...(bent ? [t('sheet.dims-lean')] : []), ...finishNotes(built, marks, G, row), ...(HT ? heightNotes(HT, told, 0, null, t('sheet.stack.F')) : []), ...(NAMES ? nameNotes(NAMES, NAMES.list, 0) : []), t('sheet.stack.from')], notes = whole.flatMap((q) => wrapped(q, 150, 2.1));
  if (loose.length) notes.push('', t('sheet.loose.title') + ':', ...loose);
  // the notes as they are, with those of the marked end in shorter lines, and with the words 'one' and 'names' all of them, for a sheet whose title block leaves them less room
  const blocks = [notes, ...(ends.length ? [[...ends.flatMap((q) => wrapped(q, 100, 2.1)), ...notes.slice(ends.length)]] : []), ...(HT || NAMES ? [[...whole.flatMap((q) => wrapped(q, 100, 2.1)), ...notes.slice(notes.length - (loose.length ? loose.length + 2 : 0))]] : [])].map((lines) => ({ lines, nb: { x0: 20, x1: 20 + (Math.max(...lines.map((q) => textWidth(q, 2.1))) + 4), y0: 14, y1: 14 + (lines.length * 4.4 + 8) } }));
  const DS = dimStyle(), [xa, xb] = [Math.min(0, G.ext[0][0]), Math.max(L, G.ext[0][1])], nodes = nodesOf(boxes), cuts = sectionsOf(boxes, (b) => b.mark, undefined, sectionPrint(G), sheetNow().letters), asmMark = row.mark;
  const NEAR = 15, GAP = DS.h + 1.5, W = SHEET.w, Hs = SHEET.h, X0 = 38, top = Hs - 14, floor = 14;
  const rows = VIEWS.map((v) => { const r = viewRows(G, v); return { ...r, totals: joints.length ? joints.map((q) => [...new Set([...r.total, ...q.at])].sort((a, b) => a - b)) : [r.total] }; }), wide = VIEWS.map((v) => { const h = (v.id === 'F' ? p.depth : p.width) / 2, w = boxes.flatMap((b) => b.pts.map(v.w)); return [Math.min(-h, ...w), Math.max(h, ...w)]; });
  const at = (n) => {
    saidOver();
    const X = (x) => X0 + (x - xa) / n, right = X(xb) + 30;
    const plan = rows.map((r, i) => {
      const above = [...r.above, ...r.totals].reduce((a, v, k) => a + rowReach(v, X) + (k ? GAP : 0), 0), below = r.below.reduce((a, v) => a + rowReach(v, X) + GAP, 0);
      return { up: NEAR + above, down: NEAR + below + 9, h: (wide[i][1] - wide[i][0]) / n };
    });
    const tall = plan.reduce((a, q) => a + q.up + q.down + q.h, 0);
    if (tall > top - floor || right > W - 120) return null;
    const S = sheetBuilder(), keep = [{ x0: 10, x1: right, y0: top - tall, y1: Hs }];
    frameOfSheet(S);
    const list = partList(S, G, marks, row, (w) => W - 16 - w, Hs - 20);
    if (list.left < right + 4) return null;
    let low = list.y - 6;
    if (PLACES) { const was = S.items.length; placesTable(S, placesOf(built, row, marks), asmMark, row.count, { x0: list.left - 6, y0: Math.max(60, TB.h + 18), x1: W - 13, y1: low }, true); if (S.items.length > was) low = Math.min(...S.items.slice(was).flatMap((q) => (q.k === 'text' ? [q.y] : q.pts ? q.pts.map((r) => r[1]) : []))) - 6; }
    const TY = typOf(G, marks); if (TY) claimTyp(TY, G, cuts);
    if (!nodeSections(S, cuts, { TY, HT, G, p, main, holes, noHoles: false, welds: G.welds, beside: { x0: right + 6, y0: Math.max(56, TB.h + 14), x1: W - 13, y1: low }, keep, axis: true })) return null;
    // the notes at the foot of the sheet, to the left of the title block, before the 3D view takes the room
    const clear = ({ nb }) => !(nb.y1 > top - tall || nb.x1 > W - TB.w - 10 || sheetBoxes(S).some((b) => overlap(b, nb))), block = blocks.find(clear) || blocks[0], { nb } = block;
    if (joints.length && jointSize(p, 5) && !spliceDetail(S, G, marks, joints, [...keep, nb])) return null;
    if (!clear(block)) return null;
    const from = S.items.length;
    S.T(t('sheet.notes'), nb.x0, nb.y1 - 4, 2.6, { bold: true });
    block.lines.forEach((q, i) => { if (q) S.T(q, nb.x0, nb.y1 - 4 - 4.4 * (i + 1), 2.1); });
    S.says('notes', notes, from); S.looseIn = loose.length > 0;
    if (ASM_3D && !view3d(S, G, [...keep, nb]) && n < 40) return null;
    camberRoom(S, main, [...keep, nb], turned);
    let y = top, yF = 0;
    VIEWS.forEach((v, i) => { y -= plan[i].up; const y0 = y - wide[i][1] / n, first = v.id === 'F' && HT ? heightsAt(n) : null, sign = () => endSign(S, built, marks, row, { x0: X(xa), x1: X(xb), y: y0, top: y0 + wide[i][1] / n, over: !!first, level: first && ((right) => clearLevel(first, { X, Y: (w) => y0 + w / n, n, xa, xb, right })) }); stackedView(S, G, marks, v, rows[i], { X, Y: (w) => y0 + w / n, n, xa, xb, nodes: groupsOf(G, nodes), cuts, joints, lo: wide[i][0], hi: wide[i][1], NEAR, GAP, HT: first, sign, turned: v.id === 'F' ? turned : null, more: face4({ T: 'top', F: 'front', B: 'bottom' }[v.id]) }); if (v.id === 'F') if (!first) sign(); if (v.id === 'F') yF = y0; y -= plan[i].h + plan[i].down; });
    if (G.edge.length) S.inView('stack:F', () => edgeSymbols(S, G, X, (v) => yF + v / n, (X(0) + X(L)) / 2));
    return { id: 'assembly:' + asmMark, kind: 'assembly', title: t('sheet.asm.title', { mark: asmMark }), scale: ratio(n), n, S, sortKey: 0, asm: G, ...(TY ? { typ: { TY, X, Y: (v) => yF + v / n, lo: yF + wide[1][0] / n, hi: yF + wide[1][1] / n } } : {}) };
  };
  let out = null;
  for (let n = 5; n <= 40 && !out; n++) out = at(n);
  const saysAll = (o) => !HT || heightKeys(o.S.heightsLost) === heightKeys(told);
  if (out && !saysAll(out)) return told.length ? null : stackedSheet(built, marks, row, out.S.heightsLost);
  if (out) sheetScale('views', out.n, (n) => { const kept = sheetNow().said?.slice(), r = at(n), ok = r && saysAll(r); if (ok) out = r; else saidOver(kept); return !!ok; });   // the scale asked for this sheet
  if (!out?.typ) return out;
  const { typ: { TY, X, Y, lo, hi }, ...own } = out, h2 = p.depth / 2;   // alike welds once: those in no section, at the view of the web
  const tipOf = (w) => {
    const b = weldBox(boxes, w, main), q = w.hand || w.spot ? G.handAt(w) : null; if (!b && !q) return null;
    const xs = b ? b.pts.map((r) => r[0]) : [], vs = b ? b.pts.map((r) => r[2]) : [], x = q ? q[0] : Math.min(...xs) >= L - 2 ? L : Math.max(...xs) <= 2 ? 0 : (Math.min(...xs) + Math.max(...xs)) / 2, v = q ? q[2] : w.zone ? w.zone * h2 : Math.max(-h2, Math.min(h2, Math.max(...vs))), faced = shaped(w.groove) && w.open ? dot(w.open, main.frame.x) : 0;
    return { tip: [X(x), Y(v)], right: Math.abs(faced) > 0.7 ? faced > 0 : x < L / 2, view: 'stack:F', top: hi, low: lo };
  };
  const noClear = placeTyp(KIT, own.S, TY, tipOf, { ...typRoom(), to: ([x, , v]) => ({ tip: [X(x), Y(v)] }), force: true }); if (noClear.length) return withAway(noClear, () => stackedSheet(built, marks, row));
  return TY.groups.some((g) => g.away) ? [own, ...typSheet({ ...FORM_KIT, weldId }, { mark: row.mark, TY, words: (w) => weldWords(w, marks) })] : own;
}

/** The joint of a spliced member, where the sheet has room for it, at the largest scale it goes at. False when it has none. */
function spliceDetail(S, G, marks, joints, keep) {
  const p = G.section, mark = marks.partMark.get(G.main.id), boxes = [...sheetBoxes(S).map((b) => ({ x0: b.x0 - 3, x1: b.x1 + 3, y0: b.y0 - 3, y1: b.y1 + 3 })), ...keep], area = { x0: 14, y0: 14, x1: SHEET.w - 14, y1: SHEET.h - 14 };
  const names = [0, 1].map((i) => [...new Set(joints.flatMap((q) => q.at.map((_, k) => q.pieces[k + i])))].slice(0, 2)), ends = names.map((l) => [...(l.length ? [l.join(', ')] : []), mark + ' ' + saidName(G.main)]);
  for (const n of [5, 8, 10, 15, 20]) {
    const q = jointSize(p, n), room = p.depth / n <= 62 && freeRoom(boxes, area, (w, h) => (w >= q.w && h >= q.h ? 1e6 - w * h : 0));
    if (room) { S.inView('joint', () => drawJoint(S, { p, n, x: (room.x0 + room.x1 - q.w) / 2, y: room.y1, gap: SPLICES.gap, names: ends })); return true; }
  }
  return false;
}

/** One view of a stacked sheet: what it shows, its rows above and below, the chains beside each group of plates, the cut marks and the labels. */
function stackedView(S, G, marks, v, rows, { X, Y, n, xa, xb, nodes, cuts, joints, lo, hi, NEAR, GAP, turned, more = '', HT = null, sign = null }) {
  const { main, boxes, holes } = G, p = G.section, L = main.length, h2 = (v.id === 'F' ? p.depth : p.width) / 2, I = p.kind === 'I' || p.kind === 'C', wall = p.kind === 'RHS' || p.kind === 'CHS' ? p.t : 0, own = edgeLines(p, v.id === 'F' ? 'front' : v.id === 'T' ? 'top' : 'bottom'), vw = 'stack:' + v.id, taken = [];
  const edge = [[0, -h2], [L, -h2], [L, h2], [0, h2]].map(([x, w]) => [X(x), Y(w)]), box = (b) => hull(b.pts.map((q) => [X(q[0]), Y(v.w(q))])), zs = (b) => { const l = b.pts.map(v.z); return [Math.min(...l), Math.max(...l)]; };
  S.track.frame(vw, X, Y, [X(xa), Y(lo), X(xb), Y(hi)]);
  S.toView(vw);   // back to none at the end
  S.view(vw, X, Y, [X(xa), Y(lo), X(xb), Y(hi)], asmLook(G, [1, 0, 0], [0, v.w([0, 1, 0]), v.w([0, 0, 1])]));
  // what is behind the web, or under the flange, is dashed where the member covers it, and so is a plate behind another
  const skin = v.id === 'F' ? (p.kind === 'C' || p.kind === 'LC' ? p.width / 2 - p.tw : I || own.length ? -p.tw / 2 : wall ? p.width / 2 - wall : -Infinity) : p.kind === 'T' && v.id === 'B' ? -Infinity : I || own.length ? p.depth / 2 - p.tf : wall ? p.depth / 2 - wall : -Infinity, segs = [];
  const draw = (pts, style, closed) => { S.P(pts, { ...style, closed }); pts.forEach((q, i) => { if (closed || i + 1 < pts.length) segs.push([q, pts[(i + 1) % pts.length]]); }); };
  draw(edge, STYLE.thick, true); S.region('part:' + main.id, edge);
  if (p.kind === 'C' && v.id !== 'F') { const w = Y(v.w([0, -p.width / 2 + p.tw, 0])); S.P([[X(0), w], [X(L), w]], STYLE.hidden); }   // a channel's web is at one edge: its other face is the flange's own line
  else if (I || wall) for (const sg of [-1, 1]) { const w = v.id === 'F' ? sg * (h2 - (p.tf || wall)) : I ? sg * p.tw / 2 : sg * (h2 - wall); S.P([[X(0), Y(w)], [X(L), Y(w)]], v.id === 'F' && I ? STYLE.outline : STYLE.hidden); }
  for (const l of own) { const w = Y(v.w(v.id === 'F' ? [0, 0, l.at] : [0, l.at, 0])); S.P([[X(0), w], [X(L), w]], l.hidden ? STYLE.hidden : STYLE.outline); }
  const flats = boxes.map((b) => ({ b, q: box(b), z: zs(b) }));
  for (const f of flats) {
    const occ = [...(f.z[1] <= skin + 0.5 ? [edge] : []), ...flats.filter((o) => o !== f && o.z[0] >= f.z[1] - 0.5 && Math.abs(o.b.n[v.zk]) > 0.7).map((o) => o.q)];
    for (const q of f.b.legs ? outlinesOf(f.b, 0, v.wk, X, (w) => Y(v.ws * w)) : [f.q]) drawHidden(S, q, STYLE.outline, true, occ, STYLE.hidden); S.region('part:' + f.b.part.id, f.q); f.q.forEach((q, i) => segs.push([q, f.q[(i + 1) % f.q.length]]));
  }
  for (const x of new Set(joints.flatMap((q) => q.at))) draw([[X(x), Y(-h2) - 1.5], [X(x), Y(h2) + 1.5]], { w: 0.5 });   // a shop splice
  S.P([[X(xa) - 3, Y(0)], [X(xb) + 3, Y(0)]], STYLE.center);
  drawHoles(S, holes.filter((h) => h.part !== main || Math.abs(h.a[v.zk]) < 0.01 || v.id === 'F' || h.c[2] * v.zs > 0).map((h) => ({ ...h, c: [h.c[0], v.w(h.c), v.z(h.c)], a: [h.a[0], v.w(h.a), v.z(h.a)], ...(h.run ? { along: [h.along[0], v.w(h.along), v.z(h.along)] } : {}) })), 0, 1, 2, X, Y, 1 / n);
  for (const h of holes) if (Math.abs(h.a[v.zk]) > 0.99) { const r = h.d / 2 / n + 0.5, c = [X(h.c[0]), Y(v.w(h.c))]; S.taken.push({ x0: c[0] - r, x1: c[0] + r, y0: c[1] - r, y1: c[1] + r }); }
  if (v.id === 'F') drawZones(S, main, { X, Y, h2 });
  // the rows, from the nearest out; an extension line starts at the steel it measures
  const from = (d) => (x) => { let w = d > 0 ? h2 : -h2; for (const { b } of flats) { const l = b.pts.map((q) => q[0]); if (x > Math.min(...l) - 1 && x < Math.max(...l) + 1) for (const q of b.pts) w = d > 0 ? Math.max(w, v.w(q)) : Math.min(w, v.w(q)); } return Y(w); };
  let y = Y(hi) + NEAR;
  for (const [i, vals] of [...rows.above, ...rows.totals].entries()) { y += (i ? GAP : 0) + rowBoth(S.row('h', vw), { vals, at: X, line: y + (i ? GAP : 0), dir: 1, from: from(1), taken }); }
  y = Y(lo) - NEAR;
  for (const [i, vals] of rows.below.entries()) { y -= (i ? GAP : 0) + rowBoth(S.row('h', vw), { vals, at: X, line: y - (i ? GAP : 0), dir: -1, from: from(-1), taken }); }
  for (const [d, l] of [[1, [...rows.above, ...rows.totals]], [-1, rows.below]]) for (const x of new Set(l.flat())) segs.push([[X(x), from(d)(x)], [X(x), d > 0 ? Y(hi) + NEAR : Y(lo) - NEAR]]);   // the labels keep off the extension lines too
  const name = t('sheet.stack.' + v.id) + more, tx = (X(xa) + X(xb)) / 2, tw = textWidth(name, 3.5);
  if (turned) topMark(S, turned, { x0: X(xa) + 26, x1: X(xa) + 26, y: y - 6.4 });
  S.T(name, tx, y - 6, 3.5, { align: 'center' }); S.P([[tx - tw / 2, y - 7], [tx + tw / 2, y - 7]], STYLE.thin); S.T(ratio(n), tx, y - 10.5, 2.6, { align: 'center' });
  // across the member: its own width at the left end, then beside each group of plates
  if (HT) {   // the view of the web, heights from one flange, after the sign of the marked end, which stands where they go: a row at each group of holes, the depth of the shape once
    sign(); const q = putHeights(S, KIT, HT, { X, Y, n, xa, xb, id: vw, edge: [0, L], area: { x0: 11, x1: X(xb) + 30 }, taken }); S.heightsLost = [...(S.heightsLost || []), ...q.lost]; if (dimStyle().overall) oneDepth(S, Y, h2, [lo, hi], Math.max(q.x1, cuts.some((c) => c.nodes.some((nd) => nd.x1 > L - 700)) ? X(xb) + 9 : 0), X(xb), vw);
  } else colChain(S.row('v', vw), { vals: [-h2, h2], at: Y, line: X(xa) - 7, from: X(xa) - 1, taken, half: h2 });
  if (!HT) nodes.forEach((nd, i) => {
    const first = i === 0 && nd.x0 < L / 2, last = i === nodes.length - 1 && nd.x1 > L - 700, own = holes.filter((h) => h.part === main && h.c[0] > nd.x0 - 70 && h.c[0] < nd.x1 + 70).map((h) => h.c[0]), a = Math.min(nd.x0, ...own), z = Math.max(nd.x1, ...own);
    viewColumns(G, v, nd).forEach((vals, k) => { const line = last ? X(xb) + 7 + k * 7.5 : first ? X(z) + 7 + k * 7.5 : X(a) - 6 - k * 7.5; colChain(S.row('v', vw), { vals, at: Y, line, from: last ? X(xb) + 1 : first ? X(z) + 1 : X(a) - 1, taken, half: h2, cross: last ? [] : [Y(-h2), Y(0), Y(h2)] }); });
  });
  if (v.id === 'F') for (const c of cuts) for (const nd of c.nodes) {   // cut just past the group's parts, the arrows to the start
    const x = nd.x1 > L - 700 ? X(xb) + 12 : X(nd.x1) + 6;
    for (const [y0, sg] of [[Y(hi) + 2, 1], [Y(lo) - 2, -1]]) {
      S.P([[x, y0], [x, y0 + sg * 7], [x - 5, y0 + sg * 7]], STYLE.outline);
      S.P([[x - 8, y0 + sg * 7], [x - 5, y0 + sg * 7 + 1.2], [x - 5, y0 + sg * 7 - 1.2]], { w: 0.25, closed: true });
      S.T(c.letter, x - 2.6, y0 + sg * 7 + (sg > 0 ? -3 : 0.9), 2.8);
      taken.push({ x0: x - 8.5, x1: x + 0.8, y0: Math.min(y0, y0 + sg * 8.4), y1: Math.max(y0, y0 + sg * 8.4) });
    }
  }
  // labels in the band between the steel and the nearest row, off the figures and each other, no two leaders across
  const bandUp = [Y(h2) + 1.2, Y(hi) + NEAR - 5.5], bandLow = [Y(lo) - NEAR + 3.5, Y(-h2) - 1.2];
  const at = (b, up) => { const q = box(b), l = b.pts.map(v.w), cx = q.reduce((a, r) => a + r[0], 0) / q.length, a = Math.min(...l), z = Math.max(...l); if (Math.abs(b.n[v.zk]) > 0.7) { const hs = holes.filter((h) => h.part === b.part).map((h) => [X(h.c[0]), Y(v.w(h.c))]), w = up >= 0 ? [0.86, 0.7, 0.5] : [0.14, 0.3, 0.5]; for (const f of w) for (const g of [0.5, 0.35, 0.65, 0.2, 0.8]) { const x0 = Math.min(...q.map((r) => r[0])), x1 = Math.max(...q.map((r) => r[0])), c = [x0 + (x1 - x0) * g, Y(a + (z - a) * f)]; if (inPoly(c, q) && !hs.some((h) => Math.hypot(h[0] - c[0], h[1] - c[1]) < 2.2)) return c; } } const w = v.id === 'F' ? a + (z - a) * 0.8 : up >= 0 ? z - Math.min(60, (z - a) * 0.25) : a + Math.min(60, (z - a) * 0.25), l2 = q.map((r, i) => [r, q[(i + 1) % q.length]]).filter(([r, o]) => (r[1] - Y(w)) * (o[1] - Y(w)) < 0).map(([r, o]) => r[0] + (o[0] - r[0]) * (Y(w) - r[1]) / (o[1] - r[1])); return [l2.length ? l2.reduce((m, r) => m + r, 0) / l2.length : cx, Y(w)]; };
  const todo = labelsOf(G, v, nodes).map((l) => ({ kind: 'mark', id: l.parts[0].part.id, text: l.text, tips: l.parts.map((b) => at(b, l.up)), bands: l.up > 0 ? [bandUp] : l.up < 0 ? [bandLow] : v.id === 'F' ? [bandUp, bandLow] : [bandUp, bandLow], dash: l.hidden ? [1.8, 1] : null }));
  for (const nd of nodes) { const by = new Map(); for (const h of holes) if (h.part === main && Math.abs(h.a[v.zk]) > 0.99 && (v.id === 'F' || h.c[2] * v.zs > 0) && h.c[0] > nd.x0 - 70 && h.c[0] < nd.x1 + 70) (by.get(h.size) || by.set(h.size, []).get(h.size)).push(h); for (const [d, l] of by) { const h = l.reduce((a, q) => (q.c[0] < a.c[0] - 1 || (Math.abs(q.c[0] - a.c[0]) <= 1 && v.w(q.c) < v.w(a.c)) ? q : a)); todo.push({ kind: 'hole', id: main.id + ':' + d + '@' + Math.round(h.c[0]), text: l.length + '- ' + t('sheet.stack.hole', { d }), tips: [[X(h.c[0]), Y(v.w(h.c))]], bands: [bandLow, bandUp], slant: true }); } }
  // the member, or each of its pieces when all are spliced alike, at the middle of the longest stretch of it clear of plates
  const mark = marks.partMark.get(main.id), all = joints.length === 1 && joints[0].count >= joints[0].total ? joints[0] : null;
  (all ? [0, ...all.at] : [0]).forEach((a, i) => {
    const b = all?.at[i] ?? L, busy = nodes.map((q) => [q.x0 - 90, q.x1 + 90]).filter((q) => q[1] > a && q[0] < b); let best = [a, a], u = a;
    for (const [x0, x1] of [...busy, [b, b]]) { if (x0 - u > best[1] - best[0]) best = [u, x0]; u = Math.max(u, x1); }
    if (best[1] <= best[0]) best = [a, b];
    todo.push({ kind: 'mark', id: main.id, text: all ? all.pieces[i] + ' (' + mark + ')' : mark, tips: [[X((best[0] + best[1]) / 2), Y(h2 * 0.45)]], bands: [bandUp] });
  });
  for (const q of joints) for (const x of q.at) todo.push({ kind: 'joint', id: main.id + '@' + Math.round(x), text: t(q.count < q.total ? 'sheet.splice.only' : 'sheet.splice.label', { n: q.count, total: q.total, mark }), tips: [[X(x), Y(-h2 * 0.7)]], bands: [bandLow, bandUp], slant: true });
  const clash = (q, r) => { const c = segX(q[0], q[1], r[0], r[1]); return c !== null && c >= 0 && c <= 1; };   // segX takes its first line as endless
  const place = (order) => {   // each label at its best place after the ones before it
  const guides = [], boxes = [...taken], out = [];
  let total = 0;
  for (const l of order) {
    const tw2 = textWidth(l.text, 2.4), cx = l.tips.reduce((a, q) => a + q[0], 0) / l.tips.length; let best = null;
    const near = boxes.filter((b) => b.x0 < cx + 60 + tw2 && b.x1 > cx - 60 - tw2).concat(S.taken.filter((b) => b.y0 < Y(hi) + NEAR && b.y1 > Y(lo) - NEAR && b.x0 < cx + 60 && b.x1 > cx - 60)), lines = segs.filter(([a, b]) => Math.min(a[0], b[0]) < cx + 60 && Math.max(a[0], b[0]) > cx - 60);
    for (const [y0, y1] of l.bands) for (let yy = y0; yy <= y1; yy += 2.2) for (let dx = 0; dx <= 46; dx = dx > 0 ? dx + 2 : 2) for (const s1 of dx ? [1, -1] : [1]) for (const sd of [1, -1]) {
      const kx = cx + dx * s1, ky = yy + 0.9, x0 = sd > 0 ? kx + 3 : kx - 3 - tw2, tb = { x0: x0 - 0.4, x1: x0 + tw2 + 0.4, y0: yy - 0.4, y1: yy + 2.3 };
      let cost = dx * 0.12 + Math.min(...l.tips.map((q) => Math.hypot(q[0] - kx, q[1] - ky))) * 0.1;
      if (l.slant && dx < 5) cost += 50;   // not along the extension line of its own hole
      if (best && cost >= best.cost) continue;
      for (const b of near) if (overlap(b, tb)) cost += 2000;
      if (tb.x0 < 12 || tb.x1 > X(xb) + 34) cost += 2000;
      const arms = [...l.tips.map((q) => [[kx, ky], q]), [[kx, ky], [kx + sd * 2.6, ky]]];
      for (const g of guides) { if (crossesBox(g[0], g[1], tb)) cost += 400; for (const a of arms) if (clash(a, g)) cost += 900; }
      for (const [a, b] of arms.slice(0, -1)) { const e = [b[0] + (a[0] - b[0]) * 0.12, b[1] + (a[1] - b[1]) * 0.12]; if (crossesBox([kx + (e[0] - kx) * 0.05, ky + (e[1] - ky) * 0.05], e, tb)) cost += 400; for (const q of near) if (crossesBox(a, e, q)) cost += q.figure ? 600 : 60; }
      for (const g of lines) if (crossesBox(g[0], g[1], tb)) cost += 90;
      if (!best || cost < best.cost) best = { cost, kx, ky, x0, yy, sd, tb };
      if (cost < 0.8) break;
    }
    const { kx, ky, sd, tb } = best;
    total += best.cost; out.push({ l, ...best }); boxes.push(tb); guides.push([[kx + sd * 2.6, ky], [kx, ky]], ...l.tips.map((q) => [[kx, ky], q]));
  }
  return { total, out };
  };
  // the ones with most arrows first; when that leaves a leader over another, other orders are tried and the best one kept
  const first = [...todo].sort((a, b) => b.tips.length - a.tips.length), byX = (l) => Math.min(...l.tips.map((q) => q[0])), byY = (l) => Math.abs(l.tips[0][1] - Y(0));
  let done = place(first);
  for (const cmp of [(a, b) => a.tips.length - b.tips.length, (a, b) => byX(a) - byX(b), (a, b) => byX(b) - byX(a), (a, b) => byY(b) - byY(a)]) { if (done.total < 900) break; const q = place([...todo].sort(cmp)); if (q.total < done.total) done = q; }
  for (const { l, kx, ky, x0, yy, sd, tb } of done.out) {
    const st = { w: 0.18, dash: l.dash };
    S.mark(l.kind, l.id, l.tips[0], () => {
    S.label(l.text, x0, yy, 2.4); S.P([[kx + sd * 2.6, ky], [kx, ky]], st); taken.push(tb);
    for (const q of l.tips) { S.P([[kx, ky], q], st); const g = Math.atan2(ky - q[1], kx - q[0]), c = Math.cos(g), e = Math.sin(g); S.P([q, [q[0] + 2 * c - 0.4 * e, q[1] + 2 * e + 0.4 * c], [q[0] + 2 * c + 0.4 * e, q[1] + 2 * e - 0.4 * c]], { w: 0.1, closed: true, fill: true }); }
    });
  }
  S.toView(null);
}

/**
 * The part list of an assembly at `at` (its left edge, or a function of its width), going down from `top`: { y, left, right, w }. With gross and
 * net weights side by side it can be wider than `room`: then its columns stand closer, its text goes down to 1.8 mm, and last the weights of
 * one piece go (the totals and the quantity still say them).
 */
/** cut: [from, to] of its rows, for a list that goes on elsewhere: the total is with the last. all: how many there are. */
function partList(S, G, marks, row, at, top, room = Infinity, cut = null) {
  const { main } = G, asmMark = row.mark;
  const groups = new Map();
  for (const q of [main, ...G.subs]) { if (q.within) continue;
    const m = marks.partMark.get(q.id);
    if (!groups.has(m)) groups.set(m, { mark: m, n: 0, part: q });
    groups.get(m).n++;
  }
  const w = weightCols(), rowsT = [['part', 'qty', 'profile', 'length', 'material', ...(w.gross ? ['kg-each', 'kg'] : []), ...(w.net ? ['net-each', 'net'] : []), 'paint'].map((k) => headText(t('sheet.parts.col.' + k)))];
  let total = 0, net = 0, paint = 0;   // paint: gross surface, as in the phase report (m²)
  const weights = (each, all, eachNet, allNet, dec = 1) => [...(w.gross ? [each, all] : []), ...(w.net ? [eachNet, allNet] : [])].map((v, i) => (v === null ? '' : weightText(v, i % 2 ? 1 : dec)));
  for (const g of groups.values()) { const m2 = g.n * paintArea(g.part), n = w.net ? netWeight(g.part) : 0; total += g.n * g.part.weight; net += g.n * n; paint += m2; rowsT.push([g.mark, String(g.n), plateText(g.part.profileName), g.part.kg !== undefined ? '' : lenText(g.part.curve ? g.part.curve.dev : g.part.length), marks.byRule?.asRow(g.part).material ?? g.part.material, ...weights(g.part.weight, g.n * g.part.weight, n, g.n * n), areaText(m2)]); rowsT.push(...spliceRows(g).map((r) => [...r, ...weights(null, null, null, null), ''])); }
  if (G.studs) { const q = G.studs, k = q.at.length * q.weight; total += k; net += k; rowsT.push([t('sheet.studs.item'), String(q.at.length), 'Ø' + sizeText(q.spec.d), lenText(q.spec.length), '', ...weights(q.weight, k, q.weight, k, 2), '']); }   // studs have no holes: the same gross and net
  rowsT.push([t('sheet.asm.title', { mark: asmMark }), '', '', '', '', ...weights(null, total, null, net), areaText(paint)]);
  // columns as wide as their contents (2.2 mm text), 3 mm apart; numbers right-aligned
  const right = new Set([1, 3, ...[...rowsT[0].keys()].slice(5)]);
  let widths, width, size = 2.2, gap = 3;
  const measure = () => { widths = rowsT[0].map((_, ci) => Math.max(...rowsT.map((r, ri) => textWidth(r[ci] || '', size, ri === 0 || ri === rowsT.length - 1)))); widths[0] = Math.max(widths[0], 8); width = widths.reduce((a, w) => a + w + gap, -gap); };
  measure();
  if (w.gross && w.net) {
    for (; width > room && size > 1.8; measure()) { gap = 2; size = Math.max(1.8, size - 0.1); }
    if (width > room) { for (const r of rowsT) { r.splice(7, 1); r.splice(5, 1); } measure(); }
  }
  const left = typeof at === 'function' ? at(width) : at, colX = [];
  let cxx = left;
  widths.forEach((wd, ci) => { colX.push(right.has(ci) ? cxx + wd : cxx); cxx += wd + gap; });
  const listRight = cxx - gap;
  let y = top;
  const from = S.items.length;
  S.T(t('sheet.parts.title', { count: countText(row) }), left, y + 2, 2.6, { bold: true });
  y -= 3;
  const all = rowsT.length - 2, ends = !cut || cut[1] >= all, shown = cut ? [rowsT[0], ...rowsT.slice(1, -1).slice(...cut), ...(ends ? [rowsT[rowsT.length - 1]] : [])] : rowsT, lastRow = ends ? shown.length - 1 : -1;
  shown.forEach((r, ri) => {
    y -= 4.6;
    r.forEach((c, ci) => {
      const xx = colX[ci];
      S.T(c, xx, y, size, { bold: ri === 0 || ri === lastRow, align: right.has(ci) ? 'right' : 'left' });
    });
    if (ri === 0 || (ends && ri === lastRow - 1)) S.P([[left - 2, y - 1.3], [listRight, y - 1.3]], STYLE.thin);
  });
  S.says('list', shown.slice(1), from);
  return { y, left, right: listRight, w: width, all };
}

/** A pipe seen along itself, as a ring of points: its corners are those of the box round it. Only of a form's pieces: sheets already issued of others keep the box. */
function roundEnd(b, pts) {
  const { D, kind } = b.part.profile; if (kind !== 'CHS') return null; const [y, z] = [1, 2].map((i) => pts.map((q) => q[i])), c = [y, z].map((l) => (Math.min(...l) + Math.max(...l)) / 2);
  return pts.every((q) => Math.abs(Math.hypot(q[1] - c[0], q[2] - c[1]) - D / Math.SQRT2) < 0.5) ? Array.from({ length: 24 }, (_, i) => [c[0] + D / 2 * Math.cos(i * Math.PI / 12), c[1] + D / 2 * Math.sin(i * Math.PI / 12)]) : null;
}
/** The rolled main part of an assembly with all that is welded to it (roll-view.js), and the sheet of its own it would have; null for one that is not rolled. */
function rolledAsm(G, built, marks) {
  if (!G.asBuilt.curve || G.asBuilt.rolled) return null;
  const all = new Set([G.main.id, ...G.placed.map((p) => p.id)]), note = sheetNow().rollNote;
  const R = rolledOf({ part: G.asBuilt, subs: G.placed.map((part) => ({ part, mark: marks.partMark.get(part.id) || '' })), welds: said('typ') ? [] : built.welds.filter((w) => w.between.every((id) => all.has(id))).map((w) => ({ w })), offsets: dimStyle().offsets || 0, notes: note ? [note] : [] }, KIT);
  return R && { R, page: pageOf(R, SHEET, SHEET.strip ? null : { w: TB.w + 122, h: Math.max(54, TB.h + 12) }) };
}
function rolledSheet({ R, page }, asmMark, i) {
  const S = sheetBuilder(), title = t('roll.sheet.asm', { mark: asmMark }); frameOfSheet(S);
  S.T(title, 22, SHEET.h - 18, 4.2, { bold: true }); S.T(saidName(R.part) + '   ' + t('roll.dev', { l: lenText(R.D.dev) }), 22, SHEET.h - 24, 2.6);
  drawRolled(S, R, page.box, page.plan);
  return { id: 'assembly:' + asmMark + ROLLED, kind: 'assembly', number: onPage('A-' + asmMark), template: { rolled: true }, title, scale: ratio(page.plan.n), S, sortKey: i };
}
export function assemblySheet(built, marks, row, i, atLeast = 0, apart = false, off = null) {   // atLeast: a scale 1:n known to be too large; apart: a rolled one's view as rolled has no room on this sheet; off: nor the true views of these leaning plates
  saidOver();
  const G = assemblyGeometry(built, marks, row.ids[0]), roll = rolledAsm(G, built, marks), away = roll && (apart || !roll.page.plan);
  const { main, boxes, holes, ext, face } = G;
  const p = G.section, L = main.length;
  // FX.852: a face-on main plate's own corners (x, height), and the heights it has at its two ends
  const faceLoops = face ? worldLoops(main, 0, 3).map((l) => l.map((w) => { const q = toLocal(main.frame, w, main.voff); return [q.x, q.u]; })) : null;
  const corners = face ? (main.outline ? [main.outline.pts, ...(main.outline.inner || [])].flat() : [[0, -p.depth / 2], [L, p.depth / 2]]) : [];
  const endSpan = (end) => { const at = corners.filter((q) => (end === 'start' ? q[0] < 0.5 : q[0] > L - 0.5)).map((q) => q[1]); return at.length > 1 ? [Math.min(...at), Math.max(...at)] : [-p.depth / 2, p.depth / 2]; };
  const S = sheetBuilder();
  frameOfSheet(S);
  const [ex, eu, ev] = ext;
  // the layout from the sheet (A3: length room 262, depth 48, width 32, front view at 192, top view at 168, end views at
  // x 362 in rooms 62 × 56, part list and notes from y 104 down): rooms grow with k, dimension gaps stay;
  // on a long low sheet (a custom size) the length keeps to what the height has room for
  const k = SHEET.k, W = SHEET.w, Hs = SHEET.h;
  const roomX = Math.min(W, 1.6 * Hs) - 28 - 62 * k - 68, roomV = 48 * k, roomU = 32 * k;
  // scales: length, then depth / width across where they would be too thin to read
  const nx = sheetScale('views', Math.max(atLeast, pickScale(ex[1] - ex[0], roomX)));
  let nv = nx, nu = nx;
  if ((ev[1] - ev[0]) / nx < 20) nv = pickScale(ev[1] - ev[0], roomV);
  if ((eu[1] - eu[0]) / nx < 15) nu = pickScale(eu[1] - eu[0], roomU);
  nv = sheetScale('depth', nv, (n) => (ev[1] - ev[0]) / n <= roomV); nu = sheetScale('width', nu, (n) => (eu[1] - eu[0]) / n <= roomU);
  const X0 = 28, X = (x) => X0 + (x - ex[0]) / nx;
  // front view: x across, v up; on sheets bigger than A3 it hangs from the top (under the assembly's heading)
  const yb = k > 1 ? Hs - 50 - (ev[1] - ev[0]) / nv : Hs - 105 * k, Yf = (v) => yb + (v - ev[0]) / nv;
  // dimensions along the length: the plates' edges and the holes in one row while every figure has room, else a row each
  const few = (list) => (list.length <= 12 ? list : []);   // a many-cornered outline is dimensioned on its own part drawing
  const DS = dimStyle(), noHoles = ASM_DIMS === 'plates' || !DS.holes;   // the set's dimension style (dim-style.js)
  const tol = face ? 2 : 0.5, drilled = noHoles ? [] : holes, LOCATE = ASM_DIMS === 'locate', placed = (hs, ax) => (LOCATE ? oneHole(hs, main, boxes, ax) : hs), across = placed(drilled.filter((h) => Math.abs(h.a[0]) < 0.5), 0);
  const span = (b) => { const v = b.pts.map((q) => q[0]); return [Math.min(...v), Math.max(...v)]; };
  const edge = ([a, b]) => (b - a < 30 && a > 0.5 && b < L - 0.5 ? [a] : [a, b]);   // a thin plate between the ends: its near face only
  const leans = LOCATE && DS.edges ? new Map(boxes.map((b) => [b, leanStations(b, p)]).filter(([, l]) => l)) : new Map();   // where a leaning plate meets the member, and its farthest point
  const near = (b) => (leans.has(b) ? [...edge(leans.get(b).contact), leans.get(b).far] : edge(span(b)));
  const edges = DS.edges ? boxes.filter((b) => !b.part.within) : [], outline = DS.edges ? few(corners.map((q) => q[0])) : [];
  const all = uniq([ex[0], ex[1], ...edges.flatMap((b) => (LOCATE ? near(b) : ASM_DIMS === 'plates' ? edge(span(b)) : span(b))), ...across.map((h) => h.c[0]), ...outline], tol);
  const tight = spacings(all).slice(1, -1).some((s) => (s.b - s.a) / nx < textWidth(s.label, DS.h) + 1);
  const rowsX = !tight ? [{ vals: all }] : [
    { name: 'plates', vals: uniq([ex[0], ex[1], ...edges.flatMap(near), ...outline], tol) },
    { name: 'holes', vals: uniq([ex[0], ex[1], ...across.filter((h) => LOCATE || h.part === main).map((h) => h.c[0])], tol) },
  ].filter((r) => r.vals.length > 2);
  // shop studs: a row of their own; more than this many are given by their equal spaces only
  const ST = G.studs, studX = ST ? uniq(ST.at.map((a) => a.x), tol) : [], many = studX.length > 24;
  if (ST && DS.edges) rowsX.push({ name: 'studs', ord: many ? 'never' : 'need', vals: uniq([ex[0], ex[1], ...(many && DS.style === 'running' ? [studX[0], studX[studX.length - 1]] : studX)], tol) });
  // the connections a row of stations measures (dim-adjust.js using): the plates whose faces and the holes whose centres are on it
  const connsAt = (vals, ax, hs = drilled, bs = edges, mir = 1) => {
    const out = [];   // [station, connection]
    for (const b of bs) if (b.part.conn) for (const q of b.pts) for (const s of vals) if (Math.abs(s - mir * q[ax]) <= tol) out.push([s, b.part.conn]);
    for (const h of hs) if (h.conn) for (const s of vals) if (Math.abs(s - mir * h.c[ax]) <= tol) out.push([s, h.conn]);
    const seen = new Set();
    return out.filter((p) => { const k = Math.round(p[0] * 10) + '|' + p[1]; if (seen.has(k)) return false; seen.add(k); return true; });
  };
  const yt = yb - (rowsX.some((r) => r.vals.length > 2) ? far(14 + 16 * rowsX.length) : far(24)) - (SECTIONS && !face && boxes.length ? 7 : 0), Yt = (u) => yt - (eu[1] - u) / nu;                 // top view: x across, u up (its top at yt)
  // a short deep piece (a plate alone) at the scale of its length can be higher than its room: the part list starts lower, and where that leaves too little the scale is smaller
  const usual = Math.min(104, yt - roomU - 8), band = Math.min(usual, Yt(eu[0]) - 8);   // part list and notes start here, going down
  const least = Math.min(usual, Math.max(72, 17 + 4.6 * (new Set([main, ...G.subs].map((q) => marks.partMark.get(q.id))).size + 2 + (ST ? 1 : 0)))), next = SCALES.find((n) => n > nx);
  if (next && (band < least || ((ev[1] - ev[0]) / nv > roomV && Yf(ev[1]) > Hs - 34))) return assemblySheet(built, marks, row, i, next, apart, off);
  S.track.frame('front', (x) => X(x), (v) => Yf(v), [X(ex[0]), Yf(ev[0]), X(ex[1]), Yf(ev[1])]);   // for dimensions added on the sheet (dim-adjust.js)
  S.track.frame('top', (x) => X(x), (u) => Yt(u), [X(ex[0]), Yt(eu[0]), X(ex[1]), Yt(eu[1])]);
  S.view('front', X, Yf, [X(ex[0]), Yf(ev[0]), X(ex[1]), Yf(ev[1])], asmLook(G, [1, 0, 0], [0, 0, 1]));
  S.view('top', X, Yt, [X(ex[0]), Yt(eu[0]), X(ex[1]), Yt(eu[1])], asmLook(G, [1, 0, 0], [0, 1, 0]));
  const mainMark = row.main, asmMark = row.mark;

  S.toView('front');
  // ---- front view (looking at the web): main outline with copes, flange lines, plates, holes ----
  const cope = (end, side) => main.cuts.find((c) => c.kind === 'cope' && c.end === end && c.side === side);
  const h2 = p.depth / 2;
  const side = elevationOutline(main, p.depth), xs0 = side.x0, xs1 = side.x1;   // an angled end where its face crosses the web's plane (end-cut.js)
  const out = tessellate(side.loop);
  const carve = carveLook(main, 'front'), carveUp = carveLook(main, 'top'), carveDown = carve && BELOW ? carveLook(main, 'bottom') : null;   // cuts of any shape: its edges from the steel that is left
  if (face) for (const loop of faceLoops) S.P(loop.map(([x, v]) => [X(x), Yf(v)]), { ...STYLE.thick, closed: true });
  else if (carve) for (const q of carve) S.P(q.pts.map(([x, v]) => [X(x), Yf(v)]), q.hidden ? STYLE.hidden : STYLE.outline);
  else S.P(out.map(([x, v]) => [X(x), Yf(v)]), { ...STYLE.thick, closed: true });
  S.region('part:' + main.id, out.map(([x, v]) => [X(x), Yf(v)]));
  const inner = p.kind === 'I' || p.kind === 'C' ? p.tf : p.kind === 'RHS' || p.kind === 'CHS' ? p.t : 0;
  if (inner && !carve) for (const side of ['top', 'bottom']) {
    const v = side === 'top' ? h2 - inner : -h2 + inner;
    const a = cope('start', side), b = cope('end', side);
    const x0 = pastCope(a, L, xs0(v), inner + 1e-9), x1 = pastCope(b, L, xs1(v), inner + 1e-9);
    if (x1 > x0) S.P([[X(x0), Yf(v)], [X(x1), Yf(v)]], p.kind === 'I' || p.kind === 'C' ? STYLE.outline : STYLE.hidden);
  }
  if (!carve) for (const l of edgeLines(p, 'front')) {
    const x0 = pastCope(cope('start', l.side), L, xs0(l.at), p.tf + 1e-9), x1 = pastCope(cope('end', l.side), L, xs1(l.at), p.tf + 1e-9);
    if (x1 > x0) S.P([[X(x0), Yf(l.at)], [X(x1), Yf(l.at)]], l.hidden ? STYLE.hidden : STYLE.outline);
  }
  if (!carve && slotsOf(main).length) for (const q of slotLines(main, 'front')) S.P(q.pts.map(([x, v]) => [X(x), Yf(v)]), q.hidden ? STYLE.hidden : STYLE.outline);
  S.P([[X(ex[0]) - 3, Yf(0)], [X(ex[1]) + 3, Yf(0)]], STYLE.center);
  if (ST) {   // the studs on the flange, a head and a shank each; too thin at this scale for two lines: one
    for (const x of studX) studSide(S, ST.spec, (d) => X(x + d), (h) => Yf(ST.side * (h2 + h)), nx);
    S.taken.push({ x0: X(studX[0]) - 1, x1: X(studX[studX.length - 1]) + 1, y0: Math.min(Yf(ST.side * h2), Yf(ST.side * (h2 + ST.spec.length))), y1: Math.max(Yf(ST.side * h2), Yf(ST.side * (h2 + ST.spec.length))) });
  }
  const projBox = (b, i1, i2, Fi, Fj) => hull(b.pts.map((q) => [Fi(q[i1]), Fj(q[i2])]));
  // hidden lines (0.4 D12): the front view looks from −u, the top view from +v; a plate wholly behind the main part's
  // web (front) or top flange (top) is drawn dashed where the main part covers it
  const k0 = p.kind;
  const webFar = k0 === 'I' || k0 === 'T' || k0 === 'Z' ? p.tw / 2 : k0 === 'C' || k0 === 'LC' ? -p.width / 2 + p.tw : k0 === 'RHS' || k0 === 'CHS' ? -p.width / 2 + p.t : k0 === 'L' ? -p.width / 2 + p.t : null;
  const flangeUnder = main.embed ? -p.depth / 2 : ['I', 'C', 'T', 'LC', 'Z'].includes(k0) ? p.depth / 2 - p.tf : k0 === 'RHS' || k0 === 'CHS' ? p.depth / 2 - p.t : null;
  const frontOcc = webFar === null ? [] : [out.map(([x, v]) => [X(x), Yf(v)])];
  const behindWeb = (b) => webFar !== null && Math.min(...b.pts.map((q) => q[1])) >= webFar - 0.01;
  const places = [];   // where the plates' marks go: { x, y, marks, ids }
  for (const b of boxes) {
    const pts = projBox(b, 0, 2, X, Yf);
    for (const q of outlinesOf(b, 0, 2, X, Yf)) drawHidden(S, q, STYLE.outline, true, behindWeb(b) ? frontOcc : [], STYLE.hidden);
    S.region('part:' + b.part.id, pts);
    const top = Math.max(...pts.map((q) => q[1])), cx = pts.reduce((s, q) => s + q[0], 0) / pts.length;
    if (b.part.within) continue;   // a jaw of a clevis: its body has the mark
    const at = places.find((q) => Math.abs(q.x - cx) < 1 && Math.abs(q.y - top) < 1);   // a plate on each side of the web: one label for the two
    if (!at) places.push({ x: cx, y: top, marks: [b.mark], ids: [b.part.id] }); else { at.ids.push(b.part.id); if (!at.marks.includes(b.mark)) at.marks.push(b.mark); }
  }
  const cuts = SECTIONS && !face && boxes.length ? sectionsOf(boxes, (b) => b.mark, undefined, sectionPrint(G), sheetNow().letters) : [];
  if (cuts.length || ST) S.taken.push({ x0: X(ex[1]) + 6, x1: X(ex[1]) + 30, y0: Yf(ev[0]) - 3, y1: Yf(ev[1]) + 4, held: true });   // the row of heights comes here
  for (const c of cuts) for (const nd of c.nodes) {   // cut just past the group's parts, the arrows to the start
    const x = Math.min(X(ex[1]) + 4, X(nd.x1) + 2), hi = Yf(ev[1]) + 1, lo = Yf(ev[0]) - 1;
    for (const [y, sg] of [[hi, 1], [lo, -1]]) S.as('cut', () => {
      S.P([[x, y], [x, y + sg * 5], [x - 4, y + sg * 5]], STYLE.thick);
      S.P([[x - 6, y + sg * 5], [x - 4, y + sg * 5 + 0.9], [x - 4, y + sg * 5 - 0.9]], { w: 0.18, closed: true, fill: true });
      S.T(c.letter, x + 1, y + sg * 5 - (sg > 0 ? 1 : 1.4), 2.6, { bold: true });
      S.taken.push({ x0: x - 6.5, x1: x + 4, y0: Math.min(y, y + sg * 6.5), y1: Math.max(y, y + sg * 6.5) });
    });
  }
  // a plate inside the member's outline has its mark above the member, not over its lines; a welded one leaves the arrow's side free
  const dense = !cuts.length && !face && isSeismicAssembly(G, built);   // its welds find their places once the dimensions stand
  if (dense) for (let k = places.length - 1; k > 0; k--) if (places.some((q, m) => m < k && Math.abs(q.x - places[k].x) < 1 && places[k].marks.every((s) => q.marks.includes(s)))) places.splice(k, 1);   // the same plate under it: marked once
  const welded = new Set(G.welds.flatMap((w) => w.between)), xMidPaper = (X(ex[0]) + X(ex[1])) / 2;
  const opens = (ids) => { const w = G.welds.find((x) => x.groove && x.open && ids.some((id) => x.between.includes(id))); return w ? dot(w.open, main.frame.x) : 0; };   // a bevel groove's arrow comes from the side it opens to
  const markPlates = () => { for (const q of places.sort((a, b) => a.x - b.x)) S.mark('mark', q.ids[0], [q.x, q.y], () => S.marksAt(q.marks, { x: q.x, top: q.y, y: !face && q.y < Yf(h2) + 0.1 && q.y > Yf(-h2) ? Yf(h2) : q.y, side: !q.ids.some((id) => welded.has(id)) ? 0 : (Math.abs(opens(q.ids)) > 0.7 ? opens(q.ids) > 0 : q.x <= xMidPaper) ? -1 : 1 })); };
  if (!dense) markPlates();
  // a face-on main plate carries its mark inside its face (above it sits the flange's)
  if (face) { const a = main.outline ? corners.filter((q) => q[0] < 0.5).map((q) => q[1]) : [-h2, h2]; const at = [X(L * 0.7), Yf((Math.min(...a) + (a.length ? Math.max(...a) : h2)) / 2)]; S.mark('mark', main.id, at, () => S.label(mainMark, ...at, 2.6, { align: 'center', bold: true })); }
  else if (!dense) { const at = { x: X((ex[0] + ex[1]) / 2), top: Yf(ev[1]) + 0.5 }; S.mark('mark', main.id, [at.x, at.top], () => S.marksAt([mainMark], at, 2.6, { bold: true })); }
  drawHoles(S, holes, 0, 2, 1, X, Yf, 1 / nv);
  const turned = turnedFor(built, marks, row, G); if (turned) topMark(S, turned, { x0: X(ex[0]), x1: X(ex[1]), y: Yf(ev[0]) });
  const HT = face ? null : oneOf(built, marks, G, DS.heights ? placed(drilled, 2) : [], nv, DS.edges && DS.heights, new Set(leanPlates(G, true).map((b) => b.part)));   // the heights from one flange, each group of holes with its own row
  endSign(S, built, marks, row, { x0: X(ex[0]), x1: X(ex[1]), y: Yf(0), top: Yf(ev[1]), over: !!HT?.groups.some((g) => X(g.x0) - X(ex[0]) < 14), level: HT && ((right) => clearLevel(HT, { X, Y: Yf, n: nv, xa: ex[0], xb: ex[1], right })) });
  drawZones(S, main, { X, Y: Yf, h2 });
  // weld symbols: at each welded part's joint with the main part (the top corner where they meet), one per part
  const twice = new Set(), TY = typOf(G, marks); if (TY) claimTyp(TY, G, cuts);
  const putOne = () => {
    const past = (end, x) => pastCope(cope(end, HT.bottom ? 'bottom' : 'top'), L, x, inner + 1e-9), v0 = HT.at(0), keepRight = S.taken.filter((b) => b.held);
    const q = putHeights(S, KIT, HT, { X, Y: Yf, n: nv, xa: ex[0], xb: ex[1], id: 'front', edge: [past('start', xs0(v0)), past('end', xs1(v0))], area: { x0: 11, x1: X(ex[1]) + 34 }, free: keepRight });
    HT.lost = q.lost;
    if (DS.overall) oneDepth(S, Yf, h2, ev, q.x1, X(ex[1]), 'front');
  };
  /** Where a weld is pointed at in the front view, and from which side the arrow comes. b: the welded part's box. */
  const tipAt = (w, b) => {
    const xs = b ? b.pts.map((q) => q[0]) : [0], vs = b ? b.pts.map((q) => q[2]) : [0];
    const bx0 = Math.min(...xs), bx1 = Math.max(...xs), bv1 = Math.max(...vs), bv0 = Math.min(...vs);
    let tip;
    if (w.hand || w.spot) { const q = G.handAt(w); tip = [X(q[0]), Yf(q[2])]; }
    else if (face && bx1 - bx0 > L / 2) {                              // a flange along a built-up member: on the flange itself
      const e = main.outline ? [endSpan('start'), endSpan('end')] : [[-h2, h2], [-h2, h2]];
      const f = b.center[2] > 0 ? 0.35 : 0.65, side = b.center[2] > 0 ? 1 : 0;
      tip = [X(L * f), Yf(e[0][side] + (e[1][side] - e[0][side]) * f)];
    } else if (bx0 >= -0.5 && bx1 <= L + 0.5) {                         // beside the main part (a tab on a column face): at the face
      const above = bv0 >= h2 - 0.5;
      tip = [X((bx0 + bx1) / 2), Yf(above ? h2 : bv1 <= -h2 + 0.5 ? -h2 : Math.min(bv1, h2))];
    } else {                                                       // at an end (end plate, base plate): the end's top corner
      const xc = bx1 <= L / 2 ? Math.max(0, bx1) : Math.min(L, bx0);
      tip = [X(xc), Yf(w.zone != null ? w.zone * Math.min(bv1, h2, -bv0) : Math.min(bv1, h2))];   // grooved flanges and a filleted web: one symbol at each
    }
    // a bevel groove: the arrow comes to the face it opens on
    const faced = w.groove && w.open ? dot(w.open, main.frame.x) : 0, right = Math.abs(faced) > 0.7 ? faced > 0 : tip[0] <= xMidPaper;
    if (Math.abs(faced) > 0.7) tip[0] = X(right ? bx1 : bx0);
    return { tip, right };
  };
  const alongHand = (w, tip, right) => {
    if (w.hand && !w.allRound) {   // along the member: the arrow goes to the end the symbol is at, so that what it says is clear of the part
      const e = G.handEnds(w).map((q) => [X(q[0]), Yf(q[2])]).sort((p, q) => (right ? q[0] - p[0] : p[0] - q[0])), l = Math.hypot(e[0][0] - e[1][0], e[0][1] - e[1][1]);
      if (Math.abs(e[0][0] - e[1][0]) > 3) for (const k of [0, 1]) tip[k] = e[0][k] + (e[1][k] - e[0][k]) * Math.min(0.5, 1.5 / l);
    }
  };
  const inCut = (w) => cuts.some((c) => c.boxes.some((q) => w.between.includes(q.part.id)));
  for (const w of dense || TY ? [] : cuts.length ? G.welds.filter((x) => x.hand && !inCut(x)) : [...G.welds.filter((x) => x.open), ...G.welds.filter((x) => !x.open)]) {   // with sections, the symbols are there; a groove's symbol is the larger: it finds its place first
    const b = weldBox(boxes, w, main);
    if (!b) continue;
    if (w.stair || w.plant) {   // a rail's posts, a ladder's rungs: one symbol for those that are alike; the notes count them
      const like = [whereOf(w), w.size, ...w.between.map((id) => marks.partMark.get(id))].join('|');
      if (twice.has(like)) continue;
      twice.add(like);
    }
    const { tip, right } = tipAt(w, b);
    // the same weld at the same spot (a plate on each side of the web) is one symbol; the notes count the places
    if (!w.hand && S.welds.some((q) => Math.hypot(q.x - tip[0], q.y - tip[1]) < 1 && q.size === w.size && q.allAround === !!w.allRound && (!!q.both === !!w.both || !asLater()))) continue;
    // a bottom flange's groove at an end goes under its joint, out past the end, clear of the dimensions under the member
    alongHand(w, tip, right);
    S.mark('weld', weldId(w), tip, () => S.weldSymbol(tip, w.size, { ...weldLook(w), dir: (right ? 1 : -1) * (w.zone < 0 ? -1 : 1), ...(w.zone < 0 ? { below: true } : {}) }));
  }
  edgeSymbols(S, G, X, Yf, xMidPaper);

  // dimensions: stations along x (holes seen in this or the top view, plate edges), overall below
  let low = Yf(ev[0]) - (cuts.length ? 7 : 0);   // under the cut marks
  rowsX.forEach((r, i) => {
    if (r.vals.length < 3) return;
    const line = low - far(i ? 5 : 8), from = i ? line + 1.5 : low - 1;
    S.track.using(connsAt(r.vals, 0, r.name === 'plates' || r.name === 'studs' ? [] : across, r.name === 'holes' || r.name === 'studs' ? [] : edges));
    S.track.begin('front', 'h', from, 'r' + sigOf(r.vals));   // the row's name moves with it
    low = rowH(S.row('h', 'front'), { vals: r.vals, at: X, line, from, ord: r.ord || 'always', lo: X(ex[0]) - 6, hi: X(ex[1]) + 6 });
    if (r.name) S.T(t('sheet.row.' + r.name), X(ex[0]) - 7, line - 5, 1.9, { align: 'right' });
    S.track.end();
    S.track.using(null);
  });
  // the main plate's own length too, when a flange's square end reaches past it
  if (DS.overall && face && Math.round(ex[1] - ex[0]) !== Math.round(L)) { low = Math.min(low - far(3.5), Yf(ev[0]) - far(8)); S.dimH(X(0), X(L), low, Yf(ev[0]) - 1, L, 'front'); }
  const total = S.items.length;
  const spans = spanOf(built, marks, row, G), overall = Math.min(low - far(3.5), Yf(ev[0]) - far(8));
  if (DS.overall) S.dimH(X(ex[0]), X(ex[1]), overall, low - (low < Yf(ev[0]) ? 0.5 : 1), ex[1] - ex[0], 'front');   // extension lines from under the rows, not through them
  if (DS.overall) S.says('length', Math.round((ex[1] - ex[0]) * 10), total);
  if (face && DS.overall) {   // the web's depth at each end, and the overall height
    const a = endSpan('start'), b = endSpan('end');
    S.dimV(Yf(a[0]), Yf(a[1]), X(ex[0]) - 7, X(0) - 1, a[1] - a[0], 'front');
    S.dimV(Yf(b[0]), Yf(b[1]), X(ex[1]) + 8, X(L) + 1, b[1] - b[0], 'front');
    S.dimV(Yf(ev[0]), Yf(ev[1]), X(ex[1]) + 15, X(ex[1]) + 1, ev[1] - ev[0], 'front');
  } else if (HT) putOne();
  else if (!face) {
    const thick = (b) => { const v = b.pts.map((q) => q[2]), a = Math.min(...v), z = Math.max(...v); return z - a < 30 && a > ev[0] + 0.5 && z < ev[1] - 0.5 ? [a] : [a, z]; };
    const heights = (hs) => uniq([ev[0], ev[1], ...(ST ? [ST.side * h2] : []), ...placed(hs.filter((h) => Math.abs(h.a[1]) > 0.99), 2).map((h) => h.c[2]), ...edges.flatMap(thick), ...acrossStations(G, edges.filter((b) => b.thru && Math.abs(b.n[2]) < 0.5), 2)]);
    // too many to read: the holes of the attached plates are left to each plate's own drawing
    let vsFront = heights(drilled);
    if (vsFront.length * (DS.h + 0.5) > (ev[1] - ev[0]) / nv + 12) vsFront = heights(drilled.filter((h) => h.part === main));
    S.track.using(connsAt(vsFront, 2, drilled.filter((h) => Math.abs(h.a[1]) > 0.99)));
    sideRow(S, vsFront, Yf, X(ex[1]) + 8, X(ex[1]) + 1, 'front');
    S.track.using(null);
  }
  const NAMES = fixedOf(built, marks, row), unnamed = NAMES ? putNames(S, KIT, NAMES, { X, y: Yf(ev[1]), x0: 12, x1: X(ex[1]) + 30, y1: Hs - 31 * Math.min(k, 1) - 3 }) : [];
  const face4 = facing(built, marks, row), fTitle = t('sheet.view.front') + '  ' + (nx === nv ? ratio(nx) : t('sheet.view.two-scales', { length: ratio(nx), depth: ratio(nv) })) + face4('front');
  // over the marks and weld symbols that stand where it goes
  const yTitle = Yf(ev[1]) + 4 + 5 * Math.min(k, 1), over = S.taken.filter((b) => b.x0 < X0 + textWidth(fTitle, 2.8, true) + 3 && b.y1 > yTitle - 2).map((b) => b.y1 + 2.5);
  S.T(fTitle, X0, Math.max(yTitle, Math.min(Math.max(yTitle, ...over), Hs - 31 * Math.min(k, 1))), 2.8, { bold: true });
  const fHead = S.items[S.items.length - 1], unseen = dense && !TY ? assemblyWelds(KIT, S, G, { X, Y: Yf, h2, tf: p.tf || 0, L, marks, view: 'front', x1: X(ex[1]) + 40, y1: Hs - 28, title: fHead }) : 0;
  // alike welds once: over the view where there is a clear place, once the dimensions stand
  const frontTop = TY && Math.max(...S.items.filter((it) => it.vw === 'front' && it !== fHead && it.k === 'path' && !it.dim).flatMap((it) => it.pts.map((q) => q[1]))), frontLow = TY && Yf(ev[0]);
  const typTip = (w) => {
    if (dense) { const q = asmTip(G, w, { X, Y: Yf, h2, tf: p.tf || 0, L, marks }); if (q) return { tip: q.tip, right: q.tip[0] < X(L / 2), view: 'front', top: w.whereKey === 'conn.weld.f-web' ? q.tip[1] : frontTop, low: w.whereKey === 'conn.weld.f-web' ? q.tip[1] : null }; }
    const b = weldBox(boxes, w, main); if (!b && !w.hand && !w.spot) return null;
    const q = tipAt(w, b); if (w.hand && !w.allRound) alongHand(w, q.tip, q.right);
    return { ...q, view: 'front', top: frontTop, low: q.tip[1] < Yf(-h2) + 0.6 ? frontLow : null };
  };
  const typTo = ([x, , v]) => ({ tip: [X(x), Yf(v)] });
  if (TY) placeTyp(KIT, S, TY, typTip, { to: typTo, x0: 13, x1: X(ex[1]) + 40, y1: Hs - 28, title: fHead, away: 45 });
  if (dense) { S.taken.push(textBox(fTitle, X0, fHead.y, 2.8, { bold: true })); 
    for (const q of places) { const w = textWidth(q.marks.join(', '), 2.2) / 2, y = q.y > Yf(-h2) + 0.1 && q.y < Yf(h2) + 0.1 ? Yf(h2) : q.y; S.mark('mark', q.ids[0], [q.x, q.y], () => S.labelFree(q.marks.join(', '), [[q.x, y + 1.5, { align: 'center' }], [q.x - w - 1, y + 1.5, { align: 'center' }], [q.x + w + 1, y + 1.5, { align: 'center' }]], 2.2, [[q.x, q.y - 0.6]])); }
    const at = [0.5, 0.4, 0.6, 0.3, 0.7, 0.2, 0.8].map((f) => X(L * f)); S.mark('mark', main.id, [at[0], Yf(h2)], () => S.labelFree(mainMark, at.map((x) => [x, Yf(h2) + 2, { align: 'center', bold: true }]), 2.6, [[at[0], Yf(h2)]])); }

  S.toView('top');
  // ---- top view (from above the main part's v): flange holes, plate widths ----
  // the top flange's outline (a mitre's ends where its cut face crosses the top of the section)
  const sideX = (end, u, v) => { const x = endX(main, end, u, v); return main.curve ? x : Math.max(0, Math.min(L, x)); };   // a corner with no steel in it is not drawn past the end
  const topOut = [[sideX('start', -p.width / 2, h2), -p.width / 2], [sideX('end', -p.width / 2, h2), -p.width / 2], [sideX('end', p.width / 2, h2), p.width / 2], [sideX('start', p.width / 2, h2), p.width / 2]];
  if (carveUp) for (const q of carveUp) S.P(q.pts.map(([x, u]) => [X(x), Yt(u)]), q.hidden ? STYLE.hidden : STYLE.outline);
  else S.P((slotsOf(main).length ? notched(main, 'top', topOut) : topOut).map(([x, u]) => [X(x), Yt(u)]), { ...STYLE.thick, closed: true });
  if (!carveUp && slotsOf(main).length) for (const q of slotLines(main, 'top')) S.P(q.pts.map(([x, u]) => [X(x), Yt(u)]), q.hidden ? STYLE.hidden : STYLE.outline);
  if (p.kind === 'I' && !carveUp) for (const sg of [-1, 1]) S.P([[X(endX(main, 'start', sg * p.tw / 2, h2)), Yt(sg * p.tw / 2)], [X(endX(main, 'end', sg * p.tw / 2, h2)), Yt(sg * p.tw / 2)]], STYLE.hidden);
  if (!carveUp) for (const l of edgeLines(p, 'top')) S.P([[X(endX(main, 'start', l.at, h2)), Yt(l.at)], [X(endX(main, 'end', l.at, h2)), Yt(l.at)]], l.hidden ? STYLE.hidden : STYLE.outline);
  S.region('part:' + main.id, [[X(0), Yt(-p.width / 2)], [X(L), Yt(p.width / 2)]]);
  const topOcc = flangeUnder === null ? [] : [[[X(0), Yt(-p.width / 2)], [X(L), Yt(-p.width / 2)], [X(L), Yt(p.width / 2)], [X(0), Yt(p.width / 2)]]];
  const underFlange = (b) => flangeUnder !== null && Math.max(...b.pts.map((q) => q[2])) <= flangeUnder + 0.01;
  for (const b of boxes) { for (const q of outlinesOf(b, 0, 1, X, Yt)) drawHidden(S, q, STYLE.outline, true, underFlange(b) ? topOcc : [], STYLE.hidden); S.region('part:' + b.part.id, projBox(b, 0, 1, X, Yt)); }
  const FL = HT ? flangeSets(G, holes) : null; drawHoles(S, FL ? holes.map((h) => (FL.far.has(h) ? { ...h, far: true } : h)) : holes, 0, 1, 2, X, Yt, 1 / nu);
  if (ST) for (const a of ST.at) for (const [d, st] of [[STUD_HEADS[ST.spec.d].D, STYLE.outline], [ST.spec.d, STYLE.thin]]) S.C([X(a.x), Yt(a.u)], d / 2 / nu, ST.side > 0 ? { w: st.w } : { w: 0.18, dash: STYLE.hidden.dash });
  const usTop = uniq([eu[0], eu[1], ...(ST && DS.edges ? [-p.width / 2, p.width / 2, ...studRows(ST.spec)] : []), ...(HT ? [] : drilled.filter((h) => Math.abs(h.a[2]) > 0.99 && h.part === main).map((h) => h.c[1])), ...acrossStations(G, edges, 1)]);
  const yu = yt - (eu[1] - eu[0]) / nu - far(16), Yu = (u) => yu - (u - eu[0]) / nu, below = BELOW && !face && Yu(eu[1]) - 8 >= band + 6;
  let wide = null, right = X(ex[1]); if (HT && DS.heights) {   // the holes of the flanges, each group with its own row
    const hs = drilled.filter((h) => Math.abs(h.a[2]) > 0.99 && h.part === main), of = (l, Y, id, under, back = []) => { const on = !FL ? '' : under ? 'back' : 'own', H = gaugesOf(G, l, nu, under, on); if (back.length) { H.groups.push(...gaugesOf(G, back, nu, false, 'back').groups); H.any = true; } const q = putHeights(S, KIT, H, { X, Y, n: nu, xa: ex[0], xb: ex[1], id, edge: [ex[0], ex[1]], area: { x0: 11, x1: X(ex[1]) + 34 } }); (S.heightsLost ||= []).push(...q.lost); if (l.length || back.length) wide = H; return q.x1; };
    right = FL && !below ? of(hs.filter((h) => FL.own.includes(h)), Yt, 'top', false, hs.filter((h) => FL.back.includes(h))) : of(below ? hs.filter((h) => h.c[2] > 0) : hs, Yt, 'top', false); if (below) S.gaugesBelow = () => of(hs.filter((h) => h.c[2] < 0), Yu, 'bottom', true);
  }
  S.track.using(connsAt(usTop, 1, drilled.filter((h) => Math.abs(h.a[2]) > 0.99 && h.part === main), edges.filter((b) => b.tube || b.own || b.legs)));
  sideRow(S, usTop, Yt, Math.max(X(ex[1]) + 8, right + 3), X(ex[1]) + 1, 'top');
  S.track.using(null);
  const topTitle = t('sheet.view.top') + (nu === nx ? '' : '  ' + t('sheet.view.width', { scale: ratio(nu) })) + face4('top') + secondNote(turned);
  S.T(topTitle, X0, Yt(eu[1]) + 2, 2.4, { bold: true });
  // which bent plate turns which way: its mark by the end of its leg
  const bent = boxes.filter((b) => b.legs && Math.abs(b.wide[2]) > 0.98); if (bent.length) S.taken.push(textBox(topTitle, X0, Yt(eu[1]) + 2, 2.4, { bold: true }));
  for (const b of bent) {
    const tip = b.pts.reduce((a, q) => (Math.abs(q[1]) > Math.abs(a[1]) + 0.1 ? q : a)), x = X(tip[0]), y = Yt(tip[1]), up = tip[1] > 0 ? 1 : -1, y1 = y + (up > 0 ? 1.2 : -2.8);
    S.mark('mark', b.part.id, [x, y], () => S.labelFree(b.mark, [[x - 1.5, y1, { align: 'right' }], [x + 1.5, y1, {}], [x, y1, { align: 'center' }]], 2.2, [[x, y - up * 0.8]]));
  }

  // ---- bottom view (from under the main part's −v): the other flange's holes and plates, its far side up ----
  if (below) {
    const under = [['start', -1], ['end', -1], ['end', 1], ['start', 1]].map(([end, sg]) => [X(sideX(end, sg * p.width / 2, -h2)), Yu(sg * p.width / 2)]), upper = flangeUnder === null || p.kind === 'T' ? null : -flangeUnder;   // nothing is over a tee's stem
    S.track.frame('bottom', (x) => X(x), (w) => Yu(-w), [X(ex[0]), Yu(eu[1]), X(ex[1]), Yu(eu[0])]);
    S.toView('bottom');
    S.view('bottom', X, (w) => Yu(-w), [X(ex[0]), Yu(eu[1]), X(ex[1]), Yu(eu[0])], asmLook(G, [1, 0, 0], [0, -1, 0]));
    if (carveDown) for (const q of carveDown) S.P(q.pts.map(([x, u]) => [X(x), Yu(u)]), q.hidden ? STYLE.hidden : STYLE.outline);
    else if (!slotsOf(main).length) S.P(under, { ...STYLE.thick, closed: true });
    else {
      const own = notched(main, 'bottom', [['start', -1], ['end', -1], ['end', 1], ['start', 1]].map(([end, sg]) => [sideX(end, sg * p.width / 2, -h2), sg * p.width / 2]));
      S.P(own.map(([x, u]) => [X(x), Yu(u)]), { ...STYLE.thick, closed: true });
      for (const q of slotLines(main, 'bottom')) S.P(q.pts.map(([x, u]) => [X(x), Yu(u)]), q.hidden ? STYLE.hidden : STYLE.outline);
    }
    if (p.kind === 'I' && !carveDown) for (const sg of [-1, 1]) S.P([[X(endX(main, 'start', sg * p.tw / 2, -h2)), Yu(sg * p.tw / 2)], [X(endX(main, 'end', sg * p.tw / 2, -h2)), Yu(sg * p.tw / 2)]], STYLE.hidden);
    if (!carveDown) for (const l of edgeLines(p, 'bottom')) S.P([[X(endX(main, 'start', l.at, -h2)), Yu(l.at)], [X(endX(main, 'end', l.at, -h2)), Yu(l.at)]], l.hidden ? STYLE.hidden : STYLE.outline);
    const occ = upper === null ? [] : [under];
    for (const b of boxes) { for (const q of outlinesOf(b, 0, 1, X, Yu)) drawHidden(S, q, STYLE.outline, true, upper !== null && Math.min(...b.pts.map((r) => r[2])) >= upper - 0.01 ? occ : [], STYLE.hidden); S.region('part:' + b.part.id, projBox(b, 0, 1, X, Yu)); }
    drawHoles(S, holes.filter((h) => Math.abs(h.a[2]) < 0.99 || h.c[2] < 0 || h.part !== main), 0, 1, 2, X, Yu, 1 / nu);
    const low = drilled.filter((h) => Math.abs(h.a[2]) > 0.99 && h.part === main && h.c[2] < 0), ws = uniq([-eu[1], -eu[0], ...(HT ? [] : low.map((h) => -h.c[1]))]), out = S.gaugesBelow ? S.gaugesBelow() : 0;
    S.track.using(connsAt(ws, 1, low, [], -1));
    sideRow(S, ws, (w) => Yu(-w), Math.max(X(ex[1]) + 8, out + 3), X(ex[1]) + 1, 'bottom');
    S.track.using(null);
    S.T(t('sheet.view.bottom') + (nu === nx ? '' : '  ' + t('sheet.view.width', { scale: ratio(nu) })) + face4('bottom'), X0, Yu(eu[0]) + 2, 2.4, { bold: true });
  }

  S.toView(null);
  // ---- end views: one per end that carries plates (or one section view) ----
  const ends = [];
  const half = L / 2;
  const long = (b) => (face || alongMain(G, b)) && Math.max(...b.pts.map((q) => q[0])) - Math.min(...b.pts.map((q) => q[0])) > L / 2;   // a flange shows at both ends, and so does the other angle of two
  const at = (end) => boxes.filter((b) => long(b) || (end === 'start' ? b.center[0] < half : b.center[0] >= half));
  const shown = (end) => at(end).some((b) => face || !long(b) || (end === 'start' ? b.center[0] < half : b.center[0] >= half));   // two angles with nothing on them: one view, not the same one twice
  if (shown('start')) ends.push('start');
  if (shown('end')) ends.push('end');
  if (!ends.length) ends.push('section');
  const endViews = () => {
  const top1 = Hs - 52 - 28 * k;                                          // big sheets: end views hang from the top too
  const slots = k > 1 ? (ends.length === 1 ? [top1] : [top1, top1 - 56 * k - 24])
    : ends.length === 1 ? [yb + 13 * k] : [yb + 36 * k, Math.max(yb - 46 * k, band + 28 * k + 12)];
  ends.forEach((end, k) => {
    const bx = end === 'section' ? [] : at(end);
    const hs = holes.filter((h) => h.part !== main && bx.some((b) => b.part === h.part));
    const mir = end === 'start' ? -1 : 1;                                    // seen from −x: u runs right to left
    // a built-up member's end view shows that end only: the web's depth there and each flange where it crosses it
    const sec = face && end !== 'section' ? faceSection(main.profile.t, ...endSpan(end)) : p;
    const atEnd = (b) => { if (!long(b)) return b.pts; const xs = b.pts.map((q) => q[0]), x = end === 'start' ? Math.min(...xs) : Math.max(...xs); return b.pts.filter((q) => Math.abs(q[0] - x) < Math.abs(Math.max(...xs) - Math.min(...xs)) / 4); };
    const heads = ST ? [[0, ST.side * (h2 + ST.spec.length)]] : [];
    const pts = [...sec.loops[0].map(([u, v]) => [mir * u, v]), ...heads, ...bx.flatMap((b) => atEnd(b).map((q) => [mir * q[1], q[2]]))];
    const ux0 = Math.min(...pts.map((q) => q[0])), ux1 = Math.max(...pts.map((q) => q[0])), vy0 = Math.min(...pts.map((q) => q[1])), vy1 = Math.max(...pts.map((q) => q[1]));
    // of a plate that leans no figure is given that would be shorter than the plate: what it measures is in its own view (lean-view.js)
    const dm = trueReach(bx, (b) => atEnd(b).map((q) => [mir * q[1], q[2]]), [...sec.loops[0].map(([u, v]) => [mir * u, v]), ...heads], [ux0, ux1, vy0, vy1]);
    const deep = ST && ends.length > 1 ? Math.min(56 * SHEET.k, slots[0] - slots[1] - 31) : 56 * SHEET.k;   // with the studs' height, two end views on a small sheet have to stay clear of each other
    const ne = sheetScale('ends', pickScale(Math.max((ux1 - ux0) / (62 * SHEET.k), (vy1 - vy0) / deep), 1));
    const cx = W - 58 * SHEET.k, cy = slots[k];
    const U = (u) => cx + (u - (ux0 + ux1) / 2) / ne, V = (v) => cy + (v - (vy0 + vy1) / 2) / ne;
    S.track.frame('end:' + end, U, V, [U(ux0), V(vy0), U(ux1), V(vy1)]);
    S.toView('end:' + end);
    S.view('end:' + end, U, V, [U(ux0), V(vy0), U(ux1), V(vy1)], asmLook(G, [0, mir, 0], [0, 0, 1], [main.id, ...bx.map((b) => b.part.id)]));
    for (const loop of sec.loops) S.P(loop.map(([u, v]) => [U(mir * u), V(v)]), { ...STYLE.outline, closed: true });
    for (const b of bx) {
      const own = alongMain(G, b);   // a rolled piece that runs along the member (the seat under a joist's chord, the other angle of two): its section, not the box round it
      if (own) { for (const q of own) S.P(q.map((r) => [U(mir * r[1]), V(r[2])]), { ...STYLE.thick, closed: true }); continue; }
      for (const q of b.legs || b.curved ? outlinesOf(b, 1, 2, (u) => U(mir * u), V) : built.forms?.of.has(b.part.id) && roundEnd(b, atEnd(b)) ? [roundEnd(b, atEnd(b)).map(([u, v]) => [U(mir * u), V(v)])] : [hull(atEnd(b).map((r) => [U(mir * r[1]), V(r[2])]))]) S.P(q, { ...STYLE.thick, closed: true });
    }
    if (ST) for (const u of studRows(ST.spec)) studSide(S, ST.spec, (d) => U(mir * u + d), (h) => V(ST.side * (h2 + h)), ne);
    drawTurns(S, G, bx, (u) => U(mir * u), V, ne, mir);
    drawHoles(S, hs.map((h) => ({ ...h, c: [h.c[0], mir * h.c[1], h.c[2]], a: [h.a[0], mir * h.a[1], h.a[2]], ...(h.run ? { along: [h.along[0], mir * h.along[1], h.along[2]] } : {}) })), 1, 2, 0, U, V, 1 / ne);
    const seen = noHoles ? [] : hs.filter(square), tubes = DS.edges ? bx : [];
    const us = uniq([dm[0], dm[1], ...acrossStations(G, tubes, 1).map((u) => mir * u), ...seen.map((h) => mir * h.c[1])]);
    S.track.using(connsAt(us, 1, seen, tubes.filter((b) => b.tube || b.own || b.legs), mir));
    const under = us.length > 2 ? rowH(S.row('h', 'end'), { vals: us, at: U, line: V(vy0) - far(7), from: V(vy0) - 1, ord: 'need', hi: W - 12 }) : V(vy0) - far(3.5);
    S.track.using(null);
    if (DS.overall) S.dimH(U(dm[0]), U(dm[1]), under - far(us.length > 2 ? 5 : 3.5), us.length > 2 ? under - 0.5 : V(vy0) - 1, dm[1] - dm[0], 'end');
    S.track.using(connsAt(uniq([dm[2], dm[3], ...acrossStations(G, tubes, 2), ...seen.map((h) => h.c[2])]), 2, seen, tubes.filter((b) => b.tube || b.own || b.legs)));
    // the studs' height where its figure has room; else it would stand in the view's title, and the front view gives it
    if (HT) {
      const sets = DS.heights ? acrossSets(HT, seen.map((h) => ({ ...h, c: [h.c[0], mir * h.c[1], h.c[2]] })), acrossStations(G, tubes, 2).filter((v) => Math.abs(Math.abs(v) - h2) > 0.6)) : [], q = putAcross(S, KIT, HT, sets, { U, V, x0: U(ux0), x1: U(ux1), id: 'end:' + end, both: true, n: ne, zero: p.width / 2, wall: { x0: X(ex[1]) + 12, x1: W - 11.5 } });
      if (q.lost.length) (S.heightsLost ||= []).push(...q.lost.map((g) => ({ ...g, kind: 'across', where: 'end:' + end })));
      if (DS.overall && (dm[2] < -h2 - 0.6 || dm[3] > h2 + 0.6)) S.dimV(V(dm[2]), V(dm[3]), q.x0 - far(5), Math.min(q.x0 - 0.5, U(ux0) - 1), dm[3] - dm[2], 'end');
    } else sideRow(S, uniq([dm[2], dm[3], ...(ST && ST.spec.length / ne >= textWidth(lenText(ST.spec.length), DS.h) + 1.4 ? [ST.side * h2] : []), ...acrossStations(G, tubes, 2), ...seen.map((h) => h.c[2])]), V, U(ux0) - 7, U(ux0) - 1, 'end');
    S.track.using(null);
    const name = end === 'section' ? t('sheet.view.section') : end === 'start' ? t('sheet.view.end-start') : t('sheet.view.end-end', { x: lenText(L) });
    S.T(name + '  ' + ratio(ne), cx, V(vy1) + 4, 2.3, { bold: true, align: 'center' });
  });
  S.toView(null);
  };
  if (!cuts.length) endViews();

  const spanned = !!spans?.line && DS.overall && putSpan(S, KIT, spans.line, { x0: X(ex[0]), x1: X(ex[1]), y: overall });   // once the views and their titles are there; without room for it the notes say it

  // ---- part list, loose bolts, welds ----
  const newStair = !!built.stairRooms?.has(main.stair), listRoom = W - 165 - 6 - 22, ofTruss = /^z\d+:s\d+\.t\d+\./.test(MODEL?.state.members.find((m) => m.id === main.id)?.gen || ''), listTry = (newStair || ofTruss) && partList(sheetBuilder(), G, marks, row, 22, band, listRoom), listOff = listTry && listTry.y < 14;   // a stair's landing or a building's truss (gen-portal-truss.js) of many pieces: the list on a sheet of its own
  const { y: listLow, right: listRight } = listOff ? { y: band - 5, right: listTry.right } : partList(S, G, marks, row, 22, band, listRoom);   // the notes and the title block start at W − 165 and W − 170
  let y = listLow;
  const bl = looseOf(built, marks, row, S.looseView = () => ({ face, x0: ex[0] })).flatMap((q) => wrapped(q, listRoom, 2.2));
  if (bl.length && y - 7 - 2.8 * bl.length < 10 && (written() || bl[0].startsWith(t('sheet.loose.differ').slice(0, 12)))) S.looseOff = Math.max(12, y - 7);   // no room under the list: looseThere finds it some
  else if (bl.length) {
    const from = S.items.length;
    y -= 7;
    S.T(t('sheet.loose.title'), 22, y, 2.4, { bold: true });
    const pitch = Math.min(4.4, Math.max(2.8, (y - 14) / bl.length));   // many places with other bolts
    for (const line of bl) { y -= pitch; S.T(line, 22, y, 2.2); }
    S.says('loose', bl, from);
  }
  const notes = shopNotes(G, marks, false, !roll ? '' : !away ? t('roll.where.here') : roll.page.plan ? t('roll.where.sheet', { sheet: onPage('A-' + asmMark) }) : t('roll.small'));
  notes.unshift(...saidEnds(built, marks, row), ...(spanned ? [spans.sloped].filter(Boolean) : spans?.notes || []), ...saidTurned(turned, built, marks, G), ...saidLean(G, true, off, leanNo(asmMark)));
  if (TY) notes.push(...typNotes(TY, built, marks, G, row, false));
  notes.push(...edgeNotes(G, built, marks));
  if (unseen) notes.push(t('sheet.field.no-room', { n: unseen }));
  if (ASM_DIMS === 'plates') { if (holes.length) notes.push(t('sheet.dims-holes')); }
  else if (LOCATE) { if (holes.some((h) => h.part !== main) && DS.holes) notes.push(t('sheet.dims-locate')); if (leans.size) notes.push(t('sheet.dims-lean')); }
  else if (tight && across.some((h) => h.part !== main) && band - 4.4 * (notes.length + 2) > 55) notes.push(t('sheet.dims-plates'));   // a small sheet has no room for it
  for (const k of offNotes(holes.length > 0)) notes.push(t(k));   // what the set's dimension style leaves out
  notes.push(...finishNotes(built, marks, G, row, Math.max(0, -G.ext[0][0])));
  if (HT) notes.push(...heightNotes(HT, [...(HT.lost || []), ...(S.heightsLost || []), ...(UNPLACED?.list || [])], ex[0], wide, undefined, FL && { ...FL, apart: below })); S.heightsLost = [];
  if (HT) for (const mark of new Set(leanPlates(G, true).filter((b) => Math.abs(b.n[2]) > 0.01).map((b) => b.mark))) notes.push(t('sheet.heights.along', { mark, from: HT.name }));   // up a plate that leans, not up the beam
  if (UNCUT && (said('one') || said('names'))) notes.push(t('sheet.uncut'));
  if (NAMES) notes.push(...nameNotes(NAMES, unnamed, ex[0]));
  notes.push(t({ end: 'drule.sheet.from-end', center: 'drule.sheet.from-center' }[dimStyle().ord] || 'sheet.dims-from'));
  for (let i = notes.length - 1; i >= 0; i--) notes.splice(i, 1, ...wrapped(notes[i], 150, 2.1));   // a long note goes on under itself, clear of the sheet's edge
  // above the title block (its top is at 52); what does not fit starts in a column of its own to the left, beside the part list
  const notesX = W - 165, colW = Math.max(...notes.map((n) => textWidth(n, 2.1))) + 6;
  const perCol = Math.max(1, Math.floor((band - 55) / 4.4)), wanted = Math.ceil(notes.length / perCol);
  const cols = Math.max(1, Math.min(wanted, 1 + Math.floor((notesX - listRight - 6) / colW)));
  const x0 = notesX - (cols - 1) * colW, each = Math.max(perCol, Math.ceil(notes.length / cols));
  const pitch = Math.min(4.4, Math.max(2.3, (band - 55) / each));
  // still too many for a small sheet: all of them wherever the sheet has room, rather than over the title block
  const deep = 5 + 3 * notes.length, room = band - pitch * each < 53 && freeRoom(sheetBoxes(S), { x0: 13, y0: 13, x1: W - 13, y1: Hs - 30 }, (w, h) => (w >= colW && h >= deep + 3 ? 1e6 - w * h : 0));
  const noted = S.items.length, see = TY ? typSee(TY, row).flatMap((q) => wrapped(q, 150, 2.1)) : [], moved = (newStair || ofTruss || written()) && !room && band - pitch * each < 53 ? notes.splice(0, notes.length, t('sheet.asm.more.see', { mark: notesNo(asmMark) }), ...see).filter((q) => !see.includes(q)) : null;   // a stair's landing, and any piece with the sheets written the newer way: they go on a sheet of their own
  if (room) { S.T(t('sheet.notes'), room.x0 + 2, room.y1 - 4, 2.6, { bold: true }); notes.forEach((n, i) => S.T(n, room.x0 + 2, room.y1 - 5 - 3 * (i + 1), 2.1)); }
  else S.T(t('sheet.notes'), x0, band + 2, 2.6, { bold: true });
  if (moved && see.length) notes.forEach((n, i) => S.T(n, x0, band - Math.min(4.4, Math.max(2.6, (band - 53) / notes.length)) * (i + 1), 2.1));
  else if (!room) notes.forEach((n, i) => S.T(n, x0 + Math.floor(i / each) * colW, band - pitch * (i % each + 1), 2.1));
  S.says('notes', notes, noted);

  S.T(t('sheet.asm.title', { mark: asmMark }), 22, Hs - 18, 4.2, { bold: true });
  S.T(t('sheet.asm.sub', { role: roleOf(main), profile: saidName(main), length: lenText(L), n: G.subs.filter((q) => !q.within && !(main.pair && q.pair && q.member === main.member)).length, count: countText(row) }), 22, Hs - 24, 2.6);
  // no room for them all: the sheet again without sections, so no cut mark points at one that is not there
  if (cuts.length && !nodeSections(S, cuts, { G, p, main, holes, noHoles, welds: G.welds, beside: { x0: X(ex[1]) + 40, y0: band + 8, x1: W - 14, y1: Hs - 14 }, TY, HT })) return withoutCuts(() => assemblySheet(built, marks, row, i, 0, apart, off));
  const again = HT && S.heightsLost?.length ? withUnplaced(S.heightsLost, () => assemblySheet(built, marks, row, i, atLeast, apart, off)) : null; if (again) return again;
  if (PLACES) placesTable(S, placesOf(built, row, marks), asmMark, row.count, { x0: listRight + 8, y0: 15, x1: x0 - 6, y1: band + 7 });
  camberRoom(S, main, [{ x0: 10, x1: X(ex[1]) + 34, y0: Yt(eu[0]) - 2, y1: Yf(ev[1]) + 12 }], turned);   // not between the views and their dimensions
  if (roll && !away) {
    const keep = [{ x0: 10, x1: X(ex[1]) + 34, y0: Yt(eu[0]) - 2, y1: Yf(ev[1]) + 12 }], at = roomOf(roll.R, [...sheetBoxes(S), ...keep], { x0: 13, y0: 13, x1: W - 13, y1: Hs - 28 }, roll.page);
    if (!at) return assemblySheet(built, marks, row, i, atLeast, true, off);
    drawRolled(S, roll.R, at.box, at.plan);
  }
  const slant = leanPlates(G, written()), leanKit = { ...KIT, ...FORM_KIT, words: written(), whole: said('one') || said('names'), zero: ex[0], given: near, from: HT && DS.heights ? HT : null }, seenOn = (kept) => leanViews(leanKit, S, G, kept, (best) => freeRoom([...sheetBoxes(S), { x0: 10, x1: X(ex[1]) + 34, y0: Yt(eu[0]) - 2, y1: Yf(ev[1]) + 12 }], { x0: 13, y0: 13, x1: W - 13, y1: Hs - 28 }, best));
  const homeless = seenOn(slant.filter((b) => !off?.has(b.part.id)));
  if (homeless.length && written()) return assemblySheet(built, marks, row, i, atLeast, apart, new Set([...(off || []), ...homeless.map((b) => b.part.id)]));   // the notes above say on which sheet to look
  const noRoom = slant.length ? leanSheet(leanKit, G, written() ? slant.filter((b) => off?.has(b.part.id)) : homeless, asmMark) : [];
  const unsaid = HT && withUnplaced([S, ...noRoom.map((q) => q.S)].flatMap((q) => q.heightsLost || []), () => assemblySheet(built, marks, row, i, atLeast, apart, off)); if (unsaid) return unsaid;
  if (ASM_3D && G.subs.length) view3d(S, G);
  const noClear = TY ? placeTyp(KIT, S, TY, typTip, { ...typRoom(), to: typTo, force: true }) : [];   // farther off, with a longer leader
  if (noClear.length) return withAway(noClear, () => assemblySheet(built, marks, row, i, atLeast, apart, off));
  const typMore = TY?.groups.some((g) => g.away) ? typSheet({ ...FORM_KIT, weldId }, { mark: asmMark, TY, words: (w) => weldWords(w, marks), before: Math.max(0, -ex[0]) }) : [];
  const own = { id: 'assembly:' + asmMark, kind: 'assembly', title: t('sheet.asm.title', { mark: asmMark }), scale: nx !== nv ? ratio(nx) + ' / ' + ratio(nv) : ratio(nx), S, sortKey: i, asm: G };
  if (newStair && next && atLeast < 100 && sheetBoxes(S, false).some((b) => b.x0 < 6 || b.y0 < 6 || b.x1 > W - 6 || b.y1 > Hs - 6)) return assemblySheet(built, marks, row, i, next, apart, off);   // off the paper: smaller
  if (listOff) S.T(t('sheet.asm.more.list', { mark: listNo(asmMark) }), 22, band - 3, 2.6);
  if (moved || listOff || noRoom.length || typMore.length) return [own, ...typMore, ...noRoom, ...(moved ? asmNotesSheet(FORM_KIT, { boxes: HT ? boxes.map((b) => ({ ...b, pts: b.pts.map((q) => [q[0], q[1], HT.of(q[2])]) })) : boxes, low: [0, eu[0], HT ? 0 : ev[0]], marks, mark: asmMark, notes: moved, ...(HT ? { up: HT.name } : {}) }) : []), ...(listOff ? asmListSheet({ ...FORM_KIT, partList }, G, marks, row) : []), ...(typMore.length && away && roll.page.plan ? [rolledSheet(roll, asmMark, i)] : [])];
  return away && roll.page.plan ? [own, rolledSheet(roll, asmMark, i)] : own;
}

/**
 * The stair sheet of a generator stair (0.10 SU.1814c): the left stringer of each flight as it is made, its ends cut, drawn straight with its fixing holes
 * (stations from the lower end's outermost point, as on the part's own drawing, written out),
 * and the tread detail: the section of one tread (a folded pan's return, the nosing) and the end flange with its holes. The assembly sheets of the flights, landings and
 * rails are the ordinary ones (the stringer's holes are in its part); this sheet is what the workshop reads the stair's own numbers from.
 */
export function stairSheet(state, built, marks, st, i) {
  const G = stairGeometry(st, (name) => getProfile(name, state.profiles)), g = G.gen, rec = g.rec;
  const S = sheetBuilder();
  frameOfSheet(S);
  const k = SHEET.k, W = SHEET.w, Hs = SHEET.h, td = treadDetail(g), ftin = dimStyle().units === 'ftin' ? '-ftin' : '';   // the texts that name the unit themselves
  const asm = marks.asmMark.get(st.id + '.f1stringerL') || st.id;
  S.T(t('sheet.stair.title', { id: asm }), 22, Hs - 18, 4.2, { bold: true });
  S.T(t('sheet.stair.sub', { rule: g.rule, n: g.n, r: lenText(g.riser), g: lenText(g.going), pitch: Math.round(g.pitch * 10) / 10, f: g.flights.length, l: g.landings.length }), 22, Hs - 24, 2.6);
  // stringers: one bar per flight, the part's own length and the holes where its web has them
  const bars = g.parts.filter((p) => /^f\d+stringerL$/.test(p.key)).map((q) => ({ key: q.key, part: built.byId.get(st.id + '.' + q.key) })).filter((b) => b.part), room = W - 28 - 28;
  const nx = sheetScale('views', pickScale(Math.max(...bars.map((b) => b.part.length)), room));
  let y = Hs - 36 * k;
  S.T(t('sheet.stair.stringer'), 28, y, 2.8, { bold: true });
  for (const b of bars) {
    const part = b.part, L = part.length, X = (x) => 28 + x / nx;
    // the section's u and v seen from the side, square to the slope: a channel stands on its depth, a flat bar on its width, either way up
    const N = frame(part.start, part.end).v, su = Math.round(dot(part.frame.u, N)), sv = Math.round(dot(part.frame.v, N)), sd = su ? part.profile.width : part.profile.depth, h = sd / nx;
    const top = y - 10, end = (e, d) => X(endX(part, e, su * d, sv * d));   // where that end is cut, d above the middle
    const f = part.frame, up = su ? mul(f.u, su) : mul(f.v, sv);
    S.toView('flight:' + b.key);
    S.view('flight:' + b.key, X, (d) => top - h / 2 + d / nx, [X(0), top - h, X(L), top], { o: toWorld(f, 0, 0, 0, part.voff), R: f.x, U: up, space: 'world', ids: [part.id] });
    S.P([[end('start', -sd / 2), top - h], [end('end', -sd / 2), top - h], [end('end', sd / 2), top], [end('start', sd / 2), top]], { ...STYLE.outline, closed: true });
    for (const hole of part.holes) S.C([X(hole.x), top - h / 2 + (su || sv) * hole.y / nx], Math.max(0.5, hole.d / 2 / nx), { w: 0.25, hole: { d: hole.d } });
    S.dimH(28, X(L), top + 5, top, L, 'stringer');
    if (part.holes.length) S.dimH(28, X(part.holes[0].x), top - h - 4, top - h, part.holes[0].x, 'stringer');
    if (part.holes.length > 1) { const far = part.holes[Math.min(2, part.holes.length - 1)]; S.dimH(X(part.holes[0].x), X(far.x), top - h - 4, top - h, far.x - part.holes[0].x, 'stringer'); }
    S.T(`${b.key}  ${part.profileName}  ${lenText(L)}`, 28, top - h - 10, 2.2);
    const xs = part.holes.map((hole) => lenText(hole.x));
    for (let r = 0; r * 14 < xs.length; r++) S.T((r === 0 ? t('sheet.stair.stations' + ftin) + ': ' : '    ') + xs.slice(r * 14, r * 14 + 14).join('  '), 28, top - h - 14 - r * 3.4, 2);
    y = top - h - 22 - Math.ceil(xs.length / 14) * 3.4;
  }
  // tread detail, 1:ns: the section (side) and the end flange (the tread seen from the stringer)
  const ns = sheetScale('details', pickScale(Math.max(td.depth, 60), 140)); S.toView('tread', ns);
  const ox = 40, oy = Math.max(70, y - 40 - td.fold / ns);
  const X = (v) => ox + v / ns, Y = (v) => oy + v / ns;   // section: x from the nosing, y up from the plate's underside
  const tt = td.bar ? td.bar.depth : td.t;
  S.T(t('sheet.stair.tread'), 28, Y(tt) + 14, 2.8, { bold: true });
  if (td.type === 'folded') S.P([[X(0), Y(-td.fold)], [X(tt), Y(-td.fold)], [X(tt), Y(0)], [X(td.depth), Y(0)], [X(td.depth), Y(tt)], [X(0), Y(tt)]], { ...STYLE.outline, closed: true });
  else S.rect(X(0), Y(0), X(td.depth), Y(tt), STYLE.outline);
  S.dimH(X(0), X(td.depth), Y(td.fold ? -td.fold : 0) - 8, Y(0), td.depth, 'tread');
  S.dimV(Y(0), Y(tt), X(td.depth) + 8, X(td.depth), tt, 'tread', 1);
  if (td.fold) S.dimV(Y(-td.fold), Y(0), X(0) - 8, X(0), td.fold, 'tread', -1);
  S.T(t('sheet.stair.tread.nosing', { n: sizeText(td.nosing) }), X(0), Y(tt) + 4, 2.1);
  const fx = ox + td.depth / ns + 40, fh = td.endH;   // the end plate, seen from the stringer: depth across, as tall as the return; a welded tread has none
  if (td.bolted) S.rect(fx + td.endFrom / ns, Y(-fh), fx + td.depth / ns, Y(0), STYLE.outline);
  if (td.bolted) for (const a of td.holeAt) S.C([fx + a / ns, Y(-fh / 2)], Math.max(0.5, td.holeD / 2 / ns), { w: 0.25, hole: { d: td.holeD } });
  if (td.bolted) S.dimH(fx, fx + td.depth / ns, Y(-fh) - 8, Y(-fh), td.depth, 'tread');
  if (td.bolted) S.dimH(fx, fx + td.holeAt[0] / ns, Y(0) + 6, Y(0), td.holeAt[0], 'tread');
  S.toView(null);
  let ny = Y(-td.endH) - 22;   // under the section's dimensions
  const notes = [t('sheet.stair.tread.t', { type: t('app.stair.gen.tread.' + td.type), t: sizeText(tt), depth: lenText(td.depth), width: lenText(td.width), count: td.count })];
  if (td.fold) notes.push(t('sheet.stair.tread.fold', { fold: sizeText(td.fold) }), t('sheet.stair.tread.flat', { flat: lenText(td.flat), r: lenText(td.radius) }));
  if (td.bolted) notes.push(t(td.bar ? 'sheet.stair.tread.bought' : 'sheet.stair.tread.endplate', { t: sizeText(td.endT), d: holeText(td.holeD), a: holeText(td.holeAt[0]), b: holeText(td.holeAt[1]) }));
  else notes.push(t('sheet.stair.tread.weld'));
  if (td.bar) notes.push(t('sheet.stair.tread.bar', { depth: sizeText(td.bar.depth), t: sizeText(td.bar.t), pitch: sizeText(td.bar.pitch) }));
  notes.push(t('sheet.stair.note' + ftin));
  for (const n of notes) { S.T(n, 28, ny, 2.1); ny -= 4.4; }
  return { id: 'stair:' + st.id, kind: 'stair', title: t('sheet.stair.title', { id: asm }), scale: ratio(nx) + ' / ' + ratio(ns), S, sortKey: i };
}
/**
 * Holes in a view: paper axes i, j of the local [x, u, v] point, view axis k. A hole whose axis runs into
 * the view is a circle with crosshair center lines; one square to the view is a pair of hidden lines
 * through the thickness it goes through. r is paper mm per model mm for hole sizes (the across scale).
 */
function drawHoles(S, holes, i, j, k, Fi, Fj, r) {
  for (const h of holes) {
    const a = h.a;
    const c = [Fi(h.c[i]), Fj(h.c[j])];
    if (Math.abs(a[k]) > 0.99) {
      const rr = Math.max(0.5, h.d / 2 * r);
      const half = h.run ? h.run / 2 * r : 0, e = h.run ? [h.along[i], h.along[j]] : [0, 0], rx = rr + 1 + half * Math.abs(e[0]), ry = rr + 1 + half * Math.abs(e[1]);
      const hole = { d: h.d, ...(h.run ? { run: h.run, e } : {}) }; const pen = h.far ? { w: 0.25, dash: STYLE.hidden.dash } : { w: 0.3 }; if (h.run) S.P(slotRing(c, rr, half, e), { ...pen, closed: true, hole }); else S.C(c, rr, { ...pen, hole });   // far: in the flange behind, one-flange.js
      S.P([[c[0] - rx, c[1]], [c[0] + rx, c[1]]], STYLE.center);
      S.P([[c[0], c[1] - ry], [c[0], c[1] + ry]], STYLE.center);
    } else if (Math.abs(a[k]) < 0.01) {
      // axis direction on paper, and the hole's sides either side of it
      const ai = a[i], aj = a[j];
      const half = h.t / 2, rad = h.d / 2 + (h.run ? h.run / 2 * Math.abs(h.along[j] * ai - h.along[i] * aj) : 0);   // a slot seen edge on is as wide as it looks from here
      const P = (s, n) => [Fi(h.c[i] + ai * s - aj * n), Fj(h.c[j] + aj * s + ai * n)];
      for (const n of [-rad, rad]) S.P([P(-half, n), P(half, n)], STYLE.hidden);
      S.P([P(-half - 2 / r * 0.5, 0), P(half + 2 / r * 0.5, 0)], STYLE.center);
    } else if (written()) {   // on a plate that leans: as it looks from here, narrower one way
      const d = norm(h.run ? h.along : cross(a, Math.abs(a[i]) < Math.abs(a[j]) ? [i, j, k].map((_, q) => (q === i ? 1 : 0)) : [i, j, k].map((_, q) => (q === j ? 1 : 0)))), e = cross(a, d), si = Math.sign(Fi(1) - Fi(0)) * r, sj = Math.sign(Fj(1) - Fj(0)) * r, R = h.d / 2, half = (h.run || 0) / 2;
      const ring = Array.from({ length: 24 }, (_, q) => { const w = (q + 0.5) * Math.PI / 12, x = R * Math.cos(w) + Math.sign(Math.cos(w)) * half, y = R * Math.sin(w), p = d.map((v, n) => v * x + e[n] * y); return [c[0] + si * p[i], c[1] + sj * p[j]]; });
      S.P(ring, { ...(Math.abs(a[k]) > 0.5 ? { w: 0.3 } : STYLE.hidden), closed: true });
      const xs = ring.map((q) => q[0]), ys = ring.map((q) => q[1]);
      S.P([[Math.min(...xs) - 1, c[1]], [Math.max(...xs) + 1, c[1]]], STYLE.center); S.P([[c[0], Math.min(...ys) - 1], [c[0], Math.max(...ys) + 1]], STYLE.center);
    }
  }
}


// ---------------------------------------------------------------------------------------------
// Field connections

/** A field fillet weld (AWS A2.4): the flag at the knee stands for site work. Arrow at tip, reference line to the right (dir 1) or left. */
function fieldWeld(S, tip, size, dir, rise = 9, run = 7) {
  const k = [tip[0] + dir * run, tip[1] + rise], x0 = Math.min(k[0], k[0] + dir * 14), a = Math.atan2(rise, dir * run), ca = Math.cos(a), sa = Math.sin(a);
  S.P([tip, k, [k[0] + dir * 14, k[1]]], { w: 0.18 });
  S.P([tip, [tip[0] + 1.6 * ca - 0.55 * sa, tip[1] + 1.6 * sa + 0.55 * ca], [tip[0] + 1.6 * ca + 0.55 * sa, tip[1] + 1.6 * sa - 0.55 * ca]], { w: 0.18, closed: true, fill: true });
  if (!size) weldTail(S, [k[0] + dir * 14, k[1]], dir, t('sheet.weld.tbd'));
  else for (const sg of [1, -1]) {   // both sides of the plate; the upright leg always on the left
    S.P([[x0 + 7, k[1]], [x0 + 7, k[1] + sg * 2.6], [x0 + 9.6, k[1]]], { w: 0.18 });
    S.T(sizeText(size), x0 + 6.2, sg > 0 ? k[1] + 0.8 : k[1] - 2.6, 2, { align: 'right' });
  }
  S.P([k, [k[0], k[1] + 5.5]], { w: 0.18 });
  S.P([[k[0], k[1] + 5.5], [k[0] + dir * 3, k[1] + 4.5], [k[0], k[1] + 3.5]], { w: 0.18, fill: true, closed: true });
  S.taken.push({ x0: x0 - 0.5, x1: x0 + 14.5, y0: k[1] - 3.2, y1: k[1] + 6 });
}

/** Where the site welds of moment plates start on each beam: a lap back from the plate's far end, across the view. */
const lapEnds = (g, plates, loc) => g.fieldWelds.filter((w) => w.run).flatMap((w) => plates.filter((p) => w.between.includes(p.id)).map((p) => {
  const x = worldCorners(p).map((c) => loc(c)[0]), beam = g.parts.find((q) => w.between.includes(q.id)), far = Math.sign(loc(mul(add(beam.start, beam.end), 0.5))[0]);
  return (far > 0 ? Math.max(...x) : Math.min(...x)) - far * w.run.lap;
}));
/** One view of a connection at (cx, cy) on the sheet, at 1:n: its lines, its members' marks, and the bolts' dimensions. */
function detailView(S, g, v, cx, cy, n, marks, main, id, infos) {
  const mx = (v.win[0] + v.win[1]) / 2, my = (v.win[2] + v.win[3]) / 2, X = (x) => cx + (x - mx) / n, Y = (y) => cy + (y - my) / n;
  const M = (p) => [X(p[0]), Y(p[1])], loc = (p) => { const q = sub(p, g.o); return [dot(q, v.R), dot(q, v.U)]; };
  const { lines, cut, breaks, hidden } = viewOf(v.solids || g.solids, { o: g.o, ...v });
  for (const l of lines) S.P(l.map(M), STYLE.outline);
  for (const l of hidden) S.P(l.map(M), STYLE.hidden);
  const [rx0, rx1, ry0, ry1] = [X(v.win[0]), X(v.win[1]), Y(v.win[2]), Y(v.win[3])];
  S.view(id, X, Y, [rx0, ry0, rx1, ry1], { o: g.o, R: v.R, U: v.U, space: 'world', ids: [...g.parts, ...g.plates].map((p) => p.id) });
  for (const p of [...g.parts, ...g.plates]) S.region('part:' + p.id, [[rx0, ry0], [rx1, ry0], [rx1, ry1], [rx0, ry1]]);   // a change of any of them clouds the detail
  for (const l of cut) S.P(l.map(M), STYLE.thick);
  for (const [a, b] of breaks.map((q) => q.map(M))) {   // a break line: past the member both ways, a zigzag in the middle
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]), e = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], q = (d, o) => [a[0] + e[0] * d - e[1] * o, a[1] + e[1] * d + e[0] * o];
    S.P([q(-1.5, 0), q(L / 2 - 1, 0), q(L / 2 - 0.4, 1.4), q(L / 2 + 0.4, -1.4), q(L / 2 + 1, 0), q(L + 1.5, 0)], STYLE.thin);
  }
  // bolts seen end on: their center lines, and the rows with the edges of the plate they go through
  const front = (g.as === 'moment' || g.as === 'beamplate') && !main;   // the flange plate one looks at, not the one under it
  const on = g.bolts.filter((b) => (front ? -dot(b.axis, v.N) : Math.abs(dot(b.axis, v.N))) > 0.99 && !(front && g.as === 'beamplate' && dot(sub(b.head, g.o), v.N) < 0)), faced = g.plates.filter((p) => (Math.abs(dot(p.frame.v, v.N)) > 0.99 || (g.as === 'stair' && p.profile.kind === 'L')) && (!front || dot(sub(p.start, g.o), v.N) > 0));
  for (const b of on) { const [x, y] = M(loc(b.head)), r = Math.max(1.4, b.d / n + 0.6); S.P([[x - r, y], [x + r, y]], STYLE.center); S.P([[x, y - r], [x, y + r]], STYLE.center); }
  const ends = g.cornersOf || worldCorners; let low = Y(v.win[2]), left = X(v.win[0]);
  if (g.as === 'bracing' && main) {   // the gusset's sides from the work point, under the view and at its left
    const [xs, ys] = bracingChains({ ...g, cornersOf: worldCorners }, v, { loc }, infos.get(g.conn.id));
    if (xs.length > 1) { const y = low; S.chainH(xs, X, low - 4, low - 1, -5, 'field'); low -= xs.length > 2 ? 9 : 4; S.taken.push({ x0: X(xs[0]) - 2, x1: X(xs[xs.length - 1]) + 2, y0: low - 2, y1: y - 0.5 }); }
    if (ys.length > 1) { const x = left; S.chainV(ys, Y, left - 4, left - 1, -5, 'field'); left -= ys.length > 2 ? 9 : 4; S.taken.push({ x0: left - 4, x1: x - 0.5, y0: Y(ys[0]) - 2, y1: Y(ys[ys.length - 1]) + 2 }); }
  }
  const lone = g.as === 'beamplate' && !main && !on.length;   // no bolts to show: how the plate lies on the two beams and the girder
  if ((on.length && g.as !== 'gusset' && !(g.as === 'bracing' && main)) || lone) {
    const at = lone ? [[loc(g.parts[0].start)[0], loc(g.plates[0].start)[1]]] : on.map((b) => loc(b.head)), near = lone ? faced : faced.filter((p) => { const q = ends(p).map(loc); return at.some(([x, y]) => x > Math.min(...q.map((c) => c[0])) && x < Math.max(...q.map((c) => c[0])) && y > Math.min(...q.map((c) => c[1])) && y < Math.max(...q.map((c) => c[1]))); });
    const edge = near.flatMap((p) => ends(p).map(loc)), side = near.some((p) => p.bends) ? [] : edge;   // a bent plate's far edges are not in this plane: its part drawing has them
    const laps = lone ? lapEnds(g, near, loc) : [];   // where the weld to each beam starts
    const xs = uniq([...at.map((q) => q[0]), ...laps, ...(side.length ? [Math.min(...side.map((q) => q[0])), Math.max(...side.map((q) => q[0]))] : [])], 1), ys = uniq([...at.map((q) => q[1]), ...(edge.length ? [Math.min(...edge.map((q) => q[1])), Math.max(...edge.map((q) => q[1]))] : [])], 1);
    const rows = new Set(at.map((q) => Math.round(q[0]))).size * new Set(at.map((q) => Math.round(q[1]))).size <= 2 * at.length;   // bolts along a slope: their pitch is on the part drawings
    if (rows && isLarge(g)) { if (xs.length > 1) low = figures(S, 'h', xs, X, low); if (ys.length > 1) left = figures(S, 'v', ys, Y, left); }
    else if (rows && xs.length > 1) { S.chainH(xs, X, low - 4, low - 1, -5, 'field'); low -= xs.length > 2 ? 9 : 4; }
    if (rows && !isLarge(g) && ys.length > 1) { S.chainV(ys, Y, left - 4, left - 1, -5, 'field'); left -= ys.length > 2 ? 9 : 4; }
  }
  if (main && g.as === 'beamplate' && !g.bolts.some((b) => b.conn === g.conn.id)) {   // the plates under the beams: their laps
    const under = g.plates.filter((p) => p.conn === g.conn.id && !p.id.endsWith('.top')), q = under.flatMap((p) => worldCorners(p).map((c) => loc(c)[0]));
    if (under.length) S.chainH(uniq([...lapEnds(g, under, loc), Math.min(...q), Math.max(...q)], 1), X, low - 4, low - 1, -5, 'field');
  }
  if (main) for (const p of g.parts.filter((p) => g.as !== 'bracing' || p.type !== 'brace')) {   // each member's mark and section where the window cuts it
    const a = loc(toWorld(p.frame, 0, 0, 0, p.voff)), b = loc(toWorld(p.frame, p.length, 0, 0, p.voff)), d = [b[0] - a[0], b[1] - a[1]], L = Math.hypot(...d);
    if (L < 1) {   // seen end on (a girder, a purlin): its name over its section, or under it
      const up = Math.abs(dot(p.frame.u, v.U)) * p.profile.width / 2 + Math.abs(dot(p.frame.v, v.U)) * p.profile.depth / 2, c = a, name = (marks.partMark.get(p.id) || '') + ' ' + saidName(p);
      if (c[0] > v.win[0] && c[0] < v.win[1]) S.mark('mark', p.id, M(c), () => S.labelFree(name, [[X(c[0]), Y(c[1] + up) + 2, { align: 'center' }], [X(c[0]), Y(g.as === 'joistseat' ? Math.max(v.win[2], c[1] - up) : c[1] - up) - 4, { align: 'center' }], [X(c[0]), Y(v.win[3]) + 2, { align: 'center' }]]));
      continue;
    }
    const ks = [0, 1].flatMap((i) => [v.win[2 * i], v.win[2 * i + 1]].map((w) => (Math.abs(d[i]) > 1e-6 ? (w - a[i]) / d[i] : null))).filter((k) => k !== null && k > 0 && k < 1).map((k) => [a[0] + d[0] * k, a[1] + d[1] * k]).filter((q) => q[0] > v.win[0] - 1 && q[0] < v.win[1] + 1 && q[1] > v.win[2] - 1 && q[1] < v.win[3] + 1);
    if (!ks.length) continue;
    // beyond the cut: over it at the top, beside it on the right; on the left, over the member, clear of the dimensions
    const text = (marks.partMark.get(p.id) || '') + ' ' + saidName(p), [x1, y1] = [X(v.win[1]), Y(v.win[3])];
    const ends = ks.map(M), top = ends.find((q) => q[1] > y1 - 1), right = ends.find((q) => q[0] > x1 - 1), q = right && Math.abs(d[0]) > Math.abs(d[1]) ? right : top || right || ends[0];
    if (q !== right && q[1] < y1 - 1 && ends.length === 1 && Math.abs(d[0]) < 1 && (kindHas(g.conn, 'called') || g.as === 'capplate')) { S.mark('mark', p.id, q, () => S.labelFree(text, [[q[0] + Math.max(...g.parts.map((o) => (Math.abs(dot(o.frame.u, v.R)) * o.profile.width + Math.abs(dot(o.frame.v, v.R)) * o.profile.depth) / 2)) / n + 3, q[1] + 1, {}]])); continue; }   // the lower piece of a splice: beside it, its bolts are dimensioned below
    S.mark('mark', p.id, q, () => S.labelFree(text, q === right ? [[q[0] + 2, q[1] - 0.8, {}], [q[0] + 2, q[1] + 3, {}], [q[0] + 2, q[1] - 4.6, {}]] : q === top ? [[q[0], q[1] + 2.2, { align: 'center' }]] : g.as === 'mitre' && g.fieldWelds.some((w) => w.tip) ? [[q[0], Y(v.win[2]) - 4, { align: 'center' }]] : [[q[0], Math.min(y1 + 2, q[1] + p.profile.depth / 2 / n + 4.5 + 18 * Math.abs(d[1] / d[0])), {}], [q[0], Y(v.win[2]) - 4, {}]]));
  }
  if (g.as === 'bracing' && main) drawBracing(S, g, v, { X, Y, loc }, n, infos.get(g.conn.id), { STYLE, lenText, textBox, linesAt, boxesMeet: overlap, markOf: (p) => marks.partMark.get(p) || '', sizeH: dimStyle().h, ftin: dimStyle().units === 'ftin' });
  return { X, Y, loc, left, low };
}

const M2 = (r, q) => [r.X(q[0]), r.Y(q[1])];
/** The symbol of a flange's site weld: at the beam's end for one to the column (its bevel side), at the plate's end for one to a plate; none for a backing bar's, which the notes have. */
function flangeMark(S, g, r, w, v, turn = false) {
  const beam = g.parts.find((p) => w.between.includes(p.id) && p.type === 'beam'), plate = g.plates.find((p) => w.between.includes(p.id)); if (!beam) return;
  let at;
  if (w.zone) { const f = beam.frame, d = beam.profile.d / 2, up = w.zone * Math.sign(f.v[2] || 1), x = len(sub(beam.start, g.o)) < len(sub(beam.end, g.o)) ? 'start' : 'end', q = w.open && dot(w.open, f.v) * up < 0 ? d - beam.profile.tf : d; at = toWorld(f, endX(beam, x, 0, up * q), 0, up * q, beam.voff || 0); }
  else if (g.as === 'embed') { const x = len(sub(beam.start, g.o)) < len(sub(beam.end, g.o)) ? 'start' : 'end', d = beam.profile.d / 2; at = toWorld(beam.frame, endX(beam, x, 0, d), 0, d, beam.voff || 0); }   // all round the member: where its upper flange meets the plate
  else if (plate) { const far = worldCorners(plate).map((c) => [c, dot(sub(c, g.o), v.R) * Math.sign(dot(sub(mul(add(beam.start, beam.end), 0.5), g.o), v.R))]).sort((a, b) => b[1] - a[1] || b[0][2] - a[0][2]); at = far[0][0]; } else return;
  const q = r.loc(at), tip = [r.X(q[0]), r.Y(q[1])], low = q[1] < (v.win[2] + v.win[3]) / 2, dir = w.zone ? 1 : q[0] < 0 ? -1 : 1;
  S.mark('weld', weldId(w), tip, () => S.weldSymbol(tip, w.size, { hand: { ...weldFrom(w), field: true }, groove: shaped(w.groove), turn, dir, reach: 7, below: low }));
}

/** The symbol of a weld put in by hand on a view of a site detail, its line away from the middle of the view. */
function handMark(S, r, w, v) {
  const q = r.loc(handTip(w)), tip = [r.X(q[0]), r.Y(q[1])], dir = q[0] < (v.win[0] + v.win[1]) / 2 ? -1 : 1;
  S.mark('weld', weldId(w), tip, () => S.weldSymbol(tip, w.size, { ...weldLook(w), dir, reach: 7, below: q[1] < (v.win[2] + v.win[3]) / 2 }));
}

/** The symbols of site welds whose generator says where they are (`tip`, a point on the line): one for those that are alike and lie behind each other (or have the same `typ`), marked typical. */
function tipMarks(S, r, list, v, turn = false) {
  const by = new Map();
  for (const w of list) { const q = r.loc(w.tip), k = w.typ || [Math.round(r.X(q[0])), Math.round(r.Y(q[1])), w.kind, w.size].join('|'); (by.get(k) || by.set(k, []).get(k)).push([w, q]); }
  for (const l of by.values()) {
    if (l[0][0].typ) l.sort((a, b) => b[1][0] - a[1][0] || b[1][1] - a[1][1]);   // welds alike of one joint: one symbol, on the right or on top
    const [w, q] = l[0], tip = [r.X(q[0]), r.Y(q[1])], up = w.whereKey !== 'sj.weld.sp-web' && q[1] >= (v.win[2] + v.win[3]) / 2;   // a splice's web: under the view, over it are the flanges' symbol and the name
    S.mark('weld', weldId(w), tip, () => S.weldSymbol(tip, w.size, { hand: { ...weldFrom(w), field: true }, turn, dir: w.dir || (q[0] < (v.win[0] + v.win[1]) / 2 ? -1 : 1), reach: 7, below: !up, lift: Math.max(w.typ ? 5 : 0, Math.min(22, (up ? r.Y(v.win[3]) - tip[1] : tip[1] - r.Y(v.win[2])) - (w.whereKey === 'mitre.weld.web' ? 0 : 7))), ...(l.length > 1 ? { tail: t('sheet.weld.typ') } : {}) }));
  }
}

/** In what order they are drawn, D1 the first: braces on one gusset are a detail with much in it, so they come last. */
const fieldParts = (types) => [types.filter((g) => g.as !== 'bracing' && !isLarge(g)), types.filter(isLarge), types.filter((g) => g.as === 'bracing')];
/**
 * On a plan, beside each joint made on site at its level: the number of the detail that shows it. Put on after the sheet's content hash (`ref`), so an
 * issued plan does not show as changed for it. The view may have been moved on its sheet by then: S.views says where it is.
 */
function detailRefs(r, types) {
  const { S } = r, v = S.views.find((q) => q.id === 'plan'), from = S.items.length; if (!v || !r.band) return;
  S.inView('plan', () => fieldParts(types).flat().forEach((g, i) => {
    const name = 'D' + (i + 1), b = { bold: true }, spots = g.spots.filter((o) => o[2] >= r.band[0] && o[2] <= r.band[1]).map((o) => [v.ax + v.bx * o[0], v.ay + v.by * o[1]]);
    const round = ([x, y]) => [[x + 1.5, y + 1.5, b], [x - 1.5, y + 1.5, { ...b, align: 'right' }], [x + 1.5, y - 3.5, b], [x - 1.5, y - 3.5, { ...b, align: 'right' }]];
    const put = (at) => {
      const lists = [S.items, S.taken, S.labels], had = lists.map((l) => l.length); S.labelFree(name, round(at), 2, [at]);
      const box = S.taken.slice(had[1]).find((q) => !q.leader), free = !S.taken.slice(0, had[1]).some((q) => overlap(q, box)); if (!free) lists.forEach((l, k) => { l.length = had[k]; });
      return free;
    };
    if (!spots.length || spots.map(put).some(Boolean)) return;   // never over a word or a sign
    // no joint of the plan has room for this one: once, where it covers least
    const over = ([x, y, o]) => { const q = textBox(name, x, y, 2, o); return S.taken.reduce((n, t) => n + Math.max(0, Math.min(q.x1, t.x1) - Math.max(q.x0, t.x0)) * Math.max(0, Math.min(q.y1, t.y1) - Math.max(q.y0, t.y0)), 0); };
    const [x, y, o] = spots.flatMap(round).flatMap(([x, y, o]) => [0, 1, -1, 2, -2].flatMap((i) => [0, 1, -1, 2, -2].map((j) => [x + i, y + j, o]))).map((q) => [over(q), q]).reduce((a, q) => (q[0] < a[0] ? q : a))[1]; S.label(name, x, y, 2, o);
  }));
  for (const it of S.items.slice(from)) it.ref = true;
}

/** The field connections, one detail of each kind, as many to a sheet as fit. */
export function fieldSheets(state, built, marks, types = fieldTypes(state, built, marks)) {
  if (!types.length) return [];
  const aw = AREA.x1 - AREA.x0, ah = AREA.y1 - AREA.y0, COLS = Math.max(1, Math.floor(aw / 180)), ROWS = Math.max(1, Math.floor(ah / (ah > 300 ? 120 : 100)));
  const [many, one, big] = fieldParts(types), wideCols = Math.max(1, Math.floor(aw / 190)), wideRows = Math.max(1, Math.floor(ah / 190)), out = [];
  const plan = [[many, COLS, ROWS], [one, Math.max(1, Math.floor(aw / 380)), wideRows], [big, wideCols, wideRows]].flatMap(([l, c, r], i) => Array.from({ length: Math.ceil(l.length / (c * r)) }, (_, k) => ({ large: i > 0, cols: c, rows: r, from: [0, many.length, many.length + one.length][i] + k * c * r, mine: l.slice(k * c * r, (k + 1) * c * r) }))), pages = plan.length;
  for (let k = 0; k < pages; k++) {
    const { large, cols, rows, from, mine } = plan[k], cw = aw / cols, ch = ah / rows;
    const S = sheetBuilder(), scales = new Set(), title = t('sheet.field.title') + (pages > 1 ? ' ' + (k + 1) + ' / ' + pages : '');
    frameOfSheet(S);
    S.T(title, AREA.x0 + 2, AREA.y1 + 8, 3.5, { bold: true });
    S.T(t(types.some((g) => g.shopWelds.length) ? 'sheet.field.sub.moment' : 'sheet.field.sub') + (types.some((g) => g.type === 'bolted') ? ' ' + t('sheet.field.alike') : ''), AREA.x0 + 2, AREA.y1 + 3.5, 2);
    mine.forEach((g, i) => {
      const x0 = AREA.x0 + (i % cols) * cw, y1 = AREA.y1 - 2 - Math.floor(i / cols) * ch, views = [g.main, g.side].filter(Boolean);
      const notes = [];
      const bolts = new Map();
      for (const b of g.bolts) if (!b.shop) { const q = [b.d, boltLen(b), b.grade, b.tight || 0].join('|'); bolts.set(q, (bolts.get(q) || 0) + 1); }
      for (const [q, n] of bolts) { const [d, length, grade, tight] = q.split('|'); notes.push(t('sheet.loose.bolt', { n, d: sizeText(+d), length, grade }) + (+tight ? '  ' + tightWord(+tight) : '')); }
      const holes = slotWords(g.conn, built, marks, sizeText); notes.push(...holes);
      notes.push(...fieldZoneNote(g));
      const flanges = g.as === 'moment' || g.as === 'beamplate' || g.as === 'embed';   // the site welds of flanges say what they are and where
      if (flanges) for (const s of new Set(g.fieldWelds.filter((w) => !w.hand).map((w) => t('sheet.field.site', { weld: weldWords(w, marks) })))) notes.push(s);
      else if (!isLarge(g)) for (const size of new Set(g.fieldWelds.filter((w) => !w.hand && !w.tip).map((w) => w.size))) notes.push(t(size ? 'sheet.field.weld' : 'sheet.field.weld.pending', { size: wsz(size) }));
      for (const s of new Set(g.fieldWelds.filter((w) => w.hand).map((w) => t('sheet.field.hand', { weld: weldWords(w, marks) })))) notes.push(s);
      for (const s of new Set(g.fieldWelds.filter((w) => w.tip).map((w) => t('sheet.field.hand', { weld: weldWords(w, marks) })))) notes.push(s);
      for (const s of new Set(g.fieldWelds.filter((w) => w.groove?.step).map((w) => t('sheet.weld.step', { s: lenText(w.groove.step), where: whereOf(w).toLowerCase() })))) notes.push(s);
      for (const s of new Set(g.shopWelds.map((w) => t('sheet.field.shop', { weld: weldWords(w, marks) })))) notes.push(s);
      if (g.as === 'bracing') notes.push(...bracingNotes(built.infos.get(g.conn.id), sizeText, (id) => marks.partMark.get(id) || ''));
      const slope = built.infos.get(g.conn.id)?.slope;
      if (slope > 0.06) notes.push(t('sheet.field.slope', { angle: String(Math.round(slope * 10) / 10), rise: fmt(Math.tan(slope * Math.PI / 180) * 1000) }));
      const pl = new Map();
      const on = built.infos.get(g.conn.id)?.on;
      if (g.as === 'turnbuckle') notes.push(t('tierod.sheet.gap', { gap: lenText(built.infos.get(g.conn.id).gap) }), t('tierod.sheet.left-bar', { mark: marks.partMark.get(g.conn.b) || '' }));
      if (on) notes.push(t('sj.field.on', { mark: marks.partMark.get(on) || '' }));
      for (const p of g.plates) if (p.id !== on && !p.within) { const m = marks.partMark.get(p.id) + '  ' + plateText(p.profileName) + (p.bought ? '' : ' x ' + lenText(p.length)) + '  ' + p.material; pl.set(m, (pl.get(m) || 0) + 1); }
      for (const [m, n] of pl) notes.push(n + ' × ' + m);
      for (const s of new Set(g.plates.filter((p) => p.tells).map((p) => marks.partMark.get(p.id) + ': ' + goesWhere(p.tells)))) notes.push(s);
      const stack = g.as === 'bracing' && views.length > 1 && g.conn.layout !== 'mid', sum = (l) => l.reduce((a, b) => a + b, 0);   // a section seen from over it goes under the view
      const wide = (stack ? (l) => Math.max(...l) : sum)(views.map((v) => v.win[1] - v.win[0])), high = (stack ? sum : (l) => Math.max(...l))(views.map((v) => v.win[3] - v.win[2])), between = stack ? 30 : 0;
      const full = isLarge(g), round = full ? [60, 44] : [0, 0], extra = holes.length + (g.plates.some((p) => /\.shim\d$/.test(p.id)) ? 3 : 0) + g.fieldWelds.filter((w) => w.groove?.step).length, [few, all] = full ? [24, 24] : large ? [11, 11] : g.type === 'flangeweld' ? [10, 10] : g.shopWelds.length ? [7, 8] : [5, 12];
      const most = extra + (all > few && notes.length > extra + few && asLater() ? all : few), foot = 3.4 * Math.min(most, notes.length) + 5, n = sheetScale('views', (full ? [...SCALES, 15].sort((a, b) => a - b) : SCALES).find((q) => wide / q <= cw - 10 - round[0] - 18 * (stack ? 2 : views.length) - (g.as === 'capplate' ? 20 : 0) && high / q <= ch - 26 - round[1] - foot - between) || SCALES[SCALES.length - 1]);
      scales.add(n);
      const name = 'D' + (from + i + 1), where = g.places.map((p) => (p.b === undefined ? p.a : p.a + '–' + p.b) + (p.n > 1 ? ' ×' + p.n : ''));
      let list = '', shown = 0;
      for (const w of where) { const next = list + (shown ? ', ' : '') + w; if (shown && textWidth(next, 2.1) > cw - 60) break; list = next; shown++; }
      if (shown < where.length) list += ' ' + t('sheet.field.more', { n: where.length - shown });
      S.as('cut', () => { S.C([x0 + 6, y1 - 4.5], 4, { w: 0.35 }); S.T(name, x0 + 6, y1 - 5.4, 2.6, { bold: true, align: 'center' }); });
      S.T((built.infos?.get(g.conn.id)?.name || t('sheet.field.' + (kindHas(g.conn, 'called') || g.type))) + '  ' + ratio(n), x0 + 12, y1 - 4, 3, { bold: true });
      S.T(t('sheet.field.places', { n: g.count }) + ': ' + list, x0 + 12, y1 - 8, 2.1);
      let x = x0 + 4;
      const spare = Math.max(0, cw - 8 - 18 * views.length - wide / n), names = views.length > 1 ? Math.min(spare + 9, Math.max(...g.parts.map((p) => textWidth((marks.partMark.get(p.id) || '') + ' ' + p.profileName, 2.2)))) : 0;   // room for the member's name between the views
      const free = (cw - 8 - 18 * views.length - wide / n - names) / (views.length + 1), cy = y1 - 13 - (ch - 26 - foot) / 2;
      let down = cy + (high / n + between) / 2;
      views.forEach((v, j) => {
        if (stack) x = x0 + (cw - (views[0].win[1] - views[0].win[0]) / n) / 2; else x += free + 16;
        const vw = 'field:' + name + ':' + j;
        S.toView(vw);
        // stacked, what is one over the other in the joint is so on the paper
        const tall = (q) => (q.win[3] - q.win[2]) / n, shift = (q) => ((q.win[0] + q.win[1]) - (views[0].win[0] + views[0].win[1])) / 2 / n;
        const w = ((stack ? views[0] : v).win[1] - (stack ? views[0] : v).win[0]) / n, at = stack ? down - tall(v) / 2 : cy, r = detailView(S, g, v, x + w / 2 + (stack ? shift(v) : 0), at, n, marks, j === 0, vw, built.infos);
        if (j && v.cut) S.T(t('sheet.field.section'), x + w / 2, at + (v.win[3] - v.win[2]) / 2 / n + 2, 2.1, { align: 'center', bold: true });
        else if (j) S.T(t(v.N[2] > 0.9999 ? 'sheet.view.top' : 'sheet.view.normal'), x + w / 2, cy + (v.win[3] - v.win[2]) / 2 / n + 2, 2.1, { align: 'center', bold: true });
        if (!j && full) { const out0 = detailWelds(KIT, S, g, r, v, { view: vw, x0: x0 + 3, x1: x + w + free + 24, y0: y1 - ch + 4 + foot, y1: y1 - 11, typ: said('typ') ? MODEL.state : null }); if (out0) notes.push(t('sheet.field.no-room', { n: out0 })); }
        if (!j && !full) tipMarks(S, r, g.fieldWelds.filter((w) => w.tip), v, fieldZoneNote(g).length > 0);
        if (!j && !full) for (const wd of g.fieldWelds.filter((w) => !w.tip)) {   // the arrow on the plate's edge where the brace runs over it
          if (wd.hand) { handMark(S, r, wd, v); continue; }
          if (flanges) { flangeMark(S, g, r, wd, v, fieldZoneNote(g).length > 0); continue; }
          if (g.as === 'bracing') {
            const at = bracingWeldTip(wd, g, r, built.infos.get(g.conn.id)); if (!at) continue;
            const tip = [r.X(at.tip[0]), r.Y(at.tip[1])]; S.mark('weld', weldId(wd), tip, () => {
              const spot = (d, u, w) => ({ x0: tip[0] + d * w + Math.min(0, d * 14) - 0.5, x1: tip[0] + d * w + Math.max(0, d * 14) + 0.5, y0: tip[1] + u - 3.4, y1: tip[1] + u + 6 }), free = [at.dir, -at.dir].flatMap((d) => [9, 14, 19, 25, -12, -17, -23].flatMap((u) => [7, 12, 18, 26].map((w) => [d, u, w]))).sort((p, q) => Math.hypot(p[1], p[2]) - Math.hypot(q[1], q[2])).filter((c) => S.open(spot(...c)));
              fieldWeld(S, tip, wd.size, ...(free.find(([d, u, w]) => [0.8, -2.6].every((h) => !linesAt(S, 'MMMM', tip[0] + d * w + Math.min(0, d * 14) + 3.2, tip[1] + u + h, 2))) || free[0] || [at.dir]));
            }); continue;
          }
          const brace = g.parts.find((p) => wd.between.includes(p.id)), plate = g.plates.find((p) => wd.between.includes(p.id));
          if (!brace || !plate) continue;
          const e = [brace.start, brace.end].sort((a, b) => len(sub(a, g.o)) - len(sub(b, g.o)))[0], q = r.loc(e), side = brace.profile.depth / 2, dir = r.loc(add(brace.frame.o, mul(brace.frame.x, brace.length)));
          const b0 = r.loc(brace.frame.o), L = Math.hypot(dir[0] - b0[0], dir[1] - b0[1]) || 1, nrm = [-(dir[1] - b0[1]) / L, (dir[0] - b0[0]) / L], sg = nrm[1] >= 0 ? 1 : -1;
          const far = len(sub(brace.start, g.o)) < len(sub(brace.end, g.o)) ? 1 : -1, along = [(dir[0] - b0[0]) / L * far * 40, (dir[1] - b0[1]) / L * far * 40];
          const tip = [r.X(q[0] + along[0] + sg * nrm[0] * side), r.Y(q[1] + along[1] + sg * nrm[1] * side)];
          S.mark('weld', weldId(wd), tip, () => fieldWeld(S, tip, wd.size, nrm[0] * sg <= 0 ? -1 : 1));
        }
        if (!j && !full) {   // the shop welds that hold a moment connection: at the top flange plate (typical of the two) and at the plate on the web
          const face = (p) => worldCorners(p).map(r.loc).filter((q, _, all) => Math.abs(dot(p.frame.v, v.U)) < 0.9 || q[0] < Math.min(...all.map((c) => c[0])) + p.profile.t).reduce((m, q) => [Math.min(m[0], q[0]), Math.max(m[1], q[1]), Math.min(m[2], q[1])], [Infinity, -Infinity, Infinity]);
          // at a column's web the symbols stay clear of the line of its flange tips
          const col = g.parts.find((p) => p.type === 'column' && Math.abs(dot(p.frame.u, v.R)) > 0.7), tips = (ex, d) => (col ? Math.abs(r.X(r.loc(col.frame.o)[0] + d * col.profile.bf / 2) - r.X(ex)) : 0);
          // beside a column's flange, the figures stand between its two flanges or past the far one, not on its lines: from 5 to 11 mm after the leader
          const clear = (ex) => { const C = g.parts.find((p) => p.type === 'column' && p.profile.kind === 'I' && Math.abs(dot(p.frame.v, v.R)) > 0.7); if (!C) return 0; const D = Math.abs(r.X(r.loc(C.frame.o)[0] - C.profile.d / 2) - r.X(ex)), T = C.profile.tf * Math.abs(r.X(1) - r.X(0)); return D - T > 16.6 || D < 9.8 ? 0 : D - 4.4; };
          for (const wd of g.shopWelds) {
            if (wd.hand) { handMark(S, r, wd, v); continue; }
            if (g.as === 'beamplate') {   // the lower plates at the girder's web: one for the two
              if (wd !== g.shopWelds[g.shopWelds.length - 1]) continue;
              const tip = M2(r, worldCorners(g.plates.find((q) => wd.between.includes(q.id))).map(r.loc).sort((a, b) => Math.abs(a[0]) - Math.abs(b[0]) || a[1] - b[1])[0]);
              S.mark('weld', weldId(wd), tip, () => S.weldSymbol(tip, wd.size, { ...weldLook(wd), tail: t('sheet.weld.typ'), dir: 1, reach: 9, below: true })); continue;
            }
            const p = g.plates.find((q) => wd.between.includes(q.id)), flat = p && Math.abs(dot(p.frame.v, v.U)) > 0.9, [ex, hi, lo] = p ? face(p) : [];
            if (!p || flat && hi < 0) continue;
            const tip = [r.X(ex), r.Y(flat ? hi : (hi + lo) / 2)];
            S.mark('weld', weldId(wd), tip, () => { if (flat) S.weldSymbol(tip, wd.size, { ...weldLook(wd), tail: t('sheet.weld.typ'), lift: Math.min(15, Math.max(0, r.Y(Math.max(...worldCorners(p).map((q) => r.loc(q)[1]))) - r.Y(hi))), reach: Math.max(5, tips(ex, 1) + 1), dir: 1 }); else S.weldSymbol(tip, wd.size, { ...weldLook(wd), reach: wd.size ? Math.max(5, tips(ex, -1) - 4.7, clear(ex)) : 5, dir: -1 }); });
          }
        }
        if (!j) fieldZone(S, r, v, g);
        down -= tall(v) + between;
        x += w + (j ? 0 : names);
      });
      S.toView(null);
      let y = y1 - ch + 4 + foot - 5;
      notes.slice(0, most).forEach((s, j) => { S.T(s, x0 + 4, y, 2.1); y -= 3.4; if (j === most - 1 && notes.length > most) S.T('…', x0 + 4, y + 1, 2.1); });
    });
    out.push({ id: 'field:' + (k + 1), kind: 'field', title, scale: scales.size === 1 ? ratio([...scales][0]) : t('sheet.field.scales'), S, sortKey: k, field: mine.map((g) => ({ type: g.type, count: g.count, places: g.places })) });
  }
  return out;
}

// ---------------------------------------------------------------------------------------------
// Anchor bolt plan (0.4 D18)

const DIAG_ROOM = 24;   // mm on the paper: a bay's diagonals are drawn from this length up, so their figure fits beside the marks

/**
 * The diagonals a layout is squared with: { bays: [{ x0, y0, x1, y1, d }], overall: { from, to, d } }, from and to
 * naming opposite corners as A/1; null with fewer than two grids each way. Grids are square to each other, so the
 * two diagonals of a bay are the same length: one figure says both.
 */
export function anchorDiagonals(grids) {
  const byAt = (list) => [...list].sort((a, b) => a.at - b.at), gx = byAt(grids.x), gy = byAt(grids.y);
  if (gx.length < 2 || gy.length < 2) return null;
  const bays = [];
  for (let i = 1; i < gx.length; i++) for (let j = 1; j < gy.length; j++) {
    const [x0, x1, y0, y1] = [gx[i - 1].at, gx[i].at, gy[j - 1].at, gy[j].at];
    if (x1 - x0 > 0.5 && y1 - y0 > 0.5) bays.push({ x0, y0, x1, y1, d: Math.hypot(x1 - x0, y1 - y0) });
  }
  const [a, b, c, d] = [gx[0], gx[gx.length - 1], gy[0], gy[gy.length - 1]];
  return { bays, overall: { from: c.label + '/' + a.label, to: d.label + '/' + b.label, d: Math.hypot(b.at - a.at, d.at - c.at) } };
}

/**
 * The anchor bolt plan: every base plate in plan with its column's section and its rods, the grids with chained
 * dimensions, a typical detail per rod pattern at a larger scale (rod spacing, edge distances, the column's center
 * lines), and two schedules: anchor rods by mark (quantity, diameter, length, projection above the plate, embedment,
 * grade) and base plates by grid (plate mark and size, pattern, rods, top of plate). Rod groups are set out from the
 * grid intersection their column stands on; a group off it says by how much. Each bay carries its diagonals, drawn
 * and figured where there is room, and a note gives the one from corner to corner: equal diagonals mean a square
 * layout. Null when there are no base plates.
 */
export function anchorSheet(state, built, marks, i) {
  const plateRing = (g) => { if (!g.S.round) return hull(boxCorners(g.plate).map((w) => [w[0], w[1]])); const F = footOf(state, g.c, g.col.voff); return Array.from({ length: 48 }, (_, k) => [F.p[0] + Math.cos(k * Math.PI / 24) * g.S.length / 2, F.p[1] + Math.sin(k * Math.PI / 24) * g.S.length / 2]); };
  const conns = state.connections.filter((c) => c.type === 'baseplate');
  const groups = [];
  for (const c of conns) {
    const plate = built.byId.get(c.id + '.plate'), col = built.byId.get(c.column);
    const rods = built.bolts.filter((b) => b.conn === c.id && b.kind === 'ANCHORBOLT');
    if (!plate || !col || !rods.length) continue;
    const p = c.params, all = allParams(c), S0 = plateSize(all), pit = built.footings.flatMap((f) => f.pockets || []).find((Q) => Q.conn === c.id), pocket = pit ? all.lugPocket : 0;
    groups.push({ c, plate, col, rods, all, S: S0, at: rodPlaces(c), more: !fourRods(c) || S0.round || !!c.extra?.holes || pocket > 0 || all.level > 0 || all.washerWeld > 0 || !!c.design?.anc, pit, said: anchorWords(state, c, col.voff, t, lenText), lug: all.lugD > 0 ? [all.lugW + 2 * pocket, all.lugT + 2 * pocket, all.lugTurn, pocket ? pit.top - pit.bottom : 0] : [], p, top: Math.max(...rods.map((r) => r.head[2])) - p.projection });
  }
  for (const c of state.connections) { const g = footGroup(state, built, c); if (g) groups.push(g); }   // made with a connection of the user's
  if (!groups.length) return null;
  // marks: rods by (diameter, length, projection, embedment, grade); patterns by (sx, sy, plate size, rods)
  const rodKey = (g) => [g.p.rodD, g.rods[0].length, g.p.projection, g.p.embed, g.p.grade].join('|');
  // rods where they are: other than two and two at sx, sy, or on a plate with more to it, by their own places
  const evenly = (v) => (state.moreGrids ? Math.round(v * 1000) / 1000 : v);   // on a turned line two equal plates can differ in the last digits
  const patKey = (g) => (g.more ? [g.at.map((q) => q.join()).sort().join(' '), g.S.round ? 'round' : '', JSON.stringify(g.c.extra?.holes || []), g.lug.map((v) => Math.round(v * 10) / 10).join(), [g.all.rodPattern === 3 ? [g.all.rodCircle, g.all.rodTurn] : 0, g.all.level, g.all.level === 2 ? g.all.levelT : 0, g.all.washerWeld].join(), ...(g.said?.length ? [g.said.join('|')] : [])] : [g.p.sx, g.p.sy]).concat([g.plate.profileName, evenly(g.plate.length), g.rods.length, g.p.hole, ...slotKey(g.c)]).join('|');
  /** What a pattern's figure does not say by itself, a line each. */
  const wordsOf = (g) => {
    const a = g.all, held = built.bolts.some((b) => b.conn === g.c.id && b.level > 0), set = built.byId.get(g.c.id + '.set'), weld = built.welds.find((w) => w.conn === g.c.id && w.whereKey === 'base.weld.washer'), holes = g.c.extra?.holes;
    return [...(a.rodPattern === 3 ? [t('base.sheet.circle', { n: g.rods.length, d: lenText(a.rodCircle), a: String(Math.round(a.rodTurn * 10) / 10) })] : []),
      ...(holes ? [t('base.sheet.holes', { n: holes.length, d: [...new Set(holes.map((h) => lenText(h.d)))].join(', ') })] : []),
      ...(g.pit ? [t('base.sheet.pocket', { w: lenText(g.lug[0]), t: lenText(g.lug[1]), d: lenText(g.lug[3]) })] : g.lug.length && g.more ? [t('base.sheet.lug', { w: lenText(g.lug[0]), t: lenText(g.lug[1]), d: lenText(a.lugD) })] : []),
      ...(held ? [t('base.sheet.level')] : []), ...(set ? [t('base.sheet.set', { mark: marks.partMark.get(set.id) || '', size: plateText(set.profileName) + ' x ' + lenText(set.length) })] : []), ...(weld ? [t('base.sheet.washer-weld', { size: wsz(weld.size) })] : []), ...(g.said || [])];
  };
  /** Which way x of a pattern with its own places points on the plan, where it is not to the right. */
  const turnedTo = (g) => { const v = footOf(state, g.c).v, a = Math.round((Math.atan2(v[1], v[0]) * 180 / Math.PI + 360) * 10) / 10 % 360; return g.more && a ? '  ' + t('base.sheet.x-at', { a: String(a) }) : ''; };
  // with grids that are turned to each other: which grid line each plate's x runs along, x being to the right on its pattern's figure
  const ways = !!state.moreGrids?.length, wayOf = (g) => {
    const G = gridFor(state, g.col.start, g.col.end), F = footOf(state, g.c), near = (d) => linesOf(G).filter((l) => l.kind === 'line' && Math.abs(l.d[0] * d[1] - l.d[1] * d[0]) < 1e-3).map((l) => { const p = [g.col.start[0] - l.o[0], g.col.start[1] - l.o[1]]; return [Math.abs(p[0] * l.d[1] - p[1] * l.d[0]) + (l.ray && p[0] * l.d[0] + p[1] * l.d[1] < 0 ? 1 : 0), l.say]; }).sort((a, b) => a[0] - b[0])[0];
    const x = near(F.v), y = near(F.u), a = Math.round((Math.atan2(F.v[1], F.v[0]) * 180 / Math.PI + 360) * 10) / 10 % 360;
    return x || y ? t(x ? 'base.sheet.x-line' : 'base.sheet.y-line', { line: (x || y)[1] }) + (g.more && a ? ' (' + a + '°)' : '') : t('base.sheet.x-at', { a: String(a) });
  };
  const rodMark = new Map(), patMark = new Map();
  for (const g of groups) { if (!rodMark.has(rodKey(g))) rodMark.set(rodKey(g), 'R' + (rodMark.size + 1)); if (!patMark.has(patKey(g))) patMark.set(patKey(g), 'BP' + (patMark.size + 1)); }
  const gx = state.grids.x, gy = state.grids.y, lowest = state.levels.reduce((a, b) => (b.z < a.z ? b : a), state.levels[0]);
  const near = (list, v) => list.reduce((b, g) => (!b || Math.abs(g.at - v) < Math.abs(b.at - v) ? g : b), null);
  const several = gridsOn(state, state.levels), used = several?.filter((G) => G.main ? standsOn(G, lowest.name) || groups.some((g) => gridFor(state, g.col.start, g.col.end).main) : standsOn(G, lowest.name) || groups.some((g) => gridFor(state, g.col.start, g.col.end).id === G.id));   // grid-draw.js: those of the ground floor, and those a plate stands in
  const where = (g) => { if (state.moreGrids?.length) return placeOf(state, g.col.start, g.col.end); const x = near(gx, g.col.start[0]), y = near(gy, g.col.start[1]); return x && y && Math.abs(x.at - g.col.start[0]) < 0.5 && Math.abs(y.at - g.col.start[1]) < 0.5 ? y.label + '/' + x.label : '(' + lenText(g.col.start[0]) + ', ' + lenText(g.col.start[1]) + ')'; };

  const S = sheetBuilder();
  frameOfSheet(S);
  // tables on the right, the plan in what is left of the drawing area
  const rodRows = [[t('dwg.anchor.col.mark'), t('dwg.anchor.col.qty'), t('dwg.anchor.col.dia'), t('dwg.anchor.col.length'), t('dwg.anchor.col.proj'), t('dwg.anchor.col.embed'), t('dwg.anchor.col.grade')]];
  for (const [k, m] of rodMark) { const [d, len, pr, em, gr] = k.split('|'); rodRows.push([m, String(groups.filter((g) => rodKey(g) === k).reduce((t, g) => t + g.rods.length, 0)), ...[d, len, pr, em].map((v) => (v === '' || !Number.isFinite(+v) ? v : sizeText(+v))), gr]); }
  const grouted = groups.some((g) => g.all.grout > 0), sgn = (z) => (z >= 0 ? '+' : '') + lenText(z);
  const bpRows = [[t('dwg.anchor.col.grid'), t('dwg.anchor.col.column'), t('dwg.anchor.col.pattern'), ...(ways ? [t('dwg.anchor.col.way')] : []), t('dwg.anchor.col.plate'), t('dwg.anchor.col.rods'), t('dwg.anchor.col.top'), ...(grouted ? [t('dwg.anchor.col.grout'), t('dwg.anchor.col.concrete')] : [])]];
  for (const g of [...groups].sort((a, b) => where(a).localeCompare(where(b), 'en', { numeric: true }))) bpRows.push([where(g), marks.asmMark.get(marks.asmOf.get(g.col.id)) || '', ...(ways ? [patMark.get(patKey(g)), wayOf(g)] : [patMark.get(patKey(g)) + turnedTo(g)]), plateText(g.plate.profileName) + ' x ' + lenText(g.plate.length), g.rods.length + ' ' + rodMark.get(rodKey(g)), sgn(g.top), ...(grouted ? [lenText(g.all.grout || 0), sgn(g.top - g.plate.profile.t - (g.all.grout || 0))] : [])]);
  const colW = (rows) => rows[0].map((_, c) => Math.max(...rows.map((r) => textWidth(r[c], 2.2, true))) + 3);
  const wR = colW(rodRows), wB = colW(bpRows);
  const tableW = Math.max(wR.reduce((a, b) => a + b, 0), wB.reduce((a, b) => a + b, 0));
  const right = AREA.x1, tx0 = right - Math.max(tableW, 70);
  const drawTable = (rows, widths, title, y) => {
    S.T(title, tx0, y, 2.8, { bold: true });
    y -= 5;
    rows.forEach((r, ri) => {
      let x = tx0;
      r.forEach((c, ci) => { S.T(c, x, y, 2.2, { bold: ri === 0 }); x += widths[ci]; });
      if (ri === 0) S.P([[tx0, y - 1.3], [tx0 + widths.reduce((a, b) => a + b, 0), y - 1.3]], STYLE.thin);
      y -= 4.4;
    });
    return y - 4;
  };
  let ty = AREA.y1 - 2;
  // typical pattern details, then the schedules
  // pattern details get what the schedules leave (at most 70 mm tall each, none under 30)
  const turned = used ? used.map((G) => ({ G, ...bayDiagonals(G) })).filter((q) => q.bays) : null;
  const diags = used ? null : anchorDiagonals(state.grids);
  const tablesH = (rodRows.length + bpRows.length) * 4.4 + 2 * 9 + (diags ? 16.4 : turned?.length ? 13.2 + turned.length * 3.2 : 10);   // the notes under them: two lines, four with diagonals
  const detW = Math.max(tableW, 70), detH = Math.min(70, (AREA.y1 - AREA.y0 - 6 - tablesH) / patMark.size - 10);
  /** One pattern's detail, its heading at (tx0, ty), in a room detW × detH. */
  const pattern = (S, k, pm, tx0, ty, detW, detH) => {
    const g = groups.find((x) => patKey(x) === k), shapes = ways ? [...new Set(groups.filter((x) => patKey(x) === k).map((x) => nameOf(x.col)))] : [], says = [...(g.more ? wordsOf(g) : []), ...(shapes.length > 1 ? [t('base.sheet.shapes', { drawn: plateText(nameOf(g.col)), more: shapes.filter((n) => n !== nameOf(g.col)).map(plateText).join(', ') })] : [])].flatMap((s) => wrapped(s, detW, 2.1)), put = g.more ? g.c.extra?.holes || [] : [];
    const down = Math.max(0, says.length - 1) * 3; detH -= down;
    const cx = tx0 + detW / 2, cy = ty - 6 - down - detH / 2;
    const F = footOf(state, g.c, g.col.voff);
    const cc = [g.col.start[0], g.col.start[1]];
    // a column turned to neither axis: its own pattern is drawn square to the sheet, so that every figure is one along the plate
    const at = Math.atan2(F.v[1], F.v[0]), skew = ways ? (Math.abs(at) > 1e-6 ? at : 0) : g.more && Math.abs(Math.sin(2 * at)) > 1e-4 ? at : 0, [co, si] = [Math.cos(skew), Math.sin(skew)];
    const sq = skew ? ([x, y]) => [cc[0] + (x - cc[0]) * co + (y - cc[1]) * si, cc[1] - (x - cc[0]) * si + (y - cc[1]) * co] : (w) => w;
    const pl = plateRing(g).map(sq), W = (x, y) => sq([F.p[0] + F.v[0] * x + F.u[0] * y, F.p[1] + F.v[1] * x + F.u[1] * y]), rods = g.rods.map((r) => sq(r.head));
    const ext = Math.max(...pl.map((q) => Math.max(Math.abs(q[0] - cc[0]), Math.abs(q[1] - cc[1])))) * 2 + 60;
    const n = sheetScale('details', pickScale(ext, Math.min(detW, detH) - (put.length ? 28 : 14)));
    const D = ([x, y]) => [cx + (x - cc[0]) / n, cy + (y - cc[1]) / n], P0 = D([Math.min(...pl.map((q) => q[0])), Math.min(...pl.map((q) => q[1]))]), P1 = D([Math.max(...pl.map((q) => q[0])), Math.max(...pl.map((q) => q[1]))]);
    S.toView('bp:' + pm);
    S.view('bp:' + pm, skew ? (x) => cx + x / n : (x) => D([x, 0])[0], skew ? (y) => cy + y / n : (y) => D([0, y])[1], [...P0, ...P1], { o: skew ? [...cc, 0] : [0, 0, 0], ...VIEW_DIR.plan(), ...(skew ? { R: [co, si, 0], U: [-si, co, 0] } : {}), space: 'world', ids: [g.plate.id, g.col.id] });
    S.P(pl.map(D), { ...STYLE.outline, closed: true });
    for (const loop of g.col.profile.loops) S.P(loop.map(([u, v]) => { const w = toWorld(g.col.frame, 0, u, v, g.col.voff); return D(sq([w[0], w[1]])); }), { ...STYLE.thin, closed: true });
    const half = ext / 2 / n;
    S.P([[cx - half, cy], [cx + half, cy]], STYLE.center); S.P([[cx, cy - half], [cx, cy + half]], STYLE.center);
    const typed = g.more && g.all.rodPattern === 4, xs = uniq([...rods.map((r) => r[0]), ...(typed ? [cc[0]] : [])]), ys = uniq([...rods.map((r) => r[1]), ...(typed ? [cc[1]] : [])]);   // rods typed one by one: from the column's middle
    for (const r of rods) { const q = D(r); S.C(q, Math.max(0.5, g.p.rodD / 2 / n), { w: 0.3, hole: { d: g.p.rodD, rod: true } }); }
    for (const h of g.c.extra?.holes || []) S.C(D(W(h.x, h.y)), Math.max(0.5, h.d / 2 / n), { ...STYLE.thin, hole: { d: h.d } });
    if (g.more && g.lug.length) { const [w, th, turned] = g.lug, [a, b] = turned ? [th / 2, w / 2] : [w / 2, th / 2]; S.P([[a, b], [-a, b], [-a, -b], [a, -b]].map(([x, y]) => D(W(x, y))), { ...STYLE.hidden, closed: true }); }
    const ring = g.all.rodPattern === 3;
    if (ring) { const o = D(W(0, 0)), a = g.all.rodTurn * Math.PI / 180, far = g.all.rodCircle / 2; S.C(o, far / n, STYLE.center); S.P([o, D(W(Math.cos(a) * far, Math.sin(a) * far))], STYLE.thin); }   // to the first rod
    const aside = put.length ? 1.8 : 0;   // clear of the grout holes' middle line
    if (g.more || ways) for (const [w, q] of [['x', W(1, 0)], ['y', W(0, 1)]]) {   // which way the places are counted
      const o = D(W(0, 0)), e = D(q), l = Math.hypot(e[0] - o[0], e[1] - o[1]), r = half + 2.2; S.T(w, cx + (e[0] - o[0]) / l * r - (Math.abs(e[1] - o[1]) > Math.abs(e[0] - o[0]) ? aside : 0), cy + (e[1] - o[1]) / l * r - 0.8 + (Math.abs(e[1] - o[1]) > Math.abs(e[0] - o[0]) ? 0 : aside), 2.1, { align: 'center' });
    }
    const px = pl.map((q) => q[0]), py = pl.map((q) => q[1]);
    S.chainH(uniq([Math.min(...px), ...(ring ? [] : xs), Math.max(...px)]), (v) => D([v, 0])[0], cy - half - 3, D([0, Math.min(...py)])[1] - 1, -5, 'anchor');
    S.chainV(uniq([Math.min(...py), ...(ring ? [] : ys), Math.max(...py)]), (v) => D([0, v])[1], cx - half - 3, D([Math.min(...px), 0])[0] - 1, -5, 'anchor');
    if (put.length) {   // the grout holes from the column's middle, across the plate from the rods', so that no line runs through a figure
      const hs = put.map((h) => W(h.x, h.y)), o = W(0, 0);
      S.chainH(uniq([o[0], ...hs.map((h) => h[0])]), (v) => D([v, 0])[0], cy + half + 6, D([0, Math.max(...py)])[1] + 1, 5, 'anchor');
      S.chainV(uniq([o[1], ...hs.map((h) => h[1])]), (v) => D([0, v])[1], cx + half + 6, D([Math.max(...px), 0])[0] + 1, 5, 'anchor');
    }
    S.T(pm + '  ' + ratio(n), tx0, ty, 2.6, { bold: true });
    const long = rodSlots(g.all, lenText);
    if (long) for (const h of g.plate.holes) if (h.slot) { const [c, s] = slotDir(h), f = g.plate.frame, at = toWorld(f, h.x, h.y, 0, g.plate.voff), way = add(mul(f.x, c), mul(f.u, s)), a = D(sq(at)), b = D(sq(add(at, way))), l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; S.P(slotRing(a, h.d / 2 / n, h.slot.run / 2 / n, [(b[0] - a[0]) / l, (b[1] - a[1]) / l]), { ...STYLE.thin, closed: true }); }
    S.T(t(long ? 'dwg.anchor.typical-slots' : 'dwg.anchor.typical', { n: g.rods.length, mark: rodMark.get(rodKey(g)), hole: long || lenText(g.p.hole) }), tx0 + 22, ty, 2.1);
    says.forEach((l, i) => S.T(l, tx0, ty - 3.4 - 3 * i, 2.1));
  };
  const small = groups.some((g) => detH - (g.more ? 3 * Math.max(0, wordsOf(g).flatMap((l) => wrapped(l, detW, 2.1)).length - 1) + (g.c.extra?.holes ? 20 : 0) : 0) < 30), more = small && groups.some((g) => g.more);   // no room for them: patterns the tables do not say all of go on a sheet of their own
  if (!small) for (const [k, pm] of patMark) { pattern(S, k, pm, tx0, ty, detW, detH); ty -= detH + 10; }
  S.toView(null);
  for (const [name, rows, ws, title] of [['rods', rodRows, wR, t('dwg.anchor.rods')], ['plates', bpRows, wB, t('dwg.anchor.plates')]]) { const from = S.items.length; ty = drawTable(rows, ws, title, ty); S.says(name, rows, from); }
  S.T(t(grouted ? 'dwg.anchor.note1-grout' : 'dwg.anchor.note1'), tx0, ty, 1.9);
  S.T(t('dwg.anchor.note2') + (ways ? ' ' + t('dwg.anchor.note-way') : ''), tx0, ty - 3.2, 1.9);
  if (diags) {
    const { from, to, d } = diags.overall;
    S.T(t('dwg.anchor.note3'), tx0, ty - 6.4, 1.9);
    S.T(t('dwg.anchor.note4', { from, to, d: lenText(d) }), tx0, ty - 9.6, 1.9);
  }
  if (turned?.length) {
    S.T(t(turned.some((q) => Math.abs(q.overall.d - q.overall.d2) > 0.5) ? 'dwg.anchor.note3-skew' : 'dwg.anchor.note3'), tx0, ty - 6.4, 1.9);
    turned.forEach(({ overall: o }, k) => S.T(Math.abs(o.d - o.d2) > 0.5 ? t('dwg.anchor.note4-skew', { ...o, d: lenText(o.d), d2: lenText(o.d2) }) : t('dwg.anchor.note4', { from: o.from, to: o.to, d: lenText(o.d) }), tx0, ty - 9.6 - 3.2 * k, 1.9));
  }

  // the plan: plates, column sections, rods, grids with chained dimensions
  const pts = groups.flatMap((g) => boxCorners(g.plate).map((w) => [w[0], w[1]]));
  let bb = { x0: Math.min(...pts.map((q) => q[0])), y0: Math.min(...pts.map((q) => q[1])), x1: Math.max(...pts.map((q) => q[0])), y1: Math.max(...pts.map((q) => q[1])) };
  if (gx.length) bb = grow(bb, Math.min(...gx.map((g) => g.at)), bb.y0, Math.max(...gx.map((g) => g.at)), bb.y1);
  if (gy.length) bb = grow(bb, bb.x0, Math.min(...gy.map((g) => g.at)), bb.x1, Math.max(...gy.map((g) => g.at)));
  const all = used ? withSheet({ area: { ...AREA, x1: tx0 - 8 } }, () => layGrids(KIT, used, { pts })) : null;
  const { s, M } = all || withSheet({ area: { ...AREA, x1: tx0 - 8 } }, () => fit(bb, { l: gy.length ? 34 : 6, r: gy.length ? 18 : 6, b: gx.length ? 18 : 6, t: gx.length ? 34 : 6 }));
  const [px0, py0, px1, py1] = all?.box || [...M([bb.x0, bb.y0]), ...M([bb.x1, bb.y1])];
  S.toView('anchor');
  gaView(S, 'anchor', VIEW_DIR.plan(), M, [px0, py0, px1, py1], groups.flatMap((g) => [{ part: g.plate }, { part: g.col }]));
  if (all) all.draw(S); else {
    for (const g of gx) { const [x] = M([g.at, 0]); S.P([[x, py0 - 6], [x, py1 + 6]], STYLE.grid); gridBubble(S, [x, py1 + 10], g.label); gridBubble(S, [x, py0 - 10], g.label); }
    for (const g of gy) { const [, y] = M([0, g.at]); S.P([[px0 - 6, y], [px1 + 6, y]], STYLE.grid); gridBubble(S, [px0 - 10, y], g.label); gridBubble(S, [px1 + 10, y], g.label); }
    if (gx.length > 1) S.chainH(gx.map((g) => g.at), (v) => M([v, 0])[0], py1 + 19, py1 + 15, 7, 'grids');
    if (gy.length > 1) S.chainV(gy.map((g) => g.at), (v) => M([0, v])[1], px0 - 19, px0 - 15, -7, 'grids');
  }
  const north = northOn(S, state, { ...AREA, x1: tx0 - 8 }, [...groups.map((g) => plateRing(g).map(M)), ...(diags ? diags.bays : []).flatMap((b) => [[M([b.x0, b.y0]), M([b.x1, b.y1])], [M([b.x0, b.y1]), M([b.x1, b.y0])]]), ...(turned || []).flatMap((q) => q.bays).flatMap((b) => [[M(b.a), M(b.c)], [M(b.b), M(b.d)]])]);
  for (const g of groups) {
    const pl = plateRing(g);
    S.P(pl.map(M), { ...STYLE.outline, closed: true });
    S.region('part:' + g.plate.id, pl.map(M));
    for (const loop of g.col.profile.loops) S.P(loop.map(([u, v]) => { const w = toWorld(g.col.frame, 0, u, v, g.col.voff); return M([w[0], w[1]]); }), { ...STYLE.thin, closed: true });
    for (const r of g.rods) S.C(M([r.head[0], r.head[1]]), Math.max(0.4, g.p.rodD / 2 / s), { w: 0.25, hole: { d: g.p.rodD, rod: true } });
    const cx = g.rods.reduce((t, r) => t + r.head[0], 0) / g.rods.length, cy = g.rods.reduce((t, r) => t + r.head[1], 0) / g.rods.length;
    const off = Math.hypot(cx - g.col.start[0], cy - g.col.start[1]) > 0.5 ? ' ' + t('dwg.anchor.off', { x: lenText(cx - g.col.start[0]), y: lenText(cy - g.col.start[1]) }) : '';
    const q = pl.map(M), x1 = Math.max(...q.map((v) => v[0])), y1 = Math.max(...q.map((v) => v[1])), x0 = Math.min(...q.map((v) => v[0])), y0 = Math.min(...q.map((v) => v[1]));
    S.mark('mark', g.plate.id, [(x0 + x1) / 2, (y0 + y1) / 2], () => S.labelFree(patMark.get(patKey(g)) + off, [[x1 + 1, y1 + 0.8, {}], [x0 - 1, y1 + 0.8, { align: 'right' }], [x1 + 1, y0 - 3, {}], [x0 - 1, y0 - 3, { align: 'right' }]]));
  }
  // the bays' diagonals, last: their figures keep clear of the pattern marks
  S.as('dim', () => { for (const b of diags ? diags.bays : []) {
    const [a, c] = [M([b.x0, b.y0]), M([b.x1, b.y1])], len = Math.hypot(c[0] - a[0], c[1] - a[1]);
    if (len < DIAG_ROOM) continue;
    const at = (p, q, k) => [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k];
    for (const [p, q] of [[a, c], [[a[0], c[1]], [c[0], a[1]]]]) S.P([at(p, q, 0.08), at(p, q, 0.92)], STYLE.center);
    const rot = Math.atan2(c[1] - a[1], c[0] - a[0]), off = [-Math.sin(rot) * 0.7, Math.cos(rot) * 0.7];
    S.mark('diag', [b.x0, b.y0].map(Math.round).join(), at(a, c, 0.5), () => S.labelFree(lenText(b.d), [0.72, 0.28, 0.64, 0.36].map((k) => { const q = at(a, c, k); return [q[0] + off[0], q[1] + off[1], { align: 'center', rot }]; })));
  }
  for (const b of (turned || []).flatMap((q) => q.bays)) {   // of a skew grid the two are not the same: each has its figure
    const same = Math.abs(b.ac - b.bd) <= 0.5;
    [[b.a, b.c, b.ac], [b.b, b.d, b.bd]].forEach(([p, q, d], k) => {
      let [a, c] = [M(p), M(q)]; if (c[0] < a[0] - 1e-6) [a, c] = [c, a]; const len = Math.hypot(c[0] - a[0], c[1] - a[1]); if (len < DIAG_ROOM) return;
      const at = (f) => [a[0] + (c[0] - a[0]) * f, a[1] + (c[1] - a[1]) * f]; S.P([at(0.08), at(0.92)], STYLE.center);
      if (same && k) return;
      const rot = Math.atan2(c[1] - a[1], c[0] - a[0]), off = [-Math.sin(rot) * 0.7, Math.cos(rot) * 0.7];
      S.mark('diag', [...p, k].map(Math.round).join(), at(0.5), () => S.labelFree(lenText(d), [0.72, 0.28, 0.64, 0.36].map((f) => { const w = at(f); return [w[0] + off[0], w[1] + off[1], { align: 'center', rot }]; })));
    });
  } });
  all?.notes(S);
  const bottom = Math.min(...groups.map((g) => g.top));
  S.T(t('dwg.anchor.title') + '  ' + ratio(s), AREA.x0 + 2, AREA.y1 + 8, 3.5, { bold: true });
  S.T(t('dwg.anchor.sub', { z: (bottom >= 0 ? '+' : '') + lenText(bottom) }), AREA.x0 + 2, AREA.y1 + 3.5, 2);
  north?.();
  const sheet = { id: 'anchor', kind: 'anchor', title: t('dwg.anchor.title'), scale: ratio(s), S, sortKey: i, rods: { marks: [...rodMark.values()], count: groups.reduce((t, g) => t + g.rods.length, 0), rows: rodRows, plates: bpRows } };
  if (!more) return sheet;
  const cols = 3, w = (AREA.x1 - AREA.x0) / cols, h = (AREA.y1 - AREA.y0) / 2, per = 2 * cols - 1, list = [...patMark], out = [sheet];   // the last place is the title block's
  for (let n = 0; n < list.length; n += per) {
    const D = sheetBuilder(), page = n / per + 1; frameOfSheet(D);
    D.T(t('base.sheet.patterns'), AREA.x0 + 2, AREA.y1 + 8, 3.5, { bold: true });
    list.slice(n, n + per).forEach(([k, pm], q) => pattern(D, k, pm, AREA.x0 + 4 + (q % cols) * w, AREA.y1 - 4 - Math.floor(q / cols) * h, w - 12, h - 14));
    D.toView(null);
    out.push({ id: 'anchor:' + (page + 1), kind: 'anchor', title: t('base.sheet.patterns'), scale: t('sheet.field.scales'), S: D, sortKey: i + page });
  }
  return out;
}

// ---------------------------------------------------------------------------------------------

/** The same model without its generic walls (gwall.js), its walls of block and brick (mas/mas-rec.js) and its surfaces of sheets (cover/cover-rec.js), its groups without them, and without the phases that came with them: those with no name and nothing else in them. */
function withoutGeneric(s) {
  const { genericWalls = [], masonry = [], codes, covers = [], coverShapes, trimShapes, ...rest } = s, walls = [...genericWalls, ...masonry, ...covers], gone = new Set(walls.map((w) => w.id)), { genericWalls: _, ...setup } = s.sheetSetup || {};
  if (s.sheetSetup?.genericWalls !== undefined) { if (Object.keys(setup).some((k) => k !== 'v')) rest.sheetSetup = setup; else delete rest.sheetSetup; }
  if (s.groups && gone.size) { const l = s.groups.map((g) => (g.of.some((q) => gone.has(q.p)) ? { ...g, of: g.of.filter((q) => !gone.has(q.p)) } : g)).filter((g) => g.of.length); if (l.length) rest.groups = l; else delete rest.groups; }
  if (walls.some((w) => w.phase > 1)) { const mine = new Set(walls.map((w) => w.phase)); rest.phases = (s.phases || []).filter((p) => p.n === 1 || p.name || !mine.has(p.n) || phaseCount(rest, p.n)); }
  return rest;
}
/** The model ref printed in title blocks: CRC-32 of the model text, 8 hex digits. */
/** That of the sheets of bars: theirs depends on the confined walls too. */
export const barsRef = (state) => { const ref = modelRef(state), l = (state.masonry || []).filter((w) => w.way === 'confined'); return l.length ? crc32(new TextEncoder().encode(ref + JSON.stringify(l))).toString(16).toUpperCase().padStart(8, '0') : ref; };
export function modelRef(state) {
  // which copy is kept of an issued sheet is not the model: a copy says the ref of the model it was made from
  const s = state.issues?.some((x) => x.id || x.copy) ? { ...state, issues: state.issues.map(({ id, copy, ...x }) => x) } : state;
  if (usesProduction(s)) return modelRef(withoutProduction(s));   // nor what the shop has done and how it is shipped
  if (usesNests(s)) return modelRef({ ...s, plateNests: undefined });   // nor how its plates are cut from sheets
  if (s.reportFormats) return modelRef({ ...s, reportFormats: undefined });   // nor the lists a shop makes of it
  if (s.sendings) return modelRef({ ...s, sendings: undefined });   // nor what was sent to production
  if (s.barLists || barListOn(s)) return modelRef({ ...s, barLists: undefined, ...(barListOn(s) ? { sheetSetup: { ...s.sheetSetup, sheetGen: 2 } } : {}) });   // nor the lists of bars, sent or not: they are no sheets of the steel
  if (s.backgrounds || s.refModels || s.pointClouds || s.clashRules || s.clashBook || s.topics || s.versions || s.copyOf) return modelRef({ ...s, copyOf: undefined, backgrounds: undefined, refModels: undefined, pointClouds: undefined, clashRules: undefined, clashBook: undefined, topics: undefined, versions: undefined });   // the drawings laid under the model, other trades' models beside it and what is kept of the clashes and the issues are never on a sheet: moving one makes no new sheets
  if (s.genericWalls || s.masonry || s.codes || s.covers || s.coverShapes || s.trimShapes || s.sheetSetup?.genericWalls !== undefined) return modelRef(withoutGeneric(s));   // nor the walls that only stand for what is not detailed: a faint line behind what the sheet is about; nor the sheets of its roofs, walls and decks, which no sheet of the steel shows
  // the number the next new piece gets is another one each time a file is opened (model.js takeIdBlock) and no part of what is modeled: the one after the last piece stands for it
  const text = JSON.stringify(s.seq === undefined ? s : { ...s, seq: idNumbers(s).reduce((m, v) => Math.max(m, v), 0) + 1 });
  return crc32(new TextEncoder().encode(text)).toString(16).toUpperCase().padStart(8, '0');
}

/**
 * Every GA plan and elevation, then every assembly drawing, with title blocks. `approval`: also each plan and elevation again as an
 * approval sheet (AP-01 …, after the GA sheets, whose numbers stay): the members' sections in place of their marks, for the
 * designer to check before the marks matter. `places`: each assembly drawing lists where its assemblies go on site.
 * `sections`: lettered cross-sections at each group of welded parts, instead of the views of the two ends,
 * with the weld symbols on them. `below`: also the view from below, for what is on the other flange, where the sheet has room. `layout: 'stacked'`: the assembly
 * drawings of beams, columns and braces as three stacked views, each with its own rows of dimensions from the member's cut end, sections beside
 * them and the part list at the top right (stackedSheet). `splices` (splice-nc.js, memberSplices): the shop splices of the cut list, told on the
 * assembly drawings, with their places and the joint on the stacked ones. `office`: the office's words for the title blocks (office.js), or
 * { block, company, logo, fields }, its own title block (title-block.js) in place of `block`.
 */
export function drawingSet(state, built, marks, { dims = null, date = '', paper = DEFAULT_PAPER, hiddenLines = true, block = 'corner', asm3d = true, asmDims = 'all', approval = false, places = false, sections = false, below = false, layout = 'standard', splices = null, office = null, titleBlock: ptb = null } = {}) {
  marks = sheetRows(state, marks);   // ptb: the project's title block { use, project, client, drawnBy, revision, date, labels } (SC.7)
  const make = (plain = null) => roundSizes(sheetGenOn(state), () => withSheet({ model: { state }, paper, block, office, dims: dims ?? dimStyle(), hiddenLines, asmDims, asm3d, places: places || marks.byRule?.loc ? state : null, sections, below, layout, splices, approval: false, scale: null }, () => makeSet(state, built, marks, date, ptb, approval, null, plain)));
  const again = () => make().sheets;
  return { ...make(issuedElsewhere(state.issues, again)), plain: () => plainHashes(again) };   // plain(): for issues.js planIssue
}

/**
 * Prints of every part and footing (0.4 D19), CRC-32 of what a sheet shows of it, so a cloud marks only a change you can
 * see there: { detail (assembly drawings, anchor plan): profile, material, ends, turn, how it is rolled, bent,
 * cut at its ends and shaped, holes, cuts, edge preparations; ga (plans and elevations, which draw no holes or copes): the same without those, and the assembly mark written beside it;
 * approval: ga's without the mark, which those sheets do not show;
 * weld: the welds of each welded-on part within its assembly (assembly drawings); fieldWeld: the welds of a connection's part that a site detail shows (field-details.js) }.
 * The welds have prints of their own, stored as 'part:weld:<id>', so a sheet issued before they were kept does not cloud every weld.
 * A footing: its size, place, bars and mark.
 * One put in by hand has a symbol of its own that is clouded when it changed (handClouds), so the parts' weld prints only count those.
 * asIn(id, main) → a part as it is in an assembly, wherever that stands and whatever the part's id: `detail` and `weld` seen from the main part (samePieces).
 */
export function partPrints(built, marks, connections = []) {
  const r = (v) => Math.round(v * 10) / 10;
  const crc = (o) => crc32(new TextEncoder().encode(JSON.stringify(o))).toString(16).toUpperCase().padStart(8, '0');
  const detail = new Map(), ga = new Map(), approval = new Map(), weld = new Map(), fieldWeld = new Map(), weldsOf = new Map(), made = new Map();
  for (const w of built.welds) for (const id of w.between) (weldsOf.get(id) || weldsOf.set(id, []).get(id)).push(w);
  const moments = new Set(connections.filter((c) => kindHas(c, 'drawnAs') === 'moment').map((c) => c.id)), at = (v, step) => Math.round((v + 0.137 * step) / step);   // no size in use falls on the border of a step, where two equal pieces could go either way
  const endsOn = (w, p) => [w.path[0], w.path[w.path.length - 1]].map((q) => { const l = toLocal(p.frame, q, p.voff || 0); return [l.x, l.u, l.v].map((n) => at(n, 1)); });   // one put in by hand, where it lies on the part: the same on every equal piece
  const weldPrint = (l, p) => crc(l.map((w) => JSON.stringify([weldForm(w), w.zone || 0, ...(w.hand ? endsOn(w, p) : [])])).sort());
  const inAsm = (l, p) => { const n = l.filter((w) => w.hand).length; return n ? crc([weldPrint(l.filter((w) => !w.hand), p), n]) : weldPrint(l, p); };
  const handIn = (w, main) => crc([weldForm(w), ...endsOn(w, built.byId.get(main)).map(String).sort()]);   // on its assembly: which end comes first says nothing
  for (const p of built.parts) {
    const body = [p.profileName, p.material, p.start.map(r), p.end.map(r), r(p.rotation || 0), r(p.voff || 0), r(p.length)];
    body.push(...sizesSaid(p.profile));
    // said only where a part has them, so the prints a sheet was issued with stay good for every other part
    const end = (e) => (!e ? 0 : e.plane ? [...e.plane.p.map(r), ...e.plane.n.map((v) => Math.round(v * 1e4))] : e.saddle ? [...e.saddle.A, ...e.saddle.P, e.saddle.R].map((v) => Math.round(v * 1000) / 1000) : [r(e.x0), Math.round(e.ku * 1e4), Math.round(e.kv * 1e4)]);
    if (p.curve?.kind) body.push({ curve: [p.curve.kind, runsOf(p).map((q) => [r(q.b - q.a), q.R ? r(q.R) : 0, q.axis || '', q.side, Math.round(q.twist * 1e7)])] });
    else if (p.curve) body.push({ curve: [p.curve.axis, r(p.curve.R), r(p.curve.dev), Math.sign(p.curve.rise)] });
    if (p.endCuts) body.push({ ends: [end(p.endCuts.start), end(p.endCuts.end)] });
    if (p.outline) body.push({ outline: [p.outline.pts, ...(p.outline.inner || [])].map((l) => l.map((q) => [r(q[0]), r(q[1]), Math.round((q[2] || 0) * 1e4)])) });
    if (p.shell) body.push({ shell: [p.shell.rec, r(p.shell.H)] });
    if (p.bends) body.push({ bends: p.bends.bends.map((b) => [r(b.at), r(b.angle), r(b.r)]) });
    if (p.camber) body.push({ camber: [p.camber.c, p.camber.axis, p.camber.s] });
    if (p.protect) body.push({ protect: ['start', 'end'].map((e) => r(p.protect[e] || 0)) });
    if (p.finish) body.push({ finish: p.finish });
    const st = built.studs?.get(p.id), shop = st?.spec.where === 'shop' ? [{ studs: [st.spec.d, r(st.spec.length), st.side, st.at.map((a) => [r(a.x), r(a.u)])] }] : [], count = st ? [{ studs: st.at.length }] : [];   // a sheet of the shop shows each; the plan says how many
    const work = [...shop, ...(p.preps?.length ? [{ preps: p.preps }] : []), ...(p.endBevels ? [{ bevels: p.endBevels }] : []), ...(p.holes.some((h) => h.cone) ? [{ cones: p.holes.map((h) => h.cone || 0) }] : [])];
    const cutout = [p.holes.map((h) => [h.face, r(h.x), r(h.y), r(h.d), ...slotForm(h, r)]), (p.cuts || []).map((c) => (isPartCut(c) ? [c.kind, ...cutForm(c, r)] : [c.kind, c.end, c.side, r(c.length), r(c.depth), ...(c.r > 0 ? [r(c.r)] : []), ...(c.depthIn > 0 ? ['i', r(c.depthIn)] : [])]))];
    detail.set('part:' + p.id, crc([...body, ...work, ...cutout]));
    made.set(p.id, [...body.slice(0, 2), ...body.slice(5), ...work, ...cutout]);
    approval.set('part:' + p.id, crc([...body, ...count]));
    const main = marks.asmOf.get(p.id), joins = weldsOf.get(p.id) || [];
    if (main !== p.id) weld.set('part:' + p.id, inAsm(joins.filter((w) => w.between.every((id) => marks.asmOf.get(id) === main)), p));
    if (p.conn || joins.some((w) => w.hand)) fieldWeld.set('part:' + p.id, weldPrint(joins.filter((w) => moments.has(w.conn) || w.between.some((id) => marks.asmOf.get(id) !== main)), p));
    ga.set('part:' + p.id, crc([...body, ...count, marks.asmOf.get(p.id) === p.id ? marks.byRule?.posOf(p.id) || marks.asmMark.get(p.id) || '' : '']));
  }
  for (const ft of built.footings || []) { const { id, ...f } = ft.f; const v = crc([f, marks.footingMark?.get(id) || '', ...(ft.pockets?.length ? [ft.pockets.map(({ conn, ...Q }) => [...Q.at, Q.long, Q.wide, Q.top, Q.bottom].map(r).concat(Q.way.map((e) => Math.round(e * 1e4))))] : [])]); detail.set('footing:' + id, v); ga.set('footing:' + id, v); approval.set('footing:' + id, v); }
  const asIn = (id, main) => {
    const p = built.byId.get(id), M = built.byId.get(main), o = toLocal(M.frame, p.frame.o);
    return crc([...made.get(id), [o.x, o.u, o.v].map((n) => at(n, 0.1)), [p.frame.x, p.frame.u].flatMap((d) => [M.frame.x, M.frame.u, M.frame.v].map((e) => at(dot(d, e), 0.001))), weld.get('part:' + id) || '']);
  };
  // the same welds as the main repository prints them, under the same names in a file: an issue made there clouds no weld that is as it was
  const there = (l) => crc(l.map((w) => weldThere(w) + (w.zone || 0)).sort()), asmsOf = (w) => new Set(w.between.map((id) => marks.asmOf.get(id)));
  weld.there = (id) => there((weldsOf.get(id) || []).filter((w) => { const on = asmsOf(w); return on.size === 1 && on.has(marks.asmOf.get(id)); }));
  fieldWeld.there = (id) => there((weldsOf.get(id) || []).filter((w) => asmsOf(w).size > 1));
  return { detail, ga, approval, weld, fieldWeld, asIn, handIn };
}

/**
 * The welds put in by hand of an assembly sheet as regions of their own, once everything stands where it goes: each one's symbol, wherever a person moved it, so a changed weld is
 * clouded and not the part it is on. One that no symbol shows (it is alike another in the section) counts with its part.
 */
function handClouds(r, built, marks, printSets, weldPrints) {
  const { S } = r, main = r.own, crc = (s) => crc32(new TextEncoder().encode(s)).toString(16).toUpperCase().padStart(8, '0');
  for (const w of built.welds) {
    if (!w.hand || !w.between.every((id) => marks.asmOf.get(id) === main)) continue;
    const as = printSets.handIn(w, main), seen = S.marks.filter((m) => m.kind === 'weld' && m.id.endsWith('|' + w.hand)).map((m) => ({ m, b: itemsBox(S.items.filter((it) => it.mk === m.key && !(it.k === 'path' && Math.hypot(it.pts[0][0] - m.tip[0], it.pts[0][1] - m.tip[1]) < 0.01))) })).filter((q) => q.b);
    for (const { m, b } of seen) S.regions.push({ key: 'weld:' + w.hand, as, ...b, ...(m.view ? { vw: m.view } : {}) });
    if (seen.length) { S.prints.set('weld:' + w.hand, as); continue; }
    for (const g of S.regions) if (g.key !== 'part:' + main && w.between.includes(g.key.slice(5))) {
      if (g.as) g.as = crc(g.as + as);
      if (weldPrints.has(g.key)) weldPrints.set(g.key, crc(weldPrints.get(g.key) + as));
    }
  }
}

/** The fillets along plate edges of one assembly, as its sheet shows them, without ids of the model: Map('weld:<id>' → print). An assembly's mark does not tell them apart, so each has a print of its own. */
export function edgePrints(state, built, marks, main) {
  const M = built.byId.get(main), out = new Map(); if (!M || !state.edgeWelds?.length) return out;
  const at = (q) => { const l = toLocal(M.frame, q, M.voff || 0); return [l.x, l.u, l.v].map((v) => Math.round(v + 0.137)).join(); };
  for (const { w, path } of edgesOf(state.edgeWelds, built.parts.filter((p) => p.id === main || marks.asmOf.get(p.id) === main))) out.set('weld:' + w.id, crc32(new TextEncoder().encode(JSON.stringify([w.size, Math.round(path.length), [path.pts[0], path.pts.at(-1)].map(at).sort()]))).toString(16).toUpperCase().padStart(8, '0'));
  return out;
}
/** Each of them as a region of its own: its symbol, or its plate where another symbol says it. */
function edgeClouds(r, state, built, marks) {
  const { S } = r;
  for (const [key, as] of edgePrints(state, built, marks, r.own)) {
    const id = key.slice(5), on = 'part:' + state.edgeWelds.find((w) => w.id === id).on;
    const seen = S.marks.filter((m) => m.kind === 'weld' && m.id === 'edge|' + id).map((m) => ({ vw: m.view, b: itemsBox(S.items.filter((it) => it.mk === m.key && !(it.k === 'path' && Math.hypot(it.pts[0][0] - m.tip[0], it.pts[0][1] - m.tip[1]) < 0.01))) })).filter((q) => q.b);
    const l = seen.length ? seen.map(({ vw, b }) => ({ ...b, ...(vw ? { vw } : {}) })) : S.regions.filter((g) => g.key === on).slice(0, 1).map(({ x0, y0, x1, y1, vw }) => ({ x0, y0, x1, y1, ...(vw ? { vw } : {}) }));
    for (const b of l) S.regions.push({ key, as, ...b });
    if (l.length) S.prints.set(key, as);
  }
}

/**
 * An assembly sheet stands for all the pieces with its mark and a site detail for all the joints like it, so another of them can be the one drawn at the
 * next issue. What each region shows is therefore also said without ids or places in the model (g.as), and kept with the issue as 'part:as:<print>': an
 * assembly's parts one by one (partPrints asIn) and the whole of it (marks.print), a site detail by its drawing. Before finishSheet, which adds the notes.
 */
function samePieces(r, built, marks, printSets) {
  const { S } = r, main = r.own, whole = r.kind === 'assembly' ? marks.print?.('assembly', main) : '';
  if (r.kind === 'assembly') for (const g of S.regions) { if (printSets.detail.has(g.key)) g.as = printSets.asIn(g.key.slice(5), main); }
  if (r.kind === 'field') for (const vw of new Set(S.regions.map((g) => g.vw))) {   // with what its notes say of the parts and their welds
    const here = S.regions.filter((g) => g.vw === vw), of = here.map((g) => [built.byId.get(g.key.slice(5)), printSets.fieldWeld.get(g.key)]).map(([p, w]) => [p?.profileName, p?.material, w || ''].join('|')).sort();
    const items = S.items.filter((it) => it.vw === vw), word = t('sheet.field.section'), say = (l) => printItems(l, here[0], of);   // its one word is printed in English, so the page's language is no change; asWas: as issues from before this have it
    const as = say(items.map((it) => (it.k === 'text' && it.s === word ? { ...it, s: 'Section' } : it))), asWas = say(items);
    for (const g of here) { g.as = as; g.asWas = asWas; }
  }
  return { main: r.kind === 'assembly' ? 'part:' + main : '', whole: whole ? whole.slice(0, 8) : '' };
}
const asKey = (print) => 'part:as:' + print;

/**
 * Revision clouds (0.4 D19) round every region whose part is new or changed since the sheet's cloud base (issues.js
 * cloudBase), each with a revision triangle carrying the revision letter. Scalloped: arcs bulging outward, about 4 mm.
 * Drawn after the content hash, so a cloud never counts as a change itself. Returns the clouds' boxes.
 */
function revisionClouds(S, prints, base, welds, { main = '', whole = '' } = {}) {
  const byKey = new Map(), was = (key) => base.parts[weldKey(key)], had = (print) => !!print && base.parts[asKey(print)] !== undefined;
  const still = had(S.regions.find((g) => g.key === main)?.as);   // the main part is as it was: a part welded to it has to be where it was on it
  const other = main && base.parts[main] === undefined && had(whole);   // drawn from another piece, and that one is as the first was, turned over or not
  // a part of the last issue that this sheet has no more leaves nothing to draw a cloud round: the list it is gone from has it
  const gone = Object.keys(base.parts).some((k) => /^part:(?!as:|weld:)/.test(k) && !S.regions.some((g) => g.key === k)) && (!main || base.parts[main] !== undefined);
  for (const g of S.regions) {
    if (SAY.test(g.key)) continue;
    if (!prints.has(g.key)) continue;   // nothing says how it is, so nothing says it changed
    if (g.key.startsWith(RC_ON + '.') && base.parts[RC_ON] === undefined) continue;   // the plans of that issue had no concrete at all: the note that says it now has a cloud, not every beam
    if (g.as && (other || had(g.as) || had(g.asWas))) continue;
    const weldSame = was(g.key) === undefined || !welds?.has(g.key) || was(g.key) === welds.get(g.key) || was(g.key) === welds.there?.(g.key.slice(5));
    if (!(still && g.as) && weldSame && base.parts[g.key] !== undefined && base.parts[g.key] === prints.get(g.key)) continue;
    (byKey.get(g.key) || byKey.set(g.key, []).get(g.key)).push(g);
  }
  // what the sheet says in words: the anchor plan's tables always, as no part shows them; an assembly's list, notes and length when nothing else shows what changed, or a part is gone from the list
  const alone = !byKey.size, typed = Object.keys(base.parts).some((k) => SAY.exec(k)?.[1].startsWith('typ_'));   // typed: that issue said alike welds once, so a symbol it did not have is a change
  for (const g of S.regions) {
    const name = SAY.exec(g.key)?.[1]; if (!name) continue;
    if (alone && name === 'span' && base.parts[g.key] === undefined && base.parts[g.key.replace(/span$/, 'length')] !== undefined) { byKey.set(g.key, [g]); continue; }   // the figures of the supports, new beside a length that was there
    if (gone && (name === 'list' || name === 'plates') || base.parts[g.key] !== undefined && base.parts[g.key] !== prints.get(g.key) && (alone || name === 'rods' || name === 'plates' || name.startsWith('end_') || name.startsWith('side_') || name.startsWith('typ_')) || typed && name.startsWith('typ_') && base.parts[g.key] === undefined) byKey.set(g.key, [g]);
  }
  const words = byKey.size ? S.items.filter((it) => it.k === 'text').map((it) => { const b = textBox(it.s, it.x, it.y, it.h, it); return { x0: b.x0 - 1, y0: b.y0 - 1, x1: b.x1 + 1, y1: b.y1 + 1 }; }) : [];
  const clouds = [];
  for (const [key, list] of byKey) for (const g of list) {
    const pad = 2.5;
    const b = roundWords({ x0: Math.max(AREA.x0, g.x0 - pad), y0: Math.max(11, g.y0 - pad), x1: Math.min(SHEET.w - 11, g.x1 + pad), y1: Math.min(SHEET.h - 11, g.y1 + pad) }, words);
    if (clouds.some((c) => c.key === key && c.x0 <= b.x0 + 0.1 && c.y0 <= b.y0 + 0.1 && c.x1 >= b.x1 - 0.1 && c.y1 >= b.y1 - 0.1)) continue;
    S.P(cloudPath(b), { w: 0.3, closed: true });
    // the revision triangle at the cloud's top right corner, or where no words or other triangle are: along its top, its bottom, or beside it
    const triAt = ([x, y]) => ({ x0: x - 2.6, x1: x + 2.6, y0: y, y1: y + 4.5 }), row = (y) => Array.from({ length: Math.floor((b.x1 - b.x0) / 2) + 1 }, (_, i) => [b.x1 - 2 * i, y]);
    const [tx, ty] = [...row(b.y1 + 0.6), ...row(b.y0 - 5.1), [b.x1 + 3.2, b.y0], [b.x0 - 3.2, b.y0]].find((q) => { const t = triAt(q); return t.x0 > 11 && t.x1 < SHEET.w - 11 && t.y0 > 11 && t.y1 < SHEET.h - 11 && !words.some((w) => overlap(w, t)) && !clouds.some((c) => overlap(c.tri, t)); }) || [b.x1, b.y1 + 0.6];
    S.P([[tx - 2.6, ty], [tx + 2.6, ty], [tx, ty + 4.5]], { w: 0.25, closed: true });
    S.T(base.rev, tx, ty + 0.9, 2, { align: 'center' });
    clouds.push({ key, ...b, tri: triAt([tx, ty]) });
  }
  return clouds;
}
const CLOUD_REACH = 16;   // mm a side of a cloud goes out at most, not to run through words
/** The box of a cloud with its sides moved out past the words they would run through, where that is not far. */
function roundWords(b0, words) {
  let b = b0;
  for (let i = 0; i < 6; i++) {
    const cut = words.find((w) => overlap(w, b) && (w.x0 < b.x0 || w.x1 > b.x1 || w.y0 < b.y0 || w.y1 > b.y1) && [w.x0 >= b0.x0 - CLOUD_REACH, w.x1 <= b0.x1 + CLOUD_REACH, w.y0 >= b0.y0 - CLOUD_REACH, w.y1 <= b0.y1 + CLOUD_REACH].every(Boolean) && w.x0 >= 11 && w.y0 >= 11 && w.x1 <= SHEET.w - 11 && w.y1 <= SHEET.h - 11);
    if (!cut) break;
    b = { x0: Math.min(b.x0, cut.x0), y0: Math.min(b.y0, cut.y0), x1: Math.max(b.x1, cut.x1), y1: Math.max(b.y1, cut.y1) };
  }
  return b;
}
/** Under which name a part's weld print is stored with an issue. */
/** What a member is called where its two angles are drawn as one: 2L…, not the one angle that each of its parts is (double-angle.js). */
const nameOf = (p) => p.pair || p.profileName;
/** The same as a sheet says it: with the sheets written the newer way a plate's size as the part list has it. */
const saidName = (p) => (written() ? plateText(nameOf(p)) : nameOf(p));
const SAY = /^note:say\..*\.(\w+)$/;   // sheetBuilder says()
const weldKey = (key) => key.replace('part:', 'part:weld:');
/** A closed scalloped outline round a box (counter-clockwise, arcs bulging out). */
function cloudPath(b) {
  const pts = [], side = (ax, ay, bx, by) => {
    const L = Math.hypot(bx - ax, by - ay), n = Math.max(1, Math.round(L / 4)), nx = (by - ay) / L, ny = -(bx - ax) / L;   // outward normal (ccw)
    for (let i = 0; i < n; i++) for (let j = 0; j < 6; j++) {
      const f = (i + j / 6) / n, bulge = Math.sin(Math.PI * j / 6) * Math.min(1.3, L / n / 3);
      pts.push([ax + (bx - ax) * f + nx * bulge, ay + (by - ay) * f + ny * bulge]);
    }
  };
  side(b.x0, b.y0, b.x1, b.y0); side(b.x1, b.y0, b.x1, b.y1); side(b.x1, b.y1, b.x0, b.y1); side(b.x0, b.y1, b.x0, b.y0);
  return pts;
}

/** The revision table beside the title block (to its left, in the bottom band): latest issue first, at most 6 rows. */
function revisionTable(S, log) {
  if (!log.length) return;
  const x1 = SHEET.w - TB.w - 12, x0 = x1 - 108, h = 5.2;
  // as many rows (up to 6) as fit under whatever is already drawn in that corner (a small sheet's part list)
  let low = 52;
  for (const it of S.items) {
    const ys = it.k === 'text' ? (() => { const b = textBox(it.s, it.x, it.y, it.h, it); return b.x1 > x0 && b.x0 < x1 ? [b.y0] : []; })()
      : it.k === 'image' ? (it.x + it.w > x0 && it.x < x1 ? [it.y] : [])
      : it.k === 'circle' ? (it.c[0] + it.r > x0 && it.c[0] - it.r < x1 ? [it.c[1] - it.r] : []) : it.pts.filter((p) => p[0] > x0 && p[0] < x1).map((p) => p[1]);
    for (const y of ys) if (y > 11 && y < low + 1.5) low = Math.min(low, y - 1.5);
  }
  const fit = Math.floor((low - 10) / h) - 1;
  if (fit < 1) return;
  const rows = log.slice(-Math.min(6, fit)).reverse();
  const y1 = Math.min(52, low), y0 = y1 - h * (rows.length + 1);
  S.rect(x0, y0, x1, y1, STYLE.thin);
  S.P([[x0 + 12, y0], [x0 + 12, y1]], STYLE.thin); S.P([[x0 + 33, y0], [x0 + 33, y1]], STYLE.thin);
  for (const [s, x] of [[t('dwg.rev.rev'), x0 + 2], [t('dwg.rev.date'), x0 + 14], [t('dwg.rev.desc'), x0 + 35]]) S.T(s, x, y1 - h + 1.6, 2, { bold: true });
  S.P([[x0, y1 - h], [x1, y1 - h]], STYLE.thin);
  rows.forEach((r, i) => {
    const y = y1 - h * (i + 2) + 1.6;
    S.T(r.rev, x0 + 2, y, 2.2, { bold: i === 0 }); S.T(r.date, x0 + 14, y, 2); S.T(String(r.note || '').slice(0, 40), x0 + 35, y, 2);
  });
}

/** The title block of the sheet being drawn, whichever is in use: the office's (k times its size; without k as small as on any sheet), the one down the side, or the corner's with the revisions beside it. */
function sheetTitle(S, tb, log, hash, ptb = null, k = 0) {
  if (OFFICE) officeTitle(S, tb, log, hash, ptb, k || (SHEET.strip ? SHEET.strip / OFFICE.block.w : blockScales(OFFICE.block, SHEET).low));
  else if (SHEET.strip) sideTitle(S, tb, log, hash, ptb); else { titleBlock(S, tb, ptb); revisionTable(S, log); }
}
/** What a module of its own draws a sheet or a view with (ctx.kit, sheet-context.js). SHEET and area() are the sheet being drawn; withSheet changes it. */
export const KIT = Object.freeze({
  SHEET, SCALES, STYLE, ratio, VIEW_DIR, area: () => AREA, withSheet, sheetBuilder, frameOfSheet, fit, pickScale, sheetBoxes, textBox, linesAt, wrapped, holeGeom, gaContent, gaView, drawPrims, drawHidden, runsBehind, drawHoles, gridBubble,
  assemblyGeometry, asmLook, sectionWelds, hatchLines, detailView, drawWeldSymbol, weldId, weldLook, weldWords, cloudPath, revisionClouds, sheetTitle, titleBlock, sideTitle, titleRoom: () => TB, revisionTable, statusOf,
});

const FORM_KIT = { sheetBuilder, frameOfSheet, SHEET, TB, ratio, pickScale, STYLE };
function makeSet(state, built, marks, date, ptb = null, approval = false, noRoom = null, plain = null) {
  const ref = modelRef(state), ctx = { state, built, marks, recs: recordsOf(state, marks), kit: KIT, noRoom, plain };
  const raw = [], printSets = partPrints(built, marks, state.connections);
  /** One sheet (or a list of them) with what it has of its own: opts, kept for its title block. */
  const make = (id, what, draw, more = {}) => {
    const once = () => {
      const opts = { ...more, ...optionsFor(ctx, id, what), said: [] }, r = withSheet({ scale: null, ...opts }, draw);
      return (Array.isArray(r) ? r : r ? [r] : []).map((x) => ({ ...x, ...(what.part ? { own: what.part.id } : {}), opts }));
    };
    EARLIER.met = false;
    const l = once(); return EARLIER.met && state.issues?.length ? asIssued(l, once) : l;
  };
  const lastOf = (id) => state.issues.findLast((x) => x.sheet === id);
  /** The sheets `l`, with those that were issued as things were drawn before (EARLIER) and are still that sheet drawn so again: a program that says more makes no new issue. */
  const asIssued = (l, once) => {
    if (!l.some((r) => lastOf(r.id))) return l;
    const tried = asEarlier(once), still = tried.map((r) => {
      const last = lastOf(r.id); if (!last) return false;
      const { hash, drawnHash } = withSheet({ ...r.opts, scale: null }, () => { samePieces(r, built, marks, printSets); return finishSheet(r, ctx); });
      return drawnHash ? !!plain.earlier?.has(r.id) : hash === last.hash || hash === last.plain;
    });
    if (!still.some(Boolean)) return l;
    const was = asEarlier(once).map((r) => ({ ...r, earlier: true }));
    if (was.length === l.length && was.every((r, i) => r.id === l[i].id)) return l.map((r, i) => (still[i] ? was[i] : r));
    return tried.every((r, i) => still[i] || !lastOf(r.id)) ? was : l;
  };
  const views = (pre, more) => [   // the plans and elevations: marked, and once more for approval
    ...[...state.levels].sort((a, b) => a.z - b.z).flatMap((lv, i) => make(pre + 'plan:' + lv.name, { kind: 'plan' }, () => planSheet(state, built, marks, lv, i), more)),
    ...['y', 'x'].flatMap((ax) => state.grids[ax].flatMap((g) => make(pre + 'elevation:' + ax + ':' + g.label, { kind: 'elevation' }, () => elevationSheet(state, built, marks, g, ax), more))),
    ...elevationsOf(state).flatMap((E) => make(pre + 'elevation:' + E.name, { kind: 'elevation' }, () => elevationSheet(state, built, marks, E, null), more)),
  ];
  raw.push(...views(''));
  raw.push(...make('anchor', { kind: 'anchor' }, () => anchorSheet(state, built, marks, raw.length)));
  raw.push(...make('embeds', { kind: 'anchor' }, () => embedSheets(KIT, state, built, marks, raw.length)));
  const joints = fieldTypes(state, built, marks);
  raw.push(...make('field:1', { kind: 'field' }, () => fieldSheets(state, built, marks, joints)));   // all the pages as the first one: how many there are depends on it
  const nGa = raw.length;
  if (approval) raw.push(...views('approval:', { approval: true }).map((s) => ({ ...s, id: 'approval:' + s.id, kind: 'approval', title: t('sheet.approval.title', { sheet: s.title }) })));
  for (const a of marks.assemblies) raw.push(...make('assembly:' + a.mark, { kind: 'assembly', part: built.byId.get(a.ids[0]) }, () => looseThere((built.byId.get(a.ids[0])?.shell && shellSheet({ ...FORM_KIT, partList, assemblyGeometry, weldWords, weldLook, weldId, wrapped }, { state, built, marks }, a)) || oneSheet({ ...FORM_KIT, partList, assemblyGeometry }, { state, built, marks }, a) || railSheet({ ...FORM_KIT, partList }, { state, built, marks }, a) || (STACKED && stackedSheet(built, marks, a)) || assemblySheet(built, marks, a), built, marks, a)));
  for (const st of state.stairs || []) if (st.gen === 1 && built.byId.has(st.id + '.f1stringerL')) raw.push(...make('stair:' + st.id, { kind: 'stair' }, () => stairSheet(state, built, marks, st, raw.length)));   // 0.10 SU.1814c
  for (const st of state.stairs || []) if (st.gen > 1) raw.push(...make('stair:' + st.id, { kind: 'stair' }, () => stairSheets(KIT, ctx, st)));   // plan, sections, railing, joints, erection, treads, cut list; a railing by itself: where it stands and its joints
  for (const g of state.gens || []) if (hasGenSheet(g) && state.members.some((m) => m.gen?.startsWith(g.id + ':'))) raw.push(...make('gen:' + g.id, { kind: 'gen' }, () => genSheet(FORM_KIT, { state, built, marks }, g, raw.length)));   // a spiral stair's tread, a truss's work points, a roof's purlins
  for (const g of state.gens || []) if (state.members.some((m) => m.gen?.startsWith(g.id + ':'))) for (const what of tankSheetsOf(g)) raw.push(...make(`gen:${g.id}:${what}`, { kind: 'gen' }, () => sheetOfTank(FORM_KIT, { state, built, marks }, g, what, raw.length)));   // before TK-n.3: nobody else's number moves
  for (const g of state.gens || []) if (tankSheetId(g) && state.members.some((m) => m.gen?.startsWith(g.id + ':'))) raw.push(...make(tankSheetId(g), { kind: 'gen' }, () => tankSheets(FORM_KIT, { state, built, marks }, g, raw.length)));
  for (const g of state.gens || []) if (chairSheetId(g) && state.members.some((m) => m.gen?.startsWith(g.id + ':'))) raw.push(...make(chairSheetId(g), { kind: 'gen' }, () => chairSheet(FORM_KIT, { state, built, marks }, g, raw.length)));   // the anchors of a tank, after its other sheets
  for (const g of state.gens || []) if (openingSheetId(g) && state.members.some((m) => m.gen?.startsWith(g.id + ':'))) raw.push(...make(openingSheetId(g), { kind: 'gen' }, () => openingSheets(FORM_KIT, { state, built, marks }, g, raw.length)));   // and its openings
  for (const g of state.gens || []) if (roofSheetId(g) && state.members.some((m) => m.gen?.startsWith(g.id + ':'))) raw.push(...make(roofSheetId(g), { kind: 'gen' }, () => roofSheet(FORM_KIT, { state, built, marks }, g, raw.length)));   // and its roof
  raw.push(...extraSheets(ctx).map((s) => ({ opts: {}, ...s })));   // last: a GA sheet's number is its place
  // the sheets of roofs and walls, after everything and with numbers of their own: no other drawing changes. Their ref is that of the steel and of them
  const coverRef = state.covers?.length ? crc32(new TextEncoder().encode(ref + JSON.stringify([state.covers, state.coverShapes || [], ...(state.trimShapes ? [state.trimShapes] : [])]))).toString(16).toUpperCase().padStart(8, '0') : '', floors = floorsOf(state, built), level = new Set(floors.flatMap((f) => f.ids));
  for (const w of state.covers || []) if (!level.has(w.id)) raw.push(...make('cover:' + w.id, { kind: 'cover' }, () => coverSheets(KIT, state, built, w, raw.length)).map((s) => ({ ...s, ref: coverRef })));
  floors.forEach((f, i) => raw.push(...make(f.id, { kind: 'cover' }, () => deckSheets(KIT, state, built, f, i)).map((s) => ({ ...s, ref: coverRef }))));   // the decks of a floor are on a plan of their own; the slabs over them are in `ref`
  (state.masonry || []).forEach((w, i) => raw.push(...make('mas:' + w.id, { kind: 'masonry' }, () => (w.way === 'confined' ? confinedSheets : masonrySheets)(KIT, state, built, w, i)).map((s) => ({ ...s, ref: crc32(new TextEncoder().encode(ref + (w.way === 'confined' ? confinedRef(state, built, w) : JSON.stringify(w)))).toString(16).toUpperCase().padStart(8, '0') }))));   // the walls of block and brick, last, in the same way
  // an office's own block: one size for all the sheets on one paper, the largest (up to its own) that clears every drawing
  const blockK = new Map();
  if (OFFICE) for (const r of raw) withSheet(r.opts, () => {
    const z = blockScales(OFFICE.block, SHEET), want = blockK.get(SHEET.key) ?? z.want;
    blockK.set(SHEET.key, SHEET.strip ? SHEET.strip / OFFICE.block.w : clearScale(OFFICE.block, SHEET, sheetBoxes(r.S, false), { low: z.low, want }));
  });
  const finish = (r, k) => {
    if (OFFICE && !SHEET.strip) TB.w = OFFICE.block.w * blockK.get(SHEET.key);
    const same = samePieces(r, built, marks, printSets);
    finishSheet(r, ctx);
    const number = r.number || (r.kind === 'assembly' ? 'A-' + r.id.slice('assembly:'.length) : r.kind === 'stair' ? 'ST-' + (marks.asmMark.get(r.id.slice('stair:'.length) + '.f1stringerL') || r.id.slice('stair:'.length)) : r.kind === 'approval' ? 'AP-' + String(k + 1 - nGa).padStart(2, '0') : 'GA-' + String(k + 1).padStart(2, '0'));
    const { S, hash } = r;
    if (r.kind === 'plan' && sheetGenOn(state)) detailRefs(r, joints);   // a project whose sheets are written the older way keeps the plans it issued
    if (built.handWelds && r.kind === 'assembly') handClouds(r, built, marks, printSets, printSets.weld);
    if (state.edgeWelds?.length && r.kind === 'assembly') edgeClouds(r, state, built, marks);
    const log = (state.issues || []).filter((x) => x.sheet === r.id);
    const rev = log.length ? log[log.length - 1].rev : '';
    const setPrints = r.kind === 'plan' || r.kind === 'elevation' ? printSets.ga : r.kind === 'approval' ? printSets.approval : printSets.detail, allPrints = S.prints.size ? new Map([...setPrints, ...S.prints]) : setPrints;   // S.prints: the notes'
    const prints = {}, weldPrints = r.kind === 'assembly' ? printSets.weld : r.kind === 'field' ? printSets.fieldWeld : null;   // the sheets that show welds
    for (const g of S.regions) { if (allPrints.has(g.key)) prints[g.key] = allPrints.get(g.key); if (weldPrints?.has(g.key)) prints[weldKey(g.key)] = weldPrints.get(g.key); if (g.as) prints[asKey(g.as)] = g.as; }
    if (same.whole) prints[asKey(same.whole)] = same.whole;
    const says = {};   // what it says in words, told apart from the parts' prints: a sheet issued before they were kept says nothing of them
    for (const q of S.saying) { const left = q.items.filter((it) => S.items.includes(it)), b = itemsBox(left.length ? left : q.items); says[q.key] = q.print; if (b) S.regions.push({ key: q.key, x0: b.x0, y0: b.y0, x1: b.x1, y1: b.y1 }); }
    const base = cloudBase(log, hash);
    const clouds = base ? S.as('cloud', () => revisionClouds(S, new Map([...allPrints, ...Object.entries(says)]), base, weldPrints, same)) : [];
    const tb = { title: r.title, subtitle: r.subtitle ? r.subtitle : r.kind === 'assembly' ? t('sheet.sub.assembly') : r.kind === 'stair' ? t('sheet.sub.stair') : r.kind === 'approval' ? t('sheet.sub.approval') : t('sheet.sub.ga'), number: (rev || ptb?.revision) ? t('dwg.rev.number', { number, rev: rev || ptb.revision }) : number, project: ptb ? [ptb.project, ptb.client && `${ptb.labels?.client || ''}: ${ptb.client}`, ptb.drawnBy && `${ptb.labels?.drawn_by || ''}: ${ptb.drawnBy}`].filter(Boolean) : null, scale: r.scale, model: state.name, ref: r.ref || ref, date, plain: number, no: t('sheet.tb.sheet-of', { n: k + 1, total: raw.length }), sheet: t('sheet.tb.sheet-of', { n: k + 1, total: raw.length }) + '  ' + paperName(SHEET.key) };
    const fields = { id: r.id, title: r.title, subtitle: tb.subtitle || '', sheet: tb.sheet, number, rev: rev || ptb?.revision || '', date, scale: r.scale, model: state.name, ref: r.ref || ref, project: ptb?.project || '', client: ptb?.client || '', drawn: ptb?.drawnBy || '', status: statusOf(log, hash), revisions: log };
    const tbOwn = drawTitle(S, SHEET, fields, ctx), tbHash = tbOwn?.tbHash || r.tbHash;   // the project's own
    if (!tbOwn) sheetTitle(S, tb, log, hash, ptb, blockK.get(SHEET.key));
    if (r.gw && (r.kind === 'plan' || r.kind === 'elevation')) { genericLines(state, r, KIT); masonryLines(state, r, KIT); }   // the generic walls, when all the rest is where it goes (gwall-plan.js), and those of block and brick
    return { id: r.id, kind: r.kind, ...(r.earlier ? { earlier: true } : {}), ...(r.drawnHash ? { drawnHash: r.drawnHash } : {}), number, title: r.title, scale: r.scale, w: SHEET.w + SHEET.strip, h: SHEET.h, paper: SHEET.key, items: S.items, dims: S.dims, adjust: r.adjust, labels: S.labels, asm: r.asm, rods: r.rods, field: r.field, welds: S.welds, hash, rev, prints, ...(S.saying.length ? { says } : {}), clouds,
      ...(r.own ? { own: r.own } : {}), ...(r.template ? { template: r.template } : {}), views: S.views, marks: S.marks, cad: S.cad, ...(r.covers ? { covers: r.covers } : {}), ...(r.coverMarks ? { coverMarks: r.coverMarks } : {}), ...(r.decks ? { decks: r.decks } : {}), ...(tbHash ? { tbHash } : {}), ...(S.orphans.length ? { orphans: S.orphans } : {}), ...(r.opts.said?.length ? { scaleNotes: r.opts.said } : {}) };
  };
  const sheets = raw.map((r, k) => withSheet({ ...r.opts, scale: null }, () => finish(r, k)));
  // a view that its sheet has no room for has no mark on the sheet it was cut on either: known only now
  const full = noRoom ? null : fullViews(sheets, ctx);
  if (full?.size) return makeSet(state, built, marks, date, ptb, approval, full, plain);
  return { sheets, ref, gaCount: nGa, paper: SHEET.key };
}
