/* SPDX-License-Identifier: Apache-2.0 */
/**
 * tank-out-ui.js — what the tank's form says of the tank it would make (gen-ui.js): plates, weights and capacity, the courses in a table, the answer of the calculation with its notes, and what nobody checked.
 *
 *   tankRows(stats) → [[key of the language file, text]]          tankSaid(stats, rec) → [nodes]          tankSum(rec) → text for the list of forms
 */
import { t as tr } from './i18n.js';
import { el } from './ui-util.js';
import { lenText, weightText, weightUnit } from './dim-style.js';
import { thick, plateName, noteText, courseText, verdict, openText, stdName } from './tank/words.js';

const m3 = (v) => tr('gen.tank.out.m3', { v: (Math.round(v * 10) / 10).toFixed(1) }), kg = (v) => weightText(v) + ' ' + weightUnit();
/** The verdict in the words of this form: the plates may be the calculation's own, and its list has another heading than the report's. */
const HERE = { 'gen.tank.calc.sum.enough': 'gen.tank.out.sum', 'gen.tank.calc.sum.open': 'gen.tank.out.sum-open' }, here = (k, o) => tr(HERE[k] || k, o);
export const tankSum = (rec) => tr('gen.sum.tank', { d: lenText(rec.dia), h: lenText(rec.courses.reduce((a, c) => a + c.h, 0)), n: rec.courses.length }) + (rec.name ? ' (' + rec.name + ')' : '');

export function tankRows(st) {
  const big = st.courses.reduce((a, c) => (c.L * c.w > a.L * a.w ? c : a)), rows = [['gen.tank.out.division', tr('gen.tank.out.division.v', { c: st.courses.length, p: st.n, n: st.plates })], ['gen.out.largest', `${lenText(big.L)} x ${lenText(big.w)}`]];
  if (st.stag !== null) rows.push(['gen.tank.out.stag', lenText(st.stag)]);
  rows.push(['gen.tank.out.cap-top', m3(st.cap.top)]); if (st.cap.level !== null) rows.push(['gen.tank.out.cap-level', tr('gen.tank.out.cap-level.v', { v: m3(st.cap.level), h: lenText(st.level), free: lenText(st.high - st.level) })]);
  return rows;
}
export function tankSaid(st, rec) {
  const res = st.calc, sys = rec.units, cell = (v, cls = '') => el('td', cls ? { className: cls } : {}, v), head = (k) => el('th', { scope: 'col' }, tr('gen.tank.out.' + k)), p = (text, cls = '') => el('p', { className: ('dc-note ' + cls).trim() }, text), out = [];
  const cols = ['course', 'height', 'plate', 'weight', ...(res ? ['needed', 'governs', 'result'] : [])];
  out.push(el('div', { className: 'dc-tank-table' }, el('table', { className: 'dc-table', dataset: { tankCourses: '' } }, el('thead', {}, el('tr', {}, ...cols.map(head))), el('tbody', {}, ...st.courses.map((c, i) => {
    const q = res?.courses[i], good = q && q.status === 'enough'; return el('tr', { dataset: { course: i + 1 } }, cell(String(i + 1)), cell(lenText(rec.courses[i].h)), cell(plateName(c.t, sys) + (c.by === 'calc' ? ' ' + tr('gen.tank.out.taken') : '')), cell(kg(c.kg)),
      ...(q ? [cell(thick(q.need, sys)), cell(q.governs ? tr('gen.tank.calc.by.' + q.governs) : '-'), cell((good ? tr('gen.tank.out.enough') : courseText(q, res, tr)) + (q.status === 'unsaid' ? ': ' + tr('gen.tank.out.see') : ''), good ? '' : 'dc-tank-no')] : [])); }).reverse()))));   // the top course first, as it stands
  if (!res) { out.push(p(tr('gen.tank.out.none'), 'is-warn')); return out; }
  out.push(p(stdName(res.v.code, tr)), p(verdict({ ...res, summary: { ...res.summary, pieces: false, baseOpen: false } }, here), res.summary.short.length || res.summary.unsaid.length ? 'is-warn' : ''));
  const said = [...new Set([...res.notes.map((n) => noteText(n, tr, sys)), ...res.courses.flatMap((c) => c.notes.map((n) => tr('gen.tank.out.of', { n: c.n, text: noteText(n, tr, sys) })))])]; if (said.length) out.push(el('ul', { className: 'dc-msgs' }, ...said.slice(0, 40).map((s) => el('li', {}, s))));
  out.push(el('details', { className: 'dc-fold', open: true }, el('summary', {}, tr('gen.tank.out.open')), el('ul', { className: 'dc-msgs' }, el('li', {}, tr('gen.tank.out.open-parts')), ...res.open.map((o) => el('li', {}, openText(o, res, tr)))))); return out;
}
