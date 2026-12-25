/* SPDX-License-Identifier: Apache-2.0 */
/**
 * tank/wind-report.js — the tables of the calculation report that are about the wind (tank/report.js): the load and who gave it, each step with its formula, figures, clause and page, the ring at the top and those lower down, overturning with
 * each criterion, sliding, anchors, and what has to be known. Only for a tank a wind was given to. No DOM.
 *
 *   windTables(res, t, ref) → [{ title, head, rows, numeric }]      t: in the words of the edition; ref(r) → text of a clause
 */
import { len, small, thick } from './words.js';
import { fig } from './formulas.js';
import { speedText, whyText, windNote, windLines, windPart, modulus, force, moment } from './wind-words.js';

const K = 'gen.tank.wind.';
export function windTables(res, t, ref) {
  const w = res.wind, g = w.given, sys = res.v.units, k = (s, o) => t(K + s, o), none = t('gen.tank.calc.not-given'), kv = [t('aisc.rep.item'), t('aisc.rep.value')], T = [], kg = (v) => (v === null || v === undefined ? none : fig(v) + ' kg'), roofed = ['supported', 'self'].includes(res.v.roof), old = res.v.code === 'api650-10', d100 = g.kind === 'basic';   // i18n-ignore: unit
  T.push({ title: k('rep.data'), head: kv, rows: [[k('rep.speed'), speedText([g.kind, g.v, g.unit], t)], [k('rep.by'), g.by || none], [k('rep.doc'), g.doc || none], ...(g.kind === 'asce05' ? [[k('rep.imp'), g.imp === null ? none : fig(g.imp)]] : []), ...(d100 ? [[k('rep.exp'), g.exp || 'C'], [k('rep.kzt'), g.kzt === null ? none : fig(g.kzt)]] : []),
    ...(roofed ? [...(old || d100 ? [[k('rep.rise'), g.rise === null ? none : small(g.rise, sys)]] : []), [k('rep.plate'), kg(g.plate)], [k('rep.frame'), kg(g.frame)]] : []), ...w.why.map((q) => [t('aisc.rep.result'), whyText(q, t)]), ...windLines(res, t).map((q) => [q[1], q[2]])] });
  if (w.why.length) return T;
  const val = (s) => (s.u === '' ? s.v.toFixed(3) : (s.v < 10 ? s.v.toFixed(3) : s.v < 1000 ? s.v.toFixed(2) : s.v.toFixed(0)) + ' ' + s.u), span = (s) => (s.n1 ? ' ' + k('step.course', { n: s.n1 }) : s.zone ? ' ' + k('step.zone', { a: len(s.zone[0], sys), b: len(s.zone[1], sys) }) : s.z ? ' ' + k(s.plan ? 'step.plan' : 'step.at', { z: len(s.z, sys) }) : s.over ? ' ' + k('step.over', { h: len(s.over, sys) }) : '');
  T.push({ title: k('rep.steps'), numeric: [3], head: [k('col.what'), t('gen.tank.calc.col.formula'), t('gen.tank.calc.col.figures'), t('gen.tank.calc.col.value'), t('aisc.col.ref')], rows: w.steps.map((s) => [k('step.' + s.id) + span(s), s.f, s.n, val(s), ref(s.ref)]) });
  const rows = []; if (w.top && w.top.need !== null) rows.push([windPart('top', t), w.top.z === null ? '-' : len(w.top.z, sys), modulus(w.top.need, sys, true), modulus(w.top.has, sys), k(w.top.ok ? 'yes' : 'no')]); for (const q of w.rings) rows.push([k('ring'), len(q.z, sys), modulus(q.need, sys, true), modulus(q.has, sys), k(q.free ? 'spare' : q.ok === null ? 'unsaid' : q.ok && q.near === null ? 'yes' : 'no')]);
  if (!w.shell.ok) w.shell.at.forEach((z, i) => rows.push([k('ring-plan'), len(z, sys), modulus(w.shell.need3[i], sys, true), w.shell.has ? w.shell.pick + ': ' + modulus(w.shell.has[i], sys) : '-', '-'])); if (rows.length) T.push({ title: k('rep.rings'), numeric: [1, 2, 3], head: [k('col.what'), k('col.z'), k('col.need'), k('col.has'), t('aisc.rep.result')], rows });
  const O = w.over, L = w.slide, W = w.W; T.push({ title: k('rep.weights'), numeric: [1], head: [k('col.what'), t('aisc.rep.value')], rows: [[k('w.shell'), force(W.shell, sys)], [k('w.shellBare'), force(W.shellBare, sys)], ...(W.floor ? [[k('w.floor'), force(W.floorBare, sys)]] : []), ...(roofed ? [[k('w.plate'), force(W.plate, sys)], [k('w.frame'), force(W.frame, sys)]] : []), ...(W.stiff ? [[k('w.stiff'), force(W.stiff, sys)]] : []), ...(O.F ? [[k('w.F'), force(O.F + O.Fr, sys)], [k('w.M'), moment(O.M, sys)]] : []), ...(O.up ? [[k('w.up'), force(O.up, sys)]] : []), ...(O.hold ? [[k('w.hold'), moment(O.hold.M, sys)]] : [])] });
  const act = [...O.rows.map((q) => [k('row.' + q.id), q.id === 'net' ? force(q.left, sys) : moment(q.left, sys), q.id === 'net' ? force(q.right, sys) : moment(q.right, sys), k(q.ok === null ? 'unsaid' : q.ok ? 'yes' : 'no'), ref(q.ref)]), ...(L.F ? [[k('row.slide'), force(L.F, sys), L.most === undefined ? '-' : force(L.most, sys), k(L.ok === null ? 'unsaid' : L.ok ? 'yes' : 'no'), L.most === undefined ? '-' : ref(w.slideRef)]] : [])];
  if (act.length) T.push({ title: k('rep.over'), numeric: [1, 2], head: [k('col.what'), k('col.acts'), k('col.holds'), t('aisc.rep.result'), t('aisc.col.ref')], rows: act });
  const A = w.anchors; if (A?.asked) T.push({ title: k('rep.anchors'), head: kv, rows: [[k('a.n'), String(A.n)], [k('a.need'), String(A.need)], [k('a.apart'), len(A.apart, sys)], [k('a.U'), force(A.U, sys)], [k('a.each'), force(A.each, sys)], [t('aisc.col.ref'), ref(w.anchorRef)]] });
  if (w.notes.length) T.push({ title: k('rep.notes'), head: [t('aisc.col.note'), t('aisc.col.ref')], rows: w.notes.map((n) => [windNote(n, res, t), n.ref ? ref(n.ref) : '-']) });
  return T;
}
