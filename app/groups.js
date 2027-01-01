/* SPDX-License-Identifier: Apache-2.0 */
/**
 * groups.js — named groups: a selection of pieces saved in the project with a name. No DOM.
 *
 *   state.groups = [{ id: 'o<n>', name, of: [{ p: '<id of a piece>' }] }]   absent when there are none; file version 62 only when there are some.
 *
 * `p` is the piece's own id, one in the whole file, so what renumbers a file (compare, copies) needs no word about groups; what kind of piece it is comes from the list it is in
 * (kindsOf). A piece is a member, a footing, a stair, a concrete element, a bar placed by hand, a bar read from a file, a generic wall, a wall of block or brick or a surface of sheets. Connections, welds and bolts are of the pieces they join.
 * A group joins and welds nothing, and no mark, weight or sheet looks at it.
 *
 *   A piece is in one group at most; a group is never in another. A piece that goes takes its place in the group with it, and a group with no piece goes too: tidyGroups, called by
 *   Model.change for every edit, so that both are one undo step. In a live session a piece may go in one window while another puts it in a group: every reader here leaves out what is not
 *   there, and the next edit tidies it. Two groups with one name can come from there too; the commands refuse to make them.
 *
 *   createGroup, renameGroup, addToGroup, takeFromGroup, dissolveGroup   inside model.change(); each throws a plain message
 *   copyGroups(tx, groups, to, keep)    the groups of what was copied, each with a name of its own, which is the old one when that is free (its group was cut); to(id) → the copy's id; keep(id): called before each is made (clipboard.js)
 *   joinGroupOf(tx, from, ids)    what was cut off a piece goes into the group of that piece
 */
import { t } from './i18n.js';

export const MAX_GROUPS = 2000, MAX_GROUP_PIECES = 20000, GROUP_NAME = 60;
/** The kinds of the app's selection that a group can hold. */
export const PIECES = Object.freeze(['member', 'footing', 'stair', 'rc', 'rchand', 'rcbar', 'gwall', 'masonry', 'cover']);
const LISTS = [['member', (s) => s.members], ['footing', (s) => s.footings], ['stair', (s) => s.stairs], ['rc', (s) => s.rc?.elements], ['rchand', (s) => s.rc?.placed], ['rcbar', (s) => s.rc?.loose], ['gwall', (s) => s.genericWalls], ['masonry', (s) => s.masonry], ['cover', (s) => s.covers]];
const ID = /^[a-z]\d{1,16}$/, GROUP_ID = /^o\d{1,16}$/;
const number = (id) => Number(String(id).slice(1)) || 0;
const same = (a, b) => a.localeCompare(b, undefined, { sensitivity: 'accent' }) === 0;

export const usesGroups = (s) => !!s.groups?.length;
/** A name as it is kept: one line, no spaces around it, not too long. */
export const cleanGroupName = (v) => (typeof v === 'string' || typeof v === 'number' ? String(v).replace(/[\u0000-\u001f\u007f\s]+/g, ' ').trim().slice(0, GROUP_NAME).trim() : '');
/** One group as it may be kept, or null. */
export function cleanGroup(g) {
  if (!g || typeof g !== 'object' || !Array.isArray(g.of)) return null;
  const name = cleanGroupName(g.name), seen = new Set(), of = [];
  if (!name) return null;
  for (const x of g.of.slice(0, MAX_GROUP_PIECES)) { const p = x?.p; if (typeof p !== 'string' || !ID.test(p) || seen.has(p)) continue; seen.add(p); of.push({ p }); }
  return of.length ? { name, of } : null;
}
/** The groups of a file (untrusted). uid gives each its id; the pieces that are not there leave by tidyGroups. → { list, dropped } */
export function readGroups(j, uid) {
  const all = Array.isArray(j.groups) ? j.groups : [], list = [];
  let dropped = Math.max(0, all.length - MAX_GROUPS);
  for (const g of all.slice(0, MAX_GROUPS)) { const c = cleanGroup(g); if (c) list.push({ id: uid(GROUP_ID.test(g.id) ? g.id : '', 'o'), ...c }); else dropped++; }
  return { list, dropped };
}
export const groupIdOk = (id) => typeof id === 'string' && GROUP_ID.test(id);

/** Map: the id of every piece a group can hold → its kind. */
export function kindsOf(state) {
  const out = new Map();
  for (const [kind, of] of LISTS) for (const x of of(state) || []) out.set(x.id, kind);
  return out;
}
/** Of the pieces that two groups have, the older group (the lower number) keeps them, however the list is ordered. */
function owners(state, kinds) {
  const out = new Map();
  for (const g of [...(state.groups || [])].sort((a, b) => number(a.id) - number(b.id))) for (const { p } of g.of) if (kinds.has(p) && !out.has(p)) out.set(p, g.id);
  return out;
}
/** Takes out the pieces that are gone, a second place of one, and the groups left with nothing. → whether it changed anything */
export function tidyGroups(state) {
  if (!state.groups) return false;
  const own = owners(state, kindsOf(state)); let changed = false;
  const list = [];
  for (const g of state.groups) {
    const seen = new Set(), of = g.of.filter(({ p }) => own.get(p) === g.id && !seen.has(p) && seen.add(p));
    if (of.length !== g.of.length || !of.length) changed = true;
    if (of.length) list.push(of.length === g.of.length ? g : { ...g, of });
  }
  if (!list.length) { delete state.groups; return true; }
  if (changed) state.groups = list;
  return changed;
}

/** The groups as they are to be shown and used: [{ id, name, refs: [{ kind, id }] }], without what is not there; in the order of their names. */
export function groupsOf(state) {
  if (!usesGroups(state)) return [];
  const kinds = kindsOf(state), own = owners(state, kinds);
  return state.groups.map((g) => ({ id: g.id, name: g.name, refs: g.of.filter(({ p }) => own.get(p) === g.id).map(({ p }) => ({ kind: kinds.get(p), id: p })) }))
    .filter((g) => g.refs.length).sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' }) || number(a.id) - number(b.id));
}

const taken = (list, name, but = null) => list.some((g) => g.id !== but && same(g.name, name));
/** The name of a copy: the same one when it is free, else the next number after it: Frame → Frame 2, Frame 1 → Frame 2, or the first free after that. */
export function nextGroupName(list, name) {
  if (!taken(list, name)) return name;
  const m = /^(.*?)[ ]?(\d{1,6})$/.exec(name), at = m && m[1] ? m[1].trimEnd() : name, gap = m && m[1] && !/\s$/.test(name.slice(0, name.length - m[2].length)) ? '' : ' ';
  for (let n = m && m[1] ? Number(m[2]) + 1 : 2; ; n++) { const end = gap + n, next = at.slice(0, GROUP_NAME - end.length).trimEnd() + end; if (!taken(list, next)) return next; }
}
/** The name a group gets before anybody gave it one: Group 1, Group 2 … */
export function autoGroupName(list) { for (let n = 1; ; n++) { const name = t('grp.auto', { n }); if (!taken(list, name)) return name; } }

const fail = (key, vars) => new Error(t(key, vars));
const listOf = (s) => s.groups || [];
const find = (s, id) => { const g = listOf(s).find((x) => x.id === id); if (!g) throw fail('grp.err.gone'); return g; };
/** The ids of the pieces among the refs, once each. */
function piecesIn(s, refs) {
  const kinds = kindsOf(s), out = new Set();
  for (const r of refs) if (r && kinds.get(r.id) === r.kind) out.add(r.id);
  if (!out.size) throw fail('grp.err.empty');
  if (out.size > MAX_GROUP_PIECES) throw fail('grp.err.pieces', { n: MAX_GROUP_PIECES });
  return out;
}
/** Takes ids out of every group but one. → how many were in another */
function takeOut(s, ids, but = null) {
  const own = usesGroups(s) ? owners(s, kindsOf(s)) : new Map(); let n = 0;
  for (const id of ids) if (own.has(id) && own.get(id) !== but) n++;
  if (s.groups) s.groups = s.groups.map((g) => (g.id === but || !g.of.some(({ p }) => ids.has(p)) ? g : { ...g, of: g.of.filter(({ p }) => !ids.has(p)) }));
  return n;
}
/** → { id, name, n, moved }   moved: how many were in another group */
export function createGroup(tx, refs, name = '') {
  const s = tx.s, ids = piecesIn(s, refs), given = cleanGroupName(name), moved = takeOut(s, ids);
  const had = listOf(s).filter((g) => g.of.length);   // one that all its pieces left is gone, and its name is free
  if (had.length >= MAX_GROUPS) throw fail('grp.err.many', { n: MAX_GROUPS });
  if (given && taken(had, given)) throw fail('grp.err.taken', { name: given });
  const g = { id: tx.nextId('o'), name: given || autoGroupName(had), of: [...ids].map((p) => ({ p })) };
  s.groups = [...had, g];
  return { id: g.id, name: g.name, n: ids.size, moved };
}
export function renameGroup(tx, id, name) {
  const s = tx.s, g = find(s, id), next = cleanGroupName(name);
  if (!next) throw fail('grp.err.name');
  if (taken(listOf(s), next, id)) throw fail('grp.err.taken', { name: next });
  s.groups = s.groups.map((x) => (x === g ? { ...g, name: next } : x));
  return next;
}
/** → { name, n: how many it did not have, moved } */
export function addToGroup(tx, id, refs) {
  const s = tx.s, ids = piecesIn(s, refs); find(s, id);
  const moved = takeOut(s, ids, id), g = find(s, id), had = new Set(g.of.map((x) => x.p)), more = [...ids].filter((p) => !had.has(p));
  if (had.size + more.length > MAX_GROUP_PIECES) throw fail('grp.err.pieces', { n: MAX_GROUP_PIECES });
  if (more.length) s.groups = s.groups.map((x) => (x.id === id ? { ...g, of: [...g.of, ...more.map((p) => ({ p }))] } : x));
  return { name: g.name, n: more.length, moved };
}
/** Whatever group each of them is in. → how many were in one */
export function takeFromGroup(tx, refs) { const s = tx.s; return takeOut(s, piecesIn(s, refs)); }
export function dissolveGroup(tx, id) {
  const s = tx.s, g = find(s, id), left = s.groups.filter((x) => x.id !== id);
  if (left.length) s.groups = left; else delete s.groups;
  return g.name;
}

/** The groups of the state all of whose pieces are among `ids`, to go with a copy of them. */
export const wholeGroups = (state, ids) => groupsOf(state).filter((g) => g.refs.every((r) => ids.has(r.id))).map((g) => ({ id: g.id, name: g.name, of: g.refs.map((r) => ({ p: r.id })) }));
/** → how many were made. A project that is full of them gets the pieces without the group. */
export function copyGroups(tx, groups, to, keep = () => {}) {
  let made = 0;
  for (const g of groups || []) {
    const of = g.of.map(({ p }) => to(p)).filter(Boolean).map((p) => ({ p })), s = tx.s;
    if (!of.length || listOf(s).length >= MAX_GROUPS) continue;
    keep(g.id); s.groups = [...listOf(s), { id: tx.nextId('o'), name: nextGroupName(listOf(s), g.name), of }]; made++;
  }
  return made;
}
/** The group a piece is in, or null. */
export const groupIdOf = (s, id) => (usesGroups(s) ? owners(s, kindsOf(s)).get(id) || null : null);
/** Pieces of no group (ids) go into one. */
export function putInGroup(s, at, ids) { s.groups = s.groups.map((g) => (g.id === at ? { ...g, of: [...g.of, ...ids.filter((id) => !g.of.some((x) => x.p === id)).map((p) => ({ p }))] } : g)); }
/** The pieces cut off `from`, or that take its place (ids), go into its group, if it is in one. s: the state, as tx._s or tx.s */
export function joinGroupOf(s, from, ids) {
  const at = groupIdOf(s, from), more = at && ids.filter((id) => id !== from);
  if (!more?.length) return false;
  putInGroup(s, at, more);
  return true;
}
