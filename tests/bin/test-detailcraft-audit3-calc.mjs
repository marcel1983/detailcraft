#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-audit3-calc.mjs — the strength checks against hand calculations: base plates with moment and uplift, axial force on a shear tab, EN
 * and ASCE combinations, combined footings, footing loads taken from the analysis, mats that lift, walls with a surcharge, anchorage lengths, starters
 * and buckling lengths of members cut by loads. No browser (a small stand-in document where a panel is pressed), invented models only.
 *   node bin/test-detailcraft-audit3-calc.mjs [--build dev]
 */
import { Worker } from 'node:worker_threads';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const bi = process.argv.indexOf('--build');
const APP = path.join(ROOT, 'public_html/assets/apps/detailcraft', bi >= 0 ? process.argv[bi + 1] : 'dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
/** Just enough of a page for el(), what it says and a press on a button found by its data attribute. */
class Node extends EventTarget {
  constructor(tag, text = '') { super(); this.tagName = String(tag).toUpperCase(); this.text = text; this.children = []; this.attrs = {}; this.dataset = {}; this.style = { setProperty() {} }; this.classList = { add() {}, remove() {}, toggle() {}, contains: () => false }; }
  setAttribute(k, v) { this.attrs[k] = String(v); }
  getAttribute(k) { return this.attrs[k] ?? null; }
  removeAttribute(k) { delete this.attrs[k]; }
  append(...list) { this.children.push(...list.map((c) => (c instanceof Node ? c : new Node('#text', String(c))))); }
  appendChild(c) { this.append(c); return c; }
  replaceChildren(...list) { this.children = []; this.append(...list); }
  cloneNode() { return this; }
  get childNodes() { return this.children; }
  remove() {}
  focus() {}
  click() { this.dispatchEvent(new Event('click')); }
  get said() { return this.text + this.children.map((c) => c.said).join(''); }
  find(key) { for (const c of this.children) { if (key in c.dataset || key in c.attrs) return c; const d = c.find(key); if (d) return d; } return null; }
}
globalThis.document = Object.assign(new EventTarget(), { createElement: (tag) => new Node(tag), createElementNS: (ns, tag) => new Node(tag), createTextNode: (s) => new Node('#text', s), body: new Node('body'), activeElement: null });

const { init, t } = await load('i18n.js');
init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const AN = await load('analysis.js'), FD = await load('frame/frame-design.js'), FC = await load('frame/frame-combos.js'), A7 = await load('frame/combos-asce7.js'), LP = await load('frame/frame-loads-panel.js');
const FS = await load('frame/frame-solve.js');
const JC = await load('joint-check.js'), JU = await load('joint-check-ui.js'), F = await load('foundation.js'), { mountFoundation } = await load('foundation-ui.js');
const AG = await load('rc/anchorage.js'), RE = await load('rc/elements.js'), { BARS } = await load('rebar.js'), Md = await load('model.js'), { build } = await load('build.js'), { getProfile } = await load('profiles.js');
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL ' + m); } };
const near = (a, b, tol, m) => ok(Math.abs(a - b) <= tol, `${m}: ${a} vs ${b} (tol ${tol})`);
const part = async (name, fn) => { try { await fn(); } catch (e) { fail++; console.log(`FAIL ${name}: ${e.stack.split('\n').slice(0, 3).join(' | ')}`); } };

const an = (o = {}) => AN.cleanAnalysis({ ...AN.ANALYSIS_DEFAULTS(), ...o });
/** One case per set of loads, each its own strength combination (and a service one when asked). */
const each = (sets, o = {}, limits = ['strength']) => { const cases = sets.map((loads, i) => ({ id: 'L' + i, name: 'L' + i, kind: 'dead', selfWeight: 0, loads }));
  return an({ cases, combos: limits.flatMap((limit) => cases.map((q) => ({ id: limit[1] + q.id, name: limit + q.id, limit, factors: [{ case: q.id, f: 1 }] }))), ...o }); };
const at = (p, x, y, z) => ({ type: 'node', at: p, F: [x * 1e3, y * 1e3, z * 1e3, 0, 0, 0] });

// ---- 207, 212, 214: the base plate of an HEB200 cantilever 3 m high, plate 450 × 400 S235, C20/25, four M20 8.8, anchors 350 × 300 apart
const base = (tp, ...loads) => {
  const m = new Md.Model(Md.starterState());
  const c = m.change('c', (tx) => tx.addMember({ type: 'column', profile: 'HEB200', material: 'S235', start: [0, 0, 0], end: [0, 0, 3000] }));
  const id = m.change('b', (tx) => tx.addConnection({ type: 'baseplate', column: c, params: {} })); m.change('p', (tx) => tx.updateConnection(id, { plateGrade: 'S235', concrete: 'C20/25', boltClass: '8.8', tp, length: 450, width: 400, sx: 350, sy: 300, rodD: 20 }));
  const a = each(loads.map((f) => [at([0, 0, 3000], ...f)]), { design: { code: 'en', grade: 'S235' } }), r = AN.analyse(m.state, a);
  return { m, id, r, row: JC.checkAll(m.state, build(m.state), r.frame, r.sol)[0] };
};
const ratio = (row, id) => row.result.rows.find((q) => q.id === id)?.ratio;
await part('base moment', () => {
  const big = base(30, [45, 0, -100]).row;
  // 45 · 3 = 135 kN·m. The plate's T-stub gives 211 kN or more a side and two M20 give 282 kN; the steel and the 100 kN on the flange 0.1 m off hold about 100 kN·m
  near(big.forces.MEd, 135, 0.01, '45 kN at 3 m'); near(ratio(big, 'baseMoment'), 1.351, 0.005, 'against 99.9 kN·m'); ok(big.status === 'fail', 'the base fails: ' + big.status);
  const { m, id } = base(30, [0, 0, -100]), conn = m.state.connections.find((c) => c.id === id);
  near(JC.checkOne(m.state, conn, build(m.state), { NEd: -100, MEd: 135 }).governing.ratio, 1.351, 0.005, 'the same typed in the panel');
  const small = base(30, [20, 0, -100]).row, weak = base(30, [0, 20, -100]).row;
  ok(small.status === 'ok' && Math.abs(small.util - 60 / 99.92) < 0.005, '60 kN·m about the strong axis passes: ' + small.status + ' ' + small.util);
  ok(weak.status === 'not-checked' && weak.notes.includes('notChecked.baseWeakMoment') && weak.util === null, 'about the weak axis it is not checked: ' + weak.status + ' ' + weak.notes);
  ok(base(30, [0, 45, -100]).row.status === 'fail', 'over the strong axis\' resistance it fails about the weak one too');
  ok(base(30, [20, 0.05, -100]).row.status === 'ok', 'a trace about the weak axis (0.15 kN·m) is let by');
});
await part('base uplift', () => {
  // m = 75 − 0.8 · a√2, a√2 = the 8 mm leg: 68.6; leff = b/2 = 200; a side holds 2 · 200 t² · 235 / (4 · 68.6): 34.3 kN at 10 mm, 12.3 at 6, 214 at 25
  for (const [tp, u] of [[10, 150 / 68.5], [6, 150 / 24.7], [25, 150 / 428]]) near(ratio(base(tp, [0, 0, 150]).row, 'basePlateUplift'), u, 0.01 * u, `150 kN up on a ${tp} mm plate`);
  ok(base(10, [0, 0, 150]).row.status === 'fail' && base(25, [0, 0, 150]).row.status === 'ok', '10 mm fails, 25 mm passes');
  ok(base(25, [0, 0, 150]).row.notes.includes('baseUpliftOnly'), 'and what is left out is said');
});

// ---- 213: a beam between two columns that is pulled, on shear tabs
await part('axial force on a shear tab', () => {
  const run = (pull) => {
    const m = new Md.Model(Md.starterState()), add = (o) => m.change('m', (tx) => tx.addMember({ material: 'S235', ...o }));
    const cols = [0, 6000].map((x) => add({ type: 'column', profile: 'HEB200', start: [x, 0, 0], end: [x, 0, 4000] })), b = add({ type: 'beam', profile: 'IPE300', start: [0, 0, 3000], end: [6000, 0, 3000] });
    m.change('c', (tx) => { for (const [i, end] of ['start', 'end'].entries()) tx.updateConnection(tx.addConnection({ type: 'sheartab', beam: b, end, column: cols[i], params: {} }), { ...JC.enValues(tx.s), plateGrade: 'S235' }); });
    const a = each([[{ type: 'udl', member: b, dir: 'Z', w: -8 }, at([0, 0, 3000], -pull, 0, 0), at([6000, 0, 3000], pull, 0, 0)]], { design: { code: 'en', grade: 'S235' } });
    const r = AN.analyse(m.state, a); if (!r.sol.ok) throw new Error(JSON.stringify(r.sol.error));
    return { m, r, row: JC.checkAll(m.state, build(m.state), r.frame, r.sol)[0] };
  };
  const calm = run(0).row, hard = run(300);
  near(calm.forces.VEd, 24, 0.01, 'half of 8 kN/m over 6 m'); ok(calm.status === 'ok', 'shear alone passes: ' + calm.status + ' ' + calm.notes);
  ok(hard.row.forces.NEd > 250, 'the beam is pulled: ' + hard.row.forces.NEd);
  ok(hard.row.status === 'not-checked' && hard.row.util === null && hard.row.notes.includes('notChecked.axial'), 'it is no pass: ' + hard.row.status);
  const box = JU.jointAllBlock({ getModel: () => hard.m, getBuilt: () => build(hard.m.state), getResult: () => hard.r, version: () => 1 }); box.find('data-joint-all-run').click();
  ok(box.said.includes(t('frame.joint.note.notchecked.axial')) && box.said.includes('NEd ' + hard.row.forces.NEd.toFixed(1) + ' kN'), 'the table says why, and the force');
});

// ---- 208, 209, 219: combinations
const cs = (...kinds) => kinds.map((kind, i) => ({ id: kind[0].toUpperCase() + i, name: kind + i, kind }));
const sum = (c, v) => c.factors.reduce((s, q) => s + q.f * v[q.case], 0);
await part('EN combinations', () => {
  const W = FC.generateCombos('en', cs('dead', 'live', 'wind', 'wind')).combos;
  ok(W.length > 0 && W.every((c) => c.factors.filter((q) => q.case[0] === 'W').length < 2), 'opposite winds are never together');
  const at20 = (limit) => Math.max(...W.filter((c) => c.limit === limit).map((c) => Math.abs(sum(c, { D0: 0, L1: 0, W2: 80, W3: -80 }))));
  near(at20('strength'), 120, 1e-9, '20 kN on a 4 m cantilever: 1.5 · 80 kN·m'); near(at20('service'), 80, 1e-9, 'and 80 in service');
  const U = FC.generateCombos('en', cs('dead', 'live', 'wind')).combos.filter((c) => c.limit === 'strength'), up = (c) => sum(c, { D0: -20, L1: -15, W2: 40 });
  near(Math.max(...U.map(up)), 40, 1e-9, 'uplift: 1.5 · 40 − 1.0 · 20, the live load left out');
  near(Math.min(...U.map((c) => sum(c, { D0: -20, L1: -15, W2: 0 }))), -49.5, 1e-9, 'and down as before: 1.35 · 20 + 1.5 · 15');
  // one of each kind and any of them left out: dead with live, one of two winds and snow
  ok(FC.generateCombos('en', cs('dead', 'live', 'wind', 'snow')).combos.some((c) => c.limit === 'strength' && c.factors.length === 3 && sum(c, { D0: 1, L1: 0, W2: 0, S3: 0 }) === 1 && sum(c, { D0: 0, L1: 1, W2: 0, S3: 0 }) === 0), 'snow and wind with no live load');
  // two live cases, one of them against the wind: 1.5 · 30 + 1.05 · 10 − 20, the 8 that hold down left out
  const P = FC.generateCombos('en', cs('dead', 'live', 'live', 'wind')).combos.filter((c) => c.limit === 'strength');
  near(Math.max(...P.map((c) => sum(c, { D0: -20, L1: -8, L2: 10, W3: 30 }))), 35.5, 1e-9, 'of two live cases only the one that lifts');
  const e = FC.generateCombos('en', cs('dead', 'live', 'seismic')).combos.filter((c) => c.factors.some((q) => q.case === 'S2'));
  ok(e.length === 4 && e.filter((c) => c.factors.some((q) => q.case === 'L1' && q.f === 0.3)).length === 2, 'an earthquake either way, with 0.3 live and without');
  // too many to make them all: the plain ones stay
  const many = FC.generateCombos('en', cs('dead', 'live', 'live', 'wind', 'wind', 'wind', 'wind', 'snow', 'roof'), { max: 100 });
  ok(many.warnings.some((w) => w.code === 'too-many') && many.combos.some((c) => c.factors.length === 2 && c.factors.some((q) => q.f === 1) && c.factors.some((q) => q.case === 'W6' && q.f === 1.5)), '1.0 dead + 1.5 of the last wind is kept');
});
await part('the two ASCE buttons', () => {
  const list = cs('dead', 'seismic'), a = { concrete: { seismic: { SDS: 1 } } }, k = LP.seismicFactors(a);
  ok(k.SDS === 1 && k.rho === 1, 'SDS from the Seismic block: ' + JSON.stringify(k));
  near(LP.seismicFactors({ ...a, loads: { site: { Ss: 1.5, S1: 0.1, siteClass: 'B', rho: 1.3 } } }).SDS, 2 / 3 * 0.9 * 1.5, 1e-9, 'the site values come first');
  const range = (combos) => { const v = combos.filter((c) => c.limit === 'strength' && c.factors.some((q) => q.case === 'S1')).map((c) => sum(c, { D0: -100, S1: 60 })); return [Math.min(...v), Math.max(...v)]; };
  const one = range(FC.generateCombos('asce-aisc', list, k).combos), two = range(A7.asce7Combos(list, { SDS: 1 }).combos);
  // 1.2 + 0.2 = 1.4: −140 − 60; 0.9 − 0.2 = 0.7: −70 + 60
  near(one[0], -200, 1e-6, '1.4 D + E'); near(one[1], -10, 1e-6, '0.7 D + E'); ok(one.every((v, i) => Math.abs(v - two[i]) < 1e-6), 'the same from both: ' + one + ' / ' + two);
  ok(FC.generateCombos('asce-aisc', list).warnings.some((w) => w.code === 'no-sds'), 'with no SDS it is said');
});

// ---- 210, 217: footings
const foot = (o) => ({ id: 'F1', x: 0, y: 0, top: 0, rotation: 0, concrete: '28 MPa', starters: { on: false }, ...o, mat: { barX: '#6', sX: 125, barY: '#6', sY: 200, cover: 75, hooks: true, ...o.mat } });
const col = (P, o = {}) => ({ x: 0, y: 0, cx: 400, cy: 400, service: { P: 0.7 * P }, strength: { P }, ...o });
const by = (r, id) => r.checks.find((c) => c.id === id);
await part('a combined footing', () => {
  const r = F.checkFooting(foot({ L: 5800, B: 2000, H: 700 }), [col(850, { x: -1900 }), col(850, { x: 1900 })], { qa: 300 });
  // 1700 / 5.8 = 293.1 kN/m; in the middle 293.1 · 2.9²/2 − 850 · 1.9 = −382.5, over 2 m: 191.2; plain concrete 0.6 · 0.42 √28 · 700²/6 = 108.9 kN·m/m
  near(by(r, 'hogging-x').vars.Mu, 191.2, 0.2, 'tension on top between the columns'); near(by(r, 'hogging-x').ratio, 191.2 / 108.9, 0.01, 'against the plain concrete'); ok(by(r, 'hogging-x').status === 'fail', 'fails');
  // at the outer face of a column 0.8 m stand out: 146.6 · 0.8²/2 = 46.9
  near(by(r, 'flexure-x').vars.Mu, 46.9, 0.3, 'the bottom bars have their own moment');
  ok(!by(r, 'hogging-y') && !by(F.checkFooting(foot({ L: 2000, B: 2000, H: 500 }), [col(700)], {}), 'hogging-x'), 'none across, nor under one column');
  ok(t('fnd.chk.hogging', { ...by(r, 'hogging-x').vars, dir: 'X', status: 'x' }).includes(String(by(r, 'hogging-x').vars.Mu)), 'and it has words');
});
await part('anchorage', () => {
  for (const b of ['#5', '#8', '#11']) for (const fy of [420, 550]) {
    const B = BARS.get(b);
    near(F.hookDevelopment(B, fy, 28), AG.hookDevelop(B, { fy, fc: 28 }).value, 1e-9, b + ' hook, as the concrete elements');
    near(F.developmentLength(B, fy, 28, 1, 200, 75), AG.develop(B, { fy, fc: 28, clear: 200, cover: 75 }).value, 1e-9, b + ' straight');
  }
  // 420 · 1.6 · 1.25 (28/105 + 0.6) / (23 √28) · 25.4^1.5 = 765.7; 550 · 1.15 / (1.7 √28) · 25.4 = 1785.9
  near(F.hookDevelopment(BARS.get('#8'), 420, 28), 765.7, 0.1, '#8 hook'); near(F.developmentLength(BARS.get('#8'), 550, 28), 1785.9, 0.1, '#8 of Grade 550');
  // a 2 m footing, 400 column: 725 mm for a #8 hook of 766 (bars under 6 db = 152 mm apart: ψr 1.6, Table 25.4.3.2)
  const r = F.checkFooting(foot({ L: 2000, B: 2000, H: 700, mat: { barX: '#8', sX: 125 } }), [col(700)], {});
  ok(by(r, 'development-x').status === 'fail' && by(r, 'development-x').vars.avail === 725, 'the footing check goes by them: ' + JSON.stringify(by(r, 'development-x').vars));
});

// ---- 211: the loads the Analysis gives
await part('column loads from the analysis', () => {
  const m = new Md.Model(Md.starterState());
  m.change('m', (tx) => { tx.addMember({ type: 'column', profile: 'W14X90', material: 'A992', start: [0, 0, 0], end: [0, 0, 3000] }); tx.addFooting({ x: 0, y: 0, top: 0, L: 2000, B: 2000, H: 400 }); });
  const id = m.state.footings[0].id, top = (P) => [at([0, 0, 3000], 0, 0, -P)];
  const take = (P, code = 'asce-aisc') => {
    const cases = Object.entries(P).map(([kind, v]) => ({ id: kind, name: kind, kind, selfWeight: 0, loads: top(v) })), said = [];
    const r = AN.analyse(m.state, an({ cases, combos: code ? FC.generateCombos(code, cases).combos : [{ id: 'S', name: 'S', factors: cases.map((c) => ({ case: c.id, f: 1 })) }] }));
    const ui = mountFoundation({ getModel: () => m, edit: (l, fn) => m.change(l, fn), print: (s) => said.push(s), rerender() {}, label: () => 'F1', select() {}, analysisResult: () => r, profileSize: (n) => { const p = getProfile(n, []); return [p.bf, p.d]; } });
    const box = new Node('div'); box.append(...ui.panel()); box.find('fndTake').click();
    return { l: m.state.foundation.loads[id][0], said: said.at(-1), checks: ui.check(id).checks, ui };
  };
  const q = take({ dead: 200, live: 600 });
  near(q.l.service.P, 800, 0.01, 'service 200 + 600'); near(q.l.strength.P, 1200, 0.01, '1.2 · 200 + 1.6 · 600, not 1.4 · 200');
  ok(q.checks.some((c) => c.id === 'punching' && c.status === 'fail') && !q.checks.some((c) => c.id === 'strength-low'), 'and the 400 mm footing fails in punching');
  ok(q.said.includes('1.2 dead + 1.6 live'), 'the combination is said: ' + q.said);
  // a net uplift has no strength checks, and that is said: 0.9 · 100 − 300
  const w = take({ dead: 100, wind: -300 }); ok(w.said.includes('0.9 dead + 1 wind') && w.said.includes(t('fnd.took-uplift', { list: '' }).slice(0, 30)), 'uplift is said: ' + w.said);
  near(w.l.service.P, -80, 0.01, 'the worst in service is 100 − 0.6 · 300');
  const none = take({ dead: 200, live: 600 }, '');
  ok(none.l.service.P > 799 && !none.l.strength && none.checks.some((c) => c.id === 'strength-loads'), 'with no strength combinations nothing passes for factored loads');
  // a file saved with 1.4 D: said
  const low = F.checkFooting(foot({ L: 2000, B: 2000, H: 400 }), [col(280, { service: { P: 800 } })], {}); ok(by(low, 'strength-low')?.vars.Pu === 280, 'a factored load under the service load is told');
  ok(F.checkFooting(foot({ L: 2000, B: 2000, H: 400 }), [col(-50)], {}).checks.some((c) => c.id === 'strength-uplift'), 'so are factored loads that pull');
  // 0.9 dead with the wind weighs less than the service loads and tilts more: it is no wrong pick. 45 kN + 0.9 · 57.6 at 60 / 96.8 = 0.62 m from the middle:
  // 2 · 96.8 / (3 · 0.38 · 2) = 84.9 kPa at the edge, 21.6 at the face 0.85 m in; less the 13 that hangs: (21.6 / 2 + 63.3 / 3 − 13 / 2) · 0.85² = 18.4
  const tip = F.checkFooting(foot({ L: 2000, B: 2000, H: 600, mat: { sX: 150 } }), [col(0, { cx: 300, cy: 300, service: { P: 50, My: 36 }, strength: { P: 45, My: 60 } })], {});
  ok(!by(tip, 'strength-low') && !by(tip, 'strength-pressure') && by(tip, 'strength-weight').vars.W === 51.8, 'its own weight holds it: ' + tip.checks.map((c) => c.id)); near(by(tip, 'flexure-x').vars.Mu, 18.4, 0.1, 'and the checks are made');
  ok(by(F.checkFooting(foot({ L: 2000, B: 2000, H: 600 }), [col(0, { strength: { P: 45, My: 120 } })], {}), 'strength-pressure').status === 'fail', 'one the weight does not hold fails still');
  // with no allowable pressure a set that turns the footing over is not hidden behind a heavier one: e = 90 / 108 m, 1 / 0.83 = 1.2 against 1.5
  ok(F.worstSet(foot({ L: 2000, B: 2000, H: 500 }), [[col(0, { service: { P: 900 } })], [col(0, { service: { P: 60, Vx: 60, My: 60 } })]], {}, 'service').i === 1, 'overturning first');
  // of many sets the worst is found by its traits: 40 light ones, one with a large moment
  const sets = Array.from({ length: 40 }, (_, i) => [col(400 + i)]); sets[17] = [col(410, { strength: { P: 410, My: 260 } })];
  ok(F.worstSet(foot({ L: 2000, B: 2000, H: 400 }), sets, {}).i === 17, 'the eccentric one governs');
});

// ---- 215: a mat on springs, 3 × 3 m, against the rigid check of the same footing
await part('mat bearing', () => {
  const two = (H, service, soil) => { const f = foot({ L: 3000, B: 3000, H, mat: { sX: 150, sY: 150 } }), l = [col(0, { service, strength: null })]; return [F.checkFooting(f, l, { qa: 120, ...soil }), F.flexibleMat(f, l, { qa: 120, ks: 20000, ...soil })]; };
  const [r1, m1] = two(1000, { P: 900 }, { fill: 1000 });                // 900 / 9 + 24 + 18 = 142 kPa
  near(by(r1, 'bearing').vars.q, 142, 0.1, 'rigid'); near(m1.qMax, 142, 2, 'the mat with its weight and the fill'); ok(by(m1, 'mat-bearing').status === 'fail', 'fails too');
  const [, m2] = two(1000, { P: 900, Vx: 200 });                          // 124 + 6 · 200 · 1 / 27 = 168.4
  near(m2.qMax, 168.4, 3, 'the horizontal force tilts it'); near(two(1000, { P: 900, Vy: 200 })[1].qMax, 168.4, 3, 'the other way too');
  const [r3, m3] = two(600, { P: 200, My: 250 });                          // N = 200 + 129.6, e = 0.758 m: 2 · 329.6 / (3 · 3 (1.5 − 0.758)) = 98.8
  near(by(r3, 'bearing').vars.q, 98.8, 0.2, 'rigid, part lifted'); near(m3.qMax, 98.8, 3, 'the soil does not pull the mat');
  near(m3.lifted, 1 - 3 * 0.742 / 3, 0.12, 'a quarter of it has lifted, more where it bends'); near(m3.reaction, 200, 0.01, 'and the soil balances the load'); ok(by(m3, 'mat-liftoff'), 'which is told');
  ok(!two(600, { P: 200, My: 600 })[1].ok && by(two(600, { P: 200, My: 600 })[1], 'mat-lift').status === 'fail', 'one that turns over gives no numbers');
});

// ---- 216: the surcharge pushes a wall and does not hold it
await part('a retaining wall', () => {
  const w = F.retainingWall({ H: 3000, hb: 400, t: 300, toe: 400, heel: 1100 }, { gamma: 18, phi: 30, surcharge: 20, mu: 0.5, qa: 1000 }), g = (id) => by(w, id);
  // W 17.28 + 21.6 + 59.4 = 98.28, Mr 15.55 + 11.88 + 74.25 = 101.7; Pa 34.68, Ps 22.67; Mo 39.3 + 38.53 = 77.8
  near(w.W, 98.28, 1e-6, 'weights'); near(g('wall-overturning').vars.fs, 1.31, 0.005, 'overturning'); near(g('wall-sliding').vars.fs, 0.86, 0.005, 'sliding'); ok(g('wall-overturning').status === 'fail', 'fails');
  // under the base: 98.28 at 0.243 m from the toe → 2 · 98.28 / (3 · 0.243) = 270; with the 22 kN/m, 120.28 at 0.427 → 188
  near(w.field.qmax, 270, 1.5, 'the worse base pressure is without that weight');
});

// ---- 218: starters in the middle of the grid lap nothing
await part('starters', () => {
  const n = (nx, ny) => RE.startersBelow({ x: 0, y: 0, z0: 0 }, { footings: [{ id: 'F1', x: 0, y: 0, top: 0, L: 2000, B: 2000, starters: { on: true, bar: '#6', nx, ny, projection: 900 } }] }).n;
  ok(n(4, 3) === 10 && n(3, 3) === 8 && n(5, 2) === 10 && n(2, 2) === 4 && n(1, 3) === 3, 'on the perimeter: ' + [n(4, 3), n(3, 3), n(5, 2), n(2, 2), n(1, 3)]);
});

// ---- the length a member buckles over: from one point held to the next, not from one load to the next
await part('buckling lengths', () => {
  const mem = (id, type, profile, start, end, o = {}) => ({ id, name: id, type, profile, start, end, rotation: 0, material: 'A992', ...o }), FIX = [true, true, true, true, true, true];
  const check = (members, loads, o = {}, code = { code: 'asce-aisc', grade: 'A992' }) => { const r = AN.analyse({ name: 't', members, connections: [], profiles: [], plates: [] }, each([loads], o)); if (!r.sol.ok) throw new Error(JSON.stringify(r.sol.error)); return FD.checkFrame(r.frame.model, r.sol, code); };
  const pin = { supports: [{ at: [0, 0, 6000], fix: [true, true, false, false, false, true] }], bases: 'pinned' }, c = mem('c', 'column', 'W14X90', [0, 0, 0], [0, 0, 6000]);
  const get = (res, id) => res.members.filter((m) => m.id === id || m.id.startsWith(id + '.')), u = (m, id) => m.sets[0].checks.find((q) => q.id === id)?.ratio;
  for (const code of [undefined, { code: 'en', grade: 'S355' }]) {
    const k = { ...c, material: code ? 'S355' : 'A992' }, whole = get(check([k], [at([0, 0, 6000], 0, 0, -200)], pin, code), 'c')[0], cut = get(check([k], [at([0, 0, 6000], 0, 0, -200), at([0, 0, 3000], 0, 0, -0.001)], pin, code), 'c');
    ok(cut.length === 2 && cut.every((m) => m.Lcy === 6000 && m.Lcz === 6000), 'a load at mid height holds nothing: ' + cut.map((m) => m.Lcz));
    near(u(cut[0], 'compression'), u(whole, 'compression'), 1e-4, 'so the column carries what it did');
  }
  // a tie to the ground, across the web: holds the weak axis only
  const tie = (dir) => mem('t', 'beam', 'W12X26', [0, 0, 3000], dir ? [0, 3000, 3000] : [3000, 0, 3000]), tied = { ...pin, supports: [...pin.supports, ...[[3000, 0, 3000], [0, 3000, 3000]].map((p) => ({ at: p, fix: FIX }))] };
  const held = [0, 1].map((dir) => get(check([c, tie(dir)], [at([0, 0, 6000], 0, 0, -200)], { ...tied, supports: tied.supports.filter((s) => s.at[2] === 6000 || (dir ? s.at[1] > 0 : s.at[0] > 0)) }), 'c')[0]);
  ok(held.some((m) => m.Lcz === 3000 && m.Lcy === 6000) && held.some((m) => m.Lcz === 6000 && m.Lcy === 3000), 'a tie holds the way it runs: ' + held.map((m) => m.Lcy + '/' + m.Lcz));
  ok(get(check([c, tie(0)], [at([0, 0, 6000], 0, 0, -200)], pin), 'c').every((m) => m.Lcz === 6000 && m.Lcy === 6000), 'one that hangs free at its other end holds nothing');
  // a beam with a load at mid span: φMn over the whole 6 m, Cb of the whole triangle (1.316), not 1.667 of each half
  const b = mem('b', 'beam', 'W12X26', [0, 0, 0], [6000, 0, 0]), ends = { supports: [{ at: [0, 0, 0], fix: [true, true, true, true, false, false] }, { at: [6000, 0, 0], fix: [false, true, true, true, false, false] }] };
  const point = get(check([b], [at([3000, 0, 0], 0, 0, -30)], ends), 'b'), line = get(check([b], [{ type: 'point', member: 'b', dir: 'Z', P: -30000, a: 3000 }], ends), 'b')[0];
  ok(point.length === 2, 'the node load cuts it'); near(point[0].info.segs[0].Cb, 1.316, 0.01, 'Cb = 12.5 / (2.5 + 1.5 + 4 + 1.5)'); near(point[0].util, line.util, 1e-3, 'the same beam, the same number');
  near(point[0].info.segs[0].Lb, 6000, 1e-6, 'over 6 m');
  // two pieces in line with nothing else at the joint: the length past it is not known, and that is no plain pass
  const inline = get(check([mem('c', 'column', 'W12X50', [0, 0, 0], [0, 0, 3000]), mem('d', 'column', 'W12X50', [0, 0, 3000], [0, 0, 6000])], [at([0, 0, 6000], 0, 0, -200)], pin), 'c')[0];
  ok(inline.status === 'partial' && inline.partial.includes('spliced-length'), 'a splice in line: ' + inline.status + ' ' + inline.partial);
  // the same with a beam that runs one way: the other way the column goes on unheld
  const bent = [0, 5000].flatMap((x, i) => [mem('l' + i, 'column', 'W14X90', [x, 0, 0], [x, 0, 3000]), mem('u' + i, 'column', 'W14X90', [x, 0, 3000], [x, 0, 6000])]).concat([3000, 6000].map((z) => mem('b' + z, 'beam', 'W12X26', [0, 0, z], [5000, 0, z])));
  const press = [0, 5000].map((x) => at([x, 0, 6000], 0, 0, -200)), flat = check(bent, press, { bases: 'fixed' }), low = get(flat, 'l0')[0], post = [0, 5000].map((x) => mem('y' + x, 'beam', 'W12X26', [x, 0, 3000], [x, 4000, 3000]));
  ok(low.status === 'partial' && low.partial.includes('spliced-length'), 'a beam one way only: ' + low.status + ' ' + low.partial); ok(!get(flat, 'b3000')[0].partial.includes('spliced-length'), 'the beam ends on its columns');
  ok(!get(check([...bent, ...post], press, { bases: 'fixed', supports: [0, 5000].map((x) => ({ at: [x, 4000, 3000], fix: FIX })) }), 'l0')[0].partial.includes('spliced-length'), 'beams both ways hold it');
  // the same couple at both ends, 40 kN·m, bends the column in an S: Cm 0.4 over the 6 m, 0.6 over each half a strut in the strong direction leaves
  const one = (z, dir) => ({ type: 'node', at: [0, 0, z], F: [0, 0, 0, dir ? 40e6 : 0, dir ? 0 : 40e6, 0] }), S355 = { code: 'en', grade: 'S355' }, k = { ...c, material: 'S355' };
  const curl = [0, 1].map((dir) => get(check([k, { ...tie(dir), profile: 'W4X13' }], [at([0, 0, 6000], 0, 0, -200), one(0, dir), one(6000, dir)], { ...tied, supports: tied.supports.filter((s) => s.at[2] === 6000 || (dir ? s.at[1] > 0 : s.at[0] > 0)) }, S355), 'c')).find((l) => l[0].Lcy === 3000);
  ok(curl?.length === 2 && curl.every((p) => p.Lcz === 6000 && Math.abs(p.info.segs[0].cmY - 0.6) < 0.01), 'Cm by the length of its own axis: ' + curl?.map((p) => p.info.segs[0].cmY));
  const T = FD.designTables(check([c], [at([0, 0, 6000], 0, 0, -200)], pin), t).find((x) => x.title === t('frame.des.lengths-used'));
  ok(T?.rows.some((r) => r[0] === 'c' && r[1] === '6000') && T.rows[0][0] === t('frame.des.lengths-unverified'), 'the report says the lengths, and that they are not verified');
});

// ---- many members and many combinations: the diagrams of one drawn member at a time are kept (all 300 x 100 take over 200 MB); 150 MB are enough
await part('memory', async () => {
  const work = async (load) => {
    const AN = await load('analysis.js'), FD = await load('frame/frame-design.js'), members = Array.from({ length: 300 }, (_, i) => ({ id: 'm' + i, name: 'm', type: 'column', profile: 'W12X50', material: 'A992', start: [3000 * i, 0, 0], end: [3000 * i, 0, 3000], rotation: 0 }));
    const cases = [{ id: 'L', name: 'L', kind: 'dead', selfWeight: 0, loads: members.map((m) => ({ type: 'node', at: m.end, F: [1e3, 0, -1e5, 0, 0, 0] })) }], combos = Array.from({ length: 100 }, (_, i) => ({ id: 's' + i, name: 's', limit: 'strength', factors: [{ case: 'L', f: 1 + i / 100 }] }));
    const r = AN.analyse({ name: 't', members, connections: [], profiles: [], plates: [] }, AN.cleanAnalysis({ ...AN.ANALYSIS_DEFAULTS(), cases, combos }));
    return FD.checkFrame(r.frame.model, r.sol, { code: 'asce-aisc', grade: 'A992' }).members.filter((m) => m.sets.length === 100).length;
  };
  const w = new Worker(`import('node:worker_threads').then(async ({ parentPort }) => parentPort.postMessage(await (${work})((f) => import(${JSON.stringify(pathToFileURL(APP).href)} + '/' + f))))`, { eval: true, resourceLimits: { maxOldGenerationSizeMb: 150 } });
  const n = await new Promise((yes) => { w.on('message', yes); w.on('error', (e) => yes(e.code)); });
  await w.terminate(); ok(n === 300, 'every member checked: ' + n);
  // the check's quick diagram has the same actions as the full one
  const col1 = [{ id: 'a', name: 'a', type: 'beam', profile: 'W12X26', material: 'A992', start: [0, 0, 0], end: [6000, 0, 0], rotation: 0 }];
  const r = AN.analyse({ name: 't', members: col1, connections: [], profiles: [], plates: [] }, each([[{ type: 'udl', member: 'a', dir: 'Z', w: -8 }, { type: 'point', member: 'a', dir: 'Z', P: -30000, a: 2100 }]], { supports: [{ at: [0, 0, 0], fix: [true, true, true, true, true, true] }] }));
  const [q, full] = [1, 16].map((fine) => FS.diagram(r.sol.prep, Object.values(r.sol.results)[0], 0, 48, fine));
  ok(q.x.length === full.x.length && ['x', 'My', 'Vz', 'N'].every((key) => q[key].every((v, i) => Math.abs(v - full[key][i]) <= 1e-6 * Math.max(1, Math.abs(v)))), 'the same actions'); near(Math.max(...q.My.map(Math.abs)), 8 * 6 * 3e6 + 30 * 2.1e6, 1e3, '8 · 6 · 3 + 30 · 2.1 kN·m');
});

const near16 = (v, n) => Math.abs(v - n * 25.4 / 16) < 1e-9;
await part('anchor rod holes', async () => {
  const Cn = await load('connections.js'), Md = await load('model.js');
  // AISC Design Guide 1, 2nd ed., Table 2.3: hole and least washer of each rod, in sixteenths of an inch
  const want = { 12: [21, 32, 4], 14: [25, 40, 5], 16: [29, 48, 6], 20: [33, 48, 8], 24: [37, 56, 8], 28: [44, 64, 10], 32: [52, 80, 12], 40: [60, 88, 14] };
  ok(Object.entries(want).every(([rod, w]) => { const r = Cn.dg1Row(rod * 25.4 / 16); return near16(r.rod, +rod) && near16(r.hole, w[0]) && near16(r.washer, w[1]) && near16(r.washerT, w[2]); }), 'every row of the table; a 2-1/2 in. rod: 3-3/4 in.');
  const m = new Md.Model(Md.starterState('t')); m.change('a', (tx) => { const column = tx.addMember({ type: 'column', profile: 'W14X90', start: [0, 0, 0], end: [0, 0, 4000] }); tx.addConnection({ type: 'baseplate', column, params: { ...Cn.BASEPLATE_DEFAULTS, rodD: 63.5, hole: 82.55 } }); });
  const n = new Md.Model(Md.starterState('t')); n.load(m.toJSON()); near(n.state.connections[0].params.hole, 82.55, 1e-9, 'a hole saved in a model stays');
});

await part('fillet welds by the elastic method', async () => {
  const FW = await load('frame/frame-weld.js'), W = FW.cleanWeldSettings({ code: 'asce-aisc' }), seg = { kind: 'fillet', size: 8, y1: 0, z1: 0, y2: 100, z2: 0 };
  const at = (f, w = W, mat = { fu: 450, fy: 345 }) => FW.segmentChecks(seg, { qx: 0, qy: 0, qz: 0, ...f }, w, mat)[0];
  // 0.75 · 0.60 · 482.6 · 8 / √2 = 1228.5 N/mm, whatever the angle: 360-16 J2.4(b) and 360-22 J2.4 raise it only where strain compatibility is considered
  for (const [f, what] of [[{ qy: 500 }, 'along the weld'], [{ qz: 500 }, 'square to it'], [{ qx: 500 }, 'along the member']]) near(at(f).capacity, 1228.5, 0.1, what);
  ok(/J2\.4\(a\)/.test(at({ qx: 1 }).clause) && !/J2-5/.test(at({ qx: 1 }).clause) && !FW.SOURCES.some((s) => /J2-4|J2-5/.test(s)), 'the clause named is the one used: ' + at({ qx: 1 }).clause);
  // EN 4.5.3.3: 450 / √3 / (0.9 · 1.25) · 8 / √2
  near(at({ qx: 500 }, FW.cleanWeldSettings({ code: 'en' }), { fu: 450, fy: 355, betaW: 0.9 }).capacity, 450 / Math.sqrt(3) / 1.125 * 8 / Math.SQRT2, 0.01, 'EN as before');
});

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
