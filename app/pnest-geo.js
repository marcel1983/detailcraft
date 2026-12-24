/* SPDX-License-Identifier: Apache-2.0 */
/**
 * pnest-geo.js — the plane geometry of laying plates on sheets (pnest-fill.js). No DOM. Millimeters, degrees.
 *
 * A shape is { o: loop, i?: [loop], h?: [[x, y, d, run?, dir?]] } with loops as in plate.js ([x, y, bulge]), counter-clockwise. The steel is made into convex
 * polygons that cover it: an arc that bulges out is replaced by its tangents, one that goes in by its chords, so they are never smaller than the piece.
 *
 *   turnLoop(loop, a) → the loop turned by a degrees          boxOf(shape, a) → its exact box when turned { x0, y0, x1, y1 }
 *   chords(loop, fine) → the loop as short straight edges, its arcs no farther off than `fine`
 *   placed(shape, q) → { o, i, h } where q = { x, y, a } puts it on the sheet
 *   convexCover(shape, a, { openings }) → [flat [x0, y0, x1, y1, …]] convex, counter-clockwise; `openings`: leave the holes in it open when they are at least that wide
 *   ringPieces(outer, openings) → what lies around an outline within its box, as convex pieces (a remnant's missing corners)
 *   meet(a, b, d) → { n, vx, vy, nx, ny, c, x0, y0, x1, y1 } where b's origin may not be, a at 0,0: a ⊕ −b grown by d, never less
 */
import { arcOf, loopArea, loopBox, reverseLoop } from './plate.js';
import { slotLoop } from './slot.js';
import { earcut } from './usd/earcut.js';

/** The turn as numbers without dust at the quarter turns. */
export function dirOf(a) {
  const q = ((a % 360) + 360) % 360; if (q % 90 === 0) return [[1, 0], [0, 1], [-1, 0], [0, -1]][q / 90];
  const r = q * Math.PI / 180; return [Math.cos(r), Math.sin(r)];
}
export function turnLoop(loop, a, dx = 0, dy = 0) { const [c, s] = dirOf(a); return loop.map((p) => { const x = p[0] * c - p[1] * s + dx, y = p[0] * s + p[1] * c + dy; return p[2] ? [x, y, p[2]] : [x, y]; }); }
export const boxOf = (shape, a = 0) => loopBox(turnLoop(shape.o, a));
/** A hole of a shape as a loop; round ones too when `round`. */
export const holeLoop = ([x, y, d, run, dir]) => (run ? slotLoop({ x, y, d, slot: { run, a: dir || 0 } }) : [[x - d / 2, y, 1], [x + d / 2, y, 1]]);
export function placed(shape, q) {
  const [c, s] = dirOf(q.a || 0);
  return { o: turnLoop(shape.o, q.a || 0, q.x, q.y), i: (shape.i || []).map((l) => turnLoop(l, q.a || 0, q.x, q.y)), h: (shape.h || []).map(([x, y, d, run, dir]) => [x * c - y * s + q.x, x * s + y * c + q.y, d, ...(run ? [run, (dir || 0) + (q.a || 0)] : [])]) };
}

/** A loop as short straight edges, no point of an arc farther than `fine` from them. */
export function chords(loop, fine) {
  const out = []; loop.forEach((a, i) => { const b = loop[(i + 1) % loop.length], g = arcOf(a, b, a[2] || 0); out.push([a[0], a[1]]); if (!g) return; const n = Math.max(2, Math.ceil(Math.abs(g.sweep) / (2 * Math.acos(Math.max(0, 1 - fine / g.r))))); for (let k = 1; k < n; k++) { const t = g.a0 + g.sweep * k / n; out.push([g.c[0] + g.r * Math.cos(t), g.c[1] + g.r * Math.sin(t)]); } }); return out;
}
export const edges = (loop) => chords(loop, 0.01);
/** A loop with the steel on its left → a polygon that never cuts into the steel. An arc that goes in gets few chords: each one is one convex piece more. */
export function around(loop, tol = 0.3) {
  const out = [];
  loop.forEach((a, i) => {
    const b = loop[(i + 1) % loop.length], g = arcOf(a, b, a[2] || 0); out.push([a[0], a[1]]); if (!g) return;
    const all = Math.abs(g.sweep), step = 2 * Math.acos(g.sweep > 0 ? g.r / (g.r + tol) : Math.max(0, 1 - Math.max(tol, 0.02 * g.r) / g.r)), n = Math.max(g.sweep > 0 && all > 2 ? 2 : 1, Math.ceil(all / Math.min(Math.PI / 3, step) - 1e-9));
    if (g.sweep > 0) { const R = g.r / Math.cos(all / n / 2); for (let k = 0; k < n; k++) { const t = g.a0 + g.sweep * (k + 0.5) / n; out.push([g.c[0] + R * Math.cos(t), g.c[1] + R * Math.sin(t)]); } }
    else for (let k = 1; k < n; k++) { const t = g.a0 + g.sweep * k / n; out.push([g.c[0] + g.r * Math.cos(t), g.c[1] + g.r * Math.sin(t)]); }
  });
  return out;
}
const cross = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
const area = (p) => { let s = 0; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; s += a[0] * b[1] - b[0] * a[1]; } return s / 2; };

/** The polygon with small notches filled and points in a straight line dropped: more steel, never less. */
function plain(poly, small) {
  let p = poly.filter((q, i) => { const o = poly[(i + poly.length - 1) % poly.length]; return Math.hypot(q[0] - o[0], q[1] - o[1]) > 1e-6; });
  for (let again = true; again && p.length > 3;) {
    again = false;
    for (let i = 0; i < p.length && p.length > 3; i++) { const a = p[(i + p.length - 1) % p.length], b = p[i], c = p[(i + 1) % p.length], t = cross(a, b, c) / 2; if (t <= 1e-6 && -t <= small && !p.some((q) => q !== a && q !== b && q !== c && inside3(q, a, c, b))) { p.splice(i, 1); again = true; } }
  }
  return p;
}
/** Is q in the triangle a, b, c (its edges too)? */
const inside3 = (q, a, b, c) => { const s = [cross(a, b, q), cross(b, c, q), cross(c, a, q)]; return s.every((v) => v >= -1e-9) || s.every((v) => v <= 1e-9); };

export function hullOf(pts) {
  const p = [...pts].sort((a, b) => a[0] - b[0] || a[1] - b[1]), half = (l) => { const h = []; for (const q of l) { while (h.length > 1 && cross(h.at(-2), h.at(-1), q) <= 1e-9) h.pop(); h.push(q); } h.pop(); return h; };
  return p.length < 3 ? p : [...half(p), ...half([...p].reverse())];
}

/** outer counter-clockwise, holes clockwise → convex pieces that together are it, or null when the triangles do not add up to its area. */
export function convexPieces(outer, holes = []) {
  const pts = [outer, ...holes].flat(), at = []; let n = outer.length; for (const h of holes) { at.push(n); n += h.length; }
  const tri = earcut(pts.flat(), at), all = area(outer) + holes.reduce((s, h) => s + area(h), 0), list = []; let sum = 0;
  for (let i = 0; i < tri.length; i += 3) { let t = [tri[i], tri[i + 1], tri[i + 2]]; const c = cross(pts[t[0]], pts[t[1]], pts[t[2]]); if (c < 0) t = [t[0], t[2], t[1]]; sum += Math.abs(c) / 2; if (Math.abs(c) > 1e-9) list.push(t); }
  if (!(all > 0) || Math.abs(sum - all) > 1e-6 * all + 1e-3) return null;
  // two pieces with a common edge become one while that stays convex
  const edge = new Map(), key = (a, b) => a * n + b, put = (p) => p.forEach((a, i) => edge.set(key(a, p[(i + 1) % p.length]), p)), dead = new Set(); list.forEach(put);
  for (const t of list.map((p) => [...p])) for (let i = 0; i < 3; i++) {
    const a = t[i], b = t[(i + 1) % 3], p = edge.get(key(a, b)), q = edge.get(key(b, a)); if (!p || !q || p === q || dead.has(p) || dead.has(q)) continue;
    const pi = p.indexOf(b), qi = q.indexOf(a), one = [...p.slice(pi), ...p.slice(0, pi)], two = [...q.slice(qi), ...q.slice(0, qi)];   // one: b … a, two: a … b
    const m = [...one, ...two.slice(1, -1)], ok = [one.length - 1, 0].every((k) => cross(pts[m[(k + m.length - 1) % m.length]], pts[m[k]], pts[m[(k + 1) % m.length]]) >= -1e-9); if (!ok || new Set(m).size < m.length) continue;
    dead.add(p); dead.add(q); list.splice(list.indexOf(p), 1); list.splice(list.indexOf(q), 1); list.push(m); put(m);
  }
  return list.map((p) => p.map((i) => pts[i]));
}
const flat = (p) => p.flat();

export function convexCover(shape, a = 0, { openings = 0 } = {}) {
  const o = turnLoop(shape.o, a), A = Math.abs(loopArea(o)), b = loopBox(o), tol = Math.min(1, Math.max(0.3, Math.hypot(b.x1 - b.x0, b.y1 - b.y0) * 0.001)), outer = plain(around(o, tol), A * 0.0005);
  const open = openings > 0 ? [...(shape.i || []), ...(shape.h || []).map(holeLoop)].filter((l) => { const q = loopBox(l); return Math.min(q.x1 - q.x0, q.y1 - q.y0) >= openings; }).map((l) => around(turnLoop(reverseLoop(l), a), tol)).filter((l) => area(l) < 0) : [];
  const got = convexPieces(outer, open) || (open.length ? convexPieces(outer) : null);
  return (got || [hullOf(outer)]).map(flat);   // an outline too strange for the triangles: its hull, which covers it
}

export function ringPieces(outer, openings = [], more = 50) {
  const b = loopBox(outer), out = [[b.x0 - more, b.y0 - more], [b.x1 + more, b.y0 - more], [b.x1 + more, b.y1 + more], [b.x0 - more, b.y1 + more]], free = around(reverseLoop(outer), 0.3), got = convexPieces(out, [free]);
  if (!got) return null;
  const more1 = openings.map((l) => convexPieces(around(l, 0.3))); return more1.some((x) => !x) ? null : [...got, ...more1.flat()].map(flat);
}

/** The convex polygons a and −b added, the edges in the order of their angle. */
function sum(a, b) {
  const low = (p, sg) => { let k = 0; for (let i = 2; i < p.length; i += 2) if (sg * p[i + 1] < sg * p[k + 1] || (p[i + 1] === p[k + 1] && sg * p[i] < sg * p[k])) k = i; return k; };
  const n = a.length / 2, m = b.length / 2, i0 = low(a, 1) / 2, j0 = low(b, -1) / 2, out = []; let i = 0, j = 0;
  const A = (k) => { const q = ((i0 + k) % n) * 2; return [a[q], a[q + 1]]; }, B = (k) => { const q = ((j0 + k) % m) * 2; return [-b[q], -b[q + 1]]; };
  while (i < n || j < m) {
    const p = A(i), q = B(j); out.push([p[0] + q[0], p[1] + q[1]]); const p1 = A(i + 1), q1 = B(j + 1), c = (p1[0] - p[0]) * (q1[1] - q[1]) - (p1[1] - p[1]) * (q1[0] - q[0]);
    if (j >= m || (i < n && c > 0)) i++; else if (i >= n || c < 0) j++; else { i++; j++; }
  }
  return out;
}
const WIDE = Math.PI / 3;
export function meet(a, b, d) {
  let p = sum(a, b); p = p.filter((q, i) => { const o = p[(i + p.length - 1) % p.length]; return Math.hypot(q[0] - o[0], q[1] - o[1]) > 1e-9; });
  const N = p.length, ang = p.map((q, i) => { const r = p[(i + 1) % N]; return Math.atan2(r[1] - q[1], r[0] - q[0]) - Math.PI / 2; }), out = [];
  for (let i = 0; i < N; i++) {   // round each corner by tangents: at least d away everywhere
    let t0 = ang[(i + N - 1) % N], turn = ang[i] - t0; while (turn < -1e-9) turn += 2 * Math.PI; while (turn >= 2 * Math.PI - 1e-9) turn -= 2 * Math.PI; if (turn < 1e-9 || !(d > 0)) { if (turn >= 1e-9) out.push(p[i]); continue; }
    const k = Math.max(1, Math.ceil(turn / WIDE - 1e-9)), R = d / Math.cos(turn / k / 2); for (let j = 0; j < k; j++) { const t = t0 + turn * (j + 0.5) / k; out.push([p[i][0] + R * Math.cos(t), p[i][1] + R * Math.sin(t)]); }
  }
  const n = out.length, r = { n, vx: new Float64Array(n), vy: new Float64Array(n), nx: new Float64Array(n), ny: new Float64Array(n), c: new Float64Array(n), x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity };
  out.forEach(([x, y], i) => { const [x2, y2] = out[(i + 1) % n], l = Math.hypot(x2 - x, y2 - y) || 1; r.vx[i] = x; r.vy[i] = y; r.nx[i] = (y2 - y) / l; r.ny[i] = -(x2 - x) / l; r.c[i] = r.nx[i] * x + r.ny[i] * y; r.x0 = Math.min(r.x0, x); r.x1 = Math.max(r.x1, x); r.y0 = Math.min(r.y0, y); r.y1 = Math.max(r.y1, y); });
  return r;
}

/** The angles (degrees) worth trying for a shape: by the rule 'none' | '180' | '90' | 'any'; along: it must lie along the sheet. Ones that give the same outline are left out. */
export function anglesOf(shape, turn, along = false) {
  let list = turn === 'none' ? [0] : turn === '180' || along ? [0, 180] : [0, 90, 180, 270];
  if (turn === 'any' && !along) {
    const h = hullOf(around(shape.o)), sides = h.map((a, i) => { const b = h[(i + 1) % h.length]; return { l: Math.hypot(b[0] - a[0], b[1] - a[1]), t: Math.atan2(b[1] - a[1], b[0] - a[0]) * 180 / Math.PI }; }).filter((q) => q.l > 0.15 * Math.sqrt(area(h))).sort((a, b) => b.l - a.l || a.t - b.t), base = [0];
    for (const q of sides) { const t = Math.round((((-q.t) % 90) + 90) % 90 * 1e4) / 1e4 % 90; if (base.length < 5 && !base.some((b) => Math.min(Math.abs(b - t), 90 - Math.abs(b - t)) < 0.5)) base.push(t); }
    list = base.flatMap((t) => [0, 90, 180, 270].map((k) => Math.round((t + k) * 1e4) / 1e4));
  }
  const seen = new Set();
  return list.filter((a) => { const k = formAt(shape, a); if (seen.has(k)) return false; seen.add(k); return true; });
}
/** What a shape looks like turned by a, wherever it is and whichever corner comes first. */
function formAt(shape, a) {
  const b = boxOf(shape, a), say = (l) => { const p = turnLoop(l, a, -b.x0, -b.y0).map((q) => [Math.round(q[0] * 10), Math.round(q[1] * 10), Math.round((q[2] || 0) * 1e3)].map((v) => v + 0).join()); let k = 0; p.forEach((s, i) => { if (s < p[k]) k = i; }); return [...p.slice(k), ...p.slice(0, k)].join(';'); };
  return [say(shape.o), ...(shape.i || []).map(say).sort()].join('|');
}
