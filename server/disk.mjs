/* SPDX-License-Identifier: Apache-2.0 */
/**
 * disk.mjs — files a power cut cannot spoil (server/). A file is written beside, flushed, and put in its place in one step; a journal is only added to, each line with its check sum, and flushed
 * before anybody is told. Everything the server keeps can be read by its owner only.
 *
 *   writeSafe(file, data)          whole or not at all                 readJson(file, none)   a file of ours, or `none` when it is missing or damaged
 *   sum(text) → sha256 hex         syncDir(dir)                         line(obj) → a journal line
 *   Journal(file)                  .add(obj) one line, on the disk when it returns (when it cannot be, the file is as before and it throws) · .size · .close()
 *   readJournal(file) → { list, cut, end }    the sound lines from the start; cut: what follows them could not be used (end: where the sound part ends)
 *   room(dir) → { free, total } in bytes, or null where it cannot be told
 *   copyProject(from, to) → bytes  the newest model file of a project with its journal, checked again after it was written
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

export const sum = (data) => crypto.createHash('sha256').update(data).digest('hex');

export function syncDir(dir) {
  let fd = null;
  try { fd = fs.openSync(dir, 'r'); fs.fsyncSync(fd); } catch { /* not every system lets a folder be flushed (Windows): the rename is ordered there */ } finally { if (fd !== null) fs.closeSync(fd); }
}
export function writeSafe(file, data) {
  const tmp = file + '.new', fd = fs.openSync(tmp, 'w', 0o600);
  try { fs.writeFileSync(fd, data); fs.fsyncSync(fd); } catch (e) { fs.closeSync(fd); fs.rmSync(tmp, { force: true }); throw e; }
  fs.closeSync(fd);
  fs.renameSync(tmp, file);
  syncDir(path.dirname(file));
}
export const writeJson = (file, v) => writeSafe(file, JSON.stringify(v, null, 1));
export function readJson(file, none = null) { try { const v = JSON.parse(fs.readFileSync(file, 'utf8')); return v && typeof v === 'object' ? v : none; } catch { return none; } }
export const makeDir = (dir) => { fs.mkdirSync(dir, { recursive: true, mode: 0o700 }); return dir; };

export const line = (obj) => { const s = JSON.stringify(obj); return sum(s).slice(0, 16) + ' ' + s + '\n'; };
export class Journal {
  constructor(file) { this.file = file; const fresh = !fs.existsSync(file); this.fd = fs.openSync(file, 'a', 0o600); this.size = fs.fstatSync(this.fd).size; if (fresh) { fs.fsyncSync(this.fd); syncDir(path.dirname(file)); } }
  add(obj) {
    const b = Buffer.from(line(obj));
    try {
      let at = 0;
      while (at < b.length) at += fs.writeSync(this.fd, b, at);
      fs.fsyncSync(this.fd);
    } catch (e) { try { fs.ftruncateSync(this.fd, this.size); fs.fsyncSync(this.fd); } catch { /* the next start cuts it */ } throw e; }
    this.size += b.length;
  }
  close() { if (this.fd !== null) fs.closeSync(this.fd); this.fd = null; }
}
export function readJournal(file) {
  let b;
  try { b = fs.readFileSync(file); } catch { return { list: [], cut: 0, end: 0 }; }
  const list = [];
  let at = 0;
  while (at < b.length) {
    const nl = b.indexOf(10, at);
    if (nl < 0) break;
    const s = b.toString('utf8', at + 17, nl);
    if (b[at + 16] !== 32 || sum(s).slice(0, 16) !== b.toString('latin1', at, at + 16)) break;
    try { list.push(JSON.parse(s)); } catch { break; }
    at = nl + 1;
  }
  return { list, cut: b.length - at, end: at };
}

export function room(dir) { try { const s = fs.statfsSync(dir); return { free: s.bavail * s.bsize, total: s.blocks * s.bsize }; } catch { return null; } }

/** The names of a project's model files, newest first: m-<12 digits> (.detailcraft, or .detailcraft.gz when it is an earlier one), m-….json beside it. */
export function modelFiles(dir) {
  return fs.readdirSync(dir).map((n) => /^m-(\d{12})\.json$/.exec(n)).filter(Boolean).map((m) => ({ q: Number(m[1]), stem: 'm-' + m[1] })).sort((a, b) => b.q - a.q);
}
export const stemOf = (q) => 'm-' + String(q).padStart(12, '0');
export const logOf = (dir, q) => path.join(dir, 'l-' + String(q).padStart(12, '0') + '.log');

export function copyProject(from, to) {
  makeDir(to);
  const files = modelFiles(from), take = ['project.json', 'seats.json'];
  const good = files.find((f) => { try { const meta = readJson(path.join(from, f.stem + '.json')); return sum(fs.readFileSync(path.join(from, f.stem + '.detailcraft'))) === meta.sum; } catch { return false; } });
  if (!good) throw new Error('no sound model file');
  // the journals from that file on, and the texts that are not in it yet
  for (const n of fs.readdirSync(from)) { const m = /^l-(\d{12})\.log$/.exec(n); if (m && Number(m[1]) >= good.q) take.push(n); }
  take.push(good.stem + '.detailcraft', good.stem + '.json');
  let bytes = 0;
  const put = (a, b) => { const d = fs.readFileSync(a); writeSafe(b, d); if (sum(fs.readFileSync(b)) !== sum(d)) throw new Error('the copy reads back different'); bytes += d.length; };
  for (const n of take) if (fs.existsSync(path.join(from, n))) put(path.join(from, n), path.join(to, n));
  const texts = path.join(from, 'texts');
  if (fs.existsSync(texts)) { makeDir(path.join(to, 'texts')); for (const n of fs.readdirSync(texts)) if (/^cc53-[0-9a-f]{14}$/.test(n)) put(path.join(texts, n), path.join(to, 'texts', n)); }
  return bytes;
}
