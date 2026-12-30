/* SPDX-License-Identifier: Apache-2.0 */
/**
 * report.js — the material and weight report, phase by phase (0.4 D14). No DOM.
 *
 *   phaseReport(state, built, marks, schedule) → { phases: [phaseRow], totals, loose, mesh, volume? }
 *     volume: the concrete in m³ (concrete-volume.js), only in a project whose lists of bars are written the newer way (sheet-gen.js) and not for a lot of steel
 *     phaseRow = { n, name, rows: [{ mark, type, profile, material, length, count, unitWeight, weight, paint }],
 *                  bolts: [{ kind, d, length, grade, count }], studs (studs.js studList), rebar (kg), totals: { parts, weight, paint, bolts, rebar } }
 *     Rows are the parts of that phase grouped by part mark (with marks per phase off, one mark can be in several
 *     phases: it gets a row in each). Weights are gross (holes and copes not taken off), as in the bill of materials; each row and
 *     total also has the net one (unitNet, net; net-weight.js), shown when the drawings' style asks for it (dim-style.js weightCols).
 *     Paint area = the section's outside perimeter × the cut length (m²): both faces and the edges of a plate, the
 *     outside of a tube; ends and holes not counted. Rebar = the bars of the phase's footings and
 *     concrete elements (rc-phases.js); loose = those read from a file, in no phase, on a line of their own in the summary and in
 *     the total, so the total is that of the bending schedule; mesh = kg of welded mesh sheets, told in a note and in no total.
 *   reportCsv(report, dims) → CSV text: a summary table, then one table per phase (parts, then bolts, then rebar)
 *   reportSheets(report, { paper, model, date, dims }) → display lists for pdf.js: the summary first, then each phase,
 *     tables carried over to as many pages as they need; every page framed, titled and numbered "page n of N"
 * Words come from the app's language file (t()).
 */
import { t } from './i18n.js';
import { outlineArea, outlinePerimeter } from './plate.js';
import { phaseBars, meshWeight, NO_BARS } from './rc-phases.js';
import { boltList, fastenerTable, fastenerNotes, weightCells } from './marks.js';
import { netWeight } from './net-weight.js';
import { studList, camberText } from './studs.js';
import { barListOn } from './sheet-gen.js';
import { concreteVolumes, volumeTables } from './concrete-volume.js';
import { looseNuts } from './gen-shop.js';
import { toCsv } from './csv.js';
import { textWidth } from './pdf.js';
import { paperOf } from './paper.js';
import { dimStyle, withUnits, lenText, sizeText, plateText, weightText, weightCols, areaText, headText } from './dim-style.js';

const inFeet = () => dimStyle().units === 'ftin';   // the report is in the drawings' units (dim-style.js)
const kg1 = (v) => (inFeet() ? weightText(v) : (Math.round(v * 10) / 10).toFixed(1));
const m2 = (v) => (inFeet() ? areaText(v) : (Math.round(v * 100) / 100).toFixed(2));
const head = (keys) => keys.map((k) => headText(t('rep.col.' + k)));
/** The length a part is cut to: a rolled one (curve.js) is cut along its curved center line, longer than the straight line between its ends. */
export const cutLength = (part) => (part.curve ? part.curve.dev : part.length);
export const paintArea = (part) => (part.outline ? (2 * outlineArea(part.outline) + outlinePerimeter(part.outline) * part.profile.t) / 1e6 : part.profile.perimeter * cutLength(part) / 1e6);

export function phaseReport(state, built, marks, schedule) {
  const phases = (state.phases?.length ? state.phases : [{ n: 1, name: '' }]).map((p) => ({ n: p.n, name: p.name, rows: [], bolts: [], fasteners: [], studs: [], rebar: 0, totals: { parts: 0, weight: 0, net: 0, paint: 0, bolts: 0, rebar: 0 } }));
  const byN = new Map(phases.map((p) => [p.n, p]));
  const of = (n) => byN.get(n || 1) || byN.values().next().value;
  const rows = new Map();
  for (const part of built.parts) {
    if (part.within) continue;   // counted with the piece it is of: a bought joist, a clevis
    const ph = of(part.phase);
    const mark = marks.partMark.get(part.id) || part.id;
    const key = ph.n + '|' + mark;
    if (!rows.has(key)) { const r = { mark, type: part.type, profile: part.profileName, material: marks.byRule?.asRow(part).material ?? part.material, length: cutLength(part), count: 0, unitWeight: part.weight, unitNet: netWeight(part), weight: 0, net: 0, paint: 0, ...(part.camber ? { camber: part.camber.c } : {}) }; rows.set(key, r); ph.rows.push(r); }
    const r = rows.get(key);
    r.count++; r.weight += part.weight; r.net += r.unitNet; r.paint += paintArea(part);
  }
  const bars = phaseBars(state, schedule, (n) => byN.get(n) || null, phases[0]);
  const order = { column: 0, beam: 1, brace: 2, stringer: 3, plate: 4 };
  for (const ph of phases) {
    ph.rows.sort((a, b) => order[a.type] - order[b.type] || a.mark.localeCompare(b.mark, 'en', { numeric: true }));
    ph.fasteners = built.bolts.filter((b) => of(b.phase) === ph);
    ph.bolts = boltList(ph.fasteners);
    ph.nuts = looseNuts(built, (q) => of(q.phase) === ph);
    ph.studs = studList(built, (q) => of(q.phase) === ph);
    ph.rebar = bars.kg.get(ph) || 0; ph.concrete = bars.concrete.has(ph);
    ph.totals = { parts: ph.rows.reduce((s, r) => s + r.count, 0), weight: ph.rows.reduce((s, r) => s + r.weight, 0), net: ph.rows.reduce((s, r) => s + r.net, 0), paint: ph.rows.reduce((s, r) => s + r.paint, 0), bolts: ph.bolts.reduce((s, b) => s + b.count, 0), rebar: ph.rebar };
  }
  const sum = (k) => phases.reduce((s, p) => s + p.totals[k], 0), volume = barListOn(state) && schedule !== NO_BARS ? concreteVolumes(state, built, marks) : null;
  return { phases, totals: { parts: sum('parts'), weight: sum('weight'), net: sum('net'), paint: sum('paint'), bolts: sum('bolts'), rebar: sum('rebar') + bars.loose }, loose: bars.loose, mesh: meshWeight(built, schedule), ...(volume ? { volume } : {}) };
}

export const phaseTitle = (ph) => (ph.name ? t('rep.phase.named', { n: ph.n, name: ph.name }) : t('phase.default', { n: ph.n }));

/** The tables of the report as rows (header first), for the CSV, the PDF and the page; `dims` = the drawings' style, whose units they follow. */
export function reportTables(rep, dims = null) {
  if (dims) return withUnits(dims, () => reportTables(rep));
  const w = weightCols(), rows = rep.phases.reduce((n, p) => n + p.rows.length, 0);
  const one = (v) => (inFeet() ? v : Math.round(v * 10) / 10);   // to a tenth of a kilogram, as this report always rounds
  const cells = (gross, net) => weightCells(gross.map((v) => (v === null ? v : one(v))), net.map((v) => (v === null ? v : one(v))));
  const steel = (x) => cells([x.weight], [x.net]);
  const summary = [head(['phase', 'parts', ...(w.gross ? ['steel'] : []), ...(w.net ? ['steel-net'] : []), 'paint', 'bolts', 'rebar']),
    ...rep.phases.map((p) => [phaseTitle(p), String(p.totals.parts), ...steel(p.totals), m2(p.totals.paint), String(p.totals.bolts), kg1(p.totals.rebar)]),
    ...(rep.loose ? [[t('rep.rebar.loose'), '', ...(w.gross ? [''] : []), ...(w.net ? [''] : []), '', '', kg1(rep.loose)]] : []),
    [t('rep.total'), String(rep.totals.parts), ...steel(rep.totals), m2(rep.totals.paint), String(rep.totals.bolts), kg1(rep.totals.rebar)]];
  const cb = rep.phases.some((p) => p.rows.some((r) => r.camber)) ? (v) => [v ? camberText(v) : ''] : () => [];   // a column of its own, when any beam has a camber
  const phases = rep.phases.map((p) => ({
    title: phaseTitle(p),
    parts: [[...head(['mark', 'type', 'profile', 'material', 'length', 'count', ...(w.gross ? ['each', 'kg'] : []), ...(w.net ? ['each-net', 'kg-net'] : []), 'paint']), ...cb(0).map(() => headText(t('marks.col.camber')))],
      ...p.rows.map((r) => [r.mark, t('rep.type.' + r.type), plateText(r.profile), r.material, lenText(r.length), String(r.count), ...cells([r.unitWeight, r.weight], [r.unitNet, r.net]), m2(r.paint), ...cb(r.camber)]),
      [t('rep.total'), '', '', '', '', String(p.totals.parts), ...cells([null, p.totals.weight], [null, p.totals.net]), m2(p.totals.paint), ...cb(0)]],
    bolts: fastenerTable(p.fasteners, { cols: ['rep.col.fastener', 'rep.col.dia', 'rep.col.blen', 'rep.col.grade', 'rep.col.count', 'fast.col.kg'], bolt: 'rep.bolt', rod: 'rep.rod' }, p.studs, p.nuts),
    rebar: p.rebar, concrete: p.concrete,
  }));
  const upTo = (a, n) => Array.from({ length: n - a }, (_, i) => a + i), all = rep.phases.flatMap((p) => p.fasteners), studs = rep.phases.flatMap((p) => p.studs);
  const volume = rep.volume ? volumeTables(rep.volume, rep.phases, phaseTitle) : null;
  return { summary, phases, ...(volume ? { volume } : {}), notes: [t(!w.net ? 'rep.note' : w.gross ? 'rep.note.both' : 'rep.note.net'), ...(rows || all.length || studs.length ? fastenerNotes(all, studs) : []), ...(rep.mesh ? [headText(t('rep.rebar.mesh', { kg: kg1(rep.mesh) }))] : [])],
    numeric: { summary: upTo(1, summary[0].length), parts: upTo(4, 7 + (w.gross ? 2 : 0) + (w.net ? 2 : 0) + cb(0).length), bolts: [1, 2, 4, 5] } };
}

export function reportCsv(rep, dims = null) {
  if (dims) return withUnits(dims, () => reportCsv(rep));
  const T = reportTables(rep);
  const out = [toCsv([[t('rep.csv.summary')], ...T.summary])];
  if (T.volume) { const V = T.volume; for (const [key, rows] of [['order', V.order], ['list', V.list]]) if (rows.length) out.push(toCsv([[t('bar2.vol.title.' + key)], ...rows])); out.push(toCsv(V.notes.map((n) => [n]))); }
  for (const p of T.phases) {
    out.push(toCsv([[p.title], ...p.parts]));
    if (p.bolts.length > 1) out.push(toCsv([[t('rep.csv.bolts', { phase: p.title })], ...p.bolts]));
    out.push(toCsv([[headText(t('rep.csv.rebar', { phase: p.title })), kg1(p.rebar)]]));
  }
  out.push(toCsv(T.notes.map((n) => [n])));
  return out.join('\r\n');
}

// ---- PDF pages ----

/** A sentence in lines no wider than w mm at height h. */
function wrap(s, w, h) {
  const out = [];
  for (const word of String(s).split(' ')) { const at = out.length - 1; if (at >= 0 && textWidth(out[at] + ' ' + word, h) <= w) out[at] += ' ' + word; else out.push(word); }
  return out;
}

export function reportSheets(rep, { paper = 'A3', model = '', date = '', dims = null } = {}) {
  if (dims) return withUnits(dims, () => reportSheets(rep, { paper, model, date }));
  const P = paperOf(paper);
  const T = reportTables(rep);
  const pages = [];
  let page = null, y = 0;
  const top = P.h - 32, bottom = 22, line = 4.6, h = 2.4;
  const newPage = () => {
    page = { w: P.w, h: P.h, paper: P.key, items: [] };
    pages.push(page);
    page.items.push({ k: 'path', pts: [[10, 10], [P.w - 10, 10], [P.w - 10, P.h - 10], [10, P.h - 10]], w: 0.5, dash: null, closed: true, fill: false });
    page.items.push({ k: 'text', s: t('rep.title'), x: 20, y: P.h - 20, h: 4.2, align: 'left', rot: 0, bold: true });
    page.items.push({ k: 'text', s: [model, date].filter(Boolean).join('   '), x: P.w - 20, y: P.h - 20, h: 2.6, align: 'right', rot: 0, bold: false });
    y = top;
  };
  const text = (s, x, yy, o = {}) => page.items.push({ k: 'text', s: String(s), x, y: yy, h: o.h || h, align: o.align || 'left', rot: 0, bold: !!o.bold });
  const rule = (x0, x1, yy, w = 0.18) => page.items.push({ k: 'path', pts: [[x0, yy], [x1, yy]], w, dash: null, closed: false, fill: false });
  /** A table at the left margin, columns as wide as their contents; numbers right-aligned; carried over pages. */
  const table = (title, rows, numeric) => {
    const widths = rows[0].map((_, c) => Math.max(...rows.map((r, i) => textWidth(r[c] || '', h, i === 0 || i === rows.length - 1))) + 4);
    const xs = []; let x = 20;
    for (const w of widths) { xs.push(x); x += w; }
    const right = x - 4;
    const head = () => {
      if (title) text(title, 20, y, { h: 3, bold: true });
      y -= line + 1;
      rows[0].forEach((c, i) => text(c, numeric.has(i) ? xs[i] + widths[i] - 4 : xs[i], y, { bold: true, align: numeric.has(i) ? 'right' : 'left' }));
      rule(18, right + 2, y - 1.4);
      y -= line;
    };
    if (y - 3 * line < bottom) newPage();
    head();
    rows.slice(1).forEach((r, ri) => {
      if (y < bottom) { newPage(); title = title ? title + ' ' + t('rep.continued') : title; head(); }
      const last = ri === rows.length - 2 && r[0] === t('rep.total');
      if (last) rule(18, right + 2, y + line - 1.4);
      r.forEach((c, i) => text(c, numeric.has(i) ? xs[i] + widths[i] - 4 : xs[i], y, { bold: last, align: numeric.has(i) ? 'right' : 'left' }));
      y -= line;
    });
    y -= line;
  };
  newPage();
  table(t('rep.summary'), T.summary, new Set(T.numeric.summary));
  const words = (list) => { for (const n of list) for (const row of wrap(n, P.w - 40, 2.1)) { if (y < bottom) newPage(); text(row, 20, y, { h: 2.1 }); y -= 3.4; } y -= line; };
  words(T.notes);
  if (T.volume) { const V = T.volume; if (V.order.length) table(t('bar2.vol.title.order'), V.order, new Set(V.numeric.order)); words(V.notes); if (V.list.length) table(t('bar2.vol.title.list'), V.list, new Set(V.numeric.list)); }
  for (const p of T.phases) {
    if (y - 6 * line < bottom) newPage();
    table(p.title, p.parts, new Set(T.numeric.parts));
    if (p.bolts.length > 1) table(t('rep.boltsof'), p.bolts, new Set(T.numeric.bolts));
    if (y < bottom) newPage();
    text(headText(t(p.concrete ? 'rep.rebar.all' : 'rep.rebarof', { kg: kg1(p.rebar) })), 20, y, { h: 2.4 });
    y -= line * 2;
  }
  pages.forEach((pg, i) => pg.items.push({ k: 'text', s: t('rep.page', { n: i + 1, of: pages.length }), x: P.w - 20, y: 14, h: 2.2, align: 'right', rot: 0, bold: false }));
  return pages;
}
