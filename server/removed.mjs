/* SPDX-License-Identifier: Apache-2.0 */
/**
 * removed.mjs — the projects taken off the server (server/): each is a folder in removed/, named <id>-<when, in ms>, whole as it was, with a removed.json that says when and by whom. They can be brought back;
 * the program never deletes one.
 *
 *   const R = new Removed(projects, dir)          projects.mjs makes it: P.remove, P.removedList, P.restore
 *   await R.put(id, by) → key                     the note, then the folder in one step. A power cut in between: it is still a project, and the note counts for nothing
 *   R.keys() → [{ key, id }]                      R.list() → [{ key, id, name, at, by, bytes, made }]      the newest first; only folders with a name of ours, never a link. by: '' when nobody wrote it down
 *   await R.back(key, name) → { id, name, known }     the same id, so what was made for it still fits: work kept in a window, copies taken before. known false: its list of people could not be read
 *        the new name goes in first, then the folder in one step. Refused, and nothing is moved: `gone`, `here` the project is there, `name`, `taken`, `many`, `damaged` no sound model file, `unread` this program
 *        cannot read it, `held` the computer does not let the folder go, `stopped` it is on its way already
 *   await R.copyTo(key, to, the one before) → { bytes, written, lost }     for the daily copy: every file as it is, the damaged ones too
 *   await copyAll(from, to, prev) → { bytes, written }      what is the same in `prev` is linked to it, where the disk can do that; the rest is written and read back
 */
import fs from 'node:fs';
import path from 'node:path';
import { makeDir, readJson, writeJson, writeSafe, syncDir, sum } from './disk.mjs';
import { size } from './copies.mjs';
import { cleanLine } from './users.mjs';

const KEY = /^[0-9a-f]{16}-\d{13}$/, HELD = new Set(['EPERM', 'EBUSY', 'EACCES']), TRIES = 5, NOTE = 'removed.json';
const fail = (code, more) => Object.assign(new Error(code), { code, ...more }), wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
const iso = (v) => (typeof v === 'string' && !Number.isNaN(Date.parse(v)) ? new Date(v).toISOString() : '');

/** In one step, or not at all. Another program (one that looks for viruses) may hold a folder for a moment. */
export async function moveDir(from, to, pause = 200) {
  for (let i = 1; ; i++) {
    if (fs.existsSync(to)) throw fail('here');
    try { fs.renameSync(from, to); break; } catch (e) { if (!HELD.has(e.code)) throw e; if (i >= TRIES) throw fail('held'); await wait(pause * i); }
  }
  syncDir(path.dirname(to)); syncDir(path.dirname(from));
}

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
  keys() { try { return fs.readdirSync(this.dir, { withFileTypes: true }).filter((e) => e.isDirectory() && KEY.test(e.name)).map((e) => ({ key: e.name, id: e.name.slice(0, 16) })); } catch { return []; } }
  list() {
    const out = [];
    for (const { key, id } of this.keys()) {
      const dir = path.join(this.dir, key), p = readJson(path.join(dir, 'project.json'), {}), said = readJson(path.join(dir, NOTE), {}), at = new Date(Number(key.slice(17))).toISOString(), mine = iso(said.at) === at;   // a note from another time was left by a power cut
      if (!this.sizes.has(key)) this.sizes.set(key, size(dir));
      out.push({ key, id, name: cleanLine(p.name, 80) || cleanLine(said.name, 80), at, by: mine ? cleanLine(said.by, 80) : '', bytes: this.sizes.get(key), made: iso(p.made) });
    }
    return out.sort((a, b) => b.at.localeCompare(a.at) || a.key.localeCompare(b.key));
  }

  back(key, name) {
    const P = this.P, x = this.list().find((k) => k.key === key);
    if (!x) throw fail('gone');
    if (P.moving.has(x.id)) throw fail('stopped');
    const dir = path.join(this.dir, key), to = path.join(P.dir, x.id), file = path.join(dir, 'project.json');
    const may = () => { if (P.all.has(x.id) || fs.existsSync(to)) throw fail('here'); return P.freeName(name === undefined ? x.name : name); };
    may();
    return P.move(x.id, async () => {
      const w = P._worker(x.id, dir); try { await w.ask('sound'); } finally { await w.kill(); }
      const n = may(), was = readJson(file), next = { ...(was || { made: '', by: '', people: {} }), name: n };   // looked at again: that took a moment
      let old = null;
      if (!was || was.name !== n) { try { old = fs.readFileSync(file); } catch { /* there is none */ } if (!was && old) writeSafe(path.join(dir, 'damaged-project-' + Date.now() + '.json'), old); writeJson(file, next); }
      try { await moveDir(dir, to); } catch (e) { if (old) try { writeSafe(file, old); } catch { /* it keeps the new name */ } throw e; }
      this.sizes.delete(key); P.all.set(x.id, P.read(x.id, next)); try { fs.rmSync(path.join(to, NOTE), { force: true }); } catch { /* it counts for nothing there */ }
      return { id: x.id, name: n, known: !!was };
    });
  }

  async copyTo(key, to, prev = null) {
    const x = this.list().find((k) => k.key === key); if (!x) throw fail('gone');
    const w = this.P._worker(x.id, path.join(this.dir, key));
    try { return { ...(await w.ask('copyAll', { to, prev })), lost: [] }; } finally { void w.kill(); }
  }
}

export async function copyAll(from, to, prev = null) {
  const out = { bytes: 0, written: 0 }, read = (f) => fs.promises.readFile(f);
  makeDir(to);
  for (const e of fs.readdirSync(from, { withFileTypes: true })) {
    const a = path.join(from, e.name), b = path.join(to, e.name), c = prev && path.join(prev, e.name);
    if (e.isDirectory()) { const r = await copyAll(a, b, c); out.bytes += r.bytes; out.written += r.written; continue; }
    if (!e.isFile()) continue;   // a link is nothing of ours
    const d = await read(a), h = sum(d), was = c ? await read(c).catch(() => null) : null; out.bytes += d.length;
    if (was && sum(was) === h) { try { fs.linkSync(c, b); continue; } catch { /* this disk cannot: written once more */ } }
    writeSafe(b, d); out.written += d.length; if (sum(await read(b)) !== h) throw new Error('the copy reads back different');
  }
  syncDir(to); return out;
}
