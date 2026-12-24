// SPDX-License-Identifier: Apache-2.0
/**
 * stair-ship.js: what of a stair is too long, too wide or too heavy to be sent or lifted in one piece (joints.shipL, shipW, shipKg), and the split of a long flight. Host-free. Millimetres.
 *
 *   shipStair(kit, X, G, J, Z)    G.ship = [{ key (the main part), flight | land, kg, l, w, over }] each piece as it is sent; adds the splices
 *
 * A flight is cut square to its stringers in the opening between two treads, both stringers at the same place, with a plate bolted to each web: 2 mm + 2 mm of gap. The parts beyond the
 * cut go with the upper piece: <flight>stringerL2 (R2), L3 …; holes, welds and joints on that part of the stringer go with it. It runs last, after everything else is on the stringers.
 */
import { lane } from './stair-path.js';
import { r1 } from './stair-kit.js';
import { seat, add, sub, mul, dot, ceil5 } from './stair-joint-kit.js';

const GAP = 4;
const ROLE = { L: 'Stringer, left', R: 'Stringer, right', splice: 'Stringer splice plate' };   // i18n-ignore: part roles

export function shipStair(kit, X, G, J, Z) {
  const rec = kit.rec, kgOf = (p) => { const s = kit.prof(p.profileName); return s ? (s.mass ?? 0) * p.length / 1000 : 0; };
  const rootOf = (p) => { let q = p, n = 0; while (q?.attachTo && q.attachTo[0] !== '@' && n++ < 50) q = kit.part(q.attachTo); return q?.key; };
  /** The corners of a part's section where its two ends are cut. */
  const cornersOf = (p) => { const s = seat(p), w = kit.prof(p.profileName), v = [s.u[1] * -s.x[2] + s.u[2] * s.x[1], s.u[2] * -s.x[0] + s.u[0] * s.x[2], s.u[0] * -s.x[1] + s.u[1] * s.x[0]]; if (!w) return [p.start, p.end]; return ['start', 'end'].flatMap((e) => [[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([i, j]) => { const q = add(add(p[e], mul(s.u, i * w.width / 2)), mul(v, j * w.depth / 2)), c = p.planes?.[e], k = c ? dot(c.n, s.x) : 0; return Math.abs(k) > 1e-6 ? add(q, mul(s.x, dot(c.n, sub(c.p, q)) / k)) : q; })); };
  /** The pieces as they are sent: weight, and their size along and across their main part. */
  function pieces() {
    const by = new Map(); for (const p of G.parts) { if (p.attachTo?.[0] === '@') continue; const k = rootOf(p), m = by.get(k) || by.set(k, []).get(k); m.push(p); }
    return [...by].map(([key, list]) => { const main = kit.part(key), f = seat(main), kg = list.reduce((a, p) => a + kgOf(p), 0), ext = [f.x, f.u, f.v].map((a) => { const q = list.flatMap(cornersOf).map((e) => dot(sub(e, f.o), a)); return Math.max(...q) - Math.min(...q); }); return { key, list, kg, ext, n: list.length }; });
  }
  const flightOf = (key) => G.flights.find((f) => f.main === key || f.pieces.some((q) => q.key === key)), landOf = (key) => G.landings.find((l) => l.main === key && !l.through);
  for (const s of pieces()) {
    const f = flightOf(s.key); if (!f || s.n < 3) continue; const over = Math.max(J.shipL ? s.ext[0] / J.shipL : 0, J.shipKg ? s.kg / J.shipKg : 0); if (over <= 1 + 1e-9) continue;
    const n = Math.ceil(over - 1e-9), slope = f.pieces.filter((q) => q.key === q.key.replace(/[ab]$/, '')), why = J.split === false ? 'ship-long' : !Z.two || Z.kind === 'RHS' ? 'ship-kind' : rec.tread.riser === 'closed' ? 'ship-closed' : null;
    if (why || !slope.length) { kit.say(why || 'ship-long', { flight: f.n, v: Math.round(s.ext[0]), kg: Math.round(s.kg) }); continue; }
    if (!cutUp(f, n)) kit.say('ship-long', { flight: f.n, v: Math.round(s.ext[0]), kg: Math.round(s.kg) });
  }
  G.ship = pieces().map((s) => { const f = flightOf(s.key), l = landOf(s.key), [a, b, c] = s.ext, dims = [a, b, c].sort((p, q) => q - p); return { key: s.key, ...(f ? { flight: f.id } : {}), ...(l ? { land: l.id } : {}), kg: r1(s.kg), l: r1(dims[0]), w: r1(dims[1]), n: s.n, over: (J.shipL > 0 && dims[0] > J.shipL + 1) || (J.shipW > 0 && dims[1] > J.shipW + 1 && s.n > 2) || (J.shipKg > 0 && s.kg > J.shipKg + 0.5) }; });
  for (const s of G.ship) if (s.over && s.land) kit.say('ship-land', { land: G.landings.find((l) => l.id === s.land).n, l: Math.round(s.l), w: Math.round(s.w), kg: Math.round(s.kg) }); else if (s.over && s.flight && !G.problems.some((p) => p.code.startsWith('ship-') && p.fills.flight === G.flights.find((f) => f.id === s.flight).n)) kit.say('ship-long', { flight: G.flights.find((f) => f.id === s.flight).n, v: Math.round(s.l), kg: Math.round(s.kg) });

  /** Cuts a flight's slope into n; true when a place was found for each cut. */
  function cutUp(f, n) {
    const q0 = f.pieces.find((q) => q.key === f.id + 'stringerL'), S = kit.part(q0.key), s = seat(S), g = G.going, cuts = [], e = X.e, p2 = ceil5(3 * J.bolt), xs = [-(GAP / 2 + e + p2), -(GAP / 2 + e), GAP / 2 + e, GAP / 2 + e + p2], flat = Z.kind === 'PL', yMax = Z.sd / 2 - (flat ? 10 : Z.tf + 12) - e, sets = [...(yMax > 1.4 * p2 ? [[-yMax, 0, yMax]] : []), [-yMax, yMax], [-0.7 * yMax, 0.7 * yMax]].filter((l) => l[l.length - 1] * 2 >= X.pmin);
    if (!sets.length) return false;
    const t = rec.tread, deep = t.kind === 'pan' ? t.fill + t.t : t.kind === 'grating' ? t.barDepth : t.t, A = t.carry === 'angle' ? kit.prof(t.angle) : null, under = deep + (A ? A.depth : t.carry === 'bolt' ? t.endH : 0), boxes = G.steps.filter((w) => w.flight === f.id).map((w) => [w.front, w.back, w.top - under, w.top, t.kind === 'folded' ? w.front : null]);
    const at = (x, y) => [q0.a0 + x * q0.da - y * q0.dz, q0.z0 + x * q0.dz + y * q0.da], clear = (a, z, r) => !boxes.some(([p, q, z0, z1, fr]) => (a > p - r && a < q + r && z > z0 - r && z < z1 + r) || (fr !== null && a > fr - r && a < fr + t.t + 8 + r && z > z1 - t.fold - r && z < z1 + r));
    // the bolts already in the stringers, and the posts of a railing and the plates under them: no cut there
    const rails = ['L', 'R'].flatMap((k) => { const K = kit.part(f.id + 'stringer' + k), z = K && seat(K); if (!z) return []; const at0 = (p) => dot(sub(p, z.o), z.x), posts = G.welds.filter((w) => w.between[0] === K.key && w.where === 'rail post to stair').map((w) => { const p = kit.part(w.between[1]), h = kit.prof(p.profileName).depth / 2 + 12; return [at0(p.start) - h, at0(p.start) + h, w.both === true]; });   // i18n-ignore
      return [...posts, ...K.holes.map((h) => [h.x - h.d / 2 - 10, h.x + h.d / 2 + 10, true]), ...G.parts.filter((p) => p.key.startsWith(K.key + 'rs')).map((p) => { const x = at0(p.start); return [x - 15, x + 15, true]; })]; });
    const good = (x, ys) => !rails.some(([p, q, wide]) => (wide ? x + xs[3] + e > p && x + xs[0] - e < q : x + GAP > p && x - GAP < q)) && xs[0] + x > 60 && x + xs[3] < s.L - 60 && xs.every((dx) => ys.every((y) => clear(...at(x + dx, y), X.r))) && [-1, -0.75, -0.5, -0.25, 0, 0.25, 0.5, 0.75, 1].every((k) => clear(...at(x, k * Z.sd / 2), GAP));
    let ys = null; for (const l of sets) { cuts.length = 0; if (find(l)) { ys = l; break; } } if (!ys) return false;
    function find(ys) { for (let i = 1; i < n; i++) { let best = null; const want = s.L * i / n; for (let dx = 0; dx <= 1.2 * g && best === null; dx += 5) for (const x of [want + dx, want - dx]) if (best === null && good(x, ys)) best = x; if (best === null || cuts.some((c) => Math.abs(c - best) < 400)) return false; cuts.push(best); } return true; }
    cuts.sort((a, b) => b - a);
    for (const [i, x] of cuts.entries()) cutAt(f, x, n - i, ys, xs, x);
    kit.say('ship-split', { flight: f.n, n }); return true;
  }
  function cutAt(f, x, no, ys, xs) {
    const sd = Z.sd, outer = rec.toes === 'out' && Z.kind === 'C', W2 = rec.width / 2, face = Z.kind === 'I' ? W2 + Z.sw / 2 + Z.tw / 2 : outer ? W2 + Z.tw : W2 + Z.sw, [hx, hy] = kit.H(f.q), left = kit.vec([-hy, hx, 0]), T = J.endT, main = f.main, mine = main === f.id + 'stringerL';
    const plane = seat(kit.part(f.id + 'stringerL')), beyond = (p) => dot(sub(p, plane.o), plane.x) > x, midOf = (p) => (p.bends || /post\d+$/.test(p.key) ? p.start : mul(add(p.start, p.end), 0.5)), upMain = f.id + 'stringerL' + no, was = G.parts.slice();
    for (const [sk, sg] of [['L', 1], ['R', -1]]) {
      const k = f.id + 'stringer' + sk, S = kit.part(k), s = seat(S), nk = k + no, piece = f.pieces.find((q) => q.key === k), cutP = add(s.o, mul(s.x, x)), holes = S.holes, planes = S.planes || {};
      const up = { key: nk, group: S.group, type: S.type, role: ROLE[sk], profileName: S.profileName, material: S.material, start: add(cutP, mul(s.x, GAP / 2)), end: S.end, rotation: S.rotation, planes: { end: planes.end }, attachTo: sk === 'L' ? null : upMain, holes: holes.filter((h) => h.x > x).map((h) => ({ ...h, x: Math.round((h.x - x - GAP / 2) * 100) / 100 })) };
      S.end = add(cutP, mul(s.x, -GAP / 2)); S.length = x - GAP / 2; S.holes = holes.filter((h) => h.x <= x); S.planes = planes.start ? { start: planes.start } : undefined; if (!S.planes) delete S.planes; kit.add(up);
      const a = piece.a0 + x * piece.da, z = piece.z0 + x * piece.dz; f.pieces.push({ ...piece, key: nk, a0: a + GAP / 2 * piece.da, z0: z + GAP / 2 * piece.dz, from: a }); piece.to = a;
      for (const w of G.welds) { const i = w.between.indexOf(k); if (i < 0) continue; const o = kit.part(w.between[1 - i]); if (o && o.key !== nk && beyond(midOf(o))) w.between = w.between.map((q) => (q === k ? nk : q)); }
      for (const r of [...G.rooms, ...G.joints]) for (const field of ['part', 'stringer', 'to', 'beam']) if (r[field] === k && r.p && beyond(r.p)) r[field] = nk;
      for (const r of G.supports) if (r.beam === k && beyond(r.p)) r.beam = nk;
      const pk = f.id + 'splice' + sk + no, c = P(a, sg * face, z), n = mul(left, sg), H = Math.round(2 * (Math.max(...ys) + X.e)), L = 2 * (xs[3] + X.e);
      X.flat(pk, ROLE.splice, add(c, mul(n, T / 2)), s.x, n, L, H, T, { group: f.group, attachTo: main });
      for (const dx of xs) for (const y of ys) { const p = add(add(c, mul(plane.x, dx)), mul(cross2(plane.x), y)); X.drill(dx < 0 ? k : nk, p, 'web', J.bolt + 2); X.drill(pk, p, 'plate', J.bolt + 2); X.bolt(add(p, mul(n, -Z.tw)), n, Z.tw + T); }
      X.put({ key: pk, kind: 'splice', flight: f.id, side: sk, stringer: k, to: nk, parts: [pk], p: c, face: n, dir: plane.x, bolts: xs.length * ys.length, d: J.bolt, t: T, weld: 0, L, H });
    }
    // what stands beyond the cut goes with the upper piece
    for (const p of was) if (p.attachTo === main && (mine ? true : p.group === f.group) && p.key !== f.id + 'stringerR' && !/splice/.test(p.key) && beyond(midOf(p))) p.attachTo = upMain;
    for (const p of G.parts) if (p.key.startsWith(f.id + 'splice')) p.attachTo = p.attachTo === main || p.attachTo === upMain ? p.attachTo : main;
    function P(a, w, z) { return kit.W(lane(f, a, w), z); }
    function cross2(x) { const h = Math.hypot(x[0], x[1]); return [-x[0] / h * x[2], -x[1] / h * x[2], h]; }
  }
}
