#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-frame-status.mjs — what is said of a member check that is not whole: a member whose main force has no check has no figure, one with something left
 * unchecked passes only what was checked, the box over the results says what is missing, members are counted once however many pieces they were cut in, and an old model keeps
 * its figures. No browser, invented models only.
 *   node bin/test-detailcraft-frame-status.mjs [--build dev]
 */
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), bi = process.argv.indexOf('--build');
const APP = path.join(ROOT, 'public_html/assets/apps/detailcraft', bi >= 0 ? process.argv[bi + 1] : 'dev'), load = (f) => import(pathToFileURL(path.join(APP, f)).href);
let bad = 0, n = 0;
const ok = (v, what) => { n++; if (!v) { bad++; console.log('FAIL ' + what); } }, near = (a, b, tol, what) => ok(Math.abs(a - b) <= tol * Math.max(1, Math.abs(b)), `${what}: ${a} for ${b}`);
const AN = await load('analysis.js'), FD = await load('frame/frame-design.js'), FC = await load('frame/frame-combos.js'), FS = await load('frame/frame-solve.js'), ST = await load('frame/frame-status.js'), BX = await load('frame/frame-box.js'), CR = await load('frame/frame-cross.js'), BR = await load('frame/frame-breakit.js'), BI = await load('study/breakit.js');
const words = Object.fromEntries(['en', 'es-MX', 'es-ES'].map((l) => [l, JSON.parse(fs.readFileSync(path.join(APP, 'lang', l + '.json'), 'utf8'))]));
const say = (l) => (k, v = {}) => { let s = words[l][k]; if (s === undefined) return '??' + k; if (typeof s === 'object') s = s[v.n === 1 ? 'one' : 'other']; return s.replace(/\{(\w+)\}/g, (m, q) => (v[q] ?? m)); };
const mem = (id, type, profile, start, end, material = 'A992', o = {}) => ({ id, name: id, type, profile, start, end, rotation: 0, material, ...o });
const state = (members) => ({ name: 't', members, connections: [], profiles: [], plates: [] });
const an = (o = {}) => AN.cleanAnalysis({ ...AN.ANALYSIS_DEFAULTS((k) => k), beamEnds: 'rigid', ...o });
const at = (x, bits, y = 0, z = 0) => ({ at: [x, y, z], fix: bits.map(Boolean) }), PIN = [1, 1, 1, 1, 0, 0], ROLL = [0, 1, 1, 0, 0, 0], FIX = [1, 1, 1, 1, 1, 1];
const one = (loads, limits = ['strength']) => ({ cases: [{ id: 'D', name: 'Dead', kind: 'dead', selfWeight: 0, loads }], combos: limits.map((limit, i) => ({ id: 'U' + i, name: limit, limit, clause: 'x', factors: [{ case: 'D', f: 1 }] })) });
const US = { code: 'asce-aisc', grade: 'A992' };
const run = (members, a, d = US, o) => { const r = AN.analyse(state(members), an(a)); if (!r.sol.ok) throw new Error(JSON.stringify(r.sol.error)); return { ...r, c: FD.checkFrame(r.frame.model, r.sol, d, o) }; };
const push = (x, F, y = 0, z = 0) => ({ type: 'node', at: [x, y, z], F });

{ // a beam that is twisted
  const q = run([mem('T', 'beam', 'W12x50', [0, 0, 0], [3000, 0, 0])], { ...one([push(3000, [0, 0, -5000, 5e6, 0, 0])]), supports: [at(0, FIX)] }), m = q.c.members[0];
  near(q.sol.results['combo:U0'].u[9], 0.273013, 1e-4, 'the twist is what it was'); near(m.util ?? run([mem('T', 'beam', 'W12x50', [0, 0, 0], [3000, 0, 0])], { ...one([push(3000, [0, 0, -5000, 5e4, 0, 0])]), supports: [at(0, FIX)] }).c.members[0].util, 0.043785873604075085, 1e-9, 'and so is the ratio of its bending');
  ok(m.status === 'not-checked' && m.why === 'torsion' && m.util === null, 'its torsion is not checked and is over a fifth of what yields it, so there is no figure: ' + m.status + ' ' + m.why);
  ok(ST.resultText(q.c.drawn[0], say('en')) === 'torsion 5 kN·m', 'and how much torsion is said: ' + ST.resultText(q.c.drawn[0], say('en')));
  const small = run([mem('T', 'beam', 'W12x50', [0, 0, 0], [3000, 0, 0])], { ...one([push(3000, [0, 0, -5000, 5e4, 0, 0])]), supports: [at(0, FIX)] }).c.members[0];
  ok(small.status === 'ok', 'a torsion of no account is not told: ' + small.status);
  // T t / J at 1 % of 0.6 Fy: 2.07 MPa
  const J = q.frame.model.sections[0].J, t = 0.64 * 25.4, T = 2.07 * J / t; ok(!ST.torsionCounts({ kind: 'I', tf: t, tw: 9 }, J, T * 0.99, 345) && ST.torsionCounts({ kind: 'I', tf: t, tw: 9 }, J, T * 1.01, 345), 'from 1 % of 0.6 Fy on');
  near(ST.torsionStress({ kind: 'RHS', b: 100, h: 200, t: 5 }, 1, 1e6), 1e6 / (2 * 95 * 195 * 5), 1e-9, 'a rectangular tube'); near(ST.torsionStress({ kind: 'CHS', D: 100, t: 5 }, 2e6, 1e6), 25, 1e-9, 'a round one');
  const tube = run([mem('T', 'beam', 'HSS6x6x1/4', [0, 0, 0], [3000, 0, 0], 'A500 Gr C')], { ...one([push(3000, [0, 0, -5000, 5e6, 0, 0])]), supports: [at(0, FIX)] }).c.members[0]; ok(tube.status === 'partial' && tube.partial.includes('torsion'), 'a tube too: ' + tube.status);
}
{ // a W-shape that is pushed, with a slender web: what works of it (AISC 360-16 E7), by hand
  const w = run([mem('B', 'beam', 'W16x26', [0, 0, 0], [3000, 0, 0])], { ...one([push(3000, [-1e5, 0, 0, 0, 0, 0])]), supports: [at(0, PIN), at(3000, ROLL)] }), m = w.c.members[0], sec = w.frame.model.sections[0];
  // Fe about the weak axis; be = 1.95 t √(E/Fcr) (1 − 0.351 / (h/t) √(E/Fcr)), h/tw = 56.8, tw = 0.25 in.
  const E = 200000, Fe = Math.PI ** 2 * E / (3000 / Math.sqrt(sec.Iz / sec.A)) ** 2, F = 0.658 ** (345 / Fe) * 345, r = Math.sqrt(E / F), tw = 6.35, h = 56.8 * tw, be = 1.95 * tw * r * (1 - 0.351 / 56.8 * r);
  ok(m.status === 'ok' && be < h, 'it has a figure: ' + m.status); near(m.util, 1e5 / (0.9 * F * (sec.A - (h - be) * tw)), 0.01, 'and it is this one'); ok(/E7/.test(m.check.clause), 'by the clause it says: ' + m.check.clause);
}
{ // a beam that is pushed, with a class 4 web (EN: no effective section): no figure
  const pushed = (N, more = []) => run([mem('B', 'beam', 'IPE400', [0, 0, 0], [3000, 0, 0], 'S355')], { ...one([push(3000, [-N, 0, 0, 0, 0, 0]), ...more]), supports: [at(0, PIN), at(3000, ROLL)] }, { code: 'en', grade: 'S355' });
  const q = pushed(1e5), m = q.c.members[0], d = q.c.drawn[0];
  ok(m.status === 'not-checked' && m.util === null && m.why === 'class-4', 'its compression has no check, so there is no figure: ' + [m.status, m.util, m.why]);
  const T = FD.designTables(q.c, say('en')), row = T.find((x) => x.title === 'Utilization by member').rows[0]; ok(row[3] === '' && row[4] === 'Not checked' && row[5].length > 3, 'nor in the report: ' + row.join(' | '));
  ok(FD.utilByPart(q.frame.parts, q.c.members).get('B') === null && ST.stateByPart(q.frame.parts, q.c.members).get('B').status === 'not-checked', 'nor in the colors'); ok(q.c.counts.checked === 0 && q.c.counts.notChecked === 1 && d.util === null, 'nor in the counts');
  const light = pushed(5000).c.members[0]; ok(light.status === 'partial' && light.util !== null && light.partial.includes('class-4'), 'under 1 % of Fy it is said and the rest keeps its figure: ' + light.status);      // 5 kN / 8446 mm² = 0.6 MPa
  const over = pushed(1e5, [{ type: 'point', member: 'B', dir: 'Z', P: -9e5, a: 1500 }]).c.members[0]; ok(over.status === 'fail' && over.util > 1 && over.partial.includes('class-4'), 'what is over is told whatever else is missing: ' + over.status);
  const both = pushed(2000, [{ type: 'point', member: 'B', dir: 'Z', P: -4e4, a: 1500 }, { type: 'point', member: 'B', dir: 'Y', P: -4000, a: 1500 }]).c.members[0]; ok(both.status === 'not-checked' && both.partial.includes('two-axes'), 'bending about both axes where it is pushed has no combined check, so no figure: ' + both.status);
  const pull = run([mem('B', 'beam', 'W16x26', [0, 0, 0], [3000, 0, 0])], { ...one([push(3000, [1e5, 0, 0, 0, 0, 0])]), supports: [at(0, PIN), at(3000, ROLL)] }, US, { bolted: new Set(['B']) }).c.members[0];
  ok(pull.status === 'partial' && pull.partial.join() === 'net-section' && pull.util > 0, 'pulled, with bolts: its net section is not checked: ' + pull.partial);
}
{ // bending with no check, and a shear that is over
  const thin = run([mem('H', 'beam', 'HSS12x12x3/16', [0, 0, 0], [4000, 0, 0], 'A500 Gr C')], { ...one([{ type: 'udl', member: 'H', dir: 'Z', w: -20 }]), supports: [at(0, PIN), at(4000, ROLL)] }).c.members[0];
  ok(thin.status === 'not-checked' && thin.why === 'noncompact-hss' && thin.util === null, 'a wall too thin for bending: ' + [thin.status, thin.why]);
  const shear = run([mem('H', 'beam', 'HSS12x12x3/16', [0, 0, 0], [4000, 0, 0], 'A500 Gr C')], { ...one([{ type: 'udl', member: 'H', dir: 'Z', w: -900 }]), supports: [at(0, PIN), at(4000, ROLL)] }).c.members[0]; ok(shear.status === 'fail' && shear.check.id === 'shear-z', 'its shear is over: ' + [shear.status, shear.check?.id]);
}
{ // one drawn member, three pieces
  const q = run([mem('G', 'beam', 'W16x26', [0, 0, 0], [9000, 0, 0]), mem('p', 'beam', 'W12x26', [3000, 0, 0], [3000, 3000, 0]), mem('q', 'beam', 'W12x26', [6000, 0, 0], [6000, 3000, 0])], { ...one([{ type: 'udl', member: 'G', dir: 'Z', w: -5 }]), supports: [at(0, PIN), at(9000, ROLL), at(3000, PIN, 3000), at(6000, PIN, 3000)] });
  ok(q.c.members.length === 5 && q.c.drawn.length === 3 && q.c.counts.checked === 3, `counted once: ${q.c.members.length} pieces, ${q.c.counts.checked} members`);
  near(q.c.drawn.find((r) => r.id === 'G').util, Math.max(...q.c.members.filter((r) => r.part === 'G').map((r) => r.util)), 1e-12, 'with the ratio of its worst piece');
  const rows = [{ id: 'a.1', part: 'a', status: 'ok', util: 0.9, check: {} }, { id: 'a.2', part: 'a', status: 'partial', util: 0.2, partial: ['torsion'], check: {} }, { id: 'a.3', part: 'a', status: 'not-checked', util: null, why: 'class-4' }];
  ok(ST.drawnRows(rows.slice(0, 2))[0].status === 'partial' && ST.drawnRows(rows.slice(0, 2))[0].util === 0.9, 'the worst state and the highest ratio'); ok(ST.drawnRows(rows)[0].status === 'not-checked' && ST.drawnRows(rows)[0].util === null && ST.drawnRows(rows)[0].partial.join() === 'torsion', 'one piece with no check: no figure for the member');
}
{ // the box
  const X = [mem('A', 'beam', 'W12x26', [0, 0, 0], [6000, 0, 0]), mem('B', 'beam', 'W12x26', [3000, -3000, 4], [3000, 3000, 4])], a = { ...one([{ type: 'udl', member: 'A', dir: 'Z', w: -2 }]), supports: [at(0, FIX), at(3000, FIX, -3000, 4)] };
  a.cases.push({ id: 'O', name: 'Machine', kind: 'other', selfWeight: 0, loads: [{ type: 'udl', member: 'A', dir: 'Z', w: -30 }] }, { id: 'E', name: 'Empty', kind: 'other', selfWeight: 0, loads: [] });
  const q = run(X, a), box = BX.boxOf({ frame: q.frame, sol: q.sol, steel: q.c }), keys = box.map((x) => x.key), text = BX.boxTexts(box, say('en')).join(' ');
  ok(/^NOT COMPLETE\. 2 of 2 members checked\. 1 load case is in no combination: Machine\. Members A and B cross and are not joined\. Forces do not pass between them\. Holes and net section: not checked\. Connections: not checked here\. Nothing over capacity among what was checked\.$/.test(text), text);
  ok(BX.boxTexts(box, say('es-MX')).join(' ').startsWith('NO ESTÁ COMPLETO. 2 de 2 miembros revisados. 1 caso de carga no está en ninguna combinación: Machine.'), 'in Spanish'); ok(BX.boxOf({ frame: q.frame }).some((x) => x.key === 'no-check') && !BX.boxOf({ frame: q.frame }).some((x) => x.key === 'none-over'), 'before the check nothing is said to be within');
  ok(keys[0] === 'head' && BX.boxTable(box, say('en')).title === 'NOT COMPLETE.', 'first in the report');
  const only = BX.unusedCases([{ id: 'W', name: 'W', selfWeight: 0, loads: [{ type: 'udl', w: 1 }] }], [{ limit: 'service', factors: [{ case: 'W', f: 1 }] }]); ok(only.weak.join() === 'W' && !only.none.length, 'one only in a service combination'); ok(BX.unusedCases([{ id: 'W', name: 'W', selfWeight: 1, loads: [] }], [{ factors: [{ case: 'W', f: 0 }] }]).none.join() === 'W', 'a factor of 0 is no use');
  const gap = (z) => CR.crossings(AN.frameOf(state([X[0], mem('B', 'beam', 'W12x26', [3000, -3000, z], [3000, 3000, z])]), an(a)).model).length; ok(gap(4) === 1 && gap(6) === 0, 'within 5 mm');
  ok(CR.crossings(run([X[0], mem('C', 'beam', 'W12x26', [3000, 0, 0], [3000, 3000, 0])], { ...one([]), supports: [at(0, FIX), at(3000, FIX, 3000)] }).frame.model).length === 0, 'one that ends on the other is joined');
  for (const l of ['en', 'es-MX', 'es-ES']) for (const k of ['members', 'members-all', 'partly', 'no-check', 'left-out', 'no-combo', 'no-strength', 'cross', 'cross-more', 'holes', 'joints', 'over', 'none-over', 'head', 'col']) ok(words[l]['frame.box.' + k], l + ' ' + k);
  for (const of of ['', 'break']) for (const r of FD.utilKeyRows(of)) ok(words.en[r.key] && words['es-MX'][r.key] && r.rgb.every(Number.isFinite), r.key);
  // what breaks first names those with no check
  const p = run([mem('B', 'beam', 'HSS6x6x1/8', [0, 0, 0], [3000, 0, 0], 'A500 Gr C'), mem('K', 'beam', 'W12x26', [0, 5000, 0], [3000, 5000, 0])], { ...one([push(3000, [-1e5, 0, 0, 0, 0, 0]), { type: 'udl', member: 'K', dir: 'Z', w: -5 }]), supports: [at(0, PIN), at(3000, ROLL), at(0, PIN, 5000), at(3000, ROLL, 5000)] });
  const b = await BR.breakFrame(p.frame.model, US, { B: BI }); ok(b.ok && b.total === 2 && b.unchecked.map((r) => r.id).join() === 'B' && b.members.every((m) => m.id !== 'B'), 'what breaks first is among the others: ' + JSON.stringify(b.unchecked));
}
{ // an old model: the same figures
  const building = ([col, beam, sec, br, mat]) => { const M = [];
    for (const y of [0, 6000, 12000]) { for (const x of [0, 8000]) M.push(mem(`C${x / 8000}${y / 6000}`, 'column', col, [x, y, 0], [x, y, 4000], mat)); M.push(mem('B' + y / 6000, 'beam', beam, [0, y, 4000], [8000, y, 4000], mat)); }
    for (const x of [0, 4000, 8000]) for (const y of [0, 6000]) M.push(mem(`S${x / 4000}${y / 6000}`, 'beam', sec, [x, y, 4000], [x, y + 6000, 4000], mat));
    for (const x of [0, 8000]) M.push(mem('X' + x / 8000, 'brace', br, [x, 0, 0], [x, 6000, 4000], mat)); return M; };
  const old = (code, steel, secondOrder) => {
    const cases = [{ id: 'D', name: 'Dead', kind: 'dead', selfWeight: 1, loads: [] }, { id: 'L', name: 'Live', kind: 'live', selfWeight: 0, loads: [] }, { id: 'W', name: 'Wind', kind: 'wind', selfWeight: 0, loads: [push(0, [15000, 6000, 0, 0, 0, 0], 6000, 4000)] }];
    for (const s of ['S00', 'S01', 'S10', 'S11', 'S20', 'S21']) { cases[0].loads.push({ type: 'udl', member: s, dir: 'Z', w: -4 }); cases[1].loads.push({ type: 'udl', member: s, dir: 'Z', w: -9 }); }
    const combos = FC.generateCombos(code, cases, {}).combos, r = AN.analyse(state(building(steel)), AN.cleanAnalysis({ ...AN.ANALYSIS_DEFAULTS((k) => k), beamEnds: 'pinned', cases, combos })), sol = secondOrder ? FS.solveFrame(r.frame.model, { secondOrder: true }) : r.sol;
    const c = FD.checkFrame(r.frame.model, sol, { code }), K = combos.find((q) => q.limit === 'strength').id;
    return { reac: [...sol.results['combo:' + K].reactions].filter((v) => Math.abs(v) > 1).slice(0, 3), u: Math.max(...sol.results['combo:' + combos.at(-1).id].u.map(Math.abs)), util: Object.fromEntries(c.members.map((m) => [m.id, m.util])), c };
  };
  // figures of the program before any of this was written
  const was = {
    us: [['asce-aisc', ['W12x50', 'W16x26', 'W12x26', 'HSS4x4x1/4', 'A992']], [36.83947097, 34670.45585, 73629.69399], 12.05819433, { C00: 0.05130735747, 'B0.1': 0.7073081562, C01: 0.1229211519, C11: 0.119647983, 'B1.1': 1.387491055, S00: 1.010534439, S01: 1.010605094, X0: 0.05344545957 }],
    second: [['asce-aisc', ['W12x50', 'W16x26', 'W12x26', 'HSS4x4x1/4', 'A992'], true], [34.59991106, 34667.45166, 73209.161], 12.0718599, { C00: 0.05130735832, 'B0.1': 0.7073080827, C01: 0.1246557107, C11: 0.1214314885, 'B1.1': 1.387490908, S00: 1.01052157, X0: 0.05346564152 }],
    en: [['en', ['HEA200', 'IPE400', 'IPE240', 'RHS100x100x5', 'S355']], [-1799.420938, 92628.30525, 7171471.986], 21.65020253, { C00: 0.1857901724, C10: 0.09537862846, C01: 0.5874430341, C11: 0.4683736561, 'B1.1': 0.7185042106, 'B0.1': 0.3708509456, S01: 1.984308321 }],
  };
  for (const [name, [args, reac, u, util]] of Object.entries(was)) { const q = old(...args); q.reac.forEach((v, i) => near(v, reac[i], 1e-8, name + ' reaction')); near(q.u, u, 1e-8, name + ' movement'); for (const [k, v] of Object.entries(util)) near(q.util[k], v, 1e-8, name + ' ' + k); ok(q.c.drawn.length === (name === 'en' ? 15 : 17), name + ': its members, ' + q.c.drawn.map((r) => r.id + r.status)); }
}
{ // the words, and those of the rolled members and of the stair
  const st = [['ok', 'Passes the listed checks', 'Cumple las revisiones listadas'], ['partial', 'Passes what was checked', 'Cumple lo revisado'], ['not-checked', 'Not checked', 'Sin revisar'], ['fail', 'Over capacity', 'Sobre su capacidad']]; for (const [k, en, es] of st) ok(words.en['frame.des.st.' + k] === en && words['es-MX']['frame.des.st.' + k] === es, k);
  const CC = await load('curve-check/check.js'), RP = await load('curve-check/report.js'), { saidStatus, rowMaker, summary } = await load('aisc/strength.js'), R = rowMaker('LRFD'); R.limit('x', 'at', 'E', 0.4, 1); ok(saidStatus(summary(R.rows)) === 'ok', 'all looked at'); R.open('y', 'at', 'E', 'why'); ok(saidStatus(summary(R.rows)) === 'partial', 'one not looked at');
  const shape = { kind: 'I', d: 399, bf: 140, tw: 6.35, tf: 8.8, r: 10 }, sec = { A: 4955, Iy: 1.25e8, Iz: 3.99e6, J: 1.09e5 }, line = { L: 6000, runs: [{ kind: 'arc', s0: 0, s1: 6000, R: 20000, axis: 'strong', side: 1 }] }, c = (N) => CC.checkCurved({ shape, sec, mat: { fy: 345, fu: 450 }, method: 'LRFD', line, held: [0, 6000], feet: null, full: true, cases: [{ name: 'k', st: [0, 3000, 6000].map((s) => ({ s, N, Vy: 0, Vz: 1000, T: 0, My: 1e6, Mz: 0 })) }] });
  const slim = c(-1e5), text = RP.verdict(slim, say('en'), 'si'); ok(slim.summary.worst === null && slim.summary.main && /^Not checked: its main force has no check/.test(text) && !/Highest/.test(text), 'a rolled member pushed with a slender web has no figure: ' + text);
}
console.log(`${n - bad} of ${n} checks pass`); if (bad) process.exit(1);
