/* SPDX-License-Identifier: Apache-2.0 */
/**
 * mas/confined-ifc.js — a confined wall (confined.js) in an IFC4 file, and what of it is not read a second time on the way back. No DOM.
 *
 *   writeConfined(x, kit)        kit: what writeMasonry (mas-ifc.js) writes with, and its own helpers
 *     The wall: a body for each panel of pieces, an opening that a panel goes across as a void, the record in the "DetailCraft" set as for every wall of pieces. Where the castillos of an opening stand there is no panel and so no void; with one of them missing there is.
 *     In it (IfcRelAggregates) an IfcColumn for each castillo and an IfcBeam for each dala, and in those their bars. A castillo that two walls share is only in the one that owns it.
 *   masonryChildren(walls, { ids, line, ref, clsName, W }) → Set of ids        the columns and beams of the walls that came back from their record (walls: by id): they and their bars are made again from it
 */
import { confinedOf, confinedCount, frameOf } from './confined.js';
import { confinedPieces, homeBars } from './confined-body.js';

export function writeConfined(x, { w, S, R, seed, storeyFor, place, shape, DZ, through, rect, belongs, value, into, inside, made, wallOf, voidOf, rcb, writeBar, schedule, walls }) {
  const C = confinedOf(x, walls), { at } = frameOf(x), key = 'masonry' + x.id, st = storeyFor(x.z0), o = at(0, 0, 0), way = (p) => p.map((v, k) => v - o[k]), T = way(at(1, 0, 0)), N = way(at(0, 1, 0)), h = C.t / 2, held = new Set(C.panels.flatMap((P) => P.open));
  const lp = place(st, o, [0, 0, 1], T), id = wallOf(x, lp, C.panels.length ? shape(C.panels.map((P) => through(rect(P.x0, P.z0, P.x1, P.z1), h))) : '$'); into(inside, st, id);
  (x.open || []).forEach((q, i) => { if (held.has(i)) voidOf(q, i, id, lp, key, h); });
  const qto = (of, k, set, kind, n, v) => belongs(of, k + ':qto', w.add('IFCELEMENTQUANTITY(' + S(seed(k + ':qto')) + ',$,' + S(set) + ',$,$,(' + w.add(kind + '(' + S(n) + ',$,$,' + R(v) + ',$)') + '))'));
  qto(id, key, 'Qto_WallBaseQuantities', 'IFCQUANTITYAREA', 'NetSideArea', confinedCount(x, walls).m2);
  const concrete = 'Concrete ' + x.conf.fc + ' MPa', box = (a, b, cy, up, long) => w.add('IFCEXTRUDEDAREASOLID(' + w.add('IFCRECTANGLEPROFILEDEF(.AREA.,$,' + w.add('IFCAXIS2PLACEMENT2D(' + w.pt([0, cy]) + ',$)') + ',' + R(a) + ',' + R(b) + ')') + ',' + w.add('IFCAXIS2PLACEMENT3D(' + w.pt([0, 0, up]) + ',$,$)') + ',' + DZ + ',' + R(long) + ')');   // i18n-ignore (a material in the IFC file)
  const bars = new Map(), marks = new Map((schedule?.byElement?.get(x.id) || rcb?.schedule?.byElement?.get(x.id) || []).map((q) => [q.group, q.mark])), parts = [], byId = new Map([...C.ks, ...C.ds].map((q) => [q.id, q]));
  if (writeBar) for (const b of homeBars(rcb?.masonry?.find((q) => q.el.id === x.id))) into(bars, b.home, b);
  const holds = (of, k, list) => { if (list.length) w.add('IFCRELAGGREGATES(' + S(seed(k + ':parts')) + ',$,$,$,' + of + ',(' + list.join(',') + '))'); };
  for (const { id: pid, type, kind, m3, mesh } of confinedPieces(x, walls).parts) {
    if (!mesh.idx.length) continue; const q = byId.get(pid), k = key + ':' + pid, up = kind === 'k', spans = up ? [] : q.spans.filter((s) => s.x1 - s.x0 > 0.01), high = q.z1 - q.z0;
    const olp = up ? place(st, at((q.x0 + q.x1) / 2, 0, q.z0), [0, 0, 1], T) : place(st, at(spans[0].x0, 0, q.z0), T, N);   // a dala: across, up and along, as the beams of concrete
    const e = w.add((up ? 'IFCCOLUMN(' : 'IFCBEAM(') + [S(seed(k)), '$', S(type), '$', S(concrete), olp, shape(up ? [box(q.x1 - q.x0, q.across, 0, 0, high)] : spans.map((s) => box(q.across, high, high / 2, s.x0 - spans[0].x0, s.x1 - s.x0))), S(type), up ? '.COLUMN.' : '.BEAM.'].join(',') + ')'); parts.push(e); into(made, concrete, e);
    qto(e, k, up ? 'Qto_ColumnBaseQuantities' : 'Qto_BeamBaseQuantities', 'IFCQUANTITYVOLUME', 'NetVolume', m3);
    belongs(e, k + ':pset', w.add('IFCPROPERTYSET(' + S(seed(k + ':pset')) + ',$,' + S('DetailCraft') + ',$,(' + [['Part', 'IFCLABEL', type], ['Phase', 'IFCINTEGER', x.phase || 1]].map(value).join(',') + '))'));
    holds(e, k, (bars.get(pid) || []).map((b) => writeBar(b.group, b.pts, st, key + ':' + b.key, marks.get(b.group) || '', b.group.role)));
  }
  holds(id, key, parts); return id;
}

export function masonryChildren(walls, { ids, line, ref, clsName, W }) {
  const out = new Set(); if (!walls.size) return out;
  for (const rid of ids(W.IFCRELAGGREGATES)) { const r = line(rid); if (walls.has(ref(r?.RelatingObject))) for (const o of r.RelatedObjects || []) if (/^Ifc(Column|Beam)$/.test(clsName(line(ref(o))))) out.add(ref(o)); }
  return out;
}
