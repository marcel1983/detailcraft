/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — geometry only */
/**
 * cover/deck-refit.js — a steel deck when its slab is typed to another place or size (model.js updateRc). Pure: no DOM. Millimetres.
 *
 *   refitDeck(w, before, after) → w       before, after: the slab. One that only went to another place or was turned takes its deck along as if it had been dragged: start line, joints put by hand and outline. Of one that is another size
 *                                         the outline that a divided deck has of its own is cut again from the new slab by the same cuts. A whole deck has no outline of its own, and nothing of it is changed but the names of the lines that its pour stops are on, when the slab gets more corners or fewer (stop-rec.js).
 *                                         An outline that is not the slab cut by straight lines, or that would have nothing left, stays; then deck-supports.js says what is not right
 */
import { movedDeck, checkCover } from './cover-rec.js';
import { slabFace, wasUnder } from './deck.js';
import { refitStops } from './stop-rec.js';
import { areaOf } from './lay.js';

const NEAR = 1, r3 = (v) => Math.round(v * 1000) / 1000 + 0, sizeOf = (e) => JSON.stringify([e.L, e.B, e.outline ?? null]), seatOf = (e) => [e.x, e.y, e.rot || 0].join();
/** p of the one slab as the same point of the other. */
function carried(a, b) { const d = ((b.rot || 0) - (a.rot || 0)) * Math.PI / 180, c = Math.cos(d), s = Math.sin(d); return ([x, y, z = 0]) => [b.x + (x - a.x) * c - (y - a.y) * s, b.y + (x - a.x) * s + (y - a.y) * c, z]; }
const left = (P) => (P.reduce((n, p, i) => { const q = P[(i + 1) % P.length]; return n + p[0] * q[1] - q[0] * p[1]; }, 0) < 0 ? [...P].reverse() : P), side = ([p, q], x) => ((q[0] - p[0]) * (x[1] - p[1]) - (q[1] - p[1]) * (x[0] - p[0])) / (Math.hypot(q[0] - p[0], q[1] - p[1]) || 1);
/** The lines of a part that are no edge of the slab: where it was cut. */
function cutsOf(part, ring) {
  const E = ring.map((p, i) => [p, ring[(i + 1) % ring.length]]), on = (e, x) => { const l = Math.hypot(e[1][0] - e[0][0], e[1][1] - e[0][1]), k = ((x[0] - e[0][0]) * (e[1][0] - e[0][0]) + (x[1] - e[0][1]) * (e[1][1] - e[0][1])) / l; return Math.abs(side(e, x)) <= NEAR && k > -NEAR && k < l + NEAR; };
  return left(part).map((p, i, P) => [p, P[(i + 1) % P.length]]).filter(([p, q]) => { const m = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]; return !E.some((e) => on(e, m) && Math.abs(side(e, p)) <= NEAR && Math.abs(side(e, q)) <= NEAR); });
}
const within = (ring, cuts) => cuts.reduce((P, c) => P.flatMap((p, i) => { const q = P[(i + 1) % P.length], a = side(c, p), b = side(c, q); return [...(a >= 0 ? [p] : []), ...((a > 0 && b < 0) || (a < 0 && b > 0) ? [[p[0] + (q[0] - p[0]) * a / (a - b), p[1] + (q[1] - p[1]) * a / (a - b)]] : [])]; }), left(ring)).filter((p, i, P) => { const q = P[(i + P.length - 1) % P.length]; return Math.hypot(p[0] - q[0], p[1] - q[1]) > 0.5; });

export function refitDeck(w, before, after) {
  if (before?.kind !== 'slab' || after?.kind !== 'slab') return w; const sized = sizeOf(before) !== sizeOf(after); let at = before;
  if (sized ? w.outline && (before.rot || 0) !== (after.rot || 0) : seatOf(before) !== seatOf(after)) { at = { ...before, x: after.x, y: after.y, rot: after.rot, z: after.z, t: after.t }; w = movedDeck(w, before, at, carried(before, after)); }
  if (sized && w.deck?.stops) { const flat = (e) => { const F = slabFace(e, { deck: { dir: 0 } }); return F.ring.map(([a, b]) => [0, 1].map((k) => F.plane.u[k] * a + F.plane.s[k] * b)); }, stops = refitStops(w.deck.stops, flat(at), flat(after)); if (stops !== w.deck.stops) { const { stops: _, ...deck } = w.deck; w = { ...w, deck: stops.length ? { ...deck, stops } : deck }; } }
  if (!sized || !w.outline) return w;
  const was = slabFace(at, w).ring, cuts = cutsOf(w.outline, was), is = areaOf(w.outline); if (Math.abs(areaOf(within(was, cuts)) - is) > Math.max(1e4, is * 1e-4)) return w;
  const outline = within(slabFace(after, w).ring, cuts).map((p) => p.map(r3)); if (outline.length < 3) return w;
  const next = { ...w, outline }; next.was = wasUnder(after, next); return checkCover(next).ok ? next : w;
}