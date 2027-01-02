/* SPDX-License-Identifier: Apache-2.0 */
/**
 * mas/confined.js — a confined wall (confined-rec.js) worked out: its castillos and dalas with their ties and laps, the panels of pieces between them, what the norm asks (codes/ntcm-2023.js) and what is counted. No DOM. mm, MPa; x from `a` along
 * the centre line, z from w.z0. Nothing of it is stored. The sheet, the 3D view, the IFC and the clash check read it and work nothing out.
 *
 *   confinedOf(w, walls) → C       walls: those of the whole job, never of a part of it. Frozen. The same object while w, the walls it hangs on and its types are the same
 *     C = { w, L, H, t, free, small: true | false, given: was the class said, limit: of the spacing of castillos, foot: that of its castillos, ks, ds, bays, panels, shared, crossings, rows, openings, checks, advice }
 *     K = { id 'k@75', type 'K-1', key, x, x0, x1, along, across, z0, z1, why: 'end' | 'cross' | 'open' | 'hand' | 'between', with: [wall id], ties: [z], zones, laps: [{ z0, z1, n: bars }], foot: { into, hook: 90 | 180 | null } | null, turn, form: m² }
 *       zones  [{ z0, z1, s, n, why: 'end' | 'lap' | 'mid' | 'dala' }]     n ties. end, lap: z0, z1 are those of its first and last tie. mid: from the zone below to the one above, its ties between them
 *              (without zones at the ends z0 and z1 are ties too). dala: its n ties share its height
 *     D = { id 'd@0' | 'd@2100@2000', type 'D-1', key, z0, z1, x0, x1, h, across, why: 'floor' | 'roof' | 'over' | 'under' | 'mid' | 'hand', spans: [{ x0, x1 }], runs: [{ x0, x1, bare? }], ties: [x], laps: [{ x0, x1, n }], s, form, opening? }
 *       spans  its concrete: what castillos leave. runs: where its bars go through, out to out of the castillos they end in. x0, x1: of all its runs
 *              bare: [at x0, at x1] of a run that ends where no castillo is: a hook would stand in the pieces there, so its bars end straight
 *       turn   which way the hooks at the top of a castillo and at the ends of a dala go: 1 along +x or up, -1 the other way, 0 no room for them: straight bars. Those of a castillo stay in concrete: in the dala beside it
 *       foot   null: nobody said how they go into the foundation, or 0. hook: null too where it is not deep enough for the one that was asked for
 *     bays [{ i, x0, x1, left, right }]    left, right: id of a castillo, or null where somebody took it out        panels [{ bay, x0, x1, z0, z1, w: a small wall for layOf, lay, open: [number in w.open] }]: x, z of lay from its corner
 *     shared [{ id, x0, x1, x, of: wall id, k: id there }]        crossings [{ with, kind: 'L' | 'T' | 'X' | 'line', own, k: id here or null, done, why? }]        rows [{ n, z0, z1 }] courses, of a bay without a framed opening
 *     openings [{ i, framed, left?, right?, under?, over? }]        advice { lower, upper } | null: lengths at which no piece is cut
 *     Check = { id, clause, state: 'two' | 'one' | 'proposal', status: 'meets' | 'not' | 'note', found?, need?, lim?: 'least' | 'most' of need, unit?, at?: { kind: 'k' | 'd' | 'open' | 'wall', id? }, vars? }
 *   confinedCount(w, walls) as countOf        confinedSmall(w, walls) as smallOf        confinedFill(w, walls) → [{ n, h, over?, under? }], the strips to fill, over and under by their number in w.open
 *   confinedQty(w, walls) → { fc, castillos: { n, m3, form }, dalas: { n, m, m3, form }, m3, form, rows: [{ type, n, size: [a, b], len, m3, form }] }        m³, m², m of dala; len in mm, of all
 *   typesOf(walls) → Map key → 'K-1' | 'D-1' …        neighbours(w, walls) → [wall] its layout hangs on        solved(a, b, walls) → is their crossing worked out
 *   confinedProblems(walls) → [{ code: 'mas-conf' (does not meet) | 'mas-conf-note' (somebody has to say something), ids, text }]        with its clause and what to do        each kind once for a wall, a crossing once for its two walls
 *   frameOf(w) → { at(x, off, z) → [X, Y, Z] }        splitConf(conf, s) → [conf, conf]        insetOf(conf) → how far bars end inside a face        barFor(name)        tieFy(conf, tie)
 *   hookOf(bar) → { rc, tail, add }: a hook of 90°: its bend, its end from the middle of the bar it turns from, what it adds to the bar's length        tieEnd(bar) → a hook of a tie, from its corner to its end        tieFits(bar, a, b, cover) → can one of these outer sides be bent, with the ends of its hooks in the concrete
 *   footNeeds(k, deg) → how deep the foot of a castillo has to go for its hook        confinedSaid(list, walls) → { rows: [{ type, n, size, len, fc, m3, form }], m3, form }: the concrete by type as it is printed        lapsAlong(A, lap, add)
 *
 * Choices made here, not in the norm: castillos in one piece unless a lap is asked for; the first tie 50 from the face of a dala, and within a dala one tie, or as many as keep the spacing; the zone at an end is filled by whole steps, so its last tie may stand past it;
 * a castillo at a corner takes the whole corner and passes the line by half a wall; a dala between is moved down to a course.
 */
import { BARS } from '../rebar.js';
import { bend, cutLength } from '../rc/bars.js';
import { MASONRY_BARS } from './mas-bars.js';
import { layOf, countOf, smallOf, advise } from './mas-lay.js';
import { lineOf, lookAt, depsOf, placeOf } from './confined-place.js';
import { PLAIN_FY } from './confined-rec.js';
import { masName } from './mas-words.js';
import { checkText, checkDo } from './confined-words.js';
import { t as tr } from '../i18n.js';
import { dimStyle, areaText } from '../dim-style.js';
import * as N from '../codes/ntcm-2023.js';

export const FIRST_TIE = 50, PAIR = 2 * FIRST_TIE + 25, BAR_MOST = 11800, STOCK = 12000, YD3 = 0.764554857984;   // STOCK: no bar is cut from a longer one, hooks and all. PAIR: in less than that one tie, in the middle
const E = 0.5, r3 = (v) => Math.round(v * 1000) / 1000 + 0, near = (a, b) => Math.abs(a - b) <= 1, sum = (l, f) => l.reduce((s, x) => s + f(x), 0), idAt = (c, v) => c + '@' + (Math.round(v) + 0);
export const barFor = (name) => BARS.get(name) || MASONRY_BARS.get(name);
export const tieFy = (conf, tie) => (tie === '1/4' ? PLAIN_FY : conf.fy);
export const insetOf = ({ k }) => Math.ceil((k.cover + barFor(k.tie).db + barFor(k.bar).db) / 5 - 1e-9) * 5;
export const hookOf = (name) => { const b = barFor(name), { rc } = bend(b), tail = N.hook(b.db) + rc; return { rc, tail, add: cutLength('L', [[1000, 0, 0], [0, 0, 0], [0, 0, tail]], b, rc) - 1000 - b.db / 2 }; };
export const tieEnd = (name) => { const q = barFor(name); return N.tieTail(q.db) + bend(q, 'tie').rc * Math.tan(67.5 * Math.PI / 180); };
/** The hooks turn into the section at 45°: in a narrow one their ends come out on the other side. They keep the least cover of a tie there. */
export const tieFits = (name, a, b, cover) => { const q = barFor(name), side = Math.min(a, b); return side >= 2 * bend(q, 'tie').rc + q.db && tieEnd(name) * Math.SQRT1_2 + q.db + N.cover().tie <= side + cover + 1e-6; };
/** All of the hook under the wall, with the cover of the castillo over it. */
export const footNeeds = (k, deg) => { const b = barFor(k.bar); return Math.ceil((k.cover + (deg === 180 ? b.db / 2 + bend(b).rc + N.hook(b.db, 180) : b.db)) / 5 - 1e-9) * 5; };
/** Frozen through and through, but for records of walls. */
const seal = (v) => { if (v && typeof v === 'object' && !Object.isFrozen(v)) { for (const k of Object.keys(v)) if (k !== 'w' && k !== 'lay' && k !== 'rows' && k !== 'advice') seal(v[k]); Object.freeze(v); } return v; };

// ---------------------------------------------------------------- ties

/** Places strictly between a and b, equally apart and not over s. */
const between = (a, b, s) => { const n = Math.max(1, Math.ceil((b - a) / s - 1e-9)); return { s: (b - a) / n, at: Array.from({ length: n - 1 }, (_, i) => a + (b - a) * (i + 1) / n) }; };
const evenly = (a, b, s) => { const q = between(a, b, s); return { s: q.s, at: [a, ...q.at, b] }; };

/** The ties within a dala [a, b]: each has the same part of its height, and the next one outside is FIRST_TIE from it. */
const within = (a, b, most) => { let n = 1; while (n < 60 && Math.max((b - a) / n, (b - a) / (2 * n) + FIRST_TIE) > most + 1e-6) n++; return { s: n > 1 ? (b - a) / n : 0, at: Array.from({ length: n }, (_, i) => a + (b - a) * (i + 0.5) / n) }; };

function tiesOf(z0, z1, { s, zone, laps, sLap, dalas, most }) {
  const zones = [], ties = [], put = (why, a, b, q) => { if (q.at.length || why === 'mid') zones.push({ z0: r3(a), z1: r3(b), s: r3(q.s), n: q.at.length, why }); ties.push(...q.at); };
  for (const [a, b] of dalas.filter((d) => d[1] <= z0 + 1)) put('dala', a, b, within(a, b, most));
  const len = z1 - z0, steps = zone ? Math.max(1, Math.ceil((zone.len - FIRST_TIE) / zone.s - 1e-9)) : 0;
  let lo = z0 + FIRST_TIE, hi = z1 - FIRST_TIE;
  if (len < PAIR) { if (len > 20) put('mid', z0, z1, { s: 0, at: [(z0 + z1) / 2] }); } else if (zone && lo + steps * zone.s >= hi - steps * zone.s - E) put('end', lo, hi, evenly(lo, hi, zone.s));   // the two zones meet
  else {
    const end = Array.from({ length: steps + 1 }, (_, i) => i * (zone?.s || 0)), first = lo, last = hi; if (zone) { put('end', lo, lo + steps * zone.s, { s: zone.s, at: end.map((v) => first + v) }); lo += steps * zone.s; hi -= steps * zone.s; }
    const a = laps ? Math.max(lo, laps[0]) : 0, b = laps ? Math.min(hi, laps[1]) : 0, mid = (p, q, w0, w1) => { const m = between(p, q, s); put('mid', p, q, { s: m.s, at: [...(w0 ? [p] : []), ...m.at, ...(w1 ? [q] : [])] }); };
    if (!laps || b - a < 1) mid(lo, hi, !zone, !zone);
    else { const L = evenly(a, b, sLap), low = a - lo > 1, high = hi - b > 1; if (low) mid(lo, a, !zone, false); put('lap', a, b, { s: L.s, at: L.at.filter((v) => !zone || (v > lo + 1 && v < hi - 1)) }); if (high) mid(b, hi, false, !zone); }
    if (zone) put('end', hi, last, { s: zone.s, at: end.map((v) => hi + v) });
  }
  for (const [a, b] of dalas.filter((d) => d[0] >= z1 - 1)) put('dala', a, b, within(a, b, most));
  return { ties: ties.map(r3), zones };
}

// ---------------------------------------------------------------- one wall

function make(w, A) {
  const P = placeOf(w, A, A.memo ||= new Map()), X = lineOf(w), cf = w.conf, { L, H, t } = X, { free, small, limit, framed } = P, open = w.open || [], S = P.all, h = Math.min(cf.d.h, H), top = cf.d.top ?? cf.d.h, miss = [...P.miss], kid = (k) => idAt('k', k.x);
  // bays, and the dalas that go from end to end
  const bays = [], bay = (x0, x1, l, r) => { if (x1 - x0 > 1) bays.push({ i: bays.length, x0: r3(x0), x1: r3(x1), left: l ? kid(l) : null, right: r ? kid(r) : null }); };
  if (!S.length || S[0].x0 > 1) bay(0, S.length ? S[0].x0 : L, null, S[0]); S.forEach((k, i) => { if (i) bay(S[i - 1].x1, k.x0, S[i - 1], k); }); if (S.length && S.at(-1).x1 < L - 1) bay(S.at(-1).x1, L, S.at(-1), null);
  const roof = H - h - top >= 1 ? H - top : null, full = [{ z0: 0, z1: h, why: 'floor' }, ...(roof === null ? [] : [{ z0: roof, z1: H, why: 'roof' }])]; if (roof === null) miss.push({ why: 'level', z: H });
  const clash = (z0, z1, o, i) => (z0 < o.sill + o.h - 1 && z1 > o.sill + 1) || (framed.has(i) && ((z0 > o.sill + o.h + 1 && z0 < o.sill + o.h + cf.d.h - 1) || (z1 > o.sill - cf.d.h + 1 && z1 < o.sill - 1)));
  for (const z of cf.levels || []) { const z1 = z + cf.d.h; const i = open.findIndex((o, n) => clash(z, z1, o, n)), by = z1 > H + E ? 'top' : full.some((d) => z < d.z1 - E && d.z0 < z1 - E) ? 'd' : i >= 0 ? 'open' : null; if (by) miss.push({ why: 'level', z, by, ...(by === 'open' ? { i } : {}) }); else full.push({ z0: z, z1, why: 'hand' }); }
  full.sort((p, q) => p.z0 - q.z0); const mid = (d) => (d.z0 + d.z1) / 2, C = w.piece.h + w.joint;
  for (let i = full.length - 1; i > 0; i--) {
    const lo = full[i - 1], hi = full[i], all = mid(hi) - mid(lo), n = Math.ceil(all / N.DALA_MOST - 1e-9) - 1, put = []; let base = lo.z1;
    for (let j = 1; j <= n; j++) { const z = mid(lo) + all * j / (n + 1) - cf.d.h / 2, k = Math.floor((z - base) / C + 1e-6), down = base + k * C, next = j < n ? mid(lo) + all * (j + 1) / (n + 1) : mid(hi), z0 = k > 0 && next - down - cf.d.h / 2 <= N.DALA_MOST + 1e-6 ? down : z; put.push({ z0, z1: z0 + cf.d.h, why: 'mid' }); base = z0 + cf.d.h; }   // down to the top of a course, when the distance still holds
    full.splice(i, 0, ...put);
  }
  // those round the framed openings, in their own bay; and where an opening cuts one that goes from end to end
  const cuts = new Map(full.map((d) => [d, []])), own = [], rim = new Map(), inBay = (o) => bays.filter((b) => Math.min(b.x1, o.at + o.w) - Math.max(b.x0, o.at) > 1), cut = (d, b, o) => cuts.get(d).push({ x0: Math.max(b.x0, o.at), x1: Math.min(b.x1, o.at + o.w) });
  for (const i of [...framed].sort((p, q) => open[p].sill - open[q].sill || open[p].at - open[q].at)) {
    const o = open[i], head = o.sill + o.h, got = { under: null, over: null, cut: false }; rim.set(i, got);
    for (const b of inBay(o)) {
      const here = [...full, ...own.filter((d) => d.bay === b.i)], add = (z0, why) => { const d = { z0, z1: z0 + cf.d.h, why, bay: b.i, opening: i }; own.push(d); return d; }, free1 = (z0) => !own.some((d) => d.bay === b.i && d.z0 < z0 + cf.d.h - 1 && z0 + 1 < d.z1), others = open.filter((q) => q !== o && Math.min(q.at + q.w, b.x1) - Math.max(q.at, b.x0) > 1), floor = full[0], last = roof === null ? null : full.at(-1), wide = o.at > b.x0 + 1 || o.at + o.w < b.x1 - 1;   // wide: a castillo beside it is missing, so the dalas of the wall go on past it
      if (o.sill < h - 1) { cut(floor, b, o); got.cut = true; miss.push({ why: 'door', i }); }
      else { const d = here.find((q) => near(q.z1, o.sill)), below = Math.max(0, ...here.map((q) => q.z1).filter((z) => z <= o.sill + 1), ...others.map((q) => q.sill + q.h).filter((z) => z <= o.sill + 1)); if (d) got.under = d; else if (o.sill - cf.d.h >= below - 1 && !(wide && last && last.z0 < o.sill - 1) && free1(o.sill - cf.d.h)) got.under = add(o.sill - cf.d.h, 'under'); else miss.push({ why: 'room', i, side: 'under' }); }
      const d = here.find((q) => near(q.z0, head)), above = Math.min(H, ...here.map((q) => q.z0).filter((z) => z >= head - 1), ...others.map((q) => q.sill).filter((z) => z >= head - 1));
      if (d) got.over = d; else if (last && head > last.z0 + 1) { cut(last, b, o); miss.push({ why: 'room', i, side: 'over' }); } else if (head + cf.d.h <= above + 1 && !(wide && floor.z1 > head + 1) && free1(head)) got.over = add(head, 'over'); else miss.push({ why: 'room', i, side: 'over' });
      for (const m of full) if (m.why === 'mid' && clash(m.z0, m.z1, o, i)) { cuts.get(m).push({ x0: b.x0, x1: b.x1 }); miss.push({ why: 'cut', z: m.z0, i, bay: b }); }
    }
  }
  open.forEach((o, i) => { if (!framed.has(i) && full.some((d) => d.z0 < o.sill + o.h - 1 && o.sill + 1 < d.z1)) miss.push({ why: 'room', i, side: o.sill < h ? 'under' : 'over' }); });
  const left = (b, c) => c.reduce((l, q) => l.flatMap((s) => (q.x0 < s.x1 && s.x0 < q.x1 ? [{ x0: s.x0, x1: q.x0 }, { x0: q.x1, x1: s.x1 }].filter((z) => z.x1 - z.x0 > 1) : [s])), [{ x0: b.x0, x1: b.x1 }]);
  const quarter = (tie) => small && tie === '1/4', most = (hc, o) => N.tieSpacing({ t, hc, Av: 2 * barFor(o.tie).area, fy: tieFy(cf, o.tie), quarter: quarter(o.tie) }), lapOf = (o, a, b, one) => { const d = barFor(o.bar).db; return N.lapOf({ db: d, fc: cf.fc, fy: cf.fy, c: Math.max(d / 2, Math.min(cf.k.cover + barFor(o.tie).db + d / 2, (clearOf(a, b, o, cf.k.cover) + d) / 2)), one }); }, lapFor = { k: (one) => lapOf(cf.k, cf.k.along, X.across, one), d: () => lapOf(cf.d, Math.min(...full.map((d) => d.z1 - d.z0)), t, false) }, lapD = cf.d.lap ?? lapFor.d(), inset = insetOf(cf), hookK = hookOf(cf.k.bar), hookD = hookOf(cf.d.bar), fitsIn = (o, a, b) => tieFits(o.tie, a - 2 * cf.k.cover, b - 2 * cf.k.cover, cf.k.cover), deep = (o) => cf.k.cover + barFor(o.tie).db + barFor(o.bar).db / 2;
  const dalas = [...full, ...own].flatMap((d) => {
    const spans = d.bay === undefined ? bays.flatMap((b) => left(b, cuts.get(d).filter((q) => q.x0 < b.x1 && b.x0 < q.x1))) : [{ x0: bays[d.bay].x0, x1: bays[d.bay].x1 }]; if (!spans.length) return [];
    const runs = []; for (const s of spans) { const a = S.find((k) => near(k.x1, s.x0)), b = S.find((k) => near(k.x0, s.x1)), last = runs.at(-1); if (last && last.k && last.k === a) { last.x1 = b ? b.x1 : s.x1; last.k = b; } else runs.push({ x0: a ? a.x0 : s.x0, x1: b ? b.x1 : s.x1, a, k: b }); }
    const hh = d.z1 - d.z0, s = cf.d.s ?? most(hh, cf.d), high = hh / 2 - deep(cf.d) + hookD.tail + cf.k.cover, mz = (d.z0 + d.z1) / 2, turn = (d.why === 'floor' ? [1, -1] : [-1, 1]).find((q) => (q > 0 ? mz + high <= H + E : mz - high >= -E)) || 0, ties = !fitsIn(cf.d, hh, t) ? [] : spans.flatMap((q) => (q.x1 - q.x0 < 20 ? [] : q.x1 - q.x0 < PAIR ? [(q.x0 + q.x1) / 2] : evenly(q.x0 + FIRST_TIE, q.x1 - FIRST_TIE, s).at)), laps = runs.flatMap((q) => lapsAlong(q.x1 - q.x0 - 2 * inset, lapD, turn ? hookD.add : 0).flatMap((l) => l.map((v) => ({ x0: q.x0 + inset + v - lapD, x1: q.x0 + inset + v, n: cf.d.n / 2 })))).sort((p, q) => p.x0 - q.x0); if (!turn) miss.push({ why: 'hook', z: d.z0 }); else for (const q of runs) { if (!q.a) miss.push({ why: 'bare', z: d.z0, x: q.x0 }); if (!q.k) miss.push({ why: 'bare', z: d.z0, x: q.x1 }); }
    const under = d.why === 'floor' ? 0 : sum(open.filter((o) => near(o.sill + o.h, d.z0)), (o) => sum(spans, (q) => Math.max(0, Math.min(q.x1, o.at + o.w) - Math.max(q.x0, o.at))));
    return [{ id: idAt('d', d.z0) + (d.bay === undefined ? '' : '@' + Math.round(spans[0].x0)), type: '', key: JSON.stringify(['D', hh, t, cf.k.cover, cf.d.bar, cf.d.n, cf.d.tie, r3(s), cf.fc, cf.fy]), z0: r3(d.z0), z1: r3(d.z1), x0: r3(runs[0].x0), x1: r3(runs.at(-1).x1), h: r3(hh), across: t, why: d.why, spans: spans.map((q) => ({ x0: r3(q.x0), x1: r3(q.x1) })), runs: runs.map((q) => ({ x0: r3(q.x0), x1: r3(q.x1), ...(q.a && q.k ? {} : { bare: [!q.a, !q.k] }) })), ties: ties.map(r3), laps: laps.map((l) => ({ ...l, x0: r3(l.x0), x1: r3(l.x1) })), s: r3(s), turn, form: (2 * hh * sum(spans, (q) => q.x1 - q.x0) + under * t) / 1e6, ...(d.opening === undefined ? {} : { opening: d.opening }), from: d }];
  }).sort((p, q) => p.z0 - q.z0 || p.x0 - q.x0), dalaOf = (d) => (d ? dalas.find((q) => q.from === d)?.id : undefined);
  // the castillos
  const f0 = h, f1 = roof ?? H, one = cf.k.lapAt === 'all', lapK = cf.k.lap ?? lapFor.k(one), half = (f0 + f1) / 2, laps = !cf.k.lapAt || (one ? lapK : 2 * lapK) > f1 - f0 + E ? [] : one ? [{ z0: half - lapK / 2, z1: half + lapK / 2, n: cf.k.n }] : [{ z0: half - lapK, z1: half, n: cf.k.n / 2 }, { z0: half, z1: half + lapK, n: cf.k.n / 2 }];
  const hooked = cf.foot?.hook, foot = cf.foot?.into > 0 ? { into: cf.foot.into, hook: hooked && cf.foot.into >= footNeeds(cf.k, hooked) ? hooked : null } : null;
  const crown = [...S, ...dalas.filter((d) => d.z1 >= H - 1 && d.z0 <= H - inset - barFor(cf.k.bar).db).flatMap((d) => d.spans)], reach = (x, q) => { for (;;) { const s = crown.find((v) => (q > 0 ? v.x0 <= x + 1 && v.x1 > x + 1 : v.x1 >= x - 1 && v.x0 < x - 1)); if (!s) return x; x = q > 0 ? s.x1 : s.x0; } };   // how far the concrete goes on from a castillo where its hooks are
  const ks = P.K.map((k) => {
    const along = k.x1 - k.x0, s = cf.k.s ?? most(along, cf.k), zone = N.endZone(free, along, small); if (zone) zone.s = Math.min(cf.k.sEnd ?? zone.s, Math.max(s, cf.k.sEnd ?? 0));
    const T = tiesOf(f0, f1, { s, zone, most: most(along, cf.k), laps: laps.length ? [laps[0].z0, laps.at(-1).z1] : null, sLap: Math.min(N.lapTies(along), s), dalas: [[0, h], ...(roof === null ? [] : [[roof, H]])] }), fit = fitsIn(cf.k, along, X.across), side = along / 2 - deep(cf.k) + hookK.tail, toward = k.x < L / 2 - 1 ? 1 : -1, turn = [toward, -toward].find((q) => (q > 0 ? k.x + side <= reach(k.x1, 1) - cf.k.cover + E : k.x - side >= reach(k.x0, -1) + cf.k.cover - E)) || 0, ends = +(k.x0 <= 1) + +(k.x1 >= L - 1) - (k.line ? 1 : 0);
    if (!fit) { T.ties = []; T.zones = []; } if (!turn) { const i = open.findIndex((o) => o.at < k.x + side && k.x - side < o.at + o.w); miss.push({ why: 'hook', x: k.x, ...(i < 0 ? {} : { by: i + 1 }) }); }
    const form = (Math.max(0, 2 * along * H - sum(k.sides || [], (q) => q.n * q.t * q.h)) + Math.max(0, ends) * X.across * H + sum(open.filter((o) => near(o.at, k.x1) || near(o.at + o.w, k.x0)), (o) => o.h) * X.across) / 1e6;
    return { id: kid(k), type: '', key: JSON.stringify(['K', r3(along), X.across, cf.k.cover, cf.k.bar, cf.k.n, cf.k.tie, r3(H), T.zones, laps, foot, cf.fc, cf.fy]), x: r3(k.x), x0: r3(k.x0), x1: r3(k.x1), along: r3(along), across: X.across, z0: 0, z1: r3(H), why: k.why, with: [...k.with], ties: T.ties, zones: T.zones, laps: laps.map((l) => ({ z0: r3(l.z0), z1: r3(l.z1), n: l.n })), foot, turn, form, s, zone };
  });
  // the panels of pieces
  const M = w.piece.l + w.head, panels = bays.flatMap((b) => {
    const D = dalas.filter((d) => d.spans.some((q) => Math.min(q.x1, b.x1) - Math.max(q.x0, b.x0) > 1)), zs = [0, ...D.flatMap((d) => [d.z0, d.z1]), H], out = [];
    for (let i = 0; i < zs.length; i += 2) put(b.x0, b.x1, zs[i], zs[i + 1]);
    for (const d of D) for (const c of cuts.get(d.from) || []) if (c.x0 > b.x0 - 1 && c.x1 < b.x1 + 1) put(c.x0, c.x1, d.z0, d.z1);   // an opening with a castillo missing beside it: what is left of the height of the dala, under its sill or over its head
    return out;
    function put(x0, x1, z0, z1) {
      if (z1 - z0 < 1) return; const wide = x1 - x0, high = z1 - z0, in1 = open.flatMap((o, n) => { const x = Math.max(0, o.at - x0), e = Math.min(wide, o.at + o.w - x0), z = Math.max(0, o.sill - z0), q = Math.min(high, o.sill + o.h - z0); return e - x > 1 && q - z > 1 ? [{ n, o: { kind: o.kind, at: r3(x), sill: r3(z), w: r3(e - x), h: r3(q - z) } }] : []; });
      if (in1.some(({ o }) => o.at <= 1 && o.sill <= 1 && o.w >= wide - 2 && o.h >= high - 2)) return;
      const small1 = { a: [0, 0], b: [r3(wide), 0], z0: 0, z1: r3(high), piece: w.piece, joint: w.joint, head: w.head, bond: w.bond, start: typeof w.start === 'number' ? r3((((w.start - x0) % M) + M) % M) : w.start, ...(in1.length ? { open: in1.map((q) => q.o) } : {}), ...(w.mortar ? { mortar: w.mortar } : {}) };
      out.push({ bay: b.i, x0: r3(x0), x1: r3(x1), z0: r3(z0), z1: r3(z1), w: small1, open: in1.map((q) => q.n), get lay() { return layOf(small1); } });
    }
  });
  const shared = P.shared.map((q) => ({ id: kid(q), x0: r3(q.x0), x1: r3(q.x1), x: r3(q.x), of: q.wall.id, k: kid(q.of) }));
  const crossings = (A.near.get(w) || []).map(({ v, m, own: mine }) => { const k = m.ok ? P.at.get(v) : null; return { with: v.id, kind: m.kind, own: mine, k: k ? kid(k) : null, done: !!k, ...(k ? {} : { why: m.ok ? 'removed' : m.why }) }; });
  const openings = open.map((o, i) => { const q = rim.get(i), l = S.find((k) => near(k.x1, o.at)), r = S.find((k) => near(k.x0, o.at + o.w)), u = dalaOf(q?.under), v = dalaOf(q?.over); return { i, framed: framed.has(i), ...(framed.has(i) ? { ...(l ? { left: kid(l) } : {}), ...(r ? { right: kid(r) } : {}), ...(u ? { under: u } : {}), ...(v ? { over: v } : {}) } : {}) }; });
  const core = { w, L: r3(L), H: r3(H), t, free: r3(free), small, given: !!cf.class, limit: r3(limit), foot, ks, ds: dalas, bays, panels, shared, crossings, openings };
  const thickOf = new Map((A.near.get(w) || []).map((q) => [q.v.id, q.v.piece.t])), least = (q) => Math.min(q.x1 - q.x0, lineOf(q.wall).across);
  core.checks = checksOf(core, { S, miss, rim, full, most, lapFor, lapK, lapD, kid, fitsIn, wallOf: (k) => Math.max(t, ...k.with.map((v) => thickOf.get(v) || 0)), lent: P.shared.map((q) => [kid(q), least(q.of)]) });
  for (const k of ks) { delete k.s; delete k.zone; } for (const d of dalas) delete d.from;
  return core;
}
/** Where the bars of a run that are too long end: of half of them, and of the other half. [] when one piece goes through. Each next piece begins a lap before. A: out to out; add: what a hook at each end makes them longer. */
export function lapsAlong(A, lap, add = 0) {
  if (A + 2 * add <= STOCK + 1e-6) return []; const most = Math.min(BAR_MOST, Math.floor((STOCK - add) / 50 + 1e-9) * 50), go = (x) => { const out = []; while (x < A - 1e-6) { out.push(x); x += most - lap; } return out; };
  return [go(Math.min(most, A - lap)), go(BAR_MOST / 2)];
}

// ---------------------------------------------------------------- what the norm asks

/** Least clear distance of the n bars of a section a × b: the corners, and the rest on the two long sides. */
function clearOf(a, b, { n, tie, bar }, cover) { const q = 2 * (cover + barFor(tie).db), d = barFor(bar).db, m = (n - 4) / 2, [s, l] = [Math.min(a, b) - q, Math.max(a, b) - q]; return Math.min(s - 2 * d, (l - (m + 2) * d) / (m + 1)); }

function checksOf(C, { S, miss, rim, full, most, lapFor, lapK, lapD, kid, fitsIn, wallOf, lent }) {
  const { w, small, t, free, ks, ds } = C, cf = w.conf, out = [], W = { kind: 'wall' };
  const say = (id, status, o = {}, rule = id) => out.push({ id, clause: N.RULES[rule]?.clause || '', state: N.RULES[rule]?.state || 'proposal', status, ...o });
  const least = (id, found, need, unit, o = {}, rule) => say(id, found >= need - 1e-6 ? 'meets' : 'not', { found, need, lim: 'least', unit, at: W, ...o }, rule), atMost = (id, found, need, unit, o = {}, rule) => say(id, found <= need + 1e-3 ? 'meets' : 'not', { found, need, lim: 'most', unit, at: W, ...o }, rule), gapOf = (v) => v.slice(1).reduce((m, z, i) => Math.max(m, z - v[i]), 0);
  const sizes = (l, key) => [...new Map(l.map((x) => [key(x), x]).reverse()).values()].reverse(), worst = (l, f) => { const from = out.length; for (const x of l) f(x); const mine = out.splice(from), by = new Map(); for (const c of mine) { const had = by.get(c.id); if (!had || (had.status === 'meets' && c.status !== 'meets')) by.set(c.id, c); } out.push(...by.values()); };   // of several of one kind, the one that does not meet
  least('thick', t, N.thickness(small), 'mm'); atMost('slender', free / t, N.slender, 'ratio');
  if (S.length > 1) { let d = 0, k = S[0]; S.forEach((q, i) => { if (i && q.x - S[i - 1].x > d) { d = q.x - S[i - 1].x; k = q; } }); atMost('k-space', r3(d), C.limit, 'mm', { at: { kind: 'k', id: kid(k) } }); }
  worst(sizes(ks, (k) => k.along + '|' + k.across + '|' + (k.why === 'cross') + '|' + wallOf(k)), (k) => {
    const q = N.castilloSize(small, t), at = { kind: 'k', id: k.id }, cross = k.why === 'cross' && Math.min(k.along, k.across) < q.along, tk = cf.k, [lo, hi] = [Math.min(k.along, k.across), Math.max(k.along, k.across)];
    say('k-size', (cross ? hi >= q.along && lo >= q.across : k.along >= q.along - 1e-6 && k.across >= q.across - 1e-6) ? 'meets' : 'not', { found: [k.along, k.across], need: [q.along, q.across], lim: 'least', unit: 'size', at }, cross ? 'k-size-cross' : 'k-size'); least('k-wall', lo, wallOf(k), 'mm', { at });
    least('steel-k', r3(tk.n * barFor(tk.bar).area), r3(N.leastSteel(cf.fc, cf.fy, k.along, k.across)), 'mm2', { at }); if (!fitsIn(tk, k.along, k.across)) say('tie-fit', 'not', { at, vars: { bar: tk.tie } }, 'tie-k'); else atMost('tie-k', r3(Math.max(k.s, gapOf(k.ties))), r3(most(k.along, tk)), 'mm', { at }); if (k.zone && k.ties.length) atMost('tie-end', r3(k.zone.s), k.along / 2, 'mm', { at, vars: { len: N.endZone(free, k.along, small).len } });
    atMost('bar-most', barFor(tk.bar).db, N.mostBar(lo), 'mm', { at }); least('clear', r3(clearOf(k.along, k.across, tk, tk.cover)), N.clear(barFor(tk.bar).db), 'mm', { at });
  });
  for (const [id, side] of lent) if (side < t - 1e-6) least('k-wall', r3(side), t, 'mm', { at: { kind: 'k', id } });   // one of another wall, in this one
  worst(sizes(ds, (d) => d.h), (d) => { const q = N.dalaSize(small, t), at = { kind: 'd', id: d.id }; say('d-size', d.h >= q.h - 1e-6 && d.across >= q.across - 1e-6 ? 'meets' : 'not', { found: [d.h, d.across], need: [q.h, q.across], lim: 'least', unit: 'size', at }); least('d-wall', d.across, t, 'mm', { at }); least('steel-d', r3(cf.d.n * barFor(cf.d.bar).area), r3(N.leastSteel(cf.fc, cf.fy, d.h, d.across)), 'mm2', { at }); if (!fitsIn(cf.d, d.h, d.across)) say('tie-fit-d', 'not', { at, vars: { bar: cf.d.tie } }, 'tie-d'); else atMost('tie-d', d.s, r3(most(d.h, cf.d)), 'mm', { at }); atMost('bar-most-d', barFor(cf.d.bar).db, N.mostBar(Math.min(d.h, d.across)), 'mm', { at }, 'bar-most'); least('clear-d', r3(clearOf(d.h, d.across, cf.d, cf.k.cover)), N.clear(barFor(cf.d.bar).db), 'mm', { at }, 'clear'); });
  if (full.length > 1) atMost('d-space', r3(Math.max(...full.slice(1).map((d, i) => (d.z0 + d.z1 - full[i].z0 - full[i].z1) / 2))), N.DALA_MOST, 'mm');
  least('concrete', cf.fc, N.LEAST_FC, 'MPa'); { const q = N.cover(), need = Math.max(q.tie, q.bar - Math.min(barFor(cf.k.tie).db, barFor(cf.d.tie).db)); least('cover', cf.k.cover, r3(need), 'mm'); }
  if (cf.k.lapAt && ks.length) {
    const one = cf.k.lapAt === 'all', at = { kind: 'k', id: ks[0].id }; atMost('lap-place', one ? lapK : 2 * lapK, r3(free / 3), 'mm', { at }); if (!ks[0].laps.length) say('lap-none', 'note', { at }); else { least('lap-short', lapK, lapFor.k(one), 'mm', { at }); if (ks[0].ties.length) atMost('tie-lap', Math.min(ks[0].along / 2, ks[0].s), ks[0].along / 2, 'mm', { at }); if (one) say('lap-half', 'note', { at }); }
  }
  if (ds.some((d) => d.laps.length)) { const at = { kind: 'd', id: ds.find((d) => d.laps.length).id }; least('lap-short-d', lapD, lapFor.d(), 'mm', { at }, 'lap-short'); atMost('lap-dala', ds.some((d) => d.laps.some((l, i) => i && l.x0 < d.laps[i - 1].x1 - E)) ? 100 : 50, 50, 'pct', { at }); }
  for (const o of C.openings) { const at = { kind: 'open', id: o.i }, v = w.open[o.i], few = Math.max(v.w, v.h) <= N.framed(small); if (o.framed && o.left && o.right && o.over && (o.under || rim.get(o.i).cut)) say('open-frame', 'meets', { at, vars: { n: o.i + 1 } }, few ? 'open-many' : 'open-frame'); }
  const jamb = new Set(miss.filter((m) => m.why === 'jamb').map((m) => m.i)); (w.open || []).forEach((o, i) => { const k = S.find((q) => q.x0 < o.at + o.w - 1 && o.at + 1 < q.x1), at = { kind: 'open', id: i }; if (k) say('open-hit', 'not', { at, vars: { n: i + 1, x: r3(k.x) } }, 'open-frame'); else if (jamb.has(i)) say('open-jamb', 'not', { at, vars: { n: i + 1 } }, 'open-frame'); });
  const once = new Set(); for (const m of miss) {
    const key = m.why + '|' + (m.i ?? '') + '|' + (m.side ?? '') + '|' + Math.round(m.x ?? m.z ?? 0) + '|' + Math.round(m.z ?? 0); if (once.has(key)) continue; once.add(key); const at = m.i === undefined ? W : { kind: 'open', id: m.i }, x = m.x === undefined ? undefined : r3(m.x);
    if (m.why === 'off') say('removed', 'not', { at, vars: { x } }, m.was === 'open' ? 'open-frame' : 'k-place'); else if (m.why === 'end') say('end-room', 'not', { at }, 'k-place'); else if (m.why === 'hand') say('hand-room', 'note', { at, vars: { x, by: m.by, ...(m.i === undefined ? {} : { n: m.i + 1 }) } }); else if (m.why === 'none') say('off-none', 'note', { at, vars: { x } });
    else if (m.why === 'room') say('open-room', 'not', { at, vars: { n: m.i + 1, side: m.side } }, 'open-frame'); else if (m.why === 'door') say('door-dala', 'note', { at, vars: { n: m.i + 1, h: cf.d.h } }, 'd-place'); else if (m.why === 'level') say('level-room', m.by ? 'note' : 'not', { at, vars: { z: r3(m.z), ...(m.by ? { by: m.by, ...(m.i === undefined ? {} : { n: m.i + 1 }) } : {}) } }, 'd-place'); else if (m.why === 'hook') say('hook-room', 'note', { at, vars: m.x === undefined ? { z: r3(m.z), side: 'd' } : { x, side: 'k', ...(m.by ? { n: m.by } : {}) } }); else if (m.why === 'bare') say('hook-end', 'note', { at, vars: { z: r3(m.z), x } });
    else if (m.why === 'cut') { const l = ds.filter((d) => d.spans.some((q) => Math.min(q.x1, m.bay.x1) - Math.max(q.x0, m.bay.x0) > 1)).map((d) => (d.z0 + d.z1) / 2), far = gapOf(l), vars = { n: m.i + 1, z: r3(m.z) }; if (far > N.DALA_MOST + 1e-3) atMost('level-cut', r3(far), N.DALA_MOST, 'mm', { at, vars }, 'd-space'); else say('level-cut', 'note', { at, vars }, 'd-place'); }
  }
  for (const c of C.crossings) if (!c.done) say('cross', 'note', { at: W, vars: { with: c.with, why: c.why } });
  if (!C.foot) say('foot', 'note', { at: W }); if (cf.foot?.hook && !C.foot?.hook) say('foot-hook', 'note', { at: W, vars: { into: cf.foot.into, need: footNeeds(cf.k, cf.foot.hook) } }); if (!C.given) say('no-class', 'note', { at: W });
  return out;
}

// ---------------------------------------------------------------- over all of them

const cores = new WeakMap(), whole = new WeakMap(), alone = new WeakMap();
/** The list with this wall in it, also when it is one that somebody is still typing. */
function listWith(w, walls = []) { if (walls.includes(w)) return walls; let l = alone.get(w); if (!l || l.from !== walls) { const i = walls.findIndex((v) => v.id === w.id); l = { from: walls, list: i < 0 ? [...walls, w] : walls.map((v, k) => (k === i ? w : v)) }; alone.set(w, l); } return l.list; }
function coreOf(w, A) {
  const deps = depsOf(w, A), before = deps.filter((v) => A.rank(v, w) < 0).length, had = cores.get(w); if (had && had.before === before && had.deps.length === deps.length && had.deps.every((v, i) => v === deps[i])) return had.core;
  const core = make(w, A); cores.set(w, { deps, before, core }); return core;
}
export function typesOf(walls) {
  const A = lookAt(walls); if (A.types) return A.types;
  const out = new Map(), n = { K: 0, D: 0 }, put = (c, key) => { if (!out.has(key)) out.set(key, c + '-' + ++n[c]); };
  for (const w of A.list) { const C = coreOf(w, A); for (const k of C.ks) put('K', k.key); for (const d of C.ds) put('D', d.key); } A.types = out; return out;
}
export function confinedOf(w, walls) {
  const list = listWith(w, walls), A = lookAt(list), core = coreOf(w, A), T = typesOf(list), named = [...core.ks, ...core.ds].map((x) => T.get(x.key)), sign = named.join(), had = whole.get(core); if (had && had.sign === sign) return had.C;
  let rows, advice; const ks = core.ks.map((k, i) => ({ ...k, type: named[i] })), ds = core.ds.map((d, i) => ({ ...d, type: named[ks.length + i] }));
  const C = seal({ ...core, ks, ds, get rows() { return (rows ||= seal(rowsOf(core))); }, get advice() { if (advice === undefined) advice = seal(adviceOf(core)); return advice; } }); whole.set(core, { sign, C }); return C;
}
function rowsOf({ bays, panels, openings, w }) {
  const plain = bays.find((b) => !openings.some((o) => o.framed && w.open[o.i].at < b.x1 - 1 && b.x0 + 1 < w.open[o.i].at + w.open[o.i].w)); if (!plain) return [];
  let n = 0; return panels.filter((p) => p.bay === plain.i).flatMap((p) => p.lay.courses.map((c) => ({ n: ++n, z0: r3(p.z0 + c.z0), z1: r3(p.z0 + c.z1) })));
}
function adviceOf(C) {
  if (C.shared.length || C.ks.some((k) => k.why !== 'end' && k.why !== 'between') || C.ks.length !== C.bays.length + 1 || C.openings.some((o) => o.framed)) return null;
  const lineOfBay = (q, b) => advise({ ...q.panels.find((p) => p.bay === b.i).w, z1: 2 * (q.w.piece.h + q.w.joint), open: undefined }), clean = (q) => q.bays.every((b) => !lineOfBay(q, b).cut); if (clean(C)) return null;
  const next = (q, k) => { const l = q.bays.map((b) => { const r = lineOfBay(q, b); return r.cut ? r[k] : b.x1 - b.x0; }); return l.includes(null) ? null : r3(sum(l, (v) => v) + sum(q.ks, (v) => v.along)); };
  const at = (k) => {   // a wall of that length may have other castillos, and so other runs: it is worked out and looked at, and the search goes on from there
    let q = C; for (let n = 0; n < 12; n++) { const v = next(q, k), s = v === null ? 0 : v / C.L; if (!s || (k === 'lower' ? v >= q.L - 1 : v <= q.L + 1)) return null; const w = { ...C.w, b: [0, 1].map((i) => C.w.a[i] + (C.w.b[i] - C.w.a[i]) * s), open: undefined }; q = make(w, lookAt([w])); if (q.ks.length !== q.bays.length + 1 || !q.bays.length) return null; if (clean(q)) return v; }
    return null;
  };
  const r = { lower: at('lower'), upper: at('upper') }; return r.lower === null && r.upper === null ? null : r;
}
export const neighbours = (w, walls) => { const list = listWith(w, walls), deps = new Set(depsOf(w, lookAt(list))); return list.filter((v) => deps.has(v)); };
export const solved = (a, b, walls) => a.way === 'confined' && b.way === 'confined' && !!confinedOf(a, walls).crossings.find((c) => c.with === b.id)?.done;
export const frameOf = (w) => { const X = lineOf(w); return { at: (x, off = 0, z = 0) => [...X.P(x, off), w.z0 + z] }; };
export function splitConf(conf, s) { const half = (f, by) => { const { at, off, ...c } = conf, l = (v) => (v || []).filter(f).map((x) => r3(x - by)), a = l(at), o = l(off); return { ...c, ...(a.length ? { at: a } : {}), ...(o.length ? { off: o } : {}) }; }; return [half((x) => x < s, 0), half((x) => x >= s, s)]; }

const ASKED = new Set(['foot', 'no-class', 'cross', 'door-dala', 'off-none', 'hand-room', 'level-room', 'hook-room', 'hook-end', 'foot-hook']);
export function confinedProblems(walls) {
  const out = [], put = (code, ids, w, c, more = 0) => out.push({ code, ids, text: masName(w, walls) + ': ' + [checkText(c, walls), checkDo(c)].filter(Boolean).join(' ') + (more ? ' ' + tr('mas.conf.also', { n: more }) : '') });
  for (const w of walls) {
    if (w.way !== 'confined') continue; const C = confinedOf(w, walls), by = new Map(); for (const c of C.checks) { const k = c.id + '|' + c.status; if (c.status !== 'meets' && c.id !== 'cross') (by.get(k) || by.set(k, []).get(k)).push(c); }
    for (const l of by.values()) if (l[0].status === 'not' || ASKED.has(l[0].id)) put(l[0].status === 'not' ? 'mas-conf' : 'mas-conf-note', [w.id], w, l[0], l.length - 1);
    for (const c of C.checks) if (c.id === 'cross' && C.crossings.find((q) => q.with === c.vars.with).own) put('mas-conf-note', [w.id, c.vars.with], w, c);
  }
  return out;
}

// ---------------------------------------------------------------- counts

export function confinedCount(w, walls) {
  const c = { whole: 0, half: 0, cuts: [], pieces: 0, m2: 0, mortar: w.mortar ? 0 : null }, by = new Map();
  for (const p of confinedOf(w, walls).panels) { const q = countOf(p.w); c.whole += q.whole; c.half += q.half; c.pieces += q.pieces; c.m2 += q.m2; if (w.mortar) c.mortar += q.mortar; for (const x of q.cuts) { const k = x.l + 'x' + x.h, had = by.get(k); if (had) had.n += x.n; else by.set(k, { ...x }); } }
  c.cuts = [...by.values()].sort((p, q) => q.l - p.l || q.h - p.h); return c;
}
export const confinedSmall = (w, walls) => [...new Set(confinedOf(w, walls).panels.flatMap((p) => smallOf(p.w)))];
export function confinedFill(w, walls) {
  const by = new Map(); for (const p of confinedOf(w, walls).panels) for (const f of p.lay.fill) { const q = { n: f.n, h: f.h, ...(f.over === undefined ? {} : { over: p.open[f.over] }), ...(f.under === undefined ? {} : { under: p.open[f.under] }) }; by.set(JSON.stringify(q), q); }
  return [...by.values()];
}
export function confinedQty(w, walls) {
  const C = confinedOf(w, walls), rows = new Map(), put = (type, size, n, len, form) => { const r = rows.get(type) || rows.set(type, { type, n: 0, size, len: 0, m3: 0, form: 0 }).get(type); r.n += n; r.len += len; r.m3 += size[0] * size[1] * len / 1e9; r.form += form; };
  for (const k of C.ks) put(k.type, [k.along, k.across], 1, k.z1 - k.z0, k.form); for (const d of C.ds) put(d.type, [d.h, d.across], 1, sum(d.spans, (q) => q.x1 - q.x0), d.form);
  const all = [...rows.values()], K = all.filter((r) => r.type[0] === 'K'), D = all.filter((r) => r.type[0] === 'D'), of = (l, k) => sum(l, (r) => r[k]);
  return { fc: w.conf.fc, castillos: { n: of(K, 'n'), m3: of(K, 'm3'), form: of(K, 'form') }, dalas: { n: of(D, 'n'), m: of(D, 'len') / 1000, m3: of(D, 'm3'), form: of(D, 'form') }, m3: of(all, 'm3'), form: of(all, 'form'), rows: all };
}
/** The concrete of these walls by type, castillos first, as text in the units in use. A total is that of the rows as they are printed: a person who adds them up finds it. walls: those of the whole job. */
export function confinedSaid(list, walls) {
  const ft = dimStyle().units === 'ftin', by = new Map(), m3 = (v) => (ft ? v / YD3 : v).toFixed(3), all = (l, k, n) => sum(l, (r) => Number(r[k])).toFixed(n);
  for (const w of list) { const q = confinedQty(w, walls); for (const r of q.rows) { const had = by.get(r.type); if (had) for (const k of ['n', 'len', 'm3', 'form']) had[k] += r[k]; else by.set(r.type, { ...r, fc: q.fc }); } }
  const rows = [...by.values()].sort((a, b) => b.type.localeCompare(a.type, 'en', { numeric: true }) * (a.type[0] === b.type[0] ? -1 : 1)).map((r) => ({ ...r, m3: m3(r.m3), form: areaText(r.form) })); return { rows, m3: all(rows, 'm3', 3), form: all(rows, 'form', 2) };
}
