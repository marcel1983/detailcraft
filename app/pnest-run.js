/* SPDX-License-Identifier: Apache-2.0 */
/**
 * pnest-run.js — flat pieces laid on sheets: which sheets, in which order the pieces go on, and the best of many tries (pnest-fill.js fills one). No DOM. Millimeters.
 *
 *   layOut(job, { progress, stop, now }) → { sheets: [{ g, src, items: [{ k, x, y, a, fix? }] }], left: [{ k, n, why, … }], info: [{ g, tries, simple, best, why? }], slow }
 *     job = { set, groups: [{ parts: [{ k, n }], stock: [{ L, W, out?, open?, have, buy, price }], held: [{ src | sheet, items }] }], shapes }
 *       shapes   [{ o, i, h, along? (must lie along the sheet), any? }]       held: sheets that keep the pieces the person fixed; src: the stock's place in the list
 *       set      { kerf, web, edge, turn, holes, min: [long, short], steps, effort: 1 | 2 | 3, seconds }
 *     left.why   'none' no such stock · 'size' { L, W, max } larger than every sheet · 'turn' it would fit if it could be turned · 'out' the sheets on hand are used up and none may be bought
 *   gapOf(set), edgeOf(set)  the distances asked: two cuts and the steel between them; the edge margin and one cut (a margin of 0 uses the sheet's own edge)
 *
 * Effort is counted in work done, not in time, so the same job gives the same answer on any computer. Only the time limit can end it sooner; then `slow` is true. One of the answers compared is always a
 * layout by boxes, so the result is never behind it.
 */
import { makeFiller, RULES } from './pnest-fill.js';
import { restOf } from './pnest-rest.js';
import { loopArea } from './plate.js';
import { anglesOf, placed } from './pnest-geo.js';

export const gapOf = (s) => 2 * s.kerf + s.web;
export const edgeOf = (s) => (s.edge > 0 ? s.edge + s.kerf : 0);
export const EFFORT = Object.freeze({ 1: 4e6, 2: 8e7, 3: 6e8 });
const DONE = Symbol('done');

/** Chance numbers that are the same every time. */
function dice(seed) { let s = seed >>> 0; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const areaOf = (s) => Math.abs(loopArea(s.o)) - (s.i || []).reduce((n, l) => n + Math.abs(loopArea(l)), 0);
export const sheetArea = (q) => (q.out ? Math.abs(loopArea(q.out)) - (q.open || []).reduce((n, l) => n + Math.abs(loopArea(l)), 0) : q.L * q.W);

export function layOut(job, { progress = () => {}, stop = () => false, now = () => Date.now() } = {}) {
  const { set, shapes, groups } = job, t0 = now(), end = t0 + 1000 * (set.seconds || 60), sheets = [], left = [], info = [], runs = []; let slow = false;
  const share = groups.map((g) => g.parts.reduce((n, p) => n + p.n, 0)), all = share.reduce((a, b) => a + b, 0) || 1;
  groups.forEach((g, gi) => {
    // the time left is shared by the groups still to do, by how many pieces they have
    const rest = share.slice(gi).reduce((a, b) => a + b, 0) || 1, until = now() + Math.max(300, (end - now()) * share[gi] / rest);
    const go = (till, tell) => oneGroup({ shapes, set, ...g }, { budget: EFFORT[set.effort] || EFFORT[2], late: () => now() > till, stop, tell }), t1 = now(); runs.push({ r: go(until, (part, best) => progress({ part: (share.slice(0, gi).reduce((a, b) => a + b, 0) + share[gi] * part) / all, group: gi, sheets: best })), go, took: now() - t1 });
  });
  // a group whose share of the time was too short is done again with what the others left over, while that is clearly more than it had
  for (const q of runs) if (q.r.slow && !stop() && end - now() > 1.3 * q.took + 50) q.r = q.go(end, () => {});
  runs.forEach(({ r }, gi) => {
    slow ||= r.slow; for (const s of r.sheets) sheets.push({ g: gi, ...s }); for (const q of r.left) left.push({ g: gi, ...q }); info.push({ g: gi, ...r.info });
  });
  return { sheets, left, info, slow };
}

function oneGroup({ shapes, set, parts, stock, held = [] }, { budget, late, stop, tell }) {
  const gap = gapOf(set), edge = edgeOf(set), ks = parts.map((p) => p.k), S = ks.map((k) => shapes[k]), want = parts.map((p) => p.n), A = S.map(areaOf), local = new Map(ks.map((k, i) => [k, i]));
  const heldItems = held.map((h) => h.items.map((q) => { if (!local.has(q.k)) { local.set(q.k, S.length); S.push(shapes[q.k]); ks.push(q.k); want.push(0); A.push(areaOf(shapes[q.k])); } return { ...q, k: local.get(q.k), fix: true }; }));
  const angles = S.map((s) => anglesOf(s, set.turn, s.along)), F = makeFiller({ shapes: S, angles, gap, edge, holes: set.holes }), left = [];
  if (!S.length) return { sheets: [], left, slow: false, info: { tries: 0 } };
  // what fits nowhere is said first
  const open = stock.map((q, i) => ({ q, i })).filter(({ q }) => q.have > 0 || q.buy), places = [...open.map(({ q }) => q), ...held.map((h) => h.sheet || stock[h.src])], fitsOn = S.map((s, k) => places.map((q) => want[k] > 0 && F.fits(k, q)));
  S.forEach((s, k) => {
    if (!want[k]) return; if (fitsOn[k].some(Boolean)) return;
    if (set.turn === 'any' && !s.along) { const more = Array.from({ length: 180 }, (_, i) => i).filter((a) => a % 90), a = more.find((x) => places.some((q) => F.fits(k, q, [x]))); if (a !== undefined) { angles[k].push(a, a + 180); places.forEach((q, i) => { fitsOn[k][i] = F.fits(k, q); }); return; } }
    const b = F.box(k, 0), size = { L: Math.max(b.x1 - b.x0, b.y1 - b.y0), W: Math.min(b.x1 - b.x0, b.y1 - b.y0) }, any = stock.length > 0, turned = places.some((q) => F.fits(k, q, [0, 90]));
    const big = [...stock].filter((q) => !q.out).sort((a, c) => c.L * c.W - a.L * a.W)[0] || stock[0]; left.push({ k: ks[k], n: want[k], why: !any ? 'none' : turned ? 'turn' : !open.length ? 'out' : 'size', ...size, ...(big ? { max: [Math.max(big.L, big.W), Math.min(big.L, big.W)] } : {}) }); want[k] = 0;
  });
  const total = want.reduce((a, b) => a + b, 0), priced = open.filter(({ q }) => q.buy && !q.have).every(({ q }) => q.price > 0) && open.some(({ q }) => q.price > 0), costOf = (q) => (priced && q.price > 0 ? q.price : sheetArea(q));
  if (!total) return { sheets: held.map((h, i) => ({ src: h.src, sheet: h.sheet, held: i, items: h.items.map((q) => ({ ...q, fix: true })) })), left, slow: false, info: { tries: 0 } };

  const needs = angles.some((l) => !l.some((a) => a % 90 === 0)) || fitsOn.some((l, k) => want[k] > 0 && l.some(Boolean) && !places.some((q) => F.fits(k, q, angles[k].filter((a) => a % 90 === 0)))), any = angles.some((l) => l.some((a) => a % 90));   // a piece that only goes on aslant
  let work = 0, tries = 0, best = null, simple = null, ended = false; const seeds = [[1, 0], [1, 1], [2, 0], [2, 1], [1, 2], [3, 0], [1, 4], [2, 2], [4, 3], [3, 4]];
  const size = S.map((s, k) => { const b = F.box(k, 0); return [b.x1 - b.x0, b.y1 - b.y0]; }), keys = { 1: (k) => A[k], 2: (k) => Math.max(...size[k]), 3: (k) => Math.min(...size[k]), 4: (k) => size[k][0] * size[k][1] };
  const live = S.map((_, k) => k).filter((k) => want[k] > 0), sorted = (f) => [...live].sort((a, b) => f(b) - f(a) || a - b), limit = budget; let ticks = 0;
  const spend = (n) => { work += n; if (++ticks % 256 === 0 && (stop() || late())) { ended = true; if (best) throw DONE; if (stop()) throw DONE; } };

  /** Everything laid out once: → { sheets, count (what is left) } */
  function once(order, rule, { square = false, quarter = false, roll = null } = {}) {
    const count = [...want], out = [], have = stock.map((q) => q.have || 0), o = { square, quarter: quarter && !needs, spend };
    held.forEach((h, i) => { const got = F.fill(h.sheet || stock[h.src], count, order, rule, { ...o, fixed: heldItems[i] }); out.push({ src: h.src, sheet: h.sheet, held: i, items: [...heldItems[i], ...got] }); });
    const areaIn = (items) => items.reduce((n, q) => n + A[q.k], 0);
    for (const tier of ['rest', 'have', 'buy']) for (;;) {
      if (!count.some((n) => n > 0)) break; let pick = null; const from = open.filter(({ q, i }) => (tier === 'rest' ? !!q.rest && have[i] > 0 : tier === 'have' ? !q.rest && have[i] > 0 : q.buy)); const list = [];
      const same = new Set(); for (const { q, i } of from) { const id = JSON.stringify([q.L, q.W, q.out, q.open, costOf(q)]); if (same.has(id)) continue; same.add(id); const c = [...count], got = F.fill(q, c, order, rule, o); if (got.length) list.push({ i, got, c, v: areaIn(got) / costOf(q), whole: !c.some((n) => n > 0) }); }
      list.sort((a, b) => b.v - a.v || costOf(stock[a.i]) - costOf(stock[b.i]) || a.i - b.i); pick = roll && list.length > 1 && roll() < 0.3 ? list[Math.floor(roll() * list.length)] : list[0]; if (!pick) break;
      pick.c.forEach((n, k) => { count[k] = n; }); if (tier !== 'buy') have[pick.i]--; out.push({ src: pick.i, bought: tier === 'buy', items: pick.got });
    }
    return { sheets: out, count };
  }
  /** Less is better, one after the other: steel that found no sheet, what must be bought, all the steel used, and less what can be kept. */
  function judge(r) {
    const miss = r.count.reduce((n, c, k) => n + c * A[k], 0), cost = r.sheets.reduce((n, s) => n + (s.bought ? costOf(stock[s.src]) : 0), 0), used = r.sheets.reduce((n, s) => n + sheetArea(s.sheet || stock[s.src]), 0), head = [miss, cost, used];
    if (best) for (let i = 0; i < 3; i++) { const d = head[i] - best.score[i]; if (d < -1e-6 * (1 + Math.abs(best.score[i]))) break; if (d > 1e-6 * (1 + Math.abs(best.score[i]))) return [...head, 0]; }
    const kept = r.sheets.reduce((n, s) => n + restOf(s.sheet || stock[s.src], s.items.map((q) => placed(S[q.k], q)), { clear: Math.max(set.kerf, 1), min: set.min, steps: set.steps }).reduce((m, x) => m + x.area * Math.sqrt(x.area), 0), 0); return [...head, -kept];
  }
  const better = (a, b) => { for (let i = 0; i < a.length; i++) { const e = 1e-6 * (1 + Math.abs(b[i])); if (a[i] < b[i] - e) return true; if (a[i] > b[i] + e) return false; } return false; };
  const attempt = (order, rule, o) => { const r = once(order, rule, o); r.score = judge(r); tries++; if (o?.square) simple = r.score; if (!best || better(r.score, best.score)) { best = { ...r, order, rule }; return true; } return false; };
  try {
    attempt(sorted(keys[1]), 0, { square: true, quarter: true });
    for (const [i, rule] of seeds) { if (work > limit && tries > 1) break; attempt(sorted(keys[i]), rule, { quarter: true }); if (any) attempt(sorted(keys[i]), rule); tell(Math.min(1, work / limit), best.sheets.length); }
    const roll = dice(20260 + total * 7 + live.length); let idle = 0; const most = live.length === 1 ? 40 : 400;
    while (work < limit && idle < most) {
      const w = roll(), order = w < 0.45 ? swap([...best.order], roll) : sorted(((f, m) => (k) => m.get(k) * f(k))(keys[1 + Math.floor(roll() * 4)], new Map(live.map((k) => [k, 0.6 + 0.8 * roll()]))));
      idle = attempt(order, w < 0.3 ? best.rule : Math.floor(roll() * RULES.length), { roll, quarter: any && roll() < 0.5 }) ? 0 : idle + 1; if (tries % 4 === 0) tell(Math.min(1, work / limit), best.sheets.length);
    }
  } catch (e) { if (e !== DONE) throw e; }
  if (!best) return { sheets: [], left, slow: true, info: { tries: 0 } };
  best.count.forEach((n, k) => { if (n > 0) left.push({ k: ks[k], n, why: 'out' }); });
  return { sheets: best.sheets.map((s) => ({ ...s, items: s.items.map((q) => ({ ...q, k: ks[q.k] })) })), left, slow: ended, info: { tries, simple, best: best.score } };
}
function swap(l, roll) { if (l.length < 2) return l; for (let n = 1 + Math.floor(roll() * 3); n > 0; n--) { const i = Math.floor(roll() * l.length), j = Math.floor(roll() * l.length); l.splice(j, 0, l.splice(i, 1)[0]); } return l; }
