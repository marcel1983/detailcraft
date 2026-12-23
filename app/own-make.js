/* SPDX-License-Identifier: Apache-2.0 */
/**
 * own-make.js — the steel of a joint made with a connection of the user's: what own-solve.js worked out, as a generator's result (conn-kinds.js build).
 * No DOM. Millimeters.
 *
 *   makeOwn(c, own, ctx) → { setbacks, plates, holes, bolts, welds, cuts?, problems, info } or { problems }
 * Each bolt is measured where it goes: what it holds, the room left between, and so its grip and length. A hole with no steel under it, a weld that
 * does not lie on both of its pieces, or a piece whose outline does not fill its sides stops the joint. What can be made but wants a look is said.
 */
import { add, sub, mul, dot, cross, frame } from './geom.js';
import { rotationFor, cleanOutline, fitOutline, isRectangle, outlineOf, inPolygon, tessellate } from './plate.js';
import { getProfile, plateName, missesSteel } from './profiles.js';
import { ceil5 } from './connections.js';
import { gapTo } from './hand-welds.js';
import { whereAt } from './sheet-lang.js';
import { jointFrame, world, wallAt, num } from './own-frame.js';
import { solveOwn, errorText, roleText } from './own-solve.js';
import { t } from './i18n.js';

const AX = ['x', 'y', 'z'], NEAR = 2, r2 = (v) => Math.round(v * 100) / 100, r3 = (v) => Math.round(v * 1000) / 1000 + 0;
class Stop extends Error { constructor(own) { super(own.code); this.own = own; } }
const stop = (code, at, more = {}) => { throw new Stop({ code, at, ...more }); };

export function makeOwn(c, own, ctx) {
  const J = jointFrame(own.place, c, ctx.parts, own);
  if (J.error) return { problems: [t(J.error, { ...J.fills, name: own.name })] };
  const S = solveOwn(own, J, c.extra?.set || {}, ctx.profiles || []);
  if (S.error) return { problems: [errorText(own, S.error)] };
  try { return steel(c, own, J, S, ctx); } catch (e) { if (e instanceof Stop) return { problems: [errorText(own, e.own)] }; throw e; }
}

function steel(c, own, J, S, ctx) {
  const problems = [], say = (key, fills) => { const s = t(key, { name: own.name, ...fills }); if (!problems.includes(s)) problems.push(s); };
  const idOf = Object.fromEntries(Object.entries(J.roles).map(([r, P]) => [r, P.m.id])), keyOf = (k) => idOf[k] || c.id + '.' + k, main = Object.values(idOf)[0], bodies = new Map();   // role or piece → the part, as far as places on it need it
  const setbacks = [], cuts = [], back = {};
  for (const [r, { P, end }] of Object.entries(J.mains)) {
    if (S.ends[r] === undefined) continue;
    // square across the member, its nearest corner where the end is asked
    const N = P.m[end], out = mul(P.frame.x, end === 'start' ? 1 : -1), X = J.axes.x, s = r === 'b' ? -1 : 1, cosA = dot(out, X) * s, w = P.profile.width / 2, h = P.profile.depth / 2;
    const by = Math.max(...(J.tan ? [[-1, -1], [1, -1], [1, 1], [-1, 1]] : [[0, 0]]).map(([i, j]) => (S.ends[r] - dot(sub(add(N, add(mul(P.frame.u, i * w), mul(P.frame.v, j * h + P.voff))), J.o), X)) * s / cosA));
    back[r] = Math.max(0, r3(by)); if (back[r] > 0) setbacks.push({ member: idOf[r], end, by: back[r] });
    if (back[r] >= P.frame.len - 1) stop('no-room', 'ends.' + r, { have: P.frame.len - back[r] });
  }
  for (const [r, P] of Object.entries(J.roles)) {
    const m = J.mains[r], b = back[r] || 0, start = m?.end === 'start' ? b : 0;
    bodies.set(r, { id: idOf[r], profile: P.profile, frame: { ...P.frame, o: add(P.frame.o, mul(P.frame.x, start)) }, voff: P.voff, length: P.frame.len - b, ...(P.m.outline ? { outline: P.m.outline } : {}), ...(P.m.curve ? { curve: P.m.curve } : {}), ...(P.m.bends ? { bends: { list: P.m.bends } } : {}) });
  }
  if (own.copes) {
    const B = J.roles.beam, end = J.mains.beam.end, top = B.profile.depth / 2, stopAt = S.ends.beam ?? S.plane(['beam.x0', 0], 'copes');
    for (const q of own.copes) {
      const length = r3(S.plane(q.x, 'copes') - stopAt), z = S.plane(q.z, 'copes'), depth = r3(q.side === 'top' ? top - z : z + top);
      if (!(length > 0.5 && depth > 0.5)) continue;   // the support does not reach that far: nothing to cut
      if (depth >= B.profile.depth - 1) stop('cope-deep', 'copes', { value: depth });
      cuts.push({ member: idOf.beam, kind: 'cope', end, side: q.side, length, depth });
    }
  }

  const plates = S.pieces.map(({ d, box, pts, inner }) => {
    const at = 'pieces.' + d.key, la = d.long[1], ta = d.thick[1], wa = AX.find((a) => a !== la && a !== ta), T = box[ta][1] - box[ta][0], W = box[wa][1] - box[wa][0], L = box[la][1] - box[la][0];
    // the other hand of a rolled piece is the same steel run the other way
    const sl = (d.long[0] === '-' ? -1 : 1) * (d.profile && J.hand < 0 ? -1 : 1), v = mul(J.axes[ta], d.thick[0] === '-' ? -1 : 1), x = mul(J.axes[la], sl), u = cross(v, x), su = Math.sign(dot(u, J.axes[wa]));
    const mid = (a) => (box[a][0] + box[a][1]) / 2, from = sl > 0 ? box[la][0] : box[la][1], put = (along) => { const q = [0, 0, 0]; q[AX.indexOf(la)] = along; q[AX.indexOf(ta)] = mid(ta); q[AX.indexOf(wa)] = mid(wa); return world(J, q); };
    const start = put(from).map(r3), end = put(from + sl * L).map(r3), rotation = rotationFor(start, end, v);
    let outline = null;
    if (pts || inner) {
      const flat = (l) => l.map((q) => [sl * (q[0] - from), su * (q[1] - mid(wa)), ...(q[2] ? [q[2] * sl * su] : [])]);
      const o = cleanOutline({ pts: flat(pts || [[box[la][0], box[wa][0]], [box[la][1], box[wa][0]], [box[la][1], box[wa][1]], [box[la][0], box[wa][1]]]), ...(inner ? { inner: inner.map(flat) } : {}) });
      if (o.error) stop('outline', at);
      const f = fitOutline(o.outline);
      if (Math.abs(f.dx) > 0.05 || Math.abs(f.dy) > 0.05 || Math.abs(f.L - L) > 0.05 || Math.abs(f.w - W) > 0.05) stop('outline', at);
      if (!isRectangle(f.outline, f.L, f.w)) outline = f.outline;
    }
    if (d.on === undefined && !S.groups.some((g) => !g.g.open && g.through.some((q) => q.on === d.key))) say('own.warn.loose', { at: d.name });
    const profileName = d.profile || plateName(T, r2(W)), profile = getProfile(profileName, ctx.profiles || []);
    if (!profile) stop('profile', at, { profile: profileName });
    const p = { key: keyOf(d.key), role: d.name, profileName, material: d.steel, start, end, rotation, position: 'middle', attachTo: d.on === undefined ? null : keyOf(d.on), phaseOf: main, ...(d.on === undefined ? { loose: true } : {}), ...(d.profile ? { ifc: 'IfcMember' } : {}), ...(outline ? { outline } : {}) };
    bodies.set(d.key, { id: p.key, profile, frame: frame(start, end, rotation), voff: 0, length: L, ...(outline ? { outline } : {}), box, d });
    return p;
  });

  const holes = [], bolts = [], welds = [];
  for (const g of S.groups) {
    const at = 'bolts.' + g.g.key, axis = J.axes[g.axis], ia = AX.indexOf(g.axis), spot = ([p, q], along) => { const w = [0, 0, 0]; w[AX.indexOf(g.aa)] = p; w[AX.indexOf(g.ba)] = q; w[ia] = along; return world(J, w); };
    for (const s of g.spots) {
      const plies = [];
      for (const q of g.through) {
        const B = bodies.get(q.on), isPlate = B.d && !B.d.profile;
        if (isPlate && B.d.thick[1] !== g.axis) stop('bolt-way', at, { text: B.d.name });
        const walls = isPlate ? [{ lo: B.box[g.axis][0], hi: B.box[g.axis][1], face: 'plate' }] : wallAt(B, J, g.axis, s, q.wall);
        if (walls.error) stop(walls.error.replace('own.err.', ''), at, { text: B.d?.name || roleText(q.on) });
        for (const w of walls) {
          const p = spot(s, (w.lo + w.hi) / 2), l = sub(p, B.frame.o), x = dot(l, B.frame.x), y = w.face === 'web' ? dot(l, B.frame.v) - B.voff : dot(l, B.frame.u);
          const o = B.profile.kind === 'PL' ? outlineOf(B) : null, inIt = o ? inPolygon([x, y], tessellate(o.pts, 4)) && !(o.inner || []).some((i) => inPolygon([x, y], tessellate(i, 4))) : !missesSteel(B.profile, { face: w.face, x, y, d: 0 });
          if (!inIt || x < 0 || x > B.length) stop('hole-off', at, { text: B.d?.name || roleText(q.on) });
          holes.push({ target: B.id, world: p, face: w.face, d: q.d, ...(q.slot ? { slot: { run: q.slot.run, dir: J.axes[q.slot.way] } } : {}), ...(w.one ? { wall: mul(axis, w.one) } : {}) });
          plies.push({ ...w, on: q.on });
        }
      }
      if (g.g.open) continue;
      plies.sort((a, b) => a.lo - b.lo);
      const lo = plies[0].lo, hi = Math.max(...plies.map((p) => p.hi)), grip = r3(hi - lo), rod = g.rod;
      for (let i = 1; i < plies.length; i++) { const gap = plies[i].lo - plies[i - 1].hi; if (gap > NEAR && plies[i].on !== plies[i - 1].on) say('own.warn.gap', { e: num(gap) }); if (gap < -0.5) stop('overlap', at, { value: -gap }); }
      if (rod) { bolts.push({ conn: c.id, d: g.d, length: r3(rod.embed + hi + rod.proj), grip, grade: g.g.grade, head: spot(s, hi + rod.proj), axis: mul(axis, -1), kind: 'ANCHORBOLT', proj: rod.proj }); if (rod.embed + lo <= 0) stop('no-size', at, { value: rod.embed }); continue; }
      const length = g.length || ceil5(grip + g.over), down = g.g.dir === -1;
      if (length < grip + 1) stop('bolt-short', at, { value: length, need: grip });
      if (length < grip + 0.8 * g.d - 0.05) say('conn.warn.bolt-length', { l: num(length), grip: num(grip) });
      bolts.push({ conn: c.id, d: g.d, length, grip, grade: g.g.grade, head: spot(s, down ? hi : lo), axis: mul(axis, down ? -1 : 1), kind: 'BOLT', ...(g.g.shop ? { shop: true } : {}) });
    }
  }

  const lines = [];   // each weld's line in the model, for taking the joint apart (own-apart.js)
  own.welds.forEach((w, i) => {
    if (!S.welds.has(i)) return;
    const at = 'welds.' + (i + 1), [A, B] = w.on.map((k) => bodies.get(k)), size = w.size === undefined ? null : S.get(w.size, at);
    if (w.kind === 'fillet' && !(size >= 0 && size <= 100)) stop('no-size', at, { value: size });
    let length, where, more = {};
    const touch = (P, p) => { const g = gapTo(P, p); return g === null || g <= NEAR + 0.5; };
    if (w.line) {
      const pts = w.line.map((q) => q.map((T) => S.plane(T, at))), L = pts.slice(1).reduce((s, q, k) => s + Math.hypot(...q.map((v, j) => v - pts[k][j])), 0), W = pts.map((q) => world(J, q));
      if (L < 1) stop('weld-short', at, { value: L });
      lines[i] = W.map((q) => q.map(r3));
      const mids = W.slice(1).flatMap((q, k) => [0.1, 0.5, 0.9].map((f) => q.map((v, j) => W[k][j] + (v - W[k][j]) * f)));
      if (!mids.every((q) => touch(A, q) && touch(B, q))) stop('weld-off', at);
      length = L * (w.both ? 2 : 1); where = whereAt('own.weld.line'); more = { tip: W[0].map((v, j) => (v + W[1][j]) / 2) };
    } else if (w.along || w.long !== undefined) {
      if (!spotsOn(B).some((q) => touch(A, q)) && !spotsOn(A).some((q) => touch(B, q))) stop('weld-off', at);
      length = w.along ? B.length : S.get(w.long, at); if (!(length >= 1)) stop('weld-short', at, { value: length });
      where = whereAt(w.along && w.both ? 'build.weld.both-sides' : 'own.weld.line');
    } else {
      if (B.profile.kind === 'PL') stop('weld-around', at);
      const ends = [0, B.length].filter((x) => B.profile.loops[0].every(([u, v]) => touch(A, add(add(add(B.frame.o, mul(B.frame.x, x)), mul(B.frame.u, u)), mul(B.frame.v, v + (B.voff || 0))))));
      if (!ends.length) stop('weld-off', at);
      length = B.profile.perimeter; where = whereAt('own.weld.around'); more = { allRound: true };
    }
    welds.push({ conn: c.id, kind: w.kind, ...(size ? { size } : {}), between: [A.id, B.id], length: r3(length), ...where, ...(w.both ? { both: true } : {}), ...(w.all ? { allRound: true } : {}), ...(w.field ? { field: true } : {}), ...(w.groove ? { groove: { ...w.groove } } : {}), ...more });
  });
  for (const { d: p } of S.pieces) if (p.on !== undefined && !own.welds.some((w) => w.on.includes(p.key)) && !own.bolts.some((g) => g.through.some((q) => q.on === p.key) && g.through.some((q) => q.on === p.on))) say('own.warn.no-weld', { at: p.name });
  return { setbacks, plates, holes, bolts, welds, ...(cuts.length ? { cuts } : {}), problems, info: { own: own.id, name: own.name, ...(S.welds.size < own.welds.length ? { welds: [...S.welds] } : {}), ...(lines.length ? { lines } : {}), ...(J.face ? { face: J.face } : {}), ...(J.tan ? { slope: Math.atan(J.tan) * 180 / Math.PI } : {}) } };
}
/** Points on the outside of a part, in the model: a plate's corners and the middles of its edges on both faces, a rolled piece's outline at five places along it. */
function spotsOn(P) {
  const plate = P.profile.kind === 'PL', at = plate ? tessellate(outlineOf(P).pts, 10).flatMap(([x, y], i, l) => { const [a, b] = l[(i + 1) % l.length]; return [[x, y], [(x + a) / 2, (y + b) / 2]]; }).flatMap(([x, y]) => [-1, 1].map((k) => [x, y, k * P.profile.t / 2])) : P.profile.loops[0].flatMap(([u, v]) => [0, 0.25, 0.5, 0.75, 1].map((k) => [k * P.length, u, v]));
  return at.map((q) => add(add(add(P.frame.o, mul(P.frame.x, q[0])), mul(P.frame.u, q[1])), mul(P.frame.v, q[2] + (P.voff || 0))));
}
