/* SPDX-License-Identifier: Apache-2.0 */
/**
 * part-cuts.js — cuts through a part's walls: a slot from a tube's end (for a knife plate) and a slot in a tube's wall (for a plate
 * that goes through it). No DOM. Millimeters, degrees.
 *
 * In part.cuts, and in a member's cuts:
 *   { kind: 'endslot', end: 'start'|'end', plane: 'u'|'v', turn?, offset, width, length, round? }
 *       The plate in it lies along the part and along the section's u (plane 'u': the walls at +u and −u are cut) or v. `offset` is its
 *       middle, along the other axis; `width` across the plate, `length` from the part's farthest point at that end; `round` 1 = the
 *       inner end is a half circle (inside `length`), 0 = square.
 *   { kind: 'wallslot', walls: 'u'|'u+'|'u-'|'v'|'v+'|'v-', turn?, x, y, length, width }
 *       One wall, or the two across from each other. x its middle from the part's start (as a hole's), y along the other axis.
 *   turn (a round tube only): the two axes turned that far about the part's own line, from +u toward +v, more than 0 and less than 180.
 *
 * defineCut(kind, row) adds a kind: this is where an access hole goes later. A row says
 *   on        the section kinds it may be cut in
 *   clean(c)  the cut with its values checked, or null (from a file, or typed)
 *   prisms(c, part) → [{ x0, x1, r, q, r0, r1, at(x) → [q0, q1], stops? }]   what is taken away: from x0 to x1 along the part, the points
 *             of the section with r0 ≤ p·r ≤ r1 and q0 ≤ p·q ≤ q1; `stops`: places between, where at(x) is not straight
 *   shape(c, part) → { r, q, sides, x0, x1, y, width, round, open }   how it is drawn and dimensioned: seen along r, on the walls `sides` (1: +r, −1: −r)
 *   turned(c, { L, rev, fu, fv, swap? })   the same cut on the part turned over (swap: u and v traded, an equal angle's mirror image)
 *   form(c, near)   what tells it from another in a part mark
 *   local(c, part)  the part's own cut from what a connection gives, for a kind that localCut's plates do not fit; note(c, part) its words on a
 *             drawing; refusal the text that says why there is no NC file; shape's `pts`: an outline of its own, [x, y] with y rising, `full`
 *             the place along the part to which it has its whole height
 * An outline of any shape (block-cut.js) says in shape() what it takes as a true solid (`solid`), and is drawn from the steel itself (carve-view.js).
 * All consumers ask here and none names a kind.
 *
 *   isPartCut(c), isEndCut(c), slotsOf(part) → those of the part
 *   cleanPartCut(c) → c or null         onSection(c, profile) → may that section have it?
 *   localCut(c, part) → a cut as a connection gives it (in the model's coordinates) → the part's own, or null
 *   shellOf(part) → { sides, caps, edges }  the part's surface in its own [x, u, v]; what 3D, hidden-line views and USD are made from
 *   sectionAt(part, x) → [[outline, …holes]]   the steel the section has there
 *   removedVolume(part) mm³
 *   edgesOnFace(part, face) → [[a, b]] in the face's (x, y)      inSlot(part, x, u, v)
 *   slotEdges(part) → [[[x, u, v] …]] the edges a slot leaves on a tube's outside      slotDepth(part, x, u, v) how deep in a slot a point is, 0 outside
 */
import { dot, sub, endX } from './geom.js';
import { copeDepthAt } from './cope.js';

const D2R = Math.PI / 180, ARC = 6, EPS = 1e-6;
const r3 = (v) => Math.round(v * 1000) / 1000 + 0;
const KINDS = new Map();
export function defineCut(kind, row) { KINDS.set(kind, row); }
export const isPartCut = (c) => !!c && KINDS.has(c.kind);
/** A cut that shapes a part's end (plumb, skew, saddle): not a cope, and not one of this file's. */
export const isEndCut = (c) => !!c && c.kind !== 'cope' && !isPartCut(c);
export const cutKinds = () => [...KINDS.keys()];
const NONE = [];
/** The cuts of this file's kinds in a part (or a member): none for nearly every part, so the callers stay as they were. */
export const slotsOf = (part) => (part.cuts && part.cuts.length && part.cuts.some(isPartCut) ? part.cuts.filter(isPartCut) : NONE);
export const cleanPartCut = (c) => (isPartCut(c) ? KINDS.get(c.kind).clean(c) : null);
export const onSection = (c, profile) => isPartCut(c) && KINDS.get(c.kind).on.includes(profile.kind) && (!c.turn || profile.kind === 'CHS') && (KINDS.get(c.kind).fits?.(c, profile) ?? true);
export const shapeOfCut = (c, part) => KINDS.get(c.kind).shape(c, part);
export const turnPartCut = (c, how) => { const { id, conn } = c, t = KINDS.get(c.kind).turned(c, how); return { ...(id ? { id } : {}), ...cleanPartCut(t), ...(conn ? { conn } : {}) }; };
/** A kind's own words for the drawings and for what the NC file cannot have, or null: the slots' (end-cut.js, nc1.js). before: how far ahead of the part's start the drawing counts from. */
export const cutNote = (c, part, before = 0) => KINDS.get(c.kind).note?.(c, part, before) ?? null;
export const cutRefusal = (c) => KINDS.get(c.kind).refusal || null;
export const cutForm = (c, near) => KINDS.get(c.kind).form(c, near);

/** The section directions of a cut: r the way the plate reaches across the tube, q across the plate. */
export function axes(plane, turn = 0) {
  const c = Math.cos(turn * D2R), s = Math.sin(turn * D2R);
  return plane === 'u' ? { r: [c, s], q: [-s, c] } : { r: [-s, c], q: [c, s] };
}
/** The plane, turn and signs for a reach r and an across q given as directions: the same line, written one way only. */
export function named(r, q) {
  let a = Math.atan2(r[1], r[0]) / D2R;
  if (a < -0.0005) a += 180;
  if (a > 179.9995) a -= 180;
  a = r3(a);
  const own = Math.abs(a) < 0.001 ? { plane: 'u' } : Math.abs(a - 90) < 0.001 ? { plane: 'v' } : { plane: 'u', turn: a }, x = axes(own.plane, own.turn);
  return { ...own, rs: r[0] * x.r[0] + r[1] * x.r[1] > 0 ? 1 : -1, qs: q[0] * x.q[0] + q[1] * x.q[1] > 0 ? 1 : -1 };
}
const flip = (p, fu, fv) => [fu ? -p[0] : p[0], fv ? -p[1] : p[1]];
const inRange = (v, lo, hi) => Number.isFinite(v) && v >= lo && v <= hi;
const cleanTurn = (c) => { const n = r3(Number(c.turn) || 0); return n > 0 && n < 180 ? { turn: n } : {}; };
const width = (p) => Math.hypot(p.width, p.depth);

defineCut('endslot', {
  on: ['RHS', 'CHS'],
  clean(c) {
    const offset = Number(c.offset || 0), w = Number(c.width), length = Number(c.length);
    if (!['start', 'end'].includes(c.end) || !['u', 'v'].includes(c.plane) || !inRange(offset, -5000, 5000) || !inRange(w, 0.5, 5000) || !inRange(length, 0.5, 1e5)) return null;
    return { kind: 'endslot', end: c.end, plane: c.plane, ...cleanTurn(c), offset: r3(offset), width: r3(w), length: r3(length), ...(Number(c.round) === 1 ? { round: 1 } : {}) };
  },
  prisms(c, part) {
    const L = part.length, R = width(part.profile), h = c.width / 2, rad = c.round ? Math.min(h, c.length) : 0, len = Math.min(c.length, L), from = c.end === 'start' ? (x) => x : (x) => L - x;
    // a half circle as ARC straight pieces a quarter: every view and weight is made from the same ones
    const arc = rad ? Array.from({ length: ARC + 1 }, (_, i) => { const a = i * Math.PI / 2 / ARC; return [c.length - rad + rad * Math.sin(a), i === ARC ? 0 : h * Math.cos(a)]; }) : [];
    const half = (x) => { const d = from(x), i = arc.findIndex((q) => q[0] >= d); return !rad || i === 0 ? h : i < 0 ? 0 : arc[i - 1][1] + (arc[i][1] - arc[i - 1][1]) * (d - arc[i - 1][0]) / (arc[i][0] - arc[i - 1][0]); };
    const stops = arc.slice(0, -1).map((q) => from(q[0])).filter((x) => x > 0 && x < L);
    return [{ x0: Math.min(from(0), from(len)), x1: Math.max(from(0), from(len)), ...axes(c.plane, c.turn), r0: -R, r1: R, at: (x) => [c.offset - half(x), c.offset + half(x)], stops }];
  },
  shape(c, part) {
    const L = part.length, s = c.end === 'start';
    return { ...axes(c.plane, c.turn), sides: [1, -1], x0: s ? 0 : L - c.length, x1: s ? c.length : L, y: c.offset, width: c.width, round: c.round ? c.width / 2 : 0, open: c.end };
  },
  turned(c, { rev, fu, fv }) {
    const a = axes(c.plane, c.turn), n = named(flip(a.r, fu, fv), flip(a.q, fu, fv)), { turn: _t, ...rest } = c;
    return { ...rest, end: rev ? (c.end === 'start' ? 'end' : 'start') : c.end, plane: n.plane, ...(n.turn ? { turn: n.turn } : {}), offset: n.qs * c.offset + 0 };
  },
  form: (c, near) => [c.end, c.plane, near(c.turn || 0, 0.1), near(c.offset), near(c.width), near(c.length), c.round ? 1 : 0],
});

defineCut('wallslot', {
  on: ['RHS', 'CHS'],
  clean(c) {
    const x = Number(c.x), y = Number(c.y || 0), w = Number(c.width), length = Number(c.length);
    if (!/^[uv][+-]?$/.test(String(c.walls)) || !inRange(x, -1e6, 1e6) || !inRange(y, -5000, 5000) || !inRange(w, 0.5, 5000) || !inRange(length, 0.5, 1e5)) return null;
    return { kind: 'wallslot', walls: c.walls, ...cleanTurn(c), x: r3(x), y: r3(y), length: r3(length), width: r3(w) };
  },
  prisms(c, part) {
    const R = width(part.profile), s = c.walls[1], x0 = Math.max(0, c.x - c.length / 2), x1 = Math.min(part.length, c.x + c.length / 2);
    return x1 > x0 ? [{ x0, x1, ...axes(c.walls[0], c.turn), r0: s === '+' ? 0 : -R, r1: s === '-' ? 0 : R, at: () => [c.y - c.width / 2, c.y + c.width / 2], stops: [] }] : [];
  },
  shape: (c) => ({ ...axes(c.walls[0], c.turn), sides: c.walls[1] === '+' ? [1] : c.walls[1] === '-' ? [-1] : [1, -1], x0: c.x - c.length / 2, x1: c.x + c.length / 2, y: c.y, width: c.width, round: 0, open: null }),
  turned(c, { L, rev, fu, fv }) {
    const a = axes(c.walls[0], c.turn), n = named(flip(a.r, fu, fv), flip(a.q, fu, fv)), s = c.walls[1], { turn: _t, ...rest } = c;
    return { ...rest, walls: n.plane + (s ? (n.rs > 0 ? s : s === '+' ? '-' : '+') : ''), ...(n.turn ? { turn: n.turn } : {}), x: rev ? r3(L - c.x) : c.x, y: n.qs * c.y + 0 };
  },
  form: (c, near) => [c.walls, near(c.turn || 0, 0.1), near(c.x), near(c.y), near(c.length), near(c.width)],
});

/**
 * A connection's cut in the model's coordinates → the part's own. n is the plate's normal, `width` and `round` as they are kept.
 *   endslot:  tip, a point of the plate's middle plane at the slot's inner end
 *   wallslot: at, the slot's middle; length; side: a direction out of the wall that is cut (left out: both)
 * null when the plate is not square to a wall of a rectangular tube, or not along the part.
 */
export function localCut(c, part) {
  const own = KINDS.get(c.kind)?.local;
  if (own) { const k = onSection({ kind: c.kind }, part.profile) && own(c, part); return k ? cleanPartCut(k) : null; }   // a kind that says for itself where it is
  const f = part.frame, n = [dot(c.n, f.u), dot(c.n, f.v)], l = Math.hypot(...n);
  if (Math.abs(dot(c.n, f.x)) > 0.002 || l < 0.9 || !onSection({ kind: c.kind }, part.profile)) return null;
  const q = [n[0] / l, n[1] / l], r = [q[1], -q[0]], a = named(r, q);
  let { plane, turn } = a;
  if (part.profile.kind !== 'CHS' && turn) { if (Math.abs(Math.sin(2 * turn * D2R)) > 0.004) return null; plane = Math.abs(Math.sin(turn * D2R)) > 0.7 ? 'v' : 'u'; turn = 0; }
  const x = axes(plane, turn), g = sub(c.tip || c.at, f.o), p = [dot(g, f.u), dot(g, f.v) - (part.voff || 0)], along = dot(g, f.x), y = p[0] * x.q[0] + p[1] * x.q[1], t = turn ? { turn } : {};
  if (c.kind !== 'wallslot') return cleanPartCut({ kind: c.kind, end: c.end, plane, ...t, offset: y, width: c.width, length: c.end === 'start' ? along : part.length - along, round: c.round });
  const s = c.side ? (dot(c.side, f.u) * x.r[0] + dot(c.side, f.v) * x.r[1] > 0 ? '+' : '-') : '';
  return cleanPartCut({ kind: c.kind, walls: plane + s, ...t, x: along, y, length: c.length, width: c.width });
}

// ---- the section with boxes taken out of it ----
// A region is a list of loops with the steel on the left of each: outlines counterclockwise, holes clockwise.

const area2 = (l) => l.reduce((s, p, i) => { const q = l[(i + 1) % l.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0);
const insideAll = (p, loops) => { let on = false; for (const l of loops) for (let i = 0, j = l.length - 1; i < l.length; j = i++) if ((l[i][1] > p[1]) !== (l[j][1] > p[1]) && p[0] < (l[j][0] - l[i][0]) * (p[1] - l[i][1]) / (l[j][1] - l[i][1]) + l[i][0]) on = !on; return on; };
/** A section's loops, turned so the steel is on their left. */
function regionOf(profile) { return profile.loops.map((l, k) => ((area2(l) > 0) === (k === 0) ? l : [...l].reverse())); }

/**
 * The region less a box (keep false), or what of it is in the box (keep true). A point the box makes on an edge keeps `on`: the edge's
 * two ends and which side of the box, so it can be found again for a box a little wider or narrower (slid).
 */
function cutBox(loops, B, keep) {
  const { r, q } = B, turn = r[0] * q[1] - r[1] * q[0] > 0, A = (p) => [p[0] * r[0] + p[1] * r[1], p[0] * q[0] + p[1] * q[1]], back = (a, b) => [a * r[0] + b * q[0], a * r[1] + b * q[1]];
  const lim = [[B.r0, B.r1], [B.q0, B.q1]], sg = [[-1, 1], [-1, 1]];
  // a corner of the section on the box's side: the side moved off it, less than can be seen
  for (const k of [0, 1]) for (const e of [0, 1]) for (let n = 0; n < 20 && loops.some((l) => l.some((p) => Math.abs(A(p)[k] - lim[k][e]) < 2e-7)); n++) lim[k][e] += sg[k][e] * 5e-7;
  const pieces = [], hits = [[], [], [], []];   // sides: 0 q0, 1 r1, 2 q1, 3 r0
  const isIn = (a) => a[0] > lim[0][0] && a[0] < lim[0][1] && a[1] > lim[1][0] && a[1] < lim[1][1];
  for (const l of loops) l.forEach((p, i) => {
    const p2 = l[(i + 1) % l.length], a = A(p), b = A(p2);
    let t0 = 0, t1 = 1, s0 = -1, s1 = -1;
    for (const k of [0, 1]) {
      const d = b[k] - a[k];
      if (Math.abs(d) < 1e-12) { if (a[k] < lim[k][0] || a[k] > lim[k][1]) { t0 = 1; t1 = 0; } continue; }
      const lo = (lim[k][0] - a[k]) / d, hi = (lim[k][1] - a[k]) / d, [en, ex] = d > 0 ? [lo, hi] : [hi, lo], side = (e) => (k ? (e ? 2 : 0) : e ? 1 : 3);
      if (en > t0) { t0 = en; s0 = side(d > 0 ? 0 : 1); }
      if (ex < t1) { t1 = ex; s1 = side(d > 0 ? 1 : 0); }
    }
    if (t0 >= t1) { if (!keep) pieces.push([p, p2]); return; }
    const hit = (t, s) => { const h = back(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t); if (s % 2 === 0) h.on = { a: p, b: p2, q: s === 0 ? 0 : 1 }; hits[s].push(h); return h; };
    const h0 = s0 >= 0 ? hit(t0, s0) : p, h1 = s1 >= 0 ? hit(t1, s1) : p2;
    if (keep) pieces.push([h0, h1]);
    else { if (s0 >= 0) pieces.push([p, h0]); if (s1 >= 0) pieces.push([h1, p2]); }
  });
  // the box's own sides, where they run in the steel
  const c = [[0, 0], [1, 0], [1, 1], [0, 1]].map(([i, k]) => Object.assign(back(lim[0][i], lim[1][k]), { corner: { q: k, r: lim[0][i] } }));
  for (let s = 0; s < 4; s++) {
    const p = c[s], e = c[(s + 1) % 4], d = [e[0] - p[0], e[1] - p[1]], pts = [p, ...hits[s].sort((a, b) => (a[0] - b[0]) * d[0] + (a[1] - b[1]) * d[1]), e];
    for (let i = 1; i < pts.length; i++) {
      const m = [(pts[i - 1][0] + pts[i][0]) / 2, (pts[i - 1][1] + pts[i][1]) / 2];
      if (Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]) > 1e-9 && insideAll(m, loops)) pieces.push(turn === keep ? [pts[i - 1], pts[i], true] : [pts[i], pts[i - 1], true]);
    }
  }
  // joined end to end again: a point is the same object where one piece ends and the next begins
  const from = new Map(pieces.map((s) => [s[0], s])), out = [];
  while (from.size) {
    const loop = [];
    let at = from.values().next().value;
    while (at && from.has(at[0])) { from.delete(at[0]); loop.push(at[2] || at[0].on ? Object.assign([...at[0]], { on: at[0].on, corner: at[0].corner, cut: !!at[2] }) : at[0]); at = from.get(at[1]); }
    if (loop.length > 2) out.push(loop);
  }
  return out;
}
/** [[outline, …the holes in it]] */
function grouped(loops) {
  const outer = loops.filter((l) => area2(l) > 0).map((l) => [l]);
  for (const h of loops) if (area2(h) <= 0) (outer.find((g) => insideAll(h[0], [g[0]])) || outer[0])?.push(h);
  return outer;
}

const box = (P, x) => { const [q0, q1] = P.at(x); return { r: P.r, q: P.q, r0: P.r0, r1: P.r1, q0, q1 }; };
const prismsOf = (part) => slotsOf(part).flatMap((c) => KINDS.get(c.kind).prisms(c, part)).filter((P) => P.x1 - P.x0 > 0.01);
/** A cope as the same kind of thing: all of the section past a height that can change along it (its inside radius is not cut, as in the other views). */
const copePrisms = (part) => (part.cuts || []).filter((c) => c.kind === 'cope' && c.length > 0).map((c) => {
  const L = part.length, h = part.profile.depth / 2, R = width(part.profile), up = c.side === 'top', deep = (x) => h - copeDepthAt(c, c.end === 'start' ? x : L - x);
  return { x0: c.end === 'start' ? 0 : Math.max(0, L - c.length), x1: c.end === 'start' ? Math.min(L, c.length) : L, r: [1, 0], q: [0, 1], r0: -R, r1: R, at: (x) => (up ? [deep(x), R] : [-R, -deep(x)]), slides: true };
});
/** Everything taken out of the section along the part: its slots and, where there are any, its copes. */
const allPrisms = (part) => { const s = prismsOf(part); return s.length ? [...s, ...copePrisms(part)] : s; };
/** The section at x, as a region: `skip` leaves one of the prisms out. */
function regionAt(part, prisms, x, skip = null) {
  let g = regionOf(part.profile);
  for (const P of prisms) if (P !== skip && x > P.x0 && x < P.x1) { const b = box(P, x); if (b.q1 - b.q0 > EPS) g = cutBox(g, b, false); }
  return g;
}
export function sectionAt(part, x) { return grouped(regionAt(part, allPrisms(part), Math.max(1e-6, Math.min(part.length - 1e-6, x)))); }

const moves = (P) => P.slides || !!P.stops?.length;   // its sides are not at one place along it
/** Where the bottom of a cut that goes in a depth only meets the section's edges. */
function depthMeets(profile, P) {
  const out = [], R = width(profile);
  for (const k of [P.r0, P.r1]) if (Math.abs(k) < R - 1e-6) for (const l of profile.loops) l.forEach((a, i) => { const b = l[(i + 1) % l.length], ra = a[0] * P.r[0] + a[1] * P.r[1] - k, rb = b[0] * P.r[0] + b[1] * P.r[1] - k; if ((ra > 0) !== (rb > 0)) { const t = ra / (ra - rb); out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); } });
  return out;
}
/** The part between two places where its section changes: the region at the middle, and each of its points where it is at another x. */
function slabs(part, prisms) {
  const xs = new Set([0, part.length]);
  for (const P of prisms) {
    for (const x of [P.x0, P.x1, ...(P.stops || [])]) if (x > 0 && x < part.length) xs.add(x);
    if (moves(P)) {   // where a narrowing slot passes a corner of the section, the edge it cuts is another one
      const seen = [P.x0, ...(P.stops || []), P.x1].sort((a, b) => a - b);
      for (let i = 1; i < seen.length; i++) {
        const A = P.at(seen[i - 1]), B = P.at(seen[i]);
        const met = P.slides ? depthMeets(part.profile, P) : NONE;
        for (const l of met.length ? [...part.profile.loops, met] : part.profile.loops) for (const p of l) { const y = p[0] * P.q[0] + p[1] * P.q[1]; for (const k of [0, 1]) { const t = (y - A[k]) / (B[k] - A[k]); if (t > 1e-3 && t < 0.999) xs.add(seen[i - 1] + (seen[i] - seen[i - 1]) * t); } }
      }
    }
  }
  for (const P of prisms) if (P.slides && part.cuts.length > 1 && prisms.some((o) => o !== P && o.x0 < P.x1 - 0.01 && o.x1 > P.x0 + 0.01)) for (let k = 1; k < 8; k++) xs.add(P.x0 + (P.x1 - P.x0) * k / 8);   // two that meet while one goes at an angle: followed in short steps
  const at = [...xs].sort((a, b) => a - b).filter((x, i, l) => i === 0 || i === l.length - 1 || (x - l[i - 1] > 0.005 && part.length - x > 0.005));
  return at.slice(1).map((x1, i) => {
    const x0 = at[i], mid = (x0 + x1) / 2, on = prisms.filter((P) => mid > P.x0 && mid < P.x1), loops = regionAt(part, prisms, mid);
    // straight between two stops: a point the slot's side makes on an edge slides along that edge
    const slid = (x) => (on.some(moves) ? loops.map((l) => l.map((p) => {
      if (p.corner) {   // a corner of the box in the steel goes with the box's side
        const P = on.find((o) => moves(o) && Math.abs(o.at(mid)[p.corner.q] - (p[0] * o.q[0] + p[1] * o.q[1])) < 1e-3 && Math.abs(p.corner.r - (p[0] * o.r[0] + p[1] * o.r[1])) < 1e-3 && Math.min(Math.abs(o.r0 - p.corner.r), Math.abs(o.r1 - p.corner.r)) < 1e-3); if (!P) return p;
        const y = P.at(Math.max(P.x0, Math.min(P.x1, x)))[p.corner.q]; return Object.assign([P.r[0] * p.corner.r + P.q[0] * y, P.r[1] * p.corner.r + P.q[1] * y], { cut: p.cut });
      }
      if (!p.on) return p;
      const P = on.find((o) => { const y = p[0] * o.q[0] + p[1] * o.q[1], b = o.at(mid); return Math.abs(b[p.on.q] - y) < 1e-3 && moves(o) && Math.abs((p.on.b[0] - p.on.a[0]) * o.q[0] + (p.on.b[1] - p.on.a[1]) * o.q[1]) > 1e-9; });   // the edge it slides on goes that way
      if (!P) return p;
      const y = P.at(Math.max(P.x0, Math.min(P.x1, x)))[p.on.q], a = p.on.a, b = p.on.b, ya = a[0] * P.q[0] + a[1] * P.q[1], yb = b[0] * P.q[0] + b[1] * P.q[1], t = Math.max(0, Math.min(1, (y - ya) / (yb - ya)));
      return Object.assign([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], { cut: p.cut });
    })) : loops);
    return { x0, x1, loops, a: slid(x0), b: slid(x1) };
  });
}
const SHELL = new WeakMap();
/**
 * The part's surface, in its own [x, u, v].
 *   sides  [{ lo, hi, n }]: a face along the part: the points of its near end and of its far end, in the same order (more than two where the
 *          next piece has a corner on that edge); looking at it from outside, lo then hi back is counterclockwise. n: [nu, nv]
 *   caps   [{ loops, dir }]: a flat face across it (outline first), dir −1 looks to the start (its loops then go around the other way)
 *   edges  [{ a, b, side: [i, j], sharp }]: the lines of it, with the two faces (numbers in sides; −1 − k: cap k) that meet there
 */
export function shellOf(part) {
  const had = SHELL.get(part);
  if (had) return had;
  const prisms = allPrisms(part), S = slabs(part, prisms), L = part.length, sides = [], caps = [], edges = [];
  const X = (x, p) => { let v = x; if (part.endCuts?.start) { const e = endX(part, 'start', p[0], p[1]); v = x === 0 ? e : Math.max(v, e); } if (part.endCuts?.end) { const e = endX(part, 'end', p[0], p[1]); v = x === L ? e : Math.min(v, e); } return [v, p[0], p[1]]; };
  const same = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]) < 1e-4;
  // an edge with the points another ring has on it
  const chain = (a, b, others) => {
    const d = [b[0] - a[0], b[1] - a[1]], l2 = d[0] * d[0] + d[1] * d[1], mid = [];
    if (l2 < 1e-8) return [a, b];
    for (const l of others) for (const p of l) { const t = ((p[0] - a[0]) * d[0] + (p[1] - a[1]) * d[1]) / l2; if (t > 0 && t < 1 && !same(p, a) && !same(p, b) && Math.abs((p[0] - a[0]) * d[1] - (p[1] - a[1]) * d[0]) < 1e-3 * Math.sqrt(l2)) mid.push([t, p]); }
    return [a, ...mid.sort((p, q) => p[0] - q[0]).filter((m, i, all) => !i || !same(m[1], all[i - 1][1])).map((m) => m[1]), b];
  };
  const cap = (loops, x, dir) => { const g = grouped(loops); for (const one of g) if (Math.abs(one.reduce((s, l) => s + area2(l), 0)) > 1e-3) caps.push({ loops: one.map((l) => l.map((p) => X(x, p))), dir }); };
  cap(S[0].a, 0, -1);
  cap(S.at(-1).b, L, 1);
  S.forEach((s, i) => {
    const before = S[i - 1]?.b || [], after = S[i + 1]?.a || [];
    s.loops.forEach((l, k) => {
      const n = l.length, base = sides.length, normal = (j) => { const a = s.loops[k][j], b = s.loops[k][(j + 1) % n], h = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[1] - a[1]) / h, -(b[0] - a[0]) / h]; };
      for (let j = 0; j < n; j++) {
        const a0 = s.a[k][j], b0 = s.a[k][(j + 1) % n], a1 = s.b[k][j], b1 = s.b[k][(j + 1) % n];
        sides.push({ lo: chain(a0, b0, before).map((p) => X(s.x0, p)), hi: chain(a1, b1, after).map((p) => X(s.x1, p)), n: normal(j), cut: !!l[j].cut });
        const p = normal((j + n - 1) % n), q = normal(j);
        edges.push({ a: X(s.x0, a0), b: X(s.x1, a1), side: [base + (j + n - 1) % n, base + j], sharp: Math.abs(p[0] * q[0] + p[1] * q[1]) < 0.9, along: true });
      }
    });
  });
  for (const P of prisms) for (const [x, e] of [[P.x0, 1], [P.x1, -1]]) {   // across the slot, where it stops in the part: the end of the steel beyond
    if (x < 0.005 || x > L - 0.005) continue;
    const b = box(P, x);
    if (b.q1 - b.q0 > 1e-3) cap(cutBox(regionAt(part, prisms, x - e * 0.001, P), b, true), x, e);
  }
  // every cap's border is an edge
  caps.forEach((c, i) => { for (const l of c.loops) l.forEach((p, j) => edges.push({ a: p, b: l[(j + 1) % l.length], side: [-1 - i, -1 - i], sharp: true })); });
  const out = { sides, caps, edges };
  SHELL.set(part, out);
  return out;
}

/**
 * mm³ the slots take away, but for what a cope has taken already. At a slanted end only the steel that is there counts: each piece of the
 * wall inside a slot from where the end face is. A half circle is taken as the straight pieces it is drawn with.
 */
export function removedVolume(part) {
  if (!slotsOf(part).length) return 0;
  const copes = copePrisms(part), area = (loops) => loops.reduce((t, l) => t + area2(l), 0) / 2, there = (x) => (copes.length ? regionAt(part, copes, x) : regionOf(part.profile));
  let sum = 0;
  for (const s of slabs(part, allPrisms(part))) {
    const mid = (s.x0 + s.x1) / 2, had = there(mid), gone = area(had) - area(s.loops);
    if (!(gone > 1e-6)) continue;
    if (!part.endCuts || !crossesEnd(part, s)) { sum += (area(there(s.x0 + 1e-6)) - area(s.a) + 4 * gone + area(there(s.x1 - 1e-6)) - area(s.b)) / 6 * (s.x1 - s.x0); continue; }
    // strips of the section: how much of each is steel here and gone
    const h = part.profile.depth, w = part.profile.width, N = 60;
    let n = 0, t = 0;
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
      const p = [(i + 0.5) / N * w - w / 2, (j + 0.5) / N * h - h / 2];
      if (!insideAll(p, had) || insideAll(p, s.loops)) continue;
      n++; t += Math.max(0, Math.min(s.x1, endX(part, 'end', ...p)) - Math.max(s.x0, endX(part, 'start', ...p)));
    }
    if (n) sum += gone * t / n;
  }
  return sum;
}
function crossesEnd(part, s) { return part.profile.loops[0].some((p) => endX(part, 'start', ...p) > s.x0 || endX(part, 'end', ...p) < s.x1); }

/** Is a point of the steel (x, u, v) in one of the cuts? The mouth of one open at the part's end is in it. */
export function inSlot(part, x, u, v) { return prismsOf(part).some((P) => { if ((x <= P.x0 && P.x0 > 1e-6) || (x >= P.x1 && P.x1 < part.length - 1e-6)) return false; const [q0, q1] = P.at(x), r = u * P.r[0] + v * P.r[1], q = u * P.q[0] + v * P.q[1]; return r > P.r0 && r < P.r1 && q > q0 && q < q1; }); }

/** How far a point in a slot is from the steel beside it: 0 for one that is in none. */
export function slotDepth(part, x, u, v) {
  let deep = 0;
  for (const P of prismsOf(part)) {
    const open0 = P.x0 <= 1e-6, open1 = P.x1 >= part.length - 1e-6, [q0, q1] = P.at(Math.max(P.x0, Math.min(P.x1, x))), r = u * P.r[0] + v * P.r[1], q = u * P.q[0] + v * P.q[1];
    if (r > P.r0 && r < P.r1) deep = Math.max(deep, Math.min(q - q0, q1 - q, open0 ? Infinity : x - P.x0, open1 ? Infinity : P.x1 - x));
  }
  return deep;
}
/** The edges the slots leave on the outside of a tube, one by one, in the part's own [x, u, v]: each side of a slot and its inner end, in every wall it goes through. */
export function slotEdges(part) {
  const p = part.profile, out = [];
  if (p.kind !== 'RHS' && p.kind !== 'CHS') return out;
  for (const c of slotsOf(part)) {
    const s = shapeOfCut(c, part), l = outlineOfCut(s), n = l.length, R = p.depth / 2;
    if (s.solid && !(Math.abs(s.r[0]) > 0.999 || Math.abs(s.r[1]) > 0.999 || p.kind === 'CHS')) continue;   // a flat cut at two angles: its edges lie in no wall straight on
    for (const g of s.sides) {
      const at = ([x, y]) => {
        const k = g * (p.kind === 'CHS' ? Math.sqrt(Math.max(0, R * R - y * y)) : (Math.abs(s.r[0]) > 0.7 ? p.width : p.depth) / 2), u = s.r[0] * k + s.q[0] * y, v = s.r[1] * k + s.q[1] * y;
        return [Math.max(endX(part, 'start', u, v), Math.min(endX(part, 'end', u, v), x)), u, v];
      };
      const runs = s.solid ? rimOf(s, part, p.kind === 'CHS' ? R - 0.5 : Infinity) : s.open ? [[l[0], l[1]], l.slice(1, -1), [l[n - 2], l[n - 1]]] : l.map((a, i) => [a, l[(i + 1) % n]]);
      for (const run of runs) {   // across a round tube the end follows the wall
        const pts = p.kind === 'CHS' && run.length === 2 && Math.abs(run[0][1] - run[1][1]) > 2 ? [0, 0.25, 0.5, 0.75, 1].map((k) => [run[0][0] + (run[1][0] - run[0][0]) * k, run[0][1] + (run[1][1] - run[0][1]) * k]) : run;
        out.push(pts.map(at));
      }
    }
  }
  return out;
}

/** The edges of an outline of its own (block-cut.js) that lie on the steel: not the part's open end, nor past `most` across. */
const rimOf = (s, part, most = Infinity) => s.pts.map((a, i) => [a, s.pts[(i + 1) % s.pts.length]]).filter(([a, b]) => !(s.open && [a, b].every((q) => (s.open === 'start' ? q[0] < 0.01 : q[0] > part.length - 0.01))) && ![a, b].some((q) => Math.abs(q[1]) > most));
/** A cut's outline as it is seen along r: [[x, y]], y along q; open at the part's end. */
export function outlineOfCut(s, n = 8) {
  if (s.pts) return s.pts;
  const y0 = s.y - s.width / 2, y1 = s.y + s.width / 2, r = Math.min(s.round, s.x1 - s.x0);
  if (!s.open) return [[s.x0, y0], [s.x1, y0], [s.x1, y1], [s.x0, y1]];
  const sg = s.open === 'start' ? 1 : -1, out = s.open === 'start' ? s.x0 : s.x1, tip = s.open === 'start' ? s.x1 : s.x0;
  if (!r) return [[out, y0], [tip, y0], [tip, y1], [out, y1]];
  return [[out, y0], ...Array.from({ length: 2 * n + 1 }, (_, i) => { const a = -Math.PI / 2 + i * Math.PI / 2 / n; return [tip - sg * r + sg * r * Math.cos(a), s.y + s.width / 2 * Math.sin(a)]; }), [out, y1]];
}
/** The direction a hole's face looks, in (u, v), and which way its y runs. */
const FACE = { web: { n: [1, 0], y: [0, 1] }, top: { n: [0, 1], y: [1, 0] }, bottom: { n: [0, -1], y: [1, 0] } };
/** The cuts' edges on a face of holes, in its (x, y): [[a, b], wall] with wall 1 or −1 for a web's one wall, 0 for both. */
export function edgesOnFace(part, face) {
  const F = FACE[face], out = [];
  if (!F) return out;
  for (const c of slotsOf(part)) {
    const s = shapeOfCut(c, part), k = s.r[0] * F.n[0] + s.r[1] * F.n[1];
    if (Math.abs(k) < 0.7) {   // in another wall; an outline of its own that takes this one from its edge: a line across it
      const g = s.solid ? s.q[0] * F.n[0] + s.q[1] * F.n[1] : 0, w = face === 'web' ? part.profile.depth / 2 : part.profile.width / 2, sg = s.r[0] * F.y[0] + s.r[1] * F.y[1];
      if (Math.abs(g) > 0.999) for (const v of face === 'web' && part.profile.kind === 'RHS' ? [1, -1] : face === 'web' ? [0] : [1]) {
        const y = v * g * (face === 'web' ? part.profile.width : part.profile.depth) * 0.499, lim = [Math.max(-w, sg > 0 ? s.solid.r0 : -s.solid.r1), Math.min(w, sg > 0 ? s.solid.r1 : -s.solid.r0)];
        for (const [a, b] of rimOf(s, part)) if ((a[1] > y) !== (b[1] > y)) { const x = a[0] + (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]); out.push([[[x, lim[0]], [x, lim[1]]], face === 'web' && v ? v : 0]); }
      }
      continue;
    }
    if (face !== 'web' && !s.sides.includes(k > 0 ? 1 : -1)) continue;
    const g = s.q[0] * F.y[0] + s.q[1] * F.y[1], l = outlineOfCut(s, 3).map(([x, y]) => [x, y * Math.sign(g)]), wall = face === 'web' && s.sides.length === 1 ? s.sides[0] * Math.sign(k) : 0;
    if (s.solid) { for (const e of rimOf(s, part)) out.push([e.map(([x, y]) => [x, y * Math.sign(g)]), wall]); continue; }
    for (let i = 0; i + 1 < l.length + (s.open ? 0 : 1); i++) out.push([[l[i], l[(i + 1) % l.length]], wall]);
  }
  return out;
}
/** Two triangles' worth of corners for a side of the shell: [[p, q, r]] turned as the face looks. */
export function sideTriangles({ lo, hi }) {
  const out = [], n = lo.length, m = hi.length, a = lo[0], b = lo[n - 1], d = sub(b, a), l2 = dot(d, d) || 1, t = (p, o) => dot(sub(p, o), d) / l2;
  let i = 0, j = 0;
  while (i < n - 1 || j < m - 1) {
    if (j === m - 1 || (i < n - 1 && t(lo[i + 1], a) <= t(hi[j + 1], hi[0]))) { out.push([lo[i], lo[i + 1], hi[j]]); i++; }
    else { out.push([lo[i], hi[j + 1], hi[j]]); j++; }
  }
  return out;
}
/** How far a point of the steel is from the nearest slot (0 in one, Infinity when there is none). */
export function slotGap(part, x, u, v) {
  let best = Infinity;
  for (const P of prismsOf(part)) {
    const [q0, q1] = P.at(Math.max(P.x0, Math.min(P.x1, x))), r = u * P.r[0] + v * P.r[1], q = u * P.q[0] + v * P.q[1];
    best = Math.min(best, Math.hypot(Math.max(P.x0 - x, 0, x - P.x1), Math.max(P.r0 - r, 0, r - P.r1), Math.max(q0 - q, 0, q - q1)));
  }
  return best;
}
/** The planes a slot's faces lie in: { n: [x, u, v], at }, the points with n · p = at (a half circle's steps too). */
export function slotPlanes(part) {
  return prismsOf(part).flatMap((P) => {
    const xs = [P.x0, ...(P.stops || []), P.x1].sort((a, b) => a - b), out = xs.map((x) => ({ n: [1, 0, 0], at: x }));
    for (let i = 1; i < xs.length; i++) { const A = P.at(xs[i - 1]), B = P.at(xs[i]); for (const k of [0, 1]) { const m = (B[k] - A[k]) / (xs[i] - xs[i - 1] || 1); out.push({ n: [-m, P.q[0], P.q[1]], at: A[k] - m * xs[i - 1] }); } }
    return out;
  });
}

// ---- on drawings ----
/** The three views of a part: the direction to the eye, and up the sheet, in (u, v). A bottom view is given by u, as the top one. */
const VIEW = { front: { n: [-1, 0], up: [0, 1] }, top: { n: [0, 1], up: [1, 0] }, bottom: { n: [0, -1], up: [1, 0] } };
/** Does the view look straight at the slot? */
const straightAt = (s, V) => Math.abs(s.r[0] * V.n[0] + s.r[1] * V.n[1]) > 0.9999;
/** The heights of an outline's corners (block-cut.js) two by two, as the rows of places take them. */
function rowsOf(s, V) {
  const k = Math.sign(s.q[0] * V.up[0] + s.q[1] * V.up[1]), ys = [...new Set((s.corners.length ? s.corners : [[0, s.y - s.width / 2], [0, s.y + s.width / 2]]).map((q) => r3(q[1] * k)))].sort((a, b) => a - b), near = s.sides.includes(s.r[0] * V.n[0] + s.r[1] * V.n[1] > 0 ? 1 : -1);
  return ys.slice(1).map((y, i) => ({ row: { x0: s.x0, x1: s.x1, y0: ys[i], y1: y, open: s.open, near, both: s.sides.length === 2, shape: s } }));
}
/** The slots a view shows in their true shape: [{ x0, x1, y0, y1, open, near }], y up the sheet; near: the wall at the eye is cut. */
export function slotsSeen(part, view) {
  const V = VIEW[view];
  return slotsOf(part).map((c) => shapeOfCut(c, part)).filter((s) => straightAt(s, V)).flatMap((s) => (s.solid ? rowsOf(s, V) : [s])).map((s) => { if (s.row) return s.row; const y = s.y * Math.sign(s.q[0] * V.up[0] + s.q[1] * V.up[1]); return { x0: s.x0, x1: s.x1, y0: y - s.width / 2, y1: y + s.width / 2, open: s.open, near: s.sides.includes(s.r[0] * V.n[0] + s.r[1] * V.n[1] > 0 ? 1 : -1), both: s.sides.length === 2, shape: { ...s, y } }; });
}
/** A flange's outline with a cut in its tip (rbs-cut.js): its points come between the two ends of the edge it is in. */
function nicked(loop, { shape }) {
  const y = shape.tip * Math.sign(shape.q[0]) * Math.abs(shape.arc[0][1]), n = loop.length;
  const i = loop.findIndex((a, k) => { const b = loop[(k + 1) % n]; return Math.abs(a[1] - y) < 0.05 && Math.abs(b[1] - y) < 0.05 && Math.min(a[0], b[0]) < shape.x0 + 0.05 && Math.max(a[0], b[0]) > shape.x1 - 0.05; });
  if (i < 0) return loop;
  const arc = loop[i][0] < loop[(i + 1) % n][0] ? shape.arc : [...shape.arc].reverse();
  return [...loop.slice(0, i + 1), ...arc, ...loop.slice(i + 1)];
}
/** The outline of a part seen in a view ([[x, y]], straight sides), with the slots open at an end cut into it. */
export function notched(part, view, loop) {
  let l = loop;
  for (const q of slotsSeen(part, view)) {
    if (q.shape.solid) continue;   // drawn from the steel (carve-view.js)
    if (q.shape.tip) { if (q.near) l = nicked(l, q); continue; }
    if (!q.open || !q.both) continue;
    const start = q.open === 'start', far = part.length + 1e4, tip = start ? q.x1 : q.x0, r = q.shape.pts ? Math.abs(tip - q.shape.full) : Math.min(q.shape.round, q.x1 - q.x0), to = start ? tip - r : tip + r;
    if (area2(l) < 0) l = [...l].reverse();
    l = cutBox([l], { r: [1, 0], q: [0, 1], r0: start ? -far : to, r1: start ? to : far, q0: q.y0, q1: q.y1 }, false)[0] || l;
    if (!r) continue;
    const i = l.findIndex((p, k) => { const n = l[(k + 1) % l.length]; return Math.abs(p[0] - to) < 1e-3 && Math.abs(n[0] - to) < 1e-3 && Math.abs(Math.abs(p[1] - n[1]) - (q.y1 - q.y0)) < 1e-3; });
    if (i < 0) continue;
    const arc = q.shape.pts ? q.shape.pts.filter((p) => (start ? p[0] > to + 1e-3 : p[0] < to - 1e-3)) : outlineOfCut(q.shape).slice(2, -2);   // from its lower side to its upper one
    l = [...l.slice(0, i + 1), ...(l[i][1] < l[(i + 1) % l.length][1] ? arc : arc.reverse()), ...l.slice(i + 1)];
  }
  return l;
}
/** The lines of the slots in a view, but for those notched() has cut in its outline: [{ pts: [[x, y]], hidden }]. */
export function slotLines(part, view) {
  const V = VIEW[view], p = part.profile, out = [], half = view === 'front' ? p.depth / 2 : p.width / 2, H = view === 'front' ? p.width / 2 : p.depth / 2;
  for (const q of slotsSeen(part, view)) if (!q.shape.tip && !q.shape.solid && (!q.open || !q.both)) { const l = outlineOfCut(q.shape); out.push({ pts: q.open ? l : [...l, l[0]], hidden: !q.near }); }
  for (const c of slotsOf(part)) {
    const s = shapeOfCut(c, part);
    if (straightAt(s, V)) continue;
    const up = (u, v) => u * V.up[0] + v * V.up[1], near = (u, v) => u * V.n[0] + v * V.n[1];
    if (s.pts || s.solid) continue;   // in the web, seen on edge
    if (p.kind !== 'CHS') {   // in the walls seen on edge: across their thickness where the slot stops
      for (const g of s.sides) { const y = g * Math.sign(up(...s.r)); for (const x of s.open === 'start' ? [s.x1] : s.open === 'end' ? [s.x0] : [s.x0, s.x1]) out.push({ pts: [[x, y * half], [x, y * (half - p.t)]], hidden: true }); }
      continue;
    }
    for (const g of s.sides) {   // on the round: each point of the slot's outline where it is on the outside of the tube
      const R = p.depth / 2, pts = outlineOfCut(s).flatMap((a, i, all) => { const b = all[i + 1]; return b && Math.abs(a[1] - b[1]) > 2 ? [0, 0.25, 0.5, 0.75].map((k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]) : [a]; }).map(([x, y]) => { const k = g * Math.sqrt(Math.max(0, R * R - y * y)), u = s.r[0] * k + s.q[0] * y, v = s.r[1] * k + s.q[1] * y; return [x, up(u, v), near(u, v)]; });
      if (!s.open) pts.push(pts[0]);
      let run = null;
      pts.forEach((a, i) => { const b = pts[i + 1]; if (!b) return; const h = a[2] + b[2] < -0.02 * H; if (!run || run.hidden !== h) { run = { pts: [[a[0], a[1]]], hidden: h }; out.push(run); } run.pts.push([b[0], b[1]]); });
    }
  }
  return out;
}
/** The pieces of the section the slots go through, as loops of (u, v). */
export function slotsInSection(part) { return prismsOf(part).flatMap((P) => cutBox(regionOf(part.profile), box(P, P.stops?.length ? (P.at(P.x0)[1] - P.at(P.x0)[0] > P.at(P.x1)[1] - P.at(P.x1)[0] ? P.x0 : P.x1) : P.x0), true)); }
/** Where the slots stop along the part, for a view's row of places; all of them for the front view but those another view shows straight on. */
export function slotStations(part, view) {
  return slotsOf(part).map((c) => shapeOfCut(c, part)).filter((s) => straightAt(s, VIEW[view]) || (view === 'front' && !straightAt(s, VIEW.top))).flatMap((s) => (s.corners?.length ? s.corners.map((q) => q[0]).filter((x) => x > 0.01 && x < part.length - 0.01) : s.open === 'start' ? [s.x1] : s.open === 'end' ? [s.x0] : [s.x0, s.x1]));
}
