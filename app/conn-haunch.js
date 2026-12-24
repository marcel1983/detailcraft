/* SPDX-License-Identifier: Apache-2.0 */
/**
 * conn-haunch.js — a haunch under a beam that slopes, or that meets its column at an angle in plan (kind 'endplate': conn-stiff.js calls it). No DOM. mm.
 *
 * hnTurn 1 with haunchD over 0. A level beam square to its column has its haunch from connections.js, as ever. The settings are the same: haunchD plumb under the beam's
 * bottom flange at the plate, haunchL along the beam in plan. The haunch's web is in the plane of the beam's web; its flange has the plate's angle cut at its end.
 *
 *   turnedHaunch(c, ctx) → null (nothing for this file to do) | what buildEndPlate gives, with the haunch
 * s: along the beam in plan from the column's line, z: up; both in the plane of the beam's web.
 */
import { add, sub, mul, dot, norm, frame } from './geom.js';
import { buildEndPlate, columnFace, plName, num, defineParams } from './connections.js';
import { extendKind, allParams } from './conn-kinds.js';
import { t } from './i18n.js';
import { whereAt } from './sheet-lang.js';

const Z = [0, 0, 1], FIT = 5;   // the most a fillet may bridge, mm
export const HAUNCH_TURN = { hnTurn: 0 };
export const turnsHaunch = (c) => { const p = allParams(c); return p.hnTurn === 1 && p.haunchD > 0; };
/** Does the connection have what file version 16 brought to a haunch? */
export const usesHaunchTurn = (c) => c.type === 'endplate' && c.params?.hnTurn !== undefined;

export function turnedHaunch(c, ctx) {
  const B = ctx.parts.get(c.beam), C = ctx.parts.get(c.column), p = allParams(c); if (!turnsHaunch(c) || B?.profile.kind !== 'I' || C?.profile.kind !== 'I') return null;
  const N = B.m[c.end], O = c.end === 'start' ? B.m.end : B.m.start, run = Math.hypot(O[0] - N[0], O[1] - N[1]); if (!(run > 1)) return null;
  const h = norm([O[0] - N[0], O[1] - N[1], 0]), rise = (O[2] - N[2]) / run, S = columnFace(C, h), cosA = dot(h, S.n); if (Math.abs(rise) < 1e-9 && cosA > 0.9999) return null;
  const bp = B.profile, U = B.frame.u, tilt = Math.hypot(1, rise), s0 = (S.off + p.tp) / cosA, hD = p.haunchD, hL = p.haunchL > 0 ? p.haunchL : 2 * hD, tf = p.haunchTf, bf = p.haunchBf > 0 ? p.haunchBf : bp.bf, tw = p.haunchTw;
  const at = (s, z, u = 0) => add([N[0] + h[0] * s, N[1] + h[1] * s, z], mul(U, u)), under = (s) => N[2] + B.voff * tilt + rise * s - bp.d / 2 * tilt;   // the underside of the beam's bottom flange
  const z0 = under(s0), way = [hL, rise * hL + hD], L = Math.hypot(...way), e = [way[0] / L, way[1] / L], n = [-e[1], e[0]], tip = hL * (1 - tf / (e[0] * hD));   // e: along the haunch's flange, n: into the haunch
  const sinG = hD / (L * tilt), cosG = Math.sqrt(1 - sinG * sinG), su = dot(U, S.n), skew = Math.abs(su) / cosA;   // G: between the haunch's flange and the beam
  const q0 = Math.max(0, tf * e[1] / e[0]), q1 = L - tf * cosG / sinG, k = su / (e[0] * cosA);
  const made = buildEndPlate({ ...c, params: { ...p, haunchD: 0, extBottom: Math.max(p.extBottom, hD + Math.abs(k) * bf / 2 * Math.max(0, e[1])), cstSides: 0 } }, ctx); if (!made.plates) return made;
  const problems = [...made.problems], say = (k, v) => problems.push(t(k, v));   // at an angle in plan one corner of the haunch's flange is lower on the plate than its middle
  if (!(tip > 40) || !(q1 - q0 - Math.abs(k) * bf > 40)) { say('conn.warn.haunch-short'); return { ...made, problems: [...new Set(problems)] }; }
  // the flange: a plate cut square at the beam and at the plate's angle at the plate
  const mid = (q, u = 0) => at(s0 + q * e[0] + n[0] * tf / 2, z0 - hD + q * e[1] + n[1] * tf / 2, u), from = q0 - Math.abs(k) * bf / 2, a = mid(from), b = mid(q1), ff = frame(a, b, 0), up = add(mul(h, n[0]), mul(Z, n[1])), rot = Math.atan2(-dot(up, ff.u), dot(up, ff.v)) * 180 / Math.PI, side = dot(frame(a, b, rot).u, U) > 0 ? 1 : -1, end = (y) => Math.max(0, q0 - side * y * k - from);
  const flange = { key: c.id + '.hfl', role: t('conn.role.haunch-flange'), profileName: plName(tf, bf), material: p.plateGrade || 'A36', start: a, end: b, rotation: rot, position: 'middle', attachTo: c.beam, ...(Math.abs(k) > 1e-6 ? { outline: { pts: [[end(-bf / 2), -bf / 2, 0], [q1 - from, -bf / 2, 0], [q1 - from, bf / 2, 0], [end(bf / 2), bf / 2, 0]] } } : {}) };
  // the web, clear of the plate at the side of it that is nearer
  const s1 = s0 + tw / 2 * skew, hw = (s) => hD * (1 - (s - s0) / hL) - tf / e[0], sin = rise / tilt, cos = 1 / tilt, pts0 = [[0, 0], [(s0 + tip - s1) * tilt, 0], [-hw(s1) * sin, -hw(s1) * cos]], x0 = Math.min(0, pts0[2][0]), H = hw(s1) * cos;   // along the beam, and down from its underside
  const d3 = norm(add(h, mul(Z, rise))), v3 = norm(sub(Z, mul(d3, d3[2]))), o = add(at(s1, under(s1)), add(mul(d3, x0), mul(v3, -H / 2))), o2 = add(o, mul(d3, pts0[1][0] - x0)), wf = frame(o, o2, 0), wrot = Math.atan2(dot(v3, wf.v), dot(v3, wf.u)) * 180 / Math.PI, loop = pts0.map(([x, y]) => [x - x0, y + H / 2, 0]);
  const web = { key: c.id + '.hweb', role: t('conn.role.haunch-web'), profileName: plName(tw, Math.round(H * 100) / 100), material: p.plateGrade || 'A36', start: o, end: o2, rotation: wrot, position: 'middle', attachTo: c.beam, outline: { pts: [loop[0], loop[2], loop[1]].reverse() } };
  if (tw * skew > FIT + 1e-6) say('conn.warn.haunch-gap', { g: num(tw * skew) });
  if (hD > hL) say('conn.warn.haunch-steep', { d: num(hD), l: num(hL) }); if (bf > bp.bf + 1e-6) say('conn.warn.haunch-wide', { b: num(bf), bf: num(bp.bf) });
  // the plate's bolts against the haunch
  const zf = z0 - hD, zt = zf + tf / e[0]; for (const [i, hole] of made.holes.filter((q) => q.target === c.id + '.plate').entries()) {
    const z = hole.world[2], u = Math.abs(dot(sub(hole.world, at(s0, 0)), norm([S.n[1], -S.n[0], 0]))), clear = p.hole / 2 + p.weld, row = Math.floor(i / 2) + 1;
    if (z + clear > zf && z - clear < zt) say('conn.warn.row-near-haunch', { row }); if (z <= z0 && z >= zt && u < tw / 2 / cosA + clear) say('conn.warn.gauge-tight');
  }
  const f = { conn: c.id, kind: 'fillet', size: p.weld, both: true }, wide = bf * Math.hypot(1, k), hyp = (tip - (s1 - s0)) * Math.hypot(1, e[1] / e[0]);
  const welds = [
    { ...f, between: [c.beam, web.key], length: 2 * pts0[1][0], ...whereAt('conn.weld.haunch-web') }, { ...f, between: [web.key, flange.key], length: 2 * hyp, ...whereAt('conn.weld.haunch-web') }, { ...f, between: [web.key, c.id + '.plate'], length: 2 * hw(s1), ...whereAt('conn.weld.haunch-web') },
    { ...f, between: [flange.key, c.id + '.plate'], length: 2 * wide, ...whereAt('conn.weld.haunch-flange') }, { ...f, between: [c.beam, flange.key], length: 2 * bf, ...whereAt('conn.weld.haunch-flange') }];
  return { ...made, plates: [...made.plates, flange, web], welds: Object.assign([...made.welds, ...welds], made.welds.bevel ? { bevel: made.welds.bevel } : {}), problems: [...new Set(problems)] };
}

defineParams({ hnTurn: { label: 'conn.param.haunch-turn', help: 'conn.help.haunch-turn', choices: [0, 1] } });
extendKind('endplate', { params: HAUNCH_TURN, hides: (p, k) => k === 'hnTurn' && !(p.haunchD > 0) });
