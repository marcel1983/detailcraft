#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/** A piece leaves once (app/load-twice.js): two people who send it at the same moment, two copies that are merged, a copy brought back to the shop's server; two loads with one name; a piece
 *  that comes back with a version keeps its number and so its status. Made-up models only. Run: node bin/test-detailcraft-prod-twice.mjs */
import path from 'node:path';
import fs from 'node:fs';
import os from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';
const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const APP = path.join(REPO, 'public_html/assets/apps/detailcraft/dev'), HERE = fs.existsSync(path.join(REPO, '..', 'server')) ? path.join(REPO, '..') : path.join(REPO, '..', '..');
// the server's files read the app beside them, so the tests take both from the checkout: one copy of every module
const app = (f) => import(pathToFileURL(path.join(HERE, 'app', f)).href), srv = (f) => import(pathToFileURL(path.join(HERE, 'server', f)).href);
const I18n = await app('i18n.js'); I18n.init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const { Model, starterState, readModel } = await app('model.js'), { createLive } = await app('live.js'), { LiveClient, pack, unpack } = await app('live-client.js');
const { Room } = await srv('room.mjs'), { Store } = await srv('store.mjs'), { stemOf, logOf, copyProject, readJournal } = await srv('disk.mjs');
const { build } = await app('build.js'), Mk = await app('marks.js'), { markOpts } = await app('mark-rules.js'), St = await app('prod-state.js'), L = await app('load-list.js'), Tw = await app('load-twice.js'), { LOAD_START } = await app('prod-rec.js'), { merge3 } = await app('cmp-merge.js'), Ba = await app('ver-back.js'), Di = await app('cmp-diff.js');
let pass = 0, fail = 0;
const ok = (c, m, x) => { if (c) pass++; else { fail++; console.log('FAIL ' + m + (x !== undefined ? ' — ' + JSON.stringify(x) : '')); } };
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'dc-room-')), later = () => new Promise((r) => setTimeout(r, 12));
const settle = async () => { for (let i = 0; i < 6; i++) await later(); };
const ALL = ['detail', 'issue', 'status', 'unlock', 'manage'], who = (name, rights = ALL, phases = null) => ({ id: name.toLowerCase().padEnd(16, '0'), name, rights, phases });
const M = (o = {}) => ({ type: 'beam', profile: 'W16X31', material: 'A992', position: 'middle', rotation: 0, start: [0, 0, 4000], end: [6000, 0, 4000], phase: 1, ...o });

function base() {
  const m = new Model(starterState('Shed'));
  m.change('b', (tx) => { tx.addMember(M({ type: 'column', profile: 'W10X49', start: [0, 0, 0], end: [0, 0, 4000] })); tx.addMember(M()); tx.addMember(M({ start: [0, 3000, 4000], end: [6000, 3000, 4000], phase: 2 })); });
  return m;
}
let N = 0, clock = Date.now();
function newRoom(text = base().toJSON(), limits = {}, dir = path.join(TMP, 'p' + ++N)) {
  if (text !== null) Store.make(dir, text, { by: 'Ana' });
  const lines = new Map();
  const R = new Room(new Store(dir), { now: () => clock, limits, send: (c, m) => lines.get(c)?.(m), all: (m, x) => { for (const [k, f] of lines) if (k !== x) f(m); }, drop: (c) => lines.get(c)?.drop?.() });
  R.opened = R.open(); R.lines = lines; R.dir = dir;
  return R;
}
let K = 0;
/** One person at a window: his own Model, the app's adapter and client. */
async function person(R, w, { resume = null, away = null } = {}) {
  const m = new Model(starterState('own')), live = createLive(() => m), says = [], refused = [], p = { m, live, says, refused, cut: false };
  const transport = (h) => {
    const id = 'k' + ++K; let open = true; p.line = id;
    const f = (msg) => { const b = unpack(pack(msg)); queueMicrotask(() => { if (open && !p.cut) h.message(pack(b)); }); };
    f.drop = () => { if (!open) return; open = false; R.lines.delete(id); if (R.conns.has(id)) R.leave(id); h.close('gone', 1012); }; p.drop = f.drop; p.f = f;
    if (p.cut) { queueMicrotask(() => h.close('no net', 1006)); return { send() {}, close() {} }; }
    R.lines.set(id, f); queueMicrotask(() => h.open());
    return { send: (b) => { if (!open || p.cut) return; const x = unpack(b); if (x.t === 'hello') p.R.join(id, p.who, x.b); else p.R.message(id, x); }, close: () => { if (open) { open = false; R.lines.delete(id); if (p.R.conns.has(id)) p.R.leave(id); } } };
  };
  p.R = R; p.who = w;
  const c = p.c = new LiveClient({ adapter: live, transport, name: w.name, proof: { t: 'x', get away() { return p.away || away; } } });
  if (resume) { c.c = resume.c; c.token = resume.token; c.everWelcomed = true; c.n = resume.n; c.q = 0; c.pending = resume.pending || []; }
  c.on('warn', (b) => says.push(b)); c.on('refused', (r) => refused.push(r));
  c.on('welcome', (b) => { if (b.catchup === 'snapshot' && b.done.length) c.pending = c.pending.filter((x) => !b.done.includes(x.n)); });
  live.bind(c); c.connect(); await settle();
  p.end = () => { c.leave(); live.unbind(); };
  return p;
}
const same = (p, R) => p.live.hash() === R.live.hash();
const why = (p) => p.says.filter((x) => x.dc === 'why').at(-1);


const ctx = (m) => { const state = m.state, built = build(state), marks = Mk.markParts(built, markOpts(state)), pieces = St.piecesOf(state, built, marks), revs = St.revsOf(state); return { state, built, marks, pieces, revs, prog: St.progress(state, pieces, revs, marks), homes: new Map() }; };
const T = { ...LOAD_START, kg: 20000 }, copy = (m) => { const c = new Model(); c.load(m.toJSON()); c.takeIdBlock?.(); return c; };
const put = (m, name, ids) => { let id; m.change('load', (tx) => { id = L.putLoad(tx, { ...T, name, items: ids.map((x, i) => ({ id: x, x: 0, y: 500 * i, m: '', s: '' })) }); }); return id; };
const send = (m, name, ids, d = '2026-05-04') => { const id = put(m, name, ids); m.change('send', (tx) => { L.sendLoad(tx, ctx(m), id, { d }); }); return id; };
const kinds = (m, name) => { const l = m.state.loads.find((x) => x.name === name); return L.placed(ctx(m), l).bad.map((b) => b.k); }, left = (m, name) => [...Tw.leftOn(m.state.loads.find((l) => l.name === name))].sort();
const shipped = (m) => { const c = ctx(m); return c.pieces.filter((p) => St.entryOf(c.prog, p.id).st.has('shipped')).map((p) => p.id).sort(); };

{ // two copies merged
  const s = base(), [c1, b1, b2] = s.state.members.map((x) => x.id), start = JSON.parse(s.toJSON()), S0 = readModel(s.toJSON()).state, a = copy(s), b = copy(s); b.state.seq = 5e5;
  send(a, 'Truck A', [c1, b1]); send(b, 'Truck B', [b1, b2]); void start;
  const r = merge3(S0, a.state, b.state), q = r.asks.find((x) => x.why === 'truck'); ok(q && r.open === 1 && q.pieces.join() === b1, 'a piece sent on two trucks is asked', r.asks.map((x) => x.why));
  const g = (c) => { const m = new Model(); m.state = merge3(S0, a.state, b.state, new Map([[q?.key, c]])).state; return m; }, m1 = g('mine'), m2 = g('theirs');
  ok(left(m1, 'Truck A').join() === [c1, b1].join() && left(m1, 'Truck B').join() === b2, 'yours: it goes off the list of the other load', [left(m1, 'Truck A'), left(m1, 'Truck B')]); ok(left(m2, 'Truck A').join() === c1 && left(m2, 'Truck B').join() === [b1, b2].join(), 'and the other way round');
  const c = ctx(m1), sum = m1.state.loads.reduce((k, l) => k + L.listOf(c, l).kg, 0); ok(Math.abs(L.remaining(c).sentKg - sum) < 0.1 && shipped(m1).length === 3, 'what is shipped weighs what the lists add up to', [L.remaining(c).sentKg, sum]);
  ok(readModel(JSON.stringify({ ...JSON.parse(m1.toJSON()) })).warnings.length === 0, 'and it is read back without a warning');
  const only = copy(s); send(only, 'Truck C', [b1]); const one = copy(s); one.state.seq = 6e5; send(one, 'Truck D', [b1]); const r2 = merge3(S0, only.state, one.state), k = r2.asks.find((x) => x.why === 'truck')?.key, m3 = merge3(S0, only.state, one.state, new Map([[k, 'mine']])).state; ok(m3.loads.length === 1 && m3.loads[0].name === 'Truck C', 'a load with nothing left on it goes', m3.loads.map((l) => l.name));
  // the same name
  const n1 = copy(s), n2 = copy(s); n2.state.seq = 7e5; put(n1, 'Truck 1', [c1]); put(n2, 'truck 1', [b2]); const rn = merge3(S0, n1.state, n2.state); ok(rn.names.length === 1 && rn.state.loads.map((l) => l.name).join() === 'Truck 1,truck 1 (2)', 'two loads with one name: theirs gets another, and it is said', [rn.names, rn.state.loads.map((l) => l.name)]);
  ok(merge3(S0, a.state, a.state).open === 0 && merge3(S0, a.state, s.state).open === 0 && !merge3(S0, a.state, a.state).names.length, 'nothing is asked when only one sent it, or both have the same load');
}
{ // a file that has it twice already: both loads say so, and it can be put right
  const s = base(), [c1, b1] = s.state.members.map((x) => x.id); send(s, 'T1', [c1, b1]); const two = copy(base()); two.state.seq = 5e5; two.state.loads = undefined; send(two, 'T2', [b1]); s.change('x', (tx) => { tx.s.loads = [...tx.s.loads, ...structuredClone(two.state.loads)]; });
  ok(kinds(s, 'T1').includes('double') && kinds(s, 'T2').includes('double'), 'each of the two loads says it', [kinds(s, 'T1'), kinds(s, 'T2')]); const c = ctx(s), p = L.placed(c, s.state.loads[1]); ok(/T1/.test(L.sayBad(p.bad[0], p.laid, String)) && !/prod\./.test(L.sayBad(p.bad[0], p.laid, String)), 'in words', p.bad);
  const u = copy(s); u.change('u', (tx) => { L.unsend(tx, ctx(u), u.state.loads[1].id, {}); }); ok(shipped(u).includes(b1) && !kinds(u, 'T1').length && kinds(u, 'T2').includes('sent'), 'one load taken back: it is still shipped, on the other', [shipped(u), kinds(u, 'T1'), kinds(u, 'T2')]);
  s.change('r', (tx) => { L.receive(tx, ctx(s), s.state.loads[1].id, {}, [b1]); }); ok(shipped(s).includes(b1) && !kinds(s, 'T1').length, 'said not to have come with one: it left on the other', shipped(s));
}
{ // on the shop's server, at the same moment
  const R = newRoom(), a = await person(R, who('Ana')), b = await person(R, who('Ben')), id = R.model.state.members[1].id; put(a.m, 'T1', [id]); put(b.m, 'T2', [id]); await settle();
  for (const p of [a, b]) p.m.change('send', (tx) => { L.sendLoad(tx, ctx(p.m), p.m.state.loads.find((l) => l.name === (p === a ? 'T1' : 'T2')).id, { d: '2026-05-04' }); }); await settle();
  ok(R.model.state.loads.filter((l) => l.snap).length === 1 && b.refused.length === 1 && why(b)?.code === 'truck' && why(b).by === 'T1', 'the second one to send it is refused, and told where it left', [R.model.state.loads.map((l) => !!l.snap), why(b)]); ok(same(a, R) && same(b, R), 'all are alike after it');
  put(a.m, 'T9', []); put(b.m, 'T9', []); await settle(); ok(R.model.state.loads.filter((l) => l.name === 'T9').length === 1 && why(b).code === 'name' && why(b).what === 'T9', 'two loads made at once with one name: the second is refused', why(b));
  a.m.change('bn', (tx) => { L.putBundle(tx, { name: 'X', ids: [R.model.state.members[2].id], l: 6000, w: 300, h: 300, tare: 0 }); }); b.m.change('bn', (tx) => { L.putBundle(tx, { name: 'Y', ids: [R.model.state.members[2].id], l: 6000, w: 300, h: 300, tare: 0 }); }); await settle(); ok(R.model.state.bundles.length === 1 && why(b).code === 'bundle', 'or one piece in two bundles', why(b)); a.end(); b.end();
}
{ // a copy brought back
  const R = newRoom(), a = await person(R, who('Ana')), pid = 'ab'.repeat(8), text = R.takeCopy(who('Ana'), pid), [c1, b1, b2] = R.model.state.members.map((m) => m.id), mine = new Model(); mine.load(text); mine.takeIdBlock?.(); mine.state.seq = 9e5;
  send(mine, 'Truck A', [c1, b1]); send(a.m, 'Truck B', [b1, b2]); await settle();
  const p = R.plan(mine.toJSON(), undefined, who('Ana'), pid), q = p.clashes.find((x) => x.why === 'truck'); ok(p.clashes.length === 1 && q?.can && !p.refused.length, 'it is asked which truck it left on', [p.clashes, p.refused]);
  const back = R.toJSON ? null : R.live.hash(), k = R.join3(p.id, {}, R.q, who('Ana')); ok(k.done && !k.failed && back, 'joined', k); const M1 = { state: R.model.state }; ok(left(M1, 'Truck A').join() === c1 && left(M1, 'Truck B').join() === [b1, b2].join(), 'the project keeps its own: the copy\'s load comes without the piece', M1.state.loads.map((l) => [l.name, [...Tw.leftOn(l)]]));
  await settle(); ok(same(a, R), 'and everybody has it so'); a.end();
  const R2 = newRoom(), b = await person(R2, who('Ana')); const t2 = R2.takeCopy(who('Ana'), pid), m2 = new Model(); m2.load(t2); m2.state.seq = 9e5; send(m2, 'Truck A', [b1]); put(m2, 'Extra', [c1]); send(b.m, 'Truck B', [b1, b2]); put(b.m, 'extra', []); await settle();
  const p2 = R2.plan(m2.toJSON(), undefined, who('Ana'), pid), q2 = p2.clashes.find((x) => x.why === 'truck'), l2 = R2.look(p2.id, { [q2?.id]: 'mine' }, who('Ana')); ok(q2 && !l2.refused.length && l2.names.length === 1 && l2.names[0].now === 'Extra (2)', 'the other way round, and a name that is taken', [l2.refused, l2.names]);
  R2.join3(p2.id, { [q2?.id]: 'mine' }, R2.q, who('Ana')); const M2 = { state: R2.model.state }; ok(left(M2, 'Truck A').join() === b1 && left(M2, 'Truck B').join() === b2 && M2.state.loads.some((l) => l.name === 'Extra (2)'), 'the copy\'s counts: it goes off the project\'s load', M2.state.loads.map((l) => [l.name, [...Tw.leftOn(l)]])); b.end();
}
{ // a piece that left, was deleted, and is brought back from a version
  const m = base(), [, b1] = m.state.members.map((x) => x.id), old = JSON.parse(JSON.stringify(m.state)); send(m, 'T1', [b1]); m.change('note', (tx) => { L.putBundle(tx, { name: 'X', ids: [b1], l: 6000, w: 300, h: 300, tare: 0 }); }); m.change('del', (tx) => tx.removeMembers([b1]));
  const made = (state) => { const built = build(state), marks = Mk.markParts(built, markOpts(state)); marks.footingPits = new Map(); marks.footingMark = new Map(); return { state, built, marks }; }, C = Di.compareModels(made(old), made(m.state)), row = C.rows.find((r) => r.list === 'members' && r.state === 'gone');
  let n = 900; const p = Ba.planPicked(m.state, old, [row], { ...C.match, rows: C.rows }, (x) => x + ++n); ok(p.state.members.some((x) => x.id === b1), 'it has its own number again, also when a load names it', p.state.members.map((x) => x.id)); m.change('back', (tx) => Ba.putState(tx, p.state)); ok(shipped(m).includes(b1) && L.remaining(ctx(m)).leftN === 2, 'and is still shipped: it is not listed to ship again', [shipped(m), L.remaining(ctx(m)).leftN]);
}
{ // a merge of a large model does not grow with the square of its size
  const m = new Model(starterState('Large')); m.change('b', (tx) => { for (let i = 0; i < 4000; i++) tx.addMember(M({ start: [0, 500 * i, 4000], end: [6000, 500 * i, 4000] })); }); const a = copy(m), b = copy(m), t0 = Date.now(), r = merge3(m.state, a.state, b.state); ok(!r.asks.length && Date.now() - t0 < 1500, 'a merge of 4,000 members', Date.now() - t0);
}
{ // nobody puts in a section with the name of one of the catalog
  const R = newRoom(), a = await person(R, who('Eva', ['detail'], [2])); const bad = { name: 'W21X50', kind: 'I', d: 100, bf: 50, tw: 5, tf: 5, r: 0 }; a.c.send({ t: 'edit', n: a.c.n + 1, b: { label: 'x', ops: [{ o: 'add', path: ['profiles'], id: bad.name, v: bad }], touched: [] } }); await settle(); ok(!R.model.state.profiles.length && why(a)?.code === 'invalid', 'a hand-made message with it is refused', [R.model.state.profiles, why(a)]);
  const good = { ...bad, name: 'Shop I 100' }; a.c.send({ t: 'edit', n: a.c.n + 2, b: { label: 'x', ops: [{ o: 'add', path: ['profiles'], id: good.name, v: good }], touched: [] } }); await settle(); ok(R.model.state.profiles.length === 1, 'one of the shop goes in', why(a)); a.end();
}
console.log(`${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
