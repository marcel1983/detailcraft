/* SPDX-License-Identifier: Apache-2.0 */
/**
 * cis2-read.js — a structural frame file (STEP Part 21, logical product model 5 or 6) into plain records (xch-in.js). No DOM.
 *
 *   readCis2(bytes) → { format, items, notes: [{ key, n, more }], name }        throws Cis2Error { code }: 'kind', 'broken', 'many', 'empty'
 *
 * Read: located parts (the detailed model) with their holes; else design parts (the design model); else the curve elements of an analysis model, from node to node. Sections by the
 * name of their reference, else by their own, with the sizes the file states. Sheets by their outline, or by two sides (then the place of the sheet is to be looked at).
 * Counted, not read: bolts, welds, features that are not holes, loads.
 */
import { scanStep, parseParams, parseComplex } from './ifc/step.js';
import { cross3 as cross, dot3 as dot, sub3 as sub, add3 as add, scale3 as mul, unit3 as unit, len3 as len } from './geom-vec.js';

export class Cis2Error extends Error { constructor(code, more) { super(code); this.name = 'Cis2Error'; this.code = code; this.more = more; } }
export const LIMITS = { bytes: 200e6, records: 4e6, items: 200000, depth: 60 };
const SI = { EXA: 1e18, KILO: 1e3, HECTO: 100, DECA: 10, DECI: 0.1, CENTI: 0.01, MILLI: 1e-3, MICRO: 1e-6 }, NAMED = { FOOT: 304.8, FEET: 304.8, INCH: 25.4, INCHES: 25.4, YARD: 914.4 };
const text = (v) => (typeof v === 'string' ? v.trim() : ''), ref = (v) => (v && typeof v === 'object' && Number.isInteger(v.ref) ? v.ref : 0), list = (v) => (Array.isArray(v) ? v : []);
const I0 = { o: [0, 0, 0], x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1] };
const into = (F, p) => add(F.o, add(mul(F.x, p[0]), add(mul(F.y, p[1]), mul(F.z, p[2])))), turn = (F, d) => sub(into(F, d), F.o);

export function readCis2(bytes) {
  if (bytes.length > LIMITS.bytes) throw new Cis2Error('many');
  let ix; try { ix = scanStep(bytes); } catch { throw new Cis2Error('broken'); }
  const schema = String(ix.schema || '').toUpperCase(); if (!/STRUCTURAL_FRAME_SCHEMA/.test(schema)) throw new Cis2Error('kind', schema.slice(0, 40));
  if (ix.count > LIMITS.records) throw new Cis2Error('many');
  const at = new Map(), notes = new Map(), memo = new Map(), byType = new Map();
  for (let i = 0; i < ix.count; i++) at.set(ix.ids[i], i);
  const note = (key, more, n = 1) => { const o = notes.get(key) || { key, n: 0, more: [] }; o.n += n; if (more && o.more.length < 5) o.more.push(String(more).slice(0, 60)); notes.set(key, o); };
  /** Instance #id: { t: Set of its types, p(type) → that part's parameters }. A plain instance has one type with every attribute, inherited ones first. */
  const get = (id) => {
    if (!id) return null; if (memo.has(id)) return memo.get(id);
    const i = at.get(id); let r = null;
    if (i !== undefined) try { const nm = ix.names[ix.types[i]]; if (nm) { const q = parseParams(bytes, ix.starts[i], ix.ends[i]); r = { id, type: nm, all: q, parts: null }; } else { const c = parseComplex(bytes, ix.starts[i], ix.ends[i]); r = { id, type: '', all: null, parts: new Map(c.map((q) => [q.type, q.params])) }; } } catch { note('broken', '#' + id); }
    memo.set(id, r); return r;
  };
  const is = (r, t) => !!r && (r.type === t || !!r.parts?.has(t));
  /** Attributes of `t` written in an instance: [start, its own count] tells where they are in a plain one. */
  const own = (r, t, from, n) => (r?.parts ? r.parts.get(t) || [] : (r?.all || []).slice(from, from + n));
  for (let i = 0; i < ix.count; i++) { const nm = ix.names[ix.types[i]]; const keys = nm ? [nm] : (get(ix.ids[i])?.parts ? [...get(ix.ids[i]).parts.keys()] : []); for (const k of keys) { if (!byType.has(k)) byType.set(k, []); byType.get(k).push(ix.ids[i]); } }
  const all = (...ts) => ts.flatMap((t) => byType.get(t) || []);

  // units: the size of one file unit in mm
  const unitOf = (id, depth = 0) => {
    const r = get(id); if (!r || depth > 5) return 1;
    if (is(r, 'SI_UNIT')) { const [p] = r.parts ? r.parts.get('SI_UNIT').slice(-2) : r.all.slice(-2); return 1000 * (p?.enum ? SI[p.enum] || 1 : 1); }
    if (is(r, 'CONVERSION_BASED_UNIT')) { const q = r.parts ? r.parts.get('CONVERSION_BASED_UNIT') : r.all.slice(-2), m = get(ref(q[1])); if (m) { const v = num(m.all?.[0]), k = v * unitOf(ref(m.all?.[1]), depth + 1); if (k > 0) return k; } return NAMED[text(q[0]).toUpperCase().replace(/[^A-Z]/g, '')] || 1; }
    return 1;
  };
  const num = (v) => (typeof v === 'number' ? v : v && typeof v === 'object' && 'value' in v ? num(v.value) : NaN);
  const units = new Map(), scale = (id) => { if (!units.has(id)) units.set(id, unitOf(id)); return units.get(id); };
  const size = (v) => { const r = get(ref(v)); if (!r) return NaN; const q = r.all || [...r.parts.values()].find((p) => p.length === 2) || []; return num(q[0]) * scale(ref(q[1])); };
  const guess = () => { for (const t of ['POSITIVE_LENGTH_MEASURE_WITH_UNIT', 'LENGTH_MEASURE_WITH_UNIT']) for (const id of byType.get(t) || []) { const u = ref(get(id)?.all?.[1]); if (u) return scale(u); } for (const id of all('LENGTH_UNIT')) return scale(id); note('units'); return 1; };
  const K = (() => { for (const id of all('GLOBAL_UNIT_ASSIGNED_CONTEXT')) { const r = get(id), u = list((r.parts ? r.parts.get('GLOBAL_UNIT_ASSIGNED_CONTEXT') : r.all.slice(-1))[0]).map(ref).find((q) => is(get(q), 'LENGTH_UNIT')); if (u) return scale(u); } return guess(); })();   // plain coordinates
  const point = (id) => { const r = get(id); if (!is(r, 'CARTESIAN_POINT')) { if (is(r, 'POINT_ON_CURVE')) note('point'); return null; } const c = list(r.all?.[1] ?? r.parts?.get('CARTESIAN_POINT')?.[0]).map(num); while (c.length < 3) c.push(0); return c.every(Number.isFinite) ? mul(c, K) : null; };
  const way = (id) => { const r = get(id), c = list(r?.all?.[1]).map(num); while (c.length < 3) c.push(0); return r && c.every(Number.isFinite) && len(c) > 1e-9 ? unit(c) : null; };
  const placed = (id) => { const r = get(id); if (!is(r, 'AXIS2_PLACEMENT_3D')) return null; const o = point(ref(r.all[1])), z = way(ref(r.all[2])) || [0, 0, 1], a = way(ref(r.all[3])) || (Math.abs(z[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0]); if (!o) return null; const x0 = sub(a, mul(z, dot(a, z))); if (len(x0) < 1e-9) return null; const x = unit(x0); return { o, x, z, y: cross(z, x) }; };
  const frames = new Map();
  /** A coordinate system in the model's axes. One that is inside itself, or too deep, is refused. */
  const frame = (id, depth = 0) => {
    if (!id) return I0; if (frames.has(id)) return frames.get(id);
    const r = get(id); if (!r || depth > LIMITS.depth) { note('axes'); return null; }
    frames.set(id, null);
    const ax = r.parts ? r.parts.get('COORD_SYSTEM_CARTESIAN_3D')?.[0] : r.type === 'COORD_SYSTEM_CARTESIAN_3D' ? r.all[4] : null, up = r.parts?.get('COORD_SYSTEM_CHILD')?.[0], F = placed(ref(ax)), P = up ? frame(ref(up), depth + 1) : I0;
    const out = F && P ? { o: into(P, F.o), x: turn(P, F.x), y: turn(P, F.y), z: turn(P, F.z) } : null;
    if (!out) note('axes', '#' + id);
    frames.set(id, out); return out;
  };

  const refs = new Map(); for (const id of all('ITEM_REFERENCE_ASSIGNED')) { const r = get(id), q = get(ref(r?.all?.[0])), nm = text(q?.all?.[0]); if (nm) refs.set(ref(r.all[1]), nm); }
  const nameOf = (r) => text(r?.parts ? r.parts.get('STRUCTURAL_FRAME_ITEM')?.[1] : r?.all?.[1]);
  const grade = (id) => { const r = get(id); return refs.get(id) || nameOf(r); };
  const KIND = { SECTION_PROFILE_I_TYPE: ['I', 'd', 'bf', 'tw', 'tf', '', '', 'r'], SECTION_PROFILE_CHANNEL: ['C', 'd', 'bf', 'tf', 'tw', 'r'], SECTION_PROFILE_T_TYPE: ['T', 'd', 'bf', 'tf', 'tw', 'r'], SECTION_PROFILE_ANGLE: ['L', 'd', 'bf', 't'], SECTION_PROFILE_RECTANGLE_HOLLOW: ['RHS', 'd', 'bf', '', 't'], SECTION_PROFILE_CIRCLE_HOLLOW: ['CHS', 'd', 't'] };
  const section = (id) => {
    const r = get(id); if (!r) return null;
    const base = r.parts ? r.parts.get('SECTION_PROFILE') || [] : r.all.slice(3, 6), t = Object.keys(KIND).find((k) => is(r, k)), out = { name: refs.get(id) || nameOf(r), cp: num(base[1]), flip: base[2]?.enum === 'T' };
    if (t && r.all) { const [kind, ...f] = KIND[t], d = { kind }; f.forEach((k, i) => { if (k) { const v = size(r.all[6 + i]); if (Number.isFinite(v)) d[k] = v; } }); if (kind === 'CHS' && d.d) d.d *= 2; if (kind === 'L' && !d.bf) d.bf = d.d; out.dims = d; }
    return out;
  };
  /** The points of a curve, [x, y] on the sheet's plane; an arc as chords. null when it is of a kind not read. */
  const curve = (id, depth = 0) => {
    const r = get(id); if (!r || depth > 6) return null;
    if (is(r, 'POLYLINE')) { const p = list(r.all[1]).map((q) => point(ref(q))); return p.length > 1 && p.length < 20000 && p.every(Boolean) ? p : null; }
    if (is(r, 'SURFACE_CURVE') || is(r, 'SEAM_CURVE') || is(r, 'INTERSECTION_CURVE')) return curve(ref(r.all[1]), depth + 1);
    if (is(r, 'TRIMMED_CURVE')) {
      const c = get(ref(r.all[1])), ends = [r.all[2], r.all[3]].map((l) => list(l).map((q) => point(ref(q))).find(Boolean)); if (!ends[0] || !ends[1]) return null;
      if (is(c, 'LINE')) return ends;
      if (!is(c, 'CIRCLE')) return null;
      const F = placed(ref(c.all[1])), rad = num(c.all[2]) * K; if (!F || !(rad > 0)) return null;
      const an = (p) => Math.atan2(dot(sub(p, F.o), F.y), dot(sub(p, F.o), F.x)); let a = an(ends[0]), b = an(ends[1]); const on = r.all[4]?.enum !== 'F'; if (on) while (b <= a + 1e-9) b += 2 * Math.PI; else while (b >= a - 1e-9) b -= 2 * Math.PI;
      const n = Math.max(2, Math.ceil(Math.abs(b - a) / 0.12)); return Array.from({ length: n + 1 }, (_, i) => { const g = a + (b - a) * i / n; return add(F.o, add(mul(F.x, rad * Math.cos(g)), mul(F.y, rad * Math.sin(g)))); });
    }
    if (is(r, 'CIRCLE')) { const F = placed(ref(r.all[1])), rad = num(r.all[2]) * K; return F && rad > 0 ? Array.from({ length: 53 }, (_, i) => { const g = 2 * Math.PI * i / 52; return add(F.o, add(mul(F.x, rad * Math.cos(g)), mul(F.y, rad * Math.sin(g)))); }) : null; }
    return null;
  };
  const rim = (id) => {
    const r = get(id), segs = list(r?.all?.[1] ?? r?.parts?.get('COMPOSITE_CURVE')?.[0]), out = [];
    for (const s of segs) { const q = get(ref(s)), own2 = curve(ref(q?.all?.[2])); if (!own2) return null; const p = q.all[1]?.enum === 'F' ? [...own2].reverse() : own2; for (const v of p) if (!out.length || len(sub(v, out[out.length - 1])) > 0.01) out.push(v); }
    while (out.length > 1 && len(sub(out[0], out[out.length - 1])) < 0.01) out.pop();
    return out.length > 2 ? out : null;
  };
  const parts = new Map();
  /** What a part is, without where: { member: … } | { plate: … } | null (told why). */
  const part = (id) => {
    if (parts.has(id)) return parts.get(id);
    const r = get(id); let out = null;
    const mat = r?.parts?.get('STRUCTURAL_FRAME_PRODUCT_WITH_MATERIAL')?.[0], base = { mark: nameOf(r), grade: grade(ref(mat)) };
    if (is(r, 'PART_PRISMATIC_SIMPLE')) { const [p, L] = own(r, 'PART_PRISMATIC_SIMPLE', 6, 4), s = section(ref(p)), long = size(L); if (s && long > 0) out = { ...base, member: s, long, curved: is(r, 'PART_PRISMATIC_SIMPLE_CURVED'), camber: is(r, 'PART_PRISMATIC_SIMPLE_CAMBERED') }; else note('partless', base.mark); }
    else if (is(r, 'PART_SHEET_BOUNDED_COMPLEX')) {
      const t = size(own(r, 'PART_SHEET', 6, 1)[0]), f = get(ref(own(r, 'PART_SHEET_BOUNDED_COMPLEX', 7, 1)[0])), plane = is(f, 'CURVE_BOUNDED_SURFACE') ? get(ref(f.all[1])) : null, F = is(plane, 'PLANE') ? placed(ref(plane.all[1])) : null;
      const loops = F ? list(f.all[2]).map((q) => ({ q: get(ref(q)), l: rim(ref(q)) })) : [];
      if (t > 0 && loops.length && loops.every((q) => q.l)) { loops.sort((a, b) => is(b.q, 'OUTER_BOUNDARY_CURVE') - is(a.q, 'OUTER_BOUNDARY_CURVE') || area(b.l, F.z) - area(a.l, F.z)); out = { ...base, sheet: { t, normal: F.z, loops: loops.map((q) => q.l) } }; } else note('sheet', base.mark);
    } else if (is(r, 'PART_SHEET_BOUNDED_SIMPLE')) {
      const t = size(own(r, 'PART_SHEET', 6, 1)[0]), [y, z] = own(r, 'PART_SHEET_BOUNDED_SIMPLE', 7, 6).slice(0, 2).map(size);
      if (t > 0 && y > 0 && z > 0) { out = { ...base, sheet: { t, normal: [1, 0, 0], loops: [[[0, -y / 2, -z / 2], [0, y / 2, -z / 2], [0, y / 2, z / 2], [0, -y / 2, z / 2]]] } }; out.loose = true; } else note('sheet', base.mark);
    } else note(is(r, 'PART_SHEET') ? 'sheet' : 'part', r?.type || [...(r?.parts?.keys() || [])].filter((k) => /^PART/.test(k)).pop() || '');
    parts.set(id, out); return out;
  };
  const area = (l, n) => { let a = [0, 0, 0]; for (let j = 1; j + 1 < l.length; j++) a = add(a, cross(sub(l[j], l[0]), sub(l[j + 1], l[0]))); return Math.abs(dot(a, n)); };

  const items = [], byPart = new Map();
  const put = (id, p, F, mark, type) => {
    if (items.length >= LIMITS.items) throw new Cis2Error('many');
    if (!p || !F) return;
    let it;
    if (p.member) {
      const s = p.member, cp = Number.isInteger(s.cp) && s.cp >= 1 && s.cp <= 10 ? s.cp : 5;
      if (p.curved || p.camber) note(p.curved ? 'curved' : 'camber', mark);
      if (s.flip) note('mirror', mark);
      if (p.curved) return;
      it = { kind: 'member', ref: '#' + id, type, mark, section: s.name, grade: p.grade, start: F.o, end: add(F.o, mul(F.x, p.long)), up: F.z, rot: 0, cp, flipU: s.flip, flipV: false, dims: s.dims, holes: [] };
    } else { if (p.loose) note('sheetplace', mark); it = { kind: 'plate', ref: '#' + id, type, mark, grade: p.grade, thickness: p.sheet.t, normal: turn(F, p.sheet.normal), loops3: p.sheet.loops.map((l) => l.map((q) => into(F, q))), holes: [] }; }
    it.F = F; items.push(it); byPart.set(id, it);
  };
  for (const id of all('LOCATED_PART', 'LOCATED_PART_MARKED')) {
    const r = get(id); if (!r?.all) { note('broken', '#' + id); continue; }
    const p = part(ref(r.all[4])), a = get(ref(r.all[5])), d = get(ref(a?.all?.[5]));
    put(id, p, frame(ref(r.all[3])), text(r.all[6]) || text(r.all[1]) || p?.mark || '', [text(r.all[2]), text(a?.all?.[2]), text(d?.all?.[2])].find((t) => /col|beam|brac|girder|plate/i.test(t)) || '');
  }
  if (!items.length) for (const id of all('DESIGN_PART')) {
    const r = get(id), p = part(ref(r?.all?.[1])), where = list(r?.all?.[3]); if (!where.length) { note('placeless', text(r?.all?.[0])); continue; }
    const role = list(r.all[2]).map((a) => get(ref(a))).map((a) => [a?.type, a?.all?.[1], a?.all?.[2]].map((v) => (typeof v === 'string' ? v : '')).join(' ')).join(' ');
    where.forEach((c) => put(id, p, frame(ref(c)), text(r.all[0]) || p?.mark || '', role));
  }
  if (!items.length) {
    const ends = new Map(); for (const id of all('ELEMENT_NODE_CONNECTIVITY')) { const r = get(id), e = ref(r?.all?.[3]); if (!ends.has(e)) ends.set(e, []); ends.get(e).push([num(r.all[0]), get(ref(r.all[2]))]); if (ref(r.all[4])) note('eccentric'); }
    for (const id of new Set(all('ELEMENT_CURVE_SIMPLE'))) {
      const r = get(id), e = (ends.get(id) || []).sort((a, b) => a[0] - b[0]).map((q) => point(ref(q[1]?.all?.[1]))), [s, o] = own(r, 'ELEMENT_CURVE_SIMPLE', 5, 2), nm = text(r.parts ? r.parts.get('ELEMENT')?.[0] : r.all[0]);
      if (e.length !== 2 || !e[0] || !e[1]) { note('nodes', nm); continue; }
      const sec = section(ref(s)); if (!sec) { note('partless', nm); continue; }
      const angle = is(get(ref(o)), 'DIRECTION') ? null : num(get(ref(o))?.all?.[0]), up = is(get(ref(o)), 'DIRECTION') ? way(ref(o)) : null; if (!up && angle) note('angle', nm);
      items.push({ kind: 'member', ref: '#' + id, type: '', mark: nm, section: sec.name, grade: grade(ref(r.parts?.get('ELEMENT_WITH_MATERIAL')?.[0])), start: e[0], end: e[1], up, rot: 0, cp: 10, flipU: sec.flip, flipV: false, dims: sec.dims, holes: [], F: I0 });
    }
    if (items.length) note('analysis', '', items.length);
  }
  if (items.length) for (const id of all('LOCATED_FEATURE_FOR_LOCATED_PART', 'LOCATED_FEATURE_FOR_DESIGN_PART')) {
    const r = get(id), it = byPart.get(ref(r?.all?.[5])), f = get(ref(r?.all?.[4]));
    if (!it) { note('orphan'); continue; }
    const F = frame(ref(r.all[3])); if (!F) continue;
    const h = is(f, 'FEATURE_VOLUME_HOLE_CIRCULAR') ? { d: 2 * size((f.all || f.parts.get('FEATURE_VOLUME_HOLE_CIRCULAR')).slice(-1)[0]) } : is(f, 'FEATURE_VOLUME_HOLE_SLOTTED') ? (([a, b]) => ({ d: a, slot: { run: b - a, way: F.x } }))((f.all || f.parts.get('FEATURE_VOLUME_HOLE_SLOTTED')).slice(-2).map(size)) : null;
    if (!h || !(h.d > 0) || (h.slot && !(h.slot.run > 0))) { note('feature', f?.type?.replace(/^FEATURE_/, '').toLowerCase().replace(/_/g, ' ') || ''); continue; }
    if (f.parts?.has('FEATURE_VOLUME_WITH_DEPTH')) { note('blind', it.mark); continue; }
    const spots = f.parts?.has('FEATURE_VOLUME_WITH_LAYOUT') ? list(f.parts.get('FEATURE_VOLUME_WITH_LAYOUT')[0]).map((q) => point(ref(q))).filter(Boolean).map((q) => into(F, q)) : [F.o];
    for (const at2 of spots) it.holes.push({ at: at2, dir: F.z, ...h });
  }
  const bolts = all('LOCATED_JOINT_SYSTEM', 'DESIGN_JOINT_SYSTEM'); if (bolts.length) note('joints', '', bolts.length);
  const loads = all('LOAD_CASE', 'LOAD_MEMBER_CONCENTRATED', 'LOAD_NODE', 'LOAD_MEMBER_DISTRIBUTED_CURVE_LINE').length; if (loads) note('loads', '', loads);
  if (!items.length) throw new Cis2Error('empty', [...notes.values()].map((q) => q.key).join(', '));
  for (const it of items) delete it.F;
  return { format: 'CIS/2', items, notes: [...notes.values()], name: text(get(all('STRUCTURE')[0])?.all?.[1]) };
}
