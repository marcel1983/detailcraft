/* SPDX-License-Identifier: Apache-2.0 */
/**
 * cover/shape-ask.js — the questions about the sheet profiles of a project: what changes when one that sheets are made of is changed, and what they become when it is deleted. And the small things the windows of the profiles share.
 *
 *   mountShapeAsks(ctx) → { askWith, units() → unit-box.js, btn, nf, change(id, shape, name) → 'same' | 'cancel' | 'go' | 'new', remove(id) → was it deleted }
 *   ctx: { ST, print, edit, ask, root, restoreFocus, storage, download, fileHost, dims }
 *     change   counts first (shape-use.js changeOf) and shows each surface: how many sheets, the longest and the weight, before and after; new problems; and the drawings that were issued. Nothing is changed here
 *     remove   one that nothing is made of goes at once; else it shows the surfaces and asks what they are to be made of. One step of undo
 */
import { el } from '../ui-util.js';
import { t as tr, locale } from '../i18n.js';
import { SHAPES, shapeOf } from './shapes.js';
import { changeOf, usesOf } from './shape-use.js';
import { coverName, shapeName, problemSays } from './cover-words.js';
import { reshape } from './place.js';
import { unitsOf } from './unit-box.js';
import { weightText, weightUnit, lenText, unitText } from '../dim-style.js';

const NS = 'http://www.w3.org/2000/svg';
/** A scene of shape-draw.js on an <svg>. */
export function sceneOn(svg, scene) {
  svg.setAttribute('viewBox', `0 0 ${scene.w} ${scene.h}`);
  svg.replaceChildren(...scene.items.map((q) => { const n = document.createElementNS(NS, q.k === 'text' ? 'text' : 'polyline'); n.setAttribute('class', 'dc-sp-' + q.c); if (q.k === 'text') { n.setAttribute('x', String(q.x)); n.setAttribute('y', String(q.y)); n.setAttribute('text-anchor', q.at); n.textContent = q.s; } else n.setAttribute('points', q.pts.map((p) => p.join(',')).join(' ')); return n; }));
  return svg;
}
export const newSvg = (cls, label) => { const s = document.createElementNS(NS, 'svg'); s.setAttribute('class', cls); if (label) { s.setAttribute('role', 'img'); s.setAttribute('aria-label', label); } else s.setAttribute('aria-hidden', 'true'); return s; };
/** The shapes that sheets of a roof or a wall may be made of: [key, name]. */
export const shapesToLay = (own = []) => [...Object.values(SHAPES).filter((s) => s.form !== 'deck').map((s) => [s.key, s.name]), ...own.filter((s) => s.use.some((u) => u !== 'deck')).map((s) => [s.id, s.name])];

export function mountShapeAsks(ctx) {
  const { ST, root } = ctx, S = () => ST.model.state, nf = (v, d = 0) => Number(v).toLocaleString(locale(), { maximumFractionDigits: d }), U = () => unitsOf(ctx.dims());
  const btn = (label, onclick, { cls = 'btn-line', off = false, data = {}, title } = {}) => el('button', { type: 'button', className: cls + ' btn-sm-dc', disabled: off, dataset: data, title, onclick }, label);
  /** A question with more than a sentence: → the key of the button. */
  function askWith({ title, body, buttons, wide = false, data = {} }) {
    return new Promise((done) => {
      const from = document.activeElement; let said = 'cancel'; const dlg = el('dialog', { className: 'dc-dialog dc-sp-ask' + (wide ? ' is-wide' : ''), 'aria-labelledby': 'dc-sp-ask-h', dataset: data }, el('div', { className: 'dc-dlg' }, el('div', { className: 'dc-dlg-head dlg-head-cc' }, el('h2', { className: 'dc-h', id: 'dc-sp-ask-h' }, title)), el('div', { className: 'dlg-body-cc dc-sp-askbody' }, ...body),
        el('div', { className: 'dc-dlg-foot dlg-foot-cc' }, ...buttons.map(([key, label, cls]) => btn(label, () => { said = key; dlg.close(); }, { cls, data: { key } })))));
      dlg.addEventListener('close', () => { dlg.remove(); if (from?.isConnected) from.focus(); done(said); }); root.append(dlg); dlg.showModal(); dlg.querySelector('button[data-key="cancel"]')?.focus();
    });
  }
  const kilos = (u, v) => (v === null ? tr('cover.none') : u.run(() => `${nf(Number(weightText(v, 1)), 1)} ${weightUnit()}`)), long = (u, v) => (u.ft ? u.run(() => unitText(lenText(v))) : tr('cover.mm', { v: nf(v) }));
  function tableOf(plan) {
    const u = U(), covers = S().covers || [], cells = (a, b) => [...[[String(a.n), String(b.n)], [long(u, a.longest), long(u, b.longest)], [kilos(u, a.weight), kilos(u, b.weight)]].flatMap(([x, y]) => [el('td', {}, x), el('td', { className: x === y ? '' : 'is-new' }, y)])], head = ['cover.sum.k.n', 'cover.sum.k.longest', 'cover.sum.k.weight'];
    return el('div', { className: 'dc-scroll' }, el('table', { className: 'dc-table', dataset: { spPlan: '' } }, el('thead', {}, el('tr', {}, el('th', { rowSpan: 2 }, tr('cover.sp.surface')), ...head.map((k) => el('th', { colSpan: 2 }, tr(k)))), el('tr', {}, ...head.flatMap(() => [el('th', {}, tr('cover.sp.before')), el('th', {}, tr('cover.sp.after'))]))),
      el('tbody', {}, ...plan.uses.slice(0, 200).map((q) => el('tr', { dataset: { spUse: q.id } }, el('th', { scope: 'row' }, coverName(covers.find((w) => w.id === q.id) || {}, covers) + (q.same ? ' (' + tr('cover.sp.same') + ')' : '')), ...cells(q.before, q.after))), ...(plan.uses.length > 1 ? [el('tr', { className: 'is-sum' }, el('th', { scope: 'row' }, tr('cover.sp.all')), ...cells(plan.before, plan.after))] : []))));
  }
  async function change(id, shape, name) {
    const plan = changeOf(S(), ST.built, id, shape); if (!plan.ok || (!plan.changed && !plan.uses.some((q) => q.worse.length))) return 'same';
    const covers = S().covers || [], bad = plan.uses.flatMap((q) => (q.says || []).map((p) => coverName(covers.find((w) => w.id === q.id) || {}, covers) + ': ' + U().run(() => problemSays(p, covers))));
    return askWith({ title: tr('cover.sp.change.title', { name }), wide: true, data: { spChange: '' }, body: [el('p', {}, plan.changed ? tr('cover.sp.change.text', { n: plan.changed }) : tr('cover.sp.change.only-bad')), tableOf(plan), ...(bad.length ? [el('p', { className: 'dc-note is-hard' }, tr('cover.sp.change.bad')), el('ul', { className: 'dc-msgs' }, ...bad.slice(0, 12).map((s) => el('li', { className: 'is-hard' }, s)))] : []),
      ...(plan.issued.length ? [el('p', { className: 'dc-note is-hard', dataset: { spIssued: '' } }, tr('cover.sp.change.issued', { n: plan.issued.length, list: plan.issued.slice(0, 20).join(', ') }))] : plan.uses.some((q) => q.issued && !q.same) ? [el('p', { className: 'dc-note is-hard', dataset: { spIssued: '' } }, tr('cover.sp.change.issued.some'))] : []), el('p', { className: 'dc-note' }, tr('cover.sp.change.undo'))],
      buttons: [['cancel', tr('app.ask.cancel'), 'btn-line'], ['new', tr('cover.sp.change.new'), 'btn-line'], ['go', tr('cover.sp.change.go'), 'btn-plot']] });
  }
  async function remove(id) {
    const model = ST.model, s = (S().coverShapes || []).find((q) => q.id === id); if (!s) return false; const uses = usesOf(S(), id), done = () => { ctx.print(tr('cover.sp.deleted', { name: s.name })); return true; };
    if (!uses.length) return ctx.edit(tr('cover.sp.undo.delete', { name: s.name }), (tx) => { tx.removeCoverShape(id); return true; }) !== null && done();
    const covers = S().covers || [], list = shapesToLay((S().coverShapes || []).filter((q) => q.id !== id)).filter(([k]) => shapeOf(k, S().coverShapes)?.cover), pick = el('select', { className: 'dc-select', id: 'dc-sp-instead' }, el('option', { value: '' }, tr('cover.sp.delete.choose')), ...list.map(([k, n]) => el('option', { value: k }, n)));
    const issued = uses.some((x) => (S().issues || []).some((q) => q.sheet === 'cover:' + x || q.sheet?.startsWith('cover:' + x + ':')));
    const say = await askWith({ title: tr('cover.sp.delete.title', { name: s.name }), data: { spDelete: '' }, body: [el('p', {}, tr('cover.sp.delete.text', { n: uses.length })), el('ul', { className: 'dc-msgs' }, ...uses.slice(0, 20).map((x) => el('li', {}, coverName(covers.find((w) => w.id === x), covers)))), el('label', { for: 'dc-sp-instead' }, tr('cover.sp.delete.instead')), ' ', pick, ...(issued ? [el('p', { className: 'dc-note is-hard' }, tr('cover.sp.change.issued.some'))] : [])],
      buttons: [['cancel', tr('app.ask.cancel'), 'btn-line'], ['go', tr('cover.sp.delete.go'), 'btn-line btn-danger']] });
    if (say !== 'go') return false; if (!pick.value) { ctx.print(tr('cover.sp.delete.none')); await ctx.ask({ title: tr('cover.sp.delete.title', { name: s.name }), text: tr('cover.sp.delete.none'), buttons: [['cancel', tr('own.ok'), 'btn-plot']] }); return false; }
    if (ST.model !== model || !(S().coverShapes || []).some((q) => q.id === id)) return false; const to = pick.value;
    return ctx.edit(tr('cover.sp.undo.delete', { name: s.name }), (tx) => { for (const w of (S().covers || []).filter((q) => q.shape === id)) tx.editCover(w.id, reshape(w, to, S().coverShapes)); tx.removeCoverShape(id); return true; }) !== null && done();
  }
  return { askWith, change, remove, units: U, btn, nf, nameOf: (k) => shapeName(k, S().coverShapes) };
}
