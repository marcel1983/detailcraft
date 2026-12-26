#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-tank-anchor.mjs — the anchor rods and chairs of a tank: the calculation (tank/anchor.js) against figures worked out apart from it, where they stand (tank-anchor.js), the steel that is made of them
 * (gen-tank-anchor.js: marks, welds, clashes, rods) and their sheet, in the three languages. What the app does with their record is in test-detailcraft-tank-anchor-app.mjs. DOM-free.
 *   node bin/test-detailcraft-tank-anchor.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), HERE = fs.existsSync(path.join(REPO, '..', 'server')) ? path.join(REPO, '..') : path.join(REPO, '..', '..');
const app = (f) => import(pathToFileURL(path.join(HERE, 'app', f)).href), words = (l) => JSON.parse(fs.readFileSync(path.join(HERE, `app/lang/${l}.json`), 'utf8'));
const I = await app('i18n.js'); I.init({ strings: words('en') });
const E = await app('tank/anchor.js'), A = await app('tank-anchor.js'), { tankOfSample } = await app('sample-tank.js'), { Model } = await app('model.js'), { build } = await app('build.js'), { markParts } = await app('marks.js'), { putGen } = await app('gen-make.js'), { cleanRec, buildGen } = await app('gen-kinds.js'), { getProfile: profileOf } = await app('profiles.js'), { lookInto } = await app('gen-clash.js'), { drawingSet } = await app('drawings.js');
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL ' + m); } }, eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m}: ${JSON.stringify(a)?.slice(0, 400)} against ${JSON.stringify(b)?.slice(0, 400)}`), near = (a, b, m, by = 0.005) => ok(Math.abs(a - b) <= Math.abs(b) * by, `${m}: ${a} against ${b}`);
const IN = 25.4, K = 4448.2216, KSI = K / IN / IN, NONE = { ...A.CHAIR_DEFAULTS }, X = (o = {}, C = {}) => ({ sys: 'si', code: 'api650-13', shop: false, D: 6008, t1: 8, CA: 0, m: 8, mCA: 0, Fty: 250, beyond: 52, fillet: 8, most: 2300, U: { quake: 1194183, wind: null }, C: { ...NONE, ...C }, ...o }), row = (o, id) => o.rows.find((q) => q.id === id);

console.log('the method, against figures worked out apart from it');
{
  for (const [h, s] of [[6, 57.535], [8, 41.252], [10, 31.310], [12, 24.762]]) near(E.shellStress({ P: 19.4 * K, e: 1.901 * IN, a: 4.5 * IN, h: h * IN, t: 0.25 * IN, m: 0.25 * IN, R: 180 * IN }).S / KSI, s, `the shell over a chair of ${h} in.`, 1e-3);
  const w = E.weldLoads({ P: 19.4, e: 1.901, a: 4.5, h: 12 }); near(w.Wv, 0.6807, 'the pull on the weld', 1e-3); near(w.Wh, 0.2458, 'and its turn', 1e-3); near(w.W, 0.7237, 'and both', 1e-3); near(E.topNeed({ P: 19.4, S: 25, f: 0.875, g: 2.5, d: 1.5 }), 0.734, 'the top plate', 1e-3); near(E.topStress({ P: 19.4, f: 0.875, c: 0.734, g: 2.5, d: 1.5 }), 25, 'and back', 2e-3);
  near(E.rodOf(31.75).area, Math.PI / 4 * (31.75 - 1.3 / 7 * IN) ** 2, 'the root of the thread', 1e-3); eq(E.rodOf(33), null, 'no rod of 33');
}
console.log('what is chosen and what fails');
{
  const s = E.planChairs(X({}, { n: 12, d: 31.75 })), z = s.size; eq([s.n, s.rod.name, z.e, z.a, z.b, z.g, z.h, z.w, z.wTop, s.fails.length, s.why], [12, '1-1/4', 82, 125, 130, 60, 365, 6, 6, 0, []], 'the sample'); near(s.P, 248 * E.rodOf(31.75).area, 'what the chair holds: the yield of its rod'); near(s.S, 201.46, 'the shell over it'); near(row(s, 'rod-quake').v, 1194183 / 12 / E.rodOf(31.75).area, 'the rod'); near(z.c, 22.23, 'top plate'); near(z.j, 15.88, 'side plate'); near(s.bolt, 6016 + 164, 'the bolt circle');
  const f = E.planChairs(X()); eq([f.n, f.rod.name], [12, '1-1/4'], 'left open it chooses the same'); ok(f.free.has('n') && f.free.has('d') && !s.free.has('n'), 'and says what it chose');
  eq(E.planChairs(X({}, { n: 4, d: 25.4 })).fails.map((q) => q.id).filter((q) => ['apart', 'rod-quake'].includes(q)), ['apart', 'rod-quake'], 'too few and too thin'); eq(E.planChairs(X({}, { n: 12, d: 31.75, ca: 8 })).fails.map((q) => q.id).includes('least'), true, 'eaten under 1 in.');
  for (const [k, v, id] of [['e', 50, 'e-api'], ['b', 105, 'edge'], ['h', 200, 'high'], ['h', 600, 'high-most'], ['c', 10, 'top'], ['j', 6, 'side'], ['g', 35, 'gap'], ['a', 70, 'wide'], ['k', 90, 'foot'], ['w', 3, 'weld']]) ok(E.planChairs(X({}, { n: 12, d: 31.75, [k]: v })).fails.some((q) => q.id === id), `typed ${k} ${v} does not comply: ${E.planChairs(X({}, { n: 12, d: 31.75, [k]: v })).fails.map((q) => q.id)}`);
  ok(E.planChairs(X({}, { n: 12, d: 31.75, end: 'hook' })).fails.some((q) => q.id === 'hooked'), 'hooks do not hold an earthquake'); ok(!E.planChairs(X({ U: { quake: null, wind: 400000 } }, { n: 12, d: 31.75, end: 'hook' })).fails.some((q) => q.id === 'hooked'), 'the wind may');
  const w = E.planChairs(X({ U: { quake: null, wind: 1194183 } }, { n: 12, d: 31.75 })); eq(w.by, 'wind', 'the wind'); near(w.P, Math.min(1.5 * 1194183 / 12, 0.8 * 248 * E.rodOf(31.75).area), 'its own rule'); const p = E.planChairs(X({}, { n: 12, d: 31.75, pull: 60, as: 'wind' })); eq([p.pulls.length, p.pulls[0].typed, Math.round(p.pulls[0].T)], [1, true, 60000], 'a pull that somebody gave goes before');
  for (const [o, why] of [[{ code: 'api650-10' }, 'edition'], [{ code: 'awwa-d100-21' }, 'edition'], [{ code: 'none' }, 'std'], [{ U: { quake: null, wind: null } }, 'load'], [{ U: { quake: 0, wind: 0 } }, 'idle']]) { const q = E.planChairs(X(o)); eq(q.why, [why], 'not calculated: ' + why); ok(!q.steps.length && q.size.c > 0 && !q.rows.some((x) => x.kind === 'stress'), why + ': sizes to start with, no strength'); ok(q.open.includes('concrete'), 'and the concrete is not checked'); }
  eq(row(E.planChairs(X({ Fty: null })), 'shell').ok, null, 'a steel without its strength: neither yes nor no'); ok(row(E.planChairs(X({}, { n: 12, d: 31.75, dT: 100 })), 'e-api').least > row(s, 'e-api').least + 3.5, 'the bottom grows with the heat'); const u = E.planChairs(X({ sys: 'us' }, { n: 12, d: 31.75 })); near(u.S, s.S, 'the same in US units'); ok(/kip/.test(JSON.stringify(u.steps)), 'its steps in kip');
  for (const D of [3000, 9000, 20000, 60000]) for (const t1 of [5, 8, 12, 25]) for (const U of [2e4, 5e5, 5e6, 4e7]) { const q = E.planChairs(X({ D, t1, m: 8, U: { quake: U, wind: null } })); ok(!/null,"P"|NaN/.test(JSON.stringify(q.size)) && q.n >= 4 && q.apart <= 3000.1 && Object.values(q.size).every((v) => typeof v !== 'number' || Number.isFinite(v)), `${D} ${t1} ${U}: whole`); ok(q.fails.every((k) => ['shell', 'rod-quake', 'high-most', 'top', 'side-area', 'side'].includes(k.id)), `${D} ${t1} ${U}: ${q.fails.map((k) => k.id)}`); }
}
console.log('where they stand');
{
  const seams = [12, 100, 190, 280], T = A.turnFor(12, seams, 3000, 60); const d = Math.min(...seams.flatMap((s) => Array.from({ length: 12 }, (_, i) => Math.abs(((s - T.at - i * 30) % 360 + 540) % 360 - 180)))); near(T.clear, d * Math.PI / 180 * 3000 - 60, 'the clear distance is true'); ok(T.clear >= A.SEAM_CLEAR, 'and enough'); eq(A.turnFor(12, seams, 3000, 60, 7.3).at, 7.3, 'typed, it is kept'); eq(A.turnFor(8, [], 3000, 60), { at: 0, clear: Infinity }, 'no seams');
}
console.log('the steel');
{
  const S0 = tankOfSample(), make = (o = {}, more = {}) => { const m = new Model(); let out; m.change('x', (tx) => { out = putGen(tx, { rec: { ...S0, ...more, chairs: { ...S0.chairs, ...o } }, tr: I.t }); }); return { m, out, g: m.state.gens?.[0], b: build(m.state) }; };
  const cases = { sample: [{}], 'wide gap': [{ g: 65 }], 'thick sides': [{ c: 15, j: 20, g: 75 }], sixteen: [{ n: 16, d: null }], nine: [{ n: 9, d: null, h: 400, a: 150 }], turned: [{}, { angle: 33.3, origin: [1234, 567, 100] }], 'annular plates': [{}, { bottom: { kind: 'lap', t: 6, mat: 'A36' }, ring: { t: 8, mat: 'A36' } }], 'a ring over them': [{}, { rings: { at: [600], sec: 'L3x3x1/4' } }] };
  for (const [name, [o, more]] of Object.entries(cases)) {
    const { m, out, g, b } = make(o, more); if (!g) { ok(false, name + ': not made'); continue; } const n = out.stats.chairs.n, k = markParts(b), of = (re) => m.state.members.filter((x) => re.test(x.gen || '')), one = (l, f) => new Set(l.map((x) => f.get(x.id))).size;
    eq([of(/:QT/).length, of(/:QA/).length, of(/:QB/).length, m.state.bolts.length], [n, n, n, n], name + ': a chair and a rod at each'); eq([one(of(/:QT/), k.asmMark), one(of(/:Q[AB]/), k.partMark)], [1, 1], name + ': one mark for the chairs and one for their sides'); let it = lookInto({ model: m, built: b, made: { id: g.id } }), r; do r = it.next(); while (!r.done); ok(!r.value?.length && !(r.value?.hits?.length), name + ': they touch nothing ' + JSON.stringify(r.value)?.slice(0, 200)); eq(b.problems.map((p) => p.text), [], name + ': the model has nothing against them');
    const w = Object.keys(g.made.w).filter((x) => /^Q/.test(x)); ok(w.length % n === 0 && w.length >= 5 * n, `${name}: each has all its welds (${w.length})`);
  }
  const { m, out } = make(), q = m.state.bolts[0], C = out.stats.chairs, hi = Math.max(...m.state.bolts.map((b) => b.head[2])), rad = Math.hypot(q.head[0], q.head[1]); eq([q.kind, q.grade, q.onPlate, q.lock, q.proj], ['ANCHORBOLT', 'F1554 Gr 36', true, true, 87.3], 'a rod with its two nuts, over its washer'); near(rad * 2, 6180, 'on its circle'); near(q.length, C.long, 'its length'); near(C.long, 100 + 365 + 8 + 25 + 600, 'projection, chair, bottom, grout and embedment'); ok(hi > 365 && C.kg > 5 && C.rodsKg > 50, 'weights'); ok(m.state.bolts.every((b) => { const a = Math.atan2(b.head[1], b.head[0]) * 180 / Math.PI; return Math.abs(((a - C.at) % 30 + 45) % 30 - 15) < 0.05; }), 'a twelfth of a turn apart');
  const seam = make({ at: 0.1 }); ok(seam.out.problems.some((p) => /chair/.test(p.code)) || seam.out.stats.chairs.clear >= 75, 'over a seam it is said'); ok(!buildGen(cleanRec({ ...S0, chairs: undefined }), { profileOf }).stats.chairs, 'none that nobody asked for');
}
console.log('the sheet');
for (const l of ['en', 'es-MX', 'es-ES']) {
  I.init({ strings: { ...words('en'), ...words(l) }, locale: l }); const m = new Model(); m.change('x', (tx) => putGen(tx, { rec: tankOfSample(I.t), tr: I.t })); const b = build(m.state), S = drawingSet(m.state, b, markParts(b), { date: '2026-12-26' }).sheets, s = S.find((q) => q.id === 'gen:z1:anchor'), text = JSON.stringify(s?.items); ok(!!s, l + ': there is one'); ok(!/undefined|NaN|gen\.|\{\w+\}/.test(text), l + ': its words ' + (text?.match(/.{30}(undefined|NaN|gen\.|\{\w+\}).{20}/) || [''])[0]); for (const q of ['6180', '365', '125', '130', '15°', '345°', 'F1554 Gr 36', l === 'en' ? 'EXAMPLE' : 'EJEMPLO']) ok(text.includes(q), `${l}: it says ${q}`);
}
console.log('the help works the sample with the figures of the program');
{
  const S0 = tankOfSample(), run = (o) => buildGen(cleanRec({ ...S0, chairs: { ...S0.chairs, ...o } }), { profileOf }).stats, s = run({}), c = s.chairs, k = (v, n = 0) => (v / 1000).toFixed(n), q = s.calc.quake, mm = (v) => String(Math.round(v)), said = [`J = ${q.over.J.toFixed(2)}`, `${k(c.pulls[0].U)} kN`, `${c.S.toFixed(1)} MPa`, `${c.rows.find((x) => x.id === 'top').v.toFixed(1)} MPa`, `${c.rows.find((x) => x.id === 'side-area').v.toFixed(1)} MPa`, `${c.rows.find((x) => x.id === 'rod-quake').v.toFixed(1)} MPa`, `${c.area.root.toFixed(1)} mm²`, `${mm(c.long)} mm`, `${mm(c.bolt)} mm`, `${Math.floor(Math.min(c.clear.shell, c.clear.base))} mm`, `${k(c.pulls[0].U / 7)} kN`, `${mm(c.size.h)} mm`, `${mm(c.size.e)} mm`];
  const rows = [8, 12, 16].map((n) => { const x = run({ n, d: null }).chairs; return `${x.rod.name} in. | ${k(x.pulls[0].T, n === 8 ? 0 : 1)} kN | ${k(x.P)} kN | ${mm(x.size.h)} mm`; });
  for (const l of ['', 'es-MX/', 'es-ES/']) { const h = fs.readFileSync(path.join(HERE, `app/help/${l}tank-anchors.md`), 'utf8').replaceAll('**', ''); for (const w of [...said, ...rows]) ok(h.includes(w), `${l || 'en'}: the help says ${w}`); }
}
console.log(`tank-anchor: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
