/* SPDX-License-Identifier: Apache-2.0 */
/**
 * cover/sky-ui.js — the skylight sheets of one surface in its panel (cover-ui.js): put evenly, taken out, what they are of, and each of them by its numbers. sky.js has where they go.
 *
 *   mountSky(ctx, { set, draw }) → { section(w, made, { put, row }), kinds(made, kinds), snap(made, box) }
 *        set(w, patch, label)    an edit of the surface, null when it was refused        draw(id)    the tool that draws one with two corners        put(patch)    a field was changed        row(o, i)    the numbers of an opening, as of the others
 *        kinds    which kinds of openings such a surface can have: no skylight sheet in a deck or a standing seam        snap    the box on the sheets and supports it means, or null, and then it was said why not
 */
import { el } from '../ui-util.js';
import { t as tr } from '../i18n.js';
import { spansIn, skyProposal, skyEvenly, skyAt } from './sky.js';
import { coverWhy } from './cover-words.js';
import { RANGE, LIMITS } from './cover-rec.js';

const can = (m) => m.kind !== 'deck' && m.shape?.form !== 'seam', lights = (w) => (w.open || []).filter((o) => o.kind === 'skylight');
/** "3, 5" → [3, 5]; null when one of them is no span of 1 … n. */
export function spansRead(text, n) { const l = String(text).trim().split(/[\s,;]+/).filter(Boolean); return l.length && l.every((q) => /^\d{1,4}$/.test(q) && Number(q) >= 1 && Number(q) <= n) ? [...new Set(l.map(Number))].sort((a, b) => a - b) : null; }

export function mountSky(ctx, { set, draw }) {
  let ask = null, open = false;   // what was typed for the surface that is shown
  const btn = (key, data, onclick, cls = 'btn-line') => el('button', { type: 'button', className: cls + ' btn-sm-dc', dataset: { [data]: '' }, onclick }, tr(key)), note = (text, data) => el('p', { className: 'dc-note', dataset: { [data]: '' } }, text), id = (k) => ({ id: 'dc-cv-sky-' + k });
  const mm = (k) => tr('cover.f.mm', { what: tr(k) }), none = (v) => (Number.isNaN(v) ? null : v);

  function evenly(w, m) {
    const r = skyEvenly(m, { every: ask.every, first: ask.first, spans: ask.spans }); if (r.why) { ctx.print(coverWhy(r)); return; } if (!r.n) { ctx.print(r.last ? tr('sky.put.none.first', { n: r.last }) : tr(r.last === 0 ? 'sky.put.none.whole' : 'sky.put.none')); return; }
    if (set(w, { open: r.open }, 'sky.undo.put') !== null) ctx.print(tr('sky.put.done', { n: r.n }) + ' ' + tr('sky.step'));
  }
  function out(w) { const l = (w.open || []).filter((o) => o.kind !== 'skylight'); if (set(w, { open: l.length ? l : null, sky: null }, 'sky.undo.off') !== null) ctx.print(tr('sky.off.done')); }

  function section(w, m, { put, row }) {
    if (m.kind === 'deck') return []; const L = lights(w), rows = (w.open || []).map((o, i) => (o.kind === 'skylight' ? row(o, i) : null)).filter(Boolean), q = w.sky || {};
    const fold = (...inside) => { const d = el('details', { className: 'dc-bg-more', open, dataset: { cvSky: '' } }, el('summary', {}, tr('sky.title.n', { n: L.length })), ...inside); d.addEventListener('toggle', () => { open = d.open; }); return [d]; };
    if (!can(m)) return fold(note(tr('cover.prob.sky-seam'), 'skySeam'), ...rows, ...(L.length ? [el('div', { className: 'dc-actions' }, btn('sky.off', 'skyOff', () => out(w)))] : []));
    const n = spansIn(m).length; if (ask?.id !== w.id || ask.n !== n) ask = { id: w.id, n, ...skyProposal(m) };
    const spans = ctx.textIn(ask.spans.join(', '), (v) => { const l = spansRead(v, n); if (!l) { spans.setAttribute('aria-invalid', 'true'); ctx.print(tr('sky.spans.bad', { n })); return; } spans.removeAttribute('aria-invalid'); ask.spans = l; }, { ...id('spans'), max: 60 }), whole = { min: 1, max: LIMITS.columns, count: true };
    return fold(...(n ? [el('div', { className: 'dc-props' }, ...ctx.field(tr('sky.every'), ctx.numIn(ask.every, (v) => { ask.every = v; }, { ...id('every'), ...whole })), ...ctx.field(tr('sky.first'), ctx.numIn(ask.first, (v) => { ask.first = v; }, { ...id('first'), ...whole })), ...ctx.field(tr('sky.spans', { n }), spans)), note(tr('sky.start'), 'skyStart')] : [note(tr('sky.nospan'), 'skyNone')]),
      el('div', { className: 'dc-actions' }, ...(n ? [btn('sky.put', 'skyPut', () => { if (spans.getAttribute('aria-invalid') === 'true') { ctx.print(tr('sky.spans.bad', { n })); spans.focus(); return; } evenly(w, m); }), btn('sky.draw', 'skyDraw', () => draw(w.id))] : []), ...(L.length || w.sky ? [btn('sky.off', 'skyOff', () => out(w))] : [])),
      ...(L.length || w.sky ? [note(tr('sky.step'), 'skyStep'), el('div', { className: 'dc-props' }, ...ctx.field(tr('sky.made'), ctx.textIn(q.made || '', (v) => put({ sky: { made: v.trim() || null } }), { ...id('made'), max: LIMITS.name })), ...ctx.field(mm('sky.t'), ctx.numIn(q.t ?? NaN, (v) => put({ sky: { t: none(v) } }), { ...id('t'), min: RANGE.t[0], max: RANGE.t[1], empty: true })),
        ...ctx.field(tr('sky.kg'), ctx.numIn(q.kg ?? NaN, (v) => put({ sky: { kg: none(v) } }), { ...id('kg'), min: RANGE.kg[0], max: RANGE.kg[1], empty: true })), ...ctx.field(tr('sky.colour'), ctx.textIn(q.colour || '', (v) => put({ sky: { colour: v.trim() || null } }), { ...id('colour'), max: LIMITS.name })))] : []), ...rows);
  }
  const snap = (m, box) => { const at = skyAt(m, box); if (!at) ctx.print(tr('sky.none.here')); return at; };
  return { section, snap, kinds: (m, all) => (m && can(m) ? [...all, 'skylight'] : all), unfold: () => { open = true; } };
}
