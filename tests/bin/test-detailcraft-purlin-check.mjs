/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-purlin-check.mjs — the strength of cold-formed purlins and girts (cold-formed.js, wind-parts-asce7.js, purlin-check.js) against what others print: the section and beam tables of
 * the AISI Cold-Formed Steel Design Manual (2002) for shear, effective modulus, inertia for deflections and torsion, which rest on rules that AISI S100-16 kept; the limits and factors of
 * S100-16 I6.2.1; the coefficients of ASCE 7-16 Figures 30.3-1 and 30.3-2; the moments of continuous beams of any handbook. And that what was not said, or is not worked out, never ends in a pass.
 */
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const APP = path.join(path.dirname(fileURLToPath(import.meta.url)), '../public_html/assets/apps/detailcraft', 'dev'), load = (f) => import(pathToFileURL(path.join(APP, f)).href);
await load('model.js');
const C = await load('cold-formed.js'), W = await load('wind-parts-asce7.js'), P = await load('purlin-check.js'), K = await load('portal-check.js'), G = await load('gen-portal.js'), { getProfile, CATALOG } = await load('profiles.js');
let n = 0, bad = 0; const ok = (v, what) => { n++; if (!v) { bad++; console.log('FAIL ' + what); } }, near = (a, b, tol, what) => ok(Math.abs(a - b) <= tol * Math.max(1e-9, Math.abs(b)), `${what}: ${a} for ${b}`);
const KIP = 4448.222, IN3 = 16387.064, IN4 = 416231.4, IN6 = 25.4 ** 6;

{ // [section, Fy ksi, shear kip, effective modulus in3, inertia at 0.6 of the moment in4]
  for (const [name, fy, V, Se, I] of [['4CS2x059', 33, 4.1, 0.673, 1.35], ['4CS2x059', 55, 6.15, 0.656, 1.35], ['6CS2.5x070', 55, 8.65, 1.41, 4.69], ['9CS2.5x059', 33, 3.44, 2.26, 10.3], ['9CS2.5x059', 55, 3.44, 1.89, 10.3], ['10CS4x085', 55, 9.25, 4.01, 23.5], ['12CS4x105', 33, 14.4, 7.45, 47.5], ['12CS4x105', 55, 14.4, 6.7, 46.3],
    ['6ZS2.25x059', 33, 4.76, 1.31, 3.95], ['6ZS2.25x059', 55, 5.31, 1.2, 3.95], ['8ZS2.75x070', 33, 6.52, 2.57, 10.3], ['8ZS2.75x070', 55, 6.52, 2.24, 10.3], ['9ZS2.25x085', 55, 10.3, 3.27, 14.7], ['12ZS3.25x105', 55, 14.4, 6.61, 43.7], ['4ZU1.25x075', 50, 7.82, 0.479, 1.02]]) {
    const p = getProfile(name), f = fy * C.KSI, e = C.coldEffective(p, f), at = `${name}, ${fy} ksi: `;
    near(C.shearStrength(p, f) / KIP, V, 0.006, at + 'shear'); near(e.Se / IN3, Se, 0.006, at + 'effective modulus'); near(C.coldInertia(p, 0.6 * f * e.Se) / IN4, I, 0.006, at + 'inertia');
  }
  for (const [name, A, Ix, Iy, J, Cw, xo] of [['9CS2.5x059', 0.881, 10.3, 0.698, 0.00102, 11.9, -1.66], ['8ZS2.25x059', 0.822, 7.76, 1.08, 0.000954, 12.7, 0], ['8ZS2.75x070', 1.05, 10.3, 2.05, 0.00171, 23, 0]]) {
    const g = C.coldGross(getProfile(name)); near(g.A / 645.16, A, 0.006, name + ' area'); near(g.Ix / IN4, Ix, 0.006, name + ' Ix'); near(g.Iy / IN4, Iy, 0.006, name + ' Iy'); near(g.J / IN4, J, 0.006, name + ' J'); near(g.Cw / IN6, Cw, 0.006, name + ' Cw'); ok(Math.abs(g.xo / 25.4 - xo) < 0.006, name + ' shear center');
  }
}
{ // sideways and with the flange turning
  const c = getProfile('9CS2.5x059'), z = getProfile('8ZS2.25x059'), fy = 379.2, g = C.coldGross(z), L = 3000;
  near(C.lateralMoment(z, fy, L).Fe, Math.PI ** 2 * C.E * z.d * g.Iy / 2 / (2 * g.Sx * L * L), 1e-9, 'a Z by F2.1.3-2'); ok(C.lateralMoment(c, fy, 200).Mn === C.localMoment(c, fy), 'held close it does not turn over'); ok(C.lateralMoment(c, fy, 6000).Mn < 0.2 * C.localMoment(c, fy), 'free over 6 m it has little left');
  ok(C.lateralMoment(z, fy, 6000, 1.5).Fe === 1.5 * C.lateralMoment(z, fy, 6000).Fe || Math.abs(C.lateralMoment(z, fy, 6000, 1.5).Fe / C.lateralMoment(z, fy, 6000).Fe - 1.5) < 1e-9, 'Cb');
  for (const p of [...CATALOG.values()].filter((q) => (q.kind === 'LC' || q.kind === 'Z') && q.c > 0)) {      // the commentary's simple equation (C-2.3.3.3-1) is meant to be a lower bound where it applies
    const th = (p.kind === 'Z' ? p.lipA ?? 90 : 90) * Math.PI / 180, r = p.bf * p.c * Math.sin(th) / (p.d * p.t), D = C.distortMoment(p, fy); if (!(p.d / p.t >= 50 && p.d / p.t <= 200 && p.bf / p.t >= 25 && p.bf / p.t <= 100 && p.c / p.t > 6.25 && p.c / p.t <= 50 && p.d / p.bf >= 2 && p.d / p.bf <= 8)) continue;
    ok(D.F >= 0.97 * Math.max(0.5, Math.min(8, 0.6 * r ** 0.7)) * Math.PI ** 2 * C.E / (12 * 0.91) * (p.t / p.bf) ** 2, p.name + ' against the simple equation');
  }
  ok(C.distortMoment(getProfile('4ZU1.25x075'), fy) === null, 'no lip, no such buckling'); ok(C.coldSteel('A653 Gr 50').fy > 339 && C.coldSteel('A653 Gr 80') === null && C.coldSteel('A992') === null, 'the steels it has values for');
}
{ // suction under a screwed sheet: Table I6.2.1-1 and its limits
  const R = (name, span = 6000, ti = 0) => C.upliftFactor(getProfile(name), span, ti);
  ok(R('6CS2.5x070').out.join() === 'shape' && R('6CS2.5x070').R === null, '6 / 2.5 is under 2.8'); ok(R('8ZS2.25x059').R === 0.65 && R('9CS2.5x070').R === 0.4 && R('10ZS2.75x085')?.R === 0.5, 'by depth and shape: ' + [R('8ZS2.25x059').R, R('9CS2.5x070').R, R('10ZS2.75x085')?.R]);
  near(R('8ZS2.25x059', 6000, 100).R, 0.65 * 0.96, 1e-9, 'less with 100 mm of blanket'); ok(R('8ZS2.25x059', 10200).out.join() === 'span' && R('12CS4x070').out.includes('web') && R('4ZU1.25x075').out.includes('lip'), 'a long bay, a slender web, no lip');
}
{ // local wind: figures 30.3-1, 30.3-2A to D
  const S = 92903.04; for (const [t, z, a, v] of [['wall', '4', 10, -1.1], ['wall', '5', 500, -0.8], ['wall', 'pos', 1, 1], ['g7', '3', 10, -3.2], ['g7', '2', 500, -1.4], ['g7', '1i', 50, -0.9], ['g20', '1', 200, -0.5], ['g20', '3r', 10, -3.6], ['g27', '1', 300, -0.8], ['g45', '1', 10, -1.8]]) near(W.gcp(t, z, a * S), v, 1e-9, `${t} ${z} at ${a} ft2`);
  near(W.gcp('wall', '4', Math.sqrt(5000) * S), -0.95, 1e-9, 'halfway on the logarithm'); const o = { V: 45, exposure: 'C', enclosure: 'enclosed', eave: 6000, mean: 6900, theta: 5.7, wide: 18000, long: 30000 }, w = W.windOnParts(o);
  near(w.a, 1800, 1e-9, 'the strip a: a tenth of the lesser side'); ok(w.roofZone(500, 9000, 500) === '3' && w.roofZone(500, 9000, 9000) === '2' && w.roofZone(9000, 0, 15000) === '1i', 'zones of a low roof'); near(w.wall('5', S).out, w.qh * (0.9 * -1.4 - 0.18), 1e-9, 'a low roof lowers the walls by a tenth'); near(W.windOnParts({ ...o, V: 10 }).wall('4', S).in, 766, 0.001, 'never under 16 psf');
  ok(W.windOnParts({ ...o, eave: 19000 }).error === 'high' && W.windOnParts({ ...o, theta: 5, mono: true }).error === 'mono' && W.windOnParts({ ...o, theta: 50 }).error === 'steep', 'what it has no figure for');
}
{ // beams over 1, 2, 3 and 4 equal spans, whole and with loads on some
  for (const [k, neg, pos, v, d] of [[1, 0, 0.125, 0.5, 5 / 384], [2, -0.125, 0.0703, 0.625, 0.0054], [3, -0.1, 0.08, 0.6, 0.0069], [4, -0.1071, 0.0772, 0.607, 0.0065]]) {
    const b = P.beam(Array.from({ length: k + 1 }, (_, i) => i * 1000), [300]), s = b.solve(b.runs.map(() => 1)); near(Math.min(...s.M) / 1e6, neg, 0.002, k + ' spans, over a support'); near(Math.max(...s.M) / 1e6, pos, 0.005, k + ' spans, between'); near(Math.max(...s.V.map(Math.abs)) / 1e3, v, 0.002, k + ' spans, shear'); near(Math.max(...s.d) / 1e12, d, 0.01, k + ' spans, how far down');
  }
  const b = P.beam([0, 1000, 2000, 3000]), s = b.solve([1, 0, 1]); near(Math.max(...s.M) / 1e6, 0.1013, 0.005, 'the outer two of three loaded');
}
{ // four spans of 25 ft lapped over the supports, as the AISI manual (2002) has them in examples II-1 (Cs, 90 lb/ft) and II-2 (Zs, 100 lb/ft): kip-ft and kips
  const FT = 304.8, KFT = KIP * FT, at = [0, 25, 50, 75, 100].map((v) => v * FT);
  for (const [name, I, laps, q, M, V] of [['II-1', [12.2, 10.3], [2, 2.75, 1], 90, [4.08, -4.09, -6.7, -3.64, 1.79, -2.96, -3.93], [0.86, 1.21, 1.39, 1.24, 0.99, 0.92, 1.01]], ['II-2', [9.18, 7.76], [2, 3.5, 1], 100, [4.49, -4.65, -7.55, -3.34, 1.95, -3.26, -4.33], [0.95, 1.35, 1.55, 1.38, 1.03, 1.02, 1.12]]]) {
    const [a, b, c] = laps, ends = [25 - a, 25 + b, 50 - c, 50 + c, 75 - b, 75 + a], B = P.beam(at, ends.map((v) => v * FT), (y) => { const f = Math.min(y / FT, 100 - y / FT); return (f < 25 - a ? I[0] : f < 25 + b ? I[0] + I[1] : f < 50 - c ? I[1] : 2 * I[1]) / I[1]; });
    const w = q * KIP / 1000 / FT, s = B.solve(B.runs.map(() => w)), k = (ft, after) => { const l = B.xs.map((x, i) => [x, i]).filter(([x]) => Math.abs(x - ft * FT) < 0.01).map(([, i]) => i); return after ? l[l.length - 1] : l[0]; }, most = (lo, hi) => Math.max(...[...s.M].filter((_, i) => B.xs[i] >= lo * FT && B.xs[i] <= hi * FT)) / KFT;
    [most(0, 25), s.M[k(25 - a)] / KFT, s.M[k(25)] / KFT, s.M[k(25 + b)] / KFT, most(25, 50), s.M[k(50 - c)] / KFT, s.M[k(50)] / KFT].forEach((m, i) => near(m, M[i], 0.012, `example ${name}, moment ${i + 1}`));
    [s.V[k(0)], s.V[k(25 - a)], s.V[k(25)], s.V[k(25, true)], s.V[k(25 + b)], s.V[k(50 - c)], s.V[k(50)]].forEach((v, i) => near(Math.abs(v) / KIP, V[i], 0.012, `example ${name}, shear ${i + 1}`));
  }
}
const full = { dead: 0.25, wall: 0.15, live: 1, snow: false, wind: { v: 45, exp: 'C' }, seis: false, sheet: 'screwed' }, base = G.cleanPortal({ kind: 'portal' });
const go = (rec = {}, set = {}) => K.checkPortal(G.cleanPortal({ ...base, ...rec }), K.cleanPortalCheck({ ...full, ...set }), { profileOf: getProfile }), row = (r, role) => r.rows.find((q) => q.role === role);
{ // a simple purlin by hand: only dead and people, the whole bay
  const r = go({}, { wind: false }), q = row(r, 'purlin'), p = getProfile('8ZS2.75x070'), fy = C.coldSteel('A653 Gr 50').fy, cos = 1 / Math.hypot(1, 0.1), rows = r.layout.rows.filter((v) => v.q === 0).sort((a, b) => a.x - b.x);
  const wide = Math.max(...rows.slice(1, -1).map((v, i) => (rows[i + 2].x - rows[i].x) / 2)) / cos, load = 1e-3 * wide * (1.2 * 0.25 * cos + 1.6 * cos * cos), M = load * 6000 ** 2 / 8; near(q.util, M / (0.9 * Math.min(C.distortMoment(p, fy).Mn, C.localMoment(p, fy))), 0.02, 'by hand'); ok(q.id === 'distort' && q.set === '1.2 D + 1.6 Lr', q.id + ' ' + q.set);
  const v = 5 / 384 * 1e-3 * wide * cos * cos * 6000 ** 4 / (C.E * C.coldGross(p).Ix); ok(r.psag.v >= v * 0.98 && r.psag.v < v * 1.15, `how far down: ${r.psag.v}, at least ${v}`); ok(row(r, 'girt') === undefined, 'nothing loads a girt without wind');
}
{ // what carries more, and what carries less
  const u = (rec, set) => row(go(rec, set), 'purlin').util; ok(u({}, { wind: { v: 60, exp: 'C' } }) > u() * 1.3, 'more wind'); ok(u({ pstep: '1000' }) < u(), 'purlins closer'); ok(u({ coldMat: 'A653 Gr 33' }) > u(), 'a weaker steel'); for (const c of [{ purlin: '9CS2.5x070', girt: '9CS2.5x070' }, {}]) {
    const short = go({ ...c, run: 'lap', lap: 500 }), long = go({ ...c, run: 'lap', lap: 700 }), still = go(c); ok(row(short, 'purlin').util === row(still, 'purlin').util && short.open.includes('lap-short') && !short.open.includes('laps'), 'a lap under 1.5 depths on each side is no continuity'); ok(long.open.includes('laps') && !long.open.includes('lap-short') && long.psag.v < 0.7 * still.psag.v && row(long, 'purlin').util !== row(still, 'purlin').util, 'a longer one is');
    const whole = go({ ...c, run: 'through' }); ok(long.psag.v < whole.psag.v, 'stiffer over the supports than one piece'); ok(!go({ ...c, run: 'lap', bays: '6000' }).open.some((k) => k.startsWith('lap')), 'one bay has no lap');
  } ok(u({ purlin: '8ZS2.75x105' }) < u(), 'a thicker one');
  const t = go({ run: 'through' }); ok(t.psag.v < 0.7 * go().psag.v, 'in one piece it goes down less'); ok(row(go({ purlin: '6ZS2.25x070' }), 'purlin').limits?.join() === 'shape', 'outside the limits of the suction rule it is said, and the sheet is not counted');
}
{ // full load on some bays only: a roof live load under 20 psf (ASCE 7-16 4.8.1), and snow (7.5.1), in continuous rows alone
  const at = (rec, set) => row(go(rec, { wind: false, ...set }), 'purlin'), low = at({ run: 'lap' }, { live: 0.95 }), high = at({ run: 'lap' }, { live: 0.96 }); ok(low.part && low.util > high.util && !high.part, 'under 0.96 kPa on some bays, from there on all of them: ' + [low.util, high.util]); ok(!at({}, { live: 0.95 }).part, 'a simple span has nothing beside it');
  const s = at({ run: 'lap' }, { live: false, snow: 1 }); ok(s.part && s.util > high.util * 1 / 0.96 && s.util < low.util * 1 / 0.95, 'snow, with half of it on the rest: ' + s.util);
}
{ // no pass for what was not said or is not worked out
  const strong = { col: 'W18x97', raf: 'W21x93', purlin: '8ZS2.75x105', girt: '8ZS2.75x105' }, all = go(strong); ok(all.status === 'ok' && all.open.includes('uplift') && all.open.includes('rods'), 'everything given: ' + [all.status, all.missing, all.doubt, JSON.stringify(all.rows.map((r) => [r.role, r.util, r.id]))]);
  const a = go(strong, { sheet: null }); ok(a.status === 'open' && a.missing.join() === 'sheet' && row(a, 'purlin').util === null, 'how the sheet is held'); const b = go(strong, { sheet: 'seam' }); ok(b.status === 'open' && row(b, 'purlin').why === 'seam', 'sliding clips'); ok(go({ ...strong, purlin: 'C8x11.5' }).status === 'open' && row(go({ ...strong, purlin: 'C8x11.5' }), 'purlin').why === 'not-cold', 'a rolled channel'); ok(row(go({ ...strong, coldMat: 'A992' }), 'purlin').why === 'cold-steel', 'another steel');
  const w = go(strong, { wind: null }); ok(w.status === 'open' && row(w, 'girt').why === 'nowind', 'no wind given'); const m = go({ ...strong, roof: 'mono', raf: 'W30x173', col: 'W30x173' }); ok(m.status === 'open' && m.doubt.includes('wind-parts'), 'one slope over 3 degrees'); ok(go({ ...strong, raf: 'W30x173', spans: '2x18000' }).missing.join() === 'wind', 'a valley');
}
{ // larger ones, the frame left alone
  const of = (f) => [...CATALOG.values()].filter(f).map((p) => p.name), r = await K.propose({ ...base, col: 'W18x97', raf: 'W21x93' }, K.cleanPortalCheck(full), { profileOf: getProfile, names: of((p) => p.family === 'W'), cold: of((p) => p.kind === 'Z') });
  ok(r.res.status === 'ok' && r.changes.length === 1 && r.changes[0].role === 'purlin' && r.res.rows.every((q) => q.util <= 1), JSON.stringify(r.changes) + r.res.status); const no = await K.propose({ ...base, col: 'W18x97', raf: 'W21x93' }, K.cleanPortalCheck(full), { profileOf: getProfile, names: [], cold: [] }); ok(no.stuck.join() === 'purlin' && no.res.status === 'over', 'none to choose from');
}
console.log(`${n - bad} of ${n} checks pass`); if (bad) process.exit(1);
