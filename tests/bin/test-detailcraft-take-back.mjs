#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/** One person's changes, or one joined copy's, taken back on the shop's server (server/take-back.mjs): made-up people and models only.
 *  Run: node bin/test-detailcraft-take-back.mjs */
import { Md, Live, app, ok, done, who, beam, column, cast, newRoom, person, settle, same, go, openAt, bring, PID, K, ALL } from '../lib/room-kit.mjs';
const Ana = who('Ana'), Ben = who('Ben'), Eva = who('Eva', ['detail']), Leo = who('Leo', ALL), S = (R) => R.model.state, M = (R, id) => S(R).members.find((m) => m.id === id);
const start = (n = 4, more = null) => { const m = new Md.Model(Md.starterState('Shed')); go(m, (tx) => { for (let i = 0; i < n; i++) tx.addMember(beam({ start: [0, i * 2000, 4000], end: [6000, i * 2000, 4000] })); more?.(tx); }); return newRoom(m.toJSON()); };
const op = { put: (id, f, v, list = 'members') => ({ o: 'put', path: [...list.split('/'), '#' + id, f], v }), add: (x, list = 'members') => ({ o: 'add', path: list.split('/'), id: x.id, v: x }), del: (id, list = 'members') => ({ o: 'del', path: list.split('/'), id }) };
let now = K.now; const says = (R, w, ...ops) => { K.now = now += 60e3; const why = R.commit({ c: w.name.charCodeAt(0), n: ++K.n, u: w.id, by: w.name, label: 'x', ops }); if (why) throw new Error(JSON.stringify(why)); return R.q; };
const take = async (R, qs, w = Leo, how = {}) => { const l = await R.back.plan(qs, w, 'Taken back: {who} ({n})'), t = typeof how === 'function' ? how(l) : how, r = R.join3(l.id, t, R.q, w, 'ignored', 1e6); return { l, r }; };
const code = async (f) => { try { await f(); return 'fine'; } catch (e) { return e.code || String(e.stack); } };
const sound = (R) => { const t = R.model.toJSON(), r = Md.readModel(t); return !r.warnings.length && !r.cut; };
const norm = (R) => { const m = new Md.Model(); m.load(R.model.toJSON()); const s = JSON.parse(JSON.stringify(m.state)); delete s.seq; for (const k of ['members', 'connections', 'plant']) s[k]?.sort((a, b) => (a.id < b.id ? -1 : 1)); return JSON.stringify(s); };
/** An edit as a window makes it: the whole difference between the model before and after `fn`, in one go. */
const edit = (R, w, fn) => { const m = openAt(R.fileAt(R.q)), a = JSON.parse(JSON.stringify(m.state)); let r; go(m, (tx) => { r = fn(tx); }); const why = R._decide(null, Live.stepsBetween(a, m.state), [], 0, w); if (why) throw new Error(JSON.stringify(why)); says(R, w, ...Live.stepsBetween(a, m.state)); return r; };
{ // the table of the specification, worked by hand
  const R = start(4, (tx) => { tx.s.members.forEach((m, i) => { if (i === 2) m.profile = 'W18X40'; }); }), q = [];
  q.push(says(R, Ana, op.put('m2', 'profile', 'W18X35'))); says(R, Ben, op.put('m2', 'material', 'A36')); q.push(says(R, Ana, op.put('m3', 'profile', 'W18X40'))); says(R, Ben, op.put('m3', 'profile', 'W21X44'));
  q.push(says(R, Ana, op.del('m4'))); q.push(says(R, Ana, op.add(beam({ id: 'm2000001', start: [0, 9000, 0], end: [3000, 9000, 0] })))); q.push(says(R, Ana, op.add(beam({ id: 'm2000002', start: [0, 9500, 0], end: [3000, 9500, 0] })))); says(R, Ben, op.put('m2000002', 'profile', 'W12X26')); says(R, Ben, op.put('m2', 'rotation', 90)); q.push(says(R, Ana, op.put('m1', 'rotation', 90)));
  const was = norm(R), last = R.q, { l, r } = await take(R, q);
  ok(r.done && M(R, 'm2').profile === 'W16X31' && M(R, 'm2').material === 'A36' && M(R, 'm2').rotation === 90, 'his profile goes back, the others’ material and rotation stay', M(R, 'm2'));
  ok(M(R, 'm3').profile === 'W21X44' && l.undo.stays.some((x) => x.field === 'profile' && x.by === 'Ben' && x.what.id === 'm3'), 'what Ben set after him stays, and is named', l.undo.stays);
  ok(M(R, 'm4') && S(R).members.findIndex((m) => m.id === 'm4') === 3 && !M(R, 'm2000001'), 'what he deleted is there again at its place, what he made goes');
  ok(l.clashes.length === 1 && l.clashes[0].why === 'worked' && l.clashes[0].by === 'Ben' && l.clashes[0].usual === 'theirs' && M(R, 'm2000002')?.profile === 'W12X26', 'what Ben worked on is a question, and stays', l.clashes);
  ok(sound(R) && l.undo.picked === 6 && l.undo.who.join() === 'Ana', 'it reads as a file');
  const v = R.versions(); ok(v.some((x) => x.q === last && x.before?.what === 'back' && x.kept) && v.some((x) => x.kind === 'taken' && x.label === 'Ana'), 'a version is kept before', v.map((x) => [x.q, x.kind, x.before]));
  const h = R.edits(0).edits[0]; ok(h.undid && h.label === 'Taken back: Ana (6)' && h.by === 'Leo', 'the history says so', h);
  const t2 = await take(R, [R.q]); ok(t2.r.done && norm(R) === was, 'taking that back gives the model as it was', t2.l.clashes);
  const L = R.back.list(Leo); ok(L.every && L.people.map((p) => p.name).join() === 'Ana,Ben,Leo' && L.edits.filter((e) => e.taken).map((e) => e.q).join() === String(last + 1), 'only the taking back counts as taken back now', L.edits.map((e) => [e.q, e.taken]));
  const t3 = await take(R, q, Leo, { 'worked:members/#m2000002': 'mine' }); ok(t3.r.done && !M(R, 'm2000002'), 'said so, it goes with Ben’s work');
  const R2 = newRoom(null, {}, R.dir); ok(norm(R2) === norm(R) && R2.q === R.q, 'started again it is the same');
}
{ // one field by turns; deleted after Ben had changed it; changed by others after the last one
  const R = start(), a1 = says(R, Ana, op.put('m1', 'profile', 'W18X35')); says(R, Ben, op.put('m1', 'profile', 'W18X40')); const a2 = says(R, Ana, op.put('m1', 'profile', 'W21X44')); says(R, Ben, op.put('m2', 'profile', 'W12X26')); const a3 = says(R, Ana, op.del('m2')), a4 = says(R, Ana, op.put('m3', 'material', 'A36')); says(R, Ben, op.put('m3', 'material', 'A572')); const a5 = says(R, Ana, op.put('m4', 'material', 'A36')); says(R, Ben, op.del('m4'));
  const { l } = await take(R, [a1, a2, a3, a4, a5].slice(0, 5)); ok(M(R, 'm1').profile === 'W18X40', 'Ana, Ben, Ana: Ben’s value', M(R, 'm1')); ok(M(R, 'm2')?.profile === 'W12X26', 'it comes back with what Ben had changed'); ok(M(R, 'm3').material === 'A572' && !M(R, 'm4'), 'Ben’s later work stays', l.clashes);
  ok(l.clashes.some((c) => c.why === 'gone' && c.by === 'Ben') || l.undo.stays.some((x) => x.gone), 'and what he deleted is named', [l.clashes, l.undo.stays]);
}
{ // a joint of somebody else on what goes; and on what changes
  const cols = (tx) => { tx.addMember(column(0, 0)); tx.addMember(column(6000, 0)); }, R = start(1, cols), J = () => S(R).connections, joint = (b, c, end = 'start', t = 'endplate') => (tx) => tx.addConnection({ type: t, beam: b, end, column: c });
  const id = edit(R, Ana, (tx) => tx.addMember(beam({ start: [0, 0, 3000], end: [6000, 0, 3000] }))), a = R.q; edit(R, Ana, joint(id, 'm2')); const a2 = R.q; edit(R, Ben, joint(id, 'm3', 'end')); const b = R.q, jb = J().at(-1).id;
  let { l } = await take(R, [a, a2]); const c = l.clashes[0]; ok(l.clashes.length === 1 && c.why === 'used' && c.on.length === 1 && c.on[0].id === jb && c.by === 'Ben' && c.can.includes('mine'), 'Ben’s joint on Ana’s beam is named', l.clashes); ok(M(R, id) && J().length === 1 && J()[0].id === jb && sound(R), 'the beam stays with Ben’s joint, Ana’s own joint goes', J().map((x) => x.id));
  ({ l } = await take(R, [a], Leo, (x) => ({ [x.clashes[0].id]: 'mine' }))); ok(!M(R, id) && !J().length && sound(R), 'said so, the beam goes with what is on it'); void b;
  // what was made for the other profile
  const q0 = (edit(R, Ana, (tx) => tx.updateMember('m1', { start: [0, 0, 4000], end: [6000, 0, 4000] })), edit(R, Ana, (tx) => tx.updateMember('m1', { profile: 'W18X35' })), R.q); edit(R, Ben, joint('m1', 'm2')); const j1 = J().at(-1).id; const p = await R.back.plan([q0], Leo, ''); ok(p.undo.besideN === 1 && p.undo.beside[0].what.id === j1 && p.undo.beside[0].on.id === 'm1' && p.undo.beside[0].by === 'Ben', 'Ben’s joint made for the other profile is named', p.undo.beside); ok(!p.refused.length && p.things === 1, 'and the profile can go back');
  const q1 = says(R, Ana, op.put('m2', 'material', 'A36')), p2 = await R.back.plan([q1], Leo, ''); ok(!p2.undo.besideN, 'a joint from before is not', p2.undo.beside);
  // Ana takes a joint off, Ben the member under it
  edit(R, Ana, (tx) => tx.removeConnections([j1])); const q2 = R.q; edit(R, Ben, (tx) => tx.removeMembers(['m2'])); const { l: l3 } = await take(R, [q2]); ok(l3.refused.length === 1 && l3.refused[0].code === 'needs' && l3.refused[0].needs.id === 'm2', 'what it stood on is gone: said', l3.refused);
}
{ // profiles, phases, racks: lists that are named or sent whole
  const R = start(4), prof = { name: 'OWN-1', type: 'I', d: 300, bf: 150, tf: 10, tw: 7, r: 8 }; void prof;
  const base = S(R).phases || []; says(R, Ana, { o: 'put', path: ['phases'], v: [...base, { n: 3, name: 'North' }] }); const a = R.q; says(R, Ben, { o: 'put', path: ['phases'], v: [...base, { n: 3, name: 'North' }, { n: 4, name: 'South' }] }); says(R, Ben, op.put('m1', 'phase', 4));
  await take(R, [a]); ok(S(R).phases.map((p) => p.n).join() === '1,4', 'her phase goes, his stays', S(R).phases);
  says(R, Ana, { o: 'put', path: ['phases'], v: [...S(R).phases, { n: 5, name: 'East' }] }); const a2 = R.q; says(R, Ben, op.put('m2', 'phase', 5)); const { l } = await take(R, [a2]); ok(S(R).phases.some((p) => p.n === 5) && l.clashes[0]?.why === 'used' && !l.clashes[0].can.includes('mine') && l.clashes[0].what.name === '5 East', 'a phase somebody uses stays, and can only stay', l.clashes);
}
{ // racks and platforms go as one list, and each is a record with the members it makes
  const PS = await app('plantsteel/plantsteel.js'), rec = (o = {}) => PS.clean({ ...PS.defaults('platform', { code: 'AISC' }), ...o }), add = (o) => (tx) => tx.addPlant({ rec: rec(o), phase: 1 }, PS.build(rec(o)).members).id, W = (R) => (S(R).plant || []).map((x) => x.id), of = (R, id) => S(R).members.filter((m) => m.gen?.startsWith(id + ':')).length;
  const R = start(), n0 = S(R).members.length, a = edit(R, Ana, add({ origin: [20000, 0, 0] })), qa = R.q, b = edit(R, Ben, add({ origin: [40000, 0, 0] })), nb = of(R, b); ok(nb > 3, 'a platform has members', nb); const was = norm(R);
  let { l } = await take(R, [qa]); ok(W(R).join() === b && of(R, b) === nb && S(R).members.length === n0 + nb && !l.clashes.length && sound(R), 'her platform goes whole, his stays whole', [W(R), l.clashes, l.refused]); await take(R, [R.q]); ok(norm(R) === was, 'and comes back whole');
  const m = S(R).members.find((x) => x.gen?.startsWith(a + ':')).id; says(R, Ben, op.put(m, 'material', 'A572')); ({ l } = await take(R, [qa])); ok(W(R).join() === [a, b].join() && of(R, a) === nb && l.clashes.some((c) => c.id === 'used:plant/#' + a) && l.things === 0, 'with a piece Ben worked on it stays whole', [l.clashes, l.things]);
  ({ l } = await take(R, [qa], Leo, (x) => Object.fromEntries(x.clashes.map((c) => [c.id, 'mine'])))); ok(W(R).join() === b && of(R, a) === 0 && sound(R), 'or goes whole', l.refused);
  const two = rec({ origin: [40000, 0, 0], width: (S(R).plant[0].rec.width || 2000) + 500 }); edit(R, Ana, (tx) => tx.updatePlant(b, two, PS.build(two).members)); const q2 = R.q, h2 = JSON.stringify(S(R).members); says(R, Ben, { o: 'put', path: ['plant'], v: S(R).plant.map((x) => ({ ...x, phase: 1, rec: { ...x.rec, name: 'Pump platform' } })) });
  const p = await R.back.plan([q2], Leo, ''); ok(p.clashes.length <= 1 && (p.clashes[0]?.why === 'list' ? p.things === 0 : true), 'changed by both: the record and its members are one question', [p.clashes, p.things, h2.length]);
}
{ // a profile of her own that somebody uses
  const R = start(), P = { name: 'BU-300', kind: 'I', d: 300, bf: 150, tf: 10, tw: 7, r: 8 }; let had = ''; try { edit(R, Ana, (tx) => { tx.addProfile(P); }); had = S(R).profiles[0]?.name; } catch (e) { ok(false, 'a profile', String(e)); } const a = R.q; says(R, Ben, op.put('m1', 'profile', had)); const { l } = await take(R, [a]); ok(S(R).profiles.length === 1 && l.clashes[0]?.why === 'used' && l.clashes[0].on[0].id === 'm1' && l.clashes[0].can.join() === 'theirs', 'it stays, and says for what', l.clashes); says(R, Ben, op.put('m1', 'profile', 'W16X31')); await take(R, [a]); ok(!S(R).profiles.length, 'not used any more, it goes');
}
{ // who may
  const R = start(), a = says(R, Ana, op.put('m1', 'profile', 'W18X35')), b = says(R, Eva, op.put('m2', 'profile', 'W18X35'));
  ok(await code(() => R.back.plan([a], Eva, '')) === 'back-others' && await code(() => R.back.plan([a, b], Eva, '')) === 'back-others', 'another’s changes need who manages it all'); ok(await code(() => R.back.plan([a], who('Max', ALL, [1]), '')) === 'back-others' && await code(() => R.back.plan([a], { ...who('Max'), kinds: ['members'] }, '')) === 'back-others', 'also when he manages a part'); ok(await code(() => R.back.plan([b], { ...Eva, rights: [] }, '')) === 'right', 'who only looks takes nothing back');
  ok(R.back.list(Eva).edits.map((e) => e.q).join() === String(b) && R.back.list(Eva).people.length === 1 && R.back.list(Leo).edits.length === 2, 'and sees his own to choose from');
  const l = await R.back.plan([a], Leo, ''); ok(R.join3(l.id, {}, R.q, Eva) === null && R.look(l.id, {}, Eva) === null, 'nobody else goes on with his plan'); ok(await code(() => R.join3(l.id, {}, R.q, { ...Leo, rights: ['detail'] })) === 'back-others', 'nor he, once he manages it no more');
  const e = await R.back.plan([b], Eva, ''), q = R.q; const no = { ...Eva, rights: ['status'] }, l1 = R.join3(e.id, {}, q, no); ok(l1.again && l1.refused[0]?.code === 'right' && R.q === q, 'her right was taken after she looked: she is shown that it cannot go in'); ok(R.join3(e.id, {}, q, no).done && R.q === q && M(R, 'm2').profile === 'W18X35', 'without the right to detail nothing goes in'); await take(R, [b], Eva); ok(M(R, 'm2').profile === 'W16X31', 'his own he takes back himself');
  for (const [qs, c] of [[[], 'back-none'], [null, 'back-none'], [['1', {}, -1, 1.5], 'back-none'], [[R.q + 1], 'back-gone'], [[1e15], 'back-gone'], [Array.from({ length: 2001 }, (_, i) => i + 1), 'back-many']]) ok(await code(() => R.back.plan(qs, Leo, '')) === c, 'a hand-made client: ' + c);
  const w = R.q; R.goBack(1, Leo); ok(await code(() => R.back.plan([a], Leo, '')) === 'back-whole' && R.back.list(Leo).edits.length === 0 && R.back.list(Leo).stop === 'whole', 'not from before the project went back', [w, R.back.list(Leo)]);
}
{ // a locked piece, another phase, a full disk, somebody works meanwhile, a large one
  const R = start(30), a = says(R, Eva, op.put('m1', 'profile', 'W18X35')); says(R, Ben, op.put('m1', 'locked', true)); const { l } = await take(R, [a], Eva); ok(l.refused[0]?.code === 'locked' && M(R, 'm1').profile === 'W18X35', 'a locked piece stays', l.refused);
  const ids = []; edit(R, Ana, (tx) => { for (let i = 0; i < 25; i++) ids.push(tx.addMember(beam({ start: [0, i * 1000, 9000], end: [3000, i * 1000, 9000] }))); }); const q = R.q; R.setGuard({ on: true, who: 'ask' }); const p = await R.back.plan([q], Leo, 'x'); ok(p.big > 0 && p.gone === 25, 'much would go: asked', [p.big, p.gone]); const r = R.join3(p.id, {}, R.q, Leo, '', 0); ok(r.again && S(R).members.length === 55, 'without the yes nothing goes'); 
  says(R, Ben, op.put('m2', 'rotation', 90)); const r2 = R.join3(p.id, {}, p.q, Leo, '', p.big); ok(r2.again && S(R).members.length === 55 && r2.undo, 'somebody worked meanwhile: shown again'); ok(R.join3(p.id, {}, r2.q, Leo, '', r2.big).done && S(R).members.length === 30 && M(R, 'm2').rotation === 90, 'then it goes'); ok(R.versions().some((v) => v.before?.what === 'del' && v.before.n === 25), 'the version before is kept as for any large delete'); R.setGuard({ on: true, who: 'manage' });
  const mine = edit(R, Eva, (tx) => { const l = []; for (let i = 0; i < 25; i++) l.push(tx.addMember(beam({ start: [0, i * 1000, 9000], end: [3000, i * 1000, 9000] }))); return l; }); const e = await R.back.plan([R.q], Eva, ''); ok(R.join3(e.id, {}, R.q, Eva, '', e.big).failed === 'big-manage' && M(R, mine[0]), 'where only who manages may delete much, he cannot this way either');
  const s = await R.back.plan([R.q], Leo, ''), put = R.store.roll; R.store.roll = () => { throw Object.assign(new Error('x'), { code: 'ENOSPC' }); }; const n = R.q; ok(R.join3(s.id, {}, R.q, Leo, '', s.big).failed === 'disk' && R.q === n, 'no version can be written: nothing is taken back'); R.store.roll = put;
}
{ // a joined copy out, what Ben did later stays; the same copy again
  for (const note of [true, false]) {
    const R = start(), copy = openAt(R.takeCopy(Ben, PID)); let nid; go(copy, (tx) => { nid = tx.addMember(column(9000, 0)); tx.updateMember('m1', { profile: 'W18X35' }); tx.updateMember('m2', { profile: 'W18X35' }); }); const text = copy.toJSON(), add = R.store.addJoin; if (!note) R.store.addJoin = () => { throw new Error('full'); };
    const j = bring(R, text, Ben); ok(j.r.done && j.r.things === 3, 'the copy is joined', j.r); const J = R.q; says(R, Ana, op.put('m2', 'profile', 'W21X44')); says(R, Ana, op.put('m3', 'material', 'A36'));
    const was = norm(R), { r } = await take(R, [J]); ok(r.done && S(R).members.length === 4 && M(R, 'm1').profile === 'W16X31' && M(R, 'm2').profile === 'W21X44' && M(R, 'm3').material === 'A36', 'it is out, Ana’s work stays'); const U = R.q;
    const again = bring(R, text, Ben); ok(again.l.things === 2 && again.r.done && S(R).members.length === 5 && M(R, 'm1').profile === 'W18X35' && M(R, 'm2').profile === 'W21X44', 'brought again it goes in again' + (note ? '' : ' (without a note)'), [again.l.things, again.l.clashes]);
    const q = R.q; ok(bring(R, text, Ben).l.things === 0, 'and a third time there is nothing'); await take(R, [q]); ok(S(R).members.length === 4, 'out once more');
    void U; void was; R.store.addJoin = add;
  }
  { // the taking back taken back: the copy is in again
    const R = start(), copy = openAt(R.takeCopy(Ben, PID)); go(copy, (tx) => { tx.addMember(column(9000, 0)); }); const text = copy.toJSON(); bring(R, text, Ben); const was = norm(R); await take(R, [R.q]); const U = R.q; await take(R, [U]); ok(norm(R) === was, 'the same as before'); ok(bring(R, text, Ben).l.things === 0, 'the copy is known again');
    go(copy, (tx) => { tx.updateMember('m2', { profile: 'W18X35' }); }); const l = bring(R, copy.toJSON(), Ben); ok(l.r.things === 1 && S(R).members.length === 5, 'only what is new in it goes in', l.r);
  }
}
{ // who is in sees it, who is not is told later; nobody can undo his way round it
  const R = start(), a = await person(R, Ana), l = await person(R, Leo); go(a.m, (tx) => tx.updateMember('m1', { profile: 'W18X35' })); await settle(); const q = R.q; await take(R, [q]); await settle(); ok(same(a, R) && same(l, R) && a.m.state.members[0].profile === 'W16X31', 'both windows show it'); ok(a.says.some((x) => x.dc === 'taken' && x.by === 'Leo' && x.n === 1) && !l.says.some((x) => x.dc === 'taken'), 'Ana is told', a.says.map((x) => x.dc));
  a.c.undo?.(); await settle(); ok(same(a, R) && M(R, 'm1').profile === 'W16X31', 'her own undo changes nothing any more'); go(a.m, (tx) => tx.updateMember('m2', { profile: 'W18X35' })); await settle(); const q2 = R.q; a.end(); await settle(); await take(R, [q2]); const b = await person(R, Ana); ok(b.says.some((x) => x.dc === 'taken'), 'or when she comes in'); b.end(); l.end();
}
{ // what the shop said stays
  const R = start(); says(R, Ana, op.add({ id: 'pe-1', k: 'on', st: ['cut'], ids: ['m1'], m: 'b1', s: 'ABCDEF0123456789', r: [], d: '2026-01-02', by: 'Ana' }, 'prodLog'), op.put('m1', 'profile', 'W18X35')); const { l } = await take(R, [R.q]); ok(S(R).prodLog?.length === 1 && l.undo.left === 1 && l.undo.made === 1 && M(R, 'm1').profile === 'W16X31', 'the shop’s word stays, and that the piece was cut is said', l.undo);
}
{ // concrete, grid lines and levels
  const R = start(1, (tx) => { tx.addRc?.(cast(0, 0)); }); const lv = S(R).levels[0]; says(R, Ana, { o: 'put', path: ['levels', '#' + lv.name, 'z'], v: lv.z + 100 }); const a = R.q; says(R, Ben, { o: 'add', path: ['levels'], id: 'Roof 9', v: { name: 'Roof 9', z: 99000 } }); await take(R, [a]); ok(S(R).levels.find((x) => x.name === lv.name).z === lv.z && S(R).levels.some((x) => x.name === 'Roof 9'), 'a level goes back, the new one of Ben stays', S(R).levels);
}
{ // random histories of three people, against a model worked out apart: of each setting only who wrote it last and what the others had left
  let seed = 7; const rnd = (n) => { seed = (seed * 1103515245 + 12345) % 2147483648; return Math.floor((seed / 2147483648) * n); }, PRO = ['W16X31', 'W18X35', 'W12X26', 'W21X44'], RUNS = Number(process.env.RUNS || 60); let stayed = 0, went = 0, used = 0, bad = 0;
  for (let run = 0; run < RUNS && bad < 3; run++) {
    const R = start(6, (tx) => { for (let i = 0; i < 4; i++) tx.addMember(column(0, i * 2000)); }), W = new Map(), set = (x, f, v, a) => { const s = x.f[f] ||= {}; s.v = v; s.a = a; if (!a) { s.o = v; x.o ||= x.mine; } }, P = [Ana, Ben, Eva], mineQ = []; let k = 0;
    for (const m of S(R).members) W.set(m.id, { id: m.id, t: m.type, on: true, f: Object.fromEntries(['profile', 'material', 'rotation'].map((f) => [f, { v: m[f], o: m[f] }])) });
    for (let e = 0; e < 40; e++) {
      const w = P[rnd(3)], a = w === Ana, live = [...W.values()].filter((x) => x.on && x.t !== 'joint'), joints = [...W.values()].filter((x) => x.on && x.t === 'joint'), x = live[rnd(live.length)], what = rnd(10), ops = [], drop = (y) => { y.on = false; y.byMe = a; ops.unshift(op.del(y.id, y.t === 'joint' ? 'connections' : 'members')); };
      if (what < 5) { const f = ['profile', 'material', 'rotation'][rnd(3)], v = f === 'profile' ? PRO[rnd(4)] : f === 'material' ? ['A992', 'A36', 'A572'][rnd(3)] : [0, 90, 180][rnd(3)]; if (x.f[f].v === v) continue; set(x, f, v, a); ops.push(op.put(x.id, f, v)); }
      else if (what < 7) { const id = 'm' + (5e6 + ++k), m = beam({ id, start: [0, k * 500, 8000], end: [3000, k * 500, 8000], name: '', cuts: [], holes: [] }); W.set(id, { id, t: 'beam', on: true, mine: a, f: Object.fromEntries(['profile', 'material', 'rotation'].map((f) => [f, { v: m[f], o: a ? undefined : m[f], a }])) }); ops.push(op.add(m)); }
      else if (what < 9) { const b = live.filter((y) => y.t === 'beam'), c = live.filter((y) => y.t === 'column'); if (!b.length || !c.length) continue; const id = 'j' + (6e6 + ++k), y = { id, t: 'joint', on: true, mine: a, of: [b[rnd(b.length)].id, c[rnd(c.length)].id], f: {} }; if (joints.some((q) => q.of[0] === y.of[0])) continue; W.set(id, y); ops.push(op.add({ id, type: 'endplate', beam: y.of[0], end: 'start', column: y.of[1], params: {} }, 'connections')); }
      else { drop(x); for (const j of joints) if (j.of.includes(x.id)) drop(j); ops.sort((p) => (p.path[0] === 'connections' ? -1 : 1)); }
      const q = says(R, w, ...ops); if (a) mineQ.push(q);
    }
    if (!mineQ.length) continue; const now0 = norm(R), l = await R.back.plan(mineQ, Leo, ''), r = R.join3(l.id, {}, R.q, Leo, '', 1e6); if (!r.done) { ok(false, 'run ' + run, r); bad++; continue; }
    const want = (x) => { const others = [...W.values()].filter((j) => j.t === 'joint' && j.of.includes(x.id)); if (!x.mine) return x.on ? true : !!x.byMe; if (!x.on) return false; return !!x.o || others.some((j) => want(j) && j.on); };
    const errs = [], beams = S(R).connections.map((j) => j.beam); if (new Set(beams).size < beams.length) errs.push(['two joints at one end']); for (const x of W.values()) {
      let is = want(x); const y = x.t === 'joint' ? S(R).connections.find((c) => c.id === x.id) : M(R, x.id); if (x.t === 'joint' && is && !x.of.every((id) => want(W.get(id)))) is = false; if (x.t === 'joint' && is && l.clashes.some((c) => c.why === 'end' && c.what.id === x.id && c.on.every((o) => S(R).connections.some((j) => j.id === o.id)))) is = false;
      if (is !== !!y) errs.push([x.id, is ? 'should be there' : 'should not', x]); else if (y && x.t !== 'joint') for (const [f, s] of Object.entries(x.f)) { const v = x.mine ? s.v : s.a ? s.o : s.v; if (y[f] !== v) errs.push([x.id, f, y[f], v]); }
      if (x.mine && x.on) (is ? stayed++ : went++);
    }
    used += l.clashes.filter((c) => c.why === 'used').length; if (errs.length || !sound(R)) { bad++; ok(false, 'random run ' + run, errs.slice(0, 4)); } else ok(true, '');
    if (run % 4 === 0) { const U = R.q; if (l.things) { await take(R, [U]); const n1 = norm(R); ok(n1 === now0, 'run ' + run + ': taken back again, as before', [n1.length, now0.length]); } }
  }
  ok(stayed > 20 && went > 20 && used > 5, 'the random histories have all cases', [stayed, went, used]);
}
{ // a wall of block: its shape goes as one thing, its name alone
  const W = (R, id) => S(R).masonry?.find((w) => w.id === id), wall = { a: [0, 0], b: [2775, 0], z0: 0, z1: 2400, piece: { l: 390, h: 190, t: 120 }, name: 'North' }; let id; const R = start(1, (tx) => { id = tx.addMasonry(wall); });
  edit(R, Ana, (tx) => tx.updateMasonry(id, { piece: { l: 290, h: 190, t: 120 } })); const a = R.q; edit(R, Ben, (tx) => tx.updateMasonry(id, { name: 'South' })); let { l } = await take(R, [a]); ok(W(R, id).piece.l === 390 && W(R, id).name === 'South' && !l.clashes.length && sound(R), 'her block goes back, his name stays', [W(R, id), l.clashes]);
  edit(R, Ana, (tx) => tx.updateMasonry(id, { piece: { l: 290, h: 190, t: 120 } })); const b = R.q; edit(R, Ben, (tx) => tx.updateMasonry(id, { z1: 3000 })); ({ l } = await take(R, [b])); ok(W(R, id).z1 === 3000 && W(R, id).piece.l === 290 && sound(R), 'the height he gave it after her stays with the shape it was given to', [W(R, id), l.clashes, l.undo.stays]); ok(JSON.stringify([l.clashes, l.undo.stays, l.refused]).includes('South'), 'and the wall is named', [l.clashes, l.undo.stays, l.refused]);
  const made = edit(R, Ana, (tx) => tx.addMasonry({ ...wall, a: [0, 9000], b: [3000, 9000] })); await take(R, [R.q]); ok(!W(R, made) && W(R, id) && sound(R), 'one that she drew goes');
}
done('test-detailcraft-take-back');
