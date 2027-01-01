/* SPDX-License-Identifier: Apache-2.0 */
/**
 * ifc.js — IFC4 export, written by hand as ISO 10303-21 (STEP) text. No DOM, no library.
 *
 *   writeIfc(state, built, marks, schedule, { name, now }) → string
 *
 * Spatial structure: IfcProject → IfcSite → IfcBuilding → one IfcBuildingStorey per level. Each element
 * is contained in the highest storey at or below its lowest point. Length unit millimeter.
 * Steel parts: IfcBeam / IfcColumn / IfcMember (.BRACE.) / IfcPlate (.SHEET.), each an IfcExtrudedAreaSolid
 * of a parameterized profile (IfcIShapeProfileDef, IfcUShapeProfileDef, IfcLShapeProfileDef,
 * IfcRectangleHollowProfileDef, IfcCircleHollowProfileDef, IfcRectangleProfileDef) placed with
 * Axis = the part's x, RefDirection = its u (so profile X = u, profile Y = v). Holes and copes are
 * IfcOpeningElement + IfcRelVoidsElement. Tag = part mark. Plates welded to a member are grouped with
 * it in an IfcElementAssembly (.FACTORY.), Tag = assembly mark. Bolts and anchor rods:
 * IfcMechanicalFastener (.BOLT. / .ANCHORBOLT.) with NominalDiameter, NominalLength and a cylinder. Shear studs (studs.js) the same
 * (.STUDSHEARCONNECTOR.), a shank and a head: those of the shop in their beam's assembly, those of the field in their storey. The beam's set holds
 * their definition (ShearStuds, JSON with the id its studs carry as Tag) and its Camber; the beam's body stays straight.
 * Footings: IfcFooting (.PAD_FOOTING.); each placed bar an IfcReinforcingBar (.MAIN.) with NominalDiameter,
 * CrossSectionArea, BarLength and an IfcSweptDiskSolid along an IfcIndexedPolyCurve (lines + true arcs).
 * Reinforced concrete (0.9 RC.1): IfcBeam / IfcColumn / IfcSlab (.FLOOR.) / IfcWall with openings, the "DetailCraft" property set
 * holding the element's definition and the concrete settings its bars were worked out with (Definition, JSON), and their IfcReinforcingBar (.MAIN. / .LIGATURE. / .EDGE.) aggregated to them; loose bars in their storey.
 * A plate with an outline (FX.852): an IfcArbitraryClosedProfileDef (…WithVoids for cutouts), straight edges as
 * IfcPolyline, arcs as IfcIndexedPolyCurve, extruded through the thickness. Welded-on members (a built-up beam) are in an
 * IfcElementAssembly like connection plates; their weld size and the tapered beam's sizes go in the "DetailCraft" set.
 * Grids: IfcGrid with IfcGridAxis polylines. Materials: IfcMaterial per grade. Properties: a "DetailCraft"
 * property set (part mark, assembly mark, profile, weight).
 * GlobalIds are derived from the model's own number (its name in a model made before it had one: guidSeed) + part ids, so exporting the
 * same model twice gives the same ids. A size that is not a number stops the export: it is never written as 0.
 * A plane-cut end (a mitre, 0.7.1 71.20): the extrusion runs the overall length and each cut is an IfcBooleanClippingResult
 * (.DIFFERENCE.) with an IfcHalfSpaceSolid on an IfcPlane (normal out of the part, AgreementFlag .F.: the half space taken away
 * is on the side the normal points to); the body representation is then 'Clipping'.
 * A rolled member (ifc-curve.js): one IfcRevolvedAreaSolid for a bend, one IfcExtrudedAreaSolid for a straight run, end to end; a helix is an IfcTriangulatedFaceSet. Its radius, chord,
 * rise, developed length and definition (RolledShape, JSON) go in the "DetailCraft" set.
 */
import { shaped } from './rc/outline.js';
import { writeGrids } from './ifc-grid.js';
import { writeGeneric, sectorOf } from './gwall-ifc.js';   // generic walls
import { geoOf } from './gwall.js';
import { isArc } from './rc/wall-arc.js';   // a concrete wall on an arc
import { writeMasonry } from './mas/mas-ifc.js';   // walls of block and brick
import { placeRows } from './site-places.js';
import { runLines, lengthOf } from './hand-welds.js';
import { copeDepthAt, copeSloped } from './cope.js';
import { add, mul, sub, cross, norm, dot, toWorld } from './geom.js';
import { hardware, inchLength } from './bolt-size.js';
import { barSegs, BARS } from './rebar.js';
import { barOf as rcBarOf } from './rc-detail.js';   // 0.9 RC.1
import { segments as rcSegments } from './rc/bars.js';
import { t } from './i18n.js';
import { arcOf } from './plate.js';
import { stepString as S } from './ifc/step.js';   // 0.11 PERF.73: one copy of the string token
import { slotDir, slotLoop } from './slot.js';
import { isPartCut, shapeOfCut } from './part-cuts.js';   // slots in tubes
import { isCarve } from './block-cut.js';   // cuts of any shape
import { saddleBody } from './carve-ifc.js';
import { holeSpot, isBent, CUSTOM_KINDS } from './profiles.js';
import { studPoint, STUD_HEADS } from './studs.js';   // camber and shear studs of composite beams
import { formed as formedAt, turnAt as foldAt, sideLoop } from './bend.js';   // a plate bent on a press brake
import { stairsOut } from './ifc-stair.js';   // a stair as a stair, with its flights and landings
import { shellSoup } from './shell-solid.js';   // a plate rolled, conical or twisted
import { worldMesh } from './shell-mesh.js';
import { rolledBody, rolledProps, holeSeat, copeBody, copeSaid } from './ifc-curve.js';   // a rolled member
import { edgeWeldPath } from './edge-weld.js';   // FX.1358
import { localStamp } from './local-date.js';
import { writeCovers, deckedSlabs } from './cover/cover-ifc.js';   // roofs, walls and decks of sheets

const B64 = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz_$';

/** 128 bits from a string (cyrb128) → a 22-character IFC GlobalId. */
export function guidFor(seed) {
  let h1 = 1779033703, h2 = 3144134277, h3 = 1013904242, h4 = 2773480762;
  for (let i = 0; i < seed.length; i++) {
    const k = seed.charCodeAt(i);
    h1 = h2 ^ Math.imul(h1 ^ k, 597399067); h2 = h3 ^ Math.imul(h2 ^ k, 2869860233);
    h3 = h4 ^ Math.imul(h3 ^ k, 951274213); h4 = h1 ^ Math.imul(h4 ^ k, 2716044179);
  }
  h1 = Math.imul(h3 ^ (h1 >>> 18), 597399067); h2 = Math.imul(h4 ^ (h2 >>> 22), 2869860233);
  h3 = Math.imul(h1 ^ (h3 >>> 17), 951274213); h4 = Math.imul(h2 ^ (h4 >>> 19), 2716044179);
  h1 ^= h2 ^ h3 ^ h4; h2 ^= h1; h3 ^= h1; h4 ^= h1;
  let n = 0n;
  for (const h of [h1, h2, h3, h4]) n = (n << 32n) | BigInt(h >>> 0);
  let s = '';
  for (let i = 0; i < 22; i++) { s = B64[Number(n & 63n)] + s; n >>= 6n; }
  return s;
}

/** What every GlobalId of a model starts from: its own number, so two models of the same name do not share ids; a model saved without one keeps its name's. */
export const guidSeed = (state) => (state.uid || state.name) + '|';

/** Grid lines the file cannot hold: an IfcGrid needs axes both ways. → how many are left out. */
export const gridsLeftOut = ({ grids: { x, y } }) => (x.length && y.length ? 0 : x.length + y.length);

let writing = '';   // the piece being written, for the message below
/** A STEP real: always with a decimal point. */
export function R(v) {
  if (!Number.isFinite(v)) throw new Error(t('ifcout.err.number', { part: writing || 'IFC' }));
  let s = Number((Math.abs(v) < 1e-9 ? 0 : v).toFixed(6)).toString();
  if (s.includes('e')) { const [m, e] = s.split('e'); s = (m.includes('.') ? m : m + '.') + 'E' + e; }
  else if (!s.includes('.')) s += '.';
  return s;
}
export { S };
const E = (v) => '.' + v + '.';

class Step {
  constructor() { this.lines = []; this.n = 0; this.cache = new Map(); }
  add(s) { this.n++; this.lines.push('#' + this.n + '=' + s + ';'); return '#' + this.n; }
  /** Shared entities (points, directions) written once. */
  once(s) { if (!this.cache.has(s)) this.cache.set(s, this.add(s)); return this.cache.get(s); }
  pt(p) { return this.once('IFCCARTESIANPOINT((' + p.map(R).join(',') + '))'); }
  dir(d) { return this.once('IFCDIRECTION((' + d.map(R).join(',') + '))'); }
}

/** With mark rules that ask for them (mark-rules.js): the number of the placed assembly the part is in, and where that goes. */
function siteProps(state, built, marks, part) {
  const R = marks.byRule, main = marks.asmOf.get(part.id); if (!R || !main) return [];
  const [r] = R.loc ? placeRows(state, built, [main]) : [];
  return [...(R.no ? [['AssemblyPosition', 'IFCLABEL', R.posOf(main)]] : []), ...(r ? [['Location', 'IFCLABEL', r.place]] : [])];
}

const anyPerp = (a) => norm(Math.abs(a[2]) < 0.9 ? cross([0, 0, 1], a) : cross([1, 0, 0], a));

/** What a railing's assembly is called in IFC, by its main piece; null: it is none. */
const railKind = (p) => { const q = p?.stair && p.markAs === 'hr' && /\.r\w*?(top|hand)\d+$/.exec(p.id); return q ? (q[1] === 'hand' ? 'HANDRAIL' : 'GUARDRAIL') : null; };

export function writeIfc(state, built, marks, schedule, { name = state.name || 'DetailCraft model', now = new Date() } = {}) {
  const w = new Step();
  const base = guidSeed(state), seed = (k) => guidFor(base + k);
  writing = '';
  const O = w.pt([0, 0, 0]), DZ = w.dir([0, 0, 1]), DX = w.dir([1, 0, 0]);
  const WCS = w.add('IFCAXIS2PLACEMENT3D(' + O + ',$,$)');
  const ctx = w.add("IFCGEOMETRICREPRESENTATIONCONTEXT($,'Model',3,1.E-05," + WCS + ',$)');
  const body = w.add("IFCGEOMETRICREPRESENTATIONSUBCONTEXT('Body','Model',*,*,*,*," + ctx + ',$,.MODEL_VIEW.,$)');
  const units = [
    w.add('IFCSIUNIT(*,.LENGTHUNIT.,.MILLI.,.METRE.)'), w.add('IFCSIUNIT(*,.AREAUNIT.,$,.SQUARE_METRE.)'),
    w.add('IFCSIUNIT(*,.VOLUMEUNIT.,$,.CUBIC_METRE.)'), w.add('IFCSIUNIT(*,.PLANEANGLEUNIT.,$,.RADIAN.)'),
    w.add('IFCSIUNIT(*,.MASSUNIT.,.KILO.,.GRAM.)'),
  ];
  const ua = w.add('IFCUNITASSIGNMENT((' + units.join(',') + '))');
  const project = w.add('IFCPROJECT(' + S(seed('project')) + ',$,' + S(name) + ',$,$,$,$,(' + ctx + '),' + ua + ')');
  const siteLP = w.add('IFCLOCALPLACEMENT($,' + WCS + ')');
  const site = w.add('IFCSITE(' + S(seed('site')) + ",$,'Site',$,$," + siteLP + ',$,$,.ELEMENT.,$,$,$,$,$)');
  const bldLP = w.add('IFCLOCALPLACEMENT(' + siteLP + ',' + WCS + ')');
  const bld = w.add('IFCBUILDING(' + S(seed('building')) + ",$,'Building',$,$," + bldLP + ',$,$,.ELEMENT.,$,$,$)');
  w.add('IFCRELAGGREGATES(' + S(seed('rel-site')) + ',$,$,$,' + project + ',(' + site + '))');
  w.add('IFCRELAGGREGATES(' + S(seed('rel-bld')) + ',$,$,$,' + site + ',(' + bld + '))');
  const levels = [...state.levels].sort((a, b) => a.z - b.z);
  const storeys = levels.map((lv, i) => {
    const lp = w.add('IFCLOCALPLACEMENT(' + bldLP + ',' + w.add('IFCAXIS2PLACEMENT3D(' + w.pt([0, 0, lv.z]) + ',$,$)') + ')');
    const id = w.add('IFCBUILDINGSTOREY(' + S(seed('storey' + i + lv.name)) + ',$,' + S(lv.name) + ',$,$,' + lp + ',$,$,.ELEMENT.,' + R(lv.z) + ')');
    return { lv, lp, id, contents: [] };
  });
  w.add('IFCRELAGGREGATES(' + S(seed('rel-storeys')) + ',$,$,$,' + bld + ',(' + storeys.map((s) => s.id).join(',') + '))');
  const storeyFor = (z) => { let s = storeys[0]; for (const t of storeys) if (t.lv.z <= z + 0.5) s = t; return s; };

  /** Local placement relative to a storey: origin p (world), axis z, ref x. */
  const place = (st, p, axis, ref) => {
    const loc = w.pt([p[0], p[1], p[2] - st.lv.z]);
    return w.add('IFCLOCALPLACEMENT(' + st.lp + ',' + w.add('IFCAXIS2PLACEMENT3D(' + loc + ',' + w.dir(axis) + ',' + w.dir(ref) + ')') + ')');
  };
  const shape = (items, type = 'SweptSolid', c = body, id = 'Body') => {
    const rep = w.add('IFCSHAPEREPRESENTATION(' + c + ',' + S(id) + ',' + S(type) + ',(' + items.join(',') + '))');
    return w.add('IFCPRODUCTDEFINITIONSHAPE($,$,(' + rep + '))');
  };
  const pos2 = (x, y) => w.add('IFCAXIS2PLACEMENT2D(' + w.pt([x, y]) + ',$)');
  const extrude = (profile, depth, posZ = 0) => w.add('IFCEXTRUDEDAREASOLID(' + profile + ',' + w.add('IFCAXIS2PLACEMENT3D(' + w.pt([0, 0, posZ]) + ',$,$)') + ',' + DZ + ',' + R(depth) + ')');

  const profileDef = (p, voff) => {
    const pos = pos2(0, voff), nm = S(p.name);
    switch (p.kind) {
      case 'I': return w.add('IFCISHAPEPROFILEDEF(.AREA.,' + nm + ',' + pos + ',' + [p.bf, p.d, p.tw, p.tf].map(R).join(',') + ',' + (p.r > 0 ? R(p.r) : '$') + ',$,$)');
      case 'C': return w.add('IFCUSHAPEPROFILEDEF(.AREA.,' + nm + ',' + pos + ',' + [p.d, p.bf, p.tw, p.tf].map(R).join(',') + ',$,$,$)');
      case 'L': return w.add('IFCLSHAPEPROFILEDEF(.AREA.,' + nm + ',' + pos + ',' + [p.h ?? p.b, p.b, p.t].map(R).join(',') + ',$,$,$)');
      case 'RHS': return w.add('IFCRECTANGLEHOLLOWPROFILEDEF(.AREA.,' + nm + ',' + pos + ',' + [p.b, p.h, p.t, p.ri, p.ro].map(R).join(',') + ')');
      case 'CHS': return w.add('IFCCIRCLEHOLLOWPROFILEDEF(.AREA.,' + nm + ',' + pos + ',' + R(p.D / 2) + ',' + R(p.t) + ')');
      case 'PL': return w.add('IFCRECTANGLEPROFILEDEF(.AREA.,' + nm + ',' + pos + ',' + R(p.b) + ',' + R(p.t) + ')');
      case 'T': return w.add('IFCTSHAPEPROFILEDEF(.AREA.,' + nm + ',' + pos + ',' + [p.d, p.bf, p.tw, p.tf].map(R).join(',') + ',' + (p.r > 0 ? R(p.r) : '$') + ',$,$,$,$)');
      case 'LC': if (p.c > 0) return w.add('IFCCSHAPEPROFILEDEF(.AREA.,' + nm + ',' + pos + ',' + [p.d, p.bf, p.t, p.c].map(R).join(',') + ',' + (p.ri > 0 ? R(p.ri) : '$') + ')');   // falls through: IFC's C has a lip (its Girth is over 0)
      case 'Z': return w.add('IFCARBITRARYCLOSEDPROFILEDEF(.AREA.,' + nm + ',' + loopCurve(p.loops[0].map(([u, v]) => [u, v + voff])) + ')');   // IFC's own Z has no lips and sharp outside corners
      default: throw new Error(t('ifcout.err.profile', { kind: p.kind }));
    }
  };

  const rw = { add: (x) => w.add(x), pt: (p) => w.pt(p), dir: (d) => w.dir(d), R, S, profileDef, DZ };   // what ifc-curve.js writes with
  /** One closed loop of a plate's outline as a bounded curve. */
  const loopCurve = (loop) => {
    if (!loop.some((q) => q[2])) { const pts = loop.map((q) => w.pt([q[0], q[1]])); return w.add('IFCPOLYLINE((' + [...pts, pts[0]].join(',') + '))'); }
    const pts = [], idx = [];
    for (let i = 0; i < loop.length; i++) {
      const a = loop[i], b = loop[(i + 1) % loop.length], g = arcOf(a, b, a[2] || 0);
      const i0 = pts.push([a[0], a[1]]);
      if (!g) { idx.push(['IFCLINEINDEX', i0, 1]); continue; }
      const m = g.a0 + g.sweep / 2;
      pts.push([g.c[0] + g.r * Math.cos(m), g.c[1] + g.r * Math.sin(m)]);
      idx.push(['IFCARCINDEX', i0, 2]);
    }
    const n = pts.length;
    const segs = idx.map(([k, i0, len]) => k + '((' + Array.from({ length: len + 1 }, (_, j) => ((i0 - 1 + j) % n) + 1).join(',') + '))');
    const list = w.add('IFCCARTESIANPOINTLIST2D((' + pts.map((p) => '(' + p.map(R).join(',') + ')').join(',') + '))');
    return w.add('IFCINDEXEDPOLYCURVE(' + list + ',(' + segs.join(',') + '),.F.)');
  };
  /** A shaped plate's solid in the part's placement (X = u, Y = v, Z = x): profile (x, u) extruded along v. */
  const outlineSolid = (part) => {
    const o = part.outline, nm = S(part.profileName), t2 = part.profile.t;
    const profile = o.inner?.length
      ? w.add('IFCARBITRARYPROFILEDEFWITHVOIDS(.AREA.,' + nm + ',' + loopCurve(o.pts) + ',(' + o.inner.map(loopCurve).join(',') + '))')
      : w.add('IFCARBITRARYCLOSEDPROFILEDEF(.AREA.,' + nm + ',' + loopCurve(o.pts) + ')');
    const pos = w.add('IFCAXIS2PLACEMENT3D(' + w.pt([0, part.voff - t2 / 2, 0]) + ',' + w.dir([0, 1, 0]) + ',' + w.dir([0, 0, 1]) + ')');
    return w.add('IFCEXTRUDEDAREASOLID(' + profile + ',' + pos + ',' + DZ + ',' + R(t2) + ')');
  };
  /** A bent plate's solid (bend.js): its side, seen along the bend lines (part x, v), extruded across its width (X = u). */
  const bentSolid = (part) => {
    const loop = sideLoop(part.bends, part.profile.t, part.length).map(([x, v]) => [x, -v]);   // the profile's y is −v (axis u × reference x)
    const profile = w.add('IFCARBITRARYCLOSEDPROFILEDEF(.AREA.,' + S(part.profileName) + ',' + loopCurve(loop) + ')');
    const pos = w.add('IFCAXIS2PLACEMENT3D(' + w.pt([-part.profile.b / 2, part.voff, 0]) + ',' + DX + ',' + DZ + ')');
    return w.add('IFCEXTRUDEDAREASOLID(' + profile + ',' + pos + ',' + DZ + ',' + R(part.profile.b) + ')');
  };
  /** A formed plate (shell.js) in plane pieces, in the part's placement (X = u, Y = v, Z = x). */
  const shellBody = (part) => {
    const m = shellSoup(part), list = w.add('IFCCARTESIANPOINTLIST3D((' + m.P.map((p) => '(' + p.map(R).join(',') + ')').join(',') + '))');
    return w.add('IFCTRIANGULATEDFACESET(' + list + ',$,.T.,(' + m.tris.map((q) => '(' + q.map((i) => i + 1).join(',') + ')').join(',') + '),$)');
  };
  const memberRec = new Map((state.members || []).map((m) => [m.id, m]));
  const weldTo = new Map();   // a part welded on by hand → the first weld of the member it is on that holds it
  for (const x of built.welds) if (x.member && x.between) { const k = x.member + '|' + x.between[1]; if (!weldTo.has(k)) weldTo.set(k, x); }

  const voids = [], voidsRc = [];
  const materials = new Map();
  const psets = [], asmPsets = [];
  const elementOf = new Map();
  const PRED = { IfcBeam: '.BEAM.', IfcColumn: '.COLUMN.', IfcMember: '.BRACE.', IfcPlate: '.SHEET.' };
  for (const part of built.parts) {
    writing = marks.partMark.get(part.id) || part.id;
    const st = storeyFor(part.shell ? Math.min(...worldMesh(part).P.map((p) => p[2])) + part.profile.t : Math.min(part.start[2], part.end[2]));   // lowest point of the part's reference line
    const f = part.frame;
    const lp = place(st, f.o, f.x, f.u);
    const rolled = part.curve ? rolledBody(part, rw) : null;
    let solid = rolled ? null : part.shell ? shellBody(part) : part.outline ? outlineSolid(part) : part.bends ? bentSolid(part) : extrude(profileDef(part.profile, part.voff), part.length);
    // mitre ends: clip the extrusion by each cut plane (local X = u, Y = v + voff, Z = x; the face is x = x0 + ku·u + kv·v)
    for (const end of ['start', 'end']) {
      const c = !rolled && part.endCuts && part.endCuts[end];
      if (!c) continue;
      const sg = end === 'start' ? -1 : 1, nrm = norm([-sg * c.ku, -sg * c.kv, sg]);
      const pl = w.add('IFCPLANE(' + w.add('IFCAXIS2PLACEMENT3D(' + w.pt([0, part.voff, c.x0]) + ',' + w.dir(nrm) + ',' + w.dir(anyPerp(nrm)) + ')') + ')');
      solid = w.add('IFCBOOLEANCLIPPINGRESULT(.DIFFERENCE.,' + solid + ',' + w.add('IFCHALFSPACESOLID(' + pl + ',.F.)') + ')');
    }
    const mark = marks.partMark.get(part.id) || '';
    const nm = part.name ? part.name : part.role;
    const id = w.add(part.ifc.toUpperCase() + '(' + S(seed('part' + part.id)) + ',$,' + S(nm) + ',$,' + S(part.profileName) + ',' + lp + ',' + shape(rolled ? rolled.items : [solid], rolled ? rolled.type : part.endCuts ? 'Clipping' : part.shell ? 'Tessellation' : 'SweptSolid') + ',' + S(mark) + ',' + PRED[part.ifc] + ')');
    elementOf.set(part.id, { id, st, lp });
    if (!materials.has(part.material)) materials.set(part.material, []);
    materials.get(part.material).push(id);
    psets.push([id, [['PartMark', 'IFCLABEL', mark], ['AssemblyMark', 'IFCLABEL', marks.asmMark.get(marks.asmOf.get(part.id)) || ''], ['Profile', 'IFCLABEL', part.profileName], ['Length', 'IFCLENGTHMEASURE', part.curve ? part.curve.dev : part.length], ['Weight', 'IFCMASSMEASURE', part.weight], ['Phase', 'IFCINTEGER', part.phase || 1], ...(part.finish ? [['Finish', 'IFCLABEL', part.finish]] : []), ...siteProps(state, built, marks, part)]]);
    if (isBent(part.profile) && part.profile.source === 'custom') psets[psets.length - 1][1].push(['SectionSizes', 'IFCTEXT', JSON.stringify({ kind: part.profile.kind, ...Object.fromEntries(CUSTOM_KINDS[part.profile.kind].map((k) => [k, part.profile[k]])) })]);   // its outline alone would not say them
    const rec = part.member && memberRec.get(part.member);   // FX.852
    if (rec?.weld > 0 && part.attachTo) {
      const props = psets[psets.length - 1][1], wd = weldTo.get(rec.attach + '|' + part.id);
      props.push(['WeldSize', 'IFCLENGTHMEASURE', rec.weld]);
      props.push(['WeldKind', 'IFCLABEL', wd?.kind || 'fillet'], ['WeldedTo', 'IFCLABEL', marks.partMark.get(rec.attach) || '']);   // FX.1152: readable for other software; the import reads WeldSize
      if (wd?.length > 0) props.push(['WeldLength', 'IFCLENGTHMEASURE', wd.length]);
    }
    if (part.shell) psets[psets.length - 1][1].push(['FormedPlate', 'IFCLABEL', part.shell.rec.kind], ['FlatLength', 'IFCLENGTHMEASURE', part.shell.L], ['FlatWidth', 'IFCLENGTHMEASURE', part.shell.w], ['AxisHeight', 'IFCLENGTHMEASURE', part.shell.H], ['FacetTolerance', 'IFCLENGTHMEASURE', 0.25]);   // shell.js
    if (rolled) psets[psets.length - 1][1].push(...rolledProps(part));
    if (part.camber) psets[psets.length - 1][1].push(['Camber', 'IFCLENGTHMEASURE', part.camber.c]);
    if (built.studs?.has(part.id)) psets[psets.length - 1][1].push(['ShearStudCount', 'IFCINTEGER', built.studs.get(part.id).at.length], ['ShearStuds', 'IFCTEXT', JSON.stringify({ id: part.id, ...built.studs.get(part.id).spec })]);
    if (rec?.role) psets[psets.length - 1][1].push(['BuiltUp', 'IFCTEXT', JSON.stringify({ role: rec.role, ...(rec.builtup || {}) })]);
    if (rec?.role) psets[psets.length - 1][1].push(['BuiltUpRole', 'IFCLABEL', rec.role]);
    // holes
    const p = part.profile;
    part.holes.forEach((h, i) => {
      const spot = holeSpot(p, h), depth = spot.t + 2;
      let turned = 0, c = [spot.u, spot.v + part.voff, h.x], axis = spot.axis === 'u' ? [1, 0, 0] : [0, 1, 0];
      if (part.bends) { const [v, x] = formedAt(part.bends, 0, h.x), a = foldAt(part.bends, h.x); c = [h.y, part.voff + v, x]; axis = [0, Math.cos(a), -Math.sin(a)]; turned = a; }   // a bent plate: where the bends put the hole
      const seat = rolled && holeSeat(part, h, spot); if (seat) { c = seat.c; axis = seat.axis; }   // a rolled member: where the bend puts it
      const start = sub(c, mul(axis, depth / 2));
      const along = seat && h.slot ? seat.along : h.slot ? (([c1, s1]) => (h.face === 'web' ? [0, s1, c1] : [s1, c1 * Math.sin(turned), c1 * Math.cos(turned)]))(slotDir(h)) : anyPerp(axis);   // a slot's profile runs along its own x
      const olp = w.add('IFCLOCALPLACEMENT(' + lp + ',' + w.add('IFCAXIS2PLACEMENT3D(' + w.pt(start) + ',' + w.dir(axis) + ',' + w.dir(along) + ')') + ')');
      const circ = h.slot ? w.add('IFCARBITRARYCLOSEDPROFILEDEF(.AREA.,$,' + loopCurve(slotLoop({ x: 0, y: 0, d: h.d, slot: { run: h.slot.run, a: 0 } })) + ')') : w.add('IFCCIRCLEPROFILEDEF(.AREA.,$,' + pos2(0, 0) + ',' + R(h.d / 2) + ')');
      const op = w.add('IFCOPENINGELEMENT(' + S(seed('hole' + part.id + ':' + i)) + ",$,'Hole',$,$," + olp + ',' + shape([extrude(circ, depth)]) + ',$,.OPENING.)');
      voids.push([id, op, 'hole' + part.id + ':' + i]);
    });
    for (const end of rolled ? [] : ['start', 'end']) if (part.endCuts?.[end]?.saddle?.cut) {   // a saddle cut: the other tube's round and all that is past it, taken off the end the planes above leave square
      const B = saddleBody(part, end), olp = w.add('IFCLOCALPLACEMENT(' + lp + ',' + w.add('IFCAXIS2PLACEMENT3D(' + w.pt([B.O[1], B.O[2] + part.voff, B.O[0]]) + ',' + w.dir([B.Z[1], B.Z[2], B.Z[0]]) + ',' + w.dir([B.X[1], B.X[2], B.X[0]]) + ')') + ')');
      const op = w.add('IFCOPENINGELEMENT(' + S(seed('saddle' + part.id + ':' + end)) + ",$,'Saddle',$,$," + olp + ',' + shape([extrude(w.add('IFCARBITRARYCLOSEDPROFILEDEF(.AREA.,$,' + loopCurve(B.loop) + ')'), B.depth)]) + ',$,.OPENING.)');   // i18n-ignore (IFC element name, a data format)
      voids.push([id, op, 'saddle' + part.id + ':' + end]); psets.push([op, [['CutShape', 'IFCTEXT', JSON.stringify(B.said)]]]);
    }
    part.cuts.forEach((c, i) => {
      if (isCarve(c)) {   // a cut of any shape: its outline along the way it goes in, or the cylinder of a round hole; its sizes in words of our own beside it
        const s = shapeOfCut(c, part); let olp, prof, deep;
        if (s.bore) { const { P, A, R: r } = s.bore, D = [A[1], A[2], A[0]]; deep = Math.hypot(p.width, p.depth) / Math.max(0.3, Math.hypot(A[1], A[2])); olp = w.add('IFCLOCALPLACEMENT(' + lp + ',' + w.add('IFCAXIS2PLACEMENT3D(' + w.pt([P[1], P[2] + part.voff, P[0]]) + ',' + w.dir(D) + ',' + w.dir(anyPerp(D)) + ')') + ')'); prof = w.add('IFCCIRCLEPROFILEDEF(.AREA.,$,' + pos2(0, 0) + ',' + R(r) + ')'); }
        else {
          const { loop, r0, r1 } = s.solid, sg = Math.sign(s.r[0] * s.q[1] - s.r[1] * s.q[0]); deep = r1 - r0;
          olp = w.add('IFCLOCALPLACEMENT(' + lp + ',' + w.add('IFCAXIS2PLACEMENT3D(' + w.pt([s.r[0] * r0, s.r[1] * r0 + part.voff, 0]) + ',' + w.dir([s.r[0], s.r[1], 0]) + ',' + w.dir([0, 0, 1]) + ')') + ')');   // the outline's x along the part
          const l = sg > 0 ? loop.map(([x, y, b]) => [x, -y, ...(b ? [-b] : [])]) : loop; prof = w.add('IFCARBITRARYCLOSEDPROFILEDEF(.AREA.,$,' + loopCurve(l) + ')');
        }
        const op = w.add('IFCOPENINGELEMENT(' + S(seed('cut' + part.id + ':' + i)) + ",$,'Cut',$,$," + olp + ',' + shape([extrude(prof, deep)]) + ',$,.OPENING.)');   // i18n-ignore (IFC element name, a data format)
        const { id: _i, conn: _c, ...said } = c; voids.push([id, op, 'cut' + part.id + ':' + i]); psets.push([op, [['CutShape', 'IFCTEXT', JSON.stringify(said)]]]);
        return;
      }
      if (isPartCut(c)) {   // a slot in a tube: seen along the plate that goes in it, through one wall or both
        const s = shapeOfCut(c, part), R0 = Math.hypot(p.width, p.depth) / 2 + 1, one = s.sides.length === 1, from = one && s.sides[0] > 0 ? 0 : -R0, deep = one ? R0 : 2 * R0;
        const over = s.open ? s.width + 1 : 0, x0 = s.open === 'start' ? s.x0 - over : s.x0, x1 = s.open === 'end' ? s.x1 + over : s.x1, long = x1 - x0;   // past the end, so nothing is left there
        const at = [s.q[0] * s.y + s.r[0] * from, s.q[1] * s.y + s.r[1] * from + part.voff, (x0 + x1) / 2];
        const olp = w.add('IFCLOCALPLACEMENT(' + lp + ',' + w.add('IFCAXIS2PLACEMENT3D(' + w.pt(at) + ',' + w.dir([s.r[0], s.r[1], 0]) + ',' + w.dir([0, 0, 1]) + ')') + ')');
        const prof = s.pts ? w.add('IFCARBITRARYCLOSEDPROFILEDEF(.AREA.,$,' + loopCurve(s.pts.map(([x, y]) => [(x <= s.x0 && s.open === 'start' ? x0 : x >= s.x1 && s.open === 'end' ? x1 : x) - (x0 + x1) / 2, (s.y - y) * Math.sign(s.r[0] * s.q[1] - s.r[1] * s.q[0])])) + ')') : s.round ? w.add('IFCARBITRARYCLOSEDPROFILEDEF(.AREA.,$,' + loopCurve(slotLoop({ x: 0, y: 0, d: s.width, slot: { run: long - s.width, a: 0 } })) + ')') : w.add('IFCRECTANGLEPROFILEDEF(.AREA.,$,' + pos2(0, 0) + ',' + R(long) + ',' + R(s.width) + ')');
        const op = w.add('IFCOPENINGELEMENT(' + S(seed('slot' + part.id + ':' + i)) + ",$,'Slot',$,$," + olp + ',' + shape([extrude(prof, deep)]) + ',$,.OPENING.)');
        voids.push([id, op, 'slot' + part.id + ':' + i]);
        return;
      }
      if (c.kind !== 'cope') return;
      if (rolled) {   // it follows the bend
        const B = copeBody(part, c, rw), olp = w.add('IFCLOCALPLACEMENT(' + lp + ',' + w.add('IFCAXIS2PLACEMENT3D(' + w.pt([0, 0, 0]) + ',$,$)') + ')');
        const op = w.add('IFCOPENINGELEMENT(' + S(seed('cope' + part.id + ':' + i)) + ",$,'Cope',$,$," + olp + ',' + shape(B.items, B.type) + ',$,.OPENING.)');
        voids.push([id, op, 'cope' + part.id + ':' + i]); psets.push([op, [['Cope', 'IFCTEXT', copeSaid(part, c)]]]);
        return;
      }
      const sg = c.side === 'top' ? 1 : -1;
      if (copeSloped(c)) {   // a cut at an angle: the notch seen from the side (part x, v), extruded across the width
        const h = p.depth / 2, x0 = c.end === 'start' ? -1 : part.length - c.length, x1 = c.end === 'start' ? c.length : part.length + 1;
        const cutV = (x) => sg * (h - copeDepthAt(c, c.end === 'start' ? x : part.length - x)), out = sg * (h + 1);
        const loop = [[x0, out], [x1, out], [x1, cutV(x1)], [x0, cutV(x0)]].map(([x, v]) => [x, -v]);   // the profile's y is −v (axis u × reference x)
        const prof = w.add('IFCARBITRARYCLOSEDPROFILEDEF(.AREA.,$,' + loopCurve(loop) + ')');
        const olp = w.add('IFCLOCALPLACEMENT(' + lp + ',' + w.add('IFCAXIS2PLACEMENT3D(' + w.pt([-(p.width + 2) / 2, part.voff, 0]) + ',' + DX + ',' + DZ + ')') + ')');
        const op = w.add('IFCOPENINGELEMENT(' + S(seed('cope' + part.id + ':' + i)) + ",$,'Cope',$,$," + olp + ',' + shape([extrude(prof, p.width + 2)]) + ',$,.OPENING.)');
        voids.push([id, op, 'cope' + part.id + ':' + i]);
        return;
      }
      const vC = part.voff + sg * (p.depth / 2 - c.depth / 2 + 0.5);
      const x0 = c.end === 'start' ? -1 : part.length - c.length;
      const olp = w.add('IFCLOCALPLACEMENT(' + lp + ',' + w.add('IFCAXIS2PLACEMENT3D(' + w.pt([0, vC, x0]) + ',$,$)') + ')');
      const rect = w.add('IFCRECTANGLEPROFILEDEF(.AREA.,$,' + pos2(0, 0) + ',' + R(p.width + 2) + ',' + R(c.depth + 1) + ')');
      const op = w.add('IFCOPENINGELEMENT(' + S(seed('cope' + part.id + ':' + i)) + ",$,'Cope',$,$," + olp + ',' + shape([extrude(rect, c.length + 1)]) + ',$,.OPENING.)');
      voids.push([id, op, 'cope' + part.id + ':' + i]);
    });
  }
  writing = '';
  for (const [el, op, k] of voids) w.add('IFCRELVOIDSELEMENT(' + S(seed('void' + k)) + ',$,$,$,' + el + ',' + op + ')');

  // shear studs, before the assemblies: those welded in the shop go in theirs
  const shopStudIds = new Map(), round = new Map();   // round: one circle for each size, whoever has it
  const circle = (r) => round.get(r) || round.set(r, w.add('IFCCIRCLEPROFILEDEF(.AREA.,$,' + pos2(0, 0) + ',' + R(r) + ')')).get(r);
  for (const [pid, q] of built.studs || []) {
    const part = built.byId.get(pid), s = q.spec, head = STUD_HEADS[s.d], list = [];
    if (!elementOf.has(pid)) continue;
    q.at.forEach((a, i) => {
      const { foot, up } = studPoint(part, q, a), st = storeyFor(foot[2]), lp = place(st, foot, up, part.frame.x);
      const cap = w.add('IFCEXTRUDEDAREASOLID(' + circle(head.D / 2) + ',' + w.add('IFCAXIS2PLACEMENT3D(' + w.pt([0, 0, s.length - head.T]) + ',$,$)') + ',' + DZ + ',' + R(head.T) + ')');
      const id = w.add('IFCMECHANICALFASTENER(' + S(seed('stud' + pid + ':' + i)) + ',$,' + S('Shear stud ' + s.d + ' x ' + s.length) + ',$,' + S('Shear stud, ' + s.where) + ',' + lp + ',' + shape([extrude(circle(s.d / 2), s.length - head.T), cap]) + ',' + S(pid) + ',' + R(s.d) + ',' + R(s.length) + ',.STUDSHEARCONNECTOR.)');   // i18n-ignore (IFC element name, a data format)
      if (s.where === 'shop') list.push(id); else st.contents.push(id);
    });
    if (list.length) shopStudIds.set(pid, list);
  }

  // welds put in by hand: a fastener along its line, the two parts it joins, and its definition; before the assemblies, as the studs, for those made in the shop
  const shopWelds = new Map();
  for (const h of built.welds) {
    if (!h.hand) continue;
    const def = (state.welds || []).find((x) => x.id === h.hand), ends = h.between.map((id) => elementOf.get(id)), at = built.handWelds?.get(h.hand);
    if (!def || !at || ends.includes(undefined)) continue;
    writing = h.hand;
    const o = h.path[0], st = storeyFor(o[2]), lp = place(st, o, [0, 0, 1], [1, 0, 0]), rel = (p) => p.map((v, k) => v - o[k]);
    const bodies = runLines(at).filter((l) => lengthOf(l) > 0.5).map((l) => w.add('IFCSWEPTDISKSOLID(' + w.add('IFCPOLYLINE((' + l.map((p) => w.pt(rel(p))).join(',') + '))') + ',' + R(Math.max(1, (h.size || h.groove?.throat || h.groove?.depth || h.thick || 6) / 2)) + ',$,$,$)'));
    const label = 'Weld ' + h.kind + (h.size ? ' ' + R(h.size).replace(/\.$/, '') : '');   // i18n-ignore (IFC element name, a data format)
    const id = w.add('IFCFASTENER(' + S(seed('hweld' + h.hand)) + ',$,' + S(label) + ',$,' + S(h.kind) + ',' + lp + ',' + (bodies.length ? shape(bodies, 'AdvancedSweptSolid') : '$') + ',' + S(h.hand) + ',.WELD.)');
    w.add('IFCRELCONNECTSWITHREALIZINGELEMENTS(' + S(seed('rel-hweld' + h.hand)) + ',$,$,$,$,' + ends[0].id + ',' + ends[1].id + ',(' + id + "),'Weld')");
    const { id: _id, on: _on, at: _at, ...said } = def, main = marks.asmOf.get(h.between[0]);
    asmPsets.push([id, 'hweld' + h.hand, [['WeldKind', 'IFCLABEL', h.kind], ...(h.size ? [['WeldSize', 'IFCLENGTHMEASURE', h.size]] : []), ...(h.length > 0 ? [['WeldLength', 'IFCLENGTHMEASURE', h.length]] : []), ['WeldMadeIn', 'IFCLABEL', h.field ? 'field' : 'shop'],
      ['WeldDefinition', 'IFCTEXT', JSON.stringify(said)], ['WeldPath', 'IFCTEXT', JSON.stringify(h.path.map((p) => rel(p).map((v) => Math.round(v * 1000) / 1000)))]]]);
    if (!h.field && main && main === marks.asmOf.get(h.between[1])) { if (!shopWelds.has(main)) shopWelds.set(main, []); shopWelds.get(main).push(id); } else st.contents.push(id);
  }

  // assemblies: a member with plates or studs welded to it; those of a stair with flights and landings go in them
  const stairs = stairsOut(state, built), subsOf = new Map();   // a main part → the parts welded to it, in the order they are built
  for (const p of built.parts) { const a = marks.asmOf.get(p.id); if (a !== p.id) (subsOf.get(a) || subsOf.set(a, []).get(a)).push(p); }
  for (const a of marks.assemblies) {
    for (const mainId of a.ids) {
      const subs = subsOf.get(mainId) || [];
      const main = elementOf.get(mainId);
      const pegs = [...(shopStudIds.get(mainId) || []), ...(shopWelds.get(mainId) || [])];
      const rail = railKind(built.byId.get(mainId));   // a railing of a stair, or by itself: an IfcRailing made of its pieces
      if (!rail && !subs.length && !pegs.length) { if (!stairs?.take(mainId, main.id)) main.st.contents.push(main.id); continue; }
      const asm = rail ? w.add('IFCRAILING(' + S(seed('asm' + mainId)) + ',$,' + S(a.mark) + ',$,$,' + w.add('IFCLOCALPLACEMENT(' + main.st.lp + ',' + WCS + ')') + ',$,' + S(a.mark) + ',.' + rail + '.)') : w.add('IFCELEMENTASSEMBLY(' + S(seed('asm' + mainId)) + ',$,' + S(a.mark) + ",$,'Assembly'," + w.add('IFCLOCALPLACEMENT(' + main.st.lp + ',' + WCS + ')') + ',$,' + S(a.mark) + ',.FACTORY.,.NOTDEFINED.)');
      w.add('IFCRELAGGREGATES(' + S(seed('rel-asm' + mainId)) + ',$,$,$,' + asm + ',(' + [main.id, ...subs.map((s) => elementOf.get(s.id).id), ...pegs].join(',') + '))');
      if (!stairs?.take(mainId, asm)) main.st.contents.push(asm);
      // FX.1152: a built-up beam says so on its assembly, with the depths at both ends (the import reads the plates' own sets)
      const mrec = memberRec.get(built.byId.get(mainId)?.member);
      if (mrec?.builtup) {
        const bu = mrec.builtup, bot = (state.members || []).find((q) => q.attach === mrec.id && q.role === 'bottom');
        asmPsets.push([asm, 'asm' + mainId, [['AssemblyMark', 'IFCLABEL', a.mark], ['BuiltUpBeam', 'IFCLABEL', 'tapered welded I-beam'],   // i18n-ignore (an IFC property value, a data format)
          ['WebDepthStart', 'IFCLENGTHMEASURE', bu.d0], ['WebDepthEnd', 'IFCLENGTHMEASURE', bu.d1],
          ['FlangeWidth', 'IFCLENGTHMEASURE', bu.bf], ['FlangeThickness', 'IFCLENGTHMEASURE', bu.tf], ['WebThickness', 'IFCLENGTHMEASURE', bu.tw], ...(bot?.weld > 0 ? [['WeldKind', 'IFCLABEL', 'fillet'], ['WeldSize', 'IFCLENGTHMEASURE', bot.weld]] : [])]]);   // i18n-ignore (IFC property values, a data format)
      }
    }
  }

  writing = '';
  stairs?.write({ w, S, R, seed, storeyFor, place });

  // fasteners
  /** Its shank; with its head, washer and nut when their sizes are its standard's (bolt-size.js). The shank is first: what a reader takes the bolt from. */
  const boltItems = (b, lift) => {
    const disc = (d) => w.add('IFCCIRCLEPROFILEDEF(.AREA.,$,' + pos2(0, 0) + ',' + R(d / 2) + ')'), H = hardware(b); if (!H) return [extrude(disc(b.d), b.length)];
    const rod = b.kind === 'ANCHORBOLT', out = lift + (b.pack?.nut || 0), k = [b.kind, b.d, b.length, b.grade, rod ? b.proj : b.grip, out, rod && b.level > 0 ? b.level : 0, b.plateWasher ? 1 : 0, ...(b.lock ? [2] : [])].join('|'); if (kept.has(k)) return kept.get(k);
    const hex = w.add('IFCARBITRARYCLOSEDPROFILEDEF(.AREA.,$,' + loopCurve(Array.from({ length: 6 }, (_, i) => [H.corners / 2 * Math.cos(i * Math.PI / 3), H.corners / 2 * Math.sin(i * Math.PI / 3)])) + ')'), wash = H.washer ? disc(H.washerOd) : null, items = [extrude(disc(b.d), b.length)];
    if (!rod) { items.push(extrude(hex, H.head, -H.head)); if (b.grip > 0) items.push(extrude(wash, H.washer, b.grip + out), extrude(hex, H.nut, b.grip + out + H.washer)); }
    else if (b.proj > 0) { const t = wash && !b.plateWasher ? H.washer : 0; if (t) items.push(extrude(wash, t, b.proj - t)); items.push(extrude(hex, H.nut, b.proj - t - H.nut)); if (b.lock) items.push(extrude(hex, H.nut, b.proj - t - 2 * H.nut)); if (b.level > 0) { if (wash) items.push(extrude(wash, H.washer, b.level)); items.push(extrude(hex, H.nut, b.level + H.washer)); } }
    kept.set(k, items); return items;
  };
  const boltNo = new Map(), kept = new Map();   // kept: the solids of the bolts that are the same, written once   // numbered within its own connection or stair, so a change to another one leaves its id as it was
  const some = built.whole && new Set(built.bolts);   // some of the job (scope.js): a bolt keeps the id it has in the file of all of it
  (built.whole?.built || built).bolts.forEach((b) => {
    const by = b.conn || b.loose || b.stair, i = boltNo.get(by) || 0;
    boltNo.set(by, i + 1);
    if (some && !some.has(b)) return;
    const st = storeyFor(Math.min(b.head[2], b.head[2] + b.axis[2] * b.length));
    const lift = b.pack?.head || 0, lp = place(st, lift ? b.head.map((v, k) => v - b.axis[k] * lift) : b.head, b.axis, anyPerp(b.axis));   // washers over a slot lift its head off the steel
    const label = (b.kind === 'ANCHORBOLT' ? 'Anchor rod ' : 'Bolt ') + b.d + ' x ' + b.length + (b.std && b.kind === 'BOLT' && inchLength(b) ? ' (' + inchLength(b) + ')' : '') + ' ' + b.grade;   // i18n-ignore (IFC element name, a data format)
    const id = w.add('IFCMECHANICALFASTENER(' + S(seed('bolt' + by + ':' + i)) + ',$,' + S(label) + ',$,' + S(b.grade) + ',' + lp + ',' + shape(boltItems(b, lift)) + ',$,' + R(b.d) + ',' + R(b.length) + ',' + E(b.kind) + ')');
    st.contents.push(id);
  });

  // FX.1358: fillet welds along plate edges: IfcFastener (.WELD.), a swept disk along the edge
  for (const ew of state.edgeWelds || []) {
    const part = built.byId.get(ew.on), path = part && edgeWeldPath(part, ew);
    if (!path) continue;
    const st = storeyFor(Math.min(...path.pts.map((p) => p[2])));
    const list = w.add('IFCCARTESIANPOINTLIST3D((' + path.pts.map((p) => '(' + [p[0], p[1], p[2] - st.lv.z].map(R).join(',') + ')').join(',') + '))');
    const disk = w.add('IFCSWEPTDISKSOLID(' + w.add('IFCINDEXEDPOLYCURVE(' + list + ',$,.F.)') + ',' + R(ew.size / 2) + ',$,$,$)');
    const lp = w.add('IFCLOCALPLACEMENT(' + st.lp + ',' + w.add('IFCAXIS2PLACEMENT3D(' + O + ',$,$)') + ')');
    const id = w.add('IFCFASTENER(' + S(seed('edgeweld' + ew.id)) + ',$,' + S('Fillet weld ' + ew.size + ' mm') + ",$,'fillet'," + lp + ',' + shape([disk], 'AdvancedSweptSolid') + ',$,.WELD.)');   // i18n-ignore (IFC element name, a data format)
    st.contents.push(id);
    psets.push([id, [['WeldKind', 'IFCLABEL', 'fillet'], ['WeldSize', 'IFCLENGTHMEASURE', ew.size], ['WeldLength', 'IFCLENGTHMEASURE', path.length], ['WeldSide', 'IFCLABEL', ew.side], ['WeldedTo', 'IFCLABEL', marks.partMark.get(ew.on) || '']]]);   // i18n-ignore (IFC property values, a data format)
  }

  // footings and their bars
  for (const ft of built.footings) {
    const f = ft.f, rot = (f.rotation || 0) * Math.PI / 180;
    const st = storeyFor(f.top - f.H);
    const lp = place(st, [f.x, f.y, f.top - f.H], [0, 0, 1], [Math.cos(rot), Math.sin(rot), 0]);
    const rect = w.add('IFCRECTANGLEPROFILEDEF(.AREA.,$,' + pos2(0, 0) + ',' + R(f.L) + ',' + R(f.B) + ')');
    const fmark = marks.footingMark?.get(f.id) || f.id;
    const peds = (f.peds || []).map((p) => extrude(w.add('IFCRECTANGLEPROFILEDEF(.AREA.,$,' + pos2(p.x, p.y) + ',' + R(p.w) + ',' + R(p.d) + ')'), p.h, f.H));   // its pedestals, on its top
    const fid = w.add('IFCFOOTING(' + S(seed('footing' + f.id)) + ',$,' + S('Footing ' + fmark) + ',$,' + S(f.concrete) + ',' + lp + ',' + shape([extrude(rect, f.H), ...peds]) + ',' + S(fmark) + ',.PAD_FOOTING.)');
    st.contents.push(fid);
    if (!materials.has('Concrete ' + f.concrete)) materials.set('Concrete ' + f.concrete, []);
    materials.get('Concrete ' + f.concrete).push(fid);
    (ft.pockets || []).forEach((P) => {   // the pocket a shear lug goes in
      const pit = w.add('IFCRECTANGLEPROFILEDEF(.AREA.,$,' + pos2(0, 0) + ',' + R(P.long) + ',' + R(P.wide) + ')');
      const op = w.add('IFCOPENINGELEMENT(' + S(seed('pocket' + f.id + ':' + P.conn)) + ",$,'Shear lug pocket',$,$," + place(st, [P.at[0], P.at[1], P.bottom], [0, 0, 1], [P.way[0], P.way[1], 0]) + ',' + shape([extrude(pit, P.top - P.bottom + 1)]) + ',$,.OPENING.)');
      w.add('IFCRELVOIDSELEMENT(' + S(seed('voidpocket' + f.id + ':' + P.conn)) + ',$,$,$,' + fid + ',' + op + ')');
    });
    const markList = schedule?.byFooting.get(f.id) || [];          // same order as footingBars
    ft.bars.forEach((g, gi) => {
      const b = BARS.get(g.bar);
      g.sets.forEach((set, si) => {
        const segs = barSegs(g, set);
        const pts = [segs[0].a];
        const idx = [];
        for (const sg of segs) {
          const i0 = pts.length;
          if (sg.k === 'L') { pts.push(sg.b); idx.push('IFCLINEINDEX((' + i0 + ',' + (i0 + 1) + '))'); }
          else { pts.push(sg.m, sg.b); idx.push('IFCARCINDEX((' + i0 + ',' + (i0 + 1) + ',' + (i0 + 2) + '))'); }
        }
        const rel = pts.map((p) => [p[0], p[1], p[2] - st.lv.z]);
        const list = w.add('IFCCARTESIANPOINTLIST3D((' + rel.map((p) => '(' + p.map(R).join(',') + ')').join(',') + '))');
        const curve = w.add('IFCINDEXEDPOLYCURVE(' + list + ',(' + idx.join(',') + '),.F.)');
        const disk = w.add('IFCSWEPTDISKSOLID(' + curve + ',' + R(b.db / 2) + ',$,$,$)');
        const blp = w.add('IFCLOCALPLACEMENT(' + st.lp + ',' + w.add('IFCAXIS2PLACEMENT3D(' + O + ',$,$)') + ')');
        const mk = markList[gi]?.mark || '';
        const id = w.add('IFCREINFORCINGBAR(' + S(seed('bar' + f.id + ':' + gi + ':' + si)) + ',$,' + S(mk + ' ' + g.bar) + ',' + S(g.role) + ',' + S(g.shape) + ',' + blp + ',' + shape([disk], 'AdvancedSweptSolid') + ',' + S(mk) + ",$," + R(b.db) + ',' + R(b.area) + ',' + R(g.length) + ',.MAIN.,.TEXTURED.)');
        st.contents.push(id);
      });
    });
  }

  // reinforced concrete (0.9 RC.1, rc-detail.js): beams, columns, slabs, walls (openings as IfcOpeningElement) with their bars aggregated to
  // them (IfcRelAggregates), each IfcReinforcingBar an IfcSweptDiskSolid along an IfcIndexedPolyCurve (lines + true arcs at the bends); the
  // element's DetailCraft definition in the "DetailCraft" property set (property Definition), so DetailCraft reads its own export back as the same element.
  // Bars read from another file (loose bars) go out as they came in, in their storey.
  const rcb = built.rc; let barDoor = null;   // barDoor: how a bar is written, for the walls of pieces
  if (rcb) {
    const decked = deckedSlabs(state, built);
    const barCurve = (pts, rc, st) => {
      const rel = (p) => [p[0], p[1], p[2] - st.lv.z];
      if (!Array.isArray(rc) && !(rc > 0.01)) return w.add('IFCINDEXEDPOLYCURVE(' + w.add('IFCCARTESIANPOINTLIST3D((' + pts.map((p) => '(' + rel(p).map(R).join(',') + ')').join(',') + '))') + ',$,.F.)');
      const segs = rcSegments(pts, rc), list = [segs[0].a], idx = [];
      for (const g of segs) {
        const i0 = list.length;
        // MW.1645: a sharp corner has no arc and a piece that ends on an arc no straight after it
        if (g.k === 'L' ? segs.length > 1 && Math.hypot(g.b[0] - g.a[0], g.b[1] - g.a[1], g.b[2] - g.a[2]) < 0.001 : g.r < 0.01) continue;
        if (g.k === 'L') { list.push(g.b); idx.push('IFCLINEINDEX((' + i0 + ',' + (i0 + 1) + '))'); }
        else { list.push(g.m, g.b); idx.push('IFCARCINDEX((' + i0 + ',' + (i0 + 1) + ',' + (i0 + 2) + '))'); }
      }
      return w.add('IFCINDEXEDPOLYCURVE(' + w.add('IFCCARTESIANPOINTLIST3D((' + list.map((p) => '(' + rel(p).map(R).join(',') + ')').join(',') + '))') + ',(' + idx.join(',') + '),.F.)');
    };
    const PRED_BAR = { stir: '.LIGATURE.', tie: '.LIGATURE.', cross: '.LIGATURE.', hoop: '.LIGATURE.', edge: '.EDGE.', 'edge-tie': '.LIGATURE.', 'mas-kt': '.LIGATURE.', 'mas-dt': '.LIGATURE.' };
    const writeBar = (g, pts, st, key, mark, desc) => {
      const b = rcBarOf(g.bar);
      const disk = w.add('IFCSWEPTDISKSOLID(' + barCurve(pts, g.rc, st) + ',' + R(b.db / 2) + ',$,$,$)');
      const blp = w.add('IFCLOCALPLACEMENT(' + st.lp + ',' + w.add('IFCAXIS2PLACEMENT3D(' + O + ',$,$)') + ')');
      const len = g.length;
      return w.add('IFCREINFORCINGBAR(' + S(seed(key)) + ',$,' + S((mark ? mark + ' ' : '') + g.bar) + ',' + S(desc) + ',' + S(g.shape) + ',' + blp + ',' + shape([disk], 'AdvancedSweptSolid') + ',' + S(mark) + ',$,' + R(b.db) + ',' + R(b.area) + ',' + R(len) + ',' + (PRED_BAR[g.role.replace(/:.*$/, '')] || '.MAIN.') + ',.TEXTURED.)');
    };
    barDoor = writeBar;
    // MW.1656: an end fitting is an element of its own (IfcDiscreteAccessory) tied to its bar by IfcRelConnectsElements, with the typed
    // sizes as properties. Its body: a sleeve, a marked thread or a square plate, from the bar diameter where a size is not typed.
    const FIT_NAME = { threaded: 'THREADED_END', coupler: 'COUPLER', headed: 'HEADED_END' };
    const writeFit = (g, f, pts, st, barId, key) => {
      const db = rcBarOf(g.bar).db, n = pts.length, p = f.end ? pts[n - 1] : pts[0], q = f.end ? pts[n - 2] : pts[1];
      const l = Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) || 1, d = [(p[0] - q[0]) / l, (p[1] - q[1]) / l, (p[2] - q[2]) / l];
      const long = f.kind === 'headed' ? f.thick || db : f.length || 2 * db, back = f.kind === 'threaded' ? long : f.kind === 'coupler' ? long / 2 : 0;
      const o = [p[0] - d[0] * back, p[1] - d[1] * back, p[2] - d[2] * back - st.lv.z];
      const u = Math.abs(d[2]) < 0.9 ? [-d[1], d[0], 0] : [1, 0, 0], ul = Math.hypot(...u), pt = (v) => w.add('IFCCARTESIANPOINT((' + v.map(R).join(',') + '))'), dir = (v) => w.add('IFCDIRECTION((' + v.map(R).join(',') + '))');
      const place = w.add('IFCAXIS2PLACEMENT3D(' + pt(o) + ',' + dir(d) + ',' + dir(u.map((v) => v / ul)) + ')');
      const at2 = w.add('IFCAXIS2PLACEMENT2D(' + w.add('IFCCARTESIANPOINT((0.,0.))') + ',$)');
      const side = f.side || 3 * db;
      const prof = f.kind === 'headed' ? w.add('IFCRECTANGLEPROFILEDEF(.AREA.,$,' + at2 + ',' + R(side) + ',' + R(side) + ')')
        : w.add('IFCCIRCLEPROFILEDEF(.AREA.,$,' + at2 + ',' + R(f.kind === 'coupler' ? (f.dia || 1.6 * db) / 2 : db * 0.62) + ')');
      const solid = w.add('IFCEXTRUDEDAREASOLID(' + prof + ',' + place + ',' + dir([0, 0, 1]) + ',' + R(long) + ')');
      const blp = w.add('IFCLOCALPLACEMENT(' + st.lp + ',' + w.add('IFCAXIS2PLACEMENT3D(' + O + ',$,$)') + ')');
      const id = w.add('IFCDISCRETEACCESSORY(' + S(seed(key)) + ',$,' + S(FIT_NAME[f.kind] + ' ' + g.bar) + ',$,' + S(FIT_NAME[f.kind]) + ',' + blp + ',' + shape([solid], 'SweptSolid') + ',$,.USERDEFINED.)');
      st.contents.push(id);
      w.add('IFCRELCONNECTSELEMENTS(' + S(seed(key + 'rel')) + ',$,$,$,$,' + barId + ',' + id + ')');
      const props = [['Fitting', 'IFCLABEL', f.kind], ['BarSize', 'IFCLABEL', g.bar], ...[['Length', f.length], ['OuterDiameter', f.dia], ['PlateSide', f.side], ['PlateThickness', f.thick], ['CutLengthAllowance', f.allow]].filter(([, v]) => v !== undefined).map(([k, v]) => [k, 'IFCREAL', v])];
      psets.push([id, props]);
    };
    const CLS = { beam: ['IFCBEAM', '.BEAM.'], column: ['IFCCOLUMN', '.COLUMN.'], slab: ['IFCSLAB', '.FLOOR.'], wall: ['IFCWALL', '.STANDARD.'] };
    for (const it of rcb.items) {
      const el = it.el, B = it.res.body, [a, bsz, c] = B.size;
      const zs = [0, 1].flatMap((i) => [0, 1].flatMap((j) => [0, 1].map((k) => B.o[2] + B.ex[2] * a * i + B.ey[2] * bsz * j + B.ez[2] * c * k)));
      const st = storeyFor(Math.min(...zs));
      let lp, solid; const arc = isArc(el) ? geoOf(el) : null, sector = arc && ((s0, s1, d) => w.add('IFCARBITRARYCLOSEDPROFILEDEF(.AREA.,$,' + loopCurve(sectorOf(arc)(s0, s1, d)) + ')'));
      if (arc) {   // its plan, with true arcs, from the center of the arc, pushed up
        lp = place(st, [arc.c[0], arc.c[1], el.z0], [0, 0, 1], [1, 0, 0]); solid = extrude(sector(0, arc.L, el.t / 2), el.z1 - el.z0);
      } else if (el.kind === 'beam' && B.profile) {   // MW.1506: a dapped beam: the notched side profile extruded across the width
        lp = place(st, el.a, B.ex, B.ey);
        // in the beam's placement: X across, Y up, Z along. The solid's own axes: x along the beam, y up, extruded toward -X from the +w/2 face.
        const pos = w.add('IFCAXIS2PLACEMENT3D(' + w.pt([el.w / 2, 0, 0]) + ',' + w.add('IFCDIRECTION((-1.,0.,0.))') + ',' + w.add('IFCDIRECTION((0.,0.,1.))') + ')');
        const prof = w.add('IFCARBITRARYCLOSEDPROFILEDEF(.AREA.,$,' + w.add('IFCPOLYLINE((' + [...B.profile, B.profile[0]].map(([x, z]) => w.add('IFCCARTESIANPOINT((' + R(x) + ',' + R(z) + '))')).join(',') + '))') + ')');
        solid = w.add('IFCEXTRUDEDAREASOLID(' + prof + ',' + pos + ',' + DZ + ',' + R(el.w) + ')');
      } else if (el.kind === 'beam') {   // extruded along the beam (profile X across, Y up), as a beam is
        lp = place(st, el.a, B.ex, B.ey);
        solid = extrude(w.add('IFCRECTANGLEPROFILEDEF(.AREA.,$,' + pos2(0, -el.h / 2) + ',' + R(el.w) + ',' + R(el.h) + ')'), a);
      } else if (el.kind === 'column') {
        lp = place(st, [el.x, el.y, el.z0], [0, 0, 1], B.ex);
        solid = extrude(w.add('IFCRECTANGLEPROFILEDEF(.AREA.,$,' + pos2(0, 0) + ',' + R(el.w) + ',' + R(el.d) + ')'), c);
      } else {   // a slab or a wall: the panel through its thickness
        lp = place(st, B.o, B.ez, B.ex);
        solid = extrude(B.ring ? w.add('IFCARBITRARYCLOSEDPROFILEDEF(.AREA.,$,' + w.add('IFCPOLYLINE((' + [...B.ring, B.ring[0]].map((p) => w.pt(p)).join(',') + '))') + ')')   // with a sloped top, or by points
          : w.add('IFCRECTANGLEPROFILEDEF(.AREA.,$,' + pos2(a / 2, bsz / 2) + ',' + R(a) + ',' + R(bsz) + ')'), c);
      }
      const label = rcb.labels.get(el.id) || el.kind;
      const mat = 'Concrete ' + rcb.settings.fc + ' MPa';
      const [cls, pred] = CLS[el.kind];
      const hid = w.add(cls + '(' + S(seed('rc' + el.id)) + ',$,' + S(label) + ',$,' + S(mat) + ',' + lp + ',' + shape([solid]) + ',' + S(label) + ',' + pred + ')');
      st.contents.push(hid);
      if (!materials.has(mat)) materials.set(mat, []);
      materials.get(mat).push(hid);
      const { id: _id, ...def } = el;
      // MW.1506: the dapped ends and corbels placed on this member travel in its definition, so DetailCraft rebuilds them
      const hostedRecs = { dap: (state.dappedEnds || []).filter((r) => r.host?.el === el.id), corbel: (state.corbels || []).filter((r) => r.host?.el === el.id) };
      const withPlaced = hostedRecs.dap.length || hostedRecs.corbel.length ? { placed: hostedRecs } : {};
      // a sloped top, an outline and an arc go under a name of their own: a build before them looks at no version here, and would make a level wall, a rectangle and a straight wall of them
      psets.push([hid, [['Definition', 'IFCTEXT', JSON.stringify({ format: arc ? 'detailcraft-rc-arc' : shaped(el) ? 'detailcraft-rc-shape' : 'detailcraft-rc', version: 1, element: def, settings: rcb.settings, ...withPlaced })], ['Phase', 'IFCINTEGER', el.phase || 1], ...(decked.has(el.id) ? [['DeckRibs', 'IFCLABEL', 'not shown: the slab is drawn solid down to the underside of the deck']] : [])]]);   // i18n-ignore (IFC property values, a data format)
      const voided = (op, i) => voidsRc.push([hid, op, 'rcopen' + el.id + ':' + i]);
      if (arc) el.open.forEach((o, i) => voided(w.add('IFCOPENINGELEMENT(' + S(seed('rcopen' + el.id + ':' + i)) + ",$,'Opening',$,$," + w.add('IFCLOCALPLACEMENT(' + lp + ',' + w.add('IFCAXIS2PLACEMENT3D(' + w.pt([0, 0, 0]) + ',$,$)') + ')') + ',' + shape([extrude(sector(o.at, o.at + o.w, el.t / 2 + 10), o.h, o.sill)]) + ',$,.OPENING.)'), i));   // i18n-ignore (IFC element name, a data format); 10 past both faces
      else (B.openings || []).forEach(([u0, v0, u1, v1], i) => {
        const olp = w.add('IFCLOCALPLACEMENT(' + lp + ',' + w.add('IFCAXIS2PLACEMENT3D(' + w.pt([(u0 + u1) / 2, (v0 + v1) / 2, -1]) + ',$,$)') + ')');
        const rect = w.add('IFCRECTANGLEPROFILEDEF(.AREA.,$,' + pos2(0, 0) + ',' + R(u1 - u0) + ',' + R(v1 - v0) + ')');
        const op = w.add('IFCOPENINGELEMENT(' + S(seed('rcopen' + el.id + ':' + i)) + ",$,'Opening',$,$," + olp + ',' + shape([extrude(rect, c + 2)]) + ',$,.OPENING.)');
        voided(op, i);
      });
      const markOf = new Map((schedule?.byElement?.get(el.id) || []).map((m) => [m.group, m.mark]));
      const barIds = [];
      it.res.groups.forEach((g, gi) => g.polys.forEach((pts, pi) => barIds.push(writeBar(g, pts, st, 'rcbar' + el.id + ':' + gi + ':' + pi, markOf.get(g) || '', g.role))));
      // MW.1506: a corbel is its own element (IfcBuildingElementProxy, object type CORBEL) aggregated with its column, its pad a second solid
      const corbels = new Map();
      for (const q of el.kind === 'column' ? B.solids || [] : []) { if (!corbels.has(q.id)) corbels.set(q.id, []); corbels.get(q.id).push(q); }
      for (const [cid, parts] of corbels) {
        const n = parts[0].u, side = parts[0].w;
        const clp = place(st, [parts[0].o[0], parts[0].o[1], 0], [-side[0], -side[1], 0], n);
        const solids = parts.map((q) => {
          const prof = w.add('IFCARBITRARYCLOSEDPROFILEDEF(.AREA.,$,' + w.add('IFCPOLYLINE((' + [...q.pts, q.pts[0]].map(([x, z]) => w.add('IFCCARTESIANPOINT((' + R(x) + ',' + R(z - st.lv.z) + '))')).join(',') + '))') + ')');
          return extrude(prof, q.width, -q.width / 2);
        });
        const name = (state.corbels || []).find((r) => r.id === cid)?.name || 'Corbel';
        const pid = w.add('IFCBUILDINGELEMENTPROXY(' + S(seed('rccorbel' + el.id + ':' + cid)) + ',$,' + S(name) + ',$,' + S('CORBEL') + ',' + clp + ',' + shape(solids) + ',$,.USERDEFINED.)');
        if (!materials.has(mat)) materials.set(mat, []);
        materials.get(mat).push(pid);
        barIds.push(pid);
      }
      if (barIds.length) w.add('IFCRELAGGREGATES(' + S(seed('rel-rc' + el.id)) + ',$,$,$,' + hid + ',(' + barIds.join(',') + '))');
    }
    const looseMarks = new Map((schedule?.byElement?.get('loose') || []).map((m) => [m.group, m.mark]));
    for (const g of rcb.loose) g.polys.forEach((pts, i) => {
      const st = storeyFor(Math.min(...pts.map((p) => p[2])));
      st.contents.push(writeBar(g, pts, st, 'loose' + g.ids[i], looseMarks.get(g) || g.mark || '', g.hostName || 'loose'));
    });
    // MW.1513: bars placed by hand. Each carries the DetailCraft property set (the first one the whole record, so our own export reads back
    // as placed bars); a set's bars are one IfcGroup.
    const handMarks = new Map((schedule?.byElement?.get('placed') || []).map((m) => [m.group, m.mark]));
    const handSets = new Map(), handSeen = new Map();   // MW.1514: a lapped record is several groups (its pieces): one record, one IfcGroup
    for (const g of rcb.hand || []) {
      const rec = state.rc.placed.find((x) => x.id === g.recId), barIds = handSets.get(g.recId)?.barIds || [];
      g.polys.forEach((pts) => {
        const i = handSeen.get(g.recId) || 0;
        handSeen.set(g.recId, i + 1);
        const st = storeyFor(Math.min(...pts.map((p) => p[2])));
        const id = writeBar(g, pts, st, 'hand' + g.recId + ':' + i, handMarks.get(g) || g.mark || '', 'placed');
        st.contents.push(id);
        barIds.push(id);
        for (const f of g.fits || []) writeFit(g, f, pts, st, id, 'fit' + g.recId + ':' + i + ':' + f.end);   // MW.1656
        const { id: _i, ...def } = rec;
        psets.push([id, [['Definition', 'IFCTEXT', JSON.stringify(i ? { format: 'detailcraft-hand', version: 1, of: g.recId } : { format: 'detailcraft-hand', version: 1, of: g.recId, record: def })]]]);
      });
      if (g.set && barIds.length) handSets.set(g.recId, { barIds, mark: (handMarks.get(g) || g.recId).replace(g.part ? /[a-z]+$/ : /$^/, '') });
    }
    for (const [recId, h] of handSets) {
      const gid = w.add('IFCGROUP(' + S(seed('handset' + recId)) + ',$,' + S(h.mark + ' set') + ',$,$)');
      w.add('IFCRELASSIGNSTOGROUP(' + S(seed('handsetrel' + recId)) + ',$,$,$,(' + h.barIds.join(',') + '),$,' + gid + ')');
    }
    for (const [el, op, k] of voidsRc) w.add('IFCRELVOIDSELEMENT(' + S(seed('void' + k)) + ',$,$,$,' + el + ',' + op + ')');
  }

  // grids
  if (state.grids.x.length && state.grids.y.length) {
    const xs = state.grids.x.map((g) => g.at), ys = state.grids.y.map((g) => g.at);
    const pad = 1500, x0 = Math.min(...xs) - pad, x1 = Math.max(...xs) + pad, y0 = Math.min(...ys) - pad, y1 = Math.max(...ys) + pad;
    const axis = (tag, a, b) => w.add('IFCGRIDAXIS(' + S(tag) + ',' + w.add('IFCPOLYLINE((' + w.pt(a) + ',' + w.pt(b) + '))') + ',.T.)');
    const U = state.grids.x.map((g) => axis(g.label, [g.at, y0], [g.at, y1]));
    const V = state.grids.y.map((g) => axis(g.label, [x0, g.at], [x1, g.at]));
    const st = storeys[0];
    const glp = w.add('IFCLOCALPLACEMENT(' + st.lp + ',' + w.add('IFCAXIS2PLACEMENT3D(' + O + ',$,$)') + ')');
    const gid = w.add('IFCGRID(' + S(seed('grid')) + ",$,'Grid',$,$," + glp + ',$,(' + U.join(',') + '),(' + V.join(',') + '),$,.RECTANGULAR.)');
    st.contents.push(gid);
  }
  if (state.moreGrids) writeGrids(state, { w, S, R, seed, storeys, psets });   // ifc-grid.js

  for (const s of storeys) if (s.contents.length) w.add('IFCRELCONTAINEDINSPATIALSTRUCTURE(' + S(seed('contain' + s.lv.name)) + ',$,$,$,(' + s.contents.join(',') + '),' + s.id + ')');
  for (const [mat, els] of materials) {
    const m = w.add('IFCMATERIAL(' + S(mat) + ',$,$)');
    w.add('IFCRELASSOCIATESMATERIAL(' + S(seed('mat' + mat)) + ',$,$,$,(' + els.join(',') + '),' + m + ')');
  }
  psets.forEach(([el, props], i) => {
    const ps = props.map(([n, t, v]) => w.add('IFCPROPERTYSINGLEVALUE(' + S(n) + ',$,' + t + '(' + (t === 'IFCINTEGER' ? String(Math.round(v)) : typeof v === 'number' ? R(v) : S(v)) + '),$)'));
    const set = w.add('IFCPROPERTYSET(' + S(seed('pset' + i)) + ",$,'DetailCraft',$,(" + ps.join(',') + '))');
    w.add('IFCRELDEFINESBYPROPERTIES(' + S(seed('rdp' + i)) + ',$,$,$,(' + el + '),' + set + ')');
  });
  for (const [el, key, props] of asmPsets) {   // FX.1152: after the others, so no existing id moves
    const ps = props.map(([n, t, v]) => w.add('IFCPROPERTYSINGLEVALUE(' + S(n) + ',$,' + t + '(' + (typeof v === 'number' ? R(v) : S(v)) + '),$)'));
    const set = w.add('IFCPROPERTYSET(' + S(seed('apset' + key)) + ",$,'DetailCraft',$,(" + ps.join(',') + '))');
    w.add('IFCRELDEFINESBYPROPERTIES(' + S(seed('ardp' + key)) + ',$,$,$,(' + el + '),' + set + ')');
  }

  if (state.genericWalls) writeGeneric(state, { w, S, R, seed, storeyFor, place, shape, extrude, loopCurve, DZ, DX });   // last of all, so that nothing of the rest is another for them (gwall-ifc.js)

  if (state.covers) writeCovers(state, built, { w, S, R, seed, storeyFor, place, body, DZ });   // after those, for the same reason (cover/cover-ifc.js)

  if (state.masonry) writeMasonry(state, { w, S, R, seed, storeyFor, place, shape, loopCurve, DZ, DX, rcb, schedule, writeBar: barDoor, walls: built.whole?.state.masonry });   // and after those (mas/mas-ifc.js)

  const stamp = localStamp(now);
  const header = [
    'ISO-10303-21;', 'HEADER;',
    "FILE_DESCRIPTION(('ViewDefinition [ReferenceView_V1.2]'),'2;1');",
    'FILE_NAME(' + S(name + '.ifc') + ',' + S(stamp) + ",(''),(''),'DetailCraft','DetailCraft lab build','');",
    "FILE_SCHEMA(('IFC4'));", 'ENDSEC;', 'DATA;',
  ];
  return [...header, ...w.lines, 'ENDSEC;', 'END-ISO-10303-21;', ''].join('\n');
}
