#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-curve-check.mjs — the strength check of rolled members (app/curve-check/) against examples worked out by hand, LRFD and ASD.
 *   node bin/test-detailcraft-curve-check.mjs
 *
 * The sections are made up, with round numbers, in inches and kips; every number compared was worked out apart from this code, equation by equation, and is written here as a figure.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), APP = path.join(ROOT, 'public_html/assets/apps/detailcraft/dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
const I18n = await load('i18n.js'); I18n.init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const X = await load('curve-check/section.js'), Ar = await load('curve-check/arch.js'), CC = await load('curve-check/check.js'), Set_ = await load('curve-check/settings.js'), FF = await load('curve-check/from-frame.js');
const Md = await load('model.js'), A = await load('analysis.js'), Sp = await load('curve-shape.js'), { olderModel } = await load('older-copy.js');

// every kind of row and every reason that comes up below has to have its text
const seen = new Set(), checkCurved = (q) => { const r = CC.checkCurved(q); for (const x of r.rows) { seen.add('ls.' + x.id.toLowerCase()); if (x.status === 'not-checked') seen.add('why.' + x.why); } for (const k of r.assume) seen.add('as.' + k); return r; };
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL ' + m); } };
const near = (a, b, m, rel = 1e-3) => ok(Math.abs(a - b) <= rel * Math.abs(b), m + ': ' + a + ', not ' + b);
const IN = 25.4, KIP = 4448.2216152605, KI = KIP * IN, KSI = 6.894757293168, G = 11200 * KSI;
const FY50 = { fy: 50 * KSI, fu: 65 * KSI };
// d 12, bf 8, tf 1/2, tw 0.32 in.; A 12, Ix 300, Iy 43, J 0.9
const shI = { kind: 'I', d: 12 * IN, bf: 8 * IN, tf: 0.5 * IN, tw: 0.32 * IN, r: 0 }, secI = { A: 12 * IN ** 2, Iy: 300 * IN ** 4, Iz: 43 * IN ** 4, J: 0.9 * IN ** 4 };
const row = (r, id) => r.rows.find((q) => q.id === id && q.status !== 'not-checked'), open = (r, id, why) => r.rows.some((q) => q.id === id && q.status === 'not-checked' && q.why === why);
const st = (L, n, f) => Array.from({ length: n + 1 }, (_, i) => { const s = L * i / n; return { s, N: 0, Vy: 0, Vz: 0, T: 0, My: 0, Mz: 0, ...f(s) }; });

console.log('an arch of an I-shape bent in the plane of its web: radius 300 in., 100 degrees, feet pinned, held at its quarter points');
{
  const R = 300 * IN, L = R * 100 * Math.PI / 180, S = X.sectionOf(shI, secI, FY50);
  near(S.G, G, 'G is 11 200 ksi'); near(Ar.archOf(R, L / R).rise, 0.233154, 'H / Ls');
  const q = (method, M, more = {}) => ({ shape: shI, sec: secI, mat: FY50, method, line: { L, runs: [{ kind: 'arc', s0: 0, s1: L, R, axis: 'strong', side: 1 }] }, held: [0, L / 4, L / 2, 3 * L / 4, L], feet: 'pinned', full: true, second: false, tight: false, cases: [{ name: '1', st: st(L, 8, () => ({ N: -60 * KIP, My: M * KI })) }], ...more });
  const a = checkCurved(q('LRFD', 400));
  near(row(a, 'archIn').Rn / KIP, 470.4435, 'in the plane: Pn, E3 with 0.55 Ld'); near(row(a, 'archIn').ratio, 0.1417102, 'and P / phi Pn'); ok(row(a, 'archIn').eq === 'E3-2', 'E3-2');
  near(row(a, 'archOut').Rn / KIP, 322.1161, 'out of it: Pn with Ko 1.334 and a quarter of the length'); near(row(a, 'archOut').inputs.find(([k]) => k === 'K_o')[1], 1.333817, 'Ko');
  near(row(a, 'bendX').Rn / KI, 2775.954, 'a moment that closes it: Mp with kf 0.997 (Cb 1.514)'); near(row(a, 'bendX').required / KI, 400 * 1.061704, 'and it grows by Bi');
  near(row(a, 'webPinch').Rn / KI, 17277.67, 'the web pinched between its flanges'); near(row(a, 'together').ratio, 0.3580619, 'all of it together (H1-1a)'); ok(row(a, 'together').eq === 'H1-1a', 'H1-1a');
  const o = checkCurved(q('LRFD', -400)); near(row(o, 'bendX').Rn / KI, 1605.588, 'a moment that opens it: Cb 0.648'); near(row(o, 'together').ratio, 0.4682016, 'together'); ok(!row(o, 'webPinch'), 'and nothing pinches the web');
  const b = checkCurved(q('ASD', 400)), c = checkCurved(q('ASD', -400));
  near(row(b, 'archIn').ratio, 0.2129905, 'ASD: P / (Pn / 1.67)'); near(row(b, 'together').ratio, 0.5468981, 'ASD: together, Bi with 1.6'); near(row(c, 'together').ratio, 0.7188024, 'ASD: the opening moment');
  ok(a.summary.status === 'ok' && a.summary.open === 0, 'everything checked and said: it is adequate ' + JSON.stringify(a.rows.filter((r) => r.status === 'not-checked').map((r) => [r.id, r.why])));
  near(row(checkCurved(q('LRFD', 400, { second: true })), 'bendX').required / KI, 400, 'forces of a second-order run do not grow again'); near(row(checkCurved(q('ASD', 400, { second: true })), 'bendX').required / KI, 400 * 1.102523, 'in ASD they do: the run was not made at 1.6 times the loads');
  const slim = checkCurved(q('LRFD', 400, { shape: { ...shI, tw: 0.3 * IN } })); ok(open(slim, 'compress', 'slender') && !row(slim, 'archIn') && slim.summary.status === 'not-checked', 'a web too thin for E3 is not checked in compression');
  // bent about its weak axis, very flat, it is stiff out of the plane and twists first: Fe of E4-2 with Cw 1421.69 in.6
  const wk = checkCurved({ ...q('LRFD', 0), line: { L, runs: [{ kind: 'arc', s0: 0, s1: L, R: 10 * R, axis: 'weak', side: 1 }] } });
  near(row(wk, 'archOut').Rn / KIP, 485.2837, 'an I on its side twists before it bends'); ok(row(wk, 'archOut').inputs.some(([k]) => k === 'L_cz'), 'and says the length it twists over');
  // what is not said is not checked, and then it is no pass
  const none = checkCurved(q('LRFD', 400, { held: null, feet: null, full: false }));
  ok(open(none, 'archIn', 'feet') && open(none, 'archOut', 'held') && open(none, 'ltb', 'held') && open(none, 'stability', 'chapter-c') && open(none, 'together', 'needs-rest') && none.summary.status === 'not-checked', 'nothing said: buckling is not checked');
  ok(row(none, 'sect') && row(none, 'bendX'), 'the section is, on its own');
  ok(open(checkCurved(q('LRFD', 400, { held: [L / 2] })), 'archOut', 'held-ends'), 'its ends have to be held too');
  ok(open(checkCurved(q('LRFD', 400, { held: null, heldWhy: 'moved' })), 'archOut', 'moved'), 'said for another length');
  ok(checkCurved(q('LRFD', 400, { cases: [] })).summary.status === 'not-checked' && open(checkCurved(q('LRFD', 400, { cases: [] })), 'all', 'no-cases'), 'no combinations');
  ok(open(checkCurved(q('LRFD', 400, { mat: null, matWhy: 'grade' })), 'all', 'grade'), 'a grade that is not known');
  ok(open(checkCurved(q('LRFD', 400, { shape: { ...shI, welded: true } })), 'all', 'section'), 'a welded section');
  ok(open(checkCurved(q('LRFD', 400, { tight: true })), 'bend', 'tight'), 'a bend tighter than usual');
  const hard = checkCurved(q('LRFD', 5000)); ok(hard.summary.status === 'fail' && hard.summary.governing.ratio > 1, 'too much is too much');
  const buckled = checkCurved(q('LRFD', 10, { cases: [{ name: '1', st: st(L, 8, () => ({ N: -1100 * KIP, My: 10 * KI })) }] })); ok(buckled.summary.status === 'fail' && Number.isFinite(row(buckled, 'together').ratio), 'more than the elastic load fails, with a number');
  const nan = checkCurved(q('LRFD', NaN)); ok(nan.summary.status === 'not-checked' && open(nan, 'all', 'number'), 'a force that is no number is not a pass');
  // flat, and very flat
  const flat = 60 * Math.PI / 180, th = 20 * Math.PI / 180;
  ok(Ar.inPlane(Ar.archOf(R, th), 'pinned', S.x.r).why === 'rise', 'under a tenth of the span it is no arch'); ok(Ar.inPlane(Ar.archOf(100 * IN, flat), 'fixed', S.x.r).why === 'snap', 'a short flat arch may snap through');
  // two spans that are one after the other: the sum of the runs
  const mixed = checkCurved({ ...q('LRFD', 400), line: { L, runs: [{ kind: 'line', s0: 0, s1: L / 8 }, { kind: 'arc', s0: L / 8, s1: L, R, axis: 'strong', side: 1 }] } });
  ok(open(mixed, 'archOut', 'mixed') && open(mixed, 'archIn', 'arch-runs') && mixed.rows.filter((r) => r.why === 'mixed' && r.id === 'archOut').length === 1, 'a stretch that is straight and bent');
}

console.log('the same section curved in plan: radius 480 in., 120 in. between its ends, a twist that grows 0.6 kip-in. an inch');
{
  const R = 480 * IN, L = 120 * IN, q = (method) => ({ shape: shI, sec: secI, mat: FY50, method, line: { L, runs: [{ kind: 'arc', s0: 0, s1: L, R, axis: 'weak', side: 1 }] }, held: [0, L], feet: null, full: true, second: false, tight: false, cases: [{ name: '1', st: st(L, 12, (s) => ({ My: 300 * KI, T: 0.6 * KIP * (s - L / 2) })) }] });
  const a = checkCurved(q('LRFD')), b = checkCurved(q('ASD'));
  near(row(a, 'flange').required / KI, 93.91304, 'the flange on its own: w L² / 8'); near(row(a, 'flange').Rn / KI, 400, 'its strength Fy tf bf² / 4');
  near(row(a, 'bendX').Rn / KI, 2549.910, 'F2-2'); near(row(a, 'together').ratio, 0.3626076, 'together, LRFD'); near(row(b, 'together').ratio, 0.5449993, 'and ASD'); ok(row(a, 'together').eq === 'DG33 7-38' && row(a, 'together').edition === 'AISC Design Guide 33', 'eq. 7-38 of the guide');
  near(row(a, 'shearY').required / KIP, 2 * 36 / 11.5, 'its flanges take the twist as shear'); ok(a.summary.status === 'ok', 'adequate');
  ok(open(checkCurved({ ...q('LRFD'), held: [0] }), 'flange', 'held-ends'), 'held against twist at one end only');
  near(Ar.ltbOut(Math.PI / 4), (1 - 1 / 16) ** 2, 'eq. 7-24'); ok(Ar.ltbOut(Math.PI / 8) === 1, 'up to a turn of pi / 8 nothing');
}

console.log('one flange as a beam over its holds');
{
  const w = 2, L = 1000, ho = 100, line = (n, l) => st(n * l, 40 * n, (s) => ({ T: ho * w * (s - n * l / 2) }));
  near(Ar.flangeMoments(line(1, L), [0, L], ho)(L / 2), w * L * L / 8, 'one span: w L² / 8', 1e-6); near(Ar.flangeMoments(line(1, L), [0, L], ho)(0), w * L * L / 12, 'its ends, held: w L² / 12', 1e-6);
  // two spans, each with its own twist
  const two = st(2 * L, 80, (s) => ({ T: ho * w * (s - L / 2) })).flatMap((p) => (Math.abs(p.s - L) < 1e-6 ? [p, { ...p, T: -ho * w * L / 2 }] : p.s > L ? [{ ...p, T: ho * w * (p.s - 1.5 * L) }] : [p]));
  const f = Ar.flangeMoments(two, [0, L, 2 * L], ho); near(f(L), w * L * L / 8, 'two spans: over the middle w L² / 8', 1e-6); near(f(L / 2), w * L * L / 16, 'and in the span w L² / 16', 1e-6);
  near(f(3 * L / 8), 9 * w * L * L / 128, 'the most in the span 9 w L² / 128', 1e-6);
}

console.log('a round tube, 8 in. by 1/4, radius 100 in., Fy 46: bending 200, shear 10, twist 150');
{
  const sh = { kind: 'CHS', D: 8 * IN, t: 0.25 * IN }, sec = { A: 6 * IN ** 2, Iy: 45 * IN ** 4, Iz: 45 * IN ** 4, J: 90 * IN ** 4 }, mat = { fy: 46 * KSI, fu: 62 * KSI }, L = 400 * IN, R = 100 * IN;
  const q = (method, kind = 'arc', more = {}) => ({ shape: sh, sec, mat, method, line: { L, runs: [{ kind, s0: 0, s1: L, R, axis: 'strong', side: 1 }] }, held: null, feet: null, full: true, second: false, tight: false, cases: [{ name: '1', st: st(L, 4, () => ({ My: 200 * KI, Vz: 10 * KIP, T: 150 * KI, ...more })) }] });
  const a = checkCurved(q('LRFD')), b = checkCurved(q('ASD'));
  near(row(a, 'bendX').Rn / KI, 592.3285, 'Mn with kz 0.857 for the wall that goes oval'); near(row(a, 'torsion').Rn / KI, 650.9871, 'Tn'); near(row(a, 'shearZ').Rn / KIP, 82.8, 'Vn');
  near(row(a, 'together').ratio, 0.5274339, 'together, LRFD (H3-6)'); near(row(b, 'together').ratio, 0.9078481, 'and ASD'); ok(row(a, 'together').eq === 'H3-6' && a.summary.status === 'ok', 'no buckling to check without compression');
  const h = checkCurved(q('LRFD', 'helix', { N: -20 * KIP })); ok(open(h, 'archIn', 'helix') && open(h, 'together', 'needs-rest') && row(h, 'sect') && h.summary.status === 'not-checked', 'a helix that is pressed: the section only');
}

console.log('rectangular tubes');
{
  const mat = { fy: 50 * KSI, fu: 62 * KSI }, sh = (h, b, t) => ({ kind: 'RHS', h: h * IN, b: b * IN, t: t * IN, ro: 2 * t * IN }), sec = (A_, I1, I2, J) => ({ A: A_ * IN ** 2, Iy: I1 * IN ** 4, Iz: I2 * IN ** 4, J: J * IN ** 4 });
  const S = X.sectionOf(sh(8, 4, 0.25), sec(5.5, 45, 15, 36), mat);
  near(X.curveOf(S, 'strong', 50 * IN).kz, 0.962040, 'the wall bent out of its plane (6-29)');
  // C = 2 (B - t)(H - t) t - 4.5 (4 - pi) t^3 = 14.472; Tn = 0.6 x 50 x C
  near(X.torsion(S, 100).Rn / KI, 30 * (2 * 3.75 * 7.75 * 0.25 - 4.5 * (4 - Math.PI) / 64), 'H3-1');
  const thin = X.sectionOf(sh(8, 8, 0.2), sec(6, 60, 60, 95), mat); ok(thin.why.comp === 'slender' && thin.why.bend.x === 'slender', 'a wall of 37 times its thickness, past 33.7');
}

console.log('what is said for it, from a file nobody can trust');
{
  const c = Set_.cleanCurved({ method: 'ASD', full: 1, x: 2, members: { m1: { len: 5000, start: true, at: [2500, 'x', NaN, 9000, 2500, 0.5], feet: 'other' }, m2: { len: 'a', start: true }, __proto__: { len: 1 }, m3: { len: 100 }, m4: null } });
  ok(JSON.stringify(c) === JSON.stringify({ method: 'ASD', members: { m1: { len: 5000, start: true, at: [2500] } } }), JSON.stringify(c));
  ok(Set_.cleanCurved({ method: 'LRFD', members: [] }) === null && Set_.cleanCurved('x') === null && Set_.cleanCurved({ members: JSON.parse('{"__proto__":{"len":10,"start":true},"constructor":{"len":10,"start":true}}') }) === null, 'nothing said is nothing kept');
  const s = Set_.setHeld(null, 'm1', { start: true, end: true, at: [1000] }, 4000); ok(JSON.stringify(Set_.heldOf(s, 'm1', 4000).held) === '[0,1000,4000]' && Set_.heldOf(s, 'm1', 4200).why === 'moved' && Set_.heldOf(s, 'constructor', 1).held === null, 'they are of one length');
  ok(Set_.setHeld(s, 'm1', null, 4000) === null, 'and can be taken away');
}

console.log('in a model');
{
  const m = new Md.Model(); let id, straight;
  const c = { kind: 'runs', runs: [{ R: 9000, a: 100, axis: 'strong', side: 1 }] };
  m.change('x', (tx) => { id = tx.addMember({ type: 'beam', profile: 'W12x40', material: 'A992', position: 'middle', ...Sp.placeAt(c, [0, 0, 1000], [Math.cos(50 * Math.PI / 180), 0, Math.sin(50 * Math.PI / 180)], [-Math.sin(50 * Math.PI / 180), 0, Math.cos(50 * Math.PI / 180)]), curve: c }); straight = tx.addMember({ type: 'beam', profile: 'W12x40', material: 'A992', start: [0, 5000, 1000], end: [6000, 5000, 1000] }); });
  const b = m.member(id), W = Sp.lineOfMember(b), top = W.at(W.dev / 2).p, up = W.at(W.dev / 2);
  ok(top[2] > b.start[2] + 1000, 'an arch that stands');
  const settings = (curved, more = {}) => A.cleanAnalysis({ ...A.ANALYSIS_DEFAULTS((k) => k), supports: [b.start, b.end, [0, 5000, 1000], [6000, 5000, 1000]].map((at) => ({ at, fix: [true, true, true, true, false, true] })), cases: [{ id: 'D', name: 'D', kind: 'dead', selfWeight: 1, loads: [{ type: 'udl', member: id, dir: 'Z', w: -10 }] }], combos: [{ id: 'S', name: '1.4D', factors: [{ case: 'D', f: 1.4 }], limit: 'strength', clause: 'ASCE 7-22 2.3.1' }, { id: 'A', name: 'ASD D', factors: [{ case: 'D', f: 1 }] }], ...(curved ? { curved } : {}), ...more });
  const plain = settings(null); ok(!('curved' in plain), 'without anything said the settings are as they were');
  const go = (cv, more) => { m.change('a', (tx) => { tx.s.analysis = settings(cv, more); }); const r = A.analyse(m.state, m.state.analysis); return { r, k: FF.checkRolled(m.state, r.frame, r.sol) }; };
  const one = go(null); ok(one.k.members.length === 1 && one.k.members[0].id === id && one.k.method === 'LRFD', 'the straight beam is not one of them');
  ok(one.k.members[0].res.summary.status === 'not-checked' && open(one.k.members[0].res, 'archIn', 'feet'), 'the feet have to be said');
  ok(JSON.parse(m.toJSON()).version === Md.VERSION_CURVED, 'a member of runs is the newer file');
  const j = FF.jointsAlong(one.r.frame, id); ok(j.start && j.end && !j.at.length, 'its supports are its joints');
  const said = Set_.setHeld({ full: true }, id, { start: true, end: true, at: [0.25, 0.5, 0.75].map((f) => f * W.dev), feet: 'pinned' }, W.dev), two = go(said).k.members[0].res;
  ok(two.summary.status === 'ok', 'said: it is checked whole ' + JSON.stringify(two.rows.filter((q) => q.status === 'not-checked').map((q) => [q.id, q.why])));
  // the thrust at the feet: horizontal and vertical by balance, and the line there leans 50 degrees
  const w = 1.4 * 10, V = w * W.dev / 2; ok(row(two, 'archIn').required > V * Math.sin(50 * Math.PI / 180), 'the axial force has the vertical part of the reaction in it');
  const three = go({ ...said, method: 'ASD' }).k; ok(three.method === 'ASD' && three.members[0].res.rows.every((q) => q.status === 'not-checked' || q.vars.case === 'ASD D'), 'ASD reads the ASD combinations');
  // the report and its words
  const Rep = await load('curve-check/report.js'), missing = new Set(), t = (k, v) => { const w = I18n.t(k, v); if (!w || w === k) missing.add(k); return w; }, o = { ...one.k, t, date: '2026-01-01', name: 'x' };
  for (const set of ['si', 'us']) { const csv = Rep.rolledCsv({ ...o, set }), pdf = Rep.rolledPdf({ ...o, set }); ok(csv.includes('AISC Design Guide 33') && /not checked/i.test(csv) && !/NaN|undefined|Infinity/.test(csv), set + ': the table'); ok(pdf.bytes.length > 2000 && !pdf.missing, set + ': the sheets, every letter there'); }
  for (const l of ['en', 'es-MX', 'es-ES']) { const T = JSON.parse(fs.readFileSync(path.join(APP, 'lang/' + l + '.json'), 'utf8')), no = [...seen].filter((k) => !T['curve.chk.' + k]); ok(seen.size > 30 && !no.length, l + ': a text for each of ' + seen.size + ': ' + no); }
  ok(!missing.size, 'no text missing: ' + [...missing]);
  // a load that sags it opens or closes: the sign of closing is that of the side the center is on
  const near0 = one.r.frame.bent.get(id), ln = FF.lineOf(near0.W).runs[0]; ok(ln.side === -1 && up.out[1] === 1 && Math.abs(ln.R - 9000) < 1e-6, 'the center is under it');
  // saved, opened and copied for 0.10
  const again = Md.readModel(m.toJSON());
  const bare = new Md.Model(); bare.change('b', (tx) => { tx.addMember({ type: 'beam', profile: 'W12x40', material: 'A992', start: [0, 0, 0], end: [6000, 0, 0] }); tx.s.analysis = settings(null); });
  const before = JSON.parse(bare.toJSON()).version; bare.change('b', (tx) => { tx.s.analysis = settings({ full: true }); }); ok(before < Md.VERSION_CURVED && JSON.parse(bare.toJSON()).version === Md.VERSION_CURVED, 'only a model that says something is the newer file');
  const old = olderModel(bare, { built: null, marks: null }); ok(old.model && !old.model.state.analysis.curved && bare.state.analysis.curved, 'and the copy for 0.10 is without it');
  bare.undo(); ok(!bare.state.analysis.curved, 'undo');
}
console.log((fail ? 'FAIL ' : 'ok ') + pass + ' passed, ' + fail + ' failed'); process.exit(fail ? 1 : 0);
