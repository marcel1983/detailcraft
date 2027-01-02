/* SPDX-License-Identifier: Apache-2.0 */
/**
 * export-ui.js: detailcraft.js's 12 bindings for this topic, moved out of start() unchanged (0.10 PERF.71, code-mains-10; no behaviour change).
 * mountExports(ctx) is called once by start(); ctx carries what the closure shared with this code: values by name, and
 * accessors for the variables start() assigns (read and written as ctx.<name>, exactly as the closure's own variable was).
 */
import { distinctNames } from './file-names.js';
import { t as tr } from './i18n.js';
import { writeIfc, gridsLeftOut } from './ifc.js';
import { IFC_CHOICES, exportInSchema, lastChoice, noteLines, rememberChoice } from './ifc/export-schema.js';
import { ncRefusal, writeNc1 } from './nc1.js';
import { ncFile } from './nc-file.js';
import { ncSet, hasSign } from './nc-set.js';
import { steelRefusal } from './on-steel.js';
import { optionsNow, readMachines } from './nc-machine.js';
import { mountNc } from './nc-ui.js';
import { cutFiles, cutRefused } from './cutfile.js';   // FX.852: DXF cutting files of the plates
import { zip } from './zip.js';
import { bomTables, fastenerNotes } from './marks.js';
import { studList } from './studs.js';
import { sectionsCsv, toCsv } from './csv.js';
import { writeXlsx } from './xlsx.js';
import { hasLists, listSheets } from './lists-xlsx.js';
import { coverCsv, countCovers, countTrims, countDrains, madeOf } from './cover/cover-list.js';
import { masonryCsv, wallsOf } from './mas/mas-list.js';
import { codeFor, codeText } from './codes/codes.js';
import { coverNotes, coverParts } from './cover/cover-ifc.js';
import { cutListTables, plateCutTable, plateSheetTable } from './nest.js';
import { spliceNc, spliceTable } from './splice-nc.js';
import { withUnits, weightCols } from './dim-style.js';
import { phaseReport, reportCsv, reportSheets } from './report.js';
import { toPdf } from './pdf.js';
import { paperLabel } from './paper.js';
import { localDay, localStamp } from './local-date.js';
import { kissMetric, kissFile } from './kiss.js';
import { revsByNumber } from './issues.js';
import { barLabel, scheduleTable } from './rebar.js';
import { barNames } from './bar-rows.js';
import { barListOn } from './sheet-gen.js';
import { tieNotes, unbendable } from './rc-ties.js';
import { frameRows } from './rc-frame.js';
import { sheetsOfScope } from './scope.js';
import { barOf as rcBarOf } from './rc-detail.js';   // MW.1795

/** Is there anything an IFC file would hold: a part, a footing, concrete, a loose bar, one placed by hand or a surface with sheets? */
export const hasSolid = ({ built, model, rcb }) => !!(built.parts.length || model.state.footings.length || rcb?.items.length || rcb?.loose.length || rcb?.hand?.length || madeOf({ state: model.state, built }).some((m) => m.laid.pieces.length) || model.state.masonry?.length);

export function mountExports(ctx) {
  const { print, safeName, download, nestResult, ask } = ctx;

  // ---- exports ----
  // each takes a part of the job (scope.js), or none for all of it; what is not one, such as the click of a button, is none
  const of = (part) => (part?.built?.parts && part.marks ? part : { state: ctx.model.state, built: ctx.built, marks: ctx.marks, schedule: ctx.schedule, rcb: ctx.rcb, name: '' });
  const stem = (P) => safeName() + (P.name ? ' ' + P.name.replace(/[\\/:*?"<>|]+/g, '-') : '');
  /** 0.11 IFC43.2: the IFC version. `o.ifcSchema` (the Export set's answer) skips the question; null = the person cancelled. */
  async function pickIfcSchema(o) {
    if (o && IFC_CHOICES.includes(o.ifcSchema)) return o.ifcSchema;
    const last = lastChoice();
    const k = await ask({ title: tr('ifc.schema.label'), text: tr('ifc.schema.note.43'), buttons: [['cancel', tr('app.ask.cancel'), 'btn-line'], ['IFC4', tr('ifc.schema.4'), last === 'IFC4' ? 'btn-plot' : 'btn-line'], ['IFC4X3_ADD2', tr('ifc.schema.43'), last === 'IFC4X3_ADD2' ? 'btn-plot' : 'btn-line']] });
    if (!IFC_CHOICES.includes(k)) return null;
    rememberChoice(k);
    return k;
  }
  async function exportIfc(o = {}) {
    const P = of(o.part); if (!hasSolid({ built: P.built, model: { state: P.state }, rcb: P.rcb })) { print(tr('app.export.nothing')); return; }
    const schema = await pickIfcSchema(o);
    if (!schema) return;
    const now = new Date(); let txt;
    try { txt = writeIfc(P.state, P.built, P.marks, P.schedule, { now }); }
    catch (err) { print(String(err.message || err)); return; }
    const lost = gridsLeftOut(P.state), grids = lost ? tr('ifcout.warn.grids', { n: lost }) : '', ties = unbendable(P.rcb, (n) => barLabel(n, ctx.settings.barNames)), sheets = coverParts(P), note = [sheets ? tr('ifcout.note.covers', { n: sheets }) : '', ...coverNotes(P, P.scope).map((k) => tr('ifcout.note.' + k)), grids, ties].filter(Boolean).map((s) => ' ' + s).join('');
    if (schema !== 'IFC4') {
      const r = await exportInSchema(txt, schema);
      if (r.refused) { print(tr('ifc.schema.refused', { why: r.problems[0] ? r.problems[0].text : '' })); return; }
      txt = r.text.replace(/^(FILE_NAME\('(?:[^']|'')*',')[^']*/m, (all, name) => name + localStamp(now));   // the move to 4.3 writes the header again, with the UTC time
      if (!(await download(stem(P) + '.ifc', txt, 'application/x-step'))) return;
      print(tr('ifc.schema.exported', { version: tr('ifc.schema.43'), file: stem(P) + '.ifc' }) + (r.n ? ' ' + tr('ifc.schema.problems', { n: r.n }) + ' ' + noteLines(r, 3).join(' ') : '') + note, !!note);
      return;
    }
    if (!(await download(stem(P) + '.ifc', txt, 'application/x-step'))) return;
    const studs = [...(P.built.studs?.values() || [])].reduce((n, q) => n + q.at.length, 0);   // fasteners in the file as the bolts are (ifc.js)
    print(tr('app.export.ifc', { parts: P.built.parts.length, bolts: P.built.bolts.length + studs, footings: P.state.footings.length, bars: P.built.footings.reduce((s, f) => s + f.bars.reduce((t, g) => t + g.count, 0), 0) }) + note, !!note);
    const conf = P.rcb.masonry?.length ? ' ' + tr('mas.export.ifc', { n: P.rcb.masonry.length, bars: P.rcb.masonry.reduce((s, i) => s + i.res.groups.reduce((n, g) => n + g.count, 0), 0) }) : '';
    if (P.rcb.items.length || P.rcb.loose.length || P.rcb.hand?.length || conf) print(tr('app.export.ifc', { parts: P.built.parts.length, bolts: P.built.bolts.length + studs, footings: P.state.footings.length, bars: P.built.footings.reduce((s, f) => s + f.bars.reduce((t, g) => t + g.count, 0), 0) }) + (P.rcb.items.length || P.rcb.loose.length || P.rcb.hand?.length ? ' ' : '') + (!P.rcb.items.length && !P.rcb.loose.length && !P.rcb.hand?.length ? '' : tr('rc.export.ifc', { n: P.rcb.items.length, bars: P.rcb.items.reduce((s, i) => s + i.res.groups.reduce((t2, g) => t2 + g.count, 0), 0) + [...P.rcb.loose, ...(P.rcb.hand || [])].reduce((s, g) => s + g.count, 0) })) + conf + note, !!note);
  }
  // 0.7 XF.8 (session usd): the steel model as USD — usd-detailcraft.js on cc-usd (./usd/, lib/usd synced)
  async function exportUsd() {
    if (!ctx.built.parts.length) { print(tr('app.export.nothing')); return; }
    const k = await ask({ title: tr('usd.dialog.title'), text: tr('usd.export.lede'), buttons: [['cancel', tr('app.ask.cancel'), 'btn-line'], ['usda', tr('usd.dialog.format.usda'), 'btn-line'], ['usdc', tr('usd.dialog.format.usdc'), 'btn-line'], ['usdz', tr('usd.dialog.format.usdz'), 'btn-plot']] });
    if (!['usda', 'usdc', 'usdz'].includes(k)) return;
    try {
      const { steelUsd } = await import('./usd-detailcraft.js');
      const r = steelUsd(ctx.built, ctx.marks, { format: k, name: safeName(), masonry: !!ctx.model.state.masonry?.length });
      if (!(await download(safeName() + '.' + k, new Blob([r.data], { type: k === 'usda' ? 'model/vnd.usda' : k === 'usdz' ? 'model/vnd.usdz+zip' : 'application/octet-stream' })))) return;
      print(tr('usd.done', { name: safeName() + '.' + k, n: r.report.parts }) + (r.report.notes.some((k) => k !== 'sheets' && k !== 'masonry') ? ' ' + tr('usd.steel.not_in') : '') + (r.report.notes.includes('sheets') ? ' ' + tr('usd.steel.not_in.sheets') : '') + (r.report.notes.includes('masonry') ? ' ' + tr('usd.steel.not_in.masonry') : ''), r.report.notes.includes('sheets') || r.report.notes.includes('masonry'));
    } catch (err) { print(tr('usd.export.failed', { why: String(err.message || err) })); }
  }
  /** Where this computer keeps the choices of each NC machine (nc-machine.js); none in a test. */
  const ncStore = () => { try { return globalThis.localStorage || null; } catch { return null; } };
  /** The NC files of every part that can have one, by the machine that is set (nc-set.js ncSet); with shop splices in the cut list, also one for each piece to saw. */
  function ncFiles(opt = optionsNow(ncStore()), { built, marks } = ctx) {
    const order = ctx.model.state.name, write = (part, info) => ncFile(part, info, opt).text || null;
    return ncSet({ built, marks, order, opt, pieces: ctx.settings.nest.splice ? spliceNc(nestResult(undefined, { built, marks }), built, marks, { order, write }) : null });
  }
  // 0.8 round 3 (EG.40): "Send NC to a machine…". Studio's desktop shell offers `window.ccSendToMachine({ app, kind, files: [{ name, bytes }], note }) → Promise<{ ok, sent, error? }>`
  // (the dialog that picks the machine, studio_PART_3) and the bridge `cadcraftDesktop.machines`; without both the button stays hidden. Files are uploaded, never started from here.
  const machinesReady = () => !!(window.ccSendToMachine && window.cadcraftDesktop && window.cadcraftDesktop.machines);
  /** The marks of what is bought to size, such as grating: no file cuts it. */
  const boughtMarks = (P) => P.marks.parts.filter((r) => P.built.byId.get(r.ids[0])?.bought).map((r) => r.mark);
  /** Those of the marks with no NC file that have a hole or a cope which is not on the steel (on-steel.js): the rest are what a file cannot carry. */
  const offSteel = (made) => (made.rows || []).filter((r) => !r.text && r.part && !r.part.bought && steelRefusal(r.part)).map((r) => r.mark);
  /** What the person is told about the marks with no file, with no plate outlines and with no part mark in it. */
  const ncNotes = (made, off = new Set(offSteel(made))) => [['skipped2', made.skipped?.filter((m) => !off.has(m))], ['skipped4', [...off]], ['bought', made.bought], ['unmarked', made.unmarked], ['unsigned', made.unsigned]].map(([k, marks]) => (marks?.length ? ' ' + tr('app.export.nc.' + k, { marks: marks.join(', ') }) : '')).join('') + (made.renamed?.length ? ' ' + tr('mrule.files', { list: made.renamed.map((q) => q.join(' → ')).join(', ') }) : '');
  /** The NC files of some of the pieces (a lot: prod-part.js) and what is to be said of them. */
  const ncOf = (part) => { const made = ncFiles(undefined, part); return { files: made.files, notes: ncNotes(made) + ncMachine() }; };
  async function sendNc() {
    if (!machinesReady()) { print(tr('ncsend.none')); return; }
    const made = ncFiles(), { files } = made;
    if (!files.length) { print(tr(ctx.built.parts.length ? 'app.export.nc.none2' : 'app.export.nothing') + ncNotes(made)); return; }
    const enc = new TextEncoder();
    try {
      const r = await window.ccSendToMachine({ app: 'detailcraft', kind: 'nc1', files: files.map((f) => ({ name: f.name, bytes: typeof f.data === 'string' ? enc.encode(f.data) : f.data })), note: ctx.model.state.name });
      if (r && r.ok) print(tr('ncsend.done', { n: r.sent ?? files.length }) + ncNotes(made) + ' ' + tr('app.export.nc.check'));
      else if (r && r.cancelled) print(tr('ncsend.cancelled'));
      else print(tr('ncsend.failed', { error: String((r && r.error) || '') }));
    } catch (err) { print(tr('ncsend.failed', { error: String(err && err.message || err) })); }
  }
  /**
   * What an add-on's exporter gets from DetailCraft (add-on API `api.files.exporter`, docs/ADDONS-SPEC.md § 5.3; the first one is the Zeman export, DC.133):
   * { name (the file name stem), order (the model's name: the order line of the NC files), built, marks, selection: [ids of the selected parts],
   *   ncRefusal(part), writeNc(part, { order, mark, count, phase }) (nc1.js), zip(files) }. Its write() returns the file's data, or
   * { data, name?, message? } (data null = nothing to save; the message is said either way).
   */
  function exportInput(unsigned = new Set(), P = of()) {
    const ids = [];
    for (const r of ctx.selection || []) {
      if (r.kind === 'member') ids.push(r.id);
      else if (r.kind === 'conn') for (const p of P.built.parts) if (p.conn === r.id) ids.push(p.id);
    }
    return { name: stem(P), order: ctx.model.state.name, built: P.built, marks: P.marks, selection: ids.filter((id) => P.built.byId.has(id)), ncRefusal, writeNc: (part, info) => { const data = writeNc1(part, info); if (info.sign !== false && !hasSign(data)) unsigned.add(info.mark); return data; }, zip };
  }
  async function exportWith(ex, P = of()) {
    try {
      const unsigned = new Set(), out = await ex.write(exportInput(unsigned, P));
      const plain = out && typeof out === 'object' && !(out instanceof Uint8Array) && !(out instanceof ArrayBuffer) && !(out instanceof Blob);
      const o = plain ? out : { data: out };
      if (o.data === null || o.data === undefined) { print(o.message ? String(o.message) : tr('app.export.addon.nothing', { label: ex.label })); return; }
      const name = String(o.name || stem(P) + ex.extension);
      if (!(await download(name, o.data instanceof Blob ? o.data : new Blob([o.data], { type: ex.mime })))) return;
      print((o.message ? String(o.message) : tr('app.export.addon.done', { file: name })) + ncNotes({ unsigned: [...unsigned] }));
    } catch (err) { print(tr('app.export.addon.failed', { label: ex.label, error: String(err && err.message || err) })); }
  }
  const ncMachine = () => { const { now } = readMachines(ncStore()); return now ? ' ' + tr('ncui.machine.used', { name: now }) : ''; };
  async function exportNc1(P = of()) { const s = await saveNc(ncFiles(undefined, P), ncMachine(), P); if (s) print(s); }
  /** Puts a set of NC files in one zip: what the person is told, or '' when it was not saved. */
  async function saveNc(made, by = '', P = of()) {
    const files = [...made.files], { pieces } = made;
    if (!files.length) return tr(P.built.parts.length ? 'app.export.nc.none2' : 'app.export.nothing') + ncNotes(made);
    if (pieces.length) files.push({ name: tr('nest.tr.file') + '.csv', data: '\ufeff' + toCsv(withUnits(ctx.settings.dims, () => spliceTable(pieces))) });
    if (!(await download(stem(P) + ' NC.zip', new Blob([zip(files)], { type: 'application/zip' })))) return '';
    return tr('app.export.nc.done', { n: files.length - (pieces.length ? 1 : 0) }) + (pieces.length ? ' ' + tr('nest.tr.done', { file: tr('nest.tr.file') + '.csv' }) : '') + ncNotes(made) + by + ' ' + tr('app.export.nc.check');
  }
  // the window that shows each file as it is read back, and has the choices of each machine
  let ncWin = null;
  const checkNc = (mark) => (ncWin ||= mountNc({ get built() { return ctx.built; }, get marks() { return ctx.marks; }, get settings() { return ctx.settings; }, set: ncFiles, zipped: (made) => saveNc(made), print, download, fileHost: ctx.fileHost, storage: ncStore })).open(mark);
  // NC files: with an add-on that writes another file set switched on (window.ccAddons.exporters()), ask which; with none, the DSTV files at once, as before
  function exportNc(part) {
    const P = of(part);
    const extra = (window.ccAddons && typeof window.ccAddons.exporters === 'function' ? window.ccAddons.exporters() : []) || [];
    if (!extra.length) return exportNc1(P);
    return ask({ title: tr('app.export.nc.ask.title'), text: tr('app.export.nc.ask.text'),
      buttons: [['cancel', tr('app.ask.cancel'), 'btn-line'], ...extra.map((x) => [x.id, x.label, 'btn-line']), ['nc1', tr('app.export.nc.ask.nc1'), 'btn-plot']] }).then((k) => {
      if (k === 'nc1') return exportNc1(P);
      const ex = extra.find((x) => x.id === k);
      return ex ? exportWith(ex, P) : undefined;
    });
  }
  /** FX.852: one DXF per plate mark, the true outline and holes at full size, zipped. */
  async function exportCutDxf(part) {
    const P = of(part);
    const files = cutFiles(P.built, P.marks), off = cutRefused(P.built, P.marks);
    const notes = ncNotes({ bought: boughtMarks(P) }) + (off.length ? ' ' + tr('app.export.cutdxf.off', { marks: off.join(', ') }) : '');
    if (!files.length) { print(off.length ? notes.trim() : tr('app.export.cutdxf.none') + notes); return; }
    if (!(await download(stem(P) + ' DXF.zip', new Blob([zip(files)], { type: 'application/zip' })))) return;
    print(tr('app.export.cutdxf.done', { n: files.length }) + notes);
  }
  async function exportBom(part) {
    const P = of(part);
    const t = bomTables(P.marks, P.built.bolts, ctx.settings.dims, P.built), w = withUnits(ctx.settings.dims, weightCols);
    if (!(await download(stem(P) + ' BOM.csv', '﻿' + sectionsCsv([[tr('app.k.parts'), t.parts], [tr('app.k.assemblies'), t.assemblies], [tr('app.rep.bolts'), t.bolts], [tr('xlsx.notes'), [tr(w.gross ? (w.net ? 'wt.shown.both' : 'wt.shown.gross') : 'wt.shown.net'), ...fastenerNotes(P.built.bolts, studList(P.built))].map((n) => [n])]]), 'text/csv'))) return;
    print(tr('app.export.bom', { n: P.marks.parts.length }));
  }

  /** The sheets of roofs and walls to order and their screws. by: 'all' | 'surface' | 'phase', as the tab shows them. */
  async function exportCovers(part, by = 'all') {
    const P = of(part); if (!madeOf(P).length) { print(tr('app.export.nothing')); return; }
    if (!(await download(stem(P) + ' ' + tr('clist.csv') + '.csv', '\ufeff' + coverCsv(P, { by, dims: ctx.settings.dims }), 'text/csv'))) return;
    const D = countDrains(P); print(tr('clist.saved', { n: countCovers(P).rows.length + (countTrims(P)?.rows.length || 0) + (D ? D.gutters.length + D.downs.length : 0) }));
  }

  /** The walls of block and brick: pieces, cuts and what is bought. by: 'all' | 'wall' | 'phase', as the tab shows them. */
  async function exportMasonry(part, by = 'all') {
    const P = of(part), n = wallsOf(P).length; if (!n) { print(tr('app.export.nothing')); return; }
    if (await download(stem(P) + ' ' + tr('mas.csv') + '.csv', '\ufeff' + masonryCsv(P, { by, dims: ctx.settings.dims }), 'text/csv')) print(tr('mas.saved', { n }));
  }

  /** Every list in one workbook, a sheet each, the numbers as numbers (lists-xlsx.js). */
  async function exportXlsx(part) {
    const P = of(part); if (!hasLists(P)) { print(tr('app.export.nothing')); return; }
    const sheets = listSheets({ state: P.state, built: P.built, marks: P.marks, schedule: P.schedule, nest: nestResult(undefined, P), dims: ctx.settings.dims, plates: ctx.settings.nest }), n = sheets.length - 1;   // the last one holds the notes
    if (P.name) sheets.push({ name: tr('prod.x.about'), head: 0, rows: [[tr('prod.x.project'), P.state.name || ''], [tr('tout.of'), P.name], [localDay()]] });
    if (!(await download(stem(P) + ' ' + tr('xlsx.file') + '.xlsx', new Blob([writeXlsx(sheets)], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })))) return;
    print(tr('xlsx.saved', { n }));
  }

  async function exportNest(part) {
    const P = of(part);
    const T = cutListTables(nestResult(undefined, P), ctx.settings.dims), plates = plateCutTable(P.built, P.marks, ctx.settings.dims);
    const sheets = plateSheetTable(P.built, P.marks, ctx.settings.nest, ctx.settings.dims).table;   // FX.1358
    if (!(await download(stem(P) + ' ' + tr('nest.file') + '.csv', '\ufeff' + sectionsCsv([[tr('nest.summary'), T.summary], [tr('nest.bars'), T.bars], ...(T.splices.length ? [[tr('nest.splices', { n: T.splices.at(-1)[3] }), T.splices]] : []), ...(plates.length ? [[tr('nest.plates'), plates]] : []), ...(sheets.length ? [[tr('nest.sheet.title', { n: sheets.length - 1 }), sheets]] : [])]), 'text/csv'))) return;
    print(tr('nest.saved'));
  }
  async function exportReport(part) {
    const P = of(part);
    const rep = phaseReport(P.state, P.built, P.marks, P.schedule);
    if (!(await download(stem(P) + ' ' + tr('rep.file') + '.csv', '\ufeff' + reportCsv(rep, ctx.settings.dims), 'text/csv'))) return;
    print(tr('rep.saved.csv', { n: rep.phases.length }));
  }
  async function exportReportPdf(part) {
    const P = of(part);
    const rep = phaseReport(P.state, P.built, P.marks, P.schedule);
    const pages = reportSheets(rep, { paper: ctx.settings.paper, model: P.state.name + (P.name ? ' · ' + P.name : ''), date: localDay(), dims: ctx.settings.dims });   // the units and the weights of the list on screen
    const { bytes, missing } = await toPdf(pages, { title: tr('rep.title') });
    if (!(await download(stem(P) + ' ' + tr('rep.file') + '.pdf', new Blob([bytes], { type: 'application/pdf' })))) return;
    print(tr('rep.saved.pdf', { n: pages.length, paper: paperLabel(ctx.settings.paper) }) + (missing ? ' ' + tr('app.pdf.missing', { n: missing }) : ''));
  }
  async function exportKiss(part) {
    const P = of(part);
    if (!P.built.parts.length) { print(tr('kiss.empty')); return; }
    const metric = ctx.settings.kiss === 'auto' ? kissMetric(ctx.built) : ctx.settings.kiss === 'metric';
    const r = kissFile(P.state, P.built, P.marks, { metric, revs: revsByNumber(P.state.issues) });
    if (!(await download(stem(P) + '.kss', r.text, 'text/plain'))) return;
    print(tr('kiss.saved', { job: r.job, units: tr(metric ? 'kiss.metric' : 'kiss.imperial'), d: r.counts.D, m: r.counts.M }));
  }
  async function exportBending(part) {
    const P = of(part);
    if (!P.schedule.rows.length) { print(tr('app.export.bending.none')); return; }
    const names = barListOn(P.state) ? barNames({ state: P.state, marks: P.marks, built: P.built }, P.schedule) : null;
    const rows = scheduleTable(P.schedule.rows, { codes: ctx.settings.shapeCodes, naming: ctx.settings.barNames, names: names && ((r) => names(r).join(', ')), fittings: P.schedule.fittings, barOf: rcBarOf });
    if (!(await download(stem(P) + ' ' + tr('app.export.bending.file') + '.csv', '﻿' + toCsv([...rows, ...frameRows(P.state, rows[0].length)]), 'text/csv'))) return;   // under the total, and only where a frame was chosen
    const code = codeFor(P.state, 'concrete'); print([tr('app.export.bending', { n: P.schedule.rows.length }), ...(code.known ? [] : [tr('codes.list', { code: codeText(code.id) })]), ...tieNotes(P.rcb, (n) => barLabel(n, ctx.settings.barNames))].join(' '));   // the file itself stays as it is: machines read it
  }

  /** The drawings of the job that show a part of it (a lot, or what the window "Take out information" is asked for), in one PDF. */
  async function exportSheets(part, { stem: file = stem(part), name = part.name } = {}) {
    const sheets = sheetsOfScope(part, ctx.drawings(), ctx.shopDrawings()); if (!sheets.length) { print(tr('app.dwg.empty')); return; }
    const { bytes, missing } = await toPdf(sheets, { title: [safeName(), name].filter(Boolean).join(' ') });
    if (await download(file + '.pdf', new Blob([bytes], { type: 'application/pdf' }))) print(tr('prod.lot.did.dwg', { name: name || safeName(), n: sheets.length }) + (missing ? ' ' + tr('app.pdf.missing', { n: missing }) : ''));
  }

  return { exportSheets, exportCutDxf, exportIfc, exportUsd, machinesReady, sendNc, exportNc, checkNc, exportBom, exportCovers, exportMasonry, exportXlsx, exportNest, exportReport, exportReportPdf, exportKiss, exportBending, ncOf };
}
