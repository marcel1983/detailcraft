/* SPDX-License-Identifier: Apache-2.0 */
/**
 * aside-place.js — the places of the bars of a layer across a beam, with the least movement in all, when each has stretches it may not lie in (aside.js). No DOM, no words.
 *
 *   settle(ys, { pmin, pmax, bans, lean }) → [y]      the first and the last bar stay; between two bars no less than pmin and no more than pmax; ys as given when nothing fits
 *     bans(i) → [[y0, y1, cost, soft?]]      stretches of bar i: a bar that stays where it was may lie in one, at its cost; one that moves only in a soft one, at its cost too. Bars alike give the same list
 *     lean: 1 or -1, to which side between two places as good
 *   inside(list, y, cost) → is y in a stretch of this cost or more
 *
 * In the best layout each bar stands where it was, at the end of a stretch, or in a chain of least or greatest spacings from such a place: only those are tried. The bars are taken one after the other;
 * the best place before each one is kept while the window between the two spacings goes along, so the work grows with places × bars and not with the square of the places.
 */
const EPS = 1e-6;

export const inside = (list, y, cost) => list.some(([a, b, k]) => k >= cost && y > a + EPS && y < b - EPS);

/** Stretches of one cost that overlap, as one; those that only touch stay two: the place between them is free. */
function joined(list) {
  const kinds = new Map(); for (const [a, b, cost, soft] of list) { const k = cost + (soft ? 's' : 'h'); (kinds.get(k) || kinds.set(k, { cost, soft: !!soft, l: [] }).get(k)).l.push([a, b]); }
  return [...kinds.values()].map(({ cost, soft, l }) => { const out = []; for (const [a, b] of l.sort((p, q) => p[0] - q[0])) { const last = out[out.length - 1]; if (last && a < last[1] - 2 * EPS) last[1] = Math.max(last[1], b); else out.push([a, b]); } return { cost, soft, l: out }; });
}

export function settle(ys, { pmin, pmax, bans, lean }) {
  const n = ys.length, lo = ys[0], hi = ys[n - 1], kinds = new Map(), of = ys.map((y, i) => { const b = bans(i); if (!kinds.has(b)) kinds.set(b, joined(b)); return kinds.get(b); }), within = (l, y) => l.some(([a, b]) => y > a + EPS && y < b - EPS);
  const shut = (list, y) => list.some((k) => !k.soft && within(k.l, y)), toll = (list, y) => { let t = 0; for (const k of list) if (k.cost > t && within(k.l, y)) t = k.cost; return t; };
  const seeds = new Set(ys); for (const list of kinds.values()) for (const k of list) for (const y of k.l.flat()) if (y > lo && y < hi && !shut(list, y)) seeds.add(y);
  const steps = []; for (const y of seeds) { steps.push(y); for (const p of Number.isFinite(pmax) ? [pmin, pmax] : [pmin]) for (let k = 1; k < n; k++) for (const v of [y - k * p, y + k * p]) if (v > lo && v < hi) steps.push(v); }
  const own = new Set(ys), C = []; for (const y of steps.sort((a, b) => a - b)) { const last = C[C.length - 1]; if (last === undefined || y - last > EPS / 10) C.push(y); else if (own.has(y)) C[C.length - 1] = y; }
  const tolls = new Map([...kinds.values()].map((list) => [list, C.map((y) => (shut(list, y) ? -1 : toll(list, y)))]));   // -1: only for a bar that is there already
  let row = { y: [lo], cost: [0], from: [-1] }; const rows = [row];
  for (let i = 1; i < n; i++) {
    const end = i === n - 1, next = { y: [], cost: [], from: [] }, line = []; let head = 0, into = 0;   // line: places before it that may still be the best, the best first
    for (let j = 0, m = end ? 1 : C.length; j < m; j++) {
      const y = end ? hi : C[j]; let price = 0;
      if (!end) { const stay = Math.abs(y - ys[i]) < EPS, k = tolls.get(of[i])[j]; if (k < 0 && !stay) continue; price = (k < 0 ? toll(of[i], y) : k) + Math.abs(y - ys[i]) + 1e-7 * lean * (ys[i] - y); }
      for (; into < row.y.length && row.y[into] <= y - pmin + EPS; into++) { while (line.length > head && row.cost[line[line.length - 1]] > row.cost[into] + 1e-12) line.pop(); line.push(into); }
      while (head < line.length && row.y[line[head]] < y - pmax - EPS) head++;
      if (head < line.length) { next.y.push(y); next.cost.push(row.cost[line[head]] + price); next.from.push(line[head]); }
    }
    rows.push(row = next);
  }
  if (!row.y.length) return [...ys]; const out = []; for (let i = n - 1, k = 0; i >= 0; i--) { out.unshift(rows[i].y[k]); k = rows[i].from[k]; } return out;
}
