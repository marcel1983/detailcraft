/* SPDX-License-Identifier: Apache-2.0 */
/**
 * gen-shell.js — rolled, conical and twisted plates from a few numbers (the form of gen-ui.js; the shapes are shell.js). No DOM. Millimeters.
 *
 *   shapes: 'cylinder' | 'cone' | 'ecc' (its top moved sideways) | 'rect' (rectangle to round) | 'twist' | 'helix' (upright band) | 'ramp' (lying band) | 'warp' (between two edges)
 * The round ones and the rectangle to round stand on the origin, their axis up. They are divided in courses (one over the other) and plates (round each course) so
 * that every flat pattern goes in the stock sheet, 10 mm left all round; each plate is a member, welded to its neighbors. `side` says what the sizes are measured
 * to: the inside, the outside or the middle of the plate. A nozzle is written 'angle height section projection'; the plate it goes through gets its opening.
 *
 *   SHELL_DEFAULTS, cleanShellForm(raw) → record or null, buildShell(rec, { profileOf }) → gen-kit.js done()
 *     stats: { shape, courses, plates, L, w (the largest pattern), err, max, min (stretch), R, eps (rolling), off (how far the size is off where the plate slopes in another way) }
 *   nozzlesOf(text) → [{ at, z, sec, out }] or null
 *   bevelOf(joint, t), coursePlate(o), fitsSheet(V, sheet)      shared with the shells of tanks (gen-tank-shell.js)
 */
import { Kit, r3, mm, txt, num, pick, place } from './gen-kit.js';
import { shellOf, LIMIT, LIMIT_MAX } from './shell.js';
import { sayShell } from './shell-part.js';
import { plateName } from './profiles.js';
import { frame, dot } from './geom.js';

export const SHELL_SHAPES = ['cylinder', 'cone', 'ecc', 'rect', 'twist', 'helix', 'ramp', 'warp'], SHELL_SIDES = ['in', 'out', 'mid'], SHELL_ONE = ['one', 'courses', 'plates'];
export const SHELL_DEFAULTS = Object.freeze({
  kind: 'shell', origin: [0, 0, 0], angle: 0, shape: 'cone', t: 10, material: 'A36', side: 'in', d0: 1200, d1: 800, a: 1200, b: 900, rc: 50, h: 1000, ex: 200, ey: 0, w: 300, w1: 300, turn: 45, R: 1200, lie: 'x',
  sl: 6000, sw: 2400, courses: 0, plates: 0, seam: 0, stag: true, joint: 'cjp', gap: 2, bev: 30, face: 2, bside: 'out', one: 'one', k: 0.5, c0: 0, c0d: 0, c1: 0, c1d: 0, noz: '', nw: 6, nmat: 'A53 Gr B', lim: LIMIT,
});
const D = SHELL_DEFAULTS, RAD = Math.PI / 180, TRIM = 20, MOST = { courses: 40, plates: 24 };
export const roundShape = (r) => ['cylinder', 'cone', 'ecc', 'rect'].includes(r.shape);

export function cleanShellForm(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const f = (k, lo, hi) => num(raw[k], lo, hi, D[k]), w = (k, lo, hi) => Math.round(f(k, lo, hi)), s = (k, n) => txt(raw[k], D[k], n);
  return { kind: 'shell', ...place(raw), shape: pick(raw.shape, SHELL_SHAPES, D.shape), t: f('t', 1, 200), material: s('material', 30), side: pick(raw.side, SHELL_SIDES, D.side), d0: f('d0', 20, 30000), d1: f('d1', 20, 30000), a: f('a', 20, 30000), b: f('b', 20, 30000), rc: f('rc', 1, 5000), h: f('h', 5, 60000),
    ex: f('ex', -15000, 15000), ey: f('ey', -15000, 15000), w: f('w', 5, 6000), w1: f('w1', 5, 6000), turn: f('turn', -1440, 1440), R: f('R', 20, 15000), lie: pick(raw.lie, ['x', 'z'], D.lie), sl: f('sl', 500, 30000), sw: f('sw', 300, 6000), courses: w('courses', 0, MOST.courses), plates: w('plates', 0, MOST.plates),
    seam: f('seam', -360, 360), stag: raw.stag === undefined ? D.stag : raw.stag === true, joint: pick(raw.joint, ['cjp', 'none'], D.joint), gap: f('gap', 0, 4), bev: f('bev', 0, 60), face: f('face', 0, 200), bside: pick(raw.bside, ['out', 'in'], D.bside), one: pick(raw.one, SHELL_ONE, D.one), k: f('k', 0.3, 0.5),
    c0: f('c0', -75, 75), c0d: f('c0d', -360, 360), c1: f('c1', -75, 75), c1d: f('c1d', -360, 360), noz: String(raw.noz ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, 400), nw: f('nw', 2, 30), nmat: s('nmat', 30), lim: f('lim', 0.05, LIMIT_MAX) };
}
export function nozzlesOf(text) {
  const out = []; for (const q of String(text || '').split(';').map((v) => v.trim()).filter(Boolean)) { const m = /^(-?\d+(?:\.\d+)?)\s+(\d+(?:\.\d+)?)\s+(\S(?:.*\S)?)\s+(\d+(?:\.\d+)?)$/.exec(q); if (!m || out.length >= 40) return null; out.push({ at: Number(m[1]), z: Number(m[2]), sec: m[3], out: Number(m[4]) }); }
  return out;
}

const lerp = (a, b, k) => a + (b - a) * k;
/** The section at the bottom and at the top, in the middle of the plate's thickness, and how far a size is off where the plate leans another way than on the average. */
function sections(rec) {
  const { t, h } = rec, sg = rec.side === 'in' ? 1 : rec.side === 'out' ? -1 : 0, d1 = rec.shape === 'cylinder' ? rec.d0 : rec.d1, off = rec.shape === 'ecc' || rec.shape === 'rect' ? [rec.ex, rec.ey] : [0, 0], half = (slope) => sg * t / 2 * Math.hypot(1, slope);
  if (rec.shape !== 'rect') { const k = (d1 - rec.d0) / 2 / h, e = Math.hypot(...off) / h; return { s0: { r: rec.d0 / 2 + half(k) }, s1: { r: d1 / 2 + half(k) }, off, miss: Math.max(Math.abs(half(k + e) - half(k)), Math.abs(half(k - e) - half(k))) }; }
  const sides = [[rec.a, off[0]], [rec.a, -off[0]], [rec.b, off[1]], [rec.b, -off[1]]].map(([w, o]) => ((d1 - w) / 2 + o) / h), g = sides.map(half), a = rec.a + g[0] + g[1], b = rec.b + g[2] + g[3], avg = g.reduce((x, y) => x + y) / 4;
  return { s0: { a, b, r: rec.rc + sg * t / 2 }, s1: { r: d1 / 2 + avg }, off, miss: Math.max(...g.map((v) => Math.abs(v - avg)), Math.abs(g[0] - g[1]) / 2, Math.abs(g[2] - g[3]) / 2) };
}
/** The bevel of a plate's edges: { a, face, side }, or null when they are cut square. */
export const bevelOf = ({ bev, face, side }, t) => (bev > 0 && t > face ? { a: bev, face, side } : null);
/** One plate of a round course as shell.js takes it. v, lo, hi: the bevels of its seams, of its lower and of its upper edge; more: cut0, cut1. */
export const coursePlate = ({ s0, s1, off, from, to, gap, k, v = null, lo = null, hi = null, ...more }) => ({ kind: 'cone', s0, s1, off, from, to, gap, k, ...(v ? { bev: v } : {}), ...(lo ? { bev0: lo } : {}), ...(hi ? { bev1: hi } : {}), ...more });
/** Does a flat pattern go in a stock sheet l x w, with so much of it lost along and across (both ends together)? Either way round. */
export const fitsSheet = (V, { l, w, tl, tw }) => (V.L + tl <= l + 1e-6 && V.w + tw <= w + 1e-6) || (V.w + tl <= l + 1e-6 && V.L + tw <= w + 1e-6);

const at = (s0, s1, k) => { const c = (s) => (s.a === undefined ? [0, 0] : [s.a / 2 - s.r, s.b / 2 - s.r]), p = c(s0), q = c(s1), r = lerp(s0.r, s1.r, k), u = lerp(p[0], q[0], k), v = lerp(p[1], q[1], k); return u < 1e-6 && v < 1e-6 ? { r } : { a: 2 * (u + r), b: 2 * (v + r), r }; };

/** The plates of a round shape: [[{ rec, z0, z1, c0, c1 }]] by course; the first one that cannot be made is { bad, c, i }. */
function divide(rec, S, nc, np) {
  const H = rec.h, out = [], bev = rec.joint === 'cjp' ? bevelOf({ bev: rec.bev, face: rec.face, side: rec.bside }, rec.t) : null, gap = rec.gap;
  for (let c = 0; c < nc; c++) {
    const z0 = H * c / nc + (c ? gap / 2 : 0), z1 = H * (c + 1) / nc - (c < nc - 1 ? gap / 2 : 0), [k0, k1] = [z0 / H, z1 / H], flats = rec.shape === 'rect', turn = rec.seam + (rec.stag && c % 2 ? (flats ? (np === 4 ? 0 : 90) : 180 / np) : 0), row = [];
    for (let i = 0; i < np; i++) {
      const shell = coursePlate({ s0: at(S.s0, S.s1, k0), s1: at(S.s0, S.s1, k1), off: S.off.map((v) => v * (k1 - k0)), from: turn + 360 * i / np, to: turn + 360 * (i + 1) / np, gap, k: rec.k, v: bev, lo: c ? bev : null, hi: c < nc - 1 ? bev : null,
        ...(c === 0 && rec.c0 ? { cut0: { tilt: rec.c0, dir: rec.c0d } } : {}), ...(c === nc - 1 && rec.c1 ? { cut1: { tilt: rec.c1, dir: rec.c1d } } : {}) });
      row.push({ shell, z0, z1, a: S.off.map((v) => v * k0) });
    }
    out.push(row);
  }
  return out;
}
const fits = (V, rec) => fitsSheet(V, { l: rec.sl, w: rec.sw, tl: TRIM, tw: TRIM });
const worst = (rows, rec) => { for (const row of rows) for (const p of row) { const V = shellOf(p.shell, p.z1 - p.z0, rec.t); if (V.bad) return { bad: V.bad }; if (!fits(V, rec)) return { big: V }; } return null; };
/** How many courses and plates: the fewest pieces that go in the stock sheet. */
function choose(rec, S) {
  const flats = rec.shape === 'rect', counts = rec.plates ? [rec.plates] : flats ? [1, 2, 4] : [1, 2, 3, 4, 5, 6, 8, 10, 12, 16, 20, 24], rows = rec.courses ? [rec.courses] : [1, 2, 3, 4, 5, 6, 7, 8, 10, 12, 16, 20, 30, 40]; let best = null, bad = null, big = null;
  const long = Math.max(rec.sl, rec.sw), girth = 2 * Math.PI * Math.min(S.s0.r, S.s1.r) ;
  for (const nc of rows) for (const np of counts) {
    if (best && nc * np >= best.n) break; if (!rec.courses && rec.h / nc > long) continue; if (!rec.plates && !flats && girth / np > long * 1.02) continue;
    const w = worst(divide(rec, S, nc, np), rec); if (!w) { best = { n: nc * np, nc, np }; break; } if (w.bad) { bad ||= w.bad; if (!['flat', 'cuts', 'cut-far', 'overlap'].includes(w.bad.code)) return { bad: w.bad }; } else big = w.big;
  }
  return best || (big ? { big } : { bad: bad || { code: 'many', max: MOST.courses * MOST.plates } });
}

export function buildShell(rec, { profileOf }) {
  const K = new Kit({ origin: rec.origin, angle: rec.angle, profileOf }), all = [], nozOf = new Map(), stop = () => K.problems.some((p) => p.hard), shape = (why) => K.say('shape', { why }, true);
  const one = (key, shell, a, b, u, more = {}) => {
    const V = shellOf(shell, Math.hypot(...b.map((v, i) => v - a[i])), rec.t); if (V.bad) { const o = ['op-off', 'op-edge', 'op-near'].includes(V.bad.code) && nozOf.get(shell.ops?.[V.bad.n - 1]); if (o) K.say('nozzle-seam', { n: o }, true); else shape(sayShell(V.bad)); return null; }
    all.push(V); return K.bar(key, { type: 'plate', profile: plateName(rec.t, V.w), material: rec.material, a, b, ...(u ? { u } : {}), shell, name: 'gen.name.shell', ...more });
  };
  const groove = rec.joint === 'cjp' ? { type: 'cjp', groove: { ...(rec.bev > 0 && rec.t > rec.face ? { angle: 2 * rec.bev, vee: true } : {}), ...(rec.gap ? { root: rec.gap } : {}) } } : null, out = rec.bside === 'out' ? '+' : '-', tol = Math.min(5, rec.gap + 1.5), stats = { shape: rec.shape, courses: 1, plates: 1, off: 0 };
  if (roundShape(rec)) {
    if (rec.shape === 'rect' && Math.min(rec.a, rec.b) < 2 * rec.rc) K.say('corner', { r: mm(rec.rc) }, true);
    if (rec.shape === 'rect' && (Math.abs(rec.seam / 90 - Math.round(rec.seam / 90)) > 1e-6 || ![0, 1, 2, 4].includes(rec.plates))) K.say('seam-flat', {}, true);
    const noz = nozzlesOf(rec.noz); if (!noz) K.say('nozzle', {}, true); if (stop()) return K.done(stats);
    const S = sections(rec), n = choose(rec, S); if (n.bad) shape(sayShell(n.bad)); else if (n.big) K.say('stock', { l: mm(n.big.L), w: mm(n.big.w), sl: mm(rec.sl), sw: mm(rec.sw), trim: TRIM / 2 }, true); if (stop()) return K.done(stats);
    if (S.miss > 0.5) K.say('lean', { e: mm(S.miss) });
    const rows = divide(rec, S, n.nc, n.np), key = (c, i) => `C${c + 1}.${i + 1}`, H = rec.h; Object.assign(stats, { courses: n.nc, plates: n.np, off: S.miss });
    // the openings go to the plate they are in
    const pipes = noz.map((q, i) => {
      const p = K.sec(q.sec); if (!p) return null; if (p.kind !== 'CHS') { K.say('nozzle-pipe', { name: q.sec }, true); return null; }
      const c = rows.findIndex((r) => q.z >= r[0].z0 && q.z <= r[0].z1), row = rows[c]; if (!row) { K.say('nozzle-joint', { n: i + 1 }, true); return null; }
      const cell = row.findIndex((r) => { const a = (((q.at - r.shell.from) % 360) + 360) % 360; return a <= r.shell.to - r.shell.from; }), g = row[Math.max(0, cell)]; const op = { at: q.at, z: r3(q.z - g.z0), d: p.D + 2, aim: 'level' }; nozOf.set(op, i + 1); (g.shell.ops ||= []).push(op); return { q, i, p, c, cell, op: g.shell.ops.length - 1 };
    });
    if (stop()) return K.done(stats);
    const holds = (c, i) => (c === 0 && i === 0 ? null : rec.one === 'one' ? key(0, 0) : rec.one === 'courses' && i ? key(c, 0) : null);
    rows.forEach((row, c) => row.forEach((p, i) => { const hold = holds(c, i); one(key(c, i), p.shell, [...p.a, p.z0], [...p.a, p.z1], [1, 0, 0], hold ? { attach: hold } : {}); })); if (stop()) return K.done(stats);
    if (groove) rows.forEach((row, c) => {
      row.forEach((_, i) => { if (row.length > 1 || row[0].shell.to - row[0].shell.from > 359.99) K.weld(`S${c + 1}.${i + 1}`, key(c, i), key(c, (i + 1) % row.length), { ...groove, edge: '1' + out, tol, most: 1, ...(rec.one === 'plates' ? { field: true } : {}) }); });
      if (c) row.forEach((_, i) => rows[c - 1].forEach((_, j) => K.weld(`J${c}.${i + 1}.${j + 1}`, key(c, i), key(c - 1, j), { ...groove, edge: 'A' + out, tol, most: 3, maybe: true, ...(rec.one !== 'one' ? { field: true } : {}) })));
    });
    if (rec.joint === 'cjp' && rec.bev === 0 && rec.t > 6) K.say('square', { t: mm(rec.t) });
    for (const q of pipes.filter(Boolean)) {
      const host = key(q.c, q.cell), g = rows[q.c][q.cell], V = shellOf(g.shell, g.z1 - g.z0, rec.t), o = V.ops[q.op], c0 = [g.a[0], g.a[1], g.z0], P = o.P.map((v, i) => v + c0[i]), dir = o.axis, r = q.p.D / 2, Rin = Math.max(...[g.shell.s0, g.shell.s1].map((s) => s.r)), sag = Rin > r ? Rin - Math.sqrt(Rin * Rin - r * r) : r, lean = Math.abs(V.normal(o.s, o.f)[2]) * r, back = Math.ceil(rec.t + sag + lean + 5);
      if (q.q.out < rec.t / 2 + lean + 10) { K.say('nozzle-short', { n: q.i + 1, min: mm(Math.ceil(rec.t / 2 + lean + 10)) }, true); continue; }
      K.bar('N' + (q.i + 1), { type: 'beam', profile: q.p.name, material: rec.nmat, a: P.map((v, i) => v + dir[i] * (q.q.out + rec.t / 2)), b: P.map((v, i) => v - dir[i] * back), v: [0, 0, 1], name: 'gen.name.nozzle', attach: rec.one === 'one' ? key(0, 0) : rec.one === 'courses' ? key(q.c, 0) : host });
      K.weld('N' + (q.i + 1) + 'w', host, 'N' + (q.i + 1), { size: rec.nw, edge: 'op+', tol: 5, whole: true, most: 1 });
    }
  } else if (rec.shape === 'twist') { if (Math.abs(rec.turn) < 0.1) K.say('turn', {}, true); else one('P1', { kind: 'twist', w: rec.w, turn: rec.turn, lim: rec.lim }, [0, 0, 0], rec.lie === 'x' ? [rec.h, 0, 0] : [0, 0, rec.h], rec.lie === 'x' ? [0, 1, 0] : [1, 0, 0], { name: 'gen.name.twist' }); }
  else if (rec.shape === 'warp') {   // both edges level, the line between their middles as it comes: the edges are told in its frame
    const a = [0, 0, 0], b = [rec.ex, rec.ey, rec.h], f = frame(K.W(a).map(r3), K.W(b).map(r3), 0), edge = (w, deg) => { const e = K.D([w / 2 * Math.cos(deg * RAD), w / 2 * Math.sin(deg * RAD), 0]); return [dot(e, f.u), dot(e, f.v), dot(e, f.x)]; };
    one('P1', { kind: 'warp', e0: edge(rec.w, 0), e1: edge(rec.w1, rec.turn), lim: rec.lim }, a, b, null, { name: 'gen.name.warp' });
  }
  else {
    if (Math.abs(rec.turn) < 5) { K.say('turn', {}, true); return K.done(stats); }
    const up = rec.shape === 'helix', sg = rec.side === 'in' ? 1 : rec.side === 'out' ? -1 : 0, r = rec.R + (up ? sg * rec.t / 2 : 0), base = (n, i) => ({ kind: 'helix', ...(up ? { r0: r, r1: r, h: rec.w } : { r0: r - rec.w, r1: r }), from: rec.turn * i / n, to: rec.turn * (i + 1) / n, lim: rec.lim });
    if (!up && rec.w > r - 10) { K.say('ramp-wide', {}, true); return K.done(stats); }
    let n = rec.plates || 1; if (!rec.plates) for (; n < 24; n++) { const V = shellOf(base(n, 0), rec.h / n, rec.t); if (V.bad || fits(V, rec)) break; }
    const V = shellOf(base(n, 0), rec.h / n, rec.t); if (!V.bad && !fits(V, rec)) K.say('stock', { l: mm(V.L), w: mm(V.w), sl: mm(rec.sl), sw: mm(rec.sw), trim: TRIM / 2 }, true); if (stop()) return K.done(stats);
    for (let i = 0; i < n; i++) if (!one('P' + (i + 1), base(n, i), [0, 0, rec.h * i / n], [0, 0, rec.h * (i + 1) / n], [1, 0, 0], { name: up ? 'gen.name.helix' : 'gen.name.ramp', ...(i && rec.one !== 'plates' ? { attach: 'P1' } : {}) })) break;
    if (groove) for (let i = 1; i < n; i++) K.weld('S' + i, 'P' + i, 'P' + (i + 1), { type: 'cjp', edge: (rec.turn > 0 ? '1' : '0') + out, tol: 2, most: 1, ...(rec.one === 'plates' ? { field: true } : {}) });
    stats.plates = n;
  }
  if (stop() || !all.length) return K.done(stats);
  const big = all.reduce((a, V) => (V.L * V.w > a.L * a.w ? V : a)), top = (f) => all.reduce((a, V) => Math.max(a, f(V)), 0), eps = top((V) => V.roll?.eps || 0), R = all.reduce((a, V) => Math.min(a, V.roll?.R ?? Infinity), Infinity);
  if (eps > 0.05) K.say('strain', { e: String(Math.round(eps * 1000) / 10), r: mm(R) });
  if (all.some((V) => V.err === null)) K.say('stretch', { e: String(Math.round(top((V) => V.strain.max) * 10000) / 100), m: mm(top((V) => V.strain.mm)), lim: String(rec.lim) });
  return K.done({ ...stats, L: r3(big.L), w: r3(big.w), err: all.some((V) => V.err === null) ? null : top((V) => V.err), max: top((V) => V.strain.max), mm: top((V) => V.strain.mm), eps, R: R < Infinity ? r3(R) : 0 });
}
