/* SPDX-License-Identifier: Apache-2.0 */
/**
 * pnest-list.js — the lists of a nesting: its sheets, what lies on each in cutting order, the plate to buy, what found no place, and its weight beside the bill of materials. No DOM.
 *   sheetsTable(nest) · buyTable(nest) · piecesTable(nest, sheet, plan) · outTable(nest) · weightTable(ctx, nest) → { rows (the head first), numeric }
 *   allTables(ctx, nest) → [[title, rows, numeric, tab name]] for a workbook or CSV        sheetName(nest, i) → 'N1-03'        sizeOf(sheet) · whyText(nest, q) · steelOf(g)
 */
import { t } from './i18n.js';
import { sizeText, weightText, weightUnit } from './dim-style.js';
import { numbers, useOf, sheetKg } from './pnest-job.js';
import { cutPlan, markOf } from './pnest-order.js';
import { boxOf } from './pnest-geo.js';

export const mm = (v) => sizeText(Math.round(v * 10) / 10), pc = (v) => (v * 100).toFixed(1);
export const sheetName = (nest, i) => nest.name + '-' + String(i + 1).padStart(2, '0');
export const sizeOf = (s) => mm(s.L) + ' x ' + mm(s.W) + (s.out ? ' ' + t('pnest.shaped') : '');
export const steelOf = (g) => 't ' + mm(g.t) + (g.mat ? ' ' + g.mat : '');
export const sourceOf = (s) => t(s.buy ? 'pnest.src.buy' : s.rest ? 'pnest.src.rest' : 'pnest.src.have') + (s.name ? ' ' + s.name : '');
const kg = (v) => weightText(v, 1), head = (l) => l.map((k) => t('pnest.col.' + k, { u: weightUnit() }));
export function whyText(nest, q) { const s = nest.shapes[q.k], max = q.max || [0, 0]; return t('pnest.why.' + q.why, { t: mm(s.t), mat: s.mat || '–', L: mm(q.L || 0), W: mm(q.W || 0), a: mm(max[0]), b: mm(max[1]) }) + (q.at?.length ? ' ' + t('pnest.why.splice', { at: q.at.map(mm).join(', '), n: q.at.length + 1 }) : ''); }
/** What a person must know of the plates that are rolled, twisted (shell.js) or bent, on some sheets: [sentence], none without them. */
export function formedSay(shapes) {
  const marks = (...k) => [...new Set(shapes.filter((q) => k.some((x) => q[x])).map((q) => q.m))].join(', '), f = marks('f', 'b'), ap = marks('ap');
  return [...(f ? [t('pnest.formed', { list: f })] : []), ...(ap ? [t('pnest.approx', { list: ap })] : [])];
}
/** The marks laid out in pieces that are to be spliced. */
export const splicedIn = (nest) => [...new Set(nest.sheets.flatMap((s) => s.items.map((q) => nest.shapes[q.k]).filter((s1) => s1.sp).map((s1) => s1.m)))];
export function sheetsTable(nest) { return { rows: [head(['sheet', 't', 'mat', 'size', 'from', 'pieces', 'use', 'kg', 'left', 'state']), ...nest.sheets.map((s, i) => [sheetName(nest, i), mm(s.t), s.mat, sizeOf(s), sourceOf(s), s.items.length, pc(useOf(nest, s)), kg(sheetKg(s)), (s.left || []).map((r) => r.name).join(', '), s.cut ? t('pnest.cut.on', { d: s.cut.d || '' }).trim() : ''])], numeric: [1, 5, 6, 7] }; }
export function buyTable(nest) {
  const by = new Map(); for (const s of nest.sheets) if (s.buy) { const k = [s.t, s.mat, sizeOf(s), s.price || ''].join('|'), r = by.get(k) || by.set(k, { s, n: 0 }).get(k); r.n++; } const list = [...by.values()], priced = list.some((r) => r.s.price);
  return { rows: [head(['t', 'mat', 'size', 'qty', 'kg', ...(priced ? ['price', 'sum'] : [])]), ...list.map(({ s, n }) => [mm(s.t), s.mat, sizeOf(s), n, kg(n * sheetKg(s)), ...(priced ? [s.price ? s.price.toFixed(2) : '', s.price ? (n * s.price).toFixed(2) : ''] : [])])], numeric: [0, 3, 4, 5, 6].slice(0, priced ? 5 : 3) };
}
export function piecesTable(nest, sheet, plan = cutPlan(nest, sheet)) { return { rows: [head(['no', 'mark', 'l', 'w', 'x', 'y', 'turn', 'kgeach', 'holes']), ...plan.pieces.map((i, n) => { const q = sheet.items[i], s = nest.shapes[q.k], b = boxOf(s), r = boxOf(s, q.a || 0); return [n + 1, markOf(s), mm(b.x1 - b.x0), mm(b.y1 - b.y0), mm(q.x + r.x0), mm(q.y + r.y0), String(Math.round((q.a || 0) * 10) / 10), kg(s.kg), (s.h || []).length || '']; })], numeric: [0, 2, 3, 4, 5, 6, 7, 8] }; }
export function outTable(nest) { return { rows: [head(['mark', 'qty', 't', 'mat', 'why']), ...nest.out.map((q) => { const s = nest.shapes[q.k]; return [markOf(s), q.ids.length, mm(s.t), s.mat, whyText(nest, q)]; })], numeric: [1, 2] }; }
/** By thickness and steel: the plate the bill of materials has, what is on the sheets, and what the sheets weigh. */
export function weightTable(ctx, nest) {
  const N = numbers(nest), rows = N.groups.map((g) => { const on = nest.sheets.filter((s) => s.t === g.t && s.mat === g.mat), ids = new Set(on.flatMap((s) => s.items.map((q) => q.id))), bom = [...ids].reduce((n, id) => n + (ctx.built.byId.get(id)?.weight || 0), 0); return { g, bom }; }), row = (a, b, g, bom) => [a, b, g.sheets, g.pieces, kg(bom), kg(g.partKg), kg(g.sheetKg), pc(g.use), kg(g.leftKg), kg(g.scrapKg)];
  return { rows: [head(['t', 'mat', 'sheets', 'pieces', 'kgbom', 'kgpart', 'kg', 'use', 'kgleft', 'kgscrap']), ...rows.map(({ g, bom }) => row(mm(g.t), g.mat, g, bom)), row(t('pnest.sum'), '', N.all, rows.reduce((n, r) => n + r.bom, 0))], numeric: [2, 3, 4, 5, 6, 7, 8, 9], bold: true };
}
export function allTables(ctx, nest) {
  const S = sheetsTable(nest), W = weightTable(ctx, nest), B = buyTable(nest), O = outTable(nest), P = nest.sheets.map((s, i) => piecesTable(nest, s).rows.map((r, k) => [k ? sheetName(nest, i) : t('pnest.col.sheet'), ...r])), all = P.length ? [P[0][0], ...P.flatMap((r) => r.slice(1))] : [];
  return [[t('pnest.t.sheets') + ' ' + nest.name, S.rows, S.numeric, t('pnest.t.sheets')], [t('pnest.t.weight'), W.rows, W.numeric, t('pnest.t.weight')], ...(B.rows.length > 1 ? [[t('pnest.t.buy'), B.rows, B.numeric, t('pnest.t.buy')]] : []), ...(all.length ? [[t('pnest.t.pieces'), all, [1, 3, 4, 5, 6, 7, 8, 9], t('pnest.t.pieces')]] : []), ...(O.rows.length > 1 ? [[t('pnest.t.out'), O.rows, O.numeric, t('pnest.t.out')]] : [])];
}
