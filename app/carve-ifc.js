/* SPDX-License-Identifier: Apache-2.0 */
/**
 * carve-ifc.js — a cut of any shape (block-cut.js) read back from an IFC file: the words this program wrote beside the opening say what it is, and the
 * opening's own geometry must say the same, or it is left to the other readers. No DOM. Millimeters.
 *
 *   carveFrom(text, e, profile, frame, voff) → the cut, or null      e: { O, ext, depth, prof?, loop? } the opening's extrusion in the model
 *   saddleBody(part, end)                      → { O, X, Z, loop, depth, said }          what a saddle cut takes off, as an extrusion along the other tube: its
 *                                                round toward this one and all past its middle; in the part's own [x, u, v]
 */
import { cleanPartCut, onSection, shapeOfCut } from './part-cuts.js';
import { isCarve } from './block-cut.js';
import { dot, sub } from './geom.js';
import { cleanSaddle, saddleFace } from './saddle.js';

const NEAR = 0.6;
export function carveFrom(text, e, profile, f, voff) {
  if (String(text).length > 20000) return null;
  let c; try { c = JSON.parse(String(text)); } catch { return null; }
  if (c?.kind === 'saddle') return profile.kind === 'CHS' && f && e.loop ? saddleFrom(cleanSaddle(c), e, profile, f, voff) : null;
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

const r3 = (v) => Math.round(v * 1000) / 1000 + 0, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
function bodyOf(S, own) {
  const { A, P, R, s } = S; let y = [s - A[0] * A[0] * s, -A[1] * A[0] * s, -A[2] * A[0] * s]; const steep = Math.hypot(...y); y = y.map((v) => v / steep);
  const half = (R + own) / steep + own + 20; return { O: P.map((v, i) => v - half * A[i]), X: cross(y, A), Y: y, Z: A, loop: [[R, 0, 1], [-R, 0], [-R, -2 * half], [R, -2 * half]], depth: 2 * half };
}
export function saddleBody(part, end) {
  const S = part.endCuts[end].saddle, xE = end === 'start' ? 0 : part.length, { id: _i, ...cut } = S.cut;   // the words count from the end of the steel, where the piece that comes back will start
  return { ...bodyOf(S, part.profile.depth / 2), said: { ...cut, end, shift: r3(S.s * (S.P[0] - xE)) } };
}
function saddleFrom(c, e, profile, f, voff) {
  if (!c) return null;
  const S = saddleFace(c, c.end === 'start' ? 0 : f.len), B = bodyOf(S, profile.depth / 2), at = (w) => { const g = sub(w, f.o); return [dot(g, f.x), dot(g, f.u), dot(g, f.v) - voff]; }, way = [dot(e.ext, f.x), dot(e.ext, f.u), dot(e.ext, f.v)];
  if (Math.abs(dot(way, S.A)) < 0.9999) return null;
  const seen = e.loop.map((w) => { const g = sub(at(w), S.P); return [dot(g, B.X), dot(g, B.Y)]; });
  return B.loop.every(([x, y]) => seen.some((q) => Math.hypot(q[0] - x, q[1] - y) < 1)) ? c : null;
}
