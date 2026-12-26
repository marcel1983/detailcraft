/* SPDX-License-Identifier: Apache-2.0 */
/**
 * analysis-newer.js — what the settings of the analysis have that a build before file version 42 does not know, so that only a project that has some of it is saved with that
 * version, and the copy for 0.10 goes without it. No DOM, imports nothing.
 *
 *   analysis.fem.pieces        into how many pieces each member is cut for the frequencies (more than one)
 *   analysis.design.a500New    the round tubes of A500 are of the newer edition, as the person said
 *   analysis.combos[].made     'asce7-16' | 'en1990': the program made it, so making them again takes its place        .use  what a typed one is for: 'strength' | 'service' | 'none'
 *   analysis.combosOf          the cases (ids and kinds) the made combinations were made from (frame/frame-made.js)
 *
 *   usesNewerAnalysis(state) → true | false        withoutNewerAnalysis(state) → a copy of the state without it, or null when there is nothing to take out
 */
export const usesNewerAnalysis = (state) => { const a = state.analysis; return !!a && !!(a.fem?.pieces > 1 || a.design?.a500New || a.combosOf || a.combos?.some((c) => c.made || c.use)); };

export function withoutNewerAnalysis(state) {
  if (!usesNewerAnalysis(state)) return null;
  const { combosOf: _of, ...a } = state.analysis, less = (o, ...keys) => { const q = { ...o }; for (const k of keys) delete q[k]; return q; };
  return { ...state, analysis: { ...a, combos: (a.combos || []).map((c) => less(c, 'made', 'use')), ...(a.fem ? { fem: less(a.fem, 'pieces') } : {}), ...(a.design ? { design: less(a.design, 'a500New') } : {}) } };
}
