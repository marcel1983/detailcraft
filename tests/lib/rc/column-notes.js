/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — codes only; the words are the app's (rc.chk.crank*) */
/**
 * column-notes.js — what the checks of a column say of its bars bent into the lap of a narrower column above (crank.js), and of the bars that come to it from below. No DOM, no words. mm.
 *
 *   crankNotes(K, { H, stations, aci, clause(aci, ec), name(id), mk, note }) → [check]      K: crankOf, of the column whose bars bend
 *   belowNotes(K, { name, mk, note }, id) → [check]                                         K: crankOf of the column under this one (id), when its bars should bend and do not
 *
 * A refusal says the figures, and that the engineer has to decide; nothing is moved for it. The force of ACI 318-19 10.7.6.4.1 is the engineer's: it is said to be not checked.
 */
const r1 = (v) => Math.round(v * 10) / 10, CLAUSE = { face: '10.7.4.2', near: '25.5.1.2, 25.2.1', room: '10.7.4.1' }, QUIET = ['same', 'no'];

export function crankNotes(K, { H, stations, aci, clause, name, mk, note }) {
  if (!K) return [];
  const up = name(K.up), cl = (a) => (aci ? clause(a) : '');
  if (QUIET.includes(K.why)) return [note('crank', 'crank-' + K.why, '', { up })];
  if (K.why) return [{ id: 'crank', code: 'crank-' + K.why, clause: CLAUSE[K.why] ? cl(CLAUSE[K.why]) : '', status: 'fail', severity: 'warning', vars: { up, ...K.vars } }];
  const near = (z) => Math.min(...stations.map((s) => Math.abs(s - z)));
  return [note('crank', 'crank', cl('10.7.4.1'), { up, by: r1(K.most), run: r1(K.run), low: r1(H - K.low), high: r1(H - K.high) }),
    mk('crank-clear', 'crank-clear', cl('25.5.1.2, 25.2.1'), K.clear, K.need, '>=', 'mm', { up }),
    mk('crank-ties', 'crank-ties', cl('10.7.6.4.2'), Math.max(near(K.low), near(K.high)), 150, '<=', 'mm', {}),
    note('crank-force', aci ? 'crank-force' : 'crank-ec', cl('10.7.6.4.1'), {})];
}

export const belowNotes = (K, { name }, id) => (K?.why && !QUIET.includes(K.why) ? [{ id: 'crank-below', code: 'crank-below', clause: '', status: 'fail', severity: 'warning', vars: { low: name(id) } }] : []);
