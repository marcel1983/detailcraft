/* SPDX-License-Identifier: Apache-2.0 */
/**
 * pnest-rec.js — what a model keeps of its plates laid on sheets. No DOM. Records are cleaned here, from a file or from a colleague (untrusted). Optional; with any of them the file is version 13 (model.js).
 *
 *   state.plateNests = [{ id: 'pn-<n>', name, date, set (SET), from: { k: 'all' | 'phase' | 'lot' | 'ids', v? }, not?: [marks left out], shapes, sheets, out }]
 *     shapes  [{ m: mark, s: print (marks.js), t, mat, kg, o: loop, i?: [loop], h?: [[x, y, d, run?, dir?]], b?: [x of a bend line], f?: [[[x, y], [x, y]]] (forming lines), ap?: true (an approximate pattern), along?: true, note?: [[x, y, text]], sp?: [piece, of how many, from x] }]   as they were when they were laid out
 *     sheets  [{ id: 'sh-<n>', t, mat, L, W, out?: loop, open?: [loop], src? (the stock's id), name?, rest?: true (a remnant), buy?: true, price?, items: [{ id: part, k: shape, x, y, a?, fix? }], left?: [{ name, o: loop }], cut?: { d, by, note } }]
 *             a piece lies turned by a degrees about its own 0,0, which is at x, y of the sheet; the sheet was rolled along x
 *     out     [{ k: shape, ids, why, L?, W?, max?, at?: [x of a splice proposed] }]   what found no place
 *   cleanNests(list) → { list, dropped }, cleanSet, cleanStockItem (pnest-stock.js), usesNests(state), readNests(j, s, warnings)
 */
import { t } from './i18n.js';
import { cleanOutline } from './plate.js';
import { word, isDay } from './prod-rec.js';

export const NEST_MAX = Object.freeze({ nests: 200, shapes: 5000, sheets: 2000, items: 30000, ids: 20000, stock: 2000, left: 20 });
export const TURNS = Object.freeze(['none', '180', '90', 'any']), WHYS = Object.freeze(['none', 'size', 'turn', 'out', 'hand']);
/** What a nesting starts with. min: the least remnant to keep; edge 0: the sheet's own edge is used; lead: length of the lead-ins, 0 none; drill: holes up to this size are only marked; text: height of the marks to engrave, 0 none. */
export const SET = Object.freeze({ kerf: 2, web: 6, edge: 10, turn: '90', roll: true, holes: true, min: Object.freeze([500, 300]), steps: 2, effort: 2, seconds: 60, splice: false, lead: 0, drill: 0, text: 10 });

const num = (v, lo, hi, d) => (typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi ? v + 0 : d), r3 = (v) => Math.round(v * 1000) / 1000 + 0, r4 = (v) => Math.round(v * 10000) / 10000 + 0;
const PIECE = /^[\w.:-]{1,80}$/, NAMES = new Set(['constructor', 'prototype', '__proto__']), PRINT = /^[0-9A-F]{16}$/, isPiece = (v) => typeof v === 'string' && PIECE.test(v) && !NAMES.has(v);
const idOf = (v, pre) => (typeof v === 'string' && new RegExp('^' + pre + '-\\d{1,16}$').test(v) ? v : null), said = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== '' && v !== null && v !== undefined));
export function cleanSet(x) {
  const q = x && typeof x === 'object' ? x : {}, D = SET, yes = (k) => (typeof q[k] === 'boolean' ? q[k] : D[k]), one = (v, lo, hi, d) => (Number.isInteger(v) && v >= lo && v <= hi ? v : d);
  const min = Array.isArray(q.min) && q.min.length === 2 && q.min.every((v) => num(v, 50, 30000, null) !== null) ? [Math.max(...q.min), Math.min(...q.min)] : [...D.min];
  return { kerf: num(q.kerf, 0, 30, D.kerf), web: num(q.web, 0, 200, D.web), edge: num(q.edge, 0, 200, D.edge), turn: TURNS.includes(q.turn) ? q.turn : D.turn, roll: yes('roll'), holes: yes('holes'), min, steps: one(q.steps, 1, 4, D.steps), effort: one(q.effort, 1, 3, D.effort), seconds: num(q.seconds, 5, 900, D.seconds), splice: yes('splice'), lead: num(q.lead, 0, 50, D.lead), drill: num(q.drill, 0, 100, D.drill), text: num(q.text, 0, 50, D.text) };
}
/** An outline with openings → { o, i? } counter-clockwise, or null. */
function outline(o, i) { const c = cleanOutline({ pts: o, inner: Array.isArray(i) ? i : [] }); return c.error || (Array.isArray(i) && i.length > (c.outline.inner?.length || 0)) ? null : { o: c.outline.pts, ...(c.outline.inner ? { i: c.outline.inner } : {}) }; }
const steel = (v) => word(v, 30), thick = (v) => num(v, 0.3, 500, null);
function cleanShape(x) {
  const g = x && typeof x === 'object' ? outline(x.o, x.i) : null, m = word(x?.m, 60), th = thick(x?.t); if (!g || !m || th === null || !PRINT.test(x.s)) return null;
  const list = (v, max, fn) => { if (v === undefined) return []; if (!Array.isArray(v) || v.length > max) return null; const c = v.map(fn); return c.includes(null) ? null : c; }, near = (v) => num(v, -1e5, 1e5, null);
  const h = list(x.h, 2000, (q) => { if (!Array.isArray(q) || (q.length !== 3 && q.length !== 5)) return null; const [a, b, d, run, dir] = q; if (near(a) === null || near(b) === null || num(d, 0.5, 2000, null) === null) return null; return q.length === 3 ? [r3(a), r3(b), r3(d)] : num(run, 0.001, 500, null) === null || num(dir, -360, 360, null) === null ? null : [r3(a), r3(b), r3(d), r3(run), r3(dir)]; });
  const spot = (q) => Array.isArray(q) && q.length === 2 && near(q[0]) !== null && near(q[1]) !== null, b = list(x.b, 20, (v) => (near(v) === null ? null : r3(v))), f = list(x.f, 100, (q) => (Array.isArray(q) && q.length === 2 && q.every(spot) ? q.map((p) => p.map(r3)) : null)), note = list(x.note, 400, (q) => (Array.isArray(q) && near(q[0]) !== null && near(q[1]) !== null && word(q[2], 200) ? [r3(q[0]), r3(q[1]), word(q[2], 200)] : null)); if (!h || !b || !f || !note) return null;
  const sp = Array.isArray(x.sp) && x.sp.length === 3 && Number.isInteger(x.sp[0]) && Number.isInteger(x.sp[1]) && x.sp[0] >= 1 && x.sp[1] <= 8 && x.sp[0] <= x.sp[1] && num(x.sp[2], 0, 1e5, null) !== null ? [x.sp[0], x.sp[1], r3(x.sp[2])] : null; if (x.sp && !sp) return null;
  return { m, s: x.s, t: th, mat: steel(x.mat), kg: num(x.kg, 0, 1e6, 0), ...g, ...(h.length ? { h } : {}), ...(b.length ? { b } : {}), ...(f.length ? { f } : {}), ...(x.ap === true ? { ap: true } : {}), ...(x.along === true ? { along: true } : {}), ...(note.length ? { note } : {}), ...(sp ? { sp } : {}) };
}
/** A sheet's size: { L, W, out?, open? }; with an outline its box starts at 0,0 and L, W are those of the box. */
export function cleanSize(x) {
  const L = num(x?.L, 50, 40000, null), W = num(x?.W, 50, 20000, null); if (L === null || W === null) return null; if (!x.out) return { L: r3(L), W: r3(W) };
  const g = outline(x.out, x.open); if (!g) return null; const xs = g.o.map((p) => p[0]), ys = g.o.map((p) => p[1]); if (Math.min(...xs) < -0.01 || Math.min(...ys) < -0.01 || Math.max(...xs) > L + 0.01 || Math.max(...ys) > W + 0.01) return null; return { L: r3(L), W: r3(W), out: g.o, ...(g.i ? { open: g.i } : {}) };
}
export function cleanStockItem(x) {
  const id = idOf(x?.id, 'st'), size = cleanSize(x), th = thick(x?.t), mat = steel(x?.mat); if (!id || !size || th === null || !mat) return null;
  return { id, t: th, mat, ...size, have: Number.isInteger(x.have) && x.have >= 0 && x.have <= 1e5 ? x.have : 0, buy: x.buy === true, ...(num(x.price, 0.0001, 1e9, null) !== null ? { price: x.price } : {}), ...(x.rest === true ? { rest: true } : {}), ...said({ name: word(x.name, 60), from: word(x.from, 100) }) };
}
function cleanSheet(x, shapes) {
  const id = idOf(x?.id, 'sh'), size = cleanSize(x), th = thick(x?.t); if (!id || !size || th === null || !Array.isArray(x.items) || x.items.length > NEST_MAX.items) return null; const items = [];
  for (const q of x.items) { if (!q || typeof q !== 'object' || !isPiece(q.id) || !Number.isInteger(q.k) || !shapes[q.k] || num(q.x, -1e5, 1e5, null) === null || num(q.y, -1e5, 1e5, null) === null) return null; const a = r4((((num(q.a, -3600, 3600, 0)) % 360) + 360) % 360) % 360; items.push({ id: q.id, k: q.k, x: r3(q.x), y: r3(q.y), ...(a ? { a } : {}), ...(q.fix === true ? { fix: true } : {}) }); }
  const left = (Array.isArray(x.left) ? x.left : []).slice(0, NEST_MAX.left).map((q) => { const g = outline(q?.o), name = word(q?.name, 60); return g && name ? { name, o: g.o } : null; }).filter(Boolean), cut = x.cut && typeof x.cut === 'object' ? said({ d: isDay(x.cut.d) ? x.cut.d : '', by: word(x.cut.by, 100), note: word(x.cut.note, 300) }) : null;
  return { id, t: th, mat: steel(x.mat), ...size, ...(idOf(x.src, 'st') ? { src: x.src } : {}), ...said({ name: word(x.name, 60) }), ...(x.rest === true ? { rest: true } : {}), ...(x.buy === true ? { buy: true } : {}), ...(num(x.price, 0.0001, 1e9, null) !== null ? { price: x.price } : {}), items, ...(left.length ? { left } : {}), ...(cut ? { cut } : {}) };
}
export function cleanFrom(x) { if (x?.k === 'phase' && Number.isInteger(x.v) && x.v >= 1 && x.v <= 999) return { k: 'phase', v: x.v }; if (x?.k === 'lot' && idOf(x.v, 'lot')) return { k: 'lot', v: x.v }; if (x?.k === 'ids' && Array.isArray(x.v) && x.v.length <= NEST_MAX.ids && x.v.every(isPiece)) return { k: 'ids', v: [...new Set(x.v)] }; return { k: 'all' }; }
export function cleanNest(x) {
  const id = idOf(x?.id, 'pn'), name = word(x?.name, 60); if (!id || !name || !Array.isArray(x.shapes) || !Array.isArray(x.sheets) || x.shapes.length > NEST_MAX.shapes || x.sheets.length > NEST_MAX.sheets) return null;
  const shapes = x.shapes.map(cleanShape); if (shapes.includes(null)) return null; const seen = new Set(), sheets = x.sheets.map((s) => { const c = cleanSheet(s, shapes); if (!c || seen.has(c.id)) return null; seen.add(c.id); return c; }); if (sheets.includes(null) || sheets.reduce((n, s) => n + s.items.length, 0) > NEST_MAX.items) return null;
  const out = (Array.isArray(x.out) ? x.out : []).slice(0, NEST_MAX.shapes).map((q) => { if (!shapes[q?.k] || !Array.isArray(q.ids) || !q.ids.length || q.ids.length > NEST_MAX.ids || !q.ids.every(isPiece) || !WHYS.includes(q.why)) return null; const pair = Array.isArray(q.max) && q.max.length === 2 && q.max.every((v) => num(v, 0, 1e5, null) !== null) ? [...q.max] : null, at = Array.isArray(q.at) && q.at.length < 8 && q.at.every((v) => num(v, 0, 1e5, null) !== null) ? [...q.at] : null; return { k: q.k, ids: [...new Set(q.ids)], why: q.why, ...(num(q.L, 0, 1e5, null) !== null ? { L: r3(q.L) } : {}), ...(num(q.W, 0, 1e5, null) !== null ? { W: r3(q.W) } : {}), ...(pair ? { max: pair } : {}), ...(at?.length ? { at } : {}) }; }).filter(Boolean);
  const not = [...new Set((Array.isArray(x.not) ? x.not : []).slice(0, 5000).map((m) => word(m, 60)).filter(Boolean))];
  return { id, name, ...(isDay(x.date) ? { date: x.date } : {}), set: cleanSet(x.set), from: cleanFrom(x.from), ...(not.length ? { not } : {}), shapes, sheets, out };
}
export function cleanNests(list) { const out = [], seen = new Set(); let dropped = 0; for (const x of Array.isArray(list) ? list : []) { const c = out.length < NEST_MAX.nests ? cleanNest(x) : null; if (c && !seen.has(c.id)) { seen.add(c.id); out.push(c); } else dropped++; } return { list: out, dropped }; }
export const usesNests = (s) => s.plateNests?.length > 0;
export function readNests(j, s, warnings) { if (j.plateNests === undefined || j.plateNests === null) return; const r = cleanNests(j.plateNests), n = r.dropped + (Array.isArray(j.plateNests) ? 0 : 1); if (r.list.length) s.plateNests = r.list; if (n) warnings.push(t('pnest.warn.dropped', { n })); }
