#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0
 * test-detailcraft-anchor-embed.mjs — a plate cast into concrete with headed studs, holding a beam by a shear tab or by a weld (conn-embed.js): what it is made of,
 * wherever it lies, its file, its lists, drawings and other files, and its strength (anchor/embed.js).
 * Run: node bin/test-detailcraft-anchor-embed.mjs. Exit 0 = pass.
 */
import { connKit } from '../lib/conn-kit.mjs';
const K = await connKit('anchor-embed'), { L, ok, same, near, model, problems, everywhere, kept, ifc, sheets } = K;

const one = (params = {}, profile = 'W12X26', more = {}) => (tx) => { const beam = tx.addMember({ type: 'beam', profile, start: [0, 0, 3000], end: [4000, 0, 3000] }); return tx.addConnection({ type: 'embed', beam, end: 'start', params, ...more }); };
for (const [what, params, profile] of [['tab', {}], ['flipped tab', { flip: 1, emUp: 30, emOff: -10 }], ['welded', { emJoin: 1, emL: 400 }], ['welded tube', { emJoin: 1, emL: 260, emW: 260 }, 'HSS6X6X3/8'], ['channel', {}, 'C10X15.3']]) {
  const { m } = everywhere(what, one(params, profile)), b = L.build(m.state); kept(m, what, 16);
  same(problems(b), [], what + ': nothing wrong'); same([...b.studs.values()].map((q) => q.at.length), [4], what + ': four studs');
  const pl = b.byId.get(m.state.connections[0].id + '.embed'), f = pl.frame; same(pl.holes.length, 4, what + ': holes for the forms');
  near(f.v[0], -1, 1e-9, what + ': the studs go into the concrete'); ok(b.parts.filter((p) => p.attachTo === pl.id).length === (params.emJoin ? 0 : 1), what + ': the tab is of the plate’s assembly');
}
{   // from the ends that nothing holds; the ones a column holds are not offered
  const { m } = model((tx) => { const a = tx.addMember({ type: 'beam', profile: 'W12X26', start: [0, 0, 3000], end: [4000, 0, 3000] }); tx.addMember({ type: 'column', profile: 'W10X49', start: [4000, 0, 0], end: [4000, 0, 4000] }); return a; }), free = L.kindOfType('embed').free(m.state, null);
  same(free.map((j) => [j.beam, j.end]), [['m1', 'start']], 'offered at the free end alone'); m.change('a', (tx) => tx.addConnection(free[0])); same(L.kindOfType('embed').free(m.state, null), [], 'and once');
}
for (const [what, params, word] of [['a sloped one', { start: [0, 0, 3200] }, /slopes/], ['a stud there is not', { emD: 14 }, /no headed stud/], ['studs off the plate', { emGage: 210 }, /not on the plate/], ['a small plate', { emL: 200 }, /does not fit/], ['a face too far', { emOff: -40 }, /too far/], ['heads that meet', { emGage: 30 }, /do not fit/]]) {
  const { m } = model((tx) => { const { start = [0, 0, 3000], ...rest } = params, beam = tx.addMember({ type: 'beam', profile: 'W12X26', start, end: [4000, 0, 3000] }); tx.addConnection({ type: 'embed', beam, end: 'start', params: rest }); });
  ok(problems(L.build(m.state)).some((p) => word.test(p)), what + ' is told', problems(L.build(m.state)).join(' '));
}
{   // in the lists and in the files
  const { m } = model((tx) => { one()(tx); one({ emJoin: 1, emL: 420 })(tx); }), b = L.build(m.state), k = K.marks(b), [t, r] = await ifc(m, 'an embedded plate');
  ok((t.match(/STUDSHEARCONNECTOR/g) || []).length === 8, 'its studs are in the IFC'); ok(k.assemblies.filter((a) => a.studs === 4).length === 2, 'two shipping pieces with four studs each', JSON.stringify(k.assemblies)); sheets(m, 'an embedded plate');
}

// ---- strength
const { checkCases } = await K.load('aisc/check.js'), { spread } = await K.load('anchor/embed.js'), { proposeAnchors } = await K.load('anchor/propose.js');
const four = [[-60, -100], [60, -100], [-60, 100], [60, 100]], F0 = { N: 0, Vx: 0, Vy: 0, Mx: 0, My: 0, T: 0 }, out = { x0: -5, x1: 5, y0: -113, y1: 113 };
near(spread({ pts: four, F: { ...F0, N: 40000 }, ...out })[0].N, 10000, 1e-6, 'a plain pull is shared alike');
{ const s = spread({ pts: four, F: { ...F0, Mx: 4.86e6 }, ...out }); near(s[2].N, 4.86e6 * 213 / (2 * (13 ** 2 + 213 ** 2)), 1, 'a moment turns the plate about the lower edge of the tab'); ok(s[0].N < s[2].N / 10, 'the lower studs have little'); near(spread({ pts: four, F: { ...F0, Mx: -4.86e6 }, ...out })[0].N, s[2].N, 1e-6, 'and the other way round'); }
{ const s = spread({ pts: four, F: { ...F0, N: 100000, Mx: 2e6 }, ...out }); near(s[2].N, 25000 + 2e6 / 400, 1e-6, 'all pulled: as on a stiff plate'); near(s.reduce((q, r) => q + r.N, 0), 100000, 1e-6, 'and they add up'); }
{ const s = spread({ pts: four, F: { ...F0, Vy: -8000, T: 1e6 }, ...out }); near(s.reduce((q, r) => q + r.v[1], 0), -8000, 1e-6, 'the shear adds up'); near(s.reduce((q, r, i) => q + four[i][1] * r.v[0] - four[i][0] * r.v[1], 0), 1e6, 1e-3, 'and holds the turning'); }
same(spread({ pts: [[-60, 0], [60, 0]], F: { ...F0, Mx: 1e6 }, x0: -5, x1: 5, y0: 20, y1: 100 }), null, 'no stud on the side that is pulled: no answer');
const anc = { from: 'typed', fc: 28, ha: 300, edges: { yp: 400 } }, run = (params, F, a = anc, o = {}) => { const { m } = model(one(params, 'W12X26', { design: { ...(a ? { anc: a } : {}), ...o, cases: [{ name: 'a', ...F }] } })), c = m.state.connections[0]; return { m, c, r: checkCases(m.state, c, L.build(m.state), c.design.cases) }; };
const row = (r, id) => r.rows.find((q) => q.id === id);
{ const { r } = run({}, { V: 60 }); same(r.summary.status, 'ok', 'an ordinary beam holds', JSON.stringify(r.rows.filter((q) => q.status !== 'ok'))); ok(row(r, 'boltShear') && row(r, 'plateBending') && row(r, 'aciBreakN') && row(r, 'aciPry') && row(r, 'aciBoth'), 'the tab, the plate and the studs have their rows');
  near(row(r, 'aciSteelV').Rn, Math.PI / 4 * 361 * 448, 1, 'a stud is sheared at its full steel'); near(r.anchor.rods[2].N, 11366, 5, 'the pull of the upper studs, by hand'); }
{ const { r } = run({}, { V: 60 }, { ...anc, edges: { ym: 200 } }); ok(row(r, 'aciBreakV')?.ratio > 0.3, 'pushed down towards an edge below, the concrete can break there', row(r, 'aciBreakV')?.ratio); }
{ const { r } = run({}, { V: 60 }, null); same([row(r, 'anchorConcrete').status, r.summary.status], ['not-checked', 'not-checked'], 'without the concrete the studs are not checked'); }
{ const { r } = run({}, { V: 60 }, { from: 'typed', fc: 28 }); same(row(r, 'anchorConcrete').why, 'aci-depth', 'nor without its thickness'); }
{ const { r } = run({}, { V: 60 }, anc, { method: 'ASD' }); same(row(r, 'anchorConcrete').why, 'aci-asd', 'nor in ASD'); }
{ const { r } = run({ emJoin: 1, emL: 420 }, { V: 20, N: -30, M: 5 }); same(row(r, 'concreteBearing').why, 'embed-push', 'pushed into the concrete: said'); ok(row(r, 'weld').ratio > 0, 'the weld of the member has its row'); }
{ const { m, c, r } = run({ emT: 10 }, { V: 220 }, { ...anc, ha: 400 }); ok(r.summary.status === 'fail', 'too much'); const p = proposeAnchors(m.state, c); ok(p.ok && Object.keys(p.params).length > 0, 'sizes are proposed', JSON.stringify([p.params, p.left.map((q) => q.id)]));
  m.change('p', (tx) => tx.updateConnection(c.id, p.params)); const c2 = m.state.connections[0], b2 = L.build(m.state), r2 = checkCases(m.state, c2, b2, c2.design.cases); same(r2.rows.filter((q) => q.status === 'fail' && /^aci|plateB/.test(q.id)), [], 'and they hold'); same(problems(b2), [], 'and can be made'); m.undo(); same(m.state.connections[0].params.emT, 10, 'one step back'); }
{ const { r } = run({ emJoin: 1, emL: 460, emW: 200, emPitch: 360, emGage: 120, emD: 12.7, emLen: 250, emT: 32 }, { V: -80, H: 54, M: -20 }, { ed: '25', from: 'typed', fc: 50, ha: 600, edges: {} }), most = Math.max(...r.anchor.rods.map((q) => q.N)); near(row(r, 'aciSteelN').required, most, 1, 'the stud with the most is the one checked'); near(row(r, 'aciBothS').ratio, 1.131, 0.002, 'pull and shear of its steel, by hand'); same(r.summary.status, 'fail', 'and it does not pass'); }
{ const { r } = run({}, { V: -60, H: 25 }); near(row(r, 'aciSteelV').required, Math.max(...r.anchor.rods.map((q) => Math.hypot(...q.v))), 1, 'the most shear too'); }
{ const e = { ed: '25', from: 'typed', fc: 28, ha: 300, edges: { ym: 400, xp: 150 } }, Vb = (emD, a = e) => row(run({ emD, emLen: 150 }, { V: 26 }, a).r, 'aciBreakV').inputs.find((i) => i[0] === 'V_b')[1], q = Math.sqrt(28), k = (c, d, h, c1) => Math.min(c * (Math.min(h, 8 * d) / d) ** 0.2 * Math.sqrt(d), 3.7) * q * c1 ** 1.5;
  const r = run({ emD: 12.7, emLen: 150 }, { V: 26 }, e).r, c1 = row(r, 'aciBreakV').inputs.find((i) => i[0] === 'c_{a1}')[1]; near(Vb(12.7), k(0.6, r.anchor.a.d, r.anchor.a.hef, c1), 1, 'by a corner 0.60, not 0.66'); ok(r.assume.some(([w]) => w === 'embed-coef'), 'and it is said');
  near(Vb(19, { ...e, edges: { ym: 200, xp: 150 } }), 3.7 * q * 1000, 1, 'with 19 mm studs 3.7 governs either way'); ok(!run({}, { V: 26 }, { from: 'typed', fc: 28, ha: 300 }).r.assume.some(([w]) => w === 'embed-coef'), 'with no edge there is nothing to say'); }
K.done();
