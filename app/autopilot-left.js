/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — problem codes; the words are in the language file (auto.prob.*) */
/**
 * autopilot-left.js — what autopilot.js asks of a model beside the sizes: can this connection be made here, which places stay without one and
 * why, and which connections no longer fit their beam. No DOM.
 *
 *   maker(state) → (conn, ids, P) → '' | why     tries it on these members alone, as build.js makes it; places that look the same from P are tried once
 *   shutTo(state) → (conn) → null | { id, code, vars }     the first of its members that may take no new connection: locked, or sent to production
 *   heldEnds(state) → { ends: Map 'm1:start' → type, pairs: Set 'm1|m2' }     the ends that have a connection of any kind, and the pairs that one joins
 *   looseEnds(state, known) → { left, free }     ends that no search found: on another member's line (left), or on none (free)
 *   tooManyBolts(state) → [{ conn, beam, vars }]     plates and angles whose bolts no longer fit the beam's web, as after another profile
 */
import { t } from './i18n.js';
import { getProfile } from './profiles.js';
import { build } from './build.js';
import { DEFAULTS_OF, isBeamEnd, membersOf, endAt, newOne } from './conn-kinds.js';
import './conn-all.js';
import { lineOfMember } from './curve-shape.js';
import { ownerOf } from './hand-welds.js';
import { lockedIds } from './lock.js';
import { frozenIds, saySending } from './send-rec.js';

const r1 = (v) => Math.round(v * 10) / 10 + 0;
export const pairOf = (a, b) => (a < b ? a + '|' + b : b + '|' + a);

export function maker(state) {
  const by = new Map(state.members.map((m) => [m.id, m])), seen = new Map(), same = new Map();
  /** All of a member that its joint can depend on but its place, once a member. */
  const like = (m) => { let k = same.get(m.id); if (k === undefined) { const { id, name, start, end, gen, phase, panel, ...rest } = m; same.set(m.id, k = JSON.stringify(rest) + (m.curve ? start.join() + end.join() : '')); } return k; };
  return (conn, ids, P) => {
    const members = ids.map((id) => by.get(id)), p = conn.params || {}, at = (q) => r1(q[0] - P[0]) + ',' + r1(q[1] - P[1]) + ',' + r1(q[2] - P[2]);
    const key = [conn.type, conn.end || conn.aEnd || '', conn.bEnd || '', p.rows, p.boltD, p.pitch, p.tp, ...members.map((m) => like(m) + at(m.start) + ';' + at(m.end))].join('/');
    if (seen.has(key)) return seen.get(key);
    const alone = { ...state, members, connections: [], footings: [], stairs: [], bolts: [], welds: [], plant: [] }, c = newOne(alone, conn);
    alone.connections = [{ ...c, id: 'j0', params: { ...DEFAULTS_OF[c.type], ...c.params } }];
    // a hole past the end of its part, or open to it (a sharp skew, a steep beam), is steel that is not there: build.js says the first, and not as a joint that failed
    const made = build(alone), off = made.parts.find((q) => q.holes?.some((h) => h.x < h.d / 2 || h.x > q.length - h.d / 2));
    const why = made.problems.find((x) => x.hard && x.ref)?.text || (off ? t('build.err.hole-off', { part: [off.role, off.name].filter(Boolean).join(' ') }) : '');
    seen.set(key, why); return why;
  };
}

/** One connection to such a member and Model.change would refuse all of them (lock.js, send-guard.js). */
export function shutTo(state) {
  const locked = lockedIds(state), sent = state.sendings?.length ? frozenIds(state).asm : new Map(); if (!locked.size && !sent.size) return () => null;
  const on = new Map(state.members.filter((m) => m.attach).map((m) => [m.id, m.attach]));
  return (conn) => {
    for (const id of membersOf(conn).filter(Boolean)) { const x = sent.get(id) || sent.get(on.get(id)); if (locked.has(id)) return { id, code: 'locked', vars: {} }; if (x) return { id, code: 'sent', vars: { send: saySending(x) } }; }
    return null;
  };
}

export function heldEnds(state) {
  const by = new Map(state.members.map((m) => [m.id, m])), ends = new Map(), pairs = new Set();
  for (const c of state.connections) {
    if (c.extra?.adds) continue;   // it only adds steel at an end that another one holds
    const ids = [...new Set(membersOf(c).filter((id) => by.has(id)))], near = { ...state, members: ids.map((id) => by.get(id)) };
    for (const id of ids) { const e = endAt(near, c, id); if (e) ends.set(id + ':' + e, c.type); }
    if (ids.length === 2) pairs.add(pairOf(ids[0], ids[1]));
  }
  return { ends, pairs };
}

const NEAR = 1;   // mm, as for every joint (connections.js TOL)
function onLine(m, P) {
  if (m.curve?.kind) return lineOfMember(m).nearest(P).d <= NEAR;
  const a = m.start, d = [0, 1, 2].map((k) => m.end[k] - a[k]), L = d[0] * d[0] + d[1] * d[1] + d[2] * d[2];
  const s = L > 0 ? Math.max(0, Math.min(1, [0, 1, 2].reduce((t, k) => t + (P[k] - a[k]) * d[k], 0) / L)) : 0;
  return Math.hypot(...[0, 1, 2].map((k) => a[k] + d[k] * s - P[k])) <= NEAR;
}
const at = (Q, P) => Math.hypot(Q[0] - P[0], Q[1] - P[1], Q[2] - P[2]) <= NEAR;
/** `known`: the ends already spoken of, as 'm1:start'. A place is told once, whoever ends there. A column's own end with nothing on it is no loose end. */
export function looseEnds(state, known) {
  // the box of every member's line, side by side: most of a large model is passed over by these numbers alone
  const N = state.members.length, box = new Float64Array(N * 6);
  state.members.forEach((m, i) => { for (let k = 0; k < 3; k++) { box[i * 6 + k] = m.curve?.kind ? -Infinity : Math.min(m.start[k], m.end[k]) - NEAR; box[i * 6 + 3 + k] = m.curve?.kind ? Infinity : Math.max(m.start[k], m.end[k]) + NEAR; } });
  const round = (P) => { const [x, y, z] = P, out = []; for (let i = 0, b = 0; i < N; i++, b += 6) if (x >= box[b] && x <= box[b + 3] && y >= box[b + 1] && y <= box[b + 4] && z >= box[b + 2] && z <= box[b + 5]) out.push(state.members[i]); return out; };
  const left = [], free = [], told = new Set(), welded = new Set((state.welds || []).flatMap((w) => { const l = (w.on || []).map(ownerOf); return l.length === 2 ? [pairOf(l[0], l[1])] : []; }));
  for (const m of state.members) {
    if (!['beam', 'brace', 'column'].includes(m.type)) continue;
    for (const end of ['start', 'end']) {
      if (known.has(m.id + ':' + end)) continue;
      const P = m[end], on = round(P).filter((o) => o !== m && onLine(o, P) && !(m.type === 'column' && (at(o.start, P) || at(o.end, P))));   // what ends at a column is told by its own end
      if (!on.length) { if (m.type !== 'column' && !m.gen) free.push({ id: m.id, end }); continue; }
      const place = P.map((v) => Math.round(v)).join(), o = on.find((x) => x.type !== 'plate') || on[0];
      if (told.has(place) || on.some((x) => welded.has(pairOf(m.id, x.id)))) continue;
      told.add(place); left.push({ id: m.id, on: o.id });
    }
  }
  return { left, free };
}

export function tooManyBolts(state) {
  const by = new Map(state.members.map((m) => [m.id, m])), out = [];
  for (const c of state.connections) {
    const p = c.params, m = isBeamEnd(c) && by.get(c.beam), s = m && p?.rows > 1 && p.pitch > 0 && ['sheartab', 'moment', 'clipangle'].includes(c.type) && !p.webWeld && !p.seat ? getProfile(m.profile, state.profiles) : null;
    if (!s || !(s.tw > 0) || !(s.tf > 0)) continue;
    const rows = Math.round(p.rows), clear = s.depth - 2 * s.tf - 2 * (s.r || 0), l = (rows - 1) * p.pitch + 2 * p.edge;   // as buildShearTab and buildClipAngles measure them
    if (l > clear + 1e-6) out.push({ conn: c.id, beam: c.beam, vars: { profile: m.profile, rows, l: r1(l), clear: r1(clear), fit: Math.max(0, Math.floor((clear - 2 * p.edge) / p.pitch + 1e-9) + 1) } });
  }
  return out;
}
