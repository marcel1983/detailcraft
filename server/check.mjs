/* SPDX-License-Identifier: Apache-2.0 */
/**
 * check.mjs — how the server stands towards the outside, line by line (server/): for `detailcraft-server check` and for “From outside” on the state page. It only looks: at this computer's own addresses, at server.json,
 * the certificate, the people, the copies. It calls nobody and writes nothing, and what cannot be seen from here is said to be so.
 *
 *   look({ dir, config, people, copies, refused, ifaces, now, run }) → [{ k, is, do?, … }]    is: 'good' | 'see' (look at this) | 'bad' (put it right now) | 'dark' (cannot be known from here). The words: central.check.<k>, and central.check.<k>.do for
 *        what to do where it is not good (do: that of another line). What a line names is in it as text; times and days are numbers
 *        run: asStarted() of the server that is running now, null when none is: the certificate is then the one it uses, and what was put on the disk since is told apart
 *   asStarted(dir, config, pem) → { conf, cert: { pem, sum } | null }     what a server holds from its start on; it is kept in run.json for the command
 *   text(row, t, when) → { say, todo }             the same in words, for the terminal and the page
 *   lastSignIns(dir) → { by: Map(person → ms), since }      from the list of what was done (acts.mjs); since: how far back it goes
 */
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import tls from 'node:tls';
import { X509Certificate, createHash } from 'node:crypto';
import { ACTS, readLines } from './disk.mjs';
import { addresses, isLocal, loadConfig } from './config.mjs';
import { ip, network, within, isPrivate, ownNets, PRIVATE } from './door.mjs';

const DAY = 86400e3, LONG = 90, SOON = 30;
export function lastSignIns(dir) {
  const by = new Map(); let since = Infinity, names = [];
  try { names = fs.readdirSync(dir).filter((n) => ACTS.test(n)); } catch { /* there is none yet */ }
  for (const n of names) for (const { v } of readLines(path.join(dir, n))) { const t = Date.parse(v?.at); if (!Number.isFinite(t)) continue; since = Math.min(since, t); if (v.k === 'signin' && typeof v.u === 'string') by.set(v.u, Math.max(by.get(v.u) || 0, t)); }
  return { by, since };
}
const sum = (b) => createHash('sha256').update(b).digest('hex'), confOf = (dir) => sum(JSON.stringify(loadConfig(dir)));
export function asStarted(dir, c, pem = c.cert ? fs.readFileSync(c.cert) : null) {
  let x = null; if (pem) { try { x = { pem: new X509Certificate(pem).toString(), sum: sum(pem) }; } catch { x = { pem: '', sum: sum(pem) }; } }
  return { conf: confOf(dir), cert: x };
}
/** A name that only a network of one's own knows: no dot in it, or an ending that is given to nobody on the internet. Any other may lead to the router from everywhere. */
export const isInner = (name) => !name.includes('.') || /\.(?:lan|local|localdomain|localhost|home\.arpa|internal|intranet|home|corp|private|test)$/i.test(name);
export const outerNames = (names) => names.filter((n) => !ip(n) && !isInner(n));
/** The newest time among the server's own files. */
function newest(dir) {
  let t = 0; const see = (p) => { try { t = Math.max(t, fs.statSync(p).mtimeMs); } catch { /* it is not there */ } };
  for (const n of ['server.json', 'users.json', 'sessions.json', 'acts.log']) see(path.join(dir, n));
  let l = []; try { l = fs.readdirSync(path.join(dir, 'projects')); } catch { /* none yet */ }
  for (const p of l) { let f = []; try { f = fs.readdirSync(path.join(dir, 'projects', p)); } catch { continue; } for (const n of f) if (/^(?:l-|m-|project)/.test(n)) see(path.join(dir, 'projects', p, n)); }
  return t;
}
const device = (p) => { for (let d = path.resolve(p); ; d = path.dirname(d)) { try { return fs.statSync(d).dev; } catch { if (path.dirname(d) === d) return null; } } };

export function look({ dir, config: c, people = [], copies = [], copiesDir = c.copies.dir, refused = [], ifaces = os.networkInterfaces(), now = Date.now(), run = null }) {
  const out = [], add = (k, is, more = {}) => out.push({ k, is, ...more }), local = isLocal(c.host), own = ownNets(ifaces).filter((o) => !o.internal), inside = (c.inside || []).map(network), all = c.host === '0.0.0.0' || c.host === '::', one = ip(c.host);
  const mine = all ? own.filter((o) => c.host === '::' || o.a.v === 4) : own.filter((o) => one && o.a.v === one.v && o.a.n === one.n), open = mine.filter((o) => !isPrivate(o.a)), priv = mine.filter((o) => isPrivate(o.a) && !within(o.a, network('fe80::/10')) && !within(o.a, network('169.254.0.0/16')));

  if (run && !run.conf) add('run-dark', 'dark'); else if (run && run.conf !== confOf(dir)) add('file-changed', 'see');
  // where it listens
  if (local) add('here', 'good'); else {
    const all = addresses(c), bare = (u) => u.replace(/^\w+:\/\/\[?|\]?:\d+\/$/g, ''), outer = all.filter((u) => outerNames([bare(u)]).length), sure = all.filter((u) => { const x = ip(bare(u)); return !outer.includes(u) && (!x || isPrivate(x) || inside.some((N) => within(x, N))); });
    if (sure.length) add('listens', 'good', { list: sure.join(', ') });
    if (outer.length) add('name-outer', 'dark', { list: outer.join(', ') });
    { const said = c.names.filter((n) => { const x = ip(n); return x && !isPrivate(x) && !inside.some((N) => within(x, N)); }); if (said.length) add('name-public', 'bad', { list: said.join(', ') }); }
    if (open.length) add('own-public', open.every((o) => inside.some((N) => within(o.a, N))) ? 'see' : 'bad', { list: open.map((o) => o.a.text).join(', ') });
    if (priv.length) add('own-private', 'good', { list: priv.map((o) => o.a.text).join(', ') }); else add('no-private', 'bad');
  }
  // whom it lets in
  const nets = [...new Set(priv.map((o) => o.N.text))].slice(0, 4);
  if (!c.from) add('from-all', 'good', { list: PRIVATE.map((N) => N.text).join(', '), nets: nets.join(' ') || '192.168.1.0/24' });
  else { const from = c.from.map(network), out2 = priv.filter((o) => !from.some((N) => within(o.N, N) || within(N, o.N))); if (!c.from.length) add('from-none', local ? 'see' : 'bad'); else add('from', 'good', { list: c.from.join(', ') }); if (!local && c.from.length && priv.length && out2.length === priv.length) add('from-not-own', 'see', { nets: nets.join(' '), have: c.from.join(' ') }); }
  if (c.wrong?.length) add('wrong', 'see', { list: c.wrong.map((w) => `${w.in}: ${w.text}`).join(', ') });
  if (inside.length) add('inside', 'see', { list: c.inside.join(', ') });
  if (c.behind) add('behind', 'see', { list: c.behind.join(', ') });
  for (const r of refused) if (['door-outside', 'door-net', 'door-through', 'door-public', 'passed'].includes(r.code)) add(r.code, ['door-public', 'passed'].includes(r.code) ? 'bad' : 'see', { from: r.from || '?', host: r.host, by: r.by, n: r.n, last: r.last, have: (c.from || []).join(' '), inside: (c.inside || []).join(' '), behind: (c.behind || []).join(' ') });

  // the way there
  if (!c.cert) add('no-https', local ? 'good' : 'see');
  else {
    let pem = null, file = null; try { pem = fs.readFileSync(c.cert); file = new X509Certificate(pem); } catch { add('cert-unread', 'bad', { file: c.cert }); }
    if (file) try { tls.createSecureContext({ cert: pem, key: fs.readFileSync(c.key) }); } catch { add('cert-unfit', 'bad', { file: c.key || '—' }); }
    const has = run?.cert, other = !!(has && pem && file && has.sum !== sum(pem)), daysOf = (x) => Math.floor((Date.parse(x.validTo) - now) / DAY);
    let x = file; if (has) { try { x = new X509Certificate(has.pem); } catch { x = null; if (file) add('cert-unread', 'bad', { file: c.cert }); } }   // what browsers are shown is the one it started with
    if (other) add(daysOf(file) < 0 ? 'cert-new-over' : 'cert-new', daysOf(file) < 0 ? 'bad' : 'see', { to: Date.parse(file.validTo) });
    if (x) {
      const to = Date.parse(x.validTo), days = daysOf(x), used = local ? ['localhost'] : [...c.names, ...priv.map((o) => o.a.text)], is = (n) => (ip(n) ? x.checkIP(n) : x.checkHost(n)), yes = used.filter(is), no = used.filter((n) => !is(n));
      add(days < 0 ? 'cert-over' : days < SOON ? 'cert-soon' : 'cert', days < 0 ? 'bad' : days < SOON ? 'see' : 'good', { to, n: days, ...(other && daysOf(file) >= 0 && days < SOON ? { do: 'cert-new' } : {}) });
      if (Date.parse(x.validFrom) > now) add('cert-early', 'bad', { to: Date.parse(x.validFrom) });
      if (yes.length) add('cert-names', 'good', { list: yes.join(', ') }); if (!yes.length) add('cert-no-name', 'bad', { list: no.join(', ') });
    }
  }
  // who has a key
  const on = people.filter((p) => !p.off), first = on.filter((p) => p.mustChange), S = lastSignIns(dir), old = on.filter((p) => { const t = S.by.get(p.id) || Math.max(Date.parse(p.made) || 0, S.since === Infinity ? now : S.since); return now - t > LONG * DAY; }), names = (l) => l.slice(0, 12).map((p) => p.name).join(', ') + (l.length > 12 ? '…' : '');
  const boss = first.filter((p) => p.admin); if (boss.length) add('first-admin', 'bad', { list: names(boss) }); if (first.length > boss.length) add('first', 'see', { list: names(first.filter((p) => !p.admin)) }); if (on.length && !first.length) add('own-words', 'good');
  if (old.length) add('long-away', 'see', { list: names(old), n: LONG }); else if (S.since === Infinity || now - S.since < LONG * DAY) add('away-dark', 'dark', { n: LONG }); else add('not-long', 'good', { n: LONG });

  // when it goes wrong
  const k = copies[0], age = k ? (now - Date.parse(k.at)) / 3600e3 : 0;
  if (!k) add('no-copy', 'see'); else add('copy', age > c.copies.hours * 2 + 24 ? 'see' : 'good', { at: Date.parse(k.at) });
  const a = device(dir), b = device(copiesDir); if (a === null || b === null) add('disk-dark', 'dark'); else if (a === b) add('same-disk', 'see', { dir: copiesDir }); else add('other-disk', 'good', { dir: copiesDir });
  const f = newest(dir); if (f - now > 300e3) add('clock', 'bad', { at: f }); else add('clock-ok', 'good');
  if (!local) { add('router', 'dark', { port: c.port }); add('wall', 'dark', { port: c.port }); }
  return out;
}
const TIMES = ['to', 'at', 'last'];
export function text(row, t, when) {
  const v = { ...row }; delete v.k; delete v.is; delete v.do; for (const k of TIMES) if (Number.isFinite(v[k])) v[k] = when(v[k]);
  const say = (k) => t(k, v).replace(/ {2,}/g, ' ');   // a list with nothing in it leaves no hole
  return { say: say('central.check.' + row.k), todo: row.is === 'good' && row.k !== 'from-all' ? '' : say('central.check.' + (row.do || row.k) + '.do') };
}
