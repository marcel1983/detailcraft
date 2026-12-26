/* SPDX-License-Identifier: Apache-2.0 */
/**
 * tank-edition.js — a tank and the editions of API 650 (gen-ui.js, tank-form.js): a new tank starts with the newest one (tank-rec.js newTank, codesFor); the 10th is offered only for a tank that was calculated with it, and the person changes it
 * with a button, never the program. Beside the button, what changes with it: the measures left empty, which are worked out again, what was typed and is no longer enough or is short by another amount, how the bottom is divided, and the warnings that come and go. No DOM but in editionBox.
 *
 *   editionWords(was, now, profileOf) → [text] what another edition changes in it: two records alike but for their code
 *   editionBox(draft, { records(code), profileOf, change(code) }) → [nodes] of the form, none for a tank the 10th edition has nothing to do with
 */
import { t as tr } from './i18n.js';
import { el } from './ui-util.js';
import { lenText } from './dim-style.js';
import { NEWEST, isOld } from './tank-rec.js';
import { courseText, pieceText, footText, rowText, stdName } from './tank/words.js';
import { tankWords } from './tank-cmp.js';
import { buildTank } from './gen-tank.js';


/** What was made of it, as the calculation read it: the plates, and the edges measured from the shell. */
function made(rec, profileOf) {
  const r = buildTank(rec, { profileOf }), q = r.stats.calc; if (!q) return null;
  const v = q.v, D = q.D, t = v.courses[0].t, out = { q, stats: r.stats, problems: r.problems, courses: v.courses.map((c) => c.t) }; if (rec.bottom && v.bottom.out !== null && t !== null) Object.assign(out, { 'bottom.t': v.bottom.t, 'foot.out': v.foot?.out, 'foot.in': v.foot?.in, ...(v.ring ? { 'ring.t': v.ring.t, 'ring.inside': D / 2 - t / 2 - v.bottom.out, 'ring.outside': v.ring.out - D / 2 - t / 2 } : { 'bottom.beyond': v.bottom.out - D / 2 - t / 2 }) }); return out;
}
/** What the tables say against what is made: { key: { text, sig } }; sig: the figures behind it, for the same words with another number after rounding are not news. */
function against({ q }) {
  const out = {}, r3 = (v) => (typeof v === 'number' ? Math.round(v * 1000) / 1000 : v), put = (k, text, ...figures) => { out[k] = { text, sig: JSON.stringify(figures, (_, v) => r3(v)) }; };
  for (const c of q.courses) if (c.status === 'short' || c.status === 'over' || c.status === 'unsaid') put('c' + c.n, tr('gen.tank.out.of', { n: c.n, text: courseText(c, q, tr) }), c.status, c.fails);
  for (const p of [q.bottom, q.ring]) { const name = tr('gen.tank.calc.part.' + p.id); if (['short', 'over', 'unsaid'].includes(p.status)) put(p.id, name + ': ' + pieceText(p, q, tr), p.status, p.short); for (const r of p.rows) if (r.ok === false) put(p.id + r.id, name + ': ' + rowText(r, q, tr), r.need, r.has); if (p.must) put('must', name + ': ' + pieceText(p, q, tr), p.status); }
  if (q.foot && ['short', 'over', 'groove'].includes(q.foot.status)) put('foot', tr('gen.tank.calc.part.foot') + ': ' + footText(q.foot, q, tr), q.foot.status, q.foot.need, q.foot.most, q.foot.groove); if (q.top?.status === 'short') put('top', tr('gen.tank.calc.part.top') + ': ' + pieceText(q.top, q, tr), q.top.angle); return out;
}
/** Problems of the form that say what is told here already, or only which edition it is; and what in the others is only the name of a clause. */
const TOLD = new Set(['tank-taken', 'tank-base-taken', 'tank-short', 'tank-unsaid', 'tank-piece', 'tank-open', 'tank-open-wind', 'tank-open-quake', 'tank-open-wind-quake', 'tank-wind-bad', 'tank-quake-bad']), CLAUSE = new Set(['clause', 'lap', 'fig']);
/** The warnings of one that the other has not: [come, gone, [before, now] of the same kind with other figures]. */
function warnings(A, B) {
  const sig = (p) => p.code.replace(/-13$/, '') + JSON.stringify(p.fills, (k, v) => (CLAUSE.has(k) ? undefined : v)), list = (X) => X.problems.filter((p) => !TOLD.has(p.code)), only = (X, Y) => { const has = new Set(list(Y).map(sig)); return list(X).filter((p) => !has.has(sig(p))); };
  const come = only(B, A), gone = only(A, B), one = (L, p) => L.filter((q) => q.code === p.code).length === 1, pairs = come.flatMap((p) => (one(come, p) && one(gone, p) ? [[gone.find((q) => q.code === p.code), p]] : [])), used = new Set(pairs.flat()); return [come.filter((p) => !used.has(p)), gone.filter((p) => !used.has(p)), pairs];
}
/** How the bottom is divided: another number of plates, or as many with their joints in other places. */
function divided(A, B) {
  const out = [], part = (k) => tr('gen.tank.calc.part.' + k), a = A.stats, b = B.stats, moved = (p, q) => JSON.stringify(p) !== JSON.stringify(q), at = (s) => s.bottom.at?.map((r) => [r.y0, r.y1, ...r.xs].map((v) => Math.round(v * 2)));
  for (const k of ['bottom', 'ring']) { if (!a[k] || !b[k]) continue; if (a[k].n !== b[k].n) out.push(tr('gen.tank.edition.count', { part: part(k), a: a[k].n, b: b[k].n })); else if (k === 'bottom' && moved(at(a), at(b))) out.push(tr('gen.tank.edition.cut', { part: part(k), n: b[k].n })); } return out;
}
export function editionWords(was, now, profileOf) {
  const A = made(was, profileOf), B = made(now, profileOf); if (!A || !B) return [tr('gen.tank.edition.unknown')];
  const say = { pair: (what, a, b) => tr('gen.tank.edition.pair', { what, a, b }), val: (v) => (v === null || v === undefined ? '-' : String(v)), mm: (v) => lenText(v) }, out = [], differs = (a, b) => typeof a === 'number' && typeof b === 'number' && Math.abs(a - b) > 0.005;
  if (A.courses.some((a, i) => differs(a, B.courses[i]))) out.push(...tankWords({ f: 'rec.courses', a: A.courses.map((t) => ({ t })), b: B.courses.map((t) => ({ t })) }, say));
  for (const k of Object.keys(B)) if (k.includes('.') && differs(A[k], B[k])) out.push(...tankWords({ f: 'rec.' + k, a: Math.round(A[k] * 10) / 10, b: Math.round(B[k] * 10) / 10 }, say));
  out.push(...divided(A, B)); const old = against(A), all = against(B), prob = (p) => tr('gen.prob.' + p.code, p.fills), stop = (text) => text.replace(/\.$/, ''), still = (was, text) => out.push(tr('gen.tank.edition.still', { was: stop(was), text: stop(text) }));
  for (const [k, { text, sig }] of Object.entries(all)) if (!(k in old)) out.push(tr('gen.tank.edition.now', { text })); else if (old[k].sig !== sig && old[k].text !== text) still(old[k].text, text);
  const [come, gone, pairs] = warnings(A, B); for (const p of come) out.push(tr('gen.tank.edition.warn', { text: prob(p) })); for (const [p, q] of pairs) still(prob(p), prob(q));
  for (const k of Object.keys(old)) if (!(k in all)) out.push(tr('gen.tank.edition.gone', { text: old[k].text })); for (const p of gone) out.push(tr('gen.tank.edition.gone', { text: prob(p) }));
  return out.length ? out : [tr('gen.tank.edition.same')];
}

export function editionBox(d, { records, profileOf, change }) {
  const from = d.base.code; if (!isOld(from) || (d.code !== from && d.code !== NEWEST)) return [];
  const p = (text) => el('p', { className: 'dc-note' }, text), btn = (code, key) => el('button', { type: 'button', className: 'btn-line btn-sm-dc', dataset: { tankEdition: code }, onclick: () => change(code) }, tr(key));
  if (d.code === from) return [el('div', { className: 'dc-block', dataset: { tankEditionBox: 'old' } }, p(tr('gen.tank.edition.old')), btn(NEWEST, 'gen.tank.edition.change'))];
  const [was, now] = [records(from), records(NEWEST)];
  return [el('div', { className: 'dc-block', dataset: { tankEditionBox: 'new' }, role: 'status' }, p(tr('gen.tank.edition.done', { a: stdName(from, tr), b: stdName(NEWEST, tr) })), el('ul', { className: 'dc-msgs' }, ...(was && now ? editionWords(was, now, profileOf) : [tr('gen.tank.edition.unknown')]).map((q) => el('li', { className: 'is-warn' }, q))), btn(from, 'gen.tank.edition.back'))];
}
