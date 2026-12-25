/* SPDX-License-Identifier: Apache-2.0 */
/**
 * copies.mjs — copies of everything the server keeps, made by itself (server/). A copy is a folder laid out as the data folder is, so a server can be started on it as it stands; it is made
 * under another name and gets its own when it is whole and read back. Of each project it has everything: the model as it is, the versions, who changed what, what was joined; and the projects taken off (removed.mjs). What did not change since
 * the copy before is the same file on the disk (a link), so a copy takes little more than what is new; each one can still be deleted by itself.
 *
 *   const C = new Copies(dir, projects, config.copies, say)
 *   await C.make(why) → { name, bytes } or throws { code: 'space' | 'failed' }     the oldest go when there are more than `keep`
 *   C.list() → [{ name, at, bytes, projects, removed, missing, lost, unread }]   lost: versions damaged in the project itself; unread: [{ project, files }] of those taken off, what the disk did not give      C.last   what happened the last time      C.tick()   makes one when the last is older than `hours`
 */
import fs from 'node:fs';
import path from 'node:path';
import { makeDir, readJson, writeJson, writeSafe, room, syncDir, ACTS } from './disk.mjs';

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
    const before = this.list(), prev = before.find((c) => !c.missing?.length) || before[0], need = Math.max(20e6, ((Number.isFinite(prev?.written) ? prev.written : size(this.projects.dir)) + this.projects.removedList().filter((x) => !prev || !this._before(prev, 'removed', x.key, x.id)).reduce((n, x) => n + x.bytes, 0)) * 1.5), r = room(this.to), lost = []; let written = 0, projects = 0, removed = 0;
    if (r && r.free < need) throw Object.assign(new Error('space'), { code: 'space' });
    for (const n of fs.readdirSync(this.to)) if (/^copy-\d{8}-\d{6}\.part$/.test(n)) fs.rmSync(path.join(this.to, n), { recursive: true, force: true });   // one that was cut off
    const d = new Date(), two = (n) => String(n).padStart(2, '0');
    let name = `copy-${d.getFullYear()}${two(d.getMonth() + 1)}${two(d.getDate())}-${two(d.getHours())}${two(d.getMinutes())}${two(d.getSeconds())}`;
    if (fs.existsSync(path.join(this.to, name))) { await new Promise((ok) => setTimeout(ok, 1100)); return this._make(why); }
    const part = path.join(this.to, name + '.part'), missing = [], unread = [];
    makeDir(path.join(part, 'projects'));
    let bytes = 0;
    try {
      const users = path.join(this.dir, 'users.json');
      if (fs.existsSync(users)) writeSafe(path.join(part, 'users.json'), fs.readFileSync(users));
      for (const n of fs.readdirSync(this.dir)) if (ACTS.test(n) || n === 'acts-late.json') writeSafe(path.join(part, n), fs.readFileSync(path.join(this.dir, n)));
      const P = this.projects; let off = () => P.off.keys(true);
      try { off(); } catch (e) { missing.push(P.removed); this.say('copy: ' + (e.stack || e)); off = () => []; }   // all of them would be lacking, and nobody told
      const done = new Map(), next = () => {   // one that was taken off or brought back since it was copied is in the copy already
        const now = [...P.list().map((p) => ({ in: 'projects', key: p.id, id: p.id, name: p.name })), ...off().map((r) => ({ in: 'removed', ...r }))], there = new Set(now.map((y) => y.key)), has = new Set([...done.values()].filter((d) => d.ok && !there.has(d.key)).map((d) => d.id));
        return now.find((y) => !done.has(y.key) && !has.has(y.id));
      };
      for (let x, again = 0; (x = next());) {
        const to = path.join(part, x.in, x.key), from = prev ? this._before(prev, x.in, x.key, x.id) : null, moves = P.moves.get(x.id); let c = null, bad = null;
        try { c = await (x.in === 'projects' ? P.copyTo(x.key, to, from) : P.off.copyTo(x.key, to, from)); } catch (e) { bad = e; }
        if (bad && ['ENOSPC', 'EDQUOT', 'space'].includes(bad.code)) throw Object.assign(bad, { code: 'space' });
        if (P.moves.get(x.id) !== moves && again++ < 20) { fs.rmSync(to, { recursive: true, force: true }); continue; }   // its folder went somewhere else meanwhile: from the start, where it is now
        done.set(x.key, { ...x, ok: !bad });
        x.name ??= P.off.nameOf(x.key);
        if (bad) { missing.push(x.name); this.say('copy: project ' + x.key + ': ' + (bad.stack || bad)); continue; }
        bytes += c.bytes; written += c.written; if (x.in === 'removed') removed++; else projects++; if (c.unread?.length) { unread.push({ project: x.name, files: c.unread.length }); this.say('copy: project ' + x.key + ': the disk did not give ' + c.unread.slice(0, 50).join(', ')); } for (const v of c.lost) lost.push({ project: x.name, at: v.at, label: v.label });
      }
      writeJson(path.join(part, 'copy.json'), { at: d.toISOString(), why, bytes, written, projects, ...(removed ? { removed } : {}), missing, ...(lost.length ? { lost: lost.slice(0, 200) } : {}), ...(unread.length ? { unread: unread.slice(0, 200) } : {}) });
      fs.renameSync(part, path.join(this.to, name)); syncDir(this.to);
    } catch (e) { fs.rmSync(part, { recursive: true, force: true }); throw e; }
    if (!missing.length) for (const c of this.list().slice(this.keep)) fs.rmSync(path.join(this.to, c.name), { recursive: true, force: true });   // a copy that lacks something never pushes a whole one out
    return { name, bytes, missing, lost };
  }
  /** Where the copy before has this project: as it is now, or as it was before it was taken off or brought back. */
  _before(prev, kind, key, id) { const at = (...p) => path.join(this.to, prev.name, ...p); if (fs.existsSync(at(kind, key))) return at(kind, key); if (kind === 'removed') return fs.existsSync(at('projects', id)) ? at('projects', id) : null; try { const n = fs.readdirSync(at('removed')).filter((x) => x.startsWith(id + '-')).sort().at(-1); return n ? at('removed', n) : null; } catch { return null; } }
  tick() { const l = this.list()[0], since = l ? Date.now() - Date.parse(l.at) : Infinity, tried = this.last ? Date.now() - Date.parse(this.last.at) : Infinity; if (since > this.hours * 3600e3 && tried > 3600e3 && !this.busy && (this.projects.list().length || this.projects.removedList().length)) this.make('auto').catch(() => {}); }
}
