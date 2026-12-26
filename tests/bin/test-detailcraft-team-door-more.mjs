#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/** The shop's server from outside, second part (server/check.mjs, door.mjs): a certificate that was replaced while the server runs, names that the internet may know, a visitor behind a program that says his
 *  address in its own way, and the words a window shows when it is not let in. Everything is made up; real lines are of this computer only. Run: node bin/test-detailcraft-team-door-more.mjs */
import path from 'node:path';
import fs from 'node:fs';
import os from 'node:os';
import net from 'node:net';
import tls from 'node:tls';
import { spawn } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { madeCert } from '../lib/made-cert.mjs';
const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), HERE = fs.existsSync(path.join(REPO, '..', 'server')) ? path.join(REPO, '..') : path.join(REPO, '..', '..');
const load = (d, f) => import(pathToFileURL(path.join(HERE, d, f)).href);
const C = await load('server', 'check.mjs'), { Door } = await load('server', 'door.mjs'), { loadConfig } = await load('server', 'config.mjs'), { strings } = await load('server', 'page.mjs'), { Users } = await load('server', 'users.mjs'), { Projects } = await load('server', 'projects.mjs'), { Copies } = await load('server', 'copies.mjs'), { makeWeb } = await load('server', 'web.mjs');
const I18n = await load('app', 'i18n.js'), Words = await load('app', 'central-words.js'), Res = await load('app', 'reserve-words.js');
let pass = 0, fail = 0; const ok = (c, m, x) => { if (c) pass++; else { fail++; console.log('FAIL ' + m + (x !== undefined ? ' — ' + JSON.stringify(x)?.slice(0, 900) : '')); } };
const DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'dc-door2-')), DAY = 86400e3, now = Date.now(), until = async (f, ms = 20000) => { for (const t = Date.now(); Date.now() - t < ms;) { if (await f()) return true; await new Promise((r) => setTimeout(r, 100)); } return false; };
const freePort = () => new Promise((r) => { const s = net.createServer().listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => r(p)); }); });
const SHOP = { eth0: [{ address: '192.168.1.20', cidr: '192.168.1.20/24', internal: false }] };
const crt = path.join(DIR, 's.crt'), key = path.join(DIR, 's.key'), give = (days, names = ['shop.lan', 'localhost']) => { const x = madeCert(names, now - 400 * DAY, now + days * DAY + 60e3); fs.writeFileSync(crt, x.cert); fs.writeFileSync(key, x.key); };

// ---- the certificate in use, and the one on the disk
{
  const d = path.join(DIR, 'a'); fs.mkdirSync(d); fs.writeFileSync(path.join(d, 'server.json'), JSON.stringify({ host: '0.0.0.0', names: ['shop.lan'], cert: crt, key }));
  give(5); const c = loadConfig(d), run = JSON.parse(JSON.stringify(C.asStarted(d, c))), at = (r = run) => C.look({ dir: d, config: loadConfig(d), ifaces: SHOP, now, run: r }), of = (l) => l.filter((r) => /cert|run-|file-/.test(r.k)).map((r) => r.k + ':' + r.is).join(' ');
  ok(of(at()) === 'cert-soon:see cert-names:good', 'nothing replaced', of(at()));
  give(800); let l = at(); ok(of(l) === 'cert-new:see cert-soon:see cert-names:good' && l.find((r) => r.k === 'cert-soon').n === 5 && l.find((r) => r.k === 'cert-new').to > now + 700 * DAY, 'a new file: the day is that of the one in use', l.filter((r) => /cert/.test(r.k)));
  I18n.init({ strings: strings('en') }); const say = (k) => C.text(l.find((r) => r.k === k), I18n.t, String); ok(/start again|start it again/i.test(say('cert-soon').todo) && !/Get a new one/.test(say('cert-soon').todo) && /still uses/.test(say('cert-new').say), 'it says to start again, not to get another', say('cert-soon'));
  ok(of(at(null)) === 'cert:good cert-names:good', 'not running: the one on the disk', of(at(null)));
  { const r2 = JSON.parse(JSON.stringify(C.asStarted(d, c))); give(-1); ok(of(at(r2)) === 'cert-new-over:bad cert:good cert-names:good', 'replaced by one that is over', of(at(r2))); }
  give(800); const good = fs.readFileSync(crt); give(800); const other = fs.readFileSync(key); fs.writeFileSync(crt, good); ok(of(at(null)).startsWith('cert-unfit:bad'), 'a key of another one', of(at(null))); fs.writeFileSync(key, other); fs.rmSync(crt); ok(of(at()) === 'cert-unread:bad cert-soon:see cert-names:good', 'taken away while it runs', of(at()));
  give(800); ok(of(at({})) === 'run-dark:dark cert:good cert-names:good', 'a running server that says nothing of it: not known', of(at({})));
  const r3 = C.asStarted(d, c); fs.writeFileSync(path.join(d, 'server.json'), JSON.stringify({ ...JSON.parse(fs.readFileSync(path.join(d, 'server.json'), 'utf8')), from: ['10.8.0.0/24'] })); ok(of(at(r3)) === 'file-changed:see cert:good cert-names:good', 'settings changed by hand while it runs', of(at(r3)));
}
// ---- names
{
  const d = path.join(DIR, 'b'); fs.mkdirSync(d); const at = (names, more = {}) => C.look({ dir: d, config: { ...loadConfig(d), host: '0.0.0.0', names, ...more }, ifaces: SHOP, now }), get = (l, k) => l.find((r) => r.k === k);
  let l = at(['mitaller.example.net', 'shop.lan', 'taller']); ok(get(l, 'name-outer')?.is === 'dark' && /mitaller\.example\.net/.test(get(l, 'name-outer').list) && !/shop\.lan|\/taller:/.test(get(l, 'name-outer').list), 'a name the internet may know', get(l, 'name-outer')); ok(!/example/.test(get(l, 'listens')?.list || '') && /shop\.lan/.test(get(l, 'listens').list), 'is not called good', get(l, 'listens'));
  l = at(['203.0.113.7', 'shop.lan']); ok(get(l, 'name-public')?.is === 'bad' && !/203\.0\.113\.7/.test(get(l, 'listens').list), 'nor is an address of the internet by which it does not answer', get(l, 'listens')); ok(/203\.0\.113\.7/.test(get(at(['203.0.113.7'], { inside: ['203.0.113.0/24'] }), 'listens').list), 'unless it is the shop\'s own');
  ok(at(['300.1.1.1', '1.2']).length > 5, 'an odd name stops nothing');
  ok(['taller', 'a.local', 'A.LAN', 'x.home.arpa', 'x.internal'].every(C.isInner) && ['lan.example.net', 'x.dev', 'local.com', 'evil-lan.net', 'x.arpa'].every((n) => !C.isInner(n)), 'endings'); ok(!get(at(['mitaller.example.net'], { host: '127.0.0.1' }), 'name-outer'), 'not when only this computer opens it');
}
// ---- who comes through a program that may pass on
{
  const seen = (h) => { const D = new Door({ behind: ['192.168.1.1'] }, { ifaces: () => SHOP }), a = D.look({ headers: { host: 'shop.lan', ...h }, socket: { remoteAddress: '192.168.1.1' } }); return a ? a.code : D.refused().filter((r) => r.code === 'passed').map((r) => r.by).join(); };
  const V = '203.0.113.51', S = '2001:db8::5';
  for (const [h, v, want] of [['x-forwarded-for', V], ['x-forwarded-for', '10.0.0.1, ' + V], ['x-forwarded-for', V + ':4711'], ['x-real-ip', V], ['cf-connecting-ip', V], ['true-client-ip', V], ['client-ip', V], ['x-client-ip', V], ['x-cluster-client-ip', V], ['x-original-forwarded-for', V], ['forwarded', 'for=' + V], ['forwarded', 'for=10.0.0.1;proto=http, by=10.0.0.2; For="' + V + ':80";proto=https'], ['forwarded', 'for="[' + S + ']:4711"', S], ['x-real-ip', S, S],
    ['forwarded', 'for=unknown', ''], ['forwarded', 'by=' + V, ''], ['x-real-ip', '192.168.1.44', ''], ['x-forwarded-for', V + ', 192.168.1.44', ''], ['x-forwarded-host', V, ''], ['x-forwarded-by', V, ''], ['x-forwarded-server', V, ''], ['via', '1.1 ' + V, ''], ['x-real-ip', '', '']]) ok(seen({ [h]: v }) === (want ?? V), `told: ${h}: ${v}`, seen({ [h]: v }));
  ok(seen({ 'x-forwarded-for': '192.168.1.9', 'x-real-ip': V }) === V, 'one of two');
}
// ---- the words in a window of the program
for (const lang of ['en', 'es-MX', 'es-ES']) {
  I18n.init({ locale: lang, chain: [lang, 'en'], strings: strings(lang) });
  for (const code of ['door-outside', 'door-net', 'door-through', 'door-public']) for (const [f, s] of [[Words.errText, 'a copy'], [Res.resErr, 'a reservation']]) { const x = f?.({ code, more: { error: code, say: '203.0.113.9' } }) || ''; ok(x.includes('203.0.113.9') && !/\{\w+\}/.test(x), `${lang}, ${s}: ${code} names the address`, x); }
  if (Words.errText) ok(Words.errText(new TypeError('x')) === I18n.t('central.err.net') && Words.errText({ code: 'no-such' }) === I18n.t('central.err.failed') && /\b7\b/.test(Words.errText({ code: 'wait', more: { seconds: 7 } })), 'the others as before, with their number');
  for (const k of ['run-dark', 'file-changed', 'name-outer', 'cert-new', 'cert-new-over', 'cert-unfit', 'cert-soon', 'cert-over']) { const x = C.text({ k, is: 'see', list: 'L', n: 2, to: now, file: 'F' }, I18n.t, String); ok(!/\{\w+\}|central\.check|undefined/.test(x.say + x.todo), lang + ': ' + k, x); }
}
// ---- the state page of a running server
{
  give(5); const d = path.join(DIR, 'c'); fs.mkdirSync(d); const port = await freePort(); fs.writeFileSync(path.join(d, 'server.json'), JSON.stringify({ port, cert: crt, key })); const users = new Users(d); await users.add({ name: 'chief', password: 'made up for test 1', admin: true, mustChange: false }); const projects = new Projects(d, { strings }), copies = new Copies(d, projects, loadConfig(d).copies);
  const W = makeWeb({ config: loadConfig(d), dir: d, users, projects, copies }); await new Promise((r) => W.server.listen(port, '127.0.0.1', r)); give(800);
  const https = await import('node:https'), ask = (p, o = {}) => new Promise((r, no) => { const q = https.request({ host: '127.0.0.1', port, path: p, method: o.body ? 'POST' : 'GET', rejectUnauthorized: false, headers: { Host: 'localhost:' + port, Origin: 'https://localhost:' + port, 'Content-Type': 'application/octet-stream', ...o.headers } }, (s) => { let b = ''; s.on('data', (x) => { b += x; }); s.on('end', () => r({ status: s.statusCode, heads: s.headers, j: JSON.parse(b || 'null') })); }); q.on('error', no); q.end(o.body ? JSON.stringify(o.body) : undefined); });
  const a = await ask('/api/login', { body: { name: 'chief', password: 'made up for test 1' } }), got = (await ask('/api/door', { headers: { Cookie: (a.heads['set-cookie'] || []).map((c) => c.split(';')[0]).join('; ') } })), rows = got.j?.rows, row = (k) => rows?.find((r) => r.k === k); ok(row('cert-soon')?.n === 5 && row('cert-new')?.is === 'see' && !row('cert') && !row('file-changed'), 'State tells the one in use from the new one', [a.status, got]); W.close(); await projects.stop();
}
// ---- the command beside the running server
if (!(await load('server', 'vendor.mjs')).lackingVendor(HERE).length) {
  const d = path.join(DIR, 'd'), port = await freePort(), PW = 'made up for test 1\n', cmd = (args, input) => { const p = spawn(process.execPath, [path.join(HERE, 'server', 'detailcraft-server.mjs'), ...args, '--data', d, '--lang', 'en'], { env: { ...process.env, DETAILCRAFT_QUIET: '1' } }); cmd.last = p; p.seen = ''; for (const s of [p.stdout, p.stderr]) s.on('data', (b) => { p.seen += b; }); if (input) p.stdin.end(input); return new Promise((r) => p.on('close', () => r(p.seen))); };
  give(5); await cmd(['admin', 'chief'], PW + PW); await cmd(['port', String(port)]); await cmd(['https', crt, key]); let s = await cmd(['open', 'mitaller.example.net', 'shop.lan']); ok(/internet may know too: mitaller\.example\.net\./.test(s), 'open says it at once', s); const run = cmd(['start']), p = cmd.last; ok(await until(() => /To stop it/.test(p.seen)), 'it starts', p.seen);
  s = await cmd(['check']); ok(/one more day|[45] more days/.test(s) && !/another certificate file/.test(s) && /Cannot be known from here: Names[^\n]*mitaller\.example\.net/.test(s), 'before', s); give(800); s = await cmd(['check']); ok(/still uses the one it started with/.test(s) && /[45] more days/.test(s) && !/Good: It is encrypted/.test(s), 'the file is new, the server is not: no green line', s);
  const served = () => new Promise((r) => { const c = tls.connect({ port, host: '127.0.0.1', rejectUnauthorized: false }, () => { const to = Date.parse(c.getPeerCertificate().valid_to); c.destroy(); r(Math.floor((to - now) / DAY)); }); c.on('error', () => r(null)); }); ok(await served() === 5, 'and so it is', await served());
  await cmd(['stop']); await run; const run2 = cmd(['start']), p2 = cmd.last; await until(() => /To stop it/.test(p2.seen)); s = await cmd(['check']); ok(/Good: It is encrypted/.test(s) && !/still uses/.test(s) && await served() === 800, 'after the next start it is green, and true', s); await cmd(['stop']); await run2;
}
fs.rmSync(DIR, { recursive: true, force: true });
console.log(`${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
