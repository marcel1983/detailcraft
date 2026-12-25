/* SPDX-License-Identifier: Apache-2.0 */
/**
 * tank-edition.js — a tank and the editions of API 650 (gen-ui.js, tank-form.js): a new tank starts with the newest one (tank-rec.js newTank, codesFor); the 10th is offered only for a tank that was calculated with it, and the person changes it
 * with a button, never the program. Beside the button, what changes with it: the measures left empty, which are worked out again, and what was typed and is no longer enough. No DOM but in editionBox.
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
  const v = q.v, D = q.D, t = v.courses[0].t, out = { q, courses: v.courses.map((c) => c.t) }; if (rec.bottom && v.bottom.out !== null && t !== null) Object.assign(out, { 'bottom.t': v.bottom.t, 'foot.out': v.foot?.out, 'foot.in': v.foot?.in, ...(v.ring ? { 'ring.t': v.ring.t, 'ring.inside': D / 2 - t / 2 - v.bottom.out, 'ring.outside': v.ring.out - D / 2 - t / 2 } : { 'bottom.beyond': v.bottom.out - D / 2 - t / 2 }) }); return out;
}
/** What the tables say against what is made: { key: text }. */
function against({ q }) {
  const out = {}; for (const c of q.courses) if (c.status === 'short' || c.status === 'over' || c.status === 'unsaid') out['c' + c.n] = tr('gen.tank.out.of', { n: c.n, text: courseText(c, q, tr) });
  for (const p of [q.bottom, q.ring]) { const name = tr('gen.tank.calc.part.' + p.id); if (['short', 'over', 'unsaid'].includes(p.status)) out[p.id] = name + ': ' + pieceText(p, q, tr); for (const r of p.rows) if (r.ok === false) out[p.id + r.id] = name + ': ' + rowText(r, q, tr); if (p.must) out.must = name + ': ' + pieceText(p, q, tr); }
  if (q.foot && ['short', 'over', 'groove'].includes(q.foot.status)) out.foot = tr('gen.tank.calc.part.foot') + ': ' + footText(q.foot, q, tr); if (q.top?.status === 'short') out.top = tr('gen.tank.calc.part.top') + ': ' + pieceText(q.top, q, tr); return out;
}
export function editionWords(was, now, profileOf) {
  const A = made(was, profileOf), B = made(now, profileOf); if (!A || !B) return [tr('gen.tank.edition.unknown')];
  const say = { pair: (what, a, b) => tr('gen.tank.edition.pair', { what, a, b }), val: (v) => (v === null || v === undefined ? '-' : String(v)), mm: (v) => lenText(v) }, out = [], differs = (a, b) => typeof a === 'number' && typeof b === 'number' && Math.abs(a - b) > 0.005;
  if (A.courses.some((a, i) => differs(a, B.courses[i]))) out.push(...tankWords({ f: 'rec.courses', a: A.courses.map((t) => ({ t })), b: B.courses.map((t) => ({ t })) }, say));
  for (const k of Object.keys(B)) if (k.includes('.') && differs(A[k], B[k])) out.push(...tankWords({ f: 'rec.' + k, a: Math.round(A[k] * 10) / 10, b: Math.round(B[k] * 10) / 10 }, say));
  const old = against(A), all = against(B); for (const [k, text] of Object.entries(all)) if (!(k in old)) out.push(tr('gen.tank.edition.now', { text })); for (const k of Object.keys(old)) if (!(k in all)) out.push(tr('gen.tank.edition.gone', { text: old[k] }));
  return out.length ? out : [tr('gen.tank.edition.same')];
}

export function editionBox(d, { records, profileOf, change }) {
  const from = d.base.code; if (!isOld(from) || (d.code !== from && d.code !== NEWEST)) return [];
  const p = (text) => el('p', { className: 'dc-note' }, text), btn = (code, key) => el('button', { type: 'button', className: 'btn-line btn-sm-dc', dataset: { tankEdition: code }, onclick: () => change(code) }, tr(key));
  if (d.code === from) return [el('div', { className: 'dc-block', dataset: { tankEditionBox: 'old' } }, p(tr('gen.tank.edition.old')), btn(NEWEST, 'gen.tank.edition.change'))];
  const [was, now] = [records(from), records(NEWEST)];
  return [el('div', { className: 'dc-block', dataset: { tankEditionBox: 'new' }, role: 'status' }, p(tr('gen.tank.edition.done', { a: stdName(from, tr), b: stdName(NEWEST, tr) })), el('ul', { className: 'dc-msgs' }, ...(was && now ? editionWords(was, now, profileOf) : [tr('gen.tank.edition.unknown')]).map((q) => el('li', { className: 'is-warn' }, q))), btn(from, 'gen.tank.edition.back'))];
}
