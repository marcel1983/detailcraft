/* SPDX-License-Identifier: Apache-2.0 */
/**
 * stair-check/solve.js — the forces in a stair's frame (model.js) for every combination, its deflections and its reactions. No DOM. N, mm.
 *
 *   solveStair(F, set) → { ok, sets: [{ id, ref, f, say }], at(chain, set) → [{ s, N, Vy, Vz, T, My, Mz }], treadEnds(set) → [{ key, N, V, M }], reactions: [{ hold, worst: { up, down, side, m } }],
 *                          sag(chain) → [{ a, b, live, total, len }], amp }   or { ok: false, code, node }
 * Second order, with 0.8 of the stiffness and the notional loads of ANSI/AISC 360-22 C2 (C2.2b, C2.3); for ASD at 1.6 times the loads, the answers divided by 1.6 (C2.1). So a post's own
 * length is its buckling length. N > 0 pulls, My > 0 is a sag. Deflections: first order, all of the stiffness, no load factors.
 */
import { solveFrame, diagram } from '../frame/frame-solve.js';
import { cleanFrame, STEEL } from '../frame/frame-model.js';
import { swings } from './sway.js';
import { combosOf, comboText, seismicOf } from './loads.js';

const ALPHA = 1.6;
/** Every way a combination can act: which part is loaded, which way the sideways load goes. */
export function setsOf(set, central, weight) {
  const out = [], e = set.seis ? seismicOf(set.seis) : null, full = { LF: 1, LL: 1 }, live = [['all', full], ['flights', { LF: 1 }], ['landings', { LL: 1 }], ['point', { P: 1 }], ...(central ? [['half', { LS: 1 }]] : [])];
  for (const c of combosOf(set.method, set)) {
    const f = c.f, side = f.N ? [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([x, y]) => [['HX', 0.01 * f.N * x], ['HY', 0.01 * f.N * y]]) : f.W ? [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([x, y]) => [['WX', f.W * x], ['WY', f.W * y]])
      : f.E ? [1, -1].flatMap((a) => [1, -1].flatMap((b) => [[a, 0.3 * b], [0.3 * a, b]])).map(([x, y]) => [['HX', e.fp * f.E * x], ['HY', e.fp * f.E * y]]) : null;
    const plain = !side, D = f.D + (f.V && e ? f.V * e.ev : 0);
    for (const [name, L] of f.L ? (plain ? live : live.slice(0, 1)) : [[null, {}]]) {
      const base = [['D', D], ...Object.entries(L).map(([k, v]) => [k, v * f.L])], n = 0.002 * (D * weight.D + (f.L || 0) * weight.L) / Math.max(1, weight.D);
      for (const way of side || [[['HX', n], ['HY', n]], [['HX', -n], ['HY', -n]]]) out.push({ id: 's' + (out.length + 1), ref: c.ref, f, load: name, way: side ? wayOf(way) : null, say: comboText(f), factors: [...base, ...way].filter(([, v]) => Math.abs(v) > 1e-9) });
    }
  }
  return out;
}
const wayOf = (w) => { const [x, y] = w.map(([, v]) => v); return Math.abs(x) >= Math.abs(y) ? (x > 0 ? '+x' : '-x') : y > 0 ? '+y' : '-y'; };

export function solveStair(F, set, { central = false } = {}) {
  const loose = swings(F.model); if (loose) return { ok: false, code: loose.code, node: F.model.nodes.find((n) => n.id === loose.node) || null, dof: loose.dof };
  const sets = setsOf(set, central, F.weight), al = set.method === 'ASD' ? ALPHA : 1;
  const soft = { ...F.model, materials: F.model.materials.map((m) => ({ ...m, E: STEEL.E * 0.8, G: STEEL.G * 0.8 })), combos: sets.map((q) => ({ id: q.id, name: q.id, factors: q.factors.map(([k, f]) => ({ case: k, f: f * al })) })) };
  const got = cleanFrame(soft), sol = solveFrame(got.model, { sets: sets.map((q) => ({ id: q.id, kind: 'combo' })), secondOrder: { segments: 1 } });
  if (!sol.ok) return { ok: false, code: sol.error.code, node: F.model.nodes.find((n) => n.id === sol.error.node) || null, dof: sol.error.dof };
  const res = sets.map((q) => sol.results['combo:' + q.id]), amp = Math.max(1, ...res.map((r) => r.second?.amplification || 1)), kOf = new Map(F.members.map((m, k) => [m, k]));
  const memo = new Map(), dia = (k, i) => { const id = k * 4096 + i; if (!memo.has(id)) memo.set(id, diagram(sol.prep, res[i], k, 2, 4)); return memo.get(id); };
  const at = (chain, i) => chain.segs.flatMap((g) => { const d = dia(kOf.get(g.m), i); return d.x.map((x, j) => ({ s: g.s0 + x, seg: g, N: d.N[j] / al, Vy: d.Vy[j] / al, Vz: d.Vz[j] / al, T: d.T[j] / al, My: d.My[j] / al, Mz: d.Mz[j] / al })); });
  const treadEnds = (i) => F.members.filter((m) => m.tread).map((m) => { const d = dia(kOf.get(m), i), n = d.x.length - 1; return { key: m.tread, N: Math.max(Math.abs(d.N[0]), Math.abs(d.N[n])) / al, V: Math.max(Math.abs(d.Vy[0]), Math.abs(d.Vy[n])) / al, M: Math.max(Math.abs(d.Mz[0]), Math.abs(d.Mz[n])) / al }; });
  const idx = new Map(F.model.nodes.map((n, i) => [n.id, i]));
  const reactions = F.holds.map((h) => { const q = 6 * idx.get(h.node), w = { up: -Infinity, down: Infinity, x: 0, y: 0, mx: 0, my: 0 }; for (const r of res) { const v = r.reactions; w.up = Math.max(w.up, v[q + 2] / al); w.down = Math.min(w.down, v[q + 2] / al); for (const [k, j] of [['x', 0], ['y', 1], ['mx', 3], ['my', 4]]) w[k] = Math.max(w[k], Math.abs(v[q + j]) / al); } return { hold: h, ...w }; });
  // ---- how much it goes down ----
  const hard = cleanFrame(F.model), srv = solveFrame(hard.model, { sets: ['D', 'LF', 'LL'].map((id) => ({ id, kind: 'case' })) }), z = (k, id) => (srv.ok ? srv.results['case:' + k].u[6 * idx.get(id) + 2] : NaN);
  /** Between the places that carry a chain, off the straight line from one to the other. `live`: the flights alone, the landings alone or both, the worst. */
  const sag = (chain) => {
    const ns = chain.nodes, out = []; let a = 0; const held = ns.map((n, i) => (n.held ? i : -1)).filter((i) => i >= 0); if (!held.length || held[0] !== 0) held.unshift(0); if (held[held.length - 1] !== ns.length - 1) held.push(ns.length - 1);
    for (const b of held.slice(1)) {
      const A = ns[a], B = ns[b], L = B.s - A.s; let live = 0, total = 0, where = A.s;
      for (let i = a + 1; i < b; i++) { const t = (ns[i].s - A.s) / L, d = (k) => z(k, ns[i].id) - z(k, A.id) * (1 - t) - z(k, B.id) * t, f = d('LF'), l = d('LL'), v = Math.max(Math.abs(f), Math.abs(l), Math.abs(f + l)); if (v > live) { live = v; where = ns[i].s; } total = Math.max(total, Math.abs(d('D') + f + l), Math.abs(d('D') + f), Math.abs(d('D') + l)); }
      const p = F.posOf(A.id), q = F.posOf(B.id); out.push({ a: A.s, b: B.s, len: L, plan: Math.hypot(q[0] - p[0], q[1] - p[1]), rise: Math.abs(q[2] - p[2]), live, total, at: where }); a = b;
    }
    return out;
  };
  return { ok: true, sets, at, treadEnds, reactions, sag, amp, prep: sol.prep, res, idle: sol.warnings };
}
