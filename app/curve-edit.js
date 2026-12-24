/* SPDX-License-Identifier: Apache-2.0 */
/**
 * curve-edit.js — what edit-members.js needs to trim, extend, split and join members of several runs and helices (curve-shape.js). No DOM. Millimeters.
 *
 * Distances are along the member's own line. An end that is extended goes on as the piece does there: its last run gets longer (an arc at the same radius,
 * a straight run straight), a helix climbs on. What is left has the figures that go with its length, and the rest of the steel stays where it is.
 *
 *   isRolled(m)                          has it runs or a helix?
 *   lookOn(m)                            → { W, L, along(p) }: its line (curve-shape.js lineOfMember), its length, how far along it a point is
 *   nearestOf(m, o)                      → { x, k, off } where the lines of two members pass nearest each other, along each; the first one's may be past its ends
 *   planeOn(m, P, end)                   → { x, which } where its line, or what extends it, goes through the plane P; end 'near', 'start' or 'end'. null: nowhere
 *   touchingAt(S, x)                     → the look (edit-members.js) of the straight member that touches it at x
 *   piece(m, a, b)                       → { start, end, rotation, curve } of the stretch from a to b, which may be past its ends
 *   joined(a, b, eA, eB, gap, su, sv)    → { start, end, rotation, curve } of the two as one, or { why }: a key of 'edit.err.'
 *   follows(m, part)                     → the change that turns a member with the one arc of curve.js into one run whose x, copes and connections go along the line
 */
import { stations } from './curve-line.js';
import { lineOfMember, placeAt, turnedOver, mergeRuns, toRuns } from './curve-shape.js';
import { arcBetween } from './curve.js';
import { add, sub, mul, dot, len } from './geom.js';

const D2R = Math.PI / 180, FAR = 50000, r6 = (v) => Math.round(v * 1e6) / 1e6 + 0, r9 = (v) => Math.round(v * 1e9) / 1e9 + 0;
export const isRolled = (m) => !!m?.curve?.kind;
export function lookOn(m) { const W = lineOfMember(m); return { W, L: W.dev, along: (p) => W.nearest(p).s }; }

const LONG = new WeakMap();
/** The member's line, longer at both ends: { W, e } with e how much was added before its start. */
function longer(m) {
  const had = LONG.get(m); if (had) return had;
  const W = lineOfMember(m), c = m.curve; let curve, e = 0;
  if (c.kind === 'helix') { const k = Math.min(1, 360 / Math.abs(c.turn)), n = 1 + 2 * k; e = W.dev * k; curve = { ...c, turn: c.turn * n, H: c.H * n }; }
  else {
    const runs = c.runs.map((r) => ({ ...r })), last = runs.length - 1;
    const more = (r, share) => { if (r.R) { const d = Math.max(0, 359 - r.a) * share; r.a += d; return d * D2R * r.R; } r.L += FAR; return FAR; };
    e = more(runs[0], last ? 1 : 0.5); more(runs[last], 1);
    curve = { kind: 'runs', runs };
  }
  const q = W.at(0), out = { W: lineOfMember({ ...m, curve, ...placeAt(curve, q.p, q.x, q.v, 0, e) }), e };
  LONG.set(m, out); return out;
}

export function nearestOf(m, o) {
  const A = isRolled(m) ? longer(m) : { W: lineOfMember(m), e: 0 }, B = lineOfMember(o); let best = null;
  const n = 60;
  for (let i = 0; i <= n; i++) {   // from places along the other: to the one, back to the other, until both stand still
    let k = B.dev * i / n, x = 0, off = 0;
    for (let j = 0; j < 40; j++) { const q = A.W.nearest(B.at(k).p); x = q.s; const z = B.nearest(A.W.at(x).p); off = z.d; if (Math.abs(z.s - k) < 1e-7) { k = z.s; break; } k = z.s; }
    const own = Math.max(0, A.e - x, x - A.e - lineOfMember(m).dev);
    if (!best || off < best.off - 0.5 || (off < best.off + 0.5 && own < best.own - 1e-6)) best = { x: x - A.e, k, off, own };
  }
  return { x: best.x, k: best.k, off: best.off };
}

export function planeOn(m, P, end = 'near') {
  const { W, e } = longer(m), dev = lineOfMember(m).dev, off = (s) => dot(P.n, sub(W.at(s).p, P.p)), found = [], xs = [...new Set([...stations(W.L, 0, W.dev, { err: 20, least: 24 }), e, e + dev])].sort((a, b) => a - b);
  for (let i = 1; i < xs.length; i++) {
    let a = xs[i - 1], b = xs[i], fa = off(a); const fb = off(b);
    if (Math.abs(fa) < 1e-9) { found.push(a); continue; } if (fa * fb > 0) continue;
    for (let j = 0; j < 80 && b - a > 1e-9; j++) { const c = (a + b) / 2, f = off(c); if (fa * f <= 0) b = c; else { a = c; fa = f; } }
    found.push((a + b) / 2);
  }
  const all = found.map((s) => s - e).flatMap((x) => (end === 'near' ? ['start', 'end'] : [end]).map((which) => ({ x, which, d: Math.abs(which === 'start' ? x : x - dev) }))).filter((q) => (q.which === 'start' ? q.x < dev : q.x > 0)).sort((p, q) => p.d - q.d);
  return all[0] ? { ...all[0], steep: Math.abs(dot(P.n, W.at(all[0].x + e).x)) } : null;
}

export function touchingAt(S, x) {
  const { W, e } = isRolled(S.m) ? longer(S.m) : { W: lineOfMember(S.m), e: 0 }, q = W.at(x + e), l = FAR;
  return { ...S, m: { ...S.m, curve: undefined, start: add(q.p, mul(q.x, -l)), end: add(q.p, mul(q.x, l)) }, f: { o: add(q.p, mul(q.x, -l)), x: q.x, u: q.u, v: q.v, len: 2 * l }, L: 2 * l, at: q, W: null };
}

export function piece(m, a, b) {
  const { W, e } = longer(m), long = W.L.kind === 'helix' ? { ...m.curve, turn: m.curve.turn * W.dev / lineOfMember(m).dev, H: m.curve.H * W.dev / lineOfMember(m).dev } : null, q = W.at(a + e);
  if (long) { const k = (b - a) / W.dev, curve = { kind: 'helix', R: m.curve.R, turn: r9(long.turn * k), H: r6(long.H * k), axis: m.curve.axis, side: m.curve.side }; return { ...placeAt(curve, q.p, q.x, q.v), curve }; }
  const runs = []; for (const g of W.L.segs) { const l = Math.min(b + e, g.s1) - Math.max(a + e, g.s0); if (l > 0.01) runs.push(g.kind === 'line' ? { L: r6(l) } : { R: r6(g.R), a: r9(l / g.R / D2R), axis: g.axis, side: g.side }); }
  if (runs.some((r) => r.R)) { const curve = { kind: 'runs', runs }; return { ...placeAt(curve, q.p, q.x, q.v), curve }; }
  const l = { kind: 'runs', runs: [{ L: r6(b - a) }] }; return { ...placeAt(l, q.p, q.x, q.v), curve: null };   // a straight run only
}

const outward = (W, end) => { const q = W.at(end === 'start' ? 0 : W.dev); return { ...q, out: mul(q.x, end === 'start' ? -1 : 1) }; };
export function joined(a, b, eA, eB, su, sv) {
  const A = lineOfMember(a), B = lineOfMember(b), p = outward(A, eA), q = outward(B, eB), d = sub(q.p, p.p), gap = dot(d, p.out), side = len(sub(d, mul(p.out, gap)));
  if (side > 1) return { why: 'join-line' };
  if (dot(p.out, q.out) > -0.999999) return { why: 'join-kink' };   // 0.08 degrees
  const swap = eA === eB, S = [[su, 0], [0, sv]], far = outward(B, eB === 'start' ? 'end' : 'start'), sx = swap ? -1 : 1;
  const first = eA === 'end' ? A.at(0) : { p: far.p, x: mul(far.x, sx), v: mul(far.v, sv) }, hx = [a, b].map((m) => m.curve?.kind === 'helix');
  if (hx[0] || hx[1]) {
    if (!hx[0] || !hx[1]) return { why: 'join-helix' };
    const y = turnedOver(b.curve, S, { swap }), x = a.curve, same = Math.abs(x.R - y.R) < 0.05 && x.axis === y.axis && x.side === y.side && x.turn * y.turn > 0 && Math.abs(x.H / x.turn - y.H / y.turn) * 360 < 0.5;
    if (!same || Math.abs(gap) > 1) return { why: 'join-helix' };
    const curve = { kind: 'helix', R: x.R, turn: r9(x.turn + y.turn), H: r6(x.H + y.H), axis: x.axis, side: x.side };
    return { curve, gap: 0, ...placeAt(curve, first.p, first.x, first.v) };
  }
  const rb = toRuns(b.curve, B.dev), turnedB = b.curve ? turnedOver({ kind: 'runs', runs: rb }, S, { swap }).runs : rb, ra = toRuns(a.curve, A.dev), mid = gap > 0.01 ? [{ L: r6(gap) }] : [];
  const curve = { kind: 'runs', runs: mergeRuns(eA === 'end' ? [...ra, ...mid, ...turnedB] : [...turnedB, ...mid, ...ra]) };
  return { curve, gap: mid.length ? gap : 0, ...placeAt(curve, first.p, first.x, first.v) };
}

export function follows(m, part) {
  if (!m.curve || m.curve.kind) return null;
  // a member drawn by its top or bottom: the arc runs along that line, and the steel's own middle has another radius
  const F = lineOfMember(m), chord = F.F.len, runs = toRuns(m.curve, chord), curve = { kind: 'runs', runs };
  const c = part?.curve, L = part?.length, to = (x) => (c ? arcBetween(c, 0, x) : x);
  return {
    curve,
    ...(c ? { holes: m.holes.map((h) => ({ ...h, x: r6(to(h.x)) })), cuts: m.cuts.map((q) => (q.kind === 'cope' ? { ...q, length: r6(q.end === 'start' ? to(q.length) : c.dev - to(L - q.length)) } : { ...q })) } : {}),
  };
}
