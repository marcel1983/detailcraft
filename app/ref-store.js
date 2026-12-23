/* SPDX-License-Identifier: Apache-2.0 */
/**
 * ref-store.js — the drawings of the backgrounds of the open model, read when they are first needed and kept for the session. A file kept in the model is unpacked from it;
 * a linked one is what the person gave in this session (`give`), told by its mark. No DOM.
 *
 *   createRefStore({ model: () => Model, changed(), load = loadDrawing, words = refWords }) →
 *     give(bytes, flat?, file?) → mark    has it for every record with that mark; flat: what was already read of it, for the page or layout of `file`
 *     bytes(file) → bytes | null          file: a background, or its `was`
 *     look(file) → { state: 'ok' | 'wait' | 'none' | 'bad', flat, bytes, why }     'none': the file is not here
 *     index(file) → RefIndex over the layers shown now (its record's switches)
 *     compare(r) → { diff, was, now } | null while something is still being read     compareDrawings of r.was and r, where r lies
 *     forget()                            another model was opened: what was given stays, by its mark
 */
import { refMark, unpackFile, layerShown } from './ref-rec.js';
import { MAX_BYTES } from './ref-read.js';
import { RefIndex } from './ref-index.js';
import { compareDrawings } from './ref-diff.js';
import { loadDrawing, refWords } from './ref-load.js';

const KEPT = 40;
export function createRefStore({ model, changed, load = loadDrawing, words = refWords }) {
  const files = new Map(), read = new Map(), indexes = new WeakMap(), diffs = new Map();
  const keyOf = (f) => [f.mark, f.page || 0, f.sheet || ''].join('|');
  function give(bytes, flat = null, f = {}) { const m = refMark(bytes); files.set(m, bytes); if (flat) read.set(keyOf({ ...f, mark: m }), { state: 'ok', flat, bytes, why: '' }); for (const [k, e] of read) if (k.startsWith(m + '|') && e.state !== 'ok') read.delete(k); return m; }
  function look(f) {
    const k = keyOf(f), had = read.get(k), inModel = f.hash && model().refFiles.has(f.hash);
    if (had && !(had.state === 'none' && (files.has(f.mark) || inModel))) return had;
    if (!files.has(f.mark) && !inModel) { const e = { state: 'none', flat: null, bytes: null, why: '' }; read.set(k, e); return e; }
    const e = { state: 'wait', flat: null, bytes: null, why: '' }; read.set(k, e);
    (async () => {
      let b = files.get(f.mark);
      if (!b) { b = await unpackFile(model().refFiles.get(f.hash), MAX_BYTES).catch(() => null); if (!b || refMark(b) !== f.mark) { e.state = 'bad'; e.why = words({}); return; } files.set(f.mark, b); }   // what is in the model must be the file its record names
      e.bytes = b; e.flat = await load(b, { page: f.page, sheet: f.sheet }); e.state = 'ok';
    })().catch((err) => { e.state = 'bad'; e.why = words(err); }).finally(() => { trim(); changed(); });
    return e;
  }
  function trim() {   // what no record names is let go, the oldest first
    if (read.size <= KEPT) return;
    const used = new Set((model().state.backgrounds || []).flatMap((r) => [r, r.was]).filter(Boolean).map(keyOf));
    for (const k of [...read.keys()]) if (!used.has(k) && read.size > KEPT) { read.delete(k); const m = k.split('|')[0]; if (![...read.keys()].some((x) => x.startsWith(m + '|'))) files.delete(m); }
  }
  const shownOf = (r, flat) => Uint8Array.from(flat.layers, (l) => (layerShown(r, l) ? 1 : 0));
  function index(r) {
    const e = look(r); if (e.state !== 'ok') return null;
    let ix = indexes.get(e.flat); if (!ix) indexes.set(e.flat, ix = new RefIndex(e.flat));
    ix.shown = shownOf(r, e.flat); return ix;
  }
  function compare(r) {
    if (!r.was) return null;
    const a = look(r.was), b = look(r); if (a.state !== 'ok' || b.state !== 'ok') return a.state === 'bad' || a.state === 'none' ? { why: a.why, state: a.state } : null;
    const k = [keyOf(r.was), keyOf(r), r.was.k, r.k].join('|'); let d = diffs.get(k);
    if (!d) { d = { diff: compareDrawings(a.flat, b.flat, { kWas: r.was.k, kNow: r.k }), was: a.flat, now: b.flat }; diffs.set(k, d); if (diffs.size > 6) diffs.delete(diffs.keys().next().value); }
    return d;
  }
  return { give, look, index, compare, bytes: (f) => files.get(f.mark) || null, forget: () => { for (const [k, e] of read) if (e.state !== 'ok') read.delete(k); diffs.clear(); } };
}
