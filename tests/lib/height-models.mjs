/* SPDX-License-Identifier: Apache-2.0 */
/**
 * height-models.mjs — made-up beams whose holes are easy to lay out wrong from a mixed row of heights (the words 'one' and 'names' of sheet-says.js).
 *
 *   heightModels(load) → { <name>: Model }     load(file) imports one of the app's modules
 *   web(tx, id, X, down, o)                    holes in the web of a beam that lies level: X from its start, down from its top flange, mm
 */
export async function heightModels(load) {
  const { Model, starterState } = await load('model.js'), { getProfile } = await load('profiles.js'), { rotationFor } = await load('plate.js'), out = {};
  const model = (name, fn) => { const m = new Model(starterState(name)); m.change('made', fn); out[name] = m; return m; };
  const beam = (tx, a, b, profile, o = {}) => tx.addMember({ type: 'beam', profile, start: a, end: b, position: 'top', ...o }), column = (tx, x, y, profile = 'W14x68', o = {}) => tx.addMember({ type: 'column', profile, start: [x, y, 0], end: [x, y, 6000], ...o });
  const join = (tx, type, b, end, column, params = {}) => tx.addConnection({ type, beam: b, end, column, params });
  const web = (tx, id, X, down, { d = 22, half, wall } = {}) => { for (const x of X) for (const v of down) tx.addHole(id, { face: 'web', x, y: half - v, d, ...(wall ? { wall } : {}) }); };
  const halfOf = (name) => { const p = getProfile(name); return p.depth / 2; };
  const flange = (tx, id, face, X, gauge, d = 18) => { for (const x of X) for (const s of [-1, 1]) tx.addHole(id, { face, x, y: s * gauge / 2, d }); };

  // the figures of the design by hand: 3 holes 75 apart, the first 75 below the top at the left; at the right 100 below it
  model('two ends', (tx) => { const h = halfOf('W16x36'), b = beam(tx, [0, 0, 4000], [5000, 0, 4000], 'W16x36'); web(tx, b, [60], [75, 150, 225], { half: h }); web(tx, b, [4940], [100, 175, 250], { half: h }); });
  model('copes', (tx) => {   // a beam between girders at the same level, coped at both, one deeper; holes for the angles, and holes in the girders
    const g = [0, 6000].map((x, i) => beam(tx, [x, -3000, 4000], [x, 3000, 4000], i ? 'W24x68' : 'W21x50')), b = [[-1500, 'W14x22'], [0, 'W16x31'], [1500, 'W14x22']].map(([y, p]) => beam(tx, [0, y, 4000], [6000, y, 4000], p));
    for (const q of b) { join(tx, 'clipangle', q, 'start', g[0]); join(tx, 'clipangle', q, 'end', g[1]); }
  });
  model('tabs', (tx) => {   // a girder with tabs on both sides at one place, and a beam that is lower at another
    const g = beam(tx, [-3000, 0, 4000], [4000, 0, 4000], 'W21x50'), c = [-3000, 4000].map((x) => column(tx, x, 0)); join(tx, 'sheartab', g, 'start', c[0]); join(tx, 'endplate', g, 'end', c[1]);
    for (const [x, y, p, low] of [[-700, 4000, 'W12x22', 75], [-700, -4000, 'W12x22', 0], [1500, 4000, 'W14x22', 0]]) join(tx, 'sheartab', beam(tx, [x, 0, 4000 - low], [x, y, 4000 - low], p), 'start', g);
  });
  model('sloped', (tx) => { const c = [0, 5000].map((x) => column(tx, x, 0)), b = beam(tx, [0, 0, 3500], [5000, 0, 4600], 'W16x36'); for (const end of ['start', 'end']) tx.addCut(b, { kind: 'plumb', end, back: 0 }); join(tx, 'sheartab', b, 'start', c[0]); join(tx, 'clipangle', b, 'end', c[1]); });
  model('skewed', (tx) => { const h = halfOf('W18x50'), g = [0, 6000].map((x) => beam(tx, [x, -3000, 4000], [x, 3000, 4000], 'W24x68')), b = beam(tx, [0, -1500, 4000], [6000, 1000, 4000], 'W18x50'); join(tx, 'sheartab', b, 'start', g[0]); join(tx, 'sheartab', b, 'end', g[1]); web(tx, b, [2500, 2600], [120, 240], { half: h }); });
  model('skewed tabs', (tx) => {   // tabs at 45, 30 and 10 degrees on a girder, on both sides of its web, one lower
    const g = beam(tx, [-4000, 0, 4000], [4000, 0, 4000], 'W24x68'); for (const [x, deg, side, low] of [[-2000, 45, 1, 75], [0, 30, -1, 50], [1500, 10, 1, 75], [1500, -10, -1, 75]]) { const a = deg * Math.PI / 180; join(tx, 'sheartab', beam(tx, [x, 0, 4000 - low], [x + 4000 * Math.sin(a), side * 4000 * Math.cos(a), 4000 - low], 'W14x22'), 'start', g, { eh: 110, width: 160 }); }
  });
  model('leaning ends', (tx) => { const c = [[0, 0], [5000, 1500]].map(([x, y]) => column(tx, x, y)), b = beam(tx, [0, 0, 3500], [5000, 1500, 4600], 'W16x36'); join(tx, 'endplate', b, 'start', c[0]); join(tx, 'endplate', b, 'end', c[1]); const d = beam(tx, [0, 0, 2000], [-4000, 0, 2700], 'W16x36'); join(tx, 'endplate', d, 'start', c[0]); });
  model('two flanges', (tx) => {   // holes of the top flange, of the bottom one, and of both, near each other
    const b = beam(tx, [0, 0, 4000], [3000, 0, 4000], 'W12x26'), put = (face, x, l) => { for (const y of l) tx.addHole(b, { face, x, y, d: 18 }); }; put('top', 500, [-60, 45]); put('bottom', 500, [-20, 50]); flange(tx, b, 'top', [1500], 90); flange(tx, b, 'bottom', [1500], 90); put('top', 2200, [-45, 45, 60]); put('bottom', 2200, [-45, 45]); put('bottom', 2900, [-50, 50]);
  });
  model('mirrored', (tx) => { for (const [y, s] of [[0, 1], [4000, -1]]) { const h = halfOf('C12x20.7'), b = beam(tx, s > 0 ? [0, y, 4000] : [4000, y, 4000], s > 0 ? [4000, y, 4000] : [0, y, 4000], 'C12x20.7'); web(tx, b, [50, 120], [60, 135, 210], { half: h }); web(tx, b, [3940], [85, 160], { half: h }); flange(tx, b, 'top', [1500, 2500], 0, 14); } });
  model('angle', (tx) => { const h = halfOf('L6x4x3/8'), b = beam(tx, [0, 0, 4000], [2500, 0, 4000], 'L6x4x3/8'); web(tx, b, [40, 115], [55], { half: h, d: 18 }); web(tx, b, [2400, 2460], [40, 100], { half: h, d: 18 }); });
  model('tube', (tx) => { const h = halfOf('HSS8x4x1/4'), b = beam(tx, [0, 0, 4000], [3000, 0, 4000], 'HSS8x4x1/4'); web(tx, b, [50], [50, 125], { half: h, d: 18 }); web(tx, b, [1500], [70, 130], { half: h, d: 18, wall: 1 }); web(tx, b, [2950], [80, 155], { half: h, d: 18 }); });
  model('many', (tx) => {   // a shallow beam with many places along it, near each other; flange holes of two gauges
    const h = halfOf('W12x26'), b = beam(tx, [0, 0, 4000], [9000, 0, 4000], 'W12x26'); web(tx, b, [50], [70, 145, 220], { half: h }); for (let k = 0; k < 7; k++) web(tx, b, [900 + 1100 * k, 970 + 1100 * k], k % 2 ? [90, 165] : [60, 120, 180], { half: h }); web(tx, b, [8950], [80, 155, 230], { half: h });
    flange(tx, b, 'top', [600, 700], 90); flange(tx, b, 'bottom', [4000, 4100], 100); });
  model('deep', (tx) => { const h = halfOf('W36x150'), b = beam(tx, [0, 0, 4000], [7000, 0, 4000], 'W36x150'); web(tx, b, [60, 135], [100, 175, 250, 325, 400, 475, 550, 625], { half: h, d: 24 }); web(tx, b, [6940], [150, 225, 300, 375, 450], { half: h, d: 24 }); web(tx, b, [3300], [450], { half: h, d: 150 });
    tx.addCut(b, { kind: 'cope', end: 'end', side: 'top', length: 180, depth: 60, r: 13 }); tx.addCut(b, { kind: 'cope', end: 'end', side: 'bottom', length: 120, depth: 45 }); });
  model('braced', (tx) => { const c = [0, 6000].map((x) => column(tx, x, 0)), b = beam(tx, [0, 0, 4000], [6000, 0, 4000], 'W18x50'); join(tx, 'endplate', b, 'start', c[0]); join(tx, 'endplate', b, 'end', c[1]);
    const r = tx.addMember({ type: 'brace', profile: 'L4x4x3/8', start: [0, 0, 500], end: [3000, 0, 4000], position: 'middle' }); try { tx.addConnection({ type: 'gusset', brace: r, end: 'end', support: b, params: {} }); } catch { /* the kind asks for something else: the beam stays */ } });
  return out;
}
