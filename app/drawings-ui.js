/* SPDX-License-Identifier: Apache-2.0 */
/**
 * drawings-ui.js: detailcraft.js's 23 bindings for this topic, moved out of start() unchanged (0.10 PERF.71, code-mains-10; no behaviour change).
 * mountDrawings(ctx) is called once by start(); ctx carries what the closure shared with this code: values by name, and
 * accessors for the variables start() assigns (read and written as ctx.<name>, exactly as the closure's own variable was).
 */
import { reportAt } from './tank-report-ui.js';
import { distinctNames } from './file-names.js';
import { drawingSet, officeFor } from './drawings.js';
import { toPdf } from './pdf.js';
import { t as tr } from './i18n.js';
import { PAPER_KEYS, paperLabel, DEFAULT_PAPER, isPaperKey } from './paper.js';
import { crowd } from './sheet-crowd.js';
import { localDay, clockAsUtc } from './local-date.js';
import { sheetStatus, planIssue } from './issues.js';
import { el } from './ui-util.js';
import { sheetDxf, sheetModel, pictures, scansBehind, logoFiles, LAYER_SETS } from './dwgout.js';
import { zip } from './zip.js';
import { mountCad } from './cad-ui.js';
import { hasSolid } from './export-ui.js';
import { shopSet, shopWeldText, shopRefusal, offSteelMarks } from './shop.js';
import { keptFrom } from './kept-marks.js';
import { keptCovers } from './cover/marks.js';
import { madeOf } from './cover/cover-list.js';
import { issuedState } from './model.js';
import { makeCopies, copiesOf, batchesOf, COPIES_ROOM } from './issue-copies.js';
import { mountIssued } from './issued-ui.js';
import { paintSheet } from './sheet-canvas.js';
import { mountTools } from './sheet-tools.js';
import { askIssue } from './notes-ui.js';
import { sheetSteps, undoKey } from './sheet-undo.js';
import { drawOptions } from './sheet-state.js';
import { mountRules } from './dim-rules-ui.js';
import { mountSheetGen, heldMarks, askUnbuilt } from './sheet-gen-ui.js';
import { sheetGenOn } from './sheet-gen.js';
import { sheetPicture } from './title-ui.js';
import { withUnits, dimStyle, lenText, plateText } from './dim-style.js';
import { ROLLED } from './roll-sheet.js';

/** Where the sheet shown at `at` is in the set made anew: a rolled piece's own sheet (roll-sheet.js) can come or go with the size of the paper. */
function sameSheet(was, now, at) {
  const id = was?.[at]?.id, find = (q) => now.findIndex((s) => s.id === q); if (!id) return at;
  const k = find(id); return k >= 0 ? k : id.endsWith(ROLLED) && find(id.slice(0, -ROLLED.length)) >= 0 ? find(id.slice(0, -ROLLED.length)) : at;
}

export function mountDrawings(ctx) {
  const { ui, print, fillPaper, setSetting, askSetting, selectedPart, safeName, download, exportNc, exportIfc, restoreFocus, mm } = ctx;

  // Ctrl+Z and Ctrl+Y in a drawings window go back over the edits made in it, never over what was done to the model before it opened
  const steps = sheetSteps(() => ctx.model), edit = steps.counted(ctx.edit);
  for (const dlg of [ui.dwg, ui.shop]) dlg.addEventListener('keydown', (e) => {
    const how = undoKey(e);
    if (!how) return;
    e.preventDefault(); e.stopPropagation();
    const label = steps[how]();
    if (label === null) { print(tr('app.' + how + '.nothing')); return; }
    refreshDrawings();
    print(tr('app.' + how + '.done', { label }));
  });

  /** The drawing settings: the browser's (`set`), under the project's own (state.sheetSetup). */
  const opts = (state = ctx.model.state, set = ctx.settings) => drawOptions(state, set);
  function makeDrawings(paper = opts().paper, titleBlock = null, state = ctx.model.state, marks = ctx.marks, set = ctx.settings) { const o = opts(state, set); return drawingSet(state, ctx.built, marks, { date: (titleBlock?.use && titleBlock.date) || localDay(), paper, block: o.block, asmDims: o.asmDims, approval: o.approval, places: o.places, sections: o.sections, below: o.below, layout: o.layout, splices: ctx.splices(state, set), dims: o.dims, office: officeFor(ctx.office(o.block), state.titleFields), titleBlock }); }
  /** What a PDF had to do without: letters its font lacks, a logo that could not be read. */
  const lacks = ({ missing, lost }) => (missing ? ' ' + tr('app.pdf.missing', { n: missing }) : '') + (lost ? ' ' + tr('app.pdf.no-logo') : '');
  /** The whole set as one PDF and its download (true when it was saved): the drawings dialog's "all sheets" button, and the export set's entry (exportSet). */
  async function saveSetPdf(set) {
    const { bytes, missing, lost } = await toPdf(set.sheets, { title: tr('app.dwg.pdf-title', { name: ctx.model.state.name }) });
    if (!(await download(safeName() + ' ' + tr('app.dwg.file') + '.pdf', new Blob([bytes], { type: 'application/pdf' })))) return false;
    print(tr('app.dwg.saved.pdf', { n: set.sheets.length, ref: set.ref }) + lacks({ missing, lost }));
    return true;
  }
  /**
   * The export set's entry (SuperCad Studio's Finalize and export, SC.7): the Output menu's writers run with options instead of the drawings dialog; the files
   * leave through the same download. sheets() → the drawing set's sheets with their issue revision; can(kind) → null | 'empty' | 'unknown';
   * run(kind, o) → [{ sheets }] for the PDF (one entry per page, in page order). o = { paper: 'iso-a3' | 'A3' … (else the sheet size in Settings) }
   */
  const paperOf = (k) => { const x = k === 'tabloid' ? 'ANSI-B' : String(k || '').replace(/^iso-/i, '').toUpperCase(); return PAPER_KEYS.includes(x) ? x : opts().paper; };   // tabloid is this app's ANSI B
  const sheetRows = (set, block = false) => { const st = sheetStatus(set.sheets, ctx.model.state.issues); return set.sheets.map((sh) => ({ id: sh.id, number: sh.number, title: sh.title, scale: sh.scale, revision: st.get(sh.id)?.rev || '', paper: sh.paper, block })); };
  const drawable = () => ctx.built.parts.length > 0 || madeOf({ state: ctx.model.state, built: ctx.built }).some((m) => m.laid.pieces.length) || !!ctx.model.state.masonry?.length;   // steel, sheets by points on nothing, or walls of block or brick
  const exportSet = {
    kinds: ['pdf', 'dstv', 'ifc'],
    sheets: () => (drawable() ? sheetRows(makeDrawings()) : []),
    can: (kind) => (!exportSet.kinds.includes(kind) ? 'unknown' : (kind === 'ifc' ? hasSolid(ctx) : kind === 'pdf' ? drawable() : ctx.built.parts.length) ? null : 'empty'),
    async run(kind, o = {}) {
      if (kind === 'pdf') { const set = makeDrawings(paperOf(o.paper), o.titleBlock || null); if (!set.sheets.length) return []; if (!(await saveSetPdf(set))) return []; return [{ sheets: sheetRows(set, !!o.titleBlock) }]; }   // o.titleBlock: the project's fields go in the sheets' own title block
      if (kind === 'dstv') await exportNc(); else if (kind === 'ifc') await exportIfc({ ifcSchema: o.ifcSchema || 'IFC4' });   // 0.11 IFC43.2: the Export set's IFC version answer; none = IFC4, never a dialog
      return [];
    },
  };
  /** The papers of these sheets, for a sentence: a sheet can have its own (part-sheets-ui.js). */
  const papersOf = (sheets) => [...new Set(sheets.map((sh) => paperLabel(sh.paper)))].join(', ');
  function openDrawings() {
    if (!drawable()) { print(tr('app.dwg.nothing')); return; }
    if (!fillDrawings(0)) return;
    steps.clear();
    ctx.lastFocus = document.activeElement;
    ui.dwg.showModal();
    dwgAdj.clear();
    requestAnimationFrame(() => dwgAdj.shown());
    ui.dwgSheet.focus();
  }
  let dwgAt = 0, shopAt = 0;   // the version of the model that the sheets of each window were made from
  /** (Re)makes the set on the chosen sheet size (or takes the one just made) and fills the dialog; keeps the sheet shown. */
  function fillDrawings(at, set = makeDrawings()) {
    at = sameSheet(ctx.dwgSet?.sheets, set.sheets, at); ctx.dwgSet = set; dwgAt = ctx.model.version;
    if (!ctx.dwgSet.sheets.length) { print(tr('app.dwg.empty')); return false; }
    const st = sheetStatus(ctx.dwgSet.sheets, ctx.model.state.issues);
    const tag = (sh) => { const x = st.get(sh.id); return !x.issued ? '' : x.changed ? ' ' + tr('issue.tag.changed', { rev: x.rev }) : ' ' + tr('issue.tag.rev', { rev: x.rev }); };
    ui.dwgSheet.replaceChildren(...ctx.dwgSet.sheets.map((sh, i) => el('option', { value: String(i) }, sh.number + ' — ' + sh.title + ' (' + sh.scale + ')' + tag(sh))));
    ui.dwgSheet.value = String(Math.min(at, ctx.dwgSet.sheets.length - 1));
    syncIssue();
    fillPaper(ui.dwgPaper, false, opts().paper);
    ui.dwgLayers.value = ctx.settings.cadLayers;
    const full = ctx.dwgSet.sheets.filter(crowd);
    ui.dwgNote.textContent = tr('dwg.note', { n: ctx.dwgSet.sheets.length, paper: papersOf(ctx.dwgSet.sheets), ref: ctx.dwgSet.ref }) + (full.length ? ' ' + tr('dwg.crowd', { list: full.map((s) => s.number).join(', ') }) : '');
    { const free = ctx.markState?.()?.freeNote(() => { if (ctx.dwgSet) fillDrawings(Number(ui.dwgSheet.value) || 0); }); if (free) ui.dwgNote.append(' ', free); }   // marks that can still change (mark-state-ui.js)
    ctx.sheetGen.sync();
    return true;
  }
  /** The sheet size chosen in a dialog: the project's own when it has one, else the setting. Issued sheets that would change are asked about; the list goes back when it is not done. */
  async function setPaper(sel) {
    const paper = isPaperKey(sel.value) ? sel.value : DEFAULT_PAPER;
    if (!(await askSetting('paper', paper, tr('dwg.paper.set', { paper: paperLabel(paper) }), edit))) fillPaper(sel, false, opts().paper);
  }
  ui.dwgPaper.addEventListener('change', async () => {
    await setPaper(ui.dwgPaper);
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
    issued.sync(ui.dwg.querySelector('[data-issue-copies]'), 'dwg');
    reportAt({ root: ui.dwg.parentNode, download, print, safeName, state: () => ctx.model.state }, ui.dwg.querySelector('[data-dwg-tank]'), sh);   // a tank's sheet: its calculation report
  }
  /**
   * Issues sheets of a set, each with a copy as it will be printed: the set is made with the issues already in the model, so its title blocks say the new
   * revision, and that set is what the window shows next. One undo step; in a live session several, when one edit cannot carry them all.
   * o = { sheets: the set shown, plain() → its hashes in no language (sheet-lang.js), ids, note, make(state) → the set anew, show(set) }
   */
  let issuing = false;
  async function issueCopies(o) {
    if (issuing) return;
    const m = ctx.model, v = m.version, list = planIssue(o.sheets, m.state.issues, o.ids, { date: localDay(), note: o.note, plain: o.plain() });
    if (!list.length || !askUnbuilt(m.state)) return;
    issuing = true;
    try {
      if (!(await askIssue(ui.dwg.parentElement, { sheets: o.sheets, ids: list.map((x) => x.sheet), state: m.state, marks: ctx.marks, built: ctx.built }))) return;   // notes left out, weld symbols that are not the model's
      const keep = (some) => { const ids = new Set(some.map((x) => x.sheet)); return [...keptFrom(ctx.marks, m.state.footings, o.sheets.filter((s) => ids.has(s.id))), ...keptCovers(m.state, ctx.built, o.sheets.filter((s) => ids.has(s.id))), ...heldMarks(m.state, ctx.marks)]; };   // an issued mark stays
      const set = o.make(issuedState(m.state, list, keep(list))), { copies, pictures: pics, full } = await makeCopies(set.sheets, list, COPIES_ROOM - copiesOf(m.state.issues, m.issueCopies).chars);
      if (ctx.model !== m) return;
      if (m.version !== v) { o.show(); print(tr('issue.copy.moved')); return; }   // a colleague's edit came in: what was drawn is not the model any more
      for (const x of list) if (copies.has(x.sheet)) x.copy = m.issueCopies.put(copies.get(x.sheet));
      for (const p of pics) m.issueCopies.put(p);
      for (const some of batchesOf(list, copies, m.editRoom, pics)) if (!edit(tr('issue.undo'), (tx) => { tx.addIssues(some); tx.keepMarks(keep(some)); })) { o.show(); return; }
      o.show(set);
      void ctx.issuedNow?.(list);   // a version of the model kept with the issue, when that is asked for (ver-ui.js)
      print((list.length === 1 ? tr('issue.done.one', { number: list[0].number, rev: list[0].rev }) : tr('issue.done.all', { n: list.length })) + (full ? ' ' + tr('issue.copy.full', { n: full }) : ''));
    } finally { issuing = false; }
  }
  const issueSheets = (ids) => issueCopies({ sheets: ctx.dwgSet.sheets, plain: ctx.dwgSet.plain, ids, note: ui.issueNote.value, make: (state) => makeDrawings(undefined, null, state),
    show(set) { if (ctx.dwgSet && fillDrawings(Number(ui.dwgSheet.value) || 0, set)) dwgAdj.shown(); } });
  ui.issueOne.addEventListener('click', () => (ctx.dwgSet ? issueSheets([ctx.dwgSet.sheets[Number(ui.dwgSheet.value)].id]) : null));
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
  const writer = async () => { try { return dwgWriter ||= await import('./dwg/write.js'); } catch { return null; } };
  async function cadFiles(sheets, f = ui.dwgFormat.value, nameOf = (sh) => sh.number) {
    const layers = ctx.settings.cadLayers;
    const name = (sh) => safeName() + ' ' + nameOf(sh) + (f === 'dxf' ? '.dxf' : '.dwg');
    if (f === 'dxf') {
      const left = new Map();   // what is left out, by kind
      const files = sheets.map((sh) => { const r = sheetDxf(sh, { title: sh.title, layers }); for (const n of r.notes) left.set(n.key, (left.get(n.key) || 0) + n.n); return { name: name(sh), data: latin1(r.text) }; });
      return { files: distinctNames(files).files, notes: [...[...left].map(([key, n]) => tr(key, { n })), ...(sheets.some((sh) => sh.items.some((it) => it.k === 'image' && it.data && !it.cloud)) ? [tr('dwg.note.logo')] : [])] };
    }
    if (!(await writer())) { print(tr('dwg.nowriter')); return null; }
    const version = f.slice(4), n = sheets.reduce((a, sh) => a + pictures(sh), 0), scans = sheets.reduce((a, sh) => a + scansBehind(sh), 0), notes = [...(n ? [tr('dxf.note.images', { n })] : []), ...(scans ? [tr('pc.sheet.cad', { n: scans })] : [])], logos = logoFiles(sheets);
    const files = sheets.map((sh) => { const r = dwgWriter.writeDwg(sheetModel(sh, { title: sh.title, layers, logos }), { version, created: clockAsUtc() }); notes.push(...r.report.notes); return { name: name(sh), data: r.bytes }; });
    // a DWG keeps only a link to its pictures: the logo goes in the zip beside the drawings
    if (logos.size) { files.push(...logos.values()); notes.push(tr('tb.dwg.logo', { file: [...logos.values()].map((q) => q.name).join(', ') })); }
    return { files: distinctNames(files).files, notes, sheets: sheets.length };
  }
  const latin1 = (s) => Uint8Array.from(s, (c) => c.charCodeAt(0) & 255);
  async function saveCad(sheets, all) {
    // read before the wait: the dialog can close, or its format change, while the writer loads
    const ext = ui.dwgFormat.value === 'dxf' ? 'DXF' : 'DWG', format = fmtName(), paper = papersOf(sheets);
    const r = await cadFiles(sheets);
    if (!r) return;
    const ok = await (r.files.length === 1 ? download(r.files[0].name, new Blob([r.files[0].data], { type: 'application/octet-stream' }))
      : download(safeName() + ' ' + tr('app.dwg.file') + ' ' + ext + '.zip', new Blob([zip(r.files)], { type: 'application/zip' })));
    if (ok) print(tr(all ? 'dwg.saved.all' : 'dwg.saved.one', { n: r.sheets ?? r.files.length, format, paper }) + (r.notes.length ? ' ' + r.notes.join(' ') : ''));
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
    const { bytes, missing, lost } = await toPdf(sh, { title: sh.number + ' ' + sh.title });
    if (!(await download(safeName() + ' ' + sh.number + '.pdf', new Blob([bytes], { type: 'application/pdf' })))) return;
    print(tr('app.dwg.saved.sheet', { number: sh.number }) + lacks({ missing, lost }));
  });

  // ---- shop drawing dialog ----
  let shopSheets = null, shopPlain = null, shopList = null, shopMark = '';
  function openShop() {
    if (!ctx.built.parts.length) { print(tr('app.dwg.nothing')); return; }
    const part = selectedPart();
    const open = fillShop(part ? part.id : null, 0);
    if (!open && offSteel()) print(offSteel());
    if (part && shopRefusal(part)) print(shopRefusal(part));
    if (!open) return;
    steps.clear();
    ctx.lastFocus = document.activeElement;
    ui.shop.showModal();
    requestAnimationFrame(drawShop);
    ui.shopPdf.focus();
  }
  /** What the part drawings are made with. ctx.shopInfo: part-sheets-ui.js tries the small parts with the same. */
  function shopInfo(state = ctx.model.state, set = ctx.settings) {
    const date = localDay();
    // clip angles welded to the column on site: no shop weld of the angle. A project whose sheets are written the older way keeps the line it was issued with
    const onSite = (x) => x.field && x.whereKey === 'sj.weld.ca-toe' && sheetGenOn(state);
    const by = new Map(); for (const w of ctx.built.welds) if (!onSite(w)) for (const id of w.between) (by.get(id) || by.set(id, []).get(id)).push(w);
    const weld = (part, skip = null) => { const w = by.get(part.id)?.find((x) => !skip?.(x)); return w ? shopWeldText(w) : ''; };
    const o = opts(state, set);
    return { state, model: state.name, date, paper: o.paper, block: o.block, office: officeFor(ctx.office(o.block), state.titleFields), dims: o.dims, issues: state.issues, weld };
  }
  ctx.shopInfo = shopInfo;
  ctx.shopIds = () => (shopSheets ? new Set(shopSheets.map((s) => s.id)) : null);
  /** The part drawings: one sheet per part mark, on the chosen sheet size; small parts can share one (part-sheets.js). */
  const makeShop = (state = ctx.model.state, marks = ctx.marks, set = ctx.settings) => shopSet(ctx.built, marks, shopInfo(state, set));
  /** (Re)makes them (or takes those just made). Opens on the part's own mark, else on sheet `at`. */
  function fillShop(partId, at, set = makeShop()) {
    if (!set.sheets.length) { print(tr('app.dwg.empty')); return false; }
    at = sameSheet(shopSheets, set.sheets, at); shopSheets = set.sheets; shopPlain = set.plain; shopAt = ctx.model.version;
    const own = partId ? shopSheets.findIndex((s) => s.ids?.includes(partId)) : -1;
    const st = sheetStatus(shopSheets, ctx.model.state.issues), tag = (s) => { const x = st.get(s.id); return !x.issued ? '' : x.changed ? ' ' + tr('issue.tag.changed', { rev: x.rev }) : ' ' + tr('issue.tag.rev', { rev: x.rev }); };
    ui.shopSheet.replaceChildren(...shopSheets.map((s, i) => el('option', { value: String(i) }, !onePart(s) ? s.number + ' — ' + s.title + (s.covers || s.template?.rolled ? tag(s) : '') : s.mark + ' — ' + s.profileName + ' x ' + mm(s.length) + (s.count > 1 ? ' (' + s.count + ')' : '') + tag(s))));
    ui.shopSheet.value = String(own >= 0 ? own : Math.min(at, shopSheets.length - 1));
    ui.shopAll.lastChild.textContent = ' ' + tr('shop.all', { n: shopSheets.length });
    fillPaper(ui.shopPaper, false, opts().paper);
    shopOff = offSteel();
    showShop(); ctx.sheetGen.sync();
    return true;
  }
  /** One part's own drawing: not a template of its end, nor a sheet with several parts (part-sheets.js), which have a number and a title. */
  const onePart = (s) => !!s.mark && !s.template;
  let shopOff = '';   // what the dialog says of the marks that have no sheet
  /** Names the marks without a sheet because a hole or a cope is not on the steel; '' when there are none. */
  function offSteel() {
    const marks = offSteelMarks(ctx.built, ctx.marks);
    return marks.length ? tr('app.shop.off-steel', { marks: marks.join(', ') }) : '';
  }
  function showShop() {
    const s = shopSheets[Number(ui.shopSheet.value)] || shopSheets[0];
    shopList = s; shopMark = onePart(s) ? s.mark : s.number;   // a template is saved under its own name (br1 T1)
    ui.shopH.textContent = !onePart(s) ? s.title : tr('app.shop.title', { mark: shopMark });
    ui.shopNote.textContent = (!s.profileName ? paperLabel(s.paper) : withUnits(opts().dims, () => tr(dimStyle().units === 'ftin' ? 'shop.note-ftin' : 'shop.note', { part: plateText(s.profileName) + ' x ' + lenText(s.length), n: s.count, paper: paperLabel(s.paper) }))) + (shopOff && ' ' + shopOff);
    syncShopIssue();
  }
  // ---- issuing part drawings: the same log, letters and rule as the drawing set's sheets (issues.js) ----
  const shopIssue = (n) => ui.shop.querySelector('[data-shop-issue-' + n + ']');
  function syncShopIssue() {
    if (!shopSheets || !shopList) return;
    const st = sheetStatus(shopSheets, ctx.model.state.issues), x = st.get(shopList.id), one = shopIssue('one'), all = shopIssue('all');
    const total = (q) => Object.values(q || {}).reduce((a, n) => a + n, 0);
    shopIssue('status').textContent = !x.issued ? tr('issue.st.new') : x.onlyQty ? tr('issue.st.qty', { rev: x.rev, date: x.date, was: total(x.qtyWas), now: total(shopList.qty) }) : x.changed ? tr('issue.st.changed', { rev: x.rev, date: x.date }) : tr('issue.st.current', { rev: x.rev, date: x.date });
    shopIssue('status').classList.toggle('is-changed', x.issued && x.changed);
    one.disabled = x.issued && !x.changed; one.title = one.disabled ? tr('issue.one.why') : '';
    const n = shopSheets.filter((s) => st.get(s.id).changed).length;
    all.textContent = tr('issue.all', { n }); all.disabled = !n;
    issued.sync(shopIssue('copies'), 'shop');
  }
  const issueShop = (ids) => issueCopies({ sheets: shopSheets, plain: shopPlain, ids, note: shopIssue('note').value, make: makeShop,
    show(set) { if (shopSheets && fillShop(null, Number(ui.shopSheet.value) || 0, set)) { shopAdj.clear(); drawShop(); } } });
  shopIssue('one').addEventListener('click', () => (shopList ? issueShop([shopList.id]) : null));
  shopIssue('all').addEventListener('click', () => { if (shopSheets) { const st = sheetStatus(shopSheets, ctx.model.state.issues); issueShop(shopSheets.filter((s) => st.get(s.id).changed).map((s) => s.id)); } });
  ui.shopSheet.addEventListener('change', () => { if (shopSheets) { showShop(); shopAdj.clear(); drawShop(); } });
  ui.shopPaper.addEventListener('change', async () => {
    await setPaper(ui.shopPaper);
    if (shopSheets && fillShop(null, Number(ui.shopSheet.value) || 0)) drawShop();
  });
  function drawShop() { if (shopList) shopAdj.shown(); }
  /** The logo as a picture to paint, or null until it is read (then `ready` runs). */
  const read = new Map();
  function pictureOf(data, ready) {
    let p = read.get(data);
    if (!p) { if (read.size > 8) read.clear(); p = { img: new Image(), ok: false, wait: [] }; read.set(data, p); p.img.onload = () => { p.ok = true; for (const f of p.wait.splice(0)) f(); }; p.img.src = data; }
    if (!p.ok) p.wait.push(ready);
    return p.ok ? p.img : null;
  }
  const drawList = (c, list, hl = null) => { if (!list) return; c._list = list; paintSheet(c, list, hl, (it) => (it.data ? pictureOf(it.data, () => { if (c.isConnected && c._list === list) drawList(c, list, hl); }) : sheetPicture(ctx.model, it.hash))); };
  ui.shopPdf.addEventListener('click', async () => {
    if (!shopList) return;
    const mark = shopMark;   // another part can be chosen while this one is written
    const { bytes, missing, lost } = await toPdf(shopList, { title: tr('app.shop.title', { mark }) });
    if (!(await download(safeName() + ' ' + mark + '.pdf', new Blob([bytes], { type: 'application/pdf' })))) return;
    print(tr('app.shop.saved', { mark }) + lacks({ missing, lost }));
  });
  ui.shopAll.addEventListener('click', async () => {
    if (!shopSheets) return;
    const n = shopSheets.length;   // the dialog can close while they are written
    const { bytes, missing, lost } = await toPdf(shopSheets, { title: tr('app.shop.set-title', { name: ctx.model.state.name }) });
    if (!(await download(safeName() + ' ' + tr('app.shop.file') + '.pdf', new Blob([bytes], { type: 'application/pdf' })))) return;
    print(tr('app.shop.saved.all', { n }) + lacks({ missing, lost }));
  });
  ui.shopClose.addEventListener('click', () => ui.shop.close());
  ui.shop.addEventListener('close', () => { shopSheets = null; shopPlain = null; shopList = null; restoreFocus(); });

  // the dimension rules and the project's own setup (dim-rules-ui.js): what a change of them does to the sheets is drawn before it is made
  const drawKind = (kind, state, marks, set) => (kind === 'shop' ? makeShop(state, marks, set) : makeDrawings(opts(state, set).paper, null, state, marks, set)).sheets;
  const rules = mountRules({ ctx, root: ui.dwg.parentElement, draw: drawKind });
  ctx.rules = rules;
  ctx.sheetGen = mountSheetGen({ ctx, root: ui.dwg.parentElement, edit, draw: drawKind, after: refreshDrawings, dialogs: [ui.dwg, ui.shop] });   // each bolt on one sheet, and what else is written another way
  // the pointer on a sheet: dimensions, notes, moves … (sheet-tools.js TOOLS)
  const tools = (canvas, dialog, kind, sheet, refill) => mountTools({ canvas, bar: dialog.querySelector('[data-dimbar]'), kind, sheet, refill, edit, ctx, draw: (hl) => drawList(canvas, sheet(), hl) });
  const dwgAdj = tools(ui.dwgCanvas, ui.dwg, 'dwg', () => ctx.dwgSet?.sheets[Number(ui.dwgSheet.value) || 0], () => { fillDrawings(Number(ui.dwgSheet.value) || 0); });
  const shopAdj = tools(ui.shopCanvas, ui.shop, 'shop', () => shopList, () => { fillShop(null, Number(ui.shopSheet.value) || 0); });

  // ---- the sheets as they were issued (issued-ui.js) ----
  // ---- DWG and DXF for an office (cad-ui.js) ----
  const cad = mountCad({ root: ui.dwg.parentElement, print, download, safeName, projectName: () => ctx.model.state.name, writer, sources: {
    dwg: { sheets: () => ctx.dwgSet?.sheets, at: () => Number(ui.dwgSheet.value) || 0, remake: () => makeDrawings().sheets, fresh: () => ctx.model.version === dwgAt },
    shop: { sheets: () => shopSheets, at: () => Number(ui.shopSheet.value) || 0, remake: () => makeShop().sheets, fresh: () => ctx.model.version === shopAt } } });
  for (const [dlg, kind] of [[ui.dwg, 'dwg'], [ui.shop, 'shop']]) dlg.querySelector('[data-cad-open]')?.addEventListener('click', () => cad.open(kind));

  const revOf = (sh) => tr('issued.file', { number: sh.number, rev: sh.rev });
  const issued = mountIssued({
    model: () => ctx.model, edit, print, root: ui.dwg.parentElement, formats: [...ui.dwgFormat.options], draw: drawList,
    async pdf(sheets, name, title) {
      const { bytes, missing } = await toPdf(sheets, { title });
      return (await download(safeName() + ' ' + name + '.pdf', new Blob([bytes], { type: 'application/pdf' }))) ? (missing ? [tr('app.pdf.missing', { n: missing })] : []) : null;
    },
    async cad(sheets, format, name) {
      const r = await cadFiles(sheets, format, revOf);
      if (!r) return null;
      return (await (r.files.length === 1 ? download(r.files[0].name, new Blob([r.files[0].data], { type: 'application/octet-stream' })) : download(safeName() + ' ' + name + '.zip', new Blob([zip(r.files)], { type: 'application/zip' })))) ? r.notes : null;
    },
  });
  ui.dwg.querySelector('[data-issue-copies]')?.addEventListener('click', () => { if (ctx.dwgSet) issued.open('dwg', ctx.dwgSet.sheets[Number(ui.dwgSheet.value)]?.id); });
  shopIssue('copies')?.addEventListener('click', () => { if (shopList) issued.open('shop', shopList.id); });

  /** The set again after the title block changed, when a drawings window is open. */
  function refreshDrawings() { if (ui.dwg.open && fillDrawings(Number(ui.dwgSheet.value) || 0)) dwgAdj.shown(); if (ui.shop.open && shopSheets && fillShop(null, Number(ui.shopSheet.value) || 0)) drawShop(); }
  return { sheetGen: ctx.sheetGen, refreshDrawings, makeDrawings, makeShop, exportSet, openDrawings, openShop, drawList, askChange: rules.askChange };
}
