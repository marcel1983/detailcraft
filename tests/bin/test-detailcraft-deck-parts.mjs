#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-deck-parts.mjs — steel deck where one thing touches another: a divided deck whose slab is typed to another place or size (cover/deck-refit.js), the fasteners on the line that two decks share, side laps at an opening,
 * typed places on a ripped sheet, two beams side by side, and what is done at an opening when the slab goes or a cut goes through it. Counts worked by hand. Invented floors only.
 *   node bin/test-detailcraft-deck-parts.mjs [--build dev]
 */
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), arg = (k) => { const i = process.argv.indexOf(k); return i < 0 ? null : process.argv[i + 1]; };
const APP = process.env.DETAILCRAFT_APP || path.join(ROOT, 'public_html/assets/apps/detailcraft', arg('--build') || 'dev'), load = (f) => import(pathToFileURL(path.join(APP, f)).href), I = await load('i18n.js');
I.init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
let pass = 0, fail = 0;
const say = (v) => String(typeof v === 'string' ? v : JSON.stringify(v)).slice(0, 700), ok = (c, m, x = '') => { if (c) pass++; else { fail++; console.log('FAIL ' + m + (x === '' ? '' : ' — ' + say(x))); } };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m, say(a) + ' vs ' + say(b)), near = (a, b, m, tol = 0.01) => ok([a].flat().length === [b].flat().length && [a].flat().every((v, i) => Math.abs(v - [b].flat()[i]) <= tol), m, `${a} vs ${b}`);
const part = async (name, fn) => { try { await fn(); } catch (e) { ok(false, name + ': ' + String(e.stack).split('\n').slice(0, 4).join(' | ')); } };
const Md = await load('model.js'), Bu = await load('build.js'), Cb = await load('cover/cover-build.js'), De = await load('cover/deck.js'), Ds = await load('cover/deck-supports.js'), Cl = await load('cover/cover-list.js'), Pl = await load('cover/place.js'), Co = await load('cover/cover-rec.js'), Xf = await load('transform.js'), { SPARE } = await load('site-bolts.js');

const BAY = 9144, T = 165.1, Z = 4000, W = 914.4, at3 = [0, 3048, 6096, 9144];
/** A slab from 0, 0 with beams across its x, and its deck. */
function floor({ L = BAY, B = BAY, x = at3, slab = {}, o = {}, more = null } = {}) {
  const m = new Md.Model(Md.emptyState('Deck')), id = {};
  m.change('made', (tx) => { for (const v of x) tx.addMember({ type: 'beam', profile: 'W16x31', position: 'top', start: [v, 0, Z - T], end: [v, B, Z - T] }); id.s = tx.addRc({ kind: 'slab', name: 'S-1', x: L / 2, y: B / 2, z: Z, L, B, t: T, bot: { on: false }, ...slab }); more?.(tx); });
  const { deck = {}, ...rest } = o, w = Ds.deckFor(m.state, built(m), id.s, { shape: 'C3', label: '22', ...rest, deck: deck, dir: 0 }); m.change('deck', (tx) => { id.d = tx.addCover(w); }); return { m, id };
}
const built = (m) => { const b = Bu.build(m.state); b.covers = Cb.coversMade(m.state, b); return b; }, el = (m, id) => m.state.rc.elements.find((e) => e.id === id), of = (m, id) => m.state.covers.find((w) => w.id === id), made = (m, id) => built(m).covers.get(id), whys = (M) => M.problems.map((p) => p.why), sum = (l) => l.reduce((a, b) => a + b, 0);
function cut(S, u) { const r = Pl.divide(made(S.m, S.id.d), u); S.m.change('divide', (tx) => { tx.editCover(S.id.d, r.patch); S.id.e = tx.addCover(r.more); }); return S; }
const area = (S) => sum([S.id.d, S.id.e].map((id) => made(S.m, id).laid.area.covered)) / 1e6, corners = (M) => M.laid.pieces.flatMap((p) => [[p.u0, p.s0], [p.u1, p.s1]].map((q) => Co.pointAt(M.plane, q)));
const split = (o = {}) => { const S = floor(o), M = made(S.m, S.id.d); return cut(S, M.laid.pieces[4].u1); };

await part('a divided deck goes with its slab', () => {
  const S = split(), full = area(S), A = [S.id.d, S.id.e].map((id) => corners(made(S.m, id))); near(full, 83.612736, 'both parts are the slab', 1e-3);
  const alike = (name, patch, f) => { S.m.change('typed', (tx) => tx.updateRc(S.id.s, patch)); near(area(S), full, name + ': all of it has deck', 1e-3); [S.id.d, S.id.e].forEach((id, i) => { const M = made(S.m, id), B = corners(M); eq(whys(M).filter((k) => /^deck-(out|off|part|line)/.test(k)), [], name + ': nothing to say'); ok(A[i].every((p) => B.some((q) => Math.hypot(...f(p).map((v, k) => v - q[k])) < 0.05)), name + ': every sheet where it was on the slab', [A[i][0], B[0]]); }); S.m.undo(); };
  alike('3000, 3000', { x: 7572, y: 7572 }, ([x, y, z]) => [x + 3000, y + 3000, z]); alike('60 m away', { x: 64572, y: 64572 }, ([x, y, z]) => [x + 60000, y + 60000, z]); alike('a quarter turn', { rot: 90 }, ([x, y, z]) => [4572 - (y - 4572), x, z]); alike('higher', { z: Z + 300 }, ([x, y, z]) => [x, y, z + 300]);
  const grown = (name, patch, want) => { S.m.change('typed', (tx) => tx.updateRc(S.id.s, patch)); near(area(S), want, name, 1e-3); S.m.undo(); }; grown('a larger slab', { L: 12192, B: 12192 }, 148.644864); grown('a smaller one', { L: 6000, B: 6000 }, 36); grown('turned and larger at once', { rot: 30, L: 10000, B: 10000 }, 100);
  grown('another outline', { outline: [[-4572, -4572], [4572, -4572], [4572, 5572], [-4572, 4572]] }, 83.612736 + 9.144 / 2); eq(area(S), full, 'and undone it is as it was');
  const line = made(S.m, S.id.d).ring.map((p) => p[0]), edge = [Math.min(...line), Math.max(...line)]; S.m.change('typed', (tx) => tx.updateRc(S.id.s, { L: 12192, B: 12192 })); const M = [S.id.d, S.id.e].map((id) => made(S.m, id).ring.map((p) => p[0])); ok(M.every((v) => edge.some((u) => v.some((x) => Math.abs(x - u) < 0.01))), 'the cut stays where it was'); S.m.undo();
});
await part('a whole deck goes along as one that is dragged', () => {
  const O = { deck: { cuts: { '-2': [3048] } } }, S = floor({ o: { ...O, max: 7620 } }), D = floor({ o: { ...O, max: 7620 } }), x = { x: 4572 + 10000, y: 4572 - 700, rot: 20 }, turn = Xf.rotateXf([4572, 4572], 20), go = Xf.moveXf(10000, -700, 0), refs = (m, s) => [...m.state.members.map((q) => ({ kind: 'member', id: q.id })), { kind: 'rc', id: s }];
  for (const xf of [turn, go]) { D.m.change('t', (tx) => Xf.transformRefs(tx, D.m.state, refs(D.m, D.id.s), xf)); S.m.change('t', (tx) => Xf.transformRefs(tx, S.m.state, refs(S.m, S.id.s).filter((r) => r.kind === 'member'), xf)); } S.m.change('typed', (tx) => tx.updateRc(S.id.s, x));
  const a = of(S.m, S.id.d), b = of(D.m, D.id.d); near(a.start, b.start, 'the start line'); near(Object.values(a.deck.cuts).flat(), Object.values(b.deck.cuts).flat(), 'the joint put by hand'); eq(whys(made(S.m, S.id.d)).includes('joint-off'), false, 'is still on its beam');
  const before = JSON.stringify(a); S.m.change('thicker', (tx) => tx.updateRc(S.id.s, { t: 200, z: Z + 34.9 })); eq(JSON.stringify(of(S.m, S.id.d)), before, 'depth alone changes nothing of it');
});
await part('a part that is not under its slab, and a slab with deck under a part', () => {
  const S = split(), P = of(S.m, S.id.d).outline; S.m.change('by hand', (tx) => tx.editCover(S.id.d, { outline: P.map(([u, s]) => [u, s + 60000]) })); const M = made(S.m, S.id.d); eq([M.laid.pieces.length, whys(M)], [0, ['deck-off']], 'beside it there are no sheets'); S.m.undo();
  S.m.change('by hand', (tx) => tx.editCover(S.id.d, { outline: P.map(([u, s]) => [u, s + 2000]) })); const q = made(S.m, S.id.d).problems.find((p) => p.why === 'deck-out'); near(q?.vars.d, 2000, 'how far it goes past it'); S.m.undo();
  eq([...built(S.m).covers.values()].flatMap(whys).filter((k) => k === 'deck-part'), [], 'both parts'); S.m.change('del', (tx) => tx.removeCovers([S.id.e])); eq(whys(made(S.m, S.id.d)).filter((k) => k === 'deck-part'), ['deck-part'], 'one of them is gone'); S.m.change('whole', (tx) => tx.editCover(S.id.d, { outline: null })); eq(whys(made(S.m, S.id.d)).includes('deck-part'), false, 'under all of it again'); near(made(S.m, S.id.d).laid.area.covered / 1e6, 83.612736, 'with all its sheets', 1e-3);
});

await part('the line that two decks share has one row', () => {
  const o = { shape: 'C15', deck: { pattern: '36/7', sideEvery: 914.4 } }, one = floor({ o }), F = made(one.m, one.id.d).fix; eq([F.support.n, F.side.n, F.side.laps], [244, 81, 9], 'whole: 61 on each of four beams, 3 x 3 x 9');
  const S = split({ o }), L = [...built(S.m).covers.values()].map((m) => m.fix); eq([sum(L.map((f) => f.support.n)), sum(L.map((f) => f.side.n)), sum(L.map((f) => f.side.laps)), sum(L.map((f) => f.total))], [244, 81, 9, 325], 'divided it is the same'); eq(L.map((f) => f.support.more), L.map((f) => Math.ceil(f.support.n * SPARE / 100 - 1e-9)), 'with its spares');
  const C = Cl.countCovers({ state: S.m.state, built: built(S.m) }); eq(C.screws.map((q) => [q.use, q.n]), [['support', 244], ['side', 81]], 'and in the list');
  S.m.change('other', (tx) => tx.editCover(S.id.e, { deck: { pattern: '36/5' } })); const d = [...built(S.m).covers.values()].map((m) => m.fix.support.n); eq(d, [4 * 31, 4 * 21], 'of two patterns each has its own');
  // two slabs side by side along their sheets, on the same beams: 18288 wide
  const T2 = floor({ o, more: (tx) => { for (const v of at3) tx.addMember({ type: 'beam', profile: 'W16x31', position: 'top', start: [v, BAY, Z - T], end: [v, 2 * BAY, Z - T] }); tx.addRc({ kind: 'slab', x: BAY / 2, y: BAY * 1.5, z: Z, L: BAY, B: BAY, t: T, bot: { on: false } }); } }), s2 = T2.m.state.rc.elements[1].id; T2.m.change('two', (tx) => tx.addCover(Ds.deckFor(T2.m.state, built(T2.m), s2, { shape: 'C15', dir: 0, deck: o.deck })));
  const two = [...built(T2.m).covers.values()].map((m) => m.fix); eq([sum(two.map((f) => f.support.n)), sum(two.map((f) => f.side.n))], [4 * 121, 9 * 19], 'of two slabs too: 121 on each beam, 19 laps');
});

await part('side laps and openings', () => {
  const o = { shape: 'C15', deck: { pattern: '36/7', sideEvery: 300 } }; eq(made(...Object.values(two(floor({ o })))).fix.side.n, 270, 'without one'); const S = floor({ o, slab: { open: [{ x: 0, y: 0, w: 2400, h: 1500 }] } }), f = made(S.m, S.id.d).fix; eq([f.side.n, f.side.laps], [262, 10], '8 laps of 30, and one in two parts of 11: none is in the opening');
  const small = floor({ o, slab: { open: [{ x: 0, y: 0, w: 200, h: 200 }] } }); eq(made(small.m, small.id.d).fix.side.n, 270, 'one cut on site leaves the lap');
});
function two({ m, id }) { return { m, id: id.d }; }

await part('typed places on a ripped sheet', () => {
  const n = (B, places, pattern, shape = 'C15') => { const S = floor({ B, o: { shape, deck: places ? { places } : { pattern } } }); return made(S.m, S.id.d).fix.support.n; };
  eq(n(BAY + 300, [0, 50, 100, 150, 200, 914.4]), 4 * (51 + 4), 'four of them lie on the 300 that are left'); eq(n(BAY + 300, null, '36/7'), 252, 'a pattern takes its share: 4 x (61 + 2)'); eq(n(BAY + 450, [0, 152.4, 304.8, 914.4], null), 4 * (31 + 2), 'two on 450'); eq(n(BAY + 300, [0, 700, 914.4]), 4 * 21 , 'none on it beside the one it shares'); eq(n(BAY, [0, 304.8, 609.6, 914.4], null, 'C3'), 124, 'alike, as the pattern');
});

await part('two beams side by side', () => {
  const g = (gap) => { const S = floor({ x: [0, 3000, 3000 + gap, 6000], L: 6000, B: 6000, o: { max: 4000 } }), M = made(S.m, S.id.d); return { M, s: M.supports.map((q) => q.s), j: [...new Set(M.laid.joints.map((q) => q.s))] }; }, b = 140.5 / 2;
  const a = g(190); near(a.s, [0, 3000, 3190, 6000], 'with air between their flanges they are two lines', 0.5); ok(a.j.every((s) => Math.abs(s - 3000) < b - 38 || Math.abs(s - 3190) < b - 38), 'a joint is over one of them and not over the air', a.j); eq(g(160).s.length, 4, 'also nearer'); eq(g(141).s.length, 3, 'two that touch are one');
});

await part('what is done at an opening', () => {
  const slab = { open: [{ x: -2000, y: 2000, w: 800, h: 900 }, { x: 0, y: 0, w: 1200, h: 1000 }] }, treats = [{ x: -2000, y: 2000, treat: 'framed', note: 'L3x3 all round' }, { x: 0, y: 0, treat: 'bars' }], S = floor({ slab, o: { deck: { treats } } }), has = (w) => (w.open || []).map((o) => [o.w, o.treat ?? '', o.note ?? '']), want = [[900, 'framed', 'L3x3 all round'], [1000, 'bars', '']];
  const free = Pl.byPoints(of(S.m, S.id.d), made(S.m, S.id.d)); eq(has(free), want, 'by points it keeps them (w is across the ribs)'); S.m.change('del', (tx) => tx.removeRc([S.id.s])); eq(has(of(S.m, S.id.d)), want, 'and when its slab is deleted'); const M = made(S.m, S.id.d); eq([M.treats.map((q) => [q.treat, q.note]), whys(M).includes('deck-open')], [[['framed', 'L3x3 all round'], ['bars', '']], false], 'and says so');
  const r = new Md.Model(); r.load(S.m.toJSON()); eq(has(r.state.covers[0]), want, 'also out of the file'); S.m.undo(); const again = new Md.Model(); again.load(S.m.toJSON()); again.change('del', (tx) => tx.removeRc([S.id.s])); eq(has(again.state.covers[0]), want, 'and of one that was opened with its slab');
  const bare = floor({ slab }); eq(of(bare.m, bare.id.d).was.treats, undefined, 'nothing is written where nobody said anything'); eq(Co.cleanCover({ ...of(S.m, S.id.d), was: { ...of(S.m, S.id.d).was, treats: [{ treat: 'x' }] } }).was.treats, undefined, 'nor what does not fit its openings'); eq(Co.cleanCover({ kind: 'roof', shape: 'R101', plane: { o: [0, 0, 0], u: [1, 0, 0], s: [0, 1, 0] }, outline: [[0, 0], [5000, 0], [5000, 5000]], open: [{ kind: 'hole', u: 100, s: 100, w: 200, h: 200, note: 'n' }] }).open[0].note, undefined, 'of a roof it is not kept');
});
await part('an opening that a cut goes through', () => {
  const open = [{ x: 0, y: 0, w: 1200, h: 1000 }], S = floor({ slab: { open } }); cut(S, made(S.m, S.id.d).laid.pieces.filter((p) => p.notches.length)[0].u1); const L = () => [...built(S.m).covers.values()], X = () => ({ state: S.m.state, built: built(S.m) });
  eq(L().map((m) => m.treats.length), [1, 1], 'both parts have it'); eq(L().map((m) => m.problems.filter((p) => p.why === 'deck-open').length), [1, 0], 'it is asked once'); eq(Cl.countOpens(X()).map((q) => [q.w, q.h, q.n]), [[1200, 1000, 1]], 'and is one in the list');
  for (const id of [S.id.d, S.id.e]) { S.m.change('said', (tx) => tx.editCover(id, { deck: { treats: [{ x: 0, y: 0, treat: 'framed' }] } })); eq([L().map((m) => m.treats[0].treat), L().flatMap(whys).includes('deck-open'), Cl.countOpens(X()).map((q) => [q.treat, q.n])], [['framed', 'framed'], false, [['framed', 1]]], 'said at ' + (id === S.id.d ? 'the one' : 'the other') + ' it is said of both'); S.m.undo(); }
});

await part('a direction that is no angle', () => { eq([De.turned(1e308), De.turned(-1e300), De.turned(Number.MAX_VALUE)].map((v) => v >= 0 && v < 360), [true, true, true], 'however large'); eq([De.turned(370.12345678), De.turned(-20), De.turned(360), De.turned(359.99999)], [10.1235, 340, 0, 0], 'as before'); });

console.log(`deck parts: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
