/* SPDX-License-Identifier: Apache-2.0 */
/**
 * aisc/check.js — a connection checked to ANSI/AISC 360-22: any kind, its cases of forces, one answer. No DOM.
 *
 *   checkJoint(state, conn, built, force, { method, D }) → { rows, summary, assume: [[key, vars]], method, force, kind }      force { V, N, M, H } in kN and kN·m
 *   checkCases(state, conn, built, cases) → { method, cases: [{ name, …checkJoint }], worst, rows, summary, assume }      cases [{ name, V, N, M, H }]: the worst
 *       ratio of every limit state over all of them, with the case it is of. No case: a row that says so
 *   modelHash(state, conn) → 8 hexadecimal figures of everything the check reads: another hash, another model
 *
 * The answer is never "OK" when anything is left out: summary.status is 'fail' (a ratio over 1), 'not-checked' (something is not checked) or 'ok' (every row is, and none is over).
 */
import { describe } from './describe.js';
import { context } from './joints.js';
import { checkOf } from './kinds.js';
import { summary } from './strength.js';
import { membersOf } from '../conn-kinds.js';

export function checkJoint(state, conn, built, force, { method = null, D = null } = {}) {
  const how = method || conn.design?.method || 'LRFD', d = D || describe(state, conn, built), C = context(d, { method: how, force }), fn = checkOf(conn.type);
  if (d.bad.length) C.R.open('joint', 'joint', '', 'problem', { text: d.bad[0] });
  if (!fn) C.R.open('joint', 'joint', '', 'kind');
  else if (!d.parts.size || !built.parts.some((p) => p.conn === conn.id)) C.R.open('joint', 'joint', '', 'not-built');
  else {
    fn(C, d);
    // welds put in by hand on the connection's plates are not in the recipes
    if (d.welds.some((w) => w.hand)) C.R.open('weld', 'weld-hand', 'J2-4', 'hand-weld');
    if ([...d.parts.values()].some((p) => p.formed)) C.R.open('joint', 'joint', '', 'formed');
    for (const k of ['Mz', 'T']) if (Math.abs(force?.[k] || 0) > 1e-3) C.R.open('force' + k, 'joint', '', 'force-' + k.toLowerCase());   // no kind takes them
    if (!C.R.rows.length) C.R.open('joint', 'joint', '', 'no-force');
  }
  // the same limit state at the same place from two groups (the two sides of a splice): the worse one
  const rows = [], at = new Map(); for (const r of C.R.rows) { const k = r.status === 'not-checked' ? null : r.id + '|' + r.place; if (k && at.has(k)) { const i = at.get(k); if (r.ratio > rows[i].ratio) rows[i] = r; } else { if (k) at.set(k, rows.length); rows.push(r); } }
  return { rows, summary: summary(rows), assume: [...C.assume], method: how, force, kind: conn.type };
}

export function checkCases(state, conn, built, cases, { method = null } = {}) {
  const how = method || conn.design?.method || 'LRFD', D = describe(state, conn, built);
  if (!cases?.length) { const C = context(D, { method: how }); C.R.open('joint', 'joint', '', 'no-case'); return { method: how, cases: [], worst: null, rows: C.R.rows, summary: summary(C.R.rows), assume: [] }; }
  const all = cases.map((c) => ({ name: c.name || '', ...checkJoint(state, conn, built, c, { method: how, D }) })), rows = [], at = new Map(), assume = new Map();
  for (const [i, r] of all.entries()) {
    for (const [k, v] of r.assume) if (!assume.has(k)) assume.set(k, v);
    for (const row of r.rows) { const k = row.id + '|' + row.place + '|' + (row.status === 'not-checked' ? row.why : ''), had = at.get(k), one = { ...row, case: i, caseName: r.name }; if (had === undefined) { at.set(k, rows.length); rows.push(one); } else if (row.ratio > rows[had].ratio) rows[had] = one; }
  }
  const s = summary(rows); return { method: how, cases: all, worst: s.governing ? s.governing.case : null, rows, summary: s, assume: [...assume] };
}

/** The same content written the same way: keys in order, so that a file saved and opened again keeps its hash. */
const plain = (v) => (Array.isArray(v) ? v.map(plain) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().filter((k) => v[k] !== undefined).map((k) => [k, plain(v[k])])) : v);
/** FNV-1a, twice, over the text of what is checked: the connection, its members and their sections, the holes and cuts they have. */
export function modelHash(state, conn) {
  const ids = new Set(membersOf(conn)), names = new Set(), members = state.members.filter((m) => ids.has(m.id)); for (const m of members) names.add(m.profile);
  const text = JSON.stringify(plain([conn, members, (state.profiles || []).filter((p) => names.has(p.name)), (state.connections || []).filter((c) => c !== conn && membersOf(c).some((id) => ids.has(id))), (state.welds || []).filter((w) => w.on.some((id) => id.startsWith(conn.id + '.')))]));
  let a = 0x811c9dc5, b = 0x01000193; for (let i = 0; i < text.length; i++) { const c = text.charCodeAt(i); a = Math.imul(a ^ c, 0x01000193) >>> 0; b = Math.imul(b ^ (c + (i & 255)), 0x85ebca6b) >>> 0; }
  return ((a ^ (b >>> 7)) >>> 0).toString(16).padStart(8, '0');
}
