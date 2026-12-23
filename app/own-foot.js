/* SPDX-License-Identifier: Apache-2.0 */
/**
 * own-foot.js — a column's foot made with a connection of the user's, as the anchor bolt plan (drawings.js anchorSheet) shows one. No DOM.
 *
 *   footGroup(state, built, c) → { c, plate, col, rods, all, S, at, more, lug, p, top } as for a base plate, or null when it has no rods or no level plate they go through
 * A definition has one group of rods at most (own-def.js), so one size, one height and one grade say all of them.
 */
import { sub, dot } from './geom.js';
import { footOf } from './conn-base.js';

const r1 = (v) => Math.round(v * 10) / 10 + 0;
export function footGroup(state, built, c) {
  if (c.type !== 'ownfoot') return null;
  const col = built.byId.get(c.column), rods = built.bolts.filter((b) => b.conn === c.id && b.kind === 'ANCHORBOLT'); if (!col || !rods.length) return null;
  const through = (p) => p.conn === c.id && Math.abs(p.frame.v[2]) > 0.999 && rods.every((r) => p.holes.some((h) => { const q = sub(r.head, p.frame.o); return Math.hypot(dot(q, p.frame.x) - h.x, dot(q, p.frame.u) - h.y) < 0.5; }));
  const plate = built.parts.filter(through).sort((a, b) => b.length * b.profile.b - a.length * a.profile.b)[0]; if (!plate) return null;
  const F = footOf(state, c, col.voff), r = rods[0], under = plate.start[2] - plate.profile.t / 2, foot = Math.min(...['start', 'end'].map((e) => state.members.find((m) => m.id === c.column)[e][2]));
  const at = rods.map((q) => { const d = [q.head[0] - F.p[0], q.head[1] - F.p[1]]; return [r1(d[0] * F.v[0] + d[1] * F.v[1]), r1(d[0] * F.u[0] + d[1] * F.u[1])]; });
  const grout = r1(under - foot), hole = plate.holes.find((h) => h.conn === c.id)?.d || 0;
  const p = { rodD: r.d, projection: r.proj, embed: r1(r.length - r.proj - plate.profile.t - grout), grade: r.grade, hole };
  return { c, plate, col, rods, all: { ...p, grout, rodPattern: 0, level: 0, washerWeld: 0, lugD: 0 }, S: { length: plate.length, width: plate.profile.b, round: false }, at, more: true, pit: null, lug: [], p, top: Math.max(...rods.map((q) => q.head[2])) - r.proj };
}
