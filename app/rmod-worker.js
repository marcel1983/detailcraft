/* SPDX-License-Identifier: Apache-2.0 */
/** rmod-worker.js — reads a reference model away from the page, so that a big one does not hold it: { ready } once it runs; { bytes } → { flat } or { err, fills } (rmod-read.js). */
import { readRefModel } from './rmod-read.js';
import { RmError, buffersOf } from './rmod-flat.js';

self.postMessage({ ready: true });   // from here on what goes wrong is the file, not the worker
self.onmessage = (ev) => {
  try { const flat = readRefModel(ev.data.bytes); self.postMessage({ flat }, buffersOf(flat)); }
  catch (e) { self.postMessage(e instanceof RmError ? { err: e.key, fills: e.fills } : { err: 'any', fills: {} }); }
};
