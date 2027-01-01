#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-confined.mjs — confined walls (mas/confined.js): where castillos and dalas go, the pieces between them, ties and laps, what the norm asks (codes/ntcm-2023.js), crossings. The numbers were worked out by hand. Invented examples only.
 *   node bin/test-detailcraft-confined.mjs [--build dev]
 */
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), arg = (k) => { const i = process.argv.indexOf(k); return i < 0 ? null : process.argv[i + 1]; };
const APP = process.env.DETAILCRAFT_APP || path.join(ROOT, 'public_html/assets/apps/detailcraft', arg('--build') || 'dev'), load = (f) => import(pathToFileURL(path.join(APP, f)).href), I = await load('i18n.js');
I.init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
let pass = 0, fail = 0;
const say = (v) => String(typeof v === 'string' ? v : JSON.stringify(v)).slice(0, 600), ok = (c, m, x = '') => { if (c) pass++; else { fail++; console.log('FAIL ' + m + (x === '' ? '' : ' — ' + say(x))); } };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m, say(a) + ' vs ' + say(b)), near = (a, b, m, d = 1e-6) => ok(Math.abs(a - b) <= d, m, a + ' vs ' + b);
const part = async (name, fn) => { try { await fn(); } catch (e) { ok(false, name + ': ' + String(e.stack).split('\n').slice(0, 4).join(' | ')); } };
const N = await load('codes/ntcm-2023.js'), Re = await load('mas/mas-rec.js'), Co = await load('mas/confined.js'), La = await load('mas/mas-lay.js'), Li = await load('mas/mas-list.js');
const P = { l: 390, h: 190, t: 120 }, WIN = { kind: 'window', at: 2000, sill: 900, w: 1200, h: 1200 };
const W = (o = {}, conf = {}) => { const r = Re.checkMasonry({ no: 1, a: [0, 0], b: [6000, 0], z0: 0, z1: 2700, piece: P, way: 'confined', conf: { class: 'general', ...conf }, ...o }); if (!r.ok) throw new Error(JSON.stringify(r)); return { id: 'i' + (r.w.no || 1), phase: 1, ...r.w }; };
const of = (w, l = [w]) => Co.confinedOf(w, l), xs = (C) => C.ks.map((k) => Math.round(k.x * 100) / 100), chk = (C, id) => C.checks.filter((c) => c.id === id), stat = (C, id) => chk(C, id).map((c) => c.status);

await part('the wall of the paper', () => {
  const w = W(), C = of(w), c = Co.confinedCount(w, [w]), q = Co.confinedQty(w, [w]);
  eq(xs(C), [75, 3000, 5925], 'a castillo at each end and one between'); eq(C.ks.map((k) => k.why), ['end', 'between', 'end'], 'and why'); eq(C.bays.map((b) => b.x1 - b.x0), [2775, 2775], 'two equal clear runs'); eq([C.free, C.limit, C.rows.length], [2400, 3600, 12], 'free height, limit, courses');
  eq([c.whole, c.half, c.pieces, c.cuts], [144, 12, 180, [{ l: 375, h: 190, n: 12 }, { l: 175, h: 190, n: 12 }]], 'pieces'); near(c.m2, 13.32, 'net area'); eq(C.advice, { lower: 5630, upper: 6030 }, 'lengths without cuts');
  const w2 = W({ b: [6030, 0] }), c2 = Co.confinedCount(w2, [w2]); eq([c2.whole, c2.half, c2.cuts], [156, 24, []], '6030 long: no piece is cut');
  near(q.castillos.m3, 0.1458, 'concrete of castillos'); near(q.dalas.m3, 0.1998, 'of dalas'); near(q.m3, 0.3456, 'together'); near(q.castillos.form, 3.078, 'forms of castillos'); near(q.form, 6.408, 'forms'); eq(q.rows.map((r) => [r.type, r.n, r.size]), [['K-1', 3, [150, 120]], ['D-1', 2, [150, 120]]], 'by type');
  eq(C.ks.map((k) => k.ties.length), [22, 22, 22], 'ties of a castillo'); eq(C.ks[0].ties.slice(0, 7), [75, 200, 275, 350, 425, 500, 575], 'from the bottom'); eq(C.ks[0].ties.slice(-7), [2125, 2200, 2275, 2350, 2425, 2500, 2625], 'to the top'); eq(C.ks[0].zones.map((z) => [z.why, z.n]), [['dala', 1], ['end', 6], ['mid', 8], ['end', 6], ['dala', 1]], 'by zone'); near(C.ks[0].zones[2].s, 172.222, 'the middle ones', 0.001);
  for (const k of C.ks) eq(k.zones.reduce((s, z) => s + z.n, 0), k.ties.length, 'the zones add up'); eq(C.ds.map((d) => [d.why, d.ties.length, d.spans.length, d.x0, d.x1]), [['floor', 32, 2, 0, 6000], ['roof', 32, 2, 0, 6000]], 'the two dalas');
  ok(C.checks.every((k) => k.status === 'meets' || k.id === 'foot'), 'it meets all', C.checks.filter((k) => k.status !== 'meets')); ok(Object.isFrozen(C) && Object.isFrozen(C.ks[0].zones), 'frozen'); ok(of(w) === C, 'worked out once'); ok(!Object.isFrozen(w), 'the record is not');
});

await part('the rules', () => {
  near(N.leastSteel(20, 420, 120, 150), 171.43, 'least steel', 0.01); near(N.leastSteel(20, 420, 150, 200), 285.71, 'least steel, larger', 0.01); near(N.tieSpacing({ t: 120, hc: 150, Av: 63.34, fy: 210 }), 180, 'ties'); near(N.tieSpacing({ t: 300, hc: 150, Av: 63.34, fy: 210 }), 199.521, 'by their area', 0.001); eq(N.endZone(2400, 150, false), { len: 400, s: 75 }, 'zone at the ends'); eq(N.endZone(2400, 150, true), null, 'none in a small building');
  const d3 = 9.525, d4 = 12.7, L = (db, one) => N.lapOf({ db, fc: 20, fy: 420, c: 15 + 6.35 + db / 2, one }); eq([L(d3, true), L(d4, true), L(d3, false), L(d4, false)], [590, 740, 400, 490], 'laps'); eq([N.mostBar(120), 19.05 <= N.mostBar(120), 22.2 <= N.mostBar(120)], [20, true, false], 'largest bar');
  ok(Object.values(N.RULES).every((r) => ['two', 'one', 'proposal'].includes(r.state) && r.from.length && (r.state !== 'two' || r.from.length > 1)), 'each rule says where it is from'); eq(N.NTCM.official, false, 'not the official text');
  const big = of(W({ piece: { ...P, t: 150 } }, { k: { along: 200 } })); eq(stat(big, 'steel-k'), ['not'], '4 No. 3 in 150 × 200'); const typed = of(W({}, { k: { s: 200 } })); eq(stat(typed, 'tie-k'), ['not'], 'typed 200'); ok(typed.ks[0].zones.find((z) => z.why === 'mid').s > 180, 'and drawn as typed', typed.ks[0].zones);
  eq(of(W({}, { class: 'small' })).ks.map((k) => k.ties.length), [16, 16, 16], 'small building'); eq(stat(of(W({ piece: { ...P, t: 194 } })), 'k-wall'), ['not'], 'thinner than the wall'); eq(stat(of(W({ z1: 3000, piece: { ...P, t: 100 } })), 'slender'), ['not'], 'slender'); eq(stat(of(W({ z1: 3000 })), 'slender'), ['meets'], '22.5');
  eq(xs(of(W({ b: [4250, 0], z1: 3300 }))), [75, 2125, 4175], '4100 apart: one between'); eq(xs(of(W({ b: [4150, 0], z1: 3300 }))), [75, 4075], '4000: none'); eq(stat(of(W({}, { k: { bar: '#7' } })), 'bar-most'), ['not'], 'No. 7'); eq(stat(of(W({}, { class: undefined })), 'no-class'), ['note'], 'nobody gave the class');
  for (const c of of(W({}, { k: { lapAt: 'all' } })).checks) ok(N.RULES[c.id.replace(/-d$/, '')] || N.RULES[c.id] || c.status === 'note', 'a rule for ' + c.id);
});

await part('laps', () => {
  const C = of(W({}, { k: { lapAt: 'all' } })); eq([C.ks[0].ties.length, C.ks[0].laps], [27, [{ z0: 1055, z1: 1645, n: 4 }]], 'all at one place'); eq([stat(C, 'lap-place'), stat(C, 'lap-half')], [['meets'], ['note']], 'in the middle third');
  eq(stat(of(W({}, { k: { lapAt: 'half' } })), 'lap-place'), ['meets'], 'half: 800 of 800'); const h4 = of(W({}, { k: { lapAt: 'half', bar: '#4' } })); eq(stat(h4, 'lap-place'), ['not'], 'half of No. 4: 980'); eq(h4.ks[0].laps.map((l) => l.n), [2, 2], 'two places'); eq(stat(of(W({}, { k: { lapAt: 'all', lap: 400 } })), 'lap-short'), ['not'], 'typed too short');
  const long = of(W({ b: [14000, 0] })); eq(long.ds[0].laps.map((l) => [l.x1 - l.x0, l.n]), [[400, 2], [400, 2]], 'a long dala, two bars at each place'); eq([Co.lapsAlong(11800, 400), Co.lapsAlong(13930, 400), Co.lapsAlong(30000, 400)], [[], [[11800], [5900]], [[11800, 23200], [5900, 17300, 28700]]], 'where its bars end');
});

await part('openings', () => {
  const w = W({ open: [WIN] }), C = of(w), c = Co.confinedCount(w, [w]), q = Co.confinedQty(w, [w]); eq(xs(C), [75, 1925, 3275, 5925], 'a castillo at each jamb'); eq(C.ds.map((d) => [d.id, d.why, d.z0, d.z1, d.spans.reduce((s, r) => s + r.x1 - r.x0, 0)]), [['d@0', 'floor', 0, 150, 5400], ['d@750@2000', 'under', 750, 900, 1200], ['d@2100@2000', 'over', 2100, 2250, 1200], ['d@2550', 'roof', 2550, 2700, 5400]], 'and a dala over and under');
  eq(C.panels.map((p) => [p.x1 - p.x0, p.z1 - p.z0]), [[1700, 2400], [1200, 600], [1200, 300], [2500, 2400]], 'four panels'); near(c.m2, 11.16, 'net'); eq([c.whole, c.half, c.pieces], [116, 13, 164], 'pieces'); near(q.m3, 0.432, 'concrete'); near(q.castillos.form, 4.176, 'forms'); near(q.form, 8.28, 'forms in all'); eq(C.ds.map((d) => d.ties.length), [33, 8, 8, 33], 'ties of the dalas');
  eq(C.openings, [{ i: 0, framed: true, left: 'k@1925', right: 'k@3275', under: 'd@750@2000', over: 'd@2100@2000' }], 'what is round it'); eq(stat(C, 'open-frame'), ['meets'], 'and that it is'); eq(C.advice, null, 'no advice then');
  const roof = of(W({ open: [{ ...WIN, h: 1500 }] })); eq([roof.ds.map((d) => d.z0), roof.panels.length], [[0, 750, 2400, 2550], 3], 'right under the roof dala: no pieces between'); eq(stat(of(W({ open: [{ ...WIN, h: 1550 }] })), 'open-room'), ['not'], '100 left'); const top = of(W({ open: [{ ...WIN, h: 1650 }] })); eq([top.openings[0].over, top.ds.length], ['d@2550', 3], 'the roof dala is the one over it');
  const door = of(W({ open: [{ kind: 'door', at: 2000, sill: 0, w: 1200, h: 2100 }] })); eq([door.ds[0].spans, door.ds[0].runs, stat(door, 'door-dala'), stat(door, 'open-frame')], [[{ x0: 150, x1: 1850 }, { x0: 3350, x1: 5850 }], [{ x0: 0, x1: 2000 }, { x0: 3200, x1: 6000 }], ['note'], ['meets']], 'a door cuts the floor dala');
  const off = of(W({ open: [WIN] }, { off: [1925] })); eq(xs(off), [75, 3275, 5925], 'taken out'); eq(chk(off, 'removed').map((k) => [k.status, k.clause.startsWith('6.2.5.1')]), [['not', true]], 'and said'); eq(stat(of(W({}, { off: [1000] })), 'off-none'), ['note'], 'nothing there to take out'); eq(chk(of(W({}, { off: [75] })), 'removed').map((k) => k.clause), ['6.2.1.1.a'], 'one at an end');
  const o5 = [{ ...WIN, w: 500, h: 500 }]; eq(xs(of(W({ open: o5 }))), [75, 1925, 2575, 5925], '500 × 500, general'); eq(xs(of(W({ open: o5 }, { class: 'small' }))), [75, 3000, 5925], 'and in a small building'); const two = of(W({ open: [{ ...o5[0], at: 800 }, { ...o5[0], at: 1700 }] }, { class: 'small' })); eq(two.openings.map((o) => o.framed), [true, true], 'two small ones in one panel');
  eq(xs(of(W({ b: [5000, 0] }, { at: [1500] }))), [75, 1500, 4925], 'by hand'); eq(stat(of(W({ open: [WIN] }, { at: [2500] })), 'hand-room'), ['note'], 'not in a window'); const lev = of(W({}, { levels: [1350] })); eq([lev.ds.map((d) => d.why), lev.panels.length], [['floor', 'hand', 'roof'], 4], 'one more dala'); eq(of(W({ z1: 6300 })).ds.map((d) => d.why), ['floor', 'mid', 'mid', 'roof'], 'a high wall'); ok(!chk(of(W({ z1: 6300 })), 'd-space').some((k) => k.status !== 'meets'), 'none over 3000 apart');
  eq(stat(of(W({ b: [250, 0] })), 'end-room'), ['not'], 'too short for two'); eq(stat(of(W({ z1: 250 })), 'level-room'), ['not'], 'too low for two');
});

await part('no two bodies in one place', () => {
  const at = [W(), W({ open: [WIN] }), W({ open: [{ kind: 'door', at: 150, sill: 0, w: 900, h: 2100 }, { ...WIN, at: 3000 }] }), W({ b: [11000, 0], z1: 5000, open: [WIN, { ...WIN, at: 6000, sill: 3200 }] }, { at: [4500], levels: [1200] }), W({ b: [9000, 0], open: [{ ...WIN, w: 300, h: 300 }] })];
  for (const [n, w] of at.entries()) {
    const C = of(w), box = [...C.ks.map((k) => [k.x0, k.x1, k.z0, k.z1]), ...C.ds.flatMap((d) => d.spans.map((s) => [s.x0, s.x1, d.z0, d.z1])), ...C.panels.map((p) => [p.x0, p.x1, p.z0, p.z1])], area = (b) => (b[1] - b[0]) * (b[3] - b[2]); let over = 0;
    box.forEach((a, i) => box.slice(i + 1).forEach((b) => { const u = Math.min(a[1], b[1]) - Math.max(a[0], b[0]), v = Math.min(a[3], b[3]) - Math.max(a[2], b[2]); if (u > 0.01 && v > 0.01) over++; })); eq(over, 0, 'wall ' + n + ': nothing overlaps');
    const holes = (w.open || []).reduce((s, o) => s + o.w * o.h, 0), pieces = Co.confinedCount(w, [w]).m2 * 1e6, body = C.ks.reduce((s, k) => s + k.along * k.z1, 0) + C.ds.reduce((s, d) => s + d.spans.reduce((q, r) => q + (r.x1 - r.x0) * d.h, 0), 0); near(pieces + body + holes, C.L * C.H, 'wall ' + n + ': all of it is something', 1); ok(box.every((b) => area(b) > 0), 'wall ' + n + ': sizes');
  }
});

await part('crossings', () => {
  const w1 = W(), w2 = W({ no: 2, b: [0, 4000] }), l = [w1, w2], A = of(w1, l), B = of(w2, l); eq(xs(A), [15, 2970, 5925], 'the corner is of the first'); eq([A.ks[0].x0, A.ks[0].x1], [-60, 90], 'all of it'); eq([xs(B), B.shared.map((s) => [s.x0, s.x1, s.of, s.k])], [[1955, 3925], [[-60, 60, 'i1', 'k@15']]], 'the other has the rest');
  near(Co.confinedQty(w1, l).m3, 0.34776, 'concrete of the first'); near(Co.confinedQty(w2, l).m3, 0.22824, 'of the other: the corner once'); eq([A.crossings, B.crossings], [[{ with: 'i2', kind: 'L', own: true, k: 'k@15', done: true }], [{ with: 'i1', kind: 'L', own: false, k: 'k@0', done: true }]], 'solved'); ok(Co.solved(w1, w2, l), 'and asked so');
  eq([of(w1, [w2, w1]).ks.map((k) => k.x), of(w2, [w2, w1]).ks.map((k) => k.x)], [A.ks.map((k) => k.x), B.ks.map((k) => k.x)], 'the order of the list does not matter'); const w5 = W({ no: 5 }), r = [w5, w2]; eq([of(w2, r).crossings[0].own, of(w5, r).crossings[0].own], [true, false], 'the lower number owns');
  const t = W({ no: 2, a: [3000, 0], b: [3000, 4000] }), T = [w1, t]; eq([of(w1, T).ks[1].x0, of(w1, T).ks[1].x1, of(t, T).bays[0].x0, of(w1, T).crossings[0].kind], [2925, 3075, 60, 'T'], 'a T'); const x = W({ no: 2, a: [3000, -2000], b: [3000, 2000] }); eq(of(w1, [w1, x]).crossings[0].kind, 'X', 'an X');
  const line = W({ no: 2, a: [6000, 0], b: [10000, 0] }), Q = [w1, line]; eq([of(line, Q).bays[0].x0, of(line, Q).ks.length, of(w1, Q).ks.at(-1).with], [0, 2, ['i2']], 'in one line: one castillo between them');
  for (const [o, why] of [[{ b: [700, 3940] }, 'slant'], [{ b: [0, 4000], z1: 3300 }, 'height'], [{ a: [3000, 60], b: [9000, 60] }, 'line']]) { const v = W({ no: 2, ...o }), C = of(w1, [w1, v]); eq([C.crossings.map((c) => [c.done, c.why]), stat(C, 'cross'), xs(C)], [[[false, why]], ['note'], [75, 3000, 5925]], 'not worked out: ' + why); ok(!Co.solved(w1, v, [w1, v]), 'and it stays so'); }
  const { way, conf, ...plain } = w2; eq(of(w1, [w1, plain]).crossings, [], 'a wall of pieces only is none of its business'); eq(Li.masonryProblems({ masonry: [w1, plain] }).filter((p) => p.code === 'mas-corner').length, 1, 'their corner stays open'); eq(Li.masonryProblems({ masonry: l }).filter((p) => p.code === 'mas-corner').length, 0, 'that of two confined ones does not');
  const gone = W({}, { off: [15] }); eq([of(gone, [gone, w2]).crossings[0], of(w2, [gone, w2]).crossings[0].why], [{ with: 'i2', kind: 'L', own: true, k: null, done: false, why: 'removed' }, 'removed'], 'taken out: both are told');
  const far = W({ no: 3, a: [0, 50000], b: [6000, 50000] }), a = [w1, w2, far], F = of(far, a), A1 = of(w1, a), moved = W({ no: 2, a: [3000, 0], b: [3000, 4000] }), b = [w1, moved, far]; ok(of(far, b) === F, 'a wall elsewhere is not worked out again'); ok(of(w1, b) !== A1, 'the one it meets is'); eq(Co.neighbours(w1, a).map((v) => v.id), ['i2'], 'who it hangs on');
  const th = [w1, line, W({ no: 3, a: [6000, 0], b: [6000, 3000] })]; eq(th.map((w) => of(w, th).crossings.every((c) => c.done)), [true, true, true], 'three at one point'); near(th.reduce((s, w) => s + Co.confinedQty(w, th).castillos.n, 0), 6, 'one castillo there');
});

await part('the rest stays as it was', () => {
  const { way, conf, ...plain } = W({ no: 7, a: [0, 9000], b: [2775, 9000] }), alone = [La.countOf(plain), Li.countWalls([plain])], w = W(); Li.countWalls([plain, w]); eq([La.countOf(plain), Li.countWalls([plain])], alone, 'a wall of pieces beside a confined one'); eq([of(w, [w, plain]).crossings, xs(of(w, [w, plain]))], [[], [75, 3000, 5925]], 'and the other way round');
  const [a, b] = Co.splitConf({ k: {}, at: [1000, 4000], off: [3500] }, 3000); eq([a, b], [{ k: {}, at: [1000] }, { k: {}, at: [1000], off: [500] }], 'divided'); eq(Co.frameOf(W({ a: [100, 200], b: [100, 5200], side: undefined, z0: 50, z1: 2750 })).at(1000, 10, 5).map(Math.round), [90, 1200, 55], 'where a point is');
  const left = W({ side: 'left' }); near(Math.abs(Co.frameOf(left).at(0)[1]), 60, 'the centre line of a wall to one side');
});
await part('a castillo taken out at a crossing', () => {
  for (const at of [3000, 2900]) { const a = W({}, { off: [at] }), b = W({ no: 2, a: [at, 0], b: [at, 4000] }), l = [a, b], A = of(a, l), B = of(b, l); eq(xs(A), [75, 5925], at + ': none there'); ok(!A.shared.length && !B.shared.length && B.ks.every((k) => k.x0 > 100), 'nor made by the other wall', xs(B)); eq([stat(A, 'removed'), stat(B, 'removed').length], [['not'], 1], 'both walls say so'); }
  const a = W({}, { off: [3000] }), b = W({ no: 2, a: [3000, 0], b: [3000, 4000] }), c = W({ no: 3, a: [3000, -4000], b: [3000, 0] }), l = [a, b, c], no = (p, q) => p.x1 <= q.x0 + 1 || q.x1 <= p.x0 + 1; for (const w of l) { const C = of(w, l), all = [...C.ks, ...C.shared].sort((p, q) => p.x0 - q.x0); ok(all.every((k, i) => !i || no(all[i - 1], k)), 'three walls at a point: none over another', all.map((k) => [k.x0, k.x1])); }
});

await part('ties that cannot be bent', () => {
  for (const [o, c] of [[{ piece: { ...P, t: 100 } }, { class: 'small', k: { tie: '#4' }, d: { tie: '#4' } }], [{}, { k: { tie: '#4', cover: 24 }, d: { tie: '#4' } }]]) { const C = of(W(o, c)); ok(C.ks.every((k) => !k.ties.length && !k.zones.length) && C.ds.every((d) => !d.ties.length), 'none are said'); eq([stat(C, 'tie-fit'), stat(C, 'tie-fit-d'), chk(C, 'tie-k').length, chk(C, 'tie-d').length], [['not'], ['not'], 0, 0], 'and that is told, not "meets"'); ok(chk(C, 'tie-fit')[0].clause, 'with its clause'); }
});

await part('laps', () => {
  const made = (o, c, all = 'all') => { const k = of(W(o, { ...c, k: { lapAt: all, along: 150, ...c.k } })).ks[0].laps[0]; return k.z1 - k.z0; };
  eq(made({ piece: { ...P, t: 100 } }, { class: 'small', k: { bar: '#4' } }, 'half'), 600, 'half the distance between two bars is less than to the face: 22.3, not 27.7'); eq(made({ piece: { ...P, t: 143 } }, { k: { bar: '#4', n: 6 } }, 'half'), 570, 'six bars: 23.6'); eq(made({}, { k: { bar: '#4' } }, 'half'), 490, 'four bars in 120: to the face, as before');
  for (const [z1, k] of [[700, { bar: '#5', lapAt: 'all' }], [900, { bar: '#8', lapAt: 'all' }], [2700, { lapAt: 'all', lap: 3000 }], [1000, { bar: '#4', lapAt: 'half' }]]) { const C = of(W({ z1 }, { k })); eq([C.ks[0].laps, stat(C, 'lap-place'), stat(C, 'lap-none'), chk(C, 'lap-short').length], [[], ['not'], ['note'], 0], z1 + ': a lap longer than its room is not drawn'); }
  eq(stat(of(W({ b: [30000, 0] }, { d: { lap: 3000 } })), 'lap-dala'), ['not'], 'laps of both halves of a dala at one place'); eq(chk(of(W({ b: [30000, 0] }, { d: { lap: 3000 } })), 'lap-dala')[0].found, 100, 'all of them'); eq(stat(of(W({ b: [30000, 0] })), 'lap-dala'), ['meets'], 'those that come by themselves are apart');
});

await part('deep dalas', () => {
  for (const [h, n] of [[150, 1], [250, 2], [300, 2], [600, 4]]) { const C = of(W({}, { d: { h } })), k = C.ks[0], far = Math.max(...k.ties.slice(1).map((z, i) => z - k.ties[i])); eq(k.zones.filter((z) => z.why === 'dala').map((z) => z.n), [n, n], h + ': ties within a dala'); ok(far <= 180.001, 'none farther apart than 180', far); ok(chk(C, 'tie-k')[0].found >= far - 0.01, 'the check looks at them too', [chk(C, 'tie-k')[0].found, far]); }
});

await part('the thickest wall at a castillo', () => {
  const a = W(), b = W({ no: 2, b: [0, 4000], piece: { ...P, t: 194 } }, { k: { along: 200 } }), l = [a, b]; for (const w of l) { const c = chk(of(w, l), 'k-wall'); ok(c.some((q) => q.status === 'not' && q.found === 120 && q.need === 194), 'a side of 120 at a wall of 194 does not meet', c); }
  const c = W({ no: 2, b: [0, 4000] }); ok(stat(of(a, [a, c]), 'k-wall').every((s) => s === 'meets'), 'two of 120 do');
});

await part('the whole wall is there', () => {
  const vol = (w) => { const C = of(w); return C.panels.reduce((s, p) => s + La.netOf(p.w), 0) * 0.12 + Co.confinedQty(w, [w]).m3; };
  near(vol(W({ open: [{ kind: 'window', at: 250, sill: 100, w: 1200, h: 2000 }] })), 1.656, 'a strip under a sill, beside a missing castillo', 1e-9); near(vol(W({ open: [{ kind: 'window', at: 250, sill: 900, w: 1200, h: 1750 }] })), 1.692, 'and over a head', 1e-9);
  const low = of(W({ b: [1800, 0], open: [{ kind: 'window', at: 230, sill: 2520, w: 1480, h: 110 }] }, { k: { along: 200, n: 8 }, d: { h: 200 } })), box = low.ds.flatMap((d) => d.spans.map((s) => ({ ...s, z0: d.z0, z1: d.z1 }))); ok(box.every((p, i) => box.every((q, k) => k <= i || Math.min(p.x1, q.x1) - Math.max(p.x0, q.x0) < 1 || Math.min(p.z1, q.z1) - Math.max(p.z0, q.z0) < 1)), 'no dala over another', box);
  const a = W(), b = W({ no: 2, a: [3000, 0], b: [3000, 4000], z1: 2100 }); near(Co.confinedQty(a, [a, b]).form, 6.156, 'forms: a lower wall covers only its own height of the castillo, 6.408 less 0.12 x 2.1', 1e-9); eq(of(W({ b: [5140, 0], z1: 610, open: [{ kind: 'window', at: 1230, sill: 390, w: 340, h: 150 }] }, { class: 'small', k: { along: 300 } })).ks.reduce((n, k, i, l) => n + (i && l[i - 1].x1 > k.x0 + 1 ? 1 : 0), 0), 0, 'castillos moved to a jamb are not over another');
});

await part('lengths without cuts are so', () => {
  let n = 0; const bad = []; for (let L = 1000; L <= 12000; L += 185) { const a = of(W({ b: [L, 0] })).advice; for (const k of ['lower', 'upper']) if (a?.[k]) { n++; const v = W({ b: [a[k], 0] }); if (Co.confinedCount(v, [v]).cuts.length) bad.push([L, a[k]]); } } ok(n > 60, 'many were offered', n); eq(bad, [], 'a wall of that length has no cut piece');
});

await part('what is said of an opening and of what was put in by hand', () => {
  const hit = of(W({ open: [{ ...WIN, at: 60 }] })); eq([stat(hit, 'open-hit'), chk(hit, 'open-jamb').length], [['not'], 0], 'an opening where a castillo stands'); eq([chk(hit, 'open-hit')[0].vars.n, chk(hit, 'open-hit')[0].vars.x], [1, 75], 'which, and where');
  const cut = of(W({ z1: 4500, open: [{ ...WIN, sill: 1500, h: 1500 }] })); eq(stat(cut, 'level-cut'), ['note'], 'a dala that an opening interrupts, the others near enough'); eq(chk(cut, 'level-room').length, 0, 'it is not one that has no room');
  const C = of(W({ open: [WIN] }, { at: [2500], levels: [1300] })); eq([chk(C, 'hand-room')[0].vars.by, chk(C, 'hand-room')[0].vars.n, chk(C, 'level-room')[0].vars.by], ['open', 1, 'open'], 'why'); ok(Co.confinedProblems([C.w]).filter((p) => p.code === 'mas-conf-note' && /Choose another/.test(p.text)).length === 2, 'both are in the list of problems');
  eq([chk(of(W({ z1: 3600 })), 'slender')[0].lim, chk(of(W()), 'concrete')[0].lim], ['most', 'least'], 'a check knows its side');
});
await part('small openings are laid as in a wall of pieces', () => {
  const HOLE = (at, sill, w = 300, h = 300) => ({ kind: 'hole', at, sill, w, h }), gaps = (p) => { const bad = []; for (const c of p.lay.courses) for (const a of c.pieces) for (const b of c.pieces) if (a !== b && b.x0 > a.x0 - 0.01 && b.x0 < a.x1 + p.w.head - 1.02 && a.z0 < b.z1 - 0.01 && b.z0 < a.z1 - 0.01) bad.push([c.n, a, b]); return bad; };
  for (const open of [[HOLE(1000, 900)], [HOLE(150, 900)], [HOLE(1000, 930, 350, 250), HOLE(4000, 1100, 125, 125)]]) for (const start of ['a', 'b', 137]) {
    const w = W({ open, start }, { class: 'small' }), C = of(w), q = C.panels.filter((p) => p.open.length), name = JSON.stringify([open.map((o) => o.at), start]); ok(q.length && !C.openings.some((o) => o.framed), name + ': in the pieces, without castillos of its own'); eq(C.panels.flatMap(gaps).slice(0, 2), [], name + ': a joint at each jamb');
    ok(q.every((p) => p.w.open.every((o) => p.lay.courses.every((c) => c.pieces.every((s) => s.x1 <= o.at + 0.02 || s.x0 >= o.at + o.w - 0.02 || s.z1 <= o.sill + 0.02 || s.z0 >= o.sill + o.h - 0.02)))), name + ': nothing in the opening');
  }
  const w = W({ open: [HOLE(1000, 900)] }, { class: 'small' }), c = Co.confinedCount(w, [w]), under = of(w).panels.flatMap((p) => p.lay.courses.flatMap((k) => k.pieces.filter((s) => p.x0 + s.x0 > 999 && p.x0 + s.x1 < 1301 && s.z1 - s.z0 < 189))); ok(under.length > 0 && under.every((s) => s.x1 - s.x0 <= 280.01), 'what is under it is two joints shorter than the opening', under); eq(c.pieces, of(w).panels.reduce((n, p) => n + La.countOf(p.w).pieces, 0), 'counted as it is laid'); eq(Co.confinedSmall(w, [w]), [], 'and it is no pier');
});
console.log(`confined: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
