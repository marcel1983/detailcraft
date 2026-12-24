#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
// module: DetailCraft: rolled members in the files other programs open (IFC, USD, STEP …)
/**
 * test-detailcraft-curve-out.mjs
 *   node bin/test-detailcraft-curve-out.mjs [--build dev]
 * Each file is read back, by the app's own reference model reader too, and compared by volume, by its box and corner by corner with the solid of the drawings.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const APP = path.join(ROOT, 'public_html/assets/apps/detailcraft', args.includes('--build') ? args[args.indexOf('--build') + 1] : 'dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
(await load('i18n.js')).init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const Md = await load('model.js'), { build } = await load('build.js'), Mk = await load('marks.js'), Sp = await load('curve-shape.js'), F = await load('curve-form.js'), { rolledMesh } = await load('curve-mesh.js'), G = await load('geom.js');
const { writeIfc } = await load('ifc.js'), { importIfc } = await load('ifc-import.js'), { readIfc } = await load('rmod-ifc.js'), Rb = await load('rebar.js'), W = await load('ifc/api.js'), { ready } = await load('rmod-bool.js').then((m) => ({ ready: m.ready })).catch(() => ({}));
const api = new W.IfcAPI(); await api.Init(); if (ready) await ready();
let pass = 0, fail = 0;
const ok = (c, m, x = '') => { if (c) pass++; else { fail++; console.log('  FAIL ' + m + (x !== '' ? ' — ' + x : '')); } };
const runs = (...r) => ({ kind: 'runs', runs: r }), bend = (R, a, axis = 'weak', side = 1) => ({ R, a, axis, side }), helix = (R, turn, H, axis = 'weak', side = 1) => ({ kind: 'helix', R, turn, H, axis, side });
const put = (tx, profile, c, at = [100, 200, 3000], o = {}) => tx.addMember({ type: 'beam', profile, material: 'A992', position: 'middle', ...(c.kind === 'helix' ? F.helixAt(c, at, [1, 0, 0]) : Sp.placeAt(c, at, [0.8, 0.6, 0], [0, 0, 1])), curve: c, ...o });
const model = (fn) => { const m = new Md.Model(Md.emptyState('rolled')); let id; m.change('x', (tx) => { id = fn(tx); }); return { m, id, b: build(m.state) }; };
const exportIfc = (st) => { const b = build(st), m = Mk.markParts(b); return writeIfc(st, b, Object.assign(m, { footingMark: new Map() }), Rb.bendingSchedule([]), { now: new Date('2026-12-13T00:00:00Z') }); };
const back = (text) => importIfc(W, api, new TextEncoder().encode(text));
const vol = (P, tris) => { const O = P[0]; return Math.abs(tris.reduce((s, [a, b, c]) => s + G.dot(G.sub(P[a], O), G.cross(G.sub(P[b], O), G.sub(P[c], O))), 0)) / 6; };
const box = (P) => [0, 1, 2].flatMap((i) => [P.reduce((s, p) => Math.min(s, p[i]), Infinity), P.reduce((s, p) => Math.max(s, p[i]), -Infinity)]);
const solid = (part) => { const M = rolledMesh(part), P = M.P.map(([x, u, v]) => G.toWorld({ ...part.frame, bent: undefined }, x, u, v, part.curve.kind ? 0 : part.voff)); return { P, v: vol(P, M.tris), b: box(P) }; };
const off = (a, b) => Math.max(...a.map((v, i) => Math.abs(v - b[i])));

const S1 = runs({ L: 1000 }, bend(3000, 60), bend(2000, 80, 'weak', -1), { L: 500 }), V1 = runs({ L: 700 }, bend(4000, 40, 'strong'), { L: 500 }, bend(5000, 30, 'weak', -1));
const hole = (face, x, y, d, more = {}) => ({ face, x, y, d, ...more });
const CASES = [
  ['an arc between two points, the hard way', (tx) => tx.addMember({ type: 'beam', profile: 'W16x26', start: [0, 0, 3000], end: [8000, 0, 3000], position: 'middle', curve: { rise: 400, axis: 'strong' } })],
  ['an arc between two points by its top, the easy way, turned', (tx) => tx.addMember({ type: 'beam', profile: 'C10x15.3', start: [0, 0, 3000], end: [5000, 3000, 4000], position: 'top', rotation: 30, curve: { rise: -300, axis: 'weak' } })],
  ['an arc between two points with holes and copes', (tx) => { const id = tx.addMember({ type: 'beam', profile: 'W16x26', start: [0, 0, 3000], end: [8000, 0, 3000], position: 'top', curve: { rise: 400, axis: 'weak' } }); tx.addHole(id, hole('web', 2000, 60, 22)); tx.addHole(id, hole('top', 5000, 40, 22, { slot: { run: 30, a: 0 } })); tx.addCut(id, { kind: 'cope', end: 'start', side: 'top', length: 200, depth: 40 }); return id; }],
  ['an arc between two points by its top, the hard way', (tx) => { const id = tx.addMember({ type: 'beam', profile: 'W16x26', start: [0, 0, 3000], end: [5000, 0, 3000], position: 'top', curve: { rise: 1200, axis: 'strong' } }); tx.addHole(id, hole('web', 47, 75, 22)); tx.addCut(id, { kind: 'cope', end: 'end', side: 'bottom', length: 200, depth: 40 }); return id; }],
  ['an arc between two points by its bottom, down', (tx) => tx.addMember({ type: 'beam', profile: 'C10x15.3', start: [0, 0, 3000], end: [5000, 2000, 3000], position: 'bottom', curve: { rise: -900, axis: 'strong' } })],
  ['one bend by its radius and angle', (tx) => put(tx, 'HSS6x4x1/4', runs(bend(3000, 200)))],
  ['four runs in plan', (tx) => put(tx, 'HSS6x4x1/4', S1)],
  ['runs both ways, with holes', (tx) => { const id = put(tx, 'W10x49', V1); tx.addHole(id, hole('web', 1800, 50, 24)); tx.addHole(id, hole('bottom', 4600, -80, 24)); return id; }],
  ['runs with a skewed end, a plumb end and a cope', (tx) => { const id = put(tx, 'W12x26', S1); tx.addCut(id, { kind: 'skew', end: 'start', web: 0, flange: 25, back: 0 }); tx.addCut(id, { kind: 'cope', end: 'end', side: 'top', length: 700, depth: 50 }); return id; }],
  ['a bend with a skewed end', (tx) => { const id = put(tx, 'W12x26', runs(bend(4000, 100, 'strong'))); tx.addCut(id, { kind: 'skew', end: 'end', web: 30, flange: 0, back: 10 }); return id; }],
  ['a plate rolled on the flat', (tx) => put(tx, 'PL10x200', runs(bend(1500, 90, 'strong')))],
  ['a helix', (tx) => put(tx, 'HSS6x4x1/4', helix(1500, 300, 3000))],
  ['a channel in a helix that goes down, with holes and a cope', (tx) => { const id = put(tx, 'C12x20.7', helix(1200, -270, 2500, 'weak', -1)); tx.addHole(id, hole('web', 2000, 40, 20)); tx.addCut(id, { kind: 'cope', end: 'start', side: 'bottom', length: 150, depth: 40 }); return id; }],
  ['a helix with a plumb end', (tx) => { const id = put(tx, 'PL12x300', helix(1500, 180, 1800)); tx.addCut(id, { kind: 'skew', end: 'end', web: 0, flange: 30, back: 0 }); return id; }],
  ['a round tube cut to sit on another', (tx) => { const id = put(tx, 'HSS4.000x0.250', runs({ L: 800 }, bend(1500, 60))); tx.addCut(id, { kind: 'saddle', end: 'start', d: 168, angle: 90, turn: 0, offset: 0, shift: 0, gap: 0 }); return id; }],
];
console.log('IFC: the shape, read by another reader and by the import');
for (const [name, fn] of CASES) {
  const { m, id, b } = model(fn), p = b.byId.get(id), A = solid(p), text = exportIfc(m.state);
  ok(!/[(,]-?(NaN|Infinity|undefined)/.test(text), name + ': no bad number', (text.match(/.{60}[(,]-?(NaN|Infinity|undefined).{30}/) || [''])[0]); ok(exportIfc(m.state) === text, name + ': twice the same file');
  ok(/'RolledShape'/.test(text) && /'DevelopedLength'/.test(text) && /'RollChord'/.test(text) && /'RollRise'/.test(text) && (p.curve.kind === 'helix' ? /'HelixRadius'/ : /'RollRadius'/).test(text), name + ': radius, chord, rise and developed length are said');
  ok(/IFCREVOLVEDAREASOLID/.test(text) === !(p.curve.kind === 'helix' || /tube cut/.test(name)), name + ': turned about an axis, or a mesh');
  const flat = readIfc(new TextEncoder().encode(text)), pos = flat.pos || flat.positions, P = []; for (let i = 0; pos && i < pos.length; i += 3) P.push([0, 1, 2].map((k) => pos[i + k] + flat.origin[k]));
  if (!P.length) { ok(false, name + ': read as a reference model', Object.keys(flat).join()); continue; }
  const idx = flat.idx || flat.index, T = []; for (let i = 0; i < idx.length; i += 3) T.push([idx[i], idx[i + 1], idx[i + 2]]);
  const v = vol(P, T), B = box(P);
  ok(!(flat.notes?.length), name + ': nothing the reader could not show', JSON.stringify(flat.notes)); ok(Math.abs(v / A.v - 1) < 0.012, name + ': the volume read', (v / A.v).toFixed(5)); ok(off(B, A.b) < 1.5, name + ': the box read', off(B, A.b).toFixed(2));
  const r = await back(text), s = r.state, q = s.members[0];
  ok(s.members.length === 1 && q?.curve, name + ': comes in as one rolled member', JSON.stringify(r.report.notConverted ?? r.report)); if (!q?.curve) continue;
  const src = m.state.members.find((x) => x.id === id), p2 = build(s).byId.get(q.id), C = solid(p2);
  ok(q.profile === src.profile, name + ': the section', q.profile); ok(Math.abs(C.v / A.v - 1) < 2e-4, name + ': the volume after the round trip', (C.v / A.v).toFixed(6)); ok(off(C.b, A.b) < 0.3, name + ': the box after the round trip', off(C.b, A.b).toFixed(3));
  ok(p2.holes.length === p.holes.length && p2.holes.every((h, i) => ['x', 'y', 'd'].every((k) => Math.abs(h[k] - p.holes[i][k]) < 0.05) && h.face === p.holes[i].face && !!h.slot === !!p.holes[i].slot), name + ': the holes', JSON.stringify([p.holes, p2.holes]));
  ok(q.cuts.length === src.cuts.length && !r.report.notConverted?.length, name + ': the cuts', JSON.stringify([src.cuts, q.cuts, r.report.notConverted, r.report.warnings]));
  if (!src.cuts.some((c) => c.kind !== 'cope')) ok(JSON.stringify(q.curve) === JSON.stringify(src.curve) && q.position === src.position, name + ': the same curve', JSON.stringify([src.curve, q.curve]));
}
console.log('IFC: files of others, and files that are not what they say');
{
  const strip = (x) => x.replace(/'RolledShape'/g, "'Other'"), one = (fn) => { const { m, b, id } = model(fn); return { m, p: b.byId.get(id), text: exportIfc(m.state) }; }, why = (r) => JSON.stringify(r.report.notConverted);
  for (const i of [0, 3, 6, 7, 8, 10]) {
    const [name, fn] = CASES[i], { p, text } = one(fn), r = await back(strip(text)), q = r.state.members[0], C = q?.curve && solid(build(r.state).byId.get(q.id)), A = solid(p);
    ok(C && Math.abs(C.v / A.v - 1) < 3e-4 && off(C.b, A.b) < 0.3 && !r.report.notConverted?.length, name + ', without our definition: read from the solids', C ? (C.v / A.v).toFixed(6) + ' ' + off(C.b, A.b).toFixed(3) : why(r));
    ok(q.cuts.length === one(fn).m.state.members[0].cuts.length, name + ', without our definition: its cuts', JSON.stringify(q.cuts));
  }
  const four = one(CASES[6][1]).text, body = four.match(/IFCSHAPEREPRESENTATION\((#\d+),'Body','SweptSolid',\(([^)]*,[^)]*)\)/), swapped = strip(four).replace(body[2], body[2].split(',').reverse().join(','));
  let r = await back(swapped); ok(r.state.members[0]?.curve?.runs?.length === 4, 'the runs in another order in the file', why(r));
  r = await back(four.replace(body[2], body[2].split(',').filter((_, i) => i !== 1).join(','))); ok(!r.state.members.length && /one smooth line/.test(why(r)), 'a run missing: said, not guessed', why(r));
  r = await back(four.replace(/\\?"R\\?":3000/, '"R":3300')); ok(r.state.members[0]?.curve?.runs?.[1].R === 3000, 'a definition that says another radius than the solids: the solids are right', JSON.stringify(r.state.members[0]?.curve));
  const hx = one(CASES[11][1]).text;
  r = await back(strip(hx)); ok(!r.state.members.length && r.report.notConverted.length === 1, 'a helix without our definition is told as left out', why(r));
  for (const [what, a, b] of [['another radius', '"R":1500', '"R":1510'], ['another turn', '"turn":300', '"turn":290'], ['no number', '"H":3000', '"H":"x"'], ['another section', "'HSS6x4x1/4'),$)", "'W12x26'),$)"], ['a broken text', '{"v":1', '{"v"1']]) { const t2 = hx.replaceAll(a, b); ok(t2 !== hx, 'changed: ' + what); r = await back(t2); ok(!r.state.members.length && r.report.notConverted.length >= 1, 'a helix whose definition says ' + what + ' is not taken', why(r)); }
  const two = await back(one((tx) => tx.addMember({ type: 'beam', profile: 'W12x26', start: [0, 0, 0], end: [5000, 0, 0], position: 'middle' })).text); ok(two.state.members.length === 1 && !two.state.members[0].curve, 'a straight member is what it was');
}
console.log('Other files and other places');
{
  const { steelUsd } = await load('usd-detailcraft.js'), { readUsda } = await load('usd/usda-read.js'), { kissFile } = await load('kiss.js'), { outItems } = await load('xch-out.js'), Cp = await load('curve-part.js'), Lf = await load('load-fit.js'), Er = await load('erection.js'), Bh = await load('bolt-holes.js'), Lj = await load('loose-joints.js'), Wp = await load('work-plane.js'), Pr = await load('problems-detailcraft.js'), Cm = await load('clash-mesh.js'), Pc = await load('pc-check.js'), { rolledPoint, dirAt } = await load('curve.js'), { outlineOf } = Pc;
  for (const i of [0, 2, 3, 7, 11]) {
    const [name, fn] = CASES[i], { m, id, b } = model(fn), p = b.byId.get(id), mk = Mk.markParts(b), M = rolledMesh(p, { holes: false }), W = M.P.map(([x, u, v]) => G.toWorld({ ...p.frame, bent: undefined }, x, u, v, p.curve.kind ? 0 : p.voff)), v0 = vol(W, M.tris);
    const usd = String(steelUsd(b, mk, { format: 'usda' }).data?.toString?.() ?? ''), text = /def/.test(usd) ? usd : new TextDecoder().decode(steelUsd(b, mk, { format: 'usda' }).data), pts = [...text.match(/point3f\[\] points = \[([^\]]*)\]/)[1].matchAll(/\(([^)]*)\)/g)].map((q) => q[1].split(',').map((x) => Number(x) * 1000)), ix = text.match(/int\[\] faceVertexIndices = \[([^\]]*)\]/)[1].split(',').map(Number), T = []; for (let k = 0; k < ix.length; k += 3) T.push(ix.slice(k, k + 3));
    ok(Math.abs(vol(pts, T) / v0 - 1) < 1e-3 && off(box(pts), box(W)) < 0.1, name + ': the USD mesh is the rolled piece', (vol(pts, T) / v0).toFixed(6) + ' ' + off(box(pts), box(W)).toFixed(3));
    const k = kissFile(m.state, b, mk, { date: new Date('2026-12-13T00:00:00Z') }).text; ok(/, rolled|; rolled| rolled,/.test(k) && k.includes(',' + (p.curve.dev ?? p.length).toFixed(2) + ','), name + ': the KISS line has the length of the bar and says it is rolled', k.split('\n').find((l) => l.startsWith('D,')));
    const left = outItems(b, mk); ok(!left.items.length && left.left.rolled.length === 1, name + ': left out of SDNF and CIS/2, and told');
    // the middle of the steel, from its volume
    const O = W[0]; let vv = 0, c = [0, 0, 0]; for (const [x, y, z] of M.tris) { const q = G.dot(G.sub(W[x], O), G.cross(G.sub(W[y], O), G.sub(W[z], O))); vv += q; for (let a = 0; a < 3; a++) c[a] += q * (W[x][a] + W[y][a] + W[z][a] + O[a]) / 4; } c = c.map((q) => q / vv);
    const mid = Cp.rolledMiddle(p); ok(G.len(G.sub(mid, c)) < 40, name + ': its middle is where its steel is', G.len(G.sub(mid, c)).toFixed(1));
    const lift = Er.picks(m.state, b, mk)[0]; ok(G.len(G.sub(lift.cg, mid)) < Math.max(5, Math.abs(p.voff || 0) + 1), name + ': the lift is taken there too', G.len(G.sub(lift.cg, mid)).toFixed(2));
    ok(G.len(G.sub(Pr.anchorOf(m.state, { kind: 'member', id }), mid)) < 6000 && Cp.partLine(p).nearest(Pr.anchorOf(m.state, { kind: 'member', id })).u ** 2 < 0.01, name + ': a problem is pointed out on its steel');
    const L = Lf.outlineOf({ id, parts: [id] }, b), f = p.frame, ext = [f.x, f.u, f.v].map((a) => { const q = W.map((w) => G.dot(w, a)); return Math.max(...q) - Math.min(...q); }); ok(['l', 'w', 'h'].every((q, j) => Math.abs(L[q] - ext[j]) < 1), name + ': on a truck it takes the room it really takes', JSON.stringify([L, ext]));
    const all = Cm.ourPieces(m.state, b, {}), piece = all.get(0), A = piece.around(); ok(Math.abs(A.hi - (p.curve.dev ?? p.length)) < 0.01, name + ': its way along is the bar');
    for (const s of [0.2, 0.5, 0.8]) { const S = Cp.partLine(p).at(A.hi * s), [t2, u, v] = A.at(G.add(S.p, G.add(G.mul(S.u, 7), G.mul(S.v, -9)))); ok(Math.abs(t2 - A.hi * s) < 0.01 && Math.abs(u - 7) < 0.01 && Math.abs(v + 9) < 0.01, name + ': a point beside it is measured from its line'); }
    void outlineOf;
  }
  // a cloud of points in the steel of an arc, and points on its chord, where there is none
  { const { m, b, id } = model(CASES[0][1]), p = b.byId.get(id), piece = Cm.ourPieces(m.state, b, {}).get(0), on = [], chord = [], S = Cp.partLine(p); for (let i = 1; i < 40; i++) { on.push(G.add(S.at(S.dev * i / 40).p, G.mul(S.at(S.dev * i / 40).v, 120))); chord.push([8000 * i / 40, 0, 3000]); }
    const C = (list) => ({ forBox: (lo, hi, f) => list.forEach((q, i) => { if (q.every((v, k) => v >= lo[k] && v <= hi[k])) f(...q, i); }), at: (i) => list[i], flat: { n: list.length } }), run = (g) => { for (;;) { const r = g.next(); if (r.done) return r.value; } };
    const hit = run(Pc.hitsOf(piece, C(on), { kind: 'touch', gap: 10 })), no = run(Pc.hitsOf(piece, C(chord.slice(8, 30)), { kind: 'touch', gap: 10 })); ok(hit?.n === on.length && Math.abs(hit.d) > 40, 'scan points inside a rolled beam are a clash, as deep as they are in its outline', JSON.stringify(hit)); ok(!no, 'scan points on the line between its ends are none', JSON.stringify(no)); }
  // holes: a bolt through one, on an arc between two points and on runs
  for (const i of [2, 3, 7]) { const { m, id, b } = model(CASES[i][1]), p = b.byId.get(id), h = p.holes[0], s = Cp.holeSeat(p, h), D = dirAt(p, h.x); ok(G.len(G.sub(s.at, rolledPoint(p, h.x, 0, h.y))) < 0.01 && Math.abs(G.dot(s.way, D.u)) > 0.9999, 'a hole is where the bend puts it');
    m.change('bolt', (tx) => tx.addBolt({ d: 20, length: 60, grade: 'A325', kind: 'BOLT', head: G.sub(s.at, G.mul(s.way, 20)), axis: s.way })); ok(Bh.boltsWith(m.state, new Set([id])).length === 1, 'the bolt in it goes with the member'); const J = Lj.looseJoints(build(m.state), Mk.markParts(build(m.state))); ok(Array.isArray(J), 'its joint is read', JSON.stringify(J).slice(0, 200)); }
  // work planes on its faces
  { const { b, id } = model((tx) => put(tx, 'HSS6x4x1/4', S1)), p = b.byId.get(id), W = Cp.partLine(p), S = W.at(1800), side = Wp.facePlane(p, G.add(S.p, G.mul(S.u, p.profile.width / 2))), top = Wp.facePlane(p, G.add(S.p, G.mul(S.v, p.profile.depth / 2))), end = Wp.facePlane(p, G.add(W.at(0).p, G.mul(S.v, 5)));
    ok(!side.why && side.round && Math.abs(Math.abs(G.dot(side.n, S.u)) - 1) < 1e-6 && Math.abs(G.dot(side.n, G.sub(side.o, S.p))) - p.profile.width / 2 < 0.01, 'a curved face: a plane that touches it where one clicked', JSON.stringify(side)); ok(!top.why && !top.round && Math.abs(top.n[2]) > 0.9999 && Math.abs(top.o[2] - (3000 + p.profile.depth / 2)) < 0.01, 'the flat face of a bend in plan is one plane', JSON.stringify(top)); ok(!end.why && Math.abs(Math.abs(G.dot(end.n, W.at(0).x)) - 1) < 1e-6 && Math.abs(G.dot(end.n, G.sub(end.o, W.at(0).p))) < 0.01, 'its end', JSON.stringify(end)); }
}
console.log('IFC: ends that fall past the last bend, round sections and tight turns');
{
  const skew = (end, web, flange) => ({ kind: 'skew', end, web, flange, back: 0 });
  for (const [what, profile, curve, cuts, near] of [
    ['a bend cut square to its chord', 'L4x4x3/8', { kind: 'runs', runs: [bend(3690, 17, 'weak'), { L: 1800 }], chordCut: 'both' }, [], 0.6],
    ['three bends, the end square to the chord', 'HSS4.000x0.250', { kind: 'runs', runs: [bend(2113, 13, 'strong', -1), bend(1906, 29), bend(3962, 28)], chordCut: 'end' }, [], 0.6],
    ['four bends coped at an end past the last one', 'W16x26', { kind: 'runs', runs: [bend(3173, 32, 'strong'), bend(5190, 8, 'strong'), bend(5029, 21, 'strong', -1), bend(3941, 13)], chordCut: 'both' }, [{ kind: 'cope', end: 'end', side: 'bottom', length: 245, depth: 30 }], 0.6],
    ['a round tube round a helix, cut on the slant', 'HSS4.000x0.250', { kind: 'helix', R: 1985, turn: 129, H: 3413, axis: 'weak', side: 1 }, [skew('start', -2, -8)], 0.6],
    ['a tee round a tight helix', 'WT8x25', { kind: 'helix', R: 1399, turn: 299, H: 2537, axis: 'strong', side: 1 }, [], 0.6],
    ['an old arc, one end on the slant', 'W16x26', { rise: 1220, axis: 'weak' }, [skew('start', -31, 0)], 5],
    ['an old arc the hard way', 'W16x26', { rise: -747, axis: 'strong' }, [skew('start', 29, 0)], 5],
  ]) {
    const { m, id, b } = model((tx) => { const a = curve.kind ? put(tx, profile, curve) : tx.addMember({ type: 'beam', profile, material: 'A992', position: 'middle', start: [0, 0, 3000], end: [7000, 0, 3000], curve }); for (const c of cuts) tx.addCut(a, c); return a; });
    const A = solid(b.byId.get(id)), text = exportIfc(m.state), f = readIfc(new TextEncoder().encode(text)), P = [], T = []; for (let i = 0; i < f.pos.length; i += 3) P.push([0, 1, 2].map((k) => f.pos[i + k] + f.origin[k])); for (let i = 0; i < f.idx.length; i += 3) T.push([f.idx[i], f.idx[i + 1], f.idx[i + 2]]);
    ok(Math.abs(vol(P, T) / A.v - 1) < 0.01 && off(box(P), A.b) < 2.5, what + ': the file holds the same steel', (vol(P, T) / A.v).toFixed(4) + ' ' + off(box(P), A.b).toFixed(2));
    const r = await back(text), q = r.state.members[0]; ok(q?.curve && !r.report.notConverted.length && r.report.warnings.length === (curve.kind ? 0 : 1) && r.report.warnings.every((x) => /before they were rolled: 1\. .* up to \d+\.\d mm off/.test(x)), what + ': comes back whole, and an end that was no plane is told', JSON.stringify([r.report.notConverted, r.report.warnings]));
    if (q) { const C = solid(build(r.state).byId.get(q.id)); ok(Math.abs(C.v / A.v - 1) < 2e-3 && off(C.b, A.b) < near, what + ': as it was', (C.v / A.v).toFixed(5) + ' ' + off(C.b, A.b).toFixed(2)); }
  }
}
console.log('Sections and views');
{
  const Uv = await load('user-views.js'), Dw = await load('drawings.js'), Cx = await load('sheet-context.js'), { partSolid } = await load('solidview.js'), { markFootings } = await load('marks.js');
  const { m, id } = model((tx) => { const a = tx.addMember({ type: 'beam', profile: 'W12x26', material: 'A992', start: [0, 3000, 4000], end: [8000, 3000, 4000], position: 'top', curve: { rise: 500, axis: 'weak' } }); tx.addHole(a, hole('web', 4000, 40, 22)); tx.addHole(a, hole('top', 4000, 40, 22)); tx.setLevels([{ name: 'L1', z: 0 }, { name: 'L2', z: 4000 }]); tx.setGrids({ x: [{ label: '1', at: 0 }, { label: '2', at: 8000 }], y: [{ label: 'A', at: 3000 }] }); return a; });
  const b = build(m.state), k = Mk.markParts(b, {}); k.footingMark = markFootings(m.state.footings, {}); const set = Dw.drawingSet(m.state, b, k, { date: '2026-01-01' }), plan = set.sheets.find((q) => q.id === 'plan:L2'), V = plan?.views?.[0], c = { state: m.state, built: b, marks: k, recs: Cx.recordsOf(m.state, k), kit: Dw.KIT };
  ok(V, 'a plan to cut');
  // the cut across the middle of the beam: straight up the sheet at the middle of its box, where the arc runs along x
  const mid = (V.box.x0 + V.box.x1) / 2; let area = 0, view = null; for (let i = 0; i <= 40 && !view?.ok; i++) { const x = mid + (i % 2 ? -1 : 1) * i; const v = Uv.resolveView(Uv.newSection(plan, V.id, [[x, V.box.y1 + 5], [x, V.box.y0 - 5]], 1, { name: 'A', depth: 200, on: 'views:1' }, c), c); if (v.ok) view = v; }
  ok(view?.ok && view.parts.length === 1, 'a section through a rolled beam', JSON.stringify(view?.why || view)?.slice(0, 200));
  if (view?.ok) { const segs = Uv.cutOf(partSolid(view.parts[0]), view); area = Uv.hatchCut(segs, 0.5).reduce((s, [p, q]) => s + Math.hypot(q[0] - p[0], q[1] - p[1]), 0) * 0.5 * Math.SQRT1_2; const p = b.byId.get(id) ; ok(Math.abs(area / p.profile.area - 1) < 0.05, 'the cut is its section', (area / p.profile.area).toFixed(3)); const w = segs.flat().map(([x, y]) => G.add(view.o, G.add(G.mul(view.R, x), G.mul(view.U, y))))[0]; ok(w[1] > 3300 && w[1] < 3620, 'where the arc is and not on the line between its ends', JSON.stringify(w)); }
}
console.log(`detailcraft curved members, files: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
