/* SPDX-License-Identifier: Apache-2.0 */
/**
 * autopilot-ui.js — DetailCraft's Autopilot tab (0.8 round 2, EG.73): choose how the open joints are to be read (the end shear if known,
 * which beams are moment beams), see what would go where and why, add them all as one undo step. autopilot.js decides. In a project with rules of its own for the connections those decide, and the tab has their
 * views (conn-rules-views.js): the nodes, the rules, and the nodes without a connection.
 *
 *   mountAutopilot(app) → { panel() → [nodes], problems() → [problem], problemSteps() → a generator with the same list, views }
 *   app = { getModel, edit(label, fn), print(text), selected() → refs, rerender(), setProblems(list), label(id) }, and what conn-rules-views.js asks
 */
import { el } from './ui-util.js';
import { t } from './i18n.js';
import { readNum } from './numtext.js';
import { tooManyBolts } from './autopilot-left.js';
import { rulesProblems } from './conn-rules-say.js';
import { propose, proposeSteps, apply, autopilotProblems, leftKey, leftVars } from './autopilot.js';
import { mountRuleViews } from './conn-rules-views.js';
import { openRuleSets } from './conn-rules-sets-ui.js';

export function mountAutopilot(app) {
  const START = { uniformKNm: 0, reactionKN: 0, grade: 'A325', code: 'project', moment: [], mitres: false };
  const o = { ...START };   // this window's choices for the open file; they are not saved in the model
  let fid = 0;
  const field = (text, input) => { input.id = input.id || 'dc-ap' + (++fid); return [el('label', { for: input.id }, text), input]; };
  const num = (value, onSet) => {
    const i = el('input', { type: 'text', className: 'dc-input dc-num', value: String(value), autocomplete: 'off', spellcheck: false });
    i.addEventListener('change', () => { const r = readNum(i.value); if (!r.ok || r.value < 0) { i.setAttribute('aria-invalid', 'true'); app.print(t('app.num.bad')); return; } i.removeAttribute('aria-invalid'); onSet(r.value); });
    return i;
  };
  let of = null;   // the model the choices were made in: they say nothing about another (its members have the same ids)
  const ask = () => { if (of !== app.getModel()) { of = app.getModel(); Object.assign(o, START, { moment: [] }); } return [app.getModel().state, { ...o, code: o.code === 'project' ? undefined : o.code, reactionKN: o.reactionKN > 0 ? o.reactionKN : undefined, uniformKNm: o.uniformKNm > 0 ? o.uniformKNm : 0 }]; };
  let last = null;   // { key, pr }: the proposal for the model as it is (its version is never another model's) and these choices: the tab, its button and Problems ask for the same one
  const keyNow = () => app.getModel().version + ':' + JSON.stringify(o);
  const kept = () => { ask(); const key = keyNow(); return last?.key === key ? last.pr : null; };
  const run = () => { const had = kept(); if (had) return had; const pr = propose(...ask()); last = { key: keyNow(), pr }; return pr; };
  const asProblems = (pr) => autopilotProblems(pr, { labelOf: app.label, t: (k, v) => t(k, v) });
  const problems = () => asProblems(run());
  /** The same list a search at a time, for late-checks.js. */
  function* problemSteps() { if (app.getModel().state.connRules) { const m = app.getModel(), plan = yield* views.planSteps(); return [...rulesProblems(plan, m.state, app.label), ...asProblems({ left: [], tight: tooManyBolts(m.state) })]; }   // a project with rules: what they leave, and nothing of what the program would put by itself
    let pr = kept(); if (!pr) { pr = yield* proposeSteps(...ask()); last = { key: keyNow(), pr }; } return asProblems(pr); }

  /** The tab of a project without rules. */
  function today() {
    const pr = run(), out = [];
    out.push(el('div', { className: 'dc-rep-head' }, el('h3', {}, t('auto.title', { n: pr.items.length })),
      el('button', { type: 'button', className: 'btn-plot btn-sm-dc', dataset: { autoApply: '' }, disabled: pr.items.length === 0, onclick: () => {
        const again = run();
        if (!again.items.length) return;
        app.edit(t('auto.undo'), (tx) => { apply(tx, again); });
        app.print(t('auto.done', { n: again.items.length, left: again.left.length }));
        app.rerender();
      } }, t('auto.apply'))));
    out.push(el('p', { className: 'dc-note' }, t('auto.intro')));
    out.push(el('div', { className: 'dc-props' },
      ...field(t('auto.uniform'), num(o.uniformKNm, (v) => { o.uniformKNm = v; app.rerender(); })),
      ...field(t('auto.reaction'), num(o.reactionKN, (v) => { o.reactionKN = v; app.rerender(); })),
      ...field(t('auto.grade'), (() => { const s = el('select', { className: 'select-cc' }, ...['A325', 'A490'].map((g) => el('option', { value: g, selected: g === o.grade }, g))); s.addEventListener('change', () => { o.grade = s.value; app.rerender(); }); return s; })()),
      ...field(t('auto.code'), (() => { const s = el('select', { className: 'select-cc', dataset: { autoCode: '' } }, ...[['project', t('auto.code.project')], ['aisc', t('auto.code.aisc')], ['en', t('auto.code.en')]].map(([v, l]) => el('option', { value: v, selected: v === o.code }, l))); s.addEventListener('change', () => { o.code = s.value; app.rerender(); }); return s; })())));
    const sel = app.selected().filter((r) => r.kind === 'member' && app.getModel().member(r.id)?.type === 'beam').map((r) => r.id);
    out.push(el('p', { className: 'dc-note' }, t('auto.moment', { n: o.moment.length }), ' ',
      el('button', { type: 'button', className: 'dc-linkbtn', dataset: { autoMoment: '' }, disabled: !sel.length, onclick: () => { o.moment = [...new Set([...o.moment, ...sel])]; app.rerender(); } }, t('auto.moment.add', { n: sel.length })), ' ',
      el('button', { type: 'button', className: 'dc-linkbtn', disabled: !o.moment.length, onclick: () => { o.moment = []; app.rerender(); } }, t('auto.moment.clear'))));
    app.setProblems?.(asProblems(pr));
    out.push(el('p', { className: 'dc-note', dataset: { autoCount: '' } }, t('auto.count', { left: pr.left.length, free: pr.free.length })));
    if (!pr.items.length && !pr.left.length && !pr.tight.length && !pr.free.length) { out.push(el('p', { className: 'dc-note', dataset: { autoNone: '' } }, t('auto.none'))); return out; }
    // what waits for the person first: under a thousand proposals nobody would see it
    const row = (cls, kind, label, why) => el('tr', { className: cls }, el('td', {}, kind), el('td', {}, label), el('td', {}, why));
    const rows = [...pr.tight.map((x) => row('is-hard', t('auto.check'), app.label(x.beam), t('auto.prob.web-rows', { ...x.vars, mark: app.label(x.beam) }))),
      ...pr.left.map((l) => row('is-hard', t('auto.left'), app.label(l.about[0].id), t(leftKey(l), leftVars(l, app.label))))];
    for (const i of pr.items) rows.push(el('tr', {}, el('td', {}, t('auto.type.' + i.conn.type)), el('td', {}, app.label(i.about)), el('td', {}, t('auto.rule.' + i.rule, i.vars))));
    for (const f of pr.free) rows.push(row('', t('auto.free'), app.label(f.id), t('auto.free.' + f.end)));
    out.push(el('table', { className: 'dc-table', dataset: { autoTable: '' } }, el('thead', {}, el('tr', {}, ...['type', 'about', 'why'].map((k) => el('th', {}, t('auto.col.' + k))))), el('tbody', {}, ...rows)));
    out.push(el('p', { className: 'dc-note' }, t('auto.note')));
    return out;
  }
  const views = mountRuleViews(app, { propose: run, today });
  return { panel: views.panel, problems, problemSteps, options: o, views, openSets: () => openRuleSets(app, { done: () => views.setView('nodes') }) };
}
