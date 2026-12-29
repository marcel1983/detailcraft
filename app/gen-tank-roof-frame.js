/* SPDX-License-Identifier: Apache-2.0 */
/**
 * gen-tank-roof-frame.js — the steel that carries the cone roof of a tank (gen-tank-roof.js): rafters from the shell to the column in the middle, their clips and bolts, the column and its foot. No DOM. Millimeters. Sizes: tank/roof-frame.js.
 * The plates of the roof lie on the rafters and are not welded to them. The foot stands on a wear plate that is welded to the bottom, between four guides that are welded to that plate only: the column is not fixed to the bottom.
 *
 *   buildRoofFrame(K, rec, { D, ts, stats, legs }, P, roof) → true, or false when it was refused      sets P.frame { ...planFrame, at (angle of the first rafter), clear (its clips from the nearest seam of the shell), kgRaf, kgClip, kgCol,
 *         kg (all of it), carried (what the shell carries of it), rest (what the shell carries of the whole roof), roofKg (framing without the column and its foot) }
 *       pieces X<n> (rafter), XO<n> (clip on the shell), XI<n> (clip on the round plate), ZC (column), ZT (round plate), ZG<n> (its stiffeners), ZL (plate under the column), ZW (wear plate), ZA<n> (guides)
 *       bolts XB<n>.<1-4>; welds XV<n>.<course plate> (clip to the shell), XC<n>, ZS1 (column to the round plate), ZS2 (column to its plate), ZV<n> (stiffeners), ZU<n> (guides), ZF<side>.<n> (wear plate to the bottom)
 */
import { mm, cutKg } from './gen-kit.js';
import { arcPath } from './gen-tank-plan.js';
import { turnFor, SEAM_CLEAR, chairYield } from './tank-anchor.js';
import { planFrame, spacingOf, ownLoad, frameRows, shareOfShell } from './tank/roof-frame.js';

const D2R = Math.PI / 180, STEEL = 7.85e-6, mod = (a) => ((a % 360) + 360) % 360;

export function buildRoofFrame(K, rec, { D, ts, stats, legs }, P, roof) {
  const F = roof.frame, stop = (code, fills = {}) => { K.say('tank-roof-' + code, Object.fromEntries(Object.entries(fills).map(([k, v]) => [k, typeof v === 'number' ? mm(v) : v])), true); return false; }; if (!stats.bottom) return stop('nobottom');
  const c = rec.courses.length - 1, v = stats.calc?.v ?? null, CA = roof.ca ?? rec.liquid.ca, Fy = v ? chairYield(roof.mat, v) : null, api = v?.code === 'api650-13', lim = api ? spacingOf({ t: P.t, CA, Fy, loads: roof.loads, own: ownLoad(P) }) : {}, sec = (name) => K.profileOf(name), z0 = K.o[2];
  // what the foot stands on: the plates of the bottom under it, the highest of them
  const dir = (rec.bottom.dir ?? 0) * D2R, spin = ([x, y]) => [x * Math.cos(dir) - y * Math.sin(dir), x * Math.sin(dir) + y * Math.cos(dir)], floorOf = (key) => { const m = K.by.get(key); return m.start[2] - z0 + K.profileOf(m.profile).t / 2; };
  const under = (w) => (stats.bottom.at ? stats.bottom.at.flatMap((r) => r.plates.map(([x0, x1], j) => ({ key: `B${r.i + 1}.${j + 1}`, x0, x1, y0: r.y0, y1: r.y1 }))).filter((q) => K.by.has(q.key) && q.x0 < w / 2 && q.x1 > -w / 2 && q.y0 < w / 2 && q.y1 > -w / 2) : [{ key: 'B1.1', x0: -1e6, x1: 1e6, y0: -1e6, y1: 1e6 }]).map((q) => ({ ...q, z: floorOf(q.key) }));
  const ask = (floor) => planFrame({ P, D, ts: ts[c], high: stats.high, legs, turn: rec.top.turn, over: rec.top.weld, F, sys: rec.units, floor, sec, spacing: lim.b > 0 ? lim.b : null }); let X = ask(0); if (X.why) return stop(...X.why); const pads = under(X.wear.w), floor = Math.max(...pads.map((q) => q.z)); if (floor) { X = ask(floor); if (X.why) return stop(...X.why); }

  // ---- where they stand: clear of the seams of the top course and of the openings in it ----
  const course = stats.high - rec.courses[c].h, zs = X.ro.pts.map((p) => p[1]), z1 = Math.min(...zs), z2 = Math.max(...zs), half = X.ro.t / 2 + X.weld, seams = Array.from({ length: stats.n }, (_, j) => mod(stats.turn(c) + j * stats.step)), holes = [];
  if (c && z1 < course + 10) return stop('clip-low', { z: z1, seam: course });
  for (const q of stats.open || []) { const S = q.size0, R = (S.pad ? S.pad.d : S.od) / 2 + Math.max(S.weld?.pad ?? 0, S.weld?.neck ?? 0), dz = q.z < z1 ? z1 - q.z : q.z > z2 ? q.z - z2 : 0; if (dz >= R) continue; const w = Math.sqrt(R * R - dz * dz), n = Math.ceil(2 * w / 100); for (let i = 0; i <= n; i++) holes.push(mod(q.at + (-w + 2 * w * i / n) / X.r / D2R)); }
  const at = turnFor(X.n, [...seams, ...holes], X.r, half, F.at), to = (l) => (l.length ? turnFor(X.n, l, X.r, half, at.at).clear : Infinity), clear = { seam: to(seams), hole: to(holes), low: c ? z1 - course : Infinity };
  if (clear.hole < 2) return stop('clip-hole', { d: Math.max(0, clear.hole) }); if (Math.min(clear.seam, clear.low) < SEAM_CLEAR - 0.5) K.say('tank-roof-clip-seam', { d: mm(Math.max(0, clear.seam)), low: mm(Math.min(clear.low, 9999)), min: String(SEAM_CLEAR) }); if (clear.hole < SEAM_CLEAR) K.say('tank-roof-clip-near', { d: mm(clear.hole), min: String(SEAM_CLEAR) });
  if (stats.level !== null && X.low < stats.level) K.say('tank-roof-wet', { z: mm(X.low), h: mm(stats.level) });

  // ---- rafters, clips, bolts ----
  const one = rec.ship === 'one', field = one ? {} : { field: true }, hold = one ? { attach: 'C1.1' } : rec.ship === 'courses' ? { attach: `C${c + 1}.1` } : {}, main = one ? 'C1.1' : null, onCol = { attach: main || 'ZC' }, W = { type: 'fillet', size: X.weld }, S = X.S; let kgRaf = 0;
  for (let i = 0; i < X.n; i++) {
    const g = at.at + i * X.step, a = g * D2R, R = [Math.cos(a), Math.sin(a)], Y = [-R[1], R[0]], p = ([r, z], y = 0) => [R[0] * r + Y[0] * y, R[1] * r + Y[1] * y, z], k = i + 1, like = (o) => (i ? { like: { of: o, turn: i * X.step * D2R, up: 0 } } : {}), side = X.y + X.w / 2;
    K.bar(`X${k}`, { type: 'beam', profile: X.sec, material: F.mat, a: p(X.a, side), b: p(X.b, side), u: [Y[0], Y[1], 0], name: 'gen.name.tank-rafter', ...(main ? { attach: main } : {}) }); kgRaf += S.mass * X.L / 1000;
    K.plate(`XO${k}`, { loop: X.ro.pts.map((q) => p(q)), n: [Y[0], Y[1], 0], t: X.ro.t, material: F.mat, name: 'gen.name.tank-rafter-clip', ...like('XO1'), ...hold });
    K.plate(`XI${k}`, { loop: X.ri.pts.map((q) => p(q)), n: [Y[0], Y[1], 0], t: X.ri.t, material: F.mat, name: 'gen.name.tank-rafter-clip', ...like('XI1'), ...onCol });
    [[X.out, 'XO'], [X.inn, 'XI']].forEach(([l, q], m) => l.forEach((h, j) => K.through(`XB${k}.${2 * m + j + 1}`, { at: p(h, -X.ro.t / 2), axis: [Y[0], Y[1], 0], grip: X.ro.t + S.tw, d: X.d, hole: X.hole, on: [`X${k}`, q + k] })));
    const j = Math.min(stats.n, Math.floor(mod(g - stats.turn(c)) / stats.step) + 1), foot = X.ro.pts.filter((q) => q[0] === X.r); K.weld(`XV${k}`, `XO${k}`, `C${c + 1}.${j}`, { ...W, sides: 'both', path: foot.map((q) => p(q, X.ro.t / 2)), ...(rec.ship === 'plates' ? { field: true } : {}), reach: 2 });
    K.weld(`XC${k}`, `XI${k}`, 'ZT', { ...W, sides: 'both', path: [p(X.ri.pts[0], X.ri.t / 2), p(X.ri.pts[1], X.ri.t / 2)] });
  }
  // ---- the column, the round plate on it and its foot ----
  const disc = (r, z) => [[r, 0, z, 1], [-r, 0, z, 1]], C = X.col, square = (w, z) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => [...spin([x * w / 2, y * w / 2]), z]);
  K.bar('ZC', { type: 'column', profile: C.sec, material: F.colMat, a: [0, 0, C.z0], b: [0, 0, C.z1], u: [Math.cos(dir), Math.sin(dir), 0], name: 'gen.name.tank-column', ...(main ? { attach: main } : {}) });
  K.plate('ZT', { loop: disc(X.crown.r, X.crown.z - X.crown.t / 2), n: [0, 0, 1], t: X.crown.t, material: F.mat, name: 'gen.name.tank-crown', ...onCol }); K.weld('ZS1', 'ZC', 'ZT', { ...W, path: arcPath(C.r, 0, 2 * Math.PI, C.z1) });
  for (let i = 0; i < (X.gus?.n ?? 0); i++) { const a = dir + (i + 0.5) * 2 * Math.PI / X.gus.n, p = ([r, z], y = 0) => [Math.cos(a) * r - Math.sin(a) * y, Math.sin(a) * r + Math.cos(a) * y, z], h = X.gus.t / 2, G = X.gus.pts, k = i + 1; K.plate(`ZG${k}`, { loop: G.map((q) => p(q)), n: [-Math.sin(a), Math.cos(a), 0], t: X.gus.t, material: F.mat, name: 'gen.name.tank-crown-rib', ...(i ? { like: { of: 'ZG1', turn: i * 2 * Math.PI / X.gus.n, up: 0 } } : {}), ...onCol }); K.weld(`ZV${k}.1`, `ZG${k}`, 'ZT', { ...W, sides: 'both', path: [p(G[0], h), p(G[1], h)] }); K.weld(`ZV${k}.2`, `ZG${k}`, 'ZC', { ...W, sides: 'both', path: [p(G[4], h), p(G[5], h)], reach: 2 }); }
  const L = X.load, w = X.wear, g = X.guide, zw = floor + w.t; K.plate('ZL', { loop: square(L.w, C.z0 - L.t / 2), n: [0, 0, 1], t: L.t, material: F.mat, name: 'gen.name.tank-column-base', ...onCol }); K.weld('ZS2', 'ZC', 'ZL', { ...W, path: arcPath(C.r, 0, 2 * Math.PI, C.z0) });
  K.plate('ZW', { loop: square(w.w, floor + w.t / 2), n: [0, 0, 1], t: w.t, material: F.mat, name: 'gen.name.tank-wear', ...(main ? { attach: main } : {}) });
  for (let i = 0; i < g.n; i++) {
    const a = dir + i * Math.PI / 2, x = L.w / 2 + g.gap + g.t / 2, p = (o, y, z) => [Math.cos(a) * o - Math.sin(a) * y, Math.sin(a) * o + Math.cos(a) * y, z];
    K.plate(`ZA${i + 1}`, { loop: [p(x, -g.w / 2, zw), p(x, g.w / 2, zw), p(x, g.w / 2, zw + g.h), p(x, -g.w / 2, zw + g.h)], n: [Math.cos(a), Math.sin(a), 0], t: g.t, material: F.mat, name: 'gen.name.tank-guide', ...(i ? { like: { of: 'ZA1', turn: i * Math.PI / 2, up: 0 } } : {}), attach: main || 'ZW' }); K.weld(`ZU${i + 1}`, `ZA${i + 1}`, 'ZW', { ...W, path: [p(x + g.t / 2, -g.w / 2, zw), p(x + g.t / 2, g.w / 2, zw)] });
  }
  // the wear plate is welded all round to what it lies on: a stretch for each plate of the bottom
  let step = 0; for (let s = 0; s < 4; s++) {
    const h = w.w / 2, e = [[-h, -h], [h, -h], [h, h], [-h, h]], a = e[s], b = e[(s + 1) % 4], q = (k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k], cuts = [0, 1]; for (const o of pads) for (const [ax, val] of [[0, o.x0], [0, o.x1], [1, o.y0], [1, o.y1]]) { const len = b[ax] - a[ax]; if (Math.abs(len) > 1) { const k = (val - a[ax]) / len; if (k > 1e-6 && k < 1 - 1e-6) cuts.push(k); } } cuts.sort((x, y) => x - y);
    cuts.slice(1).forEach((k1, i) => { const k0 = cuts[i], len = (k1 - k0) * w.w; if (len < 2) return; const m = q((k0 + k1) / 2), on = pads.filter((o) => m[0] > o.x0 && m[0] < o.x1 && m[1] > o.y0 && m[1] < o.y1).sort((x, y) => y.z - x.z)[0]; if (!on) return; const off = floor - on.z; step = Math.max(step, off); K.weld(`ZF${s + 1}.${i + 1}`, 'ZW', on.key, { ...W, path: [[...spin(q(k0)), floor], [...spin(q(k1)), floor]], ...field, ...(off > 1 ? { reach: Math.ceil(off + 1) } : {}), ...(len < 20 ? { maybe: true } : {}) }); });
  }
  if (step > 1) K.say('tank-roof-foot-lap', { d: mm(step) }); else if (pads.length > 1) K.say('tank-roof-foot-seam');

  // ---- weights: what the shell carries is told apart, for the wind and the earthquake ask for it ----
  const weigh = (re) => K.members.filter((m) => re.test(m.key)).reduce((s, m) => { const q = K.profileOf(m.profile), o = m.outline?.pts, len = Math.hypot(...m.end.map((x, i) => x - m.start[i])); return s + (m.type !== 'plate' ? q.mass * len / 1000 : o ? cutKg(o, q.t) : len * q.width * q.t * STEEL); }, 0);
  const kgOut = weigh(/^XO/), kgTop = weigh(/^(XI|ZT|ZG)/), kgCol = weigh(/^Z[CLWA]/), plates = P.kg + P.kgCap, carried = kgRaf / 2 + kgOut;
  P.frame = { ...X, at: at.at, clear, kgRaf, kgClip: kgOut + kgTop, kgCol, kg: kgRaf + kgOut + kgTop + kgCol, roofKg: kgRaf + kgOut + kgTop, carried, rest: plates * shareOfShell(P.Rb, X.crown.r) + carried, loads: roof.loads ?? null, joined: pads.length, packed: step };
  P.rows.push(...frameRows(X, { v, D, P, roof, CA: CA ?? null, Fy })); return true;
}
