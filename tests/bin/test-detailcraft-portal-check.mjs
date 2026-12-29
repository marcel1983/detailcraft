/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-portal-check.mjs — the strength check of a portal frame of rolled sections (portal-check.js) against what is worked out here another way: the moments of a two-hinged
 * gable frame by Kleinlogel's formula, the balance of every load with its reactions, the base shear by hand, the effective area of a slender web (AISC 360-16 E7) in the form that
 * Geschwindner and Troemner print (Engineering Journal 2016 Q3, Eq. 7), and that a load nobody gave never ends in a pass.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const APP = path.join(path.dirname(fileURLToPath(import.meta.url)), '../public_html/assets/apps/detailcraft', 'dev'), load = (f) => import(pathToFileURL(path.join(APP, f)).href);
await load('model.js');
const C = await load('portal-check.js'), G = await load('gen-portal.js'), A = await load('frame/frame-design-aisc.js'), { getProfile, CATALOG } = await load('profiles.js'), AN = await load('analysis.js'), W = await load('frame/wind-asce7.js');
let n = 0, bad = 0; const ok = (v, what) => { n++; if (!v) { bad++; console.log('FAIL ' + what); } }, near = (a, b, tol, what) => ok(Math.abs(a - b) <= tol * Math.max(1e-9, Math.abs(b)), `${what}: ${a} for ${b}`);
const base = G.cleanPortal({ kind: 'portal' }), full = { dead: 0.25, wall: 0.15, live: 1, snow: false, wind: { v: 45, exp: 'C' }, seis: { sds: 0.4, sd1: 0.15 }, sheet: 'screwed' };
const go = (rec = {}, set = {}) => C.checkPortal({ ...base, ...rec }, C.cleanPortalCheck({ ...full, ...set }), { profileOf: getProfile });
const foot = (r, id) => { const R = r.move.results['case:' + id]; return { applied: R.applied, reacted: R.reacted }; };

{ // the slender web in compression: W30x90, E = 29000 ksi, Fy = 50 ksi
  const p = getProfile('W30x90'), sec = AN.frameSection(p), q = A.props(sec.shape, sec), E = 199948, fy = 345;
  for (const F of [345, 300, 200, 120]) {
    const r = Math.sqrt(E / F), be = Math.min(q.hw, 1.95 * q.tw * r * (1 - 0.351 / (q.hw / q.tw) * r)), Ae = q.hw / q.tw > 1.49 * r ? sec.A - (q.hw - be) * q.tw : sec.A;
    near(A.effectiveArea(q, fy, E, F), Ae, 0.002, 'W30x90 effective area at ' + F);
  }
  ok(A.effectiveArea(q, fy, E, 345) < 0.93 * sec.A, 'and it is well under the whole one');
  const s = getProfile('W14x90'), t = AN.frameSection(s); near(A.effectiveArea(A.props(t.shape, t), fy, E, 345), t.A, 1e-12, 'nothing of a W14x90 is slender');
  const c = A.compression(q, fy, E, 77221, 3000, 3000, 3000); near(c.phiPn, 0.9 * c.Fcr * A.effectiveArea(q, fy, E, c.Fcr), 1e-12, 'the strength goes by it (E7-1)');
}
{ // two-hinged gable frame under an even load over its plan: Kleinlogel, Rigid Frame Formulas
  const r = go({ slope: 20 }, { live: 1 }), F = r.lines, h = F.top[0] - F.foot, L = F.cols[1] - F.cols[0], ridge = F.spans[0].pts[1], f = ridge[1] - F.top[0], s = Math.hypot(L / 2, f), Ic = r.model.sections[0].Iy, Ir = r.model.sections.find((q) => q.name === 'W14x38').Iy;
  const k = Ir / Ic * h / s, m = 1 + f / h, B = 2 * (k + 1) + m, N = B + m * (1 + 2 * m), w = 1e-3 * 6000, H = w * L * L * (3 + 5 * m) / (16 * N) / h, R = r.move.results['case:Lr'].reactions, at = r.model.nodes.findIndex((q) => q.x === F.cols[0] && Math.abs(q.z - F.foot) < 1);
  near(Math.abs(R[6 * at]), H, 0.01, 'the push at the foot'); near(R[6 * at + 2], w * L / 2, 1e-6, 'and the weight');
}
{ // every load comes out at the feet
  const r = go(), F = r.lines, L = F.cols[1] - F.cols[0], s = 6, up = (F.top[0] - F.foot) * 2 / 1000, slope = L / 1000 * Math.hypot(1, 0.1), A = r.model.sections;
  const own = (A.find((q) => q.name === 'W14x38').A * slope + A[0].A * up) * 1e-6 * 7850 * 9.80665; near(foot(r, 'D').reacted[2], own + 250 * s * slope + 150 * s * up, 1e-4, 'dead: the steel, the roof on its slope and the walls');
  near(foot(r, 'Lr').reacted[2], 1000 * s * L / 1000, 1e-6, 'live, in plan');
  for (const c of r.model.cases) { const q = foot(r, c.id); ok(q.applied.slice(0, 3).every((v, i) => Math.abs(v + q.reacted[i]) < 1), c.id + ' is in balance'); }
  // the wind across, over both walls: internal pressure leaves the sum alone; 0.85 (0.8 qz + 0.5 qh) and the slopes
  const wx = foot(r, 'WL1+').applied[0], qh = r.wind.qh, wall = 0.85 * (0.8 * r.wind.qz + 0.5 * qh) * s * up / 2; ok(wx > wall * 0.8 && wx < wall * 1.2, `across: ${wx} about ${wall}`);
  near(foot(r, 'WL1-').applied[0] - wx, 0, 1, 'the same with suction or pressure inside'); near(foot(r, 'WR1+').applied[0], -wx, 1e-6, 'and from the other side'); ok(Math.abs(foot(r, 'WA1+').applied[0]) < 1e-3, 'along the ridge both walls pull alike'); ok(foot(r, 'WA1+').applied[2] > 0, 'and the roof is lifted');
  near(qh, W.velocityPressure({ V: 45, exposure: 'C', z: (F.eave + F.high) / 2, Kd: 0.85 }), 1e-9, 'the speed pressure at the mean height of the roof');
  const weight = own + 250 * s * slope + 150 * s * up / 2; near(r.seis.W, weight, 1e-4, 'what shakes: the steel, the roof and half of the walls'); near(r.seis.V, weight * 0.4 / 3, 1e-4, 'V = W SDS / R'); near(foot(r, 'E').applied[0], r.seis.V, 1e-6, 'and it is all put on the roof');
}
{ // the notional loads and the lower stiffness make it worse, never better
  const r = go({}, { wind: false, seis: false }), H = (id) => r.model.cases.find((c) => c.id === id); ok(H('ND') && H('NLr') && r.model.combos.every((c) => c.factors.some((f) => f.case === 'ND')), 'a notional load in every combination'); near(foot(r, 'NLr').applied[0], 0.003 * foot(r, 'Lr').reacted[2], 1e-6, 'of 0.003 of the weight');
}
{ // what nobody gave is said, and is no pass; what does not apply is said too
  const strong = { col: 'W18x97', mid: 'W18x97', raf: 'W21x93', purlin: '8ZS2.75x105' }, all = go(strong); ok(all.status === 'ok' && !all.missing.length && all.none.join() === 'snow', 'with every load it has the strength: ' + [all.status, all.missing, all.doubt]);
  for (const k of ['dead', 'wall', 'live', 'snow', 'wind', 'seis']) { const r = go(strong, { [k]: null }); ok(r.status === 'open' && r.missing.join() === k, k + ' not given: ' + [r.status, r.missing]); }
  ok(go(strong, { wind: {} }).missing.join() === 'wind' && go(strong, { seis: { sds: 1 } }).missing.join() === 'seis', 'half given is not given'); ok(C.cleanPortalCheck({}).wind === null && C.cleanPortalCheck({ sheet: 'x' }).sheet === null && C.cleanPortalCheck({}).dead === null && C.cleanPortalCheck({ dead: 'x', live: NaN }).live === null, 'no load has a value of its own');
  const v = go({ ...strong, spans: '2x18000' }); ok(v.status === 'open' && v.missing.join() === 'wind' && v.wind.bad === 'valley', 'the wind over a valley is not worked out, and that is no pass'); ok(go({ ...strong, spans: '2x18000' }, { wind: false }).model.cases.some((c) => c.id === 'Lr2'), 'people on one span alone');
  ok(go(strong, { snow: 1 }).doubt.join() === 'snow-uneven' && go(strong, { snow: 1 }).status !== 'ok', 'snow over a ridge: the uneven one is not worked out'); ok(go(strong, { seis: { sds: 0.6, sd1: 0.3 } }).doubt.join() === 'r3', 'R = 3 where it is not allowed'); ok(!go(strong, { seis: { sds: 0.6, sd1: 0.3, sys: 'steel-omf' } }).doubt.length, 'an ordinary moment frame is');
  ok(go({ build: 'tapered' }).why === 'tapered' && go({ col: 'HSS8x8x1/2' }).why === 'section' && go({ material: 'S355' }).why === 'steel', 'what it cannot check has no answer');
}
{ // the steel of the form, the places where it is held, and one slope
  const col = (r) => r.rows.find((q) => q.role === 'col').util, raf = (r) => r.rows.find((q) => q.role === 'raf').util; ok(col(go({ material: 'A36' })) > 1.2 * col(go()), 'A36 is weaker'); ok(raf(go({}, { lbRaf: 1500 })) < 0.7 * raf(go()), 'flanges held every 1.5 m'); ok(col(go({}, { base: 'fixed' })) !== col(go()), 'fixed feet');
  const r = go({ roof: 'mono' }), one = go({ roof: 'mono' }, { base: 'fixed' }); ok(r.sag.v > 0 && one.sag.v > 0, 'one slope: how far it goes down between its columns'); ok(r.drift.limit === 50 && r.drift.v > 0 && r.sway.v > 0, 'and sideways');
}
{ // larger sizes
  const names = [...CATALOG.values()].filter((p) => p.family === 'W').map((p) => p.name), cold = [...CATALOG.values()].filter((p) => p.kind === 'Z').map((p) => p.name), set = C.cleanPortalCheck(full), p = await C.propose(base, set, { profileOf: getProfile, names, cold }); ok(p.res.status === 'ok' && !p.stuck.length && p.changes.map((c) => c.role).join() === 'raf,purlin' && p.changes[0].from === 'W14x38', JSON.stringify(p.changes) + p.res.status);
  ok(p.res.util > 0.7 && p.res.util <= 1, 'not far larger than it has to be: ' + p.res.util); ok(base.raf === 'W14x38', 'the form given is left alone'); const again = C.checkPortal(p.rec, set, { profileOf: getProfile }); near(again.util, p.res.util, 1e-9, 'checked again it is the same');
  const none = await C.propose(base, set, { profileOf: getProfile, names: ['W14x38', 'W12x14'] }); ok(none.res.status === 'over' && none.stuck.join() === 'raf,purlin', 'with nothing larger to choose it is said'); const no = await C.propose(base, set, { profileOf: getProfile, names, fits: () => false }); ok(no.stuck.join() === 'raf,purlin', 'nor one that the frame cannot be made with');
}
{ // the form keeps what was said, and one that only models is stored as before
  ok(!('check' in G.cleanPortal({ kind: 'portal' })), 'nothing is stored of a check nobody asked for'); const r = G.cleanPortal({ ...base, check: { ...full, wind: { v: 45 }, live: 'x', extra: 1 } }); ok(r.check.live === null && r.check.wind.v === 45 && r.check.wind.exp === 'C' && !('extra' in r.check), 'read with care'); ok(JSON.stringify(G.cleanPortal(r)) === JSON.stringify(r), 'and the same when read again');
}
{ // in words, in three languages: nothing without its word, and never a pass while something is missing
  const R = await load('portal-check-report.js'), I = await load('i18n.js'), names = [...CATALOG.values()].filter((p) => p.family === 'W').map((p) => p.name);
  for (const l of ['en', 'es-MX', 'es-ES']) {
    I.init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang', l + '.json'), 'utf8')) }); const lost = new Set(), t = (k, v) => { const s = I.t(k, v); if (s === k) lost.add(k); return s; };
    for (const [rec, set] of [[{}, {}], [{ spans: '2x18000', haunchD: 300 }, {}], [{}, { dead: null, wall: null, live: null, snow: null, wind: null, seis: null }], [{ roof: 'mono' }, { snow: 1, live: 0, seis: { sds: 0.6, sd1: 0.3 }, lbRaf: 1500, base: 'fixed' }], [{}, { snow: 1 }], [{ purlin: '6ZS2.25x070', girt: 'C8x11.5' }, {}], [{ coldMat: 'A992', over: 300, run: 'through' }, {}], [{}, { sheet: 'seam' }], [{}, { sheet: null, wind: null }]]) for (const u of ['si', 'us']) {
      const q = { ...base, ...rec, check: C.cleanPortalCheck({ ...full, ...set }) }, res = C.checkPortal(q, q.check, { profileOf: getProfile }), T = R.portalTables({ rec: q, res, t, set: u, date: '2026-01-01', name: 'z1' }); ok(T.every((x) => x.rows.every((row) => row.length === x.head.length && row.every((c) => typeof c === 'string' && !/undefined|NaN|null|\[object/.test(c)))), `${l} ${u}: every cell of the report has its text`);
      if (res.missing.length) ok(res.status !== 'ok' && T.some((x) => x.rows.some((row) => row.includes(R.lists(res, t).missing[0]))), 'the report says what is missing');
    }
    for (const w of ['depth', 'lip', 'web', 'shape', 'flange', 'flat', 'span']) R.limitsText({ limits: [w] }, t); for (const w of ['local', 'lateral', 'distort', 'uplift', 'shear', 'both']) R.whatText({ role: 'purlin', id: w }, t); R.whatText({ role: 'girt', why: 'thin' }, t); for (const w of ['norows', 'doors', 'over']) t('gen.chk.open.' + w);
    for (const w of ['tapered', 'section', 'steel', 'size', 'unstable', 'no-combos']) R.failText(w, t); for (const s of ['model', 'none', 'open', 'over', 'ok']) t('sheet.gen.portal.strength.' + s); ok(!lost.size, l + ' lacks ' + [...lost]);
    const q = { ...base, check: C.cleanPortalCheck(full) }, pdf = R.portalPdf({ rec: q, res: C.checkPortal(q, q.check, { profileOf: getProfile }), t, set: 'si', date: '2026-01-01', name: 'z1' }); ok(pdf.bytes.length > 5000 && !pdf.missing, l + ' PDF, with a letter for every sign: ' + pdf.missing);
  }
}
{ // the setting-out sheet says it
  const { Model, starterState } = await load('model.js'), { build } = await load('build.js'), { putGen } = await load('gen-make.js'), { markParts } = await load('marks.js'), { drawingSet } = await load('drawings.js'), I = await load('i18n.js'); I.init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
  const say = (o) => { const m = new Model(starterState()); m.change('g', (tx) => putGen(tx, { rec: { kind: 'portal', ...o }, tr: I.t })); const b = build(m.state), s = drawingSet(m.state, b, markParts(b, {}), { date: '2026-01-01' }).sheets.find((q) => q.kind === 'gen'); return s.items.filter((i) => i.k === 'text').map((i) => i.s).join(' '); };
  ok(/STRENGTH NOT CHECKED/.test(say({})), 'only modeled'); ok(/STRENGTH NOT ENOUGH/.test(say({ check: full })), 'not enough'); ok(/CHECK INCOMPLETE/.test(say({ raf: 'W21x93', col: 'W18x97', purlin: '8ZS2.75x105', check: { ...full, wind: null } })), 'incomplete'); const good = say({ raf: 'W21x93', col: 'W18x97', purlin: '8ZS2.75x105', check: full }); ok(/calculation aid/.test(good) && /not checked/.test(good), 'enough, and what was not looked at');
}
{ const R = await load('portal-check-report.js'); ok(R.useText(0.8461) === '84.6 %' && R.useText(1.0001) === '100.1 %' && R.useText(1) === '100.0 %', 'the use of a strength, never 100 when it is over'); }
console.log(`${n - bad} of ${n} checks pass`); if (bad) process.exit(1);
