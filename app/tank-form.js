/* SPDX-License-Identifier: Apache-2.0 */
/**
 * tank-form.js — the fields of the tank's form (gen-form.js, gen-ui.js) and the way from its record (tank-rec.js) to them and back. No DOM. A field is called as in the record, with points: 'liquid.G', 'vj.gap';
 * the courses are three lists, from the bottom: heights ('4x1800'), thicknesses ('8 6 6 -'; '-' or nothing: left to the calculation) and steels ('A36' for all, or 'A36; A36; A572-50', '3xA36, A572-50').
 *
 *   TANK_FIELDS      as FORMS of gen-form.js
 *   openTank(rec) → draft { [key]: value }          closeTank(draft) → a record as cleanTank takes it
 *   tankWrongs(draft) → [[key of the field, text]]      the lists that cannot be read, in words: nothing is made while there is one
 */
import { t } from './i18n.js';
import { readNum } from './numtext.js';
import { spacings } from './gen-kit.js';
import { RANGE } from './tank/input.js';
import { oneSteel, TANK_CODES, TANK_METHODS, TANK_UNITS, TANK_WATER, TANK_AT, TANK_FROM, TANK_SHIP, TANK_BEVEL, SPAN, MOST_COURSES, MOST_TS } from './tank-rec.js';

const n = (key, [min, max], o = {}) => [key, 'n', { min, max, ...o }], c = (key, list, when) => [key, 'c', { list, when }], x = (key, when) => [key, 'x', { when }];
const calc = (r) => r.code !== 'none', api = (r) => r.code === 'api650-10', seam = (j) => [n(j + '.gap', SPAN.gap), n(j + '.bev', SPAN.bev), n(j + '.face', SPAN.face, { when: (r) => r[j + '.bev'] > 0 }), [j + '.side', 'c', { list: TANK_BEVEL }]];
export const TANK_FIELDS = [
  { group: 'place', open: true, fields: [x('name'), n('ox', [-1e7, 1e7]), n('oy', [-1e7, 1e7]), n('oz', [-1e7, 1e7]), n('angle', [-360, 360])] },
  { group: 'tank-calc', open: true, fields: [c('code', TANK_CODES), c('method', TANK_METHODS, api), c('units', TANK_UNITS, calc), n('liquid.G', RANGE.G, { empty: true, when: calc }), n('liquid.ca', RANGE.ca, { empty: true, when: calc }), c('liquid.from', TANK_FROM), n('liquid.level', RANGE.level, { empty: true, when: (r) => r['liquid.from'] !== 'top' }), c('water', TANK_WATER, calc),
    n('E', RANGE.E, { empty: true, when: (r) => calc(r) && !(api(r) && r.method === 'basic') }), x('steels', (r) => calc(r) || !!r.steels)] },
  { group: 'tank-shell', open: true, fields: [n('dia', RANGE.dia), c('diaAt', TANK_AT), ['heights', 'l', {}], x('thicks'), x('mats')] },
  { group: 'tank-stock', open: true, fields: [n('stock.l', SPAN.l), n('stock.w', SPAN.w), n('stock.trimL', SPAN.trim), n('stock.trimW', SPAN.trim), x('stock.ts', (r) => calc(r) || !!r['stock.ts']), n('plates', SPAN.plates), c('stagAt', ['half', 'mm']), n('stag', SPAN.stag, { when: (r) => r.stagAt === 'mm' }), n('seam', SPAN.seam), c('ship', TANK_SHIP)] },
  { group: 'tank-vj', fields: seam('vj') }, { group: 'tank-hj', fields: seam('hj') },
];
const DEEP = ['liquid.G', 'liquid.ca', 'liquid.from', 'liquid.level', 'stock.l', 'stock.w', 'stock.trimL', 'stock.trimW', ...['vj', 'hj'].flatMap((j) => ['gap', 'bev', 'face', 'side'].map((k) => j + '.' + k))], FLAT = ['name', 'code', 'method', 'units', 'dia', 'diaAt', 'E', 'plates', 'seam', 'ship'];

/** [8, 6, 6, 6] → '8 3x6' */
const packed = (list) => { const out = []; for (const v of list.map((q) => (q === null ? '-' : String(q)))) { const e = out[out.length - 1]; if (e && e[1] === v) e[0]++; else out.push([1, v]); } return out.map(([k, v]) => (k > 1 ? k + 'x' : '') + v).join(' '); };
const figure = (w) => { const r = readNum(w); return r.ok && Number.isFinite(r.value) ? Math.round(r.value * 1e4) / 1e4 : null; };
/**
 * '8 3x6 -', '8, 6, 6 mm', '3/16" 1/4 in' → { list: [8, 6, 6, 6, null] }, or { word, why } of the first word that is no thickness: 'comma' (between two figures it may be a decimal or two plates), 'inch' (a
 * fraction without its unit) or ''.
 */
function thicknesses(text, dash = true) {
  const out = [], said = String(text ?? '').trim().replace(/(\d)\s*mm(?![a-z])/gi, '$1').replace(/(\d)\s*(?:inches|inch|in\.?|pulg\.?)(?![a-z])/gi, '$1"').replace(/(\d)\s*[x*×]\s*(?=[\d-])/gi, '$1x');
  for (const w of said.split(/[\s;]+|,(?=[\s;]|$)/).filter(Boolean)) {
    const m = /^(\d{1,3})x(.+)$/i.exec(w), k = m ? Number(m[1]) : 1, q = m ? m[2] : w, why = q.includes(',') ? 'comma' : /^(?:\d+-)?\d+\/\d+$/.test(q) ? 'inch' : '', v = q === '-' || why ? null : figure(q);
    if (why || (q === '-' ? !dash : v === null || v < RANGE.t[0] || v > RANGE.t[1]) || k < 1 || out.length + k > 100) return { word: why === 'inch' ? q : w, why }; for (let i = 0; i < k; i++) out.push(v);
  }
  return { list: out };
}
/** 'A36; A572-50', 'A36, A36', '3xA36' → the names, one for each; at most 100. */
const names = (text) => String(text ?? '').split(/[;,\n]/).map((s) => s.trim()).filter(Boolean).flatMap((s) => { const m = /^(\d{1,2})\s*[x*×]\s*(\S.*)$/i.exec(s); return m ? Array(Number(m[1])).fill(m[2]) : [s]; }).slice(0, 100);
/** 'A131 235 400; ...' → [{ name, fy, fu }]; null when one is not so. */
const strengths = (text) => { const out = String(text ?? '').split(/[;\n]/).map((s) => s.trim()).filter(Boolean).map((s) => { const m = /^([^,]{1,30}?)\s+(\S+)\s+(\S+)$/.exec(s), fy = m && figure(m[2]), fu = m && figure(m[3]), [lo, hi] = RANGE.F; return m && fy >= lo && fy <= hi && fu >= lo && fu <= hi ? { name: m[1], fy, fu } : null; }); return out.length <= 20 && out.every(Boolean) ? out : null; };
/** A list of one stands for every course. */
const spread = (list, k) => (list.length === 1 ? Array(k).fill(list[0]) : list);

export function openTank(rec) {
  const same = (k) => rec.courses.every((q) => q[k] === rec.courses[0][k]), d = { base: structuredClone(rec), origin: rec.origin, angle: rec.angle, water: rec.water || 'unsaid', stagAt: rec.stag === 'half' ? 'half' : 'mm', stag: rec.stag === 'half' ? 500 : rec.stag };
  for (const k of FLAT) d[k] = rec[k]; for (const k of DEEP) { const [a, b] = k.split('.'); d[k] = rec[a][b]; }
  return Object.assign(d, { heights: packed(rec.courses.map((q) => q.h)), thicks: same('t') ? (rec.courses[0].t === null ? '' : String(rec.courses[0].t)) : packed(rec.courses.map((q) => q.t)), mats: same('mat') ? rec.courses[0].mat : rec.courses.map((q) => q.mat).join('; '), 'stock.ts': rec.stock.ts.join(' '), steels: rec.steels.map((s) => `${s.name} ${s.fy} ${s.fu}`).join('; ') });
}
export function closeTank(d) {
  const num = (v) => (typeof v === 'number' && !Number.isFinite(v) ? null : v), raw = structuredClone(d.base); for (const k of FLAT) raw[k] = num(d[k]); for (const k of DEEP) { const [a, b] = k.split('.'); raw[a][b] = num(d[k]); }
  const hs = spacings(d.heights, MOST_COURSES) || [], ts = thicknesses(d.thicks).list || [], mats = names(d.mats), T = ts.length ? spread(ts, hs.length) : hs.map(() => null), M = spread(mats, hs.length);
  if (raw.liquid.from === 'top') raw.liquid.level = null;   // the box is not shown then
  return Object.assign(raw, { origin: d.origin, angle: d.angle, water: d.water === 'unsaid' ? null : d.water, stag: d.stagAt === 'half' ? 'half' : d.stag, steels: strengths(d.steels) || [], courses: hs.map((h, i) => ({ h, t: T[i] ?? null, mat: M[i] ?? '', ...(d.base.courses[i]?.ca !== undefined ? { ca: d.base.courses[i].ca } : {}) })), stock: { ...raw.stock, ts: thicknesses(d['stock.ts'], false).list || [] } });
}
export const TANK_LISTS = ['heights', 'thicks', 'mats', 'stock.ts', 'steels'];   // the fields it may name: only these are marked and unmarked by it, a number box looks after its own mark
export function tankWrongs(d) {
  const out = [], say = (key, code, fills) => out.push([key, t('gen.tank.wrong.' + code, fills)]), hs = spacings(d.heights, MOST_COURSES), mats = names(d.mats), [lo, hi] = RANGE.h, [min, max] = RANGE.t;
  const read = (key, code, dash) => { const r = thicknesses(d[key], dash); if (r.list) return r.list; if (r.why) say(key, r.why, { field: t('gen.tank.wrong.of.' + code), word: r.word }); else say(key, code, { word: r.word, min, max }); return null; };
  if (!hs || hs.some((h) => h < lo || h > hi)) say('heights', 'heights', { min: lo, max: hi, most: MOST_COURSES });
  const ts = read('thicks', 'thicks', true); if (ts && hs && ts.length > 1 && ts.length !== hs.length) say('thicks', 'thick-count', { n: ts.length, courses: hs.length });
  if (!mats.length || mats.some((m) => m.length > 30 || !oneSteel(m))) say('mats', 'mats'); else if (hs && mats.length > 1 && mats.length !== hs.length) say('mats', 'mat-count', { n: mats.length, courses: hs.length });
  const stock = read('stock.ts', 'stock', false); if (stock && stock.length > MOST_TS) say('stock.ts', 'stock-many', { most: MOST_TS }); if (!strengths(d.steels)) say('steels', 'steels', { min: RANGE.F[0], max: RANGE.F[1] });
  return out;
}
