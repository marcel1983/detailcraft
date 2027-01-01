/* SPDX-License-Identifier: Apache-2.0 */
/**
 * build.js — turns the stored model into the parts a fabricator gets. No DOM. Millimeters.
 *
 *   build(state) → { parts, bolts, welds, footings, problems, byId, studs (Map part id → its shear studs, studs.js), infos (connection id → what its generator reports: a shear
 *                  tab's face/skew/slope, a gusset's mode, a mitre's angle and joint frame), handWelds (only with welds put in by hand: hand-welds.js places) }
 *
 * part = { id, member (stored member id or null), conn (connection id or null), type, role, ifc,
 *          name, profile (resolved), profileName, material, frame (o = the cut start; x, u, v; len = cut
 *          length), voff, length, holes: [{ face, x, y, d, conn? }], cuts: [cope …], attachTo (the
 *          main part an end/base plate is welded to), weight (kg) }
 * part.stair: the stair a stringer or tread belongs to (0.4 D23; ids "<stair>.stringerL", "<stair>.tread3" …; type
 * 'stringer' or 'plate'; the treads and the right stringer are attached to the left one, so a stair is one assembly).
 * A member of two angles back to back ('2L…', double-angle.js) is two parts: <member> and <member>.2, each an angle with its own frame; the second is attached to the first.
 * part.shell, part.shellFrame: a rolled, conical or twisted plate (shell.js): its outline is its flat pattern, its frame the plane that touches it in the middle.
 * part.bought: grating, drawn as the plate of its weight (profile) and called what it is (profileName): bought to size, not cut from plate.
 * part.outline: a shaped plate's outline (plate.js; FX.852): its weight is that face × thickness, not the box.
 * part.attachTo also comes from a member's own `attach` (a built-up member, an imported assembly); `weld` makes a fillet.
 * part.phase: the member's phase; a plate's is its main member's (0.4 D13). bolt.phase: its connection's (the main
 * member's). footing.phase likewise.
 * Hole x is measured along the part from its cut start; y is across the face (u on flanges and
 * plates, v on webs: both from the section's center). Connections cut parts back (setbacks) and
 * add plates, holes, bolts and welds; nothing they make is stored.
 * A mitre (0.7.1 71.20) cuts an end on a plane instead (`planes`): the part then runs from the nearest to the farthest
 * point of its section box between its end faces (length = overall length, its smallest x is 0), and `part.endCuts`
 * { start, end } holds each cut face as { x0, ku, kv } (geom.js endX); a square end is null.
 */
import { joistParts } from './joist-shape.js';
import { zoneFaults } from './conn-seismic.js';
import { getProfile, missesSteel, PL_MAX_T, PL_MAX_W } from './profiles.js';
import { cellKey } from './cells.js';
import { cutFace, farX, frame, voffFor, toLocal, add, mul, sub, dot, dist, endX } from './geom.js';
import { weldPending, zeroSizes, paramLabel } from './connections.js';
import { isBeamEnd, mainOf, membersOf, kindOfType, kindHas, kindAsk, allParams, hidden } from './conn-kinds.js';   // each kind's generator
import { offSteel, unfitCopes, typed } from './on-steel.js';
import { misfits } from './bolt-fit.js';   // bolts, holes and welds that cannot be made as they are set
import { footingBars, footingProblems } from './rebar.js';
import { stairGeometry, sayProblem, steelOf } from './stair.js';
import { roomOf } from './stair-room.js';   // a stair with turns, landings and storeys: headroom, opening, levels
import { overFile } from './model.js';
import { ruled, relength, ruledStair, boltFaults } from './bolt-rule.js';   // lengths by the bolt's standard, and bolts too short
import { boltRow } from './bolt-size.js';
import { endNeeds, shortMembers } from './short-member.js';   // members shorter than the connections at their ends need
import { build as plantBuild } from './plantsteel/plantsteel.js';   // 0.13 FX.745: guard rails, ladders and decks of the plant steel records
import { t } from './i18n.js';
import { whereAt } from './sheet-lang.js';
import { outlineArea } from './plate.js';   // FX.852: plates with any outline
import { STEEL_DENSITY } from './profiles.js';
import { cleanSlot, holeSize } from './slot.js';
import { underCode, connCode } from './bolt-code.js';
import { tieFootings } from './base-footing.js';
import { stockProblems } from './foot-check.js';
import { STOCK } from './foot-rec.js';
import { drillDoublers, weldsHeld, partsMeet } from './conn-meet.js';   // joints that meet at one place, and welds past the end of what holds them
import { boltLimits } from './bolt-limits.js';   // AISC spacing and edge distances, on the finished parts
import { thruFit } from './conn-webplate.js';   // bolts through a tube
import { withSlots, washersOver, washersFit } from './conn-slots.js';   // oversize and slotted holes, and the washers over them
import { rodSection } from './rod-section.js';
import { railPart, railHoles, railFeet } from './rail-build.js';   // a railing's tubes: coped ends, bends
import { saddleFace, saddleX, saddleMisses } from './saddle.js';   // a round tube's end on another round tube
import { partCurve, dirAt } from './curve.js';   // a member rolled to an arc
import { isCurved, tangentDrafts, bentJoint, curvedCut, partFrame } from './curve-build.js';   // … to several runs, or a helix
import { isPartCut, isEndCut, localCut, onSection } from './part-cuts.js';   // slots in tubes
import { carved, isCarve, cutFault } from './block-cut.js';   // cuts of any shape
import { piecesOf } from './step-part.js';
import { sharedAll } from './erect-share.js';
import { ownsOf } from './own-state.js';   // connections of the user's
import { spotOf, sameSpot } from './samespot.js';   // a piece put twice in one place
import { layout as bendLayout } from './bend.js';   // a plate bent on a press brake
import { shapePart, sayShell } from './shell-part.js';   // a plate rolled, conical or twisted
import { buildHandWelds } from './hand-welds.js';   // welds put in by hand
import { twoAngles, TWIN } from './double-angle.js';   // a double angle is two parts
import { buildStuds, embedStuds, upOf, STUD_RIBS } from './studs.js';   // camber and shear studs of composite beams
import { formShop } from './gen-shop.js';   // what the shop has to know of a form's pieces

export const IFC_CLASS = { beam: 'IfcBeam', column: 'IfcColumn', brace: 'IfcMember', plate: 'IfcPlate', stringer: 'IfcMember' };
const ROLE = { beam: 'build.role.beam', column: 'build.role.column', brace: 'build.role.brace', plate: 'build.role.plate' };
/** A part as a problem names it: what it is, then its name; once when the name says what it is (a connection's plate, a beam called "Beam 12"). */
const partCalled = ({ role = '', name }) => { const n = name || ''; return (n + ' ').toLowerCase().startsWith(role.toLowerCase() + ' ') ? n : (role + ' ' + n).trim(); };

/** A connection's bolts against what they hold: too short for the nut (about 0.8 d thick at the least; those bolt-size.js knows are looked at last, boltFaults). Against their holes: bolt-fit.js. */
function boltFit(bolts = []) {
  const mine = bolts.filter((b) => b.kind === 'BOLT' && b.grip > 0), out = [], short = mine.filter((b) => !boltRow(b.d, b.grade) && b.length < b.grip + 0.8 * b.d - 0.05).sort((a, b) => a.length - a.grip - b.length + b.grip)[0];
  if (short) out.push(t('conn.warn.bolt-length', { l: mm1(short.length), grip: mm1(short.grip) }));
  return out;
}
/** A connection's generator result with the section of each plate it makes (`sections`). A size at 0 is told; one that leaves a plate nothing to be made of: not built. */
function generate(c, parts, conns, profiles, code, owns) {
  if (!kindOfType(c.type)) return { problems: [t('build.err.connection')] };
  const ctx = { parts, conns, owns, profiles }, r = underCode(code, () => ruled(c, (q) => withSlots(q, kindAsk(q, 'build', q, ctx), ctx)));
  if (!r.plates) return r;
  const zero = (key) => zeroSizes(c.type, c.params).map((k) => t(key, { name: paramLabel(c.type, k) }));
  const sections = r.plates.map((q) => q.section || getProfile(q.profileName, profiles)), bad = r.plates.find((q, i) => !sections[i] || !(dist(q.start, q.end) > 0.01));
  if (bad && /^PL/i.test(bad.profileName) && !getProfile(bad.profileName, profiles)) return { problems: [[t('build.err.plate-size', { name: bad.profileName, maxT: PL_MAX_T, maxW: PL_MAX_W }), ...zero('conn.warn.no-size')].join(' ')] };   // and which setting is at 0
  if (bad) { const none = zero('conn.err.no-size'); return { problems: none.length ? none : [t('build.err.profile', { name: bad.profileName })] }; }
  const fit = misfits(c, r), said = new Set(fit.map((q) => q.fills.name || q.fills.hole)), none = zeroSizes(c.type, c.params).map((k) => paramLabel(c.type, k)).filter((name) => !said.has(name));   // one setting, one line
  return { ...r, sections, misfits: fit, problems: [...r.problems, ...none.map((name) => t('conn.warn.no-size', { name })), ...boltFit(r.bolts)] };
}

/** The two parts of a double angle cut from a to b: each angle runs its own way, so a cut or a hole typed on the member is turned to it. */
function anglesMade(id, d, faces, a, b, problems, drafts) {
  const { m, profile: P } = d, F = faces, slanted = (q) => q && (q.saddle || Math.abs(q.ku) > 1e-6);
  const both = (e) => slanted(F[e]) && d.plane[e]?.both;   // each angle is cut on the plane, wherever it is
  if ((slanted(F.start) && !both('start')) || (slanted(F.end) && !both('end')) || m.cuts.some((c) => !isEndCut(c)) || d.cuts.length || m.holes.length || m.curve) problems.push({ ref: id, text: t('build.warn.double-cut') });
  const pair = twoAngles(P, d.frame, d.voff, a, b);
  return pair.map((q0, i) => {
    /** The plane of an end on this angle, along the member's line: by the middle of the angle's own section, and its own two ways. */
    const own = (e) => { const s = F[e], g = q0.frame, u = dot(sub(g.o, d.frame.o), d.frame.u), k = (w) => s.ku * dot(w, d.frame.u) + s.kv * dot(w, d.frame.v), ku = k(g.u), kv = k(g.v), c = s.c + s.ku * u; return { c, ku, kv, x: farX(P.leg, { c, ku, kv }, e) }; };
    const A = both('start') ? own('start') : null, B = both('end') ? own('end') : null, a1 = A ? A.x : a, b1 = B ? B.x : b, q = A || B ? twoAngles(P, d.frame, d.voff, a1, b1)[i] : q0;
    // a cut in the plane of the gusset is the same on both; x runs back on the one that is turned, and the section's middle is where it was
    const face = (e) => { const s = F[e], z = e === 'start' ? A : B; if (z) return { x0: i ? b1 - z.c : z.c - a1, ku: i ? -z.ku : z.ku, kv: i ? -z.kv : z.kv }; return s && !slanted(s) ? { x0: i ? b1 - s.c : s.c - a1, ku: 0, kv: 0, [P.slbb ? 'ku' : 'kv']: i ? -s.kv : s.kv } : null; }, s = face('start'), e = face('end');
    return {
      id: id + q.suffix, member: id, conn: null, type: m.type, role: ROLE[m.type] && t(ROLE[m.type]), ifc: IFC_CLASS[m.type], name: m.name,
      profile: P.leg, profileName: P.leg.name, pair: P.name, material: m.material, frame: q.frame, voff: 0, length: q.frame.len, start: q.start, end: q.end, position: 'middle', rotation: q.rotation, phase: m.phase || 1,
      holes: [], cuts: [], setback: i ? { start: d.setback.end, end: d.setback.start } : { ...d.setback }, endCuts: s || e ? (i ? { start: e, end: s } : { start: s, end: e }) : null,
      attachTo: i ? id : m.attach && drafts.has(m.attach) ? m.attach : null, ...(i ? { loose: true } : {}), ...(m.asmAs && !i ? { asmAs: m.asmAs } : {}), ...(m.noLift ? { noLift: true } : {}), ...(m.finish ? { finish: m.finish } : {}),
    };
  });
}

/** A bought joist (joist-shape.js): one piece by its name, and what is drawn of it beside its top chord is counted with it. */
function boughtJoist(id, d, two, len, custom) {
  const J = d.m.joist, { pair, ...one } = two[0], base = { ...one, attachTo: id, within: id, bought: true, loose: true, kg: 0 }; delete two[1].pair; delete two[0].pair;
  const put = (key, p, f, start, end, rotation) => ({ ...base, id: id + '.' + key, profile: p, profileName: p.name, frame: f, length: f.len, start, end, rotation, holes: [], cuts: [], endCuts: null, setback: { start: 0, end: 0 } });
  const more = joistParts(J, d.frame, d.profile, custom).flatMap((q) => { const f = frame(q.start, q.end, q.rotation); return q.pair ? twoAngles(q.profile, f, 0, 0, f.len).map((z, i) => put(q.key + (i + 1), q.profile.leg, z.frame, z.start, z.end, z.rotation)) : [put(q.key, q.profile, f, q.start, q.end, q.rotation)]; });
  const drawn = [...two, ...more].reduce((s, p) => s + p.profile.mass * p.length / 1000, 0);
  Object.assign(two[0], { bought: true, joist: J, profileName: J.name, kg: J.kg ? J.kg * len / 1000 : drawn }); Object.assign(two[1], { bought: true, within: id, kg: 0 });
  return more;
}
/** A plate that is welded to a bought joist in the shop comes with it: it is the supplier's shop. */
const ofJoist = (d, drafts) => d.m.type === 'plate' && !!drafts.get(d.m.attach)?.m.joist;
/** The part a member is cut to, from its draft: what is the same for a straight one and for one of several runs or a helix (`curve`). */
function memberPart(id, d, { frame: f, start, end, endCuts, drafts, curve = null }) {
  return {
    id, member: id, conn: null, type: d.m.type, role: ROLE[d.m.type] && t(ROLE[d.m.type]), ifc: IFC_CLASS[d.m.type], name: d.m.name,
    profile: d.profile, profileName: d.profile.name, material: d.m.material, frame: f, voff: d.voff, length: f.len,
    start, end, position: d.m.position, rotation: d.m.rotation, phase: d.m.phase || 1,
    holes: d.m.holes.map((h) => ({ face: h.face, x: h.x, y: h.y, d: h.d, id: h.id, ...(h.cone ? { cone: h.cone } : {}), ...(h.slot ? { slot: h.slot } : {}), ...(h.wall ? { wall: h.wall } : {}) })), cuts: [...d.m.cuts.filter((c) => c.kind === 'cope').map((c) => ({ ...c })), ...d.cuts.filter((c) => !isPartCut(c))],
    setback: { ...d.setback }, endCuts, attachTo: d.m.attach && drafts.has(d.m.attach) ? d.m.attach : null,
    ...(ofJoist(d, drafts) ? { bought: true, within: d.m.attach, loose: true, kg: 0 } : {}),
    ...(d.m.outline ? { outline: d.m.outline } : {}), ...(d.m.preps ? { preps: d.m.preps } : {}), ...(d.m.asmAs ? { asmAs: d.m.asmAs } : {}), ...(d.m.noLift ? { noLift: true } : {}), ...(d.m.finish ? { finish: d.m.finish } : {}), ...(d.m.role ? { builtRole: d.m.role } : {}),
    ...(d.bevels.start || d.bevels.end ? { endBevels: { ...d.bevels } } : {}),
    ...(curve ? { curve } : {}),
  };
}

const mm1 = (v) => String(Math.round(v * 10) / 10);
const even7 = (v) => Math.round(v * 1e7) / 1e7 + 0;   // a hole at 444.5 is at 444.5, not at 444.49999999: marks are told apart by whole steps
const SAME = 0.5;
const ATTACHED = new WeakMap();   // a part welded on by hand → its weld: the part is made anew when the member is another
const HOLES_TOLD = new WeakMap();   // a part → the holes two joints want in two sizes, said again while the part is kept
const OFF_STEEL = new WeakMap(), NO_KEYS = [];   // a part → what is said of its holes and copes that are not on its steel, said again while the part is kept
function offKeys(p) {
  const off = p.holes.length ? offSteel(p).filter((h) => h.x >= -0.5 && h.x <= p.length + 0.5) : [], unfit = p.cuts.length ? unfitCopes(p) : [], keys = [];   // a hole whose middle is past an end is named by its own line
  for (const [list, key] of [[off, 'build.err.hole-steel'], [unfit, 'build.err.cope-fit']]) for (const own of [false, true]) if (list.some((x) => typed(p, x) !== own)) keys.push(key + (own ? '-own' : ''));
  const out = keys.length ? keys : NO_KEYS; OFF_STEEL.set(p, out); return out;
}
/**
 * Two joints on the two sides of one web (clip angles, end plates) that drill the same holes have one bolt through both, not two in
 * one hole: the first one stays, long enough for everything between the two heads, and says whose it is as well (`also`). Bolts of two
 * joints that miss each other by little cannot both go in: that is a problem to solve by moving a bolt line. Two grades for one bolt: which one
 * goes in is not for the program to say, so it is a problem too (the lists have the first joint's until it is solved).
 */
function shareBolts(bolts, problems) {
  const CELL = Math.max(300, ...bolts.filter((b) => b.thru).map((b) => b.grip + 60)), cells = new Map(), key = (p) => p.map((v) => Math.floor(v / CELL)), NONE = [], gone = new Set(), told = new Set();   // 300: more than two plates and the thickest web
  bolts.forEach((b, i) => { if (b.conn && !b.shop && b.kind === 'BOLT') { const k = cellKey(...key(b.head)); (cells.get(k) || cells.set(k, []).get(k)).push(i); } });
  const around = new Map();   // a cell → the bolts of it and of the 26 round it, a list for each; none when they are all of one joint, as nearly all are
  const near = (p) => {
    const [x, y, z] = key(p), k = cellKey(x, y, z), had = around.get(k); if (had) return had;
    const lists = []; for (let a = -1; a < 2; a++) for (let c = -1; c < 2; c++) for (let e = -1; e < 2; e++) { const l = cells.get(cellKey(x + a, y + c, z + e)); if (l) lists.push(l); }
    const one = bolts[lists[0]?.[0]]?.conn, out = lists.some((l) => l.some((j) => bolts[j].conn !== one)) ? lists : NONE; around.set(k, out); return out;
  };
  for (const [i, b] of bolts.entries()) {
    if (!b.conn || b.shop || b.kind !== 'BOLT' || gone.has(i)) continue;
    for (const list of near(b.head)) for (const j of list) {
      const q = bolts[j];
      if (j <= i || gone.has(j) || gone.has(i) || q.conn === b.conn || dot(b.axis, q.axis) > -0.999) continue;
      const d = sub(q.head, b.head), s = dot(d, b.axis), off = Math.hypot(...sub(d, mul(b.axis, s)));
      if (s < 0 || s > b.length + q.length) continue;   // back to back, not into each other
      const met = s < b.grip + q.grip + SAME;   // steel all the way: not the two flanges of a small column, where long bolts meet in the air between
      if (met && off <= SAME && Math.abs(b.d - q.d) < 0.05) {
        bolts[i] = { ...b, grip: s, length: Math.max(b.length, Math.ceil((s + b.length - b.grip) / 5 - 1e-9) * 5), also: q.conn }; if (b.std) bolts[i].length = relength(bolts[i]);
        gone.add(j);
        const pair = 'grade' + b.conn + '|' + q.conn;
        if (b.grade !== q.grade && !told.has(pair)) { told.add(pair); problems.push({ ref: b.conn, text: t('build.warn.bolts-grades', { a: b.grade, b: q.grade, other: q.conn }) }); }
        break;
      }
      if (off < 2.4 * b.d && !told.has(b.conn + q.conn)) { told.add(b.conn + q.conn); problems.push({ ref: b.conn, text: met ? t('build.warn.bolts-across', { e: Math.round(off * 10) / 10 }) : t('build.warn.bolts-meet', { l: mm1(b.length + q.length), s: mm1(s) }) }); }
    }
  }
  if (gone.size) { const left = bolts.filter((b, i) => !gone.has(i)); bolts.length = 0; bolts.push(...left); }
}

/**
 * build(state, { cache }) (0.11 PERF.36): `cache` is any object the caller keeps between calls. A connection's generator result is a pure function
 * of the connection and the members it names (the gusset also reads the other members near its node, so it is never kept), so it is kept under
 * the text of those and found again by id after an edit elsewhere; only the connections an edit touched run their generator. The answer is the same
 * as with no cache (tools/detailcraft-test/test-perf-11.mjs compares whole JSON). Entries that were not used by this call are let go.
 */
export function build(state, opts = {}) {
  const cache = opts.cache || null;
  let seen = null, fast = null;
  if (cache) {
    const gk = JSON.stringify(state.profiles || []) + '|' + t('build.role.beam') + '|' + (state.analysis?.design?.code || '');   // a model's own sections change what every generator sees, and so does its design code (bolt-code.js); the words of a kept part (its role) follow the language
    if (cache.gk !== gk || !cache.conns) { cache.gk = gk; cache.rsn = new WeakMap(); cache.conns = new Map(); cache.parts = new Map(); cache.foot = new Map(); cache.pl = new Map(); cache.mver = new Map(); cache.mtext = new Map(); cache.cver = new Map(); cache.ctext = new Map(); cache.base = new Map(); cache.n = 0; cache.state = null; }
    seen = new Map();
    // opts.dirty: the chunk keys the model says changed since the last call (Model.dirtySince). When only elements changed, not the order of the members or connections,
    // the members and connections it does not name are not even read: their versions stand. Otherwise every one is compared by its text.
    if (opts.dirty && cache.state === state) {
      const mem = new Set(), con = new Set();
      for (const k of opts.dirty) {
        if (k.startsWith('e:members:')) mem.add(k.slice(10));
        else if (k.startsWith('e:connections:')) con.add(k.slice(14));
        else if (k === 'o:members' || k === 'o:connections' || k === 'k:members' || k === 'k:connections' || k === '#keys') { mem.clear(); con.clear(); fast = null; break; }
        fast = { members: mem, conns: con };
      }
      if (!opts.dirty.size) fast = { members: mem, conns: con };
    }
    if (!cache.rsn) cache.rsn = new WeakMap();
    cache.state = state;
  }
  const problems = [];
  { const n = overFile(state); if (n) problems.push({ ref: null, text: t('build.warn.over-file', { n }), hard: true }); }
  const drafts = new Map();
  for (const m of state.members) {
    let ver;
    if (cache) {
      if (fast && !fast.members.has(m.id) && cache.mver.has(m.id)) ver = cache.mver.get(m.id);
      else { const tx = JSON.stringify(m); if (cache.mtext.get(m.id) !== tx) { cache.mtext.set(m.id, tx); cache.mver.set(m.id, ++cache.n); } ver = cache.mver.get(m.id); }
    }
    let base = cache && cache.base.get(m.id);
    if (!base || base.ver !== ver) {
      const profile = getProfile(m.profile, state.profiles);
      base = profile ? { ver, profile, frame: frame(m.start, m.end, m.rotation), voff: voffFor(m.position, profile.depth), spot: spotOf(m, profile) } : { ver, profile: null };
      if (cache) cache.base.set(m.id, base);
    }
    if (!base.profile) { problems.push({ ref: m.id, text: t('build.err.profile', { name: m.profile }) }); continue; }
    drafts.set(m.id, { m, profile: base.profile, frame: base.frame, voff: base.voff, spot: base.spot, setback: { start: 0, end: 0 }, plane: { start: null, end: null }, bevels: { start: null, end: null }, plated: { start: false, end: false }, cuts: [], extraHoles: [] });
  }
  if (cache && !fast && (cache.mver.size > state.members.length || cache.cver.size > state.connections.length)) {   // a member or connection went: let its entries go
    const ids = new Set(state.members.map((m) => m.id));
    for (const id of [...cache.mver.keys()]) if (!ids.has(id)) { cache.mver.delete(id); cache.mtext.delete(id); cache.base.delete(id); }
    const cids = new Set(state.connections.map((c) => c.id));
    for (const id of [...cache.cver.keys()]) if (!cids.has(id)) { cache.cver.delete(id); cache.ctext.delete(id); }
  }
  if (state.members.some(isCurved)) drafts.curved = true;
  const plates = [], worldHoles = [], holeConn = [], bolts = [], welds = [], needs = [], infos = new Map();
  // 0.11 PERF.36: what drilled each part, as one short token per generator result (a kept result keeps its serial, so its holes are the same holes):
  // a part's key compares these instead of the JSON of every hole in every part on every edit. A result that is never kept (a gusset) gives its holes' text.
  const holeSrc = cache ? new Map() : null;
  // the connections of the user's: a joint made with one is made again when that one changes, and only then
  const owns = ownsOf(state), over = new Map();
  if (cache && owns.size) { const had = cache.owns || new Map(); cache.owns = new Map(); for (const [id, d] of owns) { const text = JSON.stringify(d), was = had.get(id); cache.owns.set(id, was?.text === text ? was : { text, n: ++cache.n }); over.set(id, cache.owns.get(id).n); } }
  for (const c of state.connections) {
    let r, ck = null;
    if (cache && !kindHas(c, 'scans')) {
      let cv;
      if (fast && !fast.conns.has(c.id) && cache.cver.has(c.id)) cv = cache.cver.get(c.id);
      else { const tx = JSON.stringify(c); if (cache.ctext.get(c.id) !== tx) { cache.ctext.set(c.id, tx); cache.cver.set(c.id, ++cache.n); } cv = cache.cver.get(c.id); }
      ck = c.id + '#' + cv + '#' + membersOf(c).map((id) => cache.mver.get(id) ?? '-').join(',') + (kindHas(c, 'byOwn') ? '#' + (over.get(c.extra?.own) ?? '-') : '');
      r = cache.conns.get(ck);
    }
    if (!r) { const seenAs = drafts.curved ? tangentDrafts(state, c, drafts) : drafts; r = generate(c, seenAs, state.connections, state.profiles, connCode(state, c), owns); if (seenAs !== drafts) r = bentJoint(r, seenAs); }
    if (ck) { seen.set(ck, r); if (!cache.rsn.has(r)) cache.rsn.set(r, ++cache.n); }
    for (const text of r.problems || []) problems.push({ ref: c.id, text, hard: !r.plates, ...(r.plates ? {} : { misfit: 'notBuilt' }) });
    for (const text of r.asides || []) problems.push({ ref: c.id, text, aside: true });   // true, and for somebody else: a member's own design
    for (const q of r.misfits || []) problems.push({ ref: c.id, text: t(q.key, q.fills), hard: false, misfit: q.why });   // misfit: what joint-check.js leaves open
    if (r.info) infos.set(c.id, r.info);
    if (!r.plates) continue;
    // these are welded to the end itself, so a cut set there by hand leaves the weld in the air; the holes of the others are measured to the cut below
    if (kindAsk(c, 'weldsEnd', c) && r.setbacks.some((s) => drafts.get(s.member)?.m.cuts.some((q) => q.kind === 'skew' && q.end === s.end && (q.web || q.flange || q.back)))) problems.push({ ref: c.id, text: t('conn.err.cut-weld'), hard: true });
    if (r.welds.some(weldPending)) problems.push({ ref: c.id, text: t('conn.warn.weld-pending'), hard: false, misfit: 'weldSize' });
    for (const s of r.setbacks) { const d = drafts.get(s.member); if (d) { d.setback[s.end] = Math.max(d.setback[s.end], s.by); if (kindHas(c, 'plated')) d.plated[s.end] = true; } }   // plated: its end is welded to a plate, so it is cut to meet it
    for (const g of r.bevels || []) { const d = drafts.get(g.member); if (d) d.bevels[g.end] = g.groove; }   // an end's flanges beveled for a groove weld to a plate
    for (const q of r.cuts || []) if (isPartCut(q)) { const d = drafts.get(q.member); if (d && !(q.end && d.m.cuts.some((x) => x.kind === q.kind && x.end === q.end && x.flange === q.flange))) d.cuts.push({ ...q, ref: c.id }); }   // a slot typed at that end stays as typed
    for (const c of r.cuts || []) { const d = drafts.get(c.member); if (d && !isPartCut(c) && !d.m.cuts.some((x) => x.kind === c.kind && x.end === c.end && x.side === c.side)) d.cuts.push({ kind: c.kind, end: c.end, side: c.side, length: c.length, depth: c.depth, conn: true }); }   // a cope typed at that corner stays as typed
    for (const z of r.protect || []) { const d = drafts.get(z.member); if (d) (d.protect ||= {})[z.end] = z; }   // a protected zone (conn-seismic.js)
    for (const z of r.threads || []) { const d = drafts.get(z.member); if (d) (d.threads ||= {})[z.end] = { l: z.len, ...(z.left ? { left: true } : {}) }; }   // the threaded end of a bar (conn-tierod.js)
    for (const pl of r.planes || []) { const d = drafts.get(pl.member); if (d) d.plane[pl.end] = pl; }
    r.plates.forEach((p, i) => plates.push({ ...p, conn: c.id, r, i }));   // r, i: where a kept plate part is found again (0.11 PERF.36)
    for (const h of r.holes) { worldHoles.push(h); holeConn.push(c.id); }   // 0.11 PERF.36: no copy of every hole per build; read below for the parts made fresh
    if (holeSrc && r.holes.length) {
      const sn = ck ? '#' + cache.rsn.get(r) : null, by = new Map();
      for (const h of r.holes) { const l = by.get(h.target); if (l) l.push(h); else by.set(h.target, [h]); }
      for (const [tg, hs] of by) {
        const tok = sn || JSON.stringify(hs.map((h) => ({ ...h, conn: c.id })));
        const l = holeSrc.get(tg); if (l) l.push(tok); else holeSrc.set(tg, [tok]);
      }
    }
    const main = drafts.get(mainOf(c));
    bolts.push(...r.bolts.map((b) => ({ ...b, phase: main?.m.phase || 1 })));
    welds.push(...r.welds);
    needs.push(...(r.needs ||= endNeeds(c, r, drafts, connCode(state, c), state.profiles)));   // kept with the result
  }

  drillDoublers({ plates, bolts, worldHoles, holeConn, problems });
  shareBolts(bolts, problems);
  washersOver({ plates, bolts, worldHoles, holeConn, problems, conns: new Map(state.connections.map((c) => [c.id, c])), sectionOf: (name) => getProfile(name, state.profiles) });
  for (const { a, b } of sharedAll(state, bolts)) {   // what gives one bolts of its own: half a row up and one row more, or, where the group cannot be moved, two rows
    const c = state.connections.find((q) => q.id === a), p = allParams(c), moves = 'ev' in p && p.pitch > 0 && !hidden(c, p, 'ev', { c });
    problems.push({ ref: a, text: moves ? t('sj.warn.erect', { other: b, label: paramLabel(c.type, 'ev'), e: String(Math.round(p.pitch * 5) / 10) }) : t('sj.warn.erect-whole', { other: b }) });
  }

  const parts = [];
  const byId = new Map();
  const fresh = new Set();   // parts made by this call (a part kept from the last call is finished already: holes sorted, weight set)
  const finish = (part) => { parts.push(part); byId.set(part.id, part); fresh.add(part); };
  const keep = (part) => { parts.push(part); byId.set(part.id, part); };
  let seenParts = null;
  if (cache) {
    seenParts = new Map();
    if (!cache.parts) cache.parts = new Map();
  }
  for (const [id, d] of drafts) {
    // a member's part is a function of the member, its section, the cuts connections made on it and the holes they drilled (0.11 PERF.36)
    let pk = null;
    if (cache) {
      pk = cache.mver.get(id) + '|' + (d.m.attach && drafts.has(d.m.attach) ? (ofJoist(d, drafts) ? 'j' : 'a') : '') + '|' + d.setback.start + '|' + d.setback.end + '|' + (d.plane.start ? JSON.stringify(d.plane.start) : '') + '|' + (d.plane.end ? JSON.stringify(d.plane.end) : '') + '|' + (d.cuts.length ? JSON.stringify(d.cuts) : '') + '|' + (d.plated.start ? 's' : '') + (d.plated.end ? 'e' : '') + '|' + (holeSrc.has(id) ? holeSrc.get(id).join('|') : '') + (d.bevels.start || d.bevels.end ? '|' + JSON.stringify(d.bevels) : '') + (d.protect ? '|pz' + JSON.stringify(d.protect) : '') + (d.threads ? '|th' + JSON.stringify(d.threads) : '');
      if (d.profile.kind === '2L') pk += '|2|' + (holeSrc.has(id + TWIN) ? holeSrc.get(id + TWIN).join('|') : '');
      const had = cache.parts.get(id);
      if (had && had.pk === pk) { keep(had.part); if (had.twin) keep(had.twin); had.more?.forEach(keep); seenParts.set(id, had); problems.push(...had.told); continue; }
    }
    const L0 = d.frame.len, told0 = problems.length;
    // each end: square at its setback, or on a cut plane (the face's x along the full line at section point u, v = c + ku·u + kv·v)
    const faces = {};
    let a = d.setback.start, b = L0 - d.setback.end;
    const w2 = d.profile.width / 2, h2 = d.profile.depth / 2, box = [[-w2, -h2], [w2, -h2], [w2, h2], [-w2, h2]];
    if (isCurved(d.m)) {   // curve-build.js: it is measured along its own line
      const ask = (end) => { const q = d.m.cuts.find((c) => isEndCut(c) && c.end === end); if (d.plated[end] && q && q.kind !== 'plumb') problems.push({ ref: id, text: t('build.warn.cut-plated') }); return { by: d.setback[end], plane: d.plane[end], cut: d.plane[end] || d.plated[end] ? null : q || null }; };
      const K = curvedCut(d, { start: ask('start'), end: ask('end') });
      if (K.error) { problems.push({ ref: id, text: t(K.error), hard: true }); continue; }
      for (const key of K.told) { const c = d.m.cuts.find((q) => q.kind === 'saddle'); problems.push({ ref: id, text: t(key, c && { d: String(Math.round(d.profile.depth)), on: String(Math.round(c.d)) }) }); }
      const made = memberPart(id, d, { ...partFrame(d, K.a, K.b, K.start), start: K.start, end: K.end, endCuts: K.endCuts, drafts });
      if (d.threads) made.threads = d.threads;
      if (d.protect) made.protect = Object.fromEntries(Object.entries(d.protect).map(([end, z]) => { const x = toLocal(made.frame, z.at).x; return [end, Math.round((end === 'start' ? x + z.len : made.length - x + z.len) * 10) / 10]; }));
      for (const c of [...d.m.cuts, ...d.cuts]) if (isPartCut(c)) problems.push({ ref: c.ref || id, text: t(isCarve(c) ? 'block.warn.section' : 'build.warn.slot-rolled', { profile: d.profile.name }) });
      finish(made);
      if (cache) seenParts.set(id, { pk, part: made, told: problems.slice(told0) });
      continue;
    }
    for (const end of ['start', 'end']) {
      const pl = d.plane[end], asked = d.m.cuts.find((c) => isEndCut(c) && c.end === end), cutHere = !pl && !d.plated[end] && asked;
      if (d.plated[end] && asked && asked.kind !== 'plumb') problems.push({ ref: id, text: t('build.warn.cut-plated') });
      const sad = cutHere && cutHere.kind === 'saddle' ? cutHere : null, own = sad ? null : cutHere;
      if (sad && d.profile.kind !== 'CHS') problems.push({ ref: id, text: t('build.err.saddle-round') });
      else if (sad) {
        // a saddle cut (saddle.js): the part ends at the cut's longest point, on either wall; the face keeps the other tube's cylinder
        const S = saddleFace(sad, end === 'start' ? a : b), xs = d.profile.loops.flatMap((l) => l.map(([u, v]) => saddleX(S, u, v)));
        if (sad.d + 2 * sad.gap < d.profile.depth - 0.01) problems.push({ ref: id, text: t('build.warn.saddle-wider', { d: String(Math.round(d.profile.depth)), on: String(Math.round(sad.d)) }) });
        if (d.profile.loops[0].some(([u, v]) => saddleMisses(S, u, v))) problems.push({ ref: id, text: t('build.warn.saddle-miss') });
        if (end === 'start') a = Math.min(...xs); else b = Math.max(...xs);
        faces[end] = { c: end === 'start' ? a : b, ku: 0, kv: 0, saddle: { ...S, cut: { ...sad } } };
      }
      if (own && end === 'start') a += own.back || 0; else if (own) b -= own.back || 0;
      if (own) faces[end] = cutFace({ ...own, back: 0 }, d.frame, d.profile.width, d.profile.depth, end === 'start' ? a : b);   // its longest point is where the part ends
      if (own?.wrap && faces[end] && d.profile.kind === 'CHS') faces[end].wrap = true;
      if (!pl) continue;
      const nx = dot(pl.n, d.frame.x);
      if (end === 'start' ? nx > -0.1 : nx < 0.1) { problems.push({ ref: id, text: t('build.err.cut-plane'), hard: true }); continue; }
      const F = { c: (dot(pl.n, sub(pl.p, d.frame.o)) - d.voff * dot(pl.n, d.frame.v)) / nx, ku: -dot(pl.n, d.frame.u) / nx, kv: -dot(pl.n, d.frame.v) / nx };
      const xs = box.map(([u, v]) => F.c + F.ku * u + F.kv * v);
      if (end === 'start') a = pl.both ? farX(d.profile, F, end) : Math.min(...xs); else b = pl.both ? farX(d.profile, F, end) : Math.max(...xs);
      faces[end] = pl.square ? undefined : F;   // square: it is a plain end, not a cut of 0 degrees
    }
    if (b - a < 1) { problems.push({ ref: id, text: t('build.err.cut-to-nothing'), hard: true, misfit: 'memberShort', joints: state.connections.filter((c) => membersOf(c).includes(id)).map((c) => c.id) }); continue; }   // joints: what joint-check.js does not pass
    if (d.profile.kind === '2L') {
      const two = anglesMade(id, d, faces, a, b, problems, drafts), more = d.m.joist ? boughtJoist(id, d, two, b - a, state.profiles) : null;
      two.forEach(finish); more?.forEach(finish);
      if (cache) seenParts.set(id, { pk, part: two[0], twin: two[1], ...(more ? { more } : {}), told: problems.slice(told0) });
      continue;
    }
    const o = add(d.frame.o, mul(d.frame.x, a));
    const f = { ...d.frame, o, len: b - a };
    const face = (F) => (F ? { x0: F.c - a, ku: F.ku, kv: F.kv, ...(F.wrap ? { wrap: true } : {}), ...(F.saddle ? { saddle: { ...F.saddle, P: [F.saddle.P[0] - a, F.saddle.P[1], F.saddle.P[2]] } } : {}) } : null);
    const endCuts = faces.start || faces.end ? { start: face(faces.start), end: face(faces.end) } : null;
    const made = memberPart(id, d, { frame: f, start: o, end: add(o, mul(f.x, f.len)), endCuts, drafts });
    if (d.threads) made.threads = d.threads;
    if (d.protect) made.protect = Object.fromEntries(Object.entries(d.protect).map(([end, z]) => { const x = dot(sub(z.at, f.o), f.x); return [end, Math.round((end === 'start' ? x + z.len : f.len - x + z.len) * 10) / 10]; }));   // how far it reaches along the part, from that end of it
    const cv = d.m.curve && partCurve(d.m.curve, L0, a, f.len);   // curve.js: drawn on the arc, made from its developed length
    if (cv) made.curve = cv;
    if (d.m.shell) { const bad = shapePart(made, d.m.shell, d.frame); if (bad) { problems.push({ ref: id, text: sayShell(bad), hard: true }); continue; } }   // shell.js: made flat, drawn formed
    if (d.m.camber && !cv) made.camber = { c: d.m.camber, ...upOf(f) };   // studs.js: a note, the part stays straight
    if (d.m.bends && d.profile.kind === 'PL') made.bends = { list: d.m.bends.map((q) => ({ ...q })), ...bendLayout(d.m.bends, d.profile.t, a) };   // bend.js: made flat, drawn bent
    // slots in the part's walls (part-cuts.js): typed on it, or made by a connection, which gives them in the model's coordinates
    for (const c of [...d.m.cuts, ...d.cuts]) if (isPartCut(c)) {
      const own = made.curve ? null : c.ref ? localCut(c, made) : onSection(c, d.profile) ? { ...c } : null;
      if (own) made.cuts.push(c.ref ? { ...own, conn: true } : own); else problems.push({ ref: c.ref || id, text: t(isCarve(c) ? 'block.warn.section' : made.curve ? 'build.warn.slot-rolled' : 'build.warn.slot-section', { profile: d.profile.name }) });
    }
    if (carved(made)) { const bad = cutFault(made, piecesOf); if (bad) problems.push({ ref: id, text: t('block.warn.' + bad, { profile: d.profile.name }) }); }   // cuts of any shape
    finish(made);
    if (cache) seenParts.set(id, { pk, part: made, told: problems.slice(told0) });   // told: what was said about it, said again while it is kept
  }
  for (const [id, d] of drafts) {   // FX.852: the fillets of parts welded on by hand or by a built-up member
    if (!(d.m.weld > 0) || !d.m.attach || !byId.has(id) || !byId.has(d.m.attach)) continue;
    const part = byId.get(id), w = ATTACHED.get(part) || { member: d.m.attach, kind: 'fillet', size: d.m.weld, between: [d.m.attach, id], length: part.length, ...whereAt('build.weld.both-sides'), both: true };
    ATTACHED.set(part, w); welds.push(w);
  }
  const plSeen = cache ? new Map() : null;
  for (const p of plates) {
    let plk = null;
    if (cache && p.r && !p.r.nokeep) {   // a plate part of a kept generator result: found again when its main member's phase and the holes drilled in it are the same
      plk = (drafts.get(p.phaseOf || p.attachTo)?.m.phase || 1) + '|' + (holeSrc.has(p.key) ? holeSrc.get(p.key).join('|') : '');
      const row = cache.pl && cache.pl.get(p.r), had = row && row[p.i];
      if (had && had.plk === plk) { keep(had.part); if (!plSeen.has(p.r)) plSeen.set(p.r, []); plSeen.get(p.r)[p.i] = had; continue; }
    }
    const profile = p.r.sections[p.i];
    const f = frame(p.start, p.end, p.rotation);
    const madeP = {
      id: p.key, member: null, conn: p.conn, type: p.type || 'plate', role: p.role, ifc: p.ifc || 'IfcPlate', name: p.role,
      profile, profileName: profile.name, material: p.material, frame: f, voff: 0, length: f.len, start: p.start, end: p.end,
      position: 'middle', rotation: p.rotation, holes: [], cuts: [], setback: { start: 0, end: 0 }, attachTo: p.attachTo, loose: !!p.loose, ...(p.bought ? { bought: true, ...(p.within ? { within: p.within } : {}), ...(p.kg !== undefined ? { kg: p.kg } : {}) } : {}), ...(p.washer ? { washer: true } : {}), ...(p.tells ? { tells: p.tells } : {}), ...(p.outline ? { outline: p.outline } : {}), ...(p.bends ? { bends: { list: p.bends, ...bendLayout(p.bends, profile.t, 0) } } : {}), ...(p.preps ? { preps: p.preps } : {}), ...(p.embed ? { embed: p.embed } : {}),   // embed: the studs of a plate cast in; 0.14 MW.502: a clipped stiffener
      phase: drafts.get(p.phaseOf || p.attachTo)?.m.phase || 1,
    };
    finish(madeP);
    if (plk !== null) { if (!plSeen.has(p.r)) plSeen.set(p.r, []); plSeen.get(p.r)[p.i] = { plk, part: madeP }; }
  }
  for (const b of state.bolts || []) bolts.push({ conn: null, loose: b.id, d: b.d, length: b.length, grip: 0, grade: b.grade, head: b.head, axis: b.axis, kind: b.kind, phase: b.phase || 1, ...(b.proj > 0 ? { proj: b.proj, std: 1, ...(b.onPlate ? { plateWasher: true } : {}), ...(b.lock ? { lock: true } : {}) } : {}) });   // a tank's rod knows its nuts (tank-anchor.js)
  let rooms = null;
  for (const st of state.stairs || []) {
    const g = stairGeometry(st, (name) => getProfile(name, state.profiles), st.joints ? steelOf(parts) : null), idOf = (k) => (k[0] === '@' ? k.slice(1) : st.id + '.' + k);   // '@': a part of the model its joints go to
    for (const pr of g.problems) problems.push({ ref: st.id, text: t(pr.text, pr.fills), hard: !!pr.hard || pr.code === 'stringer' || pr.code === 'run' });
    if (st.gen === 2) (rooms ||= []).push([st, g.gen]);
    if (g.problems.some((pr) => pr.code === 'stringer')) continue;
    for (const q of g.parts) {
      const profile = getProfile(q.profileName, state.profiles) || (q.markAs && rodSection(q.profileName) ? getProfile(q.profileName, [rodSection(q.profileName)]) : null);
      if (!profile) { problems.push({ ref: st.id, text: t('stair.gen.prob.section', { name: q.profileName }), hard: true }); continue; }   // a generator stair names more sections (posts, rails, balusters)
      let f = frame(q.start, q.end, q.rotation), a0 = 0, endCuts = null, start = q.start, end = q.end;
      const R = q.markAs ? railPart(q, profile) : null;
      if (R?.error) { problems.push({ ref: st.id, text: t(R.error, { name: q.role }), hard: true }); continue; }
      for (const key of new Set(R?.told || [])) problems.push({ ref: st.id, text: t(key, { d: String(Math.round(profile.depth * 10) / 10) }) });
      if (R?.fields.frame) a0 = R.a0; else if (q.planes) {   // 0.11 SU.1814c: a stringer's ends cut on planes (level on the floor, plumb at the floor's edge): as a mitre, the part runs between the faces' extreme points
        const w2 = profile.width / 2, h2 = profile.depth / 2, box = [[-w2, -h2], [w2, -h2], [w2, h2], [-w2, h2]], faces = {};
        let a = 0, b = f.len, bad = false;
        for (const e of ['start', 'end']) {
          const pl = q.planes[e];
          if (!pl) continue;
          const nx = dot(pl.n, f.x);
          if (e === 'start' ? nx > -0.1 : nx < 0.1) { problems.push({ ref: st.id, text: t('build.err.cut-plane'), hard: true }); bad = true; continue; }
          const F = { c: dot(pl.n, sub(pl.p, f.o)) / nx, ku: -dot(pl.n, f.u) / nx, kv: -dot(pl.n, f.v) / nx };
          const xs = q.markAs && profile.kind === 'CHS' ? [-1, 1].map((k) => F.c + k * w2 * Math.hypot(F.ku, F.kv)) : box.map(([u, v]) => F.c + F.ku * u + F.kv * v);   // a round tube of a railing is as long whichever way it is turned
          if (e === 'start') a = Math.min(...xs); else b = Math.max(...xs);
          faces[e] = F;
        }
        if (!bad && b - a >= 1) {
          a0 = a;
          start = add(f.o, mul(f.x, a)); end = add(start, mul(f.x, b - a));
          endCuts = { start: faces.start ? { x0: faces.start.c - a, ku: faces.start.ku, kv: faces.start.kv } : null, end: faces.end ? { x0: faces.end.c - a, ku: faces.end.ku, kv: faces.end.kv } : null };
          f = { ...f, o: start, len: b - a };
        }
      }
      let outline = null;
      if (st.gen > 1 && endCuts && profile.kind === 'PL' && [endCuts.start, endCuts.end].every((c) => !c || Math.abs(c.kv) < 1e-9)) {   // a flat bar on edge with its ends cut is a shaped plate (plate.js): the view, the cutting file and the weight have its true shape
        const w2 = profile.width / 2, at = (c, u, x) => Math.max(0, Math.min(f.len, c ? c.x0 + c.ku * u : x));
        outline = { pts: [[at(endCuts.start, -w2, 0), -w2], [at(endCuts.end, -w2, f.len), -w2], [at(endCuts.end, w2, f.len), w2], [at(endCuts.start, w2, 0), w2]].map(([x, y]) => [Math.round(x * 1000) / 1000, y]) }; endCuts = null;
      }
      finish({
        endCuts, ...(outline ? { outline } : {}),
        id: st.id + '.' + q.key, member: null, conn: null, stair: st.id, type: q.type, role: q.role, ifc: q.type === 'stringer' || q.type === 'angle' ? 'IfcMember' : q.type === 'column' ? 'IfcColumn' : 'IfcPlate', name: q.role,
        profile, profileName: q.label || profile.name, material: q.material, frame: f, voff: 0, length: f.len, start, end, ...(q.bought ? { bought: true } : {}),   // label, bought: grating, drawn as a plate of its weight and called what it is
        ...(q.bends ? { bends: { list: q.bends, ...bendLayout(q.bends, profile.t, 0) } } : {}),
        position: 'middle', rotation: q.rotation, holes: q.markAs ? railHoles(q, a0, R?.fields.length ?? f.len, profile.kind === 'PL') : (q.holes || []).map((h) => ({ face: profile.kind === 'PL' ? 'plate' : h.face, x: h.x - a0, y: h.y, d: h.d, conn: null, ...(h.slot ? { slot: h.slot } : {}) })), cuts: [], setback: { start: 0, end: 0 }, attachTo: q.attachTo ? idOf(q.attachTo) : null,
        phase: st.phase || 1, ...(q.markAs ? { markAs: q.markAs } : {}), ...(R ? R.fields : {}),
      });
    }
    if (g.gen?.feet?.length && st.on) {   // a railing by itself, on members of the model
      const F = railFeet(g.gen.feet, st, drafts); if (F.lost) problems.push({ ref: st.id, text: t('stair.sc.prob.rail-foot-off', { n: F.lost }) });
      for (const q of F.on) if (byId.has(q.on) && byId.has(st.id + '.' + q.key)) welds.push({ stair: st.id, kind: 'fillet', size: q.size, between: [q.on, st.id + '.' + q.key], length: q.length, where: t('stair.sc.weld.rail-post-to-steel'), allRound: true });
    }
    bolts.push(...ruledStair(st, (g.gen?.bolts || []).map((b) => ({ conn: null, stair: st.id, ...b, kind: b.kind || 'BOLT', phase: st.phase || 1 }))));
    for (const w of g.welds) if (w.between.every((k) => byId.has(idOf(k)))) welds.push({ stair: st.id, kind: w.kind || 'fillet', size: w.size, between: w.between.map(idOf), length: w.length, where: w.where, ...(w.whereKey ? { whereKey: w.whereKey } : {}), ...(w.both ? { both: true } : {}), ...(w.oneSide ? { oneSide: true } : {}), ...(w.laid ? { laid: w.laid } : {}), ...(w.allRound ? { allRound: true } : {}) });
  }
  // 0.13 FX.745: plant steel. A rack's and a platform's members are real members (above); a platform's deck panels, every guard rail and every ladder are parts made here from the record.
  if (state.plant && state.plant.length) {
    const byPid = new Map(state.plant.map((x) => [x.id, x]));
    const lookup = (id) => byPid.get(id) || null;
    lookup.all = () => state.plant.map((x) => ({ id: x.id, kind: x.kind, rec: x.rec }));
    const profileOf = (name) => getProfile(name, state.profiles);
    for (const pl of state.plant) {
      if (pl.kind === 'rack') continue;
      const g = plantBuild(pl.rec, { profileOf, lookup, id: pl.id });
      for (const pr of g.problems) problems.push({ ref: pl.id, text: t('plant.prob.' + pr.code, pr.fills), hard: false });
      for (const q of g.parts) {
        const profile = getProfile(q.profileName, state.profiles);
        if (!profile) continue;   // reported by the generator as a section problem
        const f = frame(q.start, q.end, q.rotation);
        finish({
          id: pl.id + '.' + q.key, member: null, conn: null, plant: pl.id, type: q.type, role: q.role, ifc: IFC_CLASS[q.type] || 'IfcMember', name: q.role, markAs: q.markAs || null,
          profile, profileName: q.label || profile.name, ...(q.bought ? { bought: true } : {}), material: q.material, frame: f, voff: 0, length: f.len, start: q.start, end: q.end, position: q.position || 'middle', rotation: q.rotation,
          holes: [], cuts: [], setback: { start: 0, end: 0 }, endCuts: null, attachTo: q.attachTo ? pl.id + '.' + q.attachTo : null, phase: pl.phase || 1,
        });
      }
      for (const w of g.welds) if (w.between.every((k) => byId.has(pl.id + '.' + k))) welds.push({ plant: pl.id, kind: 'fillet', size: w.size, between: w.between.map((k) => pl.id + '.' + k), length: w.length, where: w.where, ...(w.allRound ? { allRound: true } : {}) });
    }
  }
  for (let k = 0; k < worldHoles.length; k++) {
    const h = worldHoles[k], part = byId.get(h.target);
    if (!part || !fresh.has(part)) continue;
    const l = toLocal(part.frame, h.world, part.voff);
    const y0 = h.face === 'web' ? l.v : l.u;
    const D = part.curve?.kind ? dirAt(part, l.x) : part.frame;
    const slot = h.slot ? cleanSlot({ run: h.slot.run, a: Math.atan2(dot(h.slot.dir, h.face === 'web' ? D.v : D.u), dot(h.slot.dir, D.x)) * 180 / Math.PI }) : null;   // a connection says the way it runs in the model
    const twin = part.holes.find((x) => x.conn && x.conn !== holeConn[k] && x.face === h.face && Math.abs(x.x - l.x) < SAME && Math.abs(x.y - y0) < SAME && !x.wall && !h.wall);
    if (twin) {   // the joint on the other side drilled it already (shareBolts): one hole; of two sizes the smaller, which can still be opened up, and it is said
      const a = holeSize(twin, mm1), b = holeSize({ d: h.d, slot }, mm1);
      if (a !== b) {
        if (h.d + (slot?.run || 0) < twin.d + (twin.slot?.run || 0)) { twin.d = h.d; if (slot) twin.slot = slot; else delete twin.slot; }
        const list = HOLES_TOLD.get(part) || [], text = t('build.warn.holes-sizes', { a, b, other: holeConn[k], made: holeSize(twin, mm1) });
        if (!list.some((q) => q.ref === twin.conn && q.text === text)) HOLES_TOLD.set(part, [...list, { ref: twin.conn, text }]);
      }
      continue;
    }
    part.holes.push({ face: h.face, x: even7(l.x), y: even7(y0), d: h.d, conn: holeConn[k], ...(slot ? { slot } : {}), ...(slot && h.sh ? { sh: h.sh } : {}), ...(h.wall ? { wall: dot(h.wall, D.u) < 0 ? -1 : 1 } : {}) });   // wall: a tube drilled on one side only
  }
  const codes = new Map(state.connections.map((c) => [c.id, connCode(state, c)])), least = (h) => (codes.get(h.conn) === 'aisc' ? 0.5 : 1.2) * h.d;   // under AISC here only a hole the cut goes through: bolt-limits.js measures the rest
  const heldAt = new Map(state.connections.filter(isBeamEnd).map((c) => [c.id, c.column])), told = new Set();
  for (const p of parts) {
    if (fresh.has(p)) {
      p.holes.sort((a, b) => a.x - b.x || a.y - b.y);
      p.weight = p.kg !== undefined ? p.kg : p.outline ? outlineArea(p.outline) * p.profile.t * (p.profile.density || STEEL_DENSITY) * 1e-9   // FX.852: the true face
        : p.profile.mass * (p.curve ? p.curve.dev : p.length) / 1000;        // gross: holes and copes are not deducted; a rolled part by its developed length
    }
    problems.push(...(HOLES_TOLD.get(p) || []));
    if (p.member && p.holes.some((h) => !h.conn && missesSteel(p.profile, h, true))) problems.push({ ref: p.member, text: t('build.warn.hole-face', { part: partCalled(p), profile: p.profileName }) });   // a hole past the side of a face it has: offSteel
    for (const h of p.holes) if (h.x < -0.5 || h.x > p.length + 0.5) problems.push({ ref: p.member || p.conn || p.stair, text: t('build.err.hole-off', { part: partCalled(p) }) });
    // typed there: no drawing or file is made of the part; put there by a connection or a stair: made, and listed (on-steel.js)
    for (const key of (fresh.has(p) || !OFF_STEEL.has(p) ? offKeys(p) : OFF_STEEL.get(p))) problems.push({ ref: p.member || p.conn || p.stair, text: t(key, { part: partCalled(p) }) });
    if (p.member && p.endCuts) for (const end of ['start', 'end']) {   // a connection's holes on an end cut at an angle by hand: far enough from the cut itself
      if (!drafts.get(p.member)?.m.cuts.some((c) => c.kind === 'skew' && c.end === end)) continue;
      const near = new Map(), h2 = p.profile.depth / 2;
      for (const h of p.holes) {
        const [u, v] = h.face === 'web' ? [0, h.y] : [h.y, h.face === 'top' ? h2 : -h2], x = endX(p, end, u, v), e = end === 'start' ? h.x - x : x - h.x;
        if (h.conn && e < least(h) - 1e-6 && Math.abs(e) < p.length / 2 && !(near.get(h.conn)?.e <= e)) near.set(h.conn, { e, d: h.d });
      }
      for (const [conn, { e, d }] of near) problems.push({ ref: conn, text: t(e < d / 2 ? 'conn.err.cut-end' : 'conn.warn.cut-end', { e: String(Math.round(e * 10) / 10), min: String(Math.round(12 * d) / 10) }), hard: e < d / 2 });
    }
    if (p.member) for (const h of p.holes) {   // a beam's connection near the end of the column or girder that holds it
      const e = Math.min(h.x, p.length - h.x);
      if (h.conn && heldAt.get(h.conn) === p.member && codes.get(h.conn) !== 'aisc' && e >= -0.5 && e < 1.2 * h.d - 1e-6 && !told.has(h.conn)) { told.add(h.conn); problems.push({ ref: h.conn, text: t('conn.warn.support-end', { e: String(Math.round(e * 10) / 10), min: String(Math.round(12 * h.d) / 10) }) }); }
    }
  }
  // last, on the parts as they came out: the studs miss what is on the flange (or it is said)
  const steelFrom = (m, p) => (m.studs.mode === STUD_RIBS ? dot(sub(p.frame.o, m.start), p.frame.x) : 0);   // studs in ribs are measured from the member's start
  const st = buildStuds(state.members.filter((m) => m.studs && byId.has(m.id)).map((m) => [byId.get(m.id), m.studs, steelFrom(m, byId.get(m.id))]), parts);
  problems.push(...st.problems); embedStuds(parts, st.studs);
  const footSeen = cache ? new Map() : null;
  const footings = state.footings.map((f) => {
    if (!cache) return { f, bars: footingBars(f), problems: footingProblems(f) };
    const fk = JSON.stringify(f), had = cache.foot && cache.foot.get(fk);
    const r = had || { bars: footingBars(f), problems: footingProblems(f) };
    footSeen.set(fk, r);
    return { f, bars: r.bars, problems: r.problems };   // the bars of a footing are a function of the footing (kept under its text)
  });
  const twins = sameSpot(drafts, state.footings);
  for (const id of twins) if (drafts.has(id)) problems.push({ ref: id, text: t('build.err.same-spot'), twice: true });   // twice: what the status bar reads (samespot.js)
  for (const ft of footings) if (twins.has(ft.f.id)) ft.problems = [...ft.problems, { text: t('build.err.same-spot-footing'), twice: true }];
  for (const ft of footings) for (const pr of ft.problems) problems.push({ ref: ft.f.id, text: pr.text, ...(pr.aside ? { aside: true } : {}), ...(pr.twice ? { twice: true } : {}) });
  problems.push(...stockProblems(footings, state.rc?.settings?.stock || STOCK));
  for (const x of tieFootings(state, { byId, bolts, footings })) problems.push(x);   // each base plate against the footing it stands on
  if (cache) { cache.conns = seen; cache.parts = seenParts; cache.foot = footSeen; cache.pl = plSeen; }
  problems.push(...boltFaults(bolts), ...weldsHeld(state, { byId, welds }), ...partsMeet(state, { parts }), ...zoneFaults(state, { parts }), ...boltLimits(state, { parts, bolts, byId }), ...washersFit(state, { parts }), ...thruFit(state, { bolts, parts }), ...shortMembers(needs, drafts, byId));
  const hand = state.welds?.length ? buildHandWelds(state, { byId, welds }) : null;   // on the finished parts
  if (hand) { welds.push(...hand.welds); problems.push(...hand.problems); }
  let stairRooms = null;
  if (rooms) { stairRooms = new Map(); for (const [st, G] of rooms) { const r = roomOf(st, G, { id: st.id, parts, levels: state.levels, profiles: state.profiles }); if (G.hard?.length) r.hard = G.hard; stairRooms.set(st.id, r); for (const p of r.problems) { const q = sayProblem(p); problems.push({ ref: st.id, text: t(q.text, q.fills), hard: false }); } } }
  const forms = formShop(state);
  return { parts, byId, bolts, welds, studs: st.studs, footings, problems, infos, ...(hand ? { handWelds: hand.places } : {}), ...(forms ? { forms } : {}), ...(stairRooms ? { stairRooms } : {}) };
}
