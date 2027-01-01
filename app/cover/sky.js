/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — geometry and codes only; the panel words them */
/**
 * cover/sky.js — skylight sheets put evenly over a surface, and one drawn by hand put on the sheets and supports it means. Pure: no DOM. Millimetres.
 *
 *   spansIn(made) → [[a, b]]             the spans between two supports next to each other that most of its columns have, from below: span 1 is the lowest between two purlins
 *   spansFor(n, rows) → [number]         which of n spans for so many rows: spread evenly, and never the first or the last when there are three or more
 *   skyProposal(made) → { every, first, spans }        a start: every fourth sheet from the second on, one row in the middle. How much light is needed is for the person to decide
 *   skyEvenly(made, { every, first, spans }) → { open, n } | { why, vars }        open: for the record, its openings of now and n new ones behind them, a box for each. Sheets are counted from the start line, as their numbers are. Only
 *                                        whole sheets get one, and none goes where an opening is in the way or one is there already. With last, the number of the last whole sheet or 0: no whole sheet has a number that was asked for. why 'sky-many': more openings than a surface may have; then nothing is put in
 *   skyAt(made, { u, s, w, h }) → { u, s, w, h } | null        the same box from edge to edge of the sheets whose middle is in it, or of the one it is in, and from support to support. null: there are none
 */
import { linesOf, supportsAcross } from './lay.js';
import { LIMITS } from './cover-rec.js';
import { edgeOf } from './body.js';

const SAME = 3, r3 = (v) => Math.round(v * 1000) / 1000 + 0, range = (P, k) => { const v = P.map((p) => p[k]); return [Math.min(...v), Math.max(...v)]; };
const pairs = (at) => at.slice(1).map((b, i) => [at[i], b]), none = (made) => !made?.laid?.pieces.length || made.kind === 'deck' || made.rules?.one;   // a standing seam has no end laps, so there is no room for one

/** The columns as they are laid, in their order, each with the supports that go across it: { col, u0, u1, whole, at: [s] }. */
function columnsIn(made) {
  const by = new Map(), lines = linesOf(made.supports), [lo, hi] = range(edgeOf(made), 0), free = { lo, hi, left: Math.max(0, made.rules.over?.left || 0), right: Math.max(0, made.rules.over?.right || 0) };
  for (const p of made.laid.pieces) { const c = by.get(p.col); if (c) { c.u0 = Math.min(c.u0, p.u0); c.u1 = Math.max(c.u1, p.u1); c.s0 = Math.min(c.s0, p.s0); c.s1 = Math.max(c.s1, p.s1); } else by.set(p.col, { col: p.col, u0: p.u0, u1: p.u1, s0: p.s0, s1: p.s1, whole: p.kind === 'whole' }); }
  return [...by.values()].sort((a, b) => a.col - b.col).map((c) => ({ ...c, at: supportsAcross(lines, [{ a: c.u0, b: c.u1, lo: [c.s0, c.s0], hi: [c.s1, c.s1] }], free).map((l) => l.s).filter((s) => s > c.s0 + 1 && s < c.s1 - 1) }));
}
const spansOf = (cols) => { const n = new Map(); for (const c of cols) for (const s of c.at) n.set(s, (n.get(s) || 0) + 1); return pairs([...n].filter(([, k]) => k * 2 > cols.length).map(([s]) => s).sort((a, b) => a - b)); };
export const spansIn = (made) => (none(made) ? [] : spansOf(columnsIn(made)));

export function spansFor(n, rows = 1) {
  const from = n >= 3 ? 2 : 1, G = Array.from({ length: n >= 3 ? n - 2 : n }, (_, i) => from + i); return [...new Set(Array.from({ length: G.length ? Math.max(0, Math.round(rows)) : 0 }, (_, k) => G[Math.floor((k + 0.5) * G.length / Math.round(rows))]))];
}
export const skyProposal = (made) => ({ every: 4, first: 2, spans: spansFor(spansIn(made).length) });

export function skyEvenly(made, { every = 4, first = 2, spans = [] } = {}) {
  const had = made.w.open || []; if (none(made)) return { open: had, n: 0 };
  const cols = columnsIn(made), S = spansOf(cols), step = Math.max(1, Math.round(every) || 1), from = Math.max(1, Math.round(first) || 1), want = [...new Set(spans)].sort((a, b) => a - b).map((k) => S[k - 1]).filter(Boolean), more = [];
  const shut = [...made.clear, ...had.filter((o) => o.kind === 'skylight').map((o) => [[o.u, o.s], [o.u + o.w, o.s + o.h]])].map((P) => [range(P, 0), range(P, 1)]);   // what is there: openings and lights
  const whole = cols.filter((c) => c.whole), mine = whole.filter((c) => c.col >= from && (c.col - from) % step === 0); if (!mine.length) return { open: had, n: 0, last: whole.at(-1)?.col ?? 0 };
  for (const c of mine) {
    for (const [a, b] of want) { if (![a, b].every((s) => c.at.some((q) => Math.abs(q - s) <= SAME)) || shut.some(([u, s]) => u[0] < c.u1 - 1 && u[1] > c.u0 + 1 && s[0] < b - 10 && s[1] > a + 10)) continue; more.push({ kind: 'skylight', u: r3(c.u0), s: r3(a), w: r3(c.u1 - c.u0), h: r3(b - a) }); }
  }
  return had.length + more.length > LIMITS.open ? { why: 'sky-many', vars: { n: LIMITS.open } } : { open: [...had, ...more], n: more.length };
}

export function skyAt(made, { u, s, w, h }) {
  if (none(made)) return null; const cols = columnsIn(made), mid = u + w / 2, on = cols.filter((c) => { const m = (c.u0 + c.u1) / 2; return m >= u && m < u + w; }), mine = on.length ? on : cols.filter((c) => c.u0 <= mid && c.u1 > mid); if (!mine.length) return null;
  const at = mine[0].at.filter((v) => mine.every((c) => c.at.some((q) => Math.abs(q - v) <= SAME))), by = (v) => at.reduce((q, l) => (q === null || Math.abs(l - v) < Math.abs(q - v) ? l : q), null), m = s + h / 2; let [a, b] = [by(s), by(s + h)]; if (a === null) return null;
  if (b - a < 1) { const one = pairs(at).find((q) => q[0] <= m && q[1] > m); if (!one) return null; [a, b] = one; }   // a small one means the span it is in
  const [u0, u1] = [Math.min(...mine.map((c) => c.u0)), Math.max(...mine.map((c) => c.u1))]; return { u: r3(u0), s: r3(a), w: r3(u1 - u0), h: r3(b - a) };
}
