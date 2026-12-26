/* SPDX-License-Identifier: Apache-2.0 */
/**
 * frame-steps.js — the five steps of the analysis panel and what each says of its own state, in a few words beside its name. DOM-free. It only reads: it never says that a frame is
 * good, only what is missing or how far the work has gone.
 *
 *   STEPS = ['frame', 'loads', 'combos', 'results', 'report']
 *   stepStates(o) → { step: [{ key, vars, warn }] }        key: words frame.step.<key>
 *     o = { analysis,                                   the settings of the project
 *           frame, loose, lost,                         the frame as it is now (not solved), its loose ends (frame-ends.js) and what found no place in it; frame null: it cannot be made
 *           run: 'none' | 'stale' | 'error' | 'ok',     how the last run stands
 *           counts, stop }                              counts: of the member check (frame-status.js countsOf), null while none ran; stop: true when the checks may not run on these forces
 *   stepText(list, t) → the words of one step
 */
import { staleOf, useOf } from './frame-made.js';

export const STEPS = Object.freeze(['frame', 'loads', 'combos', 'results', 'report']);
const filled = (c) => !!c.selfWeight || c.loads.length > 0;

export function stepStates({ analysis: a, frame = null, loose = [], lost = [], run = 'none', counts = null, stop = false }) {
  const out = Object.fromEntries(STEPS.map((k) => [k, []])), put = (step, key, vars = {}, warn = false) => out[step].push({ key, vars, warn });
  const parts = frame ? [...frame.parts.values()].filter((l) => l.length).length : 0, left = frame?.left?.members.length || 0;
  put('frame', 'members', { n: parts }, !parts);
  if (parts) { const n = frame.model.supports.length; put('frame', n ? 'supports' : 'no-supports', { n }, !n); }
  if (loose.length) put('frame', 'loose', { n: loose.length }, true);
  if (left) put('frame', 'left', { n: left }, true);
  const homeless = lost.filter((q) => q.support !== undefined).length; if (homeless) put('frame', 'lost-supports', { n: homeless }, true);

  const empty = a.cases.filter((c) => !filled(c)).length, astray = lost.filter((q) => q.case !== undefined).length;
  put('loads', 'cases', { n: a.cases.length });
  if (empty) put('loads', 'empty', { n: empty }, empty === a.cases.length);
  if (astray) put('loads', 'lost-loads', { n: astray }, true);

  if (!a.combos.length) put('combos', 'no-combos', {}, true); else put('combos', 'combos', { n: a.combos.length });
  if (a.combos.some((c) => staleOf(c, a))) put('combos', 'combos-stale', {}, true);
  else if (a.combos.length && !a.combos.some((c) => useOf(c) === 'strength')) put('combos', 'no-strength', {});

  if (run !== 'ok') put('results', run === 'none' ? 'not-run' : run, {}, run !== 'none');
  else {
    if (stop) put('results', 'stopped', {}, true);
    else if (!counts) put('results', 'forces-only');
    else {
      const of = counts.checked + counts.notChecked + left; put('results', 'checked', { n: counts.checked, of }, counts.checked < of);
      if (counts.failed) put('results', 'over', { n: counts.failed }, true);
    }
  }
  put('report', run === 'ok' ? 'can-print' : 'after-run');
  return out;
}

export const stepText = (list, t) => list.map((q) => t('frame.step.' + q.key, q.vars)).join(' · ');
