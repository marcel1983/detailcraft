/* SPDX-License-Identifier: Apache-2.0 */
/**
 * rc-fit.js — what it would change in the bars, the checks and the marks when a project says how its beams meet columns (rc/joints.js: settings.fit), or one beam that it goes below or above. No DOM.
 *
 *   fitNext(state, { fit } | { fitGap } | { id, under }) → the state as it would be; the one given stays as it is
 *   fitChange(state, next, marks?) → { stirrups: [was, now], beams: [{ id, said: [text] }], share, pass, fail, marks: { n, changed }, sent }
 *        beams: those with other bars or lengths, and what is said of each; share: [id] beams told of bars in one place with others; pass and fail: checks that would turn; marks(state, next) = sheet-gen-ui.js barChange; sent: lists of bars that went out
 *   fitWords(change, labels) → the question asked first, '' when nothing would change
 *   fitMakes(state) → how many beams have other bars because of it: without it they would be other beams (bars2.js, the copy for 0.10)
 */
import { t } from './i18n.js';
import { rcBuild } from './rc-detail.js';

const SHOWN = 8, LINE = { joint: 'joint', 'joint-one': 'joint', 'fit-clash': 'clash', 'joint-lap': 'lap', 'joint-lap-ec': 'lap', 'fit-top': 'top', 'fit-bot': 'bot', aside: 'aside', 'aside-ec': 'aside' };
/** What is said of a beam in one line; the rest is in its checks. */
const short = (checks) => { const l = checks.filter((c) => /^(joint|fit|aside|share)/.test(c.code)); return [...new Set(l.map((c) => t('rc.fit.line.' + (LINE[c.code] || (c.code.startsWith('share-') ? 'share' : 'more')), { ...c.vars, ...(c.vars.role ? { role: t('rc.role.' + c.vars.role) } : {}) })))]; };
const counted = (it) => it.res.groups.reduce((n, g) => n + (g.role === 'stir' ? g.count : 0), 0), bars = (it) => JSON.stringify(it.res.groups.map((g) => [g.role, g.bar, g.polys]));

export function fitNext(state, patch) {
  if (!state.rc) return state; const { fit, id, under } = patch, rc = state.rc;
  if ('fit' in patch) { const { fit: was, ...rest } = rc.settings; if (!fit) delete rest.fitGap; return { ...state, rc: { ...rc, settings: fit ? { ...rest, fit } : rest } }; }
  if ('fitGap' in patch) { const { fitGap: was, ...rest } = rc.settings; return { ...state, rc: { ...rc, settings: patch.fitGap ? { ...rest, fitGap: patch.fitGap } : rest } }; }
  return { ...state, rc: { ...rc, elements: rc.elements.map((e) => { if (e.id !== id) return e; const { under: was, ...rest } = e; return typeof under === 'boolean' ? { ...rest, under } : rest; }) } };
}

export function fitChange(state, next, marks = null) {
  const a = rcBuild(state), b = rcBuild(next), out = { stirrups: [0, 0], beams: [], share: [], pass: 0, fail: 0, marks: { n: 0, changed: 0 }, sent: state.barLists?.length || 0 };
  for (const it of a.items) {
    if (it.el.kind !== 'beam') continue; const now = b.byId.get(it.el.id); out.stirrups[0] += counted(it); out.stirrups[1] += counted(now);
    const had = new Map(it.checks.map((c) => [c.id, c.status])), told = new Map(it.checks.map((c) => [c.id, JSON.stringify(c.vars)]));   // what it says already is no news
    for (const c of now.checks) { const w = had.get(c.id) || 'ok'; if (w === 'fail' && c.status === 'ok') out.pass++; if (w !== 'fail' && c.status === 'fail') out.fail++; }
    if (now.checks.some((c) => c.code.startsWith('share-') && !had.has(c.id))) out.share.push(it.el.id);
    if (bars(it) !== bars(now)) out.beams.push({ id: it.el.id, said: short(now.checks.filter((c) => told.get(c.id) !== JSON.stringify(c.vars))) });
  }
  if (marks && out.beams.length) out.marks = marks(state, next);
  return out;
}

export function fitWords(c, labels) {
  if (!c.beams.length && !c.share.length) return '';
  return [t('rc.fit.change', { n: c.beams.length, was: c.stirrups[0], now: c.stirrups[1] }), t('rc.fit.change.checks', { fail: c.fail, pass: c.pass }), t('rc.fit.change.marks', { n: c.marks.n, changed: c.marks.changed }), ...(c.share.length ? [t('rc.fit.change.share', { n: c.share.length, names: c.share.slice(0, SHOWN).map((id) => labels.get(id) || id).join(', ') + (c.share.length > SHOWN ? ', +' + (c.share.length - SHOWN) : '') })] : []), ...(c.sent ? [t('rc.fit.change.sent', { n: c.sent })] : []), '',
    ...c.beams.slice(0, SHOWN).map((q) => (labels.get(q.id) || q.id) + ': ' + (q.said.length ? q.said.join('; ') : t('rc.fit.change.plain')) + '.'), ...(c.beams.length > SHOWN ? [t('rc.hook.change.more', { n: c.beams.length - SHOWN })] : []), '', t('rc.fit.change.ask')].join('\n');
}

export const fitMakes = (state) => (state.rc?.settings?.fit ? fitChange(state, fitNext(state, { fit: null })).beams.length : 0);
