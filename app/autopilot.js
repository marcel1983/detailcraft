/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — rule keys and problem codes; the words the person reads come from the language file (erect.* / auto.*) */
/**
 * autopilot.js — connection autopilot (0.8 round 2, EG.73). No DOM: bin/test-detailcraft.mjs and tests/bin/test-autopilot.mjs run it in Node.
 *
 *   propose(state, opts) → proposal      every joint that has no connection yet, with the connection to put there and why: { items, left, free, tight, counts, opts }
 *                                        left: the joints that stay without one, each with its reason; free: ends that meet nothing; tight: connections there are whose
 *                                        bolts no longer fit the beam's web (autopilot-left.js). Which connection fits which sections: conn-nodes.js
 *   apply(tx, proposal) → ids            adds them in the open change (one undo step for the whole lot)
 *   autopilotProblems(proposal) → [problem]   the joints it left for the person, in the shared Problems shape
 *
 * opts = { moment: [beam ids]            beams whose ends are moment connections (end plates); everything else is a simple shear connection
 *          reactionKN: { beamId: kN } | number   the end shear of each beam, when known
 *          uniformKNm: number            or a uniform load on every beam (kN per metre): end shear = w·L/2 (statics)
 *          mitres: true                  also put mitres where two members meet end to end at an angle (off: a mitre is the person's choice)
 *          grade: 'A325' | 'A490'
 *          code: 'en'                   0.13 FX.745: the bolt count from EN 1993-1-8 Table 3.4 (JRC Table 2.4): the smaller of the bolt's single shear and the bearing on the
 *                                       web (shear tab) or plate (end plate), class opts.boltClass (default 8.8), steel opts.steel (default S355); the connections get
 *                                       boltClass, grade and plateGrade as EN values, so Check to EN 1993-1-8 reads them }
 *
 * What it is: the starting values a detailer would pick, from the shapes and (when given) the end shear — not a connection design.
 * DetailCraft checks no connection strength (connections.js header), and neither does this. Where an end shear is given the bolt count
 * comes from the bolt's single-shear design strength φ·Fnv·Ab (AISC 360-16 J3.6, Table J3.2: φ = 0.75; Fnv = 372 MPa for A325-N and
 * 457 MPa for A490-N, threads in the shear plane); that count is checked only against how many bolts FIT. Bearing, block shear, plate and
 * weld strength, and the column's side, are the engineer's. The proposal says so on every line.
 */
import { getProfile } from './profiles.js';
import { SHEARTAB_DEFAULTS, ENDPLATE_DEFAULTS, BASEPLATE_DEFAULTS, GUSSET_DEFAULTS, SPLICE_DEFAULTS, MITRE_DEFAULTS, findJoints, findGirderJoints, findBraceEnds, findSplices, pointGrid, freeMitres, dg1Row, supportFace } from './connections.js';
import { takenBeamEnds, footed, newOne, kindAsk } from './conn-kinds.js';
import { END_FITS, SPLICED, spliceable } from './conn-nodes.js';
import { maker, shutTo, heldEnds, looseEnds, tooManyBolts, pairOf } from './autopilot-left.js';
import { frame, sub, norm, voffFor } from './geom.js';
import { boltClass as enBoltClass, boltStressArea, boltShear as enBoltShear, boltBearing as enBoltBearing, cleanJointNA } from './frame/frame-joint-en.js';   // 0.13 FX.745: the EN bolt count
import { GRADES, cleanDesign } from './frame/frame-design.js';
import { dist3 as dist } from './geom-vec.js';   // shared helpers (0.11 PERF.74; tools/perf/util-copies.mjs)

const FNV = { A325: 372, A490: 457 };   // MPa, threads in the shear plane (AISC 360-16 Table J3.2)
const PHI = 0.75;
const up = (v, step) => Math.ceil(v / step - 1e-9) * step;

/** One bolt's single-shear design strength in kN. */
export function boltShearKN(boltD, grade = 'A325') {
  const fnv = FNV[grade] || FNV.A325;
  return PHI * fnv * (Math.PI * boltD * boltD / 4) / 1000;
}
/** EN 1993-1-8: one bolt's resistance in kN, the smaller of single shear (Table 3.4) and bearing on a part of thickness `t` and steel `steel` with end distance `edge` and pitch `pitch`. */
export function boltEnKN(boltD, { cls = '8.8', t = 0, steel = 'S355', edge = 38, pitch = 75, hole = null } = {}) {
  const na = cleanJointNA({});
  const c = enBoltClass(cls), As = boltStressArea(boltD);
  if (!c || !As) return null;
  const shear = enBoltShear({ cls: c, A: As }, na).FvRd;
  const fu = (GRADES.en[steel] || GRADES.en.S355).fu;
  const bearing = t > 0 ? enBoltBearing({ d: boltD, d0: hole || boltD + 2, t, fu, fub: c.fub, e1: edge, p1: pitch, conservative: true }, na).FbRd : Infinity;
  return Math.min(shear, bearing) / 1000;
}
const perBoltKN = (boltD, opts, o) => (opts.code === 'en' ? boltEnKN(boltD, { cls: opts.boltClass || '8.8', steel: opts.steel || 'S355', ...o }) : boltShearKN(boltD, opts.grade));
const enParams = (opts) => (opts.code === 'en' ? { boltClass: opts.boltClass || '8.8', grade: opts.boltClass || '8.8', plateGrade: opts.steel || 'S355' } : {});
/** Bolt diameter by the beam's depth: 16 to 250 mm, 20 to 450, 22 to 700, then 24. */
export function boltFor(depth) { return depth <= 250 ? 16 : depth <= 450 ? 20 : depth <= 700 ? 22 : 24; }
const holeFor = (d) => d + (d >= 24 ? 3 : 2);

const sec = (m, custom) => { const p = getProfile(m.profile, custom); return p ? { d: p.d ?? p.depth, bf: p.bf ?? p.width, tw: p.tw ?? 8, tf: p.tf ?? 12, r: p.r ?? 0, depth: p.depth, width: p.width, kind: p.kind } : null; };

/** The end shear of a beam (kN) from the options, or null when none is known. */
function reactionOf(beam, opts) {
  const r = opts.reactionKN;
  if (typeof r === 'number' && r > 0) return r;
  if (r && Number(r[beam.id]) > 0) return Number(r[beam.id]);
  if (Number(opts.uniformKNm) > 0) return Number(opts.uniformKNm) * dist(beam.start, beam.end) / 1000 / 2;
  return null;
}

/** A shear tab for a beam end: bolts in one column, as many as the end shear needs and the web depth takes (`room`: what a girder has between its flanges there, where that is less). */
export function sizeShearTab(beam, opts, custom, room = Infinity) {
  const s = sec(beam, custom);
  if (!s) return null;
  const boltD = boltFor(s.d), edge = boltD >= 22 ? 45 : 38, pitch = 75;
  const web = s.d - 2 * (s.tf + s.r), clear = Math.min(web, room);   // the straight part of the web
  const maxRows = Math.max(1, Math.floor((clear - 2 * edge) / pitch) + 1);
  const R = reactionOf(beam, opts);
  const per = perBoltKN(boltD, opts, { t: s.tw, edge, pitch, hole: holeFor(boltD) });
  const need = R == null ? Math.max(2, Math.min(maxRows, Math.round((clear - 2 * edge) / 150) + 1)) : Math.max(2, Math.ceil(R / per));
  const fits = need <= maxRows;
  const rows = Math.min(need, maxRows);
  return { fits, need, maxRows, R, per, ...(room < web ? { girder: true } : {}), params: { ...SHEARTAB_DEFAULTS, boltD, hole: holeFor(boltD), edge, pitch, rows, tp: Math.max(8, Math.min(16, 2 * Math.round(boltD / 4))), grade: opts.grade || 'A325', ...enParams(opts) } };
}
/** An end plate: as wide as the beam's flange (rounded up to 10); rows of two bolts, four rows at least, more when the end shear needs them and the depth takes them. */
export function sizeEndPlate(beam, opts, custom) {
  const s = sec(beam, custom);
  if (!s) return null;
  const boltD = boltFor(s.d), pitch = 75;
  const R = reactionOf(beam, opts);
  const tpl = Math.max(16, up(boltD, 2));
  const per = perBoltKN(boltD, opts, { t: tpl, edge: 40, pitch, hole: holeFor(boltD) });
  const maxRows = Math.max(2, Math.floor((s.d - 2 * 40) / pitch) + 1);
  const wanted = Math.max(4, R == null ? 4 : 2 * Math.ceil(R / per / 4));   // two bolts a row
  const rows = Math.min(maxRows - (maxRows % 2), wanted);
  return { fits: wanted <= maxRows - (maxRows % 2), need: wanted, maxRows, R, per, params: { ...ENDPLATE_DEFAULTS, boltD, hole: holeFor(boltD), pitch, rows: Math.max(2, rows), tp: Math.max(16, up(boltD, 2)), width: Math.max(150, up(s.bf, 10)), gauge: Math.max(90, Math.round((s.bf * 0.55) / 5) * 5), grade: opts.grade || 'A325', ...enParams(opts) } };
}
/** A base plate: the column's footprint plus 75 mm each way (rounded up to 25), rods inside it. */
export function sizeBasePlate(col, custom) {
  const s = sec(col, custom);
  if (!s) return null;
  const length = Math.max(300, up(s.depth + 150, 25)), width = Math.max(300, up(s.width + 150, 25));
  const rodD = s.depth >= 400 ? 24 : 20;
  const row = dg1Row(rodD);
  const tp = s.depth >= 400 ? 32 : 25;
  return { ...BASEPLATE_DEFAULTS, length, width, tp, rodD, hole: row ? Math.round(row.hole) : BASEPLATE_DEFAULTS.hole, sx: length - 100, sy: width - 100 };
}

const upright = (m) => Math.abs(m.start[0] - m.end[0]) < 1 && Math.abs(m.start[1] - m.end[1]) < 1;
/** Columns that stand on the ground side: no other column ends where this one starts. */
function baseColumns(state) {
  const cols = state.members.filter((m) => m.type === 'column' && upright(m));
  const atXY = pointGrid(2);   // 0.10 PERF.36: only a column standing within 1 mm across can carry this one
  cols.forEach((o, i) => atXY.add(i, [o.start[0], o.start[1], 0]));
  return cols.filter((c) => {
    const low = c.start[2] <= c.end[2] ? c.start : c.end;
    return !atXY.near([low[0], low[1], 0]).some((i) => { const o = cols[i]; return o !== c && Math.abs(o.start[0] - low[0]) < 1 && Math.abs(o.start[1] - low[1]) < 1 && Math.max(o.start[2], o.end[2]) >= low[2] - 1 && Math.min(o.start[2], o.end[2]) < low[2] - 1; });
  });
}

/** What a beam's joint asks of its two sections and of where they are. */
function beamJoints(state, byId, custom) {
  const drafts = new Map();
  const draft = (m) => { let d = drafts.get(m.id); if (!d) { const profile = getProfile(m.profile, custom); drafts.set(m.id, d = { m, profile, frame: frame(m.start, m.end, m.rotation), voff: voffFor(m.position, profile.depth) }); } return d; };
  return {
    /** Does this command of the node list go there? (conn-nodes.js) */
    fits(j) { const two = { members: [byId.get(j.beam), byId.get(j.column)], profiles: custom, connections: [] }; return (cmd) => END_FITS[cmd](two, j); },
    /** How tall a plate can be on a girder's web, centered on the beam. */
    room(j) {
      const b = byId.get(j.beam), g = byId.get(j.column); if (!j.girder || b.curve || g.curve) return Infinity;
      const S = supportFace({ end: j.end }, draft(b), draft(g), norm(sub(j.end === 'start' ? b.end : b.start, b[j.end])));
      return S.girder ? 2 * Math.min(S.girder.hi, -S.girder.lo) : Infinity;   // where it cannot be made at all, making it says why
    },
    /** The height of the underside of a beam where it passes over P. */
    under(m, P) { const { frame: f, voff, profile } = draft(m), h = f.x[0] ** 2 + f.x[1] ** 2, s = ((P[0] - f.o[0]) * f.x[0] + (P[1] - f.o[1]) * f.x[1]) / h, up = Math.abs(f.v[2]); return f.o[2] + f.x[2] * s + (voff * Math.sign(f.v[2]) - profile.depth / 2) / (up || 1); },
    /** The height of the top of a beam at its end. */
    topOf(m, end) { const { frame: f, voff, profile } = draft(m); return m[end][2] + voff * f.v[2] + profile.depth / 2; },
  };
}

export function propose(state, optsIn = {}) {
  const run = proposeSteps(state, optsIn);
  for (;;) { const r = run.next(); if (r.done) return r.value; }
}
/** The same, stopping between its searches (late-checks.js): the proposal is the generator's return value. */
export function* proposeSteps(state, optsIn = {}) {
  // 0.13 FX.745: no code named = the project's: a project that designs to EN (Analysis > Design checks) gets EN bolt counts and EN grades
  const opts = optsIn.code ? optsIn : { ...optsIn, code: cleanDesign(state.analysis?.design).code === 'en' ? 'en' : 'aisc' };
  const custom = state.profiles || [];
  const byId = new Map(state.members.map((m) => [m.id, m]));
  const moment = new Set(opts.moment || []);
  const items = [], left = [], tight = tooManyBolts(state);
  /** `on`: the other member of the place, when the reason names it; `here`: the ends looked at when it is said. */
  let here = [];
  const at = new Map(), note = (about, code, vars = {}, on = null) => at.set(left[left.push({ about: [{ kind: 'member', id: about }, ...(on ? [{ kind: 'member', id: on }] : [])], code, vars }) - 1], here);
  const taken = takenBeamEnds(state.connections), held = heldEnds(state), known = new Set(held.ends.keys()), J = beamJoints(state, byId, custom), make = maker(state), shut = shutTo(state);
  /** Puts it in the proposal, or in what is left when it cannot be made there. */
  const put = (item, ids, P, on = null) => {
    const no = shut(item.conn); if (no) { const o = no.id === item.about ? on : item.about; note(no.id, no.code + (o ? '' : '-one'), no.vars, o); return false; }
    const why = make(item.conn, ids, P); if (why) note(item.about, 'cannot', { type: item.conn.type, why }, on); else items.push(item); return !why;
  };
  yield;
  const cols = findJoints(state);
  yield;
  const found = [...cols, ...findGirderJoints(state)];
  yield;
  // what rests on a beam or passes over it is no beam framing into it: a cleat holds it, and that is the person's choice
  const over = kindAsk({ type: 'purlin' }, 'free', state, null).map((j) => ({ up: j.purlin, on: j.support })), rests = new Set(over.map((j) => pairOf(j.up, j.on)));
  for (const j of over) if (!held.pairs.has(pairOf(j.up, j.on))) note(j.up, 'over', {}, j.on);
  for (const j of over) known.add(j.up + ':start').add(j.up + ':end');
  for (const c of state.connections) if (c.purlin || c.joist) known.add((c.purlin || c.joist) + ':start').add((c.purlin || c.joist) + ':end');
  yield;
  let n = 0;
  for (const j of found) {
    const end = j.beam + ':' + j.end, pair = pairOf(j.beam, j.column); known.add(end);
    if (taken.has(end) || held.pairs.has(pair) || rests.has(pair)) continue;
    here = [end];
    if (held.ends.has(end)) { if (held.ends.get(end) === 'splice') note(j.beam, 'spliced', {}, j.column); continue; }   // a splice through a column or a girder: it was put there before that was looked at
    if (++n % 200 === 0) yield;
    const beam = byId.get(j.beam), P = beam[j.end], ids = [j.beam, j.column], fits = J.fits(j);
    if (!sec(beam, custom)) { note(j.beam, 'no-profile'); continue; }
    const wantsMoment = moment.has(j.beam), plate = wantsMoment && j.face === 'flange' && !j.girder;
    if (wantsMoment && j.girder) note(j.beam, 'moment-girder', {}, j.column);
    else if (wantsMoment && !plate) note(j.beam, 'moment-face', { face: j.face });
    const type = plate ? 'endplate' : 'sheartab';
    if (!fits(plate ? 'endplates' : 'sheartabs')) { note(j.beam, 'no-kind', { type, a: beam.profile, b: byId.get(j.column).profile }, j.column); continue; }
    const size = plate ? sizeEndPlate(beam, opts, custom) : sizeShearTab(beam, opts, custom, J.room(j));
    const item = (kind, params, rule, vars) => put({ conn: { type: kind, beam: j.beam, end: j.end, column: j.column, params }, about: j.beam, rule, vars }, ids, P, j.column);
    if (!size.fits) {
      if (type === 'sheartab' && j.face === 'flange' && fits('endplates')) {   // too much shear for the web depth: the end plate takes more bolts
        const alt = sizeEndPlate(beam, opts, custom);
        if (alt?.fits && alt.R != null) { item('endplate', alt.params, 'upgrade', { rows: alt.params.rows, kn: Math.round(size.R), need: size.need, max: size.maxRows }); continue; }
      }
      note(j.beam, size.girder ? 'no-girder' : size.R == null ? 'no-room' : 'no-fit', { kn: Math.round(size.R || 0), need: size.need, max: size.maxRows, type }, j.column);
      continue;
    }
    item(type, size.params, size.R == null ? type + '-geom' : type + '-shear', { rows: size.params.rows, boltD: size.params.boltD, kn: size.R == null ? 0 : Math.round(size.R), per: Math.round(size.per * 10) / 10 });
  }
  here = [];
  yield;
  const based = footed(state);
  for (const c of baseColumns(state)) {
    if (based.has(c.id)) continue;
    const params = sizeBasePlate(c, custom);
    if (params && opts.code === 'en') Object.assign(params, enParams(opts), { concrete: 'C25/30' });
    if (!params) { note(c.id, 'no-profile', {}); continue; }
    put({ conn: { type: 'baseplate', column: c.id, params }, about: c.id, rule: 'baseplate', vars: { length: params.length, width: params.width, tp: params.tp, rodD: params.rodD } }, [c.id], c.start);
  }
  yield;
  // pieces in line, where nothing stands between them: beams that end at a column or a girder are joined to it
  const line = spliceable(state, findSplices(state), found), heads = new Set(), spliced = [];
  for (const j of line) {
    const A = j.a + ':' + j.aEnd, B = j.b + ':' + j.bEnd; if (held.ends.has(A) || held.ends.has(B)) continue;
    const [a, b] = [byId.get(j.a), byId.get(j.b)]; if (![a, b].every((m) => SPLICED.includes(getProfile(m.profile, custom)?.kind))) continue;   // told with the ends that no connection here is for
    known.add(A).add(B); heads.add(A).add(B); here = [A, B];
    if (a.profile.toUpperCase() !== b.profile.toUpperCase()) { note(j.a, 'sizes', { a: a.profile, b: b.profile }, j.b); continue; }
    if (put({ conn: { type: 'splice', a: j.a, aEnd: j.aEnd, b: j.b, params: { ...SPLICE_DEFAULTS } }, about: j.a, rule: 'splice', vars: {} }, [j.a, j.b], a[j.aEnd], j.b)) spliced.push(A, B);
  }
  here = [];
  yield;
  const braces = findBraceEnds(state), gone = new Set(state.connections.flatMap((c) => kindAsk(c, 'takes', c) || []));   // as freeBraceEnds, with one search
  for (const j of braces) known.add(j.brace + ':' + j.end);
  for (const j of braces) {
    if (gone.has('brace:' + j.brace + ':' + j.end) || held.ends.has(j.brace + ':' + j.end)) continue;
    const P = byId.get(j.brace)[j.end], there = braces.filter((q) => q.support === j.support && dist(byId.get(q.brace)[q.end], P) < 1).map((q) => q.brace);
    put({ conn: { type: 'gusset', brace: j.brace, end: j.end, support: j.support, params: { ...GUSSET_DEFAULTS, ...enParams(opts) } }, about: j.brace, rule: 'gusset', vars: {} }, [...new Set([j.brace, j.support, ...j.others, ...there])], P, j.support);
  }
  yield;
  // a beam over the top of a column: the column is cut under it, so nothing else may be joined to that length of it
  const topEnd = (c) => (c.start[2] > c.end[2] ? 'start' : 'end'), open = state.members.filter((m) => m.type === 'beam' || (m.type === 'column' && !held.ends.has(m.id + ':' + topEnd(m)) && !heads.has(m.id + ':' + topEnd(m))));
  for (const j of kindAsk({ type: 'capplate' }, 'free', { ...state, members: open }, null)) {
    const c = byId.get(j.column), top = topEnd(c); known.add(c.id + ':' + top); here = [c.id + ':' + top];
    const low = J.under(byId.get(j.beam), c[top]);
    if (found.some((q) => q.column === c.id && J.topOf(byId.get(q.beam), q.end) > low - 1) || braces.some((q) => q.support === c.id && byId.get(q.brace)[q.end][2] > low - 1)) { note(c.id, 'cap-held', {}, j.beam); continue; }
    put({ conn: { type: 'capplate', column: c.id, beam: j.beam, params: enParams(opts) }, about: c.id, rule: 'capplate', vars: {} }, [c.id, j.beam], c[top], j.beam);
  }
  yield;
  if (opts.mitres) {   // a mitre is a design choice (a knee, a ridge): only when asked for, and never on an end that already has its connection here
    const cut = new Set(), used = new Set([...held.ends.keys(), ...spliced, ...items.filter((i) => i.conn.type === 'capplate').map((i) => i.conn.column + ':' + topEnd(byId.get(i.conn.column))), ...items.filter((i) => i.conn.beam).map((i) => i.conn.beam + ':' + i.conn.end)]);
    for (const j of freeMitres(state)) {
      const A = j.a + ':' + j.aEnd, B = j.b + ':' + j.bEnd; if (used.has(A) || used.has(B)) continue;
      known.add(A).add(B); here = [A, B];
      if (put({ conn: { type: 'mitre', a: j.a, aEnd: j.aEnd, b: j.b, bEnd: j.bEnd, params: { ...MITRE_DEFAULTS } }, about: j.a, rule: 'mitre', vars: {} }, [j.a, j.b], byId.get(j.a)[j.aEnd], j.b)) for (const e of here) { used.add(e); cut.add(e); }
    }
    if (cut.size) left.splice(0, left.length, ...left.filter((l) => !at.get(l)?.some((e) => cut.has(e))));   // an end that a mitre holds waits for nothing
  }
  yield;
  for (const c of state.members) if (c.type === 'column' && upright(c)) known.add(c.id + (c.start[2] <= c.end[2] ? ':start' : ':end'));   // its foot: a base plate, or the column under it
  const loose = looseEnds(state, known);
  for (const x of loose.left) note(x.id, 'meets', {}, x.on);
  const counts = {};
  for (const i of items) counts[i.conn.type] = (counts[i.conn.type] || 0) + 1;
  return { items, left, free: loose.free, tight, counts, opts: { grade: opts.grade || 'A325', ...(opts.code === 'en' ? { code: 'en' } : {}), moment: [...moment], uniformKNm: opts.uniformKNm || 0, withShear: items.some((i) => i.rule.endsWith('-shear') || i.rule === 'upgrade') } };
}

/**
 * The beam ends of a generated frame that propose() leaves: a joist or a beam landing on another beam's web, and a joist too shallow for the usual tab.
 * `ids`: the frame's members. A shear tab each; where two bolts at 75 do not fit the web and no end shear is given, two M16 at 50.
 * → { items, left: how many of those ends still have no connection }
 */
export function frameTabs(state, ids, items = [], opts = {}) {
  const custom = state.profiles || [], byId = new Map(state.members.map((m) => [m.id, m])), out = [];
  const taken = takenBeamEnds([...state.connections, ...items.map((i) => i.conn)]), J = beamJoints(state, byId, custom), make = maker(state), shut = shutTo(state);
  let left = 0;
  for (const j of [...findJoints(state), ...findGirderJoints(state)]) {
    if (!ids.has(j.beam) || taken.has(j.beam + ':' + j.end)) continue;
    const beam = byId.get(j.beam), s = sec(beam, custom), edge = 25, pitch = 50; if (!s || !J.fits(j)('sheartabs')) { left++; continue; }
    const room = J.room(j), size = sizeShearTab(beam, opts, custom, room);
    const small = !size.fits && size.R == null && Math.min(room, s.d - 2 * (s.tf + s.r)) >= pitch + 2 * edge ? { ...size.params, boltD: 16, hole: 18, edge, pitch, rows: 2 } : null;
    const params = size.fits ? size.params : small, conn = { type: 'sheartab', beam: j.beam, end: j.end, column: j.column, params };
    if (!params || shut(conn) || make(conn, [j.beam, j.column], beam[j.end])) { left++; continue; }
    out.push({ conn, about: j.beam, rule: 'sheartab-geom', vars: { rows: params.rows, boltD: params.boltD, kn: 0, per: 0 } });
  }
  return { items: out, left };
}

/** Adds the proposal in the open change; returns the new connection ids. */
export function apply(tx, proposal) { return proposal.items.map((i) => tx.addConnection(newOne(tx.s, i.conn))); }

/** The words of a joint that is left, and what they are filled with. */
export const leftKey = (l) => 'auto.prob.' + (l.code === 'moment-face' ? (l.vars.face === 'skew' ? 'moment-skew' : 'moment-web') : l.code + (l.code === 'cannot' && l.about[1] ? '-on' : ''));
export const leftVars = (l, labelOf) => ({ mark: labelOf(l.about[0].id), ...(l.about[1] ? { on: labelOf(l.about[1].id) } : {}), ...l.vars });
/** The joints left for the person, as Problems (notes: nothing is wrong yet, a joint is waiting), and the connections whose bolts no longer fit (warnings). */
export function autopilotProblems(proposal, { labelOf = (id) => id, t = null } = {}) {
  const say = (key, vars, fb) => (t ? t(key, vars) : fb);
  const source = { kind: 'engine', name: 'detailcraft.autopilot' };
  const plain = { 'no-fit': (v) => `${v.mark}: ${v.kn} kN needs ${v.need} bolts; ${v.max} fit in the web.`, 'moment-face': (v) => `${v.mark} is marked moment but meets the column's ${v.face}: taken as a simple beam there.`, 'no-profile': (v) => `${v.mark}: no section to size a connection from.` };
  const out = proposal.left.map((l, i) => {
    const vars = leftVars(l, labelOf);
    const key = leftKey(l);
    return { id: 'auto:' + l.code + ':' + l.about[0].id + ':' + i, code: 'auto.' + l.code, severity: 'note', msg: { key, vars }, about: l.about.map((a) => ({ ...a, label: labelOf(a.id) })), source,
      text: say(key, vars, plain[l.code]?.(vars) || `${vars.mark}${vars.on ? ' at ' + vars.on : ''}: no connection (${l.code})${vars.why ? '. ' + vars.why : ''}`) };
  });
  for (const x of proposal.tight || []) {
    const vars = { mark: labelOf(x.beam), ...x.vars }, key = 'auto.prob.web-rows';
    out.push({ id: 'auto:web-rows:' + x.conn, code: 'auto.web-rows', severity: 'warning', msg: { key, vars }, about: [{ kind: 'conn', id: x.conn, label: vars.mark }], source, text: say(key, vars, `${vars.mark}: ${vars.rows} bolts do not fit the web of ${vars.profile}; ${vars.fit} fit.`) });
  }
  return out;
}
