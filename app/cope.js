/* SPDX-License-Identifier: Apache-2.0 */
/**
 * cope.js — the inside corner of a cope. No DOM. Millimeters.
 *
 * A cope may carry `r`, the radius of its inside (re-entrant) corner: shops cut copes with a radius there rather than a
 * sharp notch. 0 or missing = a square corner, as before. `copedOutline` is the outline the shop drawings, the assembly
 * drawings and the NC file draw; `filletLoop` rounds the corners asked for and gives the loop with bulges, as plate outlines carry them (plate.js: [x, y, b], b = tan(included angle / 4), + counter-clockwise).
 *
 * A cope may also carry `depthIn`, its depth at the inside corner when that differs from `depth` (its depth at the part's end):
 * the cope's long cut then runs at an angle, as on a sloped beam coped level to a girder. Missing = the same depth (a level cut).
 */
export const COPE_R_MAX = 50;

/** The largest radius a cope of this length and depth can take. */
export const copeRMax = (c) => Math.min(COPE_R_MAX, c.length, c.depth, copeIn(c));

/** A cope's depth at its inside corner. */
export const copeIn = (c) => (c.depthIn > 0 ? c.depthIn : c.depth);
/** A cope's depth s mm in from the part's end (0 = at the end, c.length = at the inside corner). */
export const copeDepthAt = (c, s) => c.depth + (copeIn(c) - c.depth) * Math.max(0, Math.min(1, s / c.length));
/** True when the cope's long cut runs at an angle. */
export const copeSloped = (c) => Math.abs(copeIn(c) - c.depth) > 0.05;

/**
 * pts: a closed loop [[x, y]], radii: the same length, radius to round each corner with (0 = keep it sharp).
 * Each rounded corner P becomes two points, on its two edges, joined by an arc tangent to both.
 */
export function filletLoop(pts, radii) {
  const n = pts.length, out = [];
  for (let i = 0; i < n; i++) {
    const P = pts[i], r = radii?.[i] || 0;
    if (!(r > 0)) { out.push([P[0], P[1]]); continue; }
    const A = pts[(i + n - 1) % n], B = pts[(i + 1) % n];
    const d1 = unit([P[0] - A[0], P[1] - A[1]]), d2 = unit([B[0] - P[0], B[1] - P[1]]);
    if (!d1 || !d2) { out.push([P[0], P[1]]); continue; }
    const turn = Math.atan2(d1[0] * d2[1] - d1[1] * d2[0], d1[0] * d2[0] + d1[1] * d2[1]);   // signed, + counter-clockwise
    if (Math.abs(turn) < 1e-9) { out.push([P[0], P[1]]); continue; }
    const tdist = Math.min(r * Math.tan(Math.abs(turn) / 2), dist(A, P), dist(P, B));
    out.push([P[0] - d1[0] * tdist, P[1] - d1[1] * tdist, Math.tan(turn / 4)], [P[0] + d2[0] * tdist, P[1] + d2[1] * tdist]);
  }
  return out;
}

/**
 * A member's side with its copes notched, counter-clockwise from the lower left: the one outline the part drawing, the assembly drawing and the
 * NC file draw. L its length, lo and hi the heights of its two edges, copes its copes, x0(y) / x1(y) where the start's / the end's face is at
 * height y (square ends: 0 and L). A cope is measured from the square end; where that end is also cut at an angle, the notch starts where its
 * long cut meets the slanted face, and nothing is left of it when the face is past it. between: { start, end }: points of a face that is not a
 * straight line there, from the lower one up (a tube's saddle cut). → a loop with bulges.
 */
export function copedOutline(L, lo, hi, copes = [], x0 = () => 0, x1 = () => L, between = {}) {
  const pts = [], radii = [];
  const corner = (end, side) => {   // from the face, round the notch, to the edge
    const c = copes.find((q) => q.end === end && q.side === side), top = side === 'top', edge = top ? hi : lo, into = top ? -1 : 1;
    const face = end === 'start' ? x0 : x1, base = end === 'start' ? 0 : L, dir = end === 'start' ? 1 : -1, back = (y) => (face(y) - base) * dir;
    if (!c) return [[face(edge), edge, 0]];
    const at = (d, y) => [base + dir * d, edge + into * y, 0], over = (y) => back(edge + into * y) - c.length;
    const outer = over(0) >= 0, inner = over(copeIn(c)) >= 0;   // is the face past the cope's short cut, at the edge and at the inside corner?
    if (outer && inner) return [[face(edge), edge, 0]];
    const toEdge = outer ? [at(c.length, zero((y) => -over(y), 0, copeIn(c))), [face(edge), edge, 0]] : [at(c.length, 0)];
    if (inner) return [at(c.length, zero(over, 0, copeIn(c))), ...toEdge];
    const off = (d) => d - back(edge + into * copeDepthAt(c, d)), d = Math.abs(off(0)) < 1e-9 ? 0 : zero(off, Math.min(0, -off(0)), c.length);
    return [at(d, copeDepthAt(c, d)), [...at(c.length, copeIn(c)).slice(0, 2), c.r > 0 ? c.r : 0], ...toEdge];
  };
  const add = (list) => { for (const [x, y, r] of list) { pts.push([x, y]); radii.push(r || 0); } };
  add(corner('start', 'bottom')); add(corner('end', 'bottom').reverse());
  add(between.end || []);
  add(corner('end', 'top')); add(corner('start', 'top').reverse());
  add([...(between.start || [])].reverse());
  return filletLoop(pts, radii);
}
/** Where f, under 0 at a and over it at b, is 0. */
function zero(f, a, b) {
  for (let i = 0; i < 60; i++) { const m = (a + b) / 2; if (f(m) < 0) a = m; else b = m; }
  return Math.round((a + b) / 2 * 1e6) / 1e6;
}
/**
 * How far from the end `x` (its face there) a flange `t` thick starts: past the last place where the cope on its side cuts through it. A sloped
 * cope that starts within the flange leaves a loose sliver at the end: it goes too. One that ends within it stops cutting before its corner.
 */
export function pastCope(c, L, x, t) {
  if (!c || Math.max(c.depth, copeIn(c)) < t) return x;
  const s = copeIn(c) >= t ? c.length : c.length * (c.depth - t) / (c.depth - copeIn(c));
  return c.end === 'start' ? Math.max(s, x) : Math.min(L - s, x);
}

const dist = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
function unit(v) { const l = Math.hypot(v[0], v[1]); return l > 1e-12 ? [v[0] / l, v[1] / l] : null; }

/** The sections a cope can be asked for by hand: the part drawing, the NC file, the 3D view and the clash check cut them. An angle, a round tube or a cold-formed section is not coped. */
export const COPE_KINDS = Object.freeze(['I', 'C', 'RHS', 'T']);
