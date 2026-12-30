/* SPDX-License-Identifier: Apache-2.0 */
/**
 * mark-state-ui.js: how firm a mark is, said beside it (Provisional, Fixed, Issued, In the shop), and why two selected pieces do not have the same mark (mark-styles.js).
 *
 *   mountMarkState({ ST, edit, print }) → {
 *     states()            markStates of the model as it is now
 *     tag(kind, mark)     a small label with the state, or null without a mark
 *     summary()           "12 provisional · 3 fixed …" as one line of text
 *     whyBlock(ids)       [the block for Properties] when two parts are selected and a mark differs, else []
 *     freeNote(done)      a line "12 marks can still change" with a button that fixes them, or null when none can }
 */
import { t as tr } from './i18n.js';
import { el } from './ui-util.js';
import { markStates, whyApart } from './mark-styles.js';
import { keptFrom } from './kept-marks.js';

const ORDER = ['free', 'kept', 'issued', 'shop'];

export function mountMarkState({ ST, edit, print }) {
  let had = null;
  function states() { if (!had || had.marks !== ST.marks || had.m !== ST.model || had.v !== ST.model.version) had = { m: ST.model, marks: ST.marks, v: ST.model.version, S: markStates(ST.model.state, ST.marks) }; return had.S; }
  function tag(kind, mark) { if (!mark) return null; const s = states().of(kind, mark); return el('span', { className: 'dc-mstate is-' + s, title: tr('mstate.' + s + '.title'), dataset: { markState: s } }, tr('mstate.' + s)); }
  const summary = () => ORDER.filter((k) => states().count[k]).map((k) => tr('mstate.n.' + k, { n: states().count[k] })).join(' · ');
  const typeWord = (k) => tr(['hr', 'ld', 'angle'].includes(k) ? 'mrule.kind.' + k : 'rep.type.' + k), shown = (key, v) => (key === 'type' ? typeWord(v) : key === 'firm' ? tr('mstate.' + v) : v === '' || v === 0 ? tr('mstyle.why.nothing') : typeof v === 'number' ? tr('app.unit.mm', { v }) : v);

  function whyBlock(ids) {
    if (ids.length !== 2 || !ST.built.byId.has(ids[0]) || !ST.built.byId.has(ids[1])) return [];
    const M = ST.marks, r = whyApart({ state: ST.model.state, built: ST.built, marks: M }, ...ids); if (!r) return [];
    const [a, b] = ids.map((id) => M.asmMark.get(M.asmOf.get(id)) || ''), [p, q] = ids.map((id) => M.partMark.get(id) || ''), main = ids.every((id) => M.asmOf.get(id) === id), two = !r.same.part && (r.same.asm || !main) ? [p, q] : [a, b];
    const box = el('div', { className: 'dc-props dc-block', dataset: { markWhy: '' } }, el('p', { className: 'dc-sub' }, tr(r.why.length ? 'mstyle.why' : 'mstyle.why.same')));
    if (!r.why.length) { box.append(el('p', { className: 'dc-note span' }, tr('mstyle.why.same.note', { mark: main ? a : p }))); return [box]; }
    if (r.same.part) box.append(el('p', { className: 'dc-note span' }, tr(main ? 'mstyle.why.part' : 'mstyle.why.on', { mark: p })));
    box.append(el('table', { className: 'dc-table span' }, el('thead', {}, el('tr', {}, el('td', {}), el('th', { scope: 'col' }, two[0]), el('th', { scope: 'col' }, two[1]))),
      el('tbody', {}, ...r.why.map((w) => (w.a === '' && w.b === '' ? el('tr', {}, el('td', { colSpan: 3 }, tr('mstyle.why.' + w.key))) : el('tr', {}, el('th', { scope: 'row' }, tr('mstyle.why.' + w.key)), el('td', {}, shown(w.key, w.a)), el('td', {}, shown(w.key, w.b))))))));
    return [box];
  }

  function freeNote(done) {
    const n = states().count.free; if (!n) return null;
    return el('span', { className: 'dc-note', dataset: { marksFree: String(n) } }, tr(n === 1 ? 'mstate.can.one' : 'mstate.can', { n }) + ' ', el('button', { type: 'button', className: 'dc-linkbtn', dataset: { marksFix: '' }, title: tr('marks.kept.keep.hint'), onclick: () => {
      if (edit(tr('marks.kept.undo.keep'), (tx) => tx.keepMarks(keptFrom(ST.marks, ST.model.state.footings))) !== null) { print(tr('marks.kept.done.keep')); done?.(); }
    } }, tr('mstate.fix')));
  }
  return { states, tag, summary, whyBlock, freeNote };
}
