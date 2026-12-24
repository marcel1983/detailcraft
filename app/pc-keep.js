/* SPDX-License-Identifier: Apache-2.0 */
/**
 * pc-keep.js — the points that were read, kept in this browser so that the file is not asked for the next day. Never in the model, never sent anywhere.
 *
 *   createKeep(factory = indexedDB) → { get(key) → Promise<flat | null>, put(key, flat, name) → Promise<bool>, size() → Promise<{ n, bytes }>, clear() → Promise }
 *   What is kept is limited to MAX_KEPT_POINTS bytes: the ones not used for longest go first. What cannot be kept (no room, private window) is only asked for again. cleanFlat(x): what comes back is checked.
 */
import { LIMITS } from './pc-flat.js';

export const MAX_KEPT_POINTS = 1.5e9;
export const weigh = (f) => ['pos', 'rgb', 'inten', 'start', 'origin', 'bounds'].reduce((s, k) => s + (f[k]?.byteLength || 0), 0);
export function cleanFlat(f) {
  try {
    if (!f || !(f.pos instanceof Float32Array) || !(f.start instanceof Uint32Array) || !(f.origin instanceof Float64Array) || !(f.bounds instanceof Float32Array) || !(f.n > 0) || f.n > LIMITS.most || f.pos.length !== 3 * f.n) return null;
    const b = f.start.length - 1; if (b < 1 || f.origin.length !== 3 * b || f.bounds.length !== 6 * b || f.start[0] !== 0 || f.start[b] !== f.n || (f.rgb && f.rgb.length !== 3 * f.n) || (f.inten && f.inten.length !== f.n) || f.main?.length !== 6 || f.box?.length !== 6) return null; for (let i = 0; i < b; i++) if (f.start[i] >= f.start[i + 1]) return null; return f;
  } catch { return null; }
}
const ask = (r) => new Promise((yes, no) => { r.onsuccess = () => yes(r.result); r.onerror = () => no(r.error); }), done = (tx) => new Promise((yes, no) => { tx.oncomplete = () => yes(true); tx.onerror = tx.onabort = () => no(tx.error); });
export function createKeep(factory = globalThis.indexedDB) {
  let db = null; const open = () => (db ||= new Promise((yes, no) => { const r = factory.open('detailcraft-clouds', 1); r.onupgradeneeded = () => { r.result.createObjectStore('points'); r.result.createObjectStore('list'); }; r.onsuccess = () => yes(r.result); r.onerror = r.onblocked = () => no(r.error); }).catch((e) => { db = null; throw e; }));
  const list = async () => { const d = await open(), tx = d.transaction('list'), s = tx.objectStore('list'), [k, v] = await Promise.all([ask(s.getAllKeys()), ask(s.getAll())]); return k.map((key, i) => ({ key, ...v[i] })).sort((a, b) => a.at - b.at); };
  return {
    async get(key) { try { const d = await open(), f = cleanFlat(await ask(d.transaction('points').objectStore('points').get(key))); if (f) { const tx = d.transaction('list', 'readwrite'), s = tx.objectStore('list'), e = await ask(s.get(key)); if (e) s.put({ ...e, at: Date.now() }, key); } return f; } catch { return null; } },
    async put(key, flat, name = '') { try { const bytes = weigh(flat); if (bytes > MAX_KEPT_POINTS) return false; const d = await open(), L = (await list()).filter((e) => e.key !== key), tx = d.transaction(['points', 'list'], 'readwrite'), P = tx.objectStore('points'), Q = tx.objectStore('list'); let all = L.reduce((s, e) => s + e.bytes, 0); for (const e of L) { if (all + bytes <= MAX_KEPT_POINTS) break; P.delete(e.key); Q.delete(e.key); all -= e.bytes; } P.put(flat, key); Q.put({ bytes, at: Date.now(), name: String(name).slice(0, 200) }, key); return await done(tx); } catch { return false; } },
    async size() { try { const L = await list(); return { n: L.length, bytes: L.reduce((s, e) => s + e.bytes, 0) }; } catch { return { n: 0, bytes: 0 }; } },
    async clear() { try { const d = await open(), tx = d.transaction(['points', 'list'], 'readwrite'); tx.objectStore('points').clear(); tx.objectStore('list').clear(); await done(tx); } catch { /* there was nothing */ } },
  };
}
