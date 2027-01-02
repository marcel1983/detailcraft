/* SPDX-License-Identifier: Apache-2.0 */
/**
 * report-panel-ui.js: detailcraft.js's 3 bindings for this topic, moved out of start() unchanged (0.11 PERF.71 round two + PERF.78 panel sections, perf-finish-11 r2 civil-detail; no behaviour change).
 * mountReportPanel(ctx) is called once by start(); ctx carries what the closure shared with this code: values by name, and
 * accessors for the variables start() assigns (read and written as ctx.<name>, exactly as the closure's own variable was).
 */
import { withUnits, headText, weightText, weightCols } from './dim-style.js';
import { dcProblems } from './problems-detailcraft.js';
import { lazyStrings as langStrings } from './i18n.js';
let langStringsOnce = null;
import { el } from './ui-util.js';
import { mountReportTabs } from './report-tabs.js';
import { longList } from './long-list.js';
import { t as tr } from './i18n.js';
import { bomTables, fastenerNotes } from './marks.js';
import { studList } from './studs.js';
import { byName } from './conn-names.js';
import { reportTables, phaseReport } from './report.js';
import { barLabel, scheduleTable, SCHEDULE_NUMERIC } from './rebar.js';
import { barOf as rcBarOf } from './rc-detail.js';   // MW.1795
import { tieNotes } from './rc-ties.js';
import { listFrame } from './rc-frame.js';
import { coverTables, madeOf, NUMERIC, BY } from './cover/cover-list.js';
import { masonryTables, wallsOf, NUMERIC as MASONRY_NUMBERS } from './mas/mas-list.js';
import { coverMarks, isCoverMark } from './cover/marks.js';

export function mountReportPanel(ctx) {
  const { ST, ui, setTool, select, refForPart, nestPanel, root } = ctx;

  /** The link to the workbook with every list (lists-xlsx.js), beside each list's own CSV. */
  const excel = () => el('button', { type: 'button', className: 'dc-linkbtn', dataset: { listsXlsx: '' }, title: tr('xlsx.hint'), onclick: ctx.exportXlsx }, tr('xlsx.link')), ownReports = () => el('button', { type: 'button', className: 'dc-linkbtn', dataset: { ownReportsOpen: '' }, title: tr('orep.menu.title'), onclick: () => ST.ownReports.open() }, tr('orep.link'));

  const tabs = mountReportTabs(root, { now: () => ST.reportTab, open(id) { ST.reportTab = id; renderReport(); } });

  function renderReport() {
    tabs.sync(); if (ST.reportTab !== 'autopilot') ST.autopilot?.views.away();
    tabs.count('problems', ST.built.problems.length);
    { const f = ST.clashFollow?.last(), n = f ? f.count.new : ST.clashRes?.clashes.length; tabs.count('clashes', n); }
    const out = [];
    if (ST.reportTab === 'problems') {
      // 0.7.1 → 0.8: with the shell's Problems panel, a line that opens it, and the problems accepted there marked here
      const sharedIds = window.ccProblems && ST.problemsSync ? dcProblems(ST.built, ST.model.state, { strings: (langStringsOnce ||= langStrings()) }).map((p) => 'detailcraft.build:' + p.code + ':' + (p.about[0] ? p.about[0].kind + ':' + p.about[0].id : '') + (p.part ? '#' + p.part : '')) : null;
      if (sharedIds && ST.built.problems.length) out.push(el('p', { className: 'dc-note', dataset: { problemsShared: '' } }, tr('problems.tab.shared'), ' ', el('button', { type: 'button', className: 'dc-linkbtn', onclick: () => window.ccProblems.open() }, tr('problems.tab.open'))));
      out.push(el('p', { className: 'dc-note', role: 'status', hidden: !ST.late.busy(), dataset: { lateNote: '' } }, tr('problems.checking')));
      if (!ST.built.problems.length) out.push(el('p', { className: 'dc-note' }, tr('app.rep.problems.none')));
      else out.push(...longList(el('ul', { className: 'dc-msgs' }), ST.built.problems, (x, i) => {
        const ref = x.ref?.startsWith('m') ? { kind: 'member', id: x.ref } : x.ref?.startsWith('j') ? { kind: 'conn', id: x.ref } : x.ref?.startsWith('f') ? { kind: 'footing', id: x.ref } : x.ref?.startsWith('s') ? { kind: 'stair', id: x.ref } : x.ref?.startsWith('y') ? { kind: 'weld', id: x.ref } : null;
        const acc = sharedIds && window.ccProblems.store.get(sharedIds[i])?.accepted;
        return el('li', { className: (x.hard ? 'is-hard' : '') + (acc ? ' is-accepted' : '') }, byName(x.text, ST.model.state, ST.marks), acc ? el('span', { className: 'dc-note' }, ' ' + tr('problems.tab.accepted', { reason: acc.reason })) : null, ref ? el('button', { type: 'button', className: 'dc-linkbtn', onclick: () => { setTool('select'); select(ref); } }, tr('app.rep.select')) : null);
      }));
    } else if (ST.reportTab === 'bom') {
      const t = bomTables(ST.marks, ST.built.bolts, ST.inForce.dims, ST.built), w = withUnits(ST.inForce.dims, weightCols);
      out.push(el('div', { className: 'dc-rep-head' }, el('h3', {}, withUnits(ST.inForce.dims, () => headText(tr(w.gross ? 'app.rep.parts' : 'app.rep.parts.net', { kg: weightText(w.gross ? t.totalWeight : t.totalNet) })))), el('button', { type: 'button', className: 'dc-linkbtn', onclick: ctx.exportBom }, tr('app.rep.csv')), excel(), ownReports()),
        el('p', { className: 'dc-note', dataset: { weightsShown: '' } }, tr(w.gross ? (w.net ? 'wt.shown.both' : 'wt.shown.gross') : 'wt.shown.net')));
      const kept = (ST.model.state.keptMarks || []).filter((k) => !isCoverMark(k)).length, all = ST.marks.parts.length + ST.marks.assemblies.length + new Set(ST.marks.footingMark.values()).size;
      const now = kept ? new Set([...ST.marks.parts.map((x) => 'part:' + x.mark), ...ST.marks.assemblies.map((x) => 'asm:' + x.mark), ...[...ST.marks.footingMark.values()].map((x) => 'foot:' + x)]) : null, free = kept ? all - ST.model.state.keptMarks.filter((k) => now.has(k.id)).length : all;
      const link = (key, n, label, title, onclick) => el('button', { type: 'button', className: 'dc-linkbtn', dataset: { [key]: '' }, title, onclick }, label);
      if (all) out.push(el('p', { className: 'dc-note' }, link('markRules', all, tr('mrule.menu'), tr('mrule.menu.title'), () => ST.markRules.open()), ' · ', tr('marks.kept.' + (kept ? 'some' : 'none'), { n: all - free, all }), ' ', ...(free ? [link('marksKeep', free, tr('marks.kept.keep'), tr('marks.kept.keep.hint'), () => ctx.keepMarks(true)), ' '] : []), ...(kept ? [link('marksRenumber', kept, tr('marks.kept.release'), tr('marks.kept.release.hint'), () => ctx.keepMarks(false))] : [])));
      out.push(table(t.parts, t.numeric.parts, (row) => { const p = ST.marks.parts.find((x) => x.mark === row[0]); return p ? refForPart(p.ids[0]) : null; }));
      out.push(el('div', { className: 'dc-rep-head' }, el('h3', {}, tr('app.rep.assemblies'))), table(t.assemblies, t.numeric.assemblies));
      out.push(el('div', { className: 'dc-rep-head' }, el('h3', {}, tr('app.rep.bolts')), ST.built.bolts.length ? el('button', { type: 'button', className: 'dc-linkbtn', dataset: { siteBoltsOpen: '' }, title: tr('sbolt.menu.title'), onclick: () => ST.siteBolts.open() }, tr('sbolt.link')) : ''), table(t.bolts, t.numeric.bolts), ...fastenerNotes(ST.built.bolts, studList(ST.built)).map((n) => el('p', { className: 'dc-note' }, n)));
    } else if (ST.reportTab === 'sheets') {
      out.push(...coverPanel());
    } else if (ST.reportTab === 'masonry') {
      out.push(...masonryPanel());
    } else if (ST.reportTab === 'welds') {
      out.push(...(ST.welds ? ST.welds.panel() : []));   // MW.659
    } else if (ST.reportTab === 'clashes') {
      out.push(...ctx.clashPanel());
    } else if (ST.reportTab === 'nest') {
      out.push(...nestPanel());
    } else if (ST.reportTab === 'supply') {
      out.push(...ST.supply.panel());
    } else if (ST.reportTab === 'backgrounds') {
      out.push(...ST.refUi.panel());
    } else if (ST.reportTab === 'clouds') {
      out.push(...ST.pcUi.panel());
    } else if (ST.reportTab === 'refmodels') {
      out.push(...ST.rmUi.panel());
    } else if (ST.reportTab === 'compare') {
      out.push(...ST.compareUi.panel());
    } else if (ST.reportTab === 'topics') {
      out.push(...ST.bcfUi.panel());
    } else if (ST.reportTab === 'prod') {
      out.push(...ST.prodUi.panel());
    } else if (ST.reportTab === 'pnest') {
      out.push(...ST.nestUi.panel());
    } else if (ST.reportTab === 'framing') {
      out.push(...ST.framing.panel());
    } else if (ST.reportTab === 'foundation') {
      out.push(...ST.foundation.panel());
    } else if (ST.reportTab === 'corbel') {
      out.push(...ST.corbel.panel());   // MW.1055
    } else if (ST.reportTab === 'dapped') {
      out.push(...ST.dapped.panel());   // MW.1413
    } else if (ST.reportTab === 'rc') {
      out.push(...ST.rcUi.panel());
    } else if (ST.reportTab === 'congestion') {
      out.push(...ST.congestion.panel());
    } else if (ST.reportTab === 'autopilot') {
      out.push(...ST.autopilot.panel());
    } else if (ST.reportTab === 'erection') {
      out.push(...ST.erection.panel());
    } else if (ST.reportTab === 'analysis') {
      out.push(...(ST.analysis ? ST.analysis.panel() : []));
    } else if (ST.reportTab === 'phases') {
      const T = reportTables(phaseReport(ST.model.state, ST.built, ST.marks, ST.schedule), ST.inForce.dims);
      out.push(el('div', { className: 'dc-rep-head' }, el('h3', {}, tr('rep.summary')),
        el('button', { type: 'button', className: 'dc-linkbtn', dataset: { repCsv: '' }, onclick: ctx.exportReport }, tr('rep.csv')),
        el('button', { type: 'button', className: 'dc-linkbtn', dataset: { repPdf: '' }, onclick: ctx.exportReportPdf }, tr('rep.pdf')), excel(), ownReports()));
      out.push(table(T.summary, T.numeric.summary));
      if (T.volume) {
        const V = T.volume, h3 = (k) => el('div', { className: 'dc-rep-head' }, el('h3', { dataset: { volume: k } }, tr('bar2.vol.title.' + k)));
        if (V.order.length) out.push(h3('order'), table(V.order, V.numeric.order)); out.push(...V.notes.map((n) => el('p', { className: 'dc-note' }, n))); if (V.list.length) out.push(h3('list'), table(V.list, V.numeric.list));
      }
      for (const p of T.phases) {
        out.push(el('div', { className: 'dc-rep-head' }, el('h3', {}, p.title)), table(p.parts, T.numeric.parts));
        if (p.bolts.length > 1) out.push(table(p.bolts, T.numeric.bolts));
      }
      out.push(...T.notes.map((n) => el('p', { className: 'dc-note' }, n)));
    } else {
      const rows = scheduleTable(ST.schedule.rows, { codes: ST.settings.shapeCodes, naming: ST.settings.barNames, names: ST.barTables?.names(), fittings: ST.schedule.fittings, barOf: rcBarOf });
      out.push(el('div', { className: 'dc-rep-head' }, el('h3', {}, tr('app.rep.bending2', { codes: tr('app.codes.' + ST.settings.shapeCodes) })), el('button', { type: 'button', className: 'dc-linkbtn', onclick: ctx.exportBending }, tr('app.rep.csv')), ...(ST.barTables?.links() || [])));
      out.push(...tieNotes(ST.rcb, (n) => barLabel(n, ST.settings.barNames)).map((s) => el('p', { className: 'dc-note', dataset: { tieNote: '' } }, el('strong', {}, s))));   // before the list: it is read first
      if (ST.schedule.rows.length) out.push(...listFrame(ST.model.state).map((s) => el('p', { className: 'dc-note', dataset: { listFrame: '' } }, s)));
      out.push(...(ST.barSent?.lines() || []));   // the lists of bars that were sent
      if (ST.schedule.rows.length) out.push(table(rows, SCHEDULE_NUMERIC), ...(ST.barTables?.more(table) || []));
      else out.push(el('p', { className: 'dc-note' }, tr('app.rep.bending.none')));
    }
    ui.report.replaceChildren(...out);
  }
  let by = 'all';   // how the sheets of roofs and walls are counted
  /** The sheets of roofs and walls to order (cover/cover-list.js): one list, or one for each surface or phase. */
  function coverPanel() {
    const X = { state: ST.model.state, built: ST.built }, list = madeOf(X); if (!list.length) return [el('p', { className: 'dc-note', dataset: { sheetsNone: '' } }, tr('clist.none', { menu: tr('cover.menu') }))];
    const many = [...new Set(list.map((m) => m.w.phase || 1))].length > 1, can = BY.filter((k) => (k === 'surface' ? list.length > 1 : k === 'phase' ? many : true)); if (!can.includes(by)) by = 'all';
    const pick = el('select', { className: 'dc-select', 'aria-label': tr('clist.by'), dataset: { sheetsBy: '' }, onchange: () => { by = pick.value; renderReport(); ui.report.querySelector('[data-sheets-by]')?.focus(); } }, ...can.map((k) => el('option', { value: k }, tr('clist.by.' + k)))); pick.value = by;
    const T = coverTables(X, { by, dims: ST.inForce.dims }), K = coverMarks(X.state, X.built), marks = [...K.rows, ...K.trims, ...(K.gutters || []), ...(K.downs || []), ...(K.stops || [])], note = (s) => el('p', { className: 'dc-note' }, s), notes = [...new Set(T.flatMap((g) => g.notes))];
    const ref = (row) => { const k = marks.find((x) => x.mark === row[0]), id = k?.ids[0]; return id ? { kind: 'cover', id: id.split('.')[0], key: id.slice(id.indexOf('.') + 1) } : null; };
    const out = [el('div', { className: 'dc-rep-head' }, el('h3', {}, tr('clist.sheets')), ...(can.length > 1 ? [pick] : []), el('button', { type: 'button', className: 'dc-linkbtn', dataset: { sheetsCsv: '' }, onclick: () => ctx.exportCovers(null, by) }, tr('app.rep.csv')), excel(), ownReports())];
    for (const g of T) {
      if (T.length > 1) out.push(el('div', { className: 'dc-rep-head' }, el('h3', {}, g.title)));
      if (g.sheets.length > 1) out.push(table(g.sheets, NUMERIC.sheets, ref, (r) => ST.coverUi.showSheet(r)), el('p', { className: 'dc-note', dataset: { sheetsSum: g.key } }, g.sum));
      if (g.trims) out.push(el('div', { className: 'dc-rep-head', dataset: { sheetsTrims: '' } }, el('h3', {}, tr('clist.trims'))), table(g.trims, NUMERIC.trims, ref, (r) => ST.coverUi.showSheet(r)), ...(g.widths.length > 1 ? [el('div', { className: 'dc-rep-head' }, el('h3', {}, tr('clist.widths'))), table(g.widths, NUMERIC.widths)] : []));
      for (const k of ['gutters', 'downs', 'small']) if (g[k]?.length > 1) out.push(el('div', { className: 'dc-rep-head', dataset: { sheetsDrains: k } }, el('h3', {}, tr('clist.drain.' + k))), table(g[k], NUMERIC[k], ...(k === 'small' ? [] : [ref, (r) => ST.coverUi.showSheet(r)])));
      if (g.stops) out.push(el('div', { className: 'dc-rep-head', dataset: { sheetsStops: '' } }, el('h3', {}, tr('clist.stops'))), table(g.stops, NUMERIC.stops, ref, (r) => ST.coverUi.showSheet(r)));
      if (g.opens) out.push(el('div', { className: 'dc-rep-head', dataset: { sheetsOpens: '' } }, el('h3', {}, tr('clist.deck.opens'))), table(g.opens, NUMERIC.opens));
      if (g.screws.length > 1) out.push(el('div', { className: 'dc-rep-head' }, el('h3', {}, g.fixing || tr(g.clips ? 'clist.fixing' : 'clist.screws'))), table(g.screws, NUMERIC.screws));
    }
    return [...out, ...notes.map(note)];
  }
  let blocksBy = 'all';   // how the walls of block and brick are counted
  function masonryPanel() {
    const X = { state: ST.model.state, built: ST.built }, list = wallsOf(X); if (!list.length) return [el('p', { className: 'dc-note', dataset: { masonryNone: '' } }, tr('mas.list.none', { menu: tr('mas.name') }))];
    const can = ['all', ...(list.length > 1 ? ['wall'] : []), ...(new Set(list.map((w) => w.phase || 1)).size > 1 ? ['phase'] : [])]; if (!can.includes(blocksBy)) blocksBy = 'all';
    const pick = el('select', { className: 'dc-select', 'aria-label': tr('clist.by'), dataset: { masonryBy: '' }, onchange: () => { blocksBy = pick.value; renderReport(); ui.report.querySelector('[data-masonry-by]')?.focus(); } }, ...can.map((k) => el('option', { value: k }, tr(k === 'wall' ? 'mas.list.by.wall' : 'clist.by.' + k)))); pick.value = blocksBy;
    const T = masonryTables(X, { by: blocksBy, dims: ST.inForce.dims }), note = (s) => el('p', { className: 'dc-note' }, s), heading = (k) => el('div', { className: 'dc-rep-head', dataset: { masonryList: k } }, el('h3', {}, tr('mas.list.' + k)));
    const out = [el('div', { className: 'dc-rep-head' }, el('h3', {}, tr('mas.names')), ...(can.length > 1 ? [pick] : []), el('button', { type: 'button', className: 'dc-linkbtn', dataset: { masonryCsv: '' }, onclick: () => ctx.exportMasonry(null, blocksBy) }, tr('app.rep.csv')), excel(), ownReports(), ...(list.some((w) => w.way === 'confined') ? [el('button', { type: 'button', className: 'dc-linkbtn', dataset: { masonryBars: '' }, onclick: () => ST.rcUi.openSheets(null) }, tr('rc.sheets.open'))] : [])), note(tr('mas.limits'))];
    for (const g of T) { if (T.length > 1) out.push(el('div', { className: 'dc-rep-head' }, el('h3', {}, g.title))); const walls = list.filter((w) => blocksBy === 'all' || (blocksBy === 'wall' ? w.id === g.key : String(w.phase || 1) === g.key)); for (const k of ['walls', 'cuts', 'buy', 'concrete']) if (g[k]?.length > 1) out.push(heading(k), table(g[k], MASONRY_NUMBERS[k], ...(k === 'walls' ? [(row) => { const i = g.walls.indexOf(row) - 1; return walls[i] ? { kind: 'masonry', id: walls[i].id } : null; }] : []))); }
    return [...out, ...[...new Set(T.flatMap((g) => g.notes.slice(1)))].map(note)];
  }
  /** A table's total row, in whichever words the reports wrote it (marks.js, rebar.js, report.js). */
  const isTotal = (c) => [tr('marks.total'), tr('rebar.total'), tr('rep.total')].includes(c);
  function table(rows, numeric = [], refOf = null, go = (ref) => { setTool('select'); select(ref); }) {
    const [head, ...body] = rows;
    const n = new Set(numeric);
    return el('table', { className: 'dc-table' },
      el('thead', {}, el('tr', {}, ...head.map((h, i) => el('th', { className: n.has(i) ? 'n' : '', scope: 'col' }, h)))),
      el('tbody', {}, ...body.map((r) => el('tr', { className: r.isTotal || isTotal(r[0]) ? 'total' : '' }, ...r.map((c, i) => {
        if (i === 0 && refOf && !r.isTotal && !isTotal(r[0])) { const ref = refOf(r); if (ref) return el('td', {}, el('button', { type: 'button', className: 'dc-linkbtn', onclick: () => go(ref) }, c)); }
        return el('td', { className: n.has(i) ? 'n' : '' }, c);
      })))));
  }

  return { renderReport, table, tabs };
}
