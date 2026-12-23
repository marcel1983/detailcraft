/* SPDX-License-Identifier: Apache-2.0 */
/**
 * ref-load.js — bytes → drawing (ref-flat.js), whatever they are: a DXF or DWG in a worker with a time limit, a PDF through pdf.js with the same limit. What was read is kept for the session.
 *
 *   loadDrawing(bytes, { sheet, page }) → Promise<flat>     throws RefError; bg.err.<key>
 *   refWords(e) → the sentence for a RefError (or for any other failure)
 */
import { t, has } from './i18n.js';
import { RefError } from './ref-flat.js';
import { kindOf, readDrawing, MAX_BYTES } from './ref-read.js';

export const TIME_LIMIT = 60000;
function inWorker(bytes, sheet) {
  return new Promise((resolve, reject) => {
    let w, over = false; const end = (f, v) => { if (over) return; over = true; clearTimeout(clock); w?.terminate(); f(v); };
    const clock = setTimeout(() => end(reject, new RefError('slow', { s: TIME_LIMIT / 1000 })), TIME_LIMIT);
    try { w = new Worker(new URL('./ref-worker.js', import.meta.url), { type: 'module', name: 'drawing' }); } catch { end(reject, null); return; }
    w.onmessage = (ev) => { const m = ev.data || {}; if (m.flat) end(resolve, m.flat); else end(reject, new RefError(m.err || 'dxf', m.fills)); };
    w.onerror = (ev) => { ev.preventDefault?.(); end(reject, null); };   // no worker to be had here: on the page, then
    w.postMessage({ bytes, sheet });
  });
}
export async function loadDrawing(bytes, { sheet = '', page = 1 } = {}) {
  if (!bytes?.length) throw new RefError('empty');
  if (bytes.length > MAX_BYTES) throw new RefError('big', { max: MAX_BYTES / 1e6 });
  const kind = kindOf(bytes);
  if (!kind) throw new RefError('kind');
  if (kind === 'pdf') return (await import('./ref-pdf.js')).readPdf(bytes, { page, limit: TIME_LIMIT });
  try { return await inWorker(bytes, sheet); } catch (e) { if (e) throw e; return readDrawing(bytes, { layout: sheet }); }
}
export const refWords = (e) => { const k = 'bg.err.' + (e instanceof RefError ? e.key : 'any'); return t(has(k) ? k : 'bg.err.any', e?.fills || {}); };
