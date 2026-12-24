/* SPDX-License-Identifier: Apache-2.0 */
/**
 * pc-store.js — the points of the clouds of the open model: read once, held for the session and, when the user leaves it so, kept in this browser (pc-keep.js). No DOM.
 *
 *   createCloudStore({ model, changed, load, words, keep, keeping() }) →
 *     give(file, key, flat?, name?)      a file read by the window that opens it, or handed over again       fileOf(mark) → File | null
 *     look(r) → { state: 'ok' | 'wait' | 'none' | 'bad', flat, why, part }        part: 0 to 1 while it is read
 *     stop(r)       held() → bytes in memory        forget()
 */
import { cloudKey } from './pc-rec.js';
import { weigh } from './pc-keep.js';

export function createCloudStore({ model, changed, load, words, keep = null, keeping = () => true }) {
  const files = new Map(), read = new Map(), jobs = new Map(), list = () => model().state.pointClouds || [];
  const put = (key, flat, name) => { read.set(key, { state: 'ok', flat, why: '', part: 1 }); if (keep && keeping()) void keep.put(key, flat, name); trim(); };
  function give(file, mark, key = null, flat = null, name = '') { if (file) files.set(mark, file); if (flat) put(key, flat, name); else for (const [k, e] of read) if (k.startsWith(mark + '|') && e.state !== 'ok' && e.state !== 'wait') read.delete(k); }
  function start(r, key, e) { const f = files.get(r.mark); if (!f) return false; const job = load(f, { name: r.name, how: r.how || null, most: r.most, crop: r.crop || null }, (t) => { e.part = t.part; changed('part'); }); jobs.set(key, job); job.done.then((flat) => { if (flat.mark !== r.mark) throw new Error('another file'); put(key, flat, r.name); }).catch((err) => { e.state = 'bad'; e.why = words(err); }).finally(() => { jobs.delete(key); changed(); }); return true; }   // i18n-ignore: words() says it
  function look(r) {
    const key = cloudKey(r), had = read.get(key); if (had) return had; const e = { state: 'wait', flat: null, why: '', part: 0 }; read.set(key, e);
    void (async () => { const f = keep ? await keep.get(key) : null; if (read.get(key) !== e) return; if (f) { read.set(key, { state: 'ok', flat: f, why: '', part: 1 }); trim(); changed(); } else if (!start(r, key, e)) { e.state = 'none'; changed(); } })(); return e;
  }
  /** What no cloud of the model uses goes when there are more than a few: they are large. */
  function trim() { const used = new Set(list().map(cloudKey)), loose = [...read.keys()].filter((k) => !used.has(k) && read.get(k).state === 'ok'); while (loose.length > 2) read.delete(loose.shift()); }
  return { give, look, fileOf: (mark) => files.get(mark) || null, stop: (r) => jobs.get(cloudKey(r))?.stop(), held: () => [...read.values()].reduce((s, e) => s + (e.flat ? weigh(e.flat) : 0), 0), forget: () => { for (const j of jobs.values()) j.stop(); read.clear(); } };
}
