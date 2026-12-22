/* SPDX-License-Identifier: Apache-2.0 */
/**
 * net-weight.js — what a part weighs with its holes, copes, end cuts and cutouts taken off. No DOM.
 *
 *   netWeight(part) → kg     the part's gross weight (build.js) less what removed(part) says
 *   removed(part) → { holes, copes, ends, slots } kg      what is taken off, by kind (slots only when there are any)
 *   netAssemblies(built, marks) → Map(main part id → kg)     each assembly's parts added up, and its shop studs, as in its gross weight (marks.js)
 * Which of the two weights the lists and the drawings' part list show is the drawing style's `weights` (dim-style.js weightCols).
 *
 * The gross weight is the section's published mass per meter times the length between the part's two farthest points; what is taken off
 * is worked out from the shape, times the steel's density:
 *   holes   the hole's area (a slot's too) times the steel the drill meets (both walls of a tube when it goes through both), and a
 *           countersink's cone; a hole a cope or a cutout has already taken away is not taken off twice
 *   ends    the wedge between a square end and the cut one, over the whole section: exact for a plane cut, by strips for a saddle cut
 *   copes   the notch as the drawings have it, sloped and rounded, through the whole width of the section at each height
 *   slots   the walls a tube's slots take away (part-cuts.js)
 *   cutouts and the outline of a shaped plate are in its gross weight already (plate.js outlineArea)
 * Not taken off: the bevels of groove welds. Not put on: weld metal and bolts (fasteners.js has those).
 * A rolled part is taken as it is cut, along its center line (curve.js straight); a bent plate as its flat piece.
 */
import { STEEL_DENSITY, holeSpot, missesSteel } from './profiles.js';
import { endX } from './geom.js';
import { straight } from './curve.js';
import { elevationOutline } from './end-cut.js';
import { tessellate, inPolygon } from './plate.js';
import { shopStuds } from './studs.js';
import { coneDepth } from './prep.js';
import { slotsOf, inSlot, removedVolume } from './part-cuts.js';

const GAUSS = [[-Math.sqrt(0.6), 5 / 9], [0, 8 / 9], [Math.sqrt(0.6), 5 / 9]];   // three points: exact to the fifth power
/** Where a level line crosses closed loops of [a, b] points, sorted: at height b, the values of a. */
function crossings(loops, b) {
  const out = [];
  for (const l of loops) for (let i = 0; i < l.length; i++) {
    const p = l[i], q = l[(i + 1) % l.length];
    if ((p[1] > b) !== (q[1] > b)) out.push(p[0] + (q[0] - p[0]) * (b - p[1]) / (q[1] - p[1]));
  }
  return out.sort((x, y) => x - y);
}
/** The sum of f(u, v) over the inside of a section's loops: bands between the loops' own corners, so straight-sided pieces are exact. */
function overSection(loops, f, steps = 1) {
  const vs = [...new Set(loops.flatMap((l) => l.map((p) => Math.round(p[1] * 1e6) / 1e6)))].sort((a, b) => a - b);
  let sum = 0;
  for (let k = 1; k < vs.length; k++) for (let s = 0; s < steps; s++) {
    const h = (vs[k] - vs[k - 1]) / steps, mid = vs[k - 1] + h * (s + 0.5);
    if (!(h > 1e-9)) continue;
    for (const [gv, wv] of GAUSS) {
      const v = mid + gv * h / 2, xs = crossings(loops, v);
      for (let i = 0; i + 1 < xs.length; i += 2) for (const [gu, wu] of GAUSS) sum += wv * h / 2 * wu * (xs[i + 1] - xs[i]) / 2 * f((xs[i] + xs[i + 1]) / 2 + gu * (xs[i + 1] - xs[i]) / 2, v);
    }
  }
  return sum;
}
const chord = (loop, v) => { const xs = crossings([loop], v); let s = 0; for (let i = 0; i + 1 < xs.length; i += 2) s += xs[i + 1] - xs[i]; return s; };

const KEPT = new WeakMap();   // a part build() keeps from one edit to the next keeps its answer (its holes, cuts and section are the same)
export function removed(part) {
  const had = KEPT.get(part);
  if (had) return had;
  const p = straight(part), k = p.profile, rho = (k.density || STEEL_DENSITY) * 1e-9, out = { holes: 0, copes: 0, ends: 0 };
  const plate = k.kind === 'PL', copes = (p.cuts || []).filter((c) => c.kind === 'cope'), slots = slotsOf(p);
  // the steel a hole must be in to be taken off: a shaped plate's face, a coped member's side
  const face = p.outline ? [p.outline.pts, ...(p.outline.inner || [])].map((l) => tessellate(l, 3)) : null;
  const side = !plate && copes.length ? tessellate(elevationOutline(p).loop, 3) : null;
  for (const h of p.holes || []) {
    if (missesSteel(k, h, !!p.outline)) continue;   // a face this section does not have, or past its side: nothing is drilled (build.js says so)
    const at = holeSpot(k, h);
    if (face ? !inPolygon([h.x, h.y], face[0]) || face.slice(1).some((l) => inPolygon([h.x, h.y], l)) : h.x <= endX(p, 'start', at.u, at.v) || h.x >= endX(p, 'end', at.u, at.v)) continue;
    if (side && !inPolygon([h.x, at.v], side)) continue;
    if (slots.length && inSlot(p, h.x, h.face === 'web' ? (h.wall || 1) * k.width / 2.02 : at.u, h.face === 'web' ? at.v : (h.face === 'top' ? 1 : -1) * k.depth / 2.02)) continue;   // in a slot: gone already
    let vol = (Math.PI * h.d * h.d / 4 + (h.slot ? h.slot.run * h.d : 0)) * at.steel;
    if (h.cone && h.cone.D > h.d) { const c = Math.min(coneDepth(h.d, h.cone), at.steel); vol += Math.PI * c * (h.cone.D * h.cone.D + h.cone.D * h.d + h.d * h.d) / 12 - Math.PI * h.d * h.d / 4 * c; }
    out.holes += vol * rho;
  }
  if (!p.outline && p.endCuts) {
    const saddle = !!(p.endCuts.start?.saddle || p.endCuts.end?.saddle);
    if (saddle || p.endCuts.start || p.endCuts.end) out.ends = rho * overSection(k.loops, (u, v) => endX(p, 'start', u, v) + p.length - endX(p, 'end', u, v), saddle ? 4 : 1);
  }
  if (side) {
    const bare = tessellate(elevationOutline({ ...p, cuts: [] }).loop, 3), hs = [...new Set([...side, ...bare].map((q) => q[1]))];
    const bands = k.loops.map((l) => { const own = l.map((q) => q[1]), lo = Math.min(...own), hi = Math.max(...own); return [l, hs.filter((v) => v > lo && v < hi)]; });
    // the section's own corners and the notch's are both where the sum is cut into bands: a flat loop at each of the notch's heights adds them, with no area
    const marks = [...new Set(bands.flatMap(([, v]) => v))].map((v) => [[0, v], [0, v]]);
    out.copes = rho * overSection([...k.loops, ...marks], (u, v) => Math.max(0, chord(bare, v) - chord(side, v)));
  }
  if (slots.length) out.slots = rho * removedVolume(p);
  KEPT.set(part, out);
  return out;
}
export function netWeight(part) { const r = removed(part); return Math.max(0, part.weight - r.holes - r.copes - r.ends - (r.slots || 0)); }

export function netAssemblies(built, marks) {
  const out = new Map();
  for (const [id, main] of marks.asmOf) { const p = built.byId.get(id); if (p) out.set(main, (out.get(main) || 0) + netWeight(p)); }
  for (const id of out.keys()) { const q = shopStuds(built, id); if (q) out.set(id, out.get(id) + q.at.length * q.weight); }
  return out;
}
