/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — codes, roles and clause names; the words a person reads come from the app's language file (rc.*) */
/**
 * elements.js — reinforced concrete beams, columns, slabs and walls and the bars in them (cc-rc, 0.9 RC.1, session rc-09). No DOM, no
 * words: errors and checks are codes + numbers; the app words them. Millimetres, z up. Results are for checking by an engineer.
 *
 *   cleanSettings(s)                    → settings (design code, materials, exposure, stock length, lap rules; bar-settings.js: what was chosen beside those)
 *   cleanElement(e, bars)               → { ok, element } | { ok: false, code, vars }   untrusted input, field by field
 *   elementBars(el, ctx)                → { groups, laps, anchors, body, info }          every bar of the element, placed
 *   checkElement(el, res, ctx)          → [check]                                         cover, spacing, steel, laps, anchorage
 *   ctx = { bars (Map name → bar, rebar.js BARS), settings, elements (all), footings (all), names? (Map id → what it is called) }; one ctx is for one state: what is found of the joints is kept in it
 *   group = { role, bar, shape, dims, length, rc, polys: [[pts]], count }   one bar type of the element, each poly one bar's vertices
 *   lap   = { role, bar, at (mm along the run), req, provided, auto, clause, terms, kind 'tension' | 'compression' }
 *   check = { id, code, status 'ok' | 'fail' | 'note', severity 'error' | 'warning' | 'note', clause, req?, found?, unit?, vars }
 *
 * Beam { a, b: top-of-beam centre line ends; w, h; cover (clear, to the stirrups); top, bot { bar, n }; skin { bar, n per face };
 *        stir { bar, hook 135 | 90, s (middle), ends { len, s }, first }; ends { top, bot: 'hook' | 'straight' };
 *        sup [start, end] support length (0 = not known; a column of this model at an end is found by itself); lap { top, bot } (0 = auto) }
 *   Bars run between the supports' far faces less cover (or the beam ends less cover), hooked or straight; longer than the stock
 *   length → lapped at equal steps (every bar lapped at the same section: ACI Class B unless set, EN α6 for 100 %).
 *   under: true | false: below or above the beams it crosses in a column, whatever the rule says (joints.js; only with settings.fit)
 *   frame, pu: what somebody said of it for the rules of moment frames (seismic-beam.js)
 *   With settings.fitGap its main bars between the corners are set beside the bars of the columns (aside.js), and what still shares a place is said.
 *   With settings.fit the stirrups stop at the faces of each column the beam passes, with the end zones of every span, and beams that cross have their bars one under the other.
 *   Stirrups are closed ties with two 135° hooks (or 90°), first at `first` from each support face, at ends.s over ends.len, s between.
 * Column { x, y, z0, z1, w (local x), d (local y), rot, cover, long { bar, nw, nd } (bars on a w face and a d face, corners counted
 *        on both), ties { bar, hook, s, ends { len, s }, first }; top: 'splice' (bars go on a lap length above z1 for the column
 *        above) | 'hook' (90° hooks into the floor) | 'straight'; lap (0 = auto) }
 *        ties.inner, innerDropped: the ties of the bars between the corners (inner-ties.js); absent = none. A 0.17 column has crossTies for it: read, and written as ties.inner (crossties.js)
 *        frame, pu, vs, start, rise: what somebody said of it for the rules of moment frames, and where its bars begin and how far they go on over its top (seismic.js)
 *        crank: true | false: its bars are bent into the lap of a narrower column above, or not, whatever the project says (settings.crank, crank.js)
 * Slab { x, y (middle), L (local x), B, rot, z (top), t, cover { bot, top }; bot { on?, u, v } (on is there only when it is false: no bottom layer, bars or mesh, as on steel deck) and top { on, u, v } mats ({ bar, s });
 *        edges { on, bar, s } U-bars round the free edges; open [{ x, y (middle, from the slab's middle), w, h }]; trim { bar }; lap }
 *        outline [[x, y], …] only where it was drawn by points (outline.js): from x, y, before the turn. L and B are then the size of its box, always worked out from it, and x, y stays where it is when a corner moves
 * Wall { a, b ([x, y], the wall's centre line), z0, z1, t, cover, faces 1 | 2, u (horizontal) and v (vertical)
 *        { bar, s }; open [{ at (from a), sill (from z0), w, h }]; ends { on, bar } U-bars at both ends; top 'splice' | 'straight';
 *        trim { bar }; lap }
 *        rise only where it is curved (wall-arc.js): how far the middle of the centre line is from the straight line a to b, + to the left. `at` and `w` of its openings, and all else typed along the wall, are then along that centre line;
 *        bend 'shop' | 'site': how its level bars are brought to the curve, where somebody says it and not the table (bend-rule.js). Its groups also have `flat`: the same bars on the unrolled wall, one for each of `polys`
 *        tops [start, end] or [start, end, at, peak] only where the top is not level (outline.js): over z0. z1 is then its highest point, always worked out from it
 * Walls with a sloped top and slabs by points (panel-shape.js): every bar ends at the cover of the real edge, a bar follows each slope on each face, and mesh, bars that go on into a wall above and
 *   U-bars round a slab's edges are not made: the checks say so where the record asks for them.
 * Openings: bars crossing one (within cover) stop at cover from its edge; trimmers each side carry half the area cut, in the same
 * layer, an anchorage length past each corner — DetailCraft's starting rule, not a code clause (said in the check list as a note).
 *   A trimmer stops at the cover before another opening in its way; where that leaves it less than the anchorage length, or no way past its own opening (then there is none), trim-short says so,
 *   with words for the cause (say): trim-short-open (stopped short), -left (left out), -left-open (both), -left-edge (left out, and the edge of the panel cuts the rest) and -none (no trimmer at all).
 * U-bars at an edge have legs of one lap length, to lap with the bars they close. Where an opening or the other edge leaves less than that, a closed tie (role edge-tie) goes round
 *   the concrete there instead: it closes the edge without a lap. Where a tie cannot be bent either, there is none. Both are said (edge-open, edge-long and their -none), for an engineer to decide.
 */
import { develop, hookDevelop, lap as lapLen, roundUp, fctm, ACI, EC2 } from './anchorage.js';
import { cleanLapPlan, lapShare, planRun, lapMarks, layerKey, lapShareAt, runPieces } from './laps.js';   // 0.14 MW.501, MW.1410
import { bend, hookTail, outDims, cutLength, closedTie } from './bars.js';
import { innerOfCrossTies, farFromHeld } from './crossties.js';
import { crankOf, bendTies, columnsAbove } from './crank.js';
import { columnCage } from './column-cage.js';
import { crankNotes, belowNotes, tieNotes } from './column-notes.js';
import { frameOf, clearParts, frameChecks, FORCE_MOST, SHORT, OWN } from './seismic.js';
import { beamSpans, beamChecks } from './seismic-beam.js';
import { jointsOfColumn, tieRuns, topOfTies, moreTies, JOINT_S } from './joint-ties.js';
import { cleanRule, setOut } from './setout.js';   // 0.14 MW.586
import { cleanBarSettings, CRANK_MOST } from './bar-settings.js';
import { hookFactors, coreAt } from './hook-factors.js';
import { cleanInner, freeBars } from './inner-ties.js';
import { beamPlaces, spansOf, arrange } from './joints.js';
import { sideways, shares } from './aside.js';
import { placedBody, placedBars, dapLimits } from './placed.js';   // MW.1506: dapped ends and corbels placed on members
import { cleanMeshLayers, layMesh, assignMarks, MESH_LAYERS, FACE_OF } from './mesh.js';
import { layRing } from './mesh-ring.js';
import { cleanTops, cleanOutline, roofAt, rectInside, slabBox, ringOf, ringRuns, innerCorner, MISS } from './outline.js';   // a sloped top, a slab by points
import { cleanCode } from '../codes/codes.js';
import { squared, fromFoot, lineOf, lapsOf, beside, pastOpening, pastOthers, slopeBars, APART } from './panel-shape.js';   // and their bars
import { geoOf } from '../gwall.js';
import { isArc, cleanRise, flatOf, arcBox, layerAt, uprightK, levelBar, arcForm, legGap, legHits, endU, endRoom, endTie, arcChecks } from './wall-arc.js';   // a curved wall
import { sprung, inBendTable } from './bend-rule.js';

export const KINDS = ['beam', 'column', 'slab', 'wall'];
export const SETTINGS_DEFAULTS = Object.freeze({ code: 'aci', fc: 28, fy: 420, lambda: 1, coating: 'none', exposure: 'interior', stock: 12000, lapClear: 5, lapArc: 20, lapClass: 'B', colLap: 'compression', gammaC: 1.5, gammaS: 1.15, alphaCt: 1.0 });

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const len = (a) => Math.hypot(a[0], a[1], a[2]);
const norm = (a) => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const r1 = (v) => Math.round(v * 10) / 10;
const num = (v, lo, hi) => { const n = Number(v); return Number.isFinite(n) && n >= lo && n <= hi ? n : null; };
const text = (v, max) => String(v ?? '').replace(/[\u0000-\u001f\u007f‪-‮⁦-⁩]/g, '').trim().slice(0, max);

// ---------------------------------------------------------------- settings and elements (untrusted input)

export function cleanSettings(s = {}) {
  const o = { ...SETTINGS_DEFAULTS };
  if (!s || typeof s !== 'object') return o;
  { const c = cleanCode(s.code); if (c) o.code = c; }
  for (const [k, lo, hi] of [['fc', 10, 120], ['fy', 200, 700], ['lambda', 0.75, 1], ['stock', 3000, 24000], ['lapClear', 0, 20], ['lapArc', 3, 1000], ['gammaC', 1, 2], ['gammaS', 1, 1.5], ['alphaCt', 0.8, 1]]) { const v = num(s[k], lo, hi); if (v !== null) o[k] = v; }
  if (['none', 'epoxy', 'galvanized'].includes(s.coating)) o.coating = s.coating;
  if (['interior', 'exposed', 'earth'].includes(s.exposure)) o.exposure = s.exposure;
  if (s.lapClass === 'A' || s.lapClass === 'B') o.lapClass = s.lapClass;
  if (s.colLap === 'compression' || s.colLap === 'tension') o.colLap = s.colLap;
  for (const k of ['lapClear', 'lapArc']) if (o[k] === SETTINGS_DEFAULTS[k]) delete o[k];   // kept only when they are not the usual ones (barlaps.js has those), so older files read and write as before
  return Object.assign(o, cleanBarSettings(s).out);
}

export const DEFAULTS = Object.freeze({
  beam: { w: 300, h: 600, cover: 40, top: { bar: '#6', n: 2 }, bot: { bar: '#7', n: 3 }, skin: { bar: '#4', n: 0 }, stir: { bar: '#3', hook: 135, s: 250, ends: { len: 1200, s: 125 }, first: 50 }, ends: { top: 'hook', bot: 'straight' }, sup: [0, 0], lap: { top: 0, bot: 0 } },
  column: { w: 400, d: 400, rot: 0, cover: 40, long: { bar: '#8', nw: 3, nd: 3 }, ties: { bar: '#3', hook: 135, s: 300, ends: { len: 600, s: 150 }, first: 50 }, top: 'splice', lap: 0 },
  slab: { rot: 0, t: 200, cover: { bot: 20, top: 20 }, bot: { u: { bar: '#4', s: 200 }, v: { bar: '#4', s: 200 } }, top: { on: true, u: { bar: '#4', s: 300 }, v: { bar: '#4', s: 300 } }, edges: { on: false, bar: '#4', s: 300 }, open: [], trim: { bar: '#5' }, lap: 0 },
  wall: { t: 250, cover: 25, faces: 2, u: { bar: '#4', s: 300 }, v: { bar: '#5', s: 300 }, open: [], ends: { on: true, bar: '#4' }, top: 'straight', trim: { bar: '#5' }, lap: 0 },
});

const vec = (v, n) => (Array.isArray(v) && v.length === n && v.every((x) => Number.isFinite(Number(x)) && Math.abs(Number(x)) <= 1e7) ? v.map(Number) : null);
const bad = (code, vars = {}) => ({ ok: false, code, vars });
/** A number from a box of the page, refused: the box (its language key) and the range; `code` when it is not a number at all. */
const outside = (code, box, v, lo, hi) => (Number.isFinite(Number(v)) ? bad('range', { box, lo, hi }) : bad(code));
/** The cover of a slab or a wall (mm), and its refusal. A beam's and a column's starts at 10, which is what bad('cover') says. */
const THIN_COVER = [5, 150], thinCover = (v) => num(v, ...THIN_COVER), badThin = (box) => bad('range', { box, lo: THIN_COVER[0], hi: THIN_COVER[1] });
/** An opening's four numbers, [name, lowest, highest], as the columns of its table: from the middle of a slab, from the start and base of a wall. */
const SLAB_OPENING = [['x', -1e5, 1e5], ['y', -1e5, 1e5], ['w', 50, 1e5], ['h', 50, 1e5]], WALL_OPENING = [['at', 0, 1e5], ['sill', 0, 1e5], ['w', 50, 1e5], ['h', 50, 1e5]];
/** { ok, open } or the refusal of the first number that cannot be; `box`: the start of the columns' language keys. */
function cleanOpening(o, ranges, box) {
  const open = {};
  for (const [k, lo, hi] of ranges) { const v = num(o?.[k], lo, hi); if (v === null) return outside('opening', box + k, o?.[k], lo, hi); open[k] = v; }
  return { ok: true, open };
}

/** Center spacing of a beam rule that is missing its own (mm). */
export const BEAM_SPACING = 150;

/** A bar spec { bar, s } or { bar, n }. */
function barSpec(x, bars, keys, def) {
  const o = { bar: String(x?.bar ?? def.bar) };
  if (!bars.has(o.bar)) return null;
  for (const [k, lo, hi] of keys) { const v = num(x?.[k] ?? def[k], lo, hi); if (v === null) return null; o[k] = k === 'n' || k === 'nw' || k === 'nd' ? Math.round(v) : v; }
  let rule = keys.some(([k]) => k === 's') ? cleanRule(x?.rule) : null;   // MW.586: written only when it is not today's way
  if (!rule && keys.length === 1 && keys[0][0] === 'n' && keys[0][1] === 2) {   // beam main bars: smallest clear gap (MW.631), largest spacing and number at a spacing
    const q = x?.rule?.k === 'max' ? { k: 'max' } : cleanRule(x?.rule);   // 'max' is written here: a beam with no rule means the typed number
    if (q && q.k !== 'fixed') rule = q;
    if (rule && rule.k !== 'clear') { const s = num(x?.s ?? BEAM_SPACING, 10, 2000); if (s === null) return null; o.s = s; }   // saved only with these two rules
  }
  if (rule) o.rule = rule;
  return o;
}
function zones(x, def) {
  const o = { bar: String(x?.bar ?? def.bar), hook: Number(x?.hook ?? def.hook) === 90 ? 90 : 135 };
  const s = num(x?.s ?? def.s, 40, 1000), es = num(x?.ends?.s ?? def.ends.s, 40, 1000), el = num(x?.ends?.len ?? def.ends.len, 0, 1e5), f = num(x?.first ?? def.first, 10, 500);
  if ([s, es, el, f].some((v) => v === null)) return null;
  const out = { ...o, s, ends: { len: el, s: es }, first: f };
  const r = cleanRule(x?.rule), re = cleanRule(x?.ends?.rule);   // MW.586: set-out rule of the middle and of an end zone
  if (r) out.rule = r; if (re) out.ends.rule = re;
  return out;
}

const given = (v) => v !== undefined && v !== null;
/** The outline of a slab: { L, B, outline }, or its refusal. A plain rectangle has none, but only with its middle at x, y: nothing is moved to it here. In a live session each field goes by
 *  itself and the later one stays, so with a middle that moved a slab could have the place one person gave it and the corners of another. */
function slabShape(pts) {
  const r = cleanOutline(pts); if (r.why) return bad('outline', { why: r.why, ...r.vars });
  const [x0, y0, x1, y1] = r.box, middle = Math.abs(x0 + x1) / 2 <= MISS && Math.abs(y0 + y1) / 2 <= MISS;
  return { ...slabBox({ outline: [[x0, y0], [x1, y1]] }), outline: r.outline || (middle ? null : [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]) };
}

export function cleanElement(e, bars) {
  if (!e || typeof e !== 'object' || !KINDS.includes(e.kind)) return bad('kind');
  const D = DEFAULTS[e.kind];
  const out = { kind: e.kind, name: text(e.name, 40) };
  if (e.bars === 'imported') out.bars = 'imported';   // an IFC host: its bars came in as loose bars, none are generated
  if (e.kind === 'beam') {
    const a = vec(e.a, 3), b = vec(e.b, 3);
    if (!a || !b) return bad('position');
    if (len(sub(b, a)) < 300) return bad('short', { min: 300 });
    if (Math.abs(norm(sub(b, a))[2]) > 0.95) return bad('vertical-beam');
    const w = num(e.w ?? D.w, 100, 3000), h = num(e.h ?? D.h, 100, 5000), c = num(e.cover ?? D.cover, 10, 150);
    if (w === null || h === null) return bad('size'); if (c === null) return bad('cover');
    const top = barSpec(e.top, bars, [['n', 2, 30]], D.top), bot = barSpec(e.bot, bars, [['n', 2, 30]], D.bot), skin = barSpec(e.skin, bars, [['n', 0, 12]], D.skin);
    const stir = zones(e.stir, D.stir);
    if (!top || !bot || !skin) return bad('bars'); if (!stir || !bars.has(stir.bar)) return bad('stirrups');
    const ends = { top: e.ends?.top === 'straight' ? 'straight' : e.ends?.top === 'hook' ? 'hook' : D.ends.top, bot: e.ends?.bot === 'hook' ? 'hook' : e.ends?.bot === 'straight' ? 'straight' : D.ends.bot };
    const sup = [0, 1].map((i) => num(e.sup?.[i] ?? 0, 0, 5000) ?? 0);
    const lp = { top: num(e.lap?.top ?? 0, 0, 20000) ?? 0, bot: num(e.lap?.bot ?? 0, 0, 20000) ?? 0 };
    Object.assign(out, { a, b, w, h, cover: c, top, bot, skin, stir, ends, sup, lap: lp });
    if (typeof e.under === 'boolean') out.under = e.under;
    if (OWN.includes(e.frame)) out.frame = e.frame; if (typeof e.pu === 'number' && num(e.pu, 0, FORCE_MOST) !== null) out.pu = e.pu;
  } else if (e.kind === 'column') {
    const x = num(e.x, -1e7, 1e7), y = num(e.y, -1e7, 1e7), z0 = num(e.z0, -1e6, 1e6), z1 = num(e.z1, -1e6, 1e6);
    if ([x, y, z0, z1].some((v) => v === null)) return bad('position');
    if (z1 - z0 < 300) return bad('short', { min: 300 });
    const w = num(e.w ?? D.w, 150, 3000), d = num(e.d ?? D.d, 150, 3000), c = num(e.cover ?? D.cover, 10, 150), rot = num(e.rot ?? 0, -360, 360);
    if (w === null || d === null) return bad('size'); if (c === null) return bad('cover'); if (rot === null) return outside('position', 'rc.f.rot', e.rot, -360, 360);
    const long = barSpec(e.long, bars, [['nw', 2, 20], ['nd', 2, 20]], D.long), ties = zones(e.ties, D.ties);
    if (!long) return bad('bars'); if (!ties || !bars.has(ties.bar)) return bad('stirrups');
    const top = ['splice', 'hook', 'straight'].includes(e.top) ? e.top : D.top;
    const held = cleanInner(e.crossTies === undefined ? e.ties?.inner : innerOfCrossTies(e.crossTies), long.nw, long.nd, e.innerDropped); if (held.inner) ties.inner = held.inner; if (held.dropped) out.innerDropped = held.dropped;
    Object.assign(out, { x, y, z0, z1, w, d, rot, cover: c, long, ties, top, lap: num(e.lap ?? 0, 0, 20000) ?? 0 });
    if (typeof e.crank === 'boolean') out.crank = e.crank;
    if (OWN.includes(e.frame)) out.frame = e.frame;
    for (const [k, lo, hi] of [['pu', 0, FORCE_MOST], ['vs', 0, FORCE_MOST], ['start', 1, 20000], ['rise', 1, 20000]]) if (typeof e[k] === 'number' && num(e[k], lo, hi) !== null) out[k] = e[k];
  } else if (e.kind === 'slab') {
    const x = num(e.x, -1e7, 1e7), y = num(e.y, -1e7, 1e7), z = num(e.z, -1e6, 1e6), by = given(e.outline) ? slabShape(e.outline) : null, t = num(e.t ?? D.t, 80, 3000), rot = num(e.rot ?? 0, -360, 360);
    if (by?.ok === false) return by;
    const least = by?.outline ? 300 - MISS : 300, L = num(by ? by.L : e.L, least, 1e5), B = num(by ? by.B : e.B, least, 1e5);
    if ([x, y, rot].some((v) => v === null)) return bad('position'); if (z === null) return outside('position', 'rc.f.z', e.z, -1e6, 1e6); if (L === null || B === null || t === null) return bad('size');
    const cb = thinCover(e.cover?.bot ?? D.cover.bot), ct = thinCover(e.cover?.top ?? D.cover.top);
    if (cb === null) return badThin('rc.f.cover.bot'); if (ct === null) return badThin('rc.f.cover.top');
    const S = [['s', 50, 1000]];
    const bot = { u: barSpec(e.bot?.u, bars, S, D.bot.u), v: barSpec(e.bot?.v, bars, S, D.bot.v) };
    if (e.bot?.on === false) bot.on = false;
    const top = { on: e.top?.on === undefined ? D.top.on : !!e.top.on, u: barSpec(e.top?.u, bars, S, D.top.u), v: barSpec(e.top?.v, bars, S, D.top.v) };
    const edges = { on: !!e.edges?.on, ...(barSpec(e.edges, bars, S, D.edges) || {}) };
    const trim = { bar: bars.has(String(e.trim?.bar)) ? String(e.trim.bar) : D.trim.bar };
    if (!bot.u || !bot.v || !top.u || !top.v || !edges.bar) return bad('bars');
    const open = [];
    for (const o of (Array.isArray(e.open) ? e.open : []).slice(0, 50)) {
      const r = cleanOpening(o, SLAB_OPENING, 'rc.open.'); if (!r.ok) return r;
      const { x: ox, y: oy, w: ow, h: oh } = r.open;
      if (by?.outline ? !rectInside(by.outline, [ox - ow / 2, oy - oh / 2, ox + ow / 2, oy + oh / 2], Math.max(cb, ct)) : Math.abs(ox) + ow / 2 > L / 2 - cb || Math.abs(oy) + oh / 2 > B / 2 - cb) return bad('opening-fit', by?.outline ? { n: open.length + 1 } : {});
      open.push({ x: ox, y: oy, w: ow, h: oh });
    }
    Object.assign(out, { x, y, z, L, B, t, rot, cover: { bot: cb, top: ct }, bot, top, edges, open, trim, lap: num(e.lap ?? 0, 0, 20000) ?? 0 });
    if (by?.outline) out.outline = by.outline;
    const mm = cleanMeshLayers('slab', e.mesh); if (mm.mesh) out.mesh = mm.mesh; if (mm.mesh && by?.outline && e.meshPts === true) out.meshPts = true; if (mm.dropped.length) out.meshDropped = mm.dropped;
  } else {
    const a = vec(e.a, 2), b = vec(e.b, 2), z0 = num(e.z0, -1e6, 1e6); let z1 = num(e.z1, -1e6, 1e6), tops = null, rise = 0;
    if (given(e.rise) && a && b) {
      const h = num(e.rise, -1e7, 1e7), thick = num(e.t ?? D.t, 100, 3000); if (h === null) return bad('position'); if (thick === null) return bad('size');
      const r = cleanRise(a, b, h, thick); if (r.why) return bad('arc', { why: r.why, ...r.vars }); rise = r.rise;
    }
    const Lw = !a || !b ? 0 : rise ? geoOf({ a, b, rise }).L : Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (given(e.tops) && a && b && z0 !== null) {   // the heights over its foot win over a z1 that says something else
      const l = Lw; if (l < 300) return bad('short', { min: 300 });
      const r = cleanTops(e.tops, l); if (r.why) return bad('tops', { why: r.why, ...r.vars });
      if (rise && r.tops) return bad('arc', { why: 'arc-top' });
      tops = r.tops; z1 = num(z0 + r.high, -1e6, 1e6);
    }
    if (!a || !b || z0 === null || z1 === null) return bad('position');
    if (Lw < 300 || z1 - z0 < 300) return bad('short', { min: 300 });
    const t = num(e.t ?? D.t, 100, 3000), c = thinCover(e.cover ?? D.cover);
    if (t === null) return bad('size'); if (c === null) return badThin('rc.f.cover');
    const S = [['s', 50, 1000]];
    const u = barSpec(e.u, bars, S, D.u), v = barSpec(e.v, bars, S, D.v);
    if (!u || !v) return bad('bars');
    const H = z1 - z0, slack = tops ? MISS : 0;
    const open = [];
    for (const o of (Array.isArray(e.open) ? e.open : []).slice(0, 50)) {
      const r = cleanOpening(o, WALL_OPENING, 'rc.open.wall.'); if (!r.ok) return r;
      const { at, sill, w: ow, h: oh } = r.open;
      const roof = tops ? Math.min(...[at, at + ow].map((q) => roofAt({ a, b, tops }, q, c))) : H - c;   // the lower of its two top corners says it: a top has no low point between them
      if (at < c - slack || at + ow > Lw - c + slack || sill + oh > roof + slack) return rise ? bad('arc', { why: 'fit', n: open.length + 1 }) : bad('opening-fit', tops ? { n: open.length + 1 } : {});
      open.push({ at, sill, w: ow, h: oh });
    }
    const ends = { on: e.ends?.on === undefined ? D.ends.on : !!e.ends.on, bar: bars.has(String(e.ends?.bar)) ? String(e.ends.bar) : D.ends.bar };
    Object.assign(out, { a, b, z0, z1, t, cover: c, faces: Number(e.faces) === 1 ? 1 : 2, u, v, open, ends, top: e.top === 'splice' ? 'splice' : 'straight', trim: { bar: bars.has(String(e.trim?.bar)) ? String(e.trim.bar) : D.trim.bar }, lap: num(e.lap ?? 0, 0, 20000) ?? 0 });
    if (tops) out.tops = tops;
    if (rise) { out.rise = rise; if (e.bend === 'shop' || e.bend === 'site') out.bend = e.bend; }
    const mm = cleanMeshLayers('wall', e.mesh); if (rise && (mm.mesh || mm.dropped.length)) return bad('arc', { why: 'arc-mesh' }); if (mm.mesh) out.mesh = mm.mesh; if (mm.dropped.length) out.meshDropped = mm.dropped;
  }
  const lp = cleanLapPlan(e.lapPlan);   // MW.501: kept only when it differs from equal steps drawn side by side, so older files read and write as before
  if (lp.by) pruneLapBars(out, lp, bars);
  if (lp.mode !== 'equal' || lp.at.length || lp.free.length || lp.draw !== 'side' || lp.by) out.lapPlan = lp;
  return { ok: true, element: out };
}

// ---------------------------------------------------------------- placing bars

/** Where the bars of a beam layer stand across the width: { ys, pitch } (pitch only when the bars do not fill the width); refused: the rule's answer. */
function beamLayerBars(el, spec, stDb, db) {
  const yMax = el.w / 2 - el.cover - stDb - db / 2;
  let ys = spread(-yMax, yMax, spec.n), pitch = null, refused = null;
  if (spec.rule) {   // MW.631: the count follows the width inside cover and stirrups (bar diameter counted); a refused rule keeps the typed count
    const r = setOut(spec.rule, { length: 2 * yMax, s: spec.s, db, min: 2 });
    if (!r.ok) refused = r;
    else if (spec.rule.k === 'nAt') { pitch = r.spacing; ys = r.pos.map((p) => p - (r.n - 1) * r.spacing / 2); }   // the group is centered in the width
    else ys = r.pos.map((p) => -yMax + p);
  }
  return { ys, pitch, refused, yMax };
}

/** MW.1410: a beam's own places for bars that the layer no longer has are dropped and remembered in `gone`; other kinds keep one list. */
function pruneLapBars(el, lp, bars) {
  if (el.kind !== 'beam') { delete lp.by; return; }
  const stDb = bars.get(el.stir.bar).db;
  for (const role of ['top', 'bot']) {
    const b = lp.by[layerKey(role)];
    if (!b) continue;
    const spec = el[role], n = beamLayerBars(el, spec, stDb, bars.get(spec.bar).db).ys.length;
    const gone = new Set((b.gone || []).filter((i) => i >= n));
    for (const k of Object.keys(b.bars || {})) if (Number(k) >= n) { gone.add(Number(k)); delete b.bars[k]; }
    if (b.bars && !Object.keys(b.bars).length) delete b.bars;
    if (gone.size) b.gone = [...gone].sort((p, q) => p - q); else delete b.gone;
    if (!b.at && !b.bars && !b.gone) delete lp.by[layerKey(role)];
  }
  if (!Object.keys(lp.by).length) delete lp.by;
}

/** Bar centres evenly over a width w, spacing no more than s (at least 2). */
export function layout(w, s) { const n = Math.max(2, Math.ceil(w / s - 1e-9) + 1); return { n, spacing: w / (n - 1) }; }
/** A mat's bars over a width w by the spec's rule (MW.586); a refused rule falls back to the typed spacing and is noted. */
function matLayout(w, spec, db, issues, role) {
  if (!spec.rule) { const l = layout(w, spec.s); return { ...l, pos: Array.from({ length: l.n }, (_, i) => i * l.spacing) }; }
  const r = setOut(spec.rule, { length: w, s: spec.s, db, min: 2 });
  if (r.ok) return r;
  issues.push({ where: role, code: r.code, vars: r.vars });
  const l = layout(w, spec.s);
  return { ...l, pos: Array.from({ length: l.n }, (_, i) => i * l.spacing) };
}
/** n positions evenly from a to b (n ≥ 2). */
const spread = (a, b, n) => (n <= 1 ? [(a + b) / 2] : Array.from({ length: n }, (_, i) => a + (b - a) * i / (n - 1)));

/** Steps of es that cover an end zone of length zl: the last one stands at its end or past it. */
const endSteps = (zl, es) => Math.max(1, Math.ceil(zl / es - 1e-9));
/** Station list for stirrups / ties between x0 and x1: end zones at es over zl, the middle at s or less. */
export function stations(x0, x1, zl, es, s, rules = {}, db = 0, issues = null) {
  if (x1 < x0) return [];
  const span = x1 - x0;
  if (rules.ends || rules.mid) return stationsByRule(x0, x1, zl, es, s, rules, db, issues);
  if (span <= 2 * zl) { const n = Math.max(2, Math.ceil(span / es - 1e-9) + 1); return spread(x0, x1, n); }
  const nEnd = endSteps(zl, es);
  if ((2 * nEnd + 1) * es >= span - 1e-6) { const n = Math.max(2, Math.ceil(span / es - 1e-9) + 1); return spread(x0, x1, n); }   // the two end zones meet, or leave less than one step
  const a = [], b = [];
  for (let i = 0; i <= nEnd; i++) { a.push(x0 + i * es); b.push(x1 - i * es); }
  const m0 = a[a.length - 1], m1 = b[b.length - 1];
  const gap = m1 - m0, nm = Math.ceil(gap / s - 1e-9);
  const mid = [];
  for (let i = 1; i < nm; i++) mid.push(m0 + gap * i / nm);
  return [...a, ...mid, ...b.reverse()];
}

/** The widest gap between stations in the end zones and in the middle (what the code checks read when a rule sets the bars out). */
export function trueSpacing(xs, x0, x1, zl) {
  const o = { ends: 0, mid: 0 };
  if (xs.length < 2) return o;
  const whole = x1 - x0 <= 2 * zl;
  for (let i = 1; i < xs.length; i++) {
    const g = xs[i] - xs[i - 1], m = (xs[i] + xs[i - 1]) / 2, k = whole || m < x0 + zl || m > x1 - zl ? 'ends' : 'mid';
    if (g > o[k]) o[k] = g;
  }
  return o;
}

/** How far from the first station the closer ties really reach at both ends (mm). */
function zoneReach(xs, zl) {
  if (xs.length < 2) return 0;
  const n = xs.length - 1, lo = xs[1] - xs[0], hi = xs[n] - xs[n - 1];
  let a = 1, b = n - 1;
  while (a < n && xs[a + 1] - xs[a] <= lo + 0.5) a++;
  while (b > 0 && xs[b] - xs[b - 1] <= hi + 0.5) b--;
  return Math.min(xs[a] - xs[0], xs[n] - xs[b], Math.max(zl, 0));
}

/** stations() when a zone has a set-out rule (MW.586). A refused rule falls back to the typed spacing and is noted in issues. */
function stationsByRule(x0, x1, zl, es, s, rules, db, issues) {
  const span = x1 - x0, by = (rule, length, sp, min, where) => {
    const r = setOut(rule, { length, s: sp, db, min });
    if (r.ok) return r;
    if (issues) issues.push({ where, code: r.code, vars: r.vars });
    return setOut(null, { length, s: sp, db, min });
  };
  if (span <= 2 * zl) { const r = by(rules.ends, span, es, 2, 'ends'); return r.pos.map((p) => x0 + p); }
  const ep = rules.ends ? by(rules.ends, zl, es, 1, 'ends').pos : Array.from({ length: endSteps(zl, es) + 1 }, (_, i) => i * es);   // no end rule: the usual steps
  const least = rules.ends ? Math.min(es, db + 25) : es;   // a gap between the zones under this has no two stirrups on one another
  if (2 * ep[ep.length - 1] + least >= span - 1e-6) { const n = Math.max(2, Math.ceil(span / es - 1e-9) + 1); return spread(x0, x1, n); }
  const a = ep.map((p) => x0 + p), b = ep.map((p) => x1 - p);
  const m0 = a[a.length - 1], m1 = b[b.length - 1], gap = m1 - m0;
  const mid = [];
  if (rules.mid) { const r = by(rules.mid, gap, s, 2, 'middle'); const on = Math.max(db, 1e-6); for (const p of r.pos) if (p >= on && p <= gap - on) mid.push(m0 + p); }   // a place on the end zones' first or last stirrup is that one
  else { const nm = Math.ceil(gap / s - 1e-9); for (let i = 1; i < nm; i++) mid.push(m0 + gap * i / nm); }
  return [...a, ...mid, ...b.reverse()];
}

/** Splits a run [x0, x1] (plus hook legs h0, h1 at its ends, out to out) into pieces no longer than stock, lapped by lapL. */
export function pieces(x0, x1, stock, lapL, h0 = 0, h1 = 0) {
  const run = x1 - x0, total = run + h0 + h1;
  if (total <= stock + 1e-6 || lapL >= stock - 1) return [{ s: x0, e: x1, first: true, last: true }];
  let k = 2;
  while (k < 200 && (total + (k - 1) * lapL) / k > stock + 1e-6) k++;
  const step = (run + (k - 1) * lapL) / k;   // each piece's straight length (the end pieces then add their hook legs)
  const out = [];
  for (let i = 0; i < k; i++) { const s = x0 + i * (step - lapL); out.push({ s, e: i === k - 1 ? x1 : s + step, first: i === 0, last: i === k - 1 }); }
  return out;
}

function collector(bars, settings) {
  const groups = new Map(), list = [], were = [];
  const formed = (role, barName, shape, pts, rc, form = null) => {   // form: of a bar on the curve (wall-arc.js arcForm), whose corners are only where its tangents meet
    const b = bars.get(barName), { dims, length } = form || { dims: outDims(shape, pts, b, rc), length: cutLength(shape, pts, b, rc) };
    return { dims, length, key: [role, barName, shape, ...Object.values(dims).map((v) => Math.round(v)), Math.round(length), ...(form ? [form.form] : [])].join('|') };
  };
  return {
    list, were,
    /** A bar that is not made as it would have been: its form keeps its place among the groups, so that the marks of all other bars stay (schedule.js). */
    was(role, barName, shape, pts, rc, meta = {}, { form = null } = {}) { const { dims, length } = formed(role, barName, shape, pts, rc, form); were.push({ at: list.length, role, bar: barName, shape, dims, length, ...(form ? { form: form.form } : {}) }); },
    add(role, barName, shape, pts, rc, meta = {}, { form = null, flat = null } = {}) {
      const { dims, length, key } = formed(role, barName, shape, pts, rc, form);
      let g = groups.get(key);
      if (!g) { g = { role, bar: barName, shape, dims, length, rc, polys: [], count: 0, ...meta, ...form }; groups.set(key, g); list.push(g); }
      g.polys.push(pts); g.count++; if (flat) (g.flat ||= []).push(flat);
      return g;
    },
  };
}

/** A horizontal bar with `below` mm of concrete cast under it in a member `h` mm high: ACI 318-19 25.4.2.5 (ψt, more than 300 mm) or
 *  EN 1992-1-1 Figure 8.2 (poor bond: past the lowest 250 mm; in members over 600 mm, the top 300 mm). */
function castAbove(settings, below, h) { return settings.code === 'ec2' ? (h > 600 ? h - below < 300 : h > 250 && below > 250) : below > 300; }

/** The design-code options of a bar in a situation (anchorage.js `o`). */
export function codeOpts(settings, extra = {}) {
  return { code: settings.code, fc: settings.fc, fy: settings.fy, lambda: settings.lambda, coating: settings.coating, gammaC: settings.gammaC, gammaS: settings.gammaS, alphaCt: settings.alphaCt, lapClass: settings.lapClass, ...extra };
}

/** Beam frame: ex along the beam, ey across (horizontal), ez up-ish. */
export function beamFrame(el) {
  const ex = norm(sub(el.b, el.a));
  const ey = norm(cross([0, 0, 1], ex)), ez = cross(ex, ey);
  return { o: el.a, ex, ey, ez, L: len(sub(el.b, el.a)) };
}
export function columnFrame(el) {
  const r = el.rot * Math.PI / 180;
  return { o: [el.x, el.y, el.z0], ex: [Math.cos(r), Math.sin(r), 0], ey: [-Math.sin(r), Math.cos(r), 0], ez: [0, 0, 1], H: el.z1 - el.z0 };
}
/** Panel frame of a slab or a wall: O the corner on face 0, eu / ev in the plane, en through the thickness, U × V × t. With a sloped top or an outline U × V is the box round it, and `ring` (outline.js) its shape; no other has a ring.
 *  Of a curved wall it is the unrolled one, with `arc`, its line (gwall.js geoOf): a place on it is no place in the model. */
export function panelFrame(el) {
  if (isArc(el)) return { ...levelFrame(flatOf(el)), arc: geoOf(el) };
  const ring = ringOf(el), F = levelFrame(el);
  return ring ? { ...F, ring } : F;
}
function levelFrame(el) {
  if (el.kind === 'slab') {
    const r = el.rot * Math.PI / 180, eu = [Math.cos(r), Math.sin(r), 0], ev = [-Math.sin(r), Math.cos(r), 0];
    const { u0, v0 } = slabBox(el), O = add(add([el.x, el.y, el.z - el.t], mul(eu, u0)), mul(ev, v0));
    return { O, eu, ev, en: [0, 0, 1], U: el.L, V: el.B, t: el.t, openings: el.open.map((o) => [-u0 + o.x - o.w / 2, -v0 + o.y - o.h / 2, -u0 + o.x + o.w / 2, -v0 + o.y + o.h / 2]) };
  }
  const a = [el.a[0], el.a[1], 0], b = [el.b[0], el.b[1], 0];
  const eu = norm(sub(b, a)), ev = [0, 0, 1], en = cross(eu, ev);
  const O = add([el.a[0], el.a[1], el.z0], mul(en, -el.t / 2));
  return { O, eu, ev, en, U: len(sub(b, a)), V: el.z1 - el.z0, t: el.t, openings: el.open.map((o) => [o.at, o.sill, o.at + o.w, o.sill + o.h]) };
}

/** A column of the model whose footprint holds point p (and whose height range holds p.z): the support at a beam's end. */
function columnAt(p, elements) {
  for (const c of elements) {
    if (c.kind !== 'column') continue;
    if (p[2] < c.z0 - 1 || p[2] > c.z1 + 1) continue;
    const F = columnFrame(c), d = sub(p, F.o);
    if (Math.abs(dot(d, F.ex)) <= c.w / 2 + 1 && Math.abs(dot(d, F.ey)) <= c.d / 2 + 1) return c;
  }
  return null;
}
/** The faces of a column along a direction, measured from point p: [near, far] (t0 < t1). */
function columnSpan(c, p, ex) {
  const F = columnFrame(c);
  const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => add(add([c.x, c.y, p[2]], mul(F.ex, i * c.w / 2)), mul(F.ey, j * c.d / 2)));
  const ts = corners.map((q) => dot(sub(q, p), ex));
  return [Math.min(...ts), Math.max(...ts)];
}

// ---- a beam's lengths and levels, before anything is drawn: what its bars are placed by, and what joints.js looks at to set one beam's bars under another's
const FLAT = Object.freeze({ drop: 0, raise: 0 });
const hookLegOut = (b) => (b.set === 'bs' ? b.P : b.bendD / 2 + b.db + 12 * b.db);   // ACI 318-19 Table 25.3.1 / BS 8666:2020 P, out to out
/** Has one of these runs a lap that comes into a joint, where there are no stirrups round it. */
const inJoints = (joints, runs, lapL) => joints.length > 0 && runs.some((r) => r.centres.some((x) => joints.some((j) => x - lapL / 2 < j.t1 - 1 && x + lapL / 2 > j.t0 + 1)));
/** What the beams and columns of a state do to one another, found once per ctx; null in a project that does not use it. */
const placesOf = (ctx) => (el) => { const m = (ctx.places ||= new Map()); if (!m.has(el)) m.set(el, beamPlaces(el, ctx)); return m.get(el); };
function fitOf(ctx) {
  if (!ctx.settings.fit) return null;
  if (!ctx.fit) { const memo = new Map(); ctx.fit = arrange({ ...ctx, placesOf: placesOf(ctx) }, (el, role, adj) => { const k = [el.id, role, adj.drop, adj.raise].join('|'); if (!memo.has(k)) memo.set(k, layerPlan(el, ctx, role, adj)); return memo.get(k); }); }
  return ctx.fit;
}
/** Where the main bars lie across each beam, beside the bars of the columns (aside.js); null in a project that does not ask for it. */
function asideOf(ctx) {
  if (!ctx.settings.fit || !(ctx.settings.fitGap > 0)) return null;
  return (ctx.aside ||= sideways(ctx, { placesOf: placesOf(ctx), barsOf: (el) => drawn(el, ctx).groups, plan: (el, role) => {
    const b = beamBase(el, ctx), adj = fitOf(ctx)?.get(el.id) || FLAT, w = beamLayer(el, ctx, b, role, adj), side = (el.lapPlan?.draw || 'side') === 'side', up = role === 'bot' ? 1 : -1, r = w.b.db / 2;
    return { db: w.b.db, ys: w.ys, cc: b.c + b.st.db, pieces: w.runs.flatMap((q, i) => q.pieces.map((p, k) => { const z = w.zc + (side && k % 2 ? up * w.b.db : 0), top = w.zc + up * Math.min(w.legV + Math.abs(z - w.zc), w.room - r); return { i, x0: p.s + (w.hk && p.first ? r : 0), x1: p.e - (w.hk && p.last ? r : 0), z, legs: w.hk ? [...(p.first ? [[p.s + r, z, top]] : []), ...(p.last ? [[p.e - r, z, top]] : [])] : [] }; })) };
  } }));
}
/** An element's bars, once for each ctx where others look at them; none where they cannot be made (rc-detail.js says that). */
function drawn(el, ctx) { const m = (ctx.drawn ||= new Map()); if (!m.has(el)) { let r; try { r = made(el, ctx); } catch { r = { groups: [], laps: [], anchors: [], body: bodyOf(el, ctx.placed?.get(el.id)), info: {} }; } m.set(el, r); } return m.get(el); }
/** Which bars share a place in the joints of a ctx, whatever its project asks for (rc-fit.js looks before and after a change). */
export const sharesIn = (ctx) => (ctx.shares ||= shares(ctx, { placesOf: placesOf(ctx), barsOf: (el) => drawn(el, ctx).groups, infoOf: (el) => drawn(el, ctx).info }));
const sharesOf = (ctx) => (ctx.settings.fit && ctx.settings.fitGap > 0 ? sharesIn(ctx) : null);
function beamBase(el, ctx) {
  const F = beamFrame(el), { ex, ey, ez, L } = F, st = ctx.bars.get(el.stir.bar), c = el.cover;
  const P = (x, y, z) => add(add(add(el.a, mul(ex, x)), mul(ey, y)), mul(ez, z));
  // supports: a column of the model at an end, else the length typed
  const supInfo = [0, 1].map((i) => {
    const p = i ? el.b : el.a, col = columnAt(p, ctx.elements || []);
    if (col) {
      const [t0, t1] = columnSpan(col, el.a, ex);   // along the beam from its start
      return i ? { col: col.id, near: t0, far: t1, len: t1 - t0 } : { col: col.id, near: t1, far: t0, len: t1 - t0 };
    }
    return el.sup[i] > 0 ? { near: i ? L - el.sup[i] : el.sup[i], far: i ? L : 0, len: el.sup[i] } : { near: i ? L : 0, far: i ? L : 0, len: 0 };
  });
  const { joints, unsure } = ctx.settings.fit ? placesOf(ctx)(el) : { joints: [], unsure: [] };
  const dl = dapLimits(el, ctx.placed?.get(el.id), L, c, st.db);   // MW.1506: bottom bars and stirrups stop at a dap's full-depth face
  return { F, ex, ey, P, st, c, supInfo, dl, x0: supInfo[0].far + c + st.db, x1: supInfo[1].far - c - st.db, joints, unsure };   // x0, x1: bar ends (outside of a hook leg), inside the stirrups' cover line
}
/** The main bars of one face (role 'top' | 'bot'): across the beam, their level, hooks, laps and pieces. adj: how much the top bars are lowered and the bottom ones raised. */
function beamLayer(el, ctx, { st, c, x0: b0, x1: b1, dl, joints }, role, adj, across = null) {
  const S = ctx.settings, spec = el[role], b = ctx.bars.get(spec.bar), LP = el.lapPlan || cleanLapPlan(null), out = {};
  const zc = role === 'bot' ? -el.h + c + st.db + b.db / 2 + adj.raise : -c - st.db - b.db / 2 - adj.drop;
  const [x0, x1] = role === 'bot' ? [dl[0] ? Math.max(b0, dl[0].x) : b0, dl[1] ? Math.min(b1, dl[1].x) : b1] : [b0, b1];
  const set = beamLayerBars(el, spec, st.db, b.db), { yMax, refused } = set, ys = across || set.ys, nUse = ys.length;   // across: beside the bars of the columns
  if (refused) out.refused = { code: refused.code, vars: refused.vars.length === undefined ? refused.vars : { ...refused.vars, length: r1(refused.vars.length) }, beam: true };
  const spacing = nUse < 2 ? 0 : across ? Math.min(...ys.slice(1).map((y, i) => y - ys[i])) : set.pitch ?? (2 * yMax) / (nUse - 1);
  const topBar = role === 'top' && castAbove(S, el.h - (c + st.db + b.db / 2) - adj.drop, el.h);
  const clear = nUse > 1 ? spacing - b.db : Infinity;
  const o = codeOpts(S, { top: topBar, cover: c + st.db, clear, confined: true });
  const share = lapShare(LP, nUse), hk = el.ends[role] === 'hook';
  const room = el.h - 2 * c - 2 * st.db - b.db - adj.drop - adj.raise;
  const legV = hk ? Math.min(hookLegOut(b), room) - b.db / 2 : 0;   // vertex to end
  const hkLen = hk ? legV + b.db / 2 : 0;
  const laid = (confined) => {
    const lapReq = withShare(lapLen(b, { ...o, confined, lapPct: share }), share, S.code !== 'ec2'), lapUse = el.lap[role] > 0 ? el.lap[role] : roundUp(lapReq.value);
    const runs = ys.map((y, bi) => planRun({ x0, x1, stock: S.stock, lapL: lapUse, h0: hkLen, h1: hkLen, plan: LP, index: bi, n: ys.length, role, pieces }));
    // MW.1410: where bars of this layer have places of their own (or all lap at typed places), each lap's length follows the share lapped there
    const counted = LP.mode === 'at' || !!LP.by?.[layerKey(role)], centres = runs.map((r) => r.centres), reqs = new Map();   // share → { req, use, share }
    const atShare = (pct) => {
      if (!reqs.has(pct)) { const req = withShare(lapLen(b, { ...o, confined, lapPct: pct }), pct, S.code !== 'ec2'); reqs.set(pct, { req, use: el.lap[role] > 0 ? el.lap[role] : roundUp(req.value), share: pct }); }
      return reqs.get(pct);
    };
    const perBar = centres.map((list) => list.map((cx) => (counted ? atShare(r1(lapShareAt(cx, centres, lapUse))) : { req: lapReq, use: lapUse, share })));
    if (counted) runs.forEach((r, bi) => {
      if (!r.centres.length) return;
      r.pieces = runPieces(x0, x1, r.centres, perBar[bi].map((q) => q.use));
      r.issues = r.issues.filter((q) => q.code !== 'lap-long');
      for (const p of r.pieces) { const long = p.e - p.s + (p.first ? hkLen : 0) + (p.last ? hkLen : 0); if (long > S.stock + 1e-6) r.issues.push({ code: 'lap-long', at: r1(p.e), len: r1(long), stock: S.stock }); }
    });
    return { lapReq, lapUse, runs, perBar, most: Math.max(lapUse, ...[...reqs.values()].map((q) => q.use)) };
  };
  let q = laid(true); if (inJoints(joints, q.runs, q.most)) { q = laid(false); out.inJoint = true; }   // all the laps of the face as the one in the joint: one length to cut
  return Object.assign(out, { b, ys, x0, x1, zc, nUse, spacing, clear, o, share, hk, room, legV }, q);
}
/** The side bars of both faces: their levels between the top and the bottom bars, laps and pieces (runs: one for each level, clear of the nib of a dapped end); aside(k): how far a lapped piece lies inward of the one before it. null where there are none. */
function skinLayer(el, ctx, { st, c, x0, x1, dl, joints }, adj) {
  if (!(el.skin.n > 0)) return null;
  const S = ctx.settings, b = ctx.bars.get(el.skin.bar), db = (r) => ctx.bars.get(el[r].bar).db, LP = el.lapPlan || cleanLapPlan(null), y = el.w / 2 - c - st.db - b.db / 2;
  const zs = spread(-el.h + c + st.db + db('bot') + adj.raise, -c - st.db - db('top') - adj.drop, el.skin.n + 2).slice(1, -1);
  const laid = (confined) => { const req = lapLen(b, { ...codeOpts(S, { cover: c + st.db, clear: zs.length > 1 ? zs[1] - zs[0] - b.db : Infinity, confined, top: castAbove(S, el.h + zs[zs.length - 1], el.h) }), lapPct: 100 }), lapUse = roundUp(req.value); return { req, lapUse, runs: zs.map((z) => planRun({ x0: dl[0] && z < -dl[0].dn + c ? Math.max(x0, dl[0].x) : x0, x1: dl[1] && z < -dl[1].dn + c ? Math.min(x1, dl[1].x) : x1, stock: S.stock, lapL: lapUse, plan: LP, role: 'skin', pieces })) }; };   // longer than the stock bar: in pieces, lapped, as the main bars
  let q = laid(true), inJoint = false; if (inJoints(joints, q.runs, q.lapUse)) { q = laid(false); inJoint = true; }
  return { b, y, zs, inJoint, aside: (k) => (LP.draw === 'side' && k % 2 ? b.db : 0), ...q };
}
/** Where the bars of a beam lie (in the world, at its start), and whether its bars and its stirrups are those of a beam that confines a joint: ACI 318-19 15.2.8 with 9.6.1.2, 9.6.3.4 and 9.7.6.2.2. */
function levelsOf(el, ctx) { const m = (ctx.levels ||= new Map()); if (!m.has(el)) m.set(el, levelsIn(el, ctx)); return m.get(el); }   // once for all the columns it meets
function levelsIn(el, ctx) {
  const S = ctx.settings, base = beamBase(el, ctx), adj = fitOf(ctx)?.get(el.id) || FLAT, st = base.st, k = Math.hypot(el.b[0] - el.a[0], el.b[1] - el.a[1]) / base.F.L, at = (lo, hi) => [el.a[2] + lo / k, el.a[2] + hi / k], side = (el.lapPlan?.draw || 'side') === 'side';
  const [top, bot] = ['top', 'bot'].map((r) => beamLayer(el, ctx, base, r, adj)), W = skinLayer(el, ctx, base, adj), low = (q, up) => { const more = side && q.runs.some((r) => r.pieces.length > 1) ? q.b.db : 0; return at(q.zc - q.b.db / 2 - (up ? 0 : more), q.zc + q.b.db / 2 + (up ? more : 0)); };
  const d = el.h - el.cover - st.db - Math.max(top.b.db, bot.b.db) / 2 - Math.max(adj.drop, adj.raise), least = Math.max(0.25 * Math.sqrt(S.fc) / S.fy, 1.4 / S.fy) * el.w * d, s = Math.max(el.stir.s, el.stir.ends.s);
  const strong = [top, bot].every((q) => q.nUse >= 2 && q.nUse * q.b.area >= least) && st.db >= 9.5 && s <= Math.min(d / 2, 600) && 2 * st.area / s >= Math.max(0.062 * Math.sqrt(S.fc), 0.35) * el.w / S.fy;
  return { bars: [low(top, false), low(bot, true), ...(W ? W.zs.map((z) => at(z - W.b.db / 2, z + W.b.db / 2)) : [])], strong };
}
/** beamLayer and skinLayer as joints.js asks for them. */
function layerPlan(el, ctx, role, adj) {
  if (role === 'skin') { const w = skinLayer(el, ctx, beamBase(el, ctx), adj); return w && { z: el.a[2], db: w.b.db, ys: [-w.y, w.y], pieces: w.zs.flatMap((z, i) => [-1, 1].flatMap((s) => w.runs[i].pieces.map((p, k) => ({ s: p.s, e: p.e, y: s * (w.y - w.aside(k)), off: z })))) }; }
  const w = beamLayer(el, ctx, beamBase(el, ctx), role, adj), side = (el.lapPlan?.draw || 'side') === 'side', off = (role === 'bot' ? 1 : -1) * w.b.db, other = ctx.bars.get(el[role === 'bot' ? 'top' : 'bot'].bar).db;
  return { z: el.a[2] + w.zc, db: w.b.db, ys: w.ys, room: w.room - other - (w.runs.some((r) => r.pieces.length > 1) && side ? w.b.db : 0), pieces: w.runs.flatMap((r, i) => r.pieces.map((p, k) => ({ s: p.s, e: p.e, y: w.ys[i], off: side && k % 2 ? off : 0 }))) };
}
const withShare = (req, share, aci) => (share < 100 && aci ? { ...req, terms: { ...req.terms, '% lapped': r1(share) } } : req);

export function elementBars(el, ctx) {
  if (!(ctx.settings.fit && ctx.settings.fitGap > 0)) return made(el, ctx);
  const m = (ctx.drawn ||= new Map()); if (!m.has(el)) m.set(el, made(el, ctx)); return m.get(el);
}
function made(el, ctx) {
  const bars = ctx.bars, S = ctx.settings;
  const C = collector(bars, S);
  const laps = [], anchors = [], info = {};
  const placed = ctx.placed?.get(el.id) || null;
  if (el.bars === 'imported') return { groups: [], laps, anchors, body: bodyOf(el, placed), info: { imported: true }, marks: [], lapIssues: [] };
  // MW.501: the lap plan (equal steps | staggered | at positions, zones free of laps, how a lap is drawn)
  const LP = el.lapPlan || cleanLapPlan(null), marks = [], lapIssues = [], setIssues = [];   // setIssues: set-out rules that were refused (MW.586)
  const sideBySide = LP.draw === 'side';
  /** One bar's issues once (a lap that cannot keep out of a zone, a piece over the stock length, a place outside the run). */
  const noteIssues = (issues, role) => { for (const q of issues) if (!lapIssues.some((x) => x.code === q.code && x.role === role && Math.abs(x.at - q.at) < 0.5)) lapIssues.push({ ...q, role }); };
  /** One lap of one bar into the list: laps at the same place add to the count of bars lapped there. */
  const noteLap = (base, c, index) => {   // MW.1410: `bars` = which bars of the group lap here
    const f = laps.find((l) => l.role === base.role && l.bar === base.bar && !l.above && Math.abs(l.at - c) < 0.5);
    if (f) { f.n++; f.bars.push(index); } else laps.push({ ...base, at: r1(c), n: 1, bars: [index] });
  };
  if (el.kind === 'beam') {
    const base = beamBase(el, ctx), { ex, ey, P, st, c, supInfo, dl, joints } = base, fit = fitOf(ctx)?.get(el.id) || null, adj = fit || FLAT, aside = asideOf(ctx)?.get(el.id) || null;
    info.supports = supInfo; info.ex = ex;
    const layer = (role) => {
      const spec = el[role], hookDir = role === 'bot' ? 1 : -1, w = beamLayer(el, ctx, base, role, adj, aside?.[role].moved.length ? aside[role].ys : null), { b, ys, zc, nUse, spacing, clear, o, lapUse, hk, room, legV, runs, perBar } = w;
      if (w.refused) setIssues.push({ where: role, ...w.refused });
      const rcB = bend(b, 'main').rc;
      runs.forEach((r) => noteIssues(r.issues, role));
      const kMax = Math.max(...runs.map((r) => r.pieces.length));
      for (let k = 0; k < kMax; k++) {
        ys.forEach((y, bi) => {
          const pc = runs[bi].pieces[k];
          if (!pc) return;
          const shape = hk && (pc.first || pc.last) ? (pc.first && pc.last ? 'U' : 'L') : 'S';
          const zz = zc + (sideBySide && k % 2 ? hookDir * b.db : 0), leg = Math.min(legV + Math.abs(zz - zc), room - b.db / 2);   // a lapped piece lies against the one it laps, toward the beam's middle: beside it there may be another bar, or the stirrup
          const pts = [];
          if (hk && pc.first) pts.push(P(pc.s + b.db / 2, y, zc + hookDir * leg), P(pc.s + b.db / 2, y, zz));
          else pts.push(P(pc.s, y, zz));
          if (hk && pc.last) pts.push(P(pc.e - b.db / 2, y, zz), P(pc.e - b.db / 2, y, zc + hookDir * leg));
          else pts.push(P(pc.e, y, zz));
          if (shape === 'L' && pc.first) pts.reverse();   // the main leg first, the hook at its far end (as rebar.js draws L)
          C.add(role, spec.bar, shape, pts, rcB, { piece: k });
        });
      }
      ys.forEach((y, bi) => runs[bi].centres.forEach((cx, j) => {
        const q = perBar[bi][j];
        noteLap({ role, bar: spec.bar, req: q.req.value, provided: q.use, auto: !(el.lap[role] > 0), clause: q.req.clause, terms: q.req.terms, kind: 'tension', noLap: q.req.noLap, share: q.share }, cx, bi);
        if (!sideBySide) marks.push(...lapMarks(LP.draw, P(cx - q.use / 2, y, zc), P(cx + q.use / 2, y, zc), ey, 1.5 * b.db));
      }));
      if (w.inJoint) (info.lapJoint ||= []).push(role);
      // anchorage into each support
      for (const i of [0, 1]) {
        const s = supInfo[i];
        const ends = ys.map((y) => P(i ? w.x1 : w.x0, y, zc)), zs = [zc, zc + hookDir * legV].map((z) => P(0, 0, z)[2]);   // the hook stands between these two levels
        const F2 = hk ? hookFactors(S, { db: b.db, n: nUse, spacing: clear + b.db, core: coreAt(ctx.elements || [], { ends, z: [Math.min(...zs), Math.max(...zs)], ey, into: mul(ex, i ? -1 : 1), db: b.db, tie: (n) => bars.get(n)?.db || 0 }) }) : null;
        const req = hk ? hookDevelop(b, F2 ? { ...o, ...F2 } : o) : develop(b, o);
        const avail = s.len > 0 ? s.len - c - st.db : null;
        anchors.push({ role, end: i, bar: spec.bar, req: req.value, provided: avail, hooked: hk, clause: req.clause, terms: req.terms, col: s.col || null, legShort: hk && hookLegOut(b) > room + 1e-6, ...(F2 ? { why: F2.why } : {}) });
      }
      info[role] = { ys, z: zc, clear, bar: spec.bar, n: nUse, leg: hk ? legV + b.db / 2 : 0, spacing, x0: w.x0, x1: w.x1, lapL: lapUse, o: P(0, 0, zc), across: ey, centres: runs.map((r) => r.centres) };   // leg: what a hook adds to its piece; x0, x1, lapL, o: where a lap may go and the bar's axis (MW.631 lap grip)
    };
    const bb = bars.get(el.bot.bar), tb = bars.get(el.top.bar);
    layer('bot');
    layer('top');
    if (el.skin.n > 0) {
      const { b: sb, y, zs, req, lapUse, runs, aside, inJoint } = skinLayer(el, ctx, base, adj); if (inJoint) (info.lapJoint ||= []).push('skin');
      let skinNo = 0;
      for (const [i, z] of zs.entries()) for (const yy of [-y, y]) {
        const run = runs[i]; noteIssues(run.issues, 'skin');
        run.pieces.forEach((pc, k) => { const q = yy - Math.sign(yy) * aside(k); C.add('skin', el.skin.bar, 'S', [P(pc.s, q, z), P(pc.e, q, z)], bend(sb, 'main').rc, { piece: k }); });
        run.centres.forEach((cx) => noteLap({ role: 'skin', bar: el.skin.bar, req: req.value, provided: lapUse, auto: true, clause: req.clause, terms: req.terms, kind: 'tension', noLap: req.noLap, share: 100 }, cx, skinNo));
        skinNo++;
      }
      info.skin = { zs };
    }
    // stirrups
    const rcS = bend(st, 'tie').rc, tail = hookTail(st, el.stir.hook, S.code, 'tie');
    const wc = el.w - 2 * c - st.db, hc = el.h - 2 * c - st.db - adj.drop - adj.raise, rules = { ends: el.stir.ends.rule, mid: el.stir.rule }, first = el.stir.first, spans = spansOf(supInfo[0].near, supInfo[1].near, joints);
    const full = (x) => !((dl[0] && x < dl[0].face + c + st.db / 2 - 0.5) || (dl[1] && x > dl[1].face - c - st.db / 2 + 0.5));   // MW.1506: none in a nib
    const sets = spans.map(([s0, s1]) => {   // between the faces of each clear span; one of them alone where there is no room for two
      const a = s0 + first, b = s1 - first, L = base.F.L;
      if (joints.length && b - a < st.db + 25) { const x = b < a && s1 >= L - 1e-6 ? Math.min((s0 + s1) / 2, L - c - st.db / 2) : b < a && s0 <= 1e-6 ? Math.max((s0 + s1) / 2, c + st.db / 2) : (s0 + s1) / 2; return { a: x, b: x, xs: x - st.db / 2 >= s0 - 1e-6 && x + st.db / 2 <= s1 + 1e-6 ? [x] : [] }; }   // at the end of the beam its cover stays free
      return { a, b, xs: stations(a, b, el.stir.ends.len, el.stir.ends.s, el.stir.s, rules, st.db, setIssues) };
    }).map((q) => ({ ...q, xs: q.xs.filter(full) })), xs = sets.flatMap((q) => q.xs);
    for (const x of xs) {
      const pts = closedTie(P(x, 0, (adj.raise - el.h - adj.drop) / 2), ex, ey, base.F.ez, wc, hc, tail.value + rcS * Math.tan((el.stir.hook === 90 ? 45 : 67.5) * Math.PI / 180), st.db, el.stir.hook, rcS);
      C.add('stir', el.stir.bar, el.stir.hook === 90 ? 'T90' : 'T', pts, rcS);
    }
    const seen = sets.map((q) => trueSpacing(q.xs, q.a, q.b, el.stir.ends.len));
    if (S.fit) { info.joints = joints; info.unsure = base.unsure; info.spans = spans.map(([from, to], i) => ({ from, to, stations: sets[i].xs })); if (fit) info.fit = fit; if (aside) info.aside = aside; }
    info.stations = xs; info.setIssues = setIssues.filter((q, i) => setIssues.findIndex((x) => x.where === q.where && x.code === q.code) === i || !joints.length); info.trueS = { ends: Math.max(...seen.map((q) => q.ends)), mid: Math.max(...seen.map((q) => q.mid)) }; info.tail = tail; info.tieRoom = tieRoom(st, el.stir.hook, wc, hc, tail.value, rcS); info.tieSide = tieSide(st, wc, hc, rcS);
    if (frameOf(el, S) && S.code !== 'ec2') info.frame = beamSpans(el, ctx, { supInfo, joints: placesOf(ctx)(el).joints, L: base.F.L });
    info.d = el.h - c - st.db - bb.db / 2 - adj.raise; info.dTop = el.h - c - st.db - tb.db / 2 - adj.drop;
  } else if (el.kind === 'column') {
    const F = columnFrame(el), { ex, ey, ez, H } = F;
    const tb = bars.get(el.ties.bar), lb = bars.get(el.long.bar), c = el.cover;
    const P = (x, y, z) => add(add(add(F.o, mul(ex, x)), mul(ey, y)), mul(ez, z));
    const xm = el.w / 2 - c - tb.db - lb.db / 2, ym = el.d / 2 - c - tb.db - lb.db / 2;
    const pos = [];
    for (const x of spread(-xm, xm, el.long.nw)) { pos.push([x, -ym]); pos.push([x, ym]); }
    for (const y of spread(-ym, ym, el.long.nd).slice(1, -1)) { pos.push([-xm, y]); pos.push([xm, y]); }
    const clearW = el.long.nw > 1 ? 2 * xm / (el.long.nw - 1) - lb.db : Infinity, clearD = el.long.nd > 1 ? 2 * ym / (el.long.nd - 1) - lb.db : Infinity;
    const o = codeOpts(S, { cover: c + tb.db, clear: Math.min(clearW, clearD), confined: true, compression: S.colLap === 'compression' });
    const share = lapShare(LP, pos.length);
    const lapReq = withShare(lapLen(lb, { ...o, lapPct: share }), share, S.code !== 'ec2');
    const lapUse = el.lap > 0 ? el.lap : roundUp(lapReq.value);
    const rcB = bend(lb, 'main').rc;
    const rise = el.rise || lapUse, begin = el.start > 0 && el.start <= H - SHORT ? el.start : 0;   // seismic.js: where its bars begin, and how far they go on
    const zTop = el.top === 'splice' ? H + rise : H - c - (el.top === 'hook' ? 0 : 0);
    const legV = el.top === 'hook' ? hookLegOut(lb) - lb.db / 2 : 0;
    // bent into the lap of a narrower column above: along the slope a bar is a little longer than the column, so it is cut from that much less
    const bendAs = el.top === 'splice' && (el.crank === true || S.crank > 0) ? { starts: pos, lb, rc: rcB, H, top: S.crank || CRANK_MOST.usual } : null, first = bendAs && crankOf(el, ctx, bendAs), longer = first?.shift ? Math.hypot(first.run, first.most) - first.run : 0;
    const runs = pos.map((q, bi) => planRun({ x0: begin, x1: zTop, stock: S.stock - longer, lapL: lapUse, h0: 0, h1: legV, plan: LP, index: bi, n: pos.length, role: 'all', pieces }));
    runs.forEach((r) => noteIssues(longer ? r.issues.map((q) => (q.stock ? { ...q, stock: S.stock, ...(q.code === 'lap-long' ? { len: r1(q.len + longer) } : {}) } : q)) : r.issues, 'long'));
    const inward = (x, y) => norm([-(x || 1e-9), -(y || 1e-9), 0]), aside = (x, y, k) => { const v = sideBySide && k % 2 ? inward(x, y) : [0, 0]; return [v[0] * lb.db, v[1] * lb.db]; };
    const K = first && crankOf(el, ctx, { ...bendAs, starts: pos.map(([x, y], bi) => { const [dx, dy] = aside(x, y, runs[bi].pieces.length - 1); return [x + dx, y + dy]; }), foot: Math.max(0, startersBelow(el, ctx)?.provided || 0, ...runs.filter((r) => r.pieces.length > 1).map((r) => r.pieces.at(-1).s + lapUse)) });
    const kMax = Math.max(...runs.map((r) => r.pieces.length));
    const kind = o.compression ? 'compression' : 'tension';
    for (let k = 0; k < kMax; k++) {
      pos.forEach(([x, y], bi) => {
        const pc = runs[bi].pieces[k];
        if (!pc) return;
        const [dx, dy] = aside(x, y, k);
        const pts = [P(x + dx, y + dy, pc.s)];
        const hk = el.top === 'hook' && pc.last;
        if (hk) {
          const ztop = pc.e - lb.db / 2;
          const dir = Math.abs(x) >= Math.abs(y) ? [-Math.sign(x), 0] : [0, -Math.sign(y)];
          pts.push(P(x + dx, y + dy, ztop), P(x + dx + dir[0] * legV, y + dy + dir[1] * legV, ztop));
        } else if (K?.shift && pc.last && Math.hypot(...K.shift[bi]) > 0.5) { const [sx, sy] = K.shift[bi]; pts.push(P(x + dx, y + dy, K.low), P(x + dx + sx, y + dy + sy, K.high), P(x + dx + sx, y + dy + sy, pc.e)); }
        else pts.push(P(x + dx, y + dy, pc.e));
        C.add('long', el.long.bar, hk ? 'L' : pts.length === 4 ? 'Z' : 'S', pts, rcB, { piece: k });
      });
    }
    pos.forEach(([x, y], bi) => runs[bi].centres.forEach((cz) => {
      noteLap({ role: 'long', bar: el.long.bar, req: lapReq.value, provided: lapUse, auto: !(el.lap > 0), clause: lapReq.clause, terms: lapReq.terms, kind, noLap: lapReq.noLap, share }, cz, bi);
      if (!sideBySide) { const side = Math.abs(x) >= Math.abs(y) ? ey : ex; marks.push(...lapMarks(LP.draw, P(x, y, cz - lapUse / 2), P(x, y, cz + lapUse / 2), side, 1.5 * lb.db)); }
    }));
    info.ownLaps = [...laps]; const next = el.rise || begin || frameOf(el, S) || (ctx.elements || []).some((x) => x.start) ? startersOver(el, ctx) : null, past = next?.start && next.start <= next.z1 - next.z0 - SHORT ? next.start : 0;
    if (begin) info.start = begin; if (el.start > 0 && !begin) info.startLost = el.start; info.rise = el.top === 'splice' ? rise : 0; info.over = !!next; if (begin) info.footLap = startersBelow(el, ctx);
    if (el.top === 'splice') laps.push({ role: 'long', bar: el.long.bar, at: r1(H + (rise + past) / 2), above: true, req: lapReq.value, provided: Math.max(0, rise - past), auto: !(el.lap > 0), clause: lapReq.clause, terms: lapReq.terms, kind: o.compression ? 'compression' : 'tension', noLap: lapReq.noLap });
    const rcS = bend(tb, 'tie').rc, tail = hookTail(tb, el.ties.hook, S.code, 'tie');
    const lay = (a, b) => stations(a, b, el.ties.ends.len, el.ties.ends.s, el.ties.s, { ends: el.ties.ends.rule, mid: el.ties.rule }, tb.db, setIssues), joints = S.jointTies ? jointsOfColumn(el, ctx, { placesOf: placesOf(ctx), levelsOf: (b) => levelsOf(b, ctx) }) : [];
    let zs = joints.length ? [] : lay(el.ties.first, H - el.ties.first);
    if (joints.length === 0 && K?.shift) zs = bendTies(zs, K);
    // the closed tie at each height; the bars between the corners: their crossties, and which of them are held
    if (frameOf(el, S) && S.code !== 'ec2') { const all = joints.length ? joints : jointsOfColumn(el, ctx, { placesOf: placesOf(ctx), levelsOf: (b) => levelsOf(b, ctx) }); info.frame = { ...clearParts(all, H), beams: all.length > 0 }; }
    const xs = spread(-xm, xm, el.long.nw), ys = spread(-ym, ym, el.long.nd), shifted = sideBySide && kMax > 1 ? pos.map(([x, y]) => { const v = inward(x, y); return { x: x + v[0] * lb.db, y: y + v[1] * lb.db, db: lb.db }; }) : [];
    const gaps = [clearW, clearD, S.code === 'ec2' ? lb.db : 0];
    const cage = (at) => columnCage({ P, ex, ey, ez, el, lb, tb, rc: rcS, tail: tail.value, code: S.code, xs, ys, clear: gaps, bars: [...pos.map(([x, y]) => ({ x, y, db: lb.db })), ...shifted], hi: el.top === 'hook' ? H - c - lb.db / 2 - rcB : H, zs: at, K });
    if (joints.length) {   // the clear heights with their own end zones, and between them the joints with the beams
      const over = startersOver(el, ctx), on = columnsAbove(el, ctx.elements), limit = S.code === 'ec2' ? Infinity : Math.min(16 * lb.db, 48 * tb.db, el.w, el.d);
      info.runs = tieRuns(el, joints, { H, s: Math.min(JOINT_S, el.ties.s, limit), first: el.ties.first, deep: (cage([H / 2]).X?.deep || 0) + tb.db / 2, dt: tb.db, open: S.jointTies === 'open' && S.code !== 'ec2', next: over ? H + over.ties.first : null, on: on.length > 0, cap: topOfTies(el, { H, over: on, K, lb, rc: rcB, dt: tb.db }), clear: (from, to, a, b) => lay(a, b) });
      info.runs.limit = limit; zs = [...info.runs.parts.flatMap((p) => p.zs), ...info.runs.joints.flatMap((j) => j.zs)].sort((a, b) => a - b); if (K?.shift) { zs = bendTies(zs, K); info.runs = moreTies(info.runs, zs); }
    }
    if (K) info.crank = K;
    const { closed, X, size, cover } = cage(zs); if (K?.shift) info.crankCover = cover; for (const pts of closed) C.add('tie', el.ties.bar, el.ties.hook === 90 ? 'T90' : 'T', pts, rcS);
    info.cross = (X?.ties || []).map((q) => ({ ...q, group: q.ring ? C.add('hoop', el.ties.bar, el.ties.hook === 90 ? 'T90' : 'T', q.pts, rcS) : C.add('cross', el.ties.bar, el.ties.inner?.ends === 135 ? 'X135' : 'X', q.pts, rcS) }));
    info.held = X || { want: { w: [], d: [] }, held: { w: [], d: [] }, free: { w: freeBars(xs.length, clearW, [], gaps[2]), d: freeBars(ys.length, clearD, [], gaps[2]) }, fit: {}, rings: {}, bent: [], stack: 0, top: null };
    info.crossGaps = gaps; info.stations = zs; info.setIssues = setIssues.filter((q, i) => !joints.length || setIssues.findIndex((x) => x.where === q.where && x.code === q.code) === i); info.trueS = trueSpacing(zs, el.ties.first, H - el.ties.first, el.ties.ends.len); info.zoneLen = zoneReach(zs, el.ties.ends.len);
    if (joints.length) { const set = info.runs.parts.filter((p) => p.zs.length > 1), seen = set.map((p) => trueSpacing(p.zs, p.zs[0], p.zs.at(-1), el.ties.ends.len)), most = (k) => Math.max(0, ...seen.map((q) => q[k])); info.trueS = { ends: most('ends'), mid: most('mid') }; info.zoneLen = Math.min(...set.map((p) => zoneReach(p.zs, el.ties.ends.len))); if (!set.length) info.zoneLen = 0; }
    info.positions = pos; info.clear = Math.min(clearW, clearD); info.lap = { req: lapReq, use: lapUse }; info.tail = tail; info.tieRoom = tieRoom(tb, el.ties.hook, ...size, tail.value, rcS); info.tieSide = tieSide(tb, ...size, rcS);
  } else {
    panelBars(el, ctx, C, laps, info, { LP, marks, noteIssues, noteLap, withShare, sideBySide, setIssues });
    info.setIssues = setIssues;
  }
  if (placed) placedBars(el, placed, C, ctx, el.kind === 'beam' ? beamFrame(el) : columnFrame(el));
  return { groups: C.list, laps, anchors, body: bodyOf(el, placed), info, marks, lapIssues };
}

/** The concrete body: a box (o = a corner, ex, ey, ez, size) and, for slabs and walls, the openings in panel coordinates, with `ring` where they are not a box (panelFrame). Of a curved wall a box that holds it, with `arc`. A member with a placed
 *  detail (MW.1506) also has `solids` (prisms) and, for a dapped beam, `profile`; the box stays for callers that want the box. */
export function bodyOf(el, placed = null) {
  const box = boxOf(el);
  const more = placed && (el.kind === 'beam' || el.kind === 'column') ? placedBody(el, placed, el.kind === 'beam' ? beamFrame(el) : columnFrame(el)) : null;
  return more ? { ...box, ...more } : box;
}
function boxOf(el) {
  if (isArc(el)) return arcBox(el);
  if (el.kind === 'beam') { const F = beamFrame(el); return { o: add(add(el.a, mul(F.ey, -el.w / 2)), mul(F.ez, -el.h)), ex: F.ex, ey: F.ey, ez: F.ez, size: [F.L, el.w, el.h] }; }
  if (el.kind === 'column') { const F = columnFrame(el); return { o: add(add(F.o, mul(F.ex, -el.w / 2)), mul(F.ey, -el.d / 2)), ex: F.ex, ey: F.ey, ez: F.ez, size: [el.w, el.d, F.H] }; }
  const F = panelFrame(el);
  return { o: F.O, ex: F.eu, ey: F.ev, ez: F.en, size: [F.U, F.V, F.t], openings: F.openings, ...(F.ring ? { ring: F.ring } : {}) };
}

function panelBars(el, ctx, C, laps, info, W) {
  const { LP, marks, noteIssues, noteLap, withShare, sideBySide, setIssues } = W;
  const bars = ctx.bars, S = ctx.settings;
  const box = panelFrame(el), F = box.ring ? { ...box, ...squared(box.ring, box.openings) } : box, { O, eu, ev, en, U, V, t, ring = null, arc = null } = F;   // ring: only of a sloped wall or a slab by points
  // arc: u is then along the layer at n, which is k times as long as the centre line; of a flat panel k is 1
  const kAt = (n) => (arc ? layerAt(arc, t, n).k : 1), P = arc ? (u, v, n) => [...arc.at(u / kAt(n), t / 2 - n), el.z0 + v] : (u, v, n) => add(add(add(O, mul(eu, u)), mul(ev, v)), mul(en, n));
  const unroll = (pts) => pts.map((p) => { const q = arc.of(p); return [q.s, p[2] - el.z0, t / 2 - q.off]; });
  /** One straight bar of a layer, from a to z along dir, at q across it; on a curve a level one is an arc. how: 'add' | 'was' of the collector. */
  const put = (how, role, name, dir, a, z, q, n, rc, meta) => {
    const ends = dir === 'u' ? [[a, q, n], [z, q, n]] : [[q, a, n], [q, z, n]]; if (!arc) return C[how](role, name, 'S', ends.map((p) => P(...p)), rc, meta);
    const { k, off } = layerAt(arc, t, n), flat = ends.map(([u, v]) => [u / k, v, n]); if (dir === 'v') return C[how](role, name, 'S', ends.map((p) => P(...p)), rc, meta, { flat });
    const b = bars.get(name), m = levelBar(arc, a / k, z / k, off, el.z0 + q); if (!el.bend && !inBendTable(b) && !info.arc.unknown.includes(name)) info.arc.unknown.push(name);
    return C[how](role, name, 'arc', m.pts, m.rc, meta, { form: arcForm(m.r, m.length, b.db, sprung(el, b, m.r, m.length)), flat });
  };
  /** The marks of one lap, from a to z. */
  const lapMark = (dir, a, z, q, n, h) => {
    const ends = [a, z].map((x) => (dir === 'u' ? [x, q, n] : [q, x, n])); marks.push(...lapMarks(LP.draw, P(...ends[0]), P(...ends[1]), dir === 'u' ? ev : arc ? [...arc.T(q / kAt(n)), 0] : eu, h));
  };
  if (arc) info.arc = { R: arc.R, outer: arc.sgn > 0 ? 0 : 1, gap: 0, db: bars.get(el.u.bar).db, unknown: [], ends: 0 };
  const wall = el.kind === 'wall';
  const ce = wall ? el.cover : Math.max(el.cover.bot, el.cover.top);   // cover at the panel's edges
  const layers = [];
  if (wall) {
    if (el.faces === 2) { layers.push({ face: 0, cover: el.cover, u: el.u, v: el.v }); layers.push({ face: 1, cover: el.cover, u: el.u, v: el.v }); }
    else layers.push({ face: 0.5, cover: el.cover, u: el.u, v: el.v });
  } else {
    if (el.bot.on !== false) layers.push({ face: 0, cover: el.cover.bot, u: el.bot.u, v: el.bot.v });
    if (el.top.on) layers.push({ face: 1, cover: el.cover.top, u: el.top.u, v: el.top.v });
  }
  const opens = F.openings, tb = bars.get(el.trim.bar), endBar = wall && el.ends.on ? bars.get(el.ends.bar) : null, over = wall && ring ? ce + tb.db + APART : ce;   // over: what the upright bars keep from a slope, for the bar along it
  const gapOf = (dir) => (wall && ring && dir === 'v' ? (i) => (i > 1 && i < ring.length - 1 ? over : ce) : ce);
  info.layers = []; const late = [];   // late: the trimmers another opening shortens, made after all the other bars
  // a layer with mesh has no bar mat: the mesh replaces it (the bars are kept in the data, so choosing Bars again brings them back)
  const meshKey = (ly) => (wall ? (ly.face === 1 ? 'far' : 'near') : ly.face === 1 ? 'top' : 'bottom');
  const mesh = el.mesh && (!ring || el.meshPts) ? el.mesh : null, decked = mesh && ring ? ctx.decks?.get(el.id) : 0;   // that of a slab by points is laid once it is asked for (meshPts): until then it has its bars, as before mesh-ring.js was made
  if (mesh) {
    info.meshReplaces = layers.filter((ly) => mesh[meshKey(ly)] && !(decked && ly.face === 0)).map(meshKey);
    info.mesh = [];
    for (const key of MESH_LAYERS[el.kind]) { if (key === 'bottom' && (el.bot.on === false || decked)) continue; const L = ring ? layRing(F, el, key) : layMesh(F, el, key); if (L) info.mesh.push(L); }
    assignMarks(info.mesh);   // marks of this element alone; the app marks the whole structure together
  }
  /** The upright bars of a curved wall stand on rays, the same ones on both faces. At the two ends the inner layer keeps the cover, for it has the least; the typed spacing is that of the outer one, a smallest clear gap that of the inner one. */
  const rays = (db, role) => {
    const k = uprightK(el, arc, bars.get(el.u.bar).db, db), lo = k.lo, hi = el.v.rule?.k === 'clear' ? lo : k.hi;
    const l = matLayout((U * lo - 2 * ce - db) / lo * hi, el.v, db, setIssues, role); return { n: l.n, step: l.spacing / hi, clear: l.spacing / hi * lo - db, at: l.pos.map((p) => (ce + db / 2) / lo + p / hi) };   // step, at: along the centre line
  };
  for (const ly of layers) {
    if (mesh?.[meshKey(ly)]) continue;
    const bu = bars.get(ly.u.bar), bv = bars.get(ly.v.bar);
    const nOf = (outer, db) => {
      if (ly.face === 0.5) return t / 2 + (outer ? -bv.db / 2 : bu.db / 2);
      const d = outer ? ly.cover + db / 2 : ly.cover + bu.db + db / 2;
      return ly.face === 0 ? d : t - d;
    };
    const L = { face: ly.face, dirs: {} };
    for (const dir of ['u', 'v']) {
      const spec = ly[dir], b = bars.get(spec.bar), outer = dir === 'u';
      const n = nOf(outer, b.db), kn = kAt(n), opens = arc ? F.openings.map(([u0, v0, u1, v1]) => [u0 * kn, v0, u1 * kn, v1]) : F.openings;
      const along = dir === 'u' ? U * kn : V, across = dir === 'u' ? V : U * kn, LPn = arc && dir === 'u' ? { ...LP, at: LP.at.map((v) => v * kn), free: LP.free.map((z) => ({ ...z, from: z.from * kn, to: z.to * kn })) } : LP;   // the places of laps are typed along the centre line
      const ray = arc && !outer ? rays(b.db, roleOf(ly, dir, wall)) : null;
      const lay = ray ? { n: ray.n, spacing: ray.step * kn, pos: ray.at.map((s) => s * kn - ce - b.db / 2) } : ring && wall && outer && !spec.rule ? fromFoot(across - 2 * ce - b.db, spec.s) : matLayout(across - 2 * ce - b.db, spec, b.db, setIssues, roleOf(ly, dir, wall));
      const clear = ray ? ray.clear : lay.spacing - b.db;
      const top = wall ? dir === 'u' && castAbove(S, V - ce, V) : ly.face === 1 && castAbove(S, t - (ly.cover + bu.db), t);   // a wall's horizontal bars: one lap for all, the one the high bars need
      const o = codeOpts(S, { top, cover: ly.cover, clear, confined: false, compression: false });
      const share = lapShare(LP, lay.n);
      const lapReq = withShare(lapLen(b, { ...o, lapPct: share }), share, S.code !== 'ec2');
      const lapUse = el.lap > 0 ? el.lap : roundUp(lapReq.value);
      const ld = develop(b, o);
      const zoneRole = wall ? 'all' : ly.face === 1 ? 'top' : 'bot';
      const rcB = bend(b, 'main').rc;
      const extTop = wall && !ring && dir === 'v' && el.top === 'splice' ? lapUse : 0;
      let lapped = false, cutN = new Map();   // opening index → bars cut
      const segsFor = (q) => {   // the bar at cross position q: its runs along the bar, cut by openings
        let runs = [[ce, along - ce + extTop]];
        opens.forEach((op, i) => {
          const [a0, b0, a1, b1] = dir === 'u' ? op : [op[1], op[0], op[3], op[2]];   // along-start, across-start, along-end, across-end
          const m = ly.cover + b.db / 2;
          if (q <= b0 - m || q >= b1 + m) return;
          cutN.set(i, (cutN.get(i) || 0) + 1);
          const next = [];
          for (const [s, e] of runs) {
            if (e <= a0 - ly.cover || s >= a1 + ly.cover) { next.push([s, e]); continue; }
            if (a0 - ly.cover - s > 100) next.push([s, a0 - ly.cover]);
            if (e - (a1 + ly.cover) > 100) next.push([a1 + ly.cover, e]);
          }
          runs = next;
        });
        return runs;
      };
      const lapNote = { role: roleOf(ly, dir, wall), bar: spec.bar, req: lapReq.value, provided: lapUse, auto: !(el.lap > 0), clause: lapReq.clause, terms: lapReq.terms, kind: 'tension', noLap: lapReq.noLap, share };
      if (ring) {
        const line = lineOf({ ring, dir, db: b.db, gap: gapOf(dir), opens, clear: ly.cover }), at = lay.pos.map((p) => ce + b.db / 2 + p);
        const all = lapsOf({ lines: at.map((q) => line(q, (i) => cutN.set(i, (cutN.get(i) || 0) + 1))), stock: S.stock, lapL: lapUse, plan: LP, role: zoneRole, pieces });
        noteIssues(all.issues, lapNote.role);
        all.laid.forEach((runs, i) => runs.forEach((run) => {
          const set = sideBySide ? beside({ q: at[i], db: b.db, way: i === lay.n - 1 ? -1 : 1, run, lapL: lapUse, line }) : { pieces: run.pieces.map((p) => ({ ...p, q: at[i] })), laps: run.centres.map((c) => ({ at: c, len: lapUse })) }, on = (a, q) => (outer ? P(a, q, n) : P(q, a, n));
          set.pieces.forEach((p, k) => { if (k % 2) lapped = true; C.add(lapNote.role, spec.bar, 'S', [on(p.s, p.q), on(p.e, p.q)], rcB, { piece: k }); });
          set.laps.forEach((l) => { noteLap({ ...lapNote, provided: l.len }, l.at, i); if (!sideBySide) marks.push(...lapMarks(LP.draw, on(l.at - l.len / 2, at[i]), on(l.at + l.len / 2, at[i]), outer ? ev : eu, 1.5 * b.db)); });
        }));
      } else for (let i = 0; i < lay.n; i++) {
        const q = ce + b.db / 2 + lay.pos[i];
        for (const [s, e] of segsFor(q)) {
          const run = planRun({ x0: s, x1: e, stock: S.stock, lapL: lapUse, plan: LPn, index: i, n: lay.n, role: zoneRole, pieces });
          noteIssues(arc && outer ? run.issues.map((x) => ({ ...x, at: r1(x.at / kn), ...(x.from === undefined ? {} : { from: r1(x.from / kn), to: r1(x.to / kn) }) })) : run.issues, roleOf(ly, dir, wall));
          run.pieces.forEach((pc, k) => {
            const qq = q + (sideBySide && k % 2 ? (i === lay.n - 1 ? -b.db : b.db) : 0);   // the last bar's toward the middle, not into the cover
            if (k % 2) lapped = true;
            put('add', roleOf(ly, dir, wall), spec.bar, dir, pc.s, pc.e, qq, n, rcB, { piece: k });
          });
          run.centres.forEach((cx) => {
            noteLap(lapNote, arc && outer ? cx / kn : cx, i);
            if (!sideBySide) lapMark(dir, cx - lapUse / 2, cx + lapUse / 2, q, n, 1.5 * b.db);
          });
        }
      }
      if (extTop) laps.push({ role: roleOf(ly, dir, wall), bar: spec.bar, at: r1(V + lapUse / 2), above: true, req: lapReq.value, provided: lapUse, auto: !(el.lap > 0), clause: lapReq.clause, terms: lapReq.terms, kind: 'tension', noLap: lapReq.noLap });
      // trimmers: half the cut area each side of the opening, an anchorage length past it
      const ldT = develop(tb, codeOpts(S, { top, cover: ly.cover, clear: Math.max(25, tb.db), confined: false }));
      const trims = [], holes = dir === 'u' ? opens : opens.map(([u0, v0, u1, v1]) => [v0, u0, v1, u1]);
      cutN.forEach((k, i) => {
        const op = opens[i];
        const [a0, b0, a1, b1] = dir === 'u' ? op : [op[1], op[0], op[3], op[2]];
        const nt = Math.max(1, Math.ceil(k * b.area / 2 / tb.area - 1e-9));
        const step = tb.db + Math.max(25.4, tb.db);
        const s = Math.max(ce, a0 - roundUp(ldT.value)), e = Math.min(along - ce, a1 + roundUp(ldT.value));
        const placed = [0, 0], ends = [], by = new Set(), near = new Set(), stops = new Set(); let gone = 0;   // where the opening goes down to a wall's foot (a door) there is no concrete, and nothing is asked for
        for (const side of [-1, 1]) for (let j = 0; j < nt; j++) {
          const q = side < 0 ? b0 - ly.cover - tb.db / 2 - j * step : b1 + ly.cover + tb.db / 2 + j * step;
          let run = ring ? pastOpening(ringRuns(ring, dir, q, tb.db / 2, gapOf(dir)), a0, a1, roundUp(ldT.value), ce) : q - tb.db / 2 < ce - 1e-6 || q + tb.db / 2 > across - ce + 1e-6 ? null : [s, e];
          const line = ([a, z]) => [dir, a, z, q, n], rcM = bend(tb, 'main').rc; let whole = true;   // in the same layer as the bars it replaces
          if (run) { const k = pastOthers(run, { q, db: tb.db, a0, a1, own: i, opens: holes, clear: ly.cover, mm: !!ring }); if (k.by.length) { whole = false; k.by.forEach((m) => by.add(m)); put('was', 'trim-' + dir, el.trim.bar, ...line(run), rcM); } run = k.run; if (!run) { gone++; k.by.forEach((m) => near.add(m)); } else k.by.forEach((m) => { if ((holes[m][0] > a1 ? run[1] - a1 : a0 - run[0]) < ldT.value - 1e-6) stops.add(m); }); }   // stops: those that leave it less than the length needed
          if (!run) continue;   // no room before the edge's cover, or beside another opening: counted below
          placed[side < 0 ? 0 : 1]++; ends.push(run);
          if (whole) put('add', 'trim-' + dir, el.trim.bar, ...line(run), rcM); else late.push(['trim-' + dir, line(run), rcM]);
        }
        trims.push({ opening: i, cut: k, each: nt, placed, sides: [b0 > 1e-6, b1 < across - 1e-6], reach: !ring && !by.size ? Math.min(a0 > 1e-6 ? a0 - s : Infinity, e - a1) : ends.length ? Math.min(...ends.map(([p, r]) => Math.min(a0 > 1e-6 ? a0 - p : Infinity, r - a1))) : 0, bar: el.trim.bar, ld: ldT.value, clause: ldT.clause, areaCut: k * b.area, areaEach: nt * tb.area, ...(by.size ? { by: [...by].sort((p, r) => p - r), gone, near: [...near].sort((p, r) => p - r), stops: [...stops].sort((p, r) => p - r) } : {}) });
      });
      L.dirs[dir] = { bar: spec.bar, s: spec.s, rule: spec.rule || null, n: lay.n, spacing: lay.spacing, clear, nPos: n, ld: ld.value, lap: { req: lapReq, use: lapUse }, lapped: lapped && sideBySide, trims };
    }
    info.layers.push(L);
    if (ring && wall) {   // the bars along the slope: in the layer of the upright bars, inside the horizontal ones and what else lies in their layer; they begin where the bend of an end U-bar is past
      const single = ly.face === 0.5, nu = nOf(true, bu.db), far = Math.max(bu.db / 2, opens.length ? tb.db / 2 : 0, endBar && !single ? endBar.db - bu.db / 2 : 0) + tb.db / 2, inward = ly.face === 1 ? -1 : 1, n = nu + inward * far;
      const o = codeOpts(S, { top: castAbove(S, V - ce, V), cover: ly.cover, clear: Infinity, confined: false }), req = lapLen(tb, { ...o, lapPct: 100 }), use = el.lap > 0 ? el.lap : roundUp(req.value);
      const set = slopeBars({ ring, db: tb.db, cover: ce, side: endBar ? ce + endBar.db / 2 + bend(endBar, 'main').rc : ce, opens, clear: ly.cover, stock: S.stock, lapL: use, pieces }), at = ([u, v], aside = 0) => P(u, v, n + inward * aside);
      for (const q of set) {
        for (const p of q.pieces) { const aside = sideBySide && p.odd ? tb.db : 0; C.add('slope', el.trim.bar, 'S', [at(p.a, aside), at(p.b, aside)], bend(tb, 'main').rc); }
        for (const l of q.laps) {
          noteLap({ role: 'slope', bar: el.trim.bar, req: req.value, provided: use, auto: !(el.lap > 0), clause: req.clause, terms: req.terms, kind: 'tension', noLap: req.noLap, share: 100 }, l.at, q.slope);
          if (!sideBySide) { const d = norm(sub(at(l.b), at(l.a))); marks.push(...lapMarks(LP.draw, at(l.a), at(l.b), cross(en, d), 1.5 * tb.db)); }
        }
      }
      const s = (info.slope ||= { bar: el.trim.bar, layers: 0, slopes: 0 }); if (set.length) { s.layers++; s.slopes = Math.max(s.slopes, set.length); }
    }
  }
  // U-bars round a slab's free edges, at a wall's two ends
  const edgeOn = wall ? el.ends.on : el.edges.on && !ring;
  if (edgeOn) {
    const eb = bars.get(wall ? el.ends.bar : el.edges.bar), spec = wall ? el.u : { s: el.edges.s };   // a wall's end U-bars close the horizontal bars, so they stand at their spacing
    const cover = wall ? el.cover : Math.min(el.cover.bot, el.cover.top);
    const top = wall ? castAbove(S, V - ce - eb.db, V) : castAbove(S, t - cover - eb.db, t);   // the higher leg (a slab) or the higher U-bars (a wall)
    const levels = (w) => (ring && !spec.rule ? fromFoot(w, spec.s) : matLayout(w, spec, eb.db, [], 'edge')), es = wall ? levels(V - 2 * ce - eb.db).spacing : spec.s;
    const lapE = lapLen(eb, { ...codeOpts(S, { top, cover, clear: es - eb.db, confined: false }), lapPct: 100 });
    const leg = roundUp(lapE.value);
    const mid = t - 2 * cover;   // out to out through the thickness
    const rcE = bend(eb, 'main').rc;
    const edges = wall ? [['u0'], ['u1']] : [['u0'], ['u1'], ['v0'], ['v1']], inOpen = opens.map(() => 0);   // of a wall: at how many places each opening leaves no room for the whole leg
    const rcT = bend(eb, 'tie').rc, tail = hookTail(eb, 135, S.code, 'tie'), short = new Map();   // short: where the legs have no room for the lap, by the opening that is in their way (-1: the other edge)
    const lack = (by, dir, room, what) => { const k = by < 0 ? dir : by, m = short.get(k) || { opening: by, dir, room, ties: 0, none: 0 }; m[what]++; m.room = Math.min(m.room, room); short.set(k, m); };
    const bent = arc ? { G: arc, t, cover, db: eb.db, m: ce + eb.db / 2, leg, least: 2 * rcE } : null;   // on a curve: the legs are straight, along the chord, and a little nearer to one another; never nearer than its two bends let them be
    let made = 0, out = 0;   // under a slope: how many there are, and how many were left out because their legs would come out of it
    for (const [k] of edges) {
      const alongU = k[0] === 'v';   // the edge runs along u (edges v0, v1)
      const span = alongU ? U : V, end = alongU ? V : U, low = k[1] === '0', m = ce + eb.db / 2;   // end: from this edge to the other
      const holes = opens.map(([u0, v0, u1, v1]) => { const [a0, b0, a1, b1] = alongU ? [v0, u0, v1, u1] : [u0, v0, u1, v1]; return low ? [a0, b0, a1, b1] : [end - a1, b0, end - a0, b1]; });   // from this edge, and across the bars
      const lay = levels(span - 2 * ce - eb.db);
      for (let i = 0; i < lay.n; i++) {
        const q = ce + eb.db / 2 + lay.pos[i];
        const e0 = low ? ce + eb.db / 2 : end - ce - eb.db / 2, inward = low ? 1 : -1;
        let stop = end - ce, by = -1;   // how far a bar can go from this edge: to the cover of the other one, or of the first opening in its way (as the bars of the mat are cut)
        holes.forEach(([a0, b0, , b1], n) => { if (q > b0 - m + 0.5 && q < b1 + m - 0.5 && a0 - ce < stop) { stop = a0 - ce; by = n; } });
        const jamb = by < 0 ? end : stop + ce, room = arc ? endRoom({ ...bent, low }, jamb) : stop - ce, own = leg <= room + 0.5 ? leg : room >= lapE.value ? room : 0, reach = own || Math.max(0, room);   // own: its leg, 0 where there is no room for the lap
        if (ring) {   // under both ends of its legs: the top has no low point between them. Over the end of the wall there is nothing to close
          const under = (r) => q + eb.db / 2 <= roofAt(el, low ? r : U - r, cover) + MISS;
          if (!under(ce)) continue; if (!under(ce + reach)) { out++; continue; } made++;
        }
        const n0 = cover + eb.db / 2, n1 = t - cover - eb.db / 2;
        const at = (r, n) => (alongU ? P(q, r, n) : P(r, q, n));
        if (own !== leg && by >= 0) inOpen[by]++;
        if (own && arc) {
          const q0 = endU({ ...bent, low, leg: own }); if (!q0) { info.arc.ends++; continue; }   // it cannot be bent in the room there is
          const pts = q0.pts.map((p) => [...p, el.z0 + q]); info.arc.gap = Math.max(info.arc.gap, legGap(own, arc.R - t / 2 + cover + info.arc.db / 2)); C.add('edge', eb.name, 'U', pts, rcE, {}, { flat: unroll(pts) }); continue;
        }
        if (own) { C.add('edge', eb.name, 'U', [at(e0 + inward * (own - eb.db / 2), n0), at(e0, n0), at(e0, n1), at(e0 + inward * (own - eb.db / 2), n1)], rcE); continue; }
        if (by < 0 && !low) continue;   // from edge to edge: one tie closes both
        const tie = arc ? endTie({ ...bent, low }, jamb) : null, w = tie ? tie.w : room - eb.db, h = tie ? tie.h : mid - eb.db, holds = [tieSide(eb, w, h, rcT), tieRoom(eb, 135, w, h, tail.value, rcT)].every((x) => x.need <= x.room + 1e-6);
        const free = (s) => {   // the two ends of a tie lie side by side, one diameter apart: to the side where that stays out of every cover
          const lo = Math.min(q, q + s * eb.db) - eb.db / 2, hi = Math.max(q, q + s * eb.db) + eb.db / 2, most = ring ? Math.min(...[ce, stop].map((r) => roofAt(el, low ? r : U - r, cover))) : span - ce;
          return lo >= ce - MISS && hi <= most + MISS && !holes.some(([a0, b0, a1, b1]) => a0 - ce < stop - MISS && a1 > MISS && lo < b1 + ce - MISS && hi > b0 - ce + MISS);
        };
        const way = holds ? [1, -1].find(free) : 0; lack(by, k[0], room, way ? 'ties' : 'none'); if (!way) continue;
        if (tie) { const pts = closedTie([...tie.o, el.z0 + q], mul(ev, way), tie.along, tie.out.map((v) => -v), w, h, tail.value + rcT * Math.tan(67.5 * Math.PI / 180), eb.db, 135, rcT); C.add('edge-tie', eb.name, 'T', pts, rcT, {}, { flat: unroll(pts) }); continue; }
        C.add('edge-tie', eb.name, 'T', closedTie(at(e0 + inward * w / 2, t / 2), mul(alongU ? eu : ev, way), mul(alongU ? ev : eu, inward), en, w, h, tail.value + rcT * Math.tan(67.5 * Math.PI / 180), eb.db, 135, rcT), rcT);
      }
    }
    info.edge = { bar: wall ? el.ends.bar : el.edges.bar, leg, mid, lap: lapE, ...(wall ? { inOpen, room: U - 2 * ce } : {}), ...(ring ? { made, out } : {}), ...(short.size ? { short: [...short.values()].sort((p, q) => p.opening - q.opening) } : {}) };
  }
  for (const [role, line, rc] of late) put('add', role, el.trim.bar, ...line, rc, { late: true });
  if (C.were.length) info.were = C.were;
  if (arc) info.arc.legs = legHits(C.list, (bar) => bars.get(bar).db);
  info.frame = F;
}
const roleOf = (ly, dir, wall) => (wall ? (ly.face === 1 ? 'f2-' : 'f1-') + (dir === 'u' ? 'h' : 'v') : (ly.face === 1 ? 'top-' : 'bot-') + dir);

// ---------------------------------------------------------------- checks

const mk = (id, code, clause, demand, capacity, op, unit, vars = {}, sev = 'warning') => {
  const okv = op === '<=' ? demand <= capacity + 1e-6 : demand >= capacity - 1e-6;
  const rnd = unit === 'pct' ? (v) => Math.round(v * 100) / 100 : r1;
  return { id, code, clause, status: okv ? 'ok' : 'fail', severity: sev, req: { op, value: rnd(capacity), unit }, found: { value: rnd(demand), unit }, vars };
};
const F0 = (el) => panelFrame(el);
/** Can the tie be bent at all? Its short side (w, h between centre lines) has to hold two bends; both outside sizes. */
const tieSide = (b, w, h, rc) => ({ need: 2 * rc + b.db, room: Math.max(0, Math.min(w, h) + b.db) });
/** The tails of 135° hooks against the far side of their tie (w, h between centre lines): how far they reach in from the inner face, and the
 *  clear room there. null for hooks of 90°. */
function tieRoom(b, hook, w, h, tail, rc) {
  if (hook === 90) return null;
  return { need: rc + (rc + tail + b.db / 2) * Math.SQRT1_2 - b.db / 2, room: Math.min(w, h) - b.db };
}
const tieFails = (id, clause, bar, { need, room }) => [{ id, code: id, clause, status: 'fail', severity: 'warning', vars: { bar, need: r1(need), room: r1(room) } }];
const tieRoomCheck = (info, b) => {
  if (info.tieSide.need > info.tieSide.room + 1e-6) return tieFails('tie-bend', bend(b, 'tie').clause, b.name, info.tieSide);
  return info.tieRoom && info.tieRoom.need > info.tieRoom.room + 1e-6 ? tieFails('tie-room', info.tail.clause, b.name, info.tieRoom) : [];
};
/** Bars between the corners by number, along the width and along the depth: 'w1,2 d1' (rc-detail.js words it). */
const which = ({ w = [], d = [] }) => [w.length ? 'w' + w.join(',') : '', d.length ? 'd' + d.join(',') : ''].filter(Boolean).join(' ');
/** What is wrong with the ties of the bars between the corners of a column (inner-ties.js columnTies). A crosstie that does not fit is drawn and listed, and its bars do not count as held. */
function crossChecks(el, { held: X }) {
  const out = [], bar = el.ties.bar, say = (id, code, vars, severity = 'warning') => out.push({ id, code, clause: '', status: 'fail', severity, vars });
  if (X.bent.length) say('cross-bend', 'cross-bend', { bar, which: which(Object.fromEntries(X.bent.map((s) => [s, X.want[s]]))) }, 'error');
  for (const s of ['w', 'd']) if (X.fit[s]) say('cross-fit:' + s, 'cross-fit-' + X.fit[s].why, { bar, which: which({ [s]: X.fit[s].bad }), mm: r1(X.fit[s].mm) });
  for (const s of ['w', 'd']) (X.rings[s]?.all || []).forEach((f, n) => say('hoop-fit:' + s + (n ? ':' + f.why : ''), 'hoop-fit-' + f.why, { bar, which: which({ [s]: f.bad }), mm: r1(f.mm) }, f.why === 'bend' ? 'error' : 'warning'));
  if (X.stack) say('cross-stack', el.ties.inner?.k === 'hoops' ? 'hoop-stack' : 'cross-stack', { bar, mm: r1(X.stack) });
  if (X.top) say('cross-top', el.ties.inner?.k === 'hoops' ? 'hoop-top' : 'cross-top', { bar, n: X.top.n, of: X.top.of });
  return out;
}
const note = (id, code, clause, vars = {}) => ({ id, code, clause, status: 'note', severity: 'note', vars });

/** What is said of the bars of a sloped wall or a slab by points, and what its record asks for that is not made there. */
function shapeNotes(el, info) {
  const out = [], warn = (code) => out.push({ id: code, code, clause: '', status: 'fail', severity: 'warning', vars: {} });
  if (el.kind === 'slab') {
    if (el.mesh && !el.meshPts) warn('outline-mesh'); if (el.edges.on) warn('outline-edges');
    if (innerCorner(F0(el).ring)) out.push(note('outline', 'outline', ''));
    return out;
  }
  const s = info.slope; if (el.mesh) warn('slope-mesh'); if (el.top === 'splice') warn('slope-splice');
  if (s?.layers) out.push(note('slope', s.layers > 1 ? 'slope' : 'slope-one', '', { bar: s.bar }));
  if (s?.slopes > 1) out.push(note('slope-peak', 'slope-peak', ''));
  if (info.edge?.out) out.push(note('slope-ends', 'slope-ends', '', { n: info.edge.out }));
  return out;
}

/** ACI 318-19 Table 20.5.1.3.1 specified cover (cast-in-place, nonprestressed), mm. */
export function aciCover(kind, exposure, db) {
  if (exposure === 'earth') return 75;
  if (exposure === 'exposed') return db >= 19 ? 50 : 40;
  if (kind === 'slab' || kind === 'wall') return db > 36 ? 40 : 20;
  return 40;
}

/** The main bars that were set beside those of the columns, and what still shares a place in a joint (aside.js), in codes; only with settings.fitGap. Of a beam, or of a column. */
function asideNotes(el, info, ctx, aci) {
  const all = sharesOf(ctx); if (!all) return []; const out = [], named = (ids) => { const l = [...new Set(ids)].map((i) => ctx.names?.get(i) || i); return l.slice(0, 3).join(', ') + (l.length > 3 ? ', +' + (l.length - 3) : ''); }, S = ctx.settings, mine = all.get(el.id) || [];
  if (el.kind === 'beam') for (const role of ['top', 'bot']) {
    const a = info.aside?.[role]; if (!a) continue; const by = Math.max(0, ...a.moved.map((m) => Math.abs(m.to - m.from)));
    if (a.moved.length) out.push(note('aside:' + role, aci ? 'aside' : 'aside-ec', aci ? ACI + ' 25.2.1, 24.3.2' : EC2 + ' 8.2 (2)', { role, n: a.moved.length, mm: r1(by), gap: r1(a.room), clear: r1(info[role].clear) }));
    const near = mine.filter((q) => q.kind === 'near' && q.role === role); if (near.length) out.push(note('aside-near:' + role, 'aside-near', '', { role, n: Math.max(...near.map((q) => q.n)), names: named(near.map((q) => q.other)), mm: r1(Math.min(...near.map((q) => q.mm))), gap: S.fitGap }));
  }
  const seen = new Map(); for (const q of mine) { if (q.kind === 'near') continue; const k = q.role + ':' + q.kind, f = seen.get(k); if (!f) seen.set(k, { ...q, ids: [q.other] }); else { f.ids.push(q.other); f.n = Math.max(f.n, q.n); f.mm = Math.max(f.mm, q.mm); } }
  for (const [k, q] of seen) { const far = q.kind === 'inner' ? info.aside?.[q.role]?.apart : null; out.push({ id: 'share:' + k, code: far ? 'share-spread' : 'share-' + q.kind, clause: aci && q.kind === 'corner' ? ACI + ' 25.7.1.2' : far ? ACI + ' 24.3.2' : aci && q.kind === 'inner' ? ACI + ' 25.2.1, 24.3.2' : '', status: 'fail', severity: 'warning', vars: { role: q.role, n: q.n, names: named(q.ids), mm: r1(q.mm), ...(far ? { wide: Math.round(far.wide), most: Math.floor(far.most) } : {}) } }); }
  return out;
}
/** What the checks of a beam gain and lose where it meets columns and other beams (joints.js), in codes; only in a project with settings.fit. */
function jointNotes(el, info, ctx, aci) {
  const out = [], named = (ids) => { const l = [...new Set(ids)].map((i) => ctx.names?.get(i) || i); return l.slice(0, 3).join(', ') + (l.length > 3 ? ', +' + (l.length - 3) : ''); }, warn = (id, code, vars) => out.push({ id, code, clause: '', status: 'fail', severity: 'warning', vars });
  if (info.joints?.length) {
    const cols = named(info.joints.flatMap((j) => j.cols)), n = info.spans.filter((q) => q.stations.length).length, bare = info.spans.filter((q) => !q.stations.length);
    if (n) out.push(note('joint', n > 1 ? 'joint' : 'joint-one', aci ? ACI + ' 15.3.1' : '', { cols, n }));
    if (bare.length) out.push(note('joint-bare', 'joint-bare', '', { cols, n: bare.length, mm: Math.round(Math.max(...bare.map((q) => q.to - q.from))) }));
  }
  for (const role of new Set(info.lapJoint || [])) out.push(note('joint-lap:' + role, aci ? 'joint-lap' : 'joint-lap-ec', '', { role }));
  for (const why of ['low', 'above', 'side']) { const l = (info.unsure || []).filter((q) => q.why === why); if (l.length) out.push(note('joint-' + why, 'joint-' + why, '', { cols: named(l.map((q) => q.col)) })); }
  asideNotes(el, info, ctx, aci).forEach((c) => out.push(c));
  const f = info.fit; if (!f) return out;
  if (f.drop) out.push(note('fit-top', 'fit-top', '', { by: r1(f.drop), beams: named(f.top), d: Math.round(info.dTop), was: Math.round(info.dTop + f.drop) }));
  if (f.raise) out.push(note('fit-bot', 'fit-bot', '', { by: r1(f.raise), beams: named(f.bot), d: Math.round(info.d), was: Math.round(info.d + f.raise) }));
  if (f.angle.length) warn('fit-angle', 'fit-angle', { beams: named(f.angle) });
  if (f.lean.length) out.push(note('fit-lean', 'fit-lean', '', { beams: named(f.lean) }));
  for (const q of f.clash) warn('fit-clash:' + q.role + ':' + q.other, 'fit-clash', { role: q.role, other: q.other, beams: named(q.ids), mm: r1(q.mm) });
  for (const role of f.room) warn('fit-room:' + role, 'fit-room', { role });
  return out;
}

/** What the other openings have to do with the trimmers an opening lacks, or with their length: the words trim-short is said in; '' where they have nothing. */
const causeOf = (tr) => (!tr.gone ? (tr.stops?.length ? 'trim-short-open' : '') : !(tr.placed[0] + tr.placed[1]) ? (tr.gone === tr.each * tr.sides.filter(Boolean).length ? 'trim-short-none' : 'trim-short-left') : tr.stops.length ? 'trim-short-left-open' : tr.reach < tr.ld - 1e-6 ? 'trim-short-left-edge' : 'trim-short-left');
const numbersOf = (list) => list.slice(0, 6).map((i) => i + 1).join(', ') + (list.length > 6 ? ', +' + (list.length - 6) : '');

export function checkElement(el, res, ctx) {
  const S = ctx.settings, bars = ctx.bars, aci = S.code !== 'ec2', out = [];
  const B = (n) => bars.get(n);
  if (el.bars === 'imported') return [note('imported', 'imported', ''), ...(frameOf(el, S) ? [{ ...note('frame', el.kind === 'beam' ? 'frame-b-file' : 'frame-file', ''), ask: true }] : [])];
  const cl = (a, e) => (aci ? ACI + ' ' + a : EC2 + ' ' + e);
  (res.body.issues || []).forEach((q, i) => out.push({ id: 'placed:' + q.code + ':' + i, code: q.code, clause: '', status: 'fail', severity: 'warning', vars: q.vars }));   // MW.1506
  // laps and anchorage, every code
  res.laps.forEach((l, i) => {
    const id = 'lap:' + l.role + ':' + i;
    if (l.noLap && aci) out.push({ id: id + ':size', code: 'lap-size', clause: ACI + ' 25.5.1.1', status: 'fail', severity: 'error', vars: { bar: l.bar, role: l.role } });
    out.push(mk(id, 'lap', l.clause, l.provided, l.req, '>=', 'mm', { role: l.role, bar: l.bar, at: l.at, kind: l.kind, auto: l.auto ? 1 : 0 }));
  });
  // MW.501: a lap that cannot keep out of its zone (reported with its place), a piece over the stock length, a typed place outside the bars
  ((res.info && res.info.setIssues) || []).forEach((q, i) => out.push({ id: 'setout:' + q.where + ':' + i, code: (q.beam ? 'setout-beam-' : 'setout-') + q.code, clause: '', status: 'fail', severity: 'warning', vars: { role: '', zone: '', ...(q.where === 'ends' || q.where === 'middle' ? { zone: q.where } : { role: q.where }), ...q.vars } }));   // MW.586: a refused rule
  if (el.kind === 'beam') for (const role of ['top', 'bot']) {   // MW.1410: own places of bars the layer no longer has
    const gone = el.lapPlan?.by?.[layerKey(role)]?.gone;
    if (gone) out.push({ id: 'lapgone:' + role, code: 'lap-bar-gone', clause: '', status: 'fail', severity: 'warning', vars: { role, bars: gone.map((i) => i + 1).join(', ') } });
  }
  (res.lapIssues || []).forEach((q, i) => out.push({ id: 'lapplan:' + q.code + ':' + q.role + ':' + i, code: q.code, clause: '', status: 'fail', severity: 'warning', vars: { role: q.role, at: q.at, zfrom: q.from, zto: q.to, len: q.len, stock: q.stock } }));
  res.anchors.forEach((a) => {
    const id = 'anchor:' + a.role + ':' + a.end;
    if (a.provided === null) out.push(note(id, 'anchor-unknown', a.clause, { role: a.role, end: a.end, need: r1(a.req) }));
    else out.push(mk(id, a.hooked ? 'anchor-hook' : 'anchor', a.clause, a.provided, a.req, '>=', 'mm', { role: a.role, end: a.end, bar: a.bar, ...(a.why ? Object.fromEntries(Object.entries(a.why).map(([k, v]) => ['hook_' + k, v])) : {}) }));
    if (a.legShort) out.push({ id: id + ':leg', code: 'hook-room', clause: ACI + ' Table 25.3.1', status: 'fail', severity: 'warning', vars: { role: a.role, bar: a.bar } });
  });
  if (el.kind === 'beam') {
    const st = B(el.stir.bar), info = res.info, d = info.d, dLeast = info.fit?.drop || info.fit?.raise ? Math.min(d, info.dTop) : d;   // where its bars were moved for another beam's, the lesser of the two depths
    const dbMain = Math.max(B(el.bot.bar).db, B(el.top.bar).db);
    if (aci) out.push(mk('cover', 'cover', ACI + ' Table 20.5.1.3.1', el.cover, aciCover('beam', S.exposure, dbMain), '>=', 'mm', { exposure: S.exposure }));
    else { out.push(mk('cover', 'cover-bond', EC2 + ' 4.4.1.2 Table 4.2', el.cover, st.db, '>=', 'mm', {})); out.push(mk('cover-main', 'cover-bond', EC2 + ' 4.4.1.2 Table 4.2', el.cover + st.db, dbMain, '>=', 'mm', {})); }
    for (const role of ['bot', 'top']) {
      const b = B(el[role].bar), min = aci ? Math.max(25, b.db) : Math.max(20, b.db);
      out.push(mk('clear:' + role, 'clear', cl('25.2.1', '8.2 (2)'), info[role].clear, min, '>=', 'mm', { role, bar: el[role].bar }));
    }
    const smax = aci ? Math.min(dLeast / 2, 600) : 0.75 * dLeast;
    out.push(mk('stir-s', 'stir-s', cl('9.7.6.2.2', '9.2.2 (6) (9.6N)'), el.stir.rule ? info.trueS.mid || el.stir.s : el.stir.s, smax, '<=', 'mm', { zone: 'middle' }));
    out.push(mk('stir-s-end', 'stir-s', cl('9.7.6.2.2', '9.2.2 (6) (9.6N)'), el.stir.ends.rule ? info.trueS.ends || el.stir.ends.s : el.stir.ends.s, smax, '<=', 'mm', { zone: 'ends' }));
    const As = (info.bot?.n || el.bot.n) * B(el.bot.bar).area;
    const asMin = aci ? Math.max(0.25 * Math.sqrt(S.fc) / S.fy, 1.4 / S.fy) * el.w * d : Math.max(0.26 * fctm(S.fc) / S.fy, 0.0013) * el.w * d;
    out.push(mk('as-min', 'as-min', cl('9.6.1.2', '9.2.1.1 (1) (9.1N)'), As, asMin, '>=', 'mm²', { role: 'bot' }));
    if (!aci) { const tot = As + (info.top?.n || el.top.n) * B(el.top.bar).area; out.push(mk('as-max', 'as-max', EC2 + ' 9.2.1.1 (3)', tot, 0.04 * el.w * el.h, '<=', 'mm²', {})); }
    if (aci && el.h > 900 && el.skin.n === 0) out.push({ id: 'skin', code: 'skin', clause: ACI + ' 9.7.2.3', status: 'fail', severity: 'warning', vars: { h: el.h } });
    out.push(...tieRoomCheck(info, B(el.stir.bar)));
    out.push(...jointNotes(el, info, ctx, aci));
    out.push(...beamChecks(el, res, ctx, { mk, note, clause: (a) => ACI + ' ' + a }));
    out.push(note('ties-hooks', aci ? 'tail' : 'tail', info.tail.clause, { tail: r1(info.tail.value), hook: el.stir.hook }));
  } else if (el.kind === 'column') {
    out.push(...asideNotes(el, res.info, ctx, aci));
    const lb = B(el.long.bar), tb = B(el.ties.bar), info = res.info, n = info.positions.length, Ag = el.w * el.d, Ast = n * lb.area;
    out.push(...tieRoomCheck(info, B(el.ties.bar)));
    if (el.innerDropped) out.push({ id: 'inner-dropped', code: 'inner-dropped', clause: '', status: 'fail', severity: 'warning', vars: { n: el.innerDropped } });
    out.push(...crossChecks(el, info));
    if (aci) out.push(mk('cover', 'cover', ACI + ' Table 20.5.1.3.1', el.cover, aciCover('column', S.exposure, lb.db), '>=', 'mm', { exposure: S.exposure }));
    else out.push(mk('cover-main', 'cover-bond', EC2 + ' 4.4.1.2 Table 4.2', el.cover + tb.db, lb.db, '>=', 'mm', {}));
    if (aci) {
      out.push(mk('rho-min', 'rho-min', ACI + ' 10.6.1.1', Ast / Ag * 100, 1, '>=', 'pct', {}));
      out.push(mk('rho-max', 'rho-max', ACI + ' 10.6.1.1', Ast / Ag * 100, 8, '<=', 'pct', {}));
      out.push(mk('nbars', 'nbars', ACI + ' 10.7.3.1', n, 4, '>=', 'bars', {}));
      out.push(mk('clear', 'clear', ACI + ' 25.2.3', info.clear, Math.max(40, 1.5 * lb.db), '>=', 'mm', { role: 'long', bar: el.long.bar }));
      const smax = Math.min(16 * lb.db, 48 * tb.db, Math.min(el.w, el.d));
      out.push(mk('tie-s', 'tie-s', ACI + ' 25.7.2.1', el.ties.rule ? info.trueS.mid || el.ties.s : el.ties.s, smax, '<=', 'mm', { zone: 'middle' }));
      out.push(mk('tie-s-end', 'tie-s', ACI + ' 25.7.2.1', el.ties.ends.rule ? info.trueS.ends || el.ties.ends.s : el.ties.ends.s, smax, '<=', 'mm', { zone: 'ends' }));
      out.push(mk('tie-size', 'tie-size', ACI + ' 25.7.2.2', tb.db, lb.db <= 32.3 + 1e-6 ? 9.5 : 12.7, '>=', 'mm', { bar: el.ties.bar }));
      // 25.7.2.3: every corner bar and every other one between them held, and none that is not more than 150 mm clear of one that is: by what is really drawn
      const { free } = info.held, two = (n, l, held) => n - 2 > 1 && l.some((i) => (i - 1 > 0 && !held.includes(i - 1)) || (i + 1 < n - 1 && !held.includes(i + 1)));
      if (free.w.length || free.d.length) {
        const beside = two(el.long.nw, free.w, info.held.held.w) || two(el.long.nd, free.d, info.held.held.d), gap = (l, half, n) => (l.length ? 2 * half / (n - 1) - lb.db : 0);
        const far = Math.max(gap(free.w, el.w / 2 - el.cover - tb.db - lb.db / 2, el.long.nw), gap(free.d, el.d / 2 - el.cover - tb.db - lb.db / 2, el.long.nd));
        out.push({ id: 'crossties', code: beside ? 'not-held' : 'not-held-far', clause: ACI + ' 25.7.2.3', status: 'fail', severity: 'warning', ...(beside ? {} : { req: { op: '<=', value: 150, unit: 'mm' }, found: { value: r1(far), unit: 'mm' } }), vars: { which: which(free) } });
      }
    } else {
      out.push(mk('rho-min', 'as-min', EC2 + ' 9.5.2 (2)', Ast, 0.002 * Ag, '>=', 'mm²', { ned: 1 }));
      out.push(mk('rho-max', 'as-max', EC2 + ' 9.5.2 (3)', Ast, 0.04 * Ag, '<=', 'mm²', {}));
      out.push(mk('bar-min', 'bar-min', EC2 + ' 9.5.2 (1)', lb.db, 8, '>=', 'mm', {}));
      out.push(mk('nbars', 'nbars', EC2 + ' 9.5.2 (4)', n, 4, '>=', 'bars', {}));
      // 9.5.3 (6): no bar more than 150 mm from a held one, by what is really drawn. It speaks of bars in the compression zone: here every side of the column is one
      const { free, held } = info.held, far = Math.max(farFromHeld(el.long.nw, info.crossGaps[0] + lb.db, held.w).far, farFromHeld(el.long.nd, info.crossGaps[1] + lb.db, held.d).far);
      if (far) out.push({ id: 'crossties', code: 'not-held-ec', clause: EC2 + ' 9.5.3 (6)', status: 'fail', severity: 'warning', req: { op: '<=', value: 150, unit: 'mm' }, found: { value: r1(far), unit: 'mm' }, vars: { which: which(free) } });
      out.push(mk('clear', 'clear', EC2 + ' 8.2 (2)', info.clear, Math.max(20, lb.db), '>=', 'mm', { role: 'long', bar: el.long.bar }));
      const smax = Math.min(20 * lb.db, Math.min(el.w, el.d), 400);
      out.push(mk('tie-s', 'tie-s', EC2 + ' 9.5.3 (3)', el.ties.rule ? info.trueS.mid || el.ties.s : el.ties.s, smax, '<=', 'mm', { zone: 'middle' }));
      out.push(mk('tie-s-end', 'tie-s', EC2 + ' 9.5.3 (4)', el.ties.ends.rule ? info.trueS.ends || el.ties.ends.s : el.ties.ends.s, 0.6 * smax, '<=', 'mm', { zone: 'ends' }));
      out.push(mk('tie-zone', 'tie-zone', EC2 + ' 9.5.3 (4)', info.zoneLen, Math.max(el.w, el.d), '>=', 'mm', {}));
      out.push(mk('tie-size', 'tie-size', EC2 + ' 9.5.3 (1)', tb.db, Math.max(6, lb.db / 4), '>=', 'mm', { bar: el.ties.bar }));
    }
    if (info.cross.length && !info.held.top && !info.held.free.w.length && !info.held.free.d.length) out.push({ id: 'crossties', code: 'crossties-ok', clause: cl('25.7.2.3', '9.5.3 (6)'), status: 'ok', severity: 'warning', vars: {} });
    // the bars from below: a footing's starters or the column under this one
    const below = startersBelow(el, ctx);
    const say = { H: el.z1 - el.z0, stations: info.stations, aci, clause: (a) => ACI + ' ' + a, name: (id) => ctx.names?.get(id) || id, mk, note }, under = below?.from === 'column' && (ctx.elements || []).find((c) => c.id === below.id);
    out.push(...tieNotes(info.runs, { ...say, ends: el.ties.ends.s }), ...crankNotes(info.crank, { ...say, cover: el.cover, has: info.crankCover }), ...(under && (S.crank > 0 || under.crank === true) ? belowNotes(drawn(under, ctx).info.crank, say, under.id) : []));
    if (below) {
      const sb = B(below.bar);
      const o = { ...codeOpts(S, { cover: el.cover + tb.db, clear: info.clear, confined: true, compression: S.colLap === 'compression' }), lapPct: 100 };
      let req = lapLen(sb, o);
      if (sb.db !== lb.db) {   // bars of two sizes: the smaller one's lap, but no less than the larger one develops in (ACI 318-19 25.5.2.2, and 25.5.5 in compression); EN: the longer of the two laps
        const [small, big] = sb.db < lb.db ? [sb, lb] : [lb, sb], a = lapLen(small, o), b = aci ? develop(big, o) : lapLen(big, o);
        req = b.value > a.value ? b : a;
      }
      out.push(mk('lap-base', 'lap-base', req.clause, Math.max(0, below.provided - (info.start || 0)), req.value, '>=', 'mm', { from: below.from, id: below.id, bar: below.bar }));
      const steel = 2 * (el.long.nw + el.long.nd - 2) * lb.area, from = below.n * sb.area;
      if (from < steel - 1e-6) out.push(mk('lap-base-n', 'lap-base-n', '', from, steel, '>=', 'mm²', { n: below.n, bar: below.bar }));
    } else out.push(note('lap-base', 'lap-base-none', '', {}));
    if (info.startLost) out.push({ id: 'start', code: 'start-high', clause: '', status: 'fail', severity: 'warning', vars: { mm: r1(info.startLost), most: Math.round(el.z1 - el.z0 - SHORT) } }); else if (info.start) out.push(note('start', 'start', '', { mm: r1(info.start) }));
    out.push(...frameChecks(el, info, ctx, { ...say, below, lapOf: codeOpts(S, { cover: el.cover + tb.db, clear: info.clear, confined: true }) }));
  } else {
    const wall = el.kind === 'wall', info = res.info, t = el.t;
    for (const L of info.layers) {
      for (const dir of ['u', 'v']) {
        const D = L.dirs[dir], b = B(D.bar), tag = (wall ? (L.face === 1 ? 'f2' : 'f1') : L.face === 1 ? 'top' : 'bot') + '-' + dir;
        const cover = wall ? el.cover : L.face === 1 ? el.cover.top : el.cover.bot;
        if (dir === 'u') {
          if (aci) out.push(mk('cover:' + tag, 'cover', ACI + ' Table 20.5.1.3.1', cover, aciCover(el.kind, S.exposure, b.db), '>=', 'mm', { exposure: S.exposure, layer: tag }));
          else out.push(mk('cover:' + tag, 'cover-bond', EC2 + ' 4.4.1.2 Table 4.2', cover, b.db, '>=', 'mm', { layer: tag }));
        }
        out.push(mk('clear:' + tag, 'clear', cl('25.2.1', '8.2 (2)'), D.clear, aci ? Math.max(25, b.db) : Math.max(20, b.db), '>=', 'mm', { role: tag, bar: D.bar }));
        let smax, clause;
        if (!wall) { if (aci) { smax = Math.min(3 * t, 450); clause = ACI + ' 7.7.2.3'; } else { smax = dir === 'u' ? Math.min(3 * t, 400) : Math.min(3.5 * t, 450); clause = EC2 + ' 9.3.1.1 (3)'; } }
        else if (aci) { smax = Math.min(3 * t, 450); clause = ACI + (dir === 'v' ? ' 11.7.2.1' : ' 11.7.3.1'); }
        else { smax = dir === 'v' ? Math.min(3 * t, 400) : 400; clause = EC2 + (dir === 'v' ? ' 9.6.2 (3)' : ' 9.6.3 (2)'); }
        out.push(mk('s:' + tag, 'spacing', clause, D.spacing, smax, '<=', 'mm', { role: tag }));
        // side by side: a lapped piece takes one diameter of the gap to the next bar, two before the last bar, which laps the other way (ACI 318-19 25.5.1.2)
        if (D.lapped) out.push(mk('clear-lap:' + tag, 'clear-lap', cl('25.5.1.2, 25.2.1', '8.2 (2)'), D.clear - 2 * b.db, aci ? Math.max(25, b.db) : Math.max(20, b.db), '>=', 'mm', { role: tag, bar: D.bar }));
        for (const tr of D.trims) if (tr.placed.some((n, i) => tr.sides[i] && n < tr.each) || tr.reach < tr.ld - 1e-6) out.push({ id: 'trim:' + tag + ':' + tr.opening, code: 'trim-short', ...(causeOf(tr) ? { say: causeOf(tr) } : {}), clause: tr.clause, status: 'fail', severity: 'warning', vars: { ...(tr.gone ? { others: numbersOf(tr.near), gone: tr.gone, ...(tr.stops.length ? { stops: numbersOf(tr.stops) } : {}) } : tr.stops?.length ? { others: numbersOf(tr.stops) } : {}), role: tag, cut: tr.cut, each: tr.each, bar: tr.bar, ld: r1(tr.ld), n: tr.opening + 1, one: tr.placed[0], two: tr.placed[1], reach: r1(Math.max(0, tr.reach)) } });
        else out.push(note('trim:' + tag + ':' + tr.opening, 'trim', tr.clause, { role: tag, cut: tr.cut, each: tr.each, bar: tr.bar, ld: r1(tr.ld), n: tr.opening + 1 }));
      }
    }
    // mesh layers: cover at the face and at the edges; the code's spacing and lap checks are not applied to mesh (the lap is as typed)
    const meshL = info.mesh || [];
    for (const L of meshL) {
      const T = L.type, dO = T.outer === 'L' ? T.dL : T.dC, tag = L.key + '-mesh';
      const reqC = aci ? aciCover(el.kind, S.exposure, dO) : dO;
      out.push(mk('cover:' + tag, 'mesh-cover', aci ? ACI + ' Table 20.5.1.3.1' : EC2 + ' 4.4.1.2 Table 4.2', L.cover, reqC, '>=', 'mm', { layer: L.key, exposure: S.exposure }));
      if (L.pieces.length) {
        const edge = L.cells ? L.cover : Math.min(...L.pieces.map((p) => Math.min(p.rect[0], p.rect[1], F0(el).U - p.rect[2], F0(el).V - p.rect[3])));
        out.push(mk('edge:' + tag, 'mesh-edge', aci ? ACI + ' Table 20.5.1.3.1' : EC2 + ' 4.4.1.2 Table 4.2', edge, reqC, '>=', 'mm', { layer: L.key, exposure: S.exposure }));
      }
      out.push(note('lap:' + tag, 'mesh-lap', '', { layer: L.key, side: L.lapSide, end: L.lapEnd }));
      if (L.cells) {
        out.push(note('cut:' + tag, 'mesh-cut-edge', '', { layer: L.key }));
        if (L.lost >= 5000) out.push({ id: 'dropped:' + tag, code: 'mesh-sliver', clause: '', status: 'fail', severity: 'warning', vars: { layer: L.key, n: L.dropped, area: (L.lost / 1e6).toFixed(2) + ' m²' } });
        const deck = ctx.decks?.get(el.id); if (deck && L.cover + T.dL + T.dC > t - deck + 1e-6) out.push({ id: 'deck:' + tag, code: 'mesh-deck-low', clause: '', status: 'fail', severity: 'warning', vars: { layer: L.key, mm: r1(L.cover + T.dL + T.dC - t + deck) } });
      } else if (L.dropped) out.push({ id: 'dropped:' + tag, code: 'mesh-dropped', clause: '', status: 'fail', severity: 'warning', vars: { layer: L.key, n: L.dropped } });
      if (L.tooMany) out.push({ id: 'many:' + tag, code: 'mesh-many', clause: '', status: 'fail', severity: 'warning', vars: { layer: L.key } });
    }
    if (el.meshPts && el.mesh?.bottom && ctx.decks?.has(el.id)) out.push({ id: 'deck:bottom-mesh', code: 'mesh-deck-bottom', clause: '', status: 'fail', severity: 'warning', vars: {} });
    for (const k of info.meshReplaces || []) out.push(note('replaces:' + k, 'mesh-replaces', '', { layer: k }));
    for (const d of el.meshDropped || []) out.push({ id: 'invalid:' + d.layer, code: 'mesh-invalid', clause: '', status: 'fail', severity: 'warning', vars: { layer: d.layer } });
    if (F0(el).ring) out.push(...shapeNotes(el, info)); else if (isArc(el)) out.push(...arcChecks(el, info, note));
    // minimum steel per direction (all layers together), per metre; a mesh counts by its wires (L along u, C along v)
    const meshAs = (dir, face) => meshL.filter((L) => face === undefined || L.face === face).reduce((s, L) => s + (dir === 'u' ? Math.PI * L.type.dL ** 2 / 4 * 1000 / L.type.pL : Math.PI * L.type.dC ** 2 / 4 * 1000 / L.type.pC), 0);
    for (const dir of ['u', 'v']) {
      const As = info.layers.reduce((s, L) => s + B(L.dirs[dir].bar).area * 1000 / L.dirs[dir].spacing, 0) + meshAs(dir);
      if (!wall) {
        if (aci) { out.push(mk('rho:' + dir, 'rho-min', ACI + ' 24.4.3.2', As / (1000 * t) * 100, 0.18, '>=', 'pct', { dir })); }
        else if (el.bot.on !== false || !(As > 0)) {   // without a bottom layer there is nothing of it to compare
          const L0 = info.layers.find((x) => x.face === 0)?.dirs[dir], M0 = meshL.find((x) => x.face === 0);
          const db0 = L0 ? B(L0.bar).db : M0 ? (M0.type.outer === 'L' ? M0.type.dL : M0.type.dC) : 10, dd = t - el.cover.bot - db0 / 2;
          out.push(mk('rho:' + dir, 'as-min', EC2 + ' 9.3.1.1 (1), 9.2.1.1 (9.1N)', L0 ? B(L0.bar).area * 1000 / L0.spacing : meshAs(dir, 0), Math.max(0.26 * fctm(S.fc) / S.fy, 0.0013) * 1000 * dd, '>=', 'mm²', { dir }));
        }
      } else if (aci) {
        const small = (info.layers[0] ? B(info.layers[0].dirs[dir].bar).db : Math.max(...meshL.map((x) => Math.max(x.type.dL, x.type.dC)))) <= 16 + 1e-6 && S.fy >= 420;
        const rho = dir === 'v' ? (small ? 0.0012 : 0.0015) : (small ? 0.0020 : 0.0025);
        out.push(mk('rho:' + dir, 'rho-min', ACI + ' 11.6.1', As / (1000 * t) * 100, rho * 100, '>=', 'pct', { dir }));
      } else if (dir === 'v') out.push(mk('rho:v', 'rho-min', EC2 + ' 9.6.2 (1)', As / (1000 * t) * 100, 0.2, '>=', 'pct', { dir }));
      else { const Av = info.layers.reduce((s, L) => s + B(L.dirs.v.bar).area * 1000 / L.dirs.v.spacing, 0) + meshAs('v'); out.push(mk('rho:u', 'rho-min', EC2 + ' 9.6.3 (1)', As, Math.max(0.25 * Av, 0.001 * 1000 * t), '>=', 'mm²', { dir })); }
    }
    if (wall && aci && t > 250 && el.faces === 1) out.push({ id: 'layers', code: 'layers', clause: ACI + ' 11.7.2.3', status: 'fail', severity: 'warning', vars: { t } });
    // where the U-bars at an edge have no room for their lap: closed ties in their place, or none
    for (const q of info.edge?.short || []) for (const [k, more] of [['ties', ''], ['none', '-none']]) if (q[k]) {
      const [code, which] = q.opening < 0 ? ['edge-long', wall || q.dir === 'u' ? '' : ':v'] : ['edge-open', ':' + q.opening];
      out.push({ id: code + more + which, code: code + more, clause: '', status: 'fail', severity: 'warning', vars: { ...(q.opening < 0 ? {} : { n: q.opening + 1 }), count: q[k], bar: info.edge.bar, leg: r1(info.edge.leg), room: r1(Math.max(0, q.room)) } });
    }
    if (info.edge && info.edge.made !== 0 && res.groups.some((g) => g.role === 'edge')) out.push(note('edge', 'edge', info.edge.lap.clause, { bar: info.edge.bar, leg: r1(info.edge.leg) }));
  }
  return out;
}

/** The column that stands on this one, if one does and has ties of its own. */
const startersOver = (el, ctx) => columnsAbove(el, ctx.elements).find((c) => c.bars !== 'imported') || null;
/** What laps a column's bars at its base: the starters of a footing of the model under it, or the column below spliced up. */
export function startersBelow(el, ctx) {
  for (const f of ctx.footings || []) {
    if (!f.starters?.on || Math.abs(f.top - el.z0) > 1) continue;
    const r = (f.rotation || 0) * Math.PI / 180, dx = el.x - f.x, dy = el.y - f.y;
    const lx = Math.cos(r) * dx + Math.sin(r) * dy, ly = -Math.sin(r) * dx + Math.cos(r) * dy;
    if (Math.abs(lx) <= f.L / 2 && Math.abs(ly) <= f.B / 2) {
      const { nx, ny } = f.starters, inner = Math.max(0, nx - 2) * Math.max(0, ny - 2);      // the ones inside the grid have no column bar beside them
      return { from: 'footing', id: f.id, bar: f.starters.bar, n: nx * ny - inner, provided: f.starters.projection };
    }
  }
  for (const f of ctx.footings || []) for (const [k, s] of (f.more || []).entries()) {   // the starters of a further column (foot-rec.js): the column stands over them
    if (Math.abs(f.top - el.z0) > 1) continue;
    const r = (f.rotation || 0) * Math.PI / 180, dx = f.x + Math.cos(r) * s.x - Math.sin(r) * s.y - el.x, dy = f.y + Math.sin(r) * s.x + Math.cos(r) * s.y - el.y;
    if (Math.hypot(dx, dy) <= Math.min(el.w, el.d) / 2) return { from: 'footing', id: f.id, bar: s.bar, n: s.nx * s.ny - Math.max(0, s.nx - 2) * Math.max(0, s.ny - 2), provided: s.projection, more: k };
  }
  for (const c of ctx.elements || []) {
    if (c.kind !== 'column' || c === el || c.top !== 'splice' || Math.abs(c.z1 - el.z0) > 1 || Math.hypot(c.x - el.x, c.y - el.y) > Math.min(el.w, el.d) / 2) continue;
    const lapUse = c.lap > 0 ? c.lap : roundUp(lapLen(ctx.bars.get(c.long.bar), { ...codeOpts(ctx.settings, { cover: c.cover, clear: 50, confined: true, compression: ctx.settings.colLap === 'compression' }), lapPct: 100 }).value);
    return { from: 'column', id: c.id, bar: c.long.bar, n: 2 * (c.long.nw + c.long.nd - 2), provided: c.rise || lapUse };
  }
  return null;
}
