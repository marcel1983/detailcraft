#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-stop-table.mjs — the gauge of a pour stop by its table (cover/stop-table.js) and its record (cover/stop-rec.js): every row, which way it goes between two, what it says where it says nothing. Values by hand.
 *   node bin/test-detailcraft-stop-table.mjs [--build dev]
 */
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), arg = (k) => { const i = process.argv.indexOf(k); return i < 0 ? null : process.argv[i + 1]; };
const APP = process.env.DETAILCRAFT_APP || path.join(ROOT, 'public_html/assets/apps/detailcraft', arg('--build') || 'dev'), load = (f) => import(pathToFileURL(path.join(APP, f)).href);
let pass = 0, fail = 0;
const say = (v) => String(typeof v === 'string' ? v : JSON.stringify(v)).slice(0, 700), ok = (c, m, x = '') => { if (c) pass++; else { fail++; console.log('FAIL ' + m + (x === '' ? '' : ' — ' + say(x))); } }, eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m, say(a) + ' vs ' + say(b));
const part = async (name, fn) => { try { await fn(); } catch (e) { ok(false, name + ': ' + String(e.stack).split('\n').slice(0, 4).join(' | ')); } };
const T = await load('cover/stop-table.js'), R = await load('cover/stop-rec.js'), C = await load('cover/cover-rec.js'), IN = 25.4, g = (t, o, x) => { const q = T.gaugeFor(t, o, x); return q.gauge || q.why; };

await part('the table', () => {
  eq([T.STOP_ROWS.length, T.STOP_ROWS.reduce((n, r) => n + r.gauges.length, 0)], [33, 280], '33 rows, 280 cells'); eq(T.STOP_ROWS.every((r, i) => r.t === 4 + i / 4), true, 'by quarters of an inch from 4 to 12');
  for (const r of T.STOP_ROWS) ok(r.gauges.every((v, i) => T.STOP_GAUGES.includes(v) && (!i || +v <= +r.gauges[i - 1])), 'never thinner with more overhang: ' + r.t);
  T.STOP_ROWS.forEach((r, i, L) => { if (i) ok(r.gauges.length <= L[i - 1].gauges.length && r.gauges.every((v, c) => +v <= +L[i - 1].gauges[c]), 'never thinner in a deeper slab: ' + r.t); });
  for (const [t, over, want] of [[7, 0, '16'], [4.75, 10, '10'], [6.5, 6, '12'], [6.4, 5.5, '12'], [6.5, 11, 'empty'], [4, 12, '10'], [5, 12, 'empty'], [12, 1, '10'], [12, 2, 'empty'], [6.5, 9.05, '10'], [6.5, 3.24, '14'], [8, 0, '14'], [6.5, -3, '18']]) eq(g(t * IN, over * IN), want, `${t} in and ${over} in`);
  eq([g(88.9, 0), g(320, 0), g(304.8, 0), g(101.2, 0), g(165.1, null), g(165.1, 0, { lambda: 0.85 })], ['thin', 'thick', '10', 'thin', 'beam', 'light'], 'where it says nothing');
  eq([g(101.6, 0), g(101.4, 0), g(165.1, 152.5), g(165.1, 153), g(165, 152.4), g(165.5, 76.2), g(165.3, 76.2)], ['20', '20', '12', '12', '12', '14', '14'], 'no more than 0.3 over is the same row and column'); eq([g(165.1, 76.5), g(165.1, 101.6 + 0.2), g(165.1, 127.2), g(165.1, 127.4)], ['14', '14', '12', '12'], 'and a hair more is the next one'); eq([g(177.8, 101.6), g(177.8 + 0.5, 101.6), g(190.5 + 0.5, 152.4)], ['12', '12', '10'], 'of rows too');
  eq([T.mmOf('10'), T.mmOf('20'), T.mmOf('11'), T.mmOf(null), T.mmOf('toString')], [3.4163, 0.90932, null, null, null], 'how thick'); eq([T.thinner('16', '10'), T.thinner('10', '16'), T.thinner('10', '10'), T.thinner('x', '10')], [true, false, false, false], 'thinner');
});

await part('the record', () => {
  const was = { plane: { o: [0, 0, 0], u: [0, -1, 0], s: [1, 0, 0] }, outline: [[0, 0], [1000, 0], [1000, 1000], [0, 1000]] }, W = (stops, on = { slab: 'a1' }) => C.checkCover({ kind: 'deck', on, was, shape: 'C3', deck: { stops } }), S = (stops) => W(stops).w?.deck?.stops;
  const full = { edge: 'c3', kind: 'plate', over: 50, gauge: '12', lip: 19, leg: 60, stock: 3000, weld: { size: 3, len: 30, every: 300 }, finish: 'G60', ids: ['m4', 'm5'] }; eq(S([full]), [full], 'all of it stays');
  eq(S([{ edge: 'all' }, { edge: 'holes', kind: 'none' }, { edge: 'c9' }, { edge: 'left', kind: 'sheet' }, { x: 5, y: -7.12345 }, { x: 5, y: 6, side: 2 }]), [{ edge: 'all' }, { edge: 'holes', kind: 'none' }, { edge: 'c9' }, { edge: 'left', kind: 'sheet' }, { x: 5, y: -7.123 }, { x: 5, y: 6, side: 2 }], 'every way to name an edge, c9 too: the slab may have more lines than the deck');
  eq(S([null, 5, 'x', {}, { edge: 'c999' }, { edge: 'c01' }, { edge: '__proto__' }, { edge: ['all'] }, { x: 1 }, { x: 'a', y: 1 }, { x: 1e9, y: 0 }]), undefined, 'what is no edge goes'); eq(S([{ edge: 'c1', kind: 'evil', side: 2, ids: ['m1'], weld: 5 }, { x: 0, y: 0, side: 7, kind: 'plate', ids: ['m1'] }, { edge: 'c1', kind: 'plate', ids: ['z1', 4, 'm1', 'm1'] }]), [{ edge: 'c1' }, { x: 0, y: 0, kind: 'plate' }, { edge: 'c1', kind: 'plate', ids: ['m1'] }], 'plates are of one edge only');
  eq([[{ edge: 'all', leg: 1 }], [{ edge: 'all', stock: 5 }], [{ edge: 'all', weld: { every: 1 } }], [{ edge: 'all', lip: 'x' }]].map((l) => { const r = W(l); return [r.why, r.vars.field]; }), [['range', 'leg'], ['range', 'stopStock'], ['range', 'weldEvery'], ['range', 'lip']], 'a number that cannot be is refused'); eq(C.cleanCover({ kind: 'deck', ...was, shape: 'B', deck: { stops: [{ edge: 'all' }, { edge: 'c1' }] } }).deck.stops, [{ edge: 'c1' }], 'a deck by points has no slab and no all');
  const L = [{ edge: 'all' }, { edge: 'c2', kind: 'none' }, { edge: 'holes' }, { x: 10, y: 10, gauge: '10' }, { x: 12, y: 8, side: 1, gauge: '12' }, { edge: 'c2', gauge: '14' }], o = { x: 0, y: 0, w: 100, h: 100 }, far = { ...o, x: 900 }; eq([R.stopFor(L, { edge: 'c1' }), R.stopFor(L, { edge: 'c2' }), R.stopFor(L, { open: o, side: 0 }), R.stopFor(L, { open: o, side: 1 }), R.stopFor(L, { open: far, side: 1 }), R.stopFor([], { edge: 'c1' }), R.stopFor(undefined, { edge: 'c1' }), R.stopFor([{ edge: 'left' }], { edge: 'c0' })], [L[0], L[5], L[3], L[4], L[2], null, null, null], 'the most exact one counts, of two the later');
  eq(R.withStop([{ edge: 'all' }], { edge: 'c1' }, { gauge: '12' }), [{ edge: 'all' }, { edge: 'c1', gauge: '12' }], 'a new one'); eq(R.withStop([{ edge: 'c1', gauge: '12', lip: 0 }], { edge: 'c1' }, { gauge: null, kind: 'none' }), [{ edge: 'c1', lip: 0, kind: 'none' }], 'one changed'); eq([R.usesStops({ covers: [{ kind: 'deck', on: { slab: 'a1' }, deck: { stops: [{}] } }] }), R.usesStops({ covers: [{ kind: 'deck', deck: { stops: [{}] } }] }), R.usesStops({})], [true, false, false], 'who has any');
});

await part('the lines of a slab that changes', () => {
  const sq = [[0, 0], [100, 0], [100, 80], [0, 80]], five = [[0, 0], [100, 0], [100, 40], [100, 80], [0, 80]], L = [{ edge: 'all' }, { edge: 'c1', gauge: '12' }, { edge: 'c2', kind: 'none' }, { x: 1, y: 1 }];
  const M = R.refitStops(L, sq, five); eq(M, [{ edge: 'all' }, { edge: 'c1', gauge: '12' }, { edge: 'c2', gauge: '12' }, { edge: 'c3', kind: 'none' }, { x: 1, y: 1 }], 'a corner in the middle of a line: both parts have it'); eq(R.refitStops(M, five, sq), L, 'and taken out again it is as it was');
  eq(R.refitStops(L, sq, sq.map(([x, y]) => [x * 2, y * 2])), L, 'another size'); eq(R.refitStops(L, sq, [[0, 0], [60, 0], [0, 80]]), [{ edge: 'all' }, { x: 1, y: 1 }], 'a line that is gone takes its stop with it'); eq(R.refitStops(L, sq, [[100, 0], [100, 80], [0, 80], [0, 0]]), [{ edge: 'all' }, { edge: 'c0', gauge: '12' }, { edge: 'c1', kind: 'none' }, { x: 1, y: 1 }], 'the same lines that begin at another corner');
});

console.log(fail ? `${fail} failed, ${pass} passed` : `ok: ${pass} checks`); process.exit(fail ? 1 : 0);
