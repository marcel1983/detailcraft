/* SPDX-License-Identifier: Apache-2.0 */
/**
 * central-rights.js — what a person may change in a project of the shop's server (server/). No DOM. The server decides with it; the page only shows the words.
 *
 *   RIGHTS                 detail: the model and the notes on its drawings · issue: the drawing issues and the marks they keep, and the lists of bars sent · status: the state of the pieces in the shop · unlock: take a
 *                          member's lock off · manage: people, versions, copies brought back. Looking needs none: who is on a project's list may look
 *   cleanRights(x) → { rights: [..], phases: [n..] | null }   strict; phases: null = all of them
 *        A version kept with a name needs `detail`, one kept with a drawing issue `issue`; who has only some phases may add one, which changes nothing of the others' work
 *   mayGive(who, was, next)   may `who` change a person's rights from `was` to `next` (null: not on the list)? Who works in some phases only gives and takes in those: true or false
 *   rightsNeeded(ops) → Set of the rights an edit needs, by the part of the state each op writes. A part nobody listed needs `detail`
 *   phaseWhy(phases, ops, now, after) → null, or { code: 'phase', phase } for a piece of another phase, { code: 'whole', what } for what belongs to the whole job
 *        A piece, a concrete element too, counts with the phase it had and the one it gets; concrete settings and loose bars have none. A connection or a weld is in every phase of the pieces it joins, a part welded to another also in that one's. Notes on
 *        drawings, issues with others and the talk about clashes have no phase and are free; a new profile, connection or report format of the user's may be added, not changed.
 *   lockWhy(now, after, mayUnlock) → null, or { code: 'locked' | 'unlock' }   lock.js: the same rule Model.change has, here for edits that crossed on the way
 *   cleanCopyOf(x)         { project, q, w (copy-clock.js) } of a copy taken from the server, or null
 */
import { membersOf } from './conn-kinds.js';
import { ownerOf } from './hand-welds.js';
import { lockGuard } from './lock.js';
import { cleanClock } from './copy-clock.js';
import { split, listAt } from './state-lists.js';

export const RIGHTS = Object.freeze(['detail', 'issue', 'status', 'unlock', 'manage']);
/** The parts of the state that need something else than `detail`. */
export const RIGHT_OF = Object.freeze({ issues: 'issue', keptMarks: 'issue', issuelog: 'issue', barLists: 'issue', prodStages: 'status', prodLog: 'status', lots: 'status', bundles: 'status', loads: 'status', plateNests: 'status' });
/** Has no phase, whoever writes it. */
const FREE = new Set(['annots', 'sheetEdits', 'sheetOpts', 'userViews', 'partSheets', 'dimEdits', 'topics', 'clashBook']);
const ADD_ONLY = new Set(['profiles', 'ownConns', 'versions', 'reportFormats']);
const PIECES = new Set(['members', 'connections', 'footings', 'stairs', 'bolts', 'plant', 'gens', 'welds', 'spotWelds', 'issues', 'keptMarks', 'prodLog', 'lots', 'bundles', 'loads', 'plateNests', 'rc/elements']);

export function cleanRights(x) {
  const has = new Set(Array.isArray(x?.rights) ? x.rights : []), rights = RIGHTS.filter((r) => has.has(r));
  const phases = Array.isArray(x?.phases) ? [...new Set(x.phases.slice(0, 999).map(Number).filter((n) => Number.isInteger(n) && n >= 1 && n <= 999))].sort((a, b) => a - b) : null;
  return { rights, phases };
}
/** A right counts in each phase; Infinity stands for all the phases nobody named. */
const holds = (w, right, phase) => !!w && w.rights.includes(right) && (!w.phases || w.phases.includes(phase));
export function mayGive(who, was, next) {
  if (!who.phases) return true;
  const phases = [Infinity, ...new Set([...(was?.phases || []), ...(next?.phases || []), ...who.phases])];
  return phases.every((p) => who.phases.includes(p) || RIGHTS.every((r) => holds(was, r, p) === holds(next, r, p)));
}
export const cleanCopyOf = (x) => (x && typeof x === 'object' && /^[0-9a-f]{16}$/.test(x.project) && Number.isSafeInteger(x.q) && x.q >= 0 ? { project: x.project, q: x.q, ...(cleanClock(x.w) ? { w: cleanClock(x.w) } : {}) } : null);

export function rightsNeeded(ops) {
  const out = new Set();
  for (const op of ops) if (op.o !== 'g') out.add(op.path[0] === 'versions' && op.o === 'add' && op.path.length === 1 && op.v?.issue === true ? 'issue' : Object.hasOwn(RIGHT_OF, op.path[0]) ? RIGHT_OF[op.path[0]] : 'detail');
  return out;
}

/** The phases of one thing of a state, for a list a person filters by phase; [] when it has none. */
export const phasesIn = (state, list, x) => (FREE.has(list) || !PIECES.has(list) || !x ? [] : [...new Set(phasesOf(state, list, x))].sort((a, b) => a - b));

let index = null;   // Map: list → Map of its things by id, while phaseWhy looks at one edit (it can name many thousand pieces)
function byId(state, list, id) {
  const l = listAt(state, list); if (!l) return null;
  let m = index?.get(l); if (!m) { m = new Map(); for (const x of l) if (x && !m.has(x.id)) m.set(x.id, x); index?.set(l, m); }
  return m.get(id) || null;
}
/** The phases a thing is in; a part of a connection, a stair or plant steel by who makes it. */
function phasesOf(state, list, x, seen = 0) {
  if (!x || seen > 3) return [];
  const member = (id) => { const m = byId(state, 'members', id); return m ? phasesOf(state, 'members', m, seen + 1) : []; };
  const owner = (part) => { const id = ownerOf(part), l = { m: 'members', j: 'connections', s: 'stairs', w: 'plant', f: 'footings' }[id[0]]; const o = l && byId(state, l, id); return o ? phasesOf(state, l, o, seen + 1) : []; };
  if (list === 'members') return [x.phase || 1, ...(x.attach && x.attach !== x.id ? member(x.attach) : [])];
  if (list === 'connections') return membersOf(x).filter(Boolean).flatMap(member);
  if (list === 'welds') return (Array.isArray(x.on) ? x.on : []).flatMap(owner);
  if (list === 'spotWelds') return x.on ? owner(x.on) : [];
  if (list === 'keptMarks') return (Array.isArray(x.ids) ? x.ids : []).flatMap(owner);
  if (list === 'issues') return Object.keys(x.parts || {}).filter((k) => /^(part|footing):/.test(k)).flatMap((k) => owner(k.slice(k.indexOf(':') + 1)));
  if (list === 'prodLog') return [...x.ids || [], ...x.to || []].flatMap(owner);
  if (list === 'lots') return x.rule ? [] : (x.ids || []).flatMap(owner);   // with a rule it takes in what comes later too: the whole job
  if (list === 'bundles') return (x.ids || []).flatMap(owner);
  if (list === 'plateNests') return (x.sheets || []).flatMap((s) => (s.items || []).flatMap((q) => owner(q.id)));
  if (list === 'loads') return (x.items || []).flatMap((q) => (/^bn-/.test(q.id) ? (byId(state, 'bundles', q.id)?.ids || []).flatMap(owner) : owner(q.id)));
  return [x.phase || 1];
}
const nothingIn = (list, x) => !x || list === 'loads' && !x.items?.length || (list === 'lots' && !x.rule || list === 'bundles') && !x.ids?.length;   // an empty truck is of no phase

export function phaseWhy(phases, ops, now, after) {
  if (!phases) return null;
  index = new Map(); try { return phaseOf(phases, ops, now, after); } finally { index = null; }
}
function phaseOf(phases, ops, now, after) {
  const may = new Set(phases);
  for (const op of ops) {
    if (op.o === 'g') continue;
    const { list, id } = split(op.path, op.o === 'add' || op.o === 'del' ? op.id : undefined), whole = { code: 'whole', what: list };
    if (FREE.has(list)) continue;
    if (ADD_ONLY.has(list) && op.o === 'add' && op.path.length === 1) continue;
    if (!PIECES.has(list) || !id) return whole;   // the list itself, all at once or in another order
    const was = byId(now, list, id), is = byId(after, list, id), all = [...phasesOf(now, list, was), ...phasesOf(after, list, is)];
    if (!all.length && !(nothingIn(list, was) && nothingIn(list, is))) return whole;   // nothing says where it belongs
    const other = all.find((p) => !may.has(p));
    if (other !== undefined) return { code: 'phase', phase: other };
  }
  return null;
}

export function lockWhy(now, after, mayUnlock) {
  const guard = lockGuard(now);
  if (!guard) return null;
  if (guard.broken(after)) return { code: 'locked' };
  if (mayUnlock) return null;
  const is = new Map((after.members || []).map((m) => [m.id, m]));
  return now.members.some((m) => m.locked === true && is.get(m.id)?.locked !== true) ? { code: 'unlock' } : null;
}
