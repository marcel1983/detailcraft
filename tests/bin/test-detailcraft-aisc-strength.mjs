#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-aisc-strength.mjs — the strengths of app/aisc/ against worked examples: the AISC Companion v16.0 to the Manual (Example numbers J, K, II.A)
 * and AISC Design Guides 1, 24 and 29. The published numbers are in US units with three significant figures: kips, inches, ksi. Tolerance 0.6 % unless said
 * (the examples round at every step). The few with no published example are worked by hand here and say "by hand".
 *   node bin/test-detailcraft-aisc-strength.mjs
 */
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const APP = path.join(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), 'public_html/assets/apps/detailcraft/dev');
const load = (f) => import(pathToFileURL(path.join(APP, 'aisc', f)).href);
const { S, available, rowMaker, summary, KSI, IN, KIP, editionOf } = await load('strength.js'), M = await load('materials.js');
const B = await load('bolts.js'), L = await load('elements.js'), G = await load('boltgroup.js'), W = await load('weldgroup.js'), P = await load('prying.js'), H = await load('hss.js'), Q = await load('base.js'), F = await load('flange-forces.js'), U = await load('gusset.js');
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL ' + m); } };
const near = (a, b, m, tol = 0.006) => ok(Number.isFinite(a) && Math.abs(a - b) <= tol * Math.abs(b), m + ': ' + a + ' for ' + b);
const kips = (s) => [available('LRFD', s) / KIP, available('ASD', s) / KIP];
const both = (s, l, a, m, tol) => { const [x, y] = kips(s); near(x, l, m + ' LRFD', tol); near(y, a, m + ' ASD', tol); };
const kipin = (s, l, a, m, tol) => { near(available('LRFD', s) / KIP / IN, l, m + ' LRFD', tol); near(available('ASD', s) / KIP / IN, a, m + ' ASD', tol); };
const A325N = M.boltStress('A325', { d: 0.75 * IN, thread: 'N' }), d34 = 0.75 * IN, h1316 = 13 / 16 * IN;

// ---- bolts
both(B.boltShear({ d: d34, stress: A325N, planes: 1 }), 17.9, 11.9, 'II.A-17A ¾ A325-N, one plane');
both(B.boltTension({ d: d34, stress: A325N }), 29.9, 19.9, 'J.5 ¾ A325 in tension');
both(B.tearout({ lc: 1.25 * IN - h1316 / 2, t: 0.25 * IN, fu: 65 * KSI }), 12.4, 8.23, 'II.A-17A end bolt of PL¼, lev 1¼');
both(B.bearing({ d: d34, t: 0.25 * IN, fu: 65 * KSI }), 22.0, 14.6, 'II.A-17A inner bolts of PL¼');
both(B.bearing({ d: d34, t: 0.38 * IN, fu: 65 * KSI }), 33.4, 22.2, 'II.A-17A web of the W16×50');
{ const Tb = B.pretension('120', d34); near(Tb / KIP, 28, 'Table J3.1 ¾ Group 120'); const s = B.slip({ Tb }); both(s, 9.49, 6.33, 'J.5 slip of a bolt, class A');
  near(B.ksc({ T: 72 * KIP, Tb, n: 8, method: 'LRFD' }), 0.716, 'J.5 ksc LRFD'); near(B.ksc({ T: 48 * KIP, Tb, n: 8, method: 'ASD' }), 0.716, 'J.5 ksc ASD');
  near(8 * kips(s)[0] * 0.716, 54.4, 'J.5 eight bolts with ksc LRFD'); near(8 * kips(s)[1] * 0.716, 36.3, 'J.5 with ksc ASD');
  ok(B.pretension('A307', d34) === null && B.pretension('120', 24) === 205000 && B.pretension('150', 24) === 257000, 'Table J3.1M, and none for A307'); }
{ // J3-3a by hand: Fnt 90, Fnv 54 ksi, frv 25 ksi → 1.3·90 − 90/(0.75·54)·25 = 61.44 ksi
  const s = B.boltBoth({ d: d34, stress: A325N, frv: 25 * KSI, method: 'LRFD' }); near(s.Rn / B.area(d34) / KSI, 61.444, "F'nt by hand", 1e-4);
  near(B.boltBoth({ d: d34, stress: A325N, frv: 16 * KSI, method: 'ASD' }).Rn / B.area(d34) / KSI, 1.3 * 90 - 2 * 90 / 54 * 16, "F'nt ASD by hand", 1e-4);
  near(B.boltShear({ d: d34, stress: A325N, long: 40 * IN }).Rn / B.boltShear({ d: d34, stress: A325N }).Rn, 0.833, 'over 38 in.', 1e-6);
  near(B.boltShear({ d: d34, stress: A325N, filler: 0.5 * IN }).Rn / B.boltShear({ d: d34, stress: A325N }).Rn, 0.9, 'a ½ in. filler (J5.2a)', 1e-6); }
ok(B.holeKind(d34, { d: h1316 }) === 'std' && B.holeKind(d34, { d: 0.9375 * IN }) === 'over' && B.holeKind(d34, { d: h1316, slot: { run: 3 / 16 * IN } }) === 'short' && B.holeKind(d34, { d: h1316, slot: { run: IN } }) === 'long' && B.holeKind(20, { d: 22 }) === 'std' && B.holeKind(20, { d: 24 }) === 'over' && B.holeKind(20, { d: 27 }) === null, 'the kinds of hole, Tables J3.3 and J3.3M');
{ // the clear distance: straight, to the next hole, and on a slanted edge the least across the bolt
  const box = (x0, y0, x1, y1) => { const c = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]; return c.map((p, i) => [p, c[(i + 1) % 4]]); }, h = [{ x: 0, y: 0, d: 20 }, { x: 0, y: 70, d: 20 }], sh = { edges: box(-30, -40, 30, 110), holes: h };
  near(B.clear(sh, h[0], [0, -1], 18).lc, 30, 'to the edge', 1e-6); near(B.clear(sh, h[0], [0, 1], 18).lc, 50, 'to the next hole', 1e-6);
  for (const a of [17, 90, 143, 251]) { const c = Math.cos(a * Math.PI / 180), s = Math.sin(a * Math.PI / 180), R = (p) => [p[0] * c - p[1] * s, p[0] * s + p[1] * c], hr = h.map((q) => ({ ...q, x: R([q.x, q.y])[0], y: R([q.x, q.y])[1] })), e = sh.edges.map(([p, q]) => [R(p), R(q)]); near(B.clear({ edges: e, holes: hr }, hr[0], R([0, -1]), 18).lc, 30, 'turned ' + a, 1e-6); near(B.clear({ edges: e.map(([p, q]) => [[-p[0], p[1]], [-q[0], q[1]]]), holes: hr.map((q) => ({ ...q, x: -q.x })) }, { ...hr[0], x: -hr[0].x }, [-R([0, 1])[0], R([0, 1])[1]], 18).lc, 50, 'mirrored ' + a, 1e-6); }
  const cut = B.clear({ edges: [[[-100, -140], [100, 60 - 100 + 100]]], holes: [h[0]] }, h[0], [0, -1], 18); ok(cut.lc < 40 - 10 && cut.to === 'edge', 'a slanted edge counts at the bolt\'s nearer side: ' + cut.lc);
  const sl = { x: 0, y: 0, d: 20, slot: { run: 10, angle: 90 } }; near(B.clear({ edges: box(-30, -40, 30, 110), holes: [sl] }, sl, [0, -1], 18).lc, 25, 'from a slot\'s end', 1e-6); }

// ---- bolt groups (inches)
const col = (n, cols = 1, g = 3, s = 3) => Array.from({ length: n * cols }, (_, i) => [(Math.floor(i / n) - (cols - 1) / 2) * g, (i % n - (n - 1) / 2) * s]);
near(G.instant(col(4), [0, -1], -1.5).C, 3.54, 'II.A-17A C, 4 bolts e 1½'); near(G.instant(col(3), [0, -1], -1.5).C / 3, 0.823, 'K.6 C/n, 3 bolts e 1½'); near(G.instant(col(4, 2), [0, -1], -10.5).C, 2.33, 'II.A-19A C, 2×4 e 10½'); near(G.instant(col(4, 2), [0, 0], 1).Cm, 26.0, "II.A-19A C'");
{ const p = col(6, 2, 5.5), a = 15 * Math.PI / 180; near(G.instant(p, [0, -1], -16).C, 3.55, 'II.A-24 C, 2×6 e 16'); near(G.instant(p, [Math.sin(a), -Math.cos(a)], -14 * Math.cos(a)).C, 4.05, 'II.A-24 at 15°'); near(1 / G.elastic(p, [0, -1], -16).most * 24.3, 69.0, 'II.A-25 elastic');
  for (const t of [30, 77, 200]) { const c = Math.cos(t * Math.PI / 180), s = Math.sin(t * Math.PI / 180), R = ([x, y]) => [x * c - y * s, x * s + y * c]; near(G.instant(p.map(R), R([0, -1]), -16).C, G.instant(p, [0, -1], -16).C, 'the same group turned ' + t, 1e-6); near(G.instant(p.map(R).map(([x, y]) => [-x, y]), [-R([0, -1])[0], R([0, -1])[1]], 16).C, G.instant(p, [0, -1], -16).C, 'and mirrored', 1e-6); }
  const q = G.instant(p, [3, -10], -40); let X = 0, Y = 0, Mo = 0; q.v.forEach((v, i) => { X += v[0]; Y += v[1]; Mo += p[i][0] * v[1] - p[i][1] * v[0]; }); ok(Math.abs(X - 3) < 1e-6 && Math.abs(Y + 10) < 1e-6 && Math.abs(Mo + 40) < 1e-5, 'the bolts\' forces hold the load'); ok(G.instant([[0, 0]], [0, -1], 5) === null && G.elastic([[0, 0]], [0, -1], 5) === null, 'one bolt holds no moment'); }

// ---- welds
{ const s = W.line({ length: 27 * IN, w: 3 / 16 * IN, n: 2, fexx: 70 * KSI }); near(s.Rn / KIP, 274, 'J.1 two 3/16 × 27 in.'); both(s, 206, 137, 'J.1'); near(W.endLoaded(27, 3 / 16), 0.912, 'J.1 β'); ok(W.endLoaded(27, 0.27) === 1 && Math.abs(W.endLoaded(400, 1) - 0.45) < 1e-9, 'β 1 up to 100 w, 180 w over 300 w');
  const c = [[[0, 0], [5, 0]], [[0, 0], [0, 10]], [[0, 10], [5, 10]]].map(([a, b]) => ({ a: a.map((v) => v * IN), b: b.map((v) => v * IN), w: 0.375 * IN, n: 1 })), x = 8.75 * IN, f = (deg) => { const r = deg * Math.PI / 180; return W.instant(c, [-Math.sin(r), -Math.cos(r)], -x * Math.cos(r), 70 * KSI).Rn / KIP; };
  near(0.75 * f(0), 84.8, 'II.A-26 C shape'); near(0.75 * f(75), 155, 'II.A-26 at 75°'); near(0.75 * 0.6 * 70 * KSI / W.elastic(c, { Fy: -KIP, Mz: -x * KIP }).most, 47.2, 'II.A-27 elastic');
  near(W.matchThickness({ w: 3 / 16 * IN, n: 2, fexx: 70 * KSI, fu: 65 * KSI }) / IN, 6.19 * 3 / 65, 'Eq. 9-7: 6.19 D/Fu'); near(W.line({ length: 100, w: 6, fexx: 480, angle: 90 }).Rn / W.line({ length: 100, w: 6, fexx: 480 }).Rn, 1.5, 'square to the force', 1e-9);
  // by hand: one vertical line 200 long, throat 10·0.7071, pulled 1000 N at 50 above its middle, out of its plane: 1000/A + M·100/I
  const l = [{ a: [0, 0], b: [0, 200], w: 10, n: 1 }], A = 2000 * Math.SQRT1_2; near(W.elastic(l, { Fz: 1000, Mx: 50000 }).most, 1000 / A + 50000 * 100 / (A * 200 * 200 / 12), 'a line bent out of its plane', 1e-9); ok(W.elastic(l, { My: 100 }) === null, 'a line alone holds no moment across itself');
  ok(Math.abs(W.minFillet(6) - 3.175) < 1e-9 && Math.abs(W.minFillet(13) - 4.7625) < 1e-9 && Math.abs(W.minFillet(19) - 6.35) < 1e-9 && Math.abs(W.minFillet(25) - 7.9375) < 1e-9 && Math.abs(W.minThroat(25) - 7.9375) < 1e-9, 'Tables J2.3, J2.4'); }

// ---- elements: II.A-17A plate ¼ × 11½ with 4 rows at 3, lev 1¼, leh 1½; W-shape elements of II.A-11A and II.A-19A
const plate = (w, h, pts, t) => { const c = [[0, 0], [w, 0], [w, h], [0, h]].map((p) => p.map((v) => v * IN)); return { edges: c.map((p, i) => [p, c[(i + 1) % 4]]), holes: pts.map(([x, y]) => ({ x: x * IN, y: y * IN, d: h1316 })), t: t * IN }; };
{ const p = plate(4.5, 11.5, [0, 1, 2, 3].map((i) => [3, 1.25 + 3 * i]), 0.25), fy = 50 * KSI, fu = 65 * KSI; p.edges = p.edges.filter((e) => e[0][0] || e[1][0]);   // its welded edge is not free
  both(L.grossShear({ A: 0.25 * 11.5 * IN ** 2, fy }), 86.4, 57.6, 'II.A-17A plate yielding'); both(L.netShear({ A: 0.25 * (11.5 - 4 * 0.875) * IN ** 2, fu }), 58.5, 39.0, 'II.A-17A plate rupture');
  const b = L.blockPaths(p, p.holes, [0, -1], { t: p.t, fy, fu }); both(b[0], 65.3, 43.6, 'II.A-17A block shear'); ok(b.length === 1 && b[0].path === 'L', 'one path, away from the weld');
  const c = Math.cos(0.7), s = Math.sin(0.7), R = ([x, y]) => [x * c - y * s, x * s + y * c], q = { edges: p.edges.map((e) => e.map(R)), holes: p.holes.map((h) => { const [x, y] = R([h.x, h.y]); return { ...h, x, y }; }) }; near(L.blockPaths(q, q.holes, R([0, -1]), { t: p.t, fy, fu })[0].Rn, b[0].Rn, 'the plate turned', 1e-9); }
{ const pts = [0, 1].flatMap((k) => [0, 1, 2, 3].map((i) => [9 + 3 * k, 1.5 + 3 * i])), p = plate(13.25, 12, pts, 0.5), fy = 50 * KSI, fu = 65 * KSI; p.edges = p.edges.filter((e) => e[0][0] || e[1][0]);
  both(L.netShear({ A: 0.5 * (12 - 3.5) * IN ** 2, fu }), 125, 83.0, 'II.A-19A rupture'); both(L.blockPaths(p, p.holes, [0, -1], { t: p.t, fy, fu, nonuniform: true }).find((x) => x.path === 'L'), 145, 96.5, 'II.A-19A block shear, Ubs 0.5');
  kipin(L.plateBending({ t: 0.5 * IN, d: 12 * IN, Lb: 9 * IN, Cb: 1.84, fy }), 810, 539, 'II.A-19A plate in bending');
  const Z = L.netModulus(0.5 * IN, 0, 12 * IN, [0, 1, 2, 3].map((i) => ({ y: (1.5 + 3 * i) * IN, w: 0.875 * IN }))); near(Z / IN ** 3, 12.8, 'II.A-19A Znet'); kipin(L.netBending({ Znet: Z, fu }), 624, 416, 'II.A-19A rupture in bending');
  near(L.netModulus(10, 0, 100, []), 10 * 1e4 / 4, 'a bar without holes', 1e-9); }
both(L.grossShear({ A: 2 * 0.25 * 8.5 * IN ** 2, fy: 50 * KSI }), 128, 85.3, 'II.A-11A plate yielding', 0.01); both(L.netShear({ A: 2 * 0.25 * (8.5 - 3 * 0.875) * IN ** 2, fu: 65 * KSI }), 86.3, 57.5, 'II.A-11A plate rupture', 0.01);
{ // II.A-4: the coped W18×50 (18.0, .355, 7.50, .570), cope 4 × 2, e 4½
  const s = L.coped({ d: 18 * IN, tw: 0.355 * IN, bf: 7.5 * IN, tf: 0.57 * IN, top: { c: 4 * IN, dc: 2 * IN }, bottom: null, fy: 50 * KSI }), of = (k) => s.inputs.find((i) => i[0] === k)[1];
  near(of('S_c') / IN ** 3, 23.4, 'II.A-4 Sc', 0.012); near(of('Z_c') / IN ** 3, 42.5, 'II.A-4 Zc', 0.015); near(of('k_1'), 9.63, 'II.A-4 k1'); near(of('\\lambda_p'), 35.5, 'II.A-4 λp'); near(s.Rn / (4.5 * IN) / KIP, 416, 'II.A-4 Mn / e', 0.015); ok(s.eq === 'M 9-11', 'II.A-4 by Eq. 9-11');
  // the coped web's block shear: lev 1¼, leh 1⅝ less ¼, 3 rows
  const w = plate(10, 16, [0, 1, 2].map((i) => [1.375, 14.75 - 3 * i]), 0.355); w.edges = [w.edges[2], w.edges[3]]; both(L.blockPaths(w, w.holes, [0, 1], { t: w.t, fy: 50 * KSI, fu: 65 * KSI })[0], 68.6, 45.8, 'II.A-4 block shear of the web'); }
{ // staggered, by hand: 100 wide, holes 20 (+1.5875) at gauge 40, stagger 30: 100 − 2·21.5875 + 900/160
  const sh = { edges: [[[0, 0], [200, 0]], [[0, 100], [200, 100]], [[200, 0], [200, 100]]], holes: [{ x: 60, y: 30, d: 20 }, { x: 90, y: 70, d: 20 }] }, a = L.across(sh, sh.holes, [1, 0]); near(L.netWidth(a, 100).net, 100 - 2 * 21.5875 + 900 / 160, 'a staggered net width', 1e-9); near(L.netWidth(L.across(sh, [sh.holes[0]], [1, 0]), 100).net, 78.4125, 'one hole', 1e-9); }

// ---- prying: the Manual's own identities (by hand), and a thick plate that does not pry
{ const o = { B: 29.8 * KIP, t: 0.5 * IN, fu: 65 * KSI, b: 1.5 * IN, a: 1.5 * IN, p: 3 * IN, d: d34, dh: h1316, method: 'LRFD' }, r = P.prying(o), b1 = 1.125, a1 = 1.875, rho = b1 / a1, de = 1 - 0.8125 / 3, tc = Math.sqrt(4 * 29.8 * b1 / (0.9 * 3 * 65)), al = ((tc / 0.5) ** 2 - 1) / (de * (1 + rho)), q = al > 1 ? (0.5 / tc) ** 2 * (1 + de) : (0.5 / tc) ** 2 * (1 + de * al); near(r.T / KIP, 29.8 * q, 'prying by hand', 1e-3); ok(P.prying({ ...o, t: 1.2 * IN }).Q === 1 && r.t0 > o.t, 'no prying in a thick one'); ok(P.prying({ ...o, b: 5 }).why === 'prying-shape', 'not a shape it is for'); }

// ---- tubes
{ const t = 0.349 * IN, r = H.shearTab({ B: 6 * IN, t, fy: 50 * KSI, fu: 62 * KSI, lp: 8.5 * IN }); near(r.slender, 14.2, 'K.6 b/t'); near(r.limit, 33.7, 'K.6 limit'); kipin(r.S, 235, 156, 'K.6 wall with the plate\'s moment');
  const w = H.wallShear({ t: 0.116 * IN, l: 11.25 * IN / 2 * 0 + 5.6623 * IN, n: 2, fy: 50 * KSI, fu: 62 * KSI }); near(available('LRFD', w[0]) / available('ASD', w[0]), 1.5, 'wall shear factors', 1e-9);
  both(H.longitudinalRound({ D: 6 * IN, t, fy: 50 * KSI, lb: 4 * IN, tp: 0.25 * IN }), 35.2, 23.4, 'K.8 plate along a round tube'); near(H.longitudinalRound({ D: 6 * IN, t, fy: 50 * KSI, lb: 4 * IN, tp: 0.25 * IN, lend: 7 * IN }).Rn / KIP, 39.1 / 2, 'K.8 nearer the end than 7.37 in.: half');
  // DG24 Example 5.2 has the old shear lag (U 0.682); the tube's yielding and rupture with that U
  both(L.grossTension({ A: 4.22 * IN ** 2, fy: 42 * KSI }), 159, 106, 'DG24 5.2 yielding', 0.01);
  const lag = H.slotLag({ round: true, D: 6 * IN, t: 0.233 * IN, l: 6 * IN, tp: 0.5 * IN }), R = 6 * IN / 2 - 0.1165 * IN, th = Math.PI / 2 - Math.asin(0.25 * IN / R); near(lag.xbar, R * Math.sin(th) / th - 0.25 * IN, 'case 5 x̄ by hand', 1e-9); near(lag.U, (1 + (lag.xbar / 6 / IN) ** 3.2) ** -10, 'case 5 U by hand', 1e-9); ok(H.slotLag({ round: true, D: 150, t: 6, l: 900, tp: 10 }).U > 0.99, 'a long lap: all of it'); }

// ---- base plates
{ const w = { d: 12.7 * IN, bf: 12.2 * IN, tf: 0.9 * IN, fc: 3 * KSI, N: 22 * IN, B: 22 * IN, A2: 576 * IN ** 2 }; both(Q.bearing(w), 875, 583, 'J.6 bearing'); const r = Q.basePlate({ ...w, P: 690 * KIP, M: 0, f: 0, method: 'LRFD' }); near(Q.thicknessFor({ mpl: r.mpl, fy: 50 * KSI, method: 'LRFD' }) / IN, 1.54, 'J.6 thickness', 0.03);
  const k = Q.basePlate({ N: 13 * IN, B: 13 * IN, d: 6 * IN, bf: 6 * IN, hss: 'rect', fc: 3 * KSI, A2: 8100 * IN ** 2, P: 240 * KIP, M: 0, f: 0, method: 'LRFD' }); both(k.bearing, 560, 373, 'K.9 bearing'); near(k.l / IN, 3.65, 'K.9 l'); near(Q.thicknessFor({ mpl: k.mpl, fy: 50 * KSI, method: 'LRFD' }) / IN, 0.917, 'K.9 thickness LRFD'); near(Q.thicknessFor({ mpl: k.mpl * 160 / 240, fy: 50 * KSI, method: 'ASD' }) / IN, 0.918, 'K.9 thickness ASD');
  const a = Q.basePlate({ N: 19 * IN, B: 19 * IN, d: 12.7 * IN, bf: 12.2 * IN, tf: 0.9 * IN, fc: 4 * KSI, A2: 0, P: 376 * KIP, M: 940 * KIP * IN, f: 8 * IN, method: 'LRFD' }); near(a.e / IN, 2.5, 'DG1 4.7-10 e'); near(a.ecrit / IN, 5.02, 'DG1 4.7-10 ecrit', 0.01); near(a.Y / IN, 14, 'DG1 4.7-10 Y'); near(a.fp / KSI, 1.41, 'DG1 4.7-10 fp'); ok(a.small && a.T === 0, 'DG1 4.7-10 a small moment');
  const b = Q.basePlate({ N: 24 * IN, B: 22 * IN, d: 12.7 * IN, bf: 12.2 * IN, tf: 0.9 * IN, fc: 4 * KSI, A2: 0, P: 376 * KIP, M: 3600 * KIP * IN, f: 10.5 * IN, method: 'LRFD' }); near(b.ecrit / IN, 8.13, 'DG1 4.7-11 ecrit', 0.01); near(b.Y / IN, 8.5, 'DG1 4.7-11 Y', 0.01); near(b.T / KIP, 37.1, 'DG1 4.7-11 T', 0.05); ok(!b.small, 'DG1 4.7-11 a large moment');
  near(b.q * b.Y - b.T, 376 * KIP, 'its forces hold the load', 1e-9); near(b.q * b.Y * (12 * IN - b.Y / 2) + b.T * 10.5 * IN, 3600 * KIP * IN, 'and the moment', 1e-9); ok(Q.basePlate({ N: 300, B: 300, d: 200, bf: 200, fc: 20, P: 1e5, M: 1e9, f: 120, method: 'LRFD' }).why === 'base-size', 'too small a plate says so');
  const u = Q.basePlate({ N: 400, B: 400, d: 200, bf: 200, tf: 10, fc: 20, P: -1e5, M: 0, f: 150, method: 'LRFD' }); ok(u.up && u.T === 5e4, 'pulled up: half on each side'); const v = Q.basePlate({ N: 400, B: 400, d: 200, bf: 200, tf: 10, fc: 20, P: -1e5, M: 3e7, f: 150, method: 'LRFD' }); near(v.T - v.q * v.Y, 1e5, 'pulled up with a large moment: the anchors hold both', 1e-9); }

// ---- concentrated forces, by hand for a W14×90 (Fy 50, tf .710, tw .440, d 14.0, k 1.31, bf 14.5): the Manual's Table 4-1a constants: Pfb 142, Pwo 144 with Pwi 22.0
{ const w = { fyw: 50 * KSI, fyf: 50 * KSI, tw: 0.44 * IN, tf: 0.71 * IN, d: 14 * IN, k: 1.31 * IN, bf: 14.5 * IN }; both(F.localBending({ ...w, b: 8 * IN }), 142, 94.3, 'W14×90 flange bending'); near((F.webYielding({ ...w, lb: IN }).Rn - F.webYielding({ ...w, lb: 0 }).Rn) / KIP, 22.0, 'W14×90 web, per inch'); near(F.webYielding({ ...w, lb: 0 }).Rn / KIP, 144, 'W14×90 web, constant'); ok(F.localBending({ ...w, b: 5 }) === null && F.webYielding({ ...w, lb: 0, end: 100 }).eq === 'J10-3', 'narrow loads; near an end');
  near(F.webBuckling({ fyw: 50 * KSI, tw: 0.44 * IN, h: 11.4 * IN, d: 14 * IN }).Rn / KIP, 24 * 0.44 ** 3 * Math.sqrt(29000 * 50) / 11.4, 'web buckling by hand', 1e-6);
  near(F.webCrippling({ ...w, lb: 0.5 * IN }).Rn / KIP, 0.8 * 0.44 ** 2 * (1 + 3 * 0.5 / 14 * (0.44 / 0.71) ** 1.5) * Math.sqrt(29000 * 50 * 0.71 / 0.44), 'web crippling by hand', 1e-6); near(F.panelZone({ fy: 50 * KSI, dc: 14 * IN, tw: 0.44 * IN, Pr: 0, Py: 1e6, method: 'LRFD' }).Rn / KIP, 184.8, 'panel zone by hand', 1e-3); }

// ---- gussets: DG29 Example 5.1: 3 in. gage, six spaces of 3 in., t 1 in.
{ const big = [[[-1e4, -1e4], [1e4, -1e4], [1e4, 1e4], [-1e4, 1e4]]], w = U.whitmore({ outline: big, back: [0, 0], front: [18 * IN, 0], half: 1.5 * IN, u: [1, 0] }); near(w.width / IN, 23.8, 'DG29 5.1 Whitmore width'); both(U.buckling({ t: IN, width: 20.9 * IN, L: 9.76 * IN, K: 0.5, fy: 50 * KSI }), 941, 626, 'DG29 5.1 buckling'); near(U.buckling({ t: IN, width: 1, L: 9.76 * IN, K: 0.5, fy: 345 }).inputs.find((i) => i[0] === 'L_c/r')[1], 16.9, 'DG29 5.1 KL/r');
  const c = U.whitmore({ outline: [[[-100, -80], [1000, -80], [1000, 60], [-100, 60]]], back: [0, 0], front: [300, 0], half: 40, u: [1, 0] }); near(c.width, 140, 'not past the plate\'s sides', 1e-6); near(c.cut, 2 * (40 + 300 * Math.tan(Math.PI / 6)) - 140, 'and how much is lost', 1e-6);
  const l = U.lengths({ edges: [[[500, -500], [700, 500]]], w, u: [1, 0] }); ok(l.avg >= l.l1 && l.l1 > 0, 'the length to the held edge'); }

// ---- rows: nothing passes without a check
{ const R = rowMaker('LRFD'); R.add('boltShear', '', S('J3-1', 100, 0.75, 2), 50); R.add('weld', '', S('J2-4', 100, 0.75, 2), 90); ok(summary(R.rows).status === 'fail' && Math.abs(summary(R.rows).worst - 1.2) < 1e-9 && summary(R.rows).governing.id === 'weld', 'the worst ratio governs');
  const q = rowMaker('ASD'); q.add('boltShear', '', S('J3-1', 100, 0.75, 2), 50); ok(summary(q.rows).ok && q.rows[0].ratio === 1, 'just enough is enough'); q.open('anchorConcrete', '', '', 'aci'); const s = summary(q.rows); ok(!s.ok && s.status === 'not-checked' && s.open === 1, 'one line not checked: never OK'); ok(summary([]).status === 'not-checked', 'no rows: not checked'); q.add('weld', '', S('J2-4', NaN, 0.75, 2), 1); ok(q.rows[2].status === 'not-checked' && q.rows[2].why === 'number', 'a number that is not one is not checked'); ok(editionOf('J3-1') === 'ANSI/AISC 360-22' && editionOf('M 9-8').includes('16th'), 'every equation has its document'); }

console.log(`test-detailcraft-aisc-strength: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
