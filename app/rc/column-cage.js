/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — geometry and codes only */
/**
 * column-cage.js — the ties of a column at each of their heights, where its bars stand there: the closed one, and those of the bars between the corners (inner-ties.js). No DOM. mm.
 *
 *   columnCage(C) → { closed: [vertices], X, size: [w, h] }
 *     C = { P, ex, ey, ez, el, lb, tb, rc, tail (straight, past a hook's bend), code, xs, ys, clear, bars, hi, zs, K }   xs … hi: as columnTies takes them · zs: its ties, from the foot up · K: crank.js crankOf, or null
 *     X: what columnTies gives, over all its ties; null without ties.inner · size: the smallest closed tie, between centre lines
 *   Where its bars go in toward a narrower column each tie is made for the place they have there: a tie of the size below would hold none of them (ACI 318-19 25.7.2.3 wants every corner bar in the corner of a tie).
 */
import { closedTie } from './bars.js';
import { columnTies, freeBars } from './inner-ties.js';
import { levelAt } from './crank.js';

const EPS = 1;   // mm, as in inner-ties.js

export function columnCage({ P, ex, ey, ez, el, lb, tb, rc, tail, code, xs, ys, clear, bars, hi, zs, K }) {
  const w = el.w - 2 * el.cover - tb.db, h = el.d - 2 * el.cover - tb.db, end = tail + rc * Math.tan((el.ties.hook === 90 ? 45 : 67.5) * Math.PI / 180), box = [el.w / 2 - el.cover, el.d / 2 - el.cover];
  const at = zs.map((z) => { const L = K?.shift ? levelAt(K, z, tb.db) : null; return L && z - tb.db / 2 > K.low ? L : null; }), low = at.findIndex((L) => L), straight = low < 0 ? zs.length : low, in_ = (L) => (L ? (x, y, z) => P(x + L.cx, y + L.cy, z) : P);
  const closed = zs.map((z, k) => closedTie(in_(at[k])(0, 0, z), ez, ex, ey, at[k]?.w ?? w, at[k]?.h ?? h, end, tb.db, el.ties.hook, rc)), size = [Math.min(w, ...at.map((L) => L?.w ?? w)), Math.min(h, ...at.map((L) => L?.h ?? h))];
  if (!el.ties.inner) return { closed, X: null, size };
  const base = { ex, ey, clear, b: lb, q: tb, rc, code, hook: el.ties.hook, inner: el.ties.inner, hi }, all = [];
  if (straight) all.push([0, columnTies({ ...base, P, xs, ys, box, zs: zs.slice(0, straight), bars })]);
  for (let k = straight; k < zs.length; k++) { const L = at[k]; all.push([k, columnTies({ ...base, P: in_(L), xs: L.xs, ys: L.ys, box: [(L.w + tb.db) / 2, (L.h + tb.db) / 2], zs: [zs[k]], bars: L.at.map(([x, y]) => ({ x, y, db: lb.db })), from: k })]); }
  if (all.length === 1) return { closed, X: all[0][1], size };
  const X = { ...all[0][1] }, both = (a, b) => (!a ? b : !b ? a : { ...(b.mm > a.mm ? b : a), bad: [...new Set([...a.bad, ...b.bad])].sort((p, q) => p - q), ...(a.all ? { all: b.mm > a.mm ? b.all : a.all } : {}) });
  X.ties = all.flatMap(([k, q]) => q.ties.map((t) => ({ ...t, level: t.level + k })));
  X.held = Object.fromEntries(['w', 'd'].map((s) => [s, X.held[s].filter((i) => all.every(([, q]) => q.held[s].includes(i)))])); X.free = { w: freeBars(xs.length, clear[0], X.held.w), d: freeBars(ys.length, clear[1], X.held.d) };
  for (const key of ['fit', 'rings']) { X[key] = {}; for (const s of ['w', 'd']) { const v = all.reduce((a, [, q]) => both(a, q[key][s]), null); if (v) X[key][s] = v; } }
  X.bent = [...new Set(all.flatMap(([, q]) => q.bent))]; X.over = all.reduce((n, [, q]) => n + q.over, 0); X.spans = all.flatMap(([, q]) => q.spans);
  const stack = Math.max(0, ...X.spans.slice(1).map((s, k) => X.spans[k][1] - s[0])); X.stack = stack > EPS ? stack : 0;
  return { closed, X, size };
}
