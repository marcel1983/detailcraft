/* SPDX-License-Identifier: Apache-2.0 */
/**
 * analysis-ui.js — DetailCraft's Analysis tab (0.6 LC.4): the shared frame analysis panel (frame/frame-panel.js, the same
 * in BimCraft) on this app's model, selection, undo, downloads and 3D view. analysis.js builds the analytical model;
 * analysis-view.js draws results on the view. An analysis aid, not a code check.
 *
 *   mountAnalysis(app) → the panel ({ panel(), run(), modelChanged(), clear(), result, setMode, setSet })
 *   app = { getModel, getView, edit(label, fn), selected() → refs, select(ref), print(text), download(name, data, type),
 *           safeName(), rerender(), setFrameProblems(list), setBreakProblems(list) }
 */
import { el } from './ui-util.js';
import { t } from './i18n.js';
import { VERSION_LAST } from './model.js';
import { ANALYSIS_DEFAULTS, cleanAnalysis, analyse, frameOf, analysedLength, placePoints, bindPoints, sectionsOf, MEMBER_KINDS } from './analysis.js';
import { pointOn } from './analysis-held.js';
import { framePanel } from './frame/frame-panel.js';
import { modalOfFrame, modeSolution, MODAL_NOTE } from './fem/frame-fem.js';
import { DYN } from './fem/frame-dyn.js';   // 0.9 SU.1056: response spectrum, time history, pushover (lib/fem)   // 0.9 SU.908: natural frequencies (lib/fem)
import { leftIn } from './analysis-left.js';
import { showMarks, clearMarks } from './analysis-marks.js';
import { showResults, clearResults, showUtilisation, clearUtilisation } from './analysis-view.js';
import * as B from './study/breakit.js';   // 0.8 round 3 (EG.31): findings, reserve, Problems (lib/study, copied by tools/study/sync.mjs)
import { frameLive } from './study/live.js';   // 0.8 round 3 (EG.29): live re-solve
import { boltShearKN } from './autopilot.js';
import { kindHas, membersOf } from './conn-kinds.js';
import { rolledBlock, rolledProblemList, onRolledProblems, clearRolled } from './curve-check-ui.js';
import { jointAllBlock, jointProblemList, onJointProblems, clearJoints } from './joint-check-ui.js';   // 0.13 FX.745 (P3): Check connections, forces from the solved frame

/**
 * The joints Break it can speak of: the end plates and shear tabs, by what their bolts carry in shear (autopilot.js boltShearKN: AISC 360-16 J3.6, φ = 0.75). A shear tab has one
 * column of `rows` bolts, an end plate `rows` rows of two. Nothing else about a joint (bearing, block shear, welds, prying) is stated, so nothing else is checked. The ends are
 * the beam's end pieces in the analytical model (frame ids are the drawn id, or the drawn id and .n where it was split).
 */
export function breakConnections(state, frame) {
  const out = [];
  for (const c of state.connections || []) {
    const across = kindHas(c, 'breaks'); if (!across) continue;
    const p = c.params || {}, rows = Math.round(p.rows);
    if (!(rows > 0) || !(p.boltD > 0)) continue;
    const list = frame.parts.get(c.beam);
    if (!list || !list.length || leftIn(frame, membersOf(c))) continue;      // with one of its members left out, its forces say nothing
    const start = c.end === 'start', piece = start ? list[0] : list[list.length - 1], mem = frame.model.members[piece.k];
    if (!mem) continue;
    out.push({ id: c.id, label: c.id, ends: [{ member: mem.id, end: start ? 'i' : 'j' }], shear: across * rows * boltShearKN(p.boltD, p.grade) * 1000 });
  }
  return out;
}
/** The drawn members with holes in them, their own or those a connection drills: in tension their net section is not checked. */
export function boltedParts(built, state) {
  const out = new Set((state?.members || []).filter((m) => m.holes?.length).map((m) => m.id));
  for (const m of state?.members || []) if (built?.byId?.get(m.id)?.holes?.length) out.add(m.id);
  return out;
}
const drawnId = (id) => String(id).replace(/\.\d+$/, '');
/** Findings point at analytical ids: back to what the person drew (a split member's pieces → the member; a connection is a `conn`). */
export function breakAbout(list) {
  // the reserve finding is about the same combination as the governing one: its own id and words (it has a load factor and no utilisation)
  const own = (p) => (p.code === 'breakit.combo' && p.msg?.vars && p.msg.vars.util === undefined ? { ...p, id: p.id + ':reserve', code: 'breakit.reserve', msg: { key: 'breakit.p.reserve' + (p.severity === 'error' ? '.fail' : ''), vars: p.msg.vars } } : p);
  return list.map(own).map((p) => ({ ...p, about: p.about.filter((a) => a.kind !== 'combo').map((a) => (a.kind === 'connection' ? { ...a, kind: 'conn' } : a.kind === 'member' ? { ...a, id: drawnId(a.id) } : a)) }));
}

export function mountAnalysis(app) {
  const model = () => app.getModel();
  let lastFrameProblems = [];     // the panel's own Problems list; the connection checks over 1 (joint-check-ui.js) are added to it
  const sendProblems = () => app.setFrameProblems?.([...lastFrameProblems, ...jointProblemList(), ...rolledProblemList()]);
  onRolledProblems(sendProblems);
  onJointProblems(sendProblems);
  const builtNow = () => app.getBuilt?.() || (typeof window !== 'undefined' ? window.detailcraft?.built : null) || null;
  let made = { version: -1, of: null, frame: null };      // the frame as the model is now, not solved: made once for each version of it
  const frameNow = () => { const m = model(); if (made.version !== m.version || made.of !== m) made = { version: m.version, of: m, frame: frameOf(m.state, m.state.analysis || ANALYSIS_DEFAULTS(t)) }; return made.frame; };
  // the checks this app adds after those of the welds (0.13 FX.745, P3): the rolled members and every connection, with the forces of the frame
  const moreChecks = () => [
    rolledBlock({ getResult: () => panelObj.result, getMarks: app.getMarks, getModel: model, version: () => model().version, edit: app.edit, print: app.print, download: app.download, fileName: app.safeName, getDims: app.getDims, select: (id) => app.select({ kind: 'member', id }) }),
    jointAllBlock({ getResult: () => panelObj.result, getDims: app.getDims, getMarks: app.getMarks, getModel: model, getBuilt: builtNow, version: () => model().version })];
  // what is drawn over the steel beside the results: the members left out whenever results or colours show, and the supports too when they are asked for (analysis-marks.js)
  const marks = { on: false, res: false, util: false, set(v) { this.on = v; this.draw(); }, draw() {
    const view = app.getView(); if (!view) return; if (!this.on && !this.res && !this.util) { clearMarks(view); return; }
    const frame = frameNow(); if (this.on || frame.left?.members.length) showMarks(view, frame, { supports: this.on, name: (id) => model().member(id)?.name || id }); else clearMarks(view);
  } };
  const seen = (k, on, out) => { marks[k] = on; marks.draw(); return out; };
  const panelObj = framePanel({
    el, t,
    cls: { block: 'dc-block', note: 'dc-note', head: 'dc-rep-head', table: 'dc-table fa-table', btn: 'btn-line btn-sm-dc', primary: 'btn-plot btn-sm-dc', link: 'dc-linkbtn', select: 'select-cc fa-select', input: 'form-control fa-input', error: 'fa-error' },
    version: () => model().version,
    analysis: () => placePoints(model().state, model().state.analysis || ANALYSIS_DEFAULTS(t)),
    setAnalysis: (label, next) => { const clean = bindPoints(model().state, cleanAnalysis(next)); return app.edit(label, (tx) => { tx.s.analysis = clean; }); },
    analyse: () => analyse(model().state, model().state.analysis || ANALYSIS_DEFAULTS(t)),
    selection: () => app.selected().filter((r) => r.kind === 'member' && MEMBER_KINDS.includes(model().member(r.id)?.type)).map((r) => r.id),
    member: (id) => {
      const m = model().member(id);
      return m ? { label: m.name || id, type: m.type, profile: m.profile, start: m.start, end: m.end } : null;
    },
    memberLength: (id) => analysedLength(model().state, id),
    pointOn: (id, a) => { const m = model().member(id); return m ? pointOn(m, a) : null; },
    memberReach: (id) => analysedLength(model().state, id, true),
    select: (id) => app.select({ kind: 'member', id }),
    selectMany: app.selectMany ? (ids) => app.selectMany(ids.map((id) => ({ kind: 'member', id }))) : null,
    print: app.print,
    download: app.download,
    fileName: app.safeName,
    program: 'DetailCraft ' + (/\/detailcraft\/([\w.-]+)\//.exec(import.meta.url)?.[1] || ''),      // the build it is
    fileVersion: VERSION_LAST,
    show: (frame, sol, key, o) => seen('res', true, showResults(app.getView(), frame, sol, key, o)),
    hide: () => seen('res', false, clearResults(app.getView())),
    leaveOut: true, marks,
    design: true,       // sections carry an I shape (analysis.js shapeOf), so the Design checks block shows
    showUtil: (frame, map, o) => seen('util', !!map, map ? showUtilisation(app.getView(), frame, map, o) : clearUtilisation(app.getView())),
    fem: { modal: modalOfFrame, modeSolution, note: MODAL_NOTE, dyn: DYN },   // 0.9 SU.908: the Finite elements block (natural frequencies)
    bolted: () => boltedParts(builtNow(), model().state),
    frame: frameNow, moreChecks,
    concrete: true,     // 0.8 SU.1056: the Concrete and Seismic blocks
    sections: () => sectionsOf(model().state),
    problems: (list) => { lastFrameProblems = list || []; sendProblems(); },
    breakit: { B, source: 'detailcraft.breakit', connections: (frame) => breakConnections(model().state, frame), setProblems: (list) => app.setBreakProblems?.(breakAbout(list)) },
    live: { frameLive },
    rerender: app.rerender,
  });
  /** Another file was opened: its members have the same ids, so nothing worked out for the last one may stay. */
  { const changed = panelObj.modelChanged; panelObj.modelChanged = () => { changed(); marks.draw(); }; }
  panelObj.fileOpened = () => { marks.on = false; made = { version: -1, of: null, frame: null }; panelObj.clear(); lastFrameProblems = []; clearJoints(); clearRolled(); app.setBreakProblems?.([]); sendProblems(); };
  return panelObj;
}
