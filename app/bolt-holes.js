/* SPDX-License-Identifier: Apache-2.0 */
/**
 * bolt-holes.js — which pieces a bolt put in one by one (state.bolts) goes through: it is moved, copied and taken out with them. No DOM. Millimeters.
 *   boltsWith(state, ids) → the bolts that go through holes of these members and of no other member; one that goes through no hole at all is left alone
 */
import { frame, voffFor, add, mul, sub, dot, len } from './geom.js';
import { getProfile, holeSpot } from './profiles.js';
import { lineOfMember } from './curve-shape.js';   // a rolled member

const CELL = 200, cellOf = (p) => p.map((v) => Math.floor(v / CELL));
/** The middles of a member's holes and the way each is drilled. */
function centers(m, profiles) {
  const p = m.holes?.length ? getProfile(m.profile, profiles) : null; if (!p) return [];
  const f = frame(m.start, m.end, m.rotation), off = p.kind === 'PL' ? 0 : voffFor(m.position, p.depth);
  if (m.curve) { const W = lineOfMember(m), up = m.curve.kind ? null : mul(W.F.v, off); if (up) return m.holes.map((h) => { const s = holeSpot(p, h), q = W.at(arcTo(m.curve, W, h.x)); return { m: m.id, at: add(add(q.p, up), add(mul(q.u, s.u), mul(q.v, s.v))), way: s.axis === 'u' ? q.u : q.v }; });   // an arc between two points: its holes are measured along the chord
    return m.holes.map((h) => { const s = holeSpot(p, h), q = W.at(h.x); return { m: m.id, at: add(q.p, add(mul(q.u, s.u), mul(q.v, s.v + off))), way: s.axis === 'u' ? q.u : q.v }; }); }
  return m.holes.map((h) => { const s = holeSpot(p, h); return { m: m.id, at: add(f.o, add(mul(f.x, h.x), add(mul(f.u, s.u), mul(f.v, s.v + off)))), way: s.axis === 'u' ? f.u : f.v }; });
}
/** How far along its arc a place x of its chord is. */
function arcTo(c, W, x) { const R = W.L.segs[0].R, half = W.dev / R / 2; return R * (Math.asin(Math.max(-1, Math.min(1, (x - W.F.len / 2) / R))) + half); }
/** Is the hole on the bolt's line, between its head and its end? */
function on(b, h) {
  if (Math.abs(dot(b.axis, h.way)) < 0.97) return false;
  const d = sub(h.at, b.head), s = dot(d, b.axis);
  return s > -10 && s < b.length + 10 && len(sub(d, mul(b.axis, s))) < 2.5;
}
function index(state, members) {
  const cells = new Map();
  for (const m of members) for (const h of centers(m, state.profiles)) { const k = cellOf(h.at).join(); if (!cells.has(k)) cells.set(k, []); cells.get(k).push(h); }
  return (b) => {
    const a = cellOf([0, 1, 2].map((i) => Math.min(b.head[i], b.head[i] + b.axis[i] * b.length) - 12)), z = cellOf([0, 1, 2].map((i) => Math.max(b.head[i], b.head[i] + b.axis[i] * b.length) + 12));
    for (let i = a[0]; i <= z[0]; i++) for (let j = a[1]; j <= z[1]; j++) for (let k = a[2]; k <= z[2]; k++) if (cells.get([i, j, k].join())?.some((h) => on(b, h))) return true;
    return false;
  };
}
/** Of these bolts, those that go through a member that is not one of `ids`. */
export function boltsHeld(state, ids, bolts) { return bolts.length ? bolts.filter(index(state, state.members.filter((m) => !ids.has(m.id)))) : []; }
export function boltsWith(state, ids) {
  if (!state.bolts?.length || !ids.size) return [];
  const through = index(state, state.members.filter((m) => ids.has(m.id))), mine = state.bolts.filter(through); if (!mine.length) return [];
  const held = index(state, state.members.filter((m) => !ids.has(m.id)));
  return mine.filter((b) => !held(b));
}
