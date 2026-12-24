/* SPDX-License-Identifier: Apache-2.0 */
/**
 * curve-line.js — the center line of a rolled member in space: the arc of curve.js, a line of several runs, or a helix. No DOM, no imports. Millimeters, radians.
 *
 * What is given (a member's `curve`; curve-shape.js cleans and checks it):
 *   { rise, axis }                       one arc over the chord, as curve.js has always had it
 *   { kind: 'runs', runs: [{ L } | { R, a, axis, side }] }
 *        one after the other, each going on in the direction the one before ends in, so it is smooth by construction.
 *        L a straight length · R the radius of the center line, a its angle in degrees · axis 'strong' (bent in the plane of the web) or 'weak' (in the plane of
 *        the flanges) · side 1: the outside of the bend is toward the section's +v (strong) or +u (weak), as a positive `rise`; -1: the other way.
 *        A bend turns the section with the line and does not twist it, so a run in the other plane is as exact as one in the same.
 *   { kind: 'helix', R, turn, H, axis, side }
 *        R radius in plan of the center line · turn in degrees, + counter-clockwise seen from above going from start to end · H how much higher the end is ·
 *        axis 'weak': the section's u points at the helix's axis (a stringer: the web stays plumb) or 'strong': its v does; side 1: +u (or +v) points out.
 *        The section is square to the line everywhere, as that of any rolled piece is, and the one of its axes that points at the helix's axis stays level.
 *        So the piece is bent and also twisted, sin(climb) · cos(climb) / R radians a millimeter. A round tube has no sides: there the twist is nothing to roll.
 *
 * Everything here is in the CHORD's axes, [x, u, v]: the origin at the start, x toward the end, u and v those of geom.js frame(start, end, rotation).
 * A helix's axis is plumb when the member's rotation is 0. curve-shape.js puts it in the world.
 *
 *   lineOf(curve, chord?) → L { kind, dev, chord, segs }      chord: only the one arc needs it. Kept: the same curve gives the same L
 *   at(L, s)              → { p, t, u, v, k, out, twist, seg }  at the distance s along the line: the point, the direction, the section's axes; k = 1 / radius
 *                           (0: straight), out = which way the outside of the bend is, in the section [u, v]; twist, radians a millimeter. Before the start and past the
 *                           end the line goes on straight. Where two runs meet, k is the later one's (the last one's at the end)
 *   nearest(L, q)         → { s, d, u, v }     the nearest place on the line, how far, and q in the section's axes there. Past an end: s < 0 or > dev
 *   centroid(L, a, b)     → the middle of the line between a and b (of its weight, as the section's middle is on it)
 *   reach(L, dir, w, d, a, b) → [least, most] of the steel (its w × d box) along a direction: exact, from the arcs and the helix themselves
 *   stations(L, a, b, { err, out }) → places [a … b] so that the straight pieces between them are within err of the line that is `out` outside it; the ends of the runs are among them
 *   radii(L)              → [{ a, b, R, k, out, axis, twist, angle }] what a bender rolls, run by run (a helix: one). R null: straight
 * For a part of it (build.js: part.curve = the curve with { a, dev }: from a on, dev long), in the chord's axes from the part's start, x along the line:
 *   bentTo(c, x, u, v) → [x, u, v] there · bentFrom(c, q) → { x, u, v } back · planeX(c, face, u, v) → the x where the fiber (u, v) meets face.plane { p, n }
 *   sameWay(a, b, c, d)   → true when a twisted piece of a wall, corners a b on one ring and d c on the next, is to be halved from a to c, false from b to d: so the
 *                           two faces of a web are both halved to the same side and it keeps its thickness
 *   overlaps(L, w, d)     → null, or { a, b } two places where the steel of a w × d box would be in itself
 */

const D2R = Math.PI / 180, EPS = 1e-9;
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const len = (a) => Math.hypot(a[0], a[1], a[2]);
const lin = (a, s, b, t) => [a[0] * s + b[0] * t, a[1] * s + b[1] * t, a[2] * s + b[2] * t];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// ---- making a line ----

/** A run that starts at F { p, t, u, v }: an arc turns t and the axis it bends about its other one toward the center. */
function runSeg(r, F, s0) {
  if (r.L !== undefined) return { kind: 'line', s0, s1: s0 + r.L, F, k: 0 };
  const a = r.a * D2R, w = r.axis === 'weak' ? F.u : F.v, side = r.side < 0 ? -1 : 1;
  return { kind: 'arc', s0, s1: s0 + r.R * a, F, k: 1 / r.R, R: r.R, a, axis: r.axis === 'weak' ? 'weak' : 'strong', side, w, C: sub(F.p, mul(w, side * r.R)) };
}
function helixSeg(c) {
  const th = Math.abs(c.turn) * D2R, h = c.H, dev = Math.hypot(c.R * th, h), way = c.turn < 0 ? -1 : 1, ca = c.R * th / dev, sa = h / dev;
  return { kind: 'helix', s0: 0, s1: dev, R: c.R, th, way, ca, sa, k: ca * ca / c.R, tau: way * sa * ca / c.R, axis: c.axis === 'strong' ? 'strong' : 'weak', side: c.side < 0 ? -1 : 1, B: null };
}

/** The helix's own axes at the angle f turned from the start (z along its axis, the start on x): t along it, n out from the axis, and the section's. */
function helixAt(g, f) {
  const c = Math.cos(f), s = Math.sin(g.way * f), n = [c, s, 0], t = [-s * g.way * g.ca, c * g.way * g.ca, g.sa], o = mul(n, g.side);
  const [u, v] = g.axis === 'weak' ? [o, cross(t, o)] : [cross(o, t), o];
  return { p: [g.R * c, g.R * s, g.sa * g.R * f / g.ca], t, u, v };
}
/** A place of a run from its own start, in the axes the run was laid in. */
function segAt(g, s) {
  if (g.kind === 'line') return { p: add(g.F.p, mul(g.F.t, s)), t: g.F.t, u: g.F.u, v: g.F.v };
  if (g.kind === 'helix') return helixAt(g, s * g.ca / g.R);
  const f = s / g.R, c = Math.cos(f), n = Math.sin(f) * g.side, t = lin(g.F.t, c, g.w, -n), w = lin(g.w, c, g.F.t, n), p = add(g.C, mul(w, g.side * g.R));
  return g.axis === 'weak' ? { p, t, u: w, v: g.F.v } : { p, t, u: g.F.u, v: w };
}

/** The turn that takes the direction e to x by the shortest way; one that points straight back is turned about `about`. */
function shortest(e, about) {
  const a = cross(e, [1, 0, 0]), c = e[0], s = len(a);
  if (s < 1e-12) { if (c > 0) return (q) => q; const k = about; return (q) => sub(mul(k, 2 * dot(q, k)), q); }
  const k = mul(a, 1 / s);
  return (q) => add(add(mul(q, c), mul(cross(k, q), s)), mul(k, dot(k, q) * (1 - c)));
}
const turned = (F, r) => ({ p: r(F.p), t: r(F.t), u: r(F.u), v: r(F.v) });

function make(c, chord) {
  if (c.kind === 'helix') {
    const g = helixSeg(c), o = helixAt(g, 0).p, E = sub(helixAt(g, g.th).p, o), l = len(E), x = mul(E, 1 / l);
    // geom.js frame() of the chord with the helix's axis plumb
    let v = [1, 0, 0]; if (Math.abs(x[2]) <= 0.999999) { v = sub([0, 0, 1], mul(x, x[2])); v = mul(v, 1 / len(v)); }
    const u = cross(v, x), to = (q) => [dot(q, x), dot(q, u), dot(q, v)];
    g.B = { o, to, axis: to([0, 0, 1]), at: to(mul(o, -1)) };
    return { kind: 'helix', dev: g.s1, chord: l, segs: [g] };
  }
  let list = c.runs;
  if (c.kind !== 'runs') { const s = Math.abs(c.rise), R = (chord * chord / 4 + s * s) / (2 * s); list = [{ R, a: 2 * Math.asin(Math.min(1, chord / 2 / R)) / D2R, axis: c.axis, side: c.rise < 0 ? -1 : 1 }]; }
  let F = { p: [0, 0, 0], t: [1, 0, 0], u: [0, 1, 0], v: [0, 0, 1] }, s = 0;
  const segs = [];
  for (const r of list) { const g = runSeg(r, F, s); segs.push(g); s = g.s1; F = segAt(g, g.s1 - g.s0); }
  const l = len(F.p), planar = list.every((r) => r.L !== undefined || r.axis === 'weak'), turn = l > 1e-6 ? shortest(mul(F.p, 1 / l), planar ? [0, 0, 1] : [0, 1, 0]) : (q) => q;
  // the runs laid again in the chord's axes
  let G = turned({ p: [0, 0, 0], t: [1, 0, 0], u: [0, 1, 0], v: [0, 0, 1] }, turn), q = 0;
  for (let i = 0; i < segs.length; i++) { segs[i] = runSeg(list[i], G, q); q = segs[i].s1; G = segAt(segs[i], q - segs[i].s0); }
  return { kind: c.kind === 'runs' ? 'runs' : 'arc', dev: s, chord: l, segs };
}
const KEPT = new WeakMap(), BY_TEXT = new Map();
export function lineOf(c, chord = 0) {
  const own = c.kind ? 0 : chord, had = KEPT.get(c);
  if (had && had.own === own) return had.L;
  const key = c.kind === 'helix' ? ['h', c.R, c.turn, c.H, c.axis, c.side].join() : c.kind === 'runs' ? c.runs.map((r) => (r.L !== undefined ? r.L : [r.R, r.a, r.axis, r.side].join())).join(';') : ['a', c.rise, c.axis, own].join();
  let L = BY_TEXT.get(key);
  if (!L) { L = make(c, chord); if (BY_TEXT.size > 4000) BY_TEXT.clear(); BY_TEXT.set(key, L); }
  KEPT.set(c, { own, L });
  return L;
}

// ---- a place on it ----

function segOf(L, s) { const l = L.segs; let i = 0; while (i < l.length - 1 && s >= l[i].s1 - EPS) i++; return i; }
/** A place of segment g in the chord's axes. */
function placed(g, s) {
  const q = segAt(g, s);
  return g.kind === 'helix' ? { p: g.B.to(sub(q.p, g.B.o)), t: g.B.to(q.t), u: g.B.to(q.u), v: g.B.to(q.v) } : q;
}
export function at(L, s) {
  const i = segOf(L, s), g = L.segs[i], c = clamp(s, 0, L.dev), q = placed(g, c - g.s0);
  if (c !== s) q.p = add(q.p, mul(q.t, s - c));
  q.seg = i; q.k = c !== s ? 0 : g.k; q.twist = c !== s ? 0 : g.tau || 0;
  q.out = g.kind === 'line' ? [0, 0] : g.axis === 'weak' ? [g.side, 0] : [0, g.side];
  return q;
}
/** The place (u, v) off the line at s: a point of the steel. */
export function pointOn(L, s, u, v) {
  const q = at(L, s);
  return [q.p[0] + q.u[0] * u + q.v[0] * v, q.p[1] + q.u[1] * u + q.v[1] * v, q.p[2] + q.u[2] * u + q.v[2] * v];
}

// ---- the nearest place ----

/** Angles of a helix where a point (its own axes) is square to the line: the distance's derivative has a root next to each low of it. */
function helixNear(g, q) {
  const r = Math.hypot(q[0], q[1]), fq = Math.atan2(q[1], q[0]) * g.way, c = g.sa * g.R / g.ca, d2 = (f) => g.R * g.R + r * r - 2 * g.R * r * Math.cos(f - fq) + (c * f - q[2]) ** 2;
  const slope = (f) => g.R * r * Math.sin(f - fq) + c * (c * f - q[2]), bend = (f) => g.R * r * Math.cos(f - fq) + c * c;
  const n = Math.max(8, Math.ceil(g.th / (Math.PI / 12))), xs = Array.from({ length: n + 1 }, (_, i) => g.th * i / n), out = [0, g.th];
  for (let i = 0; i < n; i++) {
    let a = xs[i], b = xs[i + 1], fa = slope(a), fb = slope(b);
    if (!(fa <= 0 && fb >= 0)) continue;   // a low: falling before it, rising after
    let f = (a + b) / 2;
    for (let k = 0; k < 60; k++) { const y = slope(f); if (y < 0) a = f; else b = f; const B = bend(f), nf = B > 0 ? f - y / B : NaN, next = nf > a && nf < b ? nf : (a + b) / 2; if (Math.abs(next - f) < 1e-14) { f = next; break; } f = next; }
    out.push(f);
  }
  return out.map((f) => ({ s: f * g.R / g.ca, d2: d2(f) })).sort((a, b) => a.d2 - b.d2)[0].s;
}
function segNear(g, q) {
  const l = g.s1 - g.s0;
  if (g.kind === 'line') return clamp(dot(sub(q, g.F.p), g.F.t), 0, l);
  if (g.kind === 'helix') { const o = g.B, w = [dot3(q, o, 0), dot3(q, o, 1), dot3(q, o, 2)]; return clamp(helixNear(g, w), 0, l); }
  const d = sub(q, g.C), y = dot(d, g.w) * g.side, x = dot(d, g.F.t);   // from the center: y toward the start, x the way it goes
  let f = Math.atan2(x, y); if (f < -1e-12) f += 2 * Math.PI;
  if (f <= g.a) return Math.max(0, f) * g.R;
  return f - g.a < 2 * Math.PI - f ? l : 0;   // off the arc: the end it is nearer to
}
/** A point of the chord's axes back in the helix's own (B.to is a turn: its rows are where the axes went). */
function dot3(q, B, i) { const e = [0, 0, 0]; e[i] = 1; return dot(q, B.to(e)) + B.o[i]; }

export function nearest(L, q) {
  let best = null;
  for (const g of L.segs) { const s = segNear(g, q), d = len(sub(q, placed(g, s).p)); if (!best || d < best.d - 1e-9) best = { s: g.s0 + s, d }; }
  let s = best.s, A = at(L, s);
  const along = dot(sub(q, A.p), A.t);
  if ((s <= EPS && along < 0) || (s >= L.dev - EPS && along > 0)) { s = (s <= EPS ? 0 : L.dev) + along; A = at(L, s); }
  const w = sub(q, A.p);
  return { s, d: best.d, u: dot(w, A.u), v: dot(w, A.v) };
}

// ---- its middle, its reach, its stations ----

export function centroid(L, a = 0, b = L.dev) {
  let sum = [0, 0, 0], w = 0;
  for (const g of L.segs) {
    const s0 = Math.max(a, g.s0), s1 = Math.min(b, g.s1), l = s1 - s0; if (l <= 0) continue;
    let m;
    if (g.kind === 'line') m = placed(g, (s0 + s1) / 2 - g.s0).p;
    else {
      // an arc's middle is sin(h) / h of its radius out from the center, on the line to its middle; a helix's the same in plan, half way up
      const mid = placed(g, (s0 + s1) / 2 - g.s0), h = l * (g.kind === 'helix' ? g.ca / g.R : 1 / g.R) / 2, k = 1 - (h > 1e-6 ? Math.sin(h) / h : 1 - h * h / 6), o = g.axis === 'weak' ? mid.u : mid.v;
      m = add(mid.p, mul(o, -g.side * g.R * k));
    }
    sum = add(sum, mul(m, l)); w += l;
  }
  return w > 0 ? mul(sum, 1 / w) : at(L, a).p;
}

/** Where A cos f + B sin f + C f turns, between 0 and th. */
function turns(A, B, C, f0, f1) {
  const M = Math.hypot(A, B), out = [];
  if (M < 1e-12 || Math.abs(C) > M) return out;
  const p = Math.atan2(-A, B), h = Math.acos(clamp(-C / M, -1, 1));   // -A sin f + B cos f = M cos(f - p')
  const base = p;
  for (const e of [base + h, base - h]) for (let f = e + Math.ceil((f0 - e) / (2 * Math.PI)) * 2 * Math.PI; f <= f1; f += 2 * Math.PI) out.push(f);
  return out;
}
export function reach(L, dir, w = 0, d = 0, a = 0, b = L.dev) {
  let lo = Infinity, hi = -Infinity;
  const put = (v) => { if (v < lo) lo = v; if (v > hi) hi = v; };
  const box = w || d ? [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]] : [[0, 0]];
  L.segs.forEach((g, i) => {
    const s0 = i === 0 ? a : Math.max(a, g.s0), s1 = i === L.segs.length - 1 ? b : Math.min(b, g.s1); if (s1 < s0) return;
    const ends = [s0, s1].map((s) => at(L, s));
    for (const [u, v] of box) {
      for (const e of ends) put(dot(dir, e.p) + u * dot(dir, e.u) + v * dot(dir, e.v));
      if (g.kind === 'line') continue;
      const c0 = Math.max(0, s0 - g.s0), c1 = Math.min(g.s1 - g.s0, s1 - g.s0);
      if (g.kind === 'arc') {
        const off = g.axis === 'weak' ? u : v, A = (g.side * g.R + off) * dot(dir, g.w), B = (g.side * g.R + off) * g.side * dot(dir, g.F.t);
        for (const f of turns(A, B, 0, c0 / g.R, c1 / g.R)) { const q = placed(g, f * g.R); put(dot(dir, q.p) + u * dot(dir, q.u) + v * dot(dir, q.v)); }
      } else {
        // each fiber is a helix too: a turning vector and a climb
        const e = [g.B.to([1, 0, 0]), g.B.to([0, 1, 0]), g.B.axis].map((k) => dot(dir, k)), F = helixAt(g, 0), W = [0, 1].map((k) => F.p[k] + u * F.u[k] + v * F.v[k]);
        const A = e[0] * W[0] + e[1] * W[1], B = g.way * (e[1] * W[0] - e[0] * W[1]), C = e[2] * g.sa * g.R / g.ca, to = g.R / g.ca;
        for (const f of turns(A, B, C, c0 / to, c1 / to)) { const q = placed(g, f * to); put(dot(dir, q.p) + u * dot(dir, q.u) + v * dot(dir, q.v)); }
      }
    }
  });
  return [lo, hi];
}

const MOST = 3000;
export function stations(L, a = 0, b = L.dev, { err = 0.5, out = 0, least = 2 } = {}) {
  const xs = [a];
  for (const g of L.segs) {
    const s0 = Math.max(a, g.s0), s1 = Math.min(b, g.s1); if (s1 - s0 <= EPS) continue;
    let n = 1;
    if (g.kind !== 'line') {
      const R = 1 / g.k + out, step = 2 * Math.acos(Math.max(0, 1 - err / Math.max(R, err))), sweep = (s1 - s0) * g.k;
      n = clamp(Math.ceil(sweep / Math.max(step, 1e-6)), least, MOST);
      if (g.tau) n = Math.min(MOST, Math.max(n, Math.ceil(Math.abs(g.tau) * (s1 - s0) / (6 * D2R)), Math.ceil(g.th / (15 * D2R) * (s1 - s0) / (g.s1 - g.s0))));
    }
    if (s0 - xs[xs.length - 1] > EPS) xs.push(s0);
    for (let i = 1; i <= n; i++) xs.push(i === n ? s1 : s0 + (s1 - s0) * i / n);
  }
  if (b - xs[xs.length - 1] > EPS) xs.push(b);
  return xs;
}

export const radii = (L) => L.segs.map((g) => ({ a: g.s0, b: g.s1, R: g.k ? 1 / g.k : null, k: g.k, axis: g.axis || null, side: g.side || 0, twist: g.tau || 0, angle: g.kind === 'line' ? 0 : (g.s1 - g.s0) * g.k }));

export function sameWay(a, b, c, d) {
  const n = cross(sub(c, a), sub(d, b)), e = sub(add(a, c), add(b, d)), k = Math.abs(n[0]) > 0.4 * len(n) ? n[0] : Math.abs(n[1]) > 0.4 * len(n) ? n[1] : n[2];
  return dot(e, n) * (k < 0 ? -1 : 1) >= 0;
}

export function overlaps(L, w, d) {
  const size = Math.max(w, d), step = Math.max(size / 4, L.dev / 600), n = Math.max(2, Math.ceil(L.dev / step)), Q = Array.from({ length: n + 1 }, (_, i) => ({ s: L.dev * i / n, ...at(L, L.dev * i / n) })), h = L.dev / n;
  const cell = 2 * Math.hypot(w, d) + h, grid = new Map(), key = (p) => p.map((v) => Math.floor(v / cell)), far = Math.PI / 2 * size * 1.02 + 2 * h;
  Q.forEach((q, i) => { const k = key(q.p).join(); (grid.get(k) || grid.set(k, []).get(k)).push(i); });
  for (let i = 0; i < Q.length; i++) {
    const A = Q[i], [x, y, z] = key(A.p);
    for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (let c = -1; c < 2; c++) for (const j of grid.get([x + a, y + b, z + c].join()) || []) {
      const B = Q[j]; if (B.s - A.s < far) continue;
      const e = sub(B.p, A.p), half = (k, own) => own + Math.abs(dot(B.u, k)) * w / 2 + Math.abs(dot(B.v, k)) * d / 2 + Math.abs(dot(B.t, k)) * h / 2;
      if (Math.abs(dot(e, A.u)) < half(A.u, w / 2) - 0.01 && Math.abs(dot(e, A.v)) < half(A.v, d / 2) - 0.01 && Math.abs(dot(e, A.t)) < half(A.t, h / 2)) return { a: A.s, b: B.s };
    }
  }
  return null;
}

// ---- a part of it ----

const ORIGIN = new WeakMap();
const originOf = (c) => { let o = ORIGIN.get(c); if (!o) { const L = lineOf(c); o = { L, a: c.a || 0, p: at(L, c.a || 0).p }; ORIGIN.set(c, o); } return o; };
export function bentTo(c, x, u, v) { const o = originOf(c), q = pointOn(o.L, o.a + x, u, v); return [q[0] - o.p[0], q[1] - o.p[1], q[2] - o.p[2]]; }
export function bentFrom(c, q) { const o = originOf(c), n = nearest(o.L, add(q, o.p)); return { x: n.s - o.a, u: n.u, v: n.v }; }
export function planeX(c, face, u, v) {
  const { p, n } = face.plane, guess = face.x0 + face.ku * u + face.kv * v, off = (x) => dot(sub(bentTo(c, x, u, v), p), n);
  let x = guess;
  for (let i = 0; i < 30; i++) { const f = off(x), g = (off(x + 0.01) - off(x - 0.01)) / 0.02; if (Math.abs(g) < 1e-3) return guess; const d = f / g; x -= clamp(d, -200, 200); if (Math.abs(d) < 1e-10) break; }
  return Math.abs(off(x)) < 1e-6 ? x : guess;
}
