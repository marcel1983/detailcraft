/* SPDX-License-Identifier: Apache-2.0 */
/**
 * removed.mjs — the projects taken off the server (server/): each is a folder in removed/, named <id>-<when, in ms>, whole as it was, with a removed.json that says when and by whom. They can be brought back;
 * the program never deletes one.
 *
 *   const R = new Removed(projects, dir)          projects.mjs makes it: P.remove, P.removedList, P.restore
 *   await R.put(id, by) → key                     the note, then the folder in one step. A power cut in between: it is still a project, and the note counts for nothing
 *   R.keys(strict) → [{ key, id }]                strict: it throws when the folder is there and cannot be looked into
 *   R.list() → [{ key, id, name, at, by, bytes, made }]      the newest first; only folders with a name of ours, never a link. by: '' when nobody wrote it down
 *   await R.back(key, name, lang) → { id, name, known }     the same id, so what was made for it still fits: work kept in a window, copies taken before. known false: its list of people could not be read; the
 *        file is kept beside as damaged-project-…
 *        the new name goes in first, then the folder in one step. Refused, and nothing is moved: `gone`, `here` the project is there, `name`, `taken`, `many`, `damaged` no sound model file, `unread` this program
 *        cannot read it (`say`: why, in the language of who asks), `held` the computer does not let the folder go, `stopped` it is on its way already
 *   await R.copyTo(key, to, the one before) → { bytes, written, lost, unread }     for the daily copy: every file as it is, the damaged ones too
 *   await copyAll(from, to, prev) → { bytes, written, unread }      what is the same in `prev` is linked to it, where the disk can do that; the rest is written and read back. unread: files or folders the disk
 *        did not give; the copy has what `prev` had of them, or lacks them. One of those stops no copy: nobody may be there to mend it, and the old copies would pile up until the disk is full
 */
import fs from 'node:fs';
import path from 'node:path';
import { makeDir, readJson, writeJson, writeSafe, syncDir, sum } from './disk.mjs';
import { size } from './copies.mjs';
import { cleanLine } from './users.mjs';

const KEY = /^[0-9a-f]{16}-\d{13}$/, HELD = new Set(['EPERM', 'EBUSY', 'EACCES']), TRIES = 5, NOTE = 'removed.json';
const fail = (code, more) => Object.assign(new Error(code), { code, ...more }), wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
const iso = (v) => (typeof v === 'string' && !Number.isNaN(Date.parse(v)) ? new Date(v).toISOString() : '');

/** Not the fault of the file: it went meanwhile, or this computer has too much to do. */
const OURS = new Set(['ENOENT', 'EMFILE', 'ENFILE', 'ENOMEM']);

/** In one step, or not at all. Another program (one that looks for viruses) may hold a folder for a moment. */
export async function moveDir(from, to, pause = 200) {
  for (let i = 1; ; i++) {
    if (fs.existsSync(to)) throw fail('here');
    try { fs.renameSync(from, to); break; } catch (e) { if (!HELD.has(e.code)) throw e; if (i >= TRIES) throw fail('held'); await wait(pause * i); }
  }
  syncDir(path.dirname(to)); syncDir(path.dirname(from));
}

/** Whether what a project.json says of its people can be used: a list, also an empty one. */
export const hasPeople = (p) => !!p && !Array.isArray(p) && !!p.people && typeof p.people === 'object' && !Array.isArray(p.people);

export class Removed {
  constructor(projects, dir) { this.P = projects; this.dir = dir; this.sizes = new Map(); }

  put(id, by = '') {
    const P = this.P, from = P.folder(id), p = P.get(id);
    if (P.moving.has(id)) throw fail('stopped');
    return P.move(id, async () => {
      await P._end(id); while (P.copying.has(id)) await P.copying.get(id);
      makeDir(this.dir);
      let at = Date.now(); while (fs.existsSync(path.join(this.dir, id + '-' + at))) at++;
      const note = path.join(from, NOTE), key = id + '-' + at;
      try { writeJson(note, { at: new Date(at).toISOString(), by: cleanLine(by, 80), name: p.name }); } catch (e) { P.say('project ' + id + ': who took it off could not be written down: ' + e.message); }   // a full disk: the folder's name still says when
      await moveDir(from, path.join(this.dir, key)); P.all.delete(id);
      return key;
    });
  }

  /** The folders of ours, without looking into them. */
  keys(strict = false) { try { return fs.readdirSync(this.dir, { withFileTypes: true }).filter((e) => e.isDirectory() && KEY.test(e.name)).map((e) => ({ key: e.name, id: e.name.slice(0, 16) })); } catch (e) { if (strict && e.code !== 'ENOENT') throw e; return []; } }
  /** What people call it. */
  nameOf(key) { return this.list().find((x) => x.key === key)?.name || key; }
  list() {
    const out = [];
    for (const { key, id } of this.keys()) {
      const dir = path.join(this.dir, key), p = readJson(path.join(dir, 'project.json'), {}), said = readJson(path.join(dir, NOTE), {}), at = new Date(Number(key.slice(17))).toISOString(), mine = iso(said.at) === at;   // a note from another time was left by a power cut
      if (!this.sizes.has(key)) this.sizes.set(key, size(dir));
      out.push({ key, id, name: cleanLine(p.name, 80) || cleanLine(said.name, 80), at, by: mine ? cleanLine(said.by, 80) : '', bytes: this.sizes.get(key), made: iso(p.made) });
    }
    return out.sort((a, b) => b.at.localeCompare(a.at) || a.key.localeCompare(b.key));
  }

  back(key, name, lang) {
    const P = this.P, x = this.list().find((k) => k.key === key);
    if (!x) throw fail('gone'); P._sound();
    if (P.moving.has(x.id)) throw fail('stopped');
    const dir = path.join(this.dir, key), to = path.join(P.dir, x.id), file = path.join(dir, 'project.json');
    const may = () => { if (P.all.has(x.id) || fs.existsSync(to)) throw fail('here'); return P.freeName(name === undefined ? x.name : name, x.id); };
    P.names.set(x.id, may());   // nobody else gets it while this is on its way
    return P.move(x.id, async () => {
      const w = P._worker(x.id, dir, lang); try { await w.ask('sound'); } finally { await w.kill(); }
      const n = may(), read = readJson(file), known = hasPeople(read), was = read && !Array.isArray(read) ? read : { made: '', by: '' }, next = { ...was, name: n, people: known ? was.people : {} };   // looked at again: that took a moment
      let old = null;
      if (!known || was.name !== n) { try { old = fs.readFileSync(file); } catch { /* there is none */ } if (!known && old) writeSafe(path.join(dir, 'damaged-project-' + Date.now() + '.json'), old); writeJson(file, next); }
      try { await moveDir(dir, to); } catch (e) { if (old) try { writeSafe(file, old); } catch { /* it keeps the new name */ } throw e; }
      this.sizes.delete(key); P.all.set(x.id, P.read(x.id, next)); try { fs.rmSync(path.join(to, NOTE), { force: true }); } catch { /* it counts for nothing there */ }
      return { id: x.id, name: n, known };
    }).finally(() => { P.names.delete(x.id); });
  }

  async copyTo(key, to, prev = null) {
    const x = this.list().find((k) => k.key === key); if (!x) throw fail('gone');
    const w = this.P._worker(x.id, path.join(this.dir, key));
    try { return { ...(await w.ask('copyAll', { to, prev })), lost: [] }; } finally { void w.kill(); }
  }
}

export async function copyAll(from, to, prev = null) {
  const out = { bytes: 0, written: 0, unread: [] }, read = (f) => fs.promises.readFile(f), keep = (e) => { if (OURS.has(e.code)) throw e; };
  const add = (r, under = '') => { out.bytes += r.bytes; out.written += r.written; out.unread.push(...r.unread.map((n) => under + n)); };
  makeDir(to); let list;
  try { list = fs.readdirSync(from, { withFileTypes: true }); } catch (e) { keep(e); if (prev && fs.existsSync(prev)) add({ ...(await copyAll(prev, to, prev)), unread: [] }); out.unread = ['.']; return out; }
  for (const e of list) {
    const a = path.join(from, e.name), b = path.join(to, e.name), c = prev && path.join(prev, e.name);
    if (e.isDirectory()) { add(await copyAll(a, b, c), e.name + '/'); continue; }
    if (!e.isFile()) continue;   // a link is nothing of ours
    const was = c ? await read(c).catch(() => null) : null; let d; try { d = await read(a); } catch (x) { keep(x); out.unread.push(e.name); if (!was) continue; d = was; }
    const h = sum(d); out.bytes += d.length;
    if (was && sum(was) === h) { try { fs.linkSync(c, b); continue; } catch { /* this disk cannot: written once more */ } }
    writeSafe(b, d); out.written += d.length; if (sum(await read(b)) !== h) throw new Error('the copy reads back different');
  }
  syncDir(to); return out;
}
