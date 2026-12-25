#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/** Bringing projects back, the odd cases (server/removed.mjs, projects.mjs, copies.mjs): the reason in the language of who asks, two projects that get one name at the same moment, a list of people that says nothing, and
 *  files the disk does not give, which must not make the daily copies pile up. Made-up people only. Run: node bin/test-detailcraft-team-removed2.mjs */
import path from 'node:path';
import fs from 'node:fs';
import net from 'node:net';
import http from 'node:http';
import { ok, done, srv, TMP, words, beam, go, Md } from '../lib/room-kit.mjs';
const { Users } = await srv('users.mjs'), { Projects } = await srv('projects.mjs'), { Copies } = await srv('copies.mjs'), { makeWeb } = await srv('web.mjs'), { loadConfig } = await srv('config.mjs'), { sum } = await srv('disk.mjs');
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m, [a, b]), code = async (f) => { try { await f(); return null; } catch (e) { return e.code || String(e); } };
const job = (n, name = 'Hall') => { const m = new Md.Model(Md.starterState(name)); go(m, (tx) => { for (let i = 0; i < n; i++) tx.addMember(beam({ start: [0, i * 1000, 0], end: [900, i * 1000, 0] })); }); return m.toJSON(); };
const boss = { id: 'b'.repeat(16), shown: 'The boss', admin: true }, said = [], say = (s) => said.push(s), on = (dir, more = {}) => new Projects(dir, { strings: (l) => words(l), quiet: 500, say, ...more });
const names = (P) => P.list().map((p) => p.name).sort();

{ // the reason why a project or a file cannot be read, in the language of who asks
  const DIR = path.join(TMP, 'web'); fs.mkdirSync(DIR); const port = await new Promise((r) => { const s = net.createServer().listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => r(p)); }); });
  const users = new Users(DIR), P = on(DIR), copies = new Copies(DIR, P, { dir: path.join(DIR, 'copies'), keep: 3, hours: 24 }, say), web = makeWeb({ config: { ...loadConfig(DIR), port }, dir: DIR, users, projects: P, copies, say }); await new Promise((r) => web.server.listen(port, '127.0.0.1', r));
  const HOST = '127.0.0.1:' + port, password = 'made up for test 1'; let me = null;
  const post = (p, lang, body) => new Promise((yes, no) => { const r = http.request({ host: '127.0.0.1', port, path: '/api/' + p, method: 'POST', agent: false, headers: { Host: HOST, Origin: 'http://' + HOST, Cookie: `cc_lang=${lang}` + (me ? '; dc_session=' + me.cookie : ''), ...(me ? { 'X-DC-Token': me.token } : {}) } }, (res) => { let t = ''; res.on('data', (x) => { t += x; }); res.on('end', () => yes({ s: res.statusCode, j: JSON.parse(t), h: res.headers })); }); r.on('error', no); r.end(typeof body === 'string' ? body : JSON.stringify(body)); });
  await users.add({ name: 'boss', shown: 'The boss', password, admin: true, mustChange: false }); const r = await post('login', 'en', { name: 'boss', password }); me = { cookie: /dc_session=([^;]+)/.exec(r.h['set-cookie'][0])[1], token: r.j.token };
  const id = (await P.make({ name: 'Hall', text: job(3), user: boss })).project.id, later = JSON.stringify({ ...JSON.parse(job(1)), version: 9999 }), why = (l, k = 'model.err.newer') => words(l)[k].replace('{version}', '9999');
  const plan = async (l, t) => (await post(`p/${id}/plan`, l, '{}\n' + t)).j; for (const l of ['es-MX', 'en', 'es-ES']) { const j = await plan(l, later); eq([j.error, j.say], ['not-model', why(l)], 'a copy that cannot be read, whoever opened the project: ' + l); }
  const key = await P.remove(id, 'Ana'), F = path.join(DIR, 'removed', key), stem = fs.readdirSync(F).filter((n) => /^m-\d+\.json$/.test(n)).sort().at(-1).slice(0, -5), meta = path.join(F, stem + '.json');
  for (const t of [later, 'not a model']) { fs.writeFileSync(path.join(F, stem + '.detailcraft'), t); fs.writeFileSync(meta, JSON.stringify({ ...JSON.parse(fs.readFileSync(meta, 'utf8')), sum: sum(t) })); const a = {}; for (const l of ['es-MX', 'en']) { const x = await post('removed/' + key, l, {}); a[l] = x.j.say; eq(x.j.error, 'unread', 'it cannot be brought back'); } ok(a.en && a['es-MX'] && a.en !== a['es-MX'], 'and why, in his language', a); if (t === later) eq(a['es-MX'], why('es-MX'), 'the text of the language'); }
  web.close(); web.server.closeAllConnections?.(); await P.stop();
}
{ // one name, two projects at the same moment
  const d = path.join(TMP, 'names'), P = on(d), text = job(1500), small = job(2), make = (name, t = small) => P.make({ name, text: t, user: boss }), off = async (name) => P.remove((await make(name)).project.id, 'Ana');
  const k1 = await off('Raza'), m1 = make('Raza', text), r1 = await code(() => P.restore(k1)); eq([r1, await code(() => m1), names(P)], ['taken', null, ['Raza']], 'brought back while another is being made with its name');
  const [a, b] = await Promise.all([code(() => make('Torre', text)), code(() => make(' TORRE '))]); eq([a, b, names(P)], [null, 'taken', ['Raza', 'Torre']], 'two made at once');
  await P.restore(k1, 'Uno'); const id2 = P.list().find((p) => p.name === 'Uno').id, m2 = make('Dos', text); eq([await code(async () => P.rename(id2, 'dos')), await code(() => m2), names(P)], ['taken', null, ['Dos', 'Raza', 'Torre', 'Uno']], 'renamed while another is being made');
  { const k = await off('Nave'), ren = fs.renameSync, from = path.join(d, 'removed', k); let n = 0; fs.renameSync = (x, y) => { if (x === from && n++ < 2) throw Object.assign(new Error('held'), { code: 'EBUSY' }); return ren(x, y); }; const back = P.restore(k); while (!n) await new Promise((r) => setTimeout(r, 5)); const c = await code(async () => P.rename(id2, 'Nave')); fs.renameSync = ren; await back; eq([c, names(P).filter((x) => x === 'Nave').length], ['taken', 1], 'renamed while the folder of another is held on its way back'); }
  eq(await code(() => make('Cinco', 'not a model')) !== null, true, 'one that cannot be made'); eq(await code(() => make('Cinco')), null, 'leaves its name free'); const k3 = await off('Seis'); for (const n of fs.readdirSync(path.join(d, 'removed', k3)).filter((x) => /^m-\d+\.detailcraft/.test(x))) fs.writeFileSync(path.join(d, 'removed', k3, n), 'spoiled'); eq([await code(() => P.restore(k3)), await code(() => make('Seis'))], ['damaged', null], 'and so does one that cannot be brought back');
  await P.stop();
}
{ // a list of people that says nothing
  const d = path.join(TMP, 'people'), P = on(d), id = (await P.make({ name: 'Nave Norte', text: job(2), user: boss })).project.id; P.setPeople(id, 'd'.repeat(16), { rights: ['detail'], phases: null });
  { const k = await P.remove(id, 'Ana'); eq([(await P.restore(k)).known, Object.keys(P.get(id).people)], [true, ['d'.repeat(16)]], 'sound: nothing to say'); }
  for (const t of ['{"name":"Nave Norte"}', '{"name":"Nave Norte","people":"x"}', '{"name":"Nave Norte","people":[]}', '{"name":"Nave Norte","people":null,"guard":{"on":true,"who":"manage"}}', '[]', '7']) {
    const k = await P.remove(id, 'Ana'), F = path.join(d, 'removed', k); fs.writeFileSync(path.join(F, 'project.json'), t); const r = await P.restore(k, 'Nave Norte'), at = path.join(d, 'projects', id), now = JSON.parse(fs.readFileSync(path.join(at, 'project.json'), 'utf8')), kept = fs.readdirSync(at).filter((n) => n.startsWith('damaged-project-')).map((n) => { const x = fs.readFileSync(path.join(at, n), 'utf8'); fs.rmSync(path.join(at, n)); return x; });
    eq([r.known, now.name, now.people, kept], [false, 'Nave Norte', {}, [t]], 'it comes back, that is said, and the file is kept: ' + t); if (t.includes('guard')) eq(P.guardOf(P.get(id)).who, 'manage', 'what could be read of it stays');
  }
  await P.stop(); const f = path.join(d, 'projects', id, 'project.json'); const Q0 = on(d); eq(Q0.notes, [], 'a sound one: no note at the start'); await Q0.stop(); fs.writeFileSync(f, '{"name":"Nave Norte"}'); const Q = on(d); eq([Q.list().length, Q.notes.map((n) => [n.project, n.code])], [1, [[id, 'nopeople']]], 'the same for a project on the list when the server starts: the page State says it'); await Q.stop();
}
{ // files the disk does not give (a bad sector, another owner)
  const d = path.join(TMP, 'unread'), P = on(d), C = new Copies(d, P, { dir: path.join(d, 'copies'), keep: 2, hours: 24 }, say), live = (await P.make({ name: 'Live', text: job(1), user: boss })).project.id, id = (await P.make({ name: 'Nave Norte', text: job(4), user: boss })).project.id; await C.make();
  const k = await P.remove(id, 'Ana'), F = path.join(d, 'removed', k), model = fs.readdirSync(F).find((n) => /^m-.*\.detailcraft$/.test(n)), whole = sum(fs.readFileSync(path.join(F, model))), at = (c, ...a) => path.join(C.to, c.name, ...a); fs.chmodSync(path.join(F, model), 0);
  if (process.getuid?.() === 0) console.log('   not tried as root: every file can be read');
  else {
    let c; for (let i = 0; i < 4; i++) c = await C.make(); const l = C.list(); eq([l.length, c.missing, l[0].unread, l[0].removed], [2, [], [{ project: 'Nave Norte', files: 1 }], 1], 'the old copies go all the same, and it is said, by the name of the project');
    eq(sum(fs.readFileSync(at(c, 'removed', k, model))), whole, 'what the copy before had of it is in the new one, copy after copy');
    const k2 = await P.remove(live, 'Ana'), F2 = path.join(d, 'removed', k2); fs.writeFileSync(path.join(F2, 'extra.json'), '{}'); fs.chmodSync(path.join(F2, 'extra.json'), 0); c = await C.make(); eq([c.missing, C.list()[0].unread.map((u) => u.project).sort(), fs.existsSync(at(c, 'removed', k2, 'extra.json')), fs.existsSync(at(c, 'removed', k2, 'project.json'))], [[], ['Live', 'Nave Norte'], false, true], 'one that no copy has: the rest is copied');
    fs.chmodSync(path.join(F2, 'extra.json'), 0o600); fs.chmodSync(F, 0); c = await C.make(); eq([c.missing, C.list()[0].unread.length, sum(fs.readFileSync(at(c, 'removed', k, model)))], [[], 1, whole], 'a whole folder that cannot be looked into: as in the copy before'); fs.chmodSync(F, 0o700);
    const n = C.list().length; fs.chmodSync(path.join(d, 'removed'), 0); c = await C.make(); const c2 = await C.make(); eq([c.missing.length, c2.missing.length, C.list().length], [1, 1, n + 2], 'the folder of all of them cannot be looked into: that copy lacks them, says so, and pushes none out'); fs.chmodSync(path.join(d, 'removed'), 0o700);
    fs.chmodSync(path.join(F, model), 0o600); c = await C.make(); eq([C.list().length, C.list()[0].unread, c.missing], [2, undefined, []], 'all can be read again: nothing to say');
  }
  await P.stop();
}
done('team-removed2');
