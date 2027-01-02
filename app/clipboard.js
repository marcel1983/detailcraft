/* SPDX-License-Identifier: Apache-2.0 */
/**
 * clipboard.js — copy and paste for DetailCraft. No DOM.
 *
 *   copyClip(state, refs, { connections, onThem }) → { clip, counts } | null     onThem: the bars placed by hand on the concrete of refs come too, selected or not (every command of the app)
 *       refs = [{ kind: 'member'|'conn'|'footing'|'stair'|'rc'|'rchand', id }]. Members are copied whole (profile, material, ends,
 *       rotation, position, name, holes, copes), with any custom profile they use; footings whole (mat and
 *       starter bars), concrete members with the dapped ends, corbels and bars placed on them by hand, bars placed by hand, bars read from a file, generic walls ('gwall'), and surfaces of sheets ('cover'), which also come with all of what they stand on.
 *       The bolts, spot welds and edge welds tied to a copied plate (their `on`) come along, and so, with the connections, do the bolts that go through copied members only; a loose bolt
 *       on no copied plate stays, and a spot weld on a plate that a connection or a stair makes is counted in `counts.spotsLeft`. A connection comes along (when `connections` is on) only if every member it joins is
 *       copied — `counts.leftOut` says how many did not. `clip.base` = the lowest corner of everything copied
 *       (min x, min y, min z): Paste puts that point on the grid intersection that is clicked.
 *   readClip(obj) → clip — the clipboard as read back from localStorage is untrusted (another tab, an old
 *       version, someone's hand): format and version checked, then the members, connections, footings and
 *       profiles go through model.js `readModel` field by field (the same checks as opening a file).
 *       Throws a plain message.
 *   notHeld(clip, back) → Set of the ids of the pieces of the clip that readClip (back) lost or changed: Cut leaves them where they are.
 *   heldRefs(clip) → the refs of every piece in the clip: what Cut takes away.
 *   removeRefs(tx, refs, whole) — inside model.change(): what Delete and Cut take out of the model.
 *   tiesOf(state), tiesLost(before, state, clip) → { joints, plates, stairs }: the welds and bolts that a cut took away and the clip has not, the base plates that stay without their footing, and the
 *       stairs that are apart from a member they are fixed to.
 *   leaveHome(state, clip) → home     asked before the cut: where each piece was in its list, and what it was tied to; home.left(state), after it, looks at what stayed and lost something.
 *   isBack(state, clip, ids) → are the bars that a file named, once cut, on their way back into another window or project, and not there already (as themselves or as ids, what was pasted before)?
 *   pasteInto(tx, clip, offset, { back, home, near }) → { refs, profilesKept } — inside model.change(): new ids for everything
 *       (members, holes, copes, connections, footings), connections re-pointed at the new members, every point
 *       moved by `offset`, tied bolts and welds on the copy's own plate (more welds than a model holds: an error).
 *       Part and assembly marks are not stored: marks.js numbers them again from the model,
 *       so a copy identical to its original shares its mark (same piece) and a changed one gets the next number.
 *       A named group all of whose pieces are copied comes too, as another group with a name of its own (groups.js); after a cut the name is free, so it keeps it.
 *       back: the clip was cut (clip.cut) and its pieces are nowhere now, so these are the pieces themselves: bars read from a file still say the element that the file named.
 *       home: they come back into the model they were cut from. They keep their ids and their places in the lists, so that what names them (accepted problems, the shop's log, a copy that is brought back)
 *       finds them, and what goes by the order of the lists is as it was.
 *       near: to the very place, too: what was tied to them, or they to it, is tied again if it is still there: a bar on its element, a base plate on its footing, a stair on its members, a bolt to its member.
 *   cutTied(tx, ids) — Cut (removeRefs, whole): the bolts and spot welds tied to the members that are cut go too (they are in the clip).
 *   spotsLeftText(counts) — the sentence about spot welds that were left out, or ''.
 *   clipSegments(clip) → [[a, b]] relative to the base (the ghost that follows the pointer while pasting).
 * Stored as JSON in localStorage "detailcraft.clipboard" by the page, so another tab can paste it.
 */
import { isGenTag, usesWindows } from './gen-kinds.js';
import { clipGens, pasteGens } from './gen-make.js';   // a copy of all the steel of a form has its own form
import { boltsWith, boltsHeld } from './bolt-holes.js';
import { readModel } from './model.js';
import { t } from './i18n.js';
import { ownerOf, renameWelds } from './hand-welds.js';
import { membersOf, kindAsk, mapExtra } from './conn-kinds.js';
import { carryOwns, bringOwns } from './own-carry.js';   // the connections of the user's its joints are made with
import { stairOutline } from './transform.js';
import { sections3 } from './steelstair/rail-own.js';
import { sectionsOf2 } from './steelstair/stair-rec.js';
import { mapPicked, picksOf } from './stair-model.js';
import { ANALYSIS_DEFAULTS, cleanAnalysis } from './analysis.js';
import { carryHeld, bringHeld } from './analysis-held.js';   // the supports of the analysis on its members, and which are left out of it
import { add3 as add } from './geom-vec.js';   // shared helpers (0.11 PERF.74; tools/perf/util-copies.mjs)
import { shaped } from './rc/outline.js';
import { rcSpot } from './rc-move.js';
import { usesMasonry, moveMasonry, numbersFor, bodyOf, LIMITS as MASONRY } from './mas/mas-rec.js';
import { moveGeneric, edgesOf, footprint, LIMITS as GWALL } from './gwall.js';
import { usesSkylights, moveCover, movedDeck, cornersOf as coverCorners, linesOf as coverLines, letGo, placeOf, shapesUsed, LIMITS as COVER } from './cover/cover-rec.js';
import { trimShapesUsed, TRIM } from './cover/trims.js';
import { usesDrains } from './cover/drains.js';
import { usesDecks } from './cover/deck.js';
import { usesStops } from './cover/stop-rec.js';
import { usesRibStuds } from './studs.js';
import { usesMeshPoints } from './rc/mesh-ring.js';
import { usesArc, isArc } from './rc/wall-arc.js';
import { OWN as OWN_SHAPES, isProfile, isSeamed } from './cover/shapes.js';
import { MAX_GROUPS, usesGroups, wholeGroups, copyGroups } from './groups.js';
import { MAX_LOOSE } from './rc-detail.js';
import { MAX_SPOTS } from './weld-list.js';
import { MAX_EDGE_WELDS } from './edge-weld.js';

export const CLIP_FORMAT = 'detailcraft-clip';
export const CLIP_VERSION = 1, CLIP_SHAPED = 2;   // 2: with a wall with a sloped top or a slab by points, which a build before them would paste level and square: it says it cannot
export const CLIP_GENERIC = 3;   // with generic walls (gwall.js), which a build before them would leave out without a word
export const CLIP_COVER = 4;   // with surfaces of sheets (cover/cover-rec.js), the same
export const CLIP_PROFILE = 5;   // … of a shape with legs, laps by slope or gauges (cover/shapes.js), which a build before it would paste without them
export const CLIP_SEAM = 6;   // … that is a standing seam, or has what else file version 68 has (cover/shapes.js isSeamed), the same
export const CLIP_TRIM = 7;   // … with trims on their edges (cover/trims.js), the same
export const CLIP_SKY = 8;   // … with skylight sheets (cover/cover-rec.js usesSkylights), which a build before it would paste as holes, or with a form that has windows (gen-kinds.js usesWindows), the same
export const CLIP_DRAIN = 9;   // … with gutters, or a trim in a valley (cover/drains.js usesDrains), the same
export const CLIP_DECK = 10;   // … with steel deck, or a slab without bottom bars (cover/deck.js usesDecks), the same
export const CLIP_EDGE = 11;   // … with studs in the ribs of a deck, or with pour stops, the same
export const CLIP_LAY = 12;   // … with a slab by points whose mesh is laid (rc/mesh-ring.js usesMeshPoints), which a build before it would paste with bars, the same
export const CLIP_MASONRY = 13;   // with walls of block or brick (mas/mas-rec.js), which a build before it would leave out without a word
export const CLIP_ARC = 14;   // … with a curved concrete wall (rc/wall-arc.js usesArc), which a build before it would paste straight
export const CLIP_CONFINED = 15;   // … that are confined (mas/confined-rec.js), which a build before it would refuse
const versionOf = (rc, walls, covers, shapes, gens, members, masonry) => (masonry?.some((w) => w.way === 'confined') ? CLIP_CONFINED : usesArc({ rc: { elements: rc } }) ? CLIP_ARC : masonry?.length ? CLIP_MASONRY : usesMeshPoints({ rc: { elements: rc } }) ? CLIP_LAY : usesRibStuds({ members }) || usesStops({ covers }) ? CLIP_EDGE : usesDecks({ covers, rc: { elements: rc } }) ? CLIP_DECK : usesDrains({ covers }) ? CLIP_DRAIN : usesSkylights({ covers }) || usesWindows({ gens }) ? CLIP_SKY : covers?.some((w) => w.trims?.length) ? CLIP_TRIM : covers?.length && shapes?.some(isSeamed) ? CLIP_SEAM : covers?.length && shapes?.some(isProfile) ? CLIP_PROFILE : covers?.length ? CLIP_COVER : walls?.length ? CLIP_GENERIC : rc.some(shaped) ? CLIP_SHAPED : CLIP_VERSION);
export const CLIP_KEY = 'detailcraft.clipboard';
const PLACED_MOST = 50;   // corbels, and dapped ends, that a project holds: their readers take no more
const MAX = { loose: MAX_LOOSE, rc: 5000, hand: 20000, dappedEnds: 50, corbels: 50, edgeWelds: MAX_EDGE_WELDS, spotWelds: MAX_SPOTS, supports: 5000, leave: 20000, gens: 500, groups: MAX_GROUPS, genericWalls: GWALL.walls, masonry: MASONRY.walls, covers: COVER.covers, coverShapes: OWN_SHAPES.most, trimShapes: TRIM.most, bolts: 200000, ownConns: 200, welds: 20000, members: 20000, connections: 40000, footings: 5000, stairs: 2000, profiles: 500 };
/** The records of a list that name the plate they are on, those on one of these members (FX.1358). */
const tiedTo = (from, k, ids) => (from[k] || []).filter((x) => ids.has(x.on));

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
  const gIds = want('gwall'), generic = gIds.size ? (state.genericWalls || []).filter((x) => gIds.has(x.id)) : [], kIds = want('masonry'), masonry = (state.masonry || []).filter((x) => kIds.has(x.id));
  if (!members.length && !footings.length && !stairs.length && !rc.length && !hand.length && !loose.length && !generic.length && !masonry.length && !refs.some((r) => r?.kind === 'cover' && state.covers?.some((x) => x.id === r.id))) return null;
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
  const spotWelds = tiedTo(state, 'spotWelds', mIds), makers = new Set([...conns.map((c) => c.id), ...sIds]);
  const spotsLeft = (state.spotWelds || []).filter((w) => w.on?.includes('.') && makers.has(w.on.slice(0, w.on.indexOf('.')))).length;
  const profiles = state.profiles.filter((p) => used.has(p.name.toUpperCase()));
  const gens = connections ? clipGens(state, mIds) : [], through = new Set(connections ? boltsWith(state, mIds) : []), bolts = (state.bolts || []).filter((b) => through.has(b) || mIds.has(b.on));   // the bolts put in one by one count as connections; those tied to a plate are the plate's
  const forms = new Set(gens.map((g) => g.id)), lIds = want('cover'), along = ({ on }) => on && (on.gen ? forms.has(on.gen) : on.slab ? rIds.has(on.slab) : on.steel.every((id) => mIds.has(id))), covers = (state.covers || []).filter((x) => lIds.has(x.id) || along(x)), shapes = shapesUsed(covers, state.coverShapes), bent = trimShapesUsed(covers, state.trimShapes);
  const groups = usesGroups(state) ? wholeGroups(state, new Set([members, footings, stairs, rc, hand, loose, generic, masonry, covers].flatMap((l) => l.map((x) => x.id)))) : [];
  const pts = [...members.flatMap((m) => [m.start, m.end]), ...footings.map((f) => [f.x, f.y, f.top]), ...stairs.map((x) => [x.x, x.y, x.z]), ...rc.flatMap(rcPoints), ...hand.flatMap((b) => (b.set ? b.set.path : [b.frame.o])), ...loose.flatMap((b) => b.pts), ...[...generic, ...masonry].flatMap((w) => [w.a, w.b].map((p) => [...p, w.z0])), ...covers.flatMap(coverCorners)];
  const base = [0, 1, 2].map((k) => pts.reduce((v, p) => Math.min(v, p[k]), Infinity));
  const clip = {
    format: CLIP_FORMAT, version: versionOf(rc, generic, covers, shapes, gens, members, masonry),
    source: Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8),
    from: state.name, ...(state.uid && conns.some((c) => c.by) ? { job: state.uid } : {}), base,
    members: copy(members), connections: copy(conns), footings: copy(footings), stairs: copy(stairs), profiles: copy(profiles), ...(owns.length ? { ownConns: copy(owns) } : {}), ...(welds.length ? { welds: copy(welds) } : {}), ...(gens.length ? { gens } : {}), ...(bolts.length ? { bolts: copy(bolts) } : {}), ...copy(carryHeld(state.analysis, mIds)),
    ...(edgeWelds.length ? { edgeWelds: copy(edgeWelds) } : {}), ...(spotWelds.length ? { spotWelds: copy(spotWelds) } : {}),
    ...(rc.length ? { rc: copy(rc), dappedEnds: copy(dappedEnds), corbels: copy(corbels) } : {}),
    ...(hand.length ? { hand: copy(hand) } : {}),
    ...(loose.length ? { loose: copy(loose) } : {}),
    ...(groups.length ? { groups } : {}),
    ...(generic.length ? { genericWalls: copy(generic) } : {}), ...(masonry.length ? { masonry: copy(masonry) } : {}),
    ...(covers.length ? { covers: copy(covers) } : {}), ...(shapes.length ? { coverShapes: copy(shapes) } : {}), ...(bent.length ? { trimShapes: copy(bent) } : {}),
  };
  return { clip, counts: { members: members.length, bolts: bolts.length, welds: welds.length + spotWelds.length + edgeWelds.length, spotsLeft, connections: conns.length, footings: footings.length, stairs: stairs.length, rc: rc.length, hand: hand.length, rcbars: loose.length, ...(generic.length ? { generic: generic.length } : {}), ...(masonry.length ? { masonry: masonry.length } : {}), ...(covers.length ? { covers: covers.length } : {}), leftOut, plant: new Set(members.filter((m) => m.gen && !isGenTag(m.gen)).map((m) => m.gen.split(':')[0])).size } };   // plant: racks and platforms its members are of: they are copied as members, without the deck and the rails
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
  if (j.version > CLIP_CONFINED) throw new Error(t('clip.err.newer'));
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
    members: list('members'), connections: list('connections'), footings: list('footings'), stairs: list('stairs'), profiles: list('profiles'), welds: list('welds'), ownConns: list('ownConns'), gens: list('gens'), bolts: list('bolts'), edgeWelds: list('edgeWelds'), spotWelds: list('spotWelds'), ...(j.groups === undefined ? {} : { groups: list('groups') }), ...(j.genericWalls === undefined ? {} : { genericWalls: list('genericWalls') }), ...(j.masonry === undefined ? {} : { masonry: list('masonry') }), ...(j.covers === undefined ? {} : { covers: list('covers') }), ...(j.coverShapes === undefined ? {} : { coverShapes: list('coverShapes') }), ...(j.trimShapes === undefined ? {} : { trimShapes: list('trimShapes') }), seq: 1,
    ...(list('rc').length || list('hand').length || list('loose').length ? { rc: { elements: list('rc'), placed: list('hand'), loose: list('loose') }, dappedEnds: list('dappedEnds'), corbels: list('corbels') } : {}),
  });
  const held = j.supports || j.leave ? carryHeld(cleanAnalysis({ supports: list('supports'), leave: list('leave') }), new Set(state.members.map((m) => m.id))) : {};
  const rc = state.rc?.elements || [], hand = state.rc?.placed || [], loose = state.rc?.loose || [];
  if (!state.members.length && !state.footings.length && !state.stairs.length && !rc.length && !hand.length && !loose.length && !state.genericWalls && !state.masonry && !state.covers) throw new Error(t('clip.err.empty'));
  const held2 = new Set(state.members.map((m) => m.id)), loose2 = state.bolts?.some((b) => !b.on) ? new Set(boltsWith(state, held2)) : null, bolts = (state.bolts || []).filter((b) => (b.on ? held2.has(b.on) : loose2.has(b)));   // on a piece that was copied, or through its holes
  return {
    format: CLIP_FORMAT, version: versionOf(rc, state.genericWalls, state.covers, state.coverShapes, undefined, state.members, state.masonry), ...(j.cut === true ? { cut: true } : {}),
    source: String(j.source ?? '').replace(/[^\w-]/g, '').slice(0, 40),
    from: String(j.from ?? '').replace(/[\u0000-\u001f\u007f]/g, '').slice(0, 80),
    ...(/^[0-9a-f]{16}$/.test(j.job) ? { job: j.job } : {}),
    base, ...held, members: state.members, connections: state.connections, footings: state.footings, stairs: state.stairs, profiles: state.profiles, ...(state.welds ? { welds: state.welds } : {}), ...(state.gens ? { gens: state.gens.map((g) => { const h = j.gens.find((x) => x?.id === g.id)?.hand; return Array.isArray(h) ? { ...g, hand: h.slice(0, 20000).filter((k) => typeof k === 'string' && k.length < 50) } : g; }) } : {}), ...(bolts.length ? { bolts } : {}), ...(state.ownConns ? { ownConns: state.ownConns } : {}), warnings,
    ...Object.fromEntries(['edgeWelds', 'spotWelds'].map((k) => [k, tiedTo(state, k, held2)]).filter(([, l]) => l.length)),
    ...(rc.length ? { rc, dappedEnds: state.dappedEnds || [], corbels: state.corbels || [] } : {}),
    ...(hand.length ? { hand } : {}),
    ...(loose.length ? { loose } : {}),
    ...(state.groups ? { groups: state.groups } : {}),
    ...(state.genericWalls ? { genericWalls: state.genericWalls } : {}), ...(state.masonry ? { masonry: state.masonry } : {}),
    ...(state.covers ? { covers: state.covers } : {}), ...(state.covers && state.coverShapes ? { coverShapes: state.coverShapes } : {}), ...(state.covers && state.trimShapes ? { trimShapes: state.trimShapes } : {}),
  };
}

// ---- what Cut asks before and after it deletes ----
const KIND_OF = { members: 'member', footings: 'footing', stairs: 'stair', rc: 'rc', hand: 'rchand', loose: 'rcbar', genericWalls: 'gwall', masonry: 'masonry', covers: 'cover' };
export const heldRefs = (clip) => Object.entries(KIND_OF).flatMap(([k, kind]) => (clip[k] || []).map((x) => ({ kind, id: x.id })));
/** whole: Cut, whose copy holds the corbels and dapped ends too, so their records go with the concrete, and the settings of the bars stay. Delete leaves those records in their tabs. */
export function removeRefs(tx, refs, whole = false) {
  const ids = (k) => refs.filter((r) => r.kind === k).map((r) => r.id), ws = ids('weld'), xs = ids('rcbar'), hs = ids('rchand'), gs = ids('gwall'), ks = ids('masonry'), ls = ids('cover'), rc = whole && tx.s.rc;
  if (ws.length) tx.removeWelds(ws);
  if (whole) cutTied(tx, ids('member'));
  tx.removeConnections(ids('conn')); tx.removeMembers(ids('member')); tx.removeFootings(ids('footing')); tx.removeStairs(ids('stair')); tx.removePictures(ids('picture')); tx.removeRc(ids('rc'), whole);
  if (xs.length) tx.removeLoose(xs);
  if (hs.length) tx.removePlaced(hs);
  if (gs.length) tx.removeGeneric(gs);
  if (ks.length) tx.removeMasonry(ks);
  if (ls.length) tx.removeCovers(ls);
  if (rc) tx.keepRcSettings(rc);
}
/** Inside model.change, before the members go: a plain delete leaves their bolts and spot welds standing, after Cut they would then be there twice. A bolt that also goes through a piece that stays, stays with it. */
export function cutTied(tx, ids) {
  const set = new Set(ids), tied = tiedTo(tx.s, 'bolts', set), held = new Set(boltsHeld(tx.s, set, tied)), bolts = tied.filter((b) => !held.has(b)), spots = tiedTo(tx.s, 'spotWelds', set);
  if (bolts.length) tx.removeBolts(bolts.map((b) => b.id));
  if (spots.length) { const gone = new Set(spots), left = tx.s.spotWelds.filter((w) => !gone.has(w)); if (left.length) tx.s.spotWelds = left; else delete tx.s.spotWelds; }
}
export const spotsLeftText = (counts) => (counts.spotsLeft ? t('clip.spots-left', { n: counts.spotsLeft }) : '');

/** The same record: numbers to a hundredth of a millimeter, and a field without a value is no field. */
function alike(a, b) {
  if (a === b || (a ?? null) === (b ?? null)) return true;
  if (typeof a === 'number' && typeof b === 'number') return Math.abs(a - b) <= 0.01;
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object' || Array.isArray(a) !== Array.isArray(b)) return false;
  return [...new Set([...Object.keys(a), ...Object.keys(b)])].every((k) => alike(a[k], b[k]));
}
export function notHeld(clip, back) {
  const out = new Set(), by = (k) => new Map((back[k] || []).map((x) => [x.id, x]));
  for (const k of ['members', 'footings', 'stairs']) { const has = by(k); for (const x of clip[k] || []) if (!has.has(x.id)) out.add(x.id); }   // steel is read as it always was
  for (const k of ['rc', 'hand', 'loose', 'genericWalls', 'masonry', 'covers']) { const has = by(k); for (const x of clip[k] || []) if (!alike(x, has.get(x.id))) { out.add(x.id); if (k === 'hand' && x.host) out.add(x.host); } }   // an element stays with a bar of its that stays
  for (const k of ['dappedEnds', 'corbels']) { const has = by(k); for (const x of clip[k] || []) if (!alike(x, has.get(x.id))) out.add(x.host.el); }
  return out;
}
/** The base plates of the clip that stand on a footing that is not in it: [[id, { footing, footingAt? }]]. */
const standsOf = (clip) => { const feet = new Set(clip.footings.map((f) => f.id)); return clip.connections.filter((c) => c.extra?.footing && !feet.has(c.extra.footing)).map((c) => [c.id, { footing: c.extra.footing, ...(c.extra.footingAt ? { footingAt: { ...c.extra.footingAt } } : {}) }]); };
const JOINTS = ['welds', 'edgeWelds', 'spotWelds', 'bolts'];
export function tiesOf(s) {
  return { joints: new Set([...JOINTS.flatMap((k) => (s[k] || []).map((x) => k + x.id)), ...s.members.filter((m) => m.attach).map((m) => 'attach' + m.id)]), plates: new Set(s.connections.filter((c) => c.extra?.footing).map((c) => c.id)), picks: new Map((s.stairs || []).map((x) => [x.id, picksOf(x)])) };
}
export function tiesLost(before, state, clip) {
  const now = tiesOf(state), ids = new Set(clip.members.map((m) => m.id)), stay = new Set(state.connections.map((c) => c.id));
  const has = new Set([...JOINTS.flatMap((k) => (clip[k] || []).map((x) => k + x.id)), ...clip.members.filter((m) => ids.has(m.attach)).map((m) => 'attach' + m.id)]);
  return { joints: [...before.joints].filter((k) => !now.joints.has(k) && !has.has(k)).length, plates: [...before.plates].filter((id) => stay.has(id) && !now.plates.has(id)).length,
    stairs: [...before.picks].filter(([id, on]) => (now.picks.has(id) ? now.picks.get(id).length < on.length : on.some((m) => !ids.has(m)))).length };
}
/** Every list with pieces, or what goes with them, that a copy brings back. */
const LISTS = ['members', 'connections', 'footings', 'stairs', 'bolts', 'welds', 'edgeWelds', 'spotWelds', 'dappedEnds', 'corbels', 'genericWalls', 'masonry', 'covers', 'coverShapes', 'trimShapes', 'groups', 'gens', 'rc.elements', 'rc.placed', 'rc.loose'];
const listOf = (s, k) => (k.startsWith('rc.') ? s.rc?.[k.slice(3)] : s[k]);
export function leaveHome(s, clip) {
  const gone = new Set(clip.members.map((m) => m.id)), kept = { stairs: (s.stairs || []).filter((x) => picksOf(x).some((id) => gone.has(id))), connections: s.connections.filter((c) => c.extra), bolts: (s.bolts || []).filter((b) => gone.has(b.on)) };
  const was = Object.entries(kept).flatMap(([k, l]) => copy(l).map((x) => [k, x]));
  const home = { order: LISTS.map((k) => [k, (listOf(s, k) || []).map((x) => x.id)]), stands: standsOf(clip), stairs: new Map(clip.stairs.map((x) => [x.id, x])), lost: [] };
  home.left = (now) => { const by = Object.fromEntries(Object.keys(kept).map((k) => [k, new Map((now[k] || []).map((x) => [x.id, JSON.stringify(x)]))])); home.lost = was.map(([k, x]) => [k, x, by[k].get(x.id)]).filter(([, x, y]) => y && y !== JSON.stringify(x)); };
  return home;
}
/** What stayed and lost a tie to a piece that is back gets it again, unless somebody changed it since. */
function tieAgain(tx, home) {
  if (!home.lost.length) return;
  const s = tx.s, there = (l) => { const ids = new Set(l.map((x) => x.id)); return (id) => (ids.has(id) ? id : undefined); }, member = there(s.members), conn = there(s.connections), footing = there(s.footings);
  for (const [k, was, left] of home.lost) {
    const i = (s[k] || []).findIndex((x) => x.id === was.id); if (i < 0 || JSON.stringify(s[k][i]) !== left) continue;
    if (k === 'connections') tx.setConnFields(was.id, { extra: mapExtra(was, { member, conn, footing }) });
    else if (k === 'stairs') s.stairs[i] = mapPicked(was, member);
    else if (member(was.on)) s.bolts[i] = was;
  }
}
/** The pieces that came back (made: their ids) go where they were in their lists; what was made since stays after them. */
function toTheirPlaces(tx, home, made) {
  const s = tx.s;
  for (const [k, order] of home.order) {
    const now = listOf(s, k), at = new Map(order.map((id, i) => [id, i])), mine = (now || []).filter((x) => made.has(x.id) && at.has(x.id)).sort((a, b) => at.get(a.id) - at.get(b.id)); if (!mine.length) continue;
    const own = new Set(mine), out = []; let i = 0;
    for (const x of now) if (!own.has(x)) { const n = at.get(x.id) ?? Infinity; while (i < mine.length && at.get(mine[i].id) < n) out.push(mine[i++]); out.push(x); }
    out.push(...mine.slice(i)); if (out.every((x, n) => x === now[n])) continue;
    if (k.startsWith('rc.')) s.rc[k.slice(3)] = out; else s[k] = out;
  }
}
export function isBack(s, clip, ids = []) {
  const had = new Set([...ids, ...(clip.loose || []).map((b) => b.id)]);
  return !(s.rc?.loose || []).some((b) => b.host && had.has(b.id) && clip.loose?.some((x) => x.mark === b.mark && alike(x.host, b.host)));
}

export function pasteInto(tx, clip, offset = [0, 0, 0], { back = false, home = null, near = false } = {}) {
  const off = offset.map(Number);
  if (off.length !== 3 || off.some((n) => !Number.isFinite(n))) throw new Error(t('clip.err.offset'));
  if (['spotWelds', 'edgeWelds'].some((k) => clip[k]?.length && (tx.s[k]?.length || 0) + clip[k].length > MAX[k])) throw new Error(t('clip.err.welds', { edge: MAX_EDGE_WELDS, spot: MAX_SPOTS }));   // the model would leave the rest out
  const forms = home && clip.gens?.length ? new Set(clip.gens.map((g) => g.id)) : null, there = new Set(forms && near ? (tx.s.gens || []).filter((g) => forms.has(g.id)).map((g) => g.id) : []);   // the record of a form outlives its steel: in its place again it is right as it is
  if (forms && !near && tx.s.gens) tx.s.gens = tx.s.gens.filter((g) => !forms.has(g.id));
  const inUse = new Set(home ? LISTS.flatMap((k) => (listOf(tx.s, k) || []).map((x) => x.id)) : []), kept = new Set();
  const keep = (id) => { const own = home && id && !inUse.has(id); if (own) kept.add(id); tx.wantId(own ? id : null); };   // the next thing made is this one again
  let profilesKept = 0;
  for (const p of clip.profiles) {
    if (tx.s.profiles.some((x) => x.name.toUpperCase() === p.name.toUpperCase())) profilesKept++;   // the model's own profile of that name wins
    else tx.addProfile(p);
  }
  const ids = new Map(), refs = [];
  for (const m of clip.members) {
    keep(m.id); const id = tx.addMember({ ...m, panel: undefined, start: add(m.start, off), end: add(m.end, off) });
    for (const h of m.holes || []) { keep(h.id); tx.addHole(id, h); }
    for (const c of m.cuts || []) { keep(c.id); tx.addCut(id, c); }
    for (const g of m.preps || []) { keep(g.id); try { tx.addPrep(id, g); } catch { /* a preparation that no longer fits is left out */ } }   // FX.1153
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
    if (q.by && !(clip.job && clip.job === tx.s.uid && tx.s.connRules?.rules.some((r) => r.id === q.by.r))) delete q.by;   // a rule of another project says nothing here, though one here may have its number
    keep(c.id); const id = tx.addConnection(q); conns.set(c.id, [id, q]);
    refs.push({ kind: 'conn', id });
  }
  const feet = new Map();
  for (const f of clip.footings) {
    const { id: _old, ...rest } = f;
    keep(f.id); const id = tx.addFooting({ ...rest, x: f.x + off[0], y: f.y + off[1], top: f.top + off[2] });
    feet.set(f.id, id); refs.push({ kind: 'footing', id });
  }
  for (const [id, q] of conns.values()) { const extra = mapExtra(q, { conn: (k) => conns.get(k)?.[0], footing: (k) => feet.get(k) }); if (extra !== undefined || q.extra) tx.setConnFields(id, { extra }); }   // one that names another of them names its copy; a footing it stands on, the footing's
  for (const [id, stands] of near ? home.stands : []) if (conns.has(id) && tx.s.footings.some((f) => f.id === stands.footing)) tx.setConnFields(conns.get(id)[0], { extra: { ...tx.s.connections.find((c) => c.id === conns.get(id)[0]).extra, ...stands } });
  const steel = new Set(near ? tx.s.members.map((m) => m.id) : []);
  for (const x of clip.stairs || []) {
    const { id: _old, ...rest } = (near && home.stairs.get(x.id)) || x;   // as it was: the clip that is read back names no member that is not in it
    keep(x.id); const id = tx.addStair({ ...mapPicked(rest, (k) => ids.get(k) || (steel.has(k) ? k : undefined)), x: x.x + off[0], y: x.y + off[1], z: x.z + off[2] });
    ids.set(x.id, id);
    refs.push({ kind: 'stair', id });
  }
  const to = (id) => ids.get(id) || conns.get(id)?.[0];
  const welds = (clip.welds || []).filter((q) => q.on.every((id) => to(ownerOf(id)))), more = new Map();
  renameWelds(welds, (own, part) => to(own) + part.slice(own.length)).forEach((w, i) => { const { id: old, no } = welds[i]; keep(old); const id = tx.addWeld(w); more.set(old, id); if (home && no && !tx.s.welds.some((x) => x.id !== id && x.no === no)) tx.s.welds = tx.s.welds.map((x) => (x.id === id ? { ...x, no } : x)); });
  for (const b of clip.bolts || []) { if (near && inUse.has(b.id)) { more.set(b.id, b.id); continue; } tx.ensurePhase(b.phase); keep(b.id); more.set(b.id, tx.addBolt({ ...b, head: add(b.head, off), on: ids.get(b.on) })); }   // near: one that also goes through a piece that stayed is still there
  for (const w of clip.edgeWelds || []) if (ids.has(w.on)) { keep(w.id); tx.addEdgeWeld({ ...w, on: ids.get(w.on) }); }
  const spots = (clip.spotWelds || []).filter((w) => ids.has(w.on)), spotOn = (w) => ({ ...w, on: ids.get(w.on), p: add(w.p, off) });
  if (home) for (const w of spots) { keep(w.id); tx.addSpotWelds([spotOn(w)]); } else if (spots.length) tx.addSpotWelds(spots.map(spotOn));
  if (clip.supports || clip.leave) { const A = structuredClone(tx.s.analysis || ANALYSIS_DEFAULTS(t)); if (home) A.supports = A.supports.filter((x) => !(x.on && ids.has(x.on.member))); const by = new Map(tx.s.members.map((m) => [m.id, m])); bringHeld(A, clip, ids, (id) => by.get(id)); tx.s.analysis = A; }
  const forms2 = !clip.gens?.length ? new Map() : pasteGens(tx, clip.gens.filter((g) => !there.has(g.id)).map((g) => ({ ...g, members: clip.members.filter((m) => m.gen?.startsWith(g.id + ':')) })), off, (id) => to(id) || more.get(id), keep);
  // MW.1506: concrete members and, with new ids, the dapped ends and corbels placed on them
  const rcIds = new Map();
  for (const e of clip.rc || []) {
    const { id: old, ...rest } = e;
    keep(old); const id = tx.addRc(moveRc(rest, off));
    rcIds.set(old, id);
    refs.push({ kind: 'rc', id });
  }
  for (const [key, prefix] of [['dappedEnds', 'de'], ['corbels', 'cb']]) {
    for (const r of clip[key] || []) {
      if (!rcIds.has(r.host?.el)) continue;
      const have = tx.s[key] || [];
      if (have.length >= PLACED_MOST) throw new Error(t('xf.err.fifty', { n: PLACED_MOST }));   // never left out in silence
      let n = 1; while (have.some((x) => x.id === prefix + n)) n++; const id = home && !inUse.has(r.id) ? r.id : prefix + n; kept.add(id);
      const host = { ...r.host, el: rcIds.get(r.host.el) };
      if (key === 'corbels') host.z += off[2];
      tx.s[key] = [...have, { ...r, id, host }];
    }
  }
  const stood = new Set(near ? (tx.s.rc?.elements || []).map((e) => e.id) : []);
  const bars = new Map();   // the copies of the bars placed by hand, of those read from a file of the generic walls and of the surfaces of sheets
  // MW.1513: placed bars and sets
  for (const b of clip.hand || []) {
    const { id: _old, host, ...rest } = b;
    const at = (p) => add(p, off);
    keep(b.id); const id = tx.addPlaced({ ...rest, ...(rcIds.has(host) ? { host: rcIds.get(host) } : stood.has(host) ? { host } : {}), frame: { ...b.frame, o: at(b.frame.o) }, ...(b.set ? { set: { ...b.set, path: b.set.path.map(at) } } : {}) });
    bars.set(b.id, id); refs.push({ kind: 'rchand', id });
  }
  // bars read from a file: a copy is not a bar of the element the file named; the bar itself, cut and put back, is
  if (clip.loose?.length) {
    if ((tx.s.rc?.loose.length || 0) + clip.loose.length > MAX_LOOSE) throw new Error(t('clip.err.too-many', { what: t('app.count.rcbars', { n: clip.loose.length }) }));
    for (const { id: old, host, ...b } of clip.loose) { keep(old); const [id] = tx.addLoose([{ ...b, ...(back && host ? { host } : {}), pts: b.pts.map((p) => add(p, off)) }]); bars.set(old, id); refs.push({ kind: 'rcbar', id }); }
  }
  for (const w of clip.genericWalls || []) { const { id: old, ...rest } = w; keep(old); const id = tx.addGeneric(moveGeneric(rest, (p) => add(p, off))); bars.set(old, id); refs.push({ kind: 'gwall', id }); }
  const nos = numbersFor(clip.masonry, tx.s.masonry);
  for (const w of clip.masonry || []) { const { id: old, ...rest } = w; keep(old); const id = tx.addMasonry(moveMasonry(nos.has(w) ? { ...rest, no: nos.get(w) } : rest, (p) => add(p, off))); bars.set(old, id); refs.push({ kind: 'masonry', id }); }
  // surfaces of sheets: on the copy of what they stand on; on the same thing when they come back to their place; else by points. A shape that this project has already is used
  const typed = new Map(), same2 = ({ id: a, ...p }, { id: b, ...q }) => alike(p, q);
  for (const q of clip.covers?.length ? clip.coverShapes || [] : []) { const has = (tx.s.coverShapes || []).find((x) => same2(x, q)); if (has) typed.set(q.id, has.id); else { keep(q.id); typed.set(q.id, tx.addCoverShape(q)); } }
  const bent = new Map(); for (const q of clip.covers?.length ? clip.trimShapes || [] : []) { const has = (tx.s.trimShapes || []).find((x) => same2(x, q)); if (has) bent.set(q.id, has.id); else { keep(q.id); bent.set(q.id, tx.addTrimShape(q)); } }   // and a trim of the project
  const stay = (list, id) => (near && (list || []).some((x) => x.id === id) ? id : null), host = (on) => {
    if (on.gen) { const gen = forms2.get(on.gen) || stay(tx.s.gens, on.gen); return gen && { ...on, gen }; }
    if (on.slab) { const slab = rcIds.get(on.slab) || (stood.has(on.slab) ? on.slab : null); return slab && { slab }; }
    const l = on.steel.map((id) => ids.get(id) || (steel.has(id) ? id : null)).filter(Boolean); return l.length ? { steel: l } : null;
  };
  for (const x of clip.covers || []) {
    const { id: old, ...rest } = x, on = rest.on && host(rest.on), w = !rest.on ? rest : on ? { ...rest, on } : letGo(rest); if (!w || !placeOf(w)) continue;   // one that says nowhere where it was
    const slab = w.kind === 'deck' && w.on?.slab && tx.s.rc?.elements.find((e) => e.id === w.on.slab), at = (p) => add(p, off), there = slab ? movedDeck(w, (clip.rc || []).find((e) => e.id === rest.on.slab) || slab, slab, at) : moveCover(w, at);
    const edged = there.deck?.stops?.some((q) => q.ids) ? { deck: { ...there.deck, stops: there.deck.stops.map(({ ids: l, ...q }) => { const n = (l || []).map((i) => ids.get(i) || (home && steel.has(i) ? i : null)).filter(Boolean); return n.length ? { ...q, ids: n } : q; }) } } : {};   // the plates of its edges are those that came along
    keep(old); const id = tx.addCover({ ...there, ...edged, phase: rest.phase, shape: typed.get(w.shape) || w.shape, ...(w.trims ? { trims: w.trims.map((q) => ({ ...q, trim: bent.get(q.trim) || q.trim })) } : {}) }); bars.set(old, id); refs.push({ kind: 'cover', id });
  }
  if (clip.groups) copyGroups(tx, clip.groups, (id) => ids.get(id) || feet.get(id) || rcIds.get(id) || bars.get(id), keep);
  tx.wantId(null);
  if (home) { if (near) tieAgain(tx, home); toTheirPlaces(tx, home, kept); }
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
  for (const e of clip.rc || []) { if (isArc(e)) { segs.push(...edgesOf(e).map(([a, c]) => [rel(a), rel(c)])); continue; } const q = rcPoints(e); if (q.length > 1) segs.push([rel(q[0]), rel(q[1])]); }
  for (const h of clip.hand || []) { const q = h.set ? h.set.path : [h.frame.o, add(h.frame.o, h.frame.x.map((v) => v * (h.dims.A || 500)))]; for (let i = 1; i < q.length; i++) segs.push([rel(q[i - 1]), rel(q[i])]); }
  for (const w of clip.genericWalls || []) segs.push(...edgesOf(w).map(([a, c]) => [rel(a), rel(c)]));
  for (const w of clip.masonry || []) segs.push(...edgesOf(bodyOf(w)).map(([a, c]) => [rel(a), rel(c)]));
  for (const w of clip.covers || []) segs.push(...coverLines(w).map(([a, c]) => [rel(a), rel(c)]));
  return segs;
}

/** Of what was just copied (refs), how many stand exactly where another one does: { members, footings, rc }. */
export function copiesOver(state, refs) {
  const ids = (kind) => new Set(refs.filter((r) => r.kind === kind).map((r) => r.id)), count = (list, own, key) => { if (!own.size) return 0; const there = new Set(list.filter((x) => !own.has(x.id)).map(key)); return list.filter((x) => own.has(x.id) && there.has(key(x))).length; };
  return { members: count(state.members, ids('member'), (m) => m.profile + '|' + [...m.start, ...m.end].map((v) => Math.round(v) + 0).join(',')), footings: count(state.footings, ids('footing'), (f) => [f.x, f.y, f.top].map((v) => Math.round(v) + 0).join(',')), rc: count(state.rc?.elements || [], ids('rc'), rcSpot) };
}
