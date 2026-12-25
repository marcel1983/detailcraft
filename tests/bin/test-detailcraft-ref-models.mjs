#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-ref-models.mjs — other trades' 3D models beside the steel: the readers (IFC, STEP, OBJ, STL) against known sizes and volumes, in several units; damaged and hostile files; where a
 * point of the model comes; picking and snapping; two revisions compared; the model that carries them (save, open, undo, live, the older copy); 50,000 pieces and a million triangles in time.
 * Made-up examples and the repository's samples only. DOM-free.   node bin/test-detailcraft-ref-models.mjs [--build dev]
 */
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { mepIfc, gearObj, hollowStep } from '../lib/made-up-models.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), bi = process.argv.indexOf('--build');
const APP = path.join(ROOT, 'public_html/assets/apps/detailcraft', bi >= 0 ? process.argv[bi + 1] : 'dev'), load = (f) => import(pathToFileURL(path.join(APP, f)).href);
const strings = (l) => JSON.parse(fs.readFileSync(path.join(APP, 'lang/' + l + '.json'), 'utf8'));
(await load('i18n.js')).init({ strings: strings('en') });
const R = await load('rmod-read.js'), F = await load('rmod-flat.js'), C = await load('rmod-rec.js'), G = await load('rmod-geo.js'), S = await load('rmod-state.js'), C2 = await load('clash-dist.js'), { compareModels } = await load('rmod-diff.js'), Md = await load('model.js'), { packFile, refMark } = await load('ref-rec.js');
let pass = 0, fail = 0;
const ok = (c, m, extra = '') => { if (c) pass++; else { fail++; console.log('FAIL ' + m + (extra !== '' ? ' — ' + extra : '')); } };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m, `${JSON.stringify(a)?.slice(0, 300)} vs ${JSON.stringify(b)?.slice(0, 300)}`), near = (a, b, m, tol = 1e-6) => ok(Math.abs(a - b) <= tol, m, `${a} vs ${b}`), vnear = (a, b, m, tol = 1e-6) => ok(a.every((v, i) => Math.abs(v - b[i]) <= tol), m, `${a} vs ${b}`);
const enc = (s) => new TextEncoder().encode(s), read = (s, o) => R.readRefModel(typeof s === 'string' ? enc(s) : s, o), refused = (f) => { try { f(); return ''; } catch (e) { return e.key || 'thrown ' + e.stack; } };
const FIX = [path.join(ROOT, 'fixtures'), path.join(ROOT, 'tests/fixtures'), path.join(ROOT, '../fixtures')].find((p) => fs.existsSync(path.join(p, 'step'))), sum = (f) => f.vol.reduce((a, v) => a + v, 0);

{ // the copied STEP reader is the one of the library folder
  const d = path.join(ROOT, 'lib/step'); for (const f of fs.readdirSync(path.join(APP, 'step'))) ok(fs.existsSync(path.join(d, f)) && fs.readFileSync(path.join(d, f), 'utf8') === fs.readFileSync(path.join(APP, 'step', f), 'utf8'), 'step/' + f + ' is the same as in tests/lib');
}
{ // IFC: pieces, words, openings, units and versions
  const a = read(mepIfc({ nx: 3, ny: 2, floors: 1, seg: 2 })), at = (f, n) => f.names.indexOf(n), T = (f, g, i) => f.groups[g][f.of[g][i]];
  eq([a.kind, a.version, a.n, a.unitMm, a.closed.every(Boolean)], ['ifc', 'IFC4', 25, 1, true], 'the pieces of a made-up IFC4'); const d = at(a, 'Duct 1-0-0'), s = at(a, 'Slab 1');
  eq([T(a, 'type', d), T(a, 'layer', d), T(a, 'level', d), T(a, 'system', d)], ['IfcDuctSegment', 'M-DUCT', 'Level 1', 'Supply air 1'], 'its type, layer, level and system'); near(a.vol[d], 600 * 300 * 2900, 'the volume of a duct', 1000);
  near(a.vol[s] / 1e6, (9000 * 6000 - 700 * 400 - Math.PI * 150 ** 2) * 200 / 1e6, 'a slab less its two openings', 1.2); const p = a.setsOf[d].map((i) => a.sets[i]).find((x) => x.name === 'Duct data'); eq(p?.rows, [['Flow', '850'], ['Insulated', '✓'], ['Remark', 'Supply <b>air</b>']], 'its properties, as text');
  eq(a.axes.map((x) => x.name).join(''), '123ABC', 'its grid lines');
  for (const [o, m] of [[{ schema: 'IFC2X3' }, 'IFC2x3'], [{ unit: 1000 }, 'in metres'], [{ unit: 304.8 }, 'in feet']]) { const b = read(mepIfc({ nx: 3, ny: 2, floors: 1, seg: 2, ...o })); eq([b.n, b.tris], [a.n, a.tris], m + ': the same pieces'); near(sum(b) / 1e6, sum(a) / 1e6, m + ': the same volume in mm', sum(a) / 1e6 * 1e-4); }
  // the edges of a face cut by an opening: outlines only, not the lines of its triangles
  let far = 0; for (let e = a.es[s]; e < a.es[s + 1]; e++) { const P = (k) => [0, 1, 2].map((c) => a.pos[3 * a.edges[2 * e + k] + c] + a.origin[c]), [q, r] = [P(0), P(1)], flat = Math.abs(q[2] - r[2]) < 1, side = (i, v) => Math.abs(q[i] - v) < 1 && Math.abs(r[i] - v) < 1, hole = (v) => (v[0] > 600 && v[0] < 1400 && v[1] > 750 && v[1] < 1250) || Math.hypot(v[0] - 4000, v[1] - 1000) < 155; if (flat && !side(0, 0) && !side(0, 9000) && !side(1, 0) && !side(1, 6000) && !(hole(q) && hole(r))) far++; } eq(far, 0, 'no line runs across a flat face that was cut');
}
if (FIX) { // STEP against the facts of the samples
  const facts = JSON.parse(fs.readFileSync(path.join(FIX, 'step/facts.json'), 'utf8')); let n = 0; const list = fs.readdirSync(path.join(FIX, 'step')).filter((f) => /\.st(e)?p$/.test(f));
  for (const f of list) { const x = read(new Uint8Array(fs.readFileSync(path.join(FIX, 'step', f)))); ok(x.kind === 'step' && x.n > 0 && x.closed.every(Boolean), f + ' is read, closed'); const v = facts[f]?.volume; if (facts[f]?.instances) ok(x.n === facts[f].instances, f + ': its pieces', x.n + ' of ' + facts[f].instances); if (v > 0) { n++; ok(Math.abs(sum(x) - v) < v * 0.02, f + ': its volume', `${sum(x)} vs ${v}`); } } ok(list.length > 10, 'the samples are there', list.length);
  eq(refused(() => read("ISO-10303-21;\nHEADER;\nFILE_SCHEMA(('AUTOMOTIVE_DESIGN'));\nENDSEC;\nDATA;\n#1=CARTESIAN_POINT('',(0.,0.,0.));\nENDSEC;\nEND-ISO-10303-21;\n")), 'step-none', 'a STEP with no solid says so');
} else ok(false, 'the samples are there');
{ // OBJ and STL
  const g = read(gearObj(24)); ok(g.unitMm === null && g.closed[0] && g.names[0] === 'Gear' && g.groups.type[0] === 'steel', 'an OBJ: its name and material; it does not say its unit'); near(sum(g), 12 * 80 * 100 * Math.sin(Math.PI / 12) * 500 * 1, 'its volume', 5);
  const tri = (a, b, c) => `facet normal 0 0 0\nouter loop\n${[a, b, c].map((p) => 'vertex ' + p.join(' ')).join('\n')}\nendloop\nendfacet\n`, V = [[0, 0, 0], [100, 0, 0], [0, 100, 0], [0, 0, 100]], fc = [[0, 2, 1], [0, 1, 3], [0, 3, 2], [1, 2, 3]], asc = 'solid t\n' + fc.map((f) => tri(...f.map((i) => V[i]))).join('') + 'endsolid t\n', a = read(asc);
  const bin = new Uint8Array(84 + 200), dv = new DataView(bin.buffer); dv.setUint32(80, 4, true); fc.forEach((f, i) => f.forEach((v, j) => V[v].forEach((x, k) => dv.setFloat32(84 + 50 * i + 12 + 12 * j + 4 * k, x, true)))); const b = read(bin); eq([a.tris, b.tris, a.closed[0], b.closed[0]], [4, 4, 1, 1], 'an STL as text and as bytes'); near(sum(a), 1e6 / 6, 'the volume of a corner', 1); near(sum(b), sum(a), 'the same both ways', 1);
  ok(!read('v 0 0 0\nv 1 0 0\nv 0 1 0\nf 1 2 3\n').closed[0], 'a loose face is not a closed solid'); const open = read('v 0 0 0\nv 1 0 0\nv 0 1 0\nf 1 2 3\nf 1 2 9\n'); ok(open.notes.some((n) => n.key === 'faces' && n.n === 1), 'a face with a vertex that is not there is told');
}
{ // damaged and hostile files
  eq([refused(() => read('')), refused(() => read('PK\u0003\u0004xx')), refused(() => read('<?xml version="1.0"?><!DOCTYPE a [<!ENTITY b SYSTEM "file:///etc/passwd">]><a>&b;</a>')), refused(() => read('{"a":1}')), refused(() => read('v 0 0 0\n'))], ['empty', 'zip', 'xml', 'kind', refused(() => read('v 0 0 0\n'))], 'other kinds are refused in words of their own');
  const good = mepIfc({ nx: 2, ny: 1, floors: 1 }), n0 = read(good).n; eq(refused(() => read(good.replace('IFC4', 'IFC9'))), 'ifc-version', 'an IFC of a version not known'); ok(['ifc', 'cut', 'none'].includes(refused(() => read(good.slice(0, 900)))), 'one cut short');
  eq([refused(() => read(good, { limits: { ...F.LIMITS, pieces: 2 } })), refused(() => read(good, { limits: { ...F.LIMITS, tris: 20 } })), refused(() => read(good, { limits: { ...F.LIMITS, bytes: 100 } }))], ['pieces', 'tris', 'big'], 'more than the limits is refused, not shown in part');
  let odd = 0; for (let q = 0; q < 40; q++) { const b = enc(good); for (let k = 0; k < 30; k++) b[(q * 7919 + k * 104729) % b.length] = 33 + (q * 31 + k * 17) % 90; const t = Date.now(), r = refused(() => read(b)); if (r.startsWith('thrown') || Date.now() - t > 5000) odd++; } eq(odd, 0, 'damaged bytes are read or refused, quickly, never thrown');
  const loop = good.replace(/#(\d+)=IFCLOCALPLACEMENT\(\$/, '#$1=IFCLOCALPLACEMENT(#$1'), t = Date.now(); refused(() => read(loop)); ok(Date.now() - t < 5000, 'a placement that refers to itself does not hang'); ok(n0 > 0, 'the good one is read');
  const names = read(gearObj(6).replace('Gear', 'a\u202eb<script>')); ok(!/[\u0000-\u001f\u202e]/.test(names.names[0]) && names.names[0].includes('<script>'), 'odd letters go, the rest is plain text');
}
{ // files made to be slow or to be damaged
  const timed = (m, f, ms) => { const t = Date.now(), r = f(); ok(Date.now() - t < ms, m, Date.now() - t); return r; };
  eq(timed('many comments are passed over at once', () => refused(() => read('/**/'.repeat(24) + 'x')), 500), 'kind', 'and what follows is told'); eq(R.modelKind(enc('/* a */ /* b */\n' + hollowStep())), 'step', 'a STEP after comments is one');
  const boss = FIX && fs.readFileSync(path.join(FIX, 'step/boss.step'), 'utf8');
  if (boss) for (const r of ['1.E-9', '1.E-3', '1000.', '1.E9']) for (const [what, re] of [['every radius', /(CIRCLE|CYLINDRICAL_SURFACE)\('',(#\d+),12\.\)/g], ['the wall', /(CYLINDRICAL_SURFACE)\('',(#\d+),12\.\)/g], ['one edge', /(CIRCLE)\('',(#270),12\.\)/g]]) { const f = timed('a radius of ' + r, () => read(boss.replace(re, `$1('',$2,${r})`)), 1500); ok(f.bad[0] === 1 && f.tris < 5000 && f.box.every((v) => Math.abs(v) < 60), `${what} of ${r}: shown without that face, and said`, f.tris); }
  for (const inward of [false, true]) { const f = read(hollowStep({ inward })), { solid, between } = C2, S0 = solid(Float64Array.from(f.pos, (v, i) => v + f.origin[i % 3]), f.idx, { closed: true, signed: true }); near(f.vol[0], 400 ** 3 - 200 ** 3, 'a solid with a cavity, its shell ' + (inward ? 'inward' : 'turned by its flag'), 10);
    const cube = (h, x) => { const p = [], F = [[0, 2, 3, 1], [4, 5, 7, 6], [0, 1, 5, 4], [2, 6, 7, 3], [0, 4, 6, 2], [1, 3, 7, 5]]; for (let i = 0; i < 8; i++) p.push(x + (i & 1 ? h : -h), i & 2 ? h : -h, i & 4 ? h : -h); return solid(p, F.flatMap(([a, b, c, d]) => [a, b, c, a, c, d])); };
    ok(!(between(S0, cube(30, 0), { near: 10 })?.d < 0), 'what lies in the cavity is not in the steel'); near(between(S0, cube(30, 150))?.d, -50 + 0, 'what lies in the wall is', 21); }
  for (const v of ['1e40', '1e308', '1e20']) eq(refused(() => read(`v 0 0 0\nv ${v} 0 0\nv 0 1 0\nv 0 0 1\nf 1 3 2\nf 1 2 4\nf 1 4 3\nf 2 3 4\n`)), 'numbers', 'a coordinate of ' + v + ' is refused as such');
  const some = read(mepIfc({ nx: 1, ny: 1, floors: 1 }).replace('600.,300.', '1.E40,300.')); ok(some.notes.some((n) => n.key === 'numbers') && some.box.every((v) => Math.abs(v) < 1e5), 'one piece with such a number is left out and named');
  const q = timed('a slab with 700 openings', () => read(mepIfc({ nx: 3, ny: 3, floors: 1, holes: 700 })), 15000), s = q.names.indexOf('Slab 1'); ok(q.closed[s] === 1, 'closed'); near(q.vol[s] / 1e9, (81e6 - 28e4 - Math.PI * 150 ** 2 - 700 * 2500) * 200 / 1e9, 'every one is cut', 0.001);
  const late = read(mepIfc({ nx: 3, ny: 3, floors: 1, holes: 700 }), { limits: { ...F.LIMITS, seconds: 2 } }); ok(late.n === q.n && late.notes.some((n) => n.key === 'opening' && n.n > 0), 'without time for them all, the model is shown and those left are counted');
}
const box0 = { b: [0, 0, 0], p: [0, 0, 0], q: [0, 0, 0, 1], k: 1, up: 'z' };
{ // where it goes
  const r = { ...box0, k: 1000, up: 'y', b: [1, 2, 3], p: [500, 600, 700] }, P = C.place3(r); vnear(P.at([1, 2, 3]), [500, 600, 700], 'its point where it was put'); vnear(P.at([1, 3, 3]), [500, 600, 1700], 'Y up, in metres'); vnear(P.back(P.at([4, -5, 6])), [4, -5, 6], 'and back');
  const t = { ...r, ...C.turnedZ(r, [500, 600, 700], 90) }; vnear(C.place3(t).at([2, 2, 3]), [500, 1600, 700], 'turned a quarter', 1e-6); near(C.angleZ(t), 90, 'its turn', 1e-3);
  const one = C.byPoints(box0, [[[1, 2, 3], [11, 12, 13]]]); vnear(one.p, [10, 10, 10], 'by one point'); const two = C.byPoints(box0, [[[0, 0, 0], [100, 0, 50]], [[1000, 0, 0], [100, 1000, 50]]]), M = C.place3({ ...box0, ...two }); vnear(M.at([1000, 0, 0]), [100, 1000, 50], 'by two', 1e-6); near(Math.max(...two.off), 0, 'they meet', 1e-6);
  const lift = C.byPoints(box0, [[[0, 0, 0], [0, 0, 0]], [[1000, 0, 0], [1000, 0, 80]]]); vnear(C.place3({ ...box0, ...lift }).at([0, 0, 1]), [0, 0, 1], 'two points never tilt it', 1e-9); ok(lift.off.some((d) => d > 1), 'and what is left over is told');
  const w = [[0, 0, 0], [1000, 0, 0], [0, 1000, 0]], to = [[5, 5, 5], [5, 5, 1005], [5, 1005, 5]], three = C.byPoints(box0, w.map((x, i) => [x, to[i]])), Q = C.place3({ ...box0, ...three }); w.forEach((x, i) => vnear(Q.at(x), to[i], 'by three, point ' + (i + 1), 1e-6));
  eq([C.byPoints(box0, [[[0, 0, 0], [0, 0, 0]], [[0, 0, 0], [5, 0, 0]]]), C.byPoints(box0, [[[0, 0, 0], [0, 0, 0]], [[1, 0, 0], [1, 0, 0]], [[2, 0, 0], [2, 0, 0]]])], [null, null], 'points in one place or in line are refused');
}
{ // picked and snapped
  const f = read(mepIfc({ nx: 2, ny: 1, floors: 1 })), L = G.laid(box0, f), i = f.names.indexOf('Duct 1-0-0'), b = G.boxOfPiece(f, L, i); vnear([...b.lo, ...b.hi], [0, 1200, 3250, 2900, 1800, 3550], 'a duct where the file says', 0.01);
  const h = G.hitModel(f, L, [1450, 1500, -1000], [0, 0, 1]); ok(h?.i === i, 'the ray from below meets it first'); near(h.p[2], 3250, 'on its lower face', 0.01); const off = new Uint8Array(f.n).fill(1); off[i] = 0; ok(G.hitModel(f, L, [1450, 1500, -1000], [0, 0, 1], { shown: off })?.i !== i, 'not when it is hidden');
  ok(G.hitModel(f, L, [1450, 1500, -1000], [0, 0, 1], { planes: [{ n: [0, 0, 1], d: -3300 }] })?.p[2] > 3290, 'nor where the view is cut');
  const scr = (p) => ({ x: p[0] / 10, y: p[1] / 10, behind: false }), c = G.catchPoint(f, L, [30, 1220, -1000], [0, 0, 1], scr, 3, 122, { most: 14, wide: 200 }); ok(c?.kind === 'end' && Math.hypot(c.p[0], c.p[1] - 1200) < 0.01, 'a corner is caught', JSON.stringify(c)); const m = G.catchPoint(f, L, [1450, 1203, -1000], [0, 0, 1], scr, 145, 120.3, { most: 14, wide: 200 }); ok(m && ['mid', 'on'].includes(m.kind), 'and an edge');
  eq(G.shownOf({ off: { type: ['IfcSlab'] }, gone: [f.keys[i]] }, f).reduce((a, v) => a + v, 0), f.n - 2, 'a type and a piece hidden');
}
{ // two revisions
  const a = read(mepIfc({ nx: 3, ny: 2, floors: 1, seg: 1 })), b = read(mepIfc({ nx: 3, ny: 2, floors: 1, seg: 1, version: 2 })), u = { was: { k: 1, up: 'z' }, now: { k: 1, up: 'z' } }, d = compareModels(a, b, u), names = (s, f) => [...s].map((i) => f.names[i]);
  eq([d.state, d.by, names(d.news, b), names(d.gone, a), [...d.moved].map(([i, m]) => [b.names[i], Math.round(m)]), names(d.shape, b)], ['ok', 'id', ['New branch'], ['Pipe 1-0-0-0'], [['Duct 1-1-0', 100]], ['Pipe 1-2-0-0']], 'what is new, gone, moved and of another shape');
  const same = compareModels(a, a, u); eq([same.news.size, same.gone.size, same.moved.size, same.shape.size, same.same], [0, 0, 0, 0, a.n], 'a file against itself'); const all = compareModels(a, read(mepIfc({ nx: 3, ny: 2, floors: 1, seg: 1, at: [5000, 0, 0] })), u); ok(all.off && Math.abs(all.off[0] - 5000) < 1 && all.news.size + all.gone.size === 0, 'all of it moved together is told as such');
}
{ // in the model
  const text = enc(gearObj(12)), packed = await packFile(text), rec = { name: 'gear.obj', kind: 'obj', mark: refMark(text), hash: '', ...box0, opacity: 1 }, m = new Md.Model(Md.starterState('x')), plain = m.toJSON(), Dr = await load('drawings.js'), was = Dr.modelRef(m.state), h = m.refFiles.put(packed); let id;
  m.change('add', (tx) => { id = S.addRefModel(tx, { ...rec, hash: h }); }); const j = JSON.parse(m.toJSON()); ok(j.version === Md.VERSION_TRADES && j.refFiles.length === 1 && /^rm-\d+$/.test(id), 'kept in the file, as version ' + j.version); eq(Dr.modelRef(m.state), was, 'the ref on the sheets does not change for it');
  const m2 = new Md.Model(), w = m2.load(m.toJSON()); ok(!w.warnings.length && m2.refFiles.get(h) === packed, 'and read back'); eq(m2.state.refModels, m.state.refModels, 'the same');
  const lost = Md.readModel({ ...j, refFiles: [] }); ok(lost.state.refModels[0].hash === '' && lost.warnings.length === 1, 'a file that is not there is told'); const odd = Md.readModel({ ...j, refModels: [{ ...j.refModels[0], k: -1 }, 5, { ...j.refModels[0], q: [0, 0, 0, 0] }, { ...j.refModels[0], p: [1e12, 0, 0] }, ...Array(60).fill(j.refModels[0])] }); ok(odd.state.refModels.length > 10 && odd.state.refModels.length <= 20 && new Set(odd.state.refModels.map((r) => r.id)).size === odd.state.refModels.length, 'odd ones are left out, twenty at most');
  const say = (f) => { try { m.change('x', f); return ''; } catch (e) { return e.message; } }; m.change('lock', (tx) => S.setRefModel(tx, id, { locked: true })); ok(say((tx) => S.setRefModel(tx, id, { p: [1, 1, 1] })) && say((tx) => S.removeRefModel(tx, id)) && !say((tx) => S.setRefModel(tx, id, { opacity: 0.3, hidden: true })), 'a locked one stays where it is'); m.change('unlock', (tx) => S.setRefModel(tx, id, { locked: undefined }));
  const { createLive } = await load('live.js'), a = new Md.Model(), b = new Md.Model(); a.load(plain); b.load(plain); const la = createLive(() => a), lb = createLive(() => b), wire = []; la.bind({ c: 1, on() {}, localChange: (s) => wire.push(s), undoStack: [], redoStack: [], pending: [], canUndo: () => false, canRedo: () => false });
  a.refFiles.put(packed); a.change('add', (tx) => S.addRefModel(tx, { ...rec, hash: h })); eq(lb.validate(wire[0].ops), null, 'live: it is let through'); lb.apply(wire[0].ops, 'remote'); ok(b.state.refModels?.length === 1 && b.refFiles.get(h) === packed, 'and is in the other window, with its file'); const op = wire[0].ops.find((o) => o.path?.[0] === 'refModels'); eq(lb.validate([{ ...op, path: ['refModels'], v: { ...rec, id: 'rm-7', k: 0 } }]), 'invalid', 'a bad one is refused');
  const snap = la.snapshot(), c = new Md.Model(), lc = createLive(() => c); lc.load(snap); ok(c.state.refModels?.length === 1 && c.refFiles.get(h) === packed, 'and so has one who comes later');
  const old = JSON.parse(m.toJSON({ refs: false })); ok(!('refModels' in old) && !('refFiles' in old) && old.version < Md.VERSION_TRADES, 'the copy for an older build goes without it');
  m.change('gone', (tx) => S.removeRefModel(tx, id)); eq(Object.keys(JSON.parse(m.toJSON())), Object.keys(JSON.parse(plain)), 'without it the file is what it was'); eq(JSON.parse(m.toJSON()).version, JSON.parse(plain).version, 'and its version'); m.undo(); ok(m.state.refModels?.length === 1 && JSON.parse(m.toJSON()).refFiles.length === 1, 'undo brings it back with its file');
  // never in what goes out
  const { sampleModel } = await load('sample.js'), { build } = await load('build.js'), Mk = await load('marks.js'), { ifcText } = await load('ifc.js').then((x) => ({ ifcText: x.exportIfc || x.writeIfc || x.ifcText || null })), q = sampleModel(), b0 = build(q.state); q.change('add', (tx) => S.addRefModel(tx, rec)); const b1 = build(q.state); eq([b1.parts.length, b1.bolts.length], [b0.parts.length, b0.bolts.length], 'it is no steel'); eq(JSON.stringify([...Mk.markParts(b1, {}).partMark]), JSON.stringify([...Mk.markParts(b0, {}).partMark]), 'and changes no mark'); void ifcText;
}
{ // the store: a file is read once, and one that is another is told
  const { createModelStore } = await load('rmod-store.js'), m = new Md.Model(Md.starterState('x')), bytes = enc(gearObj(12)); let reads = 0; const st = createModelStore({ model: () => m, changed() {}, words: (e) => String(e?.key || 'bad'), load: async (b) => { reads++; return R.readRefModel(b); } }), f = { mark: refMark(bytes), hash: '' }, read1 = async (q) => { const end = Date.now() + 60000; while (st.look(q).state === 'wait' && Date.now() < end) await new Promise((r) => setTimeout(r, 5)); return st.look(q).state; };   // until it is read, however long a loaded computer takes
  eq(st.look(f).state, 'none', 'a linked file nobody gave is not here'); st.give(enc('another')); eq(st.look(f).state, 'none', 'another is not taken for it'); st.give(bytes); st.look(f); st.look(f); eq([await read1(f), reads], ['ok', 1], 'the right one is, read once');
  const h = m.refFiles.put(await packFile(enc('not it'))); eq(await read1({ mark: 'ffff', hash: h }), 'bad', 'one that is not the file it names is refused');
}
{ // 50,000 pieces, a million triangles
  const L = []; let n = 0; for (let i = 0; i < 50000; i++) { const x = (i % 100) * 600, y = (((i / 100) | 0) % 50) * 600, z = 5000 + ((i / 5000) | 0) * 700; L.push('o Pipe ' + i); for (let k = 0; k < 6; k++) for (const e of [0, 500]) L.push(`v ${x + e} ${(y + 60 * Math.cos(k * Math.PI / 3)).toFixed(2)} ${(z + 60 * Math.sin(k * Math.PI / 3)).toFixed(2)}`); const f = (k, e) => n + 1 + 2 * (k % 6) + e; for (let k = 0; k < 6; k++) L.push(`f ${f(k, 0)} ${f(k + 1, 0)} ${f(k + 1, 1)} ${f(k, 1)}`); L.push('f ' + [5, 4, 3, 2, 1, 0].map((k) => f(k, 0)).join(' '), 'f ' + [0, 1, 2, 3, 4, 5].map((k) => f(k, 1)).join(' ')); n += 12; }
  const bytes = enc(L.join('\n') + '\n'), t0 = Date.now(), f = read(bytes), t1 = Date.now(); eq([f.n, f.tris], [50000, 1000000], '50,000 pieces and a million triangles'); ok(t1 - t0 < 40000, 'read in time', t1 - t0); const P = G.laid(box0, f); G.hitModel(f, P, [0, 0, 0], [0, 0, 1]); const t2 = Date.now(); let hits = 0; for (let i = 0; i < 200; i++) if (G.hitModel(f, P, [300 * i, 14 * i, 0], [0.1, 0.05, 1])) hits++; ok(Date.now() - t2 < 2000 && hits > 5, '200 picks in a moment', `${Date.now() - t2} ms, ${hits} hits`);
  const t3 = Date.now(), d = compareModels(f, f, { was: { k: 1, up: 'z' }, now: { k: 1, up: 'z' } }); ok(d.same === 50000 && Date.now() - t3 < 10000, 'compared in time', Date.now() - t3);
}
{ // the words the screens use, in the three languages
  const files = fs.readdirSync(APP).filter((f) => /^(rmod|clash)-.*\.js$/.test(f)), used = new Set(files.flatMap((f) => [...fs.readFileSync(path.join(APP, f), 'utf8').matchAll(/'((?:rm|clash)\.[\w.-]*[\w])'(?! \+)/g)].map((m) => m[1]))), langs = ['en', 'es-MX', 'es-ES'].map((l) => [l, strings(l)]), en = langs[0][1], holes = (x) => [...String(x).matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join();
  ok(used.size > 150, 'the words were found', used.size); for (const [l, w] of langs) { eq([...used].filter((k) => !(k in w)), [], 'every word is in ' + l); eq(Object.keys(en).filter((k) => /^rm\.|^clash\.(rule|not|x|rep|state|group|d|book)\./.test(k) && (!(k in w) || holes(w[k]) !== holes(en[k]))), [], 'the same places to fill in, in ' + l); }
  for (const k of ['ifc', 'step', 'step-none', 'step-tree', 'obj', 'stl', 'cut', 'line', 'kind', 'zip', 'xml', 'big', 'empty', 'none', 'pieces', 'tris', 'slow', 'any', 'ifc-version']) ok('rm.err.' + k in en, 'a refusal in words: ' + k);
}
console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
