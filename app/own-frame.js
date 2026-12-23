/* SPDX-License-Identifier: Apache-2.0 */
/**
 * own-frame.js — the axes of a joint made with a connection of the user's (own-def.js), and the planes of its members there. No DOM. Millimeters.
 *
 *   jointFrame(place, c, parts, { face, slope }) → { o, axes: { x, y, z }, hand, roles: { beam, support … }, tan, face? } or { error, fills }
 *     A beam's end: o on the face the beam meets, on the beam's center line; x out of the face into the beam, z up, y to the right of a person at the
 *     beam who looks at the column. Two pieces: o at a's end, x into a, z up (between pieces that stand: a's depth). A foot or a top: o at the
 *     line's end, x into the column, z the way its depth points. y = z × x, unless the joint is on the other side: c.extra.side bit 1 turns y, bit 2 turns z.
 *     tan: how much the beam's center line climbs along x. c: { beam, end, column } | { a, aEnd, b, bEnd } | { column, end }
 *   memberPlanes(part, J) → { x: { code: at }, y: …, z: … }: where the faces of a member are along each axis it is square to
 *     0 1 its two outer faces, m its middle, i0 i1 the inner faces of its flanges (or a tube's walls, an angle's leg), w0 w1 its web's faces, f0 f1 where
 *     the fillets end. For the way it runs, 0 and 1 are the ends of its line
 *   wallAt(part, J, axis, at, wall) → the steel a bolt along `axis` goes through: [{ lo, hi, face, wall? }] or { error }
 *   local(J, p), world(J, q)      a point in the joint's axes and back
 */
import { add, sub, mul, dot, cross, norm, len } from './geom.js';
import { supportFace, isVertical } from './connections.js';
import { holeSpot, holeFaces } from './profiles.js';

const AX = ['x', 'y', 'z'], SQUARE = 0.99995, TOL = 1;
export const local = (J, p) => { const d = sub(p, J.o); return AX.map((a) => dot(d, J.axes[a])); };
export const world = (J, q) => AX.reduce((p, a, i) => add(p, mul(J.axes[a], q[i])), J.o);
const middleLine = (P, at) => add(at, mul(P.frame.v, P.voff));   // from a point on the member's line to the middle of its section
const err = (code, fills = {}) => ({ error: code, fills });

export function jointFrame(place, c, parts, { face = null, slope = 0 } = {}) {
  const side = c.extra?.side || 0;
  const made = (o, X, Z, roles, more = {}) => { const Y = cross(Z, X), hand = side === 1 || side === 2 ? -1 : 1; return { o, axes: { x: X, y: side & 1 ? mul(Y, -1) : Y, z: side & 2 ? mul(Z, -1) : Z }, hand, roles, tan: 0, ...more }; };
  if (place === 'column' || place === 'girder') {
    const B = parts.get(c.beam), C = parts.get(c.column);
    if (!B || !C) return err('conn.err.part-missing');
    if ((C.m.type === 'beam') !== (place === 'girder')) return err(place === 'girder' ? 'own.err.need-girder' : 'own.err.need-column');
    const N = B.m[c.end], O = B.m[c.end === 'start' ? 'end' : 'start'], dir = norm(sub(O, N)), S = supportFace({ beam: c.beam, end: c.end, column: c.column, params: {} }, B, C, dir);
    if (S.error) return err(S.error);
    const n = S.n, flat = norm([dir[0], dir[1], 0]), rise = Math.abs(dir[2]) < 1e-6 ? 0 : dir[2] / Math.hypot(dir[0], dir[1]), deg = Math.atan(Math.abs(rise)) * 180 / Math.PI;
    if (dot(flat, n) < 0.9999) return err('own.err.skew', { a: num(Math.acos(Math.min(1, dot(flat, n))) * 180 / Math.PI) });
    if (deg > (slope || 0) + 0.01 && Math.abs(N[2] - O[2]) > TOL) return err(slope ? 'own.err.slope' : 'own.err.level', { a: num(deg), max: num(slope || 0) });
    if (place === 'column' && face && (face === 'web') !== S.onWeb) return err(face === 'web' ? 'own.err.need-web' : 'own.err.need-flange');
    // the point of the beam's center line that is on the face
    const M = middleLine(B, N), f0 = add(C.frame.o, mul(n, S.off)), t = dot(sub(f0, M), n) / dot(dir, n), o = add(M, mul(dir, t));
    return made(o, n, [0, 0, 1], { beam: B, support: C }, { tan: deg > 0.01 ? rise : 0, face: S.onWeb ? 'web' : 'flange', mains: { beam: { P: B, end: c.end } } });
  }
  if (place === 'pair') {
    const A = parts.get(c.a), B = parts.get(c.b); if (!A || !B) return err('conn.err.part-missing');
    const P = A.m[c.aEnd], Q = B.m[c.bEnd], X = norm(sub(A.m[c.aEnd === 'start' ? 'end' : 'start'], P)), W = norm(sub(B.m[c.bEnd === 'start' ? 'end' : 'start'], Q)), d = sub(Q, P);
    if (dot(X, W) > -0.9999 || len(sub(d, mul(X, dot(d, X)))) > TOL || len(d) > 50) return err('own.err.line');
    const Z = Math.abs(X[2]) > 0.999999 ? A.frame.v : norm(sub([0, 0, 1], mul(X, X[2])));
    return made(middleLine(A, P), X, Z, { a: A, b: B }, { mains: { a: { P: A, end: c.aEnd }, b: { P: B, end: c.bEnd } } });
  }
  const C = parts.get(c.column); if (!C) return err('conn.err.part-missing');
  if (!isVertical(C.m)) return err('conn.err.column-not-vertical');
  const low = C.m.start[2] <= C.m.end[2] ? 'start' : 'end', end = place === 'foot' ? low : low === 'start' ? 'end' : 'start', P = C.m[end];
  if (c.end && c.end !== end) return err(place === 'foot' ? 'own.err.need-foot' : 'own.err.need-top');
  return made(middleLine(C, P), [0, 0, place === 'foot' ? 1 : -1], C.frame.v, { column: C }, { mains: { column: { P: C, end } } });
}

/** The faces of a section along its u and its v, low and high: { 0, 1, m, i, w, f } as [low, high] (null where it has none). */
function faces(p) {
  const w = p.width / 2, h = p.depth / 2, u = { o: [-w, w] }, v = { o: [-h, h] }, r = p.r || 0;
  if (p.kind === 'I') { const f = h - p.tf; u.w = [-p.tw / 2, p.tw / 2]; v.i = [-f, f]; v.f = [-f + r, f - r]; }
  else if (p.kind === 'C' || p.kind === 'LC') { const f = h - (p.tf || p.t), q = r || (p.kind === 'LC' ? p.ri : 0) || 0; u.w = [-w, -w + (p.tw || p.t)]; v.i = [-f, f]; v.f = [-f + q, f - q]; }
  else if (p.kind === 'Z') { const f = h - (p.tf || p.t), tw = p.tw || p.t; u.w = [-tw / 2, tw / 2]; v.i = [-f, f]; }
  else if (p.kind === 'T') { u.w = [-p.tw / 2, p.tw / 2]; v.i = [null, h - p.tf]; v.f = [null, h - p.tf - r]; }
  else if (p.kind === 'L') { u.w = [-w, -w + p.t]; v.i = [-h + p.t, null]; }
  else if (p.kind === 'RHS' || p.kind === 'CHS') { u.i = [-w + p.t, w - p.t]; v.i = [-h + p.t, h - p.t]; }
  return { u, v };
}
/** The way an axis of the joint runs in a member: { e: 'x' | 'u' | 'v', s: 1 | -1 }, or null when it is square to none of them. */
export function wayOf(part, J, a) {
  for (const e of ['x', 'u', 'v']) { const d = dot(part.frame[e], J.axes[a]); if (Math.abs(d) > SQUARE) return { e, s: Math.sign(d) }; }
  return null;
}
export function memberPlanes(part, J) {
  const out = { x: {}, y: {}, z: {} }, F = faces(part.profile), c = local(J, middleLine(part, part.frame.o));
  AX.forEach((a, i) => {
    const way = wayOf(part, J, a); if (!way) return;
    if (way.e === 'x') { const l = [c[i], c[i] + way.s * part.frame.len].sort((p, q) => p - q); out[a] = { 0: l[0], 1: l[1] }; return; }
    out[a].m = c[i];
    for (const [k, pair] of Object.entries(F[way.e])) { const [lo, hi] = way.s > 0 ? pair : [pair[1], pair[0]], n = k === 'o' ? '' : k; if (lo !== null) out[a][n + '0'] = c[i] + way.s * lo; if (hi !== null) out[a][n + '1'] = c[i] + way.s * hi; }
  });
  return out;
}

export function wallAt(part, J, axis, at, wall) {
  const way = wayOf(part, J, axis), p = part.profile;
  if (!way || way.e === 'x') return err('own.err.bolt-way');
  if (p.kind === 'CHS') return err('own.err.bolt-round');
  const faces_ = holeFaces(p), i = AX.indexOf(axis), q = local(J, middleLine(part, part.frame.o)), c = q[i];
  const span = (lo, hi, more) => { const l = [c + way.s * lo, c + way.s * hi].sort((x, y) => x - y); return { lo: l[0], hi: l[1], ...more }; };
  if (p.kind === 'PL') return way.e === 'v' ? [span(-p.t / 2, p.t / 2, { face: 'plate' })] : err('own.err.bolt-way');
  if (way.e === 'u') {
    if (p.kind === 'RHS' && (wall === 0 || wall === 1)) { const s = (wall ? 1 : -1) * way.s; return [span(s * (p.b / 2 - p.t), s * p.b / 2, { face: 'web', one: wall ? 1 : -1 })]; }
    const s = holeSpot(p, { face: 'web', x: 0, y: 0, d: 1 });
    return [span(s.u - s.t / 2, s.u + s.t / 2, { face: 'web' })];
  }
  const ways = ['bottom', 'top'].filter((f) => faces_.includes(f)), of = (w) => ((w === 1) === (way.s > 0) ? 'top' : 'bottom');
  const want = wall === 2 ? ways : wall === undefined ? (ways.length === 1 ? ways : []) : ways.filter((f) => f === of(wall));
  if (!want.length) return err('own.err.wall');
  return want.map((f) => { const s = holeSpot(p, { face: f, x: 0, y: 0, d: 1 }); return span(s.v - s.t / 2, s.v + s.t / 2, { face: f }); });
}
export const num = (v) => String(Math.round(v * 10) / 10 + 0);
