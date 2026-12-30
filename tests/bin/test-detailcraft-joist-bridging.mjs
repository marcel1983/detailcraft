#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-joist-bridging.mjs: the bridging between joists (joist-bridging.js, gen-joist-bridge.js): how many rows SJI 100 Table 5.5-1 asks for, which of them OSHA 1926.757 has bolted, what
 * anchors their ends, the line for uplift, and what is said; free of clashes, with every bolt through what it holds.   node tests/bin/test-detailcraft-joist-bridging.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), APP = path.join(ROOT, 'public_html/assets/apps/detailcraft/dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
const I = await load('i18n.js'); I.init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) }); const tr = I.t;
const [{ Model, starterState }, { build }, { putGen }, { buildGen, cleanRec }, { buildOpts }, { clashCheck }, { getProfile }, { boltedHoles, boltLimits }, { markParts }, { bridgingRule, sectionOf, rowSpacing, radii, FOOT }, { constructability }, { transformRefs, mirrorXf }, { gapTo }] = await Promise.all(['model.js', 'build.js', 'gen-make.js', 'gen-kinds.js', 'gen-opts.js', 'clash.js', 'profiles.js', 'bolt-limits.js', 'marks.js', 'joist-bridging.js', 'constructability.js', 'transform.js', 'hand-welds.js'].map(load));
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL ' + m); } }, near = (a, b, e, m) => ok(Math.abs(a - b) <= e, `${m}: ${a}, not ${b}`);
const near2 = (p, q) => Array.from({ length: 401 }, (_, i) => i / 400).some((k) => [[-1, -1], [1, -1], [-1, 1], [1, 1]].some(([u, v]) => { const c = p.start.map((a, i) => a + (p.end[i] - a) * k + p.frame.u[i] * u * p.profile.width / 2 + p.frame.v[i] * v * p.profile.depth / 2), g = gapTo(q, c); return g !== null && g < 3; }));   // do they touch?
const base = { kind: 'portal', build: 'joist', roof: 'gable', spans: '12000', bays: '6000', girt: '8CS2.5x070', girts: '1500 2x1500' }, X = { jrun: 'across', spans: '2x9000' }, ONE = { roof: 'mono', spans: '9000' }, A3 = { jtop: 'L3x3x1/4', jbot: 'L3x3x1/4' }, BIG = { ...ONE, ...A3, jname: '32LH08', raf: 'W18x97' }, W18 = { ...ONE, ...A3, raf: 'W18x50' };
const said = (rec) => { const r = cleanRec({ ...base, ...rec }); return buildGen(r, buildOpts(starterState(), r, (n) => getProfile(n, []))); }, codes = (rec) => said(rec).problems.map((q) => q.code), tells = (rec, code, yes = true) => ok(codes(rec).includes(code) === yes, code + (yes ? ' is told: ' : ' is not told: ') + codes(rec)), refused = (rec, code) => ok(said(rec).problems.some((q) => q.hard && q.code === code), code + ' stops it: ' + codes(rec));
const rows = (rec) => said(rec).stats.layout.bridged[0].rows, count = (rec, k) => rows(rec).filter((r) => r.kind === k).length;

{ // SJI 100-2020 Table 5.5-1: the longest span with so many rows, and one row more past it
  for (const [name, spans] of Object.entries({ '18K4': [20, 30, 41, 48], '18K3': [18, 26, 40], '26K5': [28, 41, 52], '24K5': [20, 30, 42, 48], '28K6': [28, 41, 54, 56], '30K7': [29, 44, 60], '24K8': [25, 39, 48], '22K11': [24, 39, 44], '30K12': [29, 47, 60], '24LH06': [26, 45, 60, 75], '28LH09': [26, 48, 64, 80], '52DLH12': [34, 55, 74, 92, 111], '22KCS4': [24, 39, 44], '10KCS2': [17, 26, 28] }))
    spans.forEach((f, i) => { ok(bridgingRule(name, f * FOOT).rows === i + 1, `${name} over ${f} ft: ${i + 1}, not ${bridgingRule(name, f * FOOT).rows}`); const more = bridgingRule(name, (f + 0.1) * FOOT), last = i === spans.length - 1; ok(last && sectionOf(name).series === 'K' ? more.past === true && more.most === f : more.rows === i + 2 && !more.past, `${name} just over ${f} ft`); });
  ok(bridgingRule('18LHSP05', 9000).rows === null && bridgingRule('nothing', 9000).rows === null, 'one that is not in the table is not guessed');
}
{ // OSHA 1926.757 Tables A and B: bolted from the span printed there on
  const kind = (n, ft) => bridgingRule(n, ft * FOOT).kind;
  for (const [name, ft] of Object.entries({ '18K4': 32, '12K1': 23, '16K3': 30, '24K6': 39, '30K12': 54, '18KCS2': 35, '30KCS5': 54, '18LH02': 33, '24LH06': 45, '32LH08': 55, '36LH09': 57 })) ok(kind(name, ft - 0.1) === 'any' && kind(name, ft) === 'mid', `${name} from ${ft} ft`);
  for (const [name, ft] of Object.entries({ '22K10': 40, '22K11': 40, '26K9': 44, '28LH06': 42, '28LH07': 54, '28LH08': 54 })) ok(kind(name, ft - 0.1) === 'any' && kind(name, ft) === 'mid', `${name}: where the two sources differ, the shorter span: ${ft} ft`);
  ok(kind('24K12', 47) === 'any' && kind('28LH09', 56) === 'any', 'not mandatory is not asked up to 60 ft');
  ok(['28LH09', '18K4'].every((n) => kind(n, 60.1) === 'all' && kind(n, 100.1) === 'first' && kind(n, 144.1) === 'other') && kind('28LH09', 60) === 'mid', 'over 60, 100 and 144 ft');
  for (const [n, ft] of [['24LH08', 50.85], ['28LH09', 58.73], ['20K10', 45.9]]) { const r = bridgingRule(n, ft * 304.8), at = bridgingRule(n, 2 * parseInt(n, 10) * 304.8); ok(r.kind === 'mid' && r.safe && Math.abs(r.long - parseInt(n, 10) * 609.6) < 0.1 && at.kind === 'any' && !at.long, n + ': over 24 times its depth a row is bolted'); }
  const R = bridgingRule('', 6000); ok(R.kind === 'mid' && !R.known, 'one that OSHA does not have: bolted, to be on the safe side');
}
{ // the spacing of Eq. 5.5-2 and the radii of gyration
  near(rowSpacing(457.2, 9144, 10), (124 + 0.67 * 18 + 28 * 18 / 30) * 10, 0.01, 'an 18 in joist over 30 ft'); near(rowSpacing(2000, 9144, 10), 1700, 0.01, 'no more than 170 ry');
  near(radii(getProfile('L2x2x1/8', [])).min, 0.398 * 25.4, 0.15, 'the least of an L2x2x1/8, by the AISC table'); near(radii(getProfile('L3x3x1/4', [])).u, 0.926 * 25.4, 0.4, 'and that of an L3x3x1/4 about its leg');
}
{ // how many the form makes
  ok(count({}, 'level') === 1 && count({}, 'cross') === 0, '18K4 over 6 m: one level row'); ok(count({ bays: '9000' }, 'level') === 2, 'over 9 m: two'); ok(count({ bays: '9800' }, 'level') === 2 && count({ bays: '9800' }, 'cross') === 1, 'over 9.8 m, 32 ft: three, and the middle one bolted');
  const mid = rows({ bays: '9800' }).find((r) => r.kind === 'cross'); near(mid.s, 4900, 150, 'by midspan'); ok(count({ ...ONE, bays: '9800', jname: '24K6' }, 'level') === 3 || count({ ...ONE, bays: '9800', jname: '24K6' }, 'cross') === 0, 'a deeper one under its span has none bolted');
  const far = rows({ ...BIG, bays: '19500' }); ok(far.filter((r) => r.kind === 'cross').length === 4 && !far.some((r) => r.kind === 'level'), 'over 60 ft all are bolted');
  ok(count({ jbk: 'own', jbr: 2, bays: '9800' }, 'cross') === 1 && rows({ jbk: 'own', jbr: 2, bays: '9800' }).filter((r) => r.kind !== 'up').length === 3, 'an even number gets one more, so that one is by midspan');
  ok(cleanRec({ ...base, jbr: 0 }).jbk === 'own' && cleanRec(base).jbk === 'code' && !said({ jbr: 0 }).members.some((q) => /^B\d/.test(q.key)), 'none, where none are asked for');
  ok(count({ jby: 'shop', jeq: '18K4', bays: '9000' }, 'level') === 2, 'a joist of the shop with a designation goes by it'); const L = said({ jby: 'shop', bays: '12000' }).stats.layout.bridged[0].rows.filter((r) => r.kind !== 'up').map((r) => r.s); ok([0, ...L].every((s, i) => ([...L, 12000][i] - s) < rowSpacing(450, 12000, radii(getProfile('2L2x2x3/16x19MM', [])).u) + 400), 'one without is held to the spacing: ' + L);
  const C = said({ ...X, can: 1500 }).stats.layout.bridged[0].rows.filter((r) => r.kind === 'level'); ok(C.length === 2 && C.every((r, i) => Math.abs(r.s - 9000 * (i + 1) / 3) < 450), 'a canopy does not move the rows: they are measured from the support: ' + C.map((r) => r.s));
}
{ // the ends of the lines, and uplift
  const r = said({}), has = (k) => r.members.filter((q) => k.test(q.key)), ends = r.members.filter((q) => /^J1\.\d+\.1$/.test(q.key)).length - 1;
  ok(count({}, 'up') === 2 && count({ jup: false }, 'up') === 0, 'a line near each end, if it is asked for'); ok(has(/^B1\.1\.u1b\d$/).length && !has(/^B1\.1\.u1t/).length, 'under the bottom chord only');
  for (const g of [1, ends]) { ok(has(new RegExp(`^B1\\.1\\.(\\d+|u\\d)\\.x${g}[ab]$`)).length === 6, `crossed angles at every line between joists ${g} and ${g + 1}`); const h = has(new RegExp(`^B1\\.1\\.h${g}\\.\\d+$`)), y = h.flatMap((q) => [q.start[1], q.end[1]]); ok(h.length >= 3 && Math.min(...y) < 700 && Math.max(...y) > 5300, `and a truss along all of them: ${h.length}`); }
  const A = radii(getProfile('L2x2x1/8', [])).min; ok(has(/^B\d\.\d\.h/).every((q) => Math.hypot(...[0, 1, 2].map((i) => q.end[i] - q.start[i])) <= 200 * A + 120), 'none of its angles is too slender');
  ok(r.stats.layout.bridged.length === 2 && said({ bays: '2x6000' }).stats.layout.bridged.length === 4, 'in each bay of each slope');
}
{ // what is said
  tells({}, 'joist-bridge-rows'); tells({}, 'joist-bridge-end'); tells({}, 'joist-bridge-low'); tells({ jby: 'shop' }, 'joist-bridge-low', false); tells({ jby: 'shop' }, 'joist-bridge-own'); tells({ jby: 'shop', jeq: '18K4' }, 'joist-bridge-own', false); tells({ jname: '18KSP' }, 'joist-bridge-unknown'); tells({ bays: '15000' }, 'joist-bridge-past');
  tells({ jbk: 'own', jbr: 1, bays: '9000' }, 'joist-bridge-few'); tells({ jbk: 'own', jbr: 2, bays: '9000' }, 'joist-bridge-few', false); tells({ jbk: 'own', jbr: 2, bays: '10000' }, 'joist-bridge-few', false); tells({ jname: '24LH08', bays: '15500', ...W18 }, 'joist-bridge-long'); tells({ jname: '24LH08', bays: '15500', ...W18 }, 'joist-bridge-long-mid'); tells({ jname: '24LH06', ...W18 }, 'joist-bearing', false); tells({ jname: '24LH07', ...W18 }, 'joist-bearing'); tells({ bays: '9800' }, 'joist-bridge-mid'); tells({ bays: '9000' }, 'joist-bridge-mid', false); tells({ jby: 'shop' }, 'joist-bridge-safe'); tells({ ...BIG, bays: '19500' }, 'joist-bridge-all'); tells({ jup: false }, 'joist-no-uplift'); tells({ jbr: 0 }, 'joist-bridge-end', false);
  tells({ jstep: 3500 }, 'joist-anchor-slim'); tells({ jstep: 3500 }, 'joist-bridge-end', false); { const p = getProfile('L2x2x1/8', []), k = 0.75, small = { ...p, name: 'small', depth: p.depth * k, width: p.width * k, loops: p.loops.map((l) => l.map((q) => q.map((v) => v * k))) }, r = cleanRec({ ...base, ...ONE, spans: '11900', jstep: 4000, jbs: 'small' }); ok(buildGen(r, buildOpts(starterState(), r, (n) => (n === 'small' ? small : getProfile(n, [])))).problems.some((q) => q.code === 'joist-bridge-slim'), 'a small angle of the project between joists far apart is too slender'); } tells({}, 'joist-bridge-slim', false); refused({ cb: 24 }, 'joist-bridge-small'); refused({ jbk: 'own', jbr: 12, jp: 2000 }, 'joist-bridges');
}
const CASES = { bought: { bays: '9800' }, 'of the shop': { bays: '9800', jby: 'shop' }, 'over 60 ft': { ...BIG, bays: '19500' }, across: { ...X, bays: '6000' }, 'across, of the shop, sloping': { ...X, slope: 25, jby: 'shop', can: 1200, over: 600 }, 'three joists': { ...ONE, spans: '5000', jstep: 2200 }, 'two joists': { ...X, ...ONE, bays: '1800', jstep: 4000 }, 'short panels': { ...ONE, jp: 250 }, 'deep, steep': { slope: 35, raf: 'W24x76', jname: '30K9' }, 'many rows': { jbk: 'own', jbr: 5, bays: '9000' }, 'heavier angles': { jbs: 'L3x3x1/4', bays: '9800' } };
for (const [name, rec] of Object.entries(CASES)) {
  const m = new Model(starterState()); try { m.change('p', (tx) => putGen(tx, { rec: { ...base, ...rec }, tr })); } catch (e) { ok(false, name + ': ' + e.message); continue; }
  const b = build(m.state), cl = clashCheck(m.state, b).clashes; ok(!b.problems.length, name + ': sound: ' + b.problems.map((q) => q.text).slice(0, 2)); ok(!cl.length, name + ': no clash: ' + JSON.stringify(cl[0] || '').slice(0, 200));
  const by = m.state.gens[0].made.b, mine = new Set(Object.entries(by).filter(([k]) => /^B\d/.test(k)).map(([, v]) => v[0])), held = new Map(); for (const q of boltedHoles(b, (x) => mine.has(x.loose))) held.set(q.bolt.loose, (held.get(q.bolt.loose) || 0) + 1); ok(mine.size && [...mine].every((id) => held.get(id) === 2), name + ': every bolt goes through two pieces'); ok(!boltLimits(m.state, b).length, name + ': far enough from the edges: ' + boltLimits(m.state, b).map((q) => q.text)[0]);
  ok(said(rec).problems.every((p) => tr('gen.prob.' + p.code) !== 'gen.prob.' + p.code), name + ': all is said in words');
}
{ // whose the clips are, and room for the wrench
  for (const jby of ['bought', 'shop']) { const m = new Model(starterState()); m.change('p', (tx) => putGen(tx, { rec: { ...base, jby }, tr })); const b = build(m.state), clips = b.parts.filter((p) => /c\d$/.test(m.state.members.find((q) => q.id === p.member)?.gen || '') && p.type === 'plate'), kg = b.parts.reduce((a, p) => a + p.weight, 0), marks = markParts(b); ok(clips.length > 8 && clips.every((p) => (jby === 'bought') === !!(p.bought && p.within)), jby + ': the clips come with the joist or are ours'); near(marks.parts.reduce((a, q) => a + q.count * q.unitWeight, 0), kg, 1, jby + ': the marks weigh what is built'); const l = constructability(m.state, b).filter((q) => /access/.test(q.code)); ok(!l.length, jby + ': room for the wrench: ' + JSON.stringify(l[0] || '').slice(0, 200)); }
}
{ // every place where the bridging meets a joist is fixed: welded, or bolted to a clip that is on the joist
  for (const [name, rec] of Object.entries({ bought: { bays: '9800' }, shop: { bays: '9800', jby: 'shop' }, 'across, bought': { ...X, bays: '6000' }, 'across, shop': { ...X, bays: '6000', jby: 'shop' }, 'over 60 ft': { ...BIG, bays: '19500' } })) {
    const m = new Model(starterState()); m.change('p', (tx) => putGen(tx, { rec: { ...base, ...rec }, tr })); const b = build(m.state), key = new Map(m.state.members.map((q) => [q.id, (q.gen || '').split(':')[1] || ''])), J = (id) => (key.get(id.split('.')[0]) || '').replace(/b$/, ''), isJ = (k) => /^J/.test(k);
    const mine = b.parts.filter((p) => /^B\d/.test(key.get(p.member) || '') && p.type !== 'plate'), joists = b.parts.filter((p) => isJ(J(p.id)) && p.type !== 'plate' && p.profile.kind === 'L'), welds = b.welds.filter((w) => w.hand), loose = []; let met = 0;
    const at = (p) => { const u = Math.hypot(p.profile.width, p.profile.depth) / 2 + 3, c = [p.start, p.end]; return [0, 1, 2].map((i) => [Math.min(c[0][i], c[1][i]) - u, Math.max(c[0][i], c[1][i]) + u]); };
    for (const p of mine) {
      const k = key.get(p.member), x = /\.x\d+[ab]$/.test(k), on = new Set(welds.filter((w) => w.between.includes(p.id)).map((w) => J(w.between.find((q) => q !== p.id))));
      if (x) { const clips = b.parts.filter((q) => (key.get(q.member) || '').startsWith(k + 'c')), hosts = new Set(clips.map((c) => J(c.attachTo))); met += 2; if (hosts.size !== 2 || (/shop/.test(name) && clips.some((c) => !welds.some((w) => w.between.includes(c.id) && w.between.some((q) => isJ(J(q))))))) loose.push(k); continue; }
      const A = at(p), touched = new Set(joists.filter((q) => { const B = at(q); return A.every((r, i) => r[0] < B[i][1] && r[1] > B[i][0]) && near2(p, q); }).map((q) => J(q.id))); met += touched.size; for (const j of touched) if (!on.has(j)) loose.push(k + ' at ' + j); if (!touched.size) loose.push(k + ' touches nothing');
    }
    ok(met > 20 && !loose.length, `${name}: ${met} places, all fixed: ` + loose.slice(0, 4)); ok(!b.problems.length, name + ': the welds are sound: ' + b.problems.map((q) => q.text)[0]);
    m.change('mirror', (tx) => transformRefs(tx, tx.s, m.state.members.map((q) => ({ kind: 'member', id: q.id })), mirrorXf([0, 1000], [1000, 1000]))); const pr = build(m.state).problems; ok(!pr.length, name + ': and in its mirror image: ' + pr.map((q) => q.text)[0]);
  }
}
console.log(`joist-bridging: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
