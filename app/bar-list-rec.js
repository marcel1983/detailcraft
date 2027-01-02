/* SPDX-License-Identifier: Apache-2.0 */
/**
 * bar-list-rec.js — the lists of bars that were sent to the shop, as the model keeps them. No DOM. A bar already bent has its mark tied on, so a mark that went out stays taken for that bar.
 *
 *   state.barLists = [{ id: 'bl-<n>', no, at, by?, note?, rows: [{ m, k, b, s, d, L, n, g?, f? }] }]       the oldest first (sentOrder); absent: none was sent
 *     no: 1, 2, 3 … (0: it could not be read); two people who sent one each before their copies were joined may have the same · at: 'YYYY-MM-DD' or 'YYYY-MM-DD hh:mm' ('': it could not be read)
 *     m: mark · k: print of its form (kept-marks.js printOf) · b: size · s: shape (rc/bars.js) · d: dimensions, mm · L: cut length, mm · n: how many · g: the steel as it was written · f: its fy, MPa
 *   What a list says is not changed afterwards: it is on paper. Nothing in one is a number of the model's: a mark that reads as one is only a mark.
 *
 *   cleanBarList(x) → { rec, lost } | null      untrusted; lost: rows left out: they could not be read, their mark was there twice, or they are too many
 *   readBarLists(j, s, warnings)                from a file into the state; every list that lost something is named
 *   addBarList(tx, { at, by, note, rows }) → id     dropBarList(tx, id)      the last one only: its marks are free again
 *   sentOrder(list) → the same list, put in the order they were sent: by number, then date, then id, so that everybody has the same one last
 *   sayBarList(x) → 'List of bars 2, 2026-12-24'
 */
import { t } from './i18n.js';
import { word as plain, isDay, newId, putList } from './prod-rec.js';

export const BAR_LISTS = Object.freeze({ lists: 200, rows: 5000, all: 50000 }), NOTE = 300;
const SIZE = /^(#(?:[3-9]|1[01])|1\/4|H(?:8|10|12|16|20|25|32|40)|Ø\d{1,3}(?:\.\d)?)$/, SHAPE = /^(S|L|U|X|X135|T|T90|K|Z|arc)$/, PRINT = /^[0-9A-F]{16}$/, DIM = /^([A-H]|X\d{1,3})$/;
const word = (v, n) => [...plain(v, Infinity).replace(/\p{Cs}/gu, ' ')].slice(0, n).join('').trim();
const num = (v, lo, hi) => typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi;

function cleanRow(x) {
  if (!x || typeof x !== 'object') return null;
  // as the marks of the lists and those read from a file (rc/loose.js) can be: not the marks of steel, which begin with a letter
  const m = word(x.m, 20), d = {};
  if (!m || m !== x.m || !PRINT.test(x.k) || !SIZE.test(x.b) || !SHAPE.test(x.s) || !num(x.L, 0.1, 1e6) || !Number.isInteger(x.n) || x.n < 1 || x.n > 1e7) return null;
  if (!x.d || typeof x.d !== 'object' || Array.isArray(x.d)) return null;
  const dims = Object.entries(x.d); if (!dims.length || dims.length > 200 || !dims.every(([k, v]) => DIM.test(k) && num(v, -1e5, 1e6))) return null;
  for (const [k, v] of dims) d[k] = v + 0;
  const g = word(x.g, 200);   // two steels under one mark are both in it
  if (x.f !== undefined && !num(x.f, 100, 1000)) return null;
  return { m, k: x.k, b: x.b, s: x.s, d, L: x.L, n: x.n, ...(g ? { g } : {}), ...(x.f !== undefined ? { f: x.f } : {}), ...(x.s === 'arc' && x.site === true ? { site: true } : {}) };
}
const when = (v) => { const m = /^(\d{4}-\d\d-\d\d)( (?:[01]\d|2[0-3]):[0-5]\d)?$/.exec(v); return m && isDay(m[1]) ? v : ''; };
export function cleanBarList(x) {
  if (!x || typeof x !== 'object' || !Array.isArray(x.rows)) return null;
  const rows = [], seen = new Set(); let lost = Math.max(0, x.rows.length - BAR_LISTS.rows);
  for (const q of x.rows.slice(0, BAR_LISTS.rows)) { const r = cleanRow(q); if (!r || seen.has(r.m)) { lost++; continue; } seen.add(r.m); rows.push(r); }
  if (!rows.length) return null;
  const by = word(x.by, 100), note = word(x.note, NOTE);
  return { rec: { no: Number.isInteger(x.no) && x.no >= 1 && x.no <= 99999 ? x.no : 0, at: when(x.at), ...(by ? { by } : {}), ...(note ? { note } : {}), rows }, lost };
}
const bl = (x) => Number(String(x.id).slice(3)) || 0;
export const sentOrder = (l) => l.sort((a, b) => a.no - b.no || (a.at < b.at ? -1 : a.at > b.at ? 1 : 0) || bl(a) - bl(b));
export const sayBarList = (x) => (x?.at ? t('bar2.sent.name', { no: x.no || '?', date: x.at }) : t('bar2.sent.name-only', { no: x?.no || '?' }));

export function readBarLists(j, s, warnings) {
  if (j.barLists === undefined || j.barLists === null) return;
  const raw = Array.isArray(j.barLists) ? j.barLists : [], out = [], ids = new Set(), later = []; let gone = Array.isArray(j.barLists) ? Math.max(0, raw.length - BAR_LISTS.lists) : 1, all = 0;
  for (const x of raw.slice(0, BAR_LISTS.lists)) {
    const c = cleanBarList(x); if (!c || all >= BAR_LISTS.all) { gone++; continue; }
    const over = Math.max(0, all + c.rec.rows.length - BAR_LISTS.all); if (over) { c.rec.rows.length -= over; c.lost += over; }
    all += c.rec.rows.length;
    const id = typeof x.id === 'string' && /^bl-\d{1,16}$/.test(x.id) && !ids.has(x.id) ? x.id : null; if (id) ids.add(id);
    const rec = { id, ...c.rec }; out.push(rec); if (!id) later.push(rec);
    if (c.lost) warnings.push(t('bar2.warn.rows', { list: sayBarList(rec), n: c.lost }));
  }
  let n = 1; for (const rec of later) { while (ids.has('bl-' + n)) n++; rec.id = 'bl-' + n; ids.add(rec.id); }   // two with one number are two lists: none of them may lose its marks
  if (gone) warnings.push(t('bar2.warn.lists', { n: gone }));
  if (out.length) s.barLists = sentOrder(out);
}

export function addBarList(tx, x) {
  const list = tx.s.barLists || [], rows = Array.isArray(x.rows) ? x.rows : [], all = list.reduce((n, l) => n + l.rows.length, 0);
  if (!rows.length) throw new Error(t('bar2.err.empty'));
  if (list.length >= BAR_LISTS.lists || rows.length > BAR_LISTS.rows || all + rows.length > BAR_LISTS.all) throw new Error(t('bar2.err.full', { lists: BAR_LISTS.lists, rows: BAR_LISTS.rows, all: BAR_LISTS.all }));
  if ([...word(x.note, Infinity)].length > NOTE) throw new Error(t('bar2.err.note', { n: NOTE }));
  const c = cleanBarList({ ...x, no: 1 + Math.max(0, ...list.map((l) => l.no)) });
  if (!c || c.lost || !c.rec.at || !c.rec.no) throw new Error(t('bar2.err.bad'));
  const id = newId(tx, list, 'bl'); putList(tx, 'barLists', [...list, { id, ...c.rec }]); return id;
}
export function dropBarList(tx, id) {
  const list = tx.s.barLists || []; if (!list.length || list.at(-1).id !== id) throw new Error(t('bar2.err.not-last'));
  putList(tx, 'barLists', list.slice(0, -1));
}
