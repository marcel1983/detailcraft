/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — geometry and codes only; cover-words.js words them */
/**
 * cover/from-dxf.js — the section of a sheet from a drawing somebody else made (DXF, through the program's own reader, ref-read.js) → legs (legs.js). No DOM. The file is untrusted.
 *
 *   linesIn(bytes, { unitMm, layer }) → { lines: [{ pts, layer, wide, high, long, t? }], unitMm } | { why, vars }     every line that goes on by itself, the longest first. unitMm: for a drawing that does not say its units
 *   legsIn(bytes, { unitMm, layer, pick }) → { ok, legs, t, unitMm, lines } | { why, vars }          pick: which of them; 0, the longest, when nothing is said
 *     why: 'read' the file cannot be read (vars.key: a word bg.err.*) · 'units' · 'many' · 'none' · 'branch' · 'closed' · those of legs.js
 *
 * A single line is taken as the middle of the sheet. A closed outline of an even thickness, as a section is often drawn, is taken in half: the line between its two long sides, and t is that thickness.
 * A round bend is followed as it is drawn, with corners no farther than 0.05 mm from it, so the width of the flat sheet has the true length of the bend. Dimensions and other lines of the drawing are lines too:
 * the person sees them all and picks.
 */
import { readDrawing } from '../ref-read.js';
import { RefError } from '../ref-flat.js';
import { LEGS, legsFrom, checkLegs, simplify, boxOf } from './legs.js';

export const DXF = Object.freeze({ bytes: 20e6, lines: 20000, join: 0.05, thick: 10, least: 20, shown: 40 });   // join: two ends this near are one corner, mm; least: what is shorter is no sheet
const no = (why, vars = {}) => ({ why, vars }), far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

/** Segments → lines that go on: each { pts, closed, layer } or { branch }. */
function chainsOf(segs) {
  const cell = new Map(), nodes = [], C = DXF.join, near = (p) => {   // the corner at p, a new one when there is none near
    const i = Math.round(p[0] / C), j = Math.round(p[1] / C); for (let a = i - 1; a <= i + 1; a++) for (let b = j - 1; b <= j + 1; b++) for (const n of cell.get(a + ',' + b) || []) if (far(nodes[n].p, p) <= C) return n;
    nodes.push({ p, on: [] }); const k = i + ',' + j; (cell.get(k) || cell.set(k, []).get(k)).push(nodes.length - 1); return nodes.length - 1;
  };
  const E = [], had = new Set(); for (const s of segs) { const a = near(s.a), b = near(s.b), k = a < b ? a + ',' + b : b + ',' + a; if (a === b || had.has(k)) continue; had.add(k); nodes[a].on.push(E.length); nodes[b].on.push(E.length); E.push({ a, b, layer: s.layer }); }   // a line drawn twice is one
  const used = new Uint8Array(E.length), out = [], walk = (n, e) => { const pts = [nodes[n].p]; let at = n; for (;;) { used[e] = 1; at = E[e].a === at ? E[e].b : E[e].a; pts.push(nodes[at].p); const next = nodes[at].on; if (next.length !== 2) return { pts, end: at }; const f = next[0] === e ? next[1] : next[0]; if (used[f]) return { pts, end: at }; e = f; } };
  for (const loop of [false, true]) nodes.forEach((q, n) => { if (!loop && q.on.length === 2) return; for (const e of q.on) if (!used[e]) { const { pts, end } = walk(n, e); out.push({ pts, layer: E[e].layer, closed: end === n, branch: !loop && (q.on.length > 2 || nodes[end].on.length > 2) }); } });
  return out;
}
/** Of a closed outline of even thickness, the line in the middle: { pts, t }, or null. */
function middleOf(P) {
  const n = P.length; if (n < 4 || n % 2) return null; const side = (i) => far(P[i % n], P[(i + 1) % n]);
  let best = null; for (let i = 0; i < n / 2; i++) { const s = side(i) + side(i + n / 2); if (!best || s < best.s) best = { s, i }; }   // its two ends are across from each other
  const { i } = best, t = side(i); if (t > DXF.thick || Math.abs(t - side(i + n / 2)) > Math.max(0.05, t * 0.1)) return null;
  const pts = []; for (let k = 0; k < n / 2; k++) { const a = P[(i + 1 + k) % n], b = P[(i - k + n) % n]; if (far(a, b) > 6 * t + 0.1) return null; pts.push([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]); }
  const [A, B] = [pts, pts].map((l, z) => l.slice(1).map((_, k) => { const f = (m) => (z ? P[(i - m + n) % n] : P[(i + 1 + m) % n]), a = f(k), b = f(k + 1); return Math.atan2(b[1] - a[1], b[0] - a[0]); }));   // both sides go the same way, leg by leg
  return A.every((v, k) => Math.abs(Math.sin(v - B[k])) < 0.03 && Math.cos(v - B[k]) > 0) ? { pts, t: Math.round(t * 1000) / 1000 } : null;
}

export function linesIn(bytes, { unitMm = null, layer = '' } = {}) {
  if (bytes?.length > DXF.bytes) return no('read', { key: 'big', fills: { max: DXF.bytes / 1e6 } }); let D;
  try { D = readDrawing(bytes); } catch (e) { return no('read', e instanceof RefError ? { key: e.key, fills: e.fills } : { key: 'dxf', fills: {} }); }
  const mm = unitMm > 0 && Number.isFinite(unitMm) ? unitMm : D.unitMm; if (!mm) return no('units');
  if (D.n > DXF.lines) return no('many', { max: DXF.lines });
  const segs = []; for (let i = 0; i < D.n; i++) { const [x0, y0, x1, y1] = [0, 1, 2, 3].map((k) => D.xy[i * 4 + k] * mm), l = D.layers[D.lay[i]]; if (l?.off || (layer && l?.name !== layer) || ![x0, y0, x1, y1].every((v) => Math.abs(v) < 1e8)) continue; segs.push({ a: [x0, y0], b: [x1, y1], layer: l?.name || '' }); }
  const lines = chainsOf(segs).map((c) => ({ ...c, long: c.pts.slice(1).reduce((s, p, i) => s + far(p, c.pts[i]), 0) })).filter((c) => c.long >= DXF.least).sort((a, b) => b.long - a.long).slice(0, DXF.shown).map((c) => {
    const m = c.closed ? middleOf(simplify(c.pts, 0.01).slice(0, -1)) : null, pts = m ? m.pts : c.pts, q = pts[0][0] > pts.at(-1)[0] ? [...pts].reverse() : pts, b = boxOf(q);
    return { pts: q, layer: c.layer, wide: b.wide, high: b.high, long: m ? c.long / 2 : c.long, ...(m ? { t: m.t } : c.closed ? { closed: true } : {}), ...(c.branch ? { branch: true } : {}) };
  });
  return lines.length ? { lines, unitMm: mm } : no('none');
}
export function legsIn(bytes, { pick = 0, ...o } = {}) {
  const r = linesIn(bytes, o); if (r.why) return r; const l = r.lines[pick]; if (!l) return no('none');
  if (l.closed) return no('closed'); if (l.branch) return no('branch');
  let pts = l.pts; for (const tol of [0.01, 0.05, 0.1, 0.2]) { pts = simplify(l.pts, tol); if (pts.length <= LEGS.most + 1 && pts.slice(1).every((p, i) => far(p, pts[i]) >= LEGS.min)) break; }
  const q = checkLegs(legsFrom(pts)); return q.why ? q : { ok: true, legs: q.legs, ...(l.t ? { t: l.t } : {}), unitMm: r.unitMm, lines: r.lines };
}
