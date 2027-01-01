#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-masonry-data.mjs — walls of block or brick as data: what is refused, the file, a generic wall laid by pieces, moving, copying, groups, phases, two windows at once, versions, merge, the older copy. Invented examples only.
 *   node bin/test-detailcraft-masonry-data.mjs [--build dev]
 */
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), arg = (k) => { const i = process.argv.indexOf(k); return i < 0 ? null : process.argv[i + 1]; };
const APP = process.env.DETAILCRAFT_APP || path.join(ROOT, 'public_html/assets/apps/detailcraft', arg('--build') || 'dev'), load = (f) => import(pathToFileURL(path.join(APP, f)).href), I = await load('i18n.js');
I.init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
process.env.HISTORY_VERIFY = '1';
let pass = 0, fail = 0;
const say = (v) => String(typeof v === 'string' ? v : JSON.stringify(v)).slice(0, 600), ok = (c, m, x = '') => { if (c) pass++; else { fail++; console.log('FAIL ' + m + (x === '' ? '' : ' — ' + say(x))); } };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m, say(a) + ' vs ' + say(b));
const thrown = (f) => { try { f(); return null; } catch (e) { return e.message; } };
const part = async (name, fn) => { try { await fn(); } catch (e) { ok(false, name + ': ' + String(e.stack).split('\n').slice(0, 4).join(' | ')); } };
const copy = (x) => JSON.parse(JSON.stringify(x));
const Md = await load('model.js'), Re = await load('mas/mas-rec.js'), Wo = await load('mas/mas-words.js'), Gr = await load('groups.js'), Cl = await load('clipboard.js'), Ar = await load('array.js'), Lv = await load('live.js'), T = await load('transform.js'), Ol = await load('older-copy.js'), Pu = await load('phase-use.js'), Rt = await load('central-rights.js'), Jo = await load('central-join.js');
const Di = await load('cmp-diff.js'), Me = await load('cmp-merge.js'), Vb = await load('ver-back.js'), Cw = await load('cmp-words.js'), Bu = await load('build.js'), Mk = await load('marks.js'), Rd = await load('rc-detail.js');
const P = { l: 390, h: 190, t: 120 }, WALL = (o = {}) => ({ a: [0, 0], b: [2775, 0], z0: 0, z1: 2400, piece: P, ...o }), DOOR = { kind: 'door', at: 500, sill: 0, w: 900, h: 2000 }, ref = (id) => ({ kind: 'masonry', id });
const reopen = (m) => { const n = new Md.Model(), r = n.load(m.toJSON()); return Object.assign(n, { said: r.warnings }); };
const madeOf = (state) => { const built = Bu.build(state), marks = Mk.markParts(built); marks.footingMark = Mk.markFootings(state.footings); return { state, built, marks }; };
function site() {
  const m = new Md.Model({ ...Md.emptyState('Hall'), uid: '0123456789abcdef' });
  m.change('made', (tx) => { tx.addMember({ type: 'column', profile: 'W12x50', start: [0, 0, 0], end: [0, 0, 4000] }); tx.addMember({ type: 'beam', profile: 'W16x26', start: [0, 0, 4000], end: [6000, 0, 4000] }); tx.addFooting({ x: 0, y: 0, top: 0, L: 1500, B: 1500, H: 400 }); tx.addRc({ kind: 'column', name: 'C-1', x: 12000, y: 0, z0: 0, z1: 4000, w: 400, d: 400 }); });
  return m;
}
const add = (m, ...l) => { let ids; m.change('w', (tx) => { ids = l.map((x) => tx.addMasonry(x)); }); return ids; }, of = (m, id) => m.state.masonry?.find((w) => w.id === id);

await part('what is refused', () => {
  const why = (o) => { const r = Re.checkMasonry(WALL(o)); return r.ok ? 'ok' : r.why; };
  eq([{ way: 'cells' }, { way: 'x' }, { conf: {} }, { rise: 200 }, { tops: [2400, 2000] }].map(why), ['way', 'way', 'way', 'curved', 'sloped'], 'what this build does not lay'); eq([{ piece: { ...P, l: 49 } }, { piece: { ...P, h: 501 } }, { joint: 2 }, { head: 31 }, { waste: { pieces: 51 } }, { mortar: 201 }].map(why), ['piece', 'piece', 'joint', 'joint', 'waste', 'mortar'], 'the limits');
  ok(Wo.whyText(Re.checkMasonry(WALL({ joint: 2 }))).match(/3.*30/), 'with the numbers of them'); eq(why({ b: [500000, 0], z1: 50000, piece: { l: 50, h: 30, t: 50 } }) === 'ok', false, 'too many pieces'); eq(Object.keys(Re.cleanMasonry(WALL({ what: 7 }))).includes('what'), false, 'what is not known is left out');
  const m = site(); m.change('w', (tx) => { for (let i = 0; i < 1000; i++) tx.addMasonry(WALL({ a: [0, i * 500], b: [2775, i * 500] })); }); ok(String(thrown(() => add(m, WALL()))).includes('1000'), 'the 1001st'); const tiny = { b: [59000, 0], z1: 6000, piece: { l: 50, h: 30, t: 50 } }, q = site(), fits = Math.floor(1e6 / Re.mostOf(Re.cleanMasonry(WALL(tiny)))); q.change('w', (tx) => { for (let i = 0; i < fits; i++) tx.addMasonry(WALL({ ...tiny, a: [0, i * 500], b: [59000, i * 500] })); }); ok(String(thrown(() => add(q, WALL(tiny)))).includes('1000000'), 'all together have a limit too'); const first = q.state.masonry[0].id; ok(thrown(() => q.change('u', (tx) => tx.updateMasonry(first, { b: [80000, 0] }))), 'also when one grows'); eq(thrown(() => q.change('u', (tx) => tx.updateMasonry(first, { b: [3000, 0] }))), null, 'one can be made smaller');
  const j = JSON.parse(q.toJSON()); j.masonry = Array.from({ length: fits + 9 }, (_, i) => ({ ...j.masonry[1], id: 'i' + (i + 1), no: i + 1, a: [0, i * 500], b: [59000, i * 500] })); const o = new Md.Model(), said = o.load(JSON.stringify(j)).warnings; eq([o.state.masonry.length, said.length, said[0]?.includes('1000000')], [fits, 1, true], 'and a file with more opens without the rest, which is said', said);
  ok(thrown(() => site().change('x', (tx) => tx.updateMasonry('i9', { name: 'x' }))), 'one that is not there');
});

await part('the file', () => {
  const m = site(), was = m.toJSON(), [w, v] = add(m, WALL({ open: [DOOR], start: 150, bond: 'stack', waste: { pieces: 5, mortar: 10 }, mortar: 20, name: 'North' }), WALL({ a: [0, 4000], b: [0, 9000], side: 'left', phase: 3 }));
  eq(JSON.parse(m.toJSON()).version, 76, 'version 76'); const n = reopen(m); eq(n.said, [], 'opens without a word'); eq(n.state.masonry, m.state.masonry, 'the same walls'); eq(n.toJSON(), m.toJSON(), 'the same bytes'); eq([of(m, w).no, of(m, v).no, of(m, v).phase], [1, 2, 3], 'numbers and phase');
  m.undo(); eq(m.toJSON(), was, 'undone: as before, byte for byte'); ok(JSON.parse(was).version < 76, 'without them the version of before'); m.redo(); m.change('d', (tx) => tx.removeMasonry([w, v])); eq(m.state.masonry, undefined, 'no list left'); ok(JSON.parse(m.toJSON()).version < 76, 'and the version of before');
  const j = JSON.parse(n.toJSON()), open = (f) => { const q = copy(j); f(q.masonry); const o = new Md.Model(); return { o, r: o.load(JSON.stringify(q)) }; }; ok(thrown(() => open((l) => { l[0].way = 'cells'; }))?.includes(I.t('mas.err.way')), 'a way that is not known: the file is not opened');
  const bad = open((l) => { l[0].piece.l = 7; }); eq([bad.o.state.masonry.length, bad.r.warnings.length], [1, 1], 'a wall that is none is left out, and said'); ok(bad.r.warnings[0].includes('North'), 'with its name');
  const rule = new Md.Model({ ...site().state, clashRules: [{ id: 'r1', a: 'masonry', b: 'steel' }] }); eq(Re.usesMasonry(rule.state), true, 'a written rule counts as one');
});

await part('a generic wall laid by pieces', () => {
  const m = site(); let g, mem = m.state.members[0].id; m.change('g', (tx) => { g = tx.addGeneric({ type: 'block', a: [0, 0], b: [5990, 0], z0: 0, z1: 2400, t: 150, side: 'left', name: 'North', open: [DOOR], phase: 3 }); tx.s.groups = [{ id: 'g900', name: 'G', of: [{ m: mem }, { p: g }] }]; });
  const was = m.toJSON(); let id; m.change('d', (tx) => { id = tx.detailGeneric(g, { key: 'block15', l: 397, h: 194, t: 143 }); }); const w = of(m, id);
  eq([w.a, w.b, w.side, w.z1, w.name, w.phase, w.piece.t, w.piece.key, w.open[0].at], [[0, 0], [5990, 0], 'left', 2400, 'North', 3, 143, 'block15', 500], 'the same wall, as thick as the piece'); ok(!m.state.genericWalls?.length, 'the generic one is gone'); ok(JSON.stringify(m.state.groups).includes(id) && !JSON.stringify(m.state.groups).includes('"' + g + '"'), 'in its group', m.state.groups);
  m.undo(); eq(m.toJSON(), was, 'one step back'); eq(Re.fromGeneric({ a: [0, 0], b: [4000, 0], z0: 0, z1: 2400, t: 100, rise: 500 }, P).why, 'curved', 'a curved one is not');
});

await part('moved, mirrored, copied, in groups and phases', () => {
  const m = site(), [w] = add(m, WALL({ side: 'left', start: 150, open: [DOOR], phase: 3 })), was = copy(m.state.masonry), refs = [ref(w)], go = (xf) => { let r; m.change('t', (tx) => { r = T.transformRefs(tx, m.state, refs, xf); }); return r; };
  eq(go(T.moveXf(100, 200, 300)).masonry, 1, 'one is moved'); eq([of(m, w).a, of(m, w).z0, of(m, w).z1, of(m, w).phase], [[100, 200], 300, 2700, 3], 'there, in its phase'); go(T.moveXf(-100, -200, -300)); eq(m.state.masonry, was, 'and back');
  const mir = T.mirrorPlaneXf([0, 0, 0], [0, 1, 0]); go(mir); eq([of(m, w).side, of(m, w).start, of(m, w).open[0].at], ['right', 150, 500], 'mirrored: the other side, the rest the same'); go(mir); eq(m.state.masonry, was, 'mirrored twice it is as it was');
  ok(T.ghostLines(m.state, refs, [0, 0, 0]).length > 10, 'a ghost'); ok(T.selectionCenter(m.state, refs).every(Number.isFinite), 'a middle');
  const made = Cl.copyClip(m.state, refs), read = Cl.readClip(copy(made.clip)); eq([made.clip.version, made.counts.masonry], [13, 1], 'copied'); ok(Cl.clipSegments(read).length > 10, 'its lines for the pointer'); ok(Cl.copyClip(m.state, [{ kind: 'member', id: m.state.members[0].id }]).clip.version < 13, 'without one the number of before');
  let out, sum; m.change('p', (tx) => { out = Cl.pasteInto(tx, read, [0, 20000, 0]); }); eq(out.refs.map((r) => r.kind), ['masonry'], 'pasted'); m.change('a', (tx) => { sum = Ar.arrayInto(tx, Cl.readClip(copy(made.clip)), Ar.arrayXfs(3, { d: [0, 0, 5000] })); }); eq([sum.masonry, m.state.masonry.map((x) => x.no)], [3, [1, 2, 3, 4, 5]], 'three in a row, each with a number of its own'); eq(new Set(m.state.masonry.map((x) => x.id)).size, 5, 'and its own id');
  m.change('g', (tx) => Gr.createGroup(tx, [ref(w), { kind: 'member', id: m.state.members[0].id }], 'East')); eq(Gr.groupsOf(m.state)[0].refs.length, 2, 'in a group'); eq(reopen(m).state.groups, m.state.groups, 'that the file keeps');
  eq(Pu.countKinds(refs).masonry, 1, 'by its kind'); ok(Pu.phaseCount(m.state, 3) !== 0, 'counted in its phase'); m.change('p', (tx) => tx.setPhaseOf(refs, 2)); eq(of(m, w).phase, 2, 'to another phase'); m.change('d', (tx) => Cl.removeRefs(tx, refs)); eq(of(m, w), undefined, 'deleted');
});

await part('two windows at once', () => {
  const S = site(), [w] = add(S, WALL({ open: [DOOR] })), open = () => reopen(S), A = open(), B = open(), sent = [[], []];
  const L = [A, B].map((m) => Lv.createLive(() => m)); L.forEach((l, i) => l.bind({ c: i + 1, undoStack: [], redoStack: [], pending: [], on() {}, localChange: (s) => sent[i].push(s), undo: () => false, redo: () => false, canUndo: () => false, canRedo: () => false }));
  const give = (from, to) => { const l = sent[from].splice(0); for (const s of l) { const no = L[to].validate(s.ops); ok(!no, 'let in', no); L[to].apply(copy(s.ops), 'remote'); } return l; }, fields = (s) => s.ops.filter((o) => o.path?.length > 2).map((o) => o.path[2]);
  ok(Lv.SCHEMA >= 73, 'a build that does not know them is not let in'); const start = copy(B.state.masonry);
  A.change('l', (tx) => tx.updateMasonry(w, { piece: { ...P, l: 290 } })); const [s] = give(0, 1); eq(fields(s).length, 12, 'its whole shape goes together', s.ops); eq(B.state.masonry, A.state.masonry, 'the other has it'); L[1].apply(copy(s.inverse), 'remote'); eq(B.state.masonry, start, 'undone there'); L[1].apply(copy(s.ops), 'remote');
  A.change('n', (tx) => tx.updateMasonry(w, { name: 'North' })); eq(fields(give(0, 1)[0]), ['name'], 'a name goes alone');
  // one changes the height, the other the piece: the last one holds, whole
  A.change('h', (tx) => tx.updateMasonry(w, { z1: 3000 })); B.change('p', (tx) => tx.updateMasonry(w, { piece: { l: 240, h: 60, t: 120 } })); const a = sent[0].splice(0), b = sent[1].splice(0); for (const x of a) L[1].apply(copy(x.ops), 'remote'); for (const x of b) { L[1].apply(copy(x.ops), 'remote'); L[0].apply(copy(x.ops), 'remote'); }
  eq(A.state.masonry, B.state.masonry, 'both have the same'); eq([of(A, w).z1, of(A, w).piece.h], [2400, 60], 'one of the two, whole'); eq(reopen(A).said, [], 'the file opens without a word');
  A.change('h', (tx) => tx.updateMasonry(w, { z1: 3000 })); B.change('n', (tx) => tx.updateMasonry(w, { name: 'South' })); give(0, 1); give(1, 0); eq([of(A, w).z1, of(A, w).name, of(B, w).z1, of(B, w).name], [3000, 'South', 3000, 'South'], 'a height and a name: both stay');
  A.change('d', (tx) => tx.removeMasonry([w])); give(0, 1); ok(!B.state.masonry?.length && !B.toJSON().includes('"masonry"'), 'deleted in both, no list left');
  const v = (o) => [{ o: 'add', path: ['masonry'], id: 'i50', at: 0, v: { id: 'i50', phase: 1, ...Re.cleanMasonry(WALL()), ...o } }]; eq(L[0].validate(v()), null, 'a wall is let in'); eq(L[0].where(v()).box, [0, -60, 2775, 60], 'and the others see where'); eq(L[0].validate([{ o: 'put', path: ['masonry'], v: 7 }]), 'invalid', 'nonsense is not'); eq(L[0].validate(v({ joint: 400 })), 'invalid', 'nor a wall that is none');
  eq([...Rt.rightsNeeded(Lv.stepsBetween(site().state, S.state))], ['detail'], 'for who may detail');
});

await part('a copy that is brought back', () => {
  const S = site(), [w] = add(S, WALL()), plan = (a, b) => { const mine = reopen(S), theirs = reopen(S); mine.change('c', (tx) => tx.updateMasonry(w, a)); theirs.change('c', (tx) => tx.updateMasonry(w, b)); return Jo.joinPlan(copy(S.state), mine.state, theirs.state); };
  eq(plan({ name: 'N' }, { z1: 3000 }).clashes, [], 'a name and a height: nothing is asked'); eq(plan({ z1: 2000 }, { z1: 3000 }).clashes.length, 1, 'two heights: one question');
  // one side makes it shorter, the other moves the door to where the wall ends then
  for (const [list, add1, up, make] of [['masonry', 'addMasonry', 'updateMasonry', WALL], ['genericWalls', 'addGeneric', 'updateGeneric', (o) => ({ type: 'masonry', a: [0, 0], b: [2775, 0], z0: 0, z1: 2400, t: 120, ...o })]]) {
    const door = { ...DOOR, at: 1500 }, G = site(); let g; G.change('w', (tx) => { g = tx[add1](make({ open: [door] })); });
    const meet = (a, b) => { const mine = reopen(G), theirs = reopen(G); mine.change('c', (tx) => tx[up](g, a)); theirs.change('c', (tx) => tx[up](g, b)); return [Jo.joinPlan(copy(G.state), mine.state, theirs.state), mine, theirs]; }, after = (p, theirs, take) => { const m = new Md.Model(copy(theirs.state)), ops = copy([...p.groups, ...(take ? p.clashes : [])].flatMap((q) => q.ops)), L = Lv.createLive(() => m); L.bind({ c: 1, undoStack: [], redoStack: [], pending: [], on() {}, localChange() {}, undo: () => false, redo: () => false, canUndo: () => false, canRedo: () => false }); const no = L.validate(ops); if (ops.length) L.apply(ops, 'remote'); return [no, m.state[list].find((w) => w.id === g)]; };
    const [p, mine, theirs] = meet({ b: [2500, 0] }, { open: [{ ...door, at: 1750 }] }); eq(p.clashes.length, 1, list + ': a shorter line and a door past its end are one question', p); eq(after(p, theirs, false)[1], theirs.state[list][0], 'the project has its wall, whole'); eq(after(p, theirs, true), [null, mine.state[list][0]], 'or the copy has');
    const [r, , there] = meet({ b: [2600, 0] }, { open: [{ ...door, at: 1400 }] }); eq(r.clashes, [], 'where both fit together nothing is asked'); const both = after(r, there, false)[1]; eq([both.b, both.open[0].at], [[2600, 0], 1400], 'and both are in');
  }
});

await part('compared, brought back, merged', () => {
  const m = site(), [w, x] = add(m, WALL(), WALL({ a: [0, 4000], b: [2775, 4000] })), old = madeOf(copy(m.state)); m.change('c', (tx) => { tx.updateMasonry(w, { piece: { ...P, l: 290 } }); tx.removeMasonry(x); }); add(m, WALL({ a: [0, 9000], b: [5000, 9000] }));
  const now = madeOf(copy(m.state)), R = Di.compareModels(old, now), rows = R.rows.filter((r) => r.list === 'masonry'); eq(rows.map((r) => r.state).sort(), ['added', 'changed', 'gone'], 'what became of each'); eq(R.rows.length, 3, 'and nothing else changed', R.rows.map((r) => r.list)); ok(!rows.some((r) => r.shop || r.asm || r.erect), 'no work for the shop or the site');
  const X = Cw.mountWords(R, old, now); ok(!/undefined/.test(JSON.stringify(rows.map((r) => [X.title(r), ...r.changes.map((c) => X.change?.(r, c) ?? '')]))), 'in words');
  const back = Vb.checked(Vb.planPicked(m.state, old.state, rows, { ...R.match, rows: R.rows }, (p) => p + '9' + Math.floor(Math.random() * 1e6)).state, Md.readModel, Md.VERSION_LAST), what = (l) => l.map((q) => [q.a, q.piece.l]).sort(); eq(what(back.masonry), what(old.state.masonry), 'picked, they are as they were');
  const S = site(), [k] = add(S, WALL()), start = copy(S.state), A = reopen(S), B = reopen(S); A.change('x', (tx) => { tx.updateMasonry(k, { name: 'A' }); tx.addMasonry(WALL({ a: [0, 7000], b: [3000, 7000] })); }); B.change('x', (tx) => { tx.updateMasonry(k, { z1: 3000 }); tx.addMasonry(WALL({ a: [0, 8000], b: [3000, 8000] })); });
  const own = Me.ownNumbers(start, A.state, B.state, { build: null }), M = Me.merge3(start, A.state, own.state), l = (M.state || M.model?.state)?.masonry; eq(l?.map((q) => q.a[1]).sort(), [0, 7000, 8000], 'merged: the walls of both', Object.keys(M)); eq(M.asks.filter((q) => q.list === 'masonry').map((q) => [q.id, q.options]), [[k, ['mine', 'theirs']]], 'a wall that both changed is one question, whole: as of a generic wall'); const Z = Me.merge3(start, A.state, own.state, new Map([['masonry:' + k, 'theirs']])).state.masonry.find((q) => q.id === k); eq([Z.z1, Z.name ?? null], [3000, null], 'and theirs is taken whole');
});

await part('the older copy, and what does not change', () => {
  const m = site(), q0 = madeOf(m.state), rc = (s) => JSON.stringify(Rd.rcBuild(s).items.map((i) => i.res.groups)), seen = (q) => JSON.stringify([[...(q.marks.partMark || q.marks.byPart || new Map())], q.built.parts?.length]), bare = copy(m.state), a = [seen(q0), rc(m.state)]; add(m, WALL()); const q = madeOf(m.state);
  eq([seen(q), rc(m.state)], a, 'no mark and no bar of the others changes'); m.change('r', (tx) => tx.removeRc([m.state.rc.elements[0].id])); const was = m.toJSON(), q2 = madeOf(m.state), o = Ol.olderModel(m, { built: q2.built, marks: q2.marks }); ok(o.model && !Re.usesMasonry(o.model.state), 'a copy for an older version is without them', o.why); eq(o.model?.state.members, bare.members, 'with every piece'); eq(m.toJSON(), was, 'and the model stays as it is');
});
console.log(`masonry-data: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
