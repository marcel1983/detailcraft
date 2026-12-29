#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-audit2-rc-design.mjs — concrete reinforcement: bars where they are drawn, lengths and checks by ACI 318-19 (and EN 1992-1-1), the
 * frame's concrete design, corbels, footings, mesh, congestion, the shop sheets and the help. DOM-free, invented models only; the figures are hand worked.
 *   node bin/test-detailcraft-audit2-rc-design.mjs [--build dev]
 */
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const bi = process.argv.indexOf('--build');
const APP = path.join(ROOT, 'public_html/assets/apps/detailcraft', bi >= 0 ? process.argv[bi + 1] : 'dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
const { init, t } = await load('i18n.js');
init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const RD = await load('rc-detail.js'), R = await load('rebar.js'), A = await load('rc/anchorage.js'), M = await load('rc/mesh.js');
const CB = await load('corbel.js'), CG = await load('congestion.js'), UI = await load('rc-ui.js');
const FM = await load('frame/frame-model.js'), FS = await load('frame/frame-solve.js'), DS = await load('frame/rc-design.js'), AC = await load('frame/rc-aci318.js'), RS = await load('frame/rc-section.js'), SD = await load('frame/slab-design.js'), PM = await load('frame/plate-mesh.js');
let pass = 0, fail = 0;
const ok = (c, m, x) => { if (c) pass++; else { fail++; console.log('FAIL ' + m + (x === undefined ? '' : ' — ' + JSON.stringify(x))); } };
const near = (a, b, tol, m) => ok(Math.abs(a - b) <= tol, `${m}: ${a} vs ${b} (tol ${tol})`);
/** Each block on its own: one that throws is one failure, the others still run. */
const part = (name, fn) => { try { fn(); } catch (e) { fail++; console.log('FAIL ' + name + ' threw: ' + (e.stack || e).split('\n').slice(0, 2).join(' ')); } };
const bar = (n) => R.BARS.get(n);
const run = (els, settings = {}, footings = [], loose = []) => RD.rcBuild({ rc: RD.cleanRc({ settings, elements: els.map((e, i) => ({ id: 'r' + i, ...e })), loose }), footings });
const one = (...a) => run(...a).items[0];
const get = (it, code) => it.checks.filter((c) => c.code === code);
const group = (it, role) => it.res.groups.filter((g) => g.role.startsWith(role));
const lapOf = (it, role) => it.res.laps.find((l) => l.role === role);
const footing = (o = {}) => { const F = structuredClone(R.FOOTING_DEFAULTS); return R.cleanFooting({ ...F, ...o, mat: { ...F.mat, ...o.mat }, starters: { ...F.starters, ...o.starters } }).footing; };

part('slenderness', () => {
  const M1 = 1e8, o = { Pu: 1e6, dim: 400, Ig: 400 ** 4 / 12, rc: { fc: 28, k: 1, betaDns: 0.6 } };
  const single = DS.magnifyNonSway({ ...o, Ms: [M1, M1, M1], L: 3600 }), dbl = DS.magnifyNonSway({ ...o, Ms: [M1, 0, -M1], L: 4200 });
  ok(single.slender && Math.abs(single.limit - 22) < 1e-9, 'kℓu/r = 30 in single curvature is slender: the limit is 34 − 12 = 22 (6.2.5.1(b))', single);
  ok(!dbl.slender, 'kℓu/r = 35 in double curvature is not (40)', dbl);
});

const Ec = 4700 * Math.sqrt(28);
const frame = (nodes, supports, loads, b, h) => FM.cleanFrame({ format: FM.FORMAT, version: FM.VERSION, nodes, materials: [{ id: 'c', E: Ec, G: Ec / 2.4, rho: 0 }], sections: [{ id: 'C', name: 'c', A: b * h, Iy: b * h ** 3 / 12, Iz: h * b ** 3 / 12, J: 3e9 }], members: [{ id: 'm', i: 'a', j: 'b', section: 'C', material: 'c' }], supports, cases: [{ id: 'D', kind: 'dead', loads }], combos: [{ id: 'U', name: 'U', factors: [{ case: 'D', f: 1 }], limit: 'strength' }] }).model;
const ties = { Av: 157, s: 150 };

part('a beam that is pulled', () => {
  const b = 300, h = 500, bars = RS.rectBars({ b, h, top: { n: 2, A: 314, cover: 50 }, bottom: { n: 3, A: 314, cover: 50 } });
  const at = (N) => { const m = frame([{ id: 'a', x: 0, y: 0, z: 3000 }, { id: 'b', x: 5000, y: 0, z: 3000 }], [{ node: 'a', fix: [1, 1, 1, 1, 0, 0] }, { node: 'b', fix: [0, 1, 1, 0, 0, 0] }], [{ type: 'udl', member: 'm', dir: 'Z', w: -10 }, { type: 'node', node: 'b', F: [N, 0, 0, 0, 0, 0] }], b, h);
    return DS.checkRcFrame(m, FS.solveFrame(m), { code: 'aci318', fc: 28, fy: 420, fyt: 420, sections: { C: { b, h, bars, ties } } }).members[0]; };
  const r = at(1000e3), pull = 1000e3 / (0.9 * 420 * 5 * 314);   // 1.685 of what the bars carry with no moment at all
  ok(r.status === 'fail' && r.util >= pull - 1e-6, '1000 kN on 5 bars of 314 mm² fails', r.util);
  const z = at(0);
  ok(z.status === 'ok' && !z.sets[0].checks.some((c) => c.id === 'rc-pm'), 'with no pull the beam is as it was', z.util);
});

part('the moment with second-order effects', () => {
  const b = 400, bars = RS.perimeterBars({ b, h: b, cover: 60, ny: 3, nz: 3, A: 510 });
  const m = frame([{ id: 'a', x: 0, y: 0, z: 0 }, { id: 'b', x: 0, y: 0, z: 6000 }], [{ node: 'a', fix: [1, 1, 1, 1, 1, 1] }], [{ type: 'node', node: 'b', F: [0, 0, -1.8e6, 0, 60e6, 0] }], b, b);
  const r = DS.checkRcFrame(m, FS.solveFrame(m), { code: 'aci318', fc: 28, fy: 420, fyt: 420, sway: false, k: 1, sections: { C: { b, h: b, bars, ties } } }).members[0];
  const c = r.sets[0].checks.find((x) => x.id === 'rc-second-order');
  ok(r.status === 'fail' && c && c.demand > 2.9 && c.capacity === 1.4 && /6\.2\.5\.3/.test(c.clause), 'a moment that grows 2.9 times fails 1.4 (6.2.5.3)', c);
  ok(t('frame.rc.check.rc-second-order') !== 'frame.rc.check.rc-second-order', 'the check has its words');
});

part('strain', () => {
  // d 540, b 300, f'c 28: a = 3000 · 420 / 7140 = 176.5, c = 207.6, εt = 0.0048; 2000 mm²: 0.0087
  const at = (As) => AC.beamFlexure({ b: 300, h: 600, layers: [{ d: 540, As }], fc: 28, fy: 420 });
  ok(at(3000).ductile === false && at(2000).ductile === true, 'εt 0.0048 is under εty + 0.003 = 0.0051 (9.3.3.1)', [at(3000).epsT, at(2000).epsT]);
});

part('slab from the plates', () => {
  const a = 4000, json = { format: FM.FORMAT, version: FM.VERSION, name: 's', nodes: [], materials: [{ id: 'c', E: Ec, G: Ec / 2.4, rho: 0 }], sections: [], members: [], supports: [], cases: [], combos: [] };
  PM.slabPlates(json, { id: 's', outline: [[0, 0], [a, 0], [a, a], [0, a]], z: 0, t: 200, material: 'c', size: 500 });
  json.supports = json.nodes.filter((p) => p.y < 1).map((p) => ({ node: p.id, fix: [1, 1, 1, 1, 1, 1] }));
  json.cases = [{ id: 'q', name: 'q', kind: 'live', loads: json.plates.map((p) => ({ type: 'area', plate: p.id, dir: 'Z', p: -0.012 })) }];
  json.combos = [{ id: 'U', name: 'U', factors: [{ case: 'q', f: 1 }], limit: 'strength' }];
  const { model } = FM.cleanFrame(json), sol = FS.solveFrame(model), b = (d, s) => ({ d, s });
  const go = (s) => SD.slabDesign(model, sol, s);
  const x = go({ h: 200, cover: 25, fc: 28, fy: 420, bottomX: b(10, 200), bottomY: b(10, 200), topX: b(25, 200), topY: b(16, 100) }).max;
  near(x.ty.d, 200 - 25 - 25 - 8, 1e-9, 'the top y bars lie inside the top x bars (25), not the bottom ones (10)');
  const y = go({ h: 200, cover: 25, fc: 28, fy: 550, bottomX: b(12, 200), bottomY: b(12, 200), topX: b(12, 200), topY: b(16, 100) }).max;
  near(y.bx.min, 360, 1e-9, 'minimum steel 0.0018 for fy 550 too (7.6.1.1, 24.4.3.2)');
  // 25 mm at 100 in a 150 slab: far too much steel
  const over = go({ h: 150, cover: 20, fc: 21, fy: 420, bottomX: b(10, 150), bottomY: b(10, 150), topX: b(10, 150), topY: b(25, 100) }), row = over.max.ty;
  const f = AC.beamFlexure({ b: 1000, h: 150, layers: [{ d: 107.5, As: Math.PI * 625 / 4 * 10 }], fc: 21, fy: 420 });
  ok(row.ratio >= row.Mu * 1e6 / f.phiMn - 1e-9 && row.ratio > 1, 'an over-reinforced slab is judged by its real φMn', row.ratio);
  const p = SD.slabProblems(over, { t }).find((q) => q.code === 'concrete.slab-over');
  ok(p && /7\.3\.3\.1/.test(p.clause) && p.text !== 'frame.slab.prob.over', 'and says that it has too many bars (7.3.3.1)', p?.text);
});

part('bars high in the pour', () => {
  const mat = { u: { bar: 'H12', s: 200 }, v: { bar: 'H12', s: 200 } };
  const slab = (t) => lapOf(one([{ kind: 'slab', x: 0, y: 0, z: 0, L: 20000, B: 4000, t, bot: mat, top: { on: true, ...mat } }], { code: 'ec2', fc: 30, fy: 500 }), 'top-u');
  ok(slab(300).terms['η1'] === 0.7 && slab(250).terms['η1'] === 1, 'EN 1992-1-1: poor bond over 250 mm, a 300 slab included', [slab(300).terms, slab(250).terms]);
});

part('laps side by side', () => {
  const u = { bar: '#6', s: 60 }, v = { bar: '#4', s: 200 };
  const slab = one([{ kind: 'slab', x: 0, y: 0, z: 0, L: 20000, B: 4000, t: 200, bot: { u, v }, top: { on: false } }]);
  ok(get(slab, 'clear').every((c) => c.status === 'ok') && get(slab, 'clear-lap').some((c) => c.status === 'fail'), 'a slab whose laps side by side leave too little says so (25.5.1.2)', slab.checks.map((c) => c.code + ' ' + c.status));
  const g = group(slab, 'bot-u').flatMap((q) => q.polys), edge = Math.max(...g.flat().map((p) => Math.abs(p[1])));
  ok(edge <= 2000 - 20 - 19.05 / 2 + 0.1, 'and no lapped bar goes into the cover at the edge', edge);
});

part('starter hooks', () => {
  const f = footing({ L: 3000, B: 900, starters: { on: true, bar: '#8', nx: 1, ny: 2, sx: 250, sy: 500, projection: 600, hook: true } });
  const over = 250 + R.hookLeg(bar('#8')) - bar('#8').db / 2 - 450;
  const p = R.footingProblems(f).map((x) => x.text);
  ok(over > 0 && p.some((x) => /past the side/.test(x) && x.includes(String(Math.round(over * 10) / 10))), 'a hook that leaves the short side is told, with how much', p);
  ok(!R.footingProblems(footing()).some((x) => /hook/i.test(x.text)), 'the footing the app starts with is clean');
  // depth: H 410, cover 75: 260 for the lower bars, 260 − 15.9 = 244.1 for the upper; a #5 hook needs 254
  const q = R.footingProblems(footing({ H: 410 })).map((x) => x.text);
  ok(q.length === 1 && /244\.1/.test(q[0]), 'the upper mat bars have one bar less of depth for their hooks', q);
});

const textsOf = (x, out = []) => { if (typeof x === 'string') out.push(x); else if (Array.isArray(x)) x.forEach((y) => textsOf(y, out)); else if (x && typeof x === 'object') Object.values(x).forEach((y) => textsOf(y, out)); return out; };
part('corbel', () => {
  const c = (o) => CB.checkCorbel(CB.cleanCorbel({ ...CB.CORBEL_DEFAULTS, bw: 400, h: 500, h1: 300, av: 100, Vu: 500, Nuc: 100, fc: 35, ...o })), s = (r) => r.checks.find((x) => x.id === 'shear-max');
  ok(s(c({ surface: 'hardened' })).status === 'ok' && s(c({ surface: 'hardened', Vu: 1500, Nuc: 300 })).status === 'fail', 'the greatest shear is checked against hardened, roughened concrete too (16.5.2.4)');
  ok(s(c({ lambda: 0.75 })).status === 'note', 'lightweight concrete still says that it is not');
});

part('congestion on a large footing', () => {
  // #8 (25.4) at 50 leaves less than the 25.4 it needs; on the 8 m footing the cells are 50 wide too and all stand on bars
  for (const L of [2000, 8000, 12000]) {
    const f = footing({ L, B: L, H: 1500, mat: { barX: '#8', barY: '#8', sX: 50, sY: 50 } }), m = CG.congestion(f);
    const n = Math.ceil((L - 150 - 25.4) / 50) + 1, gap = (L - 150 - 25.4) / (n - 1) - 25.4;
    ok(Math.abs(m.worst.opening - gap) < 0.1 && CG.congestionProblems(m, { label: 'F', id: 'f', t, footing: f }).length === 1, L + ': the tight mat is found and told', [m.worst.opening, gap]);
  }
  ok(CG.congestionProblems(CG.congestion(footing()), { label: 'F', id: 'f', t, footing: footing() }).length === 0, 'the footing the app starts with has no problem');
});

part('minimum steel', () => {
  // #4 at 400 at most in 200 mm: about 0.16 % for every fy, against 0.18 %
  const at = (fy) => one([{ kind: 'slab', x: 0, y: 0, z: 0, L: 4000, B: 4000, t: 200, bot: { u: { bar: '#4', s: 400 }, v: { bar: '#4', s: 400 } }, top: { on: false } }], { fy }).checks.filter((c) => c.code === 'rho-min');
  for (const fy of [300, 420, 550]) ok(at(fy).length && at(fy).every((c) => c.status === 'fail' && Math.abs(c.req.value - 0.18) < 1e-9), 'fy ' + fy + ': 0.0018 Ag (24.4.3.2)', at(fy).map((c) => c.req.value));
  ok(/0\.1[67] ?%.*0\.18 ?%/.test(RD.checkText(at(420)[0])), 'the words show the two figures apart', RD.checkText(at(420)[0]));
});

part('mesh round an opening', () => {
  const at = (open) => run([{ kind: 'slab', x: 0, y: 0, z: 0, L: 4840, B: 2440, t: 200, top: { on: false }, open, mesh: { bottom: { type: { ...M.SHEET_EXAMPLE }, ...M.MESH_EXAMPLE } } }]).mesh;
  const whole = at([]), r = at([{ x: 0, y: 0, w: 600, h: 600 }]), p = r.laids[0].pieces;
  ok(r.totals.count === 1 && Math.abs(r.totals.areaBought / 1e6 - 11.52) < 1e-6, 'an opening inside a sheet takes one sheet', r.totals);
  ok(r.totals.weight < whole.totals.weight && p[0].cuts?.length === 1, 'with the hole cut out of it', [r.totals.weight, whole.totals.weight]);
  // 7 m wide: the opening runs right across the second row's sheet (2170 to 4570 from the edge) and into its neighbors
  const wide = run([{ kind: 'slab', x: 0, y: 0, z: 0, L: 4840, B: 7000, t: 200, top: { on: false }, open: [{ x: 0, y: -100, w: 600, h: 2600 }], mesh: { bottom: { type: { ...M.SHEET_EXAMPLE }, ...M.MESH_EXAMPLE } } }]).mesh.laids[0].pieces;
  ok(wide.length === 5 && wide.filter((x) => x.cuts).length === 2, 'one right across a sheet leaves two pieces of it, its neighbors are cut out round it', wide.map((x) => [x.length, x.width, x.cuts?.length || 0]));
});

part('trimmers', () => {
  const at = (y) => one([{ kind: 'slab', x: 0, y: 0, z: 0, L: 4000, B: 4000, t: 200, open: [{ x: 0, y, w: 600, h: 600 }], top: { on: false } }]);
  const it = at(-1620), bad = get(it, 'trim-short');
  ok(bad.length >= 1 && bad.every((c) => c.status === 'fail'), 'an opening near the edge: missing or short trimmers are told', it.checks.map((c) => c.code));
  ok(!get(at(0), 'trim-short').length && get(at(0), 'trim').length === 2, 'one in the middle has them all');
  const pos = group(it, 'trim-u').flatMap((g) => g.polys).map((p) => p[0][1] - 15.875 / 2);
  ok(pos.every((y) => y >= -2000 + 20 - 0.1), 'and none is drawn in the cover', pos);
});

part('end zones', () => {
  const it = one([{ kind: 'column', x: 0, y: 0, z0: 0, z1: 3600, w: 400, d: 400, ties: { bar: '#3', hook: 135, s: 300, ends: { len: 600, s: 175 }, first: 50 } }]), st = it.res.info.stations;
  const at = st.findIndex((x, i) => i && x - st[i - 1] > 176);
  ok(st[at - 1] - st[0] >= 600 - 1e-6, 'the closer ties cover the whole zone of 600', st);
  const b = one([{ kind: 'beam', a: [0, 0, 0], b: [8000, 0, 0], stir: { bar: '#3', s: 200, rule: { k: 'nAt', n: 5 }, ends: { len: 1200, s: 125 }, first: 50 } }]).res.info.stations;
  ok(b.filter((x, i) => i && Math.abs(x - b[i - 1] - 200) < 1e-6).length === 4, 'five at 200 in the middle are five', b);
  const short = one([{ kind: 'beam', a: [0, 0, 0], b: [2000, 0, 0], stir: { bar: '#3', s: 250, ends: { len: 1200, s: 130 }, first: 50 } }]).res.info.stations;
  ok(short.every((x, i) => !i || (x - short[i - 1] > 50 && x - short[i - 1] <= 130 + 1e-6)), 'zones that meet are one run at the closer spacing', short);
});

part("a wall's end U-bars", () => {
  const it = one([{ kind: 'wall', a: [0, 0], b: [4000, 0], z0: 0, z1: 3000, t: 250, u: { bar: '#4', s: 150 }, v: { bar: '#5', s: 400 } }]);
  const n = group(it, 'f1-h').reduce((s, g) => s + g.count, 0), u = group(it, 'edge').reduce((s, g) => s + g.count, 0);
  ok(n > 0 && u === 2 * n, 'one at each end of every horizontal bar', [n, u]);
});

part('compression lap over fy 550', () => {
  const o = { fc: 28, fy: 690, cover: 50, clear: 100, confined: true }, b = bar('#8');
  near(A.lap(b, { ...o, compression: true }).value, A.lap(b, o).value, 1e-6, 'fy 690: not less than the tension lap (25.5.5.1(c))');
  near(A.lap(b, { ...o, fy: 550, compression: true }).value, (0.13 * 550 - 24) * 25.4, 0.1, 'fy 550 as before');
});

part('the sheets of one element', () => {
  const r = run([{ kind: 'column', x: 0, y: 0, z0: 0, z1: 3600 }, { kind: 'column', x: 6000, y: 0, z0: 0, z1: 3600 }]);
  const seen = r.schedule.rows.find((x) => x.shape === 'S');
  const schedule = { rows: r.schedule.rows, rcRows: r.schedule.rows, byElement: r.schedule.byElement };
  const ui = UI.mountRc({ getModel: () => ({ version: 1, state: { name: 'test', rc: null, grids: { x: [], y: [] }, levels: [] } }), rb: () => r, schedule: () => schedule, paper: () => 'A3', barLabel: (x) => x, shapeCode: (x) => x, scheduleDims: (s, d) => d });
  const rowTexts = (list) => textsOf(list[list.length - 1]);
  const all = rowTexts(ui.sheets()), mine = rowTexts(ui.sheets(r.items[0].el.id));
  ok(seen.count === 16 && all.includes('16') && mine.includes('8') && !mine.includes('16'), 'the bending sheet of one column counts that column: 8 bars, not the 16 of both');
});

part('help', () => {
  const h = (f) => fs.readFileSync(path.join(APP, 'help', f + '.md'), 'utf8');
  if (!fs.existsSync(path.join(APP, 'help', 'corbels.md'))) return;
  ok(!/Wind loads are not built/.test(h('concrete-and-seismic')) && /not tension-controlled|tension-controlled \(ACI 318-19 7\.3\.3\.1\)/.test(h('concrete-and-seismic')), 'wind loads exist, and the slab rule is told');
  ok(!/or staggered: all bars lap at one section/.test(h('concrete-column-reinforcement')), 'staggered laps exist');
  ok(/BS 4449/.test(h('footings-and-rebar')), 'footings take metric bars');
});

console.log(pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
