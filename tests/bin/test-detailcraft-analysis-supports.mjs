#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-analysis-supports.mjs — supports on any place of a member (frame/frame-supports.js, analysis-held.js, frame/frame-supports-panel.js): reactions against those worked by hand, only the
 * member itself is held and cut, the model is never changed; they go with their member when it is trimmed, split, joined, moved, turned, mirrored and copied, and one whose member or place is gone is told;
 * the block of the panel; old projects as before. Invented models only.
 *   node bin/test-detailcraft-analysis-supports.mjs
 */
import path from 'node:path';
import fs from 'node:fs';
import { register } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { tick } from './small-page.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), APP = path.join(ROOT, 'public_html/assets/apps/detailcraft/dev'), load = (f) => import(pathToFileURL(path.join(APP, f)).href);
let bad = 0, n = 0; const ok = (v, what) => { n++; if (!v) { bad++; console.log('FAIL ' + what); } }, eq = (a, b, what) => ok(JSON.stringify(a) === JSON.stringify(b), `${what}: ${JSON.stringify(a)} for ${JSON.stringify(b)}`);
const near = (a, b, tol, what) => ok(Math.abs(a - b) <= tol, `${what}: ${a} for ${b}`);
const VENDOR = pathToFileURL(path.join(ROOT, 'public_html/assets/vendor')).href;
register('data:text/javascript,' + encodeURIComponent(`export async function resolve(s, c, n) { return s === 'three' ? { url: '${VENDOR}/three/current/three.module.js', format: 'module', shortCircuit: true } : n(s, c); }`));
const words = JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')), I18n = await load('i18n.js'); I18n.init({ strings: words }); const { t } = I18n;
const { Model, starterState } = await load('model.js'), { build } = await load('build.js'), { markParts } = await load('marks.js'), AN = await load('analysis.js'), H = await load('analysis-held.js'), FS = await load('frame/frame-supports.js');
const { memberExtremes } = await load('frame/frame-solve.js'), ED = await load('edit-members.js'), XF = await load('transform.js'), CL = await load('clipboard.js');

const P = FS.fixOf, model = (list, a) => { const m = new Model(starterState('S')), ids = []; m.change('f', (tx) => { for (const q of list) ids.push(tx.addMember({ material: 'A992', ...q })); if (a) tx.s.analysis = AN.cleanAnalysis({ bases: 'fixed', beamEnds: 'rigid', braces: 'pinned', cases: [{ id: 'D', name: 'D', kind: 'dead', selfWeight: 0, loads: a.loads(ids) }], combos: [{ id: 'C', name: 'C', factors: [{ case: 'D', f: 1 }] }], supports: a.supports(ids) }); }); return { m, ids }; };
const solve = (m) => { const r = AN.analyse(m.state, m.state.analysis); if (!r.sol.ok) throw new Error(JSON.stringify(r.sol.error)); return r; };
/** The reaction (kN) at a point of the frame. */
const at = ({ frame, sol }, p) => { const k = frame.model.nodes.findIndex((q) => Math.hypot(q.x - p[0], q.y - p[1], q.z - p[2]) < 0.01); return k < 0 ? null : [0, 1, 2].map((d) => sol.results['combo:C'].reactions[6 * k + d] / 1000); };
const beam = (y = 0, o = {}) => ({ type: 'beam', profile: 'W12x26', start: [0, y, 3000], end: [6000, y, 3000], ...o }), put = (member, where, kind, along = 0) => ({ at: [0, 0, 0], fix: P(kind, along), on: typeof where === 'number' ? { member, a: where } : { member, end: where } });

// ---- two spans of 2 m and 4 m under 10 kN/m: three moments, MB = w (l1³ + l2³) / (8 (l1 + l2)) = 15 kN·m; RA = 10 − 7.5 = 2.5, RC = 20 − 3.75 = 16.25, RB = 60 − 18.75 = 41.25 kN ----
const spans = (extra = []) => model([beam(), ...extra], { loads: ([b]) => [{ type: 'udl', member: b, dir: 'Z', w: -10 }], supports: ([b]) => [put(b, 'start', 'pinned'), put(b, 'end', 'slideX'), put(b, 2000, 'slideX')] });
{
  const { m, ids: [b] } = spans(), r = solve(m), before = JSON.stringify(m.state.members);
  near(at(r, [0, 0, 3000])[2], 2.5, 1e-3, 'the first support'); near(at(r, [2000, 0, 3000])[2], 41.25, 1e-3, 'the one in the middle'); near(at(r, [6000, 0, 3000])[2], 16.25, 1e-3, 'the last');
  const l = r.frame.parts.get(b), M = l.map((q) => memberExtremes(r.sol.prep, r.sol.results['combo:C'], q.k)); eq(l.map((q) => [q.s0, q.s1]), [[0, 2000], [2000, 6000]], 'one member of the results in two pieces');
  ok(JSON.stringify(m.state.members) === before && m.state.members.length === 1, 'the model is as it was'); near(Math.max(...M.map((e) => -e.My.min)) / 1e6, 15, 1e-3, 'the moment over the middle one'); ok(!r.frame.lost.length && r.frame.model.supports.length === 3, 'three supports, none lost');
  // an inch-exact place, and one so near the end that it is the end
  m.change('x', (tx) => { tx.s.analysis.supports[2].on.a = 5999; }); eq(solve(m).frame.model.supports.length, 2, 'one at 1 mm of the end is that of the end');
}
{ // another beam that only passes through the point is not held, and is not cut
  const { m, ids } = spans([{ type: 'beam', profile: 'W12x26', start: [2000, -1500, 3000], end: [2000, 1500, 3000] }]); m.change('s', (tx) => { tx.s.analysis.supports.push(put(ids[1], 'start', 'pinned', 1), put(ids[1], 'end', 'slideY', 1)); }); const r = solve(m);
  eq(r.frame.parts.get(ids[1]).length, 1, 'the one that passes stays whole'); near(at(r, [2000, 0, 3000])[2], 41.25, 1e-3, 'and takes nothing');
}
{ // a member that ends there shares the joint: what stands on it is held too
  const { m, ids } = spans([{ type: 'beam', profile: 'W12x26', start: [2000, 0, 3000], end: [2000, 1500, 3000] }]); m.change('s', (tx) => { tx.s.analysis.cases[0].loads.push({ type: 'point', member: ids[1], dir: 'Z', P: -4000, a: 0 }); }); near(at(solve(m), [2000, 0, 3000])[2], 45.25, 1e-3, 'its load goes down there');
}
{ // a truss without a column: 6 m, 2 m deep, 30 kN down at the top: 15 and 15; the thrust of the diagonals stays in the bottom chord
  const { m, ids } = model([beam(0, { start: [0, 0, 5000], end: [6000, 0, 5000] }), { type: 'brace', profile: 'HSS4x4x1/4', start: [0, 0, 5000], end: [3000, 0, 7000] }, { type: 'brace', profile: 'HSS4x4x1/4', start: [6000, 0, 5000], end: [3000, 0, 7000] }],
    { loads: () => [{ type: 'node', at: [3000, 0, 7000], F: [0, 0, -30000, 0, 0, 0] }], supports: ([c]) => [put(c, 'start', 'pinned'), put(c, 'end', 'slideX')] });
  m.change('y', (tx) => { tx.s.analysis.braces = 'rigid'; }); const r = solve(m), [a, b] = [at(r, [0, 0, 5000]), at(r, [6000, 0, 5000])]; near(a[2], 15, 1e-3, 'half on each'); near(b[2], 15, 1e-3, 'half on the other'); near(a[0], 0, 1e-6, 'no thrust on the supports'); void ids;
}
{ // a rolled beam: a quarter point of its chord, held in the middle of the arc
  const { m, ids: [b] } = model([beam(0, { curve: { rise: 600, axis: 'strong' } })], { loads: ([q]) => [{ type: 'udl', member: q, dir: 'Z', w: -10 }], supports: ([q]) => [put(q, 'start', 'pinned'), put(q, 'end', 'slideX'), put(q, 3000, 'slideX')] }), r = solve(m), p = H.pointOn(m.member(b), 3000);
  near(Math.abs(p[2] - 3000), 600, 0.01, 'the crown of it'); const [x, y, z] = [at(r, m.member(b).start)[2], at(r, p)[2], at(r, m.member(b).end)[2]]; near(x, z, 1e-3, 'the same at both ends'); ok(y > 25 && x > 0, 'and most of it in the middle: ' + [x, y, z]); const { reacted, applied } = r.sol.results['combo:C']; near(reacted[2] + applied[2], 0, 1, 'in balance');
}

// ---- its member or its place is gone ----
{
  const { m, ids: [b] } = spans(), kinds = () => AN.frameOf(m.state, m.state.analysis).lost.map((q) => q.kind);
  m.change('s', (tx) => { tx.updateMember(b, { end: [1500, 0, 3000] }); }); eq(kinds(), ['support-beyond'], 'the beam is now shorter'); m.undo(); eq(kinds(), [], 'undone');
  const other = spans([beam(3000)]); other.m.change('d', (tx) => { tx.removeMembers([other.ids[0]]); }); ok(AN.frameOf(other.m.state, other.m.state.analysis).lost.some((q) => q.kind === 'support-gone' && q.member === other.ids[0]), 'the beam was deleted'); other.m.undo(); eq(AN.frameOf(other.m.state, other.m.state.analysis).lost, [], 'and is back');
}

// ---- edits of the member ----
const mids = (m) => (m.state.analysis.supports || []).filter((s) => s.on?.a !== undefined).map((s) => [s.on.member, s.on.a]);
{
  const { m, ids: [b] } = spans(); let r; m.change('t', (tx) => { r = ED.trimMembers(tx, [b], { kind: 'plane', p: [500, 0, 0], n: [1, 0, 0] }, { end: 'start' }); }); if (r.done.length) eq(mids(m), [[b, 1500]], 'trimmed at the start: the same place of the steel'); else ok(false, 'trim: ' + JSON.stringify(r));
  near(H.pointOn(m.member(b), 1500)[0], 2000, 1e-6, 'which is where it was'); m.undo(); eq(mids(m), [[b, 2000]], 'undone');
  m.change('t', (tx) => { r = ED.trimMembers(tx, [b], { kind: 'plane', p: [2500, 0, 0], n: [1, 0, 0] }, { end: 'start' }); }); eq([mids(m), r.held], [[], 1], 'on the steel that was cut off: gone, and told'); m.undo();
}
{
  const { m, ids: [b] } = spans(); let r; m.change('c', (tx) => { r = ED.splitMembers(tx, [b], { kind: 'equal', n: 2 }, { gap: 0 }); }); const two = m.state.members.map((q) => q.id); eq(two.length, 2, 'cut in two: ' + JSON.stringify(r)); eq(mids(m), [[b, 2000]], 'it stays on the piece it is on');
  near(at(solve(m), [2000, 0, 3000])[2], 41.25, 1e-2, 'and holds the same'); m.change('p', (tx) => { tx.s.analysis.supports.push(put(two[1], 1000, 'slideX')); }); m.change('j', (tx) => ED.joinMembers(tx, two)); eq(mids(m), [[b, 2000], [b, 4000]], 'joined again: both at their places');
}
{ // moved, turned by 90°, by 30°, mirrored
  const go = (xf) => { const { m, ids: [b] } = spans(); let r; m.change('x', (tx) => { r = XF.transformRefs(tx, tx.s, [{ kind: 'member', id: b }], xf); }); return { m, r, s: m.state.analysis.supports, b }; };
  let q = go(XF.moveXf(100, 200, 300)); eq(q.s.map((s) => s.fix), [P('pinned', 0), P('slideX', 0), P('slideX', 0)], 'moved: it holds the same'); near(at(solve(q.m), [2100, 200, 3300])[2], 41.25, 1e-3, 'at the new place');
  q = go(XF.rotateXf([0, 0], 90)); eq(q.s.map((s) => s.fix), [P('pinned', 1), P('slideY', 1), P('slideY', 1)], 'turned by 90°: what slid along X slides along Y'); near(at(solve(q.m), [0, 2000, 3000])[2], 41.25, 1e-3, 'the same reaction');
  q = go(XF.rotateXf([0, 0], 30)); eq(q.s.map((s) => s.fix), [P('pinned', 0), P('slideX', 0), P('slideX', 0)], 'by 30°: they hold what they held'); eq(q.r.notes.find((x) => x.key === 'xf.note.held-askew')?.n, 3, 'and all three are told');
  q = go(XF.mirrorXf([0, 0], [0, 1000])); eq(q.s.map((s) => s.fix), [P('pinned', 0), P('slideX', 0), P('slideX', 0)], 'mirrored'); near(at(solve(q.m), [-2000, 0, 3000])[2], 41.25, 1e-3, 'at its image');
}
for (const deg of [30, 45, 60, -20]) { // a beam on two pins alone: it stood, and it stands after the turn, with the same reactions; the two are told
  const { m, ids: [b] } = model([beam()], { loads: ([q]) => [{ type: 'udl', member: q, dir: 'Z', w: -10 }], supports: ([q]) => [put(q, 'start', 'pinned'), put(q, 'end', 'pinned')] }); let r; m.change('x', (tx) => { r = XF.transformRefs(tx, tx.s, [{ kind: 'member', id: b }], XF.rotateXf([0, 0], deg)); });
  const s = AN.analyse(m.state, m.state.analysis); ok(s.sol.ok, `turned by ${deg}°: it still stands`); if (s.sol.ok) near(at(s, m.member(b).end)[2], 30, 1e-3, `turned by ${deg}°: half on each`); eq(r.notes.filter((x) => x.key === 'xf.note.held-askew').map((x) => x.n), [2], `turned by ${deg}°: told`);
}
{ // joined: whichever way each of them was drawn, whichever is first, with a gap between them or not, each support and each load stays where it was in the building
  const P1 = [0, 0, 3000], P2 = [3000, 0, 3000], P3 = [7000, 0, 3000], G = [3020, 0, 3000], B = (start, end, o = {}) => beam(0, { start, end, ...o }), r1 = (p) => p.map((v) => Math.round(v * 10) / 10 + 0).join();
  const place = (m, o) => r1(o.a !== undefined ? H.pointOn(m.member(o.member), o.a) || [NaN] : m.member(o.member)[o.end]), all = (m) => { const A = m.state.analysis; return [[...new Set(A.supports.map((s) => place(m, s.on)))].sort(), [...new Set(A.cases[0].loads.map((l) => (l.type === 'node' ? (l.on ? place(m, l.on) : r1(l.at)) : l.type === 'udl' ? place(m, { member: l.member, a: l.a ?? 0 }) + ' to ' + place(m, { member: l.member, a: l.b ?? Infinity }) : place(m, l))))].map((q) => q.split(' to ').sort().join(' to ')).sort()]; };
  const reacts = (m) => { const r = solve(m), out = {}; for (const s of r.frame.model.supports) { const q = r.frame.nodes.find((x) => x.id === s.node); out[r1(q.p)] = Math.round(at(r, q.p)[2] * 100) / 100; } return Object.fromEntries(Object.entries(out).sort()); };
  const arc = { position: 'middle', curve: { kind: 'runs', runs: [{ R: 3000, a: 45, axis: 'strong', side: 1 }] } };
  for (const [what, list] of [['one after the other', [B(P1, P2), B(P2, P3)]], ['from the same point', [B(P2, P1), B(P2, P3)]], ['to the same point', [B(P1, P2), B(P3, P2)]], ['both backwards', [B(P2, P1), B(P3, P2)]], ['with a gap', [B(P2, P1), B(G, P3)]], ['three of them', [B(P2, P1), B(P2, P3), B([9000, 0, 3000], P3)]]]) for (const back of [false, true]) {
    const { m, ids } = model(list, { loads: (l) => l.flatMap((q) => [{ type: 'point', member: q, dir: 'Z', P: -5000, a: 900 }, { type: 'udl', member: q, dir: 'Z', w: -2, a: 300, b: 1100 }, { type: 'node', at: [0, 0, 0], F: [0, 0, -100, 0, 0, 0], on: { member: q, end: 'start' } }]), supports: (l) => l.flatMap((q) => [put(q, 'start', 'pinned'), put(q, 'end', 'pinned'), put(q, 700, 'slideX')]) });
    const was = all(m), R = what === 'with a gap' ? null : reacts(m); m.change('j', (tx) => ED.joinMembers(tx, back ? [...ids].reverse() : ids)); eq(all(m), was, `joined ${what}${back ? ', the last one first' : ''}: all at their places`); if (R) eq(reacts(m), R, `joined ${what}: the same reactions`);
  }
  const { m, ids: [b] } = model([B(P1, [2296.100594, 0, 3000], arc)], { loads: ([q]) => [{ type: 'point', member: q, dir: 'Z', P: -5000, a: 500 }], supports: ([q]) => [put(q, 400, 'pinned'), put(q, 1900, 'slideX')] }), was = all(m); let r; m.change('s', (tx) => { r = ED.splitMembers(tx, [b], { kind: 'distance', x: 1000, from: 'start' }, { gap: 0 }); }); eq(all(m), was, 'a rolled one cut in two'); m.change('j', (tx) => ED.joinMembers(tx, [...r.pieces].reverse())); eq(all(m), was, 'and joined again');
}
{ // copied: through the clipboard as another page would read it, and turned
  const { m, ids: [b] } = spans(), clip = CL.readClip(JSON.stringify(CL.copyClip(m.state, [{ kind: 'member', id: b }]).clip)); let to; m.change('p', (tx) => { to = CL.pasteInto(tx, clip, [0, 4000, 0]).refs[0].id; });
  eq(mids(m), [[b, 2000], [to, 2000]], 'the copy has its own'); near(at(solve(m), [2000, 4000, 3000])?.[2] ?? 0, 0, 1e-6, 'and no load, as copies have none'); eq(m.state.analysis.supports.length, 6, 'the ends too');
  const plain = CL.copyClip(model([beam()]).m.state, [{ kind: 'member', id: model([beam()]).ids[0] }]).clip; ok(!('supports' in plain) && !('leave' in plain), 'nothing more in a copy without them');
  const wild = JSON.parse(JSON.stringify(CL.copyClip(m.state, [{ kind: 'member', id: b }]).clip)); wild.supports.push({ at: 'x', fix: 3 }, { at: [0, 0, 0], fix: [1, 1, 1, 0, 0, 0], on: { member: 'nobody', a: 5 } }, { at: [0, 0, 0], fix: [1, 1, 1, 0, 0, 0], on: { member: b, a: 'NaN' } }); eq(CL.readClip(wild).supports.length, 3, 'what is no support is left out of a clip');
}

// ---- what is kept of a file ----
{
  const c = (s) => AN.cleanAnalysis({ supports: [s] }).supports[0], S = { at: [1, 2, 3], fix: [1, 0, 0, 0, 0, 0] };
  eq(c({ ...S, on: { member: 'm1', a: 12.5 } }).on, { member: 'm1', a: 12.5 }, 'a place along a member'); for (const a of [-1, NaN, 'x', 1e9, null, '', '12', [], [5], true, {}]) ok(c({ ...S, on: { member: 'm1', a } }).on === undefined, 'not one at ' + a); eq(c({ ...S, on: { member: 'm1', end: 'end', a: 5 } }).on, { member: 'm1', end: 'end' }, 'an end is an end');
}

// ---- the file, the copy for the older program, two people at once ----
{
  const Md = await load('model.js'), Live = await load('live.js'), { olderModel } = await load('older-copy.js'), plain = model([beam()], { loads: () => [], supports: ([b]) => [put(b, 'start', 'pinned')] }).m, { m, ids: [b] } = spans(), text = m.toJSON(), j = JSON.parse(text);
  ok(JSON.parse(plain.toJSON()).version < 42, 'a support at an end is written as before: ' + JSON.parse(plain.toJSON()).version); eq(j.version, Md.VERSION_HELD, 'one in the middle asks for the newer program');
  const back = new Model(); back.load(text); eq(back.state.analysis, m.state.analysis, 'opened again: the same'); eq(back.toJSON(), text, 'and saved the same');
  for (const v of Md.NOT_HERE) { let said = ''; try { new Model().load(JSON.stringify({ ...j, version: v })); } catch (e) { said = e.message; } ok(said, 'a file of version ' + v + ' is of other work'); }
  const old = olderModel(m, { built: build(m.state), marks: markParts(build(m.state)) }); eq([old.frame, old.model.state.analysis.supports.length, JSON.parse(old.model.toJSON()).version < 42], [true, 2, true], 'the copy for the older program goes without it, and says so'); eq(mids(m), [[b, 2000]], 'this one keeps it');
  const x = new Model(), y = new Model(); x.load(text); y.load(text); const lx = Live.createLive(() => x), ly = Live.createLive(() => y), wx = [], wy = [], bind = (l, w) => l.bind({ c: 1, on() {}, localChange: (s) => w.push(s), undoStack: [], redoStack: [], pending: [], canUndo: () => false, canRedo: () => false }); ok(Live.SCHEMA >= 49, 'the live number'); bind(lx, wx); bind(ly, wy);
  x.change('a', (tx) => { const q = structuredClone(tx.s.analysis); q.supports[2].on.a = 2500; tx.s.analysis = q; }); y.change('b', (tx) => { const q = structuredClone(tx.s.analysis); q.cases[0].loads[0].w = -20; q.beamEnds = 'pinned'; tx.s.analysis = q; });
  const ox = wx.pop().ops, oy = wy.pop().ops; eq([ly.validate(ox), lx.validate(oy)], [null, null], 'both let through'); ly.apply(ox, 'remote'); lx.apply(oy, 'remote'); eq(x.state.analysis, y.state.analysis, 'both have the same'); eq([y.state.analysis.supports[2].on.a, x.state.analysis.cases[0].loads[0].w, x.state.analysis.beamEnds], [2500, -20, 'pinned'], 'and what each of them did');
}

// ---- the block of the panel ----
{
  const { mountAnalysis } = await load('analysis-ui.js'), { m, ids: [b] } = model([beam()], { loads: ([q]) => [{ type: 'udl', member: q, dir: 'Z', w: -10 }], supports: () => [] }); let sel = [b]; const said = [], root = document.body;
  const A = mountAnalysis({ getModel: () => m, getBuilt: () => build(m.state), getMarks: () => markParts(build(m.state)), getDims: () => null, getView: () => null, edit: (l, f) => m.change(l, f), selected: () => sel.map((id) => ({ kind: 'member', id })), select() {}, selectMany() {}, print: (s) => said.push(s), rerender() {}, download: async () => true, safeName: () => 'x', setBreakProblems() {} });
  const draw = async () => { root.replaceChildren(...A.panel()); await tick(); }, q = (s) => root.querySelector(s), set = async (s, v, ev = 'change') => { const e = q(s); e.value = v; if (ev === 'change') e.dispatchEvent({ type: 'input', bubbles: true }); e.dispatchEvent({ type: 'change', bubbles: true }); await draw(); }, press = async (s) => { q(s).click(); await draw(); };
  await draw(); await press('[data-fa-sup-add]'); await set('[data-fa-sup="where"]', 'end'); await set('[data-fa-sup="kind"]', 'slideX'); await press('[data-fa-sup-add]'); await set('[data-fa-sup="where"]', 'at'); await set('[data-fa-sup="a"]', '2000'); await press('[data-fa-sup-add]');
  eq(m.state.analysis.supports.map((s) => [s.on, s.fix.map(Number).join('')]), [[{ member: b, end: 'start' }, '111100'], [{ member: b, end: 'end' }, '011100'], [{ member: b, a: 2000 }, '011100']], 'three supports put with the form');
  await A.run(); await draw(); near(at(A.result, [2000, 0, 3000])[2], 41.25, 1e-3, 'and it runs'); ok(/^Analyzed 1 member/.test(said.at(-1)) && / 1 members?,/.test(q('[data-fa-summary]').textContent), 'a member cut at its support is one: ' + said.at(-1) + q('[data-fa-summary]').textContent); eq(root.querySelectorAll('[data-fa-sup-row]').length, 3, 'all in the list'); ok(q('[data-fa-step-state="frame"]').textContent.includes('3 supports'), 'and counted: ' + q('[data-fa-step-state="frame"]').textContent);
  await set('[data-fa-sup="a"]', '7000'); await press('[data-fa-sup-add]'); ok(/from 0 to 6000/.test(said.at(-1)) && m.state.analysis.supports.length === 3, 'one past the end is refused: ' + said.at(-1));
  await set('[data-fa-sup="a"]', '2001'); await press('[data-fa-sup-add]'); eq(m.state.analysis.supports.length, 3, 'one at the same place takes its place'); m.undo(); await draw();
  await set('[data-fa-sup-a="2"]', '2500'); eq(m.state.analysis.supports[2].on.a, 2500, 'moved in the list'); m.undo(); eq(m.state.analysis.supports[2].on.a, 2000, 'undone'); await draw();
  const box = q('[data-fa-sup-dof="2:0"]'); box.checked = true; box.dispatchEvent({ type: 'change', bubbles: true }); await draw(); ok(m.state.analysis.supports[2].fix[0] === true, 'a direction ticked is held'); m.undo(); await draw();
  m.change('short', (tx) => tx.updateMember(b, { end: [1500, 0, 3000] })); A.modelChanged(); await draw(); ok(q('[data-fa-sup-why="support-beyond"]') && /1 support without a place/.test(q('[data-fa-step-state="frame"]').textContent), 'one past the end is told in the list and in the heading, before any run: ' + q('[data-fa-step-state="frame"]').textContent); m.undo(); A.modelChanged(); await draw();
  await press('[data-fa-sup-remove="2"]'); eq(m.state.analysis.supports.length, 2, 'removed');
}

console.log(bad ? `test-detailcraft-analysis-supports: ${bad} of ${n} failed` : `test-detailcraft-analysis-supports: ${n} ok`); process.exit(bad ? 1 : 0);
