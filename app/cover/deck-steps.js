/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — sizes only */
/**
 * cover/deck-steps.js — the ordinary flat roof: beams that stand upright and level, each a little higher than the one before it, with steel deck over them on the slope that their tops make. No DOM. Millimetres.
 *
 *   deckFaces(built) → [{ kind: 'roof', plane, ring, holes, edges, steel: [ids] }]      as steelFaces of faces.js gives them: three beams or more side by side whose tops are in one sloping plane. Two are not enough, for through two beams of any floor there is a plane
 *   deckOnSteel(built, ids, like) → the face of these bars for a deck: the plane that their flanges have, or the one their tops step up in, whichever more of them are in; null: neither      like: the plane it had
 *
 * Only for deck: sheets of a roof or a wall lie on purlins that are turned to the slope. How far a flange may be from lying flat under the deck is said in supports.js.
 */
import { add, mul, dot, cross } from '../geom.js';
import { barsOf, flatOn, TILT } from './supports.js';
import { faceOnSteel, finish } from './faces.js';

const SAME = 3, APART = 4500, OVER = 300, LEAST = 500, FLAT = 2e-4, UP = [0, 0, 1], JOIN = 20;
const ends = (l, k) => [Math.min(...l.map((q) => q[k[0]])), Math.max(...l.map((q) => q[k[1]]))], beside = (p, q) => Math.min(p.u1, q.u1) - Math.max(p.u0, q.u0) > (Math.abs(p.at - q.at) < 150 ? -150 : OVER);   // one that goes on from the end of another is beside the same ones

/** Level bars with an upright flange, by the way they go: [{ x, p, list: [{ id, at, z, w, u0, u1 }] }], p: square to them on plan. */
function rows(bars) {
  const dirs = []; for (const q of bars) {
    if (q.L < LEAST || Math.abs(q.x[2]) * q.L > SAME) continue; const f = flatOn(q, UP); if (!f) continue; let g = dirs.find((d) => Math.abs(dot(d.x, q.x)) > 0.99999); if (!g) { const x = mul([q.x[0], q.x[1], 0], 1 / Math.hypot(q.x[0], q.x[1])), p = cross(UP, x); dirs.push(g = { x, p: p[1] < -1e-6 || (Math.abs(p[1]) <= 1e-6 && p[0] < 0) ? mul(p, -1) : p, list: [] }); }
    const c = add(q.a, f.c), e = add(c, mul(q.x, q.L)), u = [dot(c, g.x), dot(e, g.x)].sort((a, b) => a - b); g.list.push({ q, id: q.id, at: (dot(c, g.p) + dot(e, g.p)) / 2, z: (c[2] + e[2]) / 2, w: f.w, u0: u[0], u1: u[1] });
  }
  return dirs;
}
/** From the bar `from` on: as many as lie side by side in one sloping plane. → { on, m: its slope } | null */
function climb(list, from) {
  const a = list[from]; let best = null; for (let i = from + 1; i < list.length && list[i].at - a.at <= APART; i++) {
    const b = list[i], on = [a, b]; let m = (b.z - a.z) / (b.at - a.at); if (b.at - a.at < 200 || Math.abs(m) < FLAT || Math.abs(m) > TILT || !beside(a, b)) continue; const off = (q) => Math.abs(q.z - a.z - m * (q.at - a.at));
    for (const q of list) { if (q === a || q === b || q.at < a.at - 1 || off(q) > SAME || !on.some((p) => Math.abs(p.at - q.at) <= APART && beside(p, q))) continue; on.push(q); const far = on.reduce((p, r) => (r.at > p.at ? r : p)); m = (far.z - a.z) / (far.at - a.at); }   // the farther, the truer
    const in1 = on.filter((q) => off(q) <= SAME); if (new Set(in1.map((q) => q.id)).size >= 3 && (!best || in1.length > best.on.length)) best = { on: in1, m };
  }
  return best;
}
function steps(bars) {
  const out = []; for (const g of rows(bars)) {
    const L = g.list.sort((a, b) => a.at - b.at || a.u0 - b.u0), used = new Set(); for (let i = 0; i < L.length; i++) {
      if (used.has(L[i])) continue; const r = climb(L, i); if (!r) continue; const on = r.on.sort((a, b) => a.at - b.at), far = on.at(-1), k = Math.hypot(1, r.m), dir = r.m > 0 ? 1 : -1, n = [-r.m * g.p[0] / k, -r.m * g.p[1] / k, 1 / k];
      if (on.some((q) => !flatOn(q.q, n, true))) continue; for (const q of on) if (far.at - q.at > 1) used.add(q);   // the last one may be the first of the next slope: a ridge or a valley
      const s = [dir * g.p[0] / k, dir * g.p[1] / k, Math.abs(r.m) / k].map((v) => v + 0), u = cross(s, n).map((v) => v + 0), x = Math.sign(dot(u, g.x)), o = add(mul(g.p, on[0].at), [0, 0, on.reduce((t, q) => t + q.z - r.m * (q.at - on[0].at), 0) / on.length]), at = dot(o, s), [v0, v1] = ends(on, ['u0', 'u1']);
      const S = on.map((q) => ({ id: q.id, s: dot(add(mul(g.p, q.at), [0, 0, q.z]), s) - at, w: q.w })).map((q) => ({ ...q, lo: q.s - q.w / 2, hi: q.s + q.w / 2 })).sort((a, b) => a.s - b.s), [lo, hi] = ends(S, ['lo', 'hi']);
      out.push({ kind: 'roof', plane: { o, u, s }, n, u0: x > 0 ? v0 : -v1, u1: x > 0 ? v1 : -v0, lo, hi, low: S[0], top: S.at(-1), edges: ['eave', 'right', 'high', 'left'], steel: [...new Set(on.map((q) => q.id))] });
    }
  }
  return out;
}
/** Two slopes on one beam end over the middle of it. */
function meet(f, all) {
  const g = { ...f, edges: [...f.edges] }; for (const q of all) {
    if (dot(q.n, f.n) > 0.9999999) continue; if (f.top.id === q.top.id) { g.hi = f.top.s - JOIN; g.edges[2] = 'ridge'; } else if (f.low.id === q.low.id) { g.lo = f.low.s; g.edges[0] = 'valley'; } else if (f.top.id === q.low.id) g.hi = f.top.s; else if (f.low.id === q.top.id) g.lo = f.low.s;
  }
  return g;
}
const kept = new WeakMap(), stepsOf = (built) => { if (!built?.parts) return []; let l = kept.get(built.parts); if (!l) kept.set(built.parts, l = steps(barsOf(built))); return l; };
export const deckFaces = (built) => { const l = stepsOf(built); return l.map((f) => finish(meet(f, l))); };
export function deckOnSteel(built, ids, like = null) {
  const flat = faceOnSteel(built, ids, like), want = new Set(ids); if (flat?.steel.length === want.size) return flat;
  const n = like && cross(like.u, like.s), l = steps(barsOf(built).filter((q) => want.has(q.id))), f = l.reduce((p, q) => (!p || q.steel.length > p.steel.length || (q.steel.length === p.steel.length && n && dot(q.n, n) > dot(p.n, n)) ? q : p), null);
  return !f || (flat && flat.steel.length >= f.steel.length) ? flat : finish(meet(f, stepsOf(built)), like);
}
