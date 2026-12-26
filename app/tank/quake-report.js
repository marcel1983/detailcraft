/* SPDX-License-Identifier: Apache-2.0 */
/**
 * tank/quake-report.js — the tables of the calculation report that are about an earthquake (tank/report.js): what was given and who gave it, each step with its formula, figures, clause and page, every course in compression and round the shell,
 * what the anchors have to hold, what the foundation gets, and what has to be known. Only for a tank an earthquake was given to. No DOM.
 *
 *   quakeTables(res, t, ref) → [{ title, head, rows, numeric }]      t: in the words of the edition; ref(r) → text of a clause
 */
import { len, small, stress } from './words.js';
import { fig } from './formulas.js';
import { force, moment } from './wind-words.js';
import { groundText, groupText, quakeWhyText, quakeNote, quakeLines } from './quake-words.js';

const K = 'gen.tank.quake.';
/** What the chair has to hold: with the rods known, no more than what makes them yield. */
const chairOf = (res, A) => (res.chairs && !res.chairs.why.length && res.v.code === 'api650-13' ? Math.min(A.chair, res.chairs.yields) : A.chair);
export function quakeTables(res, t, ref) {
  const w = res.quake, g = w.given, sys = res.v.units, k = (s, o) => t(K + s, o), none = t('gen.tank.calc.not-given'), kv = [t('aisc.rep.item'), t('aisc.rep.value')], T = [], kg = (v) => (v === null || v === undefined ? none : fig(v) + ' kg'), roofed = ['supported', 'self'].includes(res.v.roof), api = g.kind !== 'awwa-map';   // i18n-ignore: unit
  T.push({ title: k('rep.data'), head: kv, rows: [[k('rep.ground'), groundText([g.kind, ...g.a, g.site], t)], ...(g.kind === 'api-peak' ? [[k('rep.q'), g.q === null ? none : fig(g.q)]] : []), [k('rep.group'), groupText(g.group, t)], [k('rep.by'), g.by || none], [k('rep.doc'), g.doc || none], ...(api ? [[k('rep.vert'), t('gen.c.tank.quake.vert.' + g.vert)]] : []),
    ...(roofed ? [[k('rep.roof'), kg(g.roof)], ...(res.v.roof === 'supported' ? [[k('rep.rest'), kg(g.rest)]] : []), ...(api ? [[k('rep.snow'), kg(g.snow)], [k('rep.rise'), g.rise === null ? none : small(g.rise, sys)]] : [])] : []), [k('rep.anch'), t('gen.c.tank.quake.anch.' + g.anch)], ...w.why.map((q) => [t('aisc.rep.result'), quakeWhyText(q, t)]), ...quakeLines(res, t).map((q) => [q[1], q[2]])] });
  if (w.why.length) return T;
  const val = (s) => (Math.abs(s.v) < 10 ? s.v.toFixed(3) : Math.abs(s.v) < 1000 ? s.v.toFixed(2) : s.v.toFixed(0)) + (s.u ? ' ' + s.u : '');
  T.push({ title: k('rep.steps'), numeric: [3], head: [k('col.what'), t('gen.tank.calc.col.formula'), t('gen.tank.calc.col.figures'), t('gen.tank.calc.col.value'), t('aisc.col.ref')], rows: w.steps.map((s) => [k('step.' + s.id), s.f, s.n, val(s), ref(s.ref)]) });
  if (!w.free) {
    const W = w.W, yes = (q) => k(q === null ? 'unsaid' : q ? 'yes' : 'no'), B = w.base, A = w.anchors;
    T.push({ title: k('rep.weights'), numeric: [1], head: kv, rows: [['shell', W.shell], ['bare', W.bare], ...(W.floor ? [['floor', W.floor]] : []), ...(roofed ? [['roof', W.roof], ['held', W.held]] : []), ['wp', W.wp], ['wi', W.wi], ['wc', W.wc]].map(([id, v]) => [k('w.' + id), force(v, sys)]) });
    T.push({ title: k('rep.courses'), numeric: [0, 1, 2, 4, 5], head: [t('gen.tank.calc.col.n'), k('col.comp'), k('col.most'), t('aisc.rep.result'), k('col.hoop'), k('col.most'), t('aisc.rep.result')], rows: w.courses.map((c) => [String(c.n), stress(c.comp.s, sys), stress(c.comp.most, sys), yes(c.comp.ok), stress(c.hoop.s, sys), stress(c.hoop.most, sys), yes(c.hoop.ok)]) });
    if (A) T.push({ title: k('rep.anchors'), head: kv, rows: [[k('a.n'), String(A.n)], [k('a.need'), String(A.need)], [k('a.apart'), len(A.apart, sys)], [k('a.U'), force(A.U, sys)], [k('a.each'), force(A.each, sys)], [k('a.chair'), force(chairOf(res, A), sys) + '; ' + ref(w.ref.chair)], [t('aisc.col.ref'), ref(w.ref.anchor)]] });
    T.push({ title: k('rep.found'), head: kv, rows: [[k('f.V'), force(B.V, sys)], [k('f.M'), moment(B.M, sys)], [k('f.slab'), moment(B.slab, sys)]] });
  }
  if (w.notes.length) T.push({ title: k('rep.notes'), head: [t('aisc.col.note'), t('aisc.col.ref')], rows: w.notes.map((n) => [quakeNote(n, res, t), n.ref ? ref(n.ref) : '-']) });
  return T;
}
