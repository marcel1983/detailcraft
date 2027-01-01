/* SPDX-License-Identifier: Apache-2.0 */
/**
 * live.js — DetailCraft's Studio Live adapter (0.5 LV.22, session live-apps; spec docs/STUDIO-LIVE-SPEC.md § 4, keys and
 * `touched` rules docs/LIVE-PROTOCOL.md § 6). DOM-free: tools/live-apps-test/test-state-apps-live.mjs drives it in Node
 * with DetailCraft's own Model (model.js) against the real session server.
 *
 *   const live = createLive(() => model)   → the adapter (spec § 4);  live.bind(client) / live.unbind()
 *   createLiveAdapter({ host })            → Studio's entry point, for window.detailcraft
 *
 * The model is DetailCraft's state (members, connections, footings, stairs, bolts, profiles, issues, grids, levels,
 * phases…). Every edit is one model.change() with a copy before it; the ops are the difference, through the state core:
 * members, connections, footings, stairs, bolts, issues, concrete elements and loose bars merge per item and field; profiles, grid
 * lines and levels per name (state-lists.js); phases as a value (the later one wins). A connection names the members it joins (reads), so one made on a member someone
 * deleted is refused. Built geometry, marks and the schedule are never sent: every window works them out. Ids: each
 * person's new objects number from their own range (client c: c × 1e6 + n); `seq` is personal.
 */

import { sentWhy, mayReach } from './send-guard.js';
import { pack, unpack, joinPageInvite } from './live-client.js';
import { stateCore, messages, canonical } from './live-state.js';
import { t } from './i18n.js';
import { ownerOf } from './hand-welds.js';
import { kindAsk } from './conn-kinds.js';
import { cleanCustom, getProfile } from './profiles.js';
import { readModel, usedProfiles, FORMAT, VERSION_LAST } from './model.js';
import { fyOps, fyKept, isFyDefault } from './foot-live.js';
import { pngSize } from './areaclip.js';
import { cleanIdsRef, idsHash } from './ids/record.js';
import { cleanPicture } from './picture.js';
import { cleanGroup, cleanGroupName, groupIdOk, MAX_GROUPS } from './groups.js';
import { cleanBackground, packedText, MAX_BACKGROUNDS } from './ref-rec.js';
import { namedFiles } from './ref-state.js';
import { cleanRefModel, MAX_REFMODELS } from './rmod-rec.js';
import { cleanCloud, MAX_CLOUDS } from './pc-rec.js';
import { cleanTopic, MAX_TOPICS } from './bcf-rec.js';
import { PROD_KEYS, PROD_LISTS } from './prod-rec.js';
import { cleanVersion, MAX_VERSIONS } from './ver-rec.js';
import { SHEET_KEYS } from './sheet-state.js';
import { cleanMasonry, bodyOf } from './mas/mas-rec.js';
import { cleanGeneric, footprint, alongside, geoOf, sOf } from './gwall.js';
import { isArc } from './rc/wall-arc.js';
import { cleanCover, cornersOf as coverCorners } from './cover/cover-rec.js';
import { INNER, withRc, tidyRc, inOrder, listAt } from './state-lists.js';
import { intoList } from './live-steps.js';
import { cleanStored, copyPictures } from './issue-copies.js';
import { attachPresence, threeView, pointsBox } from './live-presence.js';
import { threeFollow } from './live-follow.js';   // 0.9 ED.1: follow a view (the camera)
import { lostProfiles, oneEach } from './profile-edit.js';

export const SCHEMA = 75;   // 2: the notes, moved marks and views of the drawings (sheet-state.js), which a build before them would refuse in the middle of a session; 3: the piece each of them is on, and those lists sent record by record from the first one; 4: what a connection has beside its settings (conn-kinds.js extra, design), and the welds put in by hand (hand-welds.js); 5: the connections of the user's (own-state.js); 6: the further grids and the named work planes (grids.js, work-plane.js), mark rules, the finish of a member and what a kept mark says of them (mark-rules.js), the drawings laid under the model (ref-rec.js); 7: the reference models (rmod-rec.js), the clash rules and what is kept of the clashes (clash-rules.js, clash-book.js), the issues exchanged with others (bcf-rec.js), the forms of the generators (gen-kinds.js); 8: the production and the truck loads (prod-rec.js), versions kept with a name (ver-rec.js); 9: the settings and the check data of the prequalified moment connections, the radius cut (conn-seismic.js, rbs-cut.js), plates laid on sheets (pnest-rec.js), the point clouds (pc-rec.js), plates rolled, conical or twisted (shell.js); 10: members rolled to several runs or to a helix (curve-shape.js); 11: stairs with turns, landings and storeys (steelstair/stair-rec.js); 12: slotted holes and bolt tightening, anchors in concrete, joints and cuts of file version 16 (sixteen.js); 13: the report formats of the project (orep-rec.js); 14: more connections than a build before it keeps of a model (model.js usesMany): it would go on with fewer than the others; 15: what else a footing has (foot-rec.js); 16: concrete elements, loose bars, grid lines and levels sent one by one (state-lists.js); 17: how the sheets are written, marks of pieces with other shop bolts (sheet-gen.js); 18: what else a project says of its bars and its concrete, and the lists of bars that were sent (bars2.js); 19: the tanks among the forms (tank-rec.js); 20: what else the sheets say (sheet-says.js); 21: their bottoms, annular plates, top angles and stiffening rings; 23: the lowest tie of a pedestal over the bends of its bars (foot-rec.js ties.above); 25: tanks calculated with the 13th edition of API 650; 26: the faces of the columns among what the sheets say; 27: how many pieces an issued part drawing said (issues.js saidQty), and the sendings to production (send-rec.js); 28: further closed ties of columns and pedestals, a strength given for footings whose text says none (bars2.js usesBars3); 31: the wind given to a tank (tank-wind.js); 32: how the sheets of the columns are laid out, how beams meet columns and which goes below (bars2.js usesBars4); 35: the filler metal of the welds and its efficiency (weld-filler.js; 29, 30, 33 and 34 are of other work); 37: the earthquake given to a tank (tank-quake.js); 38: the sheets of the beams, their bars beside those of the columns (bars2.js usesBars5); 39: how fine the frequencies are, the edition of the round tubes, and the marks of the load combinations (analysis-newer.js); 40: the anchor rods and chairs of a tank (tank-anchor.js); 42: the bars of the columns bent into the lap of a narrower one above, their ties in the joints with beams (bars2.js usesBars6; 41 is of other work); 43: that the frame is braced against sway, as somebody said, and where the loads of the footings came from (analysis-newer.js); 44: the fields of the site bolts in report formats (orep-rec.js SITE_FIELDS); 45: round plates rolled to a cylinder and the openings of a tank (shell-disc.js, tank-open.js); 46: the moment frame of the columns, the forces for its checks, bars that begin over the foot (bars2.js usesBars7); 48: the moment frame of one beam and its axial force (bars2.js usesBars8); 49: supports in the middle of a member and members left out of the analysis (analysis-newer.js usesHeld); 50: the roof of a tank and rolled plates with laps of constant width (tank-roof.js usesTankRoof; 47 was never sent out); 51: the form of purlins and girts on steel of the model (gen-purlins.js); 52: bars placed by hand (rc/handbars.js), radii of a bar's own, dapped ends and corbels sent one by one and placed on a member (placed-rc.js), edge welds of plates (edge-weld.js), a loose bolt that goes with a plate; 53: beams over columns, joist seats, clevises and turnbuckles (conn-kinds.js usesJoined); 54: end walls in the form of portal frames (gen-portal-ends.js); 57: walls with a sloped top and slabs drawn by points (rc/outline.js); 58: named groups (groups.js); 59: generic walls (gwall.js); 60: cap plates on columns with nothing over them (conn-hatplate.js); 61: the rules for the connections, and what a connection remembers of its own (conn-rules.js, conn-by.js); 62: surfaces of sheets and the shapes typed for them (cover/cover-rec.js); 63: what else such a shape says: its legs, its laps by slope, its gauges, its screws (cover/shapes.js usesProfiles); 64: the model's own title block fields (title-fields.js); 65: standing seams with their clips, how far apart the supports of a sheet may be, side laps by the total width, printed pitches, gauges with a weight alone (cover/shapes.js usesSeams); 66: the trims of the edges of those surfaces, sent one by one, and the trims of the project (cover/trims.js); 67: windows in the walls of the forms (gen-kinds.js usesWindows), skylight sheets and what they are of (cover/cover-rec.js usesSkylights); 68: the gutters and downspouts of roofs, sent edge by edge, and trims in a valley (cover/drains.js usesDrains); 69: steel deck that follows its slab, slabs without bottom bars (cover/deck.js usesDecks); 70: studs in the ribs of a deck (studs.js usesRibStuds), the pour stops at its edges (cover/stop-rec.js usesStops); 71: mesh laid on a slab by points (rc/mesh-ring.js), clash rules for sheets (clash-rules.js usesCoverRules); 72: a profile of the model's own changed while it is in use, which says how often (profiles.js sizesSaid): a window before it would read it without that, and its marks would be others; 73: walls of block or brick (mas/mas-rec.js), and a concrete code that is not known here, which a window before it would read as ACI 318-19 (codes/codes.js); 74: curved concrete walls (rc/wall-arc.js), whose line goes as one (wholeArcs): a window before it would make them straight; 75: confined walls (mas/confined-rec.js), and the masonry code of the project
export const ID_BLOCK = 1e6;
const SHEETS = Object.fromEntries(SHEET_KEYS.map((k) => [k, 'id']));
/** Lists a model has only when there is something in them: they are compared and sent as empty ones, so two people who put the first note, or take the last one away while the other adds one, keep both. */
const OPTIONAL = ['gens', 'moreGrids', 'workPlanes', 'ownConns', 'welds', 'spotWelds', 'edgeWelds', 'dappedEnds', 'corbels', 'keptMarks', 'dimEdits', 'backgrounds', 'refModels', 'pointClouds', 'clashRules', 'clashBook', 'topics', 'versions', ...PROD_LISTS, 'plateNests', 'reportFormats', 'barLists', 'sendings', 'groups', 'genericWalls', 'masonry', 'covers', 'coverShapes', 'trimShapes', ...SHEET_KEYS];
const whole = (s) => ({ ...s, ...Object.fromEntries(OPTIONAL.map((k) => [k, s[k] || []])), sheetSetup: s.sheetSetup || {}, codes: s.codes || {}, connRules: s.connRules || { rules: [] }, rc: withRc(s) });
/** The ops on a state, which is left as the model keeps it: without what is empty. */
function applyTo(s, ops) {
  const on = (k, n = 1) => ops.some((op) => op.path?.[0] === k && op.path.length >= n);
  if (!s.sheetSetup && on('sheetSetup', 2)) s.sheetSetup = {};
  if (!s.codes && on('codes', 2)) s.codes = {};
  if (!s.rc && on('rc', 2)) s.rc = withRc(s);
  if (!s.connRules && on('connRules', 2)) s.connRules = { rules: [] };
  CORE.apply(s, ops.filter((op) => !isFyDefault(op))); fyKept(s, ops);
  if (on('rc')) tidyRc(s); if (on('grids') || on('levels') || on('barLists') || on('sendings')) inOrder(s);
  for (const k of OPTIONAL) if (Array.isArray(s[k]) && !s[k].length) delete s[k];
  if (on('covers', 3)) for (const w of s.covers || []) for (const k of ['trims', 'drains']) if (Array.isArray(w[k]) && !w[k].length) delete w[k];   // the last trim or gutter of a surface went
  if (s.sheetSetup && !Object.keys(s.sheetSetup).some((k) => k !== 'v')) delete s.sheetSetup; else if (s.sheetSetup) s.sheetSetup.v = 1; if (s.codes && !Object.keys(s.codes).length) delete s.codes;
  if (on('masonry', 3)) for (const w of s.masonry || []) if (w.conf && !w.way) delete w.conf;   // one made it confined while another changed its line: the last one holds, whole
  if (on('connRules') && Array.isArray(s.connRules?.rules)) { const { v, rules, after, from, ...more } = s.connRules; if (rules.length) s.connRules = { v: 1, rules, ...(after ? { after } : {}), ...(from ? { from } : {}), ...more }; else delete s.connRules; }
  return s;
}
/** The values of a record, and the member ids among its keys (a connection's `extra` may have something for each member). */
const parts = (v) => [...Object.values(v), ...Object.keys(v).filter((k) => /^m\d+$/.test(k))];
const OUTLIVES = new Set(['gens', 'grids', 'levels', 'gridLevels', 'rc', 'moreGrids', 'workPlanes', 'members', 'backgrounds', 'refModels', 'pointClouds', 'clashRules', 'clashBook', 'topics', ...PROD_KEYS, 'plateNests', 'reportFormats', 'barLists', 'sendings', 'versions', 'dappedEnds', 'corbels', 'ownConns', 'issues', 'keptMarks', 'dimEdits', 'sheetSetup', 'codes', 'groups', 'genericWalls', 'masonry', 'connRules', 'covers', 'coverShapes', 'trimShapes', ...SHEET_KEYS]);   // what may name a member that is gone (a note stays, as an orphan), and what is named by a person: a grid line m1 is no member
const LISTS_SENT = { members: 'id', 'members/*/holes': 'id', 'members/*/cuts': 'id', connections: 'id', footings: 'id', stairs: 'id', bolts: 'id', profiles: 'name', issues: 'id', spotWelds: 'id', edgeWelds: 'id', dappedEnds: 'id', corbels: 'id', welds: 'id', keptMarks: 'id', dimEdits: 'id', ownConns: 'id', moreGrids: 'id', workPlanes: 'id', backgrounds: 'id', refModels: 'id', pointClouds: 'id', clashRules: 'id', clashBook: 'id', topics: 'id', versions: 'id', gens: 'id', prodLog: 'id', lots: 'id', bundles: 'id', loads: 'id', plateNests: 'id', reportFormats: 'id', barLists: 'id', sendings: 'id', 'plateNests/*/sheets': 'id', groups: 'id', 'groups/*/of': 'p', genericWalls: 'id', masonry: 'id', covers: 'id', coverShapes: 'id', 'covers/*/trims': 'edge', 'covers/*/drains': 'edge', trimShapes: 'id', 'connRules/rules': 'id', ...INNER, ...SHEETS };   // the rules for the connections one by one too, with their order: two people may each change another one
/** The lists whose things are sent one by one: a window never sends one of them whole. Plant steel and the saved connection settings are sent whole. */
export const ONE_BY_ONE = new Set(Object.keys(LISTS_SENT).filter((k) => !k.includes('/')));
const CORE = stateCore({
  lists: LISTS_SENT,
  personal: ['seq', 'copyOf'],
  depth: 2, deeper: ['rc/settings'],
  // a connection, bolt group or stair names the members it is made on: they must still be there (a kept mark outlives its parts, and so does what is on a drawing)
  refs: (op) => { const out = new Set(); const walk = (v) => { if (typeof v === 'string' && /^m\d+$/.test(v)) out.add('e:members/#' + v); else if (Array.isArray(v)) v.forEach(walk); else if (v && typeof v === 'object') parts(v).forEach(walk); }; if (!OUTLIVES.has(op.path[0])) walk(op.v);
    if (op.path[0] === 'connections') { const own = op.v?.extra?.own || op.v?.own; if (typeof own === 'string') out.add('e:ownConns/#' + own); }
    if (op.path[0] === 'welds') for (const id of Array.isArray(op.v?.on) ? op.v.on : []) { const own = String(id).split('.')[0], list = { j: 'connections', s: 'stairs', m: 'members' }[own[0]]; if (list) out.add('e:' + list + '/#' + own); }   // the part of a connection a weld is on
    return [...out]; },
});

/** What a save writes into the drawing details: when, by whom and how many times, and their first date when they have none (shell-mount.js beforeSave). The next edit takes it
 *  along to the others, but it is no part of what that edit changed: two people who have both saved did not change the same thing, and an undo leaves it as it is. */
const STAMPS = new Set(['created', 'modified', 'modifiedBy', 'revision']);
const isStamp = (op) => op?.o === 'put' && op.path?.length === 2 && op.path[0] === 'docinfo' && STAMPS.has(op.path[1]);
const unstamped = (ops) => ops.filter((op) => !isStamp(op));

/** Every id in the model, whatever it is of (members, holes, pictures, plant steel, concrete …): a letter and a number. */
function eachId(v, see) {
  if (Array.isArray(v)) v.forEach((x) => eachId(x, see));
  else if (v && typeof v === 'object') { if (typeof v.id === 'string' && /^[a-z]\d+$/.test(v.id)) see(v.id); for (const k in v) if (typeof v[k] === 'object') eachId(v[k], see); }
}
CORE.touched = oneEach(CORE.touched);   // two people who change one of the model's own profiles at once (profile-edit.js)

/** Texts the state only names by hash (the pictures' PNGs, the IDS, the sheets as issued): how much of them goes along with one edit (1 MB at most, its own words taken off) and with a snapshot (one frame). */
const STEP_TEXT = 600 * 1024, SNAPSHOT_TEXT = 12 * 1024 * 1024;
/** The most one edit of a session should say of issues and their copies, in characters (Model.editRoom while in one): more sheets are issued in several edits. */
export const ISSUE_ROOM = 400 * 1024;

// ---- what arrives is read as strictly as a file (untrusted: anyone let in as an editor can send it) ----
const NAMES = new Set(['__proto__', 'constructor', 'prototype']);
const pathOk = (op) => op.o === 'g' || (Array.isArray(op.path) && op.path.length > 0 && op.path.every((s) => typeof s === 'string' && s !== '' && !NAMES.has(s)));
const BY_ID = { members: 'id', connections: 'id', footings: 'id', stairs: 'id', bolts: 'id', profiles: 'name', plant: 'id', gens: 'id', spotWelds: 'id', edgeWelds: 'id', dappedEnds: 'id', corbels: 'id', welds: 'id', keptMarks: 'id', dimEdits: 'id', connTemplates: 'id', ownConns: 'id', moreGrids: 'id', workPlanes: 'id', clashRules: 'id', clashBook: 'id', prodLog: 'id', lots: 'id', bundles: 'id', loads: 'id', plateNests: 'id', reportFormats: 'id', barLists: 'id', sendings: 'id', genericWalls: 'id', masonry: 'id', covers: 'id', coverShapes: 'id', trimShapes: 'id', ...SHEETS };
const plainText = (v) => v === undefined || v === null || v === '';
/** Does the value `b` read from a file say what `a` says? A field the reader adds (a default) does not count. */
function kept(a, b) {
  if (a === undefined) return true;
  if (a === null) return b === undefined || b === null;
  if (typeof a === 'number') return typeof b === 'number' && Math.abs(a - b) <= 0.01;
  if (Array.isArray(a)) return Array.isArray(b) ? a.length === b.length && a.every((x, i) => kept(x, b[i])) : !a.length && b === undefined;
  if (typeof a === 'object') return b && typeof b === 'object' && !Array.isArray(b) ? Object.keys(a).every((k) => kept(a[k], b[k])) : !Object.keys(a).length && b === undefined;
  return a === b || (plainText(a) && plainText(b));
}
/** The state as the file reader gives it back, and what it would not keep as it is (names like `members/m3`, `grids`). Throws when it cannot be read at all. */
function readBack(s) {
  const out = readModel({ ...s, format: FORMAT, version: VERSION_LAST }).state, bad = new Set();
  const byName = (k, l, got, f) => {
    if (!Array.isArray(l)) { bad.add(k); return; }
    const by = new Map((got || []).map((x) => [x[f], x])), seen = new Set();
    for (const x of l) { const id = x?.[f]; if (seen.has(id) || !kept(x, by.get(id)) || !by.has(id)) bad.add(k + '/' + id); seen.add(id); }
  };
  for (const k of Object.keys(s)) {
    if (['format', 'version', 'seq', 'copyOf', 'pictures', 'backgrounds', 'refModels', 'pointClouds', 'topics', 'versions', 'ids', 'groups'].includes(k)) continue;
    const inner = Object.keys(INNER).filter((l) => l.split('/')[0] === k);
    if (inner.length) {   // each element, bar, line and level by itself, then what is beside them
      for (const l of inner) { const v = l.split('/').reduce((o, q) => o?.[q], s); if (v !== undefined || !['rc/meshTypes', 'rc/placed'].includes(l)) byName(l, v, listAt(out, l), INNER[l]); }
      const beside = (o) => (o && typeof o === 'object' && !Array.isArray(o) ? Object.fromEntries(Object.entries(o).filter(([q]) => !Object.hasOwn(INNER, k + '/' + q))) : o);
      if (k !== 'levels' && !kept(beside(s[k]), beside(out[k]))) bad.add(k); continue;
    }
    const f = BY_ID[k];
    if (!f) { if (!kept(s[k], out[k])) bad.add(k); continue; }
    if (s[k] !== undefined) byName(k, s[k], out[k], f);
  }
  // these two come without their text here (it is in the Model, by hash)
  if (s.pictures !== undefined && !(Array.isArray(s.pictures) && s.pictures.every((p) => p && typeof p.id === 'string' && kept(p, { id: p.id, ...cleanPicture(p) })))) bad.add('pictures');
  if (s.ids && !cleanIdsRef(s.ids)) bad.add('ids');
  if (Array.isArray(s.pictures)) out.pictures = s.pictures.map((p) => { const c = cleanPicture(p); return c && c.hash && typeof p.id === 'string' ? { id: p.id, ...c } : null; }).filter(Boolean);
  if (!out.pictures?.length) delete out.pictures;
  if (s.backgrounds !== undefined) {   // the same: their files are in the Model
    const list = Array.isArray(s.backgrounds) ? s.backgrounds : [], seen = new Set(); out.backgrounds = [];
    if (list !== s.backgrounds || list.length > MAX_BACKGROUNDS) bad.add('backgrounds');
    for (const p of list.slice(0, MAX_BACKGROUNDS)) { const c = cleanBackground(p); if (!c || !/^u\d+$/.test(p.id) || seen.has(p.id) || !kept(p, { id: p.id, ...c })) bad.add('backgrounds/' + p?.id); else out.backgrounds.push({ id: p.id, ...c }); seen.add(p?.id); }
    if (!out.backgrounds.length) delete out.backgrounds;
  }
  if (s.refModels !== undefined) {   // and the reference models
    const list = Array.isArray(s.refModels) ? s.refModels : [], seen = new Set(); out.refModels = [];
    if (list !== s.refModels || list.length > MAX_REFMODELS) bad.add('refModels');
    for (const p of list.slice(0, MAX_REFMODELS)) { const c = cleanRefModel(p); if (!c || !/^rm-\d{1,9}$/.test(p.id) || seen.has(p.id) || !kept(p, { id: p.id, ...c })) bad.add('refModels/' + p?.id); else out.refModels.push({ id: p.id, ...c }); seen.add(p?.id); }
    if (!out.refModels.length) delete out.refModels;
  }
  if (s.pointClouds !== undefined) {   // and the laser scans
    const list = Array.isArray(s.pointClouds) ? s.pointClouds : [], seen = new Set(); out.pointClouds = [];
    if (list !== s.pointClouds || list.length > MAX_CLOUDS) bad.add('pointClouds');
    for (const p of list.slice(0, MAX_CLOUDS)) { const c = cleanCloud(p); if (!c || !/^pc-\d{1,9}$/.test(p.id) || seen.has(p.id) || !kept(p, { id: p.id, ...c })) bad.add('pointClouds/' + p?.id); else out.pointClouds.push({ id: p.id, ...c }); seen.add(p?.id); }
    if (!out.pointClouds.length) delete out.pointClouds;
  }
  if (s.topics !== undefined) {   // and the issues
    const list = Array.isArray(s.topics) ? s.topics : [], seen = new Set(); out.topics = [];
    if (list !== s.topics || list.length > MAX_TOPICS) bad.add('topics');
    for (const p of list.slice(0, MAX_TOPICS)) { const c = cleanTopic(p); if (!c || seen.has(p.id) || !kept(p, c)) bad.add('topics/' + p?.id); else out.topics.push(c); seen.add(p?.id); }
    if (!out.topics.length) delete out.topics;
  }
  if (s.versions !== undefined) {   // and the versions
    const list = Array.isArray(s.versions) ? s.versions : [], seen = new Set(); out.versions = [];
    if (list !== s.versions || list.length > MAX_VERSIONS) bad.add('versions');
    for (const p of list.slice(0, MAX_VERSIONS)) { const c = cleanVersion(p); if (!c || !/^e\d{1,16}$/.test(p.id) || seen.has(p.id) || !kept(p, { id: p.id, ...c })) bad.add('versions/' + p?.id); else out.versions.push({ id: p.id, ...c }); seen.add(p?.id); }
    if (!out.versions.length) delete out.versions;
  }
  delete out.groups;
  if (s.groups !== undefined) {   // and the named groups: one may name a piece that another person has just deleted, which is no fault of it (groups.js leaves it out, and the next edit tidies it)
    const list = Array.isArray(s.groups) ? s.groups : [], seen = new Set(); out.groups = [];
    if (list !== s.groups || list.length > MAX_GROUPS) bad.add('groups');
    for (const g of list.slice(0, MAX_GROUPS)) { const bare = Array.isArray(g?.of) && !g.of.length, c = bare ? { name: cleanGroupName(g.name), of: [] } : cleanGroup(g); if (!c?.name || !groupIdOk(g.id) || seen.has(g.id) || !kept(g, { id: g.id, ...c })) bad.add('groups/' + g?.id); else out.groups.push({ id: g.id, ...c }); seen.add(g?.id); }
    if (!out.groups.length) delete out.groups;
  }
  if (cleanIdsRef(s.ids)) out.ids = s.ids;
  return { state: out, bad };
}

/** What turns state `a` into `b`, and ops put on a state (central-join.js: a copy brought back to the shop's server). */
export const stepsBetween = (a, b) => mindPlace(mindTops(wholeArcs(wholeWalls(wholeMasonry(shapeOps(fyOps(CORE.diff(whole(a), whole(b)), b, a), b), b), (id) => genericOf(a, id), (id) => genericOf(b, id)), (id) => wallOf(a, id), (id) => wallOf(b, id)), (id) => wallOf(a, id), (id) => wallOf(b, id)), a, b);
/** The top of a wall was made for its length, and its length was changed under its top. So a step that writes its heights or its length says what the other was (`if`), and who opened the session refuses it
 *  where that has changed meanwhile (validate, cutApart): one who divides a wall while another slopes it would leave the slope of a long wall on a short one, and while another makes it higher, two
 *  parts of different heights. Who only reads steps passes it over. */
const wallOf = (s, id) => s.rc?.elements?.find((e) => e.id === id && e.kind === 'wall'), spanOf = (e) => Math.hypot(e.b[0] - e.a[0], e.b[1] - e.a[1]), sameTops = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
const wallStep = (o) => (o.o === 'put' && o.path.length === 4 && o.path[0] === 'rc' && o.path[1] === 'elements' && ['a', 'b', 'tops', 'z0', 'z1'].includes(o.path[3]) ? o.path[2].slice(1) : null);
const isEnd = (o) => o.path[3] === 'a' || o.path[3] === 'b';
function mindTops(ops, was, now) {
  if (!ops.some((o) => o.path && wallStep(o))) return ops;
  return ops.map((o) => {
    const id = o.path && wallStep(o), a = id && was(id), b = a && now(id); if (!b) return o;
    return !isEnd(o) ? { ...o, if: { len: spanOf(a) } } : Math.abs(spanOf(a) - spanOf(b)) > 0.01 ? { ...o, if: { tops: a.tops ?? null, z0: a.z0, z1: a.z1 } } : o;
  });
}
/** Is the wall no longer what a step was made for? What the same set of steps writes itself counts as well: a request (reserve-ask.js) can be several edits in one. */
const cutApart = (ops, now, then) => ops.some((o) => {
  const id = o.if && typeof o.if === 'object' && o.path && wallStep(o); if (!id || (isEnd(o) && o.if.was && !Object.hasOwn(o.if, 'tops'))) return false;
  const a = wallOf(now, id), b = wallOf(then, id); if (!a || !b) return false;
  return !isEnd(o) ? ![a, b].some((e) => Math.abs(spanOf(e) - o.if.len) <= 0.01) : ![a, b].some((e) => sameTops(e.tops, o.if.tops) && ['z0', 'z1'].every((k) => !(Math.abs(e[k] - o.if[k]) > 0.01)));
});
/** What is worked out from the top of a wall or the outline of a slab goes with it, also where this edit left it as it was. Without it, one who makes a wall level while another raises an end
 *  of it would leave a level wall of the other's height, which nobody made. */
function shapeOps(ops, to) {
  const has = new Set(ops.filter((o) => o.o === 'put').map((o) => o.path.join('/'))), more = [];
  for (const { o, path: p, x } of ops) {
    if (o !== 'put' || p.length !== 4 || p[0] !== 'rc' || p[1] !== 'elements' || (p[3] !== 'tops' && p[3] !== 'outline')) continue;
    const el = to.rc?.elements?.find((e) => '#' + e.id === p[2]);
    for (const k of p[3] === 'outline' ? ['L', 'B'] : x ? ['z0', 'z1'] : ['z1']) { const path = [...p.slice(0, 3), k]; if (el?.[k] !== undefined && !has.has(path.join('/'))) more.push({ o: 'put', path, v: el[k] }); }
  }
  return more.length ? [...ops, ...more] : ops;
}
/** The shape of a generic wall (gwall.js) is one thing: its line, thickness, top and openings were checked together. So a step that writes some of it writes all of it: of two people who change
 *  one wall at the same moment the last one has the wall as he saw it, never an opening of one in the shorter wall of the other. The first of these steps says how long the wall was that it was made on
 *  (`if`): who opened the session refuses it where that has changed meanwhile (cutMeanwhile), or a wall that another has just divided would be whole again, over its own second half. */
export const WALL_SHAPE = ['a', 'b', 'side', 'rise', 't', 'z0', 'z1', 'tops', 'open'];
const genericOf = (s, id) => s.genericWalls?.find((x) => x.id === id), genericStep = (o) => (o.o === 'put' && o.path[0] === 'genericWalls' && o.path.length === 3 ? o.path[1].slice(1) : null);
function wholeWalls(ops, was, now) {
  const done = new Set(); if (!ops.some((o) => o.path && genericStep(o))) return ops;
  return ops.flatMap((o) => {
    const id = o.path && genericStep(o), w = id && WALL_SHAPE.includes(o.path[2]) && now(id); if (!w) return [o]; if (done.has(id)) return [];
    done.add(id); const a = was(id);
    return WALL_SHAPE.map((k) => ({ o: 'put', path: ['genericWalls', '#' + id, k], ...(w[k] === undefined ? { x: 1 } : { v: w[k] }), ...(k === 'a' && a ? { if: { len: spanOf(a) } } : {}) }));
  });
}
/** The shape of a wall of pieces (mas/mas-rec.js) in the same way: its line, height, piece, joints, bond, start and openings, and what makes it confined (conf), when it is or was. Its name, phase, waste and mortar go alone. It cannot be divided, so nothing is said of its length. */
export const MASONRY_SHAPE = ['a', 'b', 'side', 'z0', 'z1', 'piece', 'joint', 'head', 'bond', 'start', 'open', 'way'], ofConf = (o) => o.path?.[0] === 'masonry' && o.path[2] === 'conf', masonryStep = (o) => (ofConf(o) || (['put', 'atom'].includes(o.o) && o.path?.[0] === 'masonry' && o.path.length > 2 && MASONRY_SHAPE.includes(o.path[2])) ? o.path[1].slice(1) : null);
function wholeMasonry(ops, to) {
  const done = new Set(); if (!ops.some(masonryStep)) return ops;
  return ops.flatMap((o) => {
    const id = masonryStep(o), w = id && to.masonry?.find((x) => x.id === id); if (!w) return [o]; if (done.has(id)) return [];
    done.add(id); return [...MASONRY_SHAPE, ...(w.conf || ops.some((q) => ofConf(q) && q.path[1] === '#' + id) ? ['conf'] : [])].map((k) => ({ o: 'put', path: ['masonry', '#' + id, k], ...(w[k] === undefined ? { x: 1 } : { v: w[k] }) }));
  });
}
/** The line of a curved concrete wall (rc/wall-arc.js) is one thing too: its ends, its rise, its heights, its thickness and its openings. So a step that writes some of it writes all of it, where the wall is
 *  curved before or after; a wall that is straight in both goes setting by setting, as ever. The first of these steps says what shape it was made on (`if`): who opened the session refuses it where that is
 *  another by now (arcMeanwhile), and also one that was made on a straight wall and would give a curved one other ends. So nobody gets the ends of one with the curve of another, and a window or a thickness that
 *  somebody else has just given the wall is not written over without a word: the second one is asked again. */
const ARC_SHAPE = ['rise', 'a', 'b', 'z0', 'z1', 't', 'open'], rcStep = (o) => (o.o === 'put' && o.path.length === 4 && o.path[0] === 'rc' && o.path[1] === 'elements' ? o.path[2].slice(1) : null);
const arcOf = (w) => ({ a: w.a, b: w.b, rise: w.rise || 0, z0: w.z0, z1: w.z1, t: w.t, open: w.open });
/** The rest of the shape, as far as the step says it. */
const sameBody = (on, w) => ['z0', 'z1', 't'].every((k) => !Number.isFinite(on[k]) || Math.abs(on[k] - w[k]) <= 0.01) && (!Array.isArray(on.open) || JSON.stringify(on.open) === JSON.stringify(w.open || []));
function wholeArcs(ops, was, now) {
  const done = new Map(), arced = (id) => { if (!done.has(id)) { const a = was(id), b = now(id); done.set(id, a && b && (isArc(a) || isArc(b)) ? { a, b, out: false } : null); } return done.get(id); };
  if (!ops.some((o) => o.path && rcStep(o) && arced(rcStep(o)))) return ops;
  return ops.flatMap((o) => {
    const id = o.path && rcStep(o), q = id && ARC_SHAPE.includes(o.path[3]) && arced(id); if (!q) return [o]; if (q.out) return [];
    q.out = true; return ARC_SHAPE.map((k) => ({ o: 'put', path: ['rc', 'elements', '#' + id, k], ...(q.b[k] === undefined ? { x: 1 } : { v: q.b[k] }), ...(k === 'rise' ? { if: { arc: arcOf(q.a) } } : {}) }));
  });
}
/** Was a step made on another line of a concrete wall than the one it has, curved before or after? In their order, as in cutMeanwhile. */
function arcMeanwhile(ops, now) {
  const arced = new Set(ops.filter((o) => o.path && rcStep(o) && o.path[3] === 'rise').map(rcStep));   // these say it themselves
  const at = new Map(), get = (id) => { if (!at.has(id)) { const w = wallOf(now, id); at.set(id, w ? { ...w } : null); } return at.get(id); };
  return ops.some((o) => {
    if (o.path?.[0] !== 'rc' || o.path[1] !== 'elements') return false;
    if (o.path.length === 2 && (o.o === 'add' || o.o === 'del')) { at.set(o.id, o.o === 'add' && o.v?.kind === 'wall' ? { ...o.v } : null); return false; }
    const id = rcStep(o), w = id && get(id), k = id && o.path[3]; if (!w) return false;
    if (k === 'rise') { if (isPlace({ z0: 0, z1: 0, t: 0, ...o.if?.arc }) && !(sameEnds(o.if.arc, w) && sameBody(o.if.arc, w))) return true; }
    else if ((k === 'a' || k === 'b') && isPlace(o.if?.was) && !o.if.was.rise !== !w.rise && !arced.has(id)) return true;
    if (o.x) delete w[k]; else w[k] = o.v; return false;
  });
}
/** Has a generic wall another length than the one a step was made on? The steps are gone through in their order: a request (reserve-ask.js) can be several edits in one, each made on what the one before left. */
function cutMeanwhile(ops, now) {
  const at = new Map(), get = (id) => { if (!at.has(id)) { const w = genericOf(now, id); at.set(id, w ? { ...w } : null); } return at.get(id); };
  return ops.some((o) => {
    if (!o.path || o.path[0] !== 'genericWalls') return false;
    if (o.path.length === 1 && (o.o === 'add' || o.o === 'del')) { at.set(o.id, o.o === 'add' ? { ...o.v } : null); return false; }
    const id = genericStep(o), w = id && get(id), k = o.path[2]; if (!w) return false;
    if (k === 'a' && Number.isFinite(o.if?.len) && Math.abs(spanOf(w) - o.if.len) > 0.01) return true;
    if (o.x) delete w[k]; else w[k] = o.v; return false;
  });
}
/** What can be divided in a state, by its list: the generic walls, and the walls and columns of concrete. A column has no a and b: its line goes up. */
const WALLS = { genericWalls: (s) => s.genericWalls || [], 'rc/elements': (s) => (s.rc?.elements || []).filter((e) => (e.kind === 'wall' && e.a && e.b) || e.kind === 'column') };
const endsOf = (w) => (w.a ? ['a', 'b'] : ['x', 'y', 'z0', 'z1']), atOnePlace = (w, v) => !w.a && !v.a && Math.hypot(w.x - v.x, w.y - v.y) < 1;
const sameEnds = (w, v) => !!w && !!v && (!w.a || Math.abs((w.rise || 0) - (v.rise || 0)) <= 0.01) && endsOf(w).every((k) => [w[k]].flat().every((n, i) => Math.abs(n - [v[k]].flat()[i]) <= 0.01));
/** Does one stand in the other: walls along one line, or columns at one place. */
const standsIn = (w, v) => (w.a && v.a ? alongside(w, v) : atOnePlace(w, v) && Math.min(w.z1, v.z1) - Math.max(w.z0, v.z0) > 1);
/** The wall that a step puts in, or gives an end: { list, id }, with the setting it writes (`f`, endsOf), or null. */
function lineStep(o) {
  const n = o.path?.[0] === 'genericWalls' ? 1 : o.path?.[0] === 'rc' && o.path[1] === 'elements' ? 2 : 0, list = n ? o.path.slice(0, n).join('/') : '';
  if (n && o.o === 'add' && o.path.length === n) return { list, id: o.id };
  return n && o.o === 'put' && o.path.length === n + 2 && (n === 2 ? ['a', 'b', 'x', 'y', 'z0', 'z1'] : ['a', 'b']).includes(o.path[n + 1]) ? { list, id: o.path[n].slice(1), f: o.path[n + 1] } : null;
}
const isOf = (q, w) => !q.f || endsOf(w).includes(q.f);
const wallsAfter = (s, ops) => CORE.apply(JSON.parse(JSON.stringify({ genericWalls: s.genericWalls || [], rc: { elements: s.rc?.elements || [], placed: s.rc?.placed || [] }, corbels: s.corbels || [] })), ops.filter((o) => ['genericWalls', 'corbels'].includes(o.path?.[0]) || (o.path?.[0] === 'rc' && ['elements', 'placed'].includes(o.path[1]))));
/** An undo or a redo that puts a wall back, or gives it another line again, says which walls it stood in then (`beside`; mostly none). If it would stand in any other by now, a part that somebody
 *  made of it meanwhile, or of what was there in its place, the whole step is not done (wallInTheWay): by the window itself (apply), and by who opened the session for what was on the way (validate).
 *  Concrete is also drawn over other concrete on purpose. So where a wall that is there gets its line back, it says too what stood on that line (`line`): while all of that has the ends it had, nobody
 *  divided it, and what is new there was drawn over it. Of a wall that is put back there is none: it was gone, so what was drawn there since is in its place and not over it. */
function mindParts(ops, from, to) {
  const done = new Set();
  return ops.map((o) => {
    const q = lineStep(o), k = q && q.list + '/' + q.id; if (!q || done.has(k)) return o;
    const all = WALLS[q.list](to), w = all.find((x) => x.id === q.id), v = w && WALLS[q.list](from).find((x) => x.id === q.id);
    if (!w || !isOf(q, w) || (v && endsOf(w).every((f) => sameTops(v[f], w[f])))) return o;
    done.add(k); const beside = all.filter((x) => x.id !== q.id && standsIn(w, x)).map((x) => x.id), next = o.o === 'put' && q.list === 'rc/elements' && onLineOf(w);
    return { ...o, if: { ...o.if, beside, ...(next ? { line: WALLS[q.list](from).filter((x) => x.id === q.id || (!beside.includes(x.id) && next(x))).map((x) => [x.id, placeOf(x)]) } : {}) } };
  });
}
/** → (x) => is x on the line of w, in it or up to its ends. */
function onLineOf(w) {
  if (!w.a) return (x) => atOnePlace(w, x) && Math.min(w.z1, x.z1) - Math.max(w.z0, x.z0) > -10;
  const G = geoOf({ a: w.a, b: w.b, ...(w.rise ? { rise: w.rise } : {}) }); return (x) => { if (!x.a || !w.rise !== !x.rise || !(Math.min(w.z1, x.z1) - Math.max(w.z0, x.z0) > 1)) return false; const [p, q] = [G.of(x.a), G.of(x.b)]; return Math.abs(p.off) < 1 && Math.abs(q.off) < 1 && Math.max(p.s, q.s) > -10 && Math.min(p.s, q.s) < G.L + 10; };
}
/** What a step on a concrete wall was made on. Its settings go one by one, so that two people can each change another one. But a step that gives a wall other ends, as dividing it does, says where the wall
 *  was (`was`) and which walls it stood in there (`known`): where the wall has other ends by now, and another wall stands in that place, somebody divided it meanwhile and the step is refused. A bar
 *  placed by hand says where the wall it is of stood (`on`), so that it never stays with one part while it stands in another; `hand`: the bars that the step itself leaves so. So does a corbel, of its column. */
const placeOf = (w) => (w.a ? { a: w.a, b: w.b, ...(w.rise ? { rise: w.rise } : {}), z0: w.z0, z1: w.z1, t: w.t } : { x: w.x, y: w.y, z0: w.z0, z1: w.z1 });
const isPlace = (w) => !!w && [w.z0, w.z1].every(Number.isFinite) && (w.a || w.b ? [w.a, w.b].every((p) => Array.isArray(p) && Number.isFinite(p[0]) && Number.isFinite(p[1])) && Number.isFinite(w.t) && (w.rise === undefined || Number.isFinite(w.rise)) : [w.x, w.y].every(Number.isFinite)), listOf = (l) => (Array.isArray(l) ? l : []);
const corbelStep = (o) => (o.path?.[0] !== 'corbels' ? null : o.o === 'add' && o.path.length === 1 ? 'corbels/#' + o.id : o.o === 'put' && ['host', 'h'].includes(o.path[2]) ? 'corbels/' + o.path[1] : null);
const barStep = (o) => corbelStep(o) || (o.path?.[0] !== 'rc' || o.path[1] !== 'placed' ? null : o.o === 'add' && o.path.length === 2 ? o.id : o.o === 'put' && o.path.length === 4 && ['frame', 'set', 'host'].includes(o.path[3]) ? o.path[2].slice(1) : null);
const barAt = (x) => (x.set ? x.set.path?.[0] : x.frame?.o);
/** What is of a wall or a column and stands somewhere in it: { id, host, p } the bars placed by hand, { id: 'corbels/#…', host, z } the corbels, by their middle. */
const thingsOf = (s) => [...(s.rc?.placed || []).filter((x) => x.host && Array.isArray(barAt(x))).map((x) => ({ id: x.id, host: x.host, p: barAt(x) })), ...(s.corbels || []).filter((c) => c.host?.el).map((c) => ({ id: 'corbels/#' + c.id, host: c.host.el, z: c.host.z - c.h / 2 }))];
const holds = (w, { p, z = p[2] }) => { if (!w.a) return z > w.z0 - 1 && z < w.z1 + 1; if (!p) return false; const { s } = sOf(w, p); return s > -1 && s < (w.rise ? geoOf(w).L : spanOf(w)) + 1; };
/** The wall that holds a bar placed by hand, of these; the same place that decides where it goes when a wall is divided (model.js splitRc). */
export const holderOf = (x, walls) => { const p = barAt(x); return Array.isArray(p) ? walls.find((w) => holds(w, { p })) : undefined; };
/** Those that are not in the wall or the column they are of, or whose own is gone. */
function adrift(s) {
  const by = new Map((s.rc?.elements || []).map((e) => [e.id, e]));
  return thingsOf(s).filter((x) => { const e = by.get(x.host); return !e || ((e.kind === 'wall' || e.kind === 'column') && !holds(e, x)); });
}
/** Does such a one stand in a part of the wall or column that was at `was`. */
const inPart = (x, was, walls) => walls.find((w) => w.id !== x.host && standsIn(was, w) && holds(w, x) && (!w.a || Math.abs(sOf(w, x.p).off) < w.t / 2 + 1));
function mindPlace(ops, from, to) {
  if (!ops.some((o) => (lineStep(o)?.list === 'rc/elements' && o.o === 'put') || barStep(o))) return ops;
  const was = WALLS['rc/elements'](from), now = WALLS['rc/elements'](to), had = new Map(was.map((w) => [w.id, w])), has = new Map(now.map((w) => [w.id, w])), bars = new Map(thingsOf(to).map((x) => [x.id, x])), off = adrift(to), lost = new Set(off.map((x) => x.id));
  return ops.map((o) => {
    const q = o.o === 'put' && lineStep(o), v = q && q.list === 'rc/elements' && had.get(q.id);
    if (v && isOf(q, v)) { const hand = off.filter((x) => inPart(x, v, now)).map((x) => x.id); return { ...o, if: { ...o.if, was: placeOf(v), known: was.filter((x) => x.id !== v.id && standsIn(v, x)).map((x) => x.id), ...(hand.length ? { hand } : {}) } }; }
    const id = barStep(o), h = id && !lost.has(id) && has.get(bars.get(id)?.host); return h ? { ...o, if: { ...o.if, on: placeOf(h) } } : o;
  });
}
/** What stands in the way of a step: the wall it would leave another one standing in, or the bar that would be left with the wrong part ('rc/elements/#r3'), or null. */
export function wallInTheWay(ops, now) {
  const minds = ops.filter((o) => o.path && (Array.isArray(o.if?.beside) || isPlace(o.if?.was) || isPlace(o.if?.on))); if (!minds.length) return null;
  const then = wallsAfter(now, ops), key = (list, x) => list + '/#' + x.id, cast = WALLS['rc/elements'](then), before = WALLS['rc/elements'](now), ends = new Map(); let off = null;
  for (const o of minds) {
    const q = lineStep(o); if (!q) continue;
    if (Array.isArray(o.if.beside)) {
      const all = WALLS[q.list](then), w = all.find((x) => x.id === q.id), x = w && all.find((v) => v.id !== q.id && !o.if.beside.includes(v.id) && standsIn(w, v));
      if (x && !(Array.isArray(o.if.line) && o.if.line.every((l) => Array.isArray(l) && isPlace(l[1]) && sameEnds(l[1], before.find((v) => v.id === l[0]))))) return key(q.list, x);
    }
    if (isPlace(o.if.was) && q.list === 'rc/elements') ends.set(q.id, [...(ends.get(q.id) || []), o.if]);
  }
  const drawn = (x, w) => { const v = before.find((q) => q.id === x.id); return !!v && standsIn(w, v); };   // what stands in the wall as it is now is no part of it: somebody drew it there
  for (const [id, l] of ends) {   // several of one wall: a request can be several edits in one (reserve-ask.js), and the first of them was made on what is here
    const w = before.find((x) => x.id === id); if (!w || l.some(({ was }) => sameEnds(was, w))) continue;
    for (const { was, known } of l) if (cast.some((x) => x.id !== id && !listOf(known).includes(x.id) && standsIn(was, x) && !drawn(x, w))) return key('rc/elements', w);
  }
  if (!(then.rc.placed.length || then.corbels?.length) || !(ends.size || minds.some((o) => o.if.on))) return null;
  const had = new Set(adrift(now).map((x) => x.id)); off = adrift(then).filter((x) => !had.has(x.id));
  for (const x of off) {
    for (const l of ends.values()) for (const { was, hand } of l) if (!listOf(hand).includes(x.id) && inPart(x, was, cast)) return x.p ? key('rc/placed', x) : x.id;
    for (const o of minds) if (isPlace(o.if.on) && barStep(o) === x.id) { const w = inPart(x, o.if.on, cast); if (w) return key('rc/elements', w); }
  }
  return null;
}
export const putSteps = (state, ops) => applyTo(state, ops.filter(pathOk));
/** An edit that a window from before number 14 kept in the browser says a whole list of concrete, grid lines or levels (corbels: before 52): the same edit with a step for each thing it changed, so that what others did meanwhile stays. */
export function newerEdit(p) {
  const whole1 = (op) => op.o === 'put' && op.path && ['rc', 'grids', 'levels', 'corbels'].includes(op.path[0]) && op.path.length <= 2 && !op.path.some((q) => q[0] === '#') && (op.path.length === 1 || Object.hasOwn(INNER, op.path.join('/')) || op.path[1] === 'settings');
  if (!p.ops.some(whole1)) return p;
  const said = (ops) => { const s = {}; for (const op of ops || []) if (whole1(op) && !op.x) { if (op.path.length === 1) s[op.path[0]] = op.v; else (s[op.path[0]] ||= {})[op.path[1]] = op.v; } return whole(s); };
  const a = said(p.inverse), b = said(p.ops), keep = (l) => (l || []).filter((op) => !whole1(op)), ops = [...keep(p.ops), ...CORE.diff(a, b)], inverse = [...keep(p.inverse), ...CORE.diff(b, a)], keys = new Set(p.ops.filter(whole1).map((op) => 'meta:' + op.path.join('/')));
  return { ...p, ops, inverse, touched: [...(p.touched || []).filter((q) => !keys.has(q.k)), ...CORE.touched(CORE.diff(a, b))] };
}

export function createLive(getModel) {
  let client = null, g = 0, queued = false, bound = null;
  const M = () => bound || getModel();   // from bind on, the model the session was started on: what comes in late never reaches a file opened since
  const num = (s) => +String(s).replace(/^\D+/, '');
  function claimIds() {
    if (!client || !client.c) return;
    const s = M().state, lo = client.c * ID_BLOCK, hi = lo + ID_BLOCK;
    let next = lo + 1;
    const see = (id) => { const n = num(id); if (n > lo && n < hi && n >= next) next = n + 1; };
    eachId(s, see);
    s.seq = Math.max(next, s.seq > lo && s.seq < hi ? s.seq : 0);
    adopt(['k:seq']);
  }
  function releaseIds() {
    const s = M().state;
    let top = s.seq || 1;
    eachId(s, (id) => { top = Math.max(top, num(id) + 1 || 0); });
    s.seq = top;
    adopt(['k:seq']);
  }
  // 0.11 (live-fix-11): the model keeps its undo history as chunks (lib/history ChunkHistory, model.h); an edit that reaches the state
  // from outside a step (others' ops, the client's own undo, a claimed counter) is adopted into that table without a step, or the
  // next local step is cut against a stale table (its `before` names chunks that are gone, and others' edits look like this person's)
  const adopt = (keys) => { const m = M(); if (m.h && typeof m.h.sync === 'function') m.h.sync(m.state, keys ? { keys } : {}); };
  const changed = () => { const m = M(); m.version++; if (!queued) { queued = true; Promise.resolve().then(() => { queued = false; M().emit('change'); }); } };
  /** The pictures' PNGs, the IDS text and the copies of issued sheets that `ops` (or, without ops, the whole state) names, up to `max` characters in all. */
  function textsOf(max, ops = null) {
    const m = M(), said = ops && JSON.stringify(ops.map((o) => o.v ?? null)), out = [];
    let left = max - (said ? said.length : 0);
    const has = new Set(), take = (h, store) => { const text = h && !has.has(h) && (!said || said.includes(h)) ? store?.get(h) : null; if (text && text.length <= left) { has.add(h); out.push(text); left -= text.length; } };
    take(m.state.ids?.hash, m.idsTexts);
    for (const p of m.state.pictures || []) take(p.hash, m.pictureSrcs);
    for (const h of namedFiles(m.state)) take(h, m.refFiles);
    // the sheets as issued, the newest first; an edit names the copies only, and the pictures on those that go with it go too
    const kept = [...m.namedCopies()].reverse();
    for (const h of kept) take(h, m.issueCopies);
    if (said) for (const h of kept) if (has.has(h)) for (const p of copyPictures(m.issueCopies.get(h))) { const text = has.has(p) ? null : m.issueCopies.get(p); if (text && text.length <= left) { has.add(p); out.push(text); left -= text.length; } }
    return out;
  }
  /** Keeps the texts that came with an edit or a snapshot, when the state names them. */
  function keepTexts(list) {
    if (!Array.isArray(list)) return;
    const m = M();
    let copies = m.namedCopies();
    const isCopy = (x) => typeof x === 'string' && x.startsWith('DCS1.');
    let first = list.slice(0, 20000);
    first = [...first.filter(isCopy), null, ...first.filter((x) => !isCopy(x))];   // the copies, then the pictures they turn out to name
    for (const text of first) {
      if (text === null) { copies = m.namedCopies(); continue; }
      if (typeof text !== 'string' || text.length > 8e6) continue;
      const h = idsHash(text);
      if (copies.has(h)) { if (cleanStored(text)) m.issueCopies.put(text); }
      else if ((m.state.pictures || []).some((p) => p.hash === h)) { if (pngSize(text)) m.pictureSrcs?.put(text); } else if (namedFiles(m.state).includes(h)) { if (packedText(text)) m.refFiles.put(text); } else if (m.state.ids?.hash === h) m.idsTexts?.put(text);
    }
  }
  const hosted = {};   // what build() keeps between looks at the edits of others
  const live = {
    app: 'detailcraft', schema: SCHEMA,
    get client() { return client; },
    onLocalChange(cb) { live.report = cb; if (!client) bound = null; },   // a new session starts on the model open now, not on the last one's
    apply(ops, how = '') {
      const m = M(); if ((how === 'undo' || how === 'redo') && (wallInTheWay(ops, m.state) || arcMeanwhile(ops, m.state))) throw Object.assign(new Error('a wall of somebody else is there now'), { wall: true });   // i18n-ignore: live-client.js says that somebody changed it since
      applyTo(m.state, ops.filter(pathOk));
      for (const st of [...m.undoStack, ...m.redoStack]) st.stale = true;   // the model's own step would take back what came in since
      for (const op of ops) if (op.o === 'g') keepTexts(op.texts);
      adopt(); changed();
    },
    invert(ops) {
      const s = M().state, after = (id) => { const e = { ...wallOf(s, id) }; for (const o of ops) if (o.path && wallStep(o) === id) { if (o.x) delete e[o.path[3]]; else e[o.path[3]] = o.v; } return e.a && e.b ? e : undefined; };
      const ends = new Map(); for (const o of ops) { const id = o.path && genericStep(o); if (id && !o.x && (o.path[2] === 'a' || o.path[2] === 'b')) ends.set(id, { ...ends.get(id), [o.path[2]]: o.v }); }
      const left = (id) => { const w = { ...genericOf(s, id), ...ends.get(id) }; return w.a && w.b ? w : undefined; };   // its ends once the steps are in
      let then = null; const curved = (id) => wallOf(then ||= wallsAfter(s, ops), id);
      const back = mindTops(wholeArcs(wholeWalls(wholeMasonry(fyOps(CORE.invert(s, unstamped(ops).filter((op) => !isFyDefault(op))), s), s), left, (id) => genericOf(s, id)), curved, (id) => wallOf(s, id)), after, (id) => wallOf(s, id));
      if (!back.some((o) => lineStep(o) || barStep(o))) return back;
      then ||= wallsAfter(s, ops); return mindParts(mindPlace(back, then, s), then, s);
    },
    /** An edit always names something: one that only takes a save along, or its undo (`stamps` on the mark), reads the details. */
    touched(ops) { const out = CORE.touched(unstamped(ops).filter((op) => !isFyDefault(op))); return out.length || !ops.some((op) => isStamp(op) || op.stamps) ? out : [{ k: 'meta:docinfo', m: 'r' }]; },
    /** EG.41 (studio_PART_2; the adapter line from detail_PART_3): where a step landed. A DetailCraft model is one place, so the sheet is always ''
     *  (the model); the area is the plan extent (x, y in mm) of every member, footing, stair, connection or bolt group an op adds, changes or removes
     *  (an item that is gone, or a connection whose members are, is looked up as it is now; one that cannot be found is unbounded). A step with
     *  nothing in space (name, levels, settings, phases) has no area: under an area scope it is refused, never let through. */
    where(ops) {
      const st = M().state, box = [Infinity, Infinity, -Infinity, -Infinity];
      let any = false, unbounded = false;
      const grow = (x, y) => { if (!Number.isFinite(x) || !Number.isFinite(y)) return; if (x < box[0]) box[0] = x; if (y < box[1]) box[1] = y; if (x > box[2]) box[2] = x; if (y > box[3]) box[3] = y; any = true; };
      const byId = (list, id) => (st[list] || []).find((x) => x && x.id === id);
      const member = (m) => { if (Array.isArray(m.start)) grow(m.start[0], m.start[1]); if (Array.isArray(m.end)) grow(m.end[0], m.end[1]); };
      const names = (v, out, depth = 0) => { if (depth > 5) return out; if (typeof v === 'string' && /^m\d+$/.test(v)) out.add(v); else if (Array.isArray(v)) v.forEach((x) => names(x, out, depth + 1)); else if (v && typeof v === 'object') parts(v).forEach((x) => names(x, out, depth + 1)); return out; };
      const item = (list, v) => {
        if (list === 'members') member(v);
        else if (list === 'footings') { const r = Math.max(+v.L || 0, +v.B || 0) / 2; grow(v.x - r, v.y - r); grow(v.x + r, v.y + r); }
        else if (list === 'stairs') grow(v.x, v.y);
        else if (list === 'genericWalls') { const w = cleanGeneric(v); if (w) for (const [x, y] of footprint(w)) grow(x, y); else unbounded = true; }
        else if (list === 'masonry') { const w = cleanMasonry(v); if (w) for (const [x, y] of footprint(bodyOf(w))) grow(x, y); else unbounded = true; }
        else if (list === 'covers') { const at = coverCorners(cleanCover(v)); for (const [x, y] of at) grow(x, y); if (!at.length) unbounded = true; }
        else { let found = false; for (const id of names({ ...v, id: undefined }, new Set())) { const m = byId('members', id); if (m) { member(m); found = true; } } if (!found && !(Number.isFinite(v.x) && Number.isFinite(v.y))) unbounded = true; else if (Number.isFinite(v.x)) grow(v.x, v.y); }
      };
      for (const op of ops || []) {
        if (!op || !Array.isArray(op.path) || op.o === 'g') continue;
        const list = op.path[0];
        if (!['members', 'connections', 'footings', 'stairs', 'bolts', 'welds', 'edgeWelds', 'genericWalls', 'masonry', 'covers'].includes(list)) continue;
        const hash = op.path.find((x) => typeof x === 'string' && x[0] === '#');
        const id = hash ? hash.slice(1) : op.id;
        if (op.v !== undefined && (op.o === 'add' || op.o === 'atom' && !hash) && op.v && typeof op.v === 'object') { item(list, op.v); continue; }
        const cur = id !== undefined ? byId(list, String(id)) : null;
        if (cur) item(list, cur); else unbounded = true;
      }
      if (!any) return unbounded ? { sheet: '', box: null } : null;
      return { sheet: '', box: unbounded ? null : [box[0], box[1], box[2], box[3]], cur: [(box[0] + box[2]) / 2, (box[1] + box[3]) / 2] };
    },
    sheetLabel() { return t('live.where.model'); },
    /** The host's checks: the model with the edit in it reads as a file does, nothing refused or changed that was not before; and every member a
     *  connection, bolt group or stair names is in it, and so is every profile the edit leaves in use
     *  (one person removes or renames a profile while another places a member with it). `see(after, now)`: one more look, by the shop's server (server/room.mjs), → a reason or null. */
    validate(ops, see = null) {
      if (!Array.isArray(ops) || !ops.every((op) => op && typeof op === 'object' && pathOk(op))) return 'invalid';
      const now = M().state;
      let s;
      try {
        if (intoList(whole(now), ops)) return 'invalid';
        s = applyTo(JSON.parse(JSON.stringify(now)), ops);
        if (cutApart(ops, now, s) || cutMeanwhile(ops, now) || arcMeanwhile(ops, now) || wallInTheWay(ops, now)) return 'invalid';   // before it is read: what it reads as would be a wall nobody made
        const { bad } = readBack(s);
        if (bad.size) { const had = readBack(now).bad; for (const k of bad) if (!had.has(k)) return 'invalid'; }
        const why = see ? see(s, now) : mayReach(ops) && (now.sendings || s.sendings) && sentWhy(now, s, hosted) ? 'sent' : null; if (why) return why;   // no server: who opened the session looks whether it changes what was sent to production
      } catch { return 'invalid'; }
      const ids = new Set((s.members || []).map((m) => m.id));
      const bad = (v) => (typeof v === 'string' && /^m\d+$/.test(v) ? !ids.has(v) : Array.isArray(v) ? v.some(bad) : v && typeof v === 'object' ? parts(v).some(bad) : false);
      for (const k of ['connections', 'bolts', 'stairs', 'footings']) for (const x of s[k] || []) if (bad({ ...x, id: undefined, design: undefined })) return 'invalid';
      if (s.welds?.length) {   // a weld put in by hand on something that has just gone; one that a file already had so is left
        const own = (x) => new Set([...(x.members || []), ...(x.connections || []), ...(x.stairs || []), ...(x.plant || [])].map((q) => q.id)), lost = (x) => { const has = own(x); return (x.welds || []).filter((w) => !w.on.every((id) => has.has(ownerOf(id)))).map((w) => w.id); }, l = lost(s);
        if (l.length) { const had = new Set(lost(now)); if (l.some((id) => !had.has(id))) return 'invalid'; }
      }
      if (s.connections?.some((c) => c.extra?.own)) {   // a joint made with a connection of the user's that has just gone
        // or whose definition holds the end where the joint does not say so (its own edit was on the way); or two that hold one end
        const lost = (x) => {
          const owns = new Map((x.ownConns || []).map((d) => [d.id, d])), held = new Map();
          for (const c of x.connections || []) for (const k of kindAsk(c, 'takes', c) || []) held.set(k, [...(held.get(k) || []), c]);
          return [...(x.connections || []).filter((c) => c.extra?.own && (!owns.has(c.extra.own) || !!owns.get(c.extra.own).adds !== !!c.extra.adds)).map((c) => c.id), ...[...held].filter(([, l]) => l.length > 1 && l.some((c) => c.extra?.own)).map(([k]) => k)];
        }, l = lost(s);
        if (l.length) { const had = new Set(lost(now)); if (l.some((id) => !had.has(id))) return 'invalid'; }
      }
      // a profile two people changed at once can still be made, a new one has no name of the catalog (it would change every piece that is one: the program refuses it too), and none is gone that something uses by now
      if (ops.some((op) => op.path?.[0] === 'profiles')) {
        const key = (p) => p.name.toUpperCase(), had = new Set((now.profiles || []).map(key));
        if (!(s.profiles || []).every((p) => cleanCustom(p, { saved: had.has(key(p)) }).ok)) return 'invalid';
      }
      if ((now.profiles || []).some((p) => !getProfile(p.name, s.profiles || [])) && ((used) => now.profiles.some((p) => used.has(p.name.toUpperCase()) && !getProfile(p.name, s.profiles || [])))(usedProfiles(s))) return 'invalid';
      if (ops.some((op) => ['profiles', 'members', 'stairs', 'plant'].includes(op.path?.[0]))) { const before = lostProfiles(now); for (const name of lostProfiles(s)) if (!before.has(name)) return 'invalid'; }
      return null;
    },
    /** `lean`: without the pictures' PNGs and the IDS text (a class room's copy has a small limit). An older window reads only `state`. */
    snapshot({ lean = false } = {}) { const texts = lean ? [] : textsOf(SNAPSHOT_TEXT); return pack({ v: SCHEMA, state: JSON.stringify(M().state), ...(texts.length ? { texts } : {}) }); },
    load(bytes) {
      const x = unpack(bytes);
      if (!x || x.v !== SCHEMA || typeof x.state !== 'string') throw new Error('live snapshot: unknown format');   // i18n-ignore (protocol)
      const m = M(), seq = m.state.seq, got = JSON.parse(x.state), back = readBack(got);
      m.state = Object.assign(back.bad.size ? back.state : got, { seq });   // as a file is read: what cannot be used is left out
      keepTexts(x.texts);
      m.undoStack = []; m.redoStack = [];
      claimIds();
      m.version++; m.emit('load');
    },
    /** The texts the state names by hash and this window has not got; and some of them, given from elsewhere (central.js: they do not all fit in an edit). */
    lacking() { const m = M(), s = m.state, out = new Set(); if (s.ids?.hash && !m.idsTexts.has(s.ids.hash)) out.add(s.ids.hash); for (const p of s.pictures || []) if (p.hash && !m.pictureSrcs.has(p.hash)) out.add(p.hash); for (const h of namedFiles(s)) if (h && !m.refFiles.has(h)) out.add(h); for (const h of m.namedCopies()) if (!m.issueCopies.has(h)) out.add(h); return [...out]; },
    give(texts) { keepTexts(texts); changed(); },
    textOf(h) { const m = M(); return m.idsTexts.get(h) || m.pictureSrcs.get(h) || m.refFiles.get(h) || m.issueCopies.get(h) || null; },
    hash() { const s = JSON.parse(JSON.stringify(M().state)); delete s.seq; delete s.copyOf; return canonical(s); },
    bind(c) {
      client = c;
      const m = bound = getModel();
      m.undoStack = []; m.redoStack = [];
      claimIds(); adopt();   // what was put in outside an edit before the session (the details of a new model) is in every window's copy: it is no part of the first edit here
      c.on('welcome', () => claimIds());
      m.editRoom = ISSUE_ROOM;
      const orig = { change: m.change, undo: m.undo, redo: m.redo };
      const send = (label, a0, b0) => {
        const ops = stepsBetween(a0, b0);
        if (!ops.length) return;
        const back = unstamped(mindParts(stepsBetween(b0, a0), b0, a0)), mark = { o: 'g', g: 's' + (++g), ...(back.length ? {} : { stamps: 1 }) }, texts = textsOf(STEP_TEXT, ops), step = { label: label || '', ops: [{ ...mark, ...(texts.length ? { texts } : {}) }, ...ops], inverse: [mark, ...back] };
        if (live.report) live.report(step); else client.localChange(step);   // `report`: the client's, or the class room's between them (live-classroom.js)
      };
      // In a class room nobody else edits the file open here, and the session's undo does not know it: the model's own steps do.
      const own = () => !!client?.adapter?.ownSteps;
      const can = (st) => m[st].length > 0 && !m[st].at(-1).stale;
      const step = (k, st) => {
        if (!can(st)) return null;
        const a = JSON.parse(JSON.stringify(m.state)), l = orig[k].call(m);
        if (l !== null) send(l, a, m.state);
        return l;
      };
      m.change = function (label, fn) {
        if (client?.role === 'viewer' && !own()) throw new Error(client.lookText?.(label) || t('live.refused.role'));   // before it is made: who called must not go on as if it were
        const n = m.undoStack.length, top0 = m.undoStack[n - 1];
        const r = orig.change.call(m, label, fn);
        const top = m.undoStack[m.undoStack.length - 1];
        if (client && top && top !== top0 && !top.live) {
          top.live = true;
          send(label, JSON.parse(top.before), m.state);
        }
        return r;
      };
      const topLabel = (st) => (st.length ? st[st.length - 1].label || '' : '');
      m.undo = () => { if (own()) return step('undo', 'undoStack'); const l = topLabel(client.undoStack); m.stepSaid = !!client.undoClient?.().undoStack.length; if (!client.undo()) return null; m.emit('undo'); return l; };
      m.redo = () => { if (own()) return step('redo', 'redoStack'); const l = topLabel(client.redoStack); m.stepSaid = !!client.undoClient?.().redoStack.length; if (!client.redo()) return null; m.emit('redo'); return l; };
      Object.defineProperty(m, 'canUndo', { configurable: true, get: () => (own() ? can('undoStack') : !!client && (client.canUndo() || client.pending.some((p) => p.kind === 'do'))) });
      Object.defineProperty(m, 'canRedo', { configurable: true, get: () => (own() ? can('redoStack') : !!client && client.canRedo()) });
      live.restore = () => { for (const k of ['editRoom', 'change', 'undo', 'redo', 'canUndo', 'canRedo', 'stepSaid']) delete m[k]; };
      return live;
    },
    unbind() { live.restore?.(); releaseIds(); const m = M(); m.undoStack = []; m.redoStack = []; client = null; },
    afterApply() { if (!queued) { queued = true; Promise.resolve().then(() => { queued = false; M().emit('change'); }); } },
  };
  return live;
}

/** Studio's entry point: the adapter for the model open in this window (window.detailcraft), or null. */
export function createLiveAdapter({ host } = {}) {
  const app = globalThis.detailcraft;
  if (!app || !app.model) return null;
  const a = createLive(() => app.model);
  const lv = host && host.live;
  if (lv && lv.on) {
    let offs = [];
    const say = (m) => { try { app.print && app.print(m); } catch { /* no message line */ } };
    const off = lv.on((c) => {
      if (c && c.adapter === a) { a.bind(c); offs = app.central?.messages ? app.central.messages(c) : messages(c, say);   // central.js says why the shop's server put an edit back
         offs.push(attachPresence(c, a, presenceView(app), { t })); app.live = a; }
      else if (!c && a.client) { offs.forEach((f) => f()); a.unbind(); app.live = null; off(); }
    });
  }
  return a;
}

/**
 * Where DetailCraft's pointer is and where others' go (0.9 SU.1112, live-presence.js): model millimetres, the point on the
 * part under the pointer (else the plane through the view's centre); selections as boxes round each part's points.
 */
export function presenceView(app) {
  const v = () => app.view;
  const tv = threeView({
    camera: () => v() && v().camera, scale: 0.001,
    target: () => { const c = v() && v().controls && v().controls.target; return c ? [c.x, c.y, c.z] : null; },
    hit: (x, y, w, h) => { const r = v() && v().pickRef ? v().pickRef({ x, y, w, h }) : null; return r && r.point ? r.point : null; },
  });
  const boxOf = (m, r) => {
    if (!r) return null;
    if (r.kind === 'member') { const x = m.member(r.id); return x ? pointsBox({ s: x.start, e: x.end }) : null; }
    if (r.kind === 'conn') { const x = m.connection(r.id); return x ? pointsBox([x.a, x.b, x.support, x.brace, x.purlin, x.beam, x.column].filter(Boolean).map((id) => { const q = m.member(id); return q ? [q.start, q.end] : null; })) : null; }
    const x = r.kind === 'footing' ? m.footing(r.id) : r.kind === 'stair' ? m.stair(r.id) : null;
    return x ? pointsBox(x) : null;
  };
  return {
    get el() { return v() && v().canvas; },
    toModel: tv.toModel, toScreen: tv.toScreen,
    ...threeFollow({ camera: () => v() && v().camera, controls: () => v() && v().controls, scale: 0.001, render: () => { const x = v(); if (x && x.render) x.render(); } }),   // 0.9 ED.1
    selection: () => { const m = app.model; return (app.selected || []).slice(0, 64).map((r) => boxOf(m, r)).filter(Boolean); },
    hidden: () => { const c = v() && v().canvas; return !c || !c.isConnected || c.offsetParent === null; },
  };
}
/** A browser opening a link with #live=<code> (a page a host serves on the LAN) or ?live=<ROOM>#<secret> joins. */
export async function joinFromPage(app, fileHost, w = globalThis) {
  return joinPageInvite(app, fileHost, w, createLiveAdapter, () => t('live.guest'));
}
