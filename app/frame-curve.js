/* SPDX-License-Identifier: Apache-2.0 */
/**
 * frame-curve.js — a rolled member in the frame analysis (analysis.js): a row of short straight elements with their nodes on its true center line. No DOM. mm.
 *
 * How many: a bend is cut into equal parts of at most STEP degrees (3), a helix by its angle in plan, and a stretch between two joints into LEAST (16) or more
 * by length. Each element has the stiffness of the piece of arc or helix it stands for, takes its loads on it, and is read on it (frame/frame-arc.js), so forces, moments and
 * movements meet the closed forms in test-detailcraft-curve-frame.mjs within 0.2 %. Natural frequencies, the second-order term and the CraftScript copy of the
 * model know the elements as straight ones: about 1.5 % at the most with this many.
 *
 *   curvedPieces(W, cuts, { roll }) → { nodes: [{ s, p }], pieces: [{ i, j, s0, s1, bent, roll, arc? }] }
 *        W = curve-shape.js lineOfMember(m), or anything with { L: a line of curve-line.js, dev, at(s) → { p, x, u, v, k, out, twist } }.
 *        cuts = places along it that must be nodes (joints), 0 and dev with them; roll = degrees the section's principal axes are turned (an angle)
 *        i, j = places in nodes; roll = what frame-model.js axesOf turns the element by; arc = the piece of the line; bent = the stretch between two cuts, from 1
 *   jointsOn(W, points, tol)        → the places along the line of the points that lie on it (tol mm), without its ends
 *   loadPlace(m, W)                 → fn(x) → s: where along the line a load that is stored at x is. A member rolled to one arc (curve.js) has its places measured on the
 *        chord, as its holes are: the point of the arc square to the chord there. A member of several runs or a helix: along the line, so s = x
 *   loadReach(m, W)                 → how far x goes: the chord, or the line's length
 */
import { axesOf } from './frame/frame-model.js';

export const STEP = 3, LEAST = 16, MOST_PARTS = 3000;
const D2R = Math.PI / 180;
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const mix = (a, s, b, t) => [0, 1, 2].map((i) => a[i] * s + b[i] * t);
const unit = (a) => { const l = Math.hypot(...a); return a.map((v) => v / l); };

/** The angle a run turns through in a millimeter, as it is cut by it: a helix's is that in plan, never less than that of its bend. */
const rate = (g) => (g.kind === 'helix' ? g.ca / g.R : g.k || 0);

export function curvedPieces(W, cuts, { roll = 0, step = STEP, least = LEAST } = {}) {
  const segs = W.L.segs, stops = [...cuts].sort((a, b) => a - b), nodes = [{ s: stops[0], p: W.at(stops[0]).p }], pieces = [];
  const c = Math.cos(roll * D2R), n = Math.sin(roll * D2R);
  for (let b = 0; b + 1 < stops.length; b++) {
    const from = stops[b], to = stops[b + 1], size = (to - from) / least;
    for (const g of segs) {
      const s0 = Math.max(from, g.s0), s1 = Math.min(to, g.s1); if (s1 - s0 < 1e-3) continue;
      const N = Math.min(MOST_PARTS, Math.max(1, Math.ceil(rate(g) * (s1 - s0) / (step * D2R) - 1e-9), Math.ceil((s1 - s0) / size - 1e-9)));
      for (let i = 1; i <= N; i++) {
        const a = nodes[nodes.length - 1].s, e = i === N ? s1 : s0 + (s1 - s0) * i / N, end = i === N && to - s1 < 1e-3 ? to : e, p = W.at(end).p;
        nodes.push({ s: end, p });
        // a hair inside the run, so that where two meet each has its own
        const mid = W.at((a + end) / 2), q = W.at(a), P = nodes[nodes.length - 2].p, y = mix(mid.u, c, mid.v, n);
        const ax = axesOf(P, p, 0), piece = { i: nodes.length - 2, j: nodes.length - 1, s0: a, s1: end, bent: b + 1, roll: Math.atan2(dot(y, ax.ez), dot(y, ax.ey)) / D2R };
        if (g.kind !== 'line') {
          const out = mix(q.u, mid.out[0], q.v, mid.out[1]), x = unit(q.x), Y = mix(q.u, c, q.v, n), t = unit(cross(x, out.map((v) => -v)));
          piece.arc = { ds: end - a, k: mid.k, tau: mid.twist, x, n: cross(t, x), y: unit(mix(Y, 1, x, -dot(Y, x))) };
        }
        pieces.push(piece);
      }
    }
  }
  return { nodes, pieces };
}

export function jointsOn(W, points, tol = 2) {
  const box = W.bounds(), out = [];
  for (const q of points) {
    if ([0, 1, 2].some((i) => q[i] < box.min[i] - tol || q[i] > box.max[i] + tol)) continue;
    const h = W.nearest(q);
    if (h.d <= tol && h.s > tol && h.s < W.dev - tol) out.push(h.s);
  }
  return out;
}

export const loadReach = (m, W) => (m.curve.kind ? W.dev : W.F.len);
export function loadPlace(m, W) {
  if (m.curve.kind) return (x) => x;
  const g = W.L.segs[0], C = W.F.len, half = (g.s1 - g.s0) / 2, h = half * g.k;     // the angle half of it turns through
  // up to half a circle the chord is as wide as the arc; past it the arc is wider, and a place is that share of the way
  return (x) => { const e = Math.max(-1, Math.min(1, 2 * x / C - 1)); return h <= Math.PI / 2 + 1e-9 ? half + Math.asin(Math.max(-1, Math.min(1, e * Math.sin(h)))) / g.k : half * (1 + e); };
}
