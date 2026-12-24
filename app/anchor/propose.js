/* SPDX-License-Identifier: Apache-2.0 */
/**
 * anchor/propose.js — sizes for a base plate's rods and its lug, or for an embedded plate and its studs, by trying them: each trial is built and checked by the app's own check, on the joint alone. No DOM. Nothing is
 * changed here; the panel lists what would change and writes it as one step.
 *
 *   proposeAnchors(state, conn) → { params, left, ok, why }      params: the settings to change (none: {}); left: rows still over 1; why 'none' (all hold), 'no-check', or null
 *   asksAnchors(res)     is a row of the anchors, the lug or the plate over
 *
 * For a base plate it changes the rods' depth and diameter with their holes, the plate's thickness and the lug's size. It never moves a rod or an edge, never turns the concrete better than
 * it is, and never chooses how the shear goes down: what these sizes cannot do is said.
 */
import { build } from '../build.js';
import { allParams, membersOf } from '../conn-kinds.js';
import { dg1Row } from '../connections.js';
import { checkCases } from '../aisc/check.js';
import { STUD_SIZES } from '../studs.js';
import { ROD_SIZES, ROD_SIZES_M, threadArea } from './code.js';

const OURS = /^(aci|lug|boltTension$|boltShear$|plateBending$|baseFriction$)/, mine = (rows) => rows.filter((r) => r.status === 'fail' && OURS.test(r.id)), cost = (l) => l.reduce((s, r) => s + Math.min(r.ratio, 9), 0);
export const asksAnchors = (res) => mine(res.rows).length > 0;
const inch = (d) => !!threadArea(d)?.n, up = (v, s) => Math.ceil(v / s - 1e-9) * s;

/** Trials of a connection with other settings, on it alone: { p0, base, run(params), take(r) → all hold, best } or { why }. */
function trials(state, conn, ours, most) {
  const p0 = allParams(conn), ids = new Set(membersOf(conn)), small = { ...state, connections: [conn], members: state.members.filter((m) => ids.has(m.id)), welds: [], plates: [], stairs: [], rc: undefined }, over = (rows) => rows.filter((r) => r.status === 'fail' && ours.test(r.id));
  let n = 0; const run = (params) => { if (++n > most) return null; const c = { ...conn, params: { ...conn.params, ...params } }, s = { ...small, connections: [c] }, b = build(s), r = checkCases(s, c, b, c.design?.cases || []); return { params, rows: r.rows, over: over(r.rows), bad: b.problems.filter((q) => q.ref === conn.id && !q.aside).length }; };
  const base = run({}); if (!base.rows.some((r) => r.status !== 'not-checked' && ours.test(r.id))) return { why: { params: {}, ok: false, left: [], why: 'no-check' } };
  if (!base.over.length) return { why: { params: {}, ok: true, left: [], why: 'none' } };
  const T = { p0, base, run, best: base, take(r) { if (r && r.bad <= base.bad && (r.over.length < T.best.over.length || (r.over.length === T.best.over.length && cost(r.over) < cost(T.best.over) - 1e-6))) T.best = r; return !T.best.over.length; }, end: () => ({ params: Object.fromEntries(Object.entries(T.best.params).filter(([k, v]) => p0[k] !== v)), ok: !T.best.over.length, left: T.best.over, why: null }) };
  return T;
}

/** For a plate cast into concrete: longer and thicker studs, then more of them farther apart on a larger plate, then the plate's thickness. */
export function proposeEmbed(state, conn) {
  const T = trials(state, conn, /^(aci|plateBending$)/, 320); if (T.why) return T.why;
  const p = T.p0, margin = { y: p.emL / 2 - (p.emRows - 1) * p.emPitch / 2, x: p.emW / 2 - (p.emCols - 1) * p.emGage / 2 }, pitch = p.emRows > 1 ? p.emPitch : 150, gage = p.emCols > 1 ? p.emGage : 100, deep = [1, 1.25, 1.5, 1.75, 2, 2.5].map((k) => up(p.emLen * k, 25)).filter((v, i, l) => l.indexOf(v) === i && v <= 600), sizes = STUD_SIZES.filter((d) => d >= p.emD - 0.5), bend = (r) => r.id === 'plateBending';
  const layout = (rows, cols, kp, kg) => { const a = up(pitch * kp, 10), b = up(gage * kg, 10); return { emRows: rows, emPitch: a, emCols: cols, emGage: b, emL: Math.max(p.emL, up((rows - 1) * a + 2 * margin.y, 10)), emW: Math.max(p.emW, up((cols - 1) * b + 2 * margin.x, 10)) }; };
  const thick = {};
  const find = () => { for (const [r, c, kp, kg] of [[0, 0, 1, 1], [0, 0, 1.25, 1.25], [1, 0, 1, 1], [1, 0, 1.25, 1.25], [2, 0, 1, 1.25], [1, 1, 1, 1], [2, 1, 1.25, 1]]) { const shape = !r && !c && kp === 1 ? {} : layout(p.emRows + r, p.emCols + c, kp, kg); for (const d of sizes.slice(0, 3)) for (const e of deep) { const q = T.run({ ...thick, ...shape, ...(d - p.emD > 0.5 ? { emD: d } : {}), emLen: e }); if (!q) return; T.take(q); if (!T.best.over.some((x) => !bend(x))) return; if (q.rows.some((x) => x.id === 'aciDepth' && x.status === 'fail')) break; } } };
  // the studs with a plate that does not bend, then the thinnest plate that holds them
  const over = T.base.over.some((x) => !bend(x)); if (over) { thick.emT = Math.max(p.emT, 50); find(); }
  const keep = { ...T.best.params }; for (const t of [p.emT, ...[10, 12, 16, 20, 25, 32, 38, 50].filter((v) => v > p.emT)]) { const q = T.run({ ...keep, emT: t }); if (!q) break; T.best = q; if (!q.over.some(bend)) break; }
  return T.end();
}

export function proposeAnchors(state, conn) {
  if (conn.type === 'embed') return proposeEmbed(state, conn);
  const T = trials(state, conn, OURS, 260); if (T.why) return T.why; const { p0, run, take } = T;
  const anc = conn.design?.anc || {}, h = p0.embed, step = 25, deep = [1, 1.15, 1.3, 1.5, 1.75, 2, 2.5].map((k) => up(h * k, step)).filter((v, i, l) => l.indexOf(v) === i), rods = (inch(p0.rodD) ? ROD_SIZES : ROD_SIZES_M).filter((d) => d > p0.rodD + 0.1).slice(0, 5);
  const plates = (keep) => { if (!T.best.over.some((r) => /^(plateBending|lugPlate)/.test(r.id))) return; for (const t of [12, 16, 20, 25, 32, 38, 45, 50, 57, 64, 75].filter((v) => v > (keep.tp || p0.tp))) if (take(run({ ...keep, tp: t })) || !T.best.over.some((r) => /^(plateBending|lugPlate)/.test(r.id))) break; };
  const lugs = () => { if (anc.shear !== 'lug' || !(p0.lugD > 0) || !T.best.over.some((r) => /^lug/.test(r.id))) return; for (const t of [25, 32, 38, 45, 50].filter((v) => v >= p0.lugT)) for (const d of [0, 25, 50, 75]) for (const w of [1, 1.25, 1.5]) if (take(run({ ...T.best.params, lugT: t, lugD: p0.lugD + d, lugW: Math.min(up(p0.lugW * w, 10), p0.width, p0.length) }))) return; };
  const hold = () => { if (anc.end === 'post') return false; const keep = { ...T.best.params }, rodRow = (r) => /^(aci|boltTension|boltShear)/.test(r.id); if (!T.best.over.some(rodRow)) return !T.best.over.length;
    for (const d of [p0.rodD, ...rods]) { const wide = Math.round((dg1Row(d)?.hole || d + 13) * 10) / 10, hole = d === p0.rodD ? {} : { rodD: d, hole: wide, ...(p0.shbL > p0.hole ? { shbL: Math.round((p0.shbL + wide - p0.hole) * 10) / 10 } : {}) }; for (const e of deep) { const r = run({ ...keep, ...hole, embed: e }); if (take(r)) return true; if (!r) return false; if (r.rows.some((q) => q.id === 'aciDepth' && q.status === 'fail')) break; } } return false; };
  lugs(); hold(); plates({ ...T.best.params }); if (T.best.over.length) { lugs(); hold(); }
  return T.end();
}
