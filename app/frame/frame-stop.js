/* SPDX-License-Identifier: Apache-2.0 */
/**
 * frame-stop.js — when the forces of a frame are not the ones its strength checks are for: they do not run then, and say why. DOM-free.
 *
 *   stopOf(analysis) → null | { code: 'no-floor', cases: [names] }
 *       analysis   the settings of the project: { cases, combos, concrete: { floors } }. A made wind or earthquake case (gen) whose forces act at a height where there is no
 *                  rigid floor any more: the floor was taken away or moved, and each force pushes one point
 *       code 'cases-changed': the combinations that the checks compare were made from other load cases, or with other earthquake or National Annex numbers (frame-made.js). One of an older file does not say from which: only a
 *       reminder on the screen, no stop
 *   stopOf(analysis, 'ASD')   the same for the allowable stress combinations, which only the connections compare
 *   The app puts it on the model it hands to the checks (model.stop, model.stopAsd); each of them returns { ok: false, error: code }.
 */
import { staleOf, useOf } from './frame-made.js';

export function floorless(analysis) {
  const zs = (analysis?.concrete?.floors || []).map((f) => f.z);
  return (analysis?.cases || []).filter((c) => c.gen && c.loads.some((l) => l.type === 'node' && Array.isArray(l.at) && !zs.some((z) => Math.abs(z - l.at[2]) <= 1.2)));
}

export function stopOf(analysis, method = '') {
  const used = new Set((analysis?.combos || []).flatMap((q) => q.factors.filter((f) => f.f).map((f) => f.case))), lone = floorless(analysis).filter((c) => used.has(c.id));
  if (lone.length) return { code: 'no-floor', cases: lone.map((c) => c.name || c.id) };
  const mine = (c) => (method === 'ASD' ? useOf(c) === 'asd' : ['strength', 'service'].includes(useOf(c)));
  return (analysis?.combos || []).some((c) => mine(c) && staleOf(c, analysis)) ? { code: 'cases-changed', cases: [] } : null;
}
