/* SPDX-License-Identifier: Apache-2.0 */
/**
 * speed-models.mjs — a made-up building of any size with every kind of joint, for the tests of how much work a model gives (test-detailcraft-speed.mjs). Nothing of any job.
 *   speedModel(L, { n, floors, yards }) → Model     L: the app's modules (model.js, plate.js, profiles.js, conn-bracing.js, plantsteel's as `Ps`, rc's)
 *     n × n bays and `floors` storeys: columns, girders, coped infill beams, braces, stiffener plates, rolled beams, stairs, footings; `yards`: that many copies, side by side, of one joint of every kind
 *   randomEdit(L, m, rnd) → what it did: one step of the kinds a person takes, the same ones for the same `rnd` (dice(seed))
 */
import { JOINTS as GOLDEN } from '../tools/detailcraft-test/golden/models.mjs';
import { JOINTS as PLATES } from './plates-model.mjs';

/** Numbers from 0 to 1 that are the same for the same seed. */
export const dice = (seed) => { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let q = Math.imul(a ^ (a >>> 15), a | 1); q ^= q + Math.imul(q ^ (q >>> 7), q | 61); return ((q ^ (q >>> 14)) >>> 0) / 4294967296; }; };

const OWN = {   // a shear plate as a person would describe it
  name: 'Shear plate', place: 'column', face: 'flange', slope: 20, nums: [{ key: 'gap', name: 'Gap', v: 12, min: 5, max: 40 }, { key: 'rows', name: 'Rows', v: 3, whole: true, min: 2, max: 8 }, { key: 'step', name: 'Spacing', v: 75 }, { key: 'edge', name: 'Edge', v: 35 }, { key: 't', name: 'Thickness', v: 10 }],
  ends: { beam: ['joint.x', '=gap'] },
  pieces: [{ key: 'p1', name: 'Plate', on: 'support', steel: 'A36', thick: '+y', long: '+z', x: { lo: ['joint.x', 0], size: 110 }, y: { lo: ['beam.yw1', 0], size: '=t' }, z: { mid: ['beam.zm', 0], size: '=(rows-1)*step+2*edge' } }],
  bolts: [{ key: 'b1', axis: 'y', a: { at: [['joint.x', 60]] }, b: { mid: ['p1.zm', 0], n: '=rows', step: '=step' }, d: 20, hole: 22, grade: 'A325', over: 30, through: [{ on: 'p1' }, { on: 'beam' }] }],
  welds: [{ on: ['support', 'p1'], kind: 'fillet', size: 6, both: true, line: [[['joint.x', 0], ['p1.y1', 0], ['p1.z0', 0]], [['joint.x', 0], ['p1.y1', 0], ['p1.z1', 0]]] }],
};
const knee = (tx, at, o = {}) => { const c = tx.addMember({ type: 'column', profile: o.col || 'W12x65', start: at(0, 0, 0), end: at(0, 0, 6000), rotation: o.turn || 0 }), b = tx.addMember({ type: 'beam', profile: o.beam || 'W16x40', start: at(0, 0, 4000), end: at(5000, 0, 4000), position: 'middle' }); return { c, b }; };
/** The kinds of connection and of steel that the golden models have not. Each makes (tx, at, L). */
const MORE = [
  (tx, at) => { const { c, b } = knee(tx, at); tx.addConnection({ type: 'tee', beam: b, end: 'start', column: c }); },
  (tx, at) => { const b = tx.addMember({ type: 'beam', profile: 'W12X26', start: at(0, 0, 3000), end: at(4000, 0, 3000) }); tx.addConnection({ type: 'embed', beam: b, end: 'start' }); },
  (tx, at) => {
    const g = tx.addMember({ type: 'beam', profile: 'W24X76', start: at(0, -3000, 3000), end: at(0, 3000, 3000), position: 'top' }), a = tx.addMember({ type: 'beam', profile: 'W16X40', start: at(-5000, 0, 3000), end: at(0, 0, 3000), position: 'top' }), b = tx.addMember({ type: 'beam', profile: 'W16X40', start: at(0, 0, 3000), end: at(5000, 0, 3000), position: 'top' });
    for (const [x, end] of [[a, 'end'], [b, 'start']]) tx.addConnection({ type: 'sheartab', beam: x, end, column: g });
    tx.addConnection({ type: 'beamplate', a, aEnd: 'end', b, bEnd: 'start', girder: g, params: { fpWeld: 8 } });
  },
  (tx, at) => { const { c, b } = knee(tx, at, { col: 'W10x49', beam: 'W12x26' }), own = tx._s.ownConns?.find((d) => d.name === OWN.name)?.id || tx.putOwn(structuredClone(OWN)); tx.addConnection({ type: 'ownend', beam: b, end: 'start', column: c, extra: { own } }); },
  (tx, at, L) => { const { c, b } = knee(tx, at, { turn: 90 }); tx.addConnection({ type: 'sheartab', beam: b, end: 'start', column: c }); tx.addMember({ type: 'brace', profile: 'HSS4x4x1/4', start: at(0, 0, 4000), end: at(3000, 0, 1000) }); L.later.push((t2) => { const at0 = at(0, 0, 4000), row = L.findBraceNodes(t2._s).find((r) => t2._s.members.some((m) => m.id === r.column && Math.hypot(m.start[0] - at0[0], m.start[1] - at0[1]) < 1)); if (row) t2.addConnection({ type: 'bracing', ...row }); }); },
  ...Object.values(PLATES).map(([params, how = {}]) => (tx, at) => { const { c, b } = knee(tx, at, { col: 'W14x90', beam: how.beam || 'W18x50', turn: how.turn }); tx.addConnection({ type: how.type || 'moment', beam: b, end: 'start', column: c, params }); }),
  (tx, at) => tx.addMember({ type: 'beam', profile: 'W18x50', start: at(0, 0, 3000), end: at(9000, 0, 3000), camber: 20, studs: { d: 19, length: 100, mode: 'spacing', spacing: 300, rows: 1, e1: 150, e2: 150, where: 'shop' } }),
  (tx, at) => tx.addMember({ type: 'plate', profile: 'PL10x300', material: 'A36', position: 'middle', start: at(0, 0, 0), end: at(900, 0, 0), bends: [{ at: 300, angle: 90, r: 15 }] }),
  (tx, at) => tx.addMember({ type: 'plate', profile: 'PL10x300', material: 'A36', position: 'middle', start: at(0, 0, 0), end: at(500, 0, 0), outline: { pts: [[0, -150], [500, -150], [500, -100], [120, 150], [0, 150]] } }),
  (tx, at) => { for (const e of [{ kind: 'column', x: at(0, 0, 0)[0], y: at(0, 0, 0)[1], z0: 0, z1: 3000, w: 400, d: 600 }, { kind: 'beam', a: at(0, 0, 3000), b: at(8000, 0, 3000), w: 300, h: 500 }]) tx.addRc(e); },
  (tx, at) => { const q = at(0, 0, 0); tx.addStair({ gen: 1, x: q[0], y: q[1], z: 0, rise: 3000, stringer: 'PL12x250', endCuts: 'floor' }); },
];
export const KINDS = [...Object.values(GOLDEN).flat(), ...MORE];

const COL = ['W14x90', 'W12x65', 'W14x68', 'W12x53'], GX = ['W21x62', 'W18x50', 'W24x76'], GY = ['W18x40', 'W16x36'], INF = ['W12x26', 'W14x30', 'W12x22'], SX = [7000, 7500, 8200, 6400, 9000], SY = [6000, 6600, 5400, 7200], H = 4200;
const letters = (i) => { let s = ''; for (i++; i > 0; i = Math.floor((i - 1) / 26)) s = String.fromCharCode(65 + (i - 1) % 26) + s; return s; };

function frame(L, m, n, F) {
  const xs = [0], ys = [0]; for (let i = 0; i < n; i++) { xs.push(xs[i] + SX[i % 5]); ys.push(ys[i] + SY[i % 4]); }
  m.change('grids', (tx) => { tx._s.grids = { x: xs.map((at, i) => ({ label: String(i + 1), at })), y: ys.map((at, i) => ({ label: letters(i), at })) }; tx._s.levels = Array.from({ length: F + 1 }, (_, f) => ({ name: 'L' + f, z: f * H })); });
  let below = null; const girders = new Map();
  for (let f = 0; f < F; f++) m.change('floor ' + f, (tx) => {
    const z = (f + 1) * H - 600, phase = 1 + f % 4, col = new Map(), add = (x) => tx.addMember({ phase, ...x }), at = (i, j) => col.get(i + ',' + j);
    for (let i = 0; i <= n; i++) for (let j = 0; j <= n; j++) {
      const id = add({ type: 'column', profile: COL[Math.min(3, (f >> 1) + (i === 0 || j === 0 ? 1 : 0))], start: [xs[i], ys[j], f * H], end: [xs[i], ys[j], (f + 1) * H] }); col.set(i + ',' + j, id);
      if (!f) { tx.addConnection({ type: 'baseplate', column: id }); if ((i + j) % 2 === 0) tx.addFooting({ x: xs[i], y: ys[j], L: 2400, B: 2400, H: 600, top: -50 }); } else if (f % 2) tx.addConnection({ type: 'splice', a: below.get(i + ',' + j), aEnd: 'end', b: id });
    }
    below = col;
    for (let i = 0; i <= n; i++) for (let j = 0; j <= n; j++) {
      if (i < n) {
        const g = add({ type: 'beam', profile: GX[(i + f) % 3], start: [xs[i], ys[j], z], end: [xs[i + 1], ys[j], z], ...(i % 4 === 1 && j % 3 === 0 ? { camber: 20 } : {}) }); girders.set([f, i, j].join(), g);
        for (const [end, column] of [['start', at(i, j)], ['end', at(i + 1, j)]]) tx.addConnection({ type: 'endplate', beam: g, end, column, params: { tp: (j % 3) * 2 + 12 } });
        if ((i * 7 + j) % 9 === 0) tx.addHole(g, { face: 'web', x: 2500 + i * 10, y: 0, d: 80 });
      }
      if (j < n) { const g = add({ type: 'beam', profile: GY[(j + f) % 2], start: [xs[i], ys[j], z], end: [xs[i], ys[j + 1], z] }); for (const [end, column] of [['start', at(i, j)], ['end', at(i, j + 1)]]) tx.addConnection({ type: 'sheartab', beam: g, end, column }); }
    }
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      const a = girders.get([f, i, j].join()), b = girders.get([f, i, j + 1].join());
      for (const k of (i * 3 + j + f) % 7 ? [1, 2] : [1]) {
        const x = xs[i] + (xs[i + 1] - xs[i]) * k / 3, p = add({ type: 'beam', profile: INF[(i + j) % 3], start: [x, ys[j], z], end: [x, ys[j + 1], z] });
        for (const end of ['start', 'end']) tx.addCut(p, { kind: 'cope', end, side: 'top', length: 90, depth: 45, r: 12 });
        for (const [end, column] of [['start', a], ['end', b]]) tx.addConnection({ type: (i + f) % 2 ? 'clipangle' : 'sheartab', beam: p, end, column });
      }
      if ((i + j * 2) % 11 === 0) { const br = add({ type: 'brace', profile: 'L4x4x3/8', material: 'A36', start: [xs[i], ys[j], f ? f * H - 600 : 0], end: [xs[i + 1], ys[j], z] }); tx.addConnection({ type: 'gusset', brace: br, end: 'end', support: at(i + 1, j) }); }
      if ((i * 5 + j * 3) % 13 === 0) add({ type: 'beam', profile: 'C10x15.3', material: 'A36', start: [xs[i] + 300, ys[j] + 900, z - 900], end: [xs[i + 1] - 300, ys[j] + 900, z - 900], curve: { rise: 600 + i * 15, axis: 'weak' } });
      if ((i + j * 4) % 5 === 0) {   // a stiffener with holes, welded to the girder
        const x = xs[i] + 1500 + j * 5, s = [x, ys[j] + 90, z - 260], e = [x, ys[j] + 90, z - 40], p = add({ type: 'plate', profile: 'PL10x120', material: 'A36', start: s, end: e, position: 'middle', rotation: L.rotationFor(s, e, [1, 0, 0]) });
        tx.addHole(p, { face: 'plate', x: 60, y: 0, d: 22 }); tx.addHole(p, { face: 'plate', x: 140, y: 0, d: 22, slot: { run: 20, a: 0 } }); tx.setAttach([p], a, 6);
      }
      if (i % 10 === 1 && j % 10 === 1) tx.addStair({ x: xs[i] + 1200, y: ys[j] + 1500, z: f * H, rise: 3600, dir: 0, going: 280, width: 1000 });
    }
  });
}

export function speedModel(L, { n = 3, floors = 2, yards = 1 } = {}) {
  const m = new L.Model(L.starterState('Speed')); m.state.uid = '0123456789abcdef';
  if (n) frame(L, m, n, floors);
  for (let y = 0; y < yards; y++) { L.later = []; m.change('yard ' + y, (tx) => KINDS.forEach((fn, i) => fn(tx, (a, b, c) => [a - 25000 - 20000 * (i % 9), b + 15000 * Math.floor(i / 9) + 160000 * y, c], L))); m.change('braces ' + y, (tx) => L.later.forEach((fn) => fn(tx))); }
  return m;
}

/** One step of a person's, on things picked by the dice. A step the model refuses is no step; it is said too. */
export function randomEdit(L, m, rnd) {
  const s = m.state, one = (l) => l[Math.floor(rnd() * l.length)], beams = s.members.filter((x) => x.type === 'beam'), w = Math.floor(rnd() * 21), x = one(s.members), b = one(beams), c = one(s.connections);
  const up = (q, k, d) => ({ start: q.start.map((v, i) => (i === k ? v + d : v)), end: q.end.map((v, i) => (i === k ? v + d : v)) });
  const DO = [
    ['name', (tx) => tx.updateMember(x.id, { name: 'N' + Math.floor(rnd() * 1e4) })], ['profile', (tx) => tx.updateMember(b.id, { profile: one(['W21x68', 'W18x50', 'W16x36', 'W14x30']) })], ['steel', (tx) => tx.updateMember(b.id, { material: one(['A992', 'A572 Gr 50']) })],
    ['move', (tx) => tx.updateMember(b.id, up(b, Math.floor(rnd() * 3), one([-100, 100, 12.5])))], ['turn', (tx) => tx.updateMember(x.id, { rotation: one([0, 90, 180]) })], ['phase', (tx) => tx.updateMember(x.id, { phase: 1 + Math.floor(rnd() * 4) })],
    ['joint', (tx) => tx.updateConnection(c.id, { tp: one([10, 12, 16, 20]) })], ['bolts', (tx) => tx.updateConnection(c.id, { boltD: 22, hole: 24 })], ['joint gone', (tx) => tx.removeConnections([c.id])],
    ['gone', (tx) => tx.removeMembers([x.id])], ['two gone', (tx) => tx.removeMembers([x.id, b.id])], ['hole', (tx) => tx.addHole(b.id, { face: 'web', x: 700 + Math.floor(rnd() * 300), y: 0, d: 25 })], ['cope', (tx) => tx.addCut(b.id, { kind: 'cope', end: one(['start', 'end']), side: 'top', length: 80, depth: 30, r: 10 })],
    ['camber', (tx) => tx.updateMember(b.id, { camber: one([0, 15, 25]) })], ['stiffeners', (tx) => tx.updateConnection(c.id, { cstSides: one([0, 2]), cstT: 12 })], ['copy', (tx) => { const q = structuredClone(b), id = tx.addMember({ type: q.type, profile: q.profile, material: q.material, position: q.position, ...up(q, 2, 900) }); const o = s.connections.find((y) => y.beam === b.id && y.column); if (o) tx.addConnection({ type: o.type, beam: id, end: o.end, column: o.column, params: o.params }); }],
    ['way', (tx) => tx.updateConnection(c.id, one([{ spWay: 1 }, { epWay: 1 }, { caSkew: 1 }, { tubeWay: 1 }, { haunchD: 200, hnTurn: 1 }]))], ['attach', (tx) => { const p = s.members.find((q) => q.type === 'plate' && !q.attach); if (p) tx.setAttach([p.id], b.id, 6); }],
    ['design code', (tx) => { tx._s.analysis = { ...(s.analysis || L.ANALYSIS_DEFAULTS()) }; tx._s.analysis.design = { ...tx._s.analysis.design, code: one(['aisc', 'ec3']) }; }], ['numbering', (tx) => { tx._s.numbering = { ...s.numbering, perPhase: rnd() < 0.5 }; }], ['footing', (tx) => tx.updateFooting(one(s.footings).id, { H: one([500, 600, 700]) })],
  ];
  const back = rnd(); if (back < 0.18 && m.undoStack.length > 1) { const k = 1 + Math.floor(rnd() * 4); for (let i = 0; i < k; i++) m.undo(); return 'undo ' + k; }
  if (back < 0.28 && m.redoStack.length) { m.redo(); return 'redo'; }
  try { m.change(DO[w][0], DO[w][1]); return DO[w][0]; } catch (e) { return DO[w][0] + ' refused: ' + e.message; }
}
