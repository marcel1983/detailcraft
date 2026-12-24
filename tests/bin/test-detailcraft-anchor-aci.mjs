#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
// Anchors in concrete (app/anchor): both editions of ACI 318 chapter 17 against worked examples of AISC Design Guide 1, 3rd ed. (inches and kips) and by hand.
// The code's SI equations are rounded on their own: 3.7 for 9 and 13 for 160 give 1 to 2 % less than the inch ones, so those are compared to 2.5 %.
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const APP = path.join(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), 'public_html/assets/apps/detailcraft/dev'), load = (f) => import(pathToFileURL(path.join(APP, f)).href);
const { rowMaker, summary, editionOf, eqText } = await load('aisc/strength.js');
const { anchorRows, sizeRows, ready } = await load('anchor/group.js');
const { factors, threadArea, nutArea, washerArea, futaOf } = await load('anchor/code.js');
const { unionArea, apart, runs } = await load('anchor/area.js');
const { breakoutN, pullout, blowouts } = await load('anchor/tension.js');
const { edgeBreak, steelV, edgeRows } = await load('anchor/shear.js');
const { lugRows } = await load('anchor/lug.js');

let fails = 0, n = 0; const ok = (c, m) => { n++; if (!c) { fails++; console.log('FAIL', m); } }, near = (a, b, tol, m) => ok(Math.abs(a - b) <= tol * Math.abs(b), m + ': ' + a + ' for ' + b);
const IN = 25.4, KIP = 4448.2216, PSI = 0.00689476, INF = { xp: Infinity, xm: Infinity, yp: Infinity, ym: Infinity };
const base = (d, hef, fc, o = {}) => ({ ed: '19', kind: 'headed', d: d * IN, hef: hef * IN, Ase: threadArea(d * IN).A, Abrg: nutArea(d * IN), fya: 36 * 6.894757, fu: 58 * 6.894757, ductile: true, fc: fc * PSI, lambda: 1, cracked: true, edges: INF, ha: Infinity, cover: 50, grout: false, rods: [], ...o });
const four = (sx, sy, N = 0, V = [0, 0]) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => ({ x: a * sx * IN / 2, y: b * sy * IN / 2, N, v: V }));

// sizes: Tables 4-1 and 4-2
near(threadArea(0.75 * IN).A / IN ** 2, 0.334, 0.003, 'Ase of 3/4 in.'); near(threadArea(1.5 * IN).A / IN ** 2, 1.41, 0.004, 'Ase of 1 1/2 in.'); near(threadArea(20).A, 245, 0.003, 'Ase of M20'); near(nutArea(0.875 * IN) / IN ** 2, 1.19, 0.01, 'Abrg of 7/8 in.');
ok(threadArea(21) === null, 'a thread no table has'); ok(washerArea(25.4, 100, 10) < 100 * 100, 'a thin washer counts as far as it is thick'); near(futaOf(900, 400), 760, 1e-9, 'futa not over 1.9 fya'); near(futaOf(1000, 900), 860, 1e-9, 'futa not over 860');

{ // Example 4.7-3: four 7/8 in. rods 4 x 4 in., hef 15 in., 4000 psi, no edges
  const q = ready(base(0.875, 15, 4000, { rods: four(4, 4, 70 * KIP / 4) })), s = breakoutN(q, [0, 1, 2, 3]);
  near(s.inputs.find((i) => i[0] === 'A_{Nc}')[1] / IN ** 2, 2401, 0.002, '4.7-3 ANc'); near(pullout(q).phi * pullout(q).Rn / KIP, 26.7, 0.01, '4.7-3 pullout');
  const h = pullout(ready(base(0.875, 15, 4000, { kind: 'hook', eh: 3.5 * IN }))); near(h.phi * h.Rn / KIP, 5.8 * 0.875 / 0.75 * 1.0, 0.25, 'a hook holds a fraction of a head'); ok(pullout(ready(base(0.875, 15, 4000, { kind: 'hook', eh: 2 * IN }))).why === 'aci-hook', 'a hook too short is refused');
}
{ // 4.7-4: 3/4 in. rods 12 in. from the edge
  const q = ready(base(0.75, 12, 4000, { edges: { ...INF, xp: 12 * IN + 2 * IN }, rods: four(4, 4, 0, [1, 0]) })), s = edgeBreak(q, [1, 2], 'xp');
  near(s.inputs.find((i) => i[0] === 'A_{Vco}')[1] / IN ** 2, 648, 0.002, '4.7-4 AVco'); near(s.inputs.find((i) => i[0] === 'A_{Vc}')[1] / IN ** 2, 720, 0.002, '4.7-4 AVc'); near(s.inputs.find((i) => i[0] === 'V_b')[1] / KIP, 23.7, 0.025, '4.7-4 Vb'); near(s.phi * s.Rn / KIP, 18.4, 0.025, '4.7-4 breakout');
}
{ // 4.7-5: a lug in a 30 in. wall
  const q = ready(base(0.75, 12, 4000, { edges: { ...INF, xp: 15 * IN, xm: 15 * IN }, rods: four(8.5, 8.5).map((r) => ({ ...r, N: r.x > 0 ? 3.205 * KIP : 0 })) })), s = breakoutN(q, [1, 2]);
  near(s.inputs.find((i) => i[0] === 'N_b')[1] / KIP, 63.6, 0.01, '4.7-5 Nb'); near(s.Rn / KIP, 55.1, 0.012, '4.7-5 Ncbg'); near(s.phi * s.Rn / KIP, 38.6, 0.012, '4.7-5 φNcbg');
  const R = rowMaker('LRFD'), out = lugRows(R, { ed: '19', V: 25 * KIP, dir: [1, 0], w: 8 * IN, t: IN, deep: 4 * IN, grout: 2 * IN, fy: 50 * 6.894757, fu: 65 * 6.894757, weld: 5 / 16 * IN, fexx: 70 * 6.894757, tp: 1.25 * IN, fyp: 345, fc: 4000 * PSI, lambda: 1, cracked: true, edges: { ...INF, xp: 15 * IN, xm: 15 * IN }, ha: Infinity, hef: 12 * IN, csl: 4.25 * IN, anchors: 4, pulled: true, P: 0, pull: 0, Abp: 225 * IN * IN, lever: 11.7 * IN }), row = (id) => R.rows.find((r) => r.id === id);
  near(row('lugBear').available / KIP, 70.9, 0.01, '4.7-5 bearing'); near(row('lugBreak').available / KIP, 26.1, 0.025, '4.7-5 breakout of the lug'); near(out.M / KIP / IN, 75, 1e-3, '4.7-5 moment'); near(row('lugBend').ratio, 0.833, 0.004, '4.7-5 bending'); ok(row('lugFar').status === 'ok' && row('lugDeep').status === 'ok', '4.7-5 the depth of the rods against the lug');
}
{ // 4.7-7: eight 1 1/2 in. rods, 24 in. deep, 5000 psi
  const q = ready(base(1.5, 24, 5000, { rods: four(4, 4, 1) })), s = breakoutN(q, [0]); near(s.inputs.find((i) => i[0] === 'N_b')[1] / KIP, 226, 0.01, '4.7-7 Nb'); near(pullout(q).phi * pullout(q).Rn / KIP, 87.5, 0.01, '4.7-7 pullout');
  const v = steelV({ ...q, grout: true }); near(v.phi * v.Rn / KIP, 25.5, 0.01, '4.7-7 steel in shear over grout');
}
{ // 4.7-15: a 20 in. pier: four edges near, a shorter depth stands in
  const q = ready(base(1, 24, 4000, { edges: { xp: 10 * IN, xm: 10 * IN, yp: 10 * IN, ym: 10 * IN }, rods: [[-6, -6], [6, -6], [6, 6], [-6, 6]].map(([x, y]) => ({ x: x * IN, y: y * IN, N: 1000, v: [0, 0] })) })), s = breakoutN(q, [0, 1, 2, 3]);
  near(s.inputs.find((i) => i[0] === 'A_{Nc}')[1] / IN ** 2, 400, 1e-6, '4.7-15 the whole pier'); near(s.box.h / IN, Math.max(4 / 1.5, 12 / 3), 1e-6, '4.7-15 hef′ by the spacing');
}
{ // side face blowout by hand: one 1 in. rod 4 in. from an edge, 20 in. deep, and two of them 10 in. apart
  const q = ready(base(1, 20, 4000, { edges: { ...INF, xp: 4 * IN }, rods: [{ x: 0, y: 0, N: 1000, v: [0, 0] }, { x: 0, y: 10 * IN, N: 1000, v: [0, 0] }] })), b = blowouts(q, [0, 1]), one = 160 * 4 * Math.sqrt(nutArea(25.4) / IN ** 2) * Math.sqrt(4000) / 1000;
  near(b[0].s.Rn / KIP, one, 0.025, 'blowout of one'); near(b[1].s.Rn / KIP, one * (1 + 10 / 24), 0.025, 'blowout of two'); ok(!blowouts(ready(base(1, 9, 4000, { edges: { ...INF, xp: 4 * IN }, rods: q.rods })), [0, 1]).length, 'none when the rod is not deep');
}
// the areas
near(unionArea([{ x: 0, y: 0 }, { x: 100, y: 0 }], 150, INF).area, 400 * 300, 1e-9, 'two squares together'); near(unionArea([{ x: 0, y: 0 }], 150, { ...INF, xp: 50, ym: 20 }).area, 200 * 170, 1e-9, 'cut by two edges'); ok(apart([{ x: 0, y: 0 }, { x: 299, y: 0 }, { x: 900, y: 0 }], 300).length === 2, 'two groups'); near(runs([0, 100], 60, -30, 1000), 190, 1e-9, 'runs');
// the two editions
const F = (ed, o) => { const f = factors(ed, o); return +(f.phi * f.psi).toFixed(4); };
ok(F('19', { mode: 'breakN' }) === 0.7 && F('19', { mode: 'breakN', supN: true }) === 0.75 && F('25', { mode: 'breakN' }) === 0.6175 && F('25', { mode: 'breakN', supN: true, redundant: true }) === 0.75, 'φ of breakout'); ok(F('19', { mode: 'pry' }) === 0.7 && F('25', { mode: 'breakV' }) === 0.7125 && F('19', { mode: 'bar' }) === 0.75 && F('25', { mode: 'bar' }) === 0.9, 'φ in shear and of bars'); ok(F('19', { mode: 'breakN', post: true, cat: 3 }) === 0.45 && F('25', { mode: 'breakN', post: true, cat: 3 }) === 0.39, 'φ of post-installed, category 3');
ok(editionOf('ACI 318-25 17.6.2.1a') === 'ACI 318-25' && editionOf('ACI 318 17.6.2.1a') === 'ACI 318-19' && eqText('ACI 318-25 17.6.2.1a') === 'Sec. 17.6.2.1a', 'the documents’ names');
{ // the same group in both: interaction, and nothing left out in silence
  const inp = base(1, 12, 4000, { ha: 24 * IN, edges: { xp: 14 * IN, xm: 14 * IN, yp: 14 * IN, ym: 14 * IN }, rods: four(12, 12, 8 * KIP, [2 * KIP, 0]) }), run = (o) => { const R = rowMaker('LRFD'); sizeRows(R, { ...inp, ...o }); anchorRows(R, { ...inp, ...o }); return R.rows; };
  const a = run({}), b = run({ ed: '25' }), get = (l, id) => l.find((r) => r.id === id); for (const id of ['aciSteelN', 'aciBreakN', 'aciPull', 'aciBlow', 'aciSteelV', 'aciBreakV', 'aciPry', 'aciBoth', 'aciSpace', 'aciEdge', 'aciDepth']) ok(id === 'aciBlow' || (get(a, id) && get(b, id)), id + ' is there in both');
  near(get(b, 'aciBreakN').available / get(a, 'aciBreakN').available, 0.6175 / 0.7, 1e-6, 'the factors are all that changes'); ok(get(b, 'aciBothS') && !get(a, 'aciBothS'), '318-25 looks at steel and concrete apart');
  const s = run({ seis: { N: null, V: null } }); ok(get(s, 'aciSeisN').status === 'not-checked' && get(s, 'aciSeisV').status === 'not-checked', 'an earthquake with no way chosen is not checked'); near(get(s, 'aciBreakN').available / get(a, 'aciBreakN').available, 0.75, 1e-6, 'three quarters under earthquake'); ok(get(run({ seis: { N: 'a', V: 'b' } }), 'aciStretch').status === 'not-checked', 'stretch length to be said');
  const p = run({ kind: 'post', post: {} }); ok(summary(p).status !== 'ok' && get(p, 'aciReport').why === 'aci-report' && !get(p, 'aciSteelN'), 'a post-installed anchor without its report has no strength');
  const q = ready({ ...inp, rods: inp.rods.map((r) => ({ ...r, v: [1000, 1000] })) }), e = edgeRows(q); ok(e.length === 4 && e.every((x) => x.ratio > 0), 'every edge is looked at'); ok(e.find((x) => x.edge === 'xp').both && !e.find((x) => x.edge === 'xm').both, 'towards and along the same edge');
}
{ // the anchor with the most, wherever it stands in the list: the first one too
  const r = (N, V) => four(12, 12).map((p, i) => ({ ...p, N: N[i], v: [V[i], 0] })), at = (N, V) => { const R = rowMaker('LRFD'); anchorRows(R, base(1, 12, 4000, { rods: r(N, V) })); return Object.fromEntries(R.rows.map((q) => [q.id, q.required])); }, a = at([9000, 8000, 100, 50], [5000, 4000, 300, 20]), b = at([50, 100, 8000, 9000], [20, 300, 4000, 5000]);
  ok(a.aciSteelN === 9000 && a.aciPull === 9000 && a.aciSteelV === 5000, 'the first anchor has the most: ' + [a.aciSteelN, a.aciPull, a.aciSteelV]); ok(b.aciSteelN === 9000 && b.aciSteelV === 5000, 'or the last');
}
{ // 0.66 of 17.7.2.2.2: the row farthest from the edge, 65 mm between anchors, no corner within 1.5 hef; 318-25 has ψa in its nominal strengths and in the lug's breakout
  const at = (o, rods = four(8, 8, 0, [1000, 0]), idx = [0, 3]) => { const g = (stiff) => edgeBreak(ready(base(0.5, 5, 4000, { kind: 'stud', stiff, edges: { ...INF, xp: 12 * IN }, rods, ...o })), idx, 'xp').inputs.find((i) => i[0] === 'V_b')[1]; return g(true) / g(false); };
  near(at({}), 1.1, 1e-9, 'the far row, far from corners'); near(at({}, undefined, [1, 2]), 1, 1e-9, 'not the near row'); near(at({ edges: { ...INF, xp: 12 * IN, yp: 11 * IN } }), 1, 1e-9, 'not near a corner'); near(at({}, four(8, 2, 0, [1000, 0])), 1, 1e-9, 'nor with anchors nearer than 65 mm');
  const q = (ed) => ready(base(1, 20, 4000, { ed, edges: { ...INF, xp: 4 * IN }, rods: four(4, 4, 1000) })), all = (ed) => [breakoutN(q(ed), [0, 1, 2, 3]).nominal, pullout(q(ed)).nominal, blowouts(q(ed), [1])[0].s.nominal], [a, b] = [all('19'), all('25')]; a.forEach((v, i) => near(b[i], 0.95 * v, 1e-9, 'ψa is in the nominal strength ' + i));
  const lug = (ed, o = {}) => { const R = rowMaker('LRFD'); lugRows(R, { ed, V: 100000, dir: [1, 0], w: 200, t: 25, deep: 90, grout: 40, fy: 345, fu: 450, weld: 8, fexx: 483, tp: 40, fyp: 345, fc: 28, lambda: 1, cracked: true, edges: { ...INF, xp: 300 }, ha: 600, hef: 400, csl: 100, anchors: 4, pulled: false, P: 0, pull: 0, ...o }); return R.rows.find((r) => r.id === 'lugBreak').available; };
  near(lug('25') / lug('19'), 0.95, 1e-9, 'and in the lug’s breakout'); near(lug('25', { supV: true }), lug('19'), 1e-9, 'not with supplementary reinforcement'); near(lug('19', { deep: 190 }), lug('19'), 1e-9, 'a lug deeper than what presses gains no area');
}
console.log(fails ? fails + ' of ' + n + ' failed' : 'test-detailcraft-anchor-aci: ' + n + ' checks ok'); process.exit(fails ? 1 : 0);
