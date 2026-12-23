/* SPDX-License-Identifier: Apache-2.0 */
/**
 * prod-files-ui.js — the files view of the Production tab (prod-ui.js): the status table for a shop without the app, out and back in with a preview, and the labels with their QR code. The engine is
 * prod-table.js, sheet-read.js and prod-labels.js.
 *   mountProdFiles(h) → { panel(), opened() }
 */
import { el } from './ui-util.js';
import { t as tr, has } from './i18n.js';
import { localDay } from './numtext.js';
import { lotName } from './prod-lots.js';
import { stagesOf, stageName } from './prod-rec.js';
import { byPlace } from './prod-state.js';
import { statusRows, readStatus, applyStatus } from './prod-table.js';
import { readSheet, SheetError } from './sheet-read.js';
import { labelPages, SIZES, PAPERS } from './prod-labels.js';
import { numbered } from './lists-xlsx.js';
import { toCsv } from './csv.js';
import { writeXlsx } from './xlsx.js';
import { toPdf } from './pdf.js';
import { XLSX } from './lots-ui.js';

export function mountProdFiles(h) {
  const { ST, print, btn, field, select, table } = h, S = () => ST.model.state; let from = 'all', size = '100x50', read = null, less = false;
  const set = () => { const n = h.now(); return from === 'picked' ? h.picked() : from === 'all' ? n.pieces : (S().lots?.find((l) => l.id === from)?.ids || []).map((id) => n.by.get(id)).filter(Boolean); };
  async function out(kind) {
    const list = set(); if (!list.length) { print(tr('prod.err.none')); return; } const R = h.dims(() => statusRows(h.now(), list)), stem = h.safeName() + ' ' + tr('prod.table.file');
    if (kind === 'csv' ? await h.download(stem + '.csv', '\ufeff' + toCsv(R.rows), 'text/csv') : await h.download(stem + '.xlsx', new Blob([writeXlsx([{ name: tr('prod.view.status'), rows: numbered(R.rows, R.numeric) }, { name: tr('prod.table.how'), head: 0, rows: tr('prod.table.help').split('\n').map((s) => [s]) }])], { type: XLSX }))) print(tr('prod.table.done', { n: R.rows.length - 1 }));
  }
  async function open() {
    let f; try { f = await h.pickFile([{ description: tr('prod.table.kind'), extensions: ['.xlsx', '.csv', '.txt', '.tsv'] }]); } catch (e) { print(tr('file.open.failed', { error: String(e.message || e) })); return; } if (!f) return;
    try { const sheet = await readSheet(f.bytes, f.name); read = { name: f.name, sheet, r: readStatus(sheet, h.now()), version: ST.model.version }; less = false; print(tr('prod.read.done', { n: read.r.list.length, no: read.r.refused.length })); } catch (e) { read = null; print(e instanceof SheetError ? tr(has('prod.sheet.' + e.code) ? 'prod.sheet.' + e.code : 'prod.sheet.kind') : e.message || String(e)); } h.again();
  }
  function apply() {
    const again = readStatus(read.sheet, h.now()); let r = null; if (!h.edit(tr('prod.undo.read', { name: read.name }), (tx) => { r = applyStatus(tx, h.now(), again, { less, by: h.who(), day: localDay() }); return true; })) return; read = null; print(tr('prod.read.applied', { done: r.done, back: r.back })); h.again();
  }
  function preview() {
    if (!read) return []; if (read.version !== ST.model.version) { try { read.r = readStatus(read.sheet, h.now()); read.version = ST.model.version; } catch (e) { read = null; print(e.message); return []; } }
    const { list, refused, skipped, same } = read.r, st = stagesOf(S()), n = h.now(), name = (id) => { const s = st.find((x) => x.id === id); return s ? stageName(s) : id; }, lower = list.reduce((s, r) => s + r.more.filter((q) => q.less).length, 0), up = list.reduce((s, r) => s + r.more.filter((q) => !q.less).length, 0);
    const rows = list.flatMap((r) => r.more.map((q) => el('tr', { className: q.less && !less ? 'is-off' : '' }, el('td', { className: 'n' }, String(r.row)), el('td', {}, r.mark), el('td', {}, name(q.stage)), el('td', { className: 'n' }, q.from + ' → ' + q.to), el('td', { className: 'wrap' }, h.places(q.ids.map((id) => n.by.get(id)).filter(Boolean).sort(byPlace))), el('td', { className: 'wrap' }, [r.d || localDay(), r.by, r.note].filter(Boolean).join(' · ')))));
    return [el('section', { className: 'dc-prod-one', dataset: { readPreview: '' } }, el('h3', { className: 'dc-prod-h' }, tr('prod.read.title', { name: read.name }) + (read.sheet.sheet ? ' – ' + read.sheet.sheet : '')), el('p', { className: 'dc-note' }, [tr('prod.read.sum', { up, same, no: refused.length }), read.sheet.more && tr('prod.read.sheets', { name: read.sheet.sheet, list: read.sheet.more.join(', ') }), skipped.length && tr('prod.read.skipped', { list: skipped.slice(0, 12).join(', ') })].filter(Boolean).join(' ')),
      ...(refused.length ? [el('h4', { className: 'is-hard' }, tr('prod.read.refused')), el('ul', { className: 'dc-msgs', dataset: { readRefused: '' } }, ...refused.slice(0, 100).map((q) => el('li', { className: 'is-hard' }, tr('prod.read.row', { row: q.row, mark: q.mark || '–' }) + ' ' + q.why)), ...(refused.length > 100 ? [el('li', {}, tr('prod.more', { n: refused.length - 100 }))] : []))] : []),
      ...(lower ? [h.check(tr('prod.read.less', { n: lower }), less, (v) => { less = v; h.again(); }, { data: { readLess: '' } })] : []), ...(rows.length ? [table([{ n: tr('prod.read.col.row') }, tr('prod.col.mark'), tr('prod.f.stage'), { n: tr('prod.col.qty') }, tr('prod.hist.pieces'), tr('prod.col.note')], rows.slice(0, 300), { data: { readRows: '' } })] : []), el('div', { className: 'dc-prod-form' }, btn(tr('prod.read.apply'), apply, { main: true, off: !(up || (less && lower)), data: { readApply: '' } }), btn(tr('app.ask.cancel'), () => { read = null; h.again(); }, { data: { readCancel: '' } })))];
  }
  async function labels() {
    const list = [...set()].sort(byPlace); if (!list.length) { print(tr('prod.err.none')); return; } if (list.length > 5000) { print(tr('prod.err.many', { max: 5000 })); return; }
    try { const { bytes, missing } = await toPdf(h.dims(() => labelPages(h.now(), list, { size, project: S().name })), { title: h.safeName() + ' ' + tr('prod.labels') }); if (await h.download(h.safeName() + ' ' + tr('prod.labels') + '.pdf', new Blob([bytes], { type: 'application/pdf' }))) print(tr('prod.labels.done', { n: list.length }) + (missing ? ' ' + tr('app.pdf.missing', { n: missing }) : '')); } catch (e) { print(tr('prod.failed', { error: String(e.message || e) })); }
  }
  function panel() {
    const lots = S().lots || []; if (from !== 'all' && from !== 'picked' && !lots.some((l) => l.id === from)) from = 'all';
    return [el('div', { className: 'dc-prod-form' }, field(tr('prod.f.which'), select([['all', tr('prod.f.all')], ['picked', tr('prod.f.picked', { n: h.picked().length })], ...lots.map((l) => [l.id, lotName(l.name)])], from, (v) => { from = v; h.again(); }, { data: { filesFrom: '' } }))),
      el('h3', { className: 'dc-prod-h' }, tr('prod.table.title')), el('p', { className: 'dc-note' }, tr('prod.table.text')), el('div', { className: 'dc-prod-form' }, btn(tr('prod.table.xlsx'), () => out('xlsx'), { data: { tableXlsx: '' } }), btn(tr('prod.table.csv'), () => out('csv'), { data: { tableCsv: '' } }), btn(tr('prod.read') + '…', open, { main: true, data: { tableRead: '' } })), ...preview(),
      el('h3', { className: 'dc-prod-h' }, tr('prod.labels')), el('p', { className: 'dc-note' }, tr('prod.labels.text')), el('div', { className: 'dc-prod-form' }, field(tr('prod.labels.size'), select([...Object.keys(SIZES).map((k) => [k, k.replace('x', ' x ') + ' mm']), ...Object.keys(PAPERS).map((k) => [k, tr('prod.labels.' + k)])], size, (v) => { size = v; }, { data: { labelSize: '' } })), btn(tr('prod.labels.pdf'), labels, { data: { labelsPdf: '' } }))];
  }
  return { panel, opened() { from = 'all'; read = null; less = false; } };
}
