/* SPDX-License-Identifier: Apache-2.0 */
/**
 * tank/roof-frame.js — the figures of what carries a supported cone roof (tank/roof.js): one ring of rafters, channels from a clip on the shell to a round plate on a column in the middle, and the foot of that column, which stands
 * on the bottom of the tank without being welded to it. No DOM, no language. Millimeters. The rules are those of API 650, 13th ed., 5.10.2 to 5.10.4. How strong all this is is not calculated here nor anywhere yet.
 *
 *   planFrame(q) → { why: [code, fills] } what cannot be made, or
 *       { n, step, L (rafter), a [r, z] and b [r, z] its ends on its axis, sec, e, s, d, hole (its two bolts at each end: from the end, between them), y (how far its web's back is from the middle of the clip),
 *         ro { t, pts [[r, z]] } the clip on the shell, ri { t, pts } the clip on the round plate, low (the lowest point of a clip or a rafter),
 *         crown { r, t, z (upper face) }, col { sec, r, z0, z1, L, slim }, gus { n, t, pts }, load { w, t }, wear { w, t }, guide { n, t, w, h, gap, lift (how far the column may rise and still be held) }, weld, by { … 'typed' | 'usual' }, r (inside of the shell) }
 *       q: { P (planRoof), D, ts (last course), high, legs, turn, over (weld of the top angle), F: rec.roof.frame, sys, floor (upper face of what the foot stands on), sec: name → section, spacing (the most the plates of the roof allow, or null) }
 *   frameRows(X, { v, D, P, roof, CA, Fy }) → rows as roofRows of tank/roof.js      spacingOf({ t, CA, Fy, loads }) → the most between rafters by 5.10.4.4, or { lacks: 'ca' | 'fy' | 'loads' }
 *   Not made: rings of columns and girders, trusses, bracing.
 */
const T = Math.PI, up5 = (v) => Math.ceil(v / 5 - 1e-9) * 5, up10 = (v) => Math.ceil(v / 10 - 1e-9) * 10;
/** 13th ed., read in its own text. mm; the inch figure where the standard gives another one. */
export const FRAME = Object.freeze({ apart: { mm: 2100, inch: 2133.6, ref: '5.10.4.4' }, member: { mm: 4.3, ref: '5.10.2.4' }, column: { mm: 5.99, says: 6, ref: '5.10.2.4' }, slim: { v: 180, ref: '5.10.3.2' }, load: { mm: 12, ref: '5.10.4.7' }, wear: { mm: 6, ref: '5.10.4.7' }, leg: { mm: 6, ref: '5.10.4.7' }, rise: { mm: 75, ref: '5.10.4.7' }, live: { kPa: 1, low: 0.72, ref: '5.2.1 f' }, ext: { kPa: 0.25, ref: '5.2.1 b' } });
/** Usual sizes, by how long the piece is. They are where one starts: nothing says that they are enough. */
const RAFTERS = [[3500, 'C5x6.7'], [5000, 'C6x8.2'], [7000, 'C8x11.5'], [9500, 'C10x15.3'], [12000, 'C12x20.7'], [Infinity, 'C15x33.9']], PIPES = ['Pipe6STD', 'Pipe8STD', 'Pipe10STD', 'Pipe12STD'];
const FREE = 12, ROOM = 20, UNDER = 10, LONGEST = 12200, MOST_N = 120, CROWN = 3000;
const USUAL = { si: { d: 16, clip: 8, crown: 12, gus: 8, load: 12, wear: 6, guide: 10 }, us: { d: 15.875, clip: 7.9375, crown: 12.7, gus: 7.9375, load: 12.7, wear: 6.35, guide: 9.525 } };

export function spacingOf({ t, CA, Fy, loads }) {
  if (CA === null) return { lacks: 'ca' }; if (!Fy) return { lacks: 'fy' }; if (!loads || loads.dead === null || (loads.live === null && loads.snow === null) || loads.ext === null) return { lacks: 'loads' };
  const top = Math.max(loads.live ?? 0, loads.snow ?? 0), p = Math.max(loads.dead + top + 0.4 * loads.ext, loads.dead + loads.ext + 0.4 * top) / 1000; return { p: p * 1000, b: (t - CA) * Math.sqrt(1.5 * Fy / p) };
}
/** The marks compare the holes of plates to a whole millimeter: from an edge or from the middle: one that falls on a half would round one way here and the other way in the next plate, turned. The first of some hundredths that keeps them all off it. */
const NUDGE = [0, 0.02, -0.02, 0.04, -0.04, 0.06, -0.06, 0.08, 0.1], half = (v) => Math.abs(2 * v - Math.round(2 * v)) < 0.03, nudge = (places) => NUDGE.find((d) => places(d).every((v) => !half(v))) ?? 0;
const slimOf = (S, L) => { const D = S.D ?? S.width, d = D - 2 * S.t; return L / (Math.sqrt(D * D + d * d) / 4); };

export function planFrame({ P, D, ts, high, legs, turn, over, F, sys, floor, sec, spacing = null }) {
  const no = (code, fills = {}) => ({ why: [code, fills] }), U = USUAL[sys === 'us' ? 'us' : 'si'], { tan, sin, cos } = P, r = D / 2 - ts / 2, d = F.d ?? U.d, e = Math.max(30, up5(1.75 * d)), s = up5(3 * d), hole = d + (sys === 'us' ? 1.5875 : 2), ct = F.clip ?? U.clip, by = Object.fromEntries(['d', 'clip', 'sec', 'col', 'crown', 'load', 'wear', 'n'].map((k) => [k, F[k] === null || F[k] === 0 ? 'usual' : 'typed']));
  const most = Math.min(sys === 'us' ? FRAME.apart.inch : FRAME.apart.mm, spacing ?? Infinity), n = F.n || Math.max(4, 2 * Math.ceil(T * D / most / 2 - 1e-9)); if (n > MOST_N) return no('rafters', { n, most: MOST_N });
  const in_ = turn === 'in', edge = in_ ? r - legs.b - 10 : r, name = F.sec ?? RAFTERS.find(([l]) => r - 300 <= l)[1], S = sec(name); if (!S) return no('section', { name }); if (S.kind !== 'C') return no('channel', { name });
  const h = S.depth, b = S.width; if (h - 2 * S.tf < s + 3.4 * d || h < s + 2 * e + 10) return no('shallow', { name, d, h: Math.ceil(Math.max(s + 3.4 * d + 2 * S.tf, s + 2 * e + 10)) });   // room for the nuts between the flanges
  // the round plate is as wide as it takes for the inner ends to stand side by side
  const reach = ct / 2 + b, colName = F.col, pipes = colName ? [colName] : PIPES, first = sec(pipes[0]); if (!first) return no('section', { name: pipes[0] }); if (first.kind !== 'CHS') return no('pipe', { name: pipes[0] });
  let col = null; const z0 = floor + (F.wear ?? U.wear) + (F.load ?? U.load);
  for (const one of pipes) {
    const C = sec(one); if (!C) return no('section', { name: one }); const Rp = C.width / 2, r0 = Math.max(80, (ct + b + ROOM) / 2 / Math.sin(T / n), Math.min(Rp - 20, 250));
    let drop = (Math.hypot(r0, reach) - r0) * tan + 0.1 + 2 * tan, xt = Math.sqrt(edge * edge - reach * reach) - FREE; const at = (from, k, w) => [from[0] - k * cos + w * sin, from[1] + k * sin + w * cos], face = (x) => P.z(x) - drop, start = () => [xt - h / 2 * sin, face(xt) - h / 2 * cos], L = Math.floor((start()[0] - (r0 + h / 2 * sin)) / cos); if (L < 500) return no('tight', { l: L });
    xt -= nudge((q) => [-1, 1].map((w) => r - at(start(), e, w * s / 2)[0] + q)); drop += nudge((q) => { const A0 = start(), B0 = [A0[0] - L * cos, A0[1] + L * sin]; return [-1, 1].map((w) => at(B0, -e, w * s / 2)[1] - q); }); const A = start(), B = [A[0] - L * cos, A[1] + L * sin], xo = B[0] + e * cos + s / 2 * sin + e, rc = up5(xo + 15), zc = Math.floor(face(rc) - h / cos - UNDER), tc = F.crown ?? U.crown, z1 = zc - tc; if (rc > CROWN / 2) return no('wide', { n, d: 2 * rc }); if (z1 - z0 < 300) return no('low', { h: z1 - z0 });
    col = { C, one, Rp, A, B, L, at, xo, rc, zc, tc, z1, slim: slimOf(C, z1 - z0) }; if (colName || col.slim <= FRAME.slim.v) break;
  }
  const { C, one, Rp, A, B, L, at, xo, rc, zc, tc, z1, slim } = col; if (L > LONGEST) return no('span', { l: L, most: LONGEST });
  // the clip on the shell: round the two bolts; its weld ends under the edge of the shell, or under the leg of an angle that turns in
  const o1 = at(A, e, s / 2), o0 = at(A, e, -s / 2), seat = (p, q) => p - e - nudge((k) => [e + k, q - p + e + k]), xi = seat(o0[0], o1[0]), zb = seat(o0[1], o1[1]), tall = Math.ceil(o1[1] + e - zb), zt = zb + tall, zs = Math.min(zt, zb + Math.floor((in_ ? high - legs.a - 10 : high - 10) - zb)), zl = Math.min(zb, zs - tall), xn = in_ ? r - legs.b - 10 : r - 10;
  const outer = zs < zt ? [[xi, zl], [r, zl], [r, zs], [xn, zs], [xn, zt], [xi, zt]] : [[xi, zl], [r, zl], [r, zs], [xi, zs]];
  const i1 = at(B, -e, s / 2), i0 = at(B, -e, -s / 2), x0 = seat(i0[0], i1[0]), x1 = x0 + Math.ceil(i1[0] + e - x0), ztop = Math.ceil(i1[1] + e), inner = [[x0, zc], [x1, zc], [x1, ztop], [x0, ztop]];
  const proj = rc - 15 - Rp, gt = U.gus, gh = up5(Math.max(80, 0.7 * proj)), gus = proj < 60 ? null : { n: proj > 200 ? 8 : 4, t: gt, pts: [[Rp + 10, z1], [rc - 15, z1], [rc - 15, z1 - 25], [Rp + 25, z1 - gh], [Rp, z1 - gh], [Rp, z1 - 10]] };
  const lt = F.load ?? U.load, wt = F.wear ?? U.wear, lw = up10(2 * Rp + 80), gap = 3, gd = { n: 4, t: U.guide, w: Math.min(100, up10(lw / 2)), h: up5(lt + FRAME.rise.mm + 10), gap }; gd.lift = gd.h - lt; const ww = up10(lw + 2 * (gap + gd.t + 25));
  if (ww * Math.SQRT1_2 > r - 100) return no('foot', { w: ww });
  return { n, step: 360 / n, L, a: A, b: B, sec: name, S, h, w: b, e, s, d, hole, y: ct / 2, out: [o0, o1], inn: [i0, i1], ro: { t: ct, pts: outer }, ri: { t: ct, pts: inner }, low: Math.min(zl, A[1] - h / 2 * cos), crown: { r: rc, t: tc, z: zc }, col: { sec: one, C, r: Rp, z0, z1, L: z1 - z0, slim }, gus, load: { w: lw, t: lt }, wear: { w: ww, t: wt, z: floor }, guide: gd, weld: 6, by, r, most: spacing };
}

/** What the standard asks of these pieces. Strength is not among them: that is said apart. */
export function frameRows(X, { v, D, P, roof, CA, Fy }) {
  const api = v?.code === 'api650-13', us = v?.units === 'us', out = [], put = (id, val, o, key = 'least') => out.push(api ? { id, v: val, [key]: o.says ?? o.of, ok: key === 'least' ? val + 0.01 >= o.of : val <= o.of + 0.05, ref: o.ref } : { id, v: val, ok: null, ...(v ? {} : { lacks: 'std' }) }), F = FRAME, S = X.S, C = X.col.C;
  put('n', X.n, { of: Math.ceil(Math.PI * D / (us ? F.apart.inch : F.apart.mm) - 1e-6), ref: F.apart.ref });
  if (api) { const q = spacingOf({ t: P.t, CA, Fy, loads: roof.loads }), apart = Math.round(Math.PI * D / X.n * 10) / 10; if (q.lacks) out.push({ id: 'apart', v: apart, ok: null, lacks: q.lacks, ref: F.apart.ref }); else put('apart', apart, { of: Math.round(Math.max(0, q.b) * 10) / 10, ref: F.apart.ref }, 'most'); } else put('apart', Math.round(Math.PI * D / X.n * 10) / 10, {});
  if (roof.loads && api) { const L = roof.loads; if (L.live !== null) out.push({ id: 'live', v: L.live, least: F.live.kPa, ok: L.live >= F.live.kPa - 1e-6 ? true : L.live < F.live.low - 1e-6 ? false : null, ...(L.live < F.live.kPa - 1e-6 && L.live >= F.live.low - 1e-6 ? { lacks: 'live' } : {}), ref: F.live.ref }); if (L.ext !== null) out.push({ id: 'ext', v: L.ext, least: F.ext.kPa, ok: L.ext >= F.ext.kPa - 1e-6, ref: F.ext.ref }); }
  put('raf-t', Math.min(S.tw, S.tf), { of: F.member.mm, ref: F.member.ref }); put('legs', Math.min(X.ro.t, X.ri.t, X.crown.t, X.gus?.t ?? Infinity, X.guide.t), { of: F.member.mm, ref: F.member.ref });
  put('col-t', C.tNom ?? C.t, { of: F.column.mm, says: F.column.says, ref: F.column.ref }); put('slim', X.col.slim, { of: F.slim.v, ref: F.slim.ref }, 'most');
  put('load-t', X.load.t, { of: F.load.mm, ref: F.load.ref }); put('wear-t', X.wear.t, { of: F.wear.mm, ref: F.wear.ref }); put('wear-w', X.weld, { of: F.leg.mm, ref: F.leg.ref }); put('guide', X.guide.lift, { of: F.rise.mm, ref: F.rise.ref }); return out;
}
/** The part of an even load on the roof that comes down on the shell: the rest goes to the column. */
export const shareOfShell = (R, a) => (R <= a ? 1 : ((R ** 3 - a ** 3) / 3 - a * (R * R - a * a) / 2) / (R - a) / (R * R / 2));
