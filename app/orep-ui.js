/* SPDX-License-Identifier: Apache-2.0 */
/**
 * orep-ui.js — the window of own reports (More, Own reports): the ready formats, those of this browser and those of the model at the left, the list as it will be printed at the right, and what
 * saves it as PDF, Excel or CSV. The editor of a format is orep-edit-ui.js.
 *
 * mountReports(ctx) → { open() }
 *   ctx: { ST, print, edit, ask, download, safeName, fileHost(), drawList(canvas, list), toPdf, restoreFocus, nest() }
 * A format is kept in this browser (localStorage "detailcraft.reports"), in the model (state.reportFormats, for all who work on it) or in a file to give to others.
 */
import { t as tr } from './i18n.js';
import { el } from './ui-util.js';
import { localDay } from './numtext.js';
import { writeXlsx } from './xlsx.js';
import { putList } from './prod-rec.js';
import { cleanFormat, cleanFormats, freeId, freeName, toFile, fromFile, newFormat, headOf, footOf, REP_MAX, SIZES } from './orep-rec.js';
import { starts, isStart } from './orep-start.js';
import { gather, makeTable, rowUnits } from './orep-table.js';
import { pagesOf, pageSize, fillLines } from './orep-pages.js';
import { tableSheet, tableCsv } from './orep-out.js';
import { loadWords, hasWords, inWords } from './orep-words.js';
import { mountReportEditor } from './orep-edit-ui.js';

const KEY = 'detailcraft.reports', XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

export function mountReports(ctx) {
  const { ST, print, ask } = ctx;
  let dlg = null, left, right, say, was = null, at = { src: 'start', id: 'rf-0' }, page = 0, made = null, rows = null, cut = null, turn = 0, later = 0;
  const M = () => ST.model.state;
  // ---- where the formats are
  function mine() { try { const j = JSON.parse(localStorage.getItem(KEY) || 'null'); return cleanFormats(j?.reports).list; } catch { return []; } }
  function keep(list) { try { localStorage.setItem(KEY, JSON.stringify(toFile(list))); return true; } catch { tell(tr('orep.nosave')); return false; } }
  const listOf = (src) => (src === 'start' ? starts() : src === 'mine' ? mine() : M().reportFormats || []);
  const now = () => (editor.on() ? editor.draft() : listOf(at.src).find((f) => f.id === at.id) || starts()[0]);
  /** Writes a format where it is kept: true when it is there. */
  function store(src, fmt) {
    const list = listOf(src), others = list.filter((f) => f.id !== fmt.id); if (others.length >= REP_MAX.formats) { tell(tr('orep.many', { max: REP_MAX.formats })); return null; }
    const f = cleanFormat({ ...fmt, name: freeName(others, fmt.name) }).fmt, next = list.some((x) => x.id === f.id) ? list.map((x) => (x.id === f.id ? f : x)) : [...list, f];
    if (src === 'mine') return keep(next) ? f : null;
    const done = ctx.edit(tr('orep.undo.put', { name: f.name }), (tx) => { putList(tx, 'reportFormats', next); return true; }); if (!done) tell(tr('orep.refused')); return done ? f : null;
  }
  async function remove(src, fmt) {
    if (await ask({ title: tr('orep.b.delete'), text: tr(src === 'mine' ? 'orep.delete.mine' : 'orep.delete.model', { name: fmt.name }), buttons: [['cancel', tr('app.ask.cancel'), 'btn-line'], ['yes', tr('orep.b.delete'), 'btn-plot']] }) !== 'yes') return;
    const next = listOf(src).filter((f) => f.id !== fmt.id), done = src === 'mine' ? keep(next) : ctx.edit(tr('orep.undo.delete', { name: fmt.name }), (tx) => { putList(tx, 'reportFormats', next); return true; });
    if (done) { at = { src: 'start', id: 'rf-0' }; show(); tell(tr('orep.deleted', { name: fmt.name })); } else tell(tr('orep.refused'));
  }

  // ---- the list
  /** The bars and their cuts are worked out only for a list that needs them, and once: in a large job with splices they take long. */
  const nest = () => { const k = JSON.stringify(ST.inForce.nest); if (!cut || cut.built !== ST.built || cut.k !== k) cut = { built: ST.built, k, got: ctx.nest() }; return cut.got; };
  const context = () => ({ state: M(), built: ST.built, marks: ST.marks, schedule: ST.schedule, get nest() { return nest(); }, dims: ST.inForce.dims, cmp: ST.compareUi?.last() || null, codes: ST.settings.shapeCodes, naming: ST.settings.barNames });
  /** The pieces of a list are gathered once and used again while only the format changes. */
  function piecesFor(fmt, c) {
    const k = [fmt.list, rowUnits(fmt, c.dims), hasWords(fmt.lang) ? fmt.lang || '' : '', ST.model.version].join('|'); if (rows?.k !== k || rows.built !== c.built || rows.cmp !== c.cmp) rows = { k, built: c.built, cmp: c.cmp, got: gather(fmt, c) }; return rows.got;
  }
  function make(fmt) {
    const c = context(); return inWords(fmt.lang, () => {
      const T = makeTable(fmt, c, { rows: piecesFor(fmt, c) }), O = ST.titles?.office('tpl:generic'), values = { ...O?.fields, company: O?.company || '', model: M().name, date: localDay() }, P = pagesOf(T, fmt, { paper: ST.inForce.paper || '', logo: O?.logo || null, values });
      return { fmt, T, ...P, values: { ...values, title: T.title }, warns: [...(hasWords(fmt.lang) ? [] : [tr('orep.warn.lang')]), ...T.warns, ...P.warns] };
    });
  }
  async function refresh() {
    const mark = ++turn, fmt = now(); if (!hasWords(fmt.lang)) { await loadWords(fmt.lang); if (mark !== turn) return; }
    try { made = make(fmt); } catch (e) { console.error(e); made = null; right.replaceChildren(el('p', { className: 'dc-note', role: 'alert' }, tr('orep.failed', { error: e.message }))); return; }
    page = Math.min(page, made.pages.length - 1); paint();
  }
  const soon = () => { clearTimeout(later); later = setTimeout(refresh, 180); };
  const canvas = el('canvas', { className: 'dc-orep-canvas', role: 'img', dataset: { orepPage: '' } });
  function draw() { if (!made || !canvas.isConnected) return; const [W, H] = made.size, box = canvas.parentElement, w = box.clientWidth - 16, k = Math.min(w / W, W > H ? 9 : Math.max(2.2, w / W)); canvas.style.width = Math.round(W * k) + 'px'; canvas.style.height = Math.round(H * k) + 'px'; ctx.drawList(canvas, made.pages[page]); }
  const btn = (key, run, o = {}) => el('button', { type: 'button', className: (o.main ? 'btn-plot' : 'btn-line') + ' btn-sm-dc', disabled: !!o.off, title: o.title || '', dataset: { orep: key }, onclick: run }, tr('orep.b.' + key));
  function paint() {
    const n = made.pages.length, go = (d) => { page = Math.max(0, Math.min(n - 1, page + d)); paint(); (right.querySelector(`[data-orep="${d > 0 ? 'next' : 'prev'}"]:not([disabled])`) || right.querySelector('[data-orep="prev"]:not([disabled]), [data-orep="next"]:not([disabled])'))?.focus(); };
    canvas.setAttribute('aria-label', tr('orep.page.of', { n: page + 1, all: n, title: made.T.title }));
    const T = made.T, head = el('div', { className: 'dc-orep-bar' }, btn('pdf', pdf, { main: true, off: !T.count || made.cut }), btn('xlsx', xlsx, { off: !T.count }), btn('csv', csv, { off: !T.count }), el('span', { className: 'dc-orep-gap' }),
      btn('prev', () => go(-1), { off: page === 0 }), el('span', { className: 'dc-note', dataset: { orepAt: '' } }, tr('orep.page', { n: page + 1, all: n })), btn('next', () => go(1), { off: page >= n - 1 }));
    const box = right.querySelector('.dc-orep-paper') || el('div', { className: 'dc-orep-paper', tabIndex: 0, role: 'region', 'aria-label': tr('orep.preview') }, canvas);
    right.replaceChildren(head, made.warns.length ? el('ul', { className: 'dc-msgs', dataset: { orepWarns: '' } }, ...made.warns.map((s) => el('li', {}, s))) : '', el('p', { className: 'dc-note', dataset: { orepCount: '' } }, tr('orep.count', { n: T.count })), box); draw();
  }

  // ---- the files
  const nameFor = (f) => ctx.safeName() + ' ' + f.name.replace(/[\\/:*?"<>|\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim(), saved = (file) => { tell(tr('orep.saved', { file })); print(tr('orep.saved', { file })); };
  /** The list as it is now, for a file: none while something typed in the editor cannot be used, as the file would be without it. */
  async function fresh() { if (editor.on() && editor.stuck()) return null; clearTimeout(later); await refresh(); return made; }
  async function pdf() { const R = await fresh(); if (!R) return; if (R.cut) { tell(tr('orep.warn.pages', { n: R.pages.length })); return; } const f = nameFor(R.fmt) + '.pdf', { bytes, missing } = await ctx.toPdf(R.pages, { title: R.T.title }); if (await ctx.download(f, new Blob([bytes], { type: 'application/pdf' }))) { saved(f); if (missing) tell(tr('orep.saved', { file: f }) + ' ' + tr('orep.missing', { n: missing })); } }
  const NUMBER = { letter: 1, tabloid: 3, legal: 5, A3: 8, A4: 9 };
  async function xlsx() {
    const R = await fresh(); if (!R) return; const f = nameFor(R.fmt) + '.xlsx', [W, H] = pageSize(R.fmt, ST.inForce.paper), size = R.fmt.page?.size || Object.keys(SIZES).find((k) => SIZES[k].includes(W) && SIZES[k].includes(H));
    const sheet = inWords(R.fmt.lang, () => tableSheet(R.T, R.fmt, { lines: [...fillLines(headOf(R.fmt).left, R.values), ...fillLines(headOf(R.fmt).right, R.values)], land: W > H, paper: NUMBER[size], foot: Object.fromEntries(['left', 'right'].map((k) => [k, fillLines(footOf(R.fmt)[k], { ...R.values, page: '{page}', pages: '{pages}' })[0] || ''])) }));
    if (await ctx.download(f, new Blob([writeXlsx([sheet])], { type: XLSX }))) saved(f);
  }
  async function csv() { const R = await fresh(); if (!R) return; const f = nameFor(R.fmt) + '.csv'; if (await ctx.download(f, '\ufeff' + tableCsv(R.T), 'text/csv')) saved(f); }
  async function toShare(fmt) { const f = fmt.name.replace(/[\\/:*?"<>|\u0000-\u001f]/g, ' ').trim() + '.report.json'; if (await ctx.download(f, JSON.stringify(toFile([fmt]), null, 1), 'application/json')) saved(f); }
  async function readIn() {
    tell(''); let file; try { file = (await ctx.fileHost().openFile({ types: [{ description: tr('orep.file.type'), extensions: ['.json'] }] }))?.[0]; } catch (e) { tell(tr('file.open.failed', { error: e.message || String(e) })); return; } if (!file) return;
    let r; try { r = file.size > REP_MAX.bytes ? { error: 'orep.file.big' } : fromFile(await file.text()); } catch (e) { console.error(e); r = { error: 'orep.file.bad' }; } if (r.error) { tell(tr(r.error)); return; }
    const list = mine(); if (list.length + r.list.length > REP_MAX.formats) { tell(tr('orep.many', { max: REP_MAX.formats })); return; } let last = null;
    for (const f of r.list) { last = { ...f, id: freeId(list), name: freeName(list, f.name) }; list.push(last); } if (!keep(list)) return;
    at = { src: 'mine', id: last.id }; page = 0; show(); tell(tr('orep.read', { n: r.list.length }) + (r.dropped + r.left ? ' ' + tr('orep.read.left', { n: r.dropped + r.left }) : ''));
  }

  // ---- the formats at the left
  const tell = (s) => { say.textContent = s; };
  const pick = (src, id) => { at = { src, id }; page = 0; tell(''); show(); left.querySelector('[aria-pressed="true"]')?.focus(); };
  const change = (src, fmt, fresh1 = false) => { at = { src, id: fmt.id }; editor.open(src, fmt, fresh1); };
  function copy(fmt) { const all = mine(); change('mine', { ...structuredClone(fmt), id: freeId(all), name: freeName(all, fmt.name) }, true); }
  function chooser() {
    const f = now(), group = (src) => { const l = listOf(src); return [el('h3', { className: 'dc-orep-h' }, tr('orep.from.' + src)), l.length ? el('ul', { className: 'dc-orep-list' }, ...l.map((x) => el('li', {}, el('button', { type: 'button', className: 'dc-orep-item', 'aria-pressed': String(at.src === src && at.id === x.id), dataset: { orepItem: src + ':' + x.id }, onclick: () => pick(src, x.id) }, x.name, el('span', { className: 'dc-note' }, tr('orep.list.' + x.list)))))) : el('p', { className: 'dc-note' }, tr('orep.from.' + src + '.none'))]; };
    const own = at.src !== 'start';
    return [el('div', { className: 'dc-orep-acts' }, own ? btn('change', () => change(at.src, f), { main: true }) : btn('copy-change', () => copy(f), { main: true }), own ? btn('copy', () => copy(f)) : '', at.src === 'model' ? btn('to-mine', () => move('mine', f)) : btn('to-model', () => move('model', f), { title: tr('orep.b.to-model.title') }), own ? btn('to-file', () => toShare(f)) : '', own ? btn('delete', () => remove(at.src, f)) : ''),
      el('div', { className: 'dc-orep-lists' }, ...['mine', 'model', 'start'].flatMap(group)), el('div', { className: 'dc-orep-acts' }, btn('new', () => { const all = mine(); change('mine', newFormat('parts', freeName(all, tr('orep.new.name')), freeId(all)), true); }), btn('read', readIn, { title: tr('orep.b.read.title') }))];
  }
  /** A copy of a format goes to the other place. The same format there (by its id) takes what this one says now, once it is asked. */
  async function move(src, fmt) {
    const there = listOf(src), same = !isStart(fmt.id) && there.find((f) => f.id === fmt.id); if (same && JSON.stringify(same) !== JSON.stringify(fmt) && await ask({ title: tr('orep.b.to-' + src), text: tr('orep.move.same', { name: same.name }), buttons: [['cancel', tr('app.ask.cancel'), 'btn-line'], ['yes', tr('orep.move.yes'), 'btn-plot']] }) !== 'yes') return;
    const f = store(src, isStart(fmt.id) ? { ...fmt, id: freeId(there) } : fmt); if (!f) return; at = { src, id: f.id }; show(); tell(tr('orep.moved.' + src, { name: f.name }));
  }
  function show() { if (editor.on()) editor.show(); else { const top = left.querySelector('.dc-orep-lists')?.scrollTop || 0; left.replaceChildren(...chooser()); const l = left.querySelector('.dc-orep-lists'); l.scrollTop = top; } void refresh(); }

  const editor = mountReportEditor({
    ST, ask, tell, soon, box: () => left, context, rows: (f) => inWords(f.lang, () => piecesFor(f, context())), titles: () => ST.titles?.open(),
    save: (src, draft) => { const c = cleanFormat(draft); if (!c || c.left) { tell(tr('orep.save.bad')); return false; } const f = store(src, c.fmt); if (!f) return false; at = { src, id: f.id }; tell(tr('orep.kept.' + src, { name: f.name })); return true; },
    done: () => { if (!listOf(at.src).some((f) => f.id === at.id)) at = { src: 'start', id: 'rf-0' }; show(); left.querySelector('button')?.focus(); },
  });
  async function close() { if (editor.on() && !(await editor.leave())) return; dlg.close(); }
  function shell() {
    if (dlg) return; left = el('div', { className: 'dc-orep-left' }); right = el('div', { className: 'dc-orep-right' }); say = el('p', { className: 'dc-note dc-orep-say', role: 'status' });
    dlg = el('dialog', { className: 'dc-dialog dc-orep', 'aria-labelledby': 'dc-orep-h', dataset: { ownReports: '' } }, el('div', { className: 'dc-dlg' }, el('div', { className: 'dc-dlg-head dlg-head-cc' }, el('h2', { className: 'dc-h', id: 'dc-orep-h' }, tr('orep.title')), el('button', { type: 'button', className: 'dc-x', 'aria-label': tr('page.dlg.close'), onclick: close }, el('i', { className: 'bi bi-x-lg', 'aria-hidden': 'true' }))), el('div', { className: 'dc-orep-body' }, left, right), say));
    dlg.addEventListener('cancel', (e) => { if (e.target !== dlg) return; e.preventDefault(); void close(); }); dlg.addEventListener('close', (e) => { if (e.target === dlg) { rows = cut = null; was?.focus?.(); } });
    dlg.addEventListener('focusin', () => { if (editor.back()) soon(); }); new ResizeObserver(() => draw()).observe(right); document.body.append(dlg);
  }
  function open() { shell(); was = document.activeElement; tell(''); rows = null; if (!dlg.open) dlg.showModal(); if (!listOf(at.src).some((f) => f.id === at.id)) at = { src: 'start', id: 'rf-0' }; show(); requestAnimationFrame(draw); }
  return { open };
}
