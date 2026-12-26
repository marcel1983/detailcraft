/* SPDX-License-Identifier: Apache-2.0 */
/**
 * tank-report.js — the calculation report of a tank of the model or of its form: the tables of tank/report.js, and with them where the figures come from, what fails, every load with who gave it (the ones nobody
 * gave too), the plates the program proposed, what the form warned of and how many pieces were changed by hand. No DOM.
 *   reportOf({ rec, r, id, made, hand }, { t, date }) → { tables, pdf() → { bytes, pages, missing }, csv() → text }, or { why: [sentence] } when there is no calculation to report
 *     r: buildGen's answer for rec      id: 'z1' or null      made: is this what the model has      hand: how many of its pieces or welds are not as the form made them
 */
import { tankTables, tankPdf, tankCsv } from './tank/report.js';
import { small, len, inWords, verdict } from './tank/words.js';
import { fig } from './tank/formulas.js';
import { failsOf, toldAs, TAKEN } from './tank-data.js';
import { speedText } from './tank/wind-words.js';
import { groundText } from './tank/quake-words.js';

const K = 'gen.tank.calc.', TOLD = new Set(['tank-short', 'tank-unsaid', 'tank-uncalc', 'tank-wind-bad', 'tank-wind-lack', 'tank-quake-bad', 'tank-quake-lack', 'tank-chair-bad', 'tank-opening-bad']);   // the tables say these by themselves
/** What nobody gave to the calculation: the load, and by which entry of "Not checked" it is known. */
const LOADS = [['wind', 'wind-shell'], ['quake', 'quake'], ['press', 'press'], ['roof', 'roof'], ['pipe', 'pipe']];

export function reportOf({ rec, r, id = null, made = false, hand = 0 }, { t, date = '' }) {
  const st = r?.stats, res = st?.calc; if (!res?.ok) return { why: rec.code === 'none' ? [t('gen.tank.rep.no-std')] : st?.why?.length ? st.why : [t('gen.tank.rep.none')] };
  const w = inWords(t, rec.code), k = (s, o) => t('gen.tank.rep.' + s, o), sys = rec.units, none = t(K + 'not-given'), g = rec.given, T = tankTables(res, { t, date }), of = (s) => T.findIndex((q) => q.title === w(K + s));
  if (st.courses.some((c) => c.by === 'calc')) { const q = T[0].rows.find((x) => x[0] === t('aisc.rep.result')); if (q) q[1] = verdict(res, (a, o) => w(TAKEN[a] || a, o)); }
  T[0].rows.splice(1, 0, [k('from'), id && made ? k('from.model', { id: 'TK-' + id.slice(1) }) : k('from.form')]);

  const by = g.by || none, doc = g.doc || none, used = k('used'), left = t('aisc.row.open'), tested = res.courses.some((c) => c.test !== null && c.test !== undefined), level = len(res.level.H0, sys), L = rec.liquid, loads = [[k('load.liquid'), k('load.liquid.g', { G: fig(L.G) }), by, doc, used], L.from === 'top' ? [k('load.level'), k('load.level.top', { h: level }), k('by-prog'), '-', used] : [k('load.level'), level, by, doc, used]];   // the program takes the top of the shell when nobody gives a level
  loads.push(tested ? [k('load.test'), k('load.liquid.v', { G: '1', h: level }), k('by-std'), '-', used] : [k('load.test'), '-', '-', '-', k('load.test.no')], [k('load.ca'), small(L.ca, sys), by, doc, used]);
  const W = res.wind?.given; if (W) loads.push([k('load.wind'), speedText([W.kind, W.v, W.unit], t), W.by || none, W.doc || none, res.wind.why.length ? left : used]);
  const E = res.quake?.given; if (E) loads.push([k('load.quake'), groundText([E.kind, ...E.a, E.site], t), E.by || none, E.doc || none, res.quake.why.length ? left : used]);
  const A = rec.chairs; if (A && A.pull !== null) loads.push([k('load.anchor'), k('load.anchor.v', { v: A.pull }), A.by || none, A.doc || none, res.chairs?.why.length ? left : used]);
  for (const [name, open] of LOADS) if (!(W && name === 'wind') && !(E && name === 'quake') && res.open.some((o) => o.id === open)) loads.push([k('load.' + name), none, '-', '-', left]);
  const fails = failsOf(rec, r, t), n = T[of('rep.shell')], end = T[0].rows.find((x) => x[0] === t('aisc.rep.result')); if (end && fails.length) end[1] = k('fails.see') + ' ' + end[1];   // the result speaks of the courses only
  if (n) { const c = n.head.indexOf(w(K + 'col.typed')); st.courses.forEach((q, i) => { if (q.by === 'calc') n.rows[i][c] += ' ' + k('proposed'); }); }
  T.splice(1, 0, { title: k('fails'), head: [t(K + 'col.part'), t('aisc.col.note')], rows: fails.length ? fails : [['-', k('fails.none')]] }, { title: k('loads'), head: ['load', 'value', 'by', 'doc', 'state'].map((q) => k('col.' + q)), rows: loads });
  const said = [...(hand ? [k('hand', { n: hand })] : []), ...new Set([...r.problems.filter((p) => !TOLD.has(p.code) && !toldAs(p)).map((p) => t('gen.prob.' + p.code, p.fills)), ...(r.notes || []).filter((q) => typeof q === 'string')])];
  if (said.length) T.splice(of('rep.open'), 0, { title: k('form'), head: ['', t('aisc.col.note')], rows: said.map((s, i) => [String(i + 1), s]) });
  const o = { t, date, tables: T }; return { tables: T, pdf: () => tankPdf(res, o), csv: () => tankCsv(res, o) };
}
