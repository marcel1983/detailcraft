/* SPDX-License-Identifier: Apache-2.0 */
/**
 * ver-back.js — bringing back what a version has: all of it, or the pieces that were picked. No DOM. The answer is a whole state, worked out before anything is touched; it is read as a
 * file is and refused when something of it would be lost.
 *
 *   planWhole(now, old) → state                 `old` in place of `now`, but for what stays as it is today (ver-rec.js STAY)
 *   planPicked(now, old, rows, match, newId) → { state, also: [rows], notes: [{ k, n, names? }] }
 *     rows: of a comparison (cmp-diff.js) with `old` as what was before; match: its R.match; newId(prefix) → an id nobody has
 *     also: rows nobody picked that have to come too (the members of a joint, the main part of a built-up piece)
 *     notes: 'joints-gone' joints that go because their member does · 'joints-left' joints the version had on a member that comes back, which nobody picked · 'joints-replaced' joints of today at an end that a joint brought back takes · 'profile' a section with the same name and other sizes:
 *       today's is used · 'own' the same of the user's connections · 'weld' welds whose parts are not there · 'form' forms, which only come back with the whole version · 'free' pieces welded to one that goes
 *   putState(tx, next)                          makes it the model, in the edit that is open
 *   checked(next, readModel, over) → next       throws with a plain message when a file with it would not come back as it is
 */
import { STAY } from './ver-rec.js';
import { SHEET_KEYS } from './sheet-state.js';
import { membersOf, kindAsk, mapExtra } from './conn-kinds.js';
import { sameThing } from './cmp-diff.js';
import { getProfile, cleanCustom } from './profiles.js';
import { tidyGroups, nextGroupName } from './groups.js';
import { settleCovers } from './cover/cover-rec.js';
import { t } from './i18n.js';

const clone = (x) => structuredClone(x), COUNTED = ['members', 'connections', 'footings', 'stairs', 'bolts', 'plant', 'gens', 'welds', 'profiles', 'ownConns', 'levels', 'moreGrids', 'workPlanes', 'groups', 'genericWalls', 'masonry', 'covers', 'coverShapes', 'trimShapes'];
export function planWhole(now, old) {
  const out = {}; for (const k of Object.keys(now)) if (STAY.includes(k) || k === 'format' || k === 'version') out[k] = clone(now[k]); for (const k of Object.keys(old)) if (!STAY.includes(k) && k !== 'format' && k !== 'version') out[k] = clone(old[k]); return out;
}
/** The ids in use. The parts of the state that only speak of pieces (a load, a note on a drawing) say the ids of others: their own count, those not, so a piece that comes back has its number again. */
const SPEAKS = new Set([...SHEET_KEYS, 'dimEdits', 'sheetSetup']);
const everyId = (s) => { const out = new Set(), walk = (v) => { if (Array.isArray(v)) v.forEach(walk); else if (v && typeof v === 'object') { if (typeof v.id === 'string') out.add(v.id); for (const k in v) if (typeof v[k] === 'object') walk(v[k]); } }; for (const [k, v] of Object.entries(s)) if (STAY.includes(k) || SPEAKS.has(k)) { for (const x of Array.isArray(v) ? v : []) if (typeof x?.id === 'string') out.add(x.id); } else walk(v); return out; };

/** Back where it was in the list, after the one it came after: of two joints that share bolts, the first has them (build.js). */
export function into(list, x, was, id, map, place = null) { let i = place ? place.get(id) ?? -1 : was.findIndex((q) => q.id === id), at = -1; while (--i >= 0 && at < 0) { const to = map.get(was[i].id); if (to) at = list.findIndex((q) => q.id === to); } list.splice(at + 1, 0, x); }
export function planPicked(now, old, picked, match, newId) {
  const next = clone(now), ids = everyId(now), notes = new Map(), also = [], want = new Set(picked), note = (k, name) => { const e = notes.get(k) || notes.set(k, { k, n: 0, names: [] }).get(k); e.n++; if (name && e.names.length < 12) e.names.push(name); };
  const all = match.rows || picked, goneM = new Map(all.filter((r) => r.list === 'members' && r.state === 'gone').map((r) => [r.was, r])), pull = (id) => { const r = goneM.get(id); if (r && !want.has(r)) { want.add(r); also.push(r); if (r.a.attach) pull(r.a.attach); } };
  for (const r of [...want]) { if (r.list === 'connections' && r.state !== 'added') for (const id of membersOf(r.a)) pull(id); if (r.list === 'members' && r.a?.attach) pull(r.a.attach); }
  const L = (k) => [...want].filter((r) => r.list === k), idOf = new Map(match.memberOf), connOf = new Map(match.connOf), feet = new Map((match.lists.footings?.pairs || []).map((p) => [p.a.id, p.b.id])), give = (id, p) => { if (id && !ids.has(id)) { ids.add(id); return id; } let v; do v = newId(p); while (ids.has(v)); ids.add(v); return v; };
  for (const r of L('members')) if (r.state === 'gone') idOf.set(r.was, give(r.was, 'm')); for (const r of L('connections')) if (r.state === 'gone') connOf.set(r.was, give(r.was, 'j')); for (const r of L('footings')) if (r.state === 'gone') feet.set(r.was, give(r.was, 'f'));
  const part = (id) => { const [o, ...q] = String(id).split('.'), n = idOf.get(o) || connOf.get(o) || (/^[mj]/.test(o) ? null : o); return n && [n, ...q].join('.'); };

  // what goes: pieces there were none of
  const out = new Set(L('members').filter((r) => r.state === 'added').map((r) => r.id)); if (out.size) next.members = next.members.filter((m) => !out.has(m.id)); for (const m of next.members) if (m.attach && out.has(m.attach)) { delete m.attach; delete m.weld; delete m.role; note('free'); }
  const drop = new Set(L('connections').filter((r) => r.state === 'added').map((r) => r.id)); for (const c of next.connections) if (!drop.has(c.id) && membersOf(c).some((id) => out.has(id))) { drop.add(c.id); note('joints-gone', c.id); }
  // the members, with their own sections
  const section = (name) => { const a = (old.profiles || []).find((p) => p.name.toUpperCase() === String(name).toUpperCase()); if (!a) return; const b = (next.profiles || []).find((p) => p.name.toUpperCase() === a.name.toUpperCase()); if (!b && getProfile(a.name) && !cleanCustom(a).ok) note('profile', a.name); else if (!b) (next.profiles ||= []).push(clone(a)); else if (!sameThing(a, b)) note('profile', a.name); }, phase = (n) => { if (n && !next.phases.some((p) => p.n === n)) { next.phases.push(clone((old.phases || []).find((p) => p.n === n) || { n, name: '' })); next.phases.sort((a, b) => a.n - b.n); } };
  const tagged = new Set([...(next.gens || []), ...(next.plant || [])].map((g) => g.id)), nested = (l, mine) => (l || []).map((h) => (h.id && ids.has(h.id) && !mine.has(h.id) ? { ...h, id: give('', h.id[0]) } : h));
  for (const r of L('members')) {
    if (r.state === 'added') continue; const m = clone(r.a), here = r.state === 'changed' ? next.members.findIndex((x) => x.id === r.id) : -1, mine = new Set([...(r.b?.holes || []), ...(r.b?.cuts || []), ...(r.b?.preps || [])].map((h) => h.id)); m.id = r.state === 'changed' ? r.id : idOf.get(r.was); m.holes = nested(m.holes, mine); m.cuts = nested(m.cuts, mine); if (m.preps) m.preps = nested(m.preps, mine);
    if (m.attach) { const to = idOf.get(m.attach); if (to && next.members.some((x) => x.id === to) || to && L('members').some((q) => idOf.get(q.was) === to)) m.attach = to; else { delete m.attach; delete m.weld; delete m.role; note('free'); } } if (m.gen && !tagged.has(m.gen.split(':')[0])) delete m.gen; section(m.profile); phase(m.phase); if (here >= 0) next.members[here] = m; else into(next.members, m, old.members, r.was, idOf);
  }
  // the joints; one of today that holds the same end gives way
  for (const r of L('connections')) {
    if (r.state === 'added') continue; let c = clone(r.a); kindAsk(c, 'mapMembers', c, (id) => idOf.get(id) || id); c.id = r.state === 'changed' ? r.id : connOf.get(r.was); if (match.turned?.size) for (const id of membersOf(r.a)) if (match.turned.has(id) && !L('members').some((q) => q.was === id)) { const e = (kindAsk(r.a, 'ends', r.a) || []).find(([q]) => q === id); if (e) kindAsk(c, 'setEnd', c, idOf.get(id) || id, e[1] === 'start' ? 'end' : 'start'); }
    if (c.extra) { const own = (old.ownConns || []).find((d) => d.id === c.extra.own); if (own) { const b = (next.ownConns || []).find((d) => d.id === own.id || d.name === own.name); if (!b) (next.ownConns ||= []).push(clone(own)); else { c.extra.own = b.id; if (!sameThing({ ...own, id: 0 }, { ...b, id: 0 })) note('own', own.name); } } const x = mapExtra(c, { member: (id) => idOf.get(id) || (next.members.some((m) => m.id === id) ? id : undefined), conn: (id) => connOf.get(id), footing: (id) => feet.get(id) }); if (x) c.extra = x; else delete c.extra; }
    if (!membersOf(c).every((id) => next.members.some((m) => m.id === id))) { note('joints-gone', c.id); continue; }
    const takes = new Set(kindAsk(c, 'takes', c) || []); for (const o of next.connections) if (o.id !== c.id && !drop.has(o.id) && (kindAsk(o, 'takes', o) || []).some((k) => takes.has(k)) && !L('connections').some((q) => q.state === 'changed' && q.id === o.id)) { drop.add(o.id); note('joints-replaced', o.id); }
    const at = next.connections.findIndex((x) => x.id === c.id); if (at >= 0) next.connections[at] = c; else into(next.connections, c, old.connections, r.was, connOf);
  }
  const back = new Set(L('members').filter((r) => r.state === 'gone').map((r) => r.was)); for (const r of all) if (r.list === 'connections' && r.state === 'gone' && !want.has(r) && membersOf(r.a).some((id) => back.has(id))) note('joints-left', r.was);
  if (drop.size) next.connections = next.connections.filter((c) => !drop.has(c.id));
  if (next.welds) { const have = new Set([...next.members, ...next.connections, ...(next.stairs || []), ...(next.plant || [])].map((x) => x.id)), was = next.welds.length; next.welds = next.welds.filter((w) => w.on.every((id) => have.has(String(id).split('.')[0]))); for (let i = next.welds.length; i < was; i++) note('weld'); }

  // the other lists, one thing at a time; the groups last, for they name the generic walls and the surfaces of sheets; these after what they stand on
  const walls = new Map((match.lists.genericWalls?.pairs || []).map((p) => [p.a.id, p.b.id])), twins = (k) => (match.lists[k]?.pairs || []).map((p) => [p.a.id, p.b.id]), slabs = new Map(twins('rc')), shapes = new Map(twins('coverShapes')), bent = new Map(twins('trimShapes')), forms = new Map(twins('gens')), late = (r) => (r.list === 'groups' ? 2 : r.list === 'covers' ? 1 : 0);
  const madeBack = (k, ids) => (id) => { const q = (old[k] || []).find((x) => x.id === id), have = q && (next[k] || []).some((x) => x.id === ids.get(id)); if (q && !have) { const x = { ...clone(q), id: give(id, 'l') }; (next[k] ||= []).push(x); ids.set(id, x.id); } return ids.get(id) || id; }, shapeBack = madeBack('coverShapes', shapes), trimBack = madeBack('trimShapes', bent);
  for (const [was, now2] of [...twins('covers'), ...twins('masonry')]) walls.set(was, now2);
  for (const r of [...want].sort((p, q) => late(p) - late(q))) {
    const k = r.list; if (k === 'members' || k === 'connections') continue; if (k === 'gens' || k === 'plant') { note('form'); continue; }
    if (k === 'settings') { if (r.id === 'rc') { if (old.rc) next.rc = { ...clone(next.rc || {}), ...(old.rc.settings ? { settings: clone(old.rc.settings) } : {}), elements: next.rc?.elements || [], loose: clone(old.rc.loose || []), placed: clone(old.rc.placed) }; else if (next.rc) Object.assign(next.rc, { loose: [], placed: undefined }); if (next.rc && !next.rc.placed) delete next.rc.placed; } else if (old[r.id] === undefined) delete next[r.id]; else next[r.id] = clone(old[r.id]); continue; }
    if (k === 'grids') { const l = next.grids[(r.a || r.b).axis], bare = ({ axis, ...g }) => clone(g); if (r.b) { const i = l.findIndex((g) => g.label === r.b.label); if (r.a) l[i] = bare(r.a); else l.splice(i, 1); } else l.push(bare(r.a)); l.sort((a, b) => a.at - b.at); continue; }
    const box = k === 'rc' ? (next.rc ||= (({ placed, ...r }) => ({ ...clone(r), elements: [], loose: [] }))(old.rc || {})) : next, key = k === 'rc' ? 'elements' : k, l = (box[key] ||= []), same = (a, b) => (b.id !== undefined ? a.id === b.id : k === 'phases' ? a.n === b.n : a.name === b.name), i = r.b ? l.findIndex((x) => same(x, r.b)) : -1;
    if (!r.a) { if (k === 'phases' && [...next.members, ...next.footings].some((x) => x.phase === r.b.n)) continue; if (k === 'levels' && l.length < 2) continue; if (i >= 0) l.splice(i, 1); if (!l.length && box === next && !['footings', 'stairs', 'bolts', 'profiles'].includes(k)) delete next[key]; continue; }
    const x = clone(r.a); if (r.b?.id !== undefined) x.id = r.b.id; else if (x.id !== undefined) x.id = k === 'footings' ? feet.get(r.was) || give(x.id, 'f') : give(x.id, String(x.id)[0]); if (k === 'welds') { const on = x.on.map(part); if (!on.every(Boolean) || !on.every((id) => [...next.members, ...next.connections, ...(next.stairs || [])].some((q) => q.id === id.split('.')[0]))) { note('weld'); continue; } x.on = on; if (x.at?.part) x.at.part = part(x.at.part) || x.at.part; if (r.b) x.no = r.b.no; else if (!x.no || l.some((w) => w.no === x.no)) x.no = 1 + Math.max(0, ...l.map((w) => w.no || 0)); }
    if (k === 'genericWalls' || k === 'masonry') walls.set(r.was, x.id); if (k === 'rc') slabs.set(r.was, x.id); if (k === 'coverShapes') shapes.set(r.was, x.id); if (k === 'trimShapes') bent.set(r.was, x.id);
    if (k === 'covers') { walls.set(r.was, x.id); x.shape = shapeBack(x.shape); if (x.trims) x.trims = x.trims.map((q) => ({ ...q, trim: trimBack(q.trim) })); const { on } = x; if (on) x.on = on.gen ? { ...on, gen: forms.get(on.gen) || on.gen } : on.slab ? { slab: slabs.get(on.slab) || on.slab } : { steel: on.steel.map((id) => idOf.get(id) || id) }; }
    if (k === 'groups') { x.of = x.of.map((q) => ({ p: idOf.get(q.p) || feet.get(q.p) || walls.get(q.p) || q.p })); const mine = new Set(x.of.map((q) => q.p)); l.forEach((g, n) => { if (n !== i) l[n] = { ...g, of: g.of.filter((q) => !mine.has(q.p)) }; }); x.name = nextGroupName(l.filter((g, n) => n !== i), x.name); }
    if (x.phase) phase(x.phase); if (i >= 0) l[i] = x; else l.push(x); if (k === 'levels') l.sort((a, b) => a.z - b.z); if (k === 'phases') l.sort((a, b) => a.n - b.n);
  }
  const here = new Set(next.members.map((m) => m.id)), stands = new Set((next.rc?.elements || []).map((e) => e.id)), at = (id) => (idOf.has(id) && here.has(idOf.get(id)) ? idOf.get(id) : here.has(id) ? id : undefined);
  if ([...want].some((r) => r.list === 'settings' && r.id === 'edgeWelds') && next.edgeWelds) next.edgeWelds = next.edgeWelds.map((w) => ({ ...w, on: at(w.on) }));
  if (next.edgeWelds) { next.edgeWelds = next.edgeWelds.filter((w) => here.has(w.on)); if (!next.edgeWelds.length) delete next.edgeWelds; }
  for (const b of next.bolts || []) if (b.on && !here.has(b.on)) { const on = at(b.on); if (on) b.on = on; else delete b.on; }
  for (const k of ['dappedEnds', 'corbels']) for (const r of next[k] || []) if (r.host && !stands.has(r.host.el)) delete r.host;
  settleCovers(next); tidyGroups(next); if (!next.connRules) for (const c of next.connections) delete c.by;   // of rules that are not here
  return { state: next, also, notes: [...notes.values()] };
}
export function checked(next, readModel, last) {
  let back; try { back = readModel({ ...next, version: last }).state; } catch (e) { throw new Error(t('ver.err.check', { why: e.message })); }
  for (const k of COUNTED) { const n = next[k]?.length || 0, m = back[k]?.length || 0; if (m < n) throw new Error(t('ver.err.check', { why: t('ver.err.lost', { n: n - m, what: t('cmp.l.' + k) }) })); } const ids = new Set(next.connections.map((c) => c.id)); if (ids.size !== next.connections.length || new Set(next.members.map((m) => m.id)).size !== next.members.length) throw new Error(t('ver.err.check', { why: t('ver.err.twice') })); return next;
}
export function putState(tx, next) { const s = tx.s; for (const k of Object.keys(s)) if (next[k] === undefined && k !== 'seq') delete s[k]; for (const [k, v] of Object.entries(next)) if (k !== 'seq' && !sameThing(s[k], v)) s[k] = v; }
