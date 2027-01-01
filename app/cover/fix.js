/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — counts only; the app words them */
/**
 * cover/fix.js — how many screws hold the sheets of one surface: a count, for buying. No DOM. It never says that they are enough: that is for whoever calculates the wind.
 *
 *   countFix({ laid, supports, shape, fix, ends, lap, deck, spare }) → { support, side, total }
 *     laid      what lay.js gives          supports   the same that it was given      ends, lap: as there
 *     fix       { ends, field, edge, strip, stitch }     screws of a whole sheet on one support: at its ends and laps, on the supports between, in the edge strip (`strip` wide, along both sides of the surface;
 *               without a number of its own it counts as the rest); stitch: the farthest apart they may be along a side lap
 *     shape     of a standing seam (form 'seam') only its clips are counted: `clips.n` for each sheet on each support, also for a ripped one, which has its seam as well, and `clips.screws` in each. No screw goes through the sheet and none is on its laps
 *     deck      { pattern: '36/7' | [places], sideEvery, from }     instead of ends, field and edge: the fastener on the rib that two sheets share is one, so n sheets of 36/7 have 6 n + 1 on a support. It holds their side lap there as well, so those of the side lap are only between the supports, and none is in an opening. Typed places are counted where they are, from the start line `from`: a ripped sheet has those that it reaches
 *     spare     per cent, as for the bolts (site-bolts.js sparePercent)
 *   support = { ends, field, edge, n, more, rows } | null      side = { n, more, laps } | null      null: not given, which is not zero      clips = { n, more, each, screws, kind } | null: of a standing seam alone, and then `support` has the screws of its clips
 *   theirs: true, and support and clips null: a standing seam without clips, whose fixing is its supplier's and is not counted
 *   spacesOf(pattern)      stitches(s0, s1, at, most)
 *
 * An end lap is one row of screws through both sheets. A butt joint is two: each end is fixed by itself. A sheet cut lengthwise takes its share, by the ribs it still has.
 * A side lap has one screw at each support, and as many between two of them as keep the distance.
 */
import { SPARE } from '../site-bolts.js';
import { isBare } from './shapes.js';
const EPS = 1e-6, isCount = (v) => Number.isFinite(v) && v >= 0;
/** How many spaces a pattern has across a whole sheet: 36/7 has 6. */
export function spacesOf(pattern) { if (Array.isArray(pattern)) return pattern.length > 1 ? pattern.length - 1 : null; const m = /^\d{2,4}\/(\d{1,2})$/.exec(String(pattern || '')); return m && m[1] > 1 ? m[1] - 1 : null; }
/** Screws of a side lap from s0 to s1 with supports at `at`. */
export function stitches(s0, s1, at, most) {
  const on = [...new Set(at)].filter((s) => s > s0 - EPS && s < s1 + EPS).sort((a, b) => a - b), gaps = (d) => Math.max(0, Math.ceil(d / most - EPS) - 1);
  if (!on.length) return Math.max(1, Math.ceil((s1 - s0) / most - EPS));
  return on.length + gaps(on[0] - s0) + gaps(s1 - on.at(-1)) + on.slice(1).reduce((n, s, i) => n + gaps(s - on[i]), 0);
}

/** What is left of a lap from a to b where an opening takes the one or the other sheet away. */
function closed(a, b, cut) { let L = [[a, b]]; for (const h of cut) if (!h.site) L = L.flatMap(([p, q]) => [[p, Math.min(q, h.s0)], [Math.max(p, h.s1), q]].filter(([x, y]) => y - x >= 1)); return L; }
/** The typed places of one row of sheets: one that two sheets share is one, and each sheet has one at least. */
function placed(row, places, from, W) {
  const at = new Set(); let n = 0;
  for (const { p, s } of row) {
    const back = p.back || 0, a = p.u0 + Math.min(0, back), b = p.u1 + Math.max(0, back), left = from + Math.floor(((p.u0 + p.u1) / 2 - from) / W + EPS) * W + back, mine = places.map((v) => left + v).filter((u) => u > a - 1 && u < b + 1 && !p.notches.some((h) => !h.site && h.s0 < s && h.s1 > s && u > h.u0 && u < h.u1));
    if (!mine.length) n++; for (const u of mine) if (![u - 1, u, u + 1].some((v) => at.has(Math.round(v)))) { at.add(Math.round(u)); n++; }
  }
  return n;
}

export function countFix({ laid, supports = [], shape, fix = {}, ends = 'lap', lap = 0, deck = null, spare = SPARE }) {
  const W = shape.cover, P = laid.pieces, more = (n) => Math.max(0, Math.ceil(n * spare / 100 - 1e-9)), half = ends === 'lap' ? lap / 2 : 0;
  const lo = Math.min(...P.map((p) => p.u0)), hi = Math.max(...P.map((p) => p.u1)), rows = [], runs = new Map(), at = new Map();   // rows: one line of screws through one sheet, or through two that lap
  for (const q of supports) (at.get(q.s) || at.set(q.s, []).get(q.s)).push(q);
  const ss = [...at.keys()].sort((a, b) => a - b), has = (p, s) => at.get(s).some((q) => q.u0 < p.u1 - 1 && q.u1 > p.u0 + 1), left = (p, s) => Math.max(0, p.u1 - p.u0 - p.notches.filter((h) => !h.site && h.s0 < s && h.s1 > s).reduce((n, h) => n + h.u1 - h.u0, 0));
  for (const p of P) {
    const low = p.ends[0] === 'joint', high = p.ends[1] === 'joint', a = p.s0 + (low ? half : 0), b = p.s1 - (high ? half : 0), on = ss.filter((s) => s > a - EPS - 0.001 && s < b + EPS + 0.001 && has(p, s));
    (runs.get(p.col) || runs.set(p.col, []).get(p.col)).push({ p, a, b, on });
    on.forEach((s, i) => {
      const atLow = low && Math.abs(s - a) < 1; if (atLow && ends === 'lap') return;   // the sheet below has that row
      const w = left(p, s); if (w > 1) rows.push({ p, s, w, above: atLow, end: i === 0 || i === on.length - 1, edge: fix.strip > 0 && (p.u0 < lo + fix.strip - EPS || p.u1 > hi - fix.strip + EPS) });
    });
  }
  if (isBare(shape)) return { support: null, side: { n: 0, more: 0, laps: 0 }, total: null, clips: null, theirs: true };
  if (shape.form === 'seam') {
    const c = shape.clips, all = c ? rows.length * c.n : 0, sum = c ? all * c.screws : 0, support = c ? { ends: null, field: null, edge: null, n: sum, more: more(sum), rows: rows.length } : null;
    return { support, side: { n: 0, more: 0, laps: 0 }, total: support && sum, clips: c ? { n: all, more: more(all), each: c.n, screws: c.screws, kind: c.kind } : null };
  }
  let support = null; const n = deck ? spacesOf(deck.pattern) : null;
  if (n) {
    const lines = new Map(); let sum = 0; for (const r of rows) { const k = r.s + (r.above ? '|b' : '|a'); (lines.get(k) || lines.set(k, []).get(k)).push(r); }
    for (const l of lines.values()) { l.sort((p, q) => p.p.u0 - q.p.u0); if (Array.isArray(deck.pattern)) { sum += placed(l, deck.pattern, deck.from ?? lo, W); continue; } let to = null; for (const r of l) { if (to === null || r.p.u0 > to + 1) sum++; sum += Math.max(1, Math.ceil(n * r.w / W - 1e-3)); to = r.p.u1; } }
    support = { ends: null, field: null, edge: null, n: sum, more: more(sum), rows: rows.length };
  } else if (!deck && isCount(fix.ends) && isCount(fix.field)) {
    const q = { ends: 0, field: 0, edge: 0 }; for (const r of rows) { const k = r.edge && isCount(fix.edge) ? 'edge' : r.end ? 'ends' : 'field'; q[k] += Math.ceil(fix[k] * r.w / W - 1e-3); }
    const sum = q.ends + q.field + q.edge; support = { ...q, n: sum, more: more(sum), rows: rows.length };
  }
  const every = deck ? deck.sideEvery : fix.stitch; let side = null;
  if (every > 0) {
    /** The sheets of a column that follow on each other, as one. */
    const whole = (list) => { const out = []; for (const q of [...list].sort((a, b) => a.a - b.a)) { const l = out.at(-1); if (l && q.a - l.b < 1) { l.b = Math.max(l.b, q.b); l.on.push(...q.on); l.cut.push(...q.p.notches); l.u0 = Math.min(l.u0, q.p.u0); l.u1 = Math.max(l.u1, q.p.u1); } else out.push({ a: q.a, b: q.b, on: [...q.on], cut: [...q.p.notches], u0: q.p.u0, u1: q.p.u1 }); } return out; };
    const cols = [...runs.values()].sort((a, b) => a[0].p.u0 - b[0].p.u0).map(whole); let sum = 0, laps = 0;
    for (let i = 1; i < cols.length; i++) for (const A of cols[i - 1]) for (const B of cols[i]) { const a = Math.max(A.a, B.a), b = Math.min(A.b, B.b); if (b - a < 1 || B.u0 - A.u1 > 1) continue; const on = [...A.on, ...B.on]; for (const [p, q] of deck ? closed(a, b, [...A.cut.filter((h) => h.u1 > A.u1 - 1), ...B.cut.filter((h) => h.u0 < B.u0 + 1)]) : [[a, b]]) { laps++; sum += stitches(p, q, on, every) - (deck ? new Set(on.filter((s) => s > p - EPS && s < q + EPS)).size : 0); } }
    side = { n: sum, more: more(sum), laps };
  }
  return { support, side, total: support && side ? support.n + side.n : null };
}
