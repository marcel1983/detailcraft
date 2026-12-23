/* SPDX-License-Identifier: Apache-2.0 */
/**
 * ref-read.js — the bytes of a drawing somebody else made → the lines, points and words of a background (ref-flat.js). No DOM: it runs in ref-worker.js and in Node.
 * The kind is told by what is in the file, never by its name. A file that cannot be read whole is refused (RefError: words bg.err.<key>); nothing is shown with holes.
 *
 *   kindOf(bytes) → 'dxf' | 'dxfb' | 'dwg' | 'pdf' | ''
 *   readDrawing(bytes, { layout }) → flat + { kind, version, cad }       DXF and DWG only; a PDF goes through ref-pdf.js
 *   MAX_BYTES, DWG_YEARS
 */
import { flatten, RefError } from './ref-flat.js';
import { readDxfModel } from './dxfread/dxf-model.js';
import { decodeDxfBytes } from './dxfread/dxf-decode.js';
import { isBinaryDxf, binaryDxfToText } from './dxfread/dxf-binary.js';
import { readDwg } from './dwg/read.js';

export const MAX_BYTES = 80e6;
/** The DWG versions that are read: those the program writes itself, so that they can be tested. */
export const DWG_YEARS = Object.freeze({ AC1015: 2000, AC1018: 2004, AC1021: 2007, AC1024: 2010, AC1027: 2013, AC1032: 2018 });

const ascii = (b, n) => { let s = ''; for (let i = 0; i < Math.min(n, b.length); i++) s += String.fromCharCode(b[i]); return s; };

export function kindOf(bytes) {
  const head = ascii(bytes, 1100);
  if (/^AC(10\d\d|1\.\d|2\.\d+)/.test(head) || /^MC0\.0/.test(head)) return 'dwg';
  if (head.includes('%PDF-')) return 'pdf';
  if (isBinaryDxf(bytes)) return 'dxfb';
  const s = head.replace(/^\u00ef\u00bb\u00bf/, '').replace(/^\s*999\s*\r?\n[^\n]*\n/g, '');
  if (/^\s*0\s*\r?\n\s*SECTION\s*\r?\n/i.test(s) || /^\s*(999\s*\r?\n[^\n]*\r?\n\s*)*0\s*\r?\n\s*SECTION/i.test(head)) return 'dxf';
  return '';
}

/** Whether a text DXF has its end: one cut off in the middle by a copy that failed has not. */
const whole = (text) => /(^|\n)\s*0\s*\r?\n\s*EOF\s*$/i.test(text.slice(-200).replace(/\u0000|\u001a/g, ''));

export function readDrawing(bytes, opts = {}) {
  if (!bytes?.length) throw new RefError('empty');
  if (bytes.length > MAX_BYTES) throw new RefError('big', { max: MAX_BYTES / 1e6 });
  const kind = kindOf(bytes);
  if (!kind || kind === 'pdf') throw new RefError(kind ? 'pdf' : 'kind');
  let model, version = '';
  if (kind === 'dwg') {
    version = ascii(bytes, 6);
    if (!DWG_YEARS[version]) throw new RefError('dwg-version', { version });
    try { model = readDwg(bytes); } catch { throw new RefError('dwg'); }
    if (!model || model.report?.error) throw new RefError('dwg');
    if ((model.report?.notes || []).length) throw new RefError('dwg-part');
    for (const b of model.blocks) for (const e of b.entities) if (e.damaged) throw new RefError('dwg-part');
  } else {
    let text;
    try { text = kind === 'dxfb' ? binaryDxfToText(bytes) : decodeDxfBytes(bytes); } catch { throw new RefError('dxf'); }
    if (typeof text !== 'string') text = text?.text ?? '';
    if (!whole(text)) throw new RefError('cut');
    try { model = readDxfModel(text); } catch { throw new RefError('dxf'); }
    if (!model || model.report?.error) throw new RefError('dxf');
    version = String(model.version || '');
  }
  let flat;
  try { flat = flatten(model, opts); } catch (e) { if (e instanceof RefError) throw e; throw new RefError(kind === 'dwg' ? 'dwg' : 'dxf'); }
  return { ...flat, kind: kind === 'dxfb' ? 'dxf' : kind, version, cad: DWG_YEARS[version] || 0 };
}
