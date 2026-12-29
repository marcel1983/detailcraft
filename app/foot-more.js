/* SPDX-License-Identifier: Apache-2.0 */
/**
 * foot-more.js — the bars a footing has beside those of rebar.js (records: foot-rec.js): mats lapped by the stock length, the top mat, starters of
 * further columns, pedestals. No DOM. mm. rebar.js footingBars asks for them; every group is as its own, and a set is either { origin, sDir, tDir }
 * or, for a tie or a crosstie, { pts } (the legs' vertices, bent at the group's `rc`; level: which tie of the pedestal a crosstie goes with, from below, where its crossties were chosen).
 *
 *   lapOf(f, bar, { clear, top, pct }) → { len, req, clause, auto, why }   the lap of a mat's bars; why: 'fc' (the concrete's strength cannot be read), 'big' (no laps)
 *   matsOf(f) → [{ key: 'bx' | 'by' | 'ux' | 'uy', b, A (outside to outside), leg, n, clear, top }]       the mats' bars, as rebar.js puts them
 *   lapPlan(f, mat) → { …lapOf, over, at, apart }       over: longer than the stock; at: the laps' centers of the even and of the odd bars, null: none can be made
 *                    apart: neighbors lap at different places; false: there is no room for that and all lap at one place
 *   cutRun(f, mat, plan, i) → [{ s, e, first, last }]    one bar's pieces along its run
 *   upperMat(f, K), pedestalBars(f, K)      K = { frame, P, put }: groups in the footing's own axes
 *   roundOf(p, pedestal) → bars over each other in one round of ties        lowInBends(p, pedestal) → mm its lowest round reaches into the bends of the bars, 0: none
 *   crossOf(p) → the crossties it asks for        pedHeld(p, pedestal) → { want, held, free, fit, lie }: the bars between its corners that they really hold
 *   columnsOn(state, f, counts?), pedBars(p)      where columns stand on it and how large their base plates are; a pedestal's bars by its size: near enough together, at least 1 %
 *   pedestal(f, p) → what is needed of one: { n, at (its bars), zs { low, main, top }, lapNeed, lap, stand, cage, held, clear, … }
 *
 * The lap of a mat: every other bar is lapped further along (rc/laps.js lapShift) where the bar is long enough for it. ASTM bars: ACI 318-19 class B
 * (25.5.2.1), whatever the steel's area, as that is not known here, and so also when all lap at one place; H bars: EN 1992-1-1 8.7.3 with the share lapped there.
 * Starters of a pedestal: the longer of the laps in tension (class B) and in compression (25.5.5.1), as the load is not known here.
 */
import { BARS, hookLeg, cutLength, layout } from './rebar.js';
import { planRun, cleanLapPlan, lapShare, lapShift } from './rc/laps.js';
import { lap as lapLen, develop, roundUp } from './rc/anchorage.js';
import { bend, hookTail, closedTie, outDims, centerLength } from './rc/bars.js';
import { crosstie, wanted, crossFit, inLayers, freeBars } from './rc/inner-ties.js';
import { ringsOf, ringPts, ringLayers } from './rc/hoops.js';
import { mpaOf, inFoot } from './foot-rec.js';
import { rowsOf } from './foot-rows.js';
import { t } from './i18n.js';

const STAGGER = cleanLapPlan({ mode: 'stagger' });
export const codeOf = (b) => (b.set === 'bs' ? 'ec2' : 'aci');
const spread = (a, b, n) => (n <= 1 ? [(a + b) / 2] : Array.from({ length: n }, (_, i) => a + (b - a) * i / (n - 1)));

export function lapOf(f, name, { clear = Infinity, top = false, cover = f.mat.cover, pct = 50 } = {}) {
  const b = BARS.get(name), fc = mpaOf(f.concrete), typed = f.lap?.len > 0 ? f.lap.len : 0;
  if (!fc) return typed ? { len: typed, req: null, clause: '', auto: false, why: 'fc' } : { len: 0, req: null, clause: '', auto: true, why: 'fc' };
  const r = lapLen(b, { code: codeOf(b), fc, fy: f.fy, cover, clear, top, lapClass: 'B', lapPct: pct });
  return { len: typed || roundUp(r.value), req: r.value, clause: r.clause, auto: !typed, why: r.noLap ? 'big' : null };
}
export function matsOf(f) {
  const c = f.mat.cover, one = (key, name, run, across, s, below) => {
    const b = BARS.get(name), up = key[0] === 'u', lay = up ? layout(across - 2 * c - b.db, s) : rowsOf(f, key[1]);
    return { key, b, A: run - 2 * c, leg: f.mat.hooks ? Math.min(hookLeg(b), f.H - 2 * c - below) : 0, n: lay.n, clear: lay.spacing - b.db, top: up && f.H - c > 300 };
  };
  const pair = (k, m) => [one(k + 'x', m.barX, f.L, f.B, m.sX, 0), one(k + 'y', m.barY, f.B, f.L, m.sY, BARS.get(m.barX).db)];
  return [...pair('b', f.mat), ...(f.upper ? pair('u', f.upper) : [])];
}
/** What a hook at an end adds to a piece's cut length. */
const hookOf = (m) => (m.leg > 0 ? cutLength('L', { A: 1000, B: m.leg }, m.b) - 1000 : 0);
/**
 * The laps' centers along a run A, for the even bars and for the odd ones, `shift` further along: as few laps as the stock allows, the two alike seen from either
 * end, every lap straight (past the hooks' bends), and those of one bar at least `near` apart. null: it cannot be done.
 */
function lapPlaces({ A, L, stock, h, bend, shift, near }) {
  const lo = A + shift + L - 2 * (stock - h), hi = A - shift - L - 2 * bend;   // from the first lap to the last: the end pieces no longer than the stock, the laps inside the run
  for (let k = 1; hi >= (k - 1) * near; k++) {
    const least = k > 1 ? Math.max(lo / (k - 1), near) : 0, most = k > 1 ? Math.min(hi / (k - 1), stock - L) : 0;
    if (k > 1 && near > stock - L) return null;
    if (k > 1 ? least > most : lo > 0) continue;
    const P = Math.min(most, Math.max(least, (A - L) / (k + 1))), at = Array.from({ length: k }, (_, j) => (A - (k - 1) * P - shift) / 2 + j * P);
    return [at, at.map((v) => v + shift)];
  }
  return null;
}
export function lapPlan(f, m) {
  const { b, A, n } = m, stock = f.lap.stock, h = hookOf(m), over = A + 2 * h > stock + 1e-6, of = (pct) => lapOf(f, b.name, { clear: m.clear, top: m.top, pct }), lap = of(lapShare(STAGGER, n));
  if (!over || !lap.len || lap.why === 'big') return { ...lap, over, at: null, apart: true };
  const run = { A, stock, h, bend: m.leg > 0 ? b.bendD / 2 + b.db : 0 }, shift = lapShift(lap.len);
  // the next bar's laps are 1.3 laps away; the ones after that no nearer with H bars, whose lap counts on it, and clear of each other with ASTM bars
  const at = lapPlaces({ ...run, L: lap.len, shift, near: codeOf(b) === 'ec2' ? 2 * shift : shift + lap.len });
  if (at) return { ...lap, over, at, apart: true };
  const all = of(100), one = lapPlaces({ ...run, L: all.len, shift: 0, near: all.len + Math.max(25, b.db) });
  return one ? { ...all, over, at: one, apart: false } : { ...lap, over, at: null, apart: true };
}
export function cutRun(f, m, plan, i) {
  if (!plan?.at) return [{ s: 0, e: m.A, first: true, last: true }];
  const h = hookOf(m);
  return planRun({ x0: 0, x1: m.A, stock: f.lap.stock, lapL: plan.len, h0: h, h1: h, plan: cleanLapPlan({ mode: 'at', at: plan.at[i % 2] }) }).pieces;
}

/** The top mat: its bars along L outermost, those along B under them; legs down. A bar whose leg would stand in the leg of a bottom bar goes beside it. */
export function upperMat(f, K) {
  const u = f.upper, c = f.mat.cover, bx = BARS.get(u.barX), by = BARS.get(u.barY), zx = f.top - c, zy = zx - bx.db, bottom = f.top - f.H;
  const low = [['x', f.mat.barX, bottom + c], ['y', f.mat.barY, bottom + c + BARS.get(f.mat.barX).db]];
  [[bx, 'x', f.L, f.B, u.sX, zx], [by, 'y', f.B, f.L, u.sY, zy]].forEach(([b, along, run, across, s, z], k) => {
    const [way, name, zLow] = low[k], q = BARS.get(name), offs = rowsOf(f, way).offs, room = f.H - 2 * c - (zx - z), leg = f.mat.hooks ? Math.min(hookLeg(b), room) : 0;
    const legLow = f.mat.hooks ? Math.min(hookLeg(q), f.H - 2 * c - (zLow - bottom - c)) : 0, meet = leg > 0 && zLow + legLow > z - leg, need = (b.db + q.db) / 2;
    const beside = (off, i, n) => {
      if (!meet) return off;
      const at = offs.reduce((m, v) => (Math.abs(v - off) < Math.abs(m - off) ? v : m));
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
  const low = [], bends = stand + b.bendD / 2 + b.db;   // bends: under it the bars turn into their hooks, and out through a tie
  if (!p.ties.above) for (let k = 1; k <= p.ties.low; k++) { const z = first - k * p.ties.s; if (z - step > stand + b.db) low.unshift(z); }
  const G = { b, q, code, fc, at, xs, ys, xm, ym, stand, bottom, top, clear, gapW, gapD, lap, held, deep: f.top - stand, n: at.length, As: at.length * b.area, Ag: p.w * p.d, zs: { low, main, top: crown }, cage: [p.w / 2 - c - q.db, p.d / 2 - c - q.db], ties: wanted(crossOf(p), p.long.nw, p.long.nd, gapW, gapD), bends };
  if (p.ties.above) {   // the lowest one goes up to where it and its crossties are clear of the bends, if there is room for it under the one above
    const least = bends + (roundOf(p, G) - 0.5) * q.db; let z = first;
    for (let k = 1; k <= p.ties.low; k++) { const at = Math.max(least, first - k * p.ties.s); if (z - at < roundOf(p, G) * q.db + 25.4) break; low.unshift(z = at); if (at === least) break; }
  }
  return G;
}
/** How many bars lie over each other in one round of ties: the closed tie, and its crossties under it. */
export function roundOf(p, G) { if (!G.ties.w.length && !G.ties.d.length) return 1; const { lie, rings } = pedHeld(p, G); if (p.ties.inner?.k === 'hoops') return 1 + lie.w.length + lie.d.length + 2 * ['w', 'd'].reduce((n, s) => n + ringsMade(rings[s]).length, 0); return 1 + (G.ties.d.length ? lie.w.length + lie.d.length : lie.w.length); }
/** What the further closed ties are made with (rc/hoops.js), and their layers that can be bent at all. */
const ringKit = (p, G) => ({ b: G.b, q: G.q, rc: bend(G.q, 'tie').rc, hook: p.ties.hook, tail: hookTail(G.q, p.ties.hook, G.code, 'tie').value });
const ringsMade = (R) => (!R || R.f?.why === 'bend' ? [] : R.lie);
/** How far the lowest round of ties inside the footing reaches under the place where the bars begin to bend; 0: it stands clear. */
export function lowInBends(p, G) { const z = G.zs.low[0]; return z === undefined ? 0 : Math.max(0, G.bends - (z - (roundOf(p, G) - 0.5) * G.q.db)); }
/** The crossties a pedestal asks for (rc/inner-ties.js): its own record, or the general rule when they are just on. */
export const crossOf = (p) => p.ties.inner || (p.ties.cross ? { k: 'rule' } : null);

/** Which bars between the corners of a pedestal its crossties hold → { want, held, free, fit, lie, rings } (rc/inner-ties.js): those that do not fit do not count. rings: { w, d } its further closed ties (rc/hoops.js): { of: [[i, j]], lie, f }; lie: { w, d } their layers; the usual ones always lie in one a side, as they were always drawn. */
export function pedHeld(p, G) {
  const { b, q } = G, rc = bend(q, 'tie').rc, box = [p.w / 2 - p.cover, p.d / 2 - p.cover], bars = [...G.at, ...(G.lap ? G.at.map(([x, y]) => { const l = Math.hypot(x, y) || 1; return [x - x / l * b.db, y - y / l * b.db]; }) : [])].map(([x, y]) => ({ x, y, db: b.db }));
  const own = !!p.ties.inner, side = (key, along, across, half, at) => {
    const cut = p.ties.inner?.k === 'hoops' ? ringsOf(G.ties[key]) : null, R = cut && cut.rings.length ? { of: cut.rings, ...ringLayers(cut.rings, { side: key, half, at }, ringKit(p, G), bars) } : null, mine = cut ? cut.cross : G.ties[key], got = R ? R.of.filter((_, n) => !R.f?.bad.includes(n)).flat() : [];
    const look = (list) => crossFit(list.map((i) => ({ i, pts: crosstie([0, 0, 0], along, across, 2 * half - q.db, at[i], b, q, rc, G.code, { flip: i % 2 === 1, both: p.ties.inner?.ends === 135 }) })), { bars, box, q, rc, slack: Math.max(0, rc - (b.db + q.db) / 2) * (Math.SQRT2 - 1) });
    const { f, lie } = own ? (mine.length || !cut ? inLayers(mine, look) : { f: null, lie: [] }) : { f: look(mine), lie: [mine] }; return { f, lie, R, held: [...got, ...mine.filter((i) => !f?.bad.includes(i))].sort((a, b) => a - b) };
  };
  const w = side('w', [0, 1, 0], [1, 0, 0], box[1], G.xs), d = side('d', [1, 0, 0], [0, 1, 0], box[0], G.ys);
  return { want: G.ties, held: { w: w.held, d: d.held }, free: { w: freeBars(p.long.nw, G.gapW, w.held), d: freeBars(p.long.nd, G.gapD, d.held) }, fit: { w: w.f, d: d.f }, lie: { w: w.lie, d: d.lie }, rings: { w: w.R, d: d.R } };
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
    const inner = p.ties.inner ? pedHeld(p, G) : null; let over = 0;   // further closed ties: right under the closed one, each layer two diameters high; the crossties under them
    if (p.ties.inner?.k === 'hoops' && levels.length) for (const [side, half, at] of [['w', p.d / 2 - p.cover, G.xs], ['d', p.w / 2 - p.cover, G.ys]]) for (const l of ringsMade(inner.rings[side])) {
      const sets = levels.flatMap((z, k) => l.map((n) => ({ pts: ringPts(X(0, 0, z - (over + 2) * q.db), ez, ex, ey, { side, half, at }, inner.rings[side].of[n], ringKit(p, G)), level: k }))); over += 2;
      const by = new Map(); for (const s of sets) { const d = outDims(shape, s.pts, q, rc), key = [d.A, d.B].map((v) => Math.round(v)).join(); by.set(key, [...(by.get(key) || []), s]); }
      for (const l2 of by.values()) group(t('rebar.role.ped-hoop'), p.ties.bar, shape, outDims(shape, l2[0].pts, q, rc), centerLength(l2[0].pts, rc), l2, { rc, key: 'ph' });
    }
    const lie = inner ? inner.lie : { w: [G.ties.w], d: [G.ties.d] }, under = lie.w.length;
    for (const [list, along, across, half, dir, lift, side] of [...lie.w.map((l, m) => [l, ey, ex, p.d / 2, G.xs, over + 1 + m, 'w']), ...lie.d.map((l, m) => [l, ex, ey, p.w / 2, G.ys, over + 1 + under + m, 'd'])]) {
      if (!list.length || !levels.length) continue;
      const sets = levels.flatMap((z, k) => list.map((i) => ({ pts: crosstie(X(0, 0, z - lift * q.db), along, across, 2 * (half - p.cover) - q.db, dir[i], b, q, rc, G.code, { flip: (k + i) % 2 === 1, both: p.ties.inner?.ends === 135 }), ...(p.ties.inner ? { level: k } : {}) })));
      group(t('rebar.role.ped-cross'), p.ties.bar, p.ties.inner?.ends === 135 ? 'X135' : 'X', outDims('X', sets[0].pts, q, rc), centerLength(sets[0].pts, rc), sets, { rc, key: 'p' + side });
    }
  }
}

/** The places on a footing where columns stand, in its own axes, and the size of the base plate there. */
export function columnsOn(state, f, counts = () => true) {
  const out = [];
  for (const m of state.members) {
    if (m.type !== 'column' || !counts(m.id)) continue;
    const q = m.start[2] <= m.end[2] ? m.start : m.end, [x, y] = inFoot(f, q[0], q[1]);
    if (Math.abs(x) > f.L / 2 || Math.abs(y) > f.B / 2 || q[2] < f.top - f.H || q[2] > f.top + 3000 || out.some((c) => Math.hypot(c.x - x, c.y - y) < 1)) continue;
    const c = state.connections.find((k) => k.type === 'baseplate' && k.column === m.id);
    out.push({ x: Math.round(x), y: Math.round(y), plate: c ? Math.max(c.params.length || 0, c.params.width || 0) : 0 });
  }
  return out.sort((a, b) => a.x - b.x || a.y - b.y);
}
/** The bars of a pedestal by its size, from the one it has: no more than 250 mm apart, and at least 1 % of its area. */
export function pedBars(p) {
  const gap = (v) => Math.max(2, Math.ceil((v - 2 * p.cover) / 250) + 1), poor = () => (2 * (p.long.nw + p.long.nd) - 4) * BARS.get(p.long.bar).area < 0.01 * p.w * p.d;
  p.long.nw = gap(p.w); p.long.nd = gap(p.d);
  for (const b of BARS.get(p.long.bar).set === 'bs' ? ['H20', 'H25', 'H32'] : ['#6', '#7', '#8', '#9']) if (poor() && BARS.has(b) && BARS.get(b).db > BARS.get(p.long.bar).db) p.long.bar = b;   // thicker bars before more of them: room for the rods
  while (poor() && p.long.nw < 10) { p.long.nw++; p.long.nd++; }
  return p;
}
