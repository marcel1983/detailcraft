#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0
 * test-detailcraft-conn-together.mjs — the shared pieces of the connections used at once (part-cuts.js, hand-welds.js, conn-kinds.js): a weld put in by hand on a tube
 * slotted for its gusset and on the gusset, followed through a copy, a mirror, a split, a join, a trim, the file, undo, live sharing, IFC and issued sheets.
 * Run: node bin/test-detailcraft-conn-together.mjs. Exit 0 = pass.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const APP = process.env.DETAILCRAFT_APP || path.join(ROOT, 'public_html/assets/apps/detailcraft/dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
(await load('i18n.js')).init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const [Q, H, M, B, G, Mk, Net, Ed, Tr, Clip, Drw, Shop, Is, Ifc, IfcIn, Rb, W, K, Wl, F] = await Promise.all(['part-cuts.js', 'hand-welds.js', 'model.js', 'build.js', 'geom.js', 'marks.js', 'net-weight.js', 'edit-members.js', 'transform.js', 'clipboard.js', 'drawings.js', 'shop.js', 'issues.js', 'ifc.js', 'ifc-import.js', 'rebar.js', 'ifc/api.js', 'conn-kinds.js', 'weld-list.js', 'fasteners.js'].map(load));
let pass = 0, fail = 0;
const ok = (c, name, extra = '') => { if (c) pass++; else { fail++; console.log('  FAIL ' + name + (extra !== '' ? ': ' + extra : '')); } };
const near = (a, b, tol, name) => ok(Math.abs(a - b) <= tol, name, a + ' is not ' + b);
const same = (a, b, name) => ok(JSON.stringify(a) === JSON.stringify(b), name, (JSON.stringify(a) + ' is not ' + JSON.stringify(b)).slice(0, 500));
const dist = (a, b) => Math.hypot(...a.map((v, i) => v - b[i]));

/** A column and a tube brace with its gusset, the tube slotted for it. */
function knee(profile = 'HSS6X6X1/4', { cut = true } = {}) {
  const m = new M.Model(); const x = { m };
  m.change('x', (tx) => {
    x.col = tx.addMember({ type: 'column', profile: 'W12x65', start: [0, 0, 0], end: [0, 0, 4000] });
    x.br = tx.addMember({ type: 'brace', profile, start: [0, 0, 1500], end: [3000, 0, 4500] });
    x.c = tx.addConnection(K.newOne(tx.s, { type: 'gusset', brace: x.br, end: 'start', support: x.col, ...(cut ? {} : { params: { slotCut: 0, boltStd: 0 } }) }));
  });
  x.gu = x.c + '.gusset';
  x.build = () => B.build(m.state);
  x.seams = (a, b) => { const g = x.build(); return H.seams(g.byId.get(a), g.byId.get(b), { memberOf: (id) => m.member(id) }); };
  return x;
}
const handOf = (b, id) => b.welds.find((w) => w.hand === id);
const said = (b, id) => b.problems.filter((p) => p.ref === id).map((p) => p.text);

// ---- where a slotted tube can be welded ----
for (const profile of ['HSS6X6X1/4', 'HSS6X4X1/4', 'HSS6.625X0.280']) {
  const x = knee(profile), b = x.build(), tube = b.byId.get(x.br), plate = b.byId.get(x.gu), cut = Q.slotsOf(tube)[0], s = x.seams(x.br, x.gu).filter((q) => q.at.part === x.br);
  const along = s.filter((q) => q.length > cut.length / 2);
  same(along.length, 4, profile + ': four lines along the slot, two in each wall');
  ok(s.every((q) => q.at.kind === 'line' && q.path.every((p) => H.gapTo(tube, p) < 0.5 && H.gapTo(plate, p) <= 3)), profile + ': each on the tube and at the plate', JSON.stringify(s.map((q) => q.path.map((p) => [H.gapTo(tube, p), H.gapTo(plate, p)]))));
  ok(along.every((q) => q.length <= cut.length + 0.01), profile + ': no longer than the slot', along.map((q) => q.length).join());
  const mid = G.toWorld(tube.frame, 60, ...Q.slotEdges(tube)[0][0].slice(1).map((v, i) => v - (cut.plane === 'u' ? (i ? Math.sign(v) * cut.width / 2 : 0) : (i ? 0 : Math.sign(v) * cut.width / 2))), tube.voff);
  near(H.gapTo(tube, mid), cut.width / 2, 0.6, profile + ': in the middle of the slot there is no steel');
  const whole = knee(profile, { cut: false }); same(whole.seams(whole.br, whole.gu).filter((q) => q.at.part === whole.br && q.length > cut.length / 2).length, 0, profile + ': a tube that is not cut has none of them');
}
{   // the edges of slots of every kind lie on the outside of the tube
  const tube = (profile, cuts) => { const m = new M.Model(); let id; m.change('x', (tx) => { id = tx.addMember({ type: 'brace', profile, start: [0, 0, 0], end: [2000, 0, 0] }); for (const c of cuts) tx.addCut(id, c); }); return B.build(m.state).byId.get(id); };
  for (const profile of ['HSS6X4X1/4', 'HSS6.625X0.280']) {
    const p = tube(profile, [{ kind: 'endslot', end: 'start', plane: 'u', offset: 4, width: 16, length: 200, round: 1 }, { kind: 'endslot', end: 'end', plane: 'v', offset: 0, width: 13, length: 150 }, { kind: 'wallslot', walls: 'u-', x: 1000, y: 5, length: 300, width: 15 }]), e = Q.slotEdges(p);
    same(e.length, 6 + 6 + 4, profile + ': the edges of three slots');
    ok(e.flat().every((q) => H.gapTo(p, G.toWorld(p.frame, ...q, p.voff)) < 0.5), profile + ': all on steel');
    ok(e.slice(12).every((l) => l.every((q) => q[1] < 0)), profile + ': a slot in one wall has its edges there only');
    same([Q.slotDepth(p, 1000, -p.profile.width / 2 + 1, 5) > 7, Q.slotDepth(p, 1000, p.profile.width / 2 - 1, 5), Q.slotDepth(p, 500, 0, 0)], [true, 0, 0], profile + ': how deep in a slot');
  }
}

// ---- one weld there and one on the gusset, through every edit ----
/** The knee with a weld along the slot, made on site, and a short one of the gusset to the column. */
function welded(profile) {
  const x = knee(profile), a = x.seams(x.br, x.gu).find((q) => q.at.part === x.br), g = x.seams(x.gu, x.col).find((q) => q.at.kind === 'edge' && q.at.part === x.gu && q.at.edge >= 0);
  ok(a && g, 'a place on the tube and one on the gusset', JSON.stringify([a?.at, g?.at]));
  x.m.change('w', (tx) => { x.y1 = tx.addWeld({ on: [x.br, x.gu], at: a.at, type: 'fillet', size: 5, field: true }); x.y2 = tx.addWeld({ on: [x.gu, x.col], at: { ...g.at, from: 20, to: 120 }, type: 'fillet', size: 6, sides: 'both' }); });
  return x;
}
for (const profile of ['HSS6X6X1/4', 'HSS6.625X0.280']) {
  const x = welded(profile), { m } = x, b0 = x.build(), tube = b0.byId.get(x.br), w1 = handOf(b0, x.y1), w2 = handOf(b0, x.y2), P1 = w1?.path, P2 = w2?.path, L = Q.slotsOf(tube)[0].length;
  ok(P1 && P2, profile + ': both are made', [...said(b0, x.y1), ...said(b0, x.y2)].join(' ')); near(w2.length, 200, 0.01, profile + ': both sides of the short one');
  ok(!b0.problems.some((p) => [x.y1, x.y2].includes(p.ref) && p.hard), profile + ': no hard problem', JSON.stringify([said(b0, x.y1), said(b0, x.y2)]));
  near(F.weldMetal(w1, b0).kg, 12.5 * w1.length * 7.85e-6, 1e-6, profile + ': its metal once');
  // the slot and the welds do not get in each other's way in the weights and the list
  near(Net.netWeight(tube), Net.netWeight(knee(profile).build().byId.get(x.br)), 1e-9, profile + ': the weld does not change the net weight of the tube');
  const rows = Wl.weldRows(m.state, b0, Mk.markParts(b0)); same([x.y1, x.y2].map((y) => rows.find((r) => r.hand === y)?.field), ['field', 'shop'], profile + ': both in the list');

  // the file
  const text = m.toJSON(), re = M.readModel(text); same(JSON.parse(text).version, M.VERSION_JOINTS, profile + ': the newest file version, for its bolts');
  same([re.state.welds, re.state.connections, re.state.members], JSON.parse(JSON.stringify([m.state.welds, m.state.connections, m.state.members])), profile + ': the same after reading'); same(re.warnings, [], profile + ': and nothing to say');

  // copied
  const refs = [x.col, x.br].map((id) => ({ kind: 'member', id })), clip = Clip.readClip(JSON.stringify(Clip.copyClip(m.state, refs).clip)); same(clip.welds?.length, 2, profile + ': both welds in the clipboard');
  m.change('paste', (tx) => Clip.pasteInto(tx, clip, [0, 5000, 0]));
  { const b = x.build(), n = m.state.welds.slice(2).map((w) => handOf(b, w.id)); ok(n.length === 2 && n.every(Boolean) && [P1, P2].every((P, i) => P.every((p, k) => dist(n[i].path[k], [p[0], p[1] + 5000, p[2]]) < 0.01)), profile + ': the copies are at their places');
    const k = Mk.markParts(b); same(k.partMark.get(m.state.welds[2].on.find((q) => /^m/.test(q))), k.partMark.get(x.br), profile + ': the copied tube has the same mark'); }
  m.undo(); same(m.toJSON(), text, profile + ': undo of the paste');

  // mirrored
  m.change('mirror', (tx) => Tr.transformRefs(tx, m.state, refs, Tr.mirrorXf([0, 0], [0, 1])));
  { const b = x.build(), q = [handOf(b, x.y1), handOf(b, x.y2)], on = (line, p) => Math.min(...[0, 0.25, 0.5, 0.75, 1].map((k) => dist(H.pointAt(line, H.lengthOf(line) * k), p)));
    ok(q.every(Boolean), profile + ': both are there mirrored', [...said(b, x.y1), ...said(b, x.y2)].join(' '));
    if (q.every(Boolean)) ok([P1, P2].every((P, i) => [P[0], P.at(-1)].every((p) => { const o = [-p[0], p[1], p[2]]; return Math.min(on(q[i].path, o), on(q[i].pathFar || q[i].path, o)) < 0.05; })), profile + ': at the image of their lines');
    ok(q[0] && q[0].path.every((p) => H.gapTo(b.byId.get(x.br), p) < 0.5), profile + ': and on the edge of the mirrored slot'); }
  m.undo(); same(m.toJSON(), text, profile + ': undo of the mirror');

  // split past the slot, joined again; no cut through the slot
  let r; m.change('split', (tx) => { r = Ed.splitMembers(tx, [x.br], { kind: 'distance', x: 2000, from: 'start' }); });
  { const b = x.build(); same(r.pieces.length, 2, profile + ': split'); same([Q.slotsOf(b.byId.get(r.pieces[0])).length, Q.slotsOf(b.byId.get(r.pieces[1])).length], [1, 0], profile + ': the slot on the piece the gusset holds'); same(handOf(b, x.y1)?.path.map((p) => p.map(Math.round)), P1.map((p) => p.map(Math.round)), profile + ': the weld where it was'); }
  m.change('join', (tx) => Ed.joinMembers(tx, r.pieces)); same(handOf(x.build(), x.y1)?.path.map((p) => p.map(Math.round)), P1.map((p) => p.map(Math.round)), profile + ': and after joining');
  m.undo(); m.undo(); same(m.toJSON(), text, profile + ': undo of both');
  let no = false; try { m.change('split', (tx) => { const q = Ed.splitMembers(tx, [x.br], { kind: 'distance', x: L / 2 + (tube.length < G.len(G.sub(m.member(x.br).end, m.member(x.br).start)) ? G.len(G.sub(m.member(x.br).end, m.member(x.br).start)) - tube.length : 0), from: 'start' }); if (!q.pieces || q.pieces.length < 2) throw new Error('kept'); }); } catch { no = true; }
  ok(no && m.toJSON() === text, profile + ': no cut through the slot');

  // the slot turned off, and the gusset taken away
  m.change('off', (tx) => tx.updateConnection(x.c, { slotCut: 0 })); ok(handOf(x.build(), x.y1), profile + ': a whole tube keeps the weld on its wall'); m.undo();
  m.change('del', (tx) => tx.removeConnections([x.c])); same([m.state.welds?.length || 0, Q.slotsOf(x.build().byId.get(x.br)).length], [0, 0], profile + ': without the gusset neither the slot nor the welds'); m.undo(); same(m.toJSON(), text, profile + ': and back');
}

// ---- IFC ----
{
  const x = welded('HSS6X6X1/4'), b = x.build(), k = Object.assign(Mk.markParts(b), { footingMark: new Map() }), api = new W.IfcAPI(); await api.Init();
  const text = Ifc.writeIfc(x.m.state, b, k, Rb.bendingSchedule([]), { now: new Date('2026-12-13T00:00:00Z') }), r = await IfcIn.importIfc(W, api, new TextEncoder().encode(text)), b2 = B.build(r.state), hands = b2.welds.filter((w) => w.hand);
  same([r.state.welds?.length, b2.parts.reduce((s, p) => s + Q.slotsOf(p).length, 0)], [2, 1], 'IFC: two welds and one slot come back');
  for (const y of [x.y1, x.y2]) { const w = handOf(b, y); ok(hands.some((h) => Math.min(dist(h.path[0], w.path[0]), dist(h.path[0], w.path.at(-1)), dist((h.pathFar || h.path)[0], w.path[0]), dist((h.pathFar || h.path)[0], w.path.at(-1))) < 0.05 && Math.abs(h.length - w.length) < 0.05), 'IFC: at the same place ' + y, JSON.stringify([w.path, hands.map((h) => h.path)])); }
  same(new Set((text.match(/IFC[A-Z]+\('([^']{22})'/g) || []).map((s) => s.slice(-23))).size, (text.match(/IFC[A-Z]+\('([^']{22})'/g) || []).length, 'IFC: every id once');
}

// ---- issued sheets ----
{
  const x = welded('HSS6X6X1/4'), { m } = x, sets = () => { const b = x.build(), k = Mk.markParts(b); k.footingMark = new Map(); return [...Drw.drawingSet(m.state, b, k, { date: '2026-01-05' }).sheets, ...Shop.shopSet(b, k, { state: m.state, model: m.state.name, date: '2026-01-05', issues: m.state.issues }).sheets]; };
  const first = sets(); ok(first.length > 3 && first.every((s) => s.items.every((q) => !/NaN|undefined/.test(JSON.stringify(q)))), 'the sheets are drawn', first.length);
  m.change('issue', (tx) => tx.addIssues(Is.planIssue(first, [], first.map((s) => s.id), { date: '2026-01-05' })));
  const changed = () => { const now = sets(), st = Is.sheetStatus(now, m.state.issues); return now.filter((s) => st.get(s.id).issued && st.get(s.id).changed).map((s) => s.id); };
  same(changed(), [], 'issued: nothing has changed');
  const saved = m.toJSON(); { const re = M.readModel(saved); same(re.state.issues.length, first.length, 'the issues are in the file'); }
  m.change('size', (tx) => tx.updateWeld(x.y1, { size: 8 })); ok(changed().length > 0, 'another size of a weld on the slot: its sheets are to be issued again', changed().join()); m.undo(); same(changed(), [], 'and not after undo');
  m.change('gap', (tx) => tx.updateConnection(x.c, { slotGap: 5 })); { const c = changed(); ok(c.length > 0, 'a wider slot too', c.join()); } m.undo(); same(changed(), [], 'and not after undo');
  const plain = knee('HSS6X6X1/4', { cut: false }), bare = JSON.parse(plain.m.toJSON()).version; ok(bare < M.VERSION_CONN || M.VERSION_CONN === bare && plain.m.state.connections[0].params.slotCut !== undefined, 'a model with neither is of an older version', bare);
}

// ---- an issued project in another language (sheet-lang.js) ----
{
  const I = await load('i18n.js'), read = (l) => JSON.parse(fs.readFileSync(path.join(APP, 'lang', l + '.json'), 'utf8')), lang = (l) => I.init({ locale: l, strings: { ...read('en'), ...read(l) } });
  for (const profile of ['HSS6X6X1/4', 'HSS6.625X0.280']) {
    const x = welded(profile), { m } = x;
    m.change('more', (tx) => {   // every kind of symbol and of words
      const s = x.seams(x.br, x.gu).filter((q) => q.at.part === x.br), g = x.seams(x.gu, x.col).find((q) => q.at.part === x.gu && q.at.edge >= 0).at;
      tx.addWeld({ on: [x.br, x.gu], at: s[1].at, type: 'plug', size: 18, pitch: 60, tail: 'WPS 3' }); tx.addWeld({ on: [x.br, x.gu], at: s[2].at, type: 'fillet', size: 5, len: 30, pitch: 80, field: true });
      tx.addWeld({ on: [x.gu, x.col], at: { ...g, from: 130, to: 200 }, type: 'pjp', groove: { angle: 45, depth: 5, throat: 5 }, sides: 'both' }); tx.addWeld({ on: [x.gu, x.col], at: { ...g, from: 0, to: 15 }, type: 'cjp', groove: { angle: 45, root: 3, bar: true } });
      tx.addCut(x.br, { kind: 'wallslot', walls: 'u', x: 2500, y: 0, length: 200, width: 14, round: 1 });
    });
    const both = () => { const b = x.build(), k = Mk.markParts(b); k.footingMark = new Map(); return [Drw.drawingSet(m.state, b, k, { date: '2026-01-05', paper: 'A3', sections: true, places: true }), Shop.shopSet(b, k, { state: m.state, issues: m.state.issues, paper: 'A3' })]; };
    for (const set of both()) { const list = Is.planIssue(set.sheets, m.state.issues, set.sheets.map((q) => q.id), { date: '2026-01-05', plain: set.plain() }); m.change('issue', (tx) => tx.addIssues(list)); }
    const text = m.toJSON(), look = () => both().flatMap((set) => { const st = Is.sheetStatus(set.sheets, m.state.issues); return set.sheets.filter((q) => st.get(q.id).changed || q.clouds?.length).map((q) => q.id); }).sort();
    const found = {}; for (const l of ['en', 'es-MX', 'is', 'ar']) { lang(l); m.load(text); same(look(), [], profile + ': opened in ' + l + ', as issued'); m.change('size', (tx) => tx.updateWeld(x.y1, { size: 8 })); found[l] = look().join(); }
    ok(found.en && new Set(Object.values(found)).size === 1, profile + ': and a change is seen in the same sheets', JSON.stringify(found)); lang('en');
  }
}

// ---- the sheet of an assembly with welds put in by hand, drawn from another one like it ----
for (const [xs, each, flip] of [[[1500, 4000], 2], [[1500], 1], [[1500, 4000], 2, true]]) {   // flip: the others lie the other way round, half a turn about the vertical
  const total = 3 * xs.length * each;
  const m = new M.Model(), q = [];
  m.change('three', (tx) => { for (const y of [0, 2000, 4000]) { const b = tx.addMember({ type: 'beam', profile: 'W12x26', start: [flip && y ? 6000 : 0, y, 3000], end: [flip && y ? 0 : 6000, y, 3000] }); q.push([b, ...xs.map((x0) => (flip && y ? 5800 - x0 : x0)).map((x) => tx.addMember({ type: 'plate', profile: 'PL12x150', start: [x, y, 3075], end: [x + 200, y, 3075], attach: b, rotation: 90 }))]); } });
  const g = B.build(m.state), welds = [];
  m.change('w', (tx) => { for (const [b, ...pl] of q) for (const p of pl) for (const s of H.seams(g.byId.get(p), g.byId.get(b)).filter((c) => c.at.part === p && c.at.edge >= 0 && c.length > 120).slice(0, each)) welds.push(tx.addWeld({ on: [p, b], at: flip ? s.at : { ...s.at, from: 20, to: 120 }, type: 'fillet', size: 8 })); });
  same(welds.length, total, 'the welds on each plate'); same(B.build(m.state).problems.filter((p) => p.hard && welds.includes(p.ref)).map((p) => p.text), [], 'each in its place');
  const set = () => { const b = B.build(m.state), k = Mk.markParts(b); k.footingMark = new Map(); return Drw.drawingSet(m.state, b, k, { date: '2026-01-05', paper: 'A3' }).sheets; }, sheet = () => set().find((s) => s.id === 'assembly:B1'), clouds = () => [...new Set(sheet().clouds.map((c) => c.key))].join();
  same(set().filter((s) => s.kind === 'assembly').map((s) => s.id), ['assembly:B1'], 'the three are one assembly');
  const first = set(); m.change('issue', (tx) => tx.addIssues(Is.planIssue(first, [], first.map((s) => s.id), { date: '2026-01-05' })));
  m.change('gone', (tx) => tx.removeMembers(q[0])); same(clouds(), '', 'the first one deleted: no cloud on the sheet of the others'); m.undo();
  const some = (fn) => m.change('some', (tx) => { for (const [i, y] of welds.entries()) if (i % (total / 3) === 0) fn(tx, y); });
  some((tx, y) => tx.updateWeld(y, { size: 10 })); ok(clouds() !== '', 'another size in all of them: clouded', clouds()); m.undo();
  some((tx, y) => tx.updateWeld(y, { at: { ...m.state.welds.find((w) => w.id === y).at, from: 60, to: 160 } })); ok(flip || clouds() !== '', 'or in another place'); m.undo();
  {   // a record of another piece that is still there
    const { keyNow } = await load('sheet-moves.js'), b = B.build(m.state), k = Mk.markParts(b), s = sheet(), swap = (key) => key.split('|').map((x, i) => (i === 2 ? x.replace(/m\d+/g, (id) => { const n = q[0].indexOf(id); return q[1][n]; }).split('+').sort().join('+') : i === 5 ? 'y' + (+x.slice(1) + total / 3) : x)).join('|');
    const keys = flip ? [] : s.marks.filter((x) => x.kind === 'weld' && /\|y\d+$/.test(x.key)).map((x) => x.key); same(keys.map((x) => keyNow({ key: swap(x), own: q[1][0] }, s, { state: m.state, built: b, marks: k })), keys, 'each weld of the second is that of the first in its place');
  }
  // a symbol changed on that sheet stays with its weld, whichever of the pieces is drawn
  const { formOf } = await load('weld-symbol.js'), { rehome } = await load('sheet-anchor.js'), marksOf = (s) => s.marks.filter((x) => x.kind === 'weld' && /\|y\d+/.test(x.key)), drawn = (s, h) => s.items.filter((i) => i.k === 'text' && i.s === h).map((i) => [i.x, i.y].map((v) => Math.round(v)).join()).join(' ');
  const made = () => { const built = B.build(m.state), marks = Mk.markParts(built); marks.footingMark = new Map(); return { built, marks }; }, change = m.change.bind(m); let before; m.follow = (tx, st) => rehome(tx, st, { ...before, after: made }); m.change = (...a) => { before = made(); return change(...a); };   // as the app does (detailcraft.js follow)
  const s0 = sheet(), all = marksOf(s0); ok(all.length > 0, 'its symbols can be picked', all.length);
  for (const pick of [all[0], all.at(-1)]) {
    m.change('own', (tx) => tx.setSheetRecord('sheetEdits', { sheet: s0.id, own: s0.own, kind: 'weld', key: pick.key, over: { arrow: { type: 'fillet', size: 11 }, other: null }, was: formOf(B.build(m.state).welds.filter((w) => Drw.weldId(w) === pick.id)) }));
    const was = drawn(sheet(), '11'); ok(was, 'the changed symbol is drawn', pick.key);
    m.change('gone', (tx) => tx.removeMembers(q[0])); { const s = sheet(); ok(s.own !== s0.own && drawn(s, '11') === was, 'and drawn from another piece, the first being gone', [s.id, s.own, drawn(s, '11'), was].join(' / ')); } m.undo(); m.undo();
  }
}

// ---- a slot too short for its gusset ----
{
  const { clashCheck } = await load('clash.js');
  for (const profile of ['HSS6X6X1/4', 'HSS6.625X0.280']) {
    const x = knee(profile), n = () => clashCheck(x.m.state, x.build()).clashes.length, cut = Q.slotsOf(x.build().byId.get(x.br))[0], { conn: _c, ref: _r, ...own } = cut;
    same(n(), 0, profile + ': the gusset fits in its slot'); x.m.change('typed', (tx) => tx.addCut(x.br, { ...own, length: 100 })); same(n(), 1, profile + ': a shorter one typed by hand is a clash'); x.m.undo();
    x.m.change('typed', (tx) => tx.addCut(x.br, { ...own, width: 5 })); same(n(), 1, profile + ': and one too narrow');
    const old = knee(profile, { cut: false }); same(clashCheck(old.m.state, old.build()).clashes.length, 0, profile + ': a tube with only a note says nothing, as before');
  }
}

// ---- symbols ----
{
  const { drawWeld, weldFrom } = await load('weld-symbol.js'), said = (w) => { const out = []; drawWeld({ P() {}, C() {}, T: (s) => out.push(s) }, { tips: [[0, 0]], knee: [5, 5], dir: 1, h: 2 }, w); return out; };
  ok(said(weldFrom({ hand: 'y1', kind: 'plug', size: 20, pitch: 100, sides: 'near' })).includes('Ø20') && said(weldFrom({ hand: 'y1', kind: 'plug', size: 20, len: 60, pitch: 100, sides: 'near' })).includes('20'), 'a round plug has its diameter sign, a slot its width');
  const x = welded('HSS6X6X1/4'), notes = (units) => { const b = x.build(), k = Mk.markParts(b); k.footingMark = new Map(); return Drw.drawingSet(x.m.state, b, k, { date: '2026-01-05', dims: units ? { units } : undefined }).sheets.flatMap((s) => s.items.filter((i) => i.k === 'text').map((i) => i.s)); };
  ok(notes().some((q) => /6 mm fillet weld/.test(q) && !/gusset to support/.test(q)), 'the words give the size with its unit'); ok(!notes('ftin').some((q) => /"\s*mm/.test(q)), 'and in feet and inches no mm after it', notes('ftin').filter((q) => /"\s*mm/.test(q)).join());
  ok(said({ arrow: { type: 'plug', size: 20 } }).includes('20'), 'a symbol placed on a sheet before stays as it was');
}

// ---- live sharing: a slot and a weld in one edit ----
{
  const { createLive } = await load('live.js'), a = knee(), b = new M.Model(); b.load(a.m.toJSON());
  const wire = [], A = createLive(() => a.m), R = createLive(() => b);
  A.bind({ c: 1, on() {}, localChange: (q) => wire.push(q), undoStack: [], redoStack: [], pending: [], canUndo: () => false, canRedo: () => false });
  const at = a.seams(a.br, a.gu).find((q) => q.at.part === a.br).at;
  a.m.change('both', (tx) => { tx.addCut(a.br, { kind: 'wallslot', walls: 'u', x: 2500, y: 0, length: 200, width: 14 }); tx.addWeld({ on: [a.br, a.gu], at, type: 'fillet', size: 5 }); });
  ok(wire.length > 0, 'live: it is sent'); for (const q of wire) { const why = R.validate(q.ops); ok(why === null, 'live: let in', why); R.apply(q.ops, 'remote'); }
  same([b.state.welds, b.state.members], JSON.parse(JSON.stringify([a.m.state.welds, a.m.state.members])), 'live: the same on the other side');
}
console.log(pass + ' passed, ' + fail + ' failed'); process.exit(fail ? 1 : 0);
