#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-masonry.mjs — walls of block or brick: courses, pieces, cuts and counts by hand (mas/mas-lay.js), what would avoid the cuts, the pieces that are offered, the lists (mas-list.js) and the notes of the Problems panel. Invented examples only.
 *   node bin/test-detailcraft-masonry.mjs [--build dev]
 */
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), arg = (k) => { const i = process.argv.indexOf(k); return i < 0 ? null : process.argv[i + 1]; };
const APP = process.env.DETAILCRAFT_APP || path.join(ROOT, 'public_html/assets/apps/detailcraft', arg('--build') || 'dev'), load = (f) => import(pathToFileURL(path.join(APP, f)).href), I = await load('i18n.js');
I.init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
let pass = 0, fail = 0;
const say = (v) => String(typeof v === 'string' ? v : JSON.stringify(v)).slice(0, 600), ok = (c, m, x = '') => { if (c) pass++; else { fail++; console.log('FAIL ' + m + (x === '' ? '' : ' — ' + say(x))); } };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m, say(a) + ' vs ' + say(b)), near = (a, b, m, tol = 1e-6) => ok(Math.abs(a - b) <= tol, m, `${a} vs ${b}`);
const part = async (name, fn) => { try { await fn(); } catch (e) { ok(false, name + ': ' + String(e.stack).split('\n').slice(0, 4).join(' | ')); } };
const Re = await load('mas/mas-rec.js'), La = await load('mas/mas-lay.js'), Pi = await load('mas/mas-pieces.js'), Li = await load('mas/mas-list.js'), Ba = await load('mas/mas-bars.js');

const P = { l: 390, h: 190, t: 120 }, WIN = { kind: 'window', at: 1990, sill: 800, w: 1210, h: 1200 };
const W = (L, H, o = {}) => { const r = Re.checkMasonry({ a: [0, 0], b: [L, 0], z0: 0, z1: H, piece: P, ...o }); if (!r.ok) throw new Error(JSON.stringify(r)); return r.w; };
const course = (w, n) => La.layOf(w).courses[n - 1].pieces.map((p) => Math.round((p.x1 - p.x0) * 10) / 10), two = (L, o) => { const w = W(L, 400, o); return [course(w, 1), course(w, 2)]; }, six = Array(6).fill(390), count = (w) => { const c = La.countOf(w); return [c.whole, c.half, c.cuts.map((q) => `${q.n} x ${q.l}x${q.h}`).sort()]; };
const W1 = W(2775, 2400), W4 = W(5990, 2400, { open: [WIN] });

await part('the two first courses, by hand', () => {
  eq(two(2775), [[...six, 375], [190, ...six, 175]], '2775');
  for (const L of [2790, 2785, 2800]) eq(two(L), [[...six, 390], [190, ...six, 190]], L + ': the joints take it');
  eq(two(2805), [[...six, 297.5, 97.5], [190, ...six, 205]], '2805: over one joint'); eq(two(795), [[390, 287.5, 97.5], [190, 390, 195]], '795: one joint cannot take 5');
  eq([two(390), two(300)], [[[390], [190, 190]], [[300], [300]]], 'as long as a piece: one, and two halves; a shorter one is one piece in every course'); eq(two(6000), [Array(15).fill(390), [190, ...Array(14).fill(390), 190]], '6000');
  eq(two(2775, { start: 'b' }), [[375, ...six], [175, ...six, 190]], 'from the other end'); eq(two(2775, { start: 150 }), [[140, ...six, 225], [340, ...Array(5).fill(390), 317.5, 97.5]], 'from a place between');
  eq(two(2775, { bond: 'stack' }), [[...six, 375], [...six, 375]], 'stack bond');
});

await part('whole walls', () => {
  eq(count(W1), [72, 6, ['6 x 175x190', '6 x 375x190']], '2775 x 2400'); near(La.countOf(W1).m2, 6.66, 'its net'); eq(La.layOf(W1).N, 12, '12 courses');
  eq(count(W(2775, 2400, { bond: 'stack' })), [72, 0, ['12 x 375x190']], 'in stack bond'); eq(count(W(6000, 3000)), [218, 14, []], '6000 x 3000'); eq(count(W(5990, 2500)), [174, 12, ['15 x 390x90']], '100 over the last course');
  { const w = W(5990, 2420), l = La.layOf(w); eq([l.N, l.fill.map((f) => [f.n, f.h])], [12, [[12, 20]]], '20 over it: no course, a strip'); }
  eq(count(W4), [153, 18, []], 'with a window on the courses'); near(La.netOf(W4), 12.924, 'its net'); eq(count(W(5990, 2400, { open: [{ ...WIN, sill: 900, h: 1100 }] })), [153, 18, ['3 x 390x90']], 'with a sill between two courses: 1210 less a joint at each jamb is 3 x 390 and 2 joints');
  const us = W(6096, 2438.4, { piece: Pi.pieceOf('us6'), open: [{ kind: 'door', at: 2438.4, sill: 0, w: 1016, h: 2235.2 }] }); eq([us.joint, us.head], [9.525, 9.525], 'US block: its own joint'); eq(count(us), [141, 23, []], 'US block, 20 x 8 ft, with a door');
  ok(La.layOf(W1) === La.layOf(W1), 'worked out once');
});

await part('a joint at each jamb, under a sill and over a head', () => {
  const DOOR = { kind: 'door', at: 990, sill: 0, w: 1010, h: 2000 }, w = (o) => W(6100, 2400, { piece: { ...P, t: 140 }, open: [DOOR, { kind: 'window', at: 3390, sill: 900, w: 1210, h: 1100 }], ...o }), near5 = (q) => La.layOf(q).courses[4].pieces.filter((p) => p.x1 > 3200 && p.x0 < 4700).map((p) => [p.x0, p.x1, p.z1]);
  eq(near5(w()), [[3200, 3390, 1000], [3400, 3590, 900], [3600, 3990, 900], [4000, 4390, 900], [4400, 4590, 900], [4600, 4790, 1000]], 'the window of the example: 190 and not 200'); eq(count(w())[2].filter((s) => s.endsWith('x90')), ['2 x 190x90', '2 x 390x90'], 'and so in the list');
  const gaps = (q) => { const bad = []; for (const c of La.layOf(q).courses) for (const a of c.pieces) for (const b of c.pieces) if (a !== b && b.x0 > a.x0 - 0.01 && b.x0 < a.x1 + q.head - 1.02 && a.z0 < b.z1 - 0.01 && b.z0 < a.z1 - 0.01) bad.push([c.n, a, b]); return bad; }, jambs = (q) => q.open.filter((o) => !La.layOf(q).courses.every((c) => c.z1 <= o.sill + 0.01 || c.z0 + q.joint >= o.sill + o.h - 0.01 || [[o.at, 'x1'], [o.at + o.w, 'x0']].every(([x, k]) => c.pieces.some((p) => Math.abs(p[k] - x) < 0.02))));
  const WALLS = { one: [{ kind: 'window', at: 1990, sill: 930, w: 1210, h: 1100 }], 'one over the other': [{ kind: 'door', at: 1500, sill: 0, w: 900, h: 1010 }, { kind: 'window', at: 1500, sill: 1120, w: 900, h: 700 }], 'the upper one to the right': [{ kind: 'door', at: 1500, sill: 0, w: 900, h: 1010 }, { kind: 'window', at: 1900, sill: 1110, w: 900, h: 700 }], 'corner to corner': [{ kind: 'hole', at: 1500, sill: 300, w: 900, h: 750 }, { kind: 'hole', at: 2400, sill: 1110, w: 900, h: 700 }], 'beside each other': [{ kind: 'window', at: 1500, sill: 870, w: 700, h: 700 }, { kind: 'window', at: 2250, sill: 930, w: 700, h: 700 }] };
  for (const [k, open] of Object.entries(WALLS)) for (const start of ['a', 'b', 137]) for (const head of [10, 20]) { const q = W(6000, 2400, { open, start, head }); eq(gaps(q).slice(0, 2), [], k + ', ' + start + ', ' + head + ': a joint between all pieces'); if (k !== 'corner to corner') eq(jambs(q), [], k + ', ' + start + ', ' + head + ': the jambs are straight'); }
  const slot = W(6000, 2400, { head: 20, open: [{ kind: 'hole', at: 2000, sill: 900, w: 50, h: 300 }] }), l = La.layOf(slot); ok(!l.courses.some((c) => c.pieces.some((p) => p.x1 - p.x0 < 20)) && l.fill.some((f) => f.under === 0), 'less than 20 between the joints: mortar', l.fill); eq(La.smallOf(W(6000, 2400, { open: [{ kind: 'hole', at: 2000, sill: 900, w: 100, h: 300 }] })), [], 'what is over and under a small hole is no pier');
});

await part('short pieces with wide joints', () => {
  const a = W(4790, 420, { piece: { l: 100, h: 190, t: 120 }, head: 12, bond: 'stack', start: 97 }); eq(count(a), [84, 2, ['2 x 30x190']], '100 and 30, not 105 and 25'); const long = []; let n = 0;
  for (const l of [60, 100, 150]) for (const head of [12, 20, 30]) for (const start of [37, 97, 'b']) for (let L = 700; L < 1100; L += 7) { const q = W(L, 420, { piece: { l, h: 190, t: 120 }, head, bond: 'stack', start }); n++; if (La.layOf(q).courses.some((c) => c.pieces.some((p) => p.x1 - p.x0 > l + 0.01))) long.push([l, head, start, L]); } ok(n > 1000 && !long.length, 'no piece is longer than a whole one', long.slice(0, 5));
});

await part('every length', () => {
  let max = 0, min = 1e9, jmin = 99, jmax = 0, apart = 1e9, bad = 0;
  for (let L = 400; L <= 7000; L += 7) for (const start of ['a', 'b', 137]) {
    const J = La.layOf(W(L, 400, { start })).courses.map(({ pieces: p }) => { if (Math.abs(p[0].x0) > 0.01 || Math.abs(p.at(-1).x1 - L) > 0.02) bad++; return p.flatMap((q, i) => { max = Math.max(max, q.x1 - q.x0); min = Math.min(min, q.x1 - q.x0); if (!i) return []; const d = q.x0 - p[i - 1].x1; jmin = Math.min(jmin, d); jmax = Math.max(jmax, d); return [(q.x0 + p[i - 1].x1) / 2]; }); });
    for (const a of J[0]) for (const b of J[1]) apart = Math.min(apart, Math.abs(a - b));
  }
  eq(bad, 0, 'both ends filled'); ok(max <= 390.001 && min >= 97.499, 'no piece over a whole one or under a quarter', [min, max]); ok(jmin >= 8.99 && jmax <= 12.01, 'joints of 9 to 12', [jmin, jmax]); ok(apart >= 92, 'no joint over a joint', apart);
});

await part('a pier no longer than a piece', () => {
  const bad = []; let n = 0; for (const l of [390, 397, 240]) for (let at = 300; at <= 300 + l + 10; at += 23) for (let pier = 60; pier <= l; pier += 7) for (const [bond, start] of [['running', 'a'], ['running', 'b'], ['stack', 137]]) {
    const w = W(6000, 800, { piece: { ...P, l }, bond, start, open: [{ kind: 'door', at, sill: 0, w: 900, h: 600 }, { kind: 'door', at: at + 900 + pier, sill: 0, w: 900, h: 600 }] });
    for (const c of La.layOf(w).courses.slice(0, 2)) { const q = c.pieces.filter((p) => p.x0 > at + 899 && p.x1 < at + 901 + pier), d = q.map((p) => p.x1 - p.x0); n++; if (!(q.length === 1 && Math.abs(d[0] - pier) < 0.01) && !(q.length === 2 && d.every((v) => Math.abs(v - (l - 10) / 2) < 0.01))) bad.push([l, at, pier, d]); }
  }
  ok(n > 5000 && !bad.length, 'is one piece, or two halves', bad.slice(0, 5));
  const w = W(4000, 2448, { piece: Pi.pieceOf('block15'), open: [{ kind: 'door', at: 900, sill: 0, w: 900, h: 2040 }, { kind: 'window', at: 1910, sill: 816, w: 900, h: 1224 }] }); eq([course(w, 6).filter((v) => v < 130), La.smallOf(w)], [[110], []], 'between a door and a window 110 apart: 110, not 21.5 and 78.5'); ok(!La.countOf(w).cuts.some((q) => q.l < 90), 'and nothing thinner in the list', La.countOf(w).cuts);
  for (const q of [W(5990, 2400), W(2775, 2500, { start: 'b' }), W(300, 300), W(6000, 3000, { piece: { l: 50, h: 30, t: 50 }, joint: 3, head: 3 })]) ok(Re.mostOf(q) >= La.countOf(q).pieces, 'never more pieces than what is counted on for the limit', [Re.mostOf(q), La.countOf(q).pieces]);
});

await part('what would avoid the cuts', () => {
  const a = La.advise(W1); eq([a.cut, a.lower, a.upper, a.head], [true, 2590, 2790, 7.5], '2775'); eq(count(W(2775, 2400, { head: 7.5 }))[2], [], 'with that joint there is none');
  const b = La.advise(W(6000, 400, { piece: { ...P, l: 397 } })); eq([b.lower, b.upper, b.head], [5891.5, 6095, null], 'a joint of 3.2 is not offered'); eq(La.advise(W(2790, 2400)).cut, false, 'none to avoid');
  const only = La.advise(W(5990, 2420 + 90, {})); eq([only.cut, only.lower, only.upper, only.head], [true, null, null, null], 'a height off the courses: another length is no help'); eq(((d) => [d.cut, d.lower, d.upper])(La.advise(W(5990, 2400, { open: [{ ...WIN, sill: 900, h: 1100 }] }))), [true, null, null], 'nor for a sill off them');
  const c = La.advise(W(5990, 2400, { open: [{ ...WIN, at: 2000, sill: 900, h: 1100 }] })).opens[0]; eq([c.at, c.sill], [1990, [800, 1000]], 'an opening'); eq(La.smallOf(W(2000, 400, { open: [{ kind: 'door', at: 60, sill: 0, w: 900, h: 300 }] })), [60], 'a pier under a quarter');
});

await part('the pieces that are offered', () => {
  eq([Pi.PIECES.length, Pi.piecesIn('ftin')[0].key, Pi.piecesIn('mm')[0].key], [10, 'us6', 'block15'], 'those of the units first'); ok(Pi.PIECES.every((p) => Re.checkMasonry({ a: [0, 0], b: [3000, 0], z0: 0, z1: 2400, piece: Pi.pieceOf(p.key) }).ok), 'each makes a wall');
  near(Pi.pieceOf('us8').t, 193.675, 'US 8 in.: 7 5/8'); eq([Pi.toVerify(Pi.pieceOf('tabique')), Pi.toVerify(Pi.pieceOf('us8')), Pi.toVerify({ ...Pi.pieceOf('tabique'), l: 230 })], [true, false, false], 'to be verified: only a proposal as it is');
});

await part('the lists', () => {
  const w = { id: 'i1', phase: 1, ...W(2775, 2400, { no: 1, waste: { pieces: 5, mortar: 0 }, mortar: 20 }) }, v = { id: 'i2', phase: 2, ...W4, no: 2, a: [0, 5000], b: [5990, 5000] }, X = { state: { masonry: [w, v], phases: [] } };
  const one = Li.countWalls([w]), all = Li.countWalls([w, v]); eq([one.buy[0].n, one.buy[0].order], [90, 95], '90 and 5 percent: 95'); near(one.mortar, 0.1332, 'its mortar'); eq(Li.countWalls([{ ...w, waste: undefined }]).buy[0].order, 90, 'nothing added when nobody asked');
  eq([all.buy.length, all.buy[0].n, all.buy[0].order, all.unsaid.map((q) => q.id)], [1, 261, 266, ['i2']], 'two walls of one piece'); eq(Li.countWalls([v]).mortar, null, 'not given');
  eq(['all', 'wall', 'phase'].map((by) => Li.masonryGroups(X, by).map((g) => g.list.length)), [[2], [1, 1], [1, 1]], 'in groups');
  const [T] = Li.masonryTables(X); eq(T.walls.slice(1).map((r) => r.slice(2, 5)), [['72', '6', '12'], ['153', '18', '0'], ['225', '24', '12']], 'the walls and their sum', T.walls); eq(T.notes[0], I.t('mas.limits'), 'what is not checked comes first'); eq(Li.masonryCsv(X).split(/\r?\n/)[0].includes(I.t('mas.limits')), true, 'also in the CSV');
  ok(Li.masonryTables({ state: { masonry: [v] } })[0].notes.includes(I.t('mas.mortar.none')), 'mortar: not given'); ok(T.notes.some((s) => s.startsWith(I.t('mas.mortar.sum', { v: '0.133 m³' }))) && !T.notes.some((s) => /% of waste/.test(s)), 'the mortar, with no word of waste', T.notes);
  const Z = Li.masonryTables({ state: { masonry: [{ ...w, waste: { pieces: 0, mortar: 10 } }] } })[0]; ok(Z.notes.some((s) => s.includes('0.147 m³') && s.includes(I.t('mas.mortar.waste', { p: 10 }))), 'and with its waste, which is said', Z.notes); ok(I.t('mas.list.once').includes('half'), 'a half one is bought as a whole one too: said');
  for (const k of ['walls', 'cuts', 'buy']) ok(T[k].every((r) => r.length === T[k][0].length), k + ': every row as long as the head');
});

await part('the notes of the Problems panel', () => {
  const at = (id, a, b, o) => ({ id, phase: 1, ...W(1000, 2400, { a, b, ...o }) }), codes = (...l) => Li.masonryProblems({ masonry: l }).map((p) => [p.code, p.ids]);
  eq(codes(at('i1', [0, 0], [3990, 0]), at('i2', [0, 0], [0, 3990])), [['mas-corner', ['i1', 'i2']]], 'a corner'); ok(!/walls block wall/i.test(Li.masonryProblems({ masonry: [at('i1', [0, 0], [3990, 0], { no: 1 }), at('i2', [0, 0], [0, 3990], { no: 2 })] })[0].text), 'its words do not say wall twice'); eq(codes(at('i1', [0, 0], [3990, 0]), at('i2', [500, 90], [500, 4080])), [], '30 apart: none'); eq(codes(at('i1', [0, 0], [3990, 0]), at('i2', [500, 75], [500, 4065])).length, 1, '15 apart');
  eq(codes(at('i1', [0, 0], [3990, 0]), at('i2', [0, 0], [3990, 0], { z0: 2400, z1: 4800 })), [], 'one over the other'); eq(codes(at('i1', [0, 0], [3990, 3990]), at('i2', [2500, 0], [3990, 1000])), [], 'slanted: not by the boxes round them');
  eq(codes(at('i1', [0, 0], [5990, 0], { z1: 2420 })), [['mas-fill', ['i1']]], 'a strip'); eq(codes(at('i1', [0, 0], [2000, 0], { z1: 400, open: [{ kind: 'door', at: 60, sill: 0, w: 900, h: 300 }] })).some((p) => p[0] === 'mas-small'), true, 'a short pier');
  eq(Li.masonryProblems({}), [], 'without such walls nothing');
});

await part('bars for such walls', async () => {
  const q = Ba.MASONRY_BARS.get('1/4'); ok(q && Math.abs(q.area - 31.67) < 0.01 && Math.abs(q.kg - 0.249) < 0.001, '1/4 in.: 31.67 mm2, 0.249 kg/m', Ba.MASONRY_BARS);
  const B = await load('rebar.js'), S = await load('rc/schedule.js'); ok(B.BARS.size > 5 && !B.BARS.has('1/4'), 'not among the bars of concrete'); ok(S.KIND_LETTER && Object.entries(S.KIND_LETTER).filter(([, v]) => v === Re.MASONRY_LETTER).every(([k]) => k === 'masonry'), 'their letter is nobody else\'s');
});
console.log(`masonry: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
