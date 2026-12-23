/* SPDX-License-Identifier: Apache-2.0 */
/**
 * rmod-ifc.js — an IFC file (2x3, 4, 4x3) as a reference model (rmod-flat.js): every product with a body, where the file puts it, with its openings and cuts; its class, name, layer, level,
 * system and properties; and the lines of its grids, to lay it by. The geometry is made by ./ifc (cc-ifc). No DOM.
 *
 *   readIfc(bytes, { limits, until }) → flat, in mm, + { kind: 'ifc', version, unitMm: 1, unitName, axes: [{ grid, name, p: [x, y], d: [x, y] }], geo: true when the file says where it is on the map }
 * Nothing in the file is run or followed; what cannot be shown is counted in `notes`.
 */
import { IfcFile } from './ifc/model.js';
import { Geometry } from './ifc/geometry.js';
import { setManifold } from './ifc/geo-bool.js';
import { apply } from './ifc/geo-math.js';
import { flatBuilder, RmError, LIMITS } from './rmod-flat.js';
import { solids, clock } from './rmod-bool.js';

const SKIP = ['IFCOPENINGELEMENT', 'IFCSPACE', 'IFCGRID', 'IFCANNOTATION', 'IFCVIRTUALELEMENT'];
/** What the geometry reader says it could not do (its own English), as keys of rm.note.*. */
const NOTES = [[/opening could not be cut/i, 'opening'], [/inside its own openings/i, 'gone'], [/half-space|boolean|bounded half/i, 'cut'], [/^(Ifc\w+) is not drawn yet/i, 'shape'], [/^A (Ifc\w+) could not be built/i, 'shape'], [/^(Ifc\w+) is not cut yet/i, 'cut']];
const show = (v) => (typeof v === 'number' ? String(+v.toPrecision(8)) : v === true ? '✓' : v === false ? '–' : String(v));   // i18n-ignore

export function readIfc(bytes, { limits = LIMITS, until = Infinity } = {}) {
  let f; try { f = IfcFile.open(bytes); } catch { throw new RmError('ifc'); }
  if (!/^IFC(2X|4)/i.test(f.fileSchema || '')) throw new RmError('ifc-version', { version: String(f.fileSchema || '?').slice(0, 40) });
  setManifold(solids); clock.left = 0;
  const geo = new Geometry(f), g = geo.g, B = flatBuilder({ limits, until }), mm = g.lengthUnit * 1000; geo.tracking = true;
  if (!(mm > 0) || !Number.isFinite(mm)) throw new RmError('ifc');
  if (f.errors?.length) B.note('lines', '', f.errors.length);
  const list = geo.products({ exclude: SKIP }); if (list.length > limits.pieces) throw new RmError('pieces', { max: limits.pieces });
  const W = words(f, g, B);
  for (const id of list) {
    const cls = f.schema.pretty(f.type(id)) || f.type(id); let ps = null; B.tick(); clock.until = Math.min(until - 2000, Date.now() + 1000 * limits.seconds / 6);   // one slab with thousands of openings does not cost the whole model
    try { ps = geo.pieces(id); } catch (e) { if (e instanceof RmError) throw e; B.note('shape', cls); }
    if (ps?.length) {
      B.piece(W.of(id, cls));
      for (const p of ps) { const m = geo.mesh(p.geomId); if (m && !m.isEmpty) B.part(m.pos, m.idx, { m: p.matrix.map((v, i) => (i % 4 === 3 ? v : v * mm)), rgb: [p.color.x, p.color.y, p.color.z].map((v) => Math.round(255 * Math.min(1, Math.max(0, v)))) }); }
      if (!B.end()) B.note('empty', cls);
    } else if (ps && geo.bodyReps(id).length) B.note('empty', cls);
    geo.sweep();
  }
  for (const [text, n] of geo.notes) { const h = NOTES.find(([re]) => re.test(text)); B.note(h ? h[1] : 'other', h ? h[0].exec(text)[1] || '' : '', n); }
  if (clock.left) B.note('opening', '', clock.left);
  const spaces = f.ofType('IFCSPACE', true).length; if (spaces) B.note('spaces', '', spaces);
  if (!B.pieces) throw new RmError(B.odd() ? 'numbers' : 'none');
  let where = false; try { where = !!g.georef(); } catch { /* it says nothing that can be read */ }
  return B.finish({ kind: 'ifc', version: String(f.fileSchema), unitMm: 1, unitName: mm === 1 ? 'mm' : mm === 1000 ? 'm' : mm === 10 ? 'cm' : Math.abs(mm - 25.4) < 1e-6 ? 'in' : Math.abs(mm - 304.8) < 1e-3 ? 'ft' : '', axes: gridAxes(f, g, mm), geo: where });
}

/** What the file says of a product besides its shape. */
function words(f, g, B) {
  const list = (type, to) => { try { return f.inverse(type, to); } catch { return new Map(); } }, name = (id) => (id === null || id === undefined ? '' : g.str(g.a(id, 'Name')) || '');
  const inside = list('IFCRELCONTAINEDINSPATIALSTRUCTURE', 'RelatedElements'), whole = list('IFCRELAGGREGATES', 'RelatedObjects'), nests = list('IFCRELNESTS', 'RelatedObjects'), props = list('IFCRELDEFINESBYPROPERTIES', 'RelatedObjects'), kinds = list('IFCRELDEFINESBYTYPE', 'RelatedObjects'), joins = list('IFCRELASSIGNSTOGROUP', 'RelatedObjects'), mats = list('IFCRELASSOCIATESMATERIAL', 'RelatedObjects');
  const layers = new Map(); for (const l of f.ofType('IFCPRESENTATIONLAYERASSIGNMENT', true)) for (const it of g.refs(g.a(l, 'AssignedItems'))) if (!layers.has(it)) layers.set(it, name(l));
  const setOf = new Map(), typeSets = new Map(), levels = new Map();
  /** The storey (or the space, building or site) a product is in, going up what it is part of. */
  function level(id, deep = 0) {
    if (id === null || id === undefined || deep > 24) return ''; if (levels.has(id)) return levels.get(id); const t = f.type(id); let v = '';
    if (t === 'IFCBUILDINGSTOREY' || t === 'IFCBUILDING' || t === 'IFCSITE') v = name(id); else { const r = inside.get(id)?.[0] ?? null, up = r !== null ? g.ref(g.a(r, 'RelatingStructure')) : null; v = up !== null ? level(up, deep + 1) : ''; for (const m of [whole, nests]) if (!v) { const q = m.get(id)?.[0]; if (q !== undefined) v = level(g.ref(g.a(q, 'RelatingObject')), deep + 1); } }
    levels.set(id, v); return v;
  }
  const val = (v) => { if (v === null || v === undefined) return ''; if (Array.isArray(v)) return v.slice(0, 40).map(val).filter(Boolean).join(', '); if (typeof v === 'object') { if ('typed' in v) return val(v.value); if ('enum' in v) return v.enum === 'T' ? show(true) : v.enum === 'F' ? show(false) : v.enum; return ''; } return show(v); };
  function rowsOf(ps) {
    const out = [], t = f.type(ps);
    if (t === 'IFCPROPERTYSET') for (const p of g.refs(g.a(ps, 'HasProperties')).slice(0, 300)) { const k = f.type(p), n = name(p); if (k === 'IFCPROPERTYSINGLEVALUE') out.push([n, val(g.a(p, 'NominalValue'))]); else if (k === 'IFCPROPERTYENUMERATEDVALUE') out.push([n, val(g.a(p, 'EnumerationValues'))]); else if (k === 'IFCPROPERTYLISTVALUE') out.push([n, val(g.a(p, 'ListValues'))]); else if (k === 'IFCPROPERTYBOUNDEDVALUE') out.push([n, val(g.a(p, 'LowerBoundValue')) + ' … ' + val(g.a(p, 'UpperBoundValue'))]); }
    else if (t === 'IFCELEMENTQUANTITY') for (const p of g.refs(g.a(ps, 'Quantities')).slice(0, 300)) { const a = { IFCQUANTITYLENGTH: 'LengthValue', IFCQUANTITYAREA: 'AreaValue', IFCQUANTITYVOLUME: 'VolumeValue', IFCQUANTITYWEIGHT: 'WeightValue', IFCQUANTITYCOUNT: 'CountValue' }[f.type(p)]; if (a) out.push([name(p), val(g.a(p, a))]); }
    return out;
  }
  const set = (ps) => { if (!setOf.has(ps)) { let n = -1; try { n = B.set(name(ps), rowsOf(ps)); } catch { /* unreadable: not shown */ } setOf.set(ps, n); } return setOf.get(ps); };
  const layerOf = (id) => { const pd = g.ref(g.a(id, 'Representation')); for (const r of pd === null ? [] : g.refs(g.a(pd, 'Representations'))) { if (layers.has(r)) return layers.get(r); for (const it of g.refs(g.a(r, 'Items')).slice(0, 20)) { if (layers.has(it)) return layers.get(it); if (g.t(it) === 'IFCMAPPEDITEM') { const src = g.ref(g.a(it, 'MappingSource')), rep = src === null ? null : g.ref(g.a(src, 'MappedRepresentation')); if (layers.has(rep)) return layers.get(rep); for (const q of rep === null ? [] : g.refs(g.a(rep, 'Items')).slice(0, 20)) if (layers.has(q)) return layers.get(q); } } } return ''; };
  function material(id) { const r = mats.get(id)?.[0]; let m = r === undefined ? null : g.ref(g.a(r, 'RelatingMaterial')); for (let k = 0; k < 4 && m !== null; k++) { const t = f.type(m); if (t === 'IFCMATERIAL') return name(m); const to = { IFCMATERIALLAYERSETUSAGE: 'ForLayerSet', IFCMATERIALPROFILESETUSAGE: 'ForProfileSet' }[t], of = { IFCMATERIALLAYERSET: 'MaterialLayers', IFCMATERIALPROFILESET: 'MaterialProfiles', IFCMATERIALLIST: 'Materials', IFCMATERIALCONSTITUENTSET: 'MaterialConstituents' }[t], one = { IFCMATERIALLAYER: 'Material', IFCMATERIALPROFILE: 'Material', IFCMATERIALCONSTITUENT: 'Material' }[t]; m = to || one ? g.ref(g.a(m, to || one)) : of ? g.refs(g.a(m, of))[0] ?? null : null; } return ''; }
  return { of(id, cls) {
    const kind = g.ref(g.a(kinds.get(id)?.[0], 'RelatingType')), sets = [], own = [['Tag', g.str(g.a(id, 'Tag'))], ['ObjectType', g.str(g.a(id, 'ObjectType'))], ['Description', g.str(g.a(id, 'Description'))], ['Type', name(kind)], ['Material', material(id) || (kind !== null ? material(kind) : '')]].filter((r) => r[1]);   // i18n-ignore: the file's own names of its attributes
    if (own.length) sets.push(B.set('', own));
    for (const r of (props.get(id) || []).slice(0, 60)) { const p = g.ref(g.a(r, 'RelatingPropertyDefinition')); if (p !== null) sets.push(set(p)); }
    if (kind !== null) { if (!typeSets.has(kind)) typeSets.set(kind, g.refs(g.a(kind, 'HasPropertySets')).slice(0, 60).map(set)); sets.push(...typeSets.get(kind)); }
    let system = ''; for (const r of joins.get(id) || []) { const s = g.ref(g.a(r, 'RelatingGroup')); if (s !== null && f.schema.isA(f.type(s), 'IFCSYSTEM')) { system = name(s); break; } }
    const guid = g.str(g.a(id, 'GlobalId')) || '';
    return { key: /^[0-3][0-9A-Za-z_$]{21}$/.test(guid) ? guid : '#' + id, name: name(id) || name(kind) || cls, type: cls, layer: layerOf(id), level: level(id), system, sets: [...new Set(sets)] };
  } };
}

/** The straight lines of the file's grids, seen from above, mm. */
function gridAxes(f, g, mm) {
  const out = [];
  for (const id of f.ofType('IFCGRID', true).slice(0, 40)) {
    try {
      const m = g.placement(g.ref(g.a(id, 'ObjectPlacement'))), label = g.str(g.a(id, 'Name')) || '';
      for (const k of ['UAxes', 'VAxes', 'WAxes']) for (const a of g.refs(g.a(id, k)).slice(0, 500)) {
        const c = g.ref(g.a(a, 'AxisCurve')), t = g.t(c); let p = null, q = null;
        if (t === 'IFCPOLYLINE') { const l = g.refs(g.a(c, 'Points')); if (l.length === 2) { p = g.point(l[0]); q = g.point(l[1]); } }
        else if (t === 'IFCLINE') { p = g.point(g.ref(g.a(c, 'Pnt'))); const d = g.dir(g.ref(g.a(g.ref(g.a(c, 'Dir')), 'Orientation'))); q = d && p.map((v, i) => v + d[i]); }
        else if (t === 'IFCTRIMMEDCURVE' && g.t(g.ref(g.a(c, 'BasisCurve'))) === 'IFCLINE') { const l = g.ref(g.a(c, 'BasisCurve')), d = g.dir(g.ref(g.a(g.ref(g.a(l, 'Dir')), 'Orientation'))); p = g.point(g.ref(g.a(l, 'Pnt'))); q = d && p.map((v, i) => v + d[i]); }
        if (!p || !q) continue; const A = apply(m, ...p), Z = apply(m, ...q), d = [Z[0] - A[0], Z[1] - A[1]], l = Math.hypot(...d); const n = g.str(g.a(a, 'AxisTag')) || ''; if (l > 0 && n) out.push({ grid: label.slice(0, 60), name: n.slice(0, 40), p: [A[0] * mm, A[1] * mm], d: [d[0] / l, d[1] / l] });
      }
    } catch { /* a grid that cannot be read is no help in placing */ }
  }
  return out.slice(0, 1000);
}
