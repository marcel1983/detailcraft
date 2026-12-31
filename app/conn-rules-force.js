/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file: codes only; the words are in the language file (rules.*) */
/**
 * conn-rules-force.js: the forces the rules for the connections (conn-rules-plan.js) know at each end of a member, and the strength of a template with them. No DOM.
 *
 *   forceSource(state, solved, given) → { at(member id, 'start' | 'end'), forcesFor(row), strength(state, row, built, forces), waits }
 *     solved   { frame, sol } of the analysis of the model as it is now (solvedNow), or null           given   a function in place of at(), for who has the forces from somewhere else
 *     at       { V, N, M, from, asd? } kN, kN·m: what the engineer gave at that end (end-force.js), else the greatest of each over the strength combinations; null when nothing is known there
 *     forcesFor what the check of a connection needs: { from, cases, method?, why? }, or null when no force is known at its place. The same text of it, the same forces
 *     strength { status: 'ok' | 'fail' | 'unchecked', method, from, ratio?, why? }      by the check the connection's bolts and steels ask for: AISC 360 (aisc/check.js) or EN 1993-1-8 (joint-check.js).
 *              'ok' only when every row of that check was worked out and none is over 1
 *     waits    the project has an analysis, and it has not been run for the model as it is: what it would say is not known
 *   needsForce(rule), needForces(rules)      does a rule ask for forces: a condition on them, or the strength check
 *   solvedNow(result, model) → { frame, sol } or null      the result of the Analysis tab when it is still that of the model: with another version of it, when its frame is the same
 */
import { reactAt } from './end-force.js';
import { endsOf } from './conn-kinds.js';
import { connCode } from './bolt-code.js';
import { frame as axesOf, mul } from './geom.js';
import { frameOf, ANALYSIS_DEFAULTS } from './analysis.js';
import { leftIn } from './analysis-left.js';
import { checkCases } from './aisc/check.js';
import { idle } from './aisc/joints.js';
import { combosFor, forcesAt, placeOf, stopFor } from './aisc/solved.js';
import { endOf, endForces, worstEn } from './joint-check.js';
import { membersOf, kindHas } from './conn-kinds.js';
import { t } from './i18n.js';

const ASKS = ['force', 'V', 'N', 'M'];
export const asksForce = (r) => ASKS.some((k) => r.when?.[k] !== undefined);
export const needsForce = (r) => !r.off && (!!r.strong || asksForce(r));
export const needForces = (rules) => (rules || []).some(needsForce);

let kept = {};
export function solvedNow(r, model) {
  if (!r || r.error || !r.sol?.ok || !r.frame) return null; if (r.version === model.version) return r;
  if (kept.r !== r || kept.model !== model || kept.version !== model.version) { let same = false; try { same = JSON.stringify(frameOf(model.state, model.state.analysis || ANALYSIS_DEFAULTS(t)).model) === JSON.stringify(r.frame.model); } catch { /* no frame can be made of it now */ } kept = { r, model, version: model.version, same }; }
  return kept.same ? r : null;
}

/** The directions of a member's end, as aisc/kinds.js endOfMember has them. */
const dirs = (m, end) => { const f = axesOf(m.start, m.end, m.rotation || 0); return { away: end === 'end' ? mul(f.x, -1) : f.x, up: f.v, u: f.u }; };
const tidy = (f) => Object.fromEntries(Object.entries(f).filter(([k, v]) => v !== 0 || k === 'V'));

export function forceSource(state, solved = null, given = null) {
  const by = new Map(state.members.map((m) => [m.id, m])), seen = new Map(), combos = new Map();
  const listOf = (method) => { let l = combos.get(method); if (!l) combos.set(method, l = combosFor(solved.frame, solved.sol, method)); return l; };
  const strengthCombos = () => { let l = combos.get('EN'); if (!l) { const { frame: f, sol } = solved; combos.set('EN', l = f.model.stop ? [] : f.model.combos.filter((c) => c.limit === 'strength' && sol.results['combo:' + c.id])); } return l; };
  const inFrame = (id) => !!solved?.frame.parts.get(id)?.length && !leftIn(solved.frame, [id]);
  function fromFrame(id, end) {
    if (!inFrame(id)) return null; const d = dirs(by.get(id), end), out = { V: 0, N: 0, M: 0 }; let list = strengthCombos(); if (!list.length) list = listOf('ASD');
    for (const cb of list) { const f = forcesAt(solved.frame, solved.sol, cb, [id, end], d); if (f) for (const k of ['V', 'N', 'M']) if (Math.abs(f[k]) > Math.abs(out[k])) out[k] = f[k]; }
    return idle(out) ? null : { ...out, from: 'solved' };
  }
  function at(id, end) {
    const m = by.get(id); if (!m || !end) return null; const k = id + ':' + end; let f = seen.get(k); if (f !== undefined) return f;
    if (given) { const q = given(id, end); f = q ? { from: 'typed', ...q } : null; } else { const q = reactAt(m, end); f = q ? { ...q, from: 'typed', ...(m.react.asd ? { asd: true } : {}) } : solved ? fromFrame(id, end) : null; }
    seen.set(k, f); return f;
  }
  const typed = (e) => { const f = e && at(...e); return f?.from === 'typed' ? f : null; };

  function forcesFor(row) {
    const how = row.design?.method || null, en = connCode(state, row) === 'en';
    const settled = (l, cases) => { const asd = l.map((f) => !!f.asd), method = en ? 'EN' : how || (asd[0] ? 'ASD' : 'LRFD'), no = asd.some((v) => v !== (method === 'ASD')); return { from: 'typed', method, cases, ...(no ? { why: { code: 'method', from: asd[0] ? 'ASD' : 'LRFD', to: method } } : {}) }; };
    if (row.braces?.length) {
      const l = row.braces.map((b) => [b.id, typed([b.id, b.end])]), has = l.filter(([, f]) => f);
      if (has.length) return { ...settled(has.map(([, f]) => f), [{ braces: Object.fromEntries(l.map(([id, f]) => [id, f?.N || 0])) }]), ...(has.length < l.length ? { why: { code: 'brace', id: l.find(([, f]) => !f)[0] } } : {}) };
    } else {
      const p = placeOf(state, row), pair = row.type === 'splice' || row.type === 'ownpair' ? endsOf(row) : [], ends = [p, ...pair.filter(([id, e]) => !(p && p[0] === id && p[1] === e))], l = ends.map(typed).filter(Boolean);   // two in one line: what is given at either of them
      if (l.length) return settled(l, l.map(({ V, N, M }) => tidy({ V, N, M })));
    }
    if (!solved || !membersOf(row).filter(Boolean).every((id) => !by.has(id) || !leftIn(solved.frame, [id]))) return null;
    if (en) { const e = endOf(state, solved.frame, row); if (!e) return null; const l = strengthCombos().map((cb) => endForces(solved.sol, cb.id, e)).filter(Boolean); return !l.length ? { from: 'solved', method: 'EN', cases: [], why: { code: 'no-combos' } } : l.every((f) => Math.abs(f.VEd) + Math.abs(f.NEd) + Math.abs(f.MEd) < 1e-3) ? null : { from: 'solved', method: 'EN', cases: l }; }
    const method = how || 'LRFD', p = placeOf(state, row), ends = row.braces?.length ? row.braces.map((b) => [b.id, b.end]) : p ? [p] : []; if (!ends.length || !ends.every(([id]) => by.has(id) && inFrame(id))) return null;
    const list = listOf(method); if (!list.length) return { from: 'solved', method, cases: [], why: { code: stopFor(solved.frame, method)?.code || 'no-combos' } };
    const cases = new Map(); for (const cb of list) { const l = ends.map((e) => forcesAt(solved.frame, solved.sol, cb, e, dirs(by.get(e[0]), e[1]))); if (!l.every(Boolean)) continue; const f = row.braces?.length ? { braces: Object.fromEntries(ends.map(([id], i) => [id, l[i].N])) } : tidy(l[0]); if (!idle(f)) cases.set(JSON.stringify(f), f); }
    return cases.size ? { from: 'solved', method, cases: [...cases.values()] } : null;
  }

  function strength(st, row, built, F) {
    const say = (status, more) => ({ status, method: F.method, from: F.from, ...more }), open = (why) => say('unchecked', { why: { code: 'unchecked', vars: why } });
    if (F.why) return open({ c: 'force', ...F.why, method: F.method });
    if (F.method === 'EN') {
      if (!kindHas(row, 'en')) return open({ c: 'en', kind: 'note', key: 'notchecked.type' });
      if (F.from === 'typed') { const no = ['V', 'M'].find((k) => F.cases.some((f) => Math.abs(f[k] || 0) > 0.05) && (row.type === 'gusset' || (k === 'M' && row.type === 'sheartab'))); if (no) return open({ c: 'aisc', id: 'joint', place: 'joint', why: 'force-' + no.toLowerCase() }); }   // this kind is not checked for it, and it must not be passed over
      const w = worstEn(st, row, built, F.from === 'typed' ? F.cases.map((f) => ({ F: { VEd: Math.abs(f.V || 0), NEd: f.N || 0, MEd: Math.abs(f.M || 0) } })) : F.cases.map((f) => ({ F: f }))), r = w?.r;
      if (!r?.checked) return open({ c: 'en', ...(r?.needsEN ? { kind: 'why', key: r.why } : r?.skip === 'geometry' ? { kind: 'geo', key: r.why } : { kind: 'note', key: r?.notes.find((n) => /^notChecked/.test(n)) || 'notchecked.type' }) });
      const g = { c: 'en', ls: r.governing.id, pct: Math.round(w.u * 100) }; return w.u > 1 ? say('fail', { ratio: w.u, why: { code: 'weak', vars: g } }) : say('ok', { ratio: w.u, by: g });
    }
    const s = checkCases(st, row, built, F.cases, { method: F.method }), g = s.summary.governing, by = g && { c: 'aisc', ls: g.id, place: g.place, pct: Number.isFinite(g.ratio) ? Math.round(g.ratio * 100) : null };
    if (s.summary.status === 'fail') return say('fail', { ratio: g.ratio, why: { code: 'weak', vars: by } }); if (s.summary.status === 'ok') return say('ok', { ratio: g?.ratio ?? 0, by });
    const o = s.rows.find((r) => r.status === 'not-checked'); return open({ c: 'aisc', id: o?.id || 'joint', place: o?.place || 'joint', why: o?.why || 'not-coded', vars: o?.vars || {}, more: Math.max(0, s.summary.open - 1) });
  }
  return { at, forcesFor, strength, waits: !solved && !given && !!state.analysis?.combos?.length };
}