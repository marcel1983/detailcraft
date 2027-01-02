/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — geometry only */
/**
 * mas/confined-place.js — where the castillos of confined walls go (mas/confined-rec.js), and who owns the one of two walls that cross. Pure: no DOM, no words. Millimetres. What is made of it: confined.js.
 *
 *   lineOf(w) → { L, H, t, across, u, n, P(x, off) → [X, Y], of([X, Y]) → [x, off], box }        kept by the record; x from `a` along the centre line, off + to the left
 *   meetOf(o, p) → null (they do not meet) | { ok: false, why: 'line' | 'slant' | 'height' | 'end', kind } | { ok: true, kind, x0, x1, sides, end, x2 } | { ok: true, kind: 'line', end, x2 }
 *     o owns. x0, x1: the castillo on o    sides: on how many sides of it p goes on    end: the end of o it is at, 'a' | 'b' | null    x2: where it is along p
 *   lookAt(walls) → A: { list, near: Map(w → [{ v, m, own }]), rank }        for one list of walls; only confined ones are in it. Kept while the records are the same ones
 *   depsOf(w, A) → [walls] that the places of w hang on, by rank
 *   placeOf(w, A, memo) → { K: [castillo], shared: [castillo of another wall], all: both by x0, at: Map(v → castillo or null), taken: Set(v), framed: Set(opening), miss: [{ why, x, i?, was?, by? }], limit, free, small }
 *     castillo: { x0, x1, x, why, with: [id], wall, sides?: [{ n, t, h: over what height }] that other walls go on, end?, line?: another wall goes on in line }        a shared one: of: the castillo of its owner; its x are those of this wall
 *     taken: the walls whose crossing with this one lost its castillo by hand: nobody makes it, neither this wall nor the other one
 *     miss.why: 'end' | 'jamb' | 'hand' | 'between' (no room; by: what is in the way of one put in by hand, 'end' | 'open' (i) | 'k') | 'off' (taken out; was: why it stood there) | 'none' (nothing to take out)
 *
 * The order of who is first where two would stand in one another: crossing, end, opening, by hand. Between two that stand, the smallest number that keeps the distance of the norm, with equal clear runs (a choice: then the cut pieces are the same). What somebody took out is taken out after that: the rest stays where it was.
 * The owner of a crossing is the wall with the lower number; of two with one number, the one that is first in the list. A wall without conf is never looked at.
 */
import { geoOf } from '../gwall.js';
import { bodyOf } from './mas-rec.js';
import { spacing, framed as frameOver } from '../codes/ntcm-2023.js';

export const NEAR = 20;
const E = 0.5, isConf = (w) => w?.way === 'confined' && !!w.conf, hits = (a, b) => a.x0 < b.x1 - E && b.x0 < a.x1 - E, dot = (p, q) => p[0] * q[0] + p[1] * q[1], SLANT = Math.sin(Math.PI / 180);

const lines = new WeakMap();
export function lineOf(w) {
  let r = lines.get(w); if (r) return r;
  const G = geoOf(bodyOf(w)), A = G.at(0, 0), B = G.at(G.L, 0), u = [(B[0] - A[0]) / G.L, (B[1] - A[1]) / G.L], n = [-u[1], u[0]], t = w.piece.t;
  const P = (x, off = 0) => [A[0] + u[0] * x + n[0] * off, A[1] + u[1] * x + n[1] * off], C = [P(-t, t), P(G.L + t, t), P(-t, -t), P(G.L + t, -t)], of = (k) => C.map((p) => p[k]);
  r = { L: G.L, H: w.z1 - w.z0, t, across: w.conf?.k.across ?? t, u, n, P, of: (q) => { const d = [q[0] - A[0], q[1] - A[1]]; return [dot(d, u), dot(d, n)]; }, box: [Math.min(...of(0)) - NEAR, Math.min(...of(1)) - NEAR, Math.max(...of(0)) + NEAR, Math.max(...of(1)) + NEAR] };
  lines.set(w, r); return r;
}

export function meetOf(o, p) {
  if (Math.min(o.z1, p.z1) - Math.max(o.z0, p.z0) <= 1) return null;
  const O = lineOf(o), Q = lineOf(p), al = o.conf.k.along, sin = Math.abs(O.u[0] * Q.u[1] - O.u[1] * Q.u[0]), e0 = O.of(Q.P(0)), e1 = O.of(Q.P(Q.L)), high = o.z0 <= p.z0 + NEAR && o.z1 >= p.z1 - NEAR;
  if (sin < SLANT) {
    const s0 = Math.min(e0[0], e1[0]), s1 = Math.max(e0[0], e1[0]), off = Math.max(Math.abs(e0[1]), Math.abs(e1[1]));
    if (Math.min(Math.abs(e0[1]), Math.abs(e1[1])) > (O.t + Q.t) / 2 + NEAR || s0 > O.L + NEAR || s1 < -NEAR) return null;
    const end = Math.abs(s0 - O.L) <= NEAR ? 'b' : Math.abs(s1) <= NEAR ? 'a' : null;
    return !end || off > NEAR ? { ok: false, why: 'line', kind: 'line' } : high ? { ok: true, kind: 'line', end, x2: (e0[0] < e1[0]) === (end === 'b') ? 0 : Q.L } : { ok: false, why: 'height', kind: 'line' };
  }
  const k = e0[1] / (e0[1] - e1[1]), c = e0[0] + (e1[0] - e0[0]) * k, c2 = k * Q.L, r = Q.t / 2 / sin, r2 = O.t / 2 / sin;
  if (c < -r - NEAR || c > O.L + r + NEAR || c2 < -r2 - NEAR || c2 > Q.L + r2 + NEAR) return null;
  const len = Math.max(al, Q.t), atA = c - len / 2 < al - E, atB = c + len / 2 > O.L - al + E, on = (v) => v > O.t / 2 + NEAR, sides = +on(Math.max(e0[1], e1[1])) + +on(-Math.min(e0[1], e1[1])), kind = atA || atB ? (sides > 1 ? 'T' : 'L') : sides > 1 ? 'X' : 'T';
  if (Math.abs(dot(O.u, Q.u)) > SLANT) return { ok: false, why: 'slant', kind };
  if (!high) return { ok: false, why: 'height', kind };
  const q0 = c2 - O.across / 2, q1 = c2 + O.across / 2, al2 = p.conf.k.along; if ((q0 > 1 && q0 < al2 - E) || (Q.L - q1 > 1 && Q.L - q1 < al2 - E)) return { ok: false, why: 'end', kind };   // p would go on past it for less than a castillo
  let x0 = atA ? Math.min(0, c - Q.t / 2) : c - len / 2, x1 = atB ? Math.max(O.L, c + Q.t / 2) : c + len / 2;   // at an end it takes the corner and what is left of the end, and goes inward
  if (atA && !atB) x1 = Math.max(x0 + len, c + Q.t / 2); else if (atB && !atA) x0 = Math.min(x1 - len, c - Q.t / 2);
  return { ok: true, kind, x0, x1, sides, end: atA ? 'a' : atB ? 'b' : null, x2: Math.max(0, Math.min(Q.L, c2)) };
}

const looked = new WeakMap();
export function lookAt(walls) {
  const had = looked.get(walls); if (had && had.of.length === walls.length && had.of.every((w, i) => w === walls[i])) return had;
  const list = walls.filter(isConf), index = new Map(walls.map((w, i) => [w, i])), rank = (w, v) => (w.no || 0) - (v.no || 0) || index.get(w) - index.get(v), near = new Map(list.map((w) => [w, []])), S = list.map((w) => [lineOf(w).box, w]).sort((a, b) => a[0][0] - b[0][0]);
  S.forEach(([a, w], i) => { for (let k = i + 1; k < S.length && S[k][0][0] <= a[2]; k++) { const [b, v] = S[k]; if (b[1] > a[3] || a[1] > b[3]) continue; const own = rank(w, v) < 0, m = own ? meetOf(w, v) : meetOf(v, w); if (m) { near.get(w).push({ v, m, own }); near.get(v).push({ v: w, m, own: !own }); } } });
  for (const l of near.values()) l.sort((a, b) => rank(a.v, b.v));
  const r = { of: [...walls], list, near, rank }; looked.set(walls, r); return r;
}

export function depsOf(w, A) {
  const out = new Set(), go = (q) => { for (const { v, own } of A.near.get(q) || []) { if (out.has(v) || v === w || (q !== w && own)) continue; out.add(v); if (!own) go(v); } };   // of the others only who is over them counts
  go(w); return [...out].sort(A.rank);
}

/** Asks for the castillos of the walls over this one: a wall is over only what comes after it, so that ends. */
export function placeOf(w, A, memo = new Map()) {
  const had = memo.get(w); if (had) return had;
  const X = lineOf(w), cf = w.conf, al = cf.k.along, free = Math.max(0, X.H - cf.d.h - (cf.d.top ?? cf.d.h)), small = cf.class === 'small', limit = free > 0 ? spacing(free) : spacing(Infinity), side = frameOver(small), open = w.open || [], near = A.near.get(w) || [];
  const framed = new Set(open.flatMap((o, i) => (o.w > side || o.h > side ? [i] : []))), given = new Map(), shared = [], lost = [];
  for (const { v, m, own } of near) {
    if (own || !m.ok) continue; const V0 = placeOf(v, A, memo), got = V0.at.get(w) || null, k = got?.of || got; if (!k) { given.set(v, null); if (V0.taken.has(w)) lost.push({ v, x: m.x2, x0: m.x2 - lineOf(v).across / 2, x1: m.x2 + lineOf(v).across / 2 }); continue; }
    const V = lineOf(k.wall), xs = [k.x0, k.x1].flatMap((x) => [-1, 1].map((s) => X.of(V.P(x, s * V.across / 2))[0])), x0 = Math.min(...xs), x1 = Math.max(...xs), q = { x0, x1, x: (x0 + x1) / 2, why: 'cross', with: [v.id], wall: k.wall, of: k }, over = shared.find((s) => s.of === k || hits(s, q));
    if (!over) shared.push(q); given.set(v, over || q);
  }
  let r; do { r = run(); } while (many(r.all));
  const out = { ...r, shared, framed, limit, free, small }; memo.set(w, out); return out;

  /** More than one small opening in one panel: they are framed too. → was one added */
  function many(all) {
    const ends = [-Infinity, ...all.flatMap((k) => [k.x0, k.x1]), Infinity]; let n = 0;
    for (let i = 0; i < ends.length; i += 2) { const l = [...open.keys()].filter((j) => !framed.has(j) && open[j].at >= ends[i] - 1 && open[j].at + open[j].w <= ends[i + 1] + 1); if (l.length > 1) for (const j of l) { framed.add(j); n++; } }
    return n > 0;
  }
  function run() {
    const K = [], miss = [], taken = new Set(lost.map((q) => q.v)), nobody = (x0, x1) => lost.some((q) => q.x > x0 - E && q.x < x1 + E), all = () => [...K, ...shared], make = (x0, x1, why, more = {}) => { const k = { x0, x1, x: (x0 + x1) / 2, why, with: [], wall: w, ...more }; K.push(k); return k; }, free4 = (q) => !all().some((k) => hits(k, q)), inside = (q) => q.x0 >= -E && q.x1 <= X.L + E, at = new Map(given), inLine = [], join = (k, v) => { if (!k.with.includes(v.id)) k.with.push(v.id); at.set(v, k); };
    for (const { v, m, own } of near) {   // crossings
      if (!own || !m.ok) continue; if (m.kind === 'line' ? nobody(...(m.end === 'a' ? [0, al] : [X.L - al, X.L])) : nobody(m.x0, m.x1)) { at.set(v, null); taken.add(v); continue; } if (m.kind === 'line') { inLine.push({ v, m }); continue; }
      const k = all().find((q) => hits(q, m)) || make(m.x0, m.x1, 'cross', { sides: [], end: m.end }); k.sides?.push({ n: m.sides, t: v.piece.t, h: Math.min(w.z1, v.z1) - Math.max(w.z0, v.z0) }); join(k, v);
    }
    for (const [x0, x1, held] of [[0, al, (k) => k.x0 <= 1 && k.x1 >= -NEAR - 1], [X.L - al, X.L, (k) => k.x1 >= X.L - 1 && k.x0 <= X.L + NEAR + 1]]) if (!all().some(held) && !nobody(x0, x1)) { if (inside({ x0, x1 }) && free4({ x0, x1 })) make(x0, x1, 'end', { sides: [] }); else miss.push({ why: 'end', x: (x0 + x1) / 2 }); }
    for (const { v, m } of inLine) { const k = all().find((q) => (m.end === 'b' ? q.x1 >= X.L - 1 && q.x0 < X.L : q.x0 <= 1 && q.x1 > 0)); if (!k) { at.set(v, null); continue; } k.line = true; if (k.why === 'end') k.why = 'cross'; join(k, v); }
    for (const i of [...framed].sort((p, q) => open[p].at - open[q].at)) { const o = open[i], e = o.at + o.w; for (const [x0, x1, jamb] of [[o.at - al, o.at, (k) => Math.abs(k.x1 - o.at) <= 1], [e, e + al, (k) => Math.abs(k.x0 - e) <= 1]]) { if (all().some(jamb)) continue; if (inside({ x0, x1 }) && free4({ x0, x1 })) make(x0, x1, 'open'); else miss.push({ why: 'jamb', i, x: (x0 + x1) / 2 }); } }
    for (const c of cf.at || []) { const q = { x0: c - al / 2, x1: c + al / 2 }, i = open.findIndex((o) => hits(q, { x0: o.at, x1: o.at + o.w })), by = !inside(q) ? 'end' : i >= 0 ? 'open' : !free4(q) ? 'k' : null; if (by) miss.push({ why: 'hand', x: c, by, ...(by === 'open' ? { i } : {}) }); else make(q.x0, q.x1, 'hand'); }
    const gone = (x, fits) => { const k = K.filter((q) => fits(q) && Math.abs(q.x - x) <= al).sort((p, q) => Math.abs(p.x - x) - Math.abs(q.x - x))[0]; if (!k) return false; K.splice(K.indexOf(k), 1); for (const [v, q] of at) if (q === k) { at.set(v, null); taken.add(v); } miss.push({ why: 'off', x: k.x, was: k.why }); return true; };
    const S = [...all(), ...lost.filter((q) => !all().some((k) => hits(k, q)))].sort((p, q) => p.x0 - q.x0);   // the place of one that another wall took out counts too: the rest stays where it was, and none comes there
    for (let i = 1; i < S.length; i++) between(S[i - 1], S[i]);
    const later = (cf.off || []).filter((x) => !gone(x, (k) => k.why !== 'hand' && k.why !== 'between'));   // after the division, so that none comes back in its place
    for (const q of lost) if (!all().some((k) => k.x0 < q.x + 1 && q.x - 1 < k.x1)) miss.push({ why: 'off', x: q.x, was: 'cross' });
    for (const x of later) if (!gone(x, (k) => k.why === 'between')) miss.push({ why: 'none', x });
    K.sort((p, q) => p.x0 - q.x0); return { K, at, taken, miss, all: all().sort((p, q) => p.x0 - q.x0) };

    function between(p, q) {
      if ([...framed].some((j) => open[j].at >= p.x1 - 1 && open[j].at + open[j].w <= q.x0 + 1)) return;   // over an opening nothing stands
      for (let n = 0; ; n++) {
        const gap = (q.x0 - p.x1 - n * al) / (n + 1); if (n && gap < 50) return;   // no room for as many as the norm asks: none is put, and the distance says so
        const xs = Array.from({ length: n }, (_, j) => p.x1 + gap * (j + 1) + al * j), cs = [p.x, ...xs.map((x) => x + al / 2), q.x]; if (cs.slice(1).some((c, j) => c - cs[j] > limit + 1e-3)) continue;
        const over = (x) => open.find((v) => hits({ x0: x, x1: x + al }, { x0: v.at, x1: v.at + v.w })); for (const x of xs) if (!over(x)) make(x, x + al, 'between');   // those that are moved look for room when the others stand
        for (const x of xs) {
          const o = over(x); if (!o) continue;
          const to = [o.at - al, o.at + o.w].sort((a, b) => Math.abs(a - x) - Math.abs(b - x)).find((v) => { const s = { x0: v, x1: v + al }; return s.x0 >= p.x1 - E && s.x1 <= q.x0 + E && free4(s) && !nobody(s.x0, s.x1) && !open.some((z) => hits(s, { x0: z.at, x1: z.at + z.w })); });   // to the nearest jamb
          if (to === undefined) miss.push({ why: 'between', x: x + al / 2 }); else make(to, to + al, 'between');
        }
        return;
      }
    }
  }
}
