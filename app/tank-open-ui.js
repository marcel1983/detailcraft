/* SPDX-License-Identifier: Apache-2.0 */
/**
 * tank-open-ui.js — the openings of a tank in its form (gen-ui.js): the list where they are put in, changed and taken out, with the usual ones ready to add, and the table of what was made of them.
 *
 *   openList(draft, { selectIn, textIn, field, materialOptions, print, change, spot, plate, bad, refuse }) → [nodes] for the group 'tank-open'      draft.openings: the list as it is kept (tank-open.js), draft['open.mat'], draft['open.pipe']
 *       change(focus): the form again after a change; focus: the field that gets it          spot(kind, size) → openPlace's answer (gen-tank-open.js), false when the form cannot be read
 *       plate() → the first course as it is worked out, for the table by family
 *       bad, refuse(key, input, text, why): what was typed that is no figure for its field, as gen-ui.js keeps it: the field shows it again, and nothing is made while there is one
 *       each opening is a row that opens with its fields: it stays open or closed while the form is changed. The table of sizes by family: tank-open-table.js
 *   openBox(list, sys) → the table of stats.open (gen-tank-open.js), and the one of their area of reinforcement
 */
import { t as tr } from './i18n.js';
import { el } from './ui-util.js';
import { numSaid } from './num-box.js';
import { SIZES, OWN, bigger } from './tank/openings.js';
import { OPEN_KINDS, OPEN_PADS, OPEN_RANGE, MOST_OPEN, PIPE_STEELS, TAG, nextTag } from './tank-open.js';
import { openFamilies } from './tank-open-table.js';
import { areaBrief } from './tank/open-area-words.js';
import { kindName, openName, openRow, openFails, okText, partName } from './tank/open-words.js';

const U = 'gen.tank.openui.', first = (s) => s.charAt(0).toUpperCase() + s.slice(1);
/** Which rows of a list are open: { tag: true | false }; without an answer they are while there are few. */
const ROWS = new WeakMap(), FEW = 2;
/** The usual ones: one button each. */
const USUAL = [['man', '600'], ['noz', '3'], ['noz', '4'], ['noz', '6'], ['cpl', '1']];

export function openList(d, { selectIn, textIn, field, materialOptions, print, change, spot, plate, bad = new Map(), refuse = () => {} }) {
  const list = d.openings, shown = ROWS.get(list) || ROWS.set(list, Object.create(null)).get(list), out = [], mark = (i, key) => { i.dataset.genField = 'open.' + key; return i; };
  const button = (label, data, onclick, cls = 'btn-line') => el('button', { type: 'button', className: cls + ' btn-sm-dc', dataset: data, onclick }, label);
  const add = (kind, size) => { if (list.length >= MOST_OPEN) { print(tr(U + 'most', { max: MOST_OPEN })); return; } const got = spot(kind, size); if (!got) { print(tr(U + 'bad-form')); return; } const { o, how } = got; if (!o) { print(tr(U + 'full')); return; } list.push(o); shown[o.tag] = true; print(tr(U + 'added', { name: openName(o, tr) }) + (how === 'free' ? '' : ' ' + tr(U + 'added-' + how))); change(`open.${o.tag}.z`); };
  /** A box of figures that keeps what it could not read. */
  const box = (o, key, label, value, put, opt) => { const k = `open.${o.tag}.${key}`, i = mark(numSaid(refuse, k, `${o.tag}, ${label}`, value, (v) => { bad.delete(k); put(v); change(); }, opt), `${o.tag}.${key}`); if (bad.has(k)) { i.value = bad.get(k)[0]; i.setAttribute('aria-invalid', 'true'); } return i; }, forget = (o, more = '') => { for (const k of [...bad.keys()]) if (k.startsWith(`open.${o.tag}.${more}`)) bad.delete(k); };
  out.push(el('div', { className: 'dc-actions', role: 'group', 'aria-label': tr(U + 'add'), dataset: { openAdd: '' } }, ...USUAL.map(([kind, size]) => button(`+ ${first(kindName({ kind, size }, tr))}`, { openAdd: `${kind}.${size}` }, () => add(kind, size)))));
  const fam = openFamilies(d, add, plate); if (fam) out.push(fam);
  if (!list.length) { out.push(el('p', { className: 'dc-note' }, tr(U + 'none'))); return out; }
  for (const o of list) {
    const p = el('div', { className: 'dc-props' }), put = (key, i, k = key) => p.append(...field(tr(U + k), mark(i, `${o.tag}.${key}`))), num = (key, o2 = {}) => put(key, box(o, key, tr(U + key), o[key], (v) => { o[key] = Number.isFinite(v) ? v : null; }, { min: OPEN_RANGE[key][0], max: OPEN_RANGE[key][1], ...o2 }));
    const tag = textIn(o.tag, (v) => { const s = String(v).trim().toUpperCase(); if (s === o.tag) { tag.value = s; return; } if (!TAG.test(s) || list.some((q) => q !== o && q.tag === s)) { print(tr(U + 'tag-bad', { text: String(v).trim() })); tag.value = o.tag; return; } for (const [k, v] of [...bad]) if (k.startsWith(`open.${o.tag}.`)) { bad.delete(k); bad.set(`open.${s}.` + k.slice(6 + o.tag.length), v); } shown[s] = true; delete shown[o.tag]; o.tag = s; change(`open.${s}.tag`); }, { max: 6 }); put('tag', tag);
    put('kind', selectIn(OPEN_KINDS.map((k) => [k, tr(U + 'kind.' + k)]), o.kind, (k) => { forget(o); const was = new RegExp('^[MNC]\\d+$').test(o.tag); o.kind = k; o.size = k === 'man' ? '600' : SIZES[k].includes(o.size) ? o.size : k === 'noz' ? '4' : '1'; delete o.own; o.proj = null; if (was) o.tag = nextTag(list.filter((q) => q !== o), k); shown[o.tag] = true; change(`open.${o.tag}.kind`); }));
    put('size', selectIn(SIZES[o.kind].map((s) => [s, first(kindName({ kind: o.kind, size: s }, tr))]), o.size, (v) => { forget(o, 'own.'); o.size = v; delete o.own; change(); }));
    num('z'); num('at'); num('proj', { empty: true }); if (bigger(o.kind, o.size, o.own?.od)) put('pad', selectIn(OPEN_PADS.map((k) => [k, tr(U + 'pad.' + k)]), o.pad, (v) => { o.pad = v; change(); }));
    const q = el('div', { className: 'dc-props' }); for (const k of OWN[o.kind]) { const label = first(partName(k, tr)) + (k === 'n' ? '' : ' (mm)'); q.append(...field(label, box(o, 'own.' + k, label, o.own?.[k] ?? null, (v) => { const own = { ...o.own }; if (Number.isFinite(v)) own[k] = k === 'n' ? Math.round(v) : v; else delete own[k]; if (Object.keys(own).length) o.own = own; else delete o.own; }, { min: OPEN_RANGE[k][0], max: OPEN_RANGE[k][1], empty: true, ...(k === 'n' ? { count: true } : {}) }))); }   // i18n-ignore: units
    const read = d.code === 'api650-13', own = el('details', { className: 'dc-fold', open: !!o.own || !read, dataset: { openOwn: o.tag } }, el('summary', {}, tr(U + (read ? 'own' : 'own-none'))), q);
    const wrong = [...bad.keys()].some((k) => k.startsWith(`open.${o.tag}.`)), tag1 = o.tag, row = el('details', { className: 'dc-fold dc-block', open: wrong || (shown[o.tag] ?? list.length <= FEW), dataset: { openRow: o.tag } }, el('summary', {}, el('strong', {}, openName(o, tr)), '  ' + tr(U + 'row', { z: o.z ?? '-', at: o.at ?? '-' })), p, own, el('div', { className: 'dc-actions' }, button(tr(U + 'remove', { name: o.tag }), { openGone: o.tag }, () => { forget(o); list.splice(list.indexOf(o), 1); print(tr(U + 'gone', { name: o.tag })); change('add'); }, 'btn-line btn-danger'))); row.addEventListener('toggle', () => { shown[tag1] = row.open; }); out.push(row);
  }
  const all = el('div', { className: 'dc-props' }), pipe = d['open.pipe']; all.append(...field(tr(U + 'mat'), mark(selectIn(materialOptions(), d['open.mat'], (v) => { d['open.mat'] = v; change(); }), 'mat')), ...field(tr(U + 'pipe'), mark(selectIn([...new Set([...PIPE_STEELS, pipe])].map((v) => [v, v]), pipe, (v) => { d['open.pipe'] = v; change(); }), 'pipe'))); out.push(all); return out;
}

export function openBox(list, sys) {
  const cell = (v, cls = '') => el('td', cls ? { className: cls } : {}, v), fails = openFails(list, sys, tr), A = areaBrief(list, sys, tr);
  return el('details', { className: 'dc-fold', open: true, dataset: { tankOpen: '' } }, el('summary', {}, tr(U + 'table')), el('div', { className: 'dc-tank-table' }, el('table', { className: 'dc-table' }, el('thead', {}, el('tr', {}, ...['tag', 'what', 'ok', 'where', 'gaps', 'steel'].map((k) => el('th', { scope: 'col' }, tr(U + 'col.' + k))))),
    el('tbody', {}, ...list.map((q) => { const r = openRow(q, sys, tr); return el('tr', { dataset: { opening: r.tag } }, el('th', { scope: 'row' }, r.tag), cell(first(r.what)), cell(okText(r, tr), r.ok === false ? 'dc-tank-no' : ''), cell(r.where), cell(r.gaps), cell(r.steel)); })))),
    ...(A.rows.length ? [el('h4', { className: 'dc-sub' }, A.title), el('div', { className: 'dc-tank-table', dataset: { tankOpenArea: '' } }, el('table', { className: 'dc-table' }, el('thead', {}, el('tr', {}, ...A.head.map((k) => el('th', { scope: 'col' }, k)))), el('tbody', {}, ...A.rows.map((r) => el('tr', {}, el('th', { scope: 'row' }, r.cells[0]), ...r.cells.slice(1).map((v, i, l) => cell(v, r.ok === false && (!i || i === l.length - 1) ? 'dc-tank-no' : ''))))))), ...A.notes.map((s) => el('p', { className: 'dc-note' }, s))] : []),
    ...(fails.length ? [el('ul', { className: 'dc-msgs' }, ...fails.map(([who, s]) => el('li', { className: 'is-warn' }, `${who}: ${s}`)))] : []));
}
