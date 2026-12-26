/* SPDX-License-Identifier: Apache-2.0 */
/**
 * bolt-joints.js — every bolt and rod of the model by the joint it is in, also those no connection made: a generator's, a stair's and the ones put in by hand. No DOM.
 *
 *   boltJoints({ built, marks }) → [{ key, conn?, stair?, pieces: [main part id of each assembly it goes through], bolts, at: [x, y, z] }]
 *     a connection's bolts by the connection; a stair's by the stair and what they go through; the rest by what they go through, in two groups where one lies more than APART from
 *     the nearest of the others. Bolts through nothing are the group 'none'. Every bolt is in one group; the groups are in the order of the first bolt of each in built.bolts.
 *     holes: boltedHoles() of these bolts, when who calls has it
 *     key: the same between two runs over the same model
 */
import { boltedHoles } from './bolt-limits.js';

export const APART = 1000;   // mm
/** Bolts in groups of which each is within APART of another one of its group. */
function near(list) {
  const left = new Set(list), out = [];
  for (const b of list) {
    if (!left.delete(b)) continue;
    const g = [b]; for (const a of g) for (const q of left) if (Math.hypot(...a.head.map((v, i) => v - q.head[i])) <= APART) { left.delete(q); g.push(q); }
    out.push(list.filter((q) => g.includes(q)));
  }
  return out;
}
export function boltJoints({ built, marks, holes = boltedHoles(built, () => true) }) {
  const through = new Map(built.bolts.map((b) => [b, new Set()])), at = new Map(built.bolts.map((b, i) => [b, i])), by = new Map(), out = [];
  for (const { part, bolt } of holes) through.get(bolt).add(marks.asmOf.get(part.id) || part.id);
  for (const b of built.bolts) {
    const pieces = [...through.get(b)].sort(), key = b.conn ? 'conn:' + b.conn : b.stair ? ['stair', b.stair, ...pieces].join(':') : pieces.length ? 'by:' + pieces.join('+') : 'none';
    const g = by.get(key); if (g) g.push(b); else by.set(key, [b]);
  }
  for (const [key, all] of by) {
    const parts = key.startsWith('by:') ? near(all) : [all];
    parts.forEach((bolts, i) => out.push({ key: key + (i ? '#' + (i + 1) : ''), ...(bolts[0].conn ? { conn: bolts[0].conn } : bolts[0].stair ? { stair: bolts[0].stair } : {}),
      pieces: [...new Set(bolts.flatMap((b) => [...through.get(b)]))].sort(), bolts, at: [0, 1, 2].map((k) => bolts.reduce((s, b) => s + b.head[k], 0) / bolts.length) }));
  }
  return out.sort((a, b) => at.get(a.bolts[0]) - at.get(b.bolts[0]));
}
