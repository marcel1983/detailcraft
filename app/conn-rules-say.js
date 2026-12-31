/* SPDX-License-Identifier: Apache-2.0 */
/**
 * conn-rules-say.js: what the rules for the connections (conn-rules-plan.js) have to tell, in words, and as problems. No DOM.
 *
 *   whyText(why, rec, labelOf) → text      why: that of an item, or of backToRule
 *   ruleName(rec, id) → text               'rule 4', 'rule 4 (Beams at columns)'
 *   rulesProblems(plan, state, labelOf)    → [problem] in the shared shape: the places no rule takes, those that wait, and the connections that are no longer as their rule asks. Each keeps its id while it is there, so
 *                                          one that is meant can be accepted with a note, as any problem
 */
import { t } from './i18n.js';
import { paramLabel } from './connections.js';
import { leftKey, leftVars } from './autopilot.js';

export function ruleName(rec, id) { const i = (rec?.rules || []).findIndex((r) => r.id === id), name = rec?.rules[i]?.name; return i < 0 ? t('rules.rule.gone') : t(name ? 'rules.rule.named' : 'rules.rule', { n: i + 1, name }); }

function plain(why, labelOf) {
  const v = why.vars || {};
  if (why.code === 'left') return t(leftKey(v.left), leftVars(v.left, labelOf));
  if (why.code === 'kind') return t(v.b ? 'rules.why.kind' : 'rules.why.kind-one', { ...v, cmd: t('input.cmd.connect.' + v.cmd) });
  if (why.code === 'fit') return t('rules.why.fit', { param: paramLabel(v.type, v.param), from: String(v.from), to: String(v.to), reason: t(v.reason) });
  if (why.code === 'fit-none') return t('rules.why.fit-none', { reason: t('tpl.skip.' + v.reason) });
  if (why.code === 'own-face') return t('rules.why.own-face-' + v.face, v);
  if (why.code === 'left-by') return t(v.note ? 'rules.why.left-by-note' : 'rules.why.left-by', v);
  if (why.code === 'locked' || why.code === 'sent') return t('rules.why.' + why.code, { ...v, id: labelOf(v.id) });
  return t('rules.why.' + why.code, { ...v, ...(v.on ? { on: labelOf(v.on) } : {}) });
}
export function whyText(why, labelOf = (id) => id) {
  if (!why) return ''; const text = plain(why, labelOf), { tpl, n } = why.vars || {};
  return tpl ? t(n > 1 ? 'rules.why.tpls' : 'rules.why.tpl', { tpl, n, why: text }) : text;
}

const SAYS = { stale: 'warning', shut: 'note', wait: 'warning', none: 'note', 'no-kind': 'note', sizes: 'note' };
export function rulesProblems(plan, state, labelOf = (id) => id) {
  const source = { kind: 'engine', name: 'detailcraft.autopilot' }, out = [];
  for (const i of plan.items) {
    if (!Object.hasOwn(SAYS, i.state)) continue;
    const on = i.members.find((id) => id !== i.member), at = on ? t('rules.at', { mark: labelOf(i.member), on: labelOf(on) }) : labelOf(i.member), v = i.why?.vars || {};
    const key = i.state === 'sizes' ? 'auto.prob.sizes' : 'rules.prob.' + i.state + (i.state === 'stale' && i.why ? '-why' : i.state === 'none' && i.end && !on ? '-end' : ''), vars = i.state === 'sizes' || i.state === 'no-kind' ? { mark: labelOf(i.member), on: labelOf(on), a: v.a, b: v.b } : { mark: at, rule: ruleName(state.connRules, i.rule), why: whyText(i.why, labelOf) };
    out.push({ id: 'rules:' + i.state + ':' + i.key, code: 'rules.' + i.state, severity: SAYS[i.state], msg: { key, vars }, about: i.conn ? [{ kind: 'conn', id: i.conn, label: at }] : i.members.map((id) => ({ kind: 'member', id, label: labelOf(id) })), source, text: t(key, vars) });
  }
  return out;
}
