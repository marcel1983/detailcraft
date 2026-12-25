/* SPDX-License-Identifier: Apache-2.0 */
/**
 * store.mjs — one project on the disk (server/): a model file, a journal of the edits after it, and the ones before (its history).
 *
 *   m-<q>.detailcraft     the model as it was after edit q: a normal file DetailCraft opens. Earlier ones are packed (.detailcraft.gz)
 *   m-<q>.json            { q, sum, at, by, byId, kind, label, kept, copied, also, size }   sum: of the file, so a damaged one is known. copied: a copy was taken from it; also: further names it was
 *                         given, [{ label, by, byId, at }]. before: { what, n, of, g, by, at, few } kept because much was deleted or changed right after it (large.mjs); few: it was no large delete
 *   told.json             what somebody is told when he comes in the next time (large.mjs)
 *   l-<q>.log             the edits after it: { q, c, n, u, by, label, ops, at }; { q, whole, … } when the project went back to an earlier version: the whole file
 *   texts/<hash>          pictures, drawings and sheets that are too large for an edit, until the next model file has them
 *   j-<q>.json            what a copy that was joined with edit q brought: { q, from (the version it was made from), u, by, at, w (its clock: app/copy-clock.js), seen (what of it stood there already as another's piece), map: [[number in the copy, number here]], names, ops }; { q, back } the project went back. So the same copy, brought
 *                         back once more, is known (known-copy.mjs). It goes with the version the copy was made from. { q, undoes: { <q of a join>: [[from, to]] }, ops: [] } edit q took changes back (take-back.mjs): the
 *                         steps of that joined copy, by their places, that are still in the project
 *   seats.json            who has had which number in the session (ids are numbered by it, so one is never given twice)
 *
 *   const st = new Store(dir);  Store.make(dir, text, by)   a new project
 *   st.open() → { text, q, edits, notes }    the newest sound model file and every sound edit after it, whatever files they are in; notes: what was mended, in words for the state page
 *   st.add(edit)                             on the disk when it returns
 *   st.roll(text, q, { by, byId, kind, label, kept })   a new model file; the one before is packed; old ones go (`keep`, `keepBytes`)
 *        What is there already keeps who made it and its name: a second name is added to it. An earlier file stays when it has a name, or when it is one of the last COPIES a copy was taken from, or of the last BEFORE kept before a large delete.
 *        Beside those stay the last BEFORE of the first ones of each person in an hour, so that nobody can push out the model from before he began, and the last BEFORE kept before a large change or a smaller delete
 *   st.letGo(q) → was it there     it need not stay any longer: it goes with time, as the others do
 *   st.versions() · st.editsOf(q) · st.since(q, to) → the edits after q (up to `to`), or null when some are gone · st.fileAt(q) → { text, edits } to build the model as it was after edit q, or null
 *   st.keepText(hash, text) · st.text(hash) · st.texts() · st.dropTexts() · st.addJoin(j) · st.joins(from, edits) · st.undone(edits) → Map q of a join → the steps of it that stayed · st.opsOfJoin(q) · st.seats() · st.saveSeats(s)
 */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { sum, writeSafe, writeJson, readJson, makeDir, Journal, line, readJournal, modelFiles, stemOf, logOf } from './disk.mjs';

export const COPIES = 300, BEFORE = 30, NAMES = 20;
const fail = (code) => Object.assign(new Error(code), { code });
/** Has a person given it a name? */
export const named = (m) => (m.kind === 'kept' && !!m.kept) || (m.also || []).length > 0;
/** The steps at these places ([[from, to]]). */
export const stepsLeft = (ops, places) => ops.filter((_, i) => (Array.isArray(places) ? places : []).some((r) => i >= r?.[0] && i <= r?.[1]));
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
        writeSafe(file, fs.readFileSync(file).subarray(0, r.end));   // a new file: a copy may share the old one
        this.notes.push({ code: 'tail', n: r.cut, at: new Date().toISOString() });
        if (this.logs().some((x) => x > b)) break;
      }
    }
    // a model file later than what could be read would make the next journal ambiguous: put aside
    for (const f of files.filter((x) => x.q > q)) for (const e of ['.json', '.detailcraft', '.detailcraft.gz']) if (fs.existsSync(this.at(f.stem + e))) fs.renameSync(this.at(f.stem + e), this.at('damaged-' + f.stem + e));
    for (const b of this.logs().filter((x) => x > last)) fs.renameSync(logOf(this.dir, b), this.at('damaged-l-' + b + '.log'));
    this.base = last;
    const file = logOf(this.dir, last); if (fs.existsSync(file) && fs.statSync(file).nlink > 1) writeSafe(file, fs.readFileSync(file));   // a copy shares it: what is added from now on is of this project only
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
      else if (m && meta.kind === 'before') this._meta(q, { ...m, kept: true, before: meta.before });
      else if (m && meta.kind === 'copy') { if (!m.copied) this._meta(q, { ...m, kept: true, copied: true }); }
      else if (m && meta.kind === 'kept') {
        const one = { label: meta.label || '', by: meta.by || '', byId: meta.byId || '', at: new Date().toISOString() }, also = m.also || [];
        if (m.kind === 'auto' && !m.kept) this._meta(q, { ...m, kind: 'kept', kept: true, label: one.label, by: one.by, byId: one.byId });
        else if (![m, ...also].some((x) => x.label === one.label && x.byId === one.byId && (x !== m || m.kind === 'kept'))) { if (also.length >= NAMES) throw fail('many'); this._meta(q, { ...m, kept: true, also: [...also, one] }); }
      }
      return q;
    }
    let next;
    try { this._put(q, text, meta.kind === 'copy' ? { ...meta, copied: true } : meta); next = new Journal(logOf(this.dir, q)); }
    catch (e) { for (const f of [stemOf(q) + '.json', stemOf(q) + '.detailcraft']) fs.rmSync(this.at(f), { force: true }); try { if (!fs.statSync(logOf(this.dir, q)).size) fs.rmSync(logOf(this.dir, q)); } catch { /* it was not made */ } throw e; }   // half of it would hide the edits that still go into the journal before it
    this.log.close(); this.log = next; this.base = q;
    try { for (const f of modelFiles(this.dir)) if (f.q !== q) this._pack(f.q); this.prune(); } catch { /* the disk is full: done with the next one */ }
    return q;
  }
  _meta(q, m) { writeJson(this.at(stemOf(q) + '.json'), m); }
  letGo(q) { const m = Number.isSafeInteger(q) && q >= 0 ? this.meta(q) : null; if (!m) return false; const { also, copied, before, ...rest } = m; this._meta(q, { ...rest, kept: false, ...(m.kind === 'kept' ? { kind: 'auto', label: '' } : {}) }); return true; }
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
    const newest = (l, n) => new Set(l.slice(-n).map((v) => v.q)), copies = newest(list.filter((v) => v.copied && !named(v)), COPIES), before = this._before(list.filter((v) => v.before && !named(v)), newest);
    for (const v of list) if ((v.copied || v.before) && !named(v) && !copies.has(v.q) && !before.has(v.q)) v.kept = false;
    let n = list.filter((v) => !v.kept).length, bytes = list.reduce((a, v) => a + v.disk, 0);
    for (const v of list) {
      if (v.kept || (n <= this.keep && bytes <= this.keepBytes)) continue;
      for (const f of ['.json', '.detailcraft', '.detailcraft.gz']) fs.rmSync(this.at(stemOf(v.q) + f), { force: true });
      fs.rmSync(logOf(this.dir, v.q), { force: true });
      n--; bytes -= v.disk;
    }
    const has = new Set(modelFiles(this.dir).map((f) => f.q)), first = Math.min(...has);
    for (const n of fs.readdirSync(this.dir)) if (/^j-\d{12}\.json$/.test(n)) { const j = readJournal(this.at(n)).list[0]; if (j && j.back === undefined && !has.has(j.from) && j.from < first) fs.rmSync(this.at(n), { force: true }); }
  }
  _before(list, newest) {
    const large = [], rest = [], first = new Map(); for (const v of list) (v.before.what === 'del' && !v.before.few ? large : rest).push(v);
    for (const v of large) { const k = v.before.by + '\0' + String(v.before.at).slice(0, 13); if (!first.has(k)) first.set(k, v); }
    return new Set([large, [...first.values()], rest].flatMap((l) => [...newest(l, BEFORE)]));
  }
  versions() {
    const size = (f) => { try { return fs.statSync(f).size; } catch { return 0; } };
    return modelFiles(this.dir).map(({ q, stem }) => { const m = this.meta(q); return m && { q, at: m.at, by: m.by, byId: m.byId, kind: m.kind, label: m.label, kept: !!m.kept, copied: !!m.copied || (m.kind === 'copy' && !!m.kept), also: Array.isArray(m.also) ? m.also : [], ...(m.before && typeof m.before === 'object' ? { before: m.before } : {}), size: m.size, disk: size(this.at(stem + '.detailcraft')) + size(this.at(stem + '.detailcraft.gz')) + size(logOf(this.dir, q)) }; }).filter(Boolean);
  }
  editsOf(q) { return readJournal(logOf(this.dir, q)).list; }
  since(q, to = Infinity) {
    const out = [];
    let next = q + 1;
    const logs = this.logs(), from = logs.filter((b) => b <= q).at(-1);
    if (from === undefined) return null;
    for (const b of logs.filter((x) => x >= from)) { if (next > to) break; for (const e of this.editsOf(b)) { if (e.q < next) continue; if (e.q > to) break; if (e.q !== next) return null; out.push(e); next++; } }
    return out;
  }
  fileAt(q) {
    for (const f of modelFiles(this.dir).filter((x) => x.q <= q)) {
      const text = this._read(f.q);
      if (text === null) continue;
      const edits = this.since(f.q, q) || [];
      return edits.length === q - f.q ? { text, q: f.q, edits } : null;
    }
    return null;
  }

  addJoin(j) { writeSafe(this.at('j-' + String(j.q).padStart(12, '0') + '.json'), line(j)); }
  /** The notes in force, the newest first: not what went when the project was put back to a version from before it. */
  _notes() {
    const all = fs.readdirSync(this.dir).filter((n) => /^j-\d{12}\.json$/.test(n)).sort().map((n) => readJournal(this.at(n)).list[0]).filter((j) => j && Array.isArray(j.ops));
    let x = Infinity; const out = []; for (const j of all.reverse()) { if (j.q > x) continue; if (Number.isSafeInteger(j.back)) x = j.back; else out.push(j); } return out;
  }
  /** Which steps of joined copies are still in after changes were taken back: the newest word on each counts. `edits`: of the journal, for one whose note could not be written. */
  undone(edits = [], notes = this._notes()) {
    const has = new Set(notes.map((j) => j.q)), said = [...notes.filter((j) => j.undoes).map((j) => [j.q, j.undoes]), ...edits.filter((e) => e.undoes?.join && !has.has(e.q)).map((e) => [e.q, e.undoes.join])].sort((a, b) => b[0] - a[0]), out = new Map();
    for (const [, l] of said) for (const [k, left] of Object.entries(l)) if (!out.has(Number(k))) out.set(Number(k), left);
    return out;
  }
  /** What was joined of copies made from version `from` (without it, of all), the first first, with the steps of it that are still in. */
  joins(from, edits = []) {
    const notes = this._notes(), un = this.undone(edits, notes);
    return notes.filter((j) => !j.undoes && (from === undefined || j.from === from)).map((j) => (un.has(j.q) ? { ...j, ops: stepsLeft(j.ops, un.get(j.q)) } : j)).filter((j) => j.ops.length).reverse();
  }
  opsOfJoin(q) { const j = readJournal(this.at('j-' + String(q).padStart(12, '0') + '.json')).list[0]; if (j && Array.isArray(j.ops) && !j.undoes) return j.ops; const b = this.logs().filter((x) => x < q).at(-1), e = b === undefined ? null : this.editsOf(b).find((x) => x.q === q); return Array.isArray(e?.ops) ? e.ops : null; }

  keepText(hash, text) { if (!HASH.test(hash)) return; makeDir(this.at('texts')); writeSafe(this.at('texts', hash), text); }
  texts() { try { return fs.readdirSync(this.at('texts')).filter((n) => HASH.test(n)).map((n) => fs.readFileSync(this.at('texts', n), 'utf8')); } catch { return []; } }
  dropTexts() { try { for (const n of fs.readdirSync(this.at('texts'))) if (HASH.test(n)) fs.rmSync(this.at('texts', n)); } catch { /* there are none */ } }
  seats() { const s = readJson(this.at('seats.json'), {}); return { last: Number.isSafeInteger(s.last) ? s.last : 0, list: Array.isArray(s.list) ? s.list : [] }; }
  saveSeats(s) { writeJson(this.at('seats.json'), s); }
  close() { this.log?.close(); this.log = null; }
}
