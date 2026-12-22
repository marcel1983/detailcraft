/* SPDX-License-Identifier: Apache-2.0 */
/**
 * splice-joint.js — the shop splice of a member on its assembly drawing: the joint seen from the side, at a scale. No DOM. Paper mm.
 *
 *   groove(gap) → { root, angle, bar } | null   the preparation the root opening stands for: a single V over a backing bar, 6 mm and 45°,
 *                                               10 mm and 30°, 12 or 13 mm and 20° (AWS D1.1, B-U2a). Null for any other: the sheet then
 *                                               says the preparation is by the welding procedure, and gives no angle
 *   jointSize(p, n) → { w, h } | null           the room it takes at 1:n; null for a profile it does not draw (I, C, RHS and CHS are)
 *   drawJoint(S, { p, n, x, y, gap, names })    its top left corner at x, y; names = [[lines], [lines]], what is left and right of it
 *
 * The flanges' grooves open upwards, both welded from above; the web is cut back round an access hole at each flange, so its weld and the
 * flange's bar go through: 19 mm high and 38 mm long, or one and a half times the web's thickness.
 */
import { textWidth } from './pdf.js';
import { t } from './i18n.js';
import { dimStyle } from './dim-style.js';

const THIN = { w: 0.18 }, LINE = { w: 0.35 }, ARM = 48, LEFT = 28, UP = 22, DOWN = 24;

export function groove(gap) {
  const angle = { 6: 45, 10: 30, 12: 20, 13: 20 }[Math.round(gap * 10) / 10];
  return angle ? { root: gap, angle, bar: true } : null;
}
const wall = (p) => (p.kind === 'RHS' || p.kind === 'CHS' ? p.t : p.kind === 'I' || p.kind === 'C' ? p.tf : 0);

export function jointSize(p, n) {
  return wall(p) ? { w: LEFT + 2 * ARM + 4, h: UP + p.depth / n + DOWN } : null;
}

export function drawJoint(S, { p, n, x, y, gap, names }) {
  const cx = x + LEFT + ARM, d = p.depth / n, cy = y - UP - d / 2, tw = wall(p) / n, g = groove(gap), tube = p.kind === 'RHS' || p.kind === 'CHS', H = dimStyle().h, vw = 'splice';
  const r = gap / 2 / n, open = r + Math.tan((g ? g.angle : 60) / 2 * Math.PI / 180) * tw, high = Math.max(19, 1.5 * (p.tw || 0)), hole = high / n, long = Math.max(38, 1.5 * (p.tw || 0)) / n;
  for (const s of [1, -1]) {   // a flange or a wall, top and bottom; its groove opens up, a tube's out
    const out = cy + s * d / 2, inn = cy + s * (d / 2 - tw), outside = tube || s > 0;
    for (const l of [1, -1]) {
      const a = cx + l * (outside ? open : r), b = cx + l * (outside ? r : open);
      S.P([[cx + l * ARM, out], [a, out], [b, inn], [cx + l * ARM, inn]], LINE);
      if (!tube) S.P([[cx + l * (r + long), inn], [cx + l * (r + long * 0.8), inn - s * hole * 0.8], [cx + l * r, inn - s * hole]], LINE);
    }
    if (g) { const top = outside ? (s > 0 ? inn : inn + 6 / n) : out, half = 12.5 / n; S.P([[cx - half, top], [cx + half, top], [cx + half, top - 6 / n], [cx - half, top - 6 / n]], { w: 0.25, closed: true }); }
  }
  if (!tube) for (const l of [1, -1]) S.P([[cx + l * r, cy + d / 2 - tw - hole], [cx + l * r, cy - d / 2 + tw + hole]], LINE);
  for (const l of [1, -1]) {   // it goes on
    const e = cx + l * ARM; S.P([[e, cy + d / 2 + 2.5], [e, cy + 2.2], [e - 1.5, cy + 0.8], [e + 1.5, cy - 0.8], [e, cy - 2.2], [e, cy - d / 2 - 2.5]], THIN);
    names[l < 0 ? 0 : 1].forEach((s, i, all) => S.T(s, cx + l * (ARM - 2), cy + d / 2 + 5 + (all.length - 1 - i) * (H + 1.5), H, { align: l < 0 ? 'left' : 'right' }));
  }
  if (g) {   // half the angle each side of the plumb line
    const from = cy + d / 2 - tw, reach = tw + 9, half = Math.tan(g.angle / 2 * Math.PI / 180), text = String(g.angle / 2) + '°';
    for (const l of [1, -1]) { S.P([[cx + l * r, from], [cx + l * (r + half * reach), from + reach]], { w: 0.13 }); S.T(text, cx + l * (r + half * reach + 1.2), from + reach - 1, H, { align: l < 0 ? 'right' : 'left' }); }
  }
  // heights to the left, the root opening under it
  const at = [p.depth / 2, p.depth / 2 - wall(p), ...(tube ? [] : [p.depth / 2 - wall(p) - high])], vals = [...at.map((v) => -v), ...[...at].reverse()], Y = (v) => cy + v / n;
  for (let i = 1; i < vals.length; i++) { const k = i - 1, short = i !== (vals.length / 2); S.dimV(Y(vals[k]), Y(vals[i]), cx - ARM - (short && i % 2 ? 7 : 11), cx - ARM - 2, Math.round(vals[i] - vals[0]) - Math.round(vals[k] - vals[0]), vw, short ? (i < vals.length / 2 ? -1 : 1) : 0); }
  if (gap > 0) S.dimH(cx - r, cx + r, cy - d / 2 - 8, cy - d / 2 - 2, gap, vw, -1);
  // the welds
  const tail = g ? 'CJP B-U2a' : 'CJP ' + t('sheet.splice.wps'), ys = tube ? [[cy + d / 2 - tw - Math.min(7, d / 4), cy + d / 2 - tw / 2], [cy - d / 2 + tw + Math.min(7, d / 4), cy - d / 2 + tw / 2]] : [[cy + d / 2 - tw - Math.min(8, d / 4), cy + d / 2 - tw / 2], [cy, cy - 1.5], [cy - d / 2 + tw + Math.min(8, d / 4), cy - d / 2 + tw / 2]];
  for (const [ky, ty] of ys) {
    const k = [cx + 9, ky], tip = [cx + r, ty], a = Math.atan2(ky - ty, k[0] - tip[0]), c = Math.cos(a), e = Math.sin(a), q = k[0] + 5;
    S.P([tip, k, [k[0] + 11, ky]], THIN); S.P([tip, [tip[0] + 2 * c - 0.45 * e, tip[1] + 2 * e + 0.45 * c], [tip[0] + 2 * c + 0.45 * e, tip[1] + 2 * e - 0.45 * c]], { w: 0.1, closed: true, fill: true });
    S.P([[q - 1.6, ky - 2.6], [q, ky], [q + 1.6, ky - 2.6]], THIN); if (g) S.P([[q - 1.8, ky], [q - 1.8, ky + 1.4], [q + 1.8, ky + 1.4], [q + 1.8, ky]], THIN);
    S.P([[k[0] + 13, ky + 2], [k[0] + 11, ky], [k[0] + 13, ky - 2]], THIN); S.T(tail, k[0] + 13.6, ky - 0.9, 2.4);
  }
  const title = t('sheet.splice.title'), w = textWidth(title, 3.5), ty = cy - d / 2 - 17;
  S.T(title, cx, ty, 3.5, { align: 'center' }); S.P([[cx - w / 2, ty - 1], [cx + w / 2, ty - 1]], THIN); S.T('1:' + n, cx, ty - 4.6, 2.6, { align: 'center' });
}
