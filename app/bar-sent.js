/* SPDX-License-Identifier: Apache-2.0 */
/**
 * bar-sent.js — the marks of bars after a list of them was sent to the shop: the same form keeps its mark, a bar that changed gets a new one, and a mark that went out never comes back for another bar.
 * That is not how the marks of steel are kept (kept-marks.js), where a changed piece is a new revision under the same mark: a bar already bent has its mark tied on. No DOM.
 *
 *   bookOf(state) → null (the lists of bars are written the older way, and none was sent) | book        what the schedules number by (rebar.js bendingSchedule, rc/schedule.js rcSchedule)
 *     book.round(v)                     whole mm, the same for two lengths that differ by no more than what adding up leaves
 *     book.print(letter, row)           16 digits for a form: kind of element, size, shape, dimensions, length, bends. The place of a bar is not in it, nor the steel
 *     book.claim(k, steel, own, used)   the mark this form went out with, for this steel: { fy?, name }; own: the mark its file gives it; used: marks that stand already. '' when there is none
 *     book.has(mark)  book.no(mark)     is the mark taken · the number of the first list it is in, or null
 *     The oldest list has a mark: where two people sent the same mark for two bars (sentTwice), the other one gets a new mark.
 *     Steel: another fy is another bar. So is another name, where there was one; a name given later to what went out as 'fy 420' is not.
 *   listRows(rows) → the rows of a list to send (bar-list-rec.js), from those of the schedule       twiceNow(rows) → marks that stand twice among them
 *   since(list, rows) → { rows: [{ k: 'new' | 'gone' | 'count' | 'other', m, row, was, now }], n: { new, gone, count, other } }      other: this mark was sent for another bar; the row is what the list says
 *   sentTwice(lists) → [{ m, lists: [no] }]       marks that went out for two different bars
 */
import { printOf } from './kept-marks.js';
import { barListOn } from './sheet-gen.js';

const round = (v) => Math.round(v + 1e-6) + 0, r1 = (v) => Math.round(v * 10) / 10 + 0, named = (g) => (g && !/^fy \d+(\.\d+)?$/.test(g) ? g : '');
const print = (letter, r) => printOf([letter, r.bar, r.shape, Object.keys(r.dims).sort().filter((k) => r.dims[k] !== undefined).map((k) => k + round(r.dims[k])).join(','), r.length === undefined ? '' : round(r.length), r.bends || ''].join('|'));
/** Do two steels go under one mark? */
const agree = (a, b) => (a.fy === undefined || b.fy === undefined || a.fy === b.fy) && (!a.name || !b.name || a.name === b.name);
const steelOf = (x) => ({ fy: x.f, name: named(x.g) });

function makeBook(lists) {
  const marks = new Map(), by = new Map();   // mark → { k, fy, name, no } of its bar; print → its marks, the oldest first
  for (const l of lists) for (const x of l.rows) {
    const h = marks.get(x.m), s = steelOf(x);
    if (!h) { marks.set(x.m, { k: x.k, no: l.no, ...s }); (by.get(x.k) || by.set(x.k, []).get(x.k)).push(x.m); }
    else if (h.k === x.k && agree(h, s)) { h.fy ??= s.fy; h.name ||= s.name; }
  }
  const has = (m) => marks.has(m);
  return { round, print, has, no: (m) => marks.get(m)?.no ?? null,
    claim(k, { fy, name }, own = '', used = null) {
      const l = (by.get(k) || []).filter((m) => !used?.has(m) && agree(marks.get(m), { fy, name: named(name) }));
      return own && (l.includes(own) || !(has(own) || used?.has(own))) ? own : l[0] || '';
    } };
}
let last = null;   // the lists are gone over once, not at every change of the model: what a list says does not change
export function bookOf(state) {
  const l = state.barLists || []; if (!l.length && !barListOn(state)) return null;
  if (!last || last.of.length !== l.length || l.some((x, i) => x.rows !== last.of[i].rows || x.rows.length !== last.of[i].n || x.no !== last.of[i].no)) last = { of: l.map((x) => ({ rows: x.rows, n: x.rows.length, no: x.no })), book: makeBook(l) };
  return last.book;
}

export const twiceNow = (rows) => { const seen = new Set(), out = new Set(); for (const r of rows) { if (seen.has(r.mark)) out.add(r.mark); seen.add(r.mark); } return [...out]; };
export const listRows = (rows) => rows.map((r) => ({ m: r.mark, k: r.k, b: r.bar, s: r.shape, d: Object.fromEntries(Object.entries(r.dims).filter(([, v]) => v !== undefined).map(([k, v]) => [k, r1(v)])), L: r1(r.length), n: r.count, ...(r.grade ? { g: r.grade } : {}), ...(r.fy !== undefined ? { f: r.fy } : {}), ...(r.site ? { site: true } : {}) }));

export function since(list, rows) {
  const was = new Map(list.rows.map((x) => [x.m, x])), out = [], n = { new: 0, gone: 0, count: 0, other: 0 }, put = (k, m, row, a, b) => { n[k]++; out.push({ k, m, row, was: a, now: b }); };
  for (const r of rows) {
    const x = was.get(r.mark), same = x && x.k === r.k && agree(steelOf(x), { fy: r.fy, name: named(r.grade) }); was.delete(r.mark);
    if (same) { if (x.n !== r.count) put('count', r.mark, r, x.n, r.count); continue; }
    if (x) put('other', x.m, x, x.n, 0);
    put('new', r.mark, r, 0, r.count);
  }
  for (const x of was.values()) put('gone', x.m, x, x.n, 0);
  return { rows: out, n };
}

export function sentTwice(lists) {
  const first = new Map(), out = new Map();
  for (const l of lists || []) for (const x of l.rows) {
    const h = first.get(x.m), s = steelOf(x); if (!h) { first.set(x.m, { k: x.k, no: l.no, ...s }); continue; }
    if (h.k !== x.k || !agree(h, s)) { const o = out.get(x.m) || out.set(x.m, { m: x.m, lists: [h.no] }).get(x.m); if (!o.lists.includes(l.no)) o.lists.push(l.no); } else { h.fy ??= s.fy; h.name ||= s.name; }
  }
  return [...out.values()];
}
