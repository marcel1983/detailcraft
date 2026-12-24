/* SPDX-License-Identifier: Apache-2.0 */
/**
 * shell-part.js — a formed plate (shell.js) as a member of the model and as a built part. No DOM. Millimeters.
 *   shellMember(m, t) sets what follows from its shape (profile, position), throws what is wrong in words      sayShell(bad) → those words
 *   shapePart(made, rec, f)     build.js: the part gets its pattern as its outline, the plane that touches it as its frame, and
 *                               shell (shell.js), shellFrame (the member's frame, where the shape is)
 *   formedAt(part, x, u, v)     a point of the flat pattern (v out of the middle of the thickness) where it is on the formed plate, in the model
 *   shellForm(part, tol) → { sig, maps }     the same for the same piece of steel, however it lies; its mirror image is another one
 *   mirrorShell(rec)            the record of the mirror image, u turned over
 *   shellGap(part, w, near) → how far w is from the steel (0 in it), mm      shellCenter(part) → its center of gravity in the model
 *   closesOnItself(part)        one plate all the way round: its own two edges meet in a seam
 *   shellLines(part) → the lines a weld can follow      nearFlat(V, [u, v, z]) → { x, y, v }: where on the pattern a point is
 */
import { t as say } from './i18n.js';
import { cleanShell, shellOf } from './shell.js';
import { worldMesh } from './shell-mesh.js';
import { plateName } from './profiles.js';
import { canonicalPlate, arcOf, tessellate } from './plate.js';
import { add, sub, mul, dot, cross, norm, len, toWorld, toLocal, frame } from './geom.js';
import { lenText } from './dim-style.js';

export const MAX_SHELLS = 500;
const one = (v) => String(Math.round(v * 10) / 10), two = (v) => String(Math.round(v * 100) / 100);
/** What is wrong with a shape, in words that say what to do. */
export const sayShell = (b) => say('shell.err.' + b.code, { ...b, ...(b.min !== undefined ? { min: lenText(b.min) } : {}), ...(b.keep !== undefined ? { keep: lenText(b.keep) } : {}), ...(b.is !== undefined ? { is: two(b.is), lim: two(b.lim) } : {}), ...(b.r !== undefined ? { r: one(b.r) } : {}) });

/** The member of a formed plate: its record cleaned, its section after its pattern. t: the plate's thickness. */
export function shellMember(m, t) {
  const rec = cleanShell(m.shell); if (!rec) throw new Error(say('shell.err.record'));
  const V = shellOf(rec, len(sub(m.end, m.start)), t); if (V.bad) throw new Error(sayShell(V.bad));
  for (const k of ['outline', 'curve', 'bends', 'preps', 'camber', 'studs', 'builtup', 'role']) delete m[k];
  m.shell = rec; m.position = 'middle'; m.profile = plateName(t, V.w); m.cuts = []; m.holes = [];
}
/** build.js: what the formed plate gives its part. */
export function shapePart(made, rec, f) {
  const V = shellOf(rec, f.len, made.profile.t); if (V.bad) return V.bad;
  const dir = (d) => add(add(mul(f.u, d[0]), mul(f.v, d[1])), mul(f.x, d[2])), F = V.frame, o = toWorld(f, F.o[2], F.o[0], F.o[1]);
  Object.assign(made, { shell: V, shellFrame: f, outline: V.outline, length: V.L, frame: { o, x: dir(F.x), u: dir(F.u), v: dir(F.v), len: V.L }, voff: 0, start: o, endCuts: null, holes: [], cuts: [] });
  made.end = add(o, mul(made.frame.x, V.L)); return null;
}
export const formedAt = (part, x, u, v = 0) => { const p = part.shell.at(x, u, v); return toWorld(part.shellFrame, p[2], p[0], p[1]); };
export const shellCenter = (part) => toWorld(part.shellFrame, part.shell.c[2], part.shell.c[0], part.shell.c[1]);
/** Is it one plate rolled or folded all the way round, so that its own two edges meet? */
export const closesOnItself = (part) => { const r = part?.shell?.rec; return r?.kind === 'cone' && r.to - r.from > 359.99; };
/** The way out of the plate at a point of its pattern, in the model. */
export function formedNormal(part, x, u) { const q = part.shell.find(x, u), n = part.shell.normal(q.s, q.f), f = part.shellFrame; return add(add(mul(f.u, n[0]), mul(f.v, n[1])), mul(f.x, n[2])); }

// ---- the same piece? ----
const BEVELS = { A: 'bev0', B: 'bev1', 0: 'bev', 1: 'bev' };
/** The middle of each edge of the pattern that has a bevel, as canonicalPlate takes prepared edges. */
function bevelEdges(V) {
  const out = []; for (const tag of ['A', 'B', '0', '1']) { const b = V.rec[BEVELS[tag]]; if (!b) continue; const at = V.flat(...(tag === 'A' ? [V.n / 2, 0] : tag === 'B' ? [V.n / 2, 1] : [tag === '0' ? 0 : V.n, 0.5])); out.push({ at, text: [b.a, b.face].join('/'), side: b.side === 'out' ? 1 : b.side === 'in' ? -1 : 0 }); }
  return out;
}
const FORMS = new WeakMap();
export function shellForm(p, tol) {
  const V = p.shell, had = FORMS.get(V); if (had && had.tol === tol) return had;
  const C = canonicalPlate(V.outline, [], tol, bevelEdges(V)), q = (v) => Math.round(Math.round(v * 1000) / 1000 / tol) + 0;
  // places on the edge of the pattern, and where they are once it is formed
  const ring = V.ring, spots = []; ring.forEach((a, i) => { const b = ring[(i + 1) % ring.length], g = arcOf(a, b, a[2] || 0); for (const k of ring.length > 24 ? [0] : [0, 0.25, 0.5, 0.75]) { const xy = g ? [g.c[0] + g.r * Math.cos(g.a0 + g.sweep * k), g.c[1] + g.r * Math.sin(g.a0 + g.sweep * k)] : [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]; spots.push({ xy, p: V.at(xy[0], xy[1]) }); } });
  let sig = null, maps = [];
  for (const m of C.maps) {
    const l = spots.map((s) => ({ c: m.at(s.xy[0], s.xy[1]).map(q), p: s.p })).sort((a, b) => a.c[0] - b.c[0] || a.c[1] - b.c[1]).map((s) => s.p), far = (f) => l.reduce((b, p) => (f(p) > f(b) + 0.6 * tol ? p : b), l[0]);
    const a = l[0], b = far((p) => len(sub(p, a))), w = norm(sub(b, a)), off = (p) => { const d = sub(p, a); return len(sub(d, mul(w, dot(d, w)))); }, c = far(off), n = len(cross(w, sub(c, a))) > tol ? norm(cross(w, sub(c, a))) : [0, 0, 0];
    const text = l.map((p) => [q(len(sub(p, a))), q(len(sub(p, b))), q(dot(sub(p, a), n))].join()).join(';');
    if (sig === null || text < sig) { sig = text; maps = [m]; } else if (text === sig) maps.push(m);
  }
  const out = { tol, sig: C.sig + '#formed#' + sig, maps }; FORMS.set(V, out); return out;
}

/** The mirror image, u turned over (the member's frame is right-handed again after a mirror when v goes along and u does not). */
export function mirrorShell(rec) {
  const a = (d) => 180 - d;
  if (rec.kind === 'cone') return cleanShell({ ...rec, ...(rec.off ? { off: [-rec.off[0], rec.off[1]] } : {}), from: a(rec.to), to: a(rec.from), ...(rec.cut0 ? { cut0: { ...rec.cut0, dir: a(rec.cut0.dir) } } : {}), ...(rec.cut1 ? { cut1: { ...rec.cut1, dir: a(rec.cut1.dir) } } : {}), ...(rec.ops ? { ops: rec.ops.map((o) => ({ ...o, at: a(o.at) })) } : {}) });
  if (rec.kind === 'twist') return cleanShell({ ...rec, turn: -rec.turn });
  if (rec.kind === 'helix') return cleanShell({ ...rec, from: a(rec.from), to: a(rec.to) });
  const e = ([u, v, z]) => [u, -v, -z]; return cleanShell({ ...rec, e0: e(rec.e0), e1: e(rec.e1) });
}

/** The distance from a point of the model to the steel: 0 inside or on it. near: farther than that is Infinity. */
const BOXES = new WeakMap();
export function shellGap(part, w, near = Infinity) {
  const m = worldMesh(part); let B = BOXES.get(m), best = Infinity, inside = 0;
  if (!B) { B = m.faces.map((f) => [0, 1, 2].flatMap((k) => { const l = f.v.map((i) => m.P[i][k]); return [Math.min(...l), Math.max(...l)]; })); BOXES.set(m, B); }
  for (let j = 0; j < m.faces.length; j++) {
    const b = B[j], dx = Math.max(b[0] - w[0], w[0] - b[1], 0), dy = Math.max(b[2] - w[1], w[1] - b[3], 0), dz = Math.max(b[4] - w[2], w[2] - b[5], 0), lim = Math.min(best, near) + 1e-9; if (dx * dx + dy * dy + dz * dz > lim * lim) continue;
    const f = m.faces[j], a = m.P[f.v[0]], h = dot(sub(w, a), f.n), q = sub(w, mul(f.n, h)); let isIn = true, e = Infinity;
    f.v.forEach((i, k0) => { const p = m.P[i], r = m.P[f.v[(k0 + 1) % f.v.length]], d = sub(r, p); if (dot(cross(d, sub(q, p)), f.n) < 0) isIn = false; const k = Math.max(0, Math.min(1, dot(sub(w, p), d) / (dot(d, d) || 1))); e = Math.min(e, len(sub(w, add(p, mul(d, k))))); });
    const g = isIn ? Math.abs(h) : e; if (g < best - 1e-9) { best = g; inside = isIn ? h : 1; }
  }
  return inside <= 0 ? (best === Infinity ? Infinity : 0) : best;
}
/** The lines of it a weld can follow, in the frame of its member [x, u, v]: its edges and its openings, on the outer ('A+') and the inner face ('A-'). */
export function shellLines(part) {
  const V = part.shell; if (V.bad) return []; const { s0, s1 } = V.edges, out = [], lerp = (a, b, k) => a + (b - a) * k, to = (p) => [p[2], p[0], p[1]], N = 96;
  const along = (P, tag, whole = false) => { for (const v of [V.t / 2, -V.t / 2]) out.push({ tag: tag + (v > 0 ? '+' : '-'), ...(whole ? { whole: true } : {}), line: P.map((p) => to(V.at(p[0], p[1], v))) }); };
  for (const [tag, f, a, b] of [['A', 0, s0.sA, s1.sA], ['B', 1, s0.sB, s1.sB]]) along(Array.from({ length: N + 1 }, (_, i) => V.flat(lerp(a, b, i / N), f)), tag);
  for (const [tag, e] of [['0', s0], ['1', s1]]) { const p = V.flat(e.sA, 0), q = V.flat(e.sB, 1), n = V.flatWays && e.sA === e.sB ? 1 : N; along(Array.from({ length: n + 1 }, (_, i) => [lerp(p[0], q[0], i / n), lerp(p[1], q[1], i / n)]), tag); }
  for (const o of V.ops) { const l = tessellate(o.loop, 5), k = Math.ceil(l.length / 150), p = l.filter((_, i) => i % k === 0); along([...p, p[0]], 'op', true); }
  return out;
}
/** Points on one face of it, put on its other face; null when they are on neither. */
export function otherFace(part, pts) {
  const V = part.shell; if (V.bad) return null; const out = [];
  for (const q of pts) { const xy = nearFlat(V, [q[1], q[2], q[0]]); if (!xy || Math.abs(Math.abs(xy.v) - V.t / 2) > 1) return null; const p = V.at(xy.x, xy.y, -Math.sign(xy.v) * V.t / 2); out.push([p[2], p[0], p[1]]); }
  return out;
}
/** Where a point of the member's frame [u, v, z] is on the pattern, and how far out of the middle of the plate: looked for ruling by ruling, then between them. */
export function nearFlat(V, Q) {
  const off = (s) => { const a = V.mid(s, 0), b = V.mid(s, 1), d = sub(b, a), f = Math.max(0, Math.min(1, dot(sub(Q, a), d) / dot(d, d))), h = sub(Q, add(a, mul(d, f))); return { s, f, d: len(h) }; };
  let best = null; const n = V.n, step = Math.max(1, n / 180); for (let s = 0; s <= n + 1e-9; s += step) { const q = off(Math.min(s, n)); if (!best || q.d < best.d) best = q; }
  let lo = Math.max(0, best.s - step), hi = Math.min(n, best.s + step); for (let i = 0; i < 40; i++) { const a = lo + (hi - lo) * 0.382, b = lo + (hi - lo) * 0.618; if (off(a).d < off(b).d) hi = b; else lo = a; }
  const q = off((lo + hi) / 2), N = V.normal(q.s, q.f), [x, y] = V.flat(q.s, q.f); return { x, y, s: q.s, f: q.f, v: dot(sub(Q, V.mid(q.s, q.f)), N), d: q.d };
}
/** The local point of the model in a formed plate's own frame [u, v, z], as shell.js takes it. */
export const inShell = (part, w) => { const l = toLocal(part.shellFrame, w); return [l.u, l.v, l.x]; };
export const shellFrameOf = (m) => frame(m.start, m.end, m.rotation);
