/* SPDX-License-Identifier: Apache-2.0 */
/**
 * saddle-fit.js — a tube's end on the tube it is drawn to: the cut that fits it, and the hole under it. No DOM. Millimeters, degrees.
 *
 * On a round tube the end is a saddle cut (saddle.js). On a rectangular one it is a flat cut on the wall it meets: an end cut at an angle that keeps
 * `wrap: true`, so that a round tube's drawing brings its template (unrolled the same way). When the tube is wider than the flat of that wall, part of it
 * would hang over the rounded corners: that is refused, and the reason said.
 *
 *   tubeAt(state, m, end, kinds)   → { on: the member, cut, dist } | { why } | null       the nearest one its end reaches; kinds: 'CHS', 'RHS'
 *   boreUnder(branch, on, d?)      → { cut, d } | { why }                                 both are parts; the hole in `on`, as wide as the inside of the branch, or as it can be
 *   sameBore(a, b)                 are these two holes in one place? (the new one takes the old one's place)
 */
import { frame, voffFor, faceCut } from './geom.js';
import { getProfile } from './profiles.js';
import { saddleFit } from './saddle.js';
import { cleanPartCut, onSection } from './part-cuts.js';

const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], sub = (a, b) => a.map((v, i) => v - b[i]), add = (a, d, k) => a.map((v, i) => v + d[i] * k), R2D = 180 / Math.PI, r3 = (v) => Math.round(v * 1000) / 1000 + 0;
const lineOf = (m, p) => { const f = frame(m.start, m.end, m.rotation), vo = voffFor(m.position, p.depth); return { ...f, o: add(m.start, f.v, vo) }; };

/** The flat cut of a's end on a wall of the rectangular tube b, or why it cannot be. */
function flatOn(m, own, A, end, b, p) {
  const s = end === 'start' ? 1 : -1, into = A.x.map((v) => v * s);
  const walls = [[b.u, p.b / 2, b.v, p.h / 2], [b.v, p.h / 2, b.u, p.b / 2]].flatMap(([n, h, q, w]) => [[n, h, q, w], [n.map((v) => -v), h, q, w]]).filter(([n]) => dot(n, into) > 0.3);
  let why = walls.length ? null : 'steep';
  for (const [n, h, q, w] of walls.sort((x, y) => dot(y[0], into) - dot(x[0], into))) {
    const nx = dot(n, A.x), at = add(b.o, n, h), F = { c: dot(n, sub(at, A.o)) / nx, ku: -dot(n, A.u) / nx, kv: -dot(n, A.v) / nx }, flat = w - Math.max(p.ro || 0, p.t);
    const over = Math.max(...own.loops[0].map(([u, v]) => { const x = F.c + F.ku * u + F.kv * v, P = [0, 1, 2].map((i) => A.o[i] + x * A.x[i] + u * A.u[i] + v * A.v[i]); return Math.abs(dot(sub(P, b.o), q)); })) - flat;
    if (over > 0.05) { why ||= 'wide'; continue; }
    const back = s * (F.c - (end === 'start' ? 0 : A.len)) - Math.abs(F.ku) * own.width / 2 - Math.abs(F.kv) * own.depth / 2; if (back < -0.5) { why = 'short'; continue; }
    const c = faceCut(F, end, A, own.width, own.depth, end === 'start' ? 0 : A.len);
    if (c?.kind === 'plumb') return { cut: { kind: 'skew', end, web: r3(Math.atan(s * F.kv) * R2D), flange: r3(Math.atan(s * F.ku) * R2D), back: c.back, wrap: true } };
    if (c) return { cut: { ...c, wrap: true } };
    if (Math.abs(F.ku) < 2e-4 && Math.abs(F.kv) < 2e-4) return { cut: { kind: 'skew', end, web: 0, flange: 0, back: Math.max(0, Math.round(back * 100) / 100), wrap: true } };
    why = 'steep';
  }
  return { why };
}

export function tubeAt(state, m, end, kinds = ['CHS']) {
  const own = getProfile(m.profile, state.profiles), A = lineOf(m, own), E = end === 'start' ? A.o : add(A.o, A.x, A.len); let best = null;
  for (const o of state.members) {
    const p = o.id !== m.id && o.type !== 'plate' && !o.curve ? getProfile(o.profile, state.profiles) : null; if (!p || !kinds.includes(p.kind)) continue;
    const g = lineOf(o, p), along = Math.max(0, Math.min(g.len, dot(sub(E, g.o), g.x))), dist = Math.hypot(...sub(E, add(g.o, g.x, along)));
    if (dist > Math.max(p.depth, p.width) / 2 + own.depth / 2 + 50 || (best && !best.why && dist >= best.dist)) continue;
    if (p.kind === 'CHS') { const cut = saddleFit({ E, x: A.x, u: A.u, v: A.v, s: end === 'start' ? 1 : -1 }, { o: g.o, x: g.x, d: p.depth }); if (cut) best = { dist, on: o, cut }; } else { const c = flatOn(m, own, A, end, g, p); if (c.cut || !best) best = { dist, on: o, ...c }; }
  }
  return best;
}

export function boreUnder(branch, on, end, d) {
  const p = on.profile, B = branch.frame, f = on.frame; if (!['CHS', 'RHS'].includes(p.kind) || on.curve) return { why: 'where' };
  const loc = (w) => [dot(w, f.x), dot(w, f.u), dot(w, f.v)], o = loc(sub(add(B.o, B.v, branch.voff), f.o)), D = loc(end === 'start' ? B.x : B.x.map((v) => -v)); o[2] -= on.voff;
  const angle = Math.acos(Math.max(-1, Math.min(1, D[0]))) * R2D; if (angle < 20 || angle > 160) return { why: 'steep' };
  let at = (Math.atan2(D[2], D[1]) * R2D + 360) % 360; const near = Math.round(at / 90) * 90; if (Math.abs(at - near) < 0.05) at = near % 360;
  const r = [Math.cos(at / R2D), Math.sin(at / R2D)], q = [-r[1], r[0]], offset = o[1] * q[0] + o[2] * q[1], x = o[0] - (o[1] * r[0] + o[2] * r[1]) / Math.sin(angle / R2D) * Math.cos(angle / R2D);
  const inside = branch.profile.kind === 'CHS' ? branch.profile.D - 2 * branch.profile.t : Math.min(branch.profile.b, branch.profile.h) - 2 * branch.profile.t;
  const room = p.kind === 'CHS' ? 2 * (p.D / 2 - p.t - 0.5 - Math.abs(offset)) : at % 90 ? 0 : 2 * ((at % 180 ? p.b : p.h) / 2 - Math.max(p.ro || 0, p.t) - Math.abs(offset));
  const wide = Math.floor(Math.min(d || inside, room) * 10) / 10; if (d && d > room + 1e-6) return { why: 'room', most: Math.floor(room * 10) / 10 };
  const cut = wide >= 5 && cleanPartCut({ kind: 'bore', d: wide, x, at, angle, offset: Math.abs(offset) < 0.01 ? 0 : offset }); if (!cut || !onSection(cut, p)) return { why: 'room', most: Math.max(0, Math.floor(room * 10) / 10) };
  return x < 0 || x > on.length ? { why: 'where' } : { cut, d: wide };
}
export const sameBore = (a, b) => a.kind === 'bore' && b.kind === 'bore' && Math.abs(a.x - b.x) < (a.d + b.d) / 4 && Math.abs(((a.at - b.at + 540) % 360) - 180) < 30;
