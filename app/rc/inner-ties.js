/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — codes only */
/**
 * inner-ties.js — the ties of the bars between the corners of a column or a pedestal: what is stored of them, which bars they hold, and the crossties as bars. No DOM. mm.
 *
 *   ties.inner = { k: 'rule' | 'each' | 'list' | 'hoops', w?: [i], d?: [i], ends?: 135 }       absent: none in a column; in a pedestal what `cross` says
 *     rule: every other bar, or each where they stand far apart · each: all of them · list: crossties at the bars given · hoops: further closed ties round the bars given, two by two (hoops.js)
 *     w, d: numbers of the bars of a side along the width and along the depth, counted from one corner bar (0): 1 to the last but one; only with list and hoops
 *     ends: 135: a crosstie has that hook at both ends
 *   innerDropped: n     how many of them could not be kept (the bar is not there any more, or it could not be read), until somebody chooses again
 *
 *   cleanInner(raw, nw, nd, had = 0) → { inner: record | null, dropped }     untrusted input; dropped: with those that were lost before (had)
 *   flipInner(inner, nw, nd, w, d) → the same ties counted from the other end of the width (w) and of the depth (d)
 *
 *   wanted(inner, nw, nd, gapW, gapD, ec = 0) → { w: [i], d: [i] }       the bars to be held by a crosstie or a further closed tie; gapW, gapD: clear between two of the bars of a side; ec: 0, or by EN 1992-1-1 the diameter of the bars
 *   freeBars(n, gap, held, ec = 0) → [i]                         the bars of a side that ACI 318-19 25.7.2.3, or EN 1992-1-1 9.5.3 (6), wants held and are not; held: the numbers of those that are, beside the corners
 *   crosstie(o, along, across, run, off, b, q, rc, code, { flip, both, seat }) → its vertices        its dimensions: bars.js outDims('X', …)
 *   crossFit(set, { bars, box, q, rc, slack }) → { bad: [i], why: 'cover' | 'bar' | 'tie', mm } | null     do the crossties of one level fit: in the cover, beside the bars and beside each other
 *   columnTies(K) → { ties: [{ level, side: 'w' | 'd', i, pts, ring?: [i, j] }], want, held, free, fit, rings, bent, stack, top, over }    those of a column at each of its ties (elements.js); with ring a
 *                    further closed tie; rings: { w, d } what ringFit found, with the bars of those that do not fit
 *                    over: at how many of its ties, at the foot, the others lie over it
 *                    spans, deep: from where to where each of its ties reaches with the others that lie against it, and how far those go down from it
 *                    top: { n, of } | null     how many of its ties, the topmost, have none: the bars bend into their hooks there, and under the bends the ties before have taken the place
 *
 * A crosstie holds the two bars it goes round, one on each face: a hook of 135° at one end and one of 90° at the other, both round a bar, the 90° ones turned end for end from one tie to the
 * next (ACI 318-19 25.3.5), and in a column also from one crosstie to the next round the section.
 */
import { hookTail, tessellate } from './bars.js';
import { ringsOf, ringPts, ringLayers } from './hoops.js';
import { crossTiesNeeded, farFromHeld } from './crossties.js';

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

/** By the rule: what the code wants held (crossties.js). */
export function wanted(inner, nw, nd, gapW, gapD, ec = 0) {
  const pick = (n, gap, key) => {
    const all = Array.from({ length: Math.max(0, n - 2) }, (_, i) => i + 1);
    return inner.k === 'each' ? all : inner.k === 'list' || inner.k === 'hoops' ? all.filter((i) => inner[key].includes(i)) : crossTiesNeeded(n, gap + ec, ec, ec ? 'ec2' : 'aci');
  };
  return inner ? { w: pick(nw, gapW, 'w'), d: pick(nd, gapD, 'd') } : { w: [], d: [] };
}

/** ACI: a bar that is not held stands between two that are, and no more than 150 mm clear of each of them. */
export function freeBars(n, gap, held, ec = 0) {
  if (ec) return farFromHeld(n, gap + ec, held).free;
  const at = (i) => i === 0 || i === n - 1 || held.includes(i);
  return Array.from({ length: n }, (_, i) => i).filter((i) => !at(i) && !(at(i - 1) && at(i + 1) && gap <= 150 + 1e-6));
}

/**
 * A crosstie beside the bar at `off` across it. run: from the middle line of one hook to that of the other. As in a tie, a hook of 135° begins past the corner, so that its arc touches the
 * outside. flip: end for end · both: 135° at both ends · seat: it stands off so far that the bar, thinner than the bend, lies at the hook's side and not in its bend (a pedestal's does not).
 */
export function crosstie(o, along, across, run, off, b, q, rc, code, { flip = false, both = false, seat = false } = {}) {
  if (off > 0) { across = across.map((v) => -v); off = -off; }   // its tails turn toward the middle, away from the cover
  const beside = (b.db + q.db) / 2, sg = flip ? -1 : 1, y0 = off - (seat ? Math.max(beside, rc) : beside), P = (x, y) => o.map((v, k) => v + along[k] * x * sg + across[k] * (y0 + y));
  const s = (hookTail(q, 135, code, 'tie').value + rc * Math.tan(67.5 * Math.PI / 180)) * Math.SQRT1_2, end = hookTail(q, 90, code, 'tie').value + rc, x = run / 2, past = Math.SQRT2 * rc;
  return [P(-x - past + s, s), P(-x - past, 0), ...(both ? [P(x + past, 0), P(x + past - s, s)] : [P(x, 0), P(x, end)])];
}

const near = (p, a, b) => { const x = b[0] - a[0], y = b[1] - a[1], l = x * x + y * y, t = l ? Math.max(0, Math.min(1, ((p[0] - a[0]) * x + (p[1] - a[1]) * y) / l)) : 0; return Math.hypot(p[0] - a[0] - t * x, p[1] - a[1] - t * y); };
const crosses = (a, b, c, d) => { const s = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]); return s(a, b, c) * s(a, b, d) < 0 && s(c, d, a) * s(c, d, b) < 0; };
const apart = (a, b, c, d) => (crosses(a, b, c, d) ? 0 : Math.min(near(a, c, d), near(b, c, d), near(c, a, b), near(d, a, b)));
const EPS = 1;   // mm: bars that touch are drawn with straight pieces for their bends

/**
 * set: [{ i, pts (on the section: [x, y, …]) }] of one side at one level, all in one plane · bars: [{ x, y, db }] every bar that stands there · box: [x, y] half the section inside the cover
 * slack: how far a bar may stand in a crosstie (a pedestal's lie a little in its bends, as they were always drawn).
 */
export function crossFit(set, { bars, box, q, rc, slack = 0 }) {
  const lines = set.map(({ i, pts }) => ({ i, p: tessellate(pts, rc, 8) })), bad = new Set(); let worst = null;
  const say = (i, why, mm) => { bad.add(i); if (!worst || mm > worst.mm) worst = { why, mm }; };
  lines.forEach(({ i, p }, n) => {
    const out = Math.max(...p.map((v) => Math.max(Math.abs(v[0]) - box[0], Math.abs(v[1]) - box[1]))) + q.db / 2; if (out > EPS) say(i, 'cover', out);
    for (const b of bars) {
      const need = (b.db + q.db) / 2; let has = Infinity; for (let k = 1; k < p.length; k++) has = Math.min(has, near([b.x, b.y], p[k - 1], p[k]));
      if (need - has > EPS + slack) say(i, 'bar', need - has);
    }
    const tail = (e) => (e ? p.slice(-9) : p.slice(0, 9)), clash = (a, b) => { let has = Infinity; for (let k = 1; k < a.length; k++) for (let m = 1; m < b.length; m++) has = Math.min(has, apart(a[k - 1], a[k], b[m - 1], b[m])); return q.db - has; };
    const self = clash(tail(0), tail(1)); if (self > EPS) say(i, 'tie', self);
    for (const o of lines.slice(n + 1)) { const m = clash(p, o.p); if (m > EPS) { say(i, 'tie', m); say(o.i, 'tie', m); } }
  });
  return bad.size ? { bad: [...bad].sort((a, b) => a - b), ...worst } : null;
}

/** The crossties of one side in one layer or, where bars stand so near that the hooks of neighbors would meet, every other one in a layer of its own → { lie: [[i]], f } (look(list) → crossFit's answer) */
export function inLayers(all, look) {
  const f = look(all); if (!f || all.length < 2) return { f, lie: [all] };
  const two = [0, 1].map((r) => all.filter((_, m) => m % 2 === r)), g = two.map(look).filter(Boolean);
  if (g.reduce((v, q) => v + q.bad.length, 0) >= f.bad.length) return { f, lie: [all] };
  return { lie: two, f: g.length ? { ...g.reduce((a, b) => (b.mm > a.mm ? b : a)), bad: g.flatMap((q) => q.bad).sort((a, b) => a - b) } : null };
}

/**
 * K = { P (x, y, z) → point, ex, ey, xs, ys (the bars of a side along the width, along the depth), box ([x, y] half the section inside the cover), clear ([along the width, along the depth, ec of wanted]),
 *       b, q (the column's bar, the tie's), rc, code, hook (of its own closed tie: 90 | 135), inner, zs (its ties), hi (the highest a crosstie may reach: where the bars begin to bend into their hooks), bars ([{ x, y, db }] at any level), from (how many ties of the column stand under zs: the hooks go on turning end for end), place (z → { P, xs, ys, box } of a crosstie at height z, where the bars are not upright; absent: the same at every height) }
 * At each tie the further closed ties of one side lie right under it, then those of the other, then the crossties of one side and those of the other; at the foot, where there is no concrete under the tie for them, all go over it.
 */
export function columnTies({ P, ex, ey, xs, ys, box, clear, b, q, rc, code, hook = 135, inner, zs, hi, bars, from = 0, place = null }) {
  const want = wanted(inner, xs.length, ys.length, ...clear), both = inner?.ends === 135, sides = [], ties = [], fit = {}, rings = {}, bent = [], held = { w: [], d: [] }, cut = Object.fromEntries(['w', 'd'].map((s) => [s, inner?.k === 'hoops' ? ringsOf(want[s]) : { rings: [], cross: want[s] }]));
  for (const [side, along, across, half, at, u, v] of [['w', ey, ex, box[1], xs, [0, 1, 0], [1, 0, 0]], ['d', ex, ey, box[0], ys, [1, 0, 0], [0, 1, 0]]]) {
    const run = 2 * half - q.db; if (!want[side].length) continue;
    if (run < 2 * rc) { bent.push(side); continue; }   // its two bends do not fit between the faces: there is no such bar
    sides.push({ side, along, across, run, at, u, v, half });
  }
  const turn = new Map(); for (const S of sides) for (const i of cut[S.side].cross) turn.set(S.side + i, turn.size);   // round the section
  const one = (S, i, k, o, along = S.along, across = S.across) => crosstie(o, along, across, S.run, S.at[i], b, q, rc, code, { flip: (k + from + turn.get(S.side + i)) % 2 === 1, both, seat: true });
  const layers = [];   // [{ S, list, high, under }]: the crossties or the further closed ties of one layer, from the tie away; how many diameters high, and how many there are over it
  const put = (S, list, high, more = {}) => layers.push({ S, list, high, under: layers.reduce((n, l) => n + l.high, 0), ...more });
  const K = { b, q, rc, hook, tail: hookTail(q, hook, code, 'tie').value };
  for (const S of sides) {
    const R = cut[S.side].rings, { f, lie } = ringLayers(R, S, K, bars); if (f) rings[S.side] = { ...f, bad: f.bad.flatMap((n) => R[n]), all: f.all.map((g) => ({ ...g, bad: g.bad.flatMap((n) => R[n]) })) };
    held[S.side] = R.filter((_, n) => !f?.bad.includes(n)).flat(); for (const list of f?.why === 'bend' ? [] : lie) put(S, list.map((n) => R[n]), 2, { ring: true });
  }
  for (const S of sides) {
    if (!cut[S.side].cross.length) continue;
    const look = (list) => crossFit(list.map((i) => ({ i, pts: one(S, i, 0, [0, 0, 0], S.u, S.v) })), { bars, box, q, rc }), all = cut[S.side].cross;
    const { f, lie } = inLayers(all, look);
    if (f) fit[S.side] = f; held[S.side] = [...held[S.side], ...all.filter((i) => !f?.bad.includes(i))].sort((a, b) => a - b); for (const list of lie) put(S, list, 1);
  }
  const up = P(0, 0, 1).map((v, i) => v - P(0, 0, 0)[i]);
  const n = layers.reduce((v, l) => v + l.high, 0), spans = []; let bare = 0, above = 0;
  zs.forEach((z, k) => {
    const over = z - n * q.db - q.db / 2 < 0, top = Math.min(z - q.db, hi - q.db / 2), at = ({ under, high }) => (over ? z + (2 + under) * q.db : top - (under + high - 1) * q.db);   // a tie goes up by its own diameter from one hook to the other
    // under the bends of hooked bars, where they still stand at the face; not twice in one place
    const none = z - q.db / 2 > hi && spans.length > 0 && hi - n * q.db < spans.at(-1)[1]; if (none) { bare++; spans.push([z - q.db / 2, z + 1.5 * q.db]); return; } if (over && n) above++;
    const low = place?.(Math.min(...layers.map(at)));   // all of one level as long as the lowest needs: one bar in the list and not two that differ by a millimeter or three
    layers.forEach((l) => {
      const h = at(l), W = place?.(h), half = low?.box[l.S.side === 'w' ? 1 : 0], S = W ? { ...l.S, at: l.S.side === 'w' ? W.xs : W.ys, half, run: 2 * half - q.db } : l.S, o = (W?.P || P)(0, 0, h);
      for (const i of l.list) ties.push(l.ring ? { level: k, side: S.side, i: i[0], ring: i, pts: ringPts(o, up, ex, ey, S, i, K) } : { level: k, side: S.side, i, pts: one(S, i, k, o) });
    });
    const all = [z, z + q.db, ...layers.flatMap((l) => [at(l), at(l) + (l.high - 1) * q.db])]; spans.push([Math.min(...all) - q.db / 2, Math.max(...all) + q.db / 2]);
  });
  const stack = n ? Math.max(0, ...spans.slice(1).map((s, k) => spans[k][1] - s[0])) : 0;
  return { ties, want, held, free: { w: freeBars(xs.length, clear[0], held.w, clear[2]), d: freeBars(ys.length, clear[1], held.d, clear[2]) }, fit, rings, bent, stack: stack > EPS ? stack : 0, top: n && bare ? { n: bare, of: zs.length } : null, over: above, spans, deep: n * q.db };
}
