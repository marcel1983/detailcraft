/* SPDX-License-Identifier: Apache-2.0 */
/**
 * site-bolts-ui.js — the window of the site bolts (site-bolts.js): how many of each size to send with the spares the project says, and every one by the place it goes to; as PDF, Excel and CSV.
 * mountSiteBolts(ctx) → { open(), changed() }      ctx: { ST, print, edit, download, safeName }      changed(): the model is another one, or the units are
 */
import { el } from './ui-util.js';
import { t as tr } from './i18n.js';
import { localDay } from './numtext.js';
import { toPdf } from './pdf.js';
import { sectionsCsv } from './csv.js';
import { writeXlsx } from './xlsx.js';
import { withUnits } from './dim-style.js';
import { longList } from './long-list.js';
import { numbered } from './lists-xlsx.js';
import { pagesOf } from './orep-pages.js';
import { siteBolts, siteTables, sitePages, sparePercent, SPARE, SPARE_MAX } from './site-bolts.js';

const XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

export function mountSiteBolts(ctx) {
  const { ST, print } = ctx; let dlg = null, body, say, was = null, built = null, state = null;
  const S = () => ST.model.state, tell = (s) => { say.textContent = s; }, units = (fn) => withUnits(ST.inForce.dims, fn), list = () => siteBolts({ state: S(), built: ST.built, marks: ST.marks });
  const stem = () => ctx.safeName() + ' ' + tr('sbolt.file'), saved = (file) => { tell(tr('wrep.saved', { file })); print(tr('wrep.saved', { file })); };
  async function pdf() {
    const O = ST.titles?.office('tpl:generic'), values = { ...O?.fields, company: O?.company || '', model: S().name, date: localDay() }, made = units(() => sitePages(list()).map((T) => pagesOf(T, { page: { up: true }, foot: { left: '{model}', right: '' } }, { paper: ST.inForce.paper || '', logo: O?.logo || null, values }))), pages = made.flatMap((P) => P.pages);
    if (made.some((P) => P.cut)) { tell(tr('orep.warn.pages', { n: pages.length })); return; }
    pages.forEach((p, i) => p.items.push({ k: 'text', x: p.w - 12, y: 9, s: (i + 1) + ' / ' + pages.length, h: 2.2, align: 'right', rot: 0, bold: false }));
    const f = stem() + '.pdf', { bytes, missing } = await toPdf(pages, { title: tr('sbolt.title') }); if (await ctx.download(f, new Blob([bytes], { type: 'application/pdf' }), 'application/pdf')) { saved(f); if (missing) tell(tr('wrep.saved', { file: f }) + ' ' + tr('orep.missing', { n: missing })); }
  }
  async function xlsx() {
    const f = stem() + '.xlsx', T = units(() => siteTables(list())), book = [{ name: tr('xlsx.site-bolts-total'), rows: [...numbered(T.total, T.numeric.total), [], ...T.notes.map((s) => [s])] }, { name: tr('xlsx.site-bolts'), rows: numbered(T.rows, T.numeric.rows) }];
    if (await ctx.download(f, new Blob([writeXlsx(book)], { type: XLSX }), XLSX)) saved(f);
  }
  async function csv() { const f = stem() + '.csv', T = units(() => siteTables(list())); if (await ctx.download(f, '\ufeff' + sectionsCsv([[tr('sbolt.t.total'), T.total], [tr('sbolt.t.rows'), T.rows], [tr('xlsx.notes'), T.notes.map((s) => [s])]]), 'text/csv')) saved(f); }

  const saves = ['pdf', 'xlsx', 'csv'].map((k) => el('button', { type: 'button', className: (k === 'pdf' ? 'btn-plot' : 'btn-line') + ' btn-sm-dc', dataset: { sboltSave: k }, onclick: () => ({ pdf, xlsx, csv })[k]() }, tr(k === 'csv' ? 'app.rep.csv' : 'wrep.' + k)));
  const box = el('input', { type: 'number', className: 'dc-input', id: 'dc-sbolt-spare', min: 0, max: SPARE_MAX, step: 1, dataset: { siteSpare: '' }, onchange: () => {
    const now = sparePercent(S()), v = Number(box.value); if (box.value.trim() === '' || !Number.isInteger(v) || v < 0 || v > SPARE_MAX) { box.value = String(now); tell(tr('sbolt.spare.bad', { max: SPARE_MAX })); return; }
    if (v !== now && ctx.edit(tr('sbolt.undo.spare', { p: v }), (tx) => { tx.setSheetSetup({ siteSpare: v === SPARE ? null : v }); return true; })) tell(tr('sbolt.spare.set', { p: v })); fill(); setTimeout(() => { if (document.activeElement === document.body) box.focus(); });   // the table the Tab key went to is a new one
  } });
  function table(key, title, rows, numeric) {
    const n = new Set(numeric), tb = el('tbody'), lines = longList(tb, rows.slice(1), (r) => el('tr', {}, ...r.map((c, i) => el('td', { className: n.has(i) ? 'n' : '' }, c))), { page: 200 });
    return [el('h3', { className: 'dc-sub' }, title), el('div', { className: 'dc-tank-table', tabIndex: 0, role: 'region', 'aria-label': title }, el('table', { className: 'dc-table', dataset: { sbolt: key } }, el('thead', {}, el('tr', {}, ...rows[0].map((h, i) => el('th', { scope: 'col', className: n.has(i) ? 'n' : '' }, h)))), tb)), ...lines.slice(1)];
  }
  function fill() {
    built = ST.built; state = S(); const R = list(), T = units(() => siteTables(R)), none = !R.rows.length;
    for (const b of saves) b.disabled = none; box.value = String(sparePercent(state));
    body.replaceChildren(el('p', { className: 'dc-note', dataset: { sboltNow: '' } }, none ? tr(R.count.all ? 'sbolt.none.shop' : 'sbolt.none') : tr('sbolt.now', { n: R.count.site, k: R.rows.length })),
      ...(none ? [] : [...table('total', tr('sbolt.t.total'), T.total, T.numeric.total), ...T.notes.map((s) => el('p', { className: 'dc-note' }, s)), ...table('rows', tr('sbolt.t.rows'), T.rows, T.numeric.rows)]));
  }
  function open() {
    if (!dlg) {
      body = el('div'); say = el('p', { className: 'dc-note', role: 'status', dataset: { sboltStatus: '' } });
      dlg = el('dialog', { className: 'dc-dialog dc-plant dc-tank-rep dc-wrep', 'aria-labelledby': 'dc-sbolt-h', dataset: { siteBolts: '' } }, el('div', { className: 'dc-dlg' }, el('div', { className: 'dc-dlg-head dlg-head-cc' }, el('h2', { className: 'dc-h', id: 'dc-sbolt-h' }, tr('sbolt.title')), el('button', { type: 'button', className: 'dc-x', 'aria-label': tr('gen.dlg.close'), onclick: () => dlg.close() }, el('i', { className: 'bi bi-x-lg', 'aria-hidden': 'true' }))),
        el('div', { className: 'dc-sbolt-body' }, el('div', { className: 'dc-actions' }, ...saves), el('div', { className: 'dc-props' }, el('label', { for: 'dc-sbolt-spare' }, tr('sbolt.spare')), box), body), say));
      dlg.addEventListener('close', () => was?.focus?.()); document.body.append(dlg);
    }
    was = document.activeElement; tell(''); if (!dlg.open) dlg.showModal(); fill();
  }
  return { open, changed: () => { if (dlg?.open && (built !== ST.built || state !== S())) fill(); } };
}
