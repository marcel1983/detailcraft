/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — geometry only; the texts come from who asks */
/**
 * cover/trim-draw.js — the drawing of the section of a trim: in the panel of its surface, in the window of an own one and on its sheet. The same scale across and up. Pure: no DOM. y goes down, as on a screen.
 *
 *   trimScene(legs, o) → scene      as those of shape-draw.js: { w, h, items: [line | text] }        null: it has no legs
 *     o: { len(mm) → text, say(k) → text, hem: [start, end], tilt, back, mark, seat }        back: painted on its other side (trims.js)
 *       tilt   degrees it is turned, so that up is up: the surface goes towards its edge at that slope. 0: as it is typed        mark   the leg that is picked        seat   'over' | 'under' the sheet: then the sheet is shown with it
 *       say    'painted' | 'sheet' | 'hem'
 *   tiltOf(run) → degrees           of an edge (edges.js), from where it looks to
 *   angleSays(a, b) → '90°'         what is between two legs: 180 is flat
 */
import { pointsOf } from './legs.js';

const W = 340, H = 230, RAD = Math.PI / 180, r2 = (v) => Math.round(v * 100) / 100 + 0, r1 = (v) => Math.round(v * 10) / 10 + 0;
const line = (c, ...pts) => ({ k: 'line', c, pts: pts.map((p) => p.map(r2)) }), text = (x, y, s, at = 'middle', c = 'dim') => ({ k: 'text', x: r2(x), y: r2(y), s: String(s), at, c });

export const tiltOf = (run) => r1(Math.asin(Math.max(-1, Math.min(1, run?.out?.[2] || 0))) / RAD);
export const angleSays = (a, b) => { const t = Math.abs(((b - a) % 360 + 540) % 360 - 180); return r1(180 - t) + '°'; };

export function trimScene(legs, { len = String, say = (k) => k, hem = [0, 0], tilt = 0, back = false, mark = null, seat = null } = {}) {
  if (!legs?.length || !legs.every((l) => Number.isFinite(l?.[0]) && l[0] > 0 && Number.isFinite(l[1]))) return null;
  const P0 = pointsOf(legs.map(([l, a]) => [l, a + tilt])), wide = Math.max(...P0.map((p) => p[0])), high = Math.max(...P0.map((p) => p[1])), k = Math.min((W - 110) / Math.max(wide, 1), (H - 92) / Math.max(high, 1)), x0 = (W - wide * k) / 2, y0 = 34 + (H - 92 + high * k) / 2, P = P0.map(([x, y]) => [x0 + x * k, y0 - y * k]), items = [];
  const way = legs.map(([, a]) => [Math.cos((a + tilt) * RAD), -Math.sin((a + tilt) * RAD)]), up = way.map(([x, y]) => [y, -x]);   // up: to its painted side
  if (seat) {   // the sheet it goes with, along its first leg: a scheme, so that one sees which way it lies
    const s = seat === 'under' ? 1 : -1, a = P[0], b = P[1], d = way[0], n = up[0], q = (p, t) => [p[0] + d[0] * t + n[0] * s * 9, p[1] + d[1] * t + n[1] * s * 9], from = q(a, -26); items.push(line('ext', from, q(b, -3)));
    items.push(text(from[0] + n[0] * s * 9, from[1] + n[1] * s * 9 + 4, say('sheet'), Math.abs(d[0]) < 0.3 ? (n[0] * s < 0 ? 'end' : 'start') : 'middle', 'note'));
  }
  P.slice(1).forEach((b, i) => { const a = P[i], n = up[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]), e = Math.min(5, l / 4), o = back ? -4 : 4; items.push(line('other', [a[0] + way[i][0] * e + n[0] * o, a[1] + way[i][1] * e + n[1] * o], [b[0] - way[i][0] * e + n[0] * o, b[1] - way[i][1] * e + n[1] * o])); });
  items.push(line('sheet', ...P)); if (mark && legs[mark - 1]) items.push(line('mark', P[mark - 1], P[mark]));
  const last = P.length - 1, fold = (p, d, n, mm) => { const t = Math.max(7, mm * k); items.push(line('sheet', p, [p[0] - n[0] * 3, p[1] - n[1] * 3], [p[0] - n[0] * 3 + d[0] * t, p[1] - n[1] * 3 + d[1] * t])); };
  if (hem[0] > 0) fold(P[0], way[0], up[0], hem[0]); if (hem[1] > 0) fold(P[last], way[last - 1].map((v) => -v), up[last - 1], hem[1]);
  // each length on the side away from the middle, each angle on the other
  const mid = [0, 1].map((i) => P.reduce((t, p) => t + p[i], 0) / P.length), put = []; const clear = (x, y, w) => !put.some((q) => Math.abs(q[0] - x) < (q[2] + w) / 2 && Math.abs(q[1] - y) < 13.5), label = (at, n, s, c) => {
    const w = s.length * 7.4; for (const t of [0, 12, 24, 36, 48]) { const x = Math.max(w / 2 + 2, Math.min(W - w / 2 - 2, at[0] + n[0] * (13 + w * 0.35 * Math.abs(n[0]) + t))), y = Math.max(12, Math.min(H - 30, at[1] + n[1] * (13 + t) + 4)); if (clear(x, y, w) || t === 48) { put.push([x, y, w]); items.push(text(x, y, s, 'middle', c)); return; } }
  };
  const turned = (i) => { const a = way[i - 1], b = way[i], v = [b[0] - a[0], b[1] - a[1]], l = Math.hypot(...v); return l < 1e-6 ? up[i].map((x) => -x) : v.map((x) => x / l); };   // into the bend
  legs.forEach(([l], i) => { const a = P[i], b = P[i + 1], m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], n = up[i], s = (m[0] - mid[0]) * n[0] + (m[1] - mid[1]) * n[1] >= -0.5 ? 1 : -1; if (legs.length <= 24) label(m, [n[0] * s, n[1] * s], len(l), i + 1 === mark ? 'mark' : 'dim'); });
  for (let i = 1; i < legs.length && legs.length <= 12; i++) { const s = angleSays(legs[i - 1][1], legs[i][1]); if (s !== '180°') label(P[i], turned(i), s, 'note'); }
  items.push(line('other', [12, H - 12], [34, H - 12]), text(40, H - 8, say('painted') + (hem[0] > 0 || hem[1] > 0 ? ' · ' + say('hem') + ' ' + hem.filter((v) => v > 0).map(len).join(' + ') : ''), 'start', 'note'));
  return { w: W, h: H, items };
}
