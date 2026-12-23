/* SPDX-License-Identifier: Apache-2.0 */
/**
 * prod-rec.js — what a model keeps of its production: the stages, what was said of each piece, the lots, the bundles and the truck loads. No DOM. Records are cleaned here, from a file or
 * from a colleague (untrusted); what they mean is in prod-state.js, prod-lots.js and load-fit.js. All are optional; with any of them the file is version 12 (model.js).
 *
 *   A piece is one assembly on site, known by the id of its main part (marks.js asmOf); a loose part is an assembly of one.
 *   state.prodStages = [{ id, name?, color? }]     in the order they are done; absent: STAGES. A stage of the program without a name of its own is called by the language file
 *   state.prodLog = [{ id: 'pe-<n>', k, st: [stage], ids: [piece], to? (as many as ids), m (their mark), s (their print, marks.js), r: [[drawing number, revision]], d (day), by, note }]   never rewritten
 *     k: 'on' these stages are done · 'off' taken back · 'ok' looked at after a change, still good · 'to' the steel made for each of ids goes to the piece in `to`
 *   state.lots = [{ id: 'lot-<n>', name, note?, ids, rule? { phases?, types?, gx?: [line, line], gy?, lv?: [level, level] } }]
 *   state.bundles = [{ id: 'bn-<n>', name, ids, l, w, h (outside, mm), tare (kg) }]
 *   state.loads = [{ id: 'ld-<n>', name, kind, L, W, H, kg, over, gap, wood, offA, offL, items: [{ id, x, y, t?, r?, m, s }], bolts, spare, extra, plate, seal, carrier, driver, to, date, notes, sent?, got?, snap? }]
 *     x from the front, y from the left side, mm; t: on its side; r: end for end. What is under it says how high it lies (load-fit.js).
 *     snap: the list as it was when the load was sent: { rows, bolts, cg? }, load-list.js; got.miss: the pieces that did not come
 *   stagesOf(state), stageName(stage), cleanStages, cleanLog, cleanLots, cleanBundles, cleanLoads (each → { list, dropped }), readProduction(j, s, warnings), usesProduction(state), withoutProduction(state)
 */
import { t } from './i18n.js';

export const PROD_KEYS = Object.freeze(['prodStages', 'prodLog', 'lots', 'bundles', 'loads']), PROD_LISTS = Object.freeze(['prodLog', 'lots', 'bundles', 'loads']);
export const MAX = Object.freeze({ stages: 20, log: 60000, ids: 20000, lots: 500, bundles: 2000, loads: 1000, items: 500, rows: 20000 });
export const COLORS = Object.freeze(['#8c6bb1', '#4a6fd8', '#1ba0b8', '#2f9e63', '#8fb021', '#e0b400', '#ee8a1d', '#d9482b', '#c2468f', '#5a6470']);
export const STAGES = Object.freeze(['drawn', 'issued', 'cut', 'fitted', 'welded', 'painted', 'inspected', 'shipped', 'received', 'erected'].map((id, i) => Object.freeze({ id, color: COLORS[i] })));
export const KINDS = Object.freeze(['on', 'off', 'ok', 'to']);

/** One line of text as a person types it: no control signs, none that turn the writing round. */
export const word = (v, n) => (typeof v === 'string' || typeof v === 'number' ? String(v).replace(/[\u0000-\u001f\u007f-\u009f\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, ' ').trim().slice(0, n) : '');
const lines = (v, n) => (typeof v === 'string' ? v.split(/\r\n?|\n/).map((l) => word(l, 200)).slice(0, 20).join('\n').trim().slice(0, n) : '');
const num = (v, lo, hi, d) => (typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi ? v + 0 : d);
const DAY = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/, PIECE = /^[\w.:-]{1,80}$/, PRINT = /^[0-9A-F]{16}$/, STAGE = /^[a-z][a-z0-9-]{0,30}$/, NAMES = new Set(['constructor', 'prototype', '__proto__']);
export const isDay = (v) => typeof v === 'string' && DAY.test(v) && new Date(v + 'T00:00:00Z').toISOString().slice(0, 10) === v;
const day = (v) => (isDay(v) ? v : ''), isPiece = (v) => typeof v === 'string' && PIECE.test(v) && !NAMES.has(v), isStage = (v) => typeof v === 'string' && STAGE.test(v) && !NAMES.has(v);
const pieces = (v) => (Array.isArray(v) && v.length <= MAX.ids && v.every(isPiece) ? [...new Set(v)] : null);
const idOf = (v, pre) => (typeof v === 'string' && new RegExp('^' + pre + '-\\d{1,16}$').test(v) ? v : null);
const many = (list, max, clean, by = 'id') => { const out = [], seen = new Set(); let dropped = 0; for (const x of Array.isArray(list) ? list : []) { const c = out.length < max && x && typeof x === 'object' ? clean(x) : null; if (c && !seen.has(c[by])) { seen.add(c[by]); out.push(c); } else dropped++; } return { list: out, dropped }; };
const said = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== '' && v !== null && v !== undefined));

// ---- stages ----
export function cleanStages(list) {
  return many(list, MAX.stages, (x) => { if (!isStage(x.id)) return null; const name = word(x.name, 40), own = STAGES.find((s) => s.id === x.id); if (!name && !own) return null; return { id: x.id, ...(name ? { name } : {}), color: /^#[0-9a-f]{6}$/i.test(x.color) ? x.color.toLowerCase() : own?.color || COLORS[0] }; });
}
export const stagesOf = (state) => (state.prodStages?.length ? state.prodStages : STAGES);
export const stageName = (s) => s.name || t('prod.stage.' + s.id);

// ---- the log ----
function cleanEvent(x) {
  const id = idOf(x.id, 'pe'), ids = pieces(x.ids), st = Array.isArray(x.st) && x.st.length <= MAX.stages && x.st.every(isStage) ? [...new Set(x.st)] : null;
  if (!id || !ids?.length || !st || !KINDS.includes(x.k) || !PRINT.test(x.s) || (['on', 'off'].includes(x.k) && !st.length)) return null;
  const to = x.k === 'to' ? pieces(x.to) : null; if (x.k === 'to' && (!to || to.length !== ids.length || ids.length !== x.ids.length || to.some((q) => ids.includes(q)))) return null;
  const r = (Array.isArray(x.r) ? x.r : []).slice(0, 200).filter((q) => Array.isArray(q) && word(q[0], 80) && /^[A-Z0-9]{0,5}$/.test(q[1])).map((q) => [word(q[0], 80), q[1]]);
  return { id, k: x.k, st, ids, ...(to ? { to } : {}), m: word(x.m, 60), s: x.s, r, ...said({ d: day(x.d), by: word(x.by, 100), note: word(x.note, 300) }) };
}
export const cleanLog = (list) => many(list, MAX.log, cleanEvent);

// ---- lots ----
const PAIR = (v) => (Array.isArray(v) && v.length === 2 && v.every((q) => word(q, 40)) ? v.map((q) => word(q, 40)) : null);
export const PIECE_TYPES = ['column', 'beam', 'brace', 'stringer', 'plate'];
export function cleanRule(x) {
  if (!x || typeof x !== 'object') return null;
  const phases = [...new Set((Array.isArray(x.phases) ? x.phases : []).filter((n) => Number.isInteger(n) && n >= 1 && n <= 999))].slice(0, 999), types = PIECE_TYPES.filter((k) => Array.isArray(x.types) && x.types.includes(k)), gx = PAIR(x.gx), gy = PAIR(x.gy), lv = PAIR(x.lv);
  const out = { ...(phases.length ? { phases } : {}), ...(types.length ? { types } : {}), ...(gx ? { gx } : {}), ...(gy ? { gy } : {}), ...(lv ? { lv } : {}) };
  return Object.keys(out).length ? out : null;
}
export const cleanLot = (x) => { const id = idOf(x?.id, 'lot'), name = word(x?.name, 60), ids = pieces(x?.ids), rule = cleanRule(x?.rule); return id && name && ids ? { id, name, ids, ...(rule ? { rule } : {}), ...said({ note: word(x.note, 300) }) } : null; };
export const cleanLots = (list) => many(list, MAX.lots, cleanLot);

// ---- bundles and loads ----
export const cleanBundle = (x) => { const id = idOf(x?.id, 'bn'), name = word(x?.name, 60), ids = pieces(x?.ids), l = num(x?.l, 1, 60000, 0), w = num(x?.w, 1, 20000, 0), h = num(x?.h, 1, 20000, 0); return id && name && ids && l && w && h ? { id, name, ids, l, w, h, tare: num(x.tare, 0, 50000, 0) } : null; };
export const cleanBundles = (list) => many(list, MAX.bundles, cleanBundle);
export const LOAD_START = Object.freeze({ kind: 'truck', L: 12000, W: 2400, H: 2500, kg: 0, over: 0, gap: 50, wood: 100, offA: 100, offL: 10, bolts: 'own', spare: 0, extra: 0 });
/** Inside sizes of the two usual containers: the least that ISO 668 lets them have (types 1CC and 1AA). What they may carry is on their own plate. */
export const BOXES = Object.freeze({ c20: { kind: 'container', L: 5867, W: 2330, H: 2350, over: 0 }, c40: { kind: 'container', L: 11998, W: 2330, H: 2350, over: 0 } });
export const LOAD_TEXTS = Object.freeze(['plate', 'seal', 'carrier', 'driver', 'to']);
const cleanItem = (q) => (q && typeof q === 'object' && isPiece(q.id) ? { id: q.id, x: num(q.x, -1e5, 1e5, 0), y: num(q.y, -1e5, 1e5, 0), ...(q.t === true ? { t: true } : {}), ...(q.r === true ? { r: true } : {}), m: word(q.m, 60), s: PRINT.test(q.s) ? q.s : '' } : null);
const signed = (v) => (v && typeof v === 'object' ? { ...said({ d: day(v.d), by: word(v.by, 100), note: word(v.note, 300) }) } : null);
const LEN = (v) => num(v, 0, 1e6, 0), KG = (v) => num(v, 0, 1e7, 0);
function cleanSnapRow(x) {
  if (!x || typeof x !== 'object' || !isPiece(x.id)) return null;
  const row = { id: x.id, m: word(x.m, 60), type: word(x.type, 20), n: word(x.n, 80), pos: word(x.pos, 80), len: LEN(x.len), kg: KG(x.kg), l: LEN(x.l), w: LEN(x.w), h: LEN(x.h), z: num(x.z, 0, 1e5, 0) };
  if (Array.isArray(x.of)) row.of = x.of.slice(0, MAX.ids).map((q) => cleanSnapRow({ ...q, of: null })).filter(Boolean);
  return row;
}
const cleanBoltRow = (b) => (b && typeof b === 'object' && ['bolt', 'rod', 'nut', 'washer'].includes(b.item) && Number.isInteger(b.n) && b.n >= 0 && b.n <= 1e7 ? { item: b.item, d: num(b.d, 0, 1000, 0), l: b.l === null ? null : num(b.l, 0, 1e5, null), g: word(b.g, 60), n: b.n, more: Number.isInteger(b.more) && b.more >= 0 && b.more <= 1e7 ? b.more : 0 } : null);
const cleanSnap = (x) => (x && typeof x === 'object' && Array.isArray(x.rows) ? { rows: x.rows.slice(0, MAX.items).map(cleanSnapRow).filter(Boolean), ...(Array.isArray(x.cg) && x.cg.length === 3 && x.cg.every((v) => num(v, -1e6, 1e6, null) !== null) ? { cg: [...x.cg] } : {}), bolts: (Array.isArray(x.bolts) ? x.bolts : []).slice(0, 2000).map(cleanBoltRow).filter(Boolean) } : null);
export function cleanLoad(x) {
  const id = idOf(x?.id, 'ld'), name = word(x?.name, 60); if (!id || !name) return null;
  const D = LOAD_START, seen = new Set(), items = (Array.isArray(x.items) ? x.items : []).slice(0, MAX.items).map(cleanItem).filter((q) => q && !seen.has(q.id) && seen.add(q.id));
  const sent = signed(x.sent), snap = sent && (cleanSnap(x.snap) || { rows: [], bolts: [] }), miss = pieces(x.got?.miss), got = snap && signed(x.got); if (got && miss?.length) got.miss = miss;
  return { id, name, kind: x.kind === 'container' ? 'container' : 'truck', L: num(x.L, 500, 60000, D.L), W: num(x.W, 300, 20000, D.W), H: num(x.H, 100, 20000, D.H), kg: num(x.kg, 0, 1e6, 0), over: num(x.over, 0, 20000, 0), gap: num(x.gap, 0, 1000, D.gap), wood: num(x.wood, 0, 1000, D.wood),
    offA: num(x.offA, 0, 5000, D.offA), offL: num(x.offL, 0, 50, D.offL), items, bolts: ['own', 'all', 'none'].includes(x.bolts) ? x.bolts : 'own', spare: num(x.spare, 0, 100, 0), extra: KG(x.extra),
    ...said(Object.fromEntries(LOAD_TEXTS.map((k) => [k, word(x[k], k === 'to' ? 200 : 100)]))), ...said({ date: day(x.date), notes: lines(x.notes, 1000) }), ...(snap ? { sent, snap } : {}), ...(got ? { got } : {}) };
}
export const cleanLoads = (list) => many(list, MAX.loads, cleanLoad);

// ---- in and out of a file ----
export const usesProduction = (s) => PROD_KEYS.some((k) => s[k]?.length > 0);
/** Reads them from a file into state s; says how many could not be read. */
export function readProduction(j, s, warnings) {
  let bad = 0; const take = (k, clean) => { if (j[k] === undefined || j[k] === null) return; const r = clean(j[k]); if (r.list.length) s[k] = r.list; bad += r.dropped + (Array.isArray(j[k]) ? 0 : 1); };
  take('prodStages', cleanStages); take('prodLog', cleanLog); take('lots', cleanLots); take('bundles', cleanBundles); take('loads', cleanLoads);
  if (bad) warnings.push(t('prod.warn.dropped', { n: bad }));
}
/** The state without any of it (the drawings' model ref, and a copy for an older version). */
export function withoutProduction(s) { const out = { ...s }; for (const k of PROD_KEYS) delete out[k]; return out; }
/** An id no record of the list has. */
export function newId(tx, list, pre) { let id; do id = tx.nextId(pre + '-'); while (list?.some((x) => x.id === id)); return id; }
export const putList = (tx, k, list) => { if (list.length) tx.s[k] = list; else delete tx.s[k]; };
