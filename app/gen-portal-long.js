/* SPDX-License-Identifier: Apache-2.0 */
/**
 * gen-portal-long.js — what steadies a building of frames along its length, and its canopies (gen-portal.js). No DOM. Millimeters.
 *   roof struts     lines of struts between the frames that divide each slope in equal parts (rs), at the nearest panel point of a truss, and on its bottom chord when asked (rsb)
 *   round bars      crossed bars through the webs, in place of angles, with nuts on both ends (rbk, wbk 'rod')
 *   moment frames   beams between the outside columns of some bays, their flanges welded to plates in the columns (wm)
 *   canopies        a bracket on the outside of each outside column in the line of the roof, with purlins on it (can)
 * No size is worked out here: they are the user's or the engineer's.
 *
 *   LONG_DEFAULTS, cleanLong(raw) → the fields in use, or {}      usesLong(rec)
 *   strutLines(B) → [[s along the piece, …], per piece]      roofStruts(B, lines)      rods(B, key, o)      momentBays(B) → [bay] or null (said why)      momentFrames(B, bays)      canopies(B, first) → { rows, low }
 */
import { ceil5, mm, r3, num, txt, pick, add, sub, mul, dot, norm, cross } from './gen-kit.js';
import { rodName } from './rod-section.js';
import { skewTail } from './gen-shop.js';

export const CROSSES = ['angle', 'rod'], CANOPIES = ['both', 'left', 'right'];
export const LONG_DEFAULTS = Object.freeze({ rs: 0, rsec: 'HSS4x4x1/4', rsb: false, rbp: '', rbk: 'angle', wbk: 'angle', rbd: 20, wm: '', wmsec: 'W12x26', wmz: 0, can: 0, cans: 'both', cansec: 'W8x18' });
const D = LONG_DEFAULTS, UP = [0, 0, 1], NORTH = [0, 1, 0], d2 = (a, b) => [a[0] + b[0], a[1] + b[1]], m2 = (a, k) => [a[0] * k, a[1] * k];
export function cleanLong(raw) {
  const rs = Math.round(num(raw.rs, 0, 12, 0)), can = num(raw.can, 0, 4000, 0), wm = txt(raw.wm, '', 80), rbk = pick(raw.rbk, CROSSES, 'angle'), wbk = pick(raw.wbk, CROSSES, 'angle'), rod = (raw.rb && rbk === 'rod') || (raw.wb && wbk === 'rod');
  return { ...(rs > 1 ? { rs, rsec: txt(raw.rsec, D.rsec), rsb: raw.rsb === true, rbp: txt(raw.rbp, '', 80) } : {}), ...(rod ? { rbk, wbk, rbd: num(raw.rbd, 8, 50, D.rbd) } : {}), ...(wm ? { wm, wmsec: txt(raw.wmsec, D.wmsec), wmz: num(raw.wmz, 0, 40000, 0) } : {}), ...(can > 0 ? { can, cans: pick(raw.cans, CANOPIES, 'both'), cansec: txt(raw.cansec, D.cansec) } : {}) };
}
export const usesLong = (r) => r?.kind === 'portal' && !!(r.rs || r.wm || r.can || r.rbk || r.wbk);

// ---- struts between the frames, on the slopes ----
const webOf = (p) => p.tw ?? p.t, flange = (p) => (p.kind === 'RHS' ? 2 * (p.t ?? p.tf) : (p.tf ?? p.t) + (p.r ?? p.ri ?? 0));
export function strutLines(B) {
  const { rec, K, pieces } = B; if (!rec.rs) return null; let moved = 0;
  const out = pieces.map((q, i) => {
    const L = (q.x1 - q.x0) / q.d[0], want = Array.from({ length: rec.rs - 1 }, (_, j) => L * (j + 1) / rec.rs); if (!B.truss) return want;
    const at = B.truss.nodes[i].map((x) => (x - q.x0) / q.d[0]), near = want.map((s) => at.reduce((a, b) => (Math.abs(b - s) < Math.abs(a - s) ? b : a), Infinity));
    near.forEach((s, j) => { moved = Math.max(moved, Math.abs(s - want[j])); }); return near;
  });
  if (out.some((l) => l.some((s, j) => !Number.isFinite(s) || (j && s - l[j - 1] < 400)))) { K.say('rs-many', { n: rec.rs }, true); return null; }
  if (moved > 50) K.say('rs-node', { by: mm(moved) });
  return out;
}
const channelR = ({ d, depth = d, bf, width = bf, tf, tw }) => { const h = depth - 2 * tf, A = 2 * width * tf + h * tw, x = (tf * width ** 2 + h * tw ** 2 / 2) / A; return Math.sqrt((2 * tf * width ** 3 + h * tw ** 3) / 3 / A - x * x); };
/** The least radius of gyration, near enough to warn by; 0 where it is not known. */
const leastR = (p) => (p.kind === 'RHS' ? Math.sqrt((p.depth * p.width ** 3 - (p.depth - 2 * p.t) * (p.width - 2 * p.t) ** 3) / 12 / (p.depth * p.width - (p.depth - 2 * p.t) * (p.width - 2 * p.t))) : p.kind === 'CHS' ? Math.hypot(p.D, p.D - 2 * p.t) / 4 : p.kind === 'C' || p.kind === 'LC' ? channelR(p) : p.kind === 'I' ? Math.sqrt((2 * p.tf * p.bf ** 3 / 12) / (2 * p.tf * p.bf + (p.d - 2 * p.tf) * p.tw)) : 0);
/** A strut in each bay, bolted to a plate on both members' webs: by its own web, or a tube by a tongue on its closed end. at(y): its middle; lat and up: across it, on the frames' plane; room: [over, under] that middle a plate has on the web. */
function strutRun(B, key, S, { at, lat, up, tw, bf, room, host, word }) {
  const { rec, K, Y } = B, tube = S.kind === 'RHS' || S.kind === 'CHS', C = !tube && S.kind !== 'I', e = 30, d = 16, t = 10, deep = Math.min(tube ? Math.max(S.depth, 90) : C ? S.depth - 10 : S.depth - 2 * flange(S) - 4, 2 * Math.min(...room)), pitch = Math.min(75, Math.floor((deep - 2 * e) / 5) * 5), two = pitch >= 48, h = two ? pitch + 2 * e : 2 * e;
  if (deep < 2 * e - 0.5) { K.say('rs-deep', { name: S.name, most: mm(2 * Math.min(...room)) }, true); return false; }
  const spots = two ? [[0, 1], [0, -1]] : [[0, 0], [1, 0]], run = 2 * e + (two ? 0 : 50), g = Math.max(bf / 2 + 20, tw / 2 + 25), back = C ? -S.width / 2 : 0, long = Math.max(...Y.slice(1).map((y, i) => y - Y[i])), r = leastR(S); if (r && long / r > 200) K.say('rs-slender', { name: S.name, n: mm(Math.round(long / r)) });
  for (let b = 0; b < Y.length - 1; b++) {
    const k = key + '.' + (b + 1), in0 = tube ? g + run + 10 + t : g; K.bar(k, { profile: S.name, material: S.kind === 'LC' ? rec.coldMat : S.kind === 'C' ? 'A36' : tube ? 'A500 Gr B' : 'A992', a: add(at(Y[b]), [0, in0, 0]), b: add(at(Y[b + 1]), [0, -in0, 0]), v: up, name: 'gen.name.' + word });
    const u = C ? dot(norm(cross(up, NORTH)), lat) * back : 0, way = C ? Math.sign(u) : 1, off = tube ? -t / 2 : C ? u + way * t / 2 : way * (S.tw + t) / 2;
    for (const [s, f] of [[1, b], [-1, b + 1]]) {
      const H = host(f), n = s > 0 ? 'a' : 'b', kp = k + n, y0 = Y[f] + s * tw / 2, y1 = Y[f] + s * (g + run), mid = add(at((y0 + y1) / 2), mul(lat, off)); if (!H) return false;
      K.rect(kp, { c: mid, x: NORTH, y: up, l: Math.abs(y1 - y0), w: h, t, material: 'A36', name: 'gen.name.fin', attach: H.main }); K.weld(kp, kp, H.web, { size: Math.min(rec.weld, 6), most: 2 });
      if (tube) {
        const ye = Y[f] + s * (g + run + 10), cap = [S.depth + 10, S.width + 10]; K.rect(k + 'c' + n, { c: at(ye + s * t / 2), x: up, y: lat, l: cap[0], w: Math.max(cap[1], 2 * t + 30), t, material: 'A36', name: 'gen.name.cap', attach: k }); K.weld(k + 'cw' + n, k, k + 'c' + n, { size: Math.min(rec.weld, 5), whole: true });
        K.rect(k + 't' + n, { c: add(at((Y[f] + s * g + ye) / 2), mul(lat, t / 2)), x: NORTH, y: up, l: Math.abs(ye - Y[f] - s * g), w: h, t, material: 'A36', name: 'gen.name.tongue', attach: k }); K.weld(k + 'tw' + n, k + 't' + n, k + 'c' + n, { size: Math.min(rec.weld, 6), most: 2 });
      }
      for (const [i, [q, j]] of spots.entries()) K.through(kp + (i + 1), { at: add(add(at(Y[f] + s * (g + e + q * 50)), mul(lat, tube ? -t : off + way * t / 2)), mul(up, j * pitch / 2)), axis: mul(lat, tube ? 1 : -way), grip: t + (tube ? t : webOf(S)), d, hole: d + 2, on: [kp, tube ? k + 't' + n : k] });
    }
  }
  return true;
}
export function roofStruts(B, lines) {
  const { rec, K, P, pieces, tapered, hosts } = B; if (!lines) return; const S = K.sec(rec.rsec); if (!S) return;
  if (!['I', 'C', 'LC', 'RHS', 'CHS'].includes(S.kind)) { K.say('rs-kind', { name: S.name }, true); return; }
  const done = new Set();
  for (const [i, q] of pieces.entries()) for (const [j, s] of lines[i].entries()) {
    const L = (q.x1 - q.x0) / q.d[0], deep = q.depth[0] + (q.depth[1] - q.depth[0]) * s / L, tube = B.truss && P.raf.kind === 'RHS', tf = tapered ? rec.tf + rec.weld : flange(P.raf), low = B.truss && P.raf.kind === 'T' ? 5 : tf, lat = [q.d[0], 0, q.d[1]], up = [q.up[0], 0, q.up[1]];
    const c = tube ? deep / 2 : Math.min(deep / 2, (tapered ? rec.tf : P.raf.tf) + 10 + S.depth / 2), p = d2(d2(q.top, m2(q.d, s)), m2(q.up, -c)); if (c - S.depth / 2 < (tube ? 0 : tapered ? rec.tf : P.raf.tf)) { K.say('rs-deep', { name: S.name, most: mm(deep) }, true); return; }
    const ok = strutRun(B, 'U' + (i + 1) + '.' + (j + 1), S, { at: (y) => [p[0], y, p[1]], lat, up, tw: tapered ? rec.tw : P.raf.tw, bf: tapered ? rec.bf : P.raf.bf, room: [c - tf, deep - low - c], word: 'rstrut', host: (f) => (B.truss ? B.hostAt(f, i, p[0]) : { main: hosts[f].raf[i].main, web: hosts[f].raf[i].web }) }); if (!ok) return;
    if (!rec.rsb || !B.truss) continue;
    const Q = B.truss.bottomAt(q.s, p[0]), key = 'V' + (q.s + 1) + '.' + Math.round(Q.x); if (done.has(key)) continue; done.add(key);
    if (!['I', 'RHS', 'T'].includes(Q.p.kind)) { K.say('rsb-kind', { name: Q.p.name }, true); return; } if (S.depth > Q.p.depth + 1 && Q.p.kind !== 'RHS') { K.say('rs-deep', { name: S.name, most: mm(Q.p.depth) }, true); return; }
    const half = Q.p.depth / 2, tb = flange(Q.p); if (!strutRun(B, 'V' + (i + 1) + '.' + (j + 1), S, { at: (y) => [Q.x, y, Q.z], lat: [1, 0, 0], up: UP, tw: Q.p.kind === 'RHS' ? Q.p.width : Q.p.tw, bf: Q.p.width, room: [half - tb, half - tb], word: 'rstrut', host: (f) => Q.host(f) })) return;
  }
}
/** How far from a line of struts the steel of the crossed bracing starts. */
export const besideStrut = (B, A) => { const S = B.rec.rs && B.K.sec(B.rec.rsec); return S ? ceil5(S.width / 2 + 10 + (A ? A.depth / 2 + 30 : 60 + 1.5 * B.rec.rbd)) : 0; };

// ---- round bars through the webs ----
export function rods(B, key, { b, at, s0, s1, count, n, tw, host }) {
  const { rec, K, Y } = B, dia = rec.rbd, rod = rodName(dia), tail = skewTail(dia); if (s1 - s0 < 500) { K.say('brace-room', {}, true); return; }
  if (!B.profiles.includes(rod.p)) B.profiles.push(rod.p);
  for (let i = 0; i < count; i++) for (const side of [1, -1]) {
    const lo = s0 + (s1 - s0) * i / count, hi = s0 + (s1 - s0) * (i + 1) / count, off = mul(n, side * (dia / 2 + 3)), a = add(at(side > 0 ? lo : hi, Y[b]), off), c = add(at(side > 0 ? hi : lo, Y[b + 1]), off), dir = norm(sub(c, a)), cos = Math.abs(dir[1]), ang = Math.acos(Math.min(1, cos)) * 180 / Math.PI;
    if (ang > 45.01) { K.say('rod-skew', { a: mm(ang) }, true); return; }
    const k = key + '.' + (i + 1) + (side > 0 ? 'a' : 'b'), hole = Math.ceil(dia / cos + tw * Math.tan(ang * Math.PI / 180) + 2);
    K.bar(k, { type: 'brace', profile: rod.name, material: 'A36', a: sub(a, mul(dir, tail)), b: add(c, mul(dir, tail)), v: n, name: 'gen.name.brace' });
    for (const [p, f] of [[a, b], [c, b + 1]]) { const H = host(f, p); K.drill(H.web, p, NORTH, hole); }
    K.say('rod-nuts', { d: mm(dia), l: mm(tail) });
  }
}

// ---- frames with stiff corners along the walls ----
export function momentFrames(B, bays, topOf) {
  const { rec, K, Y, cols, hosts } = B; if (!bays.length) return; const S = K.sec(rec.wmsec); if (!S) return;
  if (S.kind !== 'I') { K.say('wm-kind', { name: S.name }, true); return; }
  if (B.tapered) { K.say('wm-taper', {}, true); return; }
  for (const C of [cols[0], cols[cols.length - 1]]) {
    const top = rec.wmz || Math.floor(topOf(C)), z = top - S.depth / 2; if (top > topOf(C) + 1 || z < 1000) { K.say('wm-high', { h: mm(top), most: mm(Math.floor(topOf(C))) }, true); return; }
    for (const b of bays) {
      const k = 'M' + (C.c + 1) + '.' + (b + 1); K.bar(k, { profile: S.name, material: 'A992', a: [C.x, Y[b], z], b: [C.x, Y[b + 1], z], v: UP, name: 'gen.name.wmbeam' });
      const rows = Math.max(2, Math.min(6, Math.floor((S.depth - 2 * S.tf - 130) / 75) + 1)); for (const [end, f] of [['start', b], ['end', b + 1]]) K.conn(k + '.' + end, { type: 'moment', beam: '#' + k, end, column: '#' + hosts[f].col[C.c].main, params: { flangeJoin: 1, rows, pitch: 75, boltD: 20, hole: 22, tp: 10, weld: 6 } });
    }
  }
  K.say('wm-weak', {});
}

// ---- canopies along the side walls ----
/** first: how far in from the edge the first purlin of the roof is, by the wall: { L, R }. rows: more purlins, as gen-portal-roof.js makes them. */
export function canopies(B, first) {
  const { rec, K, P, Y, pieces, cols, hosts, xL, xR, Z, tapered } = B, out = { rows: [], low: {} }; if (!rec.can) return out; const S = K.sec(rec.cansec); if (!S) return out;
  if (S.kind !== 'I') { K.say('can-kind', { name: S.name }, true); return out; }
  const d = rec.boltD, tp = Math.max(12, Math.min(rec.tp, 25)), step = /^\s*\d+(\.\d+)?\s*$/.test(rec.pstep) && !(B.truss && rec.tnode) ? Number(rec.pstep) : 1500;
  for (const w of ['L', 'R']) if (rec.cans === 'both' || rec.cans === (w === 'L' ? 'left' : 'right')) {
    const s = w === 'L' ? -1 : 1, C = cols[w === 'L' ? 0 : cols.length - 1], q = pieces.find((r) => r.ends.includes(C)), X = w === 'L' ? xL : xR, dir = m2(q.d, s), up = q.up, top = [X, Z(X + (w === 'L' ? 1e-6 : -1e-6))], bf = tapered ? rec.bf : C.p.bf, tf = tapered ? rec.tf : C.p.tf, tall = S.depth / q.d[0], drop = 8 + (tapered ? rec.tf : 0);
    const wide = ceil5(Math.max(S.bf, Math.min(bf, 3 * d + 3 * d))), g = Math.max(Math.round((S.tw + 2 * rec.weld + 2.6 * d) / 5) * 5, Math.round(0.55 * Math.min(bf, wide) / 5) * 5), z1 = top[1] - drop, z0 = r3(top[1] + dir[1] * tp / q.d[0] - tall - 15), e1 = drop + S.tf + rec.weld + 1.5 * d, hi = top[1] - e1, lo = z0 + 15 + S.tf + rec.weld + 1.5 * d;
    if (g + 2.5 * d > Math.min(wide, bf) || hi - lo < 2.6 * d) { K.say('can-bolts', { name: S.name, d: mm(d) }, true); return out; }
    const len = rec.can / q.d[0], a = d2(d2(top, m2(dir, tp / q.d[0])), m2(up, -S.depth / 2)), c = d2(d2(top, m2(dir, len)), m2(up, -S.depth / 2)), sq = Math.floor(z0);
    out.low[w] = sq;
    Y.forEach((y, f) => {
      const H = hosts[f].col[C.c], k = 'f' + (f + 1) + '.K' + (w === 'L' ? 1 : 2);
      K.bar(k, { profile: S.name, material: rec.material, a: [a[0], y, a[1]], b: [c[0], y, c[1]], v: [up[0], 0, up[1]], name: 'gen.name.bracket' });
      K.cut(k, 'start', [X + s * tp, y, 0], [1, 0, 0]); K.cut(k, 'end', [X + s * rec.can, y, 0], [1, 0, 0]);
      K.rect(k + 'p', { c: [X + s * tp / 2, y, (z0 + z1) / 2], x: UP, y: NORTH, l: z1 - z0, w: wide, t: tp, material: 'A36', name: 'gen.name.end', attach: k }); K.weld(k + 'w', k, k + 'p', { size: rec.weld, whole: true });
      for (const [i, z] of [hi, lo].entries()) for (const j of [-1, 1]) K.through(k + 'b' + (2 * i + (j > 0 ? 2 : 1)), { at: [X + s * tp, y + j * g / 2, z], axis: [-s, 0, 0], grip: tp + tf, d, hole: d + 2, on: [k + 'p', H.out] });
    });
    if (P.purlin) {
      const end = len - P.purlin.width / 2 - 25, from = first?.[w] ?? 0, n = Math.max(1, Math.ceil((end + from) / step - 1e-6)), rise = m2(dir, -1), rows = Array.from({ length: n }, (_, i) => -from + (end + from) * (i + 1) / n).filter((v) => v > tp + P.purlin.width / 2 + 30);
      const toes = q.d[1] * s <= 1e-9 ? rise : dir;   // open side up the slope, as on the roof
      rows.reverse().forEach((v, i) => { const p = d2(top, m2(dir, v)); out.rows.push({ key: 'PO' + w + '.' + (i + 1), q: 'O' + w, i, s: v, last: false, p: P.purlin, profile: rec.purlin, at: p, out: [up[0], 0, up[1]], toes: [toes[0], 0, toes[1]], host: (f) => { const key = 'f' + (f + 1) + '.K' + (w === 'L' ? 1 : 2); return { key, main: key, t: S.tf, bf: S.bf, bar: true }; } }); });
    }
  }
  K.say('can-check', {});
  return out;
}
