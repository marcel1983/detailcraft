/* SPDX-License-Identifier: Apache-2.0 */
/**
 * dimrows.js — a row of dimensions on a part or assembly drawing that stays readable when the stations sit close together. No DOM.
 *
 *   spacings(vals) → [{ a, b, n, label, each }]   the spaces between sorted positions: equal ones in a row become one, "3 @ 75 = 225"
 *   spread(at, gap, lo, hi) → [number]            the same places pushed apart to at least `gap`, each as near its own as it can be
 *   rowH(draw, o) / rowV(draw, o) → number        draws the row; returns how far out it reaches (paper mm), for what comes after it
 *     draw = { P(points, style), T(text, x, y, h, opts), rec(value, extra) }
 *     o = { vals (model mm, sorted), at (model → paper), line (the dimension line), from (the extension lines' start), ord, lo, hi }
 *     ord: 'always' | 'need' = running positions from the first station under the row, always or only when a figure has no room;
 *          'never': a row of too many stations to write each one's place; its equal spaces are always one figure, in feet and inches with ± when the
 *          space is rounded ("9 @ 9 13/16\"± = 7'-4 5/8\""): the total is the one to go by
 *
 * A run's figure stands over some of the run's own stations ("3 @ 75 = 225" over the two holes in between): those are only marked on the far side of
 * the line (or up to it, where the figure is on the far side), so nothing is drawn through a figure.
 * A figure with no room between its ticks is left out of the chain, never printed over its neighbour; the running positions then
 * give it. The figures of a chain add up to its overall length: each is the difference of two rounded positions. A repeated space
 * that is not a whole number keeps one decimal ("3 @ 63.5 = 190.5"). In feet and inches positions are rounded to 1/16 in., and equal spaces
 * are one figure only where the space written times their number is the total written; else each is written, and they add up to it.
 * How the rows look is the set's style (dim-style.js): the figures' height, the grouping of equal spaces, a chain, the positions or both, where the
 * positions count from (`ord`: the first station, the last or the middle) and the least clear space between two figures (`minGap`). Which end is the far
 * one means something along the member only, so a row across it, which asks for its positions only at need, takes 'center' but not 'end'. The middle is
 * marked with a line of its own and a 0 where no station stands on it.
 */
import { textWidth } from './pdf.js';
import { dimStyle, rowOrd, spread as far, dimRec, lenText } from './dim-style.js';
import { sigOf } from './dim-adjust.js';

const THIN = { w: 0.18 }, TICK = { w: 0.35 }, MIDDLE = { w: 0.18, dash: [1.2, 0.5, 0.3, 0.5] };
const fig = () => dimStyle().h;
export const gapOf = () => fig() + Math.max(0.5, dimStyle().minGap);
const SAME = 0.3;   // mm: spaces this close are the same space
const one = (v) => (dimStyle().units === 'ftin' ? lenText(v) : String(Math.round(v * 10) / 10));

export function spacings(vals, group = dimStyle().group, about = false) {
  const out = [], zero = vals[0], pos = (v) => Math.round(v - zero), ftin = dimStyle().units === 'ftin', in16 = (v) => Math.round(v / 25.4 * 16);
  const text = (a, b) => (ftin ? lenText((in16(pos(b)) - in16(pos(a))) / 16 * 25.4) : lenText(pos(b) - pos(a)));
  for (let i = 1; i < vals.length;) {
    const d = vals[i] - vals[i - 1];
    let j = i;
    while (j + 1 < vals.length && Math.abs(vals[j + 1] - vals[j] - d) <= SAME) j++;
    const n = j - i + 1, a = vals[i - 1], b = vals[j], each = (b - a) / n, whole = Math.abs(each - Math.round(each)) < 0.05;
    const run = group && (n >= 3 || (n === 2 && !whole));
    if (run && (!ftin || in16(each) * n === in16(pos(b)) - in16(pos(a)))) {
      out.push({ a, b, n, each, label: n + ' @ ' + (whole && !ftin ? lenText(Math.round(each)) : one(each)) + ' = ' + (ftin ? text(a, b) : whole ? lenText(Math.round(each) * n) : one(b - a)) });
      i = j + 1;
    } else if (run && about) { out.push({ a, b, n, each, label: n + ' @ ' + lenText(each) + '± = ' + text(a, b) }); i = j + 1;
    } else for (const last = run ? j : i; i <= last; i++) out.push({ a: vals[i - 1], b: vals[i], n: 1, each: vals[i] - vals[i - 1], v: pos(vals[i]) - pos(vals[i - 1]), label: text(vals[i - 1], vals[i]) });
  }
  return out;
}

export function spread(at, gap, lo = -Infinity, hi = Infinity) {
  if (!at.length) return [];
  const g = Number.isFinite(hi - lo) && at.length > 1 ? Math.min(gap, (hi - lo) / (at.length - 1)) : gap;
  const groups = [];   // { at: the first one's place, n, sum of (place − its offset) }
  for (const v of at) {
    groups.push({ n: 1, sum: v });
    while (groups.length > 1) {
      const q = groups[groups.length - 1], p = groups[groups.length - 2];
      if (p.sum / p.n + p.n * g <= q.sum / q.n + 1e-9) break;
      groups.pop();
      p.sum += q.sum - q.n * p.n * g; p.n += q.n;
    }
  }
  const out = [];
  for (const q of groups) for (let i = 0; i < q.n; i++) out.push(q.sum / q.n + i * g);
  for (let i = 0; i < out.length; i++) out[i] = Math.max(out[i], lo + i * g);
  for (let i = out.length - 1; i >= 0; i--) out[i] = Math.min(out[i], hi - (out.length - 1 - i) * g);
  return out;
}

/**
 * The running positions of a row: [{ v (where it stands, model mm), text, value (what it measures, 0 at the place they count from), mid? }] and `from`, that
 * place, from the first station. Rounded as the chain is, so the two agree. From the middle each is rounded by itself, to half a millimeter: two holes at
 * the same distance from it say the same, and twice the last one is the chain's total.
 */
function positions(vals, across) {
  const asked = dimStyle().ord, ord = asked === 'end' && across ? 'start' : asked, p = vals.map((v) => Math.round(v - vals[0]));
  if (ord === 'start') return { from: 0, list: vals.map((v, i) => ({ v, text: lenText(p[i]), value: p[i] })) };
  const ftin = dimStyle().units === 'ftin', in16 = (v) => Math.round(v / 25.4 * 16), last = p[p.length - 1], mid = (vals[0] + vals[vals.length - 1]) / 2, zero = in16(last);
  if (ord === 'end') return { from: last, list: vals.map((v, i) => { const d = ftin ? (zero - in16(p[i])) / 16 * 25.4 : last - p[i]; return { v, text: lenText(d), value: Math.round(d) }; }) };
  const off = (v) => (Math.abs(v - mid) <= 0.5 ? 0 : Math.abs(v - mid));   // half a millimeter from it is on it
  const list = vals.map((v) => { const d = Math.round(2 * off(v)) / 2; return { v, text: ftin ? lenText(off(v)) : one(d), value: d }; });
  if (vals.every(off)) list.splice(vals.findIndex((v) => v > mid), 0, { v: mid, text: lenText(0), value: 0, mid: true });
  return { from: last / 2, list };
}

/** What both directions share: which figures fit, and whether the running positions are drawn. */
function plan({ vals, at, ord: asked }) {
  const H = fig(), ord = asked === 'never' ? asked : rowOrd(asked), chain = dimStyle().style !== 'running';
  const segs = (ord === 'never' ? spacings(vals, true, true) : spacings(vals)).map((s) => ({ ...s, p: at(s.a), q: at(s.b), tw: textWidth(s.label, H) }));
  for (const s of segs) s.fits = Math.abs(s.q - s.p) >= s.tw + Math.max(1.4, dimStyle().minGap);
  const last = segs.length - 1;
  segs.forEach((s, i) => { s.out = !s.fits && segs.length > 1 && (i === 0 ? -1 : i === last ? 1 : 0); });   // the first and the last may stand outside the row
  // a repeated space too short for its figure: the figure stands in the space beside it when that one has room to spare
  segs.forEach((s, i) => {
    if (s.n < 2 || s.fits) return;
    const room = (o) => o && o.fits && Math.abs(o.q - o.p) >= o.tw + 2 * (s.tw + 2.4);
    const side = room(segs[i + 1]) ? 1 : room(segs[i - 1]) ? -1 : 0;
    if (side) { s.beside = side; s.out = 0; }
  });
  const tight = segs.some((s) => !s.fits && !s.out && !s.beside);
  return { segs: chain ? segs : [], H, running: vals.length > 2 && (!chain || ord === 'always' || (ord === 'need' && tight)) };
}
const record = (draw, s) => { for (let i = 0; i < s.n; i++) draw.rec(s.n > 1 ? Math.round(s.each) : s.v ?? Number(s.label), s.n > 1 ? { run: s.label } : {}); };

/** Where a figure's middle goes along the line; null = no room for it. */
const place = (s) => (s.fits ? (s.p + s.q) / 2 : s.out || s.beside ? ((s.out || s.beside) < 0 ? s.p - s.tw / 2 - 1.2 : s.q + s.tw / 2 + 1.2) : null);

/** A row under a view: `line` and `from` are paper y, line below from. A draw with begin/end (dim-adjust.js) is told where it starts and ends. */
export function rowH(draw, o) { return tracked(draw, 'h', o, rowH0); }
/** A row beside a view: `line` and `from` are paper x; it grows away from the view, to either side. */
export function rowV(draw, o) { return tracked(draw, 'v', o, rowV0); }
function tracked(draw, dir, o, fn) {
  draw.begin?.(dir, o.from, 'r' + sigOf(o.vals));
  try { return fn(draw, o); } finally { draw.end?.(); }
}

/** Each figure of the chain is a dimension of its own (draw.dimId names it): the pieces at a station belong to the one or two that end there. */
function named(draw, segs) {
  const ids = draw.dimId ? segs.map(() => draw.dimId()) : [];
  const at = (v) => { const d = segs.flatMap((s, k) => (ids[k] && (s.a === v || s.b === v) ? [ids[k]] : [])); return d.length ? { dim: d } : {}; };
  return { ids, at, own: (k) => (ids[k] ? { dim: [ids[k]] } : {}) };
}
/** Is station v under the figure of its own run? → fn(v). `at`: model → paper. */
function underFigure(segs, at) {
  const runs = segs.filter((s) => s.n > 1 && s.fits).map((s) => [place(s) - s.tw / 2 - 0.9, place(s) + s.tw / 2 + 0.9, Math.min(s.p, s.q) + 0.01, Math.max(s.p, s.q) - 0.01]);
  return (v) => runs.some(([a, b, p, q]) => at(v) > a && at(v) < b && at(v) > p && at(v) < q);
}
function rowH0(draw, o) {
  const { vals, at, line: y, from, lo, hi } = o, { P, T } = draw, { segs, running, H } = plan(o), nm = named(draw, segs);
  const under = underFigure(segs, at);
  for (const v of vals) if (under(v)) P([[at(v), y], [at(v), y - 1.5]], { ...THIN, ...nm.at(v) }); else { P([[at(v), from], [at(v), y - 1.5]], { ...THIN, ...nm.at(v) }); P([[at(v) - 0.9, y - 0.9], [at(v) + 0.9, y + 0.9]], { ...TICK, ...nm.at(v) }); }
  if (nm.ids.length) segs.forEach((s, k) => P([[at(s.a), y], [at(s.b), y]], { ...THIN, ...nm.own(k), dimRec: dimRec(nm.ids[k], 'h', from, s.b - s.a, at(s.b) - at(s.a)) }));
  else P([[at(vals[0]), y], [at(vals[vals.length - 1]), y]], THIN);
  segs.forEach((s, k) => {
    record(draw, s);
    const c = place(s);
    if (c !== null) T(s.label, c, y + 0.8, H, { align: 'center', ...nm.own(k) });
  });
  if (!running) return y - 1.5;
  const { from: zero, list } = positions(vals, o.ord === 'need'), text = list.map((q) => q.text);
  if (!segs.length) for (const q of list) if (q.value) draw.rec(q.value, { from: zero });   // positions only: they are what is dimensioned
  const xs = spread(list.map((q) => at(q.v)), gapOf(), lo, hi), a = far(3.7), b = far(4.2);
  list.forEach(({ v, mid }, i) => { if (mid) P([[at(v), y], [at(v), y - 1.5]], MIDDLE); P([[at(v), y - 1.5], [xs[i], y - a]], THIN); T(text[i], xs[i] + far(0.8), y - b, H, { align: 'right', rot: Math.PI / 2 }); });
  return y - b - Math.max(...text.map((s) => textWidth(s, H)));
}

function rowV0(draw, o) {
  const { vals, at, line: x, from, lo, hi } = o, { P, T } = draw, { segs, running, H } = plan(o), sg = x < from ? -1 : 1, nm = named(draw, segs), under = underFigure(segs, at);   // the figures are on the left of the line, whichever side the row is on
  for (const v of vals) if (under(v)) P([[sg < 0 ? from : x, at(v)], [sg < 0 ? x : x + 1.5, at(v)]], { ...THIN, ...nm.at(v) }); else { P([[from, at(v)], [x + sg * 1.5, at(v)]], { ...THIN, ...nm.at(v) }); P([[x - 0.9, at(v) - 0.9], [x + 0.9, at(v) + 0.9]], { ...TICK, ...nm.at(v) }); }
  if (nm.ids.length) segs.forEach((s, k) => P([[x, at(s.a)], [x, at(s.b)]], { ...THIN, ...nm.own(k), dimRec: dimRec(nm.ids[k], 'v', from, s.b - s.a, at(s.b) - at(s.a)) }));
  else P([[x, at(vals[0])], [x, at(vals[vals.length - 1])]], THIN);
  segs.forEach((s, k) => {
    record(draw, s);
    const c = place(s);
    if (c !== null) T(s.label, x - 0.8, c, H, { align: 'center', rot: Math.PI / 2, ...nm.own(k) });
  });
  if (!running) return x + sg * 1.5;
  const { from: zero, list } = positions(vals, o.ord === 'need'), text = list.map((q) => q.text);
  if (!segs.length) for (const q of list) if (q.value) draw.rec(q.value, { from: zero });
  const ys = spread(list.map((q) => at(q.v)), gapOf(), lo, hi), a = far(3.7), b = far(4.2);
  // the middle's mark starts clear of the chain's figure, which stands to the left of the line
  list.forEach(({ v, mid }, i) => { const from = mid && sg < 0 ? Math.min(a, 1.1 + H) : 1.5; if (mid && sg > 0) P([[x, at(v)], [x + 1.5, at(v)]], MIDDLE); P([[x + sg * from, at(v)], [x + sg * a, ys[i]]], mid && sg < 0 ? MIDDLE : THIN); T(text[i], x + sg * b, ys[i] - far(0.8), H, { align: sg < 0 ? 'right' : 'left' }); });
  return x + sg * (b + Math.max(...text.map((s) => textWidth(s, H))));
}

/**
 * The places of a plate's holes where its two ends have other rows (a plate through a column, for a beam each side), measured along `to` for the two groups
 * apart along `by` ('x' or 'y'; span: the plate's size that way): [the first end's, the other's], so that one end's rows are not read into the other's. Null
 * when the rows are the same at both, or one end's are among the other's.
 */
export function twoEnds(holes, by, to, span, uniq) {
  const at = uniq(holes.map((h) => h[by])); let cut = 0;
  at.forEach((v, i) => { if (i && v - at[i - 1] > (cut ? at[cut] - at[cut - 1] : 0) + 1) cut = i; });
  if (!cut || at[cut] - at[cut - 1] <= span / 4) return null;
  const mid = (at[cut - 1] + at[cut]) / 2, of = (low) => uniq(holes.filter((h) => (h[by] < mid) === low).map((h) => h[to])), a = of(true), b = of(false), has = (l, v) => l.some((q) => Math.abs(v - q) < 0.6);
  if (a.length < 2 || b.length < 2) return null;   // a row at a slope (a brace's bolts), not a pattern at each end
  return a.some((v) => !has(b, v)) && b.some((v) => !has(a, v)) ? [a, b] : null;
}
