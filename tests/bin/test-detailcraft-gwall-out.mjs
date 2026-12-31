#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-gwall-out.mjs — generic walls (gwall.js) in what the app gives out: no list, weight or mark counts them; faint lines on plans and elevations and nothing else moves; the clash check; the IFC file and back. Invented examples only.
 *   node bin/test-detailcraft-gwall-out.mjs [--build dev]
 */
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), arg = (k) => { const i = process.argv.indexOf(k); return i < 0 ? null : process.argv[i + 1]; };
const APP = process.env.DETAILCRAFT_APP || path.join(ROOT, 'public_html/assets/apps/detailcraft', arg('--build') || 'dev'), load = (f) => import(pathToFileURL(path.join(APP, f)).href), I = await load('i18n.js'), t = I.t;
const words = JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')); I.init({ strings: words });
process.env.HISTORY_VERIFY = '1';
let pass = 0, fail = 0;
const say = (v) => String(typeof v === 'string' ? v : JSON.stringify(v)).slice(0, 600), ok = (c, m, x = '') => { if (c) pass++; else { fail++; console.log('FAIL ' + m + (x === '' ? '' : ' — ' + say(x))); } };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m, say(a) + ' vs ' + say(b)), near = (a, b, m, tol = 1e-6) => ok(Math.abs(a - b) <= tol, m, `${a} vs ${b}`);
const thrown = (f) => { try { f(); return null; } catch (e) { return e.message; } };
const part = async (name, fn) => { try { await fn(); } catch (e) { ok(false, name + ': ' + String(e.stack).split('\n').slice(0, 4).join(' | ')); } };
const copy = (x) => JSON.parse(JSON.stringify(x));
const Md = await load('model.js'), Gw = await load('gwall.js'), Bu = await load('build.js'), Mk = await load('marks.js'), Rd = await load('rc-detail.js');
const WALL = (o = {}) => ({ type: 'existing', a: [0, 0], b: [4000, 0], z0: 0, z1: 3000, t: 100, ...o });
/** Of a closed body: what it holds, in m3, and whether every edge is used once each way. */
function held(w, tol = 0.5) {
  const { pos, idx } = Gw.meshOf(w, tol), P = (i) => pos.slice(3 * i, 3 * i + 3), e = new Map(); let v = 0;
  for (let i = 0; i < idx.length; i += 3) { const [a, b, c] = [0, 1, 2].map((k) => P(idx[i + k])); v += a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0]); for (let k = 0; k < 3; k++) { const p = idx[i + k], q = idx[i + (k + 1) % 3]; e.set(p + '>' + q, (e.get(p + '>' + q) || 0) + 1); } }
  return { m3: v / 6e9, closed: [...e].every(([k, n]) => n === 1 && e.get(k.split('>').reverse().join('>')) === 1) };
}
const D = await load('drawings.js'), Sh = await load('shop.js'), Ru = await load('clash-rules.js'), { runNow } = await load('clash-run.js'), { writeIfc } = await load('ifc.js'), { importIfc } = await load('ifc-import.js'), Rb = await load('rebar.js'), { sampleModel } = await load('sample.js'), WI = await load('ifc/api.js');
const full = (state) => { const built = Bu.build(state); built.rc = Rd.rcBuild(state); const marks = Mk.markParts(built); marks.footingMark = Mk.markFootings(state.footings); return { state, built, marks }; };
const add = (m, ...l) => { let ids; m.change('w', (tx) => { ids = l.map((x) => tx.addGeneric(x)); }); return ids; };
/** The sample with a sloped wall with a door and a window along its frame, and a curved one. */
function withWalls() { const m = sampleModel(), bare = copy(m.state), ids = add(m, WALL({ a: [500, 700], b: [5500, 700], tops: [3000, 2500], open: [{ kind: 'door', at: 500, sill: 0, w: 900, h: 2100 }, { kind: 'window', at: 2500, sill: 900, w: 1200, h: 1000 }] }), WALL({ type: 'facade', a: [500, 2000], b: [4500, 2000], rise: 700 })); return { m, bare, ids }; }
const plain = (x) => JSON.stringify(x, (k, v) => (v instanceof Map ? [...v] : v instanceof Set ? [...v] : v)), { m, bare, ids } = withWalls(), A = full(bare), B = full(m.state);

await part('no list, weight or mark counts them', () => {
  eq(plain(B.built.parts), plain(A.built.parts), 'the pieces'); eq(plain(B.built.bolts), plain(A.built.bolts), 'the bolts'); eq(plain(B.built.welds), plain(A.built.welds), 'the welds'); eq(plain(B.marks), plain(A.marks), 'marks, assemblies, counts and weights'); eq(plain(B.built.rc), plain(A.built.rc), 'concrete and bars');
});

await part('the sheets', () => {
  const opts = { date: '2026-12-24', places: true, sections: true }, a = D.drawingSet(A.state, A.built, A.marks, opts).sheets, b = D.drawingSet(B.state, B.built, B.marks, opts).sheets, faint = (s) => s.items.filter((i) => i.rl === 'generic');
  eq(b.map((s) => s.id), a.map((s) => s.id), 'the same sheets'); eq(b.map((s) => s.hash), a.map((s) => s.hash), 'no new revision for them'); const gen = b.filter((s) => faint(s).length); ok(gen.some((s) => s.kind === 'plan'), 'a plan has them', gen.map((s) => s.id)); ok(gen.some((s) => s.kind === 'elevation'), 'and an elevation', b.map((s) => s.kind)); ok(gen.every((s) => ['plan', 'elevation'].includes(s.kind)), 'and nothing else');
  ok(gen.every((s) => faint(s).every((i) => i.k !== 'text' && i.w === 0.13)), 'faint, without a word'); b.forEach((s, i) => eq(plain(s.items.filter((x) => x.rl !== 'generic')), plain(a[i].items), (s.id || i) + ': nothing else on it moves')); ok(gen.every((s) => faint(s).flatMap((i) => i.pts || [[i.x1, i.y1], [i.x2, i.y2]]).flat().every(Number.isFinite)), 'every line is somewhere');
  const off = { ...m.state, sheetSetup: { ...m.state.sheetSetup, genericWalls: false } }, C = full(off), c = D.drawingSet(off, C.built, C.marks, opts).sheets; eq(plain(c.map((s) => s.items)), plain(a.map((s) => s.items)), 'turned off: the sheets of before'); eq(c.map((s) => s.hash), a.map((s) => s.hash), 'with their hashes'); const back = Md.readModel(JSON.parse(new Md.Model(off).toJSON())).state; eq(back.sheetSetup?.genericWalls, false, 'and the file keeps that');
  const sa = Sh.shopSet(A.built, A.marks, { state: A.state, date: 'x', model: 'm' }).sheets, sb = Sh.shopSet(B.built, B.marks, { state: B.state, date: 'x', model: 'm' }).sheets; eq(plain(sb), plain(sa), 'the shop drawings are the same');
});

await part('at the edge of a view', () => {
  // two levels and a small frame: the plan of the upper one goes 1000 down, so from 3000
  const make = (...l) => { const k = new Md.Model(Md.starterState('x')); k.change('b', (tx) => { tx.addMember({ type: 'beam', profile: 'W16x26', start: [0, 0, 4000], end: [6000, 0, 4000] }); tx.addMember({ type: 'beam', profile: 'W16x26', start: [0, 6000, 4000], end: [6000, 6000, 4000] }); tx.addMember({ type: 'column', profile: 'W12x50', start: [0, 0, 0], end: [0, 0, 4000] }); }); if (l.length) add(k, ...l); const F = full(k.state); return D.drawingSet(F.state, F.built, F.marks, { date: '2026-12-24' }).sheets; };
  const lines = (s) => (s?.items || []).filter((i) => i.rl === 'generic').map((i) => (i.pts ? { pts: i.closed ? [...i.pts, i.pts[0]] : i.pts, closed: !!i.closed } : { pts: [[i.x1, i.y1], [i.x2, i.y2]], closed: false })), plan = (l) => l.filter((s) => s.kind === 'plan').at(-1), zig = (l) => l.filter((q) => !q.closed && q.pts.length > 5);
  const bare = plan(make()), box = bare.views.find((v) => v.id === 'plan'), at = (x, y) => [(x - box.ax) / box.bx, (y - box.ay) / box.by], S = Math.abs(1 / box.bx), end = at(box.box.x1, box.box.y1), edge = end[0] + 4 * S;
  const up = (o) => WALL({ z0: 3500, z1: 6500, ...o }), y = 3000;
  eq(lines(plan(make(WALL({ a: [1000, y], b: [4000, y], z1: 3000 })))).length, 0, 'a wall that ends where the plan begins is not on it'); ok(lines(plan(make(WALL({ a: [1000, y], b: [4000, y], z1: 3010 })))).length > 0, 'one that goes into it is');
  const half = lines(plan(make(up({ a: [edge, 1000], b: [edge, 4000] })))); eq([half.length, half[0]?.closed], [1, true], 'one face in and the other out: drawn whole');
  const long = lines(plan(make(up({ a: [1000, y], b: [edge + 9000, y] })))), Z = zig(long); eq(Z.length, 1, 'one that goes on: a break line where it is cut'); const x = Math.max(...long.filter((q) => !Z.includes(q)).flatMap((q) => q.pts.map((p) => p[0]))); near(Z[0].pts.reduce((s, p) => s + p[0], 0) / Z[0].pts.length, x, 'at the end of its lines', 0.1); near(Math.hypot(Z[0].pts.at(-1)[0] - Z[0].pts[0][0], Z[0].pts.at(-1)[1] - Z[0].pts[0][1]), 100 / S + 2, 'across it, 1 mm past each face', 0.01);
  const elev = make(WALL({ a: [500, 300], b: [5000, 300], z1: 12000 })).filter((s) => s.kind === 'elevation').map(lines).filter((l) => l.some((q) => q.pts.length > 5)); ok(elev.length > 0, 'a wall higher than its elevation is closed by one too'); eq(elev.map((l) => zig(l).length), elev.map(() => 1), 'one');
});

await part('the number of the model on the sheets', () => {
  const k = sampleModel(), r = D.modelRef(k.state); add(k, WALL()); eq(D.modelRef(k.state), r, 'a wall does not change it'); add(k, WALL({ phase: 7, a: [0, 9000], b: [4000, 9000] })); eq([k.state.phases.some((p) => p.n === 7), D.modelRef(k.state)], [true, r], 'nor does the phase that came with one'); k.change('m', (tx) => tx.addMember({ type: 'beam', profile: 'W16X26', start: [0, 0, 9000], end: [3000, 0, 9000], phase: 7 })); ok(D.modelRef(k.state) !== r, 'a beam does');
});

await part('CAD files, windows, a part of the job', async () => {
  const Cs = await load('cad-sheet.js'), Se = await load('cad-set.js'), Dw = await load('dwgout.js'), Wi = await load('winsel.js'), Bf = await load('bcf-from.js'), opts = { date: '2026-12-24', places: true }, plan = (F) => D.drawingSet(F.state, F.built, F.marks, opts).sheets.filter((s) => ['plan', 'elevation'].includes(s.kind)), a = plan(A), b = plan(B), names = (r) => r.model.tables.layers.map((l) => l.name);
  for (const start of ['ncs', 'dc']) { const x = names(Cs.cadModel(a, Se.freshSet(start), {})), y = names(Cs.cadModel(b, Se.freshSet(start), {})), own = start === 'ncs' ? 'A-WALL' : 'DC-GENERIC'; ok(!x.includes(own), start + ': no layer of theirs without walls'); eq(y.filter((n) => n !== own), x, start + ': the layers of before'); ok(y.includes(own), start + ': and one of their own', y); }
  const k = b.findIndex((s) => s.items.some((i) => i.rl === 'generic')), dxf = Dw.sheetDxf(b[k], { layers: 'ncs' }), was = Dw.sheetDxf(a[k], { layers: 'ncs' }); ok(plain(dxf).includes('A-WALL') && !plain(was).includes('A-WALL'), 'and in the DXF of a sheet');
  eq(Wi.selectionItems(m.state, B.built).filter((x) => (x.ref || x).kind === 'gwall' || x.ref?.kind === 'gwall').length, 2, 'a window can take them'); eq(Wi.selectionItems(m.state, B.built, null, (key) => key.startsWith('gwall:')).filter((x) => x.ref?.kind === 'gwall').length, 0, 'not when they are hidden');
  const id = Bf.idsOf(m, B.built), { guidFor, guidSeed } = await load('ifc.js'); eq(id.refOf(guidFor(guidSeed(m.state) + 'gwall' + ids[0])).ref, { kind: 'gwall', id: ids[0] }, 'an issue of another program finds it by its id in the IFC file');
});

await part('the clash check', () => {
  const k = new Md.Model(Md.starterState('x')); k.change('b', (tx) => tx.addMember({ type: 'beam', profile: 'W16x26', start: [0, 0, 3000], end: [6000, 0, 3000] })); eq(plain(Ru.firstRules(k.state)), plain(Ru.DEFAULT_RULES), 'without walls the rules are those of before');
  const go = (...l) => { const n = new Md.Model(copy(k.state)); if (l.length) add(n, ...l); const F = full(n.state), r = runNow({ ...F, rules: Ru.firstRules(n.state) }); return r.items.filter((x) => [x.a, x.b].some((p) => p.group === 'generic')); };
  eq(go().length, 0, 'none'); const x = go(WALL({ a: [3000, -2000], b: [3000, 2000], z1: 4000 })); eq(x.length, 1, 'a beam through a wall'); ok(x[0]?.a.ref?.kind === 'gwall' || x[0]?.b.ref?.kind === 'gwall', 'it names the wall', x[0]);
  eq(go(WALL({ a: [3000, -2000], b: [3000, 2000], z1: 4000, open: [{ kind: 'hole', at: 1500, sill: 2500, w: 1000, h: 1000 }] })).length, 0, 'through an opening of it: nothing'); eq(go(WALL({ a: [3000, -2000], b: [3000, 2000], z1: 2500 })).length, 0, 'a wall under it');
  // 4000 high at one end and 2000 at the other: 3000 in the middle, over the bottom of the beam (3000 - 199); turned about, the beam at a quarter
  eq([go(WALL({ a: [3000, -1000], b: [3000, 3000], tops: [4000, 2000] })).length, go(WALL({ a: [3000, -3000], b: [3000, 1000], tops: [4000, 2000] })).length], [1, 0], 'by the slope of its top: 3500 where the beam is, or 2500');
  // an arc from y -2000 to 2000 whose middle is 1000 off its line: at x 4000 it meets the beam, that ends at 6000
  eq([go(WALL({ a: [5000, -2000], b: [5000, 2000], rise: 1000, z1: 4000 })).length, go(WALL({ a: [5900, -2000], b: [5900, 2000], rise: -1000, z1: 4000 })).length], [1, 0], 'a curved one where its arc is'); eq(go(WALL({ a: [3000, -2000], b: [3000, 2000], z1: 4000 }), WALL({ a: [2000, 0], b: [4000, 0], z0: 5000, z1: 6000 }), WALL({ a: [2000, 100], b: [4000, 100], z0: 5000, z1: 6000 })).length, 1, 'one wall in another is not told');
});

await part('the IFC file', async () => {
  const api = new WI.IfcAPI(); await api.Init(); const out = (F) => writeIfc(F.state, F.built, F.marks, Rb.bendingSchedule([]), { now: new Date('2026-12-13T00:00:00Z') }), a = out(A), b = out(B), lines = (s) => s.split('\n').filter((l) => /^#\d+/.test(l)), la = lines(a), lb = lines(b);
  eq(lb.slice(0, la.length).join('\n') === la.join('\n'), true, 'every line of before is there, the same'); const more = lb.slice(la.length).join('\n'), n = (k) => more.split('=' + k + '(').length - 1; eq([n('IFCWALL'), n('IFCOPENINGELEMENT'), n('IFCRELVOIDSELEMENT'), n('IFCRELASSOCIATESMATERIAL'), n('IFCELEMENTQUANTITY')], [2, 2, 2, 0, 0], 'two walls with two openings, no material and no quantity'); ok(!/undefined|NaN/.test(more.replace(/'[0-9A-Za-z_$]{22}'/g, '')), 'nothing is missing');
  const g = [...b.matchAll(/^#\d+=\s*IFC(?!PROPERTYSINGLE|CARTESIAN)[A-Z0-9]+\('([0-9A-Za-z_$]{22})'/gm)].map((x) => x[1]); eq(new Set(g).size, g.length, 'each with its own id'); eq(out(full(m.state)) === b, true, 'twice the same file');
  const r = await importIfc(WI, api, new TextEncoder().encode(b)), ra = await importIfc(WI, api, new TextEncoder().encode(a)), bareW = (s) => (s.genericWalls || []).map(({ id, ...w }) => w); eq(bareW(r.state), bareW(m.state), 'they come back as they were'); eq([r.state.members.length, (r.state.rc?.elements || []).length], [ra.state.members.length, (ra.state.rc?.elements || []).length], 'and nothing else for them'); eq(plain(r.report.skipped || []), plain(ra.report.skipped || []), 'nothing left over');
  // what a program that does not know us makes of them, as the library reads it, by the area of the upright faces. On paper: length x height less the openings. (The library draws no sides
  // in an opening, of a concrete wall neither, and does not cut a curved body: the openings of an arc are looked at below, by themselves.)
  const q = new Md.Model(Md.emptyState('w')), door = [{ kind: 'door', at: 500, sill: 0, w: 900, h: 2000 }], arcs = [WALL({ a: [0, 9000], b: [4000, 9000], rise: 1000 }), WALL({ a: [0, 20000], b: [4000, 20000], rise: -1000, tops: [3000, 2000] })]; add(q, WALL(), WALL({ a: [0, 30000], b: [0, 34000], tops: [3000, 2000], open: door }), ...arcs);
  const meshes = (text, each) => { const id = api.OpenModel(new TextEncoder().encode(text)); api.StreamAllMeshes(id, (mesh) => { for (let i = 0; i < mesh.geometries.size(); i++) { const g = mesh.geometries.get(i), ge = api.GetGeometry(id, g.geometryExpressID), V = api.GetVertexArray(ge.GetVertexData(), ge.GetVertexDataSize()), X = api.GetIndexArray(ge.GetIndexData(), ge.GetIndexDataSize()), P = (k) => [V[6 * k], V[6 * k + 1], V[6 * k + 2]]; each(Array.from({ length: X.length / 3 }, (_, k) => [P(X[3 * k]), P(X[3 * k + 1]), P(X[3 * k + 2])]), g.flatTransformation); } }); api.CloseModel(id); };
  const got = [], L = 2 * 2500 * Math.asin(0.8) / 1000; meshes(out(full(q.state)), (T3) => got.push(T3.reduce((sum, [p, u, v]) => { const d = u.map((x, j) => x - p[j]), e = v.map((x, j) => x - p[j]), n = [d[1] * e[2] - d[2] * e[1], d[2] * e[0] - d[0] * e[2], d[0] * e[1] - d[1] * e[0]], l = Math.hypot(...n); return Math.abs(n[2]) < 1e-3 * l ? sum + l / 2e6 : sum; }, 0)));
  near(got[0], 2 * 12 + 0.1 * 6, 'two faces of 4 x 3 and two ends', 1e-3); near(got[1], 2 * (10 - 1.8) + 0.1 * 5, 'two faces of 4 x 2.5 less 0.9 x 2', 1e-3); near(got[2], 2 * L * 3 + 0.1 * 6, 'an arc', 0.05); near(got[3], 2 * L * 2.5 + 0.1 * 5, 'and one with a slope', 0.05);
  const o = new Md.Model(Md.emptyState('w')); add(o, ...arcs.map((x) => ({ ...x, open: [{ kind: 'window', at: 1500, sill: 600, w: 900, h: 1000 }] }))); const text = out(full(o.state)).split('\n').filter((l) => !l.includes('IFCRELVOIDSELEMENT(')).join('\n').replace(/IFCOPENINGELEMENT\((.*),\.OPENING\.\)/g, 'IFCBUILDINGELEMENTPROXY($1,.NOTDEFINED.)'), cuts = [];
  meshes(text, (T3) => { let v = 0; const c = [0, 0, 0]; for (const [p, u, w] of T3) { const d = (p[0] * (u[1] * w[2] - u[2] * w[1]) - p[1] * (u[0] * w[2] - u[2] * w[0]) + p[2] * (u[0] * w[1] - u[1] * w[0])) / 6; v += d; for (let j = 0; j < 3; j++) c[j] += d * (p[j] + u[j] + w[j]) / 4; } cuts.push([Math.abs(v) / 1e9, c.map((x) => x / v)]); });
  const holes = cuts.filter((x) => x[0] < 0.5); eq(holes.length, 2, 'the two openings', cuts); for (const [m3] of holes) near(m3, 0.9 * 0.12 * 1, 'each 0.9 x 1 through the wall and 10 mm more at both faces', 1e-3);
  holes.forEach(([, c], k) => { const G = Gw.geoOf(o.state.genericWalls[k]), [x, y] = G.at(1950); near(Math.hypot(c[0] - (x - G.c[0]), c[1] - (y - G.c[1])), 0, 'opening ' + k + ': its middle on the middle of the wall, 1950 from its start', 25); near(c[2], 1100, 'and 1100 up', 1); });
});
console.log(`test-detailcraft-gwall-out: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
