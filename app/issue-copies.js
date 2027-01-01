/* SPDX-License-Identifier: Apache-2.0 */
/**
 * issue-copies.js — the drawings kept as they were issued. No DOM.
 *
 * Issuing a sheet keeps what was printed: its finished display list, title block, revision table and clouds included, so "rev A as issued" can be seen and
 * printed when the model is another one. A copy is one text, compressed; the Model keeps it once under its hash in `issueCopies`, outside undo (as the
 * pictures' PNGs), the issue names it (`copy`, issues.js), and the file carries those some issue names (toJSON's `issueCopies`: a list of texts).
 *
 *   packSheet(sheet, more) → a promise of its text; more = { rev, date, … } over what the sheet says of itself
 *   readCopy(text, pictureOf) → a promise of { id, kind, number, title, scale, rev, date, w, h, paper, items, dims: [] }, ready for the canvas, PDF, DWG and DXF, or null when
 *       it cannot be read. Coordinates come back to 0.0001 mm, as a PDF writes them. What only the editing of a sheet needs is not kept.
 *       pictureOf(hash) → a picture's text (the store's get); one that is not there is left without its data and drawn as its outline
 *   cleanCopy(text) → the text, or null: is it a copy at all (from a file or a colleague, untrusted)
 *   copyPictures(text) → the hashes of the pictures it shows ('image' items: the logo), read without opening it. A picture is a text of the same store, once
 *       however many copies show it: Model.namedCopies names it with them, so it goes where they go
 *   sheetPictures(sheet) → those pictures' texts · cleanStored(text) → the text when it is a copy or such a picture, else null
 *   makeCopies(sheets, list, room) → a promise of { copies: Map(sheet id → text), pictures: [text], full }: a copy for each issue record of `list` from the finished sheets (made
 *       with the issue already in the state, so they say the new revision), as long as `room` characters last; full: how many had none left
 *   copiesOf(issues, store) → { n, chars, lost }: the copies some issue names, their size in the file, and how many of them are not in the store
 *   olderCopies(issues) → the ids of the issues with a copy that are not the last of their sheet
 *   batchesOf(list, copies, max, pictures) → the records in groups, each of about `max` characters at most with its copies: a live session's edits have a limit.
 *       The pictures go with the first one
 *
 * The text: 'DCS1' . 'z' (deflate) or 'p' (plain, where the browser cannot) . picture hashes . base64 of the JSON [head, styles, strings, numbers]. The
 * numbers are the coordinates one after the other, each as its difference from the one before, which is what makes it small: some 2 to 5 kB a sheet.
 */
import { idsHash } from './ids/record.js';
import { cleanLogo } from './title-block.js';
import { cleanLogo as officeLogo } from './logo.js';

/** A logo of a title block: the JPEG of a template, or the PNG or JPEG of Settings (logo.js); { data, w, h } or null. */
const logoOf = (v) => { if (typeof v !== 'string') return null; const a = cleanLogo(v); if (a) return a; const b = officeLogo(v); return b && { data: b.src, w: b.w, h: b.h }; };

export const COPIES_ROOM = 20e6;       // characters of copies one file takes: about five thousand sheets
const COPY_MAX = 4e6, READ_MAX = 64e6, OPEN_MAX = 40e6, ITEMS_MAX = 400000;
const Q = 1e4, HEAD = /^DCS1\.([zp])\.((?:cc53-[0-9a-f]{14})?(?:,cc53-[0-9a-f]{14})*)\.([A-Za-z0-9+/]+={0,2})$/;

// ---- the display list as numbers ----
const num = (v) => (Number.isFinite(v) ? v : 0);
const pictureHash = (it) => (it.data ? idsHash(it.data) : String(it.hash));
function encode(sheet, more) {
  const styles = [], strings = [], nums = [], styleAt = new Map(), stringAt = new Map(), pics = new Set();
  const index = (list, map, v) => { const k = typeof v === 'string' ? v : JSON.stringify(v); if (!map.has(k)) { map.set(k, list.length); list.push(v); } return map.get(k); };
  const str = (s) => index(strings, stringAt, String(s)), q = (v) => Math.round(num(v) * Q);
  let px = 0, py = 0;
  const point = (x, y) => { const a = q(x), b = q(y); nums.push(a - px, b - py); px = a; py = b; };
  const dim = (id) => { const m = /^d(\d{1,9})$/.exec(id); nums.push(m ? +m[1] : -1 - str(id)); };   // a dimension's name (dwgout.js)
  for (const it of sheet.items) {
    const tail = [it.dim?.length || 0, it.dimRec && it.dimRec.dir !== 'a' ? (Array.isArray(it.dimRec.from) ? 2 : 1) : 0], w = Math.round((it.w ?? 0.25) * 1e4) / 1e4, dash = it.dash?.length ? it.dash : 0;
    if (it.k === 'path') { nums.push(index(styles, styleAt, ['p', w, dash, it.closed ? 1 : 0, it.fill ? 1 : 0, it.pts.length, ...tail])); for (const p of it.pts) point(p[0], p[1]); }
    else if (it.k === 'circle') { nums.push(index(styles, styleAt, ['c', w, dash, it.fill ? 1 : 0, ...tail]), q(it.r)); point(it.c[0], it.c[1]); }
    else if (it.k === 'text') { nums.push(index(styles, styleAt, ['t', num(it.h), it.align || 'left', it.bold ? 1 : 0, Math.round(num(it.rot || 0) * 1e7) / 1e7, ...tail]), str(it.s)); point(it.x, it.y); }
    else if (it.k === 'image') { const h = pictureHash(it); pics.add(h); nums.push(index(styles, styleAt, ['i', num(it.pw), num(it.ph), String(it.alt || '').slice(0, 200), ...tail]), str(h), q(it.w), q(it.h)); point(it.x, it.y); }
    else continue;
    for (const id of it.dim || []) dim(id);
    if (it.dimRec && it.dimRec.dir !== 'a') { const r = it.dimRec; dim(r.id); nums.push(r.dir === 'v' ? 1 : 0, Math.round(num(r.lfac) * 1000), ...[].concat(r.from).slice(0, 2).map(q)); }
  }
  const head = { id: sheet.id, kind: sheet.kind || '', number: sheet.number || '', title: sheet.title || '', scale: typeof sheet.scale === 'string' ? sheet.scale : '', rev: sheet.rev || '', date: '', paper: sheet.paper || '', ...more, w: num(sheet.w), h: num(sheet.h) };
  return { json: JSON.stringify([head, styles, strings, nums]), pics: [...pics].filter((h) => /^cc53-[0-9a-f]{14}$/.test(h)) };
}

function decode(json) {
  const [head, styles, strings, nums] = JSON.parse(json), items = [];
  if (![styles, strings, nums].every(Array.isArray) || !(head.w > 0 && head.w <= 5000 && head.h > 0 && head.h <= 5000)) return null;
  let i = 0, px = 0, py = 0;
  const next = () => { const v = nums[i++]; if (!Number.isSafeInteger(v)) throw new Error('copy'); return v; };   // i18n-ignore (caught in readCopy)
  const point = () => { px += next(); py += next(); return [px / Q, py / Q]; };
  const str = (k) => { const s = strings[k]; if (typeof s !== 'string') throw new Error('copy'); return s; };   // i18n-ignore (caught in readCopy)
  const dim = () => { const v = next(); return v >= 0 ? 'd' + v : str(-1 - v); };
  const pen = (w, dash) => ({ w: w >= 0 && w < 100 ? w : 0.25, dash: Array.isArray(dash) && dash.length <= 12 && dash.every((v) => v >= 0 && v < 1000) && dash.some((v) => v > 0) ? dash : null });
  while (i < nums.length) {
    const s = styles[next()];
    let it;
    if (!Array.isArray(s) || items.length >= ITEMS_MAX) return null;
    if (s[0] === 'p') { it = { k: 'path', pts: [], ...pen(s[1], s[2]), closed: !!s[3], fill: !!s[4] }; for (let n = s[5]; n > 0; n--) it.pts.push(point()); }
    else if (s[0] === 'c') { const r = Math.max(0, next() / Q); it = { k: 'circle', c: point(), r, ...pen(s[1], s[2]), fill: !!s[3] }; }
    else if (s[0] === 't') { const text = str(next()), [x, y] = point(); it = { k: 'text', s: text, x, y, h: s[1] > 0 && s[1] < 500 ? s[1] : 2.5, align: ['center', 'right'].includes(s[2]) ? s[2] : 'left', bold: !!s[3], rot: num(s[4]) }; }
    else if (s[0] === 'i') { const hash = str(next()), w = next() / Q, h = next() / Q, [x, y] = point(); it = { k: 'image', x, y, w, h, hash, ...(s[1] > 0 && s[2] > 0 ? { pw: s[1], ph: s[2] } : {}), ...(typeof s[3] === 'string' && s[3] ? { alt: s[3] } : {}) }; }
    else return null;
    const [nDim, rec] = s.slice(-2);
    if (nDim) { it.dim = []; for (let n = nDim; n > 0; n--) it.dim.push(dim()); }
    if (rec) { const id = dim(), dir = next() ? 'v' : 'h', lfac = next() / 1000, from = [next() / Q]; if (rec === 2) from.push(next() / Q); it.dimRec = { id, dir, from: rec === 2 ? from : from[0], lfac }; }
    items.push(it);
  }
  const word = (k, n = 120) => (typeof head[k] === 'string' ? head[k].slice(0, n) : '');
  return { id: word('id'), kind: word('kind', 20), number: word('number', 40), title: word('title', 200), scale: word('scale', 60), rev: word('rev', 5), date: word('date', 10), paper: word('paper', 40), w: head.w, h: head.h, items, dims: [] };
}

// ---- compressed text ----
async function through(bytes, stream, max = Infinity) {
  const reader = new Blob([bytes]).stream().pipeThrough(stream).getReader(), parts = [];
  let n = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    if ((n += value.length) > max) { reader.cancel().catch(() => {}); throw new Error('copy'); }   // i18n-ignore (caught in readCopy)
    parts.push(value);
  }
  const out = new Uint8Array(n);
  let at = 0;
  for (const p of parts) { out.set(p, at); at += p.length; }
  return out;
}
function base64(bytes) {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}

export async function packSheet(sheet, more = {}) {
  const { json, pics } = encode(sheet, more), raw = new TextEncoder().encode(json);
  let kind = 'p', body = raw;
  if (typeof CompressionStream !== 'undefined') { try { body = await through(raw, new CompressionStream('deflate')); kind = 'z'; } catch { body = raw; } }
  return ['DCS1', kind, pics.join(','), base64(body)].join('.');
}
export const cleanCopy = (text) => (typeof text === 'string' && text.length <= COPY_MAX && HEAD.test(text) ? text : null);
export const copyPictures = (text) => (/^DCS1\.[zp]\./.test(text) ? text.slice(7, text.indexOf('.', 7)).split(',').filter((h) => /^cc53-[0-9a-f]{14}$/.test(h)) : []);   // not HEAD: it would read all of a long text
export const sheetPictures = (sheet) => [...new Set(sheet.items.filter((it) => it.k === 'image' && it.data).map((it) => it.data))];
export const cleanStored = (text) => cleanCopy(text) || logoOf(text)?.data || null;
export async function readCopy(text, pictureOf = null) {
  const m = cleanCopy(text) && HEAD.exec(text);
  if (!m) return null;
  try {
    const bytes = Uint8Array.from(atob(m[3]), (c) => c.charCodeAt(0));
    const sheet = decode(new TextDecoder().decode(m[1] === 'z' ? await through(bytes, new DecompressionStream('deflate'), OPEN_MAX) : bytes));
    for (const it of sheet?.items || []) if (it.k === 'image') { const p = logoOf(pictureOf?.(it.hash)); if (p) Object.assign(it, { data: p.data, pw: p.w, ph: p.h }); }
    return sheet;
  } catch { return null; }
}

export async function makeCopies(sheets, list, room = COPIES_ROOM) {
  const by = new Map(sheets.map((s) => [s.id, s])), copies = new Map(), pictures = new Set();
  let full = 0;
  for (const x of list) {
    const sh = by.get(x.sheet), text = sh ? cleanCopy(await packSheet(sh, { rev: x.rev, date: x.date })) : null;
    const more = sh ? sheetPictures(sh).filter((p) => !pictures.has(p)) : [], size = more.reduce((n, p) => n + p.length, text?.length || 0);
    if (!text || size > room) { full++; continue; }
    copies.set(x.sheet, text); more.forEach((p) => pictures.add(p)); room -= size;
  }
  return { copies, pictures: [...pictures], full };
}

export function copiesOf(issues, store) {
  const named = new Set((issues || []).map((x) => x.copy).filter(Boolean));
  let n = 0, chars = 0;
  const pics = new Set();
  for (const h of named) { const text = store.get(h); if (text) { n++; chars += text.length; copyPictures(text).forEach((p) => pics.add(p)); } }
  for (const h of pics) chars += store.get(h)?.length || 0;
  return { n, chars, lost: named.size - n };
}
export function olderCopies(issues) {
  const last = new Map((issues || []).map((x) => [x.sheet, x.id]));
  return (issues || []).filter((x) => x.copy && last.get(x.sheet) !== x.id).map((x) => x.id);
}
export function batchesOf(list, copies, max = Infinity, pictures = []) {
  const out = [], first = pictures.reduce((q, p) => q + p.length, 0);
  let n = Infinity;
  for (const x of list) {
    const size = JSON.stringify(x).length + (copies.get(x.sheet)?.length || 0);
    if (n + size > max || !out.length) { n = out.length ? 0 : first; out.push([]); }
    out.at(-1).push(x); n += size;
  }
  return out;
}

/** What a file brings (untrusted): the copies its issues name. hashOf: the store's (ids/record.js idsHash). */
export function readCopies(list, issues, hashOf) {
  const named = new Set(issues.map((x) => x.copy).filter(Boolean)), out = [], all = (Array.isArray(list) ? list : []).slice(0, 50000), pics = new Set();
  let left = READ_MAX;
  const take = (v, clean, of) => { const text = clean(v); if (!text || (left -= text.length) < 0 || !of.has(hashOf(text))) return; out.push(text); if (of === named) copyPictures(text).forEach((h) => pics.add(h)); };
  for (const v of all) take(v, cleanCopy, named);
  if (pics.size) for (const v of all) take(v, (q) => logoOf(q)?.data || null, pics);
  return out;
}
