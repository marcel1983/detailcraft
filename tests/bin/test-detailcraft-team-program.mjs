#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/** The program's files under one name for each version (server/program.mjs, web.mjs), on 127.0.0.1: what a browser may keep is what is on the disk, no module has two addresses, everything a page needs at first is asked
 *  for at once, and after an update nobody gets old and new files together. The update is tried on a copy of the program in a temporary folder. Run: node bin/test-detailcraft-team-program.mjs */
import path from 'node:path';
import fs from 'node:fs';
import net from 'node:net';
import http from 'node:http';
import zlib from 'node:zlib';
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { HERE, ok, done, srv, TMP, words, beam, go, Md } from '../lib/room-kit.mjs';
const { Users } = await srv('users.mjs'), { Projects } = await srv('projects.mjs'), { Copies } = await srv('copies.mjs'), { makeWeb } = await srv('web.mjs'), { loadConfig } = await srv('config.mjs'), { program, fileOf, importsOf } = await srv('program.mjs');
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m, [a, b]), un = (r) => (r.h['content-encoding'] === 'br' ? zlib.brotliDecompressSync(r.b) : r.h['content-encoding'] === 'gzip' ? zlib.gunzipSync(r.b) : r.b);

eq(importsOf('import a from "./a.js";\nimport { b,\n c } from \'./b.js\';\nimport "./c.js"; export * from "./d.js";\nconst x = import("./late.js"); // import z from "./no.js"\nexport { q } from "./e.js";'), ['./a.js', './b.js', './c.js', './d.js', './e.js'], 'what a module always needs, not what it asks for later');

const G = program(), DIR = path.join(TMP, 'web'), say = () => {}; fs.mkdirSync(DIR);
const port = await new Promise((r) => { const s = net.createServer().listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => r(p)); }); });
const users = new Users(DIR), projects = new Projects(DIR, { strings: (l) => words(l), say, quiet: 500 }), web = makeWeb({ config: { ...loadConfig(DIR), port }, dir: DIR, users, projects, copies: new Copies(DIR, projects, { dir: path.join(DIR, 'copies'), keep: 2, hours: 24 }, say), say }); await new Promise((r) => web.server.listen(port, '127.0.0.1', r));
const HOST = '127.0.0.1:' + port, agent = new http.Agent({ keepAlive: true, maxSockets: 6 });
const ask = (p, { as = null, body, ae, more = {} } = {}) => new Promise((yes, no) => { const post = body !== undefined, r = http.request({ host: '127.0.0.1', port, path: p, method: post ? 'POST' : 'GET', agent, headers: { Host: HOST, ...(ae ? { 'Accept-Encoding': ae } : {}), ...(post ? { Origin: 'http://' + HOST } : {}), ...(as ? { Cookie: 'dc_session=' + as.cookie, 'X-DC-Token': as.token } : {}), ...more } }, (res) => { const b = []; res.on('data', (x) => b.push(x)); res.on('end', () => yes({ s: res.statusCode, b: Buffer.concat(b), h: res.headers })); }); r.on('error', no); if (post) r.write(typeof body === 'string' ? body : JSON.stringify(body)); r.end(); });
await users.add({ name: 'boss', password: 'made up for test 1', admin: true, mustChange: false }); const l = await ask('/api/login', { body: { name: 'boss', password: 'made up for test 1' } }), S = { cookie: /dc_session=([^;]+)/.exec(l.h['set-cookie'][0])[1], token: JSON.parse(l.b).token };
const m = new Md.Model(Md.starterState('Shed')); go(m, (tx) => tx.addMember(beam())); const p = JSON.parse((await ask('/api/projects', { as: S, body: JSON.stringify({ name: 'Shed' }) + '\n' + m.toJSON() })).b).id;

/** A script's hash is in the policy, else the browser would not run it. */
const inPolicy = (r, html) => { const csp = r.h['content-security-policy'] || '', src = /script-src ([^;]+)/.exec(csp)?.[1] || ''; if (!src.includes("'sha256-")) return true; return [...html.matchAll(/<script(?![^>]*\ssrc=)(?![^>]*application\/json)[^>]*>([^]*?)<\/script>/g)].every((x) => src.includes(crypto.createHash('sha256').update(x[1]).digest('base64'))); };
const pages = [];
for (const [name, url, more] of [['the first page', '/', {}], ['a project', '/p/' + p, {}], ['a project in Spanish', '/p/' + p, { 'Accept-Language': 'es-MX' }]]) {
  const r = await ask(url, { as: S, more }), html = un(r).toString(); pages.push(html); eq(r.s, 200, name); ok(!/immutable/.test(r.h['cache-control'] || ''), name + ': the page itself is asked for each time', r.h['cache-control']); ok(inPolicy(r, html), name + ': its scripts may run');
  const bare = html.replace(/<script\b[^>]*>[^]*?<\/script>/g, ''), scripts = [...html.matchAll(/<script\b[^>]*\ssrc="([^"]+)"/g)].map((x) => x[1]), all = [...bare.matchAll(/\s(?:src|href)="(\/[^"]*)"/g)].map((x) => x[1]).concat(scripts);
  const plain = all.filter((u) => /^\/(?:assets|shop)\//.test(u)); eq(plain, [], name + ': no address without the name of the version');
  const pre = [...html.matchAll(/<link rel="modulepreload" href="([^"]+)"/g)].map((x) => x[1]), files = pre.map((u) => fileOf(u.slice(G.base.length))); eq([pre.length, new Set(files).size], [files.length, pre.length], name + ': every module once, by its file'); ok(pre.length > (url === '/' ? 5 : 500), name + ': all it needs', pre.length);
  const map = JSON.parse(/<script type="importmap">([^]*?)<\/script>/.exec(html)[1]).imports; ok(Object.values(map).every((v) => v.startsWith(G.base + '/') || !v.startsWith('/')) && map['/assets/'] === G.base + '/assets/', name + ': the import map sends all to the name', map);
  const need = new Set(files); let lost = []; for (const f of files) for (const s of importsOf(fs.readFileSync(f, 'utf8'))) if (/^\.\.?\//.test(s)) { const q = path.resolve(path.dirname(f), s); if (fs.existsSync(q) && !need.has(q) && q.startsWith(path.join(HERE, 'app'))) lost.push(s); } eq(lost, [], name + ': nothing is asked for in a second step');
}
{ // what goes out is what is on the disk
  const pre = [...pages[1].matchAll(/href="(\/v\/[^"]+)"/g)].map((x) => x[1]), some = [...new Set(pre)].filter((u, i) => i % 9 === 0 || /\.css$/.test(u)); let wrong = [], cached = 0;
  for (const [i, u] of some.entries()) { const r = await ask(u, { ae: ['br', 'gzip', undefined][i % 3] }), f = fileOf(u.slice(G.base.length)); let want = fs.readFileSync(f); if (f.endsWith('.css')) want = Buffer.from(want.toString().replace(/(url\(\s*['"]?)(\/assets\/)/g, (_, a, b) => a + G.base + b)); if (r.s !== 200 || !un(r).equals(want)) wrong.push([u, r.s]); if (/immutable/.test(r.h['cache-control'])) cached++; }
  eq([wrong, cached], [[], some.length], 'each file, packed or not, is the one on the disk and may be kept'); ok(some.length > 80, 'many of them', some.length);
  const one = pre.find((u) => u.endsWith('.js')), other = one.replace(G.id, G.id === 'aaaaaaaaaaaa' ? 'bbbbbbbbbbbb' : 'aaaaaaaaaaaa'), r = await ask(other); eq([r.s, /immutable|max-age=[1-9]/.test(r.h['cache-control'] || '')], [410, false], 'the name of another version gives nothing, and that is not kept');
  for (const u of [G.base + '/assets/../server/web.mjs', G.base + '/assets/%2e%2e/%2e%2e/server/web.mjs', G.base + '/server/users.mjs', G.base + '/api/me', G.base + '/shop/../users.mjs', G.base + '/p/' + p]) { const x = await ask(u, { as: S }); ok(x.s >= 400 && !/immutable/.test(x.h['cache-control'] || ''), 'nothing else is under the name: ' + u, x.s); }
}
{ // a page of another version may not go on
  const x = await ask('/api/projects', { as: S, more: { 'X-DC-Program': 'aaaaaaaaaaaa' } }); eq([x.s, JSON.parse(x.b).error], [409, 'program'], 'a request from an older page is not done'); eq((await ask('/api/projects', { as: S, more: { 'X-DC-Program': G.id } })).s, 200, 'one from this version is');
}
{ // before a thread is started the disk is looked at anew, also right after another look: the thread reads the files itself
  const real = G.changed, seen = []; let answer = () => false; G.changed = function (now, anew) { seen.push(anew === true); return answer(); }; const code = (job) => job().then(() => 'opened', (e) => e.code), user = users.byName('boss'), until = async (f) => { for (let i = 0; i < 200 && !f(); i++) await new Promise((r) => setTimeout(r, 25)); };
  await until(() => !projects.rooms.size); eq([await code(() => projects.ask(p, 'info')), seen.length > 0 && seen.every(Boolean)], ['opened', true], 'looked at anew'); await projects._end(p);
  let n = 0; answer = () => ++n > 1; eq([await code(() => projects.ask(p, 'info')), projects.rooms.size], ['changed', 0], 'an update while the thread was being started: it does not go on'); n = 0; const list = projects.list().length; eq([await code(() => projects.make({ name: 'New', user })), projects.list().length], ['changed', list], 'nor is a project made by one'); answer = () => false; eq(await code(() => projects.ask(p, 'info')), 'opened', 'and afterwards it opens'); G.changed = real;
}
web.close(); await projects.stop();

{ // an update, on a copy: links to the files, what is changed is a file of its own
  const at = path.join(TMP, 'tree'), put = (rel) => { const to = path.join(at, rel), from = path.join(HERE, rel); fs.mkdirSync(path.dirname(to), { recursive: true }); if (/^server|serve\.mjs$/.test(rel)) return fs.copyFileSync(from, to); try { fs.symlinkSync(from, to); } catch { fs.copyFileSync(from, to); } };
  const walk = (rel) => { for (const e of fs.readdirSync(path.join(HERE, rel), { withFileTypes: true })) { const r = rel + '/' + e.name; if (r === 'app/help') continue; if (e.isDirectory()) walk(r); else put(r); } };
  for (const d of ['app', 'server', 'devshell/site']) walk(d); for (const f of ['devshell/index.html', 'devshell/app.json', 'devshell/serve.mjs']) put(f);
  const run = (code) => { fs.writeFileSync(path.join(at, 'try.mjs'), `import fs from 'node:fs'; import path from 'node:path'; const at = ${JSON.stringify(at)}, { Program, fileOf } = await import(${JSON.stringify(pathToFileURL(path.join(at, 'server/program.mjs')).href)}), file = path.join(at, 'app/csv.js'), css = path.join(at, 'app/dev.css'), out = {}, own = (f, t) => { fs.rmSync(f); fs.writeFileSync(f, t); };\n${code}\nconsole.log(JSON.stringify(out));`); const r = spawnSync(process.execPath, [path.join(at, 'try.mjs')], { encoding: 'utf8' }); try { return JSON.parse(r.stdout.trim().split('\n').pop()); } catch { return { failed: (r.stderr || r.stdout).slice(0, 500) }; } };
  const r = run(`const P = new Program(), late = () => Date.now() + 1e6 * ++n, packs = { get: async () => null }; let n = 0; out.id = P.id; out.quiet = P.changed(late());
    const text = fs.readFileSync(file, 'utf8'); own(file, text); fs.utimesSync(file, 1, 1); out.touched = P.changed(late()); { const t = Date.now() + 1e9; P.changed(t); fs.writeFileSync(file, text + '//'); out.waits = P.changed(t + 1); out.anew = P.changed(t + 1, true); fs.writeFileSync(file, text); P.changed(t + 2, true); } out.same = new Program().id === P.id;
    fs.writeFileSync(file, text + '// new\\n'); out.changed = P.changed(late()); out.newId = new Program().id !== P.id; out.code = await P.file(file, null, packs).then(() => 'given', (e) => e.code); out.other = await P.file(path.join(at, 'app/model.js'), null, packs).then((r) => r.body.length > 0);
    fs.writeFileSync(file, text.replace('export', 'Export')); out.sameSize = await P.file(file, null, packs).then(() => 'given', (e) => e.code);
    fs.writeFileSync(file, text); out.back = P.changed(late()); out.givenAgain = await P.file(file, null, packs).then((r) => r.body.toString() === text);
    fs.writeFileSync(path.join(at, 'app/brand-new.js'), 'x'); out.unknown = await P.file(path.join(at, 'app/brand-new.js'), null, packs).then(() => 'given', (e) => e.code); fs.rmSync(path.join(at, 'app/brand-new.js'));
    fs.rmSync(file); out.gone = P.changed(late()); out.goneCode = await P.file(file, null, packs).then(() => 'given', (e) => e.code); fs.writeFileSync(file, text);`);
  const { id, ...rest } = r; ok(/^[0-9a-f]{12}$/.test(id || ''), 'it has a name', r);
  eq(rest, { quiet: false, touched: false, waits: false, anew: true, same: true, changed: true, newId: true, code: 'changed', other: true, sameSize: 'changed', back: false, givenAgain: true, unknown: 'changed', gone: true, goneCode: 'changed' }, 'the same files keep the name; a changed, new or missing one is never given under it, also when its size is the same');
}
done('team-program');
