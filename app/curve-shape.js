/* SPDX-License-Identifier: Apache-2.0 */
/**
 * curve-shape.js — the shapes a rolled member can have besides the one arc of curve.js: cleaned, checked, worked out from what a bender or a detailer
 * knows, cut in two, put end to end, mirrored, and put in the world. No DOM. Millimeters, degrees. The line itself is curve-line.js, which says what each field is.
 *
 *   cleanShape(raw)            → a curve of `kind` runs or helix as it is stored, or null. Untrusted input: one bad figure and nothing of it is taken
 *   shapeFault(curve, chord, profile) → null or { key, fills }: why this section cannot follow it (text 'curve.err.' + key)
 *   tight(L, profile, fy)      → null or { R, D, ratio, strain, alpha }: the tightest bend when the bender has to say whether it can be made (below)
 *   arcFrom({ R, chord, rise, a, dev })       any two → all five; helixFrom({ R, turn, H, climb, pitch }) R and two of the others → all. { error } when they cannot be
 *   closeRuns(runs, chord, i)  → the runs with straight run i as long as it takes for the ends to be `chord` apart, or null
 *   toRuns(curve, chord)       → the runs of one arc, or of a straight member (curve null)     mergeRuns(runs) → without the joints that are none
 *   stretch(curve, chord, a, b) → the curve of the stretch from a to b along the line (null: straight); an arc of curve.js gives one again
 *   turnedOver(curve, S, { swap, flip }) → seen on another section: S [[a, b], [c, d]] takes a direction (u, v) of the old one to the new; swap: started
 *                                from its other end; flip: a mirror image (a helix climbs the other way round)
 *   placeAt(curve, P, T, V, chord, from) → { start, end, rotation } of the member whose line is at P going T, its section's v along V, at the distance from (0) along it
 *   lineOfMember(m)            → { L, F, at(s), nearest(p), bounds(w, d) } in the world, for any member (a straight one is a line of one run), or null when it has no length
 *   seenAt(m, end) / seenBy(m, p) → what a joint sees of a member of several runs or a helix: a straight copy that touches it at that end, or where it is nearest p. Any other
 *                                member is given back as it is
 */
import { lineOf, at, nearest, reach, overlaps } from './curve-line.js';
import { frame, toWorld, add, mul, dot, sub } from './geom.js';

export const MAX_RUNS = 40, MAX_TURNS = 20, LIMIT = 1e6, SHUT = 0.05;   // SHUT: mm a member's ends may be from where its line ends (figures are rounded)
const D2R = Math.PI / 180;
const r6 = (v) => Math.round(v * 1e6) / 1e6 + 0, r9 = (v) => Math.round(v * 1e9) / 1e9 + 0;
const num = (v) => (typeof v === 'number' ? v : typeof v === 'string' && v.trim() !== '' && v.length < 40 ? Number(v) : NaN);
const axisOf = (v) => (v === 'weak' ? 'weak' : v === 'strong' ? 'strong' : null), sideOf = (v) => (num(v) === -1 ? -1 : num(v) === 1 ? 1 : 0);
const ENDS = ['start', 'end', 'both'];

function cleanRun(r) {
  if (!r || typeof r !== 'object' || Array.isArray(r)) return null;
  if (r.L !== undefined) { const L = r6(num(r.L)); return L >= 0.01 && L <= LIMIT && r.R === undefined ? { L } : null; }
  const R = r6(num(r.R)), a = r9(num(r.a)), axis = axisOf(r.axis), side = sideOf(r.side);
  return R >= 1 && R <= LIMIT && a >= 0.001 && a < 360 && axis && side ? { R, a, axis, side } : null;
}
export function cleanShape(c) {
  if (!c || typeof c !== 'object' || Array.isArray(c)) return null;
  const cut = ENDS.includes(c.chordCut) ? { chordCut: c.chordCut } : {};   // these ends are cut square to the line between the ends, not to the piece's own
  if (c.kind === 'runs') {
    if (!Array.isArray(c.runs) || !c.runs.length || c.runs.length > MAX_RUNS) return null;
    const runs = c.runs.map(cleanRun);
    if (runs.some((r) => !r) || !runs.some((r) => r.R) || runs.reduce((s, r) => s + (r.L ?? r.R * r.a * D2R), 0) > LIMIT) return null;
    return { kind: 'runs', runs, ...cut };
  }
  if (c.kind === 'helix') {
    const R = r6(num(c.R)), turn = r9(num(c.turn)), H = r6(num(c.H)), axis = axisOf(c.axis), side = sideOf(c.side);
    if (!(R >= 1 && R <= LIMIT) || !(Math.abs(turn) >= 0.1 && Math.abs(turn) <= 360 * MAX_TURNS) || !(Math.abs(H) <= LIMIT) || !axis || !side) return null;
    return { kind: 'helix', R, turn, H, axis, side, ...cut };
  }
  return null;
}

const mm = (v) => String(Math.round(v * 10) / 10);
/** How far the section reaches in the plane of a bend. */
export const depthIn = (profile, axis) => (axis === 'weak' ? profile.width : profile.depth);
const FAULTS = new Map();
export function shapeFault(c, chord, profile) {
  const key = JSON.stringify([c.kind === 'runs' ? c.runs : [c.R, c.turn, c.H, c.axis, c.side], profile.width, profile.depth, profile.kind]);
  let f = FAULTS.get(key);
  if (f === undefined) { f = figure(c, profile); if (FAULTS.size > 4000) FAULTS.clear(); FAULTS.set(key, f); }
  if (f) return f;
  const L = lineOf(c);
  return Math.abs(L.chord - chord) > SHUT ? { key: 'chord', fills: { is: mm(L.chord), was: mm(chord) } } : null;
}
function figure(c, profile) {
  if (profile.kind === '2L') return { key: 'double', fills: {} };
  const L = lineOf(c);
  for (const g of L.segs) { const h = g.k ? depthIn(profile, g.axis) / 2 : 0, R = g.k ? 1 / g.k : Infinity; if (R <= h + 0.01) return { key: 'inner', fills: { r: mm(R), min: mm(h) } }; }
  const o = overlaps(L, profile.width, profile.depth);
  if (o) return { key: 'crossed', fills: { a: mm(o.a), b: mm(o.b) } };
  return L.chord < 1 ? { key: 'closed', fills: {} } : null;
}

/**
 * Is a bend tight for its section? AISC Design Guide 33 (2018), 3.2: the strain at the outermost fiber is e = yo / R (eq. 3-1, yo half the depth in the plane of the
 * bend for a section that is even about it) and alpha = e / (Fy / E) (eq. 3-2); over alpha = 12 it sends you to an experienced bender. It gives no least
 * radius that holds everywhere, and 3.1 says only the bender can: so this is a question to put to him, never a yes or a no.
 */
export const ALPHA_ASK = 12, E_STEEL = 200000;
export function tight(L, profile, fy = 345) {
  let worst = null;
  for (const g of L.segs) if (g.k) { const D = depthIn(profile, g.axis), strain = D / 2 * g.k; if (!worst || strain > worst.strain) worst = { R: 1 / g.k, D, ratio: 1 / g.k / D, strain, alpha: strain * E_STEEL / fy, axis: g.axis }; }
  return worst && worst.alpha > ALPHA_ASK ? worst : null;
}

// ---- worked out from what is known ----

/** One arc from two of: R radius, chord, rise, a its angle (degrees), dev its length. */
export function arcFrom(q) {
  const has = (k) => q[k] !== undefined && q[k] !== null && q[k] !== '', g = Object.fromEntries(['R', 'chord', 'rise', 'a', 'dev'].filter(has).map((k) => [k, Number(q[k])])), n = Object.keys(g);
  if (n.length !== 2) return { error: 'two' };
  if (n.some((k) => !(g[k] > 0) || !Number.isFinite(g[k]))) return { error: 'over-zero' };
  if (g.a >= 360) return { error: 'full' };
  let R, x;   // x: half the angle
  const { chord: c, rise: s, dev: d } = g;
  if (g.a) { x = g.a * D2R / 2; R = g.R ?? (c ? c / 2 / Math.sin(x) : s ? s / (1 - Math.cos(x)) : d / (2 * x)); }
  else if (g.R) {
    R = g.R;
    if (c) { if (c > 2 * R + 1e-9) return { error: 'chord-long' }; x = Math.asin(Math.min(1, c / 2 / R)); }
    else if (s) { if (s >= 2 * R) return { error: 'rise-long' }; x = Math.acos(1 - s / R); }
    else x = d / R / 2;
  } else if (c && s) { R = (c * c / 4 + s * s) / (2 * s); x = 2 * Math.atan(2 * s / c); }
  else {
    // the length and the chord, or the rise: no closed form. sin(x) / x falls from 1; (1 - cos x) / 2x rises to a most at x = 2.331
    const [f, hi] = c ? [(y) => c / d - Math.sin(y) / y, Math.PI] : [(y) => (1 - Math.cos(y)) / (2 * y) - s / d, 2.331122370414423];
    if (c ? c >= d : f(hi) < 0) return { error: c ? 'dev-short' : 'rise-dev' };
    let a = 1e-9, b = hi; for (let i = 0; i < 200 && b - a > 1e-15; i++) { x = (a + b) / 2; if (f(x) < 0) a = x; else b = x; }
    R = d / (2 * x);
  }
  if (!(x > 0) || x >= Math.PI - 1e-12) return { error: 'full' };
  return { R, chord: 2 * R * Math.sin(x), rise: R * (1 - Math.cos(x)), a: 2 * x / D2R, dev: 2 * R * x };
}

/** A helix from its radius in plan and two of: turn (degrees), H, climb (degrees from level), pitch (climbed in a full turn). turn and H may be negative. */
export function helixFrom(q) {
  const has = (k) => q[k] !== undefined && q[k] !== null && q[k] !== '', R = Number(q.R), n = ['turn', 'H', 'climb', 'pitch'].filter(has), v = Object.fromEntries(n.map((k) => [k, Number(q[k])]));
  if (!(R > 0) || !Number.isFinite(R)) return { error: 'radius' };
  if (n.length !== 2 || (has('climb') && has('pitch'))) return { error: 'helix-two' };
  if (n.some((k) => !Number.isFinite(v[k]))) return { error: 'number' };
  if (has('climb') && !(v.climb > 0 && v.climb < 90)) return { error: 'climb' };
  const pitch = has('pitch') ? Math.abs(v.pitch) : has('climb') ? 2 * Math.PI * R * Math.tan(v.climb * D2R) : null;
  if (pitch !== null && !(pitch > 0)) return { error: 'climb' };
  const turn = has('turn') ? v.turn : Math.abs(v.H) / pitch * 360, H = has('H') ? v.H : Math.abs(v.turn) / 360 * pitch;
  if (!turn) return { error: 'turn' };
  const th = Math.abs(turn) * D2R, dev = Math.hypot(R * th, H);
  return { R, turn, H, climb: Math.atan2(Math.abs(H), R * th) / D2R, pitch: Math.abs(H) / th * 2 * Math.PI, dev, bend: R * (1 + (H / (R * th)) ** 2) };   // bend: the radius the bender rolls to, larger than the one in plan
}

export function closeRuns(runs, chord, i) {
  if (runs[i]?.L === undefined) return null;
  // all that comes after the straight run only moves along with it: the line from start to end is E + t · l
  const L = lineOf({ kind: 'runs', runs }), g = L.segs[i], t = g.F.t, E = [L.chord, 0, 0], B = dot(E, t), C = L.chord ** 2 - chord ** 2, D = B * B - C;
  if (D < 0) return null;
  const all = [-B - Math.sqrt(D), -B + Math.sqrt(D)].filter((l) => runs[i].L + l >= 0.01).sort((a, b) => Math.abs(a) - Math.abs(b));
  return all.length ? runs.map((r, k) => (k === i ? { L: r6(r.L + all[0]) } : r)) : null;
}

// ---- cut in two, put end to end, seen another way ----

export function toRuns(c, chord) {
  if (!c) return [{ L: r6(chord) }];
  if (c.kind === 'runs') return c.runs.map((r) => ({ ...r }));
  if (c.kind) return null;
  const g = lineOf(c, chord).segs[0];
  return [{ R: r6(g.R), a: r9(g.a / D2R), axis: g.axis, side: g.side }];
}
export function mergeRuns(runs) {
  const out = [];
  for (const r of runs) {
    const p = out[out.length - 1];
    if (p && p.L !== undefined && r.L !== undefined) p.L = r6(p.L + r.L);
    else if (p && p.R && r.R && Math.abs(p.R - r.R) <= Math.max(0.01, 1e-6 * p.R) && p.axis === r.axis && p.side === r.side && p.a + r.a < 360) p.a = r9(p.a + r.a);
    else out.push({ ...r });
  }
  return out;
}
export function stretch(c, chord, a, b) {
  if (!c) return null;
  const L = lineOf(c, chord);
  if (c.kind === 'helix') { const k = (b - a) / L.dev; return { kind: 'helix', R: c.R, turn: r9(c.turn * k), H: r6(c.H * k), axis: c.axis, side: c.side }; }
  const runs = [];
  for (const g of L.segs) { const l = Math.min(b, g.s1) - Math.max(a, g.s0); if (l > 0.01) runs.push(g.kind === 'line' ? { L: r6(l) } : { R: r6(g.R), a: r9(l / g.R / D2R), axis: g.axis, side: g.side }); }
  if (!runs.some((r) => r.R)) return null;
  if (!c.kind) return { rise: Math.round(L.segs[0].R * (1 - Math.cos((b - a) / L.segs[0].R / 2)) * 1000) / 1000 * L.segs[0].side, axis: c.axis };
  return { kind: 'runs', runs };
}
export function turnedOver(c, S, { swap = false, flip = false } = {}) {
  const over = ({ axis, side }) => { const q = axis === 'weak' ? [side, 0] : [0, side], u = S[0][0] * q[0] + S[0][1] * q[1], v = S[1][0] * q[0] + S[1][1] * q[1], weak = Math.abs(u) > Math.abs(v); return { axis: weak ? 'weak' : 'strong', side: (weak ? u : v) < 0 ? -1 : 1 }; };
  const cut = c.chordCut ? { chordCut: swap ? { start: 'end', end: 'start', both: 'both' }[c.chordCut] : c.chordCut } : {};
  if (c.kind === 'helix') return { kind: 'helix', R: c.R, turn: (swap !== flip ? -c.turn : c.turn), H: swap ? -c.H + 0 : c.H, ...over(c), ...cut };
  const runs = c.runs.map((r) => (r.R ? { R: r.R, a: r.a, ...over(r) } : { ...r }));
  return { kind: 'runs', runs: swap ? runs.reverse() : runs, ...cut };
}

// ---- in the world ----

const tidy = (n) => (Math.abs(n - Math.round(n)) < 1e-6 ? Math.round(n) : Math.round(n * 1e6) / 1e6) + 0;
/** The rotation (degrees) whose frame from start to end has its v along `want`. */
export function rotationTo(start, end, want) {
  const f = frame(start, end, 0), a = Math.atan2(-dot(want, f.u), dot(want, f.v)) / D2R;
  return tidy(((tidy(a) % 360) + 360) % 360) % 360;
}
export function placeAt(c, P, T, V, chord = 0, from = 0) {
  const L = lineOf(c, chord), q = at(L, from), U = [V[1] * T[2] - V[2] * T[1], V[2] * T[0] - V[0] * T[2], V[0] * T[1] - V[1] * T[0]];   // u = v × x
  const way = (i) => add(add(mul(T, q.t[i]), mul(U, q.u[i])), mul(V, q.v[i]));   // where the chord's axis i went
  const O = from ? sub(P, add(add(mul(way(0), q.p[0]), mul(way(1), q.p[1])), mul(way(2), q.p[2]))) : P, start = O.map(tidy), end = add(O, mul(way(0), L.chord)).map(tidy);
  return { start, end, rotation: rotationTo(start, end, way(2)) };
}
/** World points and directions of a line in the chord's axes. */
const turnTo = (F, q) => add(add(mul(F.x, q[0]), mul(F.u, q[1])), mul(F.v, q[2]));
export function lineOfMember(m) {
  const F = frame(m.start, m.end, m.rotation || 0);
  if (!(F.len > 0)) return null;
  const L = m.curve ? lineOf(m.curve, F.len) : lineOf({ kind: 'runs', runs: [{ L: F.len }] });
  const place = (s) => { const q = at(L, s); return { p: add(F.o, turnTo(F, q.p)), x: turnTo(F, q.t), u: turnTo(F, q.u), v: turnTo(F, q.v), k: q.k, R: q.k ? 1 / q.k : null, out: q.out, twist: q.twist, seg: q.seg }; };
  return {
    L, F, dev: L.dev, at: place,
    nearest: (p) => { const d = sub(p, F.o); return nearest(L, [dot(d, F.x), dot(d, F.u), dot(d, F.v)]); },
    /** The box the steel is in, its section w × d (nothing: the line itself). voff: a member drawn by its top or bottom has its line moved by it. */
    bounds: (w = 0, d = 0, voff = 0) => { const o = toWorld(F, 0, 0, voff), r = [0, 1, 2].map((i) => reach(L, [F.x[i], F.u[i], F.v[i]], w, d)); return { min: r.map((q, i) => q[0] + o[i]), max: r.map((q, i) => q[1] + o[i]) }; },
  };
}
function touching(m, W, s) {
  const q = W.at(s), { curve, ...rest } = m, start = add(q.p, mul(q.x, -s)), end = add(q.p, mul(q.x, W.dev - s));
  if (s <= 0) start.splice(0, 3, ...m.start); if (s >= W.dev) end.splice(0, 3, ...m.end);
  const near = (v) => (Math.abs(v - Math.round(v)) < 1e-5 ? Math.round(v) : v);
  return { ...rest, start: start.map(near), end: end.map(near), rotation: rotationTo(start, end, q.v) };
}
export function seenAt(m, end) { if (!m.curve?.kind) return m; const W = lineOfMember(m); return touching(m, W, end === 'start' ? 0 : W.dev); }
export function seenBy(m, p) { if (!m.curve?.kind) return m; const W = lineOfMember(m); return touching(m, W, Math.max(0, Math.min(W.dev, W.nearest(p).s))); }
