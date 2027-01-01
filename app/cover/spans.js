/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — geometry only */
/**
 * cover/spans.js — stretches along a line, as [[from, to]] in their order: what of it a ring covers, two lists joined, what both have, and what one leaves of the other. Pure. Millimetres.
 */
const E = 1e-6;
/** Where the line y = c goes through a ring of [x, y]. */
export function spansOf(ring, c) {
  const X = []; ring.forEach((p, i) => { const q = ring[(i + 1) % ring.length]; if (p[1] > c !== q[1] > c) X.push(p[0] + (q[0] - p[0]) * (c - p[1]) / (q[1] - p[1])); }); X.sort((a, b) => a - b);
  const out = []; for (let i = 1; i < X.length; i += 2) out.push([X[i - 1], X[i]]); return out;
}
export function joinSpans(list, gap = 0) { const out = []; for (const [a, b] of [...list].sort((p, q) => p[0] - q[0])) { const l = out.at(-1); if (l && a <= l[1] + gap) l[1] = Math.max(l[1], b); else out.push([a, b]); } return out; }
export const both = (A, B) => A.flatMap(([a, b]) => B.map(([c, d]) => [Math.max(a, c), Math.min(b, d)])).filter(([a, b]) => b - a > E).sort((p, q) => p[0] - q[0]);
export const lessSpans = (A, B) => B.reduce((L, [c, d]) => L.flatMap(([a, b]) => [[a, Math.min(b, c)], [Math.max(a, d), b]].filter(([p, q]) => q - p > E)), A);
export const long = (A) => A.reduce((n, [a, b]) => n + b - a, 0);
export const has = (A, x, by = 0) => A.some(([a, b]) => x >= a + by - E && x <= b - by + E);
