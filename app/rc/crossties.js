/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — codes only */
/**
 * crossties.js — which bars between the corners of a column the design code wants held, and the crossties of a 0.17 project read as today's (inner-ties.js). No DOM. mm.
 *
 *   innerOfCrossTies(x) → what stands in ties.inner for it, not cleaned yet     x: a 0.17 column's crossTies, { mode: 'auto' } | { mode: 'hand', w, d } | null
 *   crossTiesNeeded(n, s, db, code) → [i]     the bars of a side to hold: n bars, s between centres
 *   farFromHeld(n, s, held) → { free: [i], far }     EN 1992-1-1 9.5.3 (6): the bars more than 150 mm from a held one, between centres (the stricter reading), and the farthest
 */
export function innerOfCrossTies(x) {
  if (x === undefined || x === null) return null;
  const list = (l) => (Array.isArray(l) ? l.map(Number) : l);
  return x.mode === 'auto' ? { k: 'rule' } : x.mode === 'hand' ? { k: 'list', w: list(x.w), d: list(x.d) } : {};
}

/** ACI 318-19 25.7.2.3: every other bar, or each where they stand more than 150 mm clear. EN 1992-1-1 9.5.3 (6): the fewest, evenly, that leave none more than 150 mm from a held one. */
export function crossTiesNeeded(n, s, db, code) {
  if (code !== 'ec2') return Array.from({ length: Math.max(0, n - 2) }, (_, i) => i + 1).filter((i) => s - db > 150 + 1e-6 || i % 2 === 0);
  const k = Math.floor(150 / s + 1e-9), m = Math.ceil((n - 1) / (2 * k + 1) - 1e-9);
  return Array.from({ length: Math.max(0, m - 1) }, (_, j) => Math.round((j + 1) * (n - 1) / m));
}

export function farFromHeld(n, s, held) {
  const at = [0, ...held, n - 1], free = []; let far = 0;
  for (let i = 1; i < n - 1; i++) { const mm = Math.min(...at.map((j) => Math.abs(i - j))) * s; if (mm > 150 + 1e-6) { free.push(i); far = Math.max(far, mm); } }
  return { free, far };
}
