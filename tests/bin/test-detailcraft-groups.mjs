#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-groups.mjs — named groups (groups.js): what is kept and what is not, the file with and without them, a file somebody spoiled, pieces that go and come back, copies,
 * pieces that are cut and joined, two windows at once, limited rights, versions and merging, the search box. Groups of steel and concrete together. Invented examples only.
 *   node bin/test-detailcraft-groups.mjs [--build dev]
 */
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), arg = (k) => { const i = process.argv.indexOf(k); return i < 0 ? null : process.argv[i + 1]; };
const APP = process.env.DETAILCRAFT_APP || path.join(ROOT, 'public_html/assets/apps/detailcraft', arg('--build') || 'dev'), load = (f) => import(pathToFileURL(path.join(APP, f)).href), I = await load('i18n.js'), t = I.t;
I.init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
process.env.HISTORY_VERIFY = '1';
let pass = 0, fail = 0;
const say = (v) => String(typeof v === 'string' ? v : JSON.stringify(v)).slice(0, 600), ok = (c, m, x = '') => { if (c) pass++; else { fail++; console.log('FAIL ' + m + (x === '' ? '' : ' — ' + say(x))); } };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m, say(a) + ' vs ' + say(b));
const thrown = (f) => { try { f(); return null; } catch (e) { return e.message; } };
const part = async (name, fn) => { try { await fn(); } catch (e) { ok(false, name + ': ' + String(e.stack).split('\n').slice(0, 3).join(' | ')); } };
const Md = await load('model.js'), Gr = await load('groups.js'), Cl = await load('clipboard.js'), Ar = await load('array.js'), Ed = await load('edit-members.js'), Lv = await load('live.js'), T = await load('transform.js'), Rt = await load('central-rights.js'), Ol = await load('older-copy.js');
const Di = await load('cmp-diff.js'), Me = await load('cmp-merge.js'), Ba = await load('ver-back.js'), Bu = await load('build.js'), Mk = await load('marks.js'), Wo = await load('cmp-words.js'), Fi = await load('find-box.js');

const copy = (x) => JSON.parse(JSON.stringify(x)), reopen = (m) => { const n = new Md.Model(); const r = n.load(m.toJSON()); return Object.assign(n, { said: r.warnings }); };
const BAR = (o = {}) => ({ bar: '#5', shape: 'S', dims: { A: 1000 }, frame: { o: [500, 0, 3100], x: [1, 0, 0], y: [0, 1, 0] }, ...o });
/** A steel frame, a concrete column with a bar of its own, a wall, a footing and a bar from a file: every kind a group holds but the stair. */
function site() {
  const m = new Md.Model({ ...Md.emptyState('Hall'), uid: '0123456789abcdef' }), id = {};
  m.change('made', (tx) => {
    id.a = tx.addMember({ type: 'column', profile: 'W12x50', start: [0, 0, 0], end: [0, 0, 4000] }); id.b = tx.addMember({ type: 'column', profile: 'W12x50', start: [6000, 0, 0], end: [6000, 0, 4000] });
    id.c = tx.addMember({ type: 'beam', profile: 'W16x26', start: [0, 0, 4000], end: [6000, 0, 4000] }); id.d = tx.addMember({ type: 'beam', profile: 'W16x26', start: [0, 9000, 4000], end: [6000, 9000, 4000] });
    id.f = tx.addFooting({ x: 0, y: 0, top: 0, L: 1500, B: 1500, H: 400 });
    id.r = tx.addRc({ kind: 'column', name: 'C-1', x: 12000, y: 0, z0: 0, z1: 4000, w: 400, d: 400 }); id.w = tx.addRc({ kind: 'wall', name: 'M-1', a: [0, 20000], b: [6000, 20000], z0: 0, z1: 3000 });
    id.h = tx.addPlaced(BAR({ host: id.r, frame: { o: [12000, 0, 500], x: [0, 0, 1], y: [0, 1, 0] } })); [id.x] = tx.addLoose([{ bar: '#5', db: 15.875, rc: 0, mark: 'P1', pts: [[0, 100, 3000], [2000, 100, 3000]] }]);
  });
  return { m, id };
}
const madeOf = (state) => { const built = Bu.build(state), marks = Mk.markParts(built); marks.footingMark = Mk.markFootings(state.footings); return { state, built, marks }; };
const KIND = { a: 'member', b: 'member', c: 'member', d: 'member', f: 'footing', r: 'rc', w: 'rc', h: 'rchand', x: 'rcbar' }, refs = (id, keys) => [...keys].map((k) => ({ kind: KIND[k], id: id[k] }));
const groups = (s) => Gr.groupsOf(s).map((g) => [g.name, g.refs.map((r) => r.id)]);
const make = (m, list, name) => m.change('g', (tx) => Gr.createGroup(tx, list, name));

await part('nothing changes without groups', async () => {
  const { m, id } = site(), was = m.toJSON(), j = JSON.parse(was); ok(!('groups' in j), 'no word of them in the file'); eq(j.version < Md.VERSION_GROUPS, true, 'and the version it had');
  const g = make(m, refs(id, 'abcfr')); eq(JSON.parse(m.toJSON()).version, 62, 'version 62 with one'); eq([g.name, g.n, g.moved], ['Group 1', 5, 0], 'it has a name at once');
  m.change('d', (tx) => Gr.dissolveGroup(tx, g.id)); eq(m.toJSON().replace(/"seq": \d+/, ''), was.replace(/"seq": \d+/, ''), 'taken away again, the file is the one before'); ok(!m.state.groups, 'with nothing left of it');
  const n = reopen(site().m); eq(n.said, [], 'opened without a word');
});

await part('the file', async () => {
  const { m, id } = site(), all = refs(id, 'abcfrhx'); make(m, all, 'Frame A'); const n = reopen(m); eq(groups(n.state), groups(m.state), 'the same groups after opening'); eq(reopen(n).toJSON(), n.toJSON(), 'and the same file'); eq(n.said, [], 'without a word');
  eq(Gr.groupsOf(n.state)[0].refs.map((r) => r.kind), ['member', 'member', 'member', 'footing', 'rc', 'rchand', 'rcbar'], 'each of its kind, steel and concrete');
  // spoiled by hand
  const j = JSON.parse(m.toJSON()), bad = (g) => { const x = new Md.Model(), r = x.load(JSON.stringify({ ...j, groups: g })); return [groups(x.state), r.warnings.length]; };
  eq(bad([{ id: 'o900', name: '  Two \n words  ', of: [{ p: id.a }, { p: id.a }, { p: 'm999' }, { p: 5 }, null, { p: id.r }] }]), [[['Two words', [id.a, id.r]]], 0], 'twice, not there, no id');
  eq(bad([{ id: 'o900', name: 'A', of: [{ p: id.a }, { p: id.b }] }, { id: 'o8', name: 'B', of: [{ p: id.b }, { p: id.c }] }]), [[['A', [id.a]], ['B', [id.b, id.c]]], 0], 'a piece of two: the older one keeps it, whatever the order');
  eq(bad([{ id: 'o900', name: 'A', of: [] }, 7, { name: '', of: [{ p: id.a }] }, { id: '<b>', name: 'C', of: [{ p: id.a }] }])[0].map((g) => g[0]), ['C'], 'what is no group is left out'); eq(bad([7])[1], 1, 'and said'); eq(bad('x'), [[], 0], 'a list that is none'); eq(bad({ length: 3 }), [[], 0], 'nor this');
  eq(bad([{ id: id.a, name: 'A', of: [{ p: id.b }] }])[0], [['A', [id.b]]], 'an id of another thing: it gets its own'); ok(bad([{ id: 'o1', name: 'x'.repeat(300), of: [{ p: id.a }] }])[0][0][0].length === 60, 'a long name is cut');
  const many = bad(Array.from({ length: 2100 }, (_, i) => ({ id: 'o' + (5000 + i), name: 'g' + i, of: [{ p: id.a }] }))); eq(many, [[['g0', [id.a]]], 1], 'too many');
});

await part('the commands', async () => {
  const { m, id } = site(), one = make(m, refs(id, 'abc')), v = m.version;
  eq(thrown(() => make(m, refs(id, 'df'), 'group 1')), t('grp.err.taken', { name: 'group 1' }), 'the same name in small letters'); eq(m.version, v, 'and nothing was changed'); eq(thrown(() => make(m, [{ kind: 'conn', id: 'j1' }])), t('grp.err.empty'), 'a connection is no piece of a group'); eq(thrown(() => make(m, [{ kind: 'rc', id: id.a }])), t('grp.err.empty'), 'nor a piece of another kind');
  const two = make(m, refs(id, 'cdr'), 'Second'); eq([two.moved, groups(m.state)], [1, [['Group 1', [id.a, id.b]], ['Second', [id.c, id.d, id.r]]]], 'a piece of another group moves, and it is said');
  eq(m.change('r', (tx) => Gr.renameGroup(tx, one.id, '  Eje   1 ')), 'Eje 1', 'a name of its own'); eq(thrown(() => m.change('r', (tx) => Gr.renameGroup(tx, one.id, 'SECOND'))), t('grp.err.taken', { name: 'SECOND' }), 'not that of another'); eq(thrown(() => m.change('r', (tx) => Gr.renameGroup(tx, one.id, ' '))), t('grp.err.name'), 'nor none'); eq(m.change('r', (tx) => Gr.renameGroup(tx, one.id, 'EJE 1')), 'EJE 1', 'its own in capitals');
  eq(m.change('a', (tx) => Gr.addToGroup(tx, one.id, refs(id, 'afd'))), { name: 'EJE 1', n: 2, moved: 1 }, 'added: what it had is no news'); eq(groups(m.state)[0][1], [id.a, id.b, id.f, id.d], 'at the end');
  eq(m.change('t', (tx) => Gr.takeFromGroup(tx, refs(id, 'fw'))), 1, 'taken out: only what was in one'); eq(m.change('t', (tx) => Gr.takeFromGroup(tx, refs(id, 'cr'))), 2, 'the last of a group'); eq([groups(m.state), m.state.groups.length], [[['EJE 1', [id.a, id.b, id.d]]], 1], 'and the group with nothing goes in the same step');
  m.undo(); eq(groups(m.state)[1], ['Second', [id.c, id.r]], 'undone, it is back'); m.redo(); eq(groups(m.state).length, 1, 'and redone'); eq(thrown(() => m.change('x', (tx) => Gr.dissolveGroup(tx, two.id))), t('grp.err.gone'), 'one that is gone');
  const w = make(m, refs(id, 'abd')); eq([w.name, groups(m.state).length], ['Group 1', 1], 'a new group of all the pieces of one takes its place');
  eq(['Frame', 'Frame 1', 'Frame2', 'A-09', '7', 'x'.repeat(60)].map((n) => Gr.nextGroupName([{ name: n }, { name: 'frame 3' }], n)), ['Frame 2', 'Frame 2', 'Frame3', 'A-10', '7 2', 'x'.repeat(58) + ' 2'], 'the name of the next copy');
  eq(Gr.nextGroupName([{ name: 'Marco' }, { name: 'marco 2' }], 'Marco'), 'Marco 3', 'the next one that is free'); eq(Gr.nextGroupName([], 'Marco 4'), 'Marco 4', 'its own when it is');
});

await part('pieces that go', async () => {
  const { m, id } = site(); make(m, refs(id, 'abcfr'), 'Frame'); const whole = groups(m.state), before = m.toJSON();
  m.change('del', (tx) => { tx.removeMembers([id.c]); }); eq(groups(m.state), [['Frame', [id.a, id.b, id.f, id.r]]], 'a deleted beam leaves its group'); m.undo(); eq([groups(m.state), m.toJSON() === before], [whole, true], 'one undo brings the beam and its place back');
  m.change('del', (tx) => { tx.removeMembers([id.a, id.b, id.c]); tx.removeRc([id.r]); tx.removeFootings?.([id.f]); if (tx.s.footings.length) tx.s.footings = []; }); ok(!m.state.groups, 'all gone, the group too'); m.undo(); eq(groups(m.state), whole, 'and back at once');
  // cut and joined
  const cut = (f) => { m.change('cut', f); return groups(m.state)[0][1]; };
  const beams = cut((tx) => Ed.splitMembers(tx, [id.c], { kind: 'equal', n: 3 })); eq([beams.length, beams.filter((x) => x.startsWith('m')).length], [7, 5], 'the pieces of a beam stay in its group');
  m.change('join', (tx) => Ed.joinMembers(tx, beams.filter((x) => x.startsWith('m') && ![id.a, id.b].includes(x)))); eq(groups(m.state), whole, 'joined again, it is the group it was');
  eq(cut((tx) => tx.splitColumn(id.r, [2000])).length, 6, 'a concrete column in two'); const g2 = make(m, refs(id, 'wh'), 'Wall'); m.change('cut', (tx) => tx.splitRc(id.w, 3000)); eq(groups(m.state)[1][1].length, 3, 'a wall in two');
  const free = m.state.members.find((x) => x.id === id.d).id; m.change('cut', (tx) => Ed.splitMembers(tx, [free], { kind: 'equal', n: 2 })); eq(groups(m.state).flatMap((g) => g[1]).includes(free), false, 'a piece of no group makes pieces of no group'); ok(g2.id !== undefined, 'made');
});

await part('copies', async () => {
  const { m, id } = site(); make(m, refs(id, 'abcfrhx'), 'Frame 1'); const take = (keys) => Cl.readClip(copy(Cl.copyClip(m.state, refs(id, keys), { onThem: true }).clip));
  ok(!take('abc').groups, 'part of a group copies pieces'); ok(!Cl.copyClip(m.state, refs(id, 'dw')).clip.groups, 'and what is in none has no word of it'); eq(take('abcfrx').groups?.length, 1, 'the bar on the column goes with it, picked or not');
  const clip = take('abcfrhxd'), made = m.change('paste', (tx) => Cl.pasteInto(tx, clip, [0, 30000, 0])); const L = groups(m.state); eq(L.map((g) => [g[0], g[1].length]), [['Frame 1', 7], ['Frame 2', 7]], 'the copy is another group with a name of its own');
  const own = new Set(made.refs.map((r) => r.id)); ok(L[1][1].every((x) => own.has(x)) && L[0][1].every((x) => !own.has(x)), 'of the new pieces only'); eq(Gr.groupsOf(m.state)[1].refs.map((r) => r.kind), Gr.groupsOf(m.state)[0].refs.map((r) => r.kind), 'each of the same kind'); m.undo(); eq(groups(m.state).length, 1, 'one step');
  m.change('array', (tx) => Ar.arrayInto(tx, clip, Ar.arrayXfs(3, { d: [0, 30000, 0] }))); eq(groups(m.state).map((g) => g[0]), ['Frame 1', 'Frame 2', 'Frame 3', 'Frame 4'], 'three copies in a row'); eq(new Set(groups(m.state).flatMap((g) => g[1])).size, 28, 'and no piece in two');
  m.undo(); const mir = m.change('mirror', (tx) => { const p = Cl.pasteInto(tx, clip, [0, 0, 0]); T.transformRefs(tx, tx.s, p.refs, T.mirrorXf([20000, 0, 0], [20000, 1000, 0])); return p.refs; }); eq(groups(m.state).map((g) => [g[0], g[1].length]), [['Frame 1', 7], ['Frame 2', 7]], 'a mirrored copy too'); eq(m.state.rc.elements.filter((e) => e.kind === 'column').map((e) => Math.round(e.x)), [12000, 28000], 'on the other side'); ok(mir.length >= 8, 'with all of it');
  const n = new Md.Model(Md.emptyState('Other')); n.change('paste', (tx) => Cl.pasteInto(tx, clip, [0, 0, 0])); eq(groups(n.state).map((g) => [g[0], g[1].length]), [['Frame 1', 7]], 'in another project it keeps its name'); eq(groups(reopen(n).state), groups(n.state), 'and is in its file');
  eq(thrown(() => Cl.readClip({ ...copy(Cl.copyClip(m.state, refs(id, 'abcfrhx')).clip), groups: 'x' })), t('clip.err.damaged', { what: 'groups' }), 'a spoiled clipboard'); const odd = Cl.readClip({ ...copy(Cl.copyClip(m.state, refs(id, 'ab')).clip), groups: [{ id: 'o1', name: 'Z', of: [{ p: id.a }, { p: 'm999' }] }] }); eq(odd.groups.map((g) => g.of.length), [1], 'what is not in it is left out');
});

await part('two windows at once', async () => {
  const S = site(); make(S.m, refs(S.id, 'abr'), 'Frame'); const { id } = S, open = () => { const m = new Md.Model(); m.load(S.m.toJSON()); return m; };
  const A = open(), B = open(), sent = [[], []], L = [A, B].map((m) => Lv.createLive(() => m)); L.forEach((l, i) => l.bind({ c: i + 1, undoStack: [], redoStack: [], pending: [], on() {}, localChange: (s) => sent[i].push(s), undo: () => false, redo: () => false, canUndo: () => false, canRedo: () => false }));
  const plain = (s) => { const { seq, ...o } = copy(s); if (o.groups) o.groups = o.groups.map((g) => ({ ...g, of: g.of.map((x) => x.p).sort() })).sort((a, b) => (a.id < b.id ? -1 : 1)); return JSON.stringify(o, (k, v) => (v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort(([p], [q]) => (p < q ? -1 : 1))) : v)); };
  const swap = (why, n = null) => { const [a, b] = sent.map((l) => l.splice(0)); if (n) eq([a.length, b.length], n, why + ': one edit is sent'); for (const [to, l] of [[1, a], [0, b]]) for (const s of l) { const no = L[to].validate(s.ops); ok(!no, why + ': let in', no); L[to].apply(copy(s.ops), 'remote'); } eq(plain(A.state), plain(B.state), why + ': both have the same'); return [a, b]; };
  const sets = (m) => groups(m.state).map(([n, l]) => [n, [...l].sort()]), g = Gr.groupsOf(A.state)[0].id; let start = plain(B.state); make(A, refs(id, 'cd'), 'Beams'); const [[step]] = swap('a group is made', [1, 0]); L[1].apply(copy(step.inverse), 'remote'); eq(plain(B.state), start, 'and undone there'); L[1].apply(copy(step.ops), 'remote');
  A.change('n', (tx) => Gr.renameGroup(tx, g, 'Eje 1')); B.change('a', (tx) => Gr.addToGroup(tx, g, refs(id, 'w'))); swap('one names it, the other adds to it', [1, 1]); eq(groups(A.state).find((x) => x[0] === 'Eje 1')?.[1], [id.a, id.b, id.r, id.w], 'both are kept');
  B.change('a', (tx) => Gr.addToGroup(tx, g, refs(id, 'f'))); A.change('a', (tx) => Gr.addToGroup(tx, g, refs(id, 'x'))); swap('both add a piece', [1, 1]); for (const m of [A, B]) eq([...groups(m.state).find((x) => x[0] === 'Eje 1')[1]].sort(), [id.a, id.b, id.r, id.w, id.f, id.x].sort(), 'and each is there');
  // one deletes the piece that the other puts in a group
  A.change('del', (tx) => { tx.removeMembers([id.d]); }); make(B, refs(id, 'dh'), 'With a ghost'); swap('a piece that is gone', [1, 1]); eq(groups(A.state).find((x) => x[0] === 'With a ghost')?.[1], [id.h], 'it is left out of the group'); eq(reopen(A).said, [], 'the file opens without a word');
  A.change('move', (tx) => tx.updateMember(id.a, { name: 'x' })); swap('the next edit tidies it', [1, 0]); eq(B.state.groups.find((x) => x.name === 'With a ghost').of, [{ p: id.h }], 'in both');
  make(A, refs(id, 'ab'), 'Mine'); make(B, refs(id, 'bc'), 'Yours'); swap('a piece that both put in one', [1, 1]); eq(sets(A), sets(B), 'both windows say the same of it'); eq(groups(A.state).flatMap((x) => x[1]).filter((x) => x === id.b).length, 1, 'it is in one of them');
  make(A, refs(id, 'af'), 'Same'); make(B, refs(id, 'cw'), 'Same'); swap('two with one name', [1, 1]); eq(groups(A.state).filter((x) => x[0] === 'Same').length, 2, 'are both kept');
  for (const v of [[{ id: 'o1', name: '', of: [{ p: id.a }] }], [{ id: 'm1', name: 'x', of: [{ p: id.a }] }], [{ id: 'o1', name: 'x', of: [{ p: '<b>' }] }], [{ id: 'o1', name: 'x', of: [{ p: id.a }], extra: 1 }], 7]) eq(L[0].validate([{ o: 'put', path: ['groups'], v }]), 'invalid', 'not let in: ' + say(v));
});

await part('limited rights', async () => {
  const S = site(), { m, id } = S; m.change('p', (tx) => { tx.addPhase(); tx.updateMember(id.d, { phase: 2 }); }); const only = { rights: ['detail'], phases: [2], kinds: ['members'] }, why = (n) => { const ops = Lv.stepsBetween(m.state, n.state); return Rt.limitWhy(only, ops, m.state, n.state); };
  make(m, refs(id, 'ad'), 'Ours'); const go = (fn) => { const n = reopen(m); n.change('x', fn); return n; };
  eq(why(go((tx) => tx.removeMembers([id.d]))), null, 'who has one phase deletes a piece of it that is in a group'); eq(why(go((tx) => tx.removeMembers([id.a])))?.code, 'phase', 'and not one of another'); eq(why(go((tx) => Gr.createGroup(tx, refs(id, 'bc'), 'New'))), null, 'groups are free'); eq([...Rt.rightsNeeded(Lv.stepsBetween(m.state, go((tx) => Gr.createGroup(tx, refs(id, 'bc'), 'New')).state))], ['detail'], 'for who may detail');
});

await part('versions, comparing and merging', async () => {
  const { m, id } = site(); make(m, refs(id, 'abr'), 'Frame'); make(m, refs(id, 'cw'), 'Other'); const old = madeOf(copy(m.state)), g = Gr.groupsOf(m.state)[0].id; m.change('x', (tx) => { Gr.renameGroup(tx, g, 'Eje 1'); Gr.addToGroup(tx, g, refs(id, 'dx')); Gr.takeFromGroup(tx, refs(id, 'a')); Gr.dissolveGroup(tx, Gr.groupsOf(tx.s).find((q) => q.name === 'Other').id); }); make(m, refs(id, 'hf'), 'New one');
  const now = madeOf(copy(m.state)), R = Di.compareModels(old, now), rows = R.rows.filter((r) => r.list === 'groups'); eq(rows.map((r) => [r.state, r.changes.map((c) => [c.k, c.added, c.gone])]).sort(), [['added', []], ['changed', [['field', null, null], ['count', 2, 1]]], ['gone', []]], 'what became of each'); eq(R.rows.length, 3, 'and nothing else changed'); ok(!rows.some((r) => r.shop || r.asm || r.erect), 'no work for the shop or the site');
  const W = Wo.mountWords(R, old, now); eq(rows.map((r) => W.title(r)).sort(), ['Group Eje 1', 'Group New one', 'Group Other'], 'in words'); ok(!JSON.stringify(rows.map((r) => W.place?.(r))).includes('undefined'), 'with no hole in them');
  const back = Ba.checked(Ba.planPicked(m.state, old.state, rows, { ...R.match, rows: R.rows }, (p) => p + '9' + Math.floor(Math.random() * 1e6)).state, Md.readModel, Md.VERSION_LAST); eq(groups(back), groups(old.state), 'picked, they are as they were');
  eq(Di.compareModels(madeOf({ ...copy(m.state), uid: '1' }), madeOf({ ...copy(m.state), uid: '2' }), { way: 'place' }).rows.filter((r) => r.list === 'groups').length, 0, 'matched by place they are the same');
  // two copies of one job
  const S = site(); make(S.m, refs(S.id, 'ab'), 'Frame'); const start = copy(S.m.state), A = reopen(S.m), B = reopen(S.m), q = Gr.groupsOf(start)[0].id;
  A.change('x', (tx) => Gr.renameGroup(tx, q, 'Eje 1')); make(A, refs(S.id, 'cr'), 'Roof'); make(B, refs(S.id, 'df'), 'Roof'); const own = Me.ownNumbers(start, A.state, B.state, { build: null }), M = Me.merge3(start, A.state, own.state);
  eq([M.open, groups(M.state)], [0, [['Eje 1', [S.id.a, S.id.b]], ['Roof', [S.id.c, S.id.r]], ['Roof 2', [S.id.d, S.id.f]]]], 'both new groups, each with its name'); eq(M.names.map((n) => [n.list, n.was, n.now]), [['groups', 'Roof', 'Roof 2']], 'and it is said'); ok(!Md.readModel({ ...M.state, version: Md.VERSION_LAST }).warnings.length, 'it opens');
  B.change('x', (tx) => { tx.removeMembers([S.id.a, S.id.b]); }); const N = Me.merge3(start, A.state, B.state); ok(N.asks.some((x) => x.list === 'groups' || x.list === 'members') || !groups(N.state).some((x) => x[1].includes(S.id.a)), 'a deleted piece is in no group of what comes out');
});

await part('the copy for an older version', async () => {
  const { m, id } = site(), s = copy(m.state); m.change('x', (tx) => { tx.removePlaced([id.h]); }); make(m, refs(id, 'abf'), 'Frame'); const was = m.toJSON(), q = madeOf(m.state), o = Ol.olderModel(m, { built: q.built, marks: q.marks }); ok(o.model && !o.model.state.groups, 'has no groups', o.why); eq(o.model.state.members, m.state.members, 'and every piece'); eq(m.toJSON(), was, 'the model stays as it is'); ok(s.members.length === 4, 'made');
});

await part('the search box', async () => {
  const { m, id } = site(), X = () => Fi.indexOf(m.state, { words: { keys: { group: ['grupo'] } } }), f = (x, text) => Fi.find(x, text).refs.map((r) => r.id).sort(), ids = (k) => [...k].map((q) => id[q]).sort();
  const none = X(), was = ['beam', 'column', 'W12', 'concrete', 'A992'].map((q) => f(none, q)); eq(none.pieces.length, 7, 'the pieces there were'); make(m, refs(id, 'abrhx'), 'Marco eje A'); make(m, refs(id, 'cf'), 'Marco 2');
  const x = X(); eq(['beam', 'column', 'W12', 'concrete', 'A992'].map((q) => f(x, q)), was, 'everything else is found as before'); eq(f(x, 'marco eje A'), ids('abrhx'), 'by its name'); eq(f(x, 'Marco 2'), ids('cf'), 'and a short one'); eq(f(x, 'marco'), ids('abrhxcf'), 'by how the names start'); eq(f(x, 'grupo "Marco eje A"'), ids('abrhx'), 'after the word'); eq(f(x, 'group Marco 2 beam'), ids('c'), 'and with others');
  const S = Fi.suggest(x, 'marc'); eq(S.filter((s) => s.facet === 'group').map((s) => [s.label, s.n]).sort(), [['Marco 2', 2], ['Marco eje A', 5]], 'offered while typing'); for (const s of S.filter((y) => y.facet === 'group')) eq(Fi.find(x, s.text).n, s.n, 'and what is offered finds as many: ' + s.text);
  m.change('n', (tx) => Gr.renameGroup(tx, Gr.groupsOf(m.state)[0].id, 'Group 1')); eq(f(X(), 'group 1'), ids('cf'), 'the name a group gets by itself');
});

await part('pieces that take the place of others', async () => {
  const Bb = await load('builtup.js'), line = (tx, a, b) => tx.addMember({ type: 'beam', profile: 'W16x26', start: [a, 0, 0], end: [b, 0, 0] }), taper = (tx, x, d0, d1) => Bb.addBuiltup(tx, { P: [x, 0, 3000], x: [1, 0, 0], up: [0, 0, 1], L: 3000, d0, d1, bf: 200, tf: 12, tw: 8, weld: 6, material: 'A36' }), one = () => new Md.Model({ ...Md.emptyState('x'), uid: '0123456789abcdef' }), M = (...l) => l.map((id) => ({ kind: 'member', id })), of = (m) => Gr.groupsOf(m.state).map((g) => [g.name, g.refs.map((r) => r.id).sort()]);
  // a tapered beam of plates in two: every new plate is in the group, each of the plate it was cut off
  { const m = one(); let w; m.change('a', (tx) => { w = taper(tx, 0, 400, 700); Gr.createGroup(tx, M(w.web, w.bottom, w.top), 'T1'); }); m.change('s', (tx) => Ed.splitMembers(tx, [w.web], { kind: 'equal', n: 2 })); eq(of(m), [['T1', m.state.members.map((x) => x.id).sort()]], 'six plates, all in it'); m.change('v', (tx) => T.transformRefs(tx, tx.s, Gr.groupsOf(tx.s)[0].refs, T.moveXf(0, 5000, 0))); ok(m.state.members.every((x) => x.start[1] > 4000), 'moved as a group no plate stays behind', m.state.members.map((x) => x.start[1])); }
  { const m = one(); let w; m.change('a', (tx) => { w = taper(tx, 0, 400, 700); Gr.createGroup(tx, M(w.top), 'Top'); }); m.change('s', (tx) => Ed.splitMembers(tx, [w.web], { kind: 'equal', n: 2 })); eq(of(m)[0][1].length, 2, 'only the top flange was in one: only its two pieces are'); }
  // joined
  const joined = (inIt, other) => { const m = one(); let a, b, c, d; m.change('a', (tx) => { a = line(tx, 0, 3000); b = line(tx, 3000, 6000); c = line(tx, 20000, 23000); d = line(tx, 30000, 33000); const P = { a, b }; if (inIt) Gr.createGroup(tx, M(P[inIt], c), 'G'); if (other) Gr.createGroup(tx, M(P[other], d), 'H'); }); let r; m.change('j', (tx) => { r = Ed.joinMembers(tx, [a, b]); }); return Gr.groupsOf(m.state).filter((g) => g.refs.some((q) => q.id === r.id)).map((g) => g.name).join(); };
  eq([joined('a'), joined('b'), joined('a', 'b'), joined('b', 'a'), joined()], ['G', 'G', 'G', 'H', ''], 'the joined piece: the group of the first, or of the other when the first has none');
  { const m = one(); let v, w, c; m.change('a', (tx) => { v = taper(tx, 0, 400, 500); w = taper(tx, 3000, 500, 600); c = line(tx, 0, 3000); Gr.createGroup(tx, M(w.web, w.bottom, w.top, c), 'T2'); }); m.change('j', (tx) => Ed.joinMembers(tx, [v.web, w.web])); eq(of(m), [['T2', [v.web, v.bottom, v.top, c].sort()]], 'a beam of plates joined to one of a group: its three plates'); }
  // bars of a file made bars placed by hand
  { const { m, id } = site(); m.change('g', (tx) => Gr.createGroup(tx, refs(id, 'x'), 'Bars')); let now; m.change('p', (tx) => { now = tx.placeLoose([[id.x, BAR()]]); }); eq([of(m), m.state.rc.loose?.length || 0, m.state.rc.placed.length], [[['Bars', now]], 0, 2], 'a bar read from a file made one placed by hand stays in the group'); m.undo(); eq(of(m), [['Bars', [id.x]]], 'and undone, the one there was'); }
});
console.log(`test-detailcraft-groups: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
