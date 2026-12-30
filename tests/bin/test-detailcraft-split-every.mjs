#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-split-every.mjs — members cut every given length (split-lengths.js, edit-members.js 'every') and concrete columns divided in the same way (rc-cut.js, Model splitColumn).
 * Every length is counted by hand: whole pieces first and what is left over at the end that was chosen, on the steel and not on the drawn line; what is refused, where and why; one undo step; that the
 * preview says what the click makes and changes nothing. Invented members only.
 *   node bin/test-detailcraft-split-every.mjs [--build dev]
 */
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const bi = process.argv.indexOf('--build');
const APP = path.join(ROOT, 'public_html/assets/apps/detailcraft', bi >= 0 ? process.argv[bi + 1] : 'dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href), words = (l) => JSON.parse(fs.readFileSync(path.join(APP, 'lang', l + '.json'), 'utf8'));
const { init, t } = await load('i18n.js');
init({ strings: words('en') });
const Md = await load('model.js'), { build } = await load('build.js'), { markParts } = await load('marks.js'), S = await load('split-lengths.js'), E = await load('edit-members.js'), Rc = await load('rc-cut.js'), Rd = await load('rc-detail.js'), Bu = await load('builtup.js'), Cb = await load('corbel.js');
let pass = 0, fail = 0;
const ok = (c, m, x = '') => { if (c) pass++; else { fail++; console.log('FAIL ' + m + (x === '' ? '' : ': ' + (typeof x === 'string' ? x : JSON.stringify(x)))); } };
const near = (a, b, m, tol = 0.01) => ok(a.length === b.length && a.every((v, i) => Math.abs(v - b[i]) <= tol), m, JSON.stringify(a) + ', want ' + JSON.stringify(b));
const same = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m, JSON.stringify(a) + ', want ' + JSON.stringify(b));
const part = async (name, fn) => { try { await fn(); } catch (e) { ok(false, name, String(e.stack).slice(0, 700)); } };
const refused = (m, fn, want, what) => {
  const was = JSON.stringify(m.state), n = m.undoStack.length; let said = null;
  try { m.change('x', fn); } catch (e) { said = e.message; }
  ok(said === want, what, 'said ' + said + ', want ' + want); ok(JSON.stringify(m.state) === was && m.undoStack.length === n, what + ': the model is as it was');
};
const make = (fn) => { const m = new Md.Model(Md.starterState('Every')), id = {}; m.change('make', (tx) => fn(tx, (k, o) => (id[k] = tx.addMember(o)), id)); return { m, id }; };
const beam = (a, b, o = {}) => ({ type: 'beam', profile: 'W16x26', start: a, end: b, ...o });
const every = (len, rest = 'end') => ({ kind: 'every', len, rest });
const steel = (m, ids) => { const b = build(m.state); return ids.map((k) => b.byId.get(k).length); };
const span = (m, ids) => ids.map((k) => Math.hypot(...m.member(k).end.map((v, i) => v - m.member(k).start[i])));

await part('the lengths', () => {
  const l = (T, len, rest = 'end', gap = 0, more = {}) => S.everyCuts(0, T, { len, rest, gap, ...more });
  near(l(14400, 6000).lengths, [6000, 6000, 2400], 'the remainder at the end'); near(l(14400, 6000, 'start').lengths, [2400, 6000, 6000], 'at the start'); near(l(14400, 6000, 'both').lengths, [1200, 6000, 6000, 1200], 'shared');
  near(l(14400, 6000).cuts, [6000, 12000], 'cuts, end'); near(l(14400, 6000, 'start').cuts, [2400, 8400], 'cuts, start'); near(l(14400, 6000, 'both').cuts, [1200, 7200, 13200], 'cuts, both');
  near(l(14400, 6000, 'both', 10).lengths, [1185, 6000, 6000, 1185], 'shared, with a gap of 10'); near(l(14400, 6000, 'end', 10).cuts, [6005, 12015], 'a cut is the middle of its gap');
  for (const r of ['end', 'start', 'both']) near(l(12000, 6000, r).lengths, [6000, 6000], 'an exact multiple has no remainder, ' + r);
  near(l(12010, 6000, 'end', 10).lengths, [6000, 6000], 'nor with its gap'); near(l(12005, 6000, 'end', 10).lengths, [6000, 5995], 'a gap that takes 5 mm of the last piece');
  near(l(12000.4, 6000).lengths, [6000, 6000.4], '0.4 over a multiple is that multiple'); near(l(11999.6, 6000).lengths, [6000, 5999.6], '0.4 under it too'); ok(l(12000.6, 6000).why === 'rest', '0.6 over it is not');
  same(l(12015, 6000, 'end', 10), { why: 'rest', vars: { n: 2, len: 6000, left: 5, r: 0, min: 10 } }, '5 mm are left, and the gap takes them');
  ok(l(12015, 6000, 'both').why === 'rest-both' && l(12015, 6000, 'both').vars.r === 7.5 && l(12015, 6000).lengths[2] === 15 && l(12020, 6000, 'both').lengths[0] === 10, '15 shared makes two of 7.5, which is no piece; 20 makes two of 10');
  ok(l(6000, 6000).why === 'long' && l(5999, 6000).why === 'long' && l(6000.4, 6000).why === 'long' && l(6010, 6000).lengths.length === 2, 'not longer than one piece: nothing to cut');
  ok(l(100000, 1000).lengths.length === 100 && l(100500, 1000).why === 'many' && l(100500, 1000).vars.n === 101, '100 pieces, and not 101');
  const t0 = Date.now(); ok(l(1e7, 10).why === 'many' && l(1e5, 0.001).why === 'len' && l(1e5, -5).why === 'len' && l(1e5, 'x').why === 'len' && l(1e5, Infinity).why === 'len' && Date.now() - t0 < 200, 'counts are said before a list is made');
  near(S.everyCuts(200, 14200, { len: 6000 }).cuts, [6200, 12200], 'from where the steel begins');
  let odd = 0; for (let i = 1; i <= 3000; i++) { const T = 500 + (i * 7919) % 40000 + i / 7, len = 300 + (i * 104729) % 9000, gap = i % 4 * 5, rest = ['end', 'start', 'both'][i % 3], r = l(T, len, rest, gap); if (!r.lengths) continue; const sum = r.lengths.reduce((a, b) => a + b, 0) + gap * r.cuts.length, whole = r.lengths.filter((v) => Math.abs(v - len) <= 0.5).length; if (Math.abs(sum - T) > 1e-6 || r.lengths.some((v) => v < 10 - 1e-6 || v > len + 0.51) || r.lengths.length - whole > (rest === 'both' ? 2 : 1) || r.cuts.length !== r.lengths.length - 1) odd++; }
  ok(!odd, 'pieces and gaps add up to the whole, whatever the numbers', String(odd));
  const say = (list) => S.piecesSaid(list, (v) => String(Math.round(v)));
  same([say([6000, 6000, 2400]), say([2400, 6000, 6000]), say([1200, 6000, 6000, 1200]), say([6000, 6000]), say([5000])], ['2 × 6000 + 2400', '2400 + 2 × 6000', '1200 + 2 × 6000 + 1200', '2 × 6000', '5000'], 'said from the start to the end');
});

await part('steel', () => {
  const { m, id } = make((tx, add) => { add('A', beam([0, 0, 3000], [14400, 0, 3000], { name: 'Spine' })); });
  for (const [rest, xs] of [['end', [0, 6000, 6000, 12000, 12000, 14400]], ['start', [0, 2400, 2400, 8400, 8400, 14400]], ['both', [0, 1200, 1200, 7200, 7200, 13200, 13200, 14400]]]) {
    const was = JSON.stringify(m.state), n = m.undoStack.length, r = m.change('split', (tx) => E.splitMembers(tx, [id.A], every(6000, rest)));
    near(r.pieces.flatMap((k) => [m.member(k).start[0], m.member(k).end[0]]), xs, 'the remainder at: ' + rest); ok(r.pieces[0] === id.A && r.pieces.every((k) => m.member(k).name === 'Spine'), 'the first piece is the member, the others have its name');
    const marks = markParts(build(m.state), {}).partMark, full = r.pieces.filter((k, i) => Math.abs(xs[2 * i + 1] - xs[2 * i] - 6000) < 1); ok(full.length === 2 && marks.get(full[0]) === marks.get(full[1]), 'pieces of one length have one mark');
    const back = Md.parseModel ? Md.parseModel(JSON.stringify(m.state)) : null; if (back) ok((back.state || back).members.length === m.state.members.length, 'and are read again from a file');
    ok(m.undoStack.length === n + 1, 'one undo step'); m.undo(); ok(JSON.stringify(m.state) === was, 'that puts all of it back');
  }
  const r = m.change('split', (tx) => E.splitMembers(tx, [id.A], every(6000), { gap: 10 })); near(r.pieces.flatMap((k) => [m.member(k).start[0], m.member(k).end[0]]), [0, 6000, 6010, 12010, 12020, 14400], 'with a gap each piece keeps its length');
  refused(m, (tx) => E.splitMembers(tx, [r.pieces[0]], every(6000)), t('edit.err.split-long', { L: '6000', len: '6000' }), 'asked again of a whole piece');
  refused(m, (tx) => E.splitMembers(tx, [r.pieces[0]], every(5)), t('edit.err.split-len', { min: '10' }), 'pieces of 5'); refused(m, (tx) => E.splitMembers(tx, [r.pieces[0]], every(5995)), t('edit.err.split-rest-bare', { n: '1', len: '5995', left: '5', min: '10' }), 'a remainder of 5: no word of a gap there is not'); refused(m, (tx) => E.splitMembers(tx, [r.pieces[0]], every(5985), { gap: 10 }), t('edit.err.split-rest', { n: '1', len: '5985', left: '15', min: '10' }), 'and with a gap that takes it'); refused(m, (tx) => E.splitMembers(tx, [r.pieces[0]], every(5985, 'both')), t('edit.err.split-rest-both', { n: '1', len: '5985', left: '15', r: '7.5', min: '10' }), 'two remainders of 7.5'); refused(m, (tx) => E.splitMembers(tx, [r.pieces[0]], every(50)), t('edit.err.split-many', { n: '120', max: '100' }), '120 pieces'); refused(m, (tx) => E.splitMembers(tx, [r.pieces[0]], every(2000, 'middle')), t('edit.err.target'), 'an end there is not');
});

await part('behind a connection, and through one', () => {
  const { m, id } = make((tx, add, ids) => {
    add('C0', { type: 'column', profile: 'W12x50', start: [0, 0, 0], end: [0, 0, 4000] }); add('B', beam([0, 0, 3500], [15000, 0, 3500])); add('X', beam([9000, 0, 3500], [9000, 5000, 3500], { profile: 'W12x26' }));
    tx.addConnection({ type: 'endplate', beam: 'm2', end: 'start', column: 'm1' }); tx.addConnection({ type: 'sheartab', beam: 'm3', end: 'start', column: 'm2' }); tx.addHole('m2', { face: 'web', x: 5000, y: 0, d: 22 });
    add('P', { type: 'plate', profile: 'PL10x100', start: [11000, 0, 3600], end: [11200, 0, 3600] }); tx.setAttach([ids.P], ids.B, 6);
  });
  const b0 = build(m.state), part0 = b0.byId.get(id.B), a = part0.frame.o[0], plates = (s) => build(s).parts.filter((p) => p.conn).map((p) => p.frame.o.map((v) => Math.round(v)).join()).sort().join(' '), p0 = plates(m.state), at = (k, why) => t('edit.err.split-at', { at: String(k), why });
  ok(a > 100 && a < 300, 'the steel begins behind the end plate, not at the middle of the column', a);
  const was = JSON.stringify(m.state), r = m.change('split', (tx) => E.splitMembers(tx, [id.B], every(6000))), l = steel(m, r.pieces);
  near(l, [6000, 6000, part0.length - 12000], 'the first piece is 6000 of steel', 0.02); ok(plates(m.state) === p0, 'and the plates are where they were'); near([m.member(id.B).end[0]], [a + 6000], 'its line ends 6000 from the end plate');
  m.undo(); ok(JSON.stringify(m.state) === was, 'undone');
  refused(m, (tx) => E.splitMembers(tx, [id.B], every(5000)), at(5000, t('edit.err.split-hole')), 'the first cut through a hole');
  refused(m, (tx) => E.splitMembers(tx, [id.B], every(Math.round((9000 - a) / 2))), at(2 * Math.round((9000 - a) / 2), t('edit.err.split-conn', { id: 'j2 (Shear tab)' })).replace('j2', m.state.connections[1].id), 'the second cut through a connection');
  refused(m, (tx) => E.splitMembers(tx, [id.B], every(Math.round((11100 - a) / 3))), at(3 * Math.round((11100 - a) / 3), t('edit.err.split-welded', { name: id.P })), 'the third through a plate');
  m.change('cope', (tx) => tx.addCut(id.B, { kind: 'cope', end: 'end', side: 'top', length: 300, depth: 30 })); const T = build(m.state).byId.get(id.B).length;
  refused(m, (tx) => E.splitMembers(tx, [id.B], every((T - 100) / 2)), at(Math.round((T - 100) * 10) / 10, t('edit.err.split-cope')), 'the last one through a cope');
  let said = ''; try { m.change('x', (tx) => E.splitMembers(tx, [id.B], { kind: 'distance', x: a + 5000 })); } catch (e) { said = e.message; } ok(said === t('edit.err.split-hole'), 'the other ways to split say it as before', said);
});

await part('several members', () => {
  const { m, id } = make((tx, add) => { add('A', beam([0, 0, 0], [14400, 0, 0])); add('B', beam([9000, 1000, 0], [0, 1000, 0])); add('C', beam([0, 2000, 0], [6000, 2000, 0])); add('D', beam([0, 3000, 0], [9000, 3000, 0])); tx.setLocked(['m4'], true); });
  const ids = [id.A, id.B, id.C, id.D, 'm99'], was = JSON.stringify(m.state), P = E.splitPreview(m.state, ids, every(6000));
  ok(JSON.stringify(m.state) === was, 'the preview changes nothing');
  same(P.map((q) => q.lengths.map(Math.round)), [[6000, 6000, 2400], [6000, 3000], [], [], []], 'what each would become'); same(P.map((q) => q.why), ['', '', t('edit.err.split-long', { L: '6000', len: '6000' }), t('edit.err.locked'), t('model.err.member-gone')], 'and why not');
  same(P.map((q) => !!q.long), [false, false, true, false, false], 'one that is only not longer than a piece is told from the others');
  near(P[1].start, [9000, 1000, 0], 'the start is where it was drawn from', 200); ok(P[0].rings.length === 2 && P[0].rings[1].length === 4 && P[0].rings[1].flat().every((q) => Math.abs(q[0] - 12000) < 1e-6), 'a mark at each cut'); ok(P.every((q) => !q.short) && E.splitPreview(m.state, [id.A], every(7100))[0].short === 200, 'a piece shorter than the beam is deep is told');
  const r = m.change('split', (tx) => E.splitMembers(tx, ids, every(6000))); ok(r.done.length === 2 && r.pieces.length === 5 && r.skipped.length === 3, 'two are split and three are named'); near([m.member(id.B).start[0], m.member(id.B).end[0]], [9000, 3000], 'one drawn the other way is counted from its own start');
  let err = null; try { m.change('x', (tx) => E.splitMembers(tx, [id.C, id.D], every(6000))); } catch (e) { err = e; } ok(err?.skipped.length === 2 && err.message === err.skipped[0].why, 'when none can be done the reasons of all of them are there');
  const big = make((tx) => { for (let i = 0; i < 21; i++) tx.addMember(beam([0, i * 500, 0], [10000, i * 500, 0])); }).m, all = big.state.members.map((q) => q.id);
  refused(big, (tx) => E.splitMembers(tx, all, every(100)), t('edit.err.split-total', { n: 2100, max: E.MAX_SPLIT }), '2100 pieces at once'); const sum = (l) => E.splitPreview(big.state, l, every(100)).reduce((n, q) => n + q.count, 0); same([sum(all), sum(all.slice(1))], [2100, 2000], 'the preview counts them as the click does'); ok(big.change('split', (tx) => E.splitMembers(tx, all.slice(1), every(100))).pieces.length === 2000, '2000 are made');
});

await part('what is on it, and other kinds of member', () => {
  const { m, id } = make((tx, add) => {
    add('A', beam([0, 0, 0], [15000, 0, 0], { camber: 30, studs: { d: 19, length: 100, rows: 1, mode: 'even', s: 300 } })); add('R', { type: 'plate', profile: 'PL10x200', start: [0, 4000, 0], end: [3000, 4000, 0], bends: [{ at: 1000, angle: 90, r: 20 }] });
    add('V', { type: 'column', profile: 'W12x50', start: [0, 6000, 9000], end: [0, 6000, 0] }); tx.s.analysis = { cases: [{ name: 'D', loads: [{ type: 'udl', member: 'm1', dir: 'z', w: -5 }, { type: 'point', member: 'm1', dir: 'z', P: -20, a: 7000 }] }] };
  });
  const r = m.change('split', (tx) => E.splitMembers(tx, [id.A], every(6000))), L = m.state.analysis.cases[0].loads; same(r.pieces.length, 3, 'three pieces');
  near(r.camber[0].now, [4.8, 4.8, 1.2], 'the camber of each: 30 × (piece / 15000)²'); const udl = L.filter((q) => q.type === 'udl'), pt = L.find((q) => q.type === 'point'); ok(udl.length === 3 && udl.every((q) => q.w === -5) && pt.member === r.pieces[1] && Math.abs(pt.a - 1000) < 0.01, 'each load stays where it is', L);
  const v = m.change('split', (tx) => E.splitMembers(tx, [id.V], every(4000))); near(m.member(v.pieces[0]).end, [0, 6000, 5000], 'a column drawn from the top is counted from the top');
  const total = E.splitPreview(m.state, [id.R], every(1000))[0], fine = E.splitPreview(m.state, [id.R], every(1700))[0]; ok(total.why.startsWith(t('edit.err.split-at', { at: '1000', why: '' }).trim()), 'a cut in a bend is refused, and where', total.why); ok(!fine.why && fine.lengths.length === 2 && fine.rings.flat(2).every((q) => q.every(Number.isFinite)), 'beside it the plate is cut', fine.why);
  const { m: n } = make((tx) => { Bu.addBuiltup(tx, { P: [0, 0, 0], x: [1, 0, 0], d0: 300, d1: 600, L: 14400, bf: 200, tf: 12, tw: 8, weld: 6 }); }), web = n.state.members.find((q) => q.builtup).id, all = n.state.members.map((q) => q.id), p = E.splitPreview(n.state, all, every(6000));
  ok(p.length === 1 && p[0].id === web && !p[0].why, 'the three plates of a tapered beam are one', p); const q = n.change('split', (tx) => E.splitMembers(tx, all, every(6000))); near(span(n, q.pieces), [6000, 6000, 2400], 'and it is cut as one'); ok(n.state.members.length === 9, 'three beams of three plates');
  n.undo(); n.change('hole', (tx) => tx.addHole(web, { face: 'plate', x: 6000, y: -100, d: 20 })); refused(n, (tx) => E.splitMembers(tx, all, every(6000)), t('edit.err.split-at', { at: '6000', why: t('edit.err.split-hole') }), 'and a hole in its web is told with its place');
});

await part('the preview and the click agree', () => {
  let seed = 7; const rnd = (a, b) => { seed = (seed * 16807) % 2147483647; return a + (b - a) * seed / 2147483647; };
  const { m } = make((tx) => { for (let i = 0; i < 200; i++) { const L = rnd(1000, 20000), w = rnd(0, 6.28); const k = tx.addMember(beam([0, i * 3000, 0], [L * Math.cos(w), i * 3000 + L * Math.sin(w), rnd(-500, 500)])); if (i % 5 === 0) tx.addHole(k, { face: 'web', x: L / 2, y: 0, d: 22 }); } });
  const ids = m.state.members.map((q) => q.id), how = every(2750, 'both'), P = E.splitPreview(m.state, ids, how, { gap: 6 }), r = m.change('split', (tx) => E.splitMembers(tx, ids, how, { gap: 6 }));
  same(P.filter((q) => q.why).map((q) => [q.id, q.why]), r.skipped.map((q) => [q.id, q.why]), 'the same ones are left, for the same reason'); const lens = P.filter((q) => !q.why).flatMap((q) => q.lengths); near(steel(m, r.pieces), lens, 'and the pieces have the lengths that were shown', 0.05); ok(lens.length > 300, 'enough of them', lens.length);
});

// ---------------------------------------------------------------- concrete columns
const conc = (more = {}, fn = null) => { const m = new Md.Model(Md.emptyState('Columns')); let id; m.change('made', (tx) => { id = tx.addRc({ kind: 'column', name: 'K1', x: 0, y: 0, z0: 0, z1: 12000, w: 500, d: 500, phase: 2, ...more }); fn?.(tx, id); }); return { m, id }; };
const cut = (m, id, o) => m.change('split', (tx) => { const c = Rc.columnCuts(tx.s, id, o); return { ...c, ...tx.splitColumn(id, c.zs) }; });
await part('a concrete column', () => {
  const { m, id } = conc({ top: 'hook', start: 200, pu: 900 }), was = JSON.stringify(m.state), rec = (k) => m.state.rc.elements.find((q) => q.id === k), P = Rc.columnPreview(m.state, id, every(3000)), old = rec(id);
  ok(JSON.stringify(m.state) === was, 'its preview changes nothing'); near(P.lengths, [3000, 3000, 3000, 3000], 'four of 3 m'); ok(!P.why && P.lap > 300 && P.rings.length === 3, 'with the lap that it will have', P.why + P.lap);
  const r = cut(m, id, every(3000)), c = r.ids.map(rec); ok(r.ids[0] === id && c.length === 4 && m.state.rc.elements.length === 4, 'four columns, the first is the one it was');
  near(c.flatMap((q) => [q.z0, q.z1]), [0, 3000, 3000, 6000, 6000, 9000, 9000, 12000], 'one on another'); same(c.map((q) => q.top), ['splice', 'splice', 'splice', 'hook'], 'the bars of each go on, the last ends as the column did');
  same(c.map((q) => q.start ?? 0), [200, 0, 0, 0], 'where the bars begin over the foot belongs to the first'); ok(c.every((q) => q.phase === 2 && q.pu === 900 && JSON.stringify([q.long, q.ties, q.w, q.d, q.cover]) === JSON.stringify([old.long, old.ties, old.w, old.d, old.cover])), 'bars, ties, cover and phase are the same'); same(c.map((q) => q.name), ['K1', '', '', ''], 'the name stays with the first');
  const items = Rd.rcBuild(m.state).items; for (const it of items.slice(1)) { const q = it.checks.find((x) => x.id === 'lap-base'); ok(q && q.status !== 'fail' && q.vars.from === 'column', 'the lap from below is found and is long enough', q); } ok(items.slice(0, 3).every((it) => Math.abs(it.res.laps.find((l) => l.above).provided - r.lap) < 0.01), 'and it is the one that was shown');
  { const k = conc({ lap: 400, long: { bar: '#10', nw: 3, nd: 3 } }), q = Rc.columnPreview(k.m.state, k.id, every(3000)); near([q.lap, q.need, P.need], [400, 961.9, 0], 'a typed lap that is too short: how much is needed', 0.1); }
  const again = new Md.Model(JSON.parse(JSON.stringify(m.state))); ok(Rd.rcBuild(again.state).items.length === 4, 'read again from its text'); m.undo(); ok(JSON.stringify(m.state) === was, 'one undo puts it back');
  near(Rc.columnCuts(m.state, id, every(5000, 'start')).lengths, [2000, 5000, 5000], 'what is left over at the foot'); near(Rc.columnCuts(m.state, id, every(5000, 'both')).zs, [1000, 6000, 11000], 'or shared');
  const up = conc({ rise: 1100, crank: true }), u = cut(up.m, up.id, every(6000)).ids.map((k) => up.m.state.rc.elements.find((q) => q.id === k)); ok(u[0].rise === undefined && u[1].rise === 1100 && u[0].crank === undefined && u[1].crank === true, 'how far the bars go on and whether they bend is said of the top');
});
await part('columns that are left', () => {
  const why = (more, o, fn) => { const { m, id } = conc(more, fn), was = JSON.stringify(m.state); let said = ''; try { m.change('x', (tx) => Rc.columnCuts(tx.s, typeof more.pick === 'string' ? more.pick : id, o)); } catch (e) { said = e.message; } ok(JSON.stringify(m.state) === was, 'nothing changed'); return said; };
  const e = (k, v) => t('edit.err.split-' + k, v), is = (a, b, m) => ok(a === b, m, a + ' | ' + b), mid = every(6000);
  is(why({}, { ...mid, gap: 10 }), e('rc-gap'), 'a gap'); is(why({ bars: 'imported' }, mid), e('rc-file'), 'bars of a file'); is(why({}, every(200)), e('len', { min: '300' }), 'pieces of 200'); is(why({}, every(5900)), e('rc-rest', { n: '2', len: '5900', left: '200', min: '300' }), 'a remainder of 200'); is(why({ z1: 6000 }, mid), e('long', { L: '6000', len: '6000' }), 'not longer');
  is(why({ lapPlan: { mode: 'at', at: [4000] } }, mid), e('rc-laps'), 'laps that were placed'); is(why({ lapPlan: { mode: 'equal', at: [], free: [{ from: 1000, to: 2000 }] } }, mid), e('rc-laps'), 'a zone without laps');
  for (const mode of ['equal', 'stagger']) { const q = conc({ lapPlan: { mode, at: [4000], draw: 'ticks' } }); let r = null; try { r = cut(q.m, q.id, mid); } catch (x) { r = x.message; } ok(r?.ids?.length === 2 && q.m.state.rc.elements.every((c) => c.lapPlan.mode === mode && c.lapPlan.draw === 'ticks' && !c.lapPlan.at.length), 'places from before that are not in use, ' + mode + ': it is cut, and no piece keeps them', r); } is(why({}, every(6200, 'both')), '', 'shared, 2900 each'); is(why({}, every(11700, 'both')), e('rc-rest-both', { n: '1', len: '11700', left: '300', r: '150', min: '300' }), 'shared, 150 each'); ok(why({}, every(800)).startsWith(e('rc-lap', { len: '800', lap: '~' }).split('~')[0]) && !why({}, every(1000)), 'too low for the lap');
  const beams = (z) => (tx) => { tx.addRc({ kind: 'beam', name: 'V1', a: [-4000, 0, z], b: [4000, 0, z], w: 300, h: 600 }); };
  is(why({}, mid, beams(6300)), e('rc-floor', { at: '6000', name: 'V1' }), 'inside a beam'); is(why({}, mid, beams(6600)), e('rc-floor', { at: '6000', name: 'V1' }), 'at its underside'); is(why({}, mid, beams(6000)), '', 'at its top it is cut'); is(why({}, mid, beams(5900)), '', 'over it too');
  const slab = (o) => (tx) => { tx.addRc({ kind: 'slab', name: 'L1', x: 0, y: 0, z: 6100, L: 8000, B: 8000, t: 200, ...o }); };
  is(why({}, mid, slab({})), e('rc-floor', { at: '6000', name: 'L1' }), 'inside a slab'); is(why({}, mid, slab({ x: 9000 })), '', 'a slab beside it'); is(why({}, mid, slab({ open: [{ x: 0, y: 0, w: 900, h: 900 }] })), '', 'through an opening'); is(why({}, mid, slab({ x: 0, y: 0, outline: [[1000, -3000], [5000, -3000], [5000, 3000], [-4000, 3000], [-4000, 1000], [1000, 1000]] })), '', 'in the corner an L leaves free');
  // a slab that takes only a part of the column, by its edge or a corner; one that only touches it does not count
  for (const [x, more, inside] of [[4000, {}, 1], [4001, {}, 1], [4050, {}, 1], [4240, {}, 1], [4249, {}, 1], [4250, {}, 0], [4300, {}, 0], [4300, { rot: 45 }, 1], [4360, { rot: 45 }, 0], [-4240, {}, 1], [-4250, {}, 0]]) is(why(more, mid, slab({ x })), inside ? e('rc-floor', { at: '6000', name: 'L1' }) : '', 'a slab with its edge at ' + (x - Math.sign(x) * 4000) + (more.rot ? ', the column turned' : ''));
  is(why({}, mid, slab({ x: 4200, y: 4200 })), e('rc-floor', { at: '6000', name: 'L1' }), 'only its corner is in the column'); is(why({}, mid, slab({ rot: 90, x: 0, y: 4240 })), e('rc-floor', { at: '6000', name: 'L1' }), 'a turned slab');
  const holes = (l) => slab({ open: l.map(([x, y, w, h]) => ({ x, y, w, h })) }); is(why({}, mid, holes([[0, 0, 400, 900]])), e('rc-floor', { at: '6000', name: 'L1' }), 'an opening narrower than the column'); is(why({}, mid, holes([[0, 0, 500, 500]])), '', 'one of its size'); is(why({}, mid, holes([[-200, 0, 500, 900], [200, 0, 500, 900]])), '', 'two that go one over the other'); is(why({}, mid, holes([[-300, 0, 400, 900], [300, 0, 400, 900]])), e('rc-floor', { at: '6000', name: 'L1' }), 'two with a strip of slab between them');
  is(why({}, mid, slab({ outline: [[240, -3000], [5000, -3000], [5000, 3000], [-4000, 3000], [-4000, 1000], [240, 1000]] })), e('rc-floor', { at: '6000', name: 'L1' }), 'the inner corner of an L that comes 10 mm into it');
  const { m, id } = conc({}, (tx) => { tx.addRc({ kind: 'beam', a: [0, 0, 3000], b: [6000, 0, 3000] }); }), b = m.state.rc.elements[1].id; let said = ''; try { Rc.columnCuts(m.state, b, mid); } catch (x) { said = x.message; } is(said, e('rc-beam'), 'a concrete beam'); is(Rc.columnPreview(m.state, 'r99', mid).why, t('rc.err.gone'), 'one that is gone');
  m.change('corbel', (tx) => { tx.s.corbels = Cb.cleanCorbels([{ id: 'cb1', name: 'C', h: 400, h1: 200, proj: 200, host: { el: id, face: 0, z: 8000 } }]); });
  let s2 = ''; try { Rc.columnCuts(m.state, id, every(7800, 'end')); } catch (x) { s2 = x.message; } is(s2, e('rc-corbel', { at: '7800' }), 'through a corbel'); const r = cut(m, id, mid); same(m.state.corbels[0].host, { el: r.ids[1], face: 0, z: 8000 }, 'a corbel goes with the piece it stands on');
  const h = conc({}); h.m.change('bar', (tx) => { tx.s.rc.placed = [{ id: 'b1', host: h.id }]; }); let s3 = ''; try { Rc.columnCuts(h.m.state, h.id, mid); } catch (x) { s3 = x.message; } is(s3, e('rc-hand'), 'bars placed by hand');
});

await part('in a live session', async () => {
  const { createLive } = await load('live.js'), a = new Md.Model(Md.starterState('Live')); let b1, c1;
  a.change('made', (tx) => { b1 = tx.addMember(beam([0, 0, 3000], [14400, 0, 3000])); c1 = tx.addRc({ kind: 'column', name: 'K1', x: 0, y: 5000, z0: 0, z1: 12000, w: 500, d: 500 }); });
  const b = new Md.Model(Md.starterState('B')), A = createLive(() => a), B = createLive(() => b), sent = []; B.load(A.snapshot());
  A.bind({ c: 1, undoStack: [], redoStack: [], pending: [], on() {}, localChange: (s) => sent.push(s), undo: () => false, redo: () => false, canUndo: () => false, canRedo: () => false });
  a.change('split', (tx) => { E.splitMembers(tx, [b1], every(6000)); tx.splitColumn(c1, Rc.columnCuts(tx.s, c1, every(3000)).zs); });
  ok(sent.length === 1, 'steel and concrete in one click are one edit', sent.length); for (const s of sent) { ok(!B.validate(s.ops), 'that the others take in'); B.apply(s.ops, 'remote'); }
  ok(A.hash() === B.hash() && b.state.members.length === 3 && b.state.rc.elements.length === 4, 'and both have the same model', [b.state.members.length, b.state.rc.elements.length]);
});
await part('the IFC', async () => {
  const Ifc = await load('ifc.js'), { m, id } = conc(), k = m.change('b', (tx) => tx.addMember(beam([0, 5000, 3000], [14400, 5000, 3000])));
  const out = () => { const b = Object.assign(build(m.state), { rc: Rd.rcBuild(m.state) }); return String(Ifc.writeIfc(m.state, b, Object.assign(markParts(b), { footingMark: new Map() }), b.rc.schedule, { now: new Date('2026-01-01T00:00:00Z') })); }, n = (s, w) => s.split('=' + w + '(').length - 1;
  const was = out(); cut(m, id, every(3000)); m.change('s', (tx) => E.splitMembers(tx, [k], every(6000))); const now = out();
  same([n(was, 'IFCCOLUMN'), n(was, 'IFCBEAM'), n(now, 'IFCCOLUMN'), n(now, 'IFCBEAM')], [1, 1, 4, 3], 'each piece is written as a column or a beam of its own'); ok(!/NaN|undefined/.test(now.replace(/'[^']*'/g, '')), 'with real numbers');   // not in the texts: an identity drawn at random can have these letters
});

await part('words', () => {
  const src = ['edit-ui.js', 'edit-members.js', 'rc-cut.js'].map((f) => fs.readFileSync(path.join(APP, f), 'utf8')).join('\n'), en = words('en'), keys = Object.keys(en).filter((k) => /^edit\.(split\.(every|rc)|done\.split\.left|err\.split-)/.test(k)), holes = (v) => [...new Set(JSON.stringify(v).match(/\{\w+\}/g) || [])].sort().join();
  for (const l of ['es-MX', 'es-ES']) { const w = words(l), bad = keys.filter((k) => !w[k] || holes(w[k]) !== holes(en[k])); ok(!bad.length, 'every new message is in ' + l + ' with the same blanks', bad); }
  const used = [...src.matchAll(/'(edit\.split\.(?:every|rc)[\w.-]*)'/g)].map((q) => q[1]); ok(used.length > 15 && used.every((k) => en[k] || keys.some((q) => q.startsWith(k))), 'and every one that is used is there');
});

console.log(`split-every: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
