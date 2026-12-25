/* SPDX-License-Identifier: Apache-2.0 */
/**
 * bar-cutting-out.js — the cutting plan of bars (bar-cutting.js) as tables, as a CSV file and as pages to print. No DOM.
 *
 *   cutTables(plan, { naming }) → { sum, buy, cuts, rests }       rows of cells, the head first. sum: one line for each size and steel, the total last · buy: a line for each length to buy · cuts: how the bars
 *                                                      are cut, equal ones together · rests: what is worth keeping ([] when nothing is)
 *   cutCsv(plan, o, heads) → text                      all of them, `heads` (what the plan is for, its lengths, its warnings) first
 *   cutPages(plan, o) → [page]                         o = { naming, title, heads: [text], model, date, paper }; laid out by orep-pages.js
 *   sayLong(plan) → '#6: 6B1, 6B2; #8: 8F1'            bars longer than every length sold, by size
 */
import { t } from './i18n.js';
import { barLabel } from './rebar.js';
import { sectionsCsv } from './csv.js';
import { pagesOf } from './orep-pages.js';

const m = (mm) => (mm / 1000).toFixed(2), pc = (v) => (v * 100).toFixed(1), num = (v) => String(Math.round(v * 10) / 10), steel = (g) => g || t('bar2.list.no-steel');
const col = (list) => list.map((k) => t('bar2.cut.col.' + k)), sizeOf = (g, naming) => barLabel(g.bar, naming) + ' ' + steel(g.grade);
export const NUMERIC = { sum: [2, 4, 5, 6, 7, 8], buy: [2, 3, 4, 5], cuts: [1, 2, 4], rests: [1, 2] };
const sayCuts = (p) => p.cuts.map((c) => c.n + ' × ' + c.mark + ' (' + num(c.length) + ')').join(' + ');

export function cutTables({ groups, totals: T }, { naming = 'imperial' } = {}) {
  const has = groups.filter((g) => g.bars);
  const sum = [col(['size', 'steel', 'pieces', 'buy', 'bought', 'kg', 'used', 'kept', 'waste']), ...has.map((g) => [barLabel(g.bar, naming), steel(g.grade), String(g.pieces), g.stock.map(([l, n]) => n + ' × ' + num(l)).join(' + '), m(g.bought), g.kg.toFixed(1), m(g.used), m(g.kept), pc(g.waste)]),
    [t('rebar.total'), '', String(T.pieces), t('bar2.cut.bars', { n: T.bars }), m(T.bought), T.kg.toFixed(1), m(T.used), m(T.kept), pc(T.waste)]];
  const buy = [col(['size', 'steel', 'stock', 'bars', 'bought', 'kg']), ...has.flatMap((g) => g.stock.map(([l, n]) => [barLabel(g.bar, naming), steel(g.grade), num(l), String(n), m(l * n), (l * n / 1000 * g.mass).toFixed(1)])), [t('rebar.total'), '', '', String(T.bars), m(T.bought), T.kg.toFixed(1)]];
  const cuts = [col(['size', 'bars', 'stock', 'cuts', 'rest', 'keep']), ...has.flatMap((g) => g.patterns.map((p) => [sizeOf(g, naming), String(p.n), num(p.stock), sayCuts(p), num(p.rest), p.rest ? t(p.keep ? 'bar2.cut.keep' : 'bar2.cut.scrap') : '']))];
  const kept = has.flatMap((g) => g.rests.map(([l, n]) => [sizeOf(g, naming), num(l), String(n)]));
  return { sum, buy, cuts, rests: kept.length ? [col(['size', 'length', 'bars']), ...kept] : [] };
}
export const sayLong = ({ groups }, naming = 'imperial') => groups.filter((g) => g.tooLong.length).map((g) => barLabel(g.bar, naming) + ': ' + g.tooLong.join(', ')).join('; ');

export function cutCsv(plan, o, heads) {
  const T = cutTables(plan, o);
  return sectionsCsv([[o.title, heads.map((s) => [s])], [t('bar2.cut.t.sum'), T.sum], [t('bar2.cut.t.buy'), T.buy], [t('bar2.cut.t.cuts'), T.cuts], ...(T.rests.length ? [[t('bar2.cut.t.rests'), T.rests]] : [])]);
}
/** A table of cells as orep-pages.js reads one; the last line is a total when `total`. by: the first column stands over its lines instead of beside each. */
export function pageTable(title, [head, ...body], numeric, { total = false, by = false, notes = [] } = {}) {
  const from = by ? 1 : 0, nums = new Set(numeric), items = []; let group = null;
  body.forEach((r, i) => {
    if (by && r[0] !== group) { group = r[0]; items.push({ k: 'group', text: group, level: 0 }); }
    items.push(total && i === body.length - 1 ? { k: 'total', cells: r.map((c, j) => (j ? c : '')).slice(from), text: r[0], at: 0 } : { k: 'row', cells: r.slice(from) });
  });
  return { title, cols: head.slice(from).map((h, i) => ({ head: h, f: 'x', num: nums.has(i + from), al: nums.has(i + from) ? 'r' : 'l', w: null })), items, notes };
}
/** Several tables one after another, the pages numbered through. */
export function tablePages(tables, { model = '', date = '', paper = 'A3', up = true } = {}) {
  const fmt = { page: { size: /^ANSI/.test(paper) ? 'letter' : 'A4', up }, head: { logo: false, left: '{model}', right: '{date}' }, foot: { left: '{title}', right: '' } };
  const pages = tables.flatMap((T) => pagesOf(T, fmt, { paper, values: { model, date } }).pages);
  pages.forEach((p, i) => p.items.push({ k: 'text', x: p.w - 12, y: 9, s: (i + 1) + ' / ' + pages.length, h: 2.2, align: 'right', rot: 0, bold: false }));
  return pages;
}
export function cutPages(plan, o) {
  const T = cutTables(plan, o), sub = (k) => o.title + ': ' + t('bar2.cut.t.' + k).toLowerCase();
  return tablePages([pageTable(o.title, T.sum, NUMERIC.sum, { total: true, notes: o.heads }), pageTable(sub('buy'), T.buy, NUMERIC.buy, { total: true }), pageTable(sub('cuts'), T.cuts, NUMERIC.cuts, { by: true }), ...(T.rests.length ? [pageTable(sub('rests'), T.rests, NUMERIC.rests, { by: true })] : [])], o);
}
