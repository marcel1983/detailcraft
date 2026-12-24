/* SPDX-License-Identifier: Apache-2.0 */
/** pc-worker.js — reads a point cloud away from the page: { ready } once it runs; { file | bytes, name, what: 'head' | 'read', how, most, crop } → { tell }…, then { got } or { err, fills } (pc-read.js). */
import { srcOf, headOf, readCloud } from './pc-read.js';
import { PcError, buffersOf } from './pc-flat.js';

self.postMessage({ ready: true });
self.onmessage = async (ev) => {
  const m = ev.data; let last = 0;
  try {
    const src = srcOf(m.file || m.bytes), got = m.what === 'head' ? await headOf(src, m.name) : await readCloud(src, m, (tell) => { const now = Date.now(); if (now - last > 120) { last = now; self.postMessage({ tell }); } }); self.postMessage({ got }, m.what === 'head' ? [] : buffersOf(got));
  } catch (e) { self.postMessage(e instanceof PcError ? { err: e.key, fills: e.fills } : { err: e instanceof RangeError ? 'memory' : 'any', fills: {} }); }
};
