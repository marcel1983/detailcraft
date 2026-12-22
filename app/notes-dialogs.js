/* SPDX-License-Identifier: Apache-2.0 */
/**
 * notes-dialogs.js — the windows of notes-ui.js. Each is made when it opens, over the drawings window, and gone when it closes. Texts reach the page as text only (ui-util.js el).
 *
 *   openDialog(root, { title, body, buttons, wide }) → { dlg, tell(text), close(value), done: Promise<value> }; buttons: [[value | fn, label, main?]], Escape gives null
 *   noteDialog(root, rec, { fresh, library }) → Promise<the record with its text and look, or null>
 *   shapeDialog(root, rec) → Promise<the record, or null>
 *   weldDialog(root, weld, { title, h, units, words }) → Promise<{ weld, h } or null>: both sides, with a live preview. units: 'mm' | 'ftin', the sheet's
 *   askDialog(root, { title, text, buttons }) → Promise<value or null>
 *   libraryDialog(root, library, { download }) → Promise: the standard notes, to change, remove, save to a file and read from one
 *   library = { list(), keep(list) → was it kept }
 */
import { t as tr } from './i18n.js';
import { el } from './ui-util.js';
import { readNum } from './numtext.js';
import { withUnits, lenText } from './dim-style.js';
import { WELD_TYPES, cleanWeld } from './sheet-state.js';
import { WELD_FIELDS, sideOf, weldHints, drawWeld } from './weld-symbol.js';
import { paintSheet } from './sheet-canvas.js';
import { notesFile, readNotesFile } from './note-library.js';
import { NOTE_H, WELD_H } from './annotations.js';

let serial = 0;
const button = (label, onclick, main = false, more = {}) => el('button', { type: 'button', className: (main ? 'btn-plot' : 'btn-line') + ' btn-sm-dc', onclick, ...more }, label);

export function openDialog(root, { title, body = [], buttons = [], wide = false }) {
  const id = 'dc-note-h' + (++serial), was = document.activeElement;
  let result = null, end;
  const done = new Promise((r) => { end = r; });
  const say = el('p', { className: 'dc-note dc-note-say', role: 'status' });
  const close = (v = null) => { result = v; dlg.close(); };
  const dlg = el('dialog', { className: 'dc-dialog dc-note-dlg' + (wide ? '' : ' dc-ask'), 'aria-labelledby': id },
    el('div', { className: 'dc-dlg' },
      el('div', { className: 'dc-dlg-head dlg-head-cc' }, el('h2', { className: 'dc-h', id }, title), el('button', { type: 'button', className: 'dc-x', 'aria-label': tr('note.close'), onclick: () => close() }, el('i', { className: 'bi bi-x-lg', 'aria-hidden': 'true' }))),
      el('div', { className: 'dc-note-body' }, body), say,
      el('div', { className: 'dc-dlg-foot dlg-foot-cc' }, buttons.map(([v, label, main]) => button(label, () => (typeof v === 'function' ? v() : close(v)), main)))));
  dlg.addEventListener('keydown', (e) => e.stopPropagation());   // not the sheet's keys under it
  dlg.addEventListener('close', () => { dlg.remove(); if (was?.isConnected) was.focus({ preventScroll: true }); end(result); });
  root.append(dlg);
  dlg.showModal();
  return { dlg, close, done, tell: (s) => { say.textContent = s; } };
}
export const askDialog = (root, { title, text, buttons }) => openDialog(root, { title, body: [].concat(text).map((s) => el('p', { className: 'dc-ask-text' }, s)), buttons }).done;

const row = (label, field) => { const id = 'dc-note-f' + (++serial); field.id = id; const l = el('label', {}, label); l.htmlFor = id; return el('div', { className: 'dc-tb-row' }, l, field); };
const select = (options, value, onchange) => { const s = el('select', { className: 'dc-select', onchange: () => onchange?.(s.value) }, options.map(([v, label]) => el('option', { value: v }, label))); s.value = value; return s; };
const check = (label, on) => { const c = el('input', { type: 'checkbox' }); c.checked = !!on; return { box: el('label', { className: 'dc-note-check' }, c, ' ' + label), get on() { return c.checked; }, input: c }; };
const without = (o, ...keys) => Object.fromEntries(Object.entries(o).filter(([k]) => !keys.includes(k)));
const HEIGHTS = [2, 2.2, 2.5, 3, 3.5, 5, 7];
const heights = (now) => [...new Set([...HEIGHTS, now])].sort((a, b) => a - b).map((v) => [String(v), v + ' mm']);

export function noteDialog(root, rec, { fresh = false, library }) {
  const text = el('textarea', { className: 'dc-input dc-note-text', rows: 5, maxLength: 4000 }); text.value = rec.text || '';
  const height = select(heights(rec.h || NOTE_H), String(rec.h || NOTE_H)), align = select(['left', 'center', 'right'].map((x) => [x, tr('tb.al.' + x)]), rec.align || 'left');
  const wrap = el('input', { className: 'dc-input dc-tb-num', type: 'text', inputMode: 'decimal', value: rec.wrap ? String(rec.wrap) : '' }), bold = check(tr('note.bold'), rec.bold), box = check(tr('note.box'), rec.box);
  const own = select([], ''), fill = () => { const l = library.list(); own.replaceChildren(el('option', { value: '' }, tr(l.length ? 'note.lib.pick' : 'note.lib.none')), ...l.map((s, i) => el('option', { value: String(i) }, s.replace(/\s+/g, ' ').slice(0, 80)))); own.disabled = !l.length; own.value = ''; };
  own.setAttribute('aria-label', tr('note.lib.title'));
  own.addEventListener('change', () => { const s = library.list()[Number(own.value)]; if (own.value !== '' && s) { text.setRangeText(s, text.selectionStart, text.selectionEnd, 'end'); text.focus(); } own.value = ''; });
  fill();
  const d = openDialog(root, { title: tr(fresh ? 'note.dlg.new' : 'note.dlg.edit'), wide: true,
    body: [row(tr('note.text'), text),
      el('div', { className: 'dc-tb-row' }, el('span', {}, tr('note.lib.title')), own, button(tr('note.lib.keep'), () => {
        const s = text.value.trim();
        if (!s) { d.tell(tr('note.err.empty')); return; }
        if (library.list().includes(s)) { d.tell(tr('note.lib.there')); return; }
        d.tell(tr(library.keep([...library.list(), s]) ? 'note.lib.kept' : 'note.lib.nosave')); fill();
      })),
      row(tr('note.height'), height), row(tr('note.align'), align), row(tr('note.wrap'), wrap), el('div', { className: 'dc-tb-row' }, el('span', {}, tr('note.look')), bold.box, box.box)],
    buttons: [[null, tr('note.cancel')], [() => {
      if (!text.value.trim()) { d.tell(tr('note.err.empty')); text.focus(); return; }
      const w = wrap.value.trim() ? readNum(wrap.value) : null;
      if (w && !(w.ok && w.value >= 5 && w.value <= 2000)) { d.tell(tr('note.err.wrap')); wrap.focus(); return; }
      d.close({ ...without(rec, 'text', 'h', 'align', 'wrap', 'bold', 'box'), text: text.value.replace(/\s+$/, ''), ...(Number(height.value) !== NOTE_H ? { h: Number(height.value) } : {}), ...(align.value !== 'left' ? { align: align.value } : {}), ...(w ? { wrap: w.value } : {}), ...(bold.on ? { bold: true } : {}), ...(box.on ? { box: true } : {}) });
    }, tr(fresh ? 'note.put' : 'note.ok'), true]] });
  text.focus();
  return d.done;
}

const DASHES = { solid: null, dashed: [1.5, 1], long: [4, 1.5], center: [4, 1, 0.6, 1] };
export function shapeDialog(root, rec) {
  const pen = select([...new Set([0.18, 0.25, 0.35, 0.5, 0.7, 1, rec.w || 0.35])].sort((a, b) => a - b).map((v) => [String(v), v + ' mm']), String(rec.w || 0.35));
  const dash = select(Object.keys(DASHES).map((k) => [k, tr('note.dash.' + k)]), Object.keys(DASHES).find((k) => JSON.stringify(DASHES[k]) === JSON.stringify(rec.dash || null)) || 'dashed');
  const d = openDialog(root, { title: tr('note.dlg.shape'), body: [row(tr('note.pen'), pen), row(tr('note.dash'), dash)],
    buttons: [[null, tr('note.cancel')], [() => d.close({ ...without(rec, 'w', 'dash'), ...(Number(pen.value) !== 0.35 ? { w: Number(pen.value) } : {}), ...(DASHES[dash.value] ? { dash: DASHES[dash.value] } : {}) }), tr('note.ok'), true]] });
  return d.done;
}

const LENGTHS = new Set(['size', 'size2', 'length', 'pitch', 'root', 'S', 'E']);
export function weldDialog(root, start, { title, h = WELD_H, units = 'mm', words = [], fixedH = false } = {}) {
  const canvas = el('canvas', { className: 'dc-note-weld', role: 'img', 'aria-label': tr('note.weld.preview') }), hint = el('p', { className: 'dc-note' });
  const shown = (k, v) => (v === undefined || v === null ? '' : units === 'ftin' && LENGTHS.has(k) ? withUnits({ units }, () => lenText(v)) : String(v));
  const sides = {};
  function side(name) {
    const kept = { ...(start[name] || {}) }, fields = new Map(), body = el('div', { className: 'dc-note-fields' });
    const type = select([['', tr('note.weld.none')], ...WELD_TYPES.map((x) => [x, tr('note.weld.t.' + x)])], kept.type || '', () => { fill(); changed(); });
    type.dataset.noteType = name;
    function fill() {
      fields.clear(); body.replaceChildren();
      for (const k of WELD_FIELDS[type.value] || []) {
        let f, get;
        if (k === 'contour' || k === 'finish') { f = select([['', '—'], ...(k === 'contour' ? ['flush', 'convex', 'concave'].map((x) => [x, tr('note.weld.c.' + x)]) : ['C', 'G', 'H', 'M', 'P', 'R', 'U'].map((x) => [x, x + ' — ' + tr('note.weld.f.' + x)]))], kept[k] || '', () => { kept[k] = f.value; changed(); }); get = () => ({ v: f.value || null }); }
        else {
          const was = kept[k], text = shown(k, was);
          f = el('input', { className: 'dc-input', type: 'text', value: text, oninput: () => { const q = get(); if (!q.bad) kept[k] = q.v; changed(); } });
          get = () => { const s = f.value.trim(); if (!s) return { v: null }; if (s === text) return { v: was };   // untouched: not rounded to what is shown
            const r = readNum(s), v = r.ok ? Math.round(r.value * 100) / 100 : NaN; return (k === 'root' ? v >= 0 && v <= 100 : k === 'angle' ? v >= 1 && v <= 180 : k === 'count' ? Number.isInteger(v) && v >= 1 && v <= 9999 : v > 0 && v <= 1e5) ? { v } : { bad: true }; };
        }
        f.dataset.noteWeld = name + '.' + k;
        const q = row(tr('note.weld.' + (type.value === 'plug' && k === 'S' ? 'fill' : k)), f);
        fields.set(k, { f, get }); body.append(q);
      }
    }
    fill();
    sides[name] = { read() { if (!type.value) return { side: null }; const o = { type: type.value }; let bad = null; for (const [k, { f, get }] of fields) { const q = get(); f.setAttribute('aria-invalid', q.bad ? 'true' : 'false'); if (q.bad) bad ||= f; else if (q.v !== null && q.v !== undefined) o[k] = q.v; } return { side: sideOf(o), bad }; } };
    return el('fieldset', { className: 'dc-note-side' }, el('legend', {}, tr('note.weld.' + name)), row(tr('note.weld.type'), type), body);
  }
  const both = button(tr('note.weld.same'), () => { const a = sides.arrow.read(); if (a.bad) { a.bad.focus(); return; } start = { arrow: a.side, other: a.side ? { ...a.side } : null }; cols.replaceChildren(side('arrow'), side('other')); changed(); }), cols = el('div', { className: 'dc-note-sides' });
  const around = check(tr('note.weld.around'), start.around), field = check(tr('note.weld.field'), start.field), stagger = check(tr('note.weld.stagger'), start.stagger);
  const tail = el('input', { className: 'dc-input', type: 'text', maxLength: 80, value: start.tail || '', oninput: () => changed(), dataset: { noteWeld: 'tail' } }), height = select(heights(h), String(h), () => changed());
  for (const c of [around, field, stagger]) c.input.addEventListener('change', () => changed());
  function read() {
    const a = sides.arrow.read(), o = sides.other.read();
    return { bad: a.bad || o.bad, weld: cleanWeld({ arrow: a.side, other: o.side, around: around.on, field: field.on, stagger: stagger.on, tail: tail.value }) };
  }
  let d = null;
  function changed() {
    const { bad, weld } = read();
    hint.textContent = bad ? tr('note.weld.bad') : weld ? weldHints(weld).map((k) => tr(k)).join(' ') : '';
    if (!weld || !d) { if (d) paintSheet(canvas, { w: 90, h: 34, items: [] }); return; }
    const items = [], S = { P: (pts, o = {}) => items.push({ k: 'path', pts, w: o.w, closed: !!o.closed, fill: !!o.fill, dash: null }), C: (c, r) => items.push({ k: 'circle', c, r, w: 0.18 }), T: (s, x, y, q, o = {}) => items.push({ k: 'text', s, x, y, h: q, align: o.align || 'left' }) };
    // the size it has on the paper matters little here: it fills the preview
    const b = withUnits({ units }, () => drawWeld(S, { tips: [[-7, -9]], knee: [0, 0], dir: 1, h: 2 }, weld)), x0 = -9, x1 = b.x1 + 2, y0 = Math.min(-10, b.y0 - 1), y1 = Math.max(8, b.y1 + 1), w = Math.max(70, x1 - x0), H = Math.max(24, y1 - y0);
    const dx = (w - (x1 - x0)) / 2 - x0, dy = (H - (y1 - y0)) / 2 - y0;
    paintSheet(canvas, { w, h: H, items: items.map((it) => (it.k === 'path' ? { ...it, pts: it.pts.map((p) => [p[0] + dx, p[1] + dy]) } : it.k === 'circle' ? { ...it, c: [it.c[0] + dx, it.c[1] + dy] } : { ...it, x: it.x + dx, y: it.y + dy })) });
  }
  cols.append(side('arrow'), side('other'));
  d = openDialog(root, { title, wide: true, body: [...words.map((s) => el('p', { className: 'dc-note' }, s)), canvas, hint, cols, el('div', { className: 'dc-tb-row' }, el('span', {}, tr('note.weld.whole')), both, around.box, field.box, stagger.box), row(tr('note.weld.tail'), tail), ...(fixedH ? [] : [row(tr('note.height'), height)])],
    buttons: [[null, tr('note.cancel')], [() => {
      const { bad, weld } = read();
      if (bad) { d.tell(tr('note.weld.bad')); bad.focus(); return; }
      if (!weld) { d.tell(tr('note.weld.empty')); return; }
      d.close({ weld, h: Number(height.value) });
    }, tr('note.ok'), true]] });
  requestAnimationFrame(changed);
  cols.querySelector('select').focus();
  return d.done;
}

export function libraryDialog(root, library, { download }) {
  const list = el('div', { className: 'dc-note-list' }), file = el('input', { type: 'file', accept: '.json,application/json', hidden: true });
  let d = null;
  const save = (l) => { if (!library.keep(l)) d.tell(tr('note.lib.nosave')); else fill(); };
  function fill() {
    const l = library.list();
    list.replaceChildren(...(l.length ? l.map((s, i) => {
      const t = el('textarea', { className: 'dc-input', rows: Math.min(4, s.split('\n').length + (s.length > 70 ? 1 : 0)), maxLength: 2000, 'aria-label': tr('note.text'), onchange: () => save(l.map((x, j) => (j === i ? t.value : x))) }); t.value = s;
      return el('div', { className: 'dc-note-item' }, t, button(tr('note.delete'), () => { save(l.filter((_, j) => j !== i)); d.dlg.querySelector('.dc-note-list button, .dc-actions button')?.focus(); }));
    }) : [el('p', { className: 'dc-note' }, tr('note.lib.empty'))]));
  }
  fill();
  file.addEventListener('change', async () => {
    const f = file.files[0]; file.value = '';
    if (!f) return;
    const got = f.size < 2e6 ? readNotesFile(await f.text()) : null;
    if (!got) { d.tell(tr('note.lib.badfile', { file: f.name })); return; }
    const n = library.list().length; save([...library.list(), ...got]); d.tell(tr('note.lib.read', { n: library.list().length - n }));
  });
  d = openDialog(root, { title: tr('note.lib.title'), wide: true, body: [list, el('div', { className: 'dc-actions' }, button(tr('note.lib.add'), () => { const t = el('textarea', { className: 'dc-input', rows: 2, maxLength: 2000, 'aria-label': tr('note.text'), onchange: () => { if (t.value.trim()) save([...library.list(), t.value]); } }); list.querySelector('p')?.remove(); list.append(el('div', { className: 'dc-note-item' }, t)); t.focus(); }),
    button(tr('note.lib.save'), () => download(tr('note.lib.file') + '.json', new Blob([notesFile(library.list())], { type: 'application/json' }))), button(tr('note.lib.open'), () => file.click()), file), el('p', { className: 'dc-note' }, tr('note.lib.private'))],
    buttons: [[true, tr('note.close'), true]] });
  return d.done;
}
