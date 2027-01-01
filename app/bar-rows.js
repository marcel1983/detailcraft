/* SPDX-License-Identifier: Apache-2.0 */
/**
 * bar-rows.js — the bars of the whole structure told by where they go: by element, by phase, by size and steel to buy. No DOM. mm, kg.
 *
 *   barPlaces(state, schedule, { footingMark, labels }) → [{ label, kind, phase, pieces, bars: [{ row, n }] }]
 *       in the model's order: the footings (pedestals, starters and top mats with them; those of one mark and one phase together, `pieces` of them), each beam, column, slab and wall, each confined wall of block, the bars
 *       placed by hand, and the bars read from a file by the element their file names. phase: null for a bar from a file that is in no phase. Every bar of the schedule is in one place and only one: the sum of n is each row's count.
 *   placeNames(places) → (row) → [label], ' × 3' after the mark of a footing that stands three times        barNames({ state, marks, built }, schedule) → the same from what the window holds
 *   fewNames(list, most) → 'C1, C2 and 14 more'
 *   placeRows(places) → rows of the schedule's shape with the count and the weight of those places alone (a phase)
 *   listedRows(list) → rows of the schedule's shape of a list that was sent (bar-list-rec.js)
 *   toBuy(rows) → { rows: [{ bar, grade, bars, m, kg }], m, kg }        by size and steel; m: metres of bar in place, with nothing for cutting (that is bar-cutting.js)
 *   elementTable(places, names), buyTable(rows, names) → rows of cells, the head first; names = { codes, naming } as rebar.js scheduleTable
 */
import { t } from './i18n.js';
import { barLabel, shapeCode } from './rebar.js';
import { barOf } from './rc-detail.js';
import { masName } from './mas/mas-words.js';

const inSizes = (a, b) => a.localeCompare(b, 'en', { numeric: true });

export function barPlaces(state, schedule, { footingMark = null, labels = null } = {}) {
  const out = [], by = (rows) => new Map((rows || []).map((r) => [r.mark, r])), feet = by(schedule.footRows || schedule.rows), rest = by(schedule.rcRows), seen = new Map();
  const put = (place, row, n) => { const b = place.bars.find((x) => x.row === row); if (b) b.n += n; else place.bars.push({ row, n }); };
  for (const f of state.footings || []) {
    const label = footingMark?.get(f.id) || f.id, phase = f.phase || 1, key = label + '|' + phase; let p = seen.get(key);
    if (p) p.pieces++; else { p = { label, kind: 'footing', phase, pieces: 1, bars: [] }; seen.set(key, p); out.push(p); }
    for (const { group, mark } of schedule.byFooting?.get(f.id) || []) put(p, feet.get(mark), group.count);
  }
  for (const e of state.rc?.elements || []) {
    const p = { label: labels?.get(e.id) || e.name || e.id, kind: e.kind, phase: e.phase || 1, pieces: 1, bars: [] };
    for (const { group, mark } of schedule.byElement?.get(e.id) || []) put(p, rest.get(mark), group.count);
    if (p.bars.length) out.push(p);
  }
  for (const w of state.masonry || []) {
    const p = { label: masName(w, state.masonry), kind: 'masonry', phase: w.phase || 1, pieces: 1, bars: [] };
    for (const { group, mark } of schedule.byElement?.get(w.id) || []) put(p, rest.get(mark), group.count);
    if (p.bars.length) out.push(p);
  }
  const hand = new Map();   // the bars placed by hand of one phase together
  for (const { group, mark } of schedule.byElement?.get('placed') || []) {
    const phase = group.phase || 1; let p = hand.get(phase);
    if (!p) { p = { label: t('rc.role.hand'), kind: 'placed', phase, pieces: 1, bars: [] }; hand.set(phase, p); out.push(p); }
    put(p, rest.get(mark), group.count);
  }
  const phases = new Map((state.rc?.loose || []).map((b) => [b.id, b.phase || null])), loose = new Map();   // one by one: bars of one group may be in different phases
  for (const { group, mark } of schedule.byElement?.get('loose') || []) for (const id of group.ids) {
    const label = group.hostName || t('bar2.list.from-file'), phase = phases.get(id) ?? null, key = label + '|' + phase; let p = loose.get(key);
    if (!p) { p = { label, kind: 'loose', phase, pieces: 1, bars: [] }; loose.set(key, p); out.push(p); }
    put(p, rest.get(mark), 1);
  }
  return out;
}

export function placeNames(places) {
  const out = new Map(), key = (row) => row.mark + '|' + (row.kind === 'footing');   // by its mark: a row may be a copy; a mark from a file may be one a footing has too
  for (const p of places) for (const { row } of p.bars) { const k = key(row), l = out.get(k) || out.set(k, new Map()).get(k); l.set(p.label, /^(loose|placed)$/.test(p.kind) ? 1 : (l.get(p.label) || 0) + p.pieces); }
  return (row) => [...(out.get(key(row)) || [])].map(([name, n]) => (n > 1 ? name + ' × ' + n : name));
}
/** The same from what the window holds: { state, marks, built }. */
export const barNames = ({ state, marks, built }, schedule) => placeNames(barPlaces(state, schedule, { footingMark: marks?.footingMark, labels: built?.rc?.labels }));
export const fewNames = (list, most = 3) => (list.length > most + 1 ? t('bar2.list.more', { list: list.slice(0, most).join(', '), n: list.length - most }) : list.join(', '));

const sized = (r, n) => ({ ...r, count: n, totalLength: r.length * n, unitWeight: r.mass * r.length / 1000, totalWeight: r.mass * r.length / 1000 * n });
export function placeRows(places) {
  const n = new Map(); for (const p of places) for (const b of p.bars) n.set(b.row, (n.get(b.row) || 0) + b.n);
  return [...n].map(([row, k]) => sized(row, k));
}
export const listedRows = (list) => list.rows.map((x) => sized({ mark: x.m, bar: x.b, shape: x.s, dims: x.d, length: x.L, mass: barOf(x.b)?.mass || 0, grade: x.g || '', roles: [], elements: [], kind: null, ...(x.site ? { site: true } : {}) }, x.n));

export function toBuy(rows) {
  const by = new Map();
  for (const r of rows) { const g = r.grade || '', k = r.bar + '|' + g, x = by.get(k) || by.set(k, { bar: r.bar, grade: g, bars: 0, m: 0, kg: 0 }).get(k); x.bars += r.count; x.m += r.totalLength / 1000; x.kg += r.totalWeight; }
  const out = [...by.values()].sort((a, b) => inSizes(a.bar, b.bar) || inSizes(a.grade, b.grade));
  return { rows: out, m: out.reduce((s, x) => s + x.m, 0), kg: out.reduce((s, x) => s + x.kg, 0) };
}
const steelWord = (g) => g || t('bar2.list.no-steel');

export function elementTable(places, { codes = 'dc', naming = 'imperial' } = {}) {
  const head = ['element', 'pieces', 'phase', 'mark', 'size', 'shape', 'cut', 'each', 'all', 'kg'].map((k) => t('bar2.list.col.' + k)); let n = 0, kg = 0;
  const body = places.flatMap((p) => p.bars.map(({ row: r, n: k }) => { const w = r.mass * r.length / 1000 * k; n += k; kg += w; return [p.label, String(p.pieces), p.phase === null ? '' : String(p.phase), r.mark, barLabel(r.bar, naming), shapeCode(r.shape, codes), String(Math.round(r.length)), String(Math.round(k / p.pieces * 100) / 100), String(k), w.toFixed(1)]; }));
  return [head, ...body, [t('rebar.total'), '', '', '', '', '', '', '', String(n), kg.toFixed(1)]];
}
export function buyTable(rows, { naming = 'imperial' } = {}) {
  const B = toBuy(rows);
  return [['size', 'steel', 'bars', 'm', 'kg'].map((k) => t('bar2.list.col.' + k)), ...B.rows.map((x) => [barLabel(x.bar, naming), steelWord(x.grade), String(x.bars), x.m.toFixed(2), x.kg.toFixed(1)]), [t('rebar.total'), '', String(B.rows.reduce((s, x) => s + x.bars, 0)), B.m.toFixed(2), B.kg.toFixed(1)]];
}
