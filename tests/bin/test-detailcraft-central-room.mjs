#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/** The shop's server, one project (server/room.mjs, store.mjs, disk.mjs; app/central-rights.js, central-join.js), driven with the app's own session client and no network: who may do what, what
 *  happens to edits that cross, what a power cut leaves, versions, a copy brought back. Run: node bin/test-detailcraft-central-room.mjs */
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
const { rightsNeeded, cleanRights, cleanCopyOf } = await app('central-rights.js');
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

// ---- work together, and what is written
{
  const R = newRoom(), a = await person(R, who('Ana')), b = await person(R, who('Ben'));
  ok(a.c.status === 'live' && a.m.state.members.length === 3 && same(a, R) && same(b, R), 'two people get the model whole', a.c.status);
  ok(a.c.c !== b.c.c && a.m.state.seq > a.c.c * 1e6, 'each numbers from a range of his own');
  a.m.change('Add beam', (tx) => tx.addMember(M({ start: [0, 6000, 4000], end: [6000, 6000, 4000] })));
  b.m.change('Profile', (tx) => { tx.updateMember(b.m.state.members[1].id, { profile: 'W18X35' }); });
  await settle();
  ok(same(a, R) && same(b, R) && R.model.state.members.length === 4 && R.q === 2 && a.m.state.members[1].profile === 'W18X35', 'both edits are everywhere', [R.q, a.refused, b.refused]);
  const j = readJournal(logOf(R.dir, 0)).list;
  ok(j.length === 2 && j[0].by === 'Ana' && j[1].by === 'Ben' && j[1].label === 'Profile' && !Number.isNaN(Date.parse(j[0].at)), 'the journal has who, what and when', j.map((e) => [e.by, e.label]));
  a.m.undo(); await settle();
  ok(R.model.state.members.length === 3 && same(b, R), 'undo takes back his own edit only');
  // both delete, one edits what is gone
  const id = b.m.state.members[2].id;
  a.m.change('Delete', (tx) => tx.removeMembers([id])); b.m.change('Move', (tx) => tx.updateMember(id, { profile: 'W12X26' })); await settle();
  ok(same(a, R) && same(b, R) && !R.model.state.members.some((m) => m.id === id) && b.refused.length === 1 && why(b).code === 'deleted' && why(b).by === 'Ana', 'an edit of what another just deleted is put back, and he is told who', [b.refused, why(b)]);
  // a new version, and a return
  const v = R.keep(who('Ana'), 'As sent'); a.m.change('More', (tx) => tx.addMember(M({ end: [9000, 0, 4000] }))); await settle();
  ok(R.versions().find((x) => x.q === v)?.label === 'As sent' && R.versions().find((x) => x.q === v).kept, 'a version with a name');
  const before = R.model.state.members.length, was = JSON.parse(R.fileAt(v)).members.length;
  ok(was === before - 1 && R.goBack(v, who('Ana')), 'an earlier version can be opened and put back');
  await new Promise((r) => setTimeout(r, 700));
  ok(R.model.state.members.length === was && a.c.status === 'live' && same(a, R) && same(b, R), 'everybody has it', [a.c.status, b.c.status]);
  ok(R.versions().some((x) => x.kind === 'back') && R.fileAt(v + 1) !== null, 'and what there was before it is kept too');
  b.m.change('After', (tx) => tx.updateMember(b.m.state.members[0].id, { profile: 'W12X40' })); await settle(); ok(same(a, R) && a.m.state.members[0].profile === 'W12X40', 'work goes on after it');
  a.end(); b.end();
}

// ---- rights
{
  ok(cleanRights({ rights: ['detail', 'root', 'issue'], phases: [2, 1, 2, 'x', -1] }).rights.join() === 'detail,issue' && cleanRights({ phases: [2, 1, 2, 'x', -1] }).phases.join() === '1,2' && cleanRights(null).rights.length === 0, 'rights are read strictly');
  ok([...rightsNeeded([{ o: 'g' }, { o: 'put', path: ['name'], v: 'x' }, { o: 'add', path: ['issues'], id: 'i1' }])].sort().join() === 'detail,issue', 'what an edit needs');
  const R = newRoom(), a = await person(R, who('Ana')), look = await person(R, who('Lia', [])), det = await person(R, who('Dan', ['detail'])), one = await person(R, who('Eva', ['detail'], [1])), h = R.live.hash();
  // the page of who may only look undoes at once; here the message is sent past it
  R.message(look.line, { t: 'edit', n: 1, b: { label: 'x', ops: [{ o: 'put', path: ['name'], v: 'Mine' }], touched: [] } }); await settle();
  ok(R.live.hash() === h && why(look)?.code === 'right' && why(look).right === 'detail', 'who may only look changes nothing, whatever his page sends', why(look));
  R.message(det.line, { t: 'edit', n: 1, b: { label: 'x', ops: [{ o: 'put', path: ['issues'], v: [] }, { o: 'put', path: ['name'], v: 'Mine' }], touched: [] } }); await settle();
  ok(R.live.hash() === h && why(det)?.code === 'right' && why(det).right === 'issue', 'issuing needs its right, also when an edit has other things in it', why(det)); det.c.n = 1;
  det.m.change('Rename', (tx) => { const m = det.m.state.members[1]; tx.updateMember(m.id, { profile: 'W18X40' }); }); await settle();
  ok(R.model.state.members[1].profile === 'W18X40', 'who details, details', why(det));
  one.m.change('Phase 2', (tx) => tx.updateMember(one.m.state.members[2].id, { profile: 'W18X40' })); await settle();
  ok(why(one)?.code === 'phase' && why(one).phase === 2 && one.m.state.members[2].profile === 'W16X31' && same(one, R), 'another phase is put back', why(one));
  one.m.change('To 2', (tx) => tx.updateMember(one.m.state.members[1].id, { phase: 2 })); await settle(); ok(why(one)?.phase === 2 && one.m.state.members[1].phase === 1, 'nor may a piece be moved into it');
  one.m.change('Grid', (tx) => tx.setGrids ? tx.setGrids({ x: [], y: [] }) : (one.m.state.grids = { x: [], y: [] })); await settle(); ok(why(one)?.code === 'whole' && R.model.state.grids.x.length === 3, 'the grid is of the whole job', why(one));
  one.m.change('Mine', (tx) => tx.updateMember(one.m.state.members[1].id, { profile: 'W21X44' })); await settle(); ok(R.model.state.members[1].profile === 'W21X44' && same(one, R), 'his own phase he changes', why(one));
  // a member that joins two phases
  const [c1, , b2] = R.model.state.members.map((x) => x.id);
  one.m.change('Plate', (tx) => tx.addConnection({ type: 'endplate', beam: b2, end: 'start', column: c1 })); await settle(); ok(!R.model.state.connections.length && why(one)?.code === 'phase', 'a connection to a piece of another phase needs both', why(one));
  // locks
  a.m.change('Lock', (tx) => tx.updateMember(c1, { locked: true })); await settle(); ok(R.model.state.members[0].locked === true && same(det, R), 'a member locked');
  const n = det.says.length; det.m.state.members[0].locked = false; R.message(det.line, { t: 'edit', n: det.c.n + 1, b: { label: 'Unlock', ops: [{ o: 'put', path: ['members', '#' + c1, 'locked'], x: 1 }], touched: [] } }); det.c.n++; await settle();
  ok(R.model.state.members[0].locked === true && det.says.length > n && why(det).code === 'unlock', 'only who may, takes a lock off', why(det));
  R.message(a.line, { t: 'edit', n: a.c.n + 1, b: { label: 'x', ops: [{ o: 'put', path: ['members', '#' + c1, 'profile'], v: 'W12X40' }], touched: [] } }); a.c.n++; await settle();
  ok(R.model.state.members[0].profile === 'W10X49' && why(a).code === 'locked', 'a locked member stays as it is, whoever sends it', why(a));
  // rights that change while he is in
  const w = who('Dan', []); det.who = w; R.setWho(det.line, w); await settle(); ok(det.c.role === 'viewer' && det.says.some((x) => x.dc === 'rights' && !x.rights.length), 'rights taken away count at once', det.c.role);
  for (const p of [a, look, det, one]) p.end();
}

// ---- messages nobody's page would send
{
  const R = newRoom(), a = await person(R, who('Ana')), h = R.live.hash(), id = R.model.state.members[1].id; let n = 0;
  const bad = (name, ops, code = 'invalid') => { a.says.length = 0; let threw = null; try { R.message(a.line, { t: 'edit', n: ++n, b: { label: name, ops, touched: [] } }); } catch (e) { threw = e.message; } const w = a.f && R.conns.get(a.line).refused.get(n); ok(R.live.hash() === h && (threw || w?.code === code), 'refused: ' + name, [threw, w]); };
  bad('no list', null); bad('empty', []); bad('only a mark', [{ o: 'g', g: 's1' }]);
  bad('an unknown step', [{ o: 'eval', path: ['name'], v: 'x' }]);
  bad('prototype', [{ o: 'put', path: ['__proto__', 'x'], v: 1 }]); bad('constructor', [{ o: 'put', path: ['sheetSetup', 'constructor'], v: 1 }]);
  bad('a value with prototype keys', [{ o: 'put', path: ['sheetSetup'], v: JSON.parse('{"__proto__":{"a":1}}') }]);
  bad('the file version', [{ o: 'put', path: ['version'], v: 99 }]); bad('the counter', [{ o: 'put', path: ['seq'], v: 1 }]); bad('where a copy is from', [{ o: 'put', path: ['copyOf'], v: { project: 'a'.repeat(16), q: 1 } }]);
  bad('an id changed', [{ o: 'put', path: ['members', '#' + id, 'id'], v: 'm9' }]); bad('an id that is not the item\'s', [{ o: 'add', path: ['members'], id: 'm77', v: M({ id: 'm78' }) }]);
  bad('a length that is no number', [{ o: 'put', path: ['members', '#' + id, 'start'], v: ['a', 0, 0] }]); bad('not finite', [{ o: 'put', path: ['members', '#' + id, 'rotation'], v: Infinity }]);
  bad('a list the reader does not know', [{ o: 'put', path: ['evil'], v: { a: 1 } }]); bad('members gone in one go for a text', [{ o: 'put', path: ['members'], v: 'x' }]);
  let deep = 1; for (let i = 0; i < 200; i++) deep = [deep]; bad('too deep', [{ o: 'put', path: ['clashRules'], v: deep }]);
  bad('a member with an unknown profile', [{ o: 'put', path: ['members', '#' + id, 'profile'], v: '<img src=x onerror=alert(1)>' }]);
  bad('a member that is there', [{ o: 'add', path: ['members'], id, v: M({ id }) }], 'exists');
  bad('inside a member that is not', [{ o: 'put', path: ['members', '#m999', 'profile'], v: 'W10X49' }], 'deleted');
  bad('the member of a connection that stays', [{ o: 'add', path: ['connections'], id: 'j9', v: { id: 'j9', type: 'endplate', beam: 'm404', end: 'start', column: id } }]);
  const q = R.q; R.message(a.line, { t: 'edit', n: 1.5, b: { ops: [] } }); R.message(a.line, { t: 'nothing' }); R.message(a.line, null); R.presence(a.line, R.conns.get(a.line), { big: 'x'.repeat(99999) });
  ok(R.q === q && !R.conns.get(a.line).presence, 'nonsense is passed over');
  a.end();
}

// ---- a disk that takes no more
{
  const R = newRoom(), a = await person(R, who('Ana')), h = R.live.hash(), add = R.store.log.add; R.store.log.add = () => { throw new Error('ENOSPC'); };
  a.m.change('x', (tx) => tx.addMember(M({ end: [9000, 0, 4000] }))); await settle(); ok(R.live.hash() === h && same(a, R) && why(a)?.code === 'disk', 'what cannot be written is not in the model, and he is told', why(a));
  R.store.log.add = add; a.m.change('x', (tx) => tx.addMember(M({ end: [9000, 0, 4000] }))); await settle(); ok(R.model.state.members.length === 4, 'and it goes on when there is room'); a.end();
}

// ---- power cuts and damaged files
{
  const R = newRoom(undefined, { rollEdits: 5 }), a = await person(R, who('Ana'));
  for (let i = 0; i < 13; i++) { a.m.change('n' + i, (tx) => tx.addMember(M({ end: [6000 + 100 * i, 0, 4000] }))); await later(); }
  await settle(); const h = R.live.hash(), q = R.q, n = R.model.state.members.length;
  ok(q === 13 && fs.existsSync(path.join(R.dir, stemOf(10) + '.detailcraft')) && fs.existsSync(path.join(R.dir, stemOf(5) + '.detailcraft.gz')), 'a model file now and then; the earlier ones are packed', fs.readdirSync(R.dir));
  const copy = (name) => { const d = path.join(TMP, name); fs.cpSync(R.dir, d, { recursive: true }); return d; };   // as the disk is, without a clean stop
  ok(newRoom(null, {}, copy('cut0')).live.hash() === h, 'nothing is lost when it is cut off');
  let d = copy('cut1'), log = logOf(d, 10); fs.appendFileSync(log, '0123456789abcdef {"q":14,"ops":[{"o":"pu');
  let X = newRoom(null, {}, d); ok(X.live.hash() === h && X.opened.notes[0]?.code === 'tail' && fs.readdirSync(d).some((f) => f.startsWith('damaged-')), 'half a line at the end is put aside', X.opened);
  d = copy('cut2'); log = logOf(d, 10); fs.truncateSync(log, fs.statSync(log).size - 7); X = newRoom(null, {}, d); ok(X.q === 12 && X.model.state.members.length === n - 1, 'a line cut short is left out, those before it stay', X.q);
  d = copy('cut3'); fs.writeFileSync(path.join(d, stemOf(10) + '.detailcraft'), '{"half":'); X = newRoom(null, {}, d); ok(X.live.hash() === h && X.opened.notes.some((o) => o.code === 'file'), 'a damaged model file: the one before and its journals give the same model', X.opened);
  d = copy('cut4'); fs.writeFileSync(path.join(d, stemOf(15) + '.detailcraft.new'), 'half'); X = newRoom(null, {}, d); ok(X.live.hash() === h && !fs.existsSync(path.join(d, stemOf(15) + '.detailcraft.new')), 'a file that was being written');
  d = copy('cut5'); for (const f of fs.readdirSync(d)) if (/^m-.*(craft|gz)$/.test(f)) fs.writeFileSync(path.join(d, f), 'x'); let e = null; try { newRoom(null, {}, d); } catch (x) { e = x.code; } ok(e === 'damaged', 'when nothing is sound it says so and touches nothing', e);
  // a flipped byte in the middle of an older journal
  d = copy('cut6'); fs.writeFileSync(path.join(d, stemOf(10) + '.detailcraft'), 'x'); log = logOf(d, 5); const b = fs.readFileSync(log); b[b.length >> 1] ^= 1; fs.writeFileSync(log, b); X = newRoom(null, {}, d); ok(X.q >= 5 && X.q < 10 && X.opened.notes.length === 2, 'edits after a hole are not guessed', [X.q, X.opened.notes]);
  // a copy of the folder
  const to = path.join(TMP, 'copy'); await copyProject(R.dir, to); ok(newRoom(null, {}, to).live.hash() === h, 'a copy of the project opens the same');
  a.end();
}

// ---- away and back
{
  const R = newRoom(), a = await person(R, who('Ana')), b = await person(R, who('Ben')), [c1, b1] = R.model.state.members.map((m) => m.id);
  b.cut = true; b.drop(); const t0 = b.c.q;
  a.m.change('A', (tx) => tx.updateMember(b1, { profile: 'W18X35' })); await settle();
  b.m.change('B1', (tx) => tx.updateMember(b1, { profile: 'W21X44' })); b.m.change('B2', (tx) => tx.updateMember(c1, { profile: 'W12X40' })); b.m.change('B3', (tx) => tx.addMember(M({ end: [8000, 0, 4000] })));
  b.away = { q: t0, n: b.c.n }; clock += 3600e3; b.cut = false; await new Promise((r) => setTimeout(r, 2300)); await settle();
  ok(b.c.status === 'live' && same(a, R) && same(b, R), 'he is back and all have the same', [b.c.status, b.c.pending.length]);
  ok(R.model.state.members[1].profile === 'W18X35' && R.model.state.members[0].profile === 'W12X40' && R.model.state.members.length === 4, 'what only he changed goes in; what another changed meanwhile is not written over', R.model.state.members.map((m) => m.profile));
  ok(b.refused.length === 1 && b.refused[0].label === 'B1' && why(b).code === 'changed' && why(b).by === 'Ana', 'and he is told which and who', [b.refused, why(b)]);
  // his page was closed with edits not sent: another window of his takes them up
  b.cut = true; b.drop(); b.m.change('Late', (tx) => tx.addMember(M({ end: [8500, 0, 4000] })));
  const res = { c: b.c.c, token: b.c.token, n: b.c.n, pending: b.c.pending.map((p) => ({ n: p.n, label: p.label, ops: p.ops, inverse: p.inverse, touched: p.touched, kind: 'do', applied: false })) }; b.c.stop();
  const b2 = await person(R, who('Ben'), { resume: res, away: { q: b.c.q, n: b.c.n, closed: true } }); ok(b2.c.status === 'live' && b2.c.c === res.c && R.model.state.members.length === 5 && !b2.c.pending.length && same(b2, R), 'edits of a page that was closed go in from the next one', [b2.c.status, R.model.state.members.length]);
  const thief = await person(R, who('Eva'), { resume: res, away: { q: 0, n: 99, closed: true } }); ok(thief.c.status === 'lost', 'nobody else takes up his place', thief.c.status);
  // sent, in, and the answer lost
  const sent = R._commit; let cutNow = true; const old = b2.f; a.m.change('Z', (tx) => tx.addMember(M({ end: [8700, 0, 4000] }))); await settle(); void sent; void cutNow; void old;
  b2.cut = true; const n0 = R.model.state.members.length, p = { n: b2.c.n + 1 }; R.message(b2.line, { t: 'edit', n: p.n, b: { label: 'Once', ops: [{ o: 'add', path: ['members'], id: 'm' + (b2.c.c * 1e6 + 900), v: M({ id: 'm' + (b2.c.c * 1e6 + 900) }) }], touched: [] } });
  b2.m.change('Once', (tx) => { tx.addMember(M()); }); b2.drop(); R.L.log = 0; R.log.length = 0; b2.cut = false; await new Promise((r) => setTimeout(r, 1200)); await settle();
  ok(R.model.state.members.length === n0 + 1 && !b2.c.pending.length && same(b2, R), 'an edit whose answer was lost is in once', [n0, R.model.state.members.length, b2.c.pending.length, b2.refused]);
  a.end(); b2.end(); thief.end();
}

// ---- a copy taken away and brought back
{
  const R = newRoom(), a = await person(R, who('Ana')), pid = 'ab'.repeat(8), text = R.takeCopy(who('Ana'), pid), [c1, b1, b2] = R.model.state.members.map((m) => m.id);
  ok(JSON.parse(text).copyOf.project === pid && cleanCopyOf(JSON.parse(text).copyOf).q === 0 && !R.model.toJSON().includes('copyOf'), 'a copy says where it is from; the project does not');
  const mine = new Model(); mine.load(text); ok(mine.state.copyOf?.q === 0 && JSON.parse(mine.toJSON()).copyOf.project === pid, 'and keeps it when it is saved again');
  mine.change('1', (tx) => tx.updateMember(b1, { profile: 'W21X44' })); mine.change('2', (tx) => tx.updateMember(c1, { profile: 'W12X40' })); mine.change('3', (tx) => tx.addMember(M({ end: [7000, 0, 4000] }))); mine.change('4', (tx) => tx.removeMembers([b2]));
  a.m.change('x', (tx) => tx.updateMember(b1, { profile: 'W18X35' })); a.m.change('y', (tx) => tx.updateMember(b2, { profile: 'W18X40' })); a.m.change('z', (tx) => tx.addMember(M({ end: [7500, 0, 4000] }))); await settle();
  const before = R.live.hash(), p = R.plan(mine.toJSON(), undefined, who('Ana'), pid);
  ok(R.live.hash() === before && p.things === 2 && p.clashes.length === 2 && !p.refused.length, 'the plan changes nothing: two things go in, two clash', p);
  const both = p.clashes.find((c) => c.why === 'both'), del = p.clashes.find((c) => c.why === 'changed'); ok(both?.field === 'profile' && both.mine === '"W21X44"' && both.theirs === '"W18X35"' && del?.what.id === b2, 'each clash with both values', p.clashes);
  a.m.change('w', (tx) => tx.updateMember(b2, { profile: 'W18X50' })); await settle(); ok(R.join3(p.id, {}, p.q, who('Ana'))?.again === true, 'somebody changed something meanwhile: he looks again');
  const r = R.join3(p.id, { [both.id]: 'mine' }, R.q, who('Ana'), 'Copy joined'); await settle();
  ok(r.done && R.model.state.members.find((m) => m.id === b1).profile === 'W21X44' && R.model.state.members.find((m) => m.id === c1).profile === 'W12X40' && R.model.state.members.find((m) => m.id === b2)?.profile === 'W18X50' && R.model.state.members.length === 5 && same(a, R), 'joined as he chose', [r, R.model.state.members.map((m) => [m.id, m.profile])]);
  ok(R.join3(p.id, {}, R.q, who('Ana')) === null, 'a plan is used once');
  const q = R.plan(mine.toJSON().replace(pid, 'cd'.repeat(8)), undefined, who('Ana'), pid); ok(q.need === 'version' && q.other === true, 'a file of another project: which version it was made from is asked, not guessed', q);
  mine.change('5', (tx) => tx.addMember(M({ end: [7100, 0, 4000] }))); const e = R.plan(mine.toJSON(), 0, who('Eva', ['detail'], [2]), pid); ok(e.refused.length && e.refused.every((x) => x.code === 'phase' || x.code === 'whole'), 'the join is held to his phases', e.refused);
  ok(R.look(e.id, {}, who('Ana')) === null, 'a plan is of who asked for it');
  a.end();
}
fs.rmSync(TMP, { recursive: true, force: true });
// the production: what each may, by right and by phase (its lists, prod-rec.js, are cleaned by the model)
{
  const { rightsNeeded, phaseWhy } = await import(pathToFileURL(path.join(HERE, 'app/central-rights.js')).href);
  const S = { members: [{ id: 'm1', phase: 1 }, { id: 'm2', phase: 2 }], bundles: [{ id: 'bn-1', ids: ['m1'] }] }, put = (k, x) => [[{ o: 'add', path: [k], id: x.id, v: x }], S, { ...S, [k]: [...(S[k] || []), x] }], why = (k, x) => phaseWhy([2], ...put(k, x))?.code || null;
  ok(['prodStages', 'prodLog', 'lots', 'bundles', 'loads'].every((k) => [...rightsNeeded([{ o: 'put', path: [k], v: [] }])].join() === 'status'), 'the production needs its own right');
  ok(why('prodLog', { id: 'pe-1', ids: ['m2'] }) === null && why('prodLog', { id: 'pe-1', ids: ['m2', 'm1'] }) === 'phase' && why('prodLog', { id: 'pe-1', ids: ['m2'], to: ['m1'] }) === 'phase', 'a piece marked, by its phase');
  ok(why('loads', { id: 'ld-1', items: [] }) === null && why('loads', { id: 'ld-1', items: [{ id: 'm2' }] }) === null && why('loads', { id: 'ld-1', items: [{ id: 'bn-1' }] }) === 'phase', 'a truck: empty, with a piece, with a bundle of another phase');
  ok(why('lots', { id: 'lot-1', ids: ['m2'] }) === null && why('lots', { id: 'lot-1', ids: [], rule: { phases: [2] } }) === 'whole' && phaseWhy([2], [{ o: 'put', path: ['prodStages'], v: [] }], S, S).code === 'whole', 'a lot by a rule and the stages are of the whole job');
  const big = { members: Array.from({ length: 20000 }, (_, i) => ({ id: 'm' + i, phase: 2 })) }, x = { id: 'pe-1', ids: big.members.map((m) => m.id) }, t0 = Date.now(); ok(phaseWhy([2], [{ o: 'add', path: ['prodLog'], id: 'pe-1', v: x }], big, { ...big, prodLog: [x] }) === null && Date.now() - t0 < 1500, 'many pieces at once', Date.now() - t0);
}
{ const { modelRef } = await app('drawings.js'), m = new Model(starterState('x')), a = modelRef(m.state), text = m.toJSON(); m.state.copyOf = { project: 'a'.repeat(16), q: 5 }; ok(modelRef(m.state) === a && JSON.parse(m.toJSON()).copyOf.q === 5 && !text.includes('copyOf') && readModel(JSON.stringify({ ...JSON.parse(text), copyOf: { project: '../x', q: 1 } })).state?.copyOf === undefined && JSON.stringify(readModel(m.toJSON())).includes('copyOf'), 'a copy knows its project, its sheets say the same model, and a model that is none saves what it did'); }
// ---- a footing's yield stress and its parts, turned on and off by two people at the same time
{
  const { PED_DEFAULTS } = await app('foot-rec.js'), { stepsBetween, putSteps } = await app('live.js'), { joinPlan } = await app('central-join.js');
  const PED = (o = {}) => ({ ...structuredClone(PED_DEFAULTS), ...o }), shed = (o) => { const m = base(); m.change('f', (tx) => tx.addFooting({ x: 0, y: 0, top: 0, L: 14000, B: 2000, H: 700, concrete: '28 MPa', starters: { on: false }, ...o })); return m.toJSON(); }, F = (p) => p.m.state.footings[0], id = (p) => F(p).id;
  const cross = async (text, one, two) => { const R = newRoom(text), a = await person(R, who('Ana')), b = await person(R, who('Ben')); a.m.change('one', (tx) => tx.updateFooting(id(a), one)); b.m.change('two', (tx) => tx.updateFooting(id(b), two)); await settle(); const back = readModel(JSON.parse(R.model.toJSON())); return { R, a, b, f: R.model.state.footings[0], back: back.state.footings[0], n: back.state.footings.length }; };
  const sorted = (f) => JSON.stringify(Object.entries(f).sort(([x], [y]) => (x < y ? -1 : 1))), lap = { lap: { stock: 6000, len: 0 } }, off = { peds: null }, ped = shed({ peds: [PED()], fy: 500 });
  for (const [what, one, two] of [['laps on, then the pedestal away', lap, off], ['the pedestal away, then laps on', off, lap]]) {
    const q = await cross(ped, one, two); ok(!q.a.refused.length && !q.b.refused.length && same(q.a, q.R) && same(q.b, q.R), what + ': both edits, the same for all', [q.a.refused, q.b.refused]);
    ok(q.f.fy === 500 && q.f.lap && !q.f.peds && sorted(q.f) === sorted(q.back), what + ': its 500 MPa stay, and the file says the same', [q.f, q.back]);
  }
  { const q = await cross(shed({}), lap, { band: true }); ok(!q.a.refused.length && !q.b.refused.length && q.f.fy === 420 && q.f.lap && q.f.band && same(q.a, q.R) && same(q.b, q.R), 'the first of two kinds, put by two people', [q.f, q.b.refused]);
    q.a.m.undo(); await settle(); ok(q.R.model.state.footings[0].fy === 420 && !q.R.model.state.footings[0].lap, 'one takes his back: the other\'s stays whole'); q.b.m.undo(); await settle(); ok(!('fy' in q.R.model.state.footings[0]) && same(q.a, q.R) && same(q.b, q.R), 'both back: nothing is left of it', q.R.model.state.footings[0]); }
  { const q = await cross(ped, off, { fy: 550 }); ok(!('fy' in q.f) && same(q.a, q.R) && same(q.b, q.R), 'nothing needs it any more: gone everywhere', q.f); q.a.m.undo(); await settle(); ok(q.R.model.state.footings[0].fy === 500 && q.R.model.state.footings[0].peds && same(q.a, q.R) && same(q.b, q.R), 'undo brings the pedestal with its steel', q.R.model.state.footings[0]); }
  { const q = await cross(ped, { lap: { stock: 6000, len: 0 } }, { fy: 550 }); ok(!q.a.refused.length && !q.b.refused.length && q.f.fy === 550, 'laps on do not undo another\'s 550 MPa', [q.f.fy, q.b.refused]); }
  // two edits that are right each by itself and together leave a footing nothing can build: the second is refused, so no footing is lost
  { const q = await cross(ped, { peds: [PED(), PED({ x: 6000 })] }, { L: 6000 }); ok(q.b.refused.length === 1 && q.f.L === 14000 && q.f.peds.length === 2 && q.n === 1 && same(q.a, q.R) && same(q.b, q.R), 'a pedestal far out while another makes the footing shorter', [q.b.refused, q.f.L, q.n]); }
  { const q = await cross(ped, { L: 6000 }, { peds: [PED(), PED({ x: 6000 })] }); ok(q.b.refused.length === 1 && q.f.L === 6000 && q.f.peds.length === 1 && q.n === 1 && same(q.a, q.R) && same(q.b, q.R), 'the other way round', [q.b.refused, q.f.L, q.n]); }
  // a copy brought back to the project
  { const b0 = JSON.parse(ped), mine = readModel(structuredClone(b0)).state, theirs = structuredClone(mine), start = structuredClone(mine); mine.footings[0].lap = { stock: 6000, len: 0 }; delete theirs.footings[0].peds; delete theirs.footings[0].fy; const plan = joinPlan(start, mine, theirs), out = putSteps(structuredClone(theirs), plan.groups.flatMap((g) => g.ops)).footings[0]; ok(!plan.clashes.length && out.fy === 500 && out.lap && !out.peds, 'a copy with laps, brought back', [plan, out]); const away = putSteps(structuredClone(mine), stepsBetween(start, theirs)).footings[0]; ok(away.fy === 500 && !away.peds, 'and the other way', away); }
}
console.log(`${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
