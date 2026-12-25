/* SPDX-License-Identifier: Apache-2.0 */
/**
 * bar-cutting-ui.js — beside the bending schedule: the bars by element and by steel (bar-rows.js), and the window of the cutting plan (bar-cutting.js): what lengths the bars are sold in, what to buy, how to
 * cut it. Nothing is ordered from here. The lengths and the widths are the project's (rc.settings barStock, barCut), kept with an undo step; the plan itself is not kept.
 *
 *   mountBarTables({ ST, root, print, edit, download, safeName, restoreFocus, toPdf }) → { names() → (row) → text | undefined, links() → [nodes], more(table) → [nodes], open() }       (report-panel-ui.js)
 *     names, more: only in a project that writes its lists of bars the newer way (sheet-gen.js barListOn)
 */
import { el } from './ui-util.js';
import { barListOn } from './sheet-gen.js';
import { barPlaces, barNames, fewNames, placeRows, listedRows, elementTable, buyTable } from './bar-rows.js';
import { cutSettings, barPieces, sizesOf, cutSize, planOf } from './bar-cutting.js';
import { cutTables, cutCsv, cutPages, pageTable, tablePages, sayLong, NUMERIC } from './bar-cutting-out.js';
import { readStockBy } from './nest.js';
import { cleanBarSettings, STOCK_MOST } from './rc/bar-settings.js';
import { cleanSettingsRc } from './rc-detail.js';
import { sayBarList } from './bar-list-rec.js';
import { phaseTitle } from './report.js';
import { localDay } from './numtext.js';
import { toCsv } from './csv.js';
import { t } from './i18n.js';

const wait = () => new Promise((go) => setTimeout(go, 0));

/** 'W: 6000 9000' typed → { v } | { bad: text }. The first box: the lengths of every size; the second: '#8: 12000; #11 H32: 9000 12000'. An empty box says nothing. */
export function readLengths(all, by) {
  const out = {}, words = String(all).split(/[\s,;]+/).filter(Boolean), nums = words.map(Number), k = nums.findIndex((v) => !(v >= STOCK_MOST.lo && v <= STOCK_MOST.hi));
  if (k >= 0) return { bad: words[k] }; if (new Set(nums).size > STOCK_MOST.lengths) return { bad: words[STOCK_MOST.lengths] };
  if (nums.length) out['*'] = nums;
  const more = readStockBy(by); if (more.bad.length) return { bad: more.bad[0], by: true };
  for (const [name, l] of Object.entries(more.by)) { if (name === '*' || cleanBarSettings({ barStock: { [name]: l } }).bad.length) return { bad: name + ': ' + l.join(' '), by: true }; out[name] = l; }
  return { v: Object.keys(out).length ? out : null };
}
export const writeBy = (stock) => Object.entries(stock || {}).filter(([k]) => k !== '*').map(([k, l]) => k + ': ' + l.join(' ')).join('; ');

export function mountBarTables({ ST, root, print, edit, download, safeName, restoreFocus, toPdf }) {
  const S = () => ST.model.state, on = () => barListOn(S()), naming = () => ST.settings.barNames, places = () => barPlaces(S(), ST.schedule, { footingMark: ST.marks.footingMark, labels: ST.rcb.labels });
  const named = () => barNames({ state: S(), marks: ST.marks, built: { rc: ST.rcb } }, ST.schedule);
  const link = (key, label, onclick, title = '') => el('button', { type: 'button', className: 'dc-linkbtn', dataset: { [key]: '' }, ...(title ? { title } : {}), onclick }, label), open = new Set();
  const file = (kind) => safeName() + ' ' + t('bar2.list.file.' + kind), names = () => { if (!on()) return undefined; const of = named(); return (r) => fewNames(of(r)); };
  const links = () => (ST.schedule.rows.length ? [link('barCutOpen', t('bar2.cut.open'), openCut, t('bar2.cut.open.title'))] : []);

  // ---------------------------------------------------------------- by element, to buy
  const TABLES = { element: { make: () => elementTable(places(), { codes: ST.settings.shapeCodes, naming: naming() }), num: [1, 2, 6, 7, 8, 9] }, buy: { make: () => buyTable(ST.schedule.rows, { naming: naming() }), num: [2, 3, 4] } };
  async function csv(kind) { if (await download(file(kind) + '.csv', '\ufeff' + toCsv(TABLES[kind].make()), 'text/csv')) print(t('bar2.list.saved')); }
  async function pdf(kind) {
    const T = TABLES[kind], { bytes, missing } = await toPdf(tablePages([pageTable(t('bar2.list.t.' + kind), T.make(), kind === 'element' ? T.num.filter((v) => v > 1) : T.num, { total: true, notes: [t('bar2.list.note.' + kind)] })], { model: S().name, date: localDay(), paper: ST.settings.paper }), { title: t('bar2.list.t.' + kind) });
    if (await download(file(kind) + '.pdf', new Blob([bytes], { type: 'application/pdf' }))) print(t('bar2.list.saved') + (missing ? ' ' + t('app.pdf.missing', { n: missing }) : ''));
  }
  function more(table) {
    if (!on() || !ST.schedule.rows.length) return [];
    return Object.entries(TABLES).map(([kind, T]) => {
      const box = el('details', { className: 'dc-block', dataset: { barTable: kind }, open: open.has(kind) }, el('summary', { className: 'dc-sub' }, t('bar2.list.t.' + kind)));
      const fill = () => { if (box.dataset.full) return; box.dataset.full = '1'; box.append(el('p', { className: 'dc-note' }, t('bar2.list.note.' + kind) + ' ', link('barTableCsv', t('app.rep.csv'), () => csv(kind)), ' · ', link('barTablePdf', t('bar2.sent.pdf'), () => pdf(kind))), table(T.make(), T.num)); };
      box.addEventListener('toggle', () => { if (box.open) { open.add(kind); fill(); } else open.delete(kind); }); if (open.has(kind)) fill(); return box;
    });
  }

  // ---------------------------------------------------------------- the cutting plan
  let dlg = null, scope = 'all', kept = { key: '', plan: null };
  const settings = () => S().rc?.settings || cleanSettingsRc({});
  /** What a plan can be for: the whole project, a phase of it, a list that was sent. */
  function scopes() {
    const P = places(), of = new Set(P.map((p) => p.phase)), ph = (S().phases?.length ? S().phases : [{ n: 1, name: '' }]).filter((p) => of.has(p.n));
    return [['all', t('bar2.cut.for.all')], ...(ph.length > 1 || of.has(null) ? [...ph.map((p) => ['p' + p.n, phaseTitle(p)]), ...(of.has(null) ? [['none', t('bar2.cut.for.none')]] : [])] : []), ...(S().barLists || []).map((l) => ['l' + l.id, sayBarList(l)]).reverse()];
  }
  const rowsFor = (k) => (k === 'all' ? ST.schedule.rows : k[0] === 'l' ? listedRows((S().barLists || []).find((l) => 'l' + l.id === k) || { rows: [] }) : placeRows(places().filter((p) => (k === 'none' ? p.phase === null : 'p' + p.phase === k))));

  /** What a person has to know of a plan. → [{ text, alert, act: [label, fn] }] */
  function says(plan, C, rows) {
    const out = [], long = plan.groups.filter((g) => g.tooLong.length), s = settings();
    if (long.length) {
      const marks = new Set(long.flatMap((g) => g.tooLong)), mine = rows.filter((r) => marks.has(r.mark)), sold = Math.min(...long.map((g) => Math.max(...(C.stock[g.bar] || C.stock['*'])))), feet = mine.filter((r) => r.kind === 'footing'), rest = mine.filter((r) => r.kind && r.kind !== 'footing' && r.kind !== 'loose');
      out.push({ alert: true, text: t('bar2.cut.long', { list: sayLong(plan, naming()) }) });
      if (rest.length && s.stock > sold) out.push({ text: t('bar2.cut.long.set', { stock: s.stock, sold }), ...(sold >= 3000 ? { act: [t('bar2.cut.long.go', { sold }), () => edit(t('bar2.cut.undo.stock'), (tx) => { tx.setRcSettings({ stock: sold }); return true; })] } : {}) });
      if (feet.length) { const of = named(); out.push({ text: t('bar2.cut.long.feet', { list: fewNames([...new Set(feet.flatMap((r) => of(r)))], 8) }) }); }
      if (rest.length && s.stock <= sold || mine.some((r) => r.kind === 'loose' || !r.kind)) out.push({ text: t('bar2.cut.long.other') });
    }
    if (!C.said) out.push({ text: t('bar2.cut.unsaid', { stock: s.stock }) });
    if (plan.left.length) out.push({ alert: true, text: t('bar2.cut.left', { list: plan.left.join(', ') }) });
    if (!on() && rows.some((r) => r.kind === 'footing' && /^fy .*, |, fy /.test(r.grade))) out.push({ alert: true, text: t('bar2.cut.mixed') });
    if (ST.rcb.mesh?.rows.length) out.push({ text: t('bar2.cut.mesh') });
    if (scope !== 'all') out.push({ text: t('bar2.cut.once') });
    out.push({ text: t('bar2.cut.good') });
    return out;
  }
  const lengthsOf = (C) => t('bar2.cut.lengths', { list: C.stock['*'].join(', ') + (writeBy(C.stock) ? '; ' + writeBy(C.stock) : ''), kerf: C.kerf, extra: C.extra, keep: C.keep });

  function openCut() {
    if (dlg) return; ST.lastFocus = document.activeElement; const m = ST.model; let turn = 0, now = null, off = null, own = false;
    const input = (id, label, value, go, o = {}) => { const i = el('input', { type: 'text', id: 'dc-bc-' + id, value, inputMode: o.text ? 'text' : 'decimal', autocomplete: 'off' }); i.addEventListener('change', () => go(i)); return [el('label', { for: i.id }, label), i]; };
    const say = el('p', { className: 'dc-note', role: 'alert' }), out = el('div', { dataset: { barCutOut: '' }, style: 'overflow-x:auto' }), form = el('div', { className: 'dc-props' }), sel = el('select', { className: 'dc-select', id: 'dc-bc-for' });
    const no = (i, text) => { i.setAttribute('aria-invalid', 'true'); say.textContent = text; };
    const mine = (label, fn) => { own = true; try { return edit(label, fn); } finally { own = false; } }, typing = () => form.contains(document.activeElement) && document.activeElement.tagName === 'INPUT';
    const keep = (patch, i) => { say.textContent = ''; if (mine(t('bar2.cut.undo'), (tx) => { tx.setRcSettings(patch); return true; }) === null) no(i, t('bar2.cut.err.not')); else fill(); };
    function fields() {
      const s = settings(), C = cutSettings(s), had = document.activeElement?.id, cut = (k, most) => (i) => { const v = i.value.trim() === '' ? undefined : Number(i.value.replace(',', '.')); if (v !== undefined && !(v >= 0 && v <= most)) return no(i, t('bar2.cut.err.num', { v: i.value, most })); keep({ barCut: { ...(settings().barCut || {}), [k]: v } }, i); };
      const lengths = () => { const a = form.querySelector('#dc-bc-all'), b = form.querySelector('#dc-bc-by'), r = readLengths(a.value, b.value); if ('bad' in r) return no(r.by ? b : a, t(r.by ? 'bar2.cut.err.by' : 'bar2.cut.err.all', { v: r.bad, ...STOCK_MOST })); keep({ barStock: r.v }, a); };
      form.replaceChildren(...input('all', t('bar2.cut.f.all'), (s.barStock?.['*'] || []).join(' '), lengths, { text: true }), ...input('by', t('bar2.cut.f.by'), writeBy(s.barStock), lengths, { text: true }),
        ...input('kerf', t('bar2.cut.f.kerf'), String(C.kerf), cut('kerf', 20)), ...input('extra', t('bar2.cut.f.extra'), String(C.extra), cut('extra', 100)), ...input('keep', t('bar2.cut.f.keep'), String(C.keep), cut('keep', 6000)), el('label', { for: sel.id }, t('bar2.cut.f.for')), sel);
      form.querySelector('#dc-bc-all').placeholder = '6000 9000 12000'; form.querySelector('#dc-bc-by').placeholder = '#8: 12000; #11: 9000 12000';
      const list = scopes(); if (!list.some(([k]) => k === scope)) scope = 'all'; sel.replaceChildren(...list.map(([k, w]) => el('option', { value: k, selected: k === scope }, w))); sel.value = scope;
      if (had?.startsWith('dc-bc-')) document.getElementById(had)?.focus();
    }
    async function fill(stay = false) {
      const round = ++turn; if (!stay) fields(); const C = cutSettings(settings()), rows = rowsFor(scope), { pieces, left } = barPieces(rows, C.extra), sizes = sizesOf(pieces), key = JSON.stringify([C, pieces, left]);
      now = null; for (const b of dlg?.querySelectorAll('[data-bar-cut-csv],[data-bar-cut-pdf]') || []) b.disabled = true;
      if (kept.key !== key) {
        const groups = []; for (const l of sizes) { out.replaceChildren(el('p', { className: 'dc-note', role: 'status' }, t('bar2.cut.busy', { n: groups.length + 1, of: sizes.length }))); await wait(); if (round !== turn || !dlg) return; groups.push(cutSize(l, C)); }
        kept = { key, plan: planOf(groups, left) };
      }
      const plan = kept.plan, T = cutTables(plan, { naming: naming() }), told = says(plan, C, rows), title = t('bar2.cut.title-for', { what: sel.selectedOptions?.[0]?.textContent || sel.value }); now = { plan, title, heads: [lengthsOf(C), ...told.map((x) => x.text)] };
      const table = ([head, ...body], num, total) => el('table', { className: 'dc-table' }, el('thead', {}, el('tr', {}, ...head.map((h, i) => el('th', { className: num.includes(i) ? 'n' : '', scope: 'col' }, h)))), el('tbody', {}, ...body.map((r, k) => el('tr', { className: total && k === body.length - 1 ? 'total' : '' }, ...r.map((v, i) => el('td', { className: num.includes(i) ? 'n' : '' }, v))))));
      out.replaceChildren(...told.map((x) => el('p', { className: 'dc-note', ...(x.alert ? { role: 'alert' } : {}), dataset: { barCutSay: '' } }, x.alert ? el('strong', {}, x.text) : x.text, ...(x.act ? [' ', el('button', { type: 'button', className: 'btn-line btn-sm-dc', dataset: { barCutAct: '' }, onclick: () => { if (x.act[1]() !== null) fill(); } }, x.act[0])] : []))),
        ...(plan.totals.bars ? [el('h3', { className: 'dc-h' }, t('bar2.cut.t.sum')), table(T.sum, NUMERIC.sum, true), el('h3', { className: 'dc-h' }, t('bar2.cut.t.cuts')), table(T.cuts, NUMERIC.cuts), ...(T.rests.length ? [el('h3', { className: 'dc-h' }, t('bar2.cut.t.rests')), table(T.rests, NUMERIC.rests)] : [])] : [el('p', { className: 'dc-note' }, t('bar2.cut.none'))]));
      for (const b of dlg?.querySelectorAll('[data-bar-cut-csv],[data-bar-cut-pdf]') || []) b.disabled = false;
    }
    sel.addEventListener('change', () => { scope = sel.value; fill(); });
    const button = (key, label, main, onclick) => el('button', { type: 'button', className: (main ? 'btn-plot' : 'btn-line') + ' btn-sm-dc', dataset: { [key]: '' }, onclick }, label);
    const csvOut = async () => { if (now && await download(file('cut') + '.csv', '\ufeff' + cutCsv(now.plan, { naming: naming(), title: now.title }, now.heads), 'text/csv')) print(t('bar2.cut.saved')); };
    const pdfOut = async () => { if (!now) return; const { bytes, missing } = await toPdf(cutPages(now.plan, { naming: naming(), title: now.title, heads: now.heads, model: S().name, date: localDay(), paper: ST.settings.paper }), { title: now.title }); if (await download(file('cut') + '.pdf', new Blob([bytes], { type: 'application/pdf' }))) print(t('bar2.cut.saved') + (missing ? ' ' + t('app.pdf.missing', { n: missing }) : '')); };
    dlg = el('dialog', { className: 'dc-dialog', 'aria-labelledby': 'dc-bc-h', dataset: { barCut: '' } }, el('div', { className: 'dc-dlg-head dlg-head-cc' }, el('h2', { className: 'dc-h', id: 'dc-bc-h' }, t('bar2.cut.title'))),
      el('div', { className: 'dlg-body-cc', style: 'overflow:auto;max-height:70vh' }, el('p', { className: 'dc-note' }, t('bar2.cut.what')), form, say, out),
      el('div', { className: 'dc-dlg-foot dlg-foot-cc' }, button('barCutCsv', t('app.rep.csv'), false, csvOut), button('barCutPdf', t('bar2.sent.pdf'), false, pdfOut), button('barCutClose', t('page.dlg.close'), true, () => dlg.close())));
    off = m.on?.(() => { if (dlg?.open && !own) { if (ST.model !== m) dlg.close(); else fill(typing()); } });   // a colleague's edit, or an undo; what is being typed stays
    dlg.addEventListener('close', () => { turn++; off?.(); dlg.remove(); dlg = null; const again = root.querySelector('[data-bar-cut-open]'); if (again) again.focus(); else restoreFocus(); });   // the list was drawn again meanwhile, and the link with it
    root.append(dlg); dlg.showModal(); fill();
  }
  return { names, links, more, open: openCut };
}
