/* SPDX-License-Identifier: Apache-2.0 */
/**
 * bar-sent-ui.js — the lists of bars that were sent, on the screen (bar-sent.js, bar-list-rec.js): the line above the bending schedule, recording a list, what changed since the last one, taking it back.
 *
 *   mountBarSent({ ST, root, print, edit, ask, download, safeName, author, restoreFocus, toPdf }) → { lines() → [nodes] }        for the bending schedule's tab (report-panel-ui.js)
 *   sentHead(list, rows) → the list and what changed since, in one line
 *   changeTable(changes, { codes, naming }) → rows of cells, the head first; plain: the differences as numbers, for a file      changeSheets(changes, o) → sheets (o.title and o.sub: changeHead(list)), the bars to add (or less than before) as the bending list draws them
 */
import { el } from './ui-util.js';
import { barListOn } from './sheet-gen.js';
import { addBarList, dropBarList, sayBarList, NOTE } from './bar-list-rec.js';
import { listRows, twiceNow, since, sentTwice } from './bar-sent.js';
import { barLabel, scheduleDims, shapeCode } from './rebar.js';
import { barOf } from './rc-detail.js';
import { listFrame, frameRows } from './rc-frame.js';
import { bendingSheets, bendNotes } from './rc/sheets.js';
import { paperOf } from './paper.js';
import { barsRef as modelRef } from './drawings.js';
import { textWidth } from './pdf.js';
import { toCsv } from './csv.js';
import { localDay } from './numtext.js';
import { t } from './i18n.js';

/** A row of the schedule, or what a list says of one, as the lists show it. */
const seen = (x) => (x.m === undefined ? { bar: x.bar, shape: x.shape, dims: x.dims, length: x.length, grade: x.grade || '', ...(x.site ? { site: true } : {}) } : { bar: x.b, shape: x.s, dims: x.d, length: x.L, grade: x.g || '', ...(x.site ? { site: true } : {}) });
const signed = (n, plain = false) => plain ? String(n) : (n > 0 ? '+' : n < 0 ? '−' : '') + Math.abs(n), what = (x) => t('bar2.sent.k.' + x.k);

export function changeTable(changes, { codes = 'dc', naming = 'imperial', plain = false } = {}) {
  const mm = (v) => (v === undefined ? '' : String(Math.round(v))), four = changes.rows.some((x) => seen(x.row).shape === 'Z');
  return [['mark', 'what', 'was', 'now', 'diff', 'size', 'shape', 'a', 'b', 'c', 'cut', 'steel', ...(four ? ['d'] : [])].map((k) => t('bar2.sent.col.' + k)),
    ...changes.rows.map((x) => { const r = seen(x.row), d = scheduleDims(r.shape, r.dims, codes); return [x.m, what(x), String(x.was), String(x.now), signed(x.now - x.was, plain), barLabel(r.bar, naming), shapeCode(r.shape, codes), mm(d.A), mm(d.B), mm(d.C), mm(r.length), r.grade, ...(four ? [r.shape === 'Z' ? mm(d.D) : ''] : [])]; })];
}
/** The last list sent and what changed since, over the list of now: List of bars 2, 2026-12-24 (…). Since then: … */
export function sentHead(x, rows) {
  const { n } = since(x, rows), parts = ['new', 'gone', 'count', 'other'].filter((k) => n[k]).map((k) => t('bar2.sent.n.' + k, { n: n[k] }));
  return sayBarList(x) + (x.by ? ' (' + x.by + ')' : '') + (x.note ? ': ' + x.note : '') + '. ' + (parts.length ? t('bar2.sent.since', { list: parts.join(', ') }) : t('bar2.sent.same'));
}
/** What stands in the title block, short enough for it, and over the list. */
export const changeHead = (x) => ({ title: t('bar2.sent.sheet-title', { no: x.no || '?' }), sub: sayBarList(x) + '. ' + t('bar2.sent.sheet-note') });
export function changeSheets(changes, o) {
  const own = { 'rc.sheet.bbs.title': o.title, 'rc.sheet.bbs.count': t('bar2.sent.col.diff'), 'rc.sheet.bbs.used': t('bar2.sent.col.what'), 'rc.sheet.bbs.none': t('bar2.sent.same') };
  const rows = changes.rows.map((x) => { const r = seen(x.row), n = x.now - x.was, unit = (barOf(r.bar)?.mass || 0) * r.length / 1000; return { ...r, mark: x.m, count: n, totalLength: r.length * n, totalWeight: unit * n, label: t('bar2.sent.row', { what: what(x), was: x.was, now: x.now }) + (r.grade ? ' · ' + r.grade : '') }; });
  return bendingSheets(rows, { ...o, bySize: false, w: (k, v) => (k === 'rc.sheet.bbs.totals' ? t('bar2.sent.totals', v) : own[k] ?? t(k, v)), label: (r) => r.label, letters: true, codesName: '', listNotes: [...bendNotes(rows, t), ...(o.frame || [])] });
}

export function mountBarSent({ ST, root, print, edit, ask, download, safeName, author, restoreFocus, toPdf }) {
  const S = () => ST.model.state, lists = () => S().barLists || [], names = () => ({ codes: ST.settings.shapeCodes, naming: ST.settings.barNames });
  const link = (key, label, onclick) => el('button', { type: 'button', className: 'dc-linkbtn', dataset: { [key]: '' }, onclick }, label);
  /** Whatever the checks say of what has bars: a hook that does not fit is a warning there, and the bar of it is as useless. */
  const reds = () => ST.rcb.items.reduce((n, it) => n + it.checks.filter((c) => c.status === 'fail').length, 0) + ST.built.problems.filter((p) => S().footings.some((f) => f.id === p.ref)).length;

  function lines() {
    const l = lists(), rows = ST.schedule.rows, out = []; if (!l.length && !barListOn(S())) return out;
    const old = rows.filter((r) => r.fileMark);
    if (l.length) {
      const x = l.at(-1);
      out.push(el('p', { className: 'dc-note', dataset: { barSentLine: '' } }, sentHead(x, rows)));
      for (const c of sentTwice(l)) out.push(el('p', { className: 'dc-note', role: 'alert', dataset: { barSentTwice: c.m } }, el('strong', {}, t('bar2.sent.twice', { mark: c.m, lists: c.lists.map((v) => v || '?').join(', ') }))));
    } else out.push(el('p', { className: 'dc-note', dataset: { barSentLine: '' } }, t('bar2.sent.none')));
    if (old.length) out.push(el('p', { className: 'dc-note', dataset: { barSentFile: '' } }, t('bar2.sent.file-marks', { list: old.slice(0, 12).map((r) => r.fileMark + ' → ' + r.mark).join(', ') + (old.length > 12 ? ' …' : '') })));
    out.push(el('p', { className: 'dc-note' }, link('barSentAdd', t('bar2.sent.add'), record), ...(l.length ? [' · ', link('barSentDiff', t('bar2.sent.diff', { no: l.at(-1).no || '?' }), changes), ' · ', link('barSentDrop', t('bar2.sent.drop', { no: l.at(-1).no || '?' }), drop)] : [])));
    return out;
  }

  function dialog(key, title, body, foot, wide = false) {
    ST.lastFocus = document.activeElement;
    const dlg = el('dialog', { className: 'dc-dialog' + (wide ? '' : ' dc-ask'), 'aria-labelledby': 'dc-' + key + '-h', dataset: { [key]: '' } }, el('div', { className: 'dc-dlg-head dlg-head-cc' }, el('h2', { className: 'dc-h', id: 'dc-' + key + '-h' }, title)), body, el('div', { className: 'dc-dlg-foot dlg-foot-cc' }, ...foot(() => dlg.close())));
    dlg.addEventListener('close', () => { dlg.remove(); restoreFocus(); }); root.append(dlg); dlg.showModal(); return dlg;
  }
  const button = (key, label, main, onclick) => el('button', { type: 'button', className: (main ? 'btn-plot' : 'btn-line') + ' btn-sm-dc', dataset: { [key]: '' }, onclick }, label);

  function record() {
    const m = ST.model, rows = ST.schedule.rows, twice = twiceNow(rows);
    if (!rows.length) { print(t('bar2.err.empty')); return; }
    if (twice.length) { print(t('bar2.sent.err.twice', { list: twice.slice(0, 12).join(', ') })); return; }
    const red = reds(), by = el('input', { type: 'text', id: 'dc-bl-by', value: author() || '', maxLength: 100 }), note = el('input', { type: 'text', id: 'dc-bl-note', maxLength: NOTE }), sure = red ? el('input', { type: 'checkbox', id: 'dc-bl-sure' }) : null, no = el('p', { className: 'dc-note', role: 'alert' });
    const at = m.version, done = (close) => {
      if (sure && !sure.checked) { no.textContent = t('bar2.sent.err.sure'); sure.focus(); return; }
      if (ST.model !== m || m.version !== at) { close(); print(t('bar2.sent.err.moved')); return; }   // the list one looked at is not this one any more
      const now = new Date(), when = localDay(now) + ' ' + String(now.getHours()).padStart(2, '0') + ':' + String(now.getMinutes()).padStart(2, '0');
      if (edit(t('bar2.sent.undo.add'), (tx) => addBarList(tx, { at: when, by: by.value, note: note.value, rows: listRows(rows) }))) { close(); print(t('bar2.sent.done', { list: sayBarList(lists().at(-1)), n: rows.length })); } else no.textContent = t('bar2.sent.err.not');
    };
    const dlg = dialog('barSentNew', t('bar2.sent.add').replace('…', ''), el('div', { className: 'dc-ask-text dlg-body-cc' }, el('p', {}, t('bar2.sent.text', { n: rows.length, bars: rows.reduce((n, r) => n + r.count, 0) })),
      el('div', { className: 'dc-props' }, el('label', { for: by.id }, t('bar2.sent.by')), by, el('label', { for: note.id }, t('bar2.sent.note')), note),
      ...(sure ? [el('p', { dataset: { barSentRed: '' } }, el('strong', {}, t('bar2.sent.red', { n: red }))), el('label', {}, sure, ' ', t('bar2.sent.sure'))] : []), no),
    (close) => [button('barSentCancel', t('bar2.sent.cancel'), false, close), button('barSentGo', t('bar2.sent.go'), true, () => done(close))]);
    dlg.querySelector('input').focus();
  }

  function changes() {
    const x = lists().at(-1); if (!x) return;
    const c = since(x, ST.schedule.rows), rows = changeTable(c, names()), title = t('bar2.sent.title', { list: sayBarList(x) }), file = safeName() + ' ' + t('bar2.sent.file', { no: x.no || '?' });
    const pdf = async () => {
      const pages = changeSheets(c, { paper: paperOf(ST.settings.paper), textWidth, ...changeHead(x), frame: listFrame(S()), model: S().name, ref: modelRef(S()), date: localDay(), bar: barOf, barLabel: (b) => barLabel(b, names().naming), shapeCode: (s) => shapeCode(s, names().codes) || s, scheduleDims: (s, d) => scheduleDims(s, d, names().codes) });
      const { bytes, missing } = await toPdf(pages, { title }); if (await download(file + '.pdf', new Blob([bytes], { type: 'application/pdf' }))) print(t('rc.sheets.saved', { n: pages.length }) + (missing ? ' ' + t('app.pdf.missing', { n: missing }) : ''));
    };
    const csv = async () => { if (await download(file + '.csv', '\ufeff' + toCsv([...changeTable(c, { ...names(), plain: true }), ...frameRows(S(), rows[0].length)]), 'text/csv')) print(t('bar2.sent.saved')); };
    const [head, ...body] = rows, right = (i) => (i >= 2 && i <= 4) || (i >= 7 && i <= 10) ? 'n' : '';
    const dlg = dialog('barSentChanges', title, el('div', { className: 'dlg-body-cc', style: 'overflow:auto;max-height:65vh' }, ...(body.length ? [el('table', { className: 'dc-table' }, el('thead', {}, el('tr', {}, ...head.map((h, i) => el('th', { className: right(i), scope: 'col' }, h)))), el('tbody', {}, ...body.map((r) => el('tr', {}, ...r.map((v, i) => el('td', { className: right(i) }, v))))))] : [el('p', {}, t('bar2.sent.same'))])),
      (close) => [...(body.length ? [button('barSentCsv', t('app.rep.csv'), false, csv), button('barSentPdf', t('bar2.sent.pdf'), false, pdf)] : []), button('barSentClose', t('page.dlg.close'), true, close)], true);
    dlg.querySelector('[data-bar-sent-close]')?.focus();
  }

  async function drop() {
    const m = ST.model, x = lists().at(-1); if (!x) return;
    if (await ask({ title: t('bar2.sent.drop', { no: x.no || '?' }), text: t('bar2.sent.drop-text', { list: sayBarList(x) }), buttons: [['cancel', t('bar2.sent.cancel'), 'btn-line'], ['go', t('bar2.sent.drop-go'), 'btn-plot']] }) !== 'go' || ST.model !== m) return;
    if (edit(t('bar2.sent.undo.drop'), (tx) => { dropBarList(tx, x.id); return true; })) print(t('bar2.sent.dropped', { list: sayBarList(x) }));
  }
  return { lines };
}
