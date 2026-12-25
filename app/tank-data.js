/* SPDX-License-Identifier: Apache-2.0 */
/**
 * tank-data.js — what the general sheet of a tank (gen-tank-sheet.js) says in words and figures: taken from its record, from what buildGen counted and from the calculation (tank/calc.js, in the words of tank/words.js).
 * Nothing is worked out here. No DOM.
 *   failsOf(rec, res, t) → [[what, why]]      res: calcTank's answer
 *   wordsOf(rec, r) → { data [[what, value]], courses { heads, rows, note }, weights [[what, kg, sum]], notes [sentence], open [what nobody checked] }        r: buildGen's answer
 */
import { t } from './i18n.js';
import { lenText, sizeText, weightText } from './dim-style.js';
import { thick, small, stress, stdName, verdict, openText, courseText, pieceText, footText, rowText, inWords } from './tank/words.js';
import { fig } from './tank/formulas.js';
import { isApi } from './tank/values.js';

const W = (k, o) => t('sheet.gen.tank.' + k, o), C = (k, o) => t('gen.tank.calc.' + k, o);
const m3 = (v) => (v === null || v === undefined ? '-' : W('m3', { v: (Math.round(v * 10) / 10).toFixed(1), bbl: Math.round(v / 0.158987294928) }));

/** The verdict on the courses when a plate may be the calculation's own, and not one that somebody typed. */
export const TAKEN = { 'gen.tank.calc.sum.enough': 'gen.tank.out.sum' };
/** What does not comply, piece by piece. */
export function failsOf(rec, res, say) {
  const w = inWords(say, rec.code), P = [...(rec.bottom ? [res.bottom, res.ring] : []), ...(rec.top || rec.cover ? [res.top] : [])], part = (p) => say('gen.tank.calc.part.' + p.id), out = res.courses.filter((c) => c.fails?.length).map((c) => [say('gen.tank.calc.part.courses', { n: 1, list: String(c.n) }), courseText(c, res, say)]);
  for (const p of P) { if (p.status === 'short') out.push([part(p), pieceText(p, res, w)]); for (const q of p.rows || []) if (q.ok === false) out.push([part(p), rowText(q, res, w)]); }
  if (rec.bottom && res.foot && !['enough', 'unsaid'].includes(res.foot.status)) out.push([part(res.foot), footText(res.foot, res, w)]); return out;
}

export function wordsOf(rec, r) {
  const st = r.stats, res = st.calc, sys = rec.units, L = rec.liquid, none = C('not-given'), g = rec.given, w = inWords(t, rec.code), rows = [];
  const add = (k, v) => { if (v !== null && v !== undefined && v !== '') rows.push([W('d.' + k), v]); };
  if (rec.size) add('size', rec.size.replace(/^api12d-10:/, 'API 12D, '));   // i18n-ignore: a standard
  add('std', rec.code === 'none' ? W('d.no-std') : stdName(rec.code, t)); if (isApi(rec.code)) add('method', w('gen.tank.calc.method.' + rec.method)); add('by', g.by || none); add('doc', g.doc || none);
  add('dia', lenText(rec.dia) + ' ' + W('at.' + rec.diaAt)); add('inside', lenText(Math.round((st.D - st.courses[0].t) * 10) / 10)); add('high', lenText(st.high)); add('level', L.from === 'top' ? W('d.level.top') : st.level === null || st.level === undefined ? none : W('d.level.v', { h: lenText(st.level), free: lenText(st.high - st.level) }));
  add('G', L.G === null ? none : fig(L.G)); add('ca', L.ca === null ? none : small(L.ca, sys)); add('cap-top', m3(st.cap.top)); if (st.cap.level !== null && st.level < st.high) add('cap-level', m3(st.cap.level));
  add('loads', W('loads.none')); if (rec.cover) add('roof', W('cover.' + rec.cover)); add('ship', W('ship.' + rec.ship));

  const q = res?.courses, two = q?.some((c) => c.St !== null && c.St !== undefined), taken = st.courses.some((c) => c.by === 'calc');
  const heads = ['n', 'height', 'plate', 'steel', ...(q ? ['design', ...(two ? ['test'] : []), 'least', 'need', 'Sd', ...(two ? ['St'] : [])] : []), 'kg'].map((k) => W('col.' + k)); const bare = (s) => String(s).replace(/ (mm|in\.|MPa|psi)$/, '');
  const table = st.courses.map((c, i) => [String(i + 1), lenText(rec.courses[i].h), sizeText(c.t) + (c.by === 'calc' ? ' *' : ''), rec.courses[i].mat, ...(q ? [bare(thick(q[i].design, sys)), ...(two ? [bare(thick(q[i].test, sys))] : []), bare(thick(q[i].least.mm, sys)), bare(thick(q[i].need, sys)), bare(stress(q[i].Sd, sys)), ...(two ? [bare(stress(q[i].St, sys))] : [])] : []), weightText(c.kg)]);
  const note = [q ? W('courses.units', { t: sys === 'us' ? 'in.' : 'mm', s: sys === 'us' ? 'psi' : 'MPa' }) : W('courses.none'), taken ? W('courses.taken') : ''].filter(Boolean).join(' ');   // i18n-ignore: units

  const shell = st.courses.reduce((a, c) => a + c.kg, 0), weights = [[W('w.shell', { n: st.plates }), shell]], piece = (k, p) => { if (p) weights.push([W('w.' + k, { n: p.n }), p.kg]); };
  piece('bottom', st.bottom); piece('ring', st.ring); piece('strip', st.strip); piece('top', st.top); piece('rings', st.rings); weights.push([W('w.total'), weights.reduce((a, x) => a + x[1], 0), true]);

  const bad = res ? failsOf(rec, res, t).map(([who, s]) => who + ': ' + s.replace(/\.$/, '') + '.') : [];
  const HERE = { ...TAKEN, 'gen.tank.calc.sum.open': 'gen.tank.out.sum-open' }, sums = { ...res, summary: { ...res?.summary, pieces: false, baseOpen: false } };   // as the form says it: what fails follows here
  const notes = res ? [verdict(sums, (k, o) => t(HERE[k] || k, o)), ...bad, W('note.report')] : [W('note.none')];
  return { data: rows, courses: { heads, rows: table, note }, weights, notes, open: res ? res.open.map((o) => openText(o, res, t)) : [W('open.all')] };
}
