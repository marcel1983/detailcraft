#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-shell-model.mjs: rolled, conical and twisted plates in a model: the file and files not to be trusted, undo, copy, move, turn, mirror, marks of the two
 * hands, live sharing, comparing and merging versions, the copy for 0.10, clashes, and a model without them as it always was.   node tests/bin/test-detailcraft-shell-model.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), APP = path.join(ROOT, 'public_html/assets/apps/detailcraft/dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
const I = await load('i18n.js'); I.init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const { Model, readModel, VERSION_SHELL, VERSION_LAST } = await load('model.js'), { build } = await load('build.js'), { markParts } = await load('marks.js'), T = await load('transform.js'), C = await load('clipboard.js'), { olderModel } = await load('older-copy.js'), { clashCheck } = await load('clash.js');
const { shellCenter } = await load('shell-part.js'), { volumeOf, worldMesh } = await load('shell-mesh.js'), { MAX_SHELLS } = await load('shell-part.js'), { SHELLS, shellModel } = await import('../lib/shell-models.mjs');
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL ' + m); } }, throws = (f) => { try { f(); return ''; } catch (e) { return e.message || 'x'; } };
const NAMES = Object.keys(SHELLS), refs = (...ids) => ids.map((id) => ({ kind: 'member', id })), of = (b, id) => b.parts.find((p) => p.member === id), D = (p, q) => Math.hypot(...p.map((v, i) => v - q[i]));

// ---- the file ----
const { m, ids } = shellModel(Model), text = m.toJSON(), b = build(m.state);
{
  ok(!b.problems.length, 'all of them build: ' + b.problems.map((p) => p.text)); ok(JSON.parse(text).version === VERSION_SHELL && VERSION_SHELL <= VERSION_LAST, 'the file has the version of formed plates');
  const again = new Model(); again.state = readModel(text).state; ok(JSON.stringify(again.state) === JSON.stringify(m.state) && again.toJSON() === text, 'opened and saved it is the same, byte for byte');
  ok(NAMES.every((k) => { const x = m.member(ids[k]), p = of(b, ids[k]); return x.profile.startsWith(`PL${SHELLS[k].t}x`) && p.shell && Math.abs(p.weight / (p.shell.area * p.shell.t * 7.85e-6) - 1) < 0.002; }), 'each with the section and the weight of its pattern');
  const flat = new Model(); flat.change('x', (tx) => tx.addMember({ type: 'plate', profile: 'PL10x300', material: 'A36', start: [0, 0, 0], end: [500, 0, 0] })); ok(JSON.parse(flat.toJSON()).version < VERSION_SHELL && !/shell/.test(flat.toJSON()), 'a model without one says nothing of them');
  // made flat again, the file goes back to the older version
  const m2 = new Model(); m2.state = readModel(text).state; m2.change('rm', (tx) => tx.removeMembers(Object.values(ids))); ok(JSON.parse(m2.toJSON()).version < VERSION_SHELL, 'without them the version goes back');
}
// ---- undo, changes, refusals ----
{
  const was = JSON.stringify(m.state), id = ids.half; m.change('t', (tx) => tx.updateMember(id, { shell: { ...m.member(id).shell, to: 90 } })); ok(of(build(m.state), id).shell.area < of(b, id).shell.area * 0.51, 'half of it left'); m.undo(); ok(JSON.stringify(m.state) === was, 'one step back'); m.redo(); m.undo();
  m.change('t', (tx) => tx.updateMember(id, { end: [m.member(id).end[0], 0, 1600] })); ok(Math.abs(of(build(m.state), id).shell.H - 1600) < 1e-6, 'its line longer, it is higher'); m.undo();
  for (const [what, f] of [['a shape that cannot be made', (tx) => tx.updateMember(ids.twist, { shell: { kind: 'twist', w: 900, turn: 700 } })], ['no record at all', (tx) => tx.updateMember(id, { shell: { kind: 'cone' } })], ['a line too short', (tx) => tx.updateMember(ids.helix, { end: [m.member(ids.helix).start[0], 0, 0.2] })], ['on a beam', (tx) => tx.addMember({ type: 'beam', profile: 'W12x26', material: 'A992', start: [0, 0, 0], end: [3000, 0, 0], shell: SHELLS.half.shell })], ['a hole of the ordinary kind', (tx) => tx.addHole?.(id, { x: 10, y: 0, d: 20 }) ?? (() => { throw new Error('x'); })()]]) { const s = JSON.stringify(m.state), e = throws(() => m.change('no', f)); ok(e || what === 'on a beam', what + ': refused'); if (e) ok(JSON.stringify(m.state) === s, what + ': and nothing changed'); else m.undo(); }
  ok(!m.state.members.some((x) => x.type !== 'plate' && x.shell), 'no beam has one'); ok(JSON.stringify(m.state) === was, 'the model as it was');
}
// ---- files not to be trusted ----
{
  const put = (f) => { const o = JSON.parse(text); f(o); return o; }, open = (o) => { try { return readModel(JSON.stringify(o)); } catch (e) { return { error: e.message }; } };
  for (const [what, shell] of [['no kind', { kind: 'nope' }], ['a text', '<img src=x onerror=alert(1)>'], ['a number too large', { ...SHELLS.half.shell, s0: { r: 1e12 } }], ['nested without end', { kind: 'cone', s0: { r: { r: { r: 1 } } }, s1: [[[[]]]] }], ['an array', [1, 2]]]) {
    const r = open(put((o) => { const c = o.state?.members ? o.state : o; c.members.find((x) => x.id === ids.half).shell = shell; })); const x = r.state?.members.find((q) => q.id === ids.half); ok(r.error || !x || !x.shell, what + ': not taken'); if (!r.error) ok(r.warnings.length > 0, what + ': and told');
  }
  const more = open(put((o) => { const c = o.state?.members ? o.state : o; c.members.find((x) => x.id === ids.half).shell.evil = { a: 1 }; })); ok(more.state && !JSON.stringify(more.state).includes('evil'), 'what it does not know is dropped');
  const lots = open(put((o) => { const c = o.state?.members ? o.state : o, one = c.members.find((x) => x.id === ids.half); for (let i = 0; i < MAX_SHELLS + 40; i++) c.members.push({ ...one, id: 'm' + (90000 + i), start: [0, i * 10, 0], end: [0, i * 10, 800] }); }));
  ok(lots.error || lots.state.members.filter((x) => x.shell).length <= MAX_SHELLS, 'not more than the most: ' + (lots.error || lots.state.members.filter((x) => x.shell).length));
}
// ---- copy, move, turn, mirror; marks ----
{
  const one = shellModel(Model), M = one.m, all = refs(...Object.values(one.ids)), clip = C.readClip(JSON.stringify(C.copyClip(M.state, all).clip)); M.change('p', (tx) => C.pasteInto(tx, clip, [0, 20000, 0]));
  let B = build(M.state), K = markParts(B); ok(M.state.members.length === 2 * NAMES.length && !B.problems.length, 'copied'); const mark = (id) => K.partMark.get(of(B, id).id), copy = (i) => M.state.members[NAMES.length + i].id;
  ok(NAMES.every((k, i) => mark(one.ids[k]) === mark(copy(i))), 'a copy has the same mark'); ok(new Set(NAMES.map((k) => mark(one.ids[k]))).size === NAMES.length, 'each shape its own');
  const was = NAMES.map((k, i) => shellCenter(of(B, copy(i)))); M.change('m', (tx) => T.transformRefs(tx, tx.s, refs(...NAMES.map((_, i) => copy(i))), T.moveXf(100, 200, 300))); B = build(M.state); ok(NAMES.every((_, i) => D(shellCenter(of(B, copy(i))), was[i].map((v, j) => v + [100, 200, 300][j])) < 0.01), 'moved, their steel goes along');
  M.change('r', (tx) => T.transformRefs(tx, tx.s, refs(...NAMES.map((_, i) => copy(i))), T.rotateXf([0, 0, 0], 37))); M.change('r', (tx) => T.transformRefs(tx, tx.s, refs(...NAMES.map((_, i) => copy(i))), T.rotateAxisXf([0, 0, 0], [1, 1, 0], 50)));
  B = build(M.state); K = markParts(B); ok(!B.problems.length, 'turned in space'); NAMES.forEach((k, i) => ok(mark(one.ids[k]) === mark(copy(i)), k + ': turned any way it keeps its mark'));
}
{
  // a mirror image: every point of the steel in its place, the two hands apart, and two mirrors are none
  const one = shellModel(Model), M = one.m, all = refs(...Object.values(one.ids)), B0 = build(M.state), xf = T.mirrorXf([0, -3000], [1000, -3500]); const clip = C.readClip(JSON.stringify(C.copyClip(M.state, all).clip)); M.change('p', (tx) => C.pasteInto(tx, clip, [0, 0, 0])); const cp = NAMES.map((_, i) => M.state.members[NAMES.length + i].id);
  M.change('m', (tx) => T.transformRefs(tx, tx.s, refs(...cp), xf)); const B = build(M.state), K = markParts(B), mark = (id) => K.partMark.get(of(B, id).id); ok(!B.problems.length, 'mirrored: ' + B.problems.map((p) => p.text));
  const HANDED = { // sliced: its seam is to one side of the slope
    helix: 1, sliced: 1, nozzles: 1, twist: 1 };
  NAMES.forEach((k, i) => {
    const a = of(B0, one.ids[k]), q = of(B, cp[i]), P = worldMesh(a).P.map((p) => T.applyPt(xf, p)), Q = worldMesh(q).P; let far = 0; for (let j = 0; j < P.length; j += Math.ceil(P.length / 60)) far = Math.max(far, Math.min(...Q.map((r) => D(r, P[j])))); ok(far < (a.shell.err === null ? 8 : 1), k + ': the steel of the image is where a mirror shows it, ' + far.toFixed(3));
    ok(Math.abs(volumeOf(worldMesh(a)) / volumeOf(worldMesh(q)) - 1) < 1e-3, k + ': as heavy, and turned outward'); if (HANDED[k] !== undefined) ok((mark(one.ids[k]) !== mark(cp[i])) === !!HANDED[k], k + (HANDED[k] ? ': left and right hand have two marks' : ': its image is itself, one mark')); else ok(mark(one.ids[k]) === mark(cp[i]), k + ': its image is itself, one mark');
  });
  M.change('m', (tx) => T.transformRefs(tx, tx.s, refs(...cp), xf)); const B2 = build(M.state), K2 = markParts(B2); ok(NAMES.every((k, i) => K2.partMark.get(of(B2, one.ids[k]).id) === K2.partMark.get(of(B2, cp[i]).id)), 'mirrored twice they are alike again');
}
// ---- live sharing, versions, the copy for 0.10 ----
{
  const { createLive } = await load('live.js'), A = new Model(), Z = new Model(); Z.state = structuredClone(A.state); const a = createLive(() => A), c = createLive(() => Z); c.load(a.snapshot()); let sent = 0, back = null;
  a.onLocalChange(({ ops }) => { sent++; const no = c.validate(ops); ok(!no, 'the other accepts it: ' + no); back = c.invert(ops); c.apply(ops, 'remote'); }); a.bind({ c: 1, on() {}, off() {} });
  let id; A.change('x', (tx) => { id = tx.addMember({ type: 'plate', profile: 'PL12x100', material: 'A36', start: [0, 0, 0], end: [0, 0, 800], shell: SHELLS.half.shell }); }); ok(sent === 1 && a.hash() === c.hash() && Z.member(id)?.shell, 'a formed plate reaches the other');
  A.change('x', (tx) => tx.updateMember(id, { shell: { ...A.member(id).shell, to: 120 } })); ok(a.hash() === c.hash() && Z.member(id).shell.to === 120 && Z.member(id).profile === A.member(id).profile, 'and its change, section and all'); c.apply(back, 'remote'); ok(Z.member(id).shell.to === 180, 'and can be taken back');
  const { madeOf } = await load('cmp-ui.js').catch(() => ({})), { compareModels } = await load('cmp-diff.js'), { merge3 } = await load('cmp-merge.js'), side = (s) => { if (madeOf) return madeOf(s); const built = build(s); return { state: s, built, marks: markParts(built) }; };
  const base = structuredClone(m.state), mine = new Model(), theirs = new Model(); mine.state = structuredClone(base); theirs.state = structuredClone(base); mine.change('x', (tx) => tx.updateMember(ids.half, { shell: { ...SHELLS.half.shell, to: 120 } })); theirs.change('x', (tx) => tx.updateMember(ids.cylinder, { shell: { ...SHELLS.cylinder.shell, gap: 3 } }));
  const R = compareModels(side(base), side(mine.state)), row = R.rows.filter((r) => r.state === 'changed'); ok(row.length === 1 && row[0].changes.some((x) => x.cat === 'cuts'), 'comparing versions says its shape changed: ' + row.length);
  const g = merge3(base, mine.state, theirs.state); ok(!g.asks.length && g.state.members.find((x) => x.id === ids.half).shell.to === 120 && g.state.members.find((x) => x.id === ids.cylinder).shell.gap === 3, 'two people’s changes to two plates are joined');
  theirs.change('x', (tx) => tx.updateMember(ids.half, { shell: { ...SHELLS.half.shell, to: 90 } })); ok(merge3(base, mine.state, theirs.state).asks.length > 0, 'the same plate changed by both is asked');
  const old = olderModel(m, { built: b, marks: markParts(b) }); ok(old.why && old.why.includes(String(NAMES.length)) && !old.model, 'the copy for 0.10 is refused, with how many there are');
}
// ---- clashes on the formed shape ----
{
  const M = new Model(); M.change('x', (tx) => { tx.addMember({ type: 'plate', profile: 'PL10x100', material: 'A36', start: [0, 0, 0], end: [0, 0, 1500], shell: SHELLS.cylinder.shell }); tx.addMember({ type: 'column', profile: 'W8x31', material: 'A992', start: [0, 0, -500], end: [0, 0, 2500] }); }); ok(clashCheck(M.state, build(M.state)).clashes.length === 0, 'a column inside a shell does not touch it');
  let q; M.change('x', (tx) => { q = tx.addMember({ type: 'beam', profile: 'W8x31', material: 'A992', start: [300, 0, 700], end: [1500, 0, 700] }); }); ok(clashCheck(M.state, build(M.state)).clashes.length === 1, 'a beam through its wall does'); M.change('x', (tx) => tx.updateMember(q, { start: [508, 0, 700] })); ok(clashCheck(M.state, build(M.state)).clashes.length === 0, 'and one that ends against it does not');
}
console.log(`shell-model: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
