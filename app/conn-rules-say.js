/* SPDX-License-Identifier: Apache-2.0 */
/**
 * conn-rules-say.js: what the rules for the connections (conn-rules-plan.js) have to tell, in words, and as problems. No DOM.
 *
 *   whyText(why, rec, labelOf) → text      why: that of an item, or of backToRule
 *   strengthText(strength) → text          of an item: that it passes, by which method and with whose forces, or that it was not checked and why
 *   ruleName(rec, id) → text               'rule 4', 'rule 4 (Beams at columns)'
 *   rulesProblems(plan, state, labelOf)    → [problem] in the shared shape: the places no rule takes, those that wait, and the connections that are no longer as their rule asks. Each keeps its id while it is there, so
 *                                          one that is meant can be accepted with a note, as any problem
 */
import { t } from './i18n.js';
import { paramLabel } from './connections.js';
import { leftKey, leftVars } from './autopilot.js';
import { dimStyle } from './dim-style.js';
import { lsText, placeText, unitSet, whyText as openText } from './aisc/report.js';

export function ruleName(rec, id) { const i = (rec?.rules || []).findIndex((r) => r.id === id), name = rec?.rules[i]?.name; return i < 0 ? t('rules.rule.gone') : t(name ? 'rules.rule.named' : 'rules.rule', { n: i + 1, name }); }

/** What a limit state is called: 'Bolt shear, the bolts', or that of the EN check. */
const stateText = (v) => (v.c === 'en' ? t(('frame.joint.row.' + v.ls).toLowerCase()) : [lsText({ id: v.ls }, t), placeText(v, t)].join(', '));
const methodText = (m) => t('rules.by.' + m.toLowerCase());
/** Why a strength was not worked out. */
function openWhy(v, labelOf) {
  if (v.c === 'en') return t((v.kind === 'why' ? 'frame.joint.why.' : v.kind === 'geo' ? 'frame.joint.geo.' : 'frame.joint.note.') .concat(v.key).toLowerCase());
  if (v.c === 'force') return v.code === 'method' ? t('rules.why.unchecked-method', { from: v.from, to: methodText(v.to) }) : v.code === 'brace' ? t('rules.why.unchecked-brace', { name: labelOf(v.id) }) : t('aisc.solved.' + v.code, { m: v.method });
  return openText(v, t, unitSet(dimStyle())) + (v.more ? ' ' + t('rules.why.unchecked-more', { n: v.more }) : '');
}
export function strengthText(s) {
  if (!s) return ''; if (s.status === 'none') return t(s.waits ? 'rules.strength.waits' : 'rules.strength.none');
  return s.by ? t('rules.strength.ok', { method: methodText(s.method), from: t('rules.strength.' + s.from), what: stateText(s.by), pct: s.by.pct ?? 0 }) : t('rules.strength.ok-all', { method: methodText(s.method), from: t('rules.strength.' + s.from) });
}

function plain(why, labelOf) {
  const v = why.vars || {};
  if (why.code === 'left') return t(leftKey(v.left), leftVars(v.left, labelOf));
  if (why.code === 'kind') return t(v.b ? 'rules.why.kind' : 'rules.why.kind-one', { ...v, cmd: t('input.cmd.connect.' + v.cmd) });
  if (why.code === 'fit') return t('rules.why.fit', { param: paramLabel(v.type, v.param), from: String(v.from), to: String(v.to), reason: t(v.reason) });
  if (why.code === 'fit-none') return t('rules.why.fit-none', { reason: t('tpl.skip.' + v.reason) });
  if (why.code === 'own-face') return t('rules.why.own-face-' + v.face, v);
  if (why.code === 'weak') return t('rules.why.weak', { what: stateText(v), pct: v.pct ?? '\u221e' });
  if (why.code === 'unchecked') return t('rules.why.unchecked', { why: openWhy(v, labelOf) });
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
