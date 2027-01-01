/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — tool names, descriptions and results are read by the assistant program, not shown to the person (AGENTS-SPEC §5). */
/**
 * agents.js — DetailCraft for AI assistants and scripts (0.4 part 2 X.12; docs/AGENTS-SPEC.md §5.2, §6.3). The apps contain no
 * AI: this gives the person's own assistant tools on the open model; Settings › Assistants (host.js) decides which groups.
 *
 *   detailTools(app) → [tool definitions] (DOM-free; bin/test-detailcraft.mjs runs them through host.js's dispatcher)
 *   installAgents(app) → registers them on host.control and configures it (the page calls it once)
 *
 * app = { model() (the open Model), analysis() (the Analysis tab's panel, for frame_break and the rules for connections), built(), marks(), selected() → refs, select(refs) (the page shows it), busy() → null |
 *         what the person is in the middle of, save(), exports: { ifc, nc, bom, bending, kiss, cutlist },
 *         download(name, data, type) → true when saved, downloads() → how many were saved so far }
 * Units: millimetres; points [x, y, z] in the model's coordinates (z up).
 *
 * Tools:
 *   app_info         read    the window: model name, unsaved?, counts, steel and rebar weight, problems, allowed groups
 *   model_describe   read    grids, levels, phases, members by type and profile, connections by type, footings, stairs
 *   parts_list       read    part marks (type, profile, material, length, count, weights, phase), filtered and paged
 *   problems_list    read    what the Problems tab lists, each with what it is about
 *   frame_break      read    what breaks first in the analysed frame (the Analysis tab's Break it; 0.8 round 3, EG.31)
 *   clash_check      read    the clash check (as Clashes › Check now), tolerance and phases optional
 *   selection_get    read    what is selected, described
 *   selection_set    edit    select members, connections, footings or stairs (by id or part mark); changes no model
 *   member_add       edit    a beam, column, brace or plate between two points (one undo step "Assistant: add <type>")
 *   connection_add   edit    end plates, shear tabs, a base plate, splices, gussets or mitres where the given members meet
 *                            (as the Connect buttons do; one undo step)
 *   connection_get   read    one connection: type, members and every parameter (the names connection_set takes)
 *   connection_set   edit    changes connection parameters, as the Details panel does (Model.updateConnection; one undo step)
 *   connection_delete edit   deletes connections; the members stay
 *   member_set       edit    moves a member or changes its profile, material, rotation, position, name, phase or the engineer's end forces (Model.updateMember)
 *   member_delete    edit    deletes members and the connections on them (Model.removeMembers)
 *   member_trim      edit    trims or extends one end of members to another member, a level, a grid line or a plane (edit-members.js trimMembers)
 *   member_split     edit    cuts members in pieces (splitMembers) · member_join: makes members end to end in one line one member (joinMembers)
 *   hole_array_add   edit    a rectangular pattern of holes on members and plates (addHoleArray)
 *   selection_filter edit    selects members by several properties at once (select-filter.js); changes no model
 *   footing_add      edit    a pad footing with its mat and starters, as Place footing does (Model.addFooting)
 *   footing_set      edit    changes a footing (Model.updateFooting)
 *   bolt_add         edit    loose bolts or anchor rods (Model.addBolt)
 *   weld_places      read    the lines where two parts touch (hand-welds.js seams)
 *   weld_add         edit    a weld on one of them · weld_update, weld_delete: changes and deletes those (Model.addWeld, updateWeld, removeWelds)
 *   connection_rules, connection_rules_set, connection_rules_apply    read, edit, edit: the project's own rules for its connections, changing them, and putting what they ask for (agents-rules.js)
 *   undo             edit    undoes the assistant's last steps (others' only with any: true)
 *   model_save       save    the app's own Save
 *   model_export     export  IFC, NC files, BOM, bending schedule, KISS or cut list: to a path in Studio (no window) or the app's own download
 *   usd_export       export  the steel model as OpenUSD (.usda, .usdc, .usdz), to a path in Studio or a download (0.7 AS.6)
 * (app.usd(format) → { data, report, name, type } and app.download(name, data, type) are the page's)
 */
import { withOwn, badOwn } from './conn-bracing.js';
import { constructability } from './constructability.js';   // 0.8 EG.43
import { panelOf, cutList as framingCutList, cleanPanelSpec, newPanelId } from './framing.js';   // 0.8 EG.6
import { fromNow } from './foundation-from.js';
import { SOIL_DEFAULTS, checkFooting, pileGroup, retainingWall } from './foundation.js';   // 0.8 EG.5
import { congestion, tightShare } from './congestion.js';   // 0.8 EG.74
import { propose as autopilotPropose, apply as autopilotApply } from './autopilot.js';   // 0.8 EG.73
import { plan as erectionPlan, emptySetup, cleanCrane, cleanSetup } from './erection.js';   // 0.8 EG.72
import { getHost, peekUndo, ToolError } from './host.js';
import { Model } from './model.js';
import { gridsOf, straightLines } from './grids.js';
import { about, planeAt } from './work-plane.js';
import { build } from './build.js';
import { coversMade } from './cover/cover-build.js';
import { putStuds } from './cover/stud-ribs.js';
import { markParts } from './marks.js';
import { markOpts } from './mark-rules.js';
import { withProfile, follow } from './conn-rules-plan.js';
import { ruleTools, END_FORCES, endForcesOn, saidForces } from './agents-rules.js';   // the project's own rules for its connections
import { listedMembers, kindOfType, offeredKinds, laterParams, newOne, DEFAULTS_OF } from './conn-kinds.js';
import { renamedParams } from './connections.js';
import { clashCheck } from './clash.js';
import { netWeight } from './net-weight.js';
import { STUD_DEFAULTS, STUD_MODES, STUD_SIZES, STUD_SLABS, STUD_WHERE, CAMBER_MAX, MAX_ZONES } from './studs.js';   // camber and shear studs of composite beams
import { trimMembers, splitMembers, joinMembers, addHoleArray, MAX_PIECES, MAX_GAP } from './edit-members.js';
import { filterMembers, combine, MODES } from './select-filter.js';
import { boltClashes, reviewClashes, fixOf } from './clash-fix.js';
import { HAND_TYPES, HAND_SIDES, seams, cutLine } from './hand-welds.js';   // welds put in by hand

const FOOT_MORE = { lap: { type: ['object', 'null'] }, upper: { type: ['object', 'null'] }, more: { type: ['array', 'null'], maxItems: 12 }, peds: { type: ['array', 'null'], maxItems: 12 }, band: { type: ['boolean', 'null'] }, fy: { type: 'number', minimum: 200, maximum: 700 } };

/** What the connection autopilot leaves for the person: the joints with no connection, and the connections whose bolts no longer fit their beam. */
const autopilotRest = (p) => ({ left: p.left.map((l) => ({ about: l.about[0].id, reason: l.code, ...(l.about[1] ? { with: l.about[1].id } : {}), ...(l.vars.why ? { why: l.vars.why } : {}) })), ...(p.tight.length ? { tight: p.tight.map((x) => ({ conn: x.conn, beam: x.beam, ...x.vars })) } : {}) });
const LIMIT = 1000;
const r1 = (v) => (Number.isFinite(v) ? Math.round(v * 10) / 10 : null);
const obj = (properties, required = []) => ({ type: 'object', properties, required, additionalProperties: false });
const PT = { type: 'array', items: { type: 'number' }, minItems: 3, maxItems: 3 };
const REF = obj({ kind: { type: 'string', enum: ['member', 'conn', 'footing', 'stair'] }, id: { type: 'string', maxLength: 255 } }, ['kind', 'id']);
/** A beam's camber and shear studs (studs.js), as the edit tools take them. */
const CAMBER = { description: 'Beams only: camber at mid-length in mm, up; 0 for none. A shop note, the model stays straight. Not on a beam rolled to a curve.', type: 'number', minimum: 0, maximum: CAMBER_MAX };
const STUDS = obj({
  d: { description: 'Diameter, mm.', type: 'integer', enum: STUD_SIZES }, length: { description: 'Height after welding, mm.', type: 'number' },
  rows: { description: 'Rows across the flange.', type: 'integer', minimum: 1, maximum: 6 }, gage: { description: 'Distance between rows, mm.', type: 'number' },
  mode: { description: 'uniform (spacing), count (n studs in all) or zones (one after the other, each with n studs over len mm; the last may have len 0: the rest).', type: 'string', enum: STUD_MODES },
  spacing: { type: 'number' }, n: { type: 'integer' }, zones: { type: 'array', maxItems: MAX_ZONES, items: obj({ n: { type: 'integer' }, len: { type: 'number' } }, ['n']) },
  e1: { description: 'From the start of the steel to the first place, mm.', type: 'number' }, e2: { description: 'From the last place to the end of the steel, mm.', type: 'number' },
  where: { description: 'Welded in the shop (part of the assembly) or in the field.', type: 'string', enum: STUD_WHERE }, slab: { description: 'solid, or deck ribs parallel or perp to the beam: it decides some of the limits checked.', type: 'string', enum: STUD_SLABS },
  in_ribs: obj({ rows: { description: 'Studs in each low rib, 1 to 3.', type: 'integer', minimum: 1, maximum: 3 }, every: { description: 'In every rib (1), every second or every third.', type: 'integer', minimum: 1, maximum: 3 }, want: { description: 'A number of studs somebody gave: shared out among the ribs. Not a check of strength.', type: 'integer', minimum: 1, maximum: 5000 } }),
  clear: { description: 'Leave out studs that meet something on the flange.', type: 'boolean' }, remove: { description: 'true: take the studs off.', type: 'boolean' },
});
/** Shear studs put on a member that may have some already: fields left out are kept. */
const studsOn = (had, s) => (s.remove ? null : { ...STUD_DEFAULTS, ...had, ...s });
/** Studs in the low ribs of the steel deck that crosses a beam (studs.in_ribs): set out by the program, in the same step. What else was said of them, but for how they are set out, holds too. */
function inRibs(tx, id, { in_ribs: o, d, length, where, gage, clear }) {
  const b = build(tx.s); b.covers = coversMade(tx.s, b); const given = Object.fromEntries(Object.entries({ d, length, where, gage, clear, ...o }).filter(([, v]) => v !== undefined));
  if (!putStuds(tx, [id], b, { choices: given }).done.length) throw new Error('No studs could be put in the ribs of a deck on this beam: no steel deck crosses it, or no rib has room. Leave in_ribs out to set studs out by distance.');
}
const COUNT = (list, key) => { const m = new Map(); for (const x of list) m.set(key(x), (m.get(key(x)) || 0) + 1); return [...m].map(([k, n]) => ({ [typeof k === 'string' ? 'name' : 'key']: k, count: n })); };

/** What the window has open, in short (app_info's body). */
export function modelSummary(model, built, marks) {
  const s = model.state;
  return {
    name: s.name, unsaved: model.dirty, members: s.members.length, connections: s.connections.length, footings: s.footings.length,
    stairs: (s.stairs || []).length, looseBolts: (s.bolts || []).length, parts: built.parts.length, partMarks: marks.parts.length, assemblies: marks.assemblies.length,
    bolts: built.bolts.length, steelKg: r1(built.parts.reduce((t, p) => t + p.weight, 0)), problems: built.problems.length,
    ...(built.studs?.size ? { shearStuds: [...built.studs.values()].reduce((t, q) => t + q.at.length, 0) } : {}),
  };
}

/** The model laid out (model_describe's body). */
export function describeModel(model) {
  const s = model.state;
  const byType = {};
  for (const m of s.members) (byType[m.type] ||= []).push(m);
  return {
    name: s.name, units: 'mm',
    grids: { numbered: s.grids.x.map((g) => ({ label: g.label, x: g.at })), lettered: s.grids.y.map((g) => ({ label: g.label, y: g.at })) },
    ...(s.gridLevels ? { gridLevels: s.gridLevels } : {}),
    ...(s.moreGrids?.length ? { moreGrids: gridsOf(s).filter((G) => !G.main).map((G) => ({ name: G.name, kind: G.kind === 'radial' ? 'radial' : 'straight', zero: G.at, turnedDegrees: G.turn, ...(G.kind === 'radial' ? { rays: G.x.map((g) => ({ label: G.pre + g.label, degrees: g.at })), rings: G.y.map((g) => ({ label: G.pre + g.label, radius: g.at })) }
      : { degreesBetweenLines: G.cross, numbered: G.x.map((g) => ({ label: G.pre + g.label, along: g.at })), lettered: G.y.map((g) => ({ label: G.pre + g.label, along: g.at })) }), levels: G.levels || 'all' })) } : {}),
    ...(s.workPlanes?.length ? { workPlanes: s.workPlanes.map((p) => ({ name: p.name, zero: p.o, normal: p.n, slopeDegrees: about(planeAt(s, p.id)).slope })) } : {}),
    levels: s.levels.map((l) => ({ name: l.name, z: l.z })),
    phases: s.phases.map((p) => ({ n: p.n, name: p.name })),
    members: Object.entries(byType).map(([type, list]) => ({ type, count: list.length, profiles: COUNT(list, (m) => m.profile) })),
    connections: COUNT(s.connections, (c) => c.type).map((x) => ({ type: x.name, count: x.count })),
    footings: s.footings.length, stairs: (s.stairs || []).map((x) => ({ id: x.id, foot: [x.x, x.y, x.z], rise: x.rise, width: x.width, direction: x.dir })),
  };
}

/** Part mark rows (parts_list's body), filtered and paged. */
export function partsRows(built, marks, a = {}) {
  const rows = marks.parts.filter((p) => (!a.type || p.type === a.type) && (!a.profile || p.profile.toUpperCase() === String(a.profile).toUpperCase())
    && (!a.mark || p.mark.toLowerCase() === String(a.mark).toLowerCase()) && (!a.phase || (built.byId.get(p.ids[0])?.phase || 1) === a.phase));
  const offset = a.offset || 0, limit = a.limit || 100;
  return {
    total: rows.length, offset,
    parts: rows.slice(offset, offset + limit).map((p) => {
      const part = built.byId.get(p.ids[0]);
      return { mark: p.mark, type: p.type, profile: p.profile, material: p.material, length: r1(p.length), ...(p.camber ? { camber: r1(p.camber) } : {}), count: p.count, weightEachKg: r1(part?.weight), weightKg: r1((part?.weight || 0) * p.count), netEachKg: part ? r1(netWeight(part)) : null, netKg: part ? r1(netWeight(part) * p.count) : null,
        phase: part?.phase || 1, assemblies: [...new Set(p.ids.map((id) => marks.asmMark.get(marks.asmOf.get(id))).filter(Boolean))], ids: p.ids.slice(0, 50) };
    }),
  };
}

export function detailTools(app) {
  const M = () => app.model();
  const refOk = (r) => { const s = M().state; return r.kind === 'member' ? s.members.some((x) => x.id === r.id) : r.kind === 'conn' ? s.connections.some((x) => x.id === r.id) : r.kind === 'footing' ? s.footings.some((x) => x.id === r.id) : (s.stairs || []).some((x) => x.id === r.id); };
  const describeRef = (r) => {
    const s = M().state, mk = app.marks();
    if (r.kind === 'member') { const m = s.members.find((x) => x.id === r.id); return { ...r, type: m.type, profile: m.profile, mark: mk.partMark.get(r.id) || null, start: m.start, end: m.end, ...(m.camber ? { camber: m.camber } : {}), ...saidForces(m.react), ...(m.studs ? { studs: { ...m.studs, made: app.built().studs?.get(m.id)?.at.length || 0 } } : {}) }; }
    if (r.kind === 'conn') { const c = s.connections.find((x) => x.id === r.id); return { ...r, type: c.type, members: listedMembers(c) }; }
    if (r.kind === 'footing') { const f = s.footings.find((x) => x.id === r.id); return { ...r, mark: mk.footingMark?.get(r.id) || null, center: [f.x, f.y, f.top], size: [f.L, f.B, f.H] }; }
    const x = (s.stairs || []).find((q) => q.id === r.id); return { ...r, foot: [x.x, x.y, x.z], rise: x.rise, width: x.width };
  };
  /** One undo step labelled as the assistant's; the model's own checks refuse bad input (and nothing changes). */
  const step = (label, fn) => {
    const why = app.busy?.();
    if (why) throw new Error('The person is ' + why + ': try again when they finish.');
    return M().change('Assistant: ' + label, fn);
  };
  const IDS = { description: 'Member ids.', type: 'array', items: { type: 'string', maxLength: 80 }, minItems: 1, maxItems: 1000 };
  const TARGET = obj({ member: { description: 'Member id.', type: 'string', maxLength: 80 }, at: { description: 'With member: face (default) or line.', type: 'string', enum: ['face', 'line'] }, level: { description: 'Level name.', type: 'string', maxLength: 80 },
    grid: { description: 'Grid line label, also of a further grid (as model_describe gives it), or the name of a work plane; with axis when both ways have it.', type: 'string', maxLength: 80 }, axis: { description: 'x: a grid line at one x; y: at one y.', type: 'string', enum: ['x', 'y'] }, plane: obj({ point: PT, normal: PT }, ['point', 'normal']) });
  /** Camber and shear studs after a trim, split or join: only what there is to say. */
  const beamNotes = (r) => ({ ...(r.camber?.length ? { camberToCheck: r.camber } : {}), ...(r.studs ? { studsRemoved: r.studs } : {}), ...(r.bare ? { lengthWithoutStuds: r.bare } : {}) });
  /** In a project with rules of its own those say what goes where, also what is left without a connection: the program's sizes over them would stay as put by hand. */
  const noRules = () => { if (M().state.connRules) throw new Error('This project has rules of its own for its connections: use connection_rules and connection_rules_apply. Nothing was changed.'); };
  const known = (ids) => { const bad = ids.filter((id) => !M().state.members.some((m) => m.id === id)); if (bad.length) throw new Error('Unknown members: ' + bad.slice(0, 10).join(', ') + '.'); };
  /** A TARGET as edit-members.js takes it. */
  const target = (o) => {
    if (['member', 'level', 'grid', 'plane'].filter((k) => o[k] !== undefined).length !== 1) throw new Error('Name one target: member, level, grid or plane.');
    if (o.member !== undefined) return { kind: 'member', id: o.member, at: o.at || 'face' };
    if (o.level !== undefined) return { kind: 'level', name: o.level };
    if (o.plane) return { kind: 'plane', p: o.plane.point, n: o.plane.normal };
    const first = ['x', 'y'].some((a) => M().state.grids[a].some((g) => g.label === o.grid)), line = first ? null : straightLines(M().state).find((l) => l.grid && l.say === o.grid && (!o.axis || l.axis === o.axis)), own = first || line ? null : (M().state.workPlanes || []).find((p) => p.name === o.grid);
    if (line || own) return { kind: 'grid', key: line ? line.key : own.id };
    return { kind: 'grid', axis: o.axis || (M().state.grids.x.some((g) => g.label === o.grid) ? 'x' : 'y'), label: o.grid };
  };
  // ---- welds put in by hand (hand-welds.js) ----
  const PAIR = { description: 'The two parts, by id.', type: 'array', items: { type: 'string', maxLength: 80 }, minItems: 2, maxItems: 2 };
  const WELD = {
    type: { description: 'fillet, cjp (full penetration), pjp (partial), plug (a slot weld when len is given) or flare (flare-bevel).', type: 'string', enum: HAND_TYPES },
    size: { description: 'A fillet\'s leg, a plug\'s diameter or a slot\'s width, mm. Left out: to be decided.', type: 'number', minimum: 0, maximum: 300 }, sizeFar: { description: 'The far side\'s leg when it is another, mm.', type: 'number', minimum: 0, maximum: 300 },
    sides: { description: 'near (default), far, both or stagger.', type: 'string', enum: HAND_SIDES }, len: { description: 'Length of each weld, mm; with pitch. Of a plug: the slot\'s length.', type: 'number', minimum: 1, maximum: 100000 }, pitch: { description: 'Center to center, mm.', type: 'number', minimum: 1, maximum: 100000 },
    field: { description: 'true: made on site.', type: 'boolean' }, allRound: { description: 'true: all around.', type: 'boolean' },
    groove: { description: 'Of a groove: angle (degrees), root, depth and throat (mm), bar (backing bar), double.', ...obj({ angle: { type: 'number' }, root: { type: 'number' }, depth: { type: 'number' }, throat: { type: 'number' }, bar: { type: 'boolean' }, double: { type: 'boolean' } }) },
    tail: { description: 'Words in the symbol\'s tail.', type: 'string', maxLength: 60 },
  };
  const placesOf = (ids) => {
    const b = app.built(), [p, q] = ids.map((id) => {
      const part = b.byId.get(id), own = part ? [] : b.parts.filter((x) => x.conn === id.split('.')[0]).map((x) => x.id);
      if (!part) throw new Error('No part "' + id + '".' + (own.length ? ' That connection has ' + own.slice(0, 20).join(', ') + '.' : ''));
      return part;
    });
    if (p === q) throw new Error('Name two different parts.');
    return seams(p, q, { memberOf: (id) => M().state.members.find((m) => m.id === id) || null });
  };
  /** What a weld came to, and what is wrong with it. */
  const madeWeld = (id) => {
    const b = app.built(), w = b.welds.find((x) => x.hand === id), { id: _i, on, at: _a, ...said } = M().state.welds.find((x) => x.id === id);
    return { id, parts: on, ...structuredClone(said), made: !!w, length: w ? r1(w.length) : 0, problems: b.problems.filter((p) => p.ref === id).map((p) => ({ text: p.text, hard: !!p.hard })) };
  };
  const byMark = (mark) => {
    const p = app.marks().parts.find((x) => x.mark.toLowerCase() === String(mark).toLowerCase());
    if (!p) throw new Error('No part mark "' + mark + '".');
    return p.ids.map((id) => (M().state.members.some((m) => m.id === id) ? { kind: 'member', id } : null)).filter(Boolean);
  };
  return [
    {
      name: 'app_info', group: 'read', title: 'About this window',
      description: 'DetailCraft\'s window: the model open (name, unsaved changes), how many members, connections, footings, stairs, parts, marks and bolts it has, its steel weight, how many problems, and what the person is in the middle of.',
      run: () => ({ app: 'detailcraft', title: 'DetailCraft', busy: app.busy?.() || null, ...modelSummary(M(), app.built(), app.marks()) }),
    },
    {
      name: 'model_describe', group: 'read', untrusted: true, title: 'Describe the model',
      description: 'The open DetailCraft model in millimetres: grids (numbered lines at x, lettered at y; further turned or radial grids and named work planes when there are any), levels (z), phases, members by type and profile, connections by type, footings and stairs.',
      run: () => describeModel(M()),
    },
    {
      name: 'parts_list', group: 'read', untrusted: true, title: 'List part marks',
      description: 'The bill of materials by part mark: type, profile, material, cut length (mm), count, weight each and in all (kg, gross; netEachKg and netKg with holes, copes and end cuts taken off), phase, assembly marks and the part ids. Filters: type, profile, mark, phase.',
      inputSchema: obj({ type: { description: 'Only parts of this type.', type: 'string', enum: ['beam', 'column', 'brace', 'plate', 'stringer', 'angle'] }, profile: { description: 'Only parts with this profile.', type: 'string', maxLength: 255 }, mark: { description: 'Only the part with this mark.', type: 'string', maxLength: 255 }, phase: { description: 'Only parts of this phase number.', type: 'integer', minimum: 1 },
        offset: { description: 'How many results to skip, for paging (default 0).', type: 'integer', minimum: 0 }, limit: { description: 'Most results to return in one call (use offset for the next page).', type: 'integer', minimum: 1, maximum: LIMIT } }),
      run: (a) => partsRows(app.built(), app.marks(), a),
    },
    {
      name: 'problems_list', group: 'read', untrusted: true, title: 'List problems',
      description: 'What the Problems tab lists: connections that cannot be built or need a look, holes off their parts, footings without room for their bars, stair checks. Each with the member, connection, footing or stair it is about.',
      run: () => ({ problems: app.built().problems.map((p) => ({ text: p.text, hard: !!p.hard, about: p.ref ? { kind: /^m/.test(p.ref) ? 'member' : /^j/.test(p.ref) ? 'conn' : /^f/.test(p.ref) ? 'footing' : /^s/.test(p.ref) ? 'stair' : 'other', id: p.ref } : null })) }),
    },
    {
      name: 'clash_check', group: 'read', title: 'Check clashes',
      description: 'The clash check: steel parts and footings that reach into each other by more than the tolerance (mm), the parts of one connection too where they do not fit (cause joint), and bolts in steel they have no hole in or whose head or nut is in the steel. groups has them assembly against assembly with the cause and, where a copy of the model showed that it works, what would clear them (cut a member back, move a crossing brace, add a connection); nothing is changed. Optionally only some phases.',
      inputSchema: obj({ tolerance: { description: 'Overlap smaller than this (millimeters) is not a clash.', type: 'number', minimum: 0, maximum: 50 }, phases: { description: 'Only check parts of these phase numbers.', type: 'array', items: { type: 'integer', minimum: 1 }, maxItems: 999 } }),
      run: (a) => {
        const o = { tol: a.tolerance ?? 1, phases: a.phases ? new Set(a.phases) : null }, r = clashCheck(M().state, app.built(), o), mk = app.marks();
        r.clashes = [...r.clashes, ...boltClashes(M().state, app.built(), o)];
        const groups = reviewClashes(M().state, app.built(), mk, r.clashes, o);
        return { checked: r.checked, clashes: r.clashes.slice(0, LIMIT).map((c) => ({ a: { ...c.a, part: mk.partMark.get(c.aPart) || c.aPart }, b: { ...c.b, part: mk.partMark.get(c.bPart) || c.bPart }, depth: c.depth, at: c.at, kind: c.kind })), total: r.clashes.length,
          groups: groups.slice(0, 40).map((g) => ({ assemblies: g.marks, places: g.places.length, cause: g.cause, depth: g.depth, parts: g.parts, at: g.at, fix: fixOf(groups, g.places[0]) })), groupsTotal: groups.length };
      },
    },
    {
      name: 'footing_congestion', group: 'read', title: 'Rebar congestion',
      description: 'How tight the rebar leaves each footing: the narrowest opening for concrete to get down through the mat and the starters, against the clear spacing the bars ask for (ACI 318-19 25.2.1). Optionally with the largest aggregate and the vibrator head. Returns one row per footing; a ratio over 1 is tighter than asked.',
      inputSchema: obj({ aggregate: { description: 'Largest aggregate in millimetres (0 = not known).', type: 'number', minimum: 0, maximum: 100 }, vibrator: { description: 'Vibrator head diameter in millimetres (0 = not known).', type: 'number', minimum: 0, maximum: 200 } }),
      run: (a) => ({ footings: M().state.footings.slice(0, LIMIT).map((f) => { const m = congestion(f, a); return { id: f.id, mark: app.marks().footingMark?.get(f.id) || null, needMm: Math.round(m.need * 10) / 10, tightestMm: Math.round(m.worst.opening * 10) / 10, ratio: Math.round(m.worst.ratio * 100) / 100, atMm: [Math.round(m.worst.x), Math.round(m.worst.y)], tightShare: Math.round(tightShare(m) * 100) / 100 }; }) }),
    },
    {
      name: 'footing_check', group: 'read', title: 'Check a footing',
      description: 'Foundation checks for the footings that have column loads (typed or taken from the Analysis tab): bearing, sliding and overturning from service loads; flexure, one-way shear, punching, development and minimum steel from factored loads (ACI 318-19). Where the text of a footing\'s concrete says no strength and none was given in the Foundation tab, what goes by it is not checked: status note, vars.why fc. Returns each check with its clause, demand, capacity and status. A check for an engineer to review, not a sign-off.',
      inputSchema: obj({ footing: { description: 'Only this footing id (from model_describe).', type: 'string', maxLength: 40 } }),
      run: (a) => {
        const st = M().state, fd = st.foundation, out = [];
        for (const f of st.footings) {
          if (a.footing && f.id !== a.footing) continue;
          const loads = fd?.loads?.[f.id];
          if (!loads?.length) continue;
          const r = checkFooting(f, loads, { ...SOIL_DEFAULTS, ...(fd.soil || {}) });
          const n = fromNow(st, f.id, M().version);
          out.push({ id: f.id, mark: app.marks().footingMark?.get(f.id) || null, ...(n ? { loadsFrom: { service: n.service?.n || null, strength: n.strength?.n || null, analysisChangedSince: n.old, changedByHand: n.typed, footingMoved: n.moved, sizeOrSoilChanged: n.sized } } : {}), checks: r.checks.map((c) => ({ id: c.id, clause: c.clause, status: c.status, demand: Number.isFinite(c.demand) ? Math.round(c.demand * 100) / 100 : null, capacity: Math.round(c.capacity * 100) / 100, unit: c.unit, ratio: Number.isFinite(c.ratio) ? Math.round(c.ratio * 1000) / 1000 : null, vars: c.vars })) });
        }
        if (!out.length) throw new Error('No footing has column loads yet: type them in the Foundation tab or take them from the Analysis.');
        return { footings: out };
      },
    },
    {
      name: 'pile_group_check', group: 'read', title: 'Check a pile group',
      description: 'Pile reactions of a rigid cap by the elastic method, R = P/n plus the moment shares, for piles at the given points (mm), and whether the biggest compression and any tension stay within the capacities you give. Returns each pile\'s reaction in kN (positive is compression).',
      inputSchema: obj({ piles: { description: 'Pile positions in the cap\'s plan, millimetres.', type: 'array', minItems: 1, maxItems: 500, items: obj({ x: { description: 'x in millimetres.', type: 'number', minimum: -1e6, maximum: 1e6 }, y: { description: 'y in millimetres.', type: 'number', minimum: -1e6, maximum: 1e6 } }, ['x', 'y']) },
        P: { description: 'Vertical load on the cap in kN, down.', type: 'number', minimum: -1e7, maximum: 1e7 }, Mx: { description: 'Moment about x in kN·m.', type: 'number', minimum: -1e8, maximum: 1e8 }, My: { description: 'Moment about y in kN·m.', type: 'number', minimum: -1e8, maximum: 1e8 },
        compression: { description: 'What one pile may carry in compression, kN (the pile design\'s, not this tool\'s).', type: 'number', minimum: 0, maximum: 1e7 }, tension: { description: 'What one pile may carry in tension, kN (0 = none).', type: 'number', minimum: 0, maximum: 1e7 } }, ['piles', 'P']),
      run: (a) => { const g = pileGroup(a.piles, { P: a.P, Mx: a.Mx || 0, My: a.My || 0 }, { compression: a.compression, tension: a.tension }); return { reactionsKN: g.reactions.map((v) => Math.round(v * 100) / 100), checks: g.checks, equilibrium: g.equilibrium }; },
    },
    {
      name: 'retaining_wall_check', group: 'read', title: 'Check a retaining wall',
      description: 'Overturning, sliding and base pressure of a cantilever retaining wall on level backfill with Rankine active pressure, per meter of wall. The surcharge pushes, but its weight over the heel is not counted as holding the wall. Passive pressure in front is left out. Returns the factors of safety and the base pressure; the soil values are yours.',
      inputSchema: obj({ H: { description: 'Retained height of soil above the base, millimeters.', type: 'number', minimum: 500, maximum: 20000 }, baseThickness: { description: 'Base slab thickness, millimetres.', type: 'number', minimum: 150, maximum: 3000 }, stem: { description: 'Stem thickness, millimetres.', type: 'number', minimum: 150, maximum: 3000 }, toe: { description: 'Toe length in front of the stem, millimetres.', type: 'number', minimum: 0, maximum: 10000 }, heel: { description: 'Heel length behind the stem, millimeters.', type: 'number', minimum: 0, maximum: 20000 },
        gamma: { description: 'Soil unit weight, kN per cubic meter.', type: 'number', minimum: 5, maximum: 30 }, phi: { description: 'Soil friction angle, degrees.', type: 'number', minimum: 0, maximum: 50 }, surcharge: { description: 'Surcharge on the backfill, kPa.', type: 'number', minimum: 0, maximum: 500 }, qa: { description: 'Allowable bearing pressure, kPa (0 = not entered).', type: 'number', minimum: 0, maximum: 100000 }, mu: { description: 'Base friction coefficient (0 = not entered).', type: 'number', minimum: 0, maximum: 2 } }, ['H', 'baseThickness', 'stem', 'toe', 'heel']),
      run: (a) => { const w = retainingWall({ H: a.H, hb: a.baseThickness, t: a.stem, toe: a.toe, heel: a.heel }, { gamma: a.gamma, phi: a.phi, surcharge: a.surcharge, qa: a.qa, mu: a.mu }); return { Ka: Math.round(w.Ka * 1e4) / 1e4, PaKNperM: Math.round(w.Pa * 100) / 100, weightKNperM: Math.round(w.W * 100) / 100, eccentricityM: Math.round(w.e * 1000) / 1000, baseQmaxKPa: w.field.ok ? Math.round(w.field.qmax * 10) / 10 : null, checks: w.checks }; },
    },
    {
      name: 'framing_panels', group: 'read', untrusted: true, title: 'List framing panels',
      description: 'The timber and light-gauge steel framing panels in the model (Framing tab): each panel\'s spec, its piece count and its cut list by mark (size, length in millimeters, count), and the issues that stop it being framed. Returns none until panels are added with framing_panel_add.',
      run: () => ({ panels: (M().state.framing?.panels || []).map((p) => { const pn = panelOf(p); return { id: p.id, name: p.name, kind: p.kind, material: p.material, spec: p, summary: pn.summary, cutList: framingCutList(pn).map((r) => ({ mark: r.mark, piece: r.kind, size: r.size, lengthMm: r.length, count: r.count })), issues: pn.issues.map((i) => i.code) }; }) }),
    },
    {
      name: 'framing_panel_add', group: 'edit', title: 'Add a framing panel',
      description: 'Adds a wall, floor or roof framing panel in timber or light-gauge steel (millimeters) with the Framing tab\'s defaults for what you leave out. Walls take openings (x from the left, width, rough-opening top and bottom measured from the subfloor). Returns the panel as kept, its piece count and any issue. The sizes are yours: nothing here checks them against a code.',
      inputSchema: obj({ kind: { description: 'wall, floor or roof.', type: 'string', enum: ['wall', 'floor', 'roof'] }, name: { description: 'A name for the panel.', type: 'string', maxLength: 60 }, material: { description: 'timber or lgs (light-gauge steel).', type: 'string', enum: ['timber', 'lgs'] }, size: { description: 'Member size such as 2x4 or C92-1.2.', type: 'string', maxLength: 20 },
        length: { description: 'Wall or roof length in millimetres.', type: 'number', minimum: 300, maximum: 30000 }, height: { description: 'Wall height in millimetres.', type: 'number', minimum: 600, maximum: 8000 }, width: { description: 'Floor width in millimetres.', type: 'number', minimum: 300, maximum: 30000 }, span: { description: 'Floor span in millimetres.', type: 'number', minimum: 600, maximum: 12000 },
        run: { description: 'Roof run (half the span) in millimetres.', type: 'number', minimum: 600, maximum: 12000 }, rise: { description: 'Roof rise in millimetres.', type: 'number', minimum: 100, maximum: 12000 }, spacing: { description: 'Stud, joist or rafter spacing in millimetres.', type: 'number', minimum: 200, maximum: 1200 },
        openings: { description: 'Wall openings.', type: 'array', maxItems: 40, items: obj({ x: { description: 'Left edge from the wall\'s left end, millimeters.', type: 'number', minimum: 0, maximum: 30000 }, width: { description: 'Opening width in millimetres.', type: 'number', minimum: 200, maximum: 10000 }, height: { description: 'Rough-opening top from the subfloor, millimeters.', type: 'number', minimum: 200, maximum: 6000 }, sill: { description: 'Rough-opening bottom from the subfloor, millimeters (0 for a door).', type: 'number', minimum: 0, maximum: 6000 } }, ['x', 'width', 'height']) } }, ['kind']),
      preview: (a) => { const spec = cleanPanelSpec({ ...a, id: 'preview' }); const pn = panelOf(spec); return { wouldAdd: spec, summary: pn.summary, issues: pn.issues.map((i) => i.code) }; },
      run: (a) => {
        const spec = cleanPanelSpec({ ...a, id: newPanelId(M().state, a.kind) });
        const pn = panelOf(spec);
        step('add framing panel', (tx) => { tx.s.framing = { panels: [...(tx.s.framing?.panels || []), spec] }; });
        return { panel: spec, summary: pn.summary, issues: pn.issues.map((i) => i.code) };
      },
    },
    {
      name: 'constructability_check', group: 'read', title: 'Check constructability',
      description: 'The constructability rules of the Problems panel: bolts a socket wrench cannot reach, bolts too close for the socket, fillet welds outside the AISC 360-16 size limits, all-round fillet welds a torch cannot reach, hollow sections that collect water or need a vent, and beams that are too long or too tight to be brought in between their supports. Returns each problem with the connection or member it is about. The socket size is a typical impact socket and can be changed.',
      inputSchema: obj({ socketLength: { description: 'Room a socket and wrench need along the bolt, millimeters (default 60).', type: 'number', minimum: 10, maximum: 500 }, socketWall: { description: 'Socket wall around the nut\'s corners, millimeters (default 4).', type: 'number', minimum: 0, maximum: 20 },
        rules: { description: 'Only these rules: access, bolts, weld, weldaccess, water, swing.', type: 'array', maxItems: 6, items: { description: 'A rule name.', type: 'string', enum: ['access', 'bolts', 'weld', 'weldaccess', 'water', 'swing'] } },
        torchRadius: { description: 'Radius of the welding torch\'s nozzle path for the weld access rule, millimeters (default 10).', type: 'number', minimum: 2, maximum: 50 }, torchReach: { description: 'How far past the nozzle\'s start the path runs, millimeters (default 30).', type: 'number', minimum: 2, maximum: 200 } }),
      run: (a) => ({ problems: constructability(M().state, app.built(), { ...a, marks: app.marks() }).slice(0, LIMIT).map((p) => ({ code: p.code, severity: p.severity, about: p.about, ...p.msg.vars })) }),
    },
    {
      name: 'frame_break', group: 'read', title: 'What breaks first',
      description: 'Finds what gives way first in the analyzed frame: the strength combination that governs, the weakest member, how far the loads can grow before the first member reaches its limit, and the weakest end plate or shear tab where its bolts\' shear strength is known (AISC 360-16 J3.6). Needs a design code and strength combinations in the Analysis tab; runs the analysis if needed. Findings come worst first. notChecked counts the connections and members that nothing was found about; membersLeftOut are those the person left out of the analysis: they are not in it. Changes nothing.',
      inputSchema: obj({}),
      run: async () => {
        const an = app.analysis ? app.analysis() : null;
        if (!an || !an.runBreak) throw new ToolError('unsupported', 'Break it is not available in this window.', { next: ['Open the Analysis tab in DetailCraft.'] });
        const r = await an.runBreak();
        if (!r || r.ok === false) throw new ToolError('invalid_argument', 'Break it could not run: ' + String((r && r.error) || 'no result') + '.', { next: ['Choose a design code and make the strength combinations in the Analysis tab (Design checks), then try again.'] });
        const f = r.findings.slice(0, LIMIT), open = r.unchecked || [], left = (an.result?.frame?.left?.members || []).map((id) => { const m = M().state.members.find((q) => q.id === id); return m?.name || id; });
        return { first: f[0] ? { kind: f[0].kind, subject: f[0].subject.label || f[0].subject.id, util: r1(f[0].util), factor: r1(f[0].factor) } : null,
          findings: f.map((x) => ({ kind: x.kind, subject: x.subject.label || x.subject.id, util: x.util === null || x.util === undefined ? null : Math.round(x.util * 1000) / 1000, factor: x.factor === null || x.factor === undefined ? null : Math.round(x.factor * 100) / 100, failing: !!x.failing, clause: x.clause || null })),
          combo: r.combo ? { name: r.combo.name, util: Math.round(r.combo.util * 1000) / 1000, member: r.combo.part || r.combo.member } : null,
          reserve: r.reserve ? { factor: r.reserve.factor === null ? null : Math.round(r.reserve.factor * 100) / 100, bounded: r.reserve.bounded !== false } : null, notChecked: r.notChecked.length + open.length + left.length,
          ...(open.length ? { membersNotChecked: open.slice(0, LIMIT).map((q) => q.ref || q.id) } : {}), ...(left.length ? { membersLeftOut: left.slice(0, LIMIT) } : {}) };
      },
    },
    {
      name: 'selection_get', group: 'read', title: 'What is selected',
      description: 'What the person has selected in DetailCraft, each described (member: type, profile, mark, ends; connection: type and members; footing; stair).',
      run: () => ({ selected: app.selected().slice(0, LIMIT).filter(refOk).map(describeRef) }),
    },
    {
      name: 'selection_set', group: 'edit', dryRun: true, title: 'Select',
      description: 'Select members, connections, footings or stairs to show them to the person: by refs ({kind, id}) or by part marks (every member with that mark). Changes nothing in the model.',
      inputSchema: obj({ refs: { description: 'Things to select as {kind, id} (member, conn, footing, stair).', type: 'array', items: REF, maxItems: 100000 }, marks: { description: 'Part marks: every member with that mark is selected.', type: 'array', items: { type: 'string', maxLength: 255 }, maxItems: 1000 }, mode: { description: 'replace (default) selects only these; add keeps the current selection too; remove deselects these.', type: 'string', enum: ['replace', 'add', 'remove'] } }),
      run: (a, ctx) => {
        let refs = [];
        if (a.refs) { const bad = a.refs.filter((r) => !refOk(r)); if (bad.length) throw new Error('Unknown: ' + bad.slice(0, 10).map((r) => r.kind + ' ' + r.id).join(', ') + '. Nothing selected.'); refs = a.refs; }
        if (a.marks) for (const mk of a.marks) refs.push(...byMark(mk));
        if (!a.refs && !a.marks) throw new Error('Say what to select: refs or marks.');
        const key = (r) => r.kind + ':' + r.id, cur = app.selected();
        const next = a.mode === 'add' ? [...cur, ...refs] : a.mode === 'remove' ? cur.filter((r) => !refs.some((q) => key(q) === key(r))) : refs;
        return { selected: ctx.preview ? next.length : app.select(next) };
      },
    },
    {
      name: 'member_add', group: 'edit', rollbackPreview: true, title: 'Add a member',
      description: 'Add a beam, column, brace or plate between two points (mm). Profile by name (catalog, e.g. W16x26, IPE300, HSS4x4x1/4, or PL20x200 for a plate); position top|middle|bottom puts the reference line on the top of steel, the middle or the bottom; rotation in degrees about its axis. One undo step.',
      inputSchema: obj({ type: { description: 'beam, column, brace or plate.', type: 'string', enum: ['beam', 'column', 'brace', 'plate'] }, start: { ...PT, description: 'Start point [x, y, z] in millimetres.' }, end: { ...PT, description: 'End point [x, y, z] in millimetres.' }, profile: { description: 'Profile by name from the catalog (W16x26, IPE300, HSS4x4x1/4, PL20x200 for a plate).', type: 'string', maxLength: 255 }, material: { description: 'Material name (default: the model\'s).', type: 'string', maxLength: 255 },
        position: { description: 'Where the line sits on the profile: top, middle or bottom.', type: 'string', enum: ['top', 'middle', 'bottom'] }, rotation: { description: 'Rotation about its own axis in degrees.', type: 'number' }, name: { description: 'Name for the member.', type: 'string', maxLength: 40 }, phase: { description: 'Phase number for erection (from 1).', type: 'integer', minimum: 1 }, camber: CAMBER, studs: { ...STUDS, description: 'Beams only: shear studs on the top flange.' } }, ['type', 'start', 'end']),
      run: ({ camber, studs, ...a }) => {
        if ((camber || studs) && a.type !== 'beam') throw new Error('Camber and shear studs are for beams.');
        const id = step('add ' + a.type, (tx) => { const m = tx.addMember({ ...a }); if (camber || studs) tx.updateMember(m, { ...(camber ? { camber } : {}), ...(studs && !studs.in_ribs ? { studs: studsOn(null, studs) } : {}) }); if (studs?.in_ribs) inRibs(tx, m, studs); return m; });
        return { id, mark: app.marks().partMark.get(id) || null };
      },
    },
    {
      name: 'connection_add', group: 'edit', rollbackPreview: true, title: 'Add connections',
      description: 'Connect where the given members meet, as the Connect buttons do: endplate, sheartab or clipangle (at every free end of the beams that meets a column or the web of another beam; at an angle in plan up to 45 degrees clip angles are made of bent plates; tube columns take shear tabs, clip angles, tees, and end plates with bolts through a square tube), purlin (a cleat wherever a tube or channel among the members, or over them, rests on a beam), baseplate (under each column), splice (where the pieces meet another of their profile end to end, or two sizes when both are given; bolted plates, a weld on site or end plates: setting spWay), gusset (at every brace end on a column or beam; tube braces given with one plate are bolted to that plate), miter (where two of the I-shaped members meet end to end at an angle). Default parameters; one undo step. Returns the new connection ids and any problems they report.',
      inputSchema: obj({ type: { description: 'endplate, sheartab, clipangle, moment (flange plates and a web plate), purlin, baseplate, splice, gusset or mitre.' + offeredKinds().map((k) => ' ' + k.type + ': ' + k.offer.help).join(''), type: 'string', enum: ['endplate', 'sheartab', 'clipangle', 'moment', 'purlin', 'baseplate', 'splice', 'gusset', 'mitre', ...offeredKinds().map((k) => k.type)] }, members: { description: 'Member ids (or marks) to connect where they meet.', type: 'array', items: { type: 'string', maxLength: 255 }, minItems: 1, maxItems: 1000 } }, ['type', 'members']),
      run: (a) => {
        const s = M().state;
        const bad = a.members.filter((id) => !s.members.some((m) => m.id === id));
        if (bad.length) throw new Error('Unknown members: ' + bad.slice(0, 10).join(', ') + '.');
        const todo = kindOfType(a.type).free(s, a.members);
        if (!todo.length) { const why = (kindOfType(a.type).why?.(s, a.members) || []).slice(0, 10).map((q) => q.id + ': ' + q.text); throw new Error('Nowhere to add a ' + a.type + ' on those members (' + (why.join(' ') || 'no free joint of that kind') + ').'); }
        const ids = step('add ' + a.type + (todo.length > 1 ? 's' : ''), (tx) => todo.map((c) => tx.addConnection(newOne(tx.s, c))));
        const probs = app.built().problems.filter((p) => ids.includes(p.ref)).map((p) => ({ connection: p.ref, text: p.text, hard: !!p.hard }));
        return { added: ids, problems: probs };
      },
    },
    {
      name: 'erection_describe', group: 'read', untrusted: true, title: 'Describe the erection plan',
      description: 'The erection plan for the cranes the person entered (Erection tab): each lift in order with part mark, weight (kg, gross), radius (m), share of the crane chart, status and minute, and the total time. Returns no lifts until a crane with a load chart is entered; erection_crane_set adds one.',
      inputSchema: obj({ limit: { description: 'Most lifts to return in one call.', type: 'integer', minimum: 1, maximum: LIMIT } }),
      outputSchema: { type: 'object', properties: { cranes: { type: 'array' }, summary: { type: 'object' }, notALiftPlan: { type: 'boolean' }, lifts: { type: 'array' } } },
      run: (a) => {
        const s = M().state.erection || emptySetup();
        const pl = erectionPlan(M().state, app.built(), app.marks(), s);
        return { cranes: pl.cranes.map((c) => ({ id: c.id, name: c.name, at: c.at, chartRows: c.chart.length })), summary: pl.summary, notALiftPlan: true,
          lifts: pl.picks.slice(0, a.limit || LIMIT).map((p) => ({ n: p.n, mark: p.mark, type: p.type, phase: p.phase, crane: p.crane, kg: Math.round(p.weight), radiusM: Math.round(p.radius * 10) / 10, chartKg: Math.round(p.capacity), share: Number.isFinite(p.util) ? Math.round(p.util * 100) / 100 : null, status: p.status, startMin: Math.round(p.start * 10) / 10 })) };
      },
    },
    {
      name: 'erection_crane_set', group: 'edit', title: 'Set a crane and its chart',
      description: 'Adds a crane, or changes the one with the same id: where it stands (millimeters), its highest hook and its load chart as rows of radius (meters) and capacity (kg). Returns the crane as kept. Use erection_describe afterwards to see every lift against the chart.',
      inputSchema: obj({ id: { description: 'The crane\'s id, such as c1; a new id adds a crane.', type: 'string', minLength: 1, maxLength: 40 }, name: { description: 'A name for the crane.', type: 'string', maxLength: 80 }, x: { description: 'Slew centre X in millimetres.', type: 'number', minimum: -1e7, maximum: 1e7 }, y: { description: 'Slew centre Y in millimetres.', type: 'number', minimum: -1e7, maximum: 1e7 },
        hookHeight: { description: 'The highest the hook goes, millimeters (0 = no limit).', type: 'number', minimum: 0, maximum: 500000 },
        chart: { description: 'The load chart: capacity in kg that holds out to each radius in meters.', type: 'array', minItems: 1, maxItems: 200, items: obj({ radius: { description: 'Radius in metres.', type: 'number', minimum: 0.1, maximum: 500 }, kg: { description: 'Capacity in kilograms at that radius.', type: 'number', minimum: 0, maximum: 5000000 } }, ['radius', 'kg']) } }, ['id', 'chart']),
      preview: (a) => ({ wouldSet: cleanCrane({ id: a.id, name: a.name, at: [a.x ?? 0, a.y ?? 0], hookHeight: a.hookHeight, chart: a.chart }) }),
      run: (a) => {
        let kept = null;
        step('Set crane ' + a.id, (tx) => {
          const cur = JSON.parse(JSON.stringify(tx.s.erection || emptySetup()));
          const old = cur.cranes.find((c) => c.id === a.id);
          const next = cleanCrane({ ...(old || {}), id: a.id, name: a.name ?? old?.name, at: [a.x ?? old?.at[0] ?? 0, a.y ?? old?.at[1] ?? 0], hookHeight: a.hookHeight ?? old?.hookHeight, chart: a.chart });
          if (old) cur.cranes[cur.cranes.indexOf(old)] = next; else cur.cranes.push(next);
          tx.s.erection = cleanSetup(cur);
          kept = next;
        });
        return { crane: kept };
      },
    },
    {
      name: 'connection_autopilot', group: 'edit', title: 'Connect every open joint',
      description: 'Adds a connection at every joint that has none: base plates under columns, cap plates where a beam runs over a column, shear tabs (or end plates for the moment beams you list) at beam ends on columns and girders, splices and gussets. Sizes come from the shapes and, if given, the end shear; they are starting values, not a connection design. Returns what was added, the joints left for the person with the reason, and the connections whose bolts no longer fit their beam (tight). Not in a project that has rules of its own for its connections (connection_rules): there use connection_rules_apply.',
      inputSchema: obj({ moment: { description: 'Ids of beams whose ends are moment connections (end plates).', type: 'array', items: { type: 'string', maxLength: 40 }, maxItems: 500 },
        uniformKNm: { description: 'A uniform load on every beam in kilonewtons per metre: end shear = w times length over two.', type: 'number', minimum: 0, maximum: 100000 },
        reactionKN: { description: 'One end shear for every beam in kilonewtons.', type: 'number', minimum: 0, maximum: 1000000 },
        grade: { description: 'Bolt grade.', type: 'string', enum: ['A325', 'A490'] }, mitres: { description: 'true also adds miters where members meet end to end at an angle (default false).', type: 'boolean' } }),
      preview: (a) => { noRules(); const p = autopilotPropose(M().state, a); return { wouldAdd: p.counts, ...autopilotRest(p) }; },
      run: (a) => {
        noRules(); const p = autopilotPropose(M().state, a);
        if (!p.items.length) throw new Error('No open joint to connect' + (p.left.length ? ' (' + p.left.length + ' left for the person: see problems_list)' : '') + '.');
        const ids = step('connection autopilot', (tx) => autopilotApply(tx, p));
        return { added: ids, counts: p.counts, ...autopilotRest(p), startingValues: true };
      },
    },
    ...ruleTools({ M, app, step, known, obj }),
    {
      name: 'undo', group: 'edit', title: 'Undo',
      description: 'Undo the assistant\'s last steps (labeled "Assistant: …"); steps the person made are only undone with any: true.',
      inputSchema: obj({ steps: { description: 'How many steps to undo (default 1).', type: 'integer', minimum: 1, maximum: 50 }, any: { description: 'true also undoes steps the person made, not only the assistant\'s (default false).', type: 'boolean' } }),
      preview: (a) => ({ wouldUndo: peekUndo(M().undoStack, a.steps || 1, a.any) }),
      run: (a) => {
        const m = M(), undone = [];
        for (let i = 0; i < (a.steps || 1); i++) {
          const top = m.undoStack[m.undoStack.length - 1];
          if (!top) break;
          if (!a.any && !String(top.label).startsWith('Assistant: ')) { if (!undone.length) throw new Error('The last step is the person\'s ("' + top.label + '"): pass any: true to undo it.'); break; }
          undone.push(m.undo());
        }
        return { undone };
      },
    },
    {
      name: 'model_save', group: 'save', title: 'Save the model',
      description: 'DetailCraft\'s own Save: the model as .detailcraft (desktop: in place; browser: downloaded). With a path (Studio) it is Save as: written there, and later saves go there too. In Studio a model with no file yet needs a path.',
      inputSchema: obj({ path: { type: 'string', minLength: 1, maxLength: 4096, description: 'Studio: a .detailcraft file inside the folders the person allowed (Settings › Assistants › Folders).' }, overwrite: { description: 'true replaces an existing file at the path (default false: an existing file is never overwritten).', type: 'boolean', default: false } }),
      run: async (a) => {
        const F = getHost({ app: 'detailcraft' }).control.files;
        if (a.path) {
          if (!F.available) throw new Error('File paths work only in CadCraft Studio (the desktop app).');
          if (!/\.detailcraft$/i.test(a.path)) throw new ToolError('invalid_argument', 'A DetailCraft model is a .detailcraft file.', { next: ['Give a path ending in .detailcraft.'] });
          const r = await F.into(a.path, () => app.save(), { overwrite: a.overwrite });
          if (!r.written.length) throw new ToolError('failed', r.errors[0] || 'Nothing was written to ' + a.path + '.', { next: ['If the file exists, call model_save again with overwrite true.', 'Check the path is inside the allowed folders.'] });
          return { saved: true, path: r.written[0], unsaved: M().dirty };
        }
        if (F.available && app.hasFile && !app.hasFile()) throw new ToolError('invalid_argument', 'The model has no file yet, so there is nowhere to save it.', { next: ['Call model_save with a path ending in .detailcraft inside the allowed folders.'] });
        if ((await app.save()) === false) throw new ToolError('failed', 'The model was not saved.', { next: ['Call model_save with a path.'] });
        return { saved: M().state.name, unsaved: M().dirty };
      },
    },
    {
      name: 'model_export', group: 'export', title: 'Export',
      description: 'One of DetailCraft\'s own exports: ifc (IFC4, a .ifc file), nc (DSTV NC files, a .zip), bom (CSV), bending (bending schedule CSV), kiss (KISS file), cutlist (cut list CSV), lists (every list in one .xlsx workbook, a sheet each). With a path (Studio) the file is written there with no window, inside the folders the person allowed (Settings › Assistants › Folders). WITHOUT a path it downloads the way the Output buttons do, and in Studio that opens a Save As window and waits for a person: give a path in Studio.',
      inputSchema: obj({
        format: { description: 'ifc, nc, bom, bending, kiss, cutlist or lists.', type: 'string', enum: ['ifc', 'nc', 'bom', 'bending', 'kiss', 'cutlist', 'lists'] },
        path: { type: 'string', minLength: 1, maxLength: 4096, description: 'Studio: the file to write (.ifc for ifc, .zip for nc, .csv for bom, bending and cutlist, .xlsx for lists) inside the folders the person allowed; without it the export downloads (a Save As window in Studio).' },
        overwrite: { description: 'true replaces an existing file at the path (default false: an existing file is never overwritten).', type: 'boolean', default: false },
      }, ['format']),
      run: async (a) => {
        if (!a.path) { const was = app.downloads(); await app.exports[a.format](); return { exported: a.format, downloaded: app.downloads() > was }; }   // false: nothing to export, or the person closed the window
        const F = getHost({ app: 'detailcraft' }).control.files;
        if (!F.available) throw new Error('File paths work only in CadCraft Studio (the desktop app).');
        const EXT = { ifc: 'ifc', nc: 'zip', bom: 'csv', bending: 'csv', cutlist: 'csv', lists: 'xlsx' }[a.format];
        if (EXT && !new RegExp('\\.' + EXT + '$', 'i').test(a.path)) throw new ToolError('invalid_argument', 'A ' + a.format + ' export is a .' + EXT + ' file.', { next: ['Give a path ending in .' + EXT + '.'] });
        const r = await F.into(a.path, () => app.exports[a.format](), { overwrite: a.overwrite });
        if (!r.written.length) throw new ToolError('failed', r.errors[0] || 'Nothing was written to ' + a.path + '.', { next: ['If the file exists, call model_export again with overwrite true.', 'Check the path is inside the allowed folders.'] });
        return { exported: a.format, path: r.written[0], written: r.written };
      },
    },
    {
      name: 'usd_export', group: 'export', title: 'Export USD',
      description: 'The steel model as OpenUSD (parts and assemblies as prims, with marks, profiles and weights), .usda (default), .usdc or .usdz, as Output › USD writes it. With a path (Studio) it is written there, else it downloads.',
      inputSchema: obj({ format: { description: 'usda (text, default), usdc (binary) or usdz (packed with its textures).', type: 'string', enum: ['usda', 'usdc', 'usdz'] }, path: { type: 'string', minLength: 1, maxLength: 4096, description: 'Studio: a file inside the folders the person allowed (Settings › Assistants › Folders); without it the file downloads.' }, overwrite: { description: 'true replaces an existing file at the path (default false: an existing file is never overwritten).', type: 'boolean', default: false } }),
      run: async (a) => {
        const F = getHost({ app: 'detailcraft' }).control.files;
        const fmt = a.format || (a.path && /\.(usd[acz])$/i.exec(a.path)?.[1].toLowerCase()) || 'usda';
        if (a.path && !new RegExp('\\.' + fmt + '$', 'i').test(a.path)) throw new Error('A .' + fmt + ' file ends in .' + fmt + '.');
        const r = await app.usd(fmt);
        const bytes = typeof r.data === 'string' ? new TextEncoder().encode(r.data) : r.data;
        if (a.path) { if (!F.available) throw new Error('File paths work only in CadCraft Studio (the desktop app).'); return { format: fmt, bytes: bytes.length, report: r.report, path: await F.write(a.path, bytes, { overwrite: a.overwrite }) }; }
        const ok = await app.download(r.name + '.' + fmt, new Blob([bytes], { type: r.type }), r.type);
        return { format: fmt, bytes: bytes.length, report: r.report, downloaded: ok ? r.name + '.' + fmt : false };
      },
    },
    // Edits the Details panel and the Place commands already make, through the Model's own methods (the model checks the input).
    {
      name: 'connection_get', group: 'read', untrusted: true, title: 'Read a connection',
      description: 'One connection by id: its type, the members it joins and every parameter (millimeters, grades) as the Details panel shows them. Use these parameter names with connection_set.',
      inputSchema: obj({ id: { description: 'Connection id (j…).', type: 'string', maxLength: 80 } }, ['id']),
      run: (a) => {
        const c = M().state.connections.find((x) => x.id === a.id);
        if (!c) throw new Error('No connection "' + a.id + '".');
        return { ...describeRef({ kind: 'conn', id: a.id }), params: { ...DEFAULTS_OF[c.type], ...c.params }, ...(c.extra ? { extra: structuredClone(c.extra) } : {}), ...(c.design ? { design: structuredClone(c.design) } : {}) };
      },
    },
    {
      name: 'connection_set', group: 'edit', rollbackPreview: true, title: 'Change connection parameters',
      description: 'Changes parameters of one or more connections, as the Details panel does. params uses the names from connection_get; for a baseplate: tp, length (along the column depth), width, rodD, hole, grade, sx (rod spacing along the depth), sy (across), projection, embed, weld, plateGrade, grout, stiffeners (0, 2 or 4), stiffT, stiffH, lugD, lugT, lugW, washers (0/1), washerSize, washerT. A gusset on a tube also takes tube (0 = slotted over the gusset and welded, 1 = a plate in the tube, bolted to the gusset) and with it tubeT, tubeW (0 = worked out), tubeCols, tubeGauge, tubeEnd, tubeWeld (0 = not decided), tubeSide (0/1). A hatplate (a plate on a column with nothing over it) takes hpT, hpOver (overhang on every side), weld, hpAt (what the drawn end is: 0 = the plate\'s top face, 1 = the end of the steel), hpMode (0 = square to the column, 1 = as the column\'s end cut, 2 = given), with hpMode 2 hpUnit (0 = degrees, 1 = percent), hpSlope from level, hpTo (falls toward 0 = +X, 1 = +Y, 2 = -X, 3 = -Y, 4 = at hpDir degrees in plan) and hpBack (below the drawn end; under 0 above it), hpVent (hole in a tube\'s plate, 0 = none) at hpVentX, hpVentY from its middle, and bolt holes hpNx by hpNy at hpSx, hpSy with diameter hpHole; its size follows the column. Numbers are millimeters (0 to 10000; a plate thickness 1 to 500 and a plate width or depth 1 to 5000, or 0 where it means none or worked out). Names the connection does not have are reported and ignored. One undo step.',
      inputSchema: obj({
        ids: { description: 'Connection ids.', type: 'array', items: { type: 'string', maxLength: 80 }, minItems: 1, maxItems: 500 },
        params: { description: 'Parameter names and their new values.', type: 'object' },
        braces: { description: 'Only for connections of type bracing: settings of one brace, by the brace\'s member id. P is its force in kN, tension positive; the other names are those of params (brJoin, braceGap, brLap, bolts, pitch, braceEdge, braceWeld…). null goes back to the connection\'s own value.', type: 'object' },
      }, ['ids', 'params']),
      run: (a) => {
        const s = M().state;
        const bad = a.ids.filter((id) => !s.connections.some((c) => c.id === id));
        if (bad.length) throw new Error('Unknown connections: ' + bad.slice(0, 10).join(', ') + '.');
        const ignored = [...new Set(a.ids.flatMap((id) => Object.keys(a.params).filter((k) => { const c = s.connections.find((x) => x.id === id); return ![c.params, laterParams(c.type), DEFAULTS_OF[c.type] || {}].some((o) => Object.keys(renamedParams(c.type, { [k]: 1 })).every((n) => Object.hasOwn(o, n))); })))];
        const own = Object.entries(a.braces || {});
        for (const id of own.length ? a.ids : []) { const c = s.connections.find((x) => x.id === id), no = c.type !== 'bracing' ? 'Connection ' + id + ' is not of type bracing: it has no settings by brace.' : badOwn(c, a.braces); if (no) throw new Error(no); }
        step('change ' + a.ids.length + ' connection' + (a.ids.length > 1 ? 's' : ''), (tx) => { for (const id of a.ids) { tx.updateConnection(id, a.params); for (const [brace, set] of own) tx.setConnFields(id, { extra: withOwn(tx.s.connections.find((x) => x.id === id), brace, set) }); } });
        const st = M().state;
        const probs = app.built().problems.filter((p) => a.ids.includes(p.ref)).map((p) => ({ connection: p.ref, text: p.text, hard: !!p.hard }));
        return { changed: a.ids, ignored, params: Object.fromEntries(a.ids.map((id) => [id, { ...st.connections.find((c) => c.id === id).params }])), problems: probs };
      },
    },
    {
      name: 'connection_delete', group: 'edit', rollbackPreview: true, title: 'Delete connections',
      description: 'Deletes connections by id (the members stay). One undo step.',
      inputSchema: obj({ ids: { description: 'Connection ids.', type: 'array', items: { type: 'string', maxLength: 80 }, minItems: 1, maxItems: 1000 } }, ['ids']),
      run: (a) => {
        const s = M().state;
        const bad = a.ids.filter((id) => !s.connections.some((c) => c.id === id));
        if (bad.length) throw new Error('Unknown connections: ' + bad.slice(0, 10).join(', ') + '.');
        step('delete connections', (tx) => tx.removeConnections(a.ids));
        return { deleted: a.ids };
      },
    },
    {
      name: 'member_set', group: 'edit', rollbackPreview: true, title: 'Change a member',
      description: 'Changes one member: start and end points [x, y, z] (mm), profile (catalog name), material, rotation (degrees about its axis), position (top, middle, bottom), name, phase or the engineer\'s end forces; on a beam also its camber and its shear studs. Fields left out are kept, those of the studs too. One undo step.',
      inputSchema: obj({
        id: { description: 'Member id (m…).', type: 'string', maxLength: 80 },
        start: { type: 'array', items: { type: 'number' }, minItems: 3, maxItems: 3 },
        end: { type: 'array', items: { type: 'number' }, minItems: 3, maxItems: 3 },
        profile: { type: 'string', maxLength: 255 }, material: { type: 'string', maxLength: 255 },
        rotation: { type: 'number' }, position: { type: 'string', enum: ['top', 'middle', 'bottom'] },
        name: { type: 'string', maxLength: 40 }, phase: { type: 'integer', minimum: 1 },
        camber: CAMBER, studs: { ...STUDS, description: 'Beams only: shear studs on the top flange.' }, endForces: END_FORCES,
        applyRules: { description: 'With another profile, in a project that has rules for its connections: true makes the connections the rules made again, as they ask for the new profile (in the same undo step); false leaves them. Left out: as the project is set, and where it is set to ask they are left and told under outOfDate.', type: 'boolean' },
      }, ['id']),
      run: (a) => {
        const { id, applyRules, endForces, ...patch } = a, m = M().state.members.find((x) => x.id === id);
        if (!m) throw new Error('No member "' + id + '".');
        if ((patch.camber || patch.studs) && m.type !== 'beam') throw new Error('Camber and shear studs are for beams.');
        const ribs = patch.studs?.in_ribs && !patch.studs.remove ? patch.studs : null; if (ribs) delete patch.studs; else if (patch.studs) { const { in_ribs: _, ...q } = patch.studs; patch.studs = studsOn(m.studs, q); } if (endForces) patch.react = endForcesOn(m, endForces);
        const s = M().state, rules = patch.profile !== undefined && patch.profile !== m.profile && s.connRules ? withProfile(s, [id], patch.profile) : null, apply = applyRules ?? s.connRules?.after === 'always', again = new Set((rules?.again || []).map((i) => i.conn)); let made = 0;
        step('change member ' + id, (tx) => { tx.updateMember(id, patch); if (ribs) inRibs(tx, id, ribs); if (apply && again.size) made = follow(tx, [id], again); });
        return { ...describeRef({ kind: 'member', id }), ...(rules && (again.size || rules.stay.length) ? { connectionsMadeAgain: made, outOfDate: [...(made ? [] : again), ...rules.stay.map((i) => i.conn)] } : {}) };
      },
    },
    {
      name: 'member_delete', group: 'edit', rollbackPreview: true, title: 'Delete members',
      description: 'Deletes members by id; their connections go with them. One undo step.',
      inputSchema: obj({ ids: { description: 'Member ids.', type: 'array', items: { type: 'string', maxLength: 80 }, minItems: 1, maxItems: 1000 } }, ['ids']),
      run: (a) => {
        const s = M().state;
        const bad = a.ids.filter((id) => !s.members.some((m) => m.id === id));
        if (bad.length) throw new Error('Unknown members: ' + bad.slice(0, 10).join(', ') + '.');
        step('delete members', (tx) => tx.removeMembers(a.ids));
        return { deleted: a.ids };
      },
    },
    {
      name: 'member_trim', group: 'edit', rollbackPreview: true, title: 'Trim or extend members',
      description: 'Moves one end of each member along its own line to a target: another member (at face: where it runs into the steel; line: its drawn line), a level, a grid line or a plane. Holes, connections, welded parts and loads stay where they are; those on steel cut off go and are counted. Camber stays as it was given (camberToCheck), shear studs stay in place and an added length has none. Refused where a connection other than a base plate is on that end. A member that cannot be done is left and listed under skipped. One undo step.',
      inputSchema: obj({
        ids: IDS, to: { ...TARGET, description: 'The target: exactly one of member, level, grid or plane.' },
        end: { description: 'Which end moves: near (default, the end nearest the target), start or end.', type: 'string', enum: ['near', 'start', 'end'] },
        gap: { description: 'Left short of the target, along the member (mm).', type: 'number', minimum: 0, maximum: MAX_GAP },
        conn: { description: 'A connection on the end that moves: stop (default: the member is left and listed under skipped), keep (it stays when it can still be made there) or take (it is removed).', type: 'string', enum: ['stop', 'keep', 'take'] },
        fit: { description: 'Cut the end along the face, level, grid line or plane instead of square. No effect with at: line.', type: 'boolean' },
      }, ['ids', 'to']),
      run: (a) => { known(a.ids); const r = step('trim members', (tx) => trimMembers(tx, a.ids, target(a.to), a)); return { members: r.done.map((id) => describeRef({ kind: 'member', id })), holesRemoved: r.holes, loadsRemoved: r.loads, ...(r.held ? { supportsRemoved: r.held } : {}), connectionsKept: r.kept, connectionsRemoved: r.dropped, ...beamNotes(r), skipped: r.skipped }; },
    },
    {
      name: 'member_split', group: 'edit', rollbackPreview: true, title: 'Split members',
      description: 'Cuts each member square across: at a distance, into equal pieces, at a point, or where it meets a member, level, grid line or plane. Give one of distance, pieces, point or at. The first piece keeps the id; what is on the member stays where it is, on the piece it sits on, shear studs too. Camber is for the whole beam: each piece keeps its part of the curve, listed under camberToCheck. Refused where the cut would run through a hole, cope, connection or welded part. One undo step.',
      inputSchema: obj({
        ids: IDS, distance: { description: 'Distance from the end named by from, along the member (mm).', type: 'number' }, from: { description: 'start (default) or end.', type: 'string', enum: ['start', 'end'] },
        pieces: { description: 'Number of equal pieces.', type: 'integer', minimum: 2, maximum: MAX_PIECES }, point: { ...PT, description: 'A point [x, y, z] in mm; the cut is square to the member there.' },
        at: { ...TARGET, description: 'Where the member meets this: exactly one of member, level, grid or plane.' },
        gap: { description: 'Opened evenly about each cut (mm).', type: 'number', minimum: 0, maximum: MAX_GAP },
      }, ['ids']),
      run: (a) => {
        known(a.ids);
        if ([a.distance, a.pieces, a.point, a.at].filter((x) => x !== undefined).length !== 1) throw new Error('Give one of distance, pieces, point or at.');
        const how = a.distance !== undefined ? { kind: 'distance', x: a.distance, from: a.from } : a.pieces !== undefined ? { kind: 'equal', n: a.pieces } : a.point ? { kind: 'point', p: a.point } : target(a.at);
        const r = step('split members', (tx) => splitMembers(tx, a.ids, how, a));
        return { pieces: r.pieces.map((id) => describeRef({ kind: 'member', id })), ...beamNotes(r), skipped: r.skipped };
      },
    },
    {
      name: 'member_join', group: 'edit', rollbackPreview: true, title: 'Join members',
      description: 'Makes one member of two or more that lie end to end in one line with the same type, profile, material, phase and rotation. A splice between them is removed; any other connection, cope or end cut at the joint must be removed first. Shear studs stay in place when both have the same kind. Two cambers are joined when they are one curve (camberToCheck), else refused. One undo step.',
      inputSchema: obj({ ids: { ...IDS, minItems: 2 } }, ['ids']),
      run: (a) => { known(a.ids); const r = step('join members', (tx) => joinMembers(tx, a.ids)); return { member: describeRef({ kind: 'member', id: r.id }), joined: r.joined, splicesRemoved: r.splices, ...(r.back ? { backInAnalysis: r.back } : {}), ...beamNotes(r) }; },
    },
    {
      name: 'hole_array_add', group: 'edit', rollbackPreview: true, title: 'Add an array of holes',
      description: 'Adds one rectangular pattern of holes to each member and plate: cols along the part at pitch, rows across it at gauge, centered on y. x is measured from the steel’s own start or end, or from its middle. Members it does not fit on are left and listed under skipped; holes already there are not repeated. One undo step.',
      inputSchema: obj({
        ids: IDS, face: { description: 'auto (default: the web, or the main face), web, top, bottom or plate.', type: 'string', enum: ['auto', 'web', 'top', 'bottom', 'plate'] },
        from: { description: 'start (default), end or middle.', type: 'string', enum: ['start', 'end', 'middle'] }, x: { description: 'To the first hole; from the middle: the pattern’s shift from it (mm).', type: 'number' },
        y: { description: 'Middle of the rows, across the face (mm). Left out: the middle of the face. 0 is the section’s middle line; a Z’s flanges run to one side of it, the top one to −y, the bottom one to +y.', type: 'number' }, cols: { type: 'integer', minimum: 1, maximum: 2000 }, rows: { type: 'integer', minimum: 1, maximum: 2000 },
        pitch: { description: 'Spacing along (mm).', type: 'number', minimum: 0 }, gauge: { description: 'Spacing across (mm).', type: 'number', minimum: 0 }, d: { description: 'Hole diameter (mm).', type: 'number', minimum: 1, maximum: 200 },
        slot: obj({ run: { description: 'Between the centers of the round ends (mm).', type: 'number', minimum: 0 }, a: { description: '0 along the part, 90 across.', type: 'number' } }, ['run']),
      }, ['ids', 'x', 'd']),
      run: (a) => { known(a.ids); const r = step('add an array of holes', (tx) => addHoleArray(tx, a.ids, a)); return { added: r.holes, alreadyThere: r.there, members: r.done, skipped: r.skipped }; },
    },
    {
      name: 'selection_filter', group: 'edit', dryRun: true, title: 'Select by properties',
      description: 'Selects members by several properties at once; members must match all given (default) or any. Texts take commas for several and * for anything (W12*). Members in phases the person has hidden are left out and counted, unless their phase is asked for. Changes nothing in the model.',
      inputSchema: obj({
        match: { type: 'string', enum: ['all', 'any'] }, types: { type: 'array', items: { type: 'string', enum: ['beam', 'column', 'brace', 'plate'] }, maxItems: 4 },
        profile: { type: 'string', maxLength: 400 }, material: { type: 'string', maxLength: 400 }, mark: { description: 'Part or assembly marks.', type: 'string', maxLength: 400 },
        phases: { type: 'array', items: { type: 'integer', minimum: 1 }, maxItems: 999 }, min: { description: 'Shortest length (mm).', type: 'number' }, max: { description: 'Longest length (mm).', type: 'number' },
        locked: { type: 'boolean' }, connected: { description: 'Has a connection, or has none.', type: 'boolean' }, camber: { description: 'Has camber, or has none.', type: 'boolean' }, studs: { description: 'Has shear studs, or has none.', type: 'boolean' },
        mode: { description: 'replace (default), add, remove, or keep (of the selection, only what matches).', type: 'string', enum: MODES },
      }),
      run: (a, ctx) => {
        const o = { built: app.built(), marks: app.marks() }, hidden = app.hidden?.() || new Set(), off = app.hiddenPieces?.() || null, got = filterMembers(M().state, a, { ...o, hidden, off });
        if (!got) throw new Error('Give at least one property.');
        const next = combine(app.selected(), got, a.mode);
        const inPhases = off ? filterMembers(M().state, a, { ...o, hidden }).length : got.length, left = hidden.size ? filterMembers(M().state, a, o).length - inPhases : 0;
        return { matching: got.length, ...(left ? { leftOutHiddenPhases: left } : {}), ...(inPhases > got.length ? { leftOutHiddenPieces: inPhases - got.length } : {}), selected: ctx?.preview ? next.length : app.select(next), members: got.slice(0, LIMIT).map((m) => m.id) };
      },
    },
    {
      name: 'footing_add', group: 'edit', rollbackPreview: true, title: 'Add a footing',
      description: 'Adds a reinforced-concrete pad footing, as the Place footing command does: x, y of its middle and top (z of its top face) in mm, L (along x), B, H, rotation (degrees), concrete (text), mat { barX, sX, barY, sY, cover, hooks } and starters { on, bar, nx, ny, sx, sy, projection, hook }. Bars are ASTM A615 names (#3 … #11). The app refuses a footing its bars cannot fit. Also, all optional and never needed for a plain pad: lap { stock, len } (the mats\' bars cut to the stock length and lapped; len 0 = worked out), upper { barX, sX, barY, sY } (top mat), more [{ x, y, bar, nx, ny, sx, sy, projection, hook }] (starters of further columns, from the footing\'s middle in its own axes), peds [{ x, y, w, d, h, cover, long { bar, nw, nd, join: one|lap, lap }, ties { bar, hook: 90|135, s, top, low, cross } }] (pedestals; every field needed), band true (the short bars of a rectangular footing closer together under its one column, ACI 318-19 13.3.3.3) and fy (MPa). One undo step.',
      inputSchema: obj({
        x: { type: 'number' }, y: { type: 'number' }, top: { type: 'number' },
        L: { type: 'number', minimum: 300, maximum: 50000 }, B: { type: 'number', minimum: 300, maximum: 50000 }, H: { type: 'number', minimum: 150, maximum: 10000 },
        rotation: { type: 'number' }, concrete: { type: 'string', maxLength: 30 },
        mat: { type: 'object' }, starters: { type: 'object' }, ...FOOT_MORE, phase: { type: 'integer', minimum: 1 },
      }, ['x', 'y', 'top', 'L', 'B', 'H']),
      run: (a) => {
        const id = step('add footing', (tx) => tx.addFooting(a));
        return describeRef({ kind: 'footing', id });
      },
    },
    {
      name: 'footing_set', group: 'edit', rollbackPreview: true, title: 'Change a footing',
      description: 'Changes one footing (fields as footing_add; mat and starters are merged; lap, upper, more, peds and band are replaced whole, null takes one away). One undo step.',
      inputSchema: obj({
        id: { type: 'string', maxLength: 80 },
        x: { type: 'number' }, y: { type: 'number' }, top: { type: 'number' }, L: { type: 'number' }, B: { type: 'number' }, H: { type: 'number' },
        rotation: { type: 'number' }, concrete: { type: 'string', maxLength: 30 }, mat: { type: 'object' }, starters: { type: 'object' }, ...FOOT_MORE, phase: { type: 'integer', minimum: 1 },
      }, ['id']),
      run: (a) => {
        const { id, ...patch } = a;
        if (!M().state.footings.some((f) => f.id === id)) throw new Error('No footing "' + id + '".');
        step('change footing ' + id, (tx) => tx.updateFooting(id, patch));
        return describeRef({ kind: 'footing', id });
      },
    },
    {
      name: 'bolt_add', group: 'edit', rollbackPreview: true, title: 'Add loose bolts',
      description: 'Adds loose bolts or anchor rods: each with d (mm), length (mm), grade, kind (BOLT or ANCHORBOLT), head [x, y, z] (mm) and axis [x, y, z] (the direction from the head to the tip). One undo step.',
      inputSchema: obj({
        bolts: { type: 'array', minItems: 1, maxItems: 500, items: obj({
          d: { type: 'number' }, length: { type: 'number' }, grade: { type: 'string', maxLength: 20 }, kind: { type: 'string', enum: ['BOLT', 'ANCHORBOLT'] },
          head: { type: 'array', items: { type: 'number' }, minItems: 3, maxItems: 3 }, axis: { type: 'array', items: { type: 'number' }, minItems: 3, maxItems: 3 }, phase: { type: 'integer', minimum: 1 },
        }, ['d', 'length', 'head', 'axis']) },
      }, ['bolts']),
      run: (a) => ({ added: step('add bolts', (tx) => a.bolts.map((b) => tx.addBolt(b))) }),
    },
    {
      name: 'weld_places', group: 'read', title: 'Where two parts can be welded',
      description: 'The lines where two parts touch, longest first: what weld_add takes as place. A part is a member (m…), or a piece of a connection by the id parts_list and this tool\'s errors give (j7.gusset). Each row: its number, length (mm), the part whose edge or line it is, whether it goes all round, and its two ends [x, y, z].',
      inputSchema: obj({ parts: PAIR }, ['parts']),
      run: (a) => ({ places: placesOf(a.parts).map((s, i) => ({ place: i + 1, length: r1(s.length), on: s.at.part, ...(s.whole ? { allRound: true } : {}), from: s.path[0].map(r1), to: s.path[s.path.length - 1].map(r1) })) }),
    },
    {
      name: 'weld_add', group: 'edit', rollbackPreview: true, title: 'Weld two parts',
      description: 'Puts a weld on a line where two parts touch, as the Weld on two parts tool does. place is a row of weld_places (default 1, the longest); from and to (mm along it) take a stretch. A connection brings its own welds: do not add those again. A weld is a detail to make, not a strength check. One undo step.',
      inputSchema: obj({ parts: PAIR, place: { description: 'The number of the line in weld_places.', type: 'integer', minimum: 1, maximum: 10000 }, from: { description: 'Where it starts, mm along the line.', type: 'number', minimum: 0 }, to: { description: 'Where it ends, mm along the line.', type: 'number', minimum: 0 }, ...WELD }, ['parts', 'type']),
      run: ({ parts, place = 1, from, to, ...a }) => {
        const s = placesOf(parts)[place - 1];
        if (!s) throw new Error('There is no place ' + place + ' where those two parts touch.');
        const at = structuredClone(s.at), f = from || 0, e = to ?? s.length;
        if (f > 0 || to !== undefined) {
          if (s.whole) throw new Error('That line goes all round: from and to are for the others.');
          if (!(e - f >= 1) || e > s.length + 0.5) throw new Error('The line is ' + r1(s.length) + ' mm long.');
          if (at.kind === 'edge') { at.to = to === undefined || e > s.length - 0.5 ? at.to : at.from + e; at.from += f; } else at.pts = cutLine(at.pts, f, e);
        }
        const id = step('weld two parts', (tx) => tx.addWeld({ on: parts, at, ...a }));
        return madeWeld(id);
      },
    },
    {
      name: 'weld_update', group: 'edit', rollbackPreview: true, title: 'Change a weld put in by hand',
      description: 'Changes a weld put in on two parts (y…). Fields left out are kept; null takes one off. Its place stays. One undo step.',
      inputSchema: obj({ id: { description: 'Weld id (y…).', type: 'string', maxLength: 80 }, ...Object.fromEntries(Object.entries(WELD).map(([k, v]) => [k, k === 'type' ? v : { ...v, type: [v.type, 'null'], ...(v.enum ? { enum: [...v.enum, null] } : {}) }])) }, ['id']),
      run: ({ id, ...a }) => { if (!M().state.welds?.some((w) => w.id === id)) throw new Error('No weld "' + id + '".'); step('change a weld', (tx) => tx.updateWeld(id, a)); return madeWeld(id); },
    },
    {
      name: 'weld_delete', group: 'edit', rollbackPreview: true, title: 'Delete welds put in by hand',
      description: 'Deletes welds put in on two parts, by id (y…). The parts stay. One undo step.',
      inputSchema: obj({ ids: { description: 'Weld ids.', type: 'array', items: { type: 'string', maxLength: 80 }, minItems: 1, maxItems: 1000 } }, ['ids']),
      run: (a) => { const bad = a.ids.filter((id) => !M().state.welds?.some((w) => w.id === id)); if (bad.length) throw new Error('Unknown welds: ' + bad.slice(0, 10).join(', ') + '.'); step('delete welds', (tx) => tx.removeWelds(a.ids)); return { deleted: a.ids }; },
    },
  ];
}

/**
 * A preview is tried on a copy: between begin() and rollback() the tools see a copy of the model, with its own build and marks. The person's
 * model, their Undo and a live session are never touched (undoing on their stack took their own steps when it was full, or shared).
 */
export function trialRun(app) {
  let doc = null, made = null;
  const own = () => { if (!made || made.v !== doc.version) { const b = build(doc.state); made = { v: doc.version, b, k: markParts(b, markOpts(doc.state)) }; } return made; };
  const seen = Object.create(app, {
    model: { value: () => doc || app.model() }, built: { value: () => (doc ? own().b : app.built()) }, marks: { value: () => (doc ? own().k : app.marks()) },
    select: { value: (...a) => (doc ? undefined : app.select?.(...a)) },
  });
  return { app: seen, rollback: { begin: () => { doc = new Model(structuredClone(app.model().state)); made = null; return {}; }, rollback: () => { doc = made = null; } } };
}

/** Registers the tools on this window's host.control (the page calls it once). */
export function installAgents(app0) {
  const { app, rollback } = trialRun(app0);
  const C = getHost({ app: 'detailcraft' }).control;
  C.configure({ title: 'DetailCraft', rollback, busy: () => app.busy?.() || null, info: () => modelSummary(app.model(), app.built(), app.marks()) });
  for (const def of detailTools(app)) C.tool(def);
  // 0.8 P.5: the shell's Problems tools (problems_list / _show / _fix / _accept / _unaccept / _report; spec § 8), once the module is there; DetailCraft's own problems_list keeps its rows for older assistants
  { const reg = () => window.ccProblems?.registerTools?.(C, { skip: ['problems_list'] }); if (window.ccProblems) reg(); else document.addEventListener('cc-problems-ready', reg, { once: true }); }
  return C;
}
