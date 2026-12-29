/* SPDX-License-Identifier: Apache-2.0 */
/**
 * tank/report.js — the calculation report of a tank as tables for reportPdf (frame/frame-pdf.js) and reportCsv (frame/frame-report.js): what was given and by whom, each course, each step with its formula, figures,
 * result, clause, page and edition, bottom, annular plates and top angle, what has to be noted, and what was not checked. It never says that a tank is right: the reviewer's line is left blank and every page asks
 * for a licensed engineer. No DOM.
 *
 *   tankTables(res, { t, date }) → [{ title, head, rows, numeric }]      res: calcTank's answer with ok
 *   opts of the next two: the same, and `tables` when they are made already (tank-report.js)
 *   tankPdf(res, opts) → { bytes, pages, missing } · tankCsv(res, opts) → text
 */
import { reportPdf } from '../frame/frame-pdf.js';
import { reportCsv } from '../frame/frame-report.js';
import { symbolic, numbers, fig } from './formulas.js';
import { PSI, isApi } from './values.js';
import { BBL } from './sizes.js';
import { windTables } from './wind-report.js';
import { quakeTables } from './quake-report.js';
import { chairTables } from './anchor-report.js';
import { openTables } from './open-words.js';
import { roofTables } from './roof-words.js';
import { thick, small, angleName, len, stress, plateName, stdName, refText, noteText, courseText, buyText, pieceText, footText, verdict, openText, rowText, inWords } from './words.js';

const K = 'gen.tank.calc.';
const clean = (rows) => rows.filter((r) => r && r[1] !== '' && r[1] !== null && r[1] !== undefined);

export function tankTables(res, { t: plain, date = '' }) {
  const t = inWords(plain, res.v.code);   // in the words of its edition
  const { v } = res, sys = v.units, k = (s, o) => t(K + s, o), ref = (r) => refText(r, v.code, t), T = [], kv = [t('aisc.rep.item'), t('aisc.rep.value')], g = v.given, none = k('not-given'), api = isApi(v.code);
  const given = (mpa) => stress(sys === 'us' ? mpa / PSI : mpa, sys), cap = (m3) => (m3 === null ? k('cap-none') : sys === 'us' ? k('cap', { v: Math.round(m3 / BBL) + ' bbl (' + m3.toFixed(1) + ' m³)' }) : k('cap', { v: m3.toFixed(1) + ' m³ (' + Math.round(m3 / BBL) + ' bbl)' }));   // i18n-ignore: units
  T.push({ title: k('rep.data'), head: kv, rows: clean([
    [k('rep.name'), v.name || none], [k('rep.std'), k('stdlong.' + v.code)], ...(api ? [[k('rep.method'), k('method.' + v.method)]] : []), [k('rep.units'), k('units.' + sys)], [k('rep.by'), g.by || none], [k('rep.doc'), g.doc || none],
    [k('rep.dia'), len(res.D, sys) + (v.diaAt === 'mid' ? '' : ' ' + k('dia.' + v.diaAt, { v: len(v.dia, sys) }))], [k('rep.high'), len(res.level.high, sys)], [k('rep.level'), len(res.level.H0, sys) + ' ' + k('level.' + v.liquid.from)], [k('rep.free'), v.liquid.from === 'top' ? '' : len(res.level.top - res.level.H0, sys)],
    [k('rep.G'), fig(v.liquid.G)], [k('rep.ca'), small(v.liquid.ca, sys)], [k('rep.E'), api && v.method === 'basic' ? k('E-none') : fig(v.E)], [k('rep.cap-top'), cap(res.capacity.top)], [k('rep.cap-level'), v.liquid.from === 'top' ? '' : cap(res.capacity.level)],
    [k('rep.steels'), v.steels.map((q) => k('steel', { name: q.name, fy: given(q.fy), fu: given(q.fu) })).join('; ')], [k('rep.stock'), v.stock.ts.map((x) => plateName(x, sys)).join('; ')], [t('aisc.rep.date'), date], [t('aisc.rep.result'), verdict(res, t)], [t('aisc.rep.reviewer'), '_'.repeat(60)],
  ]) });
  const two = res.courses.some((c) => c.St !== null && c.St !== undefined), num = (n, from = 0) => Array.from({ length: n }, (_, i) => i + from);
  T.push({ title: k('rep.loads'), numeric: [0, 1, 2, 3, ...num(two ? 2 : 1, 5)], head: [k('col.n'), k('col.h'), k('col.z'), k('col.H'), k('col.mat'), ...(two ? [k('col.Sd'), k('col.St')] : [k('col.S')]), k('col.by')],
    rows: res.courses.map((c) => [String(c.n), len(c.h, sys), len(c.z, sys), len(c.H, sys), c.mat, stress(c.Sd, sys), ...(two ? [stress(c.St, sys)] : []), c.by ? k('by-' + c.by) : k('st.unsaid')]) });
  T.push({ title: k('rep.shell'), numeric: [0, ...num(two ? 4 : 3, 1)], head: [k('col.n'), k('col.design'), ...(two ? [k('col.test')] : []), k('col.least'), k('col.need'), k('col.governs'), k('col.typed'), k('col.result'), k('col.buy')],
    rows: res.courses.map((c) => [String(c.n), thick(c.design, sys), ...(two ? [thick(c.test, sys)] : []), thick(c.least.mm, sys), thick(c.need, sys), c.governs ? k('by.' + c.governs) : '-', c.typed === null ? '-' : plateName(c.typed, sys), courseText(c, res, t), buyText(c, res, t)]) });
  const step = (n, s) => [n, k('step.' + s.id) + (s.flat ? ' ' + k('step.flat') : ''), symbolic(s), numbers(s), (s.id === 'sd' || s.id === 'st' ? stress(s.res[1], sys) : thick(s.mm, sys)), ref(s.ref)], head = [k('col.n'), k('col.what'), k('col.formula'), k('col.figures'), k('col.value'), t('aisc.col.ref')];
  T.push({ title: k('rep.steps'), numeric: [0, 4], head, rows: res.courses.flatMap((c) => [...[...c.steps, ...(c.stress ? [c.stress.d, c.stress.t0] : [])].map((s) => step(String(c.n), s)), [String(c.n), k('step.least'), '-', k('least-row', { D: len(res.D, sys), h: len(res.level.high, sys) }), thick(c.least.mm, sys), ref(c.least.ref)]]) });
  if (res.courses.some((c) => c.stress)) T.push({ title: k('rep.stress'), numeric: [0, 1, 2, 3, 4, 5, 6], head: [k('col.n'), k('col.plate'), k('col.net'), k('col.now-d'), k('col.Sd'), k('col.now-t'), k('col.St')], rows: res.courses.filter((c) => c.stress).map((c) => [String(c.n), thick(c.stress.t, sys), thick(Math.max(0, c.stress.t - c.CA), sys), stress(c.stress.d.res[1], sys), stress(c.Sd, sys), stress(c.stress.t0.res[1], sys), stress(c.St, sys)]) });

  const P = [res.bottom, res.ring].filter((p) => p.need !== null || p.asked || p.must || p.whole);
  T.push({ title: k('rep.base'), numeric: [1, 2, 3], head: [k('col.part'), k('col.least'), k('col.ca'), k('col.need'), k('col.typed'), k('col.result'), k('col.buy'), t('aisc.col.ref')], rows: P.map((p) => [k('part.' + p.id), thick(p.least, sys), small(p.CA, sys), thick(p.need, sys), p.typed === null ? '-' : plateName(p.typed, sys), pieceText(p, res, t), p.need === null ? '-' : p.plate === null ? k('buy.list', { v: thick(p.need, sys) }) : plateName(p.plate, sys), ref(p.ref)]) });
  const wide = P.flatMap((p) => p.rows.map((r) => [k('part.' + p.id), rowText(r, res, t), ref(r.ref)])); if (wide.length) T.push({ title: k('rep.wide'), head: [k('col.part'), k('col.what'), t('aisc.col.ref')], rows: wide });
  const more = [res.bottom, res.ring].flatMap((p) => p.steps.map((s) => { const r = step(k('part.' + p.id), s); return s.id === 'width' ? [...r.slice(0, 4), sys === 'us' ? s.res[1].toFixed(2) + ' in.' : s.mm.toFixed(1) + ' mm', r[5]] : r; })); for (const q of res.ring.reads || []) more.splice(Math.max(0, more.length - (res.ring.steps.some((x) => x.id === 'width') ? 1 : 0)), 0, [k('part.' + res.ring.id), k('step.read.' + q.id), k('step.read'), k('read', { t: thick(q.t, sys), S: stress(q.S, sys) }), q.v === null ? k('st.unsaid') : thick(q.v, sys), ref(res.ring.ref)]);
  if (more.length) T.push({ title: k('rep.ring-steps'), numeric: [4], head: [k('col.part'), ...head.slice(1)], rows: more });   // i18n-ignore: units
  if (res.foot) { const f = res.foot; T.push({ title: k('rep.foot'), head: kv, rows: clean([[k('foot.out'), f.typed.out === null ? '-' : small(f.typed.out, sys)], [k('foot.in'), f.typed.in === null ? '-' : small(f.typed.in, sys)], [k('foot.need'), f.need === null ? k('st.unsaid') : thick(f.need, sys) + ': ' + ref(f.ref)], [t('aisc.rep.result'), footText(f, res, t)]]) }); }
  const top = res.top; T.push({ title: k('rep.top'), head: kv, rows: clean([[k('rep.roof'), v.roof ? k('roof.' + v.roof) : none], [k('rep.angle'), top.angle ? k('angle', { size: angleName(top.angle.leg, top.angle.leg, top.angle.t, sys) }) + ' ' + ref(top.ref) : k('st.unsaid')], [k('col.typed'), top.typed ? angleName(top.typed.a, top.typed.b, top.typed.t, sys) : '-'], [t('aisc.rep.result'), pieceText(top, res, t)]]) });

  if (res.wind) T.push(...windTables(res, t, ref));
  if (res.quake) T.push(...quakeTables(res, t, ref));
  if (res.chairs) T.push(...chairTables(res, t, ref));
  if (res.openings) T.push(...openTables(res, t, ref));
  if (res.roof) T.push(...roofTables(res, t, ref));

  // what has to be known, the same thing said once
  const said = new Map(); for (const [who, list] of [['', res.notes], ...res.courses.map((c) => [c.n, c.notes]), ...[res.bottom, res.ring, top, ...(res.foot ? [res.foot] : [])].map((p) => [k('part.' + p.id), p.notes])]) for (const n of list) { const s = noteText(n, t, sys, v.code), key = s + '|' + ref(n.ref), q = said.get(key) || { who: [], s, r: ref(n.ref) }; if (who) q.who.push(who); said.set(key, q); }
  const where = (who) => { const n = who.filter((x) => typeof x === 'number'); return [n.length ? k('part.courses', { n: n.length, list: n.join(', ') }) : '', ...who.filter((x) => typeof x !== 'number')].filter(Boolean).join(', '); };
  T.push({ title: k('rep.notes'), head: [k('col.where'), t('aisc.col.note'), t('aisc.col.ref')], rows: [...said.values()].map((q) => [where(q.who), q.s, q.r]) });
  T.push({ title: k('rep.open'), head: [k('col.what'), t('aisc.col.state'), t('aisc.col.ref')], rows: res.open.map((o) => [openText(o, res, t), t('aisc.row.open'), o.clause ? ref({ clause: o.clause }) : '-']) });
  T.push({ title: k('rep.confirm'), head: ['', t('aisc.col.note')], rows: res.confirm.map((c, i) => [String(i + 1), k('cf.' + c)]) });
  return T;
}
export function tankPdf(res, o) {
  const { t } = o; return reportPdf(o.tables || tankTables(res, o), { title: t(K + 'rep.title'), sub: [res.v.name, o.date].filter(Boolean).join('   '), paper: res.v.units === 'us' ? 'letter' : 'a4', page: (n, all) => t('aisc.aid') + '   ' + t('aisc.rep.page', { n, of: all }), continued: t('aisc.rep.cont') });
}
export const tankCsv = (res, o) => reportCsv([{ title: o.t(K + 'rep.title'), head: [o.t('aisc.aid')], rows: [] }, ...(o.tables || tankTables(res, o))]);
