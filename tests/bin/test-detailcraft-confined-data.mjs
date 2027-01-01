#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-confined-data.mjs — confined walls as data: what is refused, the file and its version, the masonry code of the project, two windows at once, the clipboard, moving, a part of a job, the older copy. Invented examples only.
 *   node bin/test-detailcraft-confined-data.mjs [--build dev]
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
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m, say(a) + ' vs ' + say(b)), thrown = (f) => { try { f(); return null; } catch (e) { return e.message; } }, copy = (x) => JSON.parse(JSON.stringify(x));
const part = async (name, fn) => { try { await fn(); } catch (e) { ok(false, name + ': ' + String(e.stack).split('\n').slice(0, 4).join(' | ')); } };
const Md = await load('model.js'), Re = await load('mas/mas-rec.js'), Cr = await load('mas/confined-rec.js'), Co = await load('mas/confined.js'), Wo = await load('mas/mas-words.js'), Cd = await load('codes/codes.js'), Cc = await load('codes/codes-change.js'), Cl = await load('clipboard.js'), Lv = await load('live.js'), T = await load('transform.js'), Ol = await load('older-copy.js'), Bu = await load('build.js'), Mk = await load('marks.js'), Cw = await load('mas/confined-words.js');
const P = { l: 390, h: 190, t: 120 }, PLAIN = (o = {}) => ({ a: [0, 0], b: [6000, 0], z0: 0, z1: 2700, piece: P, ...o }), WALL = (o = {}, conf = {}) => PLAIN({ way: 'confined', conf, ...o }), ref = (id) => ({ kind: 'masonry', id });
const reopen = (m) => { const n = new Md.Model(), r = n.load(m.toJSON()); return Object.assign(n, { said: r.warnings }); }, version = (m) => JSON.parse(m.toJSON()).version, madeOf = (state) => { const built = Bu.build(state), marks = Mk.markParts(built); marks.footingMark = Mk.markFootings(state.footings); return { state, built, marks }; };
function site() { const m = new Md.Model({ ...Md.emptyState('Hall'), uid: '0123456789abcdef' }); m.change('made', (tx) => { tx.addMember({ type: 'column', profile: 'W12x50', start: [0, 0, 0], end: [0, 0, 4000] }); tx.addFooting({ x: 0, y: 0, top: 0, L: 1500, B: 1500, H: 400 }); tx.addRc({ kind: 'column', name: 'C-1', x: 12000, y: 0, z0: 0, z1: 4000, w: 400, d: 400 }); }); return m; }
const add = (m, ...l) => { let ids; m.change('w', (tx) => { ids = l.map((x) => tx.addMasonry(x)); }); return ids; }, of = (m, id) => m.state.masonry?.find((w) => w.id === id);

await part('the record', () => {
  const r = Re.checkMasonry(PLAIN({ way: 'confined' })); ok(r.ok, 'the word alone is enough', r); eq(r.w.conf, { k: { along: 150, bar: '#3', n: 4, tie: '1/4', cover: 15 }, d: { h: 150, bar: '#3', n: 4, tie: '1/4' }, fc: 20, fy: 420 }, 'the first values are written down'); eq(Re.checkMasonry(r.w).w, r.w, 'cleaned twice: the same');
  const why = (o) => { const q = Re.checkMasonry(PLAIN(o)); return q.ok ? 'ok' : q.why; }; eq([{ way: 'cells' }, { conf: {} }, { way: 'confined', cells: {} }].map(why), ['way', 'way', 'way'], 'other ways are not read');
  const field = (conf) => { const q = Re.checkMasonry(WALL({}, conf)); return q.ok ? 'ok' : [q.why, q.vars.field].join(' '); }; eq([{ k: { n: 5 } }, { k: { along: 50 } }, { k: { tie: '#9' } }, { k: { lapAt: 'x' } }, { at: ['a'] }, { foot: {} }, { fc: 5 }, { class: 'I' }, { edge: 1 }, { levels: [-5] }, { k: 3 }, { d: { h: NaN } }].map(field), ['conf k.n', 'conf k.along', 'conf k.tie', 'conf k.lapAt', 'conf at', 'conf foot.into', 'conf fc', 'conf class', 'conf edge', 'conf levels', 'conf k', 'conf d.h'], 'what is wrong is named');
  eq(Re.checkMasonry(WALL({}, { at: [3000, 1000, 1000.4], off: [], what: 7, k: { what: 1 } })).w.conf.at, [1000, 3000], 'in order, once each'); ok(!/what/.test(JSON.stringify(Re.checkMasonry(WALL({}, { what: 7, k: { what: 1 } })).w)), 'what is not known is left out'); ok(Wo.whyText({ why: 'conf', vars: { field: 'k.n' } }) !== I.t('mas.err.way'), 'with words of its own');
});

await part('the file', () => {
  const m = site(), was = m.toJSON(), v0 = version(m); const [p] = add(m, PLAIN({ a: [0, 9000], b: [6000, 9000] })); eq(version(m), 76, 'a wall of pieces: 76'); const plain = m.toJSON(), [w] = add(m, WALL({ name: 'North' }, { at: [1000], foot: { into: 400, hook: 90 } })); eq(version(m), 78, 'a confined one: 78');
  const n = reopen(m); eq(n.said, [], 'opens without a word'); eq(n.state.masonry, m.state.masonry, 'the same'); eq(n.toJSON(), m.toJSON(), 'the same bytes'); m.undo(); eq(m.toJSON(), plain, 'undone: byte for byte'); m.undo(); eq([m.toJSON(), version(m)], [was, v0], 'and without any'); m.redo(); m.redo(); eq(of(m, w).name, 'North', 'done again');
  const j = JSON.parse(m.toJSON()), open = (f) => { const q = copy(j); f(q); const o = new Md.Model(); return { o, r: o.load(JSON.stringify(q)) }; }; const bad = open((q) => { q.masonry[1].conf.k.n = 5; }); eq([bad.o.state.masonry.length, bad.r.warnings.length], [1, 1], 'a wall that is none is left out, and said'); ok(bad.r.warnings[0].includes('North'), 'by its name');
  ok(thrown(() => open((q) => { q.masonry[1].way = 'cells'; }))?.includes(I.t('mas.err.way')), 'a way that is not known: not opened'); ok(thrown(() => open((q) => { q.version = 79; })) && thrown(() => open((q) => { q.version = 77; })), 'nor a newer file, nor one of other work');
  m.change('p', (tx) => tx.updateMasonry(w, { way: null, conf: null })); eq([of(m, w).way, of(m, w).conf, version(m)], [undefined, undefined, 76], 'made one of pieces again'); ok(thrown(() => m.change('p', (tx) => tx.updateMasonry(w, { conf: {} }))), 'conf needs its way');
});

await part('the masonry code', () => {
  const m = site(), was = m.toJSON(); eq(Cd.codeFor(m.state, 'masonry'), { id: null, known: true, used: 'ntcm-2023', chosen: false }, 'none chosen'); eq([Cd.codeFor(m.state, 'steel'), Cd.codeFor(m.state, 'concrete')], [{ id: 'none', known: true, used: 'none' }, { id: 'aci', known: true, used: 'aci' }], 'the other two answer as before'); eq(Cd.codesOf('concrete').map((c) => c.id), ['aci', 'ec2'], 'and have their lists');
  m.change('c', (tx) => ok(Cc.setCode(tx, 'masonry', 'ntcm-2023'), 'chosen')); eq([m.state.codes, version(m), reopen(m).state.codes], [{ masonry: 'ntcm-2023' }, 78, { masonry: 'ntcm-2023' }], 'kept in the file'); m.change('c', (tx) => ok(!Cc.setCode(tx, 'masonry', 'ntcm-2023') && !Cc.setCode(tx, 'masonry', 'xyz'), 'only another one, and only one that is known'));
  eq([Cc.differ(m.state, 'masonry', 'ntcm-2023').same, Cc.withCode(site().state, 'masonry', 'ntcm-2023').codes], [true, { masonry: 'ntcm-2023' }], 'nothing else is judged with it'); m.change('c', (tx) => tx.setMasonryCode('xyz')); const n = reopen(m); eq([n.state.codes, n.said, Cd.codeFor(n.state, 'masonry')], [{ masonry: 'xyz' }, [], { id: 'xyz', known: false, used: 'ntcm-2023', chosen: true }], 'one that is not known stays'); ok(Cw.codeNotes(n.state).length === 3, 'and is said');
  m.change('c', (tx) => tx.setMasonryCode(null)); eq(m.toJSON(), was, 'taken out: byte for byte'); eq([null, 7, {}, { masonry: 5 }, { masonry: ' \u0000 ' }].map(Cd.cleanCodes), [null, null, null, null, null], 'nothing of nothing');
});

await part('two windows at once', () => {
  const S = site(), [w] = add(S, WALL()), [p] = add(S, PLAIN({ a: [0, 9000], b: [6000, 9000] })), A = reopen(S), B = reopen(S), sent = [[], []], L = [A, B].map((m) => Lv.createLive(() => m));
  L.forEach((l, i) => l.bind({ c: i + 1, undoStack: [], redoStack: [], pending: [], on() {}, localChange: (s) => sent[i].push(s), undo: () => false, redo: () => false, canUndo: () => false, canRedo: () => false }));
  const give = (from, to) => { const l = sent[from].splice(0); for (const s of l) { const no = L[to].validate(s.ops); ok(!no, 'let in', no); L[to].apply(copy(s.ops), 'remote'); } return l; }, fields = (s) => s.ops.filter((o) => o.path?.length > 2).map((o) => o.path[2]), cross = () => { const a = sent[0].splice(0), b = sent[1].splice(0); for (const x of a) L[1].apply(copy(x.ops), 'remote'); for (const x of b) { L[1].apply(copy(x.ops), 'remote'); L[0].apply(copy(x.ops), 'remote'); } };
  const conf = (m, id, f) => { const c = copy(of(m, id).conf || {}); f(c); return { way: 'confined', conf: c }; }; ok(Lv.SCHEMA >= 75, 'a build that does not know them is not let in'); const start = copy(B.state.masonry);
  A.change('k', (tx) => tx.updateMasonry(w, conf(A, w, (c) => { c.k.bar = '#4'; }))); const [s] = give(0, 1); eq(fields(s).length, 13, 'its whole shape', fields(s)); eq(B.state.masonry, A.state.masonry, 'the other has it'); L[1].apply(copy(s.inverse), 'remote'); eq(B.state.masonry, start, 'undone there'); L[1].apply(copy(s.ops), 'remote');
  A.change('k', (tx) => tx.updateMasonry(w, conf(A, w, (c) => { c.k.bar = '#5'; }))); B.change('d', (tx) => tx.updateMasonry(w, conf(B, w, (c) => { c.d.h = 200; }))); cross(); eq(A.state.masonry, B.state.masonry, 'both the same'); eq([of(A, w).conf.k.bar, of(A, w).conf.d.h], ['#4', 200], 'one of the two, whole');
  A.change('c', (tx) => tx.updateMasonry(p, { way: 'confined', conf: {} })); B.change('z', (tx) => tx.updateMasonry(p, { z1: 3000 })); cross(); eq(A.state.masonry, B.state.masonry, 'made confined while it grew'); eq([of(A, p).way, of(A, p).conf, of(A, p).z1], [undefined, undefined, 3000], 'the last one holds'); eq(reopen(A).said, [], 'the file opens without a word');
  A.change('c', (tx) => tx.updateMasonry(p, { way: 'confined', conf: {} })); give(0, 1); A.change('c', (tx) => tx.updateMasonry(p, { way: null, conf: null })); give(0, 1); eq([of(B, p).conf, B.state.masonry], [undefined, A.state.masonry], 'and back');
  A.change('m', (tx) => tx.setMasonryCode('ntcm-2023')); const [q] = give(0, 1); eq(B.state.codes, { masonry: 'ntcm-2023' }, 'the code goes along'); L[1].apply(copy(q.inverse), 'remote'); eq(B.state.codes, undefined, 'undone: no key left'); L[1].apply(copy(q.ops), 'remote'); A.change('m', (tx) => tx.setMasonryCode(null)); give(0, 1); eq(['codes' in B.state, JSON.stringify(Object.entries(B.state).filter(([k]) => k !== 'seq').sort()) === JSON.stringify(Object.entries(A.state).filter(([k]) => k !== 'seq').sort())], [false, true], 'taken out: no key left');
});

await part('copied, moved, in parts, for an older version', async () => {
  const m = site(), [w, p] = add(m, WALL({}, { at: [1000] }), PLAIN({ a: [0, 9000], b: [6000, 9000] })), a = Cl.copyClip(m.state, [ref(w)]), b = Cl.copyClip(m.state, [ref(p)]); eq([a.clip.version, b.clip.version], [15, 13], 'the number of what is copied'); const read = Cl.readClip(copy(a.clip)); let out; m.change('p', (tx) => { out = Cl.pasteInto(tx, read, [0, 20000, 0]); }); eq(of(m, out.refs[0].id).conf, of(m, w).conf, 'pasted as it was');
  ok(thrown(() => Cl.readClip({ ...copy(a.clip), version: 14 })) && thrown(() => Cl.readClip({ ...copy(a.clip), version: 16 })), 'numbers that are not read here'); const was = copy(of(m, w)), mir = T.mirrorPlaneXf([0, 0, 0], [0, 1, 0]), go = (xf) => m.change('t', (tx) => T.transformRefs(tx, m.state, [ref(w)], xf)); go(mir); eq(of(m, w).conf, was.conf, 'mirrored: the same places from its end'); eq(Co.confinedOf(of(m, w), m.state.masonry).ks.map((k) => k.x), Co.confinedOf(was, [was]).ks.map((k) => k.x), 'and the same castillos'); go(mir); eq(of(m, w), was, 'and back');
  m.change('c', (tx) => tx.setMasonryCode('xyz')); const M = madeOf(m.state), old = Ol.olderModel(m, M); ok(old.model, 'an older copy', old.why); eq([old.model.state.masonry, old.model.state.codes], [undefined, undefined], 'without the walls and their code'); ok(JSON.parse(old.model.toJSON()).version < 76, 'in an older version'); const only = site(); only.change('c', (tx) => tx.setMasonryCode('ntcm-2023')); eq(Ol.olderModel(only, madeOf(only.state)).model.state.codes, undefined, 'also the code alone');
  ok(Cr.usesConfined({ masonry: [{ way: 'confined' }] }) && Cr.usesConfined({ codes: {} }) && !Cr.usesConfined({ masonry: [{}] }) && !Cr.usesConfined({}), 'who needs version 78');
});
console.log(`confined data: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
