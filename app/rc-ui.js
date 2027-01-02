/* SPDX-License-Identifier: Apache-2.0 */
/**
 * rc-ui.js — DetailCraft's Concrete tab, the concrete element's properties and the reinforcement shop drawings window (0.9 RC.1, session
 * rc-09). rc-detail.js + cc-rc (./rc/) do the work; this only asks and shows. An aid for an engineer to check, said on the tab.
 *
 *   mountRc(app) → { panel() → [nodes], props(el) → [nodes], openSheets(id | null), sheets(id | null) → [sheet], refresh(), make(kind, geometry) → the record of a new element }
 *   app = { getModel, rb() (rcBuild of the model now), edit(label, fn) → result | undefined, print(text), select(ref), rerender(), barLabel(name),
 *           paper() → key, numIn, textIn, selectIn, field, download(name, data, type), safeName(), root, drawList(canvas, list), toPdf,
 *           sheetGen() → sheet-gen-ui.js mountSheetGen,
 *           remember() (focus to come back to), restoreFocus(), shapeCode(shape), scheduleDims(shape, dims), schedule() → merged schedule,
 *           cutWall(id), trimWall(id) (optional: the tools that divide a wall where the person clicks, and take its top to a beam or a plane) }
 */
import { el } from './ui-util.js';
import { t } from './i18n.js';
import { codeFor, codeText } from './codes/codes.js';
import { BARS, BAR_SETS, BAR_SOURCE, BAR_SOURCE_BS } from './rebar.js';
import { hookWords } from './rc-hooks.js';
import { GAP_MOST, CRANK_MOST } from './rc/bar-settings.js';
import { fitField, gapField, underField } from './rc-fit-ui.js';
import { crankField, tiesField, crankOwn } from './rc-cols-ui.js';
import { frameField, frameOwn, frameOwnBeam } from './rc-frame-ui.js';
import { sheetFrame, listFrame } from './rc-frame.js';
import { hookFields } from './rc-hooks-ui.js';
import { DEFAULTS, checkText, sheetNotes, barOf, meshTable, roleText } from './rc-detail.js';
import { shaped, topsOf, ringPoint } from './rc/outline.js';
import { peakAdd, fitOpening, cornersOf, outlinePatch, changesCorners, levelOnly, handPast, handWatch } from './rc-place.js';
import { topDone, handSaid, measured, setMeasured, measuredChoices, arcWhy, widthIn, widthSaid } from './rc-place-ui.js';
import { isArc, arcSays, arcRadius, lengthOf, toCentre, fromCentre, widthFromCentre } from './rc/wall-arc.js';
import { SHEET_EXAMPLE, MESH_EXAMPLE, MESH_LAYERS } from './rc/mesh.js';
import { diagonalOf } from './rc/mesh-ring.js';
import { toCsv } from './csv.js';
import { checkDapped, dappedDrawing } from './dapped.js';
import { checkCorbel, corbelDrawing } from './corbel.js';
import { elementSheet, bendNotes, bendingSheets, bendingPages, placedSheet } from './rc/sheets.js';
import { tieNotes } from './rc-ties.js';
import { barNames, fewNames } from './bar-rows.js';
import { sentHead } from './bar-sent-ui.js';
import { textWidth } from './pdf.js';
import { barListOn } from './sheet-gen.js';
import { volumeNote } from './concrete-volume.js';
import { innerField } from './inner-ties-ui.js';
import { paperOf, paperName } from './paper.js';
import { localDay } from './local-date.js';
import { barsRef as modelRef } from './drawings.js';
import { footingKinds, footingSheet, footingTables } from './foot-sheet.js';
import { fromText } from './foundation-from.js';
import { sheetDxf } from './dwgout.js';
import { distinctNames } from './file-names.js';
import { zip } from './zip.js';

const mm = (v) => String(Math.round(v));
const kgs = (v) => (Math.round(v * 10) / 10).toFixed(1);

export function mountRc(app) {
  const model = () => app.getModel();
  const S = () => model().state;
  // what the add form remembers in this window (not saved)
  const add = { kind: 'beam', x1: '', y1: '', x2: '', y2: '', lv: '', lv2: '', w: 0, h: 0, t: 0 };
  const barOptions = () => [
    ...BAR_SETS.astm.map((b) => [b, app.barLabel(b) + ' (' + (Math.round(BARS.get(b).db * 10) / 10) + ' mm)']),
    ...BAR_SETS.bs.map((b) => [b, b + ' (' + BARS.get(b).db + ' mm)']),
  ];
  const kindWord = (k) => t('rc.kind.' + k);
  /** The ties of the bars between a column's corners: which, and what comes of it. */
  function innerRows(e, it) {
    const { held, positions, crossGaps } = it.res.info || {}; if (!held || (e.long.nw < 3 && e.long.nd < 3 && !e.ties.inner)) return [];
    return innerField(app, { id: 'dc-rc-inner', label: t('rc.f.ties.inner'), inner: e.ties.inner || null, nw: e.long.nw, nd: e.long.nd, w: e.w, d: e.d, gaps: crossGaps, state: held, bars: positions.length, checked: true,
      set: (inner) => editEl(e.id, { ties: { inner } }, t('bar2.tie.undo')) });
  }
  /** The ties between the corners a new column starts with: what the project says, or a new project's own choice while it has no concrete yet (model.js rcState). */
  const newInner = () => (S().rc ? S().rc.settings.inner || null : barListOn(S()) ? 'rule' : null);
  const editEl = (id, patch, label = t('rc.undo.change')) => app.edit(label, (tx) => tx.updateRc(id, patch));

  // ---------------------------------------------------------------- settings
  function settingsBlock() {
    const s = (S().rc?.settings) || app.rb().settings, aci = s.code !== 'ec2';
    const set = (patch) => app.edit(t('rc.undo.settings'), (tx) => tx.setRcSettings(patch));
    const rows = [
      ...app.field(t('rc.set.code'), app.selectIn([...(codeFor(S(), 'concrete').known ? [] : [[s.code, codeText(s.code)]]), ['aci', t('rc.code.aci')], ['ec2', t('rc.code.ec2')]], s.code, (v) => set({ code: v }), { id: 'dc-rc-code' })),
      ...app.field(t(aci ? 'rc.set.fc' : 'rc.set.fck'), app.numIn(s.fc, (v) => set({ fc: v }), { id: 'dc-rc-fc' })),
      ...app.field(t(aci ? 'rc.set.fy' : 'rc.set.fyk'), app.numIn(s.fy, (v) => set({ fy: v }), { id: 'dc-rc-fy' })),
      ...app.field(t('rc.set.stock'), app.numIn(s.stock, (v) => set({ stock: v }), { id: 'dc-rc-stock' })),
      ...app.field(t('rc.set.lapclear'), app.numIn(s.lapClear ?? 5, (v) => set({ lapClear: v }), { id: 'dc-rc-lapclear' })),   // MW.1514
      ...app.field(t('rc.set.laparc'), app.numIn(s.lapArc ?? 20, (v) => set({ lapArc: v }), { id: 'dc-rc-laparc' })),   // MW.1645
      ...app.field(t('rc.set.collap'), app.selectIn([['compression', t('rc.collap.compression')], ['tension', t('rc.collap.tension')]], s.colLap, (v) => set({ colLap: v }), { id: 'dc-rc-collap' })),
    ];
    rows.push(...app.field(t('rc.set.inner'), app.selectIn([['', t('bar2.tie.none')], ['rule', t('bar2.tie.by-rule')]], newInner() || '', (v) => set({ inner: v || null }), { id: 'dc-rc-inner-new' })));
    rows.push(...fitField(app, set, barListOn(S()) ? 'x' : ''), ...gapField(app, set, barListOn(S()) ? GAP_MOST.usual : null), ...crankField(app, set, barListOn(S()) ? CRANK_MOST.usual : null), ...tiesField(app, set, barListOn(S()) ? 'put' : ''), ...frameField(app, set));
    const apart = String((S().rc ? s.sheet : barListOn(S()) && 3) || ''), anew = (v) => (S().rc?.elements || []).filter((e) => v === '3' || apart === '3' || e.kind === 'column').length;
    rows.push(...app.field(t('rc.set.sheet'), app.selectIn([['', t('rc.apart.off')], ['2', t('rc.apart.on')], ['3', t('rc.apart.beams')]], apart, (v) => { const n = anew(v); if (n && !window.confirm(t('rc.apart.ask', { n }))) app.rerender(); else set({ sheet: v ? Number(v) : null }); }, { id: 'dc-rc-sheet-way' })));
    if (s.grade && s.grade.fy !== s.fy) rows.push(...app.field(t('rc.set.grade'), el('span', { className: 'dc-note', dataset: { rcGradeOther: '' } }, t('bar2.grade.other', { name: s.grade.name, was: s.grade.fy, fy: s.fy }))));
    if (aci) rows.push(
      ...app.field(t('rc.set.lambda'), app.selectIn([['1', t('rc.lambda.normal')], ['0.75', t('rc.lambda.light')]], String(s.lambda), (v) => set({ lambda: Number(v) }), { id: 'dc-rc-lambda' })),
      ...app.field(t('rc.set.coating'), app.selectIn([['none', t('rc.coating.none')], ['epoxy', t('rc.coating.epoxy')], ['galvanized', t('rc.coating.galvanized')]], s.coating, (v) => set({ coating: v }), { id: 'dc-rc-coating' })),
      ...app.field(t('rc.set.exposure'), app.selectIn([['interior', t('rc.exposure.interior')], ['exposed', t('rc.exposure.exposed')], ['earth', t('rc.exposure.earth')]], s.exposure, (v) => set({ exposure: v }), { id: 'dc-rc-exposure' })),
      ...app.field(t('rc.set.lapclass'), app.selectIn([['B', t('rc.lapclass.b')], ['A', t('rc.lapclass.a')]], s.lapClass, (v) => set({ lapClass: v }), { id: 'dc-rc-lapclass' })),
      ...hookFields(app, set));
    else rows.push(
      ...app.field(t('rc.set.gammac'), app.numIn(s.gammaC, (v) => set({ gammaC: v }), { id: 'dc-rc-gc' })),
      ...app.field(t('rc.set.gammas'), app.numIn(s.gammaS, (v) => set({ gammaS: v }), { id: 'dc-rc-gs' })),
      ...app.field(t('rc.set.alphact'), app.numIn(s.alphaCt, (v) => set({ alphaCt: v }), { id: 'dc-rc-act' })));
    return [el('h4', { className: 'dc-sub' }, t('rc.set.title')), el('div', { className: 'dc-props', dataset: { rcSettings: '' } }, ...rows),
      el('p', { className: 'dc-note' }, t(aci ? 'rc.set.note.aci' : 'rc.set.note.ec2'))];
  }

  // ---------------------------------------------------------------- adding by grid
  const gridX = () => S().grids.x, gridY = () => S().grids.y, levels = () => S().levels;
  const atX = (lab) => gridX().find((g) => g.label === lab)?.at, atY = (lab) => gridY().find((g) => g.label === lab)?.at, atL = (n) => levels().find((l) => l.name === n)?.z;
  function addBlock() {
    const gx = gridX(), gy = gridY(), lv = levels();
    if (!gx.length || !gy.length || !lv.length) return [el('p', { className: 'dc-note' }, t('rc.add.nogrid'))];
    const pickX = (k) => app.selectIn(gx.map((g) => [g.label, g.label]), add[k] || gx[k === 'x2' ? Math.min(1, gx.length - 1) : 0].label, (v) => { add[k] = v; }, { id: 'dc-rc-add-' + k });
    const pickY = (k) => app.selectIn(gy.map((g) => [g.label, g.label]), add[k] || gy[k === 'y2' && add.kind !== 'beam' ? Math.min(1, gy.length - 1) : 0].label, (v) => { add[k] = v; }, { id: 'dc-rc-add-' + k });
    const pickL = (k, i) => app.selectIn(lv.map((l) => [l.name, l.name]), add[k] || lv[Math.min(i, lv.length - 1)].name, (v) => { add[k] = v; }, { id: 'dc-rc-add-' + k });
    const D = DEFAULTS[add.kind];
    const rows = [...app.field(t('rc.add.kind'), app.selectIn(['beam', 'column', 'slab', 'wall'].map((k) => [k, kindWord(k)]), add.kind, (v) => { add.kind = v; add.w = add.h = add.t = 0; app.rerender(); }, { id: 'dc-rc-add-kind' }))];
    if (add.kind === 'column') rows.push(...app.field(t('rc.add.gridx'), pickX('x1')), ...app.field(t('rc.add.gridy'), pickY('y1')), ...app.field(t('rc.add.from'), pickL('lv', 0)), ...app.field(t('rc.add.to'), pickL('lv2', 1)));
    else rows.push(...app.field(t('rc.add.x1'), pickX('x1')), ...app.field(t('rc.add.y1'), pickY('y1')), ...app.field(t('rc.add.x2'), pickX('x2')), ...app.field(t('rc.add.y2'), pickY('y2')),
      ...app.field(add.kind === 'wall' ? t('rc.add.from') : t('rc.add.level'), pickL('lv', add.kind === 'wall' ? 0 : 1)), ...(add.kind === 'wall' ? app.field(t('rc.add.to'), pickL('lv2', 1)) : []));
    if (add.kind === 'beam' || add.kind === 'column') rows.push(...app.field(t('rc.f.w'), app.numIn(add.w || D.w, (v) => { add.w = v; }, { id: 'dc-rc-add-w' })), ...app.field(t(add.kind === 'beam' ? 'rc.f.h' : 'rc.f.d'), app.numIn(add.h || (D.h || D.d), (v) => { add.h = v; }, { id: 'dc-rc-add-h' })));
    else rows.push(...app.field(t('rc.f.t'), app.numIn(add.t || D.t, (v) => { add.t = v; }, { id: 'dc-rc-add-t' })));
    return [el('h4', { className: 'dc-sub' }, t('rc.add.title')), el('div', { className: 'dc-props', dataset: { rcAdd: '' } }, ...rows),
      el('div', { className: 'dc-actions' }, el('button', { type: 'button', className: 'btn-plot btn-sm-dc', dataset: { rcAddGo: '' }, onclick: addNow }, t('rc.add.go')))];
  }
  /** The record of a new element from its geometry, with its starting bars and the phase worked in: the same from this form and from clicks in the view. */
  function make(kind, geometry) {
    const e = { ...geometry, kind };
    // a bar set to match the steel the person works in: BS bars when the design code is EN 1992-1-1
    if ((S().rc?.settings?.code) === 'ec2') Object.assign(e, euroBars(kind));
    if (kind === 'column' && newInner()) e.ties = { ...(e.ties || DEFAULTS.column.ties), inner: { k: 'rule' } };
    return { ...e, phase: app.phase?.() || 1 };
  }
  function addNow() {
    const g = (k, fb) => document.getElementById('dc-rc-add-' + k)?.value ?? fb;
    const k = add.kind, D = DEFAULTS[k];
    const x1 = atX(g('x1')), y1 = atY(g('y1')), x2 = atX(g('x2')), y2 = atY(g('y2')), z = atL(g('lv')), z2 = atL(g('lv2'));
    let e;
    if (k === 'beam') e = { a: [x1, y1, z], b: [x2, y2, z], w: add.w || D.w, h: add.h || D.h };
    else if (k === 'column') e = { x: x1, y: y1, z0: Math.min(z, z2), z1: Math.max(z, z2), w: add.w || D.w, d: add.h || D.d };
    else if (k === 'slab') e = { x: (x1 + x2) / 2, y: (y1 + y2) / 2, L: Math.abs(x2 - x1), B: Math.abs(y2 - y1), z, t: add.t || D.t };
    else e = { a: [x1, y1], b: [x2, y2], z0: Math.min(z, z2), z1: Math.max(z, z2), t: add.t || D.t };
    const rec = make(k, e), id = app.edit(t('rc.undo.add', { kind: kindWord(k) }), (tx) => tx.addRc(rec));
    if (id) { app.print(t('rc.add.done', { kind: kindWord(k) })); app.select({ kind: 'rc', id }); }
  }
  /** Starting bars for EN 1992-1-1 (BS 4449 sizes): starting values, not design. */
  function euroBars(k) {
    if (k === 'beam') return { top: { bar: 'H16', n: 2 }, bot: { bar: 'H20', n: 3 }, skin: { bar: 'H12', n: 0 }, stir: { ...DEFAULTS.beam.stir, bar: 'H10' } };
    if (k === 'column') return { long: { bar: 'H25', nw: 3, nd: 3 }, ties: { ...DEFAULTS.column.ties, bar: 'H10' } };
    if (k === 'slab') return { bot: { u: { bar: 'H12', s: 200 }, v: { bar: 'H12', s: 200 } }, top: { on: true, u: { bar: 'H10', s: 250 }, v: { bar: 'H10', s: 250 } }, edges: { on: false, bar: 'H10', s: 250 }, trim: { bar: 'H16' } };
    return { u: { bar: 'H10', s: 250 }, v: { bar: 'H12', s: 250 }, ends: { on: true, bar: 'H10' }, trim: { bar: 'H16' } };
  }

  // ---------------------------------------------------------------- the tab
  function panel() {
    const rb = app.rb(), out = [];
    out.push(el('div', { className: 'dc-rep-head' }, el('h3', {}, t('rc.title')),
      el('button', { type: 'button', className: 'dc-linkbtn', dataset: { rcSheetsAll: '' }, onclick: () => openSheets(null) }, t('rc.sheets.open'))));
    out.push(el('p', { className: 'dc-note' }, t('rc.intro')));
    out.push(el('div', { className: 'dc-actions' }, el('button', { type: 'button', className: 'btn-line btn-sm-dc', dataset: { rcPlaceBar: '' }, title: t('rc.hand.tool.title'), onclick: () => app.placeBar() }, t('rc.hand.tool'))));   // MW.1513
    out.push(...addBlock());
    // the elements
    const rows = rb.items.map((it) => {
      const fails = it.checks.filter((c) => c.status === 'fail').length;
      const kg = it.res.groups.reduce((s, g) => s + barOf(g.bar).mass * g.length / 1000 * g.count, 0), n = it.res.groups.reduce((s, g) => s + g.count, 0);
      return el('tr', { dataset: { rcRow: it.el.id } },
        el('td', {}, el('button', { type: 'button', className: 'dc-linkbtn', onclick: () => app.select({ kind: 'rc', id: it.el.id }) }, rb.labels.get(it.el.id))),
        el('td', {}, sizeText(it.el)), el('td', { className: 'n' }, String(n)), el('td', { className: 'n' }, kgs(kg)),
        el('td', { className: 'n' }, fails ? String(fails) : '—'),
        el('td', {}, el('button', { type: 'button', className: 'dc-linkbtn', dataset: { rcSheet: it.el.id }, onclick: () => openSheets(it.el.id) }, t('rc.sheet.one'))));
    });
    out.push(el('h4', { className: 'dc-sub' }, t('rc.list.title', { n: rb.items.length })));
    if (rows.length) out.push(el('table', { className: 'dc-table', dataset: { rcList: '' } },
      el('thead', {}, el('tr', {}, ...['rc.col.element', 'rc.col.size', 'rc.col.bars', 'rc.col.kg', 'rc.col.problems', 'rc.col.drawing'].map((k, i) => el('th', { className: i >= 2 && i <= 4 ? 'n' : '', scope: 'col' }, t(k))))),
      el('tbody', {}, ...rows)));
    else out.push(el('p', { className: 'dc-note', dataset: { rcNone: '' } }, t('rc.list.none')));
    // bars read from a file
    const nl = S().rc?.loose?.length || 0;
    if (nl) {
      const hosts = new Map();
      for (const g of rb.loose) hosts.set(g.hostName || t('rc.loose.nohost'), (hosts.get(g.hostName || t('rc.loose.nohost')) || 0) + g.count);
      out.push(el('h4', { className: 'dc-sub' }, t('rc.loose.title', { n: nl })),
        el('p', { className: 'dc-note', dataset: { rcLoose: String(nl) } }, t('rc.loose.note', { hosts: [...hosts].slice(0, 12).map(([h, n]) => h + ' (' + n + ')').join(', ') })),
        el('div', { className: 'dc-actions' }, el('button', { type: 'button', className: 'btn-line btn-sm-dc btn-danger', dataset: { rcLooseRemove: '' }, onclick: () => { if (app.edit(t('rc.undo.loose-remove'), (tx) => tx.removeLoose(null))) app.print(t('rc.loose.removed', { n: nl })); } }, t('rc.loose.remove'))));
    }
    out.push(...meshListBlock(rb));
    out.push(...settingsBlock());
    out.push(el('p', { className: 'dc-note' }, t('rc.engineer')));
    return out;
  }
  const sizeText = (e) => (e.kind === 'beam' ? mm(e.w) + ' × ' + mm(e.h) : e.kind === 'column' ? mm(e.w) + ' × ' + mm(e.d) : e.kind === 'slab' ? mm(e.L) + ' × ' + mm(e.B) + ' × ' + mm(e.t) : mm(lengthOf(e)) + ' × ' + (e.tops ? mm(Math.min(e.tops[0], e.tops[1])) + '–' : '') + mm(e.z1 - e.z0) + ' × ' + mm(e.t));   // i18n-ignore: sizes

  // ---------------------------------------------------------------- properties of one element
  /** The heights of a wall over its foot, and its higher point. */
  function setTop(e, tops) { if (editEl(e.id, { tops }, t('rc.draw.top.undo')) !== null) { const now = S().rc?.elements.find((x) => x.id === e.id); if (now) app.print(handSaid(e, S().rc) + topDone(now, mm)); } }
  /** The length or the width of a rectangular slab: what is said is only of bars placed by hand. */
  function setSide(e, patch) { if (editEl(e.id, patch) !== null) { const said = handSaid(e, S().rc).trim(); if (said) app.print(said); } }
  function topRows(e, N) {
    const [a, b, ...peak] = topsOf(e), at = peak.length > 0;
    if (e.bars === 'imported' && !e.tops) return app.field(t('rc.draw.height'), el('span', { id: 'dc-rc-height' }, mm(a)));   // its bars would not follow
    if (levelOnly(e) || isArc(e)) return N(t('rc.draw.height'), a, (v) => setTop(e, [v, v]), 'height');   // one height: with two, the first of them typed would be a slope
    return [...N(t('rc.draw.top.start'), a, (v) => setTop(e, [v, b, ...peak]), 'top-start'), ...N(t('rc.draw.top.end'), b, (v) => setTop(e, [a, v, ...peak]), 'top-end'),
      ...(at ? [...N(t('rc.draw.top.at'), peak[0], (v) => setTop(e, [a, b, v, peak[1]]), 'top-at'), ...N(t('rc.draw.top.peak'), peak[1], (v) => setTop(e, [a, b, peak[0], v]), 'top-peak')] : [])];
  }
  /** Straight or curved. A wall that is made curved starts with a rise of an eighth of its length, to the left. */
  function shapeRow(e) {
    return app.field(t('gwall.shape'), app.selectIn([['line', t('gwall.shape.line')], ['arc', t('gwall.shape.arc')]], isArc(e) ? 'arc' : 'line', (v) => { unfolded = v === 'arc'; if (editEl(e.id, { rise: v === 'arc' ? Math.round(lengthOf(e) / 8) : 0 }) === null) app.renderProps(); else app.print(saidOf(e)); }, { id: 'dc-rc-shape' }));
  }
  let unfolded = false;   // is its curve open in the panel
  const said1 = (v) => String(Math.round(v * 10) / 10 + 0), saidOf = (e) => { const now = S().rc?.elements.find((x) => x.id === e.id); return (now ? handSaid(e, S().rc) : '') + (isArc(now) ? arcText(now) : t('rc.arc.straight')); };
  const arcText = (e) => { const A = arcSays(e); return t('rc.arc.size', { l: said1(A.L), c: said1(A.C), h: said1(A.h) }); };
  /** What a curved wall is measured by (wall-arc.js). The record has the centre line; where a radius or a width is measured is only how it is shown and typed. */
  function curveBlock(e) {
    if (!isArc(e)) return [];
    const A = arcSays(e), at = measured.radius, put = (r) => { if (r.why) { app.print(arcWhy(r, e.t)); app.renderProps(); } else if (editEl(e.id, r.patch) !== null) app.print(saidOf(e)); }, sel = (key, opts, v, fn, id) => app.field(t(key), app.selectIn(opts, v, fn, { id: 'dc-rc-' + id })), again = (k) => (v) => { setMeasured(k, v); app.renderProps(); };
    const rows = [...app.field(t('rc.arc.radius'), app.numIn(Math.round(fromCentre(A.R, e.t, at) * 10) / 10, (v) => put(arcRadius(e, toCentre(v, e.t, at))), { id: 'dc-rc-arc-R', min: 1 })), ...sel('rc.arc.at', measuredChoices(), at, again('radius'), 'arc-at'),
      ...sel('rc.arc.side', ['left', 'right'].map((k) => [k, t('rc.arc.side.' + k)]), e.rise < 0 ? 'right' : 'left', (v) => put({ patch: { rise: (v === 'right' ? -1 : 1) * Math.abs(e.rise) } }), 'arc-side'),
      ...sel('rc.arc.bend', ['auto', 'shop', 'site'].map((k) => [k, t('rc.arc.bend.' + k)]), e.bend || 'auto', (v) => editEl(e.id, { bend: v === 'auto' ? null : v }), 'arc-bend'), ...sel('rc.arc.width', measuredChoices(), measured.width, again('width'), 'arc-width'),
      ...app.field(t('rc.arc.angle'), el('span', { id: 'dc-rc-arc-angle' }, said1(A.deg)))];
    return [el('details', { className: 'dc-bg-more', open: unfolded, ontoggle: (x) => { unfolded = x.target.open; }, dataset: { rcCurve: e.id } }, el('summary', {}, t('rc.arc.title')), el('div', { className: 'dc-props' }, ...rows), el('p', { className: 'dc-note', dataset: { rcArcSize: '' } }, arcText(e)))];
  }
  function peakButton(e) {
    const has = !!e.tops && e.tops.length === 4, go = () => { if (has) { setTop(e, e.tops.slice(0, 2)); return; } const r = peakAdd(e); if (r.ok) setTop(e, r.tops); else app.print(t('rc.draw.err.' + r.why, r.vars || {})); };
    return el('button', { type: 'button', className: 'btn-line btn-sm-dc', dataset: { rcPeak: has ? 'remove' : 'add' }, onclick: go }, t(has ? 'rc.draw.top.remove' : 'rc.draw.top.add'));
  }
  function props(e) {
    const it = app.rb().byId.get(e.id);
    if (!it) return [];
    const set = (patch) => editEl(e.id, patch);
    const N = (label, v, fn, id) => app.field(label, app.numIn(v, fn, { id: 'dc-rc-' + id }));
    const B = (label, v, fn, id) => app.field(label, app.selectIn(barOptions(), v, fn, { id: 'dc-rc-' + id }));
    const C = (label, v, fn, id) => { const i = el('input', { type: 'checkbox', checked: !!v, id: 'dc-rc-' + id }); i.addEventListener('change', () => fn(i.checked)); return app.field(label, i); };
    const E = (label, opts, v, fn, id) => app.field(label, app.selectIn(opts, v, fn, { id: 'dc-rc-' + id }));
    // MW.586: a spacing field with the rule that sets the bars out, and the count and true spacing that follow
    const hasS = (r) => !(r && (r.k === 'fixed' || r.k === 'clear'));
    const RU = (spec, mk, id, found) => {
      const r = spec.rule, k = r ? r.k : 'max', cur = found && found.n ? found.n : 2;
      const kinds = [['max', t('rc.rule.max')], ['fixed', t('rc.rule.fixed')], ['nAt', t('rc.rule.nat')], ['clear', t('rc.rule.clear')]];
      const out = [...app.field(t('rc.rule.by'), app.selectIn(kinds, k, (v) => set(mk(v === 'max' ? null : v === 'clear' ? { k: 'clear', g: 25 } : { k: v, n: cur })), { id: 'dc-rc-' + id + '-rule' }))];
      if (k === 'fixed' || k === 'nAt') out.push(...N(t('rc.rule.n'), r.n, (v) => set(mk({ k, n: v })), id + '-rule-n'));
      if (k === 'clear') out.push(...N(t('rc.rule.g'), r.g, (v) => set(mk({ k, g: v })), id + '-rule-g'));
      if (found && found.n) out.push(...app.field(t('rc.rule.result'), el('span', { className: 'dc-note', id: 'dc-rc-' + id + '-result', dataset: { rcRuleResult: id } }, t('rc.rule.line', { n: found.n, s: Math.round(found.s * 10) / 10 }))));
      return out;
    };
    const matOf = (face, dir) => { const L = it.res?.info?.layers?.find((l) => l.face === face); const D = L && L.dirs[dir]; return D ? { n: D.n, s: D.spacing } : null; };
    const mat = (spec, mk, id, face, dir) => [...(hasS(spec.rule) ? N(t('rc.f.s'), spec.s, (v) => set(mk({ s: v })), id) : []), ...RU(spec, (rule) => mk({ rule }), id, matOf(face, dir))];
    const zoneOf = (arr, len, x0, which) => {   // the stations in the start end zone, or in the middle, and the true spacing there
      const xs = arr || [], ts = it.res?.info?.trueS || {};
      if (!xs.length) return null;
      const inEnd = xs.filter((x) => x <= xs[0] + len + 1e-6).length;
      const whole = inEnd * 2 > xs.length;
      return which === 'ends' ? { n: inEnd, s: ts.ends } : { n: Math.max(0, xs.length - 2 * inEnd), s: ts.mid, skip: whole };
    };
    const zone = (sp, which, mk, id) => { const f = zoneOf(it.res?.info?.spans ? it.res.info.spans[0].stations : it.res?.info?.stations, sp.ends.len, 0, which); const spec = which === 'ends' ? { rule: sp.ends.rule, s: sp.ends.s } : { rule: sp.rule, s: sp.s }; return [...(hasS(spec.rule) ? N(t(which === 'ends' ? 'rc.f.stir.ends' : 'rc.f.stir.s'), spec.s, (v) => set(mk({ s: v })), id) : []), ...RU(spec, (rule) => mk({ rule }), id, f && !f.skip && f.s ? f : which === 'ends' ? f : null)]; };
    // MW.631: beam main bars: the typed number, or a rule over the width inside cover and stirrups (largest spacing, number at a spacing, smallest clear gap)
    const BN = (role) => {
      const sp = e[role], r = sp.rule, k = r ? r.k : 'n', f = it.res?.info?.[role], out = [], id = role + '-rule';
      const kinds = [['n', t('rc.rule.typed')], ['max', t('rc.rule.max')], ['nAt', t('rc.rule.nat')], ['clear', t('rc.rule.clear')]];
      const pick = (v) => set({ [role]: { rule: v === 'clear' ? { k: 'clear', g: 40 } : v === 'max' ? { k: 'max' } : v === 'nAt' ? { k: 'nAt', n: sp.n } : null, ...(v === 'max' || v === 'nAt' ? { s: sp.s ?? 150 } : {}) } });
      out.push(...app.field(t(role === 'top' ? 'rc.f.top.n' : 'rc.f.bot.n') + ' · ' + t('rc.rule.by'), app.selectIn(kinds, k, pick, { id: 'dc-rc-' + id })));
      if (k === 'max' || k === 'nAt') out.push(...N(t('rc.f.s'), sp.s, (v) => set({ [role]: { s: v } }), role + '-s'));
      if (k === 'nAt') out.push(...N(t('rc.rule.n'), r.n, (v) => set({ [role]: { rule: { k: 'nAt', n: v } } }), id + '-n'));
      if (k === 'clear') out.push(...N(t('rc.rule.g'), r.g, (v) => set({ [role]: { rule: { k: 'clear', g: v } } }), id + '-g'));
      if (!r) out.push(...N(t(role === 'top' ? 'rc.f.top.n' : 'rc.f.bot.n'), sp.n, (v) => set({ [role]: { n: v } }), role + '-n'));
      if (r && f && f.n) out.push(...app.field(t('rc.rule.result'), el('span', { className: 'dc-note', id: 'dc-rc-' + role + '-result', dataset: { rcRuleResult: role } }, t('rc.rule.line', { n: f.n, s: Math.round(f.spacing * 10) / 10 }))));
      return out;
    };
    const rows = [...app.field(t('rc.f.name'), app.textIn(e.name, (v) => set({ name: v }), { id: 'dc-rc-name' })), ...(e.kind === 'wall' ? [el('span', { className: 'k' }, t('rc.f.size')), el('span', { className: 'v', dataset: { rcSize: '' } }, sizeText(e) + ' mm')] : [])];   // the size, then the bars; the phase is under them
    if (e.kind === 'beam') {
      rows.push(...N(t('rc.f.w'), e.w, (v) => set({ w: v }), 'w'), ...N(t('rc.f.h'), e.h, (v) => set({ h: v }), 'h'), ...N(t('rc.f.cover'), e.cover, (v) => set({ cover: v }), 'cover'),
        ...B(t('rc.f.top.bar'), e.top.bar, (v) => set({ top: { bar: v } }), 'top-bar'), ...BN('top'),
        ...B(t('rc.f.bot.bar'), e.bot.bar, (v) => set({ bot: { bar: v } }), 'bot-bar'), ...BN('bot'),
        ...E(t('rc.f.ends.top'), [['hook', t('rc.end.hook')], ['straight', t('rc.end.straight')]], e.ends.top, (v) => set({ ends: { top: v } }), 'ends-top'),
        ...E(t('rc.f.ends.bot'), [['hook', t('rc.end.hook')], ['straight', t('rc.end.straight')]], e.ends.bot, (v) => set({ ends: { bot: v } }), 'ends-bot'), ...underField(app, e, set),
        ...B(t('rc.f.skin.bar'), e.skin.bar, (v) => set({ skin: { bar: v } }), 'skin-bar'), ...N(t('rc.f.skin.n'), e.skin.n, (v) => set({ skin: { n: v } }), 'skin-n'),
        ...B(t('rc.f.stir.bar'), e.stir.bar, (v) => set({ stir: { bar: v } }), 'stir-bar'), ...E(t('rc.f.stir.hook'), [['135', '135°'], ['90', '90°']], String(e.stir.hook), (v) => set({ stir: { hook: Number(v) } }), 'stir-hook'),
        ...N(t('rc.f.stir.first'), e.stir.first, (v) => set({ stir: { first: v } }), 'stir-first'), ...N(t('rc.f.stir.endlen'), e.stir.ends.len, (v) => set({ stir: { ends: { len: v } } }), 'stir-endlen'),
        ...zone(e.stir, 'ends', (o) => ({ stir: { ends: o } }), 'stir-ends'), ...zone(e.stir, 'mid', (o) => ({ stir: o }), 'stir-s'),
        ...N(t('rc.f.sup0'), e.sup[0], (v) => set({ sup: [v, e.sup[1]] }), 'sup0'), ...N(t('rc.f.sup1'), e.sup[1], (v) => set({ sup: [e.sup[0], v] }), 'sup1'),
        ...N(t('rc.f.lap.top'), e.lap.top, (v) => set({ lap: { top: v } }), 'lap-top'), ...N(t('rc.f.lap.bot'), e.lap.bot, (v) => set({ lap: { bot: v } }), 'lap-bot'), ...frameOwnBeam(app, e, set));
    } else if (e.kind === 'column') {
      rows.push(...N(t('rc.f.w'), e.w, (v) => set({ w: v }), 'w'), ...N(t('rc.f.d'), e.d, (v) => set({ d: v }), 'd'), ...N(t('rc.f.rot'), e.rot, (v) => set({ rot: v }), 'rot'), ...N(t('rc.f.cover'), e.cover, (v) => set({ cover: v }), 'cover'),
        ...B(t('rc.f.long.bar'), e.long.bar, (v) => set({ long: { bar: v } }), 'long-bar'), ...N(t('rc.f.long.nw'), e.long.nw, (v) => set({ long: { nw: v } }), 'long-nw'), ...N(t('rc.f.long.nd'), e.long.nd, (v) => set({ long: { nd: v } }), 'long-nd'),
        ...B(t('rc.f.tie.bar'), e.ties.bar, (v) => set({ ties: { bar: v } }), 'tie-bar'), ...E(t('rc.f.stir.hook'), [['135', '135°'], ['90', '90°']], String(e.ties.hook), (v) => set({ ties: { hook: Number(v) } }), 'tie-hook'),
        ...N(t('rc.f.stir.first'), e.ties.first, (v) => set({ ties: { first: v } }), 'tie-first'), ...N(t('rc.f.stir.endlen'), e.ties.ends.len, (v) => set({ ties: { ends: { len: v } } }), 'tie-endlen'),
        ...zone(e.ties, 'ends', (o) => ({ ties: { ends: o } }), 'tie-ends'), ...zone(e.ties, 'mid', (o) => ({ ties: o }), 'tie-s'),
        ...E(t('rc.f.coltop'), [['splice', t('rc.coltop.splice')], ['hook', t('rc.coltop.hook')], ['straight', t('rc.coltop.straight')]], e.top, (v) => set({ top: v }), 'top'), ...crankOwn(app, e, set),
        ...N(t('rc.f.lap'), e.lap, (v) => set({ lap: v }), 'lap'));
      rows.push(...innerRows(e, it), ...frameOwn(app, e, set));
      if (e.innerDropped) rows.push(...app.field(t('rc.f.ties.inner'), el('button', { type: 'button', className: 'btn-line btn-sm-dc', dataset: { rcInnerOk: '' }, onclick: () => set({ ties: { inner: e.ties.inner || null } }) }, t('bar2.keep-inner'))));
    } else if (e.kind === 'slab') {
      rows.push(...N(t('rc.f.t'), e.t, (v) => set({ t: v }), 't'), ...(e.outline ? [...app.field(t('rc.f.len'), el('span', { id: 'dc-rc-L' }, mm(e.L))), ...app.field(t('rc.f.wid'), el('span', { id: 'dc-rc-B' }, mm(e.B)))] : [...N(t('rc.f.len'), e.L, (v) => setSide(e, { L: v }), 'L'), ...N(t('rc.f.wid'), e.B, (v) => setSide(e, { B: v }), 'B')]), ...N(t('rc.f.z'), e.z, (v) => set({ z: v }), 'z'),
        ...N(t('rc.f.cover.bot'), e.cover.bot, (v) => set({ cover: { bot: v } }), 'cover-bot'), ...N(t('rc.f.cover.top'), e.cover.top, (v) => set({ cover: { top: v } }), 'cover-top'),
        ...C(t('rc.f.bot.on'), e.bot.on !== false, (v) => set({ bot: { on: v } }), 'bot-on'), ...(e.mesh?.bottom || e.bot.on === false ? [] : [...B(t('rc.f.bot.u'), e.bot.u.bar, (v) => set({ bot: { u: { bar: v } } }), 'bot-u'), ...mat(e.bot.u, (o) => ({ bot: { u: o } }), 'bot-us', 0, 'u'),
          ...B(t('rc.f.bot.v'), e.bot.v.bar, (v) => set({ bot: { v: { bar: v } } }), 'bot-v'), ...mat(e.bot.v, (o) => ({ bot: { v: o } }), 'bot-vs', 0, 'v')]),   // MW.407: a layer with mesh has no bar mat to set
        ...C(t('rc.f.top.on'), e.top.on, (v) => set({ top: { on: v } }), 'top-on'));
      if (e.top.on && !e.mesh?.top) rows.push(...B(t('rc.f.top.u'), e.top.u.bar, (v) => set({ top: { u: { bar: v } } }), 'top-u'), ...mat(e.top.u, (o) => ({ top: { u: o } }), 'top-us', 1, 'u'),
        ...B(t('rc.f.top.v'), e.top.v.bar, (v) => set({ top: { v: { bar: v } } }), 'top-v'), ...mat(e.top.v, (o) => ({ top: { v: o } }), 'top-vs', 1, 'v'));
      if (!e.outline || e.edges.on) rows.push(...C(t('rc.f.edges'), e.edges.on, (v) => set({ edges: { on: v } }), 'edges'));   // they are not made in a slab by points: it can only be taken off there
      if (e.edges.on) rows.push(...B(t('rc.f.edge.bar'), e.edges.bar, (v) => set({ edges: { bar: v } }), 'edge-bar'), ...N(t('rc.f.s'), e.edges.s, (v) => set({ edges: { s: v } }), 'edge-s'));
      rows.push(...B(t('rc.f.trim'), e.trim.bar, (v) => set({ trim: { bar: v } }), 'trim'), ...N(t('rc.f.lap'), e.lap, (v) => set({ lap: v }), 'lap'));
    } else {
      rows.push(...shapeRow(e), ...topRows(e, N), ...N(t('rc.f.t'), e.t, (v) => set({ t: v }), 't'), ...N(t('rc.f.cover'), e.cover, (v) => set({ cover: v }), 'cover'),
        ...E(t('rc.f.faces'), [['2', t('rc.faces.2')], ['1', t('rc.faces.1')]], String(e.faces), (v) => set({ faces: Number(v) }), 'faces'),
        ...B(t('rc.f.wall.u'), e.u.bar, (v) => set({ u: { bar: v } }), 'u'), ...mat(e.u, (o) => ({ u: o }), 'us', 0, 'u'),
        ...B(t('rc.f.wall.v'), e.v.bar, (v) => set({ v: { bar: v } }), 'v'), ...mat(e.v, (o) => ({ v: o }), 'vs', 0, 'v'),
        ...C(t('rc.f.wall.ends'), e.ends.on, (v) => set({ ends: { on: v } }), 'ends'), ...(e.ends.on ? B(t('rc.f.edge.bar'), e.ends.bar, (v) => set({ ends: { bar: v } }), 'ends-bar') : []),
        ...E(t('rc.f.walltop'), [['straight', t('rc.coltop.straight')], ['splice', t('rc.coltop.splice')]], e.top, (v) => set({ top: v }), 'top'),
        ...B(t('rc.f.trim'), e.trim.bar, (v) => set({ trim: { bar: v } }), 'trim'), ...N(t('rc.f.lap'), e.lap, (v) => set({ lap: v }), 'lap'));
    }
    const out = [el('div', { className: 'dc-props', dataset: { rcProps: e.id } }, ...rows)];
    if (e.kind === 'wall') out.push(...curveBlock(e), el('div', { className: 'dc-actions' }, !isArc(e) && peakButton(e), app.cutWall && el('button', { type: 'button', className: 'btn-line btn-sm-dc', dataset: { rcCut: e.id }, onclick: () => app.cutWall(e.id) }, t('rc.draw.cut.go')), app.trimWall && !isArc(e) && el('button', { type: 'button', className: 'btn-line btn-sm-dc', dataset: { rcTrim: e.id }, onclick: () => app.trimWall(e.id) }, t('rc.draw.trim.go'))));   // (el leaves out what is not there)
    if (e.kind === 'slab' && app.deckUnder) out.push(el('div', { className: 'dc-actions' }, el('button', { type: 'button', className: 'btn-line btn-sm-dc', dataset: { rcDeck: e.id }, onclick: () => app.deckUnder(e.id) }, t(app.deckOf(e.id) ? 'deck.go' : 'deck.under'))));
    if (e.kind === 'slab' || e.kind === 'wall') out.push(...cornersBlock(e), ...openingsBlock(e), ...(isArc(e) ? [] : meshBlock(e, it)));
    out.push(...lapPlanBlock(e), ...lapsBlock(it), ...checksBlock(it), ...barsBlock(it));
    if (app.phaseField) out.push(el('div', { className: 'dc-props dc-block', dataset: { rcPhase: '' } }, ...app.phaseField([{ kind: 'rc', id: e.id }], e.phase || 1)));
    out.push(el('div', { className: 'dc-actions' },
      el('button', { type: 'button', className: 'btn-line btn-sm-dc', dataset: { rcSheet: e.id }, onclick: () => openSheets(e.id) }, t('rc.sheet.one')),
      el('button', { type: 'button', className: 'btn-line btn-sm-dc btn-danger', onclick: () => app.deleteSelection() }, t('app.btn.delete'))));
    return out;
  }
  /** MW.501: how the laps of a bar group are placed (equal steps, staggered, at positions), the zones kept free of laps, how a lap is drawn. */
  function lapPlanBlock(e) {
    const lp = e.lapPlan || { mode: 'equal', at: [], free: [], draw: 'side' };
    const set = (patch, label = t('rc.undo.lapplan')) => editEl(e.id, { lapPlan: patch }, label);
    const rows = [
      ...app.field(t('rc.lp.mode'), app.selectIn([['equal', t('rc.lp.mode.equal')], ['stagger', t('rc.lp.mode.stagger')], ['at', t('rc.lp.mode.at')]], lp.mode, (v) => set({ mode: v }), { id: 'dc-rc-lp-mode' })),
    ];
    if (lp.mode === 'at') rows.push(...app.field(t('rc.lp.at'), app.textIn(lp.at.join(', '), (v) => set({ at: String(v).split(/[\s,;]+/).filter(Boolean).map(Number).filter((x) => Number.isFinite(x)) }), { id: 'dc-rc-lp-at' })));
    rows.push(...app.field(t('rc.lp.draw'), app.selectIn([['side', t('rc.lp.draw.side')], ['ticks', t('rc.lp.draw.ticks')], ['mark', t('rc.lp.draw.mark')]], lp.draw, (v) => set({ draw: v }), { id: 'dc-rc-lp-draw' })));
    const roles = (e.kind === 'beam' || e.kind === 'slab') ? [['all', t('rc.lp.free.all')], ['top', t('rc.lp.free.top')], ['bot', t('rc.lp.free.bot')]] : [['all', t('rc.lp.free.all')]];
    const zset = (next) => editEl(e.id, { lapPlan: { free: next } }, t('rc.undo.lapzone'));
    const zrows = lp.free.map((z, i) => el('tr', { dataset: { rcLapFree: String(i) } },
      el('td', {}, app.numIn(z.from, (v) => zset(lp.free.map((x, j) => (j === i ? { ...x, from: v } : x))), { id: 'dc-rc-lpz' + i + '-from' })),
      el('td', {}, app.numIn(z.to, (v) => zset(lp.free.map((x, j) => (j === i ? { ...x, to: v } : x))), { id: 'dc-rc-lpz' + i + '-to' })),
      el('td', {}, app.selectIn(roles, z.role, (v) => zset(lp.free.map((x, j) => (j === i ? { ...x, role: v } : x))), { id: 'dc-rc-lpz' + i + '-role' })),
      el('td', {}, el('button', { type: 'button', className: 'dc-linkbtn', onclick: () => zset(lp.free.filter((_, j) => j !== i)) }, t('rc.lp.free.remove')))));
    const addZone = () => {
      const len = e.kind === 'beam' ? Math.hypot(e.b[0] - e.a[0], e.b[1] - e.a[1], e.b[2] - e.a[2]) : e.kind === 'column' ? e.z1 - e.z0 : e.kind === 'slab' ? e.L : lengthOf(e);
      const z = { from: Math.round(len / 3), to: Math.round(2 * len / 3), role: e.kind === 'beam' ? 'bot' : 'all' };
      if (zset([...lp.free, z]) !== undefined) app.print(t('rc.lp.free.added'));
    };
    return [el('h4', { className: 'dc-sub' }, t('rc.lp.title')), el('div', { className: 'dc-props', dataset: { rcLapPlan: e.id } }, ...rows),
      ...lapByBlock(e, lp, set),
      el('h4', { className: 'dc-sub' }, t('rc.lp.free.title', { n: lp.free.length })),
      ...(lp.free.length ? [el('table', { className: 'dc-table', dataset: { rcLapFree: e.id } }, el('thead', {}, el('tr', {}, ...['from', 'to', 'role'].map((k) => el('th', { scope: 'col' }, t('rc.lp.free.' + k))), el('th', {}, ''))), el('tbody', {}, ...zrows))] : []),
      el('div', { className: 'dc-actions' }, el('button', { type: 'button', className: 'btn-line btn-sm-dc', dataset: { rcLapFreeAdd: '' }, onclick: addZone }, t('rc.lp.free.add'))),
      el('p', { className: 'dc-note' }, t('rc.lp.note'))];
  }
  /** MW.1410: a beam's lap places per layer, and the bars that have places of their own. */
  function lapByBlock(e, lp, set) {
    if (e.kind !== 'beam' || (lp.mode !== 'at' && !lp.by)) return [];
    const nums = (v) => String(v).split(/[\s,;]+/).filter(Boolean).map(Number).filter((x) => Number.isFinite(x));
    const out = [el('h4', { className: 'dc-sub' }, t('rc.lp.by.title'))];
    for (const [layer, role] of [['top', 'top'], ['bottom', 'bot']]) {
      const b = lp.by?.[layer] || {}, word = t('rc.role.' + role);
      const patch = (p) => set({ by: { [layer]: { ...p, gone: null } } });
      out.push(el('div', { className: 'dc-props', dataset: { rcLapLayer: layer } }, ...app.field(t('rc.lp.by.layer', { layer: word }), app.textIn((b.at || []).join(', '), (v) => patch({ at: nums(v) }), { id: 'dc-rc-lp-at-' + layer }))));
      const own = Object.entries(b.bars || {});
      if (own.length) out.push(el('ul', { className: 'dc-msgs', dataset: { rcLapBars: layer } }, ...own.map(([i, at]) => el('li', { className: 'is-note', dataset: { rcLapBar: layer + ':' + i } },
        t('rc.lp.by.bar', { layer: word, n: Number(i) + 1, at: at.join(', ') }) + ' ',
        el('button', { type: 'button', className: 'dc-linkbtn', onclick: () => patch({ bars: { [i]: null } }) }, t('rc.lp.free.remove'))))));
      if (own.length || b.gone) out.push(el('div', { className: 'dc-actions' }, el('button', { type: 'button', className: 'btn-line btn-sm-dc', dataset: { rcLapSame: layer }, onclick: () => patch({ bars: null }) }, t('rc.lp.by.same'))));
    }
    out.push(el('p', { className: 'dc-note' }, t('rc.lp.by.note')));
    return out;
  }
  /** The corners of a slab by points, in the coordinates of the model. A new one begins halfway along the side after its row; it says nothing there, so it goes into the model once it is typed off that line. */
  let fresh = null;   // the new corner: { id, was (the slab it was asked for), after (a row), p }
  function setCorners(e, pts) {
    const r = outlinePatch(e, pts);
    const done = app.edit(t('rc.undo.change'), (tx) => { if (r.why) throw new Error(t(r.why === 'few' ? 'rc.draw.err.least' : (/^(size|outline)$/.test(r.why) ? 'rc.err.' : 'rc.draw.err.') + r.why, r.vars || {})); tx.updateRc(e.id, r.patch); });
    if (done !== null) app.print(handSaid(e, S().rc) + t('rc.draw.corners.done', { n: S().rc?.elements.find((x) => x.id === e.id)?.outline?.length || 4 }));   // how many are left: one in line with those beside it goes
  }
  function cornersBlock(e) {
    if (!e.outline) return [];
    const pts = cornersOf(e), n = pts.length, was = JSON.stringify([e.x, e.y, e.rot, e.outline]), r3 = (v) => Math.round(v * 1000) / 1000 + 0;
    if (fresh && (fresh.id !== e.id || fresh.was !== was)) fresh = null;   // it is in, or the slab is another one now
    const again = () => app.select({ kind: 'rc', id: e.id });
    const put = (i, k) => (v) => setCorners(e, pts.map((p, j) => (j === i ? p.map((q, m) => (m === k ? v : q)) : p)));
    const putNew = (k) => (v) => {
      fresh.p[k] = v; const all = [...pts.slice(0, fresh.after + 1), [...fresh.p], ...pts.slice(fresh.after + 1)];
      if (changesCorners(e, all)) setCorners(e, all); else app.print(t('rc.draw.corners.new'));   // it can put the one beside it in line, which then goes
    };
    const add = (i) => { const a = pts[i], b = pts[(i + 1) % n]; fresh = { id: e.id, was, after: i, p: [r3((a[0] + b[0]) / 2), r3((a[1] + b[1]) / 2)] }; again(); app.print(t('rc.draw.corners.new')); document.getElementById('dc-rc-co-new-x')?.select(); };
    const row = (id, p, set, ...acts) => el('tr', { dataset: { rcCorner: id } }, ...[0, 1].map((k) => el('td', {}, app.numIn(r3(p[k]), set(k), { id: 'dc-rc-co-' + id + '-' + 'xy'[k] }))), el('td', {}, ...acts));
    const remove = (onclick, disabled = false) => el('button', { type: 'button', className: 'dc-linkbtn', disabled, dataset: { rcCornerRemove: '' }, onclick }, t('rc.open.remove'));
    const rows = pts.flatMap((p, i) => [row(String(i), p, (k) => put(i, k), el('button', { type: 'button', className: 'dc-linkbtn', title: t('rc.draw.corners.add'), 'aria-label': t('rc.draw.corners.add'), dataset: { rcCornerAdd: '' }, onclick: () => add(i) }, el('i', { className: 'bi bi-plus-lg', 'aria-hidden': 'true' })), ' ', remove(() => setCorners(e, pts.filter((_, j) => j !== i)), n < 4)),
      ...(fresh?.after === i ? [row('new', fresh.p, putNew, remove(() => { fresh = null; again(); }))] : [])]);
    return [el('h4', { className: 'dc-sub' }, t('rc.draw.corners.title', { n })),
      el('table', { className: 'dc-table', dataset: { rcCorners: e.id } }, el('thead', {}, el('tr', {}, el('th', { scope: 'col' }, t('fnd.col.x')), el('th', { scope: 'col' }, t('fnd.col.y')), el('th', {}, ''))), el('tbody', {}, ...rows))];
  }
  function openingsBlock(e) {
    const list = e.open || [];
    const wall = e.kind === 'wall';
    const keys = wall ? ['at', 'sill', 'w', 'h'] : ['x', 'y', 'w', 'h'];
    const R = isArc(e) && measured.width !== 'centre' ? arcSays(e).R : 0, shown = (k, v) => (R && k === 'w' ? Math.round(widthFromCentre(v, R, e.t, measured.width) * 10) / 10 : v), typed = (k, v) => (k === 'w' ? widthIn(e, v) : v);   // the width of an opening of a curved wall, where it is measured
    const rows = list.map((o, i) => el('tr', {}, ...keys.map((k) => el('td', {}, app.numIn(shown(k, o[k]), (v) => { const next = list.map((x) => ({ ...x })); next[i][k] = typed(k, v); editEl(e.id, { open: next }, t('rc.undo.opening')); }, { id: 'dc-rc-op' + i + '-' + k }))),
      el('td', {}, el('button', { type: 'button', className: 'dc-linkbtn', onclick: () => editEl(e.id, { open: list.filter((_, j) => j !== i) }, t('rc.undo.opening-remove')) }, t('rc.open.remove')))));
    const addOne = () => {
      let o = wall ? { at: Math.max(e.cover + 100, 500), sill: 900, w: 900, h: 1200 } : { x: 0, y: 0, w: 600, h: 600 };
      if (shaped(e) || isArc(e)) { if (!wall) [o.x, o.y] = ringPoint(e.outline).map(Math.round); o.w = widthIn(e, o.w); const r = fitOpening(e, o); if (r.why) { app.print(t('rc.draw.err.' + r.why, widthSaid(e, r.vars))); return; } o = r.open; }
      if (editEl(e.id, { open: [...list, o] }, t('rc.undo.opening')) !== undefined) app.print(t('rc.open.added'));
    };
    return [el('h4', { className: 'dc-sub' }, t('rc.open.title', { n: list.length })),
      ...(list.length ? [el('table', { className: 'dc-table', dataset: { rcOpenings: e.id } }, el('thead', {}, el('tr', {}, ...keys.map((k) => el('th', { scope: 'col' }, t('rc.open.' + (wall ? 'wall.' : '') + k))), el('th', {}, ''))), el('tbody', {}, ...rows))] : []),
      el('div', { className: 'dc-actions' }, el('button', { type: 'button', className: 'btn-line btn-sm-dc', dataset: { rcOpenAdd: '' }, onclick: addOne }, t('rc.open.add'))),
      ...(R ? [el('p', { className: 'dc-note', dataset: { rcArcWidth: '' } }, t('rc.arc.width') + ': ' + t('rc.arc.at.' + measured.width))] : []), el('p', { className: 'dc-note' }, t(wall ? 'rc.open.note.wall' : 'rc.open.note.slab'))];
  }
  // ---------------------------------------------------------------- mesh sheets (MW.407)
  const meshSel = { id: '', key: '', idx: -1 };   // the sheet picked in the plan (not saved)
  const moveBy = { dx: 0, dy: 0 };
  const sameType = (a, b) => ['dL', 'dC', 'pL', 'pC', 'length', 'width', 'ohL0', 'ohL1', 'ohC0', 'ohC1', 'outer'].every((k) => a[k] === b[k]);
  const SVG = 'http://www.w3.org/2000/svg';
  const svgEl = (name, attrs = {}, ...kids) => { const n = document.createElementNS(SVG, name); for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, String(v)); n.append(...kids); return n; };
  function meshBlock(e, it) {
    const out = [];
    const types = S().rc?.meshTypes || [], ring = e.kind === 'slab' && shaped(e), lay = ring ? { meshPts: true } : {}, decked = ring && !!S().covers?.some((w) => w.kind === 'deck' && w.on?.slab === e.id);   // ring: a slab by points, whose mesh is laid once it is asked for (rc/mesh-ring.js)
    for (const key of MESH_LAYERS[e.kind]) {
      const m = e.mesh?.[key]; if (!m && shaped(e) && !ring) continue;   // no mesh under a slope; one that has some can go back to bars
      if (!m && decked && key === 'bottom') { if (e.bot.on !== false) out.push(el('p', { className: 'dc-note', dataset: { rcMeshDeck: '' } }, t('rc.chk.mesh-deck-bottom') + '.')); continue; }
      const layerWord = t('rc.mesh.layer.' + key);
      const setLayer = (patch, label = t('rc.mesh.undo.change')) => editEl(e.id, { mesh: { [key]: patch } }, label);
      const id = (k) => 'dc-rc-mesh-' + key + '-' + k;
      out.push(el('h4', { className: 'dc-sub' }, t('rc.mesh.title', { layer: layerWord })));
      const mode = app.selectIn([['bars', t('rc.mesh.mode.bars')], ['mesh', t('rc.mesh.mode.mesh')]], m ? 'mesh' : 'bars',
        (v) => { if (v === 'mesh' && !m) editEl(e.id, { mesh: { [key]: { type: { ...SHEET_EXAMPLE }, ...MESH_EXAMPLE } }, ...lay }, t('rc.mesh.undo.on', { layer: layerWord })); else if (v === 'bars' && m) editEl(e.id, { mesh: { [key]: null } }, t('rc.mesh.undo.off', { layer: layerWord })); },
        { id: id('mode') });
      const rows = [...app.field(t('rc.mesh.mode'), mode)];
      if (!m || (shaped(e) && !e.meshPts)) {
        out.push(el('div', { className: 'dc-props', dataset: { rcMesh: key } }, ...rows));
        if (m && ring) out.push(el('p', { className: 'dc-note' }, t('rc.chk.outline-mesh') + '.'), el('div', { className: 'dc-actions' }, el('button', { type: 'button', className: 'btn-line btn-sm-dc', dataset: { rcMeshLay: key }, onclick: () => { mode.focus?.(); if (editEl(e.id, lay, t('rc.mesh.lay-points')) !== null) { const L = it0(e)?.res.info.mesh?.find((q) => q.key === key); if (L) app.print(t('rc.mesh.count', { n: L.pieces.length, taken: L.removed, dropped: L.dropped })); } } }, t('rc.mesh.lay-points'))));
        continue;
      }
      const T = m.type;
      const N = (label, v, fn, k) => app.field(label, app.numIn(v, fn, { id: id(k) }));
      const saved = types.find((x) => sameType(x, T));
      let typeName = saved?.name || T.name || '';
      rows.push(...app.field(t('rc.mesh.saved'), app.selectIn([['', t('rc.mesh.saved.custom')], ...types.map((x) => [x.name, x.name])], saved?.name || '',
        (v) => { const x = types.find((q) => q.name === v); if (x) setLayer({ type: { ...x } }); }, { id: id('saved') })));
      rows.push(...N(t('rc.mesh.dl'), T.dL, (v) => setLayer({ type: { dL: v } }), 'dL'), ...N(t('rc.mesh.pl'), T.pL, (v) => setLayer({ type: { pL: v } }), 'pL'),
        ...N(t('rc.mesh.dc'), T.dC, (v) => setLayer({ type: { dC: v } }), 'dC'), ...N(t('rc.mesh.pc'), T.pC, (v) => setLayer({ type: { pC: v } }), 'pC'),
        ...N(t('rc.mesh.length'), T.length, (v) => setLayer({ type: { length: v } }), 'length'), ...N(t('rc.mesh.width'), T.width, (v) => setLayer({ type: { width: v } }), 'width'),
        ...N(t('rc.mesh.ohl0'), T.ohL0, (v) => setLayer({ type: { ohL0: v } }), 'ohL0'), ...N(t('rc.mesh.ohl1'), T.ohL1, (v) => setLayer({ type: { ohL1: v } }), 'ohL1'),
        ...N(t('rc.mesh.ohc0'), T.ohC0, (v) => setLayer({ type: { ohC0: v } }), 'ohC0'), ...N(t('rc.mesh.ohc1'), T.ohC1, (v) => setLayer({ type: { ohC1: v } }), 'ohC1'),
        ...app.field(t('rc.mesh.outer'), app.selectIn([['L', t('rc.mesh.outer.l')], ['C', t('rc.mesh.outer.c')]], T.outer, (v) => setLayer({ type: { outer: v } }), { id: id('outer') })),
        ...N(t('rc.mesh.lapend'), m.lapEnd, (v) => setLayer({ lapEnd: v }), 'lapEnd'), ...N(t('rc.mesh.lapside'), m.lapSide, (v) => setLayer({ lapSide: v }), 'lapSide'),
        ...app.field(t('rc.mesh.corner'), app.selectIn([0, 1, 2, 3].map((c) => [String(c), t('rc.mesh.corner.' + c)]), String(m.startCorner), (v) => setLayer({ startCorner: Number(v) }), { id: id('corner') })));
      const stag = el('input', { type: 'checkbox', checked: !!m.stagger, id: id('stagger') });
      stag.addEventListener('change', () => setLayer({ stagger: stag.checked }));
      rows.push(...app.field(t('rc.mesh.stagger'), stag), ...N(t('rc.mesh.shiftx'), m.shift[0], (v) => setLayer({ shift: [v, m.shift[1]] }), 'shiftx'), ...N(t('rc.mesh.shifty'), m.shift[1], (v) => setLayer({ shift: [m.shift[0], v] }), 'shifty'));
      out.push(el('div', { className: 'dc-props', dataset: { rcMesh: key } }, ...rows));
      // saved sheet types: Save as, Delete
      const nameIn = app.textIn(typeName, (v) => { typeName = v; }, { id: id('typename') });
      out.push(el('div', { className: 'dc-props', dataset: { rcMeshTypes: key } }, ...app.field(t('rc.mesh.typename'), nameIn)),
        el('div', { className: 'dc-actions' },
          el('button', { type: 'button', className: 'btn-line btn-sm-dc', dataset: { rcMeshSave: key }, onclick: () => {
            const name = (document.getElementById(id('typename'))?.value ?? typeName).trim();
            if (!name) { app.print(t('rc.mesh.typename.none')); return; }
            if (app.edit(t('rc.mesh.undo.save', { name }), (tx) => tx.saveMeshType({ ...T, name })) !== undefined) app.print(t('rc.mesh.saved.done', { name }));
          } }, t('rc.mesh.save')),
          el('button', { type: 'button', className: 'btn-line btn-sm-dc btn-danger', dataset: { rcMeshDelete: key }, disabled: !saved, onclick: () => { if (saved) app.edit(t('rc.mesh.undo.delete', { name: saved.name }), (tx) => tx.deleteMeshType(saved.name)); } }, t('rc.mesh.delete'))));
      out.push(el('p', { className: 'dc-note' }, t('rc.mesh.note')));
      // the laid layer: the plan with each sheet's outline, diagonal and mark; click one to move it, take it out or put it back
      const L = it.res.info.mesh?.find((x) => x.key === key);
      if (L) out.push(...meshLayerBlock(e, key, m, L, setLayer, id));
    }
    return out;
  }
  function meshLayerBlock(e, key, m, L, setLayer, id) {
    const out = [];
    const U = it0(e).res.body.size[0], V = it0(e).res.body.size[1];
    const fs = Math.max(U, V) / 45;
    const svg = svgEl('svg', { viewBox: [-fs, -fs, U + 2 * fs, V + 2 * fs].join(' '), class: 'dc-mesh-plan', role: 'img', 'aria-label': t('rc.mesh.plan.label', { layer: t('rc.mesh.layer.' + key) }), 'data-rc-mesh-plan': key });
    svg.style.cssText = 'width:100%;max-height:260px;background:#fff;border:1px solid #bbb';
    const Y = (v) => V - v;
    const line = { 'vector-effect': 'non-scaling-stroke' }, path = (loops) => loops.map((l) => 'M' + l.map(([u, v]) => u + ' ' + Y(v)).join('L') + 'Z').join(''), ring = it0(e).res.info.frame.ring;
    svg.append(ring ? svgEl('path', { d: path([ring]), fill: 'none', stroke: '#444', 'stroke-width': 1.5, ...line }) : svgEl('rect', { x: 0, y: 0, width: U, height: V, fill: 'none', stroke: '#444', 'stroke-width': 1.5, ...line }));
    for (const [u0, v0, u1, v1] of it0(e).res.body.openings || []) svg.append(svgEl('rect', { x: u0, y: Y(v1), width: u1 - u0, height: v1 - v0, fill: '#ddd', stroke: '#444', 'stroke-width': 1, 'vector-effect': 'non-scaling-stroke' }));
    const picked = meshSel.id === e.id && meshSel.key === key ? meshSel.idx : -1;
    for (const p of L.pieces) {
      const [u0, v0, u1, v1] = p.rect, on = p.sheet === picked;
      const g = svgEl('g', { 'data-rc-mesh-sheet': p.sheet, 'data-mark': p.mark, style: 'cursor:pointer' });
      const look = { fill: on ? 'rgba(255,170,0,.35)' : 'rgba(40,120,200,.12)', stroke: on ? '#d80' : '#27a', 'stroke-width': on ? 2 : 1, ...line }, [a, b] = p.cells ? diagonalOf(p) : [[u0, v1], [u1, v0]];
      g.append(p.cells ? svgEl('path', { d: path(p.outline), 'fill-rule': 'evenodd', ...look }) : svgEl('rect', { x: u0, y: Y(v1), width: u1 - u0, height: v1 - v0, ...look }),
        svgEl('line', { x1: a[0], y1: Y(a[1]), x2: b[0], y2: Y(b[1]), stroke: '#27a', 'stroke-width': 0.6, ...line }));
      const tx = svgEl('text', { x: (a[0] + b[0]) / 2, y: Y((a[1] + b[1]) / 2), 'font-size': fs, 'text-anchor': 'middle', fill: '#124' }); tx.textContent = p.mark;
      g.append(tx);
      g.addEventListener('click', () => { meshSel.id = e.id; meshSel.key = key; meshSel.idx = p.sheet; app.select({ kind: 'rc', id: e.id }); });
      svg.append(g);
    }
    out.push(svg);
    if (app.rb().mesh.laids.reduce((n, x) => n + x.pieces.length, 0) > 500) out.push(el('p', { className: 'dc-note' }, t('rc.mesh.outline')));
    out.push(el('p', { className: 'dc-note', dataset: { rcMeshCount: key } }, t('rc.mesh.count', { n: L.pieces.length, taken: L.removed, dropped: L.dropped })));
    // the sheet picked
    if (picked >= 0) {
      const mv = m.moved[picked] || [0, 0], pcs = L.pieces.filter((p) => p.sheet === picked);
      out.push(el('p', { className: 'dc-note', dataset: { rcMeshPicked: String(picked) } }, t('rc.mesh.picked', { n: picked + 1, mark: pcs[0]?.mark || '', dx: mv[0], dy: mv[1] })),
        el('div', { className: 'dc-props' }, ...app.field(t('rc.mesh.move.x'), app.numIn(moveBy.dx, (v) => { moveBy.dx = v; }, { id: id('movex') })), ...app.field(t('rc.mesh.move.y'), app.numIn(moveBy.dy, (v) => { moveBy.dy = v; }, { id: id('movey') }))),
        el('div', { className: 'dc-actions' },
          el('button', { type: 'button', className: 'btn-line btn-sm-dc', dataset: { rcMeshMove: key }, onclick: () => {
            const dx = Number(document.getElementById(id('movex'))?.value ?? moveBy.dx) || 0, dy = Number(document.getElementById(id('movey'))?.value ?? moveBy.dy) || 0;
            setLayer({ moved: { [picked]: [mv[0] + dx, mv[1] + dy] } }, t('rc.mesh.undo.move', { n: picked + 1 }));
          } }, t('rc.mesh.move')),
          el('button', { type: 'button', className: 'btn-line btn-sm-dc', dataset: { rcMeshTake: key }, onclick: () => { setLayer({ removed: [...new Set([...m.removed, picked])] }, t('rc.mesh.undo.take', { n: picked + 1 })); meshSel.idx = -1; } }, t('rc.mesh.take'))));
    } else out.push(el('p', { className: 'dc-note' }, t('rc.mesh.pick')));
    if (m.removed.length) out.push(el('div', { className: 'dc-actions', dataset: { rcMeshRemoved: key } }, ...m.removed.map((i) => el('button', { type: 'button', className: 'btn-line btn-sm-dc', dataset: { rcMeshBack: String(i) }, onclick: () => setLayer({ removed: m.removed.filter((x) => x !== i) }, t('rc.mesh.undo.back', { n: i + 1 })) }, t('rc.mesh.back', { n: i + 1 })))));
    return out;
  }
  const it0 = (e) => app.rb().byId.get(e.id);
  /** The mesh list of the whole structure as a CSV file. */
  async function meshCsv() {
    const rb = app.rb();
    if (!rb.mesh.rows.length) { app.print(t('rc.mesh.csv.none')); return; }
    if (await app.download(app.safeName() + ' ' + t('rc.mesh.csv.file') + '.csv', '﻿' + toCsv(meshTable(rb.mesh)), 'text/csv')) app.print(t('rc.mesh.csv.done', { n: rb.mesh.rows.length }));
  }
  function meshListBlock(rb) {
    if (!rb.mesh.rows.length) return [];
    const table = meshTable(rb.mesh);
    return [el('h4', { className: 'dc-sub' }, t('rc.mesh.list.title')),
      el('table', { className: 'dc-table', dataset: { rcMeshList: '' } }, el('thead', {}, el('tr', {}, ...table[0].map((h, i) => el('th', { className: i >= 2 ? 'n' : '', scope: 'col' }, h)))),
        el('tbody', {}, ...table.slice(1).map((r) => el('tr', { dataset: { rcMeshRow: String(r[0]) } }, ...r.map((c, i) => el(i >= 2 ? 'td' : 'td', { className: i >= 2 ? 'n' : '' }, String(c))))))),
      el('div', { className: 'dc-actions' }, el('button', { type: 'button', className: 'btn-line btn-sm-dc', dataset: { rcMeshCsv: '' }, onclick: meshCsv }, t('rc.mesh.csv')))];
  }
  /** Laps and anchorage: required (with the clause and its terms), what the detail has, and where the person typed their own. */
  function lapsBlock(it) {
    const rows = [];
    for (const l of it.res.laps) rows.push(el('tr', { dataset: { rcLap: l.role } }, el('td', {}, t('rc.role.' + l.role.replace(/:.*$/, ''))), el('td', {}, t('rc.lapkind.' + l.kind)), el('td', { className: 'n' }, mm(l.at)), el('td', { className: 'n' }, it.el.kind === 'beam' && l.share < 100 ? t('rc.laps.share', { n: l.n || 1, share: Math.round(l.share) }) : String(l.n || 1)), el('td', { className: 'n' }, mm(l.req)), el('td', { className: 'n' }, mm(l.provided) + (l.auto ? '' : ' *')), el('td', {}, l.clause), el('td', { className: 'dc-terms' }, termsText(l.terms))));
    for (const a of it.res.anchors) rows.push(el('tr', { dataset: { rcAnchor: a.role + ':' + a.end } }, el('td', {}, t('rc.role.' + a.role) + ', ' + t(a.end ? 'rc.end.end' : 'rc.end.start')), el('td', {}, t(a.hooked ? 'rc.anchor.hook' : 'rc.anchor.straight')), el('td', { className: 'n' }, '—'), el('td', { className: 'n' }, '—'), el('td', { className: 'n' }, mm(a.req)), el('td', { className: 'n' }, a.provided === null ? '—' : mm(a.provided)), el('td', {}, a.clause), el('td', { className: 'dc-terms' }, termsText(a.terms) + (a.why ? '. ' + hookWords(a.why) : ''))));
    if (!rows.length) return [];
    return [el('h4', { className: 'dc-sub' }, t('rc.laps.title')),
      el('table', { className: 'dc-table', dataset: { rcLaps: it.el.id } }, el('thead', {}, el('tr', {}, ...['rc.laps.what', 'rc.laps.kind', 'rc.laps.at', 'rc.laps.bars', 'rc.laps.req', 'rc.laps.has', 'rc.laps.clause', 'rc.laps.terms'].map((k, i) => el('th', { className: i >= 2 && i <= 5 ? 'n' : '', scope: 'col' }, t(k))))), el('tbody', {}, ...rows)),
      el('p', { className: 'dc-note' }, t('rc.laps.note'))];
  }
  const termsText = (o) => Object.entries(o || {}).map(([k, v]) => k + ' ' + v).join(', ');   // i18n-ignore: symbols and numbers
  let watched = null, watch = null;   // of the model that is open: ids start again in another file
  /** How many bars placed by hand come out of a wall or slab, when that is to be told. */
  function pastOf(e) { if (e.kind !== 'wall' && e.kind !== 'slab') return 0; if (watched !== model()) { watched = model(); watch = handWatch(); } const n = handPast(e, S().rc?.placed, S().rc?.settings); return watch(e, n) ? n : 0; }
  function checksBlock(it) {
    const list = it.checks.filter((c) => c.status !== 'ok' || c.code === 'lap'), past = pastOf(it.el);   // past: only said here; bars can come out on purpose
    if (!list.length && !past) return [el('p', { className: 'dc-note' }, t('rc.chk.none'))];
    return [el('h4', { className: 'dc-sub' }, t('rc.chk.title')), el('ul', { className: 'dc-msgs', dataset: { rcChecks: it.el.id } }, past ? el('li', { dataset: { rcHandPast: String(past) } }, t('rc.draw.hand.past', { n: past })) : null, ...list.map((c) => el('li', { className: c.status === 'fail' ? (c.severity === 'error' ? 'is-hard' : '') : 'is-note' }, (c.status === 'ok' ? '✓ ' : '') + checkText(c) + (c.clause ? ' (' + c.clause + ')' : ''))))];
  }
  function barsBlock(it) {
    const list = app.schedule().byElement.get(it.el.id) || [];
    return [el('h4', { className: 'dc-sub' }, t('rc.bars.title')), el('table', { className: 'dc-table', dataset: { rcBars: it.el.id } },
      el('thead', {}, el('tr', {}, ...['rc.bars.mark', 'rc.bars.what', 'rc.bars.shape', 'rc.bars.n', 'rc.bars.len'].map((k, i) => el('th', { className: i >= 3 ? 'n' : '', scope: 'col' }, t(k))))),
      el('tbody', {}, ...list.map(({ group: g, mark }) => el('tr', {}, el('td', {}, mark), el('td', {}, app.barLabel(g.bar) + ' ' + t('rc.role.' + g.role.replace(/:.*$/, '')).toLowerCase()), el('td', {}, app.shapeCode(g.shape)), el('td', { className: 'n' }, String(g.count)), el('td', { className: 'n' }, mm(g.length))))))];
  }

  /** MW.1506: the 2D drawing of each dapped end and corbel on the member, with its check summary (the records carry the member's sizes). */
  function placedDetails(p) {
    if (!p) return [];
    const sum = (name, list) => { const bad = list.filter((c) => c.status === 'fail'); return [t(bad.length ? 'rc.place.sheet.fail' : 'rc.place.sheet.pass', { n: bad.length, of: list.filter((c) => c.status !== 'note' && !c.calc).length }), ...bad.slice(0, 4).map((c) => c.id.replace(/-/g, ' ') + ': ' + Math.round(c.ratio * 100) / 100 + ' (' + c.clause + ')')]; };
    return [
      ...p.daps.map((d) => { const r = checkDapped(d.rec); return { title: d.rec.name, drawing: dappedDrawing(d.rec, r, { hangers: t('dapped.dw.hangers'), hties: t('dapped.dw.hties'), vties: t('dapped.dw.vties'), wide: t('dapped.dw.wide'), crack: t('dapped.dw.crack') }), lines: sum(d.rec.name, [...r.checks, ...r.limits]) }; }),
      ...p.corbels.map((c) => { const r = checkCorbel(c.rec); return { title: c.rec.name, drawing: corbelDrawing(c.rec, r), lines: sum(c.rec.name, r.checks) }; }),
    ];
  }

  /** MW.1656: the end fittings of the whole model, or of one element. */
  const fittingsOf = (sch, only) => (sch.fittings || []).filter((f) => !only || f.elements.includes(only));

  // ---------------------------------------------------------------- shop drawings (made again on every change)
  /** The schedule rows of one element: the marks of the whole structure, the count and the weight of this element alone. */
  function rowsOf(sch, it) {
    const n = new Map(), roles = new Map();
    for (const { group, mark } of (it && sch.byElement.get(it.el.id)) || []) { n.set(mark, (n.get(mark) || 0) + group.count); roles.set(mark, (roles.get(mark) || new Set()).add(roleText(it.el, group))); }
    return sch.rcRows.filter((r) => n.has(r.mark)).map((r) => ({ ...r, count: n.get(r.mark), totalLength: r.length * n.get(r.mark), totalWeight: r.unitWeight * n.get(r.mark), roles: [...roles.get(r.mark)] }));
  }
  /** What the newer lists of bars say more (sheet-gen.js): the element and the steel, the letters on the sketches, and the last list sent. */
  function newer(sch, only) {
    if (!barListOn(S())) return {};
    if (only) return { letters: true, names: () => app.rb().labels.get(only) };   // its own count goes with its own name, whatever else has the same mark
    const of = barNames({ state: S(), marks: app.marks(), built: app.built() }, sch), last = S().barLists?.at(-1);
    return { letters: true, names: (r, most) => fewNames(of(r), most), ...(last ? { sub: sentHead({ ...last, by: '', note: '' }, sch.rows) } : {}) };
  }
  /** only: one element's id, or { footing: id } for that footing alone. */
  function sheets(only = null) {
    const rb = app.rb(), sch = app.schedule(), foot = only?.footing || null;
    const size = paperOf(app.paper()), paper = size.upright || size.family === 'custom' ? { ...size, key: paperName(size.key) } : size;
    const ref = modelRef(S());
    const date = localDay();
    const s = rb.settings;
    const base = { paper, textWidth, w: (k, v) => t(k, v), lapArc: s.lapArc ?? 20, model: S().name, ref, date, bar: barOf, barLabel: app.barLabel, shapeCode: app.shapeCode, scheduleDims: app.scheduleDims, codeName: codeText(s.code), apart: s.sheet >= 2, clear: s.sheet === 3, loadsFrom: (rows) => fromText(S(), rows, t, app.getModel().version) };
    base.frame = listFrame(S());
    const kinds = (!only || foot) && S().footings?.length ? footingKinds({ state: S(), built: app.built(), marks: app.marks(), schedule: sch }, foot) : [], tables = kinds.length && !foot ? footingTables(kinds, base).length : 0;
    if (foot) return kinds.map((k, i) => footingSheet(k, { ...base, n: i + 1, total: kinds.length }));
    const items = rb.items.filter((it) => !only || it.el.id === only);
    const out = [], volume = items.length && barListOn(S()) ? volumeNote(S(), app.built(), app.marks()) : null;
    // MW.1514: one sheet for each lapped placed bar or set
    const lapped = only ? [] : [...new Set((rb.hand || []).filter((g) => g.part).map((g) => g.recId))].map((id) => rb.hand.filter((g) => g.recId === id));
    // one element alone: the bending schedule counts that element's bars only (rowsOf)
    const rows = !only ? sch.rows : items[0] ? rowsOf(sch, items[0]) : sch.rcRows.filter((r) => r.elements.includes(only)), fittings = fittingsOf(sch, only);
    const listNotes = [...tieNotes(rb, app.barLabel, only), ...bendNotes(rows, t), ...base.frame], before = items.length + tables + kinds.length, more = newer(sch, only), total = before + lapped.length + bendingPages([...rows, ...fittings.map((f) => ({ fit: f }))], paper, listNotes, true, null, !!more.names).length;
    items.forEach((it, i) => {
      const marks = sch.byElement.get(it.el.id) || [];
      const notes = [t('rc.sheet.note.cover', { cover: it.el.kind === 'slab' ? mm(it.el.cover.bot) + ' / ' + mm(it.el.cover.top) : mm(it.el.cover) }), t('rc.sheet.note.mat', { code: codeText(s.code), fc: s.fc, fy: s.fy }), ...(volume?.(it.el.id) ? [volume(it.el.id)] : []),
        t('rc.sheet.note.checks', { n: it.checks.filter((c) => c.status === 'fail').length }), ...(it.res.info?.cross?.some((q) => q.ring) ? [t(it.res.info.held?.over ? 'rc.sheet.note.hoops-over' : 'rc.sheet.note.hoops')] : []), ...(it.res.info?.cross?.some((q) => !q.ring) ? [t(it.el.ties.inner.ends ? 'rc.sheet.note.cross-both' : 'rc.sheet.note.cross')] : []), ...sheetNotes(it), ...sheetFrame(it, s)];
      out.push(elementSheet({ el: { ...it.el, name: rb.labels.get(it.el.id) }, res: it.res, marks, notes, details: placedDetails(rb.placed?.get(it.el.id)), n: i + 1, total }, base));
    });
    if (tables) out.push(...footingTables(kinds, { ...base, first: items.length, total }), ...kinds.map((k, i) => footingSheet(k, { ...base, n: items.length + tables + i + 1, total })));
    lapped.forEach((groups, i) => {
      const info = groups[0].lapInfo, a = info.bars[0];
      out.push(placedSheet({ name: (sch.byElement.get('placed') || []).find((m) => m.group === groups[0])?.mark.replace(/[a-z]+$/, '') || groups[0].mark, info, groups, marks: sch.byElement.get('placed') || [], n: before + i + 1, total,
        notes: [t('rc.sheet.note.mat', { code: codeText(s.code), fc: s.fc, fy: s.fy }), t('rc.hand.lap.sheet', { len: a.L, d: s.lapClear ?? 5, n: groups[0].info.n }), ...(info.bars[0].line.bends.some((b) => b.wide) ? [t('rc.sheet.arc', { d: s.lapArc ?? 20 })] : [])] }, base));
    });
    out.push(...bendingSheets(rows, { ...base, first: before + lapped.length, total, codesName: '', fittings, listNotes, ...more, ...(only && items[0] ? { sub: t('rc.sheet.bbs.sub.one', { name: rb.labels.get(only) }) } : {}) }));
    return out;
  }
  let dlg = null, list = [], off = null;
  function openSheets(only) {
    if (!app.rb().items.length && !app.schedule().rows.length) { app.print(t('rc.sheets.nothing')); return; }
    app.remember();
    const sel = el('select', { className: 'dc-select dc-dwg-sel', id: 'dc-rc-sheet', dataset: { rcSheetPick: '' } });
    const canvas = el('canvas', { dataset: { rcCanvas: '' }, 'aria-label': t('rc.sheets.preview') });
    const note = el('span', { className: 'dc-note', dataset: { rcSheetsNote: '' } });
    const fill = () => {
      list = sheets(only);
      const keep = Number(sel.value) || 0;
      sel.replaceChildren(...list.map((s, i) => el('option', { value: String(i) }, (i + 1) + '. ' + s.title)));
      sel.value = String(Math.min(keep, list.length - 1));
      way?.sync();
      note.textContent = t('rc.sheets.note', { n: list.length, ref: modelRef(S()) });
      requestAnimationFrame(() => app.drawList(canvas, list[Number(sel.value) || 0]));
    };
    sel.addEventListener('change', () => app.drawList(canvas, list[Number(sel.value) || 0]));
    const pdf = async (all) => {
      const pages = all ? list : [list[Number(sel.value) || 0]];
      const { bytes, missing } = await app.toPdf(pages, { title: t('rc.sheets.pdf-title', { name: S().name }) });
      if (await app.download(app.safeName() + ' ' + t('rc.sheets.file') + '.pdf', new Blob([bytes], { type: 'application/pdf' }))) app.print(t('rc.sheets.saved', { n: pages.length }) + (missing ? ' ' + t('app.pdf.missing', { n: missing }) : ''));
    };
    const dxf = async (all) => {   // DXF as the shop drawings' (dwgout.js): one file, or all in a zip
      const pages = all ? list : [list[Number(sel.value) || 0]], left = new Map(), nameOf = (s) => app.safeName() + ' ' + t('rc.sheets.file') + ' ' + String(list.indexOf(s) + 1).padStart(2, '0') + ' ' + s.title.replace(/[\\/:*?"<>|\u0000-\u001f]+/g, '-') + '.dxf';
      const files = distinctNames(pages.map((s) => { const r = sheetDxf(s, { title: s.title, layers: app.cadLayers() }); for (const n of r.notes) left.set(n.key, (left.get(n.key) || 0) + n.n); return { name: nameOf(s), data: Uint8Array.from(r.text, (c) => c.charCodeAt(0) & 255) }; })).files;
      const ok = await (files.length === 1 ? app.download(files[0].name, new Blob([files[0].data], { type: 'application/octet-stream' })) : app.download(app.safeName() + ' ' + t('rc.sheets.file') + ' DXF.zip', new Blob([zip(files)], { type: 'application/zip' })));
      if (ok) app.print([t('rc.sheets.saved-dxf', { n: pages.length }), ...[...left].map(([key, n]) => t(key, { n }))].join(' '));
    };
    dlg = el('dialog', { className: 'dc-dialog', 'aria-labelledby': 'dc-rc-sheets-h', dataset: { rcSheets: '' } },
      el('div', { className: 'dc-dlg' },
        el('div', { className: 'dc-dlg-head dlg-head-cc' }, el('h2', { className: 'dc-h', id: 'dc-rc-sheets-h' }, t('rc.sheets.title')),
          el('label', { className: 'visually-hidden', for: 'dc-rc-sheet' }, t('rc.sheets.sheet')), sel,
          el('button', { type: 'button', className: 'dc-x', dataset: { rcClose: '' }, 'aria-label': t('page.dlg.close'), onclick: () => dlg.close() }, el('i', { className: 'bi bi-x-lg', 'aria-hidden': 'true' }))),
        el('div', { className: 'dc-shop-body' }, canvas),
        el('div', { className: 'dc-dlg-foot dlg-foot-cc' }, note,
          el('button', { type: 'button', className: 'btn-line btn-sm-dc', dataset: { rcDxfOne: '' }, onclick: () => dxf(false) }, t('rc.sheets.dxf-one')),
          el('button', { type: 'button', className: 'btn-line btn-sm-dc', dataset: { rcDxfAll: '' }, onclick: () => dxf(true) }, t('rc.sheets.dxf-all')),
          el('button', { type: 'button', className: 'btn-line btn-sm-dc', dataset: { rcPdfOne: '' }, onclick: () => pdf(false) }, t('rc.sheets.pdf-one')),
          el('button', { type: 'button', className: 'btn-plot btn-sm-dc', dataset: { rcPdfAll: '' }, onclick: () => pdf(true) }, t('rc.sheets.pdf-all')))));
    const way = app.sheetGen?.()?.join(dlg);   // how the lists of bars are written: a project without steel has no other window to change it in
    off = model().on(() => { if (dlg?.open) fill(); });   // a change while the window is open: the sheets are made again
    dlg.addEventListener('close', () => { off?.(); off = null; dlg.remove(); dlg = null; app.restoreFocus(); });
    app.root.append(dlg);
    dlg.showModal();
    fill();
    sel.focus();
  }
  /** The form of a new element, ready for this kind (Place > Wall, Slab …). The caller draws the tab. */
  const startAdd = (kind) => { add.kind = kind; add.w = add.h = add.t = 0; };
  return { panel, props, make, startAdd, openSheets, sheets, meshCsv, get dialog() { return dlg; } };
}
