/* SPDX-License-Identifier: Apache-2.0 */
/**
 * field-details.js — the connections made on site, one of each kind, for the erection drawings. No DOM. Millimeters.
 *
 *   fieldTypes(state, built, marks) → [{ type, conn, count, places: [{ a, b, n }], o, main, side, solids, bolts, plates, fieldWelds, shopWelds }]
 *     like connections are one type: the same parts, bolts and plates in the same places seen from the joint
 *     main, side  the two views { R, U, N, near, win } for solidview.js; side is null when one view says it all
 *     places      which marks they join and how many times; spots: where each one is (world), for its number on the plans
 *
 * Joints made with bolts put in one by one (loose-joints.js) count as connections of the type 'bolted', and those made only with welds put in by hand
 * (hand-welds.js) between two assemblies as 'welded'.
 * The base plates have their own sheet (the anchor bolt plan) and are not repeated here.
 */
import { footGroup } from './own-foot.js';
import { add, sub, mul, dot, cross, norm, len, toWorld } from './geom.js';
import { partSolid, boltSolids } from './solidview.js';
import { looseJoints } from './loose-joints.js';
import { membersOf, isBeamEnd, connKind, kindHas, kindTypes } from './conn-kinds.js';
import { worldCorners } from './plate.js';
import { handTip } from './hand-welds.js';
import { slotsOf } from './part-cuts.js';
import { weldForm } from './marks.js';
import { seismicOf } from './conn-seismic.js';
import { TWIN } from './double-angle.js';
import { slotKey } from './slot-notes.js';
import { bracingViews, nearJoint } from './bracing-detail.js';   // braces on one gusset

const Z = [0, 0, 1];
/** The kind whose views a connection has (conn-kinds.js drawnAs): the drawings below are told by it. Loose bolts are 'bolted'. */
const looks = (c) => (c.type === 'bolted' || c.type === 'welded' ? c.type : kindHas(c, 'drawnAs'));
const flat = (v, n) => norm(sub(v, mul(n, dot(v, n))));   // v made square to n

/** Where a connection's bolts are (their middle), else its plates. */
function middle(bolts, plates, welds = []) {
  const pts = !bolts.length && welds.length ? welds.map((w) => w.tip || handTip(w)) : bolts.length ? bolts.map((b) => add(b.head, mul(b.axis, b.grip / 2))) : plates.map((p) => mul(add(p.start, p.end), 0.5));
  return mul(pts.reduce(add, [0, 0, 0]), 1 / pts.length);
}

/** The main view: both members' axes in the sheet's plane, the member that is carried to the right, up is up. */
function mainView(c, parts, plates, bolts, o, info) {
  if (looks(c) === 'bracing' && info?.wp) return bracingViews(info).main;
  const as = looks(c), away = (p) => norm(sub(mul(add(p.start, p.end), 0.5), o));
  if (isBeamEnd(c)) { const R = flat(away(parts[0].type === 'column' || parts[0].id === c.column ? parts[1] : parts[0]), Z); return { R, U: Z, N: cross(R, Z) }; }
  if (parts.length === 1) { const N = parts[0].frame.u; return { R: cross(Z, N), U: Z, N }; }   // a column's foot or top, made with a connection of the user's
  if (as === 'beamplate') { const R = flat(away(parts[2]), Z); return { R, U: Z, N: cross(R, Z) }; }   // along the two beams, over the girder
  if (as === 'capplate') { const R = flat(parts[1].frame.x, Z); return { R, U: Z, N: cross(R, Z) }; }   // along the beam, over the column
  if (as === 'joistseat') { const R = flat(info?.out || parts[0].frame.x, Z); return { R, U: Z, N: cross(R, Z) }; }   // along the joist, the beam in section
  if (as === 'purlin') { const R = flat(mul(bolts[0].axis, -1), Z); return { R, U: Z, N: cross(R, Z) }; }   // along the purlin, its plate to the right
  // bolts put in one by one: a brace or a splice with its bolts end on, else as a beam's end
  const bolted = as === 'bolted' ? mostly(bolts) : null, last = parts[parts.length - 1], R0 = sub(away(last), mul(Z, away(last)[2]));
  if (bolted && len(R0) > 0.3 && (Math.abs(bolted[2]) > 0.9 || !(last.type === 'brace' || parts.length === 2 && Math.abs(dot(parts[0].frame.x, last.frame.x)) > 0.98))) { const R = norm(R0); return { R, U: Z, N: cross(R, Z) }; }
  const a = parts[0].frame.x, b = parts[1].frame.x;
  let N = bolted ? bolted : as === 'gusset' ? plates[0].frame.v : as === 'splice' ? parts[0].frame.u : norm(cross(a, b));
  if (!(len(N) > 0.5)) N = parts[0].frame.u;
  let U = Math.abs(N[2]) < 0.9 ? flat(Z, N) : flat(as === 'splice' ? parts[0].frame.v : away(parts[1]), N);
  if (Math.abs(N[2]) >= 0.9 && N[2] < 0) N = mul(N, -1);
  let R = cross(U, N);
  if (dot(away(as === 'splice' ? parts[1] : parts.find((p) => p.id === c.brace) || parts[1]), R) < -1e-6 && Math.abs(N[2]) < 0.9) { N = mul(N, -1); R = cross(U, N); }
  if (as === 'welded' && plates.length) {   // from the side the plate is on, which shows it
    const p = parts[1].frame, z = Math.max(0, Math.min(parts[1].length, dot(sub(o, p.o), p.x))), c = add(p.o, mul(p.x, z)), at = plates.map((q) => dot(sub(mul(add(q.start, q.end), 0.5), c), N)).reduce((s, v) => s + v, 0);
    if (at < -1) { N = mul(N, -1); R = cross(U, N); }
  }
  return { R, U, N };
}

const LIKE = 6;   // mm: bolts put in one by one, or read from another program's file, are seldom in the same place to the millimeter
/**
 * The kind of a joint of loose bolts: the same sections, plates and bolts, with the bolts as far from each other, from the members'
 * lines and from the plates, within LIKE (angles within 2°). A joint and its opposite hand are one kind.
 */
function alike(seen, c, o) {
  const id = JSON.stringify([c.parts.map((p) => [p.type, p.profileName]), c.plates.map((p) => [p.profileName, p.material].join()).sort(), c.bolts.map((b) => [b.d, b.length, b.grade].join()).sort()]);
  const sorted = (a) => a.sort((x, y) => x - y), ends = c.bolts.map((b) => add(b.head, mul(b.axis, b.grip / 2)));
  const nums = [...sorted(ends.flatMap((p, i) => ends.slice(i + 1).map((q) => len(sub(p, q))))),
    ...c.parts.flatMap((p) => { const q = sub(o, p.frame.o); return [Math.abs(dot(q, p.frame.u)), Math.abs(dot(q, p.frame.v) - (p.voff || 0)), deg(dot(p.frame.x, mostly(c.bolts))), deg(p.frame.x[2]), ...c.parts.map((r) => deg(dot(p.frame.x, r.frame.x)))]; }),
    ...sorted(c.plates.map((p) => len(sub(mul(add(p.start, p.end), 0.5), o)))), ...sorted(c.plates.map((p) => p.length))];
  const i = seen.findIndex((k) => k.id === id && k.nums.length === nums.length && k.nums.every((v, j) => Math.abs(v - nums[j]) <= LIKE));
  return 'bolted ' + (i >= 0 ? i : seen.push({ id, nums }) - 1);
}
const deg = (c) => Math.acos(Math.min(1, Math.abs(c))) * 180 / Math.PI * LIKE / 2;

/** The way most of the bolts point (either sense of a line counts the same). */
function mostly(bolts) {
  const by = [];
  for (const b of bolts) { const q = by.find((x) => Math.abs(dot(x.a, b.axis)) > 0.99); if (q) q.n++; else by.push({ a: norm(b.axis), n: 1 }); }
  return by.sort((p, q) => q.n - p.n)[0].a;
}

/** A round tube has no corners to put a window round: it is shown where the joint is, as the members are. */
const isBar = (p) => p.profile.kind === 'CHS';

/** The joints between assemblies made by welds put in by hand that no connection's detail shows: { type: 'welded', id, parts, plates, bolts: [], welds }. One where loose bolts join the same two goes to that joint (`welds`). */
const NEAR = 500;   // mm: farther apart, two welds are two joints
function weldedJoints(state, built, marks, bolted) {
  const shown = new Map(state.connections.map((c) => [c.id, looks(c)])), out = [], asm = (id) => marks.asmOf.get(id) || id;
  const barOf = (id) => isBar(built.byId.get(id)) || built.forms?.one.has(id);   // a baluster, a rail, a panel of a stringer made in one: itself, not the main part of its assembly, which may be far away
  for (const w of built.welds) {
    if (!w.hand || (w.conn && shown.get(w.conn)) || asm(w.between[0]) === asm(w.between[1])) continue;
    const key = w.between.map(asm).sort().join('|'), at = handTip(w), near = (c) => c.key === key && c.welds.some((q) => len(sub(handTip(q), at)) < NEAR);
    const old = bolted.find((c) => c.parts.map((p) => p.id).sort().join('|') === key && c.bolts.some((b) => len(sub(b.head, at)) < NEAR)) || out.find(near);
    if (old) { (old.welds ||= []).push(w); continue; }
    out.push({ type: 'welded', key, id: 'hand:' + w.hand, bolts: [], welds: [w], parts: w.between.map((id) => built.byId.get(barOf(id) ? id : asm(id))) });
  }
  for (const c of out) { const mains = new Set(c.parts.map((p) => p.id)); c.plates = [...new Set(c.welds.flatMap((w) => w.between))].filter((id) => !mains.has(id)).map((id) => built.byId.get(id)); c.parts.sort((a, b) => (b.type === 'column') - (a.type === 'column')); }
  return out;
}

const round = (v, t = 1) => Math.round(v / t) * t + 0;

export function fieldTypes(state, built, marks) {
  const by = new Map(), seen = [];
  const loose = looseJoints(built, marks), hand = built.handWelds ? weldedJoints(state, built, marks, loose) : [];
  for (const c of [...state.connections, ...loose, ...hand]) {
    const as = looks(c); if (!as) continue;
    let parts = c.parts || membersOf(c).map((id) => built.byId.get(id)), plates = c.plates || built.parts.filter((p) => p.conn === c.id || p.id === built.infos?.get(c.id)?.on);   // on: the plate of another connection it is bolted to
   
    const host = as === 'gusset' && parts[0]?.type === 'plate' && built.byId.get(parts[0].attachTo);   // on a gusset that is a part of its own: shown with what carries it
    if (host) { plates = [parts[0], ...plates]; parts = [host, parts[1]]; }
    // the doubler the connection's plates stand on
    if (c.params?.pad > 0 && isBeamEnd(c)) { const mine = plates.flatMap(worldCorners); plates = [...plates, ...built.parts.filter((p) => p.attachTo === c.column && p.profile.kind === 'PL' && p.conn !== c.id && Math.abs(p.profile.t - c.params.pad) < 0.1 && mine.some((w) => { const q = sub(w, p.frame.o), n = dot(q, p.frame.v), x = dot(q, p.frame.x), y = dot(q, p.frame.u); return Math.abs(Math.abs(n) - p.profile.t / 2) < 0.5 && x > -1 && x < p.length + 1 && Math.abs(y) < p.profile.b / 2 + 1; }))]; }
    const rods = c.type === 'ownfoot' && !!footGroup(state, built, c);   // its rods are on the anchor bolt plan
    const bolts = c.bolts || built.bolts.filter((b) => (b.conn === c.id || b.also === c.id) && !b.stitch && !(rods && b.kind === 'ANCHORBOLT'));
    if (as === 'bracing') { plates = plates.filter(nearJoint); if (!built.infos?.get(c.id)?.wp) continue; }   // the fillers farther along a double angle are on its own drawing
    const under = as === 'bracing' && c.layout === 'base' ? built.parts.filter((p) => p.id === built.infos.get(c.id).edges.base?.id) : [];   // the base plate the gusset stands on is another connection's
    const bare = !c.welds && !bolts.length && !plates.length ? built.welds.filter((w) => w.conn === c.id && w.tip) : [];   // two pieces welded to each other and nothing else
    if (parts.some((p) => !p) || (!bolts.length && !plates.length && !c.welds && !bare.length)) continue;
    // a weld between two assemblies is made on site
    const fieldWelds = c.welds || built.welds.filter((w) => w.conn === c.id && (w.field || new Set(w.between.map((id) => marks.asmOf.get(id))).size > 1));
    const shopWelds = as === 'moment' || as === 'beamplate' || seismicOf(c) ? built.welds.filter((w) => w.conn === c.id && !fieldWelds.includes(w) && !w.whereKey?.startsWith('stiff.')) : [];   // a moment connection hangs on them: they are shown with it
    if (!bolts.length && !fieldWelds.length && as !== 'turnbuckle') continue;
    const o = middle(bolts, plates, bare.length ? bare : c.welds), main = mainView(c, parts, plates, bolts, o, built.infos?.get(c.id)), { R, U, N } = main;
    const loc = (p) => { const q = sub(p, o); return [dot(q, R), dot(q, U), dot(q, N)]; };
    const key = c.type === 'bolted' ? alike(seen, c, o) : JSON.stringify([c.type + (c.extra?.own ? ' ' + c.extra.own : ''), ...under.map((p) => [p.profileName, ...worldCorners(p).map((q) => loc(q).map((v) => round(v, 2)).join()).sort()]), parts.map((p) => [p.profileName, ...[p.frame.x, p.frame.u].map((v) => [R, U, N].map((e) => round(Math.abs(dot(v, e)), 0.02))), loc(p.frame.o).map((v, i) => (Math.abs(dot(p.frame.x, [R, U, N][i])) > 0.02 ? 0 : round(v)))]),
      plates.map((p) => [p.profileName, p.material, ...(isBar(p) ? [p.start, p.end] : worldCorners(p)).map((q) => loc(q).map((v) => round(v, 2)).join()).sort()]),
      bolts.map((b) => [b.d, b.length, b.grade, ...loc(b.head).map((v) => round(v, 2))].join()).sort(), [...fieldWelds, ...shopWelds].map((w) => (w.kind === 'cjp' || w.kind === 'pjp' ? [w.kind, w.groove || 0] : w.size)), ...slotKey(c), ...(fieldWelds.concat(shopWelds).some((w) => w.hand) ? [fieldWelds.concat(shopWelds).filter((w) => w.hand).map((w) => [JSON.stringify(weldForm(w)), ...loc(handTip(w)).map((v) => round(v, 5))].join()).sort()] : [])]);
    const ab = parts.map((p) => marks.asmMark.get(marks.asmOf.get(p.id)) || marks.partMark.get(p.id) || ''), place = ab.join('|');
    if (!by.has(key)) by.set(key, { type: connKind(c), as, conn: c, count: 0, at: new Map(), spots: [], o, main, parts, plates, bolts, fieldWelds, shopWelds, loc, ...(under.length ? { under } : {}) });
    const g = by.get(key);
    g.count++; g.at.set(place, (g.at.get(place) || 0) + 1); g.spots.push(o);
  }
  const first = ['moment', 'flangeweld', 'beamplate', 'endplate', 'sheartab', 'clipangle', 'seat', 'purlin', 'splice', 'mitre', 'gusset'], order = [...first, ...kindTypes().filter((k) => !first.includes(k) && k !== 'bracing'), 'bolted', 'welded', 'bracing'];   // last: they are drawn larger, on sheets of their own
  return [...by.values()].sort((p, q) => order.indexOf(p.type) - order.indexOf(q.type) || q.count - p.count).map((g) => finish(g, built));
}

/** The far end of a flange's radius cut, on the beam's axis: the detail shows the whole cut (conn-seismic.js). A doubler, which can stand far past the joint, does not make the view larger. */
function cutEnd(conn, parts) { const b = seismicOf(conn) === 'rbs' && parts.find((p) => p.id === conn.beam), l = b?.protect?.[conn.end]; return l ? [toWorld(b.frame, conn.end === 'start' ? l : b.length - l, 0, 0, b.voff || 0)] : []; }

/** The windows of the two views and the solids to draw. */
function finish(g, built) {
  const { o, main, parts, plates, bolts, conn, as } = g;
  const info = as === 'bracing' ? built.infos.get(conn.id) : null, twins = info || as === 'joistseat' ? [...parts.map((p) => built.byId.get(p.id + TWIN)).filter(Boolean), ...(g.under || [])] : [];
  const solids = [...parts.map(partSolid), ...twins.map(partSolid), ...plates.map(partSolid), ...bolts.flatMap(boltSolids)];
  const joint = [...plates.filter((p) => !isBar(p) && !/\.db[12]$/.test(p.id)).flatMap(worldCorners), ...cutEnd(conn, parts), ...bolts.flatMap((b) => [b.head, add(b.head, mul(b.axis, b.length))]), ...g.fieldWelds.filter((w) => w.hand).flatMap((w) => w.path)], pts = [...joint];
  const deep = Math.max(...parts.map((p) => Math.max(p.profile.depth, p.profile.width)));
  // each member's section where the joint is, so its whole depth shows
  for (const p of [...parts, ...plates.filter(isBar)]) { const x = Math.max(0, Math.min(p.length, dot(sub(o, p.frame.o), p.frame.x))); const top = as === 'joistseat' && p.id === conn.support && p.profile.depth > 220 ? Math.sign(p.frame.v[2]) : 0; for (const u of [-1, 1]) for (const v of [-1, 1]) pts.push(toWorld(p.frame, x, u * p.profile.width / 2, v * p.profile.depth / 2 + (top && v !== top ? top * (p.profile.depth - 100) : 0), p.voff || 0)); }   // a deep beam under a joist: its top only
  if (info && len(sub(info.wp.world, o)) < 1500) pts.push(info.wp.world);
  const win = (v) => { const q = pts.map((p) => sub(p, o)), x = q.map((p) => dot(p, v.R)), y = q.map((p) => dot(p, v.U)), m = as === 'splice' ? 60 : as === 'bracing' ? Math.max(60, 0.15 * deep) : Math.max(60, 0.3 * deep); return [Math.min(...x) - m, Math.max(...x) + m, Math.min(...y) - m, Math.max(...y) + m]; };
  let side = null;
  const { R, U, N } = main;
  if (info) { const { near, ...s } = bracingViews(info).side; side = { ...s, near: near(o), cut: true }; }
  else if (as === 'endplate' || as === 'mitre') {
    // from the member, just outside the plate: the plate with its bolts, the member in section
    const out = Math.max(...bolts.flatMap((b) => [dot(sub(b.head, o), R), dot(sub(add(b.head, mul(b.axis, b.length)), o), R)]));
    if (as === 'endplate') side = { R: mul(N, -1), U, N: R, near: out + 25, cut: true };
  } else if (as === 'sheartab' || as === 'clipangle') side = { R, U: mul(N, -1), N: U, near: bolts.length ? Math.max(...bolts.map((b) => b.d)) : conn.params.boltD, cut: true };   // just over the middle of the bolts (a joint all welded has none)
  else if (as === 'welded' && plates.length) side = { R, U: mul(N, -1), N: U, near: 10, cut: true };   // just over the weld
  else if (as === 'splice' && kindHas(conn, 'plated')) {   // two end plates: along the pieces, just outside the plates
    const d = Math.abs(dot(parts[0].frame.x, R)) > 0.7 ? R : U, y = Math.abs(d[2]) > 0.7 ? mul(N, d === R ? -1 : 1) : d === R ? U : N, at = Math.max(...bolts.flatMap((b) => [dot(sub(b.head, o), d), dot(sub(add(b.head, mul(b.axis, b.length)), o), d)]));
    side = { R: cross(y, d), U: y, N: d, near: at + 25, cut: true };
  }
  else if (as === 'capplate') { const V = mul(parts[1].frame.v, Math.sign(parts[1].frame.v[2])), d = flat(R, V), mine = new Set([conn.column, conn.id + '.plate']); side = { R: d, U: cross(V, d), N: V, near: Infinity, cut: false, solids: solids.filter((s) => s.bolt || mine.has(s.part?.id)), behind: conn.id + '.plate' }; }   // from over the plate, the beam taken away: its bolts, and the column under it
  else if (as === 'joistseat') side = bolts.length ? { R, U: mul(N, -1), N: U, near: Math.max(...plates.map((p) => dot(sub(mul(add(p.start, p.end), 0.5), o), U) - p.profile.depth / 2 + p.profile.t + 1)), cut: true }   // from over the angles' flat legs: the bolts
    : { R: N, U, N: mul(R, -1), near: Math.max(...plates.flatMap(worldCorners).map((q) => -dot(sub(q, o), R))) + 5, cut: true };   // from the joist's end: an angle on each side of the chord
  else if (as === 'splice' || as === 'welded') side = { R, U: mul(N, -1), N: U, near: Infinity, cut: false };
  else if (as === 'bolted' || as === 'ownend' || as === 'ownfoot' || as === 'purlin' || as === 'moment' || as === 'beamplate') {
    const a = bolts.length ? mostly(bolts) : Z, along = (v) => Math.max(...bolts.flatMap((b) => [dot(sub(b.head, o), v), dot(sub(add(b.head, mul(b.axis, b.length)), o), v)]));
    if (Math.abs(dot(a, R)) > 0.7) side = { R: mul(N, -1), U, N: R, near: along(R) + 25, cut: true };
    else if (as === 'moment' || as === 'beamplate') {   // square to the flange plates, so that their dimensions are true at a sloped beam
      const V = parts.find((p) => p.id === (conn.beam || conn.a)).frame.v, d = flat(R, V);
      side = { R: d, U: cross(V, d), N: V, near: bolts.length ? along(V) + 25 : Infinity, cut: false };
      const c = V[2] < 0.9999 && parts.find((p) => p.id === conn.column);
      if (c) {   // seen at a slant the column would trail away under the plate: a slice of it over the joint says enough, with the plate on this side
        const z = Math.max(...joint.map((p) => p[2])) - Math.min(c.start[2], c.end[2]), o1 = add(c.frame.o, mul(c.frame.x, c.frame.x[2] > 0 ? z : c.length - z)), e1 = add(o1, c.frame.x);
        const here = (s) => (s.bolt ? dot(s.bolt.axis, V) < -0.9 : !s.plate || dot(s.part.frame.v, V) ** 2 > 0.98 && dot(sub(s.part.start, o), V) > 0);
        side.near = Infinity; side.solids = solids.filter(here).map((s) => (s.part === c ? partSolid({ ...c, start: o1, end: e1, length: 1, cuts: [], endCuts: null, frame: { ...c.frame, o: o1, len: 1 } }) : s));
      }
    } else if (Math.abs(dot(a, U)) > 0.7) side = { R, U: mul(N, -1), N: U, near: along(U) + 25, cut: false };
    else side = { R, U: mul(N, -1), N: U, near: Math.max(...bolts.map((b) => b.d)), cut: true };
  }
  // a beam on a column's web: the column's near flange would hide the joint, so it is cut away; where the bolts are all clear of the
  // flange it stays, and what is behind it is drawn with hidden lines
  const col = isBeamEnd(conn) ? built.byId.get(conn.column) : as === 'bolted' && parts.length > 1 && parts[0].type === 'column' ? parts[0] : null;
  const faced = as === 'bolted' && parts.every((p) => p.type !== 'brace') && Math.abs(dot(mostly(bolts), N)) > 0.9;   // whatever stands in front of the bolts
  const atWeb = col && Math.abs(dot(col.frame.u, R)) > 0.7, behind = atWeb && isBeamEnd(conn) && bolts.length && bolts.every((b) => dot(sub(b.head, col.frame.o), R) > col.profile.bf / 2 + b.d / 2) ? col.id : null;
  const inTube = info ? info.braces.filter((b) => b.mode === 'slot').map((b) => b.id) : as === 'gusset' && conn.params.tube === 1 ? [...plates, parts[1]].map((p) => p.id) : as === 'gusset' && slotsOf(parts[1]).some((c) => c.conn) ? parts[1].id : conn.extra?.own && parts[0] && plates.some((p) => Math.abs(dot(p.frame.v, N)) > 0.9 && dot(sub(p.frame.o, parts[0].frame.o), N) < -1) ? parts[0].id : null;   // of the user's own: a plate on the far side of the web   // the plate in a tube: where it goes on behind the gusset and in the tube; a gusset in the tube's slot: how far it goes in
  const front = !behind && (faced || atWeb) ? Math.max(...joint.map((p) => dot(sub(p, o), N))) + 10 : Infinity;
  return { ...g, solids, places: [...g.at].map(([k, n]) => { const [a, ...b] = k.split('|'); return { a, b: info ? b.join('–') : b[0], n }; }).sort((a, b) => b.n - a.n), main: { ...main, near: front, behind: inTube?.length ? inTube : behind || (seismicOf(conn) && as === 'moment' && plates.some((p) => p.id === conn.id + '.plate' && dot(sub(p.frame.o, parts.find((q) => q.id === conn.beam).frame.o), N) < 0) ? conn.beam : null), win: win(main) }, side: side && { ...side, win: win(side) } };
}
