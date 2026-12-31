/* SPDX-License-Identifier: Apache-2.0 */
/**
 * connections.js — the connections DetailCraft builds, as generators. No DOM. Millimeters.
 * A connection stores only its type, the parts it joins and its parameters; its plate, holes, bolts,
 * welds and the cut-back of the parts it joins are made again from those whenever the model is built
 * (build.js), so moving or resizing a member carries its connections along.
 *
 *   endplate  — beam to column flange or web (0.4 D6), bolted end plate (flush, or extended with extTop/extBottom)
 *   sheartab  — beam to column flange or web, square, skewed in plan or sloped (0.4 D5, D7): a plate shop-welded to the
 *               column, the beam web bolted to it with one vertical row; the beam is cut back clear of the column by
 *               `gap` at its nearest corner, so a skewed or sloped beam is cut further back (the shop cuts its end to suit)
 *   clipangle — beam to column flange or web, square and level: one or two angles on the beam web, bolted or welded to it in the
 *               shop, bolted on site to the column through their other legs, or welded to it on site or in the shop (colJoin 1, 2). They ship with the beam, or
 *               with the column when they are welded to it in the shop
 * A shear tab or clip angles can also hold a beam at another beam's web (a girder): `column` then names the girder. Where the beam's
 * flanges would run into the girder's, the beam is coped, or (shear tab) it stops clear of the flange and the plate reaches out to it.
 *   moment    — beam to column flange or web, square in plan, level or sloped: a plate on each beam flange, shop-welded to the column and bolted to
 *               the flange on site, and a shear tab for the web. At a column's web the flange plates fill the column between its flanges
 *               and narrow out to the beam
 *   purlin    — a tube, channel or Z running over a beam, bolted to a plate that stands on the beam's top (purlin.js)
 *   baseplate — column base plate with anchor rods
 *   gusset    — a brace end at a column or beam (0.4 D22): a gusset plate shop-welded to that support, in the plane of
 *               the brace and the support's axis; an angle (through the leg lying in that plane) or a flat bar is bolted to
 *               it with one line of bolts, a tube is slotted over it and welded (knife plate). The brace is cut back clear
 *               of every member at the joint and of a base plate there. Stored as { brace, end, support }.
 *               With `tube` 1 the tube has a plate slotted into it in the shop, and that plate is bolted to the gusset; the gusset can then
 *               be a plate that is already in the model (`support` names it), which is only drilled
 *   splice    — two I-shapes end to end, of one profile or of depths within SPLICE_DEPTH_MAX (beam or column, 0.4 D21): bolted flange cover plates outside both
 *               flanges and web cover plates on both sides of the web; each piece is cut back so the ends are jointGap apart. Stored as
 *               { a, aEnd (a's end at the joint), b }; the plates ship bolted to a (its assembly), not welded.
 *   mitre     — two I-shapes meeting at an angle (0.7.1 71.20, DC-AUTO-CONNECTIONS): both ends cut on the plane that halves the
 *               angle (a plane cut, `planes` below, not a setback), and optionally an end plate welded to each end, the two plates
 *               bolted together, and a pair of web stiffeners in each member. Stored as { a, aEnd, b, bEnd }; each plate and its
 *               stiffeners belong to their own member's assembly; the bolts are site bolts of the connection.
 *
 * The defaults are starting values to edit, not design values: DetailCraft does not design
 * connections (no strength checks). Spacing and edge checks are warnings: EN 1993-1-8:2005 Table 3.3 minimums
 * (e1, e2 ≥ 1.2·d0; p1 ≥ 2.2·d0; p2 ≥ 2.4·d0, d0 = hole diameter), or, where AISC applies, ANSI/AISC 360-22 (bolt-limits.js).
 */
import { frame, add, sub, mul, dot, norm, len, cross } from './geom.js';
import { getProfile, plateName, PL_MAX_T, PL_MAX_W } from './profiles.js';
import { lineOfMember, seenAt, seenBy } from './curve-shape.js';   // what a joint sees of a member of several runs or a helix
import { defineKind, extendKind, allParams, DEFAULTS_OF, isBeamEnd, membersOf, mainOf, connKind, takenBeamEnds, rowOf, kindHas, kindAsk, setting } from './conn-kinds.js';   // what depends on a connection's type
import { ANGLE_RANGE, GAP_MAX } from './prep.js';
import { reverseLoop, outlineOf, tessellate } from './plate.js';
import { t } from './i18n.js';
import { slotCheck } from './slot.js';
import { whereAt } from './sheet-lang.js';
import { materialOf } from './aisc/materials.js';
import { enMin, edgeMin, spaceMin } from './bolt-code.js';   // the EN distances, for the bolts held to EN; AISC's are looked at on the finished parts (bolt-limits.js)

/** The weld of a beam's or a column's flanges to its plate: fillets all round (0), or a groove. */
export const FLANGE_JOINT = Object.freeze({ fJoint: 0, fBevel: 0, fRoot: 0, fBack: 0, fDepth: 0, fThroat: 0, fDouble: 0 });
export const ENDPLATE_DEFAULTS = Object.freeze({
  tp: 20, width: 180, extTop: 0, extBottom: 0,
  boltD: 20, hole: 22, grade: 'A325', rows: 4, pitch: 75, gauge: 100, allowance: 30,
  weld: 8, plateGrade: 'A36',
  // 0.14 MW.502: column stiffeners in line with the beam flanges (off by default; a joint to a column flange only)
  mid: 0, boltL: 0,   // mid: the space between the upper and the lower half of the rows (a joint bolted round both flanges), 0 = all rows evenly; boltL: the bolts' length, 0 = from the grip
  cstSides: 0, cstT: 12, cstWidth: 0, cstClip: 20, cstWeld: 6,   // sides 0 none, 1 one side of the web, 2 both; width 0 = out to the flange tip
  // the beam's flanges to the plate (GROOVE below): 0 fillets all round (weld), 1 CJP, 2 PJP; the web stays filleted (weld)
  ...FLANGE_JOINT,
  // a haunch under the beam at the plate (0 = none): haunchD deep at the plate, haunchL long along the beam's bottom flange, a
  // triangular web haunchTw thick and a sloped flange haunchTf × haunchBf (0 = the beam's flange width); the plate reaches down to it
  haunchD: 0, haunchL: 600, haunchTw: 10, haunchTf: 12, haunchBf: 0,
});
export const SHEARTAB_DEFAULTS = Object.freeze({
  tp: 10, width: 115, boltD: 20, hole: 22, grade: 'A325', rows: 3, pitch: 75, edge: 38, ev: 0, gap: 13, eh: 65, allowance: 30,
  weld: 6, plateGrade: 'A36', lift: 0, girder: 0, full: 0, clipA: 0, clipB: 0, neckR: 10, flip: 0, boltL: 0, out: 0, baseH: 0, baseW: 0, plumb: 0, pad: 0, slot: 0,   // slot: overall length of the plate's holes when they are slotted along the beam; 0 = round
  // lift: the plate's bolted part set higher (or lower, under 0) than the middle of its bolts
  // at a girder's web: girder 0 the plate reaches past the flange, 1 the beam is coped; full 1 the plate fills the girder between its flanges, its corners at
  // the web clipped clipA up the web and clipB along the flange (0 = past the fillet), with inside corners of radius neckR; flip 1: on the other side of the beam's web
  // pad: the thickness of a plate on the column's web or flange (a doubler) that the plates are welded to instead
  // plumb 1: at a sloped beam the plate's edges and its bolts stay plumb and its top and bottom follow the slope (0: square to the beam)
  // at a column's web: out 1 the beam stops clear of the column's flanges and the plate reaches out to it, 2 the same for the far corner
  // of a sloped beam's end only, the near one goes in; baseH how tall the plate is in
  // between them (0 = as at the bolts), baseW how far (0 = to the flange tips)
});
export const MOMENT_DEFAULTS = Object.freeze({
  // fpJoint: the flange plates' weld, 0 fillets (fpWeld), 1 complete joint penetration: fpBevel the bevel on the plate's edges (0 = left to
  // the shop's WPS), fpRoot the root opening, fpBack 0 back gouged and welded from the other side, 1 on a steel backing bar;
  // 2 partial joint penetration (AWS S(E)): fpBevel the bevel, fpDepth (S) how deep it is cut, fpThroat (E) the effective throat the
  // engineer gives (it depends on the process and the position, so it is never worked out here); 0 = not decided, the drawings say PENDING
  // the two flange plates. The welds start at 0, not decided: the drawings say PENDING until someone gives their sizes
  fpT: 20, fpW: 150, fpD: 20, fpHole: 22, fpGrade: 'A325', fpRows: 3, fpPitch: 75, fpGauge: 90, fpFirst: 50, fpEdge: 40, fpClip: 0, fpJoint: 0, fpWeld: 0, fpBevel: 0, fpRoot: 0, fpBack: 0, fpDepth: 0, fpThroat: 0, fpDouble: 0, fpL: 0,   // fpW their width at the bolts; fpFirst from the beam's end to the first bolts, fpEdge from the last to the plate's end; fpClip at a column's web, 0 = past the fillet
  // the plate on the web: a shear tab's settings
  tp: 10, width: 100, boltD: 20, hole: 22, grade: 'A325', rows: 3, pitch: 75, edge: 38, ev: 0, lift: 0, gap: 13, eh: 55, flip: 0, out: 1, baseH: 0, baseW: 0, plumb: 1, pad: 0, neckR: 10,
  weld: 0, allowance: 30, boltL: 0, plateGrade: 'A36',
});
export const CLIPANGLE_DEFAULTS = Object.freeze({
  angle: 'L4x4x3/8', sides: 2, legs: 0, boltD: 20, hole: 22, grade: 'A325', rows: 3, pitch: 75, edge: 32, ev: 0, gap: 13,   // legs: the long leg of an unequal angle on 0 the beam, 1 the column
  gWeb: 60, gCol: 65, webWeld: 0, weld: 6, allowance: 30, boltL: 0, plateGrade: 'A36',
  // seat 1: a seated connection instead (AISC unstiffened seat): a seat angle under the beam, its long leg on the column with seatRows
  // rows of two bolts seatGauge apart (the second row a pitch lower), its short leg under the bottom flange with two bolts; and a top
  // angle on the top flange for its stability, two bolts in each leg. seatG: every bolt's distance from its angle's heel
  seat: 0, seatAngle: 'L6x4x3/8', seatLen: 200, seatRows: 1, seatGauge: 140, seatG: 64, topAngle: 'L4x4x1/4', topLen: 150,
  // seatStiff 1: a stiffened seat: a plate seatStT thick fitted inside the seat angle, under the beam's web, welded to both legs (seatStWeld)
  seatStiff: 0, seatStT: 10, seatStWeld: 6,
  // slotted holes, overall length, 0 = round: slotCol in the angles' legs on the column, level (across it); slotSeat in the seat's and the top
  // angle's legs on the beam, along the beam. The column's and the beam's own holes stay round
  slotCol: 0, slotSeat: 0,
});
export const PURLIN_DEFAULTS = Object.freeze({
  tp: 6, width: 100, height: 125, boltD: 12, hole: 14, grade: 'A325', rows: 2, pitch: 50, cols: 2, gauge: 50, edge: 38,   // edge: the first bolts over the beam's top
  slotPu: 0,   // the cleat's holes slotted along the purlin, overall length; 0 = round
  walls: 1, side: 0, weld: 5, allowance: 20, boltL: 0, plateGrade: 'A36',   // walls: 1 bolts through the whole tube, 0 through the near wall only; side: 0 downhill, 1 uphill
});
export const BASEPLATE_DEFAULTS = Object.freeze({
  tp: 25, length: 450, width: 400, rodD: 20, hole: 33, grade: 'F1554 Gr 36', sx: 350, sy: 300,
  projection: 100, embed: 450, weld: 8, plateGrade: 'A36',
  // 0.4 D20 base details, all off by default (models made before keep their parts):
  grout: 0,                                   // grout gap under the plate; the rods get longer by it
  stiffeners: 0, stiffT: 12, stiffH: 150,     // 0, 2 (in line with the web) or 4 (and square to it)
  lugD: 0, lugT: 25, lugW: 150,               // shear lug below the plate; depth 0 = none
  washers: 0, washerSize: 0, washerT: 0,      // plate washers on the rods (1 = on); 0 size / thickness = DG1 Table 2.3
  // an I column's flanges to the plate, as an end plate's (fJoint 0 fillets all round)
  ...FLANGE_JOINT,
});
/** A splice of two sizes: their depths may differ by this much at most (mm); fillers thinner than FILLER_MIN are left out (the bolts take
 * up the difference), and a filler thicker than FILLER_THICK (6 mm, AISC 360 J5.2's 1/4 in.) is warned of. */
export const SPLICE_DEPTH_MAX = 50, FILLER_MIN = 1, FILLER_THICK = 6.35;
export const SPLICE_DEFAULTS = Object.freeze({
  jointGap: 10, boltD: 20, hole: 22, grade: 'A325', allowance: 30, plateGrade: 'A36',
  flangeT: 12, flangeRows: 3, flangePitch: 75, flangeGauge: 0, flangeEdge: 40,   // gauge 0 = bf − 2·40 (two lines)
  webT: 8, webRows: 3, webCols: 2, webPitch: 75, webPitchX: 75, webEdge: 40, webH: 0, // webH 0 = the clear web depth less 2 × 10
});
/**
 * Mitre (0.7.1 71.20). The numbers are the dialog's numbered fields: (1) mGap, (2) tp with the plates tick box, (3) the bolt rows,
 * (4) extOuter, (5) extInner, (6) stiffDist with the stiffeners tick box, (7) stiffT.
 */
export const MITRE_DEFAULTS = Object.freeze({
  mGap: 0, plates: 1, tp: 20, mWidth: 0, extOuter: 0, extInner: 0,     // mWidth 0 = as wide as the cut section (the flange)
  boltD: 20, hole: 22, grade: 'A325', rows: 4, mPitch: 0, mGauge: 0, outRow: 0, allowance: 30,   // mPitch 0 = spread between the flanges; mGauge 0 = half the plate width
  weld: 8, stiffs: 0, stiffT: 10, stiffDist: 50, plateGrade: 'A36',
});
export const GUSSET_DEFAULTS = Object.freeze({
  tp: 12, braceGap: 25, boltD: 20, hole: 22, grade: 'A325', bolts: 3, bracePitch: 75, braceEdge: 40, braceGauge: 0, allowance: 30,
  // tube 1: not the tube but a plate in it goes on the gusset: the plate (tubeT, tubeW wide, 0 = from its bolts, and at least the tube and its welds) is slotted lap deep into the
  // tube and welded in the shop (tubeWeld, 0 = not decided), and bolted to the gusset on site: `bolts` rows along the brace at bracePitch, tubeCols
  // across at tubeGauge, braceEdge to the plate's edges, tubeEnd from the last row to the tube; tubeSide 1: on the other side of the gusset
  tube: 0, tubeT: 12, tubeW: 0, tubeCols: 2, tubeGauge: 80, tubeEnd: 50,   // more than braceEdge: the gusset stops that much short of the tube
  tubeWeld: 0, tubeSide: 0, boltL: 0,
  lap: 200, weld: 6, plateGrade: 'A36',     // braceGauge 0 = the middle of the leg (angles) or the center (flats); lap = tube over the gusset
});
/**
 * AISC Design Guide 1, 2nd ed., Table 2.3 "Recommended sizes for anchor rod holes in base plates":
 * [rod diameter, hole diameter, min. washer dimension, min. washer thickness], inches.
 */
export const DG1_TABLE_2_3 = Object.freeze([
  [0.75, 1 + 5 / 16, 2, 0.25], [0.875, 1 + 9 / 16, 2.5, 5 / 16], [1, 1 + 13 / 16, 3, 0.375], [1.25, 2 + 1 / 16, 3, 0.5],
  [1.5, 2 + 5 / 16, 3.5, 0.5], [1.75, 2.75, 4, 0.625], [2, 3.25, 5, 0.75], [2.5, 3.75, 5.5, 0.875],
]);
/** The DG1 row for a rod (mm): the smallest tabulated rod at least as big (a metric rod takes the next inch size up). */
export function dg1Row(rodD) {
  const r = DG1_TABLE_2_3.find(([d]) => d * 25.4 >= rodD - 0.5);
  return r ? { rod: r[0] * 25.4, hole: r[1] * 25.4, washer: r[2] * 25.4, washerT: r[3] * 25.4, inch: r } : null;
}
/**
 * 0.13 FX.745: parameters of the EN 1993-1-8 check. They are NOT in the defaults, so a connection's saved shape is unchanged until one is set
 * (boltClass '' = the project's, 8.8 under an EN design code; force* = the person's typed forces in kN, kN, kNm, forceNc 1 = compression; no geometry).
 */
export const EN_EXTRA = Object.freeze({
  endplate: { boltClass: '', forceV: 0, forceN: 0, forceNc: 0, forceM: 0 },
  sheartab: { boltClass: '', forceV: 0, forceN: 0, forceNc: 0, forceM: 0 },
  gusset: { boltClass: '', forceV: 0, forceN: 0, forceNc: 0, forceM: 0 },
  baseplate: { boltClass: '', anchorFuk: 0, concrete: '', concMargin: 0, concDepth: 0, forceV: 0, forceN: 0, forceNc: 0, forceM: 0 },
});
/** The typed forces of the EN check: kept in the connection's params (undoable, saved) but shown by the check block, not in the parameter list. */
export const CHECK_KEYS = new Set(['forceV', 'forceN', 'forceNc', 'forceM']);
export const PARAM_CHOICES = { seat: [0, 1], seatRows: [1, 2], seatStiff: [0, 1], cstSides: [0, 1, 2], stiffeners: [0, 2, 4], washers: [0, 1], plates: [0, 1], outRow: [0, 1], stiffs: [0, 1], sides: [1, 2], legs: [0, 1], webWeld: [0, 1], girder: [0, 1], full: [0, 1], walls: [0, 1], side: [0, 1], flip: [0, 1], out: [0, 1, 2], plumb: [0, 1], fpJoint: [0, 1, 2], fpBack: [0, 1], fpDouble: [0, 1], fJoint: [0, 1, 2], fBack: [0, 1], fDouble: [0, 1], tube: [0, 1], tubeSide: [0, 1] };
/** Sizes that must be more than 0, each with when it counts (any other number may be 0: none, automatic or not decided yet). */
const always = () => true;
const MUST_SIZES = {
  tp: (p, type) => type !== 'mitre' || !!p.plates, width: always, length: always, height: always, boltD: always, hole: always, rodD: always,
  cstT: (p) => p.cstSides > 0, haunchTw: (p) => p.haunchD > 0, haunchTf: (p) => p.haunchD > 0, fpT: always, fpW: always, fpD: always, fpHole: always,
  seatLen: (p) => p.seat === 1, topLen: (p) => p.seat === 1, seatStT: (p) => p.seat === 1 && p.seatStiff === 1,
  stiffT: (p) => p.stiffeners > 0 || p.stiffs > 0, stiffH: (p) => p.stiffeners > 0, lugT: (p) => p.lugD > 0, lugW: (p) => p.lugD > 0,
  flangeT: always, webT: always, tubeT: (p) => p.tube === 1, lap: always,
};
/** Settings as this program names them: version 0.17 called the site weld of clip angles to the column colWeld (1), which is colJoin 1. For what comes from a file, a template or a caller.
 * file: it is a file's or a template's. There 0.17 left out a bolted tube's settings that were at its own defaults, and its weld of the plate in the tube was 6. */
export function renamedParams(type, params, file = false) {
  if (type === 'gusset' && file && Number(params?.tube) === 1 && params.tubeWeld === undefined) return { ...params, tubeWeld: 6 };
  if (type !== 'clipangle' || !params || !Object.hasOwn(params, 'colWeld')) return params;
  const { colWeld, ...rest } = params;
  return Number(colWeld) === 1 && !Number(rest.colJoin) ? { ...rest, colJoin: 1 } : rest;
}
/** The sizes a connection of this type needs and has at 0. */
export const zeroSizes = (type, p) => Object.keys(MUST_SIZES).filter((k) => typeof p[k] === 'number' && !(p[k] > 0) && MUST_SIZES[k](p, type));
/** The settings that size a connection's plates (PL<thickness>x<width>), and those of them where 0 says none or worked out. */
const PLATE_T_KEYS = new Set(['tp', 'cstT', 'haunchTw', 'haunchTf', 'seatStT', 'fpT', 'stiffT', 'lugT', 'washerT', 'flangeT', 'webT', 'tubeT']);
const PLATE_W_KEYS = new Set(['width', 'length', 'lugW', 'cstWidth', 'haunchD', 'haunchBf', 'fpW', 'stiffH', 'lugD', 'washerSize', 'webH', 'mWidth', 'tubeW']);
const PLATE_ZERO_KEYS = new Set(['cstWidth', 'haunchD', 'haunchBf', 'washerT', 'lugD', 'washerSize', 'webH', 'mWidth', 'tubeW']);
/** Why `n` cannot be setting `k` of a plate, said with the field's name; null when it can, or when `k` sizes no plate. */
export function plateSizeError(k, n, type = null) {
  const max = PLATE_T_KEYS.has(k) ? PL_MAX_T : PLATE_W_KEYS.has(k) ? PL_MAX_W : 0, zero = PLATE_ZERO_KEYS.has(k);
  if (!max || (n >= 1 && n <= max) || (zero && n === 0)) return null;
  const name = paramLabel(type, k).replace(/ *\(mm\)$/, '');   // the message gives the unit after the range
  return t(zero ? 'model.err.plate-size-or-0' : 'model.err.plate-size', { name, lo: 1, hi: max });
}
/** Settings that count things: each a whole number, 1 or more. */
export const COUNT_KEYS = new Set(['rows', 'fpRows', 'flangeRows', 'webRows', 'webCols', 'cols', 'bolts', 'tubeCols', 'rodNx', 'rodNy', 'rodN', 'cpRows', 'spRows', 'emRows', 'emCols', 'brRows', 'brCols', 'brTabCols']);
/** Settings that count things too, where 0 says none (or, for stiffN, as chosen by the other setting): each a whole number. */
export const COUNT_OR_NONE_KEYS = new Set(['stiffN', 'hpNx', 'hpNy', 'brStitch']);
/** The typed forces' boxes, which the EN check names (joint-check-ui.js). */
const FORCE_LABELS = { forceV: 'frame.joint.f-v', forceN: 'frame.joint.f-n', forceM: 'frame.joint.f-m' };
/**
 * Why `n` cannot be the number setting `k` of a connection of this type, said with the name of its box and the range, as the Mitre dialog says it
 * of the same settings; null when it can. A plate's size has its own range (above), and a count that is too low is left to model.js.
 */
export function settingError(type, k, n) {
  const size = plateSizeError(k, n, type), signed = SIGNED_KEYS.has(k), name = paramLabel(type, k);
  if (size || (COUNT_KEYS.has(k) ? !(n > 10000) : n >= (signed ? -10000 : 0) && n <= 10000)) return size;
  return t(signed ? 'model.err.setting-signed' : 'mitre.dlg.bad', { name: name === k && FORCE_LABELS[k] ? t(FORCE_LABELS[k]) : name });
}
/** Numbers that may be under 0. */
export const SIGNED_KEYS = new Set(['ev', 'lift']);
/** Settings that mean something only where the support is a girder. */
export const GIRDER_KEYS = new Set(['girder', 'full', 'clipA', 'clipB']);
/** A weld nobody has sized yet. A complete joint penetration weld (kind 'cjp') has no size to give. */
export const weldPending = (w) => (w.kind === 'fillet' && !w.size) || (w.kind === 'pjp' && !(w.groove?.angle && w.groove?.depth && w.groove?.throat));   // a PJP needs its bevel, S and E
/** A groove weld's settings, by prefix: 'fp' a moment joint's flange plates (fpWeld their fillets), 'f' an end plate's or a base plate's
 * flanges (their fillets are the joint's own weld, which the web keeps). Double 1: both faces beveled, S and E on each, back gouging implied. */
const GROOVE_KEYS = { fp: { W: 'fpWeld' }, f: { W: null } };
/** Settings that say nothing for the weld chosen: a fillet has no bevel, a complete joint penetration weld no size. */
export const weldHides = (p, k, pre = 'fp') => {
  const K = (n) => pre + n, W = GROOVE_KEYS[pre].W;
  if (![W, K('Bevel'), K('Root'), K('Back'), K('Depth'), K('Throat'), K('Double')].includes(k)) return false;
  const j = p[K('Joint')], beveled = p[K('Bevel')] > 0, dbl = beveled && p[K('Double')] === 1;
  if (j === 1) return k === W || k === K('Depth') || k === K('Throat') || (!beveled && (k === K('Root') || k === K('Back') || k === K('Double'))) || (dbl && k === K('Back'));
  if (j === 2) return k === W || k === K('Back') || (!beveled && k === K('Double'));
  return k !== W;
};
/** The groove a joint's settings give (prefix as weldHides), on an edge T thick: a double bevel cuts S on each face, so S stays under T / 2. */
function grooveOf(p, pre, T) {
  const K = (n) => p[pre + n], cjp = K('Joint') === 1, pjp = K('Joint') === 2;
  const bevel = (cjp || pjp) && K('Bevel') > 0 ? Math.min(Math.max(K('Bevel'), ANGLE_RANGE[0]), ANGLE_RANGE[1]) : 0, dbl = !!bevel && K('Double') === 1;
  const root = bevel ? Math.min(K('Root'), GAP_MAX) : 0, lim = dbl ? T / 2 : T;
  const depth = pjp && K('Depth') > 0 && K('Depth') < lim ? K('Depth') : 0, throat = pjp && K('Throat') > 0 ? K('Throat') : 0;
  const land = pjp ? Math.round((T - (dbl ? 2 : 1) * depth) * 100) / 100 : 0;
  const groove = pjp ? { angle: bevel, root, depth, throat, ...(dbl ? { double: true } : {}) } : bevel ? { angle: bevel, root, ...(dbl ? { double: true } : { bar: K('Back') === 1 }) } : null;
  return { cjp, pjp, bevel, dbl, root, depth, throat, land, lim, groove };
}
/** Warnings for a groove's settings (grooveOf's g), T the thickness it is cut in. */
function grooveProblems(p, pre, g, T, problems) {
  const K = (n) => p[pre + n];
  if (g.pjp && K('Depth') >= g.lim) problems.push(g.dbl ? t('conn.warn.pjp-deep-double', { s: num(K('Depth')), t: num(g.lim) }) : t(pre === 'fp' ? 'conn.warn.mo-pjp-deep' : 'conn.warn.f-pjp-deep', { s: num(K('Depth')), t: num(T) }));
  if (g.pjp && g.depth && g.throat > g.depth) problems.push(t('conn.warn.mo-pjp-throat', { e: num(g.throat), s: num(g.depth) }));
  if ((g.cjp || g.pjp) && K('Bevel') > 0 && K('Bevel') !== g.bevel) problems.push(t('conn.warn.mo-bevel', { a: ANGLE_RANGE[0], b: ANGLE_RANGE[1] }));
  if (g.bevel && !g.dbl && g.cjp && K('Back') === 1 && !(g.root > 0)) problems.push(t('conn.warn.mo-root'));
}
/** An I member's flanges grooved to a plate and its web filleted, in place of a fillet all round (an end plate's, a base plate's).
 * out(sg) the way a flange's bevel opens (the side away from the member's middle); zone sg = which flange, 0 the web, for the drawings. */
function flangeGrooves(conn, p, member, plateKey, prof, out, problems, where) {
  const g = grooveOf(p, 'f', prof.tf), welds = [];
  welds.bevel = { kind: g.pjp ? 'pjp' : 'cjp', angle: g.bevel, depth: g.depth, ...(g.dbl ? { double: true } : {}) };   // what the member's end is cut to
  grooveProblems(p, 'f', g, prof.tf, problems);
  for (const sg of [1, -1]) {
    const w = { conn: conn.id, kind: g.pjp ? 'pjp' : 'cjp', size: g.pjp ? g.throat : 0, between: [member, plateKey], length: prof.bf, ...whereAt(where), open: out(sg), zone: sg };
    if (g.groove) w.groove = { ...g.groove }; else if (g.pjp) w.groove = { angle: 0, root: 0, depth: 0, throat: g.throat };
    welds.push(w);
  }
  welds.push({ conn: conn.id, kind: 'fillet', size: p.weld, between: [member, plateKey], length: 2 * (prof.d - 2 * prof.tf), ...whereAt('conn.weld.f-web'), both: true, zone: 0 });
  return welds;
}
/** Clip angles' settings that say nothing for the kind chosen: web angles or a seat and a top angle. */
const SEAT_KEYS = new Set(['seatAngle', 'seatLen', 'seatRows', 'seatGauge', 'seatG', 'topAngle', 'topLen', 'seatStiff', 'seatStT', 'seatStWeld', 'slotSeat']), WEB_ANGLE_KEYS = new Set(['angle', 'sides', 'legs', 'rows', 'pitch', 'edge', 'ev', 'gWeb', 'gCol', 'webWeld', 'weld', 'slotCol']);
/** An end plate's haunch settings say nothing while it has none. */
export const haunchHides = (p, k) => k.startsWith('haunch') && k !== 'haunchD' && !(p.haunchD > 0);
export const seatHides = (p, k) => (p.seat === 1 ? (WEB_ANGLE_KEYS.has(k) && !(k === 'pitch' && p.seatRows === 2)) || ((k === 'seatStT' || k === 'seatStWeld') && p.seatStiff !== 1) : SEAT_KEYS.has(k));
/** A brace gusset's settings that say nothing for this brace: kind its section's, plate true when it goes on a plate that is already there. */
export const gussetHides = (p, k, kind, plate) => {
  const tube = kind === 'RHS' || kind === 'CHS', bolted = tube && p.tube === 1; if (p.clevis === 1 && !k.startsWith('tube')) return k === 'lap';   // a round bar's clevis has a pin (conn-tierod.js hides the rest)
  if (k === 'tube') return !tube || plate;
  if (k.startsWith('tube')) return !bolted || (k === 'tubeSide' && plate);
  if (plate && (k === 'tp' || k === 'weld' || k === 'braceGap')) return true;
  return bolted ? k === 'braceGauge' : tube ? ['boltD', 'hole', 'grade', 'bolts', 'bracePitch', 'braceEdge', 'braceGauge', 'allowance', 'boltL'].includes(k) : k === 'lap';
};
/** And those that do only at a column's web. */
export const COLWEB_KEYS = new Set(['out', 'baseH', 'baseW', 'fpClip']);
// labels and help read the language file when asked (the table is looked up by key on the page)
const byKey = (keys) => Object.defineProperties({}, Object.fromEntries(Object.entries(keys).map(([k, key]) => [k, { get: () => t(key), enumerable: true }])));
const PARAM_LABEL_KEYS = {
  bolts: 'conn.param.bolts', lap: 'conn.param.lap', braceGap: 'conn.param.brace-gap', braceEdge: 'conn.param.brace-edge', bracePitch: 'conn.param.brace-pitch', braceGauge: 'conn.param.brace-gauge',
  jointGap: 'conn.param.joint-gap',
  mGap: 'conn.param.m-gap', mWidth: 'conn.param.width', plates: 'conn.param.plates', extOuter: 'conn.param.ext-outer', extInner: 'conn.param.ext-inner', mPitch: 'conn.param.m-pitch',
  mGauge: 'conn.param.m-gauge', outRow: 'conn.param.out-row', stiffs: 'conn.param.stiffs', stiffDist: 'conn.param.stiff-dist',
  flangeT: 'conn.param.flange-t', flangeRows: 'conn.param.flange-rows', flangePitch: 'conn.param.flange-pitch', flangeGauge: 'conn.param.flange-gauge', flangeEdge: 'conn.param.flange-edge',
  webT: 'conn.param.web-t', webRows: 'conn.param.web-rows', webCols: 'conn.param.web-cols', webPitch: 'conn.param.web-pitch', webPitchX: 'conn.param.web-pitch-x', webEdge: 'conn.param.web-edge', webH: 'conn.param.web-h',
};
const LABEL_KEYS = {
  ...PARAM_LABEL_KEYS,
  haunchD: 'conn.param.haunch-d', haunchL: 'conn.param.haunch-l', haunchTw: 'conn.param.haunch-tw', haunchTf: 'conn.param.haunch-tf', haunchBf: 'conn.param.haunch-bf',
  seat: 'conn.param.seat', seatAngle: 'conn.param.seat-angle', seatLen: 'conn.param.seat-len', seatRows: 'conn.param.seat-rows', seatGauge: 'conn.param.seat-gauge', seatG: 'conn.param.seat-g', topAngle: 'conn.param.top-angle', topLen: 'conn.param.top-len', seatStiff: 'conn.param.seat-stiff', seatStT: 'conn.param.seat-st-t', seatStWeld: 'conn.param.seat-st-weld',
  fpDouble: 'conn.param.fp-double', fJoint: 'conn.param.f-joint', fBevel: 'conn.param.fp-bevel', fRoot: 'conn.param.fp-root', fBack: 'conn.param.fp-back', fDepth: 'conn.param.fp-depth', fThroat: 'conn.param.fp-throat', fDouble: 'conn.param.fp-double',
  fpT: 'conn.param.fp-t', fpW: 'conn.param.fp-w', fpD: 'conn.param.fp-d', fpHole: 'conn.param.fp-hole', fpGrade: 'conn.param.fp-grade', fpRows: 'conn.param.fp-rows', fpPitch: 'conn.param.fp-pitch', fpGauge: 'conn.param.fp-gauge', fpFirst: 'conn.param.fp-first', fpEdge: 'conn.param.fp-edge', fpClip: 'conn.param.fp-clip', fpWeld: 'conn.param.fp-weld', fpJoint: 'conn.param.fp-joint', fpBevel: 'conn.param.fp-bevel', fpRoot: 'conn.param.fp-root', fpBack: 'conn.param.fp-back', fpDepth: 'conn.param.fp-depth', fpThroat: 'conn.param.fp-throat', fpL: 'conn.param.fp-l',
  tube: 'conn.param.tube', tubeT: 'conn.param.tube-t', tubeW: 'conn.param.tube-w', tubeCols: 'conn.param.tube-cols', tubeGauge: 'conn.param.tube-gauge', tubeEnd: 'conn.param.tube-end', tubeWeld: 'conn.param.tube-weld', tubeSide: 'conn.param.tube-side',
  pad: 'conn.param.pad', plumb: 'conn.param.plumb', out: 'conn.param.out', baseH: 'conn.param.base-h', baseW: 'conn.param.base-w', boltL: 'conn.param.bolt-l', lift: 'conn.param.lift', mid: 'conn.param.mid', clipA: 'conn.param.clip-a', clipB: 'conn.param.clip-b', neckR: 'conn.param.neck-r', flip: 'conn.param.flip',
  height: 'conn.param.height', cols: 'conn.param.cols', walls: 'conn.param.walls', side: 'conn.param.side',
  girder: 'conn.param.girder', full: 'conn.param.full',
  angle: 'conn.param.angle', sides: 'conn.param.sides', legs: 'conn.param.legs', gWeb: 'conn.param.g-web', gCol: 'conn.param.g-col', webWeld: 'conn.param.web-weld',
  tp: 'conn.param.tp', width: 'conn.param.width', length: 'conn.param.length', extTop: 'conn.param.ext-top', extBottom: 'conn.param.ext-bottom',
  boltD: 'conn.param.bolt-d', hole: 'conn.param.hole', grade: 'conn.param.grade', rows: 'conn.param.rows', pitch: 'conn.param.pitch', gauge: 'conn.param.gauge',
  allowance: 'conn.param.allowance', weld: 'conn.param.weld', rodD: 'conn.param.rod-d', sx: 'conn.param.sx', sy: 'conn.param.sy',
  projection: 'conn.param.projection', embed: 'conn.param.embed', plateGrade: 'conn.param.plate-grade',
  cstSides: 'conn.param.cst-sides', cstT: 'conn.param.cst-t', cstWidth: 'conn.param.cst-width', cstClip: 'conn.param.cst-clip', cstWeld: 'conn.param.cst-weld',
  grout: 'conn.param.grout', stiffeners: 'conn.param.stiffeners', stiffT: 'conn.param.stiff-t', stiffH: 'conn.param.stiff-h',
  lugD: 'conn.param.lug-d', lugT: 'conn.param.lug-t', lugW: 'conn.param.lug-w', washers: 'conn.param.washers', washerSize: 'conn.param.washer-size', washerT: 'conn.param.washer-t',
  edge: 'conn.param.edge', slot: 'conn.param.slot', slotCol: 'conn.param.slot-col', slotSeat: 'conn.param.slot-seat', slotPu: 'conn.param.slot-pu', ev: 'conn.param.ev', gap: 'conn.param.gap', eh: 'conn.param.eh',
  boltClass: 'conn.param.bolt-class', anchorFuk: 'conn.param.anchor-fuk', concrete: 'conn.param.concrete', concMargin: 'conn.param.conc-margin', concDepth: 'conn.param.conc-depth',
};
export const PARAM_LABELS = byKey(LABEL_KEYS);
export const PARAM_HELP = byKey({
  pad: 'conn.help.pad',
  haunchD: 'conn.help.haunch-d', haunchL: 'conn.help.haunch-l', haunchBf: 'conn.help.haunch-bf',
  seat: 'conn.help.seat', seatAngle: 'conn.help.seat-angle', seatGauge: 'conn.help.seat-gauge', seatG: 'conn.help.seat-g', topAngle: 'conn.help.top-angle', seatStiff: 'conn.help.seat-stiff',
  fpDouble: 'conn.help.fp-double', fJoint: 'conn.help.f-joint', fBevel: 'conn.help.f-bevel', fRoot: 'conn.help.f-root', fBack: 'conn.help.fp-back', fDepth: 'conn.help.f-depth', fThroat: 'conn.help.fp-throat', fDouble: 'conn.help.fp-double',
  tube: 'conn.help.tube', tubeW: 'conn.help.tube-w', tubeEnd: 'conn.help.tube-end', tubeWeld: 'conn.help.weld',
  weld: 'conn.help.weld', fpWeld: 'conn.help.weld', fpJoint: 'conn.help.fp-joint', fpBevel: 'conn.help.fp-bevel', fpRoot: 'conn.help.fp-root', fpBack: 'conn.help.fp-back', fpDepth: 'conn.help.fp-depth', fpThroat: 'conn.help.fp-throat',
  fpFirst: 'conn.help.fp-first', fpEdge: 'conn.help.fp-edge', fpClip: 'conn.help.fp-clip', fpL: 'conn.help.bolt-l', plumb: 'conn.help.plumb', out: 'conn.help.out', baseH: 'conn.help.base-h', baseW: 'conn.help.base-w',
  boltL: 'conn.help.bolt-l', lift: 'conn.help.lift', mid: 'conn.help.mid', clipA: 'conn.help.clip-a', clipB: 'conn.help.clip-a', neckR: 'conn.help.neck-r',
  walls: 'conn.help.walls', side: 'conn.help.side',
  girder: 'conn.help.girder', full: 'conn.help.full',
  angle: 'conn.help.angle', gWeb: 'conn.help.g-web', gCol: 'conn.help.g-col',
  allowance: 'conn.help.allowance',
  hole: 'conn.help.hole',
  cstSides: 'conn.help.cst-sides', cstWidth: 'conn.help.cst-width', cstClip: 'conn.help.cst-clip',
  grout: 'conn.help.grout', stiffeners: 'conn.help.stiffeners', lugD: 'conn.help.lug-d', washers: 'conn.help.washers', washerSize: 'conn.help.washer-size', washerT: 'conn.help.washer-size',
  slot: 'conn.help.slot', slotCol: 'conn.help.slot-col', slotSeat: 'conn.help.slot-seat', slotPu: 'conn.help.slot-pu', ev: 'conn.help.ev', gap: 'conn.help.gap', eh: 'conn.help.eh',
  boltClass: 'conn.help.bolt-class', anchorFuk: 'conn.help.anchor-fuk', concrete: 'conn.help.concrete', concMargin: 'conn.help.conc-margin', concDepth: 'conn.help.conc-depth',
  lap: 'conn.help.lap', bolts: 'conn.help.gu-bolts', braceGap: 'conn.help.brace-gap', braceGauge: 'conn.help.brace-gauge',
  mGap: 'conn.help.m-gap', mWidth: 'conn.help.m-width', mPitch: 'conn.help.m-pitch', mGauge: 'conn.help.m-gauge', outRow: 'conn.help.out-row', stiffDist: 'conn.help.stiff-dist',
  extOuter: 'conn.help.ext-outer', extInner: 'conn.help.ext-inner',
  jointGap: 'conn.help.joint-gap', flangeGauge: 'conn.help.flange-gauge', webH: 'conn.help.web-h', flangeEdge: 'conn.help.sp-edge', webEdge: 'conn.help.sp-edge',
});

/**
 * A setting another file adds to a kind (conn-kinds.js extendKind params, or a new kind's own): its texts and what values it takes, by name.
 * { label, help? (text keys), choices? [0, 1, 2] (each named by app.conn.choice.<name in small letters>.<n>), signed? (may be under 0), must? (p, type) → it cannot be 0, place? (each joint keeps its own) }
 */
export function defineParams(list) {
  for (const [k, q] of Object.entries(list)) {
    if (Object.hasOwn(PARAM_LABELS, k)) throw new Error('connections: the setting "' + k + '" is there already');
    LABEL_KEYS[k] = q.label; Object.defineProperty(PARAM_LABELS, k, { get: () => t(q.label), enumerable: true });
    if (q.help) Object.defineProperty(PARAM_HELP, k, { get: () => t(q.help), enumerable: true });
    if (q.choices) PARAM_CHOICES[k] = q.choices;
    if (q.signed) SIGNED_KEYS.add(k);
    if (q.must) MUST_SIZES[k] = q.must;
    if (q.place) PLACE_KEYS.add(k);
  }
}

/** A setting's name on a connection of a kind: a few read otherwise there (`labels` of extendKind). */
export const paramLabel = (type, k) => { const q = type && kindHas({ type, params: {} }, 'labels')?.[k]; return q ? t(q) : PARAM_LABELS[k] || k; };

/** The key of that name in the language files, or '': for who says it somewhere else (server/naming.mjs). */
export const paramKey = (type, k) => (type && kindHas({ type, params: {} }, 'labels')?.[k]) || (Object.hasOwn(LABEL_KEYS, k) ? LABEL_KEYS[k] : '');

const TOL = 1;   // mm
export { DEFAULTS_OF, isBeamEnd, membersOf, mainOf, connKind };

/** The other connections of the same kind between members of the same sections: the ones that can take this one's settings. */
export function likeConnections(state, conn) {
  const by = new Map(state.members.map((m) => [m.id, m.profile.toUpperCase()])), key = (c) => c.type + '|' + membersOf(c).map((id) => by.get(id)).join('|'), k = key(conn);
  return state.connections.filter((c) => c.id !== conn.id && key(c) === k);
}
/** Settings that say where a joint's plate is, not how it is made: each joint keeps its own. */
export const PLACE_KEYS = new Set(['flip', 'side', 'tubeSide']);
/** Distance from point P to the segment a–b. */
function segDist(P, a, b) {
  const ab = sub(b, a), L2 = dot(ab, ab);
  const k = L2 > 0 ? Math.max(0, Math.min(1, dot(sub(P, a), ab) / L2)) : 0;
  return len(sub(P, add(a, mul(ab, k))));
}
/** Does the segment a–b pass within TOL of P? Its box tells for nearly every member of a large model. */
function nearSeg(P, a, b) {
  for (let k = 0; k < 3; k++) if (P[k] < Math.min(a[k], b[k]) - 2 * TOL || P[k] > Math.max(a[k], b[k]) + 2 * TOL) return false;
  return segDist(P, a, b) <= TOL;
}
/** The members (other than `skip`) whose reference line passes within 1 mm of P. */
const membersAt = (members, P, skip) => members.filter((m) => m.id !== skip && (m.curve?.kind ? lineOfMember(m).nearest(P).d <= TOL : nearSeg(P, m.start, m.end)));
/**
 * Brace ends that land on another member: [{ brace, end, support, others }] — the support is a column there if there is
 * one, else the first member; others are the rest meeting at that point (a beam at a beam-column joint).
 */
export function findBraceEnds(state, ids = null) {
  const out = [];
  for (const b of state.members) {
    if (b.type !== 'brace' || (ids && !ids.includes(b.id))) continue;
    for (const end of ['start', 'end']) {
      const at = membersAt(state.members, b[end], b.id).filter((m) => m.type !== 'brace');
      if (!at.length) continue;
      const sup = at.find((m) => m.type === 'column') || at[0];
      out.push({ brace: b.id, end, support: sup.id, others: at.filter((m) => m !== sup).map((m) => m.id) });
    }
  }
  return out;
}
/** Brace ends with a support and no gusset yet, among `ids` (all braces if null). */
export function freeBraceEnds(state, ids = null) {
  const taken = new Set(state.connections.flatMap((c) => kindAsk(c, 'takes', c) || []));   // a gusset's, or one it shares with other braces
  return findBraceEnds(state, ids).filter((j) => !taken.has('brace:' + j.brace + ':' + j.end));
}
/**
 * The gussets to add for the given members, [{ brace, end, support, params? }]: one plate and only tube braces with it = each brace's nearer end bolted
 * to that plate through a plate in the tube (`tube`), but the ends that have a gusset; else one at every free brace end.
 */
export function gussetsFor(state, ids) {
  const list = state.members.filter((m) => ids.includes(m.id)), pl = list.find((m) => m.type === 'plate'), braces = list.filter((m) => m !== pl);
  if (!pl || !braces.length || !braces.every((m) => m.type === 'brace' && ['RHS', 'CHS'].includes(getProfile(m.profile, state.profiles)?.kind))) return freeBraceEnds(state, ids).map(({ brace, end, support }) => ({ type: 'gusset', brace, end, support }));
  const taken = new Set(state.connections.flatMap((c) => kindAsk(c, 'takes', c) || [])), way = (p) => segDist(p, pl.start, pl.end);
  return braces.map((b) => ({ type: 'gusset', brace: b.id, end: way(b.start) <= way(b.end) ? 'start' : 'end', support: pl.id, params: { tube: 1 } })).filter((c) => !taken.has('brace:' + c.brace + ':' + c.end));
}
/** Free brace ends like the given gusset's (same brace profile, same support profile). */
export function similarBraceEnds(state, conn) {
  const byId = new Map(state.members.map((m) => [m.id, m]));
  const key = (j) => byId.get(j.brace)?.profile.toUpperCase() + '|' + byId.get(j.support)?.profile.toUpperCase();
  const k = key(conn);
  return freeBraceEnds(state).filter((j) => key(j) === k);
}

/** A hash of points in cubes of side `cell`: `add(i, p)`, then `near(p)` gives the indices added from the cube of p and its 26 neighbours (every point within `cell` of p, and a few more). */
export function pointGrid(cell) {
  const g = new Map(), k = (x, y, z) => x + ',' + y + ',' + z, c = (v) => Math.floor(v / cell);
  return {
    add(i, p) { const key = k(c(p[0]), c(p[1]), c(p[2])), l = g.get(key); if (l) l.push(i); else g.set(key, [i]); },
    near(p) {
      const out = [], x = c(p[0]), y = c(p[1]), z = c(p[2]);
      for (let a = x - 1; a <= x + 1; a++) for (let b = y - 1; b <= y + 1; b++) for (let d = z - 1; d <= z + 1; d++) { const l = g.get(k(a, b, d)); if (l) for (const i of l) out.push(i); }
      return out;
    },
  };
}
/**
 * Where two members meet end to end in line: [{ a, aEnd, b, bEnd, gap }] — a's end within 50 mm of b's end, the two
 * parallel and on one line (within 1 mm), of any section (buildSplice checks that both are I-shapes).
 */
export function findSplices(state, ids = null) {
  const ms = state.members.filter((m) => !ids || ids.includes(m.id));
  const out = [];
  // 0.10 PERF.36: only a pair with two ends within 50 mm can splice, so the pairs come from a grid of the ends, in the order the double loop gave them
  const ends = pointGrid(50), pairs = [];
  ms.forEach((m, i) => { ends.add(i, m.start); ends.add(i, m.end); });
  ms.forEach((m, i) => { const js = new Set(); for (const e of [m.start, m.end]) for (const j of ends.near(e)) if (j > i) js.add(j); for (const j of js) pairs.push([i, j]); });
  pairs.sort((p, q) => p[0] - q[0] || p[1] - q[1]);
  for (const [i, j] of pairs) {
    for (const aEnd of ['start', 'end']) for (const bEnd of ['start', 'end']) {
      const A = seenAt(ms[i], aEnd), B = seenAt(ms[j], bEnd), da = norm(sub(A.end, A.start)), db = norm(sub(B.end, B.start));
      if (Math.abs(dot(da, db)) < 0.9999) continue;
      const P = A[aEnd], Q = B[bEnd], d = sub(Q, P), along = dot(d, da), off = len(sub(d, mul(da, along)));
      if (off > TOL || len(d) > 50) continue;
      // b must lie beyond a's end, not overlap it
      const out_ = aEnd === 'end' ? 1 : -1;
      const bOther = B[bEnd === 'start' ? 'end' : 'start'];
      if (dot(sub(bOther, P), da) * out_ <= 0) continue;
      out.push({ a: A.id, aEnd, b: B.id, bEnd, gap: Math.abs(along) });
    }
  }
  return out;
}

const isVertical = (m) => Math.abs(m.start[0] - m.end[0]) < TOL && Math.abs(m.start[1] - m.end[1]) < TOL && Math.abs(m.start[2] - m.end[2]) >= TOL;

/** Where a beam end meets a column: [{ beam, end, column, face: 'flange'|'web'|'skew', away }]. */
export function findJoints(state) {
  const cols = state.members.filter((m) => m.type === 'column' && (m.curve?.kind || isVertical(m))), rolled = cols.map((c, i) => (c.curve?.kind ? i : -1)).filter((i) => i >= 0);
  const out = [];
  const atXY = pointGrid(TOL * 2);   // columns by where they stand: a beam end meets only those within TOL across (0.10 PERF.36)
  const boxes = new Map(rolled.map((i) => { const { min, max } = lineOfMember(cols[i]).bounds(); return [i, min.map((v, k) => [v, max[k]])]; }));
  cols.forEach((c, i) => { if (!c.curve?.kind) atXY.add(i, [c.start[0], c.start[1], 0]); });
  for (const m of state.members) {
    if (m.type !== 'beam') continue;
    for (const end of ['start', 'end']) {
      const b = seenAt(m, end), N = b[end], O = end === 'start' ? b.end : b.start, by = rolled.length ? rolled.filter((i) => boxes.get(i).every(([lo, hi], k) => N[k] >= lo - TOL && N[k] <= hi + TOL)) : rolled;
      for (const col of [...new Set([...atXY.near([N[0], N[1], 0]), ...by])].sort((p, q) => p - q).map((i) => cols[i])) {
        const c = seenBy(col, N); if (c !== col && !isVertical(c)) continue;
        const z0 = Math.min(c.start[2], c.end[2]), z1 = Math.max(c.start[2], c.end[2]);
        if (Math.abs(N[0] - c.start[0]) > TOL || Math.abs(N[1] - c.start[1]) > TOL || N[2] < z0 - TOL || N[2] > z1 + TOL) continue;
        const away = norm([O[0] - N[0], O[1] - N[1], 0]);
        if (len(away) < 0.5) continue;
        const fc = frame(c.start, c.end, c.rotation);
        const dv = dot(away, fc.v), du = dot(away, fc.u);
        const face = Math.abs(dv) > 0.9999 ? 'flange' : Math.abs(du) > 0.9999 ? 'web' : 'skew';
        out.push({ beam: b.id, end, column: c.id, face, away });
        break;
      }
    }
  }
  return out;
}

/**
 * Where a beam end lands on another beam's line, between its ends, close enough in height to frame into its web:
 * [{ beam, end, column: the girder's id, face: 'web'|'skew', girder: true, away }]. Only I-shape girders that lie level; a beam end at a column is the column's.
 */
export function findGirderJoints(state, ids = null) {
  const CELL = 2000, at = new Map(), out = [], key = (x, y) => Math.floor(x / CELL) + ',' + Math.floor(y / CELL);
  for (const g of state.members) {
    if (g.type === 'beam' && g.curve?.kind && getProfile(g.profile, state.profiles)?.kind === 'I') {   // one of several runs or a helix, all along its line
      const W = lineOfMember(g), n = Math.ceil(W.dev / (CELL / 2)), seen = new Set(); if (W.dev < 300) continue;
      for (let i = 0; i <= n; i++) { const p = W.at(W.dev * i / n).p, k = key(p[0], p[1]); if (!seen.has(k)) { seen.add(k); (at.get(k) || at.set(k, []).get(k)).push(g); } }
      continue;
    }
    const d = sub(g.end, g.start), L = len(d);
    if (g.type !== 'beam' || L < 300 || Math.abs(d[2]) > 0.02 * L || getProfile(g.profile, state.profiles)?.kind !== 'I') continue;
    const n = Math.ceil(L / (CELL / 2)), seen = new Set();
    for (let i = 0; i <= n; i++) { const k = key(g.start[0] + d[0] * i / n, g.start[1] + d[1] * i / n); if (!seen.has(k)) { seen.add(k); (at.get(k) || at.set(k, []).get(k)).push(g); } }
  }
  const cols = new Set(findJoints(state).map((j) => j.beam + ':' + j.end));
  for (const m of state.members) {
    if (m.type !== 'beam' || (ids && !ids.includes(m.id))) continue;
    for (const end of ['start', 'end']) {
      if (cols.has(m.id + ':' + end)) continue;
      const b = seenAt(m, end), N = b[end], O = end === 'start' ? b.end : b.start, away = norm([O[0] - N[0], O[1] - N[1], 0]), near = new Set();
      if (len(away) < 0.5) continue;
      for (const i of [-1, 0, 1]) for (const j of [-1, 0, 1]) for (const g of at.get(key(N[0] + i * CELL, N[1] + j * CELL)) || []) near.add(g);
      for (const own of near) {
        if (own === m) continue;
        const g = seenBy(own, N);
        const d = sub(g.end, g.start), L = len(d), x = mul(d, 1 / L), k = dot(sub(N, g.start), x), off = sub(N, add(g.start, mul(x, k)));
        if (g !== own && Math.abs(d[2]) > 0.02 * L) continue;   // it is not level there
        if (Math.hypot(off[0], off[1]) > TOL || k < 100 || k > L - 100 || Math.abs(off[2]) > getProfile(g.profile, state.profiles).d) continue;
        const square = Math.abs(dot(away, x));
        if (square > 0.866) continue;   // nearly along it: not a beam framing in
        out.push({ beam: b.id, end, column: g.id, face: square < 0.015 ? 'web' : 'skew', girder: true, away });
        break;
      }
    }
  }
  return out;
}
/** Every beam end that meets a column or a girder. */
export const findBeamEnds = (state, ids = null) => [...findJoints(state).filter((j) => !ids || ids.includes(j.beam)), ...findGirderJoints(state, ids)];

/** Joints like the given beam-end connection's (same beam profile, column profile and face) that have no connection yet. */
export function similarJoints(state, conn) {
  const byId = new Map(state.members.map((m) => [m.id, m]));
  const joints = kindHas(conn, 'columnsOnly') ? findJoints(state) : findBeamEnds(state);
  const src = joints.find((j) => j.beam === conn.beam && j.end === conn.end);
  if (!src) return [];
  const key = (j) => byId.get(j.beam).profile.toUpperCase() + '|' + byId.get(j.column).profile.toUpperCase() + '|' + j.face + (j.girder ? '|' + rise(byId.get(j.beam), j.end, byId.get(j.column)) : '');
  const k = key(src);
  const taken = takenBeamEnds(state.connections);
  return joints.filter((j) => key(j) === k && !taken.has(j.beam + ':' + j.end));
}
/** How a beam sits against its girder, for telling like joints: both positions and the height between their lines. */
const rise = (b, end, g) => [b.position, g.position, Math.round(b[end][2] - g.start[2])].join();
/** Free splice joints (no splice yet) between two I-shapes of one profile, among `ids` (all members if null). */
export function freeSplices(state, ids = null) {
  const byId = new Map(state.members.map((m) => [m.id, m]));
  const taken = new Set(state.connections.filter((c) => c.type === 'splice').flatMap((c) => [c.a + '|' + c.b, c.b + '|' + c.a]));
  const seen = new Set();
  return findSplices(state).filter((j) => {
    if (ids && !ids.includes(j.a) && !ids.includes(j.b)) return false;
    const a = byId.get(j.a), b = byId.get(j.b);
    if ((a.profile.toUpperCase() !== b.profile.toUpperCase() && !(ids?.length === 2 && ids.includes(a.id) && ids.includes(b.id))) || taken.has(j.a + '|' + j.b)) return false;
    const k = [j.a, j.b].sort().join('|');
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}
/** Free splice joints like the given splice's (same profile). */
export function similarSplices(state, conn) {
  const a = state.members.find((m) => m.id === conn.a);
  if (!a) return [];
  return freeSplices(state).filter((j) => state.members.find((m) => m.id === j.a).profile.toUpperCase() === a.profile.toUpperCase());
}
/** Columns like the given base plate's column (same profile, standing on nothing) without a base plate. */
export function similarColumns(state, conn) {
  const byId = new Map(state.members.map((m) => [m.id, m]));
  const src = byId.get(conn.column);
  if (!src) return [];
  const taken = new Set(state.connections.filter((c) => c.type === 'baseplate').map((c) => c.column));
  const cols = state.members.filter((m) => m.type === 'column' && isVertical(seenAt(m, m.start[2] <= m.end[2] ? 'start' : 'end')));
  const bottomOf = (m) => (m.start[2] <= m.end[2] ? m.start : m.end);
  const topOf = (m) => (m.start[2] <= m.end[2] ? m.end : m.start);
  const standsOnColumn = (m) => cols.some((o) => o !== m && Math.abs(topOf(o)[0] - bottomOf(m)[0]) < TOL && Math.abs(topOf(o)[1] - bottomOf(m)[1]) < TOL && Math.abs(topOf(o)[2] - bottomOf(m)[2]) < TOL);
  return cols.filter((m) => m.id !== src.id && !taken.has(m.id) && m.profile.toUpperCase() === src.profile.toUpperCase() && !standsOnColumn(m)).map((m) => m.id);
}

const ceil5 = (v) => Math.ceil(v / 5 - 1e-9) * 5;

/**
 * The column's flange or web that `awayH` (level) points at: { n (its outward normal), off (from the column's line), onWeb, across (along the
 * face), mid (where the section's middle is along it, from the line), wall (the thickness of the steel there), flat (how wide it is flat: between
 * a web's fillets, or a tube's rounded corners; 0 on a round one), kind (of the section) }. A column whose position is not 'middle' stands beside its line.
 * A rectangular tube has four such faces and no web; a round one is faced anywhere round it. What a builder cannot do on a tube it refuses itself.
 */
export function columnFace(C, awayH) {
  const fc = C.frame, cp = C.profile;
  if (cp.kind === 'CHS') {
    const n = norm(sub(awayH, mul(fc.x, dot(awayH, fc.x)))), across = cross(fc.x, n);
    return { n, off: cp.depth / 2 + C.voff * dot(fc.v, n), onWeb: false, across, mid: C.voff * dot(fc.v, across), wall: cp.t, flat: 0, kind: cp.kind };
  }
  const dv = dot(awayH, fc.v), du = dot(awayH, fc.u), onWeb = Math.abs(du) > Math.abs(dv), sg = Math.sign(onWeb ? du : dv);
  const at = { n: mul(onWeb ? fc.u : fc.v, sg), across: onWeb ? fc.v : fc.u, mid: onWeb ? C.voff : 0, kind: cp.kind };
  if (cp.kind === 'RHS') return { ...at, off: onWeb ? cp.width / 2 : cp.depth / 2 + sg * C.voff, onWeb: false, wall: cp.t, flat: Math.max(0, (onWeb ? cp.depth : cp.width) - 2 * (cp.ro || 2 * cp.t)) };
  return { ...at, off: onWeb ? cp.tw / 2 : cp.d / 2 + sg * C.voff, onWeb, wall: onWeb ? cp.tw : cp.tf, flat: onWeb ? cp.d - 2 * cp.tf - 2 * (cp.r || 0) : cp.bf };
}
/** What does not stand at the middle of a column's web (`lat` off it) can run into a flange: the connection, `wide` across, or the beam. */
function offWeb(cp, lat, wide, beam, problems) {
  const room = cp.d / 2 - cp.tf, flat = room - (cp.r || 0), e = Math.abs(lat) + wide / 2 - flat, b = Math.abs(lat) + beam / 2 - room;
  if (wide <= 2 * flat + 1e-6 && e > 1e-6) problems.push(t('conn.warn.web-plate-off', { e: num(e) }));
  if (beam <= 2 * room + 1e-6 && b > 1e-6) problems.push(t('conn.warn.web-beam-off', { e: num(b) }));
}

/**
 * End plate. ctx: { parts (Map member id → resolved part draft: { m, profile, frame, voff, setback }) }.
 * Returns { setbacks: [{ member, end, by }], plates: [plate part drafts], holes: [{ member|plateKey, world, face, d }],
 *           bolts: [...], welds: [...], problems: [string] } or { problems } when it cannot be built.
 */
export function buildEndPlate(conn, ctx) {
  const B = ctx.parts.get(conn.beam), C = ctx.parts.get(conn.column);
  const p = { ...ENDPLATE_DEFAULTS, ...conn.params };
  if (!B || !C) return { problems: [t('conn.err.part-missing')] };
  if (B.profile.kind !== 'I') return { problems: [t('conn.err.ep-beam-i')] };
  if (C.profile.kind !== 'I') return { problems: [t('conn.err.ep-column-i')] };
  if (!isVertical(C.m)) return { problems: [t('conn.err.column-not-vertical')] };
  const N = B.m[conn.end], O = conn.end === 'start' ? B.m.end : B.m.start;
  const z0 = Math.min(C.m.start[2], C.m.end[2]), z1 = Math.max(C.m.start[2], C.m.end[2]);
  if (Math.abs(N[0] - C.m.start[0]) > TOL || Math.abs(N[1] - C.m.start[1]) > TOL || N[2] < z0 - TOL || N[2] > z1 + TOL) return { problems: [t('conn.err.beam-off-column')] };
  const level = Math.abs(N[2] - O[2]) <= TOL, run = Math.hypot(O[0] - N[0], O[1] - N[1]), rise = level ? 0 : (O[2] - N[2]) / run;   // up for every mm away from the column
  if (Math.abs(rise) > 0.5774) return { problems: [t('conn.err.ep-level-only')] };
  if (Math.abs(B.frame.u[2]) > 1e-6 || B.frame.v[2] < 0) return { problems: [t('conn.err.ep-upright')] };
  const beamAway = norm([O[0] - N[0], O[1] - N[1], 0]);
  // FX.1100: the plate lies on the column face the beam points at (flange outside, or web), square to the COLUMN; a beam that meets it at an angle
  // (a ring beam of a polygon plan) is cut on the plate's plane, so `away` below is the face's outward normal, and the beam's own direction is beamAway
  const S = columnFace(C, beamAway), { onWeb, n: away, off: faceOff } = S;   // faceOff: column line → the face the plate bears on (flange outside, or web)
  const dv = dot(away, C.frame.v);
  const cosA = dot(beamAway, away);
  if (cosA < 0.5) return { problems: [t('conn.err.st-too-skewed')] };
  const square = cosA > 0.9999;
  if (!level && !square && (p.fJoint === 1 || p.fJoint === 2)) return { problems: [t('conn.err.ep-both-groove')] };
  const problems = [];
  const bp = B.profile, cp = C.profile;
  // a sloped beam is cut plumb on the plate: its depth there is its depth over the cosine, and its top is where its line meets the plate
  const tilt = Math.hypot(1, rise), D = bp.d * tilt, tfV = bp.tf * tilt, across0 = square || level ? 0 : beamAway[0] * away[1] - beamAway[1] * away[0], lean = square || level ? 0 : rise * across0, tip = Math.abs(lean) * bp.bf / 2 / cosA, beamTop = N[2] + B.voff * tilt + (faceOff + p.tp) * rise / (level || square ? 1 : cosA) + D / 2;   // lean: sloped and at an angle in plan, the flanges run at a slant on the plate, `tip` up at one edge and down at the other
  const hD = p.haunchD > 0 && square && level ? p.haunchD : 0, extB = hD ? Math.max(p.extBottom, hD) : p.extBottom;   // a haunch: on a level, square joint
  if (p.haunchD > 0 && !hD) problems.push(t('conn.warn.haunch-level'));
  const hp = D + p.extTop + extB + 2 * tip;
  const zBot = beamTop - D - extB - tip, zTop = beamTop + p.extTop + tip;
  const w = norm([away[1], -away[0], 0]);                 // across the joint, horizontal (= the plate's u)
  // a beam at an angle reaches the plate beside the column's line: the plate and its bolts are centered where it lands
  const M = square ? N : add(N, mul(w, (faceOff + p.tp) * dot(beamAway, w) / cosA)), lat = dot(sub(M, N), S.across) - S.mid;   // lat: from the middle of the column's face
  const edge = (onWeb ? cp.d : cp.bf) / 2, past = Math.abs(lat) - p.width / 2 - edge;
  if (past >= 0) return { problems: [t('conn.err.off-face', { e: num(past) })] };
  const ctr = add(M, mul(away, faceOff + p.tp / 2));
  const rot = Math.atan2(away[1], away[0]) * 180 / Math.PI;
  const plate = { key: conn.id + '.plate', role: t('conn.role.endplate'), profileName: plateName(p.tp, p.width), material: p.plateGrade || 'A36',
    start: [ctr[0], ctr[1], zBot], end: [ctr[0], ctr[1], zTop], rotation: rot, position: 'middle', attachTo: conn.beam };
  const zc = (zBot + zTop) / 2;
  const rows = Math.max(1, Math.round(p.rows));
  const split = p.mid > 0 && rows % 2 === 0, half = rows / 2, over = split && p.pFlange > 0 && half % 2 === 0 ? p.pFlange - p.pitch : 0, span = split ? p.mid + (rows - 2) * p.pitch + 2 * over : (rows - 1) * p.pitch;   // in two halves: round the two flanges; over: what the pitch across a flange has more than the others
  const high = (i) => (split ? (i < half ? p.mid / 2 + (half - 1 - i) * p.pitch + (i < half / 2 ? over : 0) : -p.mid / 2 - (i - half) * p.pitch - (i >= half * 1.5 ? over : 0)) : ((rows - 1) / 2 - i) * p.pitch);
  const holes = [], bolts = [];
  const faceName = onWeb ? 'web' : dv > 0 ? 'top' : 'bottom';   // which column face (section +v = 'top' flange)
  const flangeFace = add(M, mul(away, faceOff));
  const grip = p.tp + (onWeb ? cp.tw : cp.tf);
  const boltLen = p.boltL || ceil5(grip + p.allowance);
  for (let i = 0; i < rows; i++) {
    const z = zc + high(i);
    for (const sgn of [1, -1]) {
      const onFace = [flangeFace[0] + w[0] * sgn * p.gauge / 2, flangeFace[1] + w[1] * sgn * p.gauge / 2, z];
      holes.push({ target: plate.key, world: add(onFace, mul(away, p.tp / 2)), face: 'plate', d: p.hole });
      holes.push({ target: conn.column, world: onFace, face: faceName, d: p.hole });
      bolts.push({ conn: conn.id, d: p.boltD, length: boltLen, grip, grade: p.grade, head: add(onFace, mul(away, p.tp)), axis: mul(away, -1), kind: 'BOLT' });
    }
  }
  // checks (warnings)
  const d0 = p.hole;
  const e1 = (hp - span) / 2, e2 = (p.width - p.gauge) / 2;
  if (e1 < enMin(1.2, d0)) problems.push(t('conn.warn.e1', { e: num(e1), min: num(1.2 * d0) }));
  if (e2 < enMin(1.2, d0)) problems.push(t('conn.warn.e2', { e: num(e2), min: num(1.2 * d0) }));
  if (p.mid > 0 && !split) problems.push(t('conn.warn.ep-odd'));
  if (split && p.mid < enMin(2.2, d0)) problems.push(t('conn.warn.pitch', { pitch: num(p.mid), min: num(2.2 * d0) }));
  if (rows > (split ? 2 : 1) && p.pitch < enMin(2.2, d0)) problems.push(t('conn.warn.pitch', { pitch: num(p.pitch), min: num(2.2 * d0) }));
  if (p.gauge < enMin(2.4, d0)) problems.push(t('conn.warn.gauge', { gauge: num(p.gauge), min: num(2.4 * d0) }));
  if (onWeb) {
    // between the column flanges: the plate, and the beam flanges, must clear the flanges and their fillets
    const clear = cp.d - 2 * cp.tf - 2 * cp.r;
    if (p.width > clear + 1e-6) problems.push(t('conn.warn.web-plate-wide', { w: num(p.width), clear: num(clear) }));
    if (bp.bf > cp.d - 2 * cp.tf + 1e-6) problems.push(t('conn.warn.web-beam-wide', { bf: num(bp.bf), clear: num(cp.d - 2 * cp.tf) }));
    offWeb(cp, lat, p.width, bp.bf, problems);
  } else {
    const lines = [1, -1].map((sg) => Math.abs(lat + sg * p.gauge / 2));   // the two bolt lines, from the column's web
    if (lines.some((g) => g - d0 / 2 < cp.tw / 2 + cp.r)) problems.push(t('conn.warn.holes-web'));
    if (lines.some((g) => g + d0 / 2 > cp.bf / 2)) problems.push(t('conn.warn.holes-off-flange'));
    if (p.width > cp.bf + 1e-6) problems.push(t('conn.warn.plate-wide'));
    else if (Math.abs(lat) + p.width / 2 > cp.bf / 2 + 1e-6) problems.push(t('conn.warn.plate-off-flange', { e: num(Math.abs(lat) + p.width / 2 - cp.bf / 2) }));
  }
  const hFoot = beamTop - D - hD, hTop = hD ? hFoot + p.haunchTf * Math.hypot(1, hD / (p.haunchL > 0 ? p.haunchL : 2 * hD)) : 0;   // the haunch's flange at the plate
  for (let i = 0; i < rows; i++) for (const sd of lean ? [1, -1] : [0]) {
    const z = zc + high(i) - sd * lean * p.gauge / 2;   // from the flanges' lines as they are at this bolt
    const inBeam = z > beamTop - D && z < beamTop, clear = d0 / 2 + p.weld;
    if (!inBeam && Math.max(z - beamTop, beamTop - D - z) < clear) problems.push(t('conn.warn.row-near-flange', { row: i + 1 }));
    if (hD && z + clear > hFoot && z - clear < hTop) problems.push(t('conn.warn.row-near-haunch', { row: i + 1 }));
    if (hD && z <= beamTop - D && z >= hTop && p.gauge / 2 < p.haunchTw / 2 + clear) problems.push(t('conn.warn.gauge-tight'));
    if (inBeam && (Math.abs(z - (beamTop - D / 2)) + d0 / 2 > D / 2 - tfV - p.weld)) problems.push(t('conn.warn.row-near-flange', { row: i + 1 }));
    if (inBeam && p.gauge / 2 - d0 / 2 < bp.tw / 2 + p.weld) problems.push(t('conn.warn.gauge-tight'));
  }
  const plates = [plate], welds = p.fJoint === 1 || p.fJoint === 2 ? flangeGrooves(conn, p, conn.beam, plate.key, bp, (sg) => [0, 0, sg], problems, 'conn.weld.ep-flange')
    : [{ conn: conn.id, kind: 'fillet', size: p.weld, between: [conn.beam, plate.key], length: bp.perimeter, ...whereAt('conn.weld.beam-end'), allRound: true }];
  if (p.cstSides) {
    if (onWeb) problems.push(t('conn.warn.cst-web'));
    else { if (tip > tfV / 2) problems.push(t('conn.warn.cst-lean', { e: num(2 * tip) })); const cs = columnStiffeners(conn, p, { ...B, profile: { ...bp, d: D } }, C, beamTop, problems); plates.push(...cs.plates); welds.push(...cs.welds); }
  }
  if (hD) { const h = haunch(conn, p, bp, hD, plate.key, (s, u, v) => [N[0] + away[0] * s + w[0] * u, N[1] + away[1] * s + w[1] * u, beamTop - D / 2 + v], faceOff + p.tp, w, problems); plates.push(...h.plates); welds.push(...h.welds); }
  if (!square) {
    // the beam's end section, seen on the plate, is wider by 1 / cos of the angle, and so is its web
    const spread = bp.bf / cosA;
    if (spread > p.width + 1e-6) problems.push(t('conn.warn.ep-skew-wide', { w: num(p.width), need: num(spread) }));
    if (p.gauge / 2 - d0 / 2 < bp.tw / (2 * cosA) + p.weld) problems.push(t('conn.warn.gauge-tight'));
  }
  const skewDeg = Math.acos(Math.min(1, cosA)) * 180 / Math.PI;
  // square: the beam stops square at the plate; at an angle: its end is cut on the plate's outer face (a plane cut, as a mitre is)
  return {
    ...(welds.bevel ? { bevels: [{ member: conn.beam, end: conn.end, groove: welds.bevel }] } : {}),
    setbacks: square && level ? [{ member: conn.beam, end: conn.end, by: faceOff + p.tp }] : [],
    ...(square && level ? {} : { planes: [{ member: conn.beam, end: conn.end, n: mul(away, -1), p: add(N, mul(away, faceOff + p.tp)) }] }),
    plates, holes, bolts, welds,
    problems: [...new Set(problems)],
    info: { face: onWeb ? 'web' : 'flange', skew: skewDeg, ...(level ? {} : { slope: Math.atan(Math.abs(rise)) * 180 / Math.PI }) },
  };
}

/** The full width of a column stiffener: from the web face to the flange tip, to 0.1 mm down (the plate's section name carries one decimal). */
export const stiffFull = (cp) => Math.floor((cp.bf - cp.tw) * 5 + 1e-9) / 10;
/** Largest clip of a column stiffener's corners at the web: half its width and a quarter of its length (leaves a land to weld). */
export const maxStiffClip = (w, L) => Math.min(w / 2, L / 4);
/**
 * A haunch under a beam's end at its end plate: a sloped flange, its outer face from the plate's foot (haunchD under the bottom flange) to
 * the bottom flange haunchL out, and a triangular web in the beam's web plane, under the flange and the plate. at(s, u, v): s along
 * the beam from the column's axis, u across, v up from the beam's middle; s0 where the plate's face is.
 */
function haunch(conn, p, bp, hD, plateKey, at, s0, across, problems) {
  const hL = p.haunchL > 0 ? p.haunchL : 2 * hD, tf = p.haunchTf, bf = p.haunchBf > 0 ? p.haunchBf : bp.bf, d2 = bp.d / 2, L = Math.hypot(hL, hD);
  const n = [-hD / L, hL / L], e = [hL / L, hD / L];   // (s, v): into the haunch, square to the slope; along the slope
  const outer = (q) => [s0 + q * e[0], -d2 - hD + q * e[1]];
  // the flange is cut square to its slope, as short as it must be not to run into the plate or the beam's flange (the welds fill the rest)
  const q0 = tf * hD / hL, q1 = L - tf * hL / hD, mid = (q) => { const o = outer(q); return [o[0] + n[0] * tf / 2, o[1] + n[1] * tf / 2]; };
  const fa = mid(q0), fb = mid(q1), fs = at(fa[0], 0, fa[1]), fe = at(fb[0], 0, fb[1]), ff = frame(fs, fe, 0);
  const flange = { key: conn.id + '.hfl', role: t('conn.role.haunch-flange'), profileName: plateName(tf, bf), material: p.plateGrade || 'A36', start: fs, end: fe, rotation: Math.atan2(dot(across, ff.v), dot(across, ff.u)) * 180 / Math.PI, position: 'middle', attachTo: conn.beam };
  // the web: under the beam's flange, against the plate, down to the flange's inner face
  const foot = -hD + tf * L / hL, tip = hL - tf * L / hD, vm = -d2 - hD / 2, ws = at(s0, 0, vm), we = at(s0 + hL, 0, vm), wf = frame(ws, we, 0), up = [0, 0, 1];
  const web = { key: conn.id + '.hweb', role: t('conn.role.haunch-web'), profileName: plateName(p.haunchTw, hD), material: p.plateGrade || 'A36', start: ws, end: we, rotation: Math.atan2(dot(up, wf.v), dot(up, wf.u)) * 180 / Math.PI, position: 'middle', attachTo: conn.beam,
    outline: { pts: [[0, hD / 2, 0], [tip, hD / 2, 0], [0, foot + hD / 2, 0]] } };
  const f = { conn: conn.id, kind: 'fillet', size: p.weld };
  const welds = [
    { ...f, between: [conn.beam, web.key], length: 2 * tip, ...whereAt('conn.weld.haunch-web'), both: true, told: true },
    { ...f, between: [web.key, flange.key], length: 2 * Math.hypot(tip, hD - tf * L / hL), ...whereAt('conn.weld.haunch-web'), both: true, told: true },
    { ...f, between: [web.key, plateKey], length: 2 * (hD - tf * L / hL), ...whereAt('conn.weld.haunch-web'), both: true, told: true },
    { ...f, between: [flange.key, plateKey], length: 2 * bf, ...whereAt('conn.weld.haunch-flange'), both: true, told: true },
    { ...f, between: [conn.beam, flange.key], length: 2 * bf, ...whereAt('conn.weld.haunch-flange'), both: true, told: true },
  ];
  if (hD > hL) problems.push(t('conn.warn.haunch-steep', { d: num(hD), l: num(hL) }));
  if (bf > bp.bf + 1e-6) problems.push(t('conn.warn.haunch-wide', { b: num(bf), bf: num(bp.bf) }));
  return { plates: [flange, web], welds };
}

/**
 * 0.14 MW.502: stiffeners inside a column, between its flanges, at the levels of a beam's two flanges (each centered on its flange).
 * A pair (both sides of the web) or one plate (the +u side) at each level; each is `cstT` thick, `cstWidth` wide from the web face
 * (0 = out to the flange tip), as long as the clear distance between the flanges, with `cstClip` cut off its two corners at the web
 * (the fillet). A number that does not fit is changed to the nearest that does, and listed. Plates belong to the column.
 * ctx: B, C the beam's and column's drafts; beamTop the level of the beam's top. Pushes the notes into `problems`.
 * Returns { plates, welds }. Other kinds call it too: what it takes and gives is held by test-detailcraft-conn-shape.mjs.
 */
export function columnStiffeners(conn, p, B, C, beamTop, problems) {
  const out = { plates: [], welds: [] };
  const cp = C.profile, bp = B.profile, fc = C.frame;
  const L = cp.d - 2 * cp.tf, full = stiffFull(cp);
  if (!(L > 1) || !(full > 1)) { problems.push(t('conn.warn.cst-small')); return out; }
  let w = p.cstWidth > 0 ? Math.floor(p.cstWidth * 10 + 1e-9) / 10 : full;
  if (w > full + 1e-6) { problems.push(t('conn.warn.cst-width', { from: num(w), to: num(full) })); w = full; }
  let c = p.cstClip;
  const cMax = maxStiffClip(w, L);
  if (c > cMax + 1e-6) { problems.push(t('conn.warn.cst-clip-max', { from: num(c), to: num(cMax) })); c = cMax; }
  else if (c > 0 && c < cp.r - 1e-6) { problems.push(t('conn.warn.cst-clip-min', { from: num(c), to: num(Math.min(cp.r, cMax)), r: num(cp.r) })); c = Math.min(cp.r, cMax); }
  if (p.cstWeld > p.cstT + 1e-6) problems.push(t('conn.warn.cst-weld', { weld: num(p.cstWeld), t: num(p.cstT) }));
  const cv = norm([fc.v[0], fc.v[1], 0]), cu = norm([fc.u[0], fc.u[1], 0]);
  const z0 = Math.min(C.m.start[2], C.m.end[2]), z1 = Math.max(C.m.start[2], C.m.end[2]);
  const levels = [[beamTop - bp.tf / 2, 't'], [beamTop - bp.d + bp.tf / 2, 'b']];
  const ax = add(C.m.start, mul(cv, C.voff));
  const sides = p.cstSides >= 2 ? [1, -1] : [1];
  const tag = { t: t('conn.cst.top'), b: t('conn.cst.bottom') };
  levels.forEach(([zLv, lv], li) => {
    // FX.1117: a flange level inside the column but so near its end that the plate would stick out: the plate slides in to lie within the column
    // (the beam's flange mid-plane is within a plate thickness of the end); a level outside the column still has no stiffener, and says so
    let z = zLv;
    if (z >= z0 - 1e-6 && z <= z1 + 1e-6) z = Math.min(Math.max(z, z0 + p.cstT / 2), z1 - p.cstT / 2);
    if (z - p.cstT / 2 < z0 - 1e-6 || z + p.cstT / 2 > z1 + 1e-6) { problems.push(t('conn.warn.cst-off', { at: tag[lv] })); return; }
    sides.forEach((sg, si) => {
      const mid = [ax[0] + cu[0] * sg * (cp.tw / 2 + w / 2), ax[1] + cu[1] * sg * (cp.tw / 2 + w / 2), z];
      const st = [mid[0] - cv[0] * L / 2, mid[1] - cv[1] * L / 2, z], en = [mid[0] + cv[0] * L / 2, mid[1] + cv[1] * L / 2, z];
      const f0 = frame(st, en, 0);
      const webAtMinus = dot(f0.u, cu) * sg > 0;       // the plate's own y runs away from the web unless this is false
      const hw = w / 2;
      const outline = c > 1e-6 ? { pts: webAtMinus
        ? [[0, -hw + c], [c, -hw], [L - c, -hw], [L, -hw + c], [L, hw], [0, hw]]
        : [[0, -hw], [L, -hw], [L, hw - c], [L - c, hw], [c, hw], [0, hw - c]] } : null;
      const key = conn.id + '.cs' + (li * 2 + si + 1);
      out.plates.push({ key, role: t('conn.role.col-stiffener'), profileName: plName(p.cstT, w), material: p.plateGrade || 'A36',
        start: st, end: en, rotation: 0, position: 'middle', attachTo: conn.column, ...(outline ? { outline } : {}) });
      // fillets both sides of the plate: along the web (its length less the clips) and along each flange (its width less the clip)
      out.welds.push({ conn: conn.id, kind: 'fillet', size: p.cstWeld, between: [conn.column, key], length: 2 * (L - 2 * c) + 4 * (w - c), ...whereAt('conn.weld.col-stiffener'), both: true });
    });
  });
  return out;
}

/**
 * The face a beam end bears on: { n (its outward normal), off (from the reference line), onWeb, girder } or { error }. A column's flange or
 * web, or a tube's wall (columnFace, which gives across and mid as well); wall, flat and kind as there; a girder's web, or a rectangular tube's side wall, with how far its flanges reach (`half`) and its clear height there, [lo, hi] from the beam's center line.
 */
export function supportFace(conn, B, C, dir) {
  const N = B.m[conn.end], fc = C.frame, cp = C.profile, awayH = norm([dir[0], dir[1], 0]);
  if (len(awayH) < 0.5) return { error: 'conn.err.st-vertical-beam' };
  if (C.m.type === 'beam') {
    if (Math.abs(fc.x[2]) > 0.02 || Math.abs(fc.v[2]) < 0.9998) return { error: 'conn.err.gd-level' };
    const k = dot(sub(N, fc.o), fc.x), off = sub(N, add(fc.o, mul(fc.x, k)));
    if (Math.hypot(off[0], off[1]) > TOL || k < 0 || k > fc.len) return { error: 'conn.err.gd-off' };
    if (cp.kind === 'CHS') return { error: 'conn.err.gd-round' };
    const tube = cp.kind === 'RHS', tf = tube ? cp.t : cp.tf, wall = tube ? cp.t : cp.tw, n = mul(fc.u, Math.sign(dot(awayH, fc.u)) || 1), mid = fc.o[2] + fc.x[2] * k + C.voff * fc.v[2] - (N[2] + B.voff * B.frame.v[2]), r = tube ? Math.max(0, (cp.ro || 2 * cp.t) - cp.t) : cp.r || 10;
    const top = mid + cp.depth / 2, bottom = mid - cp.depth / 2, h = B.profile.depth / 2;
    if (-h > top - tf || h < bottom + tf) return { error: 'conn.err.gd-height' };
    return { n, off: tube ? cp.width / 2 : cp.tw / 2, onWeb: !tube, wall, flat: cp.depth - 2 * tf - 2 * r, kind: cp.kind, girder: { half: cp.width / 2, lo: bottom + tf + r, hi: top - tf - r, r, hitTop: h > top - tf - 5, hitBottom: -h < bottom + tf + 5 } };
  }
  if (!isVertical(C.m)) return { error: 'conn.err.column-not-vertical' };
  const z0 = Math.min(C.m.start[2], C.m.end[2]), z1 = Math.max(C.m.start[2], C.m.end[2]);
  if (Math.abs(N[0] - C.m.start[0]) > TOL || Math.abs(N[1] - C.m.start[1]) > TOL || N[2] < z0 - TOL || N[2] > z1 + TOL) return { error: 'conn.err.beam-off-column' };
  const S = columnFace(C, awayH);
  return { ...S, off: S.off + (conn.params?.pad > 0 ? conn.params.pad : 0), girder: null };
}
/** The copes that let a beam past its girder's flanges: { cuts, lo, hi } with what is left of its web, from its center line. `stop`: where the beam ends, along it. */
function copesAt(conn, B, S, dir, stop, gap) {
  const bp = B.profile, g = S.girder, h = bp.depth / 2, cosA = dot(dir, S.n), edge = Math.max(...[-1, 1].map((sg) => (g.half + gap - dot(mul(B.frame.u, sg * bp.width / 2), S.n)) / cosA));
  let lo = -h + bp.tf + (bp.r || 0), hi = h - bp.tf - (bp.r || 0);
  const cuts = [], length = ceil5(edge - stop);
  if (g.hitTop) { const depth = ceil5(h - g.hi); cuts.push({ kind: 'cope', end: conn.end, side: 'top', length, depth }); hi = h - depth; }
  if (g.hitBottom) { const depth = ceil5(g.lo + h); cuts.push({ kind: 'cope', end: conn.end, side: 'bottom', length, depth }); lo = -h + depth; }
  return { cuts, lo, hi };
}

/** How much of a tee's stem or an angle's leg (`deep` out of the face) lies on the beam's web along its top and bottom edges, on the mean of the two: the web begins at the beam's end. On a slope an
 * end cut square leans away from the plumb piece; z: the piece's middle over the beam's line at its end. */
export function webLap(level, setback, plumbEnd, dir, cosA, z, face, deep, gap) {
  return level ? deep - gap : Math.max(0, face + deep - (plumbEnd ? face + gap : (setback - z * dir[2]) / cosA));
}

/** What a shear tab's later settings are for a plate that has none (a moment connection's). */
const TAB_MORE = Object.freeze({ tubeWay: 0, thruOut: 20, thruGap: 3, webCols: 1, webPitchX: 75, webStag: 0, tabExt: 0 });
const tabParams = (c) => ({ ...TAB_MORE, ...allParams(c) });
const tabReach = (p) => p.width + p.tabExt + (p.webCols > 1 ? p.webPitchX : 0);
/** The two beams on one plate through a tube: extra.shareWith of one names the connection that makes the plate. What the other one gives: { guest (the plate's key, when conn does not make it),
 * side (the way from the webs to the plate), tp, tw (the thicker web), reach (out of the far wall), z (its height there) }, { error }, or null when conn's plate is its own. */
function sharedPlate(conn, ctx) {
  const all = (ctx.conns || []).filter((c) => c.type === 'sheartab' && c.id !== conn.id && c.column === conn.column && tabParams(c).tubeWay === 2), mine = conn.extra?.shareWith;
  const c = mine ? all.find((x) => x.id === mine) : all.find((x) => x.extra?.shareWith === conn.id);
  if (!c) return mine ? { error: 'sj.err.share-gone', fills: { id: mine } } : null;
  if (mine && c.extra?.shareWith) return { error: 'sj.err.share-gone', fills: { id: mine } };
  if (mine && all.some((x) => x.extra?.shareWith === mine && x.id !== conn.id)) return { error: 'sj.err.share-two' };
  const [A, B] = [conn, c].map((x) => ctx.parts.get(x.beam)), way = (P, e) => norm(sub(e === 'start' ? P.m.end : P.m.start, P.m[e]));
  if (!A || !B || A.profile.kind !== 'I' || B.profile.kind !== 'I' || dot(way(A, conn.end), way(B, c.end)) > -0.9999 || Math.abs(way(A, conn.end)[2]) > 1e-3 || A.frame.v[2] < 0.9998 || B.frame.v[2] < 0.9998) return { error: 'sj.err.share-line' };
  const own = mine ? c : conn, O = mine ? B : A, p = tabParams(c), h = (Math.max(1, Math.round(p.rows)) - 1) * p.pitch / 2 + p.edge, z = B.m[c.end][2] + B.voff + p.ev + (p.lift || 0);
  return { id: c.id, guest: mine ? c.id + '.plate' : null, side: mul(O.frame.u, own.params.flip ? -1 : 1), tp: own.params.tp, tw: Math.max(A.profile.tw, B.profile.tw), reach: tabReach(p), z: [z - h, z + h] };
}
/** Another through-plate at the same height in the column that is not this one: two plates cannot both go through. */
function crossing(conn, ctx, z, n) {
  const out = [];
  for (const c of ctx.conns || []) {
    if (c.type !== 'sheartab' || c.id === conn.id || c.column !== conn.column || tabParams(c).tubeWay !== 2 || c.extra?.shareWith === conn.id || conn.extra?.shareWith === c.id) continue;
    const B = ctx.parts.get(c.beam); if (!B) continue;
    const p = c.params, h = (Math.max(1, Math.round(p.rows)) - 1) * p.pitch / 2 + p.edge, m = B.m[c.end][2] + B.voff + p.ev + (p.lift || 0), o = c.end === 'start' ? B.m.end : B.m.start, d = norm(sub(o, B.m[c.end]));
    if (m - h < z[1] && m + h > z[0]) out.push(t(dot(d, n) < -0.9 ? 'sj.warn.thru-both' : 'sj.warn.thru-cross', { id: c.id }));
  }
  return out;
}
/** A plate on the wall of a tube whose wall is slender (AISC 360-22 Table B4.1a) is not for a single plate; said only when the steel's yield is known. */
function slenderWall(C) {
  const c = C.profile, round = c.kind === 'CHS', m = materialOf(C.m.material, { product: round ? 'hss-round' : 'hss-rect', thickness: c.t });
  if (!m.ok) return [];
  const wall = c.tdes || c.t, r = (round ? c.D : Math.max(c.h, c.b) - 3 * wall) / wall, lim = round ? 0.11 * 200000 / m.fy : 1.4 * Math.sqrt(200000 / m.fy);
  return r > lim ? [t('sj.warn.slender', { r: num(r), max: num(lim) })] : [];
}

/**
 * Shear tab (single plate): beam web to column flange or web, square or skewed in plan, level or sloped.
 * The support face is the column face the beam's axis points at (flange outside, or web); the tab lies against the beam
 * web on its +u side (−u with flip), in the web's plane, from the support face out by `width`; the bolt row runs along the beam's own
 * vertical (v) at `eh` from the face, `rows` bolts `pitch` apart, centered on the beam depth plus `ev`.
 */
export function buildShearTab(conn, ctx) {
  const B = ctx.parts.get(conn.beam), C = ctx.parts.get(conn.column);
  const p = conn.params;
  if (!B || !C) return { problems: [t('conn.err.part-missing')] };
  if (B.profile.kind !== 'I' && B.profile.kind !== 'C') return { problems: [t('conn.err.st-beam')] };
  // a tube column takes the plate on its face, or through both its walls (support 1, 2); q: the later settings (a moment's web plate has none)
  const q = conn.type === 'sheartab' ? tabParams(conn) : TAB_MORE, tube = (C.profile.kind === 'RHS' || C.profile.kind === 'CHS') && C.m.type !== 'beam', round = tube && C.profile.kind === 'CHS', thru = tube && q.tubeWay === 2;
  if (tube && conn.type === 'sheartab' && !q.tubeWay) return { problems: [t('sj.err.tube-way')] };
  if (C.profile.kind !== 'I' && !(tube && conn.type === 'sheartab')) return { problems: [t('conn.err.st-column-i')] };
  const N = B.m[conn.end], O = conn.end === 'start' ? B.m.end : B.m.start;
  const dir = norm(sub(O, N));                             // along the beam, away from the support (3D: may slope)
  const S = supportFace(conn, B, C, dir);
  if (S.error) return { problems: [t(S.error)] };
  const awayH = norm([dir[0], dir[1], 0]), bp = B.profile, cp = tube ? { ...C.profile, bf: round ? C.profile.D : S.flat, d: C.profile.depth, tf: C.profile.t, tw: C.profile.t, r: 0 } : C.profile, { n, onWeb, girder: gd } = S, faceOff = S.off;   // of a tube's wall only the flat part counts
  const cosA = dot(dir, n);                                                    // how square the beam meets the face
  if (cosA < 0.5) return { problems: [t('conn.err.st-too-skewed')] };
  const cols = q.webCols > 1 ? 2 : 1, step = cols > 1 ? q.webPitchX : 0, gap = p.gap + q.tabExt;   // gap: from the support to the beam, an extended plate's own reach in it
  const problems = [], level = Math.abs(dir[2]) < 1e-3 && B.frame.v[2] > 0.9998;
  // a girder whose flange is in the way: the beam stops clear of it and the plate reaches out, or the beam is coped
  const inWay = gd && (gd.hitTop || gd.hitBottom), coped = inWay && p.girder === 1, colOut = !gd && onWeb && p.out > 0, reach = (inWay && !coped) || colOut, half = gd ? gd.half : cp.bf / 2;   // half: how far the support's flanges stand out
  if (coped && !level) return { problems: [t('conn.err.gd-cope-level')] };
  const stopOff = reach ? half : faceOff;
  // a sloped beam that is square in plan and upright can have its tab plumb
  const plan = dot(awayH, n) > 0.9999, plumb = p.plumb === 1 && !level && plan && Math.abs(B.frame.u[2]) < 1e-3, rise = dir[2] / cosA;
  // the beam's own axes at this end (its frame), pointing away from the column
  const bf = B.frame;
  const U = bf.u, V = bf.v;                                  // the beam's own section axes (a channel's web stays on −u)
  // cut-back: every corner of the beam's end section clear of the face by gap
  const w2 = bp.width / 2, d2 = bp.depth / 2;
  let setback = 0, far = Infinity;
  for (const [u, v] of [[-w2, -d2], [w2, -d2], [w2, d2], [-w2, d2]]) {
    const off = dot(add(mul(U, u), mul(V, v + B.voff)), n);
    setback = Math.max(setback, ((colOut && p.out === 2 ? faceOff : stopOff) + gap - off) / cosA);
    far = Math.min(far, (stopOff + gap - off) / cosA);
  }
  const plumbEnd = !level && B.m.cuts?.some((c) => c.kind === 'plumb' && c.end === conn.end);   // cut plumb, all of its end is as far out as the corner that was farthest out
  if (plumbEnd) setback = far; else if (colOut && p.out === 2) setback = Math.max(setback, far);   // the corner that is farthest out
  const at = (s, u, v) => add(N, add(mul(dir, s), add(mul(U, u), mul(V, v + B.voff))));
  // plumb: h out from the support's middle, z up from the beam's center line there
  const up = (h, u, z) => { const q = add(N, add(mul(n, h), mul(U, u))); return [q[0], q[1], N[2] + B.voff * V[2] + (h - B.voff * dot(V, n)) * rise + z]; };
  // the tab: against the web on +u, from the face (its nearest corner) out by width, centered on the bolt group
  const mate = thru ? sharedPlate(conn, ctx) : null;   // the beam across the column on the same plate
  if (mate?.error) return { problems: [t(mate.error, mate.fills)] };
  const sd = mate ? (dot(U, mate.side) > 0 ? 1 : -1) : p.flip && bp.kind !== 'C' ? -1 : 1, web0 = bp.kind === 'C' ? -bp.bf / 2 + bp.tw : sd * bp.tw / 2;   // the web face the tab bears on (a channel's inside); sd: its side
  // two beams on one plate: it lies against the thicker web, and the other one has a shim
  const shim = mate ? Math.max(0, mate.tw - bp.tw) / 2 : 0, uWeb = web0 + sd * shim, tp = mate?.guest ? mate.tp : p.tp;
  const uMid = uWeb + sd * tp / 2;
  if (shim > 1.6) problems.push(t('sj.warn.shim', { t: num(shim) }));
  // a round tube curves away from the plate's end: it touches at the corner nearer to the middle, and stands off at the other
  let pOff = faceOff, sFace = 0;
  if (round) {
    const R = cp.D / 2, off = [uWeb, uWeb + sd * tp].map((u) => Math.abs(u * dot(U, S.across) - S.mid)), e = Math.max(...off), at0 = (x) => Math.sqrt(R * R - x * x);
    if (e > 0.8 * R) return { problems: [t('conn.err.off-face', { e: num(e - 0.8 * R) })] };
    const near0 = Math.min(...off), open = at0(uWeb * (uWeb + sd * tp) < 0 ? 0 : near0) - at0(e);
    pOff = faceOff - R + at0(near0);
    if (open > 1.6) problems.push(t('sj.warn.round-open', { g: num(open) }));
  }
  // a plate square to a sloped beam leans with it: at a tube its nearest corner is put on the wall (at an I column the plate stays where it has always been)
  const lean = tube && !plumb && !level ? Math.max(...[-1, 1].map((k) => -dot(V, n) * (B.voff + p.ev + (p.lift || 0) + k * ((Math.max(1, Math.round(p.rows)) - 1) * p.pitch / 2 + p.edge)))) : 0;
  for (const u of [uWeb, uWeb + sd * tp]) sFace = Math.max(sFace, (pOff + lean - dot(mul(U, u), n)) / cosA);
  if (tube && !round) {   // on the flat of a wall, clear of its rounded corners
    const beamAt = sFace * dot(dir, S.across) - S.mid, e = Math.max(...[uWeb, uWeb + sd * tp].map((u) => Math.abs(beamAt + u * dot(U, S.across)))) - S.flat / 2;
    if (e > 1e-6) return { problems: [t('sj.err.off-flat', { e: num(e), flat: num(S.flat) })] };
  } else if (!gd && !round) {   // where the tab's end stands on the face, from its middle: on the flange, or on the web between the flanges
    const beamAt = sFace * dot(dir, S.across) - S.mid, on = [uWeb, uWeb + sd * tp].map((u) => beamAt + u * dot(U, S.across)), lo = Math.min(...on), hi = Math.max(...on);
    const out = Math.max(lo, -hi) - (onWeb ? cp.d : cp.bf) / 2, past = Math.max(hi, -lo) - cp.bf / 2;
    if (out >= 0) return { problems: [t('conn.err.off-face', { e: num(out) })] };
    if (onWeb) offWeb(cp, (lo + hi) / 2, hi - lo, 0, problems);
    else if (past > 1e-6 && p.tp <= cp.bf) problems.push(t('conn.warn.plate-off-flange', { e: num(past) }));
    if (onWeb && !colOut) offWeb(cp, beamAt, 0, bp.bf, problems);
  }
  const cp_ = coped ? copesAt(conn, B, S, dir, setback, p.gap) : null, ext = reach ? (half - faceOff) / (plumb ? 1 : cosA) : 0, W = Math.round((p.width + ext + q.tabExt + step) * 100) / 100;   // ext: how much longer the plate is to reach past the flange
  const rows = Math.max(1, Math.round(p.rows));
  const vc = p.ev + (cp_ ? (cp_.lo + cp_.hi) / 2 : 0), len_ = (rows - 1) * p.pitch + 2 * p.edge, vt = vc + (p.lift || 0);   // vc the middle of the bolts, vt of the plate there
  const sBolt = sFace + ext + q.tabExt + p.eh;
  // full: the plate fills the girder between its flanges, clipped at the web's fillets, with a neck out to the bolts
  const full = gd && p.full === 1 && level && cosA > 0.9999, gLo = gd ? gd.lo - gd.r : 0, gHi = gd ? gd.hi + gd.r : 0;
  if (gd && p.full === 1 && !full) problems.push(t('conn.warn.gd-full-square'));
  // at a column's web it can be taller between the column's flanges than at the bolts
  const tall = colOut && p.baseH > 0 && (level || plumb) && plan && p.baseH > 2 * Math.abs(vt) + len_, shaped = full || tall || plumb;
  if (colOut && p.baseH > 0 && !tall) problems.push(t('conn.warn.st-base'));
  // through the tube: the plate goes on out of the far wall by thruOut, or to the bolts of the beam there, and is as tall as both need
  let back = 0, zs = [vt - len_ / 2, vt + len_ / 2];
  if (thru) {
    if (!level || dot(dir, n) < 0.9999) return { problems: [t('sj.err.thru-level')] };
    const far = round ? pOff - 2 * (faceOff - cp.D / 2) : columnFace(C, mul(n, -1)).off, z0 = N[2] + B.voff;
    back = pOff + far + (mate ? mate.reach : q.thruOut);
    if (mate) zs = [Math.min(zs[0], mate.z[0] - z0), Math.max(zs[1], mate.z[1] - z0)];
    const ends = [C.m.start[2], C.m.end[2]];
    if (z0 + zs[0] - q.thruGap < Math.min(...ends) || z0 + zs[1] + q.thruGap > Math.max(...ends)) return { problems: [t('sj.err.thru-end')] };
    const cross = crossing(conn, ctx, [z0 + zs[0], z0 + zs[1]], n);
    if (cross.length) return { problems: cross };
  }
  const wide = Math.round((W + back) * 100) / 100, sMid = sFace - back + wide / 2;
  const pLo = full ? gLo : tall ? -p.baseH / 2 : zs[0], pHi = full ? gHi : tall ? p.baseH / 2 : zs[1];
  let c0 = plumb ? up(pOff + W / 2, uMid, pLo) : at(sMid, uMid, pLo), c1 = plumb ? up(pOff + W / 2, uMid, pHi) : at(sMid, uMid, pHi);
  // plate frame: length along the beam's v; its thickness (the plate section's v) along the beam's u
  const f0 = frame(c0, c1, 0);
  const rot = Math.atan2(-dot(U, f0.u), dot(U, f0.v)) * 180 / Math.PI;
  const plate = { key: conn.id + '.plate', role: t('conn.role.sheartab'), profileName: plateName(p.tp, wide), material: p.plateGrade || 'A36',
    start: c0, end: c1, rotation: rot, position: 'middle', attachTo: conn.column };
  const base = full || tall ? Math.min(W, p.baseW || half - faceOff) : plumb ? W : 0, past = full ? Math.min(Math.ceil(gd.r + 5), base / 2) : 0, clipA = full ? Math.min(p.clipA || past, (pHi - pLo) / 2 - 1) : 0, clipB = full ? Math.min(p.clipB || past, base) : 0;
  if (shaped) {
    const sg = Math.sign(dot(frame(c0, c1, rot).u, dir)) || 1, R = Math.max(0, p.neckR ?? 10), H = pHi - pLo, a = vt - len_ / 2 - pLo, z = a + len_, B1 = Math.round(base * 100) / 100;
    const pts = [[clipA, 0], [H - clipA, 0], [H, clipB], [H, B1]];   // from the web (0) out to the bolts (W), bottom to top
    if (W > B1 + 1) {
      const q = Math.tan(Math.PI / 8);   // a quarter turn, inside corner
      if (R && z < H - R - 1) pts.push([z + R, B1, -q], [z, B1 + R]); else pts.push([z, B1]);
      pts.push([z, W], [a, W]);
      if (R && a > R + 1) pts.push([a, B1 + R, -q], [a - R, B1]); else pts.push([a, B1]);
    }
    pts.push([0, B1], [0, clipB]);
    if (plumb) {   // every plumb line of it slides up or down with the slope, and the plate is as long as that makes it
      const xs = pts.map((q) => { q[0] += rise * (q[1] - W / 2); return q[0]; }), lo = Math.min(...xs), hi = Math.max(...xs);
      for (const q of pts) q[0] -= lo;
      plate.end = c1 = add(c0, [0, 0, hi]); plate.start = c0 = add(c0, [0, 0, lo]);
    }
    const uniq = pts.filter((c, i) => { const d = pts[(i + 1) % pts.length]; return Math.hypot(c[0] - d[0], c[1] - d[1]) > 0.05; }).map(([x, y, g]) => [x, sg * (y - W / 2), sg * (g || 0)]);
    plate.outline = { pts: sg > 0 ? uniq : reverseLoop(uniq) };
  }
  let nearest = Infinity;   // the bolts' way from the support, along the beam
  const holes = [], bolts = [], target = mate?.guest || plate.key, run = Math.max(0, (p.slot || 0) - p.hole);
  const grip = tp + bp.tw + shim, boltLen = p.boltL || ceil5(grip + p.allowance);
  // the second column of a staggered pair stands at the half pitches of the first, one bolt fewer
  for (let k = 0; k < cols; k++) for (let i = 0, many = k && q.webStag === 1 && rows > 1 ? rows - 1 : rows; i < many; i++) {
    const v = vc + ((many - 1) / 2 - i) * p.pitch;
    const on = (u) => (plumb ? up(pOff + ext + q.tabExt + p.eh + k * step, u, v) : at(sBolt + k * step, u, v));
    nearest = Math.min(nearest, plumbEnd ? setback + (dot(sub(on(0), N), n) - stopOff - gap) / cosA : dot(sub(on(0), N), dir) - B.voff * dot(V, dir));
    holes.push({ target: conn.beam, world: on(uWeb - sd * bp.tw / 2), face: 'web', d: p.hole });
    holes.push({ target, world: on(uMid), face: 'plate', d: p.hole, ...(run ? { slot: { run, dir: p.slotUp === 1 ? (plumb ? [0, 0, 1] : V) : dir } } : {}) });
    bolts.push({ conn: conn.id, d: p.boltD, length: boltLen, grip, grade: p.grade, head: on(uWeb + sd * tp), axis: mul(U, -sd), kind: 'BOLT', ...(mate?.guest ? { on: mate.guest } : {}) });
  }
  // checks (warnings; EN 1993-1-8 Table 3.3 minimums as for end plates)
  const d0 = p.hole;
  const eMin = p.edge - Math.abs(p.lift || 0);
  if (eMin < enMin(1.2, d0)) problems.push(t('conn.warn.e1', { e: num(eMin), min: num(1.2 * d0) }));
  if (p.width - p.eh < enMin(1.2, d0)) problems.push(t('conn.warn.st-e2', { e: num(p.width - p.eh), min: num(1.2 * d0) }));
  if (run) {   // slotted: 1.5 d0 from the slot's axis and from the middle of its round ends (e3, e4)
    const e4 = p.width - p.eh - (p.slotUp === 1 ? 0 : run / 2), e3 = eMin - (p.slotUp === 1 ? run / 2 : 0);
    if (p.slotUp === 1 && rows > 1 && p.pitch <= p.slot) problems.push(t('conn.warn.slot-meet', { l: num(p.slot), pitch: num(p.pitch) }));
    if (Math.min(e4, e3) < enMin(1.5, d0)) problems.push(t('conn.warn.slot-edge', { e: num(Math.min(e4, e3)), min: num(1.5 * d0) }));
    if (p.slot > 2.5 * p.boltD + 1e-6) problems.push(t('conn.warn.slot-long', { l: num(p.slot), max: num(2.5 * p.boltD) }));
  } else if (p.slot) problems.push(t('conn.warn.slot-short', { l: num(p.slot), d: num(p.hole) }));
  if (rows > 1 && p.pitch < enMin(2.2, d0)) problems.push(t('conn.warn.pitch', { pitch: num(p.pitch), min: num(2.2 * d0) }));
  if (q.webCols > 2) problems.push(t('sj.warn.cols'));
  if (cols > 1 && Math.hypot(step, q.webStag === 1 && rows > 1 ? p.pitch / 2 : 0) < enMin(2.4, d0)) problems.push(t('conn.warn.pitch', { pitch: num(step), min: num(2.4 * d0) }));
  const wLo = cp_ ? cp_.lo : -bp.depth / 2 + bp.tf + (bp.r || 0), wHi = cp_ ? cp_.hi : -wLo, clearDepth = wHi - wLo;
  if (gd && !full && (vt + len_ / 2 > gd.hi + 1e-6 || vt - len_ / 2 < gd.lo - 1e-6)) problems.push(t('conn.warn.gd-tab-fit', { l: num(len_), clear: num(gd.hi - gd.lo) }));
  if (full && (vt + len_ / 2 > gHi + 1e-6 || vt - len_ / 2 < gLo - 1e-6)) problems.push(t('conn.warn.gd-tab-fit', { l: num(len_), clear: num(gHi - gLo) }));
  if (Math.max(zs[1], vt + len_ / 2) > wHi + 1e-6 || Math.min(zs[0], vt - len_ / 2) < wLo - 1e-6) {
    const lo = Math.min(zs[0], vt - len_ / 2), hi = Math.max(zs[1], vt + len_ / 2), e = num(Math.max(hi - wHi, wLo - lo));
    problems.push(mate ? t('sj.warn.share-off', { id: mate.id, e }) : hi - lo > clearDepth + 1e-6 ? t('conn.warn.st-tab-deep', { l: num(hi - lo), clear: num(clearDepth) }) : t('sj.warn.wp-off', { e }));
  }
  // the near corner of a sloped beam's end is in among the column's flanges, where the plate is tall: it must miss the beam's fillets
  if (colOut && p.out === 2 && tall && plumb && !plumbEnd && p.baseH / 2 * cosA > clearDepth / 2) problems.push(t('conn.warn.st-base-fillet', { h: num(p.baseH), max: num(Math.floor(clearDepth / cosA)) }));
  // no beam goes past the end of its line (build.js): there it stops short of where this cut asks
  if (plumbEnd && setback < -1) problems.push(t('conn.warn.st-line-short', { at: num(gap - setback * cosA), gap: num(gap) }));
  if (nearest - setback < enMin(1.5, d0)) problems.push(t('conn.warn.st-beam-edge', { e: num(nearest - setback) }));
  if (onWeb && !gd && !colOut && bp.bf > cp.d - 2 * cp.tf + 1e-6) problems.push(t('conn.warn.web-beam-wide', { bf: num(bp.bf), clear: num(cp.d - 2 * cp.tf) }));
  if (!onWeb && !tube && p.tp > cp.bf) problems.push(t('conn.warn.plate-wide'));
  if (tube && !thru) problems.push(...slenderWall(C));
  const skew = Math.acos(Math.min(1, dot(awayH, n))) * 180 / Math.PI, slope = Math.asin(Math.min(1, Math.abs(dir[2]))) * 180 / Math.PI;
  return {
    setbacks: [{ member: conn.beam, end: conn.end, by: setback }],
    ...(thru && !mate?.guest ? { cuts: [{ kind: 'wallslot', member: conn.column, at: at(S.off - (round ? cp.D / 2 : 0), uMid, (pLo + pHi) / 2), n: U, width: tp + q.thruGap, length: pHi - pLo + q.thruGap }] } : {}),
    ...(cp_ ? { cuts: cp_.cuts.map((c) => ({ ...c, member: conn.beam })) } : {}),
    plates: mate?.guest ? [] : [plate], holes, bolts,
    welds: mate?.guest ? [] : thru ? ['near', 'far'].map((w) => ({ conn: conn.id, kind: 'fillet', size: p.weld, between: [conn.column, plate.key], length: 2 * (pHi - pLo), ...whereAt('sj.weld.thru-' + w), both: true })) : [{ conn: conn.id, kind: 'fillet', size: p.weld, between: [conn.column, plate.key], length: full ? 2 * (pHi - pLo - 2 * clipA) + 4 * (base - clipB) : 2 * (pHi - pLo), ...whereAt('conn.weld.tab'), both: true }],
    problems: [...new Set(problems)],
    info: { ...(mate?.guest ? { on: mate.guest } : {}), ...(tube ? { tube: thru ? (mate ? 'shared' : 'through') : 'face' } : {}), face: onWeb ? 'web' : 'flange', skew, slope, ...(gd ? { girder: coped ? 'coped' : reach ? 'reach' : 'clear' } : {}) },
  };
}

/**
 * Flange plates: the beam's two flanges bolted to plates that are shop-welded to the column, its web to a shear tab (buildShearTab).
 * The beam can slope; in plan it is square to the column. The plates lie on the outside of the flanges. At a column's flange they are straight, as wide as at the bolts; at its web they are as
 * wide as the column is clear between its flanges, with the corners at the web clipped for the fillets, and narrow from the flange
 * tips out to the beam.
 */
export function buildMoment(conn, ctx) {
  const B = ctx.parts.get(conn.beam), C = ctx.parts.get(conn.column), p = conn.params;
  if (!B || !C) return { problems: [t('conn.err.part-missing')] };
  if (B.profile.kind !== 'I' || C.profile.kind !== 'I' || C.m.type === 'beam') return { problems: [t('conn.err.mo-kind')] };
  const tab = buildShearTab(conn, ctx);
  if (!tab.plates) return tab;
  const N = B.m[conn.end], O = conn.end === 'start' ? B.m.end : B.m.start, dir = norm(sub(O, N)), S = supportFace(conn, B, C, dir), bp = B.profile, cp = C.profile;
  const cos = dot(dir, S.n);
  if (cos < 0.866 || dot(norm([dir[0], dir[1], 0]), S.n) < 0.9999 || Math.abs(B.frame.u[2]) > 1e-3 || B.frame.v[2] < 0) return { problems: [t('conn.err.mo-square')] };
  const U = B.frame.u, V = B.frame.v, at = (s, u, v) => add(N, add(mul(dir, s), add(mul(U, u), mul(V, v + B.voff))));
    // a beveled edge stands off the column by its root opening
  const G = grooveOf(p, 'fp', p.fpT), { cjp, pjp, bevel, root, depth, throat } = G;
  // a partial penetration: cut S deep (less than the plate), the rest of the edge left square as its land; E as the engineer gives it
  const tips = cp.bf / 2 - S.off, clear = cp.d - 2 * cp.tf, W = S.onWeb ? Math.round((clear - 2 * root) * 100) / 100 : p.fpW, clip = S.onWeb ? Math.min(p.fpClip || Math.ceil((cp.r || 0) + 5), tips - 1) : 0;
  // At a sloped beam the plates turn with it: each is cut square and its nearest corner touches the column. The two stay one piece, so the
  // bolts are as far from the start of one as of the other; fpFirst is kept at the flange whose bolts come nearer to its end.
  const lean = dot(V, S.n), starts = (sg) => (S.off + root + p.fpT / 2 * Math.abs(lean) - (sg * (bp.d + p.fpT) / 2 + B.voff) * lean) / cos;
  const stop = tab.setbacks[0].by, rows = Math.max(1, Math.round(p.fpRows)), plumbEnd = Math.abs(lean) > 1e-6 && B.m.cuts?.some((c) => c.kind === 'plumb' && c.end === conn.end), first = (plumbEnd ? stop + (Math.abs(lean) * bp.d / 2 + Math.abs(dot(U, S.n)) * bp.bf / 2 - bp.d / 2 * lean) / cos - starts(1) + (lean < 0 ? p.fpT * -lean / cos : 0) : stop - Math.min(starts(1), starts(-1))) + p.fpFirst, L = root + first + (rows - 1) * p.fpPitch + p.fpEdge;   // first from the plate's start, L from the column's face
  const problems = [...tab.problems], plates = [...tab.plates], holes = [...tab.holes], bolts = [...tab.bolts], welds = tab.welds.map((w) => ({ ...w, moment: true }));   // moment: marks.js countedBefore
  if (S.onWeb && L < tips + 1) return { problems: [t('conn.err.mo-short')] };
  // a column that stands beside its line: its web's middle is `uc` across from the beam's, and the plate takes in both
  const w = Math.min(p.fpW, W) / 2, uc = S.onWeb ? S.mid * dot(S.across, U) : 0, uLo = Math.min(uc - W / 2, -w), uHi = Math.max(uc + W / 2, w);
  const um = uc ? (uLo + uHi) / 2 : 0, PW = uc ? Math.round((uHi - uLo) * 100) / 100 : W;
  const grip = p.fpT + bp.tf, length = p.fpL || ceil5(grip + p.allowance), d2 = bp.d / 2;
  for (const sg of [1, -1]) {
    const key = conn.id + (sg > 0 ? '.top' : '.bottom'), v = sg * (d2 + p.fpT / 2), s0 = starts(sg), c0 = at(s0, um, v), c1 = at(s0 + L - root, um, v), f0 = frame(c0, c1, 0);
    const plate = { key, role: t(sg > 0 ? 'conn.role.mo-top' : 'conn.role.mo-bottom'), profileName: plateName(p.fpT, PW), material: p.plateGrade || 'A36', start: c0, end: c1, rotation: Math.atan2(-dot(V, f0.u), dot(V, f0.v)) * 180 / Math.PI, position: 'middle', attachTo: conn.column };
    if (S.onWeb) {
      const turn = Math.sign(dot(frame(c0, c1, plate.rotation).u, U)) || 1, a = turn * (uc - um), b = turn * -um;   // the column's middle and the beam's, across the plate
      const h = W / 2, cx = Math.max(clip - (p.pad || 0), 0.1), pts = [[0, a - h + clip], [cx, a - h], [tips, a - h], [L, b - w], [L, b + w], [tips, a + h], [cx, a + h], [0, a + h - clip]];   // on a doubler the fillet is that much behind it
      plate.outline = { pts: pts.map(([x, y], i) => [i > 1 && i < 6 ? x - root : x, y, 0]) };
    }
    if (bevel && (cjp || depth)) plate.preps = (S.onWeb ? [1, 5, 7] : [3]).map((edge, i) => ({ id: 'g' + (i + 1), edge, type: G.dbl ? 'double-bevel' : 'bevel', angle: bevel, land: G.land, gap: root, side: sg > 0 ? 'near' : 'far' }));   // the outer faces are cut, so the two plates are one piece
    plates.push(plate);
    for (let i = 0; i < rows; i++) for (const e of [1, -1]) {
      const s = s0 + first + i * p.fpPitch, u = e * p.fpGauge / 2;
      holes.push({ target: key, world: at(s, u, v), face: 'plate', d: p.fpHole }, { target: conn.beam, world: at(s, u, sg * (d2 - bp.tf / 2)), face: sg > 0 ? 'top' : 'bottom', d: p.fpHole });
      bolts.push({ conn: conn.id, d: p.fpD, length, grip, grade: p.fpGrade, head: at(s, u, sg * (d2 + p.fpT)), axis: mul(V, -sg), kind: 'BOLT' });
    }
    if (pjp) welds.push({ conn: conn.id, kind: 'pjp', size: throat, between: [conn.column, key], length: S.onWeb ? W - 2 * clip + 2 * (tips - root - clip) : W, ...whereAt(S.onWeb ? 'conn.weld.mo-web-cjp' : 'conn.weld.mo-cjp'), open: mul(V, sg), groove: { ...G.groove } });
    else if (cjp) welds.push({ conn: conn.id, kind: 'cjp', size: 0, between: [conn.column, key], length: S.onWeb ? W - 2 * clip + 2 * (tips - root - clip) : W, ...whereAt(S.onWeb ? 'conn.weld.mo-web-cjp' : 'conn.weld.mo-cjp'), open: mul(V, sg), ...(G.groove ? { groove: { ...G.groove } } : {}) });
    else welds.push({ conn: conn.id, kind: 'fillet', size: p.fpWeld, between: [conn.column, key], length: S.onWeb ? 2 * (W - 2 * clip) + 4 * (tips - clip) : 2 * W, ...whereAt(S.onWeb ? 'conn.weld.mo-web' : 'conn.weld.mo'), both: true, moment: true });
  }
  const d0 = p.fpHole, low = (e, code) => { if (e < enMin(1.2, d0)) problems.push(t(code, { e: num(e), min: num(1.2 * d0) })); };
  low(p.fpEdge, 'conn.warn.mo-end'); low(p.fpFirst, 'conn.warn.mo-beam-end'); low((p.fpW - p.fpGauge) / 2, 'conn.warn.mo-side'); low((bp.bf - p.fpGauge) / 2, 'conn.warn.mo-flange');
  if (rows > 1 && p.fpPitch < enMin(2.2, d0)) problems.push(t('conn.warn.pitch', { pitch: num(p.fpPitch), min: num(2.2 * d0) }));
  if (p.fpGauge / 2 - 0.85 * p.fpD < bp.tw / 2 + (bp.r || 0)) problems.push(t('conn.warn.mo-gauge', { g: num(p.fpGauge) }));
  if (!S.onWeb && p.fpW > cp.bf + 1e-6) problems.push(t('conn.warn.plate-wide'));
  if (S.onWeb && p.fpW > W) problems.push(t('conn.warn.web-plate-wide', { w: num(p.fpW), clear: num(W) }));
  grooveProblems(p, 'fp', G, p.fpT, problems);
  // the plate on the web stands between the two flange plates
  const tabHigh = Math.max((Math.max(1, Math.round(p.rows)) - 1) * p.pitch / 2 + p.edge + Math.abs(p.ev + (p.lift || 0)), p.out > 0 && S.onWeb ? p.baseH / 2 : 0);
  if (p.fpT * Math.abs(lean) / cos > 5) problems.push(t('conn.warn.mo-wedge', { gap: num(p.fpT * Math.abs(lean) / cos) }));
  if (tabHigh > (d2 - 1) / cos) problems.push(t('conn.warn.mo-tab'));
  return { ...tab, plates, holes, bolts, welds, problems: [...new Set(problems)] };
}

/**
 * Clip angles: one or two angles along the beam web, one leg on the web and the other on the column face. Both angles of a pair are
 * the same piece: the second is the first turned half round about the beam's axis.
 */
export function buildClipAngles(conn, ctx) {
  const B = ctx.parts.get(conn.beam), C = ctx.parts.get(conn.column), p = conn.params;
  if (!B || !C) return { problems: [t('conn.err.part-missing')] };
  if (B.profile.kind !== 'I') return { problems: [t('conn.err.ca-beam-i')] };
  // colJoin: the legs on the support bolted (0), welded on site (1) or welded in the shop, the bolts in the beam's web then on site (2). A tube's wall takes a weld only
  const q = { colJoin: 0, webCols: 1, webPitchX: 75, ...allParams(conn) }, tube = C.profile.kind === 'RHS' && C.m.type !== 'beam', weldOn = q.colJoin === 1 || q.colJoin === 2, shopCol = q.colJoin === 2;
  if (C.profile.kind === 'CHS' && C.m.type !== 'beam') return { problems: [t('sj.err.ca-round')] };
  if (C.profile.kind !== 'I' && !tube) return { problems: [t('conn.err.ca-column-i')] };
  if (tube && p.seat === 1) return { problems: [t('sj.err.seat-tube')] };
  if (tube && !weldOn) return { problems: [t('sj.err.ca-tube-bolts')] };
  if (p.seat === 1) return buildSeat(conn, p, B, C);
  let a = null;
  try { a = getProfile(p.angle); } catch { a = null; }
  if (!a || a.kind !== 'L') return { problems: [t('conn.err.ca-angle', { name: String(p.angle) })] };
  const N = B.m[conn.end], O = conn.end === 'start' ? B.m.end : B.m.start;
  const dir = norm(sub(O, N)), S = supportFace(conn, B, C, dir);
  if (S.error) return { problems: [t(S.error)] };
  const bp = B.profile, cp = tube ? { ...C.profile, bf: S.flat, d: C.profile.depth, tf: C.profile.t, tw: C.profile.t, r: 0 } : C.profile, V = B.frame.v, { onWeb, girder: gd } = S, cols = q.webCols > 1 ? 2 : 1, webAt = Array.from({ length: cols }, (_, k) => p.gWeb + k * q.webPitchX);
  // a level beam, or one that slopes: square to the support in plan and upright either way. The angles stand plumb on the support, so on a
  // slope the bolt rows are plumb too, the same heights at the support and in the web
  const n = S.n, cosA = dot(dir, n), level = Math.abs(N[2] - O[2]) <= TOL, rise = level ? 0 : dir[2] / cosA;
  if (dot(norm([dir[0], dir[1], 0]), n) < 0.9999 || Math.abs(B.frame.u[2]) > 1e-6 || V[2] < 0.5) return { problems: [t('conn.err.ca-square')] };
  if (!level && gd && (gd.hitTop || gd.hitBottom)) return { problems: [t('conn.err.gd-cope-level')] };
  const face = S.off, faceName = onWeb ? 'web' : dot(dir, C.frame.v) > 0 ? 'top' : 'bottom', tCol = onWeb ? cp.tw : cp.tf;
  const cope = gd && (gd.hitTop || gd.hitBottom) ? copesAt(conn, B, S, dir, face + p.gap, p.gap) : null, wLo = cope ? cope.lo : -bp.d / 2 + bp.tf + (bp.r || 0), wHi = cope ? cope.hi : -wLo, ev = p.ev + (cope ? (wLo + wHi) / 2 : 0);   // coped: centered on the web that is left
  // h out from the support's middle along its normal, u across, z above the beam's center line where the web's bolts are (level: as it was)
  const zc = N[2] + B.voff * V[2] + (face + p.gWeb - B.voff * dot(V, n)) * rise;
  const at = (h, u, z) => { const q = add(N, add(mul(n, h), mul(B.frame.u, u))); return [q[0], q[1], zc + z]; };
  // the leg along the section's v is the long one: on the beam web, or on the column when legs is 1
  const long = a.h ?? a.b, onBeam = p.legs ? a.b : long, onCol = p.legs ? long : a.b, w2 = bp.tw / 2, sides = p.sides === 1 ? [1] : [1, -1];
  const rows = Math.max(1, Math.round(p.rows)), L = (rows - 1) * p.pitch + 2 * p.edge, vs = Array.from({ length: rows }, (_, i) => ev + ((rows - 1) / 2 - i) * p.pitch);
  const short = () => t('conn.warn.ca-weld-short', { l: num(L), w: num(p.weld), min: num(4 * p.weld) });   // the shortest fillet, AISC 360-16 J2.2b(c), as in frame/frame-weld.js
  if (weldOn && !(L > 0)) return { problems: [short()] };   // one row and no edge distance: no angle
  const plates = [], holes = [], bolts = [], welds = [], problems = [];
  const slotUp = p.slotUp === 1, sl = slotCheck(weldOn ? 0 : p.slotCol, p.hole, p.boltD, slotUp ? p.edge : onCol - p.gCol, slotUp ? onCol - p.gCol : p.edge, num);
  if (sl.run && slotUp && rows > 1 && p.pitch <= p.slotCol) problems.push(t('conn.warn.slot-meet', { l: num(p.slotCol), pitch: num(p.pitch) }));
  for (const w of sl.warn) problems.push(t(...w));
  // cut-back: every corner of the beam's end clear of the face by the gap (a plumb cut end: all of it as far out as the farthest corner)
  const plumbEnd = !level && !!B.m.cuts?.some((c) => c.kind === 'plumb' && c.end === conn.end), by = level ? [face + p.gap] : [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => (face + p.gap - dot(add(mul(B.frame.u, i * bp.width / 2), mul(V, j * bp.depth / 2 + B.voff)), n)) / cosA);
  const setback = plumbEnd ? Math.min(...by) : Math.max(...by);
  sides.forEach((sg, i) => {
    const key = conn.id + '.angle' + (i + 1), out = mul(B.frame.u, sg), [u, v] = p.legs ? [n, out] : [out, n], x = cross(u, v);   // the section's own axes, heel at their lower ends
    const c = at(face + onBeam / 2, sg * (w2 + onCol / 2), ev), start = sub(c, mul(x, L / 2)), end = add(c, mul(x, L / 2)), f0 = frame(start, end, 0);
    plates.push({ key, type: 'angle', ifc: 'IfcMember', role: t('conn.role.clipangle'), profileName: a.name, material: p.plateGrade || 'A36', start, end, rotation: Math.atan2(dot(u, f0.v), dot(u, f0.u)) * 180 / Math.PI, position: 'middle', attachTo: shopCol ? conn.column : conn.beam });
    for (const z of vs) {
      if (!p.webWeld) for (const g of webAt) holes.push({ target: key, world: at(face + g, sg * (w2 + a.t / 2), z), face: p.legs ? 'bottom' : 'web', d: p.hole });
      if (weldOn) continue;
      const s0 = sg * (w2 + p.gCol);
      holes.push({ target: key, world: at(face + a.t / 2, s0, z), face: p.legs ? 'web' : 'bottom', d: p.hole, ...(sl.run ? { slot: { run: sl.run, dir: slotUp ? [0, 0, 1] : B.frame.u } } : {}) }, { target: conn.column, world: at(face, s0, z), face: faceName, d: p.hole });
      const grip = a.t + tCol;
      bolts.push({ conn: conn.id, d: p.boltD, length: p.boltL || ceil5(grip + p.allowance), grip, grade: p.grade, head: at(face + a.t, s0, z), axis: mul(n, -1), kind: 'BOLT' });
    }
    if (p.webWeld) welds.push({ conn: conn.id, kind: 'fillet', size: p.weld, between: [conn.beam, key], length: L + 2 * webLap(level, setback, plumbEnd, dir, cosA, zc - N[2] + ev, face, onBeam, p.gap), ...whereAt('conn.weld.clipangle') });
    // edge, face: the thickness of the leg whose edge it runs along and of what is under it, for the size limits (constructability.js)
    if (weldOn) welds.push({ conn: conn.id, kind: 'fillet', size: p.weld, between: [conn.column, key], length: L + 2 * p.weld, ...whereAt('sj.weld.ca-toe'), tip: at(face, sg * (w2 + onCol), ev + L / 2), edge: a.t, face: tCol, ...(shopCol ? {} : { field: true }) });   // along the leg's toe, returned a little at the top
  });
  if (!p.webWeld) for (const z of vs) for (const g of webAt) {
    const grip = bp.tw + a.t * sides.length;
    holes.push({ target: conn.beam, world: at(face + g, 0, z), face: 'web', d: p.hole });
    bolts.push({ conn: conn.id, d: p.boltD, length: p.boltL || ceil5(grip + p.allowance), grip, grade: p.grade, head: at(face + g, w2 + a.t, z), axis: mul(B.frame.u, -1), kind: 'BOLT', ...(shopCol ? {} : { shop: true }) });   // shop: put in before the beam leaves
  }
  // checks (warnings; EN 1993-1-8 Table 3.3 minimums as for the other connections). Sizes of the fillets: constructability.js
  const d0 = p.hole, bolted = !p.webWeld || !weldOn, low = (e, code) => { if (e < enMin(1.2, d0)) problems.push(t(code, { e: num(e), min: num(1.2 * d0) })); };
  if (bolted) low(p.edge, 'conn.warn.e1');
  if (!weldOn) low(onCol - p.gCol, 'conn.warn.ca-col-edge');
  if (q.webCols > 2) problems.push(t('sj.warn.cols'));
  if (cols > 1 && !p.webWeld && q.webPitchX < enMin(2.4, d0)) problems.push(t('conn.warn.pitch', { pitch: num(q.webPitchX), min: num(2.4 * d0) }));
  if (!p.webWeld && webAt[cols - 1] + d0 / 2 >= onBeam) problems.push(t('sj.warn.ca-leg', { b: num(onBeam), need: num(Math.ceil(webAt[cols - 1] + edgeMin(p.boltD, d0))) }));
  if (shopCol && p.webWeld) problems.push(t('sj.warn.ca-no-bolts'));
  if (shopCol && sides.length > 1) problems.push(t('sj.warn.ca-knife'));
  if (!p.webWeld) { low(onBeam - webAt[cols - 1], 'conn.warn.ca-web-edge'); low(p.gWeb - p.gap, 'conn.warn.st-beam-edge'); }
  if (bolted && rows > 1 && p.pitch < enMin(2.2, d0)) problems.push(t('conn.warn.pitch', { pitch: num(p.pitch), min: num(2.2 * d0) }));
  // on a slope the web's flat part is taller measured plumb, and the angle's far corners ride up and down it
  const cosS = V[2], ride = Math.abs(rise) * Math.max(onBeam - p.gWeb, p.gWeb);
  const clear = (wHi - wLo) / cosS, half = w2 + p.gCol;
  if (gd && (ev + L / 2 > gd.hi + 1e-6 || ev - L / 2 < gd.lo - 1e-6)) problems.push(t('conn.warn.gd-tab-fit', { l: num(L), clear: num(gd.hi - gd.lo) }));
  if (ev + L / 2 + ride > wHi / cosS + 1e-6 || ev - L / 2 - ride < wLo / cosS - 1e-6) problems.push(t('conn.warn.ca-deep', { l: num(L), clear: num(clear) }));
  // a nut or head 1.7 d across flats, and the angle's fillet about as big as its thickness
  for (const [g, on] of [[p.gCol - (slotUp ? 0 : sl.run / 2), !weldOn], [p.gWeb, !p.webWeld]]) if (on && g - 0.85 * p.boltD < 2 * a.t) problems.push(t('conn.warn.ca-heel', { g: num(g), min: num(2 * a.t + 0.85 * p.boltD) }));
  if (gd) { /* the girder's web is as wide as it is long: room to the sides is its own business */ } else if (onWeb) {
    const room = cp.d - 2 * cp.tf - 2 * (cp.r || 0), need = 2 * (w2 + onCol);
    if (need > room + 1e-6) problems.push(t('conn.warn.ca-wide', { w: num(need), clear: num(room) }));
    else if (weldOn && 2 * (w2 + onCol + p.weld) > room + 1e-6) problems.push(t('conn.warn.ca-weld-wide', { w: num(2 * (w2 + onCol + p.weld)), clear: num(room) }));
    if (bp.bf > cp.d - 2 * cp.tf + 1e-6) problems.push(t('conn.warn.web-beam-wide', { bf: num(bp.bf), clear: num(cp.d - 2 * cp.tf) }));
    offWeb(cp, S.mid, need + (weldOn ? 2 * p.weld : 0), bp.bf, problems);
  } else if (weldOn) {   // the toe's weld lands on the flat of the wall, or on the flange
    const e = w2 + onCol + Math.abs(S.mid) + p.weld - cp.bf / 2;
    if (tube && e - p.weld > 1e-6) return { problems: [t('sj.err.ca-flat', { w: num(2 * (w2 + onCol)), flat: num(S.flat) })] };
    if (e > 1e-6) problems.push(t(tube ? 'sj.warn.ca-flat' : 'sj.warn.ca-flange', { w: num(2 * (w2 + onCol + p.weld)), flat: num(cp.bf) }));
  } else {
    if (half - d0 / 2 < cp.tw / 2 + (cp.r || 0)) problems.push(t('conn.warn.holes-web'));
    if (cp.bf / 2 - half < enMin(1.2, d0)) problems.push(t('conn.warn.ca-flange-edge', { e: num(cp.bf / 2 - half), min: num(1.2 * d0) }));
  }
  if (weldOn) {
    const mid = zc + ev, m = C.m;   // the angles' middle; at a girder gd-tab-fit has said it
    if (!gd && (mid + L / 2 > Math.max(m.start[2], m.end[2]) + TOL || mid - L / 2 < Math.min(m.start[2], m.end[2]) - TOL)) problems.push(t('conn.warn.ca-weld-off'));
    if (L < 4 * p.weld - 1e-6) problems.push(short());
  }
  // cut square to its slope, the end leans away from the plumb bolt row: the nearest hole says how much is left
  if (!level && !plumbEnd && !p.webWeld && Math.min(...vs.map((z) => dot(sub(at(face + p.gWeb, 0, z), N), dir))) - setback < edgeMin(p.boltD, d0)) problems.push(t('conn.warn.ca-slope-edge'));
  return { setbacks: [{ member: conn.beam, end: conn.end, by: setback }], ...(cope ? { cuts: cope.cuts.map((c) => ({ ...c, member: conn.beam })) } : {}), plates, holes, bolts, welds, problems: [...new Set(problems)], info: { ...(tube ? { tube: 'face' } : {}), face: onWeb ? 'web' : 'flange', skew: 0, ...(level ? {} : { slope: Math.atan2(dir[2], Math.hypot(dir[0], dir[1])) * 180 / Math.PI }), ...(gd ? { girder: cope ? 'coped' : 'clear' } : {}) } };
}

/** A seated beam: a seat angle under the bottom flange and a top angle on the top flange, each bolted to the column and the beam. */
function buildSeat(conn, p, B, C) {
  const ang = (name) => { try { const a = getProfile(name); return a.kind === 'L' ? a : null; } catch { return null; } };
  const sa = ang(p.seatAngle), ta = ang(p.topAngle);
  if (!sa || !ta) return { problems: [t('conn.err.ca-angle', { name: String(!sa ? p.seatAngle : p.topAngle) })] };
  const N = B.m[conn.end], O = conn.end === 'start' ? B.m.end : B.m.start;
  const dir = norm(sub(O, N)), S = supportFace(conn, B, C, dir);
  if (S.error) return { problems: [t(S.error)] };
  const bp = B.profile, cp = C.profile, V = B.frame.v, U = B.frame.u, { onWeb } = S;
  if (Math.abs(N[2] - O[2]) > TOL || dot(dir, S.n) < 0.9999 || Math.abs(V[2] - 1) > 1e-6) return { problems: [t('conn.err.ca-square')] };
  // at a girder's web both angles stand between its flanges, and the beam's own flanges must be whole to be bolted to them
  if (S.girder) {
    const g = S.girder, need = bp.d / 2 + (sa.h ?? sa.b), up = bp.d / 2 + (ta.h ?? ta.b);
    if (g.hitTop || g.hitBottom) return { problems: [t('sj.err.seat-cope')] };
    if (-need < g.lo - 1e-6) return { problems: [t('sj.err.seat-low', { e: num(g.lo + need) })] };
    if (up > g.hi + 1e-6) return { problems: [t('sj.err.seat-high', { e: num(up - g.hi) })] };
  }
  const face = S.off, faceName = onWeb ? 'web' : dot(dir, C.frame.v) > 0 ? 'top' : 'bottom', tCol = onWeb ? cp.tw : cp.tf;
  const at = (s, u, v) => add(N, add(mul(dir, s), add(mul(U, u), mul(V, v + B.voff))));
  const d2 = bp.d / 2, d0 = p.hole, g = p.seatG, rows = p.seatRows === 2 ? 2 : 1;
  const gB = Math.floor(Math.min(p.seatGauge, bp.bf - 3 * d0) / 5) * 5;   // across the beam's flange: as at the column, or less on a narrow flange
  const plates = [], holes = [], bolts = [], welds = [], problems = [];
  const bolt = (head, axis, grip, extra = {}) => bolts.push({ conn: conn.id, d: p.boltD, length: p.boltL || ceil5(grip + p.allowance), grip, grade: p.grade, head, axis, kind: 'BOLT', ...extra });
  // sg -1 the seat, under the bottom flange, its long leg down the column; sg 1 the top angle, on the top flange, its leg up the column
  for (const [sg, a, len, name] of [[-1, sa, p.seatLen, 'seat'], [1, ta, p.topLen, 'top']]) {
    const key = conn.id + '.' + name, long = a.h ?? a.b, short = a.b, v = mul(V, sg), u = dir, x = cross(u, v);   // section axes: its u leg along the beam, v leg on the column
    const c = at(face + short / 2, 0, sg * (d2 + long / 2)), start = sub(c, mul(x, len / 2)), end = add(c, mul(x, len / 2)), f0 = frame(start, end, 0);
    plates.push({ key, type: 'angle', ifc: 'IfcMember', role: t(sg < 0 ? 'conn.role.seat' : 'conn.role.top-angle'), profileName: a.name, material: p.plateGrade || 'A36', start, end, rotation: Math.atan2(dot(u, f0.v), dot(u, f0.u)) * 180 / Math.PI, position: 'middle', attachTo: conn.column });
    const across = sg < 0 ? p.seatGauge : gB, n = sg < 0 ? rows : 1;
    for (let r = 0; r < n; r++) for (const e of [-1, 1]) {   // in the column: its leg, the column's flange or web
      const z = sg * (d2 + g + r * p.pitch), w = e * across / 2;
      holes.push({ target: key, world: at(face + a.t / 2, w, z), face: 'web', d: d0 }, { target: conn.column, world: at(face, w, z), face: faceName, d: d0 });
      bolt(at(face + a.t, w, z), mul(dir, -1), a.t + tCol);
    }
    const sl = slotCheck(p.slotSeat, d0, p.boltD, short - g, (len - gB) / 2, num);
    for (const w of sl.warn) problems.push(t(...w));
    for (const e of [-1, 1]) {   // in the beam's flange
      const s0 = face + g, w = e * gB / 2;
      holes.push({ target: key, world: at(s0, w, sg * (d2 + a.t / 2)), face: 'bottom', d: d0, ...(sl.run ? { slot: { run: sl.run, dir } } : {}) }, { target: conn.beam, world: at(s0, w, sg * (d2 - bp.tf / 2)), face: sg < 0 ? 'bottom' : 'top', d: d0 });
      bolt(at(s0, w, sg * (d2 + a.t)), mul(V, -sg), a.t + bp.tf, { shop: false });
    }
    const low = (e, what) => { if (e < enMin(1.2, d0)) problems.push(t('conn.warn.seat-edge', { what, e: num(e), min: num(1.2 * d0) })); };
    const word = t(sg < 0 ? 'conn.role.seat' : 'conn.role.top-angle').toLowerCase();
    low(long - g - (n - 1) * p.pitch, word); low(short - g, word); low((len - Math.max(across, gB)) / 2, word);
    if (g - sl.run / 2 - 0.85 * p.boltD < 2 * a.t) problems.push(t('conn.warn.ca-heel', { g: num(g - sl.run / 2), min: num(2 * a.t + 0.85 * p.boltD) }));
    if (sg < 0 && p.seatStiff === 1) {
      // a stiffened seat: a plate in the beam web's plane, fitted between the seat's legs, its corner at the heel clipped, a short flat at the
      // toe and at the foot; welded to both legs on both sides, in the shop. It ships with the column, as the seat does
      const tS = p.seatStT, W = Math.floor(short - a.t + 1e-6), H = Math.floor(long - a.t + 1e-6),   // whole mm, a hair short of the legs' ends
        c = Math.max(10, ceil5(a.t)), f = 10, vm = -(d2 + a.t + H / 2);
      if (!(tS > 0) || W < c + f + 5 || H < c + f + 5) problems.push(t('conn.warn.seat-stiff-small'));
      else {
        const ws = at(face + a.t, 0, vm), we = at(face + a.t + W, 0, vm), wf = frame(ws, we, 0), sk = conn.id + '.sst';
        plates.push({ key: sk, role: t('conn.role.seat-stiff'), profileName: plateName(tS, H), material: p.plateGrade || 'A36', start: ws, end: we,
          rotation: Math.atan2(dot(V, wf.v), dot(V, wf.u)) * 180 / Math.PI, position: 'middle', attachTo: conn.column,
          outline: { pts: [[0, H / 2 - c, 0], [c, H / 2, 0], [W, H / 2, 0], [W, H / 2 - f, 0], [f, -H / 2, 0], [0, -H / 2, 0]] } });
        welds.push({ conn: conn.id, kind: 'fillet', size: p.seatStWeld, between: [key, sk], length: 2 * (W - c) + 2 * (H - c), ...whereAt('conn.weld.seat-stiff'), both: true, told: true });
        if (p.seatStWeld > tS + 1e-6) problems.push(t('conn.warn.cst-weld', { weld: num(p.seatStWeld), t: num(tS) }));
        // the nuts on the seat's legs, either side of the plate, need room past it and its welds
        if (Math.min(across, gB) / 2 - 1.1 * p.boltD < tS / 2 + p.seatStWeld - 1e-6) problems.push(t('conn.warn.seat-stiff-bolts', { g: num(Math.min(across, gB)), t: num(tS) }));
      }
    }
  }
  if (p.seatG - p.gap < enMin(1.2, d0)) problems.push(t('conn.warn.st-beam-edge', { e: num(p.seatG - p.gap) }));
  if (gB < spaceMin(2.4, p.boltD, d0) || (bp.bf - gB) / 2 < edgeMin(p.boltD, d0)) problems.push(t('conn.warn.seat-flange', { g: num(gB), bf: num(bp.bf) }));
  if (onWeb) { const room = cp.d - 2 * cp.tf - 2 * (cp.r || 0); if (Math.max(p.seatLen, p.topLen) > room + 1e-6) problems.push(t('conn.warn.ca-wide', { w: num(Math.max(p.seatLen, p.topLen)), clear: num(room) })); offWeb(cp, S.mid, Math.max(p.seatLen, p.topLen), bp.bf, problems); }
  else if ((cp.bf - p.seatGauge) / 2 < edgeMin(p.boltD, d0) || p.seatGauge / 2 - d0 / 2 < cp.tw / 2 + (cp.r || 0)) problems.push(t('conn.warn.seat-col', { g: num(p.seatGauge), bf: num(cp.bf) }));
  return { setbacks: [{ member: conn.beam, end: conn.end, by: face + p.gap }], plates, holes, bolts, welds, problems: [...new Set(problems)], info: { face: onWeb ? 'web' : 'flange', skew: 0, seat: true, stiffened: p.seatStiff === 1 } };
}

/** A web's face from the section's middle, on its +u side (sg 1) or its −u side: a channel's web is at its back, on −u. */
const webFaceAt = (q, sg) => (q.kind === 'C' ? (sg > 0 ? q.tw - q.bf / 2 : q.bf / 2) : q.tw / 2);

/**
 * Column base plate with four anchor rods, and (0.4 D20) a grout gap, stiffeners, a shear lug and plate washers.
 * more (conn-base.js): { rods: [[x, y]] from the middle of the column's foot, x along its depth; outline of a round plate; across: the lug
 * stands across the depth }. Its stiffeners and what it says of the rods' places are then the caller's.
 */
export function buildBasePlate(conn, ctx, more = null) {
  const C = ctx.parts.get(conn.column);
  const p = conn.params;
  if (!C) return { problems: [t('conn.err.column-missing')] };
  if (!isVertical(C.m)) return { problems: [t('conn.err.bp-vertical')] };
  const bottomEnd = C.m.start[2] <= C.m.end[2] ? 'start' : 'end';
  const fc = C.frame;
  const cv = norm([fc.v[0], fc.v[1], 0]), cu = norm([fc.u[0], fc.u[1], 0]);
  const Bn = add(C.m[bottomEnd], mul(cv, C.voff));   // the middle of the section's foot (a column can stand beside its line)
  const zc = Bn[2] + p.tp / 2;
  const s = add(add(Bn, mul(cv, -p.length / 2)), [0, 0, p.tp / 2]), e = add(add(Bn, mul(cv, p.length / 2)), [0, 0, p.tp / 2]);
  // plate x runs along the column depth; its u must be the column's u (or −u): rotation 0 gives u = Z × x
  const plate = { key: conn.id + '.plate', role: t('conn.role.baseplate'), profileName: plName(p.tp, p.width), material: p.plateGrade || 'A36',
    start: [s[0], s[1], zc], end: [e[0], e[1], zc], rotation: 0, position: 'middle', attachTo: conn.column, ...(more?.outline ? { outline: more.outline } : {}) };
  const holes = [], bolts = [];
  const grout = p.grout || 0;
  const rodLen = p.embed + grout + p.tp + p.projection;
  const rods = more ? more.rods : [-1, 1].flatMap((a) => [-1, 1].map((b) => [a * p.sx / 2, b * p.sy / 2])), cy = more ? [-cv[1], cv[0], 0] : cu;   // typed places: y to the left of x seen from above, whichever way the column was drawn
  for (const [x, y] of rods) {
    const pt = add(add(Bn, mul(cv, x)), mul(cy, y));
    holes.push({ target: plate.key, world: [pt[0], pt[1], zc], face: 'plate', d: p.hole });
    bolts.push({ conn: conn.id, d: p.rodD, length: rodLen, grip: p.tp, grade: p.grade, head: [pt[0], pt[1], Bn[2] + p.tp + p.projection], axis: [0, 0, -1], kind: 'ANCHORBOLT', proj: p.projection });   // proj: the rod's top above the plate (view3d.js: its washer and nut)
  }
  const problems = p.hole < p.rodD - 0.05 ? [t('base.warn.rod-hole', { h: num(p.hole), d: num(p.rodD) })] : [];
  const cp = C.profile, d0 = p.hole;
  const grooved = p.fJoint === 1 || p.fJoint === 2;
  if (grooved && cp.kind !== 'I') problems.push(t('conn.warn.f-joint-i'));
  const plates = [plate], welds = grooved && cp.kind === 'I' ? flangeGrooves(conn, p, conn.column, plate.key, cp, (sg) => mul(cv, sg), problems, 'conn.weld.bp-flange')
    : [{ conn: conn.id, kind: 'fillet', size: p.weld, between: [conn.column, plate.key], length: cp.perimeter, ...whereAt('conn.weld.column-base'), allRound: true }];
  const top = Bn[2] + p.tp;
  // stiffeners: vertical plates on the base plate, from the column face out to the plate edge
  if (more) { /* the caller's */ } else if (p.stiffeners && cp.kind === 'L') problems.push(t('conn.warn.stiff-angle'));   // no web to stand in line with
  else if (p.stiffeners && ['T', 'LC', 'Z'].includes(cp.kind)) problems.push(t('conn.warn.stiff-kind', { profile: cp.name }));
  else if (p.stiffeners === 2 || p.stiffeners === 4) {
    const hd = cp.depth / 2, hw = (sg) => (cp.kind === 'I' || cp.kind === 'C' ? webFaceAt(cp, sg) : cp.width / 2);
    const web = cp.kind === 'C' ? mul(cu, (cp.tw - cp.bf) / 2) : [0, 0, 0];   // the web's middle, from the section's
    const runs = [[cv, hd, p.length / 2, web], [mul(cv, -1), hd, p.length / 2, web]];
    if (p.stiffeners === 4) runs.push([cu, hw(1), p.width / 2, [0, 0, 0]], [mul(cu, -1), hw(-1), p.width / 2, [0, 0, 0]]);
    runs.forEach(([dir, from, to, by], i) => {
      if (to - from < 20) { problems.push(t('conn.warn.stiff-room')); return; }
      const a = add(add(Bn, by), mul(dir, from)), b = add(add(Bn, by), mul(dir, to)), z = top + p.stiffH / 2;
      const st = { key: conn.id + '.st' + (i + 1), role: t('conn.role.stiffener'), profileName: plName(p.stiffT, p.stiffH), material: p.plateGrade || 'A36',
        start: [a[0], a[1], z], end: [b[0], b[1], z], rotation: 90, position: 'middle', attachTo: conn.column };
      plates.push(st);
      welds.push({ conn: conn.id, kind: 'fillet', size: p.weld, between: [conn.column, st.key], length: 2 * (p.stiffH + (to - from)), ...whereAt('conn.weld.stiffener'), both: true });
    });
  } else if (p.stiffeners) problems.push(t('conn.warn.stiff-count'));
  // shear lug: a vertical plate under the base plate, in line with the column depth
  if (p.lugD > 0) {
    const way = more?.across ? cu : cv, a = add(Bn, mul(way, -p.lugW / 2)), b = add(Bn, mul(way, p.lugW / 2)), z = Bn[2] - p.lugD / 2;
    const lug = { key: conn.id + '.lug', role: t('conn.role.lug'), profileName: plName(p.lugT, p.lugD), material: p.plateGrade || 'A36',
      start: [a[0], a[1], z], end: [b[0], b[1], z], rotation: 90, position: 'middle', attachTo: conn.column };
    plates.push(lug);
    welds.push({ conn: conn.id, kind: 'fillet', size: p.weld, between: [more ? plate.key : conn.column, lug.key], length: 2 * (p.lugW + p.lugT), ...whereAt('conn.weld.lug'), allRound: true });
    if (p.lugD <= grout + 1e-6) problems.push(t('conn.warn.lug-grout', { d: num(p.lugD), g: num(grout) }));
    if (p.lugW > (more?.across ? p.width : p.length) || p.lugT > (more?.across ? p.length : p.width)) problems.push(t('conn.warn.lug-big'));
    // a rod, and the leveling nut on it, beside the lug and its weld
    const need = Math.max(p.rodD / 2, p.hole / 2, p.level === 1 ? p.rodD : 0) + p.weld, half = more?.across ? [p.lugT / 2, p.lugW / 2] : [p.lugW / 2, p.lugT / 2];
    for (const [x, y] of rods) {
      const g = Math.hypot(Math.max(0, Math.abs(x) - half[0]), Math.max(0, Math.abs(y) - half[1]));
      if (g < p.rodD / 2) problems.push(t('base.warn.rod-in-lug', { x: num(x), y: num(y) }));
      else if (g < need - 0.05) problems.push(t('base.warn.rod-lug', { x: num(x), y: num(y), g: num(g), need: num(need) }));
    }
  }
  // plate washers (loose: shipped with the column, not welded — DG1 2.6)
  if (p.washers) {
    const row = dg1Row(p.rodD);
    const ws = p.washerSize || row?.washer, wt = p.washerT || row?.washerT;
    if (!ws || !wt) problems.push(t('conn.warn.washer-size'));
    else {
      bolts.forEach((bt, i) => {
        const c0 = [bt.head[0], bt.head[1]], z = top + wt / 2;
        bt.plateWasher = true;   // in place of a round one (fasteners.js)
        const w = { key: conn.id + '.w' + (i + 1), role: t('conn.role.washer'), profileName: plName(wt, ws), material: p.plateGrade || 'A36',
          start: [c0[0] - cv[0] * ws / 2, c0[1] - cv[1] * ws / 2, z], end: [c0[0] + cv[0] * ws / 2, c0[1] + cv[1] * ws / 2, z], rotation: 0, position: 'middle', attachTo: conn.column, loose: true };
        plates.push(w);
        holes.push({ target: w.key, world: [c0[0], c0[1], z], face: 'plate', d: p.rodD + 25.4 / 16 });
      });
      if (ws < p.hole + 1e-6) problems.push(t('conn.warn.washer-hole'));
      if (rods.some(([x, y], i) => rods.some(([a, b], j) => j < i && Math.abs(x - a) < ws - 0.05 && Math.abs(y - b) < ws - 0.05))) problems.push(t('base.warn.washers-meet', { ws: num(ws) }));   // square, turned with the plate
      if (p.projection < wt + p.rodD) problems.push(t('conn.warn.washer-projection', { min: num(wt + p.rodD) }));
    }
  }
  if (more) { /* the caller's */ } else if ((p.length - p.sx) / 2 < enMin(1.2, d0) || (p.width - p.sy) / 2 < enMin(1.2, d0)) problems.push(t('conn.warn.rod-edge', { min: num(1.2 * d0) }));
  if (!more && p.sx / 2 - d0 / 2 < cp.depth / 2 && p.sy / 2 - d0 / 2 < cp.width / 2) problems.push(t('conn.warn.rods-inside'));
  if (p.length < cp.depth || p.width < cp.width) problems.push(t('conn.warn.plate-small'));
  return { ...(welds.bevel ? { bevels: [{ member: conn.column, end: bottomEnd, groove: welds.bevel }] } : {}), setbacks: [{ member: conn.column, end: bottomEnd, by: p.tp }], plates, holes, bolts, welds, problems: [...new Set(problems)] };
}

/** Bolted splice with flange and web cover plates (0.4 D21). */
export function buildSplice(conn, ctx, { flanges = true } = {}) {
  const A = ctx.parts.get(conn.a), B = ctx.parts.get(conn.b);
  const p = conn.params;
  if (!A || !B) return { problems: [t('conn.err.part-missing')] };
  if (A.profile.kind !== 'I' || B.profile.kind !== 'I') return { problems: [t('conn.err.sp-i')] };
  const ap = A.profile, bpf = B.profile;
  // two sizes of one depth series (a lighter column over a heavier one): on each side the flange plate bears on the flange that stands out
  // further and the other piece is packed up to it; the web plates bear on the bigger web, with fillers on both sides of the other
  if (Math.abs(ap.d - bpf.d) > SPLICE_DEPTH_MAX) return { problems: [t('conn.err.sp-depths', { max: num(SPLICE_DEPTH_MAX) })] };
  const bfMin = Math.min(ap.bf, bpf.bf), twMax = Math.max(ap.tw, bpf.tw);
  const tenth = (v) => Math.round(v * 10) / 10, fillW = (q) => tenth((twMax - q.tw) / 2);   // a filler to 0.1 mm, as its plate's name gives it
  const J = A.m[conn.aEnd];
  const ax = A.frame.x, out_ = conn.aEnd === 'end' ? ax : mul(ax, -1);          // from a, across the joint, into b
  const bAx = B.frame.x;
  if (Math.abs(dot(ax, bAx)) < 0.9999) return { problems: [t('conn.err.sp-line')] };
  const bNear = dot(sub(B.m.start, J), out_) < dot(sub(B.m.end, J), out_) ? 'start' : 'end';
  const dJ = sub(B.m[bNear], J);
  if (len(sub(dJ, mul(ax, dot(dJ, ax)))) > TOL || len(dJ) > 50) return { problems: [t('conn.err.sp-line')] };
  const problems = [];
  // b turned against a? (a channel's web side, a beam's top) — the section axes and the reference line must agree
  const alike = dot(A.frame.v, B.frame.v) >= 0.9999 && Math.sign(A.voff) === Math.sign(B.voff);
  if (!alike) problems.push(t('conn.warn.sp-turned'));
  const U = A.frame.u, V = A.frame.v;
  // b's middle above a's: two depths set out by top (or bottom) of steel are flush there, not on one middle. Not alike: all about a.
  const rise = alike ? B.voff - A.voff : 0;
  const mid = add(J, mul(out_, dot(dJ, out_) / 2));                                 // the middle of the joint
  const W = (s, u, v) => add(mid, add(mul(out_, s), add(mul(U, u), mul(V, v + A.voff))));
  const apart = dot(dJ, out_), gap = Math.max(p.jointGap, apart);   // pieces modeled farther apart than the gap stay there, and the plates reach over it
  if (apart > p.jointGap + 0.5) problems.push(t('conn.warn.sp-apart', { g: num(apart), gap: num(p.jointGap) }));
  const setbacks = [{ member: conn.a, end: conn.aEnd, by: Math.max(0, gap / 2 - apart / 2) }, { member: conn.b, end: bNear, by: Math.max(0, gap / 2 - apart / 2) }];
  const plates = [], holes = [], bolts = [];
  const plateAlong = (key, role, t_, width, length, u, v, Wdir, s0 = -length / 2, on = conn.a) => {
    const c0 = W(s0, u, v), c1 = W(s0 + length, u, v);
    const f0 = frame(c0, c1, 0);
    const rot = Math.atan2(dot(Wdir, f0.v), dot(Wdir, f0.u)) * 180 / Math.PI;
    const pl = { key: conn.id + '.' + key, role, profileName: plName(t_, width), material: p.plateGrade || 'A36', start: c0, end: c1, rotation: rot, position: 'middle', attachTo: on };
    plates.push(pl);
    return pl;
  };
  const faceOf = (part, normal) => (dot(normal, part.frame.v) > 0 ? 'top' : 'bottom');
  // flange plates: outside each flange, as wide as the flange, two gauge lines of bolts
  const nF = Math.max(1, Math.round(p.flangeRows));
  const LF = gap + 2 * (2 * p.flangeEdge + (nF - 1) * p.flangePitch);
  const gF = p.flangeGauge || bfMin - 80;
  const sideOf = (side) => (side < 0 ? { id: conn.a, part: A, q: ap, up: 0 } : { id: conn.b, part: B, q: bpf, up: rise });
  let thick = Math.max(fillW(ap), fillW(bpf));   // the thickest filler
  for (const sg of flanges ? [1, -1] : []) {   // conn-splice.js welds them
    const reach = (side) => sideOf(side).q.d / 2 + sg * sideOf(side).up;   // from a's middle out to that piece's flange face
    const seat = Math.max(reach(-1), reach(1));   // the plate bears on the flange that stands out further
    const pl = plateAlong(sg > 0 ? 'ft' : 'fb', t(sg > 0 ? 'conn.role.sp-flange-top' : 'conn.role.sp-flange-bottom'), p.flangeT, bfMin, LF, 0, sg * (seat + p.flangeT / 2), U);
    for (const side of [-1, 1]) {
      const { id, part, q } = sideOf(side), own = reach(side), f = tenth(seat - own);
      // a filler under the plate on the piece whose flange stands back, from the joint's edge to the plate's end
      const fl = f >= FILLER_MIN ? plateAlong((sg > 0 ? 'ft' : 'fb') + (side < 0 ? 'a' : 'b'), t('conn.role.sp-filler'), f, bfMin, LF / 2 - gap / 2, 0, sg * (own + f / 2), U, side < 0 ? -LF / 2 : gap / 2, id) : null;
      if (fl) thick = Math.max(thick, f);
      const grip = q.tf + p.flangeT + (fl ? f : 0), bl = ceil5(grip + p.allowance);
      for (let i = 0; i < nF; i++) for (const gu of [-gF / 2, gF / 2]) {
        const sx = side * (gap / 2 + p.flangeEdge + i * p.flangePitch);
        holes.push({ target: id, world: W(sx, gu, sg * (own - q.tf / 2)), face: faceOf(part, mul(V, sg)), d: p.hole });
        holes.push({ target: pl.key, world: W(sx, gu, sg * (seat + p.flangeT / 2)), face: 'plate', d: p.hole });
        if (fl) holes.push({ target: fl.key, world: W(sx, gu, sg * (own + f / 2)), face: 'plate', d: p.hole });
        bolts.push({ conn: conn.id, d: p.boltD, length: bl, grip, grade: p.grade, head: W(sx, gu, sg * (seat + p.flangeT)), axis: mul(V, -sg), kind: 'BOLT' });
      }
    }
  }
  // web plates: both sides of the web, between the fillets of both pieces (vw: the middle of that clear height, from a's middle)
  const half = (q) => q.d / 2 - q.tf - (q.r || 0);
  const lo = Math.max(-half(ap), rise - half(bpf)), hi = Math.min(half(ap), rise + half(bpf)), clear = hi - lo, vw = (lo + hi) / 2;
  const nW = Math.max(1, Math.round(p.webRows)), cW = Math.max(1, Math.round(p.webCols));
  const HW = p.webH || Math.floor((clear - 20) / 5) * 5;
  const LW = gap + 2 * (2 * p.webEdge + (cW - 1) * p.webPitchX);
  const wps = [];
  for (const sg of [1, -1]) wps.push(plateAlong(sg > 0 ? 'w1' : 'w2', t('conn.role.sp-web'), p.webT, HW, LW, sg * (twMax / 2 + p.webT / 2), vw, V));
  for (const side of [-1, 1]) {
    const { id, q } = sideOf(side), f = fillW(q);
    const fls = f >= FILLER_MIN ? [1, -1].map((sg) => plateAlong('w' + (sg > 0 ? '1' : '2') + (side < 0 ? 'a' : 'b'), t('conn.role.sp-filler'), f, HW, LW / 2 - gap / 2, sg * (q.tw / 2 + f / 2), vw, V, side < 0 ? -LW / 2 : gap / 2, id)) : [];
    const gripW = q.tw + 2 * p.webT + (fls.length ? 2 * f : 0), blW = ceil5(gripW + p.allowance);
    for (let j = 0; j < cW; j++) for (let i = 0; i < nW; i++) {
      const sx = side * (gap / 2 + p.webEdge + j * p.webPitchX), v = vw + ((nW - 1) / 2 - i) * p.webPitch;
      holes.push({ target: id, world: W(sx, 0, v), face: 'web', d: p.hole });
      for (const [k, pl] of wps.entries()) holes.push({ target: pl.key, world: W(sx, (k === 0 ? 1 : -1) * (twMax / 2 + p.webT / 2), v), face: 'plate', d: p.hole });
      for (const [k, fl] of fls.entries()) holes.push({ target: fl.key, world: W(sx, (k === 0 ? 1 : -1) * (q.tw / 2 + f / 2), v), face: 'plate', d: p.hole });
      bolts.push({ conn: conn.id, d: p.boltD, length: blW, grip: gripW, grade: p.grade, head: W(sx, twMax / 2 + p.webT, v), axis: mul(U, -1), kind: 'BOLT' });
    }
  }
  // checks (warnings): EN 1993-1-8 Table 3.3 minimums, plates within the member
  const d0 = p.hole;
  for (const [e, name] of [...(flanges ? [[p.flangeEdge, 'flangeEdge']] : []), [p.webEdge, 'webEdge']]) if (e < enMin(1.2, d0)) problems.push(t('conn.warn.sp-edge', { name: t(PARAM_LABEL_KEYS[name]), e: num(e), min: num(1.2 * d0) }));
  if (flanges && nF > 1 && p.flangePitch < enMin(2.2, d0)) problems.push(t('conn.warn.pitch', { pitch: num(p.flangePitch), min: num(2.2 * d0) }));
  if (nW > 1 && p.webPitch < enMin(2.4, d0)) problems.push(t('conn.warn.pitch', { pitch: num(p.webPitch), min: num(2.4 * d0) }));
  if (cW > 1 && p.webPitchX < enMin(2.2, d0)) problems.push(t('conn.warn.pitch', { pitch: num(p.webPitchX), min: num(2.2 * d0) }));
  if (flanges && gF < enMin(2.4, d0)) problems.push(t('conn.warn.sp-gauge', { g: num(gF), min: num(2.4 * d0) }));
  if (flanges && (bfMin - gF) / 2 < enMin(1.2, d0)) problems.push(t('conn.warn.sp-gauge-edge', { e: num((bfMin - gF) / 2), min: num(1.2 * d0) }));
  if (flanges && gF / 2 - d0 / 2 < Math.max(ap.tw / 2 + (ap.r || 0), bpf.tw / 2 + (bpf.r || 0))) problems.push(t('conn.warn.sp-gauge-web'));
  // AISC 360 J5.2: a filler over 6 mm (1/4 in.) under bolts lowers their shear strength unless it is developed; the engineer decides
  if (thick > FILLER_THICK) problems.push(t('conn.warn.sp-filler', { t: num(thick) }));
  if (HW > clear + 1e-6) problems.push(t('conn.warn.sp-web-deep', { h: num(HW), clear: num(clear) }));
  if ((nW - 1) * p.webPitch + 2 * edgeMin(p.boltD, d0) > HW + 1e-6) problems.push(t('conn.warn.sp-web-rows'));
  return { setbacks, plates, holes, bolts, welds: [], problems: [...new Set(problems)] };
}

/** A convex ring cut to where side(point) is not negative. */
function clipHalf(ring, side) {
  const out = [];
  ring.forEach((a, i) => {
    const b = ring[(i + 1) % ring.length], p = side(a), q = side(b);
    if (p >= 0) out.push(a);
    if (p * q < 0) out.push([a[0] + (b[0] - a[0]) * p / (p - q), a[1] + (b[1] - a[1]) * p / (p - q)]);
  });
  return out;
}
/**
 * The slots a brace's tube is cut with for the plate in its end (part-cuts.js), for the setting slotCut. tip: where the plate ends in the
 * tube, d the way into the brace, n the plate's normal, t its thickness. → { cuts, problems }
 */
export function tubeSlots(conn, B, { tip, d, n, t: thick }) {
  const p = allParams(conn), b = B.profile, problems = [];
  if (p.slotCut !== 1) return { cuts: [], problems };
  if (!square(B, n)) return { cuts: [], problems: [t('conn.warn.gu-slot-turn')] };
  const gap = Math.max(0, p.slotGap), width = thick + gap, round = p.slotEnd === 1 ? 1 : 0;
  if (b.kind === 'RHS') {   // in the flat of the wall, clear of its corners
    const S = sub(tip, B.frame.o), off = Math.abs(dot(S, n) - B.voff * dot(B.frame.v, n)), flat = (Math.abs(dot(B.frame.u, n)) > 0.7 ? b.b : b.h) / 2 - (b.ro || 2 * b.t);
    if (off + width / 2 > flat + 0.01) problems.push(t('conn.warn.gu-slot-edge', { w: num(width), flat: num(2 * flat) }));
  }
  return { cuts: [{ kind: 'endslot', member: conn.brace, end: conn.end, tip: add(tip, mul(d, gap + (round ? width / 2 : 0))), n, width, round }], problems };   // a half circle ends past the plate's square corners
}
/**
 * How much of a tube works when only the walls beside a plate through its middle are welded, `lap` long: the shear lag factor U of AISC 360-22
 * Table D3.1, case 5. h: the tube across the plate's plane, w: the tube along it (both D for a round one), tp: the plate.
 */
export function tubeLag({ kind, t: wall }, { h, w, tp, lap }) {
  if (kind === 'CHS') { const R = h / 2, a = Math.acos(Math.min(1, tp / h)), x = R * Math.sin(a) / a - tp / 2; return (1 + Math.max(0, x / lap) ** 3.2) ** -10; }
  const b = (h - tp) / 2, x = b - (2 * b * b + wall * w - 2 * wall * wall) / (2 * w + 4 * b - 4 * wall);
  return Math.max(0, 1 - x / lap);
}
/** What is wrong with a tube's lap over its plate: it is shorter than the tube is deep in the plate's plane, or it passes the middle of the tube. `n` the plate's normal. */
export function lapProblems(B, n, tp, lap) {
  const b = B.profile, flat = Math.abs(dot(B.frame.u, n)) > 0.7, w = flat ? b.depth : b.width, h = flat ? b.width : b.depth, L = len(sub(B.m.end, B.m.start));
  if (lap > L / 2) return [t('conn.warn.gu-lap-long', { lap: num(lap), half: num(L / 2) })];
  return lap < w - 0.05 ? [t('conn.warn.gu-lap', { lap: num(lap), h: num(w), u: String(Math.round(100 * tubeLag(b, { h, w, tp, lap })) / 100) })] : [];
}
/** Is a tube's wall square to the gusset? A round one always is. */
export const square = (B, n) => B.profile.kind === 'CHS' || Math.abs(dot(B.frame.u, n)) > 0.999 || Math.abs(dot(B.frame.v, n)) > 0.999;
/** The plate in a tube's end: its rows and columns, how far it stands out of the tube, its width, and the least that goes through both walls with a weld outside them. */
function tubePlate(p, B, across) {
  const rows = Math.max(1, Math.round(p.bolts)), cols = Math.max(1, Math.round(p.tubeCols));
  const least = (Math.abs(dot(B.frame.u, across)) > 0.7 ? B.profile.width : B.profile.depth) + 2 * p.tubeWeld;
  return { rows, cols, least, w: p.tubeW || Math.max((cols - 1) * p.tubeGauge + 2 * p.braceEdge, ceil5(least)), ahead: p.braceEdge + (rows - 1) * p.bracePitch + p.tubeEnd };
}
/**
 * That plate, its weld and its bolts. at(x): the brace's axis, x from the tube's end into it; d along the brace, across it in the
 * gusset's plane, n from the plate to the gusset; tg the gusset's thickness, target its id.
 */
function boltTubePlate(conn, p, { at, d, across, n, tg, target, tb }) {
  const key = conn.id + '.plate', c0 = at(-tb.ahead), c1 = at(p.lap), f0 = frame(c0, c1, 0), holes = [], bolts = [], problems = [], grip = tg + p.tubeT, d0 = p.hole;
  const plate = { key, role: t('conn.role.tube-plate'), profileName: plateName(p.tubeT, Math.round(tb.w * 100) / 100), material: p.plateGrade || 'A36', start: c0, end: c1, rotation: Math.atan2(-dot(n, f0.u), dot(n, f0.v)) * 180 / Math.PI, position: 'middle', attachTo: conn.brace };
  for (let i = 0; i < tb.rows; i++) for (let k = 0; k < tb.cols; k++) {
    const q = add(at(-p.tubeEnd - i * p.bracePitch), mul(across, (k - (tb.cols - 1) / 2) * p.tubeGauge)), z = (p.tubeT + tg) / 2;
    holes.push({ target: key, world: q, face: 'plate', d: p.hole }, { target, world: add(q, mul(n, z)), face: 'plate', d: p.hole });
    bolts.push({ conn: conn.id, d: p.boltD, length: p.boltL || ceil5(grip + p.allowance), grip, grade: p.grade, head: add(q, mul(n, p.tubeT / 2 + tg)), axis: mul(n, -1), kind: 'BOLT' });
  }
  const side = (tb.w - (tb.cols - 1) * p.tubeGauge) / 2, e = Math.max(0, Math.min(p.braceEdge, side));
  if (e < enMin(1.2, d0)) problems.push(t('conn.warn.e1', { e: num(e), min: num(1.2 * d0) }));
  if (tb.rows > 1 && p.bracePitch < enMin(2.2, d0)) problems.push(t('conn.warn.pitch', { pitch: num(p.bracePitch), min: num(2.2 * d0) }));
  if (tb.cols > 1 && p.tubeGauge < enMin(2.4, d0)) problems.push(t('conn.warn.pitch', { pitch: num(p.tubeGauge), min: num(2.4 * d0) }));
  if (tb.w < tb.least - 1e-6) problems.push(t('conn.warn.gu-tube-narrow', { w: num(tb.w), min: num(tb.least) }));
  return { plate, holes, bolts, problems, welds: [{ conn: conn.id, kind: 'fillet', size: p.tubeWeld, between: [conn.brace, key], length: 4 * p.lap, ...whereAt('conn.weld.tube-plate'), both: true, slot: { t: p.tubeT, lap: p.lap } }] };
}
/** A tube's plate bolted to a plate that is already in the model (a gusset that came with it, or one two braces share). The brace stays as long as it is. */
function buildOnPlate(conn, B, S) {
  const p = conn.params, kind = B.profile.kind, nS = S.frame.v, N = B.m[conn.end], d = norm(sub(conn.end === 'start' ? B.m.end : B.m.start, N)), axis = add(N, mul(B.frame.v, B.voff));
  if (p.tube !== 1 || (kind !== 'RHS' && kind !== 'CHS')) return { problems: [t('conn.err.gu-plate-tube')] };
  const off = dot(sub(axis, S.frame.o), nS) - S.voff, n = mul(nS, off > 0 ? -1 : 1), across = cross(nS, d);
  if (Math.abs(dot(d, nS)) > 1e-3 || !square(B, nS) || Math.abs(Math.abs(off) - (p.tubeT + S.profile.t) / 2) > 1) return { problems: [t('conn.err.gu-plate-face')] };
  const made = boltTubePlate(conn, p, { at: (x) => add(axis, mul(d, x)), d, across, n, tg: S.profile.t, target: conn.support, tb: tubePlate(p, B, across) });
  const ring = tessellate(outlineOf({ outline: S.m.outline, length: S.frame.len, profile: S.profile }).pts), min = 1.2 * p.hole;
  const edge = Math.min(...made.holes.filter((h) => h.target === conn.support).map((h) => {
    const q = sub(h.world, S.frame.o), x = dot(q, S.frame.x), y = dot(q, S.frame.u);
    let inside = false, near = Infinity;
    ring.forEach((a, i) => {
      const b = ring[(i + 1) % ring.length], e = [b[0] - a[0], b[1] - a[1]], k = Math.max(0, Math.min(1, ((x - a[0]) * e[0] + (y - a[1]) * e[1]) / (e[0] * e[0] + e[1] * e[1] || 1)));
      near = Math.min(near, Math.hypot(x - a[0] - k * e[0], y - a[1] - k * e[1]));
      if ((a[1] > y) !== (b[1] > y) && x < a[0] + (y - a[1]) / e[1] * e[0]) inside = !inside;
    });
    return inside ? near : -near;
  }));
  // the tube starts where the gusset stops: what of it goes on beside the plate runs into the tube's end
  const half = (Math.abs(dot(B.frame.u, nS)) > 0.7 ? B.profile.depth : B.profile.width) / 2, q = cross(nS, d), to = (c) => { const g = sub(add(S.frame.o, add(mul(S.frame.x, c[0]), mul(S.frame.u, c[1]))), axis); return [dot(g, d), dot(g, q)]; };
  const past = Math.max(0, ...clipHalf(clipHalf(ring.map(to), (c) => half - c[1]), (c) => half + c[1]).map((c) => c[0]));
  if (past > 0.9) made.problems.push(t('conn.warn.gu-plate-tube', { e: num(Math.round(past * 10) / 10) }));
  if (edge < enMin(1.2, p.hole)) made.problems.push(t('conn.warn.gu-plate-edge', { e: num(Math.max(0, edge)), min: num(min) }));
  const slots = tubeSlots(conn, B, { tip: add(axis, mul(d, p.lap)), d, n: nS, t: p.tubeT });
  made.problems.push(...lapProblems(B, nS, p.tubeT, p.lap));
  made.problems.push(...slots.problems);
  return { setbacks: [], ...(slots.cuts.length ? { cuts: slots.cuts } : {}), plates: [made.plate], holes: made.holes, bolts: made.bolts, welds: made.welds, problems: [...new Set(made.problems)], info: { mode: 'plate', setback: 0, onPlate: true } };
}

/**
 * Brace gusset (0.4 D22). ctx: { parts (Map member id → draft), conns (the model's connections, for a base plate under
 * the support) }.
 */
export function buildGusset(conn, ctx) {
  const B = ctx.parts.get(conn.brace), S = ctx.parts.get(conn.support);
  const p = conn.params;
  if (!B || !S) return { problems: [t('conn.err.part-missing')] };
  const bp = B.profile, kind = bp.kind;
  if (!['L', 'PL', 'RHS', 'CHS'].includes(kind)) return { problems: [t('conn.err.gu-brace')] };
  if (p.tube === 1 && (kind === 'RHS' || kind === 'CHS') && (p.tubeT < 1 || p.lap < 1 || (p.tubeW && p.tubeW < 1))) return { problems: [t('conn.err.gu-tube-size')] };
  if (S.profile.kind === 'PL') return buildOnPlate(conn, B, S);
  const N = B.m[conn.end];
  if (segDist(N, S.m.start, S.m.end) > TOL) return { problems: [t('conn.err.gu-off')] };
  const d = norm(sub(conn.end === 'start' ? B.m.end : B.m.start, N));      // from the joint into the brace
  const sx = S.frame.x;
  const cr = [d[1] * sx[2] - d[2] * sx[1], d[2] * sx[0] - d[0] * sx[2], d[0] * sx[1] - d[1] * sx[0]];
  if (len(cr) < 0.2) return { problems: [t('conn.err.gu-along')] };
  const nP = norm(cr);                                                     // the gusset's normal
  let wv = norm([nP[1] * sx[2] - nP[2] * sx[1], nP[2] * sx[0] - nP[0] * sx[2], nP[0] * sx[1] - nP[1] * sx[0]]);
  if (dot(wv, d) < 0) wv = mul(wv, -1);                                    // across the gusset, away from the support
  const U = B.frame.u, V = B.frame.v, bv = B.voff;
  const problems = [];
  const tg = p.tp;
  // how the brace sits on the gusset: o = the gusset's mid-plane, as an offset along nP from the joint
  let mode, o = 0, hole = null, legT = 0;
  const at = (s_, u, v) => add(N, add(mul(d, s_), add(mul(U, u), mul(V, v + bv))));
  const across = cross(nP, d), tb = p.tube === 1 && (kind === 'RHS' || kind === 'CHS') ? tubePlate(p, B, across) : null;
  if (tb) {
    if (!square(B, nP)) return { problems: [t('conn.err.gu-tube-turn')] };
    mode = 'plate'; o = dot(V, nP) * bv + (p.tubeSide ? -1 : 1) * (tg + p.tubeT) / 2;
  } else if (kind === 'RHS' || kind === 'CHS') mode = 'knife';
  else if (kind === 'PL') {
    if (Math.abs(dot(V, nP)) < 0.99) return { problems: [t('conn.err.gu-turn')] };
    mode = 'bolt'; legT = bp.t;
    o = dot(V, nP) * (-bp.t / 2 + bv - tg / 2);                           // the gusset against the flat's −v face
    hole = { face: 'plate', u: p.braceGauge || 0, v: 0 };
  } else {
    const leg1 = Math.abs(dot(V, nP)) > 0.99, leg2 = Math.abs(dot(U, nP)) > 0.99;
    if (!leg1 && !leg2) return { problems: [t('conn.err.gu-turn')] };
    mode = 'bolt'; legT = bp.t;
    const leg = leg1 ? bp.b : bp.h ?? bp.b, g = p.braceGauge || leg / 2, hu = bp.width / 2, hv = bp.depth / 2;   // the bolted leg; the heel is at −hu, −hv
    // the gusset against the back of the leg lying in its plane: the leg along u (back face v = −hv) or along v (u = −hu)
    if (leg1) { o = dot(V, nP) * (-hv + bv - tg / 2); hole = { face: 'bottom', u: -hu + g, v: -hv + bp.t / 2 }; }
    else { o = dot(U, nP) * (-hu - tg / 2) + dot(V, nP) * bv; hole = { face: 'web', u: -hu + bp.t / 2, v: -hv + g }; }
    if (leg - g < enMin(1.2, p.hole)) problems.push(t('conn.warn.gu-toe', { e: num(leg - g), min: num(1.2 * p.hole) }));
    if (g - p.hole / 2 < bp.t) problems.push(t('conn.warn.gu-heel'));
  }
  // cut back: the brace's end corners clear of every member at the joint (beside it, or past its end) and of a base plate
  const w2 = bp.width / 2, h2 = bp.depth / 2;
  const corners = [[-w2, -h2], [w2, -h2], [w2, h2], [-w2, h2]].map(([u, v]) => add(mul(U, u), mul(V, v + bv)));
  // a plate in the tube goes nearer the joint than the tube does: its own corners are what must clear, and the tube stops behind its bolts
  const ahead = tb ? tb.ahead : 0;
  if (tb) { const w = tb.w / 2, q = (x) => mul(d, x * ahead).map((v) => -v); corners.push(add(mul(across, w), q(1)), add(mul(across, -w), q(1))); }
  const others = [];
  for (const x of ctx.parts.values()) if (x.m.id !== B.m.id && nearSeg(N, x.m.start, x.m.end)) others.push(x);
  let setback = 0;
  const need = (n, off) => { const dn = dot(d, n); if (dn < 0.05) return Infinity; return Math.max(0, ...corners.map((c) => (off + p.braceGap - dot(c, n)) / dn)); };
  for (const X of others) {
    const xa = X.frame.x, nl = sub(d, mul(xa, dot(d, xa)));
    const xc = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => add(mul(X.frame.u, a * X.profile.width / 2), mul(X.frame.v, b * X.profile.depth / 2 + X.voff)));
    let sX = Infinity;
    if (len(nl) > 1e-6) { const n = norm(nl); sX = need(n, Math.max(...xc.map((c) => dot(c, n)))); }
    for (const e of ['start', 'end']) {                                      // or past the member's end, if it ends here
      if (len(sub(X.m[e], N)) > TOL) continue;
      const ax = e === 'end' ? xa : mul(xa, -1);
      sX = Math.min(sX, need(ax, 0));
    }
    if (Number.isFinite(sX)) setback = Math.max(setback, sX);
  }
  const base = (ctx.conns || []).find((c) => c.type === 'baseplate' && c.column === S.m.id);
  const sBottom = S.m.start[2] <= S.m.end[2] ? 'start' : 'end';
  const onBase = base && len(sub(S.m[sBottom], N)) <= TOL;
  if (onBase) setback = Math.max(setback, need([0, 0, 1], base.params.tp));
  const setbacks = [{ member: conn.brace, end: conn.end, by: setback }];
  // in the gusset's own coordinates: a along the support, w across (from the support's axis)
  const G = (P) => [dot(sub(P, N), sx), dot(sub(P, N), wv)];
  const onPlane = (P) => add(P, mul(nP, o - dot(sub(P, N), nP)));
  const plates = [], holes = [], bolts = [], welds = [];
  const pts = [];
  const gkey = conn.id + '.gusset';
  if (tb) {
    const made = boltTubePlate(conn, p, { at: (x) => add(N, add(mul(d, setback + x), mul(V, bv))), d, across, n: mul(nP, (p.tubeSide ? -1 : 1)), tg, target: gkey, tb });
    plates.push(made.plate); holes.push(...made.holes); bolts.push(...made.bolts); welds.push(...made.welds); problems.push(...made.problems);
    for (const h of made.holes) if (h.target === gkey) pts.push(G(h.world));
    if (p.tubeEnd < enMin(1.2, p.hole)) problems.push(t('conn.warn.gu-plate-edge', { e: num(p.tubeEnd), min: num(1.2 * p.hole) }));   // the gusset ends between the last bolts and the tube
  } else if (mode === 'bolt') {
    const n = Math.max(1, Math.round(p.bolts));
    const away = Math.sign(o - dot(sub(at(0, hole.u, hole.v), N), nP)) || 1;     // from the brace toward the gusset
    const grip = legT + tg, bl = ceil5(grip + p.allowance);
    for (let k = 0; k < n; k++) {
      const sK = setback + p.braceEdge + k * p.bracePitch;
      const P = at(sK, hole.u, hole.v), Q = onPlane(P);
      holes.push({ target: conn.brace, world: P, face: hole.face, d: p.hole });
      holes.push({ target: gkey, world: Q, face: 'plate', d: p.hole });
      bolts.push({ conn: conn.id, d: p.boltD, length: bl, grip, grade: p.grade, head: add(Q, mul(nP, -away * (tg / 2 + legT))), axis: mul(nP, away), kind: 'BOLT' });
      pts.push(G(Q));
    }
    if (p.braceEdge < enMin(1.2, p.hole)) problems.push(t('conn.warn.e1', { e: num(p.braceEdge), min: num(1.2 * p.hole) }));
    if (n > 1 && p.bracePitch < enMin(2.2, p.hole)) problems.push(t('conn.warn.pitch', { pitch: num(p.bracePitch), min: num(2.2 * p.hole) }));
  } else {
    for (const s_ of [setback, setback + p.lap]) for (const c of corners) pts.push(G(onPlane(add(add(N, mul(d, s_)), c))));
    welds.push({ conn: conn.id, kind: 'fillet', size: p.weld, between: [conn.brace, gkey], length: 4 * p.lap, ...whereAt('conn.weld.knife') });
  }
  // the plate: from the support's face out past the bolts (or the lap), along the support as far as they need
  const sc = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => add(mul(S.frame.u, a * S.profile.width / 2), mul(S.frame.v, b * S.profile.depth / 2 + S.voff)));
  let w0 = Math.max(...sc.map((c) => dot(c, wv)));
  const sq = S.profile, side = dot(S.frame.u, wv);
  if (sq.kind === 'T') {   // on the outside of its flange, or on the side of its stem clear of the flange
    const at = o * dot(nP, S.frame.v) - S.voff, clear = at - tg / 2 >= -sq.d / 2 - 1e-6 && at + tg / 2 <= sq.d / 2 - sq.tf + 1e-6;
    if (Math.abs(side) > 0.99 && clear) w0 = sq.tw / 2;
    else if (dot(S.frame.v, wv) < 0.99) return { problems: [...problems, t('conn.err.gu-support', { profile: sq.name })] };
  } else if (sq.kind === 'Z' || (sq.kind === 'LC' && side > -0.99)) return { problems: [...problems, t('conn.err.gu-support', { profile: sq.name })] };
  if (Math.abs(side) > 0.99 && (sq.kind === 'I' || (sq.kind === 'C' && side > 0))) {   // at a web: in between the flanges to its face (a channel's back is flat)
    const off = Math.abs(o * dot(nP, S.frame.v) - S.voff);                  // the gusset's middle from the section's
    if (off - tg / 2 >= sq.d / 2) return { problems: [...problems, t('conn.err.off-face', { e: num(off - tg / 2 - sq.d / 2) })] };
    if (off + tg / 2 <= sq.d / 2 - sq.tf + 1e-6) w0 = webFaceAt(sq, Math.sign(side)); else problems.push(t('conn.warn.gu-web'));
  }
  // margin round what the gusset carries: the bolts' end distance; for a tube, room for the welds where it leaves the slot
  const mg = mode !== 'knife' ? p.braceEdge : 2 * p.weld + 10;
  let a0 = Math.min(...pts.map((q) => q[0])) - mg, a1 = Math.max(...pts.map((q) => q[0])) + mg;
  const w1 = Math.max(...pts.map((q) => q[1])) + mg;
  const need0 = Math.min(...pts.map((q) => q[0])), need1 = Math.max(...pts.map((q) => q[0]));
  // stay on the support (above a base plate), and clear of a member crossing the joint (a beam over the gusset)
  const sA = [dot(sub(S.m.start, N), sx), dot(sub(S.m.end, N), sx)];
  let lo = Math.min(...sA), hi = Math.max(...sA);
  if (onBase) { if (sBottom === 'start') lo = Math.max(lo, dot(sub(S.m.start, N), sx) + base.params.tp); else hi = Math.min(hi, dot(sub(S.m.end, N), sx) - base.params.tp); }
  for (const X of others) {
    if (X === S || Math.abs(dot(X.frame.x, wv)) < 0.5) continue;
    const xs = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => dot(add(add(sub(X.m.start, N), mul(X.frame.u, a * X.profile.width / 2)), mul(X.frame.v, b * X.profile.depth / 2 + X.voff)), sx));
    const xlo = Math.min(...xs), xhi = Math.max(...xs);
    if (need1 <= xlo) hi = Math.min(hi, xlo); else if (need0 >= xhi) lo = Math.max(lo, xhi);
  }
  // on a base plate the gusset sits down on it (welded to it as well as to the column)
  if (onBase && sBottom === 'start' && dot(d, sx) > 0) a0 = lo;
  if (onBase && sBottom === 'end' && dot(d, sx) < 0) a1 = hi;
  a0 = Math.max(a0, lo); a1 = Math.min(a1, hi);
  const room = mode !== 'knife' ? Math.min(p.braceEdge, 1.2 * p.hole) : p.weld;
  if (a0 > need0 - room + 1e-6 || a1 < need1 + room - 1e-6 || a1 - a0 < 20) problems.push(t('conn.warn.gu-fit'));
  if (a1 - a0 < 20) return { problems: [...problems, t('conn.err.gu-room')] };
  // a tube's plate lies beside the gusset, so the gusset stops short of the tube: its corner is cut square to the brace
  let outline = null, top = w1, foot = a1 - a0;
  if (tb) {
    const da = dot(d, sx), dw = dot(d, wv), lim = setback - p.tubeEnd + Math.min(p.braceEdge, p.tubeEnd);
    const ring = clipHalf([[a0, w0], [a1, w0], [a1, w1], [a0, w1]], (q) => lim - (q[0] * da + q[1] * dw));
    if (ring.length < 3) return { problems: [...problems, t('conn.err.gu-room')] };
    a0 = Math.min(...ring.map((q) => q[0])); a1 = Math.max(...ring.map((q) => q[0])); top = Math.max(...ring.map((q) => q[1]));
    const on = ring.filter((q) => Math.abs(q[1] - w0) < 0.01).map((q) => q[0]); foot = on.length > 1 ? Math.max(...on) - Math.min(...on) : 0;
    if (foot < 20) return { problems: [...problems, t('conn.err.gu-room')] };
    outline = ring;
  }
  const wm = (w0 + top) / 2, Qa = (a) => add(N, add(mul(nP, o), add(mul(sx, a), mul(wv, wm))));
  const c0 = Qa(a0), c1 = Qa(a1), f0 = frame(c0, c1, 0);
  const rot = Math.atan2(dot(wv, f0.v), dot(wv, f0.u)) * 180 / Math.PI;
  const wide = outline ? top - w0 : Math.round(w1 - w0), turn = Math.sign(dot(frame(c0, c1, rot).u, wv)) || 1;
  if (outline) { const l = outline.map(([a, w]) => [a - a0, turn * (w - wm), 0]); outline = { pts: turn > 0 ? l : reverseLoop(l) }; }
  plates.push({ ...(outline ? { outline } : {}), key: gkey, role: t('conn.role.gusset'), profileName: outline ? plateName(tg, Math.round(wide * 100) / 100) : plName(tg, wide), material: p.plateGrade || 'A36', start: c0, end: c1, rotation: rot, position: 'middle', attachTo: conn.support });
  let slots = null;
  if (tb) slots = tubeSlots(conn, B, { tip: add(N, add(mul(d, setback + p.lap), mul(V, bv))), d, n: nP, t: p.tubeT });
  else if (mode === 'knife') {   // the gusset goes on in the tube past the lap, with its square corners: the slots take in all of it
    const da = dot(d, sx), dw = dot(d, wv), qa = dot(across, sx), qw = dot(across, wv), half = (Math.abs(dot(U, across)) > 0.7 ? bp.width : bp.depth) / 2, mid = dot(V, across) * bv;
    const ring = [[a0, w0], [a1, w0], [a1, w0 + wide], [a0, w0 + wide]].map(([a, w]) => [a * da + w * dw, a * qa + w * qw - mid]);
    const deep = Math.max(setback + p.lap, ...clipHalf(clipHalf(ring, (q) => half - q[1]), (q) => half + q[1]).map((q) => q[0]));
    slots = tubeSlots(conn, B, { tip: add(N, add(mul(d, deep), mul(nP, o))), d, n: nP, t: tg });
    if (setting(conn, 'slotCut') === 1) {   // the gusset's corners go farther into the tube than the lap: the weld is as long as the steel that touches, on both sides of the plate at both walls (an old gusset keeps the length it had)
      const wall = bp.kind === 'CHS' ? Math.sqrt(Math.max(0, half * half - tg * tg / 4)) : half, reach = (q) => { let m = -Infinity; ring.forEach((a, i) => { const b = ring[(i + 1) % ring.length]; if ((a[1] - q) * (b[1] - q) <= 0 && Math.abs(a[1] - b[1]) > 1e-9) m = Math.max(m, a[0] + (b[0] - a[0]) * (q - a[1]) / (b[1] - a[1])); }); return m; };
      welds[0].length = 2 * [-wall, wall].reduce((s, q) => s + Math.max(0, reach(q) - setback), 0);
    }
  }
  if (slots) problems.push(...slots.problems, ...lapProblems(B, nP, tb ? p.tubeT : tg, p.lap));
  welds.unshift({ conn: conn.id, kind: 'fillet', size: p.weld, between: [conn.support, gkey], length: 2 * foot, ...whereAt('conn.weld.gusset'), both: true });
  return { setbacks, ...(slots?.cuts.length ? { cuts: slots.cuts } : {}), plates, holes, bolts, welds, problems: [...new Set(problems)], info: { mode, setback } };
}

// ---- mitre (0.7.1 71.20) ----
const otherEnd = (e) => (e === 'start' ? 'end' : 'start');
const MITRE_MIN_ANGLE = 15;   // degrees between the two members; sharper is refused (the cut would run along the member)
/**
 * Where two I-shaped members meet end to end at an angle: [{ a, aEnd, b, bEnd, angle }] — a's end within 1 mm of b's end (their
 * reference lines share the node), not in line, among `ids` (all members if null). The angle is between the two members (90 = square).
 */
export function findMitres(state, ids = null) {
  const ms = state.members.filter((m) => m.type !== 'plate' && (!ids || ids.includes(m.id)) && getProfile(m.profile, state.profiles)?.kind === 'I');
  const out = [];
  const ends = pointGrid(2 * TOL); ms.forEach((m, i) => { ends.add(i, m.start); ends.add(i, m.end); });   // as in findSplices: only two with ends at one point, in the order of the double loop
  for (let i = 0; i < ms.length; i++) for (const j of [...new Set([...ends.near(ms[i].start), ...ends.near(ms[i].end)])].filter((k) => k > i).sort((p, q) => p - q)) {
    const A = ms[i], B = ms[j];
    for (const aEnd of ['start', 'end']) for (const bEnd of ['start', 'end']) {
      if (len(sub(A[aEnd], B[bEnd])) > TOL) continue;
      const eA = norm(sub(A[otherEnd(aEnd)], A[aEnd])), eB = norm(sub(B[otherEnd(bEnd)], B[bEnd]));
      const c = dot(eA, eB);
      if (c < -0.9998) continue;                                             // in line: a splice, not a mitre
      out.push({ a: A.id, aEnd, b: B.id, bEnd, angle: Math.acos(Math.max(-1, Math.min(1, c))) * 180 / Math.PI });
    }
  }
  return out;
}
/** Free mitre joints (neither end has a mitre yet) among `ids`. */
export function freeMitres(state, ids = null) {
  const taken = new Set(state.connections.filter((c) => c.type === 'mitre').flatMap((c) => [c.a + ':' + c.aEnd, c.b + ':' + c.bEnd]));
  return findMitres(state, ids).filter((j) => !taken.has(j.a + ':' + j.aEnd) && !taken.has(j.b + ':' + j.bEnd));
}
/** Free mitre joints like the given mitre (same two profiles, the same angle within half a degree). */
export function similarMitres(state, conn) {
  const byId = new Map(state.members.map((m) => [m.id, m]));
  const src = findMitres(state, [conn.a, conn.b]).find((j) => j.a === conn.a && j.aEnd === conn.aEnd && j.b === conn.b && j.bEnd === conn.bEnd)
    || findMitres(state, [conn.a, conn.b]).find((j) => j.b === conn.a && j.a === conn.b);
  if (!src) return [];
  const key = (j) => [byId.get(j.a).profile.toUpperCase(), byId.get(j.b).profile.toUpperCase()].sort().join('|');
  const k = key(src);
  return freeMitres(state).filter((j) => key(j) === k && Math.abs(j.angle - src.angle) <= 0.5);
}

/**
 * Mitre (0.7.1 71.20). ctx: { parts }. The section center lines of the two members must meet (within 1 mm; members on one
 * node meet there, or wherever their offsets take the center lines in the plane they share). n, the mitre plane's normal, points
 * from a's side to b's; `out` runs in the plane toward the outside corner; `w` across (the joint plane's normal).
 * Returns the usual connection result with `planes` [{ member, end, n (outward), p }] in place of setbacks.
 */
export function buildMitre(conn, ctx) {
  const A = ctx.parts.get(conn.a), B = ctx.parts.get(conn.b);
  const p = conn.params;
  if (!A || !B) return { problems: [t('conn.err.part-missing')] };
  if (A.profile.kind !== 'I' || B.profile.kind !== 'I') return { problems: [t('conn.err.mi-i')] };
  // the section center lines, and where they come closest
  const oA = add(A.frame.o, mul(A.frame.v, A.voff)), oB = add(B.frame.o, mul(B.frame.v, B.voff));
  const xA = A.frame.x, xB = B.frame.x;
  const bxd = dot(xA, xB), den = 1 - bxd * bxd;
  if (den < 1e-8) return { problems: [t('conn.err.mi-line')] };
  const r = sub(oA, oB), da = dot(xA, r), db = dot(xB, r);
  const sA = (bxd * db - da) / den, sB = (db - bxd * da) / den;
  const PA = add(oA, mul(xA, sA)), PB = add(oB, mul(xB, sB));
  if (len(sub(PA, PB)) > TOL) return { problems: [t('conn.err.mi-meet', { d: num(len(sub(PA, PB))) })] };
  const J = mul(add(PA, PB), 0.5);
  // each member must reach the joint with the end named (its far end on the other side)
  const reach = 2 * Math.max(A.profile.depth, B.profile.depth) + 50;
  const eA = conn.aEnd === 'end' ? mul(xA, -1) : xA, eB = conn.bEnd === 'end' ? mul(xB, -1) : xB;   // from the joint into each member
  for (const [P, e, end, o] of [[A, eA, conn.aEnd, oA], [B, eB, conn.bEnd, oB]]) {
    const near_ = add(o, mul(P.frame.x, end === 'start' ? 0 : P.frame.len));
    const far_ = add(o, mul(P.frame.x, end === 'start' ? P.frame.len : 0));
    if (len(sub(near_, J)) > reach || dot(sub(far_, J), e) <= 0) return { problems: [t('conn.err.mi-meet', { d: num(len(sub(near_, J))) })] };
  }
  const cosT = dot(eA, eB), angle = Math.acos(Math.max(-1, Math.min(1, cosT))) * 180 / Math.PI;
  if (cosT < -0.9998) return { problems: [t('conn.err.mi-line')] };
  if (angle < MITRE_MIN_ANGLE) return { problems: [t('conn.err.mi-sharp', { a: num(angle), min: MITRE_MIN_ANGLE })] };
  const n = norm(sub(eB, eA)), out = norm(mul(add(eA, eB), -1)), w = norm(cross(eA, eB));
  const problems = [];
  const inWebPlane = (P) => Math.abs(dot(w, P.frame.u)) > 0.9999;
  const square = (P) => inWebPlane(P) || Math.abs(dot(w, P.frame.v)) > 0.9999;
  if (!square(A) || !square(B)) problems.push(t('conn.warn.mi-twisted'));
  const ap = A.profile, bp = B.profile;
  if (Math.abs(ap.d - bp.d) > 1 || Math.abs(ap.bf - bp.bf) > 1) problems.push(t('conn.warn.mi-size', { a: ap.name, b: bp.name }));
  const plates = p.plates ? 1 : 0;
  if (plates && !(inWebPlane(A) && inWebPlane(B))) return { problems: [...problems, t('conn.err.mi-plates-web')] };
  const off = p.mGap / 2 + (plates ? p.tp : 0);
  const faceA = sub(J, mul(n, off)), faceB = add(J, mul(n, off));
  const planes = [{ member: conn.a, end: conn.aEnd, n, p: faceA }, { member: conn.b, end: conn.bEnd, n: mul(n, -1), p: faceB }];
  // a member's section edge lines (u, v from its center) cut by its face: [along out, across w] from the face's point
  const cutAt = (P, face, nn, u, v) => {
    const Q = add(add(P.frame.o, mul(P.frame.u, u)), mul(P.frame.v, v + P.voff));
    const k = dot(nn, sub(face, Q)) / dot(nn, P.frame.x);
    const X = sub(add(Q, mul(P.frame.x, k)), face);
    return [dot(X, out), dot(X, w)];
  };
  const corners = (P) => { const u2 = P.profile.width / 2, v2 = P.profile.depth / 2; return [[-u2, -v2], [u2, -v2], [u2, v2], [-u2, v2]]; };
  const cutA = corners(A).map(([u, v]) => cutAt(A, faceA, n, u, v)), cutB = corners(B).map(([u, v]) => cutAt(B, faceB, n, u, v));
  const all = [...cutA, ...cutB];
  const o0 = Math.min(...all.map((q) => q[0])), o1 = Math.max(...all.map((q) => q[0]));
  const w0 = Math.min(...all.map((q) => q[1])), w1 = Math.max(...all.map((q) => q[1]));
  const wm = (w0 + w1) / 2;
  const out_ = { setbacks: [], planes, plates: [], holes: [], bolts: [], welds: [], problems, info: { angle, cut: (180 - angle) / 2, J, n, out, w } };
  const d0 = p.hole;
  if (plates) {
    const width = p.mWidth || Math.round(w1 - w0);
    const s0 = o0 - p.extInner, s1 = o1 + p.extOuter;
    const plate = (key, member, face, toward) => {
      const c = add(add(face, mul(n, toward * p.tp / 2)), mul(w, wm));
      const st = add(c, mul(out, s0)), en = add(c, mul(out, s1));
      const f0 = frame(st, en, 0);
      const rot = Math.atan2(-dot(n, f0.u), dot(n, f0.v)) * 180 / Math.PI;
      return { key: conn.id + '.' + key, role: t('conn.role.mitre-plate'), profileName: plName(p.tp, width), material: p.plateGrade || 'A36',
        start: st, end: en, rotation: rot, position: 'middle', attachTo: member };
    };
    const pa = plate('pa', conn.a, faceA, 1), pb = plate('pb', conn.b, faceB, -1);
    out_.plates.push(pa, pb);
    // bolt rows along `out`: between the flanges (spread, or at a pitch about the middle), and one in the outside extension
    const inner = (P, face, nn) => [-1, 1].map((sg) => cutAt(P, face, nn, 0, sg * (P.profile.depth / 2 - P.profile.tf))[0]);
    const ia = inner(A, faceA, n), ib = inner(B, faceB, mul(n, -1));
    const c0 = Math.max(Math.min(...ia), Math.min(...ib)), c1 = Math.min(Math.max(...ia), Math.max(...ib));   // clear of both members' flanges
    const rows = Math.max(1, Math.round(p.rows));
    const ts = [];
    if (p.mPitch > 0) for (let i = 0; i < rows; i++) ts.push((c0 + c1) / 2 + ((rows - 1) / 2 - i) * p.mPitch);
    else {
      const a = c0 + p.weld + d0, b = c1 - p.weld - d0;
      for (let i = 0; i < rows; i++) ts.push(rows === 1 ? (a + b) / 2 : a + i * (b - a) / (rows - 1));
    }
    if (p.outRow) ts.push(o1 + p.extOuter / 2);
    const g = p.mGauge || Math.max(Math.ceil(2.4 * d0 / 5) * 5, Math.round(width / 2 / 5) * 5);
    const grip = 2 * p.tp + p.mGap, boltLen = ceil5(grip + p.allowance);
    for (const tt of ts) for (const sg of [1, -1]) {
      const M = add(J, add(mul(out, tt), mul(w, wm + sg * g / 2)));
      out_.holes.push({ target: pa.key, world: sub(M, mul(n, p.mGap / 2 + p.tp / 2)), face: 'plate', d: d0 });
      out_.holes.push({ target: pb.key, world: add(M, mul(n, p.mGap / 2 + p.tp / 2)), face: 'plate', d: d0 });
      out_.bolts.push({ conn: conn.id, d: p.boltD, length: boltLen, grip, grade: p.grade, head: sub(M, mul(n, p.mGap / 2 + p.tp)), axis: n, kind: 'BOLT' });
    }
    for (const [P, key] of [[A, pa.key], [B, pb.key]]) {
      const cosX = Math.abs(dot(n, P.frame.x));   // the cut runs across the web's depth: only what lies along the depth is longer on it, not the flanges' widths
      const round = P.profile.loops[0].reduce((s, [u, v], i, l) => { const q = l[(i + 1) % l.length]; return s + Math.hypot(q[0] - u, (q[1] - v) / cosX); }, 0);
      out_.welds.push({ conn: conn.id, kind: 'fillet', size: p.weld, between: [P.m.id, key], length: round, ...whereAt('conn.weld.mitre'), allRound: true });
    }
    // checks (warnings; EN 1993-1-8 Table 3.3 minimums as for end plates)
    const e2 = (width - g) / 2;
    if (e2 < enMin(1.2, d0)) problems.push(t('conn.warn.e2', { e: num(e2), min: num(1.2 * d0) }));
    if (g < enMin(2.4, d0)) problems.push(t('conn.warn.gauge', { gauge: num(g), min: num(2.4 * d0) }));
    const sorted = [...ts].sort((x, y) => x - y);
    for (let i = 1; i < sorted.length; i++) if (sorted[i] - sorted[i - 1] < enMin(2.2, d0) - 1e-6) { problems.push(t('conn.warn.pitch', { pitch: num(sorted[i] - sorted[i - 1]), min: num(2.2 * d0) })); break; }
    const e1 = Math.min(sorted[0] - s0, s1 - sorted[sorted.length - 1]);
    if (e1 < enMin(1.2, d0)) problems.push(t('conn.warn.e1', { e: num(e1), min: num(1.2 * d0) }));
    const between = ts.slice(0, rows);
    if (between.some((tt) => tt - d0 / 2 < c0 + p.weld - 1e-6 || tt + d0 / 2 > c1 - p.weld + 1e-6)) problems.push(t('conn.warn.mi-row-flange'));
    if (g / 2 - d0 / 2 < Math.max(ap.tw, bp.tw) / 2 + p.weld) problems.push(t('conn.warn.gauge-tight'));
    if (p.outRow && p.extOuter < 2 * enMin(1.2, d0)) problems.push(t('conn.warn.mi-out-row', { min: num(2 * 1.2 * d0) }));
    if (width < Math.max(ap.bf, bp.bf) - 1e-6) problems.push(t('conn.warn.mi-plate-narrow'));
  }
  // web stiffeners: a pair in each member, square to it, stiffDist past the far end of its cut
  if (p.stiffs) {
    for (const [P, e, face, nn, tag, end, o] of [[A, eA, faceA, n, 'a', conn.aEnd, oA], [B, eB, faceB, mul(n, -1), 'b', conn.bEnd, oB]]) {
      const pr = P.profile;
      const far = Math.max(...corners(P).map(([u, v]) => {
        const Q = add(add(P.frame.o, mul(P.frame.u, u)), mul(P.frame.v, v + P.voff));
        const k = dot(nn, sub(face, Q)) / dot(nn, P.frame.x);
        return dot(sub(add(Q, mul(P.frame.x, k)), J), e);
      }));
      const at = far + p.stiffDist + p.stiffT / 2;
      const reachFar = dot(sub(add(o, mul(P.frame.x, end === 'start' ? P.frame.len : 0)), J), e);   // the member's other end, from the joint
      if (at + p.stiffT / 2 > reachFar - 1e-6) { problems.push(t('conn.warn.mi-stiff-room')); continue; }
      const hS = pr.d - 2 * pr.tf, wS = (pr.bf - pr.tw) / 2, clip = pr.r > 0 ? Math.min(ceil5(pr.r + 3), maxStiffClip(wS, hS)) : 0;   // clip: its two corners at the web, clear of the section's fillets
      const C = add(J, mul(e, at));
      for (const sg of [1, -1]) {
        const c = add(C, mul(P.frame.u, sg * (pr.tw / 2 + wS / 2)));
        const st = sub(c, mul(P.frame.v, hS / 2)), en = add(c, mul(P.frame.v, hS / 2));
        const f0 = frame(st, en, 0);
        const rot = Math.atan2(-dot(e, f0.u), dot(e, f0.v)) * 180 / Math.PI;
        const key = conn.id + '.s' + tag + (sg > 0 ? '1' : '2'), w2 = wS / 2, c1 = clip, web = dot(frame(st, en, rot).u, P.frame.u) * sg > 0 ? -1 : 1;   // web: the side of the plate the member's web is on
        const pts = web < 0 ? [[0, -w2 + c1], [c1, -w2], [hS - c1, -w2], [hS, -w2 + c1], [hS, w2], [0, w2]] : [[0, -w2], [hS, -w2], [hS, w2 - c1], [hS - c1, w2], [c1, w2], [0, w2 - c1]];
        out_.plates.push({ ...(c1 > 0 ? { outline: { pts } } : {}), key, role: t('conn.role.mitre-stiffener'), profileName: plName(p.stiffT, wS), material: p.plateGrade || 'A36',
          start: st, end: en, rotation: rot, position: 'middle', attachTo: P.m.id });
        out_.welds.push({ conn: conn.id, kind: 'fillet', size: Math.min(p.weld, p.stiffT), between: [P.m.id, key], length: 2 * (hS - 2 * clip) + 4 * (wS - clip), ...whereAt('conn.weld.mitre-stiffener'), both: true });
      }
    }
  }
  out_.problems = [...new Set(problems)];
  return out_;
}

const num = (v) => String(Number(Number(v).toFixed(1)));
/** A plate's section name: its thickness as plateName gives it, its width to 0.1 mm. */
const plName = (T, w) => plateName(T, num(w));
export { isVertical, ceil5, num, plName, grooveOf, grooveProblems, flangeGrooves, webFaceAt, memberOf };

// ---- the kinds of this file (conn-kinds.js says what each entry means; a purlin cleat is in purlin.js) ----
const lowEnd = (m) => (!m || m.start[2] <= m.end[2] ? 'start' : 'end');   // the foot a base plate goes under (buildBasePlate)
const memberOf = (state, id) => state.members.find((m) => m.id === id);
/** Which end of splice piece b is at the joint: only a's is stored. */
function endOfB(state, c) {
  const A = memberOf(state, c.a), B = memberOf(state, c.b);
  if (!A || !B) return null;
  const J = A[c.aEnd]; return len(sub(B.start, J)) <= len(sub(B.end, J)) ? 'start' : 'end';
}
/** Two pieces: the upper one waits for the lower one; level pieces: the second named waits for the first. */
function lowerFirst(state, c) {
  const A = memberOf(state, c.a), B = memberOf(state, c.b);
  if (!A || !B) return [];
  return Math.min(A.start[2], A.end[2]) > Math.min(B.start[2], B.end[2]) + 1 ? [[A.id, B.id]] : [[B.id, A.id]];
}
const PIECES = {
  ids: ['a', 'b'], members: (c) => [c.a, c.b], carried: lowerFirst,
  rows: (c) => [['app.k.piece-a', { member: c.a }], ['app.k.piece-b', { member: c.b }]],
};
const beamEnd = (type, more) => defineKind(type, {
  beamEnd: true, members: (c) => [c.beam, c.column],
  free: (state, ids) => { const taken = takenBeamEnds(state.connections); return (kindHas({ type, params: {} }, 'columnsOnly') ? findJoints(state).filter((j) => !ids || ids.includes(j.beam)) : findBeamEnds(state, ids)).filter((j) => !taken.has(j.beam + ':' + j.end)).map((j) => rowOf(type, j)); },
  similar: (state, c) => similarJoints(state, c).map((j) => rowOf(type, j)),
  texts: { undo: 'app.undo.similar.endplate', none: 'app.similar.endplate.none', added: 'app.similar.joints' },
  ...more,
});
export { copesAt, offWeb, beamEnd, num as numText };   // for the kinds in files of their own
const threeIfGrooved = (c) => (c.params.fJoint > 0 ? 3 : 1);

beamEnd('endplate', {
  defaults: ENDPLATE_DEFAULTS, columnsOnly: true, build: buildEndPlate, plated: true, closes: true, breaks: 2, en: true, extraEn: EN_EXTRA.endplate,
  hides: (p, k) => weldHides(p, k, 'f') || haunchHides(p, k), weldLines: threeIfGrooved,
});
beamEnd('sheartab', { defaults: SHEARTAB_DEFAULTS, build: buildShearTab, analysis: 'pinned', breaks: 1, en: true, extraEn: EN_EXTRA.sheartab });
beamEnd('clipangle', {
  defaults: CLIPANGLE_DEFAULTS, build: buildClipAngles, analysis: 'pinned', weldsEnd: (c) => !!c.params?.webWeld, hides: (p, k) => seatHides(p, k), weldLines: (c) => (c.params?.webWeld === 1 && c.params.colJoin > 0 ? 2 : 1), nick: (c) => (c.params?.seat === 1 ? 'seat' : null),
});
beamEnd('moment', { defaults: MOMENT_DEFAULTS, columnsOnly: true, build: buildMoment, hides: (p, k) => weldHides(p, k), weldLines: () => 3 });
defineKind('baseplate', {
  defaults: BASEPLATE_DEFAULTS, ids: ['column'], members: (c) => [c.column], build: buildBasePlate,
  endAt: (state, c, id) => (c.column === id ? lowEnd(memberOf(state, id)) : null), holds: (state, c) => [[c.column, 'start'], [c.column, 'end']],
  takes: (c) => ['base:' + c.column], taken: 'model.err.base-taken', fits: () => true,
  free: (state, ids) => { const has = new Set(state.connections.filter((c) => c.type === 'baseplate').map((c) => c.column)), by = new Map(state.members.map((m) => [m.id, m])); return (ids || [...by.keys()]).filter((id) => by.get(id)?.type === 'column' && !has.has(id)).map((column) => ({ type: 'baseplate', column })); },
  similar: (state, c) => similarColumns(state, c).map((column) => ({ type: 'baseplate', column })),
  texts: { undo: 'app.undo.similar.baseplate', none: 'app.similar.baseplate.none', added: 'app.similar.columns' },
  weldsEnd: () => true, closes: true, en: true, extraEn: EN_EXTRA.baseplate, drawnAs: null, movesWithEnd: true, bolts: 'app.k.anchor-rods',
  hides: (p, k) => weldHides(p, k, 'f'), weldLines: threeIfGrooved, rows: (c) => [['app.k.column', { member: c.column }]],
  note: (c) => {
    const p = c.params; if (!p.washers || (p.washerSize && p.washerT)) return null;
    const row = dg1Row(p.rodD), r1 = (v) => String(Math.round(v * 10) / 10);
    return row ? t('app.conn.washer-dg1', { size: r1(p.washerSize || row.washer), t: r1(p.washerT || row.washerT), rod: r1(row.rod) }) : t('conn.warn.washer-size');
  },
});
defineKind('splice', {
  ...PIECES, defaults: SPLICE_DEFAULTS, build: buildSplice, joins: true,
  place: (c) => ({ a: c.a, aEnd: c.aEnd === 'start' ? 'start' : 'end', b: c.b }), endKeys: { a: 'aEnd' },
  endAt: (state, c, id) => (c.a === id ? c.aEnd : c.b === id ? endOfB(state, c) : null),
  takes: (c) => ['splice:' + c.a + ':' + c.aEnd, 'splice:' + [c.a, c.b].sort().join('|')], taken: 'model.err.splice-taken',
  free: (state, ids) => freeSplices(state, ids).map((j) => rowOf('splice', j)), similar: (state, c) => similarSplices(state, c).map((j) => rowOf('splice', j)),
  texts: { undo: 'app.undo.splice', none: 'app.splice.none', added: 'app.splice.added2' },
});
defineKind('mitre', {
  ...PIECES, defaults: MITRE_DEFAULTS, build: buildMitre, endKeys: { a: 'aEnd', b: 'bEnd' }, takes: (c) => ['mitre:' + c.a + ':' + c.aEnd, 'mitre:' + c.b + ':' + c.bEnd],
  free: (state, ids) => freeMitres(state, ids).map((j) => rowOf('mitre', j)), similar: (state, c) => similarMitres(state, c).map((j) => rowOf('mitre', j)),
  texts: { undo: 'app.undo.mitre', none: 'app.mitre.none', added: 'app.mitre.added' },
  rows: (c, x) => { const r1 = (v) => String(Math.round(v * 10) / 10); return [...PIECES.rows(c), ...(x.info ? [['app.k.angle', { text: t('app.conn.mitre-angle', { angle: r1(x.info.angle), cut: r1(x.info.cut) }) }]] : [])]; },
});
defineKind('gusset', {
  defaults: GUSSET_DEFAULTS, ids: ['brace', 'support'], main: 'support', members: (c) => [c.support, c.brace], endKeys: { brace: 'end' }, build: buildGusset, scans: true,   // it is cut back clear of every member at its joint
  fits: (c, member) => member(c.brace)?.type === 'brace' && !!member(c.support) && c.brace !== c.support, takes: (c) => ['brace:' + c.brace + ':' + c.end],
  carried: (state, c) => [[c.brace, c.support]], en: true, extraEn: EN_EXTRA.gusset, turns: true, weldLines: () => 3,
  free: (state, ids) => (ids ? gussetsFor(state, ids) : freeBraceEnds(state)).map((j) => ({ ...rowOf('gusset', j), ...(j.params ? { params: j.params } : {}) })), similar: (state, c) => similarBraceEnds(state, c).map((j) => rowOf('gusset', j)),
  texts: { undo: 'app.undo.gusset', none: 'app.gusset.none', added: 'app.gusset.added' },
  hides: (p, k, x) => gussetHides(p, k, x.profile(x.c.brace)?.kind, x.profile(x.c.support)?.kind === 'PL'),
  // a mirror puts a bolted tube's gusset on the mirrored side: the side is counted from the brace and the support's direction, so a support turned end for end has changed it already
  mirrored: (c, { moved, turned }) => (c.params.tube === 1 && moved.has(c.brace) && !turned.has(c.support) ? { tubeSide: c.params.tubeSide ? 0 : 1 } : null),
  rows: (c) => [['app.k.brace', { member: c.brace }], ['app.k.end', { end: c.end }], ['app.k.support', { member: c.support }]],
  // a new gusset cuts its tube; one from a file or a copy says for itself (slotCut left out: the slot is only a note, as it was before there were slots)
  starts: (state, c) => { const b = tubeBrace(state, c), deep = b ? ceil5(Math.max(b.width, b.depth)) : 0; return b ? { slotCut: 1, ...(deep > GUSSET_DEFAULTS.lap ? { lap: deep } : {}) } : {}; },   // the lap: no less than the tube is deep
});
defineParams({
  slotCut: { label: 'conn.param.slot-cut', help: 'conn.help.slot-cut', choices: [0, 1] },
  slotGap: { label: 'conn.param.slot-gap', help: 'conn.help.slot-gap' },
  slotEnd: { label: 'conn.param.slot-end', help: 'conn.help.slot-end', choices: [0, 1] },
});
// the way the slots of a tab's or of the angles' holes at the column run (version 0.17): 0 along the beam or across the leg, 1 up and down
/** Has it slots that run up and down? A build that does not know them would make them level. */
export const slotsUp = (c) => c?.params?.slotUp === 1 && (c.params.slot > 0 || c.params.slotCol > 0);
defineParams({ slotUp: { label: 'conn.param.slot-up', help: 'conn.help.slot-up', choices: [0, 1] } });
extendKind('sheartab', { params: { slotUp: 0 }, hides: (p, k) => k === 'slotUp' && !(p.slot > 0) });
extendKind('clipangle', { params: { slotUp: 0 }, hides: (p, k) => (k === 'slotUp' && (!(p.slotCol > 0) || p.seat === 1 || p.caSkew === 1)) || ((k === 'slotUp' || k === 'slotCol') && p.colJoin > 0) });
extendKind('gusset', { params: { slotCut: 0, slotGap: 3, slotEnd: 0 }, hides: (p, k, x) => k.startsWith('slot') && (!['RHS', 'CHS'].includes(x.profile(x.c.brace)?.kind) || (k !== 'slotCut' && p.slotCut !== 1)) });
function tubeBrace(state, c) { const m = state.members.find((x) => x.id === c.brace), p = m && getProfile(m.profile, state.profiles); return p?.kind === 'RHS' || p?.kind === 'CHS' ? p : null; }
/** The connections whose tube is not cut for its plate yet (its slot is a note): among `refs` (ids of connections or members), or all. */
export function uncutSlots(state, refs = null) {
  return state.connections.filter((c) => c.type === 'gusset' && (!refs || refs.has(c.id) || membersOf(c).some((id) => refs.has(id))) && tubeBrace(state, c) && setting(c, 'slotCut') !== 1);
}
