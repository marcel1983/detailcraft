/* SPDX-License-Identifier: Apache-2.0 */
/**
 * drawings-ui.js: detailcraft.js's 23 bindings for this topic, moved out of start() unchanged (0.10 PERF.71, code-mains-10; no behaviour change).
 * mountDrawings(ctx) is called once by start(); ctx carries what the closure shared with this code: values by name, and
 * accessors for the variables start() assigns (read and written as ctx.<name>, exactly as the closure's own variable was).
 */
import { localDay } from './numtext.js';
import { drawingSet } from './drawings.js';
import { toPdf } from './pdf.js';
import { t as tr } from './i18n.js';
import { PAPER_KEYS, paperLabel, DEFAULT_PAPER, isPaperKey } from './paper.js';
import { sheetStatus, planIssue } from './issues.js';
import { el } from './ui-util.js';
import { sheetDxf, sheetModel, pictures, LAYER_SETS } from './dwgout.js';
import { zip } from './zip.js';
import { hasSolid } from './export-ui.js';
import { shopSet } from './shop.js';
import { keptFrom } from './kept-marks.js';
import { paintSheet } from './sheet-canvas.js';
import { mountTools } from './sheet-tools.js';
import { drawOptions } from './sheet-state.js';
import { sheetPicture } from './title-ui.js';
import { withUnits, dimStyle, lenText, plateText } from './dim-style.js';

export function mountDrawings(ctx) {
  const { ui, print, fillPaper, setSetting, edit, selectedPart, safeName, download, exportNc, exportIfc, restoreFocus, mm } = ctx;

  /** The drawing settings: the browser's, under the project's own (state.sheetSetup). */
  const opts = () => drawOptions(ctx.model.state, ctx.settings);
  function makeDrawings(paper = opts().paper, titleBlock = null) { const o = opts(); return drawingSet(ctx.model.state, ctx.built, ctx.marks, { date: (titleBlock?.use && titleBlock.date) || localDay(), paper, block: o.block, asmDims: o.asmDims, approval: o.approval, places: o.places, sections: o.sections, below: o.below, layout: o.layout, splices: ctx.splices(), dims: o.dims, titleBlock }); }
  /** The whole set as one PDF and its download (true when it was saved): the drawings dialog's "all sheets" button, and the export set's entry (exportSet). */
  async function saveSetPdf(set) {
    const { bytes, missing } = await toPdf(set.sheets, { title: tr('app.dwg.pdf-title', { name: ctx.model.state.name }) });
    if (!(await download(safeName() + ' ' + tr('app.dwg.file') + '.pdf', new Blob([bytes], { type: 'application/pdf' })))) return false;
    print(tr('app.dwg.saved.pdf', { n: set.sheets.length, ref: set.ref }) + (missing ? ' ' + tr('app.pdf.missing', { n: missing }) : ''));
    return true;
  }
  /**
   * The export set's entry (SuperCad Studio's Finalize and export, SC.7): the Output menu's writers run with options instead of the drawings dialog; the files
   * leave through the same download. sheets() → the drawing set's sheets with their issue revision; can(kind) → null | 'empty' | 'unknown';
   * run(kind, o) → [{ sheets }] for the PDF (one entry per page, in page order). o = { paper: 'iso-a3' | 'A3' … (else the sheet size in Settings) }
   */
  const paperOf = (k) => { const x = k === 'tabloid' ? 'ANSI-B' : String(k || '').replace(/^iso-/i, '').toUpperCase(); return PAPER_KEYS.includes(x) ? x : opts().paper; };   // tabloid is this app's ANSI B
  const sheetRows = (set, block = false) => { const st = sheetStatus(set.sheets, ctx.model.state.issues); return set.sheets.map((sh) => ({ id: sh.id, number: sh.number, title: sh.title, scale: sh.scale, revision: st.get(sh.id)?.rev || '', paper: set.paper, block })); };
  const exportSet = {
    kinds: ['pdf', 'dstv', 'ifc'],
    sheets: () => (ctx.built.parts.length ? sheetRows(makeDrawings()) : []),
    can: (kind) => (!exportSet.kinds.includes(kind) ? 'unknown' : (kind === 'ifc' ? hasSolid(ctx) : ctx.built.parts.length) ? null : 'empty'),
    async run(kind, o = {}) {
      if (kind === 'pdf') { const set = makeDrawings(paperOf(o.paper), o.titleBlock || null); if (!set.sheets.length) return []; if (!(await saveSetPdf(set))) return []; return [{ sheets: sheetRows(set, !!o.titleBlock) }]; }   // o.titleBlock: the project's fields go in the sheets' own title block
      if (kind === 'dstv') await exportNc(); else if (kind === 'ifc') await exportIfc({ ifcSchema: o.ifcSchema || 'IFC4' });   // 0.11 IFC43.2: the Export set's IFC version answer; none = IFC4, never a dialog
      return [];
    },
  };
  function openDrawings() {
    if (!ctx.built.parts.length) { print(tr('app.dwg.nothing')); return; }
    if (!fillDrawings(0)) return;
    ctx.lastFocus = document.activeElement;
    ui.dwg.showModal();
    dwgAdj.clear();
    requestAnimationFrame(() => dwgAdj.shown());
    ui.dwgSheet.focus();
  }
  /** (Re)makes the set on the chosen sheet size and fills the dialog; keeps the sheet shown. */
  function fillDrawings(at) {
    ctx.dwgSet = makeDrawings();
    if (!ctx.dwgSet.sheets.length) { print(tr('app.dwg.empty')); return false; }
    const st = sheetStatus(ctx.dwgSet.sheets, ctx.model.state.issues);
    const tag = (sh) => { const x = st.get(sh.id); return !x.issued ? '' : x.changed ? ' ' + tr('issue.tag.changed', { rev: x.rev }) : ' ' + tr('issue.tag.rev', { rev: x.rev }); };
    ui.dwgSheet.replaceChildren(...ctx.dwgSet.sheets.map((sh, i) => el('option', { value: String(i) }, sh.number + ' — ' + sh.title + ' (' + sh.scale + ')' + tag(sh))));
    ui.dwgSheet.value = String(Math.min(at, ctx.dwgSet.sheets.length - 1));
    syncIssue();
    fillPaper(ui.dwgPaper, false, opts().paper);
    ui.dwgLayers.value = ctx.settings.cadLayers;
    ui.dwgNote.textContent = tr('dwg.note', { n: ctx.dwgSet.sheets.length, paper: paperLabel(ctx.dwgSet.paper), ref: ctx.dwgSet.ref });
    return true;
  }
  /** The sheet size chosen in a dialog: the project's own when it has one, else the setting. */
  function setPaper(v) {
    const paper = isPaperKey(v) ? v : DEFAULT_PAPER, say = tr('dwg.paper.set', { paper: paperLabel(paper) });
    if (!ctx.model.state.sheetSetup?.paper) setSetting('paper', paper, say);
    else if (edit(tr('dwg.paper.label'), (tx) => tx.setSheetSetup({ paper }))) print(say);
  }
  ui.dwgPaper.addEventListener('change', () => {
    setPaper(ui.dwgPaper.value);
    if (ctx.dwgSet && fillDrawings(Number(ui.dwgSheet.value) || 0)) dwgAdj.shown();
  });
  ui.dwgSheet.addEventListener('change', () => { if (ctx.dwgSet) { dwgAdj.clear(); dwgAdj.shown(); syncIssue(); } });
  // ---- issue log (D17) ----
  function syncIssue() {
    if (!ctx.dwgSet) return;
    const st = sheetStatus(ctx.dwgSet.sheets, ctx.model.state.issues);
    const sh = ctx.dwgSet.sheets[Number(ui.dwgSheet.value)], x = st.get(sh.id);
    ui.issueStatus.textContent = !x.issued ? tr('issue.st.new') : x.changed ? tr('issue.st.changed', { rev: x.rev, date: x.date }) : tr('issue.st.current', { rev: x.rev, date: x.date });
    ui.issueStatus.classList.toggle('is-changed', x.issued && x.changed);
    ui.issueOne.disabled = x.issued && !x.changed;
    ui.issueOne.title = ui.issueOne.disabled ? tr('issue.one.why') : '';
    const n = ctx.dwgSet.sheets.filter((s2) => st.get(s2.id).changed).length;
    ui.issueAll.textContent = tr('issue.all', { n });
    ui.issueAll.disabled = !n;
  }
  function issueSheets(ids) {
    const date = localDay();
    const list = planIssue(ctx.dwgSet.sheets, ctx.model.state.issues, ids, { date, note: ui.issueNote.value });
    if (!list.length) return;
    if (!edit(tr('issue.undo'), (tx) => { tx.addIssues(list); tx.keepMarks(keptFrom(ctx.marks, ctx.model.state.footings, ctx.dwgSet.sheets.filter((s) => list.some((x) => x.sheet === s.id)))); })) return;   // an issued mark stays
    const at = Number(ui.dwgSheet.value) || 0;
    if (fillDrawings(at)) dwgAdj.shown();
    print(list.length === 1 ? tr('issue.done.one', { number: list[0].number, rev: list[0].rev }) : tr('issue.done.all', { n: list.length }));
  }
  ui.issueOne.addEventListener('click', () => { if (ctx.dwgSet) issueSheets([ctx.dwgSet.sheets[Number(ui.dwgSheet.value)].id]); });
  ui.issueAll.addEventListener('click', () => { if (ctx.dwgSet) { const st = sheetStatus(ctx.dwgSet.sheets, ctx.model.state.issues); issueSheets(ctx.dwgSet.sheets.filter((s2) => st.get(s2.id).changed).map((s2) => s2.id)); } });
  ui.dwgClose.addEventListener('click', () => ui.dwg.close());
  ui.dwg.addEventListener('close', () => { ctx.dwgSet = null; restoreFocus(); });
  // PDF, DWG (cc-dwg's writer, loaded on first use) or DXF R12 (dwgout.js); several DWG / DXF sheets go in one zip
  const fmtName = () => ui.dwgFormat.selectedOptions[0]?.textContent || 'PDF';
  function syncFormat() {
    ui.dwgOneLabel.textContent = tr('dwg.one', { format: fmtName() });
    ui.dwgAllLabel.textContent = tr('dwg.all', { format: fmtName() });
    ui.dwgLayers.hidden = ui.dwgFormat.value === 'pdf';   // a PDF has no layers
  }
  ui.dwgLayers.addEventListener('change', () => setSetting('cadLayers', LAYER_SETS.includes(ui.dwgLayers.value) ? ui.dwgLayers.value : 'dc'));
  ui.dwgFormat.addEventListener('change', syncFormat);
  syncFormat();
  let dwgWriter = null;
  async function cadFiles(sheets) {
    const f = ui.dwgFormat.value, layers = ctx.settings.cadLayers;
    const name = (sh) => safeName() + ' ' + sh.number + (f === 'dxf' ? '.dxf' : '.dwg');
    if (f === 'dxf') {
      const left = new Map();   // what is left out, by kind
      const files = sheets.map((sh) => { const r = sheetDxf(sh, { title: sh.title, layers }); for (const n of r.notes) left.set(n.key, (left.get(n.key) || 0) + n.n); return { name: name(sh), data: latin1(r.text) }; });
      return { files, notes: [...left].map(([key, n]) => tr(key, { n })) };
    }
    if (!dwgWriter) {
      try { dwgWriter = await import('./dwg/write.js'); }
      catch { print(tr('dwg.nowriter')); return null; }
    }
    const version = f.slice(4), n = sheets.reduce((a, sh) => a + pictures(sh), 0), notes = n ? [tr('dxf.note.images', { n })] : [];
    const files = sheets.map((sh) => { const r = dwgWriter.writeDwg(sheetModel(sh, { title: sh.title, layers }), { version }); notes.push(...r.report.notes); return { name: name(sh), data: r.bytes }; });
    return { files, notes };
  }
  const latin1 = (s) => Uint8Array.from(s, (c) => c.charCodeAt(0) & 255);
  async function saveCad(sheets, all) {
    // read before the wait: the dialog can close, or its format change, while the writer loads
    const ext = ui.dwgFormat.value === 'dxf' ? 'DXF' : 'DWG', format = fmtName(), paper = paperLabel(ctx.dwgSet.paper);
    const r = await cadFiles(sheets);
    if (!r) return;
    const ok = await (r.files.length === 1 ? download(r.files[0].name, new Blob([r.files[0].data], { type: 'application/octet-stream' }))
      : download(safeName() + ' ' + tr('app.dwg.file') + ' ' + ext + '.zip', new Blob([zip(r.files)], { type: 'application/zip' })));
    if (ok) print(tr(all ? 'dwg.saved.all' : 'dwg.saved.one', { n: r.files.length, format, paper }) + (r.notes.length ? ' ' + r.notes.join(' ') : ''));
  }
  ui.dwgAll.addEventListener('click', async () => {
    if (!ctx.dwgSet) return;
    if (ui.dwgFormat.value !== 'pdf') return saveCad(ctx.dwgSet.sheets, true);
    await saveSetPdf(ctx.dwgSet);
  });
  ui.dwgOne.addEventListener('click', async () => {
    if (!ctx.dwgSet) return;
    const sh = ctx.dwgSet.sheets[Number(ui.dwgSheet.value)];
    if (ui.dwgFormat.value !== 'pdf') return saveCad([sh], false);
    const { bytes, missing } = await toPdf(sh, { title: sh.number + ' ' + sh.title });
    if (!(await download(safeName() + ' ' + sh.number + '.pdf', new Blob([bytes], { type: 'application/pdf' })))) return;
    print(tr('app.dwg.saved.sheet', { number: sh.number }) + (missing ? ' ' + tr('app.pdf.missing', { n: missing }) : ''));
  });

  // ---- shop drawing dialog ----
  let shopSheets = null, shopList = null, shopMark = '';
  function openShop() {
    if (!ctx.built.parts.length) { print(tr('app.dwg.nothing')); return; }
    const part = selectedPart();
    if (!fillShop(part ? part.id : null, 0)) return;
    ctx.lastFocus = document.activeElement;
    ui.shop.showModal();
    requestAnimationFrame(drawShop);
    ui.shopPdf.focus();
  }
  /** (Re)makes the set: one sheet per part mark, on the chosen sheet size. Opens on the part's own mark, else on sheet `at`. */
  function fillShop(partId, at) {
    const date = localDay();
    const weld = (part) => { const w = ctx.built.welds.find((x) => x.between.includes(part.id)); return w ? tr(w.kind === 'pjp' ? (w.size && w.groove?.depth && w.groove?.angle ? 'app.shop.weld.pjp' : 'app.shop.weld.pjp-pending') : w.kind === 'cjp' ? 'app.shop.weld.cjp' : w.size ? 'app.shop.weld' : 'app.shop.weld.pending', { size: w.size, s: Math.round((w.groove?.depth || 0) * 10) / 10, e: Math.round((w.groove?.throat || 0) * 10) / 10, where: w.where.toLowerCase() }) : ''; };
    const o = opts(), set = shopSet(ctx.built, ctx.marks, { state: ctx.model.state, model: ctx.model.state.name, date, paper: o.paper, block: o.block, dims: o.dims, issues: ctx.model.state.issues, weld });
    if (!set.sheets.length) { print(tr('app.dwg.empty')); return false; }
    shopSheets = set.sheets;
    const own = partId ? shopSheets.findIndex((s) => s.ids?.includes(partId)) : -1;
    const st = sheetStatus(shopSheets, ctx.model.state.issues), tag = (s) => { const x = st.get(s.id); return !x.issued ? '' : x.changed ? ' ' + tr('issue.tag.changed', { rev: x.rev }) : ' ' + tr('issue.tag.rev', { rev: x.rev }); };
    ui.shopSheet.replaceChildren(...shopSheets.map((s, i) => el('option', { value: String(i) }, !onePart(s) ? s.number + ' — ' + s.title : s.mark + ' — ' + s.profileName + ' x ' + mm(s.length) + (s.count > 1 ? ' (' + s.count + ')' : '') + tag(s))));
    ui.shopSheet.value = String(own >= 0 ? own : Math.min(at, shopSheets.length - 1));
    ui.shopAll.lastChild.textContent = ' ' + tr('shop.all', { n: shopSheets.length });
    fillPaper(ui.shopPaper, false, o.paper);
    showShop();
    return true;
  }
  /** One part's own drawing: not a template of its end, nor a sheet with several parts (part-sheets.js), which have a number and a title. */
  const onePart = (s) => !!s.mark && !s.template;
  function showShop() {
    const s = shopSheets[Number(ui.shopSheet.value)] || shopSheets[0];
    shopList = s; shopMark = onePart(s) ? s.mark : s.number;   // a template is saved under its own name (br1 T1)
    ui.shopH.textContent = !onePart(s) ? s.title : tr('app.shop.title', { mark: shopMark });
    ui.shopNote.textContent = !s.profileName ? paperLabel(s.paper) : withUnits(opts().dims, () => tr(dimStyle().units === 'ftin' ? 'shop.note-ftin' : 'shop.note', { part: plateText(s.profileName) + ' x ' + lenText(s.length), n: s.count, paper: paperLabel(s.paper) }));
    syncShopIssue();
  }
  // ---- issuing part drawings: the same log, letters and rule as the drawing set's sheets (issues.js) ----
  const shopIssue = (n) => ui.shop.querySelector('[data-shop-issue-' + n + ']');
  function syncShopIssue() {
    if (!shopSheets || !shopList) return;
    const st = sheetStatus(shopSheets, ctx.model.state.issues), x = st.get(shopList.id), one = shopIssue('one'), all = shopIssue('all');
    shopIssue('status').textContent = !x.issued ? tr('issue.st.new') : x.changed ? tr('issue.st.changed', { rev: x.rev, date: x.date }) : tr('issue.st.current', { rev: x.rev, date: x.date });
    shopIssue('status').classList.toggle('is-changed', x.issued && x.changed);
    one.disabled = x.issued && !x.changed; one.title = one.disabled ? tr('issue.one.why') : '';
    const n = shopSheets.filter((s) => st.get(s.id).changed).length;
    all.textContent = tr('issue.all', { n }); all.disabled = !n;
  }
  function issueShop(ids) {
    const date = localDay();
    const list = planIssue(shopSheets, ctx.model.state.issues, ids, { date, note: shopIssue('note').value });
    if (!list.length) return;
    if (!edit(tr('issue.undo'), (tx) => { tx.addIssues(list); tx.keepMarks(keptFrom(ctx.marks, ctx.model.state.footings, shopSheets.filter((s) => list.some((x) => x.sheet === s.id)))); })) return;   // an issued part keeps its mark
    if (fillShop(null, Number(ui.shopSheet.value) || 0)) { shopAdj.clear(); drawShop(); }
    print(list.length === 1 ? tr('issue.done.one', { number: list[0].number, rev: list[0].rev }) : tr('issue.done.all', { n: list.length }));
  }
  shopIssue('one').addEventListener('click', () => { if (shopList) issueShop([shopList.id]); });
  shopIssue('all').addEventListener('click', () => { if (shopSheets) { const st = sheetStatus(shopSheets, ctx.model.state.issues); issueShop(shopSheets.filter((s) => st.get(s.id).changed).map((s) => s.id)); } });
  ui.shopSheet.addEventListener('change', () => { if (shopSheets) { showShop(); shopAdj.clear(); drawShop(); } });
  ui.shopPaper.addEventListener('change', () => {
    setPaper(ui.shopPaper.value);
    if (shopSheets && fillShop(null, Number(ui.shopSheet.value) || 0)) drawShop();
  });
  function drawShop() { if (shopList) shopAdj.shown(); }
  const drawList = (c, list, hl = null) => paintSheet(c, list, hl, (hash) => sheetPicture(ctx.model, hash));
  ui.shopPdf.addEventListener('click', async () => {
    if (!shopList) return;
    const mark = shopMark;   // another part can be chosen while this one is written
    const { bytes, missing } = await toPdf(shopList, { title: tr('app.shop.title', { mark }) });
    if (!(await download(safeName() + ' ' + mark + '.pdf', new Blob([bytes], { type: 'application/pdf' })))) return;
    print(tr('app.shop.saved', { mark }) + (missing ? ' ' + tr('app.pdf.missing', { n: missing }) : ''));
  });
  ui.shopAll.addEventListener('click', async () => {
    if (!shopSheets) return;
    const n = shopSheets.length;   // the dialog can close while they are written
    const { bytes, missing } = await toPdf(shopSheets, { title: tr('app.shop.set-title', { name: ctx.model.state.name }) });
    if (!(await download(safeName() + ' ' + tr('app.shop.file') + '.pdf', new Blob([bytes], { type: 'application/pdf' })))) return;
    print(tr('app.shop.saved.all', { n }) + (missing ? ' ' + tr('app.pdf.missing', { n: missing }) : ''));
  });
  ui.shopClose.addEventListener('click', () => ui.shop.close());
  ui.shop.addEventListener('close', () => { shopSheets = null; shopList = null; restoreFocus(); });

  // the pointer on a sheet: dimensions, notes, moves … (sheet-tools.js TOOLS)
  const tools = (canvas, dialog, kind, sheet, refill) => mountTools({ canvas, bar: dialog.querySelector('[data-dimbar]'), kind, sheet, refill, edit, ctx, draw: (hl) => drawList(canvas, sheet(), hl) });
  const dwgAdj = tools(ui.dwgCanvas, ui.dwg, 'dwg', () => ctx.dwgSet?.sheets[Number(ui.dwgSheet.value) || 0], () => { fillDrawings(Number(ui.dwgSheet.value) || 0); });
  const shopAdj = tools(ui.shopCanvas, ui.shop, 'shop', () => shopList, () => { fillShop(null, Number(ui.shopSheet.value) || 0); });

  return { makeDrawings, exportSet, openDrawings, openShop, drawList };
}
