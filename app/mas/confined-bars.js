/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — geometry only; roles and shapes are data */
/**
 * mas/confined-bars.js — the bars of a confined wall (confined.js) as groups of polylines, for the schedule, the sheets, the 3D view and the IFC. No DOM. Millimetres, in the coordinates of the model.
 *
 *   masonryBars(w, walls, barOf) → [group]        [] for a wall that is not confined. barOf: rc-detail.js barOf, given and not imported
 *     group = { role, bar, shape, dims, length, rc, polys: [[x, y, z]], count, fy, homes: [id of the castillo or dala, one for each poly], bends?, form?, draw? }
 *       role   'mas-k' long bars of castillos, 'mas-d' of dalas, 'mas-kt' ties of castillos, 'mas-dt' of dalas        in this order, so the marks are 3M1, 3M2, 2M1
 *       shape  S, L, U, T (rc/bars.js), and K for a castillo bar with a hook of 180° at its foot: form and draw are then for the schedule
 *       fy     its own: ties of 1/4 in. are of another steel
 *   masonryItems(state, barOf) → [{ el: { id, kind: 'masonry', phase, name }, res: { groups } }], of the confined walls        rc-detail.js rcBuild
 *
 * Places are nominal. At a castillo the bars of the dala and its own have the same side cover, so on paper they meet; on site those of the dala pass inside.
 * The bend of a long bar is that of the program (rc/bars.js bend). Straight ends: codes/ntcm-2023.js hook and tieTail. Each next piece of a lapped bar stands one diameter further in.
 */
import { bend, outDims, cutLength, closedTie } from '../rc/bars.js';
import { confinedOf, frameOf, insetOf, lapsAlong, tieFy, hookOf, tieFits, tieEnd } from './confined.js';
import { hook } from '../codes/ntcm-2023.js';

const r6 = (v) => Math.round(v * 1e6) / 1e6 + 0;
/** The places of n bars in a section, round it: the corners, and the rest on its two long sides; so every other one is half of them. a, b: its sides; c: from a face to the middle of a bar. */
function round(a, b, n, c) {
  const p = a / 2 - c, q = b / 2 - c, m = (n - 4) / 2, along = (A, B) => [A, ...Array.from({ length: m }, (_, i) => [0, 1].map((k) => A[k] + (B[k] - A[k]) * (i + 1) / (m + 1)))], C = [[-p, -q], [p, -q], [p, q], [-p, q]];
  return a >= b ? [...along(C[0], C[1]), C[1], ...along(C[2], C[3]), C[3]] : [C[0], ...along(C[1], C[2]), C[2], ...along(C[3], C[0])];
}
/** One bar further in; the one in the middle of a side goes along it. */
const inward = (v, d) => (Math.abs(v) < 0.01 ? v + d : v - Math.sign(v) * d);

export function masonryBars(w, walls, barOf) {
  if (w.way !== 'confined' || !w.conf) return [];
  const C = confinedOf(w, walls), { k: ck, d: cd, fy } = w.conf, at = frameOf(w).at, E = insetOf(w.conf), out = new Map(), O = at(0), axis = (q) => q.map((v, i) => r6(v - O[i])), ex = axis(at(1)), ey = axis(at(0, 1)), ez = [0, 0, 1];
  const put = (role, bar, shape, pts, rc, steel, home, more = {}) => {
    const b = barOf(bar), dims = outDims(shape, pts, b, rc), length = cutLength(shape, pts, b, rc), key = [role, bar, shape, ...Object.entries(dims).map(([k, v]) => k + Math.round(v * 10)), Math.round(length * 10)].join('|');
    let g = out.get(key); if (!g) out.set(key, g = { role, bar, shape, dims, length, rc, polys: [], count: 0, fy: steel, homes: [], ...more }); g.polys.push(pts); g.homes.push(home); g.count++;
  };
  const long = (role, bar, home, { start, end, mid, n = 1, last = 1, hooks }) => { const pts = [...(start || []), ...mid, ...(end || [])]; put(role, bar, hooks === 2 ? 'U' : hooks ? 'L' : 'S', pts, bend(barOf(bar)).rc, fy, home); };
  // castillos: from the foot, or the bottom of the wall, to the top, where they turn along the wall toward its middle
  {
    const b = barOf(ck.bar), { rc, tail } = hookOf(ck.bar), h = b.db / 2, c = ck.cover + barOf(ck.tie).db + h;
    for (const k of C.ks) {
      const way = k.turn || (k.x < C.L / 2 - 1 ? 1 : -1), top = C.H - E - (k.turn ? h : 0), up = k.turn ? 1 : 0, foot = k.foot, low = foot ? -foot.into : 0, bent = foot?.hook || 0, zb = low + (bent ? h : 0);
      round(k.along, k.across, ck.n, c).forEach(([p, q], i) => {
        const x = k.x + p, cut = k.laps.length ? k.laps[k.laps.length > 1 ? i % 2 : 0] : null, P = (s, z, d = 0) => at(inward(p, d) + k.x + s * way, q, z), hookUp = (d) => [P(0, top, d), ...(up ? [P(tail, top, d)] : [])];
        const under = bent === 90 ? [P(tail, zb), P(0, zb)] : bent === 180 ? [P(2 * rc, zb + rc + hook(b.db, 180)), P(2 * rc, zb), P(0, zb)] : [P(0, zb)], shape = (ends) => (bent === 180 ? 'K' : ends === 2 ? 'U' : ends ? 'L' : 'S');
        const give = (pts, s) => put('mas-k', ck.bar, s, s === 'L' && pts.length === 3 && pts[0][2] === pts[1][2] ? [...pts].reverse() : pts, rc, fy, k.id, s === 'K' ? { bends: '180°' + (up && pts.length > 4 ? ' / 90°' : ''), form: 'h180', draw: { pts, rc } } : {});   // the long leg of an L first
        if (!cut) give([...under, ...hookUp(0)], shape(up + (bent ? 1 : 0))); else { give([...under, P(0, cut.z1)], shape(bent ? 1 : 0)); put('mas-k', ck.bar, up ? 'L' : 'S', [P(0, cut.z0, b.db), ...hookUp(b.db)], rc, fy, k.id); }
      });
    }
  }
  // dalas: out to out between the far faces of the castillos they end in; up in the floor one, down in the others, the other way where there is no room
  {
    const b = barOf(cd.bar), { rc, tail, add } = hookOf(cd.bar), h = b.db / 2, c = ck.cover + barOf(cd.tie).db + h;
    for (const d of C.ds) for (const r of d.runs) {
      const x0 = r.x0 + E, A = r.x1 - r.x0 - 2 * E, up = d.turn, lap = d.laps.length ? d.laps[0].x1 - d.laps[0].x0 : 0, cuts = lapsAlong(A, lap, up ? add : 0), zm = (d.z0 + d.z1) / 2; if (A <= 0) continue;
      const turns = [0, 1].map((k) => !!up && !r.bare?.[k]), bends = A > turns.filter(Boolean).length * (rc + h);   // no hook where it ends in no castillo
      round(d.h, d.across, cd.n, c).forEach(([p, q], i) => {
        const ends = [...(cuts[i % 2] || []), A]; let from = 0;
        ends.forEach((to, j) => {
          const off = j % 2 ? inward(q, b.db) : q, P = (x, z = 0) => at(x0 + x, off, zm + p + z * up), one = j === 0 && bends && turns[0], two = j === ends.length - 1 && bends && turns[1], a = from + (one ? h : 0), e = to - (two ? h : 0), pts = [...(one ? [P(a, tail)] : []), P(a), P(e), ...(two ? [P(e, tail)] : [])];
          put('mas-d', cd.bar, one && two ? 'U' : one || two ? 'L' : 'S', one && !two ? pts.reverse() : pts, rc, fy, d.id); from = to - lap;
        });
      });
    }
  }
  // ties: the longer side first, so that the same one in a castillo and in a dala is one bar
  const tie = (role, name, home, o, n, sides) => {
    const b = barOf(name), { rc } = bend(b, 'tie'), [[e1, a], [e2, c]] = sides[0][1] >= sides[1][1] ? sides : [sides[1], sides[0]]; if (!tieFits(name, a, c, ck.cover)) return;   // confined.js gives none then, and says so
    put(role, name, 'T', closedTie(o, n, e1, e2, a - b.db, c - b.db, tieEnd(name), b.db, 135, rc), rc, tieFy(w.conf, name), home);
  };
  for (const k of C.ks) for (const z of k.ties) tie('mas-kt', ck.tie, k.id, at(k.x, 0, z), ez, [[ex, k.along - 2 * ck.cover], [ey, k.across - 2 * ck.cover]]);
  for (const d of C.ds) for (const x of d.ties) tie('mas-dt', cd.tie, d.id, at(x, 0, (d.z0 + d.z1) / 2), ex, [[ez, d.h - 2 * ck.cover], [ey, d.across - 2 * ck.cover]]);
  const order = ['mas-k', 'mas-d', 'mas-kt', 'mas-dt']; return [...out.values()].sort((p, q) => order.indexOf(p.role) - order.indexOf(q.role));
}

export const masonryItems = (state, barOf) => (state.masonry || []).filter((w) => w.way === 'confined' && w.conf).map((w) => ({ el: { id: w.id, kind: 'masonry', phase: w.phase || 1, name: w.name || '' }, res: { groups: masonryBars(w, state.masonry, barOf) } }));
