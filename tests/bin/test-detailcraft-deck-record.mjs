#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-deck-record.mjs — the record of a steel deck (cover/deck.js, cover/cover-rec.js) in all that keeps a list: the file, what is typed and what comes from outside, moving, turning and mirroring with its slab,
 * copies, its slab deleted, its area divided, two windows at once, comparing, merging, the older copy. By keys and numbers, not by sentences. Invented floors only.
 *   node bin/test-detailcraft-deck-record.mjs [--build dev]
 */
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), arg = (k) => { const i = process.argv.indexOf(k); return i < 0 ? null : process.argv[i + 1]; };
const APP = process.env.DETAILCRAFT_APP || path.join(ROOT, 'public_html/assets/apps/detailcraft', arg('--build') || 'dev'), load = (f) => import(pathToFileURL(path.join(APP, f)).href), I = await load('i18n.js'), t = I.t;
I.init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
process.env.HISTORY_VERIFY = '1';
let pass = 0, fail = 0;
const say = (v) => String(typeof v === 'string' ? v : JSON.stringify(v)).slice(0, 700), ok = (c, m, x = '') => { if (c) pass++; else { fail++; console.log('FAIL ' + m + (x === '' ? '' : ' — ' + say(x))); } };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m, say(a) + ' vs ' + say(b)), near = (a, b, m, tol = 1e-6) => ok([a].flat().length === [b].flat().length && [a].flat().every((v, i) => Math.abs(v - [b].flat()[i]) <= tol), m, `${a} vs ${b}`);
const thrown = (f) => { try { f(); return null; } catch (e) { return e.message; } }, copy = (x) => JSON.parse(JSON.stringify(x)), part = async (name, fn) => { try { await fn(); } catch (e) { ok(false, name + ': ' + String(e.stack).split('\n').slice(0, 4).join(' | ')); } };
const Md = await load('model.js'), Bu = await load('build.js'), Cb = await load('cover/cover-build.js'), Co = await load('cover/cover-rec.js'), De = await load('cover/deck.js'), Pl = await load('cover/place.js'), T = await load('transform.js'), Cl = await load('clipboard.js'), Ar = await load('array.js'), Lv = await load('live.js'), Di = await load('cmp-diff.js'), Me = await load('cmp-merge.js'), Ol = await load('older-copy.js'), Mk = await load('marks.js');

const Z = 4000, TH = 165.1, W = 914.4, P = [[0, 0], [9144, 0], [7144, 9144], [0, 9144]];
/** A slab of 9144 each way, its beams across x, and its deck. */
function site({ dir = 0, slab = {}, deck = {}, ...o } = {}) {
  const m = new Md.Model({ ...Md.emptyState('Deck'), uid: '0123456789abcdef' }), id = {}; m.change('made', (tx) => { for (const x of [0, 3048, 6096, 9144]) tx.addMember({ type: 'beam', profile: 'W16x31', position: 'top', start: [x, 0, Z - TH], end: [x, 9144, Z - TH] }); id.s = tx.addRc({ kind: 'slab', name: 'S-1', x: 4572, y: 4572, z: Z, L: 9144, B: 9144, t: TH, bot: { on: false }, ...slab }); });
  m.change('deck', (tx) => { id.d = tx.addCover({ ...ON(m, id.s, { dir, ...deck }), ...o }); }); return { m, id };
}
const elOf = (m, id) => m.state.rc.elements.find((e) => e.id === id), ON = (m, s, deck = {}) => { const F = De.slabFace(elOf(m, s), { deck }); return { kind: 'deck', on: { slab: s }, was: { plane: F.plane, outline: F.ring }, shape: 'C3', start: -9144, deck }; };
const built = (m) => { const b = Bu.build(m.state); b.covers = Cb.coversMade(m.state, b); return b; }, made = (m, id) => built(m).covers.get(id), of = (m, id) => m.state.covers?.find((w) => w.id === id), version = (m) => JSON.parse(m.toJSON()).version, reopen = (m) => { const n = new Md.Model(), r = n.load(m.toJSON()); return Object.assign(n, { said: r.warnings }); };
const joined = (m) => { const b = built(m), marks = Mk.markParts(b); marks.footingMark = new Map(); return { state: m.state, built: b, marks }; }, edit = (m, id, x) => m.change('e', (tx) => tx.editCover(id, x));
/** Each sheet by its corners in space. */
const sheets = (M) => M.laid.pieces.map((p) => [[p.u0, p.s0], [p.u1, p.s0], [p.u1, p.s1], [p.u0, p.s1]].map((q) => Co.pointAt(M.plane, q)));
/** Is every sheet of the one on the image of a sheet of the other, as many of both? */
const onImage = (A, B, f) => { const L = sheets(A).map((c) => c.map(f)), R = sheets(B); return L.length === R.length && L.every((c) => R.some((r) => c.every((p) => r.some((q) => Math.hypot(...p.map((v, i) => v - q[i])) < 0.01)))); };

await part('the file', () => {
  const m = new Md.Model(Md.emptyState('Bare')); let s, c; m.change('a', (tx) => { s = tx.addRc({ kind: 'slab', name: 'S', x: 0, y: 0, z: 0, L: 5000, B: 5000, t: 150 }); }); const bare = m.toJSON(), v = version(m); m.change('c', (tx) => { c = tx.addCover({ kind: 'roof', plane: { o: [0, 0, 0], u: [1, 0, 0], s: [0, 1, 0] }, outline: [[0, 0], [5000, 0], [5000, 5000], [0, 5000]], shape: 'R101' }); }); eq(version(m), 66, 'sheets without a deck are what they were'); m.undo(); eq(m.toJSON(), bare, 'and so is a slab');
  m.change('b', (tx) => tx.updateRc(s, { bot: { on: false } })); eq([version(m), Md.VERSION_LAST >= Md.VERSION_DECK, v < 66], [73, true, true], 'a slab without bottom bars: 73'); m.undo(); ok(c, 'made');
  const S = site({ deck: { places: [0, 300, 914.4], cuts: { '-1': [3048], 2: [6096, 3048] }, treats: [{ x: 0, y: 0, treat: 'bars', note: 'two 1/2 in' }] } }), n = reopen(S.m); eq([version(S.m), n.said], [73, []], 'with a deck, 73, and it opens'); eq(n.state.covers, S.m.state.covers, 'as it was'); eq(JSON.parse(n.toJSON()).covers, JSON.parse(S.m.toJSON()).covers, 'and is written the same'); eq(of(S.m, S.id.d).deck.cuts, { 2: [3048, 6096], '-1': [3048] }, 'its joints, in order');
});

await part('from outside', () => {
  const on = { slab: 'a1' }, was = { plane: { o: [0, 0, 0], u: [0, -1, 0], s: [1, 0, 0] }, outline: [[0, 0], [1000, 0], [1000, 1000], [0, 1000]] }, C = (deck, o = {}) => Co.cleanCover({ kind: 'deck', on, was, shape: 'C3', deck, ...o });
  eq([C({ dir: 'x' }).deck, C({ dir: NaN }).deck, C({ dir: 370.12345678 }).deck, C({ dir: -20 }).deck, C({ dir: 360 }).deck], [undefined, undefined, { dir: 10.1235 }, { dir: 340 }, { dir: 0 }], 'a direction'); eq([[5, 3], [0, 10], [0, 400, 300, 914.4], 'x', [0], Array.from({ length: 60 }, (_, i) => i)].map((places) => C({ places }).deck), Array(6).fill(undefined), 'places that are none'); eq(C({ places: [0, 300, 914], pattern: '36/4' }).deck, { places: [0, 300, 914] }, 'never both');
  const evil = JSON.parse('{"__proto__":[1],"constructor":[1],"x":[1],"1.5":[1],"99999":[1],"-0":[1],"3":["a",5,5,4],"-2":[7],"4":7}'), w = C({ cuts: evil }); eq(w.deck.cuts, { 3: [4, 5], '-2': [7] }, 'joints of no sheet'); eq({}.polluted ?? Object.prototype[0], undefined, 'nothing else is touched'); eq(C({ treats: [null, 5, { x: 'a', y: 0, treat: 'bars' }, { x: 1, y: 2, treat: 'evil' }, { x: 1, y: 2, treat: 'none', note: 'a\u202eb' }] }).deck.treats, [{ x: 1, y: 2, treat: 'none', note: 'a b' }], 'treatments'); eq([C({ low: 5 }).deck, C({ low: 'x' }).deck, C({ low: 150 }).deck], [undefined, undefined, { low: 150 }], 'the low rib');
  eq([C({}, { ends: 'lap', lap: 100 }).ends, C({}, { ends: 'lap', lap: 100 }).lap], [undefined, undefined], 'laps under a slab are read as butts'); const free = Co.cleanCover({ kind: 'deck', ...was, shape: 'B', ends: 'lap', lap: 75, deck: { dir: 30, treats: [{ x: 0, y: 0, treat: 'bars' }], cuts: { 0: [500] } } }); eq([free.ends, free.lap, free.deck], ['lap', 75, { cuts: { 0: [500] } }], 'without a slab: laps, and no direction'); eq(Co.cleanCover({ kind: 'roof', ...was, shape: 'R101', deck: { dir: 3 } }).deck, undefined, 'a roof has none of it');
});

await part('typed', () => {
  const { m, id } = site(), no = (x, k, v = {}) => eq(thrown(() => edit(m, id.d, x)), t('cover.err.' + k, v) , k), before = copy(m.state.covers); for (const x of [{ ends: 'lap' }, { deck: { places: [0, 200] } }, { deck: { places: [5, 3] } }, { deck: { low: 10 } }, { deck: { low: 290 } }]) ok(thrown(() => edit(m, id.d, x)), 'refused ' + JSON.stringify(x)); eq(m.state.covers, before, 'and nothing is changed'); void no;
  eq([['ends', 'lap', 'deck-lap'], ['low', 290, 'deck-low'], ['places', [0, 200], 'deck-places']].map(([k, v, q]) => { const r = Co.patchCover(of(m, id.d), k === 'ends' ? { ends: v } : { deck: { [k]: v } }); return [r.why === q, r.vars]; }), [[true, {}], [true, { min: 20, max: 284.8 }], [true, { max: 914.4 }]], 'with what is allowed');
  edit(m, id.d, { deck: { pattern: '36/4' } }); edit(m, id.d, { deck: { places: [0, 914.4] } }); eq(of(m, id.d).deck, { dir: 0, places: [0, 914.4] }, 'what was typed last stays'); edit(m, id.d, { deck: { pattern: '36/4' } }); eq(of(m, id.d).deck, { pattern: '36/4', dir: 0 }, 'either way'); edit(m, id.d, { deck: { low: 150 } }); edit(m, id.d, { deck: { low: null } }); eq(of(m, id.d).deck.low, undefined, 'taken away');
  ok(thrown(() => m.change('2', (tx) => tx.addCover(ON(m, id.s)))), 'a slab has one deck'); eq(m.state.covers.length, 1, 'and keeps it'); eq(thrown(() => m.change('r', (tx) => tx.addCover({ ...ON(m, id.s), kind: 'roof', shape: 'R101' }))), null, 'other sheets are no deck');
});

await part('moved, turned, mirrored', () => {
  const ways = { 'by 1000, 500': T.moveXf(1000, 500, 250), 'turned 30': T.rotateXf ? T.rotateXf([2000, 1000, 0], 30) : null, 'mirrored in x': T.mirrorPlaneXf([12000, 0, 0], [1, 0, 0]), 'mirrored askew': T.mirrorPlaneXf([12000, 0, 0], [Math.cos(0.4), Math.sin(0.4), 0]) };
  for (const [how, slab] of [['by size', {}], ['turned 15', { rot: 15 }], ['by points', { x: 0, y: 0, outline: P }], ['by points, turned 15', { x: 500, y: 100, rot: 15, outline: P }]]) for (const dir of [0, 20]) for (const [name, xf] of Object.entries(ways)) {
    if (!xf) { ok(false, 'no way to turn'); continue; } const say = `${name}, a slab ${how}, ribs ${dir}`, S = site({ dir, slab: { ...slab, open: [{ x: 3000, y: 3000, w: 900, h: 600 }] }, start: 123, max: 7620, deck: { cuts: { '-3': [6096] }, treats: [{ x: 3100, y: 2900, treat: 'framed' }] } }), { m, id } = S, A = made(m, id.d), was = copy(of(m, id.d)); m.change('x', (tx) => T.transformRefs(tx, m.state, [{ kind: 'rc', id: id.s }, ...m.state.members.map((x) => ({ kind: 'member', id: x.id }))], xf)); const w = of(m, id.d), B = made(m, id.d), f = (p) => T.applyPt(xf, p);
    ok(onImage(A, B, f), say + ': each sheet is on its image'); eq(B.laid.joints.length, A.laid.joints.length, say + ': as many joints'); near(w.deck.dir, xf.det < 0 ? (360 - dir) % 360 : dir, say + ': its direction', 0.0002); eq(B.treats.map((q) => q.treat), ['framed'], say + ': what is done at its opening'); eq(was.start, 123, say);
    if (xf.det < 0) { eq(Object.keys(w.deck.cuts), ['2'], say + ': the joint is on the image of its sheet'); m.change('y', (tx) => T.transformRefs(tx, m.state, [{ kind: 'rc', id: id.s }, ...m.state.members.map((x) => ({ kind: 'member', id: x.id }))], xf)); const back = of(m, id.d); near([back.start, back.deck.dir, back.deck.cuts['-3'][0], back.deck.treats[0].x, back.deck.treats[0].y], [123, dir, was.deck.cuts['-3'][0], 3100, 2900], say + ': the mirror of the mirror', 0.05); eq([back.way, back.ends, back.over], [was.way, was.ends, was.over], say + ': is the record as it was'); ok(onImage(A, made(m, id.d), (p) => p), say + ': on itself'); }
    if (fail > 12) return;
  }
  const { m, id } = site(), note = []; m.change('x', (tx) => note.push(...T.transformRefs(tx, m.state, [{ kind: 'cover', id: id.d }], T.moveXf(100, 0, 0)).notes.map((n) => n.key))); eq([note, of(m, id.d).start], [['cover.note.held'], -9144], 'alone it stays under its slab, and that is said');
  const o = site({ over: { left: -300, right: 50 }, deck: { stops: [{ edge: 'left', kind: 'plate' }] } }); o.m.change('x', (tx) => T.transformRefs(tx, o.m.state, [{ kind: 'rc', id: o.id.s }], ways['mirrored in x'])); eq([of(o.m, o.id.d).over.right, of(o.m, o.id.d).over.left, of(o.m, o.id.d).deck.stops[0].edge], [-300, 50, 'right'], 'left and right change places');
});

await part('copied', () => {
  const { m, id } = site({ start: 123, deck: { cuts: { '-3': [3048] } } }), refs = [{ kind: 'rc', id: id.s }, ...m.state.members.map((x) => ({ kind: 'member', id: x.id }))], clip = Cl.copyClip(m.state, [...refs, { kind: 'cover', id: id.d }]).clip, A = made(m, id.d); eq([clip.version, Cl.copyClip(m.state, refs.slice(1)).clip.version], [Cl.CLIP_DECK, 1], 'a clip with a deck says so'); eq(Cl.CLIP_DECK, 10, 'ten');
  let r; m.change('p', (tx) => { r = Cl.pasteInto(tx, Cl.readClip(copy(clip)), [1000, 20000, 500]); }); const k = r.refs.find((q) => q.kind === 'cover').id, s2 = r.refs.find((q) => q.kind === 'rc').id; eq(of(m, k).on, { slab: s2 }, 'a copy is under its own slab'); ok(onImage(A, made(m, k), (p) => [p[0] + 1000, p[1] + 20000, p[2] + 500]), 'sheet for sheet'); eq(made(m, k).laid.joints.length, 1, 'with its joint');
  const other = new Md.Model(Md.emptyState('B')); other.change('p', (tx) => Cl.pasteInto(tx, Cl.readClip(copy(clip)), [0, 0, 0])); ok(onImage(A, made(other, other.state.covers[0].id), (p) => p), 'into another job'); eq(reopen(other).said, [], 'which opens');
  m.change('a', (tx) => Ar.arrayInto(tx, Cl.readClip(copy(clip)), Ar.arrayXfs(3, { d: [30000, 0, 0] }))); eq([m.state.covers.length, new Set(m.state.covers.map((w) => w.on.slab)).size], [5, 5], 'three more in a row, each under its own'); ok(onImage(A, made(m, m.state.covers.at(-1).id), (p) => [p[0] + 90000, p[1], p[2]]), 'the last one too');
  let alone; m.change('q', (tx) => { alone = Cl.pasteInto(tx, Cl.readClip(copy(Cl.copyClip(m.state, [{ kind: 'cover', id: id.d }]).clip)), [0, 0, 9000]); }); const a = of(m, alone.refs[0].id); eq([a.on, a.ends, a.deck, a.plane.o[2]], [undefined, 'butt', { cuts: { '-3': [3048] } }, Z - TH + 9000], 'without its slab: by points, butted as it was');
});

await part('its slab goes', () => {
  const { m, id } = site({ dir: 90, slab: { open: [{ x: 1000, y: 500, w: 900, h: 600 }] }, start: 200 }); m.change('g', (tx) => tx.updateRc(id.s, { L: 12192, x: 6096 })); const A = made(m, id.d), w0 = copy(of(m, id.d)); near(Math.max(...w0.was.outline.map((p) => p[0])), 12192, 'where it was goes along with its slab', 0.01);
  m.change('d', (tx) => tx.removeRc([id.s])); const w = of(m, id.d), B = made(m, id.d); eq([w.on, w.was, w.deck, w.ends, w.open.map((o) => o.kind), w.plane.o[2]], [undefined, undefined, undefined, 'butt', ['hole'], Z - TH], 'by points'); ok(onImage(A, B, (p) => p), 'each sheet where it lay'); eq(reopen(m).said, [], 'it opens'); m.undo(); eq([of(m, id.d), made(m, id.d).laid.pieces.length], [w0, A.laid.pieces.length], 'taken back, it is under it again');
  m.change('b', (tx) => { tx.removeRc([id.s]); tx.removeCovers([id.d]); }); eq(m.state.covers, undefined, 'both'); m.undo(); const q = Pl.byPoints(of(m, id.d), made(m, id.d)); eq([q.on, q.open.length, q.ends], [undefined, 1, 'butt'], 'let go by hand');
});

await part('divided', () => {
  const { m, id } = site({ max: 7620, deck: { cuts: { 7: [6096] } } }), A = made(m, id.d), line = [...A.laid.pieces].sort((a, b) => a.u0 - b.u0)[8].u1, d = Pl.divide({ ...A }, A.ring[2][0] + 5 * W), before = sheets(A); let k; ok(line, 'a line'); m.change('d', (tx) => { tx.editCover(id.d, d.patch); k = tx.addCover(d.more); }); const X = [id.d, k].map((q) => made(m, q)); eq(X.map((M) => new Set(M.laid.pieces.map((p) => p.col)).size), [5, 5], 'five and five'); eq(X.map((M) => [M.slab, M.w.start]), [[id.s, -9144], [id.s, -9144]], 'both under the slab, on one line');
  eq([...sheets(X[0]), ...sheets(X[1])].map((c) => say(c)).sort(), before.map((c) => say(c)).sort(), 'the same sheets as before'); eq(X.map((M) => M.problems.map((p) => p.why)), [[], []], 'nothing to say'); eq(X.map((M) => M.laid.joints.filter((j) => j.s === 6096).length), [0, 1], 'the joint is in the part that has its sheet');
  const j = Pl.jointsOf(X[1], X[1].laid.pieces[0].key)[0], mv = Pl.moveJoint(X[1], j, 6000); eq([mv.s, mv.patch.joints, Object.keys(mv.patch.deck.cuts).length], [6096, null, 2], 'a joint moved by hand is of its sheet'); edit(m, k, mv.patch); eq(made(m, k).laid.joints.filter((q) => q.s === 6096).length, 2, 'there it is');
  edit(m, k, Pl.reshape(of(m, k), 'C2', [])); eq([of(m, k).shape, of(m, k).deck.cuts], ['C2', undefined], 'another shape has other sheets');
});

await part('two windows at once', () => {
  const S = site(), A = reopen(S.m), B = reopen(S.m), sent = [[], []], live = [A, B].map((m) => Lv.createLive(() => m)); live.forEach((l, i) => l.bind({ c: i + 1, undoStack: [], redoStack: [], pending: [], on() {}, localChange: (s) => sent[i].push(s), undo: () => false, redo: () => false, canUndo: () => false, canRedo: () => false })); const give = (from, to) => { for (const s of sent[from].splice(0)) { const no = live[to].validate(s.ops); ok(!no, 'let in', no); live[to].apply(copy(s.ops), 'remote'); } };
  eq(Lv.SCHEMA >= 69, true, 'a build that does not know it is not let in'); A.change('a', (tx) => tx.editCover(S.id.d, { deck: { cuts: { '-1': [3048] } } })); A.change('b', (tx) => tx.updateRc(S.id.s, { L: 12000 })); give(0, 1); eq(B.state.covers, A.state.covers, 'the same in both'); eq(made(B, S.id.d).laid.area, made(A, S.id.d).laid.area, 'and its sheets');
});

await part('comparing, merging', () => {
  const S = site({ start: 123 }), old = joined({ state: copy(S.m.state) }); S.m.change('t', (tx) => { tx.editCover(S.id.d, { deck: { low: 150 } }); tx.updateRc(S.id.s, { z: Z + 50 }); }); const R = Di.compareModels(old, joined(S.m)); eq(R.rows.map((r) => r.list).sort(), ['covers', 'rc'], 'the deck and its slab'); eq(R.rows.find((r) => r.list === 'covers').changes.map((c) => c.f), ['deck.low'], 'what was typed, and not where it was');
  const M = site({ start: 123, deck: { cuts: { 1: [3048] } } }), a = joined({ state: copy(M.m.state) }); M.m.change('all', (tx) => T.transformRefs(tx, M.m.state, [{ kind: 'rc', id: M.id.s }, ...M.m.state.members.map((x) => ({ kind: 'member', id: x.id }))], T.moveXf(5000, 3000, 0))); eq(Di.compareModels(a, joined(M.m), { way: 'place' }).rows.filter((r) => r.list === 'covers').map((r) => [r.state, r.changes.map((c) => c.f)]), [], 'a job that was moved: its deck is the same');
  const G = site(), start = copy(G.m.state), X = reopen(G.m), Y = reopen(G.m); X.change('s', (tx) => tx.updateRc(G.id.s, { L: 12192, x: 6096 })); Y.change('d', (tx) => tx.editCover(G.id.d, { deck: { pattern: '36/4' } })); const J = Me.merge3(start, X.state, Me.ownNumbers(start, X.state, Y.state, { build: null }).state), w = J.state.covers[0]; eq([J.open, w.deck.pattern, J.state.rc.elements[0].L], [0, '36/4', 12192], 'one changes the slab, the other the deck: both, and nothing is asked'); near(Math.max(...w.was.outline.map((p) => p[1])), 12192, 'and it knows where it is', 0.01);
  const Y2 = reopen(G.m); Y2.change('d', (tx) => tx.removeCovers([G.id.d])); const J2 = Me.merge3(start, X.state, Me.ownNumbers(start, X.state, Y2.state, { build: null }).state); eq([J2.open, J2.state.covers?.length ?? 0], [0, 0], 'one takes it off while the slab grows: it is off');
});

await part('the older copy', () => {
  const { m } = site(), o = Ol.olderModel(m, joined(m)); ok(!!o.why, 'a slab without bottom bars does not go'); const b = site({ slab: { bot: {} } }), q = Ol.olderModel(b.m, joined(b.m)); eq([q.why, q.decks, q.model.state.covers], [undefined, 1, undefined], 'with them it does, without the deck, and it says under how many slabs there was one');
});

console.log(`deck-record: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
