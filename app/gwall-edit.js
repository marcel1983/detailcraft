/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — geometry and refusal codes only; the app words them */
/**
 * gwall-edit.js — what a person does to a generic wall (gwall.js) with the pointer: openings, its top, its ends, where it is divided. No DOM; nothing is changed here, each gives what to write.
 * The openings go by the functions of the concrete wall (rc-place.js) on the wall unrolled, so a curved one takes them as a straight one does; an opening keeps LIMITS.gap from the ends, the top and the others.
 *
 *   openingOn(w, p, { kind, w, h, sill, inPlan })   → { ok, open, pushed, patch } | { why, vars }       patch: for Tx.updateGeneric
 *   fitOn(w, o, skip)   an opening with sizes typed in; skip: its own number when it is there already   → the same
 *   dragOpenOn(w, i, part, p)   part: as in gripsOn       → the same
 *   topsOn(w, tops)   peakOn(w)   dragTopOn(w, part, p, { levels, reach })      → { ok, patch } | { why, vars }
 *   dragEndOn(w, 'a' | 'b' | 'arc', p)      an end (the radius stays) or the middle of the arc, on the clicked line       → { ok, patch } | …
 *   gripsOn(w, { plan })   → [{ gw: true, id, i?, part, p, n }]     part a, b, arc · mid, c0–c3 or l, r of opening i · t0, t1, tp
 *   wallOn(walls, p, { level, reach, hidden, beside })   the wall under a point in plan, or null; beside: the concrete wall found there, which has the point when it is as near
 *       cutOn(w, p, { lines, reach })   → { s, snapped } where it would be divided
 *   sayWhy(r, cut)   → [key, vars] of the words for a refusal; cut: of splitGeneric
 */
import { openingAt, fitOpening, dragOpening, cutAt, STEP } from './rc-place.js';
import { asPanel, flatPoint, geoOf, sOf, offOf, topOf, pointAt, badOpening, patchGeneric, checkGeneric, withEnds, arcRise, LIMITS, PEAK_OFF, STEEP } from './gwall.js';
import { topsOf } from './rc/outline.js';
import { panelFrame } from './rc/elements.js';
import { isArc } from './rc/wall-arc.js';

const step = (v) => Math.round(v / STEP) * STEP + 0, r3 = (v) => Math.round(v * 1000) / 1000 + 0;

function made(w, r, i, kind) {
  if (!r.ok) return r;
  const list = [...(w.open || [])], open = { kind, ...r.open }; if (i < 0) list.push(open); else list[i] = open;
  if (badOpening(w, [...list.filter((o) => o !== open), open]) === list.length - 1) return { why: 'overlap', vars: {} };
  return { ok: true, open, pushed: !!r.pushed, patch: { open: list } };
}
export const openingOn = (w, p, o = {}) => made(w, openingAt(asPanel(w), flatPoint(w, p), o), -1, ['door', 'window'].includes(o.kind) ? o.kind : 'hole');
export const fitOn = (w, o, skip = -1) => made(w, fitOpening(asPanel(w), o, skip), skip, o.kind || w.open?.[skip]?.kind || 'hole');
export const dragOpenOn = (w, i, part, p) => (w.open?.[i] ? made(w, dragOpening(asPanel(w), i, part, flatPoint(w, p)), i, w.open[i].kind) : { why: 'gone' });

/** What a changed wall says in the fields that were changed. */
const patchOf = (w, patch) => { const r = patchGeneric(w, patch); return r.ok ? { ok: true, patch } : r; };
export const topsOn = (w, tops) => patchOf(w, { tops });
export function peakOn(w) { const [a, b] = topsOf(w), half = geoOf(w).L / 2, most = Math.tan(STEEP * Math.PI / 180) * half - Math.abs(b - a) / 2; return topsOn(w, [a, b, r3(half), r3((a + b) / 2 + Math.min(500, Math.floor(most)))]); }
export function dragTopOn(w, part, p, { levels = [], reach = 0 } = {}) {
  const tops = [...topsOf(w)], i = { t0: 0, t1: 1, tp: 3 }[part]; if (tops[i] === undefined) return { why: 'gone' };
  const [s, , z] = flatPoint(w, p), L = geoOf(w).L;
  const to = (want, was, near) => { if (Math.abs(want - was) < 0.5) return was; const c = near.filter((q) => Math.abs(q - want) <= reach).sort((q, r) => Math.abs(q - want) - Math.abs(r - want))[0]; return c === undefined ? step(want) : r3(c); };
  tops[i] = to(z - w.z0, tops[i], [...levels.map((q) => q - w.z0), ...tops.slice(0, 2).filter((_, k) => k !== i)]);
  if (part === 'tp') tops[2] = Math.max(PEAK_OFF, Math.min(r3(L - PEAK_OFF), to(s, tops[2], [L / 2])));
  return topsOn(w, tops);
}
export function dragEndOn(w, part, p) {
  if (part === 'arc') { const q = arcRise(w.a, w.b, p); return q.ok ? patchOf(w, { rise: q.rise }) : q; }
  const r = withEnds(w, part === 'a' ? [p[0], p[1]] : w.a, part === 'b' ? [p[0], p[1]] : w.b);
  return r.ok ? { ok: true, patch: { a: r.w.a, b: r.w.b, rise: r.w.rise ?? null } } : r;
}

export function gripsOn(w, { plan = false } = {}) {
  const G = geoOf(w), out = [], flat = [0, 0, 1], put = (part, s, z, more = {}, off = 0) => out.push({ gw: true, id: w.id, ...more, part, p: pointAt(w, s, off, z), n: plan ? flat : [...G.N(s), 0] }), line = -offOf(w);
  put('a', 0, w.z0, {}, line); put('b', G.L, w.z0, {}, line); if (w.rise) put('arc', G.L / 2, w.z0, {}, line);
  for (const g of out) g.n = flat;   // the ends and the arc move level
  (w.open || []).forEach((o, i) => { const z = w.z0 + o.sill, m = z + o.h / 2, r = o.at + o.w; put('mid', o.at + o.w / 2, m, { i }); if (plan) { put('l', o.at, m, { i }); put('r', r, m, { i }); } else { put('c0', o.at, z, { i }); put('c1', r, z, { i }); put('c2', r, z + o.h, { i }); put('c3', o.at, z + o.h, { i }); } });
  if (!plan) { put('t0', 0, topOf(w, 0)); put('t1', G.L, topOf(w, G.L)); if (w.tops?.length === 4) put('tp', w.tops[2], w.z0 + w.tops[3]); }
  return out;
}

/** How far a point of the plan is outside a concrete wall; 0 in it. */
function outOf(el, p) { if (isArc(el)) { const { s, off } = sOf(el, p); return Math.hypot(Math.max(0, -s, s - geoOf(el).L), Math.max(0, Math.abs(off) - el.t / 2)); } const F = panelFrame(el), d = [p[0] - F.O[0], p[1] - F.O[1]], u = d[0] * F.eu[0] + d[1] * F.eu[1], n = d[0] * F.en[0] + d[1] * F.en[1]; return Math.hypot(Math.max(0, -u, u - F.U), Math.max(0, -n, n - F.t)); }
/** As wallAt of rc-place.js: of what the plan of a level cuts, the one that the point is in comes first, then the upper one, then the one whose middle is nearer. */
export function wallOn(walls, p, { level = 0, reach = 0, hidden = null, beside = null } = {}) {
  let best = null; if (beside) reach = Math.min(reach, outOf(beside, p) - 0.01);
  for (const w of walls || []) {
    if (!(w.z0 < level + 1500 && w.z1 > level + 1) || hidden?.('gwall:' + w.id, w)) continue;
    const { s, off } = sOf(w, p), L = geoOf(w).L, out = Math.hypot(Math.max(0, -s, s - L), Math.max(0, Math.abs(off) - w.t / 2)); if (out > reach + 1e-6 || !(topOf(w, s) > level + 1)) continue;
    const q = [out, -w.z0, Math.abs(off)], k = best ? [0, 1, 2].find((i) => Math.abs(q[i] - best.q[i]) > 1e-6) : 0; if (k !== undefined && (!best || q[k] < best.q[k])) best = { w, q };
  }
  return best && best.w;
}
/** The middle, the higher point, or where a line crosses it (only of a straight one). */
export const cutOn = (w, p, { lines = [], reach = 100 } = {}) => cutAt(asPanel(w), flatPoint(w, p), { reach, lines: w.rise ? [] : lines.map((l) => [l.a || l[0], l.b || l[1]].map((q) => flatPoint(w, q))) });

const OWN = new Set(['line', 'half', 'radius', 'inner', 'large', 'fit', 'many', 't', 'tall', 'what', 'gone', 'opening', 'far']), CUT = { short: 'cut-short', peak: 'cut-peak' };
export function sayWhy(r, cut = false) { const why = r.why === 'tops' ? 'what' : (cut && CUT[r.why]) || r.why; return [(OWN.has(why) ? 'gwall.err.' : 'rc.draw.err.') + why, r.vars || {}]; }
export { checkGeneric, LIMITS };
