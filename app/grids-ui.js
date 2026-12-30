/* SPDX-License-Identifier: Apache-2.0 */
/**
 * grids-ui.js — the further grids in the left panel (grids.js): the list, the form to add or change one, and the levels each grid stands on.
 * mountGrids(ctx) is called once by start(); render() after the model changed, reset() when another one was opened.
 */
import { el } from './ui-util.js';
import { t as tr } from './i18n.js';
import { fieldsForm } from './form-merge.js';
import { gridsOf, gridPoint, rowOf, raysOf, ringsOf, spacingText } from './grids.js';
import { gridShifts } from './follow-lines.js';

const show = (v) => String(Math.round(v * 1000) / 1000 + 0);

export function mountGrids(ctx) {
  const { ST, ui, print, edit } = ctx, s = () => ST.model.state;
  let draft = null;   // the form while it is open: { id | null, … as typed }

  const fresh = () => { const taken = new Set((s().moreGrids || []).map((g) => g.name.toUpperCase())); let k = 2; while (taken.has('G' + k)) k++; const x = s().grids.x, y = s().grids.y; return { id: null, name: 'G' + k, kind: 'rect', x0: x.length ? show(x[x.length - 1].at + 6000) : '0', y0: y.length ? show(y[0].at) : '0', turn: '30', cross: '90', xs: '', xg: '', ys: '', yg: '', levels: null }; };
  /** A grid as the form has it: its zero where its first two lines meet (a radial one: its center, the first ray by its angle). */
  function typedOf(g) {
    const G = gridsOf(s()).find((q) => q.id === g.id), rad = g.kind === 'radial', o = rad ? g.at : gridPoint(G, g.x[0].at, g.y[0].at);
    return { id: g.id, name: g.name, kind: g.kind, x0: show(o[0]), y0: show(o[1]), turn: show(g.turn + (rad ? g.x[0].at : 0)), cross: show(g.cross ?? 90), xs: g.x.map((l) => l.label).join(' '), xg: spacingText(g.x), ys: g.y.map((l) => l.label).join(' '), yg: rad ? g.y.map((l) => show(l.at)).join(' ') : spacingText(g.y), levels: g.levels ? [...g.levels] : null };
  }
  function read(d) {
    const num = (text, key) => { const r = ctx.readNum(String(text)); if (!r.ok) throw new Error(tr('grids.err.' + key)); return r.value; }, rad = d.kind === 'radial';
    return { name: d.name, kind: d.kind, at: [num(d.x0, 'zero'), num(d.y0, 'zero')], turn: num(d.turn, 'turn'), ...(rad ? {} : { cross: num(d.cross, 'cross-number') }), x: rad ? raysOf(d.xs, d.xg) : rowOf(d.xs, d.xg, tr('grids.which.x')), y: rad ? ringsOf(d.ys, d.yg) : rowOf(d.ys, d.yg, tr('grids.which.y')), ...(d.levels ? { levels: d.levels } : {}) };
  }
  const btn = (label, onclick, data = {}) => el('button', { type: 'button', className: 'btn-line btn-sm-dc', onclick, dataset: data }, label);
  /** Which levels, as ticks; onSet(names or null = all). */
  function levelTicks(on, onSet, id) {
    const names = s().levels.map((l) => l.name), set = new Set(on || names);
    return el('div', { className: 'dc-ticks span', role: 'group', 'aria-label': tr('grids.f.levels') }, ...names.map((n, i) => el('label', { className: 'dc-tick' }, el('input', { type: 'checkbox', id: id + i, checked: set.has(n), onchange: (e) => { if (e.target.checked) set.add(n); else set.delete(n); onSet(set.size === names.length ? null : names.filter((q) => set.has(q))); } }), ' ' + n)));
  }
  function form() {
    const d = draft, rad = d.kind === 'radial', f = el('form', { className: 'dc-props dc-block', dataset: { gridEdit: '' } }, el('p', { className: 'dc-sub span' }, tr(d.id ? 'grids.change' : 'grids.new')));
    const text = (key, label, o = {}) => { const i = el('input', { type: 'text', className: 'dc-input', id: 'dc-mg-' + key, value: d[key], autocomplete: 'off', spellcheck: false, maxLength: o.max || 500, placeholder: o.ph || '' }); i.addEventListener('input', () => { d[key] = i.value; }); return ctx.field(label, i); };
    f.append(...text('name', tr('grids.f.name'), { max: 8 }), ...ctx.field(tr('grids.f.kind'), ctx.selectIn([['rect', tr('grids.kind.rect')], ['radial', tr('grids.kind.radial')]], d.kind, (v) => { d.kind = v; if (v === 'radial' && !d.xs) d.turn = '0'; draw(); }, { id: 'dc-mg-kind' })),
      ...text('x0', tr(rad ? 'grids.f.cx' : 'grids.f.x0')), ...text('y0', tr(rad ? 'grids.f.cy' : 'grids.f.y0')),
      el('div', { className: 'span dc-row' }, btn(tr('grids.pick'), () => ctx.pickPoint(tr(rad ? 'grids.pick.center' : 'grids.pick.zero'), (p) => { d.x0 = show(p[0]); d.y0 = show(p[1]); if (draft !== d) draft = d; draw(); print(tr('grids.picked', { x: d.x0, y: d.y0 })); }), { gridPick: '' })),
      ...text('turn', tr(rad ? 'grids.f.turn.ray' : 'grids.f.turn')), ...(rad ? [] : text('cross', tr('grids.f.cross'))),
      ...text('xs', tr(rad ? 'grids.f.rays' : 'grids.f.xs'), { ph: rad ? 'R1 R2 R3' : '11 12 13' }), ...text('xg', tr(rad ? 'grids.f.angles' : 'grids.f.xg'), { ph: rad ? '30 30' : '6000 6000' }),   // i18n-ignore: labels and numbers
      ...text('ys', tr(rad ? 'grids.f.rings' : 'grids.f.ys'), { ph: rad ? 'T U' : 'P Q' }), ...text('yg', tr(rad ? 'grids.f.radii' : 'grids.f.yg'), { ph: rad ? '4000 8000' : '7000' }),   // i18n-ignore: labels and numbers
      el('p', { className: 'dc-note span' }, tr(rad ? 'grids.note.radial' : 'grids.note.rect')));
    if (s().levels.length > 1) f.append(el('p', { className: 'k span' }, tr('grids.f.levels')), levelTicks(d.levels, (v) => { d.levels = v; }, 'dc-mg-lv'));
    f.append(el('div', { className: 'span dc-row' }, el('button', { type: 'submit', className: 'btn-line btn-sm-dc' }, tr(d.id ? 'grids.save' : 'grids.add')), btn(tr('app.ask.cancel'), () => { draft = null; draw(); })));
    f.addEventListener('submit', async (e) => {
      e.preventDefault(); const typed = structuredClone(d); let r, g;
      const readIn = () => { const there = typed.id && (s().moreGrids || []).find((q) => q.id === typed.id); r = there ? fieldsForm(typed.was, typed, typedOf(there), [['xs', 'xg'], ['ys', 'yg'], ['x0', 'y0', 'turn', 'kind', 'cross']]) : { form: typed }; g = read(r.form); if (g.levels && !g.levels.length) throw new Error(tr('grids.err.levels')); return g; };   // what others did to it since the form was opened stays
      try { readIn(); } catch (err) { print(err.message); return; }
      const res = d.id ? await ctx.follow({ undo: tr('grids.undo.change'), what: 'grid', make: () => { const G = readIn(), q = gridShifts(s(), typed.id, G); return { change: (tx) => tx.putGrid(G, typed.id), shifts: q.list, unknown: q.unknown, turned: q.turned }; } }) : { r: edit(tr('grids.undo.add'), (tx) => tx.putGrid(g, null)) }, id = res?.r; if (!id) return;
      draft = null; draw(); if (ST.view) ST.view.fit();
      const G = gridsOf(s()).find((q) => q.id === id); print([tr(G.pre ? 'grids.done.named' : 'grids.done', { name: G.name, line: G.pre + G.x[0].label }), ...['kept', 'over'].filter((k) => r[k]).map((k) => tr('app.form.' + k, { list: G.name })), ...(res.said ? [res.said] : [])].join(' '));
    });
    return f;
  }
  function draw() {
    const list = s().moreGrids || [], out = [];
    if (draft?.id && !list.some((g) => g.id === draft.id)) draft = null;
    if (list.length) out.push(el('ul', { className: 'dc-list', dataset: { moreList: '' } }, ...list.map((g) => el('li', {}, el('span', {}, tr('grids.item.' + g.kind, { name: g.name, nx: g.x.length, ny: g.y.length, turn: show(g.turn) })), el('span', { className: 'dc-row' }, btn(tr('grids.edit'), () => { draft = typedOf(g); draft.was = structuredClone(draft); draw(); ui.moreGrids.querySelector('#dc-mg-name')?.focus(); }, { gridEditOf: g.id }),
      el('button', { type: 'button', className: 'shell-x', title: tr('grids.remove', { name: g.name }), 'aria-label': tr('grids.remove', { name: g.name }), onclick: () => { if (edit(tr('grids.undo.remove'), (tx) => tx.dropGrid(g.id))) print(tr('grids.removed', { name: g.name })); draw(); } }, el('i', { className: 'bi bi-x-lg', 'aria-hidden': 'true' })))))));
    if (draft) out.push(form()); else out.push(el('div', { className: 'dc-row' }, btn(tr('grids.new'), () => { draft = fresh(); draw(); ui.moreGrids.querySelector('#dc-mg-name')?.focus(); }, { gridNew: '' })));
    if (s().levels.length > 1 && (list.length || s().gridLevels)) out.push(el('p', { className: 'dc-sub' }, tr('grids.main.levels')), levelTicks(s().gridLevels, (v) => { if (edit(tr('grids.undo.levels'), (tx) => tx.setGridLevels(v && v.length ? v : v ? [] : null)) === null) draw(); }, 'dc-g1-lv'));
    ui.moreGrids.replaceChildren(el('p', { className: 'dc-sub' }, tr('grids.title')), ...out);
  }
  return { render: () => { if (!ui.moreGrids.contains(ui.moreGrids.ownerDocument.activeElement)) draw(); }, reset: () => { draft = null; } };
}
