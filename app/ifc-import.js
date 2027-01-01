/* SPDX-License-Identifier: Apache-2.0 */
import { readGrid } from './ifc-grid.js';
import { genericOf } from './gwall-ifc.js';   // generic walls
import { readMasonry } from './mas/mas-ifc.js';   // walls of block and brick
import { whyText as masonryWhy } from './mas/mas-words.js';
import { masonryChildren } from './mas/confined-ifc.js';   // their castillos and dalas
import { codeText } from './codes/codes.js';
import { definitionOf, readCover, bringCover, otherStops } from './cover/cover-ifc.js';   // surfaces of sheets
import { coverWhy } from './cover/cover-words.js';
import { cleanGrid, GRID_MOST } from './grids.js';
import { cleanDapped } from './dapped.js';
import { cleanCorbel } from './corbel.js';
import { t } from './i18n.js';
/**
 * ifc-import.js — opens an IFC2X3 or IFC4 file with cc-ifc (./ifc/api.js, passed in; it has web-ifc's call surface) and turns
 * what it can into a DetailCraft model. No DOM.
 *
 *   importIfc(WebIFC, api, bytes, { name }) → { state, report }
 *   report = { schema, unit, converted: { IfcBeam: n, … }, notConverted: [{ cls, n, why }], grids, levels, warnings: [] }
 *
 * Steel: IfcBeam / IfcColumn / IfcMember / IfcPlate (and their IFC4 …StandardCase types) become DetailCraft
 * beams / columns / braces / plates when their body is ONE IfcExtrudedAreaSolid (also through an
 * IfcMappedItem, or as the first operand of an IfcBooleanClippingResult: a plane that cuts an end off
 * comes in as that end's cut; any other clipping is left out and said in the report) of a profile DetailCraft can draw:
 *   IfcIShapeProfileDef → an I-shape; IfcUShapeProfileDef → a channel; IfcLShapeProfileDef (equal legs, or unequal when the catalog has the size)
 *   → an angle; IfcTShapeProfileDef → a tee; IfcCShapeProfileDef → a cold-formed channel; IfcRectangleHollowProfileDef → rectangular HSS; IfcCircleHollowProfileDef → round HSS;
 *   IfcRectangleProfileDef → a plate PL<t>x<w> (IfcPlate, or anything thin) or a flat bar;
 *   IfcArbitraryClosedProfileDef that is a rectangle → as IfcRectangleProfileDef.
 *   IfcArbitraryClosedProfileDef that is our own cold-formed section (a Z, a track: a catalog name, or the sizes our export writes beside
 *   the part) with that section's outline → that section.
 * Plates of any outline (FX.852): an IfcArbitraryClosedProfileDef (or …WithVoids; polyline, indexed curve with arcs,
 * composite curve, circle) or an IfcCircleProfileDef, extruded square to its own plane by no more than the plate's narrow
 * side (and, for a class other than IfcPlate, thin), becomes a plate with that outline, wherever it is placed; round voids
 * become holes, other voids cutouts (ifc-outline.js reads the curves). IfcElementAssembly keeps its parts together: the
 * heaviest member that is not a plate, else the heaviest plate, is the main part and the others are attached to it. Our own
 * export's weld sizes and tapered-beam sizes (the "DetailCraft" property set) come back with them.
 * The profile is matched to the catalog when every dimension agrees within 0.5 mm (fillet radius not
 * compared: catalogs differ on it), otherwise kept as a custom parametric profile named after the file's
 * ProfileName. The member axis is the extrusion: start at the profile's position, end at Depth along the
 * extrusion direction, the section turned to match (rotation found from the profile's X axis); a profile
 * offset by half its depth comes in as position top / bottom. Plates: the thinnest of the three sizes is
 * the thickness, the longer of the other two the length.
 * A rolled member (ifc-curve-in.js): IfcRevolvedAreaSolid and IfcExtrudedAreaSolid of one section end to end, of any program; a helix (a mesh) only from our own export.
 * IfcGrid axes parallel to world X / Y become grids (numbered: lines x = const; lettered: y = const);
 * IfcBuildingStorey → levels (elevation from the placement, else the Elevation attribute).
 * Every other product (walls, slabs, footings, spaces, annotations …; all but the openings, bolts and bars below and the
 * site, building, storeys and grids) is counted by class in the report with the reason; nothing is
 * dropped silently (the test checks the counts against IfcOpenShell's). Connections are not rebuilt (an IFC carries their
 * plates and bolts, not the rule).
 * Holes and copes (0.4 D11): an IfcOpeningElement voiding (IfcRelVoidsElement) a member that came in becomes
 *   - a hole when it is a round extrusion (IfcCircleProfileDef) square to a face the part has: an I-shape's or channel's
 *     web (axis along u) or flanges (along v; top or bottom by which side its middle is on), a tube's side walls or top
 *     and bottom, a plate's face, an angle's legs; one opening through both side walls of a tube is one hole (a web hole is),
 *     one through its top and bottom, or through both flanges, is a hole in each. A slot with half
 *     circles for ends (IfcRoundedRectangleProfileDef, or drawn as a curve) becomes a slotted hole the same way;
 *   - a cope when it is a rectangular extrusion that takes the full width of an I-shape or channel from one end down
 *     from the top or up from the bottom, square to the part (length and depth = how far it reaches into the part);
 *   anything else (a cope with a sloped cut, a notch in the middle, an opening with no depth) is reported with its reason.
 * Bolts (0.4 D11): IfcMechanicalFastener / IfcFastener become loose bolts (model bolts): head = where the body's
 *   extrusion starts (else the placement), axis = the extrusion (else the placement's Z), diameter and length from
 *   NominalDiameter / NominalLength (else the body); one with several rods in it becomes as many bolts; grade from ObjectType (else the material), ANCHORBOLT kept.
 * Surfaces of sheets (cover/cover-ifc.js): made again from the record in the group of their pieces, a deck on the slab that came in with it, all others by points; the pieces are not read one by one. With no group, or a record that
 *   cannot be read, each piece is listed with its reason.
 * Length units: IfcSIUnit (any prefix) or an IfcConversionBasedUnit (foot, inch) — all converted to mm.
 */
import { CATALOG, getProfile, cleanCustom, plateName, holeSpot, isBent, CUSTOM_KINDS } from './profiles.js';
import { emptyState, Model, cleanText } from './model.js';
import { faceCut, farX, frame, cross, dot, norm, sub, add, mul, len, toLocal, voffFor } from './geom.js';
import { cleanSettingsRc } from './rc-detail.js';
import { readRebar } from './rc/loose.js';   // 0.9 RC.1: IfcReinforcingBar back to its bars
import { BARS } from './rebar.js';
import { slotOfLoop } from './slot.js';
import { barFor } from './rc/loose.js';
import { centerLength } from './rc/bars.js';
import { plateFromWorld, tessellate, outlineArea, outlinePerimeter, rectOutline } from './plate.js';
import { curveReader } from './ifc-outline.js';
import { accessFromLoop } from './access-hole.js';
import { carveFrom } from './carve-ifc.js';   // cuts of any shape
import { rbsFromLoop } from './rbs-cut.js';
import { localCut } from './part-cuts.js';   // slots in tubes
import { faceReader, prismOf } from './ifc-prism.js';   // FX.1358
import { cleanBuiltup } from './builtup.js';
import { STUD_RIBS, cleanStuds, seatStuds } from './studs.js';
import { bare, seat } from './hand-welds.js';
import { rolledIn, endsIn, seatOn, copeOn, openingCorners, saidOf } from './ifc-curve-in.js';   // rolled members

const MAX_MEMBERS = 20000;
const MAX_GRIDS = 60;       // grid lines each way, as many as a saved model holds (model.js readModel)
const TOL = 0.5;            // mm, catalog match

/** 4×4 affine as [X, Y, Z, O] (columns: axes then origin). */
const SCALED = {};   // marks a scaled mapped item in bodySolid
const I4 = () => ({ X: [1, 0, 0], Y: [0, 1, 0], Z: [0, 0, 1], O: [0, 0, 0] });
const apply = (M, p) => add(add(add(M.O, mul(M.X, p[0])), mul(M.Y, p[1])), mul(M.Z, p[2] || 0));
const applyDir = (M, d) => add(add(mul(M.X, d[0]), mul(M.Y, d[1])), mul(M.Z, d[2] || 0));
const compose = (A, B) => ({ X: applyDir(A, B.X), Y: applyDir(A, B.Y), Z: applyDir(A, B.Z), O: apply(A, B.O) });

export async function importIfc(WebIFC, api, bytes, { name = '' } = {}) {
  const mid = api.OpenModel(bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes));
  if (mid < 0) throw new Error(t('ifc.err.open'));
  try { return convert(WebIFC, api, mid, name); }
  finally { api.CloseModel(mid); }
}

function convert(W, api, mid, fallbackName) {
  const schema = String(api.GetModelSchema(mid) || '');
  if (!/^IFC(2X3|4)/i.test(schema)) throw new Error(t('ifcimp.err.schema', { schema: schema || t('ifcimp.schema.unknown') }));
  const line = (id) => api.GetLine(mid, id, false);
  const ref = (x) => (x && typeof x === 'object' && 'value' in x && x.type === 5 ? x.value : (typeof x === 'number' ? x : null));
  const val = (x) => (x && typeof x === 'object' && 'value' in x ? x.value : x);
  const ids = (type) => { if (type === undefined) return []; const v = api.GetLineIDsWithType(mid, type), o = []; for (let i = 0; i < v.size(); i++) o.push(v.get(i)); return o; };
  const clsName = (l) => (l && l.constructor && /^Ifc/.test(l.constructor.name) ? l.constructor.name : 'IfcEntity');
  const warnings = [];

  // ---- units ----
  let toMm = 1000, unitName = 'metre';
  const prefix = { EXA: 1e18, PETA: 1e15, TERA: 1e12, GIGA: 1e9, MEGA: 1e6, KILO: 1e3, HECTO: 100, DECA: 10, DECI: 0.1, CENTI: 0.01, MILLI: 1e-3, MICRO: 1e-6, NANO: 1e-9 };
  const siScale = (u) => (u && val(u.Name) === 'METRE' ? (u.Prefix ? prefix[val(u.Prefix)] ?? 1 : 1) : null);
  for (const ua of ids(W.IFCUNITASSIGNMENT).slice(0, 1)) {
    for (const r of line(ua).Units || []) {
      const u = line(ref(r));
      if (!u || val(u.UnitType) !== 'LENGTHUNIT') continue;
      const s = siScale(u);
      if (s !== null) { toMm = s * 1000; unitName = (u.Prefix ? String(val(u.Prefix)).toLowerCase() : '') + 'metre'; }
      else if (u.ConversionFactor) {
        const mwu = line(ref(u.ConversionFactor));
        const f = Number(val(mwu?.ValueComponent));
        const base = siScale(line(ref(mwu?.UnitComponent)));
        if (Number.isFinite(f) && base !== null) { toMm = f * base * 1000; unitName = String(val(u.Name) || t('ifcimp.unit.converted')).toLowerCase(); }
        else warnings.push(t('ifcimp.warn.unit'));
      }
    }
  }

  // plane angles (trimmed circles in a profile): radians unless the file says degrees
  let angle = 1;
  for (const ua of ids(W.IFCUNITASSIGNMENT).slice(0, 1)) {
    for (const r of line(ua).Units || []) {
      const u = line(ref(r));
      if (!u || val(u.UnitType) !== 'PLANEANGLEUNIT' || !u.ConversionFactor) continue;
      const f = Number(val(line(ref(u.ConversionFactor))?.ValueComponent));
      if (f > 0) angle = f;
    }
  }
  const readCurve = curveReader({ line, ref, val, clsName, angle });
  const readFaces = faceReader({ line, ref, val, clsName });   // FX.1358

  // ---- placements ----
  const placeCache = new Map();
  const axis3 = (id) => {
    const a = line(id);
    if (!a) return I4();
    const O = coords(ref(a.Location));
    if (clsName(a) === 'IfcAxis2Placement2D') {
      const X = a.RefDirection ? norm(dirOf(ref(a.RefDirection))) : [1, 0, 0];
      return { X, Y: [-X[1], X[0], 0], Z: [0, 0, 1], O };
    }
    const Z = a.Axis ? norm(dirOf(ref(a.Axis))) : [0, 0, 1];
    let X = a.RefDirection ? dirOf(ref(a.RefDirection)) : (Math.abs(Z[0]) > 0.9 ? [0, 0, 1] : [1, 0, 0]);
    X = norm(sub(X, mul(Z, dot(X, Z))));
    if (len(X) < 0.5) X = norm(cross(Math.abs(Z[2]) < 0.9 ? [0, 0, 1] : [0, 1, 0], Z));
    return { X, Y: cross(Z, X), Z, O };
  };
  function coords(id) { const p = line(id); const c = (p?.Coordinates || []).map((v) => Number(val(v))); return [c[0] || 0, c[1] || 0, c[2] || 0]; }
  function dirOf(id) { const d = line(id); const r = (d?.DirectionRatios || []).map((v) => Number(val(v))); return [r[0] || 0, r[1] || 0, r[2] || 0]; }
  const placement = (id, depth = 0) => {
    if (!id || depth > 50) return I4();
    if (placeCache.has(id)) return placeCache.get(id);
    const lp = line(id);
    let M = I4();
    if (lp && clsName(lp) === 'IfcLocalPlacement') {
      const rel = ref(lp.RelativePlacement);
      const local = rel ? axis3(rel) : I4();
      const parent = ref(lp.PlacementRelTo);
      M = parent ? compose(placement(parent, depth + 1), local) : local;
    } else if (lp) warnings.push(t('ifcimp.warn.placement', { cls: clsName(lp) }));
    placeCache.set(id, M);
    return M;
  };
  const cartOp = (id) => {
    const op = line(id);
    if (!op) return I4();
    const s = op.Scale !== undefined && op.Scale !== null ? Number(val(op.Scale)) : 1;
    const X = op.Axis1 ? norm(dirOf(ref(op.Axis1))) : [1, 0, 0];
    let Z = op.Axis3 ? norm(dirOf(ref(op.Axis3))) : [0, 0, 1];
    let Y = op.Axis2 ? norm(dirOf(ref(op.Axis2))) : norm(cross(Z, X));
    if (!op.Axis3) Z = cross(X, Y);
    return { X: mul(X, s), Y: mul(Y, s), Z: mul(Z, s), O: coords(ref(op.LocalOrigin)), scale: s };
  };

  // ---- one extruded solid per element (through mapped items and boolean results) ----
  function bodySolid(el) {
    const pds = line(ref(el.Representation));
    if (!pds) return { why: t('ifcimp.why.no-shape') };
    const reps = (pds.Representations || []).map((r) => line(ref(r))).filter(Boolean);
    const rep = reps.find((r) => /^body$/i.test(val(r.RepresentationIdentifier) || '')) || reps.find((r) => /swept|solid|brep|clipping|csg|mapped/i.test(val(r.RepresentationType) || '')) || reps[0];
    if (!rep) return { why: t('ifcimp.why.no-body') };
    const found = [];
    let clipped = false, missed = false;   // missed: a cut that is not a plain half space taken away
    const planes = [];   // the half spaces taken away: { n (out of the part), p }, in the element's own axes, meters as the file has them
    const half = (id, M) => {
      const h = line(id), s = h && clsName(h) === 'IfcHalfSpaceSolid' ? line(ref(h.BaseSurface)) : null;
      if (!s || clsName(s) !== 'IfcPlane') { missed = true; return; }
      const A = compose(M, axis3(ref(s.Position))), away = /^\.?t/i.test(String(val(h.AgreementFlag))) || val(h.AgreementFlag) === true;
      planes.push({ n: away ? mul(A.Z, -1) : A.Z, p: A.O });
    };
    const walk = (id, M, d = 0) => {
      const it = line(id);
      if (!it || d > 10) return;
      const c = clsName(it);
      if (c === 'IfcExtrudedAreaSolid' || c === 'IfcExtrudedAreaSolidTapered') found.push({ solid: it, M, tapered: c !== 'IfcExtrudedAreaSolid' });
      else if (c === 'IfcBooleanClippingResult' || c === 'IfcBooleanResult') { clipped = true; if (/DIFFERENCE/i.test(String(val(it.Operator)))) half(ref(it.SecondOperand), M); else missed = true; walk(ref(it.FirstOperand), M, d + 1); }
      else if (c === 'IfcRevolvedAreaSolid') found.push({ bad: c, solid: it, M, turned: true });   // rolled: ifc-curve-in.js
      else if (c === 'IfcMappedItem') {
        const src = line(ref(it.MappingSource));
        const origin = src ? axis3(ref(src.MappingOrigin)) : I4();
        const target = cartOp(ref(it.MappingTarget));
        if (target.scale !== undefined && Math.abs(target.scale - 1) > 1e-9) { found.push({ bad: SCALED }); return; }
        const rp = src ? line(ref(src.MappedRepresentation)) : null;
        for (const sub of rp?.Items || []) walk(ref(sub), compose(compose(M, target), origin), d + 1);
      } else found.push({ bad: c, cls: c, item: it, M });
    };
    for (const it of rep.Items || []) walk(ref(it), I4());
    const faceted = found.length === 1 && !clipped && /^Ifc(FacetedBrep|PolygonalFaceSet)$/.test(found[0].cls) ? { faceted: found[0] } : {};   // FX.1358: one faceted body may still be a flat plate
    if (found.some((f) => f.bad)) return { ...faceted, all: found, clipped, missed, planes, why: found.find((f) => f.bad).bad === SCALED ? t('ifcimp.why.scaled') : t('ifcimp.why.not-extrusion', { cls: found.find((f) => f.bad).bad }) };
    if (found.length !== 1) return { why: found.length ? t('ifcimp.why.solids', { n: found.length }) : t('ifcimp.why.no-extrusion'), all: found };
    if (found[0].tapered) return { why: t('ifcimp.why.tapered') };
    return { ...found[0], clipped, missed, planes };
  }

  /** The half spaces that cut a member's ends, as its cuts: { cuts, lost, start?, end? } (lost: one that is something else; an end where a cut both ways has no steel at its farthest corner: the line goes on to that corner, from which a cut is measured). */
  function endCutsOf(b, Mel, name, start, end, rot, voff) {
    const pr = b.planes.length && getProfile(name, [...customs.values()].map((c) => c.profile));
    if (!pr) return { cuts: [], lost: b.clipped };
    const f = frame(start, end, rot), cuts = [], moved = {}; let lost = b.missed;
    for (const q of b.planes) {
      const n = norm(applyDir(Mel, q.n)), p = mul(apply(Mel, q.p), toMm), nx = dot(n, f.x), e = nx < 0 ? 'start' : 'end';
      if (Math.abs(nx) < 0.1 || cuts.some((c) => c.end === e)) { lost = true; continue; }
      const F = { c: (dot(n, sub(p, f.o)) - voff * dot(n, f.v)) / nx, ku: -dot(n, f.u) / nx, kv: -dot(n, f.v) / nx }, x = e === 'start' ? 0 : f.len, s = e === 'start' ? 1 : -1; let c = faceCut(F, e, f, pr.width, pr.depth, x);
      if (c === null && s * (farX(pr, F, e) - x) > -0.5) { const far = F.c - s * (Math.abs(F.ku) * pr.width + Math.abs(F.kv) * pr.depth) / 2; if (s * (far - x) < -0.5) { c = faceCut(F, e, f, pr.width, pr.depth, far); if (c) moved[e] = add(f.o, mul(f.x, far)).map(round3); } }
      if (c) cuts.push(c); else if (c === null) lost = true;
    }
    return { cuts, lost, ...moved };
  }

  // ---- profiles ----
  const n = (x) => Number(val(x)) * toMm;
  function readProfile(pd, id) {
    const c = clsName(pd);
    const pname = cleanText(val(pd.ProfileName) || '', 40);
    const pos = pd.Position ? axis3(ref(pd.Position)) : I4();      // 2D position in the profile plane
    switch (c) {
      case 'IfcIShapeProfileDef': return { kind: 'I', pname, pos, dims: { d: n(pd.OverallDepth), bf: n(pd.OverallWidth), tw: n(pd.WebThickness), tf: n(pd.FlangeThickness), r: pd.FilletRadius ? n(pd.FilletRadius) : 0 } };
      case 'IfcUShapeProfileDef': return { kind: 'C', pname, pos, dims: { d: n(pd.Depth), bf: n(pd.FlangeWidth), tw: n(pd.WebThickness), tf: n(pd.FlangeThickness) } };
      case 'IfcLShapeProfileDef': {
        const d = n(pd.Depth), w = pd.Width ? n(pd.Width) : d;
        if (Math.abs(d - w) > TOL) {
          const dims = { b: w, h: d, t: n(pd.Thickness) };
          if (!catalogMatch('L', dims, pname)) return { why: t('ifcimp.why.unequal-angle', { w: r1(w), d: r1(d) }) };
          return { kind: 'L', pname, pos, dims };
        }
        return { kind: 'L', pname, pos, dims: { b: d, t: n(pd.Thickness) } };
      }
      case 'IfcTShapeProfileDef': return { kind: 'T', pname, pos, dims: { d: n(pd.Depth), bf: n(pd.FlangeWidth), tw: n(pd.WebThickness), tf: n(pd.FlangeThickness), r: pd.FilletRadius ? n(pd.FilletRadius) : 0 } };
      case 'IfcCShapeProfileDef': {
        const t = n(pd.WallThickness), c = n(pd.Girth);
        return { kind: 'LC', pname, pos, dims: { d: n(pd.Depth), bf: n(pd.Width), c: c > t ? c : 0, t, ri: pd.InternalFilletRadius ? n(pd.InternalFilletRadius) : 0 } };
      }
      case 'IfcRectangleHollowProfileDef': return { kind: 'RHS', pname, pos, dims: { h: n(pd.YDim), b: n(pd.XDim), t: n(pd.WallThickness) } };
      case 'IfcCircleHollowProfileDef': return { kind: 'CHS', pname, pos, dims: { D: 2 * n(pd.Radius), t: n(pd.WallThickness) } };
      case 'IfcRectangleProfileDef': return { kind: 'RECT', pname, pos, dims: { x: n(pd.XDim), y: n(pd.YDim) } };
      case 'IfcArbitraryClosedProfileDef': {
        const rect = rectangleOf(ref(pd.OuterCurve));
        if (!rect) return bentProfile(pd, pname, id) || shapeProfile(pd, pname);
        const M = { X: rect.X, Y: rect.Y, Z: [0, 0, 1], O: rect.c };
        return { kind: 'RECT', pname, pos: M, dims: { x: rect.w, y: rect.h } };
      }
      case 'IfcArbitraryProfileDefWithVoids': return shapeProfile(pd, pname);
      case 'IfcCircleProfileDef': {
        const r = Number(val(pd.Radius)), o = pos.O;
        return { kind: 'SHAPE', round: true, pname, pos: I4(), loops: [[[o[0] - r, o[1], 1], [o[0] + r, o[1], 1]]], circles: [] };
      }
      default: return { why: t('ifcimp.why.profile-kind', { cls: c }) };
    }
  }
  /** A cold-formed section that our own export drew as an outline: the one its name or its written sizes say, if the outline is that size and area. Else null. */
  function bentProfile(pd, pname, id) {
    let sizes = null;
    try { sizes = JSON.parse(String(ownProps.get(id)?.SectionSizes || '')); } catch { sizes = null; }
    const own = sizes && cleanCustom({ ...sizes, name: 'x' });
    const p = own?.ok && isBent(own.profile) ? getProfile('x', [own.profile]) : getProfile(pname), loop = isBent(p) ? readCurve(ref(pd.OuterCurve))?.loop : null;
    if (!loop) return null;
    const us = loop.map((q) => q[0]), vs = loop.map((q) => q[1]), x0 = Math.min(...us), x1 = Math.max(...us), y0 = Math.min(...vs), y1 = Math.max(...vs);
    if (!close((x1 - x0) * toMm, p.width) || !close((y1 - y0) * toMm, p.depth)) return null;
    if (Math.abs(Math.abs(outlineArea({ pts: loop })) * toMm * toMm / p.area - 1) > 0.01) return null;
    return { kind: p.kind, pname, pos: { ...I4(), O: [(x0 + x1) / 2, (y0 + y1) / 2, 0] }, dims: Object.fromEntries(CUSTOM_KINDS[p.kind].map((k) => [k, p[k]])) };
  }
  /** An arbitrary profile as loops in the profile plane (file units): { kind: 'SHAPE', loops: [outer, …cutouts], circles } or { why }. */
  function shapeProfile(pd, pname) {
    const full = (c) => [[c.c[0] - c.r, c.c[1], 1], [c.c[0] + c.r, c.c[1], 1]];
    const outer = readCurve(ref(pd.OuterCurve));
    if (!outer) return { why: t('ifcimp.why.outline-curve') };
    const loops = [outer.circle ? full(outer.circle) : outer.loop], circles = [];
    for (const v of pd.InnerCurves || []) {
      const c = readCurve(ref(v));
      if (!c) return { why: t('ifcimp.why.outline-curve') };
      if (c.circle && 2 * c.circle.r * toMm <= 200) circles.push(c.circle);        // a round void is a hole
      else loops.push(c.circle ? full(c.circle) : c.loop);
    }
    return { kind: 'SHAPE', pname, pos: I4(), loops, circles };
  }
  /** A closed IfcPolyline / IfcIndexedPolyCurve that is a rectangle: { c, X, Y, w, h } (mm) or null. */
  function rectangleOf(id) {
    const cv = line(id);
    if (!cv) return null;
    let pts = [];
    if (clsName(cv) === 'IfcPolyline') pts = (cv.Points || []).map((p) => coords(ref(p)));
    else if (clsName(cv) === 'IfcIndexedPolyCurve' && !cv.Segments) {
      const list = line(ref(cv.Points));
      pts = (list?.CoordList || []).map((p) => p.map((v) => Number(val(v))).concat([0]).slice(0, 3));
    } else return null;
    if (pts.length > 1 && len(sub(pts[0], pts[pts.length - 1])) < 1e-6) pts.pop();
    if (pts.length !== 4) return null;
    const e = pts.map((p, i) => sub(pts[(i + 1) % 4], p));
    for (let i = 0; i < 4; i++) if (Math.abs(dot(norm(e[i]), norm(e[(i + 1) % 4]))) > 1e-4) return null;
    const c = mul(pts.reduce((s, p) => add(s, p), [0, 0, 0]), 0.25);
    return { c, X: norm(e[0]), Y: norm(cross([0, 0, 1], norm(e[0]))), w: len(e[0]) * toMm, h: len(e[1]) * toMm };   // c in file units, like any placement
  }

  /** Catalog name for profile dims of a kind, or null. */
  function catalogMatch(kind, d, pname) {
    const fit = (p) => {
      switch (kind) {
        case 'I': return p.kind === 'I' && close(p.d, d.d) && close(p.bf, d.bf) && close(p.tw, d.tw) && close(p.tf, d.tf);
        case 'C': return p.kind === 'C' && close(p.d, d.d) && close(p.bf, d.bf) && close(p.tw, d.tw) && close(p.tf, d.tf);
        case 'L': return p.kind === 'L' && close(p.b, d.b) && close(p.h ?? p.b, d.h ?? d.b) && close(p.t, d.t);
        case 'RHS': return p.kind === 'RHS' && close(p.t, d.t) && ((close(p.h, d.h) && close(p.b, d.b)) || (close(p.h, d.b) && close(p.b, d.h)));
        case 'T': return p.kind === 'T' && close(p.d, d.d) && close(p.bf, d.bf) && close(p.tw, d.tw) && close(p.tf, d.tf);
        case 'LC': case 'Z': return p.kind === kind && close(p.d, d.d) && close(p.bf, d.bf) && close(p.c, d.c) && close(p.ri, d.ri) && Math.abs(p.t - d.t) < 0.02 && (kind === 'LC' || !d.c || Math.abs((p.lipA ?? 90) - d.lipA) < 0.5);   // sheet gauges are a tenth of a millimeter apart
        case 'CHS': return p.kind === 'CHS' && close(p.D, d.D) && close(p.t, d.t);
        default: return false;
      }
    };
    const byName = pname && (CATALOG.get(pname.toUpperCase().replace(/\s+/g, '')) || getProfile(pname));
    if (byName && fit(byName)) return byName.name;
    for (const p of CATALOG.values()) if (fit(p)) return p.name;
    return null;
  }
  const close = (a, b) => Math.abs(a - b) <= TOL;

  // ---- the new model ----
  const projects = ids(W.IFCPROJECT);
  const projName = projects.length ? cleanText(val(line(projects[0]).Name) || '', 80) : '';
  const state = emptyState(projName || fallbackName || t('ifcimp.name.default'));
  const model = new Model(state);
  const converted = {}, notConverted = new Map();
  const skip = (cls, why) => { const k = cls + '|' + why; notConverted.set(k, (notConverted.get(k) || 0) + 1); };

  // levels
  const levels = [];
  for (const id of ids(W.IFCBUILDINGSTOREY)) {
    const s = line(id);
    const M = s.ObjectPlacement ? placement(ref(s.ObjectPlacement)) : null;
    let z = M ? M.O[2] * toMm : null;
    if ((z === null || (z === 0 && s.Elevation)) && s.Elevation !== null && s.Elevation !== undefined) z = Number(val(s.Elevation)) * toMm;
    let nm = cleanText(val(s.Name) || '', 40) || t('ifcimp.level.default', { n: levels.length + 1 });
    for (let k = levels.length + 1, base = nm.slice(0, 32); levels.some((l) => l.name === nm); k++) nm = base + ' (' + k + ')';
    if (Number.isFinite(z)) levels.push({ name: nm, z: round3(z) });
  }

  // grids
  const gx = [], gy = [];
  let skewAxes = 0;
  const further = [];
  let defs = null;   // the grids' own definitions, looked for only when there is a grid
  const gridDefs = () => {
    if (defs) return defs; defs = new Map(); const grids = new Set(ids(W.IFCGRID));
    for (const rid of ids(W.IFCRELDEFINESBYPROPERTIES)) {
      const r = line(rid), on = (r?.RelatedObjects || []).map(ref).filter((o) => grids.has(o)); if (!on.length) continue;
      const ps = line(ref(r.RelatingPropertyDefinition)), p = (ps?.HasProperties || []).map((x) => line(ref(x))).find((x) => x && val(x.Name) === 'Definition');
      try { const d = JSON.parse(String(val(p?.NominalValue) || '').slice(0, 100000)); for (const o of on) defs.set(o, d); } catch { /* not ours */ }
    }
    return defs;
  };
  for (const id of ids(W.IFCGRID)) {
    const g = line(id);
    const M = g.ObjectPlacement ? placement(ref(g.ObjectPlacement)) : I4();
    const more = further.length < GRID_MOST.grids && Math.abs((M.X?.[2] ?? 0)) < 1e-6 ? readGrid(g, { line, ref, val, clsName, coords, apply, M, toMm, cleanText, own: gridDefs().get(id) }) : null;   // turned, skewed, radial: a grid of its own (ifc-grid.js)
    if (more) {
      let name = more.name || 'G' + (further.length + 1), k = 2; for (const base = name.slice(0, 5); further.some((o) => o.name.toLowerCase() === name.toLowerCase()); k++) name = base + '-' + k;   // i18n-ignore (a grid's short name)
      const got = cleanGrid({ ...more, name }, levels.map((l) => l.name)), r = got.why === 'levels' ? cleanGrid({ ...more, name, levels: undefined }) : got;
      if (r.grid) { further.push(r.grid); continue; }
    }
    for (const list of [g.UAxes, g.VAxes, g.WAxes]) for (const a of list || []) {
      const ax = line(ref(a));
      const cv = ax ? line(ref(ax.AxisCurve)) : null;
      const pts = cv && clsName(cv) === 'IfcPolyline' ? (cv.Points || []).map((p) => apply(M, coords(ref(p))).map((v) => v * toMm)) : [];
      if (pts.length < 2) { skewAxes++; continue; }
      const dvec = norm(sub(pts[pts.length - 1], pts[0]));
      const tag = cleanText(val(ax.AxisTag) || '', 8) || '?';
      if (Math.abs(dvec[1]) > 0.9999) gx.push({ label: tag, at: round3(pts[0][0]) });
      else if (Math.abs(dvec[0]) > 0.9999) gy.push({ label: tag, at: round3(pts[0][1]) });
      else skewAxes++;
    }
  }
  if (skewAxes) skip('IfcGridAxis', t('ifcimp.why.grid-skew'));
  let gridsCut = 0;
  const tidy = (list) => {
    const out = [];
    for (const g of list.sort((a, b) => a.at - b.at)) {
      if (out.some((o) => Math.abs(o.at - g.at) < 0.5)) continue;
      let label = g.label, k = 2;
      while (out.some((o) => o.label === label)) label = g.label.slice(0, 6) + "'" + (k++);
      out.push({ label, at: g.at });
    }
    gridsCut += Math.max(0, out.length - MAX_GRIDS);
    return out.slice(0, MAX_GRIDS);
  };

  // steel
  const STEEL = [
    ['IFCBEAM', 'beam'], ['IFCBEAMSTANDARDCASE', 'beam'], ['IFCCOLUMN', 'column'], ['IFCCOLUMNSTANDARDCASE', 'column'],
    ['IFCMEMBER', 'brace'], ['IFCMEMBERSTANDARDCASE', 'brace'], ['IFCPLATE', 'plate'], ['IFCPLATESTANDARDCASE', 'plate'],
  ];
  const materialOf = materialMap(W, api, mid, ids, line, ref, val, clsName);
  const steelIds = new Set();
  // ---- reinforced concrete (0.9 RC.1) ----
  // DetailCraft's own concrete elements carry their definition (property "Definition") in the "DetailCraft" property set: they come back as themselves, and the
  // bars aggregated to them are made again from it (not doubled as loose bars). Any other IfcReinforcingBar comes in as a loose bar
  // (its swept disk back to legs and bends, lib/rc/loose.js). A beam, column, slab or wall that hosts bars, or whose material is
  // concrete, is not steel: it is reported, not drawn as a flat bar or a plate.
  const gwDefs = new Map();   // our own generic walls: they come back as themselves
  const masDefs = new Map();   // and our own walls of block and brick
  const rcDefs = new Map(), rcSettings = new Map();   // element → its definition, and the settings its bars were worked out with
  const rcPlaced = new Map();   // MW.1506: the dapped ends and corbels of a member of ours
  const coverSets = new Map(), coverOf = new Map(), coverBack = { n: 0, pieces: 0, points: 0 };   // the groups of our own surfaces of sheets → their record, and each piece → its group
  const handBars = new Set(), handRecs = [];   // MW.1513: our own bars placed by hand
  const handFits = new Set();   // MW.1656: the fittings on them come back with the bar's record, not as loose bolts or parts
  for (const rid of ids(W.IFCRELDEFINESBYPROPERTIES)) {
    const r = line(rid), ps = line(ref(r?.RelatingPropertyDefinition));
    if (!ps || !/^DetailCraft( RC)?$/.test(String(val(ps.Name) || ''))) continue;
    const own = (ps.HasProperties || []).map((x) => line(ref(x)));
    if (own.some((x) => x && val(x.Name) === 'Fitting')) { for (const o of r.RelatedObjects || []) if (clsName(line(ref(o))) === 'IfcDiscreteAccessory') handFits.add(ref(o)); continue; }
    const prop = own.find((x) => x && val(x.Name) === 'Definition');
    let def = null;
    def = definitionOf(val(prop?.NominalValue) || '');
    { const c = readCover(def); if (c) { for (const o of r.RelatedObjects || []) if (clsName(line(ref(o))) === 'IfcGroup') coverSets.set(ref(o), c); continue; } }
    if (def?.format === 'detailcraft-hand') {   // MW.1513
      for (const o of r.RelatedObjects || []) handBars.add(ref(o));
      if (def.record && handRecs.length < 20000) handRecs.push(def.record);
      continue;
    }
    { const w = genericOf(def); if (w) { for (const o of r.RelatedObjects || []) gwDefs.set(ref(o), w); continue; } }
    { const r2 = readMasonry(def); if (r2) { if (r2.ok) for (const o of r.RelatedObjects || []) masDefs.set(ref(o), r2.w); else warnings.push(t('ifcimp.warn.masonry', { why: masonryWhy(r2) })); continue; } }   // one that this build cannot read stays what it is for any other program: a wall
    if (!def || !/^detailcraft-rc(-shape|-arc)?$/.test(def.format) || !def.element) continue;   // -shape: a wall with a sloped top or a slab by points; -arc: a wall on an arc (ifc.js)
    for (const o of r.RelatedObjects || []) { rcDefs.set(ref(o), def.element); if (def.placed) rcPlaced.set(ref(o), def.placed); if (def.settings && typeof def.settings === 'object') rcSettings.set(ref(o), cleanSettingsRc(def.settings)); }
  }
  if (coverSets.size) for (const rid of ids(W.IFCRELASSIGNSTOGROUP)) { const r = line(rid), g = ref(r?.RelatingGroup); if (coverSets.has(g)) for (const o of r.RelatedObjects || []) if (!coverOf.has(ref(o)) && /^Ifc(Covering|Plate|PipeSegment)$/.test(clsName(line(ref(o))))) coverOf.set(ref(o), g); }
  const hostIds = new Set();
  for (const rid of [...ids(W.IFCRELAGGREGATES), ...ids(W.IFCRELNESTS)]) {
    const r = line(rid);
    if ((r.RelatedObjects || []).some((o) => clsName(line(ref(o))) === 'IfcReinforcingBar')) hostIds.add(ref(r.RelatingObject));
  }
  const CONCRETE = /concrete|hormig|b[ée]ton|bet[ãa]o|calcestruzzo|^C\d{2}\/\d{2}|^HA-?\d/i;
  const isConcrete = (id) => hostIds.has(id) || CONCRETE.test(materialOf.get(id) || '');
  const masKids = masonryChildren(masDefs, { ids, line, ref, clsName, W }), handledRc = new Set([...rcDefs.keys(), ...masKids]);
  const stopSaid = new Map(), stopsAt = new Map();   // what the file says of each pour stop of ours; the same by the surface it came in with
  const ownProps = new Map();   // our own export's weld and built-up sizes, phases, cold-formed sizes, cambers and shear studs
  for (const rid of ids(W.IFCRELDEFINESBYPROPERTIES)) {
    const r = line(rid), ps = line(ref(r?.RelatingPropertyDefinition));
    if (!ps || String(val(ps.Name) || '') !== 'DetailCraft') continue;
    const props = {};
    for (const x of ps.HasProperties || []) { const p = line(ref(x)); const k = String(val(p?.Name) || ''); if (k === 'WeldSize' || k === 'BuiltUp' || k === 'Phase' || k === 'SectionSizes' || k === 'Camber' || k === 'Finish' || k === 'ShearStuds' || k === 'WeldDefinition' || k === 'WeldPath' || k === 'RolledShape' || k === 'Profile' || k === 'Cope' || k === 'CutShape') props[k] = val(p.NominalValue); }
    for (const o of r.RelatedObjects || []) ownProps.set(ref(o), { ...ownProps.get(ref(o)), ...props });
    const stops = coverOf.size ? (r.RelatedObjects || []).filter((o) => coverOf.has(ref(o)) && String(val(line(ref(o))?.ObjectType)) === 'POUR STOP') : []; if (!stops.length) continue;
    const q = Object.fromEntries((ps.HasProperties || []).map((x) => line(ref(x))).map((p) => [String(val(p?.Name) || ''), val(p?.NominalValue)])), num = (v, k = 1) => (Number.isFinite(Number(v ?? NaN)) ? Number(v) * k : null);
    for (const o of stops) stopSaid.set(ref(o), { key: String(val(line(ref(o)).Tag) ?? '').replace(/^[^.]*\./, ''), gauge: q.Gauge ? String(q.Gauge) : null, over: num(q.Overhang, toMm), len: num(q.Length, toMm), weight: num(q.Weight) });
  }
  const members = [], customs = new Map();
  /** The member of a flat plate read by plateFromWorld, or { why }. */
  function plateOf(p, type) {
    if (p.error) return { why: t('plate.err.' + p.error) };
    // a profile extruded further than the face is wide is a cross-section (a bent or rolled shape), not a flat plate
    if (p.t > p.w + 0.01 || (type !== 'plate' && p.t > 0.25 * p.w)) return { why: t('ifcimp.why.not-plate') };
    const strip = p.outline ? stripWidth(p.outline) : 0;           // a narrow bent plate, seen from its side: its thickness is the strip's
    if (strip > 0 && strip < 0.99 * p.t) return { why: t('ifcimp.why.not-plate') };
    const profileName = plateName(p.t, p.w);
    if (!getProfile(profileName)) return { why: t('ifcimp.why.plate-range') };
    return { member: { profile: profileName, start: p.start, end: p.end, rotation: p.rotation, position: 'middle', ...(p.outline ? { outline: p.outline } : {}), faceHoles: p.holes } };
  }
  /** A shaped extrusion as a plate member (millimeters), or { why }. */
  function shapedPlate(Msolid, prof, solid, type) {
    const normal = norm(cross(Msolid.X, Msolid.Y));                 // the side the profile's points run counter-clockwise on
    const ext = norm(applyDir(Msolid, dirOf(ref(solid.ExtrudedDirection))));
    const depth = Number(val(solid.Depth)) * toMm;
    if (!(depth > 0)) return { why: t('ifcimp.why.zero-length') };
    const along = dot(ext, normal);
    if (Math.abs(along) < 0.99999) return { why: t('ifcimp.why.not-square') };
    const half = mul(ext, depth / 2);
    const world = (p) => add(mul(apply(Msolid, [p[0], p[1], 0]), toMm), half);
    const loops3 = prof.loops.map((l) => l.map((p) => { const w = world(p); return p[2] ? [w[0], w[1], w[2], p[2]] : w; }));
    if (loops3.flat(2).some((v) => !Number.isFinite(v) || Math.abs(v) > 1e7)) return { why: t('ifcimp.why.far') };
    const thickness = depth * Math.abs(along);
    const p = plateFromWorld({ loops3, normal, thickness, holes: prof.circles.map((c) => ({ at: world(c.c), d: r2(2 * c.r * toMm) })) });
    return plateOf(p, type);
  }
  /** What ifc-curve-in.js needs of this reader. */
  const RH = { line, ref, val, t, toMm, toRad: angle, coords, dirOf, axis3, placement, compose, apply, applyDir, I4, readProfile, catalogMatch, custom: (name, p, key) => custom(customs, name, p, key), profile: (name) => getProfile(name, [...customs.values()].map((c) => c.profile)), props: (id) => ownProps.get(id) };
  /** FX.1358: a faceted body that is a prism as a plate member, or { why }. */
  function facetedPlate(M, item, type) {
    const no = { why: t('ifcimp.why.not-extrusion', { cls: clsName(item) }) };
    const faces = readFaces(item);
    if (!faces) return no;
    const world = faces.map((f) => f.map((l) => l.map((q) => mul(apply(M, q), toMm))));
    const pr = prismOf(world);
    if (!pr) return no;
    if (pr.loops.flat(2).some((v) => !Number.isFinite(v) || Math.abs(v) > 1e7)) return { why: t('ifcimp.why.far') };
    const p = plateFromWorld({ loops3: pr.loops, normal: pr.normal, thickness: pr.thickness });
    return plateOf(p, type);
  }
  for (const [T, type] of STEEL) {
    for (const id of ids(W[T])) {
      steelIds.add(id);
      const el = line(id);
      const cls = clsName(el);
      if (handledRc.has(id) || gwDefs.has(id) || masDefs.has(id) || coverOf.has(id)) continue;   // DetailCraft's own concrete element: below
      if (isConcrete(id)) { skip(cls, t('ifcimp.why.concrete')); continue; }
      if (members.length >= MAX_MEMBERS) { skip(cls, t('ifcimp.why.too-many', { max: MAX_MEMBERS })); continue; }
      const b = bodySolid(el);
      const bar = b.why && rolledIn(b, el, id, RH);   // rolled: solids turned about an axis, or our own helix
      if (bar?.member) { members.push({ type, material: cleanText(materialOf.get(id) || '', 30), name: cleanText(val(el.Name) || val(el.Tag) || '', 40), cls, ...bar.member, clipped: b.clipped || bar.planes.length + bar.saddles.length > 0, ...endsIn(bar.member, bar, RH.profile(bar.member.profile)), src: id }); continue; }
      const flat = b.faceted && facetedPlate(compose(el.ObjectPlacement ? placement(ref(el.ObjectPlacement)) : I4(), b.faceted.M), b.faceted.item, type);
      if (flat?.member) { members.push({ type: 'plate', material: cleanText(materialOf.get(id) || '', 30), name: cleanText(val(el.Name) || val(el.Tag) || '', 40), cls, clipped: false, src: id, ...flat.member }); continue; }
      if (b.why) { skip(cls, bar?.why || flat?.why || b.why); continue; }
      const pd = line(ref(b.solid.SweptArea));
      const prof = pd ? readProfile(pd, id) : { why: t('ifcimp.why.no-profile') };
      if (prof.round && type !== 'plate') { skip(cls, t('ifcimp.why.profile-kind', { cls: 'IfcCircleProfileDef' })); continue; }   // a round bar is not a disc plate
      if (prof.why) { skip(cls, prof.why); continue; }
      // the solid in world: element placement ∘ item transform ∘ solid position ∘ profile position
      const Mel = el.ObjectPlacement ? placement(ref(el.ObjectPlacement)) : I4();
      const Msolid = compose(compose(Mel, b.M), b.solid.Position ? axis3(ref(b.solid.Position)) : I4());
      if (prof.kind === 'SHAPE') {   // FX.852: a plate of any outline: the profile is its face, the extrusion its thickness
        const got = shapedPlate(Msolid, prof, b.solid, type);
        if (got.why) { skip(cls, got.why); continue; }
        members.push({ type: 'plate', material: cleanText(materialOf.get(id) || '', 30), name: cleanText(val(el.Name) || val(el.Tag) || '', 40), cls, clipped: b.clipped, src: id, ...got.member });
        continue;
      }
      const Mprof = compose(Msolid, prof.pos);
      const O = mul(apply(Msolid, prof.pos.O), toMm);                    // the profile's origin (section center), mm
      const ext = norm(applyDir(Msolid, dirOf(ref(b.solid.ExtrudedDirection))));
      const depth = Number(val(b.solid.Depth)) * toMm;
      let U = norm(Mprof.X), V = norm(Mprof.Y);
      if (Math.abs(dot(ext, U)) > 1e-4 || Math.abs(dot(ext, V)) > 1e-4) { skip(cls, t('ifcimp.why.not-square')); continue; }
      if (!(depth > 0)) { skip(cls, t('ifcimp.why.zero-length')); continue; }
      // DetailCraft's frame: (u, v, x) right-handed; a mirrored placement is walked the other way
      let start = O, end = add(O, mul(ext, depth));
      if (dot(cross(U, V), ext) < 0) [start, end] = [end, start];
      let profileName, voff = 0, position = 'middle', kind = prof.kind;
      if (kind === 'RECT') {
        // plate or flat bar: thinnest size = thickness, along v
        const sizes = [['x', prof.dims.x, U], ['y', prof.dims.y, V], ['z', depth, ext]].sort((a, c) => a[1] - c[1]);
        const [thin, mid2, long] = sizes;
        if (type === 'plate' || thin[1] < 0.25 * mid2[1]) {
          const c = add(O, mul(ext, depth / 2));                      // box center
          const xDir = long[2], vDir = thin[2];
          const uDir = cross(vDir, xDir);
          start = sub(c, mul(xDir, long[1] / 2)); end = add(c, mul(xDir, long[1] / 2));
          U = uDir; V = vDir;
          profileName = plateName(thin[1], mid2[1]);
          if (!getProfile(profileName)) { skip(cls, t('ifcimp.why.plate-range')); continue; }
          if (type !== 'plate') kind = 'PL';
        } else {
          const key = 'FLAT ' + r1(prof.dims.x) + 'x' + r1(prof.dims.y), { x, y } = prof.dims;
          const pl = PLATE_NAME.test(prof.pname) ? getProfile(prof.pname) : null;   // the file calls it a plate of its own size: it is one
          if (pl && close(pl.t, y) && close(pl.b, x)) profileName = plateName(y, x);
          else if (pl && close(pl.t, x) && close(pl.b, y)) { profileName = plateName(x, y); [U, V] = [V, mul(U, -1)]; }   // its thickness lies along the profile's X
          else profileName = custom(customs, prof.pname, { kind: 'FLAT', b: prof.dims.x, t: prof.dims.y }, key);
        }
      } else {
        const cat = catalogMatch(kind, prof.dims, prof.pname);
        let off = prof.pos.O.map((v) => v * toMm);
        if (cat) {
          profileName = cat;
          const pr = kind === 'RHS' ? getProfile(cat) : null;
          if (pr && !(close(pr.h, prof.dims.h) && close(pr.b, prof.dims.b))) { [U, V] = [V, mul(U, -1)]; off = [off[1], -off[0]]; }   // a tube lying on its side: the catalog's standing one, turned 90 degrees
        }
        else {
          const p = { kind, ...prof.dims };
          if (kind === 'I' && !(p.r >= 0)) p.r = 0;
          profileName = custom(customs, prof.pname, p, kind + ' ' + Object.values(prof.dims).map(r1).join('x'));
        }
        // a profile offset by half its depth along v: top / bottom of steel on the line (or along X, for a tube turned on its side)
        if (Math.abs(off[0]) < 0.01 && off[1] !== 0) {
          const pr = getProfile(profileName, [...customs.values()].map((c) => c.profile));
          const dd = pr ? pr.depth : 0;
          if (Math.abs(off[1] + dd / 2) < 0.01) { position = 'top'; voff = off[1]; }
          else if (Math.abs(off[1] - dd / 2) < 0.01) { position = 'bottom'; voff = off[1]; }
        }
      }
      if (profileName === null) { skip(cls, t('ifcimp.why.profile-hold')); continue; }
      // move the line from the section center back to the reference line for top / bottom
      if (voff) { start = sub(start, mul(V, voff)); end = sub(end, mul(V, voff)); }
      const f0 = frame(start, end, 0);
      const rot = Math.atan2(dot(U, f0.v), dot(U, f0.u)) * 180 / Math.PI;
      const f1 = frame(start, end, rot);
      if (len(sub(f1.u, U)) > 1e-4 || len(sub(f1.v, V)) > 1e-4) { skip(cls, t('ifcimp.why.axes')); continue; }
      if ([...start, ...end].some((v) => !Number.isFinite(v) || Math.abs(v) > 1e7)) { skip(cls, t('ifcimp.why.far')); continue; }
      members.push({ type, profile: profileName, material: cleanText(materialOf.get(id) || '', 30), start: start.map(round3), end: end.map(round3), rotation: round3(((rot % 360) + 360) % 360), position, name: cleanText(val(el.Name) || val(el.Tag) || '', 40), cls, clipped: b.clipped, ...endCutsOf(b, Mel, profileName, start, end, rot, voff), src: id });
    }
  }

  // openings (holes, copes) and fasteners: handled below, so not counted again with "everything else"
  const handled = new Set();
  const voidsOf = new Map();
  for (const rid of ids(W.IFCRELVOIDSELEMENT)) {
    const r = line(rid), el = ref(r?.RelatingBuildingElement), op = ref(r?.RelatedOpeningElement);
    if (el && op) { if (!voidsOf.has(op)) voidsOf.set(op, el); }
  }
  const openingIds = [...ids(W.IFCOPENINGELEMENT), ...ids(W.IFCOPENINGSTANDARDCASE)];
  const allFasteners = [...ids(W.IFCMECHANICALFASTENER), ...ids(W.IFCFASTENER)];
  // a weld is no bolt: ours comes back on its two parts, one of another program is only counted
  const weldIds = allFasteners.filter((id) => { const l = line(id); return (clsName(l) === 'IfcFastener' && /WELD/i.test(String(val(l.PredefinedType) || val(l.ObjectType) || ''))) || !!ownProps.get(id)?.WeldDefinition; }), welding = new Set(weldIds);
  const fastenerIds = welding.size ? allFasteners.filter((id) => !welding.has(id)) : allFasteners;
  const weldEnds = new Map();
  if (welding.size) for (const rid of ids(W.IFCRELCONNECTSWITHREALIZINGELEMENTS)) { const r = line(rid); for (const x of r.RealizingElements || []) if (welding.has(ref(x))) weldEnds.set(ref(x), [ref(r.RelatingElement), ref(r.RelatedElement)]); }
  for (const x of weldIds) handled.add(x);
  for (const x of [...openingIds, ...fastenerIds, ...handledRc, ...gwDefs.keys(), ...masDefs.keys(), ...coverOf.keys(), ...ids(W.IFCREINFORCINGBAR), ...handFits]) handled.add(x);
  // openings voiding a concrete element of ours are part of its definition (made again from it)
  const rcOpenings = new Set([...voidsOf].filter(([, el]) => rcDefs.has(el)).map(([op]) => op));
  /** An opening's or fastener's extrusion in world mm: { O (base of the profile's center), ext, depth, prof } or { why }. */
  const extrusionOf = (el) => {
    const b = bodySolid(el);
    return b.why ? { why: b.why, all: b.all } : extrusionAt(el, b);
  };
  const extrusionAt = (el, b) => {
    const pd = line(ref(b.solid.SweptArea));
    if (!pd) return { why: t('ifcimp.why.no-profile') };
    const Mel = el.ObjectPlacement ? placement(ref(el.ObjectPlacement)) : I4();
    const Ms = compose(compose(Mel, b.M), b.solid.Position ? axis3(ref(b.solid.Position)) : I4());
    const c = clsName(pd);
    const pos = pd.Position ? axis3(ref(pd.Position)) : I4();
    const O = mul(apply(Ms, pos.O), toMm), ext = norm(applyDir(Ms, dirOf(ref(b.solid.ExtrudedDirection)))), depth = Number(val(b.solid.Depth)) * toMm;
    if (!(depth > 0.01)) return { why: t('ifcimp.why.opening-flat') };
    if (c === 'IfcCircleProfileDef') return { O, ext, depth, prof: { kind: 'circle', r: n(pd.Radius) } };
    if (c === 'IfcRectangleProfileDef') return { O, ext, depth, prof: { kind: 'rect', x: n(pd.XDim), y: n(pd.YDim), X: norm(applyDir(Ms, pos.X)), Y: norm(applyDir(Ms, pos.Y)) } };
    // a slot: a rounded rectangle with half circles for ends, or the same drawn as a curve
    if (c === 'IfcRoundedRectangleProfileDef') {
      const x = n(pd.XDim), y = n(pd.YDim);
      if (Math.abs(n(pd.RoundingRadius) - Math.min(x, y) / 2) < 0.1 && Math.abs(x - y) > 0.1) return { O, ext, depth, prof: { kind: 'slot', r: Math.min(x, y) / 2, run: Math.abs(x - y), dir: norm(applyDir(Ms, x > y ? pos.X : pos.Y)) } };
    }
    const loop = c === 'IfcArbitraryClosedProfileDef' ? readCurve(ref(pd.OuterCurve))?.loop : null, slot = loop ? slotOfLoop(loop) : null;
    if (slot) return { O: mul(apply(Ms, [...slot.c, 0]), toMm), ext, depth, prof: { kind: 'slot', r: slot.r * toMm, run: slot.run * toMm, dir: norm(applyDir(Ms, [...slot.dir, 0])) } };
    return { why: t('ifcimp.why.opening-shape', { cls: c }), ...(loop ? { ext, depth, loop: loop.map((q) => mul(apply(Ms, [q[0], q[1], 0]), toMm)) } : {}) };   // loop: what it is all the same, for a cut that has a shape of its own
  };

  /** An opening as a slot of a tube: a rectangle along the tube through one wall or two, or a slot open at the tube's end; null when it is not one. */
  const tubeSlot = (e, pr, f, voff) => {
    const q = e.prof;
    if ((pr.kind !== 'RHS' && pr.kind !== 'CHS') || Math.abs(dot(e.ext, f.x)) > 0.002 || q.kind === 'circle') return null;
    const along = q.kind === 'slot' ? q.dir : Math.abs(dot(q.X, f.x)) > 0.9999 ? q.X : Math.abs(dot(q.Y, f.x)) > 0.9999 ? q.Y : null;
    if (!along || Math.abs(dot(along, f.x)) < 0.9999) return null;
    const long = q.kind === 'slot' ? q.run + 2 * q.r : along === q.X ? q.x : q.y, width = q.kind === 'slot' ? 2 * q.r : along === q.X ? q.y : q.x, n = cross(f.x, e.ext);
    const at = add(e.O, mul(e.ext, e.depth / 2)), l = toLocal(f, at, voff), x0 = l.x - long / 2, x1 = l.x + long / 2, L = f.len, start = x0 <= 0.5, end = x1 >= L - 0.5;
    if ((start && end) || (q.kind === 'slot' && !start && !end) || width >= (Math.abs(dot(n, f.u)) > 0.7 ? pr.width : pr.depth) - 1) return null;   // round at both ends, inside the tube: a slotted hole
    const reach = dot(e.ext, f.u) * l.u + dot(e.ext, f.v) * l.v, half = (Math.abs(dot(e.ext, f.u)) > 0.7 ? pr.width : pr.depth) / 2 - pr.t / 2, hi = reach + e.depth / 2 >= half, lo = reach - e.depth / 2 <= -half;
    if (!hi && !lo) return null;
    const round = q.kind === 'slot' ? 1 : 0, w = r2(width), base = { n, width: w };
    if (start || end) return hi && lo ? localCut({ ...base, kind: 'endslot', end: start ? 'start' : 'end', tip: add(at, mul(f.x, start ? r2(x1) - l.x : L - r2(L - x0) - l.x)), round }, { frame: f, voff, length: L, profile: pr }) : null;
    return localCut({ ...base, kind: 'wallslot', at, length: r2(long), ...(hi && lo ? {} : { side: hi ? e.ext : mul(e.ext, -1) }) }, { frame: f, voff, length: L, profile: pr });
  };

  /** The bolts in a fastener of several bodies: its round extrusions longer than thick (a head, a nut or a washer is not), those that touch on one line taken as one. None when they do not all run the same way: a bent rod. */
  const rodsOf = (el, all) => {
    const rods = [], round = all.filter((f) => f.solid && !f.tapered).map((f) => extrusionAt(el, f)).filter((x) => x.prof?.kind === 'circle' && x.depth > 2 * x.prof.r).sort((a, b) => b.depth - a.depth);
    if (round.some((e) => Math.abs(dot(e.ext, round[0].ext)) < 0.9999)) return rods;
    for (const e of round) {
      const same = (r) => {
        const v = sub(e.O, r.O), from = dot(v, r.ext), to = from + e.depth * dot(e.ext, r.ext);
        return len(cross(v, r.ext)) < 1 && Math.min(from, to) < r.depth + 1 && Math.max(from, to) > -1;
      };
      if (!rods.some(same)) rods.push(e);
    }
    return rods;
  };

  // everything else that is a physical element, counted by class
  // assemblies (FX.852): handled below, after their parts are members
  const assemblyIds = ids(W.IFCELEMENTASSEMBLY);
  for (const x of assemblyIds) handled.add(x);
  const kids = new Map();
  for (const rid of [...ids(W.IFCRELAGGREGATES), ...ids(W.IFCRELNESTS)]) {
    const r = line(rid), parent = ref(r?.RelatingObject);
    if (parent === null) continue;
    if (!kids.has(parent)) kids.set(parent, []);
    kids.get(parent).push(...(r.RelatedObjects || []).map(ref));
  }
  const studsOf = (src) => { let o = null; try { o = JSON.parse(String(ownProps.get(src)?.ShearStuds || 'null')); } catch { /* not ours */ } const s = cleanStuds(o); return s ? { spec: s, tag: String(o.id || '') } : null; };
  let feetOf = null; const studFeet = () => { if (feetOf) return feetOf; feetOf = new Map(); for (const id of fastenerIds) { const fe = line(id); if (fe?.ObjectPlacement && /STUDSHEAR/i.test(String(val(fe.PredefinedType) || ''))) { const k = String(val(fe.Tag) || ''); if (!feetOf.has(k)) feetOf.set(k, []); feetOf.get(k).push(mul(placement(ref(fe.ObjectPlacement)).O, toMm)); } } return feetOf; };
  /** In the ribs of a deck they are counted from the start of a beam, and one that is read starts where its steel does. */
  const studsOn = (m) => { const q = studsOf(m.src); if (q?.spec.mode !== STUD_RIBS) return q?.spec; const d = norm(sub(m.end, m.start)); return seatStuds(q.spec, (studFeet().get(q.tag) || []).map((p) => dot(sub(p, m.start), d))); };
  const studded = new Set();   // the tags of the studs that come with their beam: made again from its definition, not read one by one
  const REASON = {
    IfcFooting: 'ifcimp.why.footings',
    IfcReinforcingBar: 'ifcimp.why.rebar',
  };
  // loose bars: every IfcReinforcingBar not aggregated to one of our own concrete elements
  const rebar = readRebar({
    ids: (k) => (k === W.IFCREINFORCINGBAR ? ids(k).filter((x) => !handBars.has(x)) : ids(k)), line, ref, val, clsName, toMm, apply,
    placementOf: (el) => (el.ObjectPlacement ? placement(ref(el.ObjectPlacement)) : I4()),
    axisOf: (id, M) => compose(M, axis3(id)),
    mapped: (M, src, it) => compose(compose(M, cartOp(ref(it.MappingTarget))), src ? axis3(ref(src.MappingOrigin)) : I4()),
    T: { REINFORCINGBAR: W.IFCREINFORCINGBAR, RELAGGREGATES: W.IFCRELAGGREGATES, RELNESTS: W.IFCRELNESTS },
  });
  const ownGuids = new Set([...handledRc].map((id) => String(val(line(id)?.GlobalId) || '')));
  const looseIn = rebar.bars.filter((b) => !(b.host && ownGuids.has(b.host.guid)));
  const regenerated = rebar.bars.length - looseIn.length;
  for (const sk of rebar.skipped) for (let i = 0; i < sk.n; i++) skip('IfcReinforcingBar', t('ifcimp.why.bar-' + sk.code));
  // MW.1506: the corbels of our own columns come back from the column's definition
  for (const rid of ids(W.IFCRELAGGREGATES)) {
    const r = line(rid);
    if (!rcDefs.has(ref(r?.RelatingObject))) continue;
    for (const o of r.RelatedObjects || []) { const p = line(ref(o)); if (clsName(p) === 'IfcBuildingElementProxy' && String(val(p.ObjectType) || '') === 'CORBEL') handled.add(ref(o)); }
  }
  for (const ty of api.GetAllTypesOfModel(mid) || []) {
    if (!api.IsIfcElement(ty.typeID) || /^IFC(SITE|BUILDING|BUILDINGSTOREY|GRID|PROJECT)$/i.test(String(ty.typeName))) continue;
    const list = ids(ty.typeID).filter((x) => !steelIds.has(x) && !handled.has(x));
    if (!list.length) continue;
    const cls = clsName(line(list[0]));
    const why = t(REASON[cls] || 'ifcimp.why.not-steel');
    for (let i = 0; i < list.length; i++) skip(cls, why);
  }

  let noMaterial = 0; const given = new Set();   // parts the file gives no material, and what they were given
  let boltsN = 0, bundleN = 0;   // loose bolts made, and fasteners of several bodies that could not be told apart
  let clippedN = 0, cutPartN = 0, plateGroups = 0, builtUpN = 0, weldedN = 0;   // FX.1152: what the report says about plate groups
  const rcReport = { elements: 0, openings: 0, regenerated, loose: 0, sizes: {}, unknownSize: 0, lengthDiff: 0, hosts: new Map() };
  model.change(t('ifcimp.undo'), (tx) => {
    if (levels.length) tx.setLevels(levels);
    if (rcSettings.size) tx.setRcSettings({ fit: null, ...[...rcSettings.values()][0] });   // one set for the model: the bars below are worked out with it, and stay as they were in the file where it says nothing of beams over columns
    if (rcDefs.size) {
      const used = tx.rcState().settings, same = (s) => !!s && Object.keys({ ...used, ...s }).every((k) => k === 'inner' || JSON.stringify(s[k]) === JSON.stringify(used[k]));
      const n = [...rcDefs.keys()].filter((id) => !same(rcSettings.get(id))).length;
      if (n) warnings.push(t('ifcimp.warn.rc-settings', { n, code: codeText(used.code), fc: used.fc, fy: used.fy }));
    }
    const slabAt = new Map();   // the GlobalId of a slab of ours → what it is here
    for (const [id, def] of rcDefs) {
      const el = line(id), cls = clsName(el);
      try {
        const nid = tx.addRc(def); slabAt.set(String(val(el.GlobalId)), nid);
        converted[cls] = (converted[cls] || 0) + 1; rcReport.elements++;
        const placed = rcPlaced.get(id);   // MW.1506: untrusted, so cleaned record by record
        if (placed) {
          const take = (key, list, clean, prefix) => {
            for (const raw of (Array.isArray(list) ? list : []).slice(0, 8)) {
              const rec = clean({ ...raw, host: { ...raw?.host, el: nid } });
              if (!rec?.host) continue;
              const have = tx.s[key] || [];
              let n = 1; while (have.some((x) => x.id === rec.id)) rec.id = prefix + ++n;
              if (have.length < 50) tx.s[key] = [...have, rec];
            }
          };
          take('dappedEnds', placed.dap, cleanDapped, 'de');
          take('corbels', placed.corbel, cleanCorbel, 'cb');
        }
      } catch (e) { skip(cls, e.message); }
    }
    for (const [id, w] of gwDefs) { const cls = clsName(line(id)); try { tx.addGeneric({ ...w, phase: Number(ownProps.get(id)?.Phase) || 1 }); converted[cls] = (converted[cls] || 0) + 1; } catch (e) { skip(cls, e.message); } }
    for (const [id, w] of masDefs) { const cls = clsName(line(id)); try { tx.addMasonry({ ...w, phase: Number(ownProps.get(id)?.Phase) || 1 }); converted[cls] = (converted[cls] || 0) + 1; } catch (e) { skip(cls, e.message); } }
    for (const id of masKids) { const cls = clsName(line(id)); converted[cls] = (converted[cls] || 0) + 1; }
    if (coverSets.size) {   // after the slabs, in the order of the file, for what one of them is goes by those beside it
      const mine = new Map(), seen = new Set(); for (const [o, g] of coverOf) (mine.get(g) || mine.set(g, []).get(g)).push(o);
      for (const [g, c] of coverSets) {
        const el = line(g), guid = String(val(el?.GlobalId)), list = mine.get(g) || []; let why = seen.has(guid) ? t('ifcimp.why.cover-twice') : c.why === 'version' || c.why === 'record' ? t('ifcimp.why.cover-' + c.why) : c.why ? coverWhy(c) : ''; seen.add(guid);
        if (!why) try { const r = bringCover(tx, c, { slab: slabAt.get(c.slab) ?? null, phase: Number(ownProps.get(g)?.Phase) || 1 }); if (r.why) why = coverWhy(r); else { coverBack.n++; coverBack.pieces += list.length; if (r.points) coverBack.points++; const said = r.bare ? [] : list.flatMap((o) => stopSaid.get(o) || []); if (said.length) stopsAt.set(r.id, said); const gone = (c.lost || 0) + (r.bare ? list.filter((o) => String(val(line(o)?.ObjectType)) === 'POUR STOP').length : 0); if (gone) coverBack.lost = (coverBack.lost || 0) + gone; } } catch (e) { why = e.message; }
        for (const o of list) { const cls = clsName(line(o)); if (why) skip(cls, why); else converted[cls] = (converted[cls] || 0) + 1; }
        if (why && !list.length) skip('IfcGroup', why);
      }
    }
    if (looseIn.length) {
      const list = [];
      for (const b of looseIn) {
        const size = barFor(b.db, BARS);
        const bar = size ? size.name : 'Ø' + Math.round(b.db * 10) / 10;
        if (!size) rcReport.unknownSize++;
        rcReport.sizes[bar] = (rcReport.sizes[bar] || 0) + 1;
        const hk = b.host ? (b.host.name || b.host.cls) : '';
        if (hk) rcReport.hosts.set(hk, (rcReport.hosts.get(hk) || 0) + 1);
        const item = { bar, db: b.db, pts: b.pts, rc: b.rc, ...(b.radii ? { radii: b.radii } : {}), mark: cleanText(b.mark, 20) };
        if (b.host) item.host = { guid: cleanText(b.host.guid, 22), cls: cleanText(b.host.cls, 40), name: cleanText(b.host.name, 60) };
        if (b.fileLength) { item.fileLength = b.fileLength; if (Math.abs(centerLength(b.pts, b.radii || b.rc) - b.fileLength) > 1) rcReport.lengthDiff++; }
        list.push(item);
      }
      tx.addLoose(list);
      rcReport.loose = list.length;
      converted.IfcReinforcingBar = (converted.IfcReinforcingBar || 0) + list.length;
    }
    if (regenerated) converted.IfcReinforcingBar = (converted.IfcReinforcingBar || 0) + regenerated;
    let handBack = 0;
    for (const rec of handRecs) { try { const { id: _i, host: _h, ...rest } = rec; tx.addPlaced(rest); handBack++; } catch (e) { skip('IfcReinforcingBar', e.message); } }   // MW.1513: untrusted, cleaned by addPlaced
    if (handBack) converted.IfcReinforcingBar = (converted.IfcReinforcingBar || 0) + handBars.size;
    if (handBack && handFits.size) converted.IfcDiscreteAccessory = handFits.size;   // MW.1656
    tx.setGrids({ x: tidy(gx), y: tidy(gy) });
    for (const g of further) try { tx.putGrid(g); } catch { gridsCut += g.x.length + g.y.length; }
    for (const c of customs.values()) tx.addProfile(c.profile);
    const memberOf = new Map();
    for (const m of members) {
      try {
        const nid = tx.addMember({ ...m, cuts: undefined, material: m.material || undefined, phase: Number(ownProps.get(m.src)?.Phase) || undefined, camber: ownProps.get(m.src)?.Camber, finish: ownProps.get(m.src)?.Finish, studs: studsOn(m) }); if (tx.s.members[tx.s.members.length - 1].studs) studded.add(studsOf(m.src).tag); memberOf.set(m.src, nid); if (!m.material) { noMaterial++; given.add(tx.s.members[tx.s.members.length - 1].material); } converted[m.cls] = (converted[m.cls] || 0) + 1; for (const c of m.cuts || []) tx.addCut(nid, c); if (m.clipped && (m.lost !== false)) { if (m.cuts?.length) cutPartN++; else clippedN++; }
        for (const h of m.faceHoles || []) tx.addHole(nid, h);
      } catch (e) { skip(m.cls, e.message); }
    }
    const got = (cls) => { converted[cls] = (converted[cls] || 0) + 1; };
    keepAssemblies(tx, memberOf, got);
    // holes and copes
    for (const oid of openingIds) {
      const op = line(oid), cls = clsName(op);
      if (rcOpenings.has(oid)) { got(cls); rcReport.openings++; continue; } if (gwDefs.has(voidsOf.get(oid)) || masDefs.has(voidsOf.get(oid))) { got(cls); continue; }
      const host = voidsOf.get(oid), mid2 = host !== undefined ? memberOf.get(host) : undefined;
      if (mid2 === undefined) { skip(cls, t(host === undefined ? 'ifcimp.why.opening-alone' : 'ifcimp.why.opening-host')); continue; }
      const e = extrusionOf(op);
      const m = tx.s.members.find((x) => x.id === mid2);
      const pr = getProfile(m.profile, tx.s.profiles);
      const voff = voffFor(m.position, pr.depth), spot = m.curve && !e.why ? seatOn(m, add(e.O, mul(e.ext, e.depth / 2)), voff) : null, f = spot ? spot.f : frame(m.start, m.end, m.rotation);   // a rolled member: the axes where the hole is
      if (m.curve && !(e.prof?.kind === 'circle' || e.prof?.kind === 'slot')) {   // a cope that follows the bend, or nothing we have
        const pts = openingCorners(bodySolid(op), op, RH), c = pts && copeOn(m, pr, voff, pts, saidOf(ownProps.get(oid)?.Cope));
        if (!c) { skip(cls, t('ifcimp.why.opening-rolled')); continue; }
        try { tx.addCut(mid2, c); got(cls); } catch (err) { skip(cls, err.message); } continue;
      }
      if (!m.curve && ownProps.get(oid)?.CutShape) { const c = carveFrom(ownProps.get(oid).CutShape, e, pr, f, voff); if (c) { try { tx.addCut(mid2, c); got(cls); } catch (err) { skip(cls, err.message); } continue; } }
      const hole = !m.curve && e.loop && (accessFromLoop(e, pr, f, voff) || rbsFromLoop(e, pr, f, voff));   // a weld access hole (access-hole.js)
      if (hole) { try { tx.addCut(mid2, hole); got(cls); } catch (err) { skip(cls, err.message); } continue; }
      if (e.why) { skip(cls, e.why); continue; }
      const ax = dot(e.ext, f.x), au = dot(e.ext, f.u), av = dot(e.ext, f.v);
      const slot = m.curve ? null : tubeSlot(e, pr, f, voff);   // a slot in a tube's walls (part-cuts.js)
      if (slot) { try { tx.addCut(mid2, slot); got(cls); } catch (err) { skip(cls, err.message); } continue; }
      if (e.prof.kind === 'circle' || e.prof.kind === 'slot') {
        const mid = add(e.O, mul(e.ext, e.depth / 2)), l = spot ? spot.l : toLocal(f, mid, voff);
        const k = pr.kind;
        let faces = [], y = 0;
        if (Math.abs(ax) > 0.02) { skip(cls, t('ifcimp.why.hole-slanted')); continue; }
        if (Math.abs(au) > 0.98 && k !== 'PL') { faces = ['web']; y = l.v; }
        else if (Math.abs(av) > 0.98) {
          y = l.u;
          if (k === 'PL') faces = ['plate']; else if (k === 'L') faces = ['bottom'];
          else {   // each wall or flange it goes through; one that goes through none: the nearer
            faces = ['top', 'bottom'].filter((face) => Math.abs(l.v - holeSpot(pr, { face, y, d: 2 * e.prof.r }).v) < e.depth / 2);
            if (!faces.length) faces = [l.v > 0 ? 'top' : 'bottom'];
          }
        }
        if (!faces.length) { skip(cls, t('ifcimp.why.hole-face')); continue; }
        if (l.x < -0.5 || l.x > f.len + 0.5) { skip(cls, t('ifcimp.why.hole-off')); continue; }
        const wide = k === 'RHS' ? pr.b : k === 'CHS' ? pr.D : 0;
        const wall = wide && faces[0] === 'web' && e.depth < wide / 2 && Math.abs(l.u) > wide / 4 ? Math.sign(l.u) : 0;   // an opening in one wall of a tube
        if (wall && k === 'CHS') { skip(cls, t('ifcimp.why.hole-pipe-side')); continue; }   // a model has no such hole (slot.js wallOf)
        const d = r2(2 * e.prof.r), x = round3(l.x), yy = round3(y);
        let failed = '';
        for (const face of faces) if (!m.holes.some((h) => h.face === face && Math.abs(h.x - x) < 0.5 && Math.abs(h.y - yy) < 0.5 && Math.abs(h.d - d) < 0.05 && (h.wall || 0) === wall)) {
          const sd = e.prof.dir, slot = sd ? { run: r2(e.prof.run), a: Math.atan2(dot(sd, face === 'web' ? f.v : f.u), dot(sd, f.x)) * 180 / Math.PI } : null;
          try { tx.addHole(mid2, { face, x, y: yy, d, ...(slot ? { slot } : {}), ...(wall ? { wall } : {}) }); } catch (err) { failed = err.message; }
        }
        if (failed) skip(cls, failed); else got(cls);
        continue;
      }
      // a rectangle: a cope when it takes the full width from one end, from the top or the bottom
      const pts = [];
      for (const s0 of [0, e.depth]) for (const a of [-1, 1]) for (const b of [-1, 1]) pts.push(toLocal(f, add(add(add(e.O, mul(e.ext, s0)), mul(e.prof.X, a * e.prof.x / 2)), mul(e.prof.Y, b * e.prof.y / 2)), voff));
      const lo = (k) => Math.min(...pts.map((q) => q[k])), hi = (k) => Math.max(...pts.map((q) => q[k]));
      const L = f.len, h2 = pr.depth / 2, w2 = pr.width / 2;
      const okKind = pr.kind === 'I' || pr.kind === 'C' || pr.kind === 'T';
      const atStart = lo('x') <= 0.5 && hi('x') > 0.5, atEnd = hi('x') >= L - 0.5 && lo('x') < L - 0.5;
      const fromTop = hi('v') >= h2 - 0.5 && lo('v') > -h2 + 0.5, fromBottom = lo('v') <= -h2 + 0.5 && hi('v') < h2 - 0.5;
      if (!okKind || lo('u') > -w2 + 0.5 || hi('u') < w2 - 0.5 || atStart === atEnd || fromTop === fromBottom) { skip(cls, t('ifcimp.why.opening-rect')); continue; }
      if (![e.ext, e.prof.X, e.prof.Y].every((a) => [f.x, f.u, f.v].some((b) => Math.abs(dot(a, b)) > 0.9999))) { skip(cls, t('ifcimp.why.opening-turned')); continue; }
      const length = Math.round((atStart ? Math.min(hi('x'), L) : L - Math.max(lo('x'), 0)) * 2) / 2;
      const depth = Math.round((fromTop ? h2 - lo('v') : hi('v') + h2) * 2) / 2;
      try { tx.addCut(mid2, { kind: 'cope', end: atStart ? 'start' : 'end', side: fromTop ? 'top' : 'bottom', length, depth }); got(cls); }
      catch (err) { skip(cls, err.message); }
    }
    // welds
    for (const wid of weldIds) {
      const fe = line(wid), cls = clsName(fe), own = ownProps.get(wid) || {}, on = (weldEnds.get(wid) || []).map((x) => memberOf.get(x));
      let def = null, path = null;
      try { def = JSON.parse(String(own.WeldDefinition || 'null')); path = JSON.parse(String(own.WeldPath || 'null')); } catch { /* not ours */ }
      if (!def || !Array.isArray(path) || path.length < 2 || !path.every((p) => Array.isArray(p) && p.length === 3 && p.every(Number.isFinite))) { skip(cls, t('ifcimp.why.weld')); continue; }
      if (on.length !== 2 || on.includes(undefined)) { skip(cls, t('ifcimp.why.weld-parts')); continue; }
      const Mel = fe.ObjectPlacement ? placement(ref(fe.ObjectPlacement)) : I4(), line3 = path.map((p) => add(mul(Mel.O, toMm), applyDir(Mel, p)));
      // on the part whose edge it is, else the second (the one that is welded on)
      const seats = [on[1], on[0]].map((id) => { const m = tx.s.members.find((x) => x.id === id), part = bare(m, tx.s.profiles); return part && seat(part, line3, m); }).filter(Boolean), at = seats.find((x) => x.kind === 'edge') || seats[0];
      try { tx.addWeld({ ...def, on, at }); got(cls); } catch (err) { skip(cls, err.message); }
    }
    // bolts
    for (const fid of fastenerIds) {
      const fe = line(fid), cls = clsName(fe);
      if (/STUDSHEAR/i.test(String(val(fe.PredefinedType) || '')) && studded.has(String(val(fe.Tag) || ''))) { got(cls); continue; }
      const e = extrusionOf(fe);
      const Mel = fe.ObjectPlacement ? placement(ref(fe.ObjectPlacement)) : I4();
      const rods = e.all?.length > 1 ? rodsOf(fe, e.all) : [];
      if (e.all?.length > 1 && !rods.length) bundleN++;
      const list = rods.length > 1 ? rods : [e];
      const sizes = list.map((b) => ({
        d: fe.NominalDiameter !== undefined && fe.NominalDiameter !== null ? n(fe.NominalDiameter) : b.prof?.kind === 'circle' ? 2 * b.prof.r : NaN,
        L: fe.NominalLength !== undefined && fe.NominalLength !== null ? n(fe.NominalLength) : b.why ? NaN : b.depth,
        head: b.why ? mul(Mel.O, toMm) : b.O, axis: b.why ? norm(Mel.Z) : b.ext,
      }));
      if (sizes.some(({ d, L }) => !(d > 0) || !(L > 0))) { skip(cls, t('ifcimp.why.bolt-size')); continue; }
      const kind = /ANCHOR/i.test(String(val(fe.PredefinedType) || '')) ? 'ANCHORBOLT' : 'BOLT';
      const grade = cleanText(val(fe.ObjectType) || materialOf.get(fid) || '', 20);
      try { for (const { d, L, head, axis } of sizes) { tx.addBolt({ d: r2(d), length: r2(L), grade, kind, head: head.map(round3), axis }); boltsN++; } got(cls); }
      catch (err) { skip(cls, err.message); }
    }
  });
  /** Each IfcElementAssembly whose parts came in welds them to its main one. Inside the import's change. */
  function keepAssemblies(tx, memberOf, got) {
    const inner = new Set(assemblyIds.flatMap((a) => (kids.get(a) || []).filter((c) => assemblyIds.includes(c))));
    const partsOf = (a, d = 0) => (d > 8 ? [] : (kids.get(a) || []).flatMap((c) => (memberOf.has(c) ? [c] : partsOf(c, d + 1))));
    const used = new Set();
    for (const a of assemblyIds) {
      const el = line(a), cls = clsName(el);
      const src = partsOf(a).filter((c) => !used.has(c));
      if (!src.length) { skip(cls, t('ifcimp.why.assembly-empty')); continue; }
      got(cls);
      if (inner.has(a)) continue;                                  // its parts belong to the assembly around it
      for (const c of src) used.add(c);
      const rows = src.map((c) => {
        const m = tx.s.members.find((x) => x.id === memberOf.get(c));
        const pr = getProfile(m.profile, tx.s.profiles), L = len(sub(m.end, m.start));
        return { src: c, id: m.id, plate: m.type === 'plate', volume: m.type === 'plate' ? outlineArea(m.outline || rectOutline(L, pr.b)) * pr.t : pr.area * L };
      }).sort((x, y) => x.plate - y.plate || y.volume - x.volume);
      const main = rows[0];
      for (const r of rows.slice(1)) {
        const w = Number(ownProps.get(r.src)?.WeldSize);
        tx.setAttach([r.id], main.id, w > 0 && w <= 100 ? w : 0);
        if (w > 0 && w <= 100) weldedN++;
      }
      if (rows.length < 2) continue;
      if (main.plate && rows.every((r) => r.plate)) plateGroups++;
      const tag = String(val(el.Tag) || val(el.Name) || '');
      const patch = {};
      if (main.plate && /^(\d+-)?B\d+$/.test(tag)) patch.asmAs = 'beam';
      else if (main.plate && /^(\d+-)?C\d+$/.test(tag)) patch.asmAs = 'column';
      const m = tx.s.members.find((x) => x.id === main.id);
      Object.assign(m, patch);
      for (const r of rows) {   // a tapered beam of ours: the sizes and which plate is which
        let b = null;
        try { b = JSON.parse(String(ownProps.get(r.src)?.BuiltUp || '')); } catch { b = null; }
        if (!b || !['web', 'top', 'bottom'].includes(b.role)) continue;
        const q = tx.s.members.find((x) => x.id === r.id);
        const spec = b.role === 'web' ? cleanBuiltup(b) : null;
        if (b.role === 'web' ? r.id !== main.id || !spec.ok : r.id === main.id) continue;
        q.role = b.role;
        if (spec) { q.builtup = spec.spec; builtUpN++; }
      }
    }
  }
  if (stopsAt.size) { const n = otherStops(model.state, stopsAt); if (n) coverBack.stops = n; }   // now that the beams are in
  if (noMaterial) warnings.push(t('ifcimp.warn.no-material', { n: noMaterial, list: [...given].join(', ') }));
  const near = members.filter((m) => m.near > 0); if (near.length) warnings.push(t('ifcimp.warn.near-cut', { n: near.length, d: near.reduce((s, m) => Math.max(s, m.near), 0).toFixed(1) }));
  if (clippedN) warnings.push(t('ifcimp.warn.clipped', { n: clippedN }));
  if (cutPartN) warnings.push(t('ifcimp.warn.cut-part', { n: cutPartN }));
  if (bundleN) warnings.push(t('ifcimp.warn.bolt-bodies', { n: bundleN }));
  if (gridsCut) warnings.push(t('ifcimp.warn.grids', { n: gridsCut, max: MAX_GRIDS }));
  if (plateGroups > builtUpN) warnings.push(t('ifcimp.warn.plate-groups', { n: plateGroups - builtUpN }));   // FX.1152
  const notList = [...notConverted].map(([k, nn]) => { const [cls, why] = k.split('|'); return { cls, n: nn, why }; }).sort((a, b) => b.n - a.n || a.cls.localeCompare(b.cls));
  return {
    state: model.state,
    report: { schema, unit: unitName, toMm, converted, notConverted: notList, rc: { ...rcReport, hosts: [...rcReport.hosts].map(([name, n]) => ({ name, n })) }, grids: model.state.grids.x.length + model.state.grids.y.length + (model.state.moreGrids || []).reduce((n, g) => n + g.x.length + g.y.length, 0), levels: levels.length, customProfiles: [...customs.values()].map((c) => c.profile.name), bolts: boltsN, builtUp: builtUpN, welded: weldedN, ...(coverBack.n ? { covers: coverBack } : {}), warnings: [...new Set(warnings)] },
  };
}

/** A custom profile for dims: reuses one with the same dims; name from the file (made unique). Returns its name or null. */
function custom(customs, pname, p, fallback) {
  const key = JSON.stringify(Object.entries(p).map(([k, v]) => [k, typeof v === 'number' ? Math.round(v * 100) / 100 : v]));
  if (customs.has(key)) return customs.get(key).profile.name;
  let base = cleanText(pname || fallback, 34) || fallback;
  if (PLATE_NAME.test(base)) base = fallback;   // a plate's name is never free, whatever follows it
  let name = base.trim();
  base = base.slice(0, 30).trim();
  const names = customs.names ??= new Map();   // the names given, in capitals → the next number to try after each
  const taken = (nm) => CATALOG.has(nm.toUpperCase()) || names.has(nm.toUpperCase());
  if (taken(name)) name = base + ' (file)';
  const at = base.toUpperCase() + ' (';
  let i = names.get(at) || 2;
  for (const last = i + customs.size + CATALOG.size; taken(name) && i <= last; i++) name = base + ' (' + i + ')';   // one of them is free
  names.set(at, i);
  const r = cleanCustom({ ...p, name });
  if (!r.ok) return null;
  customs.set(key, r);
  names.set(r.profile.name.toUpperCase(), 0);
  return r.profile.name;
}

/**
 * The width of the strip an outline is, when it is one all along (a bent plate seen from its side: two faces the same distance apart), else 0.
 * A strip of length L and width w has the area L·w and half the perimeter L + w; then most of its edge must have the other face at w.
 * A bend is round on its outside, so a bent plate has four sharp corners, those of its ends; an L or U cut from plate has more.
 */
function stripWidth(o) {
  if (o.inner?.length) return 0;
  const half = outlinePerimeter(o) / 2, d = half * half - 4 * outlineArea(o);
  if (d < 0) return 0;
  const w = (half - Math.sqrt(d)) / 2, poly = tessellate(o.pts), step = Math.max(w / 2, half / 400);
  const edges = poly.map((a, i) => { const b = poly[(i + 1) % poly.length]; return { a, d: [b[0] - a[0], b[1] - a[1]] }; }).filter((e) => Math.hypot(...e.d) > 1e-6);
  const sharp = edges.filter(({ d: q }, i) => { const p = edges.at(i - 1).d; return Math.atan2(p[0] * q[1] - p[1] * q[0], p[0] * q[0] + p[1] * q[1]) > Math.PI / 6; });
  if (sharp.length > 4) return 0;
  let same = 0;
  for (const { a, d: [dx, dy] } of edges) {
    const l = Math.hypot(dx, dy), k = Math.max(1, Math.ceil(l / step)), nx = -dy / l, ny = dx / l;   // into the plate: the outline runs counter-clockwise
    for (let i = 0; i < k; i++) {
      const s = (i + 0.5) / k, px = a[0] + dx * s, py = a[1] + dy * s;
      let near = Infinity;
      for (const q of edges) {
        const c = nx * q.d[1] - ny * q.d[0];
        if (Math.abs(c) < 1e-9) continue;
        const ex = q.a[0] - px, ey = q.a[1] - py, far = (ex * q.d[1] - ey * q.d[0]) / c, at = (ex * ny - ey * nx) / c;
        if (far > 1e-6 && far < near && at >= 0 && at <= 1) near = far;
      }
      if (Math.abs(near - w) <= 0.05 * w) same += l / k;
    }
  }
  return same > half ? w : 0;
}

/** Element id → material name (IfcMaterial, or the first of a layer / profile / constituent set), its own or else its type's. */
function materialMap(W, api, mid, ids, line, ref, val, clsName) {
  const out = new Map();
  const nameOf = (id, d = 0) => {
    const m = line(id);
    if (!m || d > 4) return '';
    const c = clsName(m);
    if (c === 'IfcMaterial') return val(m.Name) || '';
    if (c === 'IfcMaterialProfileSetUsage' || c === 'IfcMaterialProfileSetUsageTapering') return nameOf(ref(m.ForProfileSet), d + 1);
    if (c === 'IfcMaterialLayerSetUsage') return nameOf(ref(m.ForLayerSet), d + 1);
    if (c === 'IfcMaterialProfileSet') return nameOf(ref((m.MaterialProfiles || [])[0]), d + 1);
    if (c === 'IfcMaterialLayerSet') return nameOf(ref((m.MaterialLayers || [])[0]), d + 1);
    if (c === 'IfcMaterialConstituentSet') return nameOf(ref((m.MaterialConstituents || [])[0]), d + 1);
    if (c === 'IfcMaterialProfile' || c === 'IfcMaterialLayer' || c === 'IfcMaterialConstituent') return nameOf(ref(m.Material), d + 1);
    if (c === 'IfcMaterialList') return nameOf(ref((m.Materials || [])[0]), d + 1);
    return '';
  };
  for (const id of ids(W.IFCRELASSOCIATESMATERIAL)) {
    const r = line(id);
    const nm = nameOf(ref(r.RelatingMaterial));
    if (!nm) continue;
    for (const o of r.RelatedObjects || []) out.set(ref(o), nm);
  }
  for (const id of ids(W.IFCRELDEFINESBYTYPE)) {
    const r = line(id), nm = out.get(ref(r.RelatingType));
    if (nm) for (const o of r.RelatedObjects || []) if (!out.has(ref(o))) out.set(ref(o), nm);
  }
  return out;
}

const PLATE_NAME = /^PL\s*\d/i;
const r1 = (v) => String(Math.round(v * 10) / 10);
const r2 = (v) => Math.round(v * 100) / 100;
const round3 = (v) => Math.round(v * 1000) / 1000 + 0;

/** The report as plain lines (for the dialog and the status bar). */
export function reportLines(report) {
  const conv = Object.entries(report.converted);
  const lines = [];
  lines.push(t('ifcimp.rep.schema', { schema: report.schema, unit: report.unit, factor: Number(report.toMm.toPrecision(6)) }));
  lines.push(t('ifcimp.rep.brought', { what: conv.length ? conv.map(([k, nn]) => nn + ' ' + k).join(', ') : t('ifcimp.rep.no-steel'), levels: report.levels, grids: report.grids }));
  if (report.customProfiles.length) lines.push(t('ifcimp.rep.custom', { list: report.customProfiles.join(', ') }));
  const holes = (report.converted.IfcOpeningElement || 0) + (report.converted.IfcOpeningStandardCase || 0) - (report.rc?.openings || 0), bolts = report.bolts || 0;
  if (holes || bolts) lines.push(t('ifcimp.rep.holes', { holes, bolts }));
  if (report.builtUp) lines.push(t('ifcimp.rep.builtup', { n: report.builtUp, welds: report.welded || 0 }));   // FX.1152
  if (report.covers) { lines.push(t('ifcimp.rep.covers', { n: report.covers.n, pieces: report.covers.pieces })); if (report.covers.points) lines.push(t('ifcimp.cover.points', { n: report.covers.points })); if (report.covers.lost) lines.push(t('ifcimp.cover.lost', { n: report.covers.lost })); if (report.covers.stops) lines.push(t('ifcimp.cover.stops', { n: report.covers.stops })); }
  const rc = report.rc;   // 0.9 RC.1: what was read of the reinforcement
  if (rc && (rc.elements || rc.loose || rc.regenerated)) {
    if (rc.elements) lines.push(t('ifcimp.rep.rc-elements', { n: rc.elements, bars: rc.regenerated }));
    if (rc.loose) lines.push(t('ifcimp.rep.rc-loose', { n: rc.loose, sizes: Object.entries(rc.sizes).map(([k, v]) => v + ' × ' + k).join(', '), hosts: rc.hosts.length }));   // i18n-ignore: counts
    if (rc.unknownSize) lines.push(t('ifcimp.rep.rc-unknown', { n: rc.unknownSize }));
    if (rc.lengthDiff) lines.push(t('ifcimp.rep.rc-length', { n: rc.lengthDiff }));
  }
  return lines;
}
