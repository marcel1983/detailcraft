/* SPDX-License-Identifier: Apache-2.0 */
/**
 * conn-design.js — what a person gives for the strength check of a connection (`c.design`), read as strictly as a file. No DOM, no import.
 *
 *   { method: 'LRFD'|'ASD', cases: [{ name, V, N, M, H }], thread: 'N'|'X', slip: { class: 'A'|'B', ns }, fexx, deform, weldMethod: 'elastic'|'ic' }
 *
 * Every field may be missing: the check then says what it takes. Forces in kN and kN·m, N under 0 in compression; fexx in MPa. A connection
 * without any of them has no `design`, and a model without any is written as before.
 */
const MAX_CASES = 50, MOST = 1e6;
const text = (s, max) => String(s ?? '').replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, max);
const num = (v) => { const n = v === null || v === '' || typeof v === 'object' ? NaN : Number(v); return Number.isFinite(n) && Math.abs(n) <= MOST ? n + 0 : null; };
const FORCES = ['V', 'N', 'M', 'H'];

/** The check data (untrusted), or null when there is none. Reading what it gives back gives the same. */
export function cleanDesign(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const out = {};
  if (raw.method === 'LRFD' || raw.method === 'ASD') out.method = raw.method;
  if (Array.isArray(raw.cases)) {
    const cases = raw.cases.slice(0, MAX_CASES).filter((x) => x && typeof x === 'object').map((x) => ({ name: text(x.name, 40), ...Object.fromEntries(FORCES.map((k) => [k, num(x[k])]).filter(([, v]) => v !== null)) })).filter((x) => FORCES.some((k) => k in x));
    if (cases.length) out.cases = cases;
  }
  if (raw.thread === 'N' || raw.thread === 'X') out.thread = raw.thread;
  if (raw.slip && (raw.slip.class === 'A' || raw.slip.class === 'B')) out.slip = { class: raw.slip.class, ns: Number(raw.slip.ns) === 2 ? 2 : 1 };
  const f = num(raw.fexx);
  if (f > 0 && f <= 2000) out.fexx = f;
  if (typeof raw.deform === 'boolean') out.deform = raw.deform;
  if (raw.weldMethod === 'elastic' || raw.weldMethod === 'ic') out.weldMethod = raw.weldMethod;
  return Object.keys(out).length ? out : null;
}
/** What a template keeps of it: how it is checked, not the forces of one joint. */
export function designTemplate(design) { const { cases, ...rest } = design; return Object.keys(rest).length ? rest : null; }
