/* SPDX-License-Identifier: Apache-2.0 */
/**
 * rc-hooks-ui.js — the two lists of the concrete settings for the factors of the hooks: found from the drawing, 1.0 given by hand, or the larger values. What it would change in the beams there are
 * is said first, and nothing is changed until the person says yes.
 *
 *   hookFields(app, set) → [dt, dd, …]      app: rc-ui.js's; set(patch) writes the settings
 */
import { el } from './ui-util.js';
import { t } from './i18n.js';
import { anchorsWith } from './rc-detail.js';
import { hookSettings, hookChange, changeWords } from './rc-hooks.js';

export function hookFields(app, set) {
  const s = hookSettings(app.getModel().state), state = () => app.getModel().state;
  const pick = (key, v) => {
    const patch = { [key]: v || null }, list = hookChange(state(), patch, anchorsWith);
    if (list.length && !window.confirm(changeWords(list, app.rb().labels))) { app.rerender(); return; }
    set(patch);
  };
  const one = (key, largest, id) => app.field(t('rc.set.' + key), app.selectIn([['auto', t('bar2.hook.auto')], ['one', t('bar2.hook.one')], ['', t('rc.hook.largest', { v: largest })]], s[key] || '', (v) => pick(key, v), { id }));
  return [...one('hookR', '1.6', 'dc-rc-hook-r'), ...one('hookO', '1.25', 'dc-rc-hook-o'), ...(s.hookR === 'one' || s.hookO === 'one' ? app.field('', el('span', { className: 'dc-note', dataset: { rcHookGiven: '' } }, t('rc.hook.given'))) : [])];
}
