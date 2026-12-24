// SPDX-License-Identifier: Apache-2.0
/**
 * rail-free.js: what stands where a railing of a stair wants to be: the plates and bolts of the stair's joints, the posts, braces and rods of its landings. Host-free. Millimetres, model coordinates.
 *
 *   box(c, axes, half) → a box: its middle, three unit axes, half its size along each          boxOf(part, prof) → the box round a straight part
 *   touch(A, B, room)  → true when two boxes are nearer than `room` (separating axes)
 *   stepRoom(kit, G, f)  → (a, z, r) → true when a circle there, in the flight's own plan and height, is clear of its treads, their carriers and riser plates
 *   inTheWay(G, prof)  → { any, hit(box, skip) → true when a joint's part, a bolt, a post, a brace or a rod is there }
 *   throughRails(kit, G)  tells which rails run through a post, a brace or a rod of a landing
 */
import { seat, add, sub, mul, dot, cross, unit, UP } from './stair-joint-kit.js';

export const box = (c, ax, h) => ({ c, ax, h, r: Math.hypot(...h) });
export function boxOf(p, prof) {
  const q = prof(p.profileName); if (!q) return null; const s = seat(p);
  return box(mul(add(p.start, p.end), 0.5), [s.x, s.u, s.v], [s.L / 2, q.width / 2, q.depth / 2]);
}
export function touch(A, B, room = 0) {
  const d = sub(B.c, A.c); if (Math.hypot(...d) > A.r + B.r + room) return false;
  const apart = (n) => { const l = Math.hypot(...n); if (l < 1e-6) return false; const k = mul(n, 1 / l), reach = (q) => q.ax.reduce((a, x, i) => a + Math.abs(dot(x, k)) * q.h[i], 0); return Math.abs(dot(d, k)) > reach(A) + reach(B) + room; };
  return ![...A.ax, ...B.ax, ...A.ax.flatMap((a) => B.ax.map((b) => cross(a, b)))].some(apart);
}
export function stepRoom(kit, G, f) {
  const { rec } = kit, t = rec.tread, g = G.going, deep = t.kind === 'pan' ? t.fill + t.t : t.kind === 'grating' ? t.barDepth : t.t, A = t.carry === 'angle' ? kit.prof(t.angle) : null, under = deep + (A ? A.depth : t.carry === 'bolt' ? t.endH : 0), boxes = [];
  for (const w of G.steps) {
    if (w.flight !== f.id) continue; boxes.push([w.front, w.back, w.top - under, w.top]); if (t.kind === 'folded') boxes.push([w.front, w.front + t.t + 8, w.top - t.fold, w.top]);
    if (t.riser === 'closed' && w.j < f.risers) { const n = w.j * g, r1 = Math.min(w.back, n + t.nosing); boxes.push([t.kind === 'plate' ? r1 - t.t - 2 : Math.min(n, r1) - 2, r1 + 1, w.top - deep, w.top + f.riser]); }
  }
  return (a, z, r) => !boxes.some(([p, q, z0, z1]) => a > p - r && a < q + r && z > z0 - r && z < z1 + r);
}
/** The shank, the head and the nut of a bolt or an anchor, as one box. */
function boltBox(b) {
  const a = -0.64 * b.d, x = unit(b.axis), u = unit(cross(Math.abs(x[2]) > 0.9 ? [1, 0, 0] : UP, x)), v = cross(x, u);
  return box(add(b.head, mul(x, (a + b.length) / 2)), [x, u, v], [(b.length - a) / 2, 0.9 * b.d, 0.9 * b.d]);
}
const HELD = /(post|rod)[A-D]$|brace[A-Z]\d$/;
export function inTheWay(G, prof) {
  const joints = new Set((G.joints || []).flatMap((j) => j.parts)), list = [];
  for (const p of G.parts) if (joints.has(p.key) || HELD.test(p.key)) { const b = boxOf(p, prof); if (b) list.push({ key: p.key, b }); }
  for (const b of G.bolts) list.push({ key: null, b: boltBox(b) });
  return { any: list.length > 0, hit: (B, skip = null) => list.some((q) => q.key !== skip && touch(B, q.b, 2)) };
}

const STRETCH = /^r((?:(?:S\d+)?[fl]\d+|T\d+)(?:left|right|inner|outer|near|far|side|L|R)|o\d+[NFLR])/, WHAT = { post: 'rail-through-post', rod: 'rail-through-rod', brace: 'rail-through-brace' };
export function throughRails(kit, G) {
  const held = []; for (const l of G.landings) for (const p of G.parts) if (p.group === l.group && HELD.test(p.key)) { const b = boxOf(p, kit.prof); if (b) held.push({ b, land: l.n, what: WHAT[/post|rod|brace/.exec(p.key)[0]] }); }
  if (!held.length) return;
  const told = new Set(); for (const p of G.parts) {
    const at = STRETCH.exec(p.key)?.[1]; if (!at || !String(p.group).startsWith('rail-')) continue;
    const pts = p.line?.pts || [p.start, p.end], q = kit.prof(p.profileName); if (!q) continue;
    for (let i = 0; i + 1 < pts.length; i++) { const b = boxOf({ ...p, start: pts[i], end: pts[i + 1] }, kit.prof); if (!b || Math.hypot(...sub(pts[i + 1], pts[i])) < 1) continue; for (const h of held) if (touch(b, h.b, -0.5)) { told.add(at); kit.say(h.what, { at, land: h.land }); } }
  }
  G.problems = G.problems.filter((p) => p.code !== 'rail-post-hit' || !told.has(p.fills.at));   // one word for one place
}
