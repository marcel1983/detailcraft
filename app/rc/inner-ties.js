/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — codes only */
/**
 * inner-ties.js — the ties of the bars between the corners of a column or a pedestal: what is stored of them. No DOM. (Where they lie and their bars: not made yet for columns; a pedestal has the
 * crossties of foot-more.js.)
 *
 *   ties.inner = { k: 'rule' | 'each' | 'list' | 'hoops', w?: [i], d?: [i], ends?: 135 }       absent: none in a column; in a pedestal what `cross` says
 *     rule: every other bar, or each where they stand far apart · each: all of them · list: crossties at the bars given · hoops: a further closed tie round the bars given
 *     w, d: numbers of the bars of a side along the width and along the depth, counted from one corner bar (0): 1 to the last but one; only with list and hoops
 *     ends: 135: a crosstie has that hook at both ends
 *   innerDropped: n     how many of them could not be kept (the bar is not there any more, or it could not be read), until somebody chooses again
 *
 *   cleanInner(raw, nw, nd, had = 0) → { inner: record | null, dropped }     untrusted input; dropped: with those that were lost before (had)
 *   flipInner(inner, nw, nd, w, d) → the same ties counted from the other end of the width (w) and of the depth (d)
 */
const KINDS = Object.freeze(['rule', 'each', 'list', 'hoops']);

export function cleanInner(raw, nw, nd, had = 0) {
  let lost = Number.isInteger(had) && had > 0 ? had : 0;
  const said = (inner) => ({ inner, dropped: Math.min(99, lost) });
  if (raw === undefined || raw === null) return said(null);
  if (typeof raw !== 'object' || !KINDS.includes(raw.k)) { lost++; return said(null); }
  const out = { k: raw.k };
  if (raw.k === 'list' || raw.k === 'hoops') for (const [key, n] of [['w', nw], ['d', nd]]) {
    const v = raw[key]; if (v !== undefined && v !== null && !Array.isArray(v)) lost++;
    const l = [...new Set((Array.isArray(v) ? v : []).slice(0, 200))], good = l.filter((i) => Number.isInteger(i) && i >= 1 && i <= n - 2);
    lost += l.length - good.length; out[key] = good.sort((a, b) => a - b);
  }
  if (raw.ends === 135) out.ends = 135; else if (raw.ends !== undefined && raw.ends !== null) lost++;
  return said(out);
}

export function flipInner(inner, nw, nd, w, d) {
  if (!inner || (!inner.w && !inner.d)) return inner;
  const turn = (l, n, on) => (on ? l.map((i) => n - 1 - i).sort((a, b) => a - b) : l);
  return { ...inner, w: turn(inner.w || [], nw, w), d: turn(inner.d || [], nd, d) };
}
