/* SPDX-License-Identifier: Apache-2.0 */
/**
 * bar-cutting.js — reinforcing bars cut from the lengths they are sold in: how many of each length to buy, what is cut from each, what is left. No DOM. mm, kg. The bars are laid on the stock by nest.js.
 *
 *   cutSettings(settings) → { stock: { '*': [mm], '#8': [mm] }, kerf, extra, keep, said }       settings: those of the concrete (rc/bar-settings.js barStock, barCut). said: false when nobody gave
 *                           the lengths sold: the longest bar of the project stands for them
 *   barPieces(rows, extra) → { pieces, left }      rows of the schedule; a piece is as long as the list says, to the millimetre, and `extra` more. left: rows with no length to cut
 *   sizesOf(pieces) → [[piece]]                    those of one size and steel together: each is bought and cut by itself
 *   overMost(pieces) → how many bars there are when that is more than one plan takes (MOST_BARS), else 0       ask it first: a file says any number it likes, and the bars are laid one by one
 *   cutSize(pieces, S) → group                     one of them        cutSteps(pieces, S): the same as a generator that stops after every choice of lengths it tried and returns the group
 *   barCutting(rows, S) → { groups, left, totals }           all of them at once
 *   group = { bar, grade, stock: [[length, bars to buy]], bars, pieces, bought, used, kept, waste (0–1), kg, patterns: [{ n, stock, cuts: [{ mark, length, n }], rest, keep }], rests: [[length, n]], tooLong: [mark] }
 *
 * The plan of a size is the one that buys the fewest metres among: the bars laid on the longest length sold and each stock bar then taken as short as its cuts allow, tried with every choice of the lengths
 * sold (with more than five of them: with all and with each alone); in each of them a stock bar is given up where its pieces cut one by one, each from the shortest length that takes it, buy less. So it never
 * buys more than cutting each bar from a length of its own. Of two that buy the same, the one with fewer bars. It is a good plan; nobody has proved that there is none better, and the screen says so.
 * A bar longer than every length sold is in no plan: it is named. No lap is made up for it.
 */
import { nestBars, stockFor } from './nest.js';
import { barOf } from './rc-detail.js';
import { CUT_USUAL } from './rc/bar-settings.js';

const sum = (l) => l.reduce((a, b) => a + b, 0), inSizes = (a, b) => a.localeCompare(b, 'en', { numeric: true });
export const MOST_SETS = 5, MOST_BARS = 200000;
export const overMost = (pieces) => { const n = sum(pieces.map((p) => p.count)); return n > MOST_BARS ? n : 0; };

export function cutSettings(s) {
  const by = s.barStock || {};
  return { stock: { '*': [s.stock], ...by }, ...CUT_USUAL, ...(s.barCut || {}), said: !!s.barStock };
}
export function barPieces(rows, extra = 0) {
  const pieces = [], left = [];
  for (const r of rows) if (r.count > 0) { if (r.length > 0.5) pieces.push({ mark: r.mark, profile: r.bar, material: r.grade || '', length: Math.round(r.length) + extra, count: r.count, mass: r.mass }); else left.push(r.mark); }
  return { pieces, left };
}
export function sizesOf(pieces) {
  const by = new Map(); for (const p of pieces) { const k = p.profile + '|' + p.material.toUpperCase(); (by.get(k) || by.set(k, []).get(k)).push(p); }
  return [...by.values()].sort((a, b) => inSizes(a[0].profile, b[0].profile) || inSizes(a[0].material, b[0].material));
}
/** The choices of lengths to try. */
function choices(lengths) {
  if (lengths.length > MOST_SETS) return [lengths, ...lengths.map((v) => [v])];
  return Array.from({ length: 2 ** lengths.length - 1 }, (_, i) => lengths.filter((_, k) => (i + 1) >> k & 1));
}

export function cutSize(pieces, S) { const run = cutSteps(pieces, S); for (;;) { const r = run.next(); if (r.done) return r.value; } }
export function* cutSteps(pieces, S) {
  const { profile: bar, material: grade } = pieces[0], lengths = [...new Set(stockFor(S.stock, bar))].filter((v) => v > 0).sort((a, b) => a - b), max = lengths.at(-1) || 0;
  const fit = pieces.filter((p) => p.length <= max), tooLong = pieces.filter((p) => p.length > max).map((p) => p.mark), longest = Math.max(0, ...fit.map((p) => p.length)), own = (v) => lengths.find((l) => v <= l);
  let best = null;
  if (fit.length) for (const set of choices(lengths)) {
    if (set.at(-1) < longest) continue;
    const bars = [];
    for (const b of nestBars(fit, { stock: set, kerf: S.kerf, keep: 0 }).groups[0].bars) {
      const alone = b.cuts.map((c) => own(c.length)); if (b.cuts.length > 1 && sum(alone) < b.stock) b.cuts.forEach((c, i) => bars.push({ stock: alone[i], cuts: [c] })); else bars.push(b);
    }
    const bought = sum(bars.map((b) => b.stock)); if (!best || bought < best.bought || (bought === best.bought && bars.length < best.bars.length)) best = { bars, bought };
    yield;
  }
  return grouped({ bar, grade, mass: pieces[0].mass ?? barOf(bar)?.mass ?? 0 }, best || { bars: [], bought: 0 }, tooLong, S);
}
/** Equal stock bars, cut alike, as one line. */
function grouped({ bar, grade, mass }, { bars, bought }, tooLong, S) {
  const by = new Map(), stock = new Map(), rests = new Map();
  for (const b of bars) {
    const cuts = new Map(); for (const c of b.cuts) { const k = c.mark + '|' + c.length, x = cuts.get(k); if (x) x.n++; else cuts.set(k, { mark: c.mark, length: c.length, n: 1 }); }
    const l = [...cuts.values()].sort((x, y) => y.length - x.length || inSizes(x.mark, y.mark)), rest = Math.max(0, Math.round((b.stock - sum(b.cuts.map((c) => c.length)) - S.kerf * b.cuts.length) * 10) / 10), keep = rest > 0 && rest >= S.keep, k = b.stock + '|' + l.map((c) => c.n + 'x' + c.mark + ':' + c.length).join('+');   // the last cut takes the saw's width too, unless it ends with the bar
    const p = by.get(k); if (p) p.n++; else by.set(k, { n: 1, stock: b.stock, cuts: l, rest, keep });
    stock.set(b.stock, (stock.get(b.stock) || 0) + 1); if (keep) rests.set(rest, (rests.get(rest) || 0) + 1);
  }
  const used = sum(bars.flatMap((b) => b.cuts.map((c) => c.length))), kept = sum([...rests].map(([v, n]) => v * n));
  return { bar, grade, stock: [...stock].sort((a, b) => b[0] - a[0]), bars: bars.length, pieces: sum(bars.map((b) => b.cuts.length)), bought, used, kept, waste: bought ? 1 - used / bought : 0, kg: bought / 1000 * mass, mass,
    patterns: [...by.values()].sort((a, b) => b.stock - a.stock || a.rest - b.rest || b.n - a.n), rests: [...rests].sort((a, b) => b[0] - a[0]), tooLong: [...new Set(tooLong)] };
}
export function barCutting(rows, S) {
  const { pieces, left } = barPieces(rows, S.extra); if (overMost(pieces)) throw new RangeError('too many bars'); return planOf(sizesOf(pieces).map((l) => cutSize(l, S)), left);
}
export function planOf(groups, left = []) {
  const of = (k) => sum(groups.map((g) => g[k])), bought = of('bought'), used = of('used');
  return { groups, left, totals: { bars: of('bars'), pieces: of('pieces'), bought, used, kept: of('kept'), kg: of('kg'), waste: bought ? 1 - used / bought : 0 } };
}
