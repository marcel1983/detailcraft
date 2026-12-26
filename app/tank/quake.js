/* SPDX-License-Identifier: Apache-2.0 */
/**
 * tank/quake.js — an earthquake on a tank that stands on the ground: the design accelerations from what was given, the liquid that moves with the shell and the one that sloshes, the push and the moment at the bottom, whether the tank holds
 * itself or needs anchors and with which pull, the shell in compression and its rings of water at every course, sliding, and the height that the wave asks for. API 650, 13th ed. Annex E; AWWA D100-21 section 13. An earthquake is a load that
 * somebody gives: with none, or with one of another standard, nothing is worked out, and no figure is proposed. A study of the site, the interaction with the soil, the foundation, the piping, the framing and the columns of the roof, and the
 * anchors themselves with their chairs are not in it. No DOM, no language.
 *
 *   quakeOf(v, S, D, { level, bottom, ring, wind }) → null when no earthquake was given, or
 *     { given (as read), why: [{ code, vars }] }      it cannot be used: nothing was worked out
 *     { given, why: [], free (the standard asks for no design), steps, notes, courses, over, slide, anchors, wave, base, fails: [{ part, code, vars, ref }], open: [what stays under "Not checked"] }
 *       acc      { Fa, Fv, SDS, SD1, Tc, I, Av }          W { wp, wi, wc, shell, roof, floor } N          how 'self' | 'anchored'
 *       base     { V (N), M (at the shell), slab (under the whole bottom) in N m }
 *       plates   does this earthquake ask for annular plates under the shell (seismic use group III)
 *       over     { J, ok, lift: does its edge rise, why 'lift' | 'shell' | 'asked' | 'wind' | null: what the anchors are for, more { t, L } | null: thicker plates under the shell that would do without anchors,
 *                doubt { L, most } | null: AWWA D100 can be read as asking for anchors all the same; then ok is null }
 *       courses  [{ n, comp { s, most, ok }, hoop { s, most, ok } }] in MPa or psi, at the bottom of each; ok null: it could not be looked at
 *       slide    { F, most, ok, by 'anchors' | null }          anchors { n, need, apart, U, each, few, chair (N, what its chair has to hold), typed } | null          wave { d (mm), ask: 'none' | 'rec' | 'must', need, have, ok }
 *   v.quake, as tank-quake.js hands it over: { kind, a: [figures, as QASKS], site, group, by, doc, vert 'yes' | 'no', q, roof, snow, rest, rise, anch 'auto' | 'yes', n, stiff: [{ a, b, t, z }] }
 */
import { IN, FT, isApi } from './values.js';
import { yieldLow } from './wind.js';
import { weights, seatOf, anchorsOf, G0, LBF } from './stability.js';
import { QKINDS, QKIND_OF, QASKS, QGROUPS, SITES, SS_AT, S1_AT, FA, FV, QUAKE, QREF } from './quake-values.js';
import { fig } from './formulas.js';

export const QUAKE_RANGE = Object.freeze({ ss: [0, 5], s1: [0, 3], tl: [1, 30], sp: [0, 2], q: [0.3, 1.5], kg: [0, 5e6], rise: [0, 30000], n: [3, 200] });
export const QUAKE_VERT = ['yes', 'no'], QUAKE_ANCH = ['auto', 'yes'], QUAKE_GROUPS = Object.values(QGROUPS).flatMap((g) => Object.keys(g));
/** Between two figures of a table, a straight line; past its ends, the last one. */
const line = (X, Y, x) => { if (x <= X[0]) return Y[0]; for (let i = 1; i < X.length; i++) if (x <= X[i]) return Y[i - 1] + (Y[i] - Y[i - 1]) * (x - X[i - 1]) / (X[i] - X[i - 1]); return Y.at(-1); };
const f2 = (x) => fig(Math.round(x * 100) / 100), f3 = (x) => fig(Math.round(x * 1000) / 1000);

/** What has to be known before anything can be worked out: [{ code, vars }]. */
function lacks(w, v) {
  const out = [], no = (code, vars = {}) => out.push({ code, vars }), bad = (x, r) => x !== null && x !== undefined && !(typeof x === 'number' && x >= QUAKE_RANGE[r][0] && x <= QUAKE_RANGE[r][1]);
  if (!QKINDS[v.code].includes(w.kind)) { no('kind', { kind: w.kind, code: v.code, was: QKIND_OF[w.kind] ?? null }); return out; }
  const asks = QASKS[w.kind], a = Object.fromEntries(asks.map((k, i) => [k, w.a?.[i] ?? null])); for (const k of asks) if (a[k] === null) no(k); else if (bad(a[k], k)) no('range');
  if (a.s1 !== undefined && a.s1 !== null && a.ss !== null && a.s1 > a.ss + 1e-9) no('s1-over', { ss: a.ss, s1: a.s1 });
  if (!SITES.includes(w.site)) no('site'); else if (w.site === 'F') no('site-f'); if (!QGROUPS[v.code][w.group]) no(isApi(v.code) ? 'group' : 'group-rc');
  if (v.roof === null) no('roof'); else if (v.roof !== 'open') { if ((w.roof ?? null) === null) no('weight'); if (isApi(v.code) && (w.rise ?? null) === null) no('rise'); if (v.roof === 'supported' && (w.rest ?? 0) > (w.roof ?? Infinity) + 1e-6) no('rest-over'); }
  if ([['q', 'q'], ['roof', 'kg'], ['snow', 'kg'], ['rest', 'kg'], ['rise', 'rise'], ['n', 'n']].some(([k, r]) => bad(w[k], r))) no('range'); return out;
}

export function quakeOf(v, S, D, { level, bottom, ring, wind }) {
  const w = v.quake; if (!w) return null; const why = lacks(w, v), T = S.courses.map((c) => c.typed ?? c.plate), CA = S.courses.map((c) => c.CA ?? v.liquid.ca); if (!why.length && T.some((t) => t === null)) why.push({ code: 'plates', vars: {} }); if (!why.length && T.some((t, k) => t - CA[k] < 0.5)) why.push({ code: 'thin', vars: {} }); if (why.length) return { given: w, why };
  const api = isApi(v.code), K = QUAKE[v.code], R = QREF[v.code], us = v.units === 'us', i = us ? 1 : 0, L = us ? FT : 1000, Th = us ? IN : 1, Fo = us ? LBF : 1, notes = [], steps = [], fails = [], open = [], C = Math.cosh, roofed = v.roof !== 'open';
  const say = (code, vars = {}, ref = null) => notes.push({ code, vars, ref }), fail = (part, code, vars = {}, ref = null) => fails.push({ part, code, vars, ref }), step = (id, f, n, val, u, ref) => { steps.push({ id, f, n, v: val, u, ref }); return val; };
  const d = D / L, H = level.H0 / L, high = level.high, G = v.liquid.G, DH = d / H, uF = us ? 'lbf' : 'kN', uM = us ? 'lbf-ft' : 'kN m', uN = us ? 'lbf/ft' : 'N/m', uS = us ? 'psi' : 'MPa', uL = us ? 'ft' : 'm', uH = us ? 'lbf/in' : 'N/mm', kF = us ? 1 : 1000;   // i18n-ignore: units
  const out = { given: w, why: [], free: false, how: null, steps, notes, fails, open, acc: null, plates: false, W: null, base: null, over: null, courses: [], slide: null, anchors: null, wave: null, ref: { slide: R.slide, anchor: R.U, chair: R.pull, wave: R.wave, J: R.J, comp: R.comp, hoop: R.hoopMost } };
  if (!w.by) say('nobody');

  // ---- the ground, and the accelerations before the factor of the tank ----
  const peak = w.kind === 'api-peak', [a0, a1, a2] = w.a, ss = peak ? K.peak.ss * a0 : a0, s1 = peak ? K.peak.s1 * a0 : a1, TL = peak ? K.peak.tl : a2, Q = peak ? w.q ?? K.peak.Q : K.Q, I = QGROUPS[v.code][w.group], third = w.group === 'sug3' || w.group === 'rc4', nQ = peak ? f3(Q) : '2/3';
  if (peak) { step('SS', 'SS = 2.5 Sp', `2.5 × ${f3(a0)}`, ss, '', R.peak); step('S1', 'S1 = 1.25 Sp', `1.25 × ${f3(a0)}`, s1, '', R.peak); say('peak', { Q: f3(Q), tl: K.peak.tl }, R.peak); }
  const Fa = step('Fa', `Fa (${w.site}, SS)`, `SS = ${f3(ss)}`, line(SS_AT, FA[w.site], ss), '', R.soil), Fv = step('Fv', `Fv (${w.site}, S1)`, `S1 = ${f3(s1)}`, line(S1_AT, FV[w.site], s1), '', R.soil), SDS = step('SDS', 'SDS = Q Fa SS', `${nQ} × ${f3(Fa)} × ${f3(ss)}`, Q * Fa * ss, 'g', peak ? R.peak : R.map), SD1 = step('SD1', 'SD1 = Q Fv S1', `${nQ} × ${f3(Fv)} × ${f3(s1)}`, Q * Fv * s1, 'g', peak ? R.peak : R.map);   // i18n-ignore: symbols
  const Tc = step('Tc', 'Tc = 2 pi sqrt(D / (3.68 g tanh(3.68 H / D)))', `2 pi sqrt(${f2(d)} / (3.68 × ${us ? 32.2 : 9.81} × tanh(3.68 × ${f2(H)} / ${f2(d)})))`, api ? (us ? 1 : 1.8) * 0.578 / Math.sqrt(Math.tanh(3.68 / DH)) * Math.sqrt(d) : 2 * Math.PI * Math.sqrt(D / 1000 / (3.68 * G0 * Math.tanh(3.68 / DH))), 's', R.Tc);
  if (api) { steps.at(-1).f = `Tc = ${us ? '' : '1.8 '}Ks sqrt(D), Ks = 0.578 / sqrt(tanh(3.68 H / D))`; steps.at(-1).n = `${us ? '' : '1.8 × '}${f3(0.578 / Math.sqrt(Math.tanh(3.68 / DH)))} sqrt(${f2(d)})`; }
  const free = peak ? a0 <= K.peak.free + 1e-9 : ss <= K.free.ss + 1e-9 && s1 <= K.free.s1 + 1e-9, vert = !api || w.vert !== 'no', Av = vert ? step('Av', `Av = ${K.Av} SDS`, `${K.Av} × ${f3(SDS)}`, K.Av * SDS, 'g', R.Av) : 0, AvB = !api ? step('AvB', `Av = ${K.AvBuckle} SDS`, `${K.AvBuckle} × ${f3(SDS)}`, K.AvBuckle * SDS, 'g', R.Av) : Av; if (!vert) say('vert-no', {}, R.Av); out.acc = { Fa, Fv, SDS, SD1, Tc, TL, I, Av };
  out.free = free;

  // ---- the wave: how high it comes over the level of the liquid ----
  const waveOf = (limit, imp) => { const long = Tc > limit; return { A: K.K * SD1 * imp / Tc * (long ? limit / Tc : 1), long }; };
  const sway = () => {
    const lim = third ? TL : K.wave.at, imp = third && !api ? 1 : I, q = waveOf(lim, imp), dw = step('wave', `d = 0.42 D Af, Af = 1.5 SD1 ${imp === 1 && third ? '' : 'I '}/ Tc${q.long ? ` × ${third ? 'TL' : 4} / Tc` : ''}`, `0.42 × ${f2(d)} × 1.5 × ${f3(SD1)} ${imp === 1 && third ? '' : `× ${f2(imp)} `}/ ${f2(Tc)}${q.long ? ` × ${f2(lim)} / ${f2(Tc)}` : ''}`, 0.42 * d * q.A, uL, R.wave) * L;
    const strong = SDS >= K.wave.sds, first = w.group === 'sug1' || w.group === 'rc2', ask = third ? 'must' : first ? (api ? 'rec' : 'none') : strong ? 'must' : api ? 'rec' : 'none', part = third ? 1 : K.wave.part, need = ask === 'none' ? 0 : part * dw, have = Math.max(0, high - level.H0), s = { d: dw, ask, part, need, have, ok: ask !== 'must' || have + 0.5 >= need };
    if (api && third) { s.low = 0.42 * d * waveOf(lim, 1).A * L; if (!s.ok && have + 0.5 >= s.low) { s.ok = null; open.push('wave'); say('wave-doubt', { a: s.low, b: s.need }, R.wave); } }   // its equation has the factor of the group and its clause E.4.6.1 says 1.0
    if (ask === 'rec' && have + 0.5 < need) say('wave-rec', { need, have }, R.wave); if (s.ok === false) { fail('wave', 'wave', { need, have }, R.wave); say(api ? 'wave-else' : 'wave-else-d100', {}, R.wave); } if (!api && ask !== 'none') say('wave-roof', {}, R.wave); out.wave = s;
  };
  if (free) { if (api && v.roof === 'supported') say('free', {}, R.free); if (api && third) sway(); return out; }

  // ---- what moves: shell, roof, bottom, and the two parts of the liquid ----
  const stiff = w.stiff || [], z0 = []; let up = 0; for (const c of S.courses) { z0.push(up); up += c.h; }
  const at = (z) => { const k = z0.findIndex((a, j) => z <= a + S.courses[j].h + 1e-6); return k < 0 ? z0.length - 1 : k; }, N = (kgs) => kgs * G0 / Fo;
  const B = v.bottom, plate = B.t !== null ? { t: B.t, CA: bottom.CA ?? 0, R: B.out ?? D / 2 } : null, A = v.ring && v.ring.t !== null ? { t: v.ring.t, CA: ring.CA ?? bottom.CA ?? 0, Ri: v.ring.in, Ro: v.ring.out } : null, ringed = !!A && A.Ri !== null && A.Ro !== null;
  const own = S.courses.map((c, k) => weights(D, [{ h: c.h, t: T[k], CA: CA[k] }])), belts = stiff.map((q) => { const f = (ca) => weights(D, [], { stiff: [{ ...q, CA: ca }] }).stiff; return { z: q.z, all: f(0), bare: f(CA[at(q.z)]) }; }), parts = [...own.map((q, k) => ({ z: z0[k], x: z0[k] + S.courses[k].h / 2, all: q.shell / Fo, bare: q.shellBare / Fo })), ...belts.map((q) => ({ z: q.z, x: q.z, all: q.all / Fo, bare: q.bare / Fo }))], sum = (l, k) => l.reduce((a, q) => a + q[k], 0);
  const Ws = sum(parts, 'all'), Wb = sum(parts, 'bare'), Xs = parts.reduce((a, q) => a + q.all * q.x, 0) / Ws / L, all = weights(D, [], { bottom: plate, ring: ringed ? A : null }), Wf = all.floor / Fo, WfB = all.floorBare / Fo, perm = roofed ? N(w.roof) : 0, snow = roofed && api ? N(w.snow ?? 0) : 0, Wr = perm + snow, Xr = api ? (high + (w.rise ?? 0) / 2) / L : high / L;
  const share = !roofed ? 0 : v.roof === 'self' ? 1 : (w.rest ?? null) === null ? null : w.roof > 0 ? w.rest / w.roof : 0, held = (share ?? 0) * (perm + snow), heldDead = (share ?? 0) * perm, borne = (share ?? 1) * (perm + snow);   // what is not said of the roof on the shell: nothing where it holds, all of it where it presses
  if (roofed && api && (w.snow ?? null) === null) say('snow', {}, R.M); if (roofed && api && w.rise > 0) say('rise-half', { X: Xr * L }, R.M);
  // the roof that was given for the wind is the same one
  if (roofed && wind) { const g = wind.given, a = (g.plate ?? 0) + (g.frame ?? 0); if (a > w.roof + 0.5) say('roof-wind', { a, b: w.roof }); else if (v.roof === 'supported' && (w.rest ?? null) !== null && (g.frame ?? 0) > w.rest + 0.5) say('rest-wind', { a: g.frame, b: w.rest }); if (api && (g.rise ?? null) !== null && Math.abs(g.rise - w.rise) > 0.5) say('rise-wind', { a: g.rise, b: w.rise }); }
  if (share === null) say('rest', {}, R.J); if (Math.max(...CA) > 0) say('bare', {}, R.J); if (!plate) say('no-floor', {}, R.V);
  const wp = step('Wp', us ? 'Wp = 49 G H D²' : 'Wp = 7.702 G H D²', `${us ? 49 : 7.702} × ${fig(G)} × ${f2(H)} × ${f2(d)}²`, (us ? 49 : 7702) * G * H * d * d / kF, uF, R.W) * kF, x = 3.67 / DH, y = 0.866 * DH, wide = DH >= 1.333;
  const Wi = step('Wi', wide ? 'Wi = tanh(0.866 D / H) / (0.866 D / H) Wp' : 'Wi = (1 - 0.218 D / H) Wp', `D / H = ${f2(DH)}`, (wide ? Math.tanh(y) / y : 1 - 0.218 * DH) * wp / kF, uF, R.W) * kF, Wc = step('Wc', 'Wc = 0.23 (D / H) tanh(3.67 H / D) Wp', `0.23 × ${f2(DH)} × tanh(3.67 / ${f2(DH)}) × ${fig(Math.round(wp / kF))}`, 0.23 * DH * Math.tanh(x) * wp / kF, uF, R.W) * kF;
  const Xi = step('Xi', DH >= 1.3333 ? 'Xi = 0.375 H' : 'Xi = (0.5 - 0.094 D / H) H', DH >= 1.3333 ? `0.375 × ${f2(H)}` : `(0.5 - 0.094 × ${f2(DH)}) × ${f2(H)}`, DH >= 1.3333 ? 0.375 * H : (0.5 - 0.094 * DH) * H, uL, R.X), Xc = step('Xc', 'Xc = (1 - (cosh(x) - 1) / (x sinh(x))) H, x = 3.67 H / D', `x = ${f2(x)}`, (1 - (C(x) - 1) / (x * Math.sinh(x))) * H, uL, R.X), Xis = wide ? 0.375 * (1 + 1.333 * (y / Math.tanh(y) - 1)) * H : (0.5 + 0.06 * DH) * H, Xcs = (1 - (C(x) - 1.937) / (x * Math.sinh(x))) * H;
  out.W = { wp: wp * Fo, wi: Wi * Fo, wc: Wc * Fo, shell: Ws * Fo, bare: Wb * Fo, roof: Wr * Fo, floor: Wf * Fo, held: held * Fo };

  // ---- the forces, for a tank that holds itself and for one with anchors: each has its own factor ----
  const force = (anch) => {
    const Ri = K.R[anch ? 1 : 0], Rc = K.R[2], long = Tc > TL, Sac = K.K * SD1 / Tc * (long ? TL / Tc : 1), a = api ? SDS * I / Ri : K.level * SDS * I / Ri, low = api ? Math.max(K.least, s1 >= K.strong[0] - 1e-9 ? K.strong[1] * s1 * I / Ri : 0) : K.strong * s1 * I / Ri, Ai = Math.max(a, low), c = api ? Sac * I / Rc : K.level * Math.min(Sac, SDS) * I / Rc, Ac = api ? Math.min(c, Ai) : c;
    const Mi = Ai * (Wi * Xi + Ws * Xs + Wr * Xr), Mc = Ac * Wc * Xc; return { anch, Ri, Rc, Ai, Ac, low: low > a, long, V: Math.hypot(Ai * (Ws + Wr + Wf + Wi), Ac * Wc), M: Math.hypot(Mi, Mc), slab: Math.hypot(Ai * (Wi * Xis + Ws * Xs + Wr * Xr), Ac * Wc * Xcs) };
  };
  // ---- the edge of the bottom, with the liquid that stands on it ----
  const t1 = T[0] - CA[0], wt = (Wb + held) / (Math.PI * d), wtD = (Ws + borne) / (Math.PI * d), Ge = api ? G * (1 - 0.4 * Av) : G, round = (y0) => (us ? Math.round(y0) : y0), Fy1 = yieldLow(S.courses[0].mat, v), hold = (net, Fy) => seatOf(K, { i, d, H, G: Ge, t: Math.min(net, t1) / Th, Fy: round(Fy) });
  const inside = ringed && B.out !== null ? D / 2 - T[0] / 2 - B.out : null; let seat = null;
  if (plate || A) {
    const under = (q, mat) => { const y1 = mat ? yieldLow(mat, v) : null; return y1 === null ? { lost: mat || '-' } : { ...hold(q.t - q.CA, y1), t: Math.min(q.t - q.CA, t1), Fy: round(y1), cut: q.t - q.CA > t1 + 0.005 }; };
    seat = A ? under(A, v.ring.mat) : under(plate, B.mat); if (A && plate && A.t - A.CA > plate.t - plate.CA + 0.005 && !seat.lost && (inside === null || inside + 0.5 < seat.wide)) { say('narrow', { d: seat.wide }, R.wide); seat = under({ ...A, t: Math.min(A.t, plate.t + A.CA - plate.CA) }, v.ring.mat); }
    if (seat.lost) { say('fy', { name: seat.lost }); seat = null; }
  }
  const ratio = (f, q) => f.M / (d * d * (wt * (1 - 0.4 * Av) + q.w)), press = (f, q, J, tn = t1) => (q === null || J <= 0.785 ? (wtD * (1 + 0.4 * AvB) + 1.273 * f.M / (d * d)) : J > 1.54 ? null : (wtD * (1 + 0.4 * AvB) + q.w) / (0.607 - 0.18667 * J ** 2.3) - q.w) / (us ? 12 : 1000) / (tn / Th);
  /** The most that the shell may carry in compression, with the liquid h over the place. */
  const most = (tn, h, mat, anch) => {
    const Fy = yieldLow(mat, v), t = tn / Th; if (api) { const deep = G * h * d * d / (t * t), a = K.comp.k[i] * t / d; if (Fy === null) return null; return { v: deep >= K.comp.over[i] ? a : Math.min(a / 2.5 + K.comp.add[i] * Math.sqrt(G * h), 0.5 * Fy), deep }; }
    if (Fy === null) return null; const F = K.FL, y1 = Math.min(Fy, F.fyMost[i]), Rt = (D / 2 + tn / 2) / tn, sa = Math.min(F.a * y1 / (2 * (F.b + Rt)), y1 / 2, Math.max(F.C0 / (F.c + Rt), F.floor) * F.E[i] / (2 * Rt)); if (anch) return { v: K.more * sa, sa, ds: 0 };
    const p = us ? 62.4 * G * h / 144 : 9.80665e-3 * G * h, P = p / F.E[i] * Rt * Rt, Cc = P <= 0.064 ? 0.72 * P ** 0.84 : Math.min(0.22, 0.045 * Math.log(P + 0.0018) + 0.194), ds = Cc * F.E[i] / Rt; return { v: K.more * (sa + ds / 2), sa, ds };
  };
  const self = force(false), anch = force(true), J = seat ? ratio(self, seat) : null, Fc = { self: most(t1, H, S.courses[0].mat, false), anch: most(t1, H, S.courses[0].mat, true) }, scSelf = J === null ? null : press(self, seat, J), stands = J !== null && J <= 1.54, pressed = stands && Fc.self && scSelf > Fc.self.v, scAnch = press(anch, null, 0);
  // anchors: because it would lift, because without them its shell is pressed too much and with them it is not, because the wind asks for them, or because they were asked for
  const asks = J !== null && !stands ? 'lift' : pressed && Fc.anch && scAnch <= Fc.anch.v ? 'shell' : wind?.anchors?.asked ? 'wind' : w.anch === 'yes' ? 'asked' : null, F = asks ? anch : self, how = asks ? 'anchored' : 'self'; out.how = how;
  step('Ai', api ? (F.low ? (F.Ai <= K.least + 1e-9 ? 'Ai = 0.007' : 'Ai = 0.5 S1 I / Rwi') : 'Ai = SDS I / Rwi') : F.low ? 'Ai = 0.36 S1 IE / Ri' : 'Ai = 0.7 Sai IE / Ri', api ? (F.low ? (F.Ai <= K.least + 1e-9 ? '0.007' : `0.5 × ${f3(s1)} × ${f2(I)} / ${fig(F.Ri)}`) : `${f3(SDS)} × ${f2(I)} / ${fig(F.Ri)}`) : F.low ? `0.36 × ${f3(s1)} × ${f2(I)} / ${fig(F.Ri)}` : `0.7 × ${f3(SDS)} × ${f2(I)} / ${fig(F.Ri)}`, F.Ai, 'g', R.A);
  { const top = api ? F.Ac >= F.Ai - 1e-12 && K.K * SD1 / Tc * (F.long ? TL / Tc : 1) * I / F.Rc > F.Ai : K.K * SD1 / Tc * (F.long ? TL / Tc : 1) > SDS, tail = `1.5 SD1${F.long ? ' TL / Tc²' : ' / Tc'}`; step('Ac', top ? (api ? 'Ac = Ai' : 'Ac = 0.7 SDS IE / Rc') : api ? `Ac = ${tail} × I / Rwc` : `Ac = 0.7 × ${tail} × IE / Rc`, top ? (api ? f3(F.Ai) : `0.7 × ${f3(SDS)} × ${f2(I)} / ${fig(F.Rc)}`) : `${api ? '' : '0.7 × '}1.5 × ${f3(SD1)}${F.long ? ` × ${f2(TL)} / ${f2(Tc)}²` : ` / ${f2(Tc)}`} × ${f2(I)} / ${fig(F.Rc)}`, F.Ac, 'g', R.A); }
  const k0 = (q) => fig(Math.round(q / kF)), V = step('V', 'V = sqrt((Ai (Ws + Wr + Wf + Wi))² + (Ac Wc)²)', `sqrt((${f3(F.Ai)} × (${k0(Ws)} + ${k0(Wr)} + ${k0(Wf)} + ${k0(Wi)}))² + (${f3(F.Ac)} × ${k0(Wc)})²)`, F.V / kF, uF, R.V) * kF;
  step('M', 'M = sqrt((Ai (Wi Xi + Ws Xs + Wr Xr))² + (Ac Wc Xc)²)', `sqrt((${f3(F.Ai)} × (${k0(Wi)} × ${f2(Xi)} + ${k0(Ws)} × ${f2(Xs)} + ${k0(Wr)} × ${f2(Xr)}))² + (${f3(F.Ac)} × ${k0(Wc)} × ${f2(Xc)})²)`, F.M / kF, uM, R.M); step('slab', 'Ms = sqrt((Ai (Wi Xis + Ws Xs + Wr Xr))² + (Ac Wc Xcs)²)', `Xis = ${f2(Xis)}, Xcs = ${f2(Xcs)}`, F.slab / kF, uM, api ? R.M : R.found); out.base = { V: V * Fo, M: F.M * Fo * L / 1000, slab: F.slab * Fo * L / 1000 };

  // ---- does it hold itself ----
  // AWWA D100, 13.5.4.1.2: with a width of (13-34) over 3.5 % of the diameter a sentence asks for anchors, while (13-33) only stops the liquid that counts there. Read as the first, no figure settles it; where the weight alone keeps the edge down no plate is asked to hold it
  const doubt = !api && stands && !asks && seat.far && ratio(self, { w: 0 }) > 0.785 ? { L: seat.raw, most: K.wide.part * D } : null;
  out.over = { J, ok: J === null || doubt ? null : stands, lift: J !== null && J > 0.785, why: asks, doubt, more: null, wt: wt * Fo / (L / 1000), wa: seat ? seat.w * Fo / (L / 1000) : null };
  if (seat) {
    step('wt', 'wt = Ws / (pi D) + wrs', `(${k0(Wb)} + ${k0(held)}) / (pi × ${f2(d)})`, wt, uN, R.J); step('wa', seat.by === 'flat' ? `wa = ${K.hold.flat[i]} H D ${api ? 'Ge' : 'G'}` : `wa = ${K.hold.root[i]} ta sqrt(Fy H ${api ? 'Ge' : 'G'})`, seat.by === 'flat' ? `${K.hold.flat[i]} × ${f2(H)} × ${f2(d)} × ${f3(Ge)}` : `${K.hold.root[i]} × ${f3(seat.t / Th)} sqrt(${fig(seat.Fy)} × ${f2(H)} × ${f3(Ge)})`, seat.w, uN, R.hold); step('J', `J = M / (D² (wt (1 - 0.4 Av) + wa))${asks ? `, Rwi = ${K.R[0]}` : ''}`.replace('Rwi', api ? 'Rwi' : 'Ri'), `${k0(self.M)}${us ? '' : ' × 1000'} / (${f2(d)}² × (${fig(Math.round(wt))} × (1 - 0.4 × ${f3(Av)}) + ${fig(Math.round(seat.w))}))`, J, '', R.J);
    if (seat.cut) say('under-shell', { t: t1 }, R.wide); if (!api && seat.by === 'flat') say('hold-most', {}, R.wide); if (doubt) { open.push('quake-over'); say('anchor-doubt', doubt, R.wide); } if (v.loads.press) say('press-typed'); else if (api) say('no-press', {}, R.J);
  } else { open.push('quake-over'); if (!plate && !A) say('no-seat', {}, R.hold); }
  // ---- every course: pressed along the shell, and stretched round it, with the forces F; sc: the first one pressed; tell: write its steps ----
  const mAt = (F, z) => { if (!api) return F.M * Math.max(0, 1 - z / high); const over = parts.filter((q) => q.x > z).reduce((a, q) => a + q.all * (q.x - z) / L, 0) + Wr * (Xr - z / L), g = Math.max(0, 1 - z / level.H0); return Math.hypot(F.Ai * (Wi * Xi * g + over), F.Ac * Wc * Xc * g); };
  const E = v.method === 'basic' && api ? 1 : v.E ?? 1;
  const shellOf = (F, sc, tell = false) => S.courses.map((c, k) => {
    const z = z0[k], tn = T[k] - CA[k], t = tn / Th, h = Math.max(0, level.H0 - z) / L, Fy = yieldLow(c.mat, v), first = k === 0; let s, lim;
    if (first) { s = sc; lim = F.anch ? Fc.anch : Fc.self; } else { const above = parts.filter((q) => q.z >= z - 1e-6 && q.x >= z).reduce((a, q) => a + q.all, 0) + borne; s = ((above / (Math.PI * d)) * (1 + 0.4 * AvB) + 1.273 * mAt(F, z) / (d * d)) / (us ? 12 : 1000) / t; lim = most(tn, h, c.mat, F.anch); }
    const comp = { s, most: lim?.v ?? null, ok: s === null || !lim ? null : s <= lim.v + 1e-9 };
    const Y = h, n0 = api ? (us ? 2.6 * Math.max(0, h - 1) : 4.9 * Math.max(0, h - 0.3)) : (us ? 2.6 : 4.9) * h, Nh = n0 * d * S.G, Ni = Y <= 0 ? 0 : DH >= 1.33 ? K.hoop.deep[i] * F.Ai * G * d * H * (Y / H - 0.5 * (Y / H) ** 2) * Math.tanh(y) : Y < 0.75 * d ? K.hoop.mid[i] * F.Ai * G * d * d * (Y / (0.75 * d) - 0.5 * (Y / (0.75 * d)) ** 2) : K.hoop.low[i] * F.Ai * G * d * d, Nc = Y <= 0 ? 0 : K.hoop.wave[i] * F.Ac * G * d * d * C(3.68 * (H - Y) / d) / C(3.68 * H / d), dyn = Math.hypot(Ni, Nc, Av * Nh / (api ? 2.5 : 1));
    const sh = (Nh + dyn) / t, S1 = c.Sd === null ? null : api ? (Fy === null ? null : Math.min(1.33 * c.Sd * E, 0.9 * Fy * E)) : K.more * c.Sd * E, hoop = { s: sh, most: S1, ok: S1 === null ? null : sh <= S1 + 1e-9, Nh, Ni, Nc };
    if (first && tell) {
      const J1 = asks || J === null || J <= 0.785, w1 = fig(Math.round(wtD)), av = f3(AvB); if (s !== null) step('sc', J1 ? `sc = (wt (1 + 0.4 Av) + 1.273 M / D²) / (${us ? 12 : 1000} ts)` : `sc = ((wt (1 + 0.4 Av) + wa) / (0.607 - 0.18667 J^2.3) - wa) / (${us ? 12 : 1000} ts)`, J1 ? `(${w1} × (1 + 0.4 × ${av}) + 1.273 × ${k0(F.M)}${us ? '' : ' × 1000'} / ${f2(d)}²) / (${us ? 12 : 1000} × ${f3(t)})` : `((${w1} × (1 + 0.4 × ${av}) + ${fig(Math.round(seat.w))}) / (0.607 - 0.18667 × ${f2(J)}^2.3) - ${fig(Math.round(seat.w))}) / (${us ? 12 : 1000} × ${f3(t)})`, s, uS, asks ? R.compA : R.comp);
      if (lim) { if (api) { const deep = lim.deep >= K.comp.over[i]; step('Fc', deep ? `Fc = ${us ? '10^6' : 83} ts / D` : `Fc = ${us ? '10^6' : 83} ts / (2.5 D) + ${K.comp.add[i]} sqrt(G H) < 0.5 Fty`, deep ? `${us ? '10^6' : 83} × ${f3(t)} / ${f2(d)}` : `${us ? '10^6' : 83} × ${f3(t)} / (2.5 × ${f2(d)}) + ${K.comp.add[i]} sqrt(${fig(G)} × ${f2(H)})`, lim.v, uS, R.Fc); } else step('Fc', asks ? 'se = 1.333 sa' : 'se = 1.333 (sa + dscr / 2)', asks ? `1.333 × ${f2(lim.sa)}` : `1.333 × (${f2(lim.sa)} + ${f2(lim.ds)} / 2)`, lim.v, uS, R.Fc); }
      step('Nh', api ? (us ? 'Nh = 2.6 D (H - 1) G' : 'Nh = 4.9 D (H - 0.3) G') : `Nh = ${us ? 2.6 : 4.9} D H G`, `${us ? 2.6 : 4.9} × ${f2(d)} × ${api ? `(${f2(h)} - ${us ? 1 : 0.3})` : f2(h)} × ${fig(S.G)}`, Nh, uH, R.hoop); step('Ni', DH >= 1.33 ? `Ni = ${K.hoop.deep[i]} Ai G D H (Y / H - 0.5 (Y / H)²) tanh(0.866 D / H)` : Y < 0.75 * d ? `Ni = ${K.hoop.mid[i]} Ai G D² (Y / (0.75 D) - 0.5 (Y / (0.75 D))²)` : `Ni = ${K.hoop.low[i]} Ai G D²`, `Y = ${f2(Y)}, Ai = ${f3(F.Ai)}`, Ni, uH, R.hoop); step('Nc', `Nc = ${K.hoop.wave[i]} Ac G D² cosh(3.68 (H - Y) / D) / cosh(3.68 H / D)`, `Y = ${f2(Y)}, Ac = ${f3(F.Ac)}`, Nc, uH, R.hoop); step('sT', `s = (Nh + sqrt(Ni² + Nc² + (Av Nh${api ? ' / 2.5' : ''})²)) / t`, `(${f2(Nh)} + ${f2(dyn)}) / ${f3(t)}`, sh, uS, R.hoop);
    }
    return { n: c.n, comp, hoop };
  });
  const down = api ? Wb + perm + WfB + wp : Wb + perm + Wi + Wc, limit = K.slide * down * (1 - 0.4 * Av);   // what holds it from sliding
  // thicker plates under the shell that would do without anchors: said, for the one who draws decides. All of the shell has to hold the larger forces of a tank without anchors, and friction its push; and AWWA D100 must not ask for anchors all the same
  if (asks === 'lift' || asks === 'shell') {
    const mat = A ? v.ring.mat : B.mat, y1 = yieldLow(mat, v), ca = A ? A.CA : plate?.CA ?? 0, now = seat.t + ca; if (y1 !== null) for (const t of v.stock.ts) { if (t <= now + 0.005 || t - ca > t1 + 0.005) continue; const q = hold(t - ca, y1), j = ratio(self, q), s = press(self, q, j); if (j <= 1.54 && s !== null && (api || !q.far) && self.V <= limit && shellOf(self, s).every((c) => c.comp.ok === true && c.hoop.ok === true)) { out.over.more = { t, L: q.wide }; break; } }
  }
  out.plates = third && api && SDS >= K.butt - 1e-9 && B.kind !== 'disc'; if (out.plates && plate && !A) fail('over', 'ring', {}, R.butt);

  // ---- anchors ----
  if (asks) {
    const m = D / 1000, dead = (Wb + heldDead) * Fo, U = 4 * out.base.M / m - dead * (1 - 0.4 * Av), typed = w.n ?? wind?.given?.n ?? null, q = anchorsOf({ least: K.least4, spacing: us ? K.spacing[1] * IN : K.spacing[0] }, { U, Do: D + T[0], n: typed }), chair = U <= 0 ? 0 : api ? K.pull * q.each : Math.max(0, K.pull * 4 * out.base.M / (q.n * m) - dead * (1 - 0.4 * Av) / q.n);
    out.anchors = { ...q, typed, chair, least: K.least4 }; step('U', 'U = 4 M / D - W (1 - 0.4 Av)', `4 × ${k0(F.M)} / ${f2(d)} - ${k0(Wb + heldDead)} × (1 - 0.4 × ${f3(Av)})`, U / Fo / kF, uF, R.U); say(api ? 'chair' : 'chair-d100', { F: chair }, R.pull); if (api) say('hooked', {}, R.hooked); say('circle', {}, R.U);
    if (U <= 0) say('anchor-none', {}, R.anchor); if (w.n && wind?.given?.n && w.n !== wind.given.n) say('two-n', { a: w.n, b: wind.given.n });
    if (asks === 'lift' || asks === 'shell') { if (w.anch !== 'yes') fail('over', 'anchor-' + asks, { n: q.n, U: q.U, each: q.each, J: J }, R.anchor); } if (q.few) fail('over', 'anchor-few', { n: q.n, need: q.need }, R.spacing); if (!w.made) say('anchor-draw');
    const W = wind?.anchors?.asked ? wind.anchors : null; if (W) { const we = W.U / q.n; say(we > q.each ? 'pull-wind' : 'pull-quake', { a: we, b: q.each }, R.apart); if (!api) say('pull-both', {}, R.apart); }
  }

  // ---- every course ----
  out.courses = shellOf(F, asks ? scAnch : seat ? scSelf : null, true);
  const bad = (k) => out.courses.filter((c) => c[k].ok === false), worst = (l, k) => l.reduce((a, c) => (c[k].s / c[k].most > a[k].s / a[k].most ? c : a)); for (const [k, ref] of [['comp', R.Fc], ['hoop', R.hoopMost]]) { const l = bad(k); if (l.length) { const q = worst(l, k); fail('shell', k, { n: l.length, list: l.map((c) => c.n), at: q.n, s: q[k].s, most: q[k].most }, ref); } }
  if (out.courses.some((c) => c.comp.ok === null || c.hoop.ok === null)) { open.push('quake-shell'); const names = [...new Set(S.courses.filter((c, k) => yieldLow(c.mat, v) === null || out.courses[k].hoop.most === null).map((c) => c.mat))]; if (names.length) say('fy', { name: names.join(', ') }); }
  if (S.courses.length > 1) say(api ? 'upper' : 'upper-d100', {}, api ? R.M : R.courses); if (!api) say('C0', {}, R.C0);

  // ---- sliding of the full tank, the wave, and what is left to others ----
  const s = { F: V * Fo, most: limit * Fo, by: api && asks ? 'anchors' : null, ok: api && asks ? true : !plate ? (V > limit ? false : null) : V <= limit }; out.slide = s; step('Vs', api ? 'Vs = 0.4 (Ws + Wr + Wf + Wp) (1 - 0.4 Av)' : 'V = 0.7 tan(30°) (Ws + Wr + Wi + Wc) (1 - 0.4 Av)', `${api ? '0.4' : '0.404'} × ${k0(down)} × (1 - 0.4 × ${f3(Av)})`, limit / kF, uF, R.slide);
  if (s.ok === false) fail('slide', api ? 'slide' : 'slide-d100', { F: s.F, most: s.most }, R.slide); else if (s.ok === null) open.push('quake-slide'); if (api && !asks && s.ok !== null) say('friction', {}, R.slide); if (!api) say('slide-asked', {}, R.slide);
  if (api && SDS >= K.weld) say('weld', { V: 2 * V * Fo / (Math.PI * D / 1000) }, R.weld);
  sway(); say('found', { M: out.base.slab, V: out.base.V }, R.found); return out;
}
