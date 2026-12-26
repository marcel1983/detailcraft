/* SPDX-License-Identifier: Apache-2.0 */
/**
 * frame-leave.js — what is said of the members a person left out of the analysis, in the panel, over the results and in the report. DOM-free. The members themselves:
 * frame.left = { members, gone, supports: [numbers], loads: [{ case, i }], sums: [{ case, name, n, own (N), F: [X, Y, Z] N }], lines: [{ id, pts }] } of the app's builder, or nothing.
 *
 *   leftSums(left, t) → [text] one for each case that lost something: how many loads, the own weight, and what they add up to
 *   leftTables(left, t, nameOf) → report tables: who, and what went with them                leftName(name, t) → the name with "left out" after it
 */
const kN = (v) => { const q = (v / 1000).toFixed(2); return Number(q) === 0 ? '0' : q; };
const parts = (F) => { const l = ['X', 'Y', 'Z'].flatMap((d, k) => (Math.abs(F[k]) >= 5 ? [d + ' ' + kN(F[k])] : [])); return l.length ? l.join(', ') + ' kN' : '0 kN'; };      // i18n-ignore: axes and a unit
const whatOf = (q, t) => [q.n ? t('frame.leave.n-loads', { n: q.n }) : '', q.own ? t('frame.leave.own') : ''].filter(Boolean).join(', ');

export const leftSums = (left, t) => (left?.sums || []).map((q) => t('frame.leave.sum', { case: q.name || q.case, what: whatOf(q, t), F: parts(q.F) }));
/** "1 member is left out of the analysis and not checked: B4." or '' */
export const leftText = (left, t, nameOf = (id) => id) => (left?.members.length ? t('frame.box.left', { n: left.members.length, list: left.members.slice(0, 8).map(nameOf).join(', ') + (left.members.length > 8 ? ' …' : '') }) : '');
export const leftName = (name, t) => name + ' (' + t('frame.leave.tag') + ')';
export function leftTables(left, t, nameOf = (id) => id) {
  if (!left?.members.length) return [];
  const out = [{ title: t('frame.leave.h'), head: [t('frame.rep.members')], numeric: [], rows: [[left.members.map(nameOf).join(', ')], [t('frame.leave.means')], ...(left.supports.length ? [[t('frame.leave.supports', { n: left.supports.length })]] : [])] }];
  if (left.sums.length) out.push({ title: t('frame.leave.with'), head: [t('frame.rep.case'), '', 'X (kN)', 'Y (kN)', 'Z (kN)'], numeric: [2, 3, 4], rows: left.sums.map((q) => [q.name || q.case, whatOf(q, t), ...q.F.map(kN)]) });      // i18n-ignore: axes and a unit
  return out;
}
