/* SPDX-License-Identifier: Apache-2.0 */
/**
 * bolt-warn.js — bolts that are easily mixed up at the shop or on site, as problems. Pure; no DOM. What it finds is a warning: it changes nothing.
 *
 *   boltWarnings({ built, marks }) → [problem]   two grades (or ways to tighten) of one diameter in the project, one for each diameter, naming the pieces where both go into one;
 *                                                a mark whose pieces have other bolts put in at the shop and that stays one mark because it was issued (marks.js unlike)
 */
import { t } from './i18n.js';
import { sizeText } from './dim-style.js';

const source = { kind: 'engine', name: 'detailcraft.bolts' }, ABOUT = 20, NAMED = 8;
const list = (a) => a.slice(0, NAMED).join(', ') + (a.length > NAMED ? ' …' : '');
const push = (m, k, v) => { const l = m.get(k); if (l) l.push(v); else m.set(k, [v]); };

export function boltWarnings({ built, marks }) {
  const out = [], by = new Map();
  for (const b of built.bolts) if (b.kind !== 'ANCHORBOLT' && b.d > 0 && b.grade) push(by, +b.d.toFixed(2), b);
  const partsOf = new Map(); for (const p of built.parts) if (p.conn) push(partsOf, p.conn, p.id);
  for (const [d, l] of by) {
    const grades = new Map(); for (const b of l) push(grades, b.grade, b);
    if (grades.size < 2) continue;
    // the assemblies that have holes of a connection with each
    const at = new Map(); for (const [g, q] of grades) for (const c of new Set(q.map((b) => b.conn).filter(Boolean))) for (const id of partsOf.get(c) || []) { const a = marks.asmOf.get(id); if (a) at.set(a, (at.get(a) || new Set()).add(g)); }
    const both = [...at].filter(([, g]) => g.size > 1).map(([id]) => id), names = [...new Set(both.map((id) => marks.asmMark.get(id)).filter(Boolean))];
    const vars = { d: sizeText(d), list: [...grades].sort((a, b) => b[1].length - a[1].length).map(([g, q]) => t('bwarn.n', { n: q.length, grade: g })).join(', '), marks: list(names) }, key = names.length ? 'bwarn.grades.piece' : 'bwarn.grades';
    out.push({ id: 'bolts:grades:' + d, code: 'bolts.grades', severity: 'warning', msg: { key, vars }, text: t(key, vars), about: both.slice(0, ABOUT).map((id) => ({ kind: 'member', id })), source });
  }
  for (const u of marks.unlike || []) {
    const vars = { mark: u.mark, n: u.classes.length };
    out.push({ id: 'bolts:mark:' + u.mark, code: 'bolts.mark', severity: 'warning', msg: { key: 'bwarn.mark', vars }, text: t('bwarn.mark', vars), about: u.classes.flatMap((c) => c.ids).slice(0, ABOUT).map((id) => ({ kind: 'member', id })), source });
  }
  return out;
}
