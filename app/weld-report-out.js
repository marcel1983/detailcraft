/* SPDX-License-Identifier: Apache-2.0 */
/**
 * weld-report-out.js — the weld report (weld-report.js) as tables, as pages to print and as a workbook. No DOM. The pages are laid out by orep-pages.js and a table is written to a sheet by orep-out.js, as for own reports.
 *
 *   PARTS                                  what the report is made of: 'summary', 'filler', 'marks', 'phases', 'list', 'missing'
 *   reportTables(R, ctx, { parts }) → [T]  T as orep-pages.js reads it, with key and sub: the lines under its title       ctx { state, built, marks, dims, picked: how the things picked are called }
 *   reportPages(tables, { size, logo, values }) → { pages, warns }     size 'A4' | 'letter'; the pages are numbered through
 *   reportBook(tables, R, { size, lines }) → sheets for xlsx.js writeXlsx: numbers as numbers, totals as formulas, what to buy as a formula on the cell of its efficiency
 *   effText(R, state) → what efficiency was used and where it comes from, in words: at the head of the table, not under it
 */
import { t } from './i18n.js';
import { dimStyle, withUnits, headText, sizeText, LB } from './dim-style.js';
import { kindText, runsText } from './weld-list.js';
import { efficiencyOf, KSI } from './weld-filler.js';
import { phaseTitle } from './report.js';
import { pagesOf } from './orep-pages.js';
import { tableSheet } from './orep-out.js';

export const PARTS = Object.freeze(['summary', 'filler', 'marks', 'phases', 'list', 'missing']);
const HAND = 60;   // lines of welds put in by hand; the rest are counted
const inch = () => dimStyle().units === 'ftin', NONE = '\u2014';
export const percent = (v) => String(v) + ' %';

const W = (key, o = {}) => ({ key, num: false, ...o });
const M = (key, dec = 2) => W(key, { num: true, dec, sum: true, of: 'm' }), KG = (key, dec) => W(key, { num: true, dec, sum: true, of: 'kg' }), N = (key) => W(key, { num: true, dec: 0, sum: true, of: 'n' }), MM = (key) => W(key, { num: true, dec: null, of: 'mm' });
const scale = (of, v) => (of === 'm' ? v / 1000 / (inch() ? 0.3048 : 1) : of === 'kg' ? v * (inch() ? LB : 1) : of === 'mm' && inch() ? v / 25.4 : v);
/** A size as it is read: to a hundredth, or in inches. The workbook has all of it. */
const mmText = (v) => sizeText(inch() ? v : Math.round(v * 100) / 100);
/** A cell: text as it is; a number of the model { v, more } (more: some of what is in it is not worked out). */
const cell = (c, x) => (x === null || x === undefined ? { s: '', raw: null } : typeof x === 'string' ? { s: x, raw: null } : typeof x === 'number' ? cell(c, { v: x }) : x.v === null ? { s: NONE, raw: null } : { s: (c.of === 'mm' ? mmText(x.v) : scale(c.of, x.v).toFixed(c.dec ?? 0)) + (x.more ? ' *' : ''), raw: scale(c.of, x.v) });
const cut = (s) => ({ v: s.kg || !s.none.n ? s.kg : null, more: s.none.n > 0 });

/** table(key, title, sub, columns, lines) → T. lines: { group } | { row: [...] } | { sub: text, row } | { total: text, row } */
function table(key, title, sub, cols, lines, notes = []) {
  const items = lines.map((l) => {
    if (l.group !== undefined) return { k: 'group', level: 0, text: l.group };
    const q = cols.map((c, i) => cell(c, l.row[i])); return { k: l.sub !== undefined ? 'sub' : l.total !== undefined ? 'total' : 'row', level: 0, text: l.sub ?? l.total ?? '', at: 0, cells: q.map((x) => x.s), raws: q.map((x) => x.raw) };
  });
  return { key, title, sub, notes, items, count: lines.length, cols: cols.map((c) => { const h = t('wrep.c.' + c.key); return { f: 'x', type: c.num ? 'q' : 's', head: headText(h), xhead: headText(h).replace('(ft-in)', '(in)'), num: c.num, al: c.num ? 'r' : 'l', w: null, dec: c.of === 'mm' ? (inch() ? 4 : null) : c.dec, sum: !!c.sum }; }) };
}

export function effText(R, state) {
  const p = efficiencyOf(state, ''), own = R.fillers.filter((f) => f.from === 'filler');
  return [t(p.from === 'project' ? 'wrep.eff.project' : 'wrep.eff.typical', { v: percent(p.v) }), ...(own.length ? [t('wrep.eff.own', { list: own.map((f) => f.name + ', ' + percent(f.eff)).join('; ') })] : [])];
}
export function filterText(R, { state, picked = '' }) {
  const f = R.filter, l = []; if (f.phase !== null) { const p = (state.phases || []).find((q) => q.n === f.phase); l.push(phaseTitle({ n: f.phase, name: p?.name || '' })); }
  if (f.mark) l.push(t('wrep.f.mark', { mark: f.mark })); if (f.refs) l.push(t('wrep.f.picked', { what: picked || String(f.refs.length) })); if (f.place) l.push(t(f.place === 'shop' ? 'wrep.f.shop' : 'wrep.f.site'));
  return t('wrep.taken', { what: l.length ? l.join('; ') : t('wrep.f.all') });
}
const placeText = (p) => t('hweld.where.' + p), fillerText = (s) => s || t('weld.not-set');
const sizeSaid = (r) => (r.sizes.includes('/') ? r.sizes.split('/').map((v) => mmText(Number(v))).join(' / ') : r.dim === null ? t('wrep.no-size') : { v: r.dim }), ofText = (r) => (r.of ? t('weld.of.' + r.of) : '');
/** The kind in words, with how many plugs or slots its welds are. */
const kindSaid = (kind, list) => { const n = list.reduce((s, r) => s + (r.plugs || 0), 0); return n ? t('wrep.plugs', { kind: kindText(kind), n }) : kindText(kind); };
const some = (l, n = 24) => l.slice(0, n).join(', ') + (l.length > n ? ' ' + t('wrep.more', { n: l.length - n }) : '');

export function reportTables(R, ctx, { parts = PARTS } = {}) {
  return withUnits(ctx.dims, () => {
    const { state } = ctx, taken = filterText(R, ctx), dec = R.total.kg < 10 ? 3 : 2, out = [], on = (k) => parts.includes(k);
    const metal = [t('wrep.note.metal'), ...(R.total.none.n ? [t('wrep.note.none', { n: R.total.none.n, l: scale('m', R.total.none.mm).toFixed(2), u: inch() ? 'ft' : 'm' })] : [])];
    if (R.list.some((r, i) => i && r.weld === R.list[i - 1].weld)) metal.push(t('wrep.note.two'));
    if (on('summary')) {
      const lines = []; for (const p of R.summary) { lines.push({ group: placeText(p.place) }); for (const r of p.rows) lines.push({ row: [kindSaid(r.kind, r.list), sizeSaid(r), ofText(r), fillerText(r.filler), r.n, r.mm, cut(r)] }); lines.push({ sub: t('wrep.sum', { what: placeText(p.place) }), row: ['', '', '', '', p.n, p.mm, cut(p)] }); }
      lines.push({ total: t('rep.total'), row: ['', '', '', '', R.total.n, R.total.mm, cut(R.total)] });
      out.push(table('summary', t('wrep.t.summary'), [taken], [W('kind'), MM('size'), W('of'), W('filler'), N('n'), M('m'), KG('kg', dec)], lines, metal));
    }
    if (on('filler')) {
      const lines = R.fillers.map((f) => ({ row: [fillerText(f.name), f.process ? t('weld.proc.' + f.process.toLowerCase()) : '', f.spec, f.n, f.mm, cut(f), { v: f.eff }, t('wrep.from.' + f.from), { v: f.none.n && !f.kg ? null : f.buy, more: f.none.n > 0 }] })), buy = R.fillers.reduce((s, f) => s + f.buy, 0);
      lines.push({ total: t('rep.total'), row: ['', '', '', R.total.n, R.total.mm, cut(R.total), null, '', { v: R.total.none.n && !buy ? null : buy, more: R.total.none.n > 0 }] }); const p = efficiencyOf(state, '').v;
      out.push(table('filler', t('wrep.t.filler'), [taken, ...effText(R, state), t('wrep.eff.means', { v: String(p), u: inch() ? 'lb' : 'kg', rest: String(Math.round((100 - p) * 10) / 10) })], [W('filler'), W('process'), W('spec'), N('n'), M('m'), KG('kg', dec), W('eff', { num: true, dec: R.fillers.some((f) => f.eff % 1) ? 1 : 0, of: '%' }), W('from'), KG('buy', dec)], lines, metal));
    }
    if (on('marks')) {
      const lines = [], one = (r, k) => (r.one ? (k === 'kg' && r.none.n && !r.kg ? { v: null } : { v: r.one[k], more: k === 'kg' && r.none.n > 0 }) : t('wrep.differ'));
      for (const g of R.marks) {
        lines.push({ group: t('wrep.mark', { mark: g.mark || t('wrep.no-mark'), n: g.pieces, profile: g.main }) }); for (const r of g.rows) lines.push({ row: [placeText(r.place), kindSaid(r.kind, r.list), sizeSaid(r), ofText(r), fillerText(r.filler), one(r, 'mm'), r.mm, one(r, 'kg'), cut(r)] });
        lines.push({ sub: t('wrep.sum', { what: g.mark || t('wrep.no-mark') }), row: ['', '', '', '', '', one(g, 'mm'), g.mm, one(g, 'kg'), cut(g)] });
      }
      lines.push({ total: t('rep.total'), row: ['', '', '', '', '', null, R.total.mm, null, cut(R.total)] }); const each = (c) => ({ ...c, sum: false });
      out.push(table('marks', t('wrep.t.marks'), [taken], [W('place'), W('kind'), MM('size'), W('of'), W('filler'), each(M('m1')), M('mall'), each(KG('kg1', dec)), KG('kgall', dec)], lines, [...metal, t('wrep.note.marks')]));
    }
    if (on('phases')) {
      const lines = R.phases.map((p) => ({ row: [phaseTitle({ n: p.phase, name: p.name }), p.shop.mm, cut(p.shop), p.field.mm, cut(p.field), p.mm, cut(p)] })), all = (k) => R.list.filter((r) => r.place === k).reduce((s, r) => { s.mm += r.length; if (r.kg === null) s.none.n++; else s.kg += r.kg; return s; }, { mm: 0, kg: 0, none: { n: 0 } }), a = all('shop'), b = all('field');
      lines.push({ total: t('rep.total'), row: ['', a.mm, cut(a), b.mm, cut(b), R.total.mm, cut(R.total)] });
      out.push(table('phases', t('wrep.t.phases'), [taken], [W('phase'), M('m-shop'), KG('kg-shop', dec), M('m-site'), KG('kg-site', dec), M('m'), KG('kg', dec)], lines, metal));
    }
    if (on('list')) {
      const lines = R.list.map((r) => ({ row: [r.mark, r.parts, kindSaid(r.kind, [r]), sizeSaid(r), ofText(r), r.thin, r.thick, runsText(r.runs), r.length, placeText(r.place), String(r.phase), fillerText(r.filler), r.process, r.kg === null ? { v: null } : r.kg] }));
      lines.push({ total: t('rep.total'), row: ['', '', '', '', '', null, null, '', R.total.mm, '', '', '', '', cut(R.total)] });
      out.push(table('list', t('wrep.t.list'), [taken], [W('mark'), W('parts'), W('kind'), MM('size'), W('of'), MM('thin'), MM('thick'), W('runs'), M('m', 3), W('place'), W('ph'), W('filler'), W('process'), KG('kg', 3)], lines, [...metal, t('wrep.note.list')]));
    }
    if (on('missing')) {
      const X = R.missing, lines = [], sum = (l) => l.reduce((s, r) => s + r.length, 0), marksOf = (l) => some([...new Set(l.map((r) => r.mark || t('wrep.no-mark')))]);
      for (const k of ['size', 'filler', 'metal']) if (X[k].length) lines.push({ row: [t('wrep.miss.' + k), X[k].length, sum(X[k]), marksOf(X[k])] });
      for (const k of ['apart', 'into', 'shape']) if (R.touch[k].length) lines.push({ row: [t('weld.touch.' + k), R.touch[k].length, sum(R.touch[k]), some(R.touch[k].map((r) => (r.mark ? r.mark + ': ' : '') + r.parts))] });
      for (const w of R.hand.slice(0, HAND)) lines.push({ row: [w.text, 1, null, some(w.marks)] }); if (R.hand.length > HAND) lines.push({ row: [t('wrep.hand.more'), R.hand.length - HAND, null, ''] });
      const parts = (l) => some([...new Set(l.map((p) => (p.asm ? p.asm + ': ' : '') + (p.mark || p.id)))]), bolted = X.bare.filter((p) => p.holes), bare = X.bare.filter((p) => !p.holes);
      if (bare.length) lines.push({ row: [t('wrep.miss.bare'), bare.length, null, parts(bare)] }); if (bolted.length) lines.push({ row: [t('wrep.miss.bolted'), bolted.length, null, parts(bolted)] });
      if (X.spots) lines.push({ row: [t('wrep.miss.spots'), X.spots, null, ''] });
      for (const w of R.told) lines.push({ row: [toldText(w), w.n, null, some(w.marks)] });
      if (R.unread.n) lines.push({ row: [t('wrep.unread', { list: R.unread.fillers.join(', ') }), R.unread.n, null, ''] });
      if (!lines.length) lines.push({ row: [t('wrep.miss.nothing'), null, null, ''] });
      out.push(table('missing', t('wrep.t.missing'), [taken], [W('what'), { ...N('count'), sum: false }, { ...M('m'), sum: false }, W('where')], lines, [t('wrep.note.checks')]));
    }
    return out;
  });
}
/** A warning in words (weld-filler.js fillerWarnings). */
export function toldText(w) {
  const s = (v) => String(Math.round(v)) + ' MPa (' + Math.round(v / KSI) + ' ksi)';
  return w.code === 'fexx' ? t('wfill.warn.fexx', { name: w.filler, a: s(w.a), b: s(w.b) }) : w.code === 'low' ? t('wfill.warn.low', { name: w.filler }) : t('wfill.warn.' + w.code, { name: w.filler, a: String(w.a), b: String(w.b) });
}

export function reportPages(tables, { size = 'A4', logo = null, values = {} } = {}) {
  const fmt = { page: { size, up: false }, head: { left: '{company}\n' + t('wrep.title') }, foot: { left: '{model}', right: '' } }, warns = [];
  const pages = tables.flatMap((T) => { const P = pagesOf(T, fmt, { logo, values }); warns.push(...P.warns); return P.pages; });
  pages.forEach((p, i) => p.items.push({ k: 'text', x: p.w - 12, y: 9, s: (i + 1) + ' / ' + pages.length, h: 2.2, align: 'right', rot: 0, bold: false }));
  return { pages, warns, cut: pages.length > 1000 };
}

const PAPER = { A4: 9, letter: 1 };
export function reportBook(tables, R, { state, size = 'A4', lines = [] }) {
  return tables.map((T) => {
    const e = efficiencyOf(state, ''), more = T.key === 'filler' ? [t('wrep.x.eff')] : [], sheet = tableSheet({ ...T, title: T.title }, {}, { lines: [...lines, ...T.sub, ...more], land: true, paper: PAPER[size], foot: { left: T.title, right: '{page} / {pages}' } });
    if (T.key === 'filler') {   // the efficiency stands in one cell; each filler's line takes it from there, or has its own
      const at = 1 + lines.length + T.sub.length, top = sheet.freeze; sheet.rows[at] = [more[0], { v: e.v / 100, fmt: '0.0%', bold: true }];
      R.fillers.forEach((f, i) => { const r = sheet.rows[top + i], n = top + i + 1; r[6] = f.from === 'filler' ? { v: f.eff / 100, fmt: '0.0%' } : { v: e.v / 100, f: '$B$' + (at + 1), fmt: '0.0%' }; if (typeof T.items[i].raws[8] === 'number') r[8] = { v: T.items[i].raws[8], f: 'F' + n + '/G' + n, fmt: '0.00' }; });
    }
    return sheet;
  });
}
