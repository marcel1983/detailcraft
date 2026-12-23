/* SPDX-License-Identifier: Apache-2.0 */
/**
 * rmod-store.js — the files of the reference models of the open model, read when they are first needed and kept for the session, as ref-store.js does for the backgrounds. No DOM.
 *
 *   createModelStore({ model: () => Model, changed(), load, words }) →
 *     give(bytes, flat?) → mark        look(file) → { state: 'ok' | 'wait' | 'none' | 'bad', flat, why }        bytes(file) → bytes | null        forget()
 *     compare(r) → compareModels of r.was and r | { state } | null while one is still being read
 */
import { refMark, unpackFile } from './ref-rec.js';
import { LIMITS } from './rmod-flat.js';
import { compareModels } from './rmod-diff.js';

export function createModelStore({ model, changed, load, words }) {
  const files = new Map(), read = new Map(), diffs = new Map();
  function give(bytes, flat = null) { const m = refMark(bytes); files.set(m, bytes); if (flat) read.set(m, { state: 'ok', flat, why: '' }); else if (read.get(m)?.state !== 'ok') read.delete(m); return m; }
  function look(f) {
    const had = read.get(f.mark), here = files.has(f.mark) || (f.hash && model().refFiles.has(f.hash));
    if (had && !(had.state === 'none' && here)) return had;
    const e = { state: here ? 'wait' : 'none', flat: null, why: '' }; read.set(f.mark, e); if (!here) return e;
    (async () => {
      let b = files.get(f.mark);
      if (!b) { b = await unpackFile(model().refFiles.get(f.hash), LIMITS.bytes).catch(() => null); if (!b || refMark(b) !== f.mark) throw new Error('not the file'); files.set(f.mark, b); }   // i18n-ignore: never shown. What is in the model must be the file its record names
      e.flat = await load(b); e.state = 'ok';
    })().catch((err) => { e.state = 'bad'; e.why = words(err); }).finally(() => { trim(); changed(); });
    return e;
  }
  function trim() { if (read.size <= 12) return; const used = new Set((model().state.refModels || []).flatMap((r) => [r.mark, r.was?.mark])); for (const k of [...read.keys()]) if (!used.has(k) && read.size > 12) { read.delete(k); files.delete(k); } }
  function compare(r) {
    if (!r.was) return null; const a = look(r.was), b = look(r); if (a.state !== 'ok' || b.state !== 'ok') return ['bad', 'none'].includes(a.state) ? { state: a.state, why: a.why } : null;
    const k = [r.was.mark, r.mark, r.was.k, r.k, r.was.up, r.up].join('|'); let d = diffs.get(k); if (!d) { d = compareModels(a.flat, b.flat, { was: r.was, now: r }); diffs.set(k, d); if (diffs.size > 4) diffs.delete(diffs.keys().next().value); } return d;
  }
  return { give, look, compare, bytes: (f) => files.get(f.mark) || null, forget: () => { for (const [k, e] of read) if (e.state !== 'ok') read.delete(k); diffs.clear(); } };
}
