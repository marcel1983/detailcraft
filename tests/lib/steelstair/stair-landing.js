// SPDX-License-Identifier: Apache-2.0
/**
 * stair-landing.js: one landing of a stair with turns, landings and storeys: its frame, the steel under its deck, the deck, and what holds it up. Host-free. Millimetres.
 *
 *   makeLanding(kit, G, l, Z)    l = a landing of stair-path.js solve2. Adds the parts, and to l: main (the piece the landing hangs on in the shop), steelTop (the top of its deck),
 *                                beamTop, beamBottom, corners ([{ key 'A'..'D', p: [a, b] }]), hold (how it is held: rec.hold with rec.lands over it), through (its flights' stringers carry it)
 *
 * The frame is a ring of four beams mitered at the corners (flat bars butt square), the toes of channels inward: N (near, where the stair arrives), F (far), L (v1 side), R (v0 side). Where the
 * stringers run through (rec.bend 'run'), only the far beam is made, the toes away; between two flights in one line two cross pieces close the frame.
 * Keys: <landing>beamN, F, L, R, stiff<i>, cover<i>, edge<side> (the bars round a concrete pan), post<corner>, post<corner>base, brace<face>1/2, rod<corner>, arm<i>, strut<i>.
 */
import { spot, deckOf } from './stair-path.js';
import { landOf } from './stair-rec.js';
import { r1, filletOf, roundOf, roundCut } from './stair-kit.js';
import { beamWidth } from './stair-steps.js';

// i18n-ignore: part roles and weld notes: written into marks, cut list, NC, IFC and matched by name
const ROLE = { N: 'Landing beam, near', F: 'Landing beam, far', L: 'Landing beam, side', R: 'Landing beam, side', stiff: 'Landing stiffener', cover: 'Landing plate', grating: 'Grating landing panel', pan: 'Landing pan', edge: 'Landing edge bar', post: 'Landing post', base: 'Post base plate', brace: 'Post brace', rod: 'Landing hanger', arm: 'Landing bracket arm', strut: 'Landing bracket strut' };

export function makeLanding(kit, G, l, Z) {
  const { rec } = kit, La = rec.land, tr = rec.tread, D = l.D, bw = beamWidth(kit), pb = kit.prof(La.beam), bd = pb ? (pb.kind === 'PL' ? pb.b : pb.depth) : 200, group = 'landing-' + l.id, deck = deckOf(La, tr);
  const P = (u, v, z) => kit.W(spot(l, u, v), z), at = (u, v) => spot(l, u, v), [hx, hy] = kit.H(l.q), dir = (u, v) => [hx * u - hy * v, hy * u + hx * v, 0];
  const top = l.z - l.fin, under = top - deck.t, zb = under - bd / 2, two = Z.two, W2 = rec.width / 2;
  const through = rec.bend === 'run' && two && l.turn && l.turn !== 'quarter', line = through && l.turn === 'on';
  const first = G.flights.find((f) => f.id === l.after), second = G.flights.find((f) => f.id === l.before);
  Object.assign(l, { group, steelTop: top, beamTop: line ? l.z + rec.up : under, beamBottom: line ? l.z + rec.up - Z.sd : under - bd, deepest: line ? l.z + rec.up - Z.sd : under - (through ? Math.max(bd, Z.sd) : bd), through, hold: landOf(rec, l.id), beams: {} });
  if (!pb) return;
  if (through && !line && Z.sd > bd + 0.5) kit.say('run-beam', { land: l.n });

  // ---- the frame ----
  const c = bw / 2, flat = pb.kind === 'PL', ring = { R: [[c, l.v0 + c], [D - c, l.v0 + c]], F: [[D - c, l.v0 + c], [D - c, l.v1 - c]], L: [[D - c, l.v1 - c], [c, l.v1 - c]], N: [[c, l.v1 - c], [c, l.v0 + c]] }, wayOf = { R: [1, 0], F: [0, 1], L: [-1, 0], N: [0, -1] }, order = ['R', 'F', 'L', 'N'];
  /** Flat bars on edge meet square, the side ones between the near and the far one: a bar is not cut on a slant through its thickness. */
  const square = (k) => { const [[u0, v0], [u1, v1]] = ring[k], a = Math.sign(u1 - u0) * c, b = Math.sign(v1 - v0) * c, s = k === 'R' || k === 'L' ? 1 : -1; return [[u0 + a * s, v0 + b * s], [u1 - a * s, v1 - b * s]]; };
  if (!through) {
    l.main = l.id + 'beamN';
    for (const [i, k] of ['N', 'R', 'F', 'L'].entries()) {
      const [a, b] = flat ? square(k) : ring[k], w = wayOf[k], j = order.indexOf(k), nx = wayOf[order[(j + 1) % 4]], pv = wayOf[order[(j + 3) % 4]];
      l.beams[k] = kit.beam({ key: l.id + 'beam' + k, group, role: ROLE[k], sec: La.beam, a: at(...a), b: at(...b), za: zb, toes: 'left', planes: flat ? undefined : { start: kit.plane(dir(-w[0] - pv[0], -w[1] - pv[1]), at(...a), zb), end: kit.plane(dir(w[0] + nx[0], w[1] + nx[1]), at(...b), zb) }, attachTo: i ? l.main : null });
    }
    for (const [a, b] of [['R', 'F'], ['F', 'L'], ['L', 'N'], ['N', 'R']]) kit.weld({ between: [l.beams[a], l.beams[b]], size: filletOf(pb, pb), length: bd + 2 * bw, where: 'landing frame corner' });   // i18n-ignore
  } else if (!line) {
    l.main = l.id + 'beamF';
    l.beams.F = kit.beam({ key: l.main, group, role: ROLE.F, sec: La.beam, a: at(D - c, l.v0), b: at(D - c, l.v1), za: zb, toes: 'right' });
    l.beams.R = first.id + 'stringer' + (l.s > 0 ? 'R' : 'L') + 'b'; l.beams.L = second ? second.id + 'stringer' + (l.s > 0 ? 'R' : 'L') + 'a' : null;
    if (l.s < 0) [l.beams.R, l.beams.L] = [l.beams.L, l.beams.R];
  } else {
    l.main = first.main; l.group = group;
    l.beams.L = first.id + 'stringerLb'; l.beams.R = first.id + 'stringerRb';
  }

  // ---- what stiffens the deck, and the deck ----
  const S = kit.prof(La.stiff), sdp = S ? (S.kind === 'PL' ? S.b : S.depth) : 0, swd = S ? (S.kind === 'PL' ? S.t : S.width) : 0, pans = La.deck === 'pan', grate = La.deck === 'grating';
  let ns = 0, nc = 0;
  const stiff = (a, b, hang, on) => { if (!S || Math.hypot(a[0] - b[0], a[1] - b[1]) < 60) return null; const key = kit.beam({ key: l.id + 'stiff' + (++ns), group, role: ROLE.stiff, sec: La.stiff, a: at(...a), b: at(...b), za: under - sdp / 2, toes: 'right', attachTo: hang }); for (const q of on) kit.weld({ between: [q, key], size: filletOf(S, pb), length: roundOf(S) / 2, where: 'landing stiffener to beam' }); return key; };   // i18n-ignore
  const plateAt = (u0, u1, v0, v1, hang, on) => {   // one piece of the deck, its length across the way the stair arrives
    const key = l.id + 'cover' + (++nc), w = u1 - u0, role = grate ? ROLE.grating : pans ? ROLE.pan : ROLE.cover, z = grate ? top - deck.plate / 2 : under + deck.plate / 2, long = v1 - v0 >= w || w > 4900;
    kit.add({ key, group, type: 'plate', role, profileName: 'PL' + deck.plate + 'x' + r1(long ? w : v1 - v0), material: rec.material, ...(long ? { start: P((u0 + u1) / 2, v1, z), end: P((u0 + u1) / 2, v0, z) } : { start: P(u0, (v0 + v1) / 2, z), end: P(u1, (v0 + v1) / 2, z) }), attachTo: hang, ...(grate ? { bought: true, label: `Grating ${tr.barDepth}x${tr.barT}/${tr.barPitch} x ${r1(long ? w : v1 - v0)}` } : {}) });   // i18n-ignore
    if (grate) G.clips += 4;
    else for (const [q, l1] of on) kit.weld({ between: [q, key], size: filletOf(S || pb, { t: deck.plate }), length: r1(l1), where: 'deck to landing steel' });   // i18n-ignore
    if (pans) G.fill.push({ of: l.id, step: 0, m3: w * (v1 - v0) * La.fill * 1e-9, kgm3: tr.density });
    return key;
  };
  const bars = (list) => { if (pans) for (const [k, u0, v0, u1, v1, hang] of list) kit.beam({ key: l.id + 'edge' + k, group, type: 'plate', role: ROLE.edge, sec: 'PL' + La.t + 'x' + La.fill, a: at(u0, v0), b: at(u1, v1), za: under + La.t + La.fill / 2, rotation: 90, attachTo: hang }); };
  const spaced = (a, b, edge) => { const n = Math.max(0, Math.ceil((b - a) / La.stiffAt - 1e-9) - 1); return Array.from({ length: n }, (_, i) => a + (b - a) * (i + 1) / (n + 1)).filter((x) => x > a + edge && x < b - edge); };
  const tb = La.t / 2;
  if (!through) {
    const V = l.v1 - l.v0, across = V >= D, S0 = across ? spaced(l.v0, l.v1, bw + swd) : spaced(0, D, bw + swd), whole = across ? V : D, cuts = [];
    const keys = S0.map((x) => (across ? stiff([bw, x], [D - bw, x], l.main, [l.beams.N, l.beams.F]) : stiff([x, l.v0 + bw], [x, l.v1 - bw], l.main, [l.beams.R, l.beams.L])));
    const want = Math.ceil(whole / La.panel - 1e-9);   // a joint of the deck stands on a stiffener
    for (let i = 1; i < want; i++) { const x = (across ? l.v0 : 0) + whole * i / want, q = (across && l.s < 0 ? S0.slice().reverse() : S0).reduce((a, b) => (a === null || Math.abs(b - x) < Math.abs(a - x) - 0.01 ? b : a), null); if (q !== null && !cuts.includes(q)) cuts.push(q); }   // of two as near, the one of the other hand's mirror image
    cuts.sort((a, b) => a - b);
    const lim = [across ? l.v0 : 0, ...cuts, across ? l.v1 : D];
    for (let i = 0; i + 1 < lim.length; i++) { const first1 = i === 0, last1 = i + 2 === lim.length, own = lim[i + 1] - lim[i], full = across ? D : V, B = l.beams;   // a piece lies on the two beams it goes between, on the one at its own end, and on the stiffeners under it
      const on = [...(across ? [[B.N, own], [B.F, own], ...(first1 ? [[B.R, full]] : []), ...(last1 ? [[B.L, full]] : [])] : [[B.R, own], [B.L, own], ...(first1 ? [[B.N, full]] : []), ...(last1 ? [[B.F, full]] : [])]), ...keys.filter((k, j) => k && S0[j] >= lim[i] - 1 && S0[j] <= lim[i + 1] + 1).map((k) => [k, full])]; if (across) plateAt(0, D, lim[i], lim[i + 1], l.main, on); else plateAt(lim[i], lim[i + 1], l.v0, l.v1, l.main, on); }
    bars([['N', tb, l.v0, tb, l.v1, l.main], ['F', D - tb, l.v0, D - tb, l.v1, l.main], ['R', La.t, l.v0 + tb, D - La.t, l.v0 + tb, l.main], ['L', La.t, l.v1 - tb, D - La.t, l.v1 - tb, l.main]]);
  } else if (!line) {
    // each flight brings its own half: the pieces across its two stringers and the deck on them
    const lanes = [[first, 0], ...(second ? [[second, l.s * (2 * G.half + rec.gap)]] : [])], mid = l.s * (G.half + rec.gap / 2), at1 = [swd / 2 + 5, ...spaced(0, D - bw, 0), D - bw - swd / 2 - 5].sort((a, b) => a - b);
    const lo = (v) => (Math.abs(v) < 1 ? [l.s > 0 ? l.v0 : mid, l.s > 0 ? mid : l.v1] : [l.s > 0 ? mid : l.v0, l.s > 0 ? l.v1 : mid]);
    for (const [f, v] of lanes) {
      const suf = f === first ? 'b' : 'a', sides = [f.id + 'stringerL' + suf, f.id + 'stringerR' + suf], ks = at1.map((u) => stiff([u, v - W2], [u, v + W2], f.main, sides)), [a, b] = lo(v);
      const key = plateAt(0, D, a, b, f.main, [...sides.map((k) => [k, D]), ...ks.filter(Boolean).map((k) => [k, 2 * W2])]); kit.weld({ between: [l.beams.F, key], size: filletOf(pb, { t: deck.plate }), length: b - a, where: 'deck to landing steel' });   // i18n-ignore
      bars([['N' + f.id, tb, a, tb, b, f.main], ['F' + f.id, D - tb, a, D - tb, b, f.main], ['S' + f.id, La.t, (Math.abs(a - mid) < 1 ? b - tb : a + tb), D - La.t, (Math.abs(a - mid) < 1 ? b - tb : a + tb), f.main]]);
    }
    if (rec.gap > 150 && second) for (const u of at1) stiff([u, l.s * G.half], [u, l.s * (G.half + rec.gap)], first.main, [first.id + 'stringer' + (l.s > 0 ? 'L' : 'R') + 'b', second.id + 'stringer' + (l.s > 0 ? 'L' : 'R') + 'a']);
  } else {
    // one line: the deck lies between the stringers, as the steps do
    const wi = W2 + Z.inner, sides = [l.beams.L, l.beams.R], us = [swd / 2, ...spaced(0, D, swd), D - swd / 2], ks = us.map((u) => stiff([u, -wi], [u, wi], l.main, sides));
    const n = Math.ceil(D / La.panel - 1e-9), inner = us.slice(1, -1), cuts = []; for (let i = 1; i < n; i++) { const q = inner.reduce((a, b) => (a === null || Math.abs(b - D * i / n) < Math.abs(a - D * i / n) ? b : a), null); if (q !== null && !cuts.includes(q)) cuts.push(q); }
    const lim = [0, ...cuts.sort((a, b) => a - b), D]; for (let i = 0; i + 1 < lim.length; i++) plateAt(lim[i], lim[i + 1], -wi, wi, l.main, [...sides.map((k) => [k, lim[i + 1] - lim[i]]), ...ks.filter((k, j) => k && us[j] >= lim[i] - 1 && us[j] <= lim[i + 1] + 1).map((k) => [k, 2 * wi])]);
    bars([['N', tb, -wi, tb, wi, l.main], ['F', D - tb, -wi, D - tb, wi, l.main]]);
  }

  // ---- what holds it ----
  const H = l.hold, pp = H.kind === 'posts' ? kit.prof(H.post) : H.kind === 'hangers' ? kit.prof(H.hanger) : null, pw = pp ? pp.width : bw, e = Math.max(pw, bw) / 2 + (La.deck === 'pan' ? La.t : 0);
  l.corners = [['A', e + (l.back || 0), l.v0 + e], ['B', D - e, l.v0 + e], ['C', D - e, l.v1 - e], ['D', e + (l.back || 0), l.v1 - e]].map(([key, u, v]) => ({ key, u: line && (key === 'A' || key === 'D') ? u + Z.sd / 2 * Math.tan(Math.atan(first.k) / 2) + 5 : u, v, far: key === 'B' || key === 'C' }));
  for (const q of l.corners) q.p = at(q.u, q.v);
  const used = l.corners.filter((q) => !through || q.far || line);   // where stringers run through, the flights carry the near side
  /** The beam over a corner: the far one, or the near one; a post that stands back from the near one (`back`) is under the landing's side, where the flights' stringers do not take its place. */
  const beamAt = (q) => (q.far && !line ? l.beams.F : line || through ? (q.v > (l.v0 + l.v1) / 2 ? l.beams.L : l.beams.R) : q.u > pw / 2 + bw - 1 ? (q.v > (l.v0 + l.v1) / 2 ? l.beams.L : l.beams.R) : l.beams.N);
  ({ posts, hangers: rods, brackets })[H.kind]?.();
  if (H.kind === 'none') kit.say('land-free', { land: l.n });
  if (H.kind === 'structure' && !H.on.length) kit.say('land-pick', { land: l.n });
  if (H.kind === 'structure') for (const q of used) G.supports.push({ key: l.id + q.key, land: l.id, kind: 'structure', p: P(q.u, q.v, l.beamBottom), beam: beamAt(q), on: H.on });

  function posts() {
    if (!pp) return; const legs = {};
    for (const q of used) {
      // down to the landing under it when one of its corners is there, or to the ground
      const lower = G.landings.filter((o) => o !== l && o.corners && o.z < l.z - 100).sort((a, b) => b.z - a.z), hit = lower.find((o) => o.corners.some((w) => Math.hypot(w.p[0] - q.p[0], w.p[1] - q.p[1]) < 5));
      const base0 = (o) => (o.through && o.turn === 'on' ? o.beamTop : o.steelTop - (rec.land.deck === 'pan' ? rec.land.fill : 0)), own = hit ? q : clearOfFoot(q, H.base ? Math.ceil((pw + 100) / 20) * 10 : pw / 2), z0 = hit ? base0(hit) : 0, bt = H.base ? H.baseT : 0, key = l.id + 'post' + q.key, z1 = l.beamBottom;
      if (z1 - z0 - bt < 100) { kit.say('post-short', { land: l.n }); continue; }
      const cross = crossed(q.p, z0 + 1, z1, pw / 2, hit); if (cross) kit.say('post-through', { land: l.n, what: cross });
      if (!hit && G.landings.some((o) => o !== l && o.corners && o.z < l.z - 100 && near(o, q.p))) kit.say('post-over', { land: l.n });
      kit.post({ key, group, role: ROLE.post, sec: H.post, at: own.p, z0: z0 + bt, z1, q: l.q, attachTo: l.main });
      const beam = beamAt(own); kit.weld({ between: [beam, key], size: filletOf(pb, pp), length: roundOf(pp), allRound: true, where: 'landing post to beam' });   // i18n-ignore
      if (H.base) {
        const B = hit ? pw : Math.ceil((pw + 100) / 10) * 10, b = Math.max(25, 1.5 * H.anchor), hd = H.anchor + 2, bk = key + 'base';
        kit.add({ key: bk, group, type: 'plate', role: ROLE.base, profileName: 'PL' + bt + 'x' + B, material: rec.material, start: P(own.u, q.v + B / 2, z0 + bt / 2), end: P(own.u, q.v - B / 2, z0 + bt / 2), attachTo: key, holes: hit ? [] : [[b, b], [b, B - b], [B - b, b], [B - b, B - b]].map(([x, y]) => ({ face: 'plate', x, y: y - B / 2, d: hd })) });   // on a landing it is as wide as the post, and welded there
        kit.weld({ between: [key, bk], size: filletOf(pp, { t: bt }), length: roundOf(pp), allRound: true, where: 'post to base plate' });   // i18n-ignore
      }
      legs[q.key] = { q: own, z0: z0 + bt, z1 }; G.supports.push({ key, land: l.id, kind: hit ? 'post-on-landing' : 'post', p: P(own.u, q.v, z0), beam, on: hit ? hit.id : null });
    }
    const X = kit.prof(H.brace === 'none' ? H.post : H.braceSec); if (H.brace === 'none' || !X) return;
    for (const [face, i, j] of [...(H.brace !== 'sides' ? [['B', 'B', 'C']] : []), ...(H.brace !== 'back' ? [['R', 'A', 'B'], ['L', 'D', 'C']] : [])]) {
      const a = legs[i], b = legs[j]; if (!a || !b || Math.abs(a.z0 - b.z0) > 1) { kit.say('brace-none', { land: l.n }); continue; }
      const za = a.z0 + 100, zz = a.z1 - 100, d = [b.q.u - a.q.u, b.q.v - a.q.v], len = Math.hypot(...d), h = zz - za; if (h < 400 || len < 400) { kit.say('brace-short', { land: l.n }); continue; }
      const n = [-d[1] / len, d[0] / len], off = X.width / 2 + 0.5, full = Math.hypot(len, h), cb = (pw / 2 + 60) / len;   // the two pass each other flat on either side of the posts' middle; their ends stop short of the posts, for the gusset plates
      const pt = (t, s) => at(a.q.u + d[0] * t + n[0] * off * s, a.q.v + d[1] * t + n[1] * off * s);
      for (const [w, up] of [[1, true], [2, false]]) { const s = up ? 1 : -1; kit.beam({ key: l.id + 'brace' + face + w, group, role: ROLE.brace, sec: H.braceSec, a: pt(cb, s), b: pt(1 - cb, s), za: up ? za + h * cb : zz - h * cb, zb: up ? zz - h * cb : za + h * cb, rotation: up ? 0 : 180, attachTo: l.main }); }
      G.rooms.push({ key: l.id + 'brace' + face, kind: 'gusset', land: l.id, posts: [l.id + 'post' + i, l.id + 'post' + j], braces: [l.id + 'brace' + face + 1, l.id + 'brace' + face + 2], length: full });
    }
  }
  function rods() {
    const z0 = line ? l.beamTop : top;
    if (!pp) return; const st = G.storeys[l.kind === 'floor' ? l.storey : l.storey - 1] || null, z1 = (st ? st.s1 : top + G.storeys[l.storey - 1].H) - H.drop;
    if (!st) kit.say('hang-top', { land: l.n, v: r1(z1 - top) });
    if (z1 - top < 200) { kit.say('hang-short', { land: l.n }, true); return; }
    for (const q of used) {
      const cross = crossed(q.p, top + 1, z1, pw / 2); if (cross) kit.say('post-through', { land: l.n, what: cross });
      const key = kit.post({ key: l.id + 'rod' + q.key, group, role: ROLE.rod, sec: H.hanger, at: q.p, z0, z1, q: l.q, attachTo: l.main });
      G.supports.push({ key, land: l.id, kind: 'hanger', p: P(q.u, q.v, z1), beam: beamAt(q), on: null });
    }
  }
  function brackets() {
    const B = kit.prof(H.bracket); if (!B) return; const side = H.side, gap = rec.opening?.edge ?? 13, bdp = B.depth;
    // x: from the wall in under the landing, to the beam on its other side (it has to carry both); y: along the wall
    const V = l.v1 - l.v0, [reach, wide, Q] = side === 'far' ? [D, V, (x, y) => [D + gap - x, l.v0 + y]] : side === 'left' ? [V, D, (x, y) => [y, l.v1 + gap - x]] : [V, D, (x, y) => [y, l.v0 - gap + x]];
    if ((l.turn === 'on' && side === 'far') || (l.turn === 'quarter' && ((side === 'left') === (l.s > 0)) && side !== 'far')) { kit.say('bracket-side', { land: l.n }, true); return; }
    const n = Math.max(2, Math.ceil(wide / 1500) + 1), z = l.deepest - bdp / 2, arm = gap + reach - 5, dirIn = (() => { const a = Q(0, 0), b = Q(1, 0); return dir(b[0] - a[0], b[1] - a[1]); })();
    for (let i = 0; i < n; i++) {
      const y = 100 + (wide - 200) * i / (n - 1), drop = Math.max(300, Math.min(arm * 0.8, z - bdp / 2 - 50)), ak = kit.beam({ key: l.id + 'arm' + (i + 1), group, role: ROLE.arm, sec: H.bracket, a: at(...Q(0, y)), b: at(...Q(arm, y)), za: z, attachTo: l.main }), zu = z - bdp / 2, x1 = arm - bdp;
      const sk = kit.beam({ key: l.id + 'strut' + (i + 1), group, role: ROLE.strut, sec: H.bracket, a: at(...Q(0, y)), b: at(...Q(x1, y)), za: zu - drop, zb: zu, planes: { start: kit.plane(dirIn.map((v) => -v), at(...Q(0, y)), zu - drop), end: kit.plane([0, 0, 1], at(...Q(x1, y)), zu) }, attachTo: l.main });
      kit.weld({ between: [ak, sk], size: filletOf(B, B), length: roundOf(B), laid: roundCut(B, drop / Math.hypot(x1, drop)), allRound: true, where: 'bracket strut to arm' }); for (const k of side === 'far' ? ['F', 'N'] : ['L', 'R']) kit.weld({ between: [ak, l.beams[k]], size: filletOf(B, pb), length: 2 * bw, where: 'landing beam to bracket' });   // i18n-ignore
      for (const [k, zz, part] of [['top', z, ak], ['foot', zu - drop, sk]]) G.supports.push({ key: l.id + 'bracket' + (i + 1) + k, land: l.id, kind: 'wall', p: kit.W(at(...Q(0, y)), zz), beam: part, on: null });
    }
  }
  /** A post that comes down on the ground beside the foot of a flight stands back from it, still under the landing's side. */
  function clearOfFoot(q, r) {
    for (const f of G.flights) {
      if (f.below) continue; const [x, y] = kit.H(f.q), d = [q.p[0] - f.foot[0], q.p[1] - f.foot[1]], a = d[0] * x + d[1] * y, b = -d[0] * y + d[1] * x, least = -(f.z0 - f.s0 + f.riser + f.topV) / f.k - r - 10; if (Math.abs(b) > G.half + r || a <= least || a > G.going) continue;
      const along = hx * x + hy * y; if (Math.abs(along) < 0.5) continue; const u = q.u - (a - least) * Math.sign(along); if (u > e - 1 && u < D - e + 1) return { ...q, u, p: at(u, q.v) };
    }
    return q;
  }
  /** What of the stair a plumb line at p between two heights would run through: a flight's number, or null. */
  function crossed(p, z0, z1, by, skip) {
    for (const f of G.flights) {
      const [x, y] = kit.H(f.q), d = [p[0] - f.foot[0], p[1] - f.foot[1]], a = d[0] * x + d[1] * y, b = -d[0] * y + d[1] * x, E = (f.risers - 1) * G.going;
      if (Math.abs(b) > G.half + by || a < -f.lo - by || a > E + f.hi + by) continue;
      const at = [l.id, skip?.id]; if ((at.includes(f.above) && a > E + f.hi - by - 1) || (at.includes(f.below) && a < -f.lo + by + 1)) continue;   // it ends there
      const z = f.z0 + Math.min(Math.max(a + G.going, 0), f.risers * G.going) * f.riser / G.going; if (z + 50 > z0 && z - Z.sd - 50 < z1) return f.n;
    }
    return null;
  }
  function near(o, p) { const [x, y] = kit.H(o.q), d = [p[0] - o.o[0], p[1] - o.o[1]], u = d[0] * x + d[1] * y, v = -d[0] * y + d[1] * x; return u > -50 && u < o.D + 50 && v > o.v0 - 50 && v < o.v1 + 50; }
}
