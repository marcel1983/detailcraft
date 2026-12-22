#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-audit2-frame.mjs — the frame analysis and its checks: loads and supports that find no place are said, a check that cannot be done is never
 * "ok", deflections are the drawn member's, cantilevers, each member's own grade, wind and earthquake either way, and what the panels keep. No browser (a small
 * stand-in document where a panel is pressed), invented models only.
 *   node bin/test-detailcraft-audit2-frame.mjs [--build dev]
 */
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const bi = process.argv.indexOf('--build');
const APP = path.join(ROOT, 'public_html/assets/apps/detailcraft', bi >= 0 ? process.argv[bi + 1] : 'dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
/** Just enough of a page for el() and a press on a button found by its data attribute. */
class Node extends EventTarget {
  constructor(tag) { super(); this.tagName = String(tag).toUpperCase(); this.children = []; this.attrs = {}; this.dataset = {}; this.style = { setProperty() {} }; this.classList = { add() {}, remove() {}, toggle() {}, contains: () => false }; }
  setAttribute(k, v) { this.attrs[k] = String(v); }
  getAttribute(k) { return this.attrs[k] ?? null; }
  removeAttribute(k) { delete this.attrs[k]; }
  append(...list) { this.children.push(...list.filter((c) => c instanceof Node)); }
  appendChild(c) { this.append(c); return c; }
  replaceChildren(...list) { this.children = []; this.append(...list); }
  remove() {}
  showModal() {}
  focus() {}
  click() { this.dispatchEvent(new Event('click')); }
  find(key) { for (const c of this.children) { if (key in c.dataset) return c; const d = c.find(key); if (d) return d; } return null; }
}
globalThis.document = Object.assign(new EventTarget(), { createElement: (tag) => new Node(tag), createElementNS: (ns, tag) => new Node(tag), createTextNode: () => new Node('#text'), body: new Node('body'), activeElement: null });

(await load('i18n.js')).init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const { t } = await load('i18n.js');
const AN = await load('analysis.js'), FS = await load('frame/frame-solve.js'), FP = await load('frame/frame-panel.js'), FD = await load('frame/frame-design.js'), FC = await load('frame/frame-combos.js');
const Md = await load('model.js'), { build } = await load('build.js'), { getProfile } = await load('profiles.js');
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL ' + m); } };
const near = (a, b, tol, m) => ok(Math.abs(a - b) <= tol, `${m}: ${a} vs ${b} (tol ${tol})`);
const part = async (name, fn) => { try { await fn(); } catch (e) { fail++; console.log(`FAIL ${name}: ${e.stack.split('\n').slice(0, 3).join(' | ')}`); } };

const mem = (id, type, profile, start, end, o = {}) => ({ id, name: id, type, profile, start, end, rotation: 0, material: 'A992', ...o });
const state = (members, o = {}) => ({ name: 't', members, connections: [], profiles: [], plates: [], ...o });
const an = (o = {}) => AN.cleanAnalysis({ ...AN.ANALYSIS_DEFAULTS(), beamEnds: 'rigid', ...o });
const hold = (x, bits, y = 0, z = 0) => ({ at: [x, y, z], fix: bits.map(Boolean) });
const PIN = [1, 1, 1, 1, 0, 0], ROLL = [1, 1, 1, 0, 0, 0], FIX = [1, 1, 1, 1, 1, 1];
const one = (loads, limits = ['strength']) => ({ cases: [{ id: 'D', name: 'Dead', kind: 'dead', selfWeight: 0, loads }], combos: limits.map((limit, i) => ({ id: 'U' + i, name: limit, limit, factors: [{ case: 'D', f: 1 }] })) });
const US = { code: 'asce-aisc', grade: 'A992' };
const run = (members, a, o) => { const r = AN.analyse(state(members, o), an(a)); if (!r.sol.ok) throw new Error(JSON.stringify(r.sol.error)); return r; };
const codes = (r) => r.frame.warnings.map((w) => w.code);
const check = (r, d = US) => FD.checkFrame(r.frame.model, r.sol, d);

await part('the column that stands on the footing', async () => {
  const { mountFoundation } = await load('foundation-ui.js');
  const m = new Md.Model(Md.starterState()), col = (tx, profile, z) => tx.addMember({ type: 'column', profile, material: 'A992', position: 'middle', rotation: 0, start: [0, 0, z], end: [0, 0, z + 3000] });
  m.change('m', (tx) => { col(tx, 'W24x55', 3000); col(tx, 'W12x26', 0); });
  const f = m.change('f', (tx) => tx.addFooting({ x: 0, y: 0, top: 0, L: 3000, B: 2000, H: 500 })), r = AN.analyse(m.state, an(one([{ type: 'node', at: [0, 0, 6000], F: [0, 0, -1e6, 0, 0, 0] }])));
  const ui = mountFoundation({ getModel: () => m, edit: (l, fn) => m.change(l, fn), print() {}, rerender() {}, label: (id) => id, select() {}, analysisResult: () => r, profileSize: (n) => { const p = getProfile(n, []); return p && [Math.round(p.width), Math.round(p.depth)]; } });
  const box = new Node('div'); box.append(...ui.panel().flat()); box.find('fndTake').click();
  const q = m.state.foundation.loads[f][0], p = getProfile('W12x26', []);
  ok(q.cx === Math.round(p.depth) && q.cy === Math.round(p.width), `its size, not that of the one above it: ${q.cx}x${q.cy}`);
});

await part('pipe loads in the combinations', async () => {
  const { mountPlant } = await load('plant-ui.js'), P = await load('plantsteel/plantsteel.js');
  const m = new Md.Model(Md.starterState());
  const rec = P.clean({ ...P.defaults('rack') }); for (const x of rec.tiers) x.load = 5;
  const lookup = Object.assign(() => null, { all: () => [] }), gens = P.build(rec, { profileOf: (n) => getProfile(n, []), lookup }).members;
  const a = m.change('a', (tx) => tx.addPlant({ rec, phase: 1 }, gens)), b = m.change('b', (tx) => tx.addPlant({ rec: { ...rec, origin: [0, 30000, 0] }, phase: 1 }, gens));
  m.change('c', (tx) => { tx.s.analysis = an({ cases: [{ id: 'D', name: 'Dead', kind: 'dead', selfWeight: 1, loads: [] }], combos: [1.4, 0.9].map((f, i) => ({ id: 'k' + i, name: 'k' + i, limit: 'strength', factors: [{ case: 'D', f }] })) }); });
  const root = new Node('div');
  mountPlant({ ST: { model: m }, print() {}, edit: (l, fn) => m.change(l, fn), root, restoreFocus() {} }).openPlant();
  root.find('plantDelete').click();
  const factors = () => m.state.analysis.combos.map((c) => c.factors.find((x) => x.case === 'Piping')?.f), f = factors();
  ok(m.state.plant.length === 1 && a.id !== b.id && f[0] === 1.4 && f[1] === 0.9, 'the pipes take the factor Dead has in each combination: ' + f);
  m.change('b2', (tx) => tx.addPlant({ rec: { ...rec, origin: [0, 30000, 0] }, phase: 1 }, gens));
  m.change('old', (tx) => { for (const c of tx.s.analysis.combos) c.factors.find((x) => x.case === 'Piping').f = 1; });
  root.find('plantDelete').click();
  ok(factors().join() === '1.4,0.9', 'and a file with the factor 1 of an older version is put right at the next change: ' + factors());
});

await part('a column on a beam', () => {
  const cols = [mem('c1', 'column', 'W14X90', [0, 0, 0], [0, 0, 3000]), mem('c2', 'column', 'W14X90', [6000, 0, 0], [6000, 0, 3000]), mem('g', 'beam', 'W14X90', [0, 0, 3000], [6000, 0, 3000])];
  const post = mem('p', 'column', 'W12X26', [3000, 0, 3000], [3000, 0, 6000]), a = one([{ type: 'node', at: [3000, 0, 6000], F: [0, 0, -2e5, 0, 0, 0] }]);
  const r = run([...cols, post], a), R = r.sol.results['combo:U0'], idx = r.sol.prep.idx;
  ok(r.frame.model.supports.length === 2, 'the beam carries it: ' + r.frame.model.supports.length + ' supports');
  for (const s of r.frame.model.supports) near(R.reactions[6 * idx.get(s.node) + 2], 1e5, 1, 'half of it at each base');
  ok(r.frame.lost.some((q) => q.kind === 'on-beam' && q.member === 'p'), 'and that is said');
  ok(run([...cols, post], a, { connections: [{ id: 'j', type: 'baseplate', column: 'p', params: {} }] }).frame.model.supports.length === 3, 'one with a base plate is a base');
  const end = run([...cols, mem('g2', 'beam', 'W14X90', [6000, 0, 3000], [9000, 0, 3000]), mem('q', 'column', 'W12X26', [9000, 0, 3000], [9000, 0, 6000])], one([]));
  ok(end.frame.model.supports.length === 2 && end.frame.lost.some((q) => q.kind === 'on-beam' && q.member === 'q'), 'at the free end of a beam too');
});

await part('base plates', async () => {
  const J = await load('joint-check.js');
  const base = (...sets) => {
    const m = new Md.Model(Md.starterState());
    const c = m.change('c', (tx) => tx.addMember({ type: 'column', profile: 'HEB200', material: 'S235', start: [0, 0, 0], end: [0, 0, 3000] }));
    const id = m.change('b', (tx) => tx.addConnection({ type: 'baseplate', column: c, params: {} })); m.change('p', (tx) => tx.updateConnection(id, { plateGrade: 'S235', concrete: 'C20/25', boltClass: '8.8' }));
    const cases = sets.map((F, i) => ({ id: 'L' + i, name: 'L' + i, kind: 'dead', selfWeight: 0, loads: [{ type: 'node', at: [0, 0, 3000], F: [F[0] * 1000, 0, F[1] * 1000, 0, 0, 0] }] }));
    m.change('a', (tx) => { tx.s.analysis = an({ cases, combos: cases.map((q) => ({ id: q.id, name: q.id, limit: 'strength', factors: [{ case: q.id, f: 1 }] })), design: { code: 'en', grade: 'S235' } }); });
    const r = AN.analyse(m.state, m.state.analysis);
    return J.checkAll(m.state, build(m.state), r.frame, r.sol)[0];
  };
  const big = base([5, -1500]); ok(big.status === 'fail' && big.util > 1.4, `1500 kN crushes the concrete, with a small moment too: ${big.status} ${big.util}`);
  for (const [F, n] of [[[40, -300], 'baseMomentInvalid'], [[40, 100], 'notChecked.baseTensionMoment']]) { const q = base(F); ok(q.status === 'not-checked' && q.util === null && q.notes.includes(n), `a base moment that is not checked never passes: ${F} ${q.status} ${q.notes}`); }
  ok(base([0, -300]).status === 'ok' && base([0, 100]).status === 'ok', 'an axial force alone still passes');
  ok(base([40, -300], [0, -1500]).status === 'fail', 'over 1 in one combination fails it, whatever another one leaves unchecked');
  ok(base([0, -300], [40, -300]).status === 'not-checked', 'one combination not checked: not checked');
});

await part('deflection of the drawn member', () => {
  const loads = [{ type: 'udl', member: 'g', dir: 'Z', w: -10 }], sup = [hold(0, PIN), hold(9000, ROLL)], a = { ...one(loads, ['strength', 'service']), supports: sup };
  const alone = run([mem('g', 'beam', 'W12X26', [0, 0, 0], [9000, 0, 0])], a), d0 = check(alone).members[0].defl;
  const sec = (x) => mem('s' + x, 'beam', 'W12X26', [x, 0, 0], [x, 3000, 0]);
  const r = run([mem('g', 'beam', 'W12X26', [0, 0, 0], [9000, 0, 0]), sec(3000), sec(6000)], { ...a, ends: [3000, 6000].flatMap((x) => [{ member: 's' + x, end: 'start', kind: 'pinned' }]), supports: [...sup, hold(3000, ROLL, 3000), hold(6000, ROLL, 3000)], beamEnds: 'rigid' });
  const m = check(r).members.filter((x) => x.id.startsWith('g.')), whole = FP.partResults(r.frame.parts, r.sol, 'combo:U1').get('g').ext.defl;
  ok(m.length === 3 && m.every((x) => x.defl.L === 9000 && x.defl.ratio > 0.5 * d0.ratio), `split by two beams it is still one 9 m span: ${m.map((x) => x.defl.value.toFixed(1) + '/' + x.defl.ratio.toFixed(2))} (alone ${d0.value.toFixed(1)}/${d0.ratio.toFixed(2)})`);
  near(whole.value, m[0].defl.value, 1e-3, 'and the results table says the same');
  // two spans over a post: each on its own span, not on the whole length
  const two = run([mem('g', 'beam', 'W12X26', [0, 0, 3000], [12000, 0, 3000]), mem('p', 'column', 'W14X90', [6000, 0, 0], [6000, 0, 3000])], { ...a, supports: [hold(0, PIN, 0, 3000), hold(12000, ROLL, 0, 3000)] });
  ok(check(two).members.filter((x) => x.id.startsWith('g.')).every((x) => x.defl.L === 6000), 'a beam over a post is measured span by span');
});

await part('cantilevers', () => {
  const r = run([mem('v', 'beam', 'W12X26', [0, 0, 0], [5000, 0, 0])], { ...one([{ type: 'udl', member: 'v', dir: 'Z', w: -6 }], ['strength', 'service']), supports: [hold(0, FIX)] });
  const m = check(r).members[0], tip = Math.abs(r.sol.results['combo:U1'].u[6 * r.sol.prep.idx.get(r.frame.model.members[0].j) + 2]);
  near(m.defl.value, tip, 1e-6, 'the deflection is the tip’s'); near(m.defl.ratio, tip / (5000 / 360), 1e-6, 'over its own length'); ok(m.defl.free, 'as a cantilever');
  ok(m.info.segs.every((s) => s.Cb === 1), `Cb is 1.0 (AISC 360 F1): ${m.info.segs[0].Cb} ${m.util.toFixed(3)}`);
});

const panelOf = async (a0, members, panel = 'loads') => {
  const LP = await load(`frame/frame-${panel}-panel.js`), btns = {}, out = [], inputs = {};
  let A = a0, res = null;
  const doRun = () => { res = AN.analyse(state(members), A); return res; };
  const el = (tag, at = {}) => { const k = at && (at['data-fa-site'] || at['data-fa-wind']); if (k) inputs[k] = at; return {}; };
  const ui = { el, t, C: {}, host: { print: (s) => out.push(s), version: () => 1 }, sel: () => ({}), btn: (label, fn) => { btns[label] = fn; return {}; }, head: () => ({}), field: () => ({}), note: () => ({}), link: () => ({}), table: () => ({}), td: () => ({}),
    current: () => A, change: (l, fn) => { const x = structuredClone(A); fn(x); A = FP.cleanAnalysis(x); }, rerender() {}, result: () => res, stale: () => false, run: doRun };
  const p = LP[panel + 'Panel'](ui);
  return { press: (label) => { p.blocks(); btns[label](); }, type: (key, v) => { p.blocks(); inputs[key].onchange({ target: { value: v } }); }, doRun, out, get A() { return A; }, set A(v) { A = v; }, get res() { return res; } };
};
await part('wind made again', async () => {
  const h = 4000, L = 6000, xy = [[0, 0], [L, 0], [0, L], [L, L]];
  const frame = [...xy.map(([x, y], i) => mem('c' + i, 'column', 'W14X90', [x, y, 0], [x, y, h])), mem('b1', 'beam', 'W12X26', [0, 0, h], [L, 0, h]), mem('b2', 'beam', 'W12X26', [0, L, h], [L, L, h]), mem('b3', 'beam', 'W12X26', [0, 0, h], [0, L, h]), mem('b4', 'beam', 'W12X26', [L, 0, h], [L, L, h])];
  const p = await panelOf(an({ concrete: { floors: [{ id: 'F1', name: 'F1', z: h, w: 0 }] }, loads: { wind: { V: 50, vUnit: 'ms' } } }), frame);
  const withWind = () => p.A.combos.filter((c) => c.factors.some((f) => /^W/.test(f.case)));
  p.doRun(); p.press('Make wind cases'); p.press('Make ASCE 7 combinations');
  const before = JSON.stringify(p.A.combos);
  p.A = FP.cleanAnalysis({ ...p.A, loads: { ...p.A.loads, wind: { ...p.A.loads.wind, V: 70 } } }); p.doRun(); p.press('Make wind cases');
  ok(withWind().length > 0 && JSON.stringify(p.A.combos) === before, 'the combinations keep their wind when it is made again');
  p.A = FP.cleanAnalysis({ ...p.A, loads: { ...p.A.loads, wind: { ...p.A.loads.wind, ecc: 0.15 } } }); p.doRun(); p.press('Make wind cases');
  ok(!p.A.combos.some((c) => /Wind/.test(c.name)) && /taken out/.test(p.out.at(-1)), 'cases of another name: no combination is left without its wind, and it is said: ' + p.out.at(-1));
});

await part('earthquake made again', async () => {
  const h = 4000, L = 6000, xy = [[0, 0], [L, 0], [0, L], [L, L]];
  const frame = [...xy.map(([x, y], i) => mem('c' + i, 'column', 'W14X90', [x, y, 0], [x, y, h])), mem('b1', 'beam', 'W12X26', [0, 0, h], [L, 0, h]), mem('b2', 'beam', 'W12X26', [0, L, h], [L, L, h]), mem('b3', 'beam', 'W12X26', [0, 0, h], [0, L, h]), mem('b4', 'beam', 'W12X26', [L, 0, h], [L, L, h])];
  const a = an({ concrete: { floors: [{ id: 'F1', name: 'F1', z: h, w: 200 }], seismic: { SDS: 1, SD1: 0.6, R: 8 } } });
  const c = await panelOf(a, frame, 'concrete'); c.doRun(); c.press('Make seismic cases');
  const l = await panelOf(c.A, frame); l.doRun(); l.press('Make ASCE 7 combinations');
  const kept = JSON.stringify(l.A.combos); ok(/EX1/.test(kept) && /"f":-1/.test(kept), 'there are combinations either way');
  c.A = l.A; c.doRun(); c.press('Make seismic cases'); ok(JSON.stringify(c.A.combos) === kept, 'the ASCE 7 combinations stay as they were made');
});

await part('loads and supports with no place', () => {
  const beam = mem('v', 'beam', 'W12X26', [0, 0, 0], [6000, 0, 0]), sup = [hold(0, PIN), hold(6000, ROLL)];
  const r = run([beam], { ...one([{ type: 'point', member: 'v', dir: 'Z', P: -1000, a: 7000 }, { type: 'node', at: [0, 0, 999], F: [0, 0, -1, 0, 0, 0] }, { type: 'udl', member: 'gone', dir: 'Z', w: -1 }, { type: 'udl', member: 'v', dir: 'Z', w: -1, a: 0, b: 8000 }]), supports: [...sup, hold(9999, FIX)] });
  const kinds = r.frame.lost.map((q) => q.kind);
  for (const c of ['beyond', 'part', 'node', 'member', 'support']) ok(kinds.includes(c), c + ' is said: ' + kinds);
  ok(r.frame.notes.find((n) => n.key === 'frame.note.own-supports').n === 2, 'only the supports that hold are counted');
  near(r.sol.results['case:D'].applied[2], -6000, 1e-6, 'what lies on the member is applied');
  ok(!codes(run([beam], { ...one([{ type: 'point', member: 'v', dir: 'Z', P: -1000, a: 6000 }]), supports: sup })).length, 'a load at the very end is on it');
});

await part('each member its own steel', () => {
  const beam = (material) => run([mem('v', 'beam', 'W12X26', [0, 0, 0], [4000, 0, 0], { material })], { ...one([{ type: 'udl', member: 'v', dir: 'Z', w: -60 }]), supports: [hold(0, PIN), hold(4000, ROLL)] });
  const a = check(beam('A992')), b = check(beam('A36')), c = check(beam('Special 9'));
  ok(a.members[0].grade === 'A992' && b.members[0].grade === 'A36' && b.max > a.max, `A36 has less than A992: ${b.max.toFixed(3)} ${a.max.toFixed(3)}`);
  ok(c.members[0].status === 'not-checked' && c.members[0].util === null, 'a material with no values here is not checked');
  const col = mem('col', 'column', 'W8X31', [0, 0, 0], [0, 0, 6000]), con = mem('c', 'column', 'W14X90', [0, 8000, 0], [0, 8000, 3000]);
  const mix = [[col, con], [con, col]].map((l) => check(run(l, { ...one([{ type: 'node', at: [0, 0, 6000], F: [0, 0, -7e5, 0, 0, 0] }]), concrete: { forms: { W14X90: { kind: 'rect', b: 300, h: 300 } }, mat: { fc: 28 } } })).members);
  const st = mix.map((m) => m.find((x) => x.id === 'col').util); near(st[0], st[1], 1e-9, 'the order of the members does not change the steel'); ok(st[1] > 1, 'over: ' + st[1]);
  ok(mix.every((m) => m.find((x) => x.id === 'c').status === 'not-checked'), 'a concrete member is not checked as steel');
});

await part('welds on both faces', async () => {
  const W = await load('frame/frame-weld.js'), MB = await load('frame/frame-members.js');
  const r = run([mem('b', 'beam', 'W12X26', [0, 0, 0], [2000, 0, 0])], { ...one([{ type: 'udl', member: 'b', dir: 'Z', w: -270 }]), supports: [hold(0, FIX), hold(2000, FIX)] });
  const g = MB.jointWelds(r.frame.model, {}), sh = r.frame.model.sections[0].shape, q = 500, web = g[0].segments.filter((s) => s.t === sh.tw);
  ok(web.length === 2 && g[0].segments.every((s) => s.pair), 'both faces of the web and the flanges carry a fillet');
  const c = W.segmentChecks(web[0], { qx: 0, qy: 0, qz: q }, W.cleanWeldSettings(US), { fu: 450 }).find((x) => x.id === 'base-shear');
  near(c.ratio, 2 * q / (0.75 * 0.6 * 450 * sh.tw), 1e-9, 'the two of them share its thickness');
});

await part('earthquake either way', () => {
  const cs = [{ id: 'D', name: 'D', kind: 'dead' }, { id: 'E', name: 'E', kind: 'seismic' }];
  for (const code of FC.CODES) { const f = FC.generateCombos(code, cs).combos.flatMap((c) => c.factors.filter((x) => x.case === 'E').map((x) => x.f)); ok(f.filter((x) => x === 1).length > 0 && f.filter((x) => x === 1).length === f.filter((x) => x === -1).length, code + ': ' + f); }
});

await part('ends that touch nothing', () => {
  const r = run([mem('c', 'column', 'W14X90', [0, 0, 0], [0, 0, 3000]), mem('b', 'beam', 'W12X26', [0, 0, 3000], [2800, 0, 3000]), mem('c2', 'column', 'W14X90', [3000, 0, 0], [3000, 0, 3000])], one([]), { connections: [{ id: 'j', type: 'endplate', beam: 'b', end: 'end', column: 'c2', params: {} }] });
  ok(r.frame.warnings.some((w) => w.code === 'loose-end' && w.id === 'b'), 'a connected end short of its column is said: ' + codes(r));
  ok(codes(run([mem('v', 'beam', 'W12X26', [0, 0, 0], [2000, 0, 0])], { ...one([]), supports: [hold(0, FIX)] })).join() === 'free-end', 'a cantilever is called one');
});

await part('SDS of the seismic block, and the looked-up spectrum', async () => {
  const seismic = { concrete: { seismic: { SDS: 1 } }, cases: [{ id: 'D', name: 'D', kind: 'dead', selfWeight: 1, loads: [] }, { id: 'EX', name: 'EX', kind: 'seismic', selfWeight: 0, loads: [] }] };
  const p = await panelOf(an(seismic), []); p.press('Make ASCE 7 combinations');
  ok(p.A.combos.some((c) => c.factors.some((f) => f.case === 'D' && Math.abs(f.f - 1.4) < 1e-9) && c.factors.some((f) => f.case === 'EX')), 'no site values: 1.2 D + 0.2 SDS D with the block’s SDS');
  const s = await panelOf(an({ loads: { site: { Ss: 1, S1: 0.3, siteClass: 'C', mp: { periods: [0, 0.2, 1], ordinates: [0.4, 1, 0.3] } } } }), []);
  s.type('rho', '1.3'); ok(s.A.loads.site.mp, 'ρ does not touch it'); s.type('Ss', '0.5');
  ok(s.A.loads.site.Ss === 0.5 && s.A.loads.site.mp === null && /USGS/.test(s.out.join(' ')), 'a new Ss drops the spectrum of the old one, and it is said');
});

await part('what breaks first, second order', async () => {
  const BF = await load('frame/frame-breakit.js'), B = await load('study/breakit.js');
  const r = run([mem('c', 'column', 'W8X31', [0, 0, 0], [0, 0, 5000])], one([{ type: 'node', at: [0, 0, 5000], F: [8000, 0, -3e5, 0, 0, 0] }]));
  const so = FD.checkFrame(r.frame.model, FS.solveFrame(r.frame.model, { secondOrder: true }), US);
  const b = await BF.breakFrame(r.frame.model, US, { B, secondOrder: true }), first = await BF.breakFrame(r.frame.model, US, { B });
  near(b.combo.util, so.max, 1e-9, 'with P-Delta it finds what the checks say'); ok(b.combo.util > first.combo.util * 1.05 && b.reserve.factor < first.reserve.factor, 'and less in reserve');
  ok(FD.designTables(so, t)[0].rows.some((x) => /^Second order/.test(x[1])), 'the report says second order');
});

await part('wind by the height above the ground', async () => {
  const W = await load('frame/wind-asce7.js');
  const T = [0, -10000, 10000].map((base) => W.windStories({ V: 50, exposure: 'C', floors: [4000, 8000, 12000].map((z, i) => ({ id: i, z: base + z })), base, B: 10000, L: 10000 }).total);
  near(T[1], T[0], 1e-6, 'a model drawn 10 m lower'); near(T[2], T[0], 1e-6, 'or higher has the same wind');
});

await part('kzy of a class 3 member that cannot twist', async () => {
  const EN = await load('frame/frame-design-en.js');
  const k = (cls) => { const q = EN.interaction({ NEd: 5e5, My: 5e7, Mz: 0 }, { NRk: 1.7e6, MyRk: 2e8, MzRk: 5e7 }, { chiY: 0.9, chiZ: 0.6, lamY: 0.5, lamZ: 1 }, { chiLT: 1 }, { y: 0.95, z: 0.95, LT: 0.95 }, cls, { gammaM0: 1, gammaM1: 1 }, true); return q.kzy / q.kyy; };
  near(k(3), 0.8, 1e-9, 'EN 1993-1-1 Table B.1, class 3'); near(k(2), 0.6, 1e-9, 'class 2');
});

await part('the moment under a point load', () => {
  const r = run([mem('v', 'beam', 'W12X26', [0, 0, 0], [6000, 0, 0])], { ...one([{ type: 'point', member: 'v', dir: 'Z', P: -1e5, a: 225 }]), supports: [hold(0, PIN), hold(6000, ROLL)] });
  const e = FS.memberExtremes(r.sol.prep, r.sol.results['case:D'], 0);
  near(e.My.max, 1e5 * 225 * 5775 / 6000, 1, 'the peak is under the load'); near(e.Vz.abs, 1e5 * 5775 / 6000, 1, 'and the shear is the larger side’s');
});

await part('pushover file and period note', () => {
  ok(!/process\.env|&& false/.test(fs.readFileSync(path.join(APP, 'fem/frame-push.js'), 'utf8')), 'no debug line or dead condition is left');
  ok(!/upper bound of the true fundamental/.test(fs.readFileSync(path.join(APP, 'frame/frame-concrete.js'), 'utf8')), 'Rayleigh’s period is not called an upper bound');
});

await part('shear of a rectangular tube', async () => {
  const H = await load('frame/frame-design-hollow.js'), h = 200, t = 10, A = 7600;
  const p = H.props({ kind: 'RHS', h, b: h, t, ro: 2 * t }, { A, Iy: 4.5e7, Iz: 4.5e7, J: 7e7 }), v = H.AISC.shear(p, 345, 200000);
  near(v.z.phiVn, 0.9 * 0.6 * 345 * 2 * (h - 3 * t) * t, 1, 'AISC 360 G4: Aw = 2 h t with the clear height'); near(v.y.phiVn, v.z.phiVn, 1, 'the same across');
});

await part('a vertical ground motion', async () => {
  const { DYN } = await load('fem/frame-dyn.js');
  const r = run([mem('c1', 'column', 'W12X26', [0, 0, 0], [0, 0, 3000]), mem('c2', 'column', 'W12X26', [6000, 0, 0], [6000, 0, 3000]), mem('b1', 'beam', 'W14X90', [0, 0, 3000], [3000, 0, 3000]), mem('b2', 'beam', 'W14X90', [3000, 0, 3000], [6000, 0, 3000])], one([]));
  const f = r.frame.model, k = f.nodes.findIndex((n) => Math.abs(n.x - 3000) < 1), m = DYN.modal(f, { n: 8, masses: [{ node: k, m: [5, 5, 5] }] });
  const go = (method) => DYN.timeHistory(m, f, { record: DYN.syntheticMotion('sine', { amp: 3, f: 5, cycles: 5 }), unit: 'ms2', dir: 'Z', method, damping: { kind: 'modal', xi: 0.05 }, nModes: 8 }).series.roof.peak.value;
  const a = go('modal'), b = go('direct');
  ok(a > 0.01, 'the top moves up and down: ' + a); near(b, a, 0.15 * a, 'the same by direct integration');
});

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
