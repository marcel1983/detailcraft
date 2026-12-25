/* SPDX-License-Identifier: Apache-2.0 */
/**
 * send-rec.js — what was sent to production, as the model keeps it. No DOM. What a sending says is not changed afterwards: the shop has it. send-guard.js holds its steel, sent-marks.js its marks.
 *
 *   state.sendings = [{ id: 'sn-<n>', no, name, at, by, note, eq, rev, asm, part, sheets, file, past?, open?, void?, off?, bad?, kg? }]      the oldest first; absent: nothing was sent
 *     no: 1, 2, 3 … · at: 'YYYY-MM-DD' ('': it could not be read) · rev: '' or 'A' the first time, then 'B', 'C' …
 *     asm, part: [{ m, s, ids, n?, o? }]     a mark, the print of its form (marks.js print), the pieces that had it: how many is ids.length, never anything else. n: their position numbers (B5/2), where the project gives them.
 *          o: the print of each, where the mark rules of the project count pieces that are not the same in all (steel, finish, camber, holes) as equal
 *     eq: what an equal piece that was not sent gets: 0 another mark · 1 another mark for assemblies, parts keep theirs · 2 the same mark
 *     sheets: [{ id, no, rev, copy }]     the sheets that went, as issued (issue-copies.js)
 *     file: the hash of its parcel in Model.refFiles (send-files.js): the lists and the NC files
 *     kg: what its pieces weighed that day
 *     past: [{ rev, at, by, note, kg, asm, part, sheets, file, why }]     how it was before each revision
 *     open: { at, by, why, ids, add }     a revision in the making: ids: the assemblies that may change; add: those that go into it
 *     void: { at, by, why }     called off: its marks are not given to anybody else
 *     off: the assemblies that are another sending's, since two copies of the model were joined · bad: something of it could not be read
 *
 *   cleanSending(x) → { rec, lost: [what was left out] } | null     untrusted
 *   readSendings(j, s, warnings, have)    from a file into the state (have: Set of the hashes of its files)
 *   putSendings(tx, list) · nextNo(list) · freshId(tx, list) · live(state) → those that hold something · frozenIds(state) → { asm, part } (Map: piece → its sending) of what may not change
 *   sendingFiles(state) → hashes · sendingCopies(state) → hashes of copies · partCount(list) · roomFor(state, store, { ids, chars }) → { why?, near? }
 *   printsOf(row) → Map(piece → the print it was sent with) · onlyRow(row, keep(id)) → the row of some of its pieces
 *   saySending(x) → 'Sending 1: Columns'     inSendingOrder(list)
 */
import { t } from './i18n.js';
import { word, isDay } from './prod-rec.js';
import { RULE_MARK_RE } from './numbering.js';

export const SENT_MAX = Object.freeze({ list: 200, ids: 200000, past: 50, sheets: 20000, chars: 20e6 }), NAME = 60, NOTE = 300;
const PRINT = /^[0-9A-F]{16}$/, PIECE = /^[\w.:-]{1,80}$/, HASH = /^cc53-[0-9a-f]{14}$/, REV = /^[A-Z0-9]{0,5}$/, ID = /^sn-\d{1,16}$/, BAD = new Set(['constructor', 'prototype', '__proto__']);
const isPiece = (v) => typeof v === 'string' && PIECE.test(v) && !BAD.has(v), many = (v) => (Array.isArray(v) ? v : []);
const said = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== '' && v !== undefined && v !== null));

function cleanRow(x) {
  if (!x || typeof x !== 'object' || typeof x.m !== 'string' || !RULE_MARK_RE.test(x.m) || !PRINT.test(x.s) || !Array.isArray(x.ids) || !x.ids.length || x.ids.length > SENT_MAX.ids || !x.ids.every(isPiece) || new Set(x.ids).size !== x.ids.length) return null;
  const n = Array.isArray(x.n) && x.n.length === x.ids.length && x.n.every((v) => Number.isInteger(v) && v >= 1 && v <= 99999) ? [...x.n] : null;
  const o = Array.isArray(x.o) && x.o.length === x.ids.length && x.o.every((v) => PRINT.test(v)) && x.o.some((v) => v !== x.s) ? [...x.o] : null;
  return { m: x.m, s: x.s, ids: [...x.ids], ...(n ? { n } : {}), ...(o ? { o } : {}) };
}
export const printsOf = (r) => new Map(r.ids.map((id, i) => [id, r.o ? r.o[i] : r.s]));
export function onlyRow(r, keep) {
  const at = r.ids.flatMap((id, i) => (keep(id) ? [i] : [])), some = (l) => at.map((i) => l[i]); if (at.length === r.ids.length) return r;
  const o = r.o ? some(r.o) : null, s = o?.length && !o.includes(r.s) ? o[0] : r.s; return { ...r, s, ids: some(r.ids), ...(r.n ? { n: some(r.n) } : {}), ...(r.o ? { o: o.some((v) => v !== s) ? o : undefined } : {}) };
}
function cleanSheet(x) {
  if (!x || typeof x !== 'object' || typeof x.id !== 'string' || !x.id || x.id.length > 120 || BAD.has(x.id) || !REV.test(x.rev ?? 'x!')) return null;
  return { id: x.id, no: word(x.no, 80), rev: x.rev, copy: HASH.test(x.copy) ? x.copy : '' };
}
/** The parts of a sending that a revision keeps as they were. */
function body(x, lost) {
  const rows = (k, say) => { const out = [], seen = new Set(), ids = new Set(); for (const q of many(x[k])) { const r = cleanRow(q); if (!r || seen.has(r.m) || r.ids.some((id) => ids.has(id))) { lost.push(word(q?.m, 60) || say); continue; } seen.add(r.m); r.ids.forEach((id) => ids.add(id)); out.push(r); } return out; };
  const sheets = [], seen = new Set();
  for (const q of many(x.sheets).slice(0, SENT_MAX.sheets)) { const c = cleanSheet(q); if (!c || seen.has(c.id)) { lost.push(word(q?.no, 80) || '?'); continue; } seen.add(c.id); sheets.push(c); }
  return { rev: REV.test(x.rev ?? '') ? String(x.rev ?? '') : '', at: isDay(x.at) ? x.at : '', ...said({ by: word(x.by, 100), note: word(x.note, NOTE) }), ...(Number.isFinite(x.kg) && x.kg > 0 && x.kg < 1e12 ? { kg: x.kg } : {}), asm: rows('asm', '?'), part: rows('part', '?'), sheets, file: HASH.test(x.file) ? x.file : '' };
}
const signed = (v) => (v && typeof v === 'object' ? { at: isDay(v.at) ? v.at : '', ...said({ by: word(v.by, 100) }), why: word(v.why, NOTE) } : null);
const pieces = (v) => [...new Set(many(v).slice(0, SENT_MAX.ids).filter(isPiece))];

export function cleanSending(x) {
  if (!x || typeof x !== 'object' || Array.isArray(x)) return null;
  const lost = [], b = body(x, lost), no = Number.isInteger(x.no) && x.no >= 1 && x.no <= 99999 ? x.no : 0;
  if (!Array.isArray(x.asm) || !Array.isArray(x.part)) lost.push('?');
  const past = many(x.past).slice(-SENT_MAX.past).map((q) => { if (!q || typeof q !== 'object') { lost.push('?'); return null; } return { ...body(q, lost), ...said({ why: word(q.why, NOTE) }) }; }).filter(Boolean);
  const o = signed(x.open), v = signed(x.void), off = pieces(x.off), mains = new Set(b.asm.flatMap((r) => r.ids));
  const rec = { no, name: word(x.name, NAME), eq: [0, 1, 2].includes(x.eq) ? x.eq : 0, ...b, ...(past.length ? { past } : {}), ...(o && !v ? { open: { ...o, ids: pieces(x.open.ids).filter((id) => mains.has(id)), add: pieces(x.open.add).filter((id) => !mains.has(id)) } } : {}), ...(v ? { void: v } : {}), ...(off.length ? { off } : {}) };
  if (lost.length || x.bad === true) rec.bad = true;
  return { rec, lost };
}
const num = (x) => Number(String(x.id).slice(3)) || 0;
export const inSendingOrder = (l) => l.sort((a, b) => a.no - b.no || num(a) - num(b));
export const saySending = (x) => { const n = t('send.name', { n: x?.no || '?' }), r = x?.past?.length ? ' ' + t('send.rev', { rev: x.rev }) : ''; return n + r + (x?.name ? ': ' + x.name : ''); };
export const partCount = (l) => (l || []).reduce((n, x) => n + [x, ...(x.past || [])].reduce((k, b) => k + b.part.reduce((q, r) => q + r.ids.length, 0) + b.asm.reduce((q, r) => q + r.ids.length, 0), 0), 0);

export function readSendings(j, s, warnings, have = new Set()) {
  if (j.sendings === undefined || j.sendings === null) return;
  const raw = many(j.sendings), out = [], ids = new Set(), later = [], held = { asm: new Map(), part: new Map() };
  let gone = Array.isArray(j.sendings) ? Math.max(0, raw.length - SENT_MAX.list) : 1, all = 0;
  for (const x of raw.slice(0, SENT_MAX.list)) {
    const c = cleanSending(x), n = c ? partCount([c.rec]) : 0;
    if (!c || all + n > SENT_MAX.ids) { gone++; continue; }
    all += n;
    const id = ID.test(x.id) && !ids.has(x.id) ? x.id : null, rec = { id, ...c.rec };
    if (id) ids.add(id); else later.push(rec);
    out.push(rec);
    if (c.lost.length) warnings.push(t('send.warn.bad', { send: saySending(rec), list: [...new Set(c.lost)].slice(0, 12).join(', ') }));
  }
  let n = 1; for (const rec of later) { while (ids.has('sn-' + n)) n++; rec.id = 'sn-' + n; ids.add(rec.id); }
  inSendingOrder(out);
  for (const rec of out) if (!rec.void) {   // a piece goes out once: the first one has it
    const twice = [];
    for (const k of ['asm', 'part']) {
      rec[k] = rec[k].map((r) => { if (k === 'asm') twice.push(...r.ids.filter((q) => held[k].has(q))); return cleanRow(onlyRow(r, (q) => !held[k].has(q))) || { ids: [] }; }).filter((r) => r.ids.length);
      for (const r of rec[k]) for (const q of r.ids) held[k].set(q, rec.id);
    }
    if (twice.length) { if (rec.open) { const gone = new Set(twice); rec.open = { ...rec.open, ids: rec.open.ids.filter((q) => !gone.has(q)) }; } rec.off = [...new Set([...(rec.off || []), ...twice])]; warnings.push(t('send.warn.twice', { send: saySending(rec), n: twice.length })); }
  }
  const waits = new Set(); for (const rec of out) if (!rec.void && rec.open?.add.length) {   // nor does one wait in the revision of another
    const add = rec.open.add.filter((q) => !held.asm.has(q) && !waits.has(q)), n = rec.open.add.length - add.length; for (const q of add) waits.add(q);
    if (n) { rec.open = { ...rec.open, add }; warnings.push(t('send.warn.twice', { send: saySending(rec), n })); }
  }
  const lost = out.flatMap((x) => [x, ...(x.past || [])].filter((b) => b.file && !have.has(b.file)).map(() => x));
  for (const x of new Set(lost)) warnings.push(t('send.warn.parcel', { send: saySending(x) }));   // its hash stays: the file may come back from another copy
  if (gone) warnings.push(t('send.warn.gone', { n: gone }));
  if (out.length) s.sendings = out;
}

export const putSendings = (tx, list) => { if (list.length) tx.s.sendings = inSendingOrder([...list]); else delete tx.s.sendings; };
export const nextNo = (list) => 1 + Math.max(0, ...(list || []).map((x) => x.no));
/** By chance, so that two who send at once in a session do not meet in one number. */
export function freshId(list) { const has = new Set((list || []).map((x) => x.id)); let v; do v = 'sn-' + Math.floor(1e8 + Math.random() * 9e8); while (has.has(v)); return v; }
export const live = (s) => (s.sendings || []).filter((x) => !x.void);

/** What may not change now: each piece with its sending. In a revision, those opened are free. */
export function frozenIds(s) {
  const out = { asm: new Map(), part: new Map() };
  for (const x of live(s)) for (const r of x.asm) for (const id of r.ids) if (!x.open?.ids.includes(id)) out.asm.set(id, x);
  for (const x of live(s)) for (const r of x.part) for (const id of r.ids) out.part.set(id, x);
  return out;
}
const bodies = (s) => (s.sendings || []).flatMap((x) => [x, ...(x.past || [])]);
export const sendingFiles = (s) => [...new Set(bodies(s).map((b) => b.file).filter(Boolean))];
export const sendingCopies = (s) => [...new Set(bodies(s).flatMap((b) => b.sheets.map((q) => q.copy)).filter(Boolean))];

/** Is there room for a sending of so many pieces, whose parcel is so long? near: how full it would be, from 80 %. */
export function roomFor(s, store, { ids = 0, chars = 0, more = 1 } = {}) {
  const l = s.sendings || [], of = [[l.length + more, SENT_MAX.list, 'send.full.list'], [partCount(l) + ids, SENT_MAX.ids, 'send.full.ids'], [sendingFiles(s).reduce((n, h) => n + (store?.get(h)?.length || 0), 0) + chars, SENT_MAX.chars, 'send.full.chars']];
  const full = of.find(([n, max]) => n > max), most = Math.max(...of.map(([n, max]) => n / max));
  return full ? { why: t(full[2], { max: full[2] === 'send.full.chars' ? full[1] / 1e6 : full[1] }) } : most >= 0.8 ? { near: Math.floor(most * 100) } : {};
}
