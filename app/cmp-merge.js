/* SPDX-License-Identifier: Apache-2.0 */
/**
 * cmp-merge.js — one model of two copies that two people worked on from the same start. No DOM. Three-way, thing by thing: what only one of them changed is taken, what both changed the
 * same way is one, and all the rest is asked. Nothing is decided by itself where the two disagree, and nothing goes without being listed.
 *
 *   sameJob(mine, theirs, start) → null | 'uid' | 'start'     may they be merged at all: are they copies of one model (its own number, `uid`)
 *   commonVersion(mine, theirs) → the last version kept with a name that both have (ver-rec.js) | null: the start, when it was kept
 *   ownNumbers(start, mine, theirs, { version, build }) → { state, n }     theirs, with a number of its own for what has the number of another new thing here: before merge3
 *   merge3(start, mine, theirs, choices, { version }) → { state, asks: [ask], open, took: { mine, theirs, both }, log: [{ side, list, id, what }], older, names: [{ list, was, now }] }
 *     choices: Map(ask key → 'mine' | 'theirs' | 'both' | 'keep' | 'drop')     version: the start is a kept version: it does not say what there was of STAY
 *     ask = { key, why, list, id, a (start), m, t, options, choice }      why:
 *       'both'     both changed it, not in the same way         'gone'   one changed it, the other deleted it
 *       'needs'    a joint, a weld or a welded-on piece whose member the other one deleted: keep (the member comes back) or drop
 *       'end'      two joints at one end of a beam              'twice'  both modeled a piece at the same place
 *       'only'     in one copy only, and the start is older than the day the copies went apart: it was made in one, or deleted in the other
 *       'order'    both said something of the same pieces in the shop, and it matters who said it last: q.pieces (cmp-made.js disagree)
 *       'truck'    both sent the same pieces, each on another load: q.pieces (their ids). They left once, so they go off the list of the other load
 *       'sent', 'sent2'   what was sent to production: send-merge.js
 *     open: how many asks have no choice yet (for those the state has `mine`, for now). older: the start is older than that day
 *     names: loads, lots and bundles of theirs that got another name, because yours have that one
 *   The trims of one surface of sheets are one for each edge and do not depend on each other, and its gutters likewise: when both changed only those, and no edge in two ways, all of them are taken.
 *   A piece is asked as a whole: one person's new length and another's new holes, each right on its own, may be wrong together.
 */
import { sameThing } from './cmp-diff.js';
import { memberCost } from './cmp-match.js';
import { STAY, IN_IT } from './ver-rec.js';
import { membersOf, kindAsk, mapExtra } from './conn-kinds.js';
import { into } from './ver-back.js';
import { SHEET_KEYS } from './sheet-state.js';
import { disagree, renamed, withStages } from './cmp-made.js';
import { sameNumbers, apart, numbersOf, sure } from './cmp-renumber.js';
import { randomTag, tagOf, idNumber, TAG_SPAN } from './history/ids.js';
import { withRc } from './state-lists.js';
import { sentOrder } from './bar-list-rec.js';
import { joinSendings } from './send-merge.js';
import { tidyGroups, nextGroupName } from './groups.js';
import { settleCovers } from './cover/cover-rec.js';
import { twiceSent, leftOn, without, freeName, named, mayName } from './load-twice.js';

const KEY = { profiles: (x) => x.name.toUpperCase(), phases: (x) => String(x.n), levels: (x) => x.name, 'grids.x': (x) => x.label, 'grids.y': (x) => x.label, 'rc.meshTypes': (x) => x.name, issues: (x) => x.sheet + '|' + x.rev }, LISTS = ['members', 'connections', 'footings', 'stairs', 'plant', 'gens', 'bolts', 'welds', 'spotWelds', 'edgeWelds', 'dappedEnds', 'corbels', 'profiles', 'phases', 'levels', 'ownConns', 'connTemplates', 'moreGrids', 'workPlanes', 'keptMarks', 'dimEdits', 'backgrounds', 'refModels', 'pointClouds', 'clashRules', 'clashBook', 'topics', 'pictures', 'versions', 'issues', 'prodLog', 'lots', 'bundles', 'loads', 'plateNests', 'reportFormats', 'barLists', 'sendings', 'groups', 'genericWalls', 'masonry', 'covers', 'coverShapes', 'trimShapes', ...SHEET_KEYS];
const NOT = new Set(['format', 'version', 'seq', 'uid', 'copyOf']), clone = (x) => (x === undefined ? undefined : structuredClone(x)), keyOf = (l) => KEY[l] || ((x) => String(x.id));

export function sameJob(mine, theirs, start = null) { return !mine.uid || mine.uid !== theirs.uid ? 'uid' : start && start.uid && start.uid !== mine.uid ? 'start' : null; }
export function commonVersion(mine, theirs) { const has = new Set((theirs.versions || []).map((v) => v.hash)); return (mine.versions || []).filter((v) => has.has(v.hash)).sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0)).at(-1) || null; }

/** Is the start older than the day the copies went apart? Then both have the same things that it has not. */
export function isOlder(B, mine, theirs) {
  const by = (l) => new Map((l || []).map((x) => [x.id, x])), had = by(B.members), here = by(mine.members), there = by(theirs.members), one = (id) => had.has(id) || (here.has(id) && there.has(id) && sameThing(here.get(id), there.get(id)));   // a joint that reads alike may be on two beams with one number
  for (const l of ['members', 'connections']) { const b = by(B[l]), t = by(theirs[l]); for (const x of mine[l] || []) if (t.has(x.id) && (!b.has(x.id) || !sameThing(b.get(x.id), x)) && sameThing(t.get(x.id), x) && (l === 'members' || membersOf(x).every(one))) return true; } return false;
}
/** The other copy with numbers of its own for what it made under a number that another new thing has here: { state, n (how many things) }. Its joints, welds, notes and records go with it. What both seem to have
 *  made at one place gets one too: merge3 asks about it by its place. */
export function ownNumbers(start, mine, theirs, { version = false, build = null } = {}) {
  const opt = { skip: version ? new Set(STAY.filter((k) => k !== 'barLists')) : null, older: isOlder(start, mine, theirs) }, q = sameNumbers(start, theirs, mine, opt), ids = [...q.other, ...(opt.older ? [] : q.unsure.filter((u) => u.list === 'members' && !sure(u.id)))].flatMap((u) => [u.id, ...(u.parts || [])]); if (!ids.length) return { state: theirs, n: 0 };
  const has = new Set([...numbersOf(start), ...numbersOf(mine), ...numbersOf(theirs)]), tags = new Set([0, ...[...has].map((id) => tagOf(idNumber(id)))]); let n = randomTag(tags) * TAG_SPAN;
  const r = apart(start, theirs, mine, ids, (id) => /^[a-z]+-?/.exec(id)[0] + ++n, { ...opt, build }); return { state: r.state, n: r.map.size };
}

export function merge3(start, mine, theirs, choices = new Map(), { version = false } = {}) {
  const alikeIn = sameThing, asks = [], log = [], took = { mine: 0, theirs: 0, both: 0 }, blank = (k) => version && STAY.includes(k) && !(IN_IT.has(k) && k !== 'uid' && k !== 'seq'), B = start;
  const ask = (q) => { const c = choices.get(q.key), choice = q.options.includes(c) ? c : ''; asks.push({ ...q, choice }); return choice; }, note = (side, list, id, what) => { log.push({ side, list, id, what }); if (what !== 'asked') took[side]++; };
  // is the start older than the day the copies went apart? Then both have the same things that it has not
  const older = isOlder(B, mine, theirs);

  // the same piece modeled by both: theirs goes into mine, or stays beside it
  const alias = new Map(); T0: { const b = new Set(B.members.map((x) => x.id)), mm = mine.members.filter((m) => !b.has(m.id)), ids = new Set(mine.members.map((m) => m.id)), tt = theirs.members.filter((m) => !b.has(m.id) && !ids.has(m.id)); if (!mm.length || !tt.length) break T0; const cell = new Map(), k = (p) => p.map((v) => Math.round(v / 4)); for (const m of mm) { const c = k(m.start.map((v, i) => v + m.end[i])); (cell.get(c.join()) || cell.set(c.join(), []).get(c.join())).push(m); } const used = new Set();
    for (const y of tt) { const c = k(y.start.map((v, i) => v + y.end[i])); let hit = null; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (let l = -1; l <= 1; l++) for (const m of cell.get([c[0] + i, c[1] + j, c[2] + l].join()) || []) if (!used.has(m.id) && memberCost(m, y)[0] < 10 && (m.type !== 'plate' || sameThing(m.outline, y.outline)) && (!hit || memberCost(m, y)[0] < memberCost(hit, y)[0])) hit = m; if (!hit) continue; used.add(hit.id); const ch = ask({ key: 'twice:' + hit.id + ':' + y.id, why: 'twice', list: 'members', id: hit.id, other: y.id, a: null, m: hit, t: y, options: ['mine', 'theirs', 'both'] }); if (ch !== 'both') alias.set(y.id, { id: hit.id, use: ch === 'theirs' ? y : null, turned: memberCost(hit, y)[2] }); } }
  const flip = (e) => (e === 'start' ? 'end' : 'start'), as = (id) => alias.get(id)?.id || id, partAs = (id) => { const [o, ...r] = String(id).split('.'); return [as(o), ...r].join('.'); };
  const T = !alias.size ? theirs : { ...renamed(theirs, partAs), members: theirs.members.filter((m) => !alias.has(m.id)).map((m) => (m.attach && alias.has(m.attach) ? { ...m, attach: as(m.attach) } : m)), connections: theirs.connections.map((c) => { const ids = membersOf(c).filter((id) => alias.has(id)); if (!ids.length) return c; const n = clone(c); kindAsk(n, 'mapMembers', n, as); for (const id of ids) if (alias.get(id).turned) { const e = (kindAsk(c, 'ends', c) || []).find(([q]) => q === id); if (e) kindAsk(n, 'setEnd', n, as(id), flip(e[1])); } if (n.extra) { const x = mapExtra(n, { member: as }); if (x) n.extra = x; else delete n.extra; } return n; }), welds: theirs.welds?.map((w) => (w.on.some((id) => alias.has(id.split('.')[0])) ? { ...clone(w), on: w.on.map(partAs), at: { ...clone(w.at), ...(w.at?.part ? { part: partAs(w.at.part) } : {}) } } : w)), ...(theirs.groups ? { groups: theirs.groups.map((g) => (g.of.some((x) => alias.has(x.p)) ? { ...g, of: g.of.map((x) => ({ ...x, p: as(x.p) })) } : g)) } : {}), ...(theirs.covers ? { covers: theirs.covers.map((w) => (w.on?.steel?.some((id) => alias.has(id)) ? { ...w, on: { steel: [...new Set(w.on.steel.map(as))] } } : w)) } : {}), ...Object.fromEntries(['spotWelds', 'edgeWelds', 'bolts'].filter((k) => theirs[k]).map((k) => [k, theirs[k].map((w) => (w.on && partAs(w.on) !== w.on ? { ...w, on: partAs(w.on) } : w)).filter((w, i) => k !== 'edgeWelds' || w === theirs[k][i] || !(mine[k] || []).some((x) => sameThing({ ...x, id: 0 }, { ...w, id: 0 })))])) };

  /** A surface of which both changed only the trims and the gutters: edge by edge. null: one edge in two ways, or something else of it changed too. */
  function trimsOf(a, x, y) {
    const rest = ({ trims, drains, ...r }) => r; if (!sameThing(rest(a), rest(x)) || !sameThing(rest(a), rest(y))) return null; const done = rest(x);
    for (const list of ['trims', 'drains']) {
      const [A, X, Y] = [a, x, y].map((w) => new Map((w[list] || []).map((q) => [q.edge, q]))), alike = (p, q) => (!p && !q) || (!!p && !!q && sameThing(p, q)), out = [];
      for (const k of new Set([...X.keys(), ...Y.keys()])) { const [p, q, r] = [A, X, Y].map((m) => m.get(k)); if (!alike(q, r) && !alike(p, q) && !alike(p, r)) return null; const v = alike(p, q) ? r : q; if (v) out.push(v); }
      if (out.length) done[list] = out;
    }
    return done;
  }

  /** Where a deck on a slab was is written again with every change of its slab, by settleCovers: that is no change of the deck. */
  const noWas = (w) => { if (w?.kind !== 'deck' || !w.on?.slab) return w; const { was, ...r } = w; return r; }, sameSheets = (a, b) => sameThing(noWas(a), noWas(b));
  /** One list, thing by thing: in the order of mine, then what is only theirs. */
  function list(name, b0, m0, t0, no) {
    const sameThing = name === 'covers' ? sameSheets : alikeIn;
    const key = keyOf(name), b = new Map((b0 || []).map((x) => [key(x), x])), t = new Map((t0 || []).map((x) => [key(x), x])), m = new Map((m0 || []).map((x) => [key(x), x])), out = [], one = (id) => {
      const x = m.get(id), y = t.get(id), a = b.get(id), base = { key: name + ':' + id, list: name, id, a: a || null, m: x || null, t: y || null };
      if (x && y) { if (sameThing(x, y)) { if (!a || !sameThing(a, x)) took.both++; return x; } if (a && sameThing(a, x)) { note('theirs', name, id, 'changed'); return y; } if (a && sameThing(a, y)) { note('mine', name, id, 'changed'); return x; } if (name === 'keptMarks' && x.s === y.s) { note('theirs', name, id, 'changed'); return { ...x, ids: [...new Set([...x.ids, ...y.ids])], ...(x.o || y.o ? { o: [...new Set([...(x.o || []), ...(y.o || [])])] } : {}), ...(x.n && x.ids.length === y.ids.length ? {} : { n: undefined }) }; } const both = name === 'covers' && a && trimsOf(a, x, y); if (both) { note('mine', name, id, 'changed'); note('theirs', name, id, 'changed'); return both; } return ask({ ...base, why: 'both', options: ['mine', 'theirs'] }) === 'theirs' ? y : x; }
      const z = x || y, side = x ? 'mine' : 'theirs', other = x ? 'theirs' : 'mine'; if (!z) { took.both++; return null; }
      if (!a) { if (older && !no && (name === 'members' || name === 'connections' || name === 'footings' || name === 'stairs')) { const c = ask({ ...base, why: 'only', options: ['keep', 'drop'], side }); note(side, name, id, c ? (c === 'drop' ? 'gone' : 'added') : 'asked'); return c === 'drop' ? null : z; } note(side, name, id, 'added'); return z; }
      if (sameThing(a, z)) { note(other, name, id, 'gone'); return null; } const c = ask({ ...base, why: 'gone', options: ['mine', 'theirs'], side }); return c === 'theirs' ? y || null : c === 'mine' ? x || null : z;
    };
    for (const id of new Set([...m.keys(), ...t.keys(), ...(no ? [] : b.keys())])) { const v = one(id); if (v) out.push(clone(v)); } return out;
  }
  function value(k, a, x, y, no) { if (sameThing(x, y)) { if (!sameThing(a, x)) took.both++; return x; } if (!no && sameThing(a, x)) { note('theirs', 'settings', k, y === undefined ? 'gone' : 'changed'); return y; } if (!no && sameThing(a, y)) { note('mine', 'settings', k, x === undefined ? 'gone' : 'changed'); return x; } if (no && (x === undefined || y === undefined)) { note(x === undefined ? 'theirs' : 'mine', 'settings', k, 'added'); return x === undefined ? y : x; } return ask({ key: 'settings:' + k, why: 'both', list: 'settings', id: k, a: a ?? null, m: x ?? null, t: y ?? null, options: ['mine', 'theirs'] }) === 'theirs' ? y : x; }

  const S = { format: mine.format, version: mine.version, uid: mine.uid, seq: mine.seq, ...(mine.copyOf ? { copyOf: mine.copyOf } : {}) };
  for (const k of new Set([...Object.keys(mine), ...Object.keys(T), ...Object.keys(B)])) {
    if (NOT.has(k) || k === 'rc') continue; if (k === 'grids') { S.grids = clone(mine.grids || T.grids); continue; } const no = blank(k); if (LISTS.includes(k)) { const l = list(k, no ? [] : B[k], mine[k], T[k], no); if (l.length || Array.isArray(mine[k]) || (Array.isArray(T[k]) && ['footings', 'stairs', 'bolts', 'profiles', 'issues', 'phases'].includes(k))) S[k] = l; if (!l.length && !['members', 'connections', 'footings', 'stairs', 'bolts', 'profiles', 'issues', 'phases', 'levels'].includes(k)) delete S[k]; continue; }
    const v = value(k, no ? undefined : B[k], mine[k], T[k], no); if (v !== undefined) S[k] = clone(v);
  }
  if (mine.rc || T.rc) {   // each element, bar, mesh type and setting by itself
    const [rb, rm, rt] = [B, mine, T].map(withRc), part = (n) => list('rc.' + n, rb[n], rm[n], rt[n], false), rc = { settings: {}, elements: part('elements'), loose: part('loose') }, mesh = part('meshTypes'), placed = part('placed'), touched = value('rc.touched', B.rc?.touched, mine.rc?.touched, T.rc?.touched, false);
    for (const k of new Set([rm, rt].flatMap((r) => Object.keys(r.settings)))) { const v = value('rc.settings.' + k, rb.settings[k], rm.settings[k], rt.settings[k], false); if (v !== undefined) rc.settings[k] = clone(v); }
    if (mesh.length) rc.meshTypes = mesh; if (placed.length) rc.placed = placed; if (touched !== undefined) rc.touched = touched; if (rc.elements.length || rc.loose.length || mesh.length || placed.length || touched) S.rc = rc;
  }
  if (S.grids) { const G = { ...S.grids }; for (const w of ['x', 'y']) { const three = [B, mine, T].map((s) => s.grids?.[w] || []); if (three.some((l) => new Set(l.map((g) => g.label)).size !== l.length)) { G[w] = clone(value('grids.' + w, ...three, false)); continue; } G[w] = list('grids.' + w, B.grids?.[w], mine.grids?.[w], T.grids?.[w], false).sort((p, q) => p.at - q.at); } S.grids = G; }
  const placeIn = (l) => { const at = new Map(); (l || []).forEach((q, i) => { if (!at.has(q.id)) at.set(q.id, i); }); return at; };   // id → where the first with it is
  const inS = alias.size ? placeIn(S.members) : null;
  for (const [y, a] of alias) if (a.use) { const i = inS.get(a.id) ?? -1; if (i >= 0) S.members[i] = { ...clone(a.use), id: a.id }; void y; }
  // the shop's log: what both have, then what each wrote; whose words are the last is asked where it matters
  if (S.prodLog) { const m = new Set((mine.prodLog || []).map((e) => e.id)), t = new Set((T.prodLog || []).map((e) => e.id)), of = (p, q) => S.prodLog.filter((e) => m.has(e.id) === p && t.has(e.id) === q), both = of(true, true), a = of(true, false), y = of(false, true), pieces = disagree(both, a, y); let last = 'mine'; if (pieces.length) last = ask({ key: 'order:prodLog', why: 'order', list: 'prodLog', id: '', a: null, m: a.at(-1), t: y.at(-1), options: ['mine', 'theirs'], pieces }) || 'mine'; S.prodLog = last === 'theirs' ? [...both, ...a, ...y] : [...both, ...y, ...a]; withStages(S, mine, T, B); }
  // a piece leaves once: on whose load?
  if (S.loads) {
    const on = (M) => { const by = new Map((M.loads || []).map((l) => [l.id, leftOn(l)])); return (l, id) => !!by.get(l.id)?.has(id); }, m = on(mine), y = on(T);
    for (const q of twiceSent(S)) { const ids = q.ids.filter((id) => !(m(q.a, id) && m(q.b, id)) && !(y(q.a, id) && y(q.b, id))); if (!ids.length) continue; const own = m(q.a, ids[0]) ? q.a : q.b, other = own === q.a ? q.b : q.a, c = ask({ key: `truck:${own.id}:${other.id}`, why: 'truck', list: 'loads', id: own.id, other: other.id, a: null, m: own, t: other, options: ['mine', 'theirs'], pieces: ids }); if (!c) continue;
      const lose = c === 'mine' ? other.id : own.id; S.loads = S.loads.flatMap((l) => (l.id !== lose ? [l] : [without(l, ids)].filter(Boolean))); }
  }
  // two names that are the same: theirs gets another one, and it is said
  const names = []; for (const k of ['lots', 'bundles', 'loads', 'plateNests', 'reportFormats']) { const own = new Set((mine[k] || []).map((x) => x.id)), low = (x) => x.name.toLowerCase(); for (const x of S[k] || []) { if (own.has(x.id) && (mine[k].find((q) => q.id === x.id).name === x.name)) continue; const others = S[k].filter((q) => q !== x); if (!others.some((q) => low(q) === low(x))) continue; if (!mayName(k, x)) { names.push({ list: k, was: x.name, now: null }); continue; } const now = freeName(x.name, others.map((q) => q.name)); names.push({ list: k, was: x.name, now }); S[k] = S[k].map((q) => (q === x ? named(k, x, now) : q)); } }
  S.levels?.sort((a, b) => a.z - b.z); S.phases?.sort((a, b) => a.n - b.n); if (S.barLists) sentOrder(S.barLists); if (S.issues) S.issues.sort((a, b) => (a.sheet === b.sheet ? (a.rev.length - b.rev.length || (a.rev < b.rev ? -1 : 1)) : 0) || String(a.date).localeCompare(String(b.date)));

  // ---- what no longer fits together: each thing was right in its own copy ----
  const places = new Map(), first = (l, id) => { if (!l) return undefined; let at = places.get(l); if (!at) places.set(l, at = placeIn(l)); return l[at.get(id)]; };   // in the lists of the three copies, which stay as they are
  const back = (id) => first(mine.members, id) || first(T.members, id) || first(B.members, id);
  const have = new Set(S.members.map((m) => m.id)), needs = (list, x, ids) => { const lost = ids.filter((id) => !have.has(id) && back(id)); if (!ids.some((id) => !have.has(id))) return true; if (!lost.length) return false; const c = ask({ key: 'needs:' + list + ':' + x.id, why: 'needs', list, id: x.id, a: null, m: first(mine[list], x.id) || null, t: first(T[list], x.id) || null, options: ['keep', 'drop'], lost }); if (c === 'drop') return false; for (const id of lost) { S.members.push(clone(back(id))); have.add(id); } return true; };
  for (let i = 0; i < S.members.length; i++) { const m = S.members[i]; if (m.attach && !needs('members', m, [m.attach])) { delete m.attach; delete m.weld; delete m.role; } }
  S.connections = S.connections.filter((c) => needs('connections', c, membersOf(c)));
  // a member that stays though one of them deleted it: what went with it there, and only because of it, stays too
  const inB = new Set(B.members.map((m) => m.id)), lostIn = (M) => { const has = new Set(M.members.map((m) => m.id)); return (id) => inB.has(id) && !has.has(id); }, lostMine = lostIn(mine), lostT = lostIn(T), self = { get: (id) => id }, byId = (l) => new Map((l || []).map((q) => [q.id, q]));
  const wayBack = (k, of) => { const here = byId(S[k]), m = byId(mine[k]), t = byId(T[k]), inBase = placeIn(B[k]), joints = new Set(S.connections.map((c) => c.id)); for (const a of B[k] || []) { if (here.has(a.id)) continue; const x = m.get(a.id), y = t.get(a.id); if (!x === !y || !sameThing(a, x || y)) continue; const gone = x ? lostT : lostMine, ids = of(a); if (!ids.some(gone) || !ids.every((id) => have.has(id) || joints.has(id))) continue; const z = clone(x || y), said = goneSaid.get(k + ' ' + a.id); into(S[k] ||= [], z, B[k], a.id, self, inBase); here.set(a.id, z); if (k === 'members') have.add(a.id); if (k === 'connections') joints.add(a.id); if (said) { took[said.side]--; unsaid.add(said); } } };
  const goneSaid = new Map(log.filter((q) => q.what === 'gone').reverse().map((q) => [q.list + ' ' + q.id, q])), unsaid = new Set();
  if (S.members.some((m) => lostMine(m.id) || lostT(m.id))) { wayBack('members', (m) => (m.attach ? [m.attach] : [])); wayBack('connections', membersOf); wayBack('welds', (w) => w.on.map((id) => id.split('.')[0])); wayBack('edgeWelds', (w) => [w.on]); wayBack('bolts', (b) => (b.on ? [b.on] : [])); if (unsaid.size) { const rest = log.filter((q) => !unsaid.has(q)); log.length = 0; for (const q of rest) log.push(q); } }
  const held = new Map(), out = new Set(); for (const c of S.connections) for (const k of kindAsk(c, 'takes', c) || []) { const o = held.get(k); if (!o || out.has(o.id)) { held.set(k, c); continue; } const m = first(mine.connections, o.id) ? o : c, y = m === o ? c : o; if (out.has(c.id)) continue; const ch = ask({ key: 'end:' + [o.id, c.id].sort().join(':'), why: 'end', list: 'connections', id: m.id, other: y.id, a: null, m, t: y, options: ['mine', 'theirs'] }), go = ch === 'theirs' ? m : y; out.add(go.id); held.set(k, go === m ? y : m); }
  if (out.size) S.connections = S.connections.filter((c) => !out.has(c.id));
  if (S.welds) { const has = new Set([...S.members, ...S.connections, ...(S.stairs || []), ...(S.plant || [])].map((x) => x.id)); S.welds = S.welds.filter((w) => { if (w.on.every((id) => has.has(id.split('.')[0]))) return true; note('mine', 'welds', w.id, 'gone'); return false; }); const nos = new Set(); let top = S.welds.reduce((n, q) => Math.max(n, q.no || 0), 0); for (const w of S.welds) { if (nos.has(w.no)) w.no = ++top; nos.add(w.no); } if (!S.welds.length) delete S.welds; }
  if (S.edgeWelds) { S.edgeWelds = S.edgeWelds.filter((w) => have.has(w.on) || (note('mine', 'edgeWelds', w.id, 'gone'), false)); if (!S.edgeWelds.length) delete S.edgeWelds; }
  for (const b of S.bolts || []) if (b.on && !have.has(b.on)) delete b.on;   // it stays where it is, tied to nothing
  // a dapped end or a corbel whose beam or column is gone is on nothing; a beam end has one dapped end
  { const els = new Set((S.rc?.elements || []).map((e) => e.id)), ends = new Map(), off = (r) => { delete r.host; };
    for (const r of [...(S.dappedEnds || []), ...(S.corbels || [])]) if (r.host && !els.has(r.host.el)) off(r);
    for (const r of S.dappedEnds || []) if (r.host) { const k = r.host.el + ':' + r.host.end, o = ends.get(k); if (!o) ends.set(k, r); else if (ask({ key: 'end:dap:' + o.id + ':' + r.id, why: 'end', list: 'dappedEnds', id: o.id, other: r.id, a: null, m: clone(o), t: clone(r), options: ['mine', 'theirs'] }) === 'theirs') { off(o); ends.set(k, r); } else off(r); } }
  { const tags = new Set([...(S.gens || []), ...(S.plant || [])].map((g) => g.id)); for (const m of S.members) if (m.gen && !tags.has(m.gen.split(':')[0])) delete m.gen; const used = new Set((S.phases || []).map((p) => p.n)); for (const x of [...S.members, ...(S.footings || []), ...(S.stairs || []), ...(S.genericWalls || []), ...(S.masonry || []), ...(S.covers || [])]) if (x.phase && !used.has(x.phase)) { used.add(x.phase); S.phases.push({ n: x.phase, name: '' }); } S.phases?.sort((a, b) => a.n - b.n); }
  if (S.covers) {   // surfaces of sheets: a shape that one is made of stays, and one whose host is gone stays where it was
    for (const { shape } of S.covers) if (/^l\d/.test(shape) && !S.coverShapes?.some((q) => q.id === shape)) { const q = first(mine.coverShapes, shape) || first(T.coverShapes, shape) || first(B.coverShapes, shape); if (q) (S.coverShapes ||= []).push(clone(q)); }
    for (const { trim } of S.covers.flatMap((w) => w.trims || [])) if (/^l\d/.test(trim) && !S.trimShapes?.some((q) => q.id === trim)) { const q = first(mine.trimShapes, trim) || first(T.trimShapes, trim) || first(B.trimShapes, trim); if (q) (S.trimShapes ||= []).push(clone(q)); }   // nor does a trim of the project go that an edge has
    settleCovers(S);
  }
  if (S.groups) {   // the named groups: of a piece that both put in one, the older group keeps it; and no two have one name
    tidyGroups(S); const own = new Map((mine.groups || []).map((g) => [g.id, g.name]));
    for (const g of S.groups || []) { if (own.get(g.id) === g.name) continue; const others = S.groups.filter((x) => x.id !== g.id), now = nextGroupName(others, g.name); if (now !== g.name) { names.push({ list: 'groups', was: g.name, now }); S.groups = S.groups.map((x) => (x.id === g.id ? { ...x, name: now } : x)); } }
  }
  if (S.sendings) names.push(...joinSendings(S, mine, T, ask));   // what was sent to production
  return { state: S, asks, open: asks.filter((q) => !q.choice).length, took, log, older, names };
}

/** The texts of the other copy that the merged state names (issued sheets, pictures, files, versions), put in this model's stores. */
export function carryTexts(model, other, state) {
  const said = JSON.stringify([state.issues, state.pictures, state.backgrounds, state.refModels, state.topics, state.versions, state.ids, state.sendings].map((x) => x || 0)), hashes = new Set(said.match(/cc53-[0-9a-f]{14}/g) || []); let lost = 0;
  for (const h of hashes) { let ok = false; for (const k of ['issueCopies', 'pictureSrcs', 'refFiles', 'idsTexts']) { if (model[k].has(h)) { ok = true; continue; } const x = other[k].get(h); if (x) { model[k].put(x); ok = true; } } if (!ok) lost++; }
  for (const h of other.namedCopies?.() || []) if (!model.issueCopies.has(h) && other.issueCopies.get(h)) model.issueCopies.put(other.issueCopies.get(h)); return lost;
}
