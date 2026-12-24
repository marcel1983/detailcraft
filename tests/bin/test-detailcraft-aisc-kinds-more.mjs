#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-aisc-kinds-more.mjs — the kinds and ways that came later (app/aisc/kinds-more.js) checked to ANSI/AISC 360-22: a tee, a plate through a tube, angles welded to the
 * support, splices without plates, beam flanges welded to the column, plates over a girder, gussets with braces, a base plate with any rods. Against published values where there are
 * (AISC Companion v16.0; Design Guide 29, 2nd ed.), else against the formula worked out here by hand from the sizes given. Then what every one must keep to: the same answer turned and
 * mirrored, and no force let pass without a row.
 *   node bin/test-detailcraft-aisc-kinds-more.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const APP = path.join(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), 'public_html/assets/apps/detailcraft/dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
(await load('i18n.js')).init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const { Model, starterState } = await load('model.js'), { build } = await load('build.js'); await load('conn-all.js');
const X = await load('aisc/check.js'), K = await load('conn-kinds.js'), S = await load('aisc/solved.js'), { cleanDesign } = await load('conn-design.js'), { IN, KIP } = await load('aisc/strength.js');
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL ' + m); } };
const near = (a, b, m, tol = 0.01) => ok(Number.isFinite(a) && Math.abs(a - b) <= tol * Math.abs(b), m + ': ' + a + ' for ' + b);
const KIN = KIP * IN, kNm = (kipin) => kipin * KIN / 1e6, kN = (k) => k * KIP / 1e3;
/** A model from members and one connection; turn: about the vertical, degrees; flip: mirrored across the xz plane. */
function joint(members, conn, { turn = 0, flip = false, design = {} } = {}) {
  const m = new Model(starterState()), ids = {}, c = Math.cos(turn * Math.PI / 180), s = Math.sin(turn * Math.PI / 180), P = ([x, y, z]) => { const v = flip ? -y : y; return [x * c - v * s + 1234, x * s + v * c - 777, z]; };
  for (const [k, o] of Object.entries(members)) m.change('m', (tx) => { ids[k] = tx.addMember({ material: 'A992', ...o, start: P(o.start), end: P(o.end), ...(o.type === 'column' ? { rotation: (flip ? -1 : 1) * (o.rotation || 0) + turn } : {}) }); });
  const list = Array.isArray(conn) ? conn : [conn]; let id;
  for (const q of list) m.change('c', (tx) => { const { refs, starts, braces, ...rest } = q, raw = { ...rest, ...Object.fromEntries(Object.entries(refs).map(([k, v]) => [k, ids[v]])), ...(braces ? { braces: braces.map(([k, end]) => ({ id: ids[k], end })) } : {}) }; id = tx.addConnection(starts ? K.newOne(tx.s, raw) : raw); tx.setConnFields(id, { design: { method: 'LRFD', thread: 'N', fexx: 482.633, deform: true, ...design } }); });
  const b = build(m.state), of = (i) => m.state.connections.find((x) => x.id === i);
  return { m, b, id, c: of(id), ids, check: (F, opt) => X.checkJoint(m.state, of(id), b, F, opt) };
}
const row = (r, id, place) => r.rows.find((q) => q.id === id && (!place || q.place === place) && q.status !== 'not-checked');
const kips = (r, id, place, want, m, tol) => { const q = row(r, id, place); near(q ? q.available / KIP : NaN, want, m, tol); };
const kipin = (r, id, place, want, m, tol) => { const q = row(r, id, place); near(q ? q.available / KIN : NaN, want, m, tol); };
const COL = { type: 'column', profile: 'W14X90', start: [0, 0, 0], end: [0, 0, 5000] }, beam = (profile, more = {}) => ({ type: 'beam', profile, start: [0, 0, 3000], end: [7000, 0, 3000], ...more });
const A572 = 'A572 Gr 50', h34 = 13 / 16 * IN, h78 = 15 / 16 * IN, D34 = { boltD: 0.75 * IN, hole: h34 };

const open = (r, why) => r.rows.some((q) => q.status === 'not-checked' && q.why === why), input = (q, name) => q?.inputs.find(([k]) => k === name)?.[1];
const HSS = (profile, more = {}) => ({ type: 'column', profile, material: 'A500 Gr C', start: [0, 0, 0], end: [0, 0, 5000], ...more }), refs = { beam: 'b', column: 'c' };

// ---- Companion K.1: W16x50 on a WT5x24.5, L 11 1/2, four 3/4 A325-N at 3 in. from the support
const TEE = (more) => ({ refs, type: 'tee', end: 'start', params: { ...D34, tee: 'WT5X24.5', rows: 4, pitch: 3 * IN, edge: 1.25 * IN, colJoin: 2, weld: 0.25 * IN, gWeb: 3 * IN, plateGrade: 'A992', ...more } });
{ const J = joint({ c: HSS('HSS14X14X1/2'), b: beam('W16X50') }, TEE()), r = J.check({ V: kN(37) });
  kips(r, 'shearYield', 'tee-stem', 117, 'K.1 the stem, yielding'); kips(r, 'shearRupture', 'tee-stem', 79.5, 'K.1 the stem, rupture');
  near(row(r, 'plateThickMax', 'tee-stem')?.available / IN, 0.4375, 'K.1 the thickest stem (9-53)', 0.002); kips(r, 'weld', 'weld-support', 128, 'K.2 the flange welds, 1/4 in.', 0.01);
  ok(r.summary.status === 'ok', 'K.1 holds: ' + r.summary.status + ' ' + r.rows.filter((q) => q.status !== 'ok').map((q) => q.id + (q.why || '')));
  const a = J.check({ V: kN(24.7) }, { method: 'ASD' }); kips(a, 'shearYield', 'tee-stem', 78, 'K.1 the stem, ASD'); kips(a, 'weld', 'weld-support', 85.5, 'K.2 the welds, ASD', 0.01);
  ok(open(J.check({ V: 100, N: 50 }), 'force-n'), 'a pull on welded flanges is told'); ok(open(J.check({ V: 100, M: 5 }), 'force-m') , 'a moment on a tee is told');
  // the stem welded to the beam: no 9-53, so the weld at the flange has to be enough for the flange to bend (9-51)
  const w = joint({ c: HSS('HSS14X14X1/2'), b: beam('W16X50') }, TEE({ webWeld: 1 })).check({ V: kN(37) }), q = row(w, 'weldTurn'), T = J.b.byId.get(J.id + '.tee').profile, b = (T.bf / 2 - T.tw / 2 - T.r) / IN, tf = T.tf / IN, L = 11.5;
  near(q?.available / IN, Math.min(0.0155 * 50 * tf * tf / b * (b * b / L / L + 2), 0.625 * T.tw / IN), 'the least weld by 9-51', 0.01); ok(!row(w, 'plateThickMax'), 'and no rule of the bolts');
}
// ---- Companion K.7: a plate through an HSS4x4x1/8, 34.7 kips at the near wall for 19.8 kips at 3 in.
{ const J = joint({ c: HSS('HSS4X4X1/8', { material: 'A500 Gr C' }), b: beam('W12X14') }, { refs, type: 'sheartab', end: 'start', params: { ...D34, tubeWay: 2, tp: 0.25 * IN, rows: 3, pitch: 3 * IN, edge: 1.25 * IN, gap: 0.5 * IN, eh: 3 * IN, weld: 3 / 16 * IN, plateGrade: A572 } }), r = J.check({ V: kN(19.8) });
  near(row(r, 'wallShearYield', 'support')?.required / KIP, 34.7, 'K.7 the force at the near wall', 0.01); kips(r, 'wallShearYield', 'support', 59.1, 'K.7 the wall, yielding', 0.02); kips(r, 'wallShearRupture', 'support', 55, 'K.7 the wall, rupture', 0.02);
  ok(!row(r, 'wallMoment') && !row(r, 'wallSlender'), 'the wall does not give: no yield lines'); ok(open(J.check({ V: 50, N: 20 }), 'thru-pull'), 'a pull is told');
}
// ---- angles welded to the support by their toes (Manual, Eq. 8-18)
{ const J = joint({ c: HSS('HSS12X12X1/2'), b: beam('W16X50') }, { refs, type: 'clipangle', end: 'start', starts: 1 }), r = J.check({ V: 100 }), p = J.c.params, L = p.edge * 2 + (p.rows - 1) * p.pitch, w = J.b.welds.find((q) => q.conn === J.id), A = J.b.parts.find((q) => q.conn === J.id && q.profile.kind === 'L'), e = Math.max(A.profile.b, A.profile.h ?? 0);
  ok(!!w && J.b.problems.filter((q) => q.ref === J.id).length === 0, 'angles on a tube are built'); near(row(r, 'weld', 'weld-support')?.available, 2 * 0.75 * 0.6 * 482.633 * 0.70711 * w.size * L / Math.sqrt(1 + 12.96 * (Math.min(A.profile.b, A.profile.h ?? A.profile.b) / L) ** 2), 'the welds of two angles, by 8-18: leg ' + e, 0.01); ok(open(J.check({ V: 50, N: 20 }), 'force-n'), 'a pull on them is told'); }

// ---- splices without plates
const POST = (k, more = {}) => ({ a: { type: 'column', profile: k, start: [0, 0, 0], end: [0, 0, 3000], ...more }, b: { type: 'column', profile: k, start: [0, 0, 3000], end: [0, 0, 6000], ...more } }), SP = (params, starts) => ({ refs: { a: 'a', b: 'b' }, type: 'splice', aEnd: 'end', params, starts });
{ const J = joint(POST('W12X65'), SP({ spWay: 1, spDepth: 12, spThroat: 9 })), M = 60, N = 200, r = J.check({ V: 40, M, N }), k = J.b.byId.get(J.ids.a).profile, Af = k.bf * k.tf, F = M * 1e6 / (k.d - k.tf) + N * 1e3 * Af / k.area, w = row(r, 'weld', 'weld-flange');
  near(w?.required, F / (9 * k.bf), 'the flange force over the throat', 0.02); near(w?.available, 0.8 * 0.6 * 482.633, 'pulled: Table J2.5, 0.80', 0.01); near(row(r, 'baseTension', 'beam-flange')?.available, 0.75 * k.bf * 9 * 448.16, 'the flange beside the throat', 0.01);
  ok(!!row(r, 'boltShear', 'bolts-web'), 'the web plates take the shear'); ok(r.summary.status === 'ok', 'it holds: ' + r.rows.filter((q) => q.status !== 'ok').map((q) => q.id + q.why)); }
{ const J = joint(POST('W14X90'), SP({ spWay: 3 })), M = 200, V = 150, r = J.check({ V, M }), k = J.b.byId.get(J.ids.a).profile, h = J.b.byId.get(J.ids.a).cuts.find((q) => q.kind === 'access').h; near(row(r, 'tensionYield', 'beam-flange')?.required, M * 1e6 / (k.d - k.tf), 'flanges welded through: the moment over their lever', 0.01); near(row(r, 'tensionYield', 'beam-flange')?.available, 0.9 * 344.74 * k.bf * k.tf, 'and the flange itself governs', 0.01);
  near(row(r, 'shearYield', 'beam-web')?.available, 0.6 * 344.74 * (k.d - 2 * k.tf - 2 * h) * k.tw, 'the web between the access holes', 0.01); ok(!!row(r, 'boltShear', 'bolts-web') && r.summary.status === 'ok', 'it holds: ' + r.rows.filter((q) => q.status !== 'ok').map((q) => q.id + q.why)); }
{ const r = joint(POST('HSS8X8X1/2', { material: 'A500 Gr C' }), SP({ spWay: 1, spDepth: 10, spThroat: 7 })).check({ N: 300 }), w = row(r, 'weld', 'weld-member'); near(w?.required, 300e3 / (7 * 4 * (203.2 - 4 * 0.465 * IN)), 'a tube welded all round: the pull over the throat of its flats', 0.01); ok(r.summary.status === 'ok', 'it holds: ' + r.rows.filter((q) => q.status !== 'ok').map((q) => q.id + q.why)); }
{ const J = joint(POST('W12X65'), SP({ spWay: 2 }, 1)), push = J.check({ V: 50, N: -500 }), pull = J.check({ V: 50, N: 100 }); ok(push.summary.status === 'ok' && push.assume.some(([k]) => k === 'ep-contact'), 'end plates that push on each other: ' + push.rows.filter((q) => q.status !== 'ok').map((q) => q.id + q.why)); ok(!!row(pull, 'boltTension') && open(pull, 'ep-pull'), 'pulled apart: the bolts, and the plates told as not coded'); ok(!!row(J.check({ V: 50, M: 10 }), 'epPlate', 'plate'), 'a moment: by the end plate guide'); }

// ---- the beam's flanges welded to the column
{ const at = (params, F, d) => joint({ c: COL, b: beam('W18X50') }, { refs, type: 'moment', end: 'start', params: { flangeJoin: 1, weld: 8, ...params } }, { design: d }).check(F), F = { V: 100, M: 200 }, r = at({}, F, { pr: 0 }), d = 18 * IN, tf = 0.57 * IN, bf = 7.5 * IN, P = 200e6 / (d - tf);
  near(row(r, 'tensionYield', 'beam-flange')?.required, P, 'the moment over the lever of the flanges', 0.01); near(row(r, 'tensionYield', 'beam-flange')?.available, 0.9 * 344.74 * bf * tf, 'a flange, yielding', 0.01); near(row(r, 'panelZone', 'support')?.required, P, 'and at the panel zone', 0.01);
  near(row(r, 'flangeBending', 'support')?.available, 0.9 * 6.25 * 344.74 * (0.71 * IN) ** 2, 'the column flange, J10-1', 0.01); ok(r.summary.status === 'ok', 'it holds: ' + r.rows.filter((q) => q.status !== 'ok').map((q) => q.id + q.why));
  { const q = row(at({ cstSides: 2, dblT: 10, dblExt: 50 }, { V: 100, M: 400 }, { pr: 0 }), 'panelZone'); near(q?.available, 0.9 * 0.6 * 344.74 * 14.02 * IN * (0.44 * IN + 10 * 248.2 / 344.74), 'the doubler\'s steel, counted down to the column\'s, is in the panel zone', 0.01); } ok(at({ cstSides: 0 }, { V: 100, M: 400 }, { pr: 0 }).summary.status === 'fail', 'without them it fails'); }

// ---- plates over a girder
{ const G = { g: { type: 'beam', profile: 'W24X76', start: [0, -3000, 3000], end: [0, 3000, 3000], position: 'top' }, a: { type: 'beam', profile: 'W16X40', start: [-5000, 0, 3000], end: [0, 0, 3000], position: 'top' }, b: { type: 'beam', profile: 'W16X40', start: [0, 0, 3000], end: [5000, 0, 3000], position: 'top' } }, list = (params) => [{ type: 'sheartab', end: 'end', refs: { beam: 'a', column: 'g' } }, { type: 'sheartab', end: 'start', refs: { beam: 'b', column: 'g' } }, { type: 'beamplate', aEnd: 'end', bEnd: 'start', refs: { a: 'a', b: 'b', girder: 'g' }, params }];
  for (const plJoin of [0, 1]) { const J = joint(G, list({ plJoin, plBottom: 1, fpWeld: 8 })), r = J.check({ M: 90 }), top = J.b.byId.get(J.id + '.top').profile, lever = 16 * IN + top.t; near(row(r, 'tensionYield', 'plate-top')?.required, 90e6 / lever, (plJoin ? 'welded' : 'bolted') + ' plates: the moment over their lever', 0.01); near(row(r, 'tensionYield', 'plate-top')?.available, 0.9 * 248.2 * top.b * top.t, 'the plate, yielding', 0.01); ok(r.summary.status === 'ok', 'they hold: ' + r.rows.filter((q) => q.status !== 'ok').map((q) => q.id + q.why)); }
  ok(open(joint(G, list({ plJoin: 1, plBottom: 0 })).check({ M: 90 }), 'no-plate'), 'no plate below: told'); }

// ---- Design Guide 29, Example 5.1: 2L8x6x1 with fourteen 7/8 A325-X on a 1 in. gusset, 840 kips at 47.2 degrees
const FRAME = (profile, th, more = {}) => ({ c: { type: 'column', profile: 'W14X90', start: [0, 0, 0], end: [0, 0, 9000] }, b: { type: 'beam', profile: 'W21X83', start: [0, 0, 3000], end: [8000, 0, 3000], position: 'middle' }, d: { type: 'brace', profile, material: 'A36', start: [0, 0, 3000], end: [5000 * Math.sin(th * Math.PI / 180), 0, 3000 + 5000 * Math.cos(th * Math.PI / 180)], ...more } });
const CORNER = (params, starts) => ({ type: 'bracing', layout: 'corner', refs: { column: 'c', beam: 'b' }, braces: [['d', 'start']], params, starts });
{ const J = joint(FRAME('2L8x6x1x1LLBB', 47.2), CORNER({ tp: IN, plateGrade: A572, bolts: 7, brCols: 2, bracePitch: 3 * IN, braceGauge: 3 * IN, brColG: 3 * IN, braceEdge: 1.5 * IN, boltD: 0.875 * IN, hole: 15 / 16 * IN, brWb: 8, brTo: 0, brStitch: 1 }), { design: { thread: 'X' } }), r = J.check({ N: kN(840) }), one = (id, want, tol = 0.01) => near(2 * (row(r, id, 'brace')?.available || 0) / KIP, want, 'DG29 5.1 ' + id + ' of the two angles', tol);
  one('tensionYield', 849); one('tensionRupture', 879, 0.012); one('blockShear', 938); kips(r, 'boltsTogether', 'bolts', 856, 'DG29 5.1 the bolts with the gusset'); kips(r, 'blockShear', 'gusset', 855, 'DG29 5.1 block shear of the gusset', 0.015);
  const w = row(r, 'whitmore'); near((input(w, 'L_w') + input(w, 'L_{w,cut}')) / IN, 23.8, "DG29 5.1 Whitmore's width", 0.003);
  const e = r.rows.filter((q) => q.id === 'plateTogether' && q.place === 'gusset-edge')[0], push = J.check({ N: -kN(840) }); near(input(row(push, 'buckling'), 'K'), 0.5, 'held on two edges: K = 0.5'); ok(!!e && r.assume.some(([k]) => k === 'ufm') && r.assume.some(([k]) => k === 'brace-joint'), 'the uniform force method, and what is left for the beam, are said'); ok(!row(r, 'flangeBending', 'beam'), "a gusset over the beam's web does not bend its flange"); }
// ---- Design Guide 29, Example 5.9: a chevron, HSS8x8x1/2 with 289 kips at 45 degrees below a W27x114
{ const s = 4000, J = joint({ b: { type: 'beam', profile: 'W27X114', start: [-6000, 0, 6000], end: [6000, 0, 6000], position: 'middle' }, l: { type: 'brace', profile: 'HSS8X8X1/2', material: 'A500 Gr B', start: [0, 0, 6000], end: [-s, 0, 6000 - s] }, r: { type: 'brace', profile: 'HSS8X8X1/2', material: 'A500 Gr B', start: [0, 0, 6000], end: [s, 0, 6000 - s] } },
    { type: 'bracing', layout: 'mid', refs: { beam: 'b' }, braces: [['l', 'start'], ['r', 'start']], params: { tp: IN, plateGrade: A572, brLap: 12 * IN, brWeld: 5 / 16 * IN, brWb: 10 } }), r = J.check({ braces: { [J.ids.l]: -kN(289), [J.ids.r]: kN(289) } }), e = row(r, 'plateTogether', 'gusset-edge');
  near(input(e, 'V_r') / KIP, 408, 'DG29 5.9 the shear on the beam', 0.003); near(input(e, 'M_r') / KIN, 5560, 'DG29 5.9 the moment on it', 0.005); ok(Math.abs(input(e, 'P_r')) < 1, 'and no pull'); kips(r, 'weld', 'weld-tube', 334, 'DG29 5.9 the welds in the slot', 0.01);
  kips(r, 'tensionYield', 'brace', 559, 'DG29 5.9 the brace, yielding', 0.012); ok(!!row(r, 'plateTogether', 'gusset-middle'), 'the middle of the gusset is looked at'); near(input(row(r, 'buckling'), 'K'), 1.2, 'held on one edge: K = 1.2');
  ok(open(J.check({ braces: { [J.ids.l]: 100 } }), 'brace-force'), 'a brace without a force is told'); ok(open(J.check({ N: 100 }), 'brace-force'), 'one force for two braces is not taken for each');
  { const own = { ...J.c, extra: { braces: { [J.ids.l]: { P: -40 }, [J.ids.r]: { P: 40 } } } }, look = (F) => X.checkJoint(J.m.state, own, J.b, F); ok(open(look({ N: 5000 }), 'brace-n') && look({ N: 5000 }).summary.status !== 'ok', 'with forces on the braces, a case\'s N that names none is told, not dropped');
    ok(open(look({ braces: { [J.ids.l]: -40, [J.ids.r]: 40, m99: 300 } }), 'brace-gone'), 'a case with a force for a brace that is not there is told'); ok(!open(look({ braces: { [J.ids.l]: -40, [J.ids.r]: 40 } }), 'brace-gone') && !open(look({ braces: { [J.ids.l]: -40, [J.ids.r]: 40 } }), 'brace-n'), 'and nothing when every brace has its own'); }
  // forces given on the braces stand for a case; a case of its own wins; what is read is what is kept
  const c = { ...J.c, extra: { braces: { [J.ids.l]: { P: -400 }, [J.ids.r]: { P: 400 } } } }, all = X.checkCases(J.m.state, c, J.b, []); ok(all.cases.length === 1 && Math.abs(input(all.rows.find((q) => q.id === 'plateTogether' && q.place === 'gusset-edge'), 'V_r') - 800e3 * Math.SQRT1_2) < 5, "the braces' own forces are the case when none is typed");
  const d = cleanDesign({ cases: [{ name: 'W', braces: { [J.ids.l]: '5', '__proto__': 3, 'a b': 2, x: null } }] }); ok(JSON.stringify(d.cases) === JSON.stringify([{ name: 'W', braces: { [J.ids.l]: 5 } }]) && JSON.stringify(cleanDesign(d)) === JSON.stringify(d), 'braces of a case are read strictly: ' + JSON.stringify(d)); }

// ---- a base plate on any rods
{ const at = (profile, params, F, extra) => joint({ c: { type: 'column', profile, start: [0, 0, 0], end: [0, 0, 5000] } }, { type: 'baseplate', refs: { column: 'c' }, params: { width: 600, length: 600, thickness: 30, sx: 450, sy: 450, ...params }, ...(extra ? { extra } : {}) }, { design: { fc: 28 } }).check(F), one = (r) => row(r, 'boltTension', 'anchors')?.required;
  near(one(at('W12X65', {}, { N: 200, M: 20 })), 200e3 / 4 + 20e6 / (2 * 450), 'four rods pulled up with a moment', 1e-6);
  near(one(at('W12X65', { rodPattern: 2, rodNx: 3, rodNy: 2, sx: 225 }, { N: 200, M: 20 })), 200e3 / 6 + 20e6 * 225 / (4 * 225 * 225), 'two rows of three: each by its place', 1e-6);
  near(one(at('HSS8.625X0.322', { rodPattern: 3, rodN: 8, rodCircle: 450 }, { N: 200, M: 20 })), 200e3 / 8 + 20e6 * 225 / (4 * 225 * 225), 'eight on a circle', 1e-6);
  const odd = at('W12X65', { rodPattern: 4 }, { N: 200, M: 20 }, { rods: [{ x: 200, y: 200 }, { x: 200, y: -200 }, { x: -230, y: 0 }] }); ok(open(odd, 'base-uneven') && !row(odd, 'boltTension'), 'three rods as typed: told');
  const round = at('HSS8.625X0.322', { rodPattern: 3, rodN: 8, rodCircle: 450, bpRound: 1 }, { N: 200 }); ok(open(round, 'shape') && !row(round, 'plateBending') && row(round, 'weld', 'weld-column'), 'a round plate: told, its weld checked'); }

// ---- every way to hold a brace, and every way to the column: whole, or told why not; the same turned and mirrored; more force, no lower ratio
const same = (make, F, name) => { const list = [{}, { turn: 30 }, { turn: 90 }, { flip: true }].map((o) => { const J = make(o); return J.check(typeof F === 'function' ? F(J) : F); }), key = (r) => r.rows.map((q) => q.id + '@' + q.place + (q.status === 'not-checked' ? '?' + q.why : '')).sort().join(' ');
  for (const r of list.slice(1)) { ok(key(r) === key(list[0]), name + ': the same rows turned\n    ' + key(list[0]) + '\n    ' + key(r)); ok(Math.abs((r.summary.worst ?? 0) - (list[0].summary.worst ?? 0)) < 2e-3 * Math.max(1, list[0].summary.worst ?? 0), name + ': the same ratio turned: ' + list.map((q) => q.summary.worst)); } return list[0]; };
for (const [profile, params] of [['L4X4X3/8', {}], ['2L4x4x3/8x1/2', {}], ['2L4x4x3/8x1/2', { brJoin: 1 }], ['PL12X120', {}], ['PL12X120', { brJoin: 1 }], ['HSS4X4X1/4', {}], ['HSS5.563X0.258', {}], ['W8X31', {}], ['WT5X15', {}], ['C8X11.5', {}], ['C8X11.5', { brJoin: 1 }]]) for (const N of [120, -60]) {
  const name = profile + ' ' + JSON.stringify(params) + ' ' + N, steel = profile.startsWith('HSS4') ? 'A500 Gr C' : profile.startsWith('HSS') ? 'A500 Gr C' : 'A36', make = (o) => joint(FRAME(profile, 45, { material: steel }), CORNER(params, 1), o), r = make({}).check({ N }), J = make({}); if (!J.b.byId.get(J.id + '.gusset')) { ok(r.summary.status === 'not-checked', name + ' is not built, and said'); continue; }
  ok(!r.rows.some((q) => q.why === 'not-built' || q.why === 'kind' || q.why === 'number' || q.why === 'weld-lines' || q.why === 'bolts-apart'), name + ': ' + r.rows.filter((q) => q.why).map((q) => q.id + ' ' + q.why)); ok(r.summary.done > 8 && r.summary.worst > 0, name + ' has rows'); ok(r.rows.some((q) => q.place.startsWith('bolts') || q.place === 'weld-tube' || q.place === 'weld-brace'), name + ': its end is looked at');
  const more = make({}).check({ N: N * 2 }); ok(more.summary.worst > r.summary.worst - 1e-9, name + ': more force, no lower ratio');
}
for (const brTo of [0, 1, 2, 3, 4]) for (const N of [150, -150]) { const r = same((o) => joint(FRAME('HSS4X4X1/4', 45, { material: 'A500 Gr C' }), CORNER({ brTo, brGage: brTo === 2 ? 75 : 140 }, 1), o), { N }, 'to the column by ' + brTo + ' ' + N), places = r.rows.map((q) => q.place).join(' ');
  ok(brTo === 4 ? !/support/.test(places) : brTo ? /bolts-(support|gusset)/.test(places) : /weld-support/.test(places), 'way ' + brTo + ': ' + places); ok(!open(r, 'not-built'), 'way ' + brTo + ': all of it was found'); }
same((o) => joint({ c: COL, b: beam('W16X40') }, { type: 'tee', end: 'start', refs, starts: 1 }, o), { V: 100, N: 40 }, 'a tee');
same((o) => joint({ c: HSS('HSS8X8X1/2'), b: beam('W16X40') }, { type: 'sheartab', end: 'start', refs, starts: 1, params: { tubeWay: 2 } }, o), { V: 100 }, 'a plate through a tube');
same((o) => joint({ c: COL, b: beam('W18X50') }, { type: 'moment', end: 'start', refs, params: { flangeJoin: 1, weld: 8 } }, o), { V: 100, M: -200 }, 'welded flanges');

console.log('aisc kinds more: ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
