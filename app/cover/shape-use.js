/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — counts and codes only; the app words them */
/**
 * cover/shape-use.js — what is made of a shape of the project, and what becomes of it when the shape is changed: counted before anything is, so that a person can be asked. No DOM. Nothing is changed here.
 *
 *   usesOf(state, id) → [ids of the surfaces made of it]
 *   changeOf(state, built, id, shape) → { ok, uses: [{ id, before, after, same, worse: [why], says, issued }], before, after, changed, issued: [numbers of drawings] } | { why, vars }
 *     shape     as checkShape takes it (shapes.js), what is to stand in the place of the shape `id`
 *     before, after   { n: how many sheets, longest, metres, weight: kg or null: not given, screws: or null }      of each surface, and of all together
 *     same      its sheets, their weight, screws and folds stay as they are            changed: how many surfaces do not
 *     worse     the problems it did not have before (cover-build.js)        says   the first of each of them, whole, to be put in words
 *               a new name alone changes no sheet, but a drawing that was sent out has the old one: there it counts
 *     issued    a drawing of it was sent out: it no longer says what will be there
 *   changeOf(…) is for model.js putCoverShape(id, shape), which is one step of undo
 */
import { checkShape, shapeOf } from './shapes.js';
import { coversMade } from './cover-build.js';
import { movesIssued } from './marks.js';

export const usesOf = (state, id) => (state.covers || []).filter((w) => w.shape === id).map((w) => w.id);
const countOf = (m) => ({ n: m.laid.pieces.length, longest: m.longest, metres: m.metres, weight: m.weight, screws: m.fix?.support && (m.fix.side || m.laid.columns < 2) ? m.fix.support.n + (m.fix.side?.n || 0) : null });
const none = () => ({ n: 0, longest: 0, metres: 0, weight: 0, screws: 0 }), plus = (a, b) => ({ n: a.n + b.n, longest: Math.max(a.longest, b.longest), metres: a.metres + b.metres, weight: a.weight === null || b.weight === null ? null : a.weight + b.weight, screws: a.screws === null || b.screws === null ? null : a.screws + b.screws });
/** What a drawing or a list says of its sheets: two that agree in this are the same work. */
const saysOf = (m) => JSON.stringify([m.laid.pieces.map((p) => [p.key, p.u0, p.u1, p.s0, p.s1, p.order, p.wide]), m.metre, m.t, m.given, m.fix && [m.fix.support?.n, m.fix.side?.n], ['form', 'pitch', 'depth', 'top', 'base', 'legs', 'lapped', 'sideLap', 'seam', 'clips'].map((k) => m.shape?.[k] ?? null)]);

export function changeOf(state, built, id, shape) {
  const list = state.coverShapes || []; if (!list.some((q) => q.id === id)) return { why: 'what', vars: {} };
  const r = checkShape(shape); if (!r.ok) return r;
  const was = list.find((q) => q.id === id), mine = (state.covers || []).filter((w) => w.shape === id), made = (own) => coversMade({ ...state, covers: mine, coverShapes: own }, built, { trims: false }), A = made(list), B = made(list.map((q) => (q.id === id ? { id, ...r.s } : q)));
  const uses = mine.filter((w) => A.has(w.id) && B.has(w.id)).map((w) => { const a = A.get(w.id), b = B.get(w.id), had = new Set(a.problems.map((p) => p.why)); const worse = [...new Set(b.problems.map((p) => p.why))].filter((k) => !had.has(k)); return { id: w.id, before: countOf(a), after: countOf(b), same: saysOf(a) === saysOf(b) && !(r.s.name !== was.name && movesIssued(state, w.id)), worse, says: worse.map((k) => b.problems.find((p) => p.why === k)), issued: movesIssued(state, w.id) }; });
  const issued = uses.filter((u) => u.issued && !u.same).flatMap((u) => (state.issues || []).filter((x) => x.sheet === 'cover:' + u.id || x.sheet?.startsWith('cover:' + u.id + ':')).map((x) => x.number)).filter((v, i, l) => v && l.indexOf(v) === i);
  return { ok: true, uses, before: uses.map((u) => u.before).reduce(plus, none()), after: uses.map((u) => u.after).reduce(plus, none()), changed: uses.filter((u) => !u.same).length, issued, was: shapeOf(id, list) };
}
