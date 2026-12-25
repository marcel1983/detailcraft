#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-bar4-cutting.mjs — reinforcing bars cut from the lengths they are sold in (app/bar-cutting.js): the cases worked out by hand, that a plan never buys more than each bar from a length of
 * its own nor less than the bars themselves, that nothing is cut twice or lost, and that nest.js lays its bars as it did before it was made faster. Made-up bars only.
 *   Run: node bin/test-detailcraft-bar4-cutting.mjs
 */
import { connKit } from '../lib/conn-kit.mjs';
const K = await connKit('bar4-cutting'), { ok, same, near, load } = K;
const C = await load('bar-cutting.js'), N = await load('nest.js'), R = await load('rebar.js'), Rd = await load('rc-detail.js');
const row = (mark, length, count, more = {}) => ({ mark, bar: '#4', shape: 'S', dims: { A: length }, length, count, mass: R.BARS.get('#4').mass, grade: 'fy 420', ...more }), S = (stock, more = {}) => ({ stock: Array.isArray(stock) ? { '*': stock } : stock, kerf: 0, extra: 0, keep: 500, ...more });
const plan = (rows, s) => C.barCutting(rows, s), buys = (g) => Object.fromEntries(g.stock);

{ // by hand, no width lost
  const a = plan([row('4B1', 2900, 10)], S([6000, 9000, 12000])).groups[0]; same(buys(a), { 12000: 2, 6000: 1 }, 'ten of 2900: two of 12 m and one of 6 m'); same(a.bought, 30000, '30 m'); near(a.waste, 1 / 30, 1e-9, '3.33 %'); near(a.kg, 30 * 0.668 * 1.48816394, 1e-6, '30 m of #4');
  same(a.patterns.map((p) => [p.n, p.stock, p.cuts.map((c) => [c.n, c.mark, c.length]), p.rest]), [[2, 12000, [[4, '4B1', 2900]], 400], [1, 6000, [[2, '4B1', 2900]], 200]], 'how each is cut'); same(a.rests, [], 'nothing worth keeping');
  const b = plan([row('4B1', 2900, 10)], S([9000])).groups[0]; same([buys(b), b.bought], [{ 9000: 4 }, 36000], 'from 9 m alone: four'); near(b.waste, 7 / 36, 1e-9, '19.44 %'); same(b.rests, [[6100, 1]], 'the rest of the last one is kept');
  const c = plan([row('4B1', 2900, 5)], S([6000, 9000, 12000])).groups[0]; same([buys(c), c.bought], [{ 9000: 1, 6000: 1 }, 15000], 'five of them: one of 9 m and one of 6 m, not 18 m'); near(c.waste, 0.5 / 15, 1e-9, '3.33 %');
  const d = plan([row('4B9', 12100, 1), row('4B1', 6000, 2)], S([12000])); same([d.groups[0].tooLong, d.groups[0].bought, d.groups[0].pieces], [['4B9'], 12000, 2], 'one of 12100 is in no plan and is named'); same(plan([row('4B9', 12100, 1)], S([12000])).groups.map((g) => [g.bars, g.bought, g.waste, g.tooLong]), [[0, 0, 0, ['4B9']]], 'nothing is bought for it');
  // a long one and two short ones, 4 m and 12 m sold: 12 + 4 + 4 and not 24
  same(plan([row('a', 11000, 1), row('b', 3500, 2)], S([4000, 12000])).groups[0].bought, 20000, 'short ones from their own length');
}
{ // the width of a cut, what is added to each, sizes and steels apart, a size with lengths of its own
  same(plan([row('a', 3000, 4)], S([12000])).groups[0].bars, 1, 'four of 3 m in 12 m'); same(plan([row('a', 3000, 4)], S([12000], { kerf: 3 })).groups[0].bars, 2, 'not with 3 mm lost at each cut'); same(plan([row('a', 2999, 4)], S([12000], { kerf: 1.3 })).groups[0].bars, 1, 'the last cut needs none of its own');
  const e = plan([row('a', 2980, 4)], S([12000], { extra: 20 })).groups[0]; same([e.bars, e.patterns[0].cuts[0].length, e.used], [1, 3000, 12000], 'with 20 mm more each'); same(plan([row('a', 12000, 1)], S([12000], { extra: 20 })).groups[0].tooLong, ['a'], 'and then one of the full length does not fit');
  same(plan([row('a', 8999.6, 1), row('b', 3000.4, 3)], S([9000])).groups[0].bars, 2, 'a length is what the list says, to the millimetre');
  const p = plan([row('a', 5000, 1), row('b', 5000, 1, { grade: 'fy 550' }), row('c', 5000, 1, { bar: '#8', mass: 3.973 }), row('d', 4000, 1, { grade: '' })], S({ '*': [6000], '#8': [12000] }));
  same(p.groups.map((g) => [g.bar, g.grade, buys(g)]), [['#4', '', { 6000: 1 }], ['#4', 'fy 420', { 6000: 1 }], ['#4', 'fy 550', { 6000: 1 }], ['#8', 'fy 420', { 12000: 1 }]], 'each size and steel by itself'); same([p.totals.bars, p.totals.bought], [4, 30000], 'all together');
  same([plan([row('z', 0, 2), row('a', 100, 0)], S([6000])).left, plan([], S([6000])).groups], [['z'], []], 'no length to cut: said apart; nothing: no plan'); same(plan([row('a', 5500, 2)], S([6000], { keep: 0 })).groups[0].rests, [[500, 2]], 'every rest kept'); same(plan([row('a', 6000, 2)], S([6000], { keep: 0 })).groups[0].rests, [], 'but not a rest of nothing');
  const s = Rd.cleanSettingsRc({ stock: 9000 }); same(C.cutSettings(s), { stock: { '*': [9000] }, kerf: 0, extra: 0, keep: 500, said: false }, 'nobody said what is sold'); same(C.cutSettings(Rd.cleanSettingsRc({ stock: 9000, barStock: { '#8': [12000] }, barCut: { kerf: 2 } })), { stock: { '*': [9000], '#8': [12000] }, kerf: 2, extra: 0, keep: 500, said: true }, 'what the project says');
}
let seed = 7; const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648), int = (a, b) => a + Math.floor(rnd() * (b - a + 1));
{ // many plans: never worse than each bar from its own length, nothing lost, every stock bar holds what is cut from it
  let bad = [], better = 0;
  for (let k = 0; k < 400; k++) {
    const sold = [...new Set(Array.from({ length: int(1, 6) }, () => int(6, 36) * 500))].sort((a, b) => a - b), kerf = [0, 0, 3, 5][int(0, 3)], keep = int(0, 3) * 500, rows = Array.from({ length: int(1, 9) }, (_, i) => row('m' + i, int(300, 14000), int(1, 30))), g = plan(rows, S(sold, { kerf, keep })).groups[0];
    const fit = rows.filter((r) => r.length <= sold.at(-1)), own = fit.reduce((s, r) => s + r.count * sold.find((v) => r.length <= v), 0), cut = new Map(); if (g.bought < own) better++;
    for (const p of g.patterns) { const w = p.cuts.reduce((s, c) => s + c.length * c.n, 0), n = p.cuts.reduce((s, c) => s + c.n, 0); if (!sold.includes(p.stock) || w + kerf * (n - 1) > p.stock + 1e-6 || Math.abs(Math.max(0, p.stock - w - kerf * n) - p.rest) > 0.06 || p.keep !== (p.rest > 0 && p.rest >= keep)) bad.push(['holds', k]); for (const c of p.cuts) cut.set(c.mark, (cut.get(c.mark) || 0) + c.n * p.n); }
    if (g.bought > own) bad.push(['worse', k, g.bought, own]); if (g.bought < g.used) bad.push(['less', k]); if (JSON.stringify(fit.map((r) => cut.get(r.mark))) !== JSON.stringify(fit.map((r) => r.count))) bad.push(['count', k]);
    if (JSON.stringify([...g.tooLong].sort()) !== JSON.stringify(rows.filter((r) => r.length > sold.at(-1)).map((r) => r.mark).sort())) bad.push(['long', k]); if (g.stock.reduce((s, [l, n]) => s + l * n, 0) !== g.bought || g.patterns.reduce((s, p) => s + p.n, 0) !== g.bars) bad.push(['sum', k]);
  }
  same(bad.slice(0, 4), [], '400 plans'); ok(better > 200, 'and mostly better: ' + better);
}
{ // the cut list of the steel: the same bars, cut for cut, as laid one by one
  const slow = (items, stock, kerf, trim) => { const max = Math.max(...stock), bars = []; for (const it of [...items].sort((a, b) => b.length - a.length || a.mark.localeCompare(b.mark, 'en', { numeric: true }))) { if (N.barNeed([it.length], kerf, trim) - kerf > max) continue; let b = bars.find((x) => N.barNeed([...x.map((c) => c.length), it.length], kerf, trim) <= max + kerf); if (!b) bars.push(b = []); b.push(it); } return bars; };
  let diff = 0; for (let k = 0; k < 150; k++) { const kerf = [0, 3, 2.5][int(0, 2)], trim = [0, 25][int(0, 1)], stock = [6000, 12000], p = Array.from({ length: int(1, 12) }, (_, i) => ({ mark: 'p' + int(1, 30), profile: 'W8X10', material: 'A992', length: int(3000, 130000) / 10, count: int(1, 6) })); const items = p.flatMap((x) => Array.from({ length: x.count }, () => ({ mark: x.mark, length: x.length })));
    if (JSON.stringify(N.nestBars(p, { stock, kerf, trim }).groups[0].bars.map((b) => b.cuts)) !== JSON.stringify(slow(items, stock, kerf, trim))) diff++; } same(diff, 0, 'as before');
  const many = Array.from({ length: 200 }, (_, i) => row('m' + i, 700 + i * 37, 200)), t0 = Date.now(), g = plan(many, S([6000, 9000, 12000])).groups[0], ms = Date.now() - t0; same(g.pieces, 40000, 'forty thousand bars'); ok(ms < 20000, 'in ' + ms + ' ms'); console.log('  40000 bars, 7 choices: ' + ms + ' ms, waste ' + (g.waste * 100).toFixed(2) + ' %, ' + g.patterns.length + ' patterns');
}
K.done();
