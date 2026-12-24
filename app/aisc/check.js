/* SPDX-License-Identifier: Apache-2.0 */
/**
 * aisc/check.js — a connection checked to ANSI/AISC 360-22: any kind, its cases of forces, one answer. No DOM.
 *
 *   checkJoint(state, conn, built, force, { method, D }) → { rows, summary, assume: [[key, vars]], method, force, kind }      force { V, N, M, H } in kN and kN·m
 *   checkCases(state, conn, built, cases, { version }) → { method, cases: [{ name, …checkJoint }], worst, rows, summary, assume }      cases [{ name, V, N, M, H }]: the worst.
 *                                                       seen: see describe.js; version: the model's, so that its frame is not made again when only the panel is drawn
 *       ratio of every limit state over all of them, with the case it is of. No case: a row that says so
 *   modelHash(state, conn) → 8 hexadecimal figures of everything the check reads: another hash, another model
 *
 * The answer is never "OK" when anything is left out: summary.status is 'fail' (a ratio over 1), 'not-checked' (something is not checked) or 'ok' (every row is, and none is over).
 * Whatever the kind, these are looked at here and make a "not checked" row: a problem the model lists on the connection, a bolt that misses a part, is too short or has a hole
 * that is not whole, bolts no recipe counted, bolts shared with another connection, a case without a force, and forces of a frame that has changed since.
 */
import { describe } from './describe.js';
import { context, boltFit, idle } from './joints.js';
import { checkOf } from './kinds.js';
import './kinds-more.js';
import './kinds-welded.js';
import './kinds-embed.js';
import './kinds-ep.js';
import './kinds-miter.js';
import './kinds-tube.js';
import { seismicCheck } from './seismic.js';
import { summary } from './strength.js';
import { tightened, holeRules } from './holes.js';
import { cutsNear } from './cut-near.js';
import { membersOf, kindAsk } from '../conn-kinds.js';
import { frameNow, textHash } from './stale.js';

export function checkJoint(state, conn, built, force, { method = null, D = null } = {}) {
  force ||= {};
  const how = method || conn.design?.method || 'LRFD', d = D || describe(state, conn, built), C = context(d, { method: how, force }), fn = checkOf(conn.type, conn); tightened(C);
  for (const text of d.bad) C.R.open('joint', 'joint', '', 'problem', { text });
  if (d.asides.length) C.say('aside', { text: d.asides.join(' ') });
  // a gusset welded to the same beam and column, or to the same base plate: part of its braces' force goes through this joint, and nobody has typed it here
  const gusset = conn.braces ? null : state.connections.find((o) => o.braces?.length && (o.layout === 'corner' ? !!conn.beam && o.beam === conn.beam && o.column === conn.column : o.layout === 'base' && !conn.beam && conn.column === o.column));
  if (gusset) C.say('brace-here', { id: gusset.id });
  if (d.preferred.length) C.say('preferred', { text: d.preferred.join(' ') });
  if (idle(force)) C.R.open('joint', 'joint', '', 'no-force');
  if (!fn) C.R.open('joint', 'joint', '', 'kind');
  else if (!d.parts.size || ![...d.parts.values()].some((p) => p.own) && !d.welds.some((w) => !w.hand)) C.R.open('joint', 'joint', '', 'not-built');
  else {
    fn(C, d); boltFit(C, d); holeRules(C, d);
    // welds put in by hand on the connection's plates are not in the recipes
    if (d.welds.some((w) => w.hand)) C.R.open('weld', 'weld-hand', 'J2-4', 'hand-weld');
    for (const q of cutsNear(d)) C.R.open('joint', 'joint', '', 'cut-near', { text: q.name });
    if ([...d.parts.values()].some((p) => p.formed)) C.R.open('joint', 'joint', '', 'formed');
    for (const k of ['Mz', 'T']) if (Math.abs(force?.[k] || 0) > 1e-3) C.R.open('force' + k, 'joint', '', 'force-' + k.toLowerCase());   // no kind takes them
    if (!idle(force) && !C.R.rows.some((r) => r.status === 'not-checked' || (r.Rn !== null && r.required > 0))) C.R.open('joint', 'joint', '', 'not-coded');   // sizes alone answer no force
  }
  // the same limit state at the same place from two groups (the two sides of a splice): the worse one
  const rows = [], at = new Map(); for (const r of C.R.rows) { const k = r.status === 'not-checked' ? null : r.id + '|' + r.place; if (k && at.has(k)) { const i = at.get(k); if (r.ratio > rows[i].ratio) rows[i] = r; } else { if (k) at.set(k, rows.length); rows.push(r); } }
  return { rows, summary: summary(rows), assume: [...C.assume], method: how, force, kind: conn.type, ...(C.anchor ? { anchor: C.anchor } : {}) };
}

export function checkCases(state, conn, built, cases, { method = null, version = null, seen = null } = {}) {
  const how = method || conn.design?.method || 'LRFD', D = describe(state, conn, built, { seen });
  if (!cases?.length) cases = kindAsk(conn, 'cases', conn) || [];
  const seis = seismicCheck(state, conn, built, D);   // a prequalified connection's own rows, which need no case
  if (!cases?.length) { const C = context(D, { method: how }); C.R.open('joint', 'joint', '', seis ? 'no-case-seis' : 'no-case'); const rows = [...C.R.rows, ...(seis?.rows || [])]; return { method: how, cases: [], worst: null, rows, summary: summary(rows), assume: seis?.assume || [], ...(seis ? { seis: true } : {}) }; }
  const took = cases.filter((c) => c.src), old = took.length > 0 && ((h) => took.some((c) => c.src.h !== h))(frameNow(state, version)), other = took.find((c) => c.src.m !== how);
  const all = cases.map((c) => ({ name: c.name || '', ...checkJoint(state, conn, built, c, { method: how, D }) })), rows = [], at = new Map(), assume = new Map();
  { const R = context(D, { method: how }).R; if (old) R.open('forces', 'joint', '', 'forces-old'); if (other) R.open('forces', 'joint', '', 'forces-method', { from: other.src.m, to: how }); rows.push(...R.rows); }
  for (const [i, r] of all.entries()) {
    for (const [k, v] of r.assume) if (!assume.has(k)) assume.set(k, v);
    for (const row of r.rows) { const k = row.id + '|' + row.place + '|' + (row.status === 'not-checked' ? row.why + (row.vars.text || '') : ''), had = at.get(k), one = { ...row, case: i, caseName: r.name }; if (had === undefined) { at.set(k, rows.length); rows.push(one); } else if (row.ratio > rows[had].ratio) rows[had] = one; }
  }
  if (seis) { for (const [k, v] of seis.assume) if (!assume.has(k)) assume.set(k, v); rows.push(...seis.rows.filter((q) => q.status !== 'not-checked' || !at.has(q.id + '|' + q.place + '|' + q.why + (q.vars.text || '')))); }
  const s = summary(rows), an = all.reduce((w, r) => (r.anchor && (!w || (r.anchor.top || 0) > (w.top || 0)) ? { ...r.anchor, caseName: r.name } : w), null);   // the sketch of the case the concrete likes least
  return { ...(an ? { anchor: an } : {}), ...(seis ? { seis: true } : {}), method: how, cases: all, worst: s.governing ? s.governing.case : null, rows, summary: s, assume: [...assume] };
}

/** Of the connection, its members and their sections, the holes and cuts they have; and of the whole frame, when the forces are from one. */
export function modelHash(state, conn) {
  const ids = new Set(membersOf(conn)), names = new Set(), members = state.members.filter((m) => ids.has(m.id)); for (const m of members) names.add(m.profile);
  return textHash([conn, members, (state.profiles || []).filter((p) => names.has(p.name)), (state.connections || []).filter((c) => c !== conn && membersOf(c).some((id) => ids.has(id))), (state.welds || []).filter((w) => w.on.some((id) => id.startsWith(conn.id + '.'))), ...((conn.design?.cases || []).some((c) => c.src) ? [frameNow(state)] : [])]);
}
