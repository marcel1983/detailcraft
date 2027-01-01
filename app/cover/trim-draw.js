/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — geometry only; the texts come from who asks */
/**
 * cover/trim-draw.js — the drawing of the section of a trim: in the panel of its surface, in the window of an own one and on its sheet. The same scale across and up. Pure: no DOM. y goes down, as on a screen.
 *
 *   trimScene(legs, o) → scene      as those of shape-draw.js: { w, h, items: [line | text] }        null: it has no legs
 *     o: { len(mm) → text, say(k) → text, hem: [start, end], tilt, back, mark, seat }        back: painted on its other side (trims.js)
 *       tilt   degrees it is turned, so that up is up: the surface goes towards its edge at that slope. 0: as it is typed        mark   the leg that is picked        seat   'over' | 'under' the sheet: then the sheet is shown with it        bend   before which leg it bends at the edge: those before it are on the surface        both   a valley: the sheet on its other side is shown too
 *       say    'painted' | 'sheet' | 'hem'
 *   tiltOf(run) → degrees           of an edge (edges.js), from where it looks to
 *   angleSays(a, b) → '90°'         what is between two legs: 180 is flat
 *   hits(a, b, box) → does a stretch a–b touch a box { x0, x1, y0, y1 }
 */
import { pointsOf } from './legs.js';

const W = 340, H = 230, RAD = Math.PI / 180, r2 = (v) => Math.round(v * 100) / 100 + 0, r1 = (v) => Math.round(v * 10) / 10 + 0;
const line = (c, ...pts) => ({ k: 'line', c, pts: pts.map((p) => p.map(r2)) }), text = (x, y, s, at = 'middle', c = 'dim') => ({ k: 'text', x: r2(x), y: r2(y), s: String(s), at, c });

export const tiltOf = (run) => r1(Math.asin(Math.max(-1, Math.min(1, run?.out?.[2] || 0))) / RAD);
export const angleSays = (a, b) => { const t = Math.abs(((b - a) % 360 + 540) % 360 - 180); return r1(180 - t) + '°'; };

export function hits(a, b, z) {
  let lo = 0, hi = 1; for (const [p, d, x0, x1] of [[a[0], b[0] - a[0], z.x0, z.x1], [a[1], b[1] - a[1], z.y0, z.y1]]) { if (Math.abs(d) < 1e-9) { if (p < x0 || p > x1) return false; continue; } const u = (x0 - p) / d, v = (x1 - p) / d; lo = Math.max(lo, Math.min(u, v)); hi = Math.min(hi, Math.max(u, v)); } return lo <= hi;
}
/** The leg that lies on the sheet: of those before the edge the flattest, and of these the longest. A lip at its start is not it. */
function seated(legs, bend) { const flat = ([, a]) => Math.abs(((a % 360) + 540) % 360 - 180), n = Math.max(1, Math.min(legs.length, bend - 1)); let at = 0; for (let i = 1; i < n; i++) { const d = flat(legs[i]) - flat(legs[at]); if (d < -0.5 || (d <= 0.5 && legs[i][0] > legs[at][0])) at = i; } return at; }

export function trimScene(legs, { len = String, say = (k) => k, hem = [0, 0], tilt = 0, back = false, mark = null, seat = null, bend = 2, both = false } = {}) {
  if (!legs?.length || !legs.every((l) => Number.isFinite(l?.[0]) && l[0] > 0 && Number.isFinite(l[1]))) return null;
  const P0 = pointsOf(legs.map(([l, a]) => [l, a + tilt])), wide = Math.max(...P0.map((p) => p[0])), high = Math.max(...P0.map((p) => p[1])), k = Math.min((W - 110) / Math.max(wide, 1), (H - 92) / Math.max(high, 1)), x0 = (W - wide * k) / 2, y0 = 34 + (H - 92 + high * k) / 2, P = P0.map(([x, y]) => [x0 + x * k, y0 - y * k]), items = [];
  const way = legs.map(([, a]) => [Math.cos((a + tilt) * RAD), -Math.sin((a + tilt) * RAD)]), up = way.map(([x, y]) => [y, -x]), said = [];   // up: to its painted side
  if (seat) {   // the sheet it goes with, along the leg that lies on it: a scheme, so that one sees which way it lies
    const j = seated(legs, bend), s = seat === 'under' ? 1 : -1, a = P[j], b = P[j + 1], d = way[j], n = up[j], q = (p, t) => [p[0] + d[0] * t + n[0] * s * 9, p[1] + d[1] * t + n[1] * s * 9], from = q(a, -26); items.push(line('ext', from, q(b, -3))); if (both && legs[j + 1]) { const c = P[j + 2], e = way[j + 1], m = up[j + 1], r = (p, t) => [p[0] + e[0] * t + m[0] * s * 9, p[1] + e[1] * t + m[1] * s * 9]; items.push(line('ext', r(b, 3), r(c, 26))); }
    const word = say('sheet'), at = Math.abs(d[0]) < 0.3 ? (n[0] * s < 0 ? 'end' : 'start') : 'middle', w = word.length * 7.4, x = from[0] + n[0] * s * 9, y = from[1] + n[1] * s * 9 + 4; items.push(text(x, y, word, at, 'note')); said.push([x + (at === 'end' ? -w / 2 : at === 'start' ? w / 2 : 0), y, w]);
  }
  P.slice(1).forEach((b, i) => { const a = P[i], n = up[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]), e = Math.min(5, l / 4), o = back ? -4 : 4; items.push(line('other', [a[0] + way[i][0] * e + n[0] * o, a[1] + way[i][1] * e + n[1] * o], [b[0] - way[i][0] * e + n[0] * o, b[1] - way[i][1] * e + n[1] * o])); });
  items.push(line('sheet', ...P)); if (mark && legs[mark - 1]) items.push(line('mark', P[mark - 1], P[mark]));
  const last = P.length - 1, fold = (p, d, n, mm) => { const t = Math.max(7, mm * k); items.push(line('sheet', p, [p[0] - n[0] * 3, p[1] - n[1] * 3], [p[0] - n[0] * 3 + d[0] * t, p[1] - n[1] * 3 + d[1] * t])); };
  if (hem[0] > 0) fold(P[0], way[0], up[0], hem[0]); if (hem[1] > 0) fold(P[last], way[last - 1].map((v) => -v), up[last - 1], hem[1]);
  // each length on the side away from the middle, each angle on the other
  const mid = [0, 1].map((i) => P.reduce((t, p) => t + p[i], 0) / P.length), put = [...said], drawn = items.filter((i) => i.k === 'line').flatMap((i) => i.pts.slice(1).map((p, k) => [i.pts[k], p])), off = (x, y, w) => !drawn.some(([p, q]) => hits(p, q, { x0: x - w / 2, x1: x + w / 2, y0: y - 10, y1: y + 1 })); const clear = (x, y, w) => !put.some((q) => Math.abs(q[0] - x) < (q[2] + w) / 2 && Math.abs(q[1] - y) < 13.5), label = (at, n, s, c) => {
    const w = s.length * 7.4; for (const [t, all] of [[0, 1], [6, 1], [12, 1], [18, 1], [24, 1], [0], [12], [24], [36], [48]]) { const x = Math.max(w / 2 + 2, Math.min(W - w / 2 - 2, at[0] + n[0] * (13 + w * 0.35 * Math.abs(n[0]) + t))), y = Math.max(12, Math.min(H - 30, at[1] + n[1] * (13 + t) + 4)); if ((clear(x, y, w) && (!all || off(x, y, w))) || t === 48) { put.push([x, y, w]); items.push(text(x, y, s, 'middle', c)); return; } }
  };
  const turned = (i) => { const a = way[i - 1], b = way[i], v = [b[0] - a[0], b[1] - a[1]], l = Math.hypot(...v); return l < 1e-6 ? up[i].map((x) => -x) : v.map((x) => x / l); };   // into the bend
  legs.forEach(([l], i) => { const a = P[i], b = P[i + 1], m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], n = up[i], s = (m[0] - mid[0]) * n[0] + (m[1] - mid[1]) * n[1] >= -0.5 ? 1 : -1; if (legs.length <= 24) label(m, [n[0] * s, n[1] * s], len(l), i + 1 === mark ? 'mark' : 'dim'); });
  for (let i = 1; i < legs.length && legs.length <= 12; i++) { const s = angleSays(legs[i - 1][1], legs[i][1]); if (s !== '180°') label(P[i], turned(i), s, 'note'); }
  items.push(line('other', [12, H - 12], [34, H - 12]), text(40, H - 8, say('painted') + (hem[0] > 0 || hem[1] > 0 ? ' · ' + say('hem') + ' ' + hem.filter((v) => v > 0).map(len).join(' + ') : ''), 'start', 'note'));
  return { w: W, h: H, items };
}
