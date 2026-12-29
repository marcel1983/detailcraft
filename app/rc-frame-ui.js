/* SPDX-License-Identifier: Apache-2.0 */
/**
 * rc-frame-ui.js — on the screen: which kind of moment frame the columns and beams are of, as a person says it (rc/seismic.js), what is asked of one for it, and the buttons that put end zones, bring a lap to the middle of the
 * height of a column, or keep the laps of a beam out of its joints. What would change is said first, and nothing is changed until the person says yes (rc-frame.js).
 *
 *   frameField(app, set) → [dt, dd, …]          of the project; set(patch) writes the settings
 *   frameOwnBeam(app, e, set) → [dt, dd, …]     of a beam: the kind if it is another, the axial force, and the buttons
 *   frameOwn(app, e, set) → [dt, dd, …]         of a column: the kind if it is another, the axial force or the shear, where its bars begin and how far they go on, and the buttons
 */
import { t } from './i18n.js';
import { el } from './ui-util.js';
import { zonesNext, zonesWords, outOf, leftWords, lapNext, lapWords, beamLapNext, beamLapWords, beamsIn, opposed } from './rc-frame.js';
import { colsNext, colsChange, colsWords } from './rc-cols.js';
import { barChange } from './sheet-gen-ui.js';
import { FRAMES, FORCE_MOST, frameOf } from './rc/seismic.js';

const note = (app, key, vars, data = {}) => app.field('', el('span', { className: 'dc-note', dataset: data }, t(key, vars)));
const button = (key, data, onclick) => el('button', { type: 'button', className: 'btn-line btn-sm-dc', dataset: data, onclick }, t(key));

/** What is typed is within the limits and what is drawn is not: said in a window, as the line at the foot of the page has no room for it; where ties in the joints cure it, that change is offered, with all it does. */
function stillLeft(app, s, r, labels) {
  const words = leftWords(r, labels).join('\n'), patch = { jointTies: 'put' }; if (!r.cure.length || r.kind === 'beam') { window.alert(words); return; }
  if (!window.confirm(words + '\n\n' + colsWords(colsChange(s, colsNext(s, patch), barChange), labels))) return;
  if (app.edit(t('rc.fr.zones.undo'), (tx) => { tx.setRcSettings(patch); return true; }) !== undefined) app.print(t('rc.fr.zones.done', { n: r.cure.length }));
}
/** ids: the columns, or the beams, to look at; null: every one of the model. */
function putZones(app, ids, kind = 'column') {
  const s = app.getModel().state, r = zonesNext(s, ids, kind), labels = app.rb().labels, b = kind === 'beam' ? '-b' : '';
  if (!r.edits.length && r.left.length) return stillLeft(app, s, r, labels);
  if (!r.edits.length) { app.print(b && r.why.length ? outOf(r, labels) : t(r.why.some((q) => q.why === 'fy') ? 'rc.fr.zones.fy' : r.why.length ? 'rc.fr.zones.none' : 'rc.fr.zones.same' + b)); return; }
  if (!window.confirm(zonesWords(s, r, barChange, labels))) return;
  if (app.edit(t('rc.fr.zones.undo'), (tx) => { for (const q of r.edits) tx.updateRc(q.id, q.patch); return true; }) !== undefined) app.print(t('rc.fr.zones.done' + b, { n: r.edits.length }));
}
function moveLap(app, e) {
  const s = app.getModel().state, r = lapNext(s, e.id), labels = app.rb().labels;
  if (r.why) { app.print(t('rc.fr.lap.no-' + r.why, r.vars || {})); return; }
  if (!window.confirm(lapWords(s, e.id, r, barChange, labels, (id) => app.marks()?.footingMark?.get(id) || id))) return;
  if (app.edit(t('rc.fr.lap.undo'), (tx) => { for (const q of r.edits) tx.updateRc(q.id, q.patch); for (const q of r.foots) tx.updateFooting(q.id, q.patch); return true; }) !== undefined) app.print(t('rc.fr.lap.done'));
}

function lapsOut(app, e) {
  const s = app.getModel().state, r = beamLapNext(s, e.id); if (r.why) { const words = t('rc.fr.lap-b.no-' + r.why, r.vars || {}); if (r.why === 'fit') window.alert(words); else app.print(words); return; }
  if (!window.confirm(beamLapWords(s, e.id, r, barChange, app.rb().labels))) return;
  if (app.edit(t('rc.fr.lap-b.undo'), (tx) => { for (const q of r.edits) tx.updateRc(q.id, q.patch); return true; }) !== undefined) app.print(t('rc.fr.lap-b.done'));
}

export function frameField(app, set) {
  const s = app.getModel().state, S = s.rc?.settings, now = S?.frame || '', aci = (S || app.rb().settings).code !== 'ec2';
  const rows = [...app.field(t('rc.set.frame'), app.selectIn([['', t('rc.frame.unsaid')], ...FRAMES.map((f) => [f, t('rc.frame.' + f)])], now, (v) => set({ frame: v || null }), { id: 'dc-rc-frame' })), ...note(app, !aci && now ? 'rc.frame.note.ec' : 'rc.frame.note'), ...(opposed(s) ? note(app, 'rc.frame.note.open') : [])];
  if (aci && s.rc?.elements.some((e) => e.kind === 'column' && ['intermediate', 'special'].includes(frameOf(e, S)))) rows.push(...app.field('', button('rc.fr.zones.all', { rcFrameZones: 'all' }, () => putZones(app, null))));
  if (aci && beamsIn(s)) rows.push(...app.field('', button('rc.fr.zones.all-b', { rcFrameZones: 'beams' }, () => putZones(app, null, 'beam'))));
  return rows;
}

const kindField = (app, e, set) => { const S = app.rb().settings; return app.field(t('rc.f.frame'), app.selectIn([['', t('rc.frame.project', { frame: t(S.frame ? 'rc.frame.' + S.frame : 'rc.frame.unsaid') })], ...[...FRAMES, 'none'].map((f) => [f, t('rc.frame.' + f)])], e.frame || '', (v) => set({ frame: v || null }), { id: 'dc-rc-frame-own' })); };

export function frameOwnBeam(app, e, set) {
  const S = app.rb().settings, kind = frameOf(e, S), on = S.code !== 'ec2' && (kind === 'special' || kind === 'intermediate'), rows = kindField(app, e, set);
  if (on || e.pu !== undefined) rows.push(...app.field(t('rc.f.pu'), app.numIn(e.pu, (v) => set({ pu: Number.isFinite(v) ? v : null }), { id: 'dc-rc-pu', min: 0, max: FORCE_MOST, empty: true })));
  if (on) rows.push(...app.field('', el('span', { className: 'dc-actions' }, button('rc.fr.zones', { rcFrameZones: e.id }, () => putZones(app, [e.id], 'beam')), ...(kind === 'special' ? [button('rc.fr.lap-b', { rcFrameLaps: e.id }, () => lapsOut(app, e))] : []))));
  return rows;
}

export function frameOwn(app, e, set) {
  const S = app.rb().settings, kind = frameOf(e, S), aci = S.code !== 'ec2', force = (key) => app.numIn(e[key], (v) => set({ [key]: Number.isFinite(v) ? v : null }), { id: 'dc-rc-' + key, min: 0, max: FORCE_MOST, empty: true });
  const place = (key) => app.numIn(e[key], (v) => set({ [key]: Number.isFinite(v) && v > 0 ? v : null }), { id: 'dc-rc-' + key, min: 0, max: 20000, empty: true });
  const rows = kindField(app, e, set);
  if (aci && S.jointTies === 'open' && (kind === 'special' || kind === 'intermediate')) rows.push(...note(app, 'rc.frame.note.open'));
  if ((aci && kind === 'special') || e.pu !== undefined) rows.push(...app.field(t('rc.f.pu'), force('pu')));
  if ((aci && kind === 'intermediate') || e.vs !== undefined) rows.push(...app.field(t('rc.f.vs'), force('vs')));
  if (e.start !== undefined || (aci && kind === 'special')) rows.push(...app.field(t('rc.f.start'), place('start')));
  if (e.rise !== undefined || (aci && kind === 'special' && e.top === 'splice')) rows.push(...app.field(t('rc.f.rise'), place('rise')));
  if (aci && (kind === 'special' || kind === 'intermediate')) rows.push(...app.field('', el('span', { className: 'dc-actions' }, button('rc.fr.zones', { rcFrameZones: e.id }, () => putZones(app, [e.id])), ...(kind === 'special' ? [button('rc.fr.lap', { rcFrameLap: e.id }, () => moveLap(app, e))] : []))));
  return rows;
}
