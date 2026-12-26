/* SPDX-License-Identifier: Apache-2.0 */
/**
 * rc-cols-ui.js — the settings of the concrete that say how the bars of its columns are made where another column stands on them (rc-cols.js), and the one of a single column. What would change is said
 * first, and nothing is changed until the person says yes.
 *
 *   crankField(app, set, startsWith) → [dt, dd, …]     set(patch) writes the settings; startsWith: what a project without concrete yet will have
 *   tiesField(app, set, startsWith) → [dt, dd, …]      the ties of the columns in their joints with beams
 *   crankOwn(app, el, set) → [dt, dd]                  of a column whose bars go on over its top
 */
import { t } from './i18n.js';
import { el } from './ui-util.js';
import { colsNext, colsChange, colsWords } from './rc-cols.js';
import { opposed } from './rc-frame.js';
import { barChange } from './sheet-gen-ui.js';
import { CRANK_MOST } from './rc/bar-settings.js';

function ask(app, patch, write, back) {
  const s = app.getModel().state, words = colsWords(colsChange(s, colsNext(s, patch), barChange), app.rb().labels);
  if (words && !window.confirm(words)) back(); else write();
}
/** A list; after a no it shows again what the project has. */
function list(app, options, now, patchOf, write, id) {
  const box = app.selectIn(options, now, (v) => ask(app, patchOf(v), () => write(patchOf(v)), () => { box.value = now; }), { id }); return box;
}
const note = (app, key) => app.field('', el('span', { className: 'dc-note' }, t(key)));

export function crankField(app, set, startsWith) {
  const s = app.getModel().state, now = s.rc ? s.rc.settings.crank : startsWith;
  const num = now ? app.numIn(now, (v) => { const n = Math.round(Number(v) * 10) / 10; if (!(n >= CRANK_MOST.lo && n <= CRANK_MOST.hi)) { num.value = now; return; } ask(app, { crank: n }, () => set({ crank: n }), () => { num.value = now; }); }, { id: 'dc-rc-crank', min: CRANK_MOST.lo, max: CRANK_MOST.hi }) : null;
  return [...app.field(t('rc.set.crank'), list(app, [['1', t('rc.crank.on')], ['', t('rc.crank.off')]], now ? '1' : '', (v) => ({ crank: v ? now || CRANK_MOST.usual : null }), set, 'dc-rc-crank-on')), ...(num ? [...app.field(t('rc.f.crank.top'), num), ...note(app, 'rc.crank.note')] : [])];
}
export function tiesField(app, set, startsWith) {
  const s = app.getModel().state, now = (s.rc ? s.rc.settings.jointTies : startsWith) || '', aci = (s.rc?.settings || app.rb().settings).code !== 'ec2';
  return [...app.field(t('rc.set.jointTies'), list(app, [['put', t('rc.jointties.put')], ...(aci || now === 'open' ? [['open', t('rc.jointties.open')]] : []), ['', t('rc.jointties.off')]], now, (v) => ({ jointTies: v || null }), set, 'dc-rc-jointties')), ...(now ? note(app, now === 'open' ? 'rc.jointties.open.note' : 'rc.jointties.note') : []), ...(opposed(s) ? note(app, 'rc.frame.note.open') : [])];
}
export function crankOwn(app, e, set) {
  if (e.top !== 'splice') return [];
  return app.field(t('rc.f.crank'), list(app, [['', t('rc.under.rule')], ['1', t('rc.crank.yes')], ['0', t('rc.crank.no')]], e.crank === undefined ? '' : e.crank ? '1' : '0', (v) => ({ id: e.id, crank: v === '' ? null : v === '1' }), ({ crank }) => set({ crank }), 'dc-rc-crank-own'));
}
