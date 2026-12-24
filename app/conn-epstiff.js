/* SPDX-License-Identifier: Apache-2.0 */
/**
 * conn-epstiff.js — the stiffeners of an extended end plate: a plate in the beam's web plane, over each flange, against the end plate. No DOM. mm.
 *
 *   epsT  their thickness, 0 none      epsL  their length along the flange, 0: worked out from AISC 358-22 Eq. 6.6-1 (30° to the flange)
 *   epsJoint  to the end plate: 0 fillets, 1 complete penetration      epsWeld  their fillets      epReinf  a fillet inside each beam flange, over the root of its groove weld
 *   pFlange  the bolts' pitch across a beam flange when it is not the pitch of the others: eight rows (conn-seismic.js 8es) have two rows on each side of each flange
 *
 *   plateStiffeners(c, p, ctx) → { plates, welds, problems }     from the outside of each flange as high as the plate reaches there, with a landing of 25 mm at both ends and
 *       the corner at the flange's weld cut off. On a level beam square to its column only.
 */
import { add, sub, mul, dot, norm, frame, cross } from './geom.js';
import { allParams, extendKind } from './conn-kinds.js';
import { columnFace, num, plName, defineParams } from './connections.js';
import { plateStiffener } from './conn-seismic.js';
import { t } from './i18n.js';
import { whereAt } from './sheet-lang.js';

const LAND = 25, UP = [0, 0, 1];
export const EPS = { epsT: 0, epsL: 0, epsJoint: 0, epsWeld: 8, epReinf: 0, pFlange: 0 };

export function plateStiffeners(c, p, ctx) {
  const out = { plates: [], welds: [], problems: [] }, say = (k, v) => out.problems.push(t(k, v)), B = ctx.parts.get(c.beam), C = ctx.parts.get(c.column), bp = B.profile;
  if (p.epReinf > 0 && p.fJoint > 0) for (const sg of [1, -1]) out.welds.push({ conn: c.id, kind: 'fillet', size: p.epReinf, between: [c.beam, c.id + '.plate'], length: bp.bf - bp.tw, ...whereAt('endplate.weld.reinf'), zone: sg });
  if (!(p.epsT > 0)) return out;
  const N = B.m[c.end], O = B.m[c.end === 'start' ? 'end' : 'start'], way = sub(O, N), dir = norm([way[0], way[1], 0]), S = columnFace(C, dir);
  if (Math.abs(way[2]) > 1 || dot(dir, S.n) < 0.9999 || p.haunchD > 0) { say('endplate.warn.stiff-level'); return out; }
  const w = cross(UP, S.n), s0 = S.off + p.tp;
  for (const [sg, ext, key] of [[1, p.extTop, '.es1'], [-1, p.extBottom, '.es2']]) {
    if (ext < 40) continue;
    const l = p.epsL || plateStiffener({ ...p, extTop: ext }).l, clip = Math.min(Math.max(bp.tf + 5, 15), ext / 3), v = sg * (bp.d + ext) / 2, at = (s) => add(N, add(mul(S.n, s0 + s), [0, 0, B.voff + v]));
    const a = at(0), b = at(l), f = frame(a, b, 0), rot = Math.atan2(dot(UP, f.v), dot(UP, f.u)) * 180 / Math.PI, h = ext / 2;
    const pts = [[clip, -h], [l, -h], [l, LAND - h], [LAND, h], [0, h], [0, clip - h]].map(([x, y]) => [x, sg * y, 0]);
    out.plates.push({ key: c.id + key, role: t('endplate.role.stiff'), profileName: plName(p.epsT, ext), material: p.plateGrade || 'A36', start: a, end: b, rotation: rot, position: 'middle', attachTo: c.beam, outline: { pts: sg > 0 ? pts : pts.reverse() } });
    const one = { conn: c.id, between: [c.beam, c.id + key] };
    out.welds.push({ ...one, kind: 'fillet', size: p.epsWeld, length: 2 * (l - clip), ...whereAt('endplate.weld.stiff-flange'), both: true },
      p.epsJoint === 1 ? { conn: c.id, between: [c.id + '.plate', c.id + key], kind: 'cjp', size: 0, length: ext - clip, ...whereAt('endplate.weld.stiff-plate'), open: w, stiff: true }
        : { conn: c.id, between: [c.id + '.plate', c.id + key], kind: 'fillet', size: p.epsWeld, length: 2 * (ext - clip), ...whereAt('endplate.weld.stiff-plate'), both: true });
    if (p.gauge / 2 - p.hole / 2 < p.epsT / 2 + p.epsWeld) say('conn.warn.gauge-tight');
    if (l < LAND + 5) say('endplate.warn.stiff-short', { l: num(l) });
  }
  return out;
}

export const newerPlate = (c) => { const p = allParams(c); return p.epsT > 0 || p.epReinf > 0 || p.pFlange > 0 || p.epreq > 0; };
defineParams({
  epsT: { label: 'endplate.param.stiff-t', help: 'endplate.help.stiff-t' }, epsL: { label: 'endplate.param.stiff-l', help: 'endplate.help.stiff-l' }, epsJoint: { label: 'endplate.param.stiff-joint', choices: [0, 1] }, epsWeld: { label: 'endplate.param.stiff-weld' },
  epReinf: { label: 'endplate.param.reinf', help: 'endplate.help.reinf' }, pFlange: { label: 'endplate.param.p-flange', help: 'endplate.help.p-flange' },
});
extendKind('endplate', { params: EPS, hides: (p, k) => (k.startsWith('eps') && k !== 'epsT' && !(p.epsT > 0)) || (k === 'epReinf' && !(p.fJoint > 0)) || (k === 'pFlange' && !(p.mid > 0)) });
