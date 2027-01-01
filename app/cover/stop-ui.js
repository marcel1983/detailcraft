/* SPDX-License-Identifier: Apache-2.0 */
/**
 * cover/stop-ui.js — the edges of a slab on steel deck in the panel of its deck: pour stop, bent plate or nothing, for all of them or one by one, with the gauge of the table or one that was typed. deck-ui.js has the panel, this is its fold "Edges".
 *
 *   mountStopUi(ctx, h) → E        h: of deck-ui.js { num, words, pickOne, fold, go, note, props, span, say, change, refuse, checked(w, patch), move(w, patch), open: the folds that are open, slabOnly }
 *     E.fold(w, m)          the fold        E.many(list)   the choice for the slabs of several decks        E.weight(list) → kg | null: none        E.fixes(p) → [[label, data, onclick]]
 *     E.find(m, key) → what is made on that edge, of its own key or of one of its pieces        E.says(m, q) → a line for the status line        E.show(key)   opens the fold at that edge
 *     E.command()           Pour stops: the deck of the selected slab, with the fold open; with nothing selected it waits for a slab and for Enter
 * The plates of a bent edge are pieces of the model. They are made, and made again, by a button and never by themselves.
 */
import { el } from '../ui-util.js';
import { t as tr } from '../i18n.js';
import { edgeText, gaugeText } from './cover-words.js';
import { STOP, STOP_KINDS, withStop } from './stop-rec.js';
import { stopEdges, endDeck } from './stops.js';
import { STOP_GAUGES } from './stop-table.js';
import { makePlates, dropPlates, platesFit } from './stop-plate.js';

const PLATE = [3, 25.4];   // mm: about 1/8 in, and 1 in
const same = (a, b) => a === b || (Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) < 1e-6), isLine = (q) => /^c\d/.test(q.edge || ''), kindOf = (r) => (r ? r.kind || 'sheet' : 'none'), edgeOf = (key) => String(key).slice(2).split('.').slice(0, key[2] === 'h' ? 2 : 1).join('.');

export function mountStopUi(ctx, h) {
  const { ST, print } = ctx, { num, words, pickOne, fold, go, note, props, span, say, change, refuse, open } = h, S = () => ST.model.state; let t = 6.35, waiting = false;
  const atOf = (e) => (e.hole ? { x: e.hole.x, y: e.hole.y, side: e.hole.side } : { edge: e.edge }), ofAt = (q, at) => (at.edge !== undefined ? q.edge === at.edge : q.edge === undefined && q.side === at.side && Math.abs(q.x - at.x) < 1 && Math.abs(q.y - at.y) < 1), list = (w) => w.deck?.stops || [];
  const find = (m, key) => m?.stops?.find((q) => q.key === key || String(key).startsWith(q.key + '.')) || null, onEdge = (m, e) => (m.stops || []).filter((q) => q.edge === e.edge);
  /** What is kept of an edge that had plates loses them when it is to be something else. */
  function write(w, m, stops, gone = []) {
    const next = stops.map((q) => (gone.some((e) => ofAt(q, atOf(e))) ? (({ ids, ...rest }) => rest)(q) : q)), patch = { deck: { stops: next.length ? next : null } }; if (!h.checked(w, patch)) return null;
    return change('stop.undo', (tx) => { for (const e of gone) dropPlates(tx, m, e.edge); tx.editCover(w.id, patch); return true; });
  }
  const edges = (m) => stopEdges(S(), ST.built, m), plated = (m, L) => L.filter((e) => onEdge(m, e).some((q) => q.ids.length));
  /** All the outer edges, or those of the openings, are to be this. One that says something of its own keeps it, but not the plates that were made of what was said of all. */
  function setAll(w, m, edge, patch) {
    const had = list(w).find((q) => q.edge === edge) || null, L = edges(m).filter((e) => !e.hole === (edge === 'all')), other = patch.kind !== undefined && patch.kind !== kindOf(had), made = other ? plated(m, L).filter((e) => kindOf(e.rec) === 'plate') : [];
    let stops = list(w).filter((q) => !made.some((e) => ofAt(q, atOf(e)))); stops = patch.kind === 'none' ? stops.filter((q) => q.edge !== edge) : withStop(stops, { edge }, patch); if (stops.every((q) => q.kind === 'none')) stops = []; return write(w, m, stops, made);
  }
  function setOne(w, m, e, patch) {
    const at = atOf(e), had = list(w).find((q) => ofAt(q, at)), gone = patch === null || (patch.kind !== undefined && patch.kind !== 'plate') ? plated(m, [e]) : []; if (patch === null) return write(w, m, list(w).filter((q) => q !== had), gone);
    const { edge: _e, x: _x, y: _y, side: _s, ids: _i, ...said } = had ? {} : e.rec || {}; 
    if (!had && patch.kind === undefined) { const plain = (r) => { const { edge, x, y, side, ids, ...q } = r || {}; return JSON.stringify(Object.entries(q).filter(([, v]) => v !== null && v !== undefined).sort(([a], [b]) => (a < b ? -1 : 1))); }; if (plain({ ...said, ...patch }) === plain(e.rec)) { ctx.renderProps(); return true; } }   // what it has already makes no edge one of its own
    return write(w, m, withStop(list(w), at, { ...said, ...patch }), gone);
  }

  // ---------------------------------------------------------------- the fields of a stop
  function fields(k, r, set, { ask = false } = {}) {
    const kind = kindOf(r), W = r?.weld || {}, len = (key, name, def) => num(k + '-' + key, name, r[key] ?? def, (v) => set({ [key]: v === null || same(v, def) ? null : v }), { empty: true }), weld = (key, name, def) => num(k + '-weld-' + key, name, W[key] ?? def ?? undefined, (v) => { const n = { ...W, [key]: v === null || same(v, def) ? undefined : v }; for (const q of Object.keys(n)) if (n[q] === undefined) delete n[q]; set({ weld: Object.keys(n).length ? n : null }); }, { empty: true });
    const over = ask || r?.over !== undefined ? num(k + '-over', 'cover.f.over', r.over, (v) => set({ over: v }), { empty: true }) : []; if (kind === 'none') return []; if (kind === 'plate') return [props(...over, ...len('leg', 'cover.f.leg', STOP.leg))];
    return [props(...pickOne(k + '-gauge', 'cover.f.gauge', [['', tr('stop.gauge.auto')], ...STOP_GAUGES.map((g) => [g, say(() => gaugeText(g))]), ...(r.gauge && !STOP_GAUGES.includes(r.gauge) ? [[r.gauge, r.gauge]] : [])], r.gauge || '', (v) => set({ gauge: v || null })), ...over, ...len('leg', 'cover.f.leg', STOP.leg), ...len('lip', 'cover.f.lip', STOP.lip), ...len('stock', 'cover.f.stopStock', STOP.stock), ...weld('size', 'cover.f.weldSize'), ...weld('len', 'cover.f.weldLen', STOP.weldLen), ...weld('every', 'cover.f.weldEvery', STOP.weldEvery), ...ctx.field(tr('cover.f.finish'), words(k + '-finish', r.finish || '', (v) => set({ finish: v.trim() || null }), 40)))];
  }
  const kinds = (none = true) => [...(none ? [['none', tr('stop.kind.none')]] : []), ...STOP_KINDS.filter((k) => k !== 'none').map((k) => [k, tr('stop.kind.' + k)])];

  // ---------------------------------------------------------------- one edge
  const gaugeSays = (q) => (q.kind === 'plate' ? tr('stop.kind.plate') : q.gauge ? say(() => gaugeText(q.gauge)) + ', ' + tr(q.typed ? 'stop.typed' : 'stop.table') : tr('stop.engineer'));
  const overSays = (over) => (!over ? tr('cover.none') : over[1] <= 0.5 ? tr('stop.in') : tr('stop.over', { d: (over[1] - over[0] > 1 ? over : over.slice(1)).map((v) => span(Math.round(v * 10) / 10)).join(' – ') }));
  function rowSays(m, e) {
    const L = onEdge(m, e), beside = e.beside ? [tr('stop.beside')] : []; if (!L.length) return [...(e.runs.length ? [overSays(e.runs.find((r) => r.over)?.over)] : []), ...beside, ...(e.runs.length ? [tr('stop.v.none')] : [])].join(', ');
    return [...new Set(L.map((q) => overSays(q.over) + ', ' + gaugeSays(q))), ...beside].join('; ');
  }
  function line(w, m, e) {
    const k = 'e:' + e.key, at = atOf(e), own = list(w).find((q) => ofAt(q, at)), first = onEdge(m, e)[0], id = idOf(e.key), opened = open.has(k);
    const d = el('details', { className: 'dc-bg-more', open: opened, dataset: { dkEdge: e.key } }, el('summary', {}, tr('stop.row', { edge: edgeText(e), v: rowSays(m, e) })), ...(opened ? [props(...pickOne(id, 'stop.kind', [['', tr('stop.kind.as')], ...kinds()], own ? kindOf(own) : '', (v) => setOne(w, m, e, v ? { kind: v === 'sheet' ? null : v } : null))), ...(e.rec && kindOf(e.rec) !== 'none' ? fields(id, own || e.rec, (p) => setOne(w, m, e, p), { ask: e.runs.some((r) => !r.over) }) : [])] : []));
    d.addEventListener('toggle', () => { if (d.open === open.has(k)) return; if (d.open) open.add(k); else open.delete(k); h.mark(w.id, d.open && first ? first.key : null); ctx.renderProps(); }); return d;
  }
  function platesBox(w, m) {
    const L = [...new Set((m.stops || []).filter((q) => q.kind === 'plate').map((q) => q.edge))]; if (!L.length) return []; const bad = platesFit(S(), m), some = (m.stops || []).some((q) => q.ids.length);
    return [props(...num('stop-t', 'stop.plates.t', t, (v) => { if (v === null || v < PLATE[0] || v > PLATE[1] + 1e-6) { refuse(tr('stop.plates.t.no', { min: span(PLATE[0]), max: span(PLATE[1]) })); return; } t = v; ctx.renderProps(); }, { empty: true })), el('div', { className: 'dc-actions' }, go(some ? 'stop.plates.again' : 'stop.plates.make', 'dkPlates', () => plates(w.id, null), { cls: bad.length ? 'btn-plot' : 'btn-line' })), note(tr('stop.plates.how'))];
  }
  function plates(id, edge) { const m = ST.built.covers.get(id); let ids = []; const r = change('stop.undo.plates', (tx) => { ids = makePlates(tx, m, edge, { t }); return true; }); if (r === null) return; if (!ids.length) { refuse(tr('stop.plates.no'), null); return; } print(tr('stop.plates.done', { n: ids.length })); }

  // ---------------------------------------------------------------- the fold
  function heading(m) { const L = m.stops || [], g = new Set(L.filter((q) => q.kind !== 'plate').map((q) => q.gauge || '')); return [...(g.size ? [tr('stop.v.sheet', { n: g.size })] : []), ...(L.some((q) => q.kind === 'plate') ? [tr('stop.v.plate')] : [])].join(', ') || tr('stop.v.none'); }
  function panel(w, m) {
    if (!w.on?.slab) return []; if (!open.has('edge')) { const d = fold('edge', heading(m), []); d.addEventListener('toggle', () => { if (d.open) ctx.renderProps(); }); return [d]; }   // what is in it is worked out when somebody looks
    const L = edges(m), outer = L.filter((e) => !e.hole), holes = L.filter((e) => e.hole), all = list(w).find((q) => q.edge === 'all') || null, inner = list(w).find((q) => q.edge === 'holes') || null, own = list(w).filter((q) => isLine(q) || q.x !== undefined);
    return [fold('edge', heading(m), [props(...pickOne('stop-all', 'stop.f.all', kinds(), kindOf(all), (v) => setAll(w, m, 'all', { kind: v === 'sheet' ? null : v }))), ...(all ? fields('stop-all', all, (p) => setAll(w, m, 'all', p)) : []),
      ...(holes.length ? [props(...pickOne('stop-holes', 'stop.f.holes', kinds(), kindOf(inner), (v) => setAll(w, m, 'holes', { kind: v === 'sheet' ? null : v }))), ...(inner ? fields('stop-holes', inner, (p) => setAll(w, m, 'holes', p)) : [])] : []), ...platesBox(w, m), ...((m.stops || []).some((q) => q.kind !== 'plate') ? [note(say(() => tr('stop.table.how')), false, { dkTable: '' })] : []),
      ...outer.map((e) => line(w, m, e)), ...holes.map((e) => line(w, m, e)), ...(own.length ? [el('div', { className: 'dc-actions' }, go('stop.alike', 'dkAlike', () => write(w, m, list(w).filter((q) => !own.includes(q)), plated(m, L))))] : [])])];
  }
  function many(l) {
    const on = l.filter((w) => w.on?.slab); if (!on.length) return []; const v = on.map((w) => kindOf(list(w).find((q) => q.edge === 'all'))), one = v.every((x) => x === v[0]), to = (kind) => change('stop.undo', (tx) => { for (const w of on) { const m = ST.built.covers.get(w.id), rest = list(w).filter((q) => q.edge !== 'all' && !q.ids); for (const e of plated(m, edges(m))) dropPlates(tx, m, e.edge); const stops = kind === 'none' ? rest.filter((q) => q.kind !== 'none') : withStop([...list(w).filter((q) => q.edge === 'all'), ...rest], { edge: 'all' }, { kind: kind === 'sheet' ? null : kind }); tx.editCover(w.id, { deck: { stops: stops.length ? stops : null } }); } return true; });
    return [props(...pickOne('stop-all', 'stop.f.all', kinds(), v[0], to, !one))];
  }
  const weight = (l) => { const q = l.flatMap((m) => m.stops || []).filter((x) => x.weight !== null && x.weight !== undefined); return q.length ? q.reduce((n, x) => n + x.weight, 0) : null; };

  // ---------------------------------------------------------------- problems and pieces
  /** To the box that somebody is sent to: the panel is long. */
  const idOf = (key) => 'stop-' + key.replace('.', '-'), reach = (id) => { const b = document.getElementById?.(id); b?.scrollIntoView?.({ block: 'center' }); b?.focus?.(); };
  const edgeAt = (m, key) => edges(m).find((e) => e.key === edgeOf(key)) || null, show = (key) => { open.add('edge'); if (key) open.add('e:' + edgeOf(key)); };
  function fixes(p) {
    const w = (S().covers || []).find((x) => x.id === p.id), m = w && ST.built.covers.get(w.id); if (!m) return []; const see = (label, box) => [label, 'dkEdges', () => { show(p.key); ctx.renderProps(); const q = find(m, p.key); h.mark(w.id, q?.key || null); reach('dc-dk-' + idOf(edgeOf(p.key)) + '-' + box); }], e = () => edgeAt(m, p.key);
    return { 'stop-engineer': () => [see('stop.type', 'gauge')], 'stop-light': () => [see('stop.type', 'gauge')], 'stop-beam': () => [see('stop.type.over', 'over')], 'stop-leg': () => [see('deck.fold.edge', 'leg')], 'stop-thin': () => [['stop.use-table', 'dkUseTable', () => { const q = e(), own = list(w).some((x) => ofAt(x, atOf(q))); if (own) setOne(w, m, q, { gauge: null }); else setAll(w, m, q.hole ? 'holes' : 'all', { gauge: null }); }]],
      'stop-deck': () => [['stop.end-deck', 'dkEndDeck', () => { const patch = endDeck(m, edgeOf(p.key)); if (!patch) { refuse(tr('stop.end-deck.no'), null); return; } h.move(w, patch, () => print(tr('stop.end-deck.done'))); }]], 'stop-plate': () => [['stop.plates.make', 'dkPlatesFix', () => plates(w.id, null)]] }[p.why]?.() || [];
  }
  const says = (m, q) => say(() => [edgeText(q), overSays(q.over), gaugeSays(q), ...(q.kind === 'plate' ? [] : [tr('stop.weld', { len: span(q.weld.len), every: span(q.weld.every) })])].join(', '));

  // ---------------------------------------------------------------- the command
  const sel = () => (ST.multi?.length ? ST.multi : ST.sel ? [ST.sel] : []), decks = () => (S().covers || []).filter((w) => w.kind === 'deck' && w.on?.slab);
  const chosen = () => { const L = sel(); return decks().filter((w) => L.some((r) => (r.kind === 'cover' && r.id === w.id) || (r.kind === 'rc' && r.id === w.on.slab))); };
  function take(l) { waiting = false; show(null); if (ST.tool !== 'select') ctx.setTool('select'); ctx.setSelection(l.map((w) => ({ kind: 'cover', id: w.id }))); ctx.renderProps(); print(tr('stop.opened')); reach('dc-dk-stop-all'); }
  function command() {
    const D = decks(), L = chosen(); if (!D.length) { print(tr('stop.none')); return; } if (L.length) { take(L); return; } if (D.length === 1 && !sel().length) { take(D); return; } if (sel().some((r) => r.kind === 'rc')) { print(tr('stop.none.here')); return; }
    if (ST.tool !== 'select') ctx.setTool('select'); waiting = true; print(tr('stop.pick'));
  }
  document.addEventListener?.('keydown', (e) => {
    if (!waiting) return; if (ST.tool !== 'select' || e.key === 'Escape') { waiting = false; return; } const q = e.target; if (e.key !== 'Enter' || (q?.closest?.('input, textarea, select') && q.value) || q?.closest?.('button, summary, a, dialog')) return; const L = chosen(); if (!L.length) { print(tr('stop.pick')); return; } e.preventDefault?.(); e.stopPropagation?.(); take(L);
  }, true);
  return { fold: panel, many, weight, fixes, find, says, show, command, plates };
}
