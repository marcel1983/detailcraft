#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0
 * test-detailcraft-conn-says.mjs — what connections say in words: a chevron's braces off the center line, a gusset older than the base plate, choices a tube has not, double angles in the
 * panels, a joint named by its marks.
 * Run: node bin/test-detailcraft-conn-says.mjs. Exit 0 = pass.
 */
import { connKit } from '../lib/conn-kit.mjs';
const K = await connKit('says'), { L, ok, same, near, model, marks } = K, { load } = K, X = await load('aisc/check.js'), Br = await load('conn-bracing.js');
const texts = (set) => set.sheets.flatMap((s) => s.items.filter((i) => i.k === 'text').map((i) => i.s));

// ---- two braces under a beam drawn at its top of steel: each passes the middle of the beam by its own distance, the same for both ----
for (const pos of ['top', 'middle']) for (const theta of [1, 0.6]) {
  const { m, out } = model((tx) => { const b = tx.addMember({ type: 'beam', profile: 'W10X33', material: 'A992', start: [-3000, 0, 3000], end: [3000, 0, 3000], position: pos }), br = [-1, 1].map((s) => tx.addMember({ type: 'brace', profile: 'HSS4X4X1/4', material: 'A500 Gr C', start: [0, 0, 3000], end: [s * 3000 * theta, 0, 0] })); return { b, br, id: tx.addConnection(L.newOne(tx.s, { type: 'bracing', layout: 'mid', beam: b, braces: br.map((id) => ({ id, end: 'start' })) })) }; });
  const b = L.build(m.state), info = b.infos.get(out.id), half = b.byId.get(out.b).profile.d / 2, want = pos === 'top' ? half * Math.sin(Math.atan(theta)) : 0, name = pos + ' ' + theta, asides = b.problems.filter((p) => p.ref === out.id && p.aside);
  for (const x of info.braces) near(Math.abs(x.ecc), want, 0.05, name + ': the distance of ' + x.id); same(asides.length, want ? 2 : 0, name + ': said for each brace in Problems, or not at all'); ok(asides.every((p) => out.br.some((id) => p.text.includes(id))), name + ': and which brace', asides.map((p) => p.text));
  const r = X.checkJoint(m.state, m.state.connections.find((c) => c.id === out.id), b, { braces: { [out.br[0]]: 30, [out.br[1]]: -30 } }); same(r.assume.some(([k]) => k === 'aside'), !!want, name + ': the check says it is for the beam\'s own design'); ok(!r.rows.some((q) => q.why === 'problem'), name + ': and goes on');
  const said = texts(L.drawingSet(m.state, b, marks(b), { date: '2026-01-01' })).filter((s) => /from where the braces meet/.test(s)); same(said.length > 0, !!want, name + ': on the detail'); ok(!want || out.br.every((id) => said.some((s) => s.includes(marks(b).partMark.get(id)))), name + ': by its mark', said);
}
// ---- a gusset at the foot of a column that gets its base plate afterwards ----
{
  const { m, out } = model((tx) => { const c = tx.addMember({ type: 'column', profile: 'W10X49', material: 'A992', start: [0, 0, 0], end: [0, 0, 5000] }), b = tx.addMember({ type: 'brace', profile: 'HSS4X4X1/4', start: [0, 0, 200], end: [3000, 0, 3200] }); return { c, id: tx.addConnection(L.newOne(tx.s, { type: 'bracing', ...Br.findBraceNodes(tx.s)[0] })) }; }), row = () => L.build(m.state).problems.filter((p) => p.ref === out.id && /has a base plate here/.test(p.text));
  same(m.connection(out.id).layout, 'column', 'without a base plate it stands on the column'); same(row().length, 0, 'nothing is said yet'); m.change('bp', (tx) => tx.addConnection({ type: 'baseplate', column: out.c })); same(row().length, 1, 'with a base plate it is'); 
}
// ---- the ways of a joint that a tube has not are not offered, and what does nothing in the way chosen is not shown ----
{
  const x = (c, kind) => ({ c, profile: () => ({ kind }) }), not = (type, k, n, kind) => !!L.kindAsk({ type, a: 'a', column: 'c', params: {} }, 'notFor', k, n, x({ a: 'a', column: 'c' }, kind));
  for (const kind of ['RHS', 'CHS', 'I']) { same([0, 1, 3, 2].map((n) => not('splice', 'spWay', n, kind)), kind === 'I' ? [false, false, false, false] : [true, false, false, false], 'splice ways, ' + kind); for (const [type, k] of [['sheartab', 'tubeWay'], ['clipangle', 'colJoin'], ['tee', 'colJoin']]) same([0, 1, 2].map((n) => not(type, k, n, kind)), [kind !== 'I', false, false], type + ', ' + kind); }
  const c = { type: 'splice', a: 'a', b: 'b', params: { spWay: 2 } }, p = L.allParams(c), hid = (k, way) => L.hidden(c, { ...p, spWay: way }, k, x(c, 'I'));
  same(['barT', 'barW', 'barExt', 'barWeld', 'holeH', 'holeL', 'holeR', 'holeSlope'].map((k) => [hid(k, 2), hid(k, 3)]), Array(8).fill([true, false]), 'backing bars and access holes only where flanges are welded through'); same(['spT', 'spRows'].map((k) => hid(k, 2)), [false, false], 'end plates keep theirs');
}
// ---- one angle or two, where a section is chosen ----
{
  const D = await load('double-angle-ui.js'), kit = (log) => ({ field: (l, i) => [l, i], numIn: (v, on) => ({ v, on, dataset: {} }), selectIn: (list, v, on) => ({ list, v, on, dataset: {} }) }), at = (name) => { let to = null; const f = D.doubleFields(kit(), name, [], (n) => { to = n; }); return { f, pick: (v) => { f[1].on(v); return to; }, gap: (v) => { f[3].on(v); return to; } }; };
  same(at('W10X33').f.length, 0, 'nothing for a wide flange'); same(at('L4X4X3/8').pick('L'), '2L4x4x3/8x3/8', 'an angle becomes two, 3/8 in. apart'); const two = at('2L4x4x3/8x1/2'); same([two.pick('1'), two.gap(15.875), two.gap(12)], ['L4x4x3/8', '2L4x4x3/8x5/8', '2L4x4x3/8x12MM'], 'back to one, and another gap');
  same(at('L6X4X1/2').f[1].list.length, 3, 'unequal legs: which are back to back'); same(at('L6X4X1/2').pick('S'), '2L6x4x1/2x3/8SLBB', 'the short ones'); same(D.doublesOf([{ profile: 'W10X33' }, { profile: '2L4x4x3/8x1/2' }, { profile: '2L4x4x3/8x1/2' }]), ['2L4x4x3/8x1/2'], 'those of the model');
  ok(['2L4x4x3/8x5/8', '2L6x4x1/2x3/8SLBB'].every((n) => L.getProfile(n)?.kind === '2L'), 'names the catalog reads');
}
// ---- names instead of the model's numbers ----
{
  const N = await load('conn-names.js'), R = await load('aisc/report.js'), i18n = await load('i18n.js');
  const { m, out } = model((tx) => { const c = tx.addMember({ type: 'column', profile: 'W14X90', material: 'A992', start: [0, 0, 0], end: [0, 0, 5000] }), b = tx.addMember({ type: 'beam', profile: 'W21X50', material: 'A992', start: [0, 0, 4000], end: [6000, 0, 4000] }), br = tx.addMember({ type: 'brace', profile: 'HSS4X4X1/4', material: 'A500 Gr C', start: [0, 0, 1000], end: [3000, 0, 4000] }); return { c, b, br, j: tx.addConnection(L.newOne(tx.s, { type: 'moment', beam: b, end: 'start', column: c, params: { flangeJoin: 1, weld: 7 } })), g: tx.addConnection(L.newOne(tx.s, { type: 'bracing', layout: 'column', column: c, braces: [{ id: br, end: 'start' }] })) }; });
  const b = L.build(m.state), k = marks(b), at = (id) => m.state.connections.find((c) => c.id === id), mk = (id) => k.partMark.get(id);
  same(N.connTitle(m.state, k, at(out.j)), 'Welded beam flanges (moment) ' + mk(out.b) + '–' + mk(out.c) + ', A/1, Level 2', 'kind as it is made, marks, place'); same(N.byName(out.b + ' and ' + out.j + ' at M20, m999, ' + out.j + 'x', m.state, k), mk(out.b) + ' and ' + out.j + ' (' + N.connTitle(m.state, k, at(out.j)) + ') at M20, m999, ' + out.j + 'x', 'only what the model has'); same(N.byName(out.b, m.state, null), out.b, 'no marks: as it was');
  for (const id of [out.j, out.g]) { const conn = at(id), cases = [conn.braces ? { braces: { [out.br]: 50 } } : { V: 50, M: 60 }], res = X.checkCases(m.state, conn, b, cases), T = R.reportTables({ state: m.state, conn, built: b, marks: k, res, t: i18n.t }), all = JSON.stringify(T); ok(all.includes(N.connTitle(m.state, k, conn)), id + ': the report says which joint it is'); ok(!new RegExp('\\b(' + [out.c, out.b, out.br].join('|') + ')\\b').test(all), id + ': and no member by its number', all.match(/.{30}\bm\d+\b.{20}/g)); if (conn.braces) ok(all.includes(mk(out.br) + ', axial (kN)'), 'the brace\'s force by its mark'); }
}
// ---- a shear tab or a base plate beside a gusset: that the braces' force goes through it too is said ----
for (const near of [true, false]) {
  const { m, out } = model((tx) => { const c = tx.addMember({ type: 'column', profile: 'W10X49', material: 'A992', start: [0, 0, 0], end: [0, 0, 5000] }), b = tx.addMember({ type: 'beam', profile: 'W16X40', material: 'A992', start: [0, 0, 3000], end: [6000, 0, 3000] }), up = tx.addMember({ type: 'brace', profile: 'HSS4X4X1/4', material: 'A500 Gr C', start: [0, 0, 3000], end: [3000, 0, 0] }), low = tx.addMember({ type: 'brace', profile: 'HSS4X4X1/4', material: 'A500 Gr C', start: [0, 0, 0], end: [3000, 0, 3000] }); const tab = tx.addConnection(L.newOne(tx.s, { type: 'sheartab', beam: b, end: 'start', column: c })), bp = tx.addConnection(L.newOne(tx.s, { type: 'baseplate', column: c })); if (near) for (const n of Br.findBraceNodes(tx.s)) if (n.column) tx.addConnection(L.newOne(tx.s, { type: 'bracing', ...n })); return { tab, bp }; }), b = L.build(m.state);
  for (const [id, force] of [[out.tab, { V: 50 }], [out.bp, { N: -100 }]]) same(X.checkJoint(m.state, m.state.connections.find((c) => c.id === id), b, force).assume.some(([k]) => k === 'brace-here'), near, id + ' with a gusset there: ' + near);
}
K.done();
