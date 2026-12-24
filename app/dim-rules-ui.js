/* SPDX-License-Identifier: Apache-2.0 */
/**
 * dim-rules-ui.js — the dimension settings of this sheet, of its kind and of the project (dim-rules.js), in the bar under the sheet of the Drawings and
 * Shop drawing windows: where the ones in force come from, the window that changes them, and "Use for all beams" for what this sheet has of its own.
 *
 *   dimRulesTool(host) → the tool of the bar's slot 'drule' (sheet-tools.js says what a tool and its host are)
 *   mountRules({ ctx, root, draw }) → one for both windows (drawings-ui.js), as ctx.rules:
 *     open(kind, sheet, commit)    the window, for the sheet shown. commit(label, fn(tx)) as the host's
 *     askChange(change, { nextSettings?, only? }) → Promise of the change to make, or null: not now. It asks when issued sheets would show as changed (all of
 *       them, or only the sheets not issued: the others then keep what they have) or when dimensions moved by hand would be left out. only: the one sheet that
 *       is changed on purpose, which is not asked about. draw: dim-rules.js effectsOf
 * The window also keeps the whole drawing setup in the project, or lets it go (draw-setup.js).
 */
import { t as tr } from './i18n.js';
import { el } from './ui-util.js';
import { DIM_GROUPS, DIM_HEIGHTS, DIM_ORDS, DIM_STYLES, DIM_UNITS, DIM_WEIGHTS, OFFSETS } from './dim-style.js';
import { recordsOf } from './sheet-context.js';
import { drawOptions } from './sheet-state.js';
import { NO_SETUP, hasSetup, setupOf } from './draw-setup.js';
import { PART_TYPES, RULE_KEYS, RULE_KEYS_OF, SHEET_TYPES, baseId, effectsOf, inForce, layersOf, makeChange, typesOf, whatOf } from './dim-rules.js';

const YES = [true, false], GAPS = [0, 1, 2, 3, 4, 5, 6, 8, 10];
const CHOICES = { style: DIM_STYLES, ord: DIM_ORDS, minGap: GAPS, h: DIM_HEIGHTS, group: YES, ...Object.fromEntries(DIM_GROUPS.map((k) => [k, YES])), units: DIM_UNITS, weights: DIM_WEIGHTS, asmDims: ['all', 'plates', 'locate'], curves: YES, offsets: OFFSETS };
const LABEL = { ord: 'drule.ord', minGap: 'drule.gap', weights: 'set.weights', asmDims: 'set.asm-dims.label', curves: 'drule.curves', offsets: 'drule.offsets' };
const WORDS = { style: 'set.dims.style.', ord: 'drule.ord.', units: 'set.dims.units.', weights: 'set.weights.', asmDims: 'set.asm-dims.' };
const ORDER = ['style', 'ord', 'minGap', 'h', 'group', ...DIM_GROUPS, 'curves', 'offsets', 'units', 'weights', 'asmDims'].filter((k) => RULE_KEYS.includes(k));
const labelOf = (k) => tr(LABEL[k] || 'set.dims.' + k);
const wordOf = (k, v) => (typeof v === 'boolean' ? tr(v ? 'drule.yes' : 'drule.no') : k === 'minGap' && !v ? tr('drule.gap.auto') : k === 'offsets' ? (v ? String(v) : tr('drule.offsets.auto')) : k === 'h' || k === 'minGap' ? v + ' mm' : tr(WORDS[k] + v));
const typeWord = (type) => tr('drule.type.' + type);
const fromWord = (x) => (x.from === 'type' ? tr('drule.from.type', { type: typeWord(x.type) }) : tr('drule.from.' + x.from));
const MANY = 12;   // sheets named in the question; the rest is counted

/** The settings of a sheet, layer by layer, and what it is. */
function lookAt(ctx, sheet) {
  const what = sheet && whatOf(sheet.id, ctx), at = { state: ctx.model.state, settings: ctx.settings, recs: recordsOf(ctx.model.state, ctx.marks) };
  const types = what && typesOf(what), rules = at.state.sheetSetup?.dimRules || {}, mixed = !!what?.parts?.some((part) => typesOf({ kind: 'shop', part }).some((k) => rules[k] && !types.includes(k)));   // parts of several kinds on one sheet, and a rule for one of them
  return what ? { what, types, mixed, layers: layersOf(what, sheet.id, at), rec: at.recs.sheetOpts.get(baseId(sheet.id)) || null } : null;
}
/** A sheet's record with these dimension settings and no others; what else it has (paper, scale) stays. */
const OTHER = ['paper', 'layout', 'sections', 'below'], OTHER_WORDS = { paper: 'set.paper.label', layout: 'set.layout.label', sections: 'set.sections.label', below: 'set.below.label' };
const recordWith = (sheet, rec, { asmDims, ...dims }) => ({ ...rec, sheet: baseId(sheet.id), ...(sheet.own ? { own: sheet.own } : {}), dims, asmDims });
/** A kind's rule in the project's setup; an empty one takes it out. */
const ruleOf = (state, type, dims) => ({ dimRules: { ...state.sheetSetup?.dimRules, [type]: dims } });

export function dimRulesTool(host) {
  const { ctx, kind, bar, sheet, commit } = host;
  if (!bar.querySelector('[data-dimbar-slot="drule"]') || !ctx.rules) return null;
  const from = el('span', { className: 'dc-drule-from', dataset: { druleFrom: '' } });
  const open = el('button', { type: 'button', className: 'btn-line btn-sm-dc', dataset: { druleOpen: '' }, onclick: () => ctx.rules.open(kind, sheet(), commit) }, tr('drule.open'));
  const all = el('button', { type: 'button', className: 'btn-line btn-sm-dc', dataset: { druleAll: '' }, onclick: useForAll });
  const topType = (q) => q.types[q.types.length - 1];
  async function useForAll() {
    const s = sheet(), q = lookAt(ctx, s), own = q?.layers.find((l) => l.from === 'sheet')?.dims, type = q && topType(q);
    if (!own || !type) return;
    const m = ctx.model, v = m.version, state = m.state, change = await ctx.rules.askChange({ setup: ruleOf(state, type, { ...state.sheetSetup?.dimRules?.[type], ...own }), sheets: [recordWith(s, q.rec, {})] });
    if (!change) return;
    if (ctx.model !== m || m.version !== v) { ctx.print(tr('drule.moved')); host.sync(); return; }   // a colleague's edit came in: their rules would be lost
    commit(tr('drule.undo.type', { type: typeWord(type) }), (tx) => makeChange(tx, change));
  }
  return {
    id: 'drule',
    panel(slot) {
      const q = lookAt(ctx, sheet());
      slot.hidden = !q;
      if (!q) return;
      if (!slot.firstChild) slot.append(from, open, all);
      const top = q.layers.filter((l) => Object.keys(l.dims).length).at(-1), type = topType(q);
      from.textContent = tr('drule.now', { from: q.mixed && top.from !== 'sheet' ? tr('drule.from.mixed') : fromWord(top) });
      all.hidden = top.from !== 'sheet' || !type || baseId(sheet().id) === 'field:1';
      if (!all.hidden) all.textContent = tr('drule.for-all', { type: typeWord(type) });
    },
  };
}

export function mountRules({ ctx, root, draw }) {
  let dlg = null, now = null;   // now: { kind, sheet, commit, target, draft }
  const parts = {};
  const shell = (id, title, ...body) => { const d = el('dialog', { className: 'dc-dialog dc-drule', 'aria-labelledby': id }, el('div', { className: 'dc-dlg' },
    el('div', { className: 'dc-dlg-head dlg-head-cc' }, el('h2', { className: 'dc-h', id }, title), el('button', { type: 'button', className: 'dc-x', 'aria-label': tr('page.dlg.close'), onclick: () => d.close() }, el('i', { className: 'bi bi-x-lg', 'aria-hidden': 'true' }))), ...body)); root.append(d); return d; };
  const button = (key, onclick, main = false) => el('button', { type: 'button', className: (main ? 'btn-plot' : 'btn-line') + ' btn-sm-dc', dataset: { drule: key }, onclick }, tr('drule.' + key));

  // ---- the question ----
  async function askChange(change, { nextSettings = ctx.settings, only = null } = {}) {
    const eff = effectsOf({ state: ctx.model.state, settings: ctx.settings, nextSettings, change, built: ctx.built, marks: ctx.marks, draw });
    if (only) eff.issued = [];
    if (!eff.issued.length && !eff.lost.length) return change;
    const { issued, lost, pins, stay } = eff, names = (l) => l.slice(0, MANY).map((x) => x.number + ' (' + x.rev + ')').join(', ') + (l.length > MANY ? ' ' + tr('drule.ask.more', { n: l.length - MANY }) : '');
    return new Promise((done) => {
      let answer = null;
      const give = (v) => () => { answer = v; d.close(); }, same = (x) => pins.some((p) => p.sheet === x.sheet);
      const rest = lost.filter((x) => !pins.some((p) => p.sheet === baseId(x.id)));
      const listOf = (l) => el('ul', { className: 'dc-drule-lost' }, ...l.slice(0, 200).map((x) => el('li', {}, tr(x.hide ? 'drule.ask.lost.hidden' : 'drule.ask.lost.one', { number: x.number, label: x.label || '—' }))));
      const d = shell('dc-drule-ask-h', tr('drule.ask'), el('div', { className: 'dc-drule-body' },
        ...(issued.length ? [el('p', {}, tr('drule.ask.issued', { n: issued.length })), el('p', { className: 'dc-note' }, names(issued))] : []),
        ...(lost.length ? [el('p', {}, tr('drule.ask.lost', { n: lost.length })), listOf(lost), el('p', { className: 'dc-note' }, tr('drule.ask.lost.stay'))] : []),
        ...(issued.length ? [el('p', { className: 'dc-note' }, tr('drule.ask.only') + (stay ? ' ' + tr('drule.ask.stay', { n: stay }) : '') + (lost.length && rest.length < lost.length ? ' ' + tr('drule.ask.only.lost', { n: rest.length }) : ''))] : [])),
      el('div', { className: 'dc-dlg-foot dlg-foot-cc' }, button('ask.back', give(null)),
        ...(issued.length ? [button('ask.unissued', give({ ...change, sheets: [...(change.sheets || []).filter((x) => !same(x)), ...pins] }), true)] : []), button(issued.length ? 'ask.all' : 'ask.yes', give(change), !issued.length)));
      d.dataset.druleAsk = '';
      d.addEventListener('close', () => { d.remove(); done(answer); });
      d.showModal();
    });
  }

  // ---- the window ----
  function build() {
    if (dlg) return;
    parts.target = el('select', { className: 'dc-select', id: 'dc-drule-target', dataset: { druleTarget: '' }, onchange: () => { now.target = parts.target.value; load(); } });
    parts.form = el('div', { className: 'dc-props dc-drule-form' }); parts.mixed = el('p', { className: 'dc-note', dataset: { druleMixed: '' } }, tr('drule.mixed'));
    parts.other = el('p', { className: 'dc-note', dataset: { druleOther: '' } }); parts.follow = button('follow', follow);
    parts.others = el('div', { className: 'dc-tb-row' }, parts.other, parts.follow);
    parts.roll = el('input', { type: 'text', className: 'dc-input', id: 'dc-drule-roll', maxLength: 200, dataset: { druleRoll: '' } });
    parts.rolled = el('div', { className: 'dc-props dc-drule-form' }, el('label', { for: 'dc-drule-roll' }, tr('drule.roll')), el('div', {}, parts.roll, el('p', { className: 'dc-note' }, tr('drule.roll.hint'))));
    parts.setup = el('p', { className: 'dc-note', dataset: { druleSetup: '' } });
    parts.keep = button('setup.keep', () => setup(true)); parts.free = button('setup.free', () => setup(false));
    parts.note = el('span', { className: 'dc-note', 'aria-live': 'polite', dataset: { druleNote: '' } });
    parts.clear = button('clear', () => { now.draft = {}; apply(); });
    parts.apply = button('apply', apply, true);
    dlg = shell('dc-drule-h', tr('drule.title'), el('div', { className: 'dc-drule-body' },
      el('div', { className: 'dc-tb-row' }, el('label', { for: 'dc-drule-target' }, tr('drule.for')), parts.target),
      parts.mixed, parts.form, parts.rolled, parts.others, el('p', { className: 'dc-note' }, tr('drule.hint')),
      el('fieldset', { className: 'dc-drule-setup' }, el('legend', {}, tr('drule.setup')), parts.setup, el('div', { className: 'dc-tb-row' }, parts.keep, parts.free))),
    el('div', { className: 'dc-dlg-foot dlg-foot-cc' }, parts.note, parts.clear, button('cancel', () => dlg.close()), parts.apply));
    dlg.dataset.druleDlg = '';
  }
  const rules = () => ctx.model.state.sheetSetup?.dimRules || {};
  /** What the chosen target says now. */
  const said = () => (now.target === 'sheet' ? now.look.layers.find((l) => l.from === 'sheet')?.dims : now.target === 'project' ? now.look.layers[1].dims : rules()[now.target]) || {};
  const keysOf = (target) => (target === 'project' ? RULE_KEYS : target !== 'sheet' ? RULE_KEYS_OF[target] : (RULE_KEYS_OF[now.look.types.at(-1)] || RULE_KEYS).filter((k) => now.look.what.kind !== 'shop' || !['asmDims', 'weights'].includes(k)));
  /** The layers under the chosen target, on this sheet; for a kind this sheet is not of, those of the project. */
  function below() {
    const L = now.look.layers, i = now.target === 'sheet' ? L.findIndex((l) => l.from === 'sheet') : L.findIndex((l) => (now.target === 'project' ? l.from === 'project' : l.type === now.target));
    if (i >= 0) return L.slice(0, i);
    if (now.target === 'sheet') return L;
    const mine = now.look.types.indexOf(now.target), under = mine < 0 ? [] : now.look.types.slice(0, mine);
    return L.filter((l) => l.from === 'browser' || l.from === 'project' || under.includes(l.type));
  }
  function open(kind, sheet, commit) {
    const look = sheet && lookAt(ctx, sheet);
    if (!look) return;
    build();
    now = { kind, sheet, commit, look, target: baseId(sheet.id) === 'field:1' ? 'field' : 'sheet', draft: {} };
    fillTargets(); load();
    if (!dlg.open) dlg.showModal();
    parts.target.focus();
  }
  function fillTargets() {
    const { types } = now.look, opt = (v, s) => el('option', { value: v }, s), kinds = (l) => l.map((k) => opt(k, typeWord(k) + (rules()[k] ? ' ' + tr('drule.has') : '')));
    const mine = [...types].reverse(), others = [...PART_TYPES, ...SHEET_TYPES].filter((k) => !types.includes(k));
    parts.target.replaceChildren(...(baseId(now.sheet.id) === 'field:1' ? [] : [opt('sheet', tr('drule.this', { number: now.sheet.number || now.sheet.mark || '' }))]), ...kinds(mine), opt('project', tr('drule.project')), el('optgroup', { label: tr('drule.others') }, ...kinds(others)));
    parts.target.value = now.target;
  }
  function load() { now.draft = Object.fromEntries(Object.entries(said()).filter(([k]) => keysOf(now.target).includes(k))); parts.note.textContent = ''; parts.roll.value = ctx.model.state.sheetSetup?.rollNote || ''; show(); }
  function show() {
    const under = inForce(below()), here = inForce(now.look.layers), mine = now.target === 'sheet' || now.target === 'project' || now.look.types.includes(now.target), rank = (x) => ['browser', 'project', 'type', 'sheet'].indexOf(x.from);
    const level = now.target === 'sheet' ? 3 : now.target === 'project' ? 1 : 2;
    parts.form.replaceChildren(...ORDER.filter((k) => keysOf(now.target).includes(k)).flatMap((k) => {
      const v = now.draft[k], id = 'dc-drule-' + k, opts = CHOICES[k].includes(v) || v === undefined ? CHOICES[k] : [...CHOICES[k], v].sort((a, b) => a - b);   // a value from a file that is not in the list
      const sel = el('select', { className: 'dc-select', id, dataset: { druleKey: k }, onchange: () => { if (sel.value === '') delete now.draft[k]; else now.draft[k] = opts[Number(sel.value)]; } },
        el('option', { value: '' }, tr('drule.inherit', { value: wordOf(k, under[k].value), from: fromWord(under[k]) })), ...opts.map((o, i) => el('option', { value: String(i) }, wordOf(k, o))));
      sel.value = v === undefined ? '' : String(opts.indexOf(v));
      const over = mine && here[k] && (rank(here[k]) > level || (level === 2 && here[k].type && now.look.types.indexOf(here[k].type) > now.look.types.indexOf(now.target)));
      return [el('label', { for: id }, labelOf(k)), el('div', {}, sel, ...(over ? [el('p', { className: 'dc-note' }, tr('drule.over', { value: wordOf(k, here[k].value), from: fromWord(here[k]) }))] : []))];
    }));
    parts.mixed.hidden = !(now.target === 'sheet' && now.look.what.parts?.length > 1 && new Set(now.look.what.parts.map((part) => typesOf({ kind: 'shop', part }).join())).size > 1);
    parts.rolled.hidden = now.target !== 'project';
    parts.clear.disabled = !Object.keys(said()).length;
    const rec = now.look.rec, other = now.target === 'sheet' && rec ? OTHER.filter((k) => rec[k] !== undefined) : [];
    parts.others.hidden = !other.length;
    parts.other.textContent = tr('drule.other', { list: other.map((k) => tr(OTHER_WORDS[k])).join(', ') });
    const kept = hasSetup(ctx.model.state);
    parts.setup.textContent = tr('drule.setup.' + kept);
    parts.keep.hidden = kept === 'all'; parts.free.hidden = kept === 'none';
  }
  /** Asks what has to be asked, makes the change as one undo step and shows the sheets with it. */
  async function make(change, label, only = null) {
    const m = ctx.model, v = m.version;
    parts.note.textContent = tr('drule.checking'); parts.apply.disabled = true;
    try {
      await new Promise((r) => setTimeout(r));   // the words first: a large set takes a while to draw
      const ok = await askChange(change, { only });
      parts.note.textContent = '';
      if (!ok) return false;
      if (ctx.model !== m || m.version !== v) { parts.note.textContent = tr('drule.moved'); return false; }   // a colleague's edit came in: what was asked is not the model any more
      return now.commit(label, (tx) => makeChange(tx, ok));
    } finally { parts.apply.disabled = false; }
  }
  async function apply() {
    const { target, draft, sheet } = now, state = ctx.model.state, rec = lookAt(ctx, sheet)?.rec;   // as it is now: a colleague may have changed it since the window opened
    // what a rule says and this window does not show for its kind stays as it is
    const vals = { ...Object.fromEntries(Object.entries(said()).filter(([k]) => !keysOf(target).includes(k))), ...draft }, { asmDims, ...dims } = vals;
    const change = target === 'sheet' ? { sheets: [recordWith(sheet, rec, vals)] } : { setup: target === 'project' ? { dims, asmDims: asmDims ?? null, rollNote: parts.roll.value.trim() || null } : ruleOf(state, target, vals) };
    const label = target === 'sheet' ? tr('drule.undo.sheet', { number: sheet.number || sheet.mark || '' }) : target === 'project' ? tr('drule.undo.project') : tr('drule.undo.type', { type: typeWord(target) });
    if (await make(change, label, target === 'sheet' ? sheet.id : null)) dlg.close(); else if (dlg.open) reload();
  }
  /** What this sheet keeps besides its dimensions ("Only sheets not issued" leaves it so): let go, it is drawn as the others again. */
  async function follow() {
    const rec = lookAt(ctx, now.sheet)?.rec;
    if (rec && await make({ sheets: [{ ...rec, sheet: baseId(now.sheet.id), ...Object.fromEntries(OTHER.map((k) => [k, undefined])) }] }, tr('drule.undo.follow', { number: now.sheet.number || now.sheet.mark || '' }), now.sheet.id)) reload();
  }
  function reload() { const look = lookAt(ctx, now.sheet); if (!look) { dlg.close(); return; } now.look = look; fillTargets(); show(); }
  async function setup(keep) {
    const s = drawOptions(ctx.model.state, ctx.settings);
    if (!(await make({ setup: keep ? setupOf(s) : { ...NO_SETUP } }, tr(keep ? 'drule.undo.keep' : 'drule.undo.free')))) return;
    reload(); load();
    parts.note.textContent = tr(keep ? 'drule.setup.done' : 'drule.setup.freed') + (keep && /^tpl:(?!generic$)/.test(s.block) ? ' ' + tr('drule.setup.block') : '');
  }
  return { open, askChange };
}
