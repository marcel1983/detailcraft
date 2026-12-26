#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * detailcraft-server.mjs — the shop's own server for DetailCraft models: one plain command. Node only; help topic "The shop's server" (app/help/shop-server.md).
 *
 *   node server/detailcraft-server.mjs start            runs until `stop` or Ctrl+C; the first time it asks for the first administrator
 *   node server/detailcraft-server.mjs stop | state
 *   node server/detailcraft-server.mjs open [name …]    from now on other computers may open it (by these names too) · close: only this computer
 *   node server/detailcraft-server.mjs https <certificate file> <key file> | https off
 *   node server/detailcraft-server.mjs port <number>
 *   node server/detailcraft-server.mjs from private | from <network …>    which private networks are let in · inside <network …> | none: addresses of the internet the shop uses in its own network · behind <address …> | none: programs that may pass requests on (door.mjs)
 *   node server/detailcraft-server.mjs check            how it stands towards the outside, and what to do (check.mjs); it changes nothing
 *   node server/detailcraft-server.mjs copies <folder> [how many]      where the automatic copies go
 *   node server/detailcraft-server.mjs admin <name> | password <name>  an administrator, or a new password, typed here
 *   … --data <folder>   where everything is kept (else detailcraft-server in your own folder)      … --lang es-MX
 * The words are in app/lang (central.cli.*). What it prints about people is a name and an address, never a password.
 */
import fs from 'node:fs';
import path from 'node:path';
import tls from 'node:tls';
import readline from 'node:readline';
import { Writable } from 'node:stream';
import * as I18n from '../app/i18n.js';
import { ROOT, strings, pickLang } from './page.mjs';
import { dataDir, loadConfig, saveConfig, addresses, isLocal, NAME, takeLock, running, askStop, wantsStop } from './config.mjs';
import { makeDir, room } from './disk.mjs';
import { Users, PASSWORD_MIN } from './users.mjs';
import { Projects } from './projects.mjs';
import { Copies } from './copies.mjs';
import { makeWeb } from './web.mjs';
import { Acts } from './acts.mjs';
import { lackingVendor } from './vendor.mjs';
import { sortNets, ip, network, isPrivate, within, LARGEST, PRIVATE } from './door.mjs';
import { look, text, asStarted, outerNames } from './check.mjs';

const args = process.argv.slice(2), option = (name) => { const i = args.indexOf(name); return i < 0 ? null : args.splice(i, 2)[1] || ''; };
const given = option('--data'), asked = option('--lang'), env = (process.env.LC_ALL || process.env.LC_MESSAGES || process.env.LANG || Intl.DateTimeFormat().resolvedOptions().locale || '').split('.')[0].replace('_', '-');
const lang = pickLang(asked, env === 'C' || env === 'POSIX' ? '' : env);
I18n.init({ locale: lang, chain: [lang, 'en'], strings: strings(lang) });
const t = I18n.t, out = (s) => console.log(s), stop = (s, code = 1) => { console.error(s); process.exitCode = code; };
const [cmd = 'help', ...rest] = args, dir = dataDir(given);
const megabytes = (n) => (n >= 1e9 ? (n / 1e9).toFixed(1) + ' GB' : Math.max(0.1, n / 1e6).toFixed(1) + ' MB');

/** Asks here; a password is not shown. Without a terminal, the lines come from what is sent in. */
let lines = null;
async function ask(question, hidden = false) {
  if (!process.stdin.isTTY) { if (!lines) { let all = ''; for await (const b of process.stdin) all += b; lines = all.split(/\r?\n/); } return lines.shift() ?? ''; }
  process.stdout.write(question + ' ');
  const rl = readline.createInterface({ input: process.stdin, output: new Writable({ write: (b, e, cb) => { if (!hidden) process.stdout.write(b); cb(); } }), terminal: true });
  return new Promise((ok) => { rl.on('SIGINT', () => { process.stdout.write('\n'); process.exit(1); }); rl.question('', (a) => { rl.close(); if (hidden) process.stdout.write('\n'); ok(a); }); });
}
async function newPassword() {
  for (let i = 0; i < 5; i++) {
    const a = await ask(t('central.cli.password', { n: PASSWORD_MIN }), true);
    if (!Users.goodPassword(a)) { out(t('central.err.password', { n: PASSWORD_MIN })); if (!process.stdin.isTTY) return null; continue; }
    if (a !== await ask(t('central.cli.password-again'), true)) { out(t('central.err.twice')); if (!process.stdin.isTTY) return null; continue; }
    return a;
  }
  return null;
}
async function makeAdmin(users, name) {
  const n = name || await ask(t('central.cli.admin-name')), was = users.byName(n), p = await newPassword();
  if (p === null) return false;
  try { if (was) { users.change(was.id, { admin: true, off: false }); await users.setPassword(was.id, p); } else await users.add({ name: n, admin: true, password: p, mustChange: false }); }
  catch (e) { out(t('central.err.' + (I18n.has('central.err.' + e.code) ? e.code : 'failed'), { n: PASSWORD_MIN })); return false; }
  byHand({ k: was ? 'user' : 'useradd', name: users.byName(n).name, ...(was ? { what: ['admin', 'password'] } : { admin: true }) });
  out(t('central.cli.admin-made', { name: users.byName(n).name }));
  return true;
}
/** Done on this computer, by nobody who signed in: in the list of what was done on the server (acts.mjs). */
const byHand = (act) => new Acts({ dir, say: (s) => out(s) }).after(null, { u: '', by: '', ...act });
/** What is changed by hand here is read when it starts. */
const notWhileOn = () => { const r = running(dir); if (r) stop(t('central.cli.stop-first')); return !r; };
const change = (f) => { if (!notWhileOn()) return; makeDir(dir); const c = loadConfig(dir); f(c); saveConfig(dir, c); };

/** Whom it lets in, said wherever it opens. */
const lets = (c) => { if (!isLocal(c.host)) out(t(c.from ? 'central.cli.lets-some' : 'central.cli.lets-private', { list: (c.from || []).concat(c.inside || []).join(', ') || '—' })); };
const when = (ms) => new Date(ms).toLocaleString(lang);
/** The lines of `check`. What the running server refused since its start, and what it holds from then on, is in run.json. */
function rows(c) { const r = running(dir); return look({ dir, config: c, people: new Users(dir).list(), copies: new Copies(dir, { list: () => [] }, c.copies).list(), refused: r?.shut || [], run: r && (r.as || {}) }).map((r) => ({ ...r, ...text(r, t, when) })); }
/** Of those, what can shut somebody out who came in before. */
const toldAtStart = (c) => rows(c).filter((r) => ['own-public', 'name-public', 'from-none', 'from-not-own', 'wrong'].includes(r.k));
/** from, inside, behind: said anew, or (without anything) shown as they are. */
function nets(kind, off) {
  const c0 = loadConfig(dir), show = (c) => (c[kind]?.length || (kind === 'from' && c.from) ? c[kind].join(' ') || '—' : off), asked = rest.join(' ').split(/[\s,]+/).filter(Boolean);
  if (!asked.length) { out(`${kind}: ${show(c0)}`); return out(t('central.cli.' + kind + '-how', { list: PRIVATE.map((N) => N.text).join(', ') })); }
  if (asked.includes(off)) { if (asked.length > 1) return stop(t('central.cli.net-alone', { word: off })); return change((c) => { delete c[kind]; out(`${kind}: ${off}`); out(t('central.cli.next-start')); }); }
  const { good, bad } = sortNets(asked, kind), least = (N) => N.bits < LARGEST[N.v];
  if (asked.length > 50) return stop(t('central.cli.net-many'));
  for (const b of bad) { const N = network(b); return stop(!N ? t('central.cli.net-bad', { name: b }) : kind === 'from' ? t('central.cli.from-public', { name: b }) : kind === 'inside' && PRIVATE.some((P) => within(N, P)) ? t('central.cli.inside-private', { name: b }) : kind === 'inside' && least(N) ? t('central.cli.inside-wide', { name: b }) : t('central.cli.net-bad', { name: b })); }
  if (kind === 'behind') { const lost = good.map(ip).find((a) => !isPrivate(a) && !(c0.inside || []).some((N) => within(a, network(N)))); if (lost) return stop(t('central.cli.behind-public', { name: lost.text })); }
  change((c) => { c[kind] = good; out(`${kind}: ${good.join(' ')}`); if (kind === 'from') for (const r of toldAtStart(c)) if (r.k === 'from-not-own') out(r.say + ' ' + r.todo); if (kind !== 'from') out(t('central.cli.' + kind + '-said')); out(t('central.cli.next-start')); });
}

function logger() {
  const file = path.join(dir, 'server.log');
  return (s) => { const l = `${new Date().toISOString()} ${String(s).replace(/[\p{C}]/gu, ' ').slice(0, 3000)}`; try { if (fs.existsSync(file) && fs.statSync(file).size > 5e6) fs.renameSync(file, file + '.1'); fs.appendFileSync(file, l + '\n', { mode: 0o600 }); } catch { /* a full disk: the line is on the screen */ } if (process.env.DETAILCRAFT_QUIET !== '1') console.log(l); };
}

async function start() {
  const lacking = lackingVendor(ROOT);
  if (lacking.length) return stop(t('central.cli.vendor', { list: lacking.join(', ') }));
  makeDir(dir);
  const config = loadConfig(dir), users = new Users(dir);
  if (running(dir)) return stop(t('central.cli.running', { at: addresses(config)[0] }));
  if (!users.list().some((u) => u.admin && !u.off)) { out(t('central.cli.first')); if (!(await makeAdmin(users, ''))) return stop(t('central.cli.no-admin')); }
  let pem = null; if (config.cert) { try { pem = { cert: fs.readFileSync(config.cert), key: fs.readFileSync(config.key) }; tls.createSecureContext(pem); } catch (e) { return stop(t('central.cli.cert-bad', { why: e.message })); } }
  let lock, web = null; const as = asStarted(dir, config, pem?.cert);
  try { lock = takeLock(dir, { port: config.port, as, get shut() { return web?.door.refused() || []; } }); } catch { return stop(t('central.cli.running', { at: addresses(config)[0] })); }
  const say = logger(), projects = new Projects(dir, { strings, say }), copies = new Copies(dir, projects, config.copies, say); web = makeWeb({ config, dir, users, projects, copies, say, pem, run: as });
  try { await new Promise((ok, bad) => { web.server.once('error', bad); web.server.listen(config.port, config.host, ok); }); }
  catch (e) { lock.free(); web.close(); await projects.stop(); return stop(e.code === 'EADDRINUSE' ? t('central.cli.port-taken', { port: config.port }) : e.code === 'EACCES' ? t('central.cli.port-low', { port: config.port }) : String(e.message)); }
  web.server.on('error', (e) => say('error: ' + e));
  say('started');
  out(t('central.cli.started')); for (const a of addresses(config)) out('  ' + a);
  out(t(isLocal(config.host) ? 'central.cli.only-here' : config.cert ? 'central.cli.open-https' : 'central.cli.open-http'));
  lets(config); for (const r of toldAtStart(config)) out(t('central.check.' + (r.is === 'bad' ? 'bad' : 'see')) + ': ' + r.say + (r.todo ? ' ' + r.todo : ''));
  out(t('central.cli.kept', { dir })); out(t('central.cli.how-stop'));
  const tick = setInterval(() => { copies.tick(); }, 60e3), first = setTimeout(() => copies.tick(), 5e3);
  let ending = false;
  const end = async () => {
    if (ending) return; ending = true;
    clearInterval(tick); clearInterval(look); clearTimeout(first);
    out(t('central.cli.stopping')); web.close();
    if (copies.busy) await copies.busy.catch(() => {});
    await projects.stop(); say('stopped'); lock.free(); process.exit(0);
  };
  const look = setInterval(() => { if (wantsStop(dir)) void end(); }, 1000);
  process.on('SIGINT', end); process.on('SIGTERM', end); process.on('SIGHUP', end);
  process.on('unhandledRejection', (e) => say('error: ' + (e?.stack || e)));
  process.on('uncaughtException', (e) => { say('error: ' + (e?.stack || e)); });
}

const DO = {
  start,
  async stop() {
    if (!running(dir)) return out(t('central.cli.not-running'));
    askStop(dir); out(t('central.cli.stopping'));
    for (let i = 0; i < 180; i++) { await new Promise((r) => setTimeout(r, 250)); if (!running(dir)) return out(t('central.cli.stopped')); }
    stop(t('central.cli.not-stopping'));
  },
  async state() {
    const c = loadConfig(dir), r = running(dir), d = fs.existsSync(dir) ? room(dir) : null, k = new Copies(dir, { list: () => [] }, c.copies).list();
    out(t(r ? 'central.cli.is-on' : 'central.cli.is-off')); for (const a of addresses(c)) out('  ' + a);
    out(t(isLocal(c.host) ? 'central.cli.only-here' : c.cert ? 'central.cli.open-https' : 'central.cli.open-http'));
    out(t('central.cli.kept', { dir })); if (d) out(t('central.cli.free', { size: megabytes(d.free) }));
    out(k.length ? t('central.cli.last-copy', { at: new Date(k[0].at).toLocaleString(lang), dir: c.copies.dir }) : t('central.cli.no-copy', { dir: c.copies.dir }));
  },
  open() {
    for (const n of rest) { if (!NAME.test(n)) return stop(t('central.cli.bad-name', { name: n })); const a = ip(n); if (a && !isPrivate(a) && !(loadConfig(dir).inside || []).some((N) => within(a, network(N)))) return stop(t('central.cli.open-public', { name: n })); }
    change((c) => { c.host = '0.0.0.0'; c.names = [...new Set([...c.names, ...rest])]; out(t(c.cert ? 'central.cli.open-https' : 'central.cli.open-http')); for (const a of addresses(c)) out('  ' + a); lets(c); const far = outerNames(rest); if (far.length) out(t('central.check.name-outer', { list: far.join(', ') }) + ' ' + t('central.check.name-outer.do')); out(t('central.cli.next-start')); }); },
  from() { nets('from', 'private'); }, inside() { nets('inside', 'none'); }, behind() { nets('behind', 'none'); },
  check() { for (const r of rows(loadConfig(dir))) out(`${t('central.check.' + r.is)}: ${r.say}${r.todo ? '\n    ' + r.todo : ''}`); },
  close() { change((c) => { c.host = '127.0.0.1'; out(t('central.cli.only-here')); out(t('central.cli.next-start')); }); },
  https() {
    if (rest[0] === 'off') return change((c) => { c.cert = c.key = ''; out(t('central.cli.https-off')); out(t('central.cli.next-start')); });
    if (rest.length !== 2) return stop(t('central.cli.https-how'));
    const [cert, key] = rest.map((f) => path.resolve(f));
    try { tls.createSecureContext({ cert: fs.readFileSync(cert), key: fs.readFileSync(key) }); } catch (e) { return stop(t('central.cli.cert-bad', { why: e.message })); }
    change((c) => { c.cert = cert; c.key = key; out(t('central.cli.https-on')); out(t('central.cli.next-start')); });
  },
  port() { const n = Number(rest[0]); if (!Number.isInteger(n) || n < 1 || n > 65535) return stop(t('central.cli.bad-port')); change((c) => { c.port = n; for (const a of addresses(c)) out('  ' + a); out(t('central.cli.next-start')); }); },
  copies() {
    const n = rest[1] === undefined ? null : Number(rest[1]);
    if (!rest[0] || (n !== null && (!Number.isInteger(n) || n < 1 || n > 1000))) return stop(t('central.cli.copies-how'));
    const to = path.resolve(rest[0]); try { makeDir(to); fs.accessSync(to, fs.constants.W_OK); } catch { return stop(t('central.cli.copies-no', { dir: to })); }
    change((c) => { c.copies = { ...c.copies, dir: to, ...(n ? { keep: n } : {}) }; out(t('central.cli.copies-set', { dir: to, n: c.copies.keep })); out(t('central.cli.next-start')); });
  },
  async admin() { if (!notWhileOn()) return; makeDir(dir); if (!(await makeAdmin(new Users(dir), rest.join(' ')))) process.exitCode = 1; },
  async password() { if (!notWhileOn()) return; const users = new Users(dir), u = users.byName(rest.join(' ')); if (!u) return stop(t('central.cli.nobody')); const p = await newPassword(); if (p === null) return void (process.exitCode = 1); await users.setPassword(u.id, p); users.closeAll(u.id); byHand({ k: 'user', name: u.name, what: ['password'] }); out(t('central.cli.password-set', { name: u.name })); },
  help() { out(t('central.cli.help')); },
};
if (process.versions.node.split('.')[0] < 20) stop('Node 20 or later is needed.');
else if (!Object.hasOwn(DO, cmd)) { out(t('central.cli.help')); process.exitCode = 1; }
else await DO[cmd]();
