/* SPDX-License-Identifier: Apache-2.0 */
/**
 * tank/anchor-report.js — the tables of the calculation report that are about the anchor rods and their chairs (tank/report.js): what was given and who gave it, the sizes, each step with its formula, figures and clause, each
 * check with what is asked, and what is not worked out. Only for a tank that has them. No DOM.
 *
 *   chairTables(res, t, ref) → [{ title, head, rows, numeric }]
 */
import { len, small } from './words.js';
import { fig } from './formulas.js';
import { force } from './wind-words.js';
import { rodName, chairRef, chairWhy, chairLines, chairSizes, rowName, rowValues } from './anchor-words.js';

const K = 'gen.tank.chair.';
export function chairTables(res, t, ref) {
  const c = res.chairs, sys = res.v.units, k = (s, o) => t(K + s, o), none = t('gen.tank.calc.not-given'), kv = [t('aisc.rep.item'), t('aisc.rep.value')], g = c.given, T = [], or = (v, f) => (v === null ? none : f(v)), at = (r) => chairRef(r, ref, t);
  T.push({ title: k('rep.data'), head: kv, rows: [[k('rep.rod'), `${c.n} x ${rodName(c.d)}, ${g.grade}`], [k('rep.ca'), or(g.ca, (v) => small(v, sys))], [k('rep.by'), g.by || none], [k('rep.doc'), g.doc || none], ...(g.pull !== null ? [[k('rep.pull'), force(g.pull * 1000, sys) + ' (' + t('gen.c.tank.chairs.as.' + g.as) + ')']] : []), [k('rep.dT'), g.dT === null ? none : fig(g.dT) + ' °C'],
    [k('rep.embed'), or(g.embed, (v) => small(v, sys))], [k('rep.grout'), or(g.grout, (v) => small(v, sys))], [k('rep.end'), g.end === null ? none : t('gen.c.tank.chairs.end.' + g.end)], [k('rep.thread'), or(g.thread, (v) => small(v, sys))], [k('rep.threadIn'), or(g.threadIn, (v) => small(v, sys))], [k('rep.mat'), g.mat], [k('rep.circle'), len(c.bolt, sys)], ...chairLines(res, t).filter((q) => q[0] !== 'set').map((q) => [q[1], q[2]])] });   // i18n-ignore: unit
  T.push({ title: k('rep.sizes'), numeric: [1], head: [k('col.what'), t('aisc.rep.value'), k('col.by')], rows: chairSizes(c, t, sys).map((q) => q.slice(1)) });
  if (c.why.length) { T[0].rows.push([t('aisc.rep.result'), chairWhy(c, t).join(' ')]); return T; }
  const val = (s) => (Math.abs(s.v) < 10 ? s.v.toFixed(3) : Math.abs(s.v) < 1000 ? s.v.toFixed(1) : s.v.toFixed(0)) + (s.u ? ' ' + s.u : '');
  T.push({ title: k('rep.steps'), numeric: [3], head: [k('col.what'), t('gen.tank.calc.col.formula'), t('gen.tank.calc.col.figures'), t('gen.tank.calc.col.value'), t('aisc.col.ref')], rows: c.steps.map((s) => [k('step.' + s.id), s.f, s.n, val(s), at(s.ref)]) });
  T.push({ title: k('rep.checks'), numeric: [1, 2], head: [k('col.what'), k('col.has'), k('col.asked'), t('aisc.rep.result'), t('aisc.col.ref')], rows: c.rows.map((q) => [rowName(q, t), ...rowValues(q, sys, t), t('gen.tank.quake.' + (q.ok === null ? 'unsaid' : q.ok ? 'yes' : 'no')), at(q.ref)]) });
  T.push({ title: k('rep.notes'), head: [t('aisc.col.note'), t('aisc.col.ref')], rows: [[k('note.snug'), at(c.refs.snug)], ...(c.pulls.some((p) => p.id === 'quake') ? [[k('note.hooked'), at(c.refs.hooked)]] : []), [k('note.method'), at(c.refs.method)], [k('note.pulls'), '-']] });
  return T;
}
