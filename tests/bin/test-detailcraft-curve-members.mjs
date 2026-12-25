#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-curve-members.mjs — members rolled to several runs or a helix, through the app: the file, turned and mirrored, connections at their ends and along them, marks and hands, the bar as cut
 * (shop drawing, NC, lists), trimmed, split and joined, the form, drawings, clash, STEP, sharing, comparing, merging, untrusted files, and a model without one.
 *   node bin/test-detailcraft-curve-members.mjs
 *
 * What a connection makes is held against the same connection on the straight member that touches the piece there. Volumes: the section's area times the length of the line its middle
 * runs on (Pappus), a corner of the section left out by the profile's own tables.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const APP = path.join(ROOT, 'public_html/assets/apps/detailcraft/dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
const words = (l) => JSON.parse(fs.readFileSync(path.join(APP, 'lang/' + l + '.json'), 'utf8')), I18n = await load('i18n.js'); I18n.init({ strings: words('en') });
const Md = await load('model.js'), { build } = await load('build.js'), { markParts } = await load('marks.js'), Sp = await load('curve-shape.js'), F = await load('curve-form.js'), { rolledPoint } = await load('curve.js'), Cn = await load('connections.js'), Ed = await load('edit-members.js'), Tr = await load('transform.js');
const Sh = await load('shop.js'), Nc = await load('nc1.js'), D = await load('drawings.js'), Rp = await load('report.js'), Cl = await load('clash.js'), St = await load('step-part.js'), { volumeOf } = await load('step-solid.js'), { getProfile } = await load('profiles.js'), { picks } = await load('erection.js');
const { copyClip, readClip, pasteInto } = await load('clipboard.js'), Live = await load('live.js'), Di = await load('cmp-diff.js'), Me = await load('cmp-merge.js'), { olderModel } = await load('older-copy.js'), { partSolid } = await load('solidview.js');

let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL ' + m); } };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m + ': ' + JSON.stringify(a) + ', not ' + JSON.stringify(b));
const near = (a, b, e, m) => ok(Math.abs(a - b) <= e, m + ': ' + a + ', not ' + b);
const dist = (a, b) => Math.hypot(...a.map((v, i) => v - b[i]));
const runs = (...r) => ({ kind: 'runs', runs: r }), bend = (R, a, axis = 'weak', side = 1) => ({ R, a, axis, side }), helix = (R, turn, H, axis = 'weak', side = 1) => ({ kind: 'helix', R, turn, H, axis, side });
const S1 = runs({ L: 1000 }, bend(3000, 60), bend(2000, 80, 'weak', -1), { L: 500 }), V1 = runs({ L: 700 }, bend(4000, 40, 'strong'), { L: 500 }, bend(5000, 30, 'weak', -1)), H1 = helix(1500, 200, 2400);
const put = (tx, profile, c, at = [100, 200, 3000], o = {}) => tx.addMember({ type: 'beam', profile, material: 'A992', position: 'middle', ...(c.kind === 'helix' ? F.helixAt(c, at, [1, 0, 0]) : Sp.placeAt(c, at, [1, 0, 0], [0, 0, 1])), curve: c, ...o });
const model = (f) => { const m = new Md.Model(); let out; m.change('x', (tx) => { out = f(tx); }); return { m, out }; };
const steelAt = (p, x, u, v) => (p.curve ? rolledPoint(p, x, u, v) : p.frame.o.map((q, i) => q + p.frame.x[i] * x + p.frame.u[i] * u + p.frame.v[i] * (v + (p.voff || 0))));
const holesOf = (m) => build(m.state).parts.flatMap((p) => p.holes.map((h) => steelAt(p, h.x, 0, h.y))), apart = (a, b) => Math.max(...a.map((p) => Math.min(...b.map((q) => dist(p, q)))));
const says = (f) => { try { f(); return ''; } catch (e) { return e.message; } };

console.log('the file; turned, mirrored');
for (const profile of ['W16x26', 'C10x20', 'L4x4x1/4', 'L6x4x3/8', 'HSS6x4x1/4', 'HSS4.000x0.250', 'WT7x21.5']) for (const [name, c] of [['s', S1], ['two planes', V1], ['helix', H1]]) for (const [how, xf] of [['mirrored', Tr.mirrorXf([0, 0], [300, 1000])], ['turned in plan', Tr.rotateXf([10, 20], 37)], ['turned about a line', Tr.rotateAxisXf([0, 0, 0], [1, 1, 0.4], 50)]]) {
  const { m, out: id } = model((tx) => { const q = put(tx, profile, c); tx.addHole(q, { face: 'web', x: 600, y: 20, d: 18 }); return q; }), p = build(m.state).byId.get(id), P = [[600, 30, 20], [2500, -20, 10]], want = P.map((q) => Tr.applyPt(xf, rolledPoint(p, ...q)));
  near(p.length, Sp.lineOfMember(m.member(id)).dev, 1e-9, 'as long as its line'); near(p.weight, p.profile.mass * p.length / 1000, 1e-6, 'weighed by it');
  m.change('t', (tx) => Tr.transformRefs(tx, tx.s, [{ kind: 'member', id }], xf)); const b = build(m.state), q = b.byId.get(id), text = m.toJSON(), back = Md.readModel(text);
  const err = Math.min(...[1, -1].flatMap((i) => [1, -1].flatMap((j) => [0, 1].flatMap((r) => [0, 1].map((w) => Math.max(...P.map(([x, u, v], k) => dist(rolledPoint(q, r ? q.length - x : x, i * (w ? v : u), j * (w ? u : v)), want[k]))))))));
  ok(err < 0.01 && !b.problems.length, profile + ' ' + name + ' ' + how + ': the steel goes where the change puts it: ' + err); ok(JSON.parse(text).version === 14 && !back.warnings.length && JSON.stringify(back.state.members) === JSON.stringify(m.state.members), 'version 14, read back the same');
}
{
  const { m, out: id } = model((tx) => put(tx, 'W16x26', S1)), was = m.toJSON(); m.change('s', (tx) => tx.updateMember(id, { curve: null })); eq(JSON.parse(m.toJSON()).version, 2, 'made straight: the old file version'); m.undo(); eq(JSON.stringify(m.state.members), JSON.stringify(JSON.parse(was).members), 'undo');
  const no = (patch) => says(() => m.change('n', (tx) => tx.updateMember(id, patch))); ok(/mm from its start/.test(no({ end: [1, 2, 3] })) && /middle of its section/.test(no({ position: 'top' })) && no({ camber: 10 }) && no({ curve: runs(bend(60, 90)) }), 'refused, in words'); eq(JSON.stringify(m.state.members), JSON.stringify(JSON.parse(was).members), 'and left as it was');
  const evil = (curve) => { const j = JSON.parse(was); j.members[0].curve = curve; const r = Md.readModel(JSON.stringify(j)); return [!!r.state.members[0].curve, r.warnings.length]; };
  for (const c of [{ kind: 'runs', runs: 'x' }, { kind: 'runs', runs: [{ R: '<b>', a: 1 }] }, runs({ L: 1e300 }, bend(1, 1)), helix(1e9, 90, 1), { ...S1, runs: S1.runs.slice(1) }, runs(...Array(5000).fill(bend(1e5, 1)))]) eq(evil(c), [false, 1], 'a bad curve in a file: straight, and said');
  const { m: d } = model((tx) => put(tx, 'W16x26', S1, [0, 0, 0], { chordCut: 1 })); ok(!JSON.stringify(d.state.members).includes('chordCut'), 'what is not known is not kept');
}

console.log('connections: as on the straight member that touches it');
{
  const at = (cv, type, curved) => {
    const { m, out } = model((tx) => { const p = Sp.placeAt(cv, [0, 0, 3000], [1, 0, 0], [0, 0, 1]), M = { type: 'beam', profile: 'W16x26', position: 'middle', ...p, curve: cv }, t = Sp.seenAt(M, 'end'), d = t.end.map((v, i) => t.start[i] - v); return { c: tx.addMember({ type: 'column', profile: 'W10x49', start: [p.end[0], p.end[1], 0], end: [p.end[0], p.end[1], 4500], rotation: Math.atan2(d[1], d[0]) * 180 / Math.PI }), b: tx.addMember(curved ? M : { type: 'beam', profile: 'W16x26', position: 'middle', start: t.start, end: t.end, rotation: t.rotation }) }; });
    eq(Cn.findBeamEnds(m.state, [out.b]).map((j) => [j.end, j.face]), [['end', 'flange']], 'its end is found at the column'); m.change('c', (tx) => tx.addConnection({ type, beam: out.b, end: 'end', column: out.c })); const b = build(m.state), p = b.byId.get(out.b);
    return { b, made: [...b.bolts.map((q) => q.head), ...b.parts.filter((q) => q.conn).flatMap((q) => [q.start, q.end])], holes: p.holes.map((h) => steelAt(p, h.x, 0, h.face === 'web' ? h.y : 0)).sort((q, r) => q[2] - r[2]) };
  };
  for (const [name, cv, most] of [['a straight end', runs({ L: 600 }, bend(6000, 50), { L: 600 }), 1e-3], ['a bent end', runs(bend(6000, 50)), 4]]) for (const type of ['endplate', 'sheartab', 'clipangle', 'tee']) {
    const a = at(cv, type, true), b = at(cv, type, false); ok(a.made.length === b.made.length && apart(a.made, b.made) < 1e-3, name + ', ' + type + ': the same pieces and bolts'); ok(a.holes.length === b.holes.length && (!a.holes.length || apart(a.holes, b.holes) < most), 'its holes at them'); eq(a.b.problems.some((p) => /curves \d+ mm away/.test(p.text)), most > 1 && type !== 'endplate', 'and what does not fit is said');
  }
  const { m, out } = model((tx) => { const cv = runs(bend(6000, 50)), g = put(tx, 'W16x26', cv, [0, 0, 3000]), W = Sp.lineOfMember(tx.s.members[0]), q = W.at(2000); return { g, W, b: tx.addMember({ type: 'beam', profile: 'W12x19', position: 'middle', start: q.p, end: q.p.map((v, i) => v - q.u[i] * 3000) }) }; });
  eq(Cn.findGirderJoints(m.state).map((j) => [j.beam, j.end, j.column, j.face]), [[out.b, 'start', out.g, 'web']], 'a beam that comes in square to a curved girder is found'); m.change('c', (tx) => tx.addConnection({ type: 'clipangle', beam: out.b, end: 'start', column: out.g }));
  const b = build(m.state), g = b.byId.get(out.g), xs = g.holes.map((h) => h.x); ok(g.holes.length === 6 && Math.abs(Math.min(...xs) + Math.max(...xs) - 4000) < 0.5, 'its holes are 2000 along it: ' + xs);
  ok(apart(g.holes.map((h) => steelAt(g, h.x, 0, h.y)), b.bolts.map((q) => q.head)) < 40, 'every hole at a bolt (the others go through the beam)');
  const col = model((tx) => { const c = runs(bend(3000, 90, 'strong')), id = tx.addMember({ type: 'column', profile: 'HSS6x6x3/8', position: 'middle', ...Sp.placeAt(c, [0, 9000, 0], [0, 0, 1], [0, 1, 0]), curve: c }); tx.addConnection({ type: 'baseplate', column: id, params: {} }); return id; }), cb = build(col.m.state), cp = cb.byId.get(col.out);
  eq(cb.problems.map((p) => p.text), [], 'a base plate at a bent foot'); for (const [u, v] of [[70, 70], [-70, 70], [70, -70], [-70, -70]]) near(rolledPoint(cp, 0, u, v)[2], rolledPoint(cp, 0, 0, 0)[2], 1e-6, 'its foot is cut level');
  const sp = model((tx) => { const id = put(tx, 'W16x26', S1, [0, 0, 3000]), t = Sp.seenAt(tx.s.members[0], 'end'), l = dist(t.start, t.end), e = tx.s.members[0].end; return [id, tx.addMember({ type: 'beam', profile: 'W16x26', position: 'middle', start: e, end: e.map((v, i) => v + (t.end[i] - t.start[i]) / l * 3000) })]; });
  eq(Cn.findSplices(sp.m.state).map((s) => [s.a, s.aEnd, s.b, s.bEnd]), [[sp.out[0], 'end', sp.out[1], 'start']], 'a splice where a straight one goes on from it');
}

console.log('ends');
{
  const cut = (chordCut) => { const c = { ...runs(bend(3000, 90, 'strong')), ...(chordCut ? { chordCut } : {}) }, { m, out } = model((tx) => put(tx, 'W16x26', c, [0, 0, 0])), p = build(m.state).byId.get(out), M = m.member(out), x = M.end.map((v, i) => (v - M.start[i]) / dist(M.start, M.end)), off = (end) => [-190, 190].map((v) => rolledPoint(p, end ? p.length : 0, 0, v)).map((q) => q.reduce((s, w, i) => s + (w - M[end ? 'end' : 'start'][i]) * x[i], 0)); return { p, start: off(0), end: off(1) }; };
  const a = cut(null), b = cut('both'); ok(Math.abs(a.start[0] - a.start[1]) > 200, 'square to the piece'); for (const v of [...b.start, ...b.end]) near(v, 0, 1e-6, 'or to the line between its ends'); ok(b.p.length > a.p.length, 'the bar is longer for it');
  near(volumeOf(St.partSolid(b.p).facets) / b.p.profile.area / a.p.length, 1, 0.003, 'the steel left is that of its line');
}

console.log('marks');
{
  const two = (profile, a, b, ha, hb) => { const { m, out } = model((tx) => [a, b].map((c, i) => { const id = put(tx, profile, c, [0, i * 9000, 3000]), h = [ha, hb][i]; if (h) tx.addHole(id, { face: 'web', y: 0, d: 18, x: h }); return id; })), k = markParts(build(m.state)); return k.partMark.get(out[0]) === k.partMark.get(out[1]); };
  const W = 'W16x26', C = 'C10x20', T = 'HSS4.000x0.250', s = runs({ L: 1000 }, bend(3000, 40), { L: 300 }), other = runs({ L: 1000 }, bend(3000, 40, 'weak', -1), { L: 300 }), back = (c) => ({ kind: 'runs', runs: [...c.runs].reverse() }), K = (x, y) => runs(bend(3000, 40, 'weak', x), bend(3000, 40, 'strong', y)), dev = 1300 + 3000 * 40 * Math.PI / 180;
  for (const [say, a, b] of [['the same', [W, s, s], true], ['drawn from its other end', [W, s, back(s)], true], ['a beam rolled to its other side', [W, s, other], true], ['another radius', [W, s, runs({ L: 1000 }, bend(3100, 40), { L: 300 })], false], ['a channel toes out and in', [C, s, other], false], ['a channel from its other end', [C, s, back(s)], true],
    ['bent in two planes: left and right', [W, K(1, 1), K(-1, 1)], false], ['turned over', [W, K(1, 1), K(-1, -1)], true], ['from its other end', [W, K(1, 1), runs(bend(3000, 40, 'strong'), bend(3000, 40, 'weak', -1))], true], ['a tube, the same', [T, K(1, 1), runs(bend(3000, 40, 'strong'), bend(3000, 40, 'weak', -1))], true], ['a tube, the other hand', [T, K(1, 1), K(-1, 1)], false],
    ['a helix, the hands', [W, H1, helix(1500, -200, 2400)], false], ['a tube\'s, the hands', [T, H1, helix(1500, -200, 2400)], false], ['going down is the same piece', [C, H1, helix(1500, -200, -2400)], true], ['a helix of a channel, toes in', [C, H1, helix(1500, 200, 2400, 'weak', -1)], false], ['a tube has no sides', [T, H1, helix(1500, 200, 2400, 'strong', -1)], true],
    ['a hole', [W, s, back(s), 500, dev - 500], true], ['a hole elsewhere', [W, s, s, 500, 530], false]]) eq(two(...a), b, say);
  for (const profile of [W, C, T, 'L6x4x3/8']) { const { m, out } = model((tx) => { const id = put(tx, profile, H1), q = put(tx, profile, H1), r = put(tx, profile, H1); Tr.transformRefs(tx, tx.s, [{ kind: 'member', id: q }], Tr.mirrorXf([0, -9000], [1000, -9000])); Tr.transformRefs(tx, tx.s, [{ kind: 'member', id: r }], Tr.rotateXf([0, 9000], 77)); return [id, q, r]; }), k = markParts(build(m.state)), n = out.map((id) => k.partMark.get(id)); ok(n[0] === n[2] && n[0] !== n[1], profile + ': mirrored is the other hand, turned is the same: ' + n); }
}

console.log('the bar as cut');
{
  const { m, out } = model((tx) => { const a = put(tx, 'W16x26', V1), b = put(tx, 'C10x20', H1, [9000, 0, 0]), c = tx.addMember({ type: 'column', profile: 'HSS6x6x3/8', position: 'middle', ...Sp.placeAt(runs(bend(3000, 90, 'strong')), [0, 9000, 0], [0, 0, 1], [0, 1, 0]), curve: runs(bend(3000, 90, 'strong')) }); tx.addHole(a, { face: 'web', x: 2500, y: 30, d: 22 }); tx.addCut(a, { kind: 'cope', end: 'end', side: 'top', length: 90, depth: 40 }); tx.addConnection({ type: 'baseplate', column: c, params: {} }); return [a, b, c]; }), b = build(m.state), k = markParts(b);
  const said = (id) => Sh.shopDrawing(b.byId.get(id), { mark: 'x', count: 1 }).items.filter((i) => i.k === 'text').map((i) => i.s).join(' ').replace(/ +/g, ' '), nc = (id) => Nc.writeNc1(b.byId.get(id), { mark: 'x' }), dev = b.byId.get(out[0]).length;
  ok(/ROLL IN 4 RUNS/.test(said(out[0])) && /Length, radius, angle and side of each run: in the table of the view as rolled/.test(said(out[0])) && /View as rolled, radii and offsets to check it: sheet x R/.test(said(out[0])) && said(out[0]).includes('developed length ' + Math.round(dev)), 'each run by its place on the bar');
  ok(/ROLL TO A HELIX: R = 1500 IN PLAN, TURN 200° \(counter-clockwise\), HEIGHT 2400/.test(said(out[1])) && /twist \d+(\.\d+)?° over its whole length, right hand/.test(said(out[1])) && /bender has to confirm/.test(said(out[1])), 'a helix, and that the bender has to confirm'); ok(/ROLL TO R = 3000 mm/.test(said(out[2])) && /Trim after rolling/.test(said(out[2])), 'one bend, trimmed at its foot');
  for (const l of ['en', 'es-MX', 'es-ES']) { I18n.init({ strings: { ...words('en'), ...words(l) } }); for (const id of out) { const head = nc(id).split('\r\n').slice(22, 26); ok(head.every((q) => !q.includes('?') && q.trim().length <= 50) && /R\d/.test(head.join()), l + ': NC text lines: ' + head); } } I18n.init({ strings: words('en') });
  const file = Nc.readNc1(nc(out[0])); near(file.header.length, dev, 0.01, 'NC: the bar the saw cuts'); near(file.blocks.find((q) => q.type === 'BO').rows[0].nums[0], 2500, 0.01, 'its hole along it'); near(k.parts.find((r) => r.mark === k.partMark.get(out[0])).length, dev, 0.01, 'the parts list'); near(Rp.cutLength(b.byId.get(out[0])), dev, 1e-9, 'the cut list');
  for (const id of out) { const p = b.byId.get(id), solid = partSolid(p); ok(solid.edges.every((e) => [...e.a, ...e.b].every(Number.isFinite)), 'a solid'); }
  // the solid a STEP file gets: the area times the way its own middle goes, a channel's being off the line it is drawn by
  const area = (l) => l.reduce((s, q, i) => { const r = l[(i + 1) % l.length], c = q[0] * r[1] - r[0] * q[1]; return [s[0] + (q[0] + r[0]) * c / 3, s[1] + c]; }, [0, 0]);
  for (const [profile, c] of [['W16x26', V1], ['C10x20', H1], ['C10x20', helix(1500, 200, 2400, 'weak', -1)], ['C10x20', runs(bend(1500, 200))]]) { const q = model((tx) => put(tx, profile, c)), p = build(q.m.state).byId.get(q.out), brep = St.partBrep(p), g = area(p.profile.loops[0]), cx = g[0] / g[1], g0 = Sp.lineOfMember(q.m.member(q.out)).L.segs[0]; eq([brep.flat, brep.brep.solids.length], [c.kind === 'helix', 1], 'STEP: one closed solid, true faces but on a helix'); near(volumeOf(St.partSolid(p).facets) / p.profile.area / p.length, profile[0] === 'W' ? 1 : 1 + cx * g0.side * g0.k, 0.003, 'STEP: as heavy as it is'); }
  const set = D.drawingSet(m.state, b, k, {}); ok(set.sheets.some((s) => s.items.some((i) => i.k === 'text' && /is rolled \(R 4000, 5000\)|is rolled \(R 5000, 4000\)/.test(i.s))) && set.sheets.every((s) => s.items.every((i) => !i.pts || i.pts.flat().every(Number.isFinite))), 'its sheets'); near(D.assemblyGeometry(b, k, out[0]).ext[0][1], dev, 0.01, 'an assembly as long as the bar');
  for (const l of picks(m.state, b, k)) ok([...l.cg, ...l.hi].every(Number.isFinite), 'its lift'); { const p = b.byId.get(out[1]), l = picks(m.state, b, k).find((q) => q.id === out[1]); near(l.cg[2], (p.start[2] + p.end[2]) / 2, 1, 'a helix hangs half way up'); }
}

console.log('trimmed, split, joined');
for (const [name, c] of [['s', S1], ['two planes', V1], ['helix', H1]]) {
  const fresh = () => model((tx) => { const id = put(tx, 'W16x26', c, [100, 200, 0]); tx.addHole(id, { face: 'web', x: 600, y: 20, d: 18 }); tx.addHole(id, { face: 'web', x: 2600, y: -20, d: 18 }); return id; }), { m, out: id } = fresh(), was = holesOf(m), dev = Sp.lineOfMember(m.member(id)).dev;
  m.change('s', (tx) => Ed.splitMembers(tx, [id], { kind: 'equal', n: 3 }, { gap: 0 })); eq([m.state.members.length, m.state.members.every((q) => Math.abs(Sp.lineOfMember(q).dev - dev / 3) < 0.01)], [3, true], name + ': three equal pieces'); ok(apart(was, holesOf(m)) < 0.001, 'the steel stays');
  m.change('j', (tx) => Ed.joinMembers(tx, m.state.members.map((q) => q.id))); eq(m.state.members.length, 1, 'one again'); near(Sp.lineOfMember(m.state.members[0]).dev, dev, 0.001, 'as long as it was'); ok(apart(was, holesOf(m)) < 0.001 && (c.kind !== 'runs' || m.state.members[0].curve.runs.length === c.runs.length), 'the same runs');
  const t = fresh(), P = Sp.lineOfMember(t.m.member(t.out)).at(dev - 300); let col; t.m.change('c', (tx) => { col = tx.addMember({ type: 'column', profile: 'W10x49', start: [P.p[0], P.p[1], -9000], end: [P.p[0], P.p[1], 9000] }); }); t.m.change('t', (tx) => Ed.trimMembers(tx, [t.out], { kind: 'member', id: col }, { end: 'end', gap: 10 }));
  const now = Sp.lineOfMember(t.m.member(t.out)).dev; ok(now < dev - 300 && now > dev - 700, 'trimmed to a column: ' + now); ok(apart(was, holesOf(t.m)) < 0.001, 'from its end, not its start');
}

console.log('the form');
{
  const prof = getProfile('W16x26'), M = { id: 'x', type: 'beam', profile: 'W16x26', material: 'A992', position: 'top', rotation: 0, start: [0, 0, 3000], end: [6000, 0, 3000], holes: [], cuts: [] }, solve = (f, m = M) => F.solve(f, m, { profile: prof }); let f = { ...F.formOf(M), kind: 'arc' };
  eq(solve(f).error, 'two', 'one figure is not enough'); f = F.typed(f, 'arc', 'rise', 1000); near(f.arc.R, 5000, 1e-3, 'worked out'); let r = solve(f); eq([r.patch.start, r.patch.end, r.patch.position, r.moved, r.shifted], [[0, 0, 3000 - prof.d / 2], [6000, 0, 3000 - prof.d / 2], 'middle', 0, true], 'the steel stays, its line goes to the middle');
  r = solve({ ...f, arc: { ...f.arc, follow: false } }); eq(r.patch, { curve: { rise: 1000, axis: 'weak' }, start: [0, 0, 3000], end: [6000, 0, 3000] }, 'as an arc was always kept'); eq(solve({ ...f, cut: 'both', arc: { ...f.arc, follow: false } }).error, 'cut-follow', 'whose ends are cut one way only');
  f = F.typed(F.typed(f, 'arc', 'R', 3000), 'arc', 'a', 270); ok(solve(f).patch && solve({ ...f, arc: { ...f.arc, follow: false } }).error === 'half', 'over half a circle only along the curve');
  f = { ...F.formOf(M), kind: 'runs' }; r = solve({ ...f, keep: '0' }); near(r.moved, 0, 1e-9, 'both ends stay'); ok(r.patch.curve.runs[0].L > 1500, 'the straight run takes it up'); eq([solve({ ...f, runs: [{ L: 9 }] }).error, solve({ ...f, runs: [{ L: -1 }, ...f.runs] }).error], ['none', 'run'], 'said by run');
  for (const way of [1, -1]) for (const down of [false, true]) for (const sec of ['up', 'down', 'top', 'bottom']) {
    let g = { ...F.formOf(M), kind: 'helix' }; g = { ...g, helix: { ...g.helix, way, down, sec } }; const q = solve(g), n = { ...M, ...q.patch }, W = Sp.lineOfMember(n), a = W.at(0), z = W.at(W.dev), e = W.at(W.dev / 2); near(z.p[2] - a.p[2], down ? -1500 : 1500, 1e-3, 'its height'); near(Math.hypot(a.p[0] - n.start[0], a.p[1] - n.start[1]), 0, 1e-6, 'its start stays'); ok(Math.abs(a.x[1]) < 1e-6 && a.x[0] > 0, 'it leaves the way the member went'); ok((a.x[0] * e.x[1] - a.x[1] * e.x[0]) * way > 0, 'and turns to its side');
    ok(sec === 'up' ? e.v[2] > 0.8 : sec === 'down' ? e.v[2] < -0.8 : Math.abs(e.v[2]) < 1e-6, sec + ': its section stands so'); eq(F.formOf(n).helix.sec, sec, 'and is read back');
  }
  const { m, out: id } = model((tx) => { const q = tx.addMember({ type: 'beam', profile: 'W16x26', position: 'top', start: [0, 0, 3000], end: [6000, 0, 3000], curve: { rise: 1000, axis: 'strong' } }); tx.addHole(q, { face: 'web', x: 1600, y: 0, d: 18 }); return q; }), was = holesOf(m), q = F.formOf(m.member(id)); eq([q.kind, q.arc.follow, q.arc.R], ['arc', false, 5000], 'an old one is read');
  m.change('f', (tx) => tx.updateMember(id, F.solve({ ...q, arc: { ...q.arc, follow: true } }, m.member(id), { profile: prof, part: build(m.state).byId.get(id) }).patch)); ok(apart(was, holesOf(m)) < 1e-3 && m.member(id).curve.kind === 'runs', 'and made to follow its curve: the hole stays where it was'); near(m.member(id).holes[0].x, 1798.54, 0.01, 'its place now along the arc');
}

console.log('clash');
{
  const hit = (off) => { const { m, out } = model((tx) => { const a = put(tx, 'W16x26', S1, [0, 0, 3000]), q = Sp.lineOfMember(tx.s.members[0]).at(2500), p = q.p.map((v, i) => v + q.u[i] * off); return [a, tx.addMember({ type: 'column', profile: 'HSS4x4x1/4', start: [p[0], p[1], 0], end: [p[0], p[1], 6000] })]; }); return Cl.clashCheck(m.state, build(m.state)).clashes.length > 0; };
  eq([hit(0), hit(60), hit(200), hit(-200)], [true, true, false, false], 'where it really is, not on the line between its ends');
}

console.log('copied, shared, compared, merged');
{
  const { m, out: id } = model((tx) => { tx.addMember({ type: 'beam', profile: 'W12x19', start: [0, 9000, 0], end: [3000, 9000, 0] }); return put(tx, 'W16x26', S1); }), { clip } = copyClip(m.state, [{ kind: 'member', id }]); m.change('p', (tx) => pasteInto(tx, readClip(JSON.stringify(clip)), [0, 5000, 0])); eq(m.state.members.map((q) => q.curve || null), [null, S1, S1], 'pasted'); m.undo();
  { const { boltsWith } = await load('bolt-holes.js'), q = model((tx) => { const k = put(tx, 'W16x26', S1); tx.addHole(k, { face: 'web', x: 2500, y: 20, d: 18 }); const w = Sp.lineOfMember(tx.s.members[0]).at(2500); tx.addBolt({ d: 16, length: 50, grade: 'A325', head: w.p.map((v, i) => v + w.v[i] * 20 - w.u[i] * 20), axis: w.u }); return k; }); eq(boltsWith(q.m.state, new Set([q.out])).length, 1, 'a bolt put in by hand goes with it'); }
  const text = m.toJSON(), a = new Md.Model(), b = new Md.Model(); a.load(text); b.load(text); const la = Live.createLive(() => a), lb = Live.createLive(() => b), wire = []; ok(Live.SCHEMA >= 12, 'the live sharing number'); la.bind({ c: 1, on() {}, localChange: (s) => wire.push(s), undoStack: [], redoStack: [], pending: [], canUndo: () => false, canRedo: () => false });
  const sent = (c) => { a.change('c', (tx) => tx.updateMember(id, { curve: c, ...Sp.placeAt(c, [100, 200, 3000], [1, 0, 0], [0, 0, 1]) })); return wire.pop().ops; }, ops = sent(V1); eq(lb.validate(ops), null, 'let through'); lb.apply(ops, 'remote'); eq(b.member(id), a.member(id), 'the other has it');
  const half = sent(S1).filter((o) => o.path?.includes('curve') || !['start', 'end'].some((k) => o.path?.includes(k))); if (half.length && JSON.stringify(half).includes('runs')) eq(lb.validate(half), 'invalid', 'a curve without its ends is not');
  const base = new Md.Model(), x = new Md.Model(), y = new Md.Model(); for (const q of [base, x, y]) q.load(text); x.change('x', (tx) => tx.updateMember(id, { curve: V1, ...Sp.placeAt(V1, [100, 200, 3000], [1, 0, 0], [0, 0, 1]) })); y.change('y', (tx) => tx.updateMember(id, { material: 'A36' })); y.change('y', (tx) => tx.updateMember(y.state.members[0].id, { material: 'A36' }));
  let r = Me.merge3(base.state, x.state, y.state); eq(r.state.members.find((q) => q.id === id).curve, V1, 'merged'); y.change('y', (tx) => Tr.transformRefs(tx, tx.s, [{ kind: 'member', id }], Tr.moveXf(0, 0, 500))); r = Me.merge3(base.state, x.state, y.state); ok(r.asks.some((q) => q.id === id || q.key?.includes(id)), 'moved by one and curved anew by the other: asked: ' + JSON.stringify(r.asks).slice(0, 200));
  const look = (s) => { const q = build(s), k = markParts(q); k.footingPits = new Map(); k.footingMark = new Map(); return { state: s, built: q, marks: k }; }, C = Di.compareModels(look(base.state), look(x.state)); ok(JSON.stringify(C.rows.filter((q) => (q.id || q.was) === id)).includes('curve'), 'and compared');
  const q = olderModel(m, look(m.state)); ok(/runs or to a helix/.test(q.why), 'not saved for an older version');
}

console.log('many');
{
  const { m } = model((tx) => { for (let i = 0; i < 500; i++) put(tx, 'W16x26', i % 3 ? S1 : H1, [(i % 25) * 9000, Math.floor(i / 25) * 9000, 0]); }), t0 = Date.now(), cache = {}, b = build(m.state, cache), t1 = Date.now(), k = markParts(b), t2 = Date.now(); eq(k.parts.length, 2, 'two marks'); Cl.clashCheck(m.state, b); const t3 = Date.now(); console.log(`  500 members: built in ${t1 - t0} ms, marked in ${t2 - t1} ms, clash check ${t3 - t2} ms`); ok(t1 - t0 < 4000 && t2 - t1 < 4000, 'fast enough');
}

console.log(`\ndetailcraft curved members: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
