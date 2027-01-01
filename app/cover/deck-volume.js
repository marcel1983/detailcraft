/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — geometry only */
/**
 * cover/deck-volume.js — the concrete of a slab on steel deck: the slab without what lies under the sheets of its deck. No DOM, no words. Millimetres in, mm³ out.
 *
 *   decksUnder(state, el) → [{ id, plane, ring, holes, start, shape, low, clip }]      the decks of this slab, from the records alone: no steel is needed, for their direction and their start line are kept
 *        ring    where the deck is, in its own u and s (deck.js slabFace), its overhangs in it        low    the average width of a low rib (deck.js lowOf), or null: not known
 *        clip    it does not reach all of the slab, so its ribs end at its ring and the concrete beside it is solid
 *   slabPieces(el, decks) → { pieces, ribs, unknown, deep }      the convex pieces of the slab (rc/volume.js)       ribs: mm³ that were taken out
 *        unknown, deep    ids of decks whose low rib nobody gave, and of those as deep as the slab: under them it is counted solid, and who lists it has to say so
 *        Without a deck the pieces are those of concrete-volume.js, to the last digit. This is also the place to ask when sheets and ribs are in the clash test.
 *   sectionsOf(shape, low) → [[[u, h], …], …]      what of the depth of one sheet has no concrete, in convex parts
 *
 * The slab is cut in two layers, over the top of the deck and beside its ribs, and only the lower one is cut by them: a floor with many openings is then done in half the time.
 * Of a deck whose widths of rib are rounded from its printed volume the average alone counts, and the slant of its sides is that of the drawing (shapes.js shapeProfile).
 */
import { prism, box, cutAway, common, volumeOf } from '../rc/volume.js';
import { elementPieces, ringPieces } from '../concrete-volume.js';
import { shapeOf, shapeWith, shapeProfile } from './shapes.js';
import { outlineWith, areaOf } from './lay.js';
import { slabFace, lowOf } from './deck.js';
import { holesOf } from './cover-rec.js';

const E = 1e-6, MOST = 200, span = (P, k) => { const v = P.map((p) => p[k]); return [Math.min(...v), Math.max(...v)]; };

export function decksUnder(state, el) {
  const out = []; if (el?.kind !== 'slab') return out;
  for (const w of state.covers || []) {
    if (w.kind !== 'deck' || w.on?.slab !== el.id) continue; const F = slabFace(el, w), shape = shapeWith(shapeOf(w.shape, state.coverShapes), w.wide); if (!F || !shape?.cover || !(shape.depth > 0)) continue;
    const ring = outlineWith(w.outline || F.ring, w.over), [u0, u1] = span(ring, 0), start = typeof w.start === 'number' ? w.start : w.start === 'right' ? u1 : w.start === 'middle' ? (u0 + u1) / 2 : u0;
    out.push({ id: w.id, plane: F.plane, ring, holes: holesOf(w).map(({ u, s, w: a, h }) => [u, s, a, h]), start, shape, low: lowOf(w, shape), clip: !!w.outline || Object.values(w.over || {}).some((v) => v < 0) });
  }
  return out;
}

const cuts = new Map();
export function sectionsOf(shape, low) {
  const key = JSON.stringify([shape.form, shape.cover, shape.pitch, shape.depth, shape.top, shape.base, shape.lapped, shape.sideLap, shape.legs, low]), had = cuts.get(key); if (had) return had;
  const W = shape.cover, P = shapeProfile(shape.top === undefined && low ? { ...shape, low } : shape).pts, foot = Math.min(...P.map((p) => p[1])), out = [];
  if (shape.form === 'deck') { for (let i = 0; i + 3 < P.length; i++) { const Q = P.slice(i, i + 4).map(([u, h]) => [u, h - foot]); if (Q[0][1] < E && Q[3][1] < E && Q[1][1] > E && Q[2][1] > E) out.push(Q); } }   // one body for a rib
  else {   // whatever way its folds go: from one of its corners to the next, what lies under the lowest fold, and between the second and the third …
    const at = [...new Set([0, W, ...P.map((p) => p[0]).filter((x) => x > E && x < W - E)])].sort((a, b) => a - b), L = P.slice(1).flatMap((b, i) => { const a = P[i], [p, q] = a[0] < b[0] ? [a, b] : [b, a]; return q[0] - p[0] < E ? [] : [{ p, q, y: (x) => p[1] + (q[1] - p[1]) * (x - p[0]) / (q[0] - p[0]) - foot }]; });
    for (let i = 1; i < at.length; i++) {
      const a = at[i - 1], b = at[i], m = (a + b) / 2; if (b - a < 0.01) continue; const H = [() => 0, ...L.filter((l) => l.p[0] < m && l.q[0] > m).map((l) => l.y).sort((f, g) => f(m) - g(m))];
      for (let k = 0; k + 1 < H.length; k += 2) { const Q = [[a, H[k](a)], [b, H[k](b)], [b, H[k + 1](b)], [a, H[k + 1](a)]].filter((p, j, q) => { const r = q[(j + 3) % 4]; return Math.hypot(p[0] - r[0], p[1] - r[1]) > 0.01; }); if (Q.length > 2 && areaOf(Q) > 0.01) out.push(Q); }
    }
  }
  if (cuts.size > MOST) cuts.clear(); cuts.set(key, out); return out;
}

/** What has no concrete under the sheets of one deck: along the ribs, as far as its ring. */
function voidsOf({ plane: { o, u, s }, ring, holes, start, shape, low, clip }) {
  const W = shape.cover, [u0, u1] = span(ring, 0), [s0, s1] = span(ring, 1), n = [0, 1, 2].map((k) => u[(k + 1) % 3] * s[(k + 2) % 3] - u[(k + 2) % 3] * s[(k + 1) % 3]), at = (a, b) => [0, 1, 2].map((k) => o[k] + u[k] * a + s[k] * b), more = clip ? 0 : 1, out = [], parts = sectionsOf(shape, low);
  const inside = clip && ringPieces(ring).map((pts) => prism({ o: [0, 1, 2].map((k) => o[k] + n[k] * shape.depth / 2), u, v: s, w: n, width: shape.depth + 2, pts })), gone = holes.map(([a, b, w, h]) => box({ o: at(a, b).map((v, k) => v - n[k]), ex: u, ey: s, ez: n, size: [w, h, shape.depth + 2] }));
  for (let k = Math.floor((u0 - start) / W - E); start + k * W < u1; k++) for (const Q of parts) {
    const c = start + k * W, [a, b] = span(Q, 0); if (c + b <= u0 || c + a >= u1) continue;
    let P = [prism({ o: at(c, (s0 + s1) / 2), u, v: n, w: s, width: s1 - s0 + 2 * more, pts: Q })]; if (inside) P = P.flatMap((p) => inside.map((r) => common(p, r)).filter(Boolean)); for (const g of gone) P = cutAway(P, g); out.push(...P);
  }
  return out;
}

const kept = new Map();
export function slabPieces(el, decks = []) {
  if (!decks.length) return { pieces: elementPieces(el), ribs: 0, unknown: [], deep: [] };
  const key = JSON.stringify([el, decks]), had = kept.get(key); if (had) return had;
  const deep = decks.filter((d) => d.shape.depth > el.t - E).map((d) => d.id), known = (d) => d.low !== null && d.low !== undefined, unknown = decks.filter((d) => !known(d) && !deep.includes(d.id)).map((d) => d.id), use = decks.filter((d) => known(d) && !deep.includes(d.id)), whole = elementPieces(el); let pieces = whole, ribs = 0;
  if (use.length) {
    const h = Math.max(...use.map((d) => d.shape.depth)); let low = elementPieces({ ...el, z: el.z - el.t + h, t: h }); for (const d of use) for (const v of voidsOf(d)) low = cutAway(low, v);
    pieces = [...elementPieces({ ...el, t: el.t - h }), ...low]; ribs = Math.max(0, volumeOf(whole) - volumeOf(pieces));
  }
  const out = { pieces, ribs, unknown, deep }; if (kept.size >= MOST) kept.clear(); kept.set(key, out); return out;
}
