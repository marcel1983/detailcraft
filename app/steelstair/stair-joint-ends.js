// SPDX-License-Identifier: Apache-2.0
/**
 * stair-joint-ends.js: how the ends of a flight's stringers are held: on the slab (an angle or a base plate with anchors), at a landing's beam, at a floor beam of the building or at
 * a concrete edge (a plate bolted to the web, or an end plate). Host-free. Millimetres.
 *
 *   flightEnds(kit, X, G, J, Z, f, steel)     adds to G.parts, G.welds, G.bolts, G.joints; what cannot be made is told with kit.say
 *     X = stair-joint-kit.js jointKit;  steel(member id, p) → the part of that member nearest to p { id, start, end, frame { x, u, v }, profile } or null
 *
 * The bolts of a channel or a wide flange are in the trough outside, out of the way of the treads; those of a flat bar, a tube or a channel with its toes in are inside, between the
 * treads. Where a height or a place does not suit the flanges, the treads and the riser plates, there is no joint and it is said.
 */
import { lane } from './stair-path.js';
import { filletOf, roundOf, r1 } from './stair-kit.js';
import { rowsIn, seat, add, sub, mul, dot, UP, ceil5 } from './stair-joint-kit.js';

const TIP = 3;   // what is kept free beside a flange
// i18n-ignore: part roles and weld notes: written into marks, cut list, NC, IFC and matched by name
const ROLE = { foot: 'Foot angle', base: 'Foot plate', washer: 'Plate washer', tab: 'Stringer tab', end: 'Stringer end plate' };

export function flightEnds(kit, X, G, J, Z, f, steelAt) {
  const steel = steelAt || (() => null);   // without the model there is nothing to go to: told
  const { rec } = kit, W2 = rec.width / 2, half = W2 + Z.sw, [hx, hy] = kit.H(f.q), ahead = kit.vec([hx, hy, 0]), left = kit.vec([-hy, hx, 0]), P = (a, w, z) => kit.W(lane(f, a, w), z), g = G.going;
  const sides = Z.two ? [['L', 1], ['R', -1]] : [['C', 0]], outside = Z.two && ((Z.kind === 'C' && rec.toes === 'out') || Z.kind === 'I'), flanged = Z.kind === 'C' || Z.kind === 'I';
  const below = G.landings.find((l) => l.id === f.below) || null, above = G.landings.find((l) => l.id === f.above) || null, fl = f.n;
  for (const [sk, sg] of sides) {
    const mine = f.pieces.filter((q) => q.side === sk); if (!mine.length) continue;
    const low = mine.reduce((a, b) => (b.from < a.from ? b : a)), high = mine.reduce((a, b) => (b.to > a.to ? b : a));
    if (!below) foot(low, sk, sg); else if (!(below.through && below.turn === 'on')) end(low, sg, -1, hostOf(below, below.through ? 'F' : G.rooms.find((r) => r.key === low.key + ':lo')?.to));
    if (!(above?.through && above.turn === 'on')) end(high, sg, 1, above ? hostOf(above, above.through ? 'F' : G.rooms.find((r) => r.key === high.key + ':hi')?.to) : null);
  }

  /** The height of a piece's middle at `a`, and half its depth measured plumb. */
  function line(q) { return { z: (a) => q.z0 + (a - q.a0) * q.dz / q.da, h: Z.sd / 2 / q.da, tf: flanged ? Z.tf / q.da : 0 }; }
  /** Where treads, their carriers and the riser plates are, inside, between two places along the flight. */
  function treads(a0, a1) {
    const out = [], t = rec.tread, deep = t.kind === 'pan' ? t.fill + t.t : t.kind === 'grating' ? t.barDepth : t.t, L = t.carry === 'angle' ? kit.prof(t.angle) : null, under = L ? L.depth + 2 : t.carry === 'bolt' && t.kind !== 'grating' ? t.endH : t.carry === 'bolt' ? Math.max(0, t.endH - deep) : 6;
    for (const s of G.steps) {
      if (s.flight !== f.id) continue;
      if (s.back > a0 && s.front < a1) out.push([s.top - deep - under, s.top + 2]);
      if (t.riser === 'closed') { const n = s.j * g, r1b = Math.min(s.back, n + t.nosing), r0 = t.kind === 'plate' ? r1b - t.t - 2 : Math.min(n, r1b) - 2; if (r1b + 1 > a0 && r0 < a1 && s.j < f.risers) out.push([s.top - deep, s.top + f.riser]); }
    }
    return out;
  }

  // ---- at a beam or at a concrete edge ----
  /** A landing's beam: its back, the heights its web is free between, and what is in its way inside. */
  function hostOf(l, key) {
    const k = key === 'F' ? l.beams.F : key, p = kit.prof(rec.land.beam); if (!k || !p) return null; const tf = p.kind === 'PL' ? 0 : p.tf ?? p.t ?? 6;
    return { key: k, main: l.main, top: l.beamTop, bot: l.beamBottom, tf, t: p.kind === 'PL' ? p.t : p.tw ?? p.t, box: p.kind === 'RHS' || p.kind === 'CHS', web: p.kind === 'PL' ? p.t : p.tw ?? p.t, land: l };
  }
  function end(q, sg, s, host) {
    const room = J.end, name = { flight: fl }, a1 = s > 0 ? q.to : q.from, gap = rec.fit, aB = a1 + s * gap, key = q.key + (s > 0 ? 'hi' : 'lo'); let kind = J.end, far = null;
    if (!host) {   // a floor of the building
      if (J.head === 'none') { kit.say('head-none', name); return; }
      if (J.head === 'conc') { kind = 'plate'; host = { conc: true, top: f.floor1 ?? f.z1, bot: (f.floor1 ?? f.z1) - J.faceH, tf: 0, t: 0, web: 0 }; } else {
        kind = 'tab'; const id = J.heads?.[f.id], p0 = P(a1, sg * W2, line(q).z(a1)), m = id ? steel(id, p0) : null;
        if (!id) { kit.say('head-pick', name); return; } if (!m) { kit.say('head-gone', name, true); return; }
        const pr = m.profile, u = m.frame.u, x = m.frame.x, c = sub(add(m.frame.o, mul(m.frame.v, m.voff || 0)), p0), along = dot(ahead, x); if (Math.abs(along) > 0.03 || Math.abs(x[2]) > 0.02) { kit.say('head-skew', name, true); return; }
        const t = dot(sub(p0, m.start), x), len = Math.hypot(...sub(m.end, m.start)); if (!['I', 'C', 'RHS'].includes(pr.kind)) { kit.say('head-kind', name, true); return; } if (t < 0 || t > len) { kit.say('head-end', { ...name, v: Math.round(Math.max(-t, t - len)) }, true); return; }
        const mid = pr.kind === 'C' ? add(c, mul(u, -(pr.bf - pr.tw) / 2)) : c, thick = pr.kind === 'RHS' ? pr.width : pr.tw, way = dot(mid, ahead) * s; far = way - thick / 2; const edge = dot(c, ahead) * s - pr.width / 2, zc = dot(add(m.frame.o, mul(m.frame.v, m.voff || 0)), UP) - rec.z;
        host = { key: '@' + m.id, main: '@' + m.id, top: zc + pr.depth / 2, bot: zc - pr.depth / 2, tf: (pr.tf ?? pr.t) + (pr.r || 0), t: thick, web: thick, member: id };
        if (far < 0 || far > 400) { kit.say(far < 0 ? 'head-in' : 'head-far', { ...name, v: Math.round(Math.abs(far)) }, true); return; }
        const ln = line(q); if (edge < 5 && Math.min(ln.z(a1) + ln.h, host.top) - Math.max(ln.z(a1) - ln.h, host.bot) > 0 && pr.kind !== 'RHS') { kit.say('head-hit', { ...name, v: r1(5 - edge) }, true); return; }
      }
    }
    if (kind === 'none') { kit.say('end-none', name); return; }
    if (kind === 'weld') {   // the end reaches the beam and is welded to it at the site
      const e = s > 0 ? 'end' : 'start', ln = line(q); X.recut(q.key, e, -gap / q.da); if (s < 0) { q.a0 -= gap; q.z0 -= gap * q.dz / q.da; }
      const z = ln.z(aB), H = Math.max(0, Math.min(z + ln.h, host.top) - Math.max(z - ln.h, host.bot)), size = filletOf(Z.p, { t: Math.max(3, host.web) }); X.weld([host.key, q.key], size, Math.min(roundOf(Z.p) || 2 * Z.sd, 2 * H + (Z.kind === 'PL' ? 0 : Z.sw)), 'stringer to beam');   // i18n-ignore
      X.put({ key, kind: 'weld', flight: f.id, side: q.side, stringer: q.key, to: host.key, parts: [], p: P(aB, (Z.two ? sg : 1) * (Z.two ? W2 + Z.sw / 2 : 0), z), face: mul(left, Z.two ? sg : 1), dir: mul(ahead, s), bolts: 0, d: 0, t: 0, weld: size, L: 0, H }); return;
    }
    if (kind === 'tab' && Z.kind === 'RHS') { if (host.member) { kit.say('joint-tube', name, true); return; } kind = 'plate'; if (J.end === 'tab') kit.say('instead-plate'); }
    if (kind === 'plate' && host.box) { if (Z.kind === 'RHS') { kit.say('joint-tube', name, true); return; } kind = 'tab'; kit.say('instead-tab'); }
    if (kind === 'tab') tab(q, sg, s, host, key, a1, far ?? gap); else plate(q, sg, s, host, key, a1, aB);
  }
  /** The plate on the beam, bolted to the stringer's web. */
  function tab(q, sg, s, host, key, a1, gap) {
    const ln = line(q), t = J.endT, out = outside || !Z.two ? 1 : -1, web = Z.tw, slide = J.free === 'head' && !host.land ? 2 * J.drift : 0, es = X.e + 5 + slide / 2, aBolt = a1 - s * es, aEnd = aBolt - s * (X.e + slide / 2), C = Z.two ? sg : 1;
    const face = Z.kind === 'PL' ? W2 : !Z.two ? web / 2 : Z.kind === 'I' ? W2 + Z.sw / 2 + out * web / 2 : rec.toes === 'out' ? W2 + web : half - web;   // the web's face the plate lies on, from the middle of the flight
    const zs = [a1, aEnd].map((a) => ln.z(a)), hi = Math.min(Math.min(...zs) + ln.h - ln.tf - (flanged ? TIP : 0), host.top - host.tf - TIP), lo = Math.max(Math.max(...zs) - ln.h + ln.tf + (flanged ? TIP : 0), host.bot + host.tf + TIP), inside = out < 0 && Z.two;
    const aB = a1 + s * Math.min(gap, 60), a0 = inside ? Math.min(aB, aEnd) : aBolt - X.r, a2 = inside ? Math.max(aB, aEnd) : aBolt + X.r, rows = rowsIn(lo, hi, Z.two ? treads(a0, a2) : [], { n: J.rows, least: X.pmin, ev: X.e, r: X.r, whole: inside });
    if (!rows) { kit.say('joint-room', { flight: fl, v: Math.max(0, Math.round(hi - lo)) }, true); return; } if (rows.length < J.rows) kit.say('joint-rows', { flight: fl, n: rows.length });
    const L = gap + es + X.e + slide / 2, zc = (rows[0] + rows[rows.length - 1]) / 2, H = rows[rows.length - 1] - rows[0] + 2 * X.e, w = C * (face + out * t / 2), n = mul(left, C * out);
    X.flat(key, ROLE.tab, P(a1 + s * (gap - L / 2), w, zc), ahead, n, L, H, t, { group: host.land ? host.land.group : 'floor', attachTo: host.main });
    X.weld([host.key, key], Math.max(filletOf({ t }, { t: Math.max(host.web, 6) }), Math.ceil(0.625 * t)), H, 'tab to beam', { both: true });   // i18n-ignore
    for (const z of rows) { const p = P(aBolt, C * face, z); X.drill(q.key, p, 'web', J.bolt + 2); X.drill(key, p, 'plate', J.bolt + 2, slide ? { run: slide, dir: ahead } : null); X.bolt(add(p, mul(n, -web)), n, web + t); }
    X.put({ key, kind: 'tab', flight: f.id, side: q.side, stringer: q.key, to: host.key, parts: [key], p: P(a1, C * face, zc), face: n, dir: mul(ahead, s), bolts: rows.length, d: J.bolt, t, weld: Math.max(filletOf({ t }, { t: Math.max(host.web, 6) }), Math.ceil(0.625 * t)), L, H, eccentric: gap + es, ...(slide ? { slide: J.drift, slot: J.bolt + 2 + slide } : {}) });
  }
  /** The plate on the stringer's end, bolted through the beam's web or anchored to concrete. */
  function plate(q, sg, s, host, key, a1, aB) {
    const t = J.endT, ln = line(q), bandA = [Math.min(aB - s * t, a1 - s * 30), Math.max(aB, a1)], full = outside && Z.two, web = Z.tw, C = Z.two ? sg : 1, dia = host.conc ? J.anchor : J.bolt, clr = ceil5(1.1 * dia + 6), e = ceil5(1.5 * dia);
    const tipOf = Z.kind === 'I' ? W2 + Z.sw / 2 + web / 2 : W2 + web, wb = Z.two ? (full ? (tipOf + half) / 2 : Math.min(W2, Z.kind === 'C' ? half - web : W2) - clr) : Z.sw / 2 + clr;   // the bolts' line, from the middle of the flight
    if (full && (wb - tipOf < 0.95 * dia + 2 || (host.land && half - wb - host.web < 0.95 * dia + 1))) { kit.say('joint-tight', { flight: fl, d: dia }, true); return; }
    const za = ln.z(a1 - s * (t - rec.fit)), hi = Math.min(za + ln.h - (full ? ln.tf + TIP : 0), host.top - host.tf - (host.conc ? 0 : TIP)), lo = Math.max(za - ln.h + (full ? ln.tf + TIP : 0), host.bot + host.tf + (host.conc ? 0 : TIP)), bands = Z.two && !full ? treads(...bandA) : [];
    if (host.land) for (const p of G.parts) if (p.key.startsWith(host.land.id + 'stiff')) for (const w of [p.start, p.end]) { const c = P(aB, C * wb, 0), dd = sub(w, c); if (Math.abs(dot(dd, ahead)) < 90 && Math.abs(dot(dd, left)) < 45) { const S = kit.prof(rec.land.stiff); bands.push([w[2] - rec.z - S.depth / 2 - X.r - e, w[2] - rec.z + S.depth / 2 + e]); } }
    const rows = rowsIn(lo, hi, bands, { n: J.rows, least: ceil5(2.67 * dia), ev: e, r: X.r, whole: Z.two && !full }); if (!rows) { kit.say('joint-room', { flight: fl, v: Math.max(0, Math.round(hi - lo)) }, true); return; } if (rows.length < J.rows) kit.say('joint-rows', { flight: fl, n: rows.length });
    const z0 = full ? Math.max(za - ln.h, host.bot) : rows[0] - e, z1 = full ? Math.min(za + ln.h, host.top) : rows[rows.length - 1] + e, w0 = Z.two ? (full ? W2 : wb - e) : -(wb + e), w1 = Z.two ? half : wb + e, zc = (z0 + z1) / 2, S = kit.part(q.key), end = s > 0 ? 'end' : 'start';
    X.recut(q.key, end, (t - rec.fit) / q.da); if (s < 0) { q.a0 += t - rec.fit; q.z0 += (t - rec.fit) * q.dz / q.da; }
    X.flat(key, ROLE.end, P(aB - s * t / 2, C * (w0 + w1) / 2, zc), left, ahead, w1 - w0, z1 - z0, t, { group: f.group, attachTo: S.attachTo || q.key });
    X.weld([q.key, key], filletOf(Z.p, { t }), Math.min(roundOf(Z.p) || 2 * Z.sd, 2 * (z1 - z0) + 2 * Z.sw), 'end plate to stringer');   // i18n-ignore
    for (const c of Z.two ? [C * wb] : [wb, -wb]) for (const z of rows) { const p = P(aB, c, z); X.drill(key, P(aB - s * t / 2, c, z), 'plate', dia + 2); if (host.conc) X.anchor(P(aB - s * t, c, z), mul(ahead, s), t); else { X.drill(host.key, p, 'web', dia + 2); X.bolt(P(aB - s * t, c, z), mul(ahead, s), t + host.web); } }
    X.put({ key, kind: host.conc ? 'edge' : 'plate', flight: f.id, side: q.side, stringer: q.key, to: host.conc ? 'floor-edge' : host.key, parts: [key], p: P(aB, C * wb, zc), face: mul(ahead, -s), dir: mul(ahead, s), bolts: rows.length * (Z.two ? 1 : 2), d: dia, t, weld: filletOf(Z.p, { t }), L: w1 - w0, H: z1 - z0 });
  }

  // ---- on the slab ----
  function foot(q, sk, sg) {
    const name = { flight: fl }, z0 = f.s0; let kind = J.foot; if (kind === 'none') { kit.say('foot-none', name); return; }
    if (J.free === 'foot' && kind === 'angle') { kind = 'plate'; kit.say('foot-instead', {}); } if (!Z.two && kind === 'angle') { kind = 'plate'; kit.say('foot-central', {}); }
    if (kind === 'angle') onAngle(q, sg, z0, name); else onPlate(q, sg, z0);
  }
  function onAngle(q, sg, z0, name) {
    const A = kit.prof(J.footSec); if (!A || A.kind !== 'L') { if (A) kit.say('foot-angle', { name: J.footSec }, true); return; }
    const ln = line(q), k = q.dz / q.da, stand = Math.min(A.b, A.h ?? A.b), lie = Math.max(A.b, A.h ?? A.b), face = outside ? (Z.kind === 'I' ? W2 + Z.sw / 2 + Z.tw / 2 : W2 + Z.tw) : half, tf = outside ? ln.tf + TIP : 0, at = (z) => q.a0 + (z - q.z0) / k, d = J.anchor, e = ceil5(1.5 * d);
    const from = at(z0 + stand - ln.h + tf), to = at(z0 + ln.h - tf), room = to - from, L = Math.min(200, Math.floor(room / 5) * 5), gage = Math.max(ceil5(lie * 0.6), Math.ceil((outside ? half - face : 0) + d + 4), A.t + ceil5(1.1 * d + 6));
    if (L < 2 * e + ceil5(3 * d)) { kit.say('foot-room', { ...name, v: Math.max(0, Math.round(room)) }, true); return; } if (gage + e > lie + 0.1) { kit.say('foot-gage', { name: J.footSec, v: Math.ceil(gage + e) }, true); return; }
    const mid = (from + to) / 2, key = q.key + 'foot', out = mul(left, sg); X.angle(key, ROLE.foot, J.footSec, P(mid, sg * face, z0), out, UP, L, { group: f.group, attachTo: kit.part(q.key).attachTo || q.key });
    X.weld([q.key, key], filletOf(A, Z.p), L + 2 * stand, 'foot angle to stringer');   // i18n-ignore
    for (const a of [mid - L / 2 + e, mid + L / 2 - e]) { const p = P(a, sg * (face + gage), z0 + A.t); X.drill(key, p, bottomFace(key, UP), d + 2); X.anchor(p, [0, 0, -1], A.t); }
    X.put({ key, kind: 'foot-angle', flight: f.id, side: q.side, stringer: q.key, to: 'floor', parts: [key], p: P(mid, sg * face, z0 + stand / 2), face: out, dir: mul(ahead, -1), bolts: 2, d, t: A.t, weld: filletOf(A, Z.p), L, H: stand, gage });
  }
  /** The face name of an angle's lying leg: 'web' when it is the leg on the section's u side. */
  function bottomFace(key, up) { const s = seat(kit.part(key)); return Math.abs(dot(s.u, up)) > 0.7 ? 'web' : 'bottom'; }
  function onPlate(q, sg, z0) {
    const T = J.footT, slide = J.free === 'foot', d = J.anchor, hole = slide ? Math.ceil(d + 2 + 2 * J.drift) : d + 2, sq = slide ? ceil5(hole + 2 * J.drift + 10) : 0, tw = slide ? 8 : 0, e = ceil5(1.5 * d);
    X.recut(q.key, 'start', T / q.dz); q.a0 += T * q.da / q.dz; q.z0 += T; q.from = q.a0;
    const ln = line(q), k = q.dz / q.da, at = (z) => q.a0 + (z - q.z0) / k, a0 = Math.floor(at(z0 + T - ln.h) - 10), L = Math.ceil((at(z0 + T + ln.h) + 10 - a0) / 10) * 10, a1 = a0 + L, off = Math.max(ceil5(1.1 * d + 6), slide ? sq / 2 + 3 : 0), wb = (Z.two ? half : Z.sw / 2) + off, w1 = wb + Math.max(e, hole / 2 + 20), up1 = Z.two && Z.inner ? kit.part(f.id + 'riser1') : null, w0 = Z.two ? (Z.inner && !up1 ? W2 + Z.inner : W2) : -w1, key = q.key + 'foot', main = kit.part(q.key).attachTo || q.key, C = Z.two ? sg : 1;
    if (up1 && up1.start[2] < rec.z + z0 + T) X.recut(up1.key, 'start', rec.z + z0 + T - up1.start[2]);   // the first riser stands on the plates
    X.flat(key, ROLE.base, P((a0 + a1) / 2, C * (w0 + w1) / 2, z0 + T / 2), ahead, UP, L, Math.round(w1 - w0), T, { group: f.group, attachTo: main });
    X.weld([q.key, key], filletOf(Z.p, { t: T }), 2 * (L - 20), 'foot plate to stringer', { allRound: true });   // i18n-ignore
    let i = 0; const dx = Math.max(sq / 2 + 5, ceil5(L / 4));
    for (const c of Z.two ? [C * wb] : [wb, -wb]) for (const a of [(a0 + a1) / 2 - dx, (a0 + a1) / 2 + dx]) {
      X.drill(key, P(a, c, z0 + T), 'plate', hole); if (slide) { const wk = q.key + 'washer' + (++i); X.flat(wk, ROLE.washer, P(a, c, z0 + T + tw / 2), ahead, UP, sq, sq, tw, { group: f.group, attachTo: null }); X.drill(wk, P(a, c, z0 + T + tw), 'plate', d + 2); }
      X.anchor(P(a, c, z0 + T), [0, 0, -1], T, tw);
    }
    X.put({ key, kind: 'foot-plate', flight: f.id, side: q.side, stringer: q.key, to: 'floor', parts: [key, ...Array.from({ length: i }, (_, j) => q.key + 'washer' + (j + 1))], p: P((a0 + a1) / 2, C * (w0 + w1) / 2, z0 + T), face: Z.two ? mul(left, sg) : left, dir: mul(ahead, -1), bolts: Z.two ? 2 : 4, d, t: T, weld: filletOf(Z.p, { t: T }), L, H: Math.round(w1 - w0), hole, ...(slide ? { slide: J.drift } : {}) });
  }
}
