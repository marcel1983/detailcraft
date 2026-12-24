/* SPDX-License-Identifier: Apache-2.0 */
/**
 * own-check.js — can the steel of a joint made with a connection of the user's be there? What own-make.js asks before it gives it out. No DOM. Millimeters.
 * bodies: Map(role or piece → { id, profile, frame, voff, length, outline?, cuts? }), the members cut as this joint cuts them.
 *
 *   bodySolids(bodies)                       Map(key → { S: its solid (clash.js), boxes: [the boxes its section is made of] })
 *   copeFault(cuts, B)                       null or { code, … }: longer than the beam, or nothing left between two
 *   copedAway(B, hole)                       is the place of a hole in steel that a cope takes away?
 *   boltFault(solids, axis, spots, ways)     what a bolt runs into beside what it holds: { key } or null. ways: [[from, to] …] along the axis, where it runs with no listed steel
 *   nutFault(solids, axis, at, d, sides)     the body in the way of the head or the nut, or null. sides: [[along, ±1] …], where the steel ends and which way is out
 *   inside(solids, pairs)                    [[key, key]]: those of `pairs` that are in the same space
 *   twiceRun(runs)                           is any stretch of these weld lines ({ path }) there twice?
 */
import { add, sub, mul, dot, len } from './geom.js';
import { copeDepthAt } from './cope.js';
import { solids, straightSolid, obbOverlap, overlapOf, depthIn } from './clash.js';

const IN = 1;   // mm: less than this in one another is touching
/** The boxes a section is made of: flanges, web, the walls of a tube. Round the fillets too, so nothing that meets the section is missed. */
function boxesOf(B, S) {
  const p = B.profile, w = p.width / 2, h = p.depth / 2, all = [[-w, w, -h, h]]; let l = all;
  if (p.kind === 'I') { const r = p.r || 0, q = p.tw / 2 + r; l = [[-w, w, h - p.tf, h], [-w, w, -h, p.tf - h], [-p.tw / 2, p.tw / 2, -h, h], [-q, q, h - p.tf - r, h], [-q, q, -h, p.tf + r - h]]; }
  else if (p.kind === 'RHS') { const t = 2 * p.t; l = [[-w, w, h - t, h], [-w, w, -h, t - h], [-w, t - w, -h, h], [w - t, w, -h, h]]; }
  if (l === all) return [S.box];
  const c = S.box.c;
  return l.map(([a, b, d, e]) => ({ c: add(c, add(mul(B.frame.u, (a + b) / 2), mul(B.frame.v, (d + e) / 2))), ax: [B.frame.x, B.frame.u, B.frame.v], h: [B.length / 2, (b - a) / 2, (e - d) / 2] }));
}
export function bodySolids(bodies) {
  const out = new Map(), parts = [...bodies].map(([key, B]) => ({ ...B, key, voff: B.voff || 0, cuts: B.cuts || [] }));
  for (const p of parts) { const S = p.curve ? straightSolid(p) : solids({ footings: [] }, { parts: [p] })[0]; if (S) out.set(p.key, { S, boxes: p.curve || p.bends || p.shell ? [S.box] : boxesOf(p, S) }); }   // a rolled member as its joints take it: straight there
  return out;
}

export function copeFault(cuts, B) {
  for (const c of cuts) if (c.length >= B.length - 1) return { code: 'cope-long', value: c.length, need: B.length };
  const left = B.profile.depth - cuts.reduce((s, c) => s + c.depth, 0); return cuts.length > 1 && left < 1 ? { code: 'cope-both', value: cuts.reduce((s, c) => s + c.depth, 0) } : null;
}

/** Is the place of a hole in steel that a cope takes away? */
export const copedAway = (B, h) => (B.cuts || []).some((c) => {
  const s = c.end === 'start' ? h.x : B.length - h.x, up = c.side === 'top' ? 1 : -1; if (s >= c.length) return false;
  return h.face === 'web' ? up * h.y > B.profile.depth / 2 - copeDepthAt(c, s) : h.face === c.side;
});

const boxHas = (b, p, more) => { const d = sub(p, b.c); return b.h.every((h, i) => Math.abs(dot(d, b.ax[i])) <= h + more); };
const steelAt = (solids_, p, deep) => { for (const [key, { S }] of solids_) if (boxHas(S.box, p, 0) && depthIn(S, p) > deep) return key; return null; };
export function boltFault(solids_, axis, at, ways) {
  for (const [a, b] of ways) { const L = b - a, n = Math.min(400, Math.ceil(L / 2)); for (let i = 0; i < n; i++) { const key = steelAt(solids_, at(a + (i + 0.5) * L / n), 0.05); if (key) return { key }; } }
  return null;
}
export function nutFault(solids_, axis, at, d, sides) {
  const u = Math.abs(axis[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0], q = sub(u, mul(axis, dot(u, axis))), a = mul(q, 1 / len(q)), b = [axis[1] * a[2] - axis[2] * a[1], axis[2] * a[0] - axis[0] * a[2], axis[0] * a[1] - axis[1] * a[0]];
  for (const [end, way] of sides) for (const up of [0.15, 0.6]) for (let i = 0; i < 12; i++) {
    const c = i * Math.PI / 6, p = add(at(end + way * up * d), add(mul(a, 0.85 * d * Math.cos(c)), mul(b, 0.85 * d * Math.sin(c)))), key = steelAt(solids_, p, 0.3); if (key) return key;
  }
  return null;
}

export function inside(solids_, pairs) {
  return pairs.filter(([a, b]) => {
    const A = solids_.get(a), B = solids_.get(b);
    return A && B && obbOverlap(A.S.box, B.S.box, IN) && A.boxes.some((p) => B.boxes.some((q) => obbOverlap(p, q, IN))) && !!overlapOf(A.S, B.S, IN);
  });
}

export function twiceRun(runs) {
  const seg = runs.flatMap(({ path }) => path.slice(1).map((q, i) => [path[i], q])).filter(([a, b]) => len(sub(b, a)) > 1);
  return seg.some(([a, b], i) => seg.slice(i + 1).some(([c, d]) => {
    const L = len(sub(b, a)), x = mul(sub(b, a), 1 / L), off = (p) => { const v = sub(p, a), s = dot(v, x); return [s, len(sub(v, mul(x, s)))]; }, [s0, e0] = off(c), [s1, e1] = off(d);
    return e0 < 1 && e1 < 1 && Math.min(L, Math.max(s0, s1)) - Math.max(0, Math.min(s0, s1)) > 3;
  }));
}
