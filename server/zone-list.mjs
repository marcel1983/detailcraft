/* SPDX-License-Identifier: Apache-2.0 */
/**
 * zone-list.mjs — what the page of the zones (server/web/zones.js) needs of an open project, worked out in its thread (room-worker.mjs). It only reads.
 *
 *   zonePlan(state, zones) → { zones: [zone with `off`: how many of its corners and heights no longer lie on the lines and levels it was made on, `n`: pieces wholly in it],
 *                              lines: [{ say, a, b } | { say, c, r, a0, a1 }], points: [[x, y, 'A/1'] ..], grids: [{ id, name, x: [labels], y: [labels] }] of the straight ones, levels: [[name, z]],
 *                              pieces, none (pieces wholly in no zone), across: the middles in plan of those of them that are partly in one, all: the pieces as lines in plan }
 *   reachOf(now, people) → { id: { n, of, j, jOf } }, a promise     how many pieces and joints each may change (central-rights.js reach). One person after the other, and what waits in the thread, edits above all, comes in
 *                              between; people with the same rights are counted once. now() → { state, q }: the model as it is then and the number of its last edit
 */
import { placeIn, covered, touches, movedOff } from '../app/zones.js';
import { reach, COUNTED } from '../app/central-rights.js';
import { gridsOf, linesOf, gridPoint } from '../app/grids.js';
import { listAt } from '../app/state-lists.js';

const MOST = 6000, r = Math.round, flat = (p) => [r(p[0]), r(p[1])];

export function zonePlan(state, zones) {
  const G = gridsOf(state), n = zones.map(() => 0), across = [], all = []; let pieces = 0, none = 0;
  for (const list of COUNTED) for (const x of listAt(state, list) || []) {
    pieces++; const p = placeIn(state, list, x); let one = false; if (p) zones.forEach((z, i) => { if (covered([z], p)) { n[i]++; one = true; } });
    if (p && all.length < MOST) all.push([...flat(p[0][0]), ...flat(p[0][1])]);
    if (!one) { none++; if (p && across.length < MOST && zones.some((z) => touches(z, p))) across.push(flat(p[0][0].map((v, k) => (v + p[0][1][k]) / 2))); }
  }
  return {
    zones: zones.map(({ on, onZ, ...z }, i) => ({ ...z, off: movedOff(state, { on, onZ, ...z }), n: n[i] })), pieces, none, across, all,
    lines: G.flatMap((g) => linesOf(g).map((l) => (l.kind === 'line' ? { say: l.say, a: flat(l.a), b: flat(l.b) } : { say: l.say, c: flat(l.c), r: r(l.r), a0: l.a0, a1: l.full ? l.a0 + 2 * Math.PI : l.a1 }))),
    points: G.flatMap((g) => g.x.flatMap((x) => g.y.map((y) => [...flat(gridPoint(g, x.at, y.at)), g.pre + y.label + '/' + x.label]))).slice(0, MOST),
    grids: G.filter((g) => g.kind !== 'radial').map((g) => ({ id: g.id || '', name: g.name, x: g.x.map((l) => l.label), y: g.y.map((l) => l.label), at: g.x.map((x) => g.y.map((y) => flat(gridPoint(g, x.at, y.at)))) })),
    levels: state.levels.map((l) => [l.name, r(l.z)]),
  };
}
const COUNTS = new Map();   // what was counted at the last edit, for the next question: the page asks again after every tick
let at = null;
export async function reachOf(now, people) {
  const out = {};
  for (const p of people) {
    const { state, q } = now(), key = JSON.stringify([p.rights, p.phases, p.kinds, p.zones, p.places]); if (at?.state !== state || at.q !== q || COUNTS.size > 500) { COUNTS.clear(); at = { state, q }; }
    const known = COUNTS.get(key); out[p.id] = known || reach(p, state);
    if (!known) { COUNTS.set(key, out[p.id]); await new Promise((r) => setImmediate(r)); }
  }
  return out;
}
