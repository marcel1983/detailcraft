/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — geometry only; the texts come from who asks */
/**
 * cover/drain-draw.js — the section of a gutter as it is drawn in the panel of its roof (drain-ui.js): its sizes, the sheets that end over it, and the downspout under it. The same scale across and up. Pure: no DOM. y goes down, as on a screen.
 *
 * A sheet that ends beside the gutter is drawn beside it, by as much as it is, and by no more than the gutter is wide.
 *
 *   gutterScene(g, { len, say, slope }) → scene as those of trim-draw.js        g: of made.gutters        len(mm) → text        say('sheet' | 'pipe') → text        slope    of the roof, per cent
 */
import { sectionOf } from './gutter-body.js';

const W = 340, H = 240, SIDE = 78, TOP = 52, LOW = 48, CHAR = 7.4, r2 = (v) => Math.round(v * 100) / 100 + 0;
const line = (c, ...pts) => ({ k: 'line', c, pts: pts.map((p) => p.map(r2)) }), text = (x, y, s, at = 'middle', c = 'dim') => ({ k: 'text', x: r2(x), y: r2(y), s: String(s), at, c });

export function gutterScene(g, { len = String, say = (k) => k, slope = 0 } = {}) {
  const S = sectionOf(g), deep = -Math.min(...S.map((p) => p[1])), valley = g.edge === 'valley', lips = valley ? g.lip : 0, own = [g.x0 - lips, g.x0 + g.w + lips], full = own[1] - own[0], E = (g.sheets || []).map(([x]) => Math.max(own[0] - full, Math.min(own[1] + full, x))), from = Math.min(own[0], ...E), wide = Math.max(own[1], ...E) - from, k = Math.min((W - 2 * SIDE) / wide, (H - TOP - LOW) / deep), X = (x) => (W - wide * k) / 2 + (x - from) * k, Y = (z) => TOP - z * k, items = [line('sheet', ...S.map(([x, z]) => [X(x), Y(z)]))];
  const left = X(g.x0), right = X(g.x0 + g.w), low = Y(-deep), top = Y(0), front = valley || g.form === 'half' ? g.back : g.front, rim = g.form === 'half' ? Y(-g.back) : Y(-(deep - front)), tan = slope / 100;
  // the sheets come down to it, a little over its back so that one sees where they end
  E.forEach((x, i) => { const d = i ? 1 : -1, a = X(x), far = d < 0 ? 14 : W - 14, rise = Math.min(22, Math.abs(far - a) * tan); items.push(line('ext', [a, top - 7], [far, top - 7 - rise])); if (!i) items.push(text(far, top - 7 - rise - 9, say('sheet'), 'start', 'note')); });
  // its sizes, each on its own side
  const at = (s) => String(s).length * CHAR, side = (s, x, y, d) => { const t = len(s); items.push(text(d < 0 ? Math.max(at(t) + 2, x) : Math.min(W - at(t) - 2, x), y, t, d < 0 ? 'end' : 'start')); };
  if (g.back > 0) side(g.back, left - 8, (top + (g.form === 'half' ? Y(-g.back) : low)) / 2 + 5, -1); if (front > 0 && g.form !== 'half') side(front, right + 8, (rim + low) / 2 + 5, 1);
  const pipe = g.pipe && g.downs?.some((d) => d.legs.length) ? g.pipe : null, mid = g.form === 'k' ? left + g.foot * k / 2 : (left + right) / 2;
  if (pipe) { const half = Math.min((pipe.form === 'round' ? pipe.a : pipe.b) * k / 2, 60); for (const d of [-half, half]) items.push(line('other', [mid + d, low + 3], [mid + d, low + 26])); const word = say('pipe'); items.push(text(Math.min(mid + half + 7, W - at(word) - 2), low + 24, word, 'start', 'note')); }
  const up = top - (valley ? 0 : 0) + (g.form === 'half' ? 0 : 0), inside = (Math.max(rim, up) + low) / 2 + 5, bar = inside - 14, e = 4; items.push(line('other', [left + 3, bar], [right - 3, bar]), line('other', [left + 3, bar - e], [left + 3, bar + e]), line('other', [right - 3, bar - e], [right - 3, bar + e]), text((left + right) / 2, inside + 3, len(g.w)));   // the inside width, between its two sides
  if (g.form === 'k') items.push(text(Math.max(at(len(g.foot)) + 2, mid - (pipe ? Math.min(pipe.b * k / 2, 60) + 7 : 0)), low + 15, len(g.foot), pipe ? 'end' : 'middle'));
  if (g.lip > 0) side(g.lip, right + 8 + lips * k, rim - 4, 1); return { w: W, h: H, items };
}
