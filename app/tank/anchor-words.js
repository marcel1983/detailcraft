/* SPDX-License-Identifier: Apache-2.0 */
/**
 * tank/anchor-words.js — what the calculation says of the anchor rods and chairs of a tank (tank/anchor.js), in the words of the language file (keys 'gen.tank.chair.'). No DOM.
 *
 *   withChairs(res, plan) → res with the chairs in it: chairs, summary.chairs when something of them does not comply, and in `open` what is left of the anchors to be looked at by others
 *   rodName(d, sys) → '1-1/4 in.' | 'M30'      chairWhy(plan, t) · rowName(row, t) · rowValues(row, sys, t) → [has, asked]      chairFail(row, res, t) → a sentence
 *   chairLines(res, t) → [[id, what, answer, good true | false | null]]      chairRef(r, ref, t) → the clause, or the equation of the AISI publication      chairSizes(plan, rec, t) → [[id, what, value, 'worked out' or 'typed']]
 */
import { rodOf } from './anchor.js';
import { len, small, stress, plateName } from './words.js';
import { force } from './wind-words.js';

const K = 'gen.tank.chair.';
export function withChairs(res, plan) {
  const done = !plan.why.length, left = done ? [{ id: 'chair-concrete', clause: '5.12.1, A:B', typed: false }, ...(['pressure', 'grow', 'washer'].map((k) => ({ id: 'chair-' + k, clause: { pressure: 'T:5.20', grow: '5.12.11', washer: null }[k], typed: false })))] : [];
  const open = res.open.flatMap((o) => (o.id === 'anchor' && done ? left : o.id === 'quake-rest' && done ? [{ ...o, id: 'quake-made' }] : [o]));
  return { ...res, chairs: plan, open, summary: { ...res.summary, ...(plan.fails.length ? { chairs: true } : {}) } };
}
export const rodName = (d) => { const q = rodOf(d); return q ? (q.sys === 'us' ? q.name + ' in.' : q.name) : String(d) + ' mm'; };   // i18n-ignore: units
export const chairRef = (r, ref, t) => { if (!r) return t(K + 'ref.own'); if (r.doc !== 'aisi') return ref(r); const c = r.clause, kind = /^\d/.test(c) ? 'eq' : c.startsWith('T') ? 'table' : 'word'; return t(K + 'ref.' + kind, { v: c.replace(/^T/, ''), page: r.page }); };
export const chairWhy = (plan, t) => plan.why.map((k) => t(K + 'why.' + k));
export const rowName = (q, t) => t(K + 'row.' + q.id);
export function rowValues(q, sys, t) {
  if (q.kind === 'said') return ['-', '-']; const say = (v) => (v === null ? '-' : q.kind === 'count' ? String(v) : q.kind === 'force' ? force(v, sys) : q.kind === 'stress' ? stress(sys === 'us' ? v / 6.894757e-3 : v, sys) : v > 1000 ? len(v, sys) : small(v, sys)), lim = q.most !== undefined ? q.most : q.least;
  return [say(q.v), lim === null ? '-' : t(K + (q.most !== undefined ? 'most' : 'least'), { v: say(lim) })];
}
export function chairFail(q, res, t) { const [v, lim] = rowValues(q, res.v.units, t); return q.kind === 'said' ? t(K + 'fail.' + q.id) : t(K + 'fail', { what: rowName(q, t), v, lim, do: t(K + 'do.' + (q.id.startsWith('rod-') ? 'rod' : q.id)) }); }
export function chairLines(res, t) {
  const c = res.chairs, sys = res.v.units, out = [], put = (id, text, good = null) => out.push([id, t(K + 'part.' + id), text, good]); if (!c) return [];
  put('set', t(K + 'set', { n: c.n, rod: rodName(c.d), dia: len(c.bolt, sys), apart: len(c.apart, sys) }));
  if (c.why.length) { put('result', chairWhy(c, t).join(' ')); return out; }
  for (const p of c.pulls) put('pull-' + p.id, t(K + (p.typed ? 'pull.typed' : 'pull'), { T: force(p.T, sys), P: force(p.P, sys) }));
  for (const q of c.rows) if (q.id.startsWith('lost-')) put(q.id, t(K + 'lost')); else if (q.id.startsWith('less-')) put(q.id, t(K + 'less', { T: force(q.v, sys), calc: force(q.least, sys) }));
  if (c.strong !== true) put('steel', t(K + (c.strong ? 'steel.low' : 'steel.none'), { mat: c.given.mat }));
  const worst = c.rows.filter((q) => q.kind === 'stress' && q.most).reduce((a, q) => (!a || q.v / q.most > a.v / a.most ? q : a), null), blind = c.rows.some((q) => q.ok === null);
  put('result', c.fails.length ? t(K + 'no', { n: c.fails.length }) : blind ? t(K + 'some') : t(K + 'yes', { what: rowName(worst, t).toLowerCase(), k: Math.round(worst.v / worst.most * 100) }), c.fails.length ? false : blind ? null : true); return out;
}
export function chairSizes(c, t, sys) {
  const s = c.size, way = (k) => (c.free.has(k) ? t(K + 'by.calc') : t(K + 'by.typed')), P = (v) => plateName(v, sys);
  return [['a', small(s.a, sys), way('a')], ['b', small(s.b, sys), way('b')], ['c', P(s.c), way('c')], ['e', small(s.e, sys), way('e')], ['f', small(s.f, sys), ''], ['hole', small(c.hole, sys), ''], ['h', small(s.h, sys), way('h')], ['g', small(s.g, sys), way('g')], ['j', P(s.j), way('j')], ['k', small(s.kf, sys), way('k')], ['w', P(s.w), way('w')], ['wt', P(s.wTop), way('wt')], ['ws', small(s.ws, sys) + ' x ' + P(s.wt), t(K + 'by.calc')], ['proj', small(s.proj, sys), way('proj')]].map(([id, v, by]) => [id, t(K + 'size.' + id), v, by || t(K + 'by.calc')]);
}
