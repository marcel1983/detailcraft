/* SPDX-License-Identifier: Apache-2.0 */
/**
 * rc-place.js — the geometry of drawing concrete walls, slabs and openings by clicking, and of dividing a wall in two. Pure: no DOM, no words,
 * nothing of the model is changed. A refusal is { why, vars? }: a code the caller words (rc.draw.err.*; for a cut see CUT_WORD). Millimetres.
 *
 *   wallFrom(a, b, { t, z0, z1 })            → { ok, e } | { why: 'short' | 'vertical' | 'height' }   a and b the ends of the centre line; one right above the other is 'vertical'
 *   baseTop(levels, z, { base, to, height }) → { z0, z1 } | { why: 'no-level' | 'height' }    base '' = the level at or under z, else a level's name;
 *                                              to '' = the next level up, TO_HEIGHT = `height` above the base, else a level's name
 *   wallOutline(a, b, t, z)                  → [[p, q]] the four sides of the wall in plan, at height z
 *   slabFromCorners(a, b, rot, t)            → { ok, e } | { why: 'small' }                   opposite corners at the top, sides turned by rot degrees
 *   wallAt(elements, p, { level, reach, hidden }) → the wall under a point of the plan of a level, or null; hidden(key 'rc:<id>', element) → leave it out
 *   placeOn(el, p)                           → { u, v } from the corner of the wall or slab (panelFrame)
 *   openingAt(el, p, { kind, w, h, sill, inPlan }) → as fitOpening, or { why: 'what' | 'door-slab' }     the opening a click at p puts in
 *   fitOpening(el, o, skip = -1)             → { ok, open, pushed } | { why: 'large' (w, h: the most) | 'overlap' | 'most' (n) }   skip: the opening o stands for
 *   openingRect(el, o, { plan })             → its 4 corners, halfway through a wall or on top of a slab; plan: across a wall's thickness, on its top
 *   gripsOf(el, { plan })                    → [{ rc: true, id, i, part: 'mid' | 'c0'..'c3' | 'l' | 'r', p, n }]   n square to the plane it is dragged in
 *   dragOpening(el, i, part, p)              → as fitOpening, or { why: 'gone' }              a corner or a side moves and the one across from it stays
 *   cutAt(el, p, { lines, reach })           → { s, snapped: 'mid' | 'peak' | 'line' | null }          lines: [{ a, b }] in plan (grids.js straightLines)
 *   splitWall(el, s, { stock, splice, db })  → { ok, first, second, lost: { mesh, laps, filled } } | { why: 'short' (min) | 'opening' (at) | 'peak' (min) | 'kind' | 'imported' }
 *       splice = how far its upright bars go on over its top, db = their diameter; first and second are records without id and phase; filled: fewer than 2 of a
 *       number of upright bars at a spacing fell in a piece, and it has the usual rule at that spacing instead. A sloped top goes on as it was over both; it is
 *       not cut near its higher point ('peak'), only right at it, and there each piece has one slope
 *   crossesCut(el, s, pts)                   → does a bar's line go through the concrete where the wall is cut at s
 *
 * An opening is the model's own record: { at, sill, w, h } in a wall, { x, y, w, h } in a slab (rc/elements.js, which also has the limits kept here).
 */
import { panelFrame, DEFAULTS } from './rc/elements.js';
import { slabBox, topAt, minusLine, AT_PEAK, PEAK_OFF } from './rc/outline.js';
import { cleanLapPlan, TOL } from './rc/laps.js';
import { setOut } from './rc/setout.js';
import { BARS } from './rebar.js';

export const MIN_WALL = 300, STEP = 10, OPEN_MOST = 50, OPEN_MIN = 50, TO_HEIGHT = '#height';
/** What an opening starts with; which of them it was is not kept. */
export const KINDS = Object.freeze({ door: Object.freeze({ w: 900, h: 2100, sill: 0 }), window: Object.freeze({ w: 1200, h: 1200, sill: 900 }), hole: Object.freeze({ w: 600, h: 600, sill: 900 }) });
/** The word (rc.draw.err.<word>) of each refusal of splitWall. */
export const CUT_WORD = Object.freeze({ short: 'cut-short', opening: 'cut-open', peak: 'cut-peak', kind: 'what', imported: 'cut-imported' });

const NEAR = 0.01;   // a limit missed by less than this is met: what is left over from rounding
const r3 = (v) => Math.round(v * 1000) / 1000 + 0, r6 = (v) => Math.round(v * 1e6) / 1e6 + 0, step = (v) => Math.round(v / STEP) * STEP + 0;
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const flat = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
const isPanel = (el) => el?.kind === 'wall' || el?.kind === 'slab';
const onPanel = (F, u, v, n) => [0, 1, 2].map((i) => F.O[i] + F.eu[i] * u + F.ev[i] * v + F.en[i] * n);

// ---------------------------------------------------------------- walls and slabs from points

export function wallFrom(a, b, { t = DEFAULTS.wall.t, z0, z1 }) {
  if (flat(a, b) < 1 && Math.abs((b[2] ?? 0) - (a[2] ?? 0)) >= 1) return { why: 'vertical' };
  if (!(flat(a, b) >= MIN_WALL)) return { why: 'short', vars: { min: MIN_WALL } };
  if (!(z1 - z0 >= MIN_WALL)) return { why: 'height', vars: { min: MIN_WALL } };
  return { ok: true, e: { kind: 'wall', a: [a[0], a[1]], b: [b[0], b[1]], z0, z1, t } };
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

export function wallOutline(a, b, t, z) {
  const l = flat(a, b);
  if (l < 1e-6) return [];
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

// ---------------------------------------------------------------- places on them

export function placeOn(el, p) {
  const F = panelFrame(el), d = [p[0] - F.O[0], p[1] - F.O[1], (p[2] ?? 0) - F.O[2]];
  return { u: dot(d, F.eu), v: dot(d, F.ev) };
}

/** Walls one over the other share a face, so they are told apart by what the plan of a level cuts (1500 over it), not by a ray. Of two under the point,
 *  the one it is in comes first, then the upper one, then the one whose middle is nearer. */
export function wallAt(elements, p, { level = 0, reach = 0, hidden = null } = {}) {
  let best = null;
  for (const el of elements || []) {
    if (el.kind !== 'wall' || !(el.z0 < level + 1500 && el.z1 > level + 1) || hidden?.('rc:' + el.id, el)) continue;
    const F = panelFrame(el), d = [p[0] - F.O[0], p[1] - F.O[1], 0], u = dot(d, F.eu), n = dot(d, F.en);
    const out = Math.hypot(Math.max(0, -u, u - F.U), Math.max(0, -n, n - F.t));
    if (out > reach + 1e-6) continue;
    const q = [out, -el.z0, Math.abs(n - F.t / 2)], k = best ? [0, 1, 2].find((i) => Math.abs(q[i] - best.q[i]) > 1e-6) : 0;
    if (k !== undefined && (!best || q[k] < best.q[k])) best = { el, q };
  }
  return best && best.el;
}

export function cutAt(el, p, { lines = [], reach = 100 } = {}) {
  const F = panelFrame(el), { u } = placeOn(el, p), to = [{ s: F.U / 2, snapped: 'mid' }, ...(el.tops?.length === 4 ? [{ s: el.tops[2], snapped: 'peak' }] : [])];
  for (const l of lines) {
    const a = l.a || l[0], b = l.b || l[1], x = b[0] - a[0], y = b[1] - a[1], D = F.eu[0] * y - F.eu[1] * x;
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
  return { U: flat(el.a, el.b), V: el.z1 - el.z0, c: el.cover, foot: 0 };
}
const boxOf = (el, o) => { if (el.kind !== 'slab') return [o.at, o.sill, o.at + o.w, o.sill + o.h]; const { u0, v0 } = slabBox(el); return [-u0 + o.x - o.w / 2, -v0 + o.y - o.h / 2, -u0 + o.x + o.w / 2, -v0 + o.y + o.h / 2]; };
const openOf = (el, u, v, w, h) => { if (el.kind !== 'slab') return { at: r3(u), sill: r3(v), w, h }; const { u0, v0 } = slabBox(el); return { x: r3(u + w / 2 + u0), y: r3(v + h / 2 + v0), w, h }; };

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
    for (const [part, [u, v]] of Object.entries(at)) out.push({ rc: true, id: el.id, i, part, p: onPanel(F, u, v, wall ? F.t / 2 : F.t), n });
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
  const [at, w] = side(left, box[0], box[2], u, R.c, R.U - R.c), [sill, h] = part[0] === 'c' ? side(low, box[1], box[3], v, R.foot, R.V - R.c) : [box[1], o.h];
  const r = fitOpening(el, openOf(el, at, sill, w, h), i);
  return r.ok ? { ...r, pushed: r.pushed || pushed } : r;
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
  let cut, L;
  for (const by of [0, s < F.U / 2 ? 0.002 : -0.002]) {   // on the limit, a slanting wall's piece can come out a hair under it
    cut = [0, 1].map((i) => r6(el.a[i] + F.eu[i] * (s + by))); L = [flat(el.a, cut), flat(cut, el.b)];
    if (L[0] >= MIN_WALL && L[1] >= MIN_WALL) break;
  }
  if (!(L[0] >= MIN_WALL && L[1] >= MIN_WALL)) return short;
  const hit = (el.open || []).find((o) => s > o.at - c + NEAR && s < o.at + o.w + c - NEAR);
  if (hit) return { why: 'opening', vars: { at: Math.round(hit.at) } };

  const { id, phase, ...rest } = el, first = structuredClone(rest), second = structuredClone(rest), lost = { mesh: false, laps: false, filled: false };
  first.b = [...cut]; second.a = [...cut]; second.name = '';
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
  const q = shareRule(el.v, F.U, L, c, db ?? BARS.get(el.v.bar)?.db ?? 60);
  [first.v, second.v] = q.v.map((v) => structuredClone(v));
  lost.filled = q.filled && !(el.mesh?.near && (el.mesh.far || el.faces === 1));   // with mesh at every face there are no such bars
  return { ok: true, first, second, lost };
}

/** The line's points on both sides of the cut (1 mm and more), and where it goes through it inside the wall. */
export function crossesCut(el, s, pts) {
  const F = panelFrame(el), at = (p) => { const d = [0, 1, 2].map((i) => p[i] - F.O[i]); return [dot(d, F.eu), dot(d, F.ev), dot(d, F.en)]; };
  return pts.some((p, i) => {
    if (!i) return false;
    const a = at(pts[i - 1]), b = at(p);
    if (!(Math.min(a[0], b[0]) < s - 1 && Math.max(a[0], b[0]) > s + 1)) return false;
    const f = (s - a[0]) / (b[0] - a[0]), v = a[1] + (b[1] - a[1]) * f, n = a[2] + (b[2] - a[2]) * f;
    return v > -1 && v < topAt(el, s) + 1 && n > -1 && n < F.t + 1;
  });
}
