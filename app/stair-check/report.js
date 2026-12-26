/* SPDX-License-Identifier: Apache-2.0 */
/**
 * stair-check/report.js — the strength check of a stair in words, and its report: tables for reportPdf (frame/frame-pdf.js) and for a CSV. No DOM. Units and numbers as aisc/report.js.
 *
 *   whoText(who, t) · whatText(row, t) (limit state and place) · whyText(row, t) · setText(row, res, t) (its combination) · verdict(res, t)
 *   QUANT, qShow(v, kind, set), qRead(v, kind, set), qUnit(kind, set)      the figures a person types: 'kPa' 'kN' 'kN/m' 'MPa' 'm/s' 'kg/m3' 'm', shown in psf, lb, lb/ft, ksi, mph, pcf, ft for drawings in feet and inches
 *   loadRows(rec, res, t, set) → [[item, value]]        what it was worked out with
 *   stairTables({ rec, res, t, set, date, name, len }) → [{ title, head, rows, numeric, sketch? }] · stairPdf(opts) → { bytes, missing } · stairCsv(opts)
 */
import { saidStatus } from '../aisc/strength.js';
import { show, unitName, toShown, typedName, refText, needText, availText, ratioText, inputsText } from '../aisc/report.js';
import { reportPdf } from '../frame/frame-pdf.js';
import { reportCsv } from '../frame/frame-report.js';
import { sketchOf, paperSketch } from './sketch.js';
import { ancItems } from '../anchor/words.js';
import { anchorSketch, paperAnchor, rodRows } from '../anchor/sketch.js';
import { SITES } from '../anchor/rec.js';

/* i18n-ignore-start: units */
export const QUANT = Object.freeze({ kPa: ['psf', 20.88543, 2, 0], kN: ['lb', 224.8089, 2, 0], 'kN/m': ['lb/ft', 68.52177, 2, 0], MPa: ['ksi', 0.1450377, 1, 1], 'm/s': ['mph', 2.236936, 1, 0], 'kg/m3': ['pcf', 0.06242796, 0, 0], m: ['ft', 3.28084, 2, 1], '%g': ['%g', 1, 2, 2], '': ['', 1, 3, 3] });
/* i18n-ignore-end */
const dec = (v, d) => String(Math.round(v * 10 ** d) / 10 ** d);
export const qUnit = (k, set) => (set === 'us' ? QUANT[k][0] : k.replace('3', '³'));
export const qShow = (v, k, set) => (set === 'us' ? dec(v * QUANT[k][1], QUANT[k][3]) : dec(v, QUANT[k][2]));
export const qRead = (v, k, set) => (set === 'us' ? Math.round(v / QUANT[k][1] * 1e5) / 1e5 : v);
const q = (v, k, set) => [qShow(v, k, set), qUnit(k, set)].filter(Boolean).join(' ');

export const whoText = (w, t) => { const side = w.side === undefined ? '' : /^(L|R|C|N|F)$/.test(w.side) && ['stringer', 'beam', 'brace'].includes(w.what) ? t('stair.chk.side.' + w.what + '.' + w.side) : String(w.side); return t('stair.chk.who.' + w.what, { n: w.n ?? '', side }); };
/** 'Post C2', 'Stringer 1 left' for the drawing. */
export const shortWho = (w, t) => t('stair.chk.short.' + w.what, { n: w.n ?? '', side: w.side === undefined ? '' : ['stringer', 'beam', 'brace'].includes(w.what) ? t('stair.chk.sideshort.' + w.side) : String(w.side) });
const aci = (r) => /^aci/.test(r.id);   // rows of app/anchor/ have their words with the connections'
export const lsText = (r, t) => t((aci(r) ? 'aisc.ls.' : 'stair.chk.ls.') + r.id);
export const placeText = (r, t) => t((aci(r) ? 'aisc.pl.' : 'stair.chk.pl.') + r.place);
export const whatText = (r, t) => lsText(r, t) + ', ' + placeText(r, t);
export const whyText = (r, t) => t((/^aci-/.test(r.why) ? 'aisc.why.' : 'stair.chk.why.') + r.why, { grade: '', name: '', d: '', ...r.vars });
export function setText(r, res, t) {
  const s = r.vars?.set && res.sets.find((x) => x.id === r.vars.set); if (!s) return r.vars?.load ? t('stair.chk.hand.' + r.vars.load) : '';
  return [s.say, s.load && s.load !== 'all' ? t('stair.chk.load.' + s.load) : '', s.way ? t('stair.chk.way', { d: s.way }) : ''].filter(Boolean).join(', ');
}
export const statusText = (s, t) => t('stair.chk.st.' + s);
export function verdict(res, t) {
  const s = res.summary, g = s.governing;
  return [t('stair.chk.st.' + saidStatus(s) + '.long', { list: (s.bare || []).map((k) => famTitle({ key: k }, t)).join(', ') }), g ? t(saidStatus(s) === 'main' ? 'stair.chk.worst-rest' : 'stair.chk.worst', { r: ratioText(s.worst), what: whatText(g, t), who: whoText(g.who, t) }) : '', s.over ? t('stair.chk.over', { n: s.over }) : '', s.open ? t('stair.chk.open', { n: s.open }) : ''].filter(Boolean).join(' ');
}
export const failText = (why, t) => t('stair.chk.bad.' + (['section', 'loose'].includes(why.code) ? why.code : 'solve'), { name: why.name || '', text: why.text || '', z: why.node ? Math.round(why.node.z) : '' });

export function loadRows(rec, res, t, set) {
  const c = res.set, k = (s) => t('stair.chk.f.' + s), rows = [[k('method'), t('aisc.f.method.' + c.method)], [k('use'), t('stair.chk.use.' + c.use)], [k('q'), q(c.q, 'kPa', set)], [k('P'), q(c.P, 'kN', set)], [k('qLand'), q(c.qLand, 'kPa', set)], [k('PLand'), q(c.PLand, 'kN', set)]];
  for (const f of res.frame.loads.flights) rows.push([t('stair.chk.dead.flight', { n: f.n }), q(f.dead, 'kPa', set)]);
  for (const l of res.frame.loads.landings) rows.push([t('stair.chk.dead.landing', { n: l.n }), q(l.dead, 'kPa', set)]);
  rows.push([k('guardD'), q(res.frame.loads.guard, 'kN/m', set)], [t('stair.chk.f.guard'), [q(c.guard.P, 'kN', set), q(c.guard.w, 'kN/m', set), q(c.guard.inf, 'kN', set)].join('; ')], [t('stair.chk.weight'), show(res.frame.weight.D, 'N', set) + ' ' + unitName('N', set)], [t('stair.chk.amp'), res.amp.toFixed(3)]);
  if (res.wind) rows.push([t('stair.chk.wind.p'), t('stair.chk.wind.v', { v: q(c.wind.v, 'm/s', set), e: c.wind.exp, kz: res.wind.kz.toFixed(3), q: q(res.wind.q, 'kPa', set), cf: res.wind.cf, p: q(res.wind.p, 'kPa', set) })]);
  if (res.seis) rows.push([t('stair.chk.seis.p'), t('stair.chk.seis.v', { sds: c.seis.sds, f: res.seis.fp.toFixed(3), eq: res.seis.eq, ev: res.seis.ev.toFixed(3) })]);
  if (res.drift && res.drift.dpi > 0) rows.push([t('stair.chk.drift.p'), driftText(res, t, set)]);
  return rows;
}
const mm = (v, set) => show(v, 'mm', set) + ' ' + unitName('mm', set);
export const driftText = (res, t, set) => { const d = res.drift, s = d.slip; return t('stair.chk.drift.v', { d: mm(d.dpi, set), slot: mm(d.slot, set), free: mm(d.free, set) }) + ' ' + (s > 0 ? t(s + 1e-9 >= d.slot ? 'stair.chk.drift.ok' : 'stair.chk.drift.bad', { v: mm(s, set) }) : t('stair.chk.drift.none')); };
export const famTitle = (f, t) => t('stair.chk.fam.' + f.key);

export function stairTables({ rec, res, t, set = 'si', date = '', name = '', forCsv = false }) {
  const kv = [t('aisc.rep.item'), t('aisc.rep.value')], T = [{ title: t('stair.chk.rep.data'), head: kv, rows: [[t('stair.chk.rep.stair'), name || '-'], [t('stair.chk.rep.sizes'), sizes(rec, t)], [t('aisc.rep.result'), verdict(res, t)], [t('stair.chk.rep.code'), t('stair.chk.rep.codes')], ...(date ? [[t('aisc.rep.date'), date]] : []), [t('aisc.rep.reviewer'), '_'.repeat(60)]] }];
  if (!forCsv) T.push({ title: t('stair.chk.rep.sketch'), head: [], rows: [], sketch: paperSketch(sketchOf(res, (w) => shortWho(w, t)), { w: set === 'us' ? 249 : 267, h: 118 }) });
  T.push({ title: t('stair.chk.rep.families'), head: [t('stair.chk.col.family'), t('stair.chk.col.worst'), t('stair.chk.col.who'), t('aisc.col.ratio'), t('aisc.col.state'), t('stair.chk.col.open')], numeric: [3, 5], rows: res.families.map((f) => { const g = f.summary.governing; return [famTitle(f, t), g ? whatText(g, t) : '-', g ? whoText(g.who, t) : '-', g ? ratioText(g.ratio) : '', statusText(saidStatus(f.summary), t), String(f.summary.open)]; }) });
  T.push({ title: t('stair.chk.rep.loads'), head: kv, rows: loadRows(rec, res, t, set) });
  const refs = new Map(); for (const s of res.sets) { const r = refs.get(s.ref) || { say: s.say, n: 0 }; r.n++; refs.set(s.ref, r); }
  T.push({ title: t('stair.chk.rep.combos'), head: [t('stair.chk.col.combo'), t('stair.chk.col.factors'), t('stair.chk.col.ways')], numeric: [2], rows: [...refs].map(([k, r]) => ['ASCE 7-22 ' + k, r.say, String(r.n)]) });
  for (const k of SITES) {   // the anchors that are used most of each kind of place, in their concrete
    const a = res.anchors?.[k]; if (!a) continue; const w = set === 'us' ? 249 : 267, u = (v, q) => show(v, q, set) + ' ' + unitName(q, set), title = t('anc.site.' + k); T.push({ title: t('stair.chk.rep.anc', { place: title }), head: kv, rows: siteItems(res.set.anc[k], t, set) });
    if (!forCsv) T.push({ title: t('anc.pic') + ': ' + title, head: [], rows: [], sketch: paperAnchor(anchorSketch(a, { len: (v) => u(v, 'mm'), force: (v) => u(v, 'N'), t }), { w, h: 95 }) });
    T.push({ title: t('anc.rods') + ': ' + title, numeric: [0, 1, 2, 3, 4], head: ['n', 'x', 'y', 't', 'v'].map((c, i) => t('anc.rod.' + c) + (i ? ', ' + unitName(i < 3 ? 'mm' : 'N', set) : '')), rows: rodRows(a).map((r) => [String(r.n), show(r.x, 'mm', set), show(r.y, 'mm', set), show(r.N, 'N', set), show(r.V, 'N', set)]) });
  }
  const kN = (v) => show(Math.abs(v) < 20 ? 0 : v, 'N', set), kNm = (v) => show(Math.abs(v) < 1e4 ? 0 : v, 'Nmm', set), F = res.frame.chains.map((c) => { const w = { N: 0, C: 0, V: 0, My: 0, Mz: 0, T: 0 }; res.sets.forEach((_, i) => { for (const p of res.sol.at(c, i)) { w.N = Math.max(w.N, p.N); w.C = Math.max(w.C, -p.N); w.V = Math.max(w.V, Math.abs(p.Vz)); w.My = Math.max(w.My, Math.abs(p.My)); w.Mz = Math.max(w.Mz, Math.abs(p.Mz)); w.T = Math.max(w.T, Math.abs(p.T)); } }); return [whoText(c.name, t), c.part.profileName, kN(w.N), kN(w.C), kN(w.V), kNm(w.My), kNm(w.Mz), kNm(w.T)]; });
  T.push({ title: t('stair.chk.rep.forces', { f: unitName('N', set), m: unitName('Nmm', set) }), head: [t('stair.chk.col.who'), t('stair.chk.col.section'), t('stair.chk.col.pull'), t('stair.chk.col.push'), t('stair.chk.col.shear'), t('stair.chk.col.mx'), t('stair.chk.col.my'), t('stair.chk.col.tor')], numeric: [2, 3, 4, 5, 6, 7], rows: F });
  T.push({ title: t('stair.chk.rep.reactions', { f: unitName('N', set), m: unitName('Nmm', set) }), head: [t('stair.chk.col.at'), t('stair.chk.col.who'), t('stair.chk.col.up'), t('stair.chk.col.least'), 'X', 'Y', 'MX', 'MY'], numeric: [2, 3, 4, 5, 6, 7], rows: res.reactions.map((r) => [t('stair.chk.at.' + r.hold.kind), whoText(r.hold.name || { what: 'stair' }, t), kN(r.up), kN(r.down), kN(r.x), kN(r.y), kNm(r.mx), kNm(r.my)]) });
  for (const f of res.families) {
    const done = f.rows.filter((r) => r.status !== 'not-checked').sort((a, b) => b.ratio - a.ratio), open = f.rows.filter((r) => r.status === 'not-checked'), title = famTitle(f, t);
    if (done.length) T.push({ title, numeric: [3, 4, 5], head: [t('aisc.col.ls'), t('stair.chk.col.who'), t('aisc.col.ref'), t('aisc.col.req'), t('aisc.col.avail'), t('aisc.col.ratio'), t('aisc.col.state'), t('stair.chk.col.combo')], rows: done.map((r) => [whatText(r, t), whoText(r.who, t), refText(r), needText(r, set), availText(r, t, set), ratioText(r.ratio), t('aisc.row.' + r.status), setText(r, res, t)]) });
    if (open.length) T.push({ title: title + ': ' + t('aisc.open.title'), head: [t('aisc.col.ls'), t('stair.chk.col.who'), t('aisc.col.ref'), t('aisc.col.why')], rows: open.map((r) => [whatText(r, t), whoText(r.who, t), refText(r), whyText(r, t)]) });
    if (done.length) T.push({ title: title + ': ' + t('aisc.rep.inputs'), head: [t('aisc.col.ls'), t('aisc.col.inputs')], rows: done.map((r) => [whatText(r, t), inputsText(r, res.set.method, set)]) });
  }
  T.push({ title: t('aisc.assume.title'), head: ['', t('aisc.col.note')], rows: res.assume.map((k, i) => [String(i + 1), t('stair.chk.as.' + k)]) });
  T.push({ title: t('stair.chk.rep.confirm'), head: ['', t('aisc.col.note')], rows: res.confirm.map((k, i) => [String(i + 1), t('stair.chk.cf.' + k)]) });
  return T;
}
/** What was said of the concrete of one kind of place. */
export function siteItems(a, t, set) { const L = (k) => [t('anc.f.' + k, { u: unitName('mm', set) }), a[k] ? show(a[k], 'mm', set) : t('anc.far')]; return [L('ex'), L('ey'), ...ancItems(a, t, { show, unitName, toShown, typedName, set, base: false, site: true })]; }
function sizes(rec, t) {
  const L = [[t('stair.chk.fam.stringers'), rec.stringer], [t('stair.chk.fam.treads'), rec.tread.kind === 'grating' ? t('stair.sc.c.tread.kind.grating') : rec.tread.t + ' mm'], [t('stair.sc.f.land.beam'), rec.land.beam], [t('stair.sc.f.land.stiff'), rec.land.stiff]];
  if (rec.hold.kind === 'posts') L.push([t('stair.sc.f.hold.post'), rec.hold.post]); if (rec.hold.kind === 'hangers') L.push([t('stair.sc.f.hold.hanger'), rec.hold.hanger]); if (rec.hold.kind === 'brackets') L.push([t('stair.sc.f.hold.bracket'), rec.hold.bracket]);
  return L.map(([k, v]) => k + ' ' + v).join('; ') + '; ' + rec.material;
}
export function stairPdf(o) {
  const { t } = o;
  return reportPdf(stairTables(o), { title: t('stair.chk.rep.title'), sub: [o.name, o.date].filter(Boolean).join('   '), paper: o.set === 'us' ? 'letter' : 'a4', page: (n, all) => t('aisc.aid') + '   ' + t('aisc.rep.page', { n, of: all }), continued: t('aisc.rep.cont') });
}
export const stairCsv = (o) => reportCsv([{ title: o.t('stair.chk.rep.title'), head: [o.t('aisc.aid')], rows: [] }, ...stairTables({ ...o, forCsv: true })]);
