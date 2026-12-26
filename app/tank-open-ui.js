/* SPDX-License-Identifier: Apache-2.0 */
/**
 * tank-open-ui.js — the openings of a tank in its form (gen-ui.js): the list where they are put in, changed and taken out, with the usual ones ready to add, and the table of what was made of them.
 *
 *   openList(draft, { selectIn, numIn, textIn, field, materialOptions, print, change, spot }) → [nodes] for the group 'tank-open'      draft.openings: the list as it is kept (tank-open.js), draft['open.mat'], draft['open.pipe']
 *       change(focus): the form again after a change; focus: the field that gets it          spot(kind, size) → an opening with a free place, null when there is none, false when the form cannot be read
 *   openBox(list, sys) → the table of stats.open (gen-tank-open.js)
 */
import { t as tr } from './i18n.js';
import { el } from './ui-util.js';
import { SIZES, OWN, bigger } from './tank/openings.js';
import { OPEN_KINDS, OPEN_PADS, OPEN_RANGE, MOST_OPEN, PIPE_STEELS, TAG, nextTag } from './tank-open.js';
import { kindName, openName, openRow, openFails, partName } from './tank/open-words.js';

const U = 'gen.tank.openui.', first = (s) => s.charAt(0).toUpperCase() + s.slice(1);
/** The usual ones: one button each. */
const USUAL = [['man', '600'], ['noz', '3'], ['noz', '4'], ['noz', '6'], ['cpl', '1']];

export function openList(d, { selectIn, numIn, textIn, field, materialOptions, print, change, spot }) {
  const list = d.openings, out = [], mark = (i, key) => { i.dataset.genField = 'open.' + key; return i; };
  const button = (label, data, onclick, cls = 'btn-line') => el('button', { type: 'button', className: cls + ' btn-sm-dc', dataset: data, onclick }, label);
  const add = (kind, size) => { if (list.length >= MOST_OPEN) { print(tr(U + 'most', { max: MOST_OPEN })); return; } const o = spot(kind, size); if (o === false) { print(tr(U + 'bad-form')); return; } if (!o) { print(tr(U + 'full')); return; } list.push(o); print(tr(U + 'added', { name: openName(o, tr) })); change(`open.${o.tag}.z`); };
  out.push(el('div', { className: 'dc-actions', role: 'group', 'aria-label': tr(U + 'add'), dataset: { openAdd: '' } }, ...USUAL.map(([kind, size]) => button(`+ ${first(kindName({ kind, size }, tr))}`, { openAdd: `${kind}.${size}` }, () => add(kind, size)))));
  if (!list.length) { out.push(el('p', { className: 'dc-note' }, tr(U + 'none'))); return out; }
  for (const o of list) {
    const p = el('div', { className: 'dc-props' }), put = (key, i, k = key) => p.append(...field(tr(U + k), mark(i, `${o.tag}.${key}`))), num = (key, o2 = {}) => put(key, numIn(o[key], (v) => { o[key] = Number.isFinite(v) ? v : null; change(); }, { min: OPEN_RANGE[key][0], max: OPEN_RANGE[key][1], ...o2 }));
    const tag = textIn(o.tag, (v) => { const s = String(v).trim().toUpperCase(); if (s === o.tag) { tag.value = s; return; } if (!TAG.test(s) || list.some((q) => q !== o && q.tag === s)) { print(tr(U + 'tag-bad', { text: String(v).trim() })); tag.value = o.tag; return; } o.tag = s; change(`open.${s}.tag`); }, { max: 6 }); put('tag', tag);
    put('kind', selectIn(OPEN_KINDS.map((k) => [k, tr(U + 'kind.' + k)]), o.kind, (k) => { const was = new RegExp('^[MNC]\\d+$').test(o.tag); o.kind = k; o.size = k === 'man' ? '600' : SIZES[k].includes(o.size) ? o.size : k === 'noz' ? '4' : '1'; delete o.own; o.proj = null; if (was) o.tag = nextTag(list.filter((q) => q !== o), k); change(`open.${o.tag}.kind`); }));
    put('size', selectIn(SIZES[o.kind].map((s) => [s, first(kindName({ kind: o.kind, size: s }, tr))]), o.size, (v) => { o.size = v; delete o.own; change(); }));
    num('z'); num('at'); num('proj', { empty: true }); if (bigger(o.kind, o.size)) put('pad', selectIn(OPEN_PADS.map((k) => [k, tr(U + 'pad.' + k)]), o.pad, (v) => { o.pad = v; change(); }));
    const q = el('div', { className: 'dc-props' }); for (const k of OWN[o.kind]) q.append(...field(first(partName(k, tr)) + (k === 'n' ? '' : ' (mm)'), mark(numIn(o.own?.[k] ?? null, (v) => { const own = { ...o.own }; if (Number.isFinite(v)) own[k] = k === 'n' ? Math.round(v) : v; else delete own[k]; if (Object.keys(own).length) o.own = own; else delete o.own; change(); }, { min: OPEN_RANGE[k][0], max: OPEN_RANGE[k][1], empty: true, ...(k === 'n' ? { int: true } : {}) }), `${o.tag}.own.${k}`)));   // i18n-ignore: units
    const read = d.code === 'api650-13', own = el('details', { className: 'dc-fold', open: !!o.own || !read, dataset: { openOwn: o.tag } }, el('summary', {}, tr(U + (read ? 'own' : 'own-none'))), q);
    out.push(el('fieldset', { className: 'dc-block', dataset: { openRow: o.tag } }, el('legend', { className: 'dc-sub' }, openName(o, tr)), p, own, el('div', { className: 'dc-actions' }, button(tr(U + 'remove', { name: o.tag }), { openGone: o.tag }, () => { list.splice(list.indexOf(o), 1); print(tr(U + 'gone', { name: o.tag })); change('add'); }, 'btn-line btn-danger'))));
  }
  const all = el('div', { className: 'dc-props' }), pipe = d['open.pipe']; all.append(...field(tr(U + 'mat'), mark(selectIn(materialOptions(), d['open.mat'], (v) => { d['open.mat'] = v; change(); }), 'mat')), ...field(tr(U + 'pipe'), mark(selectIn([...new Set([...PIPE_STEELS, pipe])].map((v) => [v, v]), pipe, (v) => { d['open.pipe'] = v; change(); }), 'pipe'))); out.push(all); return out;
}

export function openBox(list, sys) {
  const cell = (v, cls = '') => el('td', cls ? { className: cls } : {}, v), fails = openFails(list, sys, tr);
  return el('details', { className: 'dc-fold', open: true, dataset: { tankOpen: '' } }, el('summary', {}, tr(U + 'table')), el('div', { className: 'dc-tank-table' }, el('table', { className: 'dc-table' }, el('thead', {}, el('tr', {}, ...['tag', 'what', 'ok', 'where', 'gaps', 'steel'].map((k) => el('th', { scope: 'col' }, tr(U + 'col.' + k))))),
    el('tbody', {}, ...list.map((q) => { const r = openRow(q, sys, tr); return el('tr', { dataset: { opening: r.tag } }, el('th', { scope: 'row' }, r.tag), cell(first(r.what)), cell(tr(U + 'ok.' + (r.ok === null ? 'unread' : r.ok ? 'yes' : 'no')), r.ok === false ? 'dc-tank-no' : ''), cell(r.where), cell(r.gaps), cell(r.steel)); })))),
    ...(fails.length ? [el('ul', { className: 'dc-msgs' }, ...fails.map(([who, s]) => el('li', { className: 'is-warn' }, `${who}: ${s}`)))] : []));
}
