/* SPDX-License-Identifier: Apache-2.0 */
/**
 * foot-under.js — a footing with its pedestal under each of many columns, in one step (foot-under-ui.js). No DOM. mm.
 *
 *   footCols(state, ids?) → { cols: [{ id, m, p, conn, F, own, shared }], bare }      vertical columns that need a footing: those chosen (or whose base plate is); with none chosen, all that have a base
 *       plate. bare: how many columns without a base plate were left out. own: the footing it has for itself; shared: one it has with other columns
 *   footGroups(cols) → [{ key, profile, plate, ids, own, shared }]      columns of one section on plates of one size
 *   groupStart(g) → { L, B, H, ped, w, d, h }      to begin with: that of the footing one of them has, else the usual one and a pedestal wide enough for the plate      commonStart(groups) → as COMMON
 *   putFootings(tx, { groups: { key: sizes }, common, again, from, skip }) → { made, changed, kept, shared, ids }      again: those that have one get the new sizes too, under the same number;
 *       with from { groups, common }, what these sizes were before they were touched, only what was changed. skip: a Set of form keys (gen) of columns to leave without
 *   lonely(state, ids) → those of the footings that no base plate is tied to and no column stands on
 *   tryFootings(state, q) → { ok, res, footings, over: Set(ids that run into each other), problems: [{ text, n }], error? }      on a copy of the model
 *
 * The footing lies along the column's web, its middle under the column, the pedestal's top at the underside of the grout; the base plate is tied to it (base-footing.js), so that rods,
 * plate and bars are checked against each other. They are ordinary footings: nothing here says that they hold. One that columns share is never touched.
 */
import { Model } from './model.js';
import { build } from './build.js';
import { getProfile } from './profiles.js';
import { voffFor } from './geom.js';
import { footOf } from './conn-base.js';
import { FOOTING_DEFAULTS } from './rebar.js';
import { PED_DEFAULTS, FY } from './foot-rec.js';
import { columnsOn, pedBars } from './foot-more.js';
import { footingsUnder, standsAt } from './base-footing.js';

export const COMMON = Object.freeze({ concrete: FOOTING_DEFAULTS.concrete, bar: FOOTING_DEFAULTS.mat.barX, s: FOOTING_DEFAULTS.mat.sX, long: PED_DEFAULTS.long.bar, tie: PED_DEFAULTS.ties.bar, tieS: PED_DEFAULTS.ties.s });
const up50 = (v) => Math.ceil(v / 50 - 1e-9) * 50, r3 = (v) => Math.round(v * 1000) / 1000 + 0;

export function footCols(state, ids = null) {
  const plates = new Map(state.connections.filter((c) => c.type === 'baseplate').map((c) => [c.column, c])), want = ids?.length ? new Set(ids) : null, out = { cols: [], bare: 0 };
  /** Is a footing that of another plate whose column stands on it no more? It goes after that column. */
  const tied = new Map(); for (const c of plates.values()) if (c.extra?.footing) tied.set(c.extra.footing, [...(tied.get(c.extra.footing) || []), c]);
  const gone = (f, conn) => { const l = (tied.get(f.id) || []).filter((c) => c !== conn); return l.length > 0 && !l.some((c) => columnsOn(state, f, (k) => k === c.column).length); };
  for (const m of state.members) {
    if (m.type !== 'column' || m.curve) continue;
    const d = m.end.map((v, i) => v - m.start[i]); if (Math.hypot(d[0], d[1]) > 0.02 * Math.abs(d[2])) continue;
    const conn = plates.get(m.id) || null; if (want ? !want.has(m.id) && !want.has(conn?.id) : !conn) { if (!want) out.bare++; continue; }
    const p = getProfile(m.profile, state.profiles); if (!p) continue;
    const c = conn || { column: m.id, params: {} }, voff = voffFor(m.position, p.depth), F = footOf(state, c, voff), f = state.footings.find((q) => q.id === conn?.extra?.footing) || footingsUnder(state, c, voff).find((q) => !gone(q, conn) && F.p[2] > q.top - q.H && F.p[2] < q.top + 3000), shared = !!f && ((f.peds?.length || 0) > 1 || !!f.more || columnsOn(state, f, (k) => k === m.id || plates.has(k)).length > 1);   // a door's jamb beside it does not make it two columns' footing
    out.cols.push({ id: m.id, m, p, conn, F, voff, own: f && !shared ? f.id : null, shared: shared ? f.id : null, f: f || null });
  }
  return out;
}
export function footGroups(cols) {
  const by = new Map();
  for (const c of cols) {
    const q = c.conn?.params, plate = q ? { L: q.length, W: q.bpRound === 1 ? q.length : q.width } : null, key = c.p.name + '|' + (plate ? plate.L + 'x' + plate.W : '-');
    const g = by.get(key) || by.set(key, { key, profile: c.p.name, plate, size: [c.p.depth, c.p.width], ids: [], own: 0, shared: 0 }).get(key); g.ids.push(c.id); if (c.own) { g.own++; g.had ??= c.f; } if (c.shared) g.shared++;
  }
  return [...by.values()].sort((a, b) => b.size[0] * b.size[1] - a.size[0] * a.size[1] || a.key.localeCompare(b.key));
}
export const groupStart = ({ had: f, ...g }) => (f ? { L: f.L, B: f.B, H: f.H, ped: !!f.peds, w: f.peds?.[0].w ?? plain(g).w, d: f.peds?.[0].d ?? plain(g).d, h: f.peds?.[0].h ?? plain(g).h } : plain(g));
export function commonStart(groups) { const f = groups.find((g) => g.had)?.had, p = f?.peds?.[0]; return { ...COMMON, ...(f ? { concrete: f.concrete, bar: f.mat.barX, s: f.mat.sX } : {}), ...(p ? { long: p.long.bar, tie: p.ties.bar, tieS: p.ties.s } : {}) }; }
/** What was changed of `now` since `from`, over what `mine` has. */
const over = (mine, now, from) => (from ? { ...mine, ...Object.fromEntries(Object.entries(now).filter(([k, v]) => v !== from[k])) } : now);
const plain = (g) => ({ L: FOOTING_DEFAULTS.L, B: FOOTING_DEFAULTS.B, H: FOOTING_DEFAULTS.H, ped: true, w: Math.max(300, up50((g.plate?.L ?? g.size[0]) + 150)), d: Math.max(300, up50((g.plate?.W ?? g.size[1]) + 150)), h: PED_DEFAULTS.h });

function record(state, c, z, q, was, whole = false) {
  const F = c.F, a = Math.atan2(F.v[1], F.v[0]) * 180 / Math.PI, turn = r3(((a % 180) + 180) % 180), ped = z.ped ? { ...structuredClone(PED_DEFAULTS), ...structuredClone(was?.peds?.length === 1 ? was.peds[0] : {}), ...(whole ? {} : { x: 0, y: 0 }), w: z.w, d: z.d, h: z.h } : null;
  const old = whole && was?.peds?.[0], same = old && ped && ['w', 'd', 'h'].every((k) => old[k] === ped[k]) && old.long.bar === q.long && old.ties.bar === q.tie && old.ties.s === q.tieS;   // as it was: its bars too
  if (ped && !same) { ped.long.bar = q.long; ped.ties = { ...ped.ties, bar: q.tie, s: q.tieS, above: true }; const had = [ped.long.nw, ped.long.nd].join(); pedBars(ped); if ([ped.long.nw, ped.long.nd].join() !== had) delete ped.ties.inner; }
  const at = [F.p[0], F.p[1]], held = whole && c.conn?.extra?.footingAt; if (held && !c.settled) { at[0] += held.x * F.v[0] + held.y * F.u[0]; at[1] += held.x * F.v[1] + held.y * F.u[1]; }   // not under its middle: it stays so
  return { x: r3(at[0]), y: r3(at[1]), top: r3(F.p[2] - (c.conn?.params.grout || 0) - (ped ? ped.h : 0)), rotation: turn > 179.999 ? 0 : turn, L: z.L, B: z.B, H: z.H, concrete: q.concrete, mat: { barX: q.bar, barY: q.bar, sX: q.s, sY: q.s, ...(was && was.mat.barX === q.bar && was.mat.sX === q.s ? { barY: was.mat.barY, sY: was.mat.sY } : {}) }, peds: ped ? [ped] : null, starters: whole && !!was.peds === !!ped && was.starters ? was.starters : { on: !ped }, ...(ped && was?.fy === undefined ? { fy: state.rc?.settings?.fy || FY } : {}) };
}
export function putFootings(tx, { ids = null, groups, common = COMMON, again = false, from = null, skip = null }) {
  const st = tx.s, { cols } = footCols(st, ids), out = { made: 0, changed: 0, kept: 0, shared: 0, ids: [] }, sizes = new Map(footGroups(cols).flatMap((g) => g.ids.map((id) => [id, [groups[g.key], g]]))), mine = new Set();
  for (const c of cols) {
    let [z, g] = sizes.get(c.id), q = common; if (!z || (!c.own && !c.shared && skip?.has(c.m.gen))) continue; if (c.own && mine.has(c.own)) continue; if (c.own) mine.add(c.own);
    if (c.shared) { out.shared++; continue; } if (c.own && !again) { out.kept++; continue; }
    const was = c.own && st.footings.find((f) => f.id === c.own), whole = !!was && !!from?.groups[g.key]; if (whole) { z = over(groupStart({ ...g, had: was }), z, from.groups[g.key]); q = over(commonStart([{ had: was }]), q, from.common); }
    const rec = record(st, c, z, q, was, whole); let id = c.own;
    if (was) { tx.updateFooting(id, rec); out.changed++; } else { id = tx.addFooting({ ...rec, phase: c.m.phase }); out.made++; }
    out.ids.push(id); if (c.conn) tx.setConnFields(c.conn.id, { extra: { ...(c.conn.extra || {}), footing: id, footingAt: standsAt(st, c.conn, id, c.voff) } });
  }
  return out;
}

export const lonely = (state, ids) => state.footings.filter((f) => ids.has(f.id) && !state.connections.some((c) => c.extra?.footing === f.id) && !columnsOn(state, f).length).map((f) => f.id);

/** Which footings lie in one another: their outlines on the plan, and from top to bottom. */
export function footOver(list) {
  const out = new Set(), box = (f) => { const a = (f.rotation || 0) * Math.PI / 180, X = [Math.cos(a), Math.sin(a)], Y = [-X[1], X[0]]; return { X, Y, pts: [[1, 1], [1, -1], [-1, -1], [-1, 1]].map(([i, j]) => [f.x + i * f.L / 2 * X[0] + j * f.B / 2 * Y[0], f.y + i * f.L / 2 * X[1] + j * f.B / 2 * Y[1]]) }; };
  const B = list.map(box), far = (P, Q) => [P.X, P.Y, Q.X, Q.Y].some((n) => { const at = (R) => R.pts.map((p) => p[0] * n[0] + p[1] * n[1]), a = at(P), b = at(Q); return Math.min(...a) > Math.max(...b) - 1 || Math.min(...b) > Math.max(...a) - 1; });
  list.forEach((f, i) => { for (let j = i + 1; j < list.length; j++) { const g = list[j]; if (Math.hypot(f.x - g.x, f.y - g.y) > (Math.hypot(f.L, f.B) + Math.hypot(g.L, g.B)) / 2 || f.top <= g.top - g.H || g.top <= f.top - f.H) continue; if (!far(B[i], B[j])) out.add(f.id).add(g.id); } });
  return out;
}
export function tryFootings(state, q) {
  const { cols } = footCols(state, q.ids), have = new Set(cols.map((c) => c.id)), conns = new Set(cols.map((c) => c.conn?.id).filter(Boolean)), feet = state.members.filter((m) => m.type === 'column').map((m) => { const { attach, gen, ...rest } = m; return rest; });
  const { gens, issues, issueCopies, sheetEdits, annots, userViews, backgrounds, plant, pictures, notes, ...rest } = state, m = new Model(structuredClone({ ...rest, members: feet, connections: state.connections.filter((c) => conns.has(c.id)), welds: [], bolts: [], stairs: [] }));
  let res; try { res = m.change('try', (tx) => putFootings(tx, q)); } catch (e) { return { ok: false, error: e.message, footings: [], over: new Set(), problems: [] }; }
  const mine = new Set(res.ids), told = new Map(), only = { ...m.state, members: m.state.members.filter((x) => have.has(x.id)) };
  for (const p of build(only).problems) if (mine.has(p.ref) || conns.has(p.ref)) told.set(p.text, (told.get(p.text) || 0) + 1);
  return { ok: true, res, footings: m.state.footings, over: footOver(m.state.footings), problems: [...told].map(([text, n]) => ({ text, n })) };
}
