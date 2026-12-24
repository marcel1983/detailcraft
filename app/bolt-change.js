/* SPDX-License-Identifier: Apache-2.0 */
/**
 * bolt-change.js — the bolts of a model made before bolt-rule.js, taken to the lengths of their own standard when the user asks for it; and back, for a copy older builds read. No DOM.
 *
 *   planLengths(state, built) → { rows: [{ d, grade, from, to, n, at: [connection, stair or form ids] }], conns, stairs, forms: [{ id, bolts: [[bolt id, length]] }], n (bolts that change),
 *                                 typed (lengths typed by hand: they stay), none (bolts no standard was read for: they stay), loose (put in by hand: what they hold is not known) }
 *   applyLengths(tx, plan)      inside one model.change
 *   withoutRule(state, built) → { state, n } or null     every ruled connection by its own numbers again; n: how many bolts come out with another length than they have here
 */
import { build } from './build.js';
import { boltRow } from './bolt-size.js';
import { usesBoltStd } from './bolt-rule.js';
import { newParams, kindOfType, kindHas } from './conn-kinds.js';
import { formLengths, ruleForm } from './gen-make.js';

const by = (bolts, id) => { const m = new Map(); for (const b of bolts) if (id(b)) (m.get(id(b)) || m.set(id(b), []).get(id(b))).push(b); return m; };
const same = (a, b) => Math.abs(a - b) < 0.05;

export function planLengths(state, built) {
  const next = structuredClone(state), old = (c) => !usesBoltStd(c) && kindOfType(c.type) && Object.hasOwn(newParams(c.type), 'boltStd');
  const conns = new Set(next.connections.filter(old).map((c) => c.id)), stairs = new Set((next.stairs || []).filter((x) => x.gen && !x.boltStd).map((x) => x.id));
  for (const c of next.connections) if (conns.has(c.id)) c.params.boltStd = 1;
  for (const x of next.stairs || []) if (stairs.has(x.id)) x.boltStd = true;
  const made = conns.size || stairs.size ? build(next) : built, rows = new Map(), out = { rows: [], conns: [], stairs: [], forms: [], n: 0, typed: 0, none: 0, loose: 0 };
  const row = (b, to, at) => { const k = [b.d, b.grade, b.length, to].join('|'), r = rows.get(k) || rows.set(k, { d: b.d, grade: b.grade || '', from: b.length, to, n: 0, at: [] }).get(k); r.n++; out.n++; if (!r.at.includes(at)) r.at.push(at); };
  for (const [set, id, list] of [[conns, (b) => b.conn, out.conns], [stairs, (b) => b.stair, out.stairs]]) {
    const A = by(built.bolts, id), B = by(made.bolts, id);
    for (const k of set) {
      const a = A.get(k) || [], b = B.get(k) || []; if (!b.some((q) => q.std)) { out.none += b.filter((q) => q.kind === 'BOLT').length; continue; }
      list.push(k);
      b.forEach((q, i) => { if (q.kind !== 'BOLT') return; if (!q.std) out.none++; else if (q.typed) out.typed++; else if (a.length === b.length && !same(a[i].length, q.length)) row(a[i], q.length, k); });
    }
  }
  const inForm = new Set(), mine = new Map((state.bolts || []).map((b) => [b.id, b]));
  for (const g of state.gens || []) {
    for (const v of Object.values(g.made.b)) inForm.add(v[0]);
    if (g.boltStd) continue; const bolts = formLengths(state, g).filter(([id]) => mine.has(id)); if (!bolts.length) continue;
    out.forms.push({ id: g.id, bolts }); for (const [id, to] of bolts) if (!same(mine.get(id).length, to)) row(mine.get(id), to, g.id);
  }
  out.loose = (state.bolts || []).filter((b) => b.kind === 'BOLT' && !inForm.has(b.id)).length;
  out.rows = [...rows.values()].sort((a, b) => a.d - b.d || a.grade.localeCompare(b.grade) || a.from - b.from || a.to - b.to);
  return out;
}
export function applyLengths(tx, plan) {
  for (const id of plan.conns) tx.updateConnection(id, { boltStd: 1 });
  for (const id of plan.stairs) tx.updateStair(id, { boltStd: true });
  for (const f of plan.forms) ruleForm(tx.s, f.id, f.bolts);
}

export function withoutRule(state, built) {
  const ruled = state.connections.filter(usesBoltStd); if (!ruled.length && !(state.stairs || []).some((x) => x.boltStd) && !(state.gens || []).some((g) => g.boltStd)) return null;
  const s = structuredClone(state), of = by(built.bolts, (b) => b.conn);
  for (const c of s.connections) {
    if (!usesBoltStd(c)) continue; const p = c.params; delete p.boltStd; if (kindHas(c, 'byOwn')) continue;
    const mine = (of.get(c.id) || []).filter((b) => b.std && !b.typed && b.kind === 'BOLT' && boltRow(b.d, b.grade)); if (!mine.length) continue;
    const one = (l) => (l.length && l.every((b) => same(b.length, l[0].length) && !b.pack && !b.also) ? Math.round(l[0].length * 100) / 100 : 0), hasL = Object.hasOwn(p, 'boltL'), hasF = Object.hasOwn(p, 'fpL'), L = one(mine);
    if (L && hasL && hasF) { p.boltL = p.fpL = L; continue; }
    if (L && hasL) { p.boltL = L; continue; } if (L && hasF) { p.fpL = L; continue; }
    if (Object.hasOwn(p, 'allowance')) p.allowance = Math.ceil(Math.max(...mine.map((b) => b.length - b.grip)) * 10) / 10;
  }
  for (const x of s.stairs || []) delete x.boltStd;
  for (const g of s.gens || []) delete g.boltStd;
  const was = built.bolts, now = build(s).bolts;
  return { state: s, n: was.length === now.length ? was.filter((b, i) => !same(b.length, now[i].length)).length : 0 };
}
