/* SPDX-License-Identifier: Apache-2.0 */
/**
 * program.mjs — the program's own files as one version with one name (server/web.mjs), so that a browser may keep them for good and ask for none of them again.
 *
 *   const G = program()                the one of this folder, looked over once: the name is made from what is in the scripts, styles and words, and from the size and time of the rest (help, fonts, libraries' data)
 *   G.id                               12 hex digits. The files are given under /v/<id>/assets/… and /v/<id>/shop/…; the same files, put there again by a restart or a second download, keep the name of their contents
 *   G.changed(now, anew) → bool        is anything on the disk otherwise than when the server started? Looked at again after WAIT at the earliest, or at once with `anew`: before a thread is started, which reads the files itself. Then no page is given and no project is opened: old and new files would run together
 *   await G.file(path, how, packs) → { body, coding }        what goes out under the name: compared with what the name was made from, byte for byte where that was read, by size and time otherwise.
 *                                      Throws { code: 'changed', status: 409 }: a browser would keep a wrong one for a year. An address inside a style sheet gets the name too
 *   G.dress(html) → html               the page's addresses under the name, in its import map as well, and a line for every module its scripts need, so that the browser asks for all of them at once and not in steps
 *   importsOf(text) → [specifier]      what a module always needs (not what it asks for later)
 *
 * One module under two addresses would be two modules, each with a memory of its own: therefore the import map sends every address without the name to the one with it.
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { mapUrl } from '../devshell/serve.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), WAIT = 3000, WEB = path.join(ROOT, 'server', 'web');
const FOLDERS = ['app', 'devshell/site', 'devshell/vendor', 'server'], ALONE = ['devshell/index.html', 'devshell/app.json', 'devshell/serve.mjs'];
/** What is read whole for the name. The help of all languages is large and does nothing by itself: its size and time will do. */
const READ = /\.(?:m?js|css|json|inc|html|cmd)$/, HELP = path.join(ROOT, 'app', 'help') + path.sep;
const sum = (b) => crypto.createHash('sha256').update(b).digest('hex'), fail = () => Object.assign(new Error('changed'), { code: 'changed', status: 409 });
/** /shop/… beside what devshell/serve.mjs knows. */
export const SHOP = new Set(fs.readdirSync(WEB).filter((n) => /^[a-z-]+\.(js|css)$/.test(n)));
export const fileOf = (name) => { const own = /^\/shop\/([a-z-]+\.(?:js|css))$/.exec(name); return own ? (SHOP.has(own[1]) ? path.join(WEB, own[1]) : null) : mapUrl(name)?.file || null; };

const FROM = /(?:^|[;}\n])\s*(?:import\s*(?:[\w$*\s{},]+?from\s*)?|export\s*[\w$*\s{},]+?from\s*)(['"])([^'"\n]{1,300})\1/g;
export const importsOf = (text) => [...new Set([...text.matchAll(FROM)].map((m) => m[2]))];

export class Program {
  constructor() {
    this.files = new Map(); this.odd = new Set(); this.at = Date.now(); this.was = false;
    const add = (file) => { const st = fs.statSync(file), b = READ.test(file) && !file.startsWith(HELP) ? fs.readFileSync(file) : null; this.files.set(file, { size: b ? b.length : st.size, time: st.mtimeMs, sum: b && sum(b) }); };
    const walk = (dir) => { let l; try { l = fs.readdirSync(dir, { withFileTypes: true }); } catch { return; } for (const e of l) { const p = path.join(dir, e.name); if (e.isDirectory()) walk(p); else try { if (e.isFile() || fs.statSync(p).isFile()) add(p); } catch { /* it went meanwhile */ } } };
    for (const d of FOLDERS) walk(path.join(ROOT, ...d.split('/')));
    for (const f of ALONE) try { add(path.join(ROOT, ...f.split('/'))); } catch { /* there is none */ }
    const h = crypto.createHash('sha256');
    for (const f of [...this.files.keys()].sort()) { const e = this.files.get(f); h.update(path.relative(ROOT, f).split(path.sep).join('/') + '\0' + (e.sum || e.size + ' ' + e.time) + '\n'); }
    this.id = h.digest('hex').slice(0, 12); this.base = '/v/' + this.id;
  }
  /** Is this file still the one of the start? A new time alone is nothing when what is in it is the same. */
  _same(file, e, st) {
    if (st.size === e.size && st.mtimeMs === e.time) return true;
    if (!e.sum || st.size !== e.size) return false;
    try { if (sum(fs.readFileSync(file)) !== e.sum) return false; } catch { return false; }
    e.time = st.mtimeMs; return true;
  }
  _still(file) { const e = this.files.get(file); try { return this._same(file, e, fs.statSync(file)); } catch { return false; } }
  changed(now = Date.now(), anew = false) {
    if (!anew && now - this.at < WAIT && now >= this.at) return this.was;
    this.at = now; this.was = false;
    for (const f of this.odd) if (this._still(f)) this.odd.delete(f);
    if (this.odd.size) return (this.was = true);
    for (const [f, e] of this.files) if (e.sum && !this._still(f)) { this.odd.add(f); return (this.was = true); }
    return false;
  }
  _odd(file) { this.odd.add(file); this.was = true; return fail(); }
  /** The bytes that go out, or null when they are not those of the name. */
  _turn(file, e, b) {
    if (b.length !== e.size || (e.sum && sum(b) !== e.sum)) return null;
    return file.endsWith('.css') ? Buffer.from(b.toString('utf8').replace(/(url\(\s*['"]?)(\/assets\/)/g, (_, a, c) => a + this.base + c)) : b;
  }
  async file(file, how, packs) {
    const e = this.files.get(file); if (!e) throw fail();   // not there when the server started
    const st = await fs.promises.stat(file).catch(() => null); if (!st || !this._same(file, e, st)) throw this._odd(file);
    const z = how && await packs.get(file, st, how, { as: this.id, turn: (b) => this._turn(file, e, b) }); if (z) return { body: z, coding: how };
    const b = await fs.promises.readFile(file).catch(() => null), now = b && this._still(file) && this._turn(file, e, b); if (!now) throw this._odd(file);
    return { body: now, coding: null };
  }

  /** The address of a file as every script here says it, or '' when it is none of the program's. */
  _known(name) { const f = fileOf(name); return f && this.files.has(f) ? f : null; }
  dress(html) {
    const base = this.base, tag = (t) => t.replace(/(\s(?:src|href)=")(\/[^"]*)"/, (all, a, u) => (this._known(u) ? a + base + u + '"' : all));
    let map = {}; const entries = [];
    const skip = /<script\b[^>]*>[^]*?<\/script>|<link\b[^>]*>/g;   // a tag that is only a text in a script is none
    const seen = html.replace(skip, (part) => {
      if (part.startsWith('<link')) return tag(part);
      const end = part.indexOf('>') + 1, open = part.slice(0, end);
      if (/type="importmap"/.test(open)) { map = JSON.parse(part.slice(end, part.lastIndexOf('</script>'))).imports || {}; return '<!--map-->'; }
      const src = /\ssrc="(\/[^"]*)"/.exec(open)?.[1]; if (src && /type="module"/.test(open)) entries.push(src);
      if (/type="application\/json"/.test(open) && !/id="cc-lang"/.test(open)) return open + part.slice(end).replace(/"(\/assets\/)/g, (_, u) => '"' + base + u);   // what a script is told to read
      return tag(open) + part.slice(end);
    });
    const turned = {}; for (const [k, v] of Object.entries(map)) turned[k] = v.startsWith('/') ? base + v : v;
    for (const k of ['/assets/', '/shop/']) turned[k] ||= base + k;
    const json = JSON.stringify({ imports: turned }).replace(/</g, '\\u003c'), lines = `<script type="importmap">${json}</script>` + this.needed(entries, map).map((u) => `\n<link rel="modulepreload" href="${base}${u}">`).join('');
    return seen.includes('<!--map-->') ? seen.replace('<!--map-->', () => lines) : seen.replace('</head>', () => lines + '\n</head>');
  }
  /** Every module these ones always need, themselves too, the nearest first: their addresses without the name. */
  needed(entries, map = {}) {
    const key = entries.join('\n'); if (this._need?.key === key) return this._need.list;
    const prefixes = Object.keys(map).filter((k) => k.endsWith('/')).sort((a, b) => b.length - a.length), done = new Map(), list = [];   // done: by file, so that one with two names comes once
    const place = (s, from) => { const m = Object.hasOwn(map, s) ? map[s] : null, p = !m && prefixes.find((k) => s.startsWith(k)); if (m || p) return m || map[p] + s.slice(p.length); if (!/^\.{0,2}\//.test(s)) return null; try { return new URL(s, 'http://x' + from).pathname; } catch { return null; } };
    const go = entries.map((u) => place(u, '/'));
    for (let i = 0; i < go.length; i++) {
      const u = go[i], f = u && this._known(u); if (!f || done.has(f) || !/\.m?js$/.test(f)) continue;
      done.set(f, u); list.push(u);
      for (const s of importsOf(fs.readFileSync(f, 'utf8'))) { const v = place(s, u); if (v) go.push(v); }
    }
    this._need = { key, list }; return list;
  }
}
let one = null;
export const program = () => (one ||= new Program());
