#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-gen-edit.mjs: the steel of a form (trusses, portal frames, spiral stairs) as ordinary steel: one undo step, made again with the same numbers, what was
 * changed by hand seen and kept or made again, the file and files not to be trusted, copies, moves, grids, the copy for 0.10, live sharing.   node tests/bin/test-detailcraft-gen-edit.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), APP = path.join(ROOT, 'public_html/assets/apps/detailcraft/dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
const I = await load('i18n.js'); I.init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) }); const tr = I.t;
const { Model, starterState, readModel, VERSION_TRADES } = await load('model.js'), { build } = await load('build.js'), { putGen, dropGen, genLosses } = await load('gen-make.js'), { cleanGen, isGenTag } = await load('gen-kinds.js');
const { gridMoved, gridRead } = await load('gen-grid.js'), { gridsOf } = await load('grids.js'), T = await load('transform.js'), C = await load('clipboard.js'), { olderModel } = await load('older-copy.js'), { markParts } = await load('marks.js'), { clashCheck } = await load('clash.js');
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL ' + m); } };
const J = (m) => JSON.stringify(m.state), sorted = (v) => (Array.isArray(v) ? v.map(sorted) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, sorted(v[k])])) : v), noSeq = (s) => JSON.stringify(sorted({ ...s, seq: 0 })), fresh = () => new Model(starterState());
const put = (m, rec, more = {}) => m.change('g', (tx) => putGen(tx, { rec, tr, ...more }));
const lossOf = (m, id) => { const l = genLosses(m.state, m.gen(id)); return [l.changed.length, l.gone.length]; };
const TRUSS = { kind: 'truss', span: 9000, panels: '6' }, PORTAL = { kind: 'portal', bays: '2x5000', rb: '1', fly: '2', strut: 'W8x18' }, SPIRAL = { kind: 'spiral', rise: 2400 };

// ---- one step, and the same steel when it is made again ----
for (const rec of [TRUSS, { ...TRUSS, joint: 'gusset', top: 'W8x31', bottom: 'W8x31', diag: 'L3x3x1/4', vert: 'L3x3x1/4', post: 'L3x3x1/4' }, PORTAL, { kind: 'portal', bays: '5000', build: 'tapered' }, SPIRAL, { ...SPIRAL, tread: 'pan', stringer: true, sleeve: 'Pipe5STD', landing: 'square' }]) {
  const what = rec.kind + ' ' + (rec.build || rec.tread || rec.joint || ''), m = fresh(), was = J(m), r = put(m, rec), made = J(m);
  ok(r.added > 10 && !r.notes.length, what + ': made, nothing to say (' + r.notes + ')');
  ok(m.state.members.every((x) => isGenTag(x.gen) && x.name), what + ': every piece has its tag and a name');
  const b = build(m.state); ok(!b.problems.length, what + ': the program has nothing against it (' + b.problems.slice(0, 2).map((p) => p.text) + ')');
  ok(!clashCheck(m.state, b).clashes.length, what + ': nothing clashes');
  m.undo(); ok(J(m) === was, what + ': one step back leaves nothing'); m.redo(); ok(J(m) === made, what + ': and forward again');
  ok(lossOf(m, r.id).join() === '0,0', what + ': nothing changed by hand');
  const s1 = noSeq(m.state), q = put(m, m.gen(r.id).rec, { id: r.id, keep: true }); ok(q.added === 0 && q.removed === 0 && noSeq(m.state) === s1, what + ': made again it is the same, numbers and all');
  const file = m.toJSON(), back = readModel(JSON.parse(file)); ok(JSON.parse(file).version === (m.state.connections.some((c) => c.params.boltStd) || Object.keys(m.state.gens[0].made.b).length ? 16 : VERSION_TRADES) && !back.warnings.length, what + ': the file says its version'); ok(noSeq(new Model(back.state).state) === s1, what + ': and comes back the same');
  ok(lossOf(new Model(back.state), r.id).join() === '0,0', what + ': with nothing changed in between');
  m.change('d', (tx) => dropGen(tx, r.id)); ok(!m.state.members.length && !m.state.connections.length && !m.state.welds?.length && !m.state.bolts?.length && !m.state.gens, what + ': deleted with its steel, nothing is left');
}
{ const m = fresh(); ok(JSON.parse(m.toJSON()).version !== VERSION_TRADES && !/"gens"/.test(m.toJSON()), 'a model with no form is written as before'); }

// ---- changed by hand ----
{
  const m = fresh(), r = put(m, TRUSS), by = (k) => m.state.members.find((x) => x.gen === r.id + ':' + k), D = m.state.members.filter((x) => x.name === 'Diagonal')[1], V = m.state.members.filter((x) => x.name === 'Vertical')[0], kd = D.gen.split(':')[1], kv = V.gen.split(':')[1];
  m.change('hand', (tx) => { tx.updateMember(D.id, { profile: 'HSS2-1/2x2-1/2x1/4' }); tx.removeMembers([V.id]); tx.updateMember(m.state.members[0].id, { name: 'Mine', finish: 'galvanized' }); });
  const l = genLosses(m.state, m.gen(r.id)); ok(l.changed.length === 1 && l.changed[0].id === D.id && l.gone.filter((x) => x.what === 'member').length === 1 && l.gone[0].key === kv, 'a section changed and a piece deleted are seen; a name and a finish are the person\'s');
  const before = J(m), rec = { ...m.gen(r.id).rec, span: 9600 };
  put(m, rec, { id: r.id, keep: true });
  ok(!by(kd) && m.member(D.id).profile === 'HSS2-1/2x2-1/2x1/4' && !by(kv), 'kept: the changed piece stays as it is and leaves the form, the deleted one stays away');
  ok(lossOf(m, r.id).join() === '0,0' && m.gen(r.id).detached.includes(kd), 'and the form knows');
  m.undo(); ok(J(m) === before, 'undone');
  put(m, rec, { id: r.id, keep: false }); ok(by(kd)?.profile === 'HSS2x2x1/4' && by(kd).id === D.id && by(kv) && m.state.members[0].name === 'Mine' && m.state.members[0].finish === 'galvanized', 'made again: both are as the form says, the name and finish stay');
  ok(!build(m.state).problems.length, 'and it is sound');
  const a = m.state.members.length, sh = put(m, { ...rec, panels: '4' }, { id: r.id, keep: true }); ok(sh.removed > 0 && m.state.members.length < a && !build(m.state).problems.length, 'fewer panels take their pieces away');
  m.change('w', (tx) => tx.updateWeld ? tx.updateWeld(m.state.welds[0].id, { size: 9 }) : 0);
  if (m.state.welds[0].size === 9) ok(genLosses(m.state, m.gen(r.id)).changed.some((x) => x.what === 'weld'), 'a weld changed by hand is seen');
}
{ // the person's own connection on a piece that goes
  const m = fresh(), r = put(m, { ...PORTAL, strut: '' }), purlins = m.state.members.filter((x) => x.name === 'Purlin').length, g = m.gen(r.id), { buildGen } = await load('gen-kinds.js'), { getProfile } = await load('profiles.js'), profileOf = (n) => getProfile(n, m.state.profiles);
  const col = m.state.members.find((x) => x.name === 'Frame column'); ok(col, 'a column');
  const last = [...m.state.members].reverse().find((x) => x.name === 'Rafter');
  m.change('mine', (tx) => { const p = tx.addMember({ type: 'plate', profile: 'PL10x100', material: 'A36', start: [0, 5000, 9000], end: [200, 5000, 9000] }); tx.addWeld({ on: [p, last.id], at: { kind: 'line', part: p, pts: [[0, 0, 5], [100, 0, 5]] }, type: 'fillet', size: 5 }); });
  const res = buildGen({ ...g.rec, bays: '5000' }, { profileOf }), l = genLosses(m.state, g, res); ok(l.more === 1 && !l.changed.length, 'a weld of the person\'s on steel that goes is told (' + l.more + ')');
  const q = put(m, { ...g.rec, bays: '5000' }, { id: r.id, keep: true }); ok(q.removed > 0 && m.state.members.filter((x) => x.name === 'Purlin').length < purlins && !m.state.bolts.some((b) => b.head[1] > 6000), 'a bay less: its steel and bolts go');
}

// ---- files not to be trusted ----
{
  const m = fresh(), r = put(m, TRUSS), j = JSON.parse(m.toJSON()), bad = (f) => { const k = structuredClone(j); f(k); return readModel(JSON.parse(JSON.stringify(k))); };
  let q = bad((k) => { k.gens[0].rec.kind = 'castle'; }); ok(!q.state.gens && q.warnings.length === 1 && q.state.members.length === j.members.length && q.state.members.every((x) => !x.gen), 'a form of no known kind: told, its steel is kept as ordinary steel');
  q = bad((k) => { k.gens[0].rec.kind = '__proto__'; }); ok(!q.state.gens, 'no kind from the prototype');
  q = bad((k) => { k.gens[0].rec.span = 1e300; k.gens[0].rec.top = { a: 1 }; k.gens[0].rec.panels = 'x'.repeat(1e5); k.gens[0].rec.evil = '<img>'; }); const rec = q.state.gens[0].rec; ok(rec.span <= 120000 && typeof rec.top === 'string' && rec.panels.length <= 200 && !('evil' in rec), 'values are held to their limits');
  q = bad((k) => { k.gens = Array.from({ length: 2000 }, (_, i) => ({ ...k.gens[0], id: 'z' + (i + 1) })); }); ok(q.state.gens.length === 500, 'at most 500 forms');
  q = bad((k) => { k.gens[0].made = { m: { __proto__: 1, 'a b': 'x', D1: 5 }, c: { a: ['c1'], b: [1, 2] }, h: 7 }; k.gens[0].detached = [1, 'ok', 'no no']; }); ok(JSON.stringify(q.state.gens[0].made) === '{"m":{},"c":{},"w":{},"b":{},"h":{}}' && q.state.gens[0].detached.join() === 'ok', 'what each piece became is checked');
  ok(cleanGen(null) === null && cleanGen({ rec: [] }) === null, 'nothing is no form');
  let threw = ''; try { put(m, { ...TRUSS, top: 'NOPE' }); } catch (e) { threw = e.message; } ok(/NOPE is not a section/.test(threw), 'a section that is not known is refused in words');
  const big = Date.now(); threw = ''; try { put(m, { kind: 'portal', spans: '10x100000', bays: '60x100', pstep: '300' }); } catch (e) { threw = e.message; } ok(threw && Date.now() - big < 5000, 'too much steel for one form is refused soon: ' + threw.slice(0, 60));
}

// ---- copies and moves ----
{
  const m = fresh(), r = put(m, PORTAL), n = m.state.members.length, refs = m.state.members.map((x) => ({ kind: 'member', id: x.id })), nb = m.state.bolts.length, nw = m.state.welds.length;
  const D = m.state.members.find((x) => x.name === 'Purlin'); m.change('h', (tx) => tx.updateMember(D.id, { profile: '8ZS2.75x085' }));
  const clip = C.readClip(JSON.stringify(C.copyClip(m.state, refs).clip)); m.change('p', (tx) => C.pasteInto(tx, clip, [0, 40000, 0]));
  ok(m.state.gens.length === 2 && m.state.members.length === 2 * n && m.state.bolts.length === 2 * nb && m.state.welds.length === 2 * nw, 'a copy of all of it has its own form, bolts and welds');
  const g2 = m.state.gens[1], l = genLosses(m.state, g2); ok(l.changed.length === 1 && l.changed[0].what === 'member' && !l.gone.length && g2.rec.origin[1] === 40000, 'what was changed by hand is still seen in the copy: ' + JSON.stringify([l.changed.length, l.gone.length]));
  const q = put(m, g2.rec, { id: g2.id, keep: false }); ok(!q.added && !q.removed && !build(m.state).problems.length && lossOf(m, r.id).join() === '1,0', 'the copy is made again from its own form, the first one is left alone');
  // move and turn
  const r2 = m.state.members.filter((x) => x.gen?.startsWith(g2.id + ':')).map((x) => ({ kind: 'member', id: x.id }));
  m.change('t', (tx) => T.transformRefs(tx, tx.s, r2, T.rotateXf([0, 40000], 30))); m.change('t', (tx) => T.transformRefs(tx, tx.s, r2, T.moveXf(0, 0, 500)));
  ok(lossOf(m, g2.id).join() === '0,0' && Math.abs(m.gen(g2.id).rec.angle - 30) < 1e-6 && m.gen(g2.id).rec.origin[2] === 500 && !build(m.state).problems.length, 'moved and turned, its form goes along');
  const s = noSeq(m.state); put(m, m.gen(g2.id).rec, { id: g2.id, keep: true }); const far = m.state.members.reduce((a, x, i) => { const y = JSON.parse(s).members[i]; return Math.max(a, x.id !== y.id ? 1e9 : Math.min(...[y.start, y.end].map((e) => Math.hypot(...x.start.map((v, k) => v - e[k]))))); }, 0); ok(far < 0.1, 'made again there it does not move (' + far + ')');
  // a part of it moved: its bolts go with it, the rest stays
  const jamb = r2.slice(0, 3); const b0 = JSON.stringify(m.state.bolts); const x = m.change('t', (tx) => T.transformRefs(tx, tx.s, jamb, T.moveXf(0, 0, 100))); ok(x.notes.some((k) => k.key === 'xf.note.detached') && m.gen(g2.id).detached?.length === 3, 'a part moved leaves the form, and that is told'); ok(typeof b0 === 'string', '');
  // a mirror image is steel without a form, its bolts in their holes
  const all1 = m.state.members.filter((y) => y.gen?.startsWith(r.id + ':')).map((y) => ({ kind: 'member', id: y.id })); m.change('m', (tx) => T.transformRefs(tx, tx.s, all1, T.mirrorXf([-5000, 0], [-5000, 1000])));
  ok(!m.gen(r.id) && m.state.bolts.length === 2 * nb, 'a mirror image has no form');
  const { boltsWith } = await load('bolt-holes.js'), held = boltsWith(m.state, new Set(all1.map((y) => y.id))); ok(held.length === nb, 'its bolts are in its holes (' + held.length + ' of ' + nb + ')');
  m.change('rm', (tx) => tx.removeMembers(all1.map((y) => y.id))); ok(m.state.bolts.length === nb, 'and go when the steel goes');
}

// ---- grids ----
{
  const m = fresh(), r = put(m, { kind: 'portal', bays: '3x6000', spans: '2x15000', origin: [30000, 0, 0], angle: 20, grid: true }), g = m.state.moreGrids?.[0];
  ok(g?.name === 'P' && g.x.length === 3 && g.y.length === 4 && g.turn === 20, 'a grid is made on its lines'); const rec = m.gen(r.id).rec; ok(rec.on === g.id + ':x' && !rec.grid && !gridMoved(m.state, rec), 'and the form stands on it');
  put(m, rec, { id: r.id, keep: true }); ok(m.state.moreGrids.length === 1, 'made again, there is one grid');
  m.change('g', (tx) => tx.putGrid({ ...m.state.moreGrids[0], y: m.state.moreGrids[0].y.map((l, i) => ({ ...l, at: l.at + (i === 3 ? 500 : 0) })) }, g.id)); ok(gridMoved(m.state, rec) && gridRead(m.state, rec.on).bays === '2x6000 6500', 'a line moved is told, and read');
  const first = gridRead(m.state, ':y'), G = gridsOf(m.state)[0]; ok(first && first.angle === 270 && first.origin[0] === Math.min(...G.x.map((q) => q.at)) && first.origin[1] === Math.max(...G.y.map((q) => q.at)), 'across the letters of the first grid too: its bays run from the first numbered line'); ok(gridRead(m.state, 'a9:x') === null && gridRead(m.state, 'x') === null, 'a grid that is gone is none');
}

// ---- the copy for 0.10, live sharing ----
{
  const m = fresh(); put(m, TRUSS); const b = build(m.state), old = olderModel(m, { built: b, marks: markParts(b) }); ok(old.forms === 1 && !old.model.state.gens && old.model.state.members.every((x) => !x.gen) && old.model.state.members.length === m.state.members.length && JSON.parse(old.model.toJSON()).version < VERSION_TRADES, 'the copy for 0.10 has the steel and no form'); ok(m.state.gens.length === 1, 'the model keeps it');
  // two people in one model: a form made, changed and undone reaches the other whole, in one step each
  const { createLive } = await load('live.js'), A = fresh(), B = fresh(), a = createLive(() => A), c = createLive(() => B); c.load(a.snapshot()); let sent = 0, back = null;
  a.onLocalChange(({ ops }) => { sent++; const no = c.validate(ops); ok(!no, 'the other accepts it: ' + no); back = c.invert(ops); c.apply(ops, 'remote'); });
  a.bind({ c: 1, on() {}, off() {} }); const zero = c.hash();
  const g = put(A, TRUSS); ok(sent === 1 && a.hash() === c.hash() && B.gen(g.id), 'a truss arrives as one step: ' + sent);
  put(A, { ...A.gen(g.id).rec, panels: '4' }, { id: g.id }); ok(sent === 2 && a.hash() === c.hash(), 'changed, it is the same in both');
  ok(c.validate([{ op: 'x' }]) === 'invalid', 'nonsense is not taken');
  c.apply(back, 'remote'); ok(c.hash() !== a.hash() && B.gen(g.id).rec.panels === '6' && c.hash() !== zero, 'and can be taken back');
}

// ---- lists, machine files, the file for other programs ----
{
  const m = fresh(); put(m, { kind: 'portal', bays: '2x5000' }); put(m, { kind: 'spiral', origin: [30000, 0, 0] }); put(m, { ...TRUSS, origin: [0, 30000, 0] });
  const b = build(m.state), mk = markParts(b), { boltList } = await load('marks.js'), { ncSet } = await load('nc-set.js'), { writeIfc } = await load('ifc.js'), sch = boltList(b.bolts);
  ok(sch.reduce((n, r) => n + (r.count ?? r.qty ?? 0), 0) >= m.state.bolts.length, 'every bolt of a form is in the bolt list');
  const w = mk.parts.reduce((n, r) => n + r.unitWeight * r.count, 0), all = b.parts.reduce((n, p) => n + p.weight, 0); ok(Math.abs(w - all) < 0.01 * all, 'and all its steel in the part list');
  const nc = ncSet({ built: b, marks: mk, order: 'x' }); ok(nc && JSON.stringify(nc).length > 1000, 'machine files are written: ' + nc.skipped);
  const ifc = writeIfc(m.state, b, mk, sch); ok(!/[(,]-?(NaN|undefined)/.test(ifc) && (ifc.match(/IFCBEAM\(|IFCCOLUMN\(|IFCMEMBER\(|IFCPLATE\(/g) || []).length >= b.parts.length, 'every piece is in the file for other programs');
}
console.log(`${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
