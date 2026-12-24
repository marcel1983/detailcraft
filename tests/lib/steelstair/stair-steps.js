// SPDX-License-Identifier: Apache-2.0
/**
 * stair-steps.js: one flight of a stair with turns, landings and storeys: its stringers with their bends, and its treads. Host-free. Millimetres.
 *
 *   makeFlight(kit, G, f, Z)   f = a flight of stair-path.js solve2, Z = sizesOf. Adds the parts, and to f: main (the key of the piece the flight hangs on in the shop), pieces
 *                              ([{ key, side, a0, z0, da, dz, from, to }] the straight pieces of its stringers, along the climb from the first nosing), topV (how far the
 *                              stringer's top edge is above the nosing line, plumb), axis(along) (the height of its middle)
 *
 * Keys: <flight>stringerL, R or C (the slope), …La, Ra (the level piece below it), …Lb, Rb (above it), <flight>tread<j> (j = 0: the level piece in front of the first riser;
 * j = risers: the one after the last), <flight>riser<j>, and <tread key>n, nR (end plates), a, aR (carrier angles), s (stub), b (bearer).
 */
import { lane, deckOf } from './stair-path.js';
import { boltsAt } from './steelstair.js';
import { r1, filletOf, roundOf } from './stair-kit.js';

const R = Math.PI / 180;
// i18n-ignore: part roles and weld notes: written into marks, cut list, NC, IFC and matched by name
const ROLE = { L: 'Stringer, left', R: 'Stringer, right', C: 'Stringer, central', La: 'Stringer, left, level piece', Ra: 'Stringer, right, level piece', Lb: 'Stringer, left, level piece', Rb: 'Stringer, right, level piece', plate: 'Tread plate', folded: 'Folded tread', pan: 'Tread pan', grating: 'Grating tread', riser: 'Riser plate', end: 'Tread end plate', angle: 'Tread carrier angle', stub: 'Tread stub', bearer: 'Tread bearer' };   // i18n-ignore

export function makeFlight(kit, G, f, Z) {
  const { rec } = kit, g = G.going, r = f.riser, kk = r / g, ang = Math.atan(kk), cosA = Math.cos(ang), sinA = Math.sin(ang), tr = rec.tread, W2 = rec.width / 2, two = Z.two, sd = Z.sd, [hx, hy] = kit.H(f.q);
  const below = G.landings.find((l) => l.id === f.below) || null, above = G.landings.find((l) => l.id === f.above) || null, E = (f.risers - 1) * g, group = 'flight-' + f.id;
  const run = rec.bend === 'run' && two, deep = tr.kind === 'pan' ? tr.fill + tr.t : tr.kind === 'grating' ? tr.barDepth : tr.t;
  const bear = kit.rec.sides === 1 ? kit.prof(tr.angle) : null;
  f.topV = two ? rec.up / cosA : -(r + deep + 25);
  const m = sd / 2 / cosA - f.topV, axis = (a) => f.z0 + r + kk * a - m, steel = (z, fin) => z - fin;
  const slopeN = [-hx * sinA, -hy * sinA, cosA], P = (a, c, z) => kit.W(lane(f, a, c), z), at = (a, c) => lane(f, a, c);
  Object.assign(f, { axis, k: kk, angle: ang / R, group, pieces: [] });

  // ---- the two ends of the slope ----
  /** What the landing asks of a stringer that gets to it: the height of the level piece's middle, and where it bends (along). null = it stops, sloping, at the beam. */
  const level = (l, up) => {
    const through = run && l.turn && l.turn !== 'quarter', z = l.z, dist = up ? f.hi : f.lo;
    const deck = deckOf(rec.land, tr).t, top = through && l.turn === 'half' ? z - l.fin - deck : z + rec.up, edgeTop = up ? null : f.z0 + r + f.topV - kk * dist;
    const asks = !l.turn && !l.id && run && dist > 0;   // up over the edge of a floor
    const head = z - l.fin - deck, hd = beamDepth(kit), c0 = axis(up ? E + dist : -dist), meet = Math.min(c0 + sd / 2 / cosA, head) - Math.max(c0 - sd / 2 / cosA, head - hd);
    const need = through || asks || (two && dist > 0 && (up ? meet < 0.6 * hd : edgeTop < z - l.fin + 1 || meet < 0.6 * hd));   // too far out for the slope to hold the level steps there, or to meet the beam
    if (!need) return null;
    const mid = top - sd / 2, along = rec.joint === 'butt' ? (top - f.topV - f.z0 - r) / kk : (mid - (f.z0 + r - m)) / kk;
    if (up ? along > E + dist - 30 && !through : along < -dist + 30 && !through) return null;   // no room for a level piece
    return { mid, along, through, over: rec.joint === 'butt' ? r1(sd / cosA - sd) : 0 };
  };
  const lowB = below ? level(below, false) : null, hiB = above ? level(above, true) : f.hi > 0 ? level({ z: f.z1, fin: f.z1 - f.floor1, turn: null }, true) : null;
  if (rec.bend === 'run' && !two) kit.say('central-run');
  if (rec.bend === 'run' && (below?.turn === 'quarter' || above?.turn === 'quarter')) kit.say('run-quarter');
  const bothKinks = [lowB, hiB].filter(Boolean); if (bothKinks.some((q) => q.over > 0)) kit.say('butt-over', { v: bothKinks[0].over });
  const n0 = [hx, hy, 0], bis = [hx * (1 + cosA), hy * (1 + cosA), sinA];   // half way between the slope and the level
  const a0 = lowB ? lowB.along : below ? -f.lo + rec.fit : (f.s0 - f.z0 - r + m) / kk, a1 = hiB ? hiB.along : E + f.hi - rec.fit;
  if (!(a1 - a0 > 50)) { kit.say('flight-short', { flight: f.n }, true); return; }
  const sides = two ? [['L', 1], ['R', -1]] : [['C', 0]], prev = below && lowB?.through && below.turn === 'on' ? G.flights.find((q) => q.id === below.after) : null;
  f.main = prev ? prev.main : f.id + 'stringer' + sides[0][0];
  for (const [sk, sg] of sides) {
    const across = sg * (W2 + Z.sw / 2), key = f.id + 'stringer' + sk, main = key === f.main ? null : f.main;
    const piece = (k, role, A, zA, B, zB, planes, from, to) => {
      if (!kit.beam({ key: k, group, role, sec: rec.stringer, a: at(A, across), b: at(B, across), za: zA, zb: zB, rotation: Z.rot(sg), planes, attachTo: k === key ? main : f.main })) return;
      const L = Math.hypot(B - A, zB - zA); f.pieces.push({ key: k, side: sk, sg, a0: A, z0: zA, da: (B - A) / L, dz: (zB - zA) / L, from, to });
    };
    const cut = (sgn, a, z, bend) => kit.plane((bend && rec.joint === 'miter' ? bis : n0).map((v) => v * sgn), at(a, across), z);
    const startCut = lowB ? cut(-1, a0, axis(a0), true) : below ? cut(-1, a0, axis(a0)) : kit.plane([0, 0, -1], at(a0, across), f.s0), endCut = cut(1, a1, axis(a1), !!hiB);
    piece(key, ROLE[sk], a0, axis(a0), a1, axis(a1), { start: startCut, end: endCut }, a0, a1);
    const joinLen = sd / cosA + (Z.kind === 'PL' ? 0 : 2 * Z.sw), join = (a, b) => kit.weld({ between: [a, b], kind: 'cjp', size: 0, length: joinLen, where: 'stringer bend', ...(Z.kind === 'RHS' ? { allRound: true } : {}) });   // i18n-ignore
    if (lowB && !prev) {   // the level piece below: to the landing's near beam, or on across the landing to its far one
      const far = lowB.through ? -f.lo - below.D + kitBeamW(kit) + rec.fit : -f.lo + rec.fit;
      piece(key + 'a', ROLE[sk + 'a'], far, lowB.mid, lowB.along, lowB.mid, { start: cut(-1, far, lowB.mid), end: cut(1, lowB.along, lowB.mid, true) }, far, lowB.along);
      join(key, key + 'a');
    } else if (prev) join(key, prev.id + 'stringer' + sk + 'b');
    if (hiB) {   // the level piece above; between two flights in one line it goes on to the next one's bend
      const next = hiB.through && above.turn === 'on' ? G.flights.find((q) => q.id === above.before) : null;
      let end = hiB.through ? E + f.hi + above.D - kitBeamW(kit) - rec.fit : E + f.hi - rec.fit, endCut2 = cut(1, end, hiB.mid);
      if (next) { const k2 = next.riser / g, c2 = Math.cos(Math.atan(k2)), s2 = Math.sin(Math.atan(k2)), mid = above.z + rec.up - sd / 2, off = rec.joint === 'butt' ? (rec.up - next.riser - rec.up / c2) / k2 : (rec.up - sd / 2 - next.riser + sd / 2 / c2 - rec.up / c2) / k2;
        end = E + f.hi + above.D + next.lo + off; endCut2 = kit.plane(rec.joint === 'miter' ? [hx * (1 + c2), hy * (1 + c2), s2] : n0, at(end, across), mid); }
      piece(key + 'b', ROLE[sk + 'b'], hiB.along, hiB.mid, end, hiB.mid, { start: cut(-1, hiB.along, hiB.mid, true), end: endCut2 }, hiB.along, end);
      join(key, key + 'b');
    }
  }
  if (!f.pieces.length) return;
  // how much of a stringer that stops at a landing's beam meets it
  if (two || below || above) for (const [l, up] of [[below, false], [above, true]]) {
    if (!l) continue; const b = up ? hiB : lowB; if (b?.through) continue;
    const head = l.z - l.fin - deckOf(rec.land, tr).t, hd = beamDepth(kit), a = up ? E + f.hi - rec.fit : -f.lo + rec.fit, mid = b ? b.mid : axis(a), h = b ? sd / 2 : sd / 2 / cosA, meet = Math.min(mid + h, head) - Math.max(mid - h, head - hd);
    f[up ? 'meetHi' : 'meetLo'] = r1(Math.max(0, meet));
    if (meet < 0.6 * hd) kit.say('low-seat', { flight: f.n, at: up ? 'hi' : 'lo', v: r1(Math.max(0, meet)), of: r1(hd) });
  }

  // ---- the treads ----
  const wi = two ? W2 + Z.inner : W2, tubes = two && Z.kind === 'RHS', carry = two ? (tr.carry === 'bolt' && tubes ? 'angle' : tr.carry) : 'stub', L = carry === 'angle' ? kit.prof(tr.angle) : null, grating = tr.kind === 'grating', closed = tr.riser === 'closed';
  if (tr.carry === 'bolt' && tubes) kit.say('bolt-tube');
  if (!two && (tr.kind === 'pan' || grating)) { kit.say('central-tread', {}, true); return; }
  const eqT = grating ? Math.round((tr.barDepth * tr.barT / tr.barPitch) * 100) / 100 : tr.t, tp = { t: tr.t }, sw = filletOf(tp, Z.p), full = 2 * (wi - (carry === 'angle' ? 3 : 0)), mat = rec.material;
  const covering = (sk, a) => f.pieces.find((p) => p.side === sk && a >= p.from - 0.5 && a <= p.to + 0.5) || f.pieces.find((p) => p.side === sk);
  /** A level piece at a landing whose stringers run on under the deck lies on them, as the deck does, and so does the riser that stands there. */
  const onRun = (j) => (j === 0 && lowB?.through && below.turn !== 'on') || (j === f.risers && hiB?.through && above.turn !== 'on'), wideAt = (j) => (onRun(j) ? 2 * W2 : full);
  const tight = { deep: new Set(), hole: new Set() };   // treads the stringer is too shallow for
  const step = (j, front, back, top, next) => {
    // next = { a, z, z0 }: the riser that follows, up to its nosing at z; z0: the walking steel it stands on
    const key = f.id + 'tread' + j, wide = wideAt(j), mid = (front + back) / 2, depth = back - front, under = top - deep;
    if (depth < 30) return;
    G.steps.push({ flight: f.id, n: f.n, j, front, back, top, level: j === 0 || j === f.risers, key, ...(grating ? { bars: { deep: tr.barDepth, t: tr.barT, pitch: tr.barPitch } } : {}) });
    const o = { key, group, attachTo: f.main, material: mat, type: 'plate' };
    if (tr.kind === 'folded') {
      const drop = !closed || j === 0 || j === f.risers ? tr.fold : j === 1 ? top - (below ? f.z0 - below.fin : f.s0) : r, F = fold(depth, tr.t, drop);   // closed: down to the tread below
      kit.add({ ...o, role: ROLE.folded, profileName: 'PL' + tr.t + 'x' + r1(wide), start: P(back, 0, top - tr.t / 2), end: P(back - F.flat, 0, top - tr.t / 2), bends: [{ at: F.at, angle: -90, r: F.radius }] });
    } else if (tr.kind === 'pan') panSheet(o, j, front, back, top, next);
    else kit.add({ ...o, role: ROLE[tr.kind], profileName: 'PL' + eqT + 'x' + r1(depth), start: P(mid, wide / 2, top - eqT / 2), end: P(mid, -wide / 2, top - eqT / 2), ...(grating ? { bought: true, label: `Grating ${tr.barDepth}x${tr.barT}/${tr.barPitch} x ${r1(depth)}` } : {}) });   // i18n-ignore
    // the plate under the next nosing, where it is not one sheet with a tread
    if (closed && next && !(tr.kind === 'pan') && !(tr.kind === 'folded' && next.j <= f.risers - 1)) riserPlate(f.id + 'riser' + next.j, Math.min(back, next.a + tr.nosing), top, next.z - (next.j === f.risers && !strip1 ? 0 : deep), f.main);
    hold(key, j, front, back, under);
  };
  const between = [];   // over one stringer in the middle a riser plate is held by the treads it stands between
  const riserPlate = (key, a, z0, z1) => {
    if (z1 - z0 < 15) return; const wide = wideAt(key === f.id + 'riser' + f.risers ? f.risers : -1);
    kit.add({ key, group, type: 'plate', role: ROLE.riser, profileName: 'PL' + tr.t + 'x' + r1(wide), material: mat, start: P(a - tr.t / 2, 0, z0), end: P(a - tr.t / 2, 0, z1), rotation: kit.deg(f.q), attachTo: f.main });
    if (two) for (const [sk] of sides) kit.weld({ between: [covering(sk, a).key, key], size: sw, length: z1 - z0, where: 'riser to stringer' });   // i18n-ignore
    else between.push([key, Number(/\d+$/.exec(key)[0]), wide]);
  };
  /** A pan: its bottom under the concrete, turned up behind into the next riser (one sheet), or into lips where the risers are open. */
  function panSheet(o, j, front, back, top, next) {
    const wide = wideAt(j), t = tr.t, ri = Math.max(t, 3), zb = top - tr.fill - t / 2, rho = ri + t / 2;
    if (closed && next) {   // on the sheet's middle: along under the concrete, up the next riser (its foot `nosing` behind its top), and back over the next pan to hold the edge of its concrete
      const lip = next.j < f.risers || strip1 ? Math.min(tr.fold, 25) : 0, xb = back - t / 2, xc = Math.min(next.a + t / 2, xb), zt = next.z - (lip ? t / 2 : 0), H = zt - zb, up = Math.hypot(H, xb - xc), th = 90 + Math.atan2(xb - xc, H) / R, T = rho * Math.tan(th * R / 2), arc = rho * th * R;
      const own = r + tr.fill, low = j === 1 && !strip0 ? front + (tr.nosing || t) : j > 0 ? front + tr.nosing - t / 2 - (tr.nosing - t) * r / own + t / 2 : front;   // against the riser in front of it
      const flat = xb - low - T + arc + up - T + (lip ? arc + lip - 2 * T : 0), bends = [{ at: xb - low - T + arc / 2, angle: th, r: ri }];
      if (lip) bends.push({ at: xb - low - T + arc + up - 2 * T + arc / 2, angle: -th, r: ri });
      kit.add({ ...o, role: ROLE.pan, profileName: 'PL' + t + 'x' + r1(wide), start: P(low, 0, zb), end: P(low + flat, 0, zb), bends });
    } else if (closed && j > 0) {   // after the last riser: flat against it, turned up at the landing
      const low = front + tr.nosing, h = tr.fill + t, T = rho, arc = rho * 90 * R, l = back - t / 2 - low;
      if (l < T + 5) kit.add({ ...o, role: ROLE.pan, profileName: 'PL' + t + 'x' + r1(back - low), start: P((low + back) / 2, wide / 2, zb), end: P((low + back) / 2, -wide / 2, zb) });
      else kit.add({ ...o, role: ROLE.pan, profileName: 'PL' + t + 'x' + r1(wide), start: P(low, 0, zb), end: P(low + l - T + arc + h - t / 2 - T, 0, zb), bends: [{ at: l - T + arc / 2, angle: 90, r: ri }] });
    } else {
      // a tray: a lip up in front and one behind
      const arc = rho * 90 * R, h = tr.fill + t / 2 - rho, l = back - front - t - 2 * rho;
      kit.add({ ...o, role: ROLE.pan, profileName: 'PL' + t + 'x' + r1(wide), start: P(front + t / 2, 0, top), end: P(front + t / 2, 0, top - 2 * (h + arc) - l), rotation: (360 - kit.deg(f.q)) % 360, bends: [{ at: h + arc / 2, angle: 90, r: ri }, { at: h + arc + l + arc / 2, angle: 90, r: ri }] });
    }
    G.fill.push({ of: f.id, step: j, m3: (back - front) * 2 * wi * tr.fill * 1e-9, kgm3: tr.density });
  }
  /** What a tread is held by: welded to the stringers, on angles, by end plates and bolts, or on a stub over a central stringer. */
  function hold(key, j, front, back, under) {
    const inFrom = front + (tr.kind === 'folded' ? 2 * tr.t : 0) + (closed ? (tr.kind === 'folded' ? 5 : tr.nosing + tr.t + 5) : 20), inTo = back - (closed && tr.kind !== 'plate' ? 2 * tr.t + 15 : 20);
    if (carry === 'weld' || onRun(j) || (carry !== 'stub' && inTo - inFrom < 60)) {   // a level piece too narrow for angles or end plates is welded
      for (const [sk] of sides) kit.weld({ between: [covering(sk, (front + back) / 2).key, key], size: sw, length: back - front, where: 'treads to stringers', both: true }); return; }   // i18n-ignore
    if (carry === 'angle') {
      if (!L) return;
      for (const [sk, sg] of sides) {
        const ak = key + (sg > 0 ? 'a' : 'aR'), c = sg * (wi - L.width / 2), z = under - L.depth / 2, pc = covering(sk, (front + back) / 2), ends = sg > 0 ? [inFrom, inTo] : [inTo, inFrom];
        kit.add({ key: ak, group, type: 'stringer', role: ROLE.angle, profileName: tr.angle, material: kit.mat(L), start: P(ends[0], c, z), end: P(ends[1], c, z), rotation: 180, attachTo: f.main });
        kit.weld({ between: [pc.key, ak], size: filletOf(L, Z.p), length: 2 * (inTo - inFrom), where: 'carrier angle to stringer' });   // i18n-ignore
        if (!grating) kit.weld({ between: [ak, key], size: filletOf(L, tp), length: inTo - inFrom, where: 'tread to carrier angle' });   // i18n-ignore
        inside(pc, inTo, z - L.depth / 2, j);
      }
      if (grating) G.clips += 4;
      return;
    }
    if (carry === 'stub') {
      const S = kit.prof(tr.stub), mid = (front + back) / 2, sm = f.pieces[0], topZ = axis(mid) + sd / 2 / cosA; if (!S || !bear) return;
      const zB = under - bear.depth, n = slopeN;
      kit.beam({ key: key + 'b', group, role: ROLE.bearer, sec: tr.angle, a: at(mid, W2 - 40), b: at(mid, -W2 + 40), za: under - bear.depth / 2, rotation: 180, attachTo: f.main });
      if (zB - topZ < 10) { kit.say('stub-short', { flight: f.n }); return; }
      kit.add({ key: key + 's', group, type: 'column', role: ROLE.stub, profileName: tr.stub, material: kit.mat(S), start: P(mid, 0, topZ), end: P(mid, 0, zB), rotation: kit.deg(f.q), planes: { start: kit.plane(n.map((v) => -v), at(mid, 0), topZ), end: kit.plane([0, 0, 1], at(mid, 0), zB) }, attachTo: f.main });
      kit.weld({ between: [sm.key, key + 's'], size: filletOf(S, Z.p), length: roundOf(S), allRound: true, where: 'stub to stringer' });   // i18n-ignore
      kit.weld({ between: [key + 's', key + 'b'], size: filletOf(S, bear), length: 2 * S.width, where: 'bearer to stub' });   // i18n-ignore
      kit.weld({ between: [key + 'b', key], size: filletOf(bear, tp), length: 2 * W2 - 80, where: 'tread to bearer' });   // i18n-ignore
      return;
    }
    // end plates bolted through the webs; a grating tread is bought with them on
    const from = grating ? front : inFrom - (closed ? 0 : 15), to = grating ? back : inTo + (closed ? 0 : 15), ats = boltsAt({ boltRow: true, tread: { t: tr.t, bolt: tr.bolt } }, to - from, Z.tw).map((d) => from + d), zf = under - (grating ? -tr.barDepth + tr.endH / 2 : tr.endH / 2);
    if (grating) G.steps.find((q) => q.key === key).ends = { t: tr.t, h: tr.endH, d: tr.bolt + 2, down: r1(top - zf), at: ats.map((a) => r1(a - front)) };   // what its maker is to weld on
    for (const [sk, sg] of sides) {
      if (!grating) inside(covering(sk, to), to, zf - tr.endH / 2, j);
      const ek = key + (sg > 0 ? 'n' : 'nR');
      if (!grating) {
        kit.add({ key: ek, group, type: 'plate', role: ROLE.end, profileName: 'PL' + tr.t + 'x' + tr.endH, material: mat, start: P(from, sg * (wi - tr.t / 2), zf), end: P(to, sg * (wi - tr.t / 2), zf), rotation: 90, attachTo: key, holes: ats.map((a) => ({ face: 'plate', x: r1(a - from), y: 0, d: tr.bolt + 2 })) });
        kit.weld({ between: [key, ek], size: filletOf(tp, tp), length: to - from, where: 'end plate to tread' });   // i18n-ignore
      }
      for (const a of ats) {
        const pc = covering(sk, a), dx = a - pc.a0, dz = zf - pc.z0, x = dx * pc.da + dz * pc.dz, v = -dx * pc.dz + dz * pc.da, host = kit.part(pc.key);
        if (Math.abs(v) > sd / 2 - Z.tf - 1.5 * tr.bolt) tight.hole.add(j);
        host.holes.push({ face: 'web', x: r1(x), y: r1(host.rotation === 180 ? -v : v), d: tr.bolt + 2, tread: j });
        const grip = Z.tw + tr.t;
        G.bolts.push({ d: tr.bolt, length: Math.ceil((grip + 2 * tr.bolt) / 5) * 5, grip, grade: 'A325', head: P(a, sg * (wi + Z.tw), zf), axis: kit.vec([hy * sg, -hx * sg, 0]) });
      }
    }
  }
  /** Does what hangs under a tread stay inside the stringer's depth there? */
  function inside(pc, a, z, j) { const mid = pc.z0 + (a - pc.a0) * pc.dz / pc.da, h = sd / 2 / pc.da; if (z < mid - h + Z.tf) tight.deep.add(j); }

  const top = (j) => f.z0 + j * r - rec.fin.tread, zEnd = f.z1 - (above ? above.fin : f.z1 - f.floor1), strip0 = f.lo > 0 && !!below, strip1 = f.hi > 0;
  const nose = (j) => ({ j, a: (j - 1) * g, z: j === f.risers ? zEnd : top(j) }), end = E + f.hi - rec.fit;
  if (strip0) step(0, -f.lo + 2, tr.nosing, f.z0 - below.fin, nose(1));
  else if (closed && tr.kind !== 'folded') { const z0 = below ? f.z0 - below.fin : f.s0; riserPlate(f.id + 'riser1', tr.nosing || tr.t, z0, top(1) - (tr.kind === 'pan' ? 0 : deep)); }   // it stands on the floor
  for (let j = 1; j < f.risers; j++) step(j, (j - 1) * g, Math.min(j * g + tr.nosing, end), top(j), nose(j + 1));
  if (strip1) step(f.risers, E, E + f.hi - (above ? 2 : rec.fit), zEnd, null);
  for (const [key, j, wide] of between) for (const [n, on] of [[j - 1, 'riser to tread'], [j, 'riser to tread']]) if (kit.part(f.id + 'tread' + n) && (n < j || n < f.risers || strip1)) kit.weld({ between: [f.id + 'tread' + n, key], size: filletOf(tp, tp), length: wide, where: on });   // i18n-ignore
  for (const [k, code] of [['deep', 'deep-tread'], ['hole', 'hole-edge2']]) if (tight[k].size) kit.say(code, { flight: f.n, n: tight[k].size, tread: Math.max(1, Math.min(...tight[k])) });
  // a folded tread's own riser is under its own nosing; the last one, up to the landing, is a plate (step)
}

/** A folded tread's sheet: its flat length, where its bend is and the inside radius; mid-thickness, as bend.js takes it. `drop` is measured from the tread's top. */
function fold(depth, t, drop) {
  const radius = Math.min(t, drop - 1), rho = radius + t / 2, arc = rho * Math.PI / 2, tread = depth - t / 2 - rho, back = drop - t / 2 - rho;
  return { flat: tread + arc + back, at: tread + arc / 2, radius };
}
const beamDepth = (kit) => { const p = kit.prof(kit.rec.land.beam); return p ? (p.kind === 'PL' ? p.b : p.depth) : 0; };
const kitBeamW = (kit) => { const p = kit.prof(kit.rec.land.beam); return p ? (p.kind === 'PL' ? p.t : p.width) : 60; };
export { kitBeamW as beamWidth };
