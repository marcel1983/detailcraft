/* SPDX-License-Identifier: Apache-2.0 */
/**
 * weld-ui.js — the Welds tab of the reports (execution class, treatments, the weld list, spot welds from CSV) and the weld
 * blocks of the Properties panel. weld-list.js does the work; this draws it. MW.659, several at once MW.705.
 * mountWelds(ctx) is called once by start().
 */
import { pieceKey } from './view-hidden.js';
import { el } from './ui-util.js';
import { t as tr } from './i18n.js';
import { CLASSES, SPOT_TOL, treatmentsOf, effective, weldRows, unlisted, weldCsv, weldJson, planSpots, manyTargets, fmt, cellText, metalNote, columnsOf } from './weld-list.js';
import { mountFiller } from './weld-filler-ui.js';
import { mountWeldReport } from './weld-report-ui.js';
import { dimStyle, withUnits, headText, lenText } from './dim-style.js';
import { edgeWeldPath } from './edge-weld.js';   // FX.1358

const SHOWN = 500;   // rows drawn in the tab; the files always hold them all

export function mountWelds(ctx) {
  const { ST, print, edit, selectIn, field, download, safeName, fileHost, rerender, describe } = ctx;
  const filler = mountFiller({ ST, print, edit, selectIn, field, redraw: (scope) => (scope === 'project' ? rerender() : ctx.renderProps()), say: (s) => repWin.tell(s) });   // weld-filler-ui.js
  const repWin = mountWeldReport({ ST, print, edit, download, safeName, selected: () => ctx.selected(), describe, filler });
  let tol = SPOT_TOL;
  let last = null;   // { model, file, added, refused } of the latest import

  const state = () => ST.model.state;
  const rows = () => weldRows(state(), ST.built, ST.marks);

  /** Class and treatment selects for one override (scope 'conn'|'asm'), with what applies now when nothing is chosen. */
  function overrideFields(scope, id, above, ref = '') {   // ref: the assembly a connection's welds are in
    const own = state().weldQc?.[scope]?.[id] || {};
    const set = (patch) => edit(tr('weld.undo.override'), (tx) => tx.setWeldOverride(scope, id, patch));
    const cls = selectIn([['', above.cls ? tr('weld.above', { value: above.cls }) : tr('weld.not-set')], ...CLASSES.map((c) => [c, c])], own.cls || '', (v) => set({ cls: v }));
    cls.dataset.weldClass = scope;
    const list = treatmentsOf(state());
    const treat = selectIn([['', above.treatment ? tr('weld.above', { value: above.treatment }) : tr('weld.treat.none')], ...list.map((x) => [x, x])], own.treatment || '', (v) => set({ treatment: v }));
    treat.dataset.weldTreatment = scope;
    return [...field(tr('weld.f.class'), cls), ...field(tr('weld.f.treatment'), treat), ...filler.fields(scope, id, scope === 'conn' ? { asm: ref } : {})];
  }

  function connBlock(c) {
    if (!ST.built.welds.some((w) => w.conn === c.id)) return [];
    const main = ST.built.welds.find((w) => w.conn === c.id).between[1];
    const above = effective(state(), { conn: null, asm: ST.marks.asmOf.get(main) });
    return [el('div', { className: 'dc-props dc-block', dataset: { weldBlock: 'conn' } }, el('p', { className: 'dc-sub' }, tr('weld.block.conn')), ...overrideFields('conn', c.id, above, ST.marks.asmOf.get(main)), ...filler.jointNotes(ST.built.welds.filter((w) => w.conn === c.id)))];
  }
  /** The filler metal of a weld put in by hand: its class and its treatment are those of its joint or its assembly. */
  function handBlock(id) {
    const w = ST.built.welds.find((x) => x.hand === id); if (!w) return [];
    return [el('div', { className: 'dc-props dc-block', dataset: { weldBlock: 'weld' } }, ...filler.fields('weld', id, { conn: w.conn, asm: ST.marks.asmOf.get(w.between[1]) }), ...filler.jointNotes([w]))];
  }
  /** One block per welded assembly these parts belong to. */
  function assemblyBlocks(partIds) {
    const mains = [...new Set(partIds.map((id) => ST.marks.asmOf.get(id)).filter(Boolean))];
    const welded = new Set(ST.built.welds.map((w) => ST.marks.asmOf.get(w.between[1])));
    return mains.filter((id) => welded.has(id)).map((id) => el('div', { className: 'dc-props dc-block', dataset: { weldBlock: 'asm' } },
      el('p', { className: 'dc-sub' }, tr('weld.block.asm', { mark: ST.marks.asmMark.get(id) || '' })),
      ...overrideFields('asm', id, effective(state(), {})),
      el('p', { className: 'dc-note span' }, tr('weld.block.asm.note'))));
  }

  const SEVERAL = '\u0001';   // never a treatment: control characters are stripped from those
  const NAMED = 8;   // skipped items named in the status line; the rest are counted

  /** MW.705: Class and Treatment for a selection of several; a value they do not share shows "Several" and is left alone. */
  function manyBlock(refs) {
    const { targets, skipped } = manyTargets(state(), ST.built, ST.marks, refs);
    if (!targets.length) return [];
    const list = treatmentsOf(state());
    const fieldFor = (key, label, options) => {
      const own = new Set(targets.map((x) => x.own[key]));
      const above = new Set(targets.map((x) => x.above[key]));
      const same = above.size === 1 ? [...above][0] : '';
      let none;
      if (key === 'cls') {
        const project = state().weldQc?.cls || '';
        none = same && same !== project ? tr('weld.above', { value: same }) : project && same === project ? tr('weld.many.default-is', { value: project }) : tr('weld.many.default');
      } else none = same ? tr('weld.above', { value: same }) : above.size > 1 ? tr('weld.many.above') : tr('weld.treat.none');
      const mixed = own.size > 1;
      const s = selectIn([['', none], ...options.map((x) => [x, x])], mixed ? '' : [...own][0], (v) => {
        if (v === SEVERAL) return;
        const now = manyTargets(state(), ST.built, ST.marks, refs);
        if (edit(tr('weld.undo.override'), (tx) => tx.setWeldOverrides(now.targets, { [key]: v })) === null) return;
        const names = now.skipped.slice(0, NAMED).map((r) => describe(r).replace(/\.$/, '')).join('; ');
        const more = now.skipped.length > NAMED ? ' ' + tr('weld.many.more', { n: now.skipped.length - NAMED }) : '';
        print(tr('weld.many.done', { field: label, n: now.targets.length }) + (now.skipped.length ? ' ' + tr('weld.many.skipped', { names: names + more }) : ''));
      });
      if (mixed) { s.prepend(el('option', { value: SEVERAL, className: 'dc-varies', disabled: true }, tr('weld.many.several'))); s.value = SEVERAL; s.classList.add('dc-varies'); }
      s.dataset.weldMany = key;
      return field(label, s);
    };
    return [el('div', { className: 'dc-props dc-block', dataset: { weldBlock: 'many' } }, el('p', { className: 'dc-sub' }, tr('weld.block.many', { n: targets.length })),
      ...fieldFor('cls', tr('weld.f.class'), CLASSES), ...fieldFor('treatment', tr('weld.f.treatment'), list), ...filler.manyFields(targets, (label, n) => print(tr('weld.many.done', { field: label, n }))),
      el('p', { className: 'dc-note span' }, tr('weld.block.many.note')))];
  }

  const stem = () => safeName() + ' ' + tr('weld.file');
  async function exportList(kind) {
    const list = rows();
    if (!list.length) { print(tr('weld.none')); return; }
    const ok = kind === 'json' ? await download(stem() + '.json', weldJson(list, state().name), 'application/json')
      : await download(stem() + '.csv', '﻿' + weldCsv(list, ST.inForce.dims), 'text/csv');
    if (ok) print(tr('weld.saved', { n: list.length }));
  }

  /** Reads one CSV file of points into the model (one undo step). */
  async function readSpots(file) {
    if (file.size > 5 * 1024 * 1024) { print(tr('weld.spot.too-big')); return; }
    let text;
    try { text = await file.text(); } catch (err) { print(tr('file.open.failed', { error: err.message || String(err) })); return; }
    const model = ST.model;
    const { add, refused } = planSpots(ST.built.parts, state().spotWelds, text, tol);
    last = { model, file: file.name, added: add.length, refused };
    ST.reportTab = 'welds';
    if (add.length && edit(tr('weld.undo.spots'), (tx) => tx.addSpotWelds(add)) === null) return;
    rerender();
    print(tr('weld.spot.read', { n: add.length, refused: refused.length }));
  }
  async function pickSpots() {
    let files;
    try { files = await fileHost.openFile({ types: [{ description: 'CSV', extensions: ['.csv', '.txt'] }] }); } catch (err) { print(tr('file.open.failed', { error: err.message || String(err) })); return; }   // i18n-ignore (a file type label)
    if (files?.[0]) await readSpots(files[0]);
  }

  const button = (label, data, onclick, cls = 'dc-linkbtn') => el('button', { type: 'button', className: cls, dataset: { [data]: '' }, onclick }, label);
  const head = (title, ...more) => el('div', { className: 'dc-rep-head' }, el('h3', {}, title), ...more);
  const why = { number: 'weld.spot.why.number', diameter: 'weld.spot.why.diameter', off: 'weld.spot.why.off', dup: 'weld.spot.why.dup', max: 'weld.spot.why.max' };

  const inUnits = (fn) => withUnits(ST.inForce.dims, fn);   // the list follows the drawings' units
  function panel() {
    const s = state(), list = rows(), out = [];
    out.push(head(tr('weld.title', { n: list.length }), button(tr('wrep.open') + '…', 'weldReportOpen', () => repWin.open(), 'btn-line btn-sm-dc'), button(tr('weld.export.csv'), 'weldCsv', () => exportList('csv')), button(tr('weld.export.json'), 'weldJson', () => exportList('json')), button(tr('xlsx.link'), 'listsXlsx', () => ctx.exportXlsx()), button(tr('orep.link'), 'ownReportsOpen', () => ST.ownReports.open())));
    const cls = selectIn([['', tr('weld.not-set')], ...CLASSES.map((c) => [c, c])], s.weldQc?.cls || '', (v) => { if (edit(tr('weld.undo.class'), (tx) => tx.setWeldClass(v)) !== null) print(v ? tr('weld.class.set', { cls: v }) : tr('weld.class.cleared')); });
    cls.dataset.weldProjectClass = '';
    out.push(el('div', { className: 'dc-props' }, ...field(tr('weld.f.project-class'), cls)));
    out.push(el('p', { className: 'dc-note' }, tr('weld.class.note')));

    out.push(...filler.panel());

    const names = treatmentsOf(s);
    const setList = (v) => edit(tr('weld.undo.treatments'), (tx) => tx.setWeldTreatments(v));
    const input = el('input', { type: 'text', className: 'dc-input', maxLength: 40, 'aria-label': tr('weld.treat.new'), placeholder: tr('weld.treat.new'), dataset: { weldTreatNew: '' } });
    const addOne = () => { const v = input.value.trim(); if (v && !names.includes(v)) { input.value = ''; input.blur(); setList([...names, v]); } };
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); addOne(); } });
    out.push(head(tr('weld.treat.title')),
      el('ul', { className: 'dc-list', dataset: { weldTreatments: '' } }, ...names.map((x) => el('li', {}, el('span', { className: 'dc-ellip' }, x),
        el('button', { type: 'button', className: 'shell-x', title: tr('weld.treat.remove', { name: x }), 'aria-label': tr('weld.treat.remove', { name: x }), onclick: () => setList(names.filter((y) => y !== x)) }, el('i', { className: 'bi bi-x-lg', 'aria-hidden': 'true' }))))),
      el('div', { className: 'dc-row' }, input, button(tr('weld.treat.add'), 'weldTreatAdd', addOne, 'btn-line btn-sm-dc'),
        s.weldQc?.treatments ? button(tr('weld.treat.reset'), 'weldTreatReset', () => setList(null)) : null),
      el('p', { className: 'dc-note' }, tr('weld.treat.note')));

    const tolIn = el('input', { type: 'number', className: 'dc-input', min: '0', max: '100', step: 'any', value: String(tol), dataset: { weldTol: '' } });
    tolIn.addEventListener('change', () => { const v = Number(tolIn.value); if (tolIn.value !== '' && v >= 0 && v <= 100) tol = v; else tolIn.value = String(tol); });
    out.push(head(tr('weld.spot.title', { n: (s.spotWelds || []).length }), button(tr('weld.spot.import'), 'weldSpots', pickSpots, 'btn-line btn-sm-dc'),
      s.spotWelds?.length ? button(tr('weld.spot.remove-all'), 'weldSpotsClear', () => { if (edit(tr('weld.undo.spots-remove'), (tx) => tx.removeSpotWelds(null)) !== null) print(tr('weld.spot.removed')); }) : null),
      el('div', { className: 'dc-props' }, ...field(tr('weld.spot.tol'), tolIn)),
      el('p', { className: 'dc-note' }, tr('weld.spot.note')));
    if (last && last.model === ST.model && last.refused.length) {
      out.push(el('p', { className: 'dc-note', dataset: { weldRefusedHead: '' } }, tr('weld.spot.refused', { n: last.refused.length, file: last.file })),
        el('ul', { className: 'dc-msgs', dataset: { weldRefused: '' } }, ...last.refused.slice(0, 200).map((r) => el('li', {}, tr('weld.spot.line', { line: r.line, text: r.text, why: tr(why[r.why]) })))));
    }
    if (s.spotWelds?.length) {
      out.push(el('ul', { className: 'dc-list', dataset: { weldSpotList: '' } }, ...s.spotWelds.slice(0, 200).map((w, i) => {
        const label = tr('weld.spot.item', { name: w.name || String(i + 1), mark: ST.marks.partMark.get(w.on) || tr('weld.spot.no-plate'), at: inUnits(() => w.p.map((v) => (dimStyle().units === 'ftin' ? lenText(v) : fmt(v))).join(', ')) });
        return el('li', {}, el('span', { className: 'dc-ellip' }, label),
          el('button', { type: 'button', className: 'shell-x', title: tr('weld.spot.remove', { name: w.name || String(i + 1) }), 'aria-label': tr('weld.spot.remove', { name: w.name || String(i + 1) }), onclick: () => edit(tr('weld.undo.spots-remove'), (tx) => tx.removeSpotWelds([w.id])) }, el('i', { className: 'bi bi-x-lg', 'aria-hidden': 'true' })));
      })));
    }

    out.push(...ctx.handUi.list());   // hand-weld-ui.js
    out.push(head(tr('weld.list.title')));
    { const n = unlisted(ST.built); if (n) out.push(el('p', { className: 'dc-note' }, tr('weld.unlisted', { n }))); }
    if (!list.length) out.push(el('p', { className: 'dc-note' }, tr('weld.none')));
    else {
      const numeric = new Set(['size', 'length', 'x', 'y', 'z', 'kg', 'line', 'size2', 'len', 'pitch', 'dim', 'thin', 'thick']), cols = columnsOf(list);
      out.push(el('table', { className: 'dc-table', dataset: { weldTable: '' } },
        el('thead', {}, el('tr', {}, ...cols.map((c) => el('th', { scope: 'col', className: numeric.has(c) ? 'n' : '' }, inUnits(() => headText(tr('weld.col.' + c))))))),
        el('tbody', {}, ...list.slice(0, SHOWN).map((r) => el('tr', {}, ...cols.map((c) => el('td', { className: numeric.has(c) ? 'n' : '' }, inUnits(() => cellText(r, c)))))))));
      if (list.length > SHOWN) out.push(el('p', { className: 'dc-note' }, tr('weld.list.more', { n: SHOWN, total: list.length })));
    }
    out.push(el('p', { className: 'dc-note' }, tr(inUnits(() => dimStyle().units) === 'ftin' ? 'weld.list.note-ftin' : 'weld.list.note')));
    out.push(...inUnits(() => metalNote(list)).map((n) => el('p', { className: 'dc-note' }, n)));
    out.push(...(ST.prep?.panel() || []));   // FX.1153 / FX.1154: the preparation list
    return out;
  }

  /** The marks the 3D view draws, hidden phases left out. */
  const marksFor = (hidden, off = null) => (state().spotWelds || []).filter((w) => { const p = ST.built.byId.get(w.on); return !hidden.has(p?.phase) && !(p && off?.(pieceKey(p))); }).map((w) => ({ p: w.p, label: w.name || '' }));
  /** FX.1358: the edge welds as lines for the 3D view. */
  const linesFor = (hidden, off = null) => (state().edgeWelds || []).map((w) => { const p = ST.built.byId.get(w.on); return p && !hidden.has(p.phase) && !off?.(pieceKey(p)) ? edgeWeldPath(p, w)?.pts : null; }).filter(Boolean);

  return { panel, handBlock, openReport: () => repWin.open(), changed: () => repWin.changed(), connBlock, assemblyBlocks, manyBlock, exportList, readSpots, marksFor, linesFor };
}
