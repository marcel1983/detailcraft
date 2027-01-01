/* SPDX-License-Identifier: Apache-2.0 */
/**
 * cis2-write.js — the steel as a structural frame file (STEP Part 21, logical product model 6): the detailed model. No DOM. Written from the published EXPRESS schema.
 *
 *   writeCis2(items, built, { name, date, names: (section) → the name to write }) → { data: Uint8Array, report: { assemblies, members, plates, holes, slots, bolts, welds, weldsLeft } }
 *     items: xch-out.js outItems
 *
 * structure > located assembly (its mark) > located part (its mark, main piece or not) > the part: a prismatic one by its section and length, or a sheet by its thickness and its outline
 * in the middle plane. Axes of a piece: x along it, z up its section. Holes are located on their piece, z along the hole. Bolts of one connection, size and direction are one joint
 * system with a point for each; a fillet weld is a joint system between two pieces, with its leg, when the model says on which sides it is.
 * Not written, because the published text does not say how their measures are taken: copes, skewed ends and chamfers. Counted by who calls (outItems left).
 */
import { formatString as str, formatReal } from './ifc/step.js';
import { straightLoop } from './sdnf.js';
import { hardwareOf } from './fasteners.js';
import { localStamp } from './local-date.js';
import { cross3 as cross, dot3 as dot, sub3 as sub, scale3 as mul, unit3 as unit } from './geom-vec.js';

const R = (v, k = 1e7) => { const x = Math.round(v * k) / k; return formatReal(x === 0 ? 0 : x); };
const STANDARD = { aisc: ['AISC', 'Steel Construction Manual', 2017], aiscm: ['AISC', 'Steel Construction Manual', 2017] };

export function writeCis2(items, built, { name = '', date = new Date(), names = (s) => s } = {}) {
  const out = [], enc = new TextEncoder(), report = { assemblies: 0, members: 0, plates: 0, holes: 0, slots: 0, bolts: 0, welds: 0, weldsLeft: 0 }; let n = 0, item = 0;
  const w = (s) => { out.push('#' + ++n + '=' + s + ';\n'); return '#' + n; }, once = new Map(), one = (key, make) => { if (!once.has(key)) once.set(key, make()); return once.get(key); };
  const mm = w('(LENGTH_UNIT()NAMED_UNIT(*)SI_UNIT(.MILLI.,.METRE.))'), size = (v) => one('l' + R(v, 1e4), () => w('POSITIVE_LENGTH_MEASURE_WITH_UNIT(POSITIVE_LENGTH_MEASURE(' + R(v, 1e4) + '),' + mm + ')'));
  const pt = (p) => w("CARTESIAN_POINT('',(" + p.map((v) => R(v)).join(',') + '))'), dir = (d) => { const k = '(' + unit(d).map((v) => R(v, 1e12)).join(',') + ')'; return one('d' + k, () => w("DIRECTION(''," + k + ')')); };
  const axes = (o, z, x) => w("AXIS2_PLACEMENT_3D(''," + pt(o) + ',' + dir(z) + ',' + dir(x) + ')');
  const child = (F, parent, use) => w("(COORD_SYSTEM(''," + str(use) + ',$,3)COORD_SYSTEM_CARTESIAN_3D(' + axes(F.O, F.Z, F.X) + ')COORD_SYSTEM_CHILD(' + parent + '))');
  /** Axes F of the model seen in the axes G. */
  const seen = (F, G) => { const Y = cross(G.Z, G.X), l = (v) => [dot(v, G.X), dot(v, Y), dot(v, G.Z)]; return { O: l(sub(F.O, G.O)), X: l(F.X), Z: l(F.Z) }; };
  const num = () => ++item;
  const steel = (g) => one('m' + g, () => w('MATERIAL_ISOTROPIC(' + num() + ',' + str(g || 'steel') + ',$,' + w("MATERIAL_REPRESENTATION('',(" + w("MATERIAL_ELASTICITY('',0.3,$,$,$)") + '),' + one('ctx', () => w("REPRESENTATION_CONTEXT('','material')")) + ')') + ')'));
  const section = (p, own) => one('s' + p.name, () => {
    const nm = str(own), head = num() + ',' + nm + ',$,$,5,.F.', o = (v) => (v > 0 ? size(v) : '$');
    const s = p.kind === 'I' ? w('SECTION_PROFILE_I_TYPE(' + [head, size(p.d), size(p.bf), size(p.tw), size(p.tf), '$', '$', o(p.r), '$'].join(',') + ')')
      : p.kind === 'C' ? w('SECTION_PROFILE_CHANNEL(' + [head, size(p.d), size(p.bf), size(p.tf), size(p.tw), o(p.r), '$', '$'].join(',') + ')')
        : p.kind === 'T' ? w('SECTION_PROFILE_T_TYPE(' + [head, size(p.d), size(p.bf), size(p.tf), size(p.tw), o(p.r), '$', '$', '$'].join(',') + ')')
          : p.kind === 'L' ? w('SECTION_PROFILE_ANGLE(' + [head, size(p.depth), size(p.width), size(p.t), '$', '$', '$'].join(',') + ')')
            : p.kind === 'RHS' ? w('SECTION_PROFILE_RECTANGLE_HOLLOW(' + [head, size(p.depth), size(p.width), o(p.ro), size(p.t), o(p.ri)].join(',') + ')')
              : p.kind === 'CHS' ? w('SECTION_PROFILE_CIRCLE_HOLLOW(' + [head, size(p.D / 2), size(p.t)].join(',') + ')')
                : w('SECTION_PROFILE(' + head + ')');
    const std = STANDARD[p.source];
    if (std) w('ITEM_REFERENCE_ASSIGNED(' + w('ITEM_REFERENCE_STANDARD(' + nm + ',' + one('ref' + std[0], () => w('ITEM_REF_SOURCE_STANDARD(' + str(std[0]) + ',' + str(std[1]) + ',' + std[2] + ',$)')) + ')') + ',' + s + ')');
    return s;
  });

  const structure = w('STRUCTURE(' + num() + ',' + str(name || 'Structure') + ',$)'), world = w("COORD_SYSTEM_CARTESIAN_3D('Global','Assembly Coordinate System',$,3," + axes([0, 0, 0], [0, 0, 1], [1, 0, 0]) + ')');
  const groups = new Map(); for (const i of items) { if (!groups.has(i.asm)) groups.set(i.asm, []); groups.get(i.asm).push(i); }
  const parts = new Map(), asms = new Map(), located = new Map();
  for (const [id, list] of groups) {
    const main = list.find((i) => i.main) || list[0], mark = main.asmMark || main.mark, k = num();
    const made = w('ASSEMBLY_MANUFACTURING(' + [k, str(mark), str(main.type), '$', '$', '$', '$', '$', '$', '.SHOP_PROCESS.'].join(',') + ')');
    asms.set(id, w('LOCATED_ASSEMBLY_MARKED(' + [num(), str(mark), str(main.type), world, '$', made, structure, str(mark), '$', '$', '$', '$'].join(',') + ')'));
    report.assemblies++;
    for (const i of list) {
      const F = i.kind === 'member' ? { O: i.start, X: i.x, Z: i.up } : { O: i.loops3[0][0].slice(0, 3), X: i.x, Z: i.normal }, G = { O: [0, 0, 0], X: [1, 0, 0], Z: [0, 0, 1] };
      let what;
      const tail = (label) => 'STRUCTURAL_FRAME_ITEM(' + num() + ',' + str(label) + ',$)STRUCTURAL_FRAME_PRODUCT($)STRUCTURAL_FRAME_PRODUCT_WITH_MATERIAL(' + steel(i.grade) + ',$,$))';
      if (i.kind === 'member') {
        const long = Math.hypot(...sub(i.end, i.start)), own = names(i.section), key = ['b', i.mark, own, i.grade, R(long, 100)].join('|');
        what = parts.get(key) || w('(PART(.ROLLED.,$)PART_PRISMATIC()PART_PRISMATIC_SIMPLE(' + section(i.part.profile, own) + ',' + size(long) + ',$,$)' + tail(i.mark)); parts.set(key, what); report.members++;
      } else {
        const Y = cross(F.Z, F.X), flat = (p) => [dot(sub(p, F.O), F.X), dot(sub(p, F.O), Y)], loops = i.loops3.map((l) => straightLoop(l, i.x, Y, F.O).map(flat));
        const key = ['p', i.mark, i.grade, R(i.thickness, 100), ...loops.map((l) => l.map((p) => p.map((v) => R(v, 100)).join(' ')).join(','))].join('|');
        what = parts.get(key);
        if (!what) {
          const plane = w("PLANE(''," + axes([0, 0, 0], [0, 0, 1], [1, 0, 0]) + ')'), flatCtx = one('2d', () => w("(GEOMETRIC_REPRESENTATION_CONTEXT(2)PARAMETRIC_REPRESENTATION_CONTEXT()REPRESENTATION_CONTEXT('',''))"));
          const rim = (l, q) => { const c = [...l, l[0]], space = w("POLYLINE('',(" + c.map((p) => pt([...p, 0])).join(',') + '))'), on = w("POLYLINE('',(" + c.map((p) => pt(p)).join(',') + '))');
            const curve = w("SURFACE_CURVE(''," + space + ',(' + w("PCURVE(''," + plane + ',' + w("DEFINITIONAL_REPRESENTATION('',(" + on + '),' + flatCtx + ')') + ')') + '),.CURVE_3D.)');
            return w((q ? 'BOUNDARY_CURVE' : 'OUTER_BOUNDARY_CURVE') + "('',(" + w('COMPOSITE_CURVE_SEGMENT(.CONTINUOUS.,.T.,' + curve + ')') + '),.F.)'); };
          const face = w("CURVE_BOUNDED_SURFACE(''," + plane + ',(' + loops.map(rim).join(',') + '),.F.)');
          what = w('(PART(.UNDEFINED.,$)PART_SHEET(' + size(i.thickness) + ')PART_SHEET_BOUNDED()PART_SHEET_BOUNDED_COMPLEX(' + face + ')' + tail(i.mark)); parts.set(key, what);
        }
        report.plates++;
      }
      const cs = child(seen(F, G), world, 'Part Coordinate System'), me = w('LOCATED_PART_MARKED(' + [num(), str(i.mark), str(i.role), cs, what, asms.get(id), str(i.mark), '$', '$', '$', i.main ? '.T.' : '.F.'].join(',') + ')');
      located.set(i.ref, { me, F, asm: id });
      for (const h of i.holes) {
        const X = h.slot ? h.slot.way : Math.abs(dot(h.dir, i.x)) < 0.9 ? i.x : i.up, q = child(seen({ O: h.at, X, Z: h.dir }, F), cs, 'Feature Coordinate System');
        const shape = h.slot ? one('h' + R(h.d, 100) + '|' + R(h.slot.run, 100), () => w('FEATURE_VOLUME_HOLE_SLOTTED(' + [num(), "'slot'", '$', size(h.d), size(h.d + h.slot.run)].join(',') + ')')) : one('h' + R(h.d, 100), () => w('FEATURE_VOLUME_HOLE_CIRCULAR(' + [num(), "'hole'", '$', size(h.d / 2)].join(',') + ')'));
        w('LOCATED_FEATURE_FOR_LOCATED_PART(' + [num(), "'hole'", '$', q, shape, me].join(',') + ')'); report[h.slot ? 'slots' : 'holes']++;
      }
    }
  }
  // bolts: one joint system for the bolts of a connection that are the same and run the same way
  const asmOfConn = new Map(); for (const i of items) if (i.part.conn && !asmOfConn.has(i.part.conn)) asmOfConn.set(i.part.conn, i.asm);
  const first = asms.keys().next().value, sets = new Map();
  for (const b of built.bolts) {
    const asm = asmOfConn.get(b.conn); if (b.kind === 'ANCHORBOLT' || (b.conn && !asm)) continue;
    const key = [b.conn, b.d, b.length, b.grade, ...b.axis.map((v) => R(v, 1e4))].join('|'); if (!sets.has(key)) sets.set(key, { b, asm: asm ?? first, at: [] }); sets.get(key).at.push(b.head);
  }
  for (const { b, asm, at } of asms.size ? sets.values() : []) {
    const Z = mul(b.axis, -1), X = unit(cross(Math.abs(Z[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0], Z)), F = { O: at[0], X, Z }, Y = cross(Z, X), nm = str('M' + R(b.d, 100).replace(/\.$/, '') + ' ' + b.grade);
    const kinds = [w('FASTENER_SIMPLE_BOLT(' + [num(), nm, '$', '$', str(b.grade), size(b.d), size(b.length), '$', '$', '$', '$'].join(',') + ')'), ...Array.from({ length: hardwareOf(b).nuts || 0 }, () => w('FASTENER_SIMPLE_NUT(' + [num(), nm, '$', '$', '$', size(b.d), '$'].join(',') + ')'))];
    const js = w('JOINT_SYSTEM_MECHANICAL(' + [num(), nm, '$', '$', '(' + at.map((p) => { const q = sub(p, F.O); return pt([dot(q, X), dot(q, Y), dot(q, Z)]); }).join(',') + ')', w('FASTENER_MECHANISM(' + [num(), nm, '$', '$', '$', '(' + kinds.join(',') + ')'].join(',') + ')')].join(',') + ')');
    w('LOCATED_JOINT_SYSTEM(' + [num(), nm, '$', child(F, world, 'Joint Coordinate System'), js, asms.get(asm)].join(',') + ')'); report.bolts += at.length;
  }
  for (const q of built.welds) {
    const [a, b] = (q.between || []).map((k) => located.get(k)), sides = q.allRound || q.both || q.sides === 'both' ? '.BOTH_SIDES.' : q.sides === 'arrow' || q.sides === 'other' ? '.ONE_SIDE.' : '';
    if (!a || !b) { if (a || b) report.weldsLeft++; continue; }
    if (q.kind !== 'fillet' || !sides || !(q.size > 0) || a.me === b.me) { report.weldsLeft++; continue; }
    const leg = size(q.size), nm = str('fillet ' + R(q.size, 100).replace(/\.$/, '')), mech = one('f' + leg + sides, () => w('WELD_MECHANISM_FILLET(' + [num(), nm, '$', '$', '.FILLET_WELD.', '.UNDEFINED.', '$', '$', '$', sides, '.UNDEFINED.', '.UNDEFINED.', leg, leg].join(',') + ')'));
    const js = w('JOINT_SYSTEM_WELDED(' + [num(), nm, str(q.length > 0 ? 'length ' + Math.round(q.length) + ' mm' : ''), q.field ? '.SITE_PROCESS.' : '.SHOP_PROCESS.', mech].join(',') + ')'), lj = w('LOCATED_JOINT_SYSTEM(' + [num(), nm, '$', child(b.F, world, 'Joint Coordinate System'), js, asms.get(a.asm)].join(',') + ')');
    w('LOCATED_PART_JOINT(' + [nm, '$', '(' + a.me + ',' + b.me + ')', '(' + lj + ')'].join(',') + ')'); report.welds++;
  }
  const head = "ISO-10303-21;\nHEADER;\nFILE_DESCRIPTION(('steel frame, detailed model'),'2;1');\nFILE_NAME(" + str(name + '.stp') + ",'" + localStamp(date) + "',(''),(''),'DetailCraft','DetailCraft','');\nFILE_SCHEMA(('STRUCTURAL_FRAME_SCHEMA'));\nENDSEC;\nDATA;\n";
  return { data: enc.encode(head + out.join('') + 'ENDSEC;\nEND-ISO-10303-21;\n'), report };
}
