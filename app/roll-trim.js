/* SPDX-License-Identifier: Apache-2.0 */
/**
 * roll-trim.js — the ends of a rolled part that are trimmed once it is rolled (curve-build.js `plane`): where the cut goes, in figures a shop can mark and measure. No DOM.
 * Millimeters. The bar is square there, at its longest; a place on it before it is rolled is the same place of the steel after.
 *
 *   netOf(part)   → [a, b] where the two cuts cross the center line of a rolled part, along the bar from its square start: its length when no end is cut at an angle
 *   trimsOf(part) → [{ end, web, flange, to, mid, back: { tf, tb, bf, bb, t, b, f, k } }]     the ends to trim, none for a part that has none
 *        web, flange   the slopes of the cut off square, in the plane of the web and across the flanges (as geom.js endCuts kv, ku: a tangent, signed), at the center line
 *        back          how far short of the bar's square end the cut is, along the bar: at the corners top front, top back, bottom front, bottom back, and in the middle of the
 *                      four sides, top, bottom, front (facing the reader of the elevation) and back · mid: the same at the center line
 *        plate         true for a flat bar: drawn on its face, so its corners go by other names (end-cut.js trimNotes)
 *        to            what the cut is besides, whichever way the piece is held: 'axis' it runs along a helix's axis (plumb), 'chord' square to the line between its ends, or ''
 */
import { endX } from './geom.js';
import { lineOf, at } from './curve-line.js';

export function netOf(part) {
  const E = part.endCuts || {}, x = (e, all) => (!E[e] || E[e].saddle ? all : endX(part, e, 0, 0));
  return [x('start', 0), x('end', part.length)];
}
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export function trimsOf(part) {
  const E = part.endCuts || {}, c = part.curve, ends = ['start', 'end'].filter((e) => E[e]?.plane); if (!c?.kind || !ends.length) return [];
  const L = lineOf(c), net = netOf(part), P = net.map((x) => at(L, c.a + x).p), d = P[1].map((v, i) => v - P[0][i]), l = Math.hypot(...d) || 1, axis = c.kind === 'helix' ? L.segs[0].B.axis : null, w = part.profile.width / 2, h = part.profile.depth / 2;
  return ends.map((end) => {
    const s = end === 'start', x = net[s ? 0 : 1], q = at(L, c.a + x), n = E[end].plane.n, nx = dot(n, q.t), far = (u, v) => Math.max(0, s ? endX(part, end, u, v) : part.length - endX(part, end, u, v));
    return { end, ...(part.profile.kind === 'PL' ? { plate: true } : {}), web: -dot(n, q.v) / nx, flange: -dot(n, q.u) / nx, mid: far(0, 0), to: axis && Math.abs(dot(n, axis)) < 1e-6 ? 'axis' : l > 1 && Math.abs(Math.abs(dot(n, d)) / l - 1) < 1e-8 ? 'chord' : '',
      back: { tf: far(-w, h), tb: far(w, h), bf: far(-w, -h), bb: far(w, -h), t: far(0, h), b: far(0, -h), f: far(-w, 0), k: far(w, 0) } };
  });
}
