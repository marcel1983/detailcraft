/* SPDX-License-Identifier: Apache-2.0 */
/**
 * rc-fit-ui.js — the list of the concrete settings that says how beams meet columns, and the one of a beam that goes below or above the beams it crosses (rc-fit.js, rc/joints.js). What would change
 * is said first, and nothing is changed until the person says yes.
 *
 *   fitField(app, set, startsWith) → [dt, dd]      set(patch) writes the settings; startsWith: what a project without concrete yet will have
 *   underField(app, el, set) → [dt, dd]            of a beam; nothing in a project that goes on as before
 */
import { t } from './i18n.js';
import { fitNext, fitChange, fitWords } from './rc-fit.js';
import { barChange } from './sheet-gen-ui.js';

function ask(app, patch, write) {
  const s = app.getModel().state, words = fitWords(fitChange(s, fitNext(s, patch), barChange), app.rb().labels);
  if (words && !window.confirm(words)) app.rerender(); else write();
}
export function fitField(app, set, startsWith) {
  const now = app.getModel().state.rc ? app.getModel().state.rc.settings.fit || '' : startsWith;
  return app.field(t('rc.set.fit'), app.selectIn([['x', t('rc.fit.x')], ['y', t('rc.fit.y')], ['', t('rc.fit.off')]], now, (v) => ask(app, { fit: v || null }, () => set({ fit: v || null })), { id: 'dc-rc-fit' }));
}
export function underField(app, e, set) {
  if (!app.getModel().state.rc?.settings.fit) return [];
  return app.field(t('rc.f.under'), app.selectIn([['', t('rc.under.rule')], ['1', t('rc.under.yes')], ['0', t('rc.under.no')]], e.under === undefined ? '' : e.under ? '1' : '0', (v) => { const under = v === '' ? null : v === '1'; ask(app, { id: e.id, under }, () => set({ under })); }, { id: 'dc-rc-under' }));
}
