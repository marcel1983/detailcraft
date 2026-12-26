/* SPDX-License-Identifier: Apache-2.0 */
/**
 * weld-filler-ui.js — the filler metal of the welds on the screen (weld-filler.js): the project's in the Welds tab with its efficiency, and that of a joint, an assembly, several of them or a weld put in by hand in their
 * properties. weld-ui.js puts them where they go.
 *
 * mountFiller(ctx) → { panel(), fields(scope, id, ref), manyFields(targets, done), jointNotes(welds), efficiency() }      ctx: { ST, print, edit, selectIn, field }
 *   scope 'project' | 'conn' | 'asm' | 'weld'; ref: what it is looked up by above that place ({ conn, asm })      efficiency(): the field alone, for the window of the report: the same value
 */
import { el } from './ui-util.js';
import { t as tr } from './i18n.js';
import { USUAL, CELLS, FILL_KEYS, TYPICAL, fillerNames, fillerOf, readPercent, cleanFiller, strengthOf } from './weld-filler.js';
import { onSite } from './weld-list.js';
import { tellFillers } from './weld-report.js';
import { toldText } from './weld-report-out.js';

const OTHER = '\u0002', SEVERAL = '\u0001';   // never a name: control characters are stripped from those
const AS = { fsf: { field: false, kind: 'fillet' }, fsg: { field: false, kind: 'cjp' }, fff: { field: true, kind: 'fillet' }, ffg: { field: true, kind: 'cjp' } };

export function mountFiller(ctx) {
  const { ST, print, edit, selectIn, field } = ctx, state = () => ST.model.state, apart = new Set();   // apart: the places opened to tell shop and site, fillet and groove apart
  const known = (name) => fillerNames(state()).includes(name);
  /** A name of its own goes on the project's list with the change that first uses it. */
  const keepName = (tx, name) => { if (name && !known(name)) tx.setFiller(name, { own: true }); };
  const label = (name) => { const u = USUAL.find((x) => x.name === name); return u ? name + ' (' + u.process + (u.checked ? '' : ', ' + tr('wfill.unchecked')) + ')' : name + (strengthOf(name) ? '' : ' (' + tr('wfill.unchecked') + ')'); };

  /** The list of fillers with "Other…", which turns into a box to type in. now: what is chosen here; none: what an empty one says; put(name, also) */
  function picker(now, none, put, data, mixed = false) {
    const names = fillerNames(state()), all = now && !names.includes(now) ? [now, ...names] : names;
    const s = selectIn([['', none], ...all.map((n) => [n, label(n)]), [OTHER, tr('wfill.other')]], mixed ? '' : now, (v) => {
      if (v === SEVERAL) return; if (v !== OTHER) { put(v); return; }
      const i = el('input', { type: 'text', className: 'dc-input', maxLength: 40, id: s.id, 'aria-label': tr('wfill.other.ask'), title: tr('wfill.other.ask'), placeholder: tr('wfill.new'), autocomplete: 'off', spellcheck: false, dataset: { ...s.dataset, fillerOther: '' } }); let done = false;
      const back = () => { if (done) return; done = true; s.value = mixed ? SEVERAL : now; i.replaceWith(s); }, take = () => { const n = cleanFiller(i.value); if (!n || done) return back(); done = true; put(n); };
      i.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); take(); } else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); back(); s.focus(); } }); i.addEventListener('blur', take); s.replaceWith(i); i.focus();
    });
    if (mixed) { s.prepend(el('option', { value: SEVERAL, className: 'dc-varies', disabled: true }, tr('weld.many.several'))); s.value = SEVERAL; s.classList.add('dc-varies'); }
    Object.assign(s.dataset, data); return s;
  }

  function fields(scope, id = '', ref = {}) {
    const q = state().weldQc || {}, own = (scope === 'project' ? q : q[scope]?.[id]) || {}, key = scope + ':' + id, split = CELLS.some((c) => own[c]) || apart.has(key);
    const above = (c) => (scope === 'project' ? '' : fillerOf(state(), ref, AS[c]).name), four = [...new Set(CELLS.map(above))];
    const put = (k) => (name) => { if (edit(tr('wfill.undo'), (tx) => { keepName(tx, name); if (scope === 'project') tx.setWeldFiller({ [k]: name }); else tx.setWeldOverride(scope, id, { [k]: name }); return true; }) !== null && scope === 'project' && k === 'fill') print(name ? tr('wfill.set', { name }) : tr('wfill.cleared')); };
    const none = (v) => (v ? tr('weld.above', { value: v }) : tr('weld.not-set')), out = [...field(tr('wfill.f.all'), picker(own.fill || '', four.length > 1 ? tr('weld.many.above') : none(four[0]), put('fill'), { weldFiller: scope }))];
    if (scope === 'weld') return out;   // one weld is one of the four
    const box = el('input', { type: 'checkbox', checked: split, disabled: CELLS.some((c) => own[c]), dataset: { fillerApart: scope }, onchange: () => { if (box.checked) apart.add(key); else apart.delete(key); ctx.redraw(scope); } });
    out.push(el('label', { className: 'dc-check span' }, box, ' ', tr('wfill.split')));
    if (split) for (const c of CELLS) out.push(...field(tr('wfill.f.' + c), picker(own[c] || '', none(own.fill || above(c)), put(c), { weldFiller: scope, cell: c })));
    return out;
  }
  /** The same choice for several at once (weld-ui.js manyBlock): one undo step. */
  function manyFields(targets, done) {
    return ['fill'].flatMap((k) => { const own = new Set(targets.map((x) => x.own[k])), s = picker([...own][0] || '', tr('weld.many.above'), (name) => { if (edit(tr('wfill.undo'), (tx) => { keepName(tx, name); tx.setWeldOverrides(targets, { [k]: name }); return true; }) !== null) done(tr('wfill.f.all'), targets.length); }, { weldMany: k }, own.size > 1); return field(tr('wfill.f.all'), s); });
  }
  /** What is said of some welds and their fillers, in lines. */
  function jointNotes(welds) {
    const list = welds.map((w) => ({ weld: w, kind: w.kind, mark: '', filler: fillerOf(state(), { hand: w.hand, conn: w.conn, asm: ST.marks.asmOf.get(w.between[1]) }, { field: onSite(w, ST.marks), kind: w.kind }).name })), { told, unread } = tellFillers({ state: state(), built: ST.built }, list);
    return [...told.map((w) => el('p', { className: 'dc-warn dc-note span', dataset: { fillerWarn: w.code } }, toldText(w))), ...(unread.n ? [el('p', { className: 'dc-note span', dataset: { fillerUnread: '' } }, tr('wrep.unread', { list: unread.fillers.join(', ') }))] : [])];
  }

  // ---- the efficiency
  function percentBox(now, holder, put, data, what) {   // what: how the value is called, for the status line
    const i = el('input', { type: 'text', inputMode: 'decimal', className: 'dc-input dc-num', value: now === undefined ? '' : String(now), placeholder: holder, autocomplete: 'off', spellcheck: false, dataset: data });
    i.addEventListener('change', () => { const s = i.value.trim(), v = s ? readPercent(s) : null; if (v === undefined) { i.setAttribute('aria-invalid', 'true'); print(tr('wfill.eff.bad', { v: s.slice(0, 20) })); ctx.say?.(tr('wfill.eff.bad', { v: s.slice(0, 20) })); return; } i.removeAttribute('aria-invalid'); ctx.say?.(''); if (put(v) !== null) print(what + ': ' + (v ?? holder)); });
    return i;
  }
  const efficiency = () => field(tr('wfill.eff'), percentBox(state().weldQc?.eff, tr('wfill.eff.typical'), (v) => edit(tr('wfill.undo.eff'), (tx) => { tx.setWeldFiller({ eff: v }); return true; }), { fillerEff: '' }, tr('wfill.eff')));

  function panel() {
    const s = state(), used = new Map(); let unset = 0;
    for (const w of ST.built.welds) { const n = fillerOf(s, { hand: w.hand, conn: w.conn, asm: ST.marks.asmOf.get(w.between[1]) }, { field: onSite(w, ST.marks), kind: w.kind }).name; if (n) used.set(n, (used.get(n) || 0) + 1); else unset++; }
    const rec = s.weldQc?.fillers || [], names = [...new Set([...used.keys(), ...rec.map((x) => x.name)])], input = el('input', { type: 'text', className: 'dc-input', maxLength: 40, 'aria-label': tr('wfill.new'), placeholder: tr('wfill.new'), autocomplete: 'off', dataset: { fillerNew: '' } });
    const add = () => { const n = cleanFiller(input.value); if (!n || names.includes(n) || known(n)) return; input.value = ''; input.blur(); edit(tr('wfill.undo'), (tx) => { tx.setFiller(n, { own: true }); return true; }); }; input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); add(); } });
    return [el('div', { className: 'dc-rep-head' }, el('h3', {}, tr('wfill.title'))),
      el('div', { className: 'dc-props', dataset: { fillerProject: '' } }, ...fields('project')),
      ...(ST.built.welds.length ? [el('p', { className: 'dc-note', dataset: { fillerUnset: String(unset) } }, unset ? tr('wfill.unset', { n: unset }) : tr('wfill.allset'))] : []),
      el('p', { className: 'dc-note' }, tr('wfill.note')),
      el('div', { className: 'dc-props' }, ...efficiency()), el('p', { className: 'dc-note' }, tr('wfill.eff.note')),
      ...(names.length ? [el('p', { className: 'dc-sub' }, tr('wfill.eff.for')), el('div', { className: 'dc-props', dataset: { fillerList: '' } }, ...names.flatMap((n) => { const x = rec.find((y) => y.name === n); return field(label(n), el('span', { className: 'dc-row' }, percentBox(x?.eff, tr('wfill.eff.as'), (v) => edit(tr('wfill.undo.eff'), (tx) => { tx.setFiller(n, { eff: v === null ? undefined : v }); return true; }), { fillerEffOf: n }, tr('wfill.eff.of', { name: n })), x?.own ? el('button', { type: 'button', className: 'shell-x', title: tr('wfill.remove', { name: n }), 'aria-label': tr('wfill.remove', { name: n }), onclick: () => edit(tr('wfill.undo'), (tx) => { tx.setFiller(n, null); return true; }) }, el('i', { className: 'bi bi-x-lg', 'aria-hidden': 'true' })) : null)); }))] : []),
      el('div', { className: 'dc-row' }, input, el('button', { type: 'button', className: 'btn-line btn-sm-dc', dataset: { fillerAdd: '' }, onclick: add }, tr('wfill.add')))];
  }
  return { panel, fields, manyFields, jointNotes, efficiency, FILL_KEYS, TYPICAL };
}
