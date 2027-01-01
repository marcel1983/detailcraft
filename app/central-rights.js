/* SPDX-License-Identifier: Apache-2.0 */
/**
 * central-rights.js — what a person may change in a project of the shop's server (server/). No DOM. The server decides with it; the page only shows the words.
 *
 *   RIGHTS                 detail: the model and the notes on its drawings · issue: the drawing issues and the marks they keep, the lists of bars sent and what is sent to production · status: the state of the pieces in the shop · unlock: take a
 *                          member's lock off, open a revision of what was sent · manage: people, versions, copies brought back. Looking needs none: who is on a project's list may look
 *   cleanRights(x) → { rights: [..], phases: [n..] | null, kinds: [..] | null, zones?: ['zn-1' ..] }   strict; null = all of them; [] = none; a kind of work nobody knows stays, and fits nothing. zones (zones.js) is only there
 *                          when he has a limit by zone; one that is not there any more stays too, and nothing is in it. A person as the server knows him (projects.mjs whoIn) carries their corners beside it: `places: [zone ..]`
 *   KINDS, kindOf(list)    the kinds of work `detail` can be held to, by the list an edit writes. A list nobody named is 'base', so it is never free by oversight
 *   keepRights(r), readRights(x)       as project.json keeps them. Who has kinds is written so that a server from before there were any lets him look, and no more; what a later one wrote reads as looking only, with `newer`
 *   limited(who)           has he only a part of the project? What is for the whole of it (its name, going back, large deletes) is not his then
 *        A version kept with a name needs `detail`, one kept with a drawing issue `issue`; who has only some phases may add one, which changes nothing of the others' work
 *   mayGive(who, was, next)   may `who` change a person's rights from `was` to `next` (null: not on the list)? Who works in some phases only gives and takes in those, kinds of work too: true or false
 *   hisToGive(who, was, next)     nor does he give a right he has not himself, or more of it than was there
 *   rightsNeeded(ops) → Set of the rights an edit needs, by the part of the state each op writes. A part nobody listed needs `detail`
 *   limitWhy(who, ops, now, after, { sheets }) → null, or { code: 'phase', phase } for a piece of another phase, { code: 'whole', what } for what belongs to the whole job, { code: 'kind', kind } for work of another kind
 *        sheets(state, list, x) → [part ids] | null: whose pieces the sheet of an issue, a kept mark or a sending shows, as somebody worked it out who does not believe what x says (server/sheet-owners.mjs). They count beside those
 *        that x names; null: the whole job. Without it an issue that names no pieces is of the whole job. One that throws: it is not known here (central-early.js)
 *        Plant steel is sent as one list (live.js): it is read as the records that differ, each by itself.
 *                          { code: 'zone', what: { list, id, type, profile, place }, zones: [names], left } for a piece that is not wholly in his zones; left: it was, and no longer would be. Then `whole` has `of: 'zones'`
 *        Zones are looked at as phases are: every thing an edit writes, as it was and as it becomes. Loose bars have a place, though no phase; a base plate goes by its footing too.
 *        A piece, a concrete element too, counts with the phase it had and the one it gets; concrete settings and loose bars have none. A connection or a weld is in every phase of the pieces it joins, a part welded to another also in that one's. Notes on
 *        drawings, issues with others and the talk about clashes have no phase and are free, one by one (all at once, or put in another order, they belong to the whole job); a new profile, connection or report format of the user's may be added, not changed.
 *   ownersOf(state, list, x) → [{ list, id, x }]    the things with a place and a phase of their own that a thing goes by; null among them: it cannot be told (the whole job)
 *   placedBy(state, list, x)     the same for places: a base plate stands on its footing too      bySheets(sheets, fn) → fn()     ownersOf with limitWhy's `sheets`
 *   partOf(who) → 'phases' | 'kinds' | 'zones' | ''     what he has only a part of, for the words of a refusal
 *   zoneIn(state, zone, things) → [bool]     is any piece that each of these [list, thing] goes by at least partly in the zone? for a list somebody filters
 *   reach(who, state) → { n, of, j, jOf }     how many of the pieces, and of the connections, he may change by his rights as they are, and how many there are: every one is asked by limitWhy
 *   calledAs(state, list, x) → { list, id, type?, profile?, place? }     a piece, for the words
 *   askMany(fn) → what fn() gives      many limitWhy of the same states without looking all up again each time
 *   lockWhy(now, after, mayUnlock) → null, or { code: 'locked' | 'unlock' }   lock.js: the same rule Model.change has, here for edits that crossed on the way
 *   cleanCopyOf(x)         { project, q, w (copy-clock.js) } of a copy taken from the server, or null
 */
import { membersOf, mapExtra } from './conn-kinds.js';
import { ownerOf } from './hand-welds.js';
import { lockGuard } from './lock.js';
import { cleanClock } from './copy-clock.js';
import { split, listAt } from './state-lists.js';
import { placeIn, covered, touches } from './zones.js';
import { placeOf } from './site-places.js';

export const RIGHTS = Object.freeze(['detail', 'issue', 'status', 'unlock', 'manage']);
/** The parts of the state that need something else than `detail`. */
export const RIGHT_OF = Object.freeze({ issues: 'issue', keptMarks: 'issue', issuelog: 'issue', barLists: 'issue', sendings: 'issue', prodStages: 'status', prodLog: 'status', lots: 'status', bundles: 'status', loads: 'status', plateNests: 'status' });
/** Has no phase, whoever writes it. */
const FREE = new Set(['annots', 'sheetEdits', 'sheetOpts', 'userViews', 'partSheets', 'dimEdits', 'topics', 'clashBook', 'groups']);   // a named group is a way of selecting: it changes no piece
const ADD_ONLY = new Set(['profiles', 'ownConns', 'versions', 'reportFormats']);
const PIECES = new Set(['members', 'connections', 'footings', 'stairs', 'bolts', 'plant', 'gens', 'welds', 'spotWelds', 'edgeWelds', 'dappedEnds', 'corbels', 'issues', 'keptMarks', 'prodLog', 'lots', 'bundles', 'loads', 'plateNests', 'sendings', 'genericWalls', 'masonry', 'covers', 'rc/elements', 'rc/placed']);

export const KINDS = Object.freeze(['members', 'joints', 'concrete', 'stairs', 'sheets', 'base']);
const KIND_OF = { members: 'members', gens: 'members', genericWalls: 'members', masonry: 'members', covers: 'members', coverShapes: 'members', trimShapes: 'members', connections: 'joints', welds: 'joints', spotWelds: 'joints', edgeWelds: 'joints', bolts: 'joints', weldQc: 'joints', footings: 'concrete', rc: 'concrete', dappedEnds: 'concrete', corbels: 'concrete', stairs: 'stairs', plant: 'stairs', annots: 'sheets', sheetEdits: 'sheets', sheetOpts: 'sheets', userViews: 'sheets', partSheets: 'sheets', dimEdits: 'sheets', sheetSetup: 'sheets', reportFormats: 'sheets' };
export const kindOf = (list) => { const k = String(list).split('/')[0]; return Object.hasOwn(KIND_OF, k) ? KIND_OF[k] : 'base'; };
const TALK = new Set(['topics', 'clashBook', 'groups']);   // free for whoever has `detail`, whatever his kinds

export function cleanRights(x) {
  const has = new Set(Array.isArray(x?.rights) ? x.rights : []), rights = RIGHTS.filter((r) => has.has(r));
  const phases = Array.isArray(x?.phases) ? [...new Set(x.phases.slice(0, 999).map(Number).filter((n) => Number.isInteger(n) && n >= 1 && n <= 999))].sort((a, b) => a - b) : null;
  const some = Array.isArray(x?.kinds) ? [...new Set(x.kinds.slice(0, 50).filter((k) => typeof k === 'string' && /^[a-z-]{1,20}$/.test(k)))] : null, kinds = some && KINDS.every((k) => some.includes(k)) ? null : some && [...KINDS.filter((k) => some.includes(k)), ...some.filter((k) => !KINDS.includes(k))];
  const zones = Array.isArray(x?.zones) ? [...new Set(x.zones.slice(0, 200).filter((z) => typeof z === 'string' && /^zn-[1-9]\d{0,8}$/.test(z)))] : null;
  return { rights, phases, kinds, ...(zones ? { zones } : {}) };
}
const FORM = 2, KNOWN = new Set(['rights', 'phases', 'kinds', 'zones']);
export const keepRights = (x) => { const { kinds, zones, ...r } = cleanRights(x); return kinds || zones ? { rights: [], phases: [], v: FORM, may: { ...r, kinds, ...(zones ? { zones } : {}) } } : r; };
export function readRights(x) {
  if (x?.v === undefined && x?.may === undefined) return cleanRights({ rights: x?.rights, phases: x?.phases });
  return x.v === FORM && x.may && typeof x.may === 'object' && Object.keys(x.may).every((k) => KNOWN.has(k) || x.may[k] === null) ? cleanRights(x.may) : { rights: [], phases: [], kinds: [], newer: true };
}
export const partOf = (who) => (who?.phases ? 'phases' : who?.kinds ? 'kinds' : who?.zones ? 'zones' : '');
export const limited = (who) => !!partOf(who);
/** A right counts in each phase; Infinity stands for all the phases nobody named. */
const holds = (w, right, phase) => !!w && w.rights.includes(right) && (phase === undefined || !w.phases || w.phases.includes(phase));
const within = (l, of) => !of || (!!l && l.every((k) => of.includes(k)));
/** What he may not do himself he gives to nobody: neither the right, nor more phases or kinds of it than were there. */
export function hisToGive(who, was, next) {
  const phases = [Infinity, ...(was?.phases || []), ...(next?.phases || [])];
  return RIGHTS.every((r) => who.rights.includes(r) || !holds(next, r) || (holds(was, r) && phases.every((p) => !holds(next, r, p) || holds(was, r, p)) && within(next.zones, was.zones) && (r !== 'detail' || within(next.kinds, was.kinds))));
}
export function mayGive(who, was, next) {
  for (const k of ['kinds', 'zones']) if (who[k]) for (const w of [was, next]) if (w?.rights.length && !within(w[k], who[k])) return false;   // who works in some kinds or zones gives and takes only in those
  if (!who.phases) return true;
  const phases = [Infinity, ...new Set([...(was?.phases || []), ...(next?.phases || []), ...who.phases])];
  const kinds = within(was?.kinds, next?.kinds) && within(next?.kinds, was?.kinds);   // they hold `detail` and `manage` to a part, so another kind of work is another right wherever he has one of those
  const zones = within(was?.zones, next?.zones) && within(next?.zones, was?.zones);   // and a zone holds every right to a part
  return phases.every((p) => who.phases.includes(p) || (RIGHTS.every((r) => holds(was, r, p) === holds(next, r, p)) && (kinds || !['detail', 'manage'].some((r) => holds(was, r, p))) && (zones || !RIGHTS.some((r) => holds(was, r, p)))));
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

let sheetsBy = null;   // limitWhy's `sheets`, while it looks at one edit
let keepIndex = false, index = null;   // Map: list → Map of its things by id, while limitWhy looks at one edit (it can name many thousand pieces)
function byId(state, list, id) {
  const l = listAt(state, list); if (!l) return null;
  let m = index?.get(l); if (!m) { m = new Map(); for (const x of l) if (x && !m.has(x.id)) m.set(x.id, x); index?.set(l, m); }
  return m.get(id) || null;
}
const HOSTED = new Set(['dappedEnds', 'corbels']);   // each is a part of the concrete beam or column it is placed on
const SHOWN = new Set(['issues', 'keptMarks', 'sendings']);   // what stands for the pieces on a sheet
/** What a thing goes by; a part of a connection, a stair or plant steel by who makes it. */
export function ownersOf(state, list, x, seen = 0) {
  if (!x) return [];
  if (seen > 3) return [null];   // welded to something that is welded to … : deeper than can be followed, or in a circle
  const member = (id) => { const m = byId(state, 'members', id); return m ? ownersOf(state, 'members', m, seen + 1) : []; };
  const owner = (part) => { const id = ownerOf(part), l = { m: 'members', j: 'connections', s: 'stairs', w: 'plant', f: 'footings' }[id[0]]; const o = l && byId(state, l, id); return o ? ownersOf(state, l, o, seen + 1) : []; };
  if (list === 'members') return [{ list, id: x.id, x }, ...(x.attach && x.attach !== x.id ? member(x.attach) : [])];
  if (list === 'connections') return membersOf(x).filter(Boolean).flatMap(member);
  if (list === 'welds') return (Array.isArray(x.on) ? x.on : []).flatMap(owner);
  if (list === 'spotWelds' || list === 'edgeWelds') return x.on ? owner(x.on) : [];
  if (HOSTED.has(list)) { const e = x.host && byId(state, 'rc/elements', x.host.el); return e ? [{ list: 'rc/elements', id: e.id, x: e }] : []; }
  if (sheetsBy && !seen && SHOWN.has(list)) { const by = sheetsBy, more = by(state, list, x); if (!more) return [null]; sheetsBy = null; try { return [...ownersOf(state, list, x), ...[...new Set(more)].flatMap((k) => { const e = String(k).startsWith('note:rc.') && byId(state, 'rc/elements', k.slice(8)); return e ? [{ list: 'rc/elements', id: e.id, x: e }] : owner(k); })]; } finally { sheetsBy = by; } }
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
const nothingIn = (list, x) => !x || HOSTED.has(list) && !x.host || list === 'loads' && !x.items?.length || (list === 'lots' && !x.rule || list === 'bundles') && !x.ids?.length;   // an empty truck is of no phase, nor is a corbel that is on no column

/** Each record of plant steel that is other, as a step of its own. */
export const plantSteps = (now, after) => { const a = new Map((now.plant || []).map((x) => [x.id, JSON.stringify(x)])), b = new Map((after.plant || []).map((x) => [x.id, JSON.stringify(x)])); return [...new Set([...a.keys(), ...b.keys()])].filter((id) => a.get(id) !== b.get(id)).map((id) => ({ o: 'put', path: ['plant', '#' + id] })); };
export function limitWhy(who, ops, now, after, { sheets = null } = {}) {
  if (!limited(who)) return null;
  if (!keepIndex) index = new Map(); sheetsBy = sheets;
  try { const all = ops.flatMap((op) => (op.o === 'put' && op.path[0] === 'plant' && op.path.length === 1 ? plantSteps(now, after) : [op])); return (who.phases && phaseOf(who.phases, all, now, after)) || (who.kinds && kindWhy(who.kinds, all)) || (who.zones && zoneWhy(who.places || [], all, now, after)) || null; }
  finally { sheetsBy = null; if (!keepIndex) index = null; }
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
/** Goes through what an edit writes: look(list, before, after) → why not, or null, for each thing that has a place of its own; whole(list) for what belongs to everybody. */
function each(ops, now, after, look, whole, pieces = PIECES) {
  for (const op of ops) {
    if (op.o === 'g') continue;
    const { list, id } = split(op.path, op.o === 'add' || op.o === 'del' ? op.id : undefined);
    if (FREE.has(list)) { if (id) continue; return whole(list); }
    if (ADD_ONLY.has(list) && op.o === 'add' && op.path.length === 1) continue;
    if (!pieces.has(list) || !id) return whole(list);   // the list itself, all at once or in another order
    const why = look(list, byId(now, list, id), byId(after, list, id)); if (why) return why;
  }
  return null;
}
function phaseOf(phases, ops, now, after) {
  const may = new Set(phases), whole = (list) => ({ code: 'whole', what: list });
  return each(ops, now, after, (list, was, is) => {
    const all = [...phasesOf(now, list, was), ...phasesOf(after, list, is)];
    if (!all.length && !(nothingIn(list, was) && nothingIn(list, is))) return whole(list);   // nothing says where it belongs
    if (all.includes(0)) return whole(list);
    const other = all.find((p) => !may.has(p)); return other === undefined ? null : { code: 'phase', phase: other };
  }, whole);
}

// ---- zones ----
const PLACED = new Set([...PIECES, 'rc/loose']);
/** What a thing goes by when it is about places: a base plate stands on its footing too. */
export function placedBy(state, list, x) {
  const out = ownersOf(state, list, x); if (list !== 'connections' || !x?.extra) return out;
  mapExtra(x, { footing: (id) => { const f = byId(state, 'footings', id); if (f) out.push({ list: 'footings', id, x: f }); return id; } }); return out;
}
let counted = null;   // while reach() counts for one person in one state: whether each piece is in his zones, since every joint asks for its pieces again
/** What a piece is, for the words of a refusal (central-words.js thing): no mark, which would take the whole model. */
export function calledAs(state, list, x) { let place = ''; try { const p = placeIn(state, list, x); place = p ? placeOf(state, p[0][0], p[0][1]).slice(0, 60) : ''; } catch { /* without it */ } return { list, id: String(x.id), ...Object.fromEntries(['type', 'profile', 'name', 'kind'].filter((k) => typeof x[k] === 'string' && x[k]).map((k) => [k, x[k].slice(0, 80)])), ...(place ? { place } : {}) }; }
const namesOf = (zones) => zones.map((z) => z.name);
function zoneWhy(zones, ops, now, after) {
  const was1 = counted || new Map(), is1 = now === after ? was1 : new Map(), whole = (list) => ({ code: 'whole', what: list, of: 'zones', zones: namesOf(zones) });
  const inside = (state, o) => { const known = state === now ? was1 : is1; let v = known.get(o.x); if (v === undefined) { const p = placeIn(state, o.list, o.x); known.set(o.x, v = p ? covered(zones, p) : null); } return v; };
  const say = (state, o, left) => ({ code: 'zone', what: calledAs(state, o.list, o.x), zones: namesOf(zones), ...(left ? { left: true } : {}) });
  return each(ops, now, after, (list, was, is) => {
    const a = placedBy(now, list, was), b = placedBy(after, list, is); if (!a.length && !b.length && !(nothingIn(list, was) && nothingIn(list, is))) return whole(list);
    for (const [state, l, left] of [[now, a, false], [after, b, !!was]]) for (const o of l) { const v = o && inside(state, o); if (!o || v === null) return whole(list); if (!v) return say(state, o, left && a.some((q) => q?.id === o.id)); }
    return null;
  }, whole, PLACED);
}
export function zoneIn(state, zone, things) {
  const was = index; index = new Map();
  try { const known = new Map(); return things.map(([list, x]) => !!x && !FREE.has(list) && PLACED.has(list) && placedBy(state, list, x).some((o) => { if (!o) return false; if (!known.has(o.x)) known.set(o.x, touches(zone, placeIn(state, o.list, o.x))); return known.get(o.x); })); } finally { index = was; }
}
export const COUNTED = Object.freeze(['members', 'footings', 'stairs', 'plant', 'rc/elements']);
export function reach(who, state) {
  const ops = (l) => (listAt(state, l) || []).map((x) => [{ o: 'put', path: [...l.split('/'), '#' + x.id, 'name'] }]), all = COUNTED.flatMap(ops), joints = ops('connections'), of = all.length, jOf = joints.length;
  if (!who?.rights.includes('detail')) return { n: 0, of, j: 0, jOf }; if (!limited(who)) return { n: of, of, j: jOf, jOf };
  counted = new Map();
  try { return askMany(() => { const [n, j] = [all, joints].map((l) => l.filter((o) => !limitWhy(who, o, state, state)).length); return { n, of, j, jOf }; }); } finally { counted = null; }
}
/** What fn() asks of ownersOf goes by these sheets (limitWhy's `sheets`). */
export function bySheets(sheets, fn) { const was = sheetsBy; sheetsBy = sheets; try { return fn(); } finally { sheetsBy = was; } }
/** Many questions about the same states, one after the other: what was looked up for one stays for the next. The states may not change meanwhile. */
export function askMany(fn) { const was = index, kept = keepIndex; keepIndex = true; index = new Map(); try { return fn(); } finally { keepIndex = kept; index = was; } }

export function lockWhy(now, after, mayUnlock) {
  const guard = lockGuard(now);
  if (!guard) return null;
  if (guard.broken(after)) return { code: 'locked' };
  if (mayUnlock) return null;
  const is = new Map((after.members || []).map((m) => [m.id, m]));
  return now.members.some((m) => m.locked === true && is.get(m.id)?.locked !== true) ? { code: 'unlock' } : null;
}
