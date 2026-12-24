/* SPDX-License-Identifier: Apache-2.0 */
/**
 * conn-bracing.js — braces on one gusset plate (kind 'bracing'). No DOM. Millimeters.
 *
 *   { type: 'bracing', layout, column?, beam?, braces: [{ id, end }], params, extra?: { braces: { <brace id>: { its own settings, P } } } }
 *   layout  corner   at a beam and a column, in one of the four corners they make        mid     at a point along a beam, over or under it: one brace, two (chevron) or more
 *           column   at a point along a column, on one side of it: one brace or more      base    at a column's foot, on its base plate
 *
 * Every setting is in params; a brace that needs another value of one of BRACE_KEYS has it in extra.braces. P there is its force (kN, tension positive).
 * How each shape of brace is held is in conn-brace-ends.js; the plate's outline is worked out by gusset-outline.js; the forces on its edges by aisc/ufm.js.
 *
 * The gusset's plane: ex and ey are square to the column's and the beam's axes, away from them toward the braces, so the gusset always lies on their + side; n = ex × ey.
 * The braces stay on their stored lines. Where a line does not pass through the work point asked for, it is said and nothing is moved: `moves` in the build's
 * info has where the end would go, for the command that does it when the user asks (conn-bracing-ui.js).
 *
 * info: { layout, faces, wp: { at, ecc }, braces: [{ id, mode, s0, miss, ecc, angle, bevel }], edges: { beam?, column? }, plan (points for the site detail), work (edgeWork), forces (edgeForces) }
 */
import { lineOfMember, seenAt, seenBy } from './curve-shape.js';
import { add, sub, mul, dot, cross, norm, len, dist, frame, voffFor } from './geom.js';
import { getProfile, plateName } from './profiles.js';
import { defineKind, kindAsk, isBeamEnd, allParams } from './conn-kinds.js';
import { defineParams, columnFace, PARAM_CHOICES, SIGNED_KEYS } from './connections.js';
import { gussetOutline, stepUp } from './gusset-outline.js';
import { reverseLoop, worldCorners } from './plate.js';
import { attach, angleRow, flatRow, boltOf, legLines, edgeWeld, num, HOLDS } from './conn-brace-ends.js';
import { cornerForces, baseForces, chevron } from './aisc/ufm.js';
import { enMin } from './bolt-code.js';
import { whereAt } from './sheet-lang.js';
import { t } from './i18n.js';

export const LAYOUTS = ['corner', 'mid', 'column', 'base'];
const NEED = { corner: ['column', 'beam'], mid: ['beam'], column: ['column'], base: ['column'] };
const MOST = 6, TOL = 1, R2D = 180 / Math.PI;
export const BRACING_DEFAULTS = Object.freeze({
  tp: 12, plateGrade: 'A36', brWp: 0, brWpX: 0, brWpY: 0, braceGap: 25, brClip: 20, brStep: 5, brLenB: 0, brLenC: 0,
  brJoin: 0, bolts: 3, brCols: 1, bracePitch: 75, braceGauge: 0, brColG: 0, braceEdge: 40, brLap: 200, brWeld: 6, brMargin: 25, brSide: 0, brStitch: 1,
  slotGap: 3, slotEnd: 0, brClaw: 'L4x4x1/2', brSplit: 13, brWebT: 10, brWebG: 75,
  boltD: 20, hole: 22, grade: 'A325', allowance: 30, boltL: 0,
  brWb: 6, brTo: 0, brShop: 0, brWc: 6, brAng: 'L4x4x3/8', brAngW: 0, brT: 10, brRows: 3, brPitch: 75, brGage: 140, brEdge: 40, brOff: 13, brTabCols: 1, brTabSide: 0,
  brR: 0, brA: 0, brStiff: 0, brDVb: 0,
});
/** The settings a brace can have a value of its own for. */
export const BRACE_KEYS = ['brJoin', 'bolts', 'brCols', 'bracePitch', 'braceGauge', 'brColG', 'braceEdge', 'braceGap', 'brLap', 'brWeld', 'brMargin', 'brSide', 'brStitch', 'brClaw', 'brSplit', 'brWebT', 'brWebG'];
const names = { brWp: [0, 1, 2, 3], brWpX: 's', brWpY: 's', brClip: 0, brStep: 0, brLenB: 0, brLenC: 0, brJoin: [0, 1], brCols: [1, 2], brColG: 0, brLap: 0, brWeld: 0, brMargin: 0, brSide: [0, 1], brStitch: 0, brClaw: 0, brSplit: 0, brWebT: 0, brWebG: 0,
  brWb: 0, brTo: [0, 1, 2, 3, 4], brShop: [0, 1], brWc: 0, brAng: 0, brAngW: [0, 1], brT: 0, brRows: 0, brPitch: 0, brGage: 0, brEdge: 0, brOff: 0, brTabCols: [1, 2], brTabSide: [0, 1], brR: 's', brA: 's', brStiff: [0, 1, 2], brDVb: 0 };
defineParams(Object.fromEntries(Object.entries(names).map(([k, v]) => [k, { label: 'brac.param.' + k.toLowerCase(), help: 'brac.help.' + k.toLowerCase(), ...(Array.isArray(v) ? { choices: v } : {}), ...(v === 's' ? { signed: true } : {}) }])));

const ownOf = (c, id) => c.extra?.braces?.[id] || {};
/** A brace's settings: the connection's, with its own in place of them. */
export const braceSet = (c, id) => { const { P: _p, ...own } = ownOf(c, id); return { ...c.params, ...own }; };
const mainId = (c) => (c.layout === 'mid' ? c.beam : c.layout !== 'corner' ? c.column : c.params?.brTo === 0 && c.params.brShop === 1 ? c.column : c.beam);

// ---- the plane and its members ----
const cr2 = (a, b) => a[0] * b[1] - a[1] * b[0], sub2 = (a, b) => [a[0] - b[0], a[1] - b[1]], dot2 = (a, b) => a[0] * b[0] + a[1] * b[1];
const line2 = (p, d, s, q = 0) => [p[0] + d[0] * s - d[1] * q, p[1] + d[1] * s + d[0] * q];
/** Where two lines { p, d } of the plane cross, or null. */
const crossing = (a, b) => { const k = cr2(a.d, b.d); return Math.abs(k) < 1e-6 ? null : line2(a.p, a.d, cr2(sub2(b.p, a.p), b.d) / k); };
const awayDir = (B, end) => norm(sub(end === 'start' ? B.m.end : B.m.start, B.m[end]));

/** The members it joins, set out in the gusset's plane, or { error }. */
function setOut(c, parts) {
  const C = NEED[c.layout].includes('column') ? parts.get(c.column) : null, B = NEED[c.layout].includes('beam') ? parts.get(c.beam) : null, list = c.braces.map((b) => ({ ...b, D: parts.get(b.id) }));
  if (list.some((b) => !b.D) || NEED[c.layout].some((k) => !parts.get(c[k]))) return { error: t('conn.err.part-missing') };
  const S = C || B, ds = list.map((b) => awayDir(b.D, b.end)), sum = norm(ds.reduce(add, [0, 0, 0])), N0 = list[0].D.m[list[0].end];
  // the plane has the support's axis in it, and the beam's or the first brace's line
  const a = S.frame.x, other = B && C ? B.frame.x : ds.find((d) => len(cross(a, d)) > 0.1);
  if (!other || len(cross(a, other)) < 0.1) return { error: t('conn.err.gu-along') };
  let n = norm(cross(a, other));
  const out = (ax) => { const e = cross(n, ax); return dot(e, sum) < 0 ? mul(e, -1) : e; };
  const lead = (ax) => (dot(ds.find((d) => Math.abs(dot(d, ax)) > 0.01) || ax, ax) < 0 ? mul(ax, -1) : ax);   // the way the first brace leans: it does not change when the member is turned end for end
  let ex, ey;
  if (C && B) { const away = sub(mid3(B), nearest(C, mid3(B))); ex = cross(n, a); if (dot(ex, away) < 0) ex = mul(ex, -1); ey = mul(a, dot(sum, a) < 0 ? -1 : 1); }
  else if (C) { ex = out(a); ey = c.layout === 'base' ? mul(a, a[2] < 0 ? -1 : 1) : lead(a); }
  else { ey = out(a); ex = lead(a); }
  n = cross(ex, ey);
  // the origin: on the support's center line; at a beam and a column where their center lines cross
  const axis = (X) => { const o = add(X.frame.o, mul(X.frame.v, X.voff)); return { o, x: X.frame.x }; }, AS = axis(S), W = [0, 0, 0];
  const to = (P, o = W) => { const g = sub(P, o); return [dot(g, ex), dot(g, ey), dot(g, n)]; };
  const flat = (o, x) => { const p = to(o), q = [dot(x, ex), dot(x, ey)], l = Math.hypot(...q); return { p: [p[0], p[1]], d: [q[0] / l, q[1] / l], z: p[2] }; };
  const LS = flat(AS.o, AS.x), LB = B && C ? flat(axis(B).o, B.frame.x) : null, LN = flat(N0, ds[0]);
  const o2 = LB ? crossing(LS, LB) : c.layout === 'base' ? [...to(S.frame.o[2] + S.frame.len * S.frame.x[2] < S.frame.o[2] ? add(AS.o, mul(AS.x, S.frame.len)) : AS.o)].slice(0, 2) : crossing(LS, LN);
  if (!o2) return { error: t('conn.err.gu-along') };
  const O = add(add(mul(ex, o2[0]), mul(ey, o2[1])), mul(n, LS.z)), loc = (P) => to(P, O), dir = (v) => [dot(v, ex), dot(v, ey)];
  const braces = [];
  for (const [i, b] of list.entries()) {
    const d3 = ds[i], N = add(b.D.m[b.end], [0, 0, 0]), p = loc(N);
    if (Math.abs(dot(d3, n)) > 2e-3) return { error: t('brac.err.plane', { brace: b.D.m.name || b.D.profile.name, a: num(Math.asin(Math.abs(dot(d3, n))) * R2D) }) };
    const d = dir(d3), l = Math.hypot(...d);
    const u = [d[0] / l, d[1] / l], q3 = cross(n, d3), off = b.D.voff * dot(b.D.frame.v, q3);   // drawn by its top or bottom line, its steel is beside that line: pa is on the middle of the steel, where its force is
    braces.push({ ...b, i, d3, d: u, q3, N, p: [p[0], p[1]], pa: line2(p, u, 0, off), off, z: p[2] });
  }
  return { C, B, S, braces, ex, ey, n, O, loc, dir, at: (x, y, z = 0) => add(O, add(add(mul(ex, x), mul(ey, y)), mul(n, z))), beamLine: LB ? { p: sub2(LB.p, o2), d: LB.d, z: LB.z - LS.z } : B ? { p: [0, 0], d: [1, 0], z: 0 } : null };
}
/** How far steel from z0 to z1 goes past the flat of a face; 0 while the fillet beside the flat is less than half a millimeter high there. */
function pastFlat(f, z0, z1) {
  const e = Math.max(f.z[0] - z0, z1 - f.z[1], 0), r = f.fillet || 0, k = Math.min(e, r);
  return e > 0.01 && (e > r || r - Math.sqrt(r * r - k * k) > 0.5) ? e : 0;
}
const mid3 = (X) => add(X.frame.o, mul(X.frame.x, X.frame.len / 2));
const nearest = (X, P) => add(X.frame.o, mul(X.frame.x, dot(sub(P, X.frame.o), X.frame.x)));

/** The faces the gusset stands on: [{ id, name, p, n (2D), t (2D, along it), kind, wall, part, lo, hi (where its steel is along t), z: [z0, z1] (the flat it can stand on), fillet (its radius beside the flat, at a column's web), room (between the column's flanges), … }] or { error }. */
function facesOf(c, G, ctx) {
  const { C, B, ex, ey, n, loc } = G, out = [];
  if (C) {
    const cp = C.profile, f = C.frame, aligned = Math.max(Math.abs(dot(ex, f.u)), Math.abs(dot(ex, f.v)));
    if (!['I', 'RHS', 'CHS'].includes(cp.kind)) return { error: t('brac.err.column', { profile: cp.name }) };
    if (cp.kind !== 'CHS' && aligned < 0.9995) return { error: t('brac.err.column-turn') };
    const F = columnFace(C, ex), mid = dot(add(C.frame.o, mul(F.across, F.mid)), n) - dot(G.O, n), room = F.onWeb ? cp.d / 2 - cp.tf : cp.kind === 'CHS' ? 0 : F.flat / 2, fillet = F.onWeb ? cp.r || 0 : 0, half = room - fillet, ends = [0, f.len].map((x) => loc(add(f.o, mul(f.x, x)))[1]).sort((x, y) => x - y);
    const x0 = loc(add(f.o, mul(ex, F.off)))[0];
    out.push({ id: c.column, name: 'column', p: [x0, 0], n: [1, 0], t: [0, 1], F, tips: F.onWeb ? x0 - F.off + cp.bf / 2 : x0, wall: F.wall, z: [mid - half, mid + half], fillet, room: [mid - room, mid + room], round: cp.kind === 'CHS', lo: ends[0], hi: ends[1], part: C });
  }
  if (B) {
    const bp = B.profile, f = B.frame, L = G.beamLine, d = L.d, nb = [-d[1], d[0]], s = nb[1] < 0 || (C ? dot2(nb, [0, 1]) < 0 : false) ? -1 : 1, n2 = [nb[0] * s, nb[1] * s], n3 = add(mul(ex, n2[0]), mul(ey, n2[1])), sV = dot(f.v, n3);
    if (!['I', 'RHS', 'C'].includes(bp.kind)) return { error: t('brac.err.beam', { profile: bp.name }) };
    if (Math.abs(sV) < 0.9995) return { error: t('brac.err.beam-turn') };
    const p = [L.p[0] + n2[0] * bp.depth / 2, L.p[1] + n2[1] * bp.depth / 2], tt = [n2[1], -n2[0]], half = bp.kind === 'RHS' ? bp.b / 2 - (bp.ro || 2 * bp.t) : bp.width / 2, ends = [0, f.len].map((x) => dot2(sub2(loc(add(f.o, mul(f.x, x))), p), tt));
    let [lo, hi] = [Math.min(...ends), Math.max(...ends)];
    // the beam is cut back at the column by its own connection: the gusset is on it from there
    const near = Math.abs(ends[0]) < Math.abs(ends[1]) ? 'start' : 'end', bc = C && (ctx.conns || []).find((x) => isBeamEnd(x) && x.beam === c.beam && x.end === near), made = bc && kindAsk(bc, 'build', bc, ctx), by = made?.setbacks?.find((x) => x.member === c.beam)?.by || 0;
    if (C) lo += by;
    out.push({ id: c.beam, name: 'beam', p, n: n2, t: tt, wall: bp.kind === 'RHS' ? bp.t : bp.tf, z: [L.z - half, L.z + half], lo, hi, part: B, half: bp.depth / 2, joint: made?.plates || [] });
  }
  if (c.layout === 'base') {
    const bc = (ctx.conns || []).find((x) => x.type === 'baseplate' && x.column === c.column), made = bc && kindAsk(bc, 'build', bc, ctx), q = made?.plates?.find((x) => x.key === bc.id + '.plate');
    if (!q) return { error: t('brac.err.no-base') };
    const pr = getProfile(q.profileName), box = worldCorners({ start: q.start, end: q.end, length: dist(q.start, q.end), frame: frame(q.start, q.end, q.rotation), profile: pr, outline: q.outline, voff: 0 }).map(loc), y = Math.max(...box.map((v) => v[1])), top = box.filter((v) => v[1] > y - 0.5), xs = top.map((v) => v[0]), zs = top.map((v) => v[2]);
    out.push({ id: q.key, name: 'base', p: [0, y], n: [0, 1], t: [1, 0], wall: pr.t, z: [Math.min(...zs), Math.max(...zs)], lo: Math.min(...xs), hi: Math.max(...xs), joint: made.plates.filter((x) => x !== q), rods: made.bolts.map((b) => ({ at: loc(b.head), d: b.d })), base: true });
  }
  return { faces: out };
}

/** Where the work point is asked to be: in the plane, from where the center lines cross. */
function workPoint(c, G, faces) {
  const p = c.params, [f1, f2] = faces;
  if (p.brWp === 2) return [p.brWpX, p.brWpY];
  if (p.brWp === 1) return f2 ? cornerOf(faces) : crossing({ p: f1.p, d: f1.t }, { p: G.braces[0].pa, d: G.braces[0].d }) || [0, 0];
  if (p.brWp === 3) {   // the members' lines as they are drawn: a beam's top of steel, not its middle
    if (G.C && G.B) { const o = G.loc(G.B.frame.o); return crossing({ p: [0, 0], d: [0, 1] }, { p: [o[0], o[1]], d: G.beamLine.d }) || [0, 0]; }
    if (G.B && !G.C) { const b = G.braces[0], o = G.loc(G.B.frame.o); return crossing({ p: [0, o[1]], d: [1, 0] }, { p: b.p, d: b.d }) || [0, 0]; }
  }
  return meeting(c, G);
}
/** Where the center lines meet: a beam's and a column's crossing; of braces on one member, the middle of where their lines cross its center line. */
function meeting(c, G) {
  if (c.layout === 'mid' || c.layout === 'column') {
    const ax = c.layout === 'mid' ? { p: [0, 0], d: [1, 0] } : { p: [0, 0], d: [0, 1] }, xs = G.braces.map((b) => crossing(ax, { p: b.pa, d: b.d })).filter(Boolean);
    if (xs.length) return [0, 1].map((i) => (Math.min(...xs.map((x) => x[i])) + Math.max(...xs.map((x) => x[i]))) / 2);
  }
  return [0, 0];
}
const nameOf = (b) => b.D.m.name || b.D.profile.name;
const cornerOf = (faces) => crossing({ p: faces[0].p, d: faces[0].t }, { p: faces[1].p, d: faces[1].t });

/** Where a fitting at the column has steel: { x: [0, how far out], y half, z: [z0, z1] off the gusset's middle, its bolts' heads with it }. */
function fitting(p, tp, Lj, a) {
  const h = p.boltD + 5;
  if (p.brTo === 1) return [{ out: a.h ?? a.b, half: Lj / 2, z: [-tp / 2 - a.t - h, tp / 2 + a.t + h] }, { out: a.t + h, half: Lj / 2, z: [-tp / 2 - a.b, tp / 2 + a.b] }];
  if (p.brTo === 2) { const o = p.brOff + 2 * p.brEdge + (p.brTabCols - 1) * p.brGage, z = [-tp / 2 - h, tp / 2 + p.brT + h]; return [{ out: o, half: Lj / 2, z: p.brTabSide === 1 ? [-z[1], -z[0]] : z }]; }
  return [{ out: p.brT + h, half: Lj / 2, z: [-p.brGage / 2 - p.brEdge, p.brGage / 2 + p.brEdge] }];
}
/** How far along a brace's line an upright box reaches within the brace's width and `room` round it; -Infinity when it is not in its way. */
function boxAhead(l, [q0, q1], [x0, x1, y0, y1], room) {
  const own = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]].map((q) => { const g = sub2(q, l.foot); return [dot2(g, l.d2), cr2(l.d2, g)]; });
  let s = -Infinity;
  own.forEach((a, i) => { const b = own[(i + 1) % 4]; for (const k of [0, 1, (q0 - room - a[1]) / (b[1] - a[1]), (q1 + room - a[1]) / (b[1] - a[1])]) if (k >= 0 && k <= 1) { const q = a[1] + (b[1] - a[1]) * k; if (q >= q0 - room - 1e-6 && q <= q1 + room + 1e-6) s = Math.max(s, a[0] + (b[0] - a[0]) * k); } });
  return s + room;
}

export function buildBracing(c, ctx, back = null, round = 0) {
  const p = allParams(c), problems = [], tp = p.tp;
  if (!c.braces?.length) return { problems: [t('conn.err.part-missing')] };
  if (!(tp >= 1)) return { problems: [t('brac.err.tp')] };
  const G = setOut(c, ctx.parts);
  if (G.error) return { problems: [G.error] };
  const fs = facesOf(c, G, ctx);
  if (fs.error) return { problems: [fs.error] };
  const faces = fs.faces, wp = workPoint(c, G, faces), meet = meeting(c, G), key = c.id + '.gusset', out = { setbacks: [], cuts: [], plates: [], holes: [], bolts: [], welds: [] };
  const colF = faces.find((f) => f.name === 'column'), beamF = faces.find((f) => f.name === 'beam'), to = c.layout === 'corner' ? p.brTo : 0;
  if (to && to !== 4 && colF.part.profile.kind !== 'I' && to !== 2) return { problems: [t('brac.err.hss-bolts')] };

  // ---- each brace's end, on its own line ----
  const lines = G.braces.map((b) => {
    const s = dot2(sub2(wp, b.p), b.d), foot = line2(b.p, b.d, s), miss = cr2(b.d, sub2(wp, b.pa)), ecc = cr2(b.d, sub2(meet, b.pa));   // miss, ecc: how far the middle of its steel passes from the work point, and from where the center lines meet
    return { ...b, key: c.id + '.b' + (b.i + 1), conn: c.id, gusset: key, foot, axis: line2(foot, b.d, 0, b.off), s0: -s, miss, ecc, len: b.D.frame.len, q: b.q3, n: G.n, d2: b.d, d: b.d3, set: braceSet({ ...c, params: p }, b.id), name: nameOf(b) + (G.braces.some((x) => x !== b && nameOf(x) === nameOf(b)) ? ' ' + b.id : ''), at: (x, q, z) => { const r = line2(foot, b.d, x, q); return G.at(r[0], r[1], z); }, on: (x, q) => line2(foot, b.d, x, q) };
  });
  const holds = lines.map((l) => attach(l.D, l.set, l, tp)), bad = holds.findIndex((h) => h.error);
  if (bad >= 0) return { problems: [(lines.length > 1 ? lines[bad].name + ': ' : '') + holds[bad].error] };
  const zG = holds[0].z;
  for (const [i, h] of holds.entries()) if (Math.abs(h.z - zG) > 0.5) return { problems: [t('brac.err.sides', { brace: lines[i].name, first: lines[0].name, e: num(Math.abs(h.z - zG)) })] };
  for (const f of faces) {   // the gusset stands on the steel
    const lo = zG - tp / 2, hi = zG + tp / 2;
    if (f.round) { if (Math.abs(zG) > 1) return { problems: [t('brac.err.round-off', { e: num(Math.abs(zG)) })] }; continue; }
    if (hi <= f.z[0] || lo >= f.z[1]) return { problems: [t(f.name === 'beam' ? 'brac.err.off-beam' : f.base ? 'brac.err.off-base' : 'brac.err.off-column', { e: num(Math.max(f.z[0] - hi, lo - f.z[1])) })] };
    const past = pastFlat(f, lo, hi);
    if (past) problems.push(t(f.name === 'beam' ? 'brac.warn.off-beam' : f.base ? 'brac.warn.off-base' : 'brac.warn.off-column', { e: num(past) }));
  }

  // ---- how far back each brace stops: clear of the faces, of its neighbors, and of nothing else that is there ----
  const offFace = to === 0 ? 0 : to === 3 ? p.brT : p.brOff, angleN = to === 1 ? getProfile(p.brAng) : null;
  if (to === 1 && angleN?.kind !== 'L') return { problems: [t('brac.err.angle', { name: p.brAng || '?' })] };
  const ends = lines.map((l, i) => {
    const h = holds[i], gap = l.set.braceGap, zones = [{ by: 0, q: h.body, z: h.deep }, ...(h.ahead ? [h.ahead] : [])];   // the brace, and what it is held by past its end
    let s = -Infinity;
    const clear = (pt, nr, g, list = zones) => { const dn = dot2(l.d2, nr); for (const { by, q } of list) for (const x of q) { const o = dot2(sub2(l.on(0, x), pt), nr); if (dn > 0.02) s = Math.max(s, (g - o) / dn + by); else if (o < g - 0.01) s = Infinity; } };
    for (const f of faces) for (const z of zones) {
      const wide = (r) => z.z[0] < r[0] + 0.01 || z.z[1] > r[1] - 0.01, pocket = f.F?.onWeb && (wide(f.room) || (gap < f.fillet && wide(f.z)));   // wider than the room between the column's flanges: it stops outside them
      clear(pocket ? [f.tips, 0] : f.p, f.n, gap, [z]);
    }
    lines.forEach((m, j) => {
      if (j === i) return;
      const X = crossing({ p: l.foot, d: l.d2 }, { p: m.foot, d: m.d2 }), w = sub2(l.d2, m.d2), k = Math.hypot(...w);
      if (X && k > 1e-3) clear(X, [w[0] / k, w[1] / k], gap / 2); else if (dot2(l.d2, m.d2) > 0.999 && Math.abs(cr2(l.d2, sub2(m.foot, l.foot))) < (h.body[1] - h.body[0] + holds[j].body[1] - holds[j].body[0]) / 2) s = Infinity;
    });
    return s === Infinity ? s : stepUp(Math.max(s, l.s0, back?.[i] ?? -Infinity), p.brStep);
  });
  if (ends.includes(Infinity)) return { problems: [t('brac.err.no-room', { brace: lines[ends.indexOf(Infinity)].name })] };
  const made = lines.map((l, i) => {
    if (ends[i] - l.s0 > l.len / 2) return null;
    out.setbacks.push({ member: l.id, end: l.end, by: Math.max(0, ends[i] - l.s0) });
    return holds[i].make(ends[i]);
  });
  if (made.includes(null)) return { problems: [t('brac.err.short', { brace: lines[made.indexOf(null)].name })] };
  for (const [i, m] of made.entries()) { for (const k of ['plates', 'holes', 'bolts']) out[k].push(...m[k]); problems.push(...(holds[i].warn ? [holds[i].warn] : []), ...m.problems); }

  // ---- the plate's outline ----
  const pts = (i, list) => list.map(([s, q]) => lines[i].on(s, q)), need = made.flatMap((m, i) => pts(i, m.need)), tips = made.flatMap((m, i) => pts(i, [[m.corner.s, m.corner.q0], [m.corner.s, m.corner.q1]]));
  const bolts = made.flatMap((m, i) => m.pts.map(([s, q]) => ({ p: lines[i].on(s, q), edge: lines[i].set.braceEdge, along: lines[i].d2 }))), corner = faces.length > 1 ? cornerOf(faces) : null, half = [];
  const rows = Math.max(1, Math.round(p.brRows)), Lj = (rows - 1) * p.brPitch + 2 * p.brEdge, put = (f, k, o = 0) => [f.p[0] + f.t[0] * k + f.n[0] * o, f.p[1] + f.t[1] * k + f.n[1] * o], alongF = (f, q) => dot2(sub2(q, f.p), f.t), gapOf = (f) => (f === colF ? (to === 4 ? Math.max(p.brOff, 1) : offFace) : 0);
  if (corner) {
    const [f1, f2] = faces, c1 = alongF(f1, corner), c2 = alongF(f2, corner), up = f1.t[1] > 0 ? 1 : -1;
    const high = Math.max(...tips.map((q) => up * (alongF(f1, q) - c1))), wide = Math.max(...tips.map((q) => alongF(f2, q) - c2));
    const lc = p.brLenC || Math.max(high * (to === 4 ? 0 : 1), to && to !== 4 ? Lj + 2 * Math.max(p.brClip, 10) : 0), lb = p.brLenB || Math.max(wide, 0);
    if (to !== 4) need.push(put(f1, c1 + up * lc, gapOf(f1)));
    need.push([corner[0] + gapOf(f1) * f1.n[0], corner[1] + gapOf(f1) * f1.n[1]], put(f2, c2 + lb));
    if (to && to !== 4) need.push(put(f1, c1 + up * lc, gapOf(f1) + (to === 3 ? 20 : to === 2 ? (p.brTabCols - 1) * p.brGage + 2 * p.brEdge : angleN.h ?? angleN.b)));
  } else {
    const f = faces[0], ks = tips.map((q) => alongF(f, q)), mid = (Math.min(...ks) + Math.max(...ks)) / 2, l = Math.max(Math.max(...ks) - Math.min(...ks), f === colF ? p.brLenC : p.brLenB) / 2;
    need.push(put(f, mid - l), put(f, mid + l));
  }
  lines.forEach((l, i) => { if (holds[i].square !== null) half.push({ p: l.on(ends[i] - holds[i].square, 0), n: [-l.d2[0], -l.d2[1]] }); });
  const O = gussetOutline({ need, bolts, faces: [...faces.map((f) => ({ p: f.p, n: f.n, gap: gapOf(f) })), ...half], corners: corner ? [[corner[0] + gapOf(faces[0]), corner[1], p.brClip]] : [], clip: p.brClip, step: p.brStep, snap: 6, from: corner ? null : faces[0].p });
  if (O.error) return { problems: [...problems, t('conn.err.gu-room')] };
  if (O.left.length) problems.push(t('brac.warn.clip'));
  if (O.short.length) problems.push(t('brac.warn.cut-short', { e: num(Math.max(0, Math.min(...O.short.map((s) => s.has)))) }));
  // its first corner is the one nearest the joint, whatever its size: what hangs on its edges stays there
  let loop = O.loop; { const from = corner || faces[0].p, near = loop.reduce((b, q, i) => (Math.hypot(q[0] - from[0], q[1] - from[1]) < Math.hypot(loop[b][0] - from[0], loop[b][1] - from[1]) - 1e-6 ? i : b), 0); loop = [...loop.slice(near), ...loop.slice(0, near)]; }

  // something of the beam's own joint, or of the base plate, where the gusset goes, or where its angles, tab or end plate at the column go: said once
  let told = false;
  const inWay = (f, a, b) => {
    const own = f !== colF || !to || to === 4 ? [0, 0] : to === 1 ? [angleN.b, angleN.b] : to === 2 ? (p.brTabSide === 1 ? [p.brT, 0] : [0, p.brT]) : [p.brGage / 2 + p.brEdge - tp / 2, p.brGage / 2 + p.brEdge - tp / 2], z = [-tp / 2 - own[0], tp / 2 + own[1]], off = f === colF && to === 4 ? gapOf(f) : 0;
    for (const q of f === colF ? beamF?.joint || [] : f.joint || []) {
      if (told) return;
      const pr = getProfile(q.profileName), box = pr && worldCorners({ start: q.start, end: q.end, length: dist(q.start, q.end), frame: frame(q.start, q.end, q.rotation), profile: pr, outline: q.outline, voff: 0 }).map(G.loc), span = (g) => { const v = box.map(g); return [Math.min(...v), Math.max(...v)]; };
      if (!box || span((v) => dot2(sub2(v, f.p), f.n))[1] <= off + 1) continue;
      const [z0, z1] = span((v) => v[2]), [k0, k1] = span((v) => alongF(f, v));
      if (z0 < zG + z[1] - 1 && z1 > zG + z[0] + 1 && k0 < b - 1 && k1 > a + 1) { told = true; problems.push(t('brac.warn.in-way', { what: q.role })); }
    }
  };

  // ---- its edges on the members ----
  const edges = {};
  for (const f of faces) {
    const on = loop.filter((q) => Math.abs(dot2(sub2(q, f.p), f.n) - gapOf(f)) < 0.01).map((q) => alongF(f, q)), a = Math.min(...on), b = Math.max(...on);
    if (f === colF && to === 4) { inWay(f, a, b); continue; }
    if (!(b - a > 20)) return { problems: [...problems, t('conn.err.gu-room')] };
    const lo = Math.max(a, f.lo), hi = Math.min(b, f.hi), past = Math.max(f.lo - a, b - f.hi);
    if (!(hi - lo > 20)) return { problems: [...problems, t('brac.err.past', { member: f.base ? t('conn.role.baseplate') : f.part.profile.name })] };
    if (past > 0.5 && !(f === beamF && corner && b <= f.hi)) problems.push(t('brac.warn.past', { member: f.base ? t('conn.role.baseplate') : f.part.profile.name, e: num(past) }));
    edges[f.name] = { a: lo, b: hi, L: hi - lo, mid: (lo + hi) / 2, face: f };
    inWay(f, a, b);
    if (f.rods?.some((r) => Math.abs(r.at[2] - zG) < tp / 2 + 1.1 * r.d && r.at[0] > a && r.at[0] < b)) problems.push(t('brac.warn.rod'));
  }
  const reachOn = (l) => { const ring = loop.map((q) => { const g = sub2(q, l.foot); return [dot2(g, l.d2), cr2(l.d2, g)]; }), f = (q) => { let m = -Infinity; ring.forEach((a, i) => { const b = ring[(i + 1) % ring.length]; if ((a[1] - q) * (b[1] - q) <= 0 && Math.abs(a[1] - b[1]) > 1e-9) m = Math.max(m, a[0] + (b[0] - a[0]) * (q - a[1]) / (b[1] - a[1])); }); return m; }; f.corners = (q0, q1) => ring.filter((q) => q[1] >= q0 && q[1] <= q1).map((q) => q[0]); return f; };
  made.forEach((m, i) => { const r = m.tail?.(reachOn(lines[i])); if (r) { out.cuts.push(...r.cuts); out.welds.push(...r.welds); problems.push(...r.problems); } });

  // a fitting at the column is as high as the gusset's edge puts it: a brace that would run into it stops short of it, and the plate follows
  if (to && to !== 4) {
    const boxes = fitting(p, tp, Lj, angleN), y = edges.column.mid, zones = (h) => [{ by: 0, q: h.body, z: h.deep }, ...(h.ahead ? [h.ahead] : [])];   // the claw angles and web plates of a wide flange go in first
    const next = lines.map((l, i) => Math.max(ends[i], ...zones(holds[i]).flatMap((q) => boxes.filter((b) => q.z[0] < zG + b.z[1] && q.z[1] > zG + b.z[0]).map((b) => boxAhead(l, q.q, [colF.p[0], colF.p[0] + b.out, y - b.half, y + b.half], 10) + q.by))));
    const run = next.findIndex((v, i) => v > ends[i] + 0.01);
    if (run >= 0 && round < 12) return buildBracing(c, ctx, next, round + 1);
    if (run >= 0) problems.push(t('brac.warn.fitting', { brace: lines[run].name }));
  }

  // ---- the plate ----
  const main = mainId(c), xs = loop.map((q) => q[0]), ys = loop.map((q) => q[1]), [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)], ym = (y0 + y1) / 2, c0 = G.at(x0, ym, zG), c1 = G.at(x1, ym, zG), f0 = frame(c0, c1, 0), rotation = Math.atan2(dot(G.ey, f0.v), dot(G.ey, f0.u)) * 180 / Math.PI, turn = Math.sign(dot(frame(c0, c1, rotation).u, G.ey)) || 1;
  const row = loop.map(([x, y]) => [x - x0, turn * (y - ym), 0]);
  const plate = { key, role: t('conn.role.gusset'), profileName: plateName(tp, y1 - y0), material: p.plateGrade || 'A36', start: c0, end: c1, rotation, position: 'middle', attachTo: main, outline: { pts: turn > 0 ? row : reverseLoop(row) } };
  out.plates.unshift(plate);
  const weld = (id, size, L, where, at) => ({ conn: c.id, kind: 'fillet', size, between: [id, key], length: 2 * L, ...whereAt(where), both: true, ...(at ? { path: at } : {}) }), joint = [];
  for (const [name, e] of Object.entries(edges)) if (name !== 'column' || to === 0) joint.push(weld(e.face.id, name === 'column' ? p.brWc : p.brWb, e.L, name === 'column' ? 'conn.weld.brac-column' : e.face.base ? 'conn.weld.brac-base' : 'conn.weld.brac-beam'));
  if (to && to !== 4) joint.push(...sideJoint(c, p, { G, colF, e: edges.column, zG, tp, out, problems, key, main, angle: angleN, Lj, rows, to }));
  out.welds.unshift(...joint);

  // ---- what it reports ----
  const asides = [], say = lines.map((l) => ({ id: l.id, name: l.name, miss: l.miss, ecc: l.ecc }));
  for (const b of say) {
    if (Math.abs(b.miss) > TOL) problems.push(t('brac.warn.wp-miss', { brace: b.name, e: num(Math.abs(b.miss)) }));
    if (Math.abs(b.ecc) > TOL && Math.abs(b.miss) <= TOL && lines.length > 1 && (c.layout === 'mid' || c.layout === 'column')) { const P = forceOf(c, b.id), v = { brace: b.name, e: num(Math.abs(b.ecc)), member: c.layout === 'mid' ? c.beam : c.column }; asides.push(P ? t('brac.warn.ecc-mid-moment', { ...v, m: num(Math.abs(P * b.ecc) / 1000), p: num(P) }) : t('brac.warn.ecc-mid', v)); }
    if (Math.abs(b.ecc) > TOL && c.layout === 'corner') { const P = forceOf(c, b.id); problems.push(P ? t('brac.warn.ecc-moment', { brace: b.name, e: num(Math.abs(b.ecc)), m: num(Math.abs(P * b.ecc) / 1000), p: num(P) }) : t('brac.warn.ecc', { brace: b.name, e: num(Math.abs(b.ecc)) })); }
  }
  if (c.layout === 'column') {   // made before the column had its base plate: it stands on the column alone, and stays so
    const a = G.C.frame, L = a.len, up = dot(sub(G.at(...lines[0].axis, zG), a.o), a.x), low = a.x[2] > 0 ? up : L - up, plate = (ctx.conns || []).find((o) => o.type === 'baseplate' && o.column === c.column);
    if (plate && lines[0].d[2] > 0 && Math.abs(low) <= Math.max(G.C.profile.depth, 300)) asides.push(t('brac.warn.base-later', { base: plate.id }));
  }
  const info = {
    layout: c.layout, setback: Math.max(...lines.map((l, i) => ends[i] - l.s0)), tp,
    wp: { at: wp, world: G.at(wp[0], wp[1], zG), mode: p.brWp }, axes: G.at(0, 0, zG), ex: G.ex, ey: G.ey, n: G.n,
    braces: lines.map((l, i) => ({ id: l.id, name: l.name, section: l.D.profile.name, mode: holds[i].mode, width: holds[i].body[1] - holds[i].body[0], s0: ends[i], foot: G.at(l.axis[0], l.axis[1], zG), at: l.at(ends[i], 0, zG), miss: l.miss, ecc: l.ecc, d: l.d2, angle: Math.atan2(Math.abs(l.d2[0]), Math.abs(l.d2[1])) * R2D, far: made[i].corner.s, moves: Math.abs(l.miss) > TOL ? toLine(l, G.at(wp[0], wp[1], l.z)) : null })),
    edges: Object.fromEntries(Object.entries(edges).map(([k, e]) => [k, { id: e.face.id, a: e.a, b: e.b, L: e.L, mid: e.mid, from: G.at(...put(e.face, e.a), zG), to: G.at(...put(e.face, e.b), zG) }])),
    corner: corner && G.at(corner[0], corner[1], zG), box: [x0, x1, y0, y1],
  };
  if (corner && p.brClip > 0 && !O.left.length) info.clip = p.brClip;
  info.work = edgeWork(c, p, { faces, lines, edges, loop, corner, up: G.ey[2] });
  { const P = lines.map((l) => forceOf(c, l.id) * 1000); info.forces = P.some(Boolean) ? edgeForces(info.work, P) : null; }
  return { ...out, problems: [...new Set(problems)], ...(asides.length ? { asides } : {}), info };
}

/** Where the end of a brace goes so that the middle of its steel passes through W: the nearest place on the line from its other end, which stays. */
function toLine(l, W) {
  const far = l.D.m[l.end === 'start' ? 'end' : 'start'];
  let x = norm(sub(W, far));
  for (let i = 0; l.off && i < 12; i++) x = norm(sub(add(W, mul(cross(l.n, x), l.off)), far));   // x points at the joint, against the brace's own way: its steel is off · (n × −x) from its line
  return add(far, mul(x, dot(sub(l.D.m[l.end], far), x)));
}

/** The gusset held to the column by angles, a tab or an end plate, instead of a weld: its parts, bolts and holes in `out` → its welds. */
function sideJoint(c, p, { G, colF, e, zG, tp, out, problems, key, main, angle: a, Lj, rows, to }) {
  const F = colF.F, x0 = colF.p[0], y0 = e.mid, ys = Array.from({ length: rows }, (_, i) => y0 + ((rows - 1) / 2 - i) * p.brPitch), more = { material: p.plateGrade || 'A36' }, cp = colF.part.profile, welds = [], S1 = [1, -1], { ex, ey, n, at } = G, d0 = p.hole;
  const colFace = F.onWeb ? 'web' : dot(F.n, colF.part.frame.v) > 0 ? 'top' : 'bottom', tCol = F.wall, room = F.onWeb ? [colF.room[0], colF.room[1]] : [zMid(colF) - cp.bf / 2, zMid(colF) + cp.bf / 2];
  if (Lj > e.L + 0.01) problems.push(t('brac.warn.joint-long', { l: num(Lj), room: num(e.L) }));
  const inCol = (z, y, tx) => { out.holes.push({ target: c.column, world: at(x0 - tCol / 2, y, z), face: colFace, d: d0 }); out.bolts.push(boltOf(c.id, p, tx + tCol, at(x0 + tx, y, z), mul(ex, -1))); };
  const edge = (z) => {   // on the column's flange: clear of its web and of its tips; between the flanges at its web
    const tip = Math.min(z - room[0], room[1] - z), off = Math.abs(z - zMid(colF));
    if (tip < enMin(1.2, d0) || tip < 0.6 * d0) problems.push(t('conn.warn.ca-flange-edge', { e: num(tip), min: num(1.2 * d0) }));
    if (!F.onWeb && off - d0 / 2 < cp.tw / 2 + (cp.r || 0)) problems.push(t('conn.warn.holes-web'));
  };
  if (rows > 1 && p.brPitch < enMin(2.2, d0)) problems.push(t('conn.warn.pitch', { pitch: num(p.brPitch), min: num(2.2 * d0) }));
  if (p.brEdge < enMin(1.2, d0)) problems.push(t('conn.warn.e1', { e: num(p.brEdge), min: num(1.2 * d0) }));
  const beyond = (z0, z1) => (F.onWeb ? pastFlat(colF, z0, z1) : Math.max(0, room[0] - z0, z1 - room[1])), flatOf = colF.z[1] - colF.z[0];
  if (to === 1) {   // two angles, the long leg on the gusset
    const onG = a.h ?? a.b, gG = legLines(onG, 1)[0], gC = legLines(a.b, 1)[0], welded = p.brAngW === 1;
    S1.forEach((sz, i) => {
      const k = c.id + '.angle' + (i + 1), z0 = zG + sz * tp / 2;
      out.plates.push(angleRow(k, t('conn.role.brac-angle'), a, at(x0, y0, z0), mul(n, sz), ex, Lj, { ...more, attachTo: main, ...(welded ? {} : { loose: true }) }));
      for (const y of ys) {
        const z = z0 + sz * gC;
        out.holes.push({ target: k, world: at(x0 + a.t / 2, y, z), face: 'bottom', d: d0 }); inCol(z, y, a.t);
        if (!welded) out.holes.push({ target: k, world: at(x0 + gG, y, z0 + sz * a.t / 2), face: 'web', d: d0 });
      }
      edge(z0 + sz * gC);
      if (welded && i === 0) problems.push(...edgeWeld(p.brWc, a.t));
      if (welded) welds.push({ conn: c.id, kind: 'fillet', size: p.brWc, between: [key, k], length: Lj + 2 * (onG - p.brOff), ...whereAt('conn.weld.brac-angle') });
    });
    const over = F.onWeb ? beyond(zG - tp / 2 - a.b, zG + tp / 2 + a.b) : 0;   // over a flange's tip the leg is only longer than it needs to be; between the flanges it does not go in
    if (over) problems.push(t('brac.warn.angle-wide', { e: num(over), w: num(tp + 2 * a.b), room: num(room[1] - room[0]), flat: num(flatOf) }));
    const toe = Math.min(a.b - gC, welded ? Infinity : onG - gG);
    if (toe < enMin(1.2, d0)) problems.push(t('conn.warn.gu-toe', { e: num(toe), min: num(1.2 * d0) }));
    if (!welded) for (const y of ys) { out.holes.push({ target: key, world: at(x0 + gG, y, zG), face: 'plate', d: d0 }); out.bolts.push(boltOf(c.id, p, tp + 2 * a.t, at(x0 + gG, y, zG + tp / 2 + a.t), mul(n, -1), { shop: true })); }
    if (!welded && gG - p.brOff < enMin(1.2, d0)) problems.push(t('conn.warn.ca-web-edge', { e: num(gG - p.brOff), min: num(1.2 * d0) }));
    if (gC - 0.85 * p.boltD < a.t || (!welded && gG - 0.85 * p.boltD < a.t)) problems.push(t('conn.warn.ca-heel', { g: num(Math.min(gC, gG)), min: num(a.t + 0.85 * p.boltD) }));
  } else if (to === 2) {   // a plate on the column, beside the gusset
    const sz = p.brTabSide === 1 ? -1 : 1, cols = Math.min(2, Math.max(1, Math.round(p.brTabCols))), g = p.brGage, first = p.brOff + p.brEdge, W = first + (cols - 1) * g + p.brEdge, z = zG + sz * (tp + p.brT) / 2, k = c.id + '.tab';
    out.plates.push(flatRow(k, t('conn.role.brac-tab'), at(x0 + W / 2, y0, z), ey, n, Lj, W, p.brT, { ...more, attachTo: c.column }));
    for (const y of ys) for (let i = 0; i < cols; i++) {
      const x = x0 + first + i * g;
      out.holes.push({ target: k, world: at(x, y, z), face: 'plate', d: d0 }, { target: key, world: at(x, y, zG), face: 'plate', d: d0 }); out.bolts.push(boltOf(c.id, p, tp + p.brT, at(x, y, z + sz * p.brT / 2), mul(n, -sz)));
    }
    const over = beyond(z - p.brT / 2, z + p.brT / 2);
    if (over) problems.push(t('brac.warn.off-column', { e: num(over) }));
    welds.push({ conn: c.id, kind: 'fillet', size: p.brWc, between: [c.column, k], length: 2 * Lj, ...whereAt('conn.weld.tab'), both: true });
  } else {   // an end plate on the gusset's edge
    const g = p.brGage, W = g + 2 * p.brEdge, k = c.id + '.endplate';
    out.plates.push(flatRow(k, t('conn.role.brac-endplate'), at(x0 + p.brT / 2, y0, zG), ey, ex, Lj, W, p.brT, { ...more, attachTo: main }));
    for (const sz of S1) { for (const y of ys) { const z = zG + sz * g / 2; out.holes.push({ target: k, world: at(x0 + p.brT / 2, y, z), face: 'plate', d: d0 }); inCol(z, y, p.brT); } edge(zG + sz * g / 2); }
    if (g / 2 - tp / 2 - (p.brWc || 0) < 0.85 * p.boltD) problems.push(t('brac.warn.gage-weld', { g: num(g) }));
    const over = beyond(zG - W / 2, zG + W / 2);
    if (over > 0.01) problems.push(t('brac.warn.end-wide', { w: num(W), e: num(over), room: num(F.onWeb ? flatOf : room[1] - room[0]) }));
    welds.push({ conn: c.id, kind: 'fillet', size: p.brWc, between: [key, k], length: 2 * Math.min(Lj, e.L), ...whereAt('conn.weld.brac-endplate'), both: true });
  }
  return welds;
}
const zMid = (f) => (f.z[0] + f.z[1]) / 2;

// ---- the forces on the gusset's edges ----
/** A brace's force in kN, tension positive: its own, or the first load case's N when there is one brace only. */
const forceOf = (c, id) => ownOf(c, id).P ?? (c.braces.length === 1 ? c.design?.cases?.[0]?.N : c.design?.cases?.[0]?.braces?.[id]) ?? 0;
const WHY = { lengths: 'lengths', stiff: 'lengths', dVb: 'dvb' };
/**
 * What the forces on the gusset's edges are worked out from, with no force in it (plain data: info.work), so that every load case of the check (aisc/kinds-more.js) has its own:
 * { why } (a text key) when they are not worked out, else what edgeForces reads.
 */
function edgeWork(c, p, { faces, lines, edges, loop, corner, up }) {
  const no = (why) => ({ why: 'brac.why.' + why });
  if (faces.length > 1) {
    const [col, beam] = faces;
    if (c.layout === 'base') {   // a gusset that is not held to the column stands on the base plate alone
      if (!edges.column) return oneEdge(c, beam, { lines, edges, loop });
      const y = beam.p[1], ec = col.p[0]; return { base: { ec, beta: edges.column.mid - alongOf(col, [0, y]), braces: lines.map((l) => ({ H: l.d2[0], V: l.d2[1], e: l.axis[1] - l.axis[0] * l.d2[1] / l.d2[0] - y })) } };
    }
    if (Math.abs(beam.t[1]) > 1e-3) return no('slope'); if (lines.length > 1 && p.brDVb > 0) return no('many-dvb');
    // each brace by itself on the same edges; what they give is added: each part is in balance, so the sum is too
    const eb = beam.half, none = !edges.column, first = p.brOff + p.brEdge, out = p.brTo === 2 && col.F.onWeb && col.p[0] + first > col.tips, reach = out ? first + (Math.min(2, Math.max(1, Math.round(p.brTabCols))) - 1) * p.brGage / 2 : 0, corners = [];   // out: the tab holds the gusset outside the column's flanges (Design Guide 29, Appendix A: ec is to the bolts, which take no moment)
    for (const [i, l] of lines.entries()) {
      const angle = Math.atan2(l.d2[0], Math.abs(l.d2[1])) * R2D, atCorner = Math.abs(cr2(l.d2, sub2(corner, l.axis))) <= TOL, one = Math.abs(l.ecc) > TOL; if (one && (!atCorner || out)) return no('ecc');
      const alphaBar = edges.beam.mid - alongOf(beam, corner) - reach, betaBar = none ? undefined : Math.abs(edges.column.mid - alongOf(col, corner)); if (out && !(alphaBar > 0)) return no('lengths');   // through the corner: its distances from the crossing of the center lines are what counts, at a web too
      corners.push({ theta: angle, eb, ec: out ? col.p[0] + reach : one || !col.F.onWeb ? col.p[0] : 0, alphaBar, betaBar, method: one ? 'case1' : none ? 'case3' : p.brDVb > 0 ? 'case2' : 'general', stiff: out ? 'beam' : ['both', 'beam', 'column'][p.brStiff] || 'both', dVb: p.brDVb * 1000, R: i ? 0 : p.brR * 1000, A: i ? 0 : p.brA * 1000, up: up < 0 ? -1 : 1 });
    }
    return { none, corner: corners[0], ...(corners.length > 1 ? { more: corners.slice(1) } : {}), ...(out ? { out: true } : {}) };
  }
  return oneEdge(c, faces[0], { lines, edges, loop });
}
/** One edge takes it all: by statics about the middle of its weld. */
function oneEdge(c, f, { lines, edges, loop }) {
  const e = edges[f.name], c0 = [f.p[0] + f.t[0] * e.mid, f.p[1] + f.t[1] * e.mid], out = { edge: f.name, count: lines.length, braces: lines.map((l) => ({ V: dot2(l.d2, f.t), N: dot2(l.d2, f.n), M: cr2(sub2(l.axis, c0), l.d2) })) };
  if (c.layout === 'mid' && lines.length === 2) {   // a chevron: the section through the middle of the gusset too
    const X = crossing({ p: lines[0].axis, d: lines[0].d2 }, { p: lines[1].axis, d: lines[1].d2 }), [L, R] = lines[0].d2[0] < lines[1].d2[0] ? [0, 1] : [1, 0], th = (l) => Math.atan2(Math.abs(l.d2[0]), l.d2[1]) * R2D;
    if (X && lines[L].d2[0] < -1e-3 && lines[R].d2[0] > 1e-3 && f.p[1] - X[1] >= 0) out.chevron = { L, R, theta1: th(lines[L]), theta2: th(lines[R]), e: f.p[1] - X[1], L1: X[0] - (c0[0] - e.L / 2), L2: c0[0] + e.L / 2 - X[0], h: depthAt(loop, c0[0]) };
  }
  return out;
}
/**
 * { rows: [{ edge: 'beam'|'column'|'base'|'middle'|'joint', V, N, M }], method, notes } in kN and kN·m for the braces' forces P (N, tension positive, in the order of the braces), or { why }.
 * V along the edge, N square to it (tension positive), M; middle: with the gusset's depth there, h.
 */
export function edgeForces(w, P) {
  const kN = (e) => ({ V: e.shear / 1000, N: e.normal / 1000, M: e.moment / 1e6 });
  if (w.why) return { why: w.why };
  if (w.corner) {
    const all = [w.corner, ...(w.more || [])].map((g, i) => cornerForces({ P: P[i] || 0, ...g })), bad = all.find((q) => !q.ok); if (bad) return { why: 'brac.why.' + (WHY[bad.reason] || 'lengths') };
    const add2 = (of) => all.reduce((s, q) => s + of(q), 0), row = (of) => kN({ shear: add2((q) => of(q).shear), normal: add2((q) => of(q).normal ?? of(q).axial), moment: add2((q) => of(q).moment) }), inBeam = add2((q) => q.beam.moment), inColumn = add2((q) => q.column.moment);
    return { method: w.out ? 'outside' : all.length > 1 ? 'many' : w.corner.method, rows: [{ edge: 'beam', ...row((q) => q.gussetBeam) }, ...(w.none ? [] : [{ edge: 'column', ...row((q) => q.gussetColumn) }]), { edge: 'joint', ...row((q) => q.beamColumn) }], ...(inBeam ? { beam: inBeam / 1e6 } : {}), ...(inColumn ? { column: inColumn / 1e6 } : {}), alphaBar: w.corner.alphaBar, betaBar: w.corner.betaBar, notes: [...new Set(all.flatMap((q) => q.notes))] };
  }
  if (w.base) {
    const all = w.base.braces.map((g, i) => baseForces({ H: g.H * P[i], V: g.V * P[i], e: g.e, ec: w.base.ec, beta: w.base.beta })); if (all.some((q) => !q.ok)) return { why: 'brac.why.lengths' };
    const tot = (k) => all.reduce((s, q) => s + q[k], 0), e = w.base.braces.reduce((s, g, i) => s + all[i].Hc * w.base.beta - g.V * P[i] * w.base.ec, 0);   // e: H times its height over the base plate
    return { method: 'base', rows: [{ edge: 'base', V: tot('Hb') / 1000, N: 0, M: 0 }, { edge: 'column', V: tot('V') / 1000, N: tot('Hc') / 1000, M: 0 }], ...(Math.abs(e) > 1000 ? { column: Math.abs(e) / 1e6 } : {}), shaft: Math.abs(tot('Hc')) / 1000, notes: [] };
  }
  const sum = (k) => w.braces.reduce((s, b, i) => s + b[k] * P[i], 0), rows = [{ edge: w.edge, V: sum('V') / 1000, N: sum('N') / 1000, M: sum('M') / 1e6 }];
  if (w.chevron) { const { L, R, ...g } = w.chevron, q = chevron({ P1: P[L], P2: P[R], ...g }); if (q.ok) rows.push({ edge: 'middle', ...kN(q.middle), h: g.h }); }
  return { method: rows.length > 1 ? 'chevron' : 'edge', rows, notes: [] };
}
const alongOf = (f, q) => dot2(sub2(q, f.p), f.t);
/** How deep the outline is over the place x of its flat edge. */
const depthAt = (loop, x) => { const y = []; loop.forEach((a, i) => { const b = loop[(i + 1) % loop.length]; if ((a[0] - x) * (b[0] - x) <= 0 && Math.abs(a[0] - b[0]) > 1e-9) y.push(a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0])); }); return y.length ? Math.max(...y) - Math.min(...y) : 0; };

// ---- where braces meet ----
const near = (P, a, b) => { const ab = sub(b, a), L2 = dot(ab, ab), k = L2 > 0 ? Math.max(0, Math.min(1, dot(sub(P, a), ab) / L2)) : 0; return len(sub(P, add(a, mul(ab, k)))); };
/** A member as the generator sees it, without its connections, or null when its section is unknown. */
function draft(state, m) {
  const profile = m && getProfile(m.profile, state.profiles);
  return profile ? { m, profile, frame: frame(m.start, m.end, m.rotation), voff: voffFor(m.position, profile.depth) } : null;
}
/**
 * The brace ends that can share one gusset: [{ layout, column?, beam?, braces }]. A brace belongs to a member whose line its end is on, or as near to it as the member's
 * steel (a work point at the gusset's corner, a beam drawn at its top of steel). Ends that a gusset or another bracing has are not in it.
 *   ids: only the nodes where one of these members is a brace; the whole node comes, so that a chevron is never made with one brace
 */
export function findBraceNodes(state, ids = null, { taken = true } = {}) {
  const has = new Set(taken ? state.connections.flatMap((c) => kindAsk(c, 'takes', c) || []).filter((k) => k.startsWith('brace:')) : []), info = new Map(), out = new Map();
  const D = (m) => { if (!info.has(m.id)) info.set(m.id, draft(state, m)); return info.get(m.id); }, others = state.members.filter((m) => m.type === 'column' || m.type === 'beam');
  const box = new Map(others.map((m) => [m.id, m.curve?.kind ? (({ min, max }) => min.map((v, i) => [v, max[i]]))(lineOfMember(m).bounds()) : [0, 1, 2].map((i) => [Math.min(m.start[i], m.end[i]), Math.max(m.start[i], m.end[i])])]));
  const reach = (P, m) => { const b = box.get(m.id); if (b.some(([lo, hi], i) => P[i] < lo - 1500 || P[i] > hi + 1500)) return Infinity; const d = D(m); return d ? (m.curve?.kind ? lineOfMember(m).nearest(P).d : near(P, m.start, m.end)) - Math.max(d.profile.depth, d.profile.width) / 2 - Math.abs(d.voff) : Infinity; };
  for (const b of state.members) {
    if (b.type !== 'brace' || !D(b) || !HOLDS.includes(D(b).profile.kind)) continue;
    for (const end of ['start', 'end']) {
      if (has.has('brace:' + b.id + ':' + end)) continue;
      const P = b[end], b1 = seenAt(b, end), d = norm(sub(b1[end === 'start' ? 'end' : 'start'], P)), at = others.map((m) => ({ m, r: reach(P, m) })).filter((x) => x.r <= TOL).map((x) => ({ ...x, m: seenBy(x.m, P) })).sort((x, y) => near(P, x.m.start, x.m.end) - near(P, y.m.start, y.m.end)).map((x) => x.m);
      const cols = at.filter((m) => m.type === 'column' && len(cross(norm(sub(m.end, m.start)), d)) > 0.05), col = cols[0];
      let row = null;
      if (col) {
        const a = norm(sub(col.end, col.start)), n = norm(cross(a, d)), dep = D(col).profile.depth, lat = sub(d, mul(a, dot(d, a)));
        const beam = at.find((m) => { if (m.type !== 'beam') return false; const x = norm(sub(m.end, m.start)); if (Math.abs(dot(x, n)) > 2e-3 || Math.abs(dot(x, a)) > 0.9) return false; const e = near(m.start, col.start, col.end) < near(m.end, col.start, col.end) ? 'start' : 'end'; return near(m[e], col.start, col.end) <= dep + TOL && dot(sub(m[e === 'start' ? 'end' : 'start'], m[e]), lat) > 0; });
        const low = col.start[2] <= col.end[2] ? 'start' : 'end', foot = Math.abs(P[2] - col[low][2]) <= Math.max(dep, 300) && d[2] > 0 && state.connections.some((c) => c.type === 'baseplate' && c.column === col.id), unit = norm(lat), key = unit.map((v) => Math.round(v * 200)).join();
        if (beam) row = { k: 'corner|' + col.id + '|' + beam.id + '|' + (dot(d, a) > 0), layout: 'corner', column: col.id, beam: beam.id };
        else if (foot) row = { k: 'base|' + col.id + '|' + key, layout: 'base', column: col.id };
        else row = { k: 'column|' + col.id + '|' + key, layout: 'column', column: col.id, along: dot(sub(P, col.start), a), room: dep };
      } else {
        const beam = at.find((m) => m.type === 'beam' && len(cross(norm(sub(m.end, m.start)), d)) > 0.05);
        if (beam) { const a = norm(sub(beam.end, beam.start)), lat = norm(sub(d, mul(a, dot(d, a)))); row = { k: 'mid|' + beam.id + '|' + lat.map((v) => Math.round(v * 200)).join(), layout: 'mid', beam: beam.id, along: dot(sub(P, beam.start), a), room: D(beam).profile.depth }; }
      }
      if (!row) continue;
      const list = out.get(row.k) || out.set(row.k, []).get(row.k), g = list.find((x) => row.along === undefined || Math.abs(x.along - row.along) <= x.room);
      if (g && g.braces.length < MOST && !g.braces.some((x) => x.id === b.id)) g.braces.push({ id: b.id, end });
      else if (!g || !g.braces.some((x) => x.id === b.id)) list.push({ ...row, braces: [{ id: b.id, end }] });
    }
  }
  return [...out.values()].flat().filter((g) => !ids || g.braces.some((b) => ids.includes(b.id))).map(({ layout, column, beam, braces }) => ({ type: 'bracing', layout, ...(column ? { column } : {}), ...(beam ? { beam } : {}), braces }));
}
const sizesOf = (state, c) => { const by = new Map(state.members.map((m) => [m.id, m.profile.toUpperCase()])); return [c.layout, by.get(c.column), by.get(c.beam), ...c.braces.map((b) => by.get(b.id)).sort()].join('|'); };

/** What a new one starts with: the work point the braces are drawn to, a gusset as thick as a double angle is apart, a lap no shorter than the tube is deep. */
function starts(state, c) {
  const by = new Map(state.members.map((m) => [m.id, m])), parts = new Map(membersList(c).map((id) => [id, draft(state, by.get(id))]).filter(([, d]) => d)), out = {}, ps = c.braces.map((b) => parts.get(b.id)?.profile).filter(Boolean);
  const two = ps.find((p) => p.kind === '2L' && p.gap > 0.9), deep = Math.max(0, ...ps.filter((p) => ['RHS', 'CHS'].includes(p.kind)).map((p) => Math.max(p.width, p.depth)));
  if (two) out.tp = Math.round(two.gap * 1000) / 1000;
  if (deep > BRACING_DEFAULTS.brLap) out.brLap = Math.ceil(deep / 5 - 1e-9) * 5;
  const p = { ...BRACING_DEFAULTS, ...(c.params || {}), ...out }, G = setOut({ ...c, params: p }, parts);
  if (G.error) return out;
  const fs = facesOf({ ...c, params: p }, G, { parts, conns: state.connections });
  if (fs.error) return out;
  const off = (mode) => { const w = workPoint({ ...c, params: { ...p, brWp: mode } }, G, fs.faces); return w ? Math.max(...G.braces.map((b) => Math.abs(cr2(b.d, sub2(w, b.pa))))) : Infinity; };
  if (off(0) > TOL) { const m = [1, 3].find((k) => off(k) <= TOL); if (m) out.brWp = m; }
  return out;
}

// ---- the kind ----
const OWN = { P: [-1e5, 1e5] }, TEXT = new Set(['brClaw']);
/** One brace's own settings, read as strictly as a file: known names, numbers in range, choices that exist. */
export function cleanOwn(raw) {
  const out = {};
  if (!raw || typeof raw !== 'object') return out;
  for (const k of [...BRACE_KEYS, 'P']) {
    if (!Object.hasOwn(raw, k)) continue;
    const v = raw[k];
    if (TEXT.has(k)) { if (typeof v === 'string' && v.trim()) out[k] = v.replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 30); continue; }
    const n = typeof v === 'number' ? v : NaN, [lo, hi] = OWN[k] || [SIGNED_KEYS.has(k) ? -10000 : 0, 10000];
    if (!Number.isFinite(n) || n < lo || n > hi || (PARAM_CHOICES[k] && !PARAM_CHOICES[k].includes(n))) continue;
    out[k] = n;
  }
  return out;
}
/** A connection's `extra` with one brace's own settings changed; null takes one away. */
export function withOwn(c, id, patch) {
  const braces = { ...c.extra?.braces }, own = { ...braces[id], ...patch };
  for (const k of Object.keys(own)) if (own[k] === null || own[k] === undefined) delete own[k];
  if (Object.keys(own).length) braces[id] = own; else delete braces[id];
  return Object.keys(braces).length ? { ...c.extra, braces } : null;
}
/** Why own settings by brace cannot be taken as they are (plain English, for the assistant's tools), or ''. */
export function badOwn(c, all) {
  for (const [id, set] of Object.entries(all)) {
    if (!c.braces.some((b) => b.id === id)) return `Member ${id} is not a brace of connection ${c.id}: ${c.braces.map((b) => b.id).join(', ')}.`;
    if (!set || typeof set !== 'object') return `The settings of ${id} must be an object.`;
    const given = Object.fromEntries(Object.entries(set).filter(([, v]) => v !== null)), kept = cleanOwn(given), lost = Object.keys(given).filter((k) => !Object.hasOwn(kept, k));
    if (lost.length) return `Not a setting of a brace, or not a value it can have: ${lost.join(', ')}. Settings: P, ${BRACE_KEYS.join(', ')}.`;
  }
  return '';
}
export { num };
const membersList = (c) => { const main = mainId(c); return [main, ...[c.column, c.beam].filter((id) => id && id !== main), ...(c.braces || []).map((b) => b.id)]; };
const kindOf = (c, x, b) => x.profile(b.id)?.kind, CLAW = ['brClaw', 'brSplit', 'brWebT', 'brWebG'], BOLTS = ['bolts', 'bracePitch', 'braceEdge'];
/** Does the setting k say something about a brace of this section, with these settings? */
export function saysFor(kind, p, k) {
  const tube = kind === 'RHS' || kind === 'CHS', welded = tube || (kind !== 'I' && p.brJoin === 1);
  if (k === 'brJoin') return !tube && kind !== 'I';
  if (BOLTS.includes(k)) return !welded;
  if (k === 'brCols') return !welded && ['L', '2L', 'C', 'PL'].includes(kind);
  if (k === 'braceGauge') return !welded && !(['C', 'PL'].includes(kind) && p.brCols !== 2);
  if (k === 'brColG') return kind === 'I' || (!welded && ['L', '2L'].includes(kind) && p.brCols === 2);
  if (['brLap', 'brWeld', 'brMargin'].includes(k)) return welded;
  if (k === 'brSide') return kind === 'PL';
  if (k === 'brStitch') return kind === '2L';
  if (k === 'slotGap' || k === 'slotEnd') return tube;
  if (CLAW.includes(k)) return kind === 'I' && (k !== 'brWebG' || p.brWebT > 0);
  return true;
}
const SIDE = { brAng: [1], brAngW: [1], brT: [2, 3], brRows: [1, 2, 3], brPitch: [1, 2, 3], brGage: [2, 3], brEdge: [1, 2, 3], brOff: [1, 2, 4], brTabCols: [2], brTabSide: [2] };
defineKind('bracing', {
  defaults: BRACING_DEFAULTS, ids: ['column', 'beam'], build: buildBracing, scans: true,   // it reads the beam's own joint and the base plate
  members: membersList,
  place: (raw) => ({ layout: LAYOUTS.includes(raw.layout) ? raw.layout : 'corner', ...Object.fromEntries(NEED[LAYOUTS.includes(raw.layout) ? raw.layout : 'corner'].map((k) => [k, raw[k]])), braces: (Array.isArray(raw.braces) ? raw.braces : []).slice(0, MOST).map((b) => ({ id: b?.id, end: b?.end === 'start' ? 'start' : 'end' })) }),
  ends: (c) => c.braces.map((b) => [b.id, b.end]), setEnd: (c, id, end) => { for (const b of c.braces) if (b.id === id) b.end = end; },
  mapMembers: (c, fn) => { for (const k of NEED[c.layout]) c[k] = fn(c[k]); for (const b of c.braces) b.id = fn(b.id); if (c.design?.cases?.some((q) => q.braces)) c.design = { ...c.design, cases: c.design.cases.map((q) => (q.braces ? { ...q, braces: Object.fromEntries(Object.entries(q.braces).map(([k, v]) => [fn(k), v]).filter(([k]) => k)) } : q)) }; },
  cases: (c) => (c.braces.some((b) => ownOf(c, b.id).P) ? [{ name: '', braces: Object.fromEntries(c.braces.filter((b) => ownOf(c, b.id).P !== undefined).map((b) => [b.id, ownOf(c, b.id).P])) }] : []),   // no load case typed: the forces its braces have
  fits: (c, member) => c.braces.length > 0 && c.braces.every((b) => member(b.id)?.type === 'brace') && NEED[c.layout].every((k) => member(c[k])) && new Set(membersList(c)).size === membersList(c).length,
  wrong: (c) => !c.braces.length || new Set(membersList(c)).size < membersList(c).length,
  takes: (c) => c.braces.map((b) => 'brace:' + b.id + ':' + b.end), carried: (state, c) => c.braces.flatMap((b) => NEED[c.layout].map((k) => [b.id, c[k]])),
  free: (state, ids) => findBraceNodes(state, ids), similar: (state, c) => { const k = sizesOf(state, c); return findBraceNodes(state).filter((j) => sizesOf(state, j) === k); },
  clear: true,   // every brace stops short of the column, the beam and the others; the beam's end at the column is another connection's
  starts, turns: true, weldLines: () => 6, drawnAs: 'bracing',
  // the side of a tab, and of a flat brace, is counted from the gusset's normal, which a mirror turns round
  mirrored: (c, { moved }) => (moved.has(c.braces[0].id) ? { brTabSide: c.params.brTabSide ? 0 : 1, brSide: c.params.brSide ? 0 : 1, ...(Object.values(c.extra?.braces || {}).some((o) => o.brSide !== undefined) ? { extra: { braces: Object.fromEntries(Object.entries(c.extra.braces).map(([id, o]) => [id, o.brSide === undefined ? o : { ...o, brSide: o.brSide ? 0 : 1 }])) } } : {}) } : null),
  texts: { undo: 'brac.undo.add', none: 'brac.none', added: 'brac.added' },
  offer: { icon: 'bi-bounding-box', words: ['BRACING'], help: 'one gusset for the braces that meet at a beam and a column, at a beam (chevron), at a column or at a base plate' },
  rows: (c, x) => [...NEED[c.layout].map((k) => ['app.k.' + k, { member: c[k] }]), ...c.braces.map((b) => ['app.k.brace', { member: b.id }]), ...reportRows(c, x)],
  hides: (p, k, x) => {
    const c = x.c, kinds = c.braces.map((b) => [kindOf(c, x, b), { ...p, ...ownOf(c, b.id) }]);
    if (BRACE_KEYS.includes(k) || k === 'slotGap' || k === 'slotEnd') return !kinds.some(([kind, q]) => saysFor(kind, q, k));
    if (k === 'brWpX' || k === 'brWpY') return p.brWp !== 2;
    if (k === 'brLenC') return !['corner', 'base', 'column'].includes(c.layout) || p.brTo === 4;
    if (k === 'brLenB') return c.layout === 'column';
    if (k === 'brWb') return c.layout === 'column';
    if (k === 'brTo') return c.layout !== 'corner';
    if (k === 'brWc') return c.layout === 'mid' || (c.layout === 'corner' && (p.brTo === 4 || (p.brTo === 1 && p.brAngW !== 1)));
    if (k === 'brShop') return c.layout !== 'corner' || p.brTo !== 0;
    if (SIDE[k]) return c.layout !== 'corner' || !SIDE[k].includes(p.brTo);
    if (['brR', 'brA', 'brStiff', 'brDVb'].includes(k)) return c.layout !== 'corner';
    if (k === 'brClip') return c.layout !== 'corner' && c.layout !== 'base';
    if (['boltD', 'hole', 'grade', 'allowance', 'boltL'].includes(k)) return !(c.layout === 'corner' && [1, 2, 3].includes(p.brTo)) && !kinds.some(([kind, q]) => saysFor(kind, q, 'bolts'));
    return false;
  },
  extra: {
    clean(raw, c) {
      const ids = new Set(c.braces.map((b) => b.id)), braces = {};
      for (const b of c.braces) if (ids.has(b.id) && raw.braces && typeof raw.braces === 'object' && Object.hasOwn(raw.braces, b.id)) { const o = cleanOwn(raw.braces[b.id]); if (Object.keys(o).length) braces[b.id] = o; }
      return Object.keys(braces).length ? { braces } : null;
    },
    mapIds(x, { member }) { const braces = {}; for (const [id, o] of Object.entries(x.braces || {})) { const to = member(id); if (to) braces[to] = o; } return Object.keys(braces).length ? { braces } : null; },
    template: () => null,
    like(x, c, to) {   // brace for brace, by their order; each joint keeps its own forces
      const braces = {};
      (to.braces || []).forEach((b, i) => { const { P: _p, ...o } = x.braces?.[c.braces[i]?.id] || {}, P = to.extra?.braces?.[b.id]?.P, r = { ...o, ...(P !== undefined ? { P } : {}) }; if (Object.keys(r).length) braces[b.id] = r; });
      return Object.keys(braces).length ? { braces } : null;
    },
  },
});

const f1 = (v) => (Math.round(v * 10) / 10).toFixed(1);
/** What the panel says of the finished joint: the work point, each brace's distance from it, and the forces on the gusset's edges. */
function reportRows(c, { info }) {
  if (!info?.wp) return [];
  const out = [['brac.k.wp', { text: t('brac.wp.' + info.wp.mode) }], ['brac.k.setback', { text: num(info.setback) + ' mm' }]];
  const F = info.forces;
  if (!F) return out;
  if (F.why) return [...out, ['brac.k.forces', { text: t(F.why) }]];
  out.push(['brac.k.method', { text: t('brac.method.' + F.method) }]);
  for (const r of F.rows) out.push(['brac.edge.' + r.edge, { text: t('brac.edge.vnm', { v: f1(r.V), n: f1(r.N), m: f1(r.M) }) }]);
  for (const k of ['beam', 'column']) if (F[k]) out.push(['brac.k.m' + k, { text: f1(F[k]) + ' kN·m' }]);
  return out;
}

/**
 * An old gusset ('gusset') as one of this kind: { row, remove: [the gussets it takes the place of], welds } or { error }. The gussets of the other braces of the
 * same node come with it, a brace whose settings differ keeping its own. Nothing is changed here.
 */
export function convertGusset(state, c) {
  if (c?.type !== 'gusset') return { error: t('brac.conv.other') };
  const olds = new Map(state.connections.filter((x) => x.type === 'gusset').map((x) => [x.brace + ':' + x.end, x])), node = findBraceNodes(state, [c.brace], { taken: false }).find((n) => n.braces.some((b) => b.id === c.brace && b.end === c.end));
  if (!node) return { error: t('brac.conv.none') };
  const braces = node.braces.filter((b) => olds.has(b.id + ':' + b.end)), mine = braces.map((b) => allParams(olds.get(b.id + ':' + b.end)));
  if (mine.some((p) => p.tube === 1)) return { error: t('brac.conv.tube') };
  const was = allParams(c), set = (p) => ({ bolts: p.bolts, bracePitch: p.bracePitch, braceEdge: p.braceEdge, braceGauge: p.braceGauge, braceGap: p.braceGap, brLap: p.lap, brWeld: p.weld });
  if (mine.some((p) => ['tp', 'plateGrade', 'boltD', 'hole', 'grade'].some((k) => p[k] !== was[k]))) return { error: t('brac.conv.differ') };
  const base = set(was), own = {};
  const row = { ...node, braces, params: { ...Object.fromEntries(['tp', 'plateGrade', 'boltD', 'hole', 'grade', 'allowance', 'boltL'].map((k) => [k, was[k]])), slotGap: was.slotGap, slotEnd: was.slotEnd, brWb: was.weld, brWc: was.weld, ...base } };
  braces.forEach((b, i) => { const q = set(mine[i]), o = Object.fromEntries(Object.entries(q).filter(([k, v]) => v !== base[k])), P = olds.get(b.id + ':' + b.end).design?.cases?.[0]?.N; if (typeof P === 'number' && P) o.P = P; if (Object.keys(o).length) own[b.id] = o; });
  if (Object.keys(own).length) row.extra = { braces: own };
  // a flat bar's side is counted from the new gusset's own normal: the plate stays on the side it was on
  const by = new Map(state.members.map((m) => [m.id, draft(state, m)]).filter(([, d]) => d)), G = braces.some((b) => by.get(b.id)?.profile.kind === 'PL') ? setOut({ ...row, params: { ...BRACING_DEFAULTS, ...row.params } }, by) : null;
  if (G && !G.error) {
    const sides = braces.map((b) => {
      const old = olds.get(b.id + ':' + b.end), D = by.get(b.id), q = D.profile.kind === 'PL' && kindAsk(old, 'build', old, { parts: by, conns: state.connections })?.plates?.find((x) => x.key === old.id + '.gusset');
      return q ? (dot(sub(q.start, add(D.frame.o, mul(D.frame.v, D.voff))), G.n) > 0 ? 1 : 0) : null;
    }), first = sides.find((v) => v !== null) ?? 0;
    row.params.brSide = first;
    sides.forEach((v, i) => { if (v !== null && v !== first) row.extra = { braces: { ...row.extra?.braces, [braces[i].id]: { ...row.extra?.braces?.[braces[i].id], brSide: v } } }; });
  }
  const s = starts(state, row), remove = braces.map((b) => olds.get(b.id + ':' + b.end).id);
  if (s.brWp) row.params.brWp = s.brWp;
  if (was.boltStd === 1) row.params.boltStd = 1;   // its bolts keep the rule they had
  return { row, remove, welds: (state.welds || []).filter((w) => (w.on || []).some((k) => remove.some((id) => String(k).startsWith(id + '.')))).length };
}
/** The change convertGusset proposes, in a transaction → the new connection's id. */
export function convertOn(tx, { row, remove }) { tx.removeConnections(remove); return tx.addConnection(row); }
