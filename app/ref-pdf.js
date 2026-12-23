/* SPDX-License-Identifier: Apache-2.0 */
/**
 * ref-pdf.js — a page of a PDF as a background: painted by pdf.js (Apache-2.0, /assets/vendor/pdfjs, loaded the first time a PDF is opened), with its lines and words
 * for the snaps. The unit of such a drawing is 1 mm of paper, y up, 0,0 at the lower left of the page as it is seen.
 * A PDF is somebody else's file: no script of it is run, no form or attachment is used, nothing is fetched for it.
 *
 *   readPdf(bytes, { page, limit }) → flat (as ref-flat.js gives it) + { kind: 'pdf', page, pages, paper: [w, h] (mm), raster }     limit: ms, then RefError('slow')
 *     raster false: painting this page would hold the app (ref-pdf-lines.js HEAVY), so its lines are shown instead, as those of a DXF; with none to show, RefError('pdf-heavy')
 *   paintOrLines(bytes, flat, opts) → canvas, or null when it took too long: then flat.raster is false from here on, with a note that says so
 *   paintPdf(bytes, { page, on: (layer) → bool, long, ink }) → canvas   the paper left out (see-through); ink: [r, g, b] what black is painted as; gray: all of it with the ink
 *   closePdfs()                                                         lets the open documents go
 */
import { RefError, mainBox } from './ref-flat.js';
import { pdfLines } from './ref-pdf-lines.js';

const MM = 25.4 / 72, HOME = 'pdfjs/', MOST_PX = 26e6, PAINT_LIMIT = 60000;
let lib = null;
const open = new Map();   // the documents used last, by their bytes
async function pdfjs() {
  if (!lib) lib = import(/* the import map says where it is */ 'pdfjs/build/pdf.min.mjs').then((m) => { m.GlobalWorkerOptions.workerSrc = import.meta.resolve(HOME + 'build/pdf.worker.min.mjs'); return m; }).catch(() => { lib = null; throw new RefError('pdf-lib'); });
  return lib;
}
async function docOf(bytes) {
  const P = await pdfjs(), had = open.get(bytes);
  if (had) return { P, doc: await had };
  const at = (d) => import.meta.resolve(HOME + d);
  const worker = new P.PDFWorker({ name: 'pdf' });   // its own: one that is stuck in a page answers nothing any more and has to be ended from here
  const job = P.getDocument({ data: bytes.slice(), worker, isEvalSupported: false, enableXfa: false, stopAtErrors: false, maxImageSize: 60e6, cMapUrl: at('cmaps/'), cMapPacked: true, standardFontDataUrl: at('standard_fonts/'), wasmUrl: at('wasm/'), iccUrl: at('iccs/') });
  job.onPassword = () => { void job.destroy(); };
  const p = job.promise.catch((e) => { if (open.get(bytes) === p) open.delete(bytes); worker.destroy(); throw new RefError(e?.name === 'PasswordException' || /destroy/i.test(e?.message || '') ? 'pdf-password' : 'pdf-bad'); });
  open.set(bytes, p); p.end = () => { void job.destroy().catch(() => {}); worker.destroy(); };
  while (open.size > 3) { const [k, v] = open.entries().next().value; open.delete(k); v.end(); }
  return { P, doc: await p };
}
export function closePdfs() { for (const v of open.values()) v.end(); open.clear(); }
/** The work on a file, or RefError(key) when it is not done in time: then its worker is ended too. */
async function inTime(bytes, limit, key, work, stop = () => {}) {
  let clock; const late = new Promise((_, no) => { clock = setTimeout(() => { stop(); const v = open.get(bytes); open.delete(bytes); v?.end(); no(new RefError(key, { s: limit / 1000 })); }, limit); });
  try { return await Promise.race([work, late]); } finally { clearTimeout(clock); }
}

async function pageOf(bytes, no) {
  const { P, doc } = await docOf(bytes);
  if (!(no >= 1 && no <= doc.numPages)) throw new RefError('pdf-page', { page: no, pages: doc.numPages });
  let page; try { page = await doc.getPage(no); } catch { throw new RefError('pdf-bad'); }
  return { P, doc, page };
}
const groupsOf = (oc) => { try { return [...oc].map(([id, g]) => ({ id, name: String(g.name ?? id).slice(0, 255), off: oc.isVisible({ type: 'OCG', id }) === false })); } catch { return []; } };

export const readPdf = (bytes, { page = 1, limit = 60000 } = {}) => inTime(bytes, limit, 'slow', readPage(bytes, page));
async function readPage(bytes, no) {
  const { P, doc, page } = await pageOf(bytes, no), view = page.getViewport({ scale: 1 }), oc = await doc.getOptionalContentConfig().catch(() => null);
  const paper = [view.width * MM, view.height * MM], t = view.transform, base = [t[0] * MM, -t[1] * MM, t[2] * MM, -t[3] * MM, t[4] * MM, (view.height - t[5]) * MM];
  if (!(paper[0] > 0 && paper[1] > 0 && paper[0] < 1e5 && paper[1] < 1e5)) throw new RefError('pdf-bad');
  const groups = oc ? groupsOf(oc) : [], names = new Map(), layers = [{ name: '', off: false }], byId = new Map();
  for (const g of groups) { let i = names.get(g.name); if (i === undefined) { i = layers.length; names.set(g.name, i); layers.push({ name: g.name, off: g.off }); } byId.set(g.id, i); }   // two groups of one name are switched together
  let L, notes = []; const note = (key, n = 1) => notes.push({ key, n, what: '' });
  try { L = pdfLines(await page.getOperatorList(), P.OPS, base, { layerOf: (id) => byId.get(id) ?? 0, tall: paper[1] }); } catch (e) { if (e instanceof RefError) throw e; throw new RefError('pdf-bad'); }
  const { heavy, ...lines } = L; if (heavy && !L.n) throw new RefError('pdf-heavy');
  if (heavy) note('pdf-heavy'); else if (L.more) note('pdf-many'); else if (!L.n) note('pdf-noline');
  const texts = [];
  try {
    for (const it of (await page.getTextContent()).items) {
      if (!it.str?.trim() || texts.length >= 60000) continue;
      const m = it.transform, w = [base[0] * m[0] + base[2] * m[1], base[1] * m[0] + base[3] * m[1]], v = [base[0] * m[2] + base[2] * m[3], base[1] * m[2] + base[3] * m[3]], q = 0.718;
      texts.push({ s: it.str.slice(0, 500), x: base[0] * m[4] + base[2] * m[5] + base[4], y: base[1] * m[4] + base[3] * m[5] + base[5], ux: w[0] * q, uy: w[1] * q, vx: v[0] * q, vy: v[1] * q, lay: 0, rgb: -1 });
    }
  } catch { /* the words only help to name lines */ }
  const box = [0, 0, ...paper];
  return { kind: 'pdf', version: '', cad: 0, raster: !heavy, page: no, pages: doc.numPages, paper, units: 4, unitMm: 1, layouts: [], layers, ...lines, rgb: new Int32Array(L.n).fill(-1), dash: new Float32Array(L.n), texts, box, main: L.n ? mainBox(L.xy, L.n, box) : box, notes };
}

export async function paintOrLines(bytes, flat, opts = {}) {
  if (!flat.raster) return null;
  try { return await paintPdf(bytes, opts); } catch (e) {
    if (e?.key !== 'pdf-heavy') throw e;
    if (flat.raster) { flat.raster = false; flat.notes.push({ key: flat.n ? 'pdf-heavy' : 'pdf-heavy-none', n: 1, what: '' }); }
    return null;
  }
}
export function paintPdf(bytes, { limit = PAINT_LIMIT, ...opts } = {}) { const on = {}; return inTime(bytes, limit, 'pdf-heavy', paintPage(bytes, opts, on), () => { on.late = true; on.task?.cancel(); }); }
async function paintPage(bytes, { page: no = 1, on = null, long = 4096, ink = [0, 0, 0], gray = false, paper = false } = {}, run = {}) {
  const { doc, page } = await pageOf(bytes, no), one = page.getViewport({ scale: 1 });
  const k = Math.min(long / Math.max(one.width, one.height), Math.sqrt(MOST_PX / (one.width * one.height))), view = page.getViewport({ scale: k });
  const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(view.width)); c.height = Math.max(1, Math.round(view.height));
  const g = c.getContext('2d', { willReadFrequently: true }), oc = await doc.getOptionalContentConfig().catch(() => null);
  if (oc && on) for (const x of groupsOf(oc)) oc.setVisibility(x.id, on(x.name));
  if (run.late) throw new RefError('pdf-heavy');
  try { run.task = page.render({ canvas: null, canvasContext: g, viewport: view, ...(oc ? { optionalContentConfigPromise: Promise.resolve(oc) } : {}), annotationMode: 1, background: '#ffffff' }); await run.task.promise; } catch { throw new RefError('pdf-bad'); }
  if (!paper) for (let y = 0; y < c.height; y += 512) {   // the paper goes away: what is darker than white stays, as strong as it is dark
    const d = g.getImageData(0, y, c.width, Math.min(512, c.height - y)), p = d.data;
    for (let i = 0; i < p.length; i += 4) {
      const lo = Math.min(p[i], p[i + 1], p[i + 2]), hi = Math.max(p[i], p[i + 1], p[i + 2]), a = 255 - lo;
      if (!a) { p[i + 3] = 0; continue; }
      const s = gray ? 0 : (hi - lo) / a;   // 0: a gray, painted with the ink
      for (let j = 0; j < 3; j++) { const own = (p[i + j] - lo) / a * 255; p[i + j] = (gray ? 0 : own) + ink[j] * (1 - s); }
      p[i + 3] = a;
    }
    g.putImageData(d, 0, y);
  }
  return c;
}
