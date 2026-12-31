/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — geometry only; the app words what is said of it */
/**
 * panel-shape.js — the bars of a concrete wall with a sloped top and of a slab drawn by points, in the panel's own coordinates (outline.js): what elements.js does otherwise than in a level wall
 * or a rectangular slab, which do not come here. Pure: no DOM, no words. Millimetres.
 *
 *   A line is a place across the bars of a layer, a run one stretch of it that a bar can fill, a piece one bar of a lapped run.
 *
 *   fromFoot(w, s)            → { n, spacing, pos }           places from the foot at exactly s, as many as go in w: the horizontal bars of a sloped wall, so that those of its low part stay where they are when its high end changes
 *   squared(ring, openings)   → { ring, openings, U, V }     as they were meant: the corners of a slab turned with its grid are written to 0.001 mm, and a side a thousandth out of square would lose the bar along it,
 *                                                             and a length of 3959.999 one millimetre. Places that near to one another are one, and where all of them are that near to whole millimetres they are those
 *   lineOf(o)                 → (q, cut, exact) => [[from, to]]      the runs of the line at q: inside the ring by o.gap (as in ringRuns), cut at the openings as in a level wall; those of LEAST or less are left out.
 *                                                             cut(i): called for each opening that really cuts it. o: { ring, dir, db, gap, opens, clear (to an opening) }
 *                                                             The lengths are whole millimetres, cut down, unless `exact`: the two sides of an even gable then have the same bars
 *   lapsOf(o)                 → { laid: [[{ pieces, centres }]], issues }     for each run of each line. One set of lap places for all the lines, those of the longest: a bar within the stock length has none, any other takes the places
 *                                                             that lie wholly inside its run. So bars of many lengths lap at the same heights, and are set apart where the plan asks for it. o: { lines: [[run]], stock, lapL, plan, role, pieces }
 *   beside(o)                 → { pieces: [{ q, s, e }], laps: [{ at, len }] }     every other piece lies against the one before it: on the side where it stays inside, else shortened to what fits there.
 *                                                             len: how far two pieces really lie side by side. o: { q, db, way (1 | -1, the side to try first), run (one of lapsOf), lapL, line (of lineOf) }
 *   pastOpening(runs, a0, a1, past, foot)  → [from, to] | null     a trimmer beside an opening from a0 to a1: `past` further at both ends, as far as its run goes; null where no run passes the opening. foot: an opening that begins at or under it stands on the foot
 *   pastOthers(run, o)        → { run | null, by: [index] }     that trimmer (of a level wall too) kept out of the other openings: it stops at the cover before the first one in its way at each end, and does not go on past it. null where one leaves
 *                                                             it no way past its own opening. by: the ones that shorten it or leave it out. o: { q, db, a0, a1, own (its opening's index), opens ([[along0, across0, along1, across1]]), clear, mm (whole millimetres, cut down) }
 *   slopeBars(o)              → [{ slope, pieces: [{ a, b, odd }], laps: [{ a, b, at }] }]     the bars along a sloped top, one along each slope, from the start. At a higher point the first goes on to the cover and the other stops short of it;
 *                                                             they do not come nearer to an opening than the other bars. a, b: [u, v]; odd: it lies beside the one before it; at: along the wall. o: { ring, db, cover, side (free at the two ends), opens, clear, stock, lapL, pieces }
 */
import { ringRuns } from './outline.js';
import { planRun, runPieces } from './laps.js';

export const LEAST = 100, APART = 5;   // a run no longer than this has no bar, as at an opening · the room between a bar along the slope and the bars that end under it: starting values
const HAIR = 1e-6, NEAR = 1e-3;
const whole = (s, e) => [s, s + Math.floor(e - s + HAIR)];

const ROUNDED = 0.004;   // what three roundings to 0.001 add up to: the corner clicked, that corner from the slab's x, y, and that from its low corner
export function squared(ring, openings) {
  const near = (v) => Math.abs(v - Math.round(v)) <= ROUNDED, [us, vs] = [0, 1].map((k) => {
    const at = [...new Set(ring.map((p) => p[k]))].sort((a, b) => a - b), sets = []; if (at.every(near)) return (v) => (near(v) ? Math.round(v) + 0 : v);
    for (const v of at) if (sets.length && v - sets.at(-1)[0] <= ROUNDED) sets.at(-1).push(v); else sets.push([v]);
    const to = new Map(sets.flatMap((l) => l.map((v) => [v, l.length > 1 ? (l[0] + l.at(-1)) / 2 : v]))); return (v) => to.get(v) ?? v;
  }), out = ring.map(([u, v]) => [us(u), vs(v)]);
  return { ring: out, openings: openings.map(([u0, v0, u1, v1]) => [us(u0), vs(v0), us(u1), vs(v1)]), U: Math.max(...out.map((p) => p[0])), V: Math.max(...out.map((p) => p[1])) };
}

export function fromFoot(w, s) { const n = Math.max(1, Math.floor(w / s + 1e-9) + 1); return { n, spacing: s, pos: Array.from({ length: n }, (_, i) => i * s) }; }

export function lineOf({ ring, dir, db, gap, opens, clear }) {
  return (q, cut = null, exact = false) => {
    let runs = ringRuns(ring, dir, q, db / 2, gap).filter(([s, e]) => e - s > LEAST);
    opens.forEach((op, i) => {
      const [a0, b0, a1, b1] = dir === 'u' ? op : [op[1], op[0], op[3], op[2]], m = clear + db / 2;
      if (q <= b0 - m || q >= b1 + m || !runs.some(([s, e]) => e > a0 - clear && s < a1 + clear)) return;
      cut?.(i);
      runs = runs.flatMap(([s, e]) => (e <= a0 - clear || s >= a1 + clear ? [[s, e]] : [[s, a0 - clear], [a1 + clear, e]].filter(([p, r]) => r - p > LEAST)));
    });
    return exact ? runs : runs.map(([s, e]) => whole(s, e));
  };
}

export function lapsOf({ lines, stock, lapL, plan, role, pieces }) {
  const long = lines.flat().filter(([s, e]) => e - s > stock + HAIR), n = lines.length, typed = plan.mode === 'at', two = plan.mode === 'stagger' && n > 1 ? 2 : 1, issues = [];
  const one = ([s, e]) => ({ pieces: [{ s, e, first: true, last: true }], centres: [] });
  if (!long.length || lapL >= stock - 1) return { laid: lines.map((runs) => runs.map(one)), issues };
  const x0 = Math.min(...long.map((r) => r[0])), x1 = Math.max(...long.map((r) => r[1])), used = new Set(), over = new Map(), snap = !typed && !plan.free.length, spare = snap ? Math.ceil((x1 - x0) / (stock - lapL)) + 1 : 0;   // spare: what the rounding of the pieces can put on the last one
  const sets = Array.from({ length: two }, (_, index) => {
    const r = planRun({ x0, x1, stock: stock - spare, lapL, plan, index, n, role, pieces });
    issues.push(...r.issues); if (!snap) return r.centres; let at = x0 - lapL / 2, was = at;   // pieces of whole millimetres, so that those of one length are one mark
    return r.centres.map((c) => { at += Math.floor(c - was + HAIR); was = c; return at; });
  });
  const of = (run, i) => {
    const [s, e] = run; if (e - s <= stock + HAIR) return one(run);
    const centres = sets[i % two].filter((c) => c - lapL / 2 >= s - HAIR && c + lapL / 2 <= e + HAIR), ps = runPieces(s, e, centres, centres.map(() => lapL));
    if (snap && centres.length) { const a = ps[0], z = ps[ps.length - 1], more = z.e - z.s - (a.e - a.s); if (more > HAIR && more <= spare) z.e -= more; }   // the last one as the first, where only the rounding makes it longer
    centres.forEach((c) => used.add(c));
    ps.forEach((p, k) => { const l = p.e - p.s, key = (centres[k - 1] ?? '') + '|' + (centres[k] ?? ''); if (l > stock + HAIR && !(over.get(key)?.len >= l)) over.set(key, { code: 'lap-long', at: Math.round(p.e * 10) / 10, len: Math.round(l * 10) / 10, stock }); });
    return { pieces: ps, centres };
  };
  const laid = lines.map((runs, i) => runs.map((run) => of(run, i)));
  const seen = issues.filter((q) => q.code === 'lap-out' || (q.code === 'lap-zone' && [...used].some((c) => Math.abs(c - q.at) < 0.1)));   // a lap that no bar has is not spoken of; one set apart past the end of the bars is not used
  return { laid, issues: [...seen, ...over.values()] };
}

export function beside({ q, db, way, run, lapL, line }) {
  const { pieces, centres } = run, out = pieces.map((p) => ({ q, s: p.s, e: p.e }));
  if (centres.length) {
    const tries = [way, -way].map((w) => {
      const at = q + w * db, room = line(at, null, true); let lost = 0;
      const set = out.map((p, k) => {
        if (k % 2 === 0) return p;
        const [s, e] = room.map(([a, b]) => [Math.max(a, p.s), Math.min(b, p.e)]).reduce((a, b) => (b[1] - b[0] > a[1] - a[0] ? b : a), [0, 0]);
        if (s <= p.s + NEAR && e >= p.e - NEAR) return { ...p, q: at };
        lost += p.e - p.s - Math.max(0, e - s); if (e - s <= LEAST) return p;   // no room for a second bar there: it stays in the line
        const [from, to] = whole(s, e); return { q: at, s: from, e: to };
      });
      return { lost, set };
    }), best = tries[1].lost < tries[0].lost ? tries[1] : tries[0];
    best.set.forEach((p, k) => { out[k] = p; });
    // the last piece shortened so far that its lap would be: the lap moves back by as much, for this bar alone
    const k = out.length - 1, last = out[k], prev = out[k - 1], back = prev.e - last.e;
    if (back > NEAR && last.s - back >= (k > 1 ? out[k - 2].e : prev.s) && line(last.q, null, true).some(([a, b]) => a <= last.s - back + NEAR && b >= last.e - NEAR)) { out[k] = { ...last, s: last.s - back }; out[k - 1] = { ...prev, e: last.e }; }
  }
  const laps = centres.map((_, j) => { const a = Math.max(out[j].s, out[j + 1].s), b = Math.min(out[j].e, out[j + 1].e); return { at: (a + b) / 2, len: Math.abs(b - a - lapL) < NEAR ? lapL : Math.max(0, b - a) }; });
  return { pieces: out, laps };
}

export function pastOpening(runs, a0, a1, past, foot) {
  const r = runs.find(([s, e]) => e > a1 && (s < a0 || (a0 <= foot && s <= foot + NEAR))); if (!r) return null;
  let s = Math.max(r[0], a0 - past), e = Math.min(r[1], a1 + past);
  if (e === r[1]) [s, e] = whole(s, e); else if (s === r[0]) s = e - Math.floor(e - s + HAIR);
  return [s, e];
}

export function pastOthers(run, { q, db, a0, a1, own, opens, clear, mm }) {
  let [s, e] = run, low = -1, high = -1;
  for (let i = 0; i < opens.length; i++) {
    const [c0, d0, c1, d1] = opens[i], from = c0 - clear, to = c1 + clear;
    if (i === own || q + db / 2 <= d0 - clear + HAIR || q - db / 2 >= d1 + clear - HAIR || from >= e - HAIR || to <= s + HAIR) continue;   // as the bars of the layer: one that just keeps the cover is not in its way
    if (from > a1 + HAIR) { e = from; high = i; } else if (to < a0 - HAIR) { s = to; low = i; } else return { run: null, by: [i] };
  }
  if (mm && high >= 0) [s, e] = whole(s, e); else if (mm && low >= 0) s = e - Math.floor(e - s + HAIR);
  return { run: [s, e], by: [low, high].filter((i) => i >= 0) };
}

export function slopeBars({ ring, db, cover, side, opens, clear, stock, lapL, pieces }) {
  const out = [], bodies = [], tops = ring.slice(2).reverse(), n = ring.length;   // the top's corners from the start; edge 0 is the foot, 1 and the last one the ends
  for (let slope = 0; slope + 1 < tops.length; slope++) {
    const [a, b] = [tops[slope], tops[slope + 1]], l = Math.hypot(b[0] - a[0], b[1] - a[1]), c = (b[0] - a[0]) / l, z = (b[1] - a[1]) / l;
    const to = ([u, v]) => [(u - a[0]) * c + (v - a[1]) * z, (v - a[1]) * c - (u - a[0]) * z], back = ([x, y]) => [a[0] + x * c - y * z, a[1] + x * z + y * c];   // x along the slope, y up from it
    const q = -cover - db / 2, holes = [...opens.map(([u0, v0, u1, v1]) => ({ ring: [[u0, v0], [u1, v0], [u1, v1], [u0, v1]].map(to), gap: clear })), ...bodies.map((r) => ({ ring: r.map(to), gap: APART }))];
    const own = { slope, pieces: [], laps: [] };
    for (const [s, e] of ringRuns(ring.map(to), 'u', q, db / 2, (i) => (i === 1 || i === n - 1 ? side : cover), holes)) {
      if (e - s <= LEAST) continue; let [from, till] = whole(s, e); const k = pieces(from, till, stock, lapL).length;
      const step = k > 1 ? Math.floor((till - from + (k - 1) * lapL) / k + HAIR) : till - from; till = from + k * step - (k - 1) * lapL;   // equal pieces of whole millimetres
      for (let i = 0; i < k; i++) { const p = from + i * (step - lapL); own.pieces.push({ a: back([p, q]), b: back([p + step, q]), odd: i % 2 === 1 }); if (i) own.laps.push({ a: back([p, q]), b: back([p + lapL, q]), at: back([p + lapL / 2, q])[0] }); }
      bodies.push([[from, q - db / 2], [till, q - db / 2], [till, q + db / 2], [from, q + db / 2]].map(back));
    }
    if (own.pieces.length) out.push(own);
  }
  return out;
}
