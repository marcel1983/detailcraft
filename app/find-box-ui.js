/* SPDX-License-Identifier: Apache-2.0 */
/**
 * find-box-ui.js: the selection box over the drawing, at its top left corner and always there. What is typed (find-box.js) is shown in the view at once; Enter selects it.
 * Under it: what the model has that fits, with how many pieces; then the count and what can be done with them (Select, Add, Take away, Show). The arrow has the last
 * searches and the ones kept with the star, on this computer.
 *
 *   mountFindBox(ctx) → { focus(), refresh(), later(), picked(), clear(), text }   refresh: the model or what is hidden changed, read again now; later: the same, after the edit is drawn; picked: the selection changed
 */
import { el } from './ui-util.js';
import { t as tr } from './i18n.js';
import { indexOf, find, suggest } from './find-box.js';
import { kindTypes } from './conn-kinds.js';
import { connPhases } from './model.js';
import { bodyOf } from './rc/elements.js';
import { anchorOf } from './problems-detailcraft.js';
import { rcAnchor } from './rc-detail.js';

const STORE = 'detailcraft.find', LAST = 8, KEPT = 20;
const words = (k) => tr(k).split(',').map((w) => w.trim()).filter(Boolean), icon = (n) => el('i', { className: 'bi bi-' + n, 'aria-hidden': 'true' });
const zOf = (e) => { try { const B = bodyOf(e), zs = [0, 1].flatMap((i) => [0, 1].flatMap((j) => [0, 1].map((k) => B.o[2] + i * B.ex[2] * B.size[0] + j * B.ey[2] * B.size[1] + k * B.ez[2] * B.size[2]))); return [Math.min(...zs), Math.max(...zs)]; } catch { return null; } };

export function mountFindBox({ ST, stage, selected, setSelection, setTool, print, hiddenPhases }) {
  let kept = { last: [], star: [] }, X = null, on = null, before = null, list = [], at = -1, mine = '', shown = false, open = false, timer = 0, wait = 0;
  try { const k = JSON.parse(localStorage.getItem(STORE) || '{}'), l = (v, n) => (Array.isArray(v) ? v.filter((x) => typeof x === 'string' && x.length <= 400).slice(0, n) : []); kept = { last: l(k?.last, LAST), star: l(k?.star, KEPT) }; } catch { /* this page only */ }
  const keep = () => { try { localStorage.setItem(STORE, JSON.stringify(kept)); } catch { /* this page only */ } };

  const input = el('input', { type: 'text', className: 'dc-find-in', id: 'dc-find', role: 'combobox', autocomplete: 'off', spellcheck: false, maxLength: 400, placeholder: tr('find.hint'), 'aria-label': tr('find.label'), 'aria-expanded': 'false', 'aria-controls': 'dc-find-list', 'aria-autocomplete': 'list' });
  const go = el('button', { type: 'button', className: 'dc-find-b', title: tr('find.title'), 'aria-label': tr('find.label'), dataset: { findFocus: '' }, onclick: () => { input.focus(); input.select(); } }, icon('search'));
  const clearB = el('button', { type: 'button', className: 'dc-find-b', title: tr('find.clear'), 'aria-label': tr('find.clear'), hidden: true, onclick: () => { clear(); input.focus(); } }, icon('x-lg'));
  const more = el('button', { type: 'button', className: 'dc-find-b', title: tr('find.last'), 'aria-label': tr('find.last'), 'aria-expanded': 'false', dataset: { findMore: '' }, onclick: () => { if (open && !input.value) { shut(); return; } input.focus(); history(); } }, icon('chevron-down'));
  const box = el('ul', { className: 'dc-find-list', id: 'dc-find-list', role: 'listbox', 'aria-label': tr('find.offers'), hidden: true }), foot = el('div', { className: 'dc-find-foot', hidden: true }), said = el('span', { className: 'dc-find-n', role: 'status' });
  const act = (k, fn, main) => el('button', { type: 'button', className: 'btn-xs-cc ' + (main ? 'btn-plot' : 'btn-line'), title: tr('find.' + k + '.title'), dataset: { find: k }, onclick: fn }, tr('find.' + k));
  const acts = [act('select', () => select(), true), act('add', () => change('add')), act('remove', () => change('remove')), act('show', () => show())];
  const starB = el('button', { type: 'button', className: 'dc-find-b', title: tr('find.star'), 'aria-label': tr('find.star'), 'aria-pressed': 'false', dataset: { findStar: '' }, onclick: () => { const t = input.value.trim(); if (!t) return; star(t); tell(); } });
  foot.append(said, starB, el('span', { className: 'dc-find-acts' }, ...acts));
  const root = el('div', { className: 'dc-find', role: 'search', dataset: { findBox: '' } }, el('div', { className: 'dc-find-row' }, go, input, clearB, more), box, foot);
  stage.append(root);
  for (const e of ['pointerdown', 'wheel', 'dblclick', 'contextmenu']) root.addEventListener(e, (x) => x.stopPropagation());

  function kindWords() {
    const k = { 'member:beam': words('find.w.beam'), 'member:column': words('find.w.column'), 'member:brace': words('find.w.brace'), 'member:plate': words('find.w.plate'), footing: words('find.w.footing'), stair: words('find.w.stair'), 'rc:beam': [tr('rc.kind.beam')], 'rc:column': [tr('rc.kind.column')], 'rc:slab': [tr('rc.kind.slab'), ...words('find.w.slab')], 'rc:wall': [tr('rc.kind.wall')], conn: words('find.w.conn'), steel: words('find.w.steel'), concrete: words('find.w.concrete') };
    for (const s of ['free', 'kept', 'issued', 'shop']) k['mark:' + s] = words('find.w.' + s);
    for (const t of kindTypes()) { const n = tr('ws.br.conn.' + t); if (n !== 'ws.br.conn.' + t) k['conn:' + t] = [n]; }
    return k;
  }
  function index() {
    if (X && X.built === ST.built && X.version === ST.model.version) return X.index;
    const s = ST.model.state, m = ST.marks, phase = connPhases(s);
    X = { built: ST.built, version: ST.model.version, index: indexOf(s, { built: ST.built, marks: m && { partMark: m.partMark, asmMark: m.asmMark, asmOf: m.asmOf, footingMark: m.footingMark, rcLabel: ST.rcb?.labels }, words: { kinds: kindWords(), keys: Object.fromEntries(['level', 'phase', 'length', 'mark', 'profile', 'material'].map((k) => [k, words('find.k.' + k)])) }, rcBox: zOf, connPhase: phase, firm: ST.markState && m ? ST.markState.states().of : null }) };
    return X.index;
  }

  const look = (refs) => { if (!ST.view) return; if (refs) { shown = true; ST.view.setSelection(refs); } else if (shown) { shown = false; ST.view.setSelection(selected()); } };
  function star(t) { kept.star = kept.star.includes(t) ? kept.star.filter((x) => x !== t) : [t, ...kept.star].slice(0, KEPT); keep(); }
  function shut() { open = false; at = -1; box.hidden = true; box.replaceChildren(); input.setAttribute('aria-expanded', 'false'); more.setAttribute('aria-expanded', 'false'); input.removeAttribute('aria-activedescendant'); }
  function draw(items) {
    list = items; at = -1; input.removeAttribute('aria-activedescendant'); open = items.length > 0; box.hidden = !open; input.setAttribute('aria-expanded', String(open));
    box.replaceChildren(...items.map((s, i) => { const li = el('li', { role: 'option', id: 'dc-find-o' + i, 'aria-selected': 'false', dataset: { find: s.text } }, el('span', { className: 'dc-find-t' }, s.label), el('span', { className: 'dc-find-f' }, s.facet ? tr('find.f.' + s.facet) + ' · ' + tr(s.n === 1 ? 'find.n.one' : 'find.n', { n: s.n }) : ''));
      li.addEventListener('pointerdown', (e) => { if (e.target.closest('button')) return; e.preventDefault(); take(i); });
      if (!s.facet) { const is = kept.star.includes(s.text); li.append(el('button', { type: 'button', className: 'dc-find-b', tabIndex: -1, 'aria-pressed': String(is), title: tr(is ? 'find.unstar' : 'find.star'), 'aria-label': tr(is ? 'find.unstar' : 'find.star'), onclick: () => { star(s.text); history(); if (on && !on.empty) tell(); } }, icon(is ? 'star-fill' : 'star'))); }
      return li; }));
  }
  function history() { const all = [...kept.star, ...kept.last.filter((x) => !kept.star.includes(x))]; draw(all.length ? all.map((x) => ({ text: x, label: x })) : suggest(index(), '', { hidden: hiddenPhases, limit: 10 })); more.setAttribute('aria-expanded', String(open)); }
  function mark(i) { at = (i + list.length) % list.length; [...box.children].forEach((li, k) => li.setAttribute('aria-selected', String(k === at))); box.children[at]?.scrollIntoView({ block: 'nearest' }); input.setAttribute('aria-activedescendant', 'dc-find-o' + at); }
  function take(i) { const s = list[i]; if (!s) return; input.value = s.text; input.focus(); update(false); }

  const hides = () => [...hiddenPhases].sort().join(), seek = (text) => ({ ...find(index(), text, { hidden: hiddenPhases }), hides: hides() }), keysOf = () => selected().map(same).join('|');
  /** `before` counts only while the selection is still the one this box made, and never with a piece that is hidden now. */
  function sure() { if (!before) return; if (keysOf() !== mine) { before = null; return; } if (hiddenPhases.size) { const at = new Map(index().pieces.map((p) => [same(p.ref), p.phase])); before = before.filter((r) => !hiddenPhases.has(at.get(same(r)))); } }
  function update(offer = true, light = true) {
    clearTimeout(timer); timer = 0; sure(); const text = input.value; clearB.hidden = !text; on = seek(text);
    if (on.empty) { foot.hidden = true; look(null); if (offer && text) draw(suggest(index(), text, { hidden: hiddenPhases })); else shut(); return; }
    foot.hidden = false; tell(); look(on.n && light ? on.refs : null);
    if (offer) draw(suggest(index(), text, { hidden: hiddenPhases }).filter((s) => s.text.trim() !== text.trim())); else shut();
  }
  function tell() {
    said.textContent = (on.n || !on.bad.length ? tr(on.n === 1 ? 'find.n.one' : 'find.n', { n: on.n }) : '') + (on.bad.length ? (on.n ? ' · ' : '') + tr('find.bad', { word: on.bad[0] }) : '');
    const is = kept.star.includes(input.value.trim()); starB.replaceChildren(icon(is ? 'star-fill' : 'star')); starB.setAttribute('aria-pressed', String(is)); starB.title = tr(is ? 'find.unstar' : 'find.star');
    for (const b of acts) b.disabled = !on.n; const some = selected().length > 0; acts[1].disabled = acts[2].disabled = !on.n || !(before || some);
  }
  function remember() { const t = input.value.trim(); if (!t) return; kept.last = [t, ...kept.last.filter((x) => x !== t)].slice(0, LAST); keep(); }
  const same = (r) => r.kind + ':' + r.id;
  function put(refs) { shown = false; if (ST.tool !== 'select') setTool('select'); setSelection(refs); mine = keysOf(); }
  /** What is typed, against the model as it is this moment: before anything is done with it. */
  function now() { if (timer) update(false); else api.refresh(); }
  function select() { now(); if (!on?.n) { if (on && !on.empty) print(tr(on.bad.length ? 'find.bad' : 'find.none', { word: on.bad[0] })); return; } const was = before || selected(); remember(); put(on.refs); before = was; shut(); tell(); print(tr(on.n === 1 ? 'find.done.one' : 'find.done', { n: on.n })); }
  /** To what was selected before the search: right after Enter that is the selection Enter took the place of. */
  function change(how) { now(); if (!on?.n) return; const base = before || selected(), F = new Set(on.refs.map(same)), had = new Set(base.map(same)), next = how === 'add' ? [...base, ...on.refs.filter((r) => !had.has(same(r)))] : base.filter((r) => !F.has(same(r))); remember(); put(next); before = null; shut(); tell(); print(tr('find.now', { n: selected().length })); }
  function show() {
    now(); if (!on?.n || !ST.view) return; const s = ST.model.state, by = new Map(s.members.map((m) => [m.id, m])), lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity], grow = (p) => { if (p) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], p[k]); hi[k] = Math.max(hi[k], p[k]); } };
    for (const r of on.refs) { const m = r.kind === 'member' && by.get(r.id); if (m) { grow(m.start); grow(m.end); } else grow(anchorOf(s, r) || rcAnchor(s, r)); }
    if (Number.isFinite(lo[0])) ST.view.focusPoint(lo.map((v, k) => (v + hi[k]) / 2), Math.max(2500, 1.4 * Math.hypot(...lo.map((v, k) => hi[k] - v))));
  }
  function clear() { clearTimeout(timer); timer = 0; input.value = ''; clearB.hidden = true; on = null; before = null; foot.hidden = true; shut(); look(null); }

  input.addEventListener('input', () => { clearTimeout(timer); clearB.hidden = !input.value; timer = setTimeout(update, 90); });
  input.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (!open) { if (input.value) update(); else history(); } if (list.length && open) mark(at < 0 ? (e.key === 'ArrowDown' ? 0 : -1) : at + (e.key === 'ArrowDown' ? 1 : -1)); return; }
    if (e.key === 'Enter') { e.preventDefault(); if (open && at >= 0) { take(at); return; } update(false); select(); return; }
    if (e.key === 'Tab' && !e.shiftKey && open && at >= 0) { e.preventDefault(); take(at); return; }
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); if (open) shut(); else if (input.value) clear(); else input.blur(); }
  });
  root.addEventListener('focusout', (e) => { if (!root.contains(e.relatedTarget)) { if (timer) update(false, false); shut(); look(null); } });
  input.addEventListener('focus', () => { api.refresh(); if (on?.n && !before) look(on.refs); });
  const stale = () => X?.built !== ST.built || X?.version !== ST.model.version || on.hides !== hides();
  const api = {
    focus() { input.focus(); input.select(); }, clear, get text() { return input.value; }, get result() { return on; },
    /** The model or the selection changed: what is typed is read again, without opening the list. */
    refresh() {
      clearTimeout(wait); wait = 0; sure(); if (!input.value || !on || timer) return;
      if (stale()) on = seek(input.value); foot.hidden = on.empty; tell();
      if (shown) { if (root.contains(root.ownerDocument.activeElement)) look(on.n ? on.refs : null); else shown = false; }   // an edit drew the selection again
    },
    later() { if (!input.value || !on || wait) return; wait = setTimeout(() => api.refresh(), 60); },
    picked() { sure(); if (!input.value || !on || timer) return; if (stale()) api.later(); else tell(); },
  };
  return api;
}
