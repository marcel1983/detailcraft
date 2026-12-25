#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/** The one gate for every edit in a project of the shop's server (app/central-rights.js limitWhy, server/room.mjs, plant-list.mjs): rights by kind of work, ways round them with a client made by hand, whole lists, the model's
 *  own number, going back, who gives what, and how it is kept for a server from before. Made-up models. Run: node bin/test-detailcraft-team-gate.mjs */
import path from 'node:path';
import fs from 'node:fs';
import { newRoom, person, who, ok, done, beam, column, cast, go, settle, same, why, Md, app, srv, PID, bring, open, TMP, ALL } from '../lib/room-kit.mjs';
const Rt = await app('central-rights.js'), { ONE_BY_ONE } = await app('live.js'), { whyText } = await app('central.js'), P = await app('plantsteel/plantsteel.js'), eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m, [a, b]);
const some = (name, kinds, rights = ['detail'], phases = null) => ({ ...who(name, rights, phases), kinds });
/** Four pieces: two columns (the second of phase 2), a beam with a joint, a beam alone; a footing and a concrete column. */
function shed() { const m = new Md.Model(Md.starterState('Shed')), id = go(m, (tx) => { const c = tx.addMember(column(0, 0)), d = tx.addMember(column(6000, 0, { phase: 2 })), b = tx.addMember(beam()), e = tx.addMember(beam({ start: [0, 3000, 4000], end: [6000, 3000, 4000] })), j = tx.addConnection({ type: 'sheartab', beam: b, end: 'start', column: c }), f = tx.addFooting({ x: 0, y: 0 }), r = tx.addRc(cast(9000, 0)); return { c, d, b, e, j, f, r }; }); return { m, id }; }
let N = 100; const raw = async (p, ops, body = {}) => { const n = p.c.n + ++N; p.says.length = 0; p.R.message(p.line, { t: 'edit', n, b: { label: 'by hand', ops: [].concat(ops), touched: [], seen: p.R.q, ...body } }); await settle(); const w = why(p); return w && w.n === n ? w.code + (w.kind ? ':' + w.kind : '') : 'in'; };
const put = (p, v) => ({ o: 'put', path: p.split('/'), v }), add = (p, v) => ({ o: 'add', path: p.split('/'), id: v.id, v }), del = (p, id) => ({ o: 'del', path: p.split('/'), id });

{ // each kind of work, with the program's own window
  const { m, id } = shed(), R = newRoom(m.toJSON()), eva = await person(R, some('Eva', ['joints'])), leo = await person(R, some('Leo', ['members'])), eq1 = (p, m2) => ok(same(p, R), m2);
  const tried = async (p, f) => { p.says.length = 0; go(p.m, f); await settle(); const w = why(p); return w ? w.code + ':' + (w.kind || '') : 'in'; };
  eq([await tried(eva, (tx) => tx.addConnection({ type: 'sheartab', beam: id.b, end: 'end', column: id.d })), await tried(eva, (tx) => tx.updateMember(id.b, { profile: 'W18X35' })), await tried(eva, (tx) => tx.removeMembers([id.e])), await tried(eva, (tx) => tx.removeFootings([id.f]))], ['in', 'kind:members', 'kind:members', 'kind:concrete'], 'joints: a joint, not a profile, not a beam, not a footing'); eq1(eva, 'what was refused is put back');
  eq([await tried(leo, (tx) => tx.removeMembers([id.b])), await tried(leo, (tx) => tx.updateMember(id.b, { profile: 'W18X35' })), await tried(leo, (tx) => tx.removeMembers([id.e])), await tried(leo, (tx) => tx.addMember(beam({ start: [0, 5000, 0], end: [900, 5000, 0] })))], ['kind:joints', 'in', 'in', 'in'], 'members: a beam with a joint cannot go, another profile, a beam alone, a new one'); eq1(leo, 'the same');
  const cleo = await person(R, some('Cleo', ['concrete'])); eq([await tried(cleo, (tx) => tx.addRc(cast(12000, 0))), await tried(cleo, (tx) => tx.removeFootings([id.f])), await tried(cleo, (tx) => tx.removeConnections([id.j]))], ['in', 'in', 'kind:joints'], 'concrete: an element and a footing, not a joint');
  const w = why(cleo); ok(whyText(w, 'Delete').includes('joints') && !whyText(w, 'Delete').includes('{'), 'in words', whyText(w, 'Delete')); ok(cleo.says.some((x) => x.dc === 'why') && R.conns.size === 3, 'to him');
  // what everybody may who details
  eq([await raw(eva, add('versions', { id: 'e9000001', name: 'x', at: '2026-05-01T10:00:00.000Z', by: 'Eva' })) !== 'kind:base', await raw(eva, put('topics', [])) !== 'in'], [true, true], 'a version is not refused for its kind; a whole list is');
  // grids, levels and what nobody named
  const g = R.model.state.grids, before = R.live.hash(); eq([await raw(eva, put('grids', { ...g, x: g.x.map((x, i) => (i ? x : { ...x, at: 500 })) })) !== 'in', await raw(eva, put('name', 'Mine')), await raw(eva, put('plant', []))], [true, 'kind:base', 'in'], 'the rest is not his; an empty list for no list is nothing');
  eq(['something', 'grids', 'numbering', 'rc', 'sheetSetup', 'drawingSettings', 'gens'].map((l) => Rt.limitWhy({ kinds: ['joints'] }, [put(l + '/x', 1)], {}, {})?.kind), ['base', 'base', 'base', 'concrete', 'sheets', Rt.kindOf('drawingSettings'), 'members'], 'each has its kind, and what nobody named is of the base'); void before;
  // ways round
  const M0 = R.model.state.members[0], h = R.live.hash();
  const tries = [[del('members', id.d), add('members', { ...M0, id: id.d })], put('members/#' + id.c + '/holes', []), add('members/#' + id.c + '/holes', { id: 'h1', face: 'web', x: 100, y: 0, d: 22 }), put('members', []), { o: 'ord', path: ['members'], v: [id.d] }, [put('connections/#' + id.j + '/params', {}), put('members/#' + id.c + '/profile', 'W12X26')], put('gens', [{ id: 'g1' }]), put('members/#' + id.e + '/phase', 2)], got = []; for (const o of tries) got.push(await raw(eva, o));
  ok(!got.includes('in') && got.filter((x) => x === 'kind:members').length >= 4, 'made again under its number, a hole, a list, an order, beside something allowed', got); ok(R.live.hash() === h, 'nothing went in');
  eq([await raw(eva, put('issues', [])), await raw(eva, { o: 'add', path: ['prodLog'], id: 'pe-1', v: { id: 'pe-1' } })], ['right', 'right'], 'and issuing and the shop stay rights of their own'); for (const p of [eva, leo, cleo]) p.end();
  const none = await person(R, some('Nil', [])), odd = await person(R, some('Odd', ['later'])); eq([await raw(none, put('members/#' + id.c + '/rotation', 5)), await raw(odd, put('members/#' + id.c + '/rotation', 5)), Rt.limitWhy({ kinds: [] }, [put('sheetSetup/x', 1)], {}, {})?.kind], ['kind:members', 'kind:members', 'sheets'], 'no kinds, and one that nobody knows, fit nothing'); none.end(); odd.end();
}

{ // the holes there were
  const { m, id } = shed(), R = newRoom(m.toJSON()), a = await person(R, who('Ana')), b = await person(R, who('Ben', ['detail'], [1])), h = R.live.hash();
  const all = [...ONE_BY_ONE].filter((k) => R.model.state[k]?.length); ok(all.length >= 4 && all.includes('members') && !ONE_BY_ONE.has('plant') && !ONE_BY_ONE.has('connTemplates'), 'lists that go one by one', all); const got = []; for (const k of all) got.push(await raw(a, { o: 'put', path: [k], v: [] }), await raw(a, { o: 'put', path: [k], x: 1 })); ok(got.every((x) => x === 'invalid') && R.live.hash() === h, 'none of them is taken whole', got);
  eq([await raw(a, put('uid', '0123456789abcdef')), await raw(a, { o: 'put', path: ['uid'], x: 1 })], ['invalid', 'invalid'], 'the number of the model stays');
  // notes on the drawings: one by one for who has some phases, not all at once
  const note = (n) => ({ id: 'n' + n, sheet: 'a', kind: 'text', x: 1, y: 1, text: 'x' }); eq([Rt.limitWhy({ phases: [1] }, [add('annots', note(1))], {}, {}), Rt.limitWhy({ phases: [1] }, [put('annots', [])], {}, {})?.code, Rt.limitWhy({ phases: [1] }, [{ o: 'ord', path: ['annots'], v: [] }], {}, {})?.code], [null, 'whole', 'whole'], 'notes');
  ok(await raw(b, put('members/#' + id.d + '/rotation', 5)) === 'phase', 'phases as before'); const chain = { members: [1, 2, 3, 4, 5].map((n) => ({ id: 'm' + n, phase: 1, attach: 'm' + (n % 5 + 1) })) }; eq(Rt.limitWhy({ phases: [1] }, [put('members/#m1/rotation', 5)], chain, chain)?.code, 'whole', 'welded in a circle: of the whole job'); a.end(); b.end();
}

{ // going back changes the whole model
  const { m, id } = shed(), R = newRoom(m.toJSON()), q = R.q, a = await person(R, who('Ana')); go(a.m, (tx) => tx.removeMembers([id.e])); await settle(); go(a.m, (tx) => tx.updateMember(id.c, { rotation: 90 })); await settle(); const code = (w, all) => { try { return String(R.goBack(q, w, all)); } catch (e) { return e.code + ':' + (e.more?.right || ''); } }, n = R.q;
  eq([code(who('Eva', ['manage'])), code(who('Eva', ['detail'])), code(who('Eva', ['detail', 'manage'], [1])), code(some('Eva', ['joints'], ALL)), code(who('Eva', ['detail', 'manage']), true)], ['right:detail', 'right:manage', 'phases:', 'kinds:', 'right:issue'], 'not with half of what it takes'); ok(R.q === n, 'nothing changed');
  go(a.m, (tx) => tx.setLocked([id.c], true)); await settle(); ok(R.model.state.members.find((x) => x.id === id.c).locked === true, 'one is locked'); eq(code(who('Eva', ['detail', 'manage'])), 'right:unlock', 'nor what is locked without the right to it'); eq([code(who('Eva', ['detail', 'manage', 'unlock'])), R.model.state.members.length], ['true', 4], 'with all of it'); a.end();
}

{ // racks: sent as one list, so who has not seen the newest of the others is refused
  const rack = (o) => { const rec = P.clean({ ...P.defaults('rack'), ...o }), g = P.build(rec); return [rec, g.members]; }, { m } = shed(), R = newRoom(m.toJSON()), a = await person(R, some('Ana', ['stairs', 'members'])), b = await person(R, who('Ben')), put1 = (p, at) => go(p.m, (tx) => { const [rec, mem] = rack({ origin: [0, at, 0] }); return tx.addPlant({ rec, phase: 1 }, mem).id; });
  const one = put1(a, 20000); await settle(); const two = put1(b, 40000); await settle(); put1(a, 60000); await settle(); eq([R.model.state.plant.length, a.refused.length, b.refused.length, same(a, R)], [3, 0, 0, true], 'three racks by two people'); void one;
  const S = () => R.model.state.plant, seen = R.q; go(b.m, (tx) => tx.updatePlant(two, { ...S().find((x) => x.id === two).rec, bays: [6000, 6000] }, P.build({ ...S().find((x) => x.id === two).rec, bays: [6000, 6000] }).members)); await settle(); const last = S(), old = JSON.parse(JSON.stringify(last)).map((x) => (x.id === two ? { ...x, rec: { ...x.rec, bays: [5000] } } : x));
  eq([await raw(a, put('plant', last.filter((x) => x.id !== two)), { seen }), await raw(a, put('plant', old), { seen }), await raw(a, put('plant', last.filter((x) => x.id !== two)), { seen: undefined })], ['changed', 'changed', 'changed'], 'a list without the rack of Ben, or with it as it was'); ok(S().length === 3, 'all are there');
  // also after the server was off meanwhile
  const T = newRoom(null, {}, (a.end(), b.end(), await settle(), R.store.close(), R.dir)), c = await person(T, who('Ana')); eq([await raw(c, put('plant', last.filter((x) => x.id !== two)), { seen }), await raw(c, put('plant', last.map((x) => (x.id === two ? { ...x, phase: 2 } : x))))], ['changed', 'in'], 'after a restart too; who has seen it may'); c.end();
  // some phases: record by record
  const w = { ...who('Leo', ['detail'], [1]) }, d = await person(T, w); eq([await raw(d, put('plant', T.model.state.plant.map((x) => (x.id === two ? { ...x, phase: 1 } : x)))), await raw(d, put('plant', T.model.state.plant.map((x) => (x.id === one ? { ...x, detached: ['zz'] } : x))))], ['phase', 'in'], 'with some phases: one of another phase no, one of his own yes'); d.end();
  const e = await person(T, some('Eva', ['stairs'])); e.says.length = 0; put1(e, 90000); await settle(); eq([why(e)?.code, why(e)?.kind, same(e, T)], ['kind', 'members', true], 'a rack is made of members: it needs both'); e.end();
}

{ // by a copy it is the same
  const { m, id } = shed(), R = newRoom(m.toJSON()), eva = some('Eva', ['joints']), c = open(R.takeCopy(eva, PID)); go(c, (tx) => { tx.updateMember(id.c, { profile: 'W12X26' }); }); go(c, (tx) => { tx.addConnection({ type: 'sheartab', beam: id.b, end: 'end', column: id.d }); });
  const { l, r } = bring(R, c.toJSON(), eva); eq([l.refused.length, l.refused[0]?.code, l.refused[0]?.kind, r.done, R.model.state.connections.length, R.model.state.members[0].profile], [1, 'kind', 'members', true, 2, 'W10X49'], 'a copy: the joint goes in, the profile is left out and named'); ok(Number.isInteger(R.keep(eva, 'Mine')), 'she keeps a version');
}

{ // who gives what
  const R = (rights, kinds = null, phases = null) => ({ rights, phases, kinds }), me = R(['manage', 'detail'], ['joints']), g = Rt.mayGive, H = Rt.hisToGive;
  eq([g(me, null, R(['detail'], ['joints'])), g(me, R(['detail'], ['joints']), null), g(me, R([]), R(['detail'], ['joints'])), g(me, R(['detail'], ['joints']), R(['detail'], []))], [true, true, true, true], 'who has joints gives joints'); eq([g(me, null, R(['detail'])), g(me, R(['detail'], ['joints']), R(['detail'])), g(me, R(['detail'], ['members']), null), g(me, R(['detail']), R(['detail'], ['joints'])), g(me, null, R(['manage'])), g(me, R(['detail'], ['joints']), R(['detail'], ['joints', 'later']))], [false, false, false, false, false, false], 'not more, and takes nothing from who has more');
  const boss = R(['manage']); eq([H(boss, R(['detail'], ['joints']), R(['detail'])), H(boss, R(['detail'], null, [1]), R(['detail'])), H(boss, null, R(['detail'], [])), H(boss, R(['detail']), R(['detail'], ['joints'])), H(boss, R(['detail'], ['joints']), R(['detail', 'manage'], ['joints']))], [false, false, false, true, true], 'nobody gives more detailing than there was without having it himself');
  // on the disk
  eq(Rt.keepRights({ rights: ['detail'], phases: [1] }), { rights: ['detail'], phases: [1] }, 'without kinds: as it was, to the letter'); const f = Rt.keepRights({ rights: ['detail'], phases: [1], kinds: ['joints'] }); eq([f.rights, f.phases, Rt.readRights(f)], [[], [], { rights: ['detail'], phases: [1], kinds: ['joints'] }], 'a server from before reads: look only');
  eq([Rt.readRights({ ...f, v: 3 }).rights, Rt.readRights({ ...f, may: { ...f.may, zones: ['zn-1'] } }).rights, Rt.readRights({ ...f, may: { ...f.may, zones: null } }).rights, Rt.readRights({ v: 2 }).rights, Rt.readRights({ may: {}, rights: ['detail'] }).rights], [[], [], ['detail'], [], []], 'what a later one wrote is not guessed'); eq([Rt.cleanRights({ kinds: [...Rt.KINDS] }).kinds, Rt.cleanRights({ kinds: ['base', 'members', 'members', 5, 'x"'] }).kinds, Rt.cleanRights({}).kinds, Rt.cleanRights({ kinds: 'members' }).kinds], [null, ['members', 'base'], null, null], 'read strictly; all six are no limit');
}

{ // who had no kinds yesterday has the same rights today: the old rule beside the new one, on made-up edits
  const { m, id } = shed(), st = m.state, L = ['members', 'connections', 'footings', 'grids', 'levels', 'profiles', 'versions', 'issues', 'lots', 'welds', 'name', 'zz'], of = { members: [id.b, id.c, id.d, id.e], connections: [id.j], footings: [id.f] }; let seed = 7, bad = 0; const rnd = (n) => (seed = (seed * 48271) % 2147483647) % n;
  for (let i = 0; i < 2000; i++) { const list = L[rnd(L.length)], ids = of[list] || ['x'], x = ids[rnd(ids.length)], phases = [null, [1], [2], [1, 2]][rnd(4)], op = rnd(5) === 0 ? { o: 'add', path: [list], id: x, v: { id: x } } : { o: 'put', path: [list, '#' + x, 'q'], v: 1 }, w = Rt.limitWhy({ phases, kinds: null }, [op], st, st);
    const piece = ['members', 'connections', 'footings'].includes(list), ph = !piece ? null : list === 'connections' ? [1] : list === 'footings' ? [1] : [x === id.d ? 2 : 1], free = op.o === 'add' && ['profiles', 'versions'].includes(list), empty = ['lots', 'issues', 'welds'].includes(list), want = !phases || free ? null : piece ? (ph.every((p) => phases.includes(p)) ? null : 'phase') : empty ? (list === 'lots' ? null : 'whole') : 'whole'; if ((w?.code || null) !== want && !(empty && (w?.code || null) === null)) { bad++; if (bad < 4) console.log(list, x, phases, op.o, w, want); } }
  ok(bad === 0, 'the same answer 2,000 times', bad);
}
void path; void fs; void TMP; void srv; done('team-gate');
