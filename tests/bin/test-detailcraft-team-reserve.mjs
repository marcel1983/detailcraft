#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/** Pieces reserved for a time in a project of the shop's server (app/reserve.js, server/reserve.mjs): who has them, until when, and what others cannot do meanwhile, also with a window made by hand. Made-up models.
 *  Run: node bin/test-detailcraft-team-reserve.mjs */
import { newRoom, person, who, ok, done, beam, column, go, settle, same, why, Md, app, srv, bring, openAt, K, ALL } from '../lib/room-kit.mjs';
import fs from 'node:fs'; import path from 'node:path';
const Rv = await app('reserve.js'), Z = await app('zones.js'), { Room } = await srv('room.mjs'), { Store } = await srv('store.mjs'), { refuseEarly } = await app('central-early.js'), H = 3600e3, DAY = 24 * H;
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m, [a, b]), k = (id) => 'members/#' + id, code = (f) => { try { f(); return 'in'; } catch (e) { return e.code || String(e); } }, more = (f) => { try { f(); } catch (e) { return e.more; } return null; };
const D = (n, o = {}) => ({ ...who(n, ['detail']), ...o }), ana = D('Ana'), ben = D('Ben'), leo = D('Leo'), boss = who('Boss', ALL);
const put = (p, v) => ({ o: 'put', path: p.split('/'), v }), del = (p, id) => ({ o: 'del', path: p.split('/'), id }), add = (p, v) => ({ o: 'add', path: p.split('/'), id: v.id, v });
let N = 100; const raw = async (p, ops) => { const n = p.c.n + ++N; p.says.length = 0; p.R.message(p.line, { t: 'edit', n, b: { label: 'by hand', ops: [].concat(ops), touched: [], seen: p.R.q } }); await settle(); const w = why(p); return w && w.n === n ? w.code : 'in'; };
/** A column c, beams b1 (to the column, with a joint) and b2, b3; a plate welded to b1; a footing. */
function site() {
  const m = new Md.Model(Md.starterState('Site')), id = {}; go(m, (tx) => {
    id.c = tx.addMember(column(0, 0)); id.b1 = tx.addMember(beam({ start: [0, 0, 3000], end: [6000, 0, 3000] })); id.b2 = tx.addMember(beam({ start: [0, 3000, 3000], end: [6000, 3000, 3000] })); id.b3 = tx.addMember(beam({ phase: 2, start: [0, 6000, 3000], end: [6000, 6000, 3000] }));
    id.p = tx.addMember({ type: 'plate', profile: 'PL10x100', material: 'A36', position: 'middle', rotation: 0, start: [3000, 0, 3200], end: [3000, 0, 3500], phase: 1, attach: id.b1 }); id.f = tx.addFooting({ x: 0, y: 0 });
    id.j = tx.addConnection({ type: 'sheartab', beam: id.b1, end: 'start', column: id.c });
  }); return { m, id };
}
const room = (m, people = [ana, ben, leo, boss]) => { const R = newRoom(m.toJSON()); R.acts = []; R.act = (a) => R.acts.push(a); R.reserve.setPeople(people); return R; };
const again = (R) => { const Q = new Room(new Store(R.dir), { now: () => K.now, send: () => {}, all: () => {} }); Q.open(); return Q; };
const list = (R) => R.reserve.says().all;

{ // what is reserved, and what it stops
  const { m, id } = site(), R = room(m), a = await person(R, ana), b = await person(R, ben), V = R.reserve, size = Object.keys(R.model.state).length;
  eq(Md && m.state.members.find((x) => x.id === id.p).attach, id.b1, 'the plate is welded to the beam');
  const r = V.take(ana, { ids: [k(id.b1)], hours: 2, note: 'welding\nthe frame' }); await settle();
  eq([r.n, r.until - K.now, list(R)[0].ids.sort(), list(R)[0].note], [2, 2 * H, [k(id.b1), k(id.p)].sort(), 'welding the frame'], 'the beam with its plate'); ok(b.says.some((x) => x.dc === 'res' && x.set?.[0]?.by === 'Ana'), 'the other window is told');
  ok(b.says.some((x) => x.dc === 'res' && Array.isArray(x.all)), 'and had the whole list when it came in'); eq(Object.keys(R.model.state).length, size, 'nothing of it is in the model');
  const lies = { 'name of the beam': put(`members/#${id.b1}/name`, 'x'), 'length': put(`members/#${id.b1}/end`, [5000, 0, 3000]), 'deleting it': [del('connections', id.j), del('members', id.p), del('members', id.b1)], 'the plate on it': put(`members/#${id.p}/name`, 'x'), 'the joint': put(`connections/#${id.j}/params/rows`, 4), 'taking the joint off': del('connections', id.j),
    'locking it': put(`members/#${id.b1}/locked`, true), 'another phase': put(`members/#${id.b1}/phase`, 2), 'a plate welded on it': add('members', { ...m.state.members.find((x) => x.id === id.p), id: 'm900' }), 'a free piece welded to it': put(`members/#${id.b2}/attach`, id.b1), 'the welded plate taken off': put(`members/#${id.p}/attach`, id.b2), 'a joint from it to a free one': add('connections', { ...m.state.connections[0], id: 'j900', end: 'end' }), 'the whole list': put('members', R.model.state.members.map((x) => (x.id === id.b1 ? { ...x, name: 'y' } : x))), 'free and reserved together': [put(`members/#${id.b2}/name`, 'x'), put(`members/#${id.b1}/name`, 'x')] };
  const h = R.live.hash(); for (const [what, ops] of Object.entries(lies)) { const c = await raw(b, ops); eq(c, what === 'the whole list' ? 'invalid' : 'reserved', 'by hand: ' + what); ok(R.live.hash() === h, 'nothing went in: ' + what); }
  for (const what of ['name of the beam', 'the joint', 'deleting it', 'free and reserved together']) eq(await raw(b, lies[what]), 'reserved', 'the reason: ' + what);
  await raw(b, lies['the plate on it']); const w = why(b); eq([w.by, w.until, w.what?.id], ['Ana', r.until, id.p], 'who, until when and which');
  eq([await raw(b, put(`members/#${id.b2}/name`, 'x')), await raw(b, put(`members/#${id.c}/name`, 'x')), await raw(a, put(`members/#${id.b1}/name`, 'x')), await raw(a, put(`connections/#${id.j}/params/rows`, 4))], ['in', 'in', 'in', 'in'], 'the rest is free, and hers is hers');
  const w2 = await person(R, ben); a.says.length = 0; go(w2.m, (tx) => tx.updateMember(id.b1, { name: 'z' })); await settle(); ok(why(w2)?.code === 'reserved' && same(w2, R), 'a real window has it back'); w2.says.length = 0;
  go(w2.m, (tx) => tx.updateMember(id.c, { profile: 'W12X53' })); await settle(); eq([why(w2)?.code, why(w2)?.near, why(w2)?.what?.id], ['reserved', true, id.b1], 'the column beside it makes her beam another one: she is asked first'); w2.says.length = 0; go(w2.m, (tx) => tx.updateMember(id.c, { end: [0, 0, 5000] })); await settle(); eq(why(w2), undefined, 'a longer column changes nothing on it');
  // the joint between two owners
  const rb = V.take(ben, { ids: [k(id.c)], hours: 8 }); eq([await raw(a, put(`connections/#${id.j}/params/rows`, 3)), await raw(b, put(`connections/#${id.j}/params/rows`, 3))], ['reserved', 'reserved'], 'a joint between two is nobody\'s');
  V.share(ben, rb.id, [ana.id, 'nobody']); eq([list(R)[1].with.map((x) => x.u), await raw(a, put(`connections/#${id.j}/params/rows`, 3)), await raw(b, put(`connections/#${id.j}/params/rows`, 3))], [[ana.id], 'in', 'reserved'], 'until one lets the other in');
  eq([code(() => V.longer(ana, rb.id, 24)), code(() => V.end(ana, rb.id)), code(() => V.share(ana, rb.id, []))], ['right', 'right', 'right'], 'who was let in cannot lengthen or end it'); eq(V.others(ana).length, 1, 'others');
}

{ // taking: all or nothing, welded pieces, limits
  const { m, id } = site(), ids = []; go(m, (tx) => { for (let i = 0; i < 40; i++) ids.push(tx.addMember(beam({ start: [20000, i * 1000, 0], end: [25000, i * 1000, 0] }))); }); const R = room(m), V = R.reserve;
  V.take(ana, { ids: ids.slice(0, 3).map(k), hours: 2 }); const e = more(() => V.take(ben, { ids: ids.map(k), hours: 2 })); eq([list(R).length, e.takenN, e.taken.map((x) => x.by), e.rest], [1, 3, ['Ana', 'Ana', 'Ana'], 37], '40 with 3 taken: none, and which');
  const r = V.take(ben, { ids: ids.map(k), hours: 2, rest: true }); eq([r.n, r.left], [37, 3], 'the other 37'); V.end(ben, r.id);
  V.take(ana, { ids: [k(id.b1)], hours: 2 }); eq(more(() => V.take(ben, { ids: [k(id.p)], hours: 2 }))?.taken?.[0]?.by, 'Ana', 'a plate welded to hers is not his');
  eq([code(() => V.take(ben, { ids: ['connections/#' + id.j, k('zz'), 5, null, 'members/#__proto__'], hours: 2 })), code(() => V.take(ben, { ids: [k(id.b2)], hours: 3 })), code(() => V.take({ ...ben, rights: ['status'] }, { ids: [k(id.b2)], hours: 2 })), code(() => V.take(ana, { ids: [k(id.b1)], hours: 2 }))], ['res-none', 'body', 'right', 'res-yours'], 'what cannot be');
  eq(Rv.mostOf(40) + ' ' + Rv.mostOf(260) + ' ' + Rv.mostOf(2944) + ' ' + Rv.mostOf(12000), '50 65 736 2000', 'how many');
  const zone = { id: 'zn-1', ...Z.cleanZone({ name: 'N', pts: [[-1000, -1000], [9000, -1000], [9000, 9000], [-1000, 9000]], z: null, edge: 0 }).zone, id: 'zn-1' }, eve = D('Eve', { zones: ['zn-1'], places: [zone], kinds: null });
  R.reserve.setPeople([ana, ben, boss, eve]); eq([code(() => V.take(eve, { ids: [k(ids[9])], hours: 2 })), code(() => V.take(eve, { ids: [k(id.b2)], hours: 2 }))], ['res-taken', 'in'], 'only what one may change');
  R.reserve.setPeople([ana, ben, boss, { ...eve, places: [{ ...zone, pts: [[-1000, -1000], [9000, -1000], [9000, 1000], [-1000, 1000]] }] }]); ok(!list(R).some((x) => x.by === 'Eve'), 'a limit that no longer covers it ends it');
  const near = { ...boss, id: 'm'.repeat(16), zones: ['zn-1'], places: [zone], kinds: null }, far = V.take(ben, { ids: [k(ids[9])], hours: 2 }), here = V.take(ben, { ids: [k(id.b3)], hours: 2 }); eq([code(() => V.end(near, far.id)), code(() => V.end(near, here.id, 'needed'))], ['right', 'in'], 'who manages one zone ends only what is in it'); ok(R.acts.some((x) => x.k === 'freed' && x.how === 'manage' && x.label === 'needed' && x.name === 'Ben'), 'and it is written');
}

{ // the largest
  const m = new Md.Model(Md.starterState('Big')), ids = []; go(m, (tx) => { for (let i = 0; i < 2944; i++) ids.push(tx.addMember(beam({ start: [(i % 50) * 7000, i * 20, 0], end: [(i % 50) * 7000 + 6000, i * 20, 0] }))); }); const R = room(m), V = R.reserve;
  eq([code(() => V.take(ana, { ids: ids.slice(0, 737).map(k), hours: 2 })), code(() => V.take(ana, { ids: ids.slice(0, 736).map(k), hours: 2 })), code(() => V.take(ana, { ids: [k(ids[800])], hours: 2 }))], ['res-many', 'in', 'res-many'], '736 of 2,944 and not one more');
  const people = [ana]; for (let i = 0; i < 2; i++) { const p = D('P' + i); people.push(p); } R.reserve.setPeople([...people, ben]); V.take(people[1], { ids: ids.slice(736, 1472).map(k), hours: 2 }); V.take(people[2], { ids: ids.slice(1472, 2000).map(k), hours: 2 });
  const op = [put(`members/#${ids[2900]}/name`, 'x')], st = R.model.state; for (let i = 0; i < 30; i++) V.why(ben, op, st, st); const t0 = performance.now(); for (let i = 0; i < 200; i++) V.why(ben, op, st, st); const ms = (performance.now() - t0) / 200; ok(ms < 2, 'an edit costs under 2 ms more with 2,000 reserved', ms); console.log('# one edit more: ' + ms.toFixed(2) + ' ms');
}

{ // time
  const { m, id } = site(), R = room(m), a = await person(R, ana), b = await person(R, ben), V = R.reserve, t0 = K.now, r = V.take(ana, { ids: [k(id.b2)], hours: 2 }), name = () => raw(b, put(`members/#${id.b2}/name`, 'n' + ++N));
  K.now = r.until - 1; eq(await name(), 'reserved', 'a moment before'); K.now = r.until; eq(await name(), 'in', '17:00 exactly has ended'); V.tick(); await settle(); ok(!list(R).length && b.says.some((x) => x.gone?.[0] === r.id), 'and it is told'); ok(a.says.some((x) => x.dc === 'res-end' && x.how === 'time'), 'to who had it');
  const r2 = V.take(ana, { ids: [k(id.b2)], hours: 336 }); eq(list(R)[0].from, t0, 'taken again: from the first moment'); eq([r2.until, r2.short], [t0 + 14 * DAY, true], 'to 14 days from it');
  K.now = t0 + 13 * DAY; V.end(ana, r2.id); const r3 = V.take(ana, { ids: [k(id.b2)], hours: 336 }); eq(r3.until, t0 + 14 * DAY, 'given back on day 13 and taken again: day 14'); eq(code(() => V.longer(ana, r3.id, 336)), 'res-top', 'not longer');
  K.now = t0 + 14 * DAY; V.tick(); eq(code(() => V.take(ana, { ids: [k(id.b2)], hours: 2 })), 'res-rest', 'not again at once'); eq(code(() => V.take(ben, { ids: [k(id.b2)], hours: 2 })), 'in', 'somebody else may'); V.end(ben, list(R)[0].id); K.now += DAY + 1; V.tick(); eq(code(() => V.take(ana, { ids: [k(id.b2)], hours: 2 })), 'in', 'a day later she may');
  // the server stopped and started
  let Q = again(R); eq(Q.reserve.says().all.map((x) => x.by), ['Ana'], 'it is there after a start'); K.now += 3 * H; Q = again(R); eq(Q.reserve.says().all.length, 0, 'what ended meanwhile has ended');
  // the clock
  R.reserve.tick(); const c = V.take(ana, { ids: [k(id.b3)], hours: 8 }), real = K.now; void c; K.now = real - 40 * DAY; V.tick(); eq([list(R)[0].from, list(R)[0].until - K.now], [K.now, 8 * H], 'a clock put back: as long as it was meant, not 40 days'); K.now = real; V.tick(); eq(list(R).length, 0, 'and forward: ended');
  // files that are damaged
  const f = path.join(R.dir, 'reserve.json'), good = { id: 'rs-1', u: ana.id, by: 'Ana', from: K.now - H, until: K.now + H, note: '', ids: [k(id.b2)], with: [], asked: [] }, read = (x) => { fs.writeFileSync(f, typeof x === 'string' ? x : JSON.stringify(x)); const S = again(R); return S.reserve.says().all.length + ' ' + (S.notes || []).some((n) => n.code === 'reserve'); };
  eq([read({ v: 1, list: [good] }), read('{'), read({ v: 9, list: [good] }).split(' ')[0], read({ v: 1, list: [{ ...good, until: K.now + 90 * DAY }] }).split(' ')[0], read({ v: 1, list: [good, { ...good, id: 'rs-2' }, { id: '__proto__' }, null, { ...good, id: 'rs-3', ids: ['settings/#x'] }] }).split(' ')[0], read({ v: 1, list: 'x', last: 5, turns: [null] }).split(' ')[0]].map((x) => x.split(' ')[0]), ['1', '0', '0', '0', '1', '0'], 'only what is right is read');
}

{ // people
  const { m, id } = site(), R = room(m), V = R.reserve; V.take(ana, { ids: [k(id.b2)], hours: 24, with: [ben.id] }); V.take(ben, { ids: [k(id.b3)], hours: 24 }); V.setPeople([ana, leo, boss]); eq([list(R).map((x) => x.by), list(R)[0].with], [['Ana'], []], 'who left has nothing, and is let in nowhere'); ok(R.acts.some((x) => x.how === 'off'), 'it is written');
  V.setPeople([{ ...ana, rights: ['status'] }, leo]); eq(list(R).length, 0, 'nor who may only look'); V.setPeople(null); eq(code(() => V.take(ana, { ids: [k(id.b2)], hours: 24 })), 'in', 'taken'); const Q = again(R); Q.reserve.setPeople([leo]); eq(Q.reserve.says().all.length, 0, 'taken off while the project was closed');
}

{ // asking, and turns
  const { m, id } = site(), R = room(m), V = R.reserve, c = await person(R, leo), r = V.take(ana, { ids: [k(id.b2)], hours: 2 }); V.ask(ben, r.id, 'I need it'); V.ask(leo, r.id); eq([code(() => V.ask(ben, r.id)), code(() => V.ask(ana, r.id)), code(() => V.longer(ana, r.id, 8)), code(() => V.longer(boss, r.id, 8))], ['res-twice', 'res-yours', 'res-asked', 'in'], 'each once; who has it cannot lengthen it any more');
  V.end(ana, r.id); eq([more(() => V.take(ana, { ids: [k(id.b2)], hours: 2 }))?.taken?.[0]?.by, more(() => V.take(leo, { ids: [k(id.b2)], hours: 2 }))?.taken?.[0]?.turn], ['Ben', true], 'it is Ben\'s turn'); K.now += 601e3; V.tick(); await settle(); ok(c.says.some((x) => x.dc === 'res-turn'), 'then Leo\'s, who is told'); eq(more(() => V.take(ben, { ids: [k(id.b2)], hours: 2 }))?.taken?.[0]?.by, 'Leo', 'and not Ben\'s');
  V.take(leo, { ids: [k(id.b2)], hours: 2 }); const q = list(R)[0]; V.ask(ben, q.id); V.ask(ana, q.id); V.end(leo, q.id); V.take(ben, { ids: [k(id.b2)], hours: 2 }); eq(list(R)[0].asked.map((x) => x.by), ['Ana'], 'who still waits goes on waiting'); V.end(ben, list(R)[0].id); K.now += 1300e3; V.tick(); eq(code(() => V.take(leo, { ids: [k(id.b2)], hours: 2 })), 'in', 'after all turns, anybody');
}

{ // two at the same moment; undo; a split; taking back; a copy; going back
  const { m, id } = site(), text = m.toJSON(), R = room(m), a = await person(R, ana), b = await person(R, ben), V = R.reserve; eq([code(() => V.take(ana, { ids: [k(id.b2)], hours: 2 })), code(() => V.take(ben, { ids: [k(id.b2)], hours: 2 }))], ['in', 'res-taken'], 'the first has it'); V.end(ana, list(R)[0].id);
  go(b.m, (tx) => tx.updateMember(id.b2, { name: 'ben' })); await settle(); const v = V.take(ana, { ids: [k(id.b2), k(id.b1)], hours: 24 }); b.says.length = 0; b.m.undo(); await settle(20); eq([why(b)?.code, b.m.state.members.find((x) => x.id === id.b2).name, b.m.canUndo], ['reserved', 'ben', true], 'an undo is refused and stays to be done later'); ok(same(b, R), 'all is as it was');
  V.give(ana, v.id, [k(id.b2)]); b.m.undo(); await settle(20); ok(b.m.state.members.find((x) => x.id === id.b2).name !== 'ben' && same(b, R), 'and then it goes'); b.m.redo(); await settle(20); eq(list(R)[0].ids.includes(k(id.b2)), false, 'one given back alone');
  // deleted and back
  V.take(ana, { ids: [k(id.b2)], hours: 24 }); go(a.m, (tx) => tx.removeMembers([id.b2])); await settle(); a.m.undo(); await settle(20); eq(await raw(b, put(`members/#${id.b2}/name`, 'q')), 'reserved', 'deleted and brought back: still hers');
  // made again under a new number
  const old = R.model.state.members.find((x) => x.id === id.b2); eq(await raw(a, [del('members', id.b2), add('members', { ...old, id: 'm801' }), add('members', { ...old, id: 'm802', start: [0, 3100, 3000], end: [6000, 3100, 3000] })]), 'in', 'she splits it'); eq([await raw(b, put('members/#m801/name', 'q')), await raw(b, put('members/#m802/name', 'q'))], ['reserved', 'reserved'], 'both parts are hers');
  // a copy
  const c = openAt(text); go(c, (tx) => { tx.updateMember(id.b1, { name: 'from the copy' }); tx.updateMember(id.b3, { name: 'from the copy' }); }); const j = bring(R, c.toJSON(), ben, {}, 1), nm = (i) => R.model.state.members.find((x) => x.id === i)?.name; eq([nm(id.b3), nm(id.b1) === 'from the copy', j.l.refused?.map?.((x) => x.code)], ['from the copy', false, ['reserved']], 'a copy: the free one goes in, the other is named'); 
  // going back
  eq([more(() => R.goBack(1, boss))?.list?.map((x) => x.by), code(() => R.goBack(1, ana))], [['Ana', 'Ana'], 'right'], 'going back is stopped by what others have'); eq(code(() => R.goBack(1, boss, false, true)), 'in', 'unless they are ended'); eq(list(R).length, 0, 'which it does');
}

{ // the window says it itself, before it sends
  const { m, id } = site(), R = room(m), b = await person(R, ben), V = R.reserve; V.take(ana, { ids: [k(id.b2)], hours: 2 }); const held = new Rv.Held(list(R)), said = []; refuseEarly(b.c, { model: () => b.m, me: () => b.who, held: () => held, user: ben.id, now: () => K.now, why: (n, w) => said.push(w.code) });
  b.says.length = 0; go(b.m, (tx) => tx.updateMember(id.b2, { name: 'x' })); await settle(); eq([said, !!why(b), same(b, R)], [['reserved'], false, true], 'without asking the server'); go(b.m, (tx) => tx.updateMember(id.b3, { name: 'x' })); await settle(); ok(same(b, R) && said.length === 1, 'the rest goes');
}
done('team-reserve');
