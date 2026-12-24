/* SPDX-License-Identifier: Apache-2.0 */
/**
 * pc-load.js — a file of a laser scan → its points, in a worker that can be stopped.
 *
 *   loadCloud(file or bytes, { name, how, most, crop }, tell) → { done: Promise<flat>, stop() }        peekCloud(file, name) → { done: Promise<head>, stop() }        (pc-read.js; stop(): done throws PcError 'stopped')
 *   pcWords(e) → the sentence for what went wrong
 */
import { t, has } from './i18n.js';
import { PcError, LIMITS } from './pc-flat.js';
import { srcOf, headOf, readCloud } from './pc-read.js';

function run(file, job, tell) {
  let stop = () => {}; const done = new Promise((resolve, reject) => {
    let w = null, over = false, began = false; const end = (f, v) => { if (over) return; over = true; clearTimeout(clock); w?.terminate(); f(v); }; stop = () => end(reject, new PcError('stopped'));
    const size = file?.size ?? file?.length ?? 0, here = () => { (job.what === 'head' ? headOf(srcOf(file), job.name) : readCloud(srcOf(file), job, tell)).then((v) => end(resolve, v), (e) => end(reject, e)); };   // no worker to be had: on the page, for a small file
    const clock = setTimeout(() => end(reject, new PcError('slow', { min: LIMITS.seconds / 60 })), LIMITS.seconds * 1000);
    try { w = new Worker(new URL('./pc-worker.js', import.meta.url), { type: 'module', name: 'cloud' }); } catch { here(); return; }
    w.onmessage = (ev) => { const m = ev.data || {}; began = true; if (m.ready) return; if (m.tell) { if (!over) tell?.(m.tell); } else if (m.got) end(resolve, m.got); else end(reject, new PcError(m.err || 'any', m.fills)); };
    w.onerror = (ev) => { ev.preventDefault?.(); if (began || size > 20e6) end(reject, new PcError(began ? 'memory' : 'any')); else here(); }; w.postMessage(file instanceof Uint8Array ? { ...job, bytes: file } : { ...job, file });
  });
  return { done, stop: () => stop() };
}
export const loadCloud = (file, o = {}, tell = null) => run(file, { ...o, what: 'read' }, tell);
export const peekCloud = (file, name = '') => run(file, { name, what: 'head' }, null);
export const pcWords = (e) => { const k = 'pc.err.' + (e instanceof PcError ? e.key : 'any'); return t(has(k) ? k : 'pc.err.any', e?.fills || {}); };
