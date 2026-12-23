/* SPDX-License-Identifier: Apache-2.0 */
/**
 * elevations.js — the elevations beside those of the first grid's lines: of the straight lines of further grids (grids.js) and of the planes kept with
 * a name that ask for one (work-plane.js). What each looks at, and which grid lines and levels it shows. No DOM.
 *
 *   elevationsOf(state) → [ELEV]          in the order they are drawn
 *   elevationOf(state, name) → ELEV|null  name: 'a3:x:11' of a line, 'p7' of a plane (whether or not it asks for a drawing)
 *   planeElevation(state, P, more) → ELEV
 *     ELEV = { name, label, plane, R, U, N, at (of the plane along N), depth, cross: [{ label, at }] lines that stand upright in it, along R;
 *              center: of a ray, where the grid's center is along R; rows: [{ label, at }] lines that lie level in it, along U; levels, left: the line at the left, kind: 'line' | 'plane' }
 *   othersOn(state, name) → fn(a, b) | null       with several grids: is a piece from a to b past the ends of that line and in another grid? Then the
 *              elevations of that one show it. For a ray: also a piece past the center that the elevation of another ray shows. null with one grid, and for a plane
 *   furtherIn(state, view) → [{ label, x } | { label, y } | { label, pts }]     the lines of the further grids in a view { o, R, U, N } (user-views.js), in its mm
 *   cutTo(pts, [x0, x1, y0, y1]) → the pieces of a line inside a window
 *   ownLevels(state) → the levels the first grid stands on
 *
 * The elevation of a line shows the lines of its own grid and its own levels, as those of the first grid do; that of a plane shows every line that
 * passes it on its own length. A ring has none: it would have to be unrolled.
 */
import { dot, cross as vcross, norm } from './geom.js';
import { gridsOf, gridLocal, linesOf, levelsFor, lineByKey, straightLines } from './grids.js';
import { gridFor } from './site-places.js';
import { linePlane, planeAt, upright } from './work-plane.js';
import { elevDepthOf } from './elevdepth.js';

const PAST = 1000;   // mm past its own end that a grid line still counts as passing a plane
const byAt = (l) => l.sort((a, b) => a.at - b.at);
export const ownLevels = (state) => (state.gridLevels ? levelsFor(gridsOf(state)[0], state) : state.levels);

function ofLine(state, L) {
  const P = linePlane(L), G = L.G, o = dot(P.o, P.u);
  const cross = L.ray ? G.y.map((g) => ({ label: G.pre + g.label, at: o + g.at })) : (L.axis === 'x' ? G.y : G.x).map((g) => ({ label: G.pre + g.label, at: o + g.at }));
  return { name: L.key, label: L.say, kind: 'line', plane: P, R: P.u, U: P.v, N: P.n, at: dot(P.o, P.n), depth: elevDepthOf(state, L), cross: byAt(cross), rows: [], levels: levelsFor(G, state), ray: !!L.ray, ...(L.ray ? { center: o } : {}) };
}
export function planeElevation(state, P, more = {}) {
  const cross = [], rows = [], put = (list, at, label) => { const was = list.find((q) => Math.abs(q.at - at) < 1); if (was) { if (!was.label.split(' ').includes(label)) was.label += ' ' + label; } else list.push({ label, at }); };
  for (const l of straightLines(state)) {
    const n = [l.d[1], -l.d[0], 0], way = vcross(P.n, n); if (Math.hypot(...way) < 1e-6) continue;   // it lies along the plane
    const w = norm(way), up = Math.abs(dot(w, P.v)) > 0.9999, flat = Math.abs(dot(w, P.u)) > 0.9999; if (!up && !flat) continue;
    const axis = up ? P.u : P.v, k = dot(axis, n), s = ((l.o[0] - P.o[0]) * n[0] + (l.o[1] - P.o[1]) * n[1]) / k;
    if (upright(P)) {   // where it passes, on its own length
      const p = [P.o[0] + axis[0] * s, P.o[1] + axis[1] * s], on = (q) => (q[0] - l.o[0]) * l.d[0] + (q[1] - l.o[1]) * l.d[1], e = [l.a, l.b].map(on), x = on(p);
      if (x < Math.min(...e) - PAST || x > Math.max(...e) + PAST) continue;
    }
    put(up ? cross : rows, dot(P.o, axis) + s, l.say);
  }
  return { name: P.key || '', label: P.name || '', kind: 'plane', plane: P, R: P.u, U: P.v, N: P.n, at: dot(P.o, P.n), depth: elevDepthOf(state, P), cross: byAt(cross), rows: byAt(rows), levels: upright(P) ? state.levels : [], ...more };
}
export function elevationOf(state, name) {
  if (/^p\d+$/.test(name)) { const P = planeAt(state, name); return P && planeElevation(state, P); }
  const L = /^a\d+:/.test(name) ? lineByKey(state, name) : null;
  return L && L.kind === 'line' ? ofLine(state, L) : null;
}
export function elevationsOf(state) {
  if (!state.moreGrids?.length && !state.workPlanes?.length) return [];
  return [...gridsOf(state).filter((G) => !G.main).flatMap((G) => { const l = linesOf(G).filter((q) => q.kind === 'line'); return [...l.filter((q) => q.axis === 'y'), ...l.filter((q) => q.axis === 'x')].map((q) => ofLine(state, { ...q, G })); }),
    ...(state.workPlanes || []).filter((p) => p.sheet).map((p) => planeElevation(state, planeAt(state, p.id)))];
}
export function othersOn(state, name) {
  const L = state.moreGrids?.length && !/^p\d+$/.test(name) ? lineByKey(state, name) : null; if (!L) return null;
  if (L.ray) {   // the line goes on past the center, where another ray may stand
    const G = gridsOf(state).find((g) => g.id === L.grid), out = G.y[G.y.length - 1].at + PAST, along = (q) => (q[0] - L.o[0]) * L.d[0] + (q[1] - L.o[1]) * L.d[1], depths = new Map(linesOf(G).filter((l) => l.ray).map((l) => [l.at, elevDepthOf(state, l)]));
    const byOther = (q) => { const [s, r] = gridLocal(G, q); return r <= out && G.x.some((g) => g.label !== L.label && Math.cos((g.at - s) * Math.PI / 180) > 0 && Math.abs(r * Math.sin((g.at - s) * Math.PI / 180)) <= depths.get(g.at)); };
    return (a, b = a) => (Math.max(along(a), along(b)) < -1 ? gridFor(state, a, b).id !== L.grid || (byOther(a) && byOther(b)) : Math.min(along(a), along(b)) > out && gridFor(state, a, b).id !== L.grid);
  }
  const on = (q) => (q[0] - L.o[0]) * L.d[0] + (q[1] - L.o[1]) * L.d[1], e = [L.a, L.b].map(on), lo = Math.min(...e) - PAST, hi = Math.max(...e) + PAST;
  return (a, b = a) => { const p = on(a), q = on(b); return (Math.max(p, q) < lo || Math.min(p, q) > hi) && gridFor(state, a, b).id !== L.grid; };
}
export function furtherIn(state, v) {
  const at = (p) => { const d = [p[0] - v.o[0], p[1] - v.o[1], 0]; return [dot(d, v.R), dot(d, v.U)]; };
  if (Math.abs(v.N[2]) > 0.999) return gridsOf(state).filter((G) => !G.main).flatMap(linesOf).map((l) => {
    if (l.kind === 'arc') { const [a, b] = l.full ? [0, 2 * Math.PI] : [l.a0, l.a1], n = 90; return { label: l.say, pts: Array.from({ length: n + 1 }, (_, i) => at([l.c[0] + l.r * Math.cos(a + (b - a) * i / n), l.c[1] + l.r * Math.sin(a + (b - a) * i / n)])) }; }
    const p = at(l.a), q = at(l.b); return Math.abs(p[0] - q[0]) < 0.5 ? { label: l.say, x: p[0] } : Math.abs(p[1] - q[1]) < 0.5 ? { label: l.say, y: p[1] } : { label: l.say, pts: [p, q] };
  });
  if (Math.abs(v.N[2]) > 1e-4) return [];
  const zero = dot(v.o, v.R), further = { ...state, grids: { x: [], y: [] } };
  return planeElevation(further, { o: v.o, u: v.R, v: v.U, n: v.N }).cross.map((g) => ({ label: g.label, x: g.at - zero }));
}
export function cutTo(pts, [x0, x1, y0, y1]) {
  const out = []; let run = null;
  for (let i = 0; i + 1 < pts.length; i++) {
    const [a, b] = [pts[i], pts[i + 1]], d = [b[0] - a[0], b[1] - a[1]]; let s = 0, e = 1;
    for (const [v, w, lo, hi] of [[a[0], d[0], x0, x1], [a[1], d[1], y0, y1]]) { if (Math.abs(w) < 1e-9) { if (v < lo || v > hi) e = -1; continue; } const m = (lo - v) / w, n = (hi - v) / w; s = Math.max(s, Math.min(m, n)); e = Math.min(e, Math.max(m, n)); }
    if (e <= s) { run = null; continue; }
    const at = (k) => [a[0] + d[0] * k, a[1] + d[1] * k]; if (!run || s > 1e-9) out.push(run = [at(s)]); run.push(at(e)); if (e < 1 - 1e-9) run = null;
  }
  return out;
}
