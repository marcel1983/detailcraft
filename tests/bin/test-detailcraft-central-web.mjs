#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/** The shop's server on the network side (server/web.mjs, users.mjs, projects.mjs, ws.mjs, copies.mjs, page.mjs), on 127.0.0.1: who gets in, what another site's page can not do, names and
 *  sizes nobody should send, the session over a real line, copies, and the page in another language. Made-up people only. Run: node bin/test-detailcraft-central-web.mjs */
import path from 'node:path';
import fs from 'node:fs';
import os from 'node:os';
import net from 'node:net';
import http from 'node:http';
import crypto from 'node:crypto';
import { spawn } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), HERE = fs.existsSync(path.join(REPO, '..', 'server')) ? path.join(REPO, '..') : path.join(REPO, '..', '..');
const app = (f) => import(pathToFileURL(path.join(HERE, 'app', f)).href), srv = (f) => import(pathToFileURL(path.join(HERE, 'server', f)).href);
const { strings, appPage, pickLang, hashes, translate } = await srv('page.mjs');
const I18n = await app('i18n.js'); I18n.init({ strings: strings('en') });
const { Model, starterState } = await app('model.js'), { createLive } = await app('live.js'), { LiveClient, pack } = await app('live-client.js'), { Kept, offlineUndo, whyText } = await app('central.js');
const { program } = await srv('program.mjs'), { Users } = await srv('users.mjs'), { Projects } = await srv('projects.mjs'), { Copies } = await srv('copies.mjs'), { makeWeb } = await srv('web.mjs'), { loadConfig, goodHost, addresses } = await srv('config.mjs'), { frame, answerKey } = await srv('ws.mjs');
let pass = 0, fail = 0;
const ok = (c, m, x) => { if (c) pass++; else { fail++; console.log('FAIL ' + m + (x !== undefined ? ' — ' + JSON.stringify(x)?.slice(0, 600) : '')); } };
const wait = (ms) => new Promise((r) => setTimeout(r, ms)), until = async (f, ms = 8000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await f()) return true; await wait(25); } return false; };
const DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'dc-web-')), PW = ['made up for test 1', 'made up for test 2', 'made up for test 3'];
const freePort = () => new Promise((r) => { const s = net.createServer().listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => r(p)); }); });

// ---- people and passwords
{
  let now = 1e12; const d = path.join(DIR, 'u'); fs.mkdirSync(d); const U = new Users(d, { now: () => now });
  const code = async (f) => { try { await f(); return null; } catch (e) { return e.code; } };
  const ana = await U.add({ name: ' Ana ', password: PW[0], admin: true, mustChange: false });
  ok(ana.name === 'Ana' && !('hash' in ana), 'a person', ana);
  ok(await code(() => U.add({ name: 'aNA', password: PW[1] })) === 'taken' && await code(() => U.add({ name: 'b', password: PW[1] })) === 'name' && await code(() => U.add({ name: 'Ben', password: 'short' })) === 'password' && await code(() => U.add({ name: 'Ben', password: 'aaaaaaaaaaaa' })) === 'password' && await code(() => U.add({ name: 'benbenbenben', password: 'BenBenBenBen' })) === 'password', 'names once, passwords not weak');
  const text = fs.readFileSync(path.join(d, 'users.json'), 'utf8'); ok(!text.includes(PW[0]) && /"scrypt"/.test(text) && JSON.parse(text).list[0].hash.N >= 32768, 'only a salted slow hash is kept');
  ok((fs.statSync(path.join(d, 'users.json')).mode & 0o77) === 0 || process.platform === 'win32', 'nobody else can read the file');
  const ben = await U.add({ name: 'Ben', password: PW[0] }); ok(JSON.parse(fs.readFileSync(path.join(d, 'users.json'), 'utf8')).list.map((u) => u.hash.key).filter((k, i, a) => a.indexOf(k) === i).length === 2, 'the same password twice gives two hashes');
  ok((await U.check('ana', PW[0], 'x')).id === ana.id && await code(() => U.check('Ana', PW[1], 'x')) === 'wrong' && await code(() => U.check('nobody', PW[1], 'x')) === 'wrong', 'right and wrong; an unknown name looks the same');
  for (let i = 0; i < 5; i++) await code(() => U.check('Ben', 'no ' + i, 'y'));
  ok(await code(() => U.check('Ben', PW[0], 'y')) === 'wait' && (await U.check('Ben', PW[0], 'z')).id === ben.id, 'after five wrong ones it waits, at that place only'); now += 31e3; ok((await U.check('Ben', PW[0], 'y')).id === ben.id, 'and then it goes on');
  const many = await Promise.all(Array.from({ length: 20 }, (_, i) => code(() => U.check('Ana', 'guess ' + i, 'w')))); ok(many.filter((c) => c === 'wrong').length <= 5, 'many at once are counted too', many);
  const s = U.open(ana); ok(U.session(s.cookie).user.id === ana.id && !fs.readFileSync(path.join(d, 'sessions.json'), 'utf8').includes(s.cookie), 'a session, kept without its secret'); ok(new Users(d, { now: () => now }).session(s.cookie)?.user.id === ana.id, 'it outlives a restart');
  now += 11 * 3600e3; ok(U.session(s.cookie), 'used, it goes on'); now += 13 * 3600e3; ok(!U.session(s.cookie), 'unused for half a day, it ends');
  const s2 = U.open(ana); for (let i = 0; i < 20; i++) { now += 9 * 3600e3; U.session(s2.cookie); } ok(!U.session(s2.cookie), 'after a week it ends in any case');
  ok(await code(() => U.change(ana.id, { admin: false })) === 'last-admin' && await code(() => U.change(ana.id, { off: true })) === 'last-admin', 'one administrator is always left'); const s3 = U.open(ben); U.change(ben.id, { off: true }); ok(!U.session(s3.cookie) && await code(() => U.check('Ben', PW[0], 'q')) === 'wrong', 'who may not sign in any more is out');
  ok(!U.session('x') && !U.session(undefined) && !U.session('A'.repeat(43)), 'made-up cookies');
}

// ---- the server
const config = { ...loadConfig(DIR), port: await freePort() }, users = new Users(DIR), log = [], projects = new Projects(DIR, { strings, say: (s) => log.push(s), quiet: 1500, patience: 6000 }), copies = new Copies(DIR, projects, { dir: path.join(DIR, 'copies'), keep: 2, hours: 24 }, (s) => log.push(s));
const web = makeWeb({ config, dir: DIR, users, projects, copies, say: (s) => log.push(s) }); await new Promise((r) => web.server.listen(config.port, '127.0.0.1', r));
const HOST = '127.0.0.1:' + config.port, ORIGIN = 'http://' + HOST;
const boss = await users.add({ name: 'boss', shown: 'The boss', password: PW[0], admin: true, mustChange: false }), dan = await users.add({ name: 'dan', password: PW[1], mustChange: false }), eva = await users.add({ name: 'eva', password: PW[2] });
function ask(p, { method = 'GET', body = null, as = null, headers = {}, host = HOST, raw = false } = {}) {
  return new Promise((done, bad) => {
    const h = { Host: host, ...(method === 'POST' ? { Origin: ORIGIN } : {}), ...(as ? { Cookie: 'dc_session=' + as.cookie, 'X-DC-Token': as.token } : {}), ...headers }; for (const k of Object.keys(h)) if (h[k] === null) delete h[k];
    const r = http.request({ host: '127.0.0.1', port: config.port, path: p, method, headers: h, agent: false }, (res) => { const b = []; res.on('data', (x) => b.push(x)); res.on('end', () => { const t = Buffer.concat(b); let j = null; try { j = JSON.parse(t); } catch { /* it is no JSON */ } done({ status: res.statusCode, headers: res.headers, j, text: raw ? t : t.toString() }); }); });
    r.on('error', bad); if (body !== null) r.write(typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body)); r.end();
  });
}
const post = (p, body, as, more = {}) => ask(p, { method: 'POST', body, as, ...more });
async function signIn(name, pw) { const r = await post('/api/login', { name, password: pw }); return r.status === 200 ? { cookie: /dc_session=([^;]+)/.exec(r.headers['set-cookie'][0])[1], token: r.j.token, r } : { r }; }
const B = await signIn('boss', PW[0]), D = await signIn('dan', PW[1]);

{
  ok(B.token && /HttpOnly/.test(B.r.headers['set-cookie'][0]) && /SameSite=Strict/.test(B.r.headers['set-cookie'][0]), 'signed in; the cookie stays out of reach of pages', B.r.headers['set-cookie']);
  ok((await signIn('boss', 'wrong one here')).r.status === 401, 'a wrong password');
  for (const p of ['/api/projects', '/api/users', '/api/state']) ok((await ask(p)).status === 401, 'nothing without signing in: ' + p);
  ok((await ask('/api/me')).j.user === null, 'who am I: nobody');
  const page = await ask('/'); ok(page.status === 200 && /default-src 'none'/.test(page.headers['content-security-policy']) && page.headers['x-frame-options'] === 'DENY' && page.headers['cache-control'] === 'no-store' && !page.text.includes('boss'), 'the first page tells nothing');
  // another site's page
  const make = JSON.stringify({ name: 'Forged' }) + '\n', C = { Cookie: 'dc_session=' + B.cookie };
  ok((await ask('/api/projects', { method: 'POST', body: make, headers: { ...C, Origin: 'http://evil.test', 'X-DC-Token': B.token } })).status === 403, 'a request another site makes');
  ok((await ask('/api/projects', { method: 'POST', body: make, headers: { ...C, Origin: null, 'X-DC-Token': B.token } })).status === 403, 'one that does not say where it is from');
  ok((await ask('/api/projects', { method: 'POST', body: make, headers: C })).j.error === 'token', 'one without the token of the page');
  ok((await ask('/api/projects', { method: 'POST', body: make, as: { cookie: B.cookie, token: D.token } })).j.error === 'token', 'one with the token of somebody else');
  ok((await ask('/api/projects', { as: B, headers: { 'Sec-Fetch-Site': 'cross-site' } })).status === 403, 'a read from another site');
  ok((await ask('/api/me', { as: B, host: 'evil.test:' + config.port })).status === 421 && (await ask('/', { host: 'evil.test' })).status === 421, 'another name that points at this computer');
  ok(goodHost('192.168.1.5:80', config) && goodHost('localhost:1', config) && goodHost('[::1]:9', config) && !goodHost('localhost.evil.test', config) && !goodHost('', config) && goodHost('taller.lan', { ...config, names: ['taller.lan'] }), 'the names it goes by');
  // paths
  for (const p of ['/assets/apps/detailcraft/dev/../../server/users.mjs', '/assets/apps/detailcraft/dev/%2e%2e/%2e%2e/package.json', '/assets/apps/detailcraft/dev/..%2f..%2fpackage.json', '/shop/../users.json', '/shop/%2e%2e/users.mjs', '/users.json', '/assets/', '/assets/apps/detailcraft/dev/', '/assets/apps/detailcraft/dev/help/', '/server.json', '/projects/', '/assets/apps/detailcraft/dev/%00', '/assets/%ff', '/shop/shop.js/', '/p/../users.json']) { const r = await new Promise((done) => { const s = net.connect(config.port, '127.0.0.1', () => s.end(`GET ${p} HTTP/1.1\r\nHost: ${HOST}\r\nConnection: close\r\n\r\n`)); let t = ''; s.on('data', (b) => { t += b; }); s.on('close', () => done(t)); }); ok(/^HTTP\/1.1 40[04]/.test(r) && !/scrypt|"private"/.test(r), 'no way out of the folders, no lists: ' + p, r.slice(0, 60)); }
  const js = await ask('/assets/apps/detailcraft/dev/detailcraft.js'); ok(js.status === 200 && /javascript/.test(js.headers['content-type']) && (await ask('/assets/apps/detailcraft/dev/detailcraft.js', { headers: { 'If-None-Match': js.headers.etag } })).status === 304, 'the program itself, read once');
  // sizes
  ok((await post('/api/login', { name: 'x'.repeat(70000), password: 'x' })).status === 413, 'a body that is too large'); ok((await post('/api/login', 'nonsense')).status === 400 && (await post('/api/login', '[1]')).status === 400 && (await post('/api/login', { name: { a: 1 }, password: 5 })).status === 401, 'bodies that are none');
  ok((await ask('/api/login', { headers: { Origin: ORIGIN } })).status === 405 && (await post('/api/nothing', {}, B)).status === 404 && (await ask('/x', { method: 'DELETE' })).status === 405, 'methods and names nobody has');
}
// first sign-in
const E1 = await signIn('eva', PW[2]);
{
  ok(E1.r.j.user.mustChange && (await ask('/api/projects', { as: E1 })).j.error === 'change', 'who has a first password chooses his own before anything else');
  ok((await post('/api/password', { old: PW[2], password: PW[2] }, E1)).j.error === 'same' && (await post('/api/password', { old: 'x', password: 'another made up one' }, E1)).j.error === 'wrong' && (await post('/api/password', { old: PW[2], password: 'another made up one' }, E1)).status === 200 && (await ask('/api/projects', { as: E1 })).j.projects.length === 0, 'and then goes on');
}

// ---- projects and rights
const file = (() => { const m = new Model(starterState('Shed')); m.change('b', (tx) => { for (let i = 0; i < 4; i++) tx.addMember({ type: 'beam', profile: 'W16X31', material: 'A992', position: 'middle', rotation: 0, start: [0, i * 1000, 4000], end: [6000, i * 1000, 4000], phase: i < 2 ? 1 : 2 }); }); return m.toJSON(); })();
const mk = await post('/api/projects', JSON.stringify({ name: 'Bodega <b>1</b>' }) + '\n' + file, B), P = mk.j.id;
{
  ok(/^[0-9a-f]{16}$/.test(P), 'a project from a file', mk.j); ok((await post('/api/projects', JSON.stringify({ name: 'x' }) + '\n{"format":"other"}', B)).status === 400 && projects.list().length === 1 && fs.readdirSync(path.join(DIR, 'projects')).length === 1, 'a file that is no model leaves nothing behind');
  ok((await post('/api/projects', JSON.stringify({ name: 'Mine' }) + '\n', D)).status === 403, 'only an administrator makes one'); ok((await post('/api/projects', JSON.stringify({ name: 'bodega <B>1</b>' }) + '\n', B)).j.error === 'taken', 'names once');
  ok((await ask('/api/p/' + P, { as: D })).status === 404 && (await ask('/api/projects', { as: D })).j.projects.length === 0 && (await ask('/p/' + P, { as: D })).status === 303, 'who is not on the list does not learn that it is there');
  ok((await post(`/api/p/${P}/people`, { user: dan.id, rights: { rights: ['detail', 'god'], phases: null } }, D)).status === 404 && (await post(`/api/p/${P}/people`, { user: dan.id, rights: { rights: ['detail', 'god'], phases: null } }, B)).status === 200, 'rights given');
  ok(JSON.stringify((await ask('/api/projects', { as: D })).j.projects[0].rights) === '["detail"]' && (await ask('/api/users', { as: D })).status === 403 && (await ask('/api/state', { as: D })).status === 403 && (await ask(`/api/p/${P}/people`, { as: D })).status === 403 && (await post(`/api/p/${P}/back`, { q: 0 }, D)).status === 403 && (await post(`/api/p/${P}/remove`, { name: 'x' }, D)).status === 403 && (await post(`/api/p/${P}/name`, { name: 'x' }, D)).status === 403, 'and no more than those');
  const page = await ask('/p/' + P, { as: D }); ok(page.status === 200 && page.text.includes('dc-central') && page.text.includes('Bodega &lt;b&gt;1&lt;/b&gt;') && !page.text.includes('<b>1</b>') && !page.text.includes(D.token) && !page.text.includes(D.cookie), 'the page of the project, its name as text, no secret in it');
  const n = [...page.text.matchAll(/<script(?![^>]*src)([^>]*)>/g)].filter((m) => !/application\/json/.test(m[1])).length; ok(hashes(page.text).length === n && hashes(page.text).every((h) => page.headers['content-security-policy'].includes(h)) && !/script-src[^;]*unsafe-inline/.test(page.headers['content-security-policy']), 'only its own scripts run');
  const f = await ask(`/api/p/${P}/file/now`, { as: D }); ok(f.status === 200 && JSON.parse(f.text).members.length === 4 && /attachment/.test(f.headers['content-disposition']) && !/[\r\n<]/.test(f.headers['content-disposition']), 'the model as a file', f.headers['content-disposition']);
}

// ---- the session over a real line
class WS {   // enough of the browser's
  constructor(url, extra = {}) {
    const u = new URL(url), key = crypto.randomBytes(16).toString('base64'), h = { Host: u.host, Origin: ORIGIN, Upgrade: 'websocket', Connection: 'Upgrade', 'Sec-WebSocket-Version': '13', 'Sec-WebSocket-Key': key, ...extra }; let buf = Buffer.alloc(0), up = false; this.readyState = 0;
    const s = this.s = net.connect(Number(u.port), u.hostname, () => s.write(`GET ${u.pathname + u.search} HTTP/1.1\r\n${Object.entries(h).filter(([, v]) => v !== null).map(([k, v]) => k + ': ' + v).join('\r\n')}\r\n\r\n`));
    s.on('data', (b) => {
      buf = Buffer.concat([buf, b]);
      if (!up) { const i = buf.indexOf('\r\n\r\n'); if (i < 0) return; this.head = buf.toString('latin1', 0, i); buf = buf.subarray(i + 4); if (!this.head.startsWith('HTTP/1.1 101')) { s.destroy(); return; } up = true; this.good = this.head.includes(answerKey(key)); this.readyState = 1; this.onopen?.({}); }
      for (;;) { if (buf.length < 2) return; let n = buf[1], at = 2; if (n === 126) { if (buf.length < 4) return; n = buf.readUInt16BE(2); at = 4; } else if (n === 127) { if (buf.length < 10) return; n = Number(buf.readBigUInt64BE(2)); at = 10; } if (buf.length < at + n) return; const op = buf[0] & 15, d = Buffer.from(buf.subarray(at, at + n)); buf = buf.subarray(at + n); if (op === 2) this.onmessage?.({ data: d.buffer.slice(d.byteOffset, d.byteOffset + d.length) }); if (op === 8) { this.code = d.readUInt16BE(0); s.end(); } if (op === 10) this.pong = d.toString(); }
    });
    s.on('error', () => {}); s.on('close', () => { this.readyState = 3; this.onclose?.({ code: this.code || 1006, reason: '' }); });
  }
  raw(op, d, { mask = true, fin = true, head = null } = {}) { const [h, b] = frame(op, Buffer.from(d)); if (!fin) h[0] &= 0x7f; if (head) head(h); if (mask) { h[1] |= 0x80; const m = crypto.randomBytes(4), x = Buffer.from(b); for (let i = 0; i < x.length; i++) x[i] ^= m[i & 3]; this.s.write(Buffer.concat([h, m, x])); } else this.s.write(Buffer.concat([h, b])); }
  send(d) { this.raw(2, ArrayBuffer.isView(d) ? Buffer.from(d.buffer, d.byteOffset, d.byteLength) : Buffer.from(d)); }
  close() { try { this.raw(8, Buffer.from([3, 232])); } catch { /* it is closed */ } this.s.end(); }
}
const URL_ = `ws://${HOST}/ws/${P}?v=${program().id}`, cookie = (as) => ({ Cookie: 'dc_session=' + as.cookie });
async function person(as, token = as.token, extra = {}) {
  const m = new Model(starterState('own')), live = createLive(() => m), says = [], refused = [];
  let cut = false; function Sock(url) { return new WS(cut ? url.replace(/:\d+/, ':1') : url, { ...cookie(as), ...extra }); }
  const c = new LiveClient({ adapter: live, url: URL_, WebSocket: Sock, name: 'whatever he says', proof: { t: token, away: null } }); c.on('warn', (b) => says.push(b)); c.on('refused', (r) => refused.push(r)); live.bind(c); c.connect(); await until(() => c.status === 'live' || c.final, 6000);
  return { m, live, c, says, refused, cut(on) { cut = on; if (on) c.conn?.t?.close?.(); }, end: () => { c.leave(); live.unbind(); } };
}
{
  const a = await person(B), d = await person(D); ok(a.c.status === 'live' && d.c.status === 'live' && a.m.state.members.length === 4, 'in over a real line', [a.c.status, d.c.status]);
  ok([...a.c.peers.values()].some((p) => p.name === 'dan') && ![...a.c.peers.values()].some((p) => p.name === 'whatever he says'), 'the name is the one he signed in with', [...a.c.peers.values()]);
  d.m.change('Beam', (tx) => tx.updateMember(d.m.state.members[0].id, { profile: 'W18X35' })); ok(await until(() => a.m.state.members[0].profile === 'W18X35'), 'an edit reaches the other');
  ok((await ask(`/api/p/${P}`, { as: B })).j.project.in.sort().join() === 'The boss,dan', 'who is in');
  const v = (await ask(`/api/p/${P}/edits/0`, { as: B })).j.edits; ok(v[0].by === 'dan' && v[0].label === 'Beam', 'who did what', v);
  await post(`/api/p/${P}/people`, { user: dan.id, rights: { rights: [], phases: null } }, B); ok(await until(() => d.c.role === 'viewer'), 'rights taken away reach an open window');
  await post(`/api/p/${P}/people`, { user: dan.id, rights: null }, B); ok(await until(() => d.c.status === 'removed'), 'taken off the list he is out', d.c.status);
  await post(`/api/p/${P}/people`, { user: dan.id, rights: { rights: ['detail'], phases: null } }, B);
  const e = await person(D); await post('/api/logout', {}, { ...D }); ok(await until(() => e.c.status === 'removed'), 'signed out, the open window is out too', e.c.status); Object.assign(D, await signIn('dan', PW[1]));
  const x = await person(D, 'not the token'); ok(x.c.status === 'denied', 'a page of another site that opens a line has not the token', x.c.status);
  const line = async (extra, p = URL_) => { const w = new WS(p, extra); await until(() => w.readyState === 1 || w.readyState === 3); const h = w.head || ''; w.s.destroy(); return Number(h.slice(9, 12)); };
  const no = []; for (const [h, p] of [[{ ...cookie(D), Origin: 'http://evil.test' }], [{ ...cookie(D), Origin: null }], [{}], [cookie(E1)], [cookie(D), `ws://${HOST}/ws/../users.json`], [{ ...cookie(D), 'Sec-WebSocket-Key': 'short' }], [{ ...cookie(D), 'Sec-WebSocket-Version': '8' }]]) no.push(await line(h, p));
  ok(no.join() === '401,401,401,404,403,400,400', 'lines that are not opened', no);
  // frames nobody's browser sends
  const bad = async (name, f, code) => { const w = new WS(URL_, cookie(D)); await until(() => w.readyState === 1); f(w); await until(() => w.readyState === 3, 4000); ok(w.code === code, name, w.code); };
  await bad('an unmasked frame', (w) => w.raw(2, 'x', { mask: false }), 1002); await bad('a text message', (w) => w.raw(1, 'hello'), 1003); await bad('a frame that says it is huge', (w) => w.raw(2, 'x', { head: (h) => { h[1] = 126; } }), undefined).catch(() => {});
  await bad('a message over the limit', (w) => { const h = Buffer.alloc(14); h[0] = 0x82; h[1] = 0xff; h.writeBigUInt64BE(2n ** 40n, 2); w.s.write(h); }, 1009); await bad('bytes that are no message', (w) => w.raw(2, Buffer.from([0xc1, 0xff, 0x00])), 1002); await bad('a piece of nothing', (w) => w.raw(0, 'x'), 1002);
  const w = new WS(URL_, cookie(D)); await until(() => w.readyState === 1); w.raw(9, 'hi'); ok(w.good && await until(() => w.pong === 'hi'), 'a ping is answered'); w.close();
  const k = await person(D), h = pack({ t: 'hello', b: { v: 1 } }); void h; k.c.conn.t.send(new Uint8Array(pack({ t: 'edit', n: 50, b: { label: 'x', ops: [{ o: 'put', path: ['__proto__', 'a'], v: 1 }], touched: [{ k: { a: 1 }, m: 'p', r: 5 }] } }))); await wait(300); ok(k.c.status === 'live' && a.c.status === 'live' && ({}).a === undefined, 'an edit made to do harm harms nobody');
  // a picture's text through the side door
  ok((await post(`/api/p/${P}/text/cc53-00000000000000`, 'x', D)).j.ok === false && (await ask(`/api/p/${P}/text/cc53-00000000000000`, { as: D })).status === 404 && (await ask(`/api/p/${P}/text/..%2fusers.json`, { as: D })).status === 404, 'texts nobody asked for are not taken');
  // versions, back, copy
  ok((await post(`/api/p/${P}/keep`, { label: 'As sent\u0000<i>' }, D)).status === 200, 'a version with a name'); const q = (await ask(`/api/p/${P}`, { as: D })).j; ok(q.versions[0].label === 'As sent <i>', 'its name as text', q.versions[0]);
  a.m.change('More', (tx) => tx.addMember({ type: 'beam', profile: 'W16X31', material: 'A992', position: 'middle', rotation: 0, start: [0, 9000, 0], end: [6000, 9000, 0], phase: 1 })); await until(() => k.m.state.members.length === 5);
  ok((await post(`/api/p/${P}/back`, { q: q.versions[0].q }, B)).status === 200 && await until(() => a.m.state.members.length === 4 && k.m.state.members.length === 4 && a.c.status === 'live'), 'back to it, in every window', [a.m.state.members.length, a.c.status]);
  const cp = await post(`/api/p/${P}/copy`, {}, D), j = JSON.parse(cp.text); ok(j.copyOf.project === P, 'a copy to take away'); j.members[1].profile = 'W21X44';
  const pl = (await post(`/api/p/${P}/plan`, JSON.stringify({}) + '\n' + JSON.stringify(j), D)).j; ok(pl.things === 1 && !pl.clashes.length, 'brought back: what it changes', pl); ok((await post(`/api/p/${P}/join`, { id: pl.id, q: pl.q }, B)).j.error === 'plan' && (await post(`/api/p/${P}/join`, { id: pl.id, q: pl.q, take: {} }, D)).j.done && await until(() => a.m.state.members[1].profile === 'W21X44'), 'joined, by who asked for it');
  ok((await post(`/api/p/${P}/plan`, '{}\nnot a model', D)).j.error === 'not-model', 'a file that is no model is said to be none');
  // who manages in some phases only
  { const was = projects.get(P).people[dan.id], X = await users.add({ name: 'tom.mora', password: PW[1], mustChange: false }), people = (rights) => post(`/api/p/${P}/people`, { user: X.id, rights }, D), first = (await ask(`/api/p/${P}`, { as: D })).j.versions[1].q;
    projects.setPeople(P, dan.id, { rights: ['detail', 'manage'], phases: [2] });
    ok((await people({ rights: ['detail'], phases: null })).j.error === 'phases' && (await people({ rights: ['detail'], phases: [1, 2] })).j.error === 'phases' && !projects.get(P).people[X.id] && (await people({ rights: ['detail'], phases: [2] })).status === 200, 'gives no more than his own phases');
    ok((await post(`/api/p/${P}/back`, { q: first }, D)).j.error === 'phases' && (await post(`/api/p/${P}/letgo`, { q: first }, D)).j.error === 'phases', 'and does not take the whole project back');
    projects.setPeople(P, dan.id, { rights: ['detail', 'manage'], phases: null }); ok((await post(`/api/p/${P}/back`, { q: first, all: true }, D)).j.right === 'issue', 'the production and the issues go back only by who may change them'); ok((await post(`/api/p/${P}/letgo`, { q: q.versions[0].q }, D)).status === 200 && !(await ask(`/api/p/${P}`, { as: D })).j.versions.find((v) => v.q === q.versions[0].q)?.kept, 'a version is let go'); projects.setPeople(P, X.id, null); projects.setPeople(P, dan.id, was); users.change(X.id, { off: true }); }
  // copies
  ok((await post('/api/copy-now', {}, D)).status === 403); const c1 = await post('/api/copy-now', {}, B); ok(c1.status === 200 && !c1.j.missing.length, 'a copy of everything while people work', c1.j); await copies.make(); await copies.make(); const l = copies.list(); ok(l.length === 2 && fs.readdirSync(copies.to).length === 2, 'the oldest go', l.map((x) => x.name));
  const from = path.join(copies.to, l[0].name), P2 = new Projects(from, { strings }), info = await P2.ask(P, 'info'); ok(info.members === 4 && new Users(from).list().length === 4 && P2.whoIn(new Users(from).byName('dan'), P2.get(P)).rights[0] === 'detail', 'a server can be started on a copy as it is', info); await P2.stop();
  const st = (await ask('/api/state', { as: B })).j; ok(st.projects[0].bytes > 1000 && st.disk && st.copies.list.length === 2 && st.projects[0].in.length === 2 && !JSON.stringify(st).includes('scrypt'), 'the state');
  // a thread that dies
  const room = projects.rooms.get(P); const n = a.c.q; await room.w.terminate(); ok(await until(() => a.c.status === 'live' && projects.rooms.get(P) && projects.rooms.get(P) !== room, 9000) && a.c.q === n, 'when the thread of a project dies it opens again as it was', [a.c.status, a.c.q, n]);
  // the line is lost: go on, undo, and come back
  const same = (x) => x.m.toJSON().replace(/"seq": ?\d+/, '');
  {
    const id = (i) => a.m.state.members[i].id, prof = (x, i) => x.m.member(id(i)).profile, u = offlineUndo(k.m, k.c, () => k.c.status !== 'live'), set = (i, p) => k.m.change('P' + p, (tx) => tx.updateMember(id(i), { profile: p })), w0 = prof(k, 3);
    const gone = Date.now(), q0 = k.c.q; k.cut(true); ok(await until(() => k.c.status !== 'live'), 'the line is lost', k.c.status); u.gone();
    set(0, 'W12X26'); set(2, 'W12X35'); set(3, 'W12X40'); ok(k.c.pending.length === 3 && k.m.canUndo && k.m.undo() === 'PW12X40' && prof(k, 3) === w0 && k.m.canRedo && k.m.redo() === 'PW12X40' && prof(k, 3) === 'W12X40' && k.m.undo() && k.c.pending.length === 2, 'undo and redo without the server', [k.c.pending.length, prof(k, 3)]);
    // kept in the browser, and found by the next window only when this one is gone
    const all = new Map(), box = { list: async () => [...all.values()], put: async (r) => { all.set(r.id, structuredClone(r)); }, drop: async (x) => { all.delete(x); } }, flag = new Map(), flags = { getItem: (x) => flag.get(x) ?? null, setItem: (x, v) => flag.set(x, v), removeItem: (x) => flag.delete(x) }; let now = 1e12;
    const who = { project: P, user: dan.id }, opt = { now: () => now, wait: (f) => f(), flags }, K = new Kept(box, who, opt), K2 = new Kept(box, who, opt); K.note(k.c, () => 'the model'); await K.job; const r = [...all.values()][0];
    ok(r.pending.length === 2 && r.copy === 'the model' && !JSON.stringify(r).includes(D.cookie), 'what waits is kept'); ok((await K2.left()).length === 0, 'an open window keeps its own'); now += 20e3; ok((await K2.left()).length === 1 && (await new Kept(box, { ...who, user: eva.id }, opt).left()).length === 0 && (await new Kept(box, { ...who, project: 'x' }, opt).left()).length === 0, 'one that is gone leaves it to the same person, in the same project');
    now -= 20e3; K.closing(); ok((await K2.left()).length === 1, 'closed on purpose, at once'); K2.take(r); ok(flag.size === 0 && (await K2.left()).length === 0, 'and only once');
    const bad = new Kept({ ...box, put: async () => { throw new Error('full'); } }, who, opt), say = console.warn; console.warn = () => {}; bad.note(k.c); await bad.job; console.warn = say; ok(bad.failed, 'a browser that can keep nothing says so');
    // meanwhile somebody changes one of the two
    a.m.change('Other', (tx) => tx.updateMember(id(2), { profile: 'W16X40' })); await until(() => !a.c.pending.length); const n0 = k.refused.length; k.c.o.proof.away = { q: q0, n: k.c.n }; await wait(Math.max(0, 8500 - (Date.now() - gone))); k.cut(false);
    ok(await until(() => k.c.status === 'live' && !k.c.pending.length, 20000), 'back again', [k.c.status, k.c.pending.length]); u.back(); ok(await until(() => prof(a, 0) === 'W12X26' && prof(k, 2) === 'W16X40' && k.refused.length === n0 + 1) && prof(a, 2) === 'W16X40' && same(k) === same(a), 'what does not clash goes in, what does is put back, and both see the same', [prof(a, 0), prof(k, 2), k.refused.length - n0]);
    const w = k.says.filter((x) => x.dc === 'why').at(-1); ok(w?.code === 'changed' && whyText(w, 'PW12X35').includes('The boss changed the same thing'), 'with who did it', w); K.note(k.c); await K.job; ok(all.size === 0, 'and nothing is left in the browser');
  }
  a.end(); k.end(); ok(await until(() => !projects.rooms.size, 9000), 'a project nobody is in is closed after a while');
  ok(!log.some((s) => PW.some((p) => s.includes(p)) || s.includes(B.cookie) || s.includes(B.token)), 'no password and no secret in the log'); ok(log.some((s) => /dan signed in from 127/.test(s)) && !log.some((s) => /^error/.test(s)), 'and what is there', log.filter((s) => /error|trouble/i.test(s)).slice(0, 3));
  ok((await post(`/api/p/${P}/remove`, { name: 'Bodega <b>1</b>' }, B)).status === 200 && fs.readdirSync(path.join(DIR, 'removed')).length === 1 && !(await ask('/api/projects', { as: B })).j.projects.length, 'a project taken off is put aside, not deleted');
}
web.close(); await projects.stop();

// ---- its words
{
  ok(pickLang('', 'es-NI,es;q=0.9,en;q=0.8') === 'es-MX' && pickLang('', 'es-ES') === 'es-ES' && pickLang('xx', 'xx') === 'en' && pickLang('de', 'es') === 'de', 'the language of who opens it');
  const es = appPage('es-MX', {}, 'x'); ok(es.includes('lang="es-MX"') && /data-act="save"[^>]*title="Guardar el modelo/.test(es) && es.length > 5e5, 'the page in Spanish without PHP');
  const left = [...es.matchAll(/data-act="[^"]*"[^>]*title="([^"]*)"/g)].map((m) => m[1]).filter((s) => /\b(the|and|with|of)\b/i.test(s)); ok(!left.length, 'its buttons are all in Spanish', left.slice(0, 5));
  const evil = translate('<p title="Open">Open</p><script>Open</script>', { a: 'Open' }, { a: '"><img src=x onerror=1>' }); ok(!evil.includes('<img') && evil.includes('<script>Open</script>'), 'a text of a language file stays text');
  for (const l of ['es-MX', 'es-ES']) { const s = JSON.parse(fs.readFileSync(path.join(HERE, 'app/lang', l + '.json'), 'utf8')), en = strings('en'); const no = Object.keys(en).filter((k) => k.startsWith('central.') && (!s[k] || (JSON.stringify(en[k]).match(/\{\w+\}/g) || []).some((f) => !JSON.stringify(s[k]).includes(f)))); ok(!no.length, 'every word of the server in ' + l, no); }
}

// ---- the command
{
  const D2 = path.join(DIR, 'cli'), port = await freePort(), cmd = (args, input = '') => new Promise((r) => { const p = spawn(process.execPath, ['--disable-warning=MODULE_TYPELESS_PACKAGE_JSON', path.join(HERE, 'server/detailcraft-server.mjs'), ...args, '--data', D2, '--lang', 'en'], { env: { ...process.env, DETAILCRAFT_QUIET: '1' } }); let t = ''; p.stdout.on('data', (b) => { t += b; p.seen = t; }); p.stderr.on('data', (b) => { t += b; }); p.stdin.on('error', () => {}); p.stdin.end(input); p.on('close', (code) => r({ code, t })); cmd.last = p; });
  const { lackingVendor } = await srv('vendor.mjs');
  ok(/not running/.test((await cmd(['state'])).t) && /8210|localhost/.test((await cmd(['help'])).t + addresses(config).join()), 'the state of a server that is off');
  let r = await cmd(['port', String(port)]); ok(r.t.includes('http://localhost:' + port) && r.code === 0, 'the port', r); r = await cmd(['port', 'x']); ok(r.code === 1, 'a port that is none');
  r = await cmd(['open', 'taller.lan']); ok(/NOT encrypted/.test(r.t) && r.t.includes('http://taller.lan:' + port), 'opened to the network it says what that means', r.t); r = await cmd(['open', '../x']); ok(r.code === 1, 'a name that is none'); r = await cmd(['close']); ok(/Only this computer/.test(r.t), 'and closed again');
  r = await cmd(['https', 'a', 'b']); ok(r.code === 1 && /cannot be used/.test(r.t), 'a certificate that is not there', r.t);
  r = await cmd(['admin', 'chief'], 'short\nshort\n'); ok(r.code === 1 && /at least 10/.test(r.t), 'a weak password', r); r = await cmd(['admin', 'chief'], PW[0] + '\n' + PW[0] + '\n'); ok(r.code === 0 && /chief is an administrator/.test(r.t) && !r.t.includes(PW[0]), 'the first administrator', r);
  if (lackingVendor(HERE).length) { r = await cmd(['start']); ok(/fetch-vendor/.test(r.t), 'without its libraries it says what to do'); }
  else {
    const run = cmd(['start']), p = cmd.last; ok(await until(() => /running\. Open/.test(p.seen || ''), 9000), 'it starts', p.seen); const up = await new Promise((r) => http.get({ host: '127.0.0.1', port, path: '/' }, (s) => { s.resume(); r(s.statusCode); }).on('error', () => r(0))); ok(up === 200, 'and answers', up);
    ok(/already running/.test((await cmd(['start'])).t) && /Stop the server first/.test((await cmd(['close'])).t) && /The server is running/.test((await cmd(['state'])).t), 'once only, and changed only when it is off'); r = await cmd(['stop']); ok(/Stopped/.test(r.t) && (await run).code === 0 && !fs.existsSync(path.join(D2, 'run.json')), 'one command stops it', r.t);
  }
}
fs.rmSync(DIR, { recursive: true, force: true });
console.log(`${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
