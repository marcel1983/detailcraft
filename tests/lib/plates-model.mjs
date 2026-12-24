/* SPDX-License-Identifier: Apache-2.0 */
/**
 * plates-model.mjs — a made-up yard with each kind of plate work once, for tests: prequalified moment connections with their column plates, stiffened end plates, beams welded at a column's web,
 * rolled, conical and twisted plates, a bent plate, gussets. Nothing of any job.
 *   JOINTS { name: [settings, how] }      putJoint(tx, y, settings, how) → { c, b, j, b2, j2 } a column with a beam on each side       platesModel(Model, start) → { m, ids }
 */
import { SHELLS } from './shell-models.mjs';
const W = { weld: 8, flangeJoin: 1 }, WUF = { ...W, wWeb: 1, tp: 12, width: 140, rows: 3, pitch: 75, eh: 60, tabH: 385, tabSlope: 30, wwSize: 10, barOff: 1, barWeld: 8, holeWay: 1 }, EP = { width: 200, gauge: 110, tp: 25, rows: 4, mid: 290, pitch: 130, extTop: 95, extBottom: 95, fJoint: 1, fBevel: 45, boltD: 24, hole: 27, weld: 8 };
export const JOINTS = {
  reduced: [{ ...WUF, rbsC: 40, rbsA: 110, rbsB: 340, preq: 1, cstSides: 2, cstT: 16, cstClip: 40, cstClipF: 25, cstJoint: 1, cstWeld: 10, dblSides: 2, dblT: 10 }],
  webFillet: [{ ...W, wWeb: 2, tp: 10, tabH: 300, cstSides: 2, cstT: 16, cstClip: 25, cstWeld: 8, cstWeldF: 12 }],
  fourStiffened: [{ ...EP, epsT: 12, epsJoint: 1, epReinf: 8 }, { type: 'endplate' }],
  eightStiffened: [{ ...EP, tp: 30, rows: 8, mid: 230, pitch: 75, pFlange: 120, extTop: 170, extBottom: 170, epsT: 12, epsL: 300 }, { type: 'endplate', beam: 'W21x62' }],
  columnWeb: [{ ...W, cwExt: 76.07 }, { turn: 90, beam: 'W16x36' }],
};
export function putJoint(tx, y, params, { type = 'moment', col = 'W14x90', beam = 'W18x50', turn = 0 } = {}) {
  const c = tx.addMember({ type: 'column', profile: col, start: [0, y, 0], end: [0, y, 6000], rotation: turn }), at = [0, y, 3000], { cstSides, dblT, ...far } = params; void cstSides; void dblT;   // the plates of the column once
  const b = tx.addMember({ type: 'beam', profile: beam, start: at, end: [6000, y, 3000], position: 'middle' }), b2 = tx.addMember({ type: 'beam', profile: beam, start: [-6000, y, 3000], end: at, position: 'middle' });
  return { c, b, j: tx.addConnection({ type, beam: b, end: 'start', column: c, params }), b2, j2: tx.addConnection({ type, beam: b2, end: 'end', column: c, params: far }) };
}
export function platesModel(Model, start) {
  const m = new Model(start), ids = { shell: {} };
  m.change('joints', (tx) => { let y = 0; for (const [k, [p, how]] of Object.entries(JOINTS)) { ids[k] = putJoint(tx, y, p, how); y += 5000; } });
  m.change('plates', (tx) => {
    Object.entries(SHELLS).forEach(([k, q], i) => { ids.shell[k] = tx.addMember({ type: 'plate', profile: `PL${q.t}x100`, material: 'A36', start: [i * 3000, 30000, 0], end: [i * 3000, 30000, q.H], shell: structuredClone(q.shell) }); });
    ids.bent = tx.addMember({ type: 'plate', profile: 'PL10x300', material: 'A36', position: 'middle', start: [0, 34000, 0], end: [900, 34000, 0], bends: [{ at: 300, angle: 90, r: 15 }] });
    ids.gusset = tx.addMember({ type: 'plate', profile: 'PL10x300', material: 'A36', position: 'middle', start: [0, 36000, 0], end: [500, 36000, 0], outline: { pts: [[0, -150], [500, -150], [500, -100], [120, 150], [0, 150]] } });
  });
  return { m, ids };
}
