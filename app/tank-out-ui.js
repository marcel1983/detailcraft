/* SPDX-License-Identifier: Apache-2.0 */
/**
 * tank-out-ui.js — what the tank's form says of the tank it would make (gen-ui.js): plates, weights and capacity, the courses in a table, the answer of the calculation with its notes, and what nobody checked.
 *
 *   tankJoint(draft, 'vj' | 'hj') → [nodes]: which joints the seams can have here, and which not
 *   tankWhy(draft) → [nodes]: what the bottom chosen in the form is, in plain words, with its clauses      tankRows(stats) → [[key of the language file, text]]          tankSaid(stats, rec) → [nodes]          tankSum(rec) → text for the list of forms
 */
import { t as tr } from './i18n.js';
import { el } from './ui-util.js';
import { lenText, weightText, weightUnit } from './dim-style.js';
import { clausesOf } from './tank-settle.js';
import { windFail, windLines, windNote, whyText, speedText, putText, windPart } from './tank/wind-words.js';
import { quakeFail, quakeLines, quakeNote, quakeWhyText, groundText, quakePart, platesText } from './tank/quake-words.js';
import { thicker } from './tank-quake-put.js';
import { chairFail, chairLines, chairSizes } from './tank/anchor-words.js';
import { openBox } from './tank-open-ui.js';
import { roofBox } from './tank-roof-ui.js';
import { thick, small, angleName, pieceText, footText, rowText, plateName, noteText, courseText, verdict, openText, stdName } from './tank/words.js';

const m3 = (v) => tr('gen.tank.out.m3', { v: (Math.round(v * 10) / 10).toFixed(1) }), kg = (v) => weightText(v) + ' ' + weightUnit();
export function tankWhy(d) {
  const kind = d['bottom.kind']; return kind === 'none' ? [] : ['why.' + kind, ...(kind !== 'disc' && d.ringOn === 'yes' && kind === 'lap' ? ['why.ring'] : [])].map((k) => el('p', { className: 'dc-note', dataset: { tankWhy: k.slice(4) } }, tr('gen.tank.' + k, clausesOf(d.code))));
}
/** What the standard says of the upright ('vj') or the level ('hj') seams, which of its joints this form makes, and which ones it does not hold and therefore does not draw. */
const SEAMS = { 'api650-13': { k: 'api', ed: '13', vj: '5.1.5.2', hj: '5.1.5.3', fv: '5.1', fh: '5.2' }, 'api650-10': { k: 'api', ed: '10', vj: '3.1.5.2', hj: '3.1.5.3', fv: '3-1', fh: '3-2' }, 'awwa-d100-21': { k: 'awwa', vj: '8.4.1', hj: '8.4.2' } };
export function tankJoint(d, j) {
  const s = SEAMS[d.code], std = s && stdName(d.code, tr); return [...(s ? [tr(`gen.tank.joint.${s.k}.${j}`, { std, clause: s[j], fig: j === 'vj' ? s.fv : s.fh })] : []), ...(j === 'hj' && s?.k === 'api' && d['hj.form'] === 'v' ? [tr('gen.tank.joint.level-v', { fig: s.fh })] : []), tr('gen.tank.joint.' + j)].map((q, i, l) => el('p', { className: 'dc-note', dataset: { tankJoint: l.length > 1 && !i ? 'std' : 'held' } }, q));
}
/** The verdict in the words of this form: the plates may be the calculation's own, and its list has another heading than the report's. */
const HERE = { 'gen.tank.calc.sum.enough': 'gen.tank.out.sum', 'gen.tank.calc.sum.open': 'gen.tank.out.sum-open' }, here = (k, o) => tr(HERE[k] || k, o);
export const tankSum = (rec) => tr('gen.sum.tank', { d: lenText(rec.dia), h: lenText(rec.courses.reduce((a, c) => a + c.h, 0)), n: rec.courses.length }) + (rec.name ? ' (' + rec.name + ')' : '');

export function tankRows(st) {
  const big = st.courses.reduce((a, c) => (c.L * c.w > a.L * a.w ? c : a)), rows = [['gen.tank.out.division', tr('gen.tank.out.division.v', { c: st.courses.length, p: st.n, n: st.plates })], ['gen.out.largest', `${lenText(big.L)} x ${lenText(big.w)}`]];
  if (st.stag !== null) rows.push(['gen.tank.out.stag', lenText(st.stag)]);
  rows.push(['gen.tank.out.cap-top', m3(st.cap.top)]); if (st.cap.level !== null) rows.push(['gen.tank.out.cap-level', tr('gen.tank.out.cap-level.v', { v: m3(st.cap.level), h: lenText(st.level), free: lenText(st.high - st.level) })]);
  const B = st.bottom, R = st.ring, angle = (q) => tr('gen.tank.out.angle.v', { n: q.n, l: lenText(q.l), kg: kg(q.kg) });
  if (B) rows.push(['gen.tank.out.bottom', B.n === 1 ? tr('gen.tank.out.bottom.one', { l: lenText(B.l), kg: kg(B.kg) }) : tr('gen.tank.out.bottom.v', { n: B.n, rows: B.rows, l: lenText(B.l), w: lenText(B.w), kg: kg(B.kg) })]);
  if (st.strip) rows.push(['gen.tank.out.strip', tr('gen.tank.out.strip.v', { n: st.strip.n, w: lenText(st.strip.w), t: lenText(st.strip.t), l: lenText(st.strip.l), kg: kg(st.strip.kg) })]);
  if (R) rows.push(['gen.tank.out.ring', tr('gen.tank.out.ring.v', { n: R.n, l: lenText(R.l), w: lenText(R.w), kg: kg(R.kg) })], ['gen.tank.out.ring-joint', lenText(R.joint)]);
  for (const k of ['top', 'rings']) if (st[k]) rows.push(['gen.tank.out.' + k, angle(st[k])]);
  return rows;
}
/** The parts beside the shell against the standard: what is made, what is asked and whether it is enough. */
function partRows(res, rec) {
  const sys = rec.units, out = [], T = res.top; if (rec.bottom) for (const p of [res.bottom, ...(res.ring.status === 'none' ? [] : [res.ring])]) out.push([p.id, plateName(p.typed, sys), thick(p.need, sys), pieceText(p, res, tr), p.status === 'enough' && !p.rows.some((r) => r.ok === false), p.rows.map((r) => rowText(r, res, tr))]);
  if (rec.bottom && res.foot) { const f = res.foot; out.push(['foot', tr('gen.tank.out.both-sides', { out: small(f.typed.out, sys), in: small(f.typed.in, sys) }), thick(f.need, sys), footText(f, res, tr), f.status === 'enough', []]); }
  if (T.typed || rec.cover) out.push(['top', T.typed ? angleName(T.typed.a, T.typed.b, T.typed.t, sys) : '-', T.angle ? tr('gen.tank.out.or-more', { size: angleName(T.angle.leg, T.angle.leg, T.angle.t, sys) }) : '-', pieceText(T, res, tr), T.status === 'enough' || T.status === 'wind', []]);
  return out;
}
/** The wind: what was given, one line for each answer, what fails and what has to be known. */
function windBox(res) {
  const w = res.wind, g = w.given, li = (l) => el('ul', { className: 'dc-msgs' }, ...l), done = new Set(['top', 'rings', 'over', 'slide', 'anchor']), more = (w.fails || []).filter((f) => !['top-none', 'top-short', 'rings-none', 'anchor', 'slide'].includes(f.code));
  return el('details', { className: 'dc-fold', open: true, dataset: { tankWind: '' } }, el('summary', {}, tr('gen.tank.wind.title', { v: speedText([g.kind, g.v, g.unit], tr) })), ...(w.why.length ? [li(w.why.map((q) => el('li', { className: 'is-warn' }, whyText(q, tr))))] : [
    el('div', { className: 'dc-tank-table' }, el('table', { className: 'dc-table' }, el('tbody', {}, ...windLines(res, tr).filter((q) => done.has(q[0])).map(([id, what, text, good]) => el('tr', { dataset: { wind: id } }, el('th', { scope: 'row' }, what), el('td', good === false ? { className: 'dc-tank-no' } : {}, text)))))),
    ...(more.length ? [li(more.map((f) => el('li', { className: 'is-warn' }, windPart(f.part, tr) + ': ' + windFail(f, res, tr))))] : []), li(w.notes.map((n) => el('li', {}, windNote(n, res, tr))))]));
}
/** The button of the wind's boxes: what it puts in the form, or why there is none. put(values): the boxes change. */
export function windButton(res, values, put) {
  const P = res?.wind?.plan; if (!P) return []; return [el('div', { className: 'dc-block', dataset: { tankWindPut: '' } }, el('p', { className: 'dc-note' }, tr('gen.tank.wind.put.' + (values ? 'text' : 'none'), { what: putText(P, tr, res.v.units) }) + (values && P.lacks ? ' ' + tr('gen.tank.wind.put.lacks') : '')), ...(values ? [el('button', { type: 'button', className: 'btn-line btn-sm-dc', dataset: { tankWindBtn: '' }, onclick: () => put(values) }, tr('gen.tank.wind.put'))] : []))];
}
/** The earthquake: the same. Of an edition whose earthquake is not built, its boxes say why and what to do. */
export const quakeWhy = (d) => (d.code === 'api650-10' ? [el('p', { className: 'dc-note', dataset: { tankQuakeOld: '' } }, tr('gen.tank.quake.why.old', { std: stdName(d.code, tr) }))] : []);
function quakeBox(res) {
  const w = res.quake, g = w.given, li = (l) => el('ul', { className: 'dc-msgs' }, ...l), more = (w.fails || []).filter((f) => ['ring', 'anchor-few'].includes(f.code));
  return el('details', { className: 'dc-fold', open: true, dataset: { tankQuake: '' } }, el('summary', {}, tr('gen.tank.quake.title', { v: groundText([g.kind, ...g.a, g.site], tr) })), ...(w.why.length ? [li(w.why.map((q) => el('li', { className: 'is-warn' }, quakeWhyText(q, tr))))] : [
    el('div', { className: 'dc-tank-table' }, el('table', { className: 'dc-table' }, el('tbody', {}, ...quakeLines(res, tr).map(([id, what, text, good]) => el('tr', { dataset: { quake: id } }, el('th', { scope: 'row' }, what), el('td', good === false ? { className: 'dc-tank-no' } : {}, text)))))),
    ...(more.length ? [li(more.map((f) => el('li', { className: 'is-warn' }, quakePart(f.part, tr) + ': ' + quakeFail(f, res, tr))))] : []), li(w.notes.map((n) => el('li', {}, quakeNote(n, res, tr))))]));
}
/** The button of the earthquake: thicker courses, or why there is none. */
export function quakeButton(res, values, put) {
  const P = res?.ok ? thicker(res) : null; if (!P) return []; return [el('div', { className: 'dc-block', dataset: { tankQuakePut: '' } }, el('p', { className: 'dc-note' }, (values ? tr('gen.tank.quake.put.text', { what: platesText(P.ts, res.v.units) }) : tr('gen.tank.quake.put.none')) + (values && P.lacks ? ' ' + tr('gen.tank.quake.put.lacks') : '')), ...(values ? [el('button', { type: 'button', className: 'btn-line btn-sm-dc', dataset: { tankQuakeBtn: '' }, onclick: () => put(values) }, tr('gen.tank.quake.put'))] : []))];
}
/** The anchors and their chairs: how many and where, what they hold, the sizes, and what does not comply. */
function chairBox(res) {
  const c = res.chairs, row = (id, cells, bad = false) => el('tr', { dataset: { chair: id } }, el('th', { scope: 'row' }, cells[0]), ...cells.slice(1).map((v) => el('td', bad ? { className: 'dc-tank-no' } : {}, v))), table = (rows) => el('div', { className: 'dc-tank-table' }, el('table', { className: 'dc-table' }, el('tbody', {}, ...rows)));
  return el('details', { className: 'dc-fold', open: true, dataset: { tankChairs: '' } }, el('summary', {}, tr('gen.tank.chair.title', { n: c.n })), table(chairLines(res, tr).map(([id, what, text, good]) => row(id, [what, text], good === false))),
    ...(c.fails.length ? [el('ul', { className: 'dc-msgs' }, ...c.fails.map((q) => el('li', { className: 'is-warn' }, chairFail(q, res, tr))))] : []), table(chairSizes(c, tr, res.v.units).map(([id, ...cells]) => row(id, cells))));
}
/** The button that puts anchors and chairs in the form of a tank that needs them and has none. */
export function chairButton(res, values, put) { return values ? [el('div', { className: 'dc-block', dataset: { tankChairPut: '' } }, el('p', { className: 'dc-note' }, tr('gen.tank.chair.put.text')), el('button', { type: 'button', className: 'btn-line btn-sm-dc', dataset: { tankChairBtn: '' }, onclick: () => put(values) }, tr('gen.tank.chair.put')))] : []; }
/** Which of the parts beside the shell nobody checked. */
const open = (rec, res) => { const top = rec.top || rec.rings || rec.cover; return !rec.bottom && !top ? ['open-parts'] : [...(rec.bottom ? [] : ['open-bottom']), ...(rec.cover && res.top.typed ? [] : ['open-top']), ...(top && (!res.wind || res.open.some((o) => o.id === 'wind-top' || o.id === 'wind-shell')) ? ['open-ring'] : [])]; };
export function tankSaid(st, rec) {
  const res = st.calc, sys = rec.units, cell = (v, cls = '') => el('td', cls ? { className: cls } : {}, v), head = (k) => el('th', { scope: 'col' }, tr('gen.tank.out.' + k)), p = (text, cls = '') => el('p', { className: ('dc-note ' + cls).trim() }, text), out = [];
  const cols = ['course', 'height', 'plate', 'weight', ...(res ? ['needed', 'governs', 'result'] : [])];
  out.push(el('div', { className: 'dc-tank-table' }, el('table', { className: 'dc-table', dataset: { tankCourses: '' } }, el('thead', {}, el('tr', {}, ...cols.map(head))), el('tbody', {}, ...st.courses.map((c, i) => {
    const q = res?.courses[i], good = q && q.status === 'enough'; return el('tr', { dataset: { course: i + 1 } }, cell(String(i + 1)), cell(lenText(rec.courses[i].h)), cell(plateName(c.t, sys) + (c.by === 'calc' ? ' ' + tr('gen.tank.out.taken') : '')), cell(kg(c.kg)),
      ...(q ? [cell(thick(q.need, sys)), cell(q.governs ? tr('gen.tank.calc.by.' + q.governs) : '-'), cell((good ? tr('gen.tank.out.enough') : courseText(q, res, tr)) + (q.status === 'unsaid' ? ': ' + tr('gen.tank.out.see') : ''), good ? '' : 'dc-tank-no')] : [])); }).reverse()))));   // the top course first, as it stands
  if (st.open?.length) out.push(openBox(st.open, sys)); if (st.roof) out.push(roofBox(st.roof, rec));
  if (!res) { out.push(p(tr('gen.tank.out.none'), 'is-warn')); if (st.chairs) out.push(chairBox({ v: rec, chairs: st.chairs })); return out; }
  const more = partRows(res, rec); if (more.length) out.push(el('div', { className: 'dc-tank-table' }, el('table', { className: 'dc-table', dataset: { tankParts: '' } }, el('thead', {}, el('tr', {}, ...['part', 'made', 'needed', 'result'].map(head))), el('tbody', {}, ...more.map(([id, made, need, text, good, wide]) => el('tr', { dataset: { part: id } }, cell(tr('gen.tank.calc.part.' + id)), cell(made), cell(need), el('td', good ? {} : { className: 'dc-tank-no' }, text, ...wide.map((w) => el('div', {}, w)))))))));
  out.push(p(stdName(res.v.code, tr)), p(verdict({ ...res, summary: { ...res.summary, pieces: false, baseOpen: false, wind: false, quake: false, chairs: false, openings: false, roof: false } }, here), res.summary.short.length || res.summary.unsaid.length ? 'is-warn' : ''));
  const said = [...new Set([...res.notes.map((n) => noteText(n, tr, sys, res.v.code)), ...res.courses.flatMap((c) => c.notes.map((n) => tr('gen.tank.out.of', { n: c.n, text: noteText(n, tr, sys, res.v.code) }))), ...(rec.bottom || rec.top || rec.rings || rec.cover ? [...(rec.bottom ? [res.bottom, res.ring, res.foot].filter(Boolean) : []), ...(rec.top || rec.rings || rec.cover ? [res.top] : [])].flatMap((q) => q.notes.map((n) => tr('gen.tank.calc.part.' + q.id) + ': ' + noteText(n, tr, sys, res.v.code))) : [])])]; if (said.length) out.push(el('ul', { className: 'dc-msgs' }, ...said.slice(0, 40).map((s) => el('li', {}, s))));
  if (res.wind) out.push(windBox(res)); if (res.quake) out.push(quakeBox(res)); if (res.chairs) out.push(chairBox(res));
  out.push(el('details', { className: 'dc-fold', open: true }, el('summary', {}, tr('gen.tank.out.open')), el('ul', { className: 'dc-msgs' }, ...open(rec, res).map((k) => el('li', {}, tr('gen.tank.out.' + k))), ...res.open.map((o) => el('li', {}, openText(o, res, tr)))))); return out;
}
