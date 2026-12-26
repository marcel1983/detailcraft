/* SPDX-License-Identifier: Apache-2.0 */
/**
 * foundation-take.js — may the reactions of the analysis be taken as the loads of the footings? No DOM.
 *
 *   setStop(analysis, key) → null | { code: 'cases-changed' | 'no-floor', cases: [names] }       key: a solved set, 'combo:<id>' or a case; the same reasons that stop the checks of the
 *                             members (frame/frame-stop.js), looked at in the sets that are asked for: a typed combination may go on while the made ones are out of date
 *   takeStop(state, result, keys, version) → the same, or { code: 'old' } when the frame of the result is not the one the model gives now
 */
import { staleOf } from './frame/frame-made.js';
import { floorless } from './frame/frame-stop.js';
import { frameHash, frameNow } from './aisc/stale.js';

export function setStop(analysis, key) {
  const id = String(key).startsWith('combo:') ? String(key).slice(6) : null, combo = id !== null ? (analysis?.combos || []).find((c) => c.id === id) : null;
  const uses = new Set(id === null ? [String(key).replace(/^case:/, '')] : (combo?.factors || []).filter((f) => f.f).map((f) => f.case)), lone = floorless(analysis).filter((c) => uses.has(c.id));
  if (lone.length) return { code: 'no-floor', cases: lone.map((c) => c.name || c.id) };
  return combo && staleOf(combo, analysis) ? { code: 'cases-changed', cases: [] } : null;
}

export function takeStop(state, result, keys, version = null) {
  if (result.version !== undefined && result.version !== version && frameHash(result.frame.model) !== frameNow(state, version)) return { code: 'old', cases: [] };
  for (const k of keys) { const s = setStop(state.analysis, k); if (s) return s; }
  return null;
}
