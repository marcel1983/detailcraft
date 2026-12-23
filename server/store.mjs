/* SPDX-License-Identifier: Apache-2.0 */
/**
 * store.mjs — one project on the disk (server/): a model file, a journal of the edits after it, and the ones before (its history).
 *
 *   m-<q>.detailcraft     the model as it was after edit q: a normal file DetailCraft opens. Earlier ones are packed (.detailcraft.gz)
 *   m-<q>.json            { q, sum, at, by, byId, kind, label, kept, size }   sum: of the file, so a damaged one is known
 *   l-<q>.log             the edits after it: { q, c, n, u, by, label, ops, at }; { q, whole, … } when the project went back to an earlier version: the whole file
 *   texts/<hash>          pictures, drawings and sheets that are too large for an edit, until the next model file has them
 *   seats.json            who has had which number in the session (ids are numbered by it, so one is never given twice)
 *
 *   const st = new Store(dir);  Store.make(dir, text, by)   a new project
 *   st.open() → { text, q, edits, notes }    the newest sound model file and every sound edit after it, whatever files they are in; notes: what was mended, in words for the state page
 *   st.add(edit)                             on the disk when it returns
 *   st.roll(text, q, { by, byId, kind, label, kept })   a new model file; the one before is packed; old ones go (`keep`, `keepBytes`)
 *   st.versions() · st.editsOf(q) · st.since(q) → the edits after q, or null when some are gone · st.fileAt(q) → { text, edits } to build the model as it was after edit q, or null
 *   st.keepText(hash, text) · st.text(hash) · st.texts() · st.dropTexts() · st.seats() · st.saveSeats(s)
 */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { sum, writeSafe, writeJson, readJson, makeDir, Journal, readJournal, modelFiles, stemOf, logOf } from './disk.mjs';

const HASH = /^cc53-[0-9a-f]{14}$/;
export class Store {
  constructor(dir, { keep = 100, keepBytes = 2e9 } = {}) { this.dir = dir; this.keep = keep; this.keepBytes = keepBytes; this.log = null; this.notes = []; this.at = (...p) => path.join(dir, ...p); }

  static make(dir, text, meta) {
    makeDir(dir);
    const st = new Store(dir);
    st._put(0, text, { kind: 'new', ...meta });
    new Journal(logOf(dir, 0)).close();
    return st;
  }
  _put(q, text, meta) {
    const b = Buffer.from(text), stem = stemOf(q);
    writeSafe(this.at(stem + '.detailcraft'), b);
    writeJson(this.at(stem + '.json'), { q, sum: sum(b), at: new Date().toISOString(), by: '', byId: '', kind: 'auto', label: '', kept: false, ...meta, size: b.length });
  }
  meta(q) { return readJson(this.at(stemOf(q) + '.json')); }
  /** The bytes of a model file, whole or null. */
  _read(q) {
    const meta = this.meta(q), stem = stemOf(q);
    if (!meta) return null;
    for (const [n, un] of [['.detailcraft', (b) => b], ['.detailcraft.gz', (b) => zlib.gunzipSync(b, { maxOutputLength: 2 ** 30 })]]) {
      try { const b = un(fs.readFileSync(this.at(stem + n))); if (sum(b) === meta.sum) return b.toString('utf8'); } catch { /* the other one, or none */ }
    }
    return null;
  }

  open() {
    for (const n of fs.readdirSync(this.dir)) if (n.endsWith('.new')) fs.rmSync(this.at(n), { force: true });   // a write that was cut
    const files = modelFiles(this.dir);
    let base = null, text = null, bad = 0;
    for (const f of files) { text = this._read(f.q); if (text !== null) { base = f.q; break; } bad++; }
    if (base === null) throw Object.assign(new Error('no sound model file'), { code: 'damaged' });
    if (bad) this.notes.push({ code: 'file', n: bad, at: new Date().toISOString() });
    const edits = [];
    let q = base, last = base;
    for (const b of this.logs().filter((x) => x >= base)) {
      if (b > q) break;   // edits are missing between: what comes later does not fit
      const r = readJournal(logOf(this.dir, b));
      last = b;
      for (const e of r.list) if (e.q === q + 1) { edits.push(e); q = e.q; }
      if (r.cut) {   // the last write was cut: the sound part stays, the rest is put aside
        const file = logOf(this.dir, b);
        fs.copyFileSync(file, this.at('damaged-' + Date.now() + '.log'));
        fs.truncateSync(file, r.end);
        this.notes.push({ code: 'tail', n: r.cut, at: new Date().toISOString() });
        if (this.logs().some((x) => x > b)) break;
      }
    }
    // a model file later than what could be read would make the next journal ambiguous: put aside
    for (const f of files.filter((x) => x.q > q)) for (const e of ['.json', '.detailcraft', '.detailcraft.gz']) if (fs.existsSync(this.at(f.stem + e))) fs.renameSync(this.at(f.stem + e), this.at('damaged-' + f.stem + e));
    for (const b of this.logs().filter((x) => x > last)) fs.renameSync(logOf(this.dir, b), this.at('damaged-l-' + b + '.log'));
    this.base = last;
    this.log = new Journal(logOf(this.dir, last));
    return { text, q, base, edits, notes: this.notes };
  }
  /** The journals there are, by the edit they start after. */
  logs() { return fs.readdirSync(this.dir).map((n) => /^l-(\d{12})\.log$/.exec(n)).filter(Boolean).map((m) => Number(m[1])).sort((a, b) => a - b); }
  add(e) { this.log.add(e); }

  roll(text, q, meta) {
    if (q === this.base) {   // nothing changed since: the same file, now with a name
      const m = this.meta(q);
      if (this._read(q) === null) this._put(q, text, meta);   // it was damaged: written again
      else if (m && (meta.kept || meta.label)) writeJson(this.at(stemOf(q) + '.json'), { ...m, kept: m.kept || !!meta.kept, label: meta.label || m.label, by: meta.by || m.by, byId: meta.byId || m.byId });
      return q;
    }
    this._put(q, text, meta);
    const next = new Journal(logOf(this.dir, q)), old = this.base;
    this.log.close(); this.log = next; this.base = q;
    this._pack(old);
    this.prune();
    return q;
  }
  _pack(q) {
    const f = this.at(stemOf(q) + '.detailcraft');
    if (!fs.existsSync(f)) return;
    const b = this._read(q);
    if (b === null) return;   // damaged: left as it is
    writeSafe(f + '.gz', zlib.gzipSync(b));
    fs.rmSync(f);
  }
  prune() {
    const list = this.versions().filter((v) => v.q !== this.base).reverse();   // oldest first
    let n = list.filter((v) => !v.kept).length, bytes = list.reduce((a, v) => a + v.disk, 0);
    for (const v of list) {
      if (v.kept || (n <= this.keep && bytes <= this.keepBytes)) continue;
      for (const f of ['.json', '.detailcraft', '.detailcraft.gz']) fs.rmSync(this.at(stemOf(v.q) + f), { force: true });
      fs.rmSync(logOf(this.dir, v.q), { force: true });
      n--; bytes -= v.disk;
    }
  }
  versions() {
    const size = (f) => { try { return fs.statSync(f).size; } catch { return 0; } };
    return modelFiles(this.dir).map(({ q, stem }) => { const m = this.meta(q); return m && { q, at: m.at, by: m.by, byId: m.byId, kind: m.kind, label: m.label, kept: !!m.kept, size: m.size, disk: size(this.at(stem + '.detailcraft')) + size(this.at(stem + '.detailcraft.gz')) + size(logOf(this.dir, q)) }; }).filter(Boolean);
  }
  editsOf(q) { return readJournal(logOf(this.dir, q)).list; }
  since(q) {
    const out = [];
    let next = q + 1;
    const logs = this.logs(), from = logs.filter((b) => b <= q).at(-1);
    if (from === undefined) return null;
    for (const b of logs.filter((x) => x >= from)) for (const e of this.editsOf(b)) { if (e.q < next) continue; if (e.q !== next) return null; out.push(e); next++; }
    return out;
  }
  fileAt(q) {
    for (const f of modelFiles(this.dir).filter((x) => x.q <= q)) {
      const text = this._read(f.q);
      if (text === null) continue;
      const edits = (this.since(f.q) || []).filter((e) => e.q <= q);
      return edits.length === q - f.q ? { text, q: f.q, edits } : null;
    }
    return null;
  }

  keepText(hash, text) { if (!HASH.test(hash)) return; makeDir(this.at('texts')); writeSafe(this.at('texts', hash), text); }
  texts() { try { return fs.readdirSync(this.at('texts')).filter((n) => HASH.test(n)).map((n) => fs.readFileSync(this.at('texts', n), 'utf8')); } catch { return []; } }
  dropTexts() { try { for (const n of fs.readdirSync(this.at('texts'))) if (HASH.test(n)) fs.rmSync(this.at('texts', n)); } catch { /* there are none */ } }
  seats() { const s = readJson(this.at('seats.json'), {}); return { last: Number.isSafeInteger(s.last) ? s.last : 0, list: Array.isArray(s.list) ? s.list : [] }; }
  saveSeats(s) { writeJson(this.at('seats.json'), s); }
  close() { this.log?.close(); this.log = null; }
}
