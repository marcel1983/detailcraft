#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-aisc-end-plates.mjs — end plates that carry a moment and are not prequalified (app/aisc/ep-moment.js, kinds-ep.js): the yield lines, the prying and the column's
 * flange against the worked examples of AISC Design Guide 39 (their numbers are given to three figures), then whole joints built by the app, turned, mirrored and with the moment
 * the other way, and what every one must keep to: no force passes without a row.
 *   node bin/test-detailcraft-aisc-end-plates.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const APP = path.join(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), 'public_html/assets/apps/detailcraft/dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
(await load('i18n.js')).init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const { Model, starterState } = await load('model.js'), { build } = await load('build.js'); await load('conn-all.js');
const X = await load('aisc/check.js'), K = await load('conn-kinds.js'), E = await load('aisc/ep-moment.js'), { IN, KIP } = await load('aisc/strength.js');
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL ' + m); } };
const near = (a, b, m, tol = 0.01) => ok(Number.isFinite(a) && Math.abs(a - b) <= tol * Math.abs(b), m + ': ' + a + ' for ' + b);
const KIN = KIP * IN, KSI = 6.894757, kNm = (kipin) => kipin * KIN / 1e6, kN = (k) => k * KIP / 1e3;
const inch = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, Array.isArray(v) ? v.map((x) => x * IN) : typeof v === 'number' ? v * IN : v]));
function joint(members, conn, { turn = 0, flip = false, design = {} } = {}) {
  const m = new Model(starterState()), ids = {}, c = Math.cos(turn * Math.PI / 180), s = Math.sin(turn * Math.PI / 180), P = ([x, y, z]) => { const v = flip ? -y : y; return [x * c - v * s + 1234, x * s + v * c - 777, z]; };
  for (const [k, o] of Object.entries(members)) m.change('m', (tx) => { ids[k] = tx.addMember({ material: 'A992', ...o, start: P(o.start), end: P(o.end), ...(o.type === 'column' ? { rotation: (flip ? -1 : 1) * (o.rotation || 0) + turn } : {}) }); });
  let id; m.change('c', (tx) => { const { refs, starts, ...rest } = conn, raw = { ...rest, ...Object.fromEntries(Object.entries(refs).map(([k, v]) => [k, ids[v]])) }; id = tx.addConnection(starts ? K.newOne(tx.s, raw) : raw); tx.setConnFields(id, { design: { method: 'LRFD', thread: 'N', fexx: 70 * KSI, deform: true, ...design } }); });
  const b = build(m.state), of = (i) => m.state.connections.find((x) => x.id === i);
  return { m, b, id, c: of(id), ids, check: (F, opt) => X.checkJoint(m.state, of(id), b, F, opt) };
}
const row = (r, id, place) => r.rows.find((q) => q.id === id && (!place || q.place === place) && q.status !== 'not-checked'), open = (r, why) => r.rows.some((q) => q.status === 'not-checked' && q.why === why);
const kips = (r, id, place, want, m, tol) => near(row(r, id, place)?.available / KIP, want, m, tol), kipin = (r, id, place, want, m, tol) => near(row(r, id, place)?.available / KIN, want, m, tol);
const left = (r) => r.rows.filter((q) => q.status !== 'ok').map((q) => [q.id, q.place, q.why || q.ratio?.toFixed(2)].join(' ')).join('; '), says = (r, k) => r.assume.some(([q]) => q === k);

// ---- the yield lines of the plate: the parameter Yp each example works out, in inches
for (const [ex, kind, want, q] of [
  ['5.2-1', 'f1', 93.9, { bp: 7, g: 3.5, pfi: 1.5, h: [15.6] }], ['5.2-2', 'f2', 114, { bp: 6, g: 3, pfi: 1.5, pb: 3, h: [15.6, 12.6] }], ['B.2-5', 'f3', 391, { bp: 11, g: 5, pfi: 2, pb: 3.5, h: [44.5, 41, 37.5] }],
  ['5.3-1', 'e11', 186, { bp: 8, g: 3, pfi: 1.75, pfo: 2.5, h: [26.3, 21.7] }], ['B.3-2', 'e11s', 233, { bp: 9, g: 5.75, pfi: 2, pfo: 2.75, de: 1.75, h: [26.5, 20.9] }], ['B.3-3', 'e12', 195, { bp: 8, g: 5, pfi: 1.75, pfo: 1.75, pb: 3, h: [25.5, 21.5, 18.5] }],
  ['B.3-4', 'e13', 333, { bp: 8, g: 5, pfi: 1.75, pfo: 1.75, pb: 3, h: [37.5, 33.5, 30.5, 27.5] }], ['B.3-5', 'e13s', 440, { bp: 8, g: 5, pfi: 1.75, pfo: 1.75, pb: 3, de: 1.25, h: [37.5, 33.5, 30.5, 27.5] }], ['B.3-7', 'e22s', 424, { bp: 8, g: 5.5, pfi: 2, pfo: 2, pb: 3, de: 1.75, h: [40.8, 37.8, 33.3, 30.3] }],
]) near(E.plateYp(kind, inch(q)) / IN, want, 'DG39 ' + ex + ', Yp', 0.006);

// ---- the bolts that pry: what each row keeps, in kips
{ const each = (ex, kind, q, { d, t, fnt, Tb }, want) => want.forEach((w, i) => { const o = E.teeOf(kind, i, inch(q)); if (w === null) return ok(o === null, ex + ' row ' + (i + 1) + ' does not pry'); near(E.pryRow({ ...o, t: t * IN, fy: 50 * KSI, d: d * IN, fnt: fnt * KSI, Tb: Tb * KIP }).Pq / KIP, w, 'DG39 ' + ex + ', Pq of row ' + (i + 1), 0.006); });
  each('B.2-1', 'f1', { bp: 7, g: 3.5, pfi: 1.5, tw: 0.3 }, { d: 7 / 8, t: 0.5, fnt: 90, Tb: 14.6 }, [41.6]);
  each('B.2-2', 'f2', { bp: 6, g: 3, pfi: 1.5, pb: 3, tw: 0.3 }, { d: 7 / 8, t: 5 / 8, fnt: 90, Tb: 14.6 }, [46.9, 44.8]);
  each('B.2-5', 'f3', { bp: 11, g: 5, pfi: 2, pb: 3.5, tw: 0.5 }, { d: 9 / 8, t: 1, fnt: 113, Tb: 80 }, [93, null, 92.6]);
  each('B.3-4', 'e13', { bp: 8, g: 5, pfi: 1.75, pfo: 1.75, pb: 3, de: 1.25, tw: 0.375 }, { d: 1, t: 0.75, fnt: 90, Tb: 51 }, [56.2, 58.1, null, 54.3]);
  each('B.3-7', 'e22s', { bp: 8, g: 5.5, pfi: 2, pfo: 2, pb: 3, de: 1.75, tw: 0.375 }, { d: 1, t: 0.75, fnt: 90, Tb: 51 }, [59.4, 57.8, 57.8, 51]);
  ok(E.pryRow({ w: 60, b: 20, most: 40, t: 8, fy: 345, d: 24, fnt: 620 }).over > 1, 'a bolt too near for its plate: the plate gives in shear'); near(E.snug('120', 22.225), 0.375, 'snug tight, 7/8 in.'); ok(E.snug('150', 20) === 0 && E.snug('120', 30) === 0, 'A490 and large bolts are pretensioned'); }

// ---- the column's flange (Appendix A)
near(E.columnYc({ ...inch({ bcf: 6.56, g: 3.5, h: [15.6], psi: 1.43 }), out: 0, stiff: true }) / IN, 91.2, 'DG39 5.2-1, Yc with a stiffener over the row');
{ const q = inch({ bcf: 14.6, g: 5.75, h: [26.5, 20.9], c: 5.52 }); near(E.columnYc({ ...q, out: 1 }) / IN, 202, 'DG39 5.3-2, Yc without stiffeners', 0.006); near(E.columnYc({ ...q, bcf: 13.5 * IN, out: 1, stiff: true, pso: 2.75 * IN, psi: 2 * IN }) / IN, 321, 'and with them', 0.006);
  const far = E.columnYc({ ...q, out: 1 }); ok(E.columnYc({ ...q, out: 1, top: 1.5 * IN }) < far && E.columnYc({ ...q, out: 1, top: 500 }) === far, 'near the end of the column it is weaker'); }

// ---- DG39 5.2-1 and B.2-1, built: W18x35 with one row, flush, on a W12x35 whose stiffeners stand for the cap plate
const COL = (profile, more = {}) => ({ type: 'column', profile, start: [0, 0, 0], end: [0, 0, 6000], ...more }), BEAM = (profile, more = {}) => ({ type: 'beam', profile, start: [0, 0, 3000], end: [7000, 0, 3000], ...more }), refs = { beam: 'b', column: 'c' }, G50 = 'A572 Gr 50', D78 = { boltD: 7 / 8 * IN, hole: 15 / 16 * IN }, D34 = { boltD: 3 / 4 * IN, hole: 13 / 16 * IN };
const flush = (d, tf, pfi) => (d - 2 * tf - 2 * pfi) * IN;   // the rows by the two flanges, one from the other
const EX21 = (tp, bolt) => ({ refs, type: 'endplate', end: 'start', params: { ...bolt, tp: tp * IN, width: 7 * IN, extTop: 0.525 * IN, extBottom: 0.525 * IN, rows: 2, pitch: flush(17.7, 0.425, 1.5), gauge: 3.5 * IN, weld: 0.25 * IN, plateGrade: G50, cstSides: 2, cstT: 0.5 * IN, cstWeld: 0.25 * IN, allowance: 45 } });
{ const J = joint({ c: COL('W12X35'), b: BEAM('W18X35') }, EX21(5 / 8, D34)), F = { M: kNm(800), N: kN(3.3), V: kN(25.8) }, r = J.check(F);
  near(row(r, 'epPlate')?.required / KIN, 829, '5.2-1: moment with the pull', 0.005); near(row(r, 'epPlate')?.available / KIN, 0.9 * 0.8 * 50 * 0.625 ** 2 * 93.9, 'the plate, 5-5'); ok(row(r, 'epBolts')?.note === 'ep-thick', 'a thick plate'); kipin(r, 'epBolts', 'bolts', 0.75 * 39.8 * 2 * 15.6, 'the bolts, 3-20');
  kips(r, 'boltsTogether', 'bolts', 35.9, 'the two lower bolts in shear, with the column\'s flange', 0.02); near(row(r, 'weld', 'weld-flange')?.required / KIP, 76.5, '0.60 of the flange', 0.01); kips(r, 'weld', 'weld-flange', 0.75 * 0.6 * 70 * 0.7071 * 0.25 * 1.5 * (12 - 0.3 - 2 * 0.402), 'its fillets, clear of the web and its rounds', 0.005);
  kips(r, 'tensionYield', 'beam-web', 102, 'the web beside the bolts', 0.01); near(row(r, 'weld', 'weld-web-pull')?.required / KIP, 67.8, 'the web\'s weld there', 0.01); near(row(r, 'webYielding', 'support')?.required / KIP, 48, 'the flange\'s force', 0.01); kips(r, 'panelZone', 'support', 102, 'the panel', 0.01);
  ok(!r.rows.some((q) => q.status === 'fail'), 'it holds: ' + left(r)); ok(says(r, 'ep-snug') && says(r, 'ep-kind-f1'), 'told how it was taken');
  const a = J.check({ M: kNm(533), N: kN(2.2), V: kN(17.2) }, { method: 'ASD' }); near(row(a, 'epPlate')?.required / KIN, 552, 'ASD, moment with the pull', 0.005); near(row(a, 'weld', 'weld-flange')?.required / KIP, 51, 'ASD, 0.40 of the flange', 0.01); ok(!a.rows.some((q) => q.status === 'fail'), 'ASD holds: ' + left(a));
  const t = joint({ c: COL('W12X35'), b: BEAM('W18X35') }, EX21(0.5, D78)).check(F); ok(row(t, 'epBolts')?.note === 'ep-thin', 'B.2-1: a thin plate'); kipin(t, 'epBolts', 'bolts', 975, 'the bolts with prying, 3-28', 0.012); }
// ---- B.2-2: two rows, flush, thin: the same plate on two pieces, each against the other
const RUN = (k, more = {}) => ({ a: { type: 'beam', profile: k, start: [0, 0, 0], end: [4000, 0, 0], ...more }, b: { type: 'beam', profile: k, start: [4000, 0, 0], end: [8000, 0, 0], ...more } }), SPL = (params) => ({ refs: { a: 'a', b: 'b' }, type: 'splice', aEnd: 'end', params: { spWay: 2, plateGrade: G50, allowance: 45, ...params } });
{ const at = (spPitch) => joint(RUN('W18X35'), SPL({ ...D78, spT: 5 / 8 * IN, spWidth: 6 * IN, spExt: 0, spRows: 4, spPitch, spGauge: 3 * IN, spWeld: 0.25 * IN })), J = at(4 * IN), r = J.check({ M: kNm(1500), V: kN(25.8) }), y = 2 * 3, pfi = (17.7 / 2 - 0.425 - y);
  // four rows at 4 in.: the pulled half has two at 6 and 2 in. from the middle. Table 5-3 by hand, its first row over s = 2.121 from the flange (pfi 2.425)
  const s2 = Math.sqrt(18) / 2, h = [17.7 / 2 - 0.2125 + 6, 17.7 / 2 - 0.2125 + 2], Yp = 3 * (h[0] / s2 + h[1] / s2) + 2 / 3 * (h[0] * (s2 + 3) + h[1] * (s2 + 1)) + 1.5;
  ok(pfi > s2, 'the first row is far from the flange'); kipin(r, 'epPlate', 'plate', 0.9 * 0.8 * 50 * 0.390625 * Yp, 'a splice, two rows flush, 5-5', 0.005); ok(open(r, 'ep-range-pb'), 'rows farther apart than the tests are told'); ok(!r.rows.some((q) => q.status === 'fail'), 'it holds: ' + left(r)); }
// ---- 5.3-2: four bolts, extended, with stiffeners on the plate and in a W14x99
const EX32 = (more = {}) => ({ refs, type: 'endplate', end: 'start', params: { boltD: 9 / 8 * IN, hole: 1.25 * IN, grade: 'A490', allowance: 60, tp: IN, width: 9 * IN, extTop: 4.5 * IN, extBottom: 4.5 * IN, rows: 4, pitch: 5.52 * IN, mid: (24.1 - 2 * 0.77 - 4) * IN, gauge: 5.75 * IN, weld: 3 / 8 * IN, plateGrade: G50, fJoint: 1, epsT: 0.5 * IN, epsL: 8 * IN, epsWeld: 3 / 8 * IN, cstSides: 2, cstT: 0.5 * IN, cstWidth: 6 * IN, cstClip: 1.375 * IN, cstWeld: 3 / 8 * IN, dblT: 3 / 8 * IN, ...more } });
{ const J = joint({ c: COL('W14X99'), b: BEAM('W24X84') }, EX32()), F = { M: kNm(7620), N: kN(20.4), V: kN(45.8) }, r = J.check(F), low = J.check({ ...F, M: kNm(7450) });
  near(row(r, 'epPlate')?.required / KIN, 7860, '5.3-2: moment with the pull', 0.005); kipin(r, 'epPlate', 'plate', 0.9 * 50 * 233, 'the plate, 1 in.', 0.01); ok(row(low, 'epBolts')?.note === 'ep-thick', 'thick'); kipin(low, 'epBolts', 'bolts', 0.75 * 112.3 * 2 * (26.465 + 20.945), 'the bolts', 0.01);
  near(row(r, 'epColFlange')?.available / KIN / 23.33, 376, 'the column\'s flange with stiffeners', 0.02); near(row(r, 'webYielding', 'support')?.required / KIP, 337, 'the flange\'s force', 0.01); near(row(r, 'tensionYield', 'stiffener')?.required / KIP, 100, 'what the stiffeners take', 0.03); kips(r, 'tensionYield', 'stiffener', 209, 'the stiffeners', 0.02);
  kips(r, 'tensionYield', 'beam-web', 169, 'the web beside the bolts', 0.01); kips(r, 'weld', 'weld-web-pull', 200, 'its weld', 0.01); kips(r, 'weld', 'weld-web-shear', 126 * 1.5, 'the weld for the shear', 0.01); kips(r, 'baseShear', 'beam-web', 155, 'the web beside it', 0.01); kips(r, 'boltsTogether', 'bolts', 203, 'the bolts in shear', 0.01);
  ok(row(r, 'weld', 'stiff-plate')?.status === 'ok' && row(r, 'weld', 'stiff-flange')?.status === 'ok' && !!row(r, 'stiffSlender', 'plate-stiffener'), 'the plate\'s stiffeners'); ok(says(r, 'ep-pretension') && says(r, 'ep-kind-e11s'), 'told how');
  const bare = joint({ c: COL('W14X99'), b: BEAM('W24X84') }, EX32({ cstSides: 0, dblT: 0 })).check(F); near(row(bare, 'epColFlange')?.available / KIN / 23.33, 237, 'without stiffeners', 0.01); ok(row(bare, 'epColFlange')?.status === 'fail', 'and it does not hold'); near(row(bare, 'webCrippling')?.available / KIP, 278, 'crippling', 0.02); near(row(bare, 'webYielding')?.available / KIP, 268, 'yielding, 3-46', 0.01); }

// ---- a miter: each plate leans by half the turn. By hand: the pull square to the plate is F cos, the depth along it d / cos, so the moment is the same; along the plate goes F sin
const MIT = (deg, params = {}) => [{ a: { type: 'beam', profile: 'W18X50', start: [-5000, 0, 3000], end: [0, 0, 3000] }, b: { type: 'beam', profile: 'W18X50', start: [0, 0, 3000], end: [4000 * Math.cos(deg * Math.PI / 180), 0, 3000 - 4000 * Math.sin(deg * Math.PI / 180)] } }, { refs: { a: 'a', b: 'b' }, type: 'mitre', aEnd: 'end', bEnd: 'start', params: { ...D78, tp: IN, rows: 4, mPitch: 0, plateGrade: G50, weld: 8, allowance: 45, extOuter: 15, extInner: 15, mWidth: 190, mGauge: 100, ...params } }];
{ const J = joint(...MIT(20)), r = J.check({ M: 150 }), d = 18 * IN, tf = 0.57 * IN, c = Math.cos(10 * Math.PI / 180), F = 150e6 / (d - tf); near(row(r, 'epPlate', 'plate')?.required, 150e6, 'a miter of 20 degrees: the moment'); near(row(r, 'mitreDiagonal', 'plate')?.required, F * Math.tan(10 * Math.PI / 180) * c, 'along the plate: F sin', 0.01);
  const w = [80, -80].map((V) => row(J.check({ V, M: 150 }), 'epPlate')?.required); near(Math.max(...w) - 150e6, 80e3 * Math.sin(10 * Math.PI / 180) * (d - tf) / c / 2, 'V sin of the angle, half the depth away', 0.02); near(Math.min(...w), 150e6, 'the other way it pushes, and is not counted'); }

// ---- the same answer turned, mirrored and with the moment the other way; and no force without a row
const digest = (r) => r.rows.map((q) => [q.id, q.place, q.status, q.why || '', q.ratio === null ? 0 : q.ratio, q.eq].join('|')).sort(), alike = (a, b) => a.length === b.length && a.every((x, i) => { const p = x.split('|'), q = b[i].split('|'); return p.every((v, k) => (k === 4 ? Math.abs(v - q[k]) < 2e-3 * Math.max(1, Math.abs(v)) : v === q[k])); });
const EP = (params, more = {}) => ({ refs, type: 'endplate', end: 'start', params: { ...D78, tp: IN, width: 200, plateGrade: G50, fJoint: 1, weld: 8, allowance: 45, gauge: 100, ...params }, ...more }), W21 = BEAM('W21X50'), y0 = 20.83 * IN / 2 - 0.535 * IN - 45;   // the first row 45 mm inside the flange
const KIN2 = {
  'one row, flush': [{ c: COL('W14X90'), b: W21 }, EP({ rows: 2, pitch: 2 * y0, extTop: 15, extBottom: 15 }), 'f1'], 'two rows, flush': [{ c: COL('W14X90'), b: W21 }, EP({ rows: 4, pitch: 80, mid: 2 * (y0 - 80), extTop: 15, extBottom: 15 }), 'f2'],
  'three rows, flush': [{ c: COL('W14X90'), b: W21 }, EP({ rows: 6, pitch: 70, mid: 2 * (y0 - 140), extTop: 15, extBottom: 15 }), 'f3'], 'one out, one in': [{ c: COL('W14X90'), b: W21 }, EP({ rows: 4, pitch: 90 + 0.535 * IN, mid: 2 * y0, extTop: 90, extBottom: 90 }), 'e11'],
  'with a stiffener': [{ c: COL('W14X90'), b: W21 }, EP({ rows: 4, pitch: 90 + 0.535 * IN, mid: 2 * y0, extTop: 90, extBottom: 90, epsT: 12 }), 'e11s'], 'two out, two in': [{ c: COL('W14X90'), b: W21 }, EP({ rows: 8, pitch: 80, pFlange: 90 + 0.535 * IN, mid: 2 * (y0 - 80), extTop: 170, extBottom: 170, epsT: 12 }), 'e22s'],
  'a splice': [RUN('W18X50'), SPL({ ...D78, spT: 20, spWidth: 190, spExt: 90, spRows: 6, spPitch: 120, spGauge: 100, spWeld: 8 }), 'e12'], 'a miter': [...MIT(30), 'f2'],
  'a sloped beam': [{ c: COL('W14X90'), b: { ...W21, end: [7000, 0, 4000] } }, EP({ rows: 4, pitch: 100, mid: 2 * (y0 - 100), extTop: 15, extBottom: 15 }), 'f2'], 'near the top': [{ c: COL('W14X90', { end: [0, 0, 3000 + 20.83 * IN / 2] }), b: W21 }, EP({ rows: 4, pitch: 80, mid: 2 * (y0 - 80), extTop: 0, extBottom: 15 }), 'f2'],
};
for (const [name, [ms, conn, kind]] of Object.entries(KIN2)) {
  const J = joint(ms, conn), F = [{ M: 150, V: 60 }, { M: -150, V: 60 }, { M: 150, N: 40 }, { M: 150, N: -200 }], base = F.map((f) => J.check(f)); ok(says(base[0], 'ep-kind-' + kind), name + ' is ' + kind + ': ' + base[0].assume.map(([k]) => k).filter((k) => k.startsWith('ep-kind')).join() + ' ' + left(base[0]));
  ok(base[0].rows.some((q) => q.id === 'epBolts' && q.ratio > 0) && base[0].rows.some((q) => q.id === 'epPlate' && q.ratio > 0) && (!conn.refs.column || base[0].rows.some((q) => q.id === 'epColFlange')), name + ': plate, bolts and column');
  if (!/slop|top|miter/.test(name)) ok(alike(digest(J.check({ M: 150 })), digest(J.check({ M: -150 }))) || !!conn.refs.column, name + ': the same upside down');
  for (const at of [{ turn: 37 }, { turn: 203 }, { flip: true, turn: 61 }]) { const K2 = joint(ms, conn, at); F.forEach((f, i) => ok(alike(digest(base[i]), digest(K2.check(f))), name + ' ' + JSON.stringify(at) + JSON.stringify(f) + ' is another answer')); }
  for (const f of [{ M: 1e5 }, { M: -1e5 }, { M: 100, N: 1e5 }, { M: 100, N: -1e5 }, { M: 100, V: 1e5 }, { M: 100, H: 1e5 }]) for (const method of ['LRFD', 'ASD']) ok(J.check(f, { method }).summary.status !== 'ok', name + ' lets ' + JSON.stringify(f) + ' pass (' + method + ')');
  for (const k of [1, 2, 4, 8]) { const a = J.check({ M: 30 * k }), z = J.check({ M: 60 * k }), of = (r) => Math.max(...r.rows.filter((q) => q.ratio !== null && q.id !== 'panelZone').map((q) => q.ratio)); ok(of(z) >= of(a) - 1e-9, name + ': more moment is never better'); }
}

// ---- a haunch under the beam: pushed, its flange is the other end of the lever; pulled, it is told
{ const HD = 250, HL = 500, d = 20.83 * IN, tf = 0.535 * IN, J = joint({ c: COL('W14X90'), b: W21 }, EP({ rows: 6, pitch: 90, mid: 300, extTop: 0, extBottom: 270, haunchD: HD, haunchL: HL, haunchTf: 14, haunchTw: 10, haunchBf: 165 })), r = J.check({ M: 250, V: 60 }), q = row(r, 'epBolts'), len = Math.hypot(HD, HL), th = 14 * len / HL, arm = d - tf / 2 + HD - th / 2;
  near(row(r, 'tensionYield', 'beam-web')?.required, 250e6 / arm, 'the moment over the lever to the haunch\'s flange', 0.01); near(row(r, 'compression', 'haunch-flange')?.required, 250e6 / arm * len / HL, 'along the haunch\'s flange', 0.01); near(row(r, 'webYielding', 'haunch-tip')?.required, 250e6 / arm * HD / HL, 'and across the beam at its tip', 0.01);
  ok(says(r, 'ep-haunch') && row(r, 'haunchSlender') && row(r, 'haunchWeb') && row(r, 'weld', 'weld-haunch-plate') && row(r, 'weld', 'weld-haunch-tip'), 'its web, slenderness and welds'); ok(open(J.check({ M: -250 }), 'ep-haunch-pulled'), 'a pulled haunch is told'); console.log(left(r), q?.ratio, J.b.problems.map((x) => x.text)); }
// ---- what the guide has no answer for is told, never passed
{ const of = (params, F = { M: 100 }, col = COL('W14X90')) => joint({ c: col, b: W21 }, EP({ rows: 4, pitch: 80, mid: 2 * (y0 - 80), extTop: 15, extBottom: 15, ...params })).check(F), told = (r, why, m) => ok(open(r, why) && r.summary.status !== 'ok', m + ': ' + left(r));
  told(of({ rows: 8, pitch: 80, pFlange: 90 + 0.535 * IN, extTop: 170, extBottom: 170 }), 'ep-kind', 'two rows out without a stiffener'); told(of({}, { M: 100, N: 600 }), 'ep-axial', 'mostly a pull'); told(of({ grade: 'A307' }), 'ep-bolt', 'A307 bolts'); told(of({ width: 200 }, { M: 100 }, COL('W14X90', { rotation: 90 })), 'ep-web', 'on the column\'s web'); told(of({ gauge: 190 }), 'ep-range-g', 'a wide gauge'); }

console.log('aisc end plates: ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
