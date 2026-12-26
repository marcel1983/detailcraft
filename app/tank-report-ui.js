/* SPDX-License-Identifier: Apache-2.0 */
/**
 * tank-report-ui.js — the buttons of a tank's calculation report (tank-report.js) and the window that shows it: in the tank's form (gen-ui.js), for what the form says at that moment, and in the drawings window
 * (drawings-ui.js) while a sheet of a tank is shown, for the tank of the model.
 *   reportButtons(ctx, get) → [nodes]      ctx { root, download, print, safeName }      get() → what reportOf takes; asked at each press          reportAt(ctx, bar, sheet) puts them in `bar` for that sheet, or empties it
 *   tankOf(state, id) → what reportOf takes, for the tank 'z1' of the model
 */
import { t } from './i18n.js';
import { el } from './ui-util.js';
import { localDay } from './numtext.js';
import { buildGen } from './gen-kinds.js';
import { buildOpts } from './gen-truss-ends.js';
import { changed } from './gen-tank-sheet-kit.js';
import { reportOf } from './tank-report.js';

export function tankOf(state, id) { const g = (state.gens || []).find((q) => q.id === id && q.kind === 'tank'); return g ? { rec: g.rec, r: buildGen(g.rec, buildOpts(state, g.rec)), id, made: true, hand: changed(state, g) } : null; }

export function reportButtons(ctx, get) {
  const make = () => { const q = get(), R = q && reportOf(q, { t, date: localDay() }); if (R?.tables) return { ...R, name: [ctx.safeName(), q.id ? 'TK-' + q.id.slice(1) : t('gen.kind.tank'), t('gen.tank.rep.file')].join(' ') }; ctx.print(t('gen.tank.rep.cannot') + ' ' + (R?.why || [t('gen.tank.rep.none')]).join(' ')); return null; };
  const pdf = async (R) => { const q = R.pdf(); if ((await ctx.download(R.name + '.pdf', q.bytes, 'application/pdf')) !== false) ctx.print(t('gen.tank.rep.done.pdf') + (q.missing ? ' ' + t('aisc.missing', { n: q.missing }) : '')); };
  const csv = async (R) => { if ((await ctx.download(R.name + '.csv', '\ufeff' + R.csv(), 'text/csv')) !== false) ctx.print(t('gen.tank.rep.done.csv')); };
  const btn = (k, fn) => el('button', { type: 'button', className: 'btn-line btn-sm-dc', dataset: { tankRep: k }, onclick: () => { const R = make(); if (R) fn(R); } }, t('gen.tank.rep.' + k));
  return [btn('open', (R) => show(ctx, R, { pdf, csv })), btn('pdf', pdf), btn('csv', csv)];
}

function show(ctx, R, { pdf, csv }) {
  const back = document.activeElement, act = (k, fn) => el('button', { type: 'button', className: 'btn-line btn-sm-dc', dataset: { tankRepIn: k }, onclick: () => fn(R) }, t('gen.tank.rep.' + k));
  const table = (q) => { const n = new Set(q.numeric || []); return [el('h3', { className: 'dc-sub' }, q.title), el('div', { className: 'dc-tank-table' }, el('table', { className: 'dc-table' }, el('thead', {}, el('tr', {}, ...q.head.map((h, i) => el('th', { scope: 'col', className: n.has(i) ? 'n' : '' }, h)))), el('tbody', {}, ...q.rows.map((r) => el('tr', {}, ...r.map((c, i) => el('td', { className: n.has(i) ? 'n' : '' }, c)))))))]; };
  const dlg = el('dialog', { className: 'dc-dialog dc-plant dc-tank-rep', 'aria-labelledby': 'dc-tank-rep-h', dataset: { tankReport: '' } }, el('div', { className: 'dc-dlg' },
    el('div', { className: 'dc-dlg-head dlg-head-cc' }, el('h2', { className: 'dc-h', id: 'dc-tank-rep-h' }, t('gen.tank.calc.rep.title')), el('button', { type: 'button', className: 'dc-x', 'aria-label': t('gen.dlg.close'), onclick: () => dlg.close() }, el('i', { className: 'bi bi-x-lg', 'aria-hidden': 'true' }))),
    el('div', { className: 'dc-plant-body dlg-body-cc dc-tank-rep-body', tabIndex: 0 }, el('p', { className: 'dc-note is-warn' }, t('aisc.aid') + ' ' + t('gen.tank.rep.review')), el('div', { className: 'dc-actions' }, act('pdf', pdf), act('csv', csv)), ...R.tables.flatMap(table))));
  dlg.addEventListener('close', () => { dlg.remove(); if (back?.isConnected) back.focus(); }); (ctx.root || document.body).append(dlg); dlg.showModal();
}

export function reportAt(ctx, bar, sheet) {
  const m = /^gen:(z\d+):(?:general|shell|bottom|anchor|openings)(?::\d+)?$/.exec(sheet?.id || ''); bar.hidden = !m; bar.replaceChildren(...(m ? [el('span', { className: 'dc-note' }, t('gen.tank.rep.bar', { id: 'TK-' + m[1].slice(1) })), ...reportButtons(ctx, () => tankOf(ctx.state(), m[1]))] : []));
}
