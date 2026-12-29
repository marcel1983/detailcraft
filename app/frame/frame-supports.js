/* SPDX-License-Identifier: Apache-2.0 */
/**
 * frame-supports.js — the supports a person puts on a member, at its start, its end or any place of it: what each kind holds, and the list of them. DOM-free. mm.
 *
 *   A support of the project: { at: [x, y, z], fix: [6 × held], on: { member, end } | { member, a }, k? }      a: mm from the member's start, measured as the place of a load on it
 *   KINDS = ['fixed', 'pinned', 'slideX', 'slideY', 'slideZ', 'free']
 *   fixOf(kind, along) → [6 × held]         along: 0, 1, 2 when the member runs along X, Y or Z there, else −1
 *       pinned holds the three movements and lets it turn, but not about the member's own length: a straight member on pins alone would spin, and no frame does. Where it runs askew of
 *       X, Y and Z there is no direction of the model to hold, so it turns freely there too (turnsFree)
 *       a slide is a pin that moves along that direction; free holds nothing: at the foot of a column it takes away the base the rules give it
 *   kindOf(fix, along) → one of KINDS, or 'own'         turnsFree(kind, along) → is that said?
 *   samePlace(a, b) → are the two on the same place of the same member?
 *   putSupport(list, s) → the list with s in it, in place of what was there          DOF: names of the six, for the words
 */
export const KINDS = Object.freeze(['fixed', 'pinned', 'slideX', 'slideY', 'slideZ', 'free']), DOF = Object.freeze(['X', 'Y', 'Z', 'rX', 'rY', 'rZ']);
export const NEAR = 2;      // mm: closer than this two of them are one, as in the frame (analysis.js SPLIT_TOL)

export function fixOf(kind, along = -1) {
  if (kind === 'fixed') return [true, true, true, true, true, true];
  if (kind === 'free') return [false, false, false, false, false, false];
  const slide = ['slideX', 'slideY', 'slideZ'].indexOf(kind);
  return [0, 1, 2, 3, 4, 5].map((i) => (i < 3 ? i !== slide : i - 3 === along));
}
/** The direction a line runs along: 0, 1, 2 for X, Y, Z (a tenth of a degree), else −1. */
export function alongOf(a, b) { const d = [0, 1, 2].map((i) => Math.abs(b[i] - a[i])), L = Math.hypot(...d); return L > 0 ? d.findIndex((v) => v > L * 0.9999985) : -1; }
export function kindOf(fix, along = -1) {
  const same = (k) => fixOf(k, along).every((v, i) => v === !!fix[i]);
  return KINDS.find(same) || 'own';
}
export const turnsFree = (kind, along) => along < 0 && (kind === 'pinned' || kind.startsWith('slide'));

export function samePlace(a, b) {
  if (!a?.on || !b?.on || a.on.member !== b.on.member) return false;
  return a.on.end !== undefined || b.on.end !== undefined ? a.on.end === b.on.end : Math.abs(a.on.a - b.on.a) <= NEAR;
}
export function putSupport(list, s) {
  const i = list.findIndex((q) => samePlace(q, s) || (Math.hypot(...[0, 1, 2].map((k) => q.at[k] - s.at[k])) <= 1 && (!q.on || !s.on || q.on.end !== undefined || s.on.end !== undefined)));
  return i < 0 ? [...list, s] : list.map((q, k) => (k === i ? s : q));
}
