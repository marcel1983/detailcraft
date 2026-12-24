/* SPDX-License-Identifier: Apache-2.0 */
/**
 * copies.mjs — copies of everything the server keeps, made by itself (server/). A copy is a folder laid out as the data folder is, so a server can be started on it as it stands; it is made
 * under another name and gets its own when it is whole and read back. Of each project it has everything: the model as it is, the versions, who changed what, what was joined. What did not change since
 * the copy before is the same file on the disk (a link), so a copy takes little more than what is new; each one can still be deleted by itself.
 *
 *   const C = new Copies(dir, projects, config.copies, say)
 *   await C.make(why) → { name, bytes } or throws { code: 'space' | 'failed' }     the oldest go when there are more than `keep`
 *   C.list() → [{ name, at, bytes, projects, missing, lost }]   lost: versions damaged in the project itself      C.last   what happened the last time      C.tick()   makes one when the last is older than `hours`
 */
import fs from 'node:fs';
import path from 'node:path';
import { makeDir, readJson, writeJson, writeSafe, room, syncDir } from './disk.mjs';

const NAME = /^copy-\d{8}-\d{6}$/, size = (dir) => { let n = 0; try { for (const e of fs.readdirSync(dir, { withFileTypes: true })) { const p = path.join(dir, e.name); n += e.isDirectory() ? size(p) : e.isFile() ? fs.statSync(p).size : 0; } } catch { /* gone meanwhile */ } return n; };
export { size };
export class Copies {
  constructor(dir, projects, { dir: to, keep, hours }, say = () => {}) { Object.assign(this, { dir, projects, to, keep, hours, say }); this.last = null; this.busy = null; }
  list() {
    let names;
    try { names = fs.readdirSync(this.to); } catch { return []; }
    return names.filter((n) => NAME.test(n)).map((n) => ({ name: n, ...(readJson(path.join(this.to, n, 'copy.json')) || {}) })).filter((c) => c.at).sort((a, b) => b.at.localeCompare(a.at));
  }
  make(why = 'auto') { return (this.busy ||= this._make(why).then((r) => { this.last = { at: new Date().toISOString(), ok: true, ...r }; return r; }, (e) => { this.last = { at: new Date().toISOString(), ok: false, code: e.code || 'failed' }; this.say('copy failed: ' + (e.stack || e)); throw e; }).finally(() => { this.busy = null; })); }
  async _make(why) {
    makeDir(this.to);
    const before = this.list(), prev = before.find((c) => !c.missing?.length) || before[0], need = Math.max(20e6, (Number.isFinite(prev?.written) ? prev.written : size(this.projects.dir)) * 1.5), r = room(this.to), lost = []; let written = 0;
    if (r && r.free < need) throw Object.assign(new Error('space'), { code: 'space' });
    for (const n of fs.readdirSync(this.to)) if (/^copy-\d{8}-\d{6}\.part$/.test(n)) fs.rmSync(path.join(this.to, n), { recursive: true, force: true });   // one that was cut off
    const d = new Date(), two = (n) => String(n).padStart(2, '0');
    let name = `copy-${d.getFullYear()}${two(d.getMonth() + 1)}${two(d.getDate())}-${two(d.getHours())}${two(d.getMinutes())}${two(d.getSeconds())}`;
    if (fs.existsSync(path.join(this.to, name))) { await new Promise((ok) => setTimeout(ok, 1100)); return this._make(why); }
    const part = path.join(this.to, name + '.part'), missing = [];
    makeDir(path.join(part, 'projects'));
    let bytes = 0;
    try {
      const users = path.join(this.dir, 'users.json');
      if (fs.existsSync(users)) writeSafe(path.join(part, 'users.json'), fs.readFileSync(users));
      for (const p of this.projects.list()) { try { const c = await this.projects.copyTo(p.id, path.join(part, 'projects', p.id), prev ? path.join(this.to, prev.name, 'projects', p.id) : null); bytes += c.bytes; written += c.written; for (const v of c.lost) lost.push({ project: p.name, at: v.at, label: v.label }); } catch (e) { missing.push(p.name); this.say('copy: project ' + p.id + ': ' + (e.stack || e)); if (['ENOSPC', 'EDQUOT', 'space'].includes(e.code)) throw Object.assign(e, { code: 'space' }); } }
      writeJson(path.join(part, 'copy.json'), { at: d.toISOString(), why, bytes, written, projects: this.projects.list().length - missing.length, missing, ...(lost.length ? { lost: lost.slice(0, 200) } : {}) });
      fs.renameSync(part, path.join(this.to, name)); syncDir(this.to);
    } catch (e) { fs.rmSync(part, { recursive: true, force: true }); throw e; }
    if (!missing.length) for (const c of this.list().slice(this.keep)) fs.rmSync(path.join(this.to, c.name), { recursive: true, force: true });   // a copy that lacks something never pushes a whole one out
    return { name, bytes, missing, lost };
  }
  tick() { const l = this.list()[0], since = l ? Date.now() - Date.parse(l.at) : Infinity, tried = this.last ? Date.now() - Date.parse(this.last.at) : Infinity; if (since > this.hours * 3600e3 && tried > 3600e3 && !this.busy && this.projects.list().length) this.make('auto').catch(() => {}); }
}
