#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/** The routes of the shop's server for rights and large deletes (server/api-people.mjs, api-guard.mjs, web.mjs, projects.mjs), on 127.0.0.1 with requests made by hand: who may set what, what an older page leaves as it was,
 *  a project from before, what a newer server wrote. Made-up people only. Run: node bin/test-detailcraft-team-routes.mjs */
import path from 'node:path';
import fs from 'node:fs';
import net from 'node:net';
import http from 'node:http';
import { ok, done, srv, TMP, words, beam, go, Md, settle } from '../lib/room-kit.mjs';
const { Users } = await srv('users.mjs'), { Projects } = await srv('projects.mjs'), { Copies } = await srv('copies.mjs'), { makeWeb } = await srv('web.mjs'), { loadConfig } = await srv('config.mjs'), { strings } = await srv('page.mjs');
const DIR = path.join(TMP, 'web'), eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m, [a, b]), said = []; fs.mkdirSync(DIR);
const port = await new Promise((r) => { const s = net.createServer().listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => r(p)); }); });
const users = new Users(DIR), all = () => new Projects(DIR, { strings, say: (s) => said.push(s), quiet: 500, patience: 6000 }), say = (s) => said.push(s);
let projects, web; async function start() { projects = all(); web = makeWeb({ config: { ...loadConfig(DIR), port }, dir: DIR, users, projects, copies: new Copies(DIR, projects, { dir: path.join(DIR, 'copies'), keep: 2, hours: 24 }, say), say }); await new Promise((r) => web.server.listen(port, '127.0.0.1', r)); }
await start(); const HOST = '127.0.0.1:' + port, P4 = { boss: 'made up for test 1', dan: 'made up for test 2', eva: 'made up for test 3', leo: 'made up for test 4' }, id = {};
for (const [name, password] of Object.entries(P4)) id[name] = (await users.add({ name, password, admin: name === 'boss', mustChange: false })).id;
const ask = (p, as, body) => new Promise((yes, no) => { const post = body !== undefined, r = http.request({ host: '127.0.0.1', port, path: '/api/' + p, method: post ? 'POST' : 'GET', agent: false, headers: { Host: HOST, ...(post ? { Origin: 'http://' + HOST } : {}), ...(as ? { Cookie: 'dc_session=' + as.cookie, 'X-DC-Token': as.token } : {}) } }, (res) => { let t = ''; res.on('data', (x) => { t += x; }); res.on('end', () => { let j = null; try { j = JSON.parse(t); } catch { /* a file */ } yes({ s: res.statusCode, j, t, h: res.headers, e: j?.error }); }); }); r.on('error', no); if (post) r.write(typeof body === 'string' ? body : JSON.stringify(body)); r.end(); });
const S = {}; for (const [name, password] of Object.entries(P4)) { const r = await ask('login', null, { name, password }); S[name] = { cookie: /dc_session=([^;]+)/.exec(r.h['set-cookie'][0])[1], token: r.j.token }; }
const m = new Md.Model(Md.starterState('Hall')); go(m, (tx) => { for (let i = 0; i < 60; i++) tx.addMember(beam({ start: [0, i * 1000, 0], end: [900, i * 1000, 0] })); });
const p = (await ask('projects', S.boss, JSON.stringify({ name: 'Hall' }) + '\n' + m.toJSON())).j.id, give = (as, who, rights) => ask(`p/${p}/people`, S[as], { user: id[who], rights }), of = async (who) => (await ask(`p/${p}/people`, S.boss)).j.people.find((u) => u.id === id[who]).rights, F = path.join(DIR, 'projects', p, 'project.json'), file = () => JSON.parse(fs.readFileSync(F, 'utf8'));

{ // the rights
  eq((await give('boss', 'dan', { rights: ['detail', 'manage'], phases: null, kinds: ['joints'] })).s, 200, 'set with kinds'); eq(await of('dan'), { rights: ['detail', 'manage'], phases: null, kinds: ['joints'] }, 'and read back'); eq([file().people[id.dan].rights, file().people[id.dan].v], [[], 2], 'kept so that a server from before lets him look');
  eq((await give('boss', 'dan', { rights: ['detail', 'manage', 'issue'] })).s, 200, 'a page from before does not name kinds'); eq((await of('dan')).kinds, ['joints'], 'they stay'); eq([(await ask('projects', S.dan)).j.projects[0].kinds, (await ask(`p/${p}`, S.dan)).j.project.kinds], [['joints'], ['joints']], 'he is told');
  eq([(await give('dan', 'eva', { rights: ['detail'], phases: null, kinds: ['joints'] })).s, (await give('dan', 'eva', { rights: ['detail'], phases: null, kinds: null })).e, (await give('dan', 'eva', { rights: ['detail'], phases: null, kinds: ['members'] })).e, (await give('dan', 'eva', { rights: ['unlock'], phases: null, kinds: ['joints'] })).e, (await give('dan', 'dan', { rights: ['detail', 'manage'], phases: null, kinds: null })).s], [200, 'kinds', 'kinds', 'right', 400], 'he gives joints, not more, and nothing to himself');
  eq((await give('eva', 'leo', { rights: [] })).s, 403, 'who does not manage gives nothing'); eq([(await ask(`p/${p}/name`, S.dan, { name: 'Mine' })).e, (await ask(`p/${p}/back`, S.dan, { q: 0 })).e, (await ask(`p/${p}/guard`, S.dan, { on: false, who: 'ask' })).e, file().name], ['kinds', 'kinds', 'kinds', 'Hall'], 'what is of the whole project is not for who has a part');
  await give('boss', 'leo', { rights: ['manage'] }); eq([(await give('leo', 'eva', { rights: ['detail'], phases: null, kinds: null })).e, (await give('leo', 'leo', { rights: ['manage', 'detail'] })).s !== 200, (await ask(`p/${p}/back`, S.leo, { q: 0 })).e], ['right', true, 'right'], 'who only manages gives no detailing he has not, and does not go back');
}
{ // who manages some phases does not lift the limit by kind of somebody who works in all of them
  await give('boss', 'dan', { rights: ['detail', 'manage'], phases: [1], kinds: null }); await give('boss', 'eva', { rights: ['detail', 'manage'], phases: null, kinds: ['joints'] });
  const r = await give('dan', 'eva', { rights: ['detail', 'manage'], phases: null, kinds: null }); eq([r.s, r.j.error || r.e, (await of('eva')).kinds, (await ask(`p/${p}/guard`, S.eva, { on: false, who: 'ask' })).s, (await give('dan', 'eva', { rights: ['detail', 'manage'], phases: null, kinds: [] })).s], [403, 'phases', ['joints'], 403, 403], 'neither more nor less');
  await give('boss', 'eva', { rights: ['detail'], phases: [1], kinds: ['joints'] }); eq((await give('dan', 'eva', { rights: ['detail'], phases: [1], kinds: null })).s, 200, 'in his own phase he does');
  await give('boss', 'dan', { rights: ['detail', 'manage', 'issue'], phases: null, kinds: ['joints'] }); await give('boss', 'eva', { rights: ['detail'], phases: null, kinds: ['joints'] });
}
{ // large deletes: the setting
  eq((await ask(`p/${p}`, S.leo)).j.guard, { on: true, who: 'ask' }, 'a new project asks'); eq([(await ask(`p/${p}/guard`, S.eva, { on: false, who: 'ask' })).s, (await ask(`p/${p}/guard`, S.leo, { on: 'yes', who: 'ask' })).s, (await ask(`p/${p}/guard`, S.leo, { on: true, who: 'all' })).s], [403, 400, 400], 'not everybody, and not anything'); eq([(await ask(`p/${p}/guard`, S.leo, { on: true, who: 'manage' })).j?.guard, file().guard], [{ on: true, who: 'manage' }, { on: true, who: 'manage' }], 'who manages sets it');
}
{ // by a copy
  const copy = async (as) => (await ask(`p/${p}/copy`, S[as], {})).t; await give('boss', 'eva', { rights: ['detail'], phases: null, kinds: null }); const c = new Md.Model(); c.load(await copy('eva')); go(c, (tx) => tx.removeMembers(c.state.members.slice(0, 30).map((x) => x.id))); const plan = async (as) => (await ask(`p/${p}/plan`, S[as], '{}\n' + c.toJSON())).j;
  const a = await plan('eva'), join = (as, l, more) => ask(`p/${p}/join`, S[as], { id: l.id, take: {}, q: l.q, ...more }); eq([a.gone, a.goneOf, a.big], [30, 60, 30], 'the page is told how many go'); const no = await join('eva', a, { big: a.big }); eq([no.j?.done === true, no.j?.failed], [false, 'big-manage'], 'only who manages, also by a copy'); await ask(`p/${p}/guard`, S.leo, { on: true, who: 'ask' });
  const b = await plan('eva'), n1 = await join('eva', b, {}); eq([n1.j.again, n1.j.gone, n1.j.done], [true, 30, undefined], 'without a word nothing goes in: he is shown it again, with the number'); const d = await plan('eva'), y = await join('eva', d, { big: d.big }); eq([y.s, y.j?.done, (await ask(`p/${p}`, S.boss)).j.versions.some((v) => v.before?.n === 30)], [200, true, true], 'with it, it goes in and the version is there');
}
{ // files of other days
  await settle(); web.server.closeAllConnections?.(); await new Promise((r) => web.server.close(r)); await projects.stop(); const f = file(); delete f.guard; f.later = { a: 1 }; f.people[id.eva] = { ...f.people[id.dan], v: 3 }; fs.writeFileSync(F, JSON.stringify(f)); await start();
  eq((await ask(`p/${p}`, S.boss)).j.guard, null, 'a project from before: nobody chose yet'); eq([(await of('eva')).rights, (await of('eva')).newer], [[], true], 'what a newer server set: only looking'); eq([(await give('boss', 'eva', { rights: ['detail'] })).e, file().people[id.eva].v], ['newer', 3], 'and it is not written over by a half'); eq((await ask(`p/${p}/name`, S.boss, { name: 'Hall 2' })).s, 200, 'renamed'); eq([file().later, file().guard === undefined], [{ a: 1 }, true], 'what it does not know stays, and nothing is turned on by itself');
  eq([(await give('boss', 'eva', null)).s, await of('eva')], [200, null], 'taken off'); await projects.stop();
}
done('team-routes');
