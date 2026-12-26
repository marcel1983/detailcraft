/* SPDX-License-Identifier: Apache-2.0 */
/**
 * orep-table.js — own report formats: from a format and a model to the one table the page, the PDF, the workbook and the CSV file all show. No DOM.
 *
 *   makeTable(fmt, ctx, { rows }?) → { title, list, cols, items, count, notes, warns }
 *     ctx     what orep-rows.js needs, and dims: the drawings' units
 *     cols    [{ id, f, head, xhead (for a workbook, where feet and inches are decimal inches), type, num, al, w, unit, dec, sum }]
 *     items   { k: 'group', level, text, page? } | { k: 'row', cells, raws } | { k: 'sub', level, text, cells, raws } | { k: 'total', text, cells, raws }
 *             cells: the texts; raws: the number in the column's unit, not rounded, or null for a text or an empty cell
 *     count   lines of the list       notes: what goes under it       warns: what the person making it should know (a field the model does not have, a sum that cannot be done, …)
 *
 * Lines alike in every column shown, in the groups and in what a formula or a filter looks at are put together and their quantities added (fmt.each: they are not). A filter on a quantity
 * looks at the lines after that, any other at the pieces. A value that is not known counts as nothing in a total, and the notes say how many there are.
 */
import { t, has, locale } from './i18n.js';
import { withUnits } from './dim-style.js';
import { rowsOf } from './orep-rows.js';
import { fieldsOf, fieldName, extraField, isNumber, unitsOf, unitFor, unitWord, inUnit, decOf, show, asShown, compare } from './orep-fields.js';
import { compile } from './orep-formula.js';

const WORDS = new Intl.Collator('en', { numeric: true, sensitivity: 'base' });
/** The units the texts of the rows are in (a plate's name, the cuts of a bar): the lengths' of the format. */
export const rowUnits = (fmt, dims) => (['ftin', 'in', 'ft'].includes(unitsOf(fmt, dims).len) ? 'ftin' : 'mm');
export const gather = (fmt, ctx) => withUnits({ units: rowUnits(fmt, ctx.dims), weights: 'gross' }, () => rowsOf(fmt.list, ctx));

const empty = (v) => v === null || v === undefined || v === '';
/** Does a value pass a filter? Texts and codes: any of several, parted by semicolons. A quantity is looked at as the list shows it: in the unit and with the decimals of its column (w.unit, w.dec). also: the same text by another name. */
export function passes(v, f, w, also = '') {
  if (w.op === 'empty') return empty(v); if (w.op === 'full') return !empty(v);
  if (isNumber(f)) {
    if (typeof v !== 'number') return w.op === 'ne'; const d = compare(v, w.v, w.unit, w.dec);
    return { eq: d === 0, ne: d !== 0, gt: d > 0, ge: d >= 0, lt: d < 0, le: d <= 0 }[w.op];
  }
  const all = [v, also].filter((x, i) => !i || x).map((x) => String(x ?? '').toLowerCase()), l = w.v.toLowerCase().split(';').map((x) => x.trim()).filter(Boolean); if (!l.length) return true;
  const r = all.some((s) => (w.op === 'has' || w.op === 'hasnt' ? l.some((x) => s.includes(x)) : w.op === 'starts' ? l.some((x) => s.startsWith(x)) : l.includes(s)));
  return w.op === 'not' || w.op === 'hasnt' ? !r : r;
}

export function makeTable(fmt, ctx, { rows: ready = null } = {}) {
  const { state, dims = null } = ctx, fields = fieldsOf(fmt.list, state), U = unitsOf(fmt, dims), warns = [], got = ready || gather(fmt, ctx), warn = (s) => { if (!warns.includes(s)) warns.push(s); };
  const nameOf = (k) => fieldName(fmt.list, k, state), missing = (k) => warn(t('orep.warn.field', { name: nameOf(k) }));
  const adds = [...fields.values()].filter((f) => f.add), afters = [...fields.values()].filter((f) => f.after);
  // ---- the columns
  const cols = fmt.cols.map((c) => {
    const calc = c.f === '=' ? compile(c.x) : null, f = calc ? { key: '=', type: 'num' } : extraField(c.f) || fields.get(c.f) || (missing(c.f), { key: c.f, type: 'text' }), num = isNumber(f) && c.f !== 'no', unit = num ? unitFor(f, c, U) : '';
    if (calc && !calc.ok) warn(t('orep.warn.formula', { name: c.label || c.id }));
    const name = c.label || (calc ? t('orep.f.calc') : nameOf(c.f)), sum = num && !f.after && (c.sum ?? !!f.add);
    return { id: c.id, f: c.f, fld: f, calc, num, unit, dec: num ? decOf(f, c, unit) : null, sum, after: !!f.after, type: f.type, w: c.w || 0, al: c.al || (num || c.f === 'no' ? 'r' : ['tick', 'blank'].includes(c.f) ? 'c' : 'l'), head: name + (unit && unit !== 'ftin' && !c.nu ? ' (' + unitWord(unit) + ')' : ''), xhead: name + (unit && (unit === 'ftin' || !c.nu) ? ' (' + (unit === 'ftin' ? 'in' : unitWord(unit)) + ')' : '') };
  });
  const groups = (fmt.group || []).map((g) => { const f = fields.get(g.f); if (!f) missing(g.f); return f && { ...g, fld: f, name: nameOf(g.f), unit: unitFor(f, null, U), dec: decOf(f, null, unitFor(f, null, U)) }; }).filter(Boolean);
  const where = (fmt.where || []).map((w) => { const f = fields.get(w.f); if (!f) missing(w.f); const c = cols.find((x) => x.num && x.f === w.f), unit = c ? c.unit : f && unitFor(f, null, U); return f && { ...w, fld: f, unit, dec: c ? c.dec : decOf(f, null, unit) }; }).filter(Boolean);
  for (const w of where) if (w.lang && w.fld.words && w.lang !== locale()) { const k = 'orep.lang.' + w.lang.toLowerCase(); warn(t('orep.warn.words', { name: nameOf(w.f), lang: has(k) ? t(k) : w.lang })); }
  /** What a group goes by: a quantity as it is shown, so that no two groups have the same heading. */
  const part = (g, r) => { const v = r[g.f]; return typeof v === 'number' && isNumber(g.fld) ? asShown(v, g.unit, g.dec) : v ?? ''; };
  // ---- the lines
  const late = (w) => w.fld.add || w.fld.after, all = fmt.any && where.length > 1 && where.some(late), before = all ? [] : where.filter((w) => !late(w)), after = all ? where : where.filter(late);
  const test = (list, r) => !list.length || (fmt.any && where.length > 1 ? list.some((w) => passes(r[w.f], w.fld, w, r.$also?.[w.f])) : list.every((w) => passes(r[w.f], w.fld, w, r.$also?.[w.f])));
  const inFormulaAll = cols.flatMap((c) => c.calc?.refs || []), inFormula = new Set(inFormulaAll.filter((k) => fields.has(k) && !fields.get(k).add && !fields.get(k).after)), rawKeys = [...new Set([...inFormula, ...(all ? where.filter((w) => !late(w)).map((w) => w.f) : [])])];
  const seen = cols.filter((c) => c.fld.key !== '=' && !extraField(c.f) && !c.fld.add && !c.after), lines = [], by = new Map();
  // equal values are counted and multiplied, as the usual lists do (weight of one × how many): added one by one the last digit could round the other way
  const add = (to, r) => { for (const f of adds) { const v = r[f.key], q = to[f.key]; if (empty(v)) { if (!r.$out?.[f.key] && !r.$in?.[f.key]) (to.$out ||= {})[f.key] = (to.$out[f.key] || 0) + (r.$n || r.count || r.bars || 1); } else if (to.$run) { const u = to.$run[f.key]; if (u && u[0] === v) u[1]++; else { if (u) to[f.key] = (q ?? 0) + u[0] * u[1]; to.$run[f.key] = [v, 1]; } } else to[f.key] = (q ?? 0) + v; if (r.$out?.[f.key]) (to.$out ||= {})[f.key] = (to.$out[f.key] || 0) + r.$out[f.key]; } to.$n = (to.$n || 0) + (r.$n || 1); };
  const start = (r) => { const q = { ...r }; for (const f of adds) q[f.key] = null; delete q.$out; q.$n = 0; q.$run = {}; return q; }, finish = (r) => { if (r.$run) { for (const [k, u] of Object.entries(r.$run)) r[k] = (r[k] ?? 0) + u[0] * u[1]; delete r.$run; } for (const f of afters) r[f.key] = f.after(r); };
  for (const r of got.rows) {
    if (!test(before, r)) continue;
    const key = fmt.each ? null : JSON.stringify([seen.map((c) => (c.num ? show(r[c.f] ?? null, c.fld, c.unit, c.dec) : r[c.f] ?? '')), groups.map((g) => part(g, r)), rawKeys.map((k) => (typeof r[k] === 'number' ? Math.round(r[k] * 1e6) / 1e6 : r[k] ?? ''))]);
    let q = key === null ? null : by.get(key); if (!q) { q = start(r); lines.push(q); if (key !== null) by.set(key, q); } add(q, r);
  }
  let list = lines; for (const r of list) finish(r); if (after.length) list = list.filter((r) => test(after, r));
  // ---- the formulas: in the units of the format
  const reads = (r) => (k) => { const f = fields.get(k), v = f ? r[k] : null; return typeof v === 'number' ? inUnit(v, unitFor(f, null, U)) : null; };
  let undone = 0; for (const r of list) { r.$c = {}; for (const c of cols) if (c.calc) { const v = c.calc.ok ? c.calc.run(reads(r)) : null; r.$c[c.id] = v; if (v === null && c.calc.ok) undone++; } }
  if (undone) warn(t('orep.warn.undone', { n: undone }));
  const value = (r, c) => (c.calc ? r.$c?.[c.id] ?? null : extraField(c.f) ? null : r[c.f] ?? null);
  // ---- the order: the groups, then what was asked, then the order of the usual lists
  const order = (f, a, b) => { const x = empty(a), y = empty(b); if (x || y) return x - y || 0; return typeof a === 'number' ? a - b : f.opts?.length ? rank(f, a) - rank(f, b) : WORDS.compare(String(a), String(b)); }, rank = (f, v) => (f.opts.indexOf(v) + 1 || f.opts.length + 1), exact = (a, b) => (String(a) < String(b) ? -1 : String(a) > String(b) ? 1 : 0);
  const turn = (f, a, b, desc) => (empty(a) || empty(b) ? order(f, a, b) : (desc ? -1 : 1) * order(f, a, b)), sorts = (fmt.sort || []).map((s) => ({ ...s, col: cols.find((c) => c.id === s.c) })).filter((s) => s.col), at = new Map(list.map((r, i) => [r, i]));
  const high = (f, a, b, x, y, desc) => (f.by && !empty(x) && !empty(y) ? (desc ? -1 : 1) * (a[f.by] - b[f.by]) || 0 : 0);   // a level goes by its height, not by its name
  list.sort((a, b) => { for (const g of groups) { const x = part(g, a), y = part(g, b), d = high(g.fld, a, b, x, y, g.desc) || turn(g.fld, x, y, g.desc) || exact(x, y); if (d) return d; }   /* names that differ only in capitals or zeros are two groups, never mixed */ for (const s of sorts) { const x = value(a, s.col), y = value(b, s.col), d = high(s.col.fld, a, b, x, y, s.desc) || turn(s.col.fld, x, y, s.desc); if (d) return d; } return at.get(a) - at.get(b); });
  // ---- the table
  const items = [], out = {}, raw = (v, c) => (typeof v === 'number' && c.num ? inUnit(v, c.unit) : null), summed = cols.some((c) => c.sum || c.after), before1 = cols.findIndex((c) => !c.sum && !c.after && !['tick', 'blank'].includes(c.f));
  const sums = () => ({ $c: {}, ...Object.fromEntries(adds.map((f) => [f.key, null])) }), addTo = (S, r) => { add(S, r); for (const c of cols) if (c.calc && c.sum && r.$c[c.id] !== null) S.$c[c.id] = (S.$c[c.id] ?? 0) + r.$c[c.id]; };
  const closing = (k, S, text, more = {}) => { finish(S); const on = (c) => c.sum || c.after; items.push({ k, text, at: before1, cells: cols.map((c) => (on(c) ? show(value(S, c), c.fld, c.unit, c.dec) : '')), raws: cols.map((c) => (on(c) ? raw(value(S, c), c) : null)), ...more }); };
  const total = sums(), open = []; let n = 0; const said = (g, r) => { const s = show(r[g.f] ?? null, g.fld, g.unit, g.dec); return s === '' ? t('orep.group.none', { what: g.name }) : g.fld.key === 'phase' ? s : g.name + ': ' + s + (g.unit && g.unit !== 'ftin' ? ' ' + unitWord(g.unit) : ''); };
  const shut = (level) => { while (open.length > level) { const o = open.pop(); if (summed && fmt.subs !== false) closing('sub', o.S, t('orep.subtotal', { what: o.text }), { level: open.length }); } };
  for (const r of list) {
    const from = groups.findIndex((g, i) => !open[i] || String(open[i].v) !== String(part(g, r)));
    if (from >= 0) { shut(from); for (let i = from; i < groups.length; i++) { const text = said(groups[i], r); open.push({ v: part(groups[i], r), S: sums(), text }); items.push({ k: 'group', level: i, text, ...(groups[i].page && n ? { page: true } : {}) }); } }
    n++; for (const o of open) addTo(o.S, r); addTo(total, r);
    items.push({ k: 'row', cells: cols.map((c) => (c.f === 'no' ? String(n) : show(value(r, c), c.fld, c.unit, c.dec))), raws: cols.map((c) => (c.f === 'no' ? n : raw(value(r, c), c))) });
  }
  shut(0); if (n && summed && fmt.totals !== false) closing('total', total, t('orep.total'));
  for (const c of cols) if (c.sum && total.$out?.[c.f]) out[c.f] ||= t('orep.note.unknown', { n: total.$out[c.f], name: c.fld.label || nameOf(c.f) });
  const used = new Set([...cols.map((c) => c.f), ...inFormulaAll, ...groups.map((g) => g.f), ...where.map((w) => w.f)]);
  if (!n) warn(got.rows.length ? t('orep.warn.filtered') : fmt.list === 'changes' && got.notes.length ? got.notes[0] : t('orep.warn.nothing'));
  return { title: fmt.title || fmt.name, list: fmt.list, cols: cols.map(({ fld, calc, ...c }) => c), items, count: n, pieces: total.$n || 0, notes: [...Object.values(out), ...got.notes.filter((q) => typeof q === 'string' || (q.all ? !where.length : used.has(q.f))).map((q) => q.s ?? q)], warns };
}
