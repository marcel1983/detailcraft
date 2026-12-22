/* SPDX-License-Identifier: Apache-2.0 */
/**
 * models.mjs — the models of the golden test (test-detailcraft-golden.mjs): the repo's showcase files and examples, the sample of File > Sample,
 * and made-up joints of every kind of connection, each a few meters from the next. Invented examples only.
 */
import fs from 'node:fs';
import path from 'node:path';

const UID = '0123456789abcdef';

// each makes (tx, at, L) => one joint; at(x, y, z) is a point of its own place, L the app's modules
const beamEnd = (type, params = {}, o = {}) => (tx, at) => {
  const col = tx.addMember({ type: 'column', profile: o.col || 'W14x68', start: at(0, 0, 0), end: at(0, 0, 6000), rotation: o.turn || 0, position: o.colPos || 'middle' });
  const a = (o.skew || 0) * Math.PI / 180, ends = [at(0, 0, 4000), at(5000 * Math.cos(a), 5000 * Math.sin(a), 4000 + (o.rise || 0))];
  const beam = tx.addMember({ type: 'beam', profile: o.beam || 'W16x36', start: ends[o.flip ? 1 : 0], end: ends[o.flip ? 0 : 1], position: o.pos || 'top' });
  if (o.cut) tx.addCut(beam, o.cut);
  tx.addConnection({ type, beam, end: o.flip ? 'end' : 'start', column: col, params });
};
const girderEnd = (type, params = {}, o = {}) => (tx, at) => {
  const g = tx.addMember({ type: 'beam', profile: 'W21x50', start: at(0, -2500, 4000), end: at(0, 2500, 4000), position: 'top' });
  for (const s of o.both ? [1, -1] : [1]) {
    const beam = tx.addMember({ type: 'beam', profile: 'W14x22', start: at(0, 0, 4000 - (o.low || 0)), end: at(s * 4000, 0, 4000 - (o.low || 0)), position: 'top' });
    tx.addConnection({ type, beam, end: 'start', column: g, params });
  }
};
const base = (params = {}, profile = 'W12x50') => (tx, at) => tx.addConnection({ type: 'baseplate', column: tx.addMember({ type: 'column', profile, start: at(0, 0, 0), end: at(0, 0, 4000) }), params });
const splice = (params = {}, o = {}) => (tx, at) => {
  const up = o.column, a = tx.addMember({ type: up ? 'column' : 'beam', profile: o.a || 'W14x68', start: at(0, 0, 0), end: up ? at(0, 0, 3000) : at(3000, 0, 0) });
  const b = tx.addMember({ type: up ? 'column' : 'beam', profile: o.b || o.a || 'W14x68', start: up ? at(0, 0, 3000) : at(3000, 0, 0), end: up ? at(0, 0, 6000) : at(6000, 0, 0) });
  tx.addConnection({ type: 'splice', a, aEnd: 'end', b, params });
};
const gusset = (profile, params = {}, o = {}) => (tx, at) => {
  const c = tx.addMember({ type: 'column', profile: 'W14x68', start: at(0, 0, 0), end: at(0, 0, 5000), rotation: o.turn || 0 });
  if (o.plate) tx.addConnection({ type: 'baseplate', column: c });
  if (o.beam) tx.addConnection({ type: 'sheartab', beam: tx.addMember({ type: 'beam', profile: 'W16x36', start: at(0, 0, 4000), end: at(5000, 0, 4000), position: 'middle' }), end: 'start', column: c });
  const z = o.beam ? [4000, 1000] : [500, 3500], b = tx.addMember({ type: 'brace', profile, start: at(0, 0, z[0]), end: at(4000, 0, z[1]) });
  tx.addConnection({ type: 'gusset', brace: b, end: 'start', support: c, params });
};
const mitre = (params = {}, turn = 90, flat = false) => (tx, at) => {   // a knee in the plane of the webs, or a corner in plan
  const a = turn * Math.PI / 180, b = tx.addMember({ type: 'beam', profile: 'W12x50', start: at(3000, 0, 0), end: at(3000 - 3000 * Math.cos(a), flat ? 3000 * Math.sin(a) : 0, flat ? 0 : 3000 * Math.sin(a)) });
  tx.addConnection({ type: 'mitre', a: tx.addMember({ type: 'beam', profile: 'W12x50', start: at(0, 0, 0), end: at(3000, 0, 0) }), aEnd: 'end', b, bEnd: 'start', params });
};
const purlin = (profile, params = {}) => (tx, at, P) => {
  const s = P.getProfile('W12x26'), q = P.getProfile(profile);
  const under = tx.addMember({ type: 'beam', profile: 'W12x26', start: at(0, -1500, 0), end: at(0, 1500, 0), position: 'middle' }), over = tx.addMember({ type: 'beam', profile, start: at(-1500, 0, (s.depth + q.depth) / 2), end: at(1500, 0, (s.depth + q.depth) / 2), position: 'middle' });
  tx.addConnection({ type: 'purlin', purlin: over, support: under, params });
};
const EN = { grade: '8.8', boltClass: '8.8', plateGrade: 'S355' };

export const JOINTS = {
  'beam ends': [
    beamEnd('endplate'), beamEnd('endplate', { extTop: 90, extBottom: 90, rows: 6, cstSides: 2 }), beamEnd('endplate', { fJoint: 1, fBevel: 45, fRoot: 6, fBack: 1, cstSides: 1, cstClip: 25 }, { flip: 1 }),
    beamEnd('endplate', { haunchD: 250, rows: 6, extBottom: 250 }), beamEnd('endplate', {}, { turn: 90, beam: 'W10x26' }), beamEnd('endplate', {}, { skew: 20 }), beamEnd('endplate', {}, { rise: 600 }), beamEnd('endplate', { ...EN, forceV: 90, forceN: 10 }),
    beamEnd('sheartab'), beamEnd('sheartab', { flip: 1, slot: 32 }, { flip: 1 }), beamEnd('sheartab', { out: 1, baseH: 300 }, { turn: 90 }), beamEnd('sheartab', {}, { skew: 35 }), beamEnd('sheartab', { plumb: 1, eh: 110, width: 150 }, { rise: 693 }),
    beamEnd('sheartab', { ...EN, forceV: 80 }), beamEnd('sheartab', {}, { beam: 'C10x20' }), beamEnd('sheartab', { pad: 10 }),
    beamEnd('clipangle'), beamEnd('clipangle', { sides: 1, webWeld: 1, slotCol: 32 }), beamEnd('clipangle', { seat: 1, seatRows: 2, seatStiff: 1 }), beamEnd('clipangle', { angle: 'L5x3x3/8', legs: 1 }, { turn: 90, beam: 'W10x26' }),
    beamEnd('clipangle', { webWeld: 1 }, { cut: { kind: 'skew', end: 'start', web: 5, flange: 0, back: 0 } }),
    beamEnd('moment'), beamEnd('moment', { fpJoint: 1, fpBevel: 45, fpRoot: 6, fpBack: 1, weld: 6 }, { turn: 90 }), beamEnd('moment', { fpJoint: 2, fpBevel: 45, fpDepth: 12, fpThroat: 9, eh: 110, width: 150 }, { rise: 693 }), beamEnd('moment', { fpWeld: 8, weld: 6 }, { flip: 1 }),
    beamEnd('endplate', {}, { col: 'HSS8x8x3/8' }), beamEnd('sheartab', { tp: 0.5, rows: 9 }),
  ],
  'girders, bases and splices': [
    girderEnd('sheartab'), girderEnd('sheartab', { girder: 1 }), girderEnd('sheartab', { full: 1, neckR: 12 }), girderEnd('sheartab', {}, { low: 80 }), girderEnd('clipangle'), girderEnd('clipangle', {}, { both: 1 }), girderEnd('clipangle', { webWeld: 1, sides: 1 }),
    base(), base({ stiffeners: 4, lugD: 80, washers: 1, grout: 25 }), base({ fJoint: 2, fBevel: 45, fDepth: 8, fThroat: 6 }), base({}, 'HSS8x8x3/8'), base({ stiffeners: 2 }, 'C10x20'), base({ ...EN, anchorFuk: 400, concrete: 'C25/30', forceN: 200, forceNc: 1 }), base({}, 'HSS6.000x0.250'),
    splice(), splice({ webCols: 1, flangeRows: 4 }, { column: 1 }), splice({}, { a: 'W14x68', b: 'W14x82' }), splice({}, { a: 'W14x68', b: 'HSS8x8x3/8' }),
  ],
  'braces, corners and purlins': [
    gusset('L4x4x3/8'), gusset('L4x4x3/8', { bolts: 2, braceGauge: 50 }, { beam: 1 }), gusset('PL12x100'), gusset('HSS4x4x1/4', {}, { plate: 1 }), gusset('HSS6x6x1/4', { tube: 1, bolts: 3, tubeCols: 3, boltD: 16, hole: 18, tubeWeld: 6, tubeSide: 1 }), gusset('HSS5.000x0.250', { lap: 250 }, { beam: 1 }),
    gusset('L4x4x3/8', { ...EN, forceN: 60 }, { turn: 90 }), gusset('W8x31'),
    mitre(), mitre({ plates: 0 }), mitre({ plates: 0 }, 90, true), mitre({ stiffs: 1, extOuter: 80, outRow: 1, mGap: 3 }), mitre({}, 120),
    purlin('HSS6x4x1/4'), purlin('C8x11.5', { slotPu: 24 }), purlin('HSS6x4x1/4', { walls: 0, side: 1, cols: 1 }),
  ],
};

/** The models: { name: { make: () => Model, big? } }. big: only its steel, marks, files and IDs, no drawings. L: the app's modules, dirs: where the repo's files are. */
export function goldenModels(L, dirs) {
  const find = (rel) => dirs.map((d) => path.join(d, rel)).find((f) => fs.existsSync(f));
  const file = (rel, more = {}) => ({ ...more, make: () => { const f = find(rel); if (!f) return null; const m = new L.Model(); m.load(fs.readFileSync(f, 'utf8')); return m; } });
  const joints = (name) => ({ made: true, make: () => {
    const m = new L.Model(L.starterState(name)); m.state.uid = UID;
    m.change('make', (tx) => JOINTS[name].forEach((fn, i) => fn(tx, (x, y, z) => [x + 20000 * (i % 4), y + 15000 * Math.floor(i / 4), z], L)));
    return m;
  } });
  return {
    'sample': { make: () => { const m = L.sampleModel('Sample'); m.state.uid = UID; return m; } },
    'fixture erection': file('fixtures/showcase/detailcraft-erection.detailcraft.json'),
    'fixture erection-tower': file('fixtures/showcase/detailcraft-erection-tower.detailcraft.json'),
    'fixture frame-live-load': file('fixtures/showcase/detailcraft-frame-live-load.detailcraft.json'),
    'fixture arena-roof': file('fixtures/showcase/detailcraft-arena-roof.detailcraft.json', { big: true }),
    'fixture site-three-frames': file('fixtures/showcase/detailcraft-site-three-frames.detailcraft.json', { big: true }),
    'example beam-properties': file('examples/detail-beam-properties/sample-frame.detailcraft'),
    'example bill-of-materials': file('examples/detail-bill-of-materials/sample-frame.detailcraft'),
    ...Object.fromEntries(Object.keys(JOINTS).map((k) => [k, joints(k)])),
  };
}
