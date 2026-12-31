/* SPDX-License-Identifier: Apache-2.0 */
/**
 * conn-rules-ui.js: what a person sees of the rules for the connections outside their own list: the question when another profile changes what they ask for, and the line of a connection's panel that says
 * which rule made it. The rules themselves: conn-rules.js, conn-rules-plan.js.
 *
 *   mountConnRules({ ST, print, edit, root, renderProps, setSelection, makeRule?, editRule?, solved? }) → { newProfile, block }
 *     newProfile({ label, ids, to, change, done })   gives the members another profile, as change(tx) does it. When a rule made some of their connections and would now make them otherwise, it is asked first
 *                                                    (state.connRules.after: always, or only told), and all of it is one undo step. done(result): after it, null when it was refused
 *     block(c) → [nodes]                             'Made by rule 4', and the button that gives one changed by hand back to it; and those that make a rule from it (makeRule(id)), or open the one that made it (editRule(rule id))
 */
import { t as tr } from './i18n.js';
import { el } from './ui-util.js';
import { openDialog } from './notes-dialogs.js';
import { connTitle } from './conn-names.js';
import { commandOf } from './conn-nodes.js';
import { withProfile, follow, backToRule, giveBack } from './conn-rules-plan.js';
import { needForces } from './conn-rules-force.js';
import { isRuled } from './conn-by.js';
import { ruleName, whyText } from './conn-rules-say.js';
import { changesOf } from './conn-rules-tell.js';
import { membersOf } from './conn-kinds.js';

const SHOWN = 12, FEW = 4;

export function mountConnRules({ ST, print, edit, root, renderProps, setSelection, makeRule = null, editRule = null, solved = () => null }) {
  const label = (id) => ST.marks?.partMark?.get(id) || ST.model.member(id)?.name || id, title = (id) => { const c = ST.model.connection(id); return c ? connTitle(ST.model.state, ST.marks, c) : id; };
  const what = (i) => (ST.model.state.connTemplates || []).find((x) => x.id === i.tpl)?.name || (i.row.extra?.own && (ST.model.state.ownConns || []).find((d) => d.id === i.row.extra.own)?.name) || tr('input.cmd.connect.' + commandOf(i.row));
  /** What is not the same where the kind stays: 'Bolts in a column: 4 \u2192 3; …'. */
  const diffs = (i) => { const l = changesOf(ST.model.connection(i.conn), i.row); return l.length ? ' (' + l.slice(0, FEW).map((d) => tr('rules.card.diff', d)).join('; ') + (l.length > FEW ? '; ' + tr('rules.change.more', { n: l.length - FEW }) : '') + ')' : ''; };
  function newProfile({ label: name, ids, to, change, done = () => {} }) {
    const { again, stay } = withProfile(ST.model.state, ids, to), after = ST.model.state.connRules?.after, model = ST.model, on = new Set(ids);
    const go = (apply, always = false) => {
      const conns = new Set(again.map((i) => i.conn)); let made = 0;
      const r = edit(name, (tx) => { const out = change(tx); made = apply ? follow(tx, ids, conns) : 0; if (always) tx.setConnRules({ ...tx.s.connRules, after: 'always' }); return out; }); if (r === null) { done(null); return; }
      done(r); const left = again.length - made + stay.length; if (made || left) print([made ? tr('rules.change.made', { n: made }) : '', left ? tr('rules.change.told', { n: left }) : ''].filter(Boolean).join(' '));
    };
    if (!again.length || after) { go(after === 'always'); return; }
    const hand = model.state.connections.filter((c) => !isRuled(c) && membersOf(c).some((id) => on.has(id))).length;
    const box = el('input', { type: 'checkbox', dataset: { rulesAlways: '' } }), lines = again.slice(0, SHOWN).map((i) => el('li', {}, tr('rules.change.line', { joint: title(i.conn), to: what(i) }), diffs(i)));
    const D = openDialog(root, { title: tr('rules.change.title', { profile: to }), body: [el('p', { className: 'dc-ask-text' }, tr('rules.change.text', { n: again.length })), el('ul', { className: 'dc-msgs', dataset: { rulesChange: '' } }, ...lines, ...(again.length > SHOWN ? [el('li', {}, tr('rules.change.more', { n: again.length - SHOWN }))] : [])),
      ...(stay.length ? [el('p', { className: 'dc-note' }, tr('rules.change.stay', { n: stay.length }))] : []), ...(hand ? [el('p', { className: 'dc-note', dataset: { rulesHand: '' } }, tr('rules.change.hand', { n: hand }))] : []), el('label', { className: 'dc-note-check' }, box, ' ' + tr('rules.change.always'))], buttons: [['cancel', tr('app.ask.cancel')], ['leave', tr('rules.change.leave')], ['apply', tr('rules.change.apply'), true]] });
    D.done.then((a) => { if (ST.model !== model || (a !== 'apply' && a !== 'leave')) { renderProps(); done(null); return; } go(a === 'apply', a === 'apply' && box.checked); });
  }

  const button = (key, data, onclick) => el('button', { type: 'button', className: 'btn-line btn-sm-dc', dataset: { [data]: '' }, title: tr(key + '.title'), onclick }, tr(key));
  function block(c) {
    const rec = ST.model.state.connRules; if (!rec) return makeRule ? [el('div', { className: 'dc-block', dataset: { connRule: '' } }, el('div', { className: 'dc-actions' }, button('rules.make', 'rulesMake', () => makeRule(c.id))))] : [];
    const forces = () => ({ solved: needForces(ST.model.state.connRules?.rules) ? solved() : null }), back = backToRule(ST.model.state, c.id, forces()), ruled = isRuled(c); if (back.why?.code === 'form') return [];
    const said = !ruled ? tr('rules.by.hand') : back.same ? tr('rules.by.rule', { rule: ruleName(rec, back.rule) }) : back.row ? tr('rules.by.stale', { rule: ruleName(rec, back.rule) }) : tr('rules.by.stale-why', { why: whyText(back.why, label) });
    const box = el('div', { className: 'dc-block', dataset: { connRule: ruled ? (back.same ? 'ok' : 'stale') : 'hand' } }, el('p', { className: 'dc-note' }, said));
    const acts = []; if (back.row && !(ruled && back.same)) acts.push(el('button', { type: 'button', className: 'btn-line btn-sm-dc', dataset: { rulesBack: '' }, title: tr('rules.back.title', { rule: ruleName(rec, back.rule) }), onclick: () => {
      const now = backToRule(ST.model.state, c.id, forces()); if (!now.row) { print(tr('rules.back.no', { why: whyText(now.why, label) })); return; }
      const id = edit(tr('rules.back.undo'), (tx) => giveBack(tx, c.id, now)); if (id === null) return; if (id !== c.id) setSelection([{ kind: 'conn', id }]); print(tr('rules.back.done', { rule: ruleName(ST.model.state.connRules, now.rule) }));
    } }, tr('rules.back')));
    else if (!ruled && back.why) box.append(el('p', { className: 'dc-note' }, whyText(back.why, label)));
    if (ruled && back.rule && editRule) acts.push(button('rules.open', 'rulesOpen', () => editRule(back.rule)));
    if (!ruled && makeRule) acts.push(button('rules.make', 'rulesMake', () => makeRule(c.id)));
    if (acts.length) box.append(el('div', { className: 'dc-actions' }, ...acts));
    return [box];
  }
  return { newProfile, block };
}
