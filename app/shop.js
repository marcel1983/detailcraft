/* SPDX-License-Identifier: Apache-2.0 */
/**
 * shop.js — a single-part shop drawing as a display list (a landscape sheet, A3 unless info.paper names another of
 * paper.js PAPERS; mm, y up) for pdf.js and the in-page preview. No DOM.
 *
 *   info.block 'side' puts the title block down the right side (sideblock.js).
 *   info.office: the office's name, address lines and drawn by for the title block, as office.js keeps them, the model's own fields and the logo; or its own title block, { block, company, logo, fields, job } (title-block.js; job: the model's own fields, in words).
 *   shopDrawing(part, info) → { w, h, paper, items, dims, scale, refused? }
 * The layout comes from the sheet (A3: length room 265, depth 60, section at 372, 205): rooms grow with paper.k,
 * text sizes and dimension gaps stay.
 *
 * Members (I-shapes, channels, angles, rectangular and round hollow sections): elevation looking at the web or the
 * side (web holes as circles, flange holes as hidden lines, copes notched), a top-flange plan when there are flange
 * holes, a section, hole and cope dimensions, a title block. A hollow section's walls and the hidden side of an angle are
 * hidden lines. Plates: the plate face with its holes, and its edge as the section.
 * A plate with an outline (FX.852): the true shape with its corners numbered, the corner positions chained along the bottom
 * and up the right side from the lower left corner, a point table (X, Y, edge radius), hole positions, cutouts.
 *
 *   shopSet(built, marks, info) → { sheets: [one sheet per part mark, with .mark and .partId], refused: [marks] }
 * makes the whole set at once, as the GA drawings are made: one sheet per mark, not per piece, in the marks' order.
 * info.state (with it: the notes, moved marks and options a person gave each sheet; hooks and their order: sheet-context.js) and info.built, info.marks
 * reach them. Without a state a drawing has only info.edits. Views and marks are tagged as drawings.js sheetBuilder says.
 * Long parts are drawn with the length at one scale and the depth at a larger one when the depth would
 * otherwise be under 30 mm on paper; the view title then says both scales (dimensions govern).
 */
import { textWidth } from './pdf.js';
import { sheetRows } from './sent-marks.js';
import { straight } from './curve.js';   // a rolled part is drawn as cut, before rolling
import { officeWords, officeBox, hasOffice, OFFICE_BOX, jobLines } from './office.js';   // the office's name, address lines and drawn by; the model's own fields
import { logoItem } from './logo.js';   // and its logo
import { steelRefusal } from './on-steel.js';
import { sideLoop } from './bend.js';   // a bent plate is drawn flat, with its bend lines and its side
import { camberNote, drawCamber } from './studs.js';
import { freeRoom } from './freeroom.js';
import { drawRolled } from './roll-view.js';
import { ROLLED, onPage, rolledShop, roomOf } from './roll-sheet.js';   // a rolled part, also as it comes from the rolls
import { paperOf, withStrip, paperName, DEFAULT_PAPER } from './paper.js';
import { sideBlock, fitText } from './sideblock.js';
import { drawBlock, autoValues, fieldsOf, blockScales, clearScale } from './title-block.js';
import { t } from './i18n.js';
import { edgeLines, isBent } from './profiles.js';
import { rowH, rowV, twoEnds } from './dimrows.js';
import { dimStyle, withDims, offNotes, spread as far, dimRec, lenText, plateText, unitText, weightText, weightUnit, sizeText, holeText, roundSizes, roundingSizes, weightCols } from './dim-style.js';
import { sheetGenOn } from './sheet-gen.js';
import { turnedOver as upsideDown, turnedNotes, topBeside, topOnCamber, secondNote } from './turned-over.js';
import { placeRows } from './site-places.js';
import { netWeight } from './net-weight.js';
import { sigOf } from './dim-adjust.js';
import { contentHash, sheetLog, cloudBase, saidQty } from './issues.js';
import { itemBox } from './sheet-moves.js';
import { issuedElsewhere, issuedHash, plainHashes, roleOf, whereOf } from './sheet-lang.js';
import { endX, toLocal, toWorld, mul, dot } from './geom.js';
import { recordsOf, optionsFor, onSheet, sheetScale } from './sheet-context.js';
import { fullPages } from './user-views.js';
import { finishSheet } from './sheet-finish.js';
import { packPlan, packSheets } from './part-sheets.js';
import { drawZones, zoneNotes } from './sheet-protect.js';
import { shopWelds, drawMemberWelds } from './member-welds.js';
import { drawTitle } from './title-layout.js';
import { weldForm } from './marks.js';
import { handTip } from './hand-welds.js';
import { partLines } from './mark-notes.js';
import { paintLines, paintSee } from './paint-notes.js';   // areas without paint
import { notesInRoom } from './note-room.js';
import { drawWeldSymbol, weldLook, weldWords, weldId, wrapped, sheetBuilder, footLine, jobsLeft, KIT } from './drawings.js';   // the AWS symbol the assembly sheets draw
import { formedDrawing } from './shell-sheet.js';   // a plate rolled, conical or twisted
import { inShell, nearFlat } from './shell-part.js';
import { pastCope, copeIn, copeSloped } from './cope.js';
import { tessellate, radiusOf, outlineArea, outlinePerimeter } from './plate.js';
import { endCutNotes, trimNotes, elevationOutline, saddleNotes, bevelNotes, slotNotes } from './end-cut.js';
import { slotsOf, slotsSeen, slotLines, slotStations, slotsInSection, notched } from './part-cuts.js';   // slots in tubes
import { carveLook } from './carve-view.js';   // cuts of any shape
import { unroll } from './saddle.js';   // a round tube cut to sit on another
import { edgeMarks, coneMarks, coneLines, prepBlock, prepBlockHeight, endBevelRows } from './prep-draw.js';   // FX.1153/FX.1154
import { holeSize, slantNotes, slotDir, slotReach, slotRing, wallOf, ringDash } from './slot.js';
import { wrapText } from './sideblock.js';
import { lowOf, onCorner, underFrame, besideCorner, besideBlock, CORNER_TOP } from './corner-clear.js';   // nothing of the drawing on the title block in the corner

const SCALES = [1, 2, 2.5, 5, 10, 15, 20, 25, 30, 40, 50, 75, 100, 150, 200];
const pickScale = (size, room) => SCALES.find((n) => size / n <= room) || SCALES[SCALES.length - 1];
const tenth = (v) => String(Math.round(v * 10) / 10);
const fmtLen = (v) => lenText(v);   // a length in the set's units (dim-style.js)
const ratio = (n) => '1:' + String(n);
const HOLES_IN = { plate: 'shopdwg.holes.plate', web: 'shopdwg.holes.web', top: 'shopdwg.holes.top', bottom: 'shopdwg.holes.bottom' };
const HOLES_IN_TUBE = { 'web-1': 'shopdwg.holes.wall-near', web1: 'shopdwg.holes.wall-far' };   // a tube drilled through one wall only
const HOLES_IN_TEE = { web: 'shopdwg.holes.stem', top: 'shopdwg.holes.flange' };
const HOLES_IN_LEG = { web: 'shopdwg.holes.leg-up', bottom: 'shopdwg.holes.leg-flat' };   // an angle: the leg the elevation shows, and the other one

export function shopRefusal(part) {
  if (!part) return t('shopdwg.err.select');
  if (part.bought) return t('nc.refusal.bought', { profile: part.profileName });
  if (['I', 'C', 'L', 'RHS', 'CHS', 'PL', 'T', 'LC', 'Z'].includes(part.profile.kind)) return steelRefusal(part);   // on-steel.js: a hole or a cope that is not on the steel
  return t('shopdwg.err.kind', { profile: part.profileName });
}

/** The part marks that get no shop drawing because a hole or a cope is not on the steel (on-steel.js). */
export function offSteelMarks(built, marks) {
  const byId = new Map(built.parts.map((p) => [p.id, p]));
  return marks.parts.filter((r) => { const p = byId.get(r.ids[0]); return p && !p.bought && steelRefusal(p); }).map((r) => r.mark);
}

/**
 * A part's drawing with nothing standing on the title block. Where something does, the views are drawn again closer together: first as the newer
 * sheets do it (fit, sheetGenOn), then as the corner needs it (lay): notes broken into lines beside the block, the elevation up under the heading,
 * the flange's plan under it at smaller and smaller scales. Where no step clears it, the one with the least in the way is taken. A sheet with
 * nothing in the way stays as it is (one whose dimensions were moved or hidden out of the way by hand too), and so does one that was issued,
 * also when it was one of these steps (log: then all are looked at). A
 * step that would lose something drawn on the sheet is not taken.
 */
export function shopDrawing(part, info = {}) {
  if (info.dims) return withDims(info.dims, () => shopDrawing(part, { ...info, dims: null }));   // the set's dimension style (dim-style.js)
  const id = info.id || 'shop:' + (info.mark || ''), ctx = info.ctx || contextOf(info, id), first = drawnShop(part, info, id, ctx);
  if (first.refused) return first;
  const gen = sheetGenOn(ctx.state), sheet = withStrip(paperOf(info.paper), info.block, info.office?.block);
  const drawnOf = (s) => s.items.slice(0, s.cad?.titleAt ?? s.items.length).filter((it) => !it.cloud), into = (s) => (gen ? intoTitle(s) : 0), on = (s) => onCorner(drawnOf(s), sheet), count = (s) => into(s) + on(s) + underFrame(drawnOf(s));
  const issues = info.issues || ctx.info?.issues, log = sheetLog(issues, id).length > 0;
  if (!(into(first) + on(first)) || asIssued(first, issues, id)) return first;
  // dimensions moved or hidden by hand, over a drawing that was clear without that: nothing else moves for them
  const own = ctx.recs.dimEdits?.get(id) || [], added = own.filter((e) => e.add);
  if (added.length < own.length) { const plain = drawnShop(part, info, id, { ...ctx, recs: { ...ctx.recs, dimEdits: new Map(ctx.recs.dimEdits).set(id, added) } }); if (!(into(plain) + on(plain))) return first; }
  const lost = (s) => [...(s.orphans || []), ...(s.adjust?.lost || [])].map((q) => JSON.stringify(q)), gone = lost(first);
  let best = first, least = count(first), sent = null;
  const take = (more) => { const s = drawnShop(part, { ...info, ...more }, id, ctx), n = count(s); if (log && !sent && asIssued(s, issues, id)) sent = s; if (n < least && lost(s).every((q) => gone.includes(q))) [best, least] = [s, n]; };
  if (into(first)) for (let step = 1; step <= FITS && (least || log) && !sent; step++) take({ fit: step });
  for (let tight = 0, more = true; more && (least || log) && !sent; tight++) { const lay = { tight, more: false }; take({ lay }); more = lay.more; }
  return sent || best;
}
const FITS = 9;
/** How many words and lines of the views of a finished part drawing are on its title block, off the sheet at its foot, or on words of the other view. */
function intoTitle(s) {
  const at = s.cad?.titleAt; if (at === undefined || !s.views.some((v) => v.id === 'flange')) return 0;
  const tb = s.items.slice(at).filter((it) => it.k === 'path').map(itemBox), b = { x0: Math.min(...tb.map((q) => q.x0)) - 1, x1: Math.max(...tb.map((q) => q.x1)), y0: Math.min(...tb.map((q) => q.y0)), y1: Math.max(...tb.map((q) => q.y1)) + 1 };
  const words = (vw) => s.items.slice(0, at).filter((it) => it.vw === vw && it.k === 'text').map(itemBox), under = words('flange');
  return s.items.slice(0, at).filter((it) => it.vw === 'part' || it.vw === 'flange').map(itemBox).filter((q) => (q.x0 < b.x1 && q.x1 > b.x0 && q.y0 < b.y1 && q.y1 > b.y0) || q.y0 < 11).length + words('part').reduce((n, a) => n + under.filter((c) => a.x0 < c.x1 - 0.2 && a.x1 > c.x0 + 0.2 && a.y0 < c.y1 - 0.2 && a.y1 > c.y0 + 0.2).length, 0);
}
/** Is it the sheet that was issued last? Then it stays as it is until something else changes it. */
const asIssued = (s, issues, id) => { const last = sheetLog(issues, id).at(-1); return !!last && [last.hash, last.plain].some((h) => h && (h === s.hash || h === s.drawnHash)); };
function drawnShop(part, info, id, ctx) {
  const said = [], r = roundSizes(sheetGenOn(ctx.state), () => onSheet({ scale: info.scale, said }, () => drawPart(part, { ...info, rollNote: ctx.state?.sheetSetup?.rollNote || '', turned: turnedPart(part, info, ctx) })));
  if (r.refused) return r;
  if (info.paint?.length) onPaper(info, () => { const P = withStrip(paperOf(info.paper), info.block, info.office?.block); notesInRoom(r.S, KIT, info.paint, { w: P.w, h: P.h, corner: cornerOf(P, info.office), short: info.paintSee }); });
  return KIT.withSheet({ paper: info.paper || DEFAULT_PAPER, block: info.block || 'corner', office: info.office || null }, () => finished({ id, kind: 'shop', own: part.id, ...r, said }, ctx));   // what the hooks draw is on this sheet
}
/**
 * A drawn part drawing made ready: the finish up to the content hash (sheet-finish.js), clouds round what is new of its notes, and last its title block, whose
 * date, sheet count and revision never count as a change (issues.js). r = { id, kind, own?, S, scale, title(ctx, id, hash), said?, heading?, …what the sheet has besides }.
 * heading: its title in the dialog's list, for a sheet that is not one part's (`title` of the finished sheet; it has a `number` too).
 * part-sheets.js calls it as ctx.finish(r), inside ctx.kit.withSheet({ paper, block, office }).
 */
function finished({ title, heading = '', said = [], S, ...r }, ctx) {
  const { opts, ...sh } = finishSheet({ title: '', opts: {}, ...r, S }, ctx), log = sheetLog(ctx.info?.issues, r.id);
  // a part drawing's issues have prints only of its notes: one without any is an issue that had none
  const base = S.regions.length ? cloudBase(log.map((x) => ({ parts: {}, ...x })), sh.hash) : null, clouds = base ? S.as('cloud', () => KIT.revisionClouds(S, S.prints, base)) : [];
  const own = title?.(ctx, r.id, sh.hash);
  delete sh.S; delete sh.title;
  return { ...sh, ...(heading ? { title: heading } : {}), items: S.items, dims: S.dims, views: S.views, marks: S.marks, cad: S.cad, ...(S.prints.size ? { prints: Object.fromEntries(S.prints) } : {}), ...(clouds.length ? { clouds } : {}), ...(own?.tbHash ? { tbHash: own.tbHash } : {}),
    ...(S.orphans.length ? { orphans: S.orphans } : {}), ...(said.length ? { scaleNotes: said } : {}) };
}
/** The context of the hooks for a set of part drawings, or for one alone: the state's records, else the dimensions edited (info.edits). */
function contextOf(info, id = null) {
  const recs = recordsOf(info.state || { dimEdits: info.edits }, info.marks);
  if (!info.state && id) recs.dimEdits = new Map([[id, info.edits || []]]);   // they were picked for this sheet
  const ctx = { state: info.state || null, built: info.built || null, marks: info.marks || null, recs, kit: KIT, info, finish: (r) => finished(r, ctx) };
  return ctx;
}
/** Does the part go the other way up than its drawing has it (turned-over.js)? A main part only: a plate or an angle welded on has no way up of its own. */
function turnedPart(part, info, { state, built, marks }) {
  if (!sheetGenOn(state) || !built || !marks || part.profile.kind === 'PL') return null;
  const ids = marks.parts.find((r) => r.mark === info.mark)?.ids || []; if (!ids.includes(part.id) || !ids.every((id) => marks.asmOf.get(id) === id)) return null;
  return upsideDown({ built, marks }, [part.id, ...ids.filter((id) => id !== part.id)], { alone: true });
}
/** The room the title block takes: beside a rolled view and its tables. */
const cornerOf = (SHEET, office) => (SHEET.strip ? (office?.block ? { w: 196, h: 30 } : null) : { w: 200, h: 66 });
const onPaper = (info, fn) => KIT.withSheet({ paper: info.paper || DEFAULT_PAPER, block: info.block || 'corner', office: info.office || null }, fn);
function drawPart(part0, info) {
  const part = straight(part0);   // curve.js: a rolled part by its developed length, with a note to roll it
  const refused = shopRefusal(part);
  if (refused) return { refused };
  const lay = info.lay || { tight: 0 };   // how close together the views are to be (shopDrawing); more: whether a next step can help
  const SHEET = withStrip(paperOf(info.paper), info.block, info.office?.block), k = SHEET.k;
  const S = sheetBuilder(), { items, dims, track, dimId } = S;   // each dimension's pieces carry its name, its line what it measures (dwgout.js)
  // the connection each dimension measures (dim-adjust.js using): all of a connection's plate; on a member, its rows of holes
  const own = part.conn ? [part.conn] : null, holeConns = (hs, at) => own || hs.map((h) => (at ? [h[at], h.conn] : h.conn));   // at: the hole's station on the row
  track.using(own);
  const { P, T, C: ring } = S, C = S.C = (c, r, o = {}) => ring(c, r, { ...o, fill: null });   // none of a part drawing's is filled
  /** A hole seen face on, at scale s about its middle (the length can have another scale than the depth); returns its half width and height. */
  const hole = (c, h, r, s, st = { w: 0.3 }) => {
    if (!h.slot) { C(c, r, { ...st, hole: { d: h.d } }); return [r, r]; }
    const d = slotDir(h), half = h.slot.run / 2 * s;
    P(slotRing(c, r, half, d), { ...st, closed: true, hole: { d: h.d, run: h.slot.run, e: d } });
    return [r + half * Math.abs(d[0]), r + half * Math.abs(d[1])];
  };
  const draw = (dir) => ({ P, T, dimId, rec: (value, extra) => dims.push({ dir, value, label: String(value), ...extra }), begin: (d, from, sig) => track.begin('part', d, from, sig), end: track.end });   // a row of dimrows.js
  const thin = { w: 0.18 }, hidden = { w: 0.18, dash: [1.5, 1] }, center = { w: 0.13, dash: [4, 1, 0.6, 1] };

  /** Horizontal dimension between paper x1 and x2 at paper y; value in model mm. */
  const dimH = (x1, x2, y, from, value, label = fmtLen(value)) => {
    track.begin('part', 'h', from, 'd' + sigOf([value]));
    const id = dimId(), dim = [id];
    P([[x1, from], [x1, y - 1.5]], { ...thin, dim }); P([[x2, from], [x2, y - 1.5]], { ...thin, dim });
    P([[x1, y], [x2, y]], { ...thin, dim, dimRec: dimRec(id, 'h', from, value, x2 - x1) });
    for (const x of [x1, x2]) P([[x - 0.9, y - 0.9], [x + 0.9, y + 0.9]], { w: 0.35, dim });
    const H = dimStyle().h, tw = textWidth(label, H);
    const above = Math.abs(x2 - x1) >= tw + 1;
    T(label, (x1 + x2) / 2, y + (above ? far(0.8) : -far(3.2)), H, { align: 'center', dim });
    dims.push({ dir: 'h', value: Math.round(value), label });
    track.end();
  };
  const dimV = (y1, y2, x, from, value, label = fmtLen(value)) => {
    track.begin('part', 'v', from, 'd' + sigOf([value]));
    const id = dimId(), dim = [id];
    P([[from, y1], [x + 1.5, y1]], { ...thin, dim }); P([[from, y2], [x + 1.5, y2]], { ...thin, dim });
    P([[x, y1], [x, y2]], { ...thin, dim, dimRec: dimRec(id, 'v', from, value, y2 - y1) });
    for (const y of [y1, y2]) P([[x - 0.9, y - 0.9], [x + 0.9, y + 0.9]], { w: 0.35, dim });
    T(label, x - far(0.8), (y1 + y2) / 2, dimStyle().h, { align: 'center', rot: Math.PI / 2, dim });
    dims.push({ dir: 'v', value: Math.round(value), label });
    track.end();
  };
  /** Unique sorted positions (within 0.5 mm). */
  const uniq = (vals) => { const s = [...vals].sort((a, b) => a - b), o = []; for (const v of s) if (!o.length || v - o[o.length - 1] > 0.5) o.push(v); return o; };

  // sheet frame
  P([[10, 10], [SHEET.w - 10, 10], [SHEET.w - 10, SHEET.h - 10], [10, SHEET.h - 10]], { w: 0.5, closed: true });

  const p = part.profile, L = part.length, isPlate = p.kind === 'PL';
  const H = isPlate ? p.b : p.depth;                                // height of the face view
  const wall = p.kind === 'I' || p.kind === 'C' || p.kind === 'T' ? p.tf : p.t, inner = edgeLines(p, 'front');       // what a flange hole goes through
  const faceHoles = part.holes.filter((h) => (isPlate ? h.face === 'plate' : h.face === 'web'));
  const flangeHoles = isPlate ? [] : part.holes.filter((h) => h.face === 'top' || h.face === 'bottom');
  const slotted = !isPlate && slotsOf(part).length > 0, slotsUp = slotted ? slotsSeen(part, 'top') : [];   // slots in a tube (part-cuts.js), and those the plan shows straight on

  // scales
  const X0 = 30, fit = info.fit || 0;   // fit: the views closer together, and more so each step (shopDrawing)
  let Y0 = SHEET.h - 122 * k;                                       // elevation: left end, bottom of part
  const smaller = (n, by) => { const i = SCALES.indexOf(n); return i < 0 || by <= 0 ? n : SCALES[Math.min(SCALES.length - 1, i + by)]; };
  const roomH = SHEET.h - 52 - Y0;                                  // up to the view title, under the sheet heading
  let nx = pickScale(L, SHEET.w - 30 - 55 * k - 70);
  if (H / nx > roomH) nx = pickScale(H, roomH);                     // a wide plate: its height decides
  nx = sheetScale('views', nx);
  let ny = nx;
  if (H / nx < 30 * Math.min(k, 1)) ny = pickScale(H, Math.min(60 * k, roomH));
  ny = sheetScale('depth', smaller(ny, fit >> 1), (n) => H / n <= roomH);
  if (fit) Y0 = SHEET.h - 52 - H / ny;
  const sx = 1 / nx, sy = 1 / ny;
  // closer together (info.lay, shopDrawing): the elevation hangs under the sheet heading, the flange's plan right under its dimensions, at one standard scale
  // after the other down to 5 mm deep
  const slant = !isPlate && ['start', 'end'].some((e) => Math.abs(part.endCuts?.[e]?.ku || 0) > 1e-3);   // an end cut seen from above only
  const planAt = flangeHoles.length || slant || slotsUp.length ? Math.min(ny, pickScale(p.width, 40 * k)) : Infinity, plans = SCALES.filter((n) => n === planAt || (n > planAt && p.width / n >= 5));
  const saddled = (end) => (p.kind === 'CHS' && part.endCuts?.[end]?.saddle ? end : null), sads = ['start', 'end'].filter((end) => saddled(end) || (p.kind === 'CHS' && part.endCuts?.[end]?.wrap));
  lay.more = lay.tight < (plans.length || 1);
  const Yb = lay.tight ? Math.max(Y0, SHEET.h - 52 - H * sy) : Y0;
  const ex = (x) => X0 + x * sx, ey = (y) => Yb + (y + H / 2) * sy;
  if (part.shell) { const r = formedDrawing(part, info, { S, SHEET, k, track, P, T, dimH, dimV, thin, center, welds: (ex, ey) => weldMarks(S, part, info, ex, ey) }); return { ...r, title: (ctx, id) => titleBlock(part, { ...info, scale: ratio(r.n) }, { S, SHEET, k, items, dims, track, P, T, C, thin, ctx, id }) }; }   // shell.js
  // a shaped plate (FX.852) is drawn at one scale, to its true outline
  if (part.outline) {
    const n = sheetScale('views', Math.max(pickScale(L, Math.max(120, SHEET.w - 150 - 55 * k)), pickScale(H, roomH)));
    return shapedDrawing(part, info, { S, hole, SHEET, k, items, dims, track, P, T, C, dimH, dimV, uniq, X0, n, thin, center });
  }
  track.frame('part', ex, ey, [ex(0), ey(-H / 2), ex(L), ey(H / 2)]);   // for dimensions added on the sheet (dim-adjust.js)
  S.view('part', ex, ey, [ex(0), ey(-H / 2), ex(L), ey(H / 2)], partLook(part, isPlate ? 'u' : 'v'));
  S.toView('part');
  const viewName = isPlate ? t('shopdwg.view.plate') : t('shopdwg.view.elevation');
  T(viewName + (nx === ny ? ' ' + ratio(nx) : ' — ' + t('shopdwg.view.two-scales', { length: ratio(nx), depth: ratio(ny) })), X0, Math.min(ey(H / 2) + 14, SHEET.h - 37), 3, { bold: true });

  // outline (with copes) and flange lines
  const copes = part.cuts.filter((c) => c.kind === 'cope');
  const cope = (end, side) => copes.find((c) => c.end === end && c.side === side);
  const h2 = H / 2;
  const side = elevationOutline(part, H, isPlate), xs0 = side.x0, xs1 = side.x1;   // an angled end where its face crosses the web's plane
  const carve = isPlate ? null : carveLook(part, 'front');   // cuts of any shape: its edges from the steel that is left
  if (carve) for (const q of carve) P(q.pts.map(([x, y]) => [ex(x), ey(y)]), q.hidden ? hidden : { w: 0.4 });
  else P(tessellate(side.loop).map(([x, y]) => [ex(x), ey(y)]), { w: 0.5, closed: true });
  if (!isPlate && !carve) {
    const look = p.kind === 'RHS' || p.kind === 'CHS' ? hidden : { w: 0.3 };   // a tube's walls are behind its face
    const lines = p.kind === 'T' || isBent(p) ? inner.map((l) => [l.side, l.at, l.hidden ? hidden : { w: 0.3 }]) : [['top', h2 - wall], ['bottom', -h2 + wall]];
    for (const [side, y, own] of lines) {
      if (p.kind === 'L' && side === 'top') continue;               // an angle's leg along v is the face itself
      const a = cope('start', side), b = cope('end', side);
      const x0 = pastCope(a, L, xs0(y), wall + 1e-9), x1 = pastCope(b, L, xs1(y), wall + 1e-9);
      if (x1 > x0) P([[ex(x0), ey(y)], [ex(x1), ey(y)]], own || look);
    }
  }
  // a plate's end beveled through its thickness: the edge of the face that is cut back, dashed when that is the face behind
  if (isPlate) for (const end of ['start', 'end']) {
    const c = part.endCuts?.[end]; if (!c || Math.abs(c.kv) * p.t < 0.5) continue;
    const v = (end === 'start') === c.kv > 0 ? p.t / 2 : -p.t / 2;
    P([-h2, h2].map((u) => [ex(endX(part, end, u, v)), ey(u)]), v > 0 ? { w: 0.3 } : hidden);
  }
  // holes
  for (const h of faceHoles) {
    const r = Math.max(0.6, h.d / 2 * sy);
    const x = hole([ex(h.x), ey(h.y)], h, r, sy, h.wall === 1 ? hidden : { w: 0.3 })[0];
    P([[ex(h.x) - x - 1, ey(h.y)], [ex(h.x) + x + 1, ey(h.y)]], center);
  }
  if (isPlate) { coneMarks({ part, mark: info.mark, ex, ey, rs: sy, C, T }); edgeMarks({ part, mark: info.mark, ex, ey, T, P }); }   // FX.1153 / FX.1154
  for (const h of flangeHoles) {
    const yA = h.face === 'top' ? h2 : -h2, yB = h.face === 'top' ? h2 - wall : -h2 + wall;
    for (const dx of [-h.d / 2 - slotReach(h), h.d / 2 + slotReach(h)]) P([[ex(h.x + dx), ey(yA)], [ex(h.x + dx), ey(yB)]], hidden);
    P([[ex(h.x), ey(yA) + (h.face === 'top' ? 1.5 : -1.5)], [ex(h.x), ey(yB) + (h.face === 'top' ? -1.5 : 1.5)]], center);
  }

  if (slotted && !carve) for (const q of slotLines(part, 'front')) P(q.pts.map(([x, y]) => [ex(x), ey(y)]), q.hidden ? hidden : { w: 0.35 });

  // dimensions: the stations of the holes seen in this view along the bottom (a flange's under the flange plan), overall length below that
  const DS = dimStyle(), seenHoles = DS.holes ? faceHoles : [];   // the set's dimension style: which groups are dimensioned
  const endsX = { lo: ex(0) - 8, hi: ex(L) + 8 };
  const rows = isPlate ? twoEnds(seenHoles, 'y', 'x', H, uniq) : null;   // the upper row's stations over the plate, the lower one's under it
  const stations = uniq([0, ...(rows ? rows[0] : seenHoles.map((h) => h.x)), ...(slotted && DS.holes ? slotStations(part, 'front') : []), L]);
  track.using(holeConns(seenHoles, 'x'));
  const low = stations.length > 2 ? rowH(draw('h'), { vals: stations, at: ex, line: ey(-h2) - far(8), from: ey(-h2) - 1, ord: 'always', ...endsX }) : ey(-h2) - far(5);
  track.using(own);
  if (rows) { track.using(own); rowH(draw('h'), { vals: uniq([0, ...rows[1], L]), at: ex, line: ey(h2) + far(8), from: ey(h2) + 1, ord: 'never', ...endsX }); }
  if (DS.overall) dimH(ex(0), ex(L), Math.min(low - far(3.5), ey(-h2) - far(part.endCuts || part.rolled?.trims ? 13 : 9)), stations.length > 2 ? low - 0.5 : ey(-h2) - 1, L);   // its extension lines start under the row, not through it
  // face hole heights on the right, from the underside
  const ys = DS.heights ? uniq([...seenHoles.map((h) => h.y), ...(slotted && DS.holes ? slotsSeen(part, 'front').flatMap((q) => [q.y0, q.y1]) : [])]) : [];
  let right = ex(L) + far(18), after = ex(L) + 1;
  const ends = isPlate && ys.length ? twoEnds(seenHoles, 'x', 'y', L, uniq) : null;
  if (ends) { track.using(own); rowV(draw('v'), { vals: [-h2, ...ends[0], h2], at: ey, line: ex(0) - far(8), from: ex(0) - 1, ord: 'need' }); }
  if (ys.length && !part.outline) {
    track.using(holeConns(seenHoles, 'y'));
    const end = rowV(draw('v'), { vals: [-h2, ...(ends ? ends[1] : ys), h2], at: ey, line: ex(L) + far(10), from: ex(L) + 1, ord: 'need' });
    right = Math.max(right, end + far(4)); after = end + 0.5;
    track.using(own);
  }
  if (DS.overall) dimV(ey(-h2), ey(h2), right, after, H);
  copes.forEach((c, i) => {
    const x = c.end === 'start' ? ex(c.length / 2) : ex(L - c.length / 2);
    T(t(c.r > 0 ? 'shopdwg.cope-r' : 'shopdwg.cope', { length: fmtLen(c.length), depth: copeSloped(c) ? t('cope.depths', { end: fmtLen(c.depth), corner: fmtLen(copeIn(c)) }) : fmtLen(c.depth), r: fmtLen(c.r || 0) }), x, c.side === 'top' ? ey(h2) + 3 + i * 3 : ey(-h2) - 4 - i * 3, 2.2, { align: 'center' });
  });

  // a bent plate (bend.js): each bend line across the flat plate, named B1, B2 …, and their places along it over the view
  const bendList = isPlate && part.bends ? part.bends.bends : [];
  bendList.forEach((q, i) => {
    P([[ex(q.at), ey(-h2) - 2], [ex(q.at), ey(h2) + 2]], center);
    T('B' + (i + 1), ex(q.at) + 1.2, ey(h2) - 3.4, 2.2, { bold: true });   // inside the plate, beside its line: the row of places is over the view
  });
  if (bendList.length) rowH(draw('h'), { vals: uniq([0, ...bendList.map((q) => q.at), L]), at: ex, line: ey(h2) + far(10), from: ey(h2) + 6, ord: 'always', ...endsX });

  // an end cut at an angle: how far its corners are from the part's end, over and under the elevation
  for (const [end, x] of [['start', xs0], ['end', xs1]]) if (part.endCuts?.[end]) for (const v of [h2, -h2]) {
    const x0 = end === 'start' ? 0 : L, off = Math.abs(x(v) - x0); if (off < 0.5) continue;
    const y = v > 0 ? ey(h2) + 5 : ey(-h2) - 4.5; dimH(Math.min(ex(x0), ex(x(v))), Math.max(ex(x0), ex(x(v))), y, v > 0 ? ey(h2) + 1 : ey(-h2) - 1, off);
  }
  // an end trimmed once the bar is rolled: where the cut goes, on the bar
  const near = ['C', 'LC', 'L'].includes(p.kind);
  for (const q of part.rolled?.trims || []) {
    const s = q.end === 'start', x = (d) => ex(s ? d : L - d), [top, mid, low] = near ? [q.back.tf, q.back.f, q.back.bf] : [q.back.t, q.mid, q.back.b];
    if (isPlate) continue;   // seen on its face: in the notes
    P([[x(top), ey(h2)], [x(mid), ey(0)], [x(low), ey(-h2)]], { w: 0.35, dash: [4, 1, 0.6, 1] });
    for (const [d, v] of [[top, h2], [low, -h2]]) if (d >= 0.5) dimH(Math.min(x(0), x(d)), Math.max(x(0), x(d)), v > 0 ? ey(h2) + 5 : ey(-h2) - 4.5, v > 0 ? ey(h2) + 1 : ey(-h2) - 1, d);
  }

  let under = Infinity, flange = null;   // how low the flange plan's dimensions reach; where it is
  let moreWelds = isPlate ? weldMarks(S, part, info, ex, ey) : 0;

  // top flange plan (members with flange holes)
  if (flangeHoles.length || slant || slotsUp.length) {
    const bf = p.width, nf = lay.tight ? sheetScale('width', plans[lay.tight - 1]) : sheetScale('width', smaller(pickScale(bf, 40 * k), (fit - 1) >> 1)), sf = p.kind === 'T' || lay.tight ? 1 / nf : Math.max(sy, 1 / nf);   // a tee's flange can be wider than it is deep: at the elevation's scale it would run into it
    const Y1 = lay.tight ? lowOf(items.slice(1)) - (slant ? 12.5 : 8.5) - bf * sf : fit ? Math.min(...items.filter((it) => it.vw === 'part').map((it) => itemBox(it).y0)) - (slant ? 13 : 9) - bf * sf : Y0 - 80 * k;
    const fy = (u) => Y1 + (u + bf / 2) * sf;
    track.frame('flange', ex, fy, [ex(0), fy(-bf / 2), ex(L), fy(bf / 2)]);
    S.view('flange', ex, fy, [ex(0), fy(-bf / 2), ex(L), fy(bf / 2)], partLook(part, 'u'));
    S.toView('flange');
    flange = fy;
    T(t(p.kind === 'L' ? 'shopdwg.view.leg-flat' : p.kind === 'T' ? 'shopdwg.view.tee-flange' : 'shopdwg.view.top-flange', { scale: ratio(Math.round(1 / sf * 100) / 100) }) + secondNote(info.turned), X0, fy(bf / 2) + (slant ? 9 : 5), 2.6, { bold: true });
    const a = cope('start', 'top'), b = cope('end', 'top');
    const e0 = (u) => pastCope(a, L, endX(part, 'start', u, h2), wall + 1e-9), e1 = (u) => pastCope(b, L, endX(part, 'end', u, h2), wall + 1e-9);
    const plan = [[e0(-bf / 2), -bf / 2], [e1(-bf / 2), -bf / 2], [e1(bf / 2), bf / 2], [e0(bf / 2), bf / 2]];
    const carveUp = carveLook(part, 'top');
    if (carveUp) for (const q of carveUp) P(q.pts.map(([x, u]) => [ex(x), fy(u)]), q.hidden ? hidden : { w: 0.4 });
    else P((slotted ? notched(part, 'top', plan) : plan).map(([x, u]) => [ex(x), fy(u)]), { w: 0.5, closed: true });
    if (slotted && !carveUp) for (const q of slotLines(part, 'top')) P(q.pts.map(([x, u]) => [ex(x), fy(u)]), q.hidden ? hidden : { w: 0.35 });
    if (slant) for (const u of [bf / 2, -bf / 2]) for (const [q, x] of [[e0(u), 0], [e1(u), L]]) if (Math.abs(q - x) > 0.5) dimH(Math.min(ex(q), ex(x)), Math.max(ex(q), ex(x)), u > 0 ? fy(u) + 3 : fy(u) - 4.5, u > 0 ? fy(u) + 0.5 : fy(u) - 1, Math.abs(q - x));
    P([[ex(0) - 3, fy(0)], [ex(L) + 3, fy(0)]], center);
    if (!carveUp) for (const l of edgeLines(p, 'top')) P([[ex(e0(l.at)), fy(l.at)], [ex(e1(l.at)), fy(l.at)]], l.hidden ? hidden : { w: 0.3 });
    for (const h of flangeHoles) hole([ex(h.x), fy(h.y)], h, Math.max(0.6, h.d / 2 * Math.min(sx, sf)), Math.min(sx, sf), h.face === 'top' || p.kind === 'L' ? { w: 0.3 } : hidden);
    const seenF = DS.holes ? flangeHoles : [], us = DS.heights ? uniq([...seenF.map((h) => h.y), ...(DS.holes ? slotsUp.flatMap((q) => [q.y0, q.y1]) : [])]) : [];
    track.using(holeConns(seenF));
    if (us.length || DS.overall) rowV(draw('v'), { vals: us.length ? [-bf / 2, ...us, bf / 2] : [-bf / 2, bf / 2], at: fy, line: ex(L) + far(10), from: ex(L) + 1, ord: 'need' });
    // the flange's own stations, not mixed with the web's; the bottom flange gets a row of its own when its holes are elsewhere
    const along = (face) => uniq([0, ...seenF.filter((h) => h.face === face).map((h) => h.x), ...(DS.holes ? slotsUp.filter((q) => q.both || q.near === (face === 'top')).flatMap((q) => (q.open === 'start' ? [q.x1] : q.open === 'end' ? [q.x0] : [q.x0, q.x1])) : []), L]);
    const top = along('top'), bottom = along('bottom');
    const same = top.length === bottom.length && top.every((v, i) => Math.abs(v - bottom[i]) <= 0.5);
    under = fy(-bf / 2);
    for (const [face, vals] of same ? [['both', top]] : [['top', top], ['bottom', bottom]]) {
      if (vals.length < 3) continue;
      const line = under - far(under === fy(-bf / 2) ? 7 : 5), from = under === fy(-bf / 2) ? under - 1 : line + 1.5;
      track.begin('part', 'h', from, 'r' + sigOf(vals));   // the row's name moves with it
      under = rowH(draw('h'), { vals, at: ex, line, from, ord: 'always', ...endsX });
      if (!same && p.kind !== 'L') T(t('shopdwg.row.' + face), ex(0) - 3, line - 4, 1.9, { align: 'right' });
      track.end();
    }
    track.using(own);
  }
  S.toView(null);
  drawZones(S, part, { X: ex, Y: ey, h2: H / 2 });
  if (!isPlate) moreWelds = drawMemberWelds(S, part, { ex, ey, fy: flange, info });

  // section
  {
    const W = isPlate ? p.b : p.width, D = isPlate ? p.t : p.depth;
    const ns = sheetScale('sections', pickScale(Math.max(W, D), 55 * k)), ss = 1 / ns;
    S.toView('section', ns);
    const CX = SHEET.w - 48 * Math.max(k, 1), CY = SHEET.h - 92 * k;
    T(t('shopdwg.view.section', { scale: ratio(ns) }), CX, CY + Math.max(D * ss, 20) / 2 + 12, 3, { bold: true, align: 'center' });
    if (isPlate) {
      // edge view: width across, thickness up
      P([[CX - W / 2 * ss, CY - D / 2 * ss], [CX + W / 2 * ss, CY - D / 2 * ss], [CX + W / 2 * ss, CY + D / 2 * ss], [CX - W / 2 * ss, CY + D / 2 * ss]], { w: 0.5, closed: true });
      for (const u of uniq(faceHoles.map((h) => h.y))) P([[CX + u * ss, CY - D / 2 * ss - 2], [CX + u * ss, CY + D / 2 * ss + 2]], center);
      dimH(CX - W / 2 * ss, CX + W / 2 * ss, CY - D / 2 * ss - 8, CY - D / 2 * ss - 1, W);
      T('t = ' + (part.tells ? sizeText(D) : fmtLen(D)), CX + W / 2 * ss + 3, CY - 1, 2.2);
      if (part.bends) {   // the side of the bent plate, seen along its bend lines
        const loop = sideLoop(part.bends, p.t, L), xs = loop.map((q) => q[0]), vs = loop.map((q) => q[1]);
        const x0 = Math.min(...xs), x1 = Math.max(...xs), v0 = Math.min(...vs), v1 = Math.max(...vs);
        const nb = pickScale(Math.max(x1 - x0, v1 - v0), 50 * k), sb = 1 / nb, BY = CY - 30 * k - (v1 - v0) * sb;
        S.toView('bent', nb);
        T(t('shopdwg.view.bent', { scale: ratio(nb) }), CX, BY + (v1 - v0) * sb + 6, 3, { bold: true, align: 'center' });
        P(loop.map(([x, v]) => [CX + (x - (x0 + x1) / 2) * sb, BY + (v - v0) * sb]), { w: 0.5, closed: true });
        const L0 = CX - (x1 - x0) / 2 * sb, R0 = CX + (x1 - x0) / 2 * sb;   // its outside sizes, under and left of it
        if (x1 - x0 > 1) dimH(L0, R0, BY - far(6), BY - 1, x1 - x0);
        if (v1 - v0 > 1) dimV(BY, BY + (v1 - v0) * sb, L0 - far(5), L0 - 1, v1 - v0);
      }
    } else {
      for (const loop of p.loops) P(loop.map(([u, v]) => [CX + u * ss, CY + v * ss]), { w: 0.5, closed: true });
      if (slotted) for (const l of slotsInSection(part)) P(l.map(([u, v]) => [CX + u * ss, CY + v * ss]), { ...hidden, closed: true });
      // the web's middle and half its thickness (a tube's hole goes through both walls)
      const wu = p.kind === 'C' || p.kind === 'LC' ? -p.bf / 2 + p.tw / 2 : p.kind === 'L' ? -p.b / 2 + p.t / 2 : 0;
      const wh = p.kind === 'I' || p.kind === 'C' || p.kind === 'T' || isBent(p) ? p.tw / 2 : p.kind === 'L' ? p.t / 2 : W / 2;
      for (const y of uniq(faceHoles.map((h) => h.y))) {
        const at = faceHoles.filter((h) => Math.abs(h.y - y) < 0.5), one = at.every((h) => h.wall === at[0].wall) ? wallOf(p, at[0]) : null, u0 = one ? one.u : wu, half = one ? one.t / 2 : wh;   // through one wall of a tube, or through it all
        P([[CX + (u0 - half) * ss - 3, CY + y * ss], [CX + (u0 + half) * ss + 3, CY + y * ss]], center);
      }
      for (const h of flangeHoles) { const v = h.face === 'top' ? D / 2 : -D / 2; P([[CX + h.y * ss, CY + v * ss + (h.face === 'top' ? 2 : -2)], [CX + h.y * ss, CY + (v - Math.sign(v) * wall) * ss + (h.face === 'top' ? -2 : 2)]], center); }
      dimH(CX - W / 2 * ss, CX + W / 2 * ss, CY - D / 2 * ss - 8, CY - D / 2 * ss - 1, W);
      dimV(CY - D / 2 * ss, CY + D / 2 * ss, CX - W / 2 * ss - 6, CX - W / 2 * ss - 1, D);
      if (p.kind === 'L' || p.kind === 'RHS' || p.kind === 'CHS') T('t = ' + fmt1(p.t), CX + W / 2 * ss + 3, CY - 1, 2.2);
      if (p.kind === 'T') T('tw = ' + fmt1(p.tw) + '   tf = ' + fmt1(p.tf), CX, CY - D / 2 * ss - 13, 2.2, { align: 'center' });   // i18n-ignore (symbols)
      if (isBent(p)) {   // the sizes the outline alone does not say
        const under = ['t = ' + gauge(p.t) + '   R = ' + gauge(p.ri)];   // i18n-ignore (symbols)
        if (p.kind === 'Z') under.push(t('shopdwg.z-flange', { bf: fmt1(p.bf) }));   // the width under the section is over both lips
        if (p.c > 0) under.push(t('shopdwg.lip', { c: fmt1(p.c), a: String(Math.round((p.kind === 'Z' ? p.lipA ?? 90 : 90) * 10) / 10) }));
        under.forEach((line, i) => T(line, CX, CY - D / 2 * ss - 13 - 4 * i, 2.2, { align: 'center' }));
      }
    }
  }

  S.toView(null);

  // hole schedule
  const deck = lowOf(items.slice(1)), closer = lay.tight && sads.length && !plans.length, listed = isPlate && prepBlockHeight(part) > 0;   // closer: a tube's template from right under the views down to the title block's top, the notes under it
  const groups = new Map();
  for (const h of part.holes) { const k = (isPlate ? 'plate' : h.face === 'web' ? 'web' + (h.wall || '') : h.face) + '|' + holeSize(h, holeText); groups.set(k, (groups.get(k) || 0) + 1); }
  let ly = closer ? CORNER_TOP - 4 : Math.min(72, lay.tight && !listed ? deck - 5 : Y0 - 103 * k, under - 5);
  T(t('shopdwg.holes'), 30, ly, 2.8, { bold: true });
  // a line of them, broken where it would run into the title block
  const note = (s, step, h = 2.5, o = {}) => { ly -= step; (info.lay ? besideCorner(s, h, ly, SHEET, o.bold) : [s]).forEach((line, i) => { if (i) ly -= h + 0.8; T(line, 30, ly, h, o); }); };
  if (!groups.size) { ly -= 4.5; T(t('shopdwg.holes.none'), 30, ly, 2.5); }
  for (const [k, n] of groups) { ly -= 4.5; const [where, d] = k.split('|'); const at = (p.kind === 'L' ? HOLES_IN_LEG[where] : p.kind === 'T' ? HOLES_IN_TEE[where] : HOLES_IN_TUBE[where]) || HOLES_IN[where]; T(at ? t(at, { n, d }) : n + ' x Ø' + d + ' ' + where, 30, ly, 2.5); }
  for (const line of slantNotes(part, holeText)) { ly -= 4.2; T(line, 30, ly, 2.3); }
  for (const line of coneLines(part)) { ly -= 4.2; T(line, 30, ly, 2.3); }   // FX.1154: cone holes counted
  for (const q of offNotes(part.holes.length > 0)) note(t(q), 4.2, 2.3);   // what the set's dimension style leaves out
  if (info.weld) note(t('shopdwg.weld', { weld: info.weld }), 6, 2.5);
  for (const line of info.weldLines || []) note(line, 4.2, 2.3);
  if (moreWelds) note(t('shopdwg.weld.more', { n: moreWelds }), 4.5, 2.5);
  if (listed) prepBlock({ part, mark: info.mark, T, P, x: 110, y: Math.min(lay.tight ? deck - 4 : Math.min(72, Y0 - 103 * k) + 30, 68 + prepBlockHeight(part)), minY: lay.tight ? 68 : 14 });   // FX.1153 + FX.1154
  for (const line of endBevelRows(part)) note(line, 4.5, 2.5);   // the flanges a groove weld has beveled
  for (const line of endCutNotes(part)) note(line, 4.5, 2.5);
  for (const line of [...zoneNotes(part), ...slotNotes(part)].flatMap((q) => wrapped(q, (SHEET.strip || SHEET.w < 270 ? SHEET.w - 44 : SHEET.w - 190 - 34) / 1.05, 2.5))) note(line, 4.5, 2.5);
  // a saddle cut (saddle.js): what it sits on, and its template, the cut unrolled round the outside of the tube with its ordinates
  const beside = (line) => (bevelNotes(part).length || (p.kind === 'CHS' && (part.endCuts?.start?.wrap || part.endCuts?.end?.wrap)) ? wrapped(line, (SHEET.strip || SHEET.w < 270 ? SHEET.w - 44 : SHEET.w - 190 - 34) / 1.05, 2.5) : [line]);   // with more lines than a plain saddle cut has they come down beside the title block
  for (const line of saddleNotes(part).flatMap(beside)) note(line, 4.5);
  sads.forEach((end, i) => S.inView('saddle:' + end, () => {
    const rows = unroll(part, end, 72), far = Math.max(...rows.map((r) => r.back));
    // side by side under the elevation, each as large as a standard scale lets it be
    const top = closer ? deck - 1 : Y0 - 32 * k, band = closer ? top - CORNER_TOP : 68 * k, hc = band - 21, W = (SHEET.w - 60) / sads.length - 12, C = Math.PI * p.depth;
    const n = Math.max(pickScale(C, W), pickScale(far, Math.max(6, hc))), sc = 1 / n, x0 = 30 + i * (W + 12), yb = top - 5 - hc, X = (a) => x0 + a * sc, Y = (b) => yb + b * sc;
    S.toView('saddle:' + end, n);
    T(t('shopdwg.saddle.title', { end: t('shopdwg.end.' + end), scale: ratio(n) }) + (n === 1 ? ' ' + t('shopdwg.saddle.wrap') : ''), x0, top - 2.6, 2.6, { bold: true });
    if (flangeHoles.length) return;   // the flange's own view is there: the ordinates in the table say it all
    P([[X(0), yb], [X(C), yb]], { w: 0.35 });
    P(rows.map((r) => [X(r.arc), Y(r.back)]), { w: 0.5 });
    for (let d = 0; d <= 360; d += 30) { const r = rows[d / 5]; P([[X(r.arc), yb], [X(r.arc), Y(r.back)]], thin); if (d % 90 === 0) T(d + '°', X(r.arc), yb - 3, 2, { align: 'center' }); }
    T(t('shopdwg.saddle.end'), X(C) + 2, yb - 0.8, 2);
    const cell = (r) => r.deg + '°: ' + fmtLen(r.back), tab = rows.filter((r) => r.deg % 15 === 0 && r.deg < 360);
    for (let q = 0; q < 3; q++) T(tab.slice(q * 8, q * 8 + 8).map(cell).join('    '), x0, yb - 7.5 - q * 3.6, 2.1);
  }));
  for (const line of bevelNotes(part)) for (const q of wrapped(line, (SHEET.strip || SHEET.w < 270 ? SHEET.w - 44 : SHEET.w - 190 - 34) / 1.05, 2.5)) note(q, 4.5);
  const howText = sads.length ? t(dimStyle().units === 'ftin' ? 'shopdwg.saddle.how-ftin' : 'shopdwg.saddle.how') : '', how = howText ? beside(howText) : [], howLater = roundingSizes() && ly - 4.5 * how.length < 11;   // with the sheets written the newer way: no room under the list, so wherever the sheet has some (below)
  if (!howLater) for (const line of how) note(line, 4.5);
  const turned = info.turned, homeOf = (ids) => { const X = info.ctx || info, l = X.state ? placeRows(X.state, X.built, ids, X.marks) : []; return l.slice(0, 6).map((q) => q.place).join(', ') + (l.length > 6 ? ' ' + t('sheet.field.more', { n: l.length - 6 }) : ''); };
  // how to roll or bend it, clear of the title block and, when there are many lines on a small sheet, closer together
  const corner = cornerOf(SHEET, info.office), roll = onPaper(info, () => rolledShop(part0, KIT, SHEET, corner, info.rollNote ? [info.rollNote] : [])), rollLines = part.rolled ? (roll?.page.plan ? shortNotes(part.rolled) : rollNotes(part.rolled)) : [];
  if (roll) {   // the view as rolled: here when it has room under these lines, else on the sheet that follows
    const low = ly - 5 * rollLines.length - 8, boxes = onPaper(info, () => KIT.sheetBoxes(S, false));
    boxes.push({ x0: 20, x1: X0 + L / nx + 30, y0: Math.min(under, Y0) - 8, y1: Y0 + roomH }, { x0: 0, x1: 260, y0: low, y1: ly }); if (corner) boxes.push({ x0: SHEET.w - corner.w, x1: SHEET.w, y0: 0, y1: corner.h });
    roll.here = onPaper(info, () => roomOf(roll.R, boxes, { x0: 13, y0: 13, x1: SHEET.w - 13, y1: SHEET.h - 32 }, roll.page));
    if (roll.here) onPaper(info, () => drawRolled(S, roll.R, roll.here.box, roll.here.plan));
    else if (roll.page.plan) rollLines.push(t('roll.on', { sheet: onPage(info.mark || '') })); else rollLines.push(t('roll.small'), ...(info.rollNote ? [info.rollNote] : []));
  }
  const room = SHEET.strip || SHEET.w < 270 ? SHEET.w - 44 : SHEET.w - 190 - 34, linesOf = (roll1) => [...roll1, ...(part.camber ? [camberNote(part), ...(part.camber.axis === 'u' ? [t('camber.flat')] : [])] : []), ...turnedNotes(turned, part, homeOf), ...bendNotes(bendList)].flatMap((q) => wrapped(q, room / 1.05 / (roll ? 1.2 : 1), 2.5)); let formLines = linesOf(rollLines);
  if (roll?.page.plan) for (const trims of [trimNote(part.rolled), trimNote(part.rolled).length ? [t('shopdwg.roll.trim.in-table')] : []]) if (formLines.length * 3.6 > ly - 14) formLines = linesOf([rollLines[0], ...trims, ...(part.rolled.helix ? [t('curve.said.confirm')] : []), roll.here ? t('roll.in-table') : rollLines.at(-1)]);   // a small sheet: the rest is with the view as rolled;   // 1.05: bold; those of the rolls are larger
  const pitch = Math.max(3, Math.min(roll ? 5 : 4.5, (ly - (roll ? 13 : 12)) / (formLines.length || 1))), fh = roll && pitch > 4.2 ? 3 : 2.5;
  for (const line of formLines) note(line, pitch, fh, { bold: true });

  if (part.camber) {   // a small sketch of it where the sheet has room (studs.js); the note above says the same
    const boxes = items.map((q) => { const w = q.k === 'text' ? textWidth(q.s, q.h, q.bold) : 0, x = q.k === 'text' ? q.x - (q.align === 'center' ? w / 2 : q.align === 'right' ? w : 0) : 0, c = q.k === 'image' ? [[q.x, q.y], [q.x + q.w, q.y + q.h]] : q.k === 'circle' ? [[q.c[0] - q.r, q.c[1] - q.r], [q.c[0] + q.r, q.c[1] + q.r]] : q.k === 'path' ? q.pts : q.rot ? [[q.x - 3, q.y - w / 2], [q.x + 1, q.y + w]] : [[x, q.y - 1], [x + w, q.y + q.h]]; return { x0: Math.min(...c.map((p) => p[0])), x1: Math.max(...c.map((p) => p[0])), y0: Math.min(...c.map((p) => p[1])), y1: Math.max(...c.map((p) => p[1])) }; }).filter((b) => b.x1 - b.x0 < SHEET.w - 25 || b.y1 - b.y0 < SHEET.h - 25);
    boxes.push({ x0: 20, x1: X0 + L / nx + 30, y0: Y0 - 34 * k, y1: Y0 + roomH });   // nor among the elevation's dimensions
    if (!SHEET.strip) boxes.push({ x0: SHEET.w - 200, x1: SHEET.w, y0: 0, y1: 60 });   // the title block's corner
    const room = freeRoom(boxes, { x0: 13, y0: 13, x1: SHEET.w - 13, y1: SHEET.h - 30 }, (w, h) => (w >= 62 && h >= 18 ? 1e4 - w * h : 0));
    if (room) S.inView('camber', () => { const x = (room.x0 + room.x1) / 2 - 25, y = (room.y0 + room.y1) / 2 - 2; drawCamber({ P, T }, x, y, 50, part); if (turned && part.camber.axis === 'v' && part.camber.s < 0) topOnCamber({ P, T }, x, y, turned); });
  }
  if (howLater) {
    const boxes = onPaper(info, () => KIT.sheetBoxes(S, false)); if (corner) boxes.push({ x0: SHEET.w - corner.w, x1: SHEET.w, y0: 0, y1: corner.h });
    let put = null; for (const [h, w] of [2.5, 2.1, 1.8].flatMap((q) => [240, 170, 120, 90, 70].map((v) => [q, v]))) { const l = wrapped(howText, w, h), at = freeRoom(boxes, { x0: 13, y0: 13, x1: SHEET.w - 13, y1: SHEET.h - 32 }, (a, b) => (a >= w + 4 && b >= l.length * h * 1.7 + 3 ? 1e6 - a * b : 0)); if (at) { put = { h, l, at }; break; } }
    if (put) put.l.forEach((line, i) => T(line, put.at.x0 + 2, put.at.y1 - 1 - put.h * (1 + 1.7 * i), put.h)); else for (const line of how) { ly -= 4.5; T(line, 30, ly, 2.5); }
  }
  if (turned) topBeside(S, turned, { x0: X0, x1: X0 + L / nx, y: Yb }, onPaper(info, () => KIT.sheetBoxes(S, false)));
  return { w: SHEET.w + SHEET.strip, h: SHEET.h, paper: SHEET.key, S, ...(roll ? { roll } : {}), scale: { length: nx, depth: ny }, title: (ctx, id) => titleBlock(part, { ...info, scale: nx === ny ? ratio(nx) : t('tb.shown') }, { SHEET, P, T, C, S, thin, ctx, id }) };
}

/** How the elevation (across 'v'), or the face of a plate and the flange plan (across 'u'), look at the part (drawings.js S.view). */
export const partLook = (part, across) => ({ o: toWorld(part.frame, 0, 0, 0, part.voff), R: mul(part.frame.x, 1), U: mul(part.frame[across], 1), space: 'part', ids: [part.id], part: (id) => (id === part.id ? part : null) });
/** What the shop needs to roll a part (curve.js rollData): the radius and the axis, which side of the elevation is the outside of the bend, then the chord and rise it is checked by. */
export function rollNotes(r) {
  if (!r.R) return [];   // a piece of a rolled member that is straight itself
  if (r.kind && (r.helix || r.runs.length > 1)) return curvedNotes(r);
  return [t('shopdwg.roll', { r: fmtLen(r.R), axis: t('shopdwg.roll.' + r.axis) }), t('shopdwg.roll.' + r.axis + (r.side < 0 ? '.minus' : '.plus')), t('shopdwg.roll.check', { chord: fmtLen(r.chord), rise: fmtLen(r.rise), dev: fmtLen(r.dev) }), ...trimNote(r)];
}
/** The same when the view as rolled has the figures of each run in its table. */
const shortNotes = (r) => (r.kind && !r.helix && r.runs.length > 1 ? [t('shopdwg.roll.runs', { n: r.runs.length }), t('roll.in-table'), t('shopdwg.roll.ends', { chord: fmtLen(r.chord), rise: fmtLen(r.rise), dev: fmtLen(r.dev) }), ...trimNote(r)] : rollNotes(r));
const trimNote = (r) => trimNotes({ rolled: r });

/** The same of several runs, each by its place along the bar as cut; and of a helix, by its figures in plan and the bend and twist they come to. */
function curvedNotes(r) {
  const deg = (v) => String(Math.round(v * 100) / 100), face = (q) => t('shopdwg.roll.side.' + q.axis + (q.side < 0 ? '.minus' : '.plus')), H = r.helix, out = [];
  if (H) out.push(t('shopdwg.roll.helix', { r: fmtLen(H.R), turn: deg(Math.abs(H.turn)), h: fmtLen(Math.abs(H.H)), way: t(H.turn > 0 ? 'curve.way.ccw' : 'curve.way.cw'), climb: deg(H.climb) }), t('shopdwg.roll.helix-bend', { r: fmtLen(r.runs[0].R), axis: t('shopdwg.roll.' + r.axis), twist: deg(Math.abs(H.twist)), hand: t(H.right ? 'curve.hand.right' : 'curve.hand.left') }), face(r));
  else {
    out.push(t('shopdwg.roll.runs', { n: r.runs.length }));
    r.runs.forEach((q, i) => out.push(t(q.R ? 'shopdwg.roll.run-arc' : 'shopdwg.roll.run-line', { i: i + 1, from: fmtLen(q.a), to: fmtLen(q.b), r: q.R ? fmtLen(q.R) : '', a: deg(q.angle * 180 / Math.PI), axis: q.R ? t('shopdwg.roll.' + q.axis) : '' }) + (q.R ? ' ' + face(q) : '')));
  }
  out.push(t('shopdwg.roll.ends', { chord: fmtLen(r.chord), rise: fmtLen(r.rise), dev: fmtLen(r.dev) }));
  out.push(...trimNote(r));
  if (H) out.push(t('curve.said.confirm'));
  return out;
}

/** A bent plate's bends (bend.js layout): where, which way and how far, and the inside radius; seen as drawn, from the face shown. */
export function bendNotes(list) {
  return list.map((q, i) => t('shopdwg.bend', { n: i + 1, at: fmtLen(q.at), way: t(q.angle > 0 ? 'shopdwg.bend.up' : 'shopdwg.bend.down'), angle: tenth(Math.abs(q.angle)), r: fmt1(q.r) }));
}

/** The assemblies the pieces of a part go to (row: marks.parts'): the mark when they all go to one, else [[mark, how many of the pieces]]. */
export function asmsOf(marks, row) {
  const n = new Map();
  for (const id of row.ids) { const m = marks.asmMark.get(marks.asmOf.get(id)) || ''; if (m) n.set(m, (n.get(m) || 0) + 1); }
  return n.size > 1 ? [...n].sort((a, b) => a[0].localeCompare(b[0], 'en', { numeric: true })) : [...n.keys()][0] || '';
}
/** Those in words, "B1 ×6, B2 ×2": as many as go in `room` mm at a text height, and how many more there are. */
export function asmText(asm, room = Infinity, h = 1.8) {
  if (!Array.isArray(asm)) return asm || '';
  const say = (k) => asm.slice(0, k).map(([m, n]) => m + ' ×' + n).join(', ') + (k < asm.length ? ' ' + t('sheet.field.more', { n: asm.length - k }) : '');
  let k = asm.length;
  while (k > 1 && textWidth(say(k), h, true) > room) k--;
  return say(k);
}

const imagesOf = (items) => (picture, x, y, w, h) => items.push(logoItem(picture, x, y, w, h));   // the office's logo, from its lower left corner

/** The title block, sheet heading and sheet number of a part's drawing. */
function titleBlock(part, info, { SHEET, P, T, C, S = null, thin, ctx = null, id = '', items = S?.items }) {
  const L = part.length, words = officeWords(info.office), I = S?.I || imagesOf(items);
  const w = weightCols(), kg = (v) => weightText(v) + ' ' + weightUnit(), net = w.net ? netWeight(part) : 0;   // gross, as always, says nothing; net is named
  const weigh = (n) => (!w.net ? kg(part.weight * n) : t(w.gross ? 'wt.both' : 'wt.net', { gross: kg(part.weight * n), net: kg(net * n) }));
  const rows = [
    [t('shopdwg.tb.part-mark'), info.rev ? t('dwg.rev.number', { number: info.mark || '', rev: info.rev }) : info.mark || '', t('shopdwg.tb.assembly'), asmText(info.asmMark, info.office?.block ? 42 : SHEET.strip ? SHEET.strip / 2 - 3 : 86)],
    [t('shopdwg.tb.profile'), plateText(part.profileName), t('shopdwg.tb.material'), part.material],
    [t('shopdwg.tb.length'), fmtLen(L) + ' mm', t('shopdwg.tb.quantity'), String(info.count || 1)],
    [t('shopdwg.tb.weight-each'), weigh(1), t('shopdwg.tb.total'), weigh(info.count || 1)],
    [t('shopdwg.tb.model'), info.model || '', t('shopdwg.tb.date'), info.date || ''],
  ];
  T(t('shopdwg.title', { mark: info.mark || '' }), 30, SHEET.h - 22, 5, { bold: true });
  T(t(info.count > 1 ? 'shopdwg.sub.off' : 'shopdwg.sub', { role: roleOf(part), profile: plateText(part.profileName), length: fmtLen(L), count: info.count }), 30, SHEET.h - 29, 3);
  const no = (info.sheet ? t('shopdwg.sheet-of', { n: info.sheet, of: info.sheets }) + '   ' : '') + paperName(SHEET.key);
  const own = S && drawTitle(S, SHEET, { id, title: t('shopdwg.title', { mark: info.mark || '' }), sheet: no, number: info.mark || '', rev: info.rev || '', date: info.date || '', scale: info.scale || '', model: info.model || '', ref: '', project: info.office?.fields?.project || '', client: info.office?.fields?.client || '', drawn: info.office?.fields?.drawn || '', status: '', revisions: sheetLog(info.issues, id),
    mark: info.mark || '', assembly: asmText(info.asmMark, 60, 2.5), profile: plateText(part.profileName), material: part.material, length: fmtLen(L), quantity: String(info.count || 1), weight: weigh(1), weightTotal: weigh(info.count || 1) }, ctx);
  if (own) return own;
  if (info.office?.block) return officePart(part, info, { SHEET, P, T, thin, items }, rows, no);
  if (SHEET.strip) {
    const cells = rows.flatMap((r) => [[r[0], r[1]], [r[2], r[3]]]).slice(1).filter(([a]) => a !== t('shopdwg.tb.model'));
    return sideBlock({ P, T, I }, SHEET, { office: words, title: t('shopdwg.title', { mark: info.mark || '' }), project: [...(info.model ? [info.model] : []), ...words.job], sign: '', rows: [...cells, [t('sheet.tb.sheet'), no]], number: rows[0].slice(0, 2) });
  }
  cornerBlock(rows, words, no, Array.isArray(info.asmMark), { SHEET, P, T, I, thin });
}

/** The rows in a box in the lower right corner. several: the part goes to several assemblies, their list written as large as it fits. Under the rows the model's own fields. */
function cornerBlock(rows, office, no, several, { SHEET, P, T, I, thin }) {
  const tb = [SHEET.w - 190, 10, SHEET.w - 10, 64];
  // the office's logo, name and address: at the right end of the rows under the assembly list, which keeps its whole width
  const box = hasOffice(office) ? tb[2] - OFFICE_BOX : tb[2];
  const last = tb[3] - 9 - (rows.length - 1) * 9;   // the row of the model and the date
  const job = office.job.length ? jobLines(office.job, tb[2] - tb[0] - 4, [1.8, 1.5], 1.5) : [], foot = job.length > 1 ? 11.2 : 12.5;
  P([[tb[0], tb[1]], [tb[2], tb[1]], [tb[2], tb[3]], [tb[0], tb[3]]], { w: 0.5, closed: true });
  rows.forEach((r, i) => {
    const y = tb[3] - 9 - i * 9;
    P([[tb[0], y - 2.2], [i && i < rows.length - 1 ? box : tb[2], y - 2.2]], thin);
    const h3 = !i && several ? Math.min(3, Math.max(1.8, 3 * 86 / textWidth(r[3], 3, true))) : 3;
    // beside the office's box a long value (a model's name) is written smaller, never into the box
    const [name, nh] = box < tb[2] ? fitText(r[1], 3, 86, i === 0) : [r[1], 3], [value, vh] = box < tb[2] ? fitText(r[3], h3, (i ? box : tb[2]) - tb[0] - 93, i === 0) : [r[3], h3];
    T(r[0], tb[0] + 2, y + 2.6, 1.9); T(name, tb[0] + 2, y - 0.6, nh, { bold: i === 0 });
    T(r[2], tb[0] + 92, y + 2.6, 1.9); T(value, tb[0] + 92, y - 0.6, vh, { bold: i === 0 });
  });
  P([[tb[0] + 90, job.length ? last - 2.2 : tb[1]], [tb[0] + 90, tb[3]]], thin);
  // who drew it: at the foot of the office's box, level with the date; with no box, beside the date
  const at = box < tb[2] ? box : tb[0] + 111, drawnTop = last + 6.8;
  if (box < tb[2]) officeBox({ P, T, I }, [box, office.drawnBy ? drawnTop : last - 2.2, tb[2], tb[3] - 11.2], office);
  if (office.drawnBy) {
    const [value, h] = fitText(office.drawnBy, 3, tb[2] - at - 3);
    P([[at, last - 2.2], [at, drawnTop]], thin);
    if (box < tb[2]) P([[box, drawnTop], [tb[2], drawnTop]], thin);
    T(t('sheet.side.drawn'), at + 2, last + 2.6, 1.9); T(value, at + 2, last - 0.6, h);
  }
  T(t(dimStyle().units === 'ftin' ? 'shopdwg.tb.footer-ftin' : 'shopdwg.tb.footer'), tb[0] + 2, foot, 1.9);
  job.forEach(([s, h], i) => T(s, tb[0] + 2, job.length > 1 ? last - 3.7 - 2.1 * i : last - 4.4, h));
  T(no, tb[2] - 2, foot, 1.9, { align: 'right' });
}

/** The office's own block (title-block.js), with the part's figures (mark, profile, material, length, quantity, weights) in a strip over it. */
function officePart(part, info, { SHEET, P, T, thin, items }, rows, no) {
  const { block } = info.office, side = SHEET.strip > 0, cells = rows.slice(0, 4).flatMap((r) => [[r[0], r[1]], [r[2], r[3]]]), rowH = 7.5, S = { P, T: (s, x, y, h, o) => T(s, x, y, h, o), items }, x1 = SHEET.w + SHEET.strip - 10;
  const boxes = items.map((q) => { if (q.k === 'text') { const w = textWidth(q.s, q.h, q.bold), x = q.x - (q.align === 'center' ? w / 2 : q.align === 'right' ? w : 0); return q.rot ? { x0: q.x - q.h, x1: q.x + 1, y0: q.y - w, y1: q.y + w } : { x0: x, x1: x + w, y0: q.y - 1, y1: q.y + q.h }; } const c = q.k === 'circle' ? [[q.c[0] - q.r, q.c[1] - q.r], [q.c[0] + q.r, q.c[1] + q.r]] : q.pts; return { x0: Math.min(...c.map((p) => p[0])), x1: Math.max(...c.map((p) => p[0])), y0: Math.min(...c.map((p) => p[1])), y1: Math.max(...c.map((p) => p[1])) }; }).filter((b) => b.x1 - b.x0 < SHEET.w - 25 || b.y1 - b.y0 < SHEET.h - 25);
  const k = side ? SHEET.strip / block.w : clearScale(block, SHEET, boxes, blockScales(block, SHEET, [180, 54 - 2 * rowH]), 2 * rowH + 1), left = side ? SHEET.w - 10 : x1 - block.w * k, w = x1 - left;
  const v = { project: info.model || '', ...(info.office.fields || {}), ...autoValues({ number: info.mark || '', title: t('shopdwg.title', { mark: info.mark || '' }), subtitle: plateText(part.profileName), scale: info.scale || '', sheet: info.sheet ? info.sheet + ' / ' + info.sheets : '', paper: paperName(SHEET.key), date: info.date || '', model: info.model || '', log: info.log || [], rev: info.rev || '' }) };
  drawBlock(S, block, left, 10, k, v, info.office);
  // the figures: over the block in the corner; down the side, at the foot of the drawing beside it
  const cw = side ? 180 : w, x = side ? SHEET.w - 12 - cw : left, y = side ? 12 : 10 + block.h * k, per = 4;
  P([[x, y], [x + cw, y], [x + cw, y + 2 * rowH], [x, y + 2 * rowH]], { w: 0.35, closed: true });
  P([[x, y + rowH], [x + cw, y + rowH]], thin);
  for (let i = 1; i < per; i++) P([[x + cw * i / per, y], [x + cw * i / per, y + 2 * rowH]], thin);
  cells.forEach(([a, b], i) => { const cx = x + cw * (i % per) / per + 1.5, cy = y + rowH * (i < per ? 1 : 0), room = cw / per - 3; let h = 2.6; while (h > 1.3 && textWidth(String(b || ''), h) > room) h -= 0.1; T(a, cx, cy + 4.9, 1.7); T(String(b || ''), cx, cy + 1.5, h); });
  if (side) P([[left, 10], [x1, 10], [x1, SHEET.h - 10], [left, SHEET.h - 10]], { w: 0.5, closed: true });
  const has = new Set(fieldsOf(block)), rest = [['sheet', no], ['date', info.date]].filter(([f, s]) => !has.has(f) && s).map(([f, s]) => t('tb.f.' + f) + ': ' + s), note = [...rest, t(dimStyle().units === 'ftin' ? 'shopdwg.tb.footer-ftin' : 'shopdwg.tb.footer')].join('   ');
  footLine(S, note, x1, jobsLeft(info.office.job, has, v));
}

/** The sheet of a plate with an outline (FX.852). Coordinates are from the lower left corner of its box, as in its NC and DXF. */
function shapedDrawing(part, info, g) {
  const { S, SHEET, k, items, dims, track, P, T, C, dimH, dimV, uniq, X0, n, thin, center } = g;
  const o = part.outline, L = part.length, w = part.profile.b, tk = part.profile.t, s = 1 / n;
  const top = SHEET.h - 52, Y0 = top - Math.max(w * s, 20) - 4;       // the face hangs under its heading
  const ex = (x) => X0 + x * s, ey = (y) => Y0 + (y + w / 2) * s;
  track.frame('part', ex, ey, [ex(0), ey(-w / 2), ex(L), ey(w / 2)]);   // for dimensions added on the sheet (dim-adjust.js)
  S.view('part', ex, ey, [ex(0), ey(-w / 2), ex(L), ey(w / 2)], partLook(part, 'u'));
  S.toView('part');
  T(t('shopdwg.view.plate') + ' ' + ratio(n), X0, top + 6, 3, { bold: true });
  const loops = [o.pts, ...(o.inner || [])];
  for (const l of loops) P(tessellate(l, 3).map(([x, y]) => [ex(x), ey(y)]), { w: 0.5, closed: true });
  const moreWelds = weldMarks(S, part, info, ex, ey);
  // corner numbers, just outside each corner (the same numbers as in the point table and in the app)
  let no = 0;
  const rows = [];
  loops.forEach((l, li) => l.forEach((p, i) => {
    no++;
    const prev = l[(i + l.length - 1) % l.length], next = l[(i + 1) % l.length];
    const a = [p[0] - prev[0], p[1] - prev[1]], b = [p[0] - next[0], p[1] - next[1]];
    const al = Math.hypot(...a) || 1, bl = Math.hypot(...b) || 1;
    let d = [a[0] / al + b[0] / bl, a[1] / al + b[1] / bl];
    const dl = Math.hypot(...d);
    d = dl > 1e-6 ? [d[0] / dl, d[1] / dl] : [0, 1];
    const convex = (p[0] - prev[0]) * (next[1] - p[1]) - (p[1] - prev[1]) * (next[0] - p[0]) > 0;
    const sg = (convex ? 1 : -1) * (li ? -1 : 1);
    if (no <= 60) T(String(no), ex(p[0]) + sg * d[0] * 3, ey(p[1]) + sg * d[1] * 3 - 0.8, 2, { align: 'center', bold: true });
    const r = radiusOf(p, next, p[2] || 0);
    rows.push([String(no), fmt1(p[0]), fmt1(p[1] + w / 2), r ? fmt1(r) : '']);
  }));
  for (const h of part.holes) {
    const r = Math.max(0.6, h.d / 2 * s);
    const [x, y] = g.hole([ex(h.x), ey(h.y)], h, r, s);
    P([[ex(h.x) - x - 1, ey(h.y)], [ex(h.x) + x + 1, ey(h.y)]], center);
    P([[ex(h.x), ey(h.y) - y - 1], [ex(h.x), ey(h.y) + y + 1]], center);
  }
  coneMarks({ part, mark: info.mark, ex, ey, rs: s, C, T });   // FX.1154
  edgeMarks({ part, mark: info.mark, ex, ey, T, P });   // FX.1153
  // positions along: every corner and hole, chained, then the overall length; up the right side the same for the heights
  const pts = loops.flat();
  // positions closer than their figures are left to the point and hole lists; too many: the overall only
  const spaced = (vals) => { const out = [vals[0]], end = vals[vals.length - 1]; for (const v of vals.slice(1, -1)) if ((v - out[out.length - 1]) * s >= 4 && (end - v) * s >= 4) out.push(v); out.push(end); return out; };
  const thinOut = (all, room) => { const vals = spaced(all); return vals.length > 2 && vals.length <= room ? vals : [vals[0], vals[vals.length - 1]]; };
  // the set's dimension style: which groups; any style but 'auto' draws them as the other drawings' rows
  const DS = dimStyle(), corners = DS.edges ? pts : [], holesAt = DS.holes ? part.holes : [], rowsOf = DS.style !== 'auto';
  const upLow = twoEnds(holesAt, 'y', 'x', w, uniq), along = (l) => thinOut(uniq([0, L, ...corners.map((p) => p[0]), ...l]), 24);
  const xs = along(upLow ? upLow[0] : holesAt.map((h) => h.x)), xsUp = upLow ? along(upLow[1]) : [];
  const ends = DS.heights ? twoEnds(holesAt, 'x', 'y', L, uniq) : null, heights = (l) => thinOut(uniq([-w / 2, w / 2, ...corners.map((p) => p[1]), ...l]), 16);
  const ys = DS.heights ? heights(ends ? ends[1] : holesAt.map((h) => h.y)) : [-w / 2, w / 2], ysLeft = ends ? heights(ends[0]) : [];
  let yChain = ey(-w / 2) - far(9), xEnd = ex(L) + far(ys.length > 2 ? 19 : 10);
  const rec = (dir) => ({ P, T, dimId: S.dimId, rec: (value, extra) => dims.push({ dir, value, label: String(value), ...extra }), begin: (d, from, sig) => track.begin('part', d, from, sig), end: track.end });
  // along, then its overall; up the side, then its overall (in this order: the sheet's content hash is made from it)
  if (xs.length > 2 && rowsOf) yChain = rowH(rec('h'), { vals: xs, at: ex, line: ey(-w / 2) - far(8), from: ey(-w / 2) - 1, ord: 'always', lo: ex(0) - 8, hi: ex(L) + 8 }) + far(8) - 0.5;
  else if (xs.length > 2) for (let i = 1; i < xs.length; i++) dimH(ex(xs[i - 1]), ex(xs[i]), yChain, ey(-w / 2) - 1, xs[i] - xs[i - 1]);
  if (xsUp.length > 2 && rowsOf) rowH(rec('h'), { vals: xsUp, at: ex, line: ey(w / 2) + far(8), from: ey(w / 2) + 1, ord: 'never', lo: ex(0) - 8, hi: ex(L) + 8 });
  else for (let i = 1; i < xsUp.length; i++) dimH(ex(xsUp[i - 1]), ex(xsUp[i]), ey(w / 2) + far(8), ey(w / 2) + 1, xsUp[i] - xsUp[i - 1]);
  if (DS.overall) dimH(ex(0), ex(L), yChain - far(8), ey(-w / 2) - 1, L);
  if (ys.length > 2 && rowsOf) xEnd = rowV(rec('v'), { vals: ys, at: ey, line: ex(L) + far(10), from: ex(L) + 1, ord: 'need' }) + far(5);
  else if (ys.length > 2) for (let i = 1; i < ys.length; i++) dimV(ey(ys[i - 1]), ey(ys[i]), ex(L) + far(10), ex(L) + 1, ys[i] - ys[i - 1]);
  if (ysLeft.length > 2 && rowsOf) rowV(rec('v'), { vals: ysLeft, at: ey, line: ex(0) - far(8), from: ex(0) - 1, ord: 'need' });
  else for (let i = 1; i < ysLeft.length; i++) dimV(ey(ysLeft[i - 1]), ey(ysLeft[i]), ex(0) - far(8), ex(0) - 1, ysLeft[i] - ysLeft[i - 1]);
  if (DS.overall) dimV(ey(-w / 2), ey(w / 2), xEnd, ex(L) + 1, w);
  // the height of the left end too when it differs from the width (a tapered web: its two depths)
  const left = uniq(pts.filter((p) => p[0] < 0.5).map((p) => p[1]));
  if (DS.overall && left.length >= 2 && Math.abs(left[left.length - 1] - left[0] - w) > 0.5) dimV(ey(left[0]), ey(left[left.length - 1]), X0 - 8, ex(0) - 1, left[left.length - 1] - left[0]);

  S.toView(null);
  // point table, in columns under the face
  let ly = yChain - 20;
  T(t('shopdwg.points'), 30, ly, 2.8, { bold: true });
  ly -= 5;
  const head = [t('shopdwg.points.no'), 'X', 'Y', t('shopdwg.points.r')], colW = [10, 18, 18, 16], block = colW.reduce((a, c) => a + c, 0) + 6;
  const perCol = Math.max(3, Math.floor((ly - 24) / 3.8) - 1), cols = Math.max(1, Math.min(Math.floor((SHEET.w - 225) / block), Math.ceil(rows.length / perCol)));
  for (let c = 0; c < cols; c++) {
    let x = 30 + c * block, y = ly;
    head.forEach((h, i) => { T(h, x + colW.slice(0, i).reduce((a, q) => a + q, 0), y, 2.2, { bold: true }); });
    P([[x, y - 1.2], [x + block - 6, y - 1.2]], thin);
    for (const r of rows.slice(c * perCol, (c + 1) * perCol)) { y -= 3.8; r.forEach((v, i) => T(v, x + colW.slice(0, i).reduce((a, q) => a + q, 0), y, 2.2)); }
  }
  if (rows.length > cols * perCol) T(t('shopdwg.points.more', { n: rows.length - cols * perCol }), 30, 18, 2.2);

  // section (the thickness), holes, notes
  const CX = SHEET.w - 48 * Math.max(k, 1), CY = SHEET.h - 62;
  const ns = sheetScale('sections', pickScale(Math.max(w, tk), 40 * k)), ss = 1 / ns;
  S.toView('section', ns);
  T(t('shopdwg.view.section', { scale: ratio(ns) }), CX, CY + Math.max(tk * ss, 8) / 2 + 8, 3, { bold: true, align: 'center' });
  P([[CX - w / 2 * ss, CY - tk / 2 * ss], [CX + w / 2 * ss, CY - tk / 2 * ss], [CX + w / 2 * ss, CY + tk / 2 * ss], [CX - w / 2 * ss, CY + tk / 2 * ss]], { w: 0.5, closed: true });
  dimH(CX - w / 2 * ss, CX + w / 2 * ss, CY - tk / 2 * ss - 8, CY - tk / 2 * ss - 1, w);
  T('t = ' + fmt1(tk), CX, CY - tk / 2 * ss - 15, 2.4, { align: 'center' });
  S.toView(null);

  // closer together (shopDrawing): the notes go on beside where they would stand on the title block, from the top again, and the list of beveled
  // edges and countersinks goes under the section, above them
  const lay = info.lay || { tight: 0 }, closer = lay.tight > 0, listed = prepBlockHeight(part) > 0, reach = [];
  if (listed) prepBlock({ part, mark: info.mark, T: (str, x, y, h) => reach.push(x + textWidth(str, h)), P: () => {}, x: 0, y: 0, minY: -1000 });   // how wide the list is
  const listAt = [SHEET.w - 13 - Math.max(0, ...reach), CY - tk / 2 * ss - 21];
  lay.more = lay.tight < 2 && (!listed || listAt[0] > xEnd + 3);   // clear of the face's own dimensions; the second time the notes are in narrow columns too
  let ny = closer && listed ? Math.min(yChain - 20, listAt[1] - 3 - Math.min(30, prepBlockHeight(part))) : yChain - 20, nx = Math.max(30 + cols * block + 8, SHEET.w - 185), wide = 0;
  const nyTop = ny, tableLow = rows.length > cols * perCol ? 0 : ly - 3.8 * Math.min(perCol, rows.length);
  let right = SHEET.w - 12;   // where the notes end
  /** A line of the notes, `step` under the last one; with no room beside either, they go on under the point table, left of the title block. */
  const note = (str, step, h = 2.5, o = {}) => {
    ny -= step;
    if (closer && nx > 30 && ny < CORNER_TOP + 0.5 && nx + wide + 46 < SHEET.w) { nx += wide + 6; ny = nyTop; wide = 0; }
    else if (closer && nx > 30 && ny < CORNER_TOP + 0.5 && tableLow > 24) { nx = 30; ny = tableLow - 7; right = besideBlock(SHEET); }
    (closer ? wrapText(str, h, Math.min(right - nx, lay.tight > 1 ? 50 : Infinity), o.bold) : [str]).forEach((line, i) => { if (i) ny -= h + 0.8; T(line, nx, ny, h, o); wide = Math.max(wide, textWidth(line, h, o.bold)); });
  };
  note(t('shopdwg.holes'), 0, 2.8, { bold: true });
  const groups = new Map();
  for (const h of part.holes) { const d = holeSize(h, holeText); groups.set(d, (groups.get(d) || 0) + 1); }
  if (!groups.size) note(t('shopdwg.holes.none'), 4.5, 2.5);
  for (const [d, count] of groups) note(t('shopdwg.holes.plate', { n: count, d }), 4.5, 2.5);
  for (const line of slantNotes(part, holeText)) note(line, 4.2, 2.3);
  if (closer && ny - 3.8 * Math.min(8, part.holes.length) < CORNER_TOP + 0.5 && nx + wide + 46 < SHEET.w) { nx += wide + 6; ny = nyTop; wide = 0; }
  const list0 = items.length;
  ny = holeList(part.holes.map((h) => t('shopdwg.hole.at', { d: holeSize(h, fmt1), x: fmt1(h.x), y: fmt1(h.y + w / 2) })), { T, x: nx, y: ny, right: SHEET.w - 12, low: closer ? CORNER_TOP + 1 : 68 + 45, least: closer ? 1 : 8 });
  for (const i of items.slice(list0)) wide = Math.max(wide, i.x - nx + textWidth(i.s, i.h));
  if (info.weld) note(t('shopdwg.weld', { weld: info.weld }), 6, 2.5);
  for (const line of info.weldLines || []) note(line, 4.2, 2.2);
  if (moreWelds) note(t('shopdwg.weld.more', { n: moreWelds }), 4.5, 2.5);
  note(t('shopdwg.area', { area: (outlineArea(o) / 1e6).toFixed(4), cut: fmtLen(outlinePerimeter(o)) }), 6, 2.4);
  note(t('shopdwg.origin'), 4.5, 2.2);
  for (const line of endCutNotes(part)) note(line, 4.5, 2.2);   // not in the outline: said
  for (const line of coneLines(part)) note(line, 4.2, 2.2);   // FX.1154
  for (const q of offNotes(part.holes.length > 0)) note(t(q), 4.2, 2.2);
  prepBlock({ part, mark: info.mark, T, P, ...(closer ? { x: listAt[0], y: listAt[1], minY: nyTop + 7 } : { x: nx, y: ny - 6, minY: 68 }) });   // FX.1153 + FX.1154

  return { w: SHEET.w + SHEET.strip, h: SHEET.h, paper: SHEET.key, S, scale: { length: n, depth: n }, title: (ctx, id) => titleBlock(part, { ...info, scale: ratio(n) }, { ...g, ctx, id }) };
}
/**
 * Where each hole of a plate is, a line for each: eight under each other, or in columns to `right` as long as they need to be. What does not fit over `low`
 * (the notes and the title block have to go under it) is counted, with where to find it. → the y of the lowest line
 */
function holeList(lines, { T, x, y, right, low, least = 8 }) {
  const H = 2.2, step = 3.8, wide = Math.max(0, ...lines.map((s) => textWidth(s, H))) + 5, cols = Math.max(1, Math.floor((right - x + 5) / wide)), most = Math.max(least, Math.floor((y - low) / step));
  const rows = Math.min(most, Math.max(8, Math.ceil(lines.length / cols))), shown = lines.length <= rows * cols ? lines.length : rows * cols - 1;
  lines.slice(0, shown).forEach((s, i) => T(s, x + Math.floor(i / rows) * wide, y - step * (i % rows + 1), H));
  if (shown < lines.length) T(t('shopdwg.holes.more', { n: lines.length - shown }), x, y - step * (rows + 1), H);
  return y - step * (shown < lines.length ? rows + 1 : Math.min(rows, shown));
}
/** A sheet's thickness or bend radius: gauges are hundredths of a millimeter apart, and sixteenths of an inch would lose them. */
const gauge = (v) => (dimStyle().units === 'ftin' ? (v / 25.4).toFixed(3) + '"' : String(Math.round(v * 100) / 100 + 0));
const fmt1 = (v) => (dimStyle().units === 'ftin' ? lenText(v) : String(Math.round(v * 10) / 10 + 0));

/**
 * Where a weld to `other` meets a plate, in the plate's own (x along it, y across it): where the other part's line passes through its
 * face (an end plate, a base plate: welded round the section, on the face), else the middle of its edge nearest that line (a tab, a
 * stiffener, a gusset: welded along that edge). { x, y, face }.
 */
export function weldSpot(part, other, w = null) {
  if (w?.hand && part.shell) return nearFlat(part.shell, inShell(part, handTip(w)));   // on its pattern
  if (w?.hand) { const q = toLocal(part.frame, handTip(w), part.voff || 0); return { x: q.x, y: q.u, face: false }; }   // put in by hand: where it was put
  const L = part.length, w2 = part.profile.b / 2, f = other.frame, vo = other.voff || 0, ext = 60;
  const at = (t) => { const q = toLocal(part.frame, [0, 1, 2].map((i) => f.o[i] + f.x[i] * t + f.v[i] * vo), part.voff || 0); return [q.x, q.u, q.v]; };
  const a = at(-ext), b = at(other.length + ext);
  if (a[2] * b[2] < 0) {   // the line goes through the plate's plane: on its face when it does so inside the plate
    const k = a[2] / (a[2] - b[2]), x = a[0] + (b[0] - a[0]) * k, y = a[1] + (b[1] - a[1]) * k;
    if (x > 0 && x < L && y > -w2 && y < w2) {
      if (!(w?.zone && other.profile?.d && (w.dc || w.whereKey === 'endplate.weld.reinf'))) return { x, y, face: true };
      const h = w.zone * (other.profile.d / 2 - (w.dc ? 0 : other.profile.tf || 0)), v = [0, 1].map((i) => dot(f.v, i ? part.frame.u : part.frame.x) * h); return { x: x + v[0], y: y + v[1], face: true };   // a flange's own weld on the end plate
    }
  }
  const pts = part.outline ? part.outline.pts.map(([x, y]) => [x, y]) : [[0, -w2], [L, -w2], [L, w2], [0, w2]];
  // a doubler lies all along the column's line: which of its edges a weld is on is known by the weld
  const way = { 'stiff.weld.doubler-side': 0, 'stiff.weld.doubler-end': 1, 'endplate.weld.stiff-flange': 0, 'endplate.weld.stiff-plate': 0 }[w?.whereKey], on = (p, q) => way === undefined || (Math.abs((q[0] - p[0]) * (b[0] - a[0]) + (q[1] - p[1]) * (b[1] - a[1])) > 0.7 * Math.hypot(q[0] - p[0], q[1] - p[1]) * Math.hypot(b[0] - a[0], b[1] - a[1])) === (way === 0);
  const d = [0, 1, 2].map((i) => b[i] - a[i]), dd = d[0] * d[0] + d[1] * d[1] + d[2] * d[2];
  if (w?.whereKey === 'stiff.weld.to-flange-cjp') {   // a stiffener's end, at the flange
    const e = pts.map((p, i) => [p, pts[(i + 1) % pts.length]]).filter(([p, q]) => Math.abs(p[0]) < 1 && Math.abs(q[0]) < 1)[0]; if (e) return { x: 0, y: (e[0][1] + e[1][1]) / 2, face: false };
  }
  if (w?.whereKey === 'moment.weld.tab-side' || w?.whereKey === 'moment.weld.tab-web') {   // the plate on a beam's web: the edge farthest from the column, towards the middle of the beam
    const c = [L / 2, 0], g = [(a[0] + b[0]) / 2 - c[0], (a[1] + b[1]) / 2 - c[1]], n = Math.hypot(...g) || 1, along = (p) => ((p[0] - c[0]) * g[0] + (p[1] - c[1]) * g[1]) / n;
    const e = pts.map((p, i) => { const q = pts[(i + 1) % pts.length]; return { x: (p[0] + q[0]) / 2, y: (p[1] + q[1]) / 2, far: Math.min(along(p), along(q)) }; }).reduce((p, q) => (q.far > p.far + 1e-6 ? q : p));
    return { x: e.x, y: e.y, face: false };
  }
  let best = null;
  pts.forEach((p, i) => {
    const q = pts[(i + 1) % pts.length], m = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2, 0];
    const k = Math.max(0, Math.min(1, ((m[0] - a[0]) * d[0] + (m[1] - a[1]) * d[1] + (m[2] - a[2]) * d[2]) / dd)), dist = Math.hypot(m[0] - a[0] - d[0] * k, m[1] - a[1] - d[1] * k, m[2] - a[2] - d[2] * k);
    if (Math.hypot(q[0] - p[0], q[1] - p[1]) > 1 && on(p, q) && (!best || dist < best.dist - 1e-6)) best = { x: m[0], y: m[1], face: false, dist };
  });
  return best;
}
/** A plate's welds as AWS symbols on its own drawing (info.welds: [{ w, other, mark }]): the arrow where each weld is made, the part it is welded to in the tail. As many as stay readable; returns how many are left out, for a note. */
const WELD_SYMBOLS = 8;
/** The look of a weld on the face away from the reader: what was on the arrow's side is on the other. */
const turnedOver = (look) => (look.hand ? { ...look, hand: { ...look.hand, arrow: look.hand.other || null, other: look.hand.arrow || null } } : look);
function weldMarks(sheet, part, info, ex, ey) {
  const crowded = (info.welds || []).some(({ w }) => w.dc || /^(endplate\.weld\.|moment\.weld\.tab|stiff\.weld\.to-flange-cjp)/.test(w.whereKey || ''));   // a plate of a prequalified connection has many welds: off its holes and inside the frame
  const holes = crowded ? sheet.items.filter((q) => q.k === 'circle').map((q) => ({ x0: q.c[0] - q.r - 0.8, x1: q.c[0] + q.r + 0.8, y0: q.c[1] - q.r - 0.8, y1: q.c[1] + q.r + 0.8 })) : [];
  const S = { ...sheet, taken: holes, open: (box) => ((!crowded && !roundingSizes()) || box.x0 > 12) && !S.taken.some((b) => b.x0 < box.x1 && box.x0 < b.x1 && b.y0 < box.y1 && box.y0 < b.y1) }, seen = new Set();
  let left = 0;
  for (const { w, other, mark } of info.welds || []) {
    const at = other && weldSpot(part, other, w), key = at && [Math.round(at.x), Math.round(at.y), w.kind, w.size, ...(w.hand ? [w.hand] : [])].join();
    if (!at || seen.has(key)) continue;
    if (seen.size >= WELD_SYMBOLS) { left++; continue; }
    seen.add(key);
    const tip = [ex(at.x), ey(at.y)];
    S.mark('weld', weldId(w), tip, () => drawWeldSymbol(S, tip, w.size, { ...(part.shell && at.v < -part.shell.t / 4 ? turnedOver(weldLook(w)) : weldLook(w)), tail: mark || '', dir: at.x > part.length / 2 ? 1 : -1, reach: 6 }));
  }
  return left;
}

/** How much of a template is kept beyond its shortest point: a band to wrap round the tube, with a straight edge to set it square by. */
const TPL_BAND = 25;
/**
 * The full-size templates of a round tube's saddle cuts (saddle.js): for each cut end, the cut unrolled round the outside of the tube at
 * 1:1, on as many sheets as its circumference needs, with a line to join them on. Each sheet has the degrees along the tube's end, a
 * 100 mm line to check the print by, and the part's title block. [] when the part has none, or one is too deep for the sheet.
 */
export function saddleSheets(part, info = {}) {
  if (info.dims) return withDims(info.dims, () => saddleSheets(part, { ...info, dims: null }));
  const p = part.profile, out = [];
  if (p.kind !== 'CHS' || !part.endCuts) return out;
  const SHEET = withStrip(paperOf(info.paper), info.block, info.office?.block), x0 = 30, W = SHEET.w - 60, yb = 84, room = SHEET.h - 64 - yb, C = Math.PI * p.depth;
  for (const end of ['start', 'end']) {
    const S = part.endCuts[end]?.saddle;
    if (!S && !part.endCuts[end]?.wrap) continue;
    const rows = unroll(part, end, 360), far = Math.max(...rows.map((r) => r.back)), tall = far + TPL_BAND;
    if (tall > room) continue;   // deeper than the sheet: the part drawing's ordinates are the way
    const pages = Math.max(1, Math.ceil((C - 0.01) / W));
    for (let k = 0; k < pages; k++) {
      const items = [], a0 = k * W, a1 = Math.min(C, a0 + W), X = (a) => x0 + a - a0;
      const P = (pts, o = {}) => items.push({ k: 'path', pts, w: o.w ?? 0.35, dash: o.dash || null, closed: !!o.closed, fill: !!o.fill });
      const T = (str, x, y, h = 2.5, o = {}) => items.push({ k: 'text', s: unitText(String(str)), x, y, h, align: o.align || 'left', rot: o.rot || 0, bold: !!o.bold });
      const thin = { w: 0.18 }, join = { w: 0.25, dash: [4, 1, 0.6, 1] };
      P([[10, 10], [SHEET.w - 10, 10], [SHEET.w - 10, SHEET.h - 10], [10, SHEET.h - 10]], { w: 0.5, closed: true });
      // the band: the tube's end below, a straight edge above, the cut between them
      const at = (a) => { const f = a / C * 360, i = Math.min(359, Math.floor(f)), q = f - i; return rows[i].back * (1 - q) + rows[i + 1].back * q; };
      const cut = [[X(a0), yb + at(a0)]];
      for (const r of rows) if (r.arc > a0 && r.arc < a1) cut.push([X(r.arc), yb + r.back]);
      cut.push([X(a1), yb + at(a1)]);
      P(cut, { w: 0.6 });
      P([[X(a0), yb], [X(a1), yb]], thin); P([[X(a0), yb + tall], [X(a1), yb + tall]], { w: 0.35 });
      for (const [a, first] of [[a0, true], [a1, false]]) {
        const seam = (first && k === 0) || (!first && k === pages - 1);
        P([[X(a), yb - 6], [X(a), yb + tall + 6]], seam ? { w: 0.35 } : join);
        T(seam ? t('shopdwg.tpl.seam') : t('shopdwg.tpl.join', { n: first ? k : k + 1 }), X(a) + (first ? 1.5 : -1.5), yb + tall + 2.5, 2.2, { align: first ? 'left' : 'right' });
      }
      for (let d = 0; d <= 360; d += 15) { const a = C * d / 360; if (a < a0 - 1e-6 || a > a1 + 1e-6) continue; P([[X(a), yb - (d % 90 ? 2 : 4)], [X(a), yb + at(a)]], thin); if (X(a) > x0 + 3 && X(a) < x0 + W - 3) T(d + '°', X(a), yb - 7.5, d % 90 ? 2 : 2.6, { align: 'center', bold: d % 90 === 0 }); }
      T(t('shopdwg.saddle.end'), X(a0) + 2, yb + 1.2, 2); T(t('shopdwg.tpl.keep'), X(a0) + 2, yb + tall - 3.5, 2);
      for (const it of items.slice(1)) it.vw = 'template';   // for a CAD file (cad-sheet.js)
      // what it is, and a line to check the print's size by
      const hy = SHEET.h - 37;   // under the part's own title, which the title block writes
      T(t('shopdwg.tpl.title', { mark: info.mark || '', end: t('shopdwg.end.' + end) }) + (pages > 1 ? '   ' + t('shopdwg.sheet-of', { n: k + 1, of: pages }) : ''), 30, hy, 4, { bold: true });
      T(saddleNotes({ ...part, endCuts: { [end]: part.endCuts[end] } })[0] || '', 30, hy - 6, 2.6);
      T(t('shopdwg.tpl.how', { d: fmt1(p.depth), around: fmt1(C) }), 30, hy - 11, 2.5);
      P([[30, 70], [130, 70]], { w: 0.5 }); for (const x of [30, 130]) P([[x, 68], [x, 72]], { w: 0.5 });
      T(t('shopdwg.tpl.check'), 30, 64, 2.3);
      const tb0 = items.length, name = (info.mark || '') + ' T' + (out.length + 1);
      titleBlock(part, { ...info, scale: ratio(1), mark: name, sheet: null }, { SHEET, P, T, thin, items });
      out.push({ w: SHEET.w + SHEET.strip, h: SHEET.h, paper: SHEET.key, items, dims: [], scale: { length: 1, depth: 1 }, tb0, cad: { scales: { template: 1 }, titleAt: tb0 }, hash: contentHash(items.slice(0, tb0)), template: { end, page: k + 1, pages, from: a0, to: a1 }, name });
    }
  }
  return out;
}

/** A part as it comes from the rolls, on the sheet after its drawing (roll-sheet.js), or null: it is on the drawing itself, or this paper is too small. */
function rolledPage(part, info, roll, ctx, id) {
  if (!roll || roll.here || !roll.page.plan) return null;
  const go = () => {
    const SHEET = withStrip(paperOf(info.paper), info.block, info.office?.block), S = sheetBuilder(), { items, dims, track, P, T, C } = S, name = onPage(info.mark || ''), n = roll.page.plan.n;
    P([[10, 10], [SHEET.w - 10, 10], [SHEET.w - 10, SHEET.h - 10], [10, SHEET.h - 10]], { w: 0.5, closed: true });
    drawRolled(S, roll.R, roll.page.box, roll.page.plan);
    const title = (cx, sid) => titleBlock(part, { ...info, mark: name, sheet: null, scale: ratio(n) }, { S, SHEET, k: SHEET.k, items, dims, track, P, T, C, thin: { w: 0.18 }, ctx: cx, id: sid });
    return finished({ id: id + ROLLED, kind: 'shop', own: part.id, w: SHEET.w + SHEET.strip, h: SHEET.h, paper: SHEET.key, S, scale: { length: n, depth: n }, title }, ctx);
  };
  part = straight(part);   // its length in the title block is the one it is cut to
  return withDims(info.dims || dimStyle(), () => onPaper(info, go));
}

/**
 * A part's welds are its assembly's, not its mark's: pieces with one mark can be welded differently. The ways they are, the first being the drawn
 * piece's: [{ asm: their assembly marks, welds, in: Set of them all, first: Set of what the first weld of its pieces is (weldLine names that one) }];
 * one way = nothing to add to the sheet.
 */
export function weldWays(weldsOf, marks, row) {
  const ways = new Map();
  for (const id of row.ids) {
    const welds = weldsOf.get(id) || [], key = welds.map((w) => JSON.stringify(weldForm(w))).sort().join();
    if (!ways.has(key)) ways.set(key, { asm: new Set(), welds, first: new Set() });
    if (welds.length) ways.get(key).first.add(JSON.stringify(weldForm(welds[0])));
    ways.get(key).asm.add(marks.asmMark.get(marks.asmOf.get(id)) || '');
  }
  const names = (s) => { const l = [...s].sort((a, b) => a.localeCompare(b, 'en', { numeric: true })); return l.slice(0, 4).join(', ') + (l.length > 4 ? ' …' : ''); };
  return [...ways.values()].map((w) => ({ asm: names(w.asm), welds: w.welds, in: w.asm, first: w.first }));
}
const WAY_LINES = 6;   // lines of welds on a plate's sheet, 3 on a small one, 1 beside a list of its bevels; the assembly drawings have them all
/** Those ways in words, for a plate each; a member's sheet only says that they differ. here: Set of the weldIds whose symbol is changed on this sheet only (sheet-context.js optionsFor): the words send to it. */
export function weldLines(ways, marks, plate, w, most, here = null) {
  if (!plate) {
    if (new Set(ways.filter((w) => w.welds.length).map((w) => w.welds.map((x) => JSON.stringify(weldForm(x))).sort().join())).size > 1) return [t('shopdwg.weld.differ')];
    return new Set(ways.flatMap((w) => [...w.first])).size > 1 ? [t('shopdwg.weld.unlike')] : [];   // the same welds, drawn in another order: the line of the first one is not true of every piece
  }
  if (ways.length < 2) return [];
  const twice = (m) => ways.filter((w) => w.in.has(m)).length > 1, mixed = ways.some((w) => [...w.in].some(twice)), tail = mixed ? [t('shopdwg.weld.unlike')] : [];   // two ways in one assembly: its mark does not tell them apart
  if (mixed && ways.every((w) => [...w.in].every(twice))) return tail;
  if (mixed) most--;
  const out = [];
  for (const [i, q] of ways.entries()) {
    const l = wrapped(unitText(t('shopdwg.weld.in', { asm: q.asm, weld: [...new Set(q.welds.map((x) => (here?.has(weldId(x)) ? t('shopdwg.weld.here') : weldWords(x, marks))))].join('; ') || '-' })), w, 2.3);
    if (i && out.length + l.length > most) return [...out, t(mixed ? 'shopdwg.weld.unlike' : 'shopdwg.weld.differ')];
    out.push(...l);
  }
  return [...out, ...tail];
}
/** The first weld of a part in words, for the notes of its drawing. That of a plate with itself has no words for its place: then no comma hangs after its kind. */
export function shopWeldText(w) {
  const text = t(w.kind === 'pjp' ? (w.size && w.groove?.depth && w.groove?.angle ? 'app.shop.weld.pjp' : 'app.shop.weld.pjp-pending') : w.kind === 'cjp' ? 'app.shop.weld.cjp' : w.size ? 'app.shop.weld' : 'app.shop.weld.pending', { size: w.size, s: Math.round((w.groove?.depth || 0) * 10) / 10, e: Math.round((w.groove?.throat || 0) * 10) / 10, where: whereOf(w).toLowerCase() });
  return whereOf(w) || w.between[0] !== w.between[1] ? text : text.replace(/[,\s]+$/, '');
}
/** The one line about a part's weld that info.weld gives, for when all its pieces are welded alike; likewise. */
export function weldLine(info, part, welds, here = null) {
  const changed = here && welds?.some((w) => here.has(weldId(w)));
  return !info.weld ? '' : changed ? [info.weld(part, (w) => here.has(weldId(w))), t('shopdwg.weld.here')].filter(Boolean).join('; ') : info.weld(part);
}

/**
 * Every part mark's shop drawing, in the marks' order: what would otherwise be made one selection at a time.
 * Each sheet is drawn with what it has of its own (sheet-context.js optionsFor: paper, dims, scale), and packSheets (part-sheets.js) may then put several parts on one.
 * info: state (the model's, with built and marks from here), model, date, paper, block, office (as shopDrawing's), weld(part, skip?) → the weld line for that part or '', of its first weld that is not skip(weld), issues (state.issues: each sheet's revision).
 * A sheet's id is 'shop:<mark>' and its drawing number the mark; hash (issues.js contentHash) and rev, as on the drawing set's
 * sheets, so a part drawing is issued and shows as changed the same way. partMarks: the marks an issue keeps (kept-marks.js).
 */
export function shopSet(built, marks, info = {}) {
  if (info.state) marks = sheetRows(info.state, marks);
  const again = () => makeShopSet(built, marks, info).sheets;
  return { ...makeShopSet(built, marks, info, issuedElsewhere(info.issues, again)), plain: () => plainHashes(again) };   // plain(): for issues.js planIssue
}
const makeShopSet = (built, marks, info, plain = null) => roundSizes(sheetGenOn(info.state), () => shopSheets(built, marks, info, plain));
function shopSheets(built, marks, info, plain) {
  const byId = new Map(built.parts.map((p) => [p.id, p]));
  const rows = marks.parts.filter((r) => byId.has(r.ids[0]));
  const refused = rows.filter((r) => shopRefusal(byId.get(r.ids[0]))).map((r) => r.mark);
  const good = rows.filter((r) => !refused.includes(r.mark)), weldsOf = new Map();
  for (const w of built.welds) for (const id of w.between) (weldsOf.get(id) || weldsOf.set(id, []).get(id)).push(w);
  const ctx = contextOf({ ...info, built, marks });
  ctx.plain = plain;
  if (ctx.state && ctx.recs.userCuts?.size) ctx.noRoom = fullPages(ctx, { paper: info.paper, block: info.block, office: info.office || null, dims: info.dims || dimStyle(), scale: null });   // no mark to a view that its sheet has no room for
  const pack = packPlan(good, byId, ctx);   // the parts on a sheet with others are drawn there (packSheets); null without any
  const sheets = (pack?.alone || good).map((r, i) => {
    const part = byId.get(r.ids[0]);
    const id = 'shop:' + r.mark, o = optionsFor(ctx, id, { kind: 'shop', part }), paper = o.paper ?? info.paper, dims = o.dims || info.dims || null, log = sheetLog(info.issues, id), rev = log.length ? log[log.length - 1].rev : '';
    const ways = weldWays(weldsOf, marks, r), welds = shopWelds(part, { weldsOf, byId, marks, ways, state: ctx.state }), lines = withDims(dims, () => weldLines(ways, marks, part.profile.kind === 'PL', Math.min(150, withStrip(paperOf(paper), info.block, info.office?.block).w - 206), paperOf(paper).h >= 250 ? WAY_LINES : part.preps?.length ? 1 : 3, o.welds));
    const said = withDims(dims, () => [...(r.sent ? [t('send.sheet.qty', { send: r.sent, n: r.count })] : []), ...partLines(ctx, r, part)]).flatMap((q) => wrapped(q, 105, 2.3));   // the finish, what is mixed, where it goes (mark-notes.js)
    const bare = ctx.state ? withDims(dims, () => paintLines(ctx, r)) : [];   // where it gets no paint: long, so where the sheet has room
    if (lines.length) for (const q of welds) q.mark = (q.mark + ' (' + ways[0].asm + ')').trim();   // a plate's welds, for their symbols
    const drawn = marks.byRule?.asRow(part) ?? part, { roll, ...sheet } = shopDrawing(drawn, { id, ctx, scale: o.scale, issues: info.issues, welds, dims, rev, mark: r.mark, asmMark: asmsOf(marks, r), count: r.count, model: info.model, date: info.date, paper, block: info.block, office: info.office, log, weld: lines.length ? '' : weldLine(info, part, weldsOf.get(part.id), o.welds), weldLines: said.length ? [...lines, ...said] : lines, ...(bare.length ? { paint: bare, paintSee: paintSee(ctx, r) } : {}), sheet: i + 1, sheets: pack?.total || good.length });
    const own = { ...sheet, id, number: r.mark, title: t('shopdwg.title', { mark: r.mark }), rev, partMarks: [r.mark], mark: r.mark, partId: part.id, ids: r.ids, count: r.count, profileName: part.profileName, length: part.curve ? part.curve.dev : part.length };
    // a round tube's saddle cuts: their full-size templates follow its drawing
    const tpls = saddleSheets(part, { dims, mark: r.mark, asmMark: own.asmMark, count: r.count, model: info.model, date: info.date, paper, block: info.block, office: info.office, rev })
      .map((q, n) => ({ ...q, id: id + ':t' + (n + 1), ...issuedHash(q.hash, id + ':t' + (n + 1), info.issues, plain), number: q.name, title: t('shopdwg.tpl.title', { mark: r.mark, end: t('shopdwg.end.' + q.template.end) }), rev, partMarks: [r.mark], mark: r.mark, partId: part.id, ids: r.ids, count: r.count, profileName: part.profileName, length: own.length }));
    const { paper: pg, ...rest } = o, log1 = sheetLog(info.issues, id + ROLLED), rev1 = log1.length ? log1[log1.length - 1].rev : '';   // it is issued on its own
    const page = rolledPage(drawn, { ...info, ...rest, paper: pg ?? info.paper, dims, rev: rev1, log: log1, mark: r.mark, asmMark: asmsOf(marks, r), count: r.count }, roll, ctx, id);
    const as = page && { ...page, template: { rolled: true }, number: onPage(r.mark), title: t('roll.sheet.title', { mark: r.mark }), rev: rev1, partMarks: [r.mark], mark: r.mark, partId: part.id, ids: r.ids, count: r.count, profileName: part.profileName, length: own.length };
    return [own, ...(as ? [as] : []), ...tpls];
  }).flat();
  const all = packSheets(sheets, ctx), counts = new Map(marks.parts.map((r) => [r.mark, r.count]));
  for (const s of all) Object.assign(s, saidQty(info.issues, s.id, s.partMarks, counts, info.state?.keptMarks));   // how many are to be made is in the title block, which the hash leaves out
  return { sheets: all, refused };
}
