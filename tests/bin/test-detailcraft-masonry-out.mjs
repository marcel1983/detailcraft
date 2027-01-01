#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-masonry-out.mjs — walls of block and brick (mas/) in what the app gives out: the body and its course lines, the faint lines on plans, CAD layers, a part of the job, the clash check, the IFC file and back; and that nothing else changes for them. Invented examples only.
 *   node bin/test-detailcraft-masonry-out.mjs [--build dev]
 */
import path from 'node:path';
import fs from 'node:fs';
import { register } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), arg = (k) => { const i = process.argv.indexOf(k); return i < 0 ? null : process.argv[i + 1]; };
const APP = process.env.DETAILCRAFT_APP || path.join(ROOT, 'public_html/assets/apps/detailcraft', arg('--build') || 'dev'), load = (f) => import(pathToFileURL(path.join(APP, f)).href), I = await load('i18n.js');
I.init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
process.env.HISTORY_VERIFY = '1';
let pass = 0, fail = 0;
const say = (v) => String(typeof v === 'string' ? v : JSON.stringify(v)).slice(0, 600), ok = (c, m, x = '') => { if (c) pass++; else { fail++; console.log('FAIL ' + m + (x === '' ? '' : ' — ' + say(x))); } };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m, say(a) + ' vs ' + say(b)), near = (a, b, m, tol = 1e-6) => ok(Math.abs(a - b) <= tol, m, `${a} vs ${b}`);
const part = async (name, fn) => { try { await fn(); } catch (e) { ok(false, name + ': ' + String(e.stack).split('\n').slice(0, 4).join(' | ')); } };
const copy = (x) => JSON.parse(JSON.stringify(x)), plain = (x) => JSON.stringify(x, (k, v) => (v instanceof Map ? [...v] : v instanceof Set ? [...v] : v));
const Md = await load('model.js'), Bu = await load('build.js'), Mk = await load('marks.js'), Rd = await load('rc-detail.js'), Bo = await load('mas/mas-body.js'), Li = await load('mas/mas-list.js'), D = await load('drawings.js'), Sh = await load('shop.js'), Ru = await load('clash-rules.js'), { runNow } = await load('clash-run.js'), { writeIfc } = await load('ifc.js'), { importIfc } = await load('ifc-import.js'), Rb = await load('rebar.js'), { sampleModel } = await load('sample.js'), WI = await load('ifc/api.js');
const P = { l: 390, h: 190, t: 120 }, WALL = (o = {}) => ({ a: [0, 0], b: [5990, 0], z0: 0, z1: 2400, piece: P, joint: 10, head: 10, bond: 'running', start: 'a', ...o }), WINDOW = { kind: 'window', at: 1990, sill: 800, w: 1210, h: 1200 };
const full = (state) => { const built = Bu.build(state); built.rc = Rd.rcBuild(state); const marks = Mk.markParts(built); marks.footingMark = Mk.markFootings(state.footings); return { state, built, marks }; };
const add = (m, ...l) => { let ids; m.change('w', (tx) => { ids = l.map((x) => tx.addMasonry(x)); }); return ids; };
const bare = ({ id, phase, no, ...w }) => w;
const m = sampleModel(), A = full(copy(m.state)), ids = add(m, WALL({ a: [500, 700], b: [6490, 700], open: [WINDOW] }), WALL({ a: [500, 2000], b: [3275, 2000], piece: { l: 240, h: 60, t: 120 }, bond: 'stack' })), B = full(m.state);

await part('the body', () => {
  const w = { id: 'i1', ...WALL({ open: [WINDOW] }) }, { mesh: { pos, idx }, edges, lines } = Bo.piecesOf(w), at = (i) => pos.slice(3 * i, 3 * i + 3), e = new Map(); let v = 0;
  for (let i = 0; i < idx.length; i += 3) { const [a, b, c] = [0, 1, 2].map((k) => at(idx[i + k])); v += a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0]); for (let k = 0; k < 3; k++) { const q = idx[i + k] + '>' + idx[i + (k + 1) % 3]; e.set(q, (e.get(q) || 0) + 1); } }
  ok([...e].every(([k, n]) => n === 1 && e.get(k.split('>').reverse().join('>')) === 1), 'closed'); near(v / 6e9, 12.924 * 0.12, 'net area by its thickness [m3]', 1e-6);
  // the tops of courses 1 to 11: those of 5 to 9 (1000 to 1800) cross the window, 800 to 2000; those at the sill and the head go on over it
  eq(lines.length, 2 * (6 + 5 * 2), 'its course lines'); ok(lines.flat().every((p) => Math.abs(Math.abs(p[1]) - 60) < 1e-6 && p[2] % 200 === 0), 'on both faces, at the top of a course', lines[0]); ok(edges.length > 12, 'and its edges');
  eq(Bo.piecesOf({ id: 'i2', ...WALL({ z1: 3000 }) }).lines.length, 28, '15 courses: 14 on each face, for the top of the last is an edge');
  const up = Bo.piecesOf({ id: 'i3', ...WALL({ a: [100, 200], b: [100, 3200], z0: 5000, z1: 5400 }) }).lines; eq(up.map((l) => l.map((p) => p.map(Math.round))).sort(), [[[160, 200, 5200], [160, 3200, 5200]], [[40, 200, 5200], [40, 3200, 5200]]], 'along another axis and from its base');
});

await part('the view', async () => {
  const VENDOR = pathToFileURL(path.join(ROOT, 'public_html/assets/vendor')).href; register('data:text/javascript,' + encodeURIComponent(`export async function resolve(s, c, n) { return s === 'three' ? { url: '${VENDOR}/three/current/three.module.js', format: 'module', shortCircuit: true } : s.startsWith('three/addons/') ? { url: 'data:text/javascript,export class OrbitControls {}', format: 'module', shortCircuit: true } : n(s, c); }`));
  const THREE = await import('three'), { View3D } = await load('view3d.js'), V = View3D.prototype, walls = [{ id: 'i1', phase: 1, ...WALL({ open: [WINDOW] }) }, { id: 'i2', phase: 2, ...WALL({ a: [0, 3000], b: [5990, 3000], z1: 3000 }) }];
  const show = (list, off = null) => { const v = { off, root: new THREE.Group(), box: new THREE.Box3(), mats: { masonry: 'body', masonryEdge: 'edge', masonryLine: 'line' } }, picks = []; V.addMasonry.call(v, list, (ph) => ph !== 9, (mesh, ref, mat) => picks.push([ref, mat])); return { picks, lines: v.root.children.map((o) => [o.material, o.geometry.attributes.position.count / 2]), box: v.box }; };
  const a = show(walls); eq(a.picks, [[{ kind: 'masonry', id: 'i1' }, 'masonry'], [{ kind: 'masonry', id: 'i2' }, 'masonry']], 'a body for each, to be picked'); eq([a.lines.length, a.lines.find((l) => l[0] === 'line')?.[1]], [2, 60], 'the edges of all in one set of lines, and the courses in another: 32 and 28'); eq(a.box.max.toArray(), [5990, 3060, 3000], 'they count for what fills the view');
  eq(show(walls, (k) => k === 'masonry:i1').picks.map((q) => q[0].id), ['i2'], 'a hidden one is not there'); eq(show([{ ...walls[0], phase: 9 }]).lines, [], 'nor one of a hidden phase');
  const many = Array.from({ length: 400 }, (_, i) => ({ ...walls[1], id: 'i' + (i + 1), piece: { l: 240, h: 60, t: 120 } })); eq(show(many).lines.map((l) => l[0]), ['edge'], 'over 20,000 lines of courses: none');
  const key = (state, more = {}) => V.staticKey.call({ hiddenPhases: new Set(), off: null, ...more }, { footings: [], ...state }, { footings: [] }); eq(new Set([key({}), key({ masonry: walls }), key({ masonry: walls.slice(1) }), key({ masonry: walls }, { off: (k) => k === 'masonry:i1' })]).size, 4, 'a change of one, or hiding it, makes the scene again'); eq(key({ masonry: walls }, { genericOn: false }), key({ masonry: walls }), 'hiding the generic walls leaves them'); ok(!key({}).includes('asonry'), 'and without them the scene is told as before');
});

await part('walls that meet', () => {
  const wall = (id, o) => ({ id, ...WALL(o) }), w = wall('i1'), hit = (...l) => Li.cornersIn([w, ...l.map((o, i) => wall('i' + (i + 2), o))]).filter((p) => p[0] === w).map((p) => p[1].id);
  eq(hit({ a: [60, 0], b: [60, 3000] }, { a: [3000, 75], b: [3000, 3000] }, { a: [3000, -3000], b: [3000, 3000] }), ['i2', 'i3', 'i4'], 'one in its corner, one that ends 15 from its face, one that crosses it'); eq(hit({ a: [3000, 90], b: [3000, 3000] }, { a: [0, 150], b: [5990, 150] }), [], 'not those 30 from it'); eq(hit({ a: [60, 0], b: [60, 3000], z0: 2400, z1: 4800 }), [], 'nor one on the floor above');
});

await part('nothing else counts them', () => {
  for (const [k, of] of Object.entries({ pieces: (F) => F.built.parts, bolts: (F) => F.built.bolts, welds: (F) => F.built.welds, marks: (F) => F.marks, concrete: (F) => F.built.rc })) ok(plain(of(B)) === plain(of(A)), k + ': the same');
  const shop = (F) => Sh.shopSet(F.built, F.marks, { state: F.state, date: 'x', model: 'm' }).sheets; ok(plain(shop(B)) === plain(shop(A)), 'the shop drawings are the same');
});

const opts = { date: '2026-12-24', places: true }, setOf = (F) => D.drawingSet(F.state, F.built, F.marks, opts).sheets;
await part('plans, elevations and CAD files', async () => {
  const a = setOf(A), b = setOf(B), general = (l) => l.filter((s) => s.kind !== 'masonry'), faint = (s) => s.items.filter((i) => i.rl === 'masonry'), g = general(b);
  eq(g.map((s) => [s.id, s.number, s.hash]), a.map((s) => [s.id, s.number, s.hash]), 'the same sheets, numbers and revisions'); ok(g.every((s, i) => plain(s.items.filter((x) => x.rl !== 'masonry' && !(x.k === 'text' && /\d+ ?\/ ?\d+|\bof\b/.test(x.s)))) === plain(a[i].items.filter((x) => !(x.k === 'text' && /\d+ ?\/ ?\d+|\bof\b/.test(x.s))))), 'nothing else on them moves (but how many sheets there are)');
  const seen = g.filter((s) => faint(s).length); ok(seen.some((s) => s.kind === 'plan') && seen.some((s) => s.kind === 'elevation') && seen.every((s) => ['plan', 'elevation'].includes(s.kind)), 'faint lines on plans and elevations, and on nothing else', seen.map((s) => s.id)); ok(seen.every((s) => faint(s).every((i) => i.k !== 'text' && i.w === 0.13)), 'thin, without a word');
  const off = full({ ...m.state, sheetSetup: { ...m.state.sheetSetup, genericWalls: false } }); ok(general(setOf(off)).every((s) => !faint(s).length), 'the switch of the generic walls takes them away');
  eq(D.modelRef(m.state), D.modelRef(A.state), 'the number of the model on the sheets stays');
  const Cs = await load('cad-sheet.js'), Se = await load('cad-set.js'), Dw = await load('dwgout.js'), names = (r) => r.model.tables.layers.map((l) => l.name);
  for (const [start, own] of [['ncs', 'A-WALL-MSNR'], ['dc', 'DC-MASONRY']]) { const x = names(Cs.cadModel(a, Se.freshSet(start), {})), y = names(Cs.cadModel(g, Se.freshSet(start), {})); ok(!x.includes(own), start + ': no layer without such a wall'); eq(y.filter((n) => n !== own), x, start + ': the layers of before'); ok(y.includes(own), start + ': and one of their own', y); }
  const mas = b.find((s) => s.kind === 'masonry'); for (const [layers, own] of [['ncs', 'A-WALL-MSNR'], ['dc', 'DC-MASONRY']]) ok(plain(Dw.sheetDxf(mas, { layers })).includes(own), 'its own sheet in a DXF: on ' + own);
  const i = g.findIndex((s) => faint(s).length); ok(plain(Dw.sheetDxf(g[i], { layers: 'dc' })).includes('DC-MASONRY') && !plain(Dw.sheetDxf(a[i], { layers: 'dc' })).includes('DC-MASONRY'), 'and a plan');
});

await part('a part of the job', async () => {
  const Sc = await load('scope.js'), W = { ...B, pieces: [], homes: { of: new Map() }, schedule: null, rcb: null, index: { pieces: [], levelAt: () => '' } };
  const got = Sc.scopeOf(W, { k: 'picked', refs: [{ kind: 'masonry', id: ids[0] }] }); eq(got.state.masonry?.map((w) => w.id), [ids[0]], 'only the one that is picked'); eq([...new Set(Sc.sheetsOfScope(got, setOf(B), []).filter((s) => s.kind === 'masonry').map((s) => s.id.split(':')[1]))], [ids[0]], 'with its drawing');
  eq(Sc.scopeOf(W, { k: 'phase', n: 9 }).state.masonry, undefined, 'none in a phase that has none');
});

await part('found again', async () => {
  const Bf = await load('bcf-from.js'), { guidFor, guidSeed } = await load('ifc.js'), Us = await load('usd-detailcraft.js'); eq(Bf.idsOf(m, B.built).refOf(guidFor(guidSeed(m.state) + 'masonry' + ids[0]))?.ref, { kind: 'masonry', id: ids[0] }, 'an issue of another program finds it by its id in the IFC file');
  eq([Us.steelUsd(B.built, B.marks, { masonry: true }).report.notes.includes('masonry'), Us.steelUsd(B.built, B.marks).report.notes.includes('masonry')], [true, false], 'the USD file says that they are not in it');
});

await part('the clash check', () => {
  const k = new Md.Model(Md.starterState('x')); k.change('b', (tx) => tx.addMember({ type: 'beam', profile: 'W16x26', start: [0, 0, 3000], end: [6000, 0, 3000] })); eq(plain(Ru.firstRules(k.state)), plain(Ru.DEFAULT_RULES), 'without walls the rules are those of before');
  const go = (...l) => { const n = new Md.Model(copy(k.state)); add(n, ...l); const F = full(n.state); return runNow({ ...F, rules: Ru.firstRules(n.state) }).items.filter((x) => [x.a, x.b].some((p) => p.group === 'masonry')); }, across = (o) => WALL({ a: [3000, -2000], b: [3000, 2000], z1: 4000, ...o });
  const x = go(across()); eq(x.length, 1, 'a beam through a wall'); ok([x[0]?.a, x[0]?.b].some((p) => p?.ref?.kind === 'masonry'), 'it names the wall', x[0]);
  eq(go(across({ open: [{ kind: 'hole', at: 1500, sill: 2500, w: 1000, h: 1000 }] })).length, 0, 'through an opening of it: nothing'); eq(go(across({ z1: 2500 })).length, 0, 'a wall under it');
  const q = new Md.Model(Md.emptyState('c')); q.change('s', (tx) => tx.addRc({ kind: 'slab', x: 3000, y: 0, z: 0, L: 7000, B: 1000, t: 150 })); add(q, WALL()); const F = full(q.state); eq(runNow({ ...F, rules: Ru.firstRules(q.state).map(({ off, ...r }) => r) }).items.length, 0, 'standing on a slab is no clash, with every rule on');
  const own = [{ id: 'mine', kind: 'touch', a: 'masonry', b: 'concrete', gap: 1 }]; eq(Ru.cleanRules(own), { list: own, dropped: 0 }, 'a rule of the project can name them'); ok(!Ru.GROUPS.includes('masonry'), 'apart from the groups that every project is asked about');
});

await part('the IFC file', async () => {
  const api = new WI.IfcAPI(); await api.Init(); const out = (F) => writeIfc(F.state, F.built, F.marks, Rb.bendingSchedule([]), { now: new Date('2026-12-13T00:00:00Z') }), read = (s) => importIfc(WI, api, new TextEncoder().encode(s)), a = out(A), b = out(B), lines = (s) => s.split('\n').filter((l) => /^#\d+/.test(l)), la = lines(a), lb = lines(b);
  ok(lb.slice(0, la.length).join('\n') === la.join('\n'), 'every line of before is there, the same'); const more = lb.slice(la.length).join('\n'), n = (k) => more.split('=' + k + '(').length - 1; eq(['IFCWALL', 'IFCOPENINGELEMENT', 'IFCRELVOIDSELEMENT', 'IFCMATERIAL', 'IFCELEMENTQUANTITY', 'IFCQUANTITYAREA'].map(n), [2, 1, 1, 2, 2, 2], 'two walls and an opening, what each is made of, and one area each'); ok(!/undefined|NaN/.test(more.replace(/'[0-9A-Za-z_$]{22}'/g, '')), 'nothing is missing');
  eq([...more.matchAll(/IFCQUANTITYAREA\('NetSideArea',\$,\$,([\d.]+)/g)].map((x) => +(+x[1]).toFixed(6)), [12.924, 6.66], 'the net area of one side [m2]');
  const g = [...b.matchAll(/^#\d+=\s*IFC(?!PROPERTYSINGLE|CARTESIAN)[A-Z0-9]+\('([0-9A-Za-z_$]{22})'/gm)].map((x) => x[1]); eq(new Set(g).size, g.length, 'each with its own id'); ok(out(full(m.state)) === b, 'twice the same file');
  const r = await read(b), ra = await read(a); eq((r.state.masonry || []).map(bare), m.state.masonry.map(bare), 'they come back as they were'); eq([r.state.members.length, (r.state.rc?.elements || []).length, (r.state.genericWalls || []).length], [ra.state.members.length, (ra.state.rc?.elements || []).length, 0], 'and nothing else for them'); eq(plain(r.report.skipped || []), plain(ra.report.skipped || []), 'nothing left over');
  const odd = await read(b.replaceAll('\\"bond\\"', '"bond"').replace('"bond":"running"', '"bond":"running","way":"of-another-day"')); eq((odd.state.masonry || []).length, 1, 'one made in a way that is not known here does not come back as such'); ok(JSON.stringify(odd.report).includes('could not be read as one'), 'and that is said', odd.report.warnings);
  const k = new Md.Model(Md.emptyState('w')); add(k, WALL({ open: [WINDOW] })); const id = api.OpenModel(new TextEncoder().encode(out(full(k.state)))), got = [];
  api.StreamAllMeshes(id, (mesh) => { for (let i = 0; i < mesh.geometries.size(); i++) { const ge = api.GetGeometry(id, mesh.geometries.get(i).geometryExpressID), V = api.GetVertexArray(ge.GetVertexData(), ge.GetVertexDataSize()), X = api.GetIndexArray(ge.GetIndexData(), ge.GetIndexDataSize()), at = (q) => [V[6 * q], V[6 * q + 1], V[6 * q + 2]]; let s = 0; for (let q = 0; q < X.length; q += 3) { const [p, u, w] = [0, 1, 2].map((j) => at(X[q + j])), d = u.map((x, j) => x - p[j]), e = w.map((x, j) => x - p[j]), c = [d[1] * e[2] - d[2] * e[1], d[2] * e[0] - d[0] * e[2], d[0] * e[1] - d[1] * e[0]], l = Math.hypot(...c); if (Math.abs(c[2]) < 1e-3 * l) s += l / 2e6; } got.push(s); } }); api.CloseModel(id);
  // as in test-detailcraft-gwall-out.mjs: the library draws no sides in an opening
  eq(got.length, 1, 'one body'); near(got[0], 2 * 12.924 + 2 * 2.4 * 0.12, 'as another program reads it: two faces and two ends', 2e-3);
});
await part('a job with nothing but such a wall', async () => {
  const { mountDrawings } = await load('drawings-ui.js'), { hasSolid } = await load('export-ui.js'), k = new Md.Model(Md.emptyState('w')); add(k, WALL({ open: [WINDOW] }));
  const node = () => ({ dataset: {}, style: {}, value: '0', textContent: '', lastChild: {}, selectedOptions: [], options: [], get parentElement() { return node(); }, classList: { toggle() {} }, addEventListener() {}, before() {}, setAttribute() {}, querySelector: () => node(), querySelectorAll: () => [], append() {}, replaceChildren() {} }), keep = [globalThis.document, globalThis.window]; globalThis.document = { createElement: node, addEventListener() {} }; globalThis.window = {};
  const can = (f, kind) => mountDrawings({ ui: new Proxy({}, { get: (o, key) => (o[key] ||= node()) }), print() {}, model: { state: f.state }, built: f.built, marks: f.marks, settings: { paper: 'A3' } }).exportSet.can(kind), none = full(Md.emptyState('e')), one = full(k.state);
  eq([can(one, 'pdf'), can(one, 'ifc'), can(one, 'dstv')], [null, null, 'empty'], 'has drawings and an IFC file to give, and no cutting files'); eq([can(none, 'pdf'), can(none, 'ifc')], ['empty', 'empty'], 'an empty one has none'); ok(hasSolid({ built: one.built, model: one }), 'and its part of the job'); [globalThis.document, globalThis.window] = keep;
});
console.log(`test-detailcraft-masonry-out: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
