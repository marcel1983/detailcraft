/* SPDX-License-Identifier: Apache-2.0 */
/**
 * sheet-read.js — a table a person filled in, from a CSV file or a workbook (.xlsx), as rows of cells. No DOM. The file is untrusted: limits on size, rows and columns, nothing in it is run, a formula
 * gives the value that was saved with it.
 *
 *   readSheet(bytes, name) → { rows: [[string | number]], first: [the row number of each in the file], sheet?: its name, more?: other sheets with something in them }      throws SheetError { code: big empty kind locked zip xml old }
 *   splitCsv(text) → rows        separated by commas, semicolons or tabs, whichever its first lines use
 */
import { ZipIndex } from './bundle/read.js';
import { bounded, BcfError } from './bcf-file.js';
import { readXml, kid, kidsOf } from './bcf-xml.js';

export class SheetError extends Error { constructor(code) { super(code); this.name = 'SheetError'; this.code = code; } }
export const LIMITS = Object.freeze({ file: 20e6, rows: 50000, cols: 200, text: 2000, sheets: 50 });
const fail = (c) => { throw new SheetError(c); };

export function splitCsv(text) {
  const count = (sep) => { let n = 0, q = false; for (const ch of text.slice(0, 20000)) { if (ch === '"') q = !q; else if (!q && ch === sep) n++; } return n; };
  const own = /^sep=(.)\r?\n/i.exec(text), sep = own ? own[1] : [';', '\t', ','].map((s) => [count(s), s]).sort((a, b) => b[0] - a[0])[0][1]; if (own) text = text.slice(own[0].length);
  const rows = []; let row = [], cur = '', q = false; const cell = () => { if (row.length < LIMITS.cols) row.push(cur.trim().slice(0, LIMITS.text)); cur = ''; }, line = () => { cell(); rows.push(row); row = []; if (rows.length > LIMITS.rows) fail('big'); };
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]; if (q) { if (ch === '"') { if (text[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += ch; }
    else if (ch === '"' && !cur.trim()) { q = true; cur = ''; } else if (ch === sep) cell(); else if (ch === '\n' || ch === '\r') { if (ch === '\r' && text[i + 1] === '\n') i++; line(); } else cur += ch;
  }
  if (cur || row.length) line(); if (own) rows.unshift([]); return rows;
}
function decode(b) {
  if (b[0] === 0xff && b[1] === 0xfe) return new TextDecoder('utf-16le').decode(b); if (b[0] === 0xfe && b[1] === 0xff) return new TextDecoder('utf-16be').decode(b);
  try { return new TextDecoder('utf-8', { fatal: true }).decode(b); } catch { return new TextDecoder('windows-1252').decode(b); }   // as spreadsheets save a CSV in Spanish
}
const words = (x) => (!x ? '' : (x.t || '') + (x.k || []).filter((c) => !/(^|:)(rPh|phoneticPr|rPr)$/.test(c.n)).map(words).join(''));
const colOf = (ref) => { const m = /^([A-Z]{1,3})\d+$/.exec(ref || ''); return m ? [...m[1]].reduce((n, c) => n * 26 + c.charCodeAt(0) - 64, 0) - 1 : -1; };
async function xlsx(bytes) {
  let zip; try { zip = await ZipIndex.open(bytes); } catch { fail('zip'); }
  const get = async (name) => { if (!zip.entries.has(name)) return null; try { return readXml(await bounded(zip, name, 60e6)); } catch (e) { fail(e instanceof BcfError ? (e.code === 'locked' ? 'locked' : e.code === 'big' ? 'big' : 'xml') : 'xml'); } };
  const book = await get('xl/workbook.xml'); if (!book) fail('kind'); const rels = new Map(kidsOf(await get('xl/_rels/workbook.xml.rels'), 'Relationship').map((r) => [r.a?.Id, String(r.a?.Target || '').replace(/^\/?(xl\/)?/, 'xl/')]));
  const strings = kidsOf(await get('xl/sharedStrings.xml'), 'si').map((s) => words(s).slice(0, LIMITS.text)), list = kidsOf(kid(book, 'sheets'), 'sheet').filter((s) => s.a?.state !== 'hidden' && s.a?.state !== 'veryHidden').slice(0, LIMITS.sheets), out = [];
  for (const s of list) {
    const x = await get(rels.get(Object.entries(s.a || {}).find(([k]) => /(^|:)id$/.test(k))?.[1]) || ''); if (!x) continue; const rows = []; let at = 0;
    for (const r of kidsOf(kid(x, 'sheetData'), 'row')) {
      const no = Number(r.a?.r) || at + 1, row = []; at = no; if (rows.length >= LIMITS.rows) fail('big'); let c = -1;
      for (const q of kidsOf(r, 'c')) { const own = colOf(q.a?.r); c = own >= 0 ? own : c + 1; if (c >= LIMITS.cols) continue; const v = words(kid(q, 'v')), k = q.a?.t; let val = k === 's' ? strings[Number(v)] ?? '' : k === 'inlineStr' ? words(kid(q, 'is')) : k === 'str' || k === 'e' || k === 'b' ? v : v === '' ? '' : Number(v); if (typeof val === 'number' && !Number.isFinite(val)) val = v; while (row.length < c) row.push(''); row[c] = typeof val === 'string' ? val.trim().slice(0, LIMITS.text) : val; }
      rows.push({ no, row });
    }
    if (rows.some((r) => r.row.some((v) => v !== ''))) out.push({ name: String(s.a?.name || ''), rows });
  }
  if (!out.length) fail('empty'); return { rows: out[0].rows.map((r) => r.row), first: out[0].rows.map((r) => r.no), sheet: out[0].name, ...(out.length > 1 ? { more: out.slice(1).map((s) => s.name) } : {}) };
}
export async function readSheet(bytes, name = '') {
  if (bytes.length > LIMITS.file) fail('big'); if (!bytes.length) fail('empty');
  if (bytes[0] === 0x50 && bytes[1] === 0x4b) return xlsx(bytes); if (bytes[0] === 0xd0 && bytes[1] === 0xcf && bytes[2] === 0x11) fail('old');
  if (/\.(pdf|docx?|ods|zip|png|jpe?g)$/i.test(name) || (bytes.subarray(0, 4000).includes(0) && bytes[0] < 0xfe)) fail('kind');
  const rows = splitCsv(decode(bytes)); if (!rows.some((r) => r.some((v) => v !== ''))) fail('empty'); return { rows, first: rows.map((_, i) => i + 1) };
}
