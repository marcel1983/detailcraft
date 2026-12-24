#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-seismic-size.mjs — "Set the sizes by the rules" (app/conn-size.js) on made-up joints: every row holds afterwards, doublers with welds that can be made, bolts long
 * enough; and the rules of ANSI/AISC 358-22 for a concrete slab (6.2, 7.2) and for the bolted web of an intermediate frame (5.5(2)), of 341-22 E3.6e.3 for doublers.
 *   node bin/test-detailcraft-seismic-size.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const APP = path.join(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), 'public_html/assets/apps/detailcraft/dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href), I18 = await load('i18n.js'), lang = (l) => JSON.parse(fs.readFileSync(path.join(APP, 'lang/' + l + '.json'), 'utf8'));
I18.init({ strings: lang('en') });
const { Model, starterState } = await load('model.js'), { build } = await load('build.js'); await load('conn-all.js');
const X = await load('aisc/check.js'), { sizeSeismic } = await load('conn-size.js'), { whyText, lsText, placeText } = await load('aisc/report.js');
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL ' + m); } };
const P = { plateGrade: 'A572 Gr 50' }, RBS = { ...P, preq: 1, flangeJoin: 1, rbsC: 30, rbsA: 100, rbsB: 300, wWeb: 1 }, WUF = { ...P, preq: 2, flangeJoin: 1, wWeb: 1 }, BFP = { ...P, preq: 3 }, EP = (n) => ({ ...P, epreq: n });
function joint(params, { beam = 'W21x62', col = 'W14x176', frame = 'smf', lc = 9000, vg = 80, slab = false, pr = 800, studs = null, more = {} } = {}) {
  const m = new Model(starterState()); let id, b;
  m.change('m', (tx) => { const c = tx.addMember({ type: 'column', profile: col, material: 'A992', start: [0, 0, 0], end: [0, 0, 6000] }); b = tx.addMember({ type: 'beam', profile: beam, material: 'A992', start: [0, 0, 3000], end: [10000, 0, 3000] }); id = tx.addConnection({ type: params.epreq ? 'endplate' : 'moment', beam: b, end: 'start', column: c, params }); tx.setConnFields(id, { design: { method: 'LRFD', thread: 'X', fexx: 482.633, pr, seis: { frame, lc, vg, lb: 1000, ...(slab === null ? {} : { slab }) }, ...more } }); if (studs) tx.updateMember(b, { studs }); });
  const J = { m, id, beam: b, check: () => { const B = build(m.state), c = m.state.connections[0], r = X.checkCases(m.state, c, B, []); return Object.assign(J, { b: B, c, r, over: r.rows.filter((q) => q.status === 'fail').map((q) => q.id + ' ' + q.place), why: r.rows.filter((q) => q.status === 'not-checked').map((q) => q.why) }); }, set: (p) => { m.change('p', (tx) => tx.updateConnection(id, p)); return J.check(); } };
  return J.check();
}
const sized = (params, o) => { const J = joint(params, o), s = sizeSeismic(J.m.state, J.m.state.connections[0]); J.set(s.params); return Object.assign(J, { s }); };
const row = (J, id, place) => J.r.rows.find((q) => q.id === id && q.place === place && q.status !== 'not-checked' && q.seis);

// every kind on made-up pairs: no row over 1 afterwards but the slenderness of a flange that no size of the pieces changes, no word from the build, no bolt too short
for (const [name, params, o] of [
  ['reduced section', RBS, {}], ['reduced section, thin panel', RBS, { beam: 'W27x94', col: 'W27x161' }], ['reduced section, no doubler', RBS, { beam: 'W18x50', col: 'W14x145' }], ['welded web', WUF, { beam: 'W30x99', col: 'W24x192' }], ['welded web, light', WUF, { beam: 'W16x40', col: 'W14x132' }],
  ['4E', EP(1), { beam: 'W18x50', col: 'W14x176' }], ['4ES', EP(2), { beam: 'W24x76', col: 'W14x193' }], ['8ES', EP(3), { beam: 'W30x99', col: 'W24x192' }],
  ['flange plates', BFP, { slab: true }], ['flange plates, deep', BFP, { beam: 'W30x99', col: 'W24x192', slab: true }], ['flange plates, light', BFP, { beam: 'W18x50', col: 'W14x145' }], ['flange plates, W27', BFP, { beam: 'W27x94', col: 'W27x161', slab: true, lc: 10000 }],
]) {
  const J = sized(params, o), own = (q) => q.id !== 'ductFlange'; ok(!J.r.rows.some((q) => q.status === 'fail' && own(q)) && J.s.left.every((q) => !own(q)), name + ': still over: ' + J.r.rows.filter((q) => q.status === 'fail').map((q) => `${q.id} ${q.place} ${q.ratio.toFixed(3)}`).join('; ')); { const told = J.b.problems.map((q) => q.text).filter((q) => !/bolts are too long/.test(q)); ok(!told.length, name + ': ' + told.join(' / ')); J.set({ boltStd: 1 }); ok(!J.b.problems.length && !J.why.includes('bolt-short'), name + ', bolts by their standard: ' + J.b.problems.map((q) => q.text).join(' / ')); J.set({ boltStd: 0 }); }; ok(!J.why.includes('bolt-short') && !J.s.open.length, name + ': bolts too short');
  for (const q of J.b.bolts.filter((x) => x.conn === J.id)) ok(q.length >= q.grip + 1.2 * q.d + 5 - 1e-6, `${name}: a ${q.d} x ${q.length} for a grip of ${q.grip}`);
}
// bolts: a length typed for a thinner joint does not stay when it is too short, and one that is long enough does
{ const J = sized({ ...EP(2), boltL: 60 }, { beam: 'W24x76', col: 'W14x193' }); ok(J.c.params.boltL === 0 && !J.why.includes('bolt-short'), 'a typed length'); const K = sized({ ...RBS, boltL: 90 }, {}); ok(K.c.params.boltL === 90, 'kept when it holds: ' + K.c.params.boltL); }
// a doubler between continuity plates that lie outside the beam (flange plates) is one that stops at them
{ const J = joint({ ...BFP, cstSides: 2, cstT: 20, cstClip: 40, cstJoint: 1, cstWeld: 12, dblT: 12, dblExt: 0, dblWeld: 12, fpT: 25, fpW: 210 }, { slab: true }); ok(!row(J, 'preqMin', 'dim-doubler-past') && row(J, 'weld', 'doubler-ends'), 'judged by its end welds: ' + J.over); J.set({ dblExt: 100 }); ok(J.over.includes('preqMin dim-doubler-past') && !row(J, 'weld', 'doubler-ends'), 'one that goes on 100 mm is too short'); J.set({ dblExt: 160 }); ok(row(J, 'preqMin', 'dim-doubler-past')?.status === 'ok', 'and 160 mm is enough'); }
// 358-22 6.2: a slab over an end plate connection
for (const [n, beam, col] of [[1, 'W18x50', 'W14x176'], [2, 'W21x62', 'W14x176'], [3, 'W21x62', 'W14x176']]) {
  const J = sized(EP(n), { beam, col, slab: true }); ok(J.over.join() === 'preqMin dim-slab-depth', `${beam} under a slab: ${J.over}`); ok(J.why.includes('seis-slab-gap-ep'), 'and what the model does not say is asked'); ok(!J.s.ok && J.s.left.length === 1, 'the sizes are still worked out'); ok(!joint(EP(n), { beam, col }).over.includes('preqMin dim-slab-depth'), 'without a slab there is no such limit'); ok(joint(EP(n), { beam, col, slab: null }).why.includes('seis-slab-ep'), 'not said: asked');
}
{ const J = joint(EP(2), { beam: 'W24x76', slab: true }); ok(row(J, 'preqMin', 'dim-slab-depth')?.status === 'ok' && !row(J, 'preqMin', 'dim-slab-studs'), 'W24: deep enough'); const st = (zones) => ({ d: 19, length: 100, mode: 'zones', zones, spacing: 300, n: 10, rows: 1, gage: 100, where: 'site', slab: 'solid', clear: true, start: 0, end: 0 });
  const near = joint(EP(2), { beam: 'W24x76', slab: true, studs: st([{ len: 0, n: 30 }]) }); ok(near.over.includes('preqMin dim-slab-studs'), 'studs beside the column: ' + near.over); const far = joint(EP(2), { beam: 'W24x76', slab: true, studs: st([{ len: 1200, n: 0 }, { len: 0, n: 20 }]) }); ok(row(far, 'preqMin', 'dim-slab-studs')?.status === 'ok', 'studs from 1.2 m on'); }
{ const smf = joint(BFP, { slab: true }), imf = joint(BFP, { slab: true, frame: 'imf' }); ok(smf.why.includes('seis-slab-gap') && !imf.why.includes('seis-slab-gap') && !joint(RBS, { slab: true }).why.some((k) => /slab-gap/.test(k)), 'flange plates: in a special frame only (7.2)'); }
// 358-22 5.5(2): an intermediate frame's bolted web
{ const J = sized(RBS, { frame: 'imf', more: { slip: 'A' } }); J.set({ wWeb: 0, tp: 12, weld: 5, tabH: 0 }); ok(J.over.includes('preqMin dim-tab-col-weld') && Math.abs(row(J, 'preqMin', 'dim-tab-col-weld').available - 7.5) < 1e-6, 'fillets of 5 on a 12 mm plate: ' + J.over); J.set({ weld: 8 }); ok(row(J, 'preqMin', 'dim-tab-col-weld')?.status === 'ok', '8 mm is enough'); ok(row(J, 'preqCount', 'has-tab-holes')?.status === 'ok', 'round holes');
  J.set({ hole: 24, boltD: 20 }); ok(J.over.includes('preqCount has-tab-holes'), 'oversized holes are not allowed: ' + J.over); }
// the highest ratio shown is one of a strength or a size, not a "yes, it is there"
{ const J = sized(RBS, { beam: 'W24x76', col: 'W14x193' }), g = J.r.summary.governing, best = Math.max(...J.r.rows.filter((q) => q.status !== 'not-checked' && q.id !== 'preqCount').map((q) => q.ratio)); ok(g.id !== 'preqCount' && g.ratio === best, 'the governing row: ' + g.id + ' ' + g.ratio); const K = joint({ ...RBS, wWeb: 0 }); ok(K.r.rows.some((q) => q.id === 'preqCount' && q.status === 'fail'), 'something missing is still over'); }
// the words
for (const l of ['en', 'es-MX', 'es-ES']) { I18.init({ strings: lang(l) }); ok(/0\.15 S/.test(I18.t('aisc.why.seis-vg')), l + ': the snow factor of 2.4.4'); const J = joint(EP(1), { beam: 'W18x50', slab: true }), T = J.r.rows.map((q) => lsText(q, I18.t) + placeText(q, I18.t) + (q.why ? whyText(q, I18.t) : '')).join('\n'); ok(!/aisc\.|undefined|\{/.test(T), l + ': every text is there'); }
console.log(`seismic-size: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
