/* SPDX-License-Identifier: Apache-2.0 */
/**
 * step-write.js — the steel as a STEP file (ISO 10303-21, application protocol 214): true solids, a tree of assemblies, colors, millimeters. No DOM.
 *
 *   stepSteps(built, marks, { ids?: Set of part ids, bolts: true | Set of bolts, name, date }) → generator: yields { done, of } while it works, returns { data: Uint8Array, report }
 *   writeStep(…) → { data, report }     the same in one go
 *   report = { parts, solids, shapes, assemblies, bolts, flat: [part id], failed: [part id], rolled: [part id], notes: Set, faces: { plane, cylinder, cone, torus } }
 *
 * Tree: the model > an assembly under its mark > its pieces under theirs (and "Bolts"). Pieces that are the same steel are one shape placed many times, and so are
 * assemblies made of the same pieces in the same places. A piece whose true faces could not be made goes in flat facets (report.flat); one that is not a
 * closed solid is left out (report.failed): a file never holds an open one.
 */
import { STUD_HEADS, studPoint } from './studs.js';
import { formatString as str, formatReal } from './ifc/step.js';
import { partBrep, boltSolid, studSolid, closed, placeOf, sameKey } from './step-part.js';
import { hardwareOf } from './fasteners.js';
import { localStamp } from './local-date.js';
import { hardware } from './bolt-size.js';
import { add3 as add, sub3 as sub, scale3 as mul, dot3 as dot, cross3 as cross } from './geom-vec.js';
import { t } from './i18n.js';

const R = (v) => { const x = Math.round(v * 1e9) / 1e9; return formatReal(x === 0 ? 0 : x); };
const COLOR = { column: [0.35, 0.47, 0.62], beam: [0.62, 0.68, 0.74], brace: [0.72, 0.6, 0.42], plate: [0.55, 0.62, 0.5], stringer: [0.6, 0.55, 0.62], bolt: [0.3, 0.3, 0.32] };

class Out {
  constructor() { this.chunks = []; this.buf = []; this.n = 0; this.enc = new TextEncoder(); this.dirs = new Map(); }
  raw(s) { this.buf.push(s); if (this.buf.length > 4000) this.flush(); }
  flush() { if (this.buf.length) { this.chunks.push(this.enc.encode(this.buf.join(''))); this.buf = []; } }
  add(s) { const i = ++this.n; this.raw('#' + i + '=' + s + ';\n'); return '#' + i; }
  pt(p) { return this.add("CARTESIAN_POINT('',(" + p.map(R).join(',') + '))'); }
  dir(d) { const l = Math.hypot(...d), k = d.map((v) => { const x = Math.round(v / l * 1e15) / 1e15; return formatReal(x === 0 ? 0 : x); }).join(','); let i = this.dirs.get(k); if (!i) this.dirs.set(k, i = this.add("DIRECTION('',(" + k + '))')); return i; }
  axis(o, z, x) { return this.add("AXIS2_PLACEMENT_3D(''," + this.pt(o) + ',' + this.dir(z) + ',' + this.dir(x) + ')'); }
  bytes() { this.flush(); const n = this.chunks.reduce((s, c) => s + c.length, 0), out = new Uint8Array(n); let at = 0; for (const c of this.chunks) { out.set(c, at); at += c.length; } return out; }
}
const across = (n) => { const a = Math.abs(n[2]) < 0.9 ? cross(n, [0, 0, 1]) : cross(n, [1, 0, 0]); return a; };

/** The solids of a brep → their ids. */
function solids(w, B, name, count) {
  const V = B.verts.map((p) => { const c = w.pt(p); return { p, c, v: w.add("VERTEX_POINT(''," + c + ')') }; });
  const E = B.edges.map((e) => {
    const a = V[e.a], b = V[e.b];
    let g;
    if (e.k === 'line') g = w.add("LINE(''," + a.c + ',' + w.add("VECTOR(''," + w.dir(sub(b.p, a.p)) + ',1.)') + ')');
    else if (e.k === 'spline') g = w.add("B_SPLINE_CURVE_WITH_KNOTS('',3,(" + e.pts.map((p) => w.pt(p)).join(',') + '),.UNSPECIFIED.,.F.,.F.,(' + e.knots.map((_, i) => (i === 0 || i === e.knots.length - 1 ? 4 : 3)).join(',') + '),(' + e.knots.map(R).join(',') + '),.UNSPECIFIED.)');
    else { const ax = w.axis(e.c, e.n, e.ref); g = e.k === 'circle' ? w.add("CIRCLE(''," + ax + ',' + R(e.r) + ')') : w.add("ELLIPSE(''," + ax + ',' + R(e.r1) + ',' + R(e.r2) + ')'); }
    return w.add("EDGE_CURVE(''," + a.v + ',' + b.v + ',' + g + ',.T.)');
  });
  return B.solids.map((s) => {
    const faces = s.faces.map((f) => {
      const q = f.surf;
      let g;
      if (q.k === 'plane') g = w.add("PLANE(''," + w.axis(q.n.map((v) => v * q.d), q.n, across(q.n)) + ')');
      else if (q.k === 'cyl') g = w.add("CYLINDRICAL_SURFACE(''," + w.axis(q.o, q.a, f.ref) + ',' + R(q.r) + ')');
      else if (q.k === 'torus') g = w.add("TOROIDAL_SURFACE(''," + w.axis(q.o, q.a, f.ref) + ',' + R(q.R) + ',' + R(q.r) + ')');
      else { const a = q.t < 0 ? q.a.map((v) => -v) : q.a; g = w.add("CONICAL_SURFACE(''," + w.axis(q.o, a, f.ref) + ',' + R(q.r) + ',' + R(Math.atan(Math.abs(q.t))) + ')'); }
      count[q.k === 'cyl' ? 'cylinder' : q.k]++;
      const bounds = f.loops.map((l, i) => w.add((i ? 'FACE_BOUND' : 'FACE_OUTER_BOUND') + "(''," + w.add("EDGE_LOOP('',(" + l.map((o) => w.add("ORIENTED_EDGE('',*,*," + E[o.e] + (o.fwd ? ',.T.)' : ',.F.)'))).join(',') + '))') + ',.T.)'));
      return w.add("ADVANCED_FACE('',(" + bounds.join(',') + '),' + g + (f.out ? ',.T.)' : ',.F.)'));
    });
    return w.add('MANIFOLD_SOLID_BREP(' + str(name) + ',' + w.add("CLOSED_SHELL('',(" + faces.join(',') + '))') + ')');
  });
}

export function* stepSteps(built, marks, { ids = null, bolts = false, name = 'model', date = new Date() } = {}) {
  const w = new Out(), stamp = localStamp(date);
  const report = { parts: 0, solids: 0, shapes: 0, assemblies: 0, bolts: 0, flat: [], failed: [], rolled: [], notes: new Set(), faces: { plane: 0, cylinder: 0, cone: 0, torus: 0 } };
  w.raw("ISO-10303-21;\nHEADER;\nFILE_DESCRIPTION(('steel model, solids'),'2;1');\nFILE_NAME(" + str(name + '.stp') + ",'" + stamp + "',(''),(''),'DetailCraft','DetailCraft','');\nFILE_SCHEMA(('AUTOMOTIVE_DESIGN { 1 0 10303 214 1 1 1 1 }'));\nENDSEC;\nDATA;\n");
  const app = w.add("APPLICATION_CONTEXT('core data for automotive mechanical design processes')");
  w.add("APPLICATION_PROTOCOL_DEFINITION('international standard','automotive_design',2000," + app + ')');
  const pc = w.add("PRODUCT_CONTEXT(''," + app + ",'mechanical')"), dc = w.add("PRODUCT_DEFINITION_CONTEXT('part definition'," + app + ",'design')");
  const mm = w.add('(LENGTH_UNIT()NAMED_UNIT(*)SI_UNIT(.MILLI.,.METRE.))'), rad = w.add('(NAMED_UNIT(*)PLANE_ANGLE_UNIT()SI_UNIT($,.RADIAN.))'), sr = w.add('(NAMED_UNIT(*)SI_UNIT($,.STERADIAN.)SOLID_ANGLE_UNIT())');
  const near = w.add("UNCERTAINTY_MEASURE_WITH_UNIT(LENGTH_MEASURE(1.E-3)," + mm + ",'distance_accuracy_value','')");
  const ctx = w.add('(GEOMETRIC_REPRESENTATION_CONTEXT(3)GLOBAL_UNCERTAINTY_ASSIGNED_CONTEXT((' + near + '))GLOBAL_UNIT_ASSIGNED_CONTEXT((' + [mm, rad, sr].join(',') + "))REPRESENTATION_CONTEXT('model','3D'))");
  const styles = new Map(), painted = [];
  const paint = (id, kind) => {
    const c = COLOR[kind] || COLOR.plate;
    if (!styles.has(c)) styles.set(c, w.add('PRESENTATION_STYLE_ASSIGNMENT((' + w.add('SURFACE_STYLE_USAGE(.BOTH.,' + w.add("SURFACE_SIDE_STYLE('',(" + w.add('SURFACE_STYLE_FILL_AREA(' + w.add("FILL_AREA_STYLE('',(" + w.add("FILL_AREA_STYLE_COLOUR(''," + w.add("COLOUR_RGB(''," + c.map(R).join(',') + ')') + ')') + '))') + ')') + '))') + ')') + '))'));
    painted.push(w.add("STYLED_ITEM('color',(" + styles.get(c) + '),' + id + ')'));
  };
  const taken = new Map();
  /** A product and what it is described by: { pd, rep, axis }. Ids are kept different: a second product of one mark gets "(2)". */
  const product = (id, nm, note, rep, axis, asm) => {
    const n = (taken.get(id) || 0) + 1; taken.set(id, n);
    const p = w.add('PRODUCT(' + str(n > 1 ? id + ' (' + n + ')' : id) + ',' + str(nm) + ',' + str(note) + ',(' + pc + '))');
    w.add("PRODUCT_RELATED_PRODUCT_CATEGORY('" + (asm ? 'assembly' : 'part') + "',$,(" + p + '))');
    const pd = w.add("PRODUCT_DEFINITION('design',''," + w.add("PRODUCT_DEFINITION_FORMATION('',''," + p + ')') + ',' + dc + ')');
    w.add('SHAPE_DEFINITION_REPRESENTATION(' + w.add("PRODUCT_DEFINITION_SHAPE('',''," + pd + ')') + ',' + rep + ')');
    return { pd, rep, axis };
  };
  const zero = () => w.axis([0, 0, 0], [0, 0, 1], [1, 0, 0]);
  /** An assembly of placed things: kids = [{ of: { pd, rep, axis }, O, X, Z, label }]. */
  const assembly = (id, nm, note, kids) => {
    const a0 = zero(), at = kids.map((k) => w.axis(k.O, k.Z, k.X)), rep = w.add("SHAPE_REPRESENTATION('',(" + [a0, ...at].join(',') + '),' + ctx + ')'), me = product(id, nm, note, rep, a0, true);
    kids.forEach((k, i) => {
      const use = w.add('NEXT_ASSEMBLY_USAGE_OCCURRENCE(' + str(String(i + 1)) + ',' + str(k.label) + ",''," + me.pd + ',' + k.of.pd + ',$)');
      const tr = w.add("ITEM_DEFINED_TRANSFORMATION('',''," + k.of.axis + ',' + at[i] + ')');
      const rel = w.add("(REPRESENTATION_RELATIONSHIP('',''," + k.of.rep + ',' + rep + ')REPRESENTATION_RELATIONSHIP_WITH_TRANSFORMATION(' + tr + ')SHAPE_REPRESENTATION_RELATIONSHIP())');
      w.add('CONTEXT_DEPENDENT_SHAPE_REPRESENTATION(' + rel + ',' + w.add("PRODUCT_DEFINITION_SHAPE('Placement','Placement of an item'," + use + ')') + ')');
    });
    return me;
  };
  const shape = ({ brep, flat }, id, nm, note, kind) => {
    const sol = solids(w, brep, id, report.faces);
    for (const s of sol) paint(s, kind);
    const a0 = zero(), rep = w.add("ADVANCED_BREP_SHAPE_REPRESENTATION('',(" + [a0, ...sol].join(',') + '),' + ctx + ')');
    report.shapes++;
    return { ...product(id, nm, note, rep, a0, false), flat, count: sol.length };
  };

  const parts = built.parts.filter((p) => !ids || ids.has(p.id)), of = parts.length + 1, shapes = new Map(), groups = new Map();
  let done = 0;
  for (const p of parts) {
    const mark = marks.partMark.get(p.id) || p.name || p.id, key = mark + '|' + (p.material || '') + '|' + sameKey(p);
    let s = shapes.get(key);
    if (s === undefined) {
      try {
        const made = partBrep(p), n = Math.round(p.length * 10) / 10;
        s = shape(made, mark, mark + ' ' + p.profileName, [p.profileName, p.material, n + ' mm'].filter(Boolean).join(' · '), p.type);
        s.notes = made.notes;
      } catch (e) { s = null; }
      shapes.set(key, s);
      yield { done, of };
    }
    done++;
    if (!s) { report.failed.push(p.id); continue; }
    if (s.flat) report.flat.push(p.id);
    if (s.notes.includes('rolled')) report.rolled.push(p.id);
    for (const n of s.notes) report.notes.add(n);
    report.parts++; report.solids += s.count;
    const g = marks.asmOf.get(p.id) || p.attachTo || p.id;
    if (!groups.has(g)) groups.set(g, []);
    groups.get(g).push({ p, s, key, mark });
  }
  const top = [], same = new Map(), studShapes = new Map();
  const oneStud = (p, q, a, F, loc) => {
    const { d, length } = q.spec, key = 'STUD ' + d + 'x' + Math.round(length * 10) / 10, at = studPoint(p, q, a), Z = at.up;
    if (!studShapes.has(key)) studShapes.set(key, shape(closed(studSolid(q.spec, STUD_HEADS[d])), key, key, '', 'bolt')); report.studs = (report.studs || 0) + 1;
    return { of: studShapes.get(key), O: loc(sub(at.foot, F.O)), X: loc(across(Z)), Z: loc(Z), label: 'stud', key };
  };
  for (const [g, l] of groups) {
    const main = built.byId.get(g) || l[0].p, F = placeOf(main), Y = cross(F.Z, F.X), id = marks.asmMark.get(g) || marks.partMark.get(main.id) || main.name || g;
    const loc = (v) => [dot(v, F.X), dot(v, Y), dot(v, F.Z)], r = (v) => Math.round(v * 1e3) / 1e3 + 0;
    const kids = l.map((o) => { const q = placeOf(o.p); return { of: o.s, O: loc(sub(q.O, F.O)), X: loc(q.X), Z: loc(q.Z), label: o.mark, key: o.key }; });
    for (const { p } of l) if (p.embed && built.studs?.has(p.id)) { const q = built.studs.get(p.id); for (const a of q.at) kids.push(oneStud(p, q, a, F, loc)); }   // the studs of a plate cast into concrete are of its assembly
    const key = id + '§' + kids.map((k) => k.key + JSON.stringify([k.O.map(r), k.X.map((v) => r(v * 100)), k.Z.map((v) => r(v * 100))])).sort().join('§');
    if (!same.has(key)) same.set(key, assembly(id, id, main.profileName || '', kids));
    top.push({ of: same.get(key), ...F, label: id });
    report.assemblies++;
  }
  if (bolts && built.bolts.length) {
    const kinds = new Map(), kids = [];
    for (const b of built.bolts) {
      if (bolts !== true && !bolts.has(b)) continue;   // a Set: only those
      const hw = hardwareOf(b), H = hardware(b), rod = b.kind === 'ANCHORBOLT', key = [b.kind, b.d, b.length, b.grade, rod ? b.proj : b.grip, hw.nuts, ...(b.pack ? [b.pack.head, b.pack.nut] : []), ...(H ? ['std'] : [])].join('|');
      if (!kinds.has(key)) {
        const nut = hw.nuts ? (H?.nut || b.d) * (rod && b.lock ? 2 : 1) : 0, W = H && nut && !rod ? H.washer : 0, id = (rod ? 'ROD ' : 'BOLT ') + Math.round(b.d * 100) / 100 + 'x' + Math.round(b.length * 10) / 10;
        kinds.set(key, shape(closed(boltSolid(b, { head: rod ? 0 : H ? H.head : 0.625 * b.d, nut, across: H ? H.across : 1.5 * b.d + 3.2, length: b.length, washer: W, washerOd: H?.washerOd || 0, nutAt: rod ? Math.min(0, -(b.proj || 0) + nut) : -(b.grip || 0) - (b.pack?.head || 0) - (b.pack?.nut || 0) - W })), id, id + ' ' + b.grade, b.grade || '', 'bolt'));
      }
      const Z = b.axis.map((v) => -v);
      kids.push({ of: kinds.get(key), O: b.pack?.head ? add(b.head, mul(Z, b.pack.head)) : b.head, Z, X: across(Z), label: 'bolt' });
      report.bolts++;
    }
    if (kids.length) top.push({ of: assembly('BOLTS', t('step.tree.bolts'), '', kids), O: [0, 0, 0], X: [1, 0, 0], Z: [0, 0, 1], label: 'BOLTS' });
  }
  yield { done: of, of };
  if (!top.length) return { data: null, report };
  assembly(name, name, '', top);
  w.add("MECHANICAL_DESIGN_GEOMETRIC_PRESENTATION_REPRESENTATION('',(" + painted.join(',') + '),' + ctx + ')');
  w.raw('ENDSEC;\nEND-ISO-10303-21;\n');
  return { data: w.bytes(), report };
}
export function writeStep(built, marks, opts) { const g = stepSteps(built, marks, opts); let r; do r = g.next(); while (!r.done); return r.value; }
