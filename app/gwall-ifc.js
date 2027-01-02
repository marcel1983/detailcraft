/* SPDX-License-Identifier: Apache-2.0 */
/**
 * gwall-ifc.js — generic walls (gwall.js) in an IFC4 file: an IfcWall (.NOTDEFINED.) for each with its openings, and back. No DOM.
 * It is written after everything else of the model, so that no other line, number or GlobalId of the file changes for it: its place in its storey is a relation of its own.
 *
 *   writeGeneric(state, kit)   kit: what writeIfc (ifc.js) writes with
 *   sectorOf(G) → (s0, s1, d) → its outline in plan from s0 to s1 along an arc (geoOf), d to each side of the center line, from the center of the arc and with true arcs, as loopCurve takes it
 *   genericOf(def)  → the wall in the "Definition" of a file that this app wrote, or null. Untrusted.
 *
 * Shape: a straight wall is its outline seen from the side, pushed through its thickness; a curved one with a level top is its plan, with true arcs, pushed up; a curved one with a sloped top is a faceted
 * body without its openings, for no extrusion has that top. The openings are IfcOpeningElements that void it. ObjectType says what it stands for. Pset_WallCommon says that it bears nothing and, of an
 * existing wall, its status. No material and no quantity: it stands for something that is not detailed. The "DetailCraft" set has the record (Definition), so that the file brings it back as it was.
 */
import { geoOf, meshOf, cleanGeneric, numberOf } from './gwall.js';
import { topsOf } from './rc/outline.js';

const FORMAT = 'detailcraft-generic-wall', MORE = 10;   // MORE: how far the body of an opening goes past the faces it cuts
const KIND = { existing: 'EXISTING WALL', drywall: 'DRYWALL PARTITION', masonry: 'MASONRY WALL', facade: 'FACADE', other: 'GENERIC WALL' }, OPEN = { door: 'Door opening', window: 'Window opening', hole: 'Opening' };   // i18n-ignore (names in the IFC file, a data format)

export const genericOf = (def) => (def && def.format === FORMAT && def.wall ? cleanGeneric(def.wall) : null);

export const sectorOf = (G) => { const from = (p) => [p[0] - G.c[0], p[1] - G.c[1]]; return (s0, s1, d) => { const k = Math.tan((s1 - s0) / G.R / 4) * -G.sgn; return [[...from(G.at(s0, -d)), k], from(G.at(s1, -d)), [...from(G.at(s1, d)), -k], from(G.at(s0, d))]; }; };

export function writeGeneric(state, { w, S, R, seed, storeyFor, place, shape, extrude, loopCurve, DZ, DX }) {
  const inside = new Map(), area = (loop) => w.add('IFCARBITRARYCLOSEDPROFILEDEF(.AREA.,$,' + loopCurve(loop) + ')');
  const props = (id, key, name, list) => {
    const ps = list.map(([n, type, v]) => w.add('IFCPROPERTYSINGLEVALUE(' + S(n) + ',$,' + type + '(' + (type === 'IFCBOOLEAN' ? (v ? '.T.' : '.F.') : type === 'IFCINTEGER' ? String(Math.round(v)) : S(v)) + '),$)'));
    const set = w.add('IFCPROPERTYSET(' + S(seed(key)) + ',$,' + S(name) + ',$,(' + ps.join(',') + '))');
    w.add('IFCRELDEFINESBYPROPERTIES(' + S(seed(key + ':rel')) + ',$,$,$,(' + id + '),' + set + ')');
  };
  for (const x of state.genericWalls || []) {
    const G = geoOf(x), h = x.t / 2, st = storeyFor(x.z0), H = x.z1 - x.z0, key = 'gwall' + x.id;
    let lp, body, type = 'SweptSolid', cut;
    if (!G.R) {   // along X of its own, up Z
      const o = G.at(0), T = G.T(0), through = (loop, d) => w.add('IFCEXTRUDEDAREASOLID(' + area(loop) + ',' + w.add('IFCAXIS2PLACEMENT3D(' + w.pt([0, d, 0]) + ',' + w.dir([0, -1, 0]) + ',' + DX + ')') + ',' + DZ + ',' + R(2 * d) + ')');
      lp = place(st, [o[0], o[1], x.z0], [0, 0, 1], [T[0], T[1], 0]);
      const [t0, t1, at, peak] = topsOf(x);
      body = through([[0, 0], [G.L, 0], [G.L, t1], ...(peak === undefined ? [] : [[at, peak]]), [0, t0]], h);
      cut = (o2) => through([[o2.at, o2.sill], [o2.at + o2.w, o2.sill], [o2.at + o2.w, o2.sill + o2.h], [o2.at, o2.sill + o2.h]], h + MORE);
    } else {   // from the centre of its arc
      lp = place(st, [G.c[0], G.c[1], x.z0], [0, 0, 1], [1, 0, 0]);
      const sector = sectorOf(G);
      if (x.tops) {
        const { open, ...plain } = x, m = meshOf(plain), pts = Array.from({ length: m.pos.length / 3 }, (_, i) => [m.pos[3 * i] - G.c[0], m.pos[3 * i + 1] - G.c[1], m.pos[3 * i + 2] - x.z0]);
        const list = w.add('IFCCARTESIANPOINTLIST3D((' + pts.map((p) => '(' + p.map(R).join(',') + ')').join(',') + '))'), tris = Array.from({ length: m.idx.length / 3 }, (_, i) => '(' + m.idx.slice(3 * i, 3 * i + 3).map((v) => v + 1).join(',') + ')');
        body = w.add('IFCTRIANGULATEDFACESET(' + list + ',$,.T.,(' + tris.join(',') + '),$)'); type = 'Tessellation';
      } else body = extrude(area(sector(0, G.L, h)), H);
      cut = (o) => extrude(area(sector(o.at, o.at + o.w, h + MORE)), o.h, o.sill);
    }
    const id = w.add('IFCWALL(' + [S(seed(key)), '$', S(x.name || 'Generic wall ' + numberOf(x, state.genericWalls)), '$', S(KIND[x.type] || KIND.other), lp, shape([body], type), '$', '.NOTDEFINED.'].join(',') + ')');   // i18n-ignore (IFC element name, a data format)
    if (!inside.has(st)) inside.set(st, []); inside.get(st).push(id);
    (x.open || []).forEach((o, i) => {
      const olp = w.add('IFCLOCALPLACEMENT(' + lp + ',' + w.add('IFCAXIS2PLACEMENT3D(' + w.pt([0, 0, 0]) + ',$,$)') + ')');
      const op = w.add('IFCOPENINGELEMENT(' + S(seed(key + ':open' + i)) + ',$,' + S(OPEN[o.kind] || OPEN.hole) + ',$,$,' + olp + ',' + shape([cut(o)]) + ',$,.OPENING.)');
      w.add('IFCRELVOIDSELEMENT(' + S(seed(key + ':void' + i)) + ',$,$,$,' + id + ',' + op + ')');
    });
    props(id, 'gwcommon' + x.id, 'Pset_WallCommon', [['Reference', 'IFCIDENTIFIER', x.type], ['LoadBearing', 'IFCBOOLEAN', false], ...(x.type === 'existing' ? [['Status', 'IFCLABEL', 'EXISTING']] : [])]);
    const { id: _, phase, ...wall } = x;
    props(id, 'gwpset' + x.id, 'DetailCraft', [['Definition', 'IFCTEXT', JSON.stringify({ format: FORMAT, version: 1, wall })], ['Phase', 'IFCINTEGER', phase || 1]]);
  }
  for (const [st, list] of inside) w.add('IFCRELCONTAINEDINSPATIALSTRUCTURE(' + S(seed('gwcontain' + st.lv.name)) + ',$,$,$,(' + list.join(',') + '),' + st.id + ')');
}
