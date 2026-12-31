/* SPDX-License-Identifier: Apache-2.0 */
/**
 * conn-hatplate.js — a plate that closes the top of a column with nothing over it (kind 'hatplate'). No DOM. mm.
 *
 * { column }: the plate is on the column's upper end, whichever way it was drawn, plumb or not. Its size is never stored: it is the outline of the column where the plate
 * cuts it, and hpOver more on every side, measured in the plate. The column is cut on a plane under the plate and the plate is welded to it all round.
 *   hpAt     what is at the drawn end, on the column's line: 0 the plate's top face, 1 the end of the steel, the plate over it
 *   hpMode   0 square to the column   1 as the cut the column has at that end (the plate's top, or the steel, is in the plane of the cut)
 *            2 given here: hpSlope from level (hpUnit 0 degrees, 1 percent), down toward hpTo (0 +X, 1 +Y, 2 −X, 3 −Y, 4 at hpDir degrees, counter-clockwise from +X),
 *              hpBack below the drawn end along the column, under 0 above it
 *   hpVent   a hole in a tube's plate; hpNx × hpNy bolt holes, for what is put there later: no bolts. Places are x along the section's depth and y to its left, seen from above,
 *            whichever way the plate is turned; on an equal angle midway between what each leg would say, for its mirror image has them the other way round
 * A section cut aslant both ways is a parallelogram, and so is its plate: with a rectangle the overhang would not be the same on every side. A pipe's plate is turned to the slope.
 * No strength is worked out. The help says so.
 *
 *   freeHats(state, ids) → [{ column }]    whyNot(state, id) → null or [text key, fills]
 *   hatFrom(state, id, P, unit) → { params } that put the plate's top in the plane P { o, n }, taken once, or { why: [text key, fills] }
 *   hatUnit(params, unit) → { hpUnit, hpSlope } of the same slope in the other unit, or null when it is too steep for a percent
 */
import { add, sub, mul, dot, cross, norm, len, frame, voffFor, cutFace } from './geom.js';
import { defineParams, findSplices, num, plName } from './connections.js';
import { getProfile } from './profiles.js';
import { defineKind, membersOf, endAt } from './conn-kinds.js';
import { offLoop, freeCaps } from './conn-capplate.js';
import { builtupOf } from './builtup.js';
import { twoAngles, TWIN } from './double-angle.js';
import { isEndCut } from './part-cuts.js';
import { enMin } from './bolt-code.js';
import { t } from './i18n.js';
import { whereAt } from './sheet-lang.js';

export const HATPLATE_DEFAULTS = Object.freeze({
  hpT: 10, hpOver: 10, weld: 6, hpAt: 0, hpMode: 0, hpUnit: 0, hpSlope: 0, hpTo: 0, hpDir: 0, hpBack: 0,
  hpVent: 0, hpVentX: 0, hpVentY: 0, hpNx: 0, hpNy: 2, hpSx: 150, hpSy: 100, hpHole: 22, plateGrade: 'A36',
});
export const TILT_MAX = 60, TILT_WARN = 30, LEFT_MIN = 50, TORCH = 40;   // degrees from square to the column; mm of steel left; mm between two angles for a weld between them
const KINDS = ['I', 'C', 'RHS', 'CHS', 'L', '2L', 'T', 'LC', 'Z'], SQUARE = 0.05, HOLES_MOST = 20, R = Math.PI / 180;   // SQUARE: degrees; less than this is no slope a shop can cut
const top = (m) => (m.start[2] > m.end[2] ? 'start' : 'end');
const solid = (p) => p.kind === 'CHS' && p.t >= p.D / 2 - 0.2, tube = (p) => (p?.kind === 'RHS' || p?.kind === 'CHS') && !solid(p), takes = (p) => !!p && KINDS.includes(p.kind) && !solid(p);
const level = (m) => Math.abs(m.start[2] - m.end[2]) < 0.1 * len(sub(m.end, m.start));
const cutAt = (m, end) => m.cuts?.find((c) => isEndCut(c) && c.end === end);
const draftOf = (m, profiles) => { const profile = getProfile(m.profile, profiles); return profile ? { m, profile, frame: frame(m.start, m.end, m.rotation), voff: voffFor(m.position, profile.depth) } : null; };
const tidy = (v, k = 1e6) => Math.round(v * k) / k + 0;

/** The slope in degrees, and the normal (up) of a plate that has it. */
const slopeOf = (p) => (p.hpUnit === 1 ? Math.atan(p.hpSlope / 100) / R : p.hpSlope);
function givenNormal(p) {
  const s = slopeOf(p) * R, d = (p.hpTo === 4 ? p.hpDir : 90 * p.hpTo) * R; if (s >= Math.PI / 2) return [Math.cos(d), Math.sin(d), 0];
  return [Math.sin(s) * Math.cos(d), Math.sin(s) * Math.sin(d), Math.cos(s)];
}
/** The slope and the way down of a normal, as the settings say them. */
function saidOf(n, unit) {
  const s = Math.atan2(Math.hypot(n[0], n[1]), n[2]) / R, slope = unit === 1 ? tidy(100 * Math.tan(s * R)) : tidy(s); if (s < 1e-5) return { hpSlope: 0 };
  const a = (Math.atan2(n[1], n[0]) / R + 360) % 360, q = Math.round(a / 90);
  return { hpSlope: slope, ...(Math.abs(a - 90 * q) < 1e-3 ? { hpTo: q % 4 } : { hpTo: 4, hpDir: tidy(a) }) };
}
export function hatUnit(p, unit) {
  if (p.hpUnit === unit) return { hpUnit: unit, hpSlope: p.hpSlope };
  const v = unit === 1 ? 100 * Math.tan(p.hpSlope * R) : slopeOf(p); return (unit === 1 && !(p.hpSlope < 89)) || !(v <= 10000) ? null : { hpUnit: unit, hpSlope: tidy(v) };
}

/** The plane that the plate's top (hpAt 0) or the end of the steel (1) is in: { end, a (out of the upper end), E (the drawn end), o, n, tilt, told } or { no }. C: { m, frame, voff, profile } */
function hatPlane(C, p) {
  const { m, frame: f } = C, end = top(m), sg = end === 'end' ? 1 : -1, a = mul(f.x, sg), E = m[end], cut = cutAt(m, end), told = []; let o = E, n = a;
  if (p.hpMode === 1) {
    if (cut?.kind === 'saddle') return { no: ['hatplate.err.saddle'] };
    const x = end === 'end' ? f.len : 0, F = (cut && cutFace(cut, f, C.profile.width, C.profile.depth, x)) || { c: x - sg * (cut?.back || 0), ku: 0, kv: 0 };
    n = mul(norm(sub(f.x, add(mul(f.u, F.ku), mul(f.v, F.kv)))), sg); o = add(add(f.o, mul(f.x, F.c)), mul(f.v, C.voff));
    if (Math.hypot(F.ku, F.kv) < 1e-6) told.push('hatplate.warn.no-cut');
  } else {
    if (p.hpMode === 2) { n = givenNormal(p); o = sub(E, mul(a, p.hpBack)); }
    if (cut) told.push('hatplate.warn.cut-unused');
  }
  const tilt = Math.atan2(len(cross(n, a)), dot(n, a)) / R; if (tilt > TILT_MAX + 1e-6) return { no: ['hatplate.err.steep', { a: num(tilt), max: num(TILT_MAX) }] };
  if (p.hpMode === 2 && p.hpBack < 0) {   // above the drawn end somewhere is a slope; everywhere is a longer column
    const { width, depth } = C.profile, d = Math.min(...[[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([i, j]) => dot(n, sub(o, add(E, add(mul(f.u, i * width / 2), mul(f.v, C.voff + j * depth / 2))))) / dot(n, a))); if (d > 0.5) return { no: ['hatplate.err.above', { d: num(d) }] };
  }
  return { end, a, E, o, n: tilt < SQUARE ? a : n, tilt: tilt < SQUARE ? 0 : tilt, told };
}
/** The plate over the end of the steel, which is in the plane through o: { L, W, X (its length's way), Y (to the left of X, seen from above), c (the middle of its underside), pts (its corners from c, counter-clockwise), rect, on(u, v) (a point of the section on the plane), hx, hy (the ways of the holes) }. */
function hatOutline(C, H, o, over) {
  const { a, n } = H, f = C.frame, P = C.profile, na = dot(n, a), mid = add(H.E, mul(f.v, C.voff)), along = (d) => sub(d, mul(a, dot(n, d) / na));
  const on = (u, v) => { const q = add(mid, add(mul(f.u, u), mul(f.v, v))); return add(q, mul(a, dot(n, sub(o, q)) / na)); };
  const u = along(f.u), v = along(f.v), U = norm(u), V = norm(v), k = dot(U, V), s = Math.sqrt(1 - k * k), c = on(0, 0), even = P.kind === 'L' && (P.h ?? P.b) === P.b, hx = even ? norm(add(norm(add(V, U)), norm(sub(V, U)))) : V, hy = cross(n, hx);
  if (P.kind === 'CHS') {   // turned to the slope, by the side that is nearest to the section's depth
    const r = P.width / 2, d = H.tilt ? norm(sub(mul(n, na), a)) : V, e = cross(n, d), way = Math.abs(dot(V, d)) >= Math.abs(dot(V, e)) - 1e-6, q = way ? d : e, X = dot(V, q) < 0 ? mul(q, -1) : q, long = r / na + over, wide = r + over;
    return box(X, 2 * (way ? long : wide), 2 * (way ? wide : long));
  }
  const a0 = P.width / 2 * len(u) + over / s, b0 = P.depth / 2 * len(v) + over / s, turn = even && a0 > b0 + 1e-6, [S, Z, B, A] = turn ? [U, V, a0, b0] : [V, U, b0, a0]; if (Math.abs(k) < 1e-6) return box(S, 2 * B, 2 * A);   // turn: an equal angle's plate lies along its longer side, as that of its mirror image
  const Y = cross(n, S), g = dot(Z, Y) < 0 ? -1 : 1, at = (i, j) => [i * B + j * A * g * k, j * A * s];
  return { L: 2 * (B + A * Math.abs(k)), W: 2 * A * s, X: S, Y, c, on, hx, hy, rect: false, pts: [at(-1, -1), at(1, -1), at(1, 1), at(-1, 1)] };
  function box(X, L, W) { return { L, W, X, Y: cross(n, X), c, on, hx, hy, rect: true, pts: [[-L / 2, -W / 2], [L / 2, -W / 2], [L / 2, W / 2], [-L / 2, W / 2]] }; }
}
/** How far a point is inside a convex outline that runs counter-clockwise; under 0 outside. */
const within = ([x, y], pts) => Math.min(...pts.map(([ax, ay], i) => { const [bx, by] = pts[(i + 1) % pts.length]; return ((bx - ax) * (y - ay) - (by - ay) * (x - ax)) / Math.hypot(bx - ax, by - ay); }));

/** The welds: [{ part, length, round }], each over the true outline of the piece it is on. Between two angles too close for a torch there is none. */
function weldLines(C, O) {
  const P = C.profile, sum = (loop, skip = () => false) => loop.reduce((s, q, i) => { const r = loop[(i + 1) % loop.length]; return skip(q, r) ? s : s + len(sub(O.on(...r), O.on(...q))); }, 0);
  if (P.kind !== '2L') return [{ part: '', length: sum(P.loops[0]), round: true }];
  const near = P.gap < TORCH, inner = (q) => Math.abs(Math.abs(q[0]) - P.gap / 2) < 0.01;
  return twoAngles(P, C.frame, 0, 0, C.frame.len).map((q) => {
    const f = q.frame, u0 = dot(sub(f.o, C.frame.o), C.frame.u), loop = P.leg.loops[0].map(([x, y]) => { const d = add(mul(f.u, x), mul(f.v, y)); return [u0 + dot(d, C.frame.u), dot(d, C.frame.v)]; });
    return { part: q.suffix, length: sum(loop, (a, b) => near && inner(a) && inner(b)), round: !near };
  });
}

function build(c, ctx) {
  const C = ctx.parts.get(c.column), p = c.params, no = ([k, v]) => ({ problems: [t(k, v)] });
  if (!C) return no(['conn.err.part-missing']);
  const P = C.profile, bad = unfit(C.m, P); if (bad) return no(bad);
  const H = hatPlane(C, p); if (H.no) return no(H.no);
  const { a, n, end } = H, T = p.hpT, O = hatOutline(C, H, p.hpAt === 1 ? H.o : sub(H.o, mul(n, T)), p.hpOver), Q = P.loops[0].map(([u, v]) => O.on(u, v)), far = C.m[end === 'end' ? 'start' : 'end'];
  if (Math.min(...Q.map((q) => dot(sub(q, far), a))) < LEFT_MIN) return no(['hatplate.err.nothing', { min: num(LEFT_MIN) }]);
  const problems = [], say = (k, v) => problems.push(t(k, v)), key = c.id + '.plate', at = (x, y, h) => add(O.c, add(add(mul(O.X, x), mul(O.Y, y)), mul(n, h)));
  for (const k of H.told) say(k);
  if (H.tilt > TILT_WARN + 1e-6) say('hatplate.warn.skew', { a: num(H.tilt) });
  if (p.hpOver < 0.05) say('hatplate.warn.no-room'); else if (p.hpOver < p.weld - 1e-6) say('hatplate.warn.small', { o: num(p.hpOver), w: num(p.weld) });

  const s0 = at(-O.L / 2, 0, T / 2), s1 = at(O.L / 2, 0, T / 2), f0 = frame(s0, s1, 0);
  const plate = { key, role: t('hatplate.role.plate'), profileName: plName(T, O.W), material: p.plateGrade || 'A36', start: s0, end: s1, rotation: Math.atan2(-dot(n, f0.u), dot(n, f0.v)) / R, position: 'middle', attachTo: c.column, ...(O.rect ? {} : { outline: { pts: O.pts.map(([x, y]) => [tidy(x + O.L / 2, 1e4), tidy(y, 1e4)]) } }) };
  const lines = weldLines(C, O), welds = lines.map((w) => ({ conn: c.id, kind: 'fillet', size: p.weld, between: [c.column + w.part, key], length: w.length, ...whereAt(w.round ? 'hatplate.weld.column' : 'hatplate.weld.pair'), ...(w.round ? { allRound: true, outside: true } : {}) }));

  // the holes: one to let a tube breathe or drain, and those for the bolts of what comes later
  const holes = [], flat = (loop) => loop.map(([u, v]) => { const d = sub(O.on(u, v), O.c); return [dot(d, O.X), dot(d, O.Y)]; }), drill = (x, y, d) => holes.push({ target: key, world: at(x, y, T / 2), face: 'plate', d }), spot = (x, y) => { const d = add(mul(O.hx, x), mul(O.hy, y)); return [dot(d, O.X), dot(d, O.Y)]; }; let vent = null;
  if (p.hpVent > 0) {
    const q = spot(p.hpVentX, p.hpVentY), wall = tube(P) && -offLoop(q, flat(P.loops[1]));
    if (!tube(P)) say('hatplate.warn.vent-open', { profile: P.name });
    else if (!(wall > 0)) say('hatplate.warn.vent-out');
    else { if (wall < p.hpVent / 2) say('hatplate.warn.vent-wall'); drill(...q, p.hpVent); vent = q; }
  }
  const [nx, ny] = [p.hpNx, p.hpNy].map((v) => Math.min(HOLES_MOST, Math.round(v))), d0 = p.hpHole;
  if (nx > 0 && ny > 0 && d0 > 0) {
    if (Math.round(Math.max(p.hpNx, p.hpNy)) > HOLES_MOST) say('hatplate.warn.most', { n: HOLES_MOST });
    const steel = flat(P.loops[0]), spots = Array.from({ length: nx * ny }, (_, i) => spot(((i % nx) - (nx - 1) / 2) * p.hpSx, (Math.floor(i / nx) - (ny - 1) / 2) * p.hpSy)), on = spots.filter((q) => within(q, O.pts) > 0), e = Math.min(...on.map((q) => within(q, O.pts))), least = Math.max(d0 / 2, enMin(1.2, d0));
    if (on.length < spots.length) say('hatplate.warn.off', { n: spots.length - on.length });
    if (e < least - 1e-6) say('hatplate.warn.edge', { e: num(e), min: num(least) });
    if (on.some((q) => offLoop(q, steel) < d0 / 2 + p.weld - 0.05)) say('hatplate.warn.over-steel');
    if (vent && on.some((q) => Math.hypot(q[0] - vent[0], q[1] - vent[1]) < (d0 + p.hpVent) / 2)) say('hatplate.warn.vent-bolt');
    const pitch = Math.min(nx > 1 ? p.hpSx : Infinity, ny > 1 ? p.hpSy : Infinity); if (pitch < enMin(2.2, d0)) say('conn.warn.pitch', { pitch: num(pitch), min: num(2.2 * d0) });
    for (const q of on) drill(...q, d0);
  }

  // what came to this end after the plate
  const S = sceneOf(ctx), over = beamOver(S, C), other = usedBy(S, c.column, c.id), more = goesOn(S, C.m), flatOn = plateOver(S, C);
  if (over) say('hatplate.warn.beam', { beam: over }); if (other) say('hatplate.warn.used', { conn: other.id }); if (more) say('hatplate.warn.goes-on', { column: more }); if (flatOn) say('hatplate.warn.plate', { plate: flatOn });
  const plane = { member: c.column, end, p: O.c, n, ...(H.tilt ? { both: true } : { square: true }) };
  return { setbacks: [], planes: [plane], plates: [plate], holes, bolts: [], welds, problems: [...new Set(problems)], info: { L: O.L, W: O.W, tilt: H.tilt, slope: Math.acos(Math.max(-1, Math.min(1, n[2]))) / R, weld: lines.reduce((s, w) => s + w.length, 0) } };
}

// ---- where it goes, and why not ----
/** A member that no cap plate is made for: [text key, fills], or null. */
const unfit = (m, P) => (!takes(P) ? ['hatplate.err.section', { profile: P?.name || m.profile }] : m.curve ? ['hatplate.err.curved'] : level(m) ? ['hatplate.err.level'] : null);
/** What is looked at round the columns, read once: the connections of each member, and the pieces that can go over one: beams, braces, tapered beams made of plates, and flat plates. */
function scene(state, drafts) {
  const by = new Map(); for (const c of state.connections) for (const id of new Set(membersOf(c))) if (id) (by.get(id) || by.set(id, []).get(id)).push(c);
  const taper = (d) => { const B = builtupOf(state, d.m.id), q = B?.spec; return B && { m: d.m, profile: { width: q.bf }, frame: { o: B.P, x: B.x, u: cross(B.up, B.x), v: B.up, len: q.L }, deep: (x) => q.d0 + (q.d1 - q.d0) * Math.max(0, Math.min(1, x / q.L)) + 2 * q.tf }; };   // from its underside
  return { state, by, beams: drafts.map((d) => (d.m.builtup ? taper(d) : d.m.type === 'beam' || d.m.type === 'brace' ? d : null)).filter((d) => d && !d.m.curve?.kind && Math.hypot(d.frame.x[0], d.frame.x[1]) > 0.35),
    plates: drafts.filter((d) => d.m.type === 'plate' && d.profile.kind === 'PL' && !d.m.role && !d.m.builtup && !d.m.curve && !d.m.bends && !d.m.shell) };
}
const SCENES = new WeakMap();   // the drafts of one build → what is read of them, for all its cap plates
function sceneOf(ctx) {
  let s = SCENES.get(ctx.parts); if (!s) { const l = [...ctx.parts.values()]; SCENES.set(ctx.parts, s = scene({ members: l.map((d) => d.m), connections: ctx.conns, profiles: ctx.profiles }, l)); } return s;
}
const usedBy = (S, id, self = null) => (S.by.get(id) || []).find((c) => c.id !== self && endAt(S.state, c, id) === top(S.state.members.find((m) => m.id === id))) || null;
/** The piece that goes on in line from the column's upper end, or null. */
function goesOn(S, m) {
  const e = top(m), T = m[e], near = S.state.members.filter((q) => q.id === m.id || (q.type !== 'plate' && [q.start, q.end].some((z) => Math.abs(z[0] - T[0]) < 60 && Math.abs(z[1] - T[1]) < 60 && Math.abs(z[2] - T[2]) < 60))); if (near.length < 2) return null;
  const j = findSplices({ ...S.state, members: near }).find((q) => (q.a === m.id && q.aEnd === e) || (q.b === m.id && q.bEnd === e)); return j ? (j.a === m.id ? j.b : j.a) : null;
}
const PAST = 60, ABOVE = 300;   // as conn-capplate.js: one that goes on past the column's face by less ends at it. ABOVE: farther up it is not on this column
/** The beam or brace that goes over a column: on it or a little above it, or past both its faces at the height of its top. One that is connected to the column is not over it. */
function beamOver(S, C) {
  const E = C.m[top(C.m)], N = add(E, mul(C.frame.v, C.voff)), joined = new Set((S.by.get(C.m.id) || []).flatMap((c) => membersOf(c))); let pts = null;
  for (const B of S.beams) {
    const f = B.frame, [x, y, up] = f.x, h = Math.hypot(x, y), d = [x / h, y / h], deep = B.deep ? B.deep(dot(sub(N, f.o), f.x)) : B.profile.depth, voff = B.deep ? deep / 2 : B.voff, rel = sub(N, add(f.o, mul(f.v, voff))), s = rel[0] * d[0] + rel[1] * d[1], e = rel[1] * d[0] - rel[0] * d[1], L = f.len * h, far = C.profile.width + C.profile.depth;
    if (Math.abs(e) > far || s < -far || s > L + far || joined.has(B.m.id)) continue;
    pts ||= C.profile.loops[0].map(([u, v]) => add(mul(C.frame.u, u), mul(C.frame.v, v)));
    const l = pts.map((q) => q[0] * d[0] + q[1] * d[1]), w = pts.map((q) => q[1] * d[0] - q[0] * d[1]), lo = s + Math.min(...l), hi = s + Math.max(...l); if (e + Math.min(...w) > 1 || e + Math.max(...w) < -1) continue;
    const W = [-d[0] * up, -d[1] * up, h], half = (deep / 2 * Math.abs(dot(f.v, W)) + B.profile.width / 2 * Math.abs(dot(f.u, W))) / h, z = f.o[2] + f.v[2] * voff + s * up / h - E[2];   // of its middle, from the column's top
    if (z - half >= -5 ? z - half <= ABOVE && hi > 5 && lo < L - 5 : z + half >= -10 && lo >= PAST && L - hi >= PAST) return B.m.id;
  }
  return null;
}
/** The plate drawn by hand that lies on the column's upper end, or no more than LIES over it, and covers the middle of its section. */
const LIES = 30;
function plateOver(S, C) {
  const e = top(C.m), M = add(C.m[e], mul(C.frame.v, C.voff)), a = mul(C.frame.x, e === 'end' ? 1 : -1);
  for (const B of S.plates) {
    const f = B.frame, na = dot(f.v, a); if (Math.abs(na) < 0.5) continue;
    const o = add(f.o, mul(f.v, B.voff)), h = dot(f.v, sub(o, M)) / na, half = B.profile.t / 2 / Math.abs(na); if (h + half < -1 || h - half > LIES) continue;
    const d = sub(add(M, mul(a, h)), o), q = [dot(d, f.x), dot(d, f.u)], L = B.m.outline; if (L ? offLoop(q, L.pts) < 0 && !L.inner?.some((l) => offLoop(q, l) < 0) : q[0] > 0 && q[0] < f.len && Math.abs(q[1]) < B.profile.b / 2) return B.m.id;
  }
  return null;
}
function reason(S, m) {
  if (m.type !== 'column') return ['hatplate.err.type'];
  const C = draftOf(m, S.state.profiles), bad = unfit(m, C?.profile); if (bad) return bad;
  if (S.by.get(m.id)?.some((c) => c.type === 'hatplate' || c.type === 'capplate')) return ['hatplate.err.taken'];
  if (usedBy(S, m.id)) return ['hatplate.err.used'];
  if (goesOn(S, m)) return ['hatplate.err.goes-on'];
  const beam = beamOver(S, C), plate = beam ? null : plateOver(S, C); return beam ? ['hatplate.err.beam-over', { beam }] : plate ? ['hatplate.err.plate', { plate }] : null;
}
/** The same for whoever is told: where the other connection can be made, that it can. */
function told(S, m) { const r = reason(S, m); return r?.[0] === 'hatplate.err.beam-over' && (S.caps ||= new Set(freeCaps(S.state).map((c) => c.column))).has(m.id) ? ['hatplate.err.beam', r[1]] : r; }
const look = (state) => scene(state, state.members.filter((m) => m.type !== 'column').map((m) => draftOf(m, state.profiles)).filter(Boolean));
export function whyNot(state, id) { const m = state.members.find((q) => q.id === id); return m ? told(look(state), m) : ['conn.err.part-missing']; }
/** The columns whose upper end is free. */
export function freeHats(state, ids = null) {
  const own = ids && new Set(ids), list = state.members.filter((m) => m.type === 'column' && (!own || own.has(m.id))); if (!list.length) return [];
  const S = look(state); return list.filter((m) => !reason(S, m)).map((m) => ({ column: m.id }));
}

export function hatFrom(state, id, P, unit = 0) {
  const m = state.members.find((q) => q.id === id), C = m && draftOf(m, state.profiles), bad = C ? unfit(m, C.profile) : ['conn.err.part-missing']; if (bad) return { why: bad };
  const n = norm(P.n[2] < 0 ? mul(P.n, -1) : P.n), end = top(m), a = mul(C.frame.x, end === 'end' ? 1 : -1), tilt = Math.atan2(len(cross(n, a)), dot(n, a)) / R;
  if (tilt > TILT_MAX + 1e-6 || n[2] < 0.02) return { why: ['hatplate.err.steep', { a: num(tilt), max: num(TILT_MAX) }] };
  const d = dot(n, sub(P.o, m[end])) / dot(n, a); if (d > 0.5) return { why: ['hatplate.err.above', { d: num(d) }] };
  if (-d > C.frame.len - LEFT_MIN) return { why: ['hatplate.err.nothing', { min: num(LEFT_MIN) }] };
  return { params: { hpMode: 2, hpAt: 0, hpUnit: unit === 1 ? 1 : 0, ...saidOf(n, unit), hpBack: Math.max(0, tidy(-d, 1e4)) } };
}

const row = (j) => ({ type: 'hatplate', column: j.column });
defineKind('hatplate', {
  defaults: HATPLATE_DEFAULTS, ids: ['column'], main: 'column', build, scans: true, weldsEnd: () => true, movesWithEnd: true, closes: true, vents: (c) => c.params.hpVent > 0, drawnAs: null,
  endAt: (state, c, id) => { const m = c.column === id && state.members.find((q) => q.id === id); return m ? top(m) : null; },
  takes: (c) => ['cap:' + c.column], taken: 'hatplate.err.taken',   // the same as a cap plate under a beam: one of the two
  free: (state, ids) => freeHats(state, ids).map(row),
  why: (state, ids) => { const S = look(state), own = new Set(ids), all = state.members.filter((m) => own.has(m.id)), cols = all.filter((m) => m.type === 'column'); return (cols.length ? cols : all).map((m) => [m.id, told(S, m)]).filter(([, r]) => r).map(([id, r]) => ({ id, text: t(...r) })); },
  asks: (m) => m.type === 'column' || (m.type !== 'plate' && Math.abs(m.end[2] - m.start[2]) > 0.9 * len(sub(m.end, m.start))),   // a post drawn as a beam or a brace too
  similar(state, c) { const pr = (id) => state.members.find((m) => m.id === id)?.profile.toUpperCase(), k = pr(c.column); return freeHats(state).filter((j) => pr(j.column) === k).map(row); },
  starts(state, c) { const m = state.members.find((q) => q.id === c.column), C = m && draftOf(m, state.profiles), cut = m && cutAt(m, top(m)), F = C && cut && cut.kind !== 'saddle' && cutFace(cut, C.frame, C.profile.width, C.profile.depth, 0); return F && Math.hypot(F.ku, F.kv) > 1e-6 ? { hpMode: 1 } : {}; },
  // a mirror: y is on the other side, and where the section is turned over with its depth x too; the legs of an equal angle change places, and with them x and y
  mirrored(c, { moved, image }) {
    if (!moved.has(c.column)) return null;
    const M = image(c.column), p = c.params, swap = Math.abs(M[0][1]) > Math.abs(M[0][0]), sg = (v) => (v < 0 ? -1 : 1), v = [p.hpVentX, p.hpVentY], to = swap ? [sg(M[0][1]) * v[1], sg(M[1][0]) * v[0]] : [sg(M[0][0]) * v[0], sg(M[1][1]) * v[1]];
    return { hpVentX: to[0] + 0, hpVentY: to[1] + 0, ...(swap ? { hpNx: p.hpNy, hpNy: p.hpNx, hpSx: p.hpSy, hpSy: p.hpSx } : {}) };
  },
  // a slope given here is one of the model, not of the column: it turns with the column. Where a mirror moved the column's line (an equal angle by its top), the plate stays on the steel
  worldTurn(c, { moved, dir, at, was, now }) {
    if (!moved.has(c.column) || c.params.hpMode !== 2) return null;
    const p = c.params, n0 = givenNormal(p), n = dir(n0); if (n[2] < 0.02) return null;
    const A = was(c.column), B = now(c.column), up = (m) => norm(sub(m[top(m)], m[top(m) === 'end' ? 'start' : 'end'])), E = at(A[top(A)]), F = B[top(B)], b = up(B), back = dot(n, sub(F, at(sub(A[top(A)], mul(up(A), p.hpBack))))) / dot(n, b);
    const out = { ...(len(sub(n, n0)) < 1e-9 ? {} : saidOf(n, p.hpUnit)), ...(Math.abs(back - p.hpBack) > 0.01 && Math.abs(back) < 10000 && len(sub(E, F)) < len(sub(B.end, B.start)) / 2 ? { hpBack: tidy(back, 1e4) } : {}) }; return Object.keys(out).length ? out : null;
  },
  hides(p, k, x) {
    if (k === 'boltStd') return true;   // holes only: no bolt is made
    if (['hpUnit', 'hpSlope', 'hpTo', 'hpBack'].includes(k)) return p.hpMode !== 2;
    if (k === 'hpDir') return p.hpMode !== 2 || p.hpTo !== 4;
    if (k === 'hpVent') return !(p.hpVent > 0) && !tube(x?.profile?.(x.c?.column));
    if (k === 'hpVentX' || k === 'hpVentY') return !(p.hpVent > 0);
    return (['hpNy', 'hpSx', 'hpSy', 'hpHole'].includes(k) && !(p.hpNx > 0)) || (k === 'hpSx' && !(p.hpNx > 1)) || (k === 'hpSy' && !(p.hpNy > 1));
  },
  sets: (p, k, v) => (k === 'hpUnit' ? hatUnit(p, v) || { no: t('hatplate.err.percent', { a: num(p.hpSlope) }) } : (k === 'hpNx' || k === 'hpNy') && v !== Math.round(v) ? { [k]: Math.round(v) } : null),   // the plate stays as it is; a count is whole
  rows: (c, x) => { const i = x?.info; return [['app.k.column', { member: c.column }], ...(i ? [['hatplate.row.size', { text: num(i.L) + ' x ' + num(i.W) + ' mm' }], ...(i.slope > SQUARE ? [['hatplate.row.slope', { text: num(i.slope) + '° (' + num(100 * Math.tan(i.slope * R)) + ' %)' }]] : []), ['hatplate.row.weld', { text: num(i.weld) + ' mm' }]] : [])]; },
  note: () => t('hatplate.note'), texts: { undo: 'hatplate.undo', none: 'hatplate.none', added: 'hatplate.added' },
  offer: { icon: 'bi-dc-hatplate', words: ['HATPLATE'], help: 'a plate that closes the top of a column with nothing over it, welded all round: square to it, along its end cut or at a slope; with a vent hole or bolt holes when asked.' },
});
defineParams({
  hpT: { label: 'hatplate.param.t', must: () => true }, hpOver: { label: 'hatplate.param.over', help: 'hatplate.help.over' }, hpAt: { label: 'hatplate.param.at', help: 'hatplate.help.at', choices: [0, 1] },
  hpMode: { label: 'hatplate.param.mode', choices: [0, 1, 2] }, hpUnit: { label: 'hatplate.param.unit', choices: [0, 1] }, hpSlope: { label: 'hatplate.param.slope' }, hpTo: { label: 'hatplate.param.to', choices: [0, 1, 2, 3, 4] }, hpDir: { label: 'hatplate.param.dir', help: 'hatplate.help.dir' }, hpBack: { label: 'hatplate.param.back', place: true, signed: true },
  hpVent: { label: 'hatplate.param.vent', help: 'hatplate.help.vent' }, hpVentX: { label: 'hatplate.param.vent-x', signed: true }, hpVentY: { label: 'hatplate.param.vent-y', signed: true },
  hpNx: { label: 'hatplate.param.nx' }, hpNy: { label: 'hatplate.param.ny' }, hpSx: { label: 'hatplate.param.sx' }, hpSy: { label: 'hatplate.param.sy' }, hpHole: { label: 'hatplate.param.hole' },
});
