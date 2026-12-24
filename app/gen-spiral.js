/* SPDX-License-Identifier: Apache-2.0 */
/**
 * gen-spiral.js — a spiral stair from a few numbers: post, sleeves, treads, landing, balusters, handrail, outside stringer. No DOM. Millimeters.
 *
 * The post stands on the origin, its foot (the underside of the base plate) there. Tread i (1 … n−1) has its top at i risers and its front edge at i−1
 * tread angles from the start; the landing is the last step, at the whole rise. `hand` 1 climbs counterclockwise seen from above.
 *   Treads: a flat plate, or a pan (a plate with bars standing round it, filled later), or a frame of bars for a grating that is bought.
 *   The handrail is made of straight pieces, one to a baluster, mitred; the sheet tells the radius for one that is rolled. The outside stringer is flat panels,
 *   one to a tread, one assembly joined in the shop, with the outline of all of it unfolded on the sheet: the shop makes both in one piece (gen-one-sheet.js).
 * No size is worked out here: they are the user's or the engineer's. The steps are held against gen-spiral-rules.js.
 *
 *   SPIRAL_DEFAULTS, cleanSpiral(raw) → record or null, buildSpiral(rec, { profileOf }) → what gen-kit.js done() gives; stats.tread is what the sheet is made from
 */
import { Kit, r3, mm, txt, num, pick, place, norm, sub, len } from './gen-kit.js';
import { frame } from './geom.js';
import { saddleFit } from './saddle.js';
import { shellOf } from './shell.js';   // a stringer rolled to the curve
import { sayShell } from './shell-part.js';
import { plateName } from './profiles.js';
import { SPIRAL_RULES } from './gen-spiral-rules.js';

export const TREADS = ['plate', 'pan', 'grating'], LANDINGS = ['sector', 'square', 'none'], EXITS = ['back', 'outer', 'end'];
export const SPIRAL_DEFAULTS = Object.freeze({
  kind: 'spiral', origin: [0, 0, 0], angle: 0, rule: 'us-ibc-2021', rise: 3000, n: 0, step: 30, hand: 1, R: 900, post: 'Pipe4STD', above: 1070, material: 'A53 Gr B',
  sleeve: 'Pipe5STD', tread: 'plate', t: 8, over: 25, bar: 40, barT: 6, weld: 5, landing: 'sector', la: 90, exit: 'back', guard: 1070,
  bal: 'HSS1.660x0.140', per: 4, inset: 30, rail: 'HSS1.900x0.145', hr: 910, stringer: false, st: 8, sd: 320, su: 40, base: true, bt: 20, bl: 300, rod: 16, sx: 220, embed: 300,
});
const D = SPIRAL_DEFAULTS, BAND = 5700;   // about the longest piece of a rolled stringer, from a 6000 sheet: they meet between two treads
export function cleanSpiral(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const f = (k, lo, hi) => num(raw[k], lo, hi, D[k]), w = (k, lo, hi) => Math.round(f(k, lo, hi)), b = (k) => (raw[k] === undefined ? D[k] : raw[k] === true), s = (k, n) => txt(raw[k], typeof raw[k] === 'string' && ['sleeve', 'bal', 'rail'].includes(k) ? '' : D[k], n);
  return { kind: 'spiral', ...place(raw), rule: pick(raw.rule, [...Object.keys(SPIRAL_RULES), 'none'], D.rule), rise: f('rise', 300, 20000), n: w('n', 0, 120), step: f('step', 10, 60), hand: raw.hand === -1 ? -1 : 1, R: f('R', 400, 3000), post: s('post'), above: f('above', 0, 2000), material: s('material', 30),
    sleeve: s('sleeve'), tread: pick(raw.tread, TREADS, D.tread), t: f('t', 3, 40), over: f('over', 0, 100), bar: f('bar', 0, 150), barT: f('barT', 3, 30), weld: f('weld', 2, 20), landing: pick(raw.landing, LANDINGS, D.landing), la: f('la', 30, 180), exit: pick(raw.exit, EXITS, D.exit), guard: f('guard', 0, 1500),
    bal: s('bal'), per: w('per', 1, 6), inset: f('inset', 15, 200), rail: s('rail'), hr: f('hr', 500, 1300), stringer: b('stringer'), ...(raw.sroll === true ? { sroll: true } : {}), st: f('st', 4, 40), sd: f('sd', 80, 900), su: f('su', 0, 300), base: b('base'), bt: f('bt', 6, 80), bl: f('bl', 100, 1000), rod: f('rod', 8, 40), sx: f('sx', 50, 950), embed: f('embed', 50, 2000) };
}

/** Risers: as asked, or the fewest the rule lets be. */
export const risersOf = (rec) => rec.n || Math.max(2, Math.ceil(rec.rise / (SPIRAL_RULES[rec.rule]?.riser || 230) - 1e-9));

export function buildSpiral(rec, { profileOf }) {
  const K = new Kit({ origin: rec.origin, angle: rec.angle, profileOf }), post = K.sec(rec.post), sl = rec.sleeve ? K.sec(rec.sleeve) : null, bal = rec.bal ? K.sec(rec.bal) : null, rail = rec.rail ? K.sec(rec.rail) : null;
  const n = risersOf(rec), r = rec.rise / n, s = rec.hand, T = rec.step * Math.PI / 180, rule = SPIRAL_RULES[rec.rule] || null, last = rec.landing === 'none' ? n - 1 : n - 1;
  if (post && post.kind !== 'CHS') K.say('post', { name: post.name }, true); if (sl && sl.kind !== 'CHS') K.say('sleeve', { name: sl.name }, true);
  if (post && sl && sl.kind === 'CHS' && post.kind === 'CHS') { const room = sl.D - 2 * sl.t - post.D; if (room < 0.5) K.say('sleeve-tight', { room: mm(room) }, true); else if (room > 20) K.say('sleeve-loose', { room: mm(room) }); if (rec.base && room >= 0.5) K.say('sleeve-weld', { room: mm(room / 2) }); }
  if (rail && rail.kind !== 'CHS') K.say('rail', { name: rail.name }, true); if (bal && !['CHS', 'RHS'].includes(bal.kind)) K.say('baluster', { name: bal.name }, true);
  if (post && !sl) K.say('one-piece', {});
  if (rail && !bal) K.say('rail-alone', {}, true);
  const snug = !(rail && bal?.kind === 'CHS' && bal.D > 0.95 * rail.D); if (!snug) K.say('bal-size', { b: bal.name, r: rail.name });   // as thick as the rail: its edge runs out to nothing at the sides
  const rolled = rec.stringer && !!rec.sroll; if (rolled && rec.tread !== 'plate') K.say('sroll-tread', {}, true);   // pans and gratings end straight: they would touch it at two points
  if (n < 2) K.say('few-risers', {}, true);
  if (K.problems.some((p) => p.hard)) return K.done();
  const ri = (sl || post).D / 2, R = rec.R, straight = (rec.stringer && !rolled) || rec.tread !== 'plate', bar = rec.tread === 'plate' ? rec.bar : Math.max(rec.bar, 20), inR = rec.inset + (bal?.width || 0) / 2 + (rec.tread !== 'plate' ? rec.barT : 0), Rb = straight ? (R * Math.cos(T / 2) - inR) / Math.cos(T / rec.per / 2) / Math.cos(rec.per % 2 ? 0 : T / rec.per / 2) : R - inR, zt = (i) => r3(i * r), ang = (i) => s * (i - 1) * T;
  const at = (rad, a, z = 0) => [rad * Math.cos(a), rad * Math.sin(a), z];
  if (R - ri < 300) K.say('narrow', { w: mm(R - ri) }, true);
  if (rec.stringer && (rec.sd < r + rec.su + rec.t + 20 || rec.su > r + rec.sd)) K.say('stringer-deep', { min: mm(Math.ceil((r + rec.su + rec.t + 20) / 5) * 5) }, true);
  if ((rec.tread === 'plate' ? rec.bar : 0) + rec.t > r - 20 || (rec.tread !== 'plate' && bar > r - 60)) K.say('bar-deep', { r: mm(r) }, true);
  if (bal && bal.width * rec.per > Rb * T * 0.8) K.say('per', {}, true);
  if (rec.base && rec.sx + rec.rod > rec.bl - 10) K.say('base-rods', {}, true);
  if (K.problems.some((p) => p.hard)) return K.done();

  // ---- post, foot, sleeves ----
  const top = rec.rise + (rec.landing === 'none' ? 0 : rec.above), main = (i) => (sl ? 'sl' + i : 'post'), z0 = rec.base ? rec.bt : 0;
  K.bar('post', { type: 'column', profile: rec.post, material: rec.material, a: [0, 0, 0], b: [0, 0, Math.max(top, zt(last) + 5)], v: [1, 0, 0], name: 'gen.name.spost' });
  if (rec.base) K.conn('base', { type: 'baseplate', column: '#post', params: { tp: rec.bt, length: rec.bl, width: rec.bl, rodD: rec.rod, hole: rec.rod + 6, sx: rec.sx, sy: rec.sx, embed: rec.embed, weld: rec.weld } });
  const capR = Math.ceil((post.D + 12) / 2), capZ = Math.max(top, zt(last) + 5) + 3; K.plate('cap', { loop: [0, 1, 2, 3].map((q) => [...at(capR, q * Math.PI / 2, capZ), Math.tan(Math.PI / 8)]), n: [0, 0, 1], t: 6, material: 'A36', name: 'gen.name.cap', attach: 'post' }); K.weld('cap.w', 'post', 'cap', { size: 3, whole: true });   // over the pipe's end, with room for its fillet all round
  const lands = rec.landing !== 'none', steps = lands ? n : n - 1;
  if (sl) for (let i = 1; i <= steps; i++) K.bar('sl' + i, { type: 'column', profile: rec.sleeve, material: rec.material, a: [0, 0, i === 1 ? z0 : zt(i - 1)], b: [0, 0, zt(i)], v: [Math.cos(ang(i)), Math.sin(ang(i)), 0], name: 'gen.name.sleeve' });   // turned with its tread, so that one step is as the next

  // ---- treads ----
  const ov = rec.stringer && rec.tread !== 'plate' ? 0 : rec.over; if (ov !== rec.over) K.say('over-stringer', {});   // a bar cannot follow the kink between two panels
  // step 2 is the pattern of those after it (step 1 has a shorter sleeve): same plates, same welds
  const as = (i, tail) => (i > 2 ? { of: 'T2' + tail, turn: s * T * (i - 2), up: zt(i) - zt(2) } : null), wAs = (i, tail) => (i > 2 && sl ? { like: 'T2' + tail } : {});
  const over = ov / R, bars = (key, z, sides, m, i = 0) => sides.forEach(([p, q, in3], k) => {   // a bar under the edge p–q, or standing on it for a pan; in3: to the inside of the tread
    if (bar < 1) return;
    const l = len(sub(q, p)), x = norm(sub(q, p)), up = rec.tread === 'pan' ? 1 : -1, mid = [0, 1, 2].map((i) => (p[i] + q[i]) / 2 + in3[i] * rec.barT / 2), c = [mid[0], mid[1], z + (rec.tread === 'pan' ? 0 : rec.tread === 'grating' ? 0 : -rec.t) + up * bar / 2];
    if (K.rect(key + 'e' + (k + 1), { c, x, like: as(i, 'e' + (k + 1)), y: [0, 0, 1], l, w: bar, t: rec.barT, material: 'A36', name: 'gen.name.bar', attach: m })) { if (rec.tread !== 'grating') K.weld(key + 'e' + (k + 1) + 'w', key + 'e' + (k + 1), key, { size: Math.min(rec.weld, rec.barT), most: 1, ...wAs(i, 'e' + (k + 1) + 'w') }); if (k < 2) K.weld(key + 'e' + (k + 1) + 's', key + 'e' + (k + 1), m, { size: rec.weld, most: 2, ...wAs(i, 'e' + (k + 1) + 's') }); if (k === 2 && rec.tread === 'grating') for (const o of [1, 2]) K.weld(key + 'e3' + o, key + 'e3', key + 'e' + o, { size: rec.weld, most: 1, ...wAs(i, 'e3' + o) }); }
  });
  const inward = (p, q, c) => { const x = norm(sub(q, p)), v = [-x[1], x[0], 0]; return v[0] * (c[0] - p[0]) + v[1] * (c[1] - p[1]) >= 0 ? v : v.map((e) => -e + 0); };
  const back = (i) => { const a = ang(i + 1), v = at(R, a), w = at(R, a + s * T); if (!straight) return { a: a + s * over, pts: [] }; const d = norm(sub(w, v)), q = [v[0] + d[0] * ov, v[1] + d[1] * ov, 0]; return { a: Math.atan2(q[1], q[0]), v: rec.stringer && ov > 0 ? v : null, q }; };
  const bulge = (a0, a1) => { let d = a1 - a0; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return Math.tan(d / 4); };
  const zc = (z) => z - rec.t / 2, m1 = rec.tread === 'grating' ? 0 : 1;
  for (let i = 1; i <= n - 1; i++) {
    const k = 'T' + i, z = zt(i), a = ang(i), b = back(i), e = b.a, m = main(i), under = rec.tread === 'pan' ? z - bar : z, zp = under - rec.t / 2;
    const F = at(R, a), B = straight ? b.q : at(R, e), loop = straight ? [[...at(ri, a).slice(0, 2), zp], [F[0], F[1], zp], ...(b.v ? [[b.v[0], b.v[1], zp]] : []), [B[0], B[1], zp], [...at(ri, e).slice(0, 2), zp, bulge(e, a)]] : [[...at(ri, a).slice(0, 2), zp], [F[0], F[1], zp, bulge(a, e)], [B[0], B[1], zp], [...at(ri, e).slice(0, 2), zp, bulge(e, a)]];
    if (m1) { K.plate(k, { loop, n: [0, 0, 1], t: rec.t, material: 'A36', name: 'gen.name.tread', attach: m, like: as(i, '') }); K.weld(k + '.w', k, m, { size: rec.weld, most: 2, ...wAs(i, '.w') }); }
    const c = at((ri + R) / 2, (a + s * T / 2)), z1 = rec.tread === 'grating' ? z : under, cut = (p, q, k0, k1) => { const x = norm(sub(q, p)); return [[p[0] + x[0] * k0, p[1] + x[1] * k0, 0], [q[0] - x[0] * k1, q[1] - x[1] * k1, 0]]; }, bt = rec.barT, sides = [];
    if (bar >= 1) {
      const f0 = cut(at(ri, a), F, 1, straight ? bt / Math.sin(Math.max(0.6, (Math.PI - T) / 2)) + 1 : bt), b0 = cut(at(ri, e), B, 1, straight ? bt + 2 : bt);
      sides.push([...f0, inward(at(ri, a), F, c)], [...b0, inward(at(ri, e), B, c)]);
      if (rec.tread !== 'plate') sides.push([...cut(F, B, 1, 1), inward(F, B, c)]);
      bars(k, z1, sides, m, i);
    }
  }
  // ---- landing: always a plate ----
  const zL = rec.rise, aL = ang(n), kL = 'L'; let edges = [];
  if (lands) {
    const m = main(n), z = zc(zL), sq = rec.landing === 'square', sweep = sq ? Math.PI / 2 : rec.la * Math.PI / 180, e = aL + s * sweep, P1 = at(R, aL), P2 = at(R, e), C = sq ? [P1[0] + P2[0], P1[1] + P2[1], 0] : null, I1 = at(ri, aL), I2 = at(ri, e);
    const half = aL + s * sweep / 2, M = at(R, half), Mi = at(ri, half);
    K.plate(kL, { loop: [[I1[0], I1[1], z], [P1[0], P1[1], z, ...(sq ? [] : [bulge(aL, half)])], ...(sq ? [[C[0], C[1], z]] : [[M[0], M[1], z, bulge(half, e)]]), [P2[0], P2[1], z], [I2[0], I2[1], z, bulge(e, half)], [Mi[0], Mi[1], z, bulge(half, aL)]], n: [0, 0, 1], t: rec.t, material: 'A36', name: 'gen.name.landing', attach: m });
    K.weld(kL + '.w', kL, m, { size: rec.weld, most: 2 });
    const c = at((ri + R) / 2, half), way = (p, q) => inward(p, q, c), trim = (p, q, a0, a1) => { const x = norm(sub(q, p)); return [[p[0] + x[0] * a0, p[1] + x[1] * a0, 0], [q[0] - x[0] * a1, q[1] - x[1] * a1, 0]]; }, bt = rec.barT;
    if (bar >= 1) [[I1, P1, 1, bt + 1], [I2, P2, 1, bt + 1], ...(sq ? [[P1, C, 0, 0], [P2, C, 0, bt + 1]] : [])].forEach(([p, q, a0, a1], k) => {
      const [u, v] = trim(p, q, a0, a1), i3 = way(p, q), x = norm(sub(v, u)), key = kL + 'e' + (k + 1);
      if (K.rect(key, { c: [(u[0] + v[0]) / 2 + i3[0] * bt / 2, (u[1] + v[1]) / 2 + i3[1] * bt / 2, zL - rec.t - bar / 2], x, y: [0, 0, 1], l: len(sub(v, u)), w: bar, t: bt, material: 'A36', name: 'gen.name.bar', attach: m })) { K.weld(key + 'w', key, kL, { size: Math.min(rec.weld, bt), most: 1 }); if (k < 2) K.weld(key + 's', key, m, { size: rec.weld, most: 2 }); }
    });
    // the open sides that get a guard
    const inn = R - Rb, off = (p, v, d) => [p[0] + v[0] * d, p[1] + v[1] * d, 0], g0 = 60 + (bal?.width || 0);
    if (sq) {
      const v1 = way(P1, C), v2 = way(P2, C), v3 = way(I2, P2), A = off(off(P1, v1, inn), norm(sub(C, P1)), g0 / 2), Q = [C[0] + (v1[0] + v2[0]) * inn, C[1] + (v1[1] + v2[1]) * inn, 0], E = [P2[0] + (v2[0] + v3[0]) * inn, P2[1] + (v2[1] + v3[1]) * inn, 0], J = off(off(at(ri + 20 + (rail?.D || 0), e), v3, inn), [0, 0, 0], 0);
      edges = [['outer', [A, Q]], ['end', [Q, E]], ['back', [E, J]]].filter(([k]) => k !== rec.exit);
    } else {
      const a0 = aL + s * g0 / Rb, v3 = way(I2, P2), a1 = e - s * inn / Rb, m2 = Math.max(1, Math.ceil(Math.abs(a1 - a0) * Rb / Math.max(60, Rb * T / rec.per))), arc = Array.from({ length: m2 + 1 }, (_, i) => at(Rb, a0 + (a1 - a0) * i / m2)), J = off(at(ri + 20 + (rail?.D || 0), e), v3, inn);
      edges = [['outer', arc], ['back', [arc[arc.length - 1], J]]].filter(([k]) => k !== rec.exit); if (rec.exit === 'end') K.say('exit-end', {});
    }
    K.say('landing-floor', {});
  }

  // ---- outside stringer ----
  const chord = 2 * R * Math.sin(T / 2);
  let bands = null;
  if (rolled) {   // shell.js: helical bands on the ends of the treads, each no longer than a sheet
    const Rm = R + rec.st / 2, H = (n - 1) * r, lo = zt(1) + rec.su - rec.sd, m = Math.max(1, Math.ceil(Math.hypot(Rm * (n - 1) * T, H) / BAND)), cut = Array.from({ length: m + 1 }, (_, j) => Math.round((n - 1) * j / m)), rows = cut.slice(0, m).map((q, j) => { const z0 = lo + q * r, low = 5 - z0; return { z0, H: (cut[j + 1] - q) * r, rec: { kind: 'helix', r0: Rm, r1: Rm, h: rec.sd, from: s * q * rec.step, to: s * cut[j + 1] * rec.step, ...(low >= 0.5 ? { low } : {}) } }; }); bands = [];
    for (const [j, q] of rows.entries()) { const V = shellOf(q.rec, q.H, rec.st); if (V.bad) { K.say('shape', { why: sayShell(V.bad) }, true); break; } bands.push(V); K.bar('O' + (j + 1), { type: 'plate', profile: plateName(rec.st, V.w), material: 'A36', a: [0, 0, q.z0], b: [0, 0, q.z0 + q.H], u: [1, 0, 0], shell: q.rec, name: 'gen.name.ostringer', ...(j ? { attach: 'O1' } : {}) }); if (j) K.weld('O' + (j + 1) + 'j', 'O' + j, 'O' + (j + 1), { type: 'cjp', edge: s > 0 ? '1+' : '0+', tol: 2, most: 1 }); }
    if (bands.length === m) for (let i = 1; i <= n - 1; i++) K.weld('O' + i + 't', 'T' + i, 'O' + cut.findIndex((q) => q >= i), { size: rec.weld, most: 2, tol: 1, field: true });
    if (K.problems.some((p) => p.hard)) return K.done();
  } else if (rec.stringer) for (let i = 1; i <= n - 1; i++) {
    const a = at(R, ang(i)), b = at(R, ang(i + 1)), out = norm(at(1, ang(i) + s * T / 2)), z = zt(i), hi = z + rec.su, lo = hi - rec.sd, w = Math.tan(T / 2) * rec.st, d = norm(sub(b, a)), g = 1, P = (p, k, h) => [p[0] + out[0] * rec.st / 2 + d[0] * k, p[1] + out[1] * rec.st / 2 + d[1] * k, h], zb = Math.max(lo, 5), k = 'O' + i;
    const loop = lo < 5 ? [P(a, g, 5), ...(lo + r > 5 ? [P(a, g + (5 - lo) / r * (chord - 2 * g), 5)] : []), P(b, -g, Math.max(5, lo + r)), P(b, -g, hi + r), P(a, g, hi)] : [P(a, g, zb), P(b, -g, lo + r), P(b, -g, hi + r), P(a, g, hi)];
    K.plate(k, { loop, n: out, t: rec.st, material: 'A36', name: 'gen.name.ostringer', ...(i > 1 ? { attach: 'O1' } : {}) });
    K.weld(k + 't', rec.tread === 'grating' ? 'T' + i + 'e3' : 'T' + i, k, { size: rec.weld, most: 2, field: true }); if (i > 1) K.weld(k + 'j', k, 'O' + (i - 1), { type: 'cjp', most: 1, tol: Math.min(5, w + 3), maybe: true });
  }

  // ---- balusters and rails ----
  const treadTop = (i) => (rec.tread === 'pan' ? zt(i) - bar : zt(i)), rails = [], perA = T / rec.per;
  if (bal && rail) {
    const line = Array.from({ length: (n - 1) * rec.per + 1 }, (_, j) => { const q = j / rec.per; return [...at(Rb, s * q * T).slice(0, 2), zt(1) + q * r + rec.hr - rail.D / 2]; });
    run('H', line, line.slice(1).map((_, j) => ({ z: treadTop(Math.floor(j / rec.per) + 1), m: main(Math.floor(j / rec.per) + 1), on: 'T' + (Math.floor(j / rec.per) + 1) })));
    if (rec.guard > 0) {   // what runs on from one side to the next is one rail
      const gz = zL + rec.guard - rail.D / 2, lines = []; let had = null;
      for (const [k, pts] of edges) { const joins = had && edges.length === 2 && ((had === 'outer' && k === (rec.landing === 'square' ? 'end' : 'back')) || (had === 'end' && k === 'back')); if (joins) lines[lines.length - 1].push(...pts.slice(1)); else lines.push([...pts]); had = k; }
      lines.forEach((pts, i) => run('G' + (i + 1), pts.map((p) => [p[0], p[1], gz]), pts.slice(1).map(() => ({ z: zL, m: main(n), on: kL }))));
    }
  }
  function run(pre, pts, base) {
    let c = 0; const first = pre + '1';
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i], d = norm(sub(b, a)), L = len(sub(b, a)), k = pre + i, q = base[i - 1];
      K.bar(k, { type: 'beam', profile: rec.rail, material: rec.material, a, b, v: [0, 0, 1], name: 'gen.name.' + (pre === 'H' ? 'handrail' : 'guard'), ...(k !== first ? { attach: first } : {}) });
      const m = pre === 'H' ? 1 : Math.max(1, Math.ceil(L / Math.max(60, Rb * perA * 1.05) - 1e-6)); rails.push({ L, m });
      for (let j = 0; j < m; j++) {
        const p = a.map((v, e) => v + (b[e] - v) * (j + 0.5) / m), kb = 'B' + pre + (++c); K.bar(kb, { type: 'column', profile: rec.bal, material: bal.kind === 'CHS' ? rec.material : 'A500 Gr B', a: [p[0], p[1], q.z], b: p, v: norm([p[0], p[1], 0]), name: 'gen.name.baluster', attach: q.m });
        const mb = K.by.get(kb), f = frame(mb.start, mb.end, mb.rotation), fit = bal.kind === 'CHS' && saddleFit({ E: mb.end, x: f.x, u: f.u, v: f.v, s: -1 }, { o: K.W(p), x: K.D(d), d: rail.D });
        if (fit) mb.cuts = [{ ...fit, ...(Math.abs(fit.offset) < 0.01 ? { offset: 0 } : {}) }]; else { const nn = norm([-d[0] * d[2], -d[1] * d[2], 1 - d[2] * d[2]]); K.cut(kb, 'end', [p[0] - nn[0] * rail.D / 2, p[1] - nn[1] * rail.D / 2, p[2] - nn[2] * rail.D / 2], nn); }
        if (rec.tread !== 'grating' || q.on === kL) K.weld(kb + 'f', kb, q.on, { size: Math.min(rec.weld, 5), whole: true }); else K.weld(kb + 'f', kb, q.on + 'e3', { size: Math.min(rec.weld, 5), most: 1, tol: 2, maybe: true });
        if (snug) K.weld(kb + 't', kb, k, { size: 3, whole: true, field: true });
      }
    }
    for (let i = 2; i < pts.length; i++) { const d0 = norm(sub(pts[i - 1], pts[i - 2])), d1 = norm(sub(pts[i], pts[i - 1])), c0 = d0[0] * d1[0] + d0[1] * d1[1] + d0[2] * d1[2]; const nn = norm([d0[0] + d1[0], d0[1] + d1[1], d0[2] + d1[2]]); if (c0 < 0.99999) { K.cut(pre + (i - 1), 'end', pts[i - 1], nn); K.cut(pre + i, 'start', pts[i - 1], nn); } K.weld(pre + i + '.j', pre + i, pre + (i - 1), { type: 'cjp', whole: true }); }
  }
  if (rec.tread === 'grating' && bal) K.say('grating-bal', {}, true);

  // ---- the steps against the rule ----
  const wide = r3(rail && bal ? Rb - rail.D / 2 - ri : R - ri), walk = ri + (rule?.at || 304.8), going = r3(2 * walk * Math.sin(T / 2)), gap = r3(bal ? 2 * Rb * Math.sin(perA / 2) - bal.width : 0), deep = rec.t + (rec.tread === 'plate' ? rec.bar : rec.tread === 'pan' ? bar : bar), full = 2 * Math.PI;
  let head = Infinity; const span = T + over;
  for (let j = 1; j < n; j++) { const w = (j * T) % full; if (j * T > Math.PI && (w < span - 1e-6 || full - w < span - 1e-6)) { head = Math.min(head, j * r - (rec.tread === 'grating' ? bar : deep)); break; } }
  if (lands) for (let i = 1; i < n; i++) { const w = (((n - i) * T) % full + full) % full, reach = rec.landing === 'square' ? Math.PI / 2 : rec.la * Math.PI / 180; if ((n - i) * T > Math.PI - reach && ((full - w) < reach - 1e-6 || w < T - 1e-6 && (n - i) * T > Math.PI)) head = Math.min(head, (n - i) * r - rec.t - bar); }
  if (rule) {
    const chk = (code, v, lim, bad) => { if (bad) K.say(code, { v: mm(v), lim: mm(lim), ref: rule.cite.ref }); };
    chk('sp-riser', r, rule.riser, r > rule.riser + 0.1); chk('sp-going', going, rule.going, going < rule.going - 0.1); chk('sp-width', wide, rule.width, wide < rule.width - 0.1); chk('sp-head', head, rule.head, head < rule.head - 0.1);
    if (rail) { chk('sp-rail-low', rec.hr, rule.rail.min, rec.hr < rule.rail.min - 0.1); chk('sp-rail-high', rec.hr, rule.rail.max, rec.hr > rule.rail.max + 0.1); } if (lands && rail) chk('sp-guard', rec.guard, rule.guard, rec.guard < rule.guard - 0.1);
    if (bal && gap > rule.opening + 0.1) K.say('sp-gap', { v: mm(gap), lim: mm(rule.opening), n: Math.ceil(Rb * T / (rule.opening + bal.width)) });
    K.say('sp-unverified', { ref: rule.cite.ref });
  }
  const pitch = Math.atan2(r, Rb * T), dev = (n - 1) * chord - 2;   // a millimeter free at each end, as its panels have
  return K.done({ n, riser: r3(r), turn: r3((n - 1) * rec.step), going, walk: r3(walk), width: wide, head: head === Infinity ? null : r3(head), gap,
    tread: { count: n - 1, kind: rec.tread, ri: r3(ri), R, step: rec.step, over: ov, straight, t: rec.t, bar, barT: rec.barT, Rb: r3(Rb * Math.cos(perA / 2)), balAt: bal ? Array.from({ length: rec.per }, (_, j) => r3((j + 0.5) * rec.step / rec.per)) : [], balD: bal ? bal.width : 0, chord: r3(chord), hand: s },
    railRoll: rail ? { R: r3(Rb / Math.cos(pitch) ** 2), plan: r3(Rb), pitch: r3(pitch * 180 / Math.PI), length: r3((n - 1) * T * Rb / Math.cos(pitch)) } : null,
    ...(bands ? { band: { n: bands.length, L: r3(Math.max(...bands.map((V) => V.L))), w: r3(Math.max(...bands.map((V) => V.w))), err: Math.max(...bands.map((V) => V.err)), R: r3(R + rec.st / 2) } } : {}),
    stringer: rec.stringer && !rolled ? { length: r3(dev), rise: r3((n - 1) * r), depth: rec.sd, chord: r3(chord), riser: r3(r), count: n - 1, R: r3(R + rec.st / 2), angle: r3(Math.atan2(r, chord) * 180 / Math.PI), low: r3(zt(1) + rec.su - rec.sd) } : null });
}
