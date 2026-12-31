/* SPDX-License-Identifier: Apache-2.0 */
/**
 * clipboard.js — copy and paste for DetailCraft. No DOM.
 *
 *   copyClip(state, refs, { connections, onThem }) → { clip, counts } | null     onThem: the bars placed by hand on the concrete of refs come too, selected or not (every command of the app)
 *       refs = [{ kind: 'member'|'conn'|'footing'|'stair'|'rc'|'rchand', id }]. Members are copied whole (profile, material, ends,
 *       rotation, position, name, holes, copes), with any custom profile they use; footings whole (mat and
 *       starter bars), concrete members with the dapped ends, corbels and bars placed on them by hand, bars placed by hand, bars read from a file, and generic walls ('gwall'). A connection comes along (when `connections` is on) only if every member it joins is
 *       copied — `counts.leftOut` says how many did not. `clip.base` = the lowest corner of everything copied
 *       (min x, min y, min z): Paste puts that point on the grid intersection that is clicked.
 *   readClip(obj) → clip — the clipboard as read back from localStorage is untrusted (another tab, an old
 *       version, someone's hand): format and version checked, then the members, connections, footings and
 *       profiles go through model.js `readModel` field by field (the same checks as opening a file).
 *       Throws a plain message.
 *   pasteInto(tx, clip, offset) → { refs, profilesKept } — inside model.change(): new ids for everything
 *       (members, holes, copes, connections, footings), connections re-pointed at the new members, every point
 *       moved by `offset`. Part and assembly marks are not stored: marks.js numbers them again from the model,
 *       so a copy identical to its original shares its mark (same piece) and a changed one gets the next number.
 *       A named group all of whose pieces are copied comes too, as another group with a name of its own (groups.js).
 *   clipSegments(clip) → [[a, b]] relative to the base (the ghost that follows the pointer while pasting).
 * Stored as JSON in localStorage "detailcraft.clipboard" by the page, so another tab can paste it.
 */
import { isGenTag } from './gen-kinds.js';
import { clipGens, pasteGens } from './gen-make.js';   // a copy of all the steel of a form has its own form
import { boltsWith } from './bolt-holes.js';
import { readModel } from './model.js';
import { t } from './i18n.js';
import { ownerOf, renameWelds } from './hand-welds.js';
import { membersOf, kindAsk, mapExtra } from './conn-kinds.js';
import { carryOwns, bringOwns } from './own-carry.js';   // the connections of the user's its joints are made with
import { stairOutline } from './transform.js';
import { sections3 } from './steelstair/rail-own.js';
import { sectionsOf2 } from './steelstair/stair-rec.js';
import { mapPicked } from './stair-model.js';
import { ANALYSIS_DEFAULTS, cleanAnalysis } from './analysis.js';
import { carryHeld, bringHeld } from './analysis-held.js';   // the supports of the analysis on its members, and which are left out of it
import { add3 as add } from './geom-vec.js';   // shared helpers (0.11 PERF.74; tools/perf/util-copies.mjs)
import { shaped } from './rc/outline.js';
import { rcSpot } from './rc-move.js';
import { moveGeneric, edgesOf, footprint, LIMITS as GWALL } from './gwall.js';
import { MAX_GROUPS, usesGroups, wholeGroups, copyGroups } from './groups.js';
import { MAX_LOOSE } from './rc-detail.js';

export const CLIP_FORMAT = 'detailcraft-clip';
export const CLIP_VERSION = 1, CLIP_SHAPED = 2;   // 2: with a wall with a sloped top or a slab by points, which a build before them would paste level and square: it says it cannot
export const CLIP_GENERIC = 3;   // with generic walls (gwall.js), which a build before them would leave out without a word
const versionOf = (rc, walls) => (walls?.length ? CLIP_GENERIC : rc.some(shaped) ? CLIP_SHAPED : CLIP_VERSION);
export const CLIP_KEY = 'detailcraft.clipboard';
const PLACED_MOST = 50;   // corbels, and dapped ends, that a project holds: their readers take no more
const MAX = { loose: MAX_LOOSE, rc: 5000, hand: 20000, dappedEnds: 50, corbels: 50, edgeWelds: 5000, supports: 5000, leave: 20000, gens: 500, groups: MAX_GROUPS, genericWalls: GWALL.walls, bolts: 20000, ownConns: 200, welds: 20000, members: 20000, connections: 40000, footings: 5000, stairs: 2000, profiles: 500 };

const copy = (o) => JSON.parse(JSON.stringify(o));

export function copyClip(state, refs, { connections = true, onThem: whole = false } = {}) {
  const want = (kind) => new Set(refs.filter((r) => r && r.kind === kind).map((r) => r.id));
  const mIds = want('member'), fIds = want('footing'), cIds = want('conn'), sIds = want('stair');
  const members = state.members.filter((m) => mIds.has(m.id));
  const footings = state.footings.filter((f) => fIds.has(f.id));
  const stairs = (state.stairs || []).filter((x) => sIds.has(x.id));
  const rIds = want('rc'), rc = (state.rc?.elements || []).filter((x) => rIds.has(x.id));   // MW.1506: concrete members, with the details placed on them
  const bIds = want('rchand'), hand = (state.rc?.placed || []).filter((x) => bIds.has(x.id) || (whole && rIds.has(x.host)));   // MW.1513
  const xIds = want('rcbar'), loose = xIds.size ? (state.rc?.loose || []).filter((x) => xIds.has(x.id)) : [];
  const gIds = want('gwall'), generic = gIds.size ? (state.genericWalls || []).filter((x) => gIds.has(x.id)) : [];
  if (!members.length && !footings.length && !stairs.length && !rc.length && !hand.length && !loose.length && !generic.length) return null;
  const edgeWelds = (state.edgeWelds || []).filter((w) => mIds.has(w.on));   // FX.1358
  const onThem = (list) => (list || []).filter((r) => r.host && rIds.has(r.host.el));
  const dappedEnds = onThem(state.dappedEnds), corbels = onThem(state.corbels);
  const inSet = (c) => membersOf(c).every((id) => mIds.has(id));
  const touches = (c) => membersOf(c).some((id) => mIds.has(id)) || cIds.has(c.id);
  const conns = connections ? state.connections.filter((c) => inSet(c) && !(c.extra?.own && !carryOwns(state, [c]).length)) : [];   // one made with a connection of the user's that is gone has nothing to go with
  const leftOut = state.connections.filter((c) => touches(c) && !conns.includes(c)).length;
  const has = new Set([...members, ...conns, ...stairs].map((x) => x.id)), welds = (state.welds || []).filter((w) => w.on.every((id) => has.has(ownerOf(id))));   // a weld put in by hand goes along when both its parts do
  const used = new Set([...members.map((m) => m.profile.toUpperCase()), ...stairs.flatMap((x) => ['stringer', 'railSection', 'postSection2', 'balusterBar', 'postSection', 'crossSection'].map((k) => String(x[k] || '').toUpperCase())), ...stairs.filter((x) => x.gen > 1).flatMap((x) => (x.gen === 3 ? sections3 : sectionsOf2)(x).map((n) => n.toUpperCase()))]);
  const owns = carryOwns(state, conns); for (const d of owns) for (const p of d.pieces) if (p.profile) used.add(p.profile.toUpperCase());
  const profiles = state.profiles.filter((p) => used.has(p.name.toUpperCase()));
  const gens = connections ? clipGens(state, mIds) : [], through = connections ? new Set(boltsWith(state, mIds)) : null, bolts = through ? (state.bolts || []).filter((b) => through.has(b) || mIds.has(b.on)) : [];   // the bolts put in one by one count as connections
  const groups = usesGroups(state) ? wholeGroups(state, new Set([members, footings, stairs, rc, hand, loose, generic].flatMap((l) => l.map((x) => x.id)))) : [];
  const pts = [...members.flatMap((m) => [m.start, m.end]), ...footings.map((f) => [f.x, f.y, f.top]), ...stairs.map((x) => [x.x, x.y, x.z]), ...rc.flatMap(rcPoints), ...hand.flatMap((b) => (b.set ? b.set.path : [b.frame.o])), ...loose.flatMap((b) => b.pts), ...generic.flatMap((w) => [w.a, w.b].map((p) => [...p, w.z0]))];
  const base = [0, 1, 2].map((k) => pts.reduce((v, p) => Math.min(v, p[k]), Infinity));
  const clip = {
    format: CLIP_FORMAT, version: versionOf(rc, generic),
    source: Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8),
    from: state.name, base,
    members: copy(members), connections: copy(conns), footings: copy(footings), stairs: copy(stairs), profiles: copy(profiles), ...(owns.length ? { ownConns: copy(owns) } : {}), ...(welds.length ? { welds: copy(welds) } : {}), ...(gens.length ? { gens } : {}), ...(bolts.length ? { bolts: copy(bolts) } : {}), ...copy(carryHeld(state.analysis, mIds)),
    ...(edgeWelds.length ? { edgeWelds: copy(edgeWelds) } : {}),
    ...(rc.length ? { rc: copy(rc), dappedEnds: copy(dappedEnds), corbels: copy(corbels) } : {}),
    ...(hand.length ? { hand: copy(hand) } : {}),
    ...(loose.length ? { loose: copy(loose) } : {}),
    ...(groups.length ? { groups } : {}),
    ...(generic.length ? { genericWalls: copy(generic) } : {}),
  };
  return { clip, counts: { members: members.length, connections: conns.length, footings: footings.length, stairs: stairs.length, rc: rc.length, hand: hand.length, rcbars: loose.length, ...(generic.length ? { generic: generic.length } : {}), leftOut, plant: new Set(members.filter((m) => m.gen && !isGenTag(m.gen)).map((m) => m.gen.split(':')[0])).size } };   // plant: racks and platforms its members are of: they are copied as members, without the deck and the rails
}

/** The corner points of a concrete member (for the clip's base and ghost). */
function rcPoints(e) {
  if (e.kind === 'beam') return [e.a, e.b];
  if (e.kind === 'column') return [[e.x, e.y, e.z0], [e.x, e.y, e.z1]];
  if (e.kind === 'wall') return [[...e.a, e.z0], [...e.b, e.z1]];
  return [[e.x, e.y, e.z]];
}
function moveRc(e, [dx, dy, dz]) {
  if (e.kind === 'beam') return { ...e, a: add(e.a, [dx, dy, dz]), b: add(e.b, [dx, dy, dz]) };
  if (e.kind === 'column') return { ...e, x: e.x + dx, y: e.y + dy, z0: e.z0 + dz, z1: e.z1 + dz };
  if (e.kind === 'wall') return { ...e, a: [e.a[0] + dx, e.a[1] + dy], b: [e.b[0] + dx, e.b[1] + dy], z0: e.z0 + dz, z1: e.z1 + dz };
  return { ...e, x: e.x + dx, y: e.y + dy, z: e.z + dz };
}

export function readClip(obj) {
  let j = obj;
  if (typeof j === 'string') { try { j = JSON.parse(j); } catch { throw new Error(t('clip.err.not-parts')); } }
  if (!j || typeof j !== 'object' || j.format !== CLIP_FORMAT) throw new Error(t('clip.err.not-parts'));
  if (!Number.isInteger(j.version) || j.version < 1) throw new Error(t('clip.err.no-version'));
  if (j.version > CLIP_GENERIC) throw new Error(t('clip.err.newer'));
  if (!Array.isArray(j.base) || j.base.length !== 3) throw new Error(t('clip.err.no-base'));
  const base = j.base.map(Number);
  if (base.some((n) => !Number.isFinite(n) || Math.abs(n) > 1e7)) throw new Error(t('clip.err.base'));
  const list = (k) => {
    if (j[k] === undefined) return [];
    if (!Array.isArray(j[k])) throw new Error(t('clip.err.damaged', { what: k }));
    if (j[k].length > MAX[k]) throw new Error(t('clip.err.too-many', { what: k }));
    return j[k];
  };
  // the same field-by-field checks as opening a model file
  const { state, warnings } = readModel({
    format: 'detailcraft', version: 1, name: 'Clipboard', grids: { x: [], y: [] }, levels: [{ name: 'Clipboard', z: 0 }],
    members: list('members'), connections: list('connections'), footings: list('footings'), stairs: list('stairs'), profiles: list('profiles'), welds: list('welds'), ownConns: list('ownConns'), gens: list('gens'), bolts: list('bolts'), edgeWelds: list('edgeWelds'), ...(j.groups === undefined ? {} : { groups: list('groups') }), ...(j.genericWalls === undefined ? {} : { genericWalls: list('genericWalls') }), seq: 1,
    ...(list('rc').length || list('hand').length || list('loose').length ? { rc: { elements: list('rc'), placed: list('hand'), loose: list('loose') }, dappedEnds: list('dappedEnds'), corbels: list('corbels') } : {}),
  });
  const held = j.supports || j.leave ? carryHeld(cleanAnalysis({ supports: list('supports'), leave: list('leave') }), new Set(state.members.map((m) => m.id))) : {};
  const rc = state.rc?.elements || [], hand = state.rc?.placed || [], loose = state.rc?.loose || [];
  if (!state.members.length && !state.footings.length && !state.stairs.length && !rc.length && !hand.length && !loose.length && !state.genericWalls) throw new Error(t('clip.err.empty'));
  return {
    format: CLIP_FORMAT, version: versionOf(rc, state.genericWalls),
    source: String(j.source ?? '').replace(/[^\w-]/g, '').slice(0, 40),
    from: String(j.from ?? '').replace(/[\u0000-\u001f\u007f]/g, '').slice(0, 80),
    base, ...held, members: state.members, connections: state.connections, footings: state.footings, stairs: state.stairs, profiles: state.profiles, ...(state.welds ? { welds: state.welds } : {}), ...(state.gens ? { gens: state.gens.map((g) => { const h = j.gens.find((x) => x?.id === g.id)?.hand; return Array.isArray(h) ? { ...g, hand: h.slice(0, 20000).filter((k) => typeof k === 'string' && k.length < 50) } : g; }) } : {}), ...(state.bolts?.length ? { bolts: state.bolts } : {}), ...(state.ownConns ? { ownConns: state.ownConns } : {}), warnings,
    ...(state.edgeWelds ? { edgeWelds: state.edgeWelds } : {}),
    ...(rc.length ? { rc, dappedEnds: state.dappedEnds || [], corbels: state.corbels || [] } : {}),
    ...(hand.length ? { hand } : {}),
    ...(loose.length ? { loose } : {}),
    ...(state.groups ? { groups: state.groups } : {}),
    ...(state.genericWalls ? { genericWalls: state.genericWalls } : {}),
  };
}

export function pasteInto(tx, clip, offset = [0, 0, 0]) {
  const off = offset.map(Number);
  if (off.length !== 3 || off.some((n) => !Number.isFinite(n))) throw new Error(t('clip.err.offset'));
  let profilesKept = 0;
  for (const p of clip.profiles) {
    if (tx.s.profiles.some((x) => x.name.toUpperCase() === p.name.toUpperCase())) profilesKept++;   // the model's own profile of that name wins
    else tx.addProfile(p);
  }
  const ids = new Map(), refs = [];
  for (const m of clip.members) {
    const id = tx.addMember({ ...m, panel: undefined, start: add(m.start, off), end: add(m.end, off) });
    for (const h of m.holes || []) tx.addHole(id, h);
    for (const c of m.cuts || []) tx.addCut(id, c);
    for (const g of m.preps || []) { try { tx.addPrep(id, g); } catch { /* a preparation that no longer fits is left out */ } }   // FX.1153
    ids.set(m.id, id);
    refs.push({ kind: 'member', id });
  }
  // FX.852: welded-on parts go to the copy of their main part; one copied without it comes in loose
  for (const m of clip.members) if (m.attach && ids.has(m.attach)) tx.setAttach([ids.get(m.id)], ids.get(m.attach), m.weld || 0);
  const conns = new Map(), owns = bringOwns(tx, clip.ownConns, clip.connections);
  for (const c of clip.connections) {
    if (!membersOf(c).every((m) => ids.has(m))) continue;
    const q = structuredClone(c); kindAsk(q, 'mapMembers', q, (m) => ids.get(m));
    q.extra = mapExtra(q, { member: (m) => ids.get(m) }); if (q.extra?.own) { const own = owns.get(q.extra.own); if (!own) continue; q.extra = { ...q.extra, own }; }
    const id = tx.addConnection(q); conns.set(c.id, [id, q]);
    refs.push({ kind: 'conn', id });
  }
  const feet = new Map();
  for (const f of clip.footings) {
    const { id: _old, ...rest } = f;
    const id = tx.addFooting({ ...rest, x: f.x + off[0], y: f.y + off[1], top: f.top + off[2] });
    feet.set(f.id, id); refs.push({ kind: 'footing', id });
  }
  for (const [id, q] of conns.values()) { const extra = mapExtra(q, { conn: (k) => conns.get(k)?.[0], footing: (k) => feet.get(k) }); if (extra !== undefined || q.extra) tx.setConnFields(id, { extra }); }   // one that names another of them names its copy; a footing it stands on, the footing's
  for (const x of clip.stairs || []) {
    const { id: _old, ...rest } = x;
    const id = tx.addStair({ ...mapPicked(rest, (k) => ids.get(k)), x: x.x + off[0], y: x.y + off[1], z: x.z + off[2] });
    ids.set(x.id, id);
    refs.push({ kind: 'stair', id });
  }
  const to = (id) => ids.get(id) || conns.get(id)?.[0];
  const welds = (clip.welds || []).filter((q) => q.on.every((id) => to(ownerOf(id)))), more = new Map();
  renameWelds(welds, (own, part) => to(own) + part.slice(own.length)).forEach((w, i) => more.set(welds[i].id, tx.addWeld(w)));
  for (const b of clip.bolts || []) more.set(b.id, tx.addBolt({ ...b, head: add(b.head, off), on: ids.get(b.on) }));
  for (const w of clip.edgeWelds || []) if (ids.has(w.on)) tx.addEdgeWeld({ ...w, on: ids.get(w.on) });
  if (clip.supports || clip.leave) { const A = structuredClone(tx.s.analysis || ANALYSIS_DEFAULTS(t)), by = new Map(tx.s.members.map((m) => [m.id, m])); bringHeld(A, clip, ids, (id) => by.get(id)); tx.s.analysis = A; }
  if (clip.gens?.length) pasteGens(tx, clip.gens.map((g) => ({ ...g, members: clip.members.filter((m) => m.gen?.startsWith(g.id + ':')) })), off, (id) => to(id) || more.get(id));
  // MW.1506: concrete members and, with new ids, the dapped ends and corbels placed on them
  const rcIds = new Map();
  for (const e of clip.rc || []) {
    const { id: old, ...rest } = e;
    const id = tx.addRc(moveRc(rest, off));
    rcIds.set(old, id);
    refs.push({ kind: 'rc', id });
  }
  for (const [key, prefix] of [['dappedEnds', 'de'], ['corbels', 'cb']]) {
    for (const r of clip[key] || []) {
      if (!rcIds.has(r.host?.el)) continue;
      const have = tx.s[key] || [];
      if (have.length >= PLACED_MOST) throw new Error(t('xf.err.fifty', { n: PLACED_MOST }));   // never left out in silence
      let n = 1; while (have.some((x) => x.id === prefix + n)) n++;
      const host = { ...r.host, el: rcIds.get(r.host.el) };
      if (key === 'corbels') host.z += off[2];
      tx.s[key] = [...have, { ...r, id: prefix + n, host }];
    }
  }
  const bars = new Map();   // the copies of the bars placed by hand, of those read from a file and of the generic walls
  // MW.1513: placed bars and sets
  for (const b of clip.hand || []) {
    const { id: _old, host, ...rest } = b;
    const at = (p) => add(p, off);
    const id = tx.addPlaced({ ...rest, ...(host && rcIds.has(host) ? { host: rcIds.get(host) } : {}), frame: { ...b.frame, o: at(b.frame.o) }, ...(b.set ? { set: { ...b.set, path: b.set.path.map(at) } } : {}) });
    bars.set(b.id, id); refs.push({ kind: 'rchand', id });
  }
  // bars read from a file: a copy is not a bar of the element the file named
  if (clip.loose?.length) {
    if ((tx.s.rc?.loose.length || 0) + clip.loose.length > MAX_LOOSE) throw new Error(t('clip.err.too-many', { what: t('app.count.rcbars', { n: clip.loose.length }) }));
    tx.addLoose(clip.loose.map(({ id: _old, host, ...b }) => ({ ...b, pts: b.pts.map((p) => add(p, off)) }))).forEach((id, i) => { bars.set(clip.loose[i].id, id); refs.push({ kind: 'rcbar', id }); });
  }
  for (const w of clip.genericWalls || []) { const { id: old, ...rest } = w, id = tx.addGeneric(moveGeneric(rest, (p) => add(p, off))); bars.set(old, id); refs.push({ kind: 'gwall', id }); }
  if (clip.groups) copyGroups(tx, clip.groups, (id) => ids.get(id) || feet.get(id) || rcIds.get(id) || bars.get(id));
  return { refs, profilesKept };
}

/** Lines to draw for the ghost: member axes, and each footing's top outline (relative to the base). */
export function clipSegments(clip) {
  const b = clip.base, rel = (p) => [p[0] - b[0], p[1] - b[1], p[2] - b[2]];
  const segs = clip.members.map((m) => [rel(m.start), rel(m.end)]);
  for (const f of clip.footings) {
    const a = (f.rotation || 0) * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
    const pt = (u, v) => rel([f.x + u * c - v * s, f.y + u * s + v * c, f.top]);
    const q = [pt(-f.L / 2, -f.B / 2), pt(f.L / 2, -f.B / 2), pt(f.L / 2, f.B / 2), pt(-f.L / 2, f.B / 2)];
    for (let i = 0; i < 4; i++) segs.push([q[i], q[(i + 1) % 4]]);
  }
  for (const x of clip.stairs || []) segs.push(...stairOutline(x).map(([a, c]) => [rel(a), rel(c)]));
  for (const e of clip.rc || []) { const q = rcPoints(e); if (q.length > 1) segs.push([rel(q[0]), rel(q[1])]); }
  for (const h of clip.hand || []) { const q = h.set ? h.set.path : [h.frame.o, add(h.frame.o, h.frame.x.map((v) => v * (h.dims.A || 500)))]; for (let i = 1; i < q.length; i++) segs.push([rel(q[i - 1]), rel(q[i])]); }
  for (const w of clip.genericWalls || []) segs.push(...edgesOf(w).map(([a, c]) => [rel(a), rel(c)]));
  return segs;
}

/** Members already in the model that the pasted ones would sit exactly on (same profile, same ends). */
export function overlaps(state, clip, offset) {
  const key = (m, o) => m.profile + '|' + [...add(m.start, o), ...add(m.end, o)].map((v) => Math.round(v)).join(',');
  const have = new Set(state.members.map((m) => key(m, [0, 0, 0])));
  return clip.members.filter((m) => have.has(key(m, offset))).length;
}
/** Of what was just copied (refs), how many stand exactly where another one does: { members, footings, rc }. */
export function copiesOver(state, refs) {
  const ids = (kind) => new Set(refs.filter((r) => r.kind === kind).map((r) => r.id)), count = (list, own, key) => { if (!own.size) return 0; const there = new Set(list.filter((x) => !own.has(x.id)).map(key)); return list.filter((x) => own.has(x.id) && there.has(key(x))).length; };
  return { members: count(state.members, ids('member'), (m) => m.profile + '|' + [...m.start, ...m.end].map((v) => Math.round(v) + 0).join(',')), footings: count(state.footings, ids('footing'), (f) => [f.x, f.y, f.top].map((v) => Math.round(v) + 0).join(',')), rc: count(state.rc?.elements || [], ids('rc'), rcSpot) };
}
