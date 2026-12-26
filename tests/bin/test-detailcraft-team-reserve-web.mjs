#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/** The routes of the shop's server for pieces reserved for a time (server/api-reserve.mjs, reserve.mjs, projects.mjs, acts.mjs), on 127.0.0.1 with requests made by hand: who reserves, asks and ends, what is written in the
 *  history, somebody taken off the project, the server stopped and started, going back, and the texts. Made-up people only. Run: node bin/test-detailcraft-team-reserve-web.mjs */
import path from 'node:path';
import fs from 'node:fs';
import net from 'node:net';
import http from 'node:http';
import { pathToFileURL } from 'node:url';
import { ok, done, srv, HERE, TMP, words, beam, go, Md, settle } from '../lib/room-kit.mjs';
const { Users } = await srv('users.mjs'), { Projects } = await srv('projects.mjs'), { Copies } = await srv('copies.mjs'), { makeWeb } = await srv('web.mjs'), { loadConfig } = await srv('config.mjs'), { strings } = await srv('page.mjs');
const DIR = path.join(TMP, 'web'), eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m, [a, b]), said = []; fs.mkdirSync(DIR);
const port = await new Promise((r) => { const s = net.createServer().listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => r(p)); }); });
const users = new Users(DIR), all = () => new Projects(DIR, { strings, say: (s) => said.push(s), quiet: 500, patience: 6000 }), say = (s) => said.push(s);
let projects, web; async function start() { projects = all(); web = makeWeb({ config: { ...loadConfig(DIR), port }, dir: DIR, users, projects, copies: new Copies(DIR, projects, { dir: path.join(DIR, 'copies'), keep: 2, hours: 24 }, say), say }); await new Promise((r) => web.server.listen(port, '127.0.0.1', r)); }
await start(); const HOST = '127.0.0.1:' + port, P4 = { boss: 'made up for test 1', dan: 'made up for test 2', eva: 'made up for test 3', leo: 'made up for test 4' }, id = {};
for (const [name, password] of Object.entries(P4)) id[name] = (await users.add({ name, password, admin: name === 'boss', mustChange: false })).id;
const ask = (p, as, body) => new Promise((yes, no) => { const post = body !== undefined, r = http.request({ host: '127.0.0.1', port, path: '/api/' + p, method: post ? 'POST' : 'GET', agent: false, headers: { Host: HOST, ...(post ? { Origin: 'http://' + HOST } : {}), ...(as ? { Cookie: 'dc_session=' + as.cookie, 'X-DC-Token': as.token } : {}) } }, (res) => { let t = ''; res.on('data', (x) => { t += x; }); res.on('end', () => { let j = null; try { j = JSON.parse(t); } catch { /* a file */ } yes({ s: res.statusCode, j, t, h: res.headers, e: j?.error }); }); }); r.on('error', no); if (post) r.write(typeof body === 'string' ? body : JSON.stringify(body)); r.end(); });
const S = {}; for (const [name, password] of Object.entries(P4)) { const r = await ask('login', null, { name, password }); S[name] = { cookie: /dc_session=([^;]+)/.exec(r.h['set-cookie'][0])[1], token: r.j.token }; }
const m = new Md.Model(Md.starterState('Hall')); go(m, (tx) => { for (let i = 0; i < 40; i++) tx.addMember(beam({ start: [i % 2 ? 1000 : 14000, 100 * i, 0], end: [i % 2 ? 7000 : 20000, 100 * i, 0] })); tx.addMember(beam({ start: [6000, 3000, 0], end: [18000, 3000, 0] })); });
const p = (await ask('projects', S.boss, JSON.stringify({ name: 'Hall' }) + '\n' + m.toJSON())).j.id, give = (who, rights) => ask(`p/${p}/people`, S.boss, { user: id[who], rights }), F = path.join(DIR, 'projects', p, 'reserve.json'), ids = m.state.members.map((x) => 'members/#' + x.id);
const res = (as, body, x = '') => ask(`p/${p}/reserve${x}`, S[as], body), list = async (as) => (await res(as)).j, acts = async () => (await ask(`p/${p}/history`, S.boss, { how: 'rules', before: null, full: true, most: 200 })).j.rows.map((r) => r.act).filter((a) => ['reserve', 'relonger', 'freed'].includes(a?.k));

{ // who may, and what is answered
  for (const w of ['dan', 'eva']) await give(w, { rights: ['detail'], phases: null, kinds: null }); eq([(await res('leo')).s, (await ask(`p/${p}/reserve`, null)).s, (await res('leo', { ids, hours: 2 })).s], [404, 401, 404], 'not who is not in it');
  const a = await res('dan', { ids: ids.slice(0, 3), hours: 2, note: 'the <b>frame</b>' }); eq([a.s, a.j.n, a.j.id], [200, 3, 'rs-1'], 'reserved', a.j); const b = await res('eva', { ids: ids.slice(0, 10), hours: 2 }); eq([b.s, b.e, b.j.takenN, b.j.rest, b.j.taken[0].by], [400, 'res-taken', 3, 7, 'dan'], 'who has them, and how many are free'); eq((await res('eva', { ids: ids.slice(0, 10), hours: 2, rest: true })).j.n, 7, 'the others');
  const l = await list('eva'); eq([l.list.map((x) => [x.by, x.mine, x.n, x.may.end, x.may.ask]), l.list[0].what.length, l.people.map((x) => x.name).sort(), l.most, l.pieces], [[['dan', false, 3, false, true], ['eva', true, 7, true, false]], 3, ['boss', 'dan'], 50, 41], 'the list as she sees it'); ok(!('u' in l.list[0]), 'no number of a person');
  for (const [what, body, x] of [['no pieces', { ids: [], hours: 2 }], ['a text for them', { ids: 'members', hours: 2 }], ['another length', { ids: ids.slice(20, 21), hours: 1e9 }]]) eq((await res('eva', body, x)).e, 'body', what);
  eq([(await res('eva', {}, '/rs-1/end')).e, (await res('eva', { hours: 8 }, '/rs-1/longer')).e, (await res('eva', { ids: ids.slice(0, 1) }, '/rs-1/give')).e, (await res('eva', { with: [id.eva] }, '/rs-1/with')).e, (await res('eva', {}, '/rs-1/drop')).s, (await res('eva', {}, '/rs-99/end')).e], ['right', 'right', 'right', 'right', 404, 'res-gone'], 'what is another\'s stays');
  eq([(await res('eva', { note: 'please' }, '/rs-1/ask')).s, (await res('dan', { hours: 24 }, '/rs-1/longer')).e, (await list('dan')).list[0].asked[0].note], [200, 'res-asked', 'please'], 'asked for'); eq((await res('boss', { hours: 24 }, '/rs-1/longer')).s, 200, 'who manages lengthens it');
  await settle(); eq((await acts()).map((x) => [x.k, x.by, x.count]), [['relonger', 'boss', 3], ['reserve', 'eva', 7], ['reserve', 'dan', 3]], 'in the history, the newest first');
}
{ // the server stopped and started; somebody taken off
  ok(fs.existsSync(F), 'on the disk'); web.server.closeAllConnections?.(); await new Promise((r) => web.server.close(r)); await projects.closeAll?.(); await start(); for (const [name, password] of Object.entries(P4)) { const r = await ask('login', null, { name, password }); S[name] = { cookie: /dc_session=([^;]+)/.exec(r.h['set-cookie'][0])[1], token: r.j.token }; }
  eq((await list('dan')).list.length, 2, 'there after a start'); eq((await ask(`p/${p}/back`, S.boss, { q: 1 })).s >= 400, true, 'going back');
  await give('eva', null); await settle(20); eq((await list('dan')).list.map((x) => x.by), ['dan'], 'off the project: free at once'); eq((await list('dan')).list[0].asked, [], 'and waits for nothing'); ok((await acts())[0].how === 'off', 'it is written');
  await ask(`users/${id.dan}`, S.boss, { off: true }); await settle(20); eq((await list('boss')).list.length, 0, 'who may no longer come in has none');
}
{ // going back while others have some
  await ask(`users/${id.dan}`, S.boss, { off: false }); { const r = await ask('login', null, { name: 'dan', password: P4.dan }); S.dan = { cookie: /dc_session=([^;]+)/.exec(r.h['set-cookie'][0])[1], token: r.j.token }; } eq((await res('dan', { ids: ids.slice(0, 2), hours: 2 })).s, 200, 'again'); await ask(`p/${p}/keep`, S.boss, { label: 'A' }); const vs = (await ask(`p/${p}`, S.boss)).j; void vs;
  const k = await ask(`p/${p}/reserve/${(await list('boss')).list[0].id}/end`, S.boss, { why: 'he is ill' }); await settle(); const a = (await acts())[0]; eq([k.s, a.how, a.name, a.label, a.by], [200, 'manage', 'dan', 'he is ill', 'boss'], 'ended by who manages, with the reason');
}
{ // the texts
  const en = words('en'), keys = Object.keys(en).filter((k) => k.startsWith('reserve.') || /^central\.(?:err\.(?:res-|ask-)|act\.(?:reserve|relonger|freed|asked|askno|letin)|near\.res|hist\.let|why\.reserved)/.test(k)), holes = (t) => (JSON.stringify(t).match(/\{\w+\}/g) || []).sort().filter((x, i, l) => l.indexOf(x) === i).join(); ok(keys.length > 90, 'there are texts', keys.length);
  for (const l of ['es-MX', 'es-ES']) { const w = words(l); eq(keys.filter((k) => !w[k] || holes(w[k]) !== holes(en[k]) || JSON.stringify(w[k]) === JSON.stringify(en[k])), [], 'each in ' + l); }
  const used = new Set(); for (const f of ['app/reserve-ui.js', 'app/reserve-words.js', 'app/asks-ui.js', 'app/asks-words.js', 'server/web/asks.js', 'server/web/plan-view.js', 'server/web/reserve.js', 'server/web/project.js', 'app/central-ui.js']) for (const [, k] of fs.readFileSync(path.join(HERE, f), 'utf8').matchAll(/'(reserve\.[\w.-]*\w)'/g)) used.add(k); eq([...used].filter((k) => !en[k]), [], 'each one asked for is there'); eq(keys.filter((k) => k.startsWith('reserve.') && !used.has(k) && !/^reserve\.(?:told|req\.(?:does|face|why|bar|from|whole|stale))\./.test(k) && k !== 'reserve.view.on'), [], 'and each one is used');
  for (const f of ['server/web/reserve.js', 'app/reserve-ui.js', 'server/web/asks.js', 'app/asks-ui.js']) ok(!/innerHTML|insertAdjacentHTML|outerHTML/.test(fs.readFileSync(path.join(HERE, f), 'utf8')), 'nothing is put in as markup: ' + f);
}
done('team-reserve-web');
