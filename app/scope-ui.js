/* SPDX-License-Identifier: Apache-2.0 */
/**
 * scope-ui.js: the window "Take out information". 1. of what: everything, the selection, a phase or a level; 2. what goes in, beside it, before anything is saved; 3. the lists, drawings
 * and files, each with one button and the window still open. It uses the same exporters as the menu (export-ui.js), with a part of the job (scope.js), and changes nothing in the model.
 *
 *   mountTakeOut({ ST, root, kit, selected, refForPart, setTool, setSelection, restoreFocus, exports }) → { open(), opened() another project is open, changed() the model is, heard(text) what an exporter says }
 */
import { t as tr } from './i18n.js';
import { el } from './ui-util.js';
import { scopeOf, notesOf } from './scope.js';
import { indexOf } from './find-box.js';
import { zOf } from './show-refs.js';
import { hasSolid } from './export-ui.js';
import { hasLists, hasWeights } from './lists-xlsx.js';
import { madeOf } from './cover/cover-list.js';
import { compare } from './prod-state.js';

const SHOWN = 300, wait = (ms) => new Promise((r) => { setTimeout(r, ms); });

export function mountTakeOut({ ST, root, kit, selected, refForPart, setTool, setSelection, restoreFocus, exports: X }) {
  let dlg = null, F = null, idx = null, timer = 0;
  const state = () => ST.model.state, icon = (name) => el('i', { className: 'bi ' + name, 'aria-hidden': 'true' });

  /** The model as it is now, as scope.js asks for it. */
  function world() {
    const n = kit.now();
    return { state: n.state, built: n.built, marks: n.marks, pieces: n.pieces, get homes() { return n.homes; }, schedule: ST.schedule, rcb: ST.rcb, get index() { if (idx?.built !== n.built || idx.state !== n.state) idx = { built: n.built, state: n.state, index: indexOf(n.state, { built: n.built, marks: n.marks, rcBox: zOf }) }; return idx.index; } };
  }
  const whole = (w) => ({ state: w.state, built: w.built, marks: w.marks, schedule: w.schedule, rcb: w.rcb, name: '' });

  // each: its words, whether there is anything of it in a part, and how it is made
  const some = (P) => P.built.parts.length > 0, bars = (P) => P.schedule?.rows?.length > 0;
  const OUT = [
    ['lists', [['xlsx', 'xlsx.menu', 'bi-table', hasLists, X.exportXlsx], ['report', 'tout.o.report', 'bi-file-earmark-bar-graph', hasWeights, X.exportReportPdf], ['bom', 'tout.o.bom', 'bi-list-ul', some, X.exportBom], ['cut', 'tout.o.cut', 'bi-scissors', some, X.exportNest], ['bending', 'tout.o.bending', 'bi-bezier2', bars, X.exportBending], ['covers', 'tout.o.covers', 'bi-table', (P) => madeOf(P).length > 0, X.exportCovers], ['masonry', 'tout.o.masonry', 'bi-bricks', (P) => wallsOf(P).length > 0, X.exportMasonry]]],
    ['drawings', [['sheets', 'tout.o.sheets', 'bi-file-earmark-pdf', some, (part) => X.exportSheets(part || { ...whole(world()), scope: { k: 'all' } })]]],
    ['shop', [['nc', 'page.tool.nc', 'bi-gear-wide-connected', some, X.exportNc], ['cutdxf', 'page.tool.cutdxf', 'bi-vector-pen', some, X.exportCutDxf], ['kiss', 'tool.kiss', 'bi-file-earmark-code', some, X.exportKiss]]],
    ['model', [['ifc', 'page.tool.ifc', 'bi-box', (P) => hasSolid({ built: P.built, model: { state: P.state }, rcb: P.rcb }), (part) => X.exportIfc({ part })]]],
  ];

  function open() {
    if (dlg) return;
    const refs = selected().slice(); F = { refs, k: refs.length ? 'picked' : 'all', phase: state().phases?.[0]?.n || 1, level: state().levels?.[0]?.name || '', back: document.activeElement, busy: false };
    F.of = el('fieldset', { className: 'dc-mrule-sec' }); F.out = el('div', {}); F.view = el('div', { className: 'dc-mrule-view', 'aria-live': 'polite' }); F.say = el('span', { className: 'dc-note', role: 'status' });
    dlg = el('dialog', { className: 'dc-dialog dc-mrule dc-tout', 'aria-labelledby': 'dc-tout-h' }, el('div', { className: 'dc-dlg' },
      el('div', { className: 'dc-dlg-head dlg-head-cc' }, el('h2', { className: 'dc-h', id: 'dc-tout-h' }, tr('tout.title')), el('button', { type: 'button', className: 'dc-x', 'aria-label': tr('page.dlg.close'), onclick: () => dlg.close() }, icon('bi-x-lg'))),
      el('div', { className: 'dc-mrule-body' }, el('div', {}, F.of, F.out), F.view),
      el('div', { className: 'dc-dlg-foot dlg-foot-cc' }, F.say, el('button', { type: 'button', className: 'btn-line btn-sm-dc', dataset: { tout: 'close' }, onclick: () => dlg.close() }, tr('page.dlg.close')))));
    dlg.addEventListener('close', () => { if (!dlg || dlg.open) return; const back = F.back; end(); ST.lastFocus = back; restoreFocus(); });
    ask(); outputs(null); root.append(dlg); dlg.showModal(); F.of.querySelector('input:checked')?.focus(); later(0);
  }
  function end() { clearTimeout(timer); dlg.remove(); dlg = null; F = null; idx = null; }
  const scope = () => (F.k === 'picked' ? { k: 'picked', refs: F.refs } : F.k === 'phase' ? { k: 'phase', n: F.phase } : F.k === 'level' ? { k: 'level', name: F.level } : { k: 'all' });

  // ---- 1. of what ----
  function ask() {
    const s = state(), pick = (name, options, value, set) => { const q = el('select', { className: 'dc-select', 'aria-label': tr('tout.k.' + name), dataset: { toutPick: name } }, ...options.map(([v, l]) => el('option', { value: String(v) }, l))); q.value = String(value); q.addEventListener('change', () => { set(q.value); F.k = name; ask(); F.of.querySelector('[data-tout-pick="' + name + '"]').focus(); later(0); }); return q; };
    const more = { phase: () => pick('phase', s.phases.map((p) => [p.n, tr(p.name ? 'rep.phase.named' : 'phase.default', { n: p.n, name: p.name })]), F.phase, (v) => { F.phase = Number(v); }), level: () => pick('level', [...s.levels].sort((a, b) => a.z - b.z).map((l) => [l.name, l.name]), F.level, (v) => { F.level = v; }) };
    F.of.replaceChildren(el('legend', {}, tr('tout.of')), ...['all', 'picked', 'phase', 'level'].filter((k) => (k === 'phase' ? s.phases?.length > 1 : k === 'level' ? s.levels?.length > 1 : true)).map((k) => {
      const none = k === 'picked' && !F.refs.length, i = el('input', { type: 'radio', name: 'dc-tout', value: k, checked: F.k === k, disabled: none, dataset: { tout: k } }); i.addEventListener('change', () => { F.k = k; later(0); });
      return el('div', { className: 'dc-tout-of' }, el('label', { className: 'dc-mrule-check' }, i, el('span', {}, k === 'picked' && !none ? tr('tout.k.picked.n', { n: F.refs.length }) : tr('tout.k.' + k), none ? el('small', {}, tr('tout.none-picked')) : k === 'level' ? el('small', {}, tr('tout.level.rule')) : null)), more[k]?.() || null);
    }));
  }

  // ---- 3. what is made ----
  function outputs(P) {
    F.out.replaceChildren(...OUT.map(([group, list]) => el('fieldset', { className: 'dc-mrule-sec' }, el('legend', {}, tr('tout.g.' + group)), el('div', { className: 'dc-tout-list' }, ...list.map(([key, word, pic, can, make]) => {
      const off = !P || !can(P); return el('button', { type: 'button', className: 'btn-line btn-sm-dc', disabled: off || F.busy, title: P && off ? tr('tout.no') : '', dataset: { toutMake: key }, onclick: () => save(key, make) }, icon(pic), ' ', tr(word));
    })), group === 'drawings' ? el('p', { className: 'dc-note' }, tr('tout.sheets.qty')) : null)));
  }
  async function save(key, make) {
    if (F.busy) return; const f = F; F.busy = true; F.say.textContent = tr('prod.lot.busy'); for (const b of F.out.querySelectorAll('button')) b.disabled = true; await wait(20);
    try { if (F === f) { const part = scopeOf(world(), scope()); await make(part || undefined); } } catch (e) { if (F === f) F.say.textContent = tr('prod.failed', { error: String(e.message || e) }); }
    if (F !== f) return; F.busy = false; if (F.say.textContent === tr('prod.lot.busy')) F.say.textContent = ''; clearTimeout(timer); show(); F.out.querySelector('[data-tout-make="' + key + '"]')?.focus();
  }

  // ---- 2. what goes in ----
  function later(ms = 150) { clearTimeout(timer); timer = setTimeout(() => { if (dlg && !F.busy) show(); }, ms); }
  function show() {
    const w = world(), part = scopeOf(w, scope()), P = part || whole(w), dims = kit.dims, ids = part && new Set(part.picks.ids), pieces = ids ? w.pieces.filter((p) => ids.has(p.id)) : w.pieces, rows = new Map(); F.P = P;
    const add = (mark, name, kg) => { const k = mark + '|' + name, r = rows.get(k) || rows.set(k, { mark, name, n: 0, kg: 0 }).get(k); r.n++; r.kg += kg || 0; };
    for (const p of pieces) add(p.mark, dims(() => p.name), p.kg);
    const steel = [...rows.values()].sort((a, b) => compare(a.mark, b.mark)); rows.clear();
    for (const f of P.state.footings) add(w.marks.footingMark?.get(f.id) || f.id, tr('tout.w.foot'));
    for (const e of P.state.rc?.elements || []) add(w.rcb?.labels?.get(e.id) || e.name || e.id, tr('rc.kind.' + e.kind));
    const all = [...steel, ...rows.values()], els = P.state.rc?.elements?.length || 0, kgBars = (P.schedule?.rows || []).reduce((s, r) => s + r.totalWeight, 0), N = part ? notesOf(w, part) : { joints: [], welds: 0, decks: 0 };
    const sums = [pieces.length && tr('tout.sum.steel', { n: pieces.length, kg: kit.kg(pieces.reduce((s, p) => s + p.kg, 0)) }), P.built.bolts.length && tr('tout.sum.bolts', { n: P.built.bolts.length }), P.state.footings.length && tr('tout.sum.feet', { n: P.state.footings.length }), els && tr('tout.sum.rc', { n: els }), kgBars > 0 && tr('tout.sum.bars', { kg: kit.kg(kgBars) })].filter(Boolean);
    const pairs = new Map(); for (const q of N.joints) { const k = q.in.join(', ') + ' – ' + q.out.join(', '); pairs.set(k, (pairs.get(k) || 0) + 1); }   // the same two marks are told once
    const joints = [...pairs].sort((a, b) => compare(a[0], b[0])).map(([k, n]) => (n > 1 ? k + ' (' + n + ')' : k));
    F.view.replaceChildren(el('h3', {}, tr('tout.in')), sums.length ? el('ul', { className: 'dc-tout-sums' }, ...sums.map((x) => el('li', {}, x))) : el('p', { className: 'dc-note' }, tr('tout.empty')),
      ...(part && all.length ? [el('p', { className: 'dc-note' }, tr('tout.marks'))] : []),
      ...(N.joints.length ? [el('div', { className: 'dc-mrule-warn', dataset: { toutJoints: String(N.joints.length) } }, el('p', {}, tr('tout.joints', { n: N.joints.length, list: joints.slice(0, 6).join('; ') + (joints.length > 6 ? ' …' : '') })), el('p', { className: 'dc-note' }, tr('tout.joints.rule')))] : []),
      ...(N.welds ? [el('p', { className: 'dc-note', dataset: { toutWelds: String(N.welds) } }, tr('tout.welds', { n: N.welds }))] : []),
      ...(N.decks ? [el('p', { className: 'dc-mrule-warn', dataset: { toutDecks: String(N.decks) } }, tr('tout.decks', { n: N.decks }))] : []),
      ...(all.length ? [el('button', { type: 'button', className: 'btn-line btn-sm-dc', dataset: { tout: 'show' }, onclick: () => find(P, pieces) }, icon('bi-eye'), ' ', tr('prod.show')),
        el('div', { className: 'dc-mrule-scroll', tabIndex: 0 }, el('table', { className: 'dc-table' }, el('thead', {}, el('tr', {}, el('th', { scope: 'col' }, tr('prod.col.mark')), el('th', { scope: 'col' }, tr('prod.col.what')), el('th', { scope: 'col', className: 'n' }, tr('prod.col.qty')), el('th', { scope: 'col', className: 'n' }, tr('app.k.weight')))), el('tbody', {}, ...all.slice(0, SHOWN).map((r) => el('tr', {}, el('td', {}, r.mark), el('td', {}, r.name), el('td', { className: 'n' }, String(r.n)), el('td', { className: 'n' }, r.kg ? kit.kg(r.kg) : '')))))),
        ...(all.length > SHOWN ? [el('p', { className: 'dc-note' }, tr('tout.more', { n: all.length - SHOWN }))] : [])] : []));
    outputs(P);
  }
  /** Closes the window and selects what goes in. */
  function find(P, pieces) {
    const seen = new Set(), refs = [...pieces.map((p) => { const q = ST.built.byId.get(p.id); return q?.stair ? { kind: 'stair', id: q.stair } : refForPart(p.id); }), ...P.state.footings.map((f) => ({ kind: 'footing', id: f.id })), ...(P.state.rc?.elements || []).map((e) => ({ kind: 'rc', id: e.id })), ...(P.state.rc?.placed || []).map((b) => ({ kind: 'rchand', id: b.id })), ...(P.state.rc?.loose || []).map((b) => ({ kind: 'rcbar', id: b.id })), ...(P.state.genericWalls || []).map((w) => ({ kind: 'gwall', id: w.id })), ...(P.state.masonry || []).map((w) => ({ kind: 'masonry', id: w.id })), ...(P.state.covers || []).map((w) => ({ kind: 'cover', id: w.id }))].filter((r) => { const k = r && r.kind + r.id; return k && !seen.has(k) && seen.add(k); });
    dlg.close(); if (ST.tool !== 'select') setTool('select'); setSelection(refs);
  }

  return {
    open, opened() { if (dlg) end(); }, heard(text) { if (dlg) F.say.textContent = text; },
    changed() {
      if (!dlg) return; const s = state(), gone = (F.k === 'phase' && !s.phases?.some((p) => p.n === F.phase)) || (F.k === 'level' && !s.levels?.some((l) => l.name === F.level));
      if (!s.phases?.some((p) => p.n === F.phase)) F.phase = s.phases?.[0]?.n || 1; if (!s.levels?.some((l) => l.name === F.level)) F.level = s.levels?.[0]?.name || '';
      if (gone) { F.k = 'all'; F.say.textContent = tr('tout.gone'); } ask(); later();
    },
  };
}
