/* SPDX-License-Identifier: Apache-2.0 */
/**
 * nc-carve.js — cuts of any shape (block-cut.js) on the outlines of a part's faces for its NC file. No DOM. Millimeters.
 *
 * Each wall of the section is a flat plate of its thickness, with the outline nc-shape.js gives it (on a round tube: the tube unrolled, nc-tube.js). The
 * cuts are taken out of it as solids (step-solid.js) and what is left is read from its outside face, lines as lines and arcs as arcs. An edge that leans
 * through the wall is written where the steel goes farthest, with its angle after the radius (DSTV NC 7th edition, p. 14), as a plate's slanted end is.
 *
 *   carveWall({ pts, inner, prep }, F, t, tools) → { pts, inner, prep, lean } or { why: a key of nc.why.* }
 *       F      { O, X, Y }: where (0, 0) of the outline is in the part's [x, u, v], and the ways of its x and y, on the wall's face; out: +1 when X × Y points out of the steel
 *       t      [z0, z1] the wall along X × Y      tools(S) → [facets] what is taken away
 *   'carve-part'   a cut that stops inside the wall's thickness      'carve-two'   what is left of the wall is in two pieces, or nothing is
 *   'carve-round'  a round edge that leans      'carve-solid'  the outline could not be made
 */
import { Surfaces, prism, subtract } from './step-solid.js';
import { brep } from './step-brep.js';
import { sub, mul, dot, cross } from './geom.js';

const DEG = 180 / Math.PI, NEAR = 0.02;
export function carveWall({ pts, inner = [], prep = new Map() }, F, [z0, z1], tools) {
  const S = new Surfaces(), Z = cross(F.X, F.Y), zOut = F.out > 0 ? z1 : z0, zIn = F.out > 0 ? z0 : z1, T = z1 - z0; let body, B;
  try {
    body = prism(S, [pts, ...inner], { O: F.O, X: F.X, Y: F.Y, Z }, z0, z1);
    for (const tool of tools(S)) body = subtract(body, tool);
    if (!body.length) return { why: 'carve-two' };
    B = brep(S, body);
  } catch { return { why: 'carve-solid' }; }
  if (B.solids.length !== 1) return { why: 'carve-two' };
  for (const f of B.solids[0].faces) for (const l of f.loops) for (const q of l) if (typeof q.e === 'number') q.e = B.edges[q.e];
  const at = (p) => { const g = sub(p, F.O); return [dot(g, F.X), dot(g, F.Y), dot(g, Z)]; }, flat = [], sides = [];
  for (const f of B.solids[0].faces) {
    if (f.surf.k !== 'plane') { if (f.surf.k !== 'cyl') return { why: 'carve-round' }; const k = Math.abs(dot(f.surf.a, Z)); if (k > 0.9999) continue; return { why: k < 1e-4 ? 'carve-part' : 'carve-round' }; }
    const n = mul(f.surf.n, f.out ? 1 : -1), z = dot(n, Z);
    if (Math.abs(z) > 0.9999) { const h = at(B.verts[f.loops[0][0].e.a])[2]; if (Math.abs(h - z0) > NEAR && Math.abs(h - z1) > NEAR) return { why: 'carve-part' }; if (Math.abs(h - zOut) < NEAR) flat.push(f); } else sides.push({ f, n: [dot(n, F.X), dot(n, F.Y), z * (F.out > 0 ? 1 : -1)], v: f.loops.flat().flatMap(({ e }) => [B.verts[e.a], B.verts[e.b]]).map(at) });
  }
  if (flat.length !== 1) return { why: 'carve-two' };
  if (sides.some((s) => { const h = s.v.map((q) => q[2]); return Math.min(...h) > z0 + NEAR || Math.max(...h) < z1 - NEAR; })) return { why: 'carve-part' };
  const loops = flat[0].loops.map((l) => l.flatMap(({ e, fwd }) => edge(B, e, fwd, at, Z))); if (loops.some((l) => l.some((q) => !q))) return { why: 'carve-round' };
  const ccw = loops.map((l, i) => { const a = l.reduce((s, p, k) => { const q = l[(k + 1) % l.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0); return i === 0 === a > 0 ? l : rev(l); });
  // an edge whose side leans: where the steel goes farthest, and its angle
  const lean = new Map(); let far = 0;
  const out = ccw.map((l, li) => {
    const n = l.length, move = l.map((a, i) => {
      const b = l[(i + 1) % n]; if (a[2]) return 0;
      const s = sides.find((q) => { const d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, m = [(b[1] - a[1]) / d, -(b[0] - a[0]) / d], h = Math.hypot(q.n[0], q.n[1]); return (q.n[0] * m[0] + q.n[1] * m[1]) / h > 0.9999 && [a, b].every((p) => q.v.some((w) => Math.abs(w[2] - zOut) < NEAR && Math.hypot(w[0] - p[0], w[1] - p[1]) < NEAR)); });
      if (!s) return NaN;
      const k = s.n[2] / Math.hypot(s.n[0], s.n[1]); if (Math.abs(k) < 1e-4) return 0;   // over 0: the side looks outward, the face seen is the shorter one
      if (li === 0) lean.set(i, [Math.atan(k) * DEG, 0]); else lean.set(-1, 1);
      return k > 0 ? k * T : 0;
    });
    if (move.some(Number.isNaN)) return null;
    far += move.filter((v) => v > 0).length; return move.some((v) => v > 0) ? grown(l, move) : l;
  });
  if (out.some((l) => !l)) return { why: 'carve-round' };
  if (lean.has(-1)) return { why: 'carve-hole' };   // the angle goes after the points of an outer contour only
  // the bevels the outline had: kept with the edges that are still there
  const kept = new Map(lean);
  for (const [i, v] of prep) { const a = pts[i], b = pts[(i + 1) % pts.length]; let found = false; out[0].forEach((p, k) => { const q = out[0][(k + 1) % out[0].length], on = (w) => Math.abs((b[0] - a[0]) * (w[1] - a[1]) - (b[1] - a[1]) * (w[0] - a[0])) / Math.hypot(b[0] - a[0], b[1] - a[1]) < NEAR; if (on(p) && on(q) && !kept.has(k)) { kept.set(k, v); found = true; } }); if (!found) continue; }
  return { pts: out[0], inner: out.slice(1).map((l) => l), prep: kept, lean: lean.size };
}
const rev = (l) => { const n = l.length; return l.map((_, j) => { const p = l[(n - j) % n], k = l[(n - j - 1) % n][2] || 0; return k ? [p[0], p[1], -k] : [p[0], p[1]]; }); };
/** An edge of the outside face as points with bulges, from where the loop meets it on; null for one that is no line nor arc of a circle seen square. */
function edge(B, e, fwd, at, Z) {
  const [p, q] = (fwd ? [e.a, e.b] : [e.b, e.a]).map((i) => at(B.verts[i]));
  if (e.k === 'line') return [[p[0], p[1]]];
  if (e.k !== 'circle' || Math.abs(dot(e.n, Z)) < 0.9999) return [null];
  const c = at(e.c), up = dot(e.n, Z) > 0 === fwd ? 1 : -1, a0 = Math.atan2(p[1] - c[1], p[0] - c[0]); let sw = e.a === e.b ? 2 * Math.PI : (Math.atan2(q[1] - c[1], q[0] - c[0]) - a0) * up; while (sw <= 1e-9) sw += 2 * Math.PI;
  const n = sw > Math.PI * 1.0001 ? 2 : 1, k = up * Math.tan(sw / n / 4);
  return Array.from({ length: n }, (_, i) => { const a = a0 + up * sw * i / n; return i ? [c[0] + e.r * Math.cos(a), c[1] + e.r * Math.sin(a), k] : [p[0], p[1], k]; });
}
/** A loop with its straight edges moved out by so much each; an arc keeps its place, so none may be next to an edge that moves. */
function grown(l, by) {
  const n = l.length, line = (i) => { const a = l[i], b = l[(i + 1) % n], d = Math.hypot(b[0] - a[0], b[1] - a[1]), m = [(b[1] - a[1]) / d, -(b[0] - a[0]) / d]; return { m, c: m[0] * a[0] + m[1] * a[1] + by[i] }; };
  const out = [];
  for (let i = 0; i < n; i++) {
    const j = (i + n - 1) % n; if (!by[i] && !by[j]) { out.push(l[i]); continue; }
    if (l[i][2] || l[j][2]) return null;
    const A = line(j), C = line(i), k = A.m[0] * C.m[1] - A.m[1] * C.m[0];
    out.push(Math.abs(k) < 1e-6 ? [l[i][0] + C.m[0] * by[i], l[i][1] + C.m[1] * by[i]] : [(A.c * C.m[1] - C.c * A.m[1]) / k, (A.m[0] * C.c - C.m[0] * A.c) / k]);
  }
  return out;
}
