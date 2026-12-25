/* SPDX-License-Identifier: Apache-2.0 */
/**
 * rc-hooks.js — the factors ψr and ψo of the hooks (rc/hook-factors.js) in words, and what choosing them would change in a project that has beams already. No DOM.
 *
 *   hookWords(why, pre = '')        → "ψr 1.0: the bars stand 182 mm apart, 6 db is 114. ψo 1.0: …"      pre: what its names start with in a check
 *   hookSettings(state)             → { hookR, hookO }: what the project says, or a new project's own choice while it has no concrete yet (model.js rcState)
 *   hookChange(state, patch, with_) → [{ id, role, end, was, now, has }] the hooks whose length would change; with_ = rc-detail.js anchorsWith
 *   changeWords(list, labels)       → what is said before it is changed
 */
import { barListOn } from './sheet-gen.js';
import { t } from './i18n.js';

export function hookWords(why, pre = '') {
  const w = (k) => why[pre + k], num = { s: w('rs') ?? '', six: w('r6'), side: w('os') ?? '', far: w('of') ?? '', tie: w('ot') ?? '' };
  return t('rc.hook.r.' + w('r'), num) + '. ' + t('rc.hook.o.' + w('o'), num);
}
export const hookSettings = (state) => { const s = state.rc ? state.rc.settings : barListOn(state) ? { hookR: 'auto', hookO: 'auto' } : {}; return { hookR: s.hookR || null, hookO: s.hookO || null }; };

export function hookChange(state, patch, with_) {
  const out = []; if (!state.rc) return out; const next = { ...state.rc.settings, ...patch };
  for (const el of state.rc.elements) {
    if (el.kind !== 'beam' || !Object.values(el.ends || {}).includes('hook')) continue; const now = with_(state, el, next);
    with_(state, el, state.rc.settings).forEach((a, i) => { const b = now[i]; if (a.hooked && b && Math.abs(a.req - b.req) > 0.05) out.push({ id: el.id, role: a.role, end: a.end, was: a.req, now: b.req, has: a.provided }); });
  }
  return out;
}

const SHOWN = 8, n0 = (v) => String(Math.round(v));
export function changeWords(list, labels) {
  const fits = (q, k) => q.has !== null && q.has >= q[k] - 1e-6, turn = (from, to) => list.filter((q) => q.has !== null && fits(q, 'was') === from && fits(q, 'now') === to).length;
  const line = (q) => t(q.has === null ? 'rc.hook.change.unknown' : 'rc.hook.change.line', { name: labels.get(q.id) || q.id, role: t('rc.role.' + q.role), end: t(q.end ? 'rc.end.end' : 'rc.end.start'), was: n0(q.was), now: n0(q.now), has: q.has === null ? '' : n0(q.has) });
  return [t('rc.hook.change', { n: list.length, pass: turn(false, true), fail: turn(true, false) }), ...list.slice(0, SHOWN).map(line), ...(list.length > SHOWN ? [t('rc.hook.change.more', { n: list.length - SHOWN })] : []), t('rc.hook.change.ask')].join('\n');
}
