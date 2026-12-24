/* SPDX-License-Identifier: Apache-2.0 */
/**
 * conn-tubeflange.js — a beam's flanges welded to a tube or a box column (kind 'moment', flangeJoin 1: conn-moment.js). No DOM. mm.
 *
 *   wTube    0 not said yet: such a joint is refused, as it always was     1 the flanges go straight to the tube's wall, on its flat part     2 each flange goes to a plate that
 *            passes round the tube (an outer diaphragm): one piece with an opening, slipped over the column in the shop and welded to the two walls beside the beam
 *   rgT      the plate's thickness, 0: worked out from the beam's flange        rgSide   how far it stands out beside the tube (and behind it)
 *   rgExt    how far it reaches from the tube's wall to the beam                rgWeld   the fillets along the two walls, above and below the plate
 *
 * ringPlates(c, p, j) → { plates, welds, keys, T }: j as for flangeSeats (conn-weldweb.js). The wall the beam is on and the one behind it get no weld: they would bend, and the
 * force belongs to the walls beside the beam. What it holds is worked out in aisc/kinds-tube.js.
 */
import { dot, frame } from './geom.js';
import { num, plName, ceil5, defineParams } from './connections.js';
import { t } from './i18n.js';
import { whereAt } from './sheet-lang.js';

export const TUBE_FLANGE = { wTube: 0, rgT: 0, rgSide: 80, rgExt: 100, rgWeld: 8 };
export const RING_PLAY = 2;   // mm between the opening and the tube, all round: it has to slide down the column
/** info: what the finished joint says of itself; without one it was refused, and the choice has to be there to be made. */
export const tubeHides = (p, k, info) => Object.hasOwn(TUBE_FLANGE, k) && ((info && !info.tube) || (k !== 'wTube' && p.wTube !== 2));
/** Does the connection have what file version 16 brought to a tube column? */
export const usesTubeFlange = (c) => c.type === 'moment' && Object.keys(TUBE_FLANGE).some((k) => c.params?.[k] !== undefined);
/** The two sizes of a tube seen by a beam: B across it, H along it, ro the outside radius of its corners. */
export function tubeSides(cp, frameC, away) { const onSide = Math.abs(dot(away, frameC.u)) > Math.abs(dot(away, frameC.v)); return { B: onSide ? cp.depth : cp.width, H: onSide ? cp.width : cp.depth, ro: cp.ro || 2 * cp.t }; }
/** How the flanges of a beam are first offered at a tube: 1 to its wall when they are not wider than its flat, 2 to a plate round it. C, B: the column and the beam as built, end: the beam's. */
export const tubeWay = (C, B, end) => { const x = B.frame.x, q = tubeSides(C.profile, C.frame, end === 'end' ? x.map((v) => -v) : x); return B.profile.bf > q.B - 2 * q.ro ? 2 : 1; };

export function ringPlates(c, p, { S, cp, C, bp, at, say, V, inner }) {
  const { B, H, ro } = tubeSides(cp, C.frame, S.n), T = p.rgT || ceil5(bp.tf + 3), hb = B / 2 + RING_PLAY, wide = hb + p.rgSide, back = H + 2 * RING_PLAY + p.rgSide, w = Math.min(bp.bf / 2, wide), plates = [], welds = [], keys = [], flat = H - 2 * ro;
  if (T < bp.tf - 0.05) say('moment.warn.seat-thin', { t: num(T), need: num(bp.tf) });
  if (bp.bf / 2 > wide + 1e-6) say('moment.warn.ring-narrow', { b: num(bp.bf), w: num(2 * wide) });
  if (p.rgWeld > cp.t + 1e-6) say('moment.warn.ring-weld', { w: num(p.rgWeld), t: num(cp.t) });
  for (const sg of [1, -1]) {
    const up = sg > 0 || p.wBottom !== 1, face = sg * (sg > 0 === up ? inner : bp.d / 2), v = face + (up ? 1 : -1) * T / 2, key = c.id + (sg > 0 ? '.rg1' : '.rg2'), far = S.off - H - RING_PLAY - p.rgSide, a = at(far, 0, v), b = at(S.off + p.rgExt, 0, v), f = frame(a, b, 0);
    const L = back + p.rgExt - RING_PLAY, x1 = p.rgSide, x2 = x1 + H + 2 * RING_PLAY, r = Math.max(ro, 3), k = Math.tan(Math.PI / 8), slope = Math.min(wide - w, p.rgExt - RING_PLAY);   // x along the plate from its far edge; the front comes in to the beam's flange at 45° or flatter
    const pts = [[0, -wide], [L - slope, -wide], [L, -w], [L, w], [L - slope, wide], [0, wide]], q = pts.filter((e, i) => { const n = pts[(i + 1) % pts.length]; return Math.hypot(e[0] - n[0], e[1] - n[1]) > 0.05; });
    const hole = [[x1, hb - r, 0], [x1, -hb + r, k], [x1 + r, -hb, 0], [x2 - r, -hb, k], [x2, -hb + r, 0], [x2, hb - r, k], [x2 - r, hb, 0], [x1 + r, hb, k]];   // counter-clockwise, its corners round
    plates.push({ key, role: t('moment.role.ring'), profileName: plName(T, 2 * wide), material: p.plateGrade || 'A36', start: a, end: b, rotation: Math.atan2(-dot(V, f.u), dot(V, f.v)) * 180 / Math.PI, position: 'middle', attachTo: c.column, outline: { pts: q.map(([x, y]) => [x, y, 0]), inner: [hole] } });
    welds.push({ conn: c.id, kind: 'fillet', size: p.rgWeld, between: [c.column, key], length: 4 * flat, ...whereAt('moment.weld.ring'), both: true });
    keys.push(key);
  }
  return { plates, welds, keys, T };
}

defineParams({
  wTube: { label: 'moment.param.tube', help: 'moment.help.tube', choices: [0, 1, 2] }, rgT: { label: 'moment.param.ring-t', help: 'moment.help.seat-t' }, rgSide: { label: 'moment.param.ring-side', help: 'moment.help.ring-side' },
  rgExt: { label: 'moment.param.ring-ext', help: 'moment.help.ring-ext' }, rgWeld: { label: 'moment.param.ring-weld', help: 'moment.help.ring-weld' },
});
