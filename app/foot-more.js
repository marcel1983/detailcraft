/* SPDX-License-Identifier: Apache-2.0 */
/**
 * foot-more.js — the bars a footing has beside those of rebar.js (records: foot-rec.js): mats lapped by the stock length, the top mat, starters of
 * further columns, pedestals. No DOM. mm. rebar.js footingBars asks for them; every group is as its own, and a set is either { origin, sDir, tDir }
 * or, for a tie or a crosstie, { pts } (the legs' vertices, bent at the group's `rc`).
 *
 *   lapOf(f, bar, { clear, top }) → { len, req, clause, auto, why }   the lap of a mat's bars; why: 'fc' (the concrete's strength cannot be read), 'big' (no laps)
 *   cutRun(f, b, run, legs, i, n, lap) → { pieces: [{ s, e, first, last }], issues }        one bar's pieces along its run
 *   upperMat(f, K), pedestalBars(f, K)      K = { frame, P, put }: groups in the footing's own axes
 *   pedestal(f, p) → what is needed of one: { n, at (its bars), zs { low, main, top }, lapNeed, lap, stand, cage, held, clear, … }
 *
 * The lap of a mat: every other bar is lapped further along (rc/laps.js, 'stagger'), so no more than half are lapped at one place. ASTM bars: ACI 318-19
 * class B (25.5.2.1), whatever the steel's area, as that is not known here; H bars: EN 1992-1-1 8.7.3 with half of them lapped.
 * Starters of a pedestal: the longer of the laps in tension (class B) and in compression (25.5.5.1), as the load is not known here.
 */
import { BARS, hookLeg, cutLength, layout } from './rebar.js';
import { planRun, cleanLapPlan } from './rc/laps.js';
import { pieces } from './rc/elements.js';
import { lap as lapLen, develop, roundUp } from './rc/anchorage.js';
import { bend, hookTail, closedTie, outDims, centerLength } from './rc/bars.js';
import { mpaOf } from './foot-rec.js';
import { t } from './i18n.js';

const STAGGER = cleanLapPlan({ mode: 'stagger' });
export const codeOf = (b) => (b.set === 'bs' ? 'ec2' : 'aci');
const spread = (a, b, n) => (n <= 1 ? [(a + b) / 2] : Array.from({ length: n }, (_, i) => a + (b - a) * i / (n - 1)));

export function lapOf(f, name, { clear = Infinity, top = false, cover = f.mat.cover } = {}) {
  const b = BARS.get(name), fc = mpaOf(f.concrete), typed = f.lap?.len > 0 ? f.lap.len : 0;
  if (!fc) return typed ? { len: typed, req: null, clause: '', auto: false, why: 'fc' } : { len: 0, req: null, clause: '', auto: true, why: 'fc' };
  const r = lapLen(b, { code: codeOf(b), fc, fy: f.fy, cover, clear, top, lapClass: 'B', lapPct: 50 });
  return { len: typed || roundUp(r.value), req: r.value, clause: r.clause, auto: !typed, why: r.noLap ? 'big' : null };
}
/** One bar's pieces along a run of `A` from outside to outside, its hooks' legs at both ends counted; the whole bar when it needs no lap or none can be made. */
export function cutRun(f, b, A, leg, i, n, lap) {
  const h = leg > 0 ? cutLength('L', { A: 1000, B: leg }, b) - 1000 : 0, whole = { pieces: [{ s: 0, e: A, first: true, last: true }], centres: [], issues: [] };
  if (!f.lap || A + 2 * h <= f.lap.stock + 1e-6) return whole;
  if (!lap.len || lap.why === 'big' || lap.len >= f.lap.stock - 1) return { ...whole, issues: [{ code: 'none' }] };
  // the end pieces have the hooks: when one would be longer than the stock the middle ones are cut a little shorter, the same for every bar so the laps stay apart
  const at = (stock, k) => planRun({ x0: 0, x1: A, stock, lapL: lap.len, h0: h, h1: h, plan: STAGGER, index: k, n, role: 'all', pieces }), long = (r) => r.pieces.some((p) => p.e - p.s + (p.first ? h : 0) + (p.last ? h : 0) > f.lap.stock + 1e-6);
  for (let j = 0; j <= 10; j++) { const stock = f.lap.stock - j * h / 4, [a, b] = [at(stock, 0), at(stock, 1)]; if (!long(a) && !long(b)) return { ...(i % 2 ? b : a), issues: [] }; }
  return at(f.lap.stock, i);
}

/** The top mat: its bars along L outermost, those along B under them; legs down. A bar whose leg would stand in the leg of a bottom bar goes beside it. */
export function upperMat(f, K) {
  const u = f.upper, c = f.mat.cover, bx = BARS.get(u.barX), by = BARS.get(u.barY), zx = f.top - c, zy = zx - bx.db, bottom = f.top - f.H;
  const low = [['x', f.mat.barX, f.B, f.mat.sX, bottom + c], ['y', f.mat.barY, f.L, f.mat.sY, bottom + c + BARS.get(f.mat.barX).db]];
  [[bx, 'x', f.L, f.B, u.sX, zx], [by, 'y', f.B, f.L, u.sY, zy]].forEach(([b, along, run, across, s, z], k) => {
    const [, name, , sLow, zLow] = low[k], q = BARS.get(name), lay = layout(across - 2 * c - q.db, sLow), room = f.H - 2 * c - (zx - z), leg = f.mat.hooks ? Math.min(hookLeg(b), room) : 0;
    const legLow = f.mat.hooks ? Math.min(hookLeg(q), f.H - 2 * c - (zLow - bottom - c)) : 0, meet = leg > 0 && zLow + legLow > z - leg, need = (b.db + q.db) / 2;
    const beside = (off, i, n) => {
      if (!meet) return off;
      const j = Math.round((off + across / 2 - c - q.db / 2) / lay.spacing), at = -across / 2 + c + q.db / 2 + Math.max(0, Math.min(lay.n - 1, j)) * lay.spacing;
      return Math.abs(off - at) >= need ? off : i === n - 1 ? at - need : at + need;
    };
    K.layer({ b, along, run, across, s, z, down: true, role: t(k ? 'rebar.role.top-short' : 'rebar.role.top-long'), key: k ? 'uy' : 'ux', leg, beside });
  });
}

/** A pedestal in numbers: where its bars and ties are, along its own x and y from its middle and at their levels. */
export function pedestal(f, p) {
  const b = BARS.get(p.long.bar), q = BARS.get(p.ties.bar), c = p.cover, bottom = f.top - f.H, top = f.top + p.h, code = codeOf(b);
  const stand = bottom + f.mat.cover + BARS.get(f.mat.barX).db + BARS.get(f.mat.barY).db;   // on the bottom mat
  const xm = p.w / 2 - c - q.db - b.db / 2, ym = p.d / 2 - c - q.db - b.db / 2, xs = spread(-xm, xm, p.long.nw), ys = spread(-ym, ym, p.long.nd);
  const at = [...xs.flatMap((x) => [[x, -ym], [x, ym]]), ...ys.slice(1, -1).flatMap((y) => [[-xm, y], [xm, y]])];
  const gapW = 2 * xm / (p.long.nw - 1) - b.db, gapD = 2 * ym / (p.long.nd - 1) - b.db, clear = Math.min(gapW, gapD), fc = mpaOf(f.concrete), o = { code, fc, fy: f.fy, cover: c + q.db, clear, confined: true, lapClass: 'B', lapPct: 100 };
  // the lap of its starters
  let lap = null;
  if (p.long.join === 'lap') {
    const need = fc ? [lapLen(b, o), lapLen(b, { ...o, compression: true })].sort((x, y) => y.value - x.value)[0] : null;
    lap = { req: need?.value ?? null, clause: need?.clause || '', noLap: !!need?.noLap, auto: !p.long.lap, want: p.long.lap || (need ? roundUp(need.value) : 0) };
    lap.len = Math.max(0, Math.min(lap.want, p.h - c));
  }
  const held = fc ? develop(b, { ...o, cover: Infinity, clear: Infinity, compression: true }) : null;   // how deep the bars have to stand in the footing for compression (a hook does not count)
  // ties: those round the anchor rods evenly within 125 mm of the top (ACI 318-19 10.7.6.1.5), the first over the footing 50 mm up, the rest between at s or less
  const step = q.db, first = f.top + Math.min(50, p.ties.s / 2), hi = top - c - 1.5 * step, lo = Math.max(top - 125 + step / 2, first), crown = p.ties.top > 0 && hi > first ? (p.ties.top === 1 ? [hi] : spread(lo, hi, p.ties.top)) : [], end = crown.length ? crown[0] : hi;
  const n = Math.max(1, Math.ceil((end - first) / p.ties.s - 1e-9)), main = end - first > 1 ? Array.from({ length: n + (crown.length ? 0 : 1) }, (_, i) => first + (end - first) * i / n) : crown.length ? [] : [hi];
  const low = []; for (let k = 1; k <= p.ties.low; k++) { const z = first - k * p.ties.s; if (z - step > stand + b.db) low.unshift(z); }
  return { b, q, code, fc, at, xs, ys, xm, ym, stand, bottom, top, clear, gapW, gapD, lap, held, deep: f.top - stand, n: at.length, As: at.length * b.area, Ag: p.w * p.d, zs: { low, main, top: crown }, cage: [p.w / 2 - c - q.db, p.d / 2 - c - q.db], ties: heldBars(p, gapW, gapD) };
}
/** Which of the bars between the corners get a crosstie: of each side every other one, or each when they stand more than 150 mm clear (ACI 318-19 25.7.2.3). */
function heldBars(p, gapW, gapD) {
  const pick = (n, gap) => Array.from({ length: Math.max(0, n - 2) }, (_, i) => i + 1).filter((i) => gap > 150 || i % 2 === 0);
  return p.ties.cross ? { w: pick(p.long.nw, gapW), d: pick(p.long.nd, gapD) } : { w: [], d: [] };
}

export function pedestalBars(f, K) {
  const { ex, ey, ez } = K.frame, neg = (v) => v.map((q) => -q);
  for (const p of f.peds) {
    const G = pedestal(f, p), { b, q } = G, name = p.long.bar, leg = hookLeg(b), X = (x, y, z) => K.P(p.x + x, p.y + y, z), group = (role, bar, shape, dims, length, sets, more) => K.put({ role, bar, shape, dims, count: sets.length, length, sets, ...more });
    const way = ([x, y]) => (Math.abs(x) >= Math.abs(y) ? [x >= 0 ? 1 : -1, 0] : [0, y >= 0 ? 1 : -1]), turn = (w) => ex.map((v, k) => v * w[0] + ey[k] * w[1]);
    const lapped = G.lap && G.lap.len > 0, tops = lapped ? f.top + G.lap.len : G.top - p.cover, A = tops - G.stand, dims = { A, B: leg };
    group(t(lapped ? 'rebar.role.ped-starters' : 'rebar.role.ped-bars'), name, 'L', dims, cutLength('L', dims, b), G.at.map((o) => { const d = turn(way(o)), e = X(o[0], o[1], tops); return { origin: e.map((v, k) => v - d[k] * b.db / 2), sDir: neg(ez), tDir: d }; }), { key: 'pl' });
    if (lapped) {   // the bars over the starters, beside them toward the middle
      const up = { A: G.top - p.cover - f.top };
      group(t('rebar.role.ped-bars'), name, 'S', up, up.A, G.at.map(([x, y]) => { const l = Math.hypot(x, y) || 1, o = X(x - x / l * b.db, y - y / l * b.db, f.top); return { origin: o.map((v, k) => v - ex[k] * b.db / 2), sDir: ez, tDir: ex }; }), { key: 'pu' });
    }
    const rc = bend(q, 'tie').rc, tail = hookTail(q, p.ties.hook, G.code, 'tie').value, levels = [...G.zs.low, ...G.zs.main, ...G.zs.top];
    const ties = levels.map((z) => ({ pts: closedTie(X(0, 0, z), ez, ex, ey, p.w - 2 * p.cover - q.db, p.d - 2 * p.cover - q.db, tail + rc * Math.tan((p.ties.hook === 90 ? 45 : 67.5) * Math.PI / 180), q.db, p.ties.hook, rc) })), shape = p.ties.hook === 90 ? 'T90' : 'T';
    if (ties.length) group(t('rebar.role.ped-ties'), p.ties.bar, shape, outDims(shape, ties[0].pts, q, rc), centerLength(ties[0].pts, rc), ties, { rc, key: 'pt' });
    for (const [list, along, across, half, dir, lift] of [[G.ties.w, ey, ex, p.d / 2, G.xs, 1], [G.ties.d, ex, ey, p.w / 2, G.ys, 2]]) {
      if (!list.length || !levels.length) continue;
      const sets = levels.flatMap((z, k) => list.map((i) => ({ pts: crosstie(X(0, 0, z - lift * q.db), along, across, 2 * (half - p.cover) - q.db, dir[i], b, q, rc, G.code, (k + i) % 2 === 1) })));
      group(t('rebar.role.ped-cross'), p.ties.bar, 'X', crossDims(sets[0].pts, q, rc), centerLength(sets[0].pts, rc), sets, { rc, key: lift > 1 ? 'pd' : 'pw' });
    }
  }
}
/**
 * A crosstie beside the bar at `off` across it: a 135° hook round the bar at one end and a 90° hook at the other (ACI 318-19 25.3.5), turned end for end when `flip`.
 * run: from the middle line of one hook to that of the other. As in a tie, a hook of 135° begins past the corner, so that its arc touches the outside.
 */
function crosstie(o, along, across, run, off, b, q, rc, code, flip) {
  if (off > 0) { across = across.map((v) => -v); off = -off; }   // its tails turn toward the middle, away from the cover
  const sg = flip ? -1 : 1, y0 = off - (b.db + q.db) / 2, P = (x, y) => o.map((v, k) => v + along[k] * x * sg + across[k] * (y0 + y)), s = (hookTail(q, 135, code, 'tie').value + rc * Math.tan(67.5 * Math.PI / 180)) * Math.SQRT1_2, end = hookTail(q, 90, code, 'tie').value + rc, x = run / 2, past = Math.SQRT2 * rc;
  return [P(-x - past + s, s), P(-x - past, 0), P(x, 0), P(x, end)];
}
const crossDims = (pts, q, rc) => { const l = pts.slice(1).map((p, i) => Math.hypot(...p.map((v, k) => v - pts[i][k]))); return { A: l[1] - Math.SQRT2 * rc + q.db, B: l[0] - rc * Math.tan(67.5 * Math.PI / 180), C: l[2] - rc }; };
