/* SPDX-License-Identifier: Apache-2.0 */
/**
 * anchor/propose.js — sizes for a base plate's rods and its lug, by trying them: each trial is built and checked by the app's own check, on the joint alone. No DOM. Nothing is
 * changed here; the panel lists what would change and writes it as one step.
 *
 *   proposeAnchors(state, conn) → { params, left, ok, why }      params: the settings to change (none: {}); left: rows still over 1; why 'none' (all hold), 'no-check', or null
 *   asksAnchors(res)     is a row of the anchors, the lug or the plate over
 *
 * It changes the rods' depth and diameter with their holes, the plate's thickness and the lug's size. It never moves a rod or an edge, never turns the concrete better than
 * it is, and never chooses how the shear goes down: what these sizes cannot do is said.
 */
import { build } from '../build.js';
import { allParams, membersOf } from '../conn-kinds.js';
import { dg1Row } from '../connections.js';
import { checkCases } from '../aisc/check.js';
import { ROD_SIZES, ROD_SIZES_M, threadArea } from './code.js';

const OURS = /^(aci|lug|boltTension$|boltShear$|plateBending$|baseFriction$)/, mine = (rows) => rows.filter((r) => r.status === 'fail' && OURS.test(r.id)), cost = (l) => l.reduce((s, r) => s + Math.min(r.ratio, 9), 0);
export const asksAnchors = (res) => mine(res.rows).length > 0;
const inch = (d) => !!threadArea(d)?.n, up = (v, s) => Math.ceil(v / s - 1e-9) * s;

export function proposeAnchors(state, conn) {
  const p0 = allParams(conn), ids = new Set(membersOf(conn)), small = { ...state, connections: [conn], members: state.members.filter((m) => ids.has(m.id)), welds: [], plates: [], stairs: [], rc: undefined };
  let n = 0; const run = (params) => { if (++n > 260) return null; const c = { ...conn, params: { ...conn.params, ...params } }, s = { ...small, connections: [c] }, b = build(s), r = checkCases(s, c, b, c.design?.cases || []); return { params, rows: r.rows, over: mine(r.rows), bad: b.problems.filter((q) => q.ref === conn.id && !q.aside).length }; };
  const base = run({}); if (!base.rows.some((r) => r.status !== 'not-checked' && OURS.test(r.id))) return { params: {}, ok: false, left: [], why: 'no-check' };
  if (!base.over.length) return { params: {}, ok: true, left: [], why: 'none' };
  let best = base; const take = (r) => { if (r && r.bad <= base.bad && (r.over.length < best.over.length || (r.over.length === best.over.length && cost(r.over) < cost(best.over) - 1e-6))) best = r; return !best.over.length; };
  const anc = conn.design?.anc || {}, h = p0.embed, step = 25, deep = [1, 1.15, 1.3, 1.5, 1.75, 2, 2.5].map((k) => up(h * k, step)).filter((v, i, l) => l.indexOf(v) === i), rods = (inch(p0.rodD) ? ROD_SIZES : ROD_SIZES_M).filter((d) => d > p0.rodD + 0.1).slice(0, 5);
  const plates = (keep) => { if (!best.over.some((r) => /^(plateBending|lugPlate)/.test(r.id))) return; for (const t of [12, 16, 20, 25, 32, 38, 45, 50, 57, 64, 75].filter((v) => v > (keep.tp || p0.tp))) if (take(run({ ...keep, tp: t })) || !best.over.some((r) => /^(plateBending|lugPlate)/.test(r.id))) break; };
  const lugs = () => { if (anc.shear !== 'lug' || !(p0.lugD > 0) || !best.over.some((r) => /^lug/.test(r.id))) return; for (const t of [25, 32, 38, 45, 50].filter((v) => v >= p0.lugT)) for (const d of [0, 25, 50, 75]) for (const w of [1, 1.25, 1.5]) if (take(run({ ...best.params, lugT: t, lugD: p0.lugD + d, lugW: Math.min(up(p0.lugW * w, 10), p0.width, p0.length) }))) return; };
  const hold = () => { if (anc.end === 'post') return false; const keep = { ...best.params }, rodRow = (r) => /^(aci|boltTension|boltShear)/.test(r.id); if (!best.over.some(rodRow)) return !best.over.length;
    for (const d of [p0.rodD, ...rods]) { const hole = d === p0.rodD ? {} : { rodD: d, hole: Math.round((dg1Row(d)?.hole || d + 13) * 10) / 10 }; for (const e of deep) { const r = run({ ...keep, ...hole, embed: e }); if (take(r)) return true; if (!r) return false; if (r.rows.some((q) => q.id === 'aciDepth' && q.status === 'fail')) break; } } return false; };
  lugs(); hold(); plates({ ...best.params }); if (best.over.length) { lugs(); hold(); }
  const params = Object.fromEntries(Object.entries(best.params).filter(([k, v]) => p0[k] !== v)); return { params, ok: !best.over.length, left: best.over, why: null };
}
