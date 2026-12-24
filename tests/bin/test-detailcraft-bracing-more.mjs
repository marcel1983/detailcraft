#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-bracing-more.mjs — the forces on the edges of a gusset at a base plate, with two braces in one corner, and with its bolts outside the column's flanges
 * (app/conn-bracing.js edgeForces, app/aisc/ufm.js): AISC Design Guide 29 worked numbers, equilibrium of the finished joint, and what the strength check says of them.
 *   node bin/test-detailcraft-bracing-more.mjs
 */
import { node } from './test-detailcraft-bracing.mjs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const APP = path.join(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), 'public_html/assets/apps/detailcraft/dev'), load = (f) => import(pathToFileURL(path.join(APP, f)).href);
const G = await load('geom.js'), { baseForces, cornerForces } = await load('aisc/ufm.js'), X = await load('aisc/check.js'), { build } = await load('build.js');
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL ' + m); } }, near = (a, b, e, m) => ok(Math.abs(a - b) <= e, m + ': ' + a + ' for ' + b);

// ---- Design Guide 29, Example 5.12.1: H 109, V 143 kips, e 6 in., ec 10.7, beta 18.375
{ const q = baseForces({ H: 109, V: 143, e: 6, ec: 10.7, beta: 18.375 }); near(q.Hc, 119, 0.5, 'to the column'); near(q.Hb, -9.86, 0.1, 'along the base plate'); ok(!baseForces({ H: 1, V: 1, e: 0, ec: 1, beta: 0 }).ok && !baseForces({ H: NaN, V: 1, e: 0, ec: 1, beta: 1 }).ok, 'bad numbers are refused'); }
// Example A.1: 225 kips at 59.3 degrees, ec 10.25 to the bolts, eb 7.85, beta 14.75: P cos / (eb + beta) for each inch
{ const c = Math.cos(59.3 * Math.PI / 180), q = cornerForces({ P: 225, theta: 59.3, eb: 7.85, ec: 10.25, alphaBar: 15.75, betaBar: 14.75, stiff: 'beam' }), u = 225 * c / 22.6; near(q.gussetColumn.normal, 10.25 * u, 0.01, 'level force at the bolts'); near(q.gussetColumn.shear, 14.75 * u, 0.01, 'upright force at the bolts'); near(q.gussetColumn.moment, 0, 1e-9, 'no moment there'); near(q.gussetBeam.shear, 225 * Math.sin(59.3 * Math.PI / 180) - 10.25 * u, 0.01, 'along the beam'); }

/** The braces' forces and the edges' answers about the work point: zero. The normal stands off the edge toward the gusset, the shear along the brace's own way. */
function balance(n, P, name) {
  const i = n.info, f = i.forces; ok(!!f?.rows, name + ': ' + (f?.why || n.say)); if (!f?.rows) return; let F = [0, 0, 0], M = [0, 0, 0]; const put = (at, v) => { F = G.add(F, v); M = G.add(M, G.cross(G.sub(at, i.axes), v)); };
  i.braces.forEach((b, k) => { const d = G.add(G.mul(i.ex, b.d[0]), G.mul(i.ey, b.d[1])); put(b.foot, G.mul(d, P[k])); });
  for (const r of f.rows) { if (r.edge === 'joint') continue; const e = i.edges[r.edge], mid = G.mul(G.add(e.from, e.to), 0.5), n1 = r.edge === 'column' ? i.ex : i.ey, t1 = r.edge === 'column' ? i.ey : i.ex; put(r.edge === 'column' && n.off ? G.add(mid, G.mul(i.ex, n.off)) : mid, G.add(G.mul(n1, -r.N), G.mul(t1, -r.V))); M = G.add(M, G.mul(i.n, (r.edge === 'column' ? 1 : -1) * r.M * 1000)); }
  near(G.len(F), 0, 1e-6, name + ': the forces'); near(G.len(M) / 1000, 0, 0.02, name + ': the moments');
}
const give = (n, P) => { n.m.change('P', (tx) => tx.setConnFields(n.id, { extra: { braces: Object.fromEntries(n.info.braces.map((b, k) => [b.id, { P: P[k] }])) } })); n.b = build(n.m.state); n.info = n.b.infos.get(n.id); return n; };
for (const theta of [35, 50]) for (const colRot of [90, 0]) for (const hand of [1, -1]) for (const P of [[200], [-150]]) balance(give(node('base', 'HSS4x4x1/4', { theta, colRot, hand, yaw: 20 }), P), P, 'base ' + [theta, colRot, hand, P]);
{ const n = give(node('base', 'HSS4x4x1/4', { theta: 40 }), [200]), r = n.info.forces.rows; ok(r.find((q) => q.edge === 'base').N === 0 && Math.abs(r.find((q) => q.edge === 'column').V - 200 * Math.cos(40 * Math.PI / 180)) < 0.01, 'all of the upright part to the column'); ok(n.info.forces.method === 'base', 'and it says how');
  const c = n.m.state.connections.find((q) => q.id === n.id), res = X.checkCases(n.m.state, c, n.b, [{ name: '1', N: 200 }]); ok(!res.rows.some((q) => q.why === 'brac-base' || q.why === 'base-gusset') && res.rows.some((q) => q.place === 'weld-base') && res.rows.some((q) => q.place === 'weld-support' && q.id === 'weld'), 'both welds are worked out: ' + res.rows.filter((q) => q.status === 'not-checked').map((q) => q.id + ' ' + q.why)); ok(res.assume.some(([k]) => k === 'brace-base'), 'and what is left for the column\'s foot is told'); }
// ---- two braces in one corner, on one gusset
const M = await load('model.js'), K = await load('conn-kinds.js'), Br = await load('conn-bracing.js');
function twoIn(params = {}, { hand = 1, down = false, a = [30, 62] } = {}) {
  const m = new M.Model(M.starterState()), sz = down ? -1 : 1, ids = m.change('m', (tx) => { const column = tx.addMember({ type: 'column', profile: 'W12x65', start: [0, 0, 0], end: [0, 0, 9000], rotation: 0 }), beam = tx.addMember({ type: 'beam', profile: 'W16x40', start: [0, 0, 4600], end: [hand * 6000, 0, 4600], position: 'middle' }); tx.addConnection({ type: 'sheartab', beam, end: 'start', column }); return { column, beam, braces: a.map((th) => tx.addMember({ type: 'brace', profile: 'HSS4x4x1/4', start: [0, 0, 4600], end: [hand * 4500 * Math.sin(th * Math.PI / 180), 0, 4600 + sz * 4500 * Math.cos(th * Math.PI / 180)] })) }; });
  const row = Br.findBraceNodes(m.state)[0], id = m.change('j', (tx) => tx.addConnection(K.newOne(tx.s, { ...row, params }))), b = build(m.state); return { m, id, b, info: b.infos.get(id), say: b.problems.filter((q) => q.ref === id).map((q) => q.text) };
}
for (const o of [{}, { hand: -1 }, { down: true }]) for (const P of [[150, 90], [150, -90]]) balance(give(twoIn({}, o), P), P, 'two in a corner ' + JSON.stringify([o, P]));
{ const n = give(twoIn(), [150, 90]), one = give(twoIn(), [150, 0]), two = give(twoIn(), [0, 90]), V = (q, e) => q.info.forces.rows.find((r) => r.edge === e).V; near(V(n, 'beam'), V(one, 'beam') + V(two, 'beam'), 1e-6, 'the two are added'); ok(n.info.forces.method === 'many', 'and it says so'); ok(give(twoIn({ brDVb: 20 }), [150, 90]).info.forces.why === 'brac.why.many-dvb', 'moved force is refused');
  const c = n.m.state.connections.find((q) => q.id === n.id), res = X.checkCases(n.m.state, c, n.b, K.kindAsk(c, 'cases', c)); ok(res.rows.some((q) => q.place === 'weld-beam' && q.status === 'ok') && res.rows.some((q) => q.why === 'brac-between'), 'the edges are checked, what goes from one to the other is not: ' + res.rows.filter((q) => q.status === 'not-checked').map((q) => q.why)); }
// ---- the bolts outside the column's flanges, at its web
{ const P = [200], n = give(node('corner', 'HSS4x4x1/4', { col: 'W12x65', colRot: 90, params: { brTo: 2, brOff: 170, brRows: 4, brT: 16, brWc: 10 } }), P), f = n.info.forces; ok(f.method === 'outside', 'outside the flanges: ' + f.method + n.say); n.off = 170 + 40; balance(n, P, 'outside the flanges'); near(f.rows.find((r) => r.edge === 'column').M, 0, 1e-9, 'its bolts take no moment');
  const near_ = give(node('corner', 'HSS4x4x1/4', { col: 'W12x65', colRot: 90, params: { brTo: 2, brRows: 4 } }), P); ok(near_.info.forces.method !== 'outside', 'bolts between the flanges: as ever'); const c = n.m.state.connections.find((q) => q.id === n.id), res = X.checkCases(n.m.state, c, n.b, K.kindAsk(c, 'cases', c)); ok(res.assume.some(([k]) => k === 'brace-outside') && res.rows.some((q) => q.place === 'bolts-gusset' && q.id === 'boltShear'), 'told and checked: ' + res.rows.map((q) => [q.id, q.place, q.status, q.why, q.ratio?.toFixed(2)].join(' ')).join('; ')); }
console.log(`bracing-more: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
