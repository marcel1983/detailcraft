/* SPDX-License-Identifier: Apache-2.0 */
/**
 * cover/form-sheets-ui.js — sheets and trims asked in the form of a building (gen-ui.js): a tick for the roof, the side walls and the end walls, the fields that new ones need, a tick for the trims, one for the gutters and their form, and what stands there already. form-sheets.js does it.
 *
 *   sheetsPart(ctx, { id, again, print, leave, bad, refuse }) → { box, want(), changed(), show(trial?), says(trial) → { rows, notes: [{ text, hard }], stop }, ask() → Promise, hand(), done(put) → [text] }
 *        id       the form that is changed, or null        again()    something was chosen: the form makes its picture again        leave(go)    close the form and go(); the form asks first when something in it was changed
 *        bad, refuse    the form's list of what was typed and cannot be taken, 'fs.max' → [text, why], and how it is told: nothing is made while there is one
 *        show     draws the ticks again when they change, and says in one line what they make: a field that somebody is typing in is not touched. It is for the faces of a building as it is made on a copy (gen-view.js trial); without one that line is empty until the next        says    what would be made, for the sums under the picture        hand    those to be removed that somebody changed
 *        ask      what to do with those → 'cancel' | 'keep' | 'delete'        done    what was made, in words, after it is
 */
import { el } from '../ui-util.js';
import { numSaid } from '../num-box.js';
import { t as tr, locale } from '../i18n.js';
import { build } from '../build.js';
import { coversMade } from './cover-build.js';
import { GROUPS, groupsOf, putSheets, trySheets, sheetsLike, byHand, edgesIn, cutsIn } from './form-sheets.js';
import { FORMS } from './drains.js';
import { shapesFor, gaugesOf } from './shape-pick.js';
import { shapeOf } from './shapes.js';
import { RANGE } from './cover-rec.js';
import { sumUp } from './place.js';
import { coverName, problemSays, problemKind, sumSays } from './cover-words.js';
import { unitsOf } from './unit-box.js';

const EMPTY = () => ({ faces: [], free: [], ids: [], on: 'none' });
export function sheetsPart(ctx, { id = null, again, print, leave, bad = new Map(), refuse = () => {} }) {
  const { ST, field, selectIn } = ctx, S = ST.model.state, built = !id ? null : ST.built?.covers ? ST.built : (() => { const b = build(S); b.covers = coversMade(S, b); return b; })();
  const was = id ? groupsOf(S, built, id) : { roof: EMPTY(), side: EMPTY(), end: EMPTY(), trims: false, drains: false, gutter: null, first: {} }, cuts = id ? cutsIn(built.covers) : new Set(), tick = Object.fromEntries(GROUPS.map((k) => [k, was[k].on === 'some' ? null : was[k].on === 'all'])), typed = {}, edges = id ? edgesIn(built.covers) : new Set(), surfaces = S.covers || [], changedBy = (w) => byHand(w, { all: surfaces, own: S.coverShapes || [], cuts }), rec = (k) => surfaces.find((w) => w.id === k);
  let trims = was.trims, gutters = was.drains, form = was.gutter || 'box', now = null, keep = false, drawn = ''; const top = el('div'), sum = el('p', { className: 'dc-note', dataset: { fsSum: '' } }), fields = el('div'), low = el('div'), box = el('div', { dataset: { fsBox: '' } }, top, sum, fields, low);
  const going = () => GROUPS.filter((k) => tick[k] === false).flatMap((k) => was[k].ids), want = () => ({ on: { ...tick }, remove: keep ? [] : going(), fields: { ...typed }, first: was.first, trims, hadTrims: was.trims, edges, gutters: gutters && roofed(), hadGutters: was.drains, gutter: form, turn: was.drains && form !== (was.gutter || 'box'), cuts });
  const roofed = () => !!tick.roof || (tick.roof === null && was.roof.ids.length > 0) || (keep && was.roof.ids.length > 0);   // what a gutter hangs on
  const changed = () => Object.keys(typed).length > 0 || trims !== was.trims || gutters !== was.drains || form !== (was.gutter || 'box') || GROUPS.some((k) => tick[k] !== (was[k].on === 'some' ? null : was[k].on === 'all')), idle = () => !GROUPS.some((k) => tick[k] || was[k].ids.length);
  const mm = (k) => tr('cover.f.mm', { what: tr('cover.f.' + k) }), same = (a, b) => a === b || ((a === null || a === undefined || Number.isNaN(a)) && (b === null || b === undefined || Number.isNaN(b)));

  const note = (text, data, cls = '') => el('p', { className: 'dc-note' + cls, dataset: { [data]: '' } }, text), own = S.coverShapes || [], like = () => sheetsLike('roof', { first: was.first, fields: typed }, own), faces = () => JSON.stringify(now && GROUPS.map((k) => now[k].faces.length > 0));
  /** The one that was in use keeps the focus. */
  const held = (fn) => { const at = document.activeElement?.dataset?.fs; fn(); if (at) box.querySelector(`[data-fs="${at}"]`)?.focus(); };
  function ticks() {
    const out = []; drawn = faces();
    for (const k of GROUPS) {
      const g = now?.[k] || was[k]; if (k !== 'roof' && !tick[k] && !g.faces.length && !was[k].ids.length) continue;
      const c = el('input', { type: 'checkbox', checked: !!tick[k], dataset: { fs: 'on-' + k } }); if (tick[k] === null) c.indeterminate = true;
      c.addEventListener('change', () => { tick[k] = c.checked; draw(); again(); }); out.push(el('label', { className: 'dc-tick dc-gen-tick' }, c, ' ' + tr('shed.sheets.' + k))); if (tick[k] === null) out.push(note(tr('shed.sheets.some'), 'fsSome')); if (now && tick[k] && !g.faces.length && !was[k].ids.length) out.push(note(tr('shed.sheets.no.' + k), 'fsNo', ' is-warn'));
      if (was[k].ids.length) out.push(el('ul', { className: 'dc-list', dataset: { fsList: k } }, ...was[k].ids.map((x) => { const name = coverName(rec(x), surfaces); return el('li', {}, el('span', {}, name + ' '), el('button', { type: 'button', className: 'dc-linkbtn', dataset: { fsOpen: x }, 'aria-label': tr('shed.sheets.open.of', { name }), onclick: () => leave(() => ST.coverUi?.show({ id: x }, name)) }, tr('shed.sheets.open'))); })));
    }
    if (now && !GROUPS.some((k) => tick[k] || now[k].faces.length)) out.push(note(tr('shed.sheets.none'), 'fsNone', ' is-warn'));
    const away = going(), hand = away.filter((x) => changedBy(rec(x))); if (away.length) out.push(note(tr('shed.sheets.gone', { n: away.length }) + (hand.length ? ' ' + tr('shed.sheets.hand', { list: hand.map((x) => coverName(rec(x), surfaces)).join(', ') }) : ''), 'fsGone', ' is-warn'));
    top.replaceChildren(...out);
  }
  function draw() { held(all); }
  function all() {
    ticks(); const q = like(), s = shapeOf(q.shape, own), out = [], end = [];
    const put = (k, v) => {   // only what changes other fields draws them again: the next one may be in use by now
      const old = like(), cured = bad.delete('fs.' + k); if (same(v, k === 'eave' ? old.over.eave : old[k])) { if (cured) again(); return; }
      if (k === 'shape') for (const o of ['wide', 't', 'label', 'max']) { delete typed[o]; bad.delete('fs.' + o); } if (k === 'label') delete typed.t; typed[k] = v; if (k === 'shape' || k === 'label') draw(); again();
    };
    const F = (k, label, input) => { input.dataset.fs = k; return field(label, input); }, num = (k, v, o) => { const key = 'fs.' + k, i = numSaid(refuse, key, mm(k), v ?? NaN, (x) => put(k, Number.isNaN(x) ? null : x), { id: 'dc-fs-' + k, ...o }); if (bad.has(key)) { i.value = bad.get(key)[0]; i.setAttribute('aria-invalid', 'true'); } return F(k, mm(k), i); };
    if (GROUPS.some((k) => tick[k])) {
      if (GROUPS.some((k) => was[k].ids.length)) out.push(note(tr('shed.sheets.new'), 'fsNew'));
      const list = shapesFor(own); out.push(el('div', { className: 'dc-props' }, ...F('shape', tr('cover.f.shape'), selectIn(list, q.shape, (v) => put('shape', v), { id: 'dc-fs-shape' })), ...(s && !s.cover ? num('wide', q.wide, { min: RANGE.wide[0], max: RANGE.wide[1], empty: true }) : []),
        ...(s?.gauges ? F('label', tr('cover.f.gauge'), selectIn(gaugesOf(s, q.label, ST.inForce?.dims), q.label || '', (v) => put('label', v || null), { id: 'dc-fs-label' })) : []), ...(s?.gauges && q.label ? [] : num('t', q.t, { min: RANGE.t[0], max: RANGE.t[1], empty: true })),
        ...F('start', tr('cover.f.start'), selectIn(['left', 'right'].map((k) => [k, tr('cover.v.start.' + k)]), q.start, (v) => put('start', v), { id: 'dc-fs-start' })), ...num('max', q.max, { min: RANGE.max[0], max: RANGE.max[1] }), ...(tick.roof ? num('eave', q.over.eave, { min: RANGE.over[0], max: RANGE.over[1] }) : [])));
    }
    if (!idle() || trims) { const c = el('input', { type: 'checkbox', checked: trims, dataset: { fs: 'trims' } }); c.addEventListener('change', () => { trims = c.checked; draw(); again(); }); end.push(el('label', { className: 'dc-tick dc-gen-tick' }, c, ' ' + tr('shed.sheets.trims')), ...(trims ? [note(tr(was.trims ? 'shed.sheets.reach' : 'shed.sheets.reach.all'), 'fsReach')] : was.trims ? [note(tr('shed.sheets.bare'), 'fsBare')] : [])); }
    if (!idle() || gutters) {
      const open = roofed(), c = el('input', { type: 'checkbox', checked: gutters && open, disabled: !open, dataset: { fs: 'gutters' } }); c.addEventListener('change', () => { gutters = c.checked; draw(); again(); }); end.push(el('label', { className: 'dc-tick dc-gen-tick' }, c, ' ' + tr('drain.title')));
      if (!open) end.push(note(tr('shed.sheets.gutters.roof'), 'fsDry')); else if (gutters) end.push(el('div', { className: 'dc-props' }, ...F('gutter', tr('drain.f.form'), selectIn(FORMS.map((k) => [k, tr('drain.form.' + k)]), form, (v) => { form = v; again(); }, { id: 'dc-fs-gutter' }))), note(tr('shed.sheets.gutters.how'), 'fsWet')); else if (was.drains) end.push(note(tr('shed.sheets.gutters.bare'), 'fsWetBare'));
    }
    if (GROUPS.some((k) => tick[k])) end.push(note(tr('cover.note'), 'fsNote'));
    fields.replaceChildren(...out); low.replaceChildren(...end); for (const k of [...bad.keys()]) if (k.startsWith('fs.') && !box.querySelector(`[data-fs="${k.slice(3)}"]`)) bad.delete(k);   // a field that is gone holds nothing up
  }
  function show(T = null) { if (T?.ok) { const s = T.model.state; now = groupsOf(s, { ...T.built, covers: coversMade(s, T.built) }, T.made.id); } if (faces() !== drawn) held(ticks); const r = T?.ok && !idle() && tried(T); sum.textContent = r && r.ok && r.made.length ? tr('shed.out.sheets') + ': ' + sheets(r) : ''; }
  /** What the ticks make on that copy, worked out once; and in words. Whole kilograms, as for the steel. */
  let last = null; const tried = (T) => (last?.T === T ? last.r : (last = { T, r: trySheets(T.model.state, T.made.id, want()) }).r);
  const sheets = (r) => { const q = sumUp(r.made); return tr('shed.out.sheets.v', { n: r.made.length }) + ' ' + sumSays({ ...q, weight: q.weight === null ? null : Math.round(q.weight) }, r.state.covers); };

  function says(T) {
    const rows = [], notes = []; if (idle()) return { rows: [['shed.out.sheets', '0']], notes, stop: false }; const r = tried(T); if (!r.ok) return { rows, notes: [{ text: r.error, hard: true }], stop: true };
    const q = sumUp(r.made), by = new Map(), fresh = new Set(r.put.ids); for (const p of q.problems) { const k = problemKind(p), b = by.get(k); if (b) b.n++; else by.set(k, { ...p, n: 1 }); }
    const stop = q.problems.some((p) => p.why === 'wide' && fresh.has(p.id)), L = [...by.values()], words = (p) => unitsOf(ST.inForce?.dims).run(() => problemSays(p, r.state.covers, (x) => r.state.members.find((m) => m.id === x)?.profile || '')) + (p.n > 1 ? ' ' + tr('cover.prob.times', { n: p.n }) : '');
    rows.push(['shed.out.sheets', r.made.length ? sheets(r) : '0']); if (r.put.trims) rows.push(['shed.out.trims', Number(r.put.trims).toLocaleString(locale())]); const wet = r.made.flatMap((m) => m.gutters || []); if (wet.length) rows.push(['shed.out.gutters', tr('drain.n.gutters', { n: wet.length }) + ', ' + tr('drain.n.downs', { n: wet.reduce((n, g) => n + g.downs.filter((d) => d.legs.length).length, 0) })]); if (r.put.dry) notes.push({ text: tr('shed.sheets.gutters.none'), hard: false });
    for (const k of r.put.none) notes.push({ text: tr('shed.sheets.no.' + k), hard: false }); if (r.put.left.length) notes.push({ text: leftSays(r.put), hard: false });
    for (const p of L.slice(0, 6)) notes.push({ text: words(p), hard: p.why === 'wide' && stop }); if (L.length > 6) notes.push({ text: tr('shed.sheets.more', { n: L.length - 6 }), hard: false }); return { rows, notes, stop };
  }
  const leftSays = (p) => tr('shed.sheets.left', { list: p.left.map((x) => coverName(rec(x), surfaces)).join(', ') });
  const hand = () => going().map(rec).filter(changedBy);
  const ask = async () => { const l = hand(), k = await ST.coverUi.askGone(l.map((w) => w.id), { title: tr('shed.sheets.ask.title'), text: tr('shed.sheets.ask', { list: l.map((w) => coverName(w, surfaces)).join(', ') }), off: tr('shed.sheets.ask.off') }); keep = k === 'keep'; return k; };
  const done = (p) => (!p ? [] : [...(p.ids.length ? [tr('cover.done', { n: p.ids.length })] : []), ...(p.trims ? [tr('trim.put.done', { n: p.trims })] : []), ...(p.gone ? [tr('shed.sheets.removed', { n: p.gone })] : []), ...(p.kept ? [tr('shed.sheets.kept', { n: p.kept })] : []), ...(p.gutters ? [tr('drain.put.done', { n: p.gutters })] : []), ...(p.wet ? [tr('shed.sheets.gutters.kept', { n: p.wet })] : []), ...(p.left.length ? [leftSays(p)] : [])]);
  draw(); return { box, want, changed, show, says, ask, hand, done, put: (tx, gen) => putSheets(tx, gen, want()) };
}
