/* SPDX-License-Identifier: Apache-2.0 */
/**
 * disk.mjs — files a power cut cannot spoil (server/). A file is written beside, flushed, and put in its place in one step; a journal is only added to, each line with its check sum, and flushed
 * before anybody is told. Everything the server keeps can be read by its owner only.
 *
 *   writeSafe(file, data)          whole or not at all                 readJson(file, none)   a file of ours, or `none` when it is missing or damaged
 *   sum(text) → sha256 hex         syncDir(dir)                         line(obj) → a journal line
 *   Journal(file)                  .add(obj) one line, on the disk when it returns (when it cannot be, the file is as before and it throws) · .size · .close()
 *   readJournal(file) → { list, cut, end }    the sound lines from the start; cut: what follows them could not be used (end: where the sound part ends)
 *   readLines(file) → [{ v } | { bad: n }]          every sound line, going on after the ones that are not (n of them one after another): for what is only read. A last line without its end is bad too
 *   room(dir) → { free, total } in bytes, or null where it cannot be told
 *   copyNow(from, to) → { bytes, names }               a copy of a project: its newest sound model file with its journal, at one go; names: the files the rest is made of
 *   await copyRest(from, to, { names, prev }) → { bytes, written, lost }     and then all the rest: the versions, the journals between them, what was joined. File by file, so the project goes on meanwhile. What is in the
 *        copy before (prev) already is linked to it, where the disk can do that. Every file is read back; lost: [{ q, at, label }] versions that are damaged in the project itself (null: nothing)
 *   await copyProject(from, to, prev)                   both
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import zlib from 'node:zlib';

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

export function readLines(file) {
  let b; try { b = fs.readFileSync(file); } catch (e) { return e.code === 'ENOENT' ? [] : [{ bad: 1 }]; }
  const out = []; let at = 0;
  while (at < b.length) {
    const nl = b.indexOf(10, at), end = nl < 0 ? b.length : nl; let v;
    if (nl >= 0 && b[at + 16] === 32) { const s = b.toString('utf8', at + 17, end); if (sum(s).slice(0, 16) === b.toString('latin1', at, at + 16)) try { v = JSON.parse(s); } catch { /* it is none */ } }
    if (v && typeof v === 'object') out.push({ v }); else if (out.at(-1)?.bad) out.at(-1).bad++; else out.push({ bad: 1 });
    at = end + 1;
  }
  return out;
}

export function room(dir) { try { const s = fs.statfsSync(dir); return { free: s.bavail * s.bsize, total: s.blocks * s.bsize }; } catch { return null; } }

/** What was done to the project beside the model (acts.mjs). */
export const ACTS = /^acts(?:-\d{12})?\.log$/;

/** The names of a project's model files, newest first: m-<12 digits> (.detailcraft, or .detailcraft.gz when it is an earlier one), m-….json beside it. */
export function modelFiles(dir) {
  return fs.readdirSync(dir).map((n) => /^m-(\d{12})\.json$/.exec(n)).filter(Boolean).map((m) => ({ q: Number(m[1]), stem: 'm-' + m[1] })).sort((a, b) => b.q - a.q);
}
export const stemOf = (q) => 'm-' + String(q).padStart(12, '0');
export const logOf = (dir, q) => path.join(dir, 'l-' + String(q).padStart(12, '0') + '.log');

const putSound = (a, b) => { const d = fs.readFileSync(a); writeSafe(b, d); if (sum(fs.readFileSync(b)) !== sum(d)) throw new Error('the copy reads back different'); return d.length; };
export function copyNow(from, to) {
  makeDir(to);
  const files = modelFiles(from), take = ['project.json', 'seats.json', 'told.json', 'reserve.json', 'asks.json', ...fs.readdirSync(from).filter((n) => ACTS.test(n))];
  const good = files.find((f) => { try { const meta = readJson(path.join(from, f.stem + '.json')); return sum(fs.readFileSync(path.join(from, f.stem + '.detailcraft'))) === meta.sum; } catch { return false; } });
  if (!good) throw new Error('no sound model file');
  // the journals from that file on, and the texts that are not in it yet
  for (const n of fs.readdirSync(from)) { const m = /^l-(\d{12})\.log$/.exec(n); if (m && Number(m[1]) >= good.q) take.push(n); }
  take.push(good.stem + '.detailcraft', good.stem + '.json');
  let bytes = 0;
  for (const n of take) if (fs.existsSync(path.join(from, n))) bytes += putSound(path.join(from, n), path.join(to, n));
  const texts = path.join(from, 'texts');
  if (fs.existsSync(texts)) { makeDir(path.join(to, 'texts')); for (const n of fs.readdirSync(texts)) if (/^cc53-[0-9a-f]{14}$/.test(n)) bytes += putSound(path.join(texts, n), path.join(to, 'texts', n)); }
  return { bytes, names: fs.readdirSync(from).filter((n) => /^(m-\d{12}\.json|l-\d{12}\.log|j-\d{12}\.json)$/.test(n)).sort() };   // what comes later belongs in the next copy: here it would leave a hole
}
export async function copyRest(from, to, { names, prev = null }) {
  const out = { bytes: 0, written: 0, lost: [] }, read = async (f) => { try { return await fs.promises.readFile(f); } catch (e) { if (e.code === 'ENOENT') return null; throw e; } }, unpack = (b) => new Promise((ok) => zlib.gunzip(b, { maxOutputLength: 2 ** 30 }, (e, d) => ok(e ? null : d)));
  const here = new Set(fs.readdirSync(to)), last = prev && fs.existsSync(prev) ? Math.max(-1, ...modelFiles(prev).map((f) => f.q)) : -1;   // the journal of the newest file there is not shared: a server started on that copy goes on writing in it
  const one = async (n) => {   // → what is in it, or null when it is not there
    const d = await read(path.join(from, n)); if (!d || here.has(n)) return d;
    const h = sum(d), old = prev && path.join(prev, n), was = old && n !== path.basename(logOf('', last)) ? await read(old).catch(() => null) : null; out.bytes += d.length;
    if (was && sum(was) === h) { try { fs.linkSync(old, path.join(to, n)); return d; } catch { /* this disk cannot: written once more */ } }
    writeSafe(path.join(to, n), d); out.written += d.length; const back = await read(path.join(to, n)); if (!back || sum(back) !== h) throw new Error('the copy reads back different'); return d;
  };
  for (const n of names) {
    if (here.has(n)) continue;
    const q = Number(n.slice(2, 14)), bad = () => { const m = readJson(path.join(from, stemOf(q) + '.json')) || {}; if (!out.lost.some((x) => x.q === q)) out.lost.push({ q, at: m.at || '', label: m.label || (m.also || [])[0]?.label || '' }); };
    if (n[0] !== 'm') { const d = await one(n); if (n[0] === 'l' && d && readJournal(path.join(to, n)).cut) bad(); continue; }
    const meta = readJson(path.join(from, n)); if (!meta) { if (fs.existsSync(path.join(from, n))) bad(); continue; }
    let file, d = null; for (const e of ['.detailcraft.gz', '.detailcraft', '.detailcraft.gz']) { d = await one(file = stemOf(q) + e); if (d) break; }   // the last once more: packed while it was looked for
    if (!d && !fs.existsSync(path.join(from, n))) continue;   // it went meanwhile
    const text = d && file.endsWith('.gz') ? await unpack(d) : d; if (!text || sum(text) !== meta.sum) bad();
    await one(n);
  }
  syncDir(to); return out;
}
export async function copyProject(from, to, prev = null) { const a = copyNow(from, to), b = await copyRest(from, to, { names: a.names, prev }); return { bytes: a.bytes + b.bytes, written: a.bytes + b.written, lost: b.lost }; }
