/* SPDX-License-Identifier: Apache-2.0 */
/**
 * weld-report-ui.js — the window of the weld report (weld-report.js, weld-report-out.js): which welds, what it includes, the paper and the efficiency at the left, the tables at the right, and the PDF and the Excel file of
 * exactly those. mountWeldReport(ctx) → { open() }      ctx: { ST, print, edit, download, safeName, selected(), filler (weld-filler-ui.js), describe(ref) }
 */
import { el } from './ui-util.js';
import { t as tr } from './i18n.js';
import { localDay } from './numtext.js';
import { toPdf } from './pdf.js';
import { writeXlsx } from './xlsx.js';
import { withUnits, weightText, weightUnit, metersText, dimStyle } from './dim-style.js';
import { phaseTitle } from './report.js';
import { headOf } from './orep-rec.js';
import { fillLines } from './orep-pages.js';
import { weldReport } from './weld-report.js';
import { PARTS, reportTables, reportPages, reportBook } from './weld-report-out.js';

const SHOWN = 300, XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

export function mountWeldReport(ctx) {
  const { ST, print } = ctx; let dlg = null, left, right, say, was = null, picked = [], built = null, serial = 0;
  const F = { phase: null, mark: '', refs: false, place: '', size: '', parts: new Set(PARTS.filter((k) => k !== 'list')) };
  const context = () => ({ state: ST.model.state, built: ST.built, marks: ST.marks, dims: ST.inForce.dims, picked: picked.slice(0, 6).map((r) => ctx.describe(r).replace(/\.$/, '')).join('; ') + (picked.length > 6 ? ' …' : '') });
  const tell = (s) => { say.textContent = s; };
  const field = (label, node) => { node.id ||= 'dc-wrep-' + (++serial); return [el('label', { for: node.id }, label), node]; };
  const pick = (options, now, put, key) => el('select', { className: 'dc-select', dataset: { wrep: key }, onchange: (e) => { put(e.target.value); fill(); } }, ...options.map(([v, w]) => el('option', { value: v, selected: v === now }, w)));
  const work = () => { const c = context(), R = weldReport(c, { phase: F.phase, mark: F.mark, refs: F.refs && picked.length ? picked : null, place: F.place }); return { c, R, T: reportTables(R, c, { parts: PARTS.filter((k) => F.parts.has(k)) }) }; };
  const values = () => { const O = ST.titles?.office('tpl:generic'); return { logo: O?.logo || null, values: { ...O?.fields, company: O?.company || '', model: ST.model.state.name, date: localDay() } }; };

  function controls() {
    const s = ST.model.state, phases = (s.phases || []).map((p) => [String(p.n), phaseTitle(p)]), marks = [...new Set(ST.marks.assemblies.map((a) => a.mark))].sort(new Intl.Collator('en', { numeric: true }).compare); if (F.mark && !marks.includes(F.mark)) F.mark = ''; if (F.phase !== null && !phases.some(([n]) => n === String(F.phase))) F.phase = null;
    const only = el('input', { type: 'checkbox', checked: F.refs && picked.length > 0, disabled: !picked.length, dataset: { wrep: 'picked' }, onchange: () => { F.refs = only.checked; fill(); } });
    const eff = el('div', { className: 'dc-props' }, ...ctx.filler.efficiency());
    return [el('h3', { className: 'dc-sub' }, tr('wrep.what')),
      el('div', { className: 'dc-props' }, ...field(tr('wrep.f.phase'), pick([['', tr('wrep.f.phase.all')], ...phases], F.phase === null ? '' : String(F.phase), (v) => { F.phase = v ? Number(v) : null; }, 'phase')),
        ...field(tr('wrep.f.mark.l'), pick([['', tr('wrep.f.mark.all')], ...marks.map((m) => [m, m])], F.mark, (v) => { F.mark = v; }, 'mark')), ...field(tr('wrep.f.place'), pick([['', tr('wrep.f.place.all')], ['shop', tr('hweld.where.shop')], ['field', tr('hweld.where.field')]], F.place, (v) => { F.place = v; }, 'place')),
        el('label', { className: 'dc-check span' }, only, ' ', tr('wrep.f.picked.l'))),
      eff, el('p', { className: 'dc-note' }, tr('wrep.eff.here')),
      el('h3', { className: 'dc-sub' }, tr('wrep.include')), el('div', { className: 'dc-says' }, ...PARTS.map((k) => { const b = el('input', { type: 'checkbox', checked: F.parts.has(k), dataset: { wrepPart: k }, onchange: () => { if (b.checked) F.parts.add(k); else F.parts.delete(k); fill(); } }); return el('label', { className: 'dc-check' }, b, ' ', tr('wrep.t.' + k)); })),
      el('div', { className: 'dc-props' }, ...field(tr('wrep.paper'), pick([['A4', tr('wrep.paper.a4')], ['letter', tr('wrep.paper.letter')]], F.size, (v) => { F.size = v; }, 'paper')))];
  }
  const table = (T) => [el('h3', { className: 'dc-sub' }, T.title), ...T.sub.map((s, i) => el('p', { className: i ? 'dc-wrep-said' : 'dc-note', dataset: i ? { wrepSaid: '' } : {} }, s)), el('div', { className: 'dc-tank-table', tabIndex: 0, role: 'region', 'aria-label': T.title }, el('table', { className: 'dc-table', dataset: { wrepTable: T.key } }, el('thead', {}, el('tr', {}, ...T.cols.map((c) => el('th', { scope: 'col', className: c.num ? 'n' : '' }, c.head)))),
    el('tbody', {}, ...T.items.slice(0, SHOWN).map((it) => (it.k === 'group' ? el('tr', {}, el('th', { colSpan: T.cols.length, scope: 'rowgroup' }, it.text)) : el('tr', { className: it.k === 'row' ? '' : 'is-sum' }, ...it.cells.map((s, i) => el(it.k === 'row' || i ? 'td' : 'th', { className: T.cols[i].num ? 'n' : '' }, it.k !== 'row' && i === 0 ? it.text : s)))))))),
  ...(T.items.length > SHOWN ? [el('p', { className: 'dc-note' }, tr('weld.list.more', { n: SHOWN, total: T.items.length }))] : []), ...T.notes.map((s) => el('p', { className: 'dc-note' }, s))];
  /** Everything again, from the model as it is now. */
  function fill() {
    const W = work(), on = document.activeElement, key = on && left.contains(on) ? JSON.stringify({ ...on.dataset }) : null; built = ST.built; left.replaceChildren(...controls()); if (key) [...left.querySelectorAll('select, input')].find((x) => JSON.stringify({ ...x.dataset }) === key)?.focus();
    const buy = W.R.fillers.reduce((s, f) => s + f.buy, 0), none = !W.R.list.length, btn = (k, run) => el('button', { type: 'button', className: (k === 'pdf' ? 'btn-plot' : 'btn-line') + ' btn-sm-dc', disabled: none || !W.T.length, dataset: { wrepSave: k }, onclick: run }, tr('wrep.' + k));
    right.replaceChildren(el('div', { className: 'dc-actions' }, btn('pdf', pdf), btn('xlsx', xlsx)),
      el('p', { className: 'dc-note', dataset: { wrepNow: '' } }, none ? tr('wrep.none') : !W.T.length ? tr('wrep.parts.none') : withUnits(ST.inForce.dims, () => tr('wrep.now', { n: W.R.total.n, m: metersText(W.R.total.mm / 1000), um: dimStyle().units === 'ftin' ? 'ft' : 'm', kg: weightText(W.R.total.kg, 2), uk: weightUnit(), buy: weightText(buy, 2) }))),
      ...(none ? [] : W.T.flatMap(table)));
  }
  const stem = () => ctx.safeName() + ' ' + tr('wrep.file'), saved = (file) => { tell(tr('wrep.saved', { file })); print(tr('wrep.saved', { file })); };
  async function pdf() { const W = work(), P = reportPages(W.T, { size: F.size, ...values() }); if (P.cut) { tell(tr('orep.warn.pages', { n: P.pages.length })); return; } const f = stem() + '.pdf', { bytes, missing } = await toPdf(P.pages, { title: tr('wrep.title') }); if (await ctx.download(f, new Blob([bytes], { type: 'application/pdf' }), 'application/pdf')) { saved(f); if (missing || P.warns.length) tell([tr('wrep.saved', { file: f }), ...(missing ? [tr('orep.missing', { n: missing })] : []), ...new Set(P.warns)].join(' ')); } }
  async function xlsx() { const W = work(), v = values().values, h = headOf({}), f = stem() + '.xlsx', sheets = withUnits(ST.inForce.dims, () => reportBook(W.T, W.R, { state: ST.model.state, size: F.size, lines: [...fillLines(h.left, { ...v, title: '' }), ...fillLines(h.right, { ...v, title: '' })] })); if (await ctx.download(f, new Blob([writeXlsx(sheets)], { type: XLSX }), XLSX)) saved(f); }

  function open() {
    if (!F.size) F.size = /^(ANSI|ARCH)/i.test(ST.inForce.paper || '') ? 'letter' : 'A4';
    if (!dlg) {
      left = el('div', { className: 'dc-wrep-left' }); right = el('div', { className: 'dc-wrep-right' }); say = el('p', { className: 'dc-note', role: 'status', dataset: { wrepStatus: '' } });
      dlg = el('dialog', { className: 'dc-dialog dc-plant dc-tank-rep dc-wrep', 'aria-labelledby': 'dc-wrep-h', dataset: { weldReport: '' } }, el('div', { className: 'dc-dlg' }, el('div', { className: 'dc-dlg-head dlg-head-cc' }, el('h2', { className: 'dc-h', id: 'dc-wrep-h' }, tr('wrep.title')), el('button', { type: 'button', className: 'dc-x', 'aria-label': tr('gen.dlg.close'), onclick: () => dlg.close() }, el('i', { className: 'bi bi-x-lg', 'aria-hidden': 'true' }))),
        el('div', { className: 'dc-wrep-body' }, left, right), say));
      dlg.addEventListener('close', () => was?.focus?.()); document.body.append(dlg);
    }
    was = document.activeElement; picked = ctx.selected(); if (!picked.length) F.refs = false; tell(''); if (!dlg.open) dlg.showModal(); fill();
  }
  /** The model changed while the window is open (its own efficiency, another person's edit). */
  const changed = () => { if (dlg?.open && built !== ST.built) fill(); };
  return { open, refresh: () => { if (dlg?.open) fill(); }, changed, tell: (s) => { if (dlg?.open) tell(s); } };
}
