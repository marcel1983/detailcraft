/* SPDX-License-Identifier: Apache-2.0 */
/**
 * ref-snap.js — a point of a background (ref-view.js) beside one of the grids or the steel (snaps.js): which of the two is caught. No DOM.
 *
 *   refKinds(on) → the kinds of ref-index.js left by what a person has turned off; null when backgrounds are not caught at all (on.ref false)
 *   nearerCatch(hit, dh, ref, dr) → the one caught, or null      dh, dr: how far each is from the pointer, px
 * A point comes before a place anywhere on a line; of two points the nearer, the grid and the steel first when they are together.
 */
const OF = { end: 'end', point: 'end', cross: 'cross', center: 'mid', mid: 'mid', on: 'line' };
const loose = (h) => ['line', 'edge', 'on'].includes(h.kind);

export function refKinds(on = {}) { if (on.ref === false) return null; return Object.keys(OF).filter((k) => on[OF[k]] !== false); }
export function nearerCatch(hit, dh, ref, dr) {
  if (!hit || !ref) return hit || ref || null;
  if (hit.kind === 'along') return hit;   // a distance the person typed
  if (loose(hit) !== loose(ref)) return loose(hit) ? ref : hit;
  return dr < dh - 3 ? ref : hit;
}
