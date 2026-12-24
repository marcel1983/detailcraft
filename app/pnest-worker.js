/* SPDX-License-Identifier: Apache-2.0 */
/** pnest-worker.js — lays plates on sheets away from the page: { ready } once it runs; { job } → { progress } … { result } or { error } (pnest-run.js). It is stopped by ending it. */
import { layOut } from './pnest-run.js';

self.postMessage({ ready: true });
self.onmessage = (ev) => {
  let last = 0;
  try { const result = layOut(ev.data.job, { progress: (p) => { const now = Date.now(); if (now - last > 150) { last = now; self.postMessage({ progress: p }); } } }); self.postMessage({ result }); } catch (e) { self.postMessage({ error: String(e?.message || e) }); }
};
