/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — codes only; the words are the app's (rc.chk.crank*, rc.chk.jt-*) */
/**
 * column-notes.js — what the checks of a column say of its ties in the joints with beams (joint-ties.js), of its bars bent into the lap of a narrower column above (crank.js), and of the bars that come to it from below. No DOM, no words. mm.
 *
 *   tieNotes(R, { …, ends }) → [check]                                                     R: tieRuns of joint-ties.js, or nothing; ends: the spacing of the ties at the ends of a clear height
 *   crankNotes(K, { H, stations, aci, clause(aci, ec), name(id), mk, note, cover, has }) → [check]      K: crankOf, of the column whose bars bend · cover: what the column asks for · has: the least over its ties where the bars bend
 *   belowNotes(K, { name, mk, note }, id) → [check]                                         K: crankOf of the column under this one (id), when its bars should bend and do not
 *
 * A refusal says the figures, and that the engineer has to decide; nothing is moved for it. The force of ACI 318-19 10.7.6.4.1 is the engineer's: it is said to be not checked.
 */
const r1 = (v) => Math.round(v * 10) / 10, CLAUSE = { face: '10.7.4.2', near: '25.5.1.2, 25.2.1', room: '10.7.4.1' }, QUIET = ['same', 'no'];

export function crankNotes(K, { H, stations, aci, clause, name, mk, note, cover, has }) {
  if (!K) return [];
  const up = name(K.up), cl = (a) => (aci ? clause(a) : '');
  if (QUIET.includes(K.why)) return [note('crank', 'crank-' + K.why, '', { up })];
  if (K.why) return [{ id: 'crank', code: 'crank-' + K.why, clause: CLAUSE[K.why] ? cl(CLAUSE[K.why]) : '', status: 'fail', severity: 'warning', vars: { up, ...K.vars } }];
  const near = (z) => Math.min(...stations.map((s) => Math.abs(s - z)));
  return [note('crank', 'crank', cl('10.7.4.1'), { up, by: r1(K.most), run: r1(K.run), low: r1(H - K.low), high: r1(H - K.high) }),
    mk('crank-clear', 'crank-clear', cl('25.5.1.2, 25.2.1'), K.clear, K.need, '>=', 'mm', { up }),
    mk('crank-ties', 'crank-ties', cl('10.7.6.4.2'), Math.max(near(K.low), near(K.high)), 150, '<=', 'mm', {}),
    ...(has < cover - 0.05 ? [mk('crank-cover', 'crank-cover', '', has, cover, '>=', 'mm', { up, mm: r1(has) })] : []),
    note('crank-force', aci ? 'crank-force' : 'crank-ec', cl('10.7.6.4.1'), {})];
}

export const belowNotes = (K, { name }, id) => (K?.why && !QUIET.includes(K.why) ? [{ id: 'crank-below', code: 'crank-below', clause: '', status: 'fail', severity: 'warning', vars: { low: name(id) } }] : []);

/** Of each joint: that it has its ties, how far apart they are and how many lie within the depth of the shallowest beam; or why it goes without, or why it cannot. */
export function tieNotes(R, { H, aci, clause, name, mk, note, ends }) {
  if (!R) return [];
  const out = [], names = (j) => { const l = j.beams.map(name); return l.slice(0, 3).join(', ') + (l.length > 3 ? ', +' + (l.length - 3) : ''); }, cl = (a) => (aci ? clause(a) : '');
  R.joints.forEach((j, i) => {
    const v = { beams: names(j), n: j.zs.length };
    if (j.left) { out.push(note('jt:' + i, 'jt-left', cl('15.3.1.1, 15.2.8'), v)); const part = R.parts.filter((p) => p.to === j.low).at(-1), z = part?.zs.at(-1); if (z !== undefined) out.push(mk('jt-top:' + i, 'jt-top', cl('10.7.6.2.2'), j.bottom - z, 75, '<=', 'mm', v)); return; }
    out.push(note('jt:' + i, 'jt', cl('15.3.1'), v));
    if (R.open && j.why) out.push(note('jt-why:' + i, 'jt-why-' + j.why, cl('15.2.8'), v));
    const inside = j.zs.filter((z) => z >= j.shallow.low && z <= j.shallow.high).length;
    out.push(mk('jt-n:' + i, 'jt-n', cl('15.3.1.3'), inside, 2, '>=', 'bars', v), ...(j.zs.length ? [mk('jt-s:' + i, 'jt-s', cl('15.3.1.4'), j.s, Math.min(200, R.limit ?? Infinity), '<=', 'mm', v)] : []));
    if (j.need < 2) out.push({ id: 'jt-few:' + i, code: 'jt-few', clause: '', status: 'fail', severity: 'warning', vars: { ...v, mm: r1(H - j.cap) } });
    if (j.rest) out.push(note('jt-rest:' + i, 'jt-rest', '', { ...v, mm: r1(j.rest) }));
    if (j.tight) out.push({ id: 'jt-tight:' + i, code: 'jt-tight', clause: '', status: 'fail', severity: 'warning', vars: v });
  });
  if (aci) for (const [k, l] of [['foot', R.parts.filter((p, i) => p.zs.length && (i > 0 || p.from === 0)).map((p) => p.zs[0] - p.from)], ['head', R.parts.filter((p) => p.zs.length && !R.joints.some((j) => j.left && j.low === p.to)).map((p) => p.to - p.zs.at(-1))]]) if (l.length) out.push(mk('jt-' + k, 'jt-' + k, cl(k === 'foot' ? '10.7.6.2.1' : '10.7.6.2.2'), Math.max(...l), ends / 2, '<=', 'mm', {}));
  if (!aci) out.push(note('jt-ec', 'jt-ec', '', {}));
  return out;
}
