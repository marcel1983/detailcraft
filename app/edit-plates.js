/* SPDX-License-Identifier: Apache-2.0 */
/**
 * edit-plates.js — cutting and joining plates that are bent or have an outline of their own, for edit-members.js. No DOM. Millimeters.
 *
 *   clipOutline(o, { n, c })        what is left of an outline on the side n · p ≤ c of a line, its arcs cut true, the edges along the line closed:
 *                                   { outline }, or { error }: 'pieces' (more than one is left), 'inner' (the line goes through an opening), 'none'
 *   legsOf(m, list, t, voff)        the flat stretches of a bent plate: [{ lo, hi, first, last, m (a straight member on it), f }], lo and hi along the flat plate
 *   alongLegs(legs, p)              the place along the flat plate nearest a point of the model
 *   bentPiece(m, legs, a, b, t, voff)   the member that is the stretch a → b of the flat plate, bent as it is there and in the same place:
 *                                   { start, end, rotation, bends }; throws 'in-bend' when an end is in a bend (or so near one that it cannot be made)
 *   joinBent(A, B)                  two strips that go on one from the other, as one flat plate with the bends of both; A, B { m, legs, t, voff, L }
 *   joinShaped(A, B)                two flat plates that share one whole straight edge, as one outline; A, B { m, f, w, L, voff }
 *   crosswise(m, L, w, t)           the same flat rectangular plate with its length and its width traded, so it can be bent along what was its length:
 *                                   { start, end, rotation, profile, holes, preps }
 *                                   both of the two above → { start, end, rotation, bends?, outline?, place(h) (a hole of B on it), preps? }, or throw a reason's key
 */
import { frame, add, sub, mul, dot, len, toWorld } from './geom.js';
import { arcOf, cleanOutline, inPolygon, loopArea, rectOutline, rotationFor, tessellate } from './plate.js';
import { plateName } from './profiles.js';
import { check, layout, formed, turnAt } from './bend.js';

const tidy = (n) => (Math.abs(n - Math.round(n)) < 1e-6 ? Math.round(n) : Math.round(n * 1e6) / 1e6) + 0;
export const why = (key, fills) => Object.assign(new Error(key), { key, fills });

// ---- an outline cut by a line ----

/** Where an edge crosses n · p = c, as parts of it from 0 to 1, in order. */
function meetsLine(a, b, n, c) {
  const g = arcOf(a, b, a[2]), at = (p) => n[0] * p[0] + n[1] * p[1] - c;
  if (!g) { const p = at(a), q = at(b); return p * q < 0 ? [p / (p - q)] : []; }
  const d = -at(g.c); if (Math.abs(d) >= g.r) return [];   // cos(t − φ) = d / r
  const phi = Math.atan2(n[1], n[0]), w = Math.acos(d / g.r), full = 2 * Math.PI;
  return [phi - w, phi + w].map((t) => { let s = ((t - g.a0) * Math.sign(g.sweep)) % full; if (s < 0) s += full; return s / Math.abs(g.sweep); }).filter((s) => s > 1e-9 && s < 1 - 1e-9).sort((p, q) => p - q);
}
const on = (a, b, s) => { const g = arcOf(a, b, a[2]); return g ? [g.c[0] + g.r * Math.cos(g.a0 + g.sweep * s), g.c[1] + g.r * Math.sin(g.a0 + g.sweep * s)] : [a[0] + (b[0] - a[0]) * s, a[1] + (b[1] - a[1]) * s]; };

export function clipOutline(o, { n, c: c0 }) {
  const l = Math.hypot(...n), N = [n[0] / l, n[1] / l], all = [o.pts, ...(o.inner || [])]; let c = c0 / l;
  for (let i = 0; i < 50 && all.some((q) => q.some((p) => Math.abs(N[0] * p[0] + N[1] * p[1] - c) < 1e-5)); i++) c += 3e-5;   // a corner on the line is on the side that stays
  const side = (p) => N[0] * p[0] + N[1] * p[1] - c;
  const inner = [];
  for (const q of o.inner || []) { if (q.some((a, i) => meetsLine(a, q[(i + 1) % q.length], N, c).length)) return { error: 'inner' }; if (side(q[0]) < 0) inner.push(q); }
  // the outer loop in stretches, each between two places where it crosses the line
  const runs = []; let run = null, first = null;
  o.pts.forEach((a, i) => {
    const b = o.pts[(i + 1) % o.pts.length], S = [0, ...meetsLine(a, b, N, c), 1], th = a[2] ? 4 * Math.atan(a[2]) : 0;
    for (let j = 0; j + 1 < S.length; j++) {
      const p = j ? on(a, b, S[j]) : a, k = th ? Math.tan(th * (S[j + 1] - S[j]) / 4) : 0;
      if (j) { if (run) runs.push(run); else first ||= []; run = { from: p, pts: [], to: null }; const prev = runs.at(-1); if (prev) prev.to = p; else first.to = p; }
      (run ? run.pts : (first ||= [])).push(k ? [p[0], p[1], k] : [p[0], p[1]]);
    }
  });
  if (!run) return side(o.pts[0]) < 0 ? { outline: o, whole: true } : { error: 'none' };
  run.pts.push(...first.filter((q) => Array.isArray(q))); run.to = first.to ?? runs[0]?.from ?? run.from; runs.push(run);
  const kept = runs.filter((r) => { const a = r.pts[0], b = r.pts[1] || r.to; return side(on(a, b, 0.5)) < 0 || (r.pts.length > 1 && side(r.pts[1]) < 0); });
  if (!kept.length) return { error: 'none' };
  // along the line the plate is between each two crossings: first to second, third to fourth …
  const t = (p) => p[0] * -N[1] + p[1] * N[0], ends = kept.flatMap((r) => [{ r, k: 'from', t: t(r.from) }, { r, k: 'to', t: t(r.to) }]).sort((p, q) => p.t - q.t), next = new Map();
  for (let i = 0; i + 1 < ends.length; i += 2) { const [p, q] = [ends[i], ends[i + 1]]; if (p.k === q.k) return { error: 'pieces' }; next.set((p.k === 'to' ? p : q).r, (p.k === 'to' ? q : p).r); }
  const pts = []; let r = kept[0], n0 = 0; do { pts.push(...r.pts, [r.to[0], r.to[1]]); r = next.get(r); n0++; } while (r && r !== kept[0] && n0 <= kept.length);
  if (n0 !== kept.length) return { error: 'pieces' };
  const i0 = pts.findIndex((p) => p[0] === o.pts[0][0] && p[1] === o.pts[0][1]); if (i0 > 0) pts.push(...pts.splice(0, i0));   // it begins where it did, when that corner is still there
  const q = cleanOutline({ pts, ...(inner.length ? { inner } : {}) });
  return q.error ? { error: 'none' } : { outline: q.outline };
}
export const outlineOfFlat = (m, L, w) => m.outline || rectOutline(L, w);

// ---- a bent plate ----

export function legsOf(m, list, t, voff = 0) {
  const f = frame(m.start, m.end, m.rotation), Y = layout(list, t), edges = [0, ...Y.bends.flatMap((b) => [b.s0, b.s1]), f.len], out = [];
  for (let i = 0; i < edges.length; i += 2) {
    const lo = edges[i], hi = edges[i + 1], a = turnAt(Y, (lo + hi) / 2), P = (x) => { const [v, X] = formed(Y, 0, x); return add(m.start, add(mul(f.x, X), mul(f.v, v))); };
    const x = add(mul(f.x, Math.cos(a)), mul(f.v, Math.sin(a))), v = add(mul(f.v, Math.cos(a)), mul(f.x, -Math.sin(a))), up = sub(mul(f.v, voff), mul(v, voff)), start = add(P(lo), up);
    out.push({ lo, hi, first: !i, last: i + 2 >= edges.length, m: { ...m, start, end: add(start, mul(x, hi - lo)) }, f: { o: start, x, u: f.u, v, len: hi - lo } });
  }
  return out;
}
export function alongLegs(legs, p) {
  let best = 0, d = Infinity;
  for (const g of legs) { const x = dot(sub(p, g.m.start), g.f.x), k = Math.max(g.first ? -Infinity : 0, Math.min(g.last ? Infinity : g.hi - g.lo, x)), q = len(sub(p, add(g.m.start, mul(g.f.x, k)))); if (q < d - 1e-9) { d = q; best = g.lo + k; } }
  return best;
}
export function bentPiece(m, legs, a, b, t, voff = 0) {
  const at = (x, k) => legs.find((g) => (x >= g.lo - 1e-6 || g.first) && (x <= g.hi + 1e-6 || g.last)) || (() => { throw why('in-bend'); })(k), A = at(a); at(b);
  const start = add(A.m.start, mul(A.f.x, a - A.lo)).map(tidy), end = add(start, mul(A.f.x, b - a)).map(tidy), bends = m.bends.filter((q) => q.at > a && q.at < b).map((q) => ({ ...q, at: tidy(q.at - a) }));
  if (check(bends, b - a, t)) throw why('in-bend');
  void voff; return { start, end, rotation: rotationFor(start, end, A.f.v), bends };
}

// ---- joined ----

/** The same strip told from its other end (rev), or with its other face up (flip): the bends, a hole, a prepared edge. */
const told = (L, rev, flip) => ({
  bends: (list) => (list || []).map((b) => ({ ...b, at: tidy(rev ? L - b.at : b.at), angle: flip ? -b.angle : b.angle })).sort((p, q) => p.at - q.at),
  hole: (h) => turnHole({ ...h, x: rev ? L - h.x : h.x, y: rev !== flip ? -h.y : h.y }, flip),
  prep: (g) => ({ ...g, edge: g.edge % 2 ? (rev ? 4 - g.edge : g.edge) : rev !== flip ? 2 - g.edge : g.edge, side: flip ? (g.side === 'far' ? 'near' : 'far') : g.side }),
});
/** A hole seen from the other face: a slot leans the other way, a countersink is on the other side. */
function turnHole(h, flip) { const k = { ...h, x: tidy(h.x), y: tidy(h.y) }; if (flip) { if (h.slot) k.slot = { ...h.slot, a: (180 - h.slot.a) % 180 }; if (h.cone) k.cone = { ...h.cone, side: h.cone.side === 'far' ? 'near' : 'far' }; } return k; }

export function joinBent(A, B) {
  const tip = (S, end) => { const g = end === 'start' ? S.legs[0] : S.legs.at(-1); return { p: end === 'start' ? g.m.start : g.m.end, x: mul(g.f.x, end === 'start' ? -1 : 1), v: g.f.v }; };
  let hit = null;
  for (const eA of ['end', 'start']) for (const eB of ['start', 'end']) { const p = tip(A, eA), q = tip(B, eB), d = len(sub(p.p, q.p)); if (d < 1 && dot(p.x, q.x) < -0.99999 && Math.abs(dot(p.v, q.v)) > 0.99999 && (!hit || d < hit.d)) hit = { d, eA, eB, flip: dot(p.v, q.v) < 0 }; }
  if (!hit) throw why('join-line');
  const a = told(A.L, hit.eA === 'start', false), b = told(B.L, hit.eB === 'end', hit.flip), g0 = A.legs.at(-1);
  if (hit.flip ? A.voff || B.voff : Math.abs(A.voff - B.voff) > 0.001) throw why('join-middle');
  const start = hit.eA === 'end' ? A.m.start : g0.m.end, x = hit.eA === 'end' ? A.legs[0].f.x : mul(g0.f.x, -1), v = hit.eA === 'end' ? A.legs[0].f.v : g0.f.v, L = A.L + B.L, end = add(start, mul(x, L)).map(tidy);
  const bends = [...a.bends(A.m.bends), ...b.bends(B.m.bends).map((q) => ({ ...q, at: tidy(q.at + A.L) }))], bad = check(bends, L, A.t); if (bad || bends.length > 8) throw why('join-bends');
  const pa = (A.m.preps || []).map(a.prep), pb = (B.m.preps || []).map(b.prep), form = (l, e) => { const q = l.find((g) => g.edge === e); return q ? [q.type, q.angle, q.land, q.gap, q.side].join() : ''; };
  for (const e of [0, 2]) if (form(pa, e) !== form(pb, e)) throw why('join-preps');
  return { start: start.map(tidy), end, rotation: rotationFor(start, end, v), bends, own: a.hole, place: (h) => { const k = b.hole(h); return { ...k, x: tidy(k.x + A.L) }; }, preps: [...pa.filter((g) => g.edge !== 1), ...pb.filter((g) => g.edge === 1)], joint: hit.eA };
}

export function crosswise(m, L, w, t, voff = 0) {
  const f = frame(m.start, m.end, m.rotation), mid = add(m.start, mul(f.x, L / 2)), start = add(mid, mul(f.u, -w / 2)).map(tidy), end = add(mid, mul(f.u, w / 2)).map(tidy); void voff;
  return { start, end, rotation: rotationFor(start, end, f.v), profile: plateName(t, L), position: m.position, holes: m.holes.map((h) => ({ ...h, x: tidy(h.y + w / 2), y: tidy(L / 2 - h.x), ...(h.slot ? { slot: { ...h.slot, a: (h.slot.a + 90) % 180 } } : {}) })), preps: (m.preps || []).map((g) => ({ ...g, edge: (g.edge + 3) % 4 })) };
}

export function joinShaped(A, B) {
  const f = A.f, g = B.f, face = dot(f.v, g.v); if (Math.abs(face) < 0.99999 || Math.abs(dot(sub(B.m.start, A.m.start), f.v) + face * B.voff - A.voff) > 1) throw why('join-plane');
  const flip = face < 0, map = (p) => { const w = sub(toWorld(g, p[0], p[1], 0, 0), f.o), q = [dot(w, f.x), dot(w, f.u)]; return p[2] ? [...q, flip ? -p[2] : p[2]] : q; };
  const mine = outlineOfFlat(A.m, A.L, A.w), other = outlineOfFlat(B.m, B.L, B.w), ccw = (l) => (loopArea(l) < 0 ? back(l) : l), P = mine.pts, Q = ccw(other.pts.map(map)), near = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]) < 1;
  let hit = null; P.forEach((a, i) => { if (a[2]) return; const b = P[(i + 1) % P.length]; Q.forEach((c, j) => { if (!c[2] && near(a, Q[(j + 1) % Q.length]) && near(b, c)) hit ||= [i, j]; }); });
  if (!hit) throw why('join-edge');
  const [i, j] = hit, a = [...P.slice(i + 1), ...P.slice(0, i + 1)], b = [...Q.slice(j + 1), ...Q.slice(0, j + 1)];   // a: from the edge's end round to its start; b the same, so it goes in between
  b[0] = [P[i][0], P[i][1], ...(b[0][2] ? [b[0][2]] : [])]; let pts = [...a.slice(0, -1), ...b.slice(0, -1)];
  const flatAt = (k) => { const n = pts.length, p = pts[(k + n - 1) % n], q = pts[k], r = pts[(k + 1) % n]; return !p[2] && !q[2] && Math.abs((q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0])) < 0.05 * Math.hypot(r[0] - p[0], r[1] - p[1]); };
  pts = pts.filter((_, k) => !((k === 0 || k === a.length - 1) && flatAt(k)));   // the two corners at the joint, when the edges go straight on
  const inner = [...(mine.inner || []), ...(other.inner || []).map((l) => l.map(map))], c = cleanOutline({ pts, ...(inner.length ? { inner } : {}) }); if (c.error) throw why('join-edge');
  const poly = tessellate(Q); if (A.m.holes.some((h) => inPolygon([h.x, h.y], poly))) throw why('join-edge');
  const turn = Math.atan2(dot(g.x, f.u), dot(g.x, f.x)) * 180 / Math.PI;
  return { outline: c.outline, own: (h) => h, place: (h) => { const [x, y] = map([h.x, h.y]), k = turnHole({ ...h, x, y }, flip); if (h.slot) k.slot = { ...h.slot, a: tidy(((((flip ? -h.slot.a : h.slot.a) + turn) % 180) + 180) % 180) }; return k; } };
}
/** A loop the other way round: an edge's arc belongs to the point it leaves. */
function back(l) { const n = l.length; return l.map((_, j) => { const p = l[(n - j) % n], k = l[(n - j - 1) % n][2]; return k ? [p[0], p[1], -k] : [p[0], p[1]]; }); }
