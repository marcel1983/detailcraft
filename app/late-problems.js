/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — no words here */
/**
 * late-problems.js — what DetailCraft works out after the picture of an edit, in this order: what the build itself found, the open tab under the view, then the other lists of the shell's Problems panel
 * (late-checks.js runs them a little at a time; the check whether it can be built, which looks at every joint, last).
 *
 *   const L = lateProblems({ ST, renderReport, rcProblems, dcInterfaces, constructSteps, onState })
 *   L.start() after an edit · L.fresh() when another file is opened: the lists of the last one go at once, its answers say nothing about this one
 *   L.busy() · L.settle() · L.whenDone(): late-checks.js
 * A check that fails says nothing of the model: its list is emptied and Problems says that it is not checked (ST.failSet), never that all is well.
 * What was accepted of it stays in the file (`failed`: problems.js).
 * Each ST.…Set is there once the shell's Problems is (detailcraft.js); until then only the tab is drawn.
 */
import { boltWarnings } from './bolt-warn.js';
import { lateChecks, afterFrame } from './late-checks.js';
import { t } from './i18n.js';

export function lateProblems({ ST, renderReport, rcProblems, dcInterfaces, constructSteps, onState = () => {} }) {
  const failed = new Set();
  const L = lateChecks({ wait: afterFrame, onError: (id, e) => { console.error('late check ' + id, e); failed.add(id); if (LISTS[id]) ST[id]?.([], { failed: true }); },
    onState: (on) => { if (!on) ST.failSet?.([...failed].map((id) => ({ id: 'late:' + id, code: 'late.failed', severity: 'warning', acceptable: false, msg: { key: 'problems.late.failed', vars: { check: t(NAMES[id] || 'problems.src.build') } } }))); onState(on); } });
  const NAMES = { prodSet: 'prod.tab', extraSet: 'problems.src.erection', fndSet: 'problems.src.foundation', cbSet: 'problems.src.corbel', deSet: 'problems.src.dapped', frmSet: 'problems.src.framing', rcSet: 'problems.src.rebar', ifaceSet: 'problems.src.interfaces',
    boltSet: 'problems.src.bolts', coverSet: 'cover.names', studSet: 'studs.check', masSet: 'mas.check', autoSet: 'problems.src.autopilot', congSet: 'problems.src.congestion', consSet: 'problems.src.constructability' };
  // [where its list goes, what makes it]
  const LISTS = {
    prodSet: () => [...ST.prodUi.problems(), ...ST.nestUi.problems()],
    extraSet: () => ST.erection.problems(),
    fndSet: () => ST.foundation.problems(),
    cbSet: () => ST.corbel.problems(),
    deSet: () => ST.dapped.problems(),
    frmSet: () => ST.framing.problems(),
    rcSet: () => rcProblems(ST.rcb),
    ifaceSet: () => dcInterfaces(ST.model.state).problems,
    boltSet: () => boltWarnings(ST),
    coverSet: () => ST.coverUi.problems(),
    studSet: () => ST.studUi.problems(),
    masSet: () => ST.masonryUi.problems(),
    autoSet: () => ST.autopilot.problemSteps(),
    congSet: () => ST.congestion.problemSteps(),
    consSet: () => constructSteps(ST.model.state, ST.built, { cache: ST.consCache, marks: ST.marks }),
  };
  const tasks = () => [
    ...(ST.problemsSync ? [{ id: 'build', run: () => ST.problemsSync(), done: () => {} }] : []),
    { id: 'report', run: renderReport, done: () => {} },
    ...Object.entries(LISTS).filter(([k]) => ST[k]).map(([id, run]) => ({ id, run, done: (list) => ST[id](list) })),
  ];
  return { ...L, start: () => { failed.clear(); L.start(tasks()); }, fresh() { for (const k of Object.keys(LISTS)) ST[k]?.([]); } };
}
