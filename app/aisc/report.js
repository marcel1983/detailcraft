/* SPDX-License-Identifier: Apache-2.0 */
/**
 * aisc/report.js — the answers of the AISC check in words and in the project's units, and the report of one connection: tables for reportPdf (frame/frame-pdf.js) and for a CSV. No DOM.
 *
 *   unitSet(dims) → 'us' (kip, in., ksi) when the drawings are in feet and inches, else 'si' (kN, mm, MPa)
 *   show(v, unit, set) → '86.3'     unit one the check uses (N, Nmm, Nmm/mm, MPa, mm, mm2, mm3, ''); unitName(unit, set) → 'kip'
 *   toShown(v, kind, set), fromShown     what a person types: kind 'force' kN, 'moment' kN·m, 'stress' MPa, 'area' mm², 'length' mm (as c.design keeps them)
 *   lsText(row, t), placeText(row, t), whyText(row, t, set), noteText(row, t, set), refText(row), assumeText([key, vars], t)
 *   reportTables({ state, conn, built, marks, res, t, set, date }) → [{ title, head, rows, numeric }]     res = checkCases' answer
 *   strengthPdf(opts) → { bytes, pages, missing }     the notice and the page number at the foot of every page
 *   strengthCsv(opts) → text
 *
 * The report never says "checked" or "approved": the reviewer's line is left blank, and every page asks for a licensed engineer.
 */
import { eqText } from './strength.js';
import { seismicItems } from './seismic-words.js';
import { modelHash } from './check.js';
import { membersOf } from '../conn-kinds.js';
import { inchLength } from '../bolt-size.js';
import { connTitle, kindWords, namer } from '../conn-names.js';
import { reportPdf } from '../frame/frame-pdf.js';
import { anchorSketch, paperAnchor, rodRows } from '../anchor/sketch.js';
import { ancItems } from '../anchor/words.js';
import { reportCsv } from '../frame/frame-report.js';

/* i18n-ignore-start: units and symbols */
const LBF = 4.4482216152605, IN = 25.4;
const SI = { N: ['kN', 1e3, 1], Nmm: ['kN·m', 1e6, 2], 'Nmm/mm': ['kN·mm/mm', 1e3, 2], 'N/mm': ['kN/mm', 1e3, 3], MPa: ['MPa', 1, 1], mm: ['mm', 1, 1], mm2: ['mm²', 1, 0], mm3: ['mm³', 1, 0], mm4: ['mm⁴', 1, 0], 'kg/m': ['kg/m', 1, 0], '°': ['°', 1, 1], Hz: ['Hz', 1, 1], '%g': ['%g', 1, 2] };
const US = { N: ['kip', LBF * 1e3, 1], Nmm: ['kip·in', LBF * 1e3 * IN, 1], 'Nmm/mm': ['kip·in/in', LBF * 1e3, 3], 'N/mm': ['kip/in', LBF * 1e3 / IN, 2], MPa: ['ksi', LBF * 1e3 / IN / IN, 1], mm: ['in.', IN, 3], mm2: ['in²', IN * IN, 2], mm3: ['in³', IN ** 3, 2], mm4: ['in⁴', IN ** 4, 2], 'kg/m': ['lb/ft', 1.48816394, 0], '°': ['°', 1, 1], Hz: ['Hz', 1, 1], '%g': ['%g', 1, 2] };
const TYPED = { force: ['N', 1e3], moment: ['Nmm', 1e6], stress: ['MPa', 1], area: ['mm2', 1], length: ['mm', 1] };
/* i18n-ignore-end */
export const unitSet = (dims) => (dims?.units === 'ftin' ? 'us' : 'si');
const of = (unit, set) => (set === 'us' ? US : SI)[unit] || ['', 1, 3];
export const unitName = (unit, set) => of(unit, set)[0];
export function show(v, unit, set) { if (!Number.isFinite(v)) return v === Infinity ? '∞' : ''; const [, k, dec] = of(unit, set), s = (v / k).toFixed(dec); return Number(s) === 0 ? (v === 0 ? '0' : (v / k).toPrecision(2)) : unit ? s : String(Number(s)); }
const withUnit = (v, unit, set) => [show(v, unit, set), unitName(unit, set)].filter(Boolean).join(' ');
export const typedName = (kind, set) => unitName(TYPED[kind][0], set);
export const toShown = (v, kind, set) => { const [u, k] = TYPED[kind]; return v * k / of(u, set)[1]; };
export const fromShown = (v, kind, set) => { const [u, k] = TYPED[kind]; return Math.round(v * of(u, set)[1] / k * 1e6) / 1e6; };
export const caseKind = (k) => (k === 'M' || k === 'Mz' || k === 'T' ? 'moment' : 'force');

export const lsText = (row, t) => t('aisc.ls.' + row.id);
export const placeText = (row, t) => t('aisc.pl.' + row.place);
/** What a text is filled with: lengths (vars.mm) in the project's units. */
const fills = (row, set) => ({ ...(row.vars || {}), ...Object.fromEntries(Object.entries(row.vars?.mm || {}).map(([k, v]) => [k, withUnit(v, 'mm', set)])) });
export const whyText = (row, t, set = 'si') => t('aisc.why.' + row.why, { grade: '', ...fills(row, set) });
export const noteText = (row, t, set = 'si') => (row.note ? t('aisc.note.' + row.note, fills(row, set)) : '');
export const refText = (row) => (row.eq ? [eqText(row.eq), row.edition].filter(Boolean).join(', ') : '');
export const assumeText = ([key, vars], t, set = 'si') => t('aisc.as.' + key, key === 'st-extended' ? { why: t('aisc.st.' + vars.why) } : fills({ vars }, set));
export const availText = (row, t, set) => (row.phi === null ? t(row.least ? 'aisc.least' : 'aisc.most', { v: withUnit(row.available, row.unit, set) }) : withUnit(row.available, row.unit, set));
export const needText = (row, set) => withUnit(row.required, row.unit, set);
export const ratioText = (r) => (Number.isFinite(r) ? r.toFixed(3) : '∞');
/** Every number a row was worked out from, in one line. */
export function inputsText(row, method, set) {
  const sym = (s) => String(s).replace(/[{}\\]/g, '').replace(/_/g, '');
  const list = row.inputs.map(([s, v, u]) => sym(s) + ' = ' + (typeof v === 'number' ? withUnit(v, u, set) : String(v)));
  if (row.Rn !== null) list.unshift('Rn = ' + withUnit(row.Rn, row.unit, set), method === 'ASD' && !row.seis ? 'Ω = ' + show(row.omega, '', set) : 'φ = ' + show(row.phi, '', set));   // i18n-ignore: symbols
  return list.join('; ');
}

const count = (list) => { const n = new Map(); for (const x of list) n.set(x, (n.get(x) || 0) + 1); return [...n]; };

export function reportTables({ state, conn, built, marks = null, res, t: say, set = 'si', date = '', forCsv = false }) {
  const t = namer(state, marks, say);   // members and other connections by their marks and places
  const T = [], d = conn.design || {}, s = res.summary, ids = membersOf(conn), done = res.rows.filter((r) => r.status !== 'not-checked'), open = res.rows.filter((r) => r.status === 'not-checked');
  const members = ids.map((id) => state.members.find((m) => m.id === id)).filter(Boolean), own = (built?.parts || []).filter((p) => p.conn === conn.id), bolts = (built?.bolts || []).filter((b) => b.conn === conn.id || b.also === conn.id);
  const item = [];
  const put = (k, v) => { if (v) item.push([t(k), v]); };
  put('aisc.rep.id', conn.id + ', ' + connTitle(state, marks, conn)); put('aisc.rep.kind', kindWords(conn));
  put('aisc.rep.members', members.map((m) => [marks?.partMark?.get(m.id) || m.name || m.id, m.profile, m.material].filter(Boolean).join(' ')).join('; '));
  put('aisc.rep.steel', count(own.map((p) => [p.profileName, p.material].filter(Boolean).join(' '))).map(([x, n]) => n + ' × ' + x).join('; '));
  put('aisc.rep.bolts', count(bolts.map((b) => show(b.d, 'mm', set) + ' ' + unitName('mm', set) + ' × ' + show(b.length, 'mm', set) + (b.kind === 'BOLT' && inchLength(b) ? ' (' + inchLength(b) + ')' : '') + ' ' + b.grade)).map(([x, n]) => n + ' × ' + x).join('; '));
  put('aisc.f.method', t('aisc.f.method.' + res.method));
  put('aisc.f.thread', d.thread && t('aisc.f.thread.' + d.thread));
  put('aisc.f.slip', d.slip && t('aisc.f.slip.' + d.slip.class));
  if (d.fexx) item.push([t('aisc.f.fexx', { u: unitName('MPa', set) }), show(d.fexx, 'MPa', set)]);
  if (d.deform !== undefined) put('aisc.f.deform', t('aisc.f.deform.' + (d.deform ? 1 : 0)));
  put('aisc.f.weld', t('aisc.f.m.' + (d.weldMethod || 'elastic'))); put('aisc.f.bolt', t('aisc.f.m.' + (d.boltMethod || 'ic')));
  if (d.fc) item.push([t('aisc.f.fc', { u: unitName('MPa', set) }), show(d.fc, 'MPa', set)]);
  if (d.pr !== undefined) item.push([t('aisc.f.pr', { u: typedName('force', set) }), String(Math.round(toShown(d.pr, 'force', set) * 100) / 100)]);
  item.push(...seismicItems(conn, t, { show, unitName, toShown, typedName, set }));
  if (d.anc) item.push(...ancItems(d.anc, t, { show, unitName, toShown, typedName, set, ...(conn.type === 'embed' ? { base: false, wall: true } : {}) }));
  if (d.a2) item.push([t('aisc.f.a2', { u: unitName('mm2', set) }), show(d.a2, 'mm2', set)]);
  item.push([t('aisc.col.req') + ', ' + t('aisc.col.avail'), t('aisc.rep.units', { f: unitName('N', set), m: unitName('Nmm', set), s: unitName('MPa', set), l: unitName('mm', set) })]);
  put('aisc.rep.hash', modelHash(state, conn)); put('aisc.rep.date', date);
  put('aisc.rep.result', t('aisc.st.' + s.status) + '. ' + t('aisc.rep.count', { over: s.over, open: s.open, done: s.done }) + '. ' + (s.governing ? t('aisc.sum.worst', { r: ratioText(s.worst), ls: lsText(s.governing, t), place: placeText(s.governing, t) }) : t('aisc.sum.none')));
  item.push([t('aisc.rep.reviewer'), '_'.repeat(60)]);
  T.push({ title: t('aisc.rep.data'), head: [t('aisc.rep.item'), t('aisc.rep.value')], rows: item });

  const keys = ['V', 'N', 'M', 'H', 'Mz', 'T'].filter((k) => k === 'V' || res.cases.some((c) => c.force?.[k]));
  const braces = (conn.braces || []).map((b) => [b.id, state.members.find((m) => m.id === b.id)?.name || b.id]);
  if (braces.length && res.cases.length) T.push({ title: t('aisc.rep.forces'), head: [t('aisc.case'), ...braces.map(([, name]) => t('aisc.case.brace', { name, u: typedName('force', set) }))], numeric: braces.map((_, i) => i + 1),
    rows: res.cases.map((c, i) => [c.name || t('aisc.case.new', { n: i + 1 }), ...braces.map(([id]) => { const v = c.force?.braces?.[id] ?? (braces.length === 1 ? c.force?.N : undefined) ?? conn.extra?.braces?.[id]?.P; return v === undefined ? '' : String(Math.round(toShown(v, 'force', set) * 100) / 100); })]) });
  else if (res.cases.length) T.push({ title: t('aisc.rep.forces'), head: [t('aisc.case'), ...keys.map((k) => t('aisc.case.' + k, { u: typedName(caseKind(k), set) }))], numeric: keys.map((_, i) => i + 1),
    rows: res.cases.map((c, i) => [c.name || t('aisc.case.new', { n: i + 1 }), ...keys.map((k) => String(Math.round(toShown(c.force?.[k] || 0, caseKind(k), set) * 100) / 100))]) });
  const many = res.cases.length > 1, name = (r) => (r.seis ? t('aisc.seis.rows') : '') || r.caseName || t('aisc.case.new', { n: (r.case || 0) + 1 });
  if (done.length) T.push({ title: t('aisc.rep.rows'), numeric: [3, 4, 5], head: [t('aisc.col.ls'), t('aisc.col.where'), t('aisc.col.ref'), t('aisc.col.req'), t('aisc.col.avail'), t('aisc.col.ratio'), t('aisc.col.state'), ...(many ? [t('aisc.col.case')] : []), t('aisc.col.note')],
    rows: done.map((r) => [lsText(r, t), placeText(r, t), refText(r), needText(r, set), availText(r, t, set), ratioText(r.ratio), t('aisc.row.' + r.status), ...(many ? [name(r)] : []), noteText(r, t, set)]) });
  if (res.anchor?.rods?.length) {   // the rods in their concrete: forces and what breaks out
    const a = res.anchor, L = (v) => show(v, 'mm', set), F = (v) => show(v, 'N', set), w = set === 'us' ? 249 : 267;
    if (!forCsv) T.push({ title: t('anc.pic') + (a.caseName && many ? ' (' + a.caseName + ')' : ''), head: [], rows: [], sketch: paperAnchor(anchorSketch(a, { len: (v) => withUnit(v, 'mm', set), force: (v) => withUnit(v, 'N', set), t }), { w, h: 105 }) });
    T.push({ title: t('anc.rods'), numeric: [0, 1, 2, 3, 4], head: ['n', 'x', 'y', 't', 'v'].map((k, i) => t('anc.rod.' + k) + (i ? ', ' + unitName(i < 3 ? 'mm' : 'N', set) : '')), rows: rodRows(a).map((r) => [String(r.n), L(r.x), L(r.y), F(r.N), F(r.V)]) });
  }
  if (open.length) T.push({ title: t('aisc.open.title'), head: [t('aisc.col.ls'), t('aisc.col.where'), t('aisc.col.ref'), t('aisc.col.why')], rows: open.map((r) => [lsText(r, t), placeText(r, t), refText(r), whyText(r, t, set) + (many && r.why === 'no-force' ? ' (' + name(r) + ')' : '')]) });
  if (res.assume.length) T.push({ title: t('aisc.assume.title'), head: ['', t('aisc.col.note')], rows: res.assume.map((a, i) => [String(i + 1), assumeText(a, t, set)]) });
  if (done.length) T.push({ title: t('aisc.rep.inputs'), head: [t('aisc.col.ls'), t('aisc.col.where'), t('aisc.col.inputs')], rows: done.filter((r) => r.inputs?.length || !r.seis).map((r) => [lsText(r, t), placeText(r, t), inputsText(r, res.method, set)]) });
  return T;
}

export function strengthPdf(o) {
  const { t, conn } = o;
  return reportPdf(reportTables(o), { title: t('aisc.rep.title'), sub: [o.name, conn.id + ' ' + connTitle(o.state, o.marks, conn), o.date].filter(Boolean).join('   '), paper: o.paper || (o.set === 'us' ? 'letter' : 'a4'), page: (n, all) => t('aisc.aid') + '   ' + t('aisc.rep.page', { n, of: all }), continued: t('aisc.rep.cont') });
}
export function strengthCsv(o) { return reportCsv([{ title: o.t('aisc.rep.title'), head: [o.t('aisc.aid')], rows: [] }, ...reportTables({ ...o, forCsv: true })]); }
