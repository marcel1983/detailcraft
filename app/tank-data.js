/* SPDX-License-Identifier: Apache-2.0 */
/**
 * tank-data.js — what the general sheet of a tank (gen-tank-sheet.js) says in words and figures: taken from its record, from what buildGen counted and from the calculation (tank/calc.js, in the words of tank/words.js).
 * Nothing is worked out here. No DOM.
 *   failsOf(rec, r, t) → [[what, why]]      r: buildGen's answer: what its calculation found short, and what the form found against a clause of the standard in the way the plates are laid out and joined
 *   toldAs(p) → true when a problem of the form is in that list
 *   wordsOf(rec, r) → { data [[what, value]], courses { heads, rows, note }, weights [[what, kg, sum]], notes [sentence], open [what nobody checked] }
 */
import { t } from './i18n.js';
import { lenText, sizeText, weightText } from './dim-style.js';
import { thick, small, stress, stdName, verdict, noteText, openText, courseText, pieceText, footText, rowText, inWords } from './tank/words.js';
import { fig } from './tank/formulas.js';
import { isApi } from './tank/values.js';
import { windFail, windPart, windLines, speedText } from './tank/wind-words.js';
import { quakeFail, quakePart, quakeLines, groundText, groupText } from './tank/quake-words.js';
import { chairFail, chairLines } from './tank/anchor-words.js';
import { openFails, openLeft } from './tank/open-words.js';
import { roofFails, roofLeft, roofLines, roofOpen, weightText as roofWeights } from './tank/roof-words.js';

const W = (k, o) => t('sheet.gen.tank.' + k, o), C = (k, o) => t('gen.tank.calc.' + k, o);
const m3 = (v) => (v === null || v === undefined ? '-' : W('m3', { v: (Math.round(v * 10) / 10).toFixed(1), bbl: Math.round(v / 0.158987294928) }));

/** The verdict on the courses when a plate may be the calculation's own, and not one that somebody typed. */
export const TAKEN = { 'gen.tank.calc.sum.enough': 'gen.tank.out.sum' };
/** What does not comply, piece by piece. Chairs and openings are looked at also where nothing was calculated. */
export function failsOf(rec, r, say) {
  const res = r.stats?.calc, chairs = (res?.chairs || r.stats?.chairs)?.fails || [], out = [...(res ? shortOf(rec, res, say) : []), ...chairs.map((q) => [say('gen.tank.chair.part'), chairFail(q, { v: rec }, say)]), ...openFails(r.stats?.open || [], rec.units, say, { form: false }), ...(r.stats?.roof ? roofFails(r.stats.roof, rec.units, say) : [])], had = new Set(out.map(([, why]) => bare(why))), put = (part, why) => { if (!out.some((q) => q[0] === part && bare(q[1]) === bare(why))) out.push([part, why]); };
  if (res) for (const [list, n] of byText(res, say, (n) => UNLESS.has(n.code))) put(list, n);
  for (const p of r.problems) { if (p.code === 'tank-piece') { if (!had.has(bare(p.fills.why))) put(first(p.fills.part), p.fills.why + '.'); } else if (AGAINST[p.code]) put(say(AGAINST[p.code]), say('gen.prob.' + p.code, p.fills)); }
  return out;
}
/** What the form checks beside the thicknesses that a clause asks, and the part it is about. The rest of what the form says is advice, or stops it. */
const AGAINST = { 'tank-stag': 'gen.tank.rep.part.seams', 'tank-ring-seam': 'gen.tank.rep.part.angles', ...Object.fromEntries(['three', 'lap-rim', 'seam-turn', 'seam-end', 'base-narrow', 'square-gap'].map((k) => ['tank-' + k, 'gen.tank.calc.part.bottom'])) };
/** Notes of a course that are a rule not kept, unless the buyer agrees to it. */
const UNLESS = new Set(['narrow']);
export const toldAs = (p) => p.code === 'tank-piece' || !!AGAINST[p.code];
const bare = (s) => String(s).replace(/\.$/, ''), first = (s) => s.charAt(0).toUpperCase() + s.slice(1);
/** The notes of the courses, each once with the courses it is about: [['Courses 2, 3', text]]. */
function byText(res, say, on) {
  const by = new Map(); for (const c of res.courses) for (const n of c.notes) if (on(n)) { const s = noteText(n, say, res.v.units, res.v.code), l = by.get(s) || by.set(s, []).get(s); if (!l.includes(c.n)) l.push(c.n); }
  return [...by].map(([s, l]) => [say('gen.tank.calc.part.courses', { n: l.length, list: l.join(', ') }), s]);
}
function shortOf(rec, res, say) {
  const w = inWords(say, rec.code), P = [...(rec.bottom ? [res.bottom, res.ring] : []), ...(rec.top || rec.cover ? [res.top] : [])], part = (p) => say('gen.tank.calc.part.' + p.id), out = res.courses.filter((c) => c.fails?.length).map((c) => [say('gen.tank.calc.part.courses', { n: 1, list: String(c.n) }), courseText(c, res, say)]);
  for (const p of P) { if (p.status === 'short') out.push([part(p), pieceText(p, res, w)]); for (const q of p.rows || []) if (q.ok === false) out.push([part(p), rowText(q, res, w)]); }
  if (rec.bottom && res.foot && !['enough', 'unsaid'].includes(res.foot.status)) out.push([part(res.foot), footText(res.foot, res, w)]);
  for (const f of res.wind?.fails || []) out.push([windPart(f.part, say), windFail(f, res, say)]); for (const f of res.quake?.fails || []) out.push([quakePart(f.part, say), quakeFail(f, res, say)]); return out;
}

export function wordsOf(rec, r) {
  const st = r.stats, res = st.calc, sys = rec.units, L = rec.liquid, none = C('not-given'), g = rec.given, w = inWords(t, rec.code), rows = [];
  const add = (k, v) => { if (v !== null && v !== undefined && v !== '') rows.push([W('d.' + k), v]); };
  if (rec.size) add('size', rec.size.replace(/^api12d-10:/, 'API 12D, '));   // i18n-ignore: a standard
  add('std', rec.code === 'none' ? W('d.no-std') : stdName(rec.code, t)); if (isApi(rec.code)) add('method', w('gen.tank.calc.method.' + rec.method)); add('by', g.by || none); add('doc', g.doc || none);
  add('dia', lenText(rec.dia) + ' ' + W('at.' + rec.diaAt)); add('inside', lenText(Math.round((st.D - st.courses[0].t) * 10) / 10)); add('high', lenText(st.high)); add('level', L.from === 'top' ? W('d.level.top') : st.level === null || st.level === undefined ? none : W('d.level.v', { h: lenText(st.level), free: lenText(st.high - st.level) }));
  add('G', L.G === null ? none : fig(L.G)); add('ca', L.ca === null ? none : small(L.ca, sys)); add('cap-top', m3(st.cap.top)); if (st.cap.level !== null && st.level < st.high) add('cap-level', m3(st.cap.level));
  if (res?.wind) { const q = res.wind.given; add('wind', speedText([q.kind, q.v, q.unit], t) + (res.wind.why.length ? ': ' + t('gen.tank.wind.unsaid') : '')); add('wind-by', [q.by || none, q.doc].filter(Boolean).join('; ')); for (const [id, , text, good] of windLines(res, t)) if (good !== false) add('wind-' + id, text); }
  if (res?.quake) { const q = res.quake.given; add('quake', groundText([q.kind, ...q.a, q.site], t) + (res.quake.why.length ? ': ' + t('gen.tank.quake.unsaid') : '')); add('quake-group', groupText(q.group, t)); add('quake-by', [q.by || none, q.doc].filter(Boolean).join('; ')); for (const [id, , text, good] of quakeLines(res, t)) if (good !== false) add('quake-' + id, text); }
  if (res?.chairs) { for (const [id, , text, good] of chairLines(res, t)) if (good !== false) add('chair-' + id, text); add('chair-by', [rec.chairs.by || none, rec.chairs.doc].filter(Boolean).join('; ')); }
  add('loads', W('loads.' + (res?.wind ? (res.quake ? 'both' : 'wind') : res?.quake ? 'quake' : 'none') + (st.roof && rec.roof.loads ? '-roof' : ''))); if (rec.cover) add('roof', W('cover.' + (st.roof ? (st.roof.frame ? 'made' : 'plates') : rec.cover))); if (st.roof) for (const [id, , text] of roofLines(st.roof, rec, t)) add('roof-' + id, text); add('ship', W('ship.' + rec.ship));

  const q = res?.courses, two = q?.some((c) => c.St !== null && c.St !== undefined), taken = st.courses.some((c) => c.by === 'calc');
  const heads = ['n', 'height', 'plate', 'steel', ...(q ? ['design', ...(two ? ['test'] : []), 'least', 'need', 'Sd', ...(two ? ['St'] : [])] : []), 'kg'].map((k) => W('col.' + k)); const plain = (s) => String(s).replace(/ (mm|in\.|MPa|psi)$/, '');
  const table = st.courses.map((c, i) => [String(i + 1), lenText(rec.courses[i].h), (q ? plain(thick(c.t, sys)) : sizeText(c.t)) + (c.by === 'calc' ? ' *' : ''), rec.courses[i].mat, ...(q ? [plain(thick(q[i].design, sys)), ...(two ? [plain(thick(q[i].test, sys))] : []), plain(thick(q[i].least.mm, sys)), plain(thick(q[i].need, sys)), plain(stress(q[i].Sd, sys)), ...(two ? [plain(stress(q[i].St, sys))] : [])] : []), weightText(c.kg)]);
  const note = [q ? W('courses.units', { t: sys === 'us' ? 'in.' : 'mm', s: sys === 'us' ? 'psi' : 'MPa' }) : W('courses.none'), taken ? W('courses.taken') : ''].filter(Boolean).join(' ');   // i18n-ignore: units

  const shell = st.courses.reduce((a, c) => a + c.kg, 0), weights = [[W('w.shell', { n: st.plates }), shell]], piece = (k, p) => { if (p) weights.push([W('w.' + k, { n: p.n }), p.kg]); };
  piece('bottom', st.bottom); piece('ring', st.ring); piece('strip', st.strip); piece('top', st.top); piece('rings', st.rings); if (st.chairs) weights.push([W('w.chairs', { n: st.chairs.n }), st.chairs.kg]); if (st.open?.length) weights.push([W('w.open', { n: st.open.length }), st.open.reduce((a, q) => a + q.kg, 0)]); if (st.roof) weights.push([W('w.roof', { n: st.roof.plates }), st.roof.kg + st.roof.kgCap]); if (st.roof?.frame) weights.push([W('w.frame'), st.roof.frame.kg]); weights.push([W('w.total'), weights.reduce((a, x) => a + x[1], 0), true]);

  const bad = failsOf(rec, r, t).map(([who, s]) => who + ': ' + bare(s) + '.'), courseNotes = res ? byText(res, t, (n) => !UNLESS.has(n.code)).map(([who, s]) => who + ': ' + s) : [];   // such as the inch plate that the buyer has to approve
  const HERE = { ...TAKEN, 'gen.tank.calc.sum.open': 'gen.tank.out.sum-open' }, sums = { ...res, summary: { ...res?.summary, pieces: false, baseOpen: false, wind: false, quake: false, chairs: false, openings: false, roof: false } };   // as the form says it: what fails follows here
  const roofSaid = st.roof ? [...roofOpen(st.roof, sys, t), roofWeights(st.roof, rec, t)].filter(Boolean) : [];
  const notes = res ? [verdict(sums, (k, o) => t(HERE[k] || k, o)), ...bad, ...roofSaid, ...courseNotes, W('note.report')] : [W('note.none'), ...bad, ...roofSaid];
  return { data: rows, courses: { heads, rows: table, note }, weights, notes, open: res ? res.open.map((o) => openText(o, res, t)) : [W('open.all'), ...openLeft(st.open || []).filter(() => st.open?.length).map((o) => openText(o, res, t)), ...(st.roof ? roofLeft(st.roof).map((o) => openText(o, res, t)) : [])] };
}
