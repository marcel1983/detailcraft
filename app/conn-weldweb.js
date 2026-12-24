/* SPDX-License-Identifier: Apache-2.0 */
/**
 * conn-weldweb.js — two pieces of a beam whose flanges are welded to its column (conn-moment.js). No DOM. mm.
 *
 *   joinWeb(c, p, j) → { plates, welds }     the web welded instead of only bolted. wWeb 1: a complete penetration weld between the access holes, the plate on the web being its
 *       backing (AISC 358-22 8.5 has the plate's shape: as high as the web between the holes and a little more, its two far corners sloped, filleted to the web); 2: the plate filleted
 *       to the web on its three free sides. The bolts then only hold the beam while it is welded.
 *       j: { tab (what buildShearTab made), W (the plate's width from the support), G (the groove), hole, inner, dir, U, V, sd, level, gap (from the support to the beam), say }
 *   flangeSeats(c, p, j) → { plates, welds, keys }     at a column's web: the two plates between its flanges that the beam's flanges are butt welded to. They reach out past the
 *       column's flanges by cwExt, narrow to the beam's flange there, and lie level with its flanges on the side the backing bar is on.
 */
import { add, mul, dot, frame } from './geom.js';
import { num, plName, ceil5, defineParams } from './connections.js';
import { reverseLoop } from './plate.js';
import { t } from './i18n.js';
import { whereAt } from './sheet-lang.js';

const LAND = 25;   // the plate's edge is level this far from the support before it slopes
export const WEB_JOIN = { wWeb: 0, wwSize: 8, tabH: 0, tabSlope: 0, barOff: 0, wReinf: 8, cwT: 0, cwExt: 75, cwWeld: 8 };
export const webHides = (p, k, onWeb) => ((k === 'wwSize' || k === 'tabH') && !p.wWeb) || (k === 'tabSlope' && p.wWeb !== 1) || (k === 'barOff' && !(p.wBevel > 0 && p.wBack === 1)) || (k === 'wReinf' && !(p.barOff === 1 && p.wBevel > 0 && p.wBack === 1)) || (k.startsWith('cw') && !onWeb);

/** Where the sloped fillets of the plate stop, along it from the support: 19 mm clear of the access hole's edge, by the height it is over it (a) and its slope. */
const stopAt = (a, slope) => LAND + (a + 19) / Math.tan(slope * Math.PI / 180);

export function tabShape(p, { H, W, web }) {
  const s = p.wWeb === 1 && p.tabSlope > 0 ? p.tabSlope : 0, drop = s ? (W - LAND) * Math.tan(s * Math.PI / 180) : 0, over = Math.max(0, (H - web) / 2);
  return { slope: s, drop, over, from: s ? Math.min(stopAt(over, s), W) : 0 };
}

export function joinWeb(c, p, { tab, W, G, hole, inner, dir, U, V, sd, level, gap, onWeb, say }) {
  const web = 2 * inner - 2 * hole.h, plate = { ...tab.plates[0] }, plates = [plate, ...tab.plates.slice(1)], welds = tab.welds.map((w) => ({ ...w }));
  let H = Math.hypot(...plate.end.map((v, i) => v - plate.start[i]));
  if (p.tabH > 0 && !level) say('moment.warn.tab-slope');
  if (p.tabH > 0 && level && !plate.outline) {
    const mid = mul(add(plate.start, plate.end), 0.5); H = p.tabH; plate.start = add(mid, mul(V, -H / 2)); plate.end = add(mid, mul(V, H / 2));
    for (const w of welds) if (w.between.includes(plate.key)) w.length = 2 * H;
  }
  const shape = tabShape(level && !plate.outline ? p : { ...p, tabSlope: 0 }, { H, W, web });
  if (shape.slope) {
    if (H - 2 * shape.drop < 40 || W <= LAND + 1) say('moment.warn.tab-shape');
    else {
      const f = frame(plate.start, plate.end, plate.rotation), sg = Math.sign(dot(f.u, dir)) || 1, d = shape.drop, pts = [[0, 0], [H, 0], [H, LAND], [H - d, W], [d, W], [0, LAND]].map(([x, y]) => [x, sg * (y - W / 2)]);
      plate.outline = { pts: sg > 0 ? pts : reverseLoop(pts) };
    }
  }
  const one = { conn: c.id, kind: 'fillet', size: p.wwSize, between: [plate.key, c.beam] }, sloped = plate.outline && shape.slope;
  if (p.wWeb === 1) {
    if (onWeb) say('moment.warn.web-cjp');
    else welds.push({ conn: c.id, kind: 'cjp', size: 0, between: [c.beam, c.column], length: web, ...whereAt('moment.weld.web'), open: mul(U, -sd), zone: 0, ...(G.bevel > 0 ? { groove: { angle: G.bevel, root: G.root, bar: true } } : {}) });
    if (!onWeb && H < web - 0.05) say('moment.warn.tab-low', { h: num(H), web: num(web) });
  }
  const side = sloped ? H - 2 * shape.drop + 2 * Math.max(0, W - shape.from) / Math.cos(shape.slope * Math.PI / 180) : H + (p.wWeb === 2 || onWeb ? 2 * Math.max(0, W - gap) : 0);
  if (p.wwSize > 0) welds.push({ ...one, length: side, ...whereAt(sloped || p.wWeb === 2 || onWeb ? 'moment.weld.tab-web' : 'moment.weld.tab-side') });
  return { plates, welds };
}

export function flangeSeats(c, p, { S, cp, bp, at, stand, say, V, inner }) {
  const tips = cp.bf / 2 - S.off, W = cp.d - 2 * cp.tf, L = tips + p.cwExt, T = p.cwT || ceil5(bp.tf + 3), clip = Math.min(ceil5((cp.r || 0) + 3), tips / 2), w = bp.bf / 2, h = W / 2, plates = [], welds = [], keys = [];
  if (bp.bf > W + 1e-6) say('moment.warn.seat-narrow', { b: num(bp.bf), clear: num(W) });
  if (T < bp.tf - 0.05) say('moment.warn.seat-thin', { t: num(T), need: num(bp.tf) });
  for (const sg of [1, -1]) {
    const up = sg > 0 || p.wBottom !== 1, face = sg * (sg > 0 === up ? inner : bp.d / 2), v = face + (up ? 1 : -1) * T / 2, key = c.id + (sg > 0 ? '.cw1' : '.cw2'), a = at(S.off, 0, v), b = at(stand, 0, v), f = frame(a, b, 0);
    const pts = [[0, clip - h], [clip, -h], [tips, -h], [L, -Math.min(w, h)], [L, Math.min(w, h)], [tips, h], [clip, h], [0, h - clip]];
    plates.push({ key, role: t('moment.role.seat'), profileName: plName(T, W), material: p.plateGrade || 'A36', start: a, end: b, rotation: Math.atan2(-dot(V, f.u), dot(V, f.v)) * 180 / Math.PI, position: 'middle', attachTo: c.column, outline: { pts: pts.map(([x, y]) => [x, y, 0]) } });
    welds.push({ conn: c.id, kind: 'fillet', size: p.cwWeld, between: [c.column, key], length: 2 * (W - 2 * clip) + 4 * (tips - clip), ...whereAt('conn.weld.mo-web'), both: true });
    keys.push(key);
  }
  return { plates, welds, keys, T };
}

defineParams({
  wWeb: { label: 'moment.param.web', help: 'moment.help.web', choices: [0, 1, 2] }, wwSize: { label: 'moment.param.web-weld' }, tabH: { label: 'moment.param.tab-h', help: 'moment.help.tab-h' }, tabSlope: { label: 'moment.param.tab-slope', help: 'moment.help.tab-slope' },
  barOff: { label: 'moment.param.bar-off', help: 'moment.help.bar-off', choices: [0, 1] }, wReinf: { label: 'moment.param.reinf', help: 'moment.help.reinf' },
  cwT: { label: 'moment.param.seat-t', help: 'moment.help.seat-t' }, cwExt: { label: 'moment.param.seat-ext', help: 'moment.help.seat-ext' }, cwWeld: { label: 'moment.param.seat-weld' },
});
