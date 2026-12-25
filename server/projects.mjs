/* SPDX-License-Identifier: Apache-2.0 */
/**
 * projects.mjs — the projects of the server: who may do what in each, and the thread each open one runs in (room-worker.mjs). The folder of a project is named by the server (16 hex digits); a
 * name from outside is only ever looked up in the list.
 *
 *   const P = new Projects(dir, { strings(lang), say })
 *   P.list() · P.get(id) · P.whoIn(user, project) → { id, name, rights, phases, kinds, zones?, places? } or null (not on its list)
 *   await P.make({ name, text, user, lang }) → { project, warnings } · P.rename(id, name) · P.setPeople(id, userId, rights | null) · P.setGuard(id, guard) (large.mjs) · P.zonesOf(project), P.setZones(id, zones), P.usesZone(project, zone id) → [user id] (app/zones.js) · P.remove(id, by) → key   its folder is put aside in removed/, nothing is deleted
 *   P.removedList() · await P.restore(key, name, lang)      what was put aside, and one of them back on the list (removed.mjs)
 *   await P.whyNot(text, lang)        why a file is no model that can be read, in that language; '' when it is one. The thread of a project speaks the language of whoever opened it
 *   await P.ask(id, what, args)       a question to the project's thread, which is started when it is not running; throws { code }
 *   await P.copyTo(id, folder, the one before) → { bytes, written, lost }
 *   await P.join(id, conn, lang) · conn: { id, send(bytes), close(code), pause(), resume(), waiting, who, token }
 *   await P.stop()
 * A thread that takes longer than PATIENCE for one thing, or that runs out of memory, is stopped; the project opens again from the disk, where every edit that was told to anybody is.
 */
import path from 'node:path';
import fs from 'node:fs';
import crypto from 'node:crypto';
import { Worker } from 'node:worker_threads';
import { cleanRights, readRights, keepRights } from '../app/central-rights.js';
import { cleanGuard } from '../app/central-guard.js';
import { readZones } from '../app/zone-shape.js';
import { readJson, writeJson, makeDir, syncDir } from './disk.mjs';
import { cleanLine } from './users.mjs';
import { Removed, hasPeople } from './removed.mjs';

/** What project.json has that this program does not know is kept as it is: a newer server wrote it. */
const extra = ({ name, made, by, people, ...rest }) => rest;
const ID = /^[0-9a-f]{16}$/, PATIENCE = 90e3, QUIET = 120e3, LONG = 3600e3, MAX_OPEN = 24, MAX_PROJECTS = 2000, QUEUE = 48e6, QUEUE_N = 2000;
const fail = (code, more) => Object.assign(new Error(code), { code, ...more });

export class Projects {
  constructor(dir, { strings, say = () => {}, keep = 100, patience = PATIENCE, quiet = QUIET } = {}) {
    this.dir = makeDir(path.join(dir, 'projects')); this.removed = path.join(dir, 'removed'); this.strings = strings; this.say = say; this.keep = keep; this.patience = patience; this.quiet = quiet;
    this.all = new Map(); this.rooms = new Map(); this.copying = new Map(); this.closing = new Map(); this.moving = new Map(); this.moves = new Map(); this.names = new Map(); this.notes = []; this.off = new Removed(this, this.removed);
    for (const n of fs.readdirSync(this.dir)) { const p = ID.test(n) ? readJson(path.join(this.dir, n, 'project.json')) : null; if (p) { this.all.set(n, this.read(n, p)); if (!hasPeople(p)) this.notes.push({ project: n, code: 'nopeople', at: new Date().toISOString() }); } else if (ID.test(n)) this.notes.push({ project: n, code: 'noproject', at: new Date().toISOString() }); }
    this.timer = setInterval(() => this._watch(), 2000); this.timer.unref();
  }
  /** A project as its project.json says. */
  read(id, p) { return { more: extra(p), id, name: cleanLine(p.name, 80), made: p.made, by: p.by, people: p.people && typeof p.people === 'object' ? p.people : {} }; }
  folder(id) { if (!ID.test(id) || !this.all.has(id)) throw fail('gone'); return path.join(this.dir, id); }
  /** On the disk first, then it counts. */
  _save(p, patch = {}) { const next = { ...p, ...patch }; writeJson(path.join(this.folder(p.id), 'project.json'), { name: next.name, made: next.made, by: next.by, people: next.people, ...next.more }); Object.assign(p, patch); }
  list() { return [...this.all.values()].sort((a, b) => a.name.localeCompare(b.name)); }
  get(id) { return ID.test(id) ? this.all.get(id) || null : null; }
  whoIn(user, p) {
    if (!user || !p) return null;
    if (user.admin) return { id: user.id, name: user.shown, rights: cleanRights({ rights: ['detail', 'issue', 'status', 'unlock', 'manage'] }).rights, phases: null, kinds: null };
    if (!Object.hasOwn(p.people, user.id)) return null;
    const r = readRights(p.people[user.id]); return { id: user.id, name: user.shown, ...r, ...(r.zones ? { places: this.zonesOf(p).filter((z) => r.zones.includes(z.id)) } : {}) };
  }
  zonesOf(p) { if (!p.zonesRead || p.zonesRead.of !== p.more?.zones) p.zonesRead = { of: p.more?.zones, list: readZones(p.more?.zones) }; return p.zonesRead.list; }
  /** Each on the disk first; `refresh` then tells who is in. */
  setZones(id, zones, last = Number(this.get(id)?.more?.zoneLast) || 0) { const p = this.get(id); if (!p) throw fail('gone'); const { zones: _, ...rest } = p.more; this._save(p, { more: { ...rest, ...(zones.length ? { zones } : {}), zoneLast: Math.max(last, Number(rest.zoneLast) || 0, ...zones.map((z) => Number(z.id.slice(3)))) } }); }
  usesZone(p, zone) { return Object.keys(p.people).filter((u) => readRights(p.people[u]).zones?.includes(zone)); }
  /** Who may do what in it, everybody who can sign in: for the thread, which ends what somebody has reserved who is no longer there (reserve.mjs). null: nobody has said who there is (`users`). */
  _people(p, all = this.users?.()) { return all ? all.map((u) => this.whoIn(u, p)).filter((w) => w && !w.newer) : null; }
  /** Who works in which zones: for the thread, which knows only who is in (near.mjs). */
  _zoned(p) { const all = this.zonesOf(p); return Object.keys(p.people).flatMap((u) => { const r = readRights(p.people[u]); return r.zones?.length && r.rights.length ? [{ id: u, zones: all.filter((z) => r.zones.includes(z.id)) }] : []; }); }
  /** A name for one more project, clean and nobody else's, or it throws. `names`: those of the projects on their way to the list (id → name). */
  freeName(name, id = null) {
    const n = cleanLine(name, 80);
    if (!n) throw fail('name');
    if (this.all.size + [...this.names.keys()].filter((k) => k !== id).length >= MAX_PROJECTS) throw fail('many');
    return this._nobodys(n, id);
  }
  _nobodys(n, id) { if ([...this.list().map((p) => [p.id, p.name]), ...this.names].some(([k, x]) => k !== id && x.toLowerCase() === n.toLowerCase())) throw fail('taken'); return n; }
  async make({ name, text = '', user, lang }) {
    this._sound(); const n = this.freeName(name), id = crypto.randomBytes(8).toString('hex'), dir = path.join(this.dir, id); let w = null;
    this.names.set(id, n);
    try {
      makeDir(dir); w = this._worker(id, dir, lang);
      const r = await w.ask('make', { text, name: n, who: { id: user.id, name: user.shown } });
      this._sound(); const p = { id, name: n, made: new Date().toISOString(), by: user.shown, people: {}, more: { guard: { on: true, who: 'ask' } } };
      if (!user.admin) p.people[user.id] = { rights: ['detail', 'issue', 'status', 'unlock', 'manage'], phases: null };
      this.all.set(id, p); this._save(p); syncDir(this.dir);
      return { project: p, warnings: r.warnings };
    } catch (e) { this.all.delete(id); fs.rmSync(dir, { recursive: true, force: true }); throw e; }   // nothing of it was ever shown to anybody
    finally { this.names.delete(id); void w?.kill(); }
  }
  async whyNot(text, lang) { this._sound(); const w = this._worker('', this.dir, lang); try { await w.ask('read', { text }); return ''; } catch (e) { return e.say || ''; } finally { void w.kill(); } }
  rename(id, name) { const p = this.get(id), n = cleanLine(name, 80); if (!p) throw fail('gone'); if (!n) throw fail('name'); this._nobodys(n, id); this._save(p, { name: n }); }
  /** What a person may do in it; null takes him off the list. */
  setPeople(id, userId, rights) { const p = this.get(id); if (!p) throw fail('gone'); const { [userId]: _, ...rest } = p.people; this._save(p, { people: rights ? { ...rest, [userId]: keepRights(rights) } : rest }); }
  /** Whether large deletes are asked: null for a project from before there was a question, until somebody says so. */
  guardOf(p) { return cleanGuard(p.more?.guard); }
  setGuard(id, guard) { const p = this.get(id); if (!p) throw fail('gone'); this._save(p, { more: { ...p.more, guard: cleanGuard(guard) } }); const r = this.rooms.get(id); if (r) r.ask('guard', { guard: this.guardOf(p) }).catch(() => {}); }
  async remove(id, by) { return this.off.put(id, by); }
  removedList() { return this.off.list(); }
  async restore(key, name, lang) { return this.off.back(key, name, lang); }
  /** Its folder goes somewhere else: who asks for the project meanwhile waits. `moves` tells a copy that was being made that it has to look again. */
  move(id, job) {
    const said = () => this.moves.set(id, (this.moves.get(id) || 0) + 1), p = Promise.resolve().then(job);
    said(); this.moving.set(id, p.catch(() => {}).then(() => { said(); this.moving.delete(id); }));
    return p;
  }

  /** A thread reads the program from the disk: not when that is another one than this server runs (web.mjs says so), looked at now. Only copies are still made then: they are files. */
  _sound() { if (this.changed?.(true)) throw fail('changed'); }

  // ---- the threads ----
  _worker(id, dir, lang) {
    const w = new Worker(new URL('./room-worker.mjs', import.meta.url), { workerData: { dir, id, keep: this.keep, strings: this.strings(lang || 'en') }, resourceLimits: { maxOldGenerationSizeMb: 4096 }, stdout: false, stderr: false, execArgv: ['--disable-warning=MODULE_TYPELESS_PACKAGE_JSON'] }), waits = new Map();
    let n = 0, dead = null;
    const r = { w, conns: new Map(), busy: null, seen: Date.now(), ready: null,
      ask: (what, args) => new Promise((ok, no) => { if (dead) return no(dead); const k = ++n; waits.set(k, { ok, no, at: Date.now() + (what === 'copyRest' ? LONG : 0) }); w.postMessage({ id: k, do: what, args }); }),   // copyRest goes file by file, beside the others: it may take an hour
      kill: () => { dead ||= fail('stopped'); for (const x of waits.values()) x.no(dead); waits.clear(); return w.terminate(); },
      oldest: () => Math.min(Infinity, ...[...waits.values()].map((x) => x.at), ...[...r.conns.values()].filter((c) => c.asked).map((c) => c.asked)) };
    w.on('message', (m) => {
      if (m.id !== undefined) { const x = waits.get(m.id); waits.delete(m.id); if (!x) return; if (m.error) { if (m.error.code === 'failed') this.say('project ' + id + ': ' + m.error.trouble); x.no(fail(m.error.code, { say: m.error.say, more: m.error.more })); } else x.ok(m.ok); return; }
      if (m.bytes) { if (m.to !== null) this._send(r.conns.get(m.to), m.bytes); else for (const [k, c] of r.conns) if (k !== m.except && c.joined) this._send(c, m.bytes); return; }
      if (m.done !== undefined) { const c = r.conns.get(m.done); if (c) { c.queue -= m.size; c.count--; c.asked = c.count > 0 ? Date.now() : 0; if (c.held && c.queue < QUEUE / 2 && c.count < QUEUE_N / 2) { c.held = false; c.resume(); } } return; }
      if (m.drop !== undefined) { r.conns.get(m.drop)?.close(m.bad ? 1002 : 1012); return; }
      if (m.act) { this.onAct?.(id, m.act); return; }
      if (m.trouble) this.say('project ' + id + ': ' + m.trouble);
    });
    w.on('error', (e) => { dead = fail('stopped'); this.say('project ' + id + ': ' + String(e?.stack || e)); });
    w.on('exit', () => { dead ||= fail('stopped'); for (const x of waits.values()) x.no(dead); waits.clear(); if (this.rooms.get(id) === r) this.rooms.delete(id); for (const c of r.conns.values()) c.close(1012); });
    return r;
  }
  _send(c, bytes) { if (!c) return; if (c.waiting > 96e6) return c.close(1013); c.joined = true; c.send(bytes); }   // it takes nothing any more: it comes back and gets the model whole
  /** A copy of its files: by its thread when it is open, so nothing moves under it. Only its newest file and journal need that; who opens it does not wait for the rest. */
  async copyTo(id, to, prev = null) {
    const both = async (ask) => { const a = await ask('copyNow', { to }); return { rest: () => ask('copyRest', { to, prev, names: a.names }).then((b) => ({ bytes: a.bytes + b.bytes, written: a.bytes + b.written, lost: b.lost })) }; };
    while (this.moving.has(id) || (!this.rooms.has(id) && (this.closing.has(id) || this.copying.has(id)))) await (this.moving.get(id) || this.closing.get(id) || this.copying.get(id));
    if (this.rooms.has(id)) { const r = await this._room(id); return (await both(r.ask)).rest(); }
    const w = this._worker(id, this.folder(id)), first = both(w.ask).finally(() => { this.copying.delete(id); });
    this.copying.set(id, first.catch(() => {}));
    try { return await (await first).rest(); } finally { void w.kill(); }
  }
  async _room(id, lang) {
    while (this.moving.has(id) || this.closing.has(id) || this.copying.has(id)) await (this.moving.get(id) || this.closing.get(id) || this.copying.get(id));   // one thread at a time in a folder
    let r = this.rooms.get(id);
    if (!r) {
      if (this.stopped) throw fail('stopped'); this._sound();
      if (this.rooms.size >= MAX_OPEN) { const idle = [...this.rooms].find(([, x]) => !x.conns.size && x.oldest() === Infinity); if (!idle) throw fail('busy'); void this._end(idle[0]); }
      r = this._worker(id, this.folder(id), lang); this.rooms.set(id, r); const zoned = this._zoned(this.get(id)), people = this._people(this.get(id)); r.zoned = JSON.stringify(zoned); r.people = JSON.stringify(people);
      r.ready = r.ask('open', { guard: this.guardOf(this.get(id)), zoned, people }).then((o) => { this._sound(); for (const x of o.notes) this.notes.push({ project: id, ...x }); if (this.notes.length > 200) this.notes.splice(0, this.notes.length - 200); return o; });
      r.ready.catch(() => this._drop(id, r));
    }
    await r.ready; r.seen = Date.now();
    return r;
  }
  async ask(id, what, args) { this.folder(id); const r = await this._room(id); return r.ask(what, args); }
  async join(id, conn, lang) {
    const r = await this._room(id, lang);
    if (conn.closed) return;
    Object.assign(conn, { queue: 0, count: 0, asked: 0, held: false, joined: false, began: Date.now() }); r.conns.set(conn.id, conn);
    conn.take = (bytes) => { conn.queue += bytes.length; conn.count++; conn.asked ||= Date.now(); if (!conn.held && (conn.queue > QUEUE || conn.count > QUEUE_N)) { conn.held = true; conn.pause(); } r.w.postMessage({ conn: conn.id, who: conn.who, token: conn.token, bytes }, [bytes.buffer]); };
    conn.gone = () => { if (r.conns.delete(conn.id)) { r.seen = Date.now(); r.ask('leave', { conn: conn.id }).catch(() => {}); } };
    for (const b of conn.early.splice(0)) conn.take(b);
  }
  /** Rights changed: everybody of the project who is in gets his new ones, and who is off the list goes. `of(userId)` → the user, or null. */
  refresh(id, of) { const r = this.rooms.get(id), p = this.get(id); if (!r) return; const zoned = this._zoned(p), key = JSON.stringify(zoned); if (key !== r.zoned) { r.zoned = key; r.ask('zoned', { zoned }).catch(() => {}); } const people = this._people(p), list = JSON.stringify(people); if (people && list !== r.people) { r.people = list; r.ask('people', { people }).catch(() => {}); } for (const c of [...r.conns.values()]) { const who = this.whoIn(of(c.who.id), p); if (!who) c.close(4011); else { c.who = who; r.ask('who', { conn: c.id, who }).catch(() => {}); } } }
  peopleIn(id) { const r = this.rooms.get(id); return r ? [...new Set([...r.conns.values()].filter((c) => c.joined).map((c) => c.who.name))] : []; }
  _watch() {
    const t = Date.now();
    for (const [id, r] of this.rooms) {
      if (t - r.oldest() > this.patience) { this.say('project ' + id + ': took too long, started again'); this._drop(id, r); continue; }
      for (const c of r.conns.values()) if (!c.joined && t - c.began > 15e3) c.close(1008);
      if (!r.conns.size && r.oldest() === Infinity && t - r.seen > this.quiet) void this._end(id);
    }
  }
  /** Its thread is stopped as it is: what counts is on the disk. */
  _drop(id, r) { if (this.rooms.get(id) === r) this.rooms.delete(id); for (const c of [...r.conns.values()]) c.close(1012); return this._until(id, r.kill()); }
  _until(id, job) { const p = Promise.resolve(job).catch(() => {}).then(() => { if (this.closing.get(id) === p) this.closing.delete(id); }); this.closing.set(id, p); return p; }
  /** Closes an open project: it writes its model file first. */
  _end(id) {
    const r = this.rooms.get(id);
    if (!r) return this.closing.get(id);
    this.rooms.delete(id);
    for (const c of [...r.conns.values()]) c.close(1012);
    return this._until(id, (async () => { try { await Promise.race([r.ask('end'), new Promise((ok) => setTimeout(ok, 20e3).unref())]); } catch { /* it is stopped */ } await r.kill(); })());
  }
  async stop() { this.stopped = true; clearInterval(this.timer); await Promise.all([...this.rooms.keys()].map((id) => this._end(id))); await Promise.all([...this.closing.values(), ...this.moving.values()]); }
}
