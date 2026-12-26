#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-back7-calc.mjs — faults of the calculation that reviewers found in the small requests to the main repository and that this copy had too: Eurocode combinations left out at
 * the limit, free ends by direction and after a second-order run, a slender member bent both ways, too much slab steel, uplift notes, the worst of many combinations for a footing.
 * Hand values beside each. Invented models only. Run: node tests/bin/test-detailcraft-back7-calc.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), HERE = fs.existsSync(path.join(REPO, '..', 'server')) ? path.join(REPO, '..') : path.join(REPO, '..', '..');
const load = (f) => import(pathToFileURL(path.join(HERE, 'app', f)).href), strings = (l) => JSON.parse(fs.readFileSync(path.join(HERE, 'app/lang', l + '.json'), 'utf8'));
let pass = 0, fail = 0;
const ok = (c, m, x) => { if (c) pass++; else { fail++; console.log('FAIL ' + m + (x === undefined ? '' : ': ' + JSON.stringify(x))); } }, near = (a, b, tol, m) => ok(Math.abs(a - b) <= tol, `${m}: ${a} vs ${b} (tol ${tol})`);
const part = async (name, fn) => { try { await fn(); } catch (e) { fail++; console.log(`FAIL ${name} threw: ${e.stack.split('\n').slice(0, 2).join(' | ')}`); } };
const I = await load('i18n.js'); I.init({ strings: strings('en') });
const FC = await load('frame/frame-combos.js'), AN = await load('analysis.js'), FD = await load('frame/frame-design.js'), FS = await load('frame/frame-solve.js'), F = await load('foundation.js');

await part('Eurocode: what is left out when there are too many', async () => {
  const list = (...k) => k.map((kind, i) => ({ id: kind[0].toUpperCase() + i, name: kind + i, kind })), strength = (cases, o) => FC.generateCombos('en', cases, o).combos.filter((c) => c.limit === 'strength');
  // kN at one support, up positive: dead -20, live -8 and +10, snow -5, roof -6, the wind that lifts +30: 1.5 · 30 + 1.5 · 0.7 · 10 - 20 = 35.5, whichever of the four winds it is
  const full = list('dead', 'live', 'live', 'snow', 'roof', 'wind', 'wind', 'wind', 'wind'), kept = strength(full), up = (cs, id) => Math.max(...cs.map((c) => c.factors.reduce((s, x) => s + x.f * ({ D0: -20, L1: -8, L2: 10, S3: -5, R4: -6, [id]: 30 }[x.case] || 0), 0)));
  ok(FC.generateCombos('en', full).warnings.some((w) => w.code === 'too-many'), 'there are more than are kept');
  for (const id of ['W5', 'W6', 'W7', 'W8']) near(up(kept, id), 35.5, 1e-9, 'uplift of a full building, ' + id);
  // the plain ones stay however many winds there are: each wind alone on the dead load, and with everything beside it
  const w = Array.from({ length: 12 }, (_, i) => 'W' + (i + 4)), f = (c, id) => c.factors.find((x) => x.case === id)?.f ?? 0, many = strength(list('dead', 'live', 'live', 'snow', ...Array(12).fill('wind')));
  ok(w.every((id) => many.some((c) => c.factors.length === 2 && f(c, 'D0') === 1 && f(c, id) === 1.5) && many.some((c) => c.factors.length === 5 && f(c, 'D0') === 1.35 && f(c, id) === 1.5)), 'the plain ones are kept');
  const { asce7Combos } = await load('frame/combos-asce7.js'), asd = asce7Combos([['D', 'dead'], ['L', 'live'], ['S', 'snow'], ['W', 'wind']].map(([id, kind]) => ({ id, name: kind, kind })), { method: 'asd' }).combos.filter((c) => f(c, 'W') === 0.45);
  ok(asd.length && asd.every((c) => /2\.4\.1 \(6\)/.test(c.clause)), 'D + 0.75 L + 0.45 W is (6) in ASCE 7-16', asd.map((c) => c.clause));
});

const mem = (id, type, profile, start, end, o = {}) => ({ id, name: id, type, profile, start, end, rotation: 0, material: 'A992', ...o }), st = (members) => ({ name: 't', members, connections: [], profiles: [], plates: [] });
const only = (loads, o = {}) => AN.cleanAnalysis({ ...AN.ANALYSIS_DEFAULTS(), cases: [{ id: 'D', name: 'Dead', kind: 'dead', selfWeight: 0, loads }], combos: [{ id: 'S', name: 'S', limit: 'strength', factors: [{ case: 'D', f: 1 }] }], ...o });
const US = { code: 'asce-aisc', grade: 'A992' }, EU = { code: 'en', grade: 'S355' }, ALL = Array(6).fill(true);
const check = (members, loads, supports, d = US, second = false) => {
  const r = AN.analyse(st(members), only(loads, { supports })), sol = second ? FS.solveFrame(r.frame.model, { secondOrder: true }) : r.sol; if (!sol.ok) throw Error(JSON.stringify(sol.error));
  return FD.checkFrame(r.frame.model, sol, d).members.filter((m) => m.id.split('.')[0] === 'c');
};
const col = (h, o) => mem('c', 'column', 'W12X50', [0, 0, 0], [0, 0, h], o), down = (z, kN) => ({ type: 'node', at: [0, 0, z], F: [0, 0, -kN * 1e3, 0, 0, 0] });
const X = mem('sx', 'beam', 'W8X31', [0, 0, 4500], [3000, 0, 4500]), Y = mem('sy', 'beam', 'W8X31', [0, 0, 4500], [0, 3000, 4500]), far = [{ at: [3000, 0, 4500], fix: ALL }, { at: [0, 3000, 4500], fix: ALL }];

await part('an end free to sway, each way by itself', () => {
  // W12x50 of 9 m with K = 2: KL/r = 361, Fe = 15.1, phi Pn = 112 kN; with K = 1, 449 kN. A strut half way up along the depth: sideways the whole 9 m is free, not its upper half
  const half = check([col(9000), X], [down(9000, 300)], [far[0]]); ok(half.length === 2 && half.every((q) => q.status === 'not-checked' && q.why === 'free-end-k' && q.util === null), '300 kN, held one way at mid height', half.map((q) => [q.status, q.why, q.util]));
  const two = check([col(9000), X], [down(9000, 300)], [far[0]], { ...US, ky: 2, kz: 2 }); for (const q of two) near(q.util, 300 / 112, 0.05, 'with K = 2 it fails by this much');
  ok(check([col(9000, { material: 'S355' }), X], [down(9000, 300)], [far[0]], EU).every((q) => q.why === 'free-end-k'), 'the same to the Eurocode');
  // bent by a load at the free top: no credit for the shape of the moment (F1), also in the piece under the strut
  const bent = check([col(9000), Y], [{ type: 'node', at: [0, 0, 9000], F: [5e3, 0, 0, 0, 0, 0] }], [far[1]]); ok(bent.length === 2, 'two pieces'); ok(check([col(9000), X], [{ type: 'node', at: [0, 0, 9000], F: [5e3, 0, 0, 0, 0, 0] }], [far[0]]).every((q) => q.info.segs.every((s) => s.Cb === 1)), 'Cb = 1 over a length with a free end');
  // held both ways at mid height: only the upper half is free, and the lower one has no word of it
  const both = check([col(9000), X, Y], [down(9000, 300)], far); ok(!both.find((q) => q.id === 'c.1').partial.includes('free-end-k') && both.some((q) => q.partial?.includes('free-end-k') || q.why === 'free-end-k'), 'held both ways', both.map((q) => [q.id, q.why, q.partial]));
});

await part('a second-order run does not answer for K', () => {
  // 130 kN is under the elastic load of the free 9 m column (142 kN) and over its strength (112 kN): the run stands, straight as it is, and with K = 1 it read 29 %
  const m = check([col(9000)], [down(9000, 130)], [], US, true)[0]; ok(m.status === 'not-checked' && m.why === 'free-end-k' && m.util === null, '130 kN', [m.status, m.why, m.util]);
  const low = check([col(9000)], [down(9000, 60)], [], US, true)[0]; ok(low.status === 'partial' && low.partial.includes('free-end-k'), '60 kN passes either way: partly checked', [low.status, low.partial]);
});

await part('the end of a column over its top beam', () => {
  for (const d of [US, EU]) ok(check([col(4650, d === EU ? { material: 'S355' } : {}), X, Y], [down(4650, 0.1)], far, d).every((q) => !q.partial?.includes('free-end-k') && q.why !== 'free-end-k'), 'with next to nothing on it, ' + d.code);
  ok(check([col(4650), X, Y], [down(4650, 40)], far).some((q) => q.partial?.includes('free-end-k')), 'with 40 kN it is said');
});

await part('a slender section bent both ways', () => {
  // W16x26, web too slender to be pushed (E7 is not built): 20 kN on it and both moments at the foot. The two moments alone are over: it fails, whatever the push adds
  const tip = (Fx, Fy) => [{ type: 'node', at: [0, 0, 3000], F: [Fx * 1e3, Fy * 1e3, -20e3, 0, 0, 0] }], one = (Fx, Fy, d = US, o = {}) => check([{ ...col(3000), profile: d === EU ? 'IPE400' : 'W16X26', ...o }], tip(Fx, Fy), [], d)[0];
  const m = one(35, 5), of = (id) => m.sets[0].checks.find((c) => c.id === id)?.ratio; ok(m.status === 'fail' && m.check.id === 'interaction' && of('bending-y') < 1 && of('bending-z') < 1, 'each under 1, together over', [m.status, m.why, m.check]);
  if (m.sets.length) near(m.util, of('bending-y') + of('bending-z'), 0.02, 'the sum of the two (H1-1b with no axial force)');
  const n = one(10, 1); ok(n.status === 'not-checked' && n.util === null, 'with less it is still not said to pass', [n.status, n.util]);
  const eu = one(108, 19, EU, { material: 'S355' }); ok(eu.status === 'fail', 'the Eurocode one too', [eu.status, eu.why, eu.util, eu.check?.id]);
});

await part('a slab with too much steel says its strength', async () => {
  const PM = await load('frame/plate-mesh.js'), SD = await load('frame/slab-design.js'), FM = await load('frame/frame-model.js'), b = (d, s) => ({ d, s });
  const run = (p, topY) => {
    const json = { format: FM.FORMAT, version: FM.VERSION, nodes: [], materials: [{ id: 'c', E: 21500, G: 10750, rho: 0 }], sections: [], members: [], supports: [], cases: [], combos: [] };
    PM.slabPlates(json, { id: 's', outline: [[0, 0], [2000, 0], [2000, 4000], [0, 4000]], z: 0, t: 150, material: 'c', size: 250 });
    json.supports = json.nodes.filter((q) => q.y < 1).map((q) => ({ node: q.id, fix: ALL })); json.cases = [{ id: 'q', kind: 'live', loads: json.plates.map((q) => ({ type: 'area', plate: q.id, dir: 'Z', p: -p / 1000 })) }]; json.combos = [{ id: 'U', factors: [{ case: 'q', f: 1 }], limit: 'strength' }];
    const { model } = FM.cleanFrame(json), r = SD.slabDesign(model, FS.solveFrame(model), { h: 150, cover: 25, fc: 21, fy: 420, bottomX: b(10, 150), bottomY: b(10, 150), topX: b(10, 150), topY }); return { r, ty: r.max.ty, list: SD.slabProblems(r, { t: I.t }).filter((x) => x.id === 'concrete.slab:ty') };
  };
  // 25 mm at 100, d = 102.5: phi Mn = 51.9 kN·m/m by hand (c = 74.2 mm, phi 0.65). With 14 kPa Mu is about 105: no area of steel is enough, and the message asked for an endless one
  const m = run(14, b(25, 100)); near(m.ty.phiMn, 51.9, 0.3, 'phi Mn'); near(m.ty.ratio, m.ty.Mu / m.ty.phiMn, 1e-9, 'the ratio is Mu / phi Mn'); ok(m.ty.over && m.list[0]?.code === 'concrete.slab-over' && /thicker/.test(m.list[0].text), 'what to do is said', m.list.map((x) => x.text));
  // 12 mm at 150: phi Mn = 0.9 · 754 · 420 · (109 - 754 · 420 / (2 · 0.85 · 21 · 1000)) = 28.5 kN·m/m. Those bars do yield; at 20 kPa Mu is over what any steel gives at this depth, and an endless area was asked for
  const thin = run(20, b(12, 150)); ok(!thin.ty.over && !Number.isFinite(thin.ty.need), 'no area is enough'); near(thin.ty.phiMn, 28.5, 0.1, 'phi Mn of ordinary bars'); near(thin.ty.ratio, thin.ty.Mu / thin.ty.phiMn, 1e-9, 'its ratio too');
  ok(thin.list.length === 1 && /thicker/.test(thin.list[0].text) && !/Infinity|too much/.test(thin.list[0].text), 'and it says so', thin.list.map((x) => x.text)); ok(['en', 'es-MX', 'es-ES'].every((l) => /φMn/.test(strings(l)['frame.slab.prob.thin'])), 'in each language');
  ok(run(4, b(25, 100)).ty.ratio > 1 && !run(4, b(16, 150)).ty.over, 'strong enough but not tension-controlled is still a fault; an ordinary slab is left alone');
});

await part('uplift: what is left out', () => { for (const [l, re] of [['en', /tension and shear at once/], ['es-MX', /a tensión y cortante a la vez/], ['es-ES', /a tracción y cortante a la vez/]]) ok(re.test(strings(l)['frame.joint.note.baseupliftonly']), l); });

await part('the worst of many combinations for a footing', () => {
  const foot = (o = {}) => ({ id: 'f1', x: 0, y: 0, top: 0, rotation: 0, L: 3000, B: 2400, H: 500, concrete: '28 MPa', mat: { barX: '#5', sX: 200, barY: '#5', sY: 200, cover: 75, hooks: true }, starters: { on: false }, ...o });
  const SERVICE = ['bearing', 'liftoff', 'settlement', 'sliding', 'overturning'], top = (f, s) => Math.max(...F.checkFooting(f, s, {}).checks.filter((c) => c.status !== 'note' && !SERVICE.includes(c.id)).map((c) => c.ratio));
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647; let bad = 0, t0 = performance.now();
  for (let k = 0; k < 40; k++) {
    const f = foot({ L: 2200 + 1500 * rnd(), B: 1800 + 1200 * rnd(), H: 400 + 250 * rnd() }), two = k % 2, at = [[-700, 0], [700, 100]].slice(0, two ? 2 : 1).map(([x, y]) => (two ? [x, y] : [120, -80]));
    const sets = Array.from({ length: 40 }, () => at.map(([x, y]) => ({ x, y, cx: 350, cy: 350, strength: { P: 300 + 500 * rnd(), Vx: 30 * (rnd() - 0.5), Vy: 30 * (rnd() - 0.5), Mx: 160 * (rnd() - 0.5), My: 160 * (rnd() - 0.5) } })));
    const all = sets.map((s) => top(f, s)); if (all[F.worstSet(f, sets).i] < Math.max(...all) - 1e-9) bad++;
  }
  ok(bad === 0, 'every combination is looked at: the worst was missed in ' + bad + ' of 40 footings');
  // a base wholly in contact: the sum of a plane is its middle, and 1,000 combinations are no wait
  const f = foot(), many = Array.from({ length: 1000 }, (_, k) => [{ x: 0, y: 0, cx: 350, cy: 350, strength: { P: 700 + k / 10, Mx: 10 * Math.sin(k), My: 10 * Math.cos(k) } }]); t0 = performance.now(); F.worstSet(f, many); const ms = performance.now() - t0; ok(ms < 4000, '1,000 combinations in ' + Math.round(ms) + ' ms');
  // 950 kN on 3 x 2.4 m, no moment, plain statics: q = 131.94 kPa; d along x = 500 - 75 - 7.94 = 417: V = 131.94 · 2.4 · (1.5 - 0.175 - 0.417) = 287.5 kN
  near(F.checkFooting(f, [{ x: 0, y: 0, cx: 350, cy: 350, strength: { P: 950 } }], {}).checks.find((c) => c.id === 'shear-x').demand, 287.5, 0.3, 'the shear by hand');
  // a base that lifts at one side: the soil's push past the cut, added up here point by point. With 200 kN at 1.65 m the load falls outside, and 0.9 of the weight of footing and fill presses too and hangs from it
  const past = (P, My, Mx, w = 0) => { const N = P + w * 7.2, p = F.pressureField(N, My / N * 1000, -Mx / N * 1000, 3000, 2400), cut = 0.175 + 0.4170625, n = 600; let V = 0; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) V += (p.q(cut + (i + 0.5) * (1.5 - cut) / n, -1.2 + (j + 0.5) * 2.4 / n) - w) * (1.5 - cut) * 2.4 / n / n; return [p.partial, V]; };
  const shear = (P, My, Mx) => F.checkFooting(f, [{ x: 0, y: 0, cx: 350, cy: 350, strength: { P, My, Mx } }], {}), W = (r) => 0.9 * r.info.W / 7.2;
  for (const [P, My, Mx] of [[600, 450, 0], [600, 450, 100], [600, 100, -400], [200, 330, 40]]) {
    const r = shear(P, My, Mx), hung = r.checks.some((c) => c.id === 'strength-weight'), [lifts, V] = past(P, My, Mx, hung ? W(r) : 0);
    ok(lifts && hung === (P === 200), 'it lifts: ' + [P, My, Mx]); near(r.checks.find((c) => c.id === 'shear-x').demand / V, 1, 0.004, 'its shear, ' + [P, My, Mx]);
  }
  const tilted = Array.from({ length: 300 }, (_, k) => [{ x: 0, y: 0, cx: 350, cy: 350, strength: { P: 600 + k / 10, Mx: 200 * Math.sin(k), My: 420 } }]); t0 = performance.now(); F.worstSet(f, tilted); const long = performance.now() - t0; ok(long < 4000, '300 that lift it in ' + Math.round(long) + ' ms');
});

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
