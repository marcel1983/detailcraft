/* SPDX-License-Identifier: Apache-2.0 */
/**
 * orep-rec.js — own report formats: what a format is, and the strict cleaning of one that comes from a file, a model or this browser's storage (all untrusted). No DOM.
 *
 *   format = { id: 'rf-<n>', name, list (orep-fields.js LISTS), title?, lang?: 'en' | 'es-MX' | 'es-ES' (absent: the language of the page), units?: { len?, kg?, area? } (absent: as the drawings),
 *              cols: [{ id: 'c<n>', f, label?, w?, al?, u?, d?, sum?, nu?, x? }]     f: a field's key, 'no', 'tick', 'blank', or '=' for a computed one: x (orep-formula.js). w: width, mm (absent: by itself). al: l | c | r. u, d: a unit and
 *                      decimals of its own. sum: true or false, a total when it is not what the field does by itself. nu: true, no unit in the heading
 *              where?: [{ f, op, v, lang? }] (lang: the language v was typed in, for a text the program writes), any?: true (one of them is enough), group?: [{ f, page?, desc? }], sort?: [{ c: column id, desc? }],
 *              each?: true (a line for every piece: lines alike are not put together), totals?: false, subs?: false (no subtotals of the groups),
 *              page?: { size?, up?, h?, box? }, head?: { logo?: false, left?, right? }, foot?: { left?, right? } (texts with {fields}, at most five lines), note?, sign?: [text] }
 *   What is as usual is left out, so two formats that say the same are the same text.
 *   cleanFormat(x) → { fmt, left } or null       left: how many columns, filters, … of it could not be used
 *   cleanFormats(list) → { list, dropped, left } readFormats(j, s, warnings), usesFormats(state) for model.js
 *   usesSiteFields(state)     has a format one of SITE_FIELDS (site-bolts.js), which builds before them would take out: file version 47 of a model, and 2 of a file of formats
 *   usesSheetFormats(state)   has a format the list of roof and wall sheets (cover/cover-list.js), which builds before it would drop: file version 66 of a model, and 3 of a file of formats
 *   usesDrainFormats(state)   has one of the lists of gutters and downspouts: file version 72 of a model, and 4 of a file of formats
 *   usesStopFormats(state)    has the list of pour stops: file version 74 of a model, and 5 of a file of formats
 *   toFile(formats) → the object of the file to give to others     fromFile(text) → { list, dropped, left } or { error: key }
 *   newFormat(list) → a format of its own columns, to start from   freeName(list, name), freeId(list)
 * The office's logo, its name and the project's data are not in a format: they are the Title blocks window's (title-block-ui.js).
 */
import { t } from './i18n.js';
import { word } from './prod-rec.js';
import { LISTS, EXTRA, UNITS, STAGE, knownField, extraField, unitsFor, isNumber } from './orep-fields.js';
import { compile } from './orep-formula.js';

export const FILE_FORMAT = 'detailcraft-reports', FILE_VERSION = 5, SITE_FIELDS = Object.freeze(['site', 'joined', 'grid', 'level', 'tight']);
export const REP_MAX = Object.freeze({ formats: 200, cols: 40, where: 12, group: 3, sort: 5, sign: 4, lines: 5, bytes: 2e6 });
export const LANGS = Object.freeze(['en', 'es-MX', 'es-ES']);
export const SIZES = Object.freeze({ A4: [210, 297], letter: [215.9, 279.4], legal: [215.9, 355.6], A3: [297, 420], tabloid: [279.4, 431.8] });
export const TEXTS = Object.freeze([1.8, 2.2, 2.6, 3, 3.5]), TEXT = 2.2;
export const OPS = Object.freeze({ text: ['is', 'not', 'has', 'hasnt', 'starts', 'empty', 'full'], enum: ['is', 'not', 'empty', 'full'], num: ['eq', 'ne', 'gt', 'ge', 'lt', 'le', 'empty', 'full'] });
export const NO_VALUE = Object.freeze(['empty', 'full']);
export const opsFor = (f) => (isNumber(f) ? OPS.num : f.type === 'enum' ? OPS.enum : STAGE.test(f.key) ? NO_VALUE : OPS.text);
const LOCALE = /^[a-z]{2,3}(-[A-Za-z]{2,8})?$/, ID = /^rf-\d{1,16}$/, COL = /^c\d{1,6}$/, HEAD = Object.freeze({ left: '{company}', right: '{project}\n{projectNo}\n{client}\n{date}' }), FOOT = Object.freeze({ left: '{model}', right: '{page} / {pages}' });
export const headOf = (fmt) => ({ logo: true, ...HEAD, ...fmt.head }), footOf = (fmt) => ({ ...FOOT, ...fmt.foot });

const isText = (x) => typeof x === 'string', obj = (x) => (x && typeof x === 'object' && !Array.isArray(x) ? x : {}), arr = (x) => (Array.isArray(x) ? x : []);
const lines = (v, n = REP_MAX.lines) => (typeof v === 'string' ? v.slice(0, 1200).split(/\r\n?|\n/).slice(0, n).map((s) => word(s, 200)).join('\n').replace(/\n+$/, '') : '');
/** Computed columns may be about any number of the list that is a field of it. */
export function checkFormula(list, x) {
  const c = compile(x); if (!c.ok) return c;
  const bad = c.refs.find((k) => !isNumber(knownField(list, k))); return bad ? { ok: false, code: 'name', at: 0, text: bad } : c;
}

export function cleanCol(list, x) {
  const q = obj(x), f = q.f === '=' ? { type: 'num' } : EXTRA.includes(q.f) ? extraField(q.f) : knownField(list, q.f); if (!f || !isText(q.id) || !COL.test(q.id)) return null;
  if (q.f === '=' && !checkFormula(list, q.x).ok) return null;
  const label = word(q.label, 80), num = isNumber(f) && q.f !== 'no', out = { id: q.id, f: q.f };
  if (label) out.label = label; if (typeof q.w === 'number' && q.w >= 5 && q.w <= 300) out.w = Math.round(q.w * 10) / 10; if (['l', 'c', 'r'].includes(q.al)) out.al = q.al;
  if (num && unitsFor(f.type).includes(q.u)) out.u = q.u; if (num && Number.isInteger(q.d) && q.d >= 0 && q.d <= 6) out.d = q.d;
  if (num && !f.after && typeof q.sum === 'boolean' && q.sum !== !!f.add && (f.add || q.f === '=')) out.sum = q.sum;
  if (q.nu === true) out.nu = true; if (q.f === '=') out.x = q.x.trim(); return out;
}
export function cleanWhere(list, x) {
  const q = obj(x), f = knownField(list, q.f); if (!f || !opsFor(f).includes(q.op)) return null; if (NO_VALUE.includes(q.op)) return { f: q.f, op: q.op };
  if (isNumber(f)) return typeof q.v === 'number' && Number.isFinite(q.v) && Math.abs(q.v) < 1e12 ? { f: q.f, op: q.op, v: q.v } : null;
  const v = word(q.v, 300); return v ? { f: q.f, op: q.op, v, ...(f.words && isText(q.lang) && LOCALE.test(q.lang) ? { lang: q.lang } : {}) } : null;
}

export function cleanFormat(x) {
  const q = obj(x), name = word(q.name, 80); if (!isText(q.id) || !ID.test(q.id) || !name || !LISTS.includes(q.list) || !Array.isArray(q.cols)) return null;
  let left = 0; const many = (l, max, fn) => { const a = arr(l), out = a.slice(0, max).map(fn).filter(Boolean); left += a.length - out.length; return out; }, seen = new Set(), once = (k, v) => (seen.has(k) ? null : (seen.add(k), v));
  const cols = many(q.cols, REP_MAX.cols, (c) => { const o = cleanCol(q.list, c); return o && once(o.id, o); }); if (!cols.length) return null;
  const field = (k) => { const f = knownField(q.list, k); return f && !f.add && !f.after ? f : null; }, of = new Map(cols.map((c) => [c.id, c]));
  const where = many(q.where, REP_MAX.where, (w) => cleanWhere(q.list, w)), group = many(q.group, REP_MAX.group, (g) => (field(g?.f) ? once('g' + g.f, { f: g.f, ...(g.page === true ? { page: true } : {}), ...(g.desc === true ? { desc: true } : {}) }) : null));
  const sort = many(q.sort, REP_MAX.sort, (s) => (of.has(s?.c) && !EXTRA.includes(of.get(s.c).f) ? once('s' + s.c, { c: s.c, ...(s.desc === true ? { desc: true } : {}) }) : null));
  const u = obj(q.units), units = Object.fromEntries(Object.keys(UNITS).filter((k) => UNITS[k].includes(u[k])).map((k) => [k, u[k]])), p = obj(q.page), h = obj(q.head), f = obj(q.foot);
  const page = { ...(isText(p.size) && Object.hasOwn(SIZES, p.size) ? { size: p.size } : {}), ...(p.up === true ? { up: true } : {}), ...(TEXTS.includes(p.h) && p.h !== TEXT ? { h: p.h } : {}), ...(p.box === true ? { box: true } : {}) };
  const own = (o, usual, keys) => Object.fromEntries(keys.filter((k) => typeof o[k] === 'string' && lines(o[k]) !== usual[k]).map((k) => [k, lines(o[k])]));
  const head = { ...(h.logo === false ? { logo: false } : {}), ...own(h, HEAD, ['left', 'right']) }, foot = own(f, FOOT, ['left', 'right']), note = lines(q.note, 8), sign = many(q.sign, REP_MAX.sign, (s) => word(s, 80) || null), title = word(q.title, 120), has = (o) => Object.keys(o).length > 0;
  return { left, fmt: { id: q.id, name, list: q.list, ...(title ? { title } : {}), ...(LANGS.includes(q.lang) ? { lang: q.lang } : {}), ...(has(units) ? { units } : {}), cols, ...(where.length ? { where } : {}), ...(q.any === true && where.length > 1 ? { any: true } : {}), ...(group.length ? { group } : {}), ...(sort.length ? { sort } : {}),
    ...(q.each === true ? { each: true } : {}), ...(q.totals === false ? { totals: false } : {}), ...(q.subs === false ? { subs: false } : {}), ...(has(page) ? { page } : {}), ...(has(head) ? { head } : {}), ...(has(foot) ? { foot } : {}), ...(note ? { note } : {}), ...(sign.length ? { sign } : {}) } };
}
export function cleanFormats(list) {
  const out = [], seen = new Set(); let dropped = 0, left = 0;
  for (const x of arr(list)) { const c = out.length < REP_MAX.formats ? cleanFormat(x) : null; if (c && !seen.has(c.fmt.id)) { seen.add(c.fmt.id); out.push(c.fmt); left += c.left; } else dropped++; }
  return { list: out, dropped, left };
}
export const usesFormats = (s) => s.reportFormats?.length > 0;
const ofSite = (f) => f?.list === 'bolts' && [f.cols, f.where, f.group].some((l) => Array.isArray(l) && l.some((q) => SITE_FIELDS.includes(q?.f)));   // also before cleaning
export const usesSiteFields = (s) => Array.isArray(s.reportFormats) && s.reportFormats.some(ofSite);
export function readFormats(j, s, warnings) {
  if (j.reportFormats === undefined || j.reportFormats === null) return;
  const r = cleanFormats(j.reportFormats), n = r.dropped + r.left + (Array.isArray(j.reportFormats) ? 0 : 1); if (r.list.length) s.reportFormats = r.list; if (n) warnings.push(t('orep.warn.dropped', { n }));
}

const ofSheets = (f) => f?.list === 'sheets', ofDrains = (f) => f?.list === 'gutters' || f?.list === 'downspouts', ofStops = (f) => f?.list === 'stops';
export const usesSheetFormats = (s) => Array.isArray(s.reportFormats) && s.reportFormats.some(ofSheets);
export const usesDrainFormats = (s) => Array.isArray(s.reportFormats) && s.reportFormats.some(ofDrains);
export const usesStopFormats = (s) => Array.isArray(s.reportFormats) && s.reportFormats.some(ofStops);
export const toFile = (list) => ({ format: FILE_FORMAT, version: list.some(ofStops) ? FILE_VERSION : list.some(ofDrains) ? 4 : list.some(ofSheets) ? 3 : list.some(ofSite) ? 2 : 1, reports: list });
export function fromFile(text) {
  if (typeof text !== 'string' || text.length > REP_MAX.bytes) return { error: 'orep.file.big' };
  let j; try { j = JSON.parse(text.replace(/^\uFEFF/, '')); } catch { return { error: 'orep.file.bad' }; }
  if (!j || typeof j !== 'object' || j.format !== FILE_FORMAT || !Number.isInteger(j.version) || j.version < 1 || !Array.isArray(j.reports)) return { error: 'orep.file.bad' };
  if (j.version > FILE_VERSION) return { error: 'orep.file.newer' };
  const r = cleanFormats(j.reports); return r.list.length ? r : { error: 'orep.file.none' };
}

export const freeId = (list) => { const has = new Set(list.map((x) => x.id)); for (;;) { const id = 'rf-' + (1000 + Math.floor(Math.random() * 9e14)); if (!has.has(id)) return id; } };
export function freeName(list, name) { const low = new Set(list.map((x) => x.name.toLowerCase())); if (!low.has(name.toLowerCase())) return name; for (let i = 2; ; i++) { const n = name.slice(0, 74) + ' ' + i; if (!low.has(n.toLowerCase())) return n; } }
export const nextCol = (fmt) => 'c' + (1 + Math.max(0, ...fmt.cols.map((c) => Number(c.id.slice(1)))));
const START = { parts: ['mark', 'type', 'profile', 'material', 'length', 'count', 'weight'], asm: ['mark', 'mainpart', 'members', 'count', 'each', 'weight'], bolts: ['item', 'dia', 'length', 'grade', { f: 'count', sum: false }, 'weight'], welds: ['mark', 'parts', 'kind', 'size', 'length', 'count'], plates: ['mark', 'thick', 'material', 'length', 'width', 'count', 'weight'], stock: ['profile', 'material', 'stock', 'bars', 'weight'], bars: ['profile', 'bar', 'stock', 'cuts', 'drop'], cuts: ['profile', 'bar', 'stock', 'mark', 'length', 'count'], rebar: ['mark', 'rsize', 'shape', 'a', 'b', 'c', 'count', 'length', 'weight'], changes: ['group', 'state', 'piece', 'place', 'change', 'effect', 'diff'], sheets: ['mark', 'shape', 'tmm', 'colour', 'length', 'count', 'run', 'acover', 'weight'], gutters: ['mark', 'surface', 'shape', 'tmm', 'colour', 'width', 'length', 'count', 'run', 'weight'], downspouts: ['mark', 'surface', 'pos', 'shape', 'tmm', 'colour', 'length', 'count', 'run', 'weight'], stops: ['mark', 'surface', 'where', 'gauge', 'basis', 'overhang', 'high', 'strip', 'length', 'count', 'run', 'weight'] };
export const colsOf = (keys) => keys.map((k, i) => ({ id: 'c' + (i + 1), ...(typeof k === 'string' ? { f: k } : k) }));
export const newFormat = (list, name, id) => ({ id, name, list, cols: colsOf(START[list]) });
