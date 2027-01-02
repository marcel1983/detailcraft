/* SPDX-License-Identifier: Apache-2.0 */
/**
 * mas/mas-ifc.js — walls of block and brick (mas-rec.js) in an IFC4 file: an IfcWall for each with its openings, and back. No DOM.
 * Written after everything else of the model, so that no other line, number or GlobalId of the file changes for them: their place in their storey is a relation of its own, as for the generic walls (gwall-ifc.js).
 *
 *   writeMasonry(state, kit)    kit: what writeIfc (ifc.js) writes with
 *   readMasonry(def) → null when it is no such wall, else { ok, w } | { why, vars } of checkMasonry. Untrusted        masonryOf(def) → the record, or null
 *
 * The body is the outline of the wall pushed through its thickness, an opening a body that voids it. What it is made of: the size of its piece. Quantity: the net area of one side and nothing else. The pieces are not in the
 * file. The "DetailCraft" set has the record (Definition), so that the file brings it back as it was; one made in a way that this build does not know comes in as a wall of another program does.
 */
import { geoOf, numberOf } from '../gwall.js';
import { bodyOf, checkMasonry } from './mas-rec.js';
import { writeConfined } from './confined-ifc.js';   // castillos, dalas and their bars

const FORMAT = 'detailcraft-masonry', MORE = 10;   // MORE: how far the body of an opening goes past the faces it cuts
const OPEN = { door: 'Door opening', window: 'Window opening', hole: 'Opening' };   // i18n-ignore (names in the IFC file, a data format)

export function readMasonry(def) { return def && def.format === FORMAT && def.wall && typeof def.wall === 'object' ? checkMasonry(def.wall) : null; }
export function masonryOf(def) { const r = readMasonry(def); return r?.ok ? r.w : null; }

export function writeMasonry(state, { w, S, R, seed, storeyFor, place, shape, loopCurve, DZ, DX, ...more }) {
  const inside = new Map(), made = new Map(), all = state.masonry || [], into = (M, k, v) => (M.get(k) || M.set(k, []).get(k)).push(v);
  const through = (loop, d) => w.add('IFCEXTRUDEDAREASOLID(' + w.add('IFCARBITRARYCLOSEDPROFILEDEF(.AREA.,$,' + loopCurve(loop) + ')') + ',' + w.add('IFCAXIS2PLACEMENT3D(' + w.pt([0, d, 0]) + ',' + w.dir([0, -1, 0]) + ',' + DX + ')') + ',' + DZ + ',' + R(2 * d) + ')');
  const rect = (x0, z0, x1, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]], belongs = (id, key, set) => w.add('IFCRELDEFINESBYPROPERTIES(' + S(seed(key + ':rel')) + ',$,$,$,(' + id + '),' + set + ')');
  const value = ([n, type, v]) => w.add('IFCPROPERTYSINGLEVALUE(' + S(n) + ',$,' + type + '(' + (type === 'IFCINTEGER' ? String(Math.round(v)) : S(v)) + '),$)');
  const wallOf = (x, lp, body) => w.add('IFCWALL(' + [S(seed('masonry' + x.id)), '$', S(x.name || 'Masonry wall ' + numberOf(x, all)), '$', S('BLOCK OR BRICK WALL'), lp, body, '$', '.NOTDEFINED.'].join(',') + ')');   // i18n-ignore (IFC element name, a data format)
  const voidOf = (q, i, id, lp, key, h) => {
    const olp = w.add('IFCLOCALPLACEMENT(' + lp + ',' + w.add('IFCAXIS2PLACEMENT3D(' + w.pt([0, 0, 0]) + ',$,$)') + ')');
    const op = w.add('IFCOPENINGELEMENT(' + S(seed(key + ':open' + i)) + ',$,' + S(OPEN[q.kind] || OPEN.hole) + ',$,$,' + olp + ',' + shape([through(rect(q.at, q.sill, q.at + q.w, q.sill + q.h), h + MORE)]) + ',$,.OPENING.)');
    w.add('IFCRELVOIDSELEMENT(' + S(seed(key + ':void' + i)) + ',$,$,$,' + id + ',' + op + ')');
  };
  for (const x of all) {
    const B = bodyOf(x), G = geoOf(B), h = B.t / 2, H = x.z1 - x.z0, st = storeyFor(x.z0), key = 'masonry' + x.id, o = G.at(0), T = G.T(0), open = x.open || [], p = x.piece, confined = x.way === 'confined';
    const lp = confined ? null : place(st, [o[0], o[1], x.z0], [0, 0, 1], [T[0], T[1], 0]);
    const id = confined ? writeConfined(x, { w, S, R, seed, storeyFor, place, shape, DZ, through, rect, belongs, value, into, inside, made, wallOf, voidOf, ...more, walls: more.walls || all }) : wallOf(x, lp, shape([through(rect(0, 0, G.L, H), h)]));
    if (!confined) { into(inside, st, id); open.forEach((q, i) => voidOf(q, i, id, lp, key, h)); }
    const net = (G.L * H - open.reduce((s, q) => s + q.w * q.h, 0)) / 1e6, { id: _, phase, ...wall } = x;
    if (!confined) belongs(id, key + ':qto', w.add('IFCELEMENTQUANTITY(' + S(seed(key + ':qto')) + ',$,' + S('Qto_WallBaseQuantities') + ',$,$,(' + w.add('IFCQUANTITYAREA(' + S('NetSideArea') + ',$,$,' + R(net) + ',$)') + '))'));
    belongs(id, key + ':pset', w.add('IFCPROPERTYSET(' + S(seed(key + ':pset')) + ',$,' + S('DetailCraft') + ',$,(' + [['Definition', 'IFCTEXT', JSON.stringify({ format: FORMAT, version: 1, wall })], ['Phase', 'IFCINTEGER', phase || 1]].map(value).join(',') + '))'));
    into(made, `Masonry unit ${p.t} x ${p.h} x ${p.l}`, id);   // i18n-ignore (a material in the IFC file)
  }
  for (const [mat, ids] of made) w.add('IFCRELASSOCIATESMATERIAL(' + S(seed('masmat' + mat)) + ',$,$,$,(' + ids.join(',') + '),' + w.add('IFCMATERIAL(' + S(mat) + ',$,$)') + ')');
  for (const [st, ids] of inside) w.add('IFCRELCONTAINEDINSPATIALSTRUCTURE(' + S(seed('mascontain' + st.lv.name)) + ',$,$,$,(' + ids.join(',') + '),' + st.id + ')');
}
