/* SPDX-License-Identifier: Apache-2.0 */
/**
 * pnest-fill.js — one sheet filled with flat pieces of any shape. No DOM. Millimeters. Geometry: pnest-geo.js; who chooses the sheets and the orders: pnest-run.js.
 *
 * Where two pieces would be nearer than the distance asked is a set of convex polygons (meet). The best places are at the corners of those polygons, at the crossings of their edges, and where
 * they cross the sheet's margins: only these spots are tried. Each kind of piece at each angle keeps its free spots while the sheet fills; a new piece only strikes some out and adds its own.
 *
 *   makeFiller({ shapes, angles: [[a…] for each shape], gap, edge, holes }) → F       gap: least distance between pieces, edge: to the sheet's edge, holes: may a piece lie in an opening of another
 *   F.fill(sheet { L, W, out?, open? }, count [how many of each shape], order [shape], rule, { fixed, square: by their boxes only, quarter: only quarter turns, spend(n) }) → [{ k, x, y, a }]      takes from `count`; spend counts the work and may throw to stop
 *   F.fits(k, sheet, angles) → does one alone go on it by its box (and by its shape on a sheet with an outline)
 *   RULES: which free spot is the best one
 */
import { boxOf, convexCover, meet, ringPieces } from './pnest-geo.js';
import { loopBox } from './plate.js';

const EPS = 1e-6, SLACK = 0.02;   // places are written with two decimals: the distance is asked a little larger so that rounding never eats it
const r2 = (v) => Math.round(v * 100) / 100 + 0;
/** Each gives numbers to compare one after the other, the least is best: where the piece would lie (x0 … y1), and how far the sheet is used already. */
export const RULES = [
  (x0, y0, x1, y1) => [x1, y1, x0],
  (x0, y0, x1, y1, used) => [Math.max(used, x1), x0, y0],
  (x0, y0, x1, y1) => [y1, x1, y0],
  (x0, y0, x1, y1, used) => [Math.max(used, x1), y1, x0],
  (x0, y0, x1, y1) => [x1 + 0.35 * y1, y1, x0],
];
const before = (a, b) => { for (let i = 0; i < a.length; i++) { if (a[i] < b[i] - 1e-3) return true; if (a[i] > b[i] + 1e-3) return false; } return false; };

export function makeFiller({ shapes, angles, gap, edge, holes = true }) {
  const boxes = new Map(), covers = new Map(), pairs = new Map(), rings = new Map(), least = Math.min(...shapes.map((s) => { const b = boxOf(s); return Math.min(b.x1 - b.x0, b.y1 - b.y0); }));
  const box = (k, a) => { const id = k + '/' + a; if (!boxes.has(id)) boxes.set(id, boxOf(shapes[k], a)); return boxes.get(id); };
  const cover = (k, a, square) => { const id = k + '/' + a + (square ? '#' : ''); if (!covers.has(id)) { const b = box(k, a); covers.set(id, square ? [[b.x0, b.y0, b.x1, b.y0, b.x1, b.y1, b.x0, b.y1]] : convexCover(shapes[k], a, { openings: holes ? least + 2 * gap : 0 })); } return covers.get(id); };
  /** Where shape k at a may not be when shape j at b lies at 0,0. */
  function pair(j, b, k, a, square) {
    const id = j + '/' + b + '|' + k + '/' + a + (square ? '#' : ''); let p = pairs.get(id);
    if (!p) { if (pairs.size > 30000) pairs.clear(); const A = cover(j, b, square), B = cover(k, a, square); p = []; for (const u of A) for (const v of B) p.push(meet(u, v, gap + SLACK)); pairs.set(id, p); }
    return p;
  }
  function ring(sheet) { if (!sheet.out) return []; const id = JSON.stringify([sheet.out, sheet.open]); if (!rings.has(id)) rings.set(id, ringPieces(sheet.out, sheet.open || [])); return rings.get(id); }
  const extent = (s) => (s.out ? loopBox(s.out) : { x0: 0, y0: 0, x1: s.L, y1: s.W });

  /** The free spots of shape k at angle a: { room, polys: [{ p, x, y }], spots: [x, y, …] }, brought up to date with what lies on the sheet. */
  function start(sheet, k, a, square) {
    const e = extent(sheet), b = box(k, a), room = { x0: e.x0 + edge - b.x0, y0: e.y0 + edge - b.y0, x1: e.x1 - edge - b.x1, y1: e.y1 - edge - b.y1 };
    if (room.x1 < room.x0 - 0.005 || room.y1 < room.y0 - 0.005) return null; room.x1 = Math.max(room.x0, room.x1); room.y1 = Math.max(room.y0, room.y1);
    const S = { room, b, polys: [], spots: [[room.x0, room.y0], [room.x1, room.y0], [room.x0, room.y1], [room.x1, room.y1]], done: 0 }, border = ring(sheet); if (!border) return null;
    if (border.length) add(S, border.flatMap((r) => cover(k, a, square).map((v) => ({ p: meet(r, v, edge + SLACK), x: 0, y: 0 }))), () => {});
    return S;
  }
  const within = (q, x, y) => { const p = q.p, u = x - q.x, v = y - q.y; if (u <= p.x0 + EPS || u >= p.x1 - EPS || v <= p.y0 + EPS || v >= p.y1 - EPS) return false; for (let i = 0; i < p.n; i++) if (p.nx[i] * u + p.ny[i] * v > p.c[i] - EPS) return false; return true; };
  function add(S, news, spend) {
    const R = S.room; news = news.filter(({ p, x, y }) => p.x0 + x <= R.x1 && p.x1 + x >= R.x0 && p.y0 + y <= R.y1 && p.y1 + y >= R.y0); if (!news.length) return;
    S.spots = S.spots.filter(([x, y]) => !news.some((q) => within(q, x, y))); let work = S.spots.length * news.length;
    S.polys.push(...news); const seen = new Set(), see = (x, y) => { const id = Math.round(x * 1000) * 1e8 + Math.round(y * 1000); if (!seen.has(id)) { seen.add(id); S.spots.push([Math.min(R.x1, Math.max(R.x0, x)), Math.min(R.y1, Math.max(R.y0, y))]); } }, lo = [], hi = [];
    for (const q of news) {
      const p = q.p, X = q.x, Y = q.y, near = S.polys.filter((o) => o !== q && o.p.x0 + o.x <= p.x1 + X && o.p.x1 + o.x >= p.x0 + X && o.p.y0 + o.y <= p.y1 + Y && o.p.y1 + o.y >= p.y0 + Y); work += S.polys.length / 4;
      // along each edge of it: the stretches that lie in the room and in no other polygon; their ends are the new spots
      for (let i = 0; i < p.n; i++) {
        const j = i + 1 === p.n ? 0 : i + 1, ax = p.vx[i] + X, ay = p.vy[i] + Y, dx = p.vx[j] + X - ax, dy = p.vy[j] + Y - ay; let t0 = 0, t1 = 1;
        const cut = (n, m) => { if (Math.abs(n) < 1e-12) { if (m < -EPS) t1 = -1; return; } const t = m / n; if (n > 0) { if (t < t1) t1 = t; } else if (t > t0) t0 = t; }; cut(dx, R.x1 - ax); cut(-dx, ax - R.x0); cut(dy, R.y1 - ay); cut(-dy, ay - R.y0); if (t1 < t0 - 1e-9) continue; if (t1 < t0) t1 = t0;
        const lx = ax + Math.min(0, dx), hx = ax + Math.max(0, dx), ly = ay + Math.min(0, dy), hy = ay + Math.max(0, dy); let k = 0, shut = false;
        for (const o of near) {
          const m = o.p; if (m.x0 + o.x >= hx + EPS || m.x1 + o.x <= lx - EPS || m.y0 + o.y >= hy + EPS || m.y1 + o.y <= ly - EPS) continue; let u = t0, w = t1; const bx = ax - o.x, by = ay - o.y;
          for (let v = 0; v < m.n; v++) { const n = m.nx[v] * dx + m.ny[v] * dy, d = m.c[v] - EPS - m.nx[v] * bx - m.ny[v] * by; if (Math.abs(n) < 1e-9) { if (d <= 0) { u = 2; break; } continue; } const t = d / n; if (n > 0) { if (t < w) w = t; } else if (t > u) u = t; if (u > w) break; } work++;
          if (u > w || (u === w && t0 !== t1)) continue; if (u <= t0 && w >= t1) { shut = true; break; } let z = k++; while (z > 0 && lo[z - 1] > u) { lo[z] = lo[z - 1]; hi[z] = hi[z - 1]; z--; } lo[z] = u; hi[z] = w;
        }
        if (shut) continue; let at = t0; const spot = (t) => see(ax + dx * t, ay + dy * t);
        for (let z = 0; z < k; z++) { if (lo[z] > at) { spot(at); spot(lo[z]); } else if (z && lo[z] === at) spot(at); if (hi[z] > at) at = hi[z]; }
        if (at < t1) { spot(at); spot(t1); } else if (at === t1 && !k) spot(t1);
      }
    }
    spend(work);
  }

  function fill(sheet, count, order, rule = 0, { fixed = [], square = false, quarter = false, spend = () => {} } = {}) {
    const on = [...fixed], states = new Map(), got = [], e = extent(sheet); let used = e.x0; for (const q of on) used = Math.max(used, q.x + box(q.k, q.a).x1);
    const state = (k, a) => {
      const id = k + '/' + a; if (!states.has(id)) states.set(id, start(sheet, k, a, square)); const S = states.get(id); if (!S) return null;
      if (S.done < on.length) { const news = on.slice(S.done).flatMap((q) => pair(q.k, q.a, k, a, square && !q.fix).map((p) => ({ p, x: q.x, y: q.y }))); S.done = on.length; add(S, news, spend); }
      return S;
    };
    for (const k of order) while (count[k] > 0) {
      let best = null; for (const a of angles[k]) {
        if (quarter && a % 90) continue;
        const S = state(k, a); if (!S) continue; spend(S.spots.length);
        for (const [x, y] of S.spots) { const v = RULES[rule](x + S.b.x0, y + S.b.y0, x + S.b.x1, y + S.b.y1, used); if (!best || before(v, best.v)) best = { v, x, y, a }; }
      }
      if (!best) break;
      const q = { k, x: r2(best.x), y: r2(best.y), a: best.a }; on.push(q); got.push(q); count[k]--; used = Math.max(used, q.x + box(k, q.a).x1);
    }
    return got;
  }
  return { fill, box, extent, fits: (k, sheet, list = angles[k]) => list.some((a) => { const S = start(sheet, k, a, false); return !!S && S.spots.length > 0; }) };
}
