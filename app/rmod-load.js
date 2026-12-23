/* SPDX-License-Identifier: Apache-2.0 */
/**
 * rmod-load.js — bytes → reference model (rmod-flat.js), in a worker that is stopped when it takes too long.
 *
 *   loadRefModel(bytes) → Promise<flat>     throws RmError; rm.err.<key>          rmWords(e) → the sentence for it, or for any other failure
 */
import { t, has } from './i18n.js';
import { RmError, LIMITS } from './rmod-flat.js';
import { modelKind, readRefModel } from './rmod-read.js';

export function loadRefModel(bytes) {
  if (!bytes?.length) return Promise.reject(new RmError('empty'));
  if (bytes.length > LIMITS.bytes) return Promise.reject(new RmError('big', { max: LIMITS.bytes / 1e6 }));
  const kind = modelKind(bytes); if (!kind || kind === 'zip' || kind === 'xml' || kind === 'cis2') return Promise.reject(new RmError(kind || 'kind'));
  return new Promise((resolve, reject) => {
    let w, over = false; const end = (f, v) => { if (over) return; over = true; clearTimeout(clock); w?.terminate(); f(v); };
    const here = () => { try { end(resolve, readRefModel(bytes)); } catch (e) { end(reject, e); } };   // no worker to be had: on the page
    const clock = setTimeout(() => end(reject, new RmError('slow', { s: LIMITS.seconds })), LIMITS.seconds * 1000 + 5000);
    try { w = new Worker(new URL('./rmod-worker.js', import.meta.url), { type: 'module', name: 'model' }); } catch { here(); return; }
    let began = false; w.onmessage = (ev) => { began = true; const m = ev.data || {}; if (m.ready) return; if (m.flat) end(resolve, m.flat); else end(reject, new RmError(m.err || 'any', m.fills)); };
    w.onerror = (ev) => { ev.preventDefault?.(); if (began || bytes.length > 20e6) end(reject, new RmError('any')); else here(); };   // only a worker that never ran: one that was stopped by the file (no memory left) would take the page with it here
    w.postMessage({ bytes });
  });
}
export const rmWords = (e) => { const k = 'rm.err.' + (e instanceof RmError ? e.key : 'any'); return t(has(k) ? k : 'rm.err.any', e?.fills || {}); };
