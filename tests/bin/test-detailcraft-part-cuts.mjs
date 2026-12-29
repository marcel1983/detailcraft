#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0
 * test-detailcraft-part-cuts.mjs — slots in tubes (part-cuts.js): the surface they leave is closed and has the volume it should, a slot turned over or
 * mirrored is the same slot, and every output has it: 3D solid, USD, IFC out and back in, marks, weights, drawings, bolt edges, clash, the NC refusal, editing.
 * Run: node bin/test-detailcraft-part-cuts.mjs. Exit 0 = pass.
 */
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const APP = process.env.DETAILCRAFT_APP || path.join(ROOT, 'public_html/assets/apps/detailcraft/dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
const strings = JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8'));
(await load('i18n.js')).init({ strings });
const [Q, P, M, B, G, Solid, Mk, Net, Nc, Clash, Ifc, IfcIn, Rb, W, Shop, Small, End, Ed, Tr, Clip, Lim, Usd, Drw] = await Promise.all(['part-cuts.js', 'profiles.js', 'model.js', 'build.js', 'geom.js', 'solidview.js', 'marks.js', 'net-weight.js', 'nc1.js', 'clash.js', 'ifc.js', 'ifc-import.js', 'rebar.js', 'ifc/api.js', 'shop.js', 'small-part.js', 'end-cut.js', 'edit-members.js', 'transform.js', 'clipboard.js', 'bolt-limits.js', 'usd-detailcraft.js', 'drawings.js'].map(load));
let pass = 0, fail = 0;
const ok = (c, name, extra = '') => { if (c) pass++; else { fail++; console.log('  FAIL ' + name + (extra !== '' ? ': ' + extra : '')); } };
const near = (a, b, tol, name) => ok(Math.abs(a - b) <= tol, name, a + ' is not ' + b);
const same = (a, b, name) => ok(JSON.stringify(a) === JSON.stringify(b), name, JSON.stringify(a) + ' is not ' + JSON.stringify(b));

/** A closed surface's volume, and what is left of its area vectors (none, when it is closed). */
function measure(part) {
  const S = Q.shellOf(part), open = [0, 0, 0]; let v = 0;
  const tri = (a, b, c) => {
    const e = G.sub(b, a), f = G.sub(c, a), n = G.cross(e, f);
    v += G.dot(a, n) / 6; n.forEach((q, i) => { open[i] += q; });
  };
  for (const s of S.sides) for (const q of Q.sideTriangles(s)) tri(...q);
  for (const c of S.caps) for (const l of c.loops) for (let i = 1; i + 1 < l.length; i++) if (c.dir > 0) tri(l[0], l[i], l[i + 1]); else tri(l[0], l[i + 1], l[i]);
  return { v, open: Math.max(...open.map(Math.abs)) };
}
const area = (loops) => loops.reduce((s, l, k) => s + (k ? -1 : 1) * Math.abs(l.reduce((t, p, i) => { const q = l[(i + 1) % l.length]; return t + p[0] * q[1] - q[0] * p[1]; }, 0)) / 2, 0);
const bare = (profile, cuts, more = {}) => ({ id: 'p', type: 'brace', profile, profileName: profile.name, material: 'A500', length: 1000, cuts, holes: [], voff: 0, endCuts: null, frame: { o: [0, 0, 0], x: [1, 0, 0], u: [0, 1, 0], v: [0, 0, 1], len: 1000 }, start: [0, 0, 0], end: [1000, 0, 0], weight: profile.mass, phase: 1, ...more });
const slot = (o) => Q.cleanPartCut({ kind: 'endslot', end: 'start', plane: 'u', offset: 0, width: 13, length: 200, ...o }), hole = (o) => Q.cleanPartCut({ kind: 'wallslot', walls: 'u', x: 500, y: 0, length: 120, width: 14, ...o });

for (const name of ['HSS6X4X1/4', 'HSS6.625X0.280']) {
  const profile = P.getProfile(name), A = area(profile.loops), round = profile.kind === 'CHS';
  const sets = { 'an end slot': [slot()], 'round, off the middle, the other end': [slot({ end: 'end', plane: 'v', offset: 5, round: 1 })], 'two ends crossed and one wall': [slot({ round: 1 }), slot({ end: 'end', plane: 'v', length: 150 }), hole({ walls: 'u+', y: 10 })], 'two wall slots that cross': [hole(), hole({ walls: 'v', x: 520 })], ...(round ? { 'turned round the tube': [slot({ turn: 37, round: 1 }), hole({ walls: 'u-', turn: 111 })] } : { 'a cope over a slot': [slot({ round: 1, plane: 'v' }), { kind: 'cope', end: 'start', side: 'top', length: 90, depth: 30, depthIn: 44 }] }) };
  for (const [what, cuts] of Object.entries(sets)) for (const endCuts of [null, { start: { x0: 20, ku: 0.2, kv: 0.1 }, end: null }]) {
    const part = bare(profile, cuts, { endCuts }), m = measure(part), whole = measure({ ...part, cuts: cuts.filter((c) => c.kind === 'cope') }), tag = name + ', ' + what + (endCuts ? ', slanted end' : '');
    ok(cuts.every(Boolean), tag + ': the cuts are kept'); ok(m.open < 1e-3, tag + ': the surface is closed', m.open);
    if (!cuts.some((c) => c.kind === 'cope')) near(whole.v - m.v, Q.removedVolume(part), endCuts ? 350 : 0.5, tag + ': the volume taken away');
    else if (!endCuts) { ok(Q.removedVolume(part) > 0 && Q.removedVolume(part) < Q.removedVolume({ ...part, cuts: [cuts[0]] }) - 100, tag + ': what the cope took is not taken twice'); }
    for (const how of [{ rev: true }, { fu: true }, { fv: true }, { rev: true, fv: true }]) {
      const over = cuts.map((c) => (Q.isPartCut(c) ? Q.turnPartCut(c, { L: 1000, ...how }) : c));
      if (cuts.some((c) => !Q.isPartCut(c))) continue;
      same(over.map((c) => Q.turnPartCut(c, { L: 1000, ...how })), cuts, tag + ': turned over twice ' + JSON.stringify(how));
      if (!endCuts) near(measure({ ...part, cuts: over }).v, m.v, 1, tag + ': as much steel turned over');
    }
  }
  near(Q.removedVolume(bare(profile, [slot()])) / 200, A - Q.sectionAt(bare(profile, [slot()]), 100).reduce((t, g) => t + area(g), 0), 1e-3, name + ': the section in the slot is two pieces');
  same(Q.sectionAt(bare(profile, [slot()]), 100).length, 2, name + ': two pieces'); same(Q.sectionAt(bare(profile, [slot()]), 300).map((g) => g.length), [2], name + ': whole past it');
  ok(Q.inSlot(bare(profile, [slot()]), 100, profile.width / 2 - 1, 0) && !Q.inSlot(bare(profile, [slot()]), 100, profile.width / 2 - 1, 12) && !Q.inSlot(bare(profile, [slot()]), 210, profile.width / 2 - 1, 0), name + ': what is in the slot');
  ok(A > 0 && Solid.partSolid(bare(profile, [slot()])).faces.length > 100, name + ': a solid for the hidden-line views');
}
// what is read from a file
for (const bad of [{ end: 'middle' }, { plane: 'x' }, { width: 0 }, { width: NaN }, { length: -3 }, { offset: 1e9 }]) ok(slot(bad) === null, 'refused: ' + JSON.stringify(bad));
ok(hole({ walls: 'w' }) === null && hole({ x: 'a' }) === null, 'refused: a wall slot of no wall, or nowhere');
same(slot({ extra: 1, turn: 180, round: 7, width: '12' }), { kind: 'endslot', end: 'start', plane: 'u', offset: 0, width: 12, length: 200 }, 'only what is known is kept');
same(Object.keys(slot({ turn: 20, round: 1 })), ['kind', 'end', 'plane', 'turn', 'offset', 'width', 'length', 'round'], 'in one order');
ok(!Q.onSection(slot(), P.getProfile('W12x26')) && !Q.onSection(slot({ turn: 20 }), P.getProfile('HSS6X4X1/4')), 'not in an I-shape, nor turned in a rectangular tube');
// a kind added later (an access hole in an I-shape's web, here a plain box) has its solid and its weight by its row alone
Q.defineCut('x-access', { on: ['I'], clean: (c) => ({ ...c }), prisms: (c, part) => [{ x0: 0, x1: c.length, r: [1, 0], q: [0, 1], r0: -500, r1: 500, at: (x) => [part.profile.d / 2 - part.profile.tf - c.depth, part.profile.d / 2 - part.profile.tf], stops: [] }], shape: () => null, turned: (c) => c, form: () => [] });
{ const p = P.getProfile('W12x26'), part = bare(p, [{ kind: 'x-access', length: 50, depth: 25 }]), m = measure(part); ok(m.open < 1e-3, 'a cut kind added by a row: closed'); near(area(p.loops) * 1000 - m.v, Q.removedVolume(part), 0.5, 'a cut kind added by a row: its volume'); ok(m.v < area(p.loops) * 1000 - 50 * 20 * p.tw, 'it takes the web away'); }

// a model: two like tubes, one mirrored, one turned end for end
const model = (add) => { const m = new M.Model(); m.change('x', (tx) => add(tx)); return m; };
const tube = (tx, y, profile = 'HSS6X4X1/4', o = {}) => tx.addMember({ type: 'brace', profile, start: [0, y, 0], end: [2000, y, 0], ...o });
{
  const m = model((tx) => {
    const a = tube(tx, 0), b = tube(tx, 1000), c = tube(tx, 2000), d = tube(tx, 3000), e = tube(tx, 4000);
    tx.addCut(a, slot({ offset: 10 })); tx.addCut(b, slot({ offset: 10, end: 'end' })); tx.addCut(c, slot({ offset: -10 })); tx.addCut(d, slot({ offset: 10, length: 210 })); tx.addCut(e, slot({ plane: 'v' }));
  });
  const built = B.build(m.state), k = Mk.markParts(built), mk = m.state.members.map((q) => k.partMark.get(q.id));
  ok(mk[0] === mk[1] && mk[0] === mk[2], 'one mark for the same tube turned round', mk.join()); ok(mk[3] !== mk[0] && mk[4] !== mk[0] && mk[3] !== mk[4], 'other marks for other slots', mk.join());
  const p = built.parts[0], g = P.getProfile('HSS6X4X1/4');
  near(p.weight - Net.netWeight(p), 2 * 13 * 200 * g.t * P.STEEL_DENSITY * 1e-9, 0.01, 'the net weight is less by the two walls\' slots'); same(p.weight, built.parts[4].weight, 'the gross weight is not');
  ok(/slot/.test(Nc.ncRefusal(p) || ''), 'no NC file, and why', Nc.ncRefusal(p));
  same(JSON.parse(m.toJSON()).version, M.VERSION_CONN, 'file version 10'); const re = new M.Model(); re.load(m.toJSON()); same(re.state.members.map((q) => q.cuts), m.state.members.map((q) => q.cuts), 'read again as it was');
  same(JSON.parse(model((tx) => tube(tx, 0)).toJSON()).version < M.VERSION_CONN, true, 'an older version without slots');
  m.change('undo me', (tx) => tx.removeCut(m.state.members[0].id, m.state.members[0].cuts[0].id)); same(m.state.members[0].cuts.length, 0, 'taken out'); m.undo(); same(m.state.members[0].cuts.length, 1, 'and back by undo');
}
{   // round tubes: the slot can point anywhere; what counts is how two of them are to each other
  const pipe = 'HSS6.625X0.280', m = model((tx) => { for (const [i, cuts] of [[slot({ turn: 30 })], [slot({ plane: 'v' })], [slot({ turn: 30 }), slot({ end: 'end', turn: 75 })], [slot({ plane: 'v' }), slot({ end: 'end', turn: 135 })], [slot({ plane: 'v' }), slot({ end: 'end', turn: 100 })], [hole({ walls: 'u+', x: 700 })], [hole({ walls: 'v-', x: 700 })], [hole({ x: 700 })]].entries()) { const id = tube(tx, i * 500, pipe); for (const c of cuts) tx.addCut(id, c); } });
  const k = Mk.markParts(B.build(m.state)), mk = m.state.members.map((q) => k.partMark.get(q.id));
  ok(mk[0] === mk[1] && mk[2] === mk[3] && mk[5] === mk[6], 'the same pipe turned about itself has one mark', mk.join()); ok(new Set([mk[0], mk[2], mk[4], mk[5], mk[7]]).size === 5, 'and the others their own', mk.join());
}
{   // mirrored, copied, split, joined, trimmed
  const m = model((tx) => { const a = tube(tx, 0, 'HSS6.625X0.280'); tx.addCut(a, slot({ turn: 30, offset: 8 })); tx.addCut(a, hole({ x: 1500, walls: 'u+', y: 6 })); }), id = m.state.members[0].id, before = structuredClone(m.state.members[0].cuts);
  m.change('split', (tx) => Ed.splitMembers(tx, [id], { kind: 'distance', x: 1000, from: 'start' }));
  same(m.state.members.map((q) => q.cuts.map((c) => [c.kind, c.x ?? 0])), [[['endslot', 0]], [['wallslot', 500]]], 'split: each slot on its piece');
  m.change('join', (tx) => Ed.joinMembers(tx, m.state.members.map((q) => q.id)));
  same(m.state.members[0].cuts.map(({ id: _i, ...c }) => c), before.map(({ id: _i, ...c }) => c), 'joined again: the slots where they were');
  let why = ''; try { m.change('split', (tx) => { const r = Ed.splitMembers(tx, [id], { kind: 'distance', x: 1480, from: 'start' }); if (r.failed?.length || r.skipped?.length) why = 'said'; if (!r.pieces?.length) throw new Error('none'); }); } catch (e) { why = e.message; } ok(why && m.state.members.length === 1, 'no split through a slot', why);
  m.change('paste', (tx) => Clip.pasteInto(tx, Clip.readClip(JSON.parse(JSON.stringify(Clip.copyClip(m.state, [{ kind: 'member', id }]).clip))), [0, 3000, 0]));
  same(m.state.members[1].cuts.map(({ id: _i, ...c }) => c), before.map(({ id: _i, ...c }) => c), 'copied with it');
  const flip = Tr.transformMember(m.state.members[0], Tr.mirrorXf([0, 0, 0], [1, 0, 0]), 'CHS'), was = B.build(m.state).parts[0]; m.change('mirror', (tx) => tx.updateMember(m.state.members[1].id, { start: flip.start, end: flip.end, rotation: flip.rotation, position: flip.position, cuts: flip.cuts }));
  const now = B.build(m.state).parts[1], pts = [[100, 60, 45], [1500, 80, 4], [100, 82, 47], [1500, 81, 0], [30, 50, 66]];
  ok(pts.every(([x, u, v]) => { const w = G.toWorld(was.frame, x, u, v, was.voff), l = G.toLocal(now.frame, [w[0], -w[1], w[2]], now.voff); return Q.inSlot(was, x, u, v) === Q.inSlot(now, l.x, l.u, l.v); }) && pts.some(([x, u, v]) => Q.inSlot(was, x, u, v)), 'mirrored: the same steel is gone in the mirror', JSON.stringify(now.cuts));
  m.change('trim', (tx) => Ed.trimMembers(tx, [id], { kind: 'plane', p: [250, 0, 0], n: [1, 0, 0] }, { end: 'start' })); same(m.state.members[0].cuts.map((c) => c.x ?? c.length), [200, 1250], 'cut shorter: the slot at the end stays at the end, the one in the wall in its place');
  m.change('trim', (tx) => Ed.trimMembers(tx, [id], { kind: 'plane', p: [1200, 0, 0], n: [1, 0, 0] }, { end: 'end' })); same(m.state.members[0].cuts.map((c) => c.kind), ['endslot'], 'a slot the cut takes away is gone');
}
{   // IFC out and back in
  const api = new W.IfcAPI(); await api.Init();
  const sets = [['HSS6X4X1/4', [slot({ round: 1, offset: 4 }), slot({ end: 'end', plane: 'v', length: 150 }), hole({ x: 1000, walls: 'v-', y: -9 })]], ['HSS6X4X1/4', [slot(), hole({ x: 900 })]], ['HSS6.625X0.280', [slot({ turn: 35, round: 1, offset: 6 }), hole({ x: 900, walls: 'u+', turn: 35 }), slot({ end: 'end', plane: 'v' })]]];
  const m = model((tx) => { sets.forEach(([profile, cuts], i) => { const id = tx.addMember({ type: 'brace', profile, start: [0, i * 500, 100], end: [1500, i * 500 + 700, 900] }); for (const c of cuts) tx.addCut(id, c); }); });
  const built = B.build(m.state), text = Ifc.writeIfc(m.state, built, Object.assign(Mk.markParts(built), { footingMark: new Map() }), Rb.bendingSchedule([]), { now: new Date('2026-12-13T00:00:00Z') });
  same((text.match(/IFCOPENINGELEMENT\([^;]*'Slot'/g) || []).length, 8, 'an opening for each slot');
  const r = await IfcIn.importIfc(W, api, new TextEncoder().encode(text)), k1 = Mk.markParts(built), b2 = B.build(r.state), k2 = Mk.markParts(b2);
  r.state.members.forEach((q, i) => {
    const say = (p) => Q.slotsOf(p).map((c) => JSON.stringify(Q.cutForm(c, (v, step = 0.1) => Math.round(v / step) * step + 0))).sort();
    same(say(b2.parts[i]).length, sets[i][1].length, 'read back: all of them, tube ' + i);
    near(Net.netWeight(b2.parts[i]), Net.netWeight(built.parts[i]), 0.02, 'read back: the same net weight, tube ' + i);
    same(say(b2.parts[i]), say(built.parts[i]), 'read back: the same slots, tube ' + i);
  });
  same([...k2.partMark.values()].sort(), [...k1.partMark.values()].sort(), 'and the same marks');
}
{   // bolts near a slot, and a plate through one
  const part = B.build(model((tx) => { const a = tube(tx, 0); tx.addCut(a, hole({ x: 1000, walls: 'u-' })); tx.addHole(a, { face: 'web', wall: -1, x: 1000, y: 22, d: 18 }); tx.addHole(a, { face: 'web', wall: 1, x: 1000, y: -22, d: 18 }); }).state).parts[0];
  same(Q.edgesOnFace(part, 'web').map((e) => e[1]), [-1, -1, -1, -1], 'the edges of a slot in one wall say which'); same(Q.edgesOnFace(part, 'top'), [], 'none in another wall');
  ok(Lim.freeEdges(part, 'web').filter((e) => e.wall === -1).length === 4, 'the bolt limits have them');
}
{
  const through = (cuts) => { const m = model((tx) => { const a = tube(tx, 0, 'HSS8X8X3/8'); for (const c of cuts) tx.addCut(a, c); tx.addMember({ type: 'plate', profile: 'PL12x300', start: [900, 0, 0], end: [1100, 0, 0], rotation: 0 }); }); return Clash.clashCheck(m.state, B.build(m.state)).clashes; };
  const all = through([]), f = B.build(model((tx) => tube(tx, 0, 'HSS8X8X3/8')).state).parts[0].frame;
  ok(all.length === 1, 'a plate through a whole tube is a clash', all.length); void f;
  ok(through([hole({ x: 1000, length: 206, width: 15 })]).length === 0, 'not where the walls are slotted for it', JSON.stringify(through([hole({ x: 1000, length: 206, width: 15 })])));
  ok(through([hole({ x: 1000, length: 150, width: 15 })]).length === 1, 'but where the slot is too short');
  ok(through([hole({ x: 1000, length: 206, width: 15, walls: 'u+' })]).length === 1, 'and where one wall is still whole');
}
// drawings: what a view shows, and the words
{
  const part = B.build(model((tx) => { const a = tube(tx, 0); tx.addCut(a, slot({ round: 1, width: 16 })); tx.addCut(a, slot({ end: 'end', plane: 'v' })); tx.addCut(a, hole({ x: 1000, walls: 'u+', y: 12 })); }).state).parts[0];
  const loop = End.elevationOutline(part).loop; ok(loop.some((q) => Math.abs(q[0] - 200) < 1e-6 && Math.abs(q[1]) < 1e-6) && loop.length > 15, 'the elevation has the slot in its outline', loop.length);
  same(Q.slotsSeen(part, 'front').map((q) => [q.open, q.near]), [['start', true], [null, false]], 'seen from the front: the slot in the side walls, and the far wall\'s behind'); same(Q.slotsSeen(part, 'top').map((q) => q.open), ['end'], 'from above: the one in the top wall');
  same(Q.slotStations(part, 'front').map(Math.round), [200, 940, 1060], 'the places along'); same(Q.slotStations(part, 'top').map(Math.round), [1800], 'and above');
  const notes = End.slotNotes(part); ok(notes.length === 3 && /At the start: slot 16 wide x 200 deep in both side walls/.test(notes[0]) && /half circle/.test(notes[0]) && /top and bottom/.test(notes[1]) && /far side wall/.test(notes[2]) && /12/.test(notes[2]), 'in words', notes.join(' | '));
  const texts = (d) => d.items.filter((q) => q.k === 'text').map((q) => q.s), d = Shop.shopDrawing(part, { mark: 'p1', count: 1 }), all = texts(d);
  ok(all.some((q) => q.includes('slot 16 wide')) && ['200', '740'].every((v) => all.includes(v)), 'the shop drawing has its places and says it', all.join(' ; '));
  const plain = texts(Shop.shopDrawing({ ...part, cuts: [] }, { mark: 'p1', count: 1 })); ok(!plain.some((q) => /slot/i.test(q)) && !plain.some((q) => q.startsWith('TOP')), 'and one without slots nothing of them');
  const bu = B.build(model((tx) => { const a = tube(tx, 0); tx.addCut(a, slot({ round: 1 })); }).state), usd = String(Usd.steelUsd(bu, Mk.markParts(bu), {}).data); ok(usd.length > 5000 && !/NaN/.test(usd), 'and in USD', usd.length);
}

// ---- a gusset cuts its tube ----
const C = await load('connections.js'), K = await load('conn-kinds.js');
const frame = (profile, o = {}, conn = {}) => { const m = new M.Model(); let ids; m.change('x', (tx) => { const col = tx.addMember({ type: 'column', profile: 'W12x65', start: [0, 0, 0], end: [0, 0, 4000], rotation: o.col || 0 }), br = tx.addMember({ type: 'brace', profile, start: [0, 0, 2000], end: [2500 * (o.sx || 1), 0, 2000 + (o.rise ?? 2500)], rotation: o.rot || 0 }); ids = [col, br]; ids.push(tx.addConnection(conn.raw ? { type: 'gusset', brace: br, end: 'start', support: col, params: conn.raw } : K.newOne(tx.s, { type: 'gusset', brace: br, end: 'start', support: col, ...(conn.params ? { params: conn.params } : {}) }))); }); return [m, ...ids]; };
for (const profile of ['HSS6X6X1/4', 'HSS6X4X1/4', 'HSS6.625X0.280']) for (const rise of [1443, 2500, 4330]) for (const sx of [1, -1]) for (const slotEnd of [0, 1]) {
  const [m, col, br, cid] = frame(profile, { rise, sx }, { params: { slotEnd } }), built = B.build(m.state), brace = built.byId.get(br), plate = built.byId.get(cid + '.gusset'), tag = profile + ' at ' + Math.round(Math.atan2(rise, 2500) * 180 / Math.PI) + (sx < 0 ? ', mirrored' : '') + (slotEnd ? ', round' : '');
  void col;
  const c = Q.slotsOf(brace)[0]; ok(Q.slotsOf(brace).length === 1 && c.end === 'start' && c.width === plate.profile.t + 3 && c.length >= 200, tag + ': a slot for the gusset', JSON.stringify(brace.cuts));
  const S = Clash.solids(m.state, built), [p, q] = [brace, plate].map((x) => S.find((s) => s.id === x.id)), over = Clash.overlapOf(p, q, 0.5), whole = Clash.overlapOf(Clash.solids(m.state, { ...built, parts: [{ ...brace, cuts: [] }] })[0], q, 0.5);
  ok(over === null, tag + ': the gusset is clear of the tube', JSON.stringify(over)); ok(whole !== null, tag + ': as it is not in a whole one');
  ok(!built.problems.some((x) => /slot/i.test(x.text)), tag + ': nothing to say', built.problems.map((x) => x.text).join(' '));
}
{
  const [m, , br, cid] = frame('HSS6X6X1/4'), conn = () => m.state.connections.find((c) => c.id === cid), cuts = () => B.build(m.state).byId.get(br).cuts;
  same(conn().params.slotCut, 1, 'a new gusset cuts its tube'); same(JSON.parse(m.toJSON()).version, M.VERSION_JOINTS, 'the newest file version, for its bolts');
  same(C.uncutSlots(m.state).length, 0, 'nothing left to cut');
  m.change('off', (tx) => tx.updateConnection(cid, { slotCut: 0 })); same(cuts(), [], 'only a note: the tube is whole'); same(C.uncutSlots(m.state).map((c) => c.id), [cid], 'the command finds it'); same(C.uncutSlots(m.state, new Set([br])).length, 1, 'by its brace'); same(C.uncutSlots(m.state, new Set(['x'])).length, 0, 'not when others are selected');
  const [old, , ob] = frame('HSS6X6X1/4', {}, { raw: { lap: 200 } }); same(B.build(old.state).byId.get(ob).cuts, [], 'one with its settings given (a file, a copy) is as they say'); ok(JSON.parse(old.toJSON()).version < M.VERSION_CONN && !('slotCut' in old.state.connections[0].params), 'and is written as before');
  const [w, , wb] = frame('L4X4X1/4'); ok(!('slotCut' in w.state.connections[0].params) && !B.build(w.state).byId.get(wb).cuts.length, 'an angle has no slots');
  m.change('on', (tx) => tx.updateConnection(cid, { slotCut: 1, slotGap: 5 })); same(cuts()[0].width, B.build(m.state).byId.get(cid + '.gusset').profile.t + 5, 'the clearance');
  m.change('typed', (tx) => tx.addCut(br, slot({ width: 30, length: 300 }))); same(cuts().map((c) => c.width), [30], 'a slot typed at that end stays as typed');
}
{   // turned: a rectangular tube with no wall square to the gusset
  const [m, , br, cid] = frame('HSS6X6X1/4', { rot: 30 }), b = B.build(m.state); same(b.byId.get(br).cuts, [], 'no slot in a tube turned 30 degrees'); ok(b.problems.some((x) => x.ref === cid && /turn the tube/.test(x.text)), 'and why');
  const [r, , rb] = frame('HSS6.625X0.280', { rot: 30 }), rp = B.build(r.state).byId.get(rb); ok(Q.slotsOf(rp).length === 1 && rp.cuts[0].turn > 0, 'a round tube is cut however it is turned', JSON.stringify(rp.cuts));
  const [n, , , nid] = frame('HSS3X3X1/4', {}, { params: { tp: 60 } }); ok(B.build(n.state).problems.some((x) => x.ref === nid && /rounded corners/.test(x.text)), 'a slot wider than the flat of the wall is said');
}
{   // the plate in the tube's end, bolted to the gusset
  const [m, , br, cid] = frame('HSS6X6X1/4', {}, { params: { tube: 1 } }), b = B.build(m.state), c = b.byId.get(br).cuts[0], plate = b.byId.get(cid + '.plate'), p = m.state.connections[0].params;
  ok(c && c.width === p.tubeT + 3 && Math.abs(c.length - p.lap - 3) < 0.01, 'the tube is slotted for its own plate', JSON.stringify(c));
  const S = Clash.solids(m.state, b), q = [br, plate.id].map((x) => S.find((s) => s.id === x)); ok(Clash.overlapOf(q[0], q[1], 0.5) === null, 'and clear of it', JSON.stringify(Clash.overlapOf(q[0], q[1], 0.5)));
}
console.log(pass + ' passed, ' + fail + ' failed'); process.exit(fail ? 1 : 0);
