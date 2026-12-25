/* SPDX-License-Identifier: Apache-2.0 */
/**
 * lies-on.js — how a piece lies on an equal one: every way it can be laid on the first piece of its mark so that all of it falls in place, what is welded to it too, each part as it lies
 * (marks.js lies). Which end is which (marked-end.js) and which side is up (turned-over.js) are both read from it. No DOM.
 *
 *   laysOn({ built, marks }, first, alone) → (id) → [{ to, bolts }] | null
 *       to(d): a direction [x, u, v] of the piece's own section → the same direction in the first one's; bolts: its shop bolts fall on the first one's too.
 *       alone: the main part by itself, without what is welded to it. null: it is not the same piece (a mark kept as issued), or it cannot be told
 *   best(ways) → those where the bolts fall in place, or all of them when they do in none
 *   turnOf(way) → 'id' | 'rv' | 'ru' | 'rx' (marks.js turnsOnto) when the way is one of those, else null
 */
import { sameBolts } from './bolt-alike.js';

const vec = (turn, d) => { const o = turn({ x: 0, u: 0, v: 0 }), q = turn({ x: d[0], u: d[1], v: d[2] }); return [q.x - o.x, q.u - o.u, q.v - o.v]; };
const at = (turn, bolts) => bolts.map((b) => { const q = turn(b.c); return { k: b.k, at: [q.x, q.u, q.v] }; });
const AXES = [[1, 0, 0], [0, 1, 0], [0, 0, 1]], SIGNS = { id: [1, 1, 1], rv: [-1, -1, 1], ru: [-1, 1, -1], rx: [1, -1, -1] };

export function laysOn({ marks }, first, alone = false) {
  const F = marks.lies?.(first, alone); if (!F) return () => null;
  const own = AXES.map((d) => vec(F.ways[0], d)), its = at(F.ways[0], F.bolts);   // the first one's own axes, in the form both share
  return (id) => {
    const q = id === first ? F : marks.lies(id, alone); if (!q || q.form !== F.form) return null;
    return q.ways.map((w) => ({ to: (d) => { const s = vec(w, d); return own.map((a) => a[0] * s[0] + a[1] * s[1] + a[2] * s[2]); }, bolts: sameBolts(at(w, q.bolts), its) }));
  };
}
export const best = (ways) => { const l = ways.filter((w) => w.bolts); return l.length ? l : ways; };
export const turnOf = (way) => { const m = AXES.map(way.to); return Object.keys(SIGNS).find((k) => SIGNS[k].every((s, i) => m[i][i] * s > 0.99)) || null; };
