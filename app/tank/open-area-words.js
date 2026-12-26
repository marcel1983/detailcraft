/* SPDX-License-Identifier: Apache-2.0 */
/**
 * tank/open-area-words.js — the area of reinforcement of the openings of a tank (tank/open-area.js) in the words of the language file (keys 'gen.tank.area.'). No DOM.
 *
 *   area(mm2, sys) → '1671 mm²' | '2.590 in²'
 *   areaFails(q, sys, t) → [sentence] what of it does not comply, with how much is missing and the pads that would do      areaDo(q, sys, t) → the last part alone
 *       { form: false }: for a sheet or the report, where nobody can choose or type anything
 *   areaLeft(q, sys, t) → what of it nobody could check and why, or ''
 *   areaRows(list, sys, t) → { head, rows [{ tag, cells, ok }] } one row for each opening and load, for the report
 *   areaBrief(list, sys, t) → { title, head, rows [{ tag, cells, ok }], notes } one row for each opening that asks for reinforcement, by the load it has least to spare for, for the form
 *   areaTables(res, t, ref) → the tables of the calculation report: that one, and every step with its formula, figures and clause, those alike once      caseName(id, t)
 */
import { small, thick, stress } from './words.js';
import { fig } from './formulas.js';
import { force } from './wind-words.js';
import { IN, PSI } from './values.js';
import { RAREA, PART } from './open-area.js';
import { gapText, hitText } from './open-gap-words.js';

const K = 'gen.tank.area.', O = 'gen.tank.open.', LBF = 4.4482216, ANY = 1000;   // over the largest hole of the tables, 950 mm
export const area = (v, sys) => (sys === 'us' ? (v / IN / IN).toFixed(3) + ' in²' : Math.round(v) + ' mm²');   // i18n-ignore: units
/** What is missing, as the two areas are printed. */
const missing = (c, sys) => (sys === 'us' ? area(c.short, sys) : area(Math.max(1, Math.round(c.need) - Math.round(c.has)), sys));
export const caseName = (id, t) => t(K + 'case.' + id);
const first = (s) => s.charAt(0).toUpperCase() + s.slice(1), pad = (p, sys, t) => t(K + 'pad', { d: small(p.pd, sys), t: small(p.pt, sys) }) + (sys === 'us' ? ` (${fig(p.pd)} x ${fig(p.pt)} mm)` : '');   // i18n-ignore: units; the fields take millimeters, also in a tank in feet
/** What is in the way of a pad where its opening stands. */
function inWay(m, sys, t) {
  if (m.bad) return t(O + 'odd.' + m.bad[0], { d: small(m.bad[1], 'si').replace(/ mm$/, '') }); const l = m.gaps.map((g) => gapText(g, sys, t)).join('; ');   // i18n-ignore: units
  return [...m.hits.map((g) => hitText(g, sys, t)), ...(l ? [first(l) + '.'] : [])].join(' ') || t(K + 'do.shared');
}
export function areaDo(q, sys, t, { form = true } = {}) {
  const B = q.better || [], m = q.move; if (!B.length) return t(K + 'do.none', { most: small(q.area.mostPad, sys) });
  return [m ? t(K + 'do.tight', { a: pad(B[0], sys, t), why: inWay(m, sys, t) }) + ' ' + (m.at === null ? t(K + 'do.nowhere') : t(K + 'do.move', { at: String(m.at) })) : B.length > 1 ? t(K + 'do.two', { a: pad(B[0], sys, t), b: pad(B[1], sys, t) }) : t(K + 'do.one', { a: pad(B[0], sys, t) }), ...(form && m?.at !== null ? [t(K + (q.size0.pad ? 'do.own' : 'do.choose'))] : [])].join(' ');
}
export function areaFails(q, sys, t, o) {
  if (q.area?.ok !== false) return []; const doIt = areaDo(q, sys, t, o);
  return q.area.fails.map((f) => (f.id === 'area' ? t(K + 'fail.area', { need: area(f.need, sys), has: area(f.has, sys), short: missing(f, sys), case: caseName(f.case, t), do: doIt }) : f.id === 'thick' ? t(K + 'fail.thick', { v: small(f.t, sys), most: small(f.most, sys), do: doIt }) : t(K + 'fail.' + f.weld, { force: force(f.force, sys), holds: force(f.holds, sys), case: caseName(f.case, t), do: doIt })));
}
export function areaLeft(q, sys, t) {
  const A = q.area; if (!A || A.ok !== null) return ''; const w = A.worst;
  return t(K + 'left.' + A.why, { has: w ? area(w.has, sys) : '', need: w ? area(w.need, sys) : '', with: A.limit?.with ?? '', d: q.apart ? small(q.apart, sys) : '', steel: A.weldWhy === 'steel' || A.neckWhy === 'shell' ? q.area.shellSteel : q.area.neckSteel });
}
const freeText = (A, sys, t) => (A.free === null ? '-' : A.free > ANY ? t(K + 'free.any') : A.free < 80 ? t(K + 'free.none') : small(Math.floor(A.free), sys));
export function areaRows(list, sys, t) {
  const rows = []; for (const q of list) {
    if (!q.area) continue; if (!q.area.asked) { rows.push({ tag: q.tag, ok: true, cells: [q.tag, ...Array(8).fill('-'), t(K + 'small')] }); continue; }
    const A = q.area, why = [A.ok === null ? t('gen.tank.openui.ok.part', { list: areaLeft(q, sys, t) }) : A.ok ? t(K + (q.bare ? 'bare' : 'yes')) : t('gen.tank.openui.ok.no')].join('') + '.';
    A.cases.forEach((c, i) => rows.push({ tag: q.tag, ok: A.ok, cells: [i ? '' : q.tag, caseName(c.id, t), thick(c.t, sys), area(c.need, sys), area(c.shell, sys), area(c.pad, sys), area(c.neck, sys), area(c.has, sys), c.ok ? '-' : missing(c, sys), i ? '' : why + (A.free === null ? '' : ` ${t(K + 'col.free')}: ${freeText(A, sys, t)}.`)] }));
  } return { head: [t('gen.tank.openui.col.tag'), ...['case', 't', 'need', 'shell', 'pad', 'neck', 'has', 'short'].map((k) => t(K + 'col.' + k)), t('gen.tank.openui.col.ok')], rows };
}

export function areaBrief(list, sys, t) {
  const v = (x) => area(x, sys).replace(/ (mm|in)²$/, ''), big = list.filter((q) => q.area?.asked); return { title: t(K + 'table') + (sys === 'us' ? ' (in²)' : ' (mm²)'), head: [t('gen.tank.openui.col.tag'), t('gen.tank.openui.col.ok'), ...['case', 'need', 'shell', 'pad', 'neck', 'has', 'short'].map((k) => t(K + 'col.' + k))],   // i18n-ignore: units
    rows: big.map((q) => { const A = q.area, c = A.worst; return { tag: q.tag, ok: A.ok, cells: [q.tag, A.ok === null ? t('gen.tank.openui.ok.unread') : t(A.ok ? K + 'yes' : 'gen.tank.openui.ok.no'), caseName(c.id, t), v(c.need), v(c.shell), v(c.pad), v(c.neck), v(c.has), c.ok ? '-' : missing(c, sys).replace(/ (mm|in)²$/, '')] }; }),
    notes: big.flatMap((q) => { const A = q.area, s = [...(A.ok === null ? [t('gen.tank.openui.ok.part', { list: areaLeft(q, sys, t) }) + '.'] : []), ...(q.bare ? [t(K + 'bare') + '.'] : []), ...(A.free !== null ? [`${t(K + 'col.free')}: ${freeText(A, sys, t)}.`] : [])]; return s.length ? [`${q.tag}: ${s.join(' ')}`] : []; }) };
}

/* The steps. The symbols are the same in every language; the figures are in the unit of the tank. */
function steps(q, c, sys, t) {
  const S = q.size0, P = S.pad, A = q.area, us = sys === 'us', L = (v) => fig(us ? v / IN : v), X = (v) => fig(us ? v / PSI : v), F = (v) => force(v, sys), k = (s, o) => t(K + 'step.' + s, o), out = [], put = (what, formula, figures, value, ref) => out.push([what, formula, figures, value, ref]), at = small(c.half, sys), res = (ok) => (ok === null ? k('unknown') : ok ? t(K + 'yes') : t('gen.tank.openui.ok.no'));
  /* i18n-ignore-start: formulas */
  const s = c.id === 'test' ? 'St' : c.id === 'quake' ? 'Se' : 'Sd', kilo = us ? ' / 1000' : ' / 1000', E = (v) => fig(Math.round((us ? v / PSI : v) * 10) / 10), ca = (v) => (c.CA ? `(${L(v)} - ${L(c.CA)})` : L(v));
  put(k('need'), 'A = Dp tr', `${L(A.Dp)} × ${L(c.t)}`, area(c.need, sys), RAREA.need);
  put(k('shell', { h: at }), 'A1 = 2 (h - Dp/2) (t - tr)', c.bits.map((b) => `${L(b.h)} × (${L(b.t)} - ${L(b.n)})`).join(' + ') || '0', area(c.shell, sys), RAREA.shell);
  if (P) put(k('pad', { h: at }), 'A2 = (min(do, 2 h) - di) T', `(min(${L(P.d)}, ${L(2 * c.half)}) - ${L(P.bore)}) × ${L(P.t)}`, area(c.pad, sys), RAREA.pad);
  if (c.id !== 'plate') {
    if (c.f === 0) put(k(A.neckWhy === 'weak' ? 'neck-weak' : 'neck-steel', { steel: A.neckWhy === 'shell' ? A.shellSteel : A.neckSteel }), '-', '-', area(0, sys), RAREA.neck);
    else { if (A.neckOf) put(k('ratio', { neck: A.neckSteel, fy: stress(us ? A.neckOf.fy / PSI : A.neckOf.fy, sys), fu: stress(us ? A.neckOf.fu / PSI : A.neckOf.fu, sys) }) + (A.neckOf.by === 'unread' ? '; ' + k('unread') : ''), `f = min(1, ${s}n / ${s})`, `${E(c.may)} / ${E(c.base)}`, fig(Math.round(c.f * 1000) / 1000), RAREA.neck); put(k('neck', { out: small(c.out, sys) }), c.CA ? 'A3 = 2 (tn - CA) (4 (tn - CA) + t - CA) f' : 'A3 = 2 tn (4 tn + t) f', `2 × ${L(c.wall)} × (${L(c.out)} + ${L(c.inside)}) × ${fig(Math.round(c.f * 1000) / 1000)}`, area(c.neck, sys), RAREA.neck); }
  }
  put(k('has', { result: c.ok ? t(K + 'yes') : t('gen.tank.openui.ok.no') }), P ? 'A1 + A2 + A3 ≥ A' : 'A1 + A3 ≥ A', `${area(c.has, sys)} ${c.ok ? '≥' : '<'} ${area(c.need, sys)}`, c.ok ? '-' : '-' + missing(c, sys), RAREA.need);
  if (c.id === 'quake') { put(k('no-weld'), '-', '-', '-', RAREA.stress); return out; } if (!c.welds?.length) return out;
  const r = (v) => fig(Math.round(v * 1000) / 1000), Sd = E(q.area.Sd), arc = `${L(c.arc)}`;
  if (P) put(k('Fp'), `Fp = ${s} A2 min(1, A / (A1 + A2 + A3))`, `${E(c.base)} × ${area(c.pad, sys)} × ${r(c.part)}${kilo}`, F(c.Fp), RAREA.plate);
  if (c.neck > 0) put(k('Fn'), `Fn = ${s} A3 min(1, A / (A1 + ${P ? 'A2 + ' : ''}A3))`, `${E(c.base)} × ${area(c.neck, sys)} × ${r(c.part)}${kilo}`, F(c.Fn), RAREA.fitting);
  if (P) put(k('outer'), 'W1 = 0.707 B 0.60 Sd do acos(Dp / do)', `0.707 × ${L(c.B)} × 0.6 × ${Sd} × ${arc}${kilo}`, F(c.outer), RAREA.outer + ', ' + RAREA.stress);
  if (c.Sn !== null) {
    const Sn = E(c.Sn); put(k('inner'), 'W2 = 0.707 A 0.60 Sn 3.1416 OD / 2', `0.707 × ${L(c.A)} × 0.6 × ${Sn} × ${L(c.side)}${kilo}`, F(c.inner), RAREA.outer + ', ' + RAREA.stress);
    if (c.neck > 0) put(k('groove'), c.CA ? 'W3 = 0.875 × 0.70 Sn (t - CA) 3.1416 OD / 2' : 'W3 = 0.875 × 0.70 Sn t 3.1416 OD / 2', `${fig(PART.groove)} × ${Sn} × ${L(c.inside)} × ${L(c.side)}${kilo}`, F(c.groove), RAREA.stress);
    if (c.welds.some((w) => w.id === 'wall')) put(k('shear'), 'W4 = 0.80 × 0.875 Sn tn 3.1416 (OD - tn) / 2', `${fig(PART.neck)} × ${Sn} × ${L(c.wall)} × ${L(Math.PI * (S.od - c.wall) / 2)}${kilo}`, F(c.shear), RAREA.stress);
  }
  const SUM = { pad: [c.Sn === null ? 'W1 ≥ Fp' : 'W1 + W2 ≥ Fp', RAREA.plate], neck: ['W2 + W3 ≥ Fn', RAREA.fitting], both: ['W1 + W3 ≥ Fp + Fn', RAREA.fitting + ', ' + RAREA.plate], wall: ['W4 ≥ Fp - W1', RAREA.outer] };
  for (const w of c.welds) put(k('w.' + w.id, { result: res(w.ok) }), SUM[w.id][0], `${F(w.holds)} ${w.force <= w.holds ? '≥' : '<'} ${F(w.force)}`, '-', SUM[w.id][1]);
  return out;   /* i18n-ignore-end */
}
export function areaTables(res, t, ref) {
  const sys = res.v.units, list = res.openings.filter((q) => q.area), big = list.filter((q) => q.area.asked), T = areaRows(list, sys, t); if (!list.length) return [];
  const out = [{ title: t(K + 'table'), numeric: [2, 3, 4, 5, 6, 7, 8], head: T.head, rows: T.rows.map((r) => r.cells) }], by = new Map(); for (const q of big) { const { limit, ...A } = q.area, key = JSON.stringify([A, limit?.h, q.size0]), l = by.get(key) || by.set(key, []).get(key); l.push(q); }
  const rows = [...by.values()].flatMap((l) => l[0].area.cases.flatMap((c, i) => steps(l[0], c, sys, t).map((r, j) => [j || i ? '' : l.map((q) => q.tag).join(', '), j ? '' : first(caseName(c.id, t)), ...r.slice(0, 4), ref({ clause: r[4] })])));
  if (rows.length) out.push({ title: t(K + 'steps'), numeric: [5], head: [t('gen.tank.openui.col.tag'), t(K + 'col.case'), ...['what', 'formula', 'figures', 'value'].map((k) => t('gen.tank.calc.col.' + k)), t('aisc.col.ref')], rows: [...rows, ['', '', t(K + 'note'), '-', '-', '-', '-']] }); return out;
}
