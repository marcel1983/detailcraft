/* SPDX-License-Identifier: Apache-2.0 */
/**
 * conn-design.js — what a person gives for the strength check of a connection (`c.design`), read as strictly as a file. No DOM.
 *
 *   { method: 'LRFD'|'ASD', cases: [{ name, V, N, M, H, Mz, T, braces: { <brace id>: N }, src }], thread: 'N'|'X', slip: { class: 'A'|'B', ns }, fexx, deform, weldMethod: 'elastic'|'ic', boltMethod: 'ic'|'elastic', fc, a2, pr,
 *     seis: { frame: 'smf'|'imf', lc, vg, lb, slab }, anc: { … } the concrete round its anchors (anchor/rec.js) }
 *
 * Every field may be missing: the check then says what it takes. Forces in kN and kN·m, N under 0 in compression; fexx and fc (the concrete under a base plate) in MPa, a2 (the
 * concrete's area that spreads the load, AISC 360-22 J8) in mm²; pr, the greatest axial force in the column at a moment connection, in kN. src { h, m }: a case taken from a solved
 * frame says which frame (aisc/stale.js) and which method's combinations; a typed one has none. A connection
 * without any of them has no `design`, and a model without any is written as before.
 */
import { cleanAnc, ancTemplate } from './anchor/rec.js';

const MAX_CASES = 50, MOST = 1e6;
const text = (s, max) => String(s ?? '').replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, max);
const num = (v) => { const n = v === null || v === '' || typeof v === 'object' ? NaN : Number(v); return Number.isFinite(n) && Math.abs(n) <= MOST ? n + 0 : null; };
const FORCES = ['V', 'N', 'M', 'H', 'Mz', 'T'];   // Mz (about the weak axis) and T (twist) come from a solved frame only: no kind is checked for them, and a check says so

/** The force of each brace of a gusset with several (kind 'bracing'), kN, tension positive. */
const perBrace = (o) => { const l = o && typeof o === 'object' && !Array.isArray(o) ? Object.entries(o).filter(([k]) => /^[A-Za-z][\w-]{0,39}$/.test(k)).slice(0, 12).map(([k, v]) => [k, num(v)]).filter(([, v]) => v !== null) : []; return l.length ? { braces: Object.fromEntries(l) } : {}; };
const source = (s) => (s && typeof s === 'object' && /^[0-9a-f]{8}$/.test(s.h) && (s.m === 'LRFD' || s.m === 'ASD') ? { src: { h: s.h, m: s.m } } : {});

/** The check data (untrusted), or null when there is none. Reading what it gives back gives the same. */
export function cleanDesign(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const out = {};
  if (raw.method === 'LRFD' || raw.method === 'ASD') out.method = raw.method;
  if (Array.isArray(raw.cases)) {
    const cases = raw.cases.slice(0, MAX_CASES).filter((x) => x && typeof x === 'object').map((x) => ({ name: text(x.name, 40), ...Object.fromEntries(FORCES.map((k) => [k, num(x[k])]).filter(([, v]) => v !== null)), ...perBrace(x.braces), ...source(x.src) })).filter((x) => x.braces || FORCES.some((k) => k in x));
    if (cases.length) out.cases = cases;
  }
  if (raw.thread === 'N' || raw.thread === 'X') out.thread = raw.thread;
  if (raw.slip && (raw.slip.class === 'A' || raw.slip.class === 'B')) out.slip = { class: raw.slip.class, ns: Number(raw.slip.ns) === 2 ? 2 : 1 };
  const f = num(raw.fexx);
  if (f > 0 && f <= 2000) out.fexx = f;
  if (typeof raw.deform === 'boolean') out.deform = raw.deform;
  for (const k of ['weldMethod', 'boltMethod']) if (raw[k] === 'elastic' || raw[k] === 'ic') out[k] = raw[k];
  const fc = num(raw.fc), a2 = typeof raw.a2 === 'object' ? NaN : Number(raw.a2);
  if (fc > 0 && fc <= 200) out.fc = fc;
  if (a2 > 0 && a2 <= 1e9) out.a2 = a2;
  const pr = num(raw.pr); if (pr !== null && pr >= 0) out.pr = pr;
  const seis = cleanSeis(raw.seis); if (seis) out.seis = seis;
  const anc = cleanAnc(raw.anc); if (anc) out.anc = anc;
  return Object.keys(out).length ? out : null;
}
/** What the check of a prequalified moment connection asks (aisc/seismic.js): the frame, the clear span and the greatest space between lateral braces (mm), the shear of the loads between the hinges (kN), is there a slab with studs. */
function cleanSeis(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const out = {}, lc = num(raw.lc), vg = num(raw.vg), lb = num(raw.lb);
  if (raw.frame === 'smf' || raw.frame === 'imf') out.frame = raw.frame;
  if (lc > 0 && lc <= 1e5) out.lc = lc; if (vg !== null && vg >= 0 && vg <= 1e5) out.vg = vg; if (lb > 0 && lb <= 1e5) out.lb = lb;
  if (typeof raw.slab === 'boolean') out.slab = raw.slab;
  return Object.keys(out).length ? out : null;
}
/** What a template keeps of it: how it is checked, not the forces of one joint. */
export function designTemplate(design) { const { cases, seis, anc, ...rest } = design, frame = seis?.frame ? { seis: { frame: seis.frame } } : {}, out = { ...rest, ...frame, ...(anc ? { anc: ancTemplate(anc) } : {}) }; return Object.keys(out).length ? out : null; }
