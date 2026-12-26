/* SPDX-License-Identifier: Apache-2.0 */
/**
 * analysis-newer.js — what the settings of the analysis have that a build before file version 42 does not know, so that only a project that has some of it is saved with that
 * version, and the copy for 0.10 goes without it. No DOM.
 *
 *   analysis.fem.pieces        into how many pieces each member is cut for the frequencies (more than one)
 *   analysis.design.a500New    the round tubes of A500 are of the newer edition, as the person said
 *   analysis.combos[].made     'asce7-16' | 'en1990': the program made it, so making them again takes its place
 *                    .of       from which cases it was made        .use   what a typed one is for: 'strength' | 'service' | 'none' (all: frame/frame-made.js)
 *
 *   analysis.design.braced     'both' | 'strong' | 'weak': the person said that the frame is braced against sway (frame/frame-held.js)      file version 46
 *
 *   foundation.from            where the loads of the footings came from (foundation-from.js)                                                        file version 46
 *
 *   analysis.supports[].on.a   a support in the middle of a member, at mm from its start (analysis-held.js)
 *   analysis.leave             the members that are left out of the analysis (analysis-left.js)                                                  both: file version 52
 *
 *   usesNewerAnalysis(state) → true | false        usesSaid(state), usesHeld(state) → is there something of file version 46, of 52?
 *   withoutNewerAnalysis(state) → a copy of the state without it, or null when there is nothing to take out
 * In the copy a typed combination said to be for strength or for service has the older mark of it (limit), so the older program checks with it as this one does.
 */
import { forModel } from './frame/frame-made.js';

export const usesNewerAnalysis = (state) => { const a = state.analysis; return !!a && !!(a.fem?.pieces > 1 || a.design?.a500New || a.combos?.some((c) => c.made || c.use)); };

export const usesSaid = (state) => !!state.analysis?.design?.braced || !!state.foundation?.from;

export const usesHeld = (state) => !!state.analysis?.leave?.length || !!state.analysis?.supports?.some((s) => s.on?.a !== undefined);

export function withoutNewerAnalysis(state) {
  if (!usesNewerAnalysis(state) && !usesSaid(state) && !usesHeld(state)) return null;
  const less = (o, ...keys) => { const q = { ...o }; for (const k of keys) delete q[k]; return q; }; if (state.foundation?.from) state = { ...state, foundation: less(state.foundation, 'from') };
  const a = state.analysis; if (!a) return state;
  return { ...state, analysis: { ...less(a, 'leave'), ...(a.supports ? { supports: a.supports.filter((s) => s.on?.a === undefined) } : {}), combos: forModel(a.combos || [], a.design?.code).map((c) => less(c, 'made', 'of', 'use')), ...(a.fem ? { fem: less(a.fem, 'pieces') } : {}), ...(a.design ? { design: less(a.design, 'a500New', 'braced') } : {}) } };
}
