/* SPDX-License-Identifier: Apache-2.0 */
/**
 * send-files.js — the parcel of a sending (send-rec.js): the lists and the NC files the shop got, kept so that they are given again byte for byte, whatever the model or the program is then. No DOM.
 *
 * The parcel is one text in Model.refFiles, packed as its other files are (ref-rec.js): { v: 1, at: [year, month, day, hours, minutes, seconds], files: { lists?, nc? } }, each
 * { name, crc: of the finished file, in: [[name, text] | [name, base64, 1]] }. A finished file is a zip that only stores (zip.js), so its entries and those six numbers make the same bytes in
 * any time zone; its CRC is looked at each time. The drawings are kept beside it, as the copies of issued sheets are (issue-copies.js).
 *
 *   packParcel({ at, lists: { name, sheets }, nc: { name, files } }) → a promise of its text      sheets as writeXlsx takes them
 *   openParcel(text) → a promise of { lists?: { name, bytes }, nc?: { name, bytes, n } }     throws in words: what is in it is not trusted, it may come from anybody's file
 *   sendingSize(x, refFiles, issueCopies) → characters it takes in the file
 */
import { zip, crc32 } from './zip.js';
import { writeXlsx } from './xlsx.js';
import { packFile, unpackFile } from './ref-rec.js';
import { t } from './i18n.js';

const OPEN_MAX = 200e6, FILES = 60000;
const hex = (bytes) => crc32(bytes).toString(16).toUpperCase().padStart(8, '0');
/** The day and time as they were written, for zip.js, which only asks for these. */
const clock = ([y, mo, d, h, mi, s]) => ({ getFullYear: () => y, getMonth: () => mo - 1, getDate: () => d, getHours: () => h, getMinutes: () => mi, getSeconds: () => s });
export const clockNow = (d = new Date()) => [d.getFullYear(), d.getMonth() + 1, d.getDate(), d.getHours(), d.getMinutes(), d.getSeconds()];
const utf8 = (b) => { try { return new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(b); } catch { return null; } };
const base64 = (b) => { let s = ''; for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000)); return btoa(s); };
const entry = (f) => { const s = typeof f.data === 'string' ? f.data : utf8(f.data); return s === null ? [f.name, base64(f.data), 1] : [f.name, s]; };
const finished = (list, at) => zip(list.map(([name, s, b]) => ({ name, data: b ? Uint8Array.from(atob(s), (c) => c.charCodeAt(0)) : s })), clock(at));

export async function packParcel({ at, lists = null, nc = null }) {
  const files = {}, add = (k, name, list) => { const l = list.map(entry); files[k] = { name, crc: hex(finished(l, at)), in: l }; };
  if (lists) add('lists', lists.name, writeXlsx(lists.sheets, { entries: true }));
  if (nc?.files.length) add('nc', nc.name, nc.files);
  return packFile(new TextEncoder().encode(JSON.stringify({ v: 1, at, files })));
}

/** What our own writer puts in a workbook, and nothing else: no formulas, no links to elsewhere, no declarations. */
const BOOK = /^(\[Content_Types\]\.xml|_rels\/\.rels|xl\/(workbook|styles)\.xml|xl\/_rels\/workbook\.xml\.rels|xl\/worksheets\/sheet\d{1,3}\.xml)$/, ODD = /<!DOCTYPE|<!ENTITY|<f[\s>]|<hyperlink|<[^>]*(TargetMode|externalLink|vbaProject|oleObject|ddeLink)/i;
const NC = /^[^\\/:*?"<>|\u0000-\u001f]{1,120}\.[a-z0-9]{1,5}$/i, NOT_NC = /\.(exe|com|bat|cmd|ps1|js|vbs|wsf|scr|msi|lnk|html?|svg|jar|sh|dll|hta|reg)$/i;
export async function openParcel(text) {
  const bad = () => new Error(t('send.err.parcel')); let j;
  try { j = JSON.parse(new TextDecoder().decode(await unpackFile(text, OPEN_MAX))); } catch { throw bad(); }
  const num = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi, A = j?.at, out = {};
  if (j?.v !== 1 || !Array.isArray(A) || !num(A[0], 1980, 2107) || !num(A[1], 1, 12) || !num(A[2], 1, 31) || !num(A[3], 0, 23) || !num(A[4], 0, 59) || !num(A[5], 0, 60) || !j.files || typeof j.files !== 'object') throw bad();
  for (const k of ['lists', 'nc']) {
    const f = Object.hasOwn(j.files, k) ? j.files[k] : null; if (!f) continue;
    if (typeof f.name !== 'string' || !Array.isArray(f.in) || !f.in.length || f.in.length > FILES || !f.in.every((q) => Array.isArray(q) && typeof q[0] === 'string' && typeof q[1] === 'string')) throw bad();
    if (new Set(f.in.map((q) => q[0].toLowerCase())).size < f.in.length || !f.in.every(([n, s, b]) => (k === 'lists' ? BOOK.test(n) && !b && !ODD.test(s) : NC.test(n) && !NOT_NC.test(n)))) throw bad();
    let bytes; try { bytes = finished(f.in, A); } catch { throw bad(); }
    if (hex(bytes) !== f.crc) throw bad();
    out[k] = { name: f.name.replace(/[\\/:*?"<>|\u0000-\u001f]+/g, '-').slice(0, 200) || k, bytes, n: f.in.length };
  }
  return out;
}
export function sendingSize(x, refFiles, issueCopies) {
  const all = [x, ...(x.past || [])], files = new Set(all.map((b) => b.file).filter(Boolean)), copies = new Set(all.flatMap((b) => b.sheets.map((q) => q.copy)).filter(Boolean)), len = (set, store) => [...set].reduce((n, h) => n + (store?.get(h)?.length || 0), 0);
  return len(files, refFiles) + len(copies, issueCopies) + JSON.stringify(x).length;
}
