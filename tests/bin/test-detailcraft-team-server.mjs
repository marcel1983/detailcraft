#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/** Passwords, the daily copy, and a shop of twenty people on the server (server/users.mjs, disk.mjs, copies.mjs, room.mjs): made-up people and models only.
 *  Run: node bin/test-detailcraft-team-server.mjs */
import path from 'node:path';
import fs from 'node:fs';
import { Md, Live, srv, ok, done, settle, who, beam, column, cast, newRoom, person, same, go, openAt, bring, PID, TMP, K, words } from '../lib/room-kit.mjs';
const { Users } = await srv('users.mjs'), D = await srv('disk.mjs'), { Copies } = await srv('copies.mjs'), { Projects } = await srv('projects.mjs');
const code = async (f) => { try { await f(); return 'fine'; } catch (e) { return e.code || String(e); } };
{ // passwords
  const dir = path.join(TMP, 'users'); fs.mkdirSync(dir); let now = Date.now(); const U = new Users(dir, { now: () => now }), pw = (i) => 'made up word ' + i, N = 34; for (let i = 0; i < N; i++) await U.add({ name: 'P' + i + 'x', password: pw(i) });
  const all = await Promise.all(Array.from({ length: N }, (_, i) => code(() => U.check('P' + i + 'x', pw(i), 'office')))); ok(all.every((c) => c === 'fine'), 'the whole shop signs in at once from one address', all.filter((c) => c !== 'fine'));
  for (let i = 0; i < 40; i++) if (await code(() => U.check('P1x', pw(1), 'office')) !== 'fine') { ok(false, 'forty right ones after each other', i); break; }
  ok(await code(() => U.check('P2x', pw(2), 'office')) === 'fine', 'nobody waits for right ones');
  const guess = async (from, n, name = 'P3x') => (await Promise.all(Array.from({ length: n }, (_, i) => code(() => U.check(name, 'guess ' + i, from))))).filter((c) => c === 'wrong').length;
  ok(await guess('w', 20) === 4 && await code(() => U.check('P3x', pw(3), 'w')) === 'wait', 'twenty guesses at once: five are looked at, then it waits'); now += 31e3; ok(await guess('w', 20) === 0, 'after the wait one try, and a longer wait'); now += 31e3; ok(await code(() => U.check('P3x', pw(3), 'w')) === 'wait', 'longer than the first'); now += 31e3; ok(await code(() => U.check('P3x', pw(3), 'w')) === 'fine', 'and then the right one goes in');
  let seen = 0; for (let i = 0; i < 60; i++) { const c = await code(() => U.check('Q' + i, 'guess', 'far')); if (c === 'wrong') seen++; if (i % 3 === 0) await code(() => U.check('P5x', pw(5), 'far')); } ok(seen === 29, 'thirty wrong ones from one address, also with right ones in between', seen);
  ok(await code(() => U.check('P5x', pw(5), 'far')) === 'wait' && await code(() => U.check('P5x', pw(5), 'office')) === 'fine', 'that address waits, the others do not'); ok(await code(() => U.check('P6x', 'x'.repeat(500), 'o2')) === 'wrong' && await code(() => U.check('P6x', null, 'o2')) === 'wrong', 'what is no password is a wrong one');
}
const proj = (dir) => new Projects(dir, { strings: () => words(), say: () => {} }), NAMES = (R) => R.versions().map((v) => [v.q, v.kind, v.label, v.kept, (v.also || []).map((a) => a.label)]);
{ // the daily copy: everything, checked, and a server can be started on it
  const dir = path.join(TMP, 'srv'), P = proj(dir), m = new Md.Model(Md.starterState('Shed')); go(m, (tx) => { for (let i = 0; i < 5; i++) tx.addMember(beam({ start: [0, i * 2000, 4000], end: [6000, i * 2000, 4000] })); });
  const { project: id } = await (async () => { const r = await P.make({ name: 'Shed', text: m.toJSON(), user: who('Ana'), lang: 'en' }); return { ...r, project: r.project.id || r.project }; })(); await P.stop();
  const folder = path.join(dir, 'projects', id), R = newRoom(null, {}, folder), A = who('Ana'), move = (i, x) => R.commit({ c: 1, n: ++K.n, u: A.id, by: A.name, label: 'move', ops: [{ o: 'put', path: ['members', '#' + R.model.state.members[i].id, 'end'], v: [x, i * 2000, 4000] }] });
  ok(!move(0, 6100) && !move(1, 6200), 'the kit moves a beam'); R.keep(A, 'Sent for approval'); move(2, 6300); const away = openAt(R.takeCopy(A, PID)); move(3, 6400); R.keep(A, 'Second issue'); move(4, 6500); go(away, (tx) => tx.addMember(column(9000, 0)));
  const j = bring(R, away.toJSON()); ok(j.r.done, 'a copy is joined before'); move(0, 6600); const was = { hash: R.live.hash(), q: R.q, names: NAMES(R), edits: R.edits(0).edits.map((e) => [e.q, e.by, e.label]) }; R.store.close();
  const P2 = proj(dir), to = path.join(TMP, 'copies'), C = new Copies(dir, P2, { dir: to, keep: 3, hours: 24 }), c1 = await C.make('test'), k1 = path.join(to, c1.name); ok(!c1.missing.length && !c1.lost.length && fs.existsSync(path.join(k1, 'copy.json')), 'the copy is made', c1);
  const again = (d) => newRoom(null, {}, d), dup = (from) => { const d = path.join(TMP, 'dup' + ++K.n); fs.cpSync(from, d, { recursive: true }); return d; }, inC = (k) => path.join(k, 'projects', id);
  const X = again(dup(inC(k1))); ok(X.live.hash() === was.hash && X.q === was.q && !X.opened.notes.length, 'a project started on it is the same'); ok(JSON.stringify(NAMES(X)) === JSON.stringify(was.names) && was.names.filter((v) => v[2]).length === 2, 'with its versions and their names', [NAMES(X), was.names]);
  ok(JSON.stringify(X.edits(0).edits.map((e) => [e.q, e.by, e.label])) === JSON.stringify(was.edits), 'and its history'); ok(was.names.every((v) => !!X.fileAt(v[0])), 'each version can be opened'); { const l = X.plan(away.toJSON(), null, A, PID); ok(!l.need && l.things === 0 && !l.clashes.length, 'a copy somebody took away before is known there', [l.need, l.things, l.clashes?.length]); }
  // the next one shares what did not change
  await new Promise((r) => setTimeout(r, 1100)); await P2.ask(id, 'keep', { who: A, label: 'Third' }).catch((e) => ok(false, 'kept', String(e))); const c2 = await C.make('test'), k2 = path.join(to, c2.name), ino = (k, n) => { try { return fs.statSync(path.join(inC(k), n)).ino; } catch { return 0; } }, meta = JSON.parse(fs.readFileSync(path.join(k2, 'copy.json')));
  const l1 = fs.readdirSync(inC(k1)), shared = l1.filter((n) => ino(k1, n) && ino(k1, n) === ino(k2, n)); ok(shared.some((n) => /detailcraft/.test(n)) && meta.written < meta.bytes, 'the next copy shares what is the same', [shared, meta]);
  const src = fs.readdirSync(folder).filter((n) => ino(k2, n) && fs.statSync(path.join(folder, n)).ino === ino(k2, n)); ok(!src.length, 'nothing is shared with the project itself', src); const newest = [...l1].filter((n) => /^l-/.test(n)).sort().at(-1); ok(!shared.includes(newest), 'nor the journal a server started on the first copy goes on writing in', [newest, shared]);
  const Y = again(inC(k1)); { const h = Y.live.hash(), before = fs.readdirSync(inC(k2)).map((n) => [n, D.sum(fs.statSync(path.join(inC(k2), n)).isFile() ? fs.readFileSync(path.join(inC(k2), n)) : '')]).join(); Y.commit({ c: 0, n: 0, u: A.id, by: 'Ana', label: 'on the copy', ops: [{ o: 'put', path: ['members', '#' + Y.model.state.members[0].id, 'end'], v: [7000, 0, 4000] }] }); Y.keep(A, 'On the copy'); Y.store.close(); ok(Y.live.hash() !== h && before === fs.readdirSync(inC(k2)).map((n) => [n, D.sum(fs.statSync(path.join(inC(k2), n)).isFile() ? fs.readFileSync(path.join(inC(k2), n)) : '')]).join(), 'a server at work on one copy leaves the next one as it is'); }
  fs.rmSync(k1, { recursive: true }); ok(again(dup(inC(k2))).live.hash() === was.hash, 'without the first one the second is whole');
  // a damaged earlier version does not stop it, and is named; also the next time, when it is shared
  await P2.ask(id, 'info'); await P2.stop(); const old = fs.readdirSync(folder).filter((n) => /\.gz$/.test(n)), bad = was.names.find((v) => v[2] === 'Sent for approval')[0], file = path.join(folder, D.stemOf(bad) + '.detailcraft.gz'); ok(old.length > 1 && fs.existsSync(file), 'there are packed ones', old); { const b = fs.readFileSync(file); b[b.length >> 1] ^= 255; fs.writeFileSync(file, b); }
  const P3 = proj(dir), C3 = new Copies(dir, P3, { dir: to, keep: 2, hours: 24 }); for (const w of ['first', 'second']) { await new Promise((r) => setTimeout(r, 1100)); const c = await C3.make('test'); ok(!c.missing.length && c.lost.length === 1 && c.lost[0].label === 'Sent for approval' && C3.list()[0].lost.length === 1, 'a damaged version is named: ' + w, c); }
  ok(C3.list().length === 2, 'the oldest go', C3.list().length);
  // while people work: a version is made in the middle of it, and the copy has no hole
  const Q = await P3._room(id), at = path.join(TMP, 'mid'), a = await Q.ask('copyNow', { to: at }); for (let i = 0; i < 3; i++) await P3.ask(id, 'keep', { who: A, label: 'mid ' + i }); await P3.ask(id, 'goBack', { q: 0, who: A }); await Q.ask('copyRest', { to: at, names: a.names }); const Z = again(at); ok(Z.live.hash() === was.hash && Z.store.since(0)?.length === Z.q, 'what comes while it is made is for the next copy', [Z.q, was.q, Z.store.since(0)?.length]);
  await P3.stop();
  // no room, or a project that cannot be read: said, and no whole copy goes for it
  const P4 = proj(dir), C4 = new Copies(dir, P4, { dir: to, keep: 1, hours: 24 }); for (const n of fs.readdirSync(folder)) if (/^m-.*(gz|detailcraft)$/.test(n)) fs.writeFileSync(path.join(folder, n), 'x'); await new Promise((r) => setTimeout(r, 1100)); const c5 = await C4.make('test'); ok(c5.missing.length === 1 && C4.list().length === 3, 'a project that cannot be read is named and the whole copies stay', [c5.missing, C4.list().length]); await P4.stop();
}
done('team-server');
