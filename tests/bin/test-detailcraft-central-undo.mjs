#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/** Undo when several work at once, what who may only look is told, and a line that was away for a moment. Run: node bin/test-detailcraft-central-undo.mjs */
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


const prof = (R) => R.model.state.members[1].profile, set = (p, v) => p.m.change('to ' + v, (tx) => { tx.updateMember(p.m.state.members[1].id, { profile: v }); });
{ // the same setting twice, then back twice
  const R = newRoom(), a = await person(R, who('Ana')), b = await person(R, who('Ben')), skipped = []; a.c.on('undo-skipped', (r) => skipped.push(r)); const first = prof(R);
  set(a, 'W18X35'); await settle(); set(a, 'W21X44'); await settle(); set(a, 'W16X40'); await settle();
  a.m.undo(); await settle(); ok(prof(R) === 'W21X44', 'one step back'); a.m.undo(); await settle(); ok(prof(R) === 'W18X35' && !skipped.length, 'a second one of the same setting', [prof(R), skipped]); a.m.undo(); await settle(); ok(prof(R) === first && !a.refused.length, 'and a third', [prof(R), a.refused]);
  a.m.redo(); await settle(); a.m.redo(); await settle(); a.m.redo(); await settle(); ok(prof(R) === 'W16X40' && !skipped.length, 'and all again', [prof(R), skipped]);
  a.m.undo(); a.m.undo(); a.m.undo(); await settle(); ok(prof(R) === first && !a.refused.length && !skipped.length && same(a, R) && same(b, R), 'three at once, before the server has answered', [prof(R), a.refused, skipped]); a.m.redo(); a.m.redo(); await settle(); ok(prof(R) === 'W21X44' && same(b, R), 'and two again at once', prof(R));
  // somebody else in between
  set(b, 'W14X90'); await settle(); const n = a.c.undoStack.length; a.m.undo(); await settle(); ok(prof(R) === 'W14X90' && skipped.length === 1 && skipped[0].byName === 'Ben' && a.m.stepSaid === true && n > 0, 'what another wrote over is still not undone, and who did it is said', [prof(R), skipped]);
  set(a, 'W18X35'); await settle(); set(b, 'W21X44'); await settle(); set(a, 'W16X40'); await settle(); a.m.undo(); await settle(); ok(prof(R) === 'W21X44', 'back to what the other had'); a.m.undo(); await settle(); ok(prof(R) === 'W21X44', 'and not under it', prof(R));
  // at the same moment
  set(a, 'W18X35'); await settle(); set(a, 'W16X40'); await settle(); set(b, 'W12X40'); a.m.undo(); a.m.undo(); await settle(); ok(prof(R) === 'W12X40' && same(a, R) && same(b, R), 'another\'s change that gets there first stays', [prof(R), a.refused]);
  // a piece added, changed and both undone
  a.m.change('Add', (tx) => tx.addMember(M({ end: [9000, 0, 4000] }))); await settle(); const id = a.m.state.members.at(-1).id, k = a.m.state.members.length; a.m.change('P', (tx) => { tx.updateMember(id, { profile: 'W16X40' }); }); await settle(); a.m.undo(); await settle(); a.m.undo(); await settle(); ok(R.model.state.members.length === k - 1 && same(b, R), 'added, changed, and both back'); a.m.redo(); await settle(); a.m.redo(); await settle(); ok(R.model.state.members.at(-1).profile === 'W16X40', 'and again'); a.end(); b.end();
}
{ // who may only look
  const R = newRoom(), a = await person(R, who('Vic', [])), n = R.q; let went = false, said = ''; try { a.m.change('Mark', (tx) => { went = true; tx.addMember(M()); }); } catch (e) { said = e.message; }
  await settle(); ok(!went && said && a.m.state.members.length === 3 && R.q === n && !a.refused.length, 'nothing is made, and who asked for it is told so before it goes on', [went, said]); R.setWho(a.line, who('Vic')); await settle(); a.m.change('Mark', (tx) => { tx.addMember(M()); }); await settle(); ok(R.model.state.members.length === 4, 'with the right it goes'); a.end();
}
{ // a line that was away for two seconds
  const R = newRoom(), a = await person(R, who('Ana')), b = await person(R, who('Ben')); const t0 = b.c.q; b.cut = true; b.drop(); set(a, 'W18X35'); await settle(); set(b, 'W21X44'); b.away = { q: t0, n: b.c.n }; clock += 2000; b.cut = false; await new Promise((r) => setTimeout(r, 2300)); await settle();
  ok(prof(R) === 'W18X35' && b.refused.length === 1 && why(b).code === 'changed' && why(b).by === 'Ana' && same(b, R), 'what another changed meanwhile is not written over, however short it was', [prof(R), b.refused]); a.end(); b.end();
}
{ // a member rolled to several runs and one to a helix: curved, curved again, undone, two at the same moment, and what the server wrote down read again
  const { placeAt, lineOfMember } = await app('curve-shape.js'), { helixAt } = await app('curve-form.js'), Tr = await app('transform.js'), S1 = { kind: 'runs', runs: [{ L: 1000 }, { R: 3000, a: 60, axis: 'weak', side: 1 }, { R: 2000, a: 80, axis: 'weak', side: -1 }] }, S2 = { kind: 'runs', runs: [{ R: 5000, a: 40, axis: 'strong', side: 1 }, { L: 700 }] }, H1 = { kind: 'helix', R: 1500, turn: 200, H: 2400, axis: 'weak', side: 1 }, at = [0, 9000, 3000], X = [1, 0, 0];
  const R = newRoom(), a = await person(R, who('Ana')), b = await person(R, who('Ben')); let id, h; a.m.change('Add', (tx) => { id = tx.addMember(M({ ...placeAt(S1, at, X, [0, 0, 1]), curve: S1 })); h = tx.addMember(M({ profile: 'HSS6x6x3/8', ...helixAt(H1, [9000, 9000, 0], X), curve: H1 })); }); await settle();
  const on = (m, i = id) => JSON.stringify(m.member(i)?.curve), now = () => [on(R.model), on(b.m), a.refused.length + b.refused.length, same(a, R) && same(b, R)], roll = (p, c) => p.m.change('Roll', (tx) => tx.updateMember(id, { curve: c, ...placeAt(c, at, X, [0, 0, 1]) }));
  ok(JSON.stringify(now()) === JSON.stringify([JSON.stringify(S1), JSON.stringify(S1), 0, true]) && on(b.m, h) === JSON.stringify(H1), 'the server and the other have it', now()); roll(b, S2); await settle(); ok(on(a.m) === JSON.stringify(S2) && same(a, R), 'rolled another way', now()); b.m.undo(); await settle(); ok(on(a.m) === JSON.stringify(S1) && same(a, R) && same(b, R), 'and back', now());
  roll(a, S2); b.m.change('Move', (tx) => Tr.transformRefs(tx, tx.s, [{ kind: 'member', id }], Tr.moveXf(500, 0, 0))); await settle(); const w = lineOfMember(R.model.member(id)); ok(w && on(a.m) === on(R.model) && on(b.m) === on(R.model) && same(a, R) && same(b, R), 'curved by one while the other moves it: all have the same, and it is a piece that can be', [now(), a.refused, b.refused]);
  const last = R.live.hash(), text = R.model.toJSON(); a.end(); b.end(); await settle(); const r = readModel(text); ok(!r.warnings.length && JSON.parse(text).version === 14, 'the file the server writes opens without a word', r.warnings); const R2 = newRoom(null, {}, R.dir); await settle(); ok(R2.live.hash() === last, 'and opened again from its journal it is the same');
}
console.log(`${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
