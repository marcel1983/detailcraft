/* SPDX-License-Identifier: Apache-2.0 */
/**
 * purlins-check.js — the strength check of the form of purlins and girts on steel of the model (gen-purlins.js): the rows alone, by purlin-check.js, with the loads somebody gives. No DOM. N, mm, MPa.
 * A calculation aid: an engineer has to review it. The beams and columns under them are not looked at: that is said among what is open.
 *   checkPurlins(rec, set, { profileOf, stand }) → what portal-check.js checkPortal gives, without what is of a frame; alone: true
 *   proposePurlins(rec, set, { profileOf, stand, cold, fits, tick }) → as portal-check.js propose
 *   purlinsState(rec, { profileOf, stand }) → { status, util? } or null      for the drawings
 */
import { buildPurlins } from './gen-purlins.js';
import { checkRows, proposeRows } from './purlin-check.js';
import { velocityPressure } from './frame/wind-asce7.js';

const parts = (rec, o) => { const s = buildPurlins(rec, o).stats, F = s?.shape; return F ? { rec: { ...rec, bays: s.bays.join(' '), roof: F.mono ? 'mono' : 'duo' }, lines: F, layout: s.layout, ground: F.eave > 0 } : null; };
export function checkPurlins(rec, set, o) {
  const Q = parts(rec, o); if (!Q) return { ok: false, why: 'stand' }; const { lines: F, layout: lay } = Q, roof = lay.rows.length > 0, missing = [], none = [];
  if (!Q.ground) return { ok: false, why: 'level' };
  for (const k of roof ? ['dead', 'live', 'snow'] : []) if (set[k] === null) missing.push(k); else if (!set[k]) none.push(k);
  const said = set.wind && set.wind.v !== null, valley = F.cols.length > 2; let wind = null; if (set.wind === null || (set.wind && !said)) missing.push('wind'); else if (!said) none.push('wind'); else if (valley) { missing.push('wind'); wind = { bad: 'valley' }; }
  const R = checkRows(Q.rec, wind?.bad ? { ...set, wind: null } : set, { profileOf: o.profileOf, lines: F, layout: lay }), doubt = [...(roof && set.snow > 0 && F.theta > 0.5 ? ['snow-uneven'] : []), ...(F.odd ? ['slopes'] : []), ...R.doubt], psag = R.sag ? { ...R.sag, limit: set.sag, over: R.sag.v > R.sag.L / set.sag } : null; missing.push(...R.missing);
  if (said && !wind) wind = { qh: velocityPressure({ V: set.wind.v, z: Math.max((F.eave + F.high) / 2, 1), exposure: set.wind.exp, Kzt: set.wind.kzt }) };
  const rows = R.rows, over = rows.some((r) => r.status === 'over') || psag?.over, half = !rows.length || rows.some((r) => r.status === 'open') || missing.length || doubt.length, utils = rows.map((r) => r.util).filter((v) => v !== null);
  return { ok: true, alone: true, status: over ? 'over' : half ? 'open' : 'ok', rows, missing, none, doubt, open: [...(rows.length ? ['rods'] : ['norows']), ...R.open, 'under'], util: utils.length ? Math.max(...utils) : null, psag, wind, lines: F, layout: lay, as: Q.rec };
}
export async function proposePurlins(rec, set, { profileOf, stand, cold = [], fits = () => true, tick }) {
  const o = { profileOf, stand }, res = checkPurlins(rec, set, o), weak = res.ok ? ['purlin', 'girt'].filter((k) => res.rows.some((r) => r.role === k && r.status === 'over') || (k === 'purlin' && res.psag?.over)) : []; if (!weak.length) return { rec, res, stuck: [], changes: [] };
  const q = await proposeRows(res.as, res.wind?.bad ? { ...set, wind: null } : set, { profileOf, lines: res.lines, layout: res.layout }, { roles: weak, limit: set.sag, names: cold, fits: (r) => fits({ ...rec, purlin: r.purlin, girt: r.girt }), tick }), now = { ...rec, ...q.to };
  return { rec: now, res: checkPurlins(now, set, o), stuck: q.stuck, changes: Object.entries(q.to).map(([role, to]) => ({ role, from: rec[role], to })) };
}
const kept = new Map();
export function purlinsState(rec, o) {
  if (!rec.check) return null; const key = JSON.stringify([rec, o.stand, ['purlin', 'girt'].map((k) => { const p = o.profileOf(rec[k]); return p && [p.name, p.kind, p.d, p.bf, p.c, p.t]; })]);
  if (!kept.has(key)) { if (kept.size > 20) kept.clear(); const r = checkPurlins(rec, rec.check, o); kept.set(key, r.ok ? { status: r.status, util: r.util } : { status: 'none', why: r.why }); }
  return kept.get(key);
}
