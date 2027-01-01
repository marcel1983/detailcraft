/* SPDX-License-Identifier: Apache-2.0 */
/**
 * cover/form-sheets-ui.js — sheets and trims asked in the form of a building (gen-ui.js): a tick for the roof, the side walls and the end walls, the fields that new ones need, a tick for the trims, and what stands there already. form-sheets.js does it.
 *
 *   sheetsPart(ctx, { id, again, print, leave }) → { box, want(), changed(), show(trial?), says(trial) → { rows, notes: [{ text, hard }], stop }, ask() → Promise, hand(), done(put) → [text] }
 *        id       the form that is changed, or null        again()    something was chosen: the form makes its picture again        leave(go)    close the form and go(); the form asks first when something in it was changed
 *        show     draws the box, for the faces of a building as it is made on a copy (gen-view.js trial)        says    what would be made, for the sums under the picture        hand    those to be removed that somebody changed
 *        ask      what to do with those → 'cancel' | 'keep' | 'delete'        done    what was made, in words, after it is
 */
import { el } from '../ui-util.js';
import { t as tr, locale } from '../i18n.js';
import { build } from '../build.js';
import { coversMade } from './cover-build.js';
import { GROUPS, groupsOf, putSheets, trySheets, sheetsLike, byHand, edgesIn } from './form-sheets.js';
import { shapesFor, gaugesOf } from './shape-pick.js';
import { shapeOf } from './shapes.js';
import { RANGE } from './cover-rec.js';
import { sumUp } from './place.js';
import { coverName, problemSays, problemKind, sumSays } from './cover-words.js';
import { unitsOf } from './unit-box.js';

const EMPTY = () => ({ faces: [], free: [], ids: [], on: 'none' });
export function sheetsPart(ctx, { id = null, again, print, leave }) {
  const { ST, field, numIn, selectIn } = ctx, S = ST.model.state, built = !id ? null : ST.built?.covers ? ST.built : (() => { const b = build(S); b.covers = coversMade(S, b); return b; })();
  const was = id ? groupsOf(S, built, id) : { roof: EMPTY(), side: EMPTY(), end: EMPTY(), trims: false, first: {} }, tick = Object.fromEntries(GROUPS.map((k) => [k, was[k].on === 'some' ? null : was[k].on === 'all'])), typed = {}, edges = id ? edgesIn(built.covers) : new Set(), surfaces = S.covers || [], rec = (k) => surfaces.find((w) => w.id === k);
  let trims = was.trims, now = null, keep = false; const box = el('div', { dataset: { fsBox: '' } });
  const going = () => GROUPS.filter((k) => tick[k] === false).flatMap((k) => was[k].ids), want = () => ({ on: { ...tick }, remove: keep ? [] : going(), fields: { ...typed }, first: was.first, trims, hadTrims: was.trims, edges });
  const changed = () => Object.keys(typed).length > 0 || trims !== was.trims || GROUPS.some((k) => tick[k] !== (was[k].on === 'some' ? null : was[k].on === 'all')), idle = () => !GROUPS.some((k) => tick[k] || was[k].ids.length);
  const mm = (k) => tr('cover.f.mm', { what: tr('cover.f.' + k) }), same = (a, b) => a === b || ((a === null || a === undefined || Number.isNaN(a)) && (b === null || b === undefined || Number.isNaN(b)));

  function draw() {
    const at = document.activeElement?.dataset?.fs, note = (text, data, cls = '') => el('p', { className: 'dc-note' + cls, dataset: { [data]: '' } }, text), own = S.coverShapes || [], q = sheetsLike('roof', { first: was.first, fields: typed }, own), s = shapeOf(q.shape, own), out = [];
    const put = (k, v) => { if (same(v, k === 'eave' ? q.over.eave : q[k])) return; if (k === 'shape') for (const o of ['wide', 't', 'label', 'max']) delete typed[o]; if (k === 'label') delete typed.t; typed[k] = v; draw(); again(); };
    const F = (k, label, input) => { input.dataset.fs = k; return field(label, input); }, num = (k, v, o) => F(k, mm(k), numIn(v ?? NaN, (x) => put(k, Number.isNaN(x) ? null : x), { id: 'dc-fs-' + k, ...o }));
    for (const k of GROUPS) {
      const g = now?.[k] || was[k]; if (k !== 'roof' && !g.faces.length && !was[k].ids.length) continue;
      const c = el('input', { type: 'checkbox', checked: !!tick[k], dataset: { fs: 'on-' + k } }); if (tick[k] === null) c.indeterminate = true;
      c.addEventListener('change', () => { tick[k] = c.checked; draw(); again(); }); out.push(el('label', { className: 'dc-tick dc-gen-tick' }, c, ' ' + tr('shed.sheets.' + k))); if (tick[k] === null) out.push(note(tr('shed.sheets.some'), 'fsSome'));
      if (was[k].ids.length) out.push(el('ul', { className: 'dc-list', dataset: { fsList: k } }, ...was[k].ids.map((x) => { const name = coverName(rec(x), surfaces); return el('li', {}, el('span', {}, name + ' '), el('button', { type: 'button', className: 'dc-linkbtn', dataset: { fsOpen: x }, 'aria-label': tr('shed.sheets.open.of', { name }), onclick: () => leave(() => ST.coverUi?.show({ id: x }, name)) }, tr('shed.sheets.open'))); })));
    }
    if (now && !GROUPS.some((k) => now[k].faces.length)) out.push(note(tr('shed.sheets.none'), 'fsNone', ' is-warn'));
    const away = going(), hand = away.filter((x) => byHand(rec(x))); if (away.length) out.push(note(tr('shed.sheets.gone', { n: away.length }) + (hand.length ? ' ' + tr('shed.sheets.hand', { list: hand.map((x) => coverName(rec(x), surfaces)).join(', ') }) : ''), 'fsGone', ' is-warn'));
    if (GROUPS.some((k) => tick[k])) {
      if (GROUPS.some((k) => was[k].ids.length)) out.push(note(tr('shed.sheets.new'), 'fsNew'));
      const list = shapesFor(own); out.push(el('div', { className: 'dc-props' }, ...F('shape', tr('cover.f.shape'), selectIn(list, q.shape, (v) => put('shape', v), { id: 'dc-fs-shape' })), ...(s && !s.cover ? num('wide', q.wide, { min: RANGE.wide[0], max: RANGE.wide[1], empty: true }) : []),
        ...(s?.gauges ? F('label', tr('cover.f.gauge'), selectIn(gaugesOf(s, q.label, ST.inForce?.dims), q.label || '', (v) => put('label', v || null), { id: 'dc-fs-label' })) : []), ...(s?.gauges && q.label ? [] : num('t', q.t, { min: RANGE.t[0], max: RANGE.t[1], empty: true })),
        ...F('start', tr('cover.f.start'), selectIn(['left', 'right'].map((k) => [k, tr('cover.v.start.' + k)]), q.start, (v) => put('start', v), { id: 'dc-fs-start' })), ...num('max', q.max, { min: RANGE.max[0], max: RANGE.max[1] }), ...(tick.roof ? num('eave', q.over.eave, { min: RANGE.over[0], max: RANGE.over[1] }) : [])));
    }
    if (!idle() || trims) { const c = el('input', { type: 'checkbox', checked: trims, dataset: { fs: 'trims' } }); c.addEventListener('change', () => { trims = c.checked; draw(); again(); }); out.push(el('label', { className: 'dc-tick dc-gen-tick' }, c, ' ' + tr('shed.sheets.trims')), ...(trims ? [note(tr('shed.sheets.reach'), 'fsReach')] : was.trims ? [note(tr('shed.sheets.bare'), 'fsBare')] : [])); }
    if (GROUPS.some((k) => tick[k])) out.push(note(tr('cover.note'), 'fsNote'));
    box.replaceChildren(...out); if (at) box.querySelector(`[data-fs="${at}"]`)?.focus();
  }
  function show(T = null) { if (T?.ok) { const s = T.model.state; now = groupsOf(s, { ...T.built, covers: coversMade(s, T.built) }, T.made.id); } draw(); }

  function says(T) {
    const rows = [], notes = [], w = want(); if (idle()) return { rows: [['shed.out.sheets', '0']], notes, stop: false }; const r = trySheets(T.model.state, T.made.id, w); if (!r.ok) return { rows, notes: [{ text: r.error, hard: true }], stop: true };
    const q = sumUp(r.made), by = new Map(), fresh = new Set(r.put.ids); for (const p of q.problems) { const k = problemKind(p), b = by.get(k); if (b) b.n++; else by.set(k, { ...p, n: 1 }); }
    const stop = q.problems.some((p) => p.why === 'wide' && fresh.has(p.id)), L = [...by.values()], words = (p) => unitsOf(ST.inForce?.dims).run(() => problemSays(p, r.state.covers)) + (p.n > 1 ? ' ' + tr('cover.prob.times', { n: p.n }) : '');
    rows.push(['shed.out.sheets', r.made.length ? tr('shed.out.sheets.v', { n: r.made.length }) + ' ' + sumSays(q) : '0']); if (r.put.trims) rows.push(['shed.out.trims', Number(r.put.trims).toLocaleString(locale())]);
    for (const p of L.slice(0, 6)) notes.push({ text: words(p), hard: p.why === 'wide' && stop }); if (L.length > 6) notes.push({ text: tr('shed.sheets.more', { n: L.length - 6 }), hard: false }); return { rows, notes, stop };
  }
  const hand = () => going().map(rec).filter(byHand);
  const ask = async () => { const l = hand(), k = await ST.coverUi.askGone(l.map((w) => w.id), { title: tr('shed.sheets.ask.title'), text: tr('shed.sheets.ask', { list: l.map((w) => coverName(w, surfaces)).join(', ') }), off: tr('shed.sheets.ask.off') }); keep = k === 'keep'; return k; };
  const done = (p) => (!p ? [] : [...(p.ids.length ? [tr('cover.done', { n: p.ids.length })] : []), ...(p.trims ? [tr('trim.put.done', { n: p.trims })] : []), ...(p.gone ? [tr('shed.sheets.removed', { n: p.gone })] : []), ...(p.kept ? [tr('shed.sheets.kept', { n: p.kept })] : [])]);
  draw(); return { box, want, changed, show, says, ask, hand, done, put: (tx, gen) => putSheets(tx, gen, want()) };
}
