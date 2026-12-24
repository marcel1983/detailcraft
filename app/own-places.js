/* SPDX-License-Identifier: Apache-2.0 */
/**
 * own-places.js — where a connection of the user's can go. No DOM. Millimeters.
 *
 *   freePlaces(state, own, { ids, like }) → [{ beam, end, column } | { a, aEnd, b, bEnd } | { column, end }]
 *     the places of its sort where nothing is in the way of it, at the face (flange or web) it was made for. ids: only at these members (or, for a pair, between them). like: only those with the
 *     sections of joint `like`, met in the same way
 *   whyNot(state, own, place)            null, or the reason it does not go there, in words: what the generator says, or that the place has a connection
 *   triedAt(state, own, place, extra)    the generator's answer for a joint that is not in the model yet
 */
import { seenAt } from './curve-shape.js';
import { findJoints, findGirderJoints, findSplices, isVertical } from './connections.js';
import { takenBeamEnds, kindAsk } from './conn-kinds.js';
import { draftsOf } from './own-drafts.js';
import { jointFrame } from './own-frame.js';
import { makeOwn } from './own-make.js';
import { placeType } from './own-def.js';
import { t } from './i18n.js';

const placeKey = (j) => (j.a ? [j.a + ':' + j.aEnd, j.b + ':' + j.bEnd].sort().join('|') : (j.beam || j.column) + ':' + j.end + (j.beam ? ':' + j.column : ''));
/** The places of a sort, taken or not. */
export function allPlaces(state, place, ids = null) {
  const has = (id) => !ids || ids.includes(id);
  if (place === 'column') return findJoints(state).filter((j) => has(j.beam) || (ids && ids.includes(j.column))).map(({ beam, end, column, face }) => ({ beam, end, column, face }));
  if (place === 'girder') return findGirderJoints(state).filter((j) => has(j.beam) || (ids && ids.includes(j.column))).map(({ beam, end, column }) => ({ beam, end, column }));
  if (place === 'pair') { const seen = new Set(); return findSplices(state).filter((j) => (!ids || (ids.length > 1 ? ids.includes(j.a) && ids.includes(j.b) : ids.includes(j.a) || ids.includes(j.b))) && !seen.has(placeKey(j)) && seen.add(placeKey(j))).map(({ a, aEnd, b, bEnd }) => ({ a, aEnd, b, bEnd })); }
  return state.members.filter((m) => m.type === 'column' && isVertical(seenAt(m, m.start[2] <= m.end[2] ? 'start' : 'end')) && has(m.id)).map((m) => ({ column: m.id, end: (m.start[2] <= m.end[2]) === (place === 'foot') ? 'start' : 'end' }));
}
const taking = (state, own, j) => {
  const c = { type: placeType(own.place), params: {}, ...j, extra: { own: own.id, ...(own.adds ? { adds: 1 } : {}) } }, mine = kindAsk(c, 'takes', c) || [], taken = new Set(state.connections.flatMap((x) => kindAsk(x, 'takes', x) || []));
  return mine.some((k) => taken.has(k));
};
/** A column's foot or top and two pieces end to end that have a connection already are not free either; one chosen by hand there is not refused: a connection of the user's may add to it. */
const held = (state, own) => {
  const end = own.place === 'foot' || own.place === 'top', at = new Set(state.connections.flatMap((c) => (end ? (c.type === 'ownfoot' && !c.extra?.adds ? [placeKey(c)] : c.type === 'baseplate' && own.place === 'foot' ? ['foot:' + c.column] : []) : own.place === 'pair' && c.a && c.b ? [placeKey(c)] : [])));
  if (end && own.adds) return () => false;
  return (j) => at.has(placeKey(j)) || (own.place === 'foot' && at.has('foot:' + j.column)) || (own.place === 'column' && j.face !== own.face);
};
export function freePlaces(state, own, { ids = null, like = null } = {}) {
  const by = new Map(state.members.map((m) => [m.id, m])), prof = (id) => by.get(id)?.profile.toUpperCase(), key = (j) => (j.a ? [prof(j.a), prof(j.b)].sort().join('|') : prof(j.beam) + '|' + prof(j.column)), want = like && key(like), at = like && placeKey(like);
  const taken = own.adds || own.place === 'pair' || own.place === 'foot' || own.place === 'top' ? null : takenBeamEnds(state.connections), parts = like ? draftsOf(state) : null;
  const flat = (j) => { const F = jointFrame(own.place, j, parts, { ...own, face: null, slope: 30 }); return F.error ? null : [F.face, Math.round((F.tan || 0) * 1000)].join(); }, same = like && flat(like);
  const no = held(state, own);
  return allPlaces(state, own.place, ids).filter((j) => !no(j) && (!like || (placeKey(j) !== at && key(j) === want && flat(j) === same)) && !(taken && taken.has(j.beam + ':' + j.end)) && !taking(state, own, j)).map(({ face, ...j }) => j);
}
export function triedAt(state, own, place, extra = {}) {
  return makeOwn({ id: 'j0', type: placeType(own.place), params: {}, ...place, extra: { own: own.id, ...extra } }, own, { parts: draftsOf(state), conns: state.connections, profiles: state.profiles });
}
export function whyNot(state, own, place) {
  if (own.id && taking(state, own, place)) return t(own.adds || !place.beam ? 'own.why.there' : 'own.why.taken');
  const r = triedAt(state, own, place); return r.plates ? null : r.problems[0];
}
