/* SPDX-License-Identifier: Apache-2.0 */
/**
 * own-read.js — measures a joint that is in the model, made of pieces put in by hand or by a connection, in the joint's own axes (own-frame.js), so that
 * own-propose.js can make a connection of the user's of it. No DOM. Millimeters. Nothing is changed and nothing is left out in silence: what a
 * connection of the user's cannot hold is refused in words.
 *
 *   readJoint(state, built, { pieces: [member ids], bolts?: [loose bolt ids], members?: [ids] }) → reading or { error: sentence }
 *     bolts: absent, the loose bolts that go through a hole of the pieces. members: the members that meet there; absent, those the pieces are welded or bolted to
 *   readConnection(state, built, id)    → the same, of a joint a connection made
 *   sortMarked(state, ids) → { pieces, members }     what is a piece of the joint and what a member of it, among marked members
 *
 *   reading = { place, face, slope, adds? (a bracket on a column, away from its end), conn (its members and ends), J, state (with the beam's line drawn out to its support), roles: { role: member id }, ends: { role: x },
 *     pieces: [{ id, key, name, on, steel, thick, long, box, pts?, inner?, profile? }], groups: [{ axis, dir, d, grade, length, shop?, rod?, open?, through, spots }],
 *     welds: [{ on, kind, size, both?, all?, field?, groove?, along? | around? | line (points) | long }], copes: [{ side, x, z }],
 *     from: { pieces, bolts, holes: [{ member, id }], welds, cuts: [{ member, id }], move: [{ member, end, point }], conn? } }   what the new joint takes the place of
 */
import { add, sub, mul, dot, cross, norm, toWorld, len } from './geom.js';
import { outlineOf, loopBox } from './plate.js';
import { holeSpot } from './profiles.js';
import { isVertical, findSplices } from './connections.js';
import { seams, ownerOf } from './hand-welds.js';
import { contactOf, meet } from './own-contact.js';
import { jointFrame, local, wayOf } from './own-frame.js';
import { draftsOf } from './own-drafts.js';
import { ROLES, OWN_MOST, placeType } from './own-def.js';
import { t } from './i18n.js';

const AX = ['x', 'y', 'z'], SQ = 0.99995, REACH = 600, LINE = 1, r3 = (v) => Math.round(v * 1000) / 1000 + 0;
class No extends Error {}
const no = (key, fills = {}) => { throw new No(t('own.read.' + key, fills)); };
const catching = (fn) => { try { return fn(); } catch (e) { if (e instanceof No) return { error: e.message }; throw e; } };
const called = (p) => (p.name || p.role || '') + ' ' + p.profileName;

export function sortMarked(state, ids) {
  const by = new Map(state.members.map((m) => [m.id, m])), list = [...new Set(ids)].map((id) => by.get(id)).filter(Boolean), L = (m) => len(sub(m.end, m.start));
  const piece = (m) => m.type === 'plate' || !!m.attach || (m.type !== 'column' && L(m) <= 1000 && list.some((o) => o !== m && L(o) > L(m)));
  return { pieces: list.filter(piece).map((m) => m.id), members: list.filter((m) => !piece(m)).map((m) => m.id) };
}

/** The places the members `ids` make between them, a beam that stops short of its support's line included; made: a connection already holds them: [{ place, conn, move }]. */
function placesOf(state, ids, made = false) {
  const ms = state.members.filter((m) => ids.has(m.id)), out = [], drafts = draftsOf(state, ids), at = (m, e) => m[e], other = (e) => (e === 'start' ? 'end' : 'start');
  for (const b of ms) if (b.type === 'beam' || b.type === 'brace') for (const end of ['start', 'end']) for (const s of ms) {
    if (s === b || !drafts.has(b.id) || !drafts.has(s.id)) continue;
    const E = at(b, end), dir = norm(sub(at(b, other(end)), E)), f = drafts.get(s.id).frame, flat = [dir[0], dir[1], 0], h = dot(flat, flat); if (h < 0.25) continue;
    let T;
    if (s.type === 'column' && isVertical(s)) { T = dot(sub(E, s.start), flat) / h; const N = sub(E, mul(dir, T)), z = [s.start[2], s.end[2]].sort((p, q) => p - q); if (Math.hypot(N[0] - s.start[0], N[1] - s.start[1]) > LINE || N[2] < z[0] - LINE || N[2] > z[1] + LINE) continue; }
    else if (s.type === 'beam') { const n = norm(cross([0, 0, 1], f.x)), c = dot(dir, n); if (Math.abs(c) < 0.5) continue; T = dot(sub(E, f.o), n) / c; const N = sub(E, mul(dir, T)), k = dot(sub(N, f.o), f.x); if (k < 0 || k > f.len || Math.abs(N[2] - (f.o[2] + f.x[2] * k)) > 1500) continue; }
    else continue;
    if (T < -LINE || T > REACH) continue;
    const N = sub(E, mul(dir, T)).map(r3), place = s.type === 'column' ? 'column' : 'girder';
    out.push({ place, conn: { beam: b.id, end, column: s.id }, move: T > 0.001 ? [{ member: b.id, end, point: N }] : [], far: Math.abs(T) });
  }
  for (const j of findSplices(state, [...ids])) {   // lines that stop short of each other are drawn out to the middle of the gap, and the gap is the connection's
    const P = drafts.get(j.a)?.m[j.aEnd], Q = drafts.get(j.b)?.m[j.bEnd]; if (!P || !Q) continue; const N = mul(add(P, Q), 0.5).map(r3);
    out.push({ place: 'pair', conn: { a: j.a, aEnd: j.aEnd, b: j.b, bEnd: j.bEnd }, move: !made && j.gap > 0.1 ? [{ member: j.a, end: j.aEnd, point: N }, { member: j.b, end: j.bEnd, point: N }] : [], far: j.gap });
  }
  if (ids.size === 1) for (const m of ms) if (m.type === 'column' && isVertical(m)) for (const end of ['start', 'end']) out.push({ place: (m.start[2] <= m.end[2]) === (end === 'start') ? 'foot' : 'top', conn: { column: m.id, end }, move: [], far: 0 });
  return out;
}
const drawnOut = (state, move) => (move.length ? { ...state, members: state.members.map((m) => { const q = move.find((x) => x.member === m.id); return q ? { ...m, [q.end]: q.point } : m; }) } : state);

const holeLine = (p, h) => { const s = holeSpot(p.profile, h); return { at: toWorld(p.frame, h.x, s.u, s.v, p.voff || 0), way: s.axis === 'u' ? p.frame.u : p.frame.v, t: s.t }; };
const onLine = (p, q, z) => { const d = sub(p, q); return len(sub(d, mul(z, dot(d, z)))); };

export function readJoint(state, built, { pieces, bolts = null, members = null }) {
  return catching(() => {
    const parts = [...new Set(pieces)].map((id) => built.byId.get(id)).filter(Boolean); if (!parts.length && !bolts?.length) no('none');
    if (parts.length > OWN_MOST.pieces) no('many', { max: OWN_MOST.pieces });
    const mine = new Set(parts.map((p) => p.id)), loose = built.bolts.filter((b) => b.loose && (bolts ? bolts.includes(b.loose) : parts.some((p) => p.holes.some((h) => { const L = holeLine(p, h), z = b.axis; return Math.abs(dot(L.way, z)) > 0.98 && onLine(L.at, b.head, z) < (h.d + (h.slot?.run || 0)) / 2 && dot(sub(L.at, b.head), z) > -L.t - 3 && dot(sub(L.at, b.head), z) < b.length + L.t; }))));
    const met = new Set(members || []);
    if (!members?.length) {
      for (const p of parts) if (p.attachTo && !mine.has(p.attachTo)) met.add(p.attachTo);
      for (const p of built.parts) if (p.member && !mine.has(p.id) && p.holes.length && loose.some((b) => p.holes.some((h) => { const L = holeLine(p, h); return Math.abs(dot(L.way, b.axis)) > 0.98 && onLine(L.at, b.head, b.axis) < 1.5 && dot(sub(L.at, b.head), b.axis) > -3 && dot(sub(L.at, b.head), b.axis) < b.length + 3; }))) met.add(p.id);
      for (const w of state.welds || []) if (w.on.some((id) => mine.has(id))) for (const id of w.on) if (!mine.has(id) && built.byId.get(id)?.member) met.add(id);
    }
    const mid = (() => { const l = [...parts.map((p) => mul(add(p.start, p.end), 0.5)), ...loose.map((b) => b.head)]; return mul(l.reduce(add, [0, 0, 0]), 1 / l.length); })();
    const by = new Map(state.members.map((m) => [m.id, m])), found = placesOf(state, met).map((q) => { const id = q.conn.beam || q.conn.a || q.conn.column, end = q.conn.end || q.conn.aEnd, P = q.move[0]?.point || by.get(id)[end]; return { ...q, off: len(sub(mid, P)) }; }).filter((q) => q.off < 2500 || q.conn.column && !q.conn.beam).sort((a, b) => a.off - b.off);
    // a beam at its support says more than the same two members as anything else; two places as near as each other: the user says which
    const first = found[0]; if (!first) no('members');
    if (found[1] && found[1].off < first.off + 1 && !(first.conn.column && !first.conn.beam)) no('many-places', { n: found.filter((q) => q.off < first.off + 1).length });
    return measure(state, built, first, { parts, bolts: loose, hand: true });
  });
}

export function readConnection(state, built, id) {
  return catching(() => {
    const c = state.connections.find((x) => x.id === id); if (!c || !built.parts.some((p) => p.conn === id) && !built.bolts.some((b) => b.conn === id) && !built.welds.some((w) => w.conn === id)) no('gone');
    const ids = new Set([c.beam, c.column, c.a, c.b].filter(Boolean)), found = placesOf(state, ids, true).filter((q) => (c.beam ? q.conn.beam === c.beam && q.conn.end === c.end && q.conn.column === c.column : c.a ? q.place === 'pair' && q.conn.a === c.a && q.conn.aEnd === c.aEnd : c.column && (c.type === 'baseplate' ? q.place === 'foot' : q.conn.end === c.end)));
    if (!found[0] || c.brace || c.braces || c.girder || c.purlin) no('members');
    return measure(state, built, found[0], { parts: built.parts.filter((p) => p.conn === id), bolts: built.bolts.filter((b) => b.conn === id), conn: id });
  });
}

function measure(state, built, { place, conn, move }, { parts, bolts, conn: made = null, hand = false }) {
  const S = drawnOut(state, move), D = draftsOf(S), J = jointFrame(place, conn, D, { slope: 30 }); if (J.error) no('place', { why: t(J.error, { ...J.fills, name: t('own.this') }) });
  const roles = Object.fromEntries(ROLES[place].map((r) => [r, { beam: conn.beam, support: conn.column, a: conn.a, b: conn.b, column: conn.column }[r]])), roleOf = new Map(Object.entries(roles).map(([r, id]) => [id, r]));
  const from = { pieces: hand ? parts.map((p) => p.id) : [], bolts: hand ? bolts.map((b) => b.loose) : [], holes: [], welds: [], cuts: [], move, ...(made ? { conn: made } : {}) };
  const way = (d) => { const i = AX.findIndex((a) => Math.abs(dot(d, J.axes[a])) > SQ); return i < 0 ? null : (dot(d, J.axes[AX[i]]) > 0 ? '+' : '-') + AX[i]; };

  // where the members stop
  const ends = {};
  for (const [r, { P, end }] of Object.entries(J.mains)) {
    const part = built.byId.get(P.m.id); if (!part) no('members');
    if (part.endCuts?.[end]) no('cut', { part: called(part) });
    const E = end === 'start' ? part.start : part.end, w = part.profile.width / 2, h = part.profile.depth / 2, xs = (J.tan ? [[-1, -1], [1, -1], [1, 1], [-1, 1]] : [[0, 0]]).map(([i, j]) => local(J, add(E, add(mul(part.frame.u, i * w), mul(part.frame.v, j * h + part.voff))))[0]);
    ends[r] = r3(r === 'b' ? Math.max(...xs) : Math.min(...xs));
  }
  // the pieces, what they are welded to first
  const left = [...parts], order = [], ids = new Set(), held = carriers(parts, [...roleOf.keys()].map((id) => built.byId.get(id)).filter(Boolean));
  for (let n = -1; left.length && n !== left.length;) { n = left.length; for (const p of [...left]) if (!held.get(p.id) || roleOf.has(held.get(p.id)) || ids.has(held.get(p.id))) { order.push(p); ids.add(p.id); left.splice(left.indexOf(p), 1); } }
  if (left.length) no('on', { part: called(left[0]) });
  if (order.length > OWN_MOST.pieces) no('many', { max: OWN_MOST.pieces });
  const apart = (p) => { let k = held.get(p.id); while (k && !roleOf.has(k)) k = held.get(k); return k ? 0 : 1; }; order.sort((a, b) => apart(a) - apart(b));   // what is on a member first, then the loose ones, each before what it carries
  const keyOf = new Map(order.map((p, i) => [p.id, 'p' + (i + 1)])), who = (id) => roleOf.get(id) || keyOf.get(id);
  let nPlate = 0, nPiece = 0;
  const pieces = order.map((p) => {
    if (p.curve || p.bends || p.shell) no('bent', { part: called(p) });
    if (p.pair) no('double', { part: called(p) });
    if (p.preps?.length) no('preps', { part: called(p) });
    if (p.endCuts || p.cuts.length) no('cut', { part: called(p) });
    const f = p.frame, thick = way(f.v), plate = p.profile.kind === 'PL', edge = plate && p.outline && thick && !way(f.x) ? edgeWay(p, J) : null, long = edge ? '+' + edge : way(f.x); if (!long || !thick) no('turned', { part: called(p) });
    const la = long[1], ta = thick[1], wa = AX.find((a) => a !== la && a !== ta), s = local(J, add(p.start, mul(f.v, p.voff || 0))), at = (a) => s[AX.indexOf(a)], sl = long[0] === '+' ? 1 : -1, su = Math.sign(dot(f.u, J.axes[wa]));
    const o = plate ? outlineOf(p) : null, b = plate ? loopBox(o.pts) : null, T = plate ? p.profile.t : p.profile.depth, w = plate ? [b.y0, b.y1] : [-p.profile.width / 2, p.profile.width / 2], l = plate ? [b.x0, b.x1] : [0, p.length], put = (lo, hi, sg, base) => [base + sg * lo, base + sg * hi].sort((x, y) => x - y).map(r3);
    const box = { [la]: put(l[0], l[1], sl, at(la)), [wa]: put(w[0], w[1], su, at(wa)), [ta]: [r3(at(ta) - T / 2), r3(at(ta) + T / 2)] }, map = edge ? (loop) => inJoint(p, J, loop, la, wa) : (loop) => loop.map((q) => [r3(at(la) + sl * q[0]), r3(at(wa) + su * q[1]), ...(q[2] ? [q[2] * sl * su] : [])]);
    if (edge) { const b = loopBox(map(o.pts)); box[la] = [r3(b.x0), r3(b.x1)]; box[wa] = [r3(b.y0), r3(b.y1)]; }
    if (plate) nPlate++; else nPiece++;
    const m = p.member && state.members.find((x) => x.id === p.member), name = String((m?.name || (p.conn ? p.role : '')) || (plate ? t('own.name.piece', { n: nPlate }) : t('own.name.section', { profile: p.profileName, n: nPiece }))).slice(0, OWN_MOST.name);
    return { id: p.id, key: keyOf.get(p.id), name, on: held.get(p.id) ? who(held.get(p.id)) : undefined, steel: p.material, thick, long, box, ...(plate ? { ...(p.outline ? { pts: map(o.pts), ...(o.inner?.length ? { inner: o.inner.map(map) } : {}) } : {}) } : { profile: p.profileName }) };
  });

  // the holes by the line they are on, then the bolts on those lines
  const lines = [];
  const drilled = [...order, ...Object.values(roles).map((id) => built.byId.get(id)).filter(Boolean)];
  for (const p of drilled) for (const h of p.holes) {
    const role = roleOf.get(p.member), L = holeLine(p, h); if (role && made && h.conn !== made) continue; if (role && hand && h.conn) continue;
    if (h.cone) { if (role) continue; no('cut', { part: called(p) }); }
    const a = way(L.way); if (!a) { if (role) continue; no('turned', { part: called(p) }); }
    const q = local(J, L.at), i = AX.indexOf(a[1]), spot = AX.map((_, k) => (k === i ? 0 : q[k]));
    const w = role ? wallOf(p, h, J, a[1]) : p.profile.kind === 'PL' ? undefined : wallOf(p, h, J, a[1]), slot = h.slot ? slotWay(p, h, J) : null; if (h.slot && !slot) { if (role) continue; no('turned', { part: called(p) }); }
    let row = lines.find((x) => x.axis === a[1] && x.spot.every((v, k) => Math.abs(v - spot[k]) < 1)); if (!row) lines.push(row = { axis: a[1], spot, holes: [] });
    row.holes.push({ on: who(p.member && role ? p.member : p.id), at: q[i], t: L.t, d: h.d, ...(w !== undefined ? { wall: w } : {}), ...(slot ? { slot } : {}), ...(role && h.id ? { id: h.id, member: p.member } : {}) });
  }
  const spots = [], used = new Set();
  for (const b of bolts) {
    const a = way(b.axis); if (!a) no('bolt-turned');
    const q = local(J, b.head), i = AX.indexOf(a[1]), dir = a[0] === '+' ? 1 : -1, row = lines.filter((x) => x.axis === a[1]).map((x) => ({ x, off: Math.hypot(...x.spot.map((v, k) => (k === i ? 0 : v - q[k]))) })).sort((p, r) => p.off - r.off)[0];
    const reach = (h) => { const s = (h.at - q[i]) * dir; return s > -h.t / 2 - 3 && s < b.length + 3; }, through = row && row.off < 3 ? row.x.holes.filter(reach) : []; if (!through.length) no('bolt-lone');
    for (const h of through) used.add(h);
    const top = Math.max(...through.map((h) => h.at + h.t / 2)), low = Math.min(...through.map((h) => h.at - h.t / 2)), rod = b.kind === 'ANCHORBOLT';
    if (rod && (place !== 'foot' || a !== '-x')) no('bolt-turned');
    spots.push({ axis: a[1], dir, spot: row.x.spot, d: r3(b.d), grade: b.grade, ...(b.shop ? { shop: true } : {}), ...(rod ? { rod: { proj: r3(q[i] - top), embed: r3(b.length - q[i]) } } : { length: r3(b.length), ...(b.std && !b.typed ? { std: true } : {}) }), grip: r3(top - low), through });
  }
  for (const x of lines) { const rest = x.holes.filter((h) => !used.has(h) && (made || h.on[0] === 'p' && /\d/.test(h.on))); if (rest.length) { const all = x.holes.filter((h) => !used.has(h)); spots.push({ axis: x.axis, dir: 1, spot: x.spot, d: Math.max(...all.map((h) => h.d)), open: true, through: all }); for (const h of all) used.add(h); } }
  if (hand) for (const h of used) if (h.id) from.holes.push({ member: h.member, id: h.id });
  const by = new Map();
  for (const s of spots) {
    const through = [...new Map(s.through.sort((p, q) => p.at - q.at).map((h) => [h.on + (h.wall ?? ''), h])).values()], both = through.filter((h) => h.wall !== undefined && through.some((o) => o !== h && o.on === h.on));
    const th = through.filter((h) => !both.includes(h) || h.wall === 0).map((h) => ({ on: h.on, ...(both.includes(h) ? { wall: 2 } : h.wall !== undefined ? { wall: h.wall } : {}), d: r3(h.d), ...(h.slot ? { slot: h.slot } : {}) }));
    const key = JSON.stringify([s.axis, s.dir, s.d, s.grade, s.length, s.shop, s.rod, s.open, th]), g = by.get(key), [p, q] = AX.filter((a) => a !== s.axis).map((a) => r3(s.spot[AX.indexOf(a)]));
    if (g) g.spots.push([p, q]); else by.set(key, { axis: s.axis, dir: s.dir, d: s.d, ...(s.open ? { open: true } : { grade: s.grade || 'A325', ...(s.rod ? { rod: s.rod } : { length: s.length, grip: s.grip, ...(s.std ? { std: true } : {}) }), ...(s.shop ? { shop: true } : {}) }), through: th, spots: [[p, q]] });
  }

  // welds: the one a part has with what it is welded to, those put in by hand, and a connection's
  const welds = [], pathOf = (path) => { const l = path.filter((p, i) => !i || len(sub(p, path[i - 1])) > 0.01).map((p) => local(J, p).map(r3)); if (l.length > OWN_MOST.line) no('weld', { type: String(l.length) }); return l; };
  if (hand) {
    for (const p of order) { const m = state.members.find((x) => x.id === p.member); if (!m?.attach || !(m.weld > 0)) continue;
      const on = [held.get(p.id), p.id], c = contactOf(...on.map((id) => built.byId.get(id))), role = built.byId.get(on[0])?.profile.kind !== 'PL';   // a cap on a section, or a section on a plate: all round it, once
      welds.push({ on: (c?.how === 'round' && role && p.profile.kind === 'PL' ? [on[1], on[0]] : on).map(who), kind: 'fillet', size: r3(m.weld), ...(c?.how === 'round' ? { around: true } : { both: true, along: true }) }); }
    const ids = new Set(order.map((p) => p.id));
    for (const w of state.welds || []) {
      const pair = w.on.map(who), touches = w.on.some((id) => ids.has(id)) || (!order.length && pair.every(Boolean)); if (!touches) continue;
      if (pair.some((k) => !k)) { if (w.on.some((id) => !who(id) && !built.byId.get(id)?.conn && !roleOf.has(ownerOf(id)))) no('on', { part: w.on.find((id) => !who(id)) }); no('weld', { type: w.type }); }
      const at = built.handWelds?.get(w.id), rec = at?.weld; if (!rec || !['fillet', 'cjp', 'pjp'].includes(w.type) || w.len || w.pitch || w.sizeFar || w.sides === 'far' && w.type === 'fillet' && !at.far) no('weld', { type: t('hweld.type.' + w.type) });
      welds.push({ on: rec.between.map(who), kind: w.type, ...(rec.size ? { size: rec.size } : {}), ...(rec.both ? { both: true } : {}), ...(w.field ? { field: true } : {}), ...(w.allRound ? { all: true } : {}), ...(w.groove ? { groove: { ...w.groove } } : {}), line: pathOf(w.sides === 'far' && at.far ? at.far : at.near) });
      from.welds.push(w.id);
    }
  } else for (const w of built.welds.filter((x) => x.conn === made && !x.hand)) {
    const on = w.between.map(who); if (on.some((k) => !k)) no('on', { part: w.between.find((id) => !who(id)) });
    const [A, B] = w.between.map((id) => built.byId.get(id)), one = { on, kind: w.kind, ...(w.size !== undefined ? { size: r3(w.size || 0) } : w.kind === 'fillet' ? { size: 0 } : {}), ...(w.both ? { both: true } : {}), ...(w.field ? { field: true } : {}), ...(w.groove ? { groove: { ...w.groove } } : {}) };
    if (!['fillet', 'cjp', 'pjp'].includes(w.kind)) no('weld', { type: w.kind });
    const L = w.length / (w.both ? 2 : 1), seam = seams(A, B, { tol: 1 }).find((s) => !s.whole && Math.abs(s.length - L) < 0.5), turn = (P, Q) => P.profile.kind !== 'PL' && Math.abs(P.profile.perimeter - w.length) < 0.5 && Q;
    if (turn(B, A)) welds.push({ ...one, around: true }); else if (turn(A, B)) welds.push({ ...one, on: [on[1], on[0]], around: true, turned: true });
    else if (seam) welds.push({ ...one, ...(w.allRound ? { all: true } : {}), line: pathOf([seam.path[0], seam.path.at(-1)]) });
    else welds.push({ ...one, ...(w.allRound ? { all: true } : {}), long: r3(w.length) });
  }

  // copes of the beam
  const copes = [];
  if (J.mains.beam) {
    const { P, end } = J.mains.beam, part = built.byId.get(P.m.id), h = P.profile.depth / 2;
    for (const c of part.cuts.filter((q) => q.end === end)) {
      if (hand ? c.conn : !c.conn) continue;
      if (c.kind !== 'cope' || J.tan) no('cut', { part: called(part) });
      copes.push({ side: c.side, x: r3(ends.beam + c.length), z: r3(c.side === 'top' ? h - c.depth : c.depth - h) });
      if (hand && c.id) from.cuts.push({ member: P.m.id, id: c.id });
    }
  }
  const slope = J.tan ? Math.ceil(Math.atan(Math.abs(J.tan)) * 180 / Math.PI * 2) / 2 : 0;
  // on a column, away from its end: a bracket, whose height above the foot is a number. It leaves the foot (or the top) to its own connection
  const xs = [...pieces.map((p) => p.box.x[0]), ...[...by.values()].flatMap((g) => (g.axis === 'x' ? [] : g.spots.map((s) => s[0])))], adds = (place === 'foot' || place === 'top') && !!pieces.length && Math.min(...xs) > Math.max(1, ends.column + 1); if (adds) delete ends.column;
  return { place, ...(place === 'column' ? { face: J.face } : {}), ...(adds ? { adds: true } : {}), slope, conn, type: placeType(place), J, D, state: S, roles, ends, pieces, groups: [...by.values()], welds, copes, from };
}
/**
 * What each piece stands on, Map(piece id → id): what it is said to be welded to, unless it does not touch that. An assembly's pieces are all said to be on its
 * main member, whichever of them they stand on: there it is the one it touches the most, of those that are held already.
 */
function carriers(parts, members) {
  const out = new Map(parts.map((p) => [p.id, p.attachTo || null])), by = new Map([...members, ...parts].map((p) => [p.id, p])), wait = parts.filter((p) => { const on = by.get(p.attachTo); return on && !meet(on, p); }), most = (a, b) => { const c = contactOf(a, b); return c ? c.runs.reduce((s, r) => s + r.length, 0) : 0; };
  for (let again = wait.length > 0; again;) {
    again = false;
    for (const p of [...wait]) {
      const best = [...by.values()].filter((q) => q !== p && !wait.includes(q) && meet(q, p)).map((q) => ({ q, l: most(q, p) })).filter((x) => x.l > 0).sort((a, b) => b.l - a.l)[0]; if (!best) continue;
      out.set(p.id, best.q.id); wait.splice(wait.indexOf(p), 1); again = true;
    }
  }
  return out;
}
/** The axis of the joint the longest straight edge of a plate runs along, where the plate's own line runs along none: a triangle is kept along its slanted side. */
function edgeWay(p, J) {
  const l = p.outline.pts.map((q, i, a) => { const n = a[(i + 1) % a.length], d = [n[0] - q[0], n[1] - q[1]]; return { d: add(mul(p.frame.x, d[0]), mul(p.frame.u, d[1])), len: q[2] ? 0 : Math.hypot(...d) }; }).filter((e) => e.len > 5).sort((a, b) => b.len - a.len);
  for (const e of l) { const a = AX.find((k) => Math.abs(dot(e.d, J.axes[k])) > SQ * e.len); if (a) return a; }
  return null;
}
/** A loop of a plate's outline in two of the joint's axes. Turned over, its arcs turn the other way. */
function inJoint(p, J, loop, la, wa) {
  const at = (q) => local(J, toWorld(p.frame, q[0], q[1], 0, p.voff || 0)), turn = Math.sign(dot(p.frame.x, J.axes[la]) * dot(p.frame.u, J.axes[wa]) - dot(p.frame.x, J.axes[wa]) * dot(p.frame.u, J.axes[la]));
  return loop.map((q) => { const w = at(q); return [r3(w[AX.indexOf(la)]), r3(w[AX.indexOf(wa)]), ...(q[2] ? [q[2] * turn] : [])]; });
}
/** Of two walls or flanges, which one a hole is in, as own-def.js says it: 0 the lower along the axis, 1 the higher; undefined where there is only one, or where it goes through both. */
function wallOf(p, h, J, axis) {
  const k = p.profile.kind, w = wayOf(p, J, axis); if (!w) return undefined;
  if (h.face === 'web') return h.wall ? (h.wall * w.s > 0 ? 1 : 0) : undefined;
  if (h.face === 'plate' || k === 'T' || k === 'L') return undefined;
  return (h.face === 'top' ? 1 : -1) * w.s > 0 ? 1 : 0;
}
/** The way a slot runs, when it runs along one of the joint's axes. */
function slotWay(p, h, J) {
  const a = h.slot.a * Math.PI / 180, y = h.face === 'web' ? p.frame.v : p.frame.u, d = add(mul(p.frame.x, Math.cos(a)), mul(y, Math.sin(a))), k = AX.find((x) => Math.abs(dot(d, J.axes[x])) > 0.9999);
  return k ? { run: r3(h.slot.run), way: k } : null;
}
