/* SPDX-License-Identifier: Apache-2.0 */
/**
 * conn-beamplate.js — moment plates that join two beams over the girder between them (kind 'beamplate'). No DOM. mm.
 *
 * { a, aEnd, b, bEnd, girder }: two level I beams in line, one on each side of a level I girder, square to it, their tops at one height and not under
 * the girder's. It adds only the plates on their flanges: each beam's web keeps its own connection to the girder (a shear tab, clip angles), which must
 * be there, because the plates start where that one leaves the flanges (a cope, a setback).
 *   on top     one plate for both beams, over the girder
 *   underneath plBottom 1: a plate for each beam, welded to the girder's web in the shop; 2: one plate for both, under the girder; 0: none
 *              their bolts go in from below, or from above where the girder's bottom flange leaves no room for that
 *   plJoin     0 bolted to the flanges, 1 welded to them on site (fillets along the plate's sides and across its ends). A plate that goes over or under the
 *              girder is sent bolted to beam a, as a splice's plates are, or by itself when it is welded: the shop must not weld it on
 * The bolts and plates are named as those of flange plates at a column (fpT, fpW, …). No strength is worked out.
 */
import { add, sub, mul, dot, norm, frame, len } from './geom.js';
import { defineParams, supportFace, findGirderJoints, ceil5, num, plName } from './connections.js';
import { defineKind, isBeamEnd, kindAsk } from './conn-kinds.js';
import { enMin } from './bolt-code.js';
import { t } from './i18n.js';
import { whereAt } from './sheet-lang.js';

const DEFAULTS = Object.freeze({
  plJoin: 0, plBottom: 1,
  fpT: 16, fpW: 150, plW2: 0, fpD: 20, fpHole: 22, grade: 'A325', fpRows: 3, fpPitch: 75, fpGauge: 90, fpFirst: 50, fpEdge: 40,   // plW2: the lower plates' width, 0 = as the top one
  plLap: 200, plWeld: 8, fpWeld: 0, allowance: 30, fpL: 0, plateGrade: 'A36',
});
const TOL = 1;

/** Where beam P's flanges begin, from the girder's line along the beam: { top, bottom }, or null when nothing holds its web to the girder. */
function flangesFrom(P, end, girder, ctx) {
  const o = (ctx.conns || []).find((x) => isBeamEnd(x) && x.beam === P.m.id && x.end === end && x.column === girder); if (!o) return null;
  const made = kindAsk(o, 'build', o, ctx); if (!made?.plates) return null;
  const by = Math.max(0, ...(made.setbacks || []).filter((s) => s.member === P.m.id && s.end === end).map((s) => s.by));
  const cope = (side) => by + Math.max(0, ...[...P.m.cuts || [], ...(made.cuts || []).filter((q) => q.member === P.m.id)].filter((q) => q.kind === 'cope' && q.end === end && q.side === side).map((q) => q.length));
  return { top: cope('top'), bottom: cope('bottom') };
}

function build(c, ctx) {
  const A = ctx.parts.get(c.a), B = ctx.parts.get(c.b), G = ctx.parts.get(c.girder), p = c.params, no = (k, v) => ({ problems: [t(k, v)] });
  if (!A || !B || !G) return no('conn.err.part-missing');
  if ([A, B, G].some((q) => q.profile.kind !== 'I') || G.m.type !== 'beam') return no('beamplate.err.kind');
  const ends = [[A, c.aEnd, c.a], [B, c.bEnd, c.b]].map(([P, end, id]) => { const N = P.m[end], O = P.m[end === 'start' ? 'end' : 'start'], dir = norm(sub(O, N)); return { P, id, end, N, dir, S: supportFace({ beam: id, end, column: c.girder }, P, G, dir), bp: P.profile, z: N[2] + P.voff * P.frame.v[2] }; });
  for (const e of ends) {
    if (e.S.error) return no(e.S.error);
    if (Math.abs(e.dir[2]) > 1e-3 || e.P.frame.v[2] < 0.9998) return no('beamplate.err.level');
    if (dot(e.dir, e.S.n) < 0.9999) return no('beamplate.err.square');
  }
  const [a, b] = ends, gp = G.profile, gTop = a.z + a.S.girder.hi + a.S.girder.r + gp.tf, gLow = gTop - gp.d, tops = ends.map((e) => e.z + e.bp.d / 2), lows = ends.map((e) => e.z - e.bp.d / 2);
  if (dot(a.dir, b.dir) > -0.9999 || Math.hypot(a.N[0] - b.N[0], a.N[1] - b.N[1]) > TOL) return no('beamplate.err.line');
  if (Math.abs(tops[0] - tops[1]) > TOL) return no('beamplate.err.tops', { d: num(Math.abs(tops[0] - tops[1])) });
  const top = Math.max(...tops); if (top < gTop - 0.5) return no('beamplate.err.under-top', { d: num(gTop - top) });
  for (const e of ends) { e.from = flangesFrom(e.P, e.end, c.girder, ctx); if (!e.from) return no('beamplate.err.no-web', { beam: e.bp.name }); }

  const problems = [], plates = [], holes = [], bolts = [], welds = [], say = (k, v) => problems.push(t(k, v));
  const X = b.dir, U = norm([-X[1], X[0], 0]), at = (x, u, z) => [a.N[0] + X[0] * x + U[0] * u, a.N[1] + X[1] * x + U[1] * u, z];   // from a, over the girder, into b
  const bolted = p.plJoin !== 1, rows = Math.max(1, Math.round(p.fpRows)), T = p.fpT, W2 = p.plW2 > 0 ? p.plW2 : p.fpW;
  const plate = (key, role, x0, x1, z, w, on) => { const s = at(x0, 0, z), e = at(x1, 0, z), f = frame(s, e, 0); plates.push({ key: c.id + key, role: t(role), profileName: plName(T, w), material: p.plateGrade || 'A36', start: s, end: e, rotation: Math.atan2(-f.u[2], f.v[2]) * 180 / Math.PI, position: 'middle', attachTo: on }); return c.id + key; };
  const ends_ = (e, side) => (bolted ? e.from[side] + p.fpFirst + (rows - 1) * p.fpPitch + p.fpEdge : e.from[side] + p.plLap);   // how far a plate reaches over beam e
  const grips = (e) => T + e.bp.tf;
  /** Plate `key` (its middle at height z, w wide) fixed to beam e's flange: sd 1 the top one, −1 the bottom one. */
  function fix(key, e, sd, z, w, above = false) {   // above: the bolts of a lower plate put in from over the flange
    const sg = e === a ? -1 : 1, side = sd > 0 ? 'top' : 'bottom', s0 = e.from[side], face = z - sd * T / 2;
    if (bolted) {
      const grip = grips(e), length = p.fpL || ceil5(grip + p.allowance), own = (dot(e.P.frame.v, [0, 0, 1]) > 0) === (sd > 0) ? 'top' : 'bottom';
      for (let i = 0; i < rows; i++) for (const q of [1, -1]) {
        const x = sg * (s0 + p.fpFirst + i * p.fpPitch), u = q * p.fpGauge / 2;
        holes.push({ target: key, world: at(x, u, z), face: 'plate', d: p.fpHole }, { target: e.id, world: at(x, u, face - sd * e.bp.tf / 2), face: own, d: p.fpHole });
        bolts.push({ conn: c.id, d: p.fpD, length, grip, grade: p.grade, head: at(x, u, above ? face - sd * e.bp.tf : face + sd * T), axis: [0, 0, above ? sd : -sd], kind: 'BOLT' });
      }
    } else {   // on the flange inside its edges, or round the flange on the plate
      const inside = w < e.bp.bf, slack = Math.abs(w - e.bp.bf) / 2;
      welds.push({ conn: c.id, kind: 'fillet', size: p.plWeld, between: [e.id, key], length: 2 * p.plLap + (inside ? w : 0), run: { lap: p.plLap, end: inside ? w : 0 }, ...whereAt(sd > 0 ? 'beamplate.weld.top' : 'beamplate.weld.bottom'), field: true });
      if (slack < p.plWeld + 1.5) say('beamplate.warn.weld-room', { w: num(w), bf: num(e.bp.bf), need: num(2 * (p.plWeld + 1.5)) });
    }
  }
  const over = plate('.top', 'beamplate.role.top', -ends_(a, 'top'), ends_(b, 'top'), top + T / 2, p.fpW, bolted ? c.a : null);
  fix(over, a, 1, top + T / 2, p.fpW); fix(over, b, 1, top + T / 2, p.fpW);
  if (p.plBottom === 2) {
    if (Math.abs(lows[0] - lows[1]) > TOL) return no('beamplate.err.lows', { d: num(Math.abs(lows[0] - lows[1])) });
    if (Math.min(...lows) > gLow + 0.5) return no('beamplate.err.under', { d: num(Math.min(...lows) - gLow) });
    const z = Math.min(...lows) - T / 2, under = plate('.low', 'beamplate.role.under', -ends_(a, 'bottom'), ends_(b, 'bottom'), z, W2, bolted ? c.a : null);
    fix(under, a, -1, z, W2); fix(under, b, -1, z, W2);
  } else if (p.plBottom === 1) {
    for (const [i, e] of ends.entries()) {
      const low = lows[i], sg = i ? 1 : -1, room = low - T - (gLow + gp.tf), key = '.low' + (i + 1);
      if (room < Math.max(gp.r || 0, p.fpWeld) - 0.05) return no('beamplate.err.low-room', { d: num(Math.max(0, room)), need: num(Math.max(gp.r || 0, p.fpWeld)) });
      const xs = [sg * e.S.off, sg * ends_(e, 'bottom')].sort((q, r) => q - r), id = plate(key, 'beamplate.role.low', ...xs, low - T / 2, W2, c.girder);
      welds.push({ conn: c.id, kind: 'fillet', size: p.fpWeld, between: [c.girder, id], length: 2 * W2, ...whereAt('beamplate.weld.web'), both: true });
      let above = false;
      if (bolted) {   // over the girder's flange a bolt goes in from below only where its whole length clears it; else from above, where its end and nut clear it
        const grip = grips(e), length = p.fpL || ceil5(grip + p.allowance), over = Array.from({ length: rows }, (_, k) => e.from.bottom + p.fpFirst + k * p.fpPitch).some((x) => x - p.fpD < gp.bf / 2);
        above = over && room < length + 2;
        if (above && room < length - grip + 2) say('beamplate.warn.bolt-room', { d: num(room), need: num(length - grip + 2), first: num(Math.ceil(gp.bf / 2 + p.fpD - e.from.bottom)) });
      }
      fix(id, e, -1, low - T / 2, W2, above);
    }
  }

  // distances
  if (bolted) {
    const d0 = p.fpHole, lowest = (e, k) => { if (e < enMin(1.2, d0)) say(k, { e: num(e), min: num(1.2 * d0) }); };
    lowest(p.fpEdge, 'conn.warn.mo-end'); lowest(p.fpFirst, 'conn.warn.mo-beam-end'); lowest((Math.min(p.fpW, p.plBottom ? W2 : Infinity) - p.fpGauge) / 2, 'conn.warn.mo-side');
    lowest((Math.min(...ends.map((e) => e.bp.bf)) - p.fpGauge) / 2, 'conn.warn.mo-flange');
    if (rows > 1 && p.fpPitch < enMin(2.2, d0)) say('conn.warn.pitch', { pitch: num(p.fpPitch), min: num(2.2 * d0) });
    if (ends.some((e) => p.fpGauge / 2 - 0.85 * p.fpD < e.bp.tw / 2 + (e.bp.r || 0))) say('conn.warn.mo-gauge', { g: num(p.fpGauge) });
  }
  if (top > gTop + 0.5) say('beamplate.warn.gap', { d: num(top - gTop) });
  return { setbacks: [], plates, holes, bolts, welds, problems: [...new Set(problems)] };
}

/** The places for them: two beams in line over a girder, both with a connection of their own there. [{ a, aEnd, b, bEnd, girder }] */
export function freeBeamPlates(state, ids = null) {
  const held = new Set(state.connections.filter(isBeamEnd).map((c) => c.beam + ':' + c.end + ':' + c.column)), taken = new Set(state.connections.filter((c) => c.type === 'beamplate').flatMap((c) => [c.a + ':' + c.aEnd, c.b + ':' + c.bEnd])), by = new Map(state.members.map((m) => [m.id, m])), at = new Map(), out = [];
  for (const j of findGirderJoints(state)) if (j.face === 'web' && held.has(j.beam + ':' + j.end + ':' + j.column) && !taken.has(j.beam + ':' + j.end)) (at.get(j.column) || at.set(j.column, []).get(j.column)).push(j);
  for (const [girder, l] of at) l.forEach((p, i) => { for (const q of l.slice(i + 1)) {
    const P = by.get(p.beam)[p.end], Q = by.get(q.beam)[q.end];
    if (dot(p.away, q.away) > -0.9999 || len([P[0] - Q[0], P[1] - Q[1], 0]) > TOL || (ids && ![p.beam, q.beam, girder].some((id) => ids.includes(id)))) continue;
    out.push({ a: p.beam, aEnd: p.end, b: q.beam, bEnd: q.end, girder }); break;
  } });
  return out;
}

const place = (c) => ({ a: c.a, aEnd: c.aEnd === 'start' ? 'start' : 'end', b: c.b, bEnd: c.bEnd === 'start' ? 'start' : 'end', girder: c.girder });
defineKind('beamplate', {
  defaults: DEFAULTS, ids: ['a', 'b', 'girder'], main: 'girder', endKeys: { a: 'aEnd', b: 'bEnd' }, build, scans: true, turns: true, analysis: 'rigid', weldLines: () => 3,
  takes: (c) => ['plates:' + c.a + ':' + c.aEnd, 'plates:' + c.b + ':' + c.bEnd],
  fits: (c, member) => new Set([c.a, c.b, c.girder]).size === 3 && [c.a, c.b, c.girder].every((id) => !!member(id)),
  free: (state, ids) => freeBeamPlates(state, ids).map((j) => ({ type: 'beamplate', ...place(j) })),
  similar(state, c) { const pr = (id) => state.members.find((m) => m.id === id)?.profile.toUpperCase(), key = (j) => [[pr(j.a), pr(j.b)].sort().join('|'), pr(j.girder)].join('|'), k = key(c); return this.free(state, null).filter((j) => key(j) === k); },
  hides: (p, k) => (p.plJoin === 1 ? ['fpD', 'fpHole', 'grade', 'fpRows', 'fpPitch', 'fpGauge', 'fpFirst', 'fpEdge', 'allowance', 'fpL'].includes(k) : k === 'plLap' || k === 'plWeld') || (k === 'plW2' && !p.plBottom) || (k === 'fpWeld' && p.plBottom !== 1),
  rows: (c) => [['beamplate.k.a', { member: c.a }], ['beamplate.k.b', { member: c.b }], ['app.k.girder', { member: c.girder }]],
  texts: { undo: 'beamplate.undo', none: 'beamplate.none', added: 'beamplate.added' },
  offer: { icon: 'bi-distribute-vertical', words: ['BEAMPLATES', 'MP'], help: 'moment plates on the flanges of two beams in line, over the girder between them; each beam must already have a shear tab or clip angles at that girder.' },
});
defineParams({
  plJoin: { label: 'beamplate.param.join', choices: [0, 1] }, plBottom: { label: 'beamplate.param.bottom', help: 'beamplate.help.bottom', choices: [0, 1, 2] },
  plW2: { label: 'beamplate.param.w2', help: 'beamplate.help.w2' }, plLap: { label: 'beamplate.param.lap', help: 'beamplate.help.lap', must: (p) => p.plJoin === 1 }, plWeld: { label: 'beamplate.param.weld' },
});
