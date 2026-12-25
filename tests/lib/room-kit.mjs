/* SPDX-License-Identifier: Apache-2.0 */
/** room-kit.mjs — for the tests of the shop's server without a network: a project (server/room.mjs) in a folder of its own, and people at windows of their own, with the app's real session client. */
import path from 'node:path';
import fs from 'node:fs';
import os from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';
const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const HERE = fs.existsSync(path.join(REPO, '..', 'server')) ? path.join(REPO, '..') : path.join(REPO, '..', '..');
export const app = (f) => import(pathToFileURL(path.join(HERE, 'app', f)).href), srv = (f) => import(pathToFileURL(path.join(HERE, 'server', f)).href);
export const words = (lang = 'en') => JSON.parse(fs.readFileSync(path.join(HERE, 'app/lang', lang + '.json'), 'utf8'));
(await app('i18n.js')).init({ strings: words() });
export const Md = await app('model.js'), Live = await app('live.js'), { LiveClient, pack, unpack } = await app('live-client.js'), { Room } = await srv('room.mjs'), { Store } = await srv('store.mjs');
export const T = { pass: 0, fail: 0 }, ok = (c, m, x) => { if (c) T.pass++; else { T.fail++; console.log('FAIL ' + m + (x !== undefined ? ' — ' + String(JSON.stringify(x)).slice(0, 900) : '')); } };
export const done = (name) => { fs.rmSync(TMP, { recursive: true, force: true }); console.log(`${name}: ${T.pass} ok, ${T.fail} failed`); process.exit(T.fail ? 1 : 0); };
export const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'dc-team-'));
export const settle = async (n = 6) => { for (let i = 0; i < n; i++) await new Promise((r) => setTimeout(r, 12)); };
export const ALL = ['detail', 'issue', 'status', 'unlock', 'manage'], who = (name, rights = ALL, phases = null) => ({ id: name.toLowerCase().padEnd(16, '0'), name, rights, phases });
export const PID = 'ab'.repeat(8);
export const beam = (o = {}) => ({ type: 'beam', profile: 'W16X31', material: 'A992', position: 'middle', rotation: 0, start: [0, 0, 4000], end: [6000, 0, 4000], phase: 1, ...o });
export const column = (x, y, o = {}) => beam({ type: 'column', profile: 'W10X49', start: [x, y, 0], end: [x, y, 4000], ...o });
export const cast = (x, y, o = {}) => ({ kind: 'column', phase: 1, x, y, z0: 0, z1: 4000, w: 400, d: 400, ...o });
/** Every window has a clock of the test's own: K.now. */
export const K = { n: 0, line: 0, now: Date.now() };
export const open = (text) => { const m = new Md.Model(); m.load(text); return m; };
/** A file as somebody opens it in the program: its own block of numbers; `old`: as a program from before the blocks did. */
export const openAt = (text, old = false) => { const m = open(text); if (!old) m.takeIdBlock(); return m; };
export const go = (m, fn, label = 'x') => { let r; m.change(label, (tx) => { r = fn(tx); return true; }); return r; };
export function newRoom(text, limits = {}, dir = path.join(TMP, 'p' + ++K.n)) {
  if (text !== null) Store.make(dir, text, { by: 'Ana' });
  const lines = new Map(), R = new Room(new Store(dir), { now: () => K.now, limits, send: (c, m) => lines.get(c)?.(m), all: (m, x) => { for (const [k, f] of [...lines]) if (k !== x) f(m); }, drop: (c) => lines.get(c)?.drop?.() });
  R.opened = R.open(); R.lines = lines; R.dir = dir; return R;
}
/** One person at a window. p.cut = true: no net. */
export async function person(R, w, { resume = null, away = null } = {}) {
  const m = new Md.Model(Md.starterState('own')), live = Live.createLive(() => m), says = [], refused = [], p = { m, live, says, refused, cut: false, R, who: w };
  const transport = (h) => {
    const id = 'k' + ++K.line; let on = true; p.line = id;
    const f = (msg) => { const b = unpack(pack(msg)); queueMicrotask(() => { if (on && !p.cut) h.message(pack(b)); }); };
    f.drop = () => { if (!on) return; on = false; p.R.lines.delete(id); if (p.R.conns.has(id)) p.R.leave(id); h.close('gone', 1012); }; p.drop = f.drop;
    if (p.cut) { queueMicrotask(() => h.close('no net', 1006)); return { send() {}, close() {} }; }
    p.R.lines.set(id, f); queueMicrotask(() => h.open());
    return { send: (b) => { if (!on || p.cut) return; const x = unpack(b); if (x.t === 'hello') p.R.join(id, p.who, p.old ? { ...x.b, schema: p.old } : x.b); else p.R.message(id, x); }, close: () => { if (on) { on = false; p.R.lines.delete(id); if (p.R.conns.has(id)) p.R.leave(id); } } };
  };
  const c = p.c = new LiveClient({ adapter: live, transport, name: w.name, proof: { t: 'x', get away() { return p.away || away; } } }); c.tellSeen = true;
  if (resume) { c.c = resume.c; c.token = resume.token; c.everWelcomed = true; c.n = resume.n; c.q = 0; c.pending = resume.pending || []; }
  c.on('warn', (b) => says.push(b)); c.on('refused', (r) => refused.push(r));
  c.on('welcome', (b) => { if (b.catchup === 'snapshot' && b.done.length) c.pending = c.pending.filter((x) => !b.done.includes(x.n)); });
  live.bind(c); c.connect(); await settle();
  p.end = () => { c.leave(); live.unbind(); };
  /** The line is cut (he works on), and there again. */
  p.off = () => { p.away = { q: c.q, n: c.n }; p.cut = true; p.drop(); };
  p.on = async () => { p.away = p.away && { ...p.away, n: c.n }; p.cut = false; c.retryMs = 1; await settle(30); };
  return p;
}
export const same = (p, R) => p.live.hash() === R.live.hash();
export const why = (p) => p.says.filter((x) => x.dc === 'why').at(-1);
/** A copy brought back, everything answered with `take`. */
export function bring(R, text, w = who('Ana'), take = {}, q = null) { const l = R.plan(text, q, w, PID); if (l.need) return l; const seen = typeof take === 'function' ? take(l) : take, r = R.join3(l.id, seen, R.q, w, 'joined'); return { l, r, last: r }; }
