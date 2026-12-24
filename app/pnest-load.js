/* SPDX-License-Identifier: Apache-2.0 */
/**
 * pnest-load.js — runs a nesting in a worker.
 *   runNest(job, onProgress) → { done: Promise<result | null (cancelled)>, cancel() }       without workers it runs on the page, with the least effort, and `result.here` is true
 */
import { layOut } from './pnest-run.js';

export function runNest(job, onProgress = () => {}) {
  let w = null, over = false, finish = () => {}, clock = 0; const end = (fn, v) => { if (over) return; over = true; clearTimeout(clock); w?.terminate(); fn(v); };
  const done = new Promise((resolve, reject) => {
    finish = () => end(resolve, null); const here = () => setTimeout(() => { if (over) return; try { end(resolve, { ...layOut({ ...job, set: { ...job.set, effort: 1, seconds: Math.min(job.set.seconds, 20) } }, { progress: onProgress }), here: true }); } catch (e) { end(reject, e); } }, 30); let began = false;
    try { w = new Worker(new URL('./pnest-worker.js', import.meta.url), { type: 'module', name: 'nesting' }); } catch { here(); return; }
    w.onmessage = (ev) => { const m = ev.data || {}; began = true; if (m.progress) onProgress(m.progress); else if (m.result) end(resolve, m.result); else if (m.error) end(reject, new Error(m.error)); };
    w.onerror = (ev) => { ev.preventDefault?.(); if (over) return; if (began) end(reject, new Error(ev.message || 'worker')); else here(); };
    clock = setTimeout(() => end(reject, new Error('time')), job.set.seconds * 2000 + 120000);   // one that hangs is ended: the engine keeps its own time long before
    w.postMessage({ job });
  });
  return { done, cancel: () => finish() };
}
