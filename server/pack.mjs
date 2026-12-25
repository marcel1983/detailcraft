/* SPDX-License-Identifier: Apache-2.0 */
/**
 * pack.mjs — what is sent, made smaller for who asks for that (server/web.mjs). Who does not ask gets what is on the disk, byte for byte.
 *
 *   coding(header) → 'br' | 'gzip' | null       what an Accept-Encoding allows; nothing for one that says nothing
 *   squeeze(bytes, coding, quick) → Promise of the packed bytes      in Node's own threads, so nobody waits for it
 *   const F = new PackedFiles();  F.fits(ext, size) → is it a kind that gets smaller (text, scripts, fonts as they are; pictures and packed files do not)
 *   await F.get(file, stat, coding, { as, turn }) → the packed bytes, or null: it does not get smaller, or it is not the file `stat` was taken from any more; then it is sent as it is
 *        made at the first ask, once for all who ask meanwhile, and kept in memory by file, size and time: MOST bytes at the most, those nobody asked for the longest go first. Nothing is written on the disk
 *   F.stats   { files, from, to }   how many bytes went out packed, and what they were
 *
 * Nothing with a person's token is ever packed: beside words somebody else chose, the size would give it away letter by letter. web.mjs holds to that.
 */
import fs from 'node:fs';
import zlib from 'node:zlib';
import { promisify } from 'node:util';

export const LEAST = 1024, MOST = 64e6, LARGEST = 40e6;
const KINDS = new Set(['.html', '.js', '.mjs', '.css', '.json', '.svg', '.wasm', '.ttf', '.txt', '.md']), gzip = promisify(zlib.gzip), br = promisify(zlib.brotliCompress);

export function coding(header) {
  const said = new Map();
  for (const x of String(header || '').slice(0, 500).toLowerCase().split(',')) { const [name, ...more] = x.split(';').map((s) => s.trim()), q = more.find((m) => /^q\s*=/.test(m)), n = q === undefined ? 1 : Number(q.slice(q.indexOf('=') + 1)); if (name) said.set(name, Number.isFinite(n) ? n : 0); }
  const may = (c) => (said.get(c) ?? said.get('*') ?? 0) > 0;
  return may('br') ? 'br' : may('gzip') ? 'gzip' : null;
}
export const squeeze = (b, how, quick = false) => (how === 'br' ? br(b, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: quick ? 3 : 5, [zlib.constants.BROTLI_PARAM_SIZE_HINT]: b.length } }) : gzip(b, { level: quick ? 4 : 6 }));

const same = (a, b) => a.size === b.size && a.mtimeMs === b.mtimeMs && a.ino === b.ino;
export class PackedFiles {
  constructor({ most = MOST } = {}) { this.most = most; this.kept = new Map(); this.jobs = new Map(); this.bytes = 0; this.made = 0; this.stats = { files: 0, from: 0, to: 0 }; }
  fits(ext, size) { return KINDS.has(ext) && size > LEAST && size <= LARGEST; }
  async get(file, stat, how, { as = '', turn = null } = {}) {   // turn: what goes out of what is on the disk, null when it is not the file it should be (program.mjs); `as` names that way
    const key = [as, how, stat.size, stat.mtimeMs, stat.ctimeMs, file].join('\0');
    let z = this.kept.get(key);
    if (z !== undefined) { this.kept.delete(key); this.kept.set(key, z); }   // the newest asked for is the last to go
    else { let job = this.jobs.get(key); if (!job) { job = this._make(file, stat, how, turn).then((r) => { if (r !== undefined) this._keep(key, r); return r; }, () => undefined).finally(() => this.jobs.delete(key)); this.jobs.set(key, job); } z = await job; }
    if (!z) return null;
    this.stats.files++; this.stats.from += stat.size; this.stats.to += z.length;
    return z;
  }
  /** → the bytes, null (it does not get smaller) or undefined (it changed under the hand: nothing is remembered). */
  async _make(file, stat, how, turn) {
    const h = await fs.promises.open(file, 'r'); let b, now;
    try { if (!same(await h.stat(), stat)) return undefined; b = await h.readFile(); now = await h.stat(); } finally { await h.close(); }
    if (b.length !== stat.size || !same(now, stat)) return undefined;
    if (turn && !(b = turn(b))) return undefined;
    this.made++; const z = await squeeze(b, how); return z.length < b.length ? z : null;
  }
  _keep(key, z) {
    const size = (x) => (x ? x.length : 0) + 200;
    if (size(z) > this.most) return;
    this.kept.set(key, z); this.bytes += size(z);
    for (const [k, x] of this.kept) { if (this.bytes <= this.most) break; this.kept.delete(k); this.bytes -= size(x); }
  }
}
