/* SPDX-License-Identifier: Apache-2.0 */
/**
 * conn-own.js — joints made with a connection of the user's ("my connection", own-def.js), for the registry (conn-kinds.js). No DOM.
 *
 * Three kinds, because a kind says once and for all whether it holds a beam's end:
 *   ownend    { beam, end, column }      a beam's end at a column or at another beam's web
 *   ownpair   { a, aEnd, b, bEnd }       two pieces end to end
 *   ownfoot   { column, end }            the foot or the top of a column; with adds, something on the column (a bracket), so many mm from there, and more than one with other numbers
 * What is on the joint beside its members is in `extra`, since a build before file version 9 has none of it:
 *   own    the definition's id in state.ownConns            set    { key: number }: the numbers of it this joint has its own value for
 *   side   1 on the other side, 2 turned over (3: both)     adds   1: it only adds steel; the end stays free for a connection that holds it
 * The definitions come to the generator as ctx.owns (build.js). One that is not in the model: the joint stays, is not built, and says so.
 */
import { ownOf } from './own-carry.js';
import { defineKind, kindOfType } from './conn-kinds.js';
import { beamEnd, memberOf } from './connections.js';
import { makeOwn } from './own-make.js';
import { placeType } from './own-def.js';
import { freePlaces } from './own-places.js';
import { t } from './i18n.js';

export const OWN_TYPES = Object.freeze(['ownend', 'ownpair', 'ownfoot']);
export const isOwn = (c) => !!c && OWN_TYPES.includes(c.type);
export { ownOf };

function clean(raw) {
  const out = {};
  if (typeof raw.own === 'string' && /^d\d{1,16}$/.test(raw.own)) out.own = raw.own; else return null;
  if (raw.set && typeof raw.set === 'object' && !Array.isArray(raw.set)) {
    const set = {};
    for (const k of Object.keys(raw.set).slice(0, 60)) if (/^[a-z][a-z0-9_]{0,23}$/.test(k) && !/^m\d+$/.test(k) && typeof raw.set[k] === 'number' && Number.isFinite(raw.set[k]) && Math.abs(raw.set[k]) <= 20000) set[k] = Math.round(raw.set[k] * 1e4) / 1e4 + 0;
    if (Object.keys(set).length) out.set = set;
  }
  if ([1, 2, 3].includes(raw.side)) out.side = raw.side;
  if (raw.adds === 1) out.adds = 1;
  return out;
}
function build(c, ctx) {
  const own = ctx.owns?.get(c.extra?.own);
  if (!own) return { problems: [t('own.err.gone', { id: c.extra?.own || '?' })] };
  if (placeType(own.place) !== c.type) return { problems: [t('own.err.place', { name: own.name })] };
  return makeOwn(c, own, ctx);
}
/** The other places like this joint's where nothing is yet, for "apply to similar". */
const similar = (state, c) => { const own = ownOf(state, c); return own ? freePlaces(state, own, { like: c }).map((j) => ({ type: c.type, ...kindOfType(c.type).place(j) })) : []; };
const id = (c) => c.extra?.own || '';
/** The bit of `side` a mirror turns: y, or z when the image has its depth the other way. */
function mirrored(c, { moved, image }, who, upright) {
  if (!moved.has(who)) return null;
  const M = upright ? image(who) : null, bit = M && Math.abs(M[0][0]) > 0.5 && M[0][0] < 0 ? 2 : 1, { side = 0, ...rest } = c.extra || {}, now = side ^ bit;
  return c.extra ? { extra: { ...rest, ...(now ? { side: now } : {}) } } : null;
}
const SHARED = {
  defaults: Object.freeze({}), extra: { clean, like: (x) => x, template: () => null }, build, similar, byOwn: true, weldLines: () => 99,
  texts: { undo: 'own.undo.similar', none: 'own.similar.none', added: 'own.similar.added' },
};
beamEnd('ownend', {
  ...SHARED, analysis: 'pinned', drawnAs: 'ownend',
  takes: (c) => [c.extra?.adds ? 'own:' + id(c) + ':' + c.beam + ':' + c.end : 'end:' + c.beam + ':' + c.end], fits: (c, member) => !!member(c.beam) && !!member(c.column) && c.beam !== c.column, wrong: (c) => c.beam === c.column,
  free: () => [], turns: true, mirrored: (c, x) => mirrored(c, x, c.beam, false),
});
defineKind('ownpair', {
  ...SHARED, ids: ['a', 'b'], members: (c) => [c.a, c.b], endKeys: { a: 'aEnd', b: 'bEnd' }, turns: true, joins: true, drawnAs: 'splice',
  takes: (c) => ['own:' + id(c) + ':' + [c.a + ':' + c.aEnd, c.b + ':' + c.bEnd].sort().join('|')],
  carried: (state, c) => { const A = memberOf(state, c.a), B = memberOf(state, c.b); return !A || !B ? [] : Math.min(A.start[2], A.end[2]) > Math.min(B.start[2], B.end[2]) + 1 ? [[A.id, B.id]] : [[B.id, A.id]]; },
  rows: (c) => [['app.k.piece-a', { member: c.a }], ['app.k.piece-b', { member: c.b }]], mirrored: (c, x) => mirrored(c, x, c.a, true),
});
defineKind('ownfoot', {
  ...SHARED, ids: ['column'], members: (c) => [c.column], endKeys: { column: 'end' }, turns: true, closes: true, fits: (c, member) => !!member(c.column),
  takes: (c) => ['own:' + id(c) + ':' + c.column + ':' + c.end + (c.extra?.adds && c.extra.set ? ':' + JSON.stringify(Object.entries(c.extra.set).sort()) : '')], rows: (c) => [['app.k.column', { member: c.column }], ['app.k.end', { end: c.end }]], mirrored: (c, x) => mirrored(c, x, c.column, true),
});
