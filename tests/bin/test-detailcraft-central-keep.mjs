#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/** The versions of a project on the shop's server and what is said of them: names, copies, how many stay, what was changed and on which piece; a full disk; and who works in some phases giving
 *  rights to others. Run: node bin/test-detailcraft-central-keep.mjs */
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
const { mayGive } = await app('central-rights.js'), { Users } = await srv('users.mjs'), { Projects } = await srv('projects.mjs');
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


const code = async (f) => { try { await f(); return ''; } catch (e) { return e.code || e.message; } };
/** Runs f while the disk takes nothing more. */
const full = async (f) => { const was = { writeSync: fs.writeSync, writeFileSync: fs.writeFileSync }, no = () => { throw Object.assign(new Error('ENOSPC'), { code: 'ENOSPC' }); }; Object.assign(fs, { writeSync: no, writeFileSync: no }); try { return await f(); } finally { Object.assign(fs, was); } };
const add = (p, x) => p.m.change('Add', (tx) => tx.addMember(M({ end: [x, 0, 4000] })));

{ // names
  const R = newRoom(), a = await person(R, who('Ana')), b = await person(R, who('Ben')); add(a, 7000); await settle();
  const q = R.keep(who('Ana'), 'For approval'); ok(R.keep(who('Ben'), 'Sent to the shop') === q, 'the same state'); const v = () => R.versions().find((x) => x.q === q);
  ok(v().label === 'For approval' && v().by === 'Ana' && v().also.map((x) => [x.label, x.by]).join() === 'Sent to the shop,Ben', 'a second name does not take the first one off', v()); R.keep(who('Ben'), 'Sent to the shop'); ok(v().also.length === 1, 'the same name twice is one');
  R.takeCopy(who('Ben'), 'ab'.repeat(8)); ok(v().by === 'Ana' && v().label === 'For approval' && v().copied && v().kind === 'kept', 'a copy taken from it does not change who made it', v());
  add(a, 7100); await settle(); R.takeCopy(who('Ben'), 'ab'.repeat(8)); const c = R.q, w = () => R.versions().find((x) => x.q === c); ok(w().kind === 'copy' && w().by === 'Ben' && w().kept, 'a version from a copy'); R.keep(who('Ana'), 'Named later'); ok(w().by === 'Ben' && w().also[0].label === 'Named later', 'gets a name too', w());
  R.goBack(q, who('Ana')); const z = R.q; R.keep(who('Ana'), 'After it'); const g = R.versions().find((x) => x.q === z); ok(g.kind === 'back' && g.label === String(q) && g.also[0].label === 'After it', 'and one that says the project went back', g);
  for (let i = 0; i < 25; i++) { const e = await code(() => R.keep(who('Ana'), 'n' + i)); if (i > 18) ok(e === 'many', 'not without end', e); }
  ok(R.letGo(q) && !v().kept && !v().also.length && v().kind === 'auto' && !v().copied && !R.letGo(99999), 'it can be let go'); a.end(); b.end();
}
{ // how many stay
  const R = newRoom(), a = await person(R, who('Ana')); const st = R.store, old = st.versions; const many = (n, more) => Array.from({ length: n }, (_, i) => ({ q: -1 - i, kept: true, kind: 'copy', copied: true, also: [], ...more })); add(a, 7000); await settle();
  st.versions = () => many(700); ok(R.keep(who('Ana'), 'x') === R.q, 'copies do not use up the names'); add(a, 7100); await settle(); st.versions = () => many(500, { kind: 'kept', copied: false }); ok(await code(() => R.keep(who('Ana'), 'y')) === 'versions', '500 with a name are the most'); ok(!(await code(() => R.takeCopy(who('Ana'), 'ab'.repeat(8)))), 'and a copy is still kept'); st.versions = old; ok(R.versions().find((v) => v.q === R.q).kept, 'so it can be joined'); a.end();
  const S2 = new Store(path.join(TMP, 'copies'), { keep: 2 }); Store.make(S2.dir, base().toJSON(), { by: 'A' }); S2.open(); const names = []; for (let i = 1; i <= 306; i++) { S2.add({ q: i, c: 0, n: 0, ops: [] }); S2.roll('x' + i, i, { kind: i === 3 ? 'kept' : 'copy', kept: true, label: i === 3 ? 'Mine' : '', by: 'A' }); names.push(i); } const v = S2.versions(); ok(v.some((x) => x.q === 3) && !v.some((x) => x.q === 1) && v.some((x) => x.q === 100) && v.length < 306, 'of the copies the last ones stay, and every one with a name', v.length); S2.close();
}
{ // a full disk
  const R = newRoom(), a = await person(R, who('Ana')); add(a, 7000); await settle(); const last = R.q;
  const got = await full(async () => { const p = await person(R, who('Ben')); return p; }); ok(got.c.status === 'live' && got.m.state.members.length === 4, 'the project opens when the disk is full', got.c.status); add(got, 7200); await settle(); ok(R.q === last + 1 && R.store.seats().last === got.c.c, 'his number is written with the next edit', R.store.seats().last);
  const e = await full(() => code(() => R.keep(who('Ana'), 'No room'))); ok(e === 'ENOSPC' && !fs.readdirSync(R.dir).some((n) => n.startsWith(stemOf(R.q))), 'a version that cannot be written leaves nothing', [e, fs.readdirSync(R.dir)]);
  const keep = fs.openSync; fs.openSync = (f, ...x) => { if (String(f).endsWith('.log') && x[0] === 'a') throw Object.assign(new Error('ENOSPC'), { code: 'ENOSPC' }); return keep(f, ...x); }; const e2 = await code(() => R.keep(who('Ana'), 'Half')); fs.openSync = keep; add(a, 7300); await settle(); const h = R.live.hash(), n = R.q;
  const again = newRoom(null, {}, R.dir); ok(e2 === 'ENOSPC' && again.q === n && again.live.hash() === h, 'nor does it hide the edits after it', [e2, again.q, n]);
  a.end(); got.end();
  const dir = path.join(TMP, 'u'); fs.mkdirSync(dir); const U = new Users(dir), ana = await U.add({ name: 'ana.lopez', password: 'correct horse 1', admin: true, mustChange: false }), eva = await U.add({ name: 'eva.ruiz', password: 'correct horse 2', mustChange: false });
  await full(async () => { const s = U.open(await U.check('ana.lopez', 'correct horse 1', 'x')); ok(U.session(s.cookie)?.user.id === ana.id, 'one signs in with a full disk'); ok(await code(() => U.change(eva.id, { off: true })) === 'ENOSPC' && !U.get(eva.id).off, 'a change of the people that cannot be written is not made by half'); ok(await code(() => U.setPassword(eva.id, 'another horse 3')) === 'ENOSPC' && await U.matches(eva.id, 'correct horse 2'), 'nor a password'); ok(await code(() => U.add({ name: 'new.one', password: 'correct horse 4' })) === 'ENOSPC' && U.list().length === 2, 'nor a person'); });
  ok(U.late && !fs.existsSync(U.sfile), 'and the old list of who is in goes'); U.again(); ok(!U.late && new Users(dir).sessions.size === 1, 'written when there is room');
  const P = new Projects(dir, { strings: () => ({}) }), id = 'ab'.repeat(8); fs.mkdirSync(path.join(dir, 'projects', id)); P.all.set(id, { id, name: 'One', made: '', by: '', people: {} }); await full(async () => { ok(await code(() => P.rename(id, 'Two')) === 'ENOSPC' && P.get(id).name === 'One' && await code(() => P.setPeople(id, eva.id, { rights: ['detail'] })) === 'ENOSPC' && !Object.keys(P.get(id).people).length, 'nor a project'); }); await P.stop();
}
{ // what was changed, on which piece
  const R = newRoom(), a = await person(R, who('Ana')), b = await person(R, who('Ben')), id = a.m.state.members[1].id; a.m.change('Set profile', (tx) => { tx.updateMember(id, { profile: 'W18X35' }); }); await settle(); b.m.change('Mover la viga', (tx) => { tx.updateMember(id, { phase: 1, rotation: 90 }); }); await settle(); R.keep(who('Ana'), 'v1'); add(a, 7000); await settle(); R.keep(who('Ana'), 'v2'); const d = a.m.state.members.at(-1).id; a.m.change('Delete', (tx) => tx.removeMembers([d])); await settle();
  const all = R.edits(0); ok(all.edits.length === 4 && !all.more, 'the changes after a version go on to now, not to the next version', all.edits.length); const [del, ad, rot, prof] = all.edits, w = prof.did?.[0];
  ok(w?.what.type === 'beam' && w.what.mark && w.what.place && w.fields[0].field === 'profile' && w.fields[0].from === 'W16X31' && w.fields[0].to === 'W18X35', 'which piece, where, and from what to what', prof.did); ok(rot.did[0].fields.some((f) => f.field === 'rotation' && f.from === 0 && f.to === 90) && rot.did[0].what.mark === w.what.mark, 'the next one from there', rot.did); ok(ad.did[0].how === 'add' && del.did[0].how === 'del' && del.did[0].what.profile === 'W16X31' && del.did[0].what.place, 'what is gone by its profile and place', del.did);
  ok(R.edits(R.q).edits.length === 0 && R.edits(2).edits.length === 2, 'from where it is asked'); R.goBack(1, who('Ana')); ok(R.edits(0).edits[0].whole === true, 'and that it went back'); a.end(); b.end();
}
{ // a copy brought back: what goes in
  const R = newRoom(), a = await person(R, who('Ana')), pid = 'ab'.repeat(8), mine = new Model(); mine.load(R.takeCopy(who('Ana'), pid)); const [c1, b1, b2] = mine.state.members.map((m) => m.id);
  mine.change('1', (tx) => { tx.updateMember(b1, { profile: 'W18X35' }); }); mine.change('2', (tx) => { tx.updateMember(b2, { profile: 'W21X44' }); }); mine.change('3', (tx) => tx.removeMembers([c1])); a.m.change('x', (tx) => tx.removeMembers([b2])); a.m.change('y', (tx) => { tx.updateMember(c1, { rotation: 90 }); }); await settle();
  const p = R.plan(mine.toJSON(), undefined, who('Ana'), pid), i = p.into?.[0]; ok(p.into.length === 1 && i.what.mark && i.fields[0].from === 'W16X31' && i.fields[0].to === 'W18X35', 'each change that goes in is named', p.into); const gone = p.clashes.find((c) => c.why === 'gone'), ch = p.clashes.find((c) => c.why === 'changed');
  ok(gone.did[0].to === 'W21X44' && gone.what.place && ch.did.some((f) => f.field === 'rotation' && f.to === 90) && ch.what.mark, 'and what each side did to what they disagree on', p.clashes); a.end();
}
{ // who works in some phases gives rights only there
  const all = ['detail', 'issue', 'status', 'unlock', 'manage'], me = { rights: ['manage', 'detail'], phases: [2] }, R = (rights, phases = null) => ({ rights, phases });
  ok(!mayGive(me, null, R(['detail'])) && !mayGive(me, R(['detail'], [2]), R(['detail'])) && !mayGive(me, R(['detail'], [2]), R(['detail'], [2, 3])) && !mayGive(me, R(all), null) && !mayGive(me, R(['detail'], [3]), R([], [3])), 'not in others, and not in all'); ok(mayGive(me, null, R(['detail'], [2])) && mayGive(me, null, R([])) && mayGive(me, R(['detail'], [2, 3]), R(['detail'], [3])) && mayGive(me, R([]), null) && mayGive({ ...me, phases: null }, null, R(all)), 'in his own he does');
}
{ // a mark of the shop says its step and its piece, also of a piece that is gone; a load that is sent is one thing
  const { Names, describe } = await srv('naming.mjs'), st = base().state, N = new Names(st), w = describe([{ o: 'add', path: ['prodLog'], id: 'pe-1', v: { id: 'pe-1', k: 'on', st: ['cut'], ids: ['gone'], m: 'B9' } }], {}, N).list[0]; ok(w.what.mark === 'B9' && w.what.stages[0].id === 'cut', 'its own mark and the step', w);
  const l = describe([{ o: 'put', path: ['loads', '#ld-1', 'sent'], v: { d: '2026-05-01' } }, { o: 'put', path: ['loads', '#ld-1', 'snap'], v: { rows: [] } }], { loads: [{ id: 'ld-1', name: 'T-01', items: [] }] }, N).list[0]; ok(l.fields.length === 1 && l.fields[0].field === 'sent', 'sent, and not its list too', l);
}
console.log(`${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
