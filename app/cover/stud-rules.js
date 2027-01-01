/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — codes and numbers only; the panels word them as studs.rib.<why> */
/**
 * cover/stud-rules.js — what somebody has to look at about the studs of a beam under a slab on steel deck: sizes and distances that the standards print, and where the studs stand in the ribs. Pure: no DOM, no words. Millimetres.
 * It says nothing of strength, nor of how many studs a beam needs. What does not hang on the deck (diameter and flange, height, distances among the studs and to the flange's edge) is in studs.js studLimits.
 *
 *   studRules(ctx, part, studs, at, state, diff) → [{ why, vars, do?, note? }]      ctx: stud-ribs.js deckOver        at: its places from the member's start (placesOf)        diff: what today's ribs would change, in mode 'ribs'
 *     do    what helps, as a button: 'ribs' put them in the ribs · 'adjust' · 'line' put both sides on one line · 'shift' the start line · 'way' say how the ribs go        note   true: to be looked at, and no fault
 *     why: 'air' { n }: not wholly in concrete · 'over-deck' { is, min } · 'cover' { is, min } · 'deep' { is, max } · 'narrow' { is, min } · 'narrow-row' { is, min } · 'apart' { is, max, t } · 'free' { is, min, n }: of the slab or of an opening in it · 'side' { is, min } · 'high' { n } · 'row' { n, off }
 *          'row' also of a beam with ribs across it on one side and along it on the other
 *          'lost' { n, d } · 'line' { d, decks } · 'joint' { n, min } · 'way' { slab: what the deck shows } · 'part-solid' { len } · 'changed' { same, moved, gone, more } · 'no-deck': studs in ribs where no deck crosses now
 *   Without a deck on the beam an old layout has nothing said of it here.
 *   inConcrete(geo, { x, u }, r) → is a stud there wholly inside the slabs, and in none of their openings
 */
import { STUD_RIBS, studGroup } from '../studs.js';
import { spansOf, joinSpans, lessSpans, both } from './spans.js';

// AISC 360-22 I3.2c and ANSI/SDI SD-2022 E1.3: a stud 1 1/2 in (38) over the deck after welding, 1/2 in (13) of concrete over it. AISC I3.2c.1(a) and the trade's papers: ribs to 3 in (75) deep, 2 in (50) wide on average
const OVER = 38, COVER = 13, DEEP = 76.2, NARROW = 50;
// AISC 360-22 I8.2d and the trade's papers: at most 8 slab depths or 36 in; 8 in from a free edge the way the beam pushes, 10 in in lightweight concrete; 1 in beside a stud across the beam, not in ribs across it
const APART = 914.4, TIMES = 8, FREE = 200, FREE_LIGHT = 250, SIDE = 25;
const INCH = 1, E = 0.05, LINE = 2, LEAST = 50;   // INCH: the papers round their inches to whole millimetres, and so do who types them
const r1 = (v) => Math.round(v * 10) / 10 + 0, swap = (P) => P.map(([a, b]) => [b, a]);
const farFrom = ([x, y], [a, b], [c, d]) => { const ex = c - a, ey = d - b, k = Math.max(0, Math.min(1, ((x - a) * ex + (y - b) * ey) / (ex * ex + ey * ey || 1))); return Math.hypot(a + ex * k - x, b + ey * k - y); };

/** What of the line across the beam at x is concrete. Two slabs that meet over the beam are one. */
const acrossAt = (geo, x) => lessSpans(joinSpans(geo.S.flatMap((e) => spansOf(swap(e.ring), x)), 25), joinSpans(geo.S.flatMap((e) => e.holes.flatMap((h) => spansOf(swap(h), x)))));
export const inConcrete = (geo, { x, u }, r) => [[0, r], [-r, 0], [r, 0]].every(([d, w]) => acrossAt(geo, x + d).some(([a, b]) => u - w >= a - E && u + w <= b + E));
/** The edges of the openings on the way of a stud u beside the middle, as places along the beam: of any that its own width would meet. */
const openEdges = (geo, u, r) => [-r, 0, r].flatMap((w) => joinSpans(geo.S.flatMap((e) => e.holes.flatMap((h) => both(spansOf(h, u + w), spansOf(e.ring, u + w))))).flat());

export function studRules(ctx, part, s, at, state, diff = null) {
  const out = [], say = (why, vars = {}, act = null, note = false) => out.push({ why, vars, ...(act ? { do: act } : {}), ...(note ? { note } : {}) }), ribs = s.mode === STUD_RIBS, deck = !!ctx && ctx.way !== 'solid', r = s.d / 2; if (!at.length) return out;
  if (ribs && ctx?.way !== 'perp') say('no-deck'); else if (deck && s.slab !== ctx.way) say('way', { slab: ctx.way }, 'way', true);
  const gaps = (most, t) => { let worst = 0; for (let i = 1; i < at.length; i++) { const [a, b] = [at[i - 1].x, at[i].x]; if (b - a > worst && !ctx?.holes.some(([c, d]) => c < b && d > a) && !(ctx && !ctx.geo.cover.some(([c, d]) => c <= a + 1 && d >= b - 1))) worst = b - a; } if (worst > most + E && (ribs || worst <= 900.05)) say('apart', { is: r1(worst), max: r1(most), t }); };   // an old layout over 900 is told by studs.js already
  if (!deck) { if (ribs) gaps(APART, ctx?.t ?? null); return out; }
  const P = at.flatMap((q) => studGroup(s, q).map((g) => ({ x: q.x + g.dx, u: g.u }))), { t, depth, low, geo } = ctx, perp = ctx.way === 'perp';
  // the sizes
  if (s.length - depth < OVER - INCH) say('over-deck', { is: r1(s.length - depth), min: OVER });
  if (t - s.length < COVER - INCH) say('cover', { is: r1(t - s.length), min: COVER });
  if (depth > DEEP + INCH) say('deep', { is: r1(depth), max: DEEP });
  if (low !== null && low < NARROW - INCH) say('narrow', { is: r1(low), min: NARROW });
  if (!perp && low !== null && depth >= OVER && s.rows > 1 && low < NARROW + 4 * s.d * (s.rows - 1) - E) say('narrow-row', { is: r1(low), min: NARROW + 4 * s.d * (s.rows - 1) }, null, true);   // AISC 360-22 I3.2c.3, one reading
  // where they stand
  const air = P.filter((p) => !inConcrete(geo, p, r)).length, high = P.filter((p) => ctx.over(p.x, p.u, r, geo.perp)).length, row = P.filter((p) => ctx.over(p.x, p.u, r, geo.par)).length, off = Math.max(0, ...ctx.along.map((q) => Math.abs(q.off)));
  if (air) say('air', { n: air }, perp ? (ribs ? 'adjust' : 'ribs') : null); if (high) say('high', { n: high }, ribs ? 'adjust' : 'ribs'); if (row) say('row', { n: row, off: r1(off) }, 'shift');
  gaps(Math.min(TIMES * t, APART), t);
  const least = (state.rc?.settings?.lambda ?? 1) < 1 ? FREE_LIGHT : FREE, ends = geo.cover.flat(), holed = geo.S.some((e) => e.holes.length), near = P.filter((p) => !holed || inConcrete(geo, p, r)).map((p) => Math.min(...ends.concat(holed ? openEdges(geo, p.u, r) : []).map((x) => Math.abs(p.x - x)))).filter((d) => d < least - E); if (near.length) say('free', { is: r1(Math.min(...near)), min: least, n: near.length });
  if (!perp) { const S = P.filter((p) => inConcrete(geo, p, r)).map((p) => { const A = acrossAt(geo, p.x).find(([a, b]) => p.u >= a && p.u <= b); return Math.min(p.u - A[0], A[1] - p.u) - r; }), is = Math.min(...S); if (is < SIDE - E) say('side', { is: r1(is), min: SIDE }); }
  if (!ribs) return out;
  if (ctx.line && ctx.line.d > LINE) say('line', { d: r1(ctx.line.d), decks: ctx.line.decks }, ctx.line.alike ? 'line' : null, !ctx.lost.n); if (ctx.lost.n) say('lost', { n: ctx.lost.n, d: r1(ctx.lost.d) });
  const away = 1.5 * (s.d + 3.2), by = perp ? P.filter((p) => ctx.joints.some((j) => farFrom([p.x, p.u], j.a, j.b) < away - E)).length : 0; if (by) say('joint', { n: by, min: r1(away) }, null, true);   // ANSI/SDI SD-2022 F3.2, one source: a note
  if (ctx.bare > LEAST) say('part-solid', { len: r1(ctx.bare) }, null, true);
  if (diff && diff.moved + diff.gone + diff.more > 0) say('changed', { ...diff }, 'adjust');
  return out;
}
