/* SPDX-License-Identifier: Apache-2.0 */
/**
 * curve-check/from-frame.js — the rolled members of a solved model and what check.js needs of each. No DOM.
 *
 *   rolledIn(state, frame) → [{ id, m, W }]                                      the rolled members that are in the analysis
 *   inputOf(state, frame, sol, id, method) → check.js checkCurved's input         forces of the combinations of that method, read along the true line
 *   checkRolled(state, frame, sol, nameOf?) → { method, members: [{ id, name, profile, grade, len, res, said }] }
 *   jointsAlong(frame, id) → [mm]                                                where other steel or a support meets it, its ends among them (what "fill with its joints" uses)
 */
import { diagram } from '../frame/frame-solve.js';
import { getProfile } from '../profiles.js';
import { materialOf } from '../aisc/materials.js';
import { combosFor, stopFor } from '../aisc/solved.js';
import { tight } from '../curve-shape.js';
import { checkCurved } from './check.js';
import { heldOf } from './settings.js';

const byId = (state, id) => state.members.find((m) => m.id === id);
export const rolledIn = (state, frame) => [...(frame?.bent || [])].map(([id, b]) => ({ id, m: byId(state, id), W: b.W })).filter((x) => x.m && frame.parts.get(x.id)?.length);

export function lineOf(W) {
  return { L: W.dev, runs: W.L.segs.map((g) => ({ kind: g.kind, s0: g.s0, s1: g.s1, ...(g.kind === 'line' ? {} : { R: 1 / g.k, axis: g.axis === 'weak' ? 'weak' : 'strong', side: -g.side }) })) };
}

export function jointsAlong(frame, id) {
  const parts = frame.parts.get(id) || [], ends = parts.length ? [parts[0].s0, parts.at(-1).s1] : [], M = frame.model.members, held = new Map(), of = new Set(parts.map((q) => q.k));
  M.forEach((m, k) => { if (!of.has(k)) { held.set(m.i, 1); held.set(m.j, 1); } });
  for (const s of frame.model.supports || []) held.set(s.node, 1);
  const out = []; for (const q of parts) { if (held.has(M[q.k].i)) out.push(q.s0); if (held.has(M[q.k].j)) out.push(q.s1); }
  const all = [...new Set(out.map((v) => Math.round(v * 10) / 10))].sort((a, b) => a - b);
  return { start: all.some((s) => s - ends[0] < 1), end: all.some((s) => ends[1] - s < 1), at: all.filter((s) => s - ends[0] >= 1 && ends[1] - s >= 1) };
}

function stationsOf(frame, sol, id, key) {
  const out = [], R = sol.results[key];
  for (const q of frame.parts.get(id)) {
    const d = diagram(sol.prep, R, q.k, 4), len = d.x.at(-1) || 1, span = q.s1 - q.s0;
    d.x.forEach((x, i) => out.push({ s: q.s0 + span * x / len, N: d.N[i], Vy: d.Vy[i], Vz: d.Vz[i], T: d.T[i], My: d.My[i], Mz: d.Mz[i] }));
  }
  return out;
}

export function inputOf(state, frame, sol, id, method) {
  const m = byId(state, id), W = frame.bent.get(id).W, p = getProfile(m.profile, state.profiles), parts = frame.parts.get(id), secs = new Map(frame.model.sections.map((s) => [s.id, s])), sec = secs.get(frame.model.members[parts[0].k].section);
  const product = p?.kind === 'RHS' ? 'hss-rect' : p?.kind === 'CHS' ? (/^PIPE/i.test(p.name) ? 'pipe' : 'hss-round') : 'shape', mat = materialOf(m.material, { product, thickness: p?.tNom || p?.tf || p?.t });
  const said = heldOf(state.analysis?.curved, id, W.dev), combos = combosFor(frame, sol, method);
  return {
    said, mat: mat.ok ? { name: mat.name, fy: mat.fy, fu: mat.fu } : null, matWhy: mat.ok ? null : 'grade', shape: sec?.shape || null, sec, method, line: lineOf(W), held: said.held, feet: said.feet, full: said.full,
    heldWhy: said.why, second: combos.length > 0 && combos.every((c) => sol.results['combo:' + c.id].second?.converged), tight: !!(p && tight(W.L, p, mat.ok ? mat.fy : undefined)),
    holes: !!(m.holes?.length || m.cuts?.length),
    casesWhy: stopFor(frame, method)?.code || null,
    cases: combos.map((c) => ({ name: c.name || c.id, st: stationsOf(frame, sol, id, 'combo:' + c.id) })),
  };
}

export function checkRolled(state, frame, sol, nameOf = (m) => m.name || m.id) {
  const method = state.analysis?.curved?.method === 'ASD' ? 'ASD' : 'LRFD';
  return { method, members: rolledIn(state, frame).map(({ id, m, W }) => { const q = inputOf(state, frame, sol, id, method); return { id, name: nameOf(m), profile: m.profile, grade: q.mat?.name || m.material || '', len: W.dev, said: q.said, res: checkCurved(q) }; }) };
}
