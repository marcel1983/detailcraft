/* SPDX-License-Identifier: Apache-2.0 */
/**
 * rc-place.js — the geometry of drawing concrete walls, slabs and openings by clicking, and of dividing a wall in two. Pure: no DOM, no words,
 * nothing of the model is changed. A refusal is { why, vars? }: a code the caller words (rc.draw.err.*; for a cut see CUT_WORD). Millimetres.
 *
 *   wallFrom(a, b, { t, z0, z1, rise })      → { ok, e } | { why: 'short' | 'vertical' | 'height' }   a and b the ends of the centre line; one right above the other is 'vertical'. rise: curved (rc/wall-arc.js);
 *                                              what an arc cannot be is { why, vars, arc: true }, with the words of a generic wall (gwall.err.*)
 *   baseTop(levels, z, { base, to, height }) → { z0, z1 } | { why: 'no-level' | 'height' }    base '' = the level at or under z, else a level's name;
 *                                              to '' = the next level up, TO_HEIGHT = `height` above the base, else a level's name
 *   wallOutline(a, b, t, z, rise)            → [[p, q]] the four sides of the wall in plan, at height z; of a curved one more, along the curve
 *   slabFromCorners(a, b, rot, t)            → { ok, e } | { why: 'small' }                   opposite corners at the top, sides turned by rot degrees
 *   slabFromPoints(pts, rot, t)              → { ok, e } | { why, vars }                      its corners one after the other, at the height of the first; its bars turned by rot degrees. why: of cleanOutline (outline.js), or 'wide' (max: the most it measures)
 *   cornersOf(el)                            → [[x, y], …]                                    the corners of a slab in the coordinates of the model
 *   outlinePatch(el, pts)                    → { ok, patch: { outline } } | { why, vars }     the edit that gives a slab these corners (as cornersOf); its x, y and its openings stay where they are
 *   changesCorners(el, pts)                  → would these corners change the slab: false when all they have more than it lies in line with those beside it
 *   wallAt(elements, p, { level, reach, hidden }) → the wall under a point of the plan of a level, or null; hidden(key 'rc:<id>', element) → leave it out
 *   placeOn(el, p)                           → { u, v } from the corner of the wall or slab (panelFrame)
 *   openingAt(el, p, { kind, w, h, sill, inPlan }) → as fitOpening, or { why: 'what' | 'door-slab' }     the opening a click at p puts in
 *   fitOpening(el, o, skip = -1)             → { ok, open, pushed } | { why: 'large' (w, h: the most) | 'overlap' | 'most' (n) }   skip: the opening o stands for
 *   openingRect(el, o, { plan })             → its 4 corners, halfway through a wall or on top of a slab; plan: across a wall's thickness, on its top. In a curved wall a ring with more points, along the curve
 *   gripsOf(el, { plan })                    → [{ rc: true, id, i, part: 'mid' | 'c0'..'c3' | 'l' | 'r', p, n }]   n square to the plane it is dragged in
 *   dragOpening(el, i, part, p)              → as fitOpening, or { why: 'gone' }              a corner or a side moves and the one across from it stays
 *   cutAt(el, p, { lines, reach })           → { s, snapped: 'mid' | 'peak' | 'line' | null }          lines: [{ a, b }] in plan (grids.js straightLines)
 *   topsPatch(el, tops)                      → { ok, tops, patch } | { why, vars }            the edit that gives a wall this top (outline.js); level is said as two equal heights. why also: 'top-open' | 'slope-open' (n: the opening a level or a sloped top would cut), 'top-high' (max), 'slope-imported'
 *   levelOnly(el)                            → can the top of this wall only go up and down as it is: it has mesh, or bars that go on into a wall above
 *   topGripsOf(el)                           → [{ rc: true, id, part: 't0' | 't1' | 'tp', p, n }]      its two top corners and its higher point
 *   dragTop(el, part, p, { levels, reach })  → as topsPatch                                   an end goes up and down, the higher point also along the wall
 *   peakAdd(el)                              → as topsPatch                                   a higher point to begin with: in the middle, 500 over the line between the ends
 *   underOf(beam)                            → { P: { o, n }, plan } | { why: 'trim-what' | 'trim-bent' }        the plane of a straight beam's underside, through the lowest line of its section, and the four
 *       corners it covers in plan. beam: a concrete beam, a built part, or the parts of one beam (the first says which way it runs; those that run another way do not count). Notches do not count
 *   beamUnder(state, built, ref)             → the same of the beam or member a click found: of a tapered one its lower flange, of a bought joist its bottom chord
 *   trimTo(el, planes, gap = 0)              → { ok, tops, patch, reach: [{ from, to, whole }] } | { why, vars }      a wall's top taken to the underside of one beam, or of two, one for each slope (the lower of the two lines).
 *       planes: of underOf, or { P } of a plane with no ends. gap: square to it. Across the thickness the lower side counts. reach: what each beam covers of the wall; whole: all of its own slope
 *       A curved wall has a level top: to all these, and to trimTo, it is { why: 'arc-top' } or 'arc-trim', and it has no grips there
 *   splitWall(el, s, { stock, splice, db })  → { ok, first, second, lost: { mesh, laps, filled } } | { why: 'short' (min) | 'opening' (at) | 'peak' (min) | 'kind' | 'imported' | 'curve' }
 *       splice = how far its upright bars go on over its top, db = their diameter; first and second are records without id and phase; filled: fewer than 2 of a
 *       number of upright bars at a spacing fell in a piece, and it has the usual rule at that spacing instead. A sloped top goes on as it was over both; it is
 *       not cut near its higher point ('peak'), only right at it, and there each piece has one slope. Of such a wall lost also has `levels`: its level bars may be at other heights in the two pieces
 *   crossesCut(el, s, pts)                   → does a bar's line go through the concrete where the wall is cut at s
 *   handLeft(was, now, placed, settings)     → { n, out }   the bars placed by hand (state.rc.placed; they keep their place) a wall or slab has when its top or its corners change. n: those placed on it, those placed on nothing that
 *       run in it, and those of other elements that come out of it; out: of these, how many now stand outside the concrete, in whole or in part, where they were in it
 *   handPast(el, placed, settings)           → how many bars placed by hand in this wall or slab come out over its top, or past its outline; one placed on nothing counts only while a part of it runs inside
 *   handWatch()                             → (el, past) → is that to be told of this element. A level wall and a rectangular slab can have bars that come out on purpose since they were made: of these only what a change of their top or
 *                                             outline brought about, seen since it was first asked. A sloped wall and a slab by points: always
 *
 * Under a slope an opening is set lower where it has to be ({ why: 'slope-fit', vars: { h } } where it has no room, h the most it can reach); in a slab by points it has to be inside the outline ('outside').
 *
 * All that is measured along a curved wall is along its centre line, and a click anywhere in its thickness is on the ray through it: placeOn and everything after it work as on a straight one.
 *
 * An opening is the model's own record: { at, sill, w, h } in a wall, { x, y, w, h } in a slab (rc/elements.js, which also has the limits kept here).
 */
import { panelFrame, bodyOf, DEFAULTS } from './rc/elements.js';
import { shaped, slabBox, ringSpans, topAt, roofAt, topsOf, topsMost, cleanTops, cleanOutline, rectInside, minusLine, AT_PEAK, PEAK_OFF, STEEP, TOP_MIN, MISS } from './rc/outline.js';
import { cleanLapPlan, TOL } from './rc/laps.js';
import { setOut } from './rc/setout.js';
import { placedGroups } from './rc/handbars.js';
import { BARS } from './rebar.js';
import { add, sub, mul, norm, toWorld } from './geom.js';
import { geoOf, planLoops, stations } from './gwall.js';
import { isArc, lengthOf, cleanRise, arcEnds, uprightK } from './rc/wall-arc.js';

const PEAK_UP = 500;   // how far a new higher point is over the line between the ends
export const MIN_WALL = 300, STEP = 10, OPEN_MOST = 50, OPEN_MIN = 50, TO_HEIGHT = '#height';
/** What an opening starts with; which of them it was is not kept. */
export const KINDS = Object.freeze({ door: Object.freeze({ w: 900, h: 2100, sill: 0 }), window: Object.freeze({ w: 1200, h: 1200, sill: 900 }), hole: Object.freeze({ w: 600, h: 600, sill: 900 }) });
/** The word (rc.draw.err.<word>) of each refusal of splitWall. */
export const CUT_WORD = Object.freeze({ short: 'cut-short', opening: 'cut-open', peak: 'cut-peak', kind: 'what', imported: 'cut-imported', curve: 'cut-curve' });

const NEAR = 0.01;   // a limit missed by less than this is met: what is left over from rounding
const r3 = (v) => Math.round(v * 1000) / 1000 + 0, r6 = (v) => Math.round(v * 1e6) / 1e6 + 0, step = (v) => Math.round(v / STEP) * STEP + 0;
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const flat = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
const isPanel = (el) => el?.kind === 'wall' || el?.kind === 'slab';
const onPanel = (F, u, v, n) => (F.arc ? [...F.arc.at(u, F.t / 2 - n), F.O[2] + v] : [0, 1, 2].map((i) => F.O[i] + F.eu[i] * u + F.ev[i] * v + F.en[i] * n));
/** A place of the model as [u, v, n] of the panel; on a curve u is along its centre line. */
const offPanel = (F, p) => { const z = (p[2] ?? 0) - F.O[2]; if (F.arc) { const q = F.arc.of(p); return [q.s, z, F.t / 2 - q.off]; } const d = [p[0] - F.O[0], p[1] - F.O[1], z]; return [dot(d, F.eu), dot(d, F.ev), dot(d, F.en)]; };

// ---------------------------------------------------------------- walls and slabs from points

export function wallFrom(a, b, { t = DEFAULTS.wall.t, z0, z1, rise = 0 }) {
  if (flat(a, b) < 1 && Math.abs((b[2] ?? 0) - (a[2] ?? 0)) >= 1) return { why: 'vertical' };
  const r = rise ? cleanRise(a, b, rise, t) : { rise: 0 }; if (r.why) return { ...r, arc: true };
  if (!((r.rise ? geoOf({ a, b, rise: r.rise }).L : flat(a, b)) >= MIN_WALL)) return { why: 'short', vars: { min: MIN_WALL } };
  if (!(z1 - z0 >= MIN_WALL)) return { why: 'height', vars: { min: MIN_WALL } };
  return { ok: true, e: { kind: 'wall', a: [a[0], a[1]], b: [b[0], b[1]], ...(r.rise ? { rise: r.rise } : {}), z0, z1, t } };
}

export function baseTop(levels, z, { base = '', to = '', height = 0 } = {}) {
  const up = [...(levels || [])].sort((p, q) => p.z - q.z), named = (n) => up.find((l) => l.name === n);
  const from = base ? named(base) : up.filter((l) => l.z <= z + 0.5).pop();
  if (base && !from) return { why: 'no-level' };
  const z0 = from ? from.z : z;   // under every level: where it was clicked
  const top = to === TO_HEIGHT ? { z: z0 + Number(height) } : to ? named(to) : up.find((l) => l.z > z0 + 0.5);
  if (!top) return { why: 'no-level' };
  return top.z - z0 >= MIN_WALL ? { z0, z1: top.z } : { why: 'height', vars: { min: MIN_WALL } };
}

export function wallOutline(a, b, t, z, rise = 0) {
  const l = flat(a, b);
  if (l < 1e-6) return [];
  if (rise && Math.abs(rise) < l / 2) { const ring = planLoops({ a, b, t, rise }, null, 5).solid[0].map((p) => [...p, z]); return ring.map((p, i) => [p, ring[(i + 1) % ring.length]]); }
  const x = -(b[1] - a[1]) / l * t / 2, y = (b[0] - a[0]) / l * t / 2;
  const q = [[a[0] - x, a[1] - y, z], [b[0] - x, b[1] - y, z], [b[0] + x, b[1] + y, z], [a[0] + x, a[1] + y, z]];
  return q.map((p, i) => [p, q[(i + 1) % 4]]);
}

export function slabFromCorners(a, b, rot = 0, t = DEFAULTS.slab.t) {
  const r = (rot || 0) * Math.PI / 180, c = Math.cos(r), s = Math.sin(r), dx = b[0] - a[0], dy = b[1] - a[1];
  const L = rot ? r3(Math.abs(dx * c + dy * s)) : Math.abs(dx), B = rot ? r3(Math.abs(dy * c - dx * s)) : Math.abs(dy);
  if (!(L >= MIN_WALL && B >= MIN_WALL)) return { why: 'small', vars: { min: MIN_WALL } };
  return { ok: true, e: { kind: 'slab', x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2, L, B, z: a[2], t, ...(rot ? { rot } : {}) } };
}

const FAR = 1e5;   // the most an outline measures, as a slab's length and width do
const turnOf = (rot) => { const r = (rot || 0) * Math.PI / 180; return [Math.cos(r), Math.sin(r)]; };
/** Corners of the model from the place o, before the turn, as an outline or why they make none. */
function ownOutline(pts, o, rot) {
  const [c, s] = turnOf(rot), own = pts.map((p) => { const x = p[0] - o[0], y = p[1] - o[1]; return rot ? [x * c + y * s, y * c - x * s] : [x, y]; });
  if ([0, 1].some((k) => { const v = own.map((p) => p[k]); return Math.max(...v) - Math.min(...v) > FAR || v.some((q) => Math.abs(q) > FAR); })) return { why: 'wide', vars: { max: FAR } };
  return cleanOutline(own);
}

export function slabFromPoints(pts, rot = 0, t = DEFAULTS.slab.t) {
  if (!pts.length) return { why: 'few', vars: {} };
  const o = pts[0], r = ownOutline(pts, o, rot); if (r.why) return r;
  const [x0, y0, x1, y1] = r.box, u = (x0 + x1) / 2, v = (y0 + y1) / 2, [c, s] = turnOf(rot);
  return { ok: true, e: { kind: 'slab', x: rot ? o[0] + u * c - v * s : o[0] + u, y: rot ? o[1] + u * s + v * c : o[1] + v, L: r3(x1 - x0), B: r3(y1 - y0), z: o[2], t, ...(rot ? { rot } : {}), ...(r.outline ? { outline: r.outline.map(([x, y]) => [r3(x - u), r3(y - v)]) } : {}) } };
}

export function cornersOf(el) {
  const [c, s] = turnOf(el.rot), l = el.L / 2, b = el.B / 2;
  return (el.outline || [[-l, -b], [l, -b], [l, b], [-l, b]]).map(([x, y]) => (el.rot ? [el.x + x * c - y * s, el.y + x * s + y * c] : [el.x + x, el.y + y]));
}

export function outlinePatch(el, pts) {
  if (el?.kind !== 'slab') return { why: 'what' };
  const r = ownOutline(pts, [el.x, el.y], el.rot); if (r.why) return r;
  const [x0, y0, x1, y1] = r.box;
  return { ok: true, patch: { outline: r.outline || [[x0, y0], [x1, y0], [x1, y1], [x0, y1]] } };   // a rectangle too: the model says whether it is a plain one
}

export function changesCorners(el, pts) {
  const a = outlinePatch(el, cornersOf(el)).patch?.outline, b = outlinePatch(el, pts).patch?.outline; if (!a || !b || a.length !== b.length) return true;
  return !a.some((_, k) => b.every((p, i) => flat(p, a[(i + k) % a.length]) <= NEAR));   // the first of them may be another one
}

// ---------------------------------------------------------------- places on them

export function placeOn(el, p) {
  const [u, v] = offPanel(panelFrame(el), p); return { u, v };
}

/** Walls one over the other share a face, so they are told apart by what the plan of a level cuts (1500 over it), not by a ray. Of two under the point,
 *  the one it is in comes first, then the upper one, then the one whose middle is nearer. */
export function wallAt(elements, p, { level = 0, reach = 0, hidden = null } = {}) {
  let best = null;
  for (const el of elements || []) {
    if (el.kind !== 'wall' || !(el.z0 < level + 1500 && el.z1 > level + 1) || hidden?.('rc:' + el.id, el)) continue;
    const F = panelFrame(el), [u, , n] = offPanel(F, [p[0], p[1], F.O[2]]);
    const out = Math.hypot(Math.max(0, -u, u - F.U), Math.max(0, -n, n - F.t));
    if (out > reach + 1e-6 || (el.tops && !(el.z0 + topAt(el, u) > level + 1))) continue;   // under a slope: as high as it is there
    const q = [out, -el.z0, Math.abs(n - F.t / 2)], k = best ? [0, 1, 2].find((i) => Math.abs(q[i] - best.q[i]) > 1e-6) : 0;
    if (k !== undefined && (!best || q[k] < best.q[k])) best = { el, q };
  }
  return best && best.el;
}

export function cutAt(el, p, { lines = [], reach = 100 } = {}) {
  const F = panelFrame(el), { u } = placeOn(el, p), to = [{ s: F.U / 2, snapped: 'mid' }, ...(el.tops?.length === 4 ? [{ s: el.tops[2], snapped: 'peak' }] : [])];
  for (const l of lines) {
    const a = l.a || l[0], b = l.b || l[1], x = b[0] - a[0], y = b[1] - a[1];
    if (F.arc) {   // up to two places
      const { c, R } = F.arc, w = Math.hypot(x, y), m = ((c[0] - a[0]) * x + (c[1] - a[1]) * y) / w, far = ((c[0] - a[0]) * y - (c[1] - a[1]) * x) / w; if (!(w > 0) || Math.abs(far) >= R) continue;
      for (const k of [-1, 1]) { const q = m + k * Math.sqrt(R * R - far * far), { s } = F.arc.of([a[0] + x / w * q, a[1] + y / w * q]); if (s > 0 && s < F.U) to.push({ s, snapped: 'line' }); } continue;
    }
    const D = F.eu[0] * y - F.eu[1] * x;
    if (Math.abs(D) < 1e-6 * Math.hypot(x, y) || !(Math.hypot(x, y) > 0)) continue;   // along the wall
    const s = ((a[0] - el.a[0]) * y - (a[1] - el.a[1]) * x) / D;
    if (s > 0 && s < F.U) to.push({ s, snapped: 'line' });
  }
  const c = to.map((q) => ({ ...q, d: Math.abs(q.s - u) })).sort((q, r) => q.d - r.d)[0];
  return c.d <= reach ? { s: r3(c.s), snapped: c.snapped } : { s: Math.max(0, Math.min(r3(F.U), step(u))), snapped: null };
}

// ---------------------------------------------------------------- openings

/** Where the openings of an element may be, on its panel: the length and the height, as cleanElement measures them, and the cover kept at the edges. A wall's go down to its foot.
 *  Of a sloped wall or a slab by points it is the box round it: whether an opening is under the slope or inside the outline is said by the model (cleanElement). at: the middle of a slab's box from its x, y. */
function roomOf(el) {
  if (el.kind === 'slab') { const { u0, v0 } = slabBox(el), c = el.outline ? Math.max(el.cover.bot, el.cover.top) : el.cover.bot; return { U: el.L, V: el.B, c, foot: c, at: [u0 + el.L / 2, v0 + el.B / 2] }; }
  return { U: lengthOf(el), V: el.z1 - el.z0, c: el.cover, foot: 0 };
}
const boxOf = (el, o) => { if (el.kind !== 'slab') return [o.at, o.sill, o.at + o.w, o.sill + o.h]; const { u0, v0 } = slabBox(el); return [-u0 + o.x - o.w / 2, -v0 + o.y - o.h / 2, -u0 + o.x + o.w / 2, -v0 + o.y + o.h / 2]; };
const openOf = (el, u, v, w, h) => { if (el.kind !== 'slab') return { at: r3(u), sill: r3(v), w, h }; const { u0, v0 } = slabBox(el); return { x: r3(u + w / 2 + u0), y: r3(v + h / 2 + v0), w, h }; };

/** The most an opening from `at`, w wide, may reach under a slope. The top has no low point, so one of its two ends says it. */
const roofOver = (el, at, w, c) => Math.min(roofAt(el, at, c), roofAt(el, at + w, c));

export function fitOpening(el, o, skip = -1) {
  if (!isPanel(el)) return { why: 'what' };
  const list = el.open || [], R = roomOf(el), slab = el.kind === 'slab';
  if (skip < 0 && list.length >= OPEN_MOST) return { why: 'most', vars: { n: OPEN_MOST } };
  const w = Math.max(OPEN_MIN, o.w), h = Math.max(OPEN_MIN, o.h);
  if (!(R.c + w <= R.U - R.c) || !(R.foot + h <= R.V - R.c)) return { why: 'large', vars: { w: Math.max(0, Math.floor(R.U - 2 * R.c)), h: Math.max(0, Math.floor(R.V - R.c - R.foot)) } };
  let open, pushed = false;
  if (slab) {
    const one = (x, size, whole, at) => { const m = whole / 2 - R.c - size / 2, q = Math.max(at - m, Math.min(at + m, x)); if (q === x) return x; pushed = true; let y = r3(q); if (Math.abs(y - at) + size / 2 > whole / 2 - R.c) y = r3(y - Math.sign(y - at) * 0.001); return y; };
    open = { x: one(o.x, w, R.U, R.at[0]), y: one(o.y, h, R.V, R.at[1]), w, h };
  } else {
    const one = (x, size, lo, hi) => { if (x < lo) { pushed ||= lo > 0; return lo; } if (x + size <= hi) return x; pushed = true; let y = r3(hi - size); if (y + size > hi) y = r3(y - 0.001); return Math.max(lo, y); };
    open = { at: one(o.at, w, R.c, R.U - R.c), sill: one(o.sill, h, 0, R.V - R.c), w, h };
  }
  if (el.tops) { const roof = roofOver(el, open.at, w, R.c); if (open.sill + h > roof + NEAR) { pushed = true; open.sill = Math.floor((roof - h) * 1000) / 1000 + 0; } if (open.sill < 0) return { why: 'slope-fit', vars: { h: Math.max(0, Math.floor(roof)) } }; }
  if (el.outline && !rectInside(el.outline, [open.x - w / 2, open.y - h / 2, open.x + w / 2, open.y + h / 2], R.c)) return { why: 'outside' };
  const a = boxOf(el, open);
  if (list.some((q, i) => { if (i === skip) return false; const b = boxOf(el, q); return a[0] < b[2] - NEAR && b[0] < a[2] - NEAR && a[1] < b[3] - NEAR && b[1] < a[3] - NEAR; })) return { why: 'overlap' };
  return { ok: true, open, pushed };
}

export function openingAt(el, p, { kind = 'hole', w, h, sill, inPlan = false } = {}) {
  if (!isPanel(el)) return { why: 'what' };
  const slab = el.kind === 'slab', D = KINDS[kind] || KINDS.hole, hole = D === KINDS.hole, or = (v, d) => (Number.isFinite(v) ? v : d);
  if (slab && !hole) return { why: 'door-slab' };
  const W = Math.max(OPEN_MIN, or(w, D.w)), H = Math.max(OPEN_MIN, or(h, D.h)), { u, v } = placeOn(el, p);
  if (slab) { const { u0, v0 } = slabBox(el); return fitOpening(el, { x: step(u + u0), y: step(v + v0), w: W, h: H }); }
  return fitOpening(el, { at: step(u - W / 2), sill: hole && !inPlan ? step(v - H / 2) : or(sill, D.sill), w: W, h: H });
}

export function openingRect(el, o, { plan = false } = {}) {
  const F = panelFrame(el), [u0, v0, u1, v1] = boxOf(el, o);
  if (F.arc) {
    const us = [u0, ...stations(el, 2, [u0, u1], F.arc).filter((u) => u > u0 + 1 && u < u1 - 1), u1], row = (v, n) => us.map((u) => onPanel(F, u, v, n));
    return plan ? [...row(F.V, 0), ...row(F.V, F.t).reverse()] : [...row(v0, F.t / 2), ...row(v1, F.t / 2).reverse()];
  }
  if (plan && el.kind === 'wall') return [[u0, 0], [u1, 0], [u1, F.t], [u0, F.t]].map(([u, n]) => onPanel(F, u, F.V, n));
  const n = el.kind === 'wall' ? F.t / 2 : F.t;
  return [[u0, v0], [u1, v0], [u1, v1], [u0, v1]].map(([u, v]) => onPanel(F, u, v, n));
}

export function gripsOf(el, { plan = false } = {}) {
  if (!isPanel(el)) return [];
  const F = panelFrame(el), wall = el.kind === 'wall', n = wall && !plan ? F.en : [0, 0, 1], out = [];
  (el.open || []).forEach((o, i) => {
    const [u0, v0, u1, v1] = boxOf(el, o), um = (u0 + u1) / 2, vm = (v0 + v1) / 2;
    // in plan a wall's stand at the opening's own middle height: dragged level, its sill stays as it is
    const at = wall && plan ? { mid: [um, vm], l: [u0, vm], r: [u1, vm] } : { mid: [um, vm], c0: [u0, v0], c1: [u1, v0], c2: [u1, v1], c3: [u0, v1] };
    for (const [part, [u, v]] of Object.entries(at)) out.push({ rc: true, id: el.id, i, part, p: onPanel(F, u, v, wall ? F.t / 2 : F.t), n: F.arc && !plan ? [...F.arc.N(u).map((q) => -q), 0] : n });
  });
  return out;
}

export function dragOpening(el, i, part, p) {
  const o = isPanel(el) && el.open?.[i];
  if (!o) return { why: 'gone' };
  const { u, v } = placeOn(el, p), R = roomOf(el), to = (want, was) => (Math.abs(want - was) < 0.5 ? was : step(want));   // what is hardly moved stays, also off the 10 mm
  const S = el.kind === 'slab' && slabBox(el);
  if (part === 'mid') return fitOpening(el, S ? { ...o, x: to(u + S.u0, o.x), y: to(v + S.v0, o.y) } : { ...o, at: to(u - o.w / 2, o.at), sill: to(v - o.h / 2, o.sill) }, i);
  const box = boxOf(el, o), left = part === 'l' || part === 'c0' || part === 'c3', low = part === 'c0' || part === 'c1';
  let pushed = false;
  /** One side moved to x, the other stays: → [start, size]. */
  const side = (first, a, b, x, lo, hi) => {
    const most = Math.floor((first ? b - lo : hi - a) * 1000 + 1e-6) / 1000, want = to(first ? b - x : x - a, r3(b - a));
    if (want > most && !(first && lo === 0)) pushed = true;
    const size = Math.min(most, Math.max(OPEN_MIN, want));
    return [first ? b - size : a, size];
  };
  const [at, w] = side(left, box[0], box[2], u, R.c, R.U - R.c), roof = el.tops ? roofOver(el, at, w, R.c) : Infinity;   // what goes on under the lower part of a slope gets less high
  const [sill, h] = part[0] === 'c' ? side(low, box[1], Math.min(box[3], roof), v, R.foot, Math.min(R.V - R.c, roof)) : [box[1], o.h];
  const r = fitOpening(el, openOf(el, at, sill, w, h), i);
  return r.ok ? { ...r, pushed: r.pushed || pushed } : r;
}

// ---------------------------------------------------------------- the top of a wall

export const levelOnly = (el) => el?.kind === 'wall' && !el.tops && (!!el.mesh || el.top === 'splice');
export function topsPatch(el, tops) {
  if (el?.kind !== 'wall') return { why: 'what' };
  if (isArc(el)) return { why: 'arc-top' };
  const most = topsMost(el, tops); if (most !== null) return { why: 'top-high', vars: { max: most } };
  const r = cleanTops(tops, flat(el.a, el.b)); if (r.why) return { why: r.why, vars: r.vars };
  if (el.bars === 'imported' && !el.tops && (r.tops || Math.abs(r.high - (el.z1 - el.z0)) > NEAR)) return { why: 'slope-imported' };   // level or not, they would stay as they are
  const to = r.tops || [r.high, r.high], now = { ...el, tops: r.tops, z1: el.z0 + r.high };
  const n = (el.open || []).findIndex((o) => o.sill + o.h > roofOver(now, o.at, o.w, el.cover) + (r.tops ? NEAR : 0));
  return n < 0 ? { ok: true, tops: to, patch: { tops: to } } : { why: r.tops ? 'slope-open' : 'top-open', vars: { n: n + 1 } };   // never without a top: a wall that has none is as high as its highest point was
}

export function topGripsOf(el) {
  if (el?.kind !== 'wall' || isArc(el)) return [];
  const F = panelFrame(el), [a, b, at, peak] = topsOf(el);
  return [['t0', 0, a], ['t1', F.U, b], ...(at === undefined ? [] : [['tp', at, peak]])].map(([part, u, v]) => ({ rc: true, id: el.id, part, p: onPanel(F, u, v, F.t / 2), n: F.en }));
}

/** levels: heights in space that are caught, as the other end's is, within reach. */
export function dragTop(el, part, p, { levels = [], reach = 0 } = {}) {
  if (el?.kind !== 'wall') return { why: 'gone' };
  if (isArc(el)) return { why: 'arc-top' };
  const tops = [...topsOf(el)], i = { t0: 0, t1: 1, tp: 3 }[part], { u, v } = placeOn(el, p), U = flat(el.a, el.b);
  if (tops[i] === undefined) return { why: 'gone' };
  const to = (want, was, near) => {
    if (Math.abs(want - was) < 0.5) return was;   // what is hardly moved stays, also off the 10 mm
    const c = near.filter((q) => Math.abs(q - want) <= reach).sort((q, r) => Math.abs(q - want) - Math.abs(r - want))[0];
    return c === undefined ? step(want) : r3(c);
  };
  tops[i] = to(v, tops[i], [...levels.map((z) => z - el.z0), ...tops.slice(0, 2).filter((_, k) => k !== i)]);
  if (levelOnly(el)) tops[0] = tops[1] = tops[i];
  if (part === 'tp') tops[2] = Math.max(PEAK_OFF, Math.min(r3(U - PEAK_OFF), to(u, tops[2], [U / 2])));
  return topsPatch(el, tops);
}

export function peakAdd(el) {
  if (el?.kind !== 'wall') return { why: 'what' };
  const [a, b] = topsOf(el), half = flat(el.a, el.b) / 2, most = Math.tan(STEEP * Math.PI / 180) * half - Math.abs(b - a) / 2;   // a short wall has room for less
  return topsPatch(el, [a, b, r3(half), r3((a + b) / 2 + Math.min(PEAK_UP, Math.floor(most)))]);
}

// ---------------------------------------------------------------- the top of a wall taken to a beam or a plane

const PLUMB = 0.95, SAME_WAY = 0.99999, LEVEL = 0.5;   // a member steeper than this is no beam; parts of one beam run the same way; a top nearer to level than this is level (outline.js)

export function underOf(beam) {
  const list = Array.isArray(beam) ? beam : [beam]; let x = null;
  const ends = [];   // the two ends of every line along the beam that can be its lowest or its widest
  if (list[0]?.kind === 'beam') { const B = bodyOf(list[0]), [l, w, h] = B.size, at = (i, j, k) => [0, 1, 2].map((q) => B.o[q] + B.ex[q] * i + B.ey[q] * j + B.ez[q] * k); x = B.ex; for (const j of [0, w]) for (const k of [0, h]) ends.push([at(0, j, k), at(l, j, k)]); }
  else {
    if (!list[0]?.frame || !list[0].profile) return { why: 'trim-what' };
    if (list.some((p) => p.curve || p.bends || p.shell || p.frame.bent)) return { why: 'trim-bent' };
    x = list[0].frame.x;
  }
  if (Math.abs(x[2]) > PLUMB) return { why: 'trim-what' };
  const up = norm(sub([0, 0, 1], mul(x, x[2]))), h = Math.hypot(x[0], x[1]), along = [x[0] / h, x[1] / h, 0], side = [-along[1], along[0], 0];
  if (!ends.length) for (const p of list) {
    if (Math.abs(dot(p.frame.x, x)) < SAME_WAY) continue;
    const P = p.profile, w = P.width / 2, d = P.depth / 2, on = (s, u, v) => toWorld(p.frame, s, u, v, p.voff || 0);
    if (P.kind === 'CHS') for (const k of [mul(up, -d), mul(side, d), mul(side, -d)]) ends.push([0, p.length].map((s) => add(on(s, 0, 0), k)));
    else for (const [u, v] of P.loops?.length ? P.loops.flat() : [[-w, -d], [w, -d], [w, d], [-w, d]]) ends.push([on(0, u, v), on(p.length, u, v)]);
  }
  const o = ends.map(([p]) => p).reduce((p, q) => (dot(q, up) < dot(p, up) ? q : p)), all = ends.flat(), of = (k) => all.map((p) => dot(p, k)), a = of(along), s = of(side), [a0, a1, s0, s1] = [Math.min(...a), Math.max(...a), Math.min(...s), Math.max(...s)];
  return { P: { o, n: up }, plan: [[a0, s0], [a1, s0], [a1, s1], [a0, s1]].map(([i, j]) => [along[0] * i + side[0] * j, along[1] * i + side[1] * j]) };
}

export function beamUnder(state, built, ref) {
  if (ref?.kind === 'rc') { const e = state.rc?.elements.find((q) => q.id === ref.id); return e?.kind === 'beam' ? underOf(e) : { why: e ? 'trim-what' : 'gone' }; }
  const m = ref?.kind === 'member' && state.members.find((q) => q.id === ref.id); if (!m) return { why: ref?.kind === 'member' ? 'gone' : 'trim-what' };
  if (m.type !== 'plate') return underOf((built?.parts || []).filter((p) => p.member === m.id));
  const web = m.builtup ? m : m.role && state.members.find((q) => q.id === m.attach && q.builtup); if (!web) return { why: 'trim-what' };
  const flanges = state.members.filter((q) => q.attach === web.id && (q.role === 'bottom' || q.role === 'top')).map((q) => built?.byId.get(q.id)).filter(Boolean), high = (p) => toWorld(p.frame, p.length / 2, 0, 0, p.voff || 0)[2];
  return underOf(flanges.sort((p, q) => high(p) - high(q))[0]);   // the lower one, also of a beam turned over
}

/** What of the strip 0..U, 0..t a convex outline covers: [from, to] along it, or null. */
function covers(pts, U, t) {
  let out = pts;
  for (const [k, lim, sign] of [[0, 0, 1], [0, U, -1], [1, 0, 1], [1, t, -1]]) {
    const over = (p) => (p[k] - lim) * sign, was = out; out = [];
    was.forEach((p, i) => { const q = was[(i + 1) % was.length], a = over(p), b = over(q); if (a >= 0) out.push(p); if (a >= 0 !== b >= 0) out.push(p.map((v, j) => v + (q[j] - v) * a / (a - b))); });
  }
  const area = out.reduce((s, p, i) => { const q = out[(i + 1) % out.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0) / 2, us = out.map((p) => p[0]);
  return Math.abs(area) > 1 ? [Math.min(...us), Math.max(...us)] : null;
}

export function trimTo(el, planes, gap = 0) {
  if (el?.kind !== 'wall') return { why: 'what' };
  if (isArc(el)) return { why: 'arc-trim' };
  const F = panelFrame(el), U = flat(el.a, el.b), down = (v) => Math.floor(v * 1000 + 1e-3) / 1000 + 0, lines = [];   // down: never into the beam for the rounding
  for (const q of planes) {
    if (q.why) return q;
    const { o, n } = q.P; let on = null;
    if (Math.abs(n[2]) < 1e-4) return { why: 'trim-plumb' };
    if (q.plan) {
      const [p0, p1] = q.plan, way = [p1[0] - p0[0], p1[1] - p0[1]];
      if (Math.abs(way[0] * F.eu[0] + way[1] * F.eu[1]) < Math.hypot(...way) * (Math.SQRT1_2 - 1e-9)) return { why: 'trim-cross' };
      on = covers(q.plan.map(([x, y]) => { const d = [x - F.O[0], y - F.O[1]]; return [d[0] * F.eu[0] + d[1] * F.eu[1], d[0] * F.en[0] + d[1] * F.en[1]]; }), U, F.t);
      if (!on) return { why: 'trim-away' };
    }
    const at = (u, t) => o[2] - el.z0 - gap / Math.abs(n[2]) - ((F.O[0] + F.eu[0] * u + F.en[0] * t - o[0]) * n[0] + (F.O[1] + F.eu[1] * u + F.en[1] * t - o[1]) * n[1]) / n[2];
    const h = Math.min(at(0, 0), at(0, F.t)); lines.push({ h, k: (at(U, 0) - at(0, 0)) / U, on });
  }
  const low = (u) => Math.min(...lines.map((l) => l.h + l.k * u)), [p, q] = lines;
  let at = q ? (q.h - p.h) / (p.k - q.k) : NaN;   // where the two meet; no number when they never do
  if (!(at > 0 && at < U)) at = NaN;
  if (at > 0 && p.on && q.on) { const by = (l) => l.on[0] + l.on[1], [a, b] = by(p) <= by(q) ? [p, q] : [q, p]; if (by(b) - by(a) > 2 && a.k < b.k) return { why: 'trim-valley' }; }
  let a = down(low(0)), b = down(low(U));
  if (Math.min(a, b) < TOP_MIN - MISS) return { why: 'trim-low', vars: { h: Math.max(0, Math.floor(Math.min(a, b))), min: TOP_MIN } };
  if (!at && Math.abs(a - b) <= LEVEL) a = b = Math.min(a, b);   // level: as high as the lower end, not into the beam
  const r = topsPatch(el, at ? [a, b, r3(at), down(low(r3(at)))] : [a, b]); if (r.why) return r;
  const reach = lines.filter((l) => l.on).map((l) => {
    const own = [0, at || U / 2, U].map((u) => l.h + l.k * u <= low(u) + 1e-6), from = own[0] ? 0 : at || U, to = own[2] ? U : at || 0;   // the part of the wall that follows it
    return { from: Math.max(0, l.on[0]), to: Math.min(U, l.on[1]), whole: to <= from || (l.on[0] <= from + 1 && l.on[1] >= to - 1) };
  });
  return { ...r, reach };
}

// ---------------------------------------------------------------- dividing a wall

/** An opening of a piece, set right where rounding would have the model refuse it. */
function snug(o, L, c) {
  const at = Math.max(c, r3(o.at));
  if (at + o.w <= L - c) return { ...o, at };
  const back = Math.max(c, r3(L - c - o.w - 0.001));
  return { ...o, at: back, w: back + o.w <= L - c ? o.w : r3(L - c - back - 0.001) };
}

/** The set-out rule of the upright bars in the two pieces, of lengths L, of a wall U long. A number of bars set out evenly: each piece has as many as keep them no farther
 *  apart than they were. A number at a spacing: they stand from the start of the wall, so the first piece has those that fit in it and the second the rest; with
 *  fewer than 2 a piece has the usual rule at that spacing (filled). A rule the wall refused gave it its typed spacing, and gives the pieces the same: one for
 *  too few bars stays, with its warning; one that did not fit goes, for in a piece it could fit and mean something else. */
function shareRule(spec, U, L, c, db) {
  const { rule, ...usual } = spec, k = rule?.k;
  if (k !== 'fixed' && k !== 'nAt') return { v: [spec, spec], filled: false };
  const was = setOut(rule, { length: U - 2 * c - db, s: spec.s, db, min: 2 });
  if (!was.ok) return { v: was.code === 'few' ? [spec, spec] : [usual, usual], filled: false };
  const fits = (l) => (l - 2 * c - db) / was.spacing;
  let n;
  if (k === 'fixed') n = L.map((l) => Math.min(500, Math.max(2, Math.ceil(fits(l) - 1e-9) + 1)));
  else { const most = L.map((l) => Math.max(0, Math.floor(fits(l) + 1e-9) + 1)), first = Math.min(rule.n, most[0]); n = [first, Math.min(rule.n - first, most[1])]; }
  return { v: n.map((v) => (v < 2 ? usual : { ...spec, rule: { ...rule, n: v } })), filled: n.some((v) => v < 2) };
}

/** The lap plan of the piece from u0 to u1 of the wall, measured from its own start. */
function planPart(plan, u0, u1) {
  const at = plan.at.filter((c) => c > u0 && c < u1).map((c) => r3(c - u0));
  const free = plan.free.map((z) => ({ ...z, from: r3(Math.max(u0, z.from) - u0), to: r3(Math.min(u1, z.to) - u0) })).filter((z) => z.to - z.from >= TOL);
  return { ...plan, at, free, mode: plan.mode === 'at' && plan.at.length && !at.length ? 'equal' : plan.mode };   // none of the places is in this piece
}

export function splitWall(el, s, { stock = 12000, splice = null, db = null } = {}) {
  if (el?.kind !== 'wall') return { why: 'kind' };
  if (el.bars === 'imported') return { why: 'imported' };   // its bars are loose ones and would not follow
  const F = panelFrame(el), c = el.cover, short = { why: 'short', vars: { min: MIN_WALL } };
  const peak = el.tops?.[2];   // of a sloped top with a higher point: where that is
  if (Math.abs(s - peak) <= AT_PEAK) s = peak;   // right at it, or the short part of its slope would be steeper than the rest
  if (!(s >= MIN_WALL - NEAR && F.U - s >= MIN_WALL - NEAR)) return short;
  if (s !== peak && Math.abs(s - peak) < PEAK_OFF - NEAR) return { why: 'peak', vars: { min: PEAK_OFF } };
  let cut, L, rises = null;
  for (const by of [0, s < F.U / 2 ? 0.002 : -0.002]) {   // on the limit, a slanting wall's piece can come out a hair under it
    cut = F.arc ? F.arc.at(s + by).map(r6) : [0, 1].map((i) => r6(el.a[i] + F.eu[i] * (s + by))); if (F.arc) { const two = [arcEnds(el, el.a, cut), arcEnds(el, cut, el.b)]; if (two.some((r) => !r.patch?.rise)) return { why: 'curve' }; rises = two.map((r) => r.patch.rise); }   // the radius stays, and a part is never straight instead
    L = rises ? [{ a: el.a, b: cut, rise: rises[0] }, { a: cut, b: el.b, rise: rises[1] }].map((e) => geoOf(e).L) : [flat(el.a, cut), flat(cut, el.b)];
    if (L[0] >= MIN_WALL && L[1] >= MIN_WALL) break;
  }
  if (!(L[0] >= MIN_WALL && L[1] >= MIN_WALL)) return short;
  const hit = (el.open || []).find((o) => s > o.at - c + NEAR && s < o.at + o.w + c - NEAR);
  if (hit) return { why: 'opening', vars: { at: Math.round(hit.at) } };

  const { id, phase, ...rest } = el, first = structuredClone(rest), second = structuredClone(rest), lost = { mesh: false, laps: false, filled: false };
  first.b = [...cut]; second.a = [...cut]; second.name = '';
  if (rises) [first.rise, second.rise] = rises;
  if (el.tops) [first.tops, second.tops] = minusLine(el.tops, s, F.U);   // one that comes out level is saved level (cleanElement)
  first.open = first.open.filter((o) => o.at < s).map((o) => snug(o, L[0], c));
  second.open = second.open.filter((o) => o.at >= s).map((o) => snug({ ...o, at: o.at - s }, L[1], c));

  // mesh: its sheets stay where they are. They are laid from the start, or, turned round, from the end; the numbers of the sheets change
  for (const key of Object.keys(el.mesh || {})) {
    const m = el.mesh[key], flip = (m.startCorner & 1) === 1, along = m.type.length - m.lapEnd;
    if (m.removed?.length || Object.keys(m.moved || {}).length) lost.mesh = true;
    const [x, y] = m.shift || [0, 0], shift = (v) => [r3(Math.abs(v) > 1e5 ? v % along : v), y];
    Object.assign(first.mesh[key], { removed: [], moved: {}, shift: shift(flip ? x + F.U - s : x) });
    Object.assign(second.mesh[key], { removed: [], moved: {}, shift: shift(flip ? x : x - s) });
  }

  // laps: one plan is read by the level bars, along the wall, and by the upright ones, up it. Where the upright ones have laps it stays as it is
  if (el.lapPlan) {
    const plan = cleanLapPlan(el.lapPlan), over = el.top === 'splice' ? splice ?? (el.lap > 0 ? el.lap : Infinity) : 0;
    if (F.V - 2 * c + over <= stock + 1e-6) { first.lapPlan = planPart(plan, 0, s); second.lapPlan = planPart(plan, s, F.U); }
    else if (plan.at.length || plan.free.length) lost.laps = true;
  }
  const dv = db ?? BARS.get(el.v.bar)?.db ?? 60, k = F.arc ? uprightK(el, F.arc, BARS.get(el.u.bar)?.db ?? 60, dv) : null, run = (l) => (k ? (l * k.lo - 2 * c - dv) / k.lo * k.hi + 2 * c + dv : l);   // on a curve the spacing is that of the outer layer
  const q = shareRule(el.v, run(F.U), L.map(run), c, dv);
  [first.v, second.v] = q.v.map((v) => structuredClone(v));
  lost.filled = q.filled && !(el.mesh?.near && (el.mesh.far || el.faces === 1));   // with mesh at every face there are no such bars
  if (el.tops) {   // the level bars of a slope are set out from the foot, those of a level wall between its two edges
    lost.levels = (!!el.u.rule && el.u.rule.k !== 'max') || [first, second].some((e, i) => !cleanTops(e.tops, L[i]).tops);
    if (F.V - 2 * c > stock + 1e-6) lost.laps = true;   // each upright bar has a length of its own, and they stand at other places now
  }
  return { ok: true, first, second, lost };
}

/** The line's points on both sides of the cut (1 mm and more), and where it goes through it inside the wall. */
export function crossesCut(el, s, pts) {
  const F = panelFrame(el), at = (p) => offPanel(F, p); if (F.arc) pts = alongBar(pts);   // a straight bar is none on the unrolled wall
  const us = F.arc ? pts.map((p) => at(p)[0]) : [];
  return pts.some((p, i) => {
    if (!i) return false;
    const a = at(pts[i - 1]), b = at(p);
    if (!(Math.min(a[0], b[0]) < s - (F.arc ? 0 : 1) && Math.max(a[0], b[0]) > s + (F.arc ? 0 : 1)) || (F.arc && !(Math.min(...us) < s - 1 && Math.max(...us) > s + 1))) return false;
    const f = (s - a[0]) / (b[0] - a[0]), v = a[1] + (b[1] - a[1]) * f, n = a[2] + (b[2] - a[2]) * f;
    return v > -1 && v < topAt(el, s) + 1 && n > -1 && n < F.t + 1;
  });
}

// ---------------------------------------------------------------- bars placed by hand
const BESIDE = 1, EVERY = 50, STEPS = 120;   // mm: this near a face or an edge is still in the concrete, how far apart a bar is looked at; the most places in one leg of it

/** Of a wall or slab: is a point in its concrete (openings do not count), and is it over the top of the wall between its ends, or past the outline of the slab. */
function bounds(el) {
  const F = panelFrame(el), wall = el.kind === 'wall', ring = F.ring || [[0, 0], [F.U, 0], [F.U, F.V], [0, F.V]];
  const place = (p) => offPanel(F, p);
  const over = (u, v) => v > topAt(el, Math.max(0, Math.min(F.U, u))) + BESIDE, along = (u) => u > -BESIDE && u < F.U + BESIDE;
  const within = wall ? (u, v) => along(u) && v > -BESIDE && !over(u, v) : (u, v) => along(u) && v > -BESIDE && v < F.V + BESIDE && [v, v - BESIDE, v + BESIDE].some((q) => ringSpans(ring, 'u', q).some(([a, b]) => u > a - BESIDE && u < b + BESIDE));
  return { holds: (p) => { const [u, v, n] = place(p); return n > -BESIDE && n < F.t + BESIDE && within(u, v); }, past: (p) => { const [u, v] = place(p); return wall ? along(u) && over(u, v) : !within(u, v); } };
}
/** Places along a bar: its corners, and between them. */
const alongBar = (pts) => pts.flatMap((p, i) => { if (!i) return [p]; const a = pts[i - 1], d = sub(p, a), n = Math.max(1, Math.min(STEPS, Math.ceil(Math.hypot(...d) / EVERY))); return Array.from({ length: n }, (_, k) => add(a, mul(d, (k + 1) / n))); });
/** Each bar placed by hand: fn(its places, the id of the element it was placed on or null). */
function eachHand(placed, settings, fn) {
  if (!placed?.length) return;
  const host = new Map(placed.map((x) => [x.id, x.host || null]));
  for (const g of placedGroups(placed, BARS, settings)) for (const pts of g.polys) fn(alongBar(pts), host.get(g.recId));
}
export function handLeft(was, now, placed, settings = null) {
  const A = bounds(was), B = bounds(now); let n = 0, out = 0;
  eachHand(placed, settings, (ps, host) => {
    const gone = ps.some((p) => A.holds(p) && !B.holds(p));
    if (gone) out++;
    if (gone || host === now.id || (!host && ps.some((p) => A.holds(p) || B.holds(p)))) n++;
  });
  return { n, out };
}
export function handPast(el, placed, settings = null) {
  const A = bounds(el); let n = 0;
  eachHand(placed, settings, (ps, host) => { if (ps.some(A.past) && (host === el.id || (!host && ps.some(A.holds)))) n++; });
  return n;
}
export function handWatch() {
  const seen = new Map();   // id → its shape, how many came out when last asked, and how many of them no change brought about
  return (el, past) => {
    const own = shaped(el), shape = JSON.stringify(el.kind === 'slab' ? [el.L, el.B, el.outline || null] : [el.z1 - el.z0, el.tops || null]), q = seen.get(el.id) || { shape, last: past, base: own ? 0 : past };
    if (q.shape === shape && !own) q.base += Math.max(0, past - q.last);   // bars that were placed since
    q.base = Math.min(q.base, past); q.shape = shape; q.last = past; seen.set(el.id, q);
    return past > (own ? 0 : q.base);
  };
}
