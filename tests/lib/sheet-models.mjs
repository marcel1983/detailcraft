/* SPDX-License-Identifier: Apache-2.0 */
/**
 * sheet-models.mjs — made-up models of steel whose sheets are easy to get wrong, for the tests of what a sheet says of its bolts, its levels and which way up a piece goes.
 *
 *   sheetModels(load) → { <name>: Model }     load(file) imports one of the app's modules
 */
import { jointFrame } from './joint-frame.mjs';
export async function sheetModels(load) {
  const { Model, starterState } = await load('model.js'), { putGen } = await load('gen-make.js'), { sampleModel } = await load('sample.js'), tr = (await load('i18n.js')).t, out = {};
  const model = (name, fn) => { const m = new Model(starterState(name)); m.change('made', fn); out[name] = m; return m; }, gen = (name, rec) => model(name, (tx) => putGen(tx, { rec, tr }));
  gen('truss of tees', { kind: 'truss', span: 9000, panels: '6', joint: 'tee', top: 'WT6x20', bottom: 'WT6x20', diag: '2L2x2x1/4x3/8', vert: '2L2x2x1/4x3/8', post: '2L2x2x1/4x3/8' });
  gen('truss with gussets', { kind: 'truss', span: 9000, panels: '6', joint: 'gusset', top: 'W8x31', bottom: 'W8x31', diag: 'L3x3x1/4', vert: 'L3x3x1/4', post: 'L3x3x1/4' });
  gen('shed', { kind: 'portal', bays: '2x5000', rb: '1', fly: '2', strut: 'W8x18' });
  gen('shed, tapered', { kind: 'portal', bays: '5000', build: 'tapered' });
  gen('spiral stair', { kind: 'spiral', rise: 2400 });
  // girders with beams on one side and on both: the same beam needs longer bolts where two share the web
  const line = (type, low = 0) => (tx) => [[1], [1, -1], [1, -1]].forEach((sides, k) => {
    const y = 6000 * k, g = tx.addMember({ type: 'beam', profile: 'W21x50', start: [0, y - 2500, 4000], end: [0, y + 2500, 4000], position: 'top' });
    for (const s of sides) tx.addConnection({ type, beam: tx.addMember({ type: 'beam', profile: 'W14x22', start: [0, y, 4000 - low], end: [s * 4000, y, 4000 - low], position: 'top' }), end: 'start', column: g, params: {} });
  });
  for (const type of ['clipangle', 'sheartab']) model('girders, ' + type, line(type));
  // beams that slope, from either end, between columns
  model('sloped beams', (tx) => [0, 6000, 12000].forEach((y, k) => {
    const c = [0, 5000].map((x) => tx.addMember({ type: 'column', profile: 'W14x68', start: [x, y, 0], end: [x, y, 6000] })), up = 4000 + [440, 700, 1200][k], a = [0, y, 4000], b = [5000, y, up];
    const beam = tx.addMember({ type: 'beam', profile: 'W16x36', start: k % 2 ? b : a, end: k % 2 ? a : b, position: 'middle' });
    tx.addConnection({ type: 'endplate', beam, end: k % 2 ? 'end' : 'start', column: c[0], params: {} }); tx.addConnection({ type: 'endplate', beam, end: k % 2 ? 'start' : 'end', column: c[1], params: {} });
    for (const q of c) tx.addConnection({ type: 'baseplate', column: q, params: {} });
  }));
  const braces = (type, profile) => (tx) => { const c = [0, 5000].map((x) => tx.addMember({ type: 'column', profile: 'W12x50', start: [x, 0, 0], end: [x, 0, 5000] })); for (const [a, b] of [[[0, 0, 500], [5000, 0, 4500]]]) { const brace = tx.addMember({ type: 'brace', profile, start: a, end: b }); tx.addConnection({ type, brace, end: 'start', support: c[0], params: {} }); tx.addConnection({ type, brace, end: 'end', support: c[1], params: {} }); } };
  model('brace', braces('gusset', 'L4x4x1/4')); model('double angle brace', braces('gusset', '2L4x4x1/4x3/8'));
  // bolts by hand through two beams that cross
  model('bolts by hand', (tx) => { const p = [['W12x26', [0, 0, 3000], [3000, 0, 3000]], ['W8x18', [1500, -1500, 3259], [1500, 1500, 3259]]].map(([profile, start, end]) => tx.addMember({ type: 'beam', profile, start, end, position: 'middle' })); for (const x of [-36, 36]) for (const y of [-50, 50]) { tx.addHole(p[0], { face: 'top', x: 1500 + x, y, d: 20.6375 }); tx.addHole(p[1], { face: 'bottom', x: 1500 + y, y: -x, d: 20.6375 }); tx.addBolt({ d: 19.05, length: 60, grade: 'A325', head: [1500 + x, y, 3170], axis: [0, 0, -1] }); } });
  out.sample = sampleModel(); if (!(out.sample instanceof Model)) out.sample = new Model(out.sample);
  out['joint frame'] = (await jointFrame(load)).m;
  return out;
}
