/* SPDX-License-Identifier: Apache-2.0 */
/**
 * analysis-left.js — members that a person left out of the analysis (state.analysis.leave), for analysis.js frameOf. The frame is worked out with all the members first, so nothing is
 * supposed anew because one is missing (a column that stood on one that is left out gets no base): then those members go, with what is theirs. No DOM. mm, N.
 *
 * What goes with a member: its stiffness, its weight, the loads put on it, its share of a total load, its base and the supports put on it. A load or a support at a joint stays while
 * another member of the frame is still at that joint, and goes when none is.
 *
 *   leftOf(leave, state, drawn) → { out: Set(ids), gone: [ids] } | null       gone: ids that name no member of the model: they do nothing, and are told
 *   whole(members, parts) → the members and their pieces as they were, before cut
 *   cut(all, left, lists) → Set(nodes that stay)       takes the members out of lists = { members, parts, bent, nodes, inner } and numbers the pieces again
 *   forceOf(load, piece, at) → [X, Y, Z] of a load of the frame; at: Map(node id → { p })            weightOf(all, out, sections, materials) → N of the members that are out
 *   leftIn(frame, ids) → is one of these members left out of this frame?
 */
import { axesOf, G_ACC } from './frame/frame-model.js';

export function leftOf(leave, state, drawn) {
  if (!leave?.length) return null;
  const has = new Set(state.members.map((m) => m.id)), on = new Set(drawn.map((d) => d.m.id));
  return { out: new Set(leave.filter((id) => on.has(id))), gone: leave.filter((id) => !has.has(id)) };
}
export const whole = (members, parts) => ({ members: [...members], parts: new Map([...parts].map(([id, l]) => [id, l.map((q) => ({ ...q }))])) });
/** The nodes that a member of the frame still reaches. */
export const reached = (members, out) => new Set(members.filter((m) => !out.has(m.from.part)).flatMap((m) => [m.i, m.j]));

export function cut(out, used, { members, parts, bent, nodes, inner }) {
  const to = new Map(), stay = members.filter((m, k) => !out.has(m.from.part) && to.set(k, to.size));
  members.splice(0, members.length, ...stay);
  for (const id of out) { parts.delete(id); bent.delete(id); }
  for (const l of parts.values()) for (const q of l) q.k = to.get(q.k);
  for (const l of [nodes, inner]) l.splice(0, l.length, ...l.filter((n) => used.has(n.id)));
}

export function forceOf(l, piece, at) {
  if (l.type === 'node') return l.F.slice(0, 3);
  const size = l.type === 'point' ? l.P : (l.w + (l.w2 ?? l.w)) / 2 * (l.b - l.a), k = ['X', 'Y', 'Z'].indexOf(l.dir); if (k >= 0) return [0, 1, 2].map((i) => (i === k ? size : 0));
  const ax = axesOf(at.get(piece.i).p, at.get(piece.j).p, piece.roll)[{ x: 'ex', y: 'ey', z: 'ez' }[l.dir]]; return ax.map((v) => v * size);
}
export function weightOf(all, out, sections, materials) {
  let w = 0; for (const id of out) for (const q of all.parts.get(id) || []) { const m = all.members[q.k]; w += sections.get(m.section).A * 1e-9 * materials.get(m.material).rho * G_ACC * (q.s1 - q.s0); } return w;
}
export const leftIn = (frame, ids) => !!frame?.left && ids.some((id) => frame.left.members.includes(id));
