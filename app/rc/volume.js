/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — geometry only */
/**
 * volume.js — how much concrete there is where bodies run into each other: each place is counted once. No DOM, no words. Millimetres in, mm³ out.
 *
 *   box({ o, ex, ey, ez, size })      → a convex piece { faces: [[corner, …]], planes: [[n, d]], lo, hi }      o: a corner; ex, ey, ez: its three directions, each of length 1
 *   prism({ o, u, v, w, width, pts }) → a convex piece: pts [[along u, along v]] round, `width` across along w, half to each side of o (the solids of rc/placed.js)
 *   cutAway(pieces, piece)            → the convex pieces that are left of `pieces` once the place of `piece` is taken out of them. Exact: a piece is split by the planes of the other
 *   common(piece, by)                 → the part of a piece that is inside another, or null
 *   volumeOf(pieces)                  → mm³
 *   solid({ body, holes })            → the convex pieces of a body (as box takes it) without its holes
 *   shares([{ id, pieces }])          → Map(id → { gross, net })      the list says who keeps a place that several share: the first one. The nets add up to the volume of all of them together,
 *                                       whatever the order; the order only says to whom each place is given
 * A piece under SLIVER is dropped: elements turned by a small angle leave such crumbs.
 */
export const SLIVER = 1000;   // mm³: 1 cm³
const EPS = 1e-3;             // mm: nearer to a plane than this is on it
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const neg = (a) => [-a[0], -a[1], -a[2]];

function piece(faces, planes) {
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (const f of faces) for (const p of f) for (let k = 0; k < 3; k++) { if (p[k] < lo[k]) lo[k] = p[k]; if (p[k] > hi[k]) hi[k] = p[k]; }
  return { faces, planes, lo, hi };
}

export function box({ o, ex, ey, ez, size: [a, b, c] }) {
  const at = (i, j, k) => [0, 1, 2].map((q) => o[q] + ex[q] * a * i + ey[q] * b * j + ez[q] * c * k), P = (i, j, k) => at(i, j, k);
  const faces = [[P(0, 0, 0), P(0, 1, 0), P(1, 1, 0), P(1, 0, 0)], [P(0, 0, 1), P(1, 0, 1), P(1, 1, 1), P(0, 1, 1)], [P(0, 0, 0), P(1, 0, 0), P(1, 0, 1), P(0, 0, 1)], [P(0, 1, 0), P(0, 1, 1), P(1, 1, 1), P(1, 1, 0)], [P(0, 0, 0), P(0, 0, 1), P(0, 1, 1), P(0, 1, 0)], [P(1, 0, 0), P(1, 1, 0), P(1, 1, 1), P(1, 0, 1)]];
  const p0 = P(0, 0, 0), p1 = P(1, 1, 1);
  return piece(faces, [ex, ey, ez].flatMap((n) => [[neg(n), -dot(n, p0)], [n, dot(n, p1)]]));
}

export function prism({ o, u, v, w, width, pts }) {
  const at = ([x, y], k) => [0, 1, 2].map((q) => o[q] + u[q] * x + v[q] * y + w[q] * width * k), ends = [-0.5, 0.5].map((k) => pts.map((p) => at(p, k))), n = pts.length;
  const faces = [...ends, ...pts.map((_, i) => [ends[0][i], ends[0][(i + 1) % n], ends[1][(i + 1) % n], ends[1][i]])], all = ends.flat(), mid = [0, 1, 2].map((q) => all.reduce((s, p) => s + p[q], 0) / all.length);
  return piece(faces, faces.map((f) => { const c = cross(sub(f[1], f[0]), sub(f[2], f[1])), l = Math.hypot(...c), m = c.map((x) => x / l), out = dot(m, sub(f[0], mid)) < 0 ? neg(m) : m; return [out, dot(out, f[0])]; }));
}

/** mm³ of one convex piece, from tetrahedra to one of its own corners. */
function volume({ faces }) {
  const q = faces[0][0]; let v = 0;
  for (const f of faces) { const a = sub(f[0], q); for (let i = 1; i + 1 < f.length; i++) v += Math.abs(dot(a, cross(sub(f[i], q), sub(f[i + 1], q)))); }
  return v / 6;
}
export const volumeOf = (pieces) => pieces.reduce((s, p) => s + volume(p), 0);

/** The two sides of a piece at the plane n · p = d: [the side below it, the side above it]; null: nothing there. */
function split(P, [n, d]) {
  let above = false, below = false;
  for (const f of P.faces) for (const p of f) { const h = dot(n, p) - d; if (h > EPS) above = true; else if (h < -EPS) below = true; }
  if (!above) return [P, null];
  if (!below) return [null, P];
  const sides = [[], []], rim = [];
  for (const f of P.faces) {
    const h = f.map((p) => dot(n, p) - d), out = [[], []];
    f.forEach((p, i) => {
      const j = (i + 1) % f.length, a = h[i], b = h[j];
      if (a <= EPS) out[0].push(p); if (a >= -EPS) out[1].push(p);
      if (Math.abs(a) <= EPS) rim.push(p);
      if ((a > EPS && b < -EPS) || (a < -EPS && b > EPS)) { const t = a / (a - b), q = [0, 1, 2].map((k) => p[k] + (f[j][k] - p[k]) * t); out[0].push(q); out[1].push(q); rim.push(q); }
    });
    // a face that lies in the plane is the cap itself, and only touches the other side
    out.forEach((l, s) => { if (l.length > 2 && l.some((p) => Math.abs(dot(n, p) - d) > EPS)) sides[s].push(l); });
  }
  const mid = [0, 1, 2].map((k) => rim.reduce((s, p) => s + p[k], 0) / rim.length), u = sub(rim.reduce((far, p) => (dot(sub(p, mid), sub(p, mid)) > dot(sub(far, mid), sub(far, mid)) ? p : far), rim[0]), mid), v = cross(n, u);
  const cap = rim.map((p) => { const q = sub(p, mid); return { p, a: Math.atan2(dot(q, v), dot(q, u)) }; }).sort((x, y) => x.a - y.a).map((x) => x.p);
  return [piece([...sides[0], cap], [...P.planes, [n, d]]), piece([...sides[1], cap], [...P.planes, [neg(n), -d]])];
}

const apart = (a, b) => [0, 1, 2].some((k) => a.hi[k] <= b.lo[k] + EPS || a.lo[k] >= b.hi[k] - EPS);

export function cutAway(pieces, by) {
  const out = [];
  for (const P of pieces) {
    if (apart(P, by)) { out.push(P); continue; }
    const kept = []; let rest = P;
    for (const plane of by.planes) { const [inside, outside] = split(rest, plane); if (outside) kept.push(outside); rest = inside; if (!rest) break; }
    if (!rest || volume(rest) < SLIVER) out.push(P);   // they do not share a place: whole as it was, not in crumbs
    else out.push(...kept.filter((q) => volume(q) >= SLIVER));
  }
  return out;
}

export function common(P, by) {
  if (apart(P, by)) return null; let rest = P; for (const plane of by.planes) { [rest] = split(rest, plane); if (!rest) return null; }
  return volume(rest) < SLIVER ? null : rest;
}

export const solid = ({ body, holes = [] }) => holes.reduce((l, h) => cutAway(l, box(h)), [box(body)]);

export function shares(list) {
  const out = new Map(), done = [], round = (l) => ({ lo: [0, 1, 2].map((k) => l.reduce((m, p) => Math.min(m, p.lo[k]), Infinity)), hi: [0, 1, 2].map((k) => l.reduce((m, p) => Math.max(m, p.hi[k]), -Infinity)) });
  for (const { id, pieces } of list) {
    const all = round(pieces); let left = pieces;
    for (const d of done) { if (apart(all, d.all)) continue; for (const by of d.pieces) { if (!left.length) break; if (!apart(all, by)) left = cutAway(left, by); } }   // what is far from it is not asked piece by piece; the order stays, and so does every digit
    out.set(id, { gross: volumeOf(pieces), net: volumeOf(left) }); done.push({ all, pieces });
  }
  return out;
}
