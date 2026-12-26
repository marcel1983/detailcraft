/* SPDX-License-Identifier: Apache-2.0 */
/**
 * frame-made.js — which load combinations the program made and which the person typed, from which cases they were made, and what each is used for. DOM-free.
 *
 *   A combination: { id, name, factors, limit?, clause?, made?: 'asce7-16' | 'en1990', of?: stamp of what it was made from, use?: 'strength' | 'service' | 'none' }
 *     limit, clause, made, of   only on one that was made           use   only on a typed one, once the person said what it is for
 *   stampOf(analysis, by)  a short text that changes when a case that is combined comes, goes or changes its kind (names, loads and "Other" cases do not count), or when the numbers
 *                          they are combined with do (frame-factors.js: SDS and redundancy with an earthquake case; the National Annex)
 *   isMade(combo)          also one of an older file: its id starts with A7-, or it has a limit and a clause
 *   useOf(combo)           'strength' | 'service' | 'asd' | 'none': what the checks do with it. 'asd': only the connections compare it, and with allowable strengths
 *   staleOf(combo, analysis)  true when it was made from other cases or numbers (false for one of an older file: nobody knows)
 *   putMade(combos, made, by, analysis, takes)   the list with the new ones in place of the made ones for which takes(combo) says so; typed ones are never touched
 *   forModel(combos, code) the combinations as the frame has them: a typed one with a use gets its limit
 *   restamp(analysis, fresh)   after a change that put the case into the combinations itself (fresh: the ones that were right before it)
 */
import { factorText } from './frame-factors.js';

const kinds = (cases) => (cases || []).filter((c) => c.kind !== 'other').map((c) => c.id + ':' + c.kind).sort().join('|');
export function stampOf(analysis, by = 'asce7-16') {
  const s = kinds(analysis?.cases) + factorText(analysis, by); let a = 2166136261, b = 5381;
  for (let i = 0; i < s.length; i++) { a = Math.imul(a ^ s.charCodeAt(i), 16777619); b = (Math.imul(b, 33) + s.charCodeAt(i)) | 0; }
  return [a, b].map((v) => (v >>> 0).toString(16).padStart(8, '0')).join('');
}

export const isMade = (c) => !!c.made || /^A7-/.test(String(c.id)) || !!(c.limit && c.clause);
const isAsd = (c) => !c.limit && /^ASD\b/.test(c.name || '') && c.use !== 'none';
export const useOf = (c) => (c.limit === 'strength' || c.limit === 'service' ? c.limit : c.use === 'strength' || c.use === 'service' ? c.use : isAsd(c) ? 'asd' : 'none');
export const staleOf = (c, analysis) => !!c.of && c.of !== stampOf(analysis, c.made);

export function putMade(combos, made, by, analysis, takes = () => true) {
  const kept = combos.filter((c) => !(isMade(c) && takes(c))), ids = new Set(kept.map((c) => c.id)), of = stampOf(analysis, by);
  return [...kept, ...made.map((c) => { let id = c.id, k = 1; while (ids.has(id)) id = c.id + '-' + ++k; ids.add(id); return { ...c, id, made: by, of }; })];
}

export const forModel = (combos, code = '') => combos.map((c) => (!c.limit && (c.use === 'strength' || c.use === 'service') ? { ...c, limit: c.use, clause: code === 'en' ? 'EN 1990' : '' } : c));

export const freshOf = (analysis) => analysis.combos.filter((c) => c.of && !staleOf(c, analysis)).map((c) => c.id);
export function restamp(analysis, fresh) { const on = new Set(fresh); for (const c of analysis.combos) if (c.of && on.has(c.id)) c.of = stampOf(analysis, c.made); }
