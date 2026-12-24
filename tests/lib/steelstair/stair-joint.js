// SPDX-License-Identifier: Apache-2.0
/**
 * stair-joint.js: the joints of a stair (the group `joints`, stair-joint-rec.js): ends of the flights (stair-joint-ends.js), and here what a landing stands on, hangs from or is braced
 * with: caps and anchors of posts, gussets of their braces, ends of hangers, wall plates of brackets; then the pieces too long to send (stair-ship.js). Host-free. Millimetres.
 *
 *   shipJoints(rec, G, kit)     the `make` of its second line there, after the railing
 *   makeJoints(rec, G, kit)     the `make` of the line in stair-more.js. G.joints = [{ key, kind, flight | land, side, stringer | on, to, parts, p, face, dir, bolts, d, t, weld, L, H }]
 *     kind 'tab' | 'plate' | 'edge' | 'foot-angle' | 'foot-plate' | 'base' | 'cap' | 'gusset' | 'cross' | 'hanger' | 'hanger-top' | 'wall';   p: a point of it in the model, face: the way
 *     one looks at it from (outward), dir: from the piece that is held toward what holds it
 *   G.hard = [{ kind: 'nut', d, n, on, at, thread }]     nuts on hanger rods, which are no bolts; where, and the length threaded
 */
import { spot } from './stair-path.js';
import { filletOf, roundOf, r1 } from './stair-kit.js';
import { jointKit, seat, add, sub, mul, dot, cross, unit, UP, ceil5 } from './stair-joint-kit.js';
import { flightEnds } from './stair-joint-ends.js';
import { shipStair } from './stair-ship.js';

// i18n-ignore: part roles and weld notes: written into marks, cut list, NC, IFC and matched by name
const ROLE = { cap: 'Post cap plate', gusset: 'Brace gusset', fill: 'Brace filler', low: 'Hanger washer plate', up: 'Hanger top plate', wall: 'Wall plate' };

/** The pieces as they are sent, and the split of those too long: when everything else is on the stair. */
export const shipJoints = (rec, G, kit) => shipStair(kit, jointKit(kit, G, rec.joints), G, rec.joints, G.Z);

export function makeJoints(rec, G, kit) {
  const J = rec.joints, X = jointKit(kit, G, J), Z = G.Z; G.joints = []; G.hard = [];
  if (J.free !== 'none' && J.drift < 13) kit.say('drift-min', { v: r1(J.drift) });
  if (J.free === 'foot' && G.storeys.length > 1) kit.say('free-more');
  if (J.free === 'head') kit.say(J.end === 'tab' && J.head === 'steel' ? 'free-along' : 'free-head');
  for (const f of G.flights) flightEnds(kit, X, G, J, Z, f, G.steel);
  for (const l of G.landings) if (l.beams && l.corners) landing(l);

  function landing(l) {
    const [hx, hy] = kit.H(l.q), U = kit.vec([hx, hy, 0]), V = kit.vec([-hy, hx, 0]), P = (u, v, z) => kit.W(spot(l, u, v), z), uvOf = (p) => { const o = sub(p, P(0, 0, 0)); return [dot(o, U), dot(o, V)]; }, pb = kit.prof(rec.land.beam), H = l.hold, group = l.group;
    if (H.kind === 'posts') { posts(); braces(); } else if (H.kind === 'hangers') hangers(); else if (H.kind === 'brackets') walls(); else if (H.kind === 'structure' && H.on.length) kit.say('hold-joint', { land: l.n });

    function posts() {
      const pp = kit.prof(H.post); if (!pp) return; const du = pp.depth / 2, dv = pp.width / 2;
      for (const c of l.corners) {
        const key = l.id + 'post' + c.key, S = kit.part(key), B = kit.part(key + 'base'); if (!S) continue; const [u, v] = uvOf(S.start), stands = G.supports.find((q) => q.key === key);
        if (B?.holes.length) {
          const s = seat(B), t = H.baseT, over = B.holes.map((h) => add(s.o, add(mul(s.x, h.x), mul(s.u, h.y))));
          const E = jointKit(kit, G, { ...J, anchor: H.anchor }); for (const p of over) E.anchor([p[0], p[1], p[2] + t / 2], [0, 0, -1], t);
          X.put({ key: key + 'base', kind: 'base', land: l.id, on: key, to: 'floor', parts: [key + 'base'], p: add(S.start, [0, 0, -t / 2]), face: mul(U, -1), dir: [0, 0, -1], bolts: over.length, d: H.anchor, t, weld: filletOf(pp, { t }), L: B.length, H: B.length });
        } else if (stands?.kind === 'post') kit.say('post-bare', { land: l.n });
        if (J.post === 'weld') continue;
        if (l.through || pb.kind !== 'C') { kit.say('post-weld', { land: l.n }); continue; }
        cap(c, key, S, pp, u, v, du, dv);
      }
    }
    /** A plate on a post, bolted up into the bottom flanges at the landing's corner; or, for a post that stands back from the corner, into the one flange over it. */
    function cap(c, key, S, pp, u, v, du, dv) {
      const T = J.capT, g = pb.tw + (pb.bf - pb.tw) / 2, off = X.clr, su = c.far ? -1 : 1, sv = v < (l.v0 + l.v1) / 2 ? 1 : -1, uE = c.far ? l.D : 0, vE = sv > 0 ? l.v0 : l.v1, atCorner = Math.abs(Math.abs(u - uE) - Math.abs(c.u - uE)) < 1 && (c.far || c.u - du < pb.bf) || (!c.far && u - du - off - X.e < pb.bf), end = c.far ? l.beams.F : l.beams.N, side = sv > 0 ? l.beams.R : l.beams.L, z = l.beamBottom, ck = key + 'cap';
      const pts = atCorner ? [[uE + su * g, v + sv * (dv + off), end], [u + su * (du + off), vE + sv * g, side]] : [[u - du - off, vE + sv * g, side], [u + du + off, vE + sv * g, side]];
      const u0 = atCorner ? uE : u - du - off - X.e, u1 = atCorner ? u + su * (du + off + X.e) : u + du + off + X.e, v1 = atCorner ? v + sv * (dv + off + X.e) : v + sv * Math.max(dv, 0), [ua, ub] = [Math.min(u0, u1), Math.max(u0, u1)], [va, vb] = [Math.min(vE, v1), Math.max(vE, v1)];
      S.end = add(S.end, [0, 0, -T]); S.length -= T; S.attachTo = null;
      for (let i = G.welds.length - 1; i >= 0; i--) if (G.welds[i].between[1] === key && G.welds[i].where === 'landing post to beam') G.welds.splice(i, 1);   // i18n-ignore
      X.flat(ck, ROLE.cap, P((ua + ub) / 2, (va + vb) / 2, z - T / 2), U, UP, ub - ua, vb - va, T, { group, attachTo: key });
      X.weld([key, ck], filletOf(pp, { t: T }), roundOf(pp), 'post to cap plate', { allRound: true });   // i18n-ignore
      for (const [a, b, beam] of pts) { X.drill(ck, P(a, b, z - T / 2), 'plate', J.bolt + 2); X.drill(beam, P(a, b, z), 'bottom', J.bolt + 2); X.bolt(P(a, b, z - T), UP, T + pb.tf); }
      X.put({ key: ck, kind: 'cap', land: l.id, on: key, to: atCorner ? end : side, parts: [ck], p: P(u, v, z), face: mul(U, c.far ? 1 : -1), dir: UP, bolts: 2, d: J.bolt, t: T, weld: filletOf(pp, { t: T }), L: ub - ua, H: vb - va });
    }

    function braces() {
      const pp = kit.prof(H.post), Bp = kit.prof(H.braceSec); if (!pp || !Bp) return;
      for (const room of G.rooms.filter((r) => r.kind === 'gusset' && r.land === l.id)) {
        if (pp.kind === 'I') { kit.say('gus-post', { land: l.n }, true); continue; } if (Bp.kind !== 'L') { kit.say('gus-brace', { land: l.n }, true); continue; }
        const ids = [], T = J.gusT, posts = room.posts.map((k) => kit.part(k)), way = unit(sub(posts[1].start, posts[0].start)), alongU = Math.abs(dot(way, U)) > 0.5, reach = alongU ? pp.depth / 2 : pp.width / 2, e = X.e, p2 = ceil5(3 * J.bolt); let n = 0, middle = null, legs = [];
        for (const bk of room.braces) {
          const B = kit.part(bk); if (!B) continue; const s0 = seat(B); B.start = add(B.start, mul(s0.u, T / 2 - 0.5)); B.end = add(B.end, mul(s0.u, T / 2 - 0.5)); if (J.post === 'bolt' && !posts[0].attachTo) B.attachTo = null;
          const s = seat(B), back = -Bp.b / 2, onLeg = (d) => add(add(s.o, mul(s.x, d)), mul(s.u, back)), t = Bp.t;   // on the leg's back
          for (const [end, d0, sg] of [['start', 0, 1], ['end', s.L, -1]]) {
            const at0 = onLeg(d0), post = posts.reduce((a, b) => (Math.abs(dot(sub(at0, a.start), way)) < Math.abs(dot(sub(at0, b.start), way)) ? a : b)), pk = post === posts[0] ? room.posts[0] : room.posts[1], side = post === posts[0] ? 1 : -1, bolts = [0, 1].map((i) => onLeg(d0 + sg * (e + i * p2)));
            const far = Math.max(...bolts.map((p) => dot(sub(p, post.start), way) * side)) + e, zs = bolts.map((p) => p[2]), low = Math.max(Math.min(...zs) - e - 12, post.start[2] + 5), high = Math.min(Math.max(...zs) + e + 12, post.end[2] - 5), key = pk + 'gus' + bk.slice(-2), L = far - reach, mid = add(add([post.start[0], post.start[1], (low + high) / 2], mul(way, side * (reach + L / 2))), [0, 0, 0]);
            X.flat(key, ROLE.gusset, mid, way, unit(cross(way, UP)), L, high - low, T, { group, attachTo: pk }); X.weld([pk, key], filletOf(pp, { t: T }), high - low, 'gusset to post', { both: true });   // i18n-ignore
            for (const p of bolts) { X.drill(bk, p, 'web', J.bolt + 2); X.drill(key, p, 'plate', J.bolt + 2); X.bolt(add(p, mul(s.u, t)), mul(s.u, -1), t + T); }
            if (!ids.length) middle = [key, bk, mid]; ids.push(key); n += 2; void end;
          }
          legs.push([bk, onLeg(s.L / 2), s.u, t]);
        }
        if (ids.length) X.put({ key: middle[0], kind: 'gusset', land: l.id, on: room.posts[0], to: room.posts[0], brace: middle[1], parts: ids, p: middle[2], face: unit(cross(way, UP)), dir: way, bolts: n, d: J.bolt, t: T, weld: filletOf(pp, { t: T }) });
        if (legs.length === 2) {
          const [[k1, p1, u1, t1], [k2, p2b, , t2]] = legs, key = room.key + 'fill', m = mul(add(p1, p2b), 0.5), sq = 2 * e + 10; X.flat(key, ROLE.fill, m, way, unit(u1), sq, sq, T, { group, attachTo: k1 }); X.weld([k1, key], 3, sq, 'filler to brace');   // i18n-ignore
          X.drill(k1, p1, 'web', J.bolt + 2); X.drill(k2, p2b, 'web', J.bolt + 2); X.drill(key, m, 'plate', J.bolt + 2); X.bolt(add(p1, mul(u1, t1)), mul(u1, -1), t1 + T + t2);
          X.put({ key, kind: 'cross', land: l.id, on: k1, to: k2, parts: [key], p: m, face: unit(cross(way, UP)), dir: way, bolts: 1, d: J.bolt, t: T, weld: 3 });
        }
      }
    }

    function hangers() {
      const pr = kit.prof(H.hanger); if (!pr) return; const d = pr.width, line = l.through && l.turn === 'on', T = J.capT, sq = Math.max(60, ceil5(3 * d)), nut = ceil5(1.6 * d); let told = false;
      if (pr.kind !== 'CHS' || pb.kind !== 'C') { kit.say('hang-kind', { land: l.n }, true); return; }
      for (const c of l.corners) {
        const key = l.id + 'rod' + c.key, S = kit.part(key); if (!S) continue; let [u, v] = uvOf(S.start);
        const sv = v < (l.v0 + l.v1) / 2 ? 1 : -1, host = line ? (v > 0 ? l.beams.L : l.beams.R) : l.beams[c.far ? 'F' : 'N'], hp = line ? G.Z.p : pb, zt = l.beamTop, zb = l.beamBottom;
        if (!line) {   // clear of the corner's miter and of the bolts of a stringer's end plate
          const at0 = (w) => P(u, w, zt), busy = (w) => G.bolts.some((b) => { const r = sub(at0(w), b.head), h = [b.axis[0], b.axis[1], 0]; if (Math.abs(b.axis[2]) > 0.5 || b.head[2] > rec.z + zt || b.head[2] < rec.z + zb) return false; const k = Math.max(-b.d, Math.min(b.length, dot(r, h))); return Math.hypot(r[0] - h[0] * k, r[1] - h[1] * k) < d / 2 + 0.95 * b.d + 3; });
          let w = (sv > 0 ? l.v0 : l.v1) + sv * (pb.bf + sq / 2 + 5), n = 0; while (busy(w) && n++ < 40) w += 10 * sv; const by = w - v; v = w;
          for (const e of ['start', 'end']) S[e] = add(S[e], mul(V, by)); const sup = G.supports.find((q) => q.key === key); if (sup) sup.p = add(sup.p, mul(V, by));
        }
        if (hp.kind !== 'C' || (line && rec.toes === 'in')) { kit.say('hang-kind', { land: l.n }, true); return; }
        const z0 = zb - T - nut - 5, top = rec.z + z0, hole = d + 3, at = (z) => P(u, v, z); S.length += S.start[2] - top; S.start = [S.start[0], S.start[1], top];
        X.drill(host, at(zt), 'top', hole); X.drill(host, at(zb), 'bottom', hole);
        if (!line) for (const q of G.parts) if (q.key.startsWith(l.id + 'cover')) { const s = seat(q), w = Number(/x([\d.]+)$/.exec(q.profileName)?.[1]) || 0, r = sub(at(0), s.o), a = dot(r, s.x), b = dot(r, s.u); if (a > 0 && a < s.L && Math.abs(b) < w / 2) X.drill(q.key, at(zt), 'plate', hole); }
        const lk = key + 'low'; X.flat(lk, ROLE.low, at(zb - T / 2), U, UP, sq, sq, T, { group, attachTo: key }); X.drill(lk, at(zb - T / 2), 'plate', hole); G.hard.push({ kind: 'nut', d, n: 1, on: key, at: at(zb - T), thread: ceil5(T + nut + 15) });
        S.attachTo = null; X.put({ key: lk, kind: 'hanger', land: l.id, on: key, to: host, parts: [lk], p: at(zb), face: mul(U, c.far ? 1 : -1), dir: [0, 0, -1], bolts: 0, d, t: T, weld: 0, L: sq, H: sq });
        // what it hangs from
        if (J.hang === 'none') { if (!told) kit.say('hang-none', { land: l.n }); told = true; continue; }
        const kt = key + 'up', big = J.hang === 'conc' ? Math.max(150, 2 * (d / 2 + ceil5(1.1 * J.anchor + 6) + ceil5(1.5 * J.anchor)) + 20) : Math.max(80, sq); let z1 = S.end[2] - rec.z, to = 'slab';
        if (J.hang === 'steel') {
          const all = (J.up || []).map((id) => G.steel?.(id, S.end)).filter(Boolean), over = all.map((m) => { const s = m.frame, o = add(s.o, mul(s.v, m.voff || 0)), r = sub(S.end, o), a = dot(r, s.x), flat = Math.abs(s.x[2]) < 0.02, w = m.profile.width / 2; const line2 = add(o, mul(s.x, a)); return { m, ok: flat && a > 0 && a < Math.hypot(...sub(m.end, m.start)) && Math.abs(dot(r, s.u)) <= w - d / 2, z: line2[2] - m.profile.depth / 2 - rec.z, off: Math.abs(dot(r, s.u)) }; }).filter((q) => q.ok && q.z > zt + 300).sort((a, b) => a.z - b.z)[0];
          if (!over) { kit.say(J.up?.length ? 'hang-miss' : 'hang-pick', { land: l.n }); continue; }
          z1 = over.z; to = '@' + over.m.id;
        }
        S.end = [S.end[0], S.end[1], rec.z + z1 - T]; S.length = Math.hypot(...sub(S.end, S.start));
        X.flat(kt, ROLE.up, at(z1 - T / 2), U, UP, big, big, T, { group, attachTo: key }); X.weld([key, kt], Math.max(5, Math.min(8, Math.floor(d / 3))), Math.PI * d, 'rod to top plate', { allRound: true });   // i18n-ignore
        if (J.hang === 'steel') X.weld([to, kt], filletOf({ t: T }, null), 2 * big, 'top plate to beam');   // i18n-ignore
        else { const b = big / 2 - ceil5(1.5 * J.anchor); for (const [i, j] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) { const p = P(u + i * b, v + j * b, z1 - T); X.drill(kt, p, 'plate', J.anchor + 2); X.anchor(p, UP, T); } }
        X.put({ key: kt, kind: 'hanger-top', land: l.id, on: key, to, parts: [kt], p: at(z1), face: mul(U, c.far ? 1 : -1), dir: UP, bolts: J.hang === 'conc' ? 4 : 0, d: J.anchor, t: T, weld: 6, L: big, H: big });
      }
    }

    function walls() {
      if (J.wall === 'none') { kit.say('wall-none', { land: l.n }); return; } const B = kit.prof(H.bracket), T = J.wallT, d = J.anchor, cl = ceil5(1.1 * d + 6), e = ceil5(1.5 * d); if (!B) return;
      for (const s of G.supports.filter((q) => q.kind === 'wall' && q.land === l.id)) {
        const S = kit.part(s.beam); if (!S) continue; const arm = s.key.endsWith('top'), inn = unit([S.end[0] - S.start[0], S.end[1] - S.start[1], 0]), across = cross(UP, inn), f = seat(S), cosA = dot(f.x, inn), key = s.beam + 'wall', tall = B.depth / cosA, W = Math.ceil(B.width) + 2 * (cl + e), H1 = arm ? Math.max(Math.ceil(tall) + 20, 2 * e + ceil5(4 * d)) : Math.ceil(tall) + 20;
        const c0 = arm ? add(s.p, [0, 0, (tall - H1) / 2]) : s.p;   // under the landing's beams, which stand on the arm
        X.recut(s.beam, 'start', T / cosA); X.flat(key, ROLE.wall, add(c0, mul(inn, T / 2)), across, inn, W, H1, T, { group, attachTo: S.attachTo || s.beam });
        X.weld([s.beam, key], filletOf(B, { t: T }), roundOf(B) / Math.sqrt(cosA), 'bracket to wall plate', { allRound: true });   // i18n-ignore
        for (const i of [-1, 1]) for (const z of arm ? [-(H1 / 2 - e), H1 / 2 - e] : [0]) { const p = add(add(add(c0, mul(inn, T)), mul(across, i * (W / 2 - e))), [0, 0, z]); X.drill(key, p, 'plate', d + 2); X.anchor(p, mul(inn, -1), T); }
        X.put({ key, kind: 'wall', land: l.id, on: s.beam, to: 'wall', parts: [key], p: s.p, face: across, dir: mul(inn, -1), bolts: arm ? 4 : 2, d, t: T, weld: filletOf(B, { t: T }), L: W, H: H1 });
      }
    }
  }
}
