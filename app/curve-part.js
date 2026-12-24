/* SPDX-License-Identifier: Apache-2.0 */
/**
 * curve-part.js — a rolled part as a line in the model: where a point is along it, its middle, how far round its section a point is. No DOM. Millimeters.
 *
 *   shapeOf(part)      → the stored curve of the part itself (curve-shape.js), from its start to its end
 *   partLine(part)     → { L, F, dev, at(s) → { p, x, u, v }, nearest(p) → { s, u, v } }     the middle of its section, s = 0 at the part's start (lineOfMember of curve-shape.js)
 *   rolledMiddle(part) → its center of gravity: the middle of that line. Rolling stretches the outer side as much as it shortens the inner one, so the steel stays even along the line
 *   rolledAround(part) → { at(p) → [s, u, v], axes(p), hi (its length), edges: [[nu, nv, c]] (a point is n·(u, v) − c inside the outline round the section), thin }     for pc-check.js
 *   holeSeat(part, h) → { at, way, x, y, t }      any part's hole in the model: its middle, the way it is drilled, the part's own way there, the way across it on its face, the steel's thickness
 */
import { stretch, placeAt, lineOfMember } from './curve-shape.js';
import { axesAt, dirAt, rolledPoint } from './curve.js';
import { holeSpot } from './profiles.js';
import { centroid } from './curve-line.js';
import { add, mul, toWorld } from './geom.js';

const deg = 180 / Math.PI, r6 = (v) => Math.round(v * 1e6) / 1e6 + 0, r9 = (v) => Math.round(v * 1e9) / 1e9 + 0, KEPT = new WeakMap();

export function shapeOf(part) {
  const c = part.curve; if (c.kind) { const { a, dev, chordCut, ...own } = c; return stretch(own, 0, a, a + part.length); }
  return { kind: 'runs', runs: [{ R: r6(c.R), a: r9(c.dev / c.R * deg), axis: c.axis, side: c.rise < 0 ? -1 : 1 }] };
}
const turned = (f, q) => add(add(mul(f.x, q[0]), mul(f.u, q[1])), mul(f.v, q[2]));
export function partLine(part) {
  let W = KEPT.get(part); if (W) return W;
  const f = part.frame, A = axesAt(part.curve, 0), D = dirAt(part, 0), o = add(add(f.o, mul(f.v, part.curve.kind ? 0 : part.voff || 0)), turned(f, A.o)), curve = straightOr(shapeOf(part), part);
  W = lineOfMember({ ...placeAt(curve, o, D.x, D.v), curve }); KEPT.set(part, W); return W;
}
/** A stretch with no bend in it (a part cut from the straight end of its member) is a line of one run. */
const straightOr = (c, part) => c || { kind: 'runs', runs: [{ L: part.length }] };
export function rolledMiddle(part) { const W = partLine(part); return add(W.F.o, turned(W.F, centroid(W.L))); }

export function holeSeat(part, h) {
  const s = holeSpot(part.profile, h), on = part.curve && !part.rolled, D = dirAt(part, h.x), at = on ? rolledPoint(part, h.x, s.u, s.v) : toWorld(part.frame, h.x, s.u, s.v, part.voff || 0);
  return { at, way: s.axis === 'u' ? D.u : D.v, x: D.x, y: h.face === 'web' ? D.v : D.u, t: s.t };
}

export function rolledAround(part) {
  const W = partLine(part), P = part.profile.loops[0].map(([u, v]) => [u, v]).sort((p, q) => p[0] - q[0] || p[1] - q[1]), turn = (o, p, q) => (p[0] - o[0]) * (q[1] - o[1]) - (p[1] - o[1]) * (q[0] - o[0]);
  const half = (L) => { const h = []; for (const p of L) { while (h.length > 1 && turn(h.at(-2), h.at(-1), p) <= 1e-9) h.pop(); h.push(p); } h.pop(); return h; }, H = [...half(P), ...half([...P].reverse())], edges = []; let thin = W.dev;
  H.forEach((p, i) => { const q = H[(i + 1) % H.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]); if (l < 1e-6) return; const n = [-(q[1] - p[1]) / l, (q[0] - p[0]) / l], c = n[0] * p[0] + n[1] * p[1]; edges.push([n[0], n[1], c]); thin = Math.min(thin, Math.max(...H.map((r) => n[0] * r[0] + n[1] * r[1] - c))); });
  return { hi: W.dev, edges, thin, at: (p) => { const q = W.nearest(p); return [q.s, q.u, q.v]; }, axes: (p) => W.at(Math.max(0, Math.min(W.dev, W.nearest(p).s))) };
}
