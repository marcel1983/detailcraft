#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-audit2-a2frame.mjs — the frame analysis and its strength checks against hand calculations: columns on beams, base plates with
 * moment, deflection of the whole drawn member and of free ends, steel by member, wind made again, loads that follow their member, slender
 * columns, beams in tension, over-reinforced slabs, paired fillets. DOM-free, invented models only.
 *   node bin/test-detailcraft-audit2-a2frame.mjs [--build dev]
 */
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const bi = process.argv.indexOf('--build');
const APP = path.join(ROOT, 'public_html/assets/apps/detailcraft', bi >= 0 ? process.argv[bi + 1] : 'dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
const I18 = await load('i18n.js');
I18.init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const AN = await load('analysis.js'), FM = await load('frame/frame-model.js'), FS = await load('frame/frame-solve.js'), FP = await load('frame/frame-panel.js');
const FD = await load('frame/frame-design.js'), FW = await load('frame/frame-weld.js'), JE = await load('frame/frame-joint-en.js'), RD = await load('frame/rc-design.js');
const SD = await load('frame/slab-design.js'), PM = await load('frame/plate-mesh.js'), FC = await load('frame/frame-concrete.js');
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL ' + m); } };
const near = (a, b, tol, m) => ok(Math.abs(a - b) <= tol, `${m}: ${a} vs ${b} (tol ${tol})`);

const mem = (id, type, profile, start, end, o = {}) => ({ id, name: id, type, profile, start, end, rotation: 0, material: 'A992', ...o });
const st = (members, o = {}) => ({ name: 't', members, connections: [], profiles: [], plates: [], ...o });
const an = (o = {}) => AN.cleanAnalysis({ ...AN.ANALYSIS_DEFAULTS(), ...o });
/** One dead case (no own weight) with these loads: 1.0 D for strength and for service. */
const only = (loads, o = {}) => an({ cases: [{ id: 'D', name: 'Dead', kind: 'dead', selfWeight: 0, loads }], combos: [{ id: 'S', name: 'S', limit: 'strength', factors: [{ case: 'D', f: 1 }] }, { id: 'V', name: 'V', limit: 'service', factors: [{ case: 'D', f: 1 }] }], ...o });
const RIGID = [1, 1, 1, 1, 1, 1], US = { code: 'asce-aisc', grade: 'A992' }, EU = { code: 'en', grade: 'S355' };
const W12 = { d: 310, bf: 165, tw: 5.842, tf: 9.652, r: 7.6 };       // W12x26: Ix 204 in4 = 84.9e6 mm4, Zx 37.2 in3, Sx 33.4 in3
/** A straight line of nodes along X with one W12x26 piece between each two: pieces of the drawn member 'b'. */
function line(xs, supports, loads, o = {}) {
  const model = FM.cleanFrame({ format: FM.FORMAT, version: FM.VERSION, nodes: [...xs.map((x, i) => ({ id: 'n' + i, x, y: 0, z: 0 })), ...(o.nodes || [])],
    materials: [{ id: 'g1', name: o.mat ?? 'A992', E: 200000, G: 77000, rho: 7850 }], sections: [{ id: 's1', name: 'W12x26', A: 4935, Iy: 84.9e6, Iz: 7.2e6, J: 1.249e5, shape: { kind: 'I', ...W12 } }],
    members: [...xs.slice(1).map((x, i) => ({ id: 'b.' + (i + 1), i: 'n' + i, j: 'n' + (i + 1), section: 's1', material: 'g1', from: { app: 't', ref: 'b', part: 'b' } })), ...(o.members || []).map((m) => ({ section: 's1', material: 'g1', from: { app: 't', ref: m.id, part: m.id }, ...m }))],
    supports, cases: [{ id: 'D', name: 'D', kind: 'dead', selfWeight: 0, loads }], combos: [{ id: 'S', limit: 'strength', factors: [{ case: 'D', f: o.f ?? 1 }] }, { id: 'V', limit: 'service', factors: [{ case: 'D', f: 1 }] }] }).model;
  const sol = FS.solveFrame(model);
  ok(sol.ok, 'solves ' + JSON.stringify(sol.error || ''));
  return { model, sol, check: (d) => FD.checkFrame(model, sol, d) };
}
const udl = (xs, w) => xs.slice(1).map((_, i) => ({ type: 'udl', member: 'b.' + (i + 1), dir: 'Z', w: -w }));

// a column that stands on a beam is carried by the beam, not by the ground
{
  const L = 6000, h = 4000, frame = [mem('c1', 'column', 'W14x90', [0, 0, 0], [0, 0, h]), mem('c2', 'column', 'W14x90', [L, 0, 0], [L, 0, h]), mem('g', 'beam', 'W24x76', [0, 0, h], [L, 0, h])];
  const post = mem('p', 'column', 'W14x90', [L / 2, 0, h], [L / 2, 0, 2 * h]);
  const A = only([{ type: 'node', at: [L / 2, 0, 2 * h], F: [0, 0, -200e3, 0, 0, 0] }]);
  const { frame: F, sol } = AN.analyse(st([...frame, post]), A);
  const k = F.model.nodes.findIndex((n) => n.x === 0 && n.z === 0);
  // by symmetry each column takes half: 200 / 2 = 100 kN
  near(sol.results['combo:S'].reactions[6 * k + 2] / 1e3, 100, 0.01, 'each base takes half of the post');
  // the beam's moment lies between both ends fixed, P L / 8 = 200 × 6 / 8 = 150, and both pinned, P L / 4 = 300 kN·m
  const M = FP.partResults(F.parts, sol, 'combo:S', F.model).get('g').ext.My.abs / 1e6;
  ok(M > 150 && M < 300, 'the beam bends: ' + M);
  ok(F.lost.some((q) => q.kind === 'on-beam' && q.member === 'p'), 'and it is said');
  const plated = AN.frameOf(st([...frame, post], { connections: [{ id: 'j', type: 'baseplate', column: 'p', params: {} }] }), A);
  ok(plated.model.supports.length === 3 && plated.lost.some((q) => q.kind === 'plate-on-beam' && q.level === 'warning'), 'with a base plate it stays held, with a warning');
  // a beam between two footings carries no column
  const tie = AN.frameOf(st([...frame, mem('t', 'beam', 'W12x26', [0, 0, 0], [L, 0, 0])]), A);
  ok(tie.model.supports.length === 2 && !tie.lost.some((q) => q.kind === 'on-beam') && tie.notes.some((q) => q.key === 'frame.note.bases-shared' && q.n === 2), 'a tie beam at the bases leaves the supports');
}

// a base plate: the compression is always checked on the concrete, and a moment the method does not cover is no pass
{
  const d = { type: 'baseplate', boltClass: '8.8', column: { hc: 200, bc: 200, tf: 15, tw: 9, A: 7808, Wpl: 642500, grade: 'S235' }, plate: { a: 450, b: 400, t: 25, grade: 'S235' },
    concrete: { class: 'C20/25', ar: 0, br: 0, h: 0 }, anchor: { d: 20, n: 4, ec: 75, ea: 50, eb: 80, p: 240 }, weldThroat: 5 };
  const J = (NEd, MEd) => JE.checkConnection(d, { NEd, MEd }), row = (r, id) => r.rows.find((x) => x.id === id)?.ratio;
  // fjd = 2/3 · 1 · 20 / 1.5 = 8.889 MPa; c = 25 √(235 / (3 · 8.889)) = 74.2 mm; plate area within c of the column: (200 + 148.4)² less
  // the two gaps beside the web, 21.6 (200 − 30 − 148.4) high and 191 (348.4 − 9 − 148.4) wide together: 121 383 − 4 126 = 117 257 mm² → 1042 kN
  near(row(J(1500e3, 0), 'concreteBearing'), 1500 / 1042.3, 0.003, 'bearing with no moment');
  near(row(J(1500e3, 5e6), 'concreteBearing'), 1500 / 1042.3, 0.003, 'a small moment does not take the bearing away');
  ok(!J(1500e3, 5e6).ok && J(1500e3, 5e6).checked, 'it fails, and says so');
  const small = J(100e3, 120e6);
  // about the anchors 0.35 m apart: 120 / 0.35 − 100 / 2 = 293 kN of tension on one side, over the 282 kN of its two M20 8.8 (below)
  ok(!(small.ok && small.checked), 'compression with a large moment is no pass');
  const up = J(-300e3, 120e6);
  // 120 kN·m over 0.35 m = 343 kN, plus 300 / 2 = 150: 493 kN on two M20 8.8, 2 · 0.9 · 800 · 245 / 1.25 = 282 kN
  ok(!up.checked && up.notes.includes('notChecked.baseTensionMoment'), 'tension with moment is not checked: ' + up.notes);
  ok(J(-300e3, 0).checked && J(-300e3, 0).ok, 'tension alone is, as before');
  const mid = J(900e3, 5e6);
  ok(row(mid, 'concreteBearing') < 1 && !mid.checked && mid.notes.some((n) => n === 'notChecked.baseMoment'), 'the bearing passes but the moment is not covered: not checked');
  for (const n of ['notChecked.baseMoment', 'notChecked.baseTensionMoment']) ok(I18.has('frame.joint.note.' + n.toLowerCase()), 'worded: ' + n);
}

// the deflection is the drawn member's, not the largest of its pieces'
{
  const roller = [{ node: 'n0', fix: [1, 1, 1, 1, 0, 0] }], xs = [0, 3000, 6000, 9000];
  const r = line(xs, [...roller, { node: 'n3', fix: [0, 1, 1, 0, 0, 0] }], udl(xs, 10), { nodes: [{ id: 's1', x: 3000, y: 2000, z: 0 }, { id: 's2', x: 6000, y: 2000, z: 0 }], members: [{ id: 'k1', i: 'n1', j: 's1' }, { id: 'k2', i: 'n2', j: 's2' }] });
  // 5 w L⁴ / 384 E I = 5 · 10 · 9000⁴ / (384 · 200 000 · 84.9e6) = 50.31 mm; the limit 9000 / 360 = 25 mm → 2.01
  const D = r.check(US).members[0].defl;
  near(D.value, 50.31, 0.1, 'whole span'); near(D.L, 9000, 1e-6, 'measured over'); near(D.ratio, 50.31 / 25, 0.01, 'against L/360');
  near(FP.partResults(new Map([['b', [{ k: 0, s0: 0 }, { k: 1, s0: 3000 }, { k: 2, s0: 6000 }]]]), r.sol, 'combo:V', r.model).get('b').ext.defl.value, 50.31, 0.1, 'the results table says the same');
  // an end held only up and down still spans up and down
  near(line(xs, [{ node: 'n0', fix: [1, 1, 1, 1, 0, 1] }, { node: 'n3', fix: [0, 0, 1, 0, 0, 0] }], udl(xs, 10)).check(US).members[0].defl.value, 50.31, 0.2, 'on a roller');
  // two equal spans, w on both: 0.00541 w L⁴ / E I per span (propped cantilever) = 0.00541 · 10 · 4500⁴ / 1.698e13 = 1.306 mm, over 4500
  const two = line([0, 4500, 9000], [...roller, { node: 'n1', fix: [0, 1, 1, 0, 0, 0] }, { node: 'n2', fix: [0, 1, 1, 0, 0, 0] }], udl([0, 4500, 9000], 10)).check(US).members[0].defl;
  near(two.value, 1.306, 0.01, 'a continuous beam goes span by span'); near(two.L, 4500, 1e-6, 'over its own span');
}

// a free end: its own deflection, and no moment gradient credit
{
  const xs = [0, 5000], fixed = [{ node: 'n0', fix: RIGID }];
  const r = line(xs, fixed, udl(xs, 6), { f: 1.4 }), m = r.check(US).members[0];
  // w L⁴ / 8 E I = 6 · 5000⁴ / (8 · 200 000 · 84.9e6) = 27.61 mm; 5000 / 360 = 13.89 mm → 1.99
  near(m.defl.value, 27.61, 0.05, 'tip deflection'); near(m.defl.ratio, 27.61 / 13.89, 0.01, 'against L/360');
  // Cb = 1: Lb 5000 > Lr 4540, Fcr = π² 200 000 / (5000 / 44.5)² · √(1 + 0.078 · 7.607e-4 · 112.4²) = 156.4 · 1.323 = 206.8 MPa,
  // φMn = 0.9 · 206.8 · 547.3e3 = 101.9 kN·m; Mu = 1.4 · 6 · 5² / 2 = 105 kN·m → 1.03
  const by = m.sets[0].checks.find((c) => c.id === 'bending-y');
  near(by.demand / 1e6, 105, 0.01, 'Mu'); near(by.ratio, 1.03, 0.02, 'with Cb = 1'); ok(m.status === 'fail', 'fails');
  const en = line(xs, fixed, udl(xs, 2), { mat: 'S355' }).check(EU).members[0];
  ok(en.status === 'partial' && en.partial.includes('free-end-ltb') && en.info.segs[0].C1 === 1, 'EN: uniform moment, and partly checked');
  // an overhang of 2 m past a 6 m span, 40 kN at the tip: the tip against the support, P a² (L + a) / 3 E I = 40e3 · 2000² · 8000 / (3 · 1.698e13) = 25.13 mm over 2 m
  const xo = [0, 6000, 8000], over = line(xo, [{ node: 'n0', fix: [1, 1, 1, 1, 0, 0] }, { node: 'n1', fix: [0, 1, 1, 0, 0, 0] }], [{ type: 'node', node: 'n2', F: [0, 0, -40e3, 0, 0, 0] }]).check(US).members[1].defl;
  near(over.value, 25.13, 0.05, 'overhang'); near(over.L, 2000, 1e-6, 'over the overhang');
  // the end of a cantilever that only carries an edge beam is free too: P L³ / 3 E I = 20e3 · 3000³ / (3 · 1.698e13) = 10.6 mm
  const c2 = line([0, 3000], [{ node: 'n0', fix: RIGID }, { node: 'r', fix: RIGID }], [{ type: 'point', member: 'e', dir: 'Z', P: -40e3, a: 1000 }], { nodes: [{ id: 'r', x: 0, y: 2000, z: 0 }, { id: 't', x: 3000, y: 2000, z: 0 }], members: [{ id: 'b2', i: 'r', j: 't' }, { id: 'e', i: 'n1', j: 't', rel: { i: [0, 0, 0, 0, 1, 1], j: [0, 0, 0, 0, 1, 1] } }] }).check(US);
  near(c2.members[0].defl.value, 10.6, 0.05, 'balcony beam'); ok(c2.members[2].defl.value < 1, 'its edge beam bends between them');
  // a post free at the top, 6 m, W12x26, 100 kN: K = 1 is said to be too little, K = 2 is taken
  const post = (d) => line(xs, fixed, [{ type: 'node', node: 'n1', F: [-100e3, 0, 0, 0, 0, 0] }]).check({ ...US, ...d }).members[0].partial;
  ok(post({}).includes('free-end-k') && !post({ ky: 2, kz: 2 }).includes('free-end-k'), 'K at a free end');
}

// wind made again keeps the factors; a combination without its case is taken out, not shortened
{
  const x = { cases: [{ id: 'D' }, { id: 'WX1', gen: 'wind', v: 1 }, { id: 'WY1', gen: 'wind' }], combos: [{ id: 'a', name: 'a', factors: [{ case: 'D', f: 1.2 }, { case: 'WX1', f: 1 }] }, { id: 'b', name: 'b', limit: 'strength', factors: [{ case: 'D', f: 0.9 }, { case: 'WY1', f: 1 }] }] };
  const put = FC.replaceCases(x, 'wind', [{ id: 'WX1', gen: 'wind', v: 2 }]);
  ok(x.cases.length === 2 && x.cases[1].v === 2 && x.combos.length === 1 && x.combos[0].factors.length === 2, 'kept with its factor');
  ok(put.removed.length === 1 && put.removed[0].name === 'b' && !put.added.length, 'the other is named');
}

/** The panel without a page, on a drawn model, wired as analysis-ui.js wires it. */
function panelOf(state, A) {
  const S = { state, A, v: 1, printed: [], problems: [], util: null };
  const el = (tag, props = {}, ...kids) => ({ tag, props: props || {}, kids: kids.flat(Infinity).filter((k) => k !== null && k !== undefined), replaceChildren() {} });
  const walk = (n, f) => { if (n && typeof n === 'object') { f(n); (n.kids || []).forEach((k) => walk(k, f)); } };
  const m = (id) => S.state.members.find((q) => q.id === id);
  S.panel = FP.framePanel({ el, t: I18.t, cls: { block: 'b', head: 'h', btn: 'btn', input: 'i', select: 's', note: 'n', table: 't', link: 'l' }, version: () => S.v, design: true, concrete: true,
    analysis: () => AN.placePoints(S.state, S.A), setAnalysis: (_l, next) => { S.A = AN.bindPoints(S.state, AN.cleanAnalysis(next)); S.v++; }, analyse: () => AN.analyse(S.state, S.A),
    selection: () => S.sel || [], member: (id) => (m(id) ? { label: id, type: m(id).type, profile: m(id).profile, start: m(id).start, end: m(id).end } : null), memberLength: (id) => AN.analysedLength(S.state, id),
    select() {}, print: (s) => S.printed.push(s), download() {}, fileName: () => 'x', show: () => ({}), hide() {}, showUtil: (_f, map) => { S.util = map; }, sections: () => AN.sectionsOf(S.state), problems: (l) => { S.problems = l; }, rerender() {} });
  S.find = (attr, val) => { let r = null; walk({ kids: S.panel.panel() }, (n) => { if (!r && n.props && attr in n.props && (val === undefined || n.props[attr] === val)) r = n; }); return r; };
  S.edit = (fn) => { fn(S.state); S.v++; S.panel.modelChanged(); };
  return S;
}
const box = () => {
  const L = 6000, h = 4000;
  return st([...[[0, 0], [L, 0], [0, L], [L, L]].map(([x, y]) => mem('c' + x + y, 'column', 'W14x90', [x, y, 0], [x, y, h])), ...[[[0, 0, h], [L, 0, h]], [[0, L, h], [L, L, h]], [[0, 0, h], [0, L, h]], [[L, 0, h], [L, L, h]]].map(([a, b], i) => mem('b' + i, 'beam', 'W12x26', a, b))]);
};
{
  const P = panelOf(box(), an({ concrete: { floors: [{ id: 'F1', name: 'F1', z: 4000, w: 100 }] }, loads: { wind: { V: 50, vUnit: 'ms' } } }));
  P.panel.run();
  const press = (id) => { let b = null; const go = (n) => { if (n && typeof n === 'object') { if ((n.kids || []).includes(id) && n.props.onclick) b = n; (n.kids || []).forEach(go); } }; P.panel.panel().forEach(go); b.props.onclick(); };
  press(I18.t('frame.ld.w.make')); press(I18.t('frame.ld.c.make'));
  const wind = () => P.A.combos.reduce((s, c) => s + c.factors.filter((f) => /^W/.test(f.case)).length, 0), shear = () => { P.panel.run(); return Math.max(...P.A.combos.map((c) => Math.abs(P.panel.result.sol.results['combo:' + c.id].reacted[0]))); };
  const n = wind(), V1 = shear();
  P.A.loads.wind.V = 70; P.v++;
  press(I18.t('frame.ld.w.make'));
  ok(n > 0 && wind() === n, 'the wind factors are all there: ' + wind() + ' of ' + n);
  near(shear() / V1, (70 / 50) ** 2, 0.001, 'and the force follows V²');
  // the seismic cases made again leave the ASCE 7 combinations alone
  P.panel.concrete.makeSeismic(); press(I18.t('frame.ld.c.make'));
  const before = JSON.stringify(P.A.combos);
  P.panel.concrete.makeSeismic();
  ok(/A7-/.test(before) && JSON.stringify(P.A.combos) === before, 'seismic made again: the same combinations');
}

// loads and supports follow their member; what has no place is said
{
  const P = panelOf(box(), only([{ type: 'node', at: [6000, 0, 4000], F: [0, 0, -50e3, 0, 0, 0] }, { type: 'point', member: 'b1', dir: 'Z', P: -10e3, a: 5000 }]));
  const down = () => { P.panel.run(); return P.panel.result.sol.results['combo:S'].reacted[2] / 1e3; };
  near(down(), 60, 1e-3, '50 + 10 kN');
  P.panel.setMode('off');
  P.sel = ['c60000'];
  P.find('data-fa-base').props.onchange({ target: { value: 'pinned' } });       // any edit in the panel binds the point load too
  ok(P.A.supports[0].on.member === 'c60000' && P.A.cases[0].loads[0].on.member === 'c60000', 'both are bound to the column');
  P.edit((s) => { for (const m of s.members) for (const e of ['start', 'end']) if (m[e][0] === 6000 && m[e][1] === 0) m[e] = [7000, m[e][1], m[e][2]]; });
  near(down(), 60, 1e-3, 'the corner moved 1 m: the same load');
  const F = P.panel.result.frame, foot = F.nodes.find((n) => n.p[0] === 7000 && n.p[2] === 0).id;
  ok(F.model.supports.find((s) => s.node === foot).fix[3] === false && !P.problems.length, 'its base is still pinned, nothing to say');
  P.edit((s) => { const m = s.members.find((q) => q.id === 'b1'); m.end = [4000, 6000, 4000]; });
  near(down(), 50, 1e-3, 'the beam is now 4 m: its load at 5 m has no place');
  ok(P.problems.some((q) => q.code === 'frame.beyond' && q.severity === 'error' && /b1/.test(q.text)) && P.find('data-fa-lost', 'beyond'), 'told in the problem list and the results: ' + P.problems.map((q) => q.text));
  P.find('data-fa-lost-drop').props.onclick(); P.panel.run();
  ok(!P.problems.length && P.A.cases[0].loads.length === 1, 'and can be removed there');
  P.edit((s) => { s.members = s.members.filter((m) => m.id !== 'c60000' && m.id !== 'b0' && m.id !== 'b3'); }); P.panel.run();
  ok(P.problems.filter((q) => q.severity === 'error').map((q) => q.code).sort().join() === 'frame.node,frame.support', 'a deleted corner leaves a load and a support to say: ' + P.problems.map((q) => q.code));
  P.edit(() => {}); ok(!P.problems.length, 'nothing is claimed for a stale result');
  const ui = fs.readFileSync(path.join(APP, 'analysis-ui.js'), 'utf8');
  ok(/analysis: \(\) => placePoints\(/.test(ui) && /bindPoints\(model\(\)\.state, cleanAnalysis\(next\)\)/.test(ui), 'the app is wired the same way');
}

// each member is checked with its own steel, in any order
{
  const xs = [0, 4000], sup = [{ node: 'n0', fix: [1, 1, 1, 1, 0, 0] }, { node: 'n1', fix: [0, 1, 1, 0, 0, 0] }];
  const by = (mat, d = US) => line(xs, sup, udl(xs, 60), { mat }).check(d).members[0];
  // A36, Mu = 60 · 4² / 8 = 120 kN·m. Lp = 1.76 · 38.4 · √(200 000 / 250) = 1912; Lr about 5270; Mp = 250 · 609.6e3 = 152.4, 0.7 Fy Sx = 95.8 kN·m;
  // Cb = 1.136: Mn = 1.136 (152.4 − 56.6 (4000 − 1912) / (5270 − 1912)) = 133.1, φMn ≈ 120–123 kN·m
  near(by('A36').sets[0].checks.find((c) => c.id === 'bending-y').ratio, 0.99, 0.02, 'A36 with A992 chosen in the panel');
  ok(by('A36').grade === 'A36' && by('A992').util < by('A36').util && by('steel').grade === 'A992', 'the chosen grade is only for a member that names none');
  ok(by('S355J2', EU).grade === 'S355' && by('A36', EU).why === 'grade-other', 'EN: S355J2 is S355; A36 is not checked');
  const conc = line(xs, sup, udl(xs, 60)).model; conc.materials[0].E = 25000;
  ok(FD.checkFrame(conc, FS.solveFrame(conc), US).members[0].why === 'not-steel', 'an I shape of something else is not checked as steel');
  // a drawn member with a piece that was not checked reads as not checked, unless another piece fails
  const parts = new Map([['a', [{ k: 0 }, { k: 1 }]], ['b', [{ k: 1 }, { k: 2 }]], ['c', [{ k: 0 }]]]), u = FD.utilByPart(parts, [{ util: 0.4 }, { util: null }, { util: 1.2 }]);
  ok(u.get('a') === null && u.get('b') === 1.2 && u.get('c') === 0.4, 'the color of a member');
  // steel with a concrete member drawn first: the steel's own E (W8x31 6 m, 700 kN: φPn about 670 kN whatever the order)
  const col = mem('s', 'column', 'W8x31', [0, 0, 0], [0, 0, 6000]), other = mem('k', 'column', 'W14x90', [5000, 0, 0], [5000, 0, 6000]);
  const A = only([{ type: 'node', at: [0, 0, 6000], F: [0, 0, -700e3, 0, 0, 0] }], { concrete: { forms: { W14X90: { b: 300, h: 300, cover: 40 } } } });
  const util = (members) => { const r = AN.analyse(st(members), A), c = FD.checkFrame(r.frame.model, r.sol, US); return c.members.find((m) => m.id === 's').util; };
  near(util([col, other]), util([other, col]), 1e-9, 'the order drawn does not matter');
}

// ACI 318-19 6.2.5.1: M1/M2 is negative in single curvature
{
  const Ig = 400 ** 4 / 12, rc = { fc: 28, k: 1, betaDns: 0.6 }, mg = (Ms, L = 4700) => RD.magnifyNonSway({ Ms, Pu: 1.5e6, dim: 400, Ig, L, rc });
  // k ℓu / r = 4700 / (0.3 · 400) = 39.2 > 34 − 12 = 22: slender. Ec = 4700 √28 = 24 870; EI = 0.4 Ec Ig / 1.6 = 1.3264e13; Pc = π² EI / 4700² = 5926 kN;
  // δ = 1 / (1 − 1500 / (0.75 · 5926)) = 1.509
  const s = mg([150e6, 150e6, 150e6]);
  ok(s.limit === 22 && s.slender, 'single curvature: 22'); near(s.delta, 1.509, 0.002, 'δns');
  const d = mg([150e6, 0, -150e6]);
  ok(d.limit === 40 && !d.slender, 'double curvature: 34 + 12 = 46, at most 40');
}

// a concrete beam in tension
{
  const bars = [[-90, 190], [90, 190], [-90, -190], [90, -190]].map(([y, z]) => ({ y, z, A: 392.5 }));
  const run = (N, M, role = 'beam') => {
    const model = FM.cleanFrame({ format: FM.FORMAT, version: FM.VERSION, nodes: [{ id: 'a', x: 0, y: 0, z: 0 }, { id: 'b', x: 4000, y: 0, z: 0 }], materials: [{ id: 'c', E: 24870, G: 10362, rho: 0 }],
      sections: [{ id: 'B', name: '300x500', A: 150000, Iy: 300 * 500 ** 3 / 12, Iz: 500 * 300 ** 3 / 12, J: 2.8e9 }], members: [{ id: 'm', i: 'a', j: 'b', section: 'B', material: 'c' }], supports: [{ node: 'a', fix: RIGID }],
      cases: [{ id: 'D', loads: [{ type: 'node', node: 'b', F: [N, 0, 0, 0, M, 0] }] }], combos: [{ id: 'U', limit: 'strength', factors: [{ case: 'D', f: 1 }] }] }).model;
    const r = RD.checkRcFrame(model, FS.solveFrame(model), { code: 'aci318', fc: 28, fy: 420, fyt: 420, sections: { B: { b: 300, h: 500, bars, role, ties: { Av: 157, s: 150 } } } });
    return { u: r.members[0].util, pm: r.members[0].sets[0].checks.find((c) => c.id === 'rc-pm')?.ratio };
  };
  // φ fy Ast = 0.9 · 420 · 1570 = 593.5 kN: 1000 / 593.5 = 1.685
  near(run(1000e3, 0).pm, 1.685, 0.001, 'pure tension'); ok(run(1000e3, 0).u > 1, 'fails');
  // with a moment it is worse than either alone; both signs of a symmetrical section the same
  const a = run(300e3, 60e6).pm;
  ok(a > 300 / 593.5 && a > run(300e3, 0).pm, 'tension and moment: ' + a); near(run(300e3, -60e6).pm, a, 1e-9, 'either sign');
  ok(run(0, 60e6).pm === undefined, 'bending alone as before');
}

// a slab with more steel than it can use
{
  const a = 3000, q = 0.12, json = { format: FM.FORMAT, version: FM.VERSION, nodes: [], materials: [{ id: 'c', name: 'C', E: 24870, G: 9565, rho: 0 }], sections: [], members: [], supports: [], cases: [], combos: [] };
  PM.slabPlates(json, { id: 's', outline: [[0, 0], [a, 0], [a, a], [0, a]], z: 0, t: 150, material: 'c', size: 500 });
  // a strip: held on two opposite edges only
  json.supports = json.nodes.filter((p) => p.x < 1 || p.x > a - 1).map((p) => ({ node: p.id, fix: [1, 1, 1, 0, 0, 1] }));
  const go = (load_, bar) => {
    json.cases = [{ id: 'q', name: 'q', kind: 'live', selfWeight: 0, loads: json.plates.map((p) => ({ type: 'area', plate: p.id, dir: 'Z', p: -load_ })) }];
    json.combos = [{ id: 'U', name: 'U', factors: [{ case: 'q', f: 1 }], limit: 'strength' }];
    const { model } = FM.cleanFrame(json), res = SD.slabDesign(model, FS.solveFrame(model), { h: 150, cover: 25, fc: 28, fy: 420, bottomX: bar, bottomY: { d: 12, s: 200 }, topX: { d: 12, s: 200 }, topY: { d: 12, s: 200 } });
    return { res, x: res.rows.find((r) => r.key === 'bx') };
  };
  // 25 mm at 100: As = 4909 mm²/m, d = 150 − 25 − 12.5 = 112.5. Concrete 0.85 · 28 · 0.85 c · 1000 = 20 230 c = steel 4909 · 600 (112.5 − c) / c → c = 74.4 mm;
  // εt = 0.003 (112.5 − 74.4) / 74.4 = 0.00153 < εty: φ = 0.65; Mn = 20 230 · 74.4 · (112.5 − 0.85 · 74.4 / 2) = 121.8, φMn = 79.2 kN·m/m
  const big = go(q, { d: 25, s: 100 });
  near(big.x.phiMn, 79.2, 0.2, 'φMn'); ok(big.x.Mu > 79.2, 'loaded past it: ' + big.x.Mu); near(big.x.ratio, big.x.Mu / 79.2, 0.01, 'Mu / φMn');
  const said = SD.slabProblems(big.res, { t: I18.t }).find((p) => p.code === 'concrete.slab-over');
  ok(said && /too much steel/.test(said.text), 'said: ' + said?.text);
  ok(go(q / 10, { d: 25, s: 100 }).x.ratio > 1, 'and not tension-controlled at any load (7.3.3.1)');
  const fine = go(0.01, { d: 12, s: 100 }).x;
  near(fine.ratio, Math.max(fine.req, fine.min) / fine.prov, 1e-12, 'an ordinary slab as before');
}

// two fillets on the two faces of one plate share its thickness
{
  const S = FW.perimeterSegments({ kind: 'I', ...W12 }, 5.842), web = S.find((s) => s.pair === 'web'), W = FW.cleanWeldSettings({ code: 'asce-aisc' });
  const base = (seg, q) => FW.segmentChecks(seg, { qx: 0, qy: 0, qz: q }, W, { fu: 450, fy: 345 }).find((c) => c.id === 'base-shear');
  // 746 N/mm in each fillet: the 5.842 mm web takes 2 · 746 against 0.75 · 0.6 · 450 · 5.842 = 1183 N/mm → 1.26
  near(base(web, 746).ratio, 2 * 746 / 1183, 0.002, 'web');
  near(base({ ...web, pair: undefined }, 746).ratio, 746 / 1183, 0.002, 'a single fillet has the whole thickness');
  // a flange, all of the pull N in its fillets: length 2 · 165 + 4 (165 − 5.842 − 15.2) / 2 = 617.9 mm; half the thickness gives 0.45 · 450 · 9.652 / 2 = 977 N/mm, all of it 1954
  const flanges = FW.perimeterSegments({ kind: 'I', ...W12 }, 14, { parts: 'flanges' }), len = 2 * 165 + 2 * (165 - 5.842 - 15.2);
  const pull = (q) => { const r = line([0, 2000], [{ node: 'n0', fix: RIGID }], [{ type: 'node', node: 'n1', F: [q * len, 0, 0, 0, 0, 0] }]); return FW.checkWelds(r.model, r.sol, [{ id: 'g', member: 'b.1', end: 'i', segments: flanges }], { code: 'asce-aisc' }).groups[0]; };
  near(pull(900).util, 900 / 977.3, 0.002, 'under half'); ok(pull(900).status === 'ok', 'passes');
  ok(pull(1200).status === 'not-checked' && pull(1200).why === 'flange-base' && I18.has('frame.weld.why.flange-base'), 'between: not checked');
  ok(pull(2100).status === 'fail', 'over all of it: fails');
  // the weld takes the member's steel: A36 has Fu 400
  const r36 = line([0, 2000], [{ node: 'n0', fix: RIGID }], [{ type: 'node', node: 'n1', F: [800 * len, 0, 0, 0, 0, 0] }], { mat: 'A36' });
  near(FW.checkWelds(r36.model, r36.sol, [{ id: 'g', member: 'b.1', end: 'i', segments: flanges }], { code: 'asce-aisc', grade: 'A992' }).groups[0].util, 800 / (0.45 * 400 * 9.652 / 2), 0.002, 'with Fu 400');
}

// hollow sections of A500: Fy 46 / 50 ksi (Gr B / C), a round one 42 / 46; Fu 58 / 62
{
  const g = (n, round) => FD.gradeProps('asce-aisc', n, 6, round);
  ok(g('A500 Gr B').fy === 315 && g('A500 Gr C').fy === 345 && g('A500 Gr B', true).fy === 290 && g('A500 Gr C', true).fy === 315 && g('A500 Gr B').fu === 400 && g('A500 Gr C', true).fu === 425, 'A500 yield and tensile strengths');
  const steel = (kind, name) => FD.memberSteel({ materials: [{ id: 'q', name, E: 200000 }], sections: [{ id: 's', shape: { kind, t: 6 } }] }, { id: 'b', material: 'q', section: 's' }, FD.cleanDesign({ code: 'asce-aisc', grade: 'A992' }));
  // a drawn tube of 3 m, 100 kN down (free at the top: with K = 2 it takes 141 kN; over that there is no figure with K = 1), K = 1: r 1.52 in = 38.6 mm, L / r 77.7, Fe = π² 200 000 / 77.7² = 327, Fcr = 0.658^(345 / 327) 345 = 222 MPa, φPn = 0.9 · 3.37 in² · 222 = 434 kN
  const { frame: T, sol } = AN.analyse(st([mem('t', 'column', 'HSS4x4x1/4', [0, 0, 0], [0, 0, 3000], { material: 'A500 Gr C' })]), only([{ type: 'node', at: [0, 0, 3000], F: [0, 0, -100e3, 0, 0, 0] }]));
  const tube = FD.checkFrame(T.model, sol, US).members[0];
  near(tube.util, 100 / 434, 0.005, 'a tube of the model is checked'); ok(tube.grade === 'A500 Gr C' && tube.partial.includes('free-end-k'), 'with its own steel; its free end is said');
  ok(steel('RHS', 'A500 Gr C').fy === 345 && steel('CHS', 'A500 Gr C').fy === 315 && steel('CHS', 'A992').fy === 315 && steel('CHS', 'A36').fy === 250, 'a round tube takes its own; one in the steel of I-shapes is no stronger than A500 Gr C');
}

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
