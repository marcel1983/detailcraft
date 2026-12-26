/* SPDX-License-Identifier: Apache-2.0 */
/**
 * frame-stop.js — when the forces of a frame are not the ones its strength checks are for: they do not run then, and say why. DOM-free, imports nothing.
 *
 *   stopOf(analysis) → null | { code: 'no-floor', cases: [names] }
 *       analysis   the settings of the project: { cases, combos, concrete: { floors } }. A made wind or earthquake case (gen) whose forces act at a height where there is no
 *                  rigid floor any more: the floor was taken away or moved, and each force pushes one point
 *   The app puts it on the model it hands to the checks (model.stop); each of them returns { ok: false, error: code }.
 */
export function floorless(analysis) {
  const zs = (analysis?.concrete?.floors || []).map((f) => f.z);
  return (analysis?.cases || []).filter((c) => c.gen && c.loads.some((l) => l.type === 'node' && Array.isArray(l.at) && !zs.some((z) => Math.abs(z - l.at[2]) <= 1.2)));
}

export function stopOf(analysis) {
  const used = new Set((analysis?.combos || []).flatMap((q) => q.factors.filter((f) => f.f).map((f) => f.case))), lone = floorless(analysis).filter((c) => used.has(c.id));
  return lone.length ? { code: 'no-floor', cases: lone.map((c) => c.name || c.id) } : null;
}
