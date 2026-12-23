/* SPDX-License-Identifier: Apache-2.0 */
/**
 * own-trial.js — a connection of the user's tried at a joint while it is being edited, on members of the model or on made-up ones. No DOM. Millimeters.
 * Nothing of the model is changed: what is built is a small copy with the joint's members only, by the same code as the model (build.js).
 *
 *   baseOf(state, conn)            { state, conn }: the members of the joint `conn` ({ type, members and ends, extra }) and that joint alone
 *   sampleBase(state, own, profiles?)      made-up members for it: of the sections it was made on (own.made) when the model has them. { state, conn } or null
 *   withSizes(base, own, { role: section }, face?)     the same joint with other sections
 *   tryAt(base, own)               { ok, why?: it cannot be made here, or cannot be kept as a connection at all, says: [warnings], built, id, J, names: Map(name → value here), planes: { x: [name], y, z }, value(v) → number | null,
 *                                  sol: what own-solve.js worked out, or null, spot(plane) → where that plane is, or null }
 *   placesFor(state, own, ids?)    [{ place, where: 'free' | 'taken' | 'other', why }]: every place of its sort, or those at members `ids`
 *   saysAt(state, own, places, side?)      what would be said at each of them once it is there
 *   titleOf(own)                   'W12x26 at W10x49, flange': what it was made on, '' when that is not known
 */
import { build } from './build.js';
import { getProfile } from './profiles.js';
import { ROLES, placeType, cleanOwn } from './own-def.js';
import { numbers, sizesOf } from './own-num.js';
import { solveOwn } from './own-solve.js';
import { ownFault } from './own-state.js';
import { jointFrame, memberPlanes } from './own-frame.js';
import { draftsOf } from './own-drafts.js';
import { allPlaces, freePlaces, whyNot } from './own-places.js';
import { t } from './i18n.js';

const MEMBER = { beam: 'beam', support: 'column', a: 'a', b: 'b', column: 'column' };
export const memberIds = (own, c) => Object.fromEntries(ROLES[own.place].map((r) => [r, c[MEMBER[r]]]));
export function baseOf(state, conn) {
  const ids = new Set([conn.beam, conn.column, conn.a, conn.b].filter(Boolean)), c = { params: {}, ...structuredClone(conn), id: 'j1' }; delete c.id;
  return { state: { ...state, members: state.members.filter((m) => ids.has(m.id)).map((m) => { const { attach, weld, gen, locked, ...x } = structuredClone(m); return x; }), connections: [{ id: 'j1', ...c }], footings: [], stairs: [], bolts: [], welds: [], pictures: [], ownConns: [], rc: undefined, keptMarks: undefined }, conn: 'j1' };
}
const USUAL = { beam: ['W12X26', 'IPE300', 'HEA200'], support: ['W10X49', 'HEB200', 'W12X26'], column: ['W10X49', 'HEB200'], a: ['W12X26', 'IPE300'], b: ['W12X26', 'IPE300'] };
export function sampleBase(state, own, profiles = {}) {
  const name = (r) => [profiles[r], own.made?.[r], ...USUAL[r]].find((n) => n && getProfile(n, state.profiles)); if (ROLES[own.place].some((r) => !name(r))) return null;
  const m = (id, type, r, start, end, position, rotation = 0) => ({ id, type, profile: name(r), material: 'A992', start, end, rotation, position, name: '', phase: state.phases?.[0]?.n || 1, holes: [], cuts: [] });
  const made = (members, conn) => baseOf({ ...state, members }, { type: placeType(own.place), ...conn, extra: { own: 'd1' } }), up = 1500;
  if (own.place === 'column') {
    const bases = [[1, 0], [0, 1]].map((d) => made([m('m1', 'beam', 'beam', [0, 0, up], [d[0] * 2500, d[1] * 2500, up], 'middle'), m('m2', 'column', 'support', [0, 0, 0], [0, 0, 3000], 'middle')], { beam: 'm1', end: 'start', column: 'm2' }));
    return bases.find((b) => !jointFrame(own.place, b.state.connections[0], draftsOf(b.state), own).error) || bases[0];
  }
  if (own.place === 'girder') return made([m('m1', 'beam', 'beam', [0, 0, up], [2500, 0, up], 'top'), m('m2', 'beam', 'support', [0, -1500, up], [0, 1500, up], 'top')], { beam: 'm1', end: 'start', column: 'm2' });
  if (own.place === 'pair') return made([m('m1', 'beam', 'a', [0, 0, up], [2500, 0, up], 'middle'), m('m2', 'beam', 'b', [-2500, 0, up], [0, 0, up], 'middle')], { a: 'm1', aEnd: 'start', b: 'm2', bEnd: 'end' });
  const high = own.adds ? Math.max(0, ...own.nums.map((n) => (typeof n.v === 'number' ? n.v : 0))) : 0;   // a bracket so high up
  return made([m('m1', 'column', 'column', [0, 0, 0], [0, 0, 3000 + high], 'middle')], { column: 'm1', end: own.place === 'foot' ? 'start' : 'end' });
}
export function withSizes(base, own, sizes) {
  const ids = memberIds(own, base.state.connections[0]), by = new Map(Object.entries(sizes).filter(([, n]) => n && getProfile(n, base.state.profiles)).map(([r, n]) => [ids[r], n]));
  return by.size ? { ...base, state: { ...base.state, members: base.state.members.map((m) => (by.has(m.id) ? { ...m, profile: getProfile(by.get(m.id), base.state.profiles).name } : m)) } } : base;
}

export function tryAt(base, own) {
  const c = structuredClone(base.state.connections[0]); c.extra = { ...c.extra, own: 'd1', ...(own.adds ? { adds: 1 } : {}) }; if (!own.adds) delete c.extra.adds; if (c.extra.set) { const has = new Set(own.nums.map((n) => n.key)); c.extra.set = Object.fromEntries(Object.entries(c.extra.set).filter(([k]) => has.has(k))); }
  c.type = placeType(own.place);
  const state = { ...base.state, connections: [c], ownConns: [{ ...own, id: 'd1' }] }, built = build(state), bad = built.problems.filter((p) => p.ref === c.id), hard = bad.find((p) => p.hard), fault = cleanOwn({ ...own, name: own.name || 'x' }).error, ok = built.infos.has(c.id) && !hard && !fault;
  const parts = draftsOf(state), J = jointFrame(own.place, c, parts, own), out = { ok, why: (fault && ownFault(fault, own)) || hard?.text || (ok ? '' : bad[0]?.text || t('own.try.none')), says: bad.filter((p) => p !== hard).map((p) => p.text), built, state, id: c.id, J: J.error ? null : J, names: new Map(), planes: { x: ['joint.x'], y: [], z: [] }, value: () => null };
  if (J.error) return { ...out, sol: null, spot: () => null };
  const S = solveOwn(own, J, c.extra.set || {}, state.profiles || []); out.sol = S.error ? null : S;
  out.spot = (plane) => { try { return out.sol ? out.sol.plane([plane, 0], '') : null; } catch { return null; } };   // a face that is not there has no place
  const sizes = Object.entries(J.roles).flatMap(([r, P]) => sizesOf(r, P)), N = numbers(own.nums, c.extra.set || {}, sizes);
  out.names = N.error ? new Map(sizes) : N.names;
  out.value = (v) => { if (typeof v === 'number') return v; if (N.error) return null; try { return N.get(v); } catch { return null; } };
  for (const r of ROLES[own.place]) { const P = memberPlanes(J.roles[r], J), tilted = J.tan && r === 'beam'; for (const a of ['x', 'y', 'z']) for (const k of Object.keys(P[a]).sort((p, q) => P[a][p] - P[a][q])) if (!(tilted && a === 'z' && k !== 'm')) out.planes[a].push(r + '.' + a + k); if (tilted && !out.planes.z.includes('beam.zm')) out.planes.z.push('beam.zm'); }
  return out;
}

/**
 * What would be said of `own` at each of `places`, side as in conn-own.js: Map(JSON of the place → { says, mixed: things of it are in the same space }). All of them are
 * put in a copy with the members they touch only, built once by the same code as the model. A place where it cannot be made is told by whyNot.
 */
export function saysAt(state, own, places, side = 0) {
  const ids = new Set(places.flatMap((p) => [p.beam, p.a, p.b, p.column].filter(Boolean))), rows = places.map((p, i) => ({ id: 'j' + (i + 1), type: placeType(own.place), params: {}, ...structuredClone(p), extra: { own: own.id, ...(side ? { side } : {}), ...(own.adds ? { adds: 1 } : {}) } }));
  const members = state.members.filter((m) => ids.has(m.id)).map((m) => { const { attach, weld, gen, locked, ...x } = m; return x; }), built = build({ ...state, members, connections: rows, footings: [], stairs: [], bolts: [], welds: [], pictures: [], ownConns: [own], rc: undefined, keptMarks: undefined }), out = new Map();
  places.forEach((p, i) => { const id = rows[i].id; out.set(JSON.stringify(p), { says: [...new Set(built.problems.filter((q) => q.ref === id).map((q) => q.text))], mixed: !!built.infos.get(id)?.mixed }); });
  return out;
}

/** Those of a sort that has a face carry it, so the face it was not made for is told apart from a place that is taken. */
export function placesFor(state, own, ids = null) {
  const key = (j) => [j.beam, j.a, j.b, j.column, j.end, j.aEnd].join(), free = new Set(freePlaces(state, own, { ids }).map(key));
  return allPlaces(state, own.place, ids).map(({ face, ...place }) => {
    if (own.place === 'column' && face !== own.face) return { place, where: 'other', why: whyNot(state, { ...own, id: null }, place) };
    if (!free.has(key(place))) return { place, where: 'taken', why: whyNot(state, own, place) || t(own.place === 'foot' || own.place === 'top' || own.place === 'pair' ? 'own.why.held' : 'own.why.taken') };
    return { place, where: 'free', why: whyNot(state, own, place) };
  });
}
export function titleOf(own) {
  const l = ROLES[own.place].map((r) => own.made?.[r]).filter(Boolean); if (!l.length) return '';
  return t(own.place === 'pair' ? 'own.made.pair' : l.length > 1 ? 'own.made.at' : 'own.made.one', { a: l[0], b: l[1] || '' }) + (own.face ? ', ' + t('own.face.' + own.face) : '');
}
