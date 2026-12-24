/* SPDX-License-Identifier: Apache-2.0 */
/** shell-models.mjs — made-up formed plates for the tests: each kind once. Records of shell.js with the height and the thickness they are tried at. */
export const SHELLS = {
  cylinder: { H: 1500, t: 10, shell: { kind: 'cone', s0: { r: 500 }, s1: { r: 500 }, from: 0, to: 360, gap: 2 } },
  half: { H: 800, t: 12, shell: { kind: 'cone', s0: { r: 500 }, s1: { r: 300 }, from: 0, to: 180 } },
  whole: { H: 800, t: 12, shell: { kind: 'cone', s0: { r: 500 }, s1: { r: 300 }, from: 0, to: 360 } },
  eccentric: { H: 900, t: 8, shell: { kind: 'cone', s0: { r: 450 }, s1: { r: 250 }, off: [200, 0], from: 0, to: 360, gap: 2 } },
  sliced: { H: 1200, t: 8, shell: { kind: 'cone', s0: { r: 400 }, s1: { r: 300 }, from: 0, to: 360, gap: 2, cut1: { tilt: 30, dir: 40 } } },
  square: { H: 600, t: 6, shell: { kind: 'cone', s0: { a: 800, b: 600, r: 12 }, s1: { r: 250 }, from: 0, to: 180 } },
  nozzles: { H: 1500, t: 10, shell: { kind: 'cone', s0: { r: 500 }, s1: { r: 500 }, from: 0, to: 360, gap: 2, ops: [{ at: 90, z: 700, d: 219, aim: 'level' }, { at: 200, z: 1000, d: 120, aim: 'flat' }] } },
  helix: { H: 3000, t: 10, shell: { kind: 'helix', r0: 1000, r1: 1000, h: 300, from: 0, to: 270 } },
  twist: { H: 3000, t: 8, shell: { kind: 'twist', w: 200, turn: 90 } },
};
/** One model with all of them, side by side. */
export function shellModel(Model, names = Object.keys(SHELLS), more = () => {}) {
  const m = new Model(), ids = {};
  m.change('made up', (tx) => { names.forEach((k, i) => { const q = SHELLS[k]; ids[k] = tx.addMember({ type: 'plate', profile: `PL${q.t}x100`, material: 'A36', start: [i * 3000, 0, 0], end: [i * 3000, 0, q.H], shell: structuredClone(q.shell) }); }); more(tx, ids); });
  return { m, ids };
}
