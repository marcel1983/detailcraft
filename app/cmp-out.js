/* SPDX-License-Identifier: Apache-2.0 */
/**
 * cmp-out.js — a comparison of two versions as tables: the workbook, the CSV and the pages of the PDF. No DOM.
 *
 *   compareTables(C, { rows }) → [{ key, name, rows: [[…]], numeric: [columns] }]     C = { R, W (cmp-words.js mountWords), again (cmp-shop.js reissue), issued (sinceIssue), from, to, made (cmp-made.js madeGroups) and madeState, the state it is of }
 *   compareSheets(tables) → for xlsx.js writeXlsx        compareCsv(tables) → text       comparePages(tables, { title, paper, date, foot }) → for pdf.js toPdf
 */
import { t } from './i18n.js';
import { sectionsCsv } from './csv.js';
import { textWidth } from './pdf.js';
import { weightText, weightUnit } from './dim-style.js';
import { sayMark, sayWay, sayLeft } from './cmp-words.js';
import { sayMade, isOff } from './cmp-made.js';

const kg = (v) => Number(weightText(v)), diff = (v) => { const x = kg(Math.abs(v)); return v < 0 ? -x + 0 : x; };
export const issueState = (r) => t('cmp.i.' + r.state), sheetState = (s) => t('cmp.a.' + s.state);
export const issuedRev = (s) => (s.rev ? t('cmp.rev', { rev: s.rev, date: s.date }) : '');

export function summaryRows(C) {
  const { R, again, issued } = C, c = R?.counts, out = [[t('cmp.x.from'), C.from], [t('cmp.x.to'), C.to]]; if (R) { for (const k of ['added', 'gone', 'changed']) out.push([t('cmp.n.' + k), c[k]]); for (const k of ['shop', 'asm', 'erect', 'weight']) out.push([t('cmp.n.' + k), c[k]]); if (c.mark) out.push([t('cmp.n.mark'), c.mark]); if (C.made?.size) out.push([t('cmp.n.made'), [...C.made.values()].filter(isOff).length]); out.push([t('cmp.w.from', { unit: weightUnit() }), kg(R.weight.a)], [t('cmp.w.to', { unit: weightUnit() }), kg(R.weight.b)], [t('cmp.w.diff', { unit: weightUnit() }), diff(R.weight.b - R.weight.a)]); }
  if (again) { const n = (k, not = false) => again.sheets.filter((s) => k.includes(s.state) !== not).length; out.push([t('cmp.n.sheets'), n(['gone'], true)], [t('cmp.n.sheets-gone'), n(['gone'])], [t('cmp.n.nc'), again.nc.filter((x) => x.state !== 'gone').length]); } if (issued?.length) out.push([t('cmp.n.issued'), issued.filter((x) => x.state === 'changed' || x.state === 'gone').length + ' / ' + issued.length]); return out;
}
export const changeRows = (C, rows) => rows.map((r) => [C.W.group(r.group), C.W.state(r), C.W.title(r), C.W.place(r), C.W.changes(r).join('\n'), C.W.effects(r).filter((x) => x !== C.W.kgText(r.kg, true)).join(', '), r.weight ? diff(r.kg) : '', C.W.how(r), ...(C.made?.size ? [C.made.has(r.group) ? sayMade(C.made.get(r.group), C.madeState) : ''] : [])]);
export function compareTables(C, { rows = null } = {}) {
  const { R, again, issued } = C, out = [], add = (key, body, numeric = []) => { if (body.length > 1) out.push({ key, name: t('cmp.x.' + key), rows: body, numeric }); }, u = weightUnit();
  const notes = R ? [...sayWay(R), sayLeft(), ...(again?.sheets.some((s) => s.kind === 'plan' || s.kind === 'elevation') ? [t('cmp.again.plans')] : [])] : [t('cmp.issued.note')]; out.push({ key: 'summary', name: t('cmp.x.summary'), rows: [[t('cmp.x.what'), t('cmp.x.value')], ...summaryRows(C)], numeric: [], notes });
  if (R) { const L = (rows || R.rows).filter((r) => !r.only); add('changes', [['group', 'state', 'piece', 'place', 'change', 'effect', 'kg', 'how', ...(C.made?.size ? ['made'] : [])].map((k) => t('cmp.col.' + k, { unit: u })), ...changeRows(C, L)], [6]); }
  if (again) { add('sheets', [['sheet', 'why', 'pieces', 'issued'].map((k) => t('cmp.col.' + k)), ...again.sheets.map((s) => [C.W.sheet(s), sheetState(s), s.n || '', issuedRev(s)])], [2]); add('nc', [['mark', 'why', 'pieces'].map((k) => t('cmp.col.' + k)), ...again.nc.map((m) => [m.mark || m.was, sayMark(m), m.nb])], [2]); add('marks', [['mark', 'why'].map((k) => t('cmp.col.' + k)), ...again.marks.map((m) => [m.mark || m.was, sayMark(m)])]); add('lists', [[t('cmp.col.list')], ...again.lists.map((k) => [t('cmp.li.' + k)])]); }
  if (issued?.length) add('issued', [['sheet', 'rev', 'date', 'why', 'pieces', 'which', 'lost', 'which-lost'].map((k) => t('cmp.col.' + k)), ...issued.map((x) => [x.number || x.sheet, x.rev, x.date, issueState(x), x.ids.length || '', (x.which || []).join(', '), x.lost.length || '', (x.whichLost || []).join(', ')])], [4, 6]);
  if (R) add('weight', [['section', 'material', 'before', 'now', 'kg-before', 'kg-now', 'diff'].map((k) => t('cmp.col.' + k, { unit: u })), ...R.weight.rows.map((w) => [w.name, w.material, w.na, w.nb, kg(w.a), kg(w.b), diff(w.b - w.a)]), [t('cmp.total'), '', R.weight.rows.reduce((s, w) => s + w.na, 0), R.weight.rows.reduce((s, w) => s + w.nb, 0), kg(R.weight.a), kg(R.weight.b), diff(R.weight.b - R.weight.a)]], [2, 3, 4, 5, 6]);
  return out;
}
export const compareSheets = (tables) => tables.map((T) => ({ name: T.name, rows: [...T.rows, ...(T.notes ? [[], ...T.notes.map((n) => [n])] : [])], head: 1 }));
export const compareCsv = (tables) => sectionsCsv(tables.map((T) => [T.name, [...T.rows.map((r) => r.map((c) => (typeof c === 'string' ? c.replace(/\n/g, '; ') : c))), ...(T.notes || []).map((n) => [n])]]));

/** Texts in lines no wider than w; a word that is too long is cut. */
export function wrap(s, w, h) {
  const out = [], fits = (x) => textWidth(x, h) <= w; for (const para of String(s).split('\n')) { let l = ''; for (let q of para.split(/\s+/)) { while (!fits(q) && q.length > 1) { let n = q.length; while (n > 1 && !fits(q.slice(0, n))) n--; if (l) { out.push(l); l = ''; } out.push(q.slice(0, n)); q = q.slice(n); } if (l && !fits(l + ' ' + q)) { out.push(l); l = q; } else l = l ? l + ' ' + q : q; } out.push(l); } return out;
}
export function comparePages(tables, { title = '', paper = 'A4', date = '', model = '' } = {}) {
  const [W, H] = /^ANSI|^ARCH/i.test(paper) ? [279.4, 215.9] : [297, 210], M = 12, h = 2.5, line = 3.7, pages = []; let pg, y;
  const text = (s, x, size, o = {}) => pg.items.push({ k: 'text', x, y, s: String(s).replace(/\u2192/g, '->').replace(/\u2212/g, '-'), h: size, align: 'left', rot: 0, bold: false, ...o }), rule = (yy, w = 0.13) => pg.items.push({ k: 'path', pts: [[M, yy], [W - M, yy]], closed: false, w, dash: null, fill: false });
  const page = () => { pg = { w: W, h: H, items: [] }; pages.push(pg); y = H - M - 3; text(title, M, 3.8, { bold: true }); text([model, date].filter(Boolean).join('   '), W - M, 2.8, { align: 'right' }); y -= 3; rule(y, 0.35); y -= 7; }; page();
  for (const T of tables) {
    const n = T.rows[0].length, num = new Set(T.numeric), room = W - 2 * M, want = T.rows[0].map((_, c) => Math.min(T.key === 'changes' && c === 4 ? 110 : 62, Math.max(...T.rows.slice(0, 400).map((r, i) => Math.max(...String(r[c] ?? '').split('\n').map((s) => textWidth(s, h, i === 0))))) + 3)), all = want.reduce((a, b) => a + b, 0);
    let ws = want; if (all > room) { const least = want.map((w) => Math.min(w, 17)), spare = room - least.reduce((a, b) => a + b, 0), over = want.map((w, i) => w - least[i]), sum = over.reduce((a, b) => a + b, 0); ws = least.map((w, i) => w + over[i] / sum * spare); } const xs = []; let x = M; for (const w of ws) { xs.push(x); x += w; }
    const cells = (r, bold) => r.map((c, i) => wrap(c ?? '', ws[i] - 2.5, bold ? h * 1.06 : h)), draw = (L, bold) => { const top = y, k = Math.max(...L.map((l) => l.length)); L.forEach((l, i) => l.forEach((s, j) => { y = top - j * line; text(s, num.has(i) && n > 1 ? xs[i] + ws[i] - 2.5 : xs[i], h, { bold, align: num.has(i) ? 'right' : 'left' }); })); y = top - k * line - 0.6; }, head = (more) => { if (y < M + 26) page(); text(T.name + (more ? ' ' + t('cmp.rep.more') : ''), M, 3.2, { bold: true }); y -= 5.2; draw(cells(T.rows[0], true), true); rule(y + line - 0.9, 0.25); y -= 0.8; };
    head(false); for (const r of T.rows.slice(1)) { let L = cells(r, r[0] === t('cmp.total')); for (;;) { const fit = Math.floor((y - M - 6) / line), k = Math.max(...L.map((l) => l.length)); if (k <= fit) { draw(L, r[0] === t('cmp.total')); rule(y + line - 0.6, 0.05); break; } if (k > 40 && fit > 6) { draw(L.map((l) => l.slice(0, fit - 1)), false); L = L.map((l) => l.slice(fit - 1)); } page(); head(true); } }
    y -= 4; for (const s of T.notes || []) for (const l of wrap(s, room, h)) { if (y < M + 8) page(); text(l, M, h); y -= line; } if (T.notes) y -= 4;
  }
  pages.forEach((p, i) => p.items.push({ k: 'text', x: W - M, y: M - 5, s: t('cmp.rep.page', { n: i + 1, all: pages.length }), h: 2.4, align: 'right', rot: 0, bold: false })); return pages;
}
