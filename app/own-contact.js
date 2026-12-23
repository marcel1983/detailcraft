/* SPDX-License-Identifier: Apache-2.0 */
/**
 * own-contact.js — where two pieces of a joint touch, for a weld that is only said to be "between them" (own-def.js along, around). No DOM. Millimeters.
 *
 *   contactOf(A, B) → { how, runs: [{ path (model), length }], round? } or null when they do not touch. A, B: { id, profile, frame, voff, length, outline? }
 *     how   'edge'   a plate stands on the other with an edge: every stretch of its outline that lies on it, one face's line
 *           'flat'   a plate lies on the other: the stretches of its outline that lie on it, longest first
 *           'round'  the end of a rolled piece is on a plate: its whole outline
 *           'line'   a corner line of a rolled piece lies on the other, longest first
 *   weldRuns(contact, both) → { runs: [{ path, length, both? }], length }     what is welded along it, each side counted: an edge on one or both of its faces; a plate that lies
 *     flat along its longest side, or two of them; an end all round, once: its inside cannot be reached
 *   roundRuns(A, B) → the same for a weld all round B where it meets A, or null when it does not meet it all round
 *   meet(A, B)           do they touch anywhere, as a weld needs?
 */
import { add, mul, toLocal } from './geom.js';
import { outlineOf, tessellate } from './plate.js';
import { gapTo, edgeLine, touching, seams, lengthOf, pointAt, cutLine } from './hand-welds.js';

export const REACH = 2.5;   // mm: farther apart than this, no weld joins them
const LEAST = 8, isPlate = (P) => P.profile.kind === 'PL';
/** Is a point (model) on that part? A round or bent one cannot tell. */
export const on = (P, q) => { const g = gapTo(P, q); return g === null || g <= REACH; };
const at = (P, x, u, v) => add(add(add(P.frame.o, mul(P.frame.x, x)), mul(P.frame.u, u)), mul(P.frame.v, v + (P.voff || 0)));

/** The stretches of a line that lie on P. A quick look at five places first: most lines are nowhere near. */
function on5(line, P) {
  const L = lengthOf(line); if (L < 1 || ![0.02, 0.25, 0.5, 0.75, 0.98].some((k) => on(P, pointAt(line, L * k)))) return [];
  return touching(line, P, REACH).filter(([a, b]) => b - a >= Math.min(LEAST, L * 0.8)).map(([a, b]) => ({ path: b - a > L - 1 ? line : cutLine(line, a, b), length: b - a > L - 1 ? L : b - a }));
}
function plateOn(A, B) {
  const loop = outlineOf(B).pts, h = B.profile.t / 2, edge = [], flat = [];
  for (let i = 0; i < loop.length; i++) {
    const l = edgeLine(loop, i), [near, far] = [h, -h].map((v) => on5(l.map((q) => at(B, q[0], q[1], v)), A));
    if (near.length && far.length) edge.push(...near); else flat.push(...near, ...far);
  }
  return edge.length ? { how: 'edge', runs: edge } : flat.length ? { how: 'flat', runs: flat.sort((a, b) => b.length - a.length) } : null;
}
/** The end of a rolled piece that is on A all round, as one closed line. */
function endOn(A, B) {
  const o = B.profile.loops[0].map((q) => [q[0], q[1]]);
  for (const x of [0, B.length]) { const l = o.map(([u, v]) => at(B, x, u, v)); if (l.every((q) => on(A, q))) return { how: 'round', runs: [{ path: [...l, l[0]], length: B.profile.perimeter }] }; }
  return null;
}
const lineOn = (A, B, only) => { const l = seams(A, B, { tol: REACH, only }).filter((s) => !s.whole); return l.length ? { how: 'line', runs: l.map((s) => ({ path: s.path, length: s.length })) } : null; };

export function contactOf(A, B) {
  const pa = isPlate(A), pb = isPlate(B);
  if (pb) { const r = plateOn(A, B); if (r) return r; }
  if (pa) { const r = (pb ? null : endOn(A, B)) || plateOn(B, A); if (r) return r; }
  if (pb && !pa) { const r = endOn(B, A); if (r) return r; }
  return lineOn(A, B, B) || lineOn(A, B, A);
}
export function weldRuns(c, both = false) {
  const sum = (l) => l.reduce((s, r) => s + r.length, 0);
  if (c.how === 'edge') return { runs: c.runs.map((r) => ({ ...r, ...(both ? { both: true } : {}) })), length: sum(c.runs) * (both ? 2 : 1) };
  const runs = c.how === 'round' ? c.runs : c.runs.slice(0, both ? 2 : 1); return { runs, length: sum(runs) };
}
export function roundRuns(A, B) {
  if (!isPlate(B)) return endOn(A, B);
  const o = tessellate(outlineOf(B).pts, 6), h = B.profile.t / 2, c = plateOn(A, B);
  for (const v of [h, -h]) { const l = o.map((q) => at(B, q[0], q[1], v)); if (l.every((q) => on(A, q))) { const path = [...l, l[0]]; return { how: 'round', runs: [{ path, length: lengthOf(path) }] }; } }
  return c?.how === 'edge' ? { how: 'edge', runs: c.runs, length: 2 * c.runs.reduce((s, r) => s + r.length + B.profile.t, 0) } : null;
}
/** Points on the outside of a part, in the model: a plate's corners and the middles of its edges on both faces, a rolled piece's outline at five places along it. */
function spotsOn(P) {
  const pts = isPlate(P) ? tessellate(outlineOf(P).pts, 10).flatMap(([x, y], i, l) => { const [a, b] = l[(i + 1) % l.length]; return [[x, y], [(x + a) / 2, (y + b) / 2]]; }).flatMap(([x, y]) => [-1, 1].map((k) => [x, y, k * P.profile.t / 2])) : P.profile.loops[0].flatMap(([u, v]) => [0, 0.25, 0.5, 0.75, 1].map((k) => [k * P.length, u, v]));
  return pts.map((q) => at(P, ...q));
}
export const meet = (A, B) => spotsOn(B).some((q) => on(A, q)) || spotsOn(A).some((q) => on(B, q));
/** The most weld there can be between two pieces: both sides of every stretch where they touch and round its ends, else what goes round the smaller of them. */
export function mostWeld(A, B) {
  const c = [B, A].filter(isPlate).map((P) => plateOn(P === B ? A : B, P)).find(Boolean), round = (P) => (isPlate(P) ? 2 * (P.length + P.profile.b) * 2 : 2 * P.profile.perimeter + 4 * P.length);
  return c ? c.runs.reduce((s, r) => s + 2 * r.length + 2 * Math.max(...[A, B].filter(isPlate).map((P) => P.profile.t)), 0) : Math.min(round(A), round(B));
}
/** The line of a weld on the other face of plate B: where the second run of "both sides" is. */
export function otherFace(B, path) {
  if (!isPlate(B)) return null; const h = B.profile.t / 2, l = path.map((q) => toLocal(B.frame, q, B.voff || 0));
  return l.every((q) => Math.abs(Math.abs(q.v) - h) < 1) ? l.map((q) => at(B, q.x, q.u, -q.v)) : null;
}
