/* SPDX-License-Identifier: Apache-2.0 */
/**
 * codes/codes-ui.js — the "Codes of this project" window: which code the steel, the concrete and the masonry are worked out with, what is checked with it, and what another one would judge differently, said before
 * it is chosen (codes.js, codes-change.js). One undo step for each choice; looking changes nothing.
 *
 *   mountCodes({ ST, root, edit, print, ask, restoreFocus, mayEdit, problems }) → { open() }
 *     mayEdit() → may this person change the model; else the codes are text        problems(state) → how many problems that state has, or null: then nothing is said of them
 */
import { t as tr } from '../i18n.js';
import { el } from '../ui-util.js';
import { codesOf, codeFor, codeText } from './codes.js';
import { setCode, differ, bigJob, gradeWith } from './codes-change.js';

const SHOWN = 10, MATERIALS = ['steel', 'concrete', 'masonry'];   // masonry can also be none chosen: ''

export function mountCodes({ ST, root, edit, print, ask, restoreFocus, mayEdit = () => true, problems = null }) {
  let dlg = null, F = null, at = null, from = null, picked = {};
  const note = (text, data = {}) => el('p', { className: 'dc-note', dataset: data }, text), name = (id, material) => (codeFor(ST.model.state, material).id === id && !codeFor(ST.model.state, material).known ? id : codeText(id, material));

  function open() {
    if (dlg) return;
    from = document.activeElement; picked = {};
    F = { view: el('div', { className: 'dc-codes-view dc-drule-body' }), say: el('span', { className: 'dc-note', role: 'status' }) };
    dlg = el('dialog', { className: 'dc-dialog dc-codes', 'aria-labelledby': 'dc-codes-h' }, el('div', { className: 'dc-dlg' },
      el('div', { className: 'dc-dlg-head dlg-head-cc' }, el('h2', { className: 'dc-h', id: 'dc-codes-h' }, tr('codes.title')), el('button', { type: 'button', className: 'dc-x', 'aria-label': tr('page.dlg.close'), onclick: () => dlg.close() }, el('i', { className: 'bi bi-x-lg', 'aria-hidden': 'true' }))),
      F.view,
      el('div', { className: 'dc-dlg-foot dlg-foot-cc' }, F.say, el('button', { type: 'button', className: 'btn-line btn-sm-dc', dataset: { codes: 'close' }, onclick: () => dlg.close() }, tr('page.dlg.close')))));
    dlg.addEventListener('close', () => { dlg.remove(); dlg = null; F = null; ST.lastFocus = from; restoreFocus(); });
    show(); root.append(dlg); dlg.showModal();
  }

  function show(focus = null) {
    at = { m: ST.model, v: ST.model.version };
    F.view.replaceChildren(...MATERIALS.map(row), note(tr('codes.note')));
    if (focus) F.view.querySelector(`[data-codes-pick="${focus}"]`)?.focus();
  }

  function row(material) {
    const is = codeFor(ST.model.state, material), to = picked[material] ?? is.id ?? '', id = 'dc-codes-' + material, list = codesOf(material), may = mayEdit(), what = list.find((c) => c.id === to)?.what || list[0].what;
    const title = tr('codes.' + material), head = may ? el('select', { id, className: 'select-cc', dataset: { codesPick: material }, onchange: (e) => { picked[material] = e.target.value; F.say.textContent = ''; show(material); } }, ...(is.known ? [] : [[is.id, is.id]]).concat(material === 'masonry' ? [['', tr('codes.masonry.none')]] : [], list.map((c) => [c.id, name(c.id, material)])).map(([v, label]) => el('option', { value: v, selected: v === to }, label))) : el('span', { dataset: { codesIs: material } }, !is.id ? tr('codes.masonry.none') : is.known ? name(is.id, material) : is.id);
    return el('section', { className: 'dc-block', dataset: { codesRow: material } }, el('div', { className: 'dc-props' }, may ? el('label', { htmlFor: id }, title) : el('span', {}, title), head),
      note(tr(what)), ...(material === 'steel' && to === 'none' ? [note(tr('codes.steel-none'), { codesNone: '' })] : []), ...(to === '' ? [note(tr('codes.masonry-none'), { codesNone: '' })] : []), ...(is.known ? [] : [note(tr('codes.kept', { code: is.id, used: codeText(is.used, material) }), { codesKept: '' })]),
      el('details', {}, el('summary', {}, tr('codes.more')), note(tr('codes.more.' + material))), ...(to !== (is.id ?? '') ? [change(material, to)] : []));
  }

  /** What would be judged differently, and the button that does it. */
  function change(material, to) {
    const says = el('ul', { className: 'dc-msgs', dataset: { codesDiff: material }, 'aria-live': 'polite' }), state = ST.model.state;
    const tell = () => { let l; try { l = linesOf(differ(state, material, to, { problems })); } catch { l = [tr('codes.diff.cannot')]; } says.replaceChildren(...l.map((s) => el('li', {}, s))); };
    const box = el('div', {}, says, el('div', { className: 'dc-actions' }, el('button', { type: 'button', className: 'btn-plot btn-sm-dc', dataset: { codesUse: material }, onclick: () => use(material, to) }, tr('codes.use'))));
    if (bigJob(state, material)) says.replaceWith(el('p', {}, el('button', { type: 'button', className: 'btn-line btn-sm-dc', dataset: { codesCompare: material }, onclick: (e) => { e.target.closest('p').replaceWith(says); tell(); } }, tr('codes.compare')))); else tell();
    if (material === 'steel' && gradeWith(to)) box.prepend(note(tr('codes.grade', { grade: gradeWith(to) })));
    return box;
  }
  function linesOf(d) {
    const out = [];
    if (d.material === 'masonry') return [tr('codes.diff.masonry')];
    if (d.material === 'concrete') {
      if (d.bars.length) out.push(tr('codes.diff.bars', { names: d.bars.slice(0, SHOWN).map((x) => x.name).join(', ') }) + (d.bars.length > SHOWN ? ' ' + tr('codes.diff.more', { n: d.bars.length - SHOWN }) : ''));
      if (d.hand) out.push(tr('codes.diff.hand', { n: d.hand }));
      if (d.fails.a !== d.fails.b) out.push(tr('codes.diff.fail', d.fails));
    } else {
      if (d.conns) out.push(tr('codes.diff.conns', { n: d.conns }));
      if (d.problems && d.problems.a !== d.problems.b) out.push(tr('codes.diff.problems', d.problems));
      if (d.results) out.push(tr('codes.diff.results'));
    }
    if (d.same) out.push(tr('codes.diff.none')); if (d.kept) out.push(tr('codes.diff.kept')); return out;
  }

  async function use(material, to) {
    const is = codeFor(ST.model.state, material), stale = () => at.m !== ST.model || at.v !== ST.model.version;
    if (!stale() && !is.known) {   // it cannot be chosen again
      const mine = dlg, a = await ask({ title: tr('codes.leave.title'), text: tr('codes.leave', { code: is.id }), buttons: [['cancel', tr('app.ask.cancel'), 'btn-line'], ['go', tr('codes.use'), 'btn-plot']] }); if (dlg !== mine || !dlg || a !== 'go') return;
    }
    if (stale()) { show(material); F.say.textContent = tr('mrule.moved'); return; }   // somebody else's edit came in
    if (!mayEdit() || edit(tr('codes.undo'), (tx) => setCode(tx, material, to)) === null) return;
    delete picked[material]; const said = tr('codes.done', { material: tr('codes.' + material), code: to ? codeText(to, material) : tr('codes.masonry.none') }); show(material); F.say.textContent = said; print(said);
  }
  return { open };
}
