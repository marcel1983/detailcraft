/* SPDX-License-Identifier: Apache-2.0 */
/**
 * own-make.js — the steel of a joint made with a connection of the user's: what own-solve.js worked out, as a generator's result (conn-kinds.js build).
 * No DOM. Millimeters.
 *
 *   makeOwn(c, own, ctx) → { setbacks, plates, holes, bolts, welds, cuts?, problems, info } or { problems }
 * Each bolt is measured where it goes: what it holds, the room left between, and so its grip and length. Each weld is as long as its two pieces touch
 * (own-contact.js). A hole that an edge or a flange cuts, a bolt that runs into steel it does not hold, the same hole or weld twice, a weld that
 * does not lie on both of its pieces, or a piece whose outline does not fill its sides stops the joint. What can be made but wants a look is said:
 * two things in the same space, no room for a nut, a hole or a weld larger than is usual (own-check.js).
 * info.mixed: two things of it are in the same space. info.runs: each weld's lines in the model, { path, both? }, for taking the joint apart and for the drawings.
 */
import { add, sub, mul, dot, cross, len, frame } from './geom.js';
import { rotationFor, cleanOutline, fitOutline, isRectangle } from './plate.js';
import { getProfile, plateName } from './profiles.js';
import { ceil5 } from './connections.js';
import { holeFault } from './bolt-limits.js';
import { boltRow, boltLength } from './bolt-size.js';
import { lengthOf, pointAt } from './hand-welds.js';
import { contactOf, weldRuns, roundRuns, mostWeld, otherFace, meet, on } from './own-contact.js';
import { bodySolids, copeFault, copedAway, boltFault, nutFault, inside, twiceRun } from './own-check.js';
import { whereAt } from './sheet-lang.js';
import { jointFrame, world, wallAt, num } from './own-frame.js';
import { solveOwn, errorText, roleText, nameAt } from './own-solve.js';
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
    if (P.m.shell) stop('formed', 'ends.' + r);   // shell.js: no straight member to put a connection on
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
    const f = copeFault(cuts, bodies.get('beam')); if (f) stop(f.code, 'copes', f);
  }
  for (const [r, P] of Object.entries(J.roles)) bodies.get(r).cuts = [...(P.m.cuts || []).filter((q) => q.kind === 'cope'), ...cuts.filter((q) => q.member === idOf[r] && r === 'beam')];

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

  const holes = [], bolts = [], welds = [], solid = bodySolids(bodies), nameOf = (k) => bodies.get(k).d?.name || roleText(k), taken = new Map();
  /** A hole there twice, or one an edge, a flange or a round corner cuts. slot: the way it runs, on the face. */
  const whole = (B, w, x, y, q, at, who) => {
    const key = B.id + w.face + (w.one || ''), had = taken.get(key) || []; if (had.some((h) => Math.hypot(h[0] - x, h[1] - y) < 1)) stop('hole-twice', at, { text: who }); had.push([x, y]); taken.set(key, had);
    let slot = null; if (q.slot) { const V = J.axes[q.slot.way], a = Math.atan2(dot(V, w.face === 'web' ? B.frame.v : B.frame.u), dot(V, B.frame.x)) * 180 / Math.PI; slot = { run: q.slot.run, a: (a + 360) % 180 }; }
    const h = { face: w.face, x, y, d: q.d, ...(slot ? { slot } : {}), ...(w.one ? { wall: w.one } : {}) }, f = holeFault({ ...B, curve: undefined, holes: [h] }, h);
    if (f === 'off' || copedAway(B, h)) stop('hole-off', at, { text: who });
    if (f === 'cut') stop('hole-cut', at, { text: who, value: q.d });
    if (f === 'round') { const p = B.profile, r = q.d / 2 + (slot ? Math.abs(Math.sin(slot.a * Math.PI / 180)) * slot.run / 2 : 0); if (w.face === 'web' && ['I', 'C'].includes(p.kind) && Math.abs(y) + r > p.depth / 2 - p.tf + 0.05) stop('hole-flange', at, { text: who, value: q.d }); say('own.warn.hole-round', { at: nameAt(own, at), who }); }
  };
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
          whole(B, w, x, y, q, at, nameOf(q.on));
          holes.push({ target: B.id, world: p, face: w.face, d: q.d, ...(q.slot ? { slot: { run: q.slot.run, dir: J.axes[q.slot.way] } } : {}), ...(w.one ? { wall: mul(axis, w.one) } : {}) });
          plies.push({ ...w, on: q.on });
        }
      }
      if (g.g.open) continue;
      plies.sort((a, b) => a.lo - b.lo);
      /** Steel the bolt does not hold, in its way or where its head and its nut go. past: where it comes out. */
      const way = (l, past, hi, lo, s, at, d) => {
        const free = []; for (let i = 1, e = l[0].hi; i < l.length; i++) { if (l[i].lo > e + 0.1) free.push([e + 0.05, l[i].lo - 0.05]); e = Math.max(e, l[i].hi); }
        const put = (v) => spot(s, v), f = boltFault(solid, axis, put, [...free, [past[0] + 0.05, past[1] - 0.05], [lo - 0.4 * d, lo - 0.05], [hi + 0.05, hi + 0.4 * d]].filter(([a, b]) => b > a)); const mixed = (k) => inside(solid, l.filter((q) => q.on !== k).map((q) => [q.on, k])).length > 0;   // in the same space as what the bolt holds: that is said instead
        if (f && !mixed(f.key)) stop('bolt-into', at, { text: nameOf(f.key) });
        const n = nutFault(solid, axis, put, d, [[hi, 1], [lo, -1]]); if (n && !mixed(n)) say('own.warn.nut', { at: nameAt(own, at), who: nameOf(n) });
      };
      const lo = plies[0].lo, hi = Math.max(...plies.map((p) => p.hi)), grip = r3(hi - lo), rod = g.rod;
      for (let i = 1; i < plies.length; i++) { const gap = plies[i].lo - plies[i - 1].hi; if (gap > NEAR && plies[i].on !== plies[i - 1].on) say('own.warn.gap', { e: num(gap) }); if (gap < -0.5) stop('overlap', at, { value: -gap }); }
      if (rod) { bolts.push({ conn: c.id, d: g.d, length: r3(rod.embed + hi + rod.proj), grip, grade: g.g.grade, head: spot(s, hi + rod.proj), axis: mul(axis, -1), kind: 'ANCHORBOLT', proj: rod.proj }); if (rod.embed + lo <= 0) stop('no-size', at, { value: rod.embed }); continue; }
      const length = g.length || (c.params?.boltStd === 1 && boltLength({ d: g.d, grade: g.g.grade, grip })?.length) || ceil5(grip + g.over), down = g.g.dir === -1;
      way(plies, down ? [hi - length, lo] : [hi, lo + length], hi, lo, s, at, g.d);
      if (length < grip + 1) stop('bolt-short', at, { value: length, need: grip });
      if (length > grip + 4 * g.d + 25) say('own.warn.bolt-long', { at: nameAt(own, at), l: num(length), grip: num(grip) });
      if (length < grip + 0.8 * g.d - 0.05 && !boltRow(g.d, g.g.grade)) say('conn.warn.bolt-length', { l: num(length), grip: num(grip) });
      bolts.push({ conn: c.id, d: g.d, length, grip, grade: g.g.grade, head: spot(s, down ? hi : lo), axis: mul(axis, down ? -1 : 1), kind: 'BOLT', ...(g.g.shop ? { shop: true } : {}), ...(g.length && c.params?.boltStd === 1 ? { typed: true } : {}) });
    }
  }

  const runs = [], thin = (P) => (P.profile.kind === 'PL' ? P.profile.t : Infinity), by = new Map();   // by: the welds between the same two
  own.welds.forEach((w, i) => {
    if (!S.welds.has(i)) return;
    const at = 'welds.' + (i + 1), [A, B] = w.on.map((k) => bodies.get(k)), size = w.size === undefined ? null : S.get(w.size, at), touch = (q) => on(A, q) && on(B, q);
    if (w.kind === 'fillet' && !(size >= 0 && size <= 100)) stop('no-size', at, { value: size });
    let length, where, more = {}, lines = [];
    if (w.line) {
      const W = w.line.map((q) => world(J, q.map((T) => S.plane(T, at)))), seg = W.slice(1).map((q, k) => [W[k], q, len(sub(q, W[k]))]), L = seg.reduce((s, q) => s + q[2], 0);
      if (L < 1) stop('weld-short', at, { value: L });
      const looks = seg.flatMap(([a, b, l]) => { const n = Math.max(2, Math.ceil(l / 25)), in_ = Math.min(0.1, 1.5 / l); return Array.from({ length: n + 1 }, (_, k) => touch(add(a, mul(sub(b, a), in_ + (1 - 2 * in_) * k / n)))); });
      if (looks.includes(false)) stop(looks.filter(Boolean).length > looks.length / 3 ? 'weld-past' : 'weld-off', at, { value: L });
      lines = [{ path: W.map((q) => q.map(r3)), ...(w.both ? { both: true } : {}) }]; length = L * (w.both ? 2 : 1); where = whereAt('own.weld.line'); more = { tip: W[0].map((v, j) => (v + W[1][j]) / 2) };
    } else if (w.around) {
      const r = roundRuns(A, B) || roundRuns(B, A); if (!r) stop(meet(A, B) ? 'weld-around' : 'weld-off', at);
      lines = r.runs; length = r.length ?? r.runs[0].length; where = whereAt('own.weld.around'); more = { allRound: true };
    } else {
      const c = contactOf(A, B), round = [A, B].some((P) => P.curve || P.bends); if (!c && (w.along ? !round : !meet(A, B))) stop('weld-off', at);
      if (w.along && !c) length = B.length * (w.both ? 2 : 1);   // a curved piece: its own length
      else if (w.along) { const r = weldRuns(c, w.both); lines = r.runs; length = r.length; } else {
        length = S.get(w.long, at); if (!(length >= 1)) stop('weld-short', at, { value: length });
        const most = mostWeld(A, B); if (length > most * 1.02 + 1) stop('weld-long', at, { value: length, limit: most });
        if (c) lines = weldRuns(c, w.both).runs;
      }
      where = whereAt(w.along && w.both ? 'build.weld.both-sides' : 'own.weld.line');
    }
    // the same steel welded twice: every line this pair already has, and the other face of a plate that is welded on both
    const pair = [...w.on].sort().join(), had = by.get(pair) || [], mine = lines.flatMap((q) => { const o = q.both ? otherFace(B, q.path) || otherFace(A, q.path) : null; return [q, ...(o ? [{ path: o }] : [])]; });
    if (w.long === undefined && twiceRun([...had, ...mine])) stop('weld-twice', at); if (w.long === undefined) by.set(pair, [...had, ...mine]);
    if (lines.length) runs[i] = lines.map((q) => ({ path: q.path.map((p) => p.map(r3)), ...(q.both ? { both: true } : {}) }));
    if (runs[i] && B.d && A.d) { const r = [...runs[i]].sort((p, q) => lengthOf(q.path) - lengthOf(p.path))[0].path; more.spot = pointAt(r, lengthOf(r) / 2).map(r3); }   // between two pieces: where its symbol points on a drawing, since neither is the member it is drawn on
    if (w.kind === 'fillet' && size > Math.min(thin(A), thin(B)) + 0.05) say('own.warn.weld-size', { at: nameAt(own, at), size: num(size), t: num(Math.min(thin(A), thin(B))) });
    welds.push({ conn: c.id, kind: w.kind, ...(size ? { size } : {}), between: [A.id, B.id], length: r3(length), ...where, ...(w.both ? { both: true } : {}), ...(w.all ? { allRound: true } : {}), ...(w.field ? { field: true } : {}), ...(w.groove ? { groove: { ...w.groove } } : {}), ...more });
  });
  for (const g of S.groups) if (!g.g.open) for (const q of g.through) { const far = g.rod ? g.d * 2 : g.d + 8; if (q.d > far + 0.05) say('own.warn.hole-big', { at: nameAt(own, 'bolts.' + g.g.key), hole: num(q.d), d: num(g.d) }); }
  for (const { d: p } of S.pieces) if (p.on !== undefined && !own.welds.some((w) => w.on.includes(p.key)) && !own.bolts.some((g) => g.through.some((q) => q.on === p.key) && g.through.some((q) => q.on === p.on))) say('own.warn.no-weld', { at: p.name });
  // in the same space: each piece with the others and with the members, and the two members, unless the end is another connection's to hold
  const keys = S.pieces.map((p) => p.d.key), roles = Object.keys(J.roles), pairs = keys.flatMap((k, i) => [...roles, ...keys.slice(0, i)].map((q) => [q, k])); if (roles.length > 1 && !own.adds) pairs.push(roles);
  const mixed = inside(solid, pairs); for (const [a, b] of mixed) say('own.warn.inside', { a: nameOf(a), b: nameOf(b) });
  return { setbacks, plates, holes, bolts, welds, ...(cuts.length ? { cuts } : {}), problems, info: { own: own.id, name: own.name, ...(mixed.length ? { mixed: true } : {}), ...(S.welds.size < own.welds.length ? { welds: [...S.welds] } : {}), ...(runs.length ? { runs } : {}), ...(J.face ? { face: J.face } : {}), ...(J.tan ? { slope: Math.atan(J.tan) * 180 / Math.PI } : {}) } };
}
