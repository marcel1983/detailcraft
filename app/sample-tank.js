/* SPDX-License-Identifier: Apache-2.0 */
/**
 * sample-tank.js — the second sample (File → Sample tank): a small water tank made up for learning, that cannot stand an earthquake by itself, with the anchor rods and chairs that hold it, a manhole and two nozzles. API 650, 13th edition. Every figure is
 * invented and says EXAMPLE where it asks who gave it. Built only through Model.change, like any edit. The help topic tank-anchors.md works it from start to end: change both together.
 *   sampleTank() → Model          tankOfSample(t) → its record, before it is cleaned
 */
import { Model, gridsFromSpacings } from './model.js';
import { t } from './i18n.js';
import { putGen } from './gen-make.js';

export const tankOfSample = (tr = t) => { const said = tr('sample.tank.said'); return {
  kind: 'tank', name: tr('sample.tank.name'), code: 'api650-13', method: 'basic', units: 'si', dia: 6000, diaAt: 'in', liquid: { G: 1, ca: 0, level: null, from: 'top' }, given: { by: said, doc: said }, water: 'other', cover: 'self',
  courses: [8, 8, 6, 6].map((s) => ({ h: 2400, t: s, mat: 'A36' })), stock: { l: 12000, w: 2440, trimL: 10, trimW: 10, ts: [] }, bottom: { kind: 'butt', t: 8, mat: 'A36' }, foot: { in: 8, out: 8 },
  quake: { ground: ['api-map', 1, 0.4, 4, 'D'], group: 'sug1', by: said, doc: said, vert: 'yes', roof: 2500, rise: 500, anch: 'yes', n: 12 },
  chairs: { n: 12, d: 31.75, grade: 'F1554 Gr 36', embed: 600, grout: 25, end: 'plate', by: said, doc: said, mat: 'A36' },
  open: { list: [['M1', 'man', '600', 750, 60], ['N1', 'noz', '4', 400, 140], ['N2', 'noz', '3', 9000, 225]].map(([tag, kind, size, z, at]) => ({ tag, kind, size, z, at })) },   // a way in, the outlet and the inlet
}; };
export function sampleTank() {
  const model = new Model();
  model.change(t('sample.tank.undo'), (tx) => { tx.setName(t('sample.tank.name')); tx.setGrids(gridsFromSpacings('1 2 3', '4000 4000', 'A B C', '4000 4000')); tx.setLevels([{ name: t('model.level', { n: 1 }), z: 0 }, { name: t('model.level', { n: 2 }), z: 9600 }]); putGen(tx, { rec: { ...tankOfSample(), origin: [4000, 4000, 0] }, tr: t });   // its middle on B/2, its top the second level
  });
  model.undoStack = []; model.markSaved(); return model;
}
