/* SPDX-License-Identifier: Apache-2.0 */
/**
 * shell.js — plates that are rolled, folded or twisted into a shape made of straight lines: cylinders, cones, eccentric cones, square to
 * round pieces, hoppers, twisted strips, helical bands and warped plates. Their flat pattern and what it costs to form them. No DOM. Millimeters.
 *
 * `member.shell` on a plate member; the member's line, start to end, is the axis (its length H the height). Local points are [u, v, z] in the
 * member's frame, z along the axis; angles in degrees from u toward v. Every size is on the middle of the plate's thickness.
 *   { kind: 'cone', s0, s1, off?, from, to, cut0?, cut1?, gap?, k?, ops?, bev?, bev0?, bev1? }
 *       s0, s1   the section at the start and at the end: { r } a circle, or { a, b, r } a rectangle a (along u) × b (along v) with corners of radius r
 *       off      [u, v] of the end section's center       from, to   the stretch of the turn this plate is, up to a whole turn
 *       cut0/1   { tilt, dir } the end cut by a plane through the section's center, rising `tilt` degrees toward `dir`
 *       gap      the opening left at each seam (half is taken off each edge)      k   the K factor of the bend allowance (0.5 when left out)
 *       over     the plate goes on past `from` and `to`, each seam edge straight and so far (mm) outside the ruling there and parallel to it: a lap as wide at one end as at the other (file version 50). Only on a
 *                right cone or cylinder with circles at both ends, not cut, not a whole turn, without a gap
 *       ops      [{ at, z, d, aim }] openings: at angle `at` and height z; aim 'flat' a round hole cut in the flat plate, 'level' for a pipe of
 *                diameter d that points at the axis, 'square' for one square to the plate
 *       rim      { kind: 'round', at, z, d } the plate is a disc, a circle d across on the flat pattern with its center at angle `at` and height z: a pad that lies on a cylinder
 *                (file version 48). Only on a cylinder with square ends, without a gap or bevels; the rest of the record has to reach round it
 *       bev      bevels: bev on the seam edges, bev0 and bev1 on the start and end edges { a (degrees), face (root face), side 'out' | 'in' | 'both' }
 *   { kind: 'twist', w, turn, lim? }                  a strip w wide that turns `turn` degrees about its middle line
 *   { kind: 'helix', r0, r1, h, from, to, low?, lim? }    a band round the axis from angle `from` to `to` while it climbs H: r0 = r1 upright and h high (up
 *                                                     from the line), else flat from radius r0 to r1 (h left out)
 *                                                     low: an upright one is cut level so far above the start of the line, where it would hang lower
 *   { kind: 'warp', e0, e1, lim? }                    between two straight edges: start ± e0 and end ± e1 ([u, v, z] each)
 *       lim      how much the steel may be stretched to form it, % (1 when left out, up to 5)
 *
 *   cleanShell(raw) → the record or null            checkShell(rec, H, t) → null or { code, … } (shell.err.*)
 *   shellOf(rec, H, t) → the formed plate and its pattern, kept for the next time it is asked:
 *     outline (as plate.js, x along the girth or the length, seen from outside), sides (which edge each stretch of it is: 'A' start, 'B' end, '0' '1' seams, 'R' the rim of a disc), rim { c, r, at(s) → [f, f] } of a disc,
 *     L, w, place(s, f, v) → local, flat(s, f) → [x, y], find(x, y) → { s, f }, at(x, y, v) → local, breaks (stations that need an edge),
 *     frame { o, x, u, v } the plane that touches it at its middle, area, area3, err (mm), strain { max, min, mm }, roll { R, eps }, lens
 */
import { bulgeThrough, fitOutline, loopArea, loopLength, tessellate, inPolygon } from './plate.js';
import { add, sub, mul, dot, cross, norm, len, lerp } from './geom.js';

export const SHELL_KINDS = ['cone', 'twist', 'helix', 'warp'], AIMS = ['flat', 'level', 'square'], MAX_OPS = 12;
export const LIMIT = 1, LIMIT_MAX = 5;
const RAD = Math.PI / 180, FINE = 0.25, MAX_LEN = 60000, MAX_R = 15000;
const r3 = (v) => Math.round(v * 1000) / 1000 + 0, r4 = (v) => Math.round(v * 1e4) / 1e4 + 0;
const num = (v, lo, hi) => { const n = typeof v === 'number' ? v : typeof v === 'string' && v.trim() ? Number(v) : NaN; return Number.isFinite(n) && n >= lo && n <= hi ? n : null; };

function cleanSection(q, most = MAX_R) {
  if (!q || typeof q !== 'object') return null;
  const r = num(q.r, 0.5, most); if (r === null) return null;
  if (q.a === undefined && q.b === undefined) return { r: r3(r) };
  const a = num(q.a, 1, 2 * MAX_R), b = num(q.b, 1, 2 * MAX_R); if (a === null || b === null || 2 * r > Math.min(a, b) + 1e-6) return null;
  return Math.abs(a - 2 * r) < 1e-3 && Math.abs(b - 2 * r) < 1e-3 ? { r: r3(r) } : { a: r3(a), b: r3(b), r: r3(r) };
}
const cleanCut = (c) => { const tilt = num(c?.tilt, -80, 80), dir = num(c?.dir ?? 0, -720, 720); return tilt && dir !== null ? { tilt: r4(tilt), dir: r4(((dir % 360) + 360) % 360) } : null; };
const cleanBevel = (b) => { const a = num(b?.a, 5, 70), face = num(b?.face ?? 0, 0, 200); return a !== null && face !== null ? { a: r4(a), face: r3(face), side: ['out', 'in', 'both'].includes(b.side) ? b.side : 'out' } : null; };
const vec = (v) => (Array.isArray(v) && v.length === 3 && v.every((q) => num(q, -20000, 20000) !== null) ? v.map((q) => r3(Number(q))) : null);

/** The record from an untrusted value, only what it knows, in one order of its keys; null when it is not one. */
export function cleanShell(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const lim = raw.lim === undefined ? null : num(raw.lim, 0.05, LIMIT_MAX), withLim = lim !== null && Math.abs(lim - LIMIT) > 1e-9 ? { lim: r4(lim) } : {};
  if (raw.kind === 'cone') {
    const rMost = MAX_R + (raw.rim ? 100 : 0);   // a round pad lies on the outside of the largest cylinder
    const s0 = cleanSection(raw.s0, rMost), s1 = cleanSection(raw.s1, rMost), from = num(raw.from ?? 0, -720, 720), to = num(raw.to ?? 360, -720, 1080);
    if (!s0 || !s1 || from === null || to === null || !(to - from >= 1) || to - from > 360.0001) return null;
    const off = Array.isArray(raw.off) ? raw.off.slice(0, 2).map((v) => num(v, -MAX_R, MAX_R)) : [], k = num(raw.k, 0.3, 0.5), gap = num(raw.gap, 0, 25), turn = 360 * Math.floor(from / 360);
    const ops = (Array.isArray(raw.ops) ? raw.ops.slice(0, MAX_OPS) : []).map((o) => { const at = num(o?.at, -720, 720), z = num(o?.z, 0, MAX_LEN), d = num(o?.d, 1, 2 * MAX_R); return at === null || z === null || d === null ? null : { at: r4(((at % 360) + 360) % 360), z: r3(z), d: r3(d), aim: AIMS.includes(o.aim) ? o.aim : 'flat' }; }).filter(Boolean);
    const c0 = cleanCut(raw.cut0), c1 = cleanCut(raw.cut1), b = cleanBevel(raw.bev), b0 = cleanBevel(raw.bev0), b1 = cleanBevel(raw.bev1);
    const over = raw.over === undefined || raw.over === null ? 0 : num(raw.over, 1, 150); if (over === null || (over && (raw.rim || gap || c0 || c1 || s0.a !== undefined || s1.a !== undefined || off.some((v) => v) || to - from > 359))) return null;   // one that is not right would be made without its laps
    let rim = null; if (raw.rim !== undefined && raw.rim !== null) {   // one that is not right is not made into a plate with four sides
      const q = raw.rim, at = num(q?.at, -720, 720), z = num(q?.z, 0, MAX_LEN), d = num(q?.d, 10, 2 * MAX_R); if (q?.kind !== 'round' || at === null || z === null || d === null || s0.a !== undefined || s1.a !== undefined || s0.r !== s1.r || off.some((v) => v) || gap || c0 || c1 || b || b0 || b1) return null;
      rim = { kind: 'round', at: r4(((at % 360) + 360) % 360), z: r3(z), d: r3(d) };
    }
    return { kind: 'cone', s0, s1, ...(off.length === 2 && off.every((v) => v !== null) && off.some((v) => Math.abs(v) >= 5e-4) ? { off: off.map(r3) } : {}), from: r4(from - turn), to: r4(Math.min(to, from + 360) - turn),
      ...(c0 ? { cut0: c0 } : {}), ...(c1 ? { cut1: c1 } : {}), ...(gap ? { gap: r3(gap) } : {}), ...(over ? { over: r3(over) } : {}), ...(k !== null && k < 0.5 ? { k: r4(k) } : {}), ...(ops.length ? { ops } : {}), ...(b ? { bev: b } : {}), ...(b0 ? { bev0: b0 } : {}), ...(b1 ? { bev1: b1 } : {}), ...(rim ? { rim } : {}) };
  }
  if (raw.kind === 'twist') { const w = num(raw.w, 5, 6000), turn = num(raw.turn, -3600, 3600); return w === null || !turn ? null : { kind: 'twist', w: r3(w), turn: r4(turn), ...withLim }; }
  if (raw.kind === 'helix') {
    const r0 = num(raw.r0, 10, MAX_R), r1 = num(raw.r1, 10, MAX_R), from = num(raw.from, -3600, 3600), to = num(raw.to, -3600, 3600); if ([r0, r1, from, to].includes(null) || Math.abs(to - from) < 1 || Math.abs(to - from) > 1440) return null;
    const up = Math.abs(r0 - r1) < 1e-3, h = num(raw.h, 5, 6000), low = num(raw.low, 0.5, 6000); if (up && h === null) return null;
    return { kind: 'helix', r0: r3(Math.min(r0, r1)), r1: r3(Math.max(r0, r1)), ...(up ? { h: r3(h) } : {}), from: r4(from), to: r4(to), ...(up && low !== null && low < h - 4 ? { low: r3(low) } : {}), ...withLim };
  }
  if (raw.kind === 'warp') { const e0 = vec(raw.e0), e1 = vec(raw.e1); return e0 && e1 && len(e0) >= 2.5 && len(e1) >= 2.5 ? { kind: 'warp', e0, e1, ...withLim } : null; }
  return null;
}

// ---- the surface of each kind: ruling(q) → { A, B } and, where the plate is flat along the ruling, its normal N ----

const isRound = (s) => s.a === undefined;
/** The centers of the four corners of a section, the one between angles 90k and 90(k + 1) at k. */
const corners = (s, c) => { const a = isRound(s) ? 0 : s.a / 2 - s.r, b = isRound(s) ? 0 : s.b / 2 - s.r; return [[a, b], [-a, b], [-a, -b], [a, -b]].map(([u, v]) => [c[0] + u, c[1] + v]); };
const sided = (rec) => !isRound(rec.s0) || !isRound(rec.s1);
/** cos and sin that are exact at the quarters, so that a square end is square to the last figure. */
const cs = (deg) => { const d = ((deg % 360) + 360) % 360, e = Math.round(d / 90); return Math.abs(d - 90 * e) < 1e-9 ? [[1, 0], [0, 1], [-1, 0], [0, -1]][e % 4] : [Math.cos(d * RAD), Math.sin(d * RAD)]; };

/** The ruling of a cone at { deg, e }: at a multiple of 90 degrees e is how far along the flat side it is, 0 to 1. */
function coneRuling(rec, H) {
  const c0 = corners(rec.s0, [0, 0]), c1 = corners(rec.s1, rec.off || [0, 0]), planes = [rec.cut0, rec.cut1].map((c) => (c ? [Math.tan(c.tilt * RAD), ...cs(c.dir)] : null));
  const pick = (c, deg, e, own) => { const q = ((deg % 360) + 360) % 360, k = own ?? Math.floor(q / 90 + 1e-9) % 4; if (e === null) return c[k]; const p = c[(k + 3) % 4], n = c[k]; return [p[0] + (n[0] - p[0]) * e, p[1] + (n[1] - p[1]) * e]; };
  return ({ deg, e = null, k: own }) => {   // k: which quarter it is of, where it is next to the end of one
    const n = cs(deg), p = pick(c0, deg, e, own), q = pick(c1, deg, e, own), A = [p[0] + rec.s0.r * n[0], p[1] + rec.s0.r * n[1], 0], B = [q[0] + rec.s1.r * n[0], q[1] + rec.s1.r * n[1], H], d = sub(B, A), N = norm([n[0], n[1], -(d[0] * n[0] + d[1] * n[1]) / H]);
    // a plane cut: where the ruling, made longer if need be, meets z = z0 + tan · (along dir from the section's center)
    const meet = (pl, z0, c) => { const g = (P) => P[2] - z0 - pl[0] * ((P[0] - c[0]) * pl[1] + (P[1] - c[1]) * pl[2]), a = g(A), b = g(B); return a / (a - b); };
    const fA = planes[0] ? meet(planes[0], 0, [0, 0]) : 0, fB = planes[1] ? meet(planes[1], H, rec.off || [0, 0]) : 1;
    return { A: fA ? lerp(A, B, fA) : A, B: fB !== 1 ? lerp(A, B, fB) : B, N, fA, fB, r: [rec.s0.r + (rec.s1.r - rec.s0.r) * fA, rec.s0.r + (rec.s1.r - rec.s0.r) * fB] };
  };
}
/** How far a cone is walked past its seams for its edges to lie `over` outside them, degrees: enough at its narrow end. null: it cannot be. */
function pastSeams(rec, H) {
  if (!rec.over) return 0; const dr = Math.abs(rec.s1.r - rec.s0.r), k = dr / Math.hypot(dr, H), r = Math.min(rec.s0.r, rec.s1.r), x = rec.over * k / r; if (x > 0.8 || rec.over / r > 1.5) return null;
  const e = (k > 1e-9 ? Math.asin(x) / k : rec.over / r) / RAD * 1.02 + 0.02; return rec.to - rec.from + 2 * e > 359.9 ? null : e;
}
/** The values to walk: [{ deg, e }] every quarter degree, both ends of each flat side among them, and where a stretch may not be passed over. */
function coneWalk(rec, H, t) {
  const out = [], hard = new Set(), flat = sided(rec), side = 8, off = (rec.off || [0, 0]), c0 = corners(rec.s0, [0, 0]), c1 = corners(rec.s1, off);
  const long = (deg) => { const k = Math.round(((deg % 360) + 360) % 360 / 90) % 4, d = (c) => Math.hypot(c[k][0] - c[(k + 3) % 4][0], c[k][1] - c[(k + 3) % 4][1]); return Math.max(d(c0), d(c1)) > 1e-6; };
  const more = pastSeams(rec, H), from0 = rec.from - more, to0 = rec.to + more, stops = [from0]; if (more) stops.push(rec.from); for (let k = Math.ceil(rec.from / 90 + 1e-9); 90 * k < rec.to - 1e-9; k++) stops.push(90 * k); if (more) stops.push(rec.to); stops.push(to0);
  const across = (deg, a, b) => { const n = side * (b - a); for (let i = 0; i <= n; i++) out.push({ deg, e: a + i / side }); hard.add(out.length - 1 - n).add(out.length - 1); };
  if (flat && long(stops[0])) across(stops[0], 0.5, 1);
  stops.forEach((a, i) => {
    if (i === stops.length - 1) return;
    const b = stops[i + 1], n = 2 * Math.max(1, Math.ceil((b - a) / FINE / 2 - 1e-9)), from = out.length;
    for (let j = 0; j <= n; j++) { const deg = j === n ? b : a + (b - a) * j / n; if (j === n) out.push(flat && Math.abs(b / 90 - Math.round(b / 90)) < 1e-9 ? { deg, e: 0 } : { deg }); else if (j || !flat) { if (j || !out.length) out.push({ deg }); } else if (!out.length) out.push({ deg, e: Math.abs(a / 90 - Math.round(a / 90)) < 1e-9 ? 1 : null }); }
    hard.add(Math.max(0, from - 1)).add(out.length - 1);
    if (flat && long(b)) { out.pop(); across(b, 0, i === stops.length - 2 ? 0.5 : 1); }
  });
  return { walk: out, hard };
}

function surfaceOf(rec, H, t) {
  if (rec.kind === 'cone') { const at = coneRuling(rec, H), { walk, hard } = coneWalk(rec, H, t); return { rulings: walk.map((q) => ({ ...at(q), q })), hard, flat: true, at }; }
  const list = (n, f) => Array.from({ length: n + 1 }, (_, i) => f(i / n)), ends = (n) => new Set([0, n]);
  if (rec.kind === 'twist') {
    const n = 2 * Math.max(24, Math.min(1000, Math.ceil(Math.abs(rec.turn) / 2))), w = rec.w / 2, at = (s) => { const a = rec.turn * RAD * s, c = Math.cos(a), q = Math.sin(a), k = rec.turn * RAD; return { A: [-w * c, -w * q, H * s], B: [w * c, w * q, H * s], TA: [w * q * k, -w * c * k, H], TB: [-w * q * k, w * c * k, H] }; };
    return { rulings: list(n, at), hard: ends(n), flat: false, at };
  }
  if (rec.kind === 'helix') {
    const lo = Math.min(rec.from, rec.to), hi = Math.max(rec.from, rec.to), sg = Math.sign(rec.to - rec.from), da = (hi - lo) * RAD, up = rec.h !== undefined, n = 2 * Math.ceil((hi - lo) / FINE / 2);
    const at = (s) => { const [c, q] = cs(lo + (hi - lo) * s), z = sg > 0 ? H * s : H * (1 - s), P = (r, dz = 0) => [r * c, r * q, z + dz], T = (r) => [-r * q * da, r * c * da, sg * H]; return up ? { A: P(rec.r0, Math.max(0, (rec.low || 0) - z)), B: P(rec.r0, rec.h), N: [c, q, 0] } : { A: P(rec.r1), B: P(rec.r0), TA: T(rec.r1), TB: T(rec.r0) }; };
    const rulings = list(n, at), hard = ends(n), k = up && rec.low ? (sg > 0 ? rec.low / H : 1 - rec.low / H) : 0;   // where the level cut ends the plate has a corner: a ruling is moved there
    if (k > 0 && k < 1) { const i = Math.max(1, Math.min(n - 1, Math.round(k * n))); rulings[i] = at(k); hard.add(i); }
    return { rulings, hard, flat: up, at, kinks: k > 0 && k < 1 ? [k] : [] };
  }
  const A0 = mul(rec.e0, -1), A1 = [-rec.e1[0], -rec.e1[1], H - rec.e1[2]], B0 = rec.e0, B1 = [rec.e1[0], rec.e1[1], H + rec.e1[2]], TA = sub(A1, A0), TB = sub(B1, B0);
  const at = (s) => ({ A: lerp(A0, A1, s), B: lerp(B0, B1, s), TA, TB });
  return { rulings: list(96, at), hard: ends(96), flat: false, at };
}
const normalAt = (g, f) => (g.N ? g.N : norm(cross(lerp(g.TA, g.TB, f), sub(g.B, g.A))));

// ---- laying it flat ----

const FS = [0, 0.25, 0.5, 0.75, 1], WS = [7, 32, 12, 32, 7].map((w) => w / 90);
/** Point P at distance p from a and q from b, on the right of the way a → b (the plate goes on that way). */
function reach(a, b, p, q) { const dx = b[0] - a[0], dy = b[1] - a[1], w = Math.hypot(dx, dy), x = (w * w + p * p - q * q) / (2 * w), y = Math.sqrt(Math.max(0, p * p - x * x)); return [a[0] + (dx * x + dy * y) / w, a[1] + (dy * x - dx * y) / w]; }
function layFlat(R, flat, shift) {
  const P = (g) => (shift ? [add(g.A, mul(g.N, -shift)), add(g.B, mul(g.N, -shift))] : [g.A, g.B]);
  let [A, B] = P(R[0]), a = [0, 0], b = [0, len(sub(B, A))]; const out = [[a, b]];
  for (let i = 1; i < R.length; i++) {
    const [A1, B1] = P(R[i]); let la = len(sub(A1, A)), lb = len(sub(B1, B)); const w1 = len(sub(B1, A1)); let a1, b1;
    if (flat) { a1 = reach(a, b, la, len(sub(A1, B))); b1 = add2(a1, turnTo(a1, b, lb, w1)); }
    else {
      // the lengths across the width as a straight line by least squares, so that what is stretched and what is pressed together even out
      const l = FS.map((f) => len(sub(lerp(A1, B1, f), lerp(A, B, f)))), m = l.reduce((s, v, j) => s + WS[j] * v, 0), k = 12 * l.reduce((s, v, j) => s + WS[j] * (FS[j] - 0.5) * (v - m), 0);
      la = m - k / 2; lb = m + k / 2; const D = sq(sub(A1, B)) - sq(sub(B1, A)), w0 = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const lay = (d) => { const p = reach(a, b, la, d), q = add2(p, turnTo(p, b, lb, w1)); return [p, q, d * d - ((q[0] - a[0]) ** 2 + (q[1] - a[1]) ** 2) - D]; };
      let d0 = Math.hypot(w0, la), d1 = d0 + la * 1e-3, y0 = lay(d0), y1 = lay(d1); for (let j = 0; j < 30 && Math.abs(y1[2]) > 1e-10 && Math.abs(y1[2] - y0[2]) > 1e-14; j++) { const d = d1 - y1[2] * (d1 - d0) / (y1[2] - y0[2]); d0 = d1; y0 = y1; d1 = d; y1 = lay(d); }
      [a1, b1] = y1;
    }
    out.push([a1, b1]); a = a1; b = b1; A = A1; B = B1;
  }
  return out;
}
const sq = (v) => dot(v, v), add2 = (a, b) => [a[0] + b[0], a[1] + b[1]];
/** From a1, the other edge's next point: w1 away from a1 and lb from b, on the side the plate goes on. */
function turnTo(a1, b, lb, w1) { const p = reach(b, a1, lb, w1), q = mirrorOver(p, a1, b); const pick = (c) => (c[0] - a1[0]) * (b[1] - a1[1]) - (c[1] - a1[1]) * (b[0] - a1[0]); const r = pick(p) >= pick(q) ? p : q; return [r[0] - a1[0], r[1] - a1[1]]; }
function mirrorOver(p, a, b) { const dx = b[0] - a[0], dy = b[1] - a[1], k = ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy); return [2 * (a[0] + k * dx) - p[0], 2 * (a[1] + k * dy) - p[1]]; }

/** Points along a curve as few lines and arcs, none of the points more than tol off them: [[x, y, bulge]], the last point left out. */
export function fitArcs(pts, tol = 0.01) {
  const out = [], n = pts.length;
  const fits = (i, j) => {
    const a = pts[i], b = pts[j], k = j - i < 2 ? 0 : bulgeThrough(a, pts[(i + j) >> 1], b), w = Math.hypot(b[0] - a[0], b[1] - a[1]); if (!(w > 1e-9)) return null;
    const line = (p) => Math.abs((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0])) / w, some = [];
    for (let q = i + 1; q < j; q += Math.max(1, Math.floor((j - i) / 64))) some.push(pts[q]);
    if (some.every((p) => line(p) <= tol / 5)) return 0;
    if (Math.abs(k) > 0.7 || Math.abs(k) < 1e-9) return null;
    const h = w / 2 * (1 - k * k) / (2 * k), c = [(a[0] + b[0]) / 2 - (b[1] - a[1]) / w * h, (a[1] + b[1]) / 2 + (b[0] - a[0]) / w * h], r = Math.hypot(a[0] - c[0], a[1] - c[1]);
    return some.every((p) => Math.abs(Math.hypot(p[0] - c[0], p[1] - c[1]) - r) <= tol) ? k : null;
  };
  for (let i = 0; i < n - 1;) {
    let ok = i + 1, k = 0, step = 1; const go = (j) => { const q = fits(i, j); if (q === null) return false; ok = j; k = q; return true; };
    while (ok + step <= n - 1 && go(ok + step)) step *= 2;
    for (; step >= 1; step = Math.floor(step / 2)) while (ok + step <= n - 1 && go(ok + step)) { /* on */ }
    if (k === null) k = 0;
    out.push(k ? [pts[i][0], pts[i][1], k] : [pts[i][0], pts[i][1]]); i = ok;
  }
  return out;
}

/** What cannot be made at all, before anything is laid flat: null or { code, … }. t: the plate's thickness. */
function refuse(rec, H, t) {
  if (!(H >= 1) || H > MAX_LEN) return { code: 'height' };
  if (!(t > 0) || t > 200) return { code: 'thick' };
  if (rec.kind === 'cone') {
    for (const s of [rec.s0, rec.s1]) if (s.r < t / 2) return { code: isRound(s) ? 'small' : 'corner', min: t / 2 };
    const quarter = (a) => Math.abs(a / 90 - Math.round(a / 90)) < 1e-6;
    if (sided(rec) && !(quarter(rec.from) && quarter(rec.to))) return { code: 'seam-corner' };
    const reach = Math.max(rec.s0.a ?? 2 * rec.s0.r, rec.s0.b ?? 0, rec.s1.a ?? 2 * rec.s1.r, rec.s1.b ?? 0) / 2, out = Math.hypot(...(rec.off || [0, 0]));
    if (pastSeams(rec, H) === null) return { code: 'over' };
    if ((out + Math.abs(rec.s0.r - rec.s1.r) + reach * 0) / H > 60) return { code: 'flat' };   // next to a flat ring: rolled it cannot be
  }
  if (rec.kind === 'helix' && rec.r0 < t) return { code: 'small', min: t };
  return null;
}
const KEEP = new Map();
/** The formed plate and its pattern (see above). Throws nothing: what is wrong with it is in .bad. */
export function shellOf(rec, H, t) {
  H = r3(H); const key = JSON.stringify([rec, H, t]), had = KEEP.get(key); if (had) return had;
  const S = make(rec, H, t); if (KEEP.size >= 700) for (const k of [...KEEP.keys()].slice(0, 200)) KEEP.delete(k); KEEP.set(key, S); return S;
}
export const checkShell = (rec, H, t) => shellOf(rec, H, t).bad;

function make(rec, H, t) {
  const no = refuse(rec, H, t); if (no) return { bad: no, rec, H, t };
  const F = surfaceOf(rec, H, t), R = F.rulings, n = R.length - 1, bad = (code, more = {}) => ({ bad: { code, ...more }, rec, H, t });
  if (rec.kind === 'cone') for (const g of R) { if (!(g.fB - g.fA > 1e-6) || g.fA > 1 - 1e-6 || g.fB < 1e-6 || len(sub(g.B, g.A)) < 1) return bad('cuts'); if (Math.min(...g.r) < t / 2 || Math.min(g.fA, 1 - g.fB) < -3) return bad('cut-far'); }
  // a flat side narrows along its lines: a sloped cut may not go on past the place where they meet, there the plate would fold over itself
  if (sided2(rec) && (rec.cut0 || rec.cut1)) { const side = (s, k) => (isRound(s) ? 0 : (k % 2 ? s.a : s.b) - 2 * s.r); for (const g of R) if (g.q.e !== null && g.q.e !== undefined) { const k = Math.round(g.q.deg / 90) & 1, w0 = side(rec.s0, k), w1 = side(rec.s1, k); if (Math.max(w0, w1) > 1e-6 && Math.min(...[g.fA, g.fB].map((f) => w0 + (w1 - w0) * f)) < -0.01) return bad('cut-point'); } }
  if (rec.kind !== 'cone' && !F.flat) for (const g of R) for (const f of [0, 0.5, 1]) { const T = lerp(g.TA, g.TB, f), W = sub(g.B, g.A); if (len(cross(T, W)) < 0.2 * len(T) * len(W) || !(len(T) > 0)) return bad('folded'); }
  const shift = rec.k ? (0.5 - rec.k) * t : 0, raw = layFlat(R, F.flat, shift);
  // how it lies: the middle ruling upright, or the band along x; a petal with laps along x when it is longer than wide, as it is cut from its plate
  const m = n >> 1, c = (i) => lerp2(raw[i][0], raw[i][1], 0.5), along = rec.over && len2(raw[m][0], raw[m][1]) > Math.max(...[0, 1].map((k) => len2(raw[0][k], raw[n][k]))), d = along ? [raw[m][1][0] - raw[m][0][0], raw[m][1][1] - raw[m][0][1]] : rec.kind === 'cone' ? (([a, b]) => [b[1] - a[1], a[0] - b[0]])(raw[m]) : [c(n)[0] - c(0)[0], c(n)[1] - c(0)[1]], dl = Math.hypot(...d), ex = dl > 1e-6 ? [d[0] / dl, d[1] / dl] : [1, 0];
  let lie = raw.map((q) => q.map(([x, y]) => [x * ex[0] + y * ex[1], y * ex[0] - x * ex[1]]));
  let round = 0; for (let i = 1; i <= n; i++) { const p = dir2(lie[i - 1]), q = dir2(lie[i]); round += Math.atan2(p[0] * q[1] - p[1] * q[0], p[0] * q[0] + p[1] * q[1]); } if (Math.abs(round) > (rec.gap >= 1 && !sided2(rec) ? 359.98 : 350) * RAD) return bad('overlap');   // nearly flat and with an opening at its seam: a disc with one cut

  const V = { rec, H, t, n, R, flatWays: F.flat };
  const cell = (s) => { const i = Math.max(0, Math.min(n - 1, Math.floor(s))); return [i, s - i]; };
  V.flat = (s, f) => { const [i, k] = cell(s), p = lie[i], q = lie[i + 1]; return lerp2(lerp2(p[0], p[1], f), lerp2(q[0], q[1], f), k); };
  V.mid = (s, f) => { const [i, k] = cell(s), p = R[i], q = R[i + 1]; return lerp(lerp(p.A, p.B, f), lerp(q.A, q.B, f), k); };
  V.normal = (s, f) => { const [i, k] = cell(s); return k < 1e-12 ? normalAt(R[i], f) : norm(lerp(normalAt(R[i], f), normalAt(R[i + 1], f), k)); };
  V.place = (s, f, v = 0) => (v ? add(V.mid(s, f), mul(V.normal(s, f), v)) : V.mid(s, f));
  // ---- the outline, in (s, f) first: half the gap comes off the two seam edges ----
  const trim = (end) => {
    if (rec.over) {   // outside the ruling of the seam, parallel to it
      const base = R.findIndex((g) => Math.abs(g.q.deg - (end ? rec.to : rec.from)) < 1e-9), st = end ? 1 : -1, [a, b] = lie[base], w = Math.hypot(b[0] - a[0], b[1] - a[1]), off = (p) => Math.abs((p[0] - a[0]) * (b[1] - a[1]) - (p[1] - a[1]) * (b[0] - a[0])) / w - rec.over;
      const cutOn = (f) => { let i = base; while (i + st > 0 && i + st < n && off(V.flat(i + st, f)) < 0) i += st; let lo = i, hi = i + st; for (let j = 0; j < 50; j++) { const mm = (lo + hi) / 2; if (off(V.flat(mm, f)) < 0) lo = mm; else hi = mm; } return hi; };
      return lineOf(cutOn(0), cutOn(1));
    }
    if (!rec.gap) return { sA: end ? n : 0, sB: end ? n : 0, line: [] };
    const [a, b] = lie[end ? n : 0], w = Math.hypot(b[0] - a[0], b[1] - a[1]), q = [-(b[1] - a[1]) / w, (b[0] - a[0]) / w], off = (p) => Math.abs((p[0] - a[0]) * q[0] + (p[1] - a[1]) * q[1]) - rec.gap / 2;
    const cutOn = (f) => { let i = end ? n : 0, st = end ? -1 : 1; while (i + st >= 0 && i + st <= n && off(V.flat(i + st, f)) < 0) i += st; let lo = i, hi = i + st; for (let j = 0; j < 50; j++) { const mm = (lo + hi) / 2; if (off(V.flat(mm, f)) < 0) lo = mm; else hi = mm; } return hi; };
    return lineOf(cutOn(0), cutOn(1));
  };
  const lineOf = (sA, sB) => { const p = V.flat(sA, 0), e = V.flat(sB, 1), line = [];
    for (let i = Math.ceil(Math.min(sA, sB) + 1e-9); i < Math.max(sA, sB) - 1e-9; i++) line.push([i, crossAt(lie[i], p, e)]);
    return { sA, sB, line: sA < sB ? line : line.reverse() };   // from the start edge to the end edge
  };
  const s0 = trim(0), s1 = trim(1); if (!(s1.sA - s0.sA > 1) || !(s1.sB - s0.sB > 1)) return bad('gap');
  const run = (a, b) => { const out = [a]; for (let i = Math.floor(a + 1e-9) + 1; i < b - 1e-9; i++) out.push(i); out.push(b); return out; };
  // the corners of the shape (ends of the flat sides) end a stretch, so that lines stay lines
  const stretch = (a, b, f) => { const xs = run(a, b), cuts = [0]; xs.forEach((s, i) => { if (i && i < xs.length - 1 && F.hard.has(s) && (sided2(rec) || rec.low)) cuts.push(i); }); cuts.push(xs.length - 1); return cuts.slice(1).flatMap((e, j) => fitArcs(xs.slice(cuts[j], e + 1).map((s) => V.flat(s, f)))); };
  const A = stretch(s0.sA, s1.sA, 0), Bup = stretch(s0.sB, s1.sB, 1), endB = V.flat(s1.sB, 1), B = Bup.map((p, i) => [i, p]).reverse().map(([i, p]) => { const q = Bup[i + 1] || endB; return p[2] ? [q[0], q[1], -p[2]] : [q[0], q[1]]; });
  const loop = [...A, V.flat(s1.sA, 0), ...B, V.flat(s0.sB, 1)], tags = [...A.map(() => 'A'), '1', ...B.map(() => 'B'), '0'];
  for (let i = 0; i < loop.length && loop.length > 4;) { const q = loop[(i + 1) % loop.length]; if (Math.hypot(q[0] - loop[i][0], q[1] - loop[i][1]) < 0.01) { loop.splice(i, 1); tags.splice(i, 1); } else i++; }   // where the lines of a flat side meet in one point
  // straight stretches that go on in one line are one
  for (let i = 0; i < loop.length && loop.length > 4;) { const p = loop[(i + loop.length - 1) % loop.length], q = loop[i], r = loop[(i + 1) % loop.length], j = (i + loop.length - 1) % loop.length; if (tags[j] === tags[i] && !p[2] && !q[2] && Math.abs((r[0] - p[0]) * (q[1] - p[1]) - (r[1] - p[1]) * (q[0] - p[0])) < 0.002 * Math.hypot(r[0] - p[0], r[1] - p[1])) { loop.splice(i, 1); tags.splice(i, 1); } else i++; }
  const disc = rec.rim ? discOf(rec, H, n, V, s0, s1) : null; if (disc === undefined) return bad('rim-off'); if (disc) { loop.splice(0, loop.length, ...disc.loop); tags.splice(0, tags.length, 'R', 'R', 'R', 'R'); }
  const fit0 = fitOutline({ pts: loop }), move = (l) => l.map(([x, y]) => [x - fit0.dx, y - fit0.dy]); lie = lie.map(move);
  // ---- where a point of the flat is on the formed plate ----
  V.breaks = coarse(R, F, t);
  const boxes = V.breaks.slice(1).map((e, i) => { const q = []; for (let j = V.breaks[i]; j <= e; j++) q.push(...lie[j]); const xs = q.map((p) => p[0]), ys = q.map((p) => p[1]); return [V.breaks[i], e, Math.min(...xs) - 1, Math.max(...xs) + 1, Math.min(...ys) - 1, Math.max(...ys) + 1]; });
  V.find = (x, y) => {
    let best = null; const tryIn = ([i0, i1]) => { for (let i = i0; i < i1; i++) { const q = inCell(lie[i], lie[i + 1], x, y), miss = Math.max(0, -q.k, q.k - 1) * 1e3 + Math.max(0, -q.f, q.f - 1); if (!best || miss < best.miss) best = { s: i + q.k, f: q.f, miss }; if (miss < 1e-9) return true; } return false; };
    for (const b of boxes) if (x >= b[2] && x <= b[3] && y >= b[4] && y <= b[5] && tryIn(b)) break;
    if (!best || best.miss > 0) { let near = null; for (let i = 0; i <= n; i++) { const [a, b] = lie[i], w = sq2(b, a), f = Math.max(0, Math.min(1, ((x - a[0]) * (b[0] - a[0]) + (y - a[1]) * (b[1] - a[1])) / w)), p = lerp2(a, b, f), e = Math.hypot(p[0] - x, p[1] - y); if (!near || e < near.e) near = { e, i }; } best = null; tryIn([Math.max(0, near.i - 1), Math.min(n, near.i + 1)]); }
    return { s: best.s, f: best.f };
  };
  V.at = (x, y, v = 0) => { const q = V.find(x, y); return V.place(q.s, q.f, v); };
  V.edges = disc ? disc.edges : { s0, s1 }; if (disc) V.rim = { c: [disc.c[0] - fit0.dx, disc.c[1] - fit0.dy], r: disc.r, at: disc.at };
  // ---- the openings ----
  const inner = [], ops = [];
  for (const [i, o] of (rec.ops || []).entries()) { const q = opening(V, o, tessellate(fit0.outline.pts, 2)); if (q.code) return bad(q.code, { n: i + 1, ...q }); ops.push(q); inner.push(q.loop); }
  for (let i = 0; i < ops.length; i++) for (let j = i + 1; j < ops.length; j++) if (Math.hypot(ops[i].c[0] - ops[j].c[0], ops[i].c[1] - ops[j].c[1]) < ops[i].r + ops[j].r + (telltale(rec, ops[i]) || telltale(rec, ops[j]) ? 5 : 2 * t)) return bad('op-near', { n: i + 1, m: j + 1 });
  V.ops = ops; V.outline = inner.length ? { pts: fit0.outline.pts, inner } : fit0.outline; V.sides = tags; V.L = fit0.L; V.w = fit0.w; V.ring = fit0.outline.pts;
  // ---- the plane that touches it in the middle, with the pattern's own directions ----
  const Pm = V.mid(m, 0.5), Nm = V.normal(m, 0.5), Rm = norm(sub(R[m].B, R[m].A)), Tm = cross(Rm, Nm), fr = dir2(lie[m]), ft = [fr[1], -fr[0]], xx = norm(add(mul(Tm, ft[0]), mul(Rm, fr[0]))), uu = norm(add(mul(Tm, ft[1]), mul(Rm, fr[1]))), pm = V.flat(m, 0.5);
  V.frame = { o: sub(sub(Pm, mul(xx, pm[0])), mul(uu, pm[1])), x: xx, u: uu, v: Nm };
  measure(V, F, shift, lie);
  if (V.strain.max > (rec.lim ?? LIMIT) / 100 + 1e-9 && !F.flat) return { ...V, bad: { code: 'stretch', is: V.strain.max * 100, lim: rec.lim ?? LIMIT } };
  if (V.roll.R < t / 2 + 1e-9) return { ...V, bad: { code: 'tight', r: V.roll.R } };
  if (V.L > 1e5 || V.w > 1e5) return bad('big');
  if (F.flat && !(Math.abs(V.areaErr) < 2e-3)) return bad('unsure', { is: Math.abs(V.areaErr) * 100, lim: 0.2 });   // the pattern and the formed plate, worked out apart, have to be the same
  V.bad = null; const out = { rec, H, t }; for (const [k, v] of Object.entries(V)) if (!(k in out)) Object.defineProperty(out, k, { value: v, writable: true });   // only what it is made from is compared, copied or written
  return Object.defineProperty(out, 'mesh', { value: null, writable: true });
}
/** The circle of a disc on the pattern: its center, four quarters of it, the rulings it begins and ends at and how far along each it goes. undefined: it does not lie on the plate. */
function discOf(rec, H, n, V, s0, s1) {
  const { at, z, d } = rec.rim, a = (((at - rec.from) % 360) + 360) % 360, s = a / (rec.to - rec.from) * n, r = d / 2; if (!(s <= n)) return undefined;
  const c = V.flat(s, z / H), p = V.flat(0, 0), q = V.flat(n, 0), one = (q[0] - p[0]) / n, half = r / one, k = Math.SQRT2 - 1; if (s - half < s0.sA - 1e-6 || s + half > s1.sA + 1e-6 || z - r < -1e-3 || z + r > H + 1e-3) return undefined;
  const lo = Math.max(0, s - half), hi = Math.min(n, s + half), end = (e) => ({ sA: e, sB: e, line: [] }), keep = (f) => Math.max(0, Math.min(1, f));
  return { c, r, loop: [[c[0] - r, c[1], k], [c[0], c[1] - r, k], [c[0] + r, c[1], k], [c[0], c[1] + r, k]], edges: { s0: end(lo), s1: end(hi) }, at: (e) => { const w = (e - s) * one, h = Math.sqrt(Math.max(0, r * r - w * w)); return e <= lo || e >= hi ? [keep(z / H), keep(z / H)] : [keep((z - h) / H), keep((z + h) / H)]; } };
}
const sided2 = (rec) => rec.kind === 'cone' && sided(rec);
const lerp2 = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k], sq2 = (a, b) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2;
const dir2 = ([a, b]) => { const w = Math.hypot(b[0] - a[0], b[1] - a[1]); return [(b[0] - a[0]) / w, (b[1] - a[1]) / w]; };
/** The fraction along ruling [a, b] where the line p → e crosses it. */
function crossAt([a, b], p, e) { const d = [e[0] - p[0], e[1] - p[1]], w = [b[0] - a[0], b[1] - a[1]]; return ((p[0] - a[0]) * d[1] - (p[1] - a[1]) * d[0]) / (w[0] * d[1] - w[1] * d[0]); }
/** Where (x, y) is in the piece between two rulings: k from the first to the second, f along them. */
function inCell(p, q, x, y) {
  const side = (k) => { const a = lerp2(p[0], q[0], k), b = lerp2(p[1], q[1], k); return ((b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0])) / Math.hypot(b[0] - a[0], b[1] - a[1]); };   // + left of it: before it
  let k0 = 0, k1 = 1, y0 = side(0), y1 = side(1); for (let i = 0; i < 6 && Math.abs(y1) > 1e-10 && Math.abs(y1 - y0) > 1e-14; i++) { const k = k1 - y1 * (k1 - k0) / (y1 - y0); k0 = k1; y0 = y1; k1 = Math.max(-50, Math.min(50, k)); y1 = side(k1); }
  const a = lerp2(p[0], q[0], k1), b = lerp2(p[1], q[1], k1); return { k: k1, f: ((x - a[0]) * (b[0] - a[0]) + (y - a[1]) * (b[1] - a[1])) / sq2(a, b) };
}

/** The rulings where the shape gets an edge when it is shown and written: a chord never more than 0.25 mm off, nor more than 7.5 degrees. */
function coarse(R, F, t) {
  const n = R.length - 1, out = [0], tol = 0.25, hard = [...F.hard].filter((i) => i > 0).sort((a, b) => a - b); if (hard[hard.length - 1] !== n) hard.push(n);
  let i = 0;
  for (const h of hard) {
    if (h <= i) continue; const turn = Array.from({ length: h - i }, (_, j) => { const p = R[i + j], q = R[i + j + 1]; let a = 0, r = 0; for (const f of [0, 1]) { const x = Math.acos(Math.max(-1, Math.min(1, dot(normalAt(p, f), normalAt(q, f))))), l = len(sub(f ? q.B : q.A, f ? p.B : p.A)), w = Math.acos(Math.max(-1, Math.min(1, dot(norm(sub(q.B, q.A)), norm(sub(p.B, p.A)))))); a = Math.max(a, x, w); r = Math.max(r, l); } return [a, r]; });
    const all = turn.reduce((s, q) => s + q[0], 0), long = turn.reduce((s, q) => s + q[1], 0);
    if (all > 1e-7) { const rad = long / all + t / 2, st = Math.max(0.5 * RAD, Math.min(7.5 * RAD, 2 * Math.acos(Math.max(0, 1 - tol / rad)))), k = Math.max(1, Math.min(h - i, Math.ceil(all / st))); for (let j = 1; j < k; j++) out.push(i + Math.round((h - i) * j / k)); }
    out.push(h); i = h;
  }
  return [...new Set(out)];
}

/** The telltale hole of a round pad: drilled, and only to let a leak be seen. What is asked between openings, by the thickness, is not asked of it. */
const telltale = (rec, o) => !!rec.rim && o.d <= 10;

/** One opening on the plate: { loop, c, r, s, f, poly: the same in (s, f), axis: [point, direction] } or { code }. */
function opening(V, o, ring) {
  const { rec, H, t, n, R } = V, z = o.z, off = rec.off || [0, 0], C = [off[0] * z / H, off[1] * z / H, z], want = cs(o.at), fz = (i) => { const g = R[i]; return (z - g.A[2]) / (g.B[2] - g.A[2]); };
  if (z > H) return { code: 'op-off' };
  const g = (i) => { const p = lerp(R[i].A, R[i].B, fz(i)); return [want[0] * (p[1] - C[1]) - want[1] * (p[0] - C[0]), want[0] * (p[0] - C[0]) + want[1] * (p[1] - C[1])]; };
  let s = null, last = g(0); for (let i = 1; i <= n; i++) { const q = g(i); if (last[0] <= 1e-9 && q[0] > 0 && q[1] > 0) { s = i - 1 + Math.max(0, -last[0]) / (q[0] - last[0]); break; } last = q; }
  if (s === null) return { code: 'op-off' };
  const [i, k] = [Math.min(n - 1, Math.floor(s)), s - Math.min(n - 1, Math.floor(s))], f = fz(i) + (fz(i + 1) - fz(i)) * k; if (!(f > 0 && f < 1)) return { code: 'op-off' };
  const c = V.flat(s, f), P = V.mid(s, f), N = V.normal(s, f), axis = o.aim === 'level' ? norm([want[0], want[1], 0]) : N, rp = o.d / 2; let polar;
  if (o.aim === 'flat') polar = null;
  else {
    if (dot(axis, N) < 0.35) return { code: 'op-steep' };
    const e1 = norm(cross(axis, Math.abs(axis[2]) > 0.9 ? [1, 0, 0] : [0, 0, 1])), e2 = cross(axis, e1), K = 72, loops = [];
    for (const v of [-t / 2, 0, t / 2]) {
      const pts = []; let from = [s, f, 0];
      for (let j = 0; j < K; j++) {
        const a = 2 * Math.PI * j / K, q = add(P, mul(add(mul(e1, Math.cos(a)), mul(e2, Math.sin(a))), rp)); let lam = from[2], hit = null;
        for (let it = 0; it < 40; it++) { hit = nearest(V, add(q, mul(axis, lam)), from[0]); if (!hit) return { code: 'op-big' }; const e = v - hit.v; if (Math.abs(e) < 1e-6) break; lam += e / Math.max(0.2, dot(axis, hit.N)); if (Math.abs(lam) > 4 * o.d + 100) return { code: 'op-big' }; }
        if (Math.abs(hit.v - v) > 1e-3) return { code: 'op-big' }; from = [hit.s, hit.f, lam]; if (hit.s < 0 || hit.s > n || hit.f < 0 || hit.f > 1) return { code: 'op-edge' }; pts.push(V.flat(hit.s, hit.f));
      }
      loops.push(pts);
    }
    // what the pipe needs through the whole thickness: the farthest of the three, all round
    polar = Array.from({ length: K }, (_, j) => { const a = 2 * Math.PI * j / K; return Math.max(...loops.map((l) => rayTo(l, c, a))); });
  }
  const poly = polar ? polar.map((q, j) => { const a = 2 * Math.PI * j / polar.length; return [c[0] + q * Math.cos(a), c[1] + q * Math.sin(a)]; }) : null, r = polar ? Math.max(...polar) : rp, keep = telltale(rec, o) ? 5 : Math.max(t, 5);
  const loop = poly ? smooth(poly) : [[r3(c[0] - rp), r3(c[1]), 1], [r3(c[0] + rp), r3(c[1]), 1]], pts = tessellate(loop, 5);
  if (pts.some((p) => !inPolygon(p, ring)) || pts.some((p) => ring.some((a, j) => segDist(p, a, ring[(j + 1) % ring.length]) < keep))) return { code: 'op-edge', keep };
  return { loop, c, r, s, f, P, axis, d: o.d, aim: o.aim, width: Math.max(...pts.map((p) => p[0])) - Math.min(...pts.map((p) => p[0])), height: Math.max(...pts.map((p) => p[1])) - Math.min(...pts.map((p) => p[1])) };
}
const segDist = (p, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], w = dx * dx + dy * dy, k = w ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / w)) : 0; return Math.hypot(p[0] - a[0] - k * dx, p[1] - a[1] - k * dy); };
function rayTo(loop, c, a) { const d = [Math.cos(a), Math.sin(a)]; let best = 0; loop.forEach((p, i) => { const q = loop[(i + 1) % loop.length], e = [q[0] - p[0], q[1] - p[1]], w = [p[0] - c[0], p[1] - c[1]], den = d[0] * e[1] - d[1] * e[0]; if (Math.abs(den) < 1e-12) return; const l = (w[0] * e[1] - w[1] * e[0]) / den, k = (w[0] * d[1] - w[1] * d[0]) / den; if (l > 0 && k >= -1e-9 && k <= 1 + 1e-9) best = Math.max(best, l); }); return best; }
/** A closed curve through points as arcs, two points a piece. */
function smooth(poly) { const out = []; for (let i = 0; i < poly.length; i += 2) { const k = bulgeThrough(poly[i], poly[i + 1], poly[(i + 2) % poly.length]); out.push([r3(poly[i][0]), r3(poly[i][1]), ...(Math.abs(k) > 1e-7 ? [Math.round(k * 1e9) / 1e9] : [])]); } return out; }

/** The point of a plate that is flat along its rulings nearest to local point Q: { s, f, v (out of the middle), N }, looked for from ruling s on. */
export function nearest(V, Q, s) {
  const { R, n } = V;
  for (let it = 0; it < 80; it++) {
    const i = Math.max(0, Math.min(n - 1, Math.floor(s))), p = R[i], q = R[i + 1], k = s - i, A = lerp(p.A, q.A, k), W = sub(lerp(p.B, q.B, k), A), f = dot(sub(Q, A), W) / sq(W), D = sub(Q, add(A, mul(W, f))), N = V.normal(s, f), v = dot(D, N);
    const T = norm(cross(W, N)), step = dot(sub(lerp(q.A, q.B, f), lerp(p.A, p.B, f)), T); if (!(Math.abs(step) > 1e-9)) return null;
    const turn = dot(sub(normalAt(q, f), normalAt(p, f)), T) / step, st = dot(D, T) / step / Math.max(0.3, 1 + v * turn);
    if (Math.abs(st) < 1e-7) return { s, f, v, N };
    s += Math.max(-60, Math.min(60, st)); if (s < -40 || s > n + 40) return null;
  }
  return null;
}

/** What the pattern costs and how right it is: worked out a second way, on the surface itself. */
function measure(V, F, shift, lie) {
  const { R, n, t, rec } = V; let hi = 0, lo = 0, roll = Infinity; const long = FS.map(() => [0, 0]);
  for (let i = 0; i < n; i++) {
    const p = R[i], q = R[i + 1], a = lie[i], b = lie[i + 1], W = mul(add(sub(p.B, p.A), sub(q.B, q.A)), 0.5), w = [(a[1][0] - a[0][0] + b[1][0] - b[0][0]) / 2, (a[1][1] - a[0][1] + b[1][1] - b[0][1]) / 2];
    FS.forEach((f, j) => {
      const E = sub(lerp(q.A, q.B, f), lerp(p.A, p.B, f)), e0 = lerp2(a[0], a[1], f), e1 = lerp2(b[0], b[1], f), e = [e1[0] - e0[0], e1[1] - e0[1]], det = e[0] * w[1] - e[1] * w[0]; long[j][0] += len(E); long[j][1] += Math.hypot(...e); if (!(Math.abs(det) > 1e-12)) return;
      const Fx = mul(sub(mul(E, w[1]), mul(W, e[1])), 1 / det), Fy = mul(sub(mul(W, e[0]), mul(E, w[0])), 1 / det);
      if (!F.flat) { const A = dot(Fx, Fx), B = dot(Fx, Fy), C = dot(Fy, Fy), m = (A + C) / 2, h = Math.hypot((A - C) / 2, B); hi = Math.max(hi, Math.sqrt(m + h) - 1); lo = Math.min(lo, Math.sqrt(Math.max(0, m - h)) - 1); }
      const na = normalAt(p, f), nb = normalAt(q, f), dn = len(sub(nb, na)), R0 = norm(W), gap = len(sub(E, mul(R0, dot(E, R0)))); if (dn > 1e-9) roll = Math.min(roll, gap / dn);
    });
  }
  // a second way: the area and the two edges by Simpson's rule on the surface, in steps the pattern does not use
  let area = 0, eA = 0, eB = 0, mass = 0, M = [0, 0, 0];
  const piece = (at, q0, q1, m) => { const h = 1 / m, g = (k) => at(q0 + (q1 - q0) * k), d = 1e-4, sh = (r) => (shift ? { ...r, A: add(r.A, mul(r.N, -shift)), B: add(r.B, mul(r.N, -shift)) } : r);
    for (let i = 0; i <= m; i++) { const k = i * h, w = (i === 0 || i === m ? 1 : i % 2 ? 4 : 2) * h / 3, k0 = Math.max(0, k - d), k1 = Math.min(1, k + d), one = k0 === 0 || k1 === 1, c = g(k), a = g(k0), b = g(k1), mid = one ? g((k0 + k1) / 2) : null;
      const der = (f, sf) => { const x = sf(a), y = sf(b); if (!one) return mul(sub(f(y), f(x)), 1 / (k1 - k0)); const z = sf(mid), s = k0 === 0 ? 1 : -1, hh = (k1 - k0) / 2, p0 = f(k0 === 0 ? x : y), p1 = f(z), p2 = f(k0 === 0 ? y : x); return mul(add(add(mul(p0, -3), mul(p1, 4)), mul(p2, -1)), s / (2 * hh)); };
      const DA = der((q) => q.A, sh), DB = der((q) => q.B, sh), c1 = sh(c), W = sub(c1.B, c1.A); eA += w * len(DA); eB += w * len(DB); FS.forEach((f, j) => { area += w * WS[j] * len(cross(lerp(DA, DB, f), W)); });
      const EA = der((q) => q.A, (r) => r), EB = der((q) => q.B, (r) => r), U = sub(c.B, c.A); FS.forEach((f, j) => { const a3 = w * WS[j] * len(cross(lerp(EA, EB, f), U)); mass += a3; M = add(M, mul(lerp(c.A, c.B, f), a3)); }); } };
  if (rec.kind === 'cone') { const flat = sided(rec), past = rec.over ? pastSeams(rec, V.H) : 0, st = [rec.from - past]; for (let k = Math.ceil(rec.from / 90 + 1e-9); 90 * k < rec.to - 1e-9; k++) st.push(90 * k); st.push(rec.to + past); st.forEach((d, i) => { if (flat) piece((e) => F.at({ deg: d, e }), i ? 0 : 0.5, i < st.length - 1 ? 1 : 0.5, 2); if (i < st.length - 1) { const q = st[i + 1]; piece((x) => F.at({ deg: d + (q - d) * x, ...(flat ? { k: ((Math.floor((d + q) / 180) % 4) + 4) % 4 } : {}) }), 0, 1, 2 * Math.max(8, Math.ceil((q - d) / 1.7))); } }); }
  else [0, ...(F.kinks || []), 1].forEach((k, i, l) => { if (i) piece(F.at, l[i - 1], k, 2 * Math.min(1200, Math.max(60, Math.ceil(n * (k - l[i - 1]) / 7)))); });
  const whole = R.reduce((s, q, i) => (i ? [s[0] + len2(lie[i][0], lie[i - 1][0]), s[1] + len2(lie[i][1], lie[i - 1][1])] : s), [0, 0]), Aflat = Math.abs(loopArea([...lie.map((q) => q[0]), ...lie.map((q) => q[1]).reverse()]));
  if (V.rim) {   // a disc: its middle is where the band has it, nearer to the axis by what it is curved
    const w = V.rim.r * mass / Aflat, a = rec.rim.at * RAD, m = 200; let up = 0, all = 0; for (let i = 0; i <= m; i++) { const u = -1 + 2 * i / m, q = Math.sqrt(Math.max(0, 1 - u * u)); all += q; up += q * Math.cos(u * w / rec.s0.r); }
    const x = rec.s0.r * up / all; mass = Math.PI * V.rim.r ** 2 * mass / Aflat; M = mul([x * Math.cos(a), x * Math.sin(a), rec.rim.z], mass);
  }
  if (rec.over) {   // it was walked farther than the plate goes: its middle is that of what is left between the two edges
    const N = n * 4, ends = (s) => { let f0 = 0, f1 = 1; for (const [e, sg] of [[V.edges.s0, 1], [V.edges.s1, -1]]) { if ((s - e.sA) * sg >= 0 && (s - e.sB) * sg >= 0) continue; if ((s - e.sA) * sg < 0 && (s - e.sB) * sg < 0) return null; const f = crossAt([V.flat(s, 0), V.flat(s, 1)], V.flat(e.sA, 0), V.flat(e.sB, 1)); if ((e.sB - e.sA) * sg > 0) f1 = Math.min(f1, f); else f0 = Math.max(f0, f); } return [f0, f1]; };
    mass = 0; M = [0, 0, 0]; for (let i = 0; i < N; i++) { const s = (i + 0.5) * n / N, c = ends(s); if (!c || c[1] <= c[0]) continue; const [f0, f1] = c, j = Math.min(n - 1, Math.floor(s)), a = V.R[j], b = V.R[j + 1], w = len(sub(b.A, a.A)), v = len(sub(b.B, a.B)), L = len(sub(V.mid(s, 1), V.mid(s, 0))), m0 = w + (v - w) * f0, m1 = w + (v - w) * f1, A = (m0 + m1) / 2 * (f1 - f0) * L * n / N, fm = f0 + (f1 - f0) * (m0 + 2 * m1) / (3 * (m0 + m1)); mass += A; M = add(M, mul(V.mid(s, fm), A)); }
  }
  V.lens = { a: eA, b: eB }; V.area3 = area; V.areaFlat = Aflat; V.c = mul(M, 1 / mass); V.areaMid = mass;
  V.area = Math.abs(loopArea(V.ring)) - V.ops.reduce((s, o) => s + Math.abs(loopArea(o.loop)), 0);
  const ops = V.ops.reduce((s, o) => { const a = Math.abs(loopArea(o.loop)); return { a: s.a + a, m: add(s.m, mul(o.P, a)) }; }, { a: 0, m: [0, 0, 0] }); if (ops.a) V.c = mul(sub(mul(V.c, mass), ops.m), 1 / (mass - ops.a));
  // the outline as it is cut, against the two lengths (when no gap was taken off)
  const cutLen = (tag) => V.ring.reduce((s, p, i) => (V.sides[i] === tag ? s + edgeLen(p, V.ring[(i + 1) % V.ring.length]) : s), 0);
  V.err = F.flat ? Math.max(Math.abs(whole[0] - eA), Math.abs(whole[1] - eB), ...(rec.gap || rec.rim || rec.over ? [] : [Math.abs(cutLen('A') - eA), Math.abs(cutLen('B') - eB)])) : null; V.areaErr = (Aflat - area) / area;
  V.strain = F.flat ? { max: 0, min: 0, mm: 0 } : { max: hi, min: lo, mm: Math.max(...long.map(([a, b]) => a - b)), press: Math.max(...long.map(([a, b]) => b - a)) };
  V.roll = { R: roll, eps: roll < Infinity ? t / (2 * roll) : 0 };
}
const len2 = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]), edgeLen = (a, b) => { if (!a[2]) return len2(a, b); const th = 4 * Math.atan(Math.abs(a[2])); return len2(a, b) / (2 * Math.sin(th / 2)) * th; };
export const perimeterOf = (V) => loopLength(V.ring) + V.ops.reduce((s, o) => s + loopLength(o.loop), 0);
