/* SPDX-License-Identifier: Apache-2.0 */
/**
 * web.mjs — what the server answers (server/). The program's own files are given to anybody who can reach the computer (they are the same everywhere); everything about the shop needs a person
 * who is signed in, and every change needs in addition the page's own token, so that no other site can have a browser make one.
 *
 *   const W = makeWeb({ config, users, projects, copies, say, started, pem });  W.server (http or https; listen on it) · W.close()      pem: { cert, key } as read, when the caller did that
 *
 * Before all that the door (door.mjs): whoever comes from outside this computer and the private networks gets one page that says so, and nothing else.
 *
 *   GET  /                          sign in, the projects, the people, the state (server/web/)       GET /p/<project>   DetailCraft with that project open
 *   GET  /assets/…                  the program's files (devshell/serve.mjs mapUrl: never outside its folders, no lists)
 *   GET  /v/<version>/assets/…      the same under the name of this version (program.mjs): kept by the browser for good. 410 for another version's name, 409 when the file is another one than when the server started
 *   /api/…                          see API below: JSON both ways, `{ error, … }` when it cannot be       /ws/<project>   the session
 * Files and long answers go out packed for who asks for that (pack.mjs); an answer with the page's token never does, nor anything for who does not ask.
 * A body that carries a file is one line of JSON and then the file.
 */
import http from 'node:http';
import https from 'node:https';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { decodePathname } from '../devshell/serve.mjs';
import { pack } from '../app/live-client.js';
import { partOf } from '../app/central-rights.js';
import { peopleApi } from './api-people.mjs';
import { zonesApi } from './api-zones.mjs';
import { guardApi } from './api-guard.mjs';
import { takeBackApi } from './api-takeback.mjs';
import { removedApi } from './api-removed.mjs';
import { historyApi } from './api-history.mjs';
import { reserveApi } from './api-reserve.mjs';
import { doorApi } from './api-door.mjs';
import { asStarted } from './check.mjs';
import { Door, ip } from './door.mjs';
import { Acts } from './acts.mjs';
import { program, fileOf } from './program.mjs';
import { PackedFiles, coding, squeeze, LEAST } from './pack.mjs';
import { ROOT, LANGS, appPage, pickLang, strings, hashes, escape } from './page.mjs';
import { goodHost, isLocal, addresses } from './config.mjs';
import { accept, refuse } from './ws.mjs';
import { cleanLine } from './users.mjs';
import { room as diskRoom } from './disk.mjs';
import { size } from './copies.mjs';

const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.wasm': 'application/wasm', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf', '.txt': 'text/plain; charset=utf-8', '.md': 'text/plain; charset=utf-8' };
/** The answers that may go out packed: long ones without a secret. */
const LONG = /^p\/[0-9a-f]{16}\/(?:edits\/\d+|plan|look|takeback|takeback\/list|history|zones|reserve)$/;
export const SMALL = 64e3, FILE = 200e6, TEXT = 50e6, MESSAGE = 32e6;
const VERSION = (() => { try { return JSON.parse(fs.readFileSync(path.join(ROOT, 'devshell/app.json'), 'utf8')).packed.build; } catch { return ''; } })();
const COOKIE = 'dc_session', no = (code, status = 400, more = {}) => Object.assign(new Error(code), { code, status, more });
const STATUS = { gone: 404, right: 403, wrong: 401, wait: 429, busy: 503, stopped: 503, changed: 503, space: 507 };

/** So many in so long, by a key (an address). */
class Pace { constructor(n, ms) { this.n = n; this.ms = ms; this.by = new Map(); } ok(k) { const t = Date.now(); let e = this.by.get(k); if (!e || t > e.t) { if (this.by.size > 10000) this.by.clear(); this.by.set(k, e = { t: t + this.ms, n: 0 }); } return ++e.n <= this.n; } }

function cookies(h) { const o = new Map(); for (const p of String(h || '').slice(0, 8192).split(';')) { const i = p.indexOf('='); if (i > 0 && !o.has(p.slice(0, i).trim())) o.set(p.slice(0, i).trim(), p.slice(i + 1).trim()); } return o; }
function readBody(req, max) {
  return new Promise((ok, bad) => {
    if (Number(req.headers['content-length']) > max) return bad(no('large', 413));
    const parts = []; let n = 0;
    req.on('data', (b) => { n += b.length; if (n > max) { parts.length = 0; req.pause(); bad(no('large', 413)); } else parts.push(b); });
    req.on('end', () => ok(Buffer.concat(parts))); req.on('error', bad); req.on('aborted', () => bad(no('cut')));
  });
}
const asJson = (b) => { let v; try { v = JSON.parse(b.toString('utf8')); } catch { throw no('body'); } if (!v || typeof v !== 'object' || Array.isArray(v)) throw no('body'); return v; };
/** One line of JSON, then the file. */
const withFile = (b) => { const i = b.indexOf(10); if (i < 0 || i > SMALL) throw no('body'); return { ...asJson(b.subarray(0, i)), text: b.toString('utf8', i + 1) }; };
const text = (v, max = 200) => (typeof v === 'string' ? v.slice(0, max) : '');
const edit = (v) => (Number.isSafeInteger(v) && v >= 0 ? v : null);
const choices = (v) => { const o = {}; if (v && typeof v === 'object') for (const k of Object.keys(v).slice(0, 20000)) if (['mine', 'theirs', 'both'].includes(v[k])) o[k] = v[k]; return o; };

export function makeWeb({ config, dir, users, projects, copies, say = () => {}, started = Date.now(), prog = program(), acts = new Acts({ dir, projects, say }), door = new Door(config, { say }), pem = config.cert ? { cert: fs.readFileSync(config.cert), key: fs.readFileSync(config.key) } : null, run = asStarted(dir, config, pem?.cert) }) {
  const secure = !!config.cert, scheme = secure ? 'https' : 'http', conns = new Map(), files = new PackedFiles(), apiPace = new Pace(400, 10e3), wsPace = new Pace(60, 10e3);
  let nextConn = 0, toldOf = false;
  /** The program's files on the disk are others than when this server started: nothing new is begun with them, and who is in is told once. */
  const changed = (anew = false) => { const c = prog.changed(Date.now(), anew); if (c && !toldOf) { say('the program on the disk is another one now: start the server again'); const m = pack({ t: 'warn', b: { dc: 'program' } }); for (const x of conns.values()) if (x.joined) x.send(m); } toldOf = c; return c; };
  projects.changed = changed; projects.users = () => users.list().filter((u) => !u.off); projects.onAct = (id, act) => { if (projects.get(id)) acts.after(id, act); };

  const signedIn = (req) => users.session(cookies(req.headers.cookie).get(COOKIE));
  const from = (req) => String(req.socket.remoteAddress || '').replace(/^::ffff:/, '');
  const goodOrigin = (req) => req.headers.origin === `${scheme}://${req.headers.host}`;
  const cookie = (v, age) => `${COOKIE}=${v}; Path=/; HttpOnly; SameSite=Strict${secure ? '; Secure' : ''}${age === undefined ? '' : `; Max-Age=${age}`}`;
  const heads = { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY', 'Referrer-Policy': 'no-referrer', 'Cross-Origin-Opener-Policy': 'same-origin', 'Cross-Origin-Resource-Policy': 'same-origin', 'Permissions-Policy': 'camera=(), microphone=(), geolocation=()' };
  const policy = (req, html = '') => `default-src 'none'; script-src 'self' blob: 'wasm-unsafe-eval' ${hashes(html).join(' ')}; worker-src 'self' blob:; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self' ${secure ? 'wss' : 'ws'}://${goodHost(req.headers.host, config) ? req.headers.host : ''} data: blob:; manifest-src 'self'; form-action 'self'; base-uri 'none'; frame-src 'self' blob:; frame-ancestors 'none'`;

  const reply = (res, status, v, more = {}) => { const b = Buffer.from(JSON.stringify(v)); res.writeHead(status, { ...heads, 'Content-Type': 'application/json; charset=utf-8', 'Content-Length': b.length, ...more }); res.end(b); };
  /** Made for this one: packed when he asks for it. Never when it has his token in it. */
  const packed = async (res, b, h, plain = { 'Content-Length': b.length }) => {
    const how = b.length > LEAST ? coding(res.req.headers['accept-encoding']) : null, token = how && signedIn(res.req)?.token, z = how && !(token && b.includes(token)) ? await squeeze(b, how, true).catch(() => null) : null, less = z && z.length < b.length;
    res.writeHead(200, { ...heads, ...h, ...(less ? { 'Content-Length': z.length, 'Content-Encoding': how, Vary: 'Accept-Encoding' } : plain) }); res.end(res.req.method === 'HEAD' ? undefined : less ? z : b);
  };
  const page = (req, res, html) => packed(res, Buffer.from(html), { 'Content-Type': MIME['.html'], 'Content-Security-Policy': policy(req, html) }, {});
  const go = (res, to) => { res.writeHead(303, { ...heads, Location: to }); res.end(); };
  const lang = (req) => { let c = cookies(req.headers.cookie).get('cc_lang') || ''; try { c = decodeURIComponent(c); } catch { c = ''; } return pickLang(c, req.headers['accept-language']); };

  function shopPage(req) {
    const l = lang(req), all = strings(l), own = Object.fromEntries(Object.entries(all).filter(([k]) => /^(?:central|reserve|common|prod\.stage|cmp\.made|app\.type|app\.props|app\.pos|sheet\.field|rc\.kind|rc\.f|rc\.set)\./.test(k))), data = (v) => JSON.stringify(v).replace(/</g, '\\u003c');
    const names = Object.fromEntries(['en', 'es-MX', 'es-ES'].map((x) => [x, new Intl.DisplayNames([x], { type: 'language' }).of(x)]));
    return `<!doctype html>\n<html lang="${l}"${/^(ar|dv|fa|he|ps|ur)$/.test(l) ? ' dir="rtl"' : ''}>\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n<meta name="color-scheme" content="light dark">\n<title>${escape(String(all['central.title'] || 'DetailCraft'))}</title>\n<link rel="icon" type="image/svg+xml" href="/favicon.svg">\n<link rel="stylesheet" href="/shop/shop.css">\n<script type="application/json" id="cc-lang">${data({ locale: l, chain: [l, 'en'], strings: own })}</script>\n<script type="application/json" id="shop-data">${data({ secure, local: isLocal(config.host), far: door.far(req), langs: names, lang: l, build: prog.id })}</script>\n</head>\n<body>\n<main id="shop"></main>\n<script type="module" src="/shop/shop.js"></script>\n</body>\n</html>\n`;
  }

  /** Instead of a page while the files on the disk are not those the server started with. */
  const wordsPage = (req, say) => { const l = lang(req), all = strings(l), title = String(all['central.title'] || 'DetailCraft'); return `<!doctype html>\n<html lang="${l}">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n<meta name="color-scheme" content="light dark">\n<title>${escape(title)}</title>\n<style>body { font: 1rem/1.5 system-ui, sans-serif; max-width: 36rem; margin: 12vh auto; padding: 0 1.25rem; overflow-wrap: anywhere; }</style>\n</head>\n<body>\n<h1>${escape(title)}</h1>\n${say(all).split('\n').map((p) => `<p>${escape(p)}</p>`).join('\n')}\n</body>\n</html>\n`; };
  const changedPage = (req) => wordsPage(req, (all) => String(all['central.program.stop'] || 'The program on the server changed. Start the server again.'));
  /** To whoever is not let in: why, and what to do. Nothing of the shop is in it. */
  function shutOut(req, res, { code, why }) {
    res.setHeader('Connection', 'close'); setTimeout(() => req.destroy(), 1500).unref();   // what he goes on sending is not read
    if (String(req.url).startsWith('/api/')) return reply(res, 403, { error: code, say: why });
    const b = Buffer.from(wordsPage(req, (all) => String(all['central.err.' + code] || 'This server answers only private networks.').replace('{why}', () => why || '?')));
    res.writeHead(403, { ...heads, 'Content-Type': MIME['.html'], 'Content-Length': b.length, 'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'" }); res.end(req.method === 'HEAD' ? undefined : b);
  }

  // ---- /api ----
  const admin = (s) => { if (!s.user.admin) throw no('right', 403); };
  const inProject = (s, id, right, all = false) => { const p = projects.get(id), who = projects.whoIn(s.user, p); if (!who) throw no('gone', 404); if (right && !who.rights.includes(right)) throw no('right', 403, { right }); if (all && partOf(who)) throw no(partOf(who), 403); return { p, who }; };   // a project one is not in looks like one that is not there
  const file = (res, body, name) => packed(res, Buffer.from(body), { 'Content-Type': 'application/octet-stream', 'Content-Disposition': `attachment; filename="model.detailcraft"; filename*=UTF-8''${encodeURIComponent(name.replace(/[\\/:*?"<>|\p{C}]/gu, '_')).replace(/['()]/g, escapeOf)}` });
  const escapeOf = (c) => '%' + c.charCodeAt(0).toString(16).toUpperCase();
  const refresh = () => { for (const p of projects.list()) projects.refresh(p.id, (id) => { const u = users.get(id); return u && !u.off ? u : null; }); };
  const ofProject = (s) => (p) => { const who = projects.whoIn(s.user, p); return who && { id: p.id, name: p.name, rights: who.rights, phases: who.phases, kinds: who.kinds, ...(who.zones ? { zones: who.zones, places: who.places.map((z) => ({ id: z.id, name: z.name })) } : {}), in: projects.peopleIn(p.id) }; };

  /** What a part of the server that has a file of its own (api-….mjs) needs to answer; it gives rows like those below, so what is checked before every one of them stays in one place. */
  const tools = { inProject, admin, text, edit, file, projects, users, acts, say, no, refresh, SMALL, lang, words: (req) => strings(lang(req)), config, dir, copies, door, run, shut: (which) => { for (const c of conns.values()) if (which(c)) c.close(4011); } };
  /** method, path pattern, how large the body may be (0: none), what it does. `open`: without being signed in. */
  const by = (s) => ({ u: s.user.id, by: s.user.shown });
  const API = [
    ['GET', /^me$/, 0, async ({ s }) => (s ? { user: s.user, token: s.token } : { user: null, admins: users.list().some((u) => u.admin && !u.off) }), 'open'],
    ['POST', /^login$/, SMALL, async ({ req, res, body }) => {
      const name = text(body.name, 100), u = await users.check(name, body.password, from(req)).catch((e) => { const k = users.byName(name); say(`sign-in refused from ${from(req)}${k ? ' as ' + k.name : ''}: ${e.code}`); throw e; });
      const o = users.open(u, from(req)); say(`${u.name} signed in from ${from(req)}`); acts.after(null, { u: u.id, by: u.shown, k: 'signin', from: from(req) });
      res.setHeader('Set-Cookie', cookie(o.cookie)); return { user: u, token: o.token };
    }, 'open'],
    ['POST', /^logout$/, SMALL, async ({ s, res }) => { users.close(s.key); for (const c of conns.values()) if (c.key === s.key) c.close(4011); res.setHeader('Set-Cookie', cookie('', 0)); return {}; }, 'any'],
    ['POST', /^password$/, SMALL, async ({ s, body, req }) => { const w = users.tries.wait(s.user.name, from(req)); if (w) throw no('wait', 429, { seconds: w }); if (!(await users.matches(s.user.id, body.old))) { users.tries.wrong(s.user.name, from(req)); throw no('wrong', 403); } if (body.old === body.password) throw no('same'); await users.setPassword(s.user.id, body.password); users.tries.right(s.user.name, from(req)); users.closeAll(s.user.id, s.key); say(`${s.user.name} changed the password`); acts.after(null, { u: s.user.id, by: s.user.shown, k: 'password' }); return { user: users.get(s.user.id) }; }, 'any'],

    ['GET', /^projects$/, 0, async ({ s }) => ({ projects: projects.list().map(ofProject(s)).filter(Boolean) })],
    ['POST', /^projects$/, FILE, async ({ s, raw, req }) => { admin(s); const b = withFile(raw), r = await projects.make({ name: b.name, text: b.text, user: s.user, lang: lang(req) }); say(`${s.user.name} made project ${r.project.id}`); for (const at of [r.project.id, null]) acts.after(at, { ...by(s), k: 'made', name: r.project.name, file: !!b.text }); return { id: r.project.id, warnings: (r.warnings || []).slice(0, 50) }; }],
    ['GET', /^p\/([0-9a-f]{16})$/, 0, async ({ s, m }) => { const { p } = inProject(s, m[1]); return { project: ofProject(s)(p), guard: projects.guardOf(p), info: await projects.ask(p.id, 'info'), versions: await projects.ask(p.id, 'versions') }; }],
    ['GET', /^p\/([0-9a-f]{16})\/edits\/(\d{1,12})$/, 0, async ({ s, m }) => { const { p } = inProject(s, m[1]); return projects.ask(p.id, 'edits', { q: Number(m[2]) }); }],
    ['GET', /^p\/([0-9a-f]{16})\/file\/(now|\d{1,12})$/, 0, async ({ s, m, res }) => { const { p } = inProject(s, m[1]), t = await projects.ask(p.id, 'file', { q: m[2] === 'now' ? undefined : Number(m[2]) }); if (t === null) throw no('old', 404); { const v = m[2] === 'now' ? null : (await projects.ask(p.id, 'versions')).find((x) => x.q === Number(m[2])); acts.after(p.id, { ...by(s), k: 'file', ...(v ? { q: v.q, when: v.at } : {}) }); } await file(res, t, `${p.name}${m[2] === 'now' ? '' : ' ' + m[2]}.detailcraft`); return null; }],
    ['POST', /^p\/([0-9a-f]{16})\/copy$/, SMALL, async ({ s, m, res }) => { const { p, who } = inProject(s, m[1]), t = await projects.ask(p.id, 'takeCopy', { who }); acts.after(p.id, { ...by(s), k: 'copy' }); await file(res, t, `${p.name}.detailcraft`); return null; }],
    ['POST', /^p\/([0-9a-f]{16})\/keep$/, SMALL, async ({ s, m, body }) => { const { p, who } = inProject(s, m[1]); if (!who.rights.length) throw no('right', 403); const label = text(body.label, 120), q = await projects.ask(p.id, 'keep', { who, label }); acts.after(p.id, { ...by(s), k: 'keep', label, q }); return { q }; }],
    ['POST', /^p\/([0-9a-f]{16})\/letgo$/, SMALL, async ({ s, m, body }) => { const { p } = inProject(s, m[1], 'manage', true), q = edit(body.q), v = q === null ? null : (await projects.ask(p.id, 'versions')).find((x) => x.q === q); if (!v || !(await projects.ask(p.id, 'letGo', { q }))) throw no('old'); acts.after(p.id, { ...by(s), k: 'letgo', q, when: v.at, label: [v.kind === 'kept' ? v.label : '', ...(v.also || []).map((a) => a.label)].filter(Boolean).join(', ').slice(0, 120) }); say(`${s.user.name} let version ${q} of project ${p.id} go with time`); return {}; }],
    ['POST', /^p\/([0-9a-f]{16})\/back$/, SMALL, async ({ s, m, body }) => { const { p, who } = inProject(s, m[1], 'manage', true), q = edit(body.q); if (body.all === true) for (const right of ['issue', 'status']) if (!who.rights.includes(right)) throw no('right', 403, { right }); if (q === null || !(await projects.ask(p.id, 'goBack', { q, who, all: body.all === true, end: body.end === true }))) throw no('old'); say(`${s.user.name} put project ${p.id} back to ${q}${body.all === true ? ', the production and the issues too' : ''}`); return {}; }],
    ['POST', /^p\/([0-9a-f]{16})\/name$/, SMALL, async ({ s, m, body }) => { const { p } = inProject(s, m[1], 'manage', true); const was = p.name; acts.around(p.id, { ...by(s), k: 'name', was, name: cleanLine(body.name, 80) }, () => projects.rename(p.id, body.name)); return {}; }],
    ['POST', /^p\/([0-9a-f]{16})\/remove$/, SMALL, async ({ s, m, body }) => { admin(s); const { p } = inProject(s, m[1]); if (body.name !== p.name) throw no('name'); const name = p.name, key = await projects.remove(p.id, s.user.shown); acts.after({ dir: path.join(projects.removed, key) }, { ...by(s), k: 'removed', name }); acts.after(null, { ...by(s), k: 'removed', name }); say(`${s.user.name} removed project ${p.id}`); return {}; }],
    ['GET', /^p\/([0-9a-f]{16})\/text\/(cc53-[0-9a-f]{14})$/, 0, async ({ s, m, res }) => { const { p } = inProject(s, m[1]), t = await projects.ask(p.id, 'text', { hash: m[2] }); if (t === null) throw no('gone', 404); const b = Buffer.from(t); res.writeHead(200, { ...heads, 'Content-Type': 'text/plain; charset=utf-8', 'Content-Length': b.length, 'Content-Disposition': 'attachment' }); res.end(b); return null; }],
    ['POST', /^p\/([0-9a-f]{16})\/text\/(cc53-[0-9a-f]{14})$/, TEXT, async ({ s, m, raw }) => { const { p, who } = inProject(s, m[1]); if (!who.rights.length) throw no('right', 403); return { ok: await projects.ask(p.id, 'giveText', { hash: m[2], text: raw.toString('utf8') }) }; }],
    ['POST', /^p\/([0-9a-f]{16})\/plan$/, FILE, async ({ s, m, raw, req }) => { const { p, who } = inProject(s, m[1]); if (!who.rights.length) throw no('right', 403); const b = withFile(raw); return projects.ask(p.id, 'plan', { text: b.text, q: edit(b.q) ?? undefined, who }).catch(async (e) => { if (e.code === 'not-model') e.say = (await projects.whyNot(b.text, lang(req))) || e.say; throw e; }); }],
    ['POST', /^p\/([0-9a-f]{16})\/look$/, 4e6, async ({ s, m, body }) => { const { p, who } = inProject(s, m[1]), r = await projects.ask(p.id, 'look', { plan: text(body.id, 16), take: choices(body.take), who }); if (!r) throw no('plan'); return r; }],
    ['POST', /^p\/([0-9a-f]{16})\/join$/, 4e6, async ({ s, m, body, req }) => { const { p, who } = inProject(s, m[1]), r = await projects.ask(p.id, 'join', { plan: text(body.id, 16), take: choices(body.take), q: edit(body.q), big: edit(body.big) ?? 0, who, label: strings(lang(req))['central.join.label'] || '' }); if (!r) throw no('plan'); return r; }],

    ['GET', /^users$/, 0, async ({ s }) => { admin(s); return { users: users.list() }; }],
    ['POST', /^users$/, SMALL, async ({ s, body }) => { admin(s); const u = await users.add({ name: body.name, shown: body.shown, admin: body.admin === true, password: body.password }); acts.after(null, { ...by(s), k: 'useradd', name: u.name, admin: u.admin }); say(`${s.user.name} added ${u.name}${u.admin ? ' (administrator)' : ''}`); return { user: u }; }],
    ['POST', /^users\/([0-9a-f]{16})$/, SMALL, async ({ s, m, body }) => {
      admin(s); const was = users.get(m[1]); if (!was) throw no('gone', 404);
      if (body.password !== undefined) { await users.setPassword(m[1], body.password, { mustChange: m[1] !== s.user.id }); users.closeAll(m[1], s.key); for (const c of conns.values()) if (c.who.id === m[1] && c.key !== s.key) c.close(4011); }
      const patch = {}; for (const k of ['shown', 'admin', 'off']) if (k in body) patch[k] = body[k];
      const u = Object.keys(patch).length ? users.change(m[1], patch) : users.get(m[1]);
      if (u.off) for (const c of conns.values()) if (c.who.id === u.id) c.close(4011);
      { const what = [...('admin' in patch && u.admin !== was.admin ? [u.admin ? 'admin' : 'noadmin'] : []), ...('off' in patch && u.off !== was.off ? [u.off ? 'off' : 'on'] : []), ...('shown' in patch && u.shown !== was.shown ? ['shown'] : []), ...(body.password !== undefined ? ['password'] : [])]; if (what.length) acts.after(null, { ...by(s), k: 'user', name: u.name, what }); }
      say(`${s.user.name} changed ${u.name}: ${[...Object.keys(patch), ...(body.password !== undefined ? ['a new password'] : [])].join(', ')}`); refresh(); return { user: u };
    }],
    ['GET', /^state$/, 0, async ({ s }) => {
      admin(s); const d = diskRoom(dir), k = diskRoom(copies.to);
      return { version: VERSION, node: process.version, computer: os.hostname(), since: started, addresses: addresses(config), local: isLocal(config.host), secure, dir, disk: d, copiesDisk: k, copies: { dir: copies.to, keep: copies.keep, hours: copies.hours, list: copies.list().slice(0, 50), last: copies.last, busy: !!copies.busy },
        projects: projects.list().map((p) => ({ id: p.id, name: p.name, bytes: size(projects.folder(p.id)), in: projects.peopleIn(p.id) })), removed: projects.removedList().reduce((a, x) => ({ n: a.n + 1, bytes: a.bytes + x.bytes }), { n: 0, bytes: 0 }), acts: acts.waiting(), packed: files.stats, people: users.list().length, notes: projects.notes.slice(-50).reverse().map((n) => ({ ...n, name: projects.get(n.project)?.name || n.project })) };
    }],
    ['POST', /^copy-now$/, SMALL, async ({ s }) => { admin(s); say(`${s.user.name} asked for a copy`); acts.after(null, { ...by(s), k: 'copynow' }); return copies.make('asked'); }],
    ...[peopleApi, zonesApi, guardApi, takeBackApi, removedApi, historyApi, reserveApi, doorApi].flatMap((f) => f(tools)),
  ];

  async function api(req, res, url) {
    if (!apiPace.ok(from(req))) throw no('pace', 429);
    const name = url.pathname.slice(5), hit = API.find(([method, re]) => method === req.method && re.test(name));
    if (!hit) throw no('gone', API.some(([, re]) => re.test(name)) ? 405 : 404);
    const [method, re, max, run, open] = hit, site = req.headers['sec-fetch-site'];
    if (site && site !== 'same-origin' && !(method === 'GET' && site === 'none')) throw no('origin', 403);
    if (method === 'POST' && !goodOrigin(req)) throw no('origin', 403);
    const s = signedIn(req);
    if (!s && open !== 'open') throw no('signin', 401);
    if (s && method === 'POST' && name !== 'login' && req.headers['x-dc-token'] !== s.token) throw no('token', 403);
    if (s && s.user.mustChange && !open) throw no('change', 403);
    if (req.headers['x-dc-program'] && req.headers['x-dc-program'] !== prog.id) throw no('program', 409);   // a page from before the server got another program
    const raw = method === 'POST' ? await readBody(req, max) : null, body = raw && max <= 4e6 ? asJson(raw) : null;
    const now = open === 'open' ? s : s && signedIn(req);   // still so after a long upload
    if (!now && open !== 'open') throw no('signin', 401);
    const r = await run({ req, res, s: now, m: re.exec(name), raw, body });
    if (r === null || res.headersSent) return;
    if (LONG.test(name)) return packed(res, Buffer.from(JSON.stringify(r ?? {})), { 'Content-Type': MIME['.json'] });
    reply(res, 200, r ?? {});
  }

  async function answer(req, res) {
    const shut = door.look(req); if (shut) return shutOut(req, res, shut);
    if (!goodHost(req.headers.host, config)) { res.writeHead(421, { ...heads, 'Content-Type': 'text/plain; charset=utf-8' }); return res.end('This server is not known by that name. Add it with: detailcraft-server open <name>\n'); }
    const url = new URL(req.url, 'http://x');
    if (url.pathname.startsWith('/api/')) return api(req, res, url);
    if (req.method !== 'GET' && req.method !== 'HEAD') throw no('method', 405);
    if (url.pathname === '/') return page(req, res, changed() ? changedPage(req) : prog.dress(shopPage(req)));
    const pm = /^\/p\/([0-9a-f]{16})$/.exec(url.pathname);
    if (pm) {
      const s = signedIn(req), p = projects.get(pm[1]), who = s && !s.user.mustChange && projects.whoIn(s.user, p);
      if (!who) return go(res, '/?p=' + pm[1]);
      if (changed()) return page(req, res, changedPage(req));
      const l = lang(req);
      return page(req, res, appPage(l, { project: p.id, name: p.name, user: s.user.id, shown: s.user.shown, build: prog.id }, p.name, prog));
    }
    const v = /^\/v\/([0-9a-f]{12})(?=\/)/.exec(url.pathname), name = decodePathname(v ? url.pathname.slice(v[0].length) : url.pathname);
    if (name === null || name.includes('\0')) throw no('gone', 400);
    if (v && v[1] !== prog.id) throw no('program', 410);
    const file = fileOf(name);
    let st = null;
    try { st = file && fs.statSync(file); } catch { /* there is none */ }
    if (!st || !st.isFile()) throw no('gone', 404);
    const tag = `"${st.size.toString(36)}-${Math.floor(st.mtimeMs).toString(36)}"`, h = { ...heads, 'Cache-Control': 'no-cache', ETag: tag, 'Content-Type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream', 'Content-Security-Policy': `default-src 'none'; style-src 'unsafe-inline'; img-src data:; ${/worker[^/]*\.m?js$/.test(name) ? "script-src 'self' 'wasm-unsafe-eval'; connect-src 'self'; " : ''}frame-ancestors 'none'` };
    if (v) {   // the version's own: whole and as it was when the server started, or not at all
      Object.assign(h, { 'Cache-Control': 'public, max-age=31536000, immutable', ETag: `"${prog.id}"`, Vary: 'Accept-Encoding' });
      if (req.headers['if-none-match'] === h.ETag && !changed()) { res.writeHead(304, h); return res.end(); }
      const r = await prog.file(file, files.fits(path.extname(file).toLowerCase(), st.size) ? coding(req.headers['accept-encoding']) : null, files).catch((e) => { changed(); throw e; });
      res.writeHead(200, { ...h, ...(r.coding ? { 'Content-Encoding': r.coding } : {}), 'Content-Length': r.body.length }); return res.end(req.method === 'HEAD' ? undefined : r.body);
    }
    const how = files.fits(path.extname(file).toLowerCase(), st.size) ? coding(req.headers['accept-encoding']) : null, his = req.headers['if-none-match'], small = how && { ETag: `${tag.slice(0, -1)}-${how}"`, Vary: 'Accept-Encoding' };
    if (his === tag) { res.writeHead(304, h); return res.end(); }
    if (small) {
      if (his === small.ETag) { res.writeHead(304, { ...h, ...small }); return res.end(); }
      const z = await files.get(file, st, how);
      if (z) { res.writeHead(200, { ...h, ...small, 'Content-Encoding': how, 'Content-Length': z.length }); return res.end(req.method === 'HEAD' ? undefined : z); }
    }
    res.writeHead(200, { ...h, 'Content-Length': st.size });
    if (req.method === 'HEAD') return res.end();
    fs.createReadStream(file).on('error', () => res.destroy()).pipe(res);
  }

  const options = { maxHeaderSize: 16384, headersTimeout: 15e3, requestTimeout: 600e3, keepAliveTimeout: 10e3 };
  const on = (req, res) => { answer(req, res).catch((e) => {
    if (e.code === 'ENOSPC' || e.code === 'EDQUOT') { say('the disk is full: ' + req.url.slice(0, 100)); e = no('space', 507); }
    const status = e.status || STATUS[e.code] || (typeof e.code === 'string' && e.code && !/^E[A-Z]|^ERR_/.test(e.code) ? 400 : 500);
    if (status === 500) say('error: ' + (e.stack || e));
    if (res.headersSent) return res.destroy();
    if (status === 413) { res.setHeader('Connection', 'close'); setTimeout(() => req.destroy(), 1500).unref(); }   // the rest of it is not read
    if (req.url.startsWith('/api/')) reply(res, status, { error: status === 500 ? 'failed' : e.code, ...(e.more || {}), ...(e.seconds ? { seconds: e.seconds } : {}), ...(e.say ? { say: String(e.say).slice(0, 300) } : {}) });
    else { res.writeHead(status, { ...heads, 'Content-Type': 'text/plain; charset=utf-8' }); res.end(status === 404 ? 'Not found\n' : status === 409 || status === 410 ? 'The program on the server changed. Open the page again.\n' : 'Not possible\n'); }
  }); };
  const server = secure ? https.createServer({ ...options, ...pem, minVersion: 'TLSv1.2' }, on) : http.createServer(options, on);
  server.maxConnections = 1000;
  let strangers = 0;   // who is not let in may not take the places of those who are
  server.on('connection', (socket) => { if (door.lets(ip(socket.remoteAddress))) return; if (strangers >= 50) return socket.destroy(); strangers++; socket.once('close', () => { strangers--; }); });
  server.on('clientError', (e, socket) => { if (socket.writable) refuse(socket, 400, 'Bad Request'); });

  // ---- the session ----
  server.on('upgrade', (req, socket, head) => {
    socket.on('error', () => socket.destroy());
    if (door.look(req)) return refuse(socket, 403, 'Forbidden');
    const m = /^\/ws\/([0-9a-f]{16})(?:\?v=([0-9a-f]{12}))?$/.exec(req.url), s = m && goodHost(req.headers.host, config) && goodOrigin(req) && wsPace.ok(from(req)) ? signedIn(req) : null;
    if (!s || s.user.mustChange) return refuse(socket, s === null && m ? 401 : 403, 'Forbidden');
    const who = projects.whoIn(s.user, projects.get(m[1]));
    if (!who) return refuse(socket, 404, 'Not Found');
    if (conns.size >= 300 || [...conns.values()].filter((c) => c.who.id === s.user.id).length >= 30) return refuse(socket, 503, 'Busy');
    const id = 'c' + ++nextConn, conn = { id, who, token: s.token, key: s.key, project: m[1], early: [], closed: false };
    conn.take = (b) => { if (conn.early.length < 8) conn.early.push(b); else conn.close(1008); };
    const line = accept(req, socket, head, { max: MESSAGE, onMessage: (b) => conn.take(b), onClose: () => { conn.closed = true; conns.delete(id); conn.gone?.(); } });
    if (!line) return;
    if (m[2] !== prog.id) { line.send(pack({ t: 'deny', b: { reason: 'version' } })); return line.close(1012); }   // a window of another version of the program: it keeps what had not gone in, and says to open the page again
    Object.assign(conn, { send: line.send, close: line.close, pause: line.pause, resume: line.resume, line }); Object.defineProperty(conn, 'waiting', { get: () => line.waiting });
    conns.set(id, conn);
    projects.join(m[1], conn, lang(req)).catch((e) => { if (e.code === 'changed') conn.send(pack({ t: 'deny', b: { reason: 'version' } })); if (!['stopped', 'busy', 'gone', 'changed'].includes(e.code)) say('project ' + m[1] + ': ' + (e.stack || e)); conn.close(e.code === 'damaged' ? 4004 : 1013); });
  });
  let beat = 0;
  const timer = setInterval(() => {   // so that a page knows the server is there while its project is busy, and one that is gone is let go
    beat++; if (beat % 15 === 0) { users.again(); acts.again(); if (conns.size) changed(); } const t = Date.now(), ping = pack({ t: 'ping', n: beat });
    for (const c of conns.values()) { if (t - c.line.seen > 45e3) { c.close(1001); continue; } if (beat % 15 === 0 && !users.alive(c.key)) { c.close(4011); continue; } if (c.joined && c.waiting < 8e6) c.send(ping); }
  }, 2000); timer.unref();

  return { server, conns, door, close: () => { clearInterval(timer); for (const c of conns.values()) c.close(1012); server.close(); setTimeout(() => server.closeAllConnections?.(), 1500).unref(); } };
}
export { LANGS };
