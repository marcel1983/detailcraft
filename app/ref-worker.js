/* SPDX-License-Identifier: Apache-2.0 */
/** ref-worker.js — reads a DXF or DWG away from the page, so that a big one does not hold it: { bytes, sheet } → { flat } or { err, fills } (ref-read.js). */
import { readDrawing } from './ref-read.js';
import { RefError } from './ref-flat.js';

self.onmessage = (ev) => {
  const { bytes, sheet } = ev.data || {};
  try { const flat = readDrawing(bytes, { layout: sheet || '' }), B = (a) => a.buffer; self.postMessage({ flat }, [flat.xy, flat.lay, flat.rgb, flat.flag, flat.dash, flat.pts, flat.ptLay, flat.ptKind].map(B)); }
  catch (e) { self.postMessage(e instanceof RefError ? { err: e.key, fills: e.fills } : { err: 'dxf', fills: {} }); }
};
