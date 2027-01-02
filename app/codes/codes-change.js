/* SPDX-License-Identifier: Apache-2.0 */
/**
 * codes/codes-change.js — another code for the steel, the concrete or the masonry of a project (codes.js), and what would be judged differently with it. No DOM.
 *
 *   setCode(state or tx, material, id) → was something written        only another one than the one chosen, and only one of CODES; of the masonry also '' (none chosen). Steel: what the list of Analysis writes, with the usual grade of that code
 *   withCode(state, material, id) → a copy of the state with that code; the state itself is not changed
 *   gradeWith(id) → the grade that goes with a steel code, or ''
 *   differ(state, material, id, { problems }) → worked out on such a copy
 *     concrete   { material, bars: [{ id, name }] elements whose bars get other lengths or numbers, hand: how many bars put in by hand get another length (a hook of the table, a lap), fails: { a, b } checks that
 *                do not pass now and then, kept: how many bars, or elements with bars, of a file keep their lengths because the program does not work them out, same }
 *     steel      { material, conns: connections, and bolts put in by hand, whose distances are judged by another code, problems: { a, b } | null, results: has the project an analysis, whose results have to be run again, same }
 *     problems   (state) → how many problems it has; given by who can build it
 *     same       nothing would be judged differently
 *   bigJob(state, material) → is it better to ask before it is worked out
 */
import { rcBuild } from '../rc-detail.js';
import { ANALYSIS_DEFAULTS, bindPoints, cleanAnalysis } from '../analysis.js';
import { DEFAULT_GRADE } from '../frame/frame-design.js';
import { boltCode, connCode } from '../bolt-code.js';
import { codeFor, codesOf } from './codes.js';

const BIG = 400;
export const gradeWith = (id) => DEFAULT_GRADE[id] || '';
const steelWith = (state, id) => { const A = state.analysis || ANALYSIS_DEFAULTS(); return bindPoints(state, cleanAnalysis({ ...A, design: { ...A.design, code: id, grade: gradeWith(id) } })); };

export function setCode(to, material, id) {
  const tx = typeof to.setRcSettings === 'function' ? to : null, s = tx ? tx.s : to; if ((!codesOf(material).some((c) => c.id === id) && !(material === 'masonry' && id === '')) || (codeFor(s, material).id ?? '') === id) return false;
  if (material === 'steel') s.analysis = steelWith(s, id);
  else if (material === 'masonry') { if (tx) tx.setMasonryCode(id || null); else if (id) s.codes = { ...s.codes, masonry: id }; else delete s.codes; }
  else if (tx) tx.setRcSettings({ code: id });
  else s.rc = { ...(s.rc || {}), settings: { ...(s.rc?.settings || {}), code: id } };
  return true;
}
export function withCode(state, material, id) { const s = { ...state }; setCode(s, material, id); return s; }

export const bigJob = (state, material) => material === 'concrete' && (state.rc?.elements?.length || 0) > BIG;

/** What is ordered of an element: each of its bars by size, form and length, with their number. */
const orderOf = (it) => it.res.groups.map((g) => [g.role, g.bar, g.shape, Math.round(g.length * 10) / 10, g.count].join('|')).sort().join('\n');
/** The bars put in by hand, by their id. */
const handOf = (rb) => { const M = new Map(); for (const g of rb.hand) (M.get(g.recId) || M.set(g.recId, []).get(g.recId)).push([g.bar, g.shape, Math.round(g.length * 10) / 10, g.count].join('|')); return new Map([...M].map(([id, l]) => [id, l.sort().join('\n')])); };
const failsOf = (rb) => rb.items.reduce((n, it) => n + it.checks.filter((c) => c.status === 'fail').length, 0);

export function differ(state, material, id, { problems = null } = {}) {
  const then = withCode(state, material, id);
  if (material === 'concrete') {
    const els = state.rc?.elements || [], read = els.filter((e) => e.bars === 'imported').length + (state.rc?.loose?.length || 0); if (!els.length && !state.rc?.placed?.length) return { material, bars: [], hand: 0, fails: { a: 0, b: 0 }, kept: read, same: true };
    const a = rcBuild(state), b = rcBuild(then), bars = a.items.filter((it, i) => orderOf(it) !== orderOf(b.items[i])).map((it) => ({ id: it.el.id, name: a.labels.get(it.el.id) || it.el.id })), fails = { a: failsOf(a), b: failsOf(b) }, put = handOf(b), hand = [...handOf(a)].filter(([k, s]) => put.get(k) !== s).length;
    return { material, bars, hand, fails, kept: read, same: !bars.length && !hand && fails.a === fails.b };
  }
  if (material === 'masonry') return { material, same: true };   // there is one, and confined walls are compared with it in any case
  const own = new Map((state.ownConns || []).map((d) => [d.id, d])), bolted = (c) => (c.extra?.own ? own.get(c.extra.own)?.bolts?.length : c.params?.grade);
  const conns = (state.connections || []).filter((c) => bolted(c) && connCode(state, c) !== connCode(then, c)).length + (state.bolts || []).filter((q) => boltCode(state, q.grade) !== boltCode(then, q.grade)).length;
  const count = problems && { a: problems(state), b: problems(then) }, results = !!state.analysis; return { material, conns, problems: count, results, same: !conns && !results && (!count || count.a === count.b) };
}
