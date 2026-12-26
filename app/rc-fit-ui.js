/* SPDX-License-Identifier: Apache-2.0 */
/**
 * rc-fit-ui.js — the list of the concrete settings that says how beams meet columns, and the one of a beam that goes below or above the beams it crosses (rc-fit.js, rc/joints.js). What would change
 * is said first, and nothing is changed until the person says yes.
 *
 *   fitField(app, set, startsWith) → [dt, dd]      set(patch) writes the settings; startsWith: what a project without concrete yet will have
 *   gapField(app, set, startsWith) → [dt, dd, …]   the bars of the beams beside those of the columns (rc/aside.js)
 *   underField(app, el, set) → [dt, dd]            of a beam; nothing in a project that goes on as before
 */
import { t } from './i18n.js';
import { el } from './ui-util.js';
import { fitNext, fitChange, fitWords } from './rc-fit.js';
import { barChange } from './sheet-gen-ui.js';
import { GAP_MOST } from './rc/bar-settings.js';

/** One of the two lists; after a no it shows again what the project has: the panel it stands in is not always the one that app.rerender draws. */
function list(app, options, now, patchOf, write, id) {
  const box = app.selectIn(options, now, (v) => ask(app, patchOf(v), () => write(patchOf(v)), () => { box.value = now; }), { id }); return box;
}
function ask(app, patch, write, back) {
  const s = app.getModel().state, words = fitWords(fitChange(s, fitNext(s, patch), barChange), app.rb().labels);
  if (words && !window.confirm(words)) back(); else write();
}
export function fitField(app, set, startsWith) {
  const now = app.getModel().state.rc ? app.getModel().state.rc.settings.fit || '' : startsWith;
  return app.field(t('rc.set.fit'), list(app, [['x', t('rc.fit.x')], ['y', t('rc.fit.y')], ['', t('rc.fit.off')]], now, (v) => ({ fit: v || null }), set, 'dc-rc-fit'));
}
/** The bars of the beams beside those of the columns: whether, and how far from them. Nothing in a project whose beams meet columns as before. */
export function gapField(app, set, startsWith) {
  const s = app.getModel().state, now = s.rc ? s.rc.settings.fitGap : startsWith; if (s.rc && !s.rc.settings.fit) return [];
  const num = now ? app.numIn(now, (v) => { const n = Math.round(Number(v) * 10) / 10; if (!(n >= GAP_MOST.lo && n <= GAP_MOST.hi)) { num.value = now; return; } ask(app, { fitGap: n }, () => set({ fitGap: n }), () => { num.value = now; }); }, { id: 'dc-rc-gap', min: GAP_MOST.lo, max: GAP_MOST.hi }) : null;
  return [...app.field(t('rc.set.fitGap'), list(app, [['1', t('rc.gap.on')], ['', t('rc.gap.off')]], now ? '1' : '', (v) => ({ fitGap: v ? now || GAP_MOST.usual : null }), set, 'dc-rc-gap-on')), ...(num ? [...app.field(t('rc.f.gap'), num), ...app.field('', el('span', { className: 'dc-note' }, t('rc.gap.note')))] : [])];
}
export function underField(app, e, set) {
  if (!app.getModel().state.rc?.settings.fit) return [];
  return app.field(t('rc.f.under'), list(app, [['', t('rc.under.rule')], ['1', t('rc.under.yes')], ['0', t('rc.under.no')]], e.under === undefined ? '' : e.under ? '1' : '0', (v) => ({ id: e.id, under: v === '' ? null : v === '1' }), ({ under }) => set({ under }), 'dc-rc-under'));
}
