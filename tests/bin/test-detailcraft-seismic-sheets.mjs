#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-seismic-sheets.mjs — sizes worked out by trying them (app/conn-size.js) hold in the check, and a prequalified connection on the drawings: its protected zone
 * (app/sheet-protect.js) and its demand critical welds on the site detail, the assembly, the part and the weld list; and none of it on a connection that names none.
 *   node bin/test-detailcraft-seismic-sheets.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const APP = path.join(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), 'public_html/assets/apps/detailcraft/dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href), I18 = await load('i18n.js'), lang = (l) => JSON.parse(fs.readFileSync(path.join(APP, 'lang/' + l + '.json'), 'utf8'));
I18.init({ strings: lang('en') });
const { Model, starterState } = await load('model.js'), { build } = await load('build.js'); await load('conn-all.js');
const Z = await load('conn-size.js'), X = await load('aisc/check.js'), M = await load('marks.js'), D = await load('drawings.js'), Sh = await load('shop.js'), W = await load('weld-list.js'), { weldFrom } = await load('weld-symbol.js');
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL ' + m); } }, same = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m + ': ' + JSON.stringify(a));
const SEIS = { method: 'LRFD', thread: 'X', fexx: 482.633, pr: 500, seis: { frame: 'smf', lc: 7600, vg: 60, lb: 1500, slab: true } };
function joint(type, params, { beam = 'W18x50', col = 'W14x193', design = SEIS, rise = 0 } = {}) {
  const m = new Model(starterState()); let id;
  m.change('m', (tx) => { const c = tx.addMember({ type: 'column', profile: col, material: 'A992', start: [0, 0, 0], end: [0, 0, 6000] }), b = tx.addMember({ type: 'beam', profile: beam, material: 'A992', start: [0, 0, 3000], end: [8000, 0, 3000 + rise] }); id = tx.addConnection({ type, beam: b, end: 'start', column: c, params }); if (design) tx.setConnFields(id, { design: type === 'endplate' && design.seis ? { ...design, seis: { ...design.seis, slab: false } } : design }); });   // 358-22 6.2: no slab over an end plate on a beam this low
  return { m, id, conn: () => m.state.connections[0] };
}
const over = (J) => { const b = build(J.m.state); return X.checkCases(J.m.state, J.conn(), b, J.conn().design?.cases || []).rows.filter((q) => q.status === 'fail').map((q) => q.id + ' ' + q.place); }, problems = (J) => build(J.m.state).problems.map((q) => q.text);
const KINDS = [['moment', { preq: 1, flangeJoin: 1 }], ['moment', { preq: 2, flangeJoin: 1 }], ['moment', { preq: 3 }], ['endplate', { epreq: 1 }], ['endplate', { epreq: 2 }], ['endplate', { epreq: 3 }]];

// each kind, from its plain settings to one where every row that is checked holds, in one step to undo
const made = [];
for (const [type, params] of KINDS) {
  const J = joint(type, params, params.epreq === 3 ? { beam: 'W21x62' } : {}), was = JSON.stringify(J.m.state.connections), n = JSON.stringify(params), r = Z.sizeSeismic(J.m.state, J.conn());
  ok(JSON.stringify(J.m.state.connections) === was, n + ': working it out changes nothing'); ok(r.ok && !r.why && Object.keys(r.params).length > 5, n + ' has sizes: ' + JSON.stringify([r.ok, r.why, r.left.map((q) => q.id)]));
  ok(over(J).length > 0, n + ': as it comes it does not hold'); J.m.change('sizes', (tx) => tx.updateConnection(J.id, r.params)); same(over(J), [], n + ': and with them it does'); same(problems(J), [], n + ': no problem in the model');
  const again = Z.sizeSeismic(J.m.state, J.conn()); same([again.ok, again.params], [true, {}], n + ': asked twice, nothing more to change'); J.m.undo(); ok(JSON.stringify(J.m.state.connections) === was, n + ': one step to undo'); J.m.redo(); made.push(J);
}
// what it does not guess
const why = (J) => Z.sizeSeismic(J.m.state, J.conn()).why;
same([why(joint('moment', { flangeJoin: 1 })), why(joint('moment', KINDS[0][1], { design: null })), why(joint('moment', KINDS[0][1], { rise: 600 })), why(joint('moment', KINDS[0][1], { design: { ...SEIS, seis: { lc: 7600 } } }))], ['no-kind', 'no-data', 'slope', 'no-data'], 'a reason, not a guess');
{ const J = joint('moment', KINDS[1][1], { beam: 'W16x36', col: 'W12x120' }), r = Z.sizeSeismic(J.m.state, J.conn()); ok(!r.ok && r.left.some((q) => q.id === 'ductFlange' && q.place === 'beam'), 'a beam too slender for a special frame is said, not hidden'); }
// the column's plates for an ordinary connection
{ const J = joint('moment', { flangeJoin: 1, weld: 8 }, { col: 'W10x49', design: { method: 'LRFD', thread: 'X', cases: [{ name: 'a', V: 150, M: 339 }] } }), res = () => X.checkCases(J.m.state, J.conn(), build(J.m.state), J.conn().design.cases); ok(Z.asksColumn(J.conn(), res()), 'the check asks for plates');
  const r = Z.proposeColumn(J.m.state, J.conn()); ok(r.ok && r.params.cstSides === 2 && r.params.dblT > 0, 'stiffeners and a doubler: ' + JSON.stringify(r.params)); J.m.change('s', (tx) => tx.updateConnection(J.id, r.params)); ok(!Z.asksColumn(J.conn(), res()), 'then it holds'); same(Z.proposeColumn(J.m.state, J.conn()).why, 'none', 'and it says so');
  const thin = (t) => { const K = joint('moment', { flangeJoin: 1, weld: 8, ...r.params, dblT: t }, { col: 'W10x49', design: { method: 'LRFD', thread: 'X', cases: [{ name: 'a', V: 150, M: 339 }] } }); return Z.asksColumn(K.conn(), X.checkCases(K.m.state, K.conn(), build(K.m.state), K.conn().design.cases)); }; ok(thin(r.params.dblT - 2), 'a thinner doubler would not do');
  const none = joint('moment', { flangeJoin: 1, weld: 8 }, { design: null }); same(Z.proposeColumn(none.m.state, none.conn()).why, 'no-check', 'without loads there is nothing to go by'); }

// the drawings
const words = (s) => s.items.filter((q) => q.k === 'text').map((q) => q.s);
made.forEach((J, i) => {
  const b = build(J.m.state), mk = M.markParts(b), set = D.drawingSet(J.m.state, b, mk, { date: '2026-01-01' }).sheets, field = set.find((s) => s.kind === 'field'), beam = b.byId.get(J.conn().beam), len = Math.round(beam.protect.start), n = JSON.stringify(KINDS[i][1]);
  if (i === 0) ok(Math.abs(len - (J.conn().params.rbsA + J.conn().params.rbsB)) <= 6, 'a + b from the column\'s face, less the gap: ' + len);
  const asm = set.find((s) => s.kind === 'assembly' && s.partMarks?.includes(mk.partMark.get(beam.id))) || set.find((s) => s.kind === 'assembly' && s.title.includes(mk.asmMark.get(beam.id))), shop = Sh.shopSet(b, mk, { state: J.m.state }).sheets.find((s) => s.mark === mk.partMark.get(beam.id));
  for (const [what, s] of [['site detail', field], ['assembly', asm], ['part', shop]]) { const w = words(s); ok(w.some((q) => q === 'PROTECTED ZONE ' + len), n + ', ' + what + ': the zone and its length'); ok(w.join(' ').includes('341-22'), n + ', ' + what + ': and what may not be done in it'); }
  const all = set.filter((s) => s.kind === 'field' || s.kind === 'assembly').flatMap(words); ok(all.some((q) => /^CJP DC/.test(q)), n + ': DC in the tail of its groove welds'); ok(all.some((q) => /, DC/.test(q)), n + ': and in the notes');
  const rows = W.weldRows(J.m.state, b, mk); ok(rows.some((r) => r.dc) && rows.some((r) => !r.dc) && W.weldCsv(rows).split('\r\n')[0].includes('Demand critical'), n + ': a column of the weld list'); ok(JSON.parse(W.weldJson(rows, 'm')).welds.every((r) => typeof r.dc === 'boolean'), n + ': true or false in the JSON');
});
// one that names none: as before
{ const J = joint('moment', { flangeJoin: 1, weld: 8, wWeb: 1 }, { design: null }), b = build(J.m.state), mk = M.markParts(b), all = [...D.drawingSet(J.m.state, b, mk, { date: '2026-01-01' }).sheets, ...Sh.shopSet(b, mk, { state: J.m.state }).sheets].flatMap(words), rows = W.weldRows(J.m.state, b, mk);
  ok(!all.some((q) => /PROTECTED|\bDC\b/.test(q)), 'no zone and no DC'); ok(!W.columnsOf(rows).includes('dc'), 'no column'); same(weldFrom({ kind: 'cjp' }).tail, 'CJP', 'the tail as it was'); }
// saved, shared, merged, copied and mirrored: the settings, the seismic data and the zone go along
{ const sorted = (v) => (Array.isArray(v) ? v.map(sorted) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, sorted(v[k])])) : v), S = (v) => JSON.stringify(sorted(v));
  const Live = await load('live.js'), Merge = await load('cmp-merge.js'), Diff = await load('cmp-diff.js'), Clip = await load('clipboard.js'), T = await load('transform.js');
  for (const [i, J] of made.entries()) {
    const n = JSON.stringify(KINDS[i][1]), text = J.m.toJSON(), back = new Model(starterState()), warned = back.load(text)?.warnings || [], c0 = S(J.conn()); same([warned.length, JSON.parse(text).version, S(back.state.connections[0]) === c0, S(JSON.parse(back.toJSON())) === S(JSON.parse(text))], [0, 13, true, true], n + ': the file says 13 and comes back the same');
    const start = joint(KINDS[i][0], {}, { ...(i === 5 ? { beam: 'W21x62' } : {}), design: null }), S0 = start.m.state, uid = S0.uid, theirs = { ...structuredClone(S0), connections: structuredClone(J.m.state.connections) }, mine = structuredClone(S0); mine.members.push({ ...structuredClone(S0.members[1]), id: 'm900', start: [0, 9000, 0], end: [5000, 9000, 0] });
    const got = Live.putSteps(structuredClone(S0), Live.stepsBetween(S0, theirs)); same(S(got.connections[0]?.params ?? null) === S(J.conn().params), true, n + ': sent to the others in a live session');
    const r = Merge.merge3(S0, mine, theirs, new Map()); ok(r.open === 0 && r.state.members.length === 3 && S(r.state.connections[0]) === c0 && uid === theirs.uid, n + ': one\'s joint and the other\'s beam, merged');
    const side = (state) => { const b = build(state); return { state, built: b, marks: M.markParts(b) }; }, R = Diff.compareModels(side(S0), side(theirs)), row = R.rows.find((q) => q.list === 'connections'); ok(row?.changes.some((q) => q.k === 'param' && /preq$/.test(q.p)) && row.changes.some((q) => q.k === 'design'), n + ': and compared');
    const m = J.m, refs = m.state.members.map((q) => ({ kind: 'member', id: q.id })), clip = Clip.copyClip(m.state, refs).clip; m.change('paste', (tx) => Clip.pasteInto(tx, Clip.readClip(JSON.stringify(clip)), [0, 6000, 0]));
    const two = m.state.connections[1]; ok(two && S([two.params, two.design]) === S([J.conn().params, J.conn().design]) && build(m.state).parts.filter((q) => q.protect).length === 2, n + ': copied with its data'); m.undo();
    const before = build(m.state).byId.get(J.conn().beam).protect; m.change('mirror', (tx) => T.transformRefs(tx, m.state, refs, T.mirrorXf([0, 0, 0], [1000, 700, 0]))); same(build(m.state).byId.get(J.conn().beam).protect, before, n + ': mirrored'); m.undo();
  } }
// the texts are there in the three languages
for (const l of ['es-MX', 'es-ES']) { const k = lang(l), en = lang('en'); ok(Object.keys(en).filter((q) => /^(aisc\.size|sheet\.zone|sheet\.weld\.dc)/.test(q)).every((q) => k[q] && k[q] !== undefined), l + ' has them'); }
console.log(`seismic-sheets: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
