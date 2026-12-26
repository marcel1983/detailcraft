/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — no words here */
/**
 * cons-rays.js — where a straight line first goes into the steel of a solid (clash.js), however thin the steel is: worked out from its faces, not by looking every so many mm. No DOM. mm.
 *
 *   linesMeet(here, lines, dir, L) → { q, s } | null     the first solid that any of the lines goes into, and after how many mm. here: solids; lines: the points they start from; dir: their unit
 *                                                        vector. Only steel that begins after the start and at least CLEAR before the length L is over: what holds the start itself is the bolt's own
 *
 * The line is cut where it passes a side of the section, an end or a cope's end; each stretch between two of them is all in or all out, so its middle says which (depthIn); how deep it goes is looked at there and half way to each side. Less than DEEP inside
 * is a touch. A sheet has no place that deep: there the middle must be about half the stretch deep, as it is between two faces and is not where a corner is just clipped.
 */
import { depthIn, loopsAt } from './clash.js';
import { endX } from './geom.js';

const DEEP = 0.5, CLEAR = 0.5, LEAST = 0.3, PAST = 1, dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/** Between which two lengths the line is in the solid's box; null: never. */
function inBox({ c, ax, h }, p, dir, L) {
  const d = [p[0] - c[0], p[1] - c[1], p[2] - c[2]]; let a = 0, b = L;
  for (let i = 0; i < 3; i++) {
    const s = dot(d, ax[i]), k = dot(dir, ax[i]), e = h[i] + 0.01;
    if (Math.abs(k) < 1e-9) { if (Math.abs(s) > e) return null; continue; }
    const u = (-e - s) / k, v = (e - s) / k; a = Math.max(a, Math.min(u, v)); b = Math.min(b, Math.max(u, v)); if (a > b) return null;
  }
  return [a, b];
}

function meets(q, p, dir, L) {
  if (!inBox(q.box, p, dir, L)) return null;
  const f = q.frame, d = [p[0] - f.o[0], p[1] - f.o[1], p[2] - f.o[2]], x = dot(d, f.x), u = dot(d, f.u), v = dot(d, f.v) - (q.voff || 0), kx = dot(dir, f.x), ku = dot(dir, f.u), kv = dot(dir, f.v), at = [0, L], put = (s) => { if (s > 0 && s < L) at.push(s); };
  const ends = [0, q.L, ...q.cuts.map((c) => (c.end === 'start' ? c.length : q.L - c.length))].sort((a, b) => a - b); if (Math.abs(kx) > 1e-9) for (const e of ends) put((e - x) / kx);
  if (q.ends) for (const e of ['start', 'end']) { const off = (s) => x + kx * s - endX(q.ends, e, u + ku * s, v + kv * s), a = off(0), b = off(L); if (a * b < 0) put(L * a / (a - b)); }
  if (Math.abs(ku) > 1e-9 || Math.abs(kv) > 1e-9) {
    const sections = [q.loops]; if (q.cuts.length) for (const s of [...at].sort((a, b) => a - b).map((s, i, l) => (i ? (s + l[i - 1]) / 2 : s))) sections.push(loopsAt(q, x + kx * s));
    for (const loop of sections.flat()) for (let i = 0, j = loop.length - 1; i < loop.length; j = i++) {
      const a = loop[j], b = loop[i], eu = b[0] - a[0], ev = b[1] - a[1], den = ku * ev - kv * eu; if (Math.abs(den) < 1e-12) continue;
      const wu = a[0] - u, wv = a[1] - v, k = (wu * kv - wv * ku) / den; if (k >= -1e-9 && k <= 1 + 1e-9) put((wu * ev - wv * eu) / den);
    }
  }
  at.sort((a, b) => a - b);
  const depth = (s) => depthIn(q, [p[0] + dir[0] * s, p[1] + dir[1] * s, p[2] + dir[2] * s]), deep = (a, b) => [0.5, 0.25, 0.75].some((k) => depth(a + (b - a) * k) > Math.min(DEEP, 0.45 * (b - a)));
  for (let i = 1, from = null, met = false; i < at.length; i++) {   // stretches one after the other that are all in are one: a line that only passes the end of a cope is not two
    const a = at[i - 1], b = at[i]; if (b - a < 1e-6) continue;
    if (depth((a + b) / 2) > 0) { from ??= a; met ||= b - a > LEAST && deep(a, b); if (i < at.length - 1) continue; }
    if (from === null) continue;
    const to = depth((a + b) / 2) > 0 ? b : a; if (from > 1e-6 && to - from > LEAST && (met || deep(from, to))) return from;
    from = null; met = false;
  }
  return null;
}

export function linesMeet(here, lines, dir, L) {
  let first = null;
  for (const q of here) for (const p of lines) { const s = meets(q, p, dir, L + PAST); if (s !== null && s < L - CLEAR && (!first || s < first.s - 1e-9)) first = { q, s }; }
  return first;
}
