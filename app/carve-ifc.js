/* SPDX-License-Identifier: Apache-2.0 */
/**
 * carve-ifc.js — a cut of any shape (block-cut.js) read back from an IFC file: the words this program wrote beside the opening say what it is, and the
 * opening's own geometry must say the same, or it is left to the other readers. No DOM. Millimeters.
 *
 *   carveFrom(text, e, profile, frame, voff) → the cut, or null      e: { O, ext, depth, prof?, loop? } the opening's extrusion in the model
 */
import { cleanPartCut, onSection, shapeOfCut } from './part-cuts.js';
import { isCarve } from './block-cut.js';
import { dot, sub } from './geom.js';

const NEAR = 0.6;
export function carveFrom(text, e, profile, f, voff) {
  if (String(text).length > 20000) return null;
  let c; try { c = JSON.parse(String(text)); } catch { return null; }
  if (!isCarve(c)) return null;
  c = cleanPartCut(c); if (!c || !onSection(c, profile)) return null;
  const s = shapeOfCut(c, { profile, length: f.len, cuts: [c] }), at = (w) => { const g = sub(w, f.o); return [dot(g, f.x), dot(g, f.u), dot(g, f.v) - voff]; }, way = [dot(e.ext, f.x), dot(e.ext, f.u), dot(e.ext, f.v)];
  if (s.bore) {
    if (e.prof?.kind !== 'circle' || Math.abs(e.prof.r - s.bore.R) > NEAR || Math.abs(dot(way, s.bore.A)) < 0.9999) return null;
    const g = sub(at(e.O), s.bore.P), k = dot(g, s.bore.A); return Math.hypot(...g.map((v, i) => v - k * s.bore.A[i])) < NEAR ? c : null;
  }
  const r = [0, ...s.r], q = [0, ...s.q]; if (Math.abs(dot(way, r)) < 0.9999) return null;
  const corners = e.loop ? e.loop.map(at) : e.prof?.X ? [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => at(e.O.map((v, i) => v + e.prof.X[i] * a * e.prof.x / 2 + e.prof.Y[i] * b * e.prof.y / 2))) : null; if (!corners) return null;
  const from = dot(corners[0], r), to = from + e.depth * Math.sign(dot(way, r)), seen = corners.map((p) => [p[0], dot(p, q)]);
  if (Math.abs(Math.min(from, to) - s.solid.r0) > NEAR || Math.abs(Math.max(from, to) - s.solid.r1) > NEAR) return null;
  return s.solid.loop.every((a) => seen.some((b) => Math.hypot(a[0] - b[0], a[1] - b[1]) < NEAR)) && seen.length >= s.solid.loop.length ? c : null;
}
