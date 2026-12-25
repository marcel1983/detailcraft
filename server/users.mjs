/* SPDX-License-Identifier: Apache-2.0 */
/**
 * users.mjs — the people of the server, their passwords and who is signed in. No password is ever written: only scrypt of it with a salt of its own; none goes to a log or an answer.
 *
 *   const U = new Users(dir)                 users.json, sessions.json
 *   U.list() · U.get(id) · U.byName(name)    { id, name, shown, admin, off, mustChange, made }
 *   await U.add({ name, shown, admin, password, mustChange }) · U.change(id, patch) · await U.setPassword(id, password, { mustChange })
 *   await U.check(name, password, from) → user   throws { code: 'wrong' | 'wait', seconds }. `from`: the address it comes from
 *   U.open(user, from) → { cookie, token }   a session: the cookie's secret is kept only as its sha256; the token goes with every request that changes something
 *   U.session(cookie) → { user, token } or null · U.close(cookie) · U.closeAll(userId, except)
 *   U.places(userId?) → [{ id, u, name, shown, from, made, seen }]   who is signed in and where from, the last used first; the id opens nothing · U.placeOf(key) · U.closePlace(id) → its key
 * Names are compared without case and accents joined (NFKC). A try with a name nobody has costs the same time.
 */
import crypto from 'node:crypto';
import path from 'node:path';
import fs from 'node:fs';
import { readJson, writeJson, sum } from './disk.mjs';

const COST = { N: 2 ** 15, r: 8, p: 1 }, IDLE = 12 * 3600e3, LONGEST = 7 * 24 * 3600e3, MAX_USERS = 500;
export const PASSWORD_MIN = 10, PASSWORD_MAX = 200;
export const cleanLine = (s, max) => String(s ?? '').normalize('NFKC').replace(/[\p{C}\p{Zl}\p{Zp}]/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
const keyOf = (name) => cleanLine(name, 60).toLowerCase();
const fail = (code, more = {}) => Object.assign(new Error(code), { code, ...more });
const equal = (a, b) => a.length === b.length && crypto.timingSafeEqual(a, b);

/** scrypt, two at a time: it takes 32 MB, and many tries at once must not take the computer's memory. */
let running = 0; const waiting = [];
async function scrypt(password, salt, cost) {
  if (running >= 2) { if (waiting.length >= 40) throw fail('busy'); await new Promise((r) => waiting.push(r)); }
  running++;
  try { return await new Promise((res, rej) => crypto.scrypt(password.normalize('NFKC'), salt, 32, { ...cost, maxmem: 128 * cost.N * cost.r * 2 }, (e, k) => (e ? rej(e) : res(k)))); }
  finally { running--; waiting.shift()?.(); }
}
async function seal(password) { const salt = crypto.randomBytes(16); return { alg: 'scrypt', ...COST, salt: salt.toString('hex'), key: (await scrypt(password, salt, COST)).toString('hex') }; }
const DUMMY = { alg: 'scrypt', ...COST, salt: '00'.repeat(16), key: '00'.repeat(32) };

/** How often one may try: five, then a wait that doubles up to 15 minutes. By name and address together, so nobody can shut another one out from his own desk; and a wider one by address, and by name.
 *  Only wrong passwords count. One that is being looked at takes a place until it is known: more at once than there are places left stand in line for them, so many tries at the same moment gain nothing. */
class Tries {
  constructor(now = Date.now) { this.by = new Map(); this.now = now; this.line = []; }
  static keys = (name, from) => [['p', keyOf(name) + '\n' + from, 5], ['a', from, 30], ['n', keyOf(name), 60]];
  wait(name, from) { let w = 0; for (const [k, v] of Tries.keys(name, from)) { const e = this.by.get(k + v); if (e && e.until > this.now()) w = Math.max(w, e.until - this.now()); } return Math.ceil(w / 1000); }
  /** A place for one try, when there is one; → done(was it wrong: true, false, null when it was not looked at). Throws 'wait' or 'busy'. */
  async begin(name, from) {
    const keys = Tries.keys(name, from);
    for (;;) {
      const seconds = this.wait(name, from); if (seconds) throw fail('wait', { seconds });
      if (!keys.some(([k, v, max]) => { const e = this.by.get(k + v); return e?.run > 0 && this._n(e) + e.run >= max; })) break;
      if (this.line.length >= 400) throw fail('busy'); await new Promise((ok) => this.line.push(ok));
    }
    const held = keys.map(([k, v]) => { const e = this.by.get(k + v) || { n: 0, until: 0, at: this.now() }; e.run = (e.run || 0) + 1; this.by.set(k + v, e); return e; });
    return (wrong) => { for (const e of held) e.run--; if (wrong) this.wrong(name, from); else if (wrong === false) this.right(name, from); for (const ok of this.line.splice(0)) ok(); };
  }
  /** How many count: an hour after the last wrong one they are forgotten, so a mistake now and then never adds up to a wait for everybody at one address. */
  _n(e) { return this.now() - Math.max(e.until || 0, e.at || 0) > 3600e3 ? 0 : e.n; }
  wrong(name, from) {
    const t = this.now();
    for (const [k, v, max] of Tries.keys(name, from)) { const e = this.by.get(k + v) || { n: 0, until: 0 }; e.n = this._n(e) + 1; e.at = t; if (e.n >= max) e.until = t + Math.min(900e3, 30e3 * 2 ** Math.min(10, e.n - max)); else e.until = 0; this.by.set(k + v, e); }
    if (this.by.size > 5000) for (const [k, e] of this.by) if (!e.run && e.until < t && t - e.at > 900e3) this.by.delete(k);
    if (this.by.size > 20000) for (const [k, e] of this.by) if (!e.run) this.by.delete(k);
  }
  right(name, from) { const k = 'p' + Tries.keys(name, from)[0][1], e = this.by.get(k); if (e?.run) { e.n = 0; e.until = 0; } else this.by.delete(k); }
}

export class Users {
  constructor(dir, { now = Date.now } = {}) {
    this.file = path.join(dir, 'users.json'); this.sfile = path.join(dir, 'sessions.json'); this.now = now; this.tries = new Tries(now);
    this.reload();
    this.sessions = new Map();
    for (const s of readJson(this.sfile, { list: [] }).list || []) if (typeof s?.h === 'string' && this._fresh(s) && this.users.has(s.u)) this.sessions.set(s.h, s);
  }
  reload() { const f = readJson(this.file, { list: [] }); this.users = new Map((f.list || []).filter((u) => /^[0-9a-f]{16}$/.test(u?.id) && u.hash).map((u) => [u.id, u])); }
  /** On the disk first, then it counts: with a full disk nothing changes by half. */
  _save(u) { const next = new Map(this.users).set(u.id, u); writeJson(this.file, { list: [...next.values()] }); this.users = next; }
  /** Who is signed in counts at once; what cannot be written now is with the next one (`late`): nobody is kept out by a full disk. The old list goes, so that nobody who was signed out comes back with it; after a restart one signs in again. */
  _saveSessions() { try { writeJson(this.sfile, { list: [...this.sessions.values()] }); this.late = false; } catch { this.late = true; fs.rmSync(this.sfile, { force: true }); } }
  again() { if (this.late) this._saveSessions(); }
  _fresh(s) { const t = this.now(); return t - s.seen < IDLE && t - s.made < LONGEST; }

  static out = (u) => u && { id: u.id, name: u.name, shown: u.shown || u.name, admin: !!u.admin, off: !!u.off, mustChange: !!u.mustChange, made: u.made };
  list() { return [...this.users.values()].map(Users.out).sort((a, b) => a.name.localeCompare(b.name)); }
  get(id) { return Users.out(this.users.get(id)); }
  byName(name) { const k = keyOf(name); for (const u of this.users.values()) if (keyOf(u.name) === k) return Users.out(u); return null; }
  static goodPassword(p, name = '') { return typeof p === 'string' && p.length >= PASSWORD_MIN && p.length <= PASSWORD_MAX && keyOf(p) !== keyOf(name) && new Set(p).size >= 4; }

  async add({ name, shown = '', admin = false, password, mustChange = true }) {
    const n = cleanLine(name, 40);
    if (n.length < 2) throw fail('name');
    if (this.byName(n)) throw fail('taken');
    if (this.users.size >= MAX_USERS) throw fail('many');
    if (!Users.goodPassword(password, n)) throw fail('password');
    const hash = await seal(password);
    if (this.byName(n)) throw fail('taken');
    const u = { id: crypto.randomBytes(8).toString('hex'), name: n, shown: cleanLine(shown, 60) || n, admin: !!admin, off: false, mustChange: !!mustChange, made: new Date().toISOString(), hash };
    this._save(u);
    return Users.out(u);
  }
  change(id, patch) {
    const u = this.users.get(id);
    if (!u) throw fail('gone');
    const next = { ...u, ...('shown' in patch ? { shown: cleanLine(patch.shown, 60) || u.name } : {}), ...('admin' in patch ? { admin: !!patch.admin } : {}), ...('off' in patch ? { off: !!patch.off } : {}) };
    if (u.admin && !u.off && (!next.admin || next.off) && ![...this.users.values()].some((x) => x.id !== id && x.admin && !x.off)) throw fail('last-admin');
    this._save(next);
    if (next.off) this.closeAll(id);
    return Users.out(next);
  }
  async setPassword(id, password, { mustChange = false } = {}) {
    const u = this.users.get(id);
    if (!u) throw fail('gone');
    if (!Users.goodPassword(password, u.name)) throw fail('password');
    const hash = await seal(password);
    this._save({ ...this.users.get(id), hash, mustChange: !!mustChange });
  }
  async matches(id, password) { const h = this.users.get(id)?.hash; return !!h && typeof password === 'string' && password.length <= PASSWORD_MAX && equal(await scrypt(password, Buffer.from(h.salt, 'hex'), { N: h.N, r: h.r, p: h.p }), Buffer.from(h.key, 'hex')); }
  async check(name, password, from) {
    const done = await this.tries.begin(name, from); let wrong = null;
    try {
      const u = this.byName(name), h = this.users.get(u?.id)?.hash || DUMMY, ok = typeof password === 'string' && password.length <= PASSWORD_MAX && equal(await scrypt(password, Buffer.from(h.salt, 'hex'), { N: h.N, r: h.r, p: h.p }), Buffer.from(h.key, 'hex'));
      wrong = !ok || !u || u.off; if (!wrong) return u;
    } finally { done(wrong); }
    const w = this.tries.wait(name, from); throw w ? fail('wait', { seconds: w }) : fail('wrong');
  }

  open(user, from = '') {
    const cookie = crypto.randomBytes(32).toString('base64url'), t = this.now(), s = { h: sum(cookie), u: user.id, token: crypto.randomBytes(24).toString('base64url'), made: t, seen: t, ...(from ? { from: cleanLine(from, 45) } : {}) };
    const mine = [...this.sessions.values()].filter((x) => x.u === user.id).sort((a, b) => a.seen - b.seen);
    for (const x of mine.slice(0, Math.max(0, mine.length - 19))) this.sessions.delete(x.h);   // twenty places at most
    for (const [k, x] of this.sessions) if (!this._fresh(x)) this.sessions.delete(k);
    this.sessions.set(s.h, s); this._saveSessions();
    return { cookie, token: s.token };
  }
  session(cookie) {
    if (typeof cookie !== 'string' || !/^[A-Za-z0-9_-]{43}$/.test(cookie)) return null;
    const s = this.sessions.get(sum(cookie)), u = s && this.users.get(s.u);
    if (!s || !this._fresh(s) || !u || u.off) return null;
    if (this.now() - s.seen > 300e3) { s.seen = this.now(); this._saveSessions(); }
    return { user: Users.out(u), token: s.token, key: s.h };
  }
  /** Is the session with this key (session().key) still one? An open project asks now and then; being in it counts as use. */
  alive(key) { const s = this.sessions.get(key), u = s && this.users.get(s.u); if (!s || !u || u.off || !this._fresh(s)) return false; if (this.now() - s.seen > 300e3) { s.seen = this.now(); this._saveSessions(); } return true; }
  placeOf(key) { return typeof key === 'string' ? key.slice(0, 16) : ''; }
  places(userId = null) { return [...this.sessions.values()].filter((s) => this._fresh(s) && (userId === null || s.u === userId)).map((s) => ({ s, w: Users.out(this.users.get(s.u)) })).filter((x) => x.w && !x.w.off).sort((a, b) => b.s.seen - a.s.seen).map(({ s, w }) => ({ id: this.placeOf(s.h), u: w.id, name: w.name, shown: w.shown, from: cleanLine(s.from, 45), made: s.made, seen: s.seen })); }
  closePlace(id) { const s = [...this.sessions.values()].find((x) => this.placeOf(x.h) === id); if (!s) return null; this.close(s.h); return s.h; }
  close(key) { if (this.sessions.delete(key)) this._saveSessions(); }
  closeAll(userId, except = null) { for (const [k, s] of this.sessions) if (s.u === userId && k !== except) this.sessions.delete(k); this._saveSessions(); }
}
