/* SPDX-License-Identifier: Apache-2.0 */
/**
 * conn-kinds.js — the registry of connection kinds. No DOM, and no import of a module that asks it, so any can.
 *
 * Whatever depends on a connection's type asks here instead of testing `c.type`. A kind is defined in its own file with
 * defineKind(type, entry); conn-all.js imports every file that defines one. KIND_ORDER has the order of lists and the names kept for kinds
 * that are to come: one that no file has defined is an unknown type everywhere (it is offered nowhere, and a file's connections of it are
 * left out with a warning, as always). extendKind(type, more) adds a method or settings to a kind another file defines.
 *
 * An entry (only what is marked * is required):
 *   defaults*   { param: value }: what a new connection starts with; every one is written to the file
 *   ids*        ['brace', 'support']: the fields that name members, in the order they are stored and told
 *   main        the one of `ids` whose assembly its plates join (default: the first)
 *   columnsOnly true: (a beamEnd) at a column only, never at a girder
 *   endKeys     { brace: 'end' }: of the members it holds at an end, the field that says which end
 *   beamEnd     true: it holds a beam's end at a column or a girder ({ beam, end, column }), one to a beam end
 *   members(c)  every member it joins, main first (default: from ids and main). A kind with a list of members gives members, place, ends, setEnd and mapMembers
 *   place(raw)  the fields that name its members and ends, cleaned, in the order they are stored (default: from ids and endKeys)
 *   ends(c)     [[member id, 'start'|'end']] as stored (default: from endKeys)
 *   setEnd(c, id, end), mapMembers(c, fn)     change them in c: fn(old id) → new id
 *   endAt(state, c, id)   which end of the member it is on, or null along its length (default: from ends)
 *   guests(c, id)         [{ id, end }] what it brings to member id along its length (end null: where the two lines pass)
 *   holds(state, c)       [[member id, end]] the ends it takes care of, for the clash fixes (default: endAt of every member)
 *   carried(state, c)     [[member id, the one that carries it]] for the order of erection (default: none)
 *   takes(c)              texts: what only one connection can have ('end:m1:start'); another with one of them is refused with `taken` (a text key)
 *   fits(c, member)       may it be added? member(id) → the member or undefined (default: they exist and are different)
 *   wrong(c)              true: a file's connection makes no sense, it is left out (default: a member joined to itself)
 *   late                  fields a loaded connection has after its params (the order of old files)
 *   free(state, ids)      [{ type, …members }] where one could be added at the members `ids` (null: everywhere)
 *   why(state, ids)       [{ id, text }] of the members `ids` where none can be added, and the reason in words; asks(m): true: with this member selected its command stays on, to say that reason
 *   similar(state, c)     the same as free, for free places like c's
 *   build(c, { parts, conns, owns, profiles })   the generator: { setbacks, plates, holes, bolts, welds, problems, info?, cuts?, planes?, bevels? } or { problems }
 *   scans                 true: the generator reads more than its own members (every part, the other connections), so it is never kept between builds
 *   weldsEnd(c)           true: it is welded to the member's end itself (a cut set there by hand leaves the weld in the air)
 *   plated                true: the end is cut to meet a plate
 *   hides(p, k, x)        true: setting k says nothing now. x: { c, girder, profile(id) → profile or undefined, info }
 *   sets(p, k, v)         what the panel changes when setting k becomes v, where that is more than k itself: { param: value }, { no: why it cannot be }, or null
 *   rows(c, x)            what its panel says it joins: [text key, { member } | { end } | { text }]
 *   bolts                 the text key of its bolts (default app.k.bolts); weldLines(c): how many of its welds the panel lists (default 1)
 *   note(c)               a text under the settings, or null
 *   texts                 { undo, none, added } keys of "apply to similar" and of the generic "add" command
 *   offer                 { icon, words: ['TYPED'] }: gives the kind a command (connect.<type>), a menu item, and a place in the assistant's connection_add, through `free`. Texts:
 *                         input.cmd.connect.<type>, app.btn.conn.<type>, app.btn.conn.<type>.title. help: an English line for the assistant
 *   drawnAs               the kind whose views its field detail has (default: itself); null: it has none
 *   analysis              'pinned' | 'rigid': the beam end in the analysis (default for a beam end: rigid); 'rigid' of a kind that is no beam end: it stiffens the ends it names; breaks: bolts in a row, for the joints "Break it" speaks of
 *   clear                 true: its members stay clear of each other: the clash check looks at them (default: members a connection joins are meant to meet)
 *   closes                true: it closes the end of a tube; vents(c): true: with a hole in it for air or water
 *   en                    true: the EN 1993-1-8 check knows it (joint-check.js); extraEn { param: value }: that check's settings, in the file once set
 *   movesWithEnd          true: the member's end can be moved with it there; joins: true: it goes when its two members are joined into one
 *   turns                 true: it stays on the same steel when its member is turned end for end; mirrored(c, { moved, turned, image }) → params to change in a mirror (and `extra` and `design`, whole), or null (Sets of member ids; image(id): transform.js footImage)
 *   worldTurn(c, { moved, dir, at, was, now }) → params to change when members are moved, turned or mirrored, for what is said in the model's own directions, or null (dir(v), at(p): where a direction and a point go; was(id), now(id): the member's two ends before and after)
 *   nick(c)               another name for some of its connections (clip angles as a seat)
 *   fit(state, c, params, ctx)   fits a template's numbers to the joint (conn-templates.js)
 *   extra                 { clean(raw, c), mapIds?(extra, { member, conn }), template?(extra), like?(extra, c, to) }: lists and names a connection has beside its
 *                         params, in c.extra. clean reads it as strictly as a file (null: nothing to keep) and gives the same for what it gave. mapIds is
 *                         required when there are ids in it, as values or as keys: member(id), conn(id) and footing(id) give the new id, or undefined for one that is gone (leave
 *                         it out). template: what a template keeps, with no ids (default: all of it when there is no mapIds, else nothing). like: what a
 *                         connection made like c gets, `to` being the new one (default: template). Without this entry a kind has no c.extra
 *   byOwn                 true: what it is made of is in a definition of the user's (own-state.js), which its generator gets as ctx.owns: its version goes with the joint's in the build's cache
 *   design                { clean, template }: the check data in c.design (default: conn-design.js, for every kind)
 */
import { cleanDesign, designTemplate } from './conn-design.js';

export const KIND_ORDER = Object.freeze(['endplate', 'baseplate', 'sheartab', 'clipangle', 'moment', 'purlin', 'splice', 'gusset', 'mitre', 'bracing', 'tee', 'beamplate', 'embed', 'capplate', 'hatplate', 'joistseat', 'turnbuckle', 'ownend', 'ownpair', 'ownfoot']);   // own…: joints made with a connection of the user's (conn-own.js)
const FILE_V2 = new Set(KIND_ORDER.slice(0, 9));   // the kinds a build before file version 8 knows
const named = (type) => KIND_ORDER.includes(type) || /^x-/.test(type);   // x-…: the tests' own
const KINDS = new Map(), MORE = new Map();
/** The starting values of each kind that is defined. */
export const DEFAULTS_OF = Object.create(null);

const side = (e) => (e === 'start' ? 'start' : 'end');
const ANY = {
  members(c) { const main = this.main || this.ids[0]; return [c[main], ...this.ids.filter((k) => k !== main).map((k) => c[k])]; },
  place(raw) { const out = {}; for (const k of this.ids) { out[k] = raw[k]; if (this.endKeys?.[k]) out[this.endKeys[k]] = side(raw[this.endKeys[k]]); } return out; },
  ends(c) { return Object.entries(this.endKeys || {}).filter(([k]) => c[k]).map(([k, e]) => [c[k], c[e]]); },
  setEnd(c, id, end) { for (const [k, e] of Object.entries(this.endKeys || {})) if (c[k] === id) { c[e] = end; return; } },
  mapMembers(c, fn) { for (const k of this.ids) if (c[k] !== undefined) c[k] = fn(c[k]); },
  endAt(state, c, id) { return this.ends(c).find(([m]) => m === id)?.[1] ?? null; },
  guests(c, id) { return this.ends(c).filter(([m]) => m !== id).map(([m, end]) => ({ id: m, end })); },
  holds(state, c) { return this.members(c).map((id) => [id, this.endAt(state, c, id)]).filter(([, e]) => e); },
  carried: () => [], takes: () => [], taken: 'model.err.end-taken',
  fits(c, member) { return this.members(c).every(member) && !this.wrong(c); },
  wrong(c) { const l = this.members(c); return new Set(l).size < l.length; },
  free: () => [], similar: () => [], weldsEnd: () => false, hides: () => false, rows: () => [], weldLines: () => 1, note: () => null, mirrored: () => null, nick: () => null, design: { clean: cleanDesign, template: designTemplate },
};
/** What every kind that holds a beam's end shares. */
const BEAM_END = {
  ids: ['beam', 'column'], endKeys: { beam: 'end' }, late: ['beam', 'end'],
  takes: (c) => ['end:' + c.beam + ':' + c.end], fits: () => true, wrong: () => false,   // as always: it is not looked at when it is added
  carried: (state, c) => [[c.beam, c.column]], analysis: 'rigid',
  rows: (c, x) => [['app.k.beam', { member: c.beam }], ['app.k.end', { end: c.end }], [x.girder ? 'app.k.girder' : 'app.k.column', { member: c.column }]],
};

export function defineKind(type, entry) {
  if (!named(type)) throw new Error('conn-kinds: put "' + type + '" in KIND_ORDER');
  if (KINDS.has(type)) throw new Error('conn-kinds: "' + type + '" is defined twice');
  const k = { ...ANY, ...(entry.beamEnd ? BEAM_END : {}), drawnAs: type, ...entry, type };
  KINDS.set(type, k); DEFAULTS_OF[type] = k.defaults;
  return k;
}
/**
 * Adds to a kind that another file defines (before or after this call), without editing it:
 *   params    { name: value }: settings that are in a connection only once they differ from this value, so an old model stays as it is
 *   methods   [{ when(c), build(c, ctx), … }]: another way to make it. The first whose when(c) is true gives `build` and any other entry it has
 *             (weldsEnd, plated, scans, weldLines …) in place of the kind's
 *   labels    { setting: text key }: a setting that reads otherwise on this kind (connections.js paramLabel)
 *   hides(p, k, x)   as in an entry, beside the kind's own
 *   extra, design, sizes     as in an entry (extra: one file per kind)
 */
export function extendKind(type, { params = {}, methods = [], hides, ...rest }) {
  if (!named(type)) throw new Error('conn-kinds: no kind "' + type + '"');
  const m = MORE.get(type) || MORE.set(type, { params: {}, methods: [], hides: [], rest: {} }).get(type);
  for (const k of Object.keys(params)) if (Object.hasOwn(m.params, k)) throw new Error('conn-kinds: ' + type + '.' + k + ' is added twice');
  for (const k of Object.keys(rest)) if (Object.hasOwn(m.rest, k)) throw new Error('conn-kinds: ' + type + '.' + k + ' is given twice');
  Object.assign(m.params, params); m.methods.push(...methods); if (hides) m.hides.push(hides); Object.assign(m.rest, rest);
}

/** A kind's entry by its type, or undefined. */
export const kindOfType = (type) => KINDS.get(type);
/** Something of a connection's kind: what the method it is made by says, else what was added to the kind, else the kind. Undefined for an unknown type. */
export function kindHas(c, what) {
  const k = KINDS.get(c?.type); if (!k) return undefined;
  const more = MORE.get(c.type); if (!more) return k[what];
  const m = more.methods.find((x) => x.when(c));
  return m && m[what] !== undefined ? m[what] : more.rest[what] !== undefined ? more.rest[what] : k[what];
}
/** A place for a new connection with the settings its kind starts with (`starts(state, c)`: what a new one has and an old one, without the setting, has not); bolts by the table of their standard in every kind (bolt-rule.js). */
export const newOne = (state, c) => { const s = { ...kindAsk(c, 'starts', state, c), ...(Object.hasOwn(newParams(c.type), 'boltStd') ? { boltStd: 1 } : {}) }; return s && Object.keys(s).length ? { ...c, params: { ...s, ...(c.params || {}) } } : c; };
/** Calls it: kindAsk(c, 'endAt', state, c, id). Undefined for an unknown type. */
export function kindAsk(c, what, ...args) { const f = kindHas(c, what); return typeof f === 'function' ? f.apply(KINDS.get(c.type), args) : f; }
/** The types that are defined, in order. */
export const kindTypes = () => [...KIND_ORDER, ...[...KINDS.keys()].filter((t) => !KIND_ORDER.includes(t))].filter((t) => KINDS.has(t));
/** The kinds that offer a command of their own (the first nine have theirs in the page). */
export const offeredKinds = () => kindTypes().map((t) => KINDS.get(t)).filter((k) => k.offer);
/** The order of the Connect commands wherever they are listed: shear, moment, pieces in line, bracing, the column's foot, purlins. ui.inc lists the page's own ones the same way (tested). */
const ORDER = ['endplates', 'sheartabs', 'clipangles', 'tee', 'thruplates', 'moments', 'weldflanges', 'beamplate', 'splice', 'mitre', 'bracing', 'gusset', 'tierod', 'turnbuckle', 'slots', 'capplate', 'hatplate', 'baseplate', 'embed', 'tiefootings', 'purlins', 'joistseat'];
/** The commands' short names in that order; a kind the list does not know comes after them. */
export function connectOrder() { const own = offeredKinds().map((k) => k.type); return [...ORDER.filter((k) => !['tee', 'beamplate', 'bracing', 'embed', 'capplate', 'hatplate', 'joistseat', 'turnbuckle'].includes(k) || own.includes(k)), ...own.filter((k) => !ORDER.includes(k))]; }

/** What a connection is called in lists and titles: its type, or 'seat' for clip angles made as a seated connection. */
export const connKind = (c) => (kindAsk(c, 'nick', c) || c?.type);
/** Connections at a beam's end (they join a beam and a column; the beam is the main member). */
export const isBeamEnd = (c) => !!c && KINDS.get(c.type)?.beamEnd === true;
/** Does it hold that end? One of the user's may only add steel at an end that another connection holds. */
export const holdsEnd = (c) => isBeamEnd(c) && !c.extra?.adds;
/** The members a connection joins, main first (the one whose assembly its plates join). */
export const membersOf = (c) => (KINDS.has(c.type) ? kindAsk(c, 'members', c) : [c.column]);
export const mainOf = (c) => membersOf(c)[0];
/** The members in the order they are stored. */
export const listedMembers = (c) => { const k = KINDS.get(c.type), a = k ? k.ids.map((x) => c[x]) : []; return [...new Set([...a, ...membersOf(c)])].filter(Boolean); };
/** [[member id, end]] as stored. */
export const endsOf = (c) => kindAsk(c, 'ends', c) || [];
/** Which end of member id the connection is on, or null when it is along its length. */
export const endAt = (state, c, id) => kindAsk(c, 'endAt', state, c, id) ?? null;
/** The members and ends of `j` as a row for addConnection of this type (a finder's answer has more in it). */
export const rowOf = (type, j) => ({ type, ...KINDS.get(type).place(j) });
/** The beam ends that have a connection: a Set of 'm1:start'. */
export const takenBeamEnds = (conns) => new Set(conns.filter(holdsEnd).map((c) => c.beam + ':' + c.end));

/** The columns whose foot a base plate, or a connection of the user's, stands under: a Set of their ids. */
export function footed(state) {
  const own = new Map(state.connections.filter((c) => c.type === 'ownfoot' && !c.extra?.adds).map((c) => [c.column + ':' + c.end, c])), out = new Set(state.connections.filter((c) => c.type === 'baseplate').map((c) => c.column));
  if (own.size) for (const m of state.members) if (own.has(m.id + ':' + (m.start[2] <= m.end[2] ? 'start' : 'end'))) out.add(m.id);
  return out;
}

/** The settings a connection has only once they are set, with what they are until then: { name: value }. */
export const laterParams = (type) => ({ ...KINDS.get(type)?.extraEn, ...MORE.get(type)?.params });
/** Of those, the ones that leave the file again when they are put back to it (a build before file version 8 does not know them). */
export const newParams = (type) => MORE.get(type)?.params || {};
/** A connection's settings with every one a generator may read. */
export const allParams = (c) => ({ ...newParams(c.type), ...c.params });
/** One of those settings, read where it is: what every build asks of every connection (its `when`s) without a copy of them all. */
export const setting = (c, k) => (c.params && Object.hasOwn(c.params, k) ? c.params[k] : MORE.get(c.type)?.params[k]);
/** Does this setting say nothing now? */
export function hidden(c, p, k, x) {
  const kind = KINDS.get(c.type); if (!kind) return false;
  return kind.hides(p, k, x) || (MORE.get(c.type)?.hides || []).some((f) => f(p, k, x));
}
/** Does the connection (or the template) hold something a build before file version 8 cannot read? */
export const needsConnVersion = (c) => !FILE_V2.has(c.type) || !!c.extra || !!c.design || Object.keys(newParams(c.type)).some((k) => c.params?.[k] !== undefined);

/** Is a connection or a template of file version 54? */
export const joined = (c) => ['capplate', 'joistseat', 'turnbuckle'].includes(c.type) || (c.type === 'gusset' && !!c.params?.clevis);
export const usesJoined = (state) => state.connections.some(joined) || !!state.connTemplates?.some(joined);

/** Is one of them a cap plate with nothing over it (file version 64)? */
export const hatted = (c) => c.type === 'hatplate';
export const usesHat = (state) => state.connections.some(hatted) || !!state.connTemplates?.some(hatted);

// ---- c.extra and c.design: what a connection has beside its params, only when it has something ----
const EXTRA_MOST = 50000;   // characters
/** { extra?, design? } of a connection as they are stored, from what came (a file, a copy, an edit). `c` has its type, members and params. */
export function cleanFields(c, raw = c) {
  const out = {}, extra = kindHas(c, 'extra'), design = kindHas(c, 'design');
  for (const [k, how] of [['extra', extra], ['design', design]]) {
    const v = how && raw?.[k] && typeof raw[k] === 'object' ? how.clean(raw[k], c) : null;
    if (v && Object.keys(v).length && JSON.stringify(v).length <= EXTRA_MOST) out[k] = structuredClone(v);
  }
  return out;
}
/** c.extra with other ids in it: member(id) and conn(id) → the new id, or undefined. Undefined when nothing is left. */
export function mapExtra(c, { member = (id) => id, conn = (id) => id, footing = (id) => id }) {
  const how = kindHas(c, 'extra');
  if (!c.extra || !how?.mapIds) return c.extra;
  const v = how.mapIds(structuredClone(c.extra), { member, conn, footing });
  return v && Object.keys(v).length ? v : undefined;
}
/** What a template keeps of them: { extra?, design? }. */
export function templateFields(c) {
  const out = {}, x = kindHas(c, 'extra'), d = kindHas(c, 'design');
  const extra = c.extra && x ? (x.template ? x.template(c.extra) : x.mapIds ? null : c.extra) : null, design = c.design && d ? d.template(c.design) : null;
  if (extra && Object.keys(extra).length) out.extra = structuredClone(extra);
  if (design && Object.keys(design).length) out.design = structuredClone(design);
  return out;
}
/** What `to` (a connection, or the row of a new one) gets when it is made like c: { params, extra, design }. */
export function likeOf(c, to) {
  const x = kindHas(c, 'extra'), extra = c.extra ? (x?.like ? x.like(c.extra, c, to) : templateFields(c).extra) : undefined;
  return { params: c.params, extra: extra || undefined, design: c.design };
}
/** What setConnFields gives connection x to have what c has beside its params, x keeping its own forces; null when neither has anything. */
export function likeFields(c, x) {
  if (!c.extra && !c.design && !x.extra) return null;
  const how = templateFields(c).design;
  return { extra: likeOf(c, x).extra, design: how || x.design ? { ...(how || x.design), ...(x.design?.cases ? { cases: x.design.cases } : {}) } : undefined };
}
