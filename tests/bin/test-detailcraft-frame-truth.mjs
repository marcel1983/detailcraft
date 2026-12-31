#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-frame-truth.mjs — what an analysis says of itself: a frame that can move names the ends that touch nothing, floors are proposed only where beams close a bay and
 * never put in by themselves, forces made for a floor that is gone are not checked, the sway figure is of the horizontal movement of a level, a second order that does not settle
 * is no result, frequencies say when they are coarse, and the steels of the connection checks are known. No browser, invented models only.
 *   node bin/test-detailcraft-frame-truth.mjs [--build dev]
 */
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), bi = process.argv.indexOf('--build');
const APP = path.join(ROOT, 'public_html/assets/apps/detailcraft', bi >= 0 ? process.argv[bi + 1] : 'dev'), load = (f) => import(pathToFileURL(path.join(APP, f)).href);
let bad = 0, n = 0;
const ok = (v, what) => { n++; if (!v) { bad++; console.log('FAIL ' + what); } }, near = (a, b, tol, what) => ok(Math.abs(a - b) <= tol * Math.max(1, Math.abs(b)), `${what}: ${a} for ${b}`);
const AN = await load('analysis.js'), FD = await load('frame/frame-design.js'), FS = await load('frame/frame-solve.js'), FE = await load('frame/frame-ends.js'), BX = await load('frame/frame-box.js'), CO = await load('frame/frame-concrete.js'), ST = await load('frame/frame-stop.js'), FF = await load('fem/frame-fem.js'), WE = await load('frame/frame-weld.js'), RC = await load('frame/rc-design.js'), BR = await load('frame/frame-breakit.js'), BI = await load('study/breakit.js'), SO = await load('aisc/solved.js');
const en = JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')), t = (k, v = {}) => { let s = en[k]; if (s === undefined) return '??' + k; if (typeof s === 'object') s = s[v.n === 1 ? 'one' : 'other']; return s.replace(/\{(\w+)\}/g, (m, q) => (v[q] ?? m)); };
const mem = (id, type, profile, start, end, material = 'A992', o = {}) => ({ id, name: id, type, profile, start, end, rotation: 0, material, ...o });
const state = (members) => ({ name: 't', members, connections: [], profiles: [], plates: [] });
const an = (o = {}) => AN.cleanAnalysis({ ...AN.ANALYSIS_DEFAULTS((k) => k), beamEnds: 'rigid', ...o });
const at = (p, bits) => ({ at: p, fix: bits.map(Boolean) }), push = (p, F) => ({ type: 'node', at: p, F }), D = (loads, o = {}) => ({ id: 'D', name: 'Dead', kind: 'dead', selfWeight: 0, loads, ...o });
const strong = [{ id: 'U', name: 'U', limit: 'strength', clause: 'x', factors: [{ case: 'D', f: 1 }] }], mm = (v) => Math.round(v) + ' mm';

{ // loose ends, before the advice to put a support
  const X = [mem('B', 'beam', 'W16x26', [0, 0, 0], [8000, 0, 0]), mem('p', 'beam', 'W12x26', [4000, 281, 0], [4000, 3000, 0]), mem('c', 'column', 'W12x50', [8000, 0, -3000], [8000, 0, 9000])];
  const r = AN.analyse(state(X), an({ supports: [at([0, 0, 0], [1, 1, 1, 1, 1, 1])] })), L = FE.looseEnds(r.frame);
  ok(r.sol.error?.code === 'mechanism', 'a purlin that stops short: ' + r.sol.error?.code); ok(L.length === 2 && L[0].part === 'p' && L[0].near === 'B' && Math.abs(L[0].gap - 281) < 1e-6, 'its nearest member and gap: ' + JSON.stringify(L.map((q) => [q.part, q.near, q.gap])));
  ok(FE.looseText(L, t, mm) === '2 member ends touch no other member and have no support. The nearest member is B, 281 mm away.', FE.looseText(L, t, mm)); ok(FE.looseText([], t, mm) === '' && !L.some((q) => q.part === 'c'), 'a post that ends in the air is not one');
  const under = AN.analyse(state([X[0], mem('k', 'column', 'W12x50', [4000, 0, -3000], [4000, 0, -210])]), an({ supports: [at([0, 0, 0], [1, 1, 1, 1, 1, 1])] })); ok(FE.looseEnds(under.frame).some((q) => q.part === 'k' && Math.abs(q.gap - 210) < 1e-6), 'a column whose top is 210 mm under the beam is');
  const box = BX.boxTexts(BX.boxOf({ frame: under.frame, sol: under.sol, ends: FE.looseEnds(under.frame), len: mm }), t).join(' '); ok(/1 end stops short of another member: the gap is 210 mm\. No force passes there\./.test(box), box);
  const m = t('frame.err.mechanism-loose', { at: 'x', dof: 'y' }); ok(m.indexOf('Join those ends first') < m.indexOf('support') && en['frame.err.mechanism'].includes('support'), 'the advice about a support last');
}
{ // floors
  const lines = [0, 3000, 6000].map((y, i) => mem('r' + i, 'beam', 'W16x26', [0, y, 4000], [6000, y, 5000])), purl = [0, 2000, 4000, 6000].map((x, i) => mem('p' + i, 'beam', 'W12x26', [x, 0, 4000 + x / 6], [x, 6000, 4000 + x / 6])), cols = [0, 6000].flatMap((x) => [0, 3000, 6000].map((y) => mem(`c${x}${y}`, 'column', 'W12x50', [x, y, 0], [x, y, 4000 + x / 6])));
  const roof = AN.frameOf(state([...cols, ...lines, ...purl]), an()).model; ok(CO.suggestFloors(roof).length === 0, 'a sloped roof is no floor: ' + JSON.stringify(CO.suggestFloors(roof)));
  const flat = AN.frameOf(state([...cols.map((c) => ({ ...c, end: [c.end[0], c.end[1], 4000] })), ...lines.map((c) => ({ ...c, end: [c.end[0], c.end[1], 4000] })), purl[0], { ...purl[3], start: [6000, 0, 4000], end: [6000, 6000, 4000] }]), an()).model; ok(CO.suggestFloors(flat).map((f) => f.z).join() === '4000', 'beams that close a bay may be: ' + JSON.stringify(CO.suggestFloors(flat)));
  const twice = AN.frameOf(state([mem('a', 'beam', 'W16x26', [0, 0, 4000], [6000, 0, 4000]), mem('b', 'beam', 'W12x26', [0, 0, 4000], [6000, 0, 4000]), cols[0]]), an()).model; ok(CO.suggestFloors(twice).length === 0, 'two beams on one line close nothing');
}
{ // forces made for a floor that is gone
  const X = [mem('A', 'column', 'W12x50', [0, 0, 0], [0, 0, 4000]), mem('B', 'beam', 'W16x26', [0, 0, 4000], [6000, 0, 4000]), mem('C', 'column', 'W12x50', [6000, 0, 0], [6000, 0, 4000])];
  const cases = [D([]), { id: 'EX1', name: 'Quake X', kind: 'seismic', selfWeight: 0, gen: 'elf', loads: [push([0, 0, 4000], [5000, 0, 0, 0, 0, 0])] }], combos = [{ ...strong[0], factors: [{ case: 'D', f: 1 }, { case: 'EX1', f: 1 }] }], floors = (z) => ({ concrete: { floors: [{ id: 'F1', name: 'F1', z, w: 10 }] } });
  ok(!ST.stopOf(an({ cases, combos, ...floors(4000) })) && ST.stopOf(an({ cases, combos }))?.code === 'no-floor' && ST.stopOf(an({ cases, combos, ...floors(4100) }))?.cases.join() === 'Quake X', 'with its floor, without it, and with the floor moved');
  ok(!ST.stopOf(an({ cases, combos: strong })), 'a case in no combination stops nothing'); ok(!ST.stopOf(an({ cases: cases.map(({ gen: _g, ...c }) => c), combos })), 'nor one that was typed');
  const r = AN.analyse(state(X), an({ cases, combos })), des = { code: 'asce-aisc', grade: 'A992' }; ok(r.sol.ok && FD.checkFrame(r.frame.model, r.sol, des).error === 'no-floor', 'the members are not checked with them');
  ok(WE.checkWelds(r.frame.model, r.sol, [], des).error === 'no-floor' && RC.checkRcFrame(r.frame.model, r.sol, { code: 'aci318', fc: 28, fy: 420, sections: {} }).error === 'no-floor', 'nor welds, nor concrete'); ok((await BR.breakFrame(r.frame.model, des, { B: BI })).error === 'no-floor' && SO.combosFor(r.frame, r.sol, 'LRFD').length === 0, 'nor what breaks first, nor a connection');
  ok(en['frame.stop.no-floor'] && en['aisc.solved.no-floor'], 'in words');
}
{ // second order
  const P = 2550e3 / 2, X = [mem('A', 'column', 'W12x50', [0, 0, 0], [0, 0, 4000]), mem('C', 'column', 'W12x50', [8000, 0, 0], [8000, 0, 4000]), mem('B', 'beam', 'W16x26', [0, 0, 4000], [8000, 0, 4000])];
  const a = (H, p, more = {}) => an({ bases: 'pinned', supports: [[0, 0, 4000], [8000, 0, 4000]].map((q) => at(q, [0, 1, 0, 0, 0, 0])), cases: [D([push([0, 0, 4000], [H, 0, -p, 0, 0, 0]), push([8000, 0, 4000], [0, 0, -p, 0, 0, 0])])], combos: strong, ...more });
  const m = AN.analyse(state(X), a(5000, P)).frame.model, s = FS.solveFrame(m, { secondOrder: true }), q = s.results['case:D'].second; near(q.sway.ratio, 1.991, 0.001, 'the sway at half the critical load'); ok(q.sway.z === 4000 && q.sway.dir === 'X', 'where: ' + JSON.stringify(q.sway));
  near(q.sway.second, Math.max(...[1, 3].map((k) => Math.abs(s.results['case:D'].u[6 * k]))), 1e-9, 'it is the movement the results show');
  ok(FS.solveFrame(AN.analyse(state(X), a(0, 1e5)).frame.model, { secondOrder: true }).results['case:D'].second.sway === null, 'nothing to compare when nothing sways');
  const early = FS.solveFrame(m, { secondOrder: { maxIter: 2 } }); ok(!early.ok && early.error.code === 'second-order-unsettled' && early.error.passes === 2 && !early.results && FD.checkFrame(m, early, { code: 'asce-aisc' }).error === 'no-solution', 'one that does not settle gives no result and no check: ' + JSON.stringify(early.error)); ok(en['frame.err.second-order-unsettled'], 'in words');
  const fl = AN.analyse(state(X), a(5000, 1e5, { concrete: { floors: [{ id: 'F1', name: 'F1', z: 4000, w: 0 }] } })), so = FS.solveFrame(fl.frame.model, { secondOrder: true }), box = BX.boxTexts(BX.boxOf({ frame: fl.frame, sol: so }), t).join(' '); ok(so.ok && !so.secondOrder && /Second order was asked for and NOT done/.test(box), 'with a rigid floor it is not done, and the box says so: ' + box);
}
{ // frequencies of a simple beam: f = π/2 √(EI / m L⁴)
  const L = 8000, r = AN.analyse(state([mem('B', 'beam', 'W16x26', [0, 0, 0], [L, 0, 0])]), an({ supports: [at([0, 0, 0], [1, 1, 1, 1, 0, 0]), at([L, 0, 0], [0, 1, 1, 1, 0, 0])] })), s = r.frame.model.sections[0], f = (I) => Math.PI / 2 * Math.sqrt(200000 * I / (7850e-12 * s.A * L ** 4));
  const o1 = FF.modalOfFrame(r.frame.model, { n: 3 }), o4 = FF.modalOfFrame(r.frame.model, { n: 10, pieces: 4 }); near(o1.rows[0].hz / f(s.Iz), Math.sqrt(120) / Math.PI ** 2, 1e-3, 'one piece: 11 % high'); near(o4.rows[0].hz, f(s.Iz), 5e-3, 'four: right'); near(o4.rows.map((q) => q.hz).reduce((a, b) => (Math.abs(b - f(s.Iy)) < Math.abs(a - f(s.Iy)) ? b : a)), f(s.Iy), 0.02, 'also the strong way');
  ok(o1.warnings.some((w) => w.code === 'coarse') && !o4.warnings.some((w) => w.code === 'coarse') && en['frame.fem.warn.coarse'], 'coarse is said'); near(o1.mass, o4.mass, 1e-9, 'the same mass'); const ms = FF.modeSolution(r.sol, o4, 0); ok(ms.sol.prep.mem.length === 4 && r.sol.prep.mem.length === 1, 'the mode is drawn on its own pieces, the results stay');
  const c = AN.cleanAnalysis({ fem: { modes: 6, pieces: 4 } }).fem; ok(c.pieces === 4 && !('pieces' in AN.cleanAnalysis({ fem: { modes: 6, pieces: 1 } }).fem) && !('pieces' in AN.cleanAnalysis({ fem: { pieces: 3 } }).fem), 'kept only when it is more than one, and one of the list');
}
{ // steels
  const grade = (prof, mat, d = {}) => { const r = AN.analyse(state([mem('B', 'beam', prof, [0, 0, 0], [3000, 0, 0], mat)]), an({ supports: [at([0, 0, 0], [1, 1, 1, 1, 1, 1])], cases: [D([], { selfWeight: 1 })], combos: strong })), c = FD.checkFrame(r.frame.model, r.sol, { code: 'asce-aisc', ...d }); return { ...c.members[0], low: c.a500Low }; };
  const KSI = 6.894757; for (const [p, m, fy] of [['PIPE4STD', 'A53 Gr B', 240], ['W12x26', 'A588', 50 * KSI], ['HSS6x6x1/4', 'A1085', 50 * KSI], ['W12x26', 'A992', 345], ['W12x26', 'A36', 250], ['HSS6x6x1/4', 'A500 Gr B', 315]]) near(grade(p, m).fy, fy, 1e-6, m);
  for (const [p, m, why] of [['W12x26', 'A53 Gr B', 'grade-other'], ['W12x26', 'A653 Gr 50', 'cold-formed'], ['W12x26', 'Mystery 9', 'grade-other']]) ok(grade(p, m).status === 'not-checked' && grade(p, m).why === why && en['frame.des.why.' + why], m + ': ' + grade(p, m).why);
  for (const [p, fy] of [['W12x26', null], ['HSS6x6x1/4', null], ['PIPE4STD', 240]]) { const r = grade(p, 'Steel', { grade: 'A53 Gr B' }); ok(fy ? r.fy === fy && r.why !== 'grade-other' : r.status === 'not-checked' && r.why === 'grade-other', 'a project in A53 Gr B, ' + p + ' with no steel of its own: ' + [r.fy, r.why]); }
  const a = grade('HSS6.625x0.250', 'A500 Gr C'), b = grade('HSS6.625x0.250', 'A500 Gr C', { a500New: true }); ok(a.fy === 315 && a.low && b.fy === 345 && !b.low, 'round A500: the lower value until the person says it is the newer one: ' + [a.fy, b.fy]); ok(grade('HSS6.625x0.250', 'A500 Gr B').fy === 290 && !grade('HSS6x6x1/4', 'A500 Gr C').low, 'only round ones');
  ok(FD.cleanDesign({ code: 'asce-aisc', a500New: true }).a500New === true && !('a500New' in FD.cleanDesign({ code: 'asce-aisc', a500New: 'yes' })), 'kept only when it was said');
}
console.log(`${n - bad} of ${n} checks pass`); if (bad) process.exit(1);
