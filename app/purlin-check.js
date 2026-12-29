/* SPDX-License-Identifier: Apache-2.0 */
/**
 * purlin-check.js — the strength of the purlins and girts of a portal frame (gen-portal.js), as part of its check (portal-check.js). No DOM. N, mm, MPa.
 * A calculation aid: an engineer has to review it. Only cold-formed channels and Zs (cold-formed.js), bent across their web, LRFD.
 *
 *   checkRows(rec, set, { profileOf, lines, layout }) → { rows, sag, missing, doubt, open }
 *     rows  [{ role: 'purlin' | 'girt', name, util, status, why, id: 'local' | 'lateral' | 'distort' | 'uplift' | 'shear' | 'both', clause, set, at }]       the worst of all the rows and bays
 *     sag   { v, L } the purlin that goes down the most under live load or snow · missing ['sheet'] · doubt ['wind-parts'] · open: keys for the words
 *   beam(at, cuts, fold) → { xs, held, runs, fold, solve(w) }      a beam over the supports `at`, fold(y) times as stiff at y; w: the load on each stretch between cuts, N/mm → { M, V, d } at xs (d for E I = 1)
 *
 * A row in one piece over its supports is a continuous beam of one section. One that ends at each frame is a simple beam. A lapped one, bolted at the support and at both ends of each lap, is
 * continuous where the lap goes 1.5 depths or more past the support on each side (S100-16 I6.2.1 (g)), and simple where it is shorter. In a lap there are two sections: twice as stiff, twice as strong,
 * and the inside flange is held from the support to the end of the lap; from there to where the moment turns it is free. So do the examples II-1 and II-2 of the AISI manual (2002). The bolts of the lap are not looked at.
 * Live load is put on some bays only where it is under 0.96 kPa (20 psf): ASCE 7-16 4.8.1 asks it of a reduced one, and C4.3.3 says why not of a full one, from maintenance. Snow: the three cases of 7.5.1.
 * The load is what the strip halfway to the next rows brings. Only rows under a sheet screwed to them are looked at: it holds their outside flange. Nothing is counted of the sag rods. The sheet is taken to carry what acts along the slope and the weight of a wall.
 * The web is bolted or welded to its support, so it is not crushed over it; those bolts and welds are not looked at here.
 */
import { coldSteel, localMoment, lateralMoment, distortMoment, upliftFactor, shearStrength, coldInertia, coldEffective, E, PHI } from './cold-formed.js';
import { windOnParts } from './wind-parts-asce7.js';
import { spacings, places } from './gen-kit.js';

const G = 9.80665, FINE = 24, FULL_LR = 0.957;
export function beam(at, cuts = [], fold = () => 1) {
  const L = at[at.length - 1], nodes = [...new Set([...at, ...cuts.filter((c) => c > at[0] + 1 && c < L - 1)])].sort((a, b) => a - b).filter((v, i, l) => !i || v - l[i - 1] > 1e-6), n = nodes.length, fixed = new Set(at.map((v) => 2 * nodes.indexOf(v)));
  const len = nodes.slice(1).map((v, i) => v - nodes[i]), folds = len.map((l, e) => fold(nodes[e] + l / 2)), K = Array.from({ length: 2 * n }, () => new Float64Array(4));        // a band: K[i][j - i]
  const put = (i, j, v) => { if (j >= i) K[i][j - i] += v; };
  len.forEach((l, e) => { const k = [[12, 6 * l, -12, 6 * l], [6 * l, 4 * l * l, -6 * l, 2 * l * l], [-12, -6 * l, 12, -6 * l], [6 * l, 2 * l * l, -6 * l, 4 * l * l]]; for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) if (!fixed.has(2 * e + i) && !fixed.has(2 * e + j)) put(2 * e + i, 2 * e + j, folds[e] * k[i][j] / l ** 3); });
  for (const f of fixed) K[f][0] = 1;
  for (let i = 0; i < 2 * n; i++) for (let a = 1; a < 4 && i + a < 2 * n; a++) { const m = K[i][a] / K[i][0]; if (m) for (let b = a; b < 4; b++) K[i + a][b - a] -= m * K[i][b]; }        // no fill outside the band; K[i] is left as it was
  const xs = [], where = []; len.forEach((l, e) => { for (let i = 0; i <= FINE; i++) { xs.push(nodes[e] + l * i / FINE); where.push([e, l * i / FINE]); } });
  const held = new Set(); at.forEach((v) => { const k = nodes.indexOf(v); if (k > 0) held.add(k * (FINE + 1) - 1); });      // the last sample before each support
  folds.forEach((f, e) => { if (e && f !== folds[e - 1]) held.add(e * (FINE + 1) - 1); });      // and before the end of each lap
  return { xs, held, runs: len.map((l, e) => [nodes[e], nodes[e + 1]]), fold: where.map(([e]) => folds[e]), solve(w) {
    const F = new Float64Array(2 * n); len.forEach((l, e) => { const q = -w[e]; F[2 * e] += q * l / 2; F[2 * e + 1] += q * l * l / 12; F[2 * e + 2] += q * l / 2; F[2 * e + 3] -= q * l * l / 12; }); for (const f of fixed) F[f] = 0;
    for (let i = 0; i < 2 * n; i++) for (let a = 1; a < 4 && i + a < 2 * n; a++) F[i + a] -= K[i][a] / K[i][0] * F[i];
    for (let i = 2 * n - 1; i >= 0; i--) { for (let a = 1; a < 4 && i + a < 2 * n; a++) F[i] -= K[i][a] * F[i + a]; F[i] /= K[i][0]; }
    const M = new Float64Array(xs.length), V = new Float64Array(xs.length), d = new Float64Array(xs.length);
    where.forEach(([e, x], i) => {
      const l = len[e], q = w[e], k = folds[e], [a, r, b, s] = F.slice(2 * e, 2 * e + 4), t = x / l, m0 = k * (6 * (b - a) / l ** 2 - (4 * r + 2 * s) / l) - q * l * l / 12, m1 = k * (-6 * (b - a) / l ** 2 + (2 * r + 4 * s) / l) - q * l * l / 12;   // + : the top is pressed
      M[i] = m0 + (m1 - m0) * t + q * x * (l - x) / 2; V[i] = (m1 - m0) / l + q * (l / 2 - x);
      d[i] = -(a * (1 - 3 * t * t + 2 * t ** 3) + r * l * (t - 2 * t * t + t ** 3) + b * (3 * t * t - 2 * t ** 3) + s * l * (t ** 3 - t * t)) + q * x * x * (l - x) ** 2 / 24 / k;
    });
    return { M, V, d };
  } };
}

/** What a section can carry, with its φ, under a sheet screwed to its outside flange. */
function strengths(p, fy, span) {
  const Mn = localMoment(p, fy); if (!Mn) return null; const D = distortMoment(p, fy)?.Mn ?? Infinity, U = upliftFactor(p, span), kept = new Map(), outside = D < Mn ? [PHI.bend * D, 'distort'] : [PHI.bend * Mn, 'local'];
  // the inside flange, held at the ends of Lb alone
  const free = (Lb, Cb) => { const l = Math.ceil(Lb / 50) * 50, c = Math.floor(Cb * 20) / 20, k = l + '|' + c; if (!kept.has(k)) { const L = lateralMoment(p, fy, l, c)?.Mn ?? 0; kept.set(k, L < Math.min(D, Mn) ? [PHI.bend * L, 'lateral'] : outside); } return kept.get(k); };
  return { U, full: PHI.bend * Mn, shear: PHI.shear * shearStrength(p, fy), outside, free, pulled: (Lb, Cb) => (U.R ? [PHI.bend * U.R * Mn, 'uplift'] : free(Lb, Cb)) };
}
const CLAUSE = { local: 'F3.1', lateral: 'F2.1', distort: 'F4.1', uplift: 'I6.2.1', shear: 'G2.1', both: 'H2' };

/** The worst place of one beam under one combination: m its moments (+: the outside flange pressed), v its shears, pulled: by wind. */
function worst(B, S, m, v, pulled, name) {
  let best = { util: 0 }; const take = (util, id) => { if (util > best.util) best = { util, id, clause: 'AISI S100-16 ' + CLAUSE[id], set: name }; }, n = B.xs.length;
  for (let i = 0; i < n; i++) {
    if (m[i] > 1 || (m[i] < -1 && B.fold[i] > 1)) { take(Math.abs(m[i]) / S.outside[0] / B.fold[i], S.outside[1]); continue; } if (!(m[i] < -1)) continue;
    // the inside flange is pressed from here to where the moment turns, or to the next support, which holds it
    let j = i, top = -m[i]; while (j + 1 < n && m[j + 1] < -1 && !B.held.has(j)) { j++; top = Math.max(top, -m[j]); }
    const a = B.xs[i && !B.held.has(i - 1) ? i - 1 : i], b = B.xs[j + 1 < n && !B.held.has(j) ? j + 1 : j], at = (f) => { const x = a + (b - a) * f; let k = i; while (k < j && B.xs[k] < x) k++; return -m[k]; };
    const [c, id] = (pulled ? S.pulled : S.free)(b - a, 12.5 * top / (2.5 * top + 3 * at(0.25) + 4 * at(0.5) + 3 * at(0.75))); take(top / c, id); i = j;
  }
  for (let i = 0; i < n; i++) { const q = Math.abs(v[i]) / S.shear / B.fold[i], k = Math.abs(m[i]) / S.full / B.fold[i]; take(q, 'shear'); if (Math.min(k, q) > 0.1) take(Math.hypot(k, q), 'both'); }
  return best;
}

export function checkRows(rec, set, { profileOf, lines: F, layout }) {
  const out = { rows: [], sag: null, missing: [], doubt: [], open: [] }, bays = spacings(rec.bays, 60); if (!layout || !bays) return out;
  const Y = places(bays), long = Y[Y.length - 1], cos = Math.cos(F.theta * Math.PI / 180), whole = rec.run === 'through', steel = coldSteel(rec.coldMat), fail = (role, name, why) => out.rows.push({ role, name, util: null, status: 'open', why, set: '', at: '' });
  const roofs = layout.rows || [], sides = ['L', 'R'].map((w) => [w, layout.girts?.[w] || []]).filter(([, z]) => z.length), roles = [...(roofs.length ? ['purlin'] : []), ...(sides.length ? ['girt'] : [])]; if (!roles.length) return out;
  const w = set.wind && set.wind.v !== null ? set.wind : null, wind = w ? windOnParts({ V: w.v, exposure: w.exp, Kzt: w.kzt, enclosure: w.enc, eave: F.eave, mean: Math.max((F.eave + F.high) / 2, 1), theta: F.theta, wide: F.xR - F.xL, long, mono: rec.roof === 'mono' }) : null, W = wind && !wind.error ? wind : null;
  if (wind?.error) out.doubt.push('wind-parts');
  if (rec.over > 0) out.open.push('over'); if (layout.doors?.length) out.open.push('doors');
  if (set.sheet === null) out.missing.push('sheet');
  const cuts = (list) => list.flatMap((c) => [c, long - c]), inner = Y.slice(1, -1), half = rec.lap / 2, two = (y) => (inner.some((q) => Math.abs(q - y) < half) ? 2 : 1), gable = (y) => Math.min(y, long - y);
  let pulls = false;
  for (const role of roles) {
    const name = rec[role], p = profileOf(name); if (!p) continue;
    if (p.kind !== 'LC' && p.kind !== 'Z') { fail(role, name, 'not-cold'); continue; }
    if (!steel) { fail(role, name, 'cold-steel'); continue; } if (set.sheet !== 'screwed') { fail(role, name, set.sheet === 'seam' ? 'seam' : 'sheet'); continue; }
    const S = strengths(p, steel.fy, Math.max(...bays)); if (!S) { fail(role, name, 'thin'); continue; }
    const lapped = rec.run === 'lap' && inner.length > 0, tied = lapped && half >= 1.5 * p.d - 0.5, joined = whole || tied, cut = cuts(role === 'purlin' ? W?.cuts || [] : W?.wallCuts || []);
    if (lapped) { const k = tied ? 'laps' : 'lap-short'; if (!out.open.includes(k)) out.open.push(k); }
    const own = p.mass * G / 1000, beams = tied ? [beam(Y, [...cut, ...inner.flatMap((y) => [y - half, y + half])], two)] : (whole ? [Y] : bays.map((_, i) => [Y[i], Y[i + 1]])).map((at) => beam(at, cut)); let top = null;
    if (role === 'girt' && joined && layout.doors?.length) beams.push(...bays.map((_, i) => beam([Y[i], Y[i + 1]], cuts(W?.wallCuts || []))));       // a door cuts the piece: the bays beside it stand alone
    // the strips: { at, wide (on the surface), dead, roof load per plan, press(y, area) }
    const strips = role === 'purlin' ? roofStrips(roofs, F, cos).map((s) => ({ ...s, dead: Math.max((set.dead || 0) * 1e-3 * s.wide, own) * cos, own: own * cos, plan: 1e-3 * s.wide * cos * cos,
      press: (y, A) => s.bits.reduce((t, [x, b]) => { const e = Math.min(x - F.xL, F.xR - x), r = Math.min(1e9, ...F.ridges.map((q) => Math.abs(q - x))), q = W.roof(W.roofZone(e, r, gable(y)), A); return { in: t.in + q.in * b * 1e-6, out: t.out + q.out * b * 1e-6 }; }, { in: 0, out: 0 }) }))
      : sides.flatMap(([side, z]) => z.map((h, i) => { const wide = ((z[i + 1] ?? F.eave) - (z[i - 1] ?? 0)) / 2; return { at: side + (i + 1), wide, dead: 0, own: 0, plan: 0, press: (y, A) => { const q = W.wall(gable(y) < W.a ? '5' : '4', A); return { in: q.in * wide * 1e-6, out: q.out * wide * 1e-6 }; } }; }));
    const seen = new Set();
    for (const s of strips) {
      for (const [bi, B] of beams.entries()) {
        const mid = B.runs.map(([a, b]) => (a + b) / 2), spanOf = (y) => { const i = Math.max(0, Y.findIndex((q) => q >= y) - 1); return [i, bays[i]]; }, area = (y) => { const l = spanOf(y)[1]; return l * Math.max(s.wide, l / 3); };
        const pw = W ? mid.map((y) => s.press(y, area(y))) : null, key = JSON.stringify([bi < bays.length ? bays[bi] : 0, joined, B.runs.map(([a, b]) => b - a), s.wide.toFixed(1), s.dead, s.plan, pw]); if (seen.has(key)) continue; seen.add(key);
        const N = B.xs.length, zero = { M: new Float64Array(N), V: new Float64Array(N) }, scale = (q, f) => ({ M: q.M.map((v) => v * f), V: q.V.map((v) => v * f) });
        const one = (B.one ??= B.solve(mid.map(() => 1))), D = scale(one, s.dead), own1 = scale(one, s.own), win = pw && B.solve(pw.map((q) => q.in)), wout = pw && B.solve(pw.map((q) => q.out));
        const some = (id, make) => ((B.parts ??= {})[id] ??= make(bays.length).map((on) => B.solve(mid.map((y) => (on.has(spanOf(y)[0]) ? 1 : 0))))), split = role === 'purlin' && joined && bays.length > 1;
        const roofLoads = [['Lr', set.live, 0, set.live < FULL_LR && patterns], ['S', set.snow, 0.5, snowCases]].filter(([, q]) => q > 0 && s.plan).map(([n, q, still, make]) => [n, [one, ...(split && make ? some(n, make) : [])].map((u) => ({ M: u.M.map((v, i) => q * s.plan * (still * one.M[i] + (1 - still) * v)), V: u.V.map((v, i) => q * s.plan * (still * one.V[i] + (1 - still) * v)) }))]);
        const go = (label, fd, dead, fr, list, fw, wd, pulled = false) => { for (const [ri, r] of list.entries()) {
          const m = new Float64Array(N), v = new Float64Array(N); for (let i = 0; i < N; i++) { m[i] = fd * dead.M[i] + fr * r.M[i] + (wd ? fw * wd.M[i] : 0); v[i] = fd * dead.V[i] + fr * r.V[i] + (wd ? fw * wd.V[i] : 0); }
          if (pulled && S.U.R && m.some((q) => q < -1)) pulls = true; const q = worst(B, S, m, v, pulled, label); if (!top || q.util > top.util) top = { ...q, at: s.at, part: ri > 0 };
        } }, none = [zero];
        if (role === 'purlin') {
          go('1.4 D', 1.4, D, 0, none, 0, null);
          for (const [n, r] of roofLoads) { go(`1.2 D + 1.6 ${n}${win ? ' + 0.5 W' : ''}`, 1.2, D, 1.6, r, 0.5, win); if (win) go(`1.2 D + W + 0.5 ${n}`, 1.2, D, 0.5, r, 1, win); }
          if (win && !roofLoads.length) go('1.2 D + W', 1.2, D, 0, none, 1, win);
          if (wout) go('0.9 D + W', 0.9, own1, 0, none, 1, wout, true);
          for (const [n, q] of [['Lr', set.live], ['S', set.snow]]) if (q > 0) {
            const load = q * s.plan, Mx = Math.max(...one.M.map((v, i) => Math.abs(v) / B.fold[i])) * (load + s.dead), I = coldInertia(p, Mx) || coldEffective(p, steel.fy).Ie;
            B.xs.forEach((x, i) => { const v = one.d[i] * load / (E * I), L = spanOf(x)[1]; if (!out.sag || v / L > out.sag.v / out.sag.L) out.sag = { v, L, set: n, at: s.at }; });
          }
        } else if (win) { go('W', 0, D, 0, none, 1, win); go('W', 0, D, 0, none, 1, wout, true); }
      }
    }
    // a girt with no wind worked out has nothing to be checked for; where there is none, nothing loads it
    if (role === 'girt' && !W) { if (set.wind !== false) fail(role, name, 'nowind'); continue; }
    if (top) out.rows.push({ role, name, util: top.util, status: top.util > 1 ? 'over' : 'ok', why: null, ...(!S.U.R && W ? { limits: S.U.out } : {}), id: top.id, clause: top.clause, set: top.set, at: top.at, ...(top.part ? { part: true } : {}) });
  }
  if (pulls) out.open.push('uplift');
  return out;
}

/** The bays with full snow where the rest has half of it (ASCE 7-16, 7.5.1): an end bay, all but an end bay, any two side by side. */
function snowCases(n) {
  const all = Array.from({ length: n }, (_, i) => i); return [new Set([0]), new Set([n - 1]), new Set(all.slice(1)), new Set(all.slice(0, -1)), ...all.slice(1).map((i) => new Set([i - 1, i]))];
}
/** The bays with live load at once: every other one, and the two beside each support with every other one from there on. Which give the greatest moments. */
function patterns(n) {
  const all = Array.from({ length: n }, (_, i) => i), out = [0, 1].map((o) => new Set(all.filter((i) => i % 2 === o)));
  for (let k = 1; k < n; k++) out.push(new Set(all.filter((i) => (i < k ? (k - 1 - i) % 2 === 0 : (i - k) % 2 === 0)))); return out;
}

/** The strip of each purlin: halfway to its neighbors on the same slope, and to the end of the slope past the last ones. bits: [x of its middle, width on the slope] */
function roofStrips(rows, F, cos) {
  const ends = [F.xL, ...F.ridges, ...F.cols.slice(1, -1), F.xR].sort((a, b) => a - b), out = [];
  for (const q of new Set(rows.map((r) => r.q))) {
    const l = rows.filter((r) => r.q === q).sort((a, b) => a.x - b.x), lo = Math.max(...ends.filter((x) => x <= l[0].x)), hi = Math.min(...ends.filter((x) => x >= l[l.length - 1].x));
    l.forEach((r, i) => { const a = i ? (l[i - 1].x + r.x) / 2 : lo, b = i < l.length - 1 ? (l[i + 1].x + r.x) / 2 : hi, n = 8; out.push({ at: `${q + 1}.${rows.filter((o) => o.q === q && o.s <= r.s).length}`, wide: (b - a) / cos, bits: Array.from({ length: n }, (_, k) => [a + (b - a) * (k + 0.5) / n, (b - a) / n / cos]) }); });
  }
  return out;
}

/** The lightest section of the same family that carries what a row has to and goes down no more than `limit`: { purlin?: name, girt?: name }, and in `stuck` the roles without one. */
export async function proposeRows(rec, set, o, { roles, limit, names, fits = () => true, tick = async () => {} }) {
  const to = {}, stuck = [];
  for (const role of roles) {
    const was = o.profileOf(rec[role]), only = { ...o, layout: role === 'purlin' ? { ...o.layout, girts: {} } : { ...o.layout, rows: [] } }, list = names.map((n) => o.profileOf(n)).filter((p) => p && p.kind === was.kind && p.c > 0 && p.mass > was.mass).sort((a, b) => a.mass - b.mass || a.d - b.d); let next = null;
    for (const p of list) { const q = { ...rec, ...to, [role]: p.name }; if (!fits(q)) continue; await tick(); const a = checkRows(q, set, only), r = a.rows[0]; if (r?.util <= 1 && r.util !== null && !(a.sag && a.sag.v > a.sag.L / limit)) { next = p.name; break; } }
    if (next) to[role] = next; else stuck.push(role);
  }
  return { to, stuck };
}
