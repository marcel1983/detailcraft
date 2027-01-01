/* SPDX-License-Identifier: Apache-2.0 */
/**
 * orep-fields.js — own report formats: what each list has to show (its fields), and how a value is written in a unit. No DOM.
 *
 *   LISTS                       the lists a format can be made of, in the order they are offered
 *   fieldsOf(list, state?)      Map(key → field) with the stages of the model's production (st.<stage id>) for pieces and assemblies
 *     field = { key, type, add?, dec?, opts?, say?, after?, label? }
 *       type   text | enum (a code; opts: the codes, say(code): its word) | n a count | num a plain number | len mm | size mm, not rounded | run mm, shown in meters or feet |
 *              kg | area m² | pct a part of 1
 *       add    a quantity: added up when lines alike are joined in one, and in the totals
 *       after  worked out from the added quantities of a line, a subtotal or the total
 *       by     the key of a row's number that puts this text in order: a level by how high it is
 *       words  a text the program writes itself, in the language of the list: a filter on it remembers the language it was typed in
 *   fieldName(list, key, state)  its name in the language in use
 *   UNITS                       { len, kg, area } → the units a format may choose; '' = as the drawings
 *   unitsOf(fmt, dims)          → { len, run, size, kg, area } the units that hold for a format
 *   unitFor(field, col, U)      → the unit of one column ('' when its type has none)
 *   inUnit(v, type, unit)       → the number shown, not rounded          decOf(field, col, unit) → decimals, or null: as many as it has, three at most
 *   show(v, field, unit, dec)   → the text                              unitWord(unit) → 'mm', 'ft-in', …
 *   asShown(v, unit, dec)       → the number a reader of the list sees (feet and inches: in sixteenths of an inch)     compare(v, w, unit, dec) → below 0, 0 or above 0, as the list shows them
 */
import { t } from './i18n.js';
import { withUnits, lenText, LB } from './dim-style.js';
import { stagesOf, stageName } from './prod-rec.js';
import { kindText } from './weld-list.js';
import { phaseTitle } from './report.js';
import { CHANGE_STATES, CHANGE_WAYS } from './cmp-words.js';

const F = (key, type, more) => Object.freeze({ key, type, ...more });
const TYPES = ['column', 'beam', 'brace', 'stringer', 'plate', 'angle'], ITEMS = ['bolt', 'rod', 'nut', 'washer', 'sag.nut', 'sag.washer', 'hang.nut', 'stud.shop', 'stud.field'];
const text = (key) => F(key, 'text'), said = (key) => F(key, 'text', { words: true }), sum = (key, type = 'n', more = {}) => F(key, type, { add: true, ...more }), one = (key, opts, say) => F(key, 'enum', { opts, say }), yes = (key) => one(key, ['y', 'n'], (v) => t('orep.v.' + v));
const type = one('type', TYPES, (v) => t('rep.type.' + v)), item = one('item', ITEMS, (v) => t(v === 'bolt' ? 'marks.bolt' : v === 'rod' ? 'marks.anchor-rod' : v.startsWith('stud.') ? 'studs.list.' + v.slice(5) : 'fast.' + v));
const WHERE = [F('phase', 'enum', { opts: [], phase: true }), ...['lot', 'truck', 'place'].map(text)]   /* a phase by its number: its name is in the language of the list */, WORK = [text('draw'), text('rev'), F('stage', 'enum', { opts: [], stage: true })];

/** Of gutters and downspouts: what it is, and what is bought of it, piece by piece. */
const WET = [text('mark'), said('surface'), one('edge', ['eave', 'valley', 'high'], (v) => t('drain.edge.' + v)), said('shape'), F('tmm', 'num'), text('gauge'), text('finish'), text('colour')], BUY = [F('strip', 'len'), F('length', 'len'), sum('count'), sum('run', 'run'), F('each', 'kg', { dec: 2 }), sum('weight', 'kg'), F('phase', 'enum', { opts: [], phase: true })];

const DEF = {
  parts: [text('mark'), type, text('profile'), text('material'), text('steel'), text('finish'), F('length', 'len'), sum('count'), sum('run', 'run'), F('each', 'kg'), sum('weight', 'kg'), F('neach', 'kg'), sum('net', 'kg'), sum('paint', 'area'), F('camber', 'size'), text('asm'), yes('main'), yes('bought'), text('stair'), ...WHERE, ...WORK],
  asm: [text('mark'), text('pos'), text('mainpart'), said('members'), type, text('profile'), F('length', 'len'), F('nparts', 'n'), sum('count'), F('each', 'kg'), sum('weight', 'kg'), F('neach', 'kg'), sum('net', 'kg'), sum('paint', 'area'), text('stair'), ...WHERE, text('bundle'), ...WORK, yes('again')],
  bolts: [item, F('dia', 'size'), F('length', 'size'), text('grade'), F('grip', 'len'), sum('count'), sum('weight', 'kg', { dec: 2 }), said('joint'), text('asm'), ...WHERE, yes('site'), said('joined'), said('grid'), F('level', 'text', { by: '$level' }), said('tight')],
  welds: [text('mark'), text('parts'), one('kind', ['fillet', 'cjp', 'pjp', 'plug', 'flare', 'spot'], kindText), F('size', 'size'), F('length', 'size'), F('line', 'size'), sum('run', 'run'), sum('count'), text('class'), text('treatment'), one('field', ['shop', 'field'], (v) => t('hweld.where.' + v)), one('sides', ['near', 'far', 'both', 'stagger'], (v) => t('hweld.side.' + v)), F('size2', 'size'), F('len', 'size'), F('pitch', 'size'), text('id'), yes('dc'), sum('weight', 'kg', { dec: 3 }), F('x', 'size'), F('y', 'size'), F('z', 'size'), text('name'), said('joint'), ...WHERE],
  plates: [text('mark'), F('thick', 'size'), text('material'), F('length', 'len'), F('width', 'len'), one('shape', ['formed', 'shaped', 'rect'], (v) => t('nest.plate.' + v)), sum('count'), F('aeach', 'area', { dec: 4 }), sum('area', 'area', { dec: 4 }), F('each', 'kg', { dec: 2 }), sum('weight', 'kg', { dec: 2 }), text('finish'), text('asm'), text('stair'), ...WHERE],
  stock: [text('profile'), text('material'), F('stock', 'size'), sum('bars'), sum('pieces'), sum('length-bought', 'run'), sum('used', 'run'), F('waste', 'pct', { after: (r) => (r['length-bought'] ? 1 - r.used / r['length-bought'] : null) }), sum('weight', 'kg')],
  bars: [text('profile'), text('material'), F('bar', 'n'), F('stock', 'size'), text('cuts'), sum('pieces'), sum('used', 'run'), F('drop', 'len'), one('keep', ['kept', 'scrap'], (v) => t('nest.' + v)), sum('count')],
  cuts: [text('profile'), text('material'), F('bar', 'n'), F('stock', 'size'), text('mark'), text('segment'), F('length', 'len'), sum('count'), sum('run', 'run')],
  rebar: [text('mark'), text('rsize'), text('shape'), F('a', 'len'), F('b', 'len'), F('c', 'len'), F('d', 'len'), sum('count'), F('length', 'len'), sum('run', 'run'), F('mass', 'num'), F('each', 'kg', { dec: 2 }), sum('weight', 'kg'), text('role'), text('element'), text('grade')],
  changes: [said('group'), one('state', CHANGE_STATES, (v) => t('cmp.s.' + v)), said('piece'), said('place'), said('change'), said('effect'), sum('diff', 'kg'), one('how', CHANGE_WAYS, (v) => t('cmp.how.' + v)), said('made'), sum('count')],
  sheets: [text('mark'), one('use', ['roof', 'wall', 'deck'], (v) => t('cover.v.kind.' + v)), said('surface'), text('pos'), text('shape'), F('tmm', 'num'), text('gauge'), text('finish'), text('colour'), F('length', 'len'), F('across', 'len'), sum('count'), sum('run', 'run'), sum('acover', 'area'), sum('abuy', 'area'), F('waste', 'pct', { after: (r) => (r.abuy ? 1 - r.acover / r.abuy : null) }), F('each', 'kg', { dec: 2 }), sum('weight', 'kg'), said('cuts'), F('phase', 'enum', { opts: [], phase: true })],
  gutters: [...WET, F('width', 'size'), ...BUY],
  downspouts: [...WET, text('pos'), F('a', 'size'), F('b', 'size'), ...BUY],
  stops: [text('mark'), said('surface'), said('where'), text('gauge'), said('basis'), F('tmm', 'num'), F('overhang', 'size'), F('high', 'size'), text('finish'), ...BUY],
};
for (const l of Object.values(DEF)) Object.freeze(l);
export const LISTS = Object.freeze(Object.keys(DEF));
const NO = Object.freeze({ no: F('no', 'n'), tick: F('tick', 'tick'), blank: F('blank', 'blank') });
/** Columns that show nothing of the model: the number of the line, a box to tick and an empty place to write in. */
export const EXTRA = Object.freeze(Object.keys(NO));
export const extraField = (key) => (Object.hasOwn(NO, key) ? NO[key] : null);
const PLAIN = new Map(LISTS.map((l) => [l, new Map(DEF[l].map((f) => [f.key, f]))]));
export const STAGE = /^st\.[\w-]{1,60}$/;
export const hasStages = (list) => list === 'parts' || list === 'asm';

export function fieldsOf(list, state = null) {
  const base = PLAIN.get(list); if (!base || !state || !base.has('phase')) return base || new Map();
  const out = new Map(base), phases = new Map((state.phases?.length ? state.phases : [{ n: 1, name: '' }]).map((p) => [String(p.n), p]));
  out.set('phase', { ...base.get('phase'), opts: [...phases.keys()].sort((a, b) => a - b), say: (v) => phaseTitle(phases.get(v) || { n: v, name: '' }) });
  if (!hasStages(list)) return out; const stages = stagesOf(state);
  out.set('stage', { ...base.get('stage'), opts: stages.map((s) => s.id), say: (v) => { const s = stages.find((q) => q.id === v); return s ? stageName(s) : v; } });
  for (const s of stages) out.set('st.' + s.id, F('st.' + s.id, 'text', { label: t('orep.f.done', { stage: stageName(s) }) }));
  return out;
}
/** What a stored format may name: a stage of another model is kept (its column stays empty and is said). */
export const knownField = (list, key) => (PLAIN.get(list)?.get(key) || (typeof key === 'string' && STAGE.test(key) && hasStages(list) ? F(key, 'text') : null));
export const isNumber = (f) => !!f && !['text', 'enum', 'tick', 'blank'].includes(f.type);
export const fieldName = (list, key, state = null) => (Object.hasOwn(NO, key) ? t('orep.f.' + key) : fieldsOf(list, state).get(key)?.label || (STAGE.test(key) ? key.slice(3) : t('orep.f.' + key)));

// ---- units ----
export const UNITS = Object.freeze({ len: ['mm', 'cm', 'm', 'ftin', 'in', 'ft'], kg: ['kg', 'lb', 't'], area: ['m2', 'ft2'] });
const PER = { mm: 1, cm: 0.1, m: 0.001, in: 1 / 25.4, ftin: 1 / 25.4, ft: 1 / 304.8, kg: 1, lb: LB, t: 0.001, m2: 1, ft2: 1 / 0.09290304, '%': 100 };
const FAMILY = { len: 'len', size: 'len', run: 'len', kg: 'kg', area: 'area' };
/** The units a field of this type may be shown in; [] when it has none. */
export const unitsFor = (type) => UNITS[FAMILY[type]] || [];
export function unitsOf(fmt, dims) {
  const u = fmt.units || {}, feet = dims?.units === 'ftin', len = u.len || (feet ? 'ftin' : 'mm'), foot = ['ftin', 'in', 'ft'].includes(len);
  return { len, size: len, run: foot ? 'ft' : 'm', kg: u.kg || (feet ? 'lb' : 'kg'), area: u.area || (feet ? 'ft2' : 'm2'), pct: '%' };
}
export const unitFor = (field, col, U) => (unitsFor(field.type).includes(col?.u) ? col.u : U[field.type] || '');
export const inUnit = (v, unit) => (unit ? v * PER[unit] : v);
const DEC = { mm: 0, cm: 1, m: 3, in: 3, ft: 3, ftin: null, kg: 1, lb: 1, t: 3, m2: 2, ft2: 2, '%': 1 };
export function decOf(field, col, unit) {
  if (unit === 'ftin') return null;
  if (Number.isInteger(col?.d)) return col.d;
  if (field.type === 'run') return ['m', 'ft'].includes(unit) ? 2 : DEC[unit];
  if (field.type === 'size' && unit === 'mm') return null;
  if (field.dec !== undefined && unit !== 't') return field.dec;
  return unit ? DEC[unit] : null;
}
/** Up to three decimals, those it has. */
const short = (v) => String(Number(v.toFixed(3)) + 0);
export function numText(v, dec) { if (dec === null || dec === undefined) return short(v); const s = v.toFixed(dec); return /^-0(\.0*)?$/.test(s) ? s.slice(1) : s; }
const FEET = { units: 'ftin' };
export function show(v, field, unit, dec) {
  if (v === null || v === undefined || v === '') return '';
  if (field.type === 'enum') return field.say ? field.say(v) : String(v);
  if (typeof v !== 'number') return String(v);
  if (!Number.isFinite(v)) return '';
  return unit === 'ftin' ? withUnits(FEET, () => lenText(v)) : numText(inUnit(v, unit), dec);
}
export const asShown = (v, unit, dec) => (unit === 'ftin' ? Math.round(Math.abs(v) / 25.4 * 16) * Math.sign(v) + 0 : Number(numText(inUnit(v, unit), dec)));
/** Two quantities as the list shows them: 5650 and the 18'-6 7/16" somebody reads there are the same length. A w given finer than the list shows is compared as it is. */
export function compare(v, w, unit = '', dec = null) {
  const b = asShown(w, unit, dec), fine = Math.abs(b - (unit === 'ftin' ? w / 25.4 * 16 : inUnit(w, unit))) > Math.max(1e-5, Math.abs(b) * 1e-9), d = fine ? v - w : asShown(v, unit, dec) - b;
  return Math.abs(d) <= Math.max(1e-6, Math.abs(fine ? w : b) * 1e-9) ? 0 : d;
}
export const unitWord = (u) => ({ ftin: 'ft-in', m2: 'm²', ft2: 'ft²' })[u] || u;
