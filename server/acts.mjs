/* SPDX-License-Identifier: Apache-2.0 */
/**
 * acts.mjs — what people did that is not in the model (server/): who may do what, how large deletes are asked, names, versions, copies taken, a project taken off or brought back; and for the server itself who
 * signed in and what was done with the people. The model's own history is its journal (store.mjs, history.mjs). Lines are only ever added; no page and no request changes or removes one.
 *
 *   acts.log, in the project's folder and in the data folder: one line for each, as in a journal (disk.mjs line): { n, at, u, by, k, … }. From ROLL bytes on it gets the name acts-<its last n>.log and a new one is begun; the old ones stay
 *   const A = new Acts({ dir, projects, say })
 *   A.around(project, act, job)        for what is done at once: the line first, then the job; when the line cannot be written nothing is done ({ code: 'space' } on a full disk), and when the job fails the line goes again
 *   A.after(project | null | { dir }, act)     for what is done already: when it cannot be written now (a full disk, a folder that lets nobody write) it is tried again with the next one and every now and then (A.again()),
 *                                      with the time it had. It holds up only the lines of its own folder. null: the server's own
 *   A.waiting() → { n, since, of: [{ project } | {}] } | null      the lines that wait, for the state page. They are also in acts-late.json in the data folder, where that can be written, so that a restart does not lose them
 *   A.list(project | null, { before, from, to, u, kinds, most }) → [act]     the newest first, clean, with their n; { k: 'lost', lines, n, at } stands where lines cannot be read
 *   A.people(project) → [{ u, name }]
 *   KINDS of a project: made, name, rights, guard, zone, keep, letgo, copy, file, removed, restored, and of pieces reserved for a time (reserve.mjs): reserve, relonger, freed, and of changes on them (requests.mjs): asked, letin, askno    of the server: signin, user, useradd, password, made, removed, restored, copynow
 */
import fs from 'node:fs';
import path from 'node:path';
import { line, readLines, writeSafe, writeJson, readJson, syncDir, ACTS } from './disk.mjs';
import { cleanLine } from './users.mjs';
import { cleanRights } from '../app/central-rights.js';
import { cleanZone } from '../app/zone-shape.js';

export const ROLL = 2e6, KINDS = new Set(['made', 'name', 'rights', 'guard', 'zone', 'keep', 'letgo', 'copy', 'file', 'removed', 'restored', 'signin', 'user', 'useradd', 'password', 'copynow', 'reserve', 'relonger', 'freed', 'asked', 'letin', 'askno']);
const NOW = 'acts.log', WAIT = 'acts-late.json', LATE = 1000, FULL = new Set(['ENOSPC', 'EDQUOT']);
const ZONE = /^zn-[1-9]\d{0,8}$/, num = (v) => (Number.isSafeInteger(v) && v >= 0 ? v : null), bool = (v) => v === true;
const rights = (v) => (v && typeof v === 'object' ? (v.newer ? { newer: true } : cleanRights(v)) : null), guard = (v) => (v && typeof v === 'object' ? { on: bool(v.on), who: v.who === 'manage' ? 'manage' : 'ask' } : null);
/** As it is shown: what a hand or a bad disk put in the file is a text or nothing. */
export function cleanAct(v) {
  const o = { n: num(v.n) ?? 0, at: typeof v.at === 'string' && !Number.isNaN(Date.parse(v.at)) ? new Date(v.at).toISOString() : '', u: cleanLine(v.u, 40), by: cleanLine(v.by, 80), k: KINDS.has(v.k) ? v.k : 'other' };
  if (o.k === 'rights') { const z = v.zones && typeof v.zones === 'object' ? Object.fromEntries(Object.keys(v.zones).filter((k) => ZONE.test(k)).slice(0, 200).map((k) => [k, cleanLine(v.zones[k], 40)])) : null; return { ...o, who: cleanLine(v.who, 40), name: cleanLine(v.name, 80), from: rights(v.from), to: rights(v.to), ...(z ? { zones: z } : {}) }; }   // the names they had then
  if (o.k === 'zone') { const of = (x) => cleanZone(x).zone, a = of(v.from), b = of(v.to), form = (z) => (z ? { name: z.name, pts: z.pts, z: z.z, edge: z.edge } : null); return { ...o, id: ZONE.test(v.id) ? v.id : '', from: form(a), to: form(b) }; }
  if (o.k === 'guard') return { ...o, from: guard(v.from), to: guard(v.to) };
  if (o.k === 'user') return { ...o, name: cleanLine(v.name, 80), what: (Array.isArray(v.what) ? v.what : []).filter((x) => ['admin', 'noadmin', 'off', 'on', 'shown', 'password', 'out'].includes(x)) };
  if (['reserve', 'relonger', 'freed'].includes(o.k)) return { ...o, name: cleanLine(v.name, 80), count: num(v.count) ?? 0, until: num(v.until) ?? 0, label: cleanLine(v.label, 120), ...(o.k === 'freed' ? { how: ['time', 'own', 'manage', 'off', 'limits', 'back'].includes(v.how) ? v.how : 'time' } : {}) };
  if (['asked', 'letin', 'askno'].includes(o.k)) return { ...o, name: cleanLine(v.name, 200), count: num(v.count) ?? 0, label: cleanLine(v.label, 300), ...(num(v.q) ? { q: v.q } : {}), ...(o.k === 'letin' ? { how: ['in', 'free', 'with', 'self'].includes(v.how) ? v.how : 'in' } : {}) };
  if (o.k === 'other') return o;
  for (const [k, max] of [['name', 80], ['was', 80], ['label', 120], ['from', 64], ['when', 40]]) if (typeof v[k] === 'string' && v[k]) o[k] = cleanLine(v[k], max);
  if (num(v.q) !== null) o.q = v.q; if (bool(v.admin)) o.admin = true; if (bool(v.file)) o.file = true;
  return o;
}

export class Acts {
  constructor({ dir, projects, say = () => {}, now = Date.now, roll = ROLL }) { Object.assign(this, { dir, projects, say, now, roll }); this.read = new Map(); this.late = this._kept(); this.told = new Set(); if (this.late.length) this.again(); }
  /** What could not be written before the last stop: [project | null | { dir }, act]. A folder is named by where it is in the data folder. */
  _kept() {
    const l = readJson(path.join(this.dir, WAIT), []), of = (p) => (p === null || (typeof p === 'string' && /^[\w-]{1,64}$/.test(p)) ? p : typeof p?.in === 'string' && /^removed\/[\w-]{1,64}$/.test(p.in) ? { dir: path.join(this.dir, p.in) } : undefined);
    return (Array.isArray(l) ? l : []).filter((x) => Array.isArray(x) && of(x[0]) !== undefined && x[1] && KINDS.has(x[1].k)).slice(-LATE).map(([p, act]) => [of(p), act]);
  }
  _keep() {
    const file = path.join(this.dir, WAIT);
    try { if (this.late.length) writeJson(file, this.late.map(([p, act]) => [p && typeof p === 'object' ? { in: path.relative(this.dir, p.dir).split(path.sep).join('/') } : p, act])); else fs.rmSync(file, { force: true }); } catch { /* no room there either: they are still here */ }
  }
  waiting() { if (!this.late.length) return null; const of = [...new Map(this.late.map(([p]) => [typeof p === 'string' ? p : '', typeof p === 'string' ? { project: p } : {}])).values()]; return { n: this.late.length, since: this.late.map(([, a]) => a.at).sort()[0], of }; }
  _dir(p) { return p === null ? this.dir : typeof p === 'object' ? p.dir : this.projects.folder(p); }
  /** The files, the newest first. */
  _files(dir) { let l; try { l = fs.readdirSync(dir).filter((n) => ACTS.test(n)); } catch { return []; } return l.sort((a, b) => (a === NOW ? -1 : b === NOW ? 1 : b.localeCompare(a))).map((n) => path.join(dir, n)); }
  /** What is in a file; read once as long as it does not change. */
  _in(file) {
    let st; try { st = fs.statSync(file); } catch { return []; }
    const key = st.size + ' ' + st.mtimeMs + ' ' + st.ino, had = this.read.get(file); if (had?.key === key) { this.read.delete(file); this.read.set(file, had); return had.list; }
    const list = readLines(file); let n = 0; for (const x of list) if (x.v) n = x.v.n = num(x.v.n) ?? n + 1; else x.n = n;   // a stretch that cannot be read comes right after the line before it
    this.read.delete(file); this.read.set(file, { key, list }); for (const k of this.read.keys()) { if (this.read.size <= 12) break; this.read.delete(k); }
    return list;
  }
  _last(dir) { for (const f of this._files(dir)) { const l = this._in(f), x = l.findLast((y) => y.v); if (x) return x.v.n + (l.at(-1).bad ? 1 : 0); } return 0; }
  /** Writes it, on the disk when it returns. → what takes it away again */
  _add(dir, act) {
    const file = path.join(dir, NOW); let st = null; try { st = fs.statSync(file); } catch { /* the first one */ }
    const n = this._last(dir) + 1;
    if (st && st.size > this.roll) { const old = path.join(dir, `acts-${String(n - 1).padStart(12, '0')}.log`); if (!fs.existsSync(old)) { fs.renameSync(file, old); syncDir(dir); st = null; } }
    else if (st && st.nlink > 1) writeSafe(file, fs.readFileSync(file));   // a copy shares it: what is added from now on is of this one only
    const fd = fs.openSync(file, 'a+', 0o600); let size = 0;
    try {
      size = fs.fstatSync(fd).size; const end = Buffer.alloc(1); if (size) fs.readSync(fd, end, 0, 1, size - 1);
      const b = Buffer.from((size && end[0] !== 10 ? '\n' : '') + line({ n, at: new Date(this.now()).toISOString(), ...act })); let at = 0;   // after a line a power cut left without its end
      try { while (at < b.length) at += fs.writeSync(fd, b, at); fs.fsyncSync(fd); } catch (e) { try { fs.ftruncateSync(fd, size); } catch { /* it is a line that cannot be read, and said so */ } throw e; }
      if (!st) syncDir(dir);
      return () => { try { if (fs.statSync(file).size === size + b.length) fs.truncateSync(file, size); } catch { /* it stays */ } };
    } finally { fs.closeSync(fd); }
  }
  around(project, act, job) {
    this.again(); let back;
    try { back = this._add(this._dir(project), act); } catch (e) { throw FULL.has(e.code) ? Object.assign(new Error('space'), { code: 'space' }) : e; }
    try { return job(); } catch (e) { back(); throw e; }
  }
  after(project, act) {
    this.late.push([project, { at: new Date(this.now()).toISOString(), ...act }]); if (this.late.length > LATE) { this.late.shift(); this.say('acts: too many could not be written; the oldest was let go'); }
    this.again();
  }
  again() {
    if (!this.late.length) return; const stay = [], shut = new Set(), had = this.late.length, fresh = this.late.at(-1) !== this.newest;
    for (const x of this.late) {
      const [p, act] = x; let dir = '';
      try { dir = this._dir(p); if (shut.has(dir)) { stay.push(x); continue; } this._add(dir, act); this.told.delete(dir); }   // after one that waits the others of that folder wait too: they stay in order
      catch (e) {
        if (!dir || (e.code === 'ENOENT' && !fs.existsSync(dir))) { this.say('acts: its folder is gone: ' + act.k); continue; }
        shut.add(dir); stay.push(x); if (!this.told.has(dir)) this.say('acts: cannot be written now, tried again: ' + e.message); this.told.add(dir);
      }
    }
    this.late = stay; if (stay.length !== had || (stay.length && fresh)) this._keep(); this.newest = stay.at(-1);
  }

  list(project, { before = null, from = '', to = '', u = '', kinds = null, most = 200 } = {}) {
    const out = [], a = Date.parse(from), b = Date.parse(to); let dir; try { dir = this._dir(project); } catch { return out; }
    for (const f of this._files(dir)) for (const [i, x] of [...this._in(f).entries()].reverse()) {
      if (out.length >= most) return out;
      if (x.bad) { const l = this._in(f), near = l.slice(0, i).findLast((y) => y.v)?.v || l.slice(i + 1).find((y) => y.v)?.v, n = x.n + 0.5; if (before === null || n < before) out.push({ k: 'lost', lines: x.bad, n, at: near ? cleanAct(near).at : '' }); continue; }
      if (before !== null && x.v.n >= before) continue;
      const v = cleanAct(x.v), t = Date.parse(v.at); if ((kinds && !kinds.includes(v.k)) || (u && v.u !== u) || t < a || t > b) continue;
      out.push(v);
    }
    return out;
  }
  people(project) { const by = new Map(); let dir; try { dir = this._dir(project); } catch { return []; } for (const f of this._files(dir)) for (const x of [...this._in(f)].reverse()) if (x.v) { const v = cleanAct(x.v); if (v.u && !by.has(v.u)) by.set(v.u, v.by); } return [...by].map(([id, name]) => ({ u: id, name })); }
}
