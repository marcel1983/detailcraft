/* SPDX-License-Identifier: Apache-2.0 */
/**
 * central-rights.js — what a person may change in a project of the shop's server (server/). No DOM. The server decides with it; the page only shows the words.
 *
 *   RIGHTS                 detail: the model and the notes on its drawings · issue: the drawing issues and the marks they keep, the lists of bars sent and what is sent to production · status: the state of the pieces in the shop · unlock: take a
 *                          member's lock off, open a revision of what was sent · manage: people, versions, copies brought back. Looking needs none: who is on a project's list may look
 *   cleanRights(x) → { rights: [..], phases: [n..] | null, kinds: [..] | null }   strict; null = all of them; [] = none; a kind of work nobody knows stays, and fits nothing
 *   KINDS, kindOf(list)    the kinds of work `detail` can be held to, by the list an edit writes. A list nobody named is 'base', so it is never free by oversight
 *   keepRights(r), readRights(x)       as project.json keeps them. Who has kinds is written so that a server from before there were any lets him look, and no more; what a later one wrote reads as looking only, with `newer`
 *   limited(who)           has he only a part of the project? What is for the whole of it (its name, going back, large deletes) is not his then
 *        A version kept with a name needs `detail`, one kept with a drawing issue `issue`; who has only some phases may add one, which changes nothing of the others' work
 *   mayGive(who, was, next)   may `who` change a person's rights from `was` to `next` (null: not on the list)? Who works in some phases only gives and takes in those, kinds of work too: true or false
 *   hisToGive(who, was, next)     nor does he give a right he has not himself, or more of it than was there
 *   rightsNeeded(ops) → Set of the rights an edit needs, by the part of the state each op writes. A part nobody listed needs `detail`
 *   limitWhy(who, ops, now, after) → null, or { code: 'phase', phase } for a piece of another phase, { code: 'whole', what } for what belongs to the whole job, { code: 'kind', kind } for work of another kind
 *        Plant steel is sent as one list (live.js): it is read as the records that differ, each by itself.
 *        A piece, a concrete element too, counts with the phase it had and the one it gets; concrete settings and loose bars have none. A connection or a weld is in every phase of the pieces it joins, a part welded to another also in that one's. Notes on
 *        drawings, issues with others and the talk about clashes have no phase and are free, one by one (all at once, or put in another order, they belong to the whole job); a new profile, connection or report format of the user's may be added, not changed.
 *   ownersOf(state, list, x) → [{ list, id, x }]    the things with a place and a phase of their own that a thing goes by; null among them: it cannot be told (the whole job)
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
export const RIGHT_OF = Object.freeze({ issues: 'issue', keptMarks: 'issue', issuelog: 'issue', barLists: 'issue', sendings: 'issue', prodStages: 'status', prodLog: 'status', lots: 'status', bundles: 'status', loads: 'status', plateNests: 'status' });
/** Has no phase, whoever writes it. */
const FREE = new Set(['annots', 'sheetEdits', 'sheetOpts', 'userViews', 'partSheets', 'dimEdits', 'topics', 'clashBook']);
const ADD_ONLY = new Set(['profiles', 'ownConns', 'versions', 'reportFormats']);
const PIECES = new Set(['members', 'connections', 'footings', 'stairs', 'bolts', 'plant', 'gens', 'welds', 'spotWelds', 'issues', 'keptMarks', 'prodLog', 'lots', 'bundles', 'loads', 'plateNests', 'sendings', 'rc/elements']);

export const KINDS = Object.freeze(['members', 'joints', 'concrete', 'stairs', 'sheets', 'base']);
const KIND_OF = { members: 'members', gens: 'members', connections: 'joints', welds: 'joints', spotWelds: 'joints', bolts: 'joints', weldQc: 'joints', footings: 'concrete', rc: 'concrete', stairs: 'stairs', plant: 'stairs', annots: 'sheets', sheetEdits: 'sheets', sheetOpts: 'sheets', userViews: 'sheets', partSheets: 'sheets', dimEdits: 'sheets', sheetSetup: 'sheets', reportFormats: 'sheets' };
export const kindOf = (list) => { const k = String(list).split('/')[0]; return Object.hasOwn(KIND_OF, k) ? KIND_OF[k] : 'base'; };
const TALK = new Set(['topics', 'clashBook']);   // free for whoever has `detail`, whatever his kinds

export function cleanRights(x) {
  const has = new Set(Array.isArray(x?.rights) ? x.rights : []), rights = RIGHTS.filter((r) => has.has(r));
  const phases = Array.isArray(x?.phases) ? [...new Set(x.phases.slice(0, 999).map(Number).filter((n) => Number.isInteger(n) && n >= 1 && n <= 999))].sort((a, b) => a - b) : null;
  const some = Array.isArray(x?.kinds) ? [...new Set(x.kinds.slice(0, 50).filter((k) => typeof k === 'string' && /^[a-z-]{1,20}$/.test(k)))] : null, kinds = some && KINDS.every((k) => some.includes(k)) ? null : some && [...KINDS.filter((k) => some.includes(k)), ...some.filter((k) => !KINDS.includes(k))];
  return { rights, phases, kinds };
}
const FORM = 2, KNOWN = new Set(['rights', 'phases', 'kinds']);
export const keepRights = (x) => { const { kinds, ...r } = cleanRights(x); return kinds ? { rights: [], phases: [], v: FORM, may: { ...r, kinds } } : r; };
export function readRights(x) {
  if (x?.v === undefined && x?.may === undefined) return cleanRights({ rights: x?.rights, phases: x?.phases });
  return x.v === FORM && x.may && typeof x.may === 'object' && Object.keys(x.may).every((k) => KNOWN.has(k) || x.may[k] === null) ? cleanRights(x.may) : { rights: [], phases: [], kinds: [], newer: true };
}
export const limited = (who) => !!(who?.phases || who?.kinds);
/** A right counts in each phase; Infinity stands for all the phases nobody named. */
const holds = (w, right, phase) => !!w && w.rights.includes(right) && (phase === undefined || !w.phases || w.phases.includes(phase));
const within = (l, of) => !of || (!!l && l.every((k) => of.includes(k)));
/** What he may not do himself he gives to nobody: neither the right, nor more phases or kinds of it than were there. */
export function hisToGive(who, was, next) {
  const phases = [Infinity, ...(was?.phases || []), ...(next?.phases || [])];
  return RIGHTS.every((r) => who.rights.includes(r) || !holds(next, r) || (holds(was, r) && phases.every((p) => !holds(next, r, p) || holds(was, r, p)) && (r !== 'detail' || within(next.kinds, was.kinds))));
}
export function mayGive(who, was, next) {
  if (who.kinds) for (const w of [was, next]) if (w?.rights.length && !within(w.kinds, who.kinds)) return false;   // who works in some kinds gives and takes only in those
  if (!who.phases) return true;
  const phases = [Infinity, ...new Set([...(was?.phases || []), ...(next?.phases || []), ...who.phases])];
  const kinds = within(was?.kinds, next?.kinds) && within(next?.kinds, was?.kinds);   // they hold `detail` and `manage` to a part, so another kind of work is another right wherever he has one of those
  return phases.every((p) => who.phases.includes(p) || (RIGHTS.every((r) => holds(was, r, p) === holds(next, r, p)) && (kinds || !['detail', 'manage'].some((r) => holds(was, r, p)))));
}
export const cleanCopyOf = (x) => (x && typeof x === 'object' && /^[0-9a-f]{16}$/.test(x.project) && Number.isSafeInteger(x.q) && x.q >= 0 ? { project: x.project, q: x.q, ...(cleanClock(x.w) ? { w: cleanClock(x.w) } : {}) } : null);

export function rightsNeeded(ops) {
  const out = new Set();
  for (const op of ops) if (op.o !== 'g') out.add(op.path[0] === 'versions' && op.o === 'add' && op.path.length === 1 && op.v?.issue === true ? 'issue' : Object.hasOwn(RIGHT_OF, op.path[0]) ? RIGHT_OF[op.path[0]] : 'detail');
  if (ops.some(thaws)) out.add('unlock');
  return out;
}
/** What lets sent pieces change (send-rec.js): a revision opened, a sending called off or taken away. */
const thaws = (op) => op.path?.[0] === 'sendings' && (op.o === 'del' || (op.o === 'put' && (op.path[2] === 'void' || (op.path[2] === 'open' && !op.x))));

/** The phases of one thing of a state, for a list a person filters by phase; [] when it has none. */
export const phasesIn = (state, list, x) => (FREE.has(list) || !PIECES.has(list) || !x ? [] : [...new Set(phasesOf(state, list, x))].filter((n) => n > 0).sort((a, b) => a - b));

/** The same of many things of one state: [[list, thing]] → [phases]. */
export function phasesOfAll(state, things) { const was = index; index = new Map(); try { return things.map(([list, x]) => phasesIn(state, list, x)); } finally { index = was; } }

let index = null;   // Map: list → Map of its things by id, while limitWhy looks at one edit (it can name many thousand pieces)
function byId(state, list, id) {
  const l = listAt(state, list); if (!l) return null;
  let m = index?.get(l); if (!m) { m = new Map(); for (const x of l) if (x && !m.has(x.id)) m.set(x.id, x); index?.set(l, m); }
  return m.get(id) || null;
}
/** What a thing goes by; a part of a connection, a stair or plant steel by who makes it. */
export function ownersOf(state, list, x, seen = 0) {
  if (!x) return [];
  if (seen > 3) return [null];   // welded to something that is welded to … : deeper than can be followed, or in a circle
  const member = (id) => { const m = byId(state, 'members', id); return m ? ownersOf(state, 'members', m, seen + 1) : []; };
  const owner = (part) => { const id = ownerOf(part), l = { m: 'members', j: 'connections', s: 'stairs', w: 'plant', f: 'footings' }[id[0]]; const o = l && byId(state, l, id); return o ? ownersOf(state, l, o, seen + 1) : []; };
  if (list === 'members') return [{ list, id: x.id, x }, ...(x.attach && x.attach !== x.id ? member(x.attach) : [])];
  if (list === 'connections') return membersOf(x).filter(Boolean).flatMap(member);
  if (list === 'welds') return (Array.isArray(x.on) ? x.on : []).flatMap(owner);
  if (list === 'spotWelds') return x.on ? owner(x.on) : [];
  if (list === 'keptMarks') return (Array.isArray(x.ids) ? x.ids : []).flatMap(owner);
  if (list === 'issues') return Object.keys(x.parts || {}).filter((k) => /^(part|footing):/.test(k)).flatMap((k) => owner(k.slice(k.indexOf(':') + 1))).concat(Object.keys(x.parts || {}).filter((k) => k.startsWith('note:rc.')).flatMap((k) => { const e = byId(state, 'rc/elements', k.slice(8)); return e ? [{ list: 'rc/elements', id: e.id, x: e }] : []; }));   // and the concrete on a plan (rc-plan.js)
  if (list === 'prodLog') return [...x.ids || [], ...x.to || []].flatMap(owner);
  if (list === 'lots') return x.rule ? [] : (x.ids || []).flatMap(owner);   // with a rule it takes in what comes later too: the whole job
  if (list === 'bundles') return (x.ids || []).flatMap(owner);
  if (list === 'sendings') return (x.asm || []).flatMap((r) => (r.ids || []).flatMap(owner));
  if (list === 'plateNests') return (x.sheets || []).flatMap((s) => (s.items || []).flatMap((q) => owner(q.id)));
  if (list === 'loads') return (x.items || []).flatMap((q) => (/^bn-/.test(q.id) ? (byId(state, 'bundles', q.id)?.ids || []).flatMap(owner) : owner(q.id)));
  return [{ list, id: x.id, x }];
}
/** The phases a thing is in; 0 for what cannot be told. */
const phasesOf = (state, list, x) => ownersOf(state, list, x).map((o) => (o ? o.x.phase || 1 : 0));
const nothingIn = (list, x) => !x || list === 'loads' && !x.items?.length || (list === 'lots' && !x.rule || list === 'bundles') && !x.ids?.length;   // an empty truck is of no phase

/** Each record of plant steel that is other, as a step of its own. */
const plantSteps = (now, after) => { const a = new Map((now.plant || []).map((x) => [x.id, JSON.stringify(x)])), b = new Map((after.plant || []).map((x) => [x.id, JSON.stringify(x)])); return [...new Set([...a.keys(), ...b.keys()])].filter((id) => a.get(id) !== b.get(id)).map((id) => ({ o: 'put', path: ['plant', '#' + id] })); };
export function limitWhy(who, ops, now, after) {
  if (!limited(who)) return null;
  index = new Map();
  try { const all = ops.flatMap((op) => (op.o === 'put' && op.path[0] === 'plant' && op.path.length === 1 ? plantSteps(now, after) : [op])); return (who.phases && phaseOf(who.phases, all, now, after)) || (who.kinds && kindWhy(who.kinds, all)) || null; }
  finally { index = null; }
}
export const phaseWhy = (phases, ops, now, after) => limitWhy({ phases }, ops, now, after);
function kindWhy(kinds, ops) {
  for (const op of ops) {
    if (op.o === 'g' || Object.hasOwn(RIGHT_OF, op.path[0])) continue;   // a right of its own
    const list = op.path[0];
    if (TALK.has(list) && (op.path.length > 1 || op.id !== undefined)) continue;
    if (ADD_ONLY.has(list) && op.o === 'add' && op.path.length === 1) continue;
    const kind = kindOf(list); if (!kinds.includes(kind)) return { code: 'kind', kind };
  }
  return null;
}
function phaseOf(phases, ops, now, after) {
  const may = new Set(phases);
  for (const op of ops) {
    if (op.o === 'g') continue;
    const { list, id } = split(op.path, op.o === 'add' || op.o === 'del' ? op.id : undefined), whole = { code: 'whole', what: list };
    if (FREE.has(list)) { if (id) continue; return whole; }
    if (ADD_ONLY.has(list) && op.o === 'add' && op.path.length === 1) continue;
    if (!PIECES.has(list) || !id) return whole;   // the list itself, all at once or in another order
    const was = byId(now, list, id), is = byId(after, list, id), all = [...phasesOf(now, list, was), ...phasesOf(after, list, is)];
    if (!all.length && !(nothingIn(list, was) && nothingIn(list, is))) return whole;   // nothing says where it belongs
    if (all.includes(0)) return whole;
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
