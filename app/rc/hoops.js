/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — codes only */
/**
 * hoops.js — further closed ties between the corners of a column or a pedestal (ties.inner.k 'hoops', inner-ties.js): which bars each goes round, its place, and whether it fits. No DOM. mm.
 *
 *   ringsOf(list)  → { rings: [[i, j]], cross: [i] }      the bars chosen on a side, taken two by two from one corner on: a closed tie round each two (and what stands between them), on both
 *                    faces; with an odd number the middle one gets a crosstie. Two rings of one side are never one in the other or over each other.
 *   ringPts(o, up, ex, ey, S, [i, j], K) → its vertices     S = { side: 'w' | 'd', half (half the section inside the cover, the way it goes across), at (the bars of the side) }, K = { b, q, rc, hook, tail }
 *   ringFit(rings, S, K, bars) → { bad: [n], why: 'bend' | 'tail' | 'bar' | 'tie', mm, all: [{ why, bad, mm }] } | null       bars: [{ x, y, db }] every bar that stands there; bad: numbers of rings;
 *                    why, mm: the worst; all: each reason with its rings, the worst first
 *   ringLayers(rings, S, K, bars) → { lie: [[n]], f }       in one layer, or every other one in a layer of its own when neighbors stand too near and that lets more of them fit
 *
 * A ring is an ordinary closed tie (bars.js closedTie) with the hooks of the column's own: its corners hold the first and the last of its bars (ACI 318-19 25.7.2.3, Fig. R25.7.2.3a). From one hook
 * to the other it goes up by its own diameter: a layer of rings is two diameters high. A bar thinner than the bend lies at its side and not in it, as with a crosstie.
 */
import { closedTie, tessellate } from './bars.js';

const EPS = 1;   // mm, as in inner-ties.js crossFit

export function ringsOf(list) {
  const l = [...list], cross = l.length % 2 ? l.splice((l.length - 1) / 2, 1) : [], rings = [];
  for (let k = 0; k < l.length; k += 2) rings.push([l[k], l[k + 1]]);
  return { rings, cross };
}

function sizes(S, [i, j], { b, q, rc }) {
  const seat = Math.max((b.db + q.db) / 2, rc), lo = S.at[i] - seat, hi = S.at[j] + seat, along = hi - lo, across = 2 * S.half - q.db, mid = (lo + hi) / 2;
  return S.side === 'w' ? { x: mid, y: 0, w: along, h: across } : { x: 0, y: mid, w: across, h: along };
}

export function ringPts(o, up, ex, ey, S, ring, K) {
  const s = sizes(S, ring, K), at = o.map((v, k) => v + ex[k] * s.x + ey[k] * s.y);
  const [a, b, w, h] = S.side === 'w' ? [ey, ex, s.h, s.w] : [ex, ey, s.w, s.h];   // its first side always goes across: the same tie the other way is the same bar in the list
  return closedTie(at, up, a, b, w, h, K.tail + K.rc * Math.tan((K.hook === 90 ? 45 : 67.5) * Math.PI / 180), K.q.db, K.hook, K.rc);
}

const near = (p, a, b) => { const x = b[0] - a[0], y = b[1] - a[1], l = x * x + y * y, t = l ? Math.max(0, Math.min(1, ((p[0] - a[0]) * x + (p[1] - a[1]) * y) / l)) : 0; return Math.hypot(p[0] - a[0] - t * x, p[1] - a[1] - t * y); };

export function ringFit(rings, S, K, bars) {
  const { q, rc, hook, tail } = K, found = [];
  const say = (n, why, mm) => found.push({ why, bad: [n], mm }), size = rings.map((r) => sizes(S, r, K));
  rings.forEach((ring, n) => {
    const least = Math.min(size[n].w, size[n].h); if (least < 2 * rc) return say(n, 'bend', 2 * rc - least);
    // the tails of its hooks against its own far side, as those of the column's own tie (elements.js tieRoom)
    const reach = hook === 90 ? tail + rc + q.db / 2 : rc + (rc + tail + q.db / 2) * Math.SQRT1_2 - q.db / 2, over = reach - (least - q.db); if (over > EPS) say(n, 'tail', over);
    const p = tessellate(ringPts([0, 0, 0], [0, 0, 1], [1, 0, 0], [0, 1, 0], S, ring, K), rc, 8);
    for (const b of bars) { let has = Infinity; for (let k = 1; k < p.length; k++) has = Math.min(has, near([b.x, b.y], p[k - 1], p[k])); const mm = (b.db + q.db) / 2 - has; if (mm > EPS) say(n, 'bar', mm); }
    if (n) { const a = size[n - 1], c = size[n], gap = S.side === 'w' ? c.x - c.w / 2 - a.x - a.w / 2 : c.y - c.h / 2 - a.y - a.h / 2, mm = q.db - gap; if (mm > EPS) { say(n - 1, 'tie', mm); say(n, 'tie', mm); } }
  });
  return together(found);
}

/** What was found, each reason once, the worst first. */
function together(found) {
  const by = new Map(), sorted = (l) => [...new Set(l)].sort((a, b) => a - b);
  for (const { why, bad, mm } of found) { const g = by.get(why) || { why, bad: [], mm: 0 }; g.bad.push(...bad); g.mm = Math.max(g.mm, mm); by.set(why, g); }
  const all = [...by.values()].map((g) => ({ ...g, bad: sorted(g.bad) })).sort((a, b) => b.mm - a.mm);
  return all.length ? { bad: sorted(all.flatMap((g) => g.bad)), why: all[0].why, mm: all[0].mm, all } : null;
}

export function ringLayers(rings, S, K, bars) {
  const all = rings.map((_, n) => n), look = (l) => (ringFit(l.map((n) => rings[n]), S, K, bars)?.all || []).map((g) => ({ ...g, bad: g.bad.map((m) => l[m]) })), f = together(look(all));
  if (!f || !f.all.some((g) => g.why === 'tie')) return { f, lie: all.length ? [all] : [] };
  const lie = [0, 1].map((r) => all.filter((n) => n % 2 === r)), two = together(lie.flatMap(look));
  return two && two.bad.length >= f.bad.length ? { f, lie: [all] } : { lie, f: two };
}
