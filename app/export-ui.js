/* SPDX-License-Identifier: Apache-2.0 */
/**
 * export-ui.js: detailcraft.js's 12 bindings for this topic, moved out of start() unchanged (0.10 PERF.71, code-mains-10; no behaviour change).
 * mountExports(ctx) is called once by start(); ctx carries what the closure shared with this code: values by name, and
 * accessors for the variables start() assigns (read and written as ctx.<name>, exactly as the closure's own variable was).
 */
import { distinctNames } from './file-names.js';
import { localDay } from './numtext.js';
import { t as tr } from './i18n.js';
import { writeIfc, gridsLeftOut } from './ifc.js';
import { IFC_CHOICES, exportInSchema, lastChoice, noteLines, rememberChoice } from './ifc/export-schema.js';
import { ncRefusal, writeNc1 } from './nc1.js';
import { ncFile } from './nc-file.js';
import { ncSet, hasSign } from './nc-set.js';
import { optionsNow, readMachines } from './nc-machine.js';
import { mountNc } from './nc-ui.js';
import { cutFiles } from './cutfile.js';   // FX.852: DXF cutting files of the plates
import { zip } from './zip.js';
import { bomTables, fastenerNotes } from './marks.js';
import { studList } from './studs.js';
import { sectionsCsv, toCsv } from './csv.js';
import { writeXlsx } from './xlsx.js';
import { hasLists, listSheets } from './lists-xlsx.js';
import { cutListTables, plateCutTable, plateSheetTable } from './nest.js';
import { spliceNc, spliceTable } from './splice-nc.js';
import { withUnits, weightCols } from './dim-style.js';
import { phaseReport, reportCsv, reportSheets } from './report.js';
import { toPdf } from './pdf.js';
import { paperLabel } from './paper.js';
import { kissMetric, kissFile } from './kiss.js';
import { revsByNumber } from './issues.js';
import { barLabel, scheduleTable } from './rebar.js';
import { barNames } from './bar-rows.js';
import { barListOn } from './sheet-gen.js';
import { tieNotes, unbendable } from './rc-ties.js';
import { frameRows } from './rc-frame.js';
import { barOf as rcBarOf } from './rc-detail.js';   // MW.1795

/** Is there anything an IFC file would hold: a part, a footing, concrete, a loose bar or one placed by hand? */
export const hasSolid = ({ built, model, rcb }) => !!(built.parts.length || model.state.footings.length || rcb?.items.length || rcb?.loose.length || rcb?.hand?.length);

export function mountExports(ctx) {
  const { print, safeName, download, nestResult, ask } = ctx;

  // ---- exports ----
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
    if (!hasSolid(ctx)) { print(tr('app.export.nothing')); return; }
    const schema = await pickIfcSchema(o);
    if (!schema) return;
    let txt;
    try { txt = writeIfc(ctx.model.state, ctx.built, ctx.marks, ctx.schedule, {}); }
    catch (err) { print(String(err.message || err)); return; }
    const lost = gridsLeftOut(ctx.model.state), grids = lost ? tr('ifcout.warn.grids', { n: lost }) : '', ties = unbendable(ctx.rcb, (n) => barLabel(n, ctx.settings.barNames)), note = [grids, ties].filter(Boolean).map((s) => ' ' + s).join('');
    if (schema !== 'IFC4') {
      const r = await exportInSchema(txt, schema);
      if (r.refused) { print(tr('ifc.schema.refused', { why: r.problems[0] ? r.problems[0].text : '' })); return; }
      txt = r.text;
      if (!(await download(safeName() + '.ifc', txt, 'application/x-step'))) return;
      print(tr('ifc.schema.exported', { version: tr('ifc.schema.43'), file: safeName() + '.ifc' }) + (r.n ? ' ' + tr('ifc.schema.problems', { n: r.n }) + ' ' + noteLines(r, 3).join(' ') : '') + note);
      return;
    }
    if (!(await download(safeName() + '.ifc', txt, 'application/x-step'))) return;
    const studs = [...(ctx.built.studs?.values() || [])].reduce((n, q) => n + q.at.length, 0);   // fasteners in the file as the bolts are (ifc.js)
    print(tr('app.export.ifc', { parts: ctx.built.parts.length, bolts: ctx.built.bolts.length + studs, footings: ctx.model.state.footings.length, bars: ctx.built.footings.reduce((s, f) => s + f.bars.reduce((t, g) => t + g.count, 0), 0) }) + note);
    if (ctx.rcb.items.length || ctx.rcb.loose.length || ctx.rcb.hand?.length) print(tr('app.export.ifc', { parts: ctx.built.parts.length, bolts: ctx.built.bolts.length + studs, footings: ctx.model.state.footings.length, bars: ctx.built.footings.reduce((s, f) => s + f.bars.reduce((t, g) => t + g.count, 0), 0) }) + ' ' + tr('rc.export.ifc', { n: ctx.rcb.items.length, bars: ctx.rcb.items.reduce((s, i) => s + i.res.groups.reduce((t2, g) => t2 + g.count, 0), 0) + [...ctx.rcb.loose, ...(ctx.rcb.hand || [])].reduce((s, g) => s + g.count, 0) }) + note);
  }
  // 0.7 XF.8 (session usd): the steel model as USD — usd-detailcraft.js on cc-usd (./usd/, lib/usd synced)
  async function exportUsd() {
    if (!ctx.built.parts.length) { print(tr('app.export.nothing')); return; }
    const k = await ask({ title: tr('usd.dialog.title'), text: tr('usd.export.lede'), buttons: [['cancel', tr('app.ask.cancel'), 'btn-line'], ['usda', tr('usd.dialog.format.usda'), 'btn-line'], ['usdc', tr('usd.dialog.format.usdc'), 'btn-line'], ['usdz', tr('usd.dialog.format.usdz'), 'btn-plot']] });
    if (!['usda', 'usdc', 'usdz'].includes(k)) return;
    try {
      const { steelUsd } = await import('./usd-detailcraft.js');
      const r = steelUsd(ctx.built, ctx.marks, { format: k, name: safeName() });
      if (!(await download(safeName() + '.' + k, new Blob([r.data], { type: k === 'usda' ? 'model/vnd.usda' : k === 'usdz' ? 'model/vnd.usdz+zip' : 'application/octet-stream' })))) return;
      print(tr('usd.done', { name: safeName() + '.' + k, n: r.report.parts }) + (r.report.notes.length ? ' ' + tr('usd.steel.not_in') : ''));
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
  /** What the person is told about the marks with no file, with no plate outlines and with no part mark in it. */
  const ncNotes = (made) => [['skipped2', made.skipped], ['unmarked', made.unmarked], ['unsigned', made.unsigned]].map(([k, marks]) => (marks?.length ? ' ' + tr('app.export.nc.' + k, { marks: marks.join(', ') }) : '')).join('') + (made.renamed?.length ? ' ' + tr('mrule.files', { list: made.renamed.map((q) => q.join(' → ')).join(', ') }) : '');
  /** The NC files of some of the pieces (a lot: prod-part.js) and what is to be said of them. */
  const ncOf = (part) => { const made = ncFiles(undefined, part); return { files: made.files, notes: ncNotes(made) + ncMachine() }; };
  async function sendNc() {
    if (!machinesReady()) { print(tr('ncsend.none')); return; }
    const made = ncFiles(), { files } = made;
    if (!files.length) { print(tr(ctx.built.parts.length ? 'app.export.nc.none2' : 'app.export.nothing')); return; }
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
  function exportInput(unsigned = new Set()) {
    const ids = [];
    for (const r of ctx.selection || []) {
      if (r.kind === 'member') ids.push(r.id);
      else if (r.kind === 'conn') for (const p of ctx.built.parts) if (p.conn === r.id) ids.push(p.id);
    }
    return { name: safeName(), order: ctx.model.state.name, built: ctx.built, marks: ctx.marks, selection: ids.filter((id) => ctx.built.byId.has(id)), ncRefusal, writeNc: (part, info) => { const data = writeNc1(part, info); if (info.sign !== false && !hasSign(data)) unsigned.add(info.mark); return data; }, zip };
  }
  async function exportWith(ex) {
    try {
      const unsigned = new Set(), out = await ex.write(exportInput(unsigned));
      const plain = out && typeof out === 'object' && !(out instanceof Uint8Array) && !(out instanceof ArrayBuffer) && !(out instanceof Blob);
      const o = plain ? out : { data: out };
      if (o.data === null || o.data === undefined) { print(o.message ? String(o.message) : tr('app.export.addon.nothing', { label: ex.label })); return; }
      const name = String(o.name || safeName() + ex.extension);
      if (!(await download(name, o.data instanceof Blob ? o.data : new Blob([o.data], { type: ex.mime })))) return;
      print((o.message ? String(o.message) : tr('app.export.addon.done', { file: name })) + ncNotes({ unsigned: [...unsigned] }));
    } catch (err) { print(tr('app.export.addon.failed', { label: ex.label, error: String(err && err.message || err) })); }
  }
  const ncMachine = () => { const { now } = readMachines(ncStore()); return now ? ' ' + tr('ncui.machine.used', { name: now }) : ''; };
  async function exportNc1() { const s = await saveNc(ncFiles(), ncMachine()); if (s) print(s); }
  /** Puts a set of NC files in one zip: what the person is told, or '' when it was not saved. */
  async function saveNc(made, by = '') {
    const files = [...made.files], { pieces } = made;
    if (!files.length) return tr(ctx.built.parts.length ? 'app.export.nc.none2' : 'app.export.nothing');
    if (pieces.length) files.push({ name: tr('nest.tr.file') + '.csv', data: '\ufeff' + toCsv(withUnits(ctx.settings.dims, () => spliceTable(pieces))) });
    if (!(await download(safeName() + ' NC.zip', new Blob([zip(files)], { type: 'application/zip' })))) return '';
    return tr('app.export.nc.done', { n: files.length - (pieces.length ? 1 : 0) }) + (pieces.length ? ' ' + tr('nest.tr.done', { file: tr('nest.tr.file') + '.csv' }) : '') + ncNotes(made) + by + ' ' + tr('app.export.nc.check');
  }
  // the window that shows each file as it is read back, and has the choices of each machine
  let ncWin = null;
  const checkNc = (mark) => (ncWin ||= mountNc({ get built() { return ctx.built; }, get marks() { return ctx.marks; }, get settings() { return ctx.settings; }, set: ncFiles, zipped: (made) => saveNc(made), print, download, fileHost: ctx.fileHost, storage: ncStore })).open(mark);
  // NC files: with an add-on that writes another file set switched on (window.ccAddons.exporters()), ask which; with none, the DSTV files at once, as before
  function exportNc() {
    const extra = (window.ccAddons && typeof window.ccAddons.exporters === 'function' ? window.ccAddons.exporters() : []) || [];
    if (!extra.length) return exportNc1();
    return ask({ title: tr('app.export.nc.ask.title'), text: tr('app.export.nc.ask.text'),
      buttons: [['cancel', tr('app.ask.cancel'), 'btn-line'], ...extra.map((x) => [x.id, x.label, 'btn-line']), ['nc1', tr('app.export.nc.ask.nc1'), 'btn-plot']] }).then((k) => {
      if (k === 'nc1') return exportNc1();
      const ex = extra.find((x) => x.id === k);
      return ex ? exportWith(ex) : undefined;
    });
  }
  /** FX.852: one DXF per plate mark, the true outline and holes at full size, zipped. */
  async function exportCutDxf() {
    const files = cutFiles(ctx.built, ctx.marks);
    if (!files.length) { print(tr('app.export.cutdxf.none')); return; }
    if (!(await download(safeName() + ' DXF.zip', new Blob([zip(files)], { type: 'application/zip' })))) return;
    print(tr('app.export.cutdxf.done', { n: files.length }));
  }
  async function exportBom() {
    const t = bomTables(ctx.marks, ctx.built.bolts, ctx.settings.dims, ctx.built), w = withUnits(ctx.settings.dims, weightCols);
    if (!(await download(safeName() + ' BOM.csv', '﻿' + sectionsCsv([[tr('app.k.parts'), t.parts], [tr('app.k.assemblies'), t.assemblies], [tr('app.rep.bolts'), t.bolts], [tr('xlsx.notes'), [tr(w.gross ? (w.net ? 'wt.shown.both' : 'wt.shown.gross') : 'wt.shown.net'), ...fastenerNotes(ctx.built.bolts, studList(ctx.built))].map((n) => [n])]]), 'text/csv'))) return;
    print(tr('app.export.bom', { n: ctx.marks.parts.length }));
  }

  /** Every list in one workbook, a sheet each, the numbers as numbers (lists-xlsx.js). */
  async function exportXlsx() {
    if (!hasLists(ctx)) { print(tr('app.export.nothing')); return; }
    const sheets = listSheets({ state: ctx.model.state, built: ctx.built, marks: ctx.marks, schedule: ctx.schedule, nest: nestResult(), dims: ctx.settings.dims, plates: ctx.settings.nest });
    if (!(await download(safeName() + ' ' + tr('xlsx.file') + '.xlsx', new Blob([writeXlsx(sheets)], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })))) return;
    print(tr('xlsx.saved', { n: sheets.length - 1 }));   // the last one holds the notes
  }

  async function exportNest() {
    const T = cutListTables(nestResult(), ctx.settings.dims), plates = plateCutTable(ctx.built, ctx.marks, ctx.settings.dims);
    const sheets = plateSheetTable(ctx.built, ctx.marks, ctx.settings.nest, ctx.settings.dims).table;   // FX.1358
    if (!(await download(safeName() + ' ' + tr('nest.file') + '.csv', '\ufeff' + sectionsCsv([[tr('nest.summary'), T.summary], [tr('nest.bars'), T.bars], ...(T.splices.length ? [[tr('nest.splices', { n: T.splices.at(-1)[3] }), T.splices]] : []), ...(plates.length ? [[tr('nest.plates'), plates]] : []), ...(sheets.length ? [[tr('nest.sheet.title', { n: sheets.length - 1 }), sheets]] : [])]), 'text/csv'))) return;
    print(tr('nest.saved'));
  }
  async function exportReport() {
    const rep = phaseReport(ctx.model.state, ctx.built, ctx.marks, ctx.schedule);
    if (!(await download(safeName() + ' ' + tr('rep.file') + '.csv', '\ufeff' + reportCsv(rep, ctx.settings.dims), 'text/csv'))) return;
    print(tr('rep.saved.csv', { n: rep.phases.length }));
  }
  async function exportReportPdf() {
    const rep = phaseReport(ctx.model.state, ctx.built, ctx.marks, ctx.schedule);
    const pages = reportSheets(rep, { paper: ctx.settings.paper, model: ctx.model.state.name, date: localDay(), dims: ctx.settings.dims });   // the units and the weights of the list on screen
    const { bytes, missing } = await toPdf(pages, { title: tr('rep.title') });
    if (!(await download(safeName() + ' ' + tr('rep.file') + '.pdf', new Blob([bytes], { type: 'application/pdf' })))) return;
    print(tr('rep.saved.pdf', { n: pages.length, paper: paperLabel(ctx.settings.paper) }) + (missing ? ' ' + tr('app.pdf.missing', { n: missing }) : ''));
  }
  async function exportKiss() {
    if (!ctx.built.parts.length) { print(tr('kiss.empty')); return; }
    const metric = ctx.settings.kiss === 'auto' ? kissMetric(ctx.built) : ctx.settings.kiss === 'metric';
    const r = kissFile(ctx.model.state, ctx.built, ctx.marks, { metric, revs: revsByNumber(ctx.model.state.issues) });
    if (!(await download(safeName() + '.kss', r.text, 'text/plain'))) return;
    print(tr('kiss.saved', { job: r.job, units: tr(metric ? 'kiss.metric' : 'kiss.imperial'), d: r.counts.D, m: r.counts.M }));
  }
  async function exportBending() {
    if (!ctx.schedule.rows.length) { print(tr('app.export.bending.none')); return; }
    const names = barListOn(ctx.model.state) ? barNames({ state: ctx.model.state, marks: ctx.marks, built: ctx.built }, ctx.schedule) : null;
    const rows = scheduleTable(ctx.schedule.rows, { codes: ctx.settings.shapeCodes, naming: ctx.settings.barNames, names: names && ((r) => names(r).join(', ')), fittings: ctx.schedule.fittings, barOf: rcBarOf });
    if (!(await download(safeName() + ' ' + tr('app.export.bending.file') + '.csv', '﻿' + toCsv([...rows, ...frameRows(ctx.model.state, rows[0].length)]), 'text/csv'))) return;   // under the total, and only where a frame was chosen
    print([tr('app.export.bending', { n: ctx.schedule.rows.length }), ...tieNotes(ctx.rcb, (n) => barLabel(n, ctx.settings.barNames))].join(' '));   // the file itself stays as it is: machines read it
  }

  return { exportCutDxf, exportIfc, exportUsd, machinesReady, sendNc, exportNc, checkNc, exportBom, exportXlsx, exportNest, exportReport, exportReportPdf, exportKiss, exportBending, ncOf };
}
