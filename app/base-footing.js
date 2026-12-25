/* SPDX-License-Identifier: Apache-2.0 */
/**
 * base-footing.js — a base plate tied to the footing it stands on (its connection's extra.footing). No DOM. mm.
 *
 *   tieFootings(state, { byId, bolts, footings }) → [{ ref, text }]   what does not fit between them; each footing's row gets the `pockets` its
 *       shear lugs need: { conn, at: [x, y], way: [x, y], long, wide, top, bottom } (a box, `long` along `way`)
 *   footingsUnder(state, c) → the footings under the column's foot, those nearest in height first
 *   settled(state, c, voff) → { x, y, top } the tied footing needs to stand under the column with its top at the grout's underside, or null
 *   standsAt(state, c, footing, voff) → { x, y }   where the footing's middle is from the column's foot, in the foot's axes: kept with the tie
 *       (extra.footingAt), so that one moved without the other is said
 *   pocketForms(footings) → Map   the pockets as a footing's mark is told by them (marks.js markFootings pits)
 *   freeTies(state, ids) → [{ conn, footing }]   base plates with no footing yet and exactly one that can be theirs
 *
 * What a plate stands on is the pedestal under its column (foot-rec.js seatAt), else the footing itself: its top, its sides and its cover are looked at.
 *
 * A footing is never made or moved here: what is off is said, and a button of the panel or a command does it.
 * Checked: the footing's top against the grout, the plate and the pocket inside it, how deep the rods go against its height and cover, how near
 * its sides they are, and rods, pocket and plate against its bars. How the concrete holds the rods is not checked.
 */
import { add, mul, sub, dot } from './geom.js';
import { footOf, plateSize } from './conn-base.js';
import { allParams } from './conn-kinds.js';
import { num } from './connections.js';
import { barPolyline, BARS } from './rebar.js';
import { seatAt, spotOf } from './foot-rec.js';
import { rodProblems, bandProblem } from './foot-check.js';
import { t } from './i18n.js';

const axesOf = (f) => { const r = (f.rotation || 0) * Math.PI / 180; return [[Math.cos(r), Math.sin(r)], [-Math.sin(r), Math.cos(r)]]; };
/** A point in a footing's own axes, from its middle. */
const inFooting = (f, x, y) => { const [a, b] = axesOf(f), d = [x - f.x, y - f.y]; return [d[0] * a[0] + d[1] * a[1], d[0] * b[0] + d[1] * b[1]]; };
/** How far inside a footing's sides a point is (less than 0: outside). */
const within = (f, x, y) => { const [a, b] = inFooting(f, x, y); return Math.min(f.L / 2 - Math.abs(a), f.B / 2 - Math.abs(b)); };

/** Least distance between two segments in space. */
export function segGap(p1, q1, p2, q2) {
  const d1 = sub(q1, p1), d2 = sub(q2, p2), r = sub(p1, p2), a = dot(d1, d1), e = dot(d2, d2), f = dot(d2, r), cl = (v) => Math.max(0, Math.min(1, v));
  let s = 0, u = 0;
  if (a < 1e-9 && e < 1e-9) return Math.sqrt(dot(r, r));
  if (a < 1e-9) u = cl(f / e);
  else {
    const c = dot(d1, r);
    if (e < 1e-9) s = cl(-c / a);
    else { const b = dot(d1, d2), k = a * e - b * b; s = k > 1e-9 ? cl((b * f - c * e) / k) : 0; u = (b * s + f) / e; if (u < 0) { u = 0; s = cl(-c / a); } else if (u > 1) { u = 1; s = cl((b - c) / a); } }
  }
  const g = sub(add(p1, mul(d1, s)), add(p2, mul(d2, u)));
  return Math.sqrt(dot(g, g));
}
/** Whether a segment comes nearer than `r` to a box (its middle, half sizes along x, y, z of its own axes): the box grown by r. */
function hitsBox(B, p, q, r) {
  const L = (w) => { const d = sub(w, B.mid); return [d[0] * B.way[0] + d[1] * B.way[1], -d[0] * B.way[1] + d[1] * B.way[0], d[2]]; }, a = L(p), b = L(q);
  let lo = 0, hi = 1;
  for (let k = 0; k < 3; k++) {
    const h = B.half[k] + r - 1e-6, d = b[k] - a[k];
    if (Math.abs(d) < 1e-9) { if (Math.abs(a[k]) >= h) return false; continue; }
    const u = [(-h - a[k]) / d, (h - a[k]) / d]; lo = Math.max(lo, Math.min(...u)); hi = Math.min(hi, Math.max(...u));
  }
  return lo < hi;
}

/** The level of what the column's plate stands on. */
export const topUnder = (state, c, f, voff = 0) => { const F = footOf(state, c, voff); return F ? seatAt(f, F.p[0], F.p[1]).top : f.top; };
export function footingsUnder(state, c, voff = 0) {
  const F = footOf(state, c, voff);
  const up = (f) => Math.abs(seatAt(f, F.p[0], F.p[1]).top - F.p[2]);
  return F ? state.footings.filter((f) => within(f, F.p[0], F.p[1]) >= 0).sort((a, b) => up(a) - up(b)) : [];
}
export function settled(state, c, voff = 0) {
  const F = footOf(state, c, voff), f = state.footings.find((x) => x.id === c.extra?.footing); if (!F || !f) return null;
  // with pedestals, the one under the column or, when none is, the nearest comes under it; the footing goes with it
  const s = seatAt(f, F.p[0], F.p[1]), far = (p) => { const q = spotOf(f, p.x, p.y); return Math.hypot(q[0] - F.p[0], q[1] - F.p[1]); }, ped = s.ped || (f.peds || []).reduce((a, p) => (!a || far(p) < far(a) ? p : a), null), q = ped ? spotOf({ ...f, x: 0, y: 0 }, ped.x, ped.y) : [0, 0];
  const to = { x: Math.round((F.p[0] - q[0]) * 1000) / 1000, y: Math.round((F.p[1] - q[1]) * 1000) / 1000, top: Math.round((F.p[2] - (c.params.grout || 0) - (ped ? ped.h : 0)) * 1000) / 1000 };
  return Math.abs(to.x - f.x) < 0.01 && Math.abs(to.y - f.y) < 0.01 && Math.abs(to.top - f.top) < 0.01 ? null : to;
}
export function standsAt(state, c, footing, voff = 0) {
  const F = footOf(state, c, voff), f = state.footings.find((x) => x.id === footing); if (!F || !f) return undefined;
  const d = [f.x - F.p[0], f.y - F.p[1]], r = (v) => Math.round(v * 1000) / 1000 + 0;
  return { x: r(d[0] * F.v[0] + d[1] * F.v[1]), y: r(d[0] * F.u[0] + d[1] * F.u[1]) };
}
export function freeTies(state, ids = null) {
  const out = [];
  for (const c of state.connections) {
    if (c.type !== 'baseplate' || c.extra?.footing || (ids && !ids.has(c.id) && !ids.has(c.column))) continue;
    const under = footingsUnder(state, c); if (under.length === 1) out.push({ conn: c, footing: under[0].id });
  }
  return out;
}

export function tieFootings(state, { byId, bolts, footings }) {
  const out = [];
  for (const c of state.connections) {
    if (c.type !== 'baseplate') continue;
    const p = allParams(c), plate = byId.get(c.id + '.plate'), C = byId.get(c.column);
    const say = (key, v) => out.push({ ref: c.id, text: t(key, v) }), pocket = p.lugPocket > 0 && p.lugD > 0;
    if (!plate || !C) continue;
    const row = footings.find((x) => x.f.id === c.extra?.footing);
    if (!row) { if (pocket) say('base.foot.pocket-none'); continue; }
    const f = row.f, F = footOf(state, c, C.voff), S = plateSize(p), bottom = f.top - f.H, G = seatAt(f, F.p[0], F.p[1]), cover = G.cover;
    const at = (x, y) => add(F.p, add(mul(F.v, x), mul(F.u, y)));
    const gap = F.p[2] - (p.grout || 0) - G.top;
    if (within(f, F.p[0], F.p[1]) < 0) { say('base.foot.beside'); continue; }
    const was = c.extra.footingAt, is = was && standsAt(state, c, f.id, C.voff), off = was ? Math.hypot(is.x - was.x, is.y - was.y) : 0;
    if (off > 0.5) say('base.foot.apart', { d: num(off) });
    if (Math.abs(gap) > 0.5) say(gap > 0 ? (G.ped ? 'base.foot.ped-low' : 'base.foot.low') : G.ped ? 'base.foot.ped-high' : 'base.foot.high', { d: num(Math.abs(gap)), g: num(p.grout || 0) });
    const rim = S.round ? Array.from({ length: 24 }, (_, i) => [Math.cos(i * Math.PI / 12) * S.length / 2, Math.sin(i * Math.PI / 12) * S.length / 2]) : [[1, 1], [1, -1], [-1, -1], [-1, 1]].map(([a, b]) => [a * S.length / 2, b * S.width / 2]);
    if (rim.some(([x, y]) => { const q = at(x, y); return within(G, q[0], q[1]) < -0.01; })) say(G.ped ? 'base.foot.ped-plate-out' : 'base.foot.plate-out');
    if (f.peds && !G.ped) say('base.foot.ped-none');
    const aside = bandProblem(f, F.p[0], F.p[1]); if (aside) out.push({ ref: c.id, text: aside });

    // the bars as lines, with what they are called
    const lines = row.bars.flatMap((g) => { const r = BARS.get(g.bar).db / 2; return g.sets.flatMap((s) => { const pts = barPolyline(g, s, 3); return pts.slice(1).map((q, i) => ({ a: pts[i], b: q, r, role: g.role, bar: s })); }); });
    const count = (test) => { const by = new Map(); for (const l of lines) if (test(l)) (by.get(l.role) || by.set(l.role, new Set()).get(l.role)).add(l.bar); return [...by].map(([role, set]) => ({ role, n: set.size })); };

    const rods = bolts.filter((b) => b.conn === c.id && b.kind === 'ANCHORBOLT'), sides = [], hits = new Map();
    let deep = Infinity;
    for (const b of rods) {
      const tip = add(b.head, mul(b.axis, b.length)); deep = Math.min(deep, tip[2] - bottom);
      const e = within(G, b.head[0], b.head[1]) - b.d / 2; if (e < cover) sides.push(e);
      const from = [b.head[0], b.head[1], Math.min(b.head[2], G.top)];
      for (const l of lines) if (segGap(from, tip, l.a, l.b) < b.d / 2 + l.r - 0.01) (hits.get(l.role) || hits.set(l.role, new Set()).get(l.role)).add(b);
    }
    if (deep < f.mat.cover - 0.01) say(deep < 0 ? 'base.foot.rod-through' : 'base.foot.rod-deep', { d: num(Math.abs(deep)), cover: num(f.mat.cover) });
    if (sides.length) say(G.ped ? 'base.foot.ped-rod-side' : 'base.foot.rod-side', { n: sides.length, e: num(Math.max(0, Math.min(...sides))), cover: num(cover) });
    for (const text of rodProblems(G, f, rods.map((b) => ({ x: b.head[0], y: b.head[1], d: b.d })))) out.push({ ref: c.id, text });
    for (const [role, set] of hits) say('base.foot.rod-bar', { n: set.size, role });

    // starter bars standing up into the plate
    const box = (mid, long, wide, high) => ({ mid, way: [F.v[0], F.v[1]], half: [long / 2, wide / 2, high / 2] });
    for (const h of count((l) => hitsBox(box(add(F.p, [0, 0, p.tp / 2]), S.length, S.width, p.tp), l.a, l.b, l.r))) say('base.foot.bar-plate', h);

    const lugDeep = p.lugD - (p.grout || 0) + gap;
    if (p.lugD > 0 && p.lugD - (p.grout || 0) > 0) {   // a lug inside the grout is said by the plate itself
      if (!pocket) { if (lugDeep > 0) say('base.foot.pocket-need'); }
      else {
        const long = p.lugW + 2 * p.lugPocket, wide = p.lugT + 2 * p.lugPocket, h = lugDeep + p.lugPocket, way = p.lugTurn === 1 ? F.u : F.v;
        if (h > 0) {
          const P = { conn: c.id, at: [F.p[0], F.p[1]], way: [way[0], way[1]], long, wide, top: G.top, bottom: G.top - h };
          (row.pockets = row.pockets || []).push(P);
          const B = { mid: [P.at[0], P.at[1], G.top - h / 2], way: P.way, half: [long / 2, wide / 2, h / 2] };
          if (G.depth - h < f.mat.cover) say('base.foot.pocket-deep', { d: num(h), h: num(G.depth) });
          if (pocketCorners(P).some((q) => within(G, q[0], q[1]) < cover)) say(G.ped ? 'base.foot.ped-pocket-side' : 'base.foot.pocket-side', { cover: num(cover) });
          for (const g of count((l) => hitsBox(B, l.a, l.b, l.r))) say('base.foot.pocket-bar', g);
          const near = rods.filter((b) => hitsBox(B, [b.head[0], b.head[1], G.top], add(b.head, mul(b.axis, b.length)), b.d / 2)).length;
          if (near) say('base.foot.pocket-rod', { n: near });
        }
      }
    }
  }
  return out;
}
/** The pockets of each footing in its own axes, as text: Map(id → text), only those that have any. The same for a footing turned half round. */
export function pocketForms(footings) {
  const out = new Map(), r = (v) => Math.round(v * 10) / 10 + 0;
  for (const { f, pockets } of footings) {
    if (!pockets?.length) continue;
    const [ax, ay] = axesOf(f), one = (sg) => JSON.stringify(pockets.map((P) => {
      const [x, y] = inFooting(f, P.at[0], P.at[1]), a = Math.atan2(P.way[0] * ay[0] + P.way[1] * ay[1], P.way[0] * ax[0] + P.way[1] * ax[1]) * 180 / Math.PI;
      return [r(sg * x), r(sg * y), r((a + 360) % 180) % 180, r(P.long), r(P.wide), r(P.top - P.bottom)];
    }).sort((p, q) => { const k = p.findIndex((v, i) => v !== q[i]); return k < 0 ? 0 : p[k] - q[k]; }));
    out.set(f.id, [one(1), one(-1)].sort()[0]);
  }
  return out;
}
/** A pocket's four corners seen from above, counter-clockwise: [[x, y]]. */
export function pocketCorners(P) {
  const n = [-P.way[1], P.way[0]];
  return [[1, 1], [-1, 1], [-1, -1], [1, -1]].map(([a, b]) => [P.at[0] + P.way[0] * a * P.long / 2 + n[0] * b * P.wide / 2, P.at[1] + P.way[1] * a * P.long / 2 + n[1] * b * P.wide / 2]);
}
