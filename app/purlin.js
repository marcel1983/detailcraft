/* SPDX-License-Identifier: Apache-2.0 */
/**
 * purlin.js — purlin cleats: a purlin that runs over a beam, held by a plate shop-welded to the beam's top and bolted to the
 * purlin's side. No DOM. Millimeters.
 *
 *   purlinCrossings(state, ids) → [{ purlin, support, gap }]   where a tube, a channel (rolled or cold formed) or a Z rests on a beam (ids: only those members)
 *   freeCrossings(state, ids), similarCrossings(state, conn) → those with no cleat yet
 *   buildPurlinCleat(conn, { parts }) → as the other generators of connections.js
 *
 * A connection is { type: 'purlin', purlin, support, params }: the place follows from the two members, so it moves with them.
 * The plate belongs to the beam; the purlin only has holes. It stands on the beam's top flange, square to it on a slope too, flat
 * against the purlin's side: the downhill side, where the purlin leans on it, unless told otherwise (a channel: its back; a Z: the side of its
 * web its bottom flange does not turn to, under its top flange).
 *
 * Either of them may be rolled to several runs or a helix: it is then seen as the straight member that touches it where the two cross (curve-build.js), as build.js shows it to the cleat.
 */
import { add, sub, mul, dot, norm, frame, toWorld, voffFor } from './geom.js';
import { getProfile, plateName } from './profiles.js';
import { tangentDrafts, isCurved } from './curve-build.js';
import { lineOfMember } from './curve-shape.js';
import { t } from './i18n.js';
import { defineKind } from './conn-kinds.js';
import { PURLIN_DEFAULTS } from './connections.js';
import { slotCheck } from './slot.js';
import { whereAt } from './sheet-lang.js';
import { enMin, edgeMin } from './bolt-code.js';

const num = (v) => String(Number(Number(v).toFixed(1)));
const ceil5 = (v) => Math.ceil(v / 5 - 1e-9) * 5;
const REST = 50, FIND = 10;   // held higher than REST over the beam it does not rest on it; offered a cleat only up to FIND (a stair's tread is no purlin)

/** Where P passes over S, both { profile, frame, voff }: { s, k (along each), up, gap, turn } or null. */
function crossing(P, S) {
  const up = S.frame.v[2] >= 0 ? S.frame.v : mul(S.frame.v, -1), den = dot(P.frame.x, S.frame.u);
  if (up[2] < 0.7 || Math.abs(den) < 0.5) return null;                       // a steep beam, or nearly the same way
  const s = dot(sub(S.frame.o, P.frame.o), S.frame.u) / den;
  if (s < -1 || s > P.frame.len + 1) return null;
  const Q = toWorld(P.frame, s, 0, 0, P.voff), rel = sub(Q, S.frame.o), k = dot(rel, S.frame.x);
  if (k < -1 || k > S.frame.len + 1) return null;
  const turn = Math.atan2(-dot(up, P.frame.u), dot(up, P.frame.v)) * 180 / Math.PI, off = turn > 90 ? turn - 180 : turn < -90 ? turn + 180 : turn;   // how far its section is from standing square on the beam
  // measured as if it stood square, so one still to be turned to the slope is found and told so
  const gap = dot(rel, up) - Math.sign(dot(S.frame.v, up)) * S.voff - S.profile.depth / 2 - (Math.abs(off) > 45 ? P.profile.width : P.profile.depth) / 2;
  if (gap < -1.5 || gap > REST) return null;
  return { s, k, Q, up, gap, turn: off };
}

const PURLIN = ['RHS', 'C', 'LC', 'Z'], UNDER = ['I', 'RHS', 'C'];

/** The two as the joint sees them where they cross. d: { id, m, profile, frame, voff } */
function seen(P, S) {
  if (!isCurved(P.m) && !isCurved(S.m)) return [P, S];
  const q = tangentDrafts(null, { type: 'purlin', purlin: P.id, support: S.id }, new Map([[P.id, P], [S.id, S]])); return [q.get(P.id), q.get(S.id)];
}
const reachOf = (m, profile) => { if (!isCurved(m)) return { x0: Math.min(m.start[0], m.end[0]) - 5, x1: Math.max(m.start[0], m.end[0]) + 5, y0: Math.min(m.start[1], m.end[1]) - 5, y1: Math.max(m.start[1], m.end[1]) + 5 }; const b = lineOfMember(m).bounds(profile.width, profile.depth); return { x0: b.min[0] - 5, x1: b.max[0] + 5, y0: b.min[1] - 5, y1: b.max[1] + 5 }; };

export function purlinCrossings(state, ids = null) {
  const want = ids && new Set(ids), on = [], under = [];
  for (const m of state.members) {
    if (m.type !== 'beam') continue;
    const profile = getProfile(m.profile, state.profiles);
    if (!profile) continue;
    const d = { id: m.id, m, profile, frame: frame(m.start, m.end, m.rotation), voff: voffFor(m.position, profile.depth), ...reachOf(m, profile) };
    if (PURLIN.includes(profile.kind)) on.push(d);
    if (UNDER.includes(profile.kind)) under.push(d);
  }
  const out = [];
  for (const P of on) for (const S of under) {
    if (P === S || P.x0 > S.x1 || P.x1 < S.x0 || P.y0 > S.y1 || P.y1 < S.y0 || (want && !want.has(P.id) && !want.has(S.id))) continue;
    const [p, q] = seen(P, S), c = p && q && crossing(p, q);
    if (c && c.gap <= FIND) out.push({ purlin: P.id, support: S.id, gap: c.gap });
  }
  return out;
}
const pair = (c) => c.purlin + '|' + c.support;
export function freeCrossings(state, ids = null) {
  const taken = new Set(state.connections.filter((c) => c.type === 'purlin').map(pair));
  return purlinCrossings(state, ids).filter((j) => !taken.has(pair(j)));
}
/** Those that would be offered if they stood square to the slope of the beam: [{ purlin, support, rot }] rot: the Rotation that turns them so. */
export function turnedCrossings(state, ids = null) {
  return state.members.filter((m) => m.type === 'beam' && !m.curve?.kind && PURLIN.includes(getProfile(m.profile, state.profiles)?.kind)).flatMap((m) => {
    const f = frame(m.start, m.end, m.rotation || 0), over = state.members.filter((s) => s !== m && s.type === 'beam' && (!ids || ids.includes(m.id) || ids.includes(s.id)) && UNDER.includes(getProfile(s.profile, state.profiles)?.kind));
    for (const s of over) {
      const S = { id: s.id, m: s, profile: getProfile(s.profile, state.profiles), frame: frame(s.start, s.end, s.rotation || 0), voff: 0 }, g = seen({ id: m.id, m, profile: getProfile(m.profile, state.profiles), frame: f, voff: 0 }, S)[1]?.frame; if (!g) continue;
      const up = g.v[2] >= 0 ? g.v : mul(g.v, -1), off = Math.atan2(-dot(up, f.u), dot(up, f.v)) * 180 / Math.PI, turn = off > 90 ? off - 180 : off < -90 ? off + 180 : off; if (Math.abs(turn) <= 2 || Math.abs(turn) > 45) continue;
      const rot = Math.round(((((m.rotation || 0) + turn + 180) % 360 + 360) % 360 - 180) * 100) / 100;
      if (purlinCrossings({ ...state, members: [{ ...m, rotation: rot }, s] }).length) return [{ purlin: m.id, support: s.id, rot }];
    }
    return [];
  });
}
/** Free crossings of the same two sections as the given cleat's. */
export function similarCrossings(state, conn) {
  const by = new Map(state.members.map((m) => [m.id, m.profile.toUpperCase()])), key = (j) => by.get(j.purlin) + '|' + by.get(j.support), k = key(conn);
  return freeCrossings(state).filter((j) => key(j) === k);
}

export function buildPurlinCleat(conn, ctx) {
  const P = ctx.parts.get(conn.purlin), S = ctx.parts.get(conn.support), p = conn.params;
  if (!P || !S) return { problems: [t('conn.err.part-missing')] };
  const pp = P.profile, sp = S.profile;
  if (!PURLIN.includes(pp.kind)) return { problems: [t('conn.err.pu-kind')] };
  if (!UNDER.includes(sp.kind)) return { problems: [t('conn.err.pu-support')] };
  const c = crossing(P, S);
  if (!c) return { problems: [t('conn.err.pu-off')] };
  if (Math.abs(c.turn) > 2) return { problems: [t('conn.err.pu-turn', { deg: num(Math.abs(c.turn)), rot: num(((((P.m.rotation || 0) + c.turn + 180) % 360) + 360) % 360 - 180) })] };
  const problems = [], tube = pp.kind === 'RHS', zed = pp.kind === 'Z', x = P.frame.x, up = c.up;
  const down = mul(S.frame.x, S.frame.x[2] > 1e-6 ? -1 : 1);                 // along the beam, downhill
  const w = zed ? mul(P.frame.u, dot(P.frame.v, up) < 0 ? 1 : -1) : !tube ? mul(P.frame.u, -1) : mul(P.frame.u, (dot(P.frame.u, down) >= 0 ? 1 : -1) * (p.side ? -1 : 1));
  const base = add(c.Q, mul(up, -(c.gap + pp.depth / 2)));                    // on the beam's top, under the purlin's middle
  const at = (along, out, high) => add(base, add(mul(x, along), add(mul(w, out), mul(up, high))));
  const face = zed ? pp.tw / 2 : pp.width / 2, rows = Math.max(1, Math.round(p.rows)), cols = Math.max(1, Math.round(p.cols));
  const c0 = at(0, face + p.tp / 2, 0), c1 = at(0, face + p.tp / 2, p.height), f0 = frame(c0, c1, 0);
  const plate = { key: conn.id + '.plate', role: t('conn.role.purlin'), profileName: plateName(p.tp, p.width), material: p.plateGrade || 'A36',
    start: c0, end: c1, rotation: Math.atan2(-dot(w, f0.u), dot(w, f0.v)) * 180 / Math.PI, position: 'middle', attachTo: conn.support };
  const wall = tube ? pp.t : pp.tw, through = tube && p.walls !== 0, grip = p.tp + (through ? pp.b : wall), length = p.boltL || ceil5(grip + p.allowance);
  const slotEdge = p.width / 2 - (cols - 1) / 2 * p.gauge, sl = slotCheck(p.slotPu, p.hole, p.boltD, slotEdge, Math.min(p.height - p.edge - (rows - 1) * p.pitch, p.edge), num);
  for (const q of sl.warn) problems.push(t(...q));
  const holes = [], bolts = [], us = Array.from({ length: cols }, (_, i) => ((cols - 1) / 2 - i) * p.gauge);
  for (let i = 0; i < rows; i++) for (const a of us) {
    const high = p.edge + i * p.pitch;
    holes.push({ target: plate.key, world: at(a, face + p.tp / 2, high), face: 'plate', d: p.hole, ...(sl.run ? { slot: { run: sl.run, dir: x } } : {}) });
    holes.push({ target: conn.purlin, world: at(a, through ? 0 : face - wall / 2, high), face: 'web', d: p.hole, ...(tube && !through ? { wall: w } : {}) });
    bolts.push({ conn: conn.id, d: p.boltD, length, grip, grade: p.grade, head: at(a, face + p.tp, high), axis: mul(w, -1), kind: 'BOLT' });
  }
  // checks (warnings; EN 1993-1-8 Table 3.3 minimums as for the other connections)
  const d0 = p.hole, last = p.edge + (rows - 1) * p.pitch, reach = (cols - 1) / 2 * p.gauge, e2 = p.width / 2 - reach, e1 = Math.min(p.height - last, p.edge - c.gap);
  if (e1 < enMin(1.2, d0)) problems.push(t('conn.warn.e1', { e: num(e1), min: num(1.2 * d0) }));
  if (e2 < enMin(1.2, d0)) problems.push(t('conn.warn.pu-side', { e: num(e2), min: num(1.2 * d0) }));
  if (rows > 1 && p.pitch < enMin(2.2, d0)) problems.push(t('conn.warn.pitch', { pitch: num(p.pitch), min: num(2.2 * d0) }));
  if (cols > 1 && p.gauge - sl.run < enMin(2.2, d0)) problems.push(t('conn.warn.pitch', { pitch: num(p.gauge - sl.run), min: num(2.2 * d0) }));
  const flat = tube ? pp.ro || 0 : pp.tf + (pp.ri ?? pp.r ?? 0);                       // the flat of the purlin's side
  if (p.edge - c.gap - d0 / 2 < flat || last - c.gap + d0 / 2 > pp.depth - flat) problems.push(t('conn.warn.pu-flat', { lo: num(flat), hi: num(pp.depth - flat) }));
  if (zed) {   // under the top flange, and clear of the lip that hangs from it when the plate reaches out that far
    const lip = pp.c > 0 && p.tp > pp.bf - pp.tw - pp.ri ? pp.c * Math.sin((pp.lipA ?? 90) * Math.PI / 180) : 0, room = pp.depth - Math.max(flat, lip) + c.gap;
    if (p.height > room + 1e-6) problems.push(t('conn.warn.pu-z', { h: num(p.height), room: num(room) }));
  }
  if (c.gap > 3) problems.push(t('conn.warn.pu-gap', { gap: num(c.gap) }));
  if (p.width * Math.abs(dot(x, S.frame.u)) > sp.width + 1e-6) problems.push(t('conn.warn.pu-wide', { w: num(p.width), b: num(sp.width) }));
  if (Math.min(c.s, P.frame.len - c.s) < reach + edgeMin(p.boltD, d0)) problems.push(t('conn.warn.pu-end', { e: num(Math.max(0, Math.min(c.s, P.frame.len - c.s) - reach)) }));
  return { setbacks: [], plates: [plate], holes, bolts, welds: [{ conn: conn.id, kind: 'fillet', size: p.weld, between: [conn.support, plate.key], length: 2 * p.width, ...whereAt('conn.weld.purlin') }],
    problems: [...new Set(problems)], info: { face: 'top', gap: c.gap, slope: Math.asin(Math.min(1, Math.abs(S.frame.x[2]))) * 180 / Math.PI } };
}

defineKind('purlin', {
  defaults: PURLIN_DEFAULTS, ids: ['purlin', 'support'], main: 'support', members: (c) => [c.support, c.purlin], build: buildPurlinCleat, carried: (state, c) => [[c.purlin, c.support]],
  takes: (c) => ['purlin:' + pair(c)], taken: 'model.err.purlin-taken', guests: (c, id) => [{ id: c.purlin === id ? c.support : c.purlin, end: null }],
  free: (state, ids) => freeCrossings(state, ids).map(({ purlin, support }) => ({ type: 'purlin', purlin, support })), similar: (state, c) => similarCrossings(state, c).map(({ purlin, support }) => ({ type: 'purlin', purlin, support })),
  texts: { undo: 'app.undo.purlin', none: 'app.purlin.none', added: 'app.purlin.added' },
  rows: (c) => [['app.k.purlin', { member: c.purlin }], ['app.k.support', { member: c.support }]],
});
