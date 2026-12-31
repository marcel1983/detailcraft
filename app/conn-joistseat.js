/* SPDX-License-Identifier: Apache-2.0 */
/**
 * conn-joistseat.js — the seat of an open web joist on a beam (kind 'joistseat'). No DOM. mm.
 *
 * { joist, support }: `joist` is the joist's top chord, two angles back to back with their outstanding legs on top, a tee with its stem down, or a rectangular tube. It passes over the
 * beam or ends on it, higher than the beam's top: what is left between them is the seat's. Two angles, a leg of each welded in the shop to the side of the chord and the other on the beam:
 *   jsJoin    0 bolted to the beam's flange, a bolt in each angle, jsX from the middle of the beam     1 welded to it on site, a fillet jsWeldL long along each angle
 *   jsL       how long the seat is; its middle is over the beam's, or, where the joist ends on the beam, its end is the joist's, jsBack in from it
 * A joist that goes up or down across the beam is held by the same two angles, level on it: the chord crosses their upright legs at its slope (up to 1 in 2.5).
 * The seat's depth is measured from the beam to the top of the chord: 64 mm for K joists, 127 mm for LH and DLH up to chord 17, 191 mm for chords 18 to 25 (SJI 100, Table 5.4-3). The least
 * length on the steel, welds and bolts are those of Tables 5.4-1 and 5.7-1, told when the seat has less: by the name of a bought joist, else by the depth (seatSeries). No strength is worked out.
 */
import { add, sub, mul, dot, norm, frame, voffFor } from './geom.js';
import { getProfile } from './profiles.js';
import { isCurved } from './curve-build.js';
import { TWIN } from './double-angle.js';
import { defineParams, ceil5, num } from './connections.js';
import { defineKind } from './conn-kinds.js';
import { enMin } from './bolt-code.js';
import { t } from './i18n.js';
import { whereAt } from './sheet-lang.js';
import { readJoist } from './joist-shape.js';

export const JOISTSEAT_DEFAULTS = Object.freeze({
  jsJoin: 1, jsAngle: 'L2x2x3/16', jsL: 100, jsBack: 0, jsWeld: 3, jsWeldL: 65, jsChord: 3, boltD: 12.7, hole: 14.3, grade: 'A307', jsX: 45, jsG: 30, allowance: 25, plateGrade: 'A36', boltL: 0,
});
const CHORDS = ['2L', 'T', 'RHS'], UNDER = ['I', 'RHS', 'C'], TOL = 1, HIGH = 250;
const ANGLES = ['L2x2x3/16', 'L2-1/2x2-1/2x3/16', 'L3x3x1/4', 'L3-1/2x3-1/2x1/4', 'L4x4x1/4', 'L5x5x5/16', 'L6x6x3/8'];

/** Where the chord is over the beam: { s, k (along each), gap (between them), up, w (across the chord), ok (its legs on top) }, or null. */
function crossing(J, S) {
  const up = S.frame.v[2] >= 0 ? S.frame.v : mul(S.frame.v, -1), x = J.frame.x, den = dot(x, S.frame.u); if (up[2] < 0.7 || Math.abs(den) < 0.5 || Math.abs(dot(x, up)) > 0.37) return null; const xh = norm(sub(x, mul(up, dot(x, up)))), tilt = dot(x, up) / dot(x, xh);   // xh: level, along the joist
  const o = add(J.frame.o, mul(J.frame.v, J.voff)), so = S.frame.o, s = dot(sub(so, o), S.frame.u) / den; if (s < -S.profile.width / 2 || s > J.frame.len + S.profile.width / 2) return null;
  const Q = add(o, mul(x, s)), rel = sub(Q, so), k = dot(rel, S.frame.x); if (k < -TOL || k > S.frame.len + TOL) return null;
  const v = dot(J.frame.v, up) * Math.hypot(1, tilt), upright = Math.abs(v) > 0.9994, side = Math.abs(v) < 0.035, h = side ? J.profile.width : J.profile.depth; if (!upright && !side) return { s, k, up, turned: true };
  const gap = dot(rel, up) - Math.sign(dot(S.frame.v, up)) * S.voff - S.profile.depth / 2 - h * Math.hypot(1, tilt) / 2;
  return { s, k, Q, up, gap, h: h * Math.hypot(1, tilt), v: Math.sign(v), side, xh, tilt, w: norm(sub(S.frame.x, mul(xh, dot(S.frame.x, xh)))) };
}
/** The chord as the seat finds it: half its width where the seat stands, how high up its side goes from its underside, the steel's thickness there, and which part is on each side. */
function sideOf(J, c, id) {
  const p = J.profile;
  if (p.kind === 'RHS') { const b = c.side ? p.depth : p.width; return { half: b / 2, free: (c.side ? p.width : p.depth) - (p.ro || 0), low: p.ro || 0, on: () => id }; }
  if (c.side) return null;
  if (p.kind === 'T') return c.v < 0 ? null : { half: p.tw / 2, free: p.depth - p.tf - (p.r || 0), low: 0, on: () => id };
  if (c.v > 0) return null;   // its outstanding legs are at the bottom of the section
  const l = p.leg, u = J.frame.u, first = p.slbb ? -1 : 1;   // double-angle.js twoAngles: which one keeps the member's id
  return { half: p.gap / 2 + p.t, free: p.back - p.t - (l.r || 0), low: 0, on: (w) => (dot(w, u) * first > 0 ? id : id + TWIN) };
}
/** Where the angles of a seat lie along the joist, from the middle of the beam, and how high the chord's underside is over them: at the most and the least, and at the edge of the beam. */
function lies(J, S, q, L, back, half) {
  const K1 = Math.hypot(1, q.tilt), len = J.frame.len / K1, q0 = q.s / K1, cs = Math.abs(dot(q.xh, S.frame.u)), wide = S.profile.width / 2 / cs, far = wide + half * Math.sqrt(Math.max(0, 1 - cs * cs)) / cs, [near, way] = q0 <= len - q0 ? [q0, 1] : [len - q0, -1];   // the nearer end, and the way from it into the joist
  const mid = near - back < L / 2 ? way * (L / 2 + back - near) : 0, rises = [mid - L / 2, mid + L / 2].map((s) => q.gap + q.tilt * s), edge = Math.min(...[Math.max(-far, -q0), Math.min(far, len - q0)].map((s) => q.gap + q.tilt * s));
  return { len, q0, wide, way, mid, most: Math.max(...rises), least: Math.min(...rises), edge };
}
/**
 * What a seat has at the least (mm), by section number: K, LH and DLH02 to 17, LH and DLH18 to 25. SJI 100-2020 and 2025, Tables 5.4-1 and 5.7-1; the sizes of welds and bolts also OSHA 29 CFR 1926.757(b),
 * the last row also the Vulcraft catalog (SLH 19 to 25). LH02 to 06 have less in SJI (64 mm on the steel, 5 mm welds, 13 mm bolts), but not in OSHA, so they are asked what the next ones are.
 */
const LEAST = {
  k: { on: 63.5, weld: 3, weldL: 63.5, bolt: 12.7 }, lh: { on: 101.6, weld: 6, weldL: 63.5, bolt: 19 }, big: { on: 152.4, weld: 6, weldL: 101.6, bolt: 19 },
};
/**
 * Which of them a seat is: 'k', 'lh' or 'big'. A bought joist's name says it ('18K4', '32LH06', '24K280/160'). Without one the depth does: midway between the standard seats of 64, 127 and
 * 191 mm, or, on a slope, the deepest seat the smaller series has at that slope (SJI Code of Standard Practice, Tables 2.2-2 and 2.2-3; a K seat is made up to the next half inch).
 */
export function seatSeries(deep, tilt = 0, name = '') {
  const tan = Math.abs(tilt), k1 = Math.hypot(1, tan), sloped = (d, up, to = 0) => { const v = 0.5 + d * k1 + up * tan; return tan < 0.03 ? 0 : 25.4 * (to ? Math.ceil(v / to - 1e-6) * to + 0.02 : v); }, named = readJoist(name);
  if (named?.series === 'K') return 'k';
  const no = Number(/[A-Z](\d+)$/.exec(named?.name || '')?.[1] || 0); if (no >= 2 && no <= 25) return no >= 18 ? 'big' : 'lh';   // a name with loads in it tells the series alone
  if (!named && deep <= Math.max(95, sloped(2.5, 4, 0.5))) return 'k';
  return deep <= Math.max(159, sloped(5, 6)) ? 'lh' : 'big';
}
const legs = (a) => ({ up: a.h ?? a.b, out: a.b });

function build(c, ctx) {
  const J = ctx.parts.get(c.joist), S = ctx.parts.get(c.support), p = c.params, no = (k, v) => ({ problems: [t(k, v)] }); if (!J || !S) return no('conn.err.part-missing');
  if (!CHORDS.includes(J.profile.kind)) return no('joistseat.err.chord', { profile: J.profile.name });
  if (!UNDER.includes(S.profile.kind)) return no('joistseat.err.support');
  if (isCurved(J.m) || isCurved(S.m)) return no('joistseat.err.curved');
  const q = crossing(J, S); if (!q) return no('joistseat.err.off'); if (q.turned) return no('joistseat.err.turned');
  const F = sideOf(J, q, c.joist); if (!F) return no('joistseat.err.legs');
  const deep = q.gap + q.h; if (q.gap < 3) return no('joistseat.err.low', { d: num(q.gap) });
  let a = null; try { a = getProfile(p.jsAngle, ctx.profiles); } catch { a = null; } if (!a || a.kind !== 'L') return no('conn.err.ca-angle', { name: String(p.jsAngle) });
  const g = legs(a), dip = Math.abs(q.tilt), K1 = Math.hypot(1, dip), problems = [], say = (k, v) => problems.push(t(k, v));
  const x = q.xh, L = p.jsL, { len, q0, wide, way: toward, mid, most, least, edge } = lies(J, S, q, L, p.jsBack, F.half), on = Math.min(wide, mid + L / 2) - Math.max(-wide, mid - L / 2), at = (s, w, h) => add(add(q.Q, mul(x, s)), add(mul(q.w, w), mul(q.up, h - q.gap - q.h / 2)));
  if (dip > 1e-6 && edge < 1) return no('joistseat.err.low', { d: num(edge) });
  if (g.up - most - F.low * K1 < p.jsChord + 1) return no('joistseat.err.short', { h: num(g.up), need: num(ceil5(most + F.low + 10)) });
  if (g.up > least + F.free * K1 + 0.05) return no('joistseat.err.tall', { h: num(g.up), most: num(least + F.free * K1) });
  const bolted = p.jsJoin === 0; if (!(on > 10)) return no('joistseat.err.bearing');
  if (bolted && S.profile.kind === 'RHS') return no('joistseat.err.tube');
  const plates = [], holes = [], bolts = [], welds = [], tf = S.profile.tf, way = mid ? Math.sign(mid) : -toward, X = way * p.jsX;
  [1, -1].forEach((sg, i) => {
    const key = c.id + '.seat' + (i + 1), out = mul(q.w, sg), axis = [out[1] * q.up[2] - out[2] * q.up[1], out[2] * q.up[0] - out[0] * q.up[2], out[0] * q.up[1] - out[1] * q.up[0]], m = at(mid, sg * (F.half + g.out / 2), g.up / 2), st = sub(m, mul(axis, L / 2)), en = add(m, mul(axis, L / 2)), f = frame(st, en, 0), chord = F.on(out);
    plates.push({ key, type: 'angle', ifc: 'IfcMember', role: t('joistseat.role'), profileName: a.name, material: p.plateGrade || 'A36', start: st, end: en, rotation: Math.atan2(dot(out, f.v), dot(out, f.u)) * 180 / Math.PI, position: 'middle', attachTo: J.m.joist ? c.joist : chord, ...(J.m.joist ? { bought: true, within: c.joist, loose: true, kg: 0 } : {}) });   // of a bought joist they come with it
    const lapped = Math.min(mid + L / 2, len - q0) - Math.max(mid - L / 2, -q0);
    if (!J.m.joist) welds.push({ conn: c.id, kind: 'fillet', size: p.jsChord, between: [chord, key], length: Math.max(0, lapped), ...whereAt('joistseat.weld.chord') });
    if (bolted) {
      const w = sg * (F.half + p.jsG), grip = a.t + tf;
      holes.push({ target: key, world: at(X, w, a.t / 2), face: 'bottom', d: p.hole }, { target: c.support, world: at(X, w, -tf / 2), face: dot(S.frame.v, q.up) > 0 ? 'top' : 'bottom', d: p.hole });
      bolts.push({ conn: c.id, d: p.boltD, length: p.boltL || ceil5(grip + p.allowance), grip, grade: p.grade, head: at(X, w, a.t), axis: mul(q.up, -1), kind: 'BOLT' });
    } else welds.push({ conn: c.id, kind: 'fillet', size: p.jsWeld, between: [c.support, key], length: Math.min(p.jsWeldL, on), ...whereAt('joistseat.weld.support'), field: true, tip: at((Math.max(-wide, mid - L / 2) + Math.min(wide, mid + L / 2)) / 2, sg * (F.half + g.out), 0) });
  });
  const sji = LEAST[seatSeries(deep, q.tilt, J.m.joist?.name)], less = (v, min, k) => { if (v < min - 0.6) say(k, { v: num(v), min: num(min), depth: num(deep) }); };
  less(on, sji.on, 'joistseat.warn.bearing');
  if (bolted) {
    less(p.boltD, sji.bolt, 'joistseat.warn.bolt');
    const d0 = p.hole, low = (e, k) => { if (e < enMin(1.2, d0) || e < d0 / 2) say(k, { e: num(e), min: num(Math.max(d0 / 2, enMin(1.2, d0))) }); };
    low(g.out - p.jsG, 'joistseat.warn.toe'); low(L / 2 - Math.abs(X - mid), 'joistseat.warn.end'); if (S.profile.kind === 'I') low(wide - Math.abs(X), 'joistseat.warn.flange');
    if (p.jsG - 0.9 * p.boltD < a.t + (a.r || 0)) say('joistseat.warn.heel', { g: num(p.jsG), min: num(Math.ceil(a.t + (a.r || 0) + 0.9 * p.boltD)) });
    if (S.profile.kind === 'I' && Math.abs(X) - 0.85 * p.boltD < S.profile.tw / 2 + (S.profile.r || 0)) say('joistseat.warn.web', { x: num(p.jsX), min: num(ceil5(S.profile.tw / 2 + (S.profile.r || 0) + 0.85 * p.boltD)) });
  } else { less(p.jsWeld, sji.weld, 'joistseat.warn.weld'); less(Math.min(p.jsWeldL, on), sji.weldL, 'joistseat.warn.weld-l'); if (p.jsWeld > a.t + 1e-6) say('joistseat.warn.weld-t', { weld: num(p.jsWeld), t: num(a.t) }); }
  return { setbacks: [], plates, holes, bolts, welds, problems: [...new Set(problems)], info: { deep, gap: q.gap, bears: on, out: mul(x, toward) } };
}

/** Joists' top chords over beams, with room for a seat between them: [{ joist, support, gap }]. */
export function freeSeats(state, ids = null) {
  const on = [], under = [], out = [], want = ids && new Set(ids), taken = new Set(state.connections.filter((c) => c.type === 'joistseat').map((c) => c.joist + '|' + c.support));
  for (const m of state.members) {
    if ((m.type !== 'beam' && m.type !== 'brace') || isCurved(m)) continue; const profile = getProfile(m.profile, state.profiles); if (!profile) continue;
    const d = { id: m.id, m, profile, frame: frame(m.start, m.end, m.rotation), voff: voffFor(m.position, profile.depth), lo: [0, 1, 2].map((i) => Math.min(m.start[i], m.end[i]) - 350), hi: [0, 1, 2].map((i) => Math.max(m.start[i], m.end[i]) + 350) };
    if (CHORDS.includes(profile.kind)) on.push(d); if (UNDER.includes(profile.kind) && m.type === 'beam') under.push(d);
  }
  for (const J of on) for (const S of under) {
    if (J === S || taken.has(J.id + '|' + S.id) || (want && !want.has(J.id) && !want.has(S.id)) || [0, 1, 2].some((i) => J.lo[i] > S.hi[i] || J.hi[i] < S.lo[i])) continue;
    const q = crossing(J, S); if (q && !q.turned && q.gap >= 12 && q.gap + q.h <= HIGH && sideOf(J, q, J.id)) out.push({ joist: J.id, support: S.id, gap: q.gap });
  }
  return out;
}
/** The angles that reach from the beam to the side of the chord. */
export function seatAngle(J, S) {
  const q = crossing(J, S), F = q && !q.turned && sideOf(J, q, ''); if (!F) return null; const deep = q.gap + q.h, series = seatSeries(deep, q.tilt, J.m?.joist?.name), K = series === 'k', big = series === 'big', K1 = Math.hypot(1, q.tilt), base = K ? 100 : big ? 160 : 150, weld = K ? 3 : 6, lap = K ? 4 : 6, b = K ? 12.7 : 19.05, side = K ? 20 : 26;
  const web = S.profile.kind === 'I' ? S.profile.tw / 2 + (S.profile.r || 0) + 0.9 * b : 0, near = Math.min(q.s, J.frame.len - q.s), ends = near < base / 2, X = ceil5(Math.max(web, ends ? Math.min(base / 2 - near, Math.floor((S.profile.width / 2 - side) / 5) * 5) : 30)), L = Math.max(base, ends ? 0 : 2 * (X + side));
  const { most, least, edge } = lies(J, S, q, L, 0, F.half), low = most + F.low * K1, high = least + F.free * K1; if (q.tilt && edge < 1) return null;
  const find = (lo, t) => ANGLES.find((n) => { const a = getProfile(n); return a && a.t >= t && legs(a).up >= lo && legs(a).up <= high; }), name = find(low + Math.max(lap, Math.min(20, 0.6 * (high - low))), weld) || find(low + 8, weld) || find(low + lap, 0); if (!name) return null;
  const a = getProfile(name), g = legs(a);
  return { jsAngle: name, jsG: Math.ceil(Math.max(a.t + (a.r || 0) + 0.9 * b, Math.min(g.out * 0.55, g.out - side))), jsX: X, jsL: L, ...(K ? {} : { jsWeld: weld, ...(big ? { jsWeldL: 105 } : {}), jsChord: 5, boltD: b, hole: 20.6, grade: 'A325' }) };
}
const row = (j) => ({ type: 'joistseat', joist: j.joist, support: j.support });
defineKind('joistseat', {
  defaults: JOISTSEAT_DEFAULTS, ids: ['joist', 'support'], main: 'support', members: (c) => [c.support, c.joist], build, carried: (state, c) => [[c.joist, c.support]], turns: true,
  takes: (c) => ['seat:' + c.joist + '|' + c.support], taken: 'joistseat.err.taken', guests: (c, id) => [{ id: c.joist === id ? c.support : c.joist, end: null }],
  free: (state, ids) => freeSeats(state, ids).map(row),
  similar(state, c) { const pr = (id) => state.members.find((m) => m.id === id)?.profile.toUpperCase(), k = pr(c.joist) + '|' + pr(c.support); return freeSeats(state).filter((j) => pr(j.joist) + '|' + pr(j.support) === k).map(row); },
  starts(state, c) { const d = (id) => { const m = state.members.find((q) => q.id === id), profile = m && getProfile(m.profile, state.profiles); return profile && { id, m, profile, frame: frame(m.start, m.end, m.rotation), voff: voffFor(m.position, profile.depth) }; }, J = d(c.joist), S = d(c.support); return (J && S && seatAngle(J, S)) || {}; },
  hides: (p, k) => (p.jsJoin === 0 ? ['jsWeld', 'jsWeldL'].includes(k) : ['boltD', 'hole', 'grade', 'jsX', 'jsG', 'allowance', 'boltL'].includes(k)),
  rows: (c, x) => [['joistseat.k.joist', { member: c.joist }], ['app.k.support', { member: c.support }], ...(x.info ? [['joistseat.k.depth', { text: t('joistseat.k.depth-is', { d: num(x.info.deep) }) }]] : [])], weldLines: () => 2,
  texts: { undo: 'joistseat.undo', none: 'joistseat.none', added: 'joistseat.added' },
  offer: { icon: 'bi-box-arrow-in-down', words: ['JOISTSEAT', 'JS'], help: 'the bearing seat of an open web joist on a beam: two angles welded to the joist\'s top chord, welded or bolted to the beam.' },
});
defineParams({
  jsJoin: { label: 'joistseat.param.join', choices: [1, 0] }, jsAngle: { label: 'joistseat.param.angle', help: 'joistseat.help.angle' }, jsL: { label: 'joistseat.param.l', help: 'joistseat.help.l' }, jsBack: { label: 'joistseat.param.back', help: 'joistseat.help.back' },
  jsWeld: { label: 'joistseat.param.weld' }, jsWeldL: { label: 'joistseat.param.weld-l' }, jsChord: { label: 'joistseat.param.chord' }, jsX: { label: 'joistseat.param.x', help: 'joistseat.help.x' }, jsG: { label: 'joistseat.param.g' },
});
