#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-says-tos.mjs: what else a project's sheets say (sheet-says.js) and its first word, the top of steel on plans and elevations (plan-says.js): figures worked out by hand,
 * what is not known said as such, sheets without the word as they were, the file, undo, live sharing, merge, copy for 0.10, clouds; and the notes by place and the bolts by joint that later
 * words use.   node tests/bin/test-detailcraft-says-tos.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { sheetModels } from '../lib/sheet-models.mjs';
const HERE = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.resolve(HERE, '..'), APP = path.join(ROOT, 'public_html/assets/apps/detailcraft/dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href), text = (l) => JSON.parse(fs.readFileSync(path.join(APP, 'lang/' + l + '.json'), 'utf8')), I = await load('i18n.js'), EN = text('en'), speak = (l) => I.init({ strings: l === 'en' ? EN : { ...EN, ...text(l) }, locale: l });
speak('en');
const Md = await load('model.js'), { build } = await load('build.js'), Mk = await load('marks.js'), { markOpts } = await load('mark-rules.js'), D = await load('drawings.js'), W = await load('sheet-says.js'), P = await load('plan-says.js'), { cleanSetup } = await load('sheet-state.js'), { worldCorners } = await load('plate.js');
const { olderModel } = await load('older-copy.js'), Lv = await load('live.js'), Me = await load('cmp-merge.js'), Ui = await load('sheet-gen-ui.js'), { sheetStatus, planIssue } = await load('issues.js'), { textWidth } = await load('pdf.js'), { boltJoints } = await load('bolt-joints.js'), { placeWords, wordLines } = await load('place-words.js'), Bu = await load('builtup.js');
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL ' + m); } }, eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m + ': ' + JSON.stringify(a) + ' not ' + JSON.stringify(b));
const look = (m) => { const built = build(m.state); return { state: m.state, built, marks: Mk.markParts(built, markOpts(m.state)) }; }, set = (m, o = {}, x = look(m)) => D.drawingSet(m.state, x.built, x.marks, { date: '2026-12-25', ...o }).sheets;
const put = (m, x) => { m.change('s', (tx) => tx.setSheetSetup(x)); return m; }, TOS = { sheetGen: 2, says: ['tos'] }, words = (s) => s.items.filter((q) => q.k === 'text').map((q) => q.s), hash = (l) => l.map((s) => s.id + s.hash).join();
const model = (fn, setup = TOS) => { const m = new Md.Model(Md.starterState('x')); m.change('made', fn); return setup ? put(m, setup) : m; };
const beam = (tx, profile, start, end, o = {}) => tx.addMember({ type: 'beam', profile, start, end, position: 'top', ...o }), plan = (m, o) => set(m, o).find((s) => s.id === 'plan:Level 2'), elev = (m, id, o) => set(m, o).find((s) => s.id === 'elevation:' + id);
const levels = (s) => words(s).map((q) => q.replace(/  R .*/, '')).filter((q) => /\((?!s\))[^()]*\)$/.test(q) && !/^(Plan|Elevation|Top)/.test(q)).map((q) => q.replace(/^\S+ /, '')).sort(), note = (s) => words(s).find((q) => q.startsWith('Top of steel')) || '';

// ---- 1. the words ----
{
  const c = (o) => { const { v, ...q } = cleanSetup({ sheetGen: 2, ...o }) || {}; return q; };
  eq(c({ says: ['tos', 'dir', 'tos', 'nothing', 5, null] }), { sheetGen: 2, says: ['dir', 'tos'] }, 'the known words once, in their order'); for (const bad of ['tos', { 0: 'tos' }, [], ['x'], 1, null, true]) eq(c({ says: bad }), { sheetGen: 2 }, 'not a list of words: ' + JSON.stringify(bad));
  for (const [v, want] of [[0, 0], [30, 30], [359.94, 359.9], [359.96, 0], [12.34, 12.3], [360], [-1], ['30'], [NaN], [Infinity], [null]]) eq(c({ north: v }).north, want, 'north ' + v); eq([c({ heights: 'bottom' }).heights, c({ heights: 'top' }).heights, c({ heights: 1 }).heights], ['bottom', undefined, undefined], 'heights');
  for (const [v, want] of [[0, 0], [2, 2], [20, 20], [21], [2.5], ['2'], [-1]]) eq(c({ siteSpare: v }).siteSpare, want, 'spares ' + v);
  ok(!W.says({ sheetSetup: { says: ['tos'] } }, 'tos') && W.says({ sheetSetup: TOS }, 'tos') && !W.says({ sheetSetup: TOS }, 'dir') && !W.says({}, 'tos') && !W.says({ sheetSetup: { sheetGen: 2, says: 'tos' } }, 'tos'), 'a word counts only with the newer way');
  ok(W.BUILT.every((w) => W.SAYS.includes(w)), 'built words are known ones'); for (const l of ['en', 'es-MX', 'es-ES']) { const T = text(l); ok(W.SAYS.every((w) => T['says.w.' + w]) && W.BUILT.every((w) => T['says.' + w]), l + ': every word has its text'); }
  eq(W.unbuilt({ sheetSetup: { sheetGen: 2, says: ['tos', 'paint'] } }), ['paint'], 'what this version cannot draw'); eq(W.unbuilt({ sheetSetup: { says: ['paint'] } }), [], 'and nothing the older way'); ok(Ui.askUnbuilt({ sheetSetup: TOS }), 'nothing asked when all is drawn');
  { let asked = ''; globalThis.window = { confirm: (s) => { asked = s; return false; } }; ok(!Ui.askUnbuilt({ sheetSetup: { sheetGen: 2, says: ['paint', 'cc'] } }) && /areas without paint/.test(asked) && /length between supports/.test(asked), 'before issuing it is asked: ' + asked); delete globalThis.window; }
  eq(W.newSetup(), { v: 1, sheetGen: 2, says: [...W.BUILT] }, 'a new project says all there is');
}
// ---- 2. figures by hand ----
{
  eq(P.planBase([[4000, 4000], [4000, 4000], [4000, 4000], [3925, 3925], [3925, 3925]], 4000), 4000, 'what most have'); eq([P.planBase([[4000, 4000], [4000, 4000], [3925, 3925], [3925, 3925]], 4000), P.planBase([[4000, 4000], [4000, 4000], [3925, 3925], [3925, 3925]], 3900)], [4000, 3925], 'as many: the one nearer the level');
  eq([P.planBase([[3900, 3900], [4100, 4100]], 4000), P.planBase([], 0), P.planBase([[4000, 4250], [4000, 4300]], 0)], [4100, null, 4000], 'still as many: the higher; none; only sloping ones');
  const tops = (m) => { const x = look(m); return x.built.parts.filter((p) => P.isBeam(x, p)).map((p) => { const q = P.topsOf(x, p); return q && [q.start, q.end].map((v) => Math.round(v * 100) / 100); }); };
  const d = (n) => look(model((tx) => beam(tx, n, [0, 0, 0], [1000, 0, 0]))).built.parts[0].profile, w16 = d('W16x26'), w8 = d('W8x31'), l4 = d('L4x4x1/4');
  eq(tops(model((tx) => { beam(tx, 'W16x26', [0, 0, 3800], [6000, 0, 3800], { position: 'middle' }); beam(tx, 'W16x26', [0, 0, 4000], [6000, 0, 4000]); beam(tx, 'W16x26', [0, 0, 4000], [6000, 0, 4000], { position: 'bottom' }); })).map((q) => q[0]), [3800 + w16.depth / 2, 4000, 4000 + w16.depth].map((v) => Math.round(v * 100) / 100), 'centered, top and bottom on the line');
  const r2 = (v) => Math.round(v * 100) / 100, slope = r2(w16.depth / 2 / 0.8);
  eq(tops(model((tx) => beam(tx, 'W16x26', [0, 0, 4000], [4000, 0, 7000], { position: 'middle' })))[0], [r2(4000 + slope), r2(7000 + slope)], '4 across and 3 up: half the depth over 0.8'); eq(tops(model((tx) => beam(tx, 'W16x26', [4000, 0, 7000], [0, 0, 4000], { position: 'middle' })))[0], [r2(7000 + slope), r2(4000 + slope)], 'drawn from the other end');
  eq(tops(model((tx) => beam(tx, 'W16x26', [0, 0, 4000], [4000, 0, 7000])))[0], [4000, 7000], 'its top on the line'); eq(tops(model((tx) => { beam(tx, 'W8x31', [0, 0, 1000], [3000, 0, 1000], { position: 'middle', rotation: 90 }); beam(tx, 'W8x31', [0, 0, 1000], [3000, 0, 1000], { position: 'middle', rotation: 180 }); })).map((q) => q[0]), [r2(1000 + w8.width / 2), r2(1000 + w8.depth / 2)], 'turned on its axis: its highest corner');
  { const a = 30 * Math.PI / 180, want = Math.max(...l4.loops.flat().map(([u, v]) => Math.abs(u * Math.sin(a) + v * Math.cos(a)))); const [q] = tops(model((tx) => beam(tx, 'L4x4x1/4', [0, 0, 1000], [3000, 0, 1000], { position: 'middle', rotation: 30 }))); ok(q[0] > 1000 && q[0] <= 1000 + want + 0.01 && q[0] === q[1], 'an angle turned 30°: a corner of its section, ' + q); }
  eq(tops(model((tx) => { beam(tx, 'W16x26', [0, 0, 0], [3000, 0, 2999]); beam(tx, 'W16x26', [0, 0, 0], [3000, 0, 3100]); }))[1], null, 'steeper than 45°: not known'); ok(tops(model((tx) => beam(tx, 'W16x26', [0, 0, 0], [3000, 0, 2999])))[0], 'just under 45°: known');
  { const pipe = look(model((tx) => beam(tx, 'Pipe6STD', [0, 0, 1000], [3000, 0, 1000], { position: 'middle', rotation: 11 }))), p = pipe.built.parts[0]; eq(r2(P.topsOf(pipe, p).start), r2(1000 + p.profile.D / 2), 'a round tube however it is turned'); }
  // beams of plates: the outside of the top flange, level or sloping, also along a sloping line; a web without its flanges is not known
  const up = (x, y) => { const m = model((tx) => Bu.addBuiltup(tx, { P: [0, 0, 4000], x: [x, 0, y], material: 'A36', d0: 300, d1: 500, L: 5000, bf: 200, tf: 12, tw: 8, weld: 6 })); return tops(m); };
  { const [q] = up(1, 0); ok(Math.abs(q[0] - (4000 + 12 + 300 + 12 * Math.hypot(1, 0.04))) < 0.02 && Math.abs(q[1] - (4000 + 12 + 500 + 12 * Math.hypot(1, 0.04))) < 0.02, 'a tapered beam: bottom flange, web and top flange, ' + q); eq(up(1, 0).length, 1, 'said once, not of its flanges'); }
  { const m = model((tx) => { const g = Bu.addBuiltup(tx, { P: [0, 0, 4000], x: [1, 0, 0], material: 'A36', d0: 300, d1: 500, L: 5000, bf: 200, tf: 12, tw: 8, weld: 6 }); tx.setAttach([g.top], null); }), x = look(m), web = x.built.parts.find((p) => p.asmAs === 'beam'); eq(web && P.topsOf(x, web), null, 'a web that lost its top flange: not known'); }
  // a shed's tapered rafters are plates with a P mark, and beams all the same: they rise as the roof does
  { const m = (await sheetModels(load))['shed, tapered'], x = look(m), raf = x.built.parts.filter((p) => p.type === 'plate' && P.isBeam(x, p)); eq(raf.length, 4, 'four rafters'); const s = m.state.gens[0].rec.slope / 100; for (const p of raf) { const q = P.topsOf(x, p); ok(Math.abs(Math.abs(q.end - q.start) / Math.hypot(p.end[0] - p.start[0], p.end[1] - p.start[1]) - s) < 1e-3, 'its top rises ' + s + ' in 1'); ok(Math.abs(Math.max(q.start, q.end) - Math.max(...x.built.parts.filter((r) => r.attachTo === p.id && r.profile.name === 'PL12x200').flatMap((r) => worldCorners(r).map((c) => c[2])))) < 1.5, 'and is that of its flange'); } ok(!x.built.parts.some((p) => p.type === 'plate' && Math.abs(p.frame.x[2]) > 0.9 && P.isBeam(x, p)), 'its columns are none'); }
}
// ---- 3. what the plan says ----
const floor = (tx) => { for (const y of [0, 6000, 12000]) beam(tx, 'W16x26', [0, y, 4000], [6000, y, 4000]); beam(tx, 'W14x22', [6000, 0, 3925], [6000, 6000, 3925]); beam(tx, 'W14x22', [6000, 6000, 3925], [6000, 12000, 3925]); };
{
  const m = model(floor), s = plan(m); ok(/^Top of steel of the beams: \+4000, unless noted beside the mark/.test(note(s)) && !/Two figures/.test(note(s)), 'the note: ' + note(s)); eq(levels(s), ['W14x22 (-75)', 'W14x22 (-75)'], 'and the two that are lower'); ok(words(s).some((q) => /W16x26$/.test(q)), 'the others say nothing');
  // by hand in feet: base 62'-3", 2 in. over and 3 1/2 in. under
  const at = (i) => (62 * 12 + 3 + i) * 25.4, ft = model((tx) => { for (const [k, i] of [0, 0, 2, -3.5].entries()) beam(tx, 'W16x26', [0, k * 2000, at(i)], [6000, k * 2000, at(i)]); }); ft.state.levels = [{ name: 'Level 2', z: at(0) }]; const f = plan(ft, { dims: { units: 'ftin' } });
  ok(note(f).startsWith('Top of steel of the beams: +62\'-3"'), 'in feet: ' + note(f)); eq(levels(f), ['W16x26 (+2")', 'W16x26 (-3 1/2")'], 'and the differences');
  // sloping: from left to right as drawn, whichever way the piece was drawn; upward on the sheet for one that runs up it
  const sl = (a, b) => levels(plan(model((tx) => { floor(tx); beam(tx, 'W12x14', a, b); }))).filter((q) => /W12/.test(q)); eq([sl([0, 3000, 4000], [6000, 3000, 4250]), sl([6000, 3000, 4250], [0, 3000, 4000]), sl([0, 3000, 4250], [6000, 3000, 4000])], [['W12x14 (0 / +250)'], ['W12x14 (0 / +250)'], ['W12x14 (+250 / 0)']], 'left to right');
  eq([sl([3000, 0, 4000], [3000, 6000, 4250]), sl([3000, 6000, 4250], [3000, 0, 4000])], [['W12x14 (0 / +250)'], ['W12x14 (0 / +250)']], 'upward'); ok(/Two figures/.test(note(plan(model((tx) => { floor(tx); beam(tx, 'W12x14', [0, 3000, 4000], [6000, 3000, 4250]); })))), 'the note says which figure is which');
  // not known: said beside its mark
  eq(sl([0, 3000, 3300], [600, 3000, 4300]), ['W12x14 (top of steel not given)'], 'steep: said'); const arc = (axis) => levels(plan(model((tx) => { floor(tx); beam(tx, 'W12x14', [0, 3000, 4000], [6000, 3000, 4000], { curve: { rise: 300, axis } }); }))).filter((q) => /W12/.test(q));
  eq(arc('strong'), ['W12x14 (top of steel not given)'], 'rolled in the upright plane: not known'); eq(arc('weak').filter((q) => /not given/.test(q)), [], 'rolled lying level: known');
  // two that differ are never one: at the step the sheet writes with
  const two = model((tx) => { beam(tx, 'W16x26', [0, 0, 4000], [6000, 0, 4000]); beam(tx, 'W16x26', [0, 6000, 4000], [6000, 6000, 4000]); beam(tx, 'W16x26', [0, 3000, 4001], [6000, 3000, 4001]); }); eq(levels(plan(two)), ['W16x26 (+1)'], 'one millimeter'); eq(levels(plan(two, { dims: { units: 'ftin' } })), [], 'in inches less than the step of the sheet'); two.change('up', (tx) => { const q = two.state.members[2]; tx.updateMember(q.id, { start: [0, 3000, 4002], end: [6000, 3000, 4002] }); }); eq(levels(plan(two, { dims: { units: 'ftin' } })), ['W16x26 (+1/16")'], 'a sixteenth');
  // base and difference add up to the level each beam has, on every model
  ok(!note(plan(model((tx) => tx.addMember({ type: 'column', profile: 'W12x50', start: [0, 0, 0], end: [0, 0, 5000] })))), 'a plan without beams has no note'); ok(set(m, { approval: true }).filter((q) => q.kind === 'approval').some((q) => note(q) && words(q).includes('W14x22 (-75)')), 'the approval sheets have it too');
}
// ---- 4. elevations ----
{
  const m = model((tx) => { for (const [k, z] of [4000, 3925, 1500, 2600, 7200].entries()) beam(tx, ['W16x26', 'W14x22', 'W12x14', 'W10x22', 'W8x18'][k], [0, 0, z], [6000, 0, z]); beam(tx, 'W18x50', [6000, 0, 4000], [12000, 0, 4300]); beam(tx, 'W21x50', [3000, -500, 3900], [3000, 500, 3950]); }); m.state.levels = [{ name: 'Level 1', z: 0 }, { name: 'Level 2', z: 4000 }, { name: 'Roof', z: 7000 }];
  const s = elev(m, 'y:A'); eq(levels(s), ['W10x22 (Level 2 -1400)', 'W12x14 (Level 1 +1500)', 'W14x22 (-75)', 'W18x50 (0 / +300)', 'W21x50 (near -100 / far -50)', 'W8x18 (+200)'], 'from the nearest level, and which one where it could be another'); ok(/at the nearest level/.test(note(s)), note(s));
  eq(levels(elev(m, 'x:2')).filter((q) => /W18/.test(q)), ['W18x50 (near +300 / far 0)'], 'seen on end from the other side');
}
// ---- 5. every model: the figures add up; nothing leaves the frame; without the word the sheet it was ----
const golden = await import(pathToFileURL([path.join(ROOT, 'tools/detailcraft-test/golden/models.mjs'), path.join(HERE, '../tools/detailcraft-test/golden/models.mjs')].find((f) => fs.existsSync(f))).href);
const L = Object.assign({}, ...await Promise.all(['profiles.js', 'model.js', 'build.js', 'marks.js', 'sample.js'].map(load))), models = await sheetModels(load); for (const [name, how] of Object.entries(golden.goldenModels(L, [ROOT, path.join(ROOT, '..')]))) { const m = how.big ? null : how.make(); if (m) models['golden: ' + name] = m; }
{
  let said = 0;
  for (const [name, m] of Object.entries(models)) {
    const n = Object.keys(models).indexOf(name), paper = ['A4', 'A3', 'A1', 'letter'][n % 4], x = look(m), bare = hash(set(m, { paper })); put(m, { sheetGen: 2 }); const gen = hash(set(m, { paper }, look(m)));
    const first = m.toJSON(); put(m, { says: ['tos'] }); const y = look(m), l = set(m, { paper }, y); ok(l.length === set(m, { paper }, y).length, name + ': drawn');
    for (const s of l.filter((q) => q.kind === 'plan')) {
      const base = +(/beams: \+?(-?\d+),/.exec(note(s)) || [])[1]; if (!note(s)) continue;
      for (const k of s.marks.filter((q) => q.kind === 'mark')) { const p = y.built.byId.get(k.id); if (!p || !P.isBeam(y, p)) continue; const q = P.topsOf(y, p), t = s.items.filter((i) => i.k === 'text' && i.mk === k.key).map((i) => i.s).join(''), f = / \((?:([+-]?\d+)(?: \/ ([+-]?\d+))?|top of steel not given)\)/.exec(t); said++;
        if (!q) { ok(/not given/.test(t), name + ' ' + s.id + ': ' + t); continue; } const got = f ? [+f[1], +(f[2] ?? f[1])] : [0, 0]; ok([q.start, q.end].map((v) => Math.round(v)).sort().join() === got.map((v) => base + v).sort().join(), name + ' ' + s.id + ' ' + t + ': ' + base + ' and that is ' + [q.start, q.end]); }
    }
    for (const lang of ['en', 'es-MX', 'es-ES']) { speak(lang); for (const q of [paper, 'A4']) { const out = (lang === 'en' && q === paper ? l : set(m, { paper: q, dims: { units: lang === 'es-ES' ? 'mm' : 'ftin' } }, y)).filter((s) => ['plan', 'elevation'].includes(s.kind)).flatMap((s) => s.items.filter((i) => i.k === 'text' && !i.rot && (i.y > s.h - 32 || /\(/.test(i.s))).filter((i) => { const w = textWidth(i.s, i.h, i.bold), x0 = i.align === 'center' ? i.x - w / 2 : i.align === 'right' ? i.x - w : i.x; return x0 < 10 || x0 + w > s.w - 10; }).map((i) => s.id + ' "' + i.s + '"')); ok(!out.length, lang + ' ' + name + ' ' + q + ': out of the frame ' + out.slice(0, 2)); } } speak('en');
    m.undo(); ok(hash(set(m, { paper }, look(m))) === gen && m.toJSON() === first, name + ': unticked, the sheets and the file it was'); put(m, { sheetGen: null, says: ['tos'] }); ok(hash(set(m, { paper }, look(m))) === bare, name + ': the older way the word does nothing'); m.undo(); 
  }
  ok(said > 150, 'beams looked at: ' + said);
}
// ---- 6. the file, undo, live, merge, copy ----
{
  const plain = model(floor, null), v = JSON.parse(plain.toJSON()).version; ok(v < 20, 'a model without it is written as before'); eq(JSON.parse(put(model(floor, null), { sheetGen: 2 }).toJSON()).version, 20, 'the newer way alone: 20');
  const m = model(floor), was = JSON.parse(m.toJSON()); eq(was.version, 23, 'with a word: 23'); const back = new Md.Model(Md.readModel(m.toJSON()).state); eq(back.state.sheetSetup, m.state.sheetSetup, 'read back'); eq(hash(set(back)), hash(set(m)), 'the same sheets'); for (const x of [{ north: 30 }, { heights: 'bottom' }, { siteSpare: 5 }]) eq(JSON.parse(model(floor, x).toJSON()).version, 23, JSON.stringify(x) + ' too');
  { const bad = { ...was, sheetSetup: { v: 1, sheetGen: 2, says: ['<b>', 'tos', { a: 1 }], north: 'x', heights: ['bottom'], siteSpare: 1e9 } }; eq(Md.readModel(JSON.stringify(bad)).state.sheetSetup, { v: 1, sheetGen: 2, says: ['tos'] }, 'a file is not trusted'); }
  m.undo(); eq(m.state.sheetSetup, undefined, 'one step back'); m.redo(); eq(m.state.sheetSetup.says, ['tos'], 'and forward'); put(m, { says: [] }); eq(m.state.sheetSetup, { v: 1, sheetGen: 2 }, 'the last tick taken out leaves nothing');
  const t = model(floor), old = olderModel(t, look(t)); ok(old.said && old.written && !W.usesSays(old.model.state) && !old.model.state.sheetSetup && JSON.parse(old.model.toJSON()).version < 20, 'the copy for 0.10 has none of it'); ok(W.usesSays(t.state), 'and the model keeps it'); eq(W.withoutSays(plain.state), null, 'nothing to take out');
  ok(Lv.SCHEMA >= 20, 'a program that does not know it is not let in'); const a = model(floor, null), b = new Md.Model(structuredClone(a.state)), s0 = structuredClone(a.state); put(a, { ...TOS, north: 30 }); Lv.putSteps(b.state, Lv.stepsBetween(s0, a.state)); eq(b.state.sheetSetup, a.state.sheetSetup, 'the other window has it'); const s1 = structuredClone(a.state); put(a, { says: null, north: null }); Lv.putSteps(b.state, Lv.stepsBetween(s1, a.state)); eq(b.state.sheetSetup, { v: 1, sheetGen: 2 }, 'and has it no more');
  { const A = model(floor, { sheetGen: 2 }), B = model(floor, { sheetGen: 2 }), la = Lv.createLive(() => A), lb = Lv.createLive(() => B), wire = []; B.load(A.toJSON()); lb.bind({ c: 2, on() {}, localChange() {} }); la.bind({ c: 1, on() {}, localChange: (ops) => wire.push(ops) }); put(A, { says: ['tos', 'dir'], siteSpare: 3 }); for (const ops of wire) lb.applyOps?.(ops); ok(wire.length, 'an edit goes out'); }
  const base = model(floor, { sheetGen: 2 }).state, A = structuredClone(base), B = structuredClone(base); A.sheetSetup = cleanSetup(TOS); B.members[0].profile = 'W16x31'; const r = Me.merge3(base, A, B), st = r.state || r.model.state; ok(st.sheetSetup.says?.[0] === 'tos' && st.members.some((q) => q.profile === 'W16x31'), 'one ticks a word, the other changes a beam: both stay');
  const C = structuredClone(base); C.sheetSetup = cleanSetup({ sheetGen: 2, paper: 'A1' }); const r2 = Me.merge3(base, A, C); ok(JSON.stringify(r2).includes('sheetSetup') && (r2.conflicts || r2.asks || r2.clash || []).length !== 0, 'both change the setup: it is asked');
}
// ---- 7. issued sheets, and clouds ----
{
  const m = model(floor, { sheetGen: 2 }), l = set(m); m.change('i', (tx) => tx.addIssues(planIssue(l, [], l.map((s) => s.id), { date: '2026-12-25', note: 'x' }))); const st = (q) => sheetStatus(q, m.state.issues); ok(![...st(set(m)).values()].some((q) => q.changed), 'nothing issued is changed by itself');
  const x = look(m), draw = (kind, state) => (kind === 'shop' ? [] : D.drawingSet(state, x.built, x.marks, { date: '2026-12-25' }).sheets), next = { ...m.state, sheetSetup: cleanSetup(TOS) }, w = Ui.wouldChange(m.state, next, draw, x.marks); ok(w.length && w.every((q) => /^GA-/.test(q.number)), 'only plans and elevations would change: ' + w.map((q) => q.number)); eq(Ui.wouldChange(m.state, m.state, draw, x.marks), [], 'and none without the tick');
  put(m, { says: ['tos'] }); const s = plan(m); eq(s.clouds.filter((c) => /^note:tos/.test(c.key)).length, 3, 'the note and the two levels have a cloud: ' + s.clouds.map((c) => c.key));
  { const q = set(m); m.change('i', (tx) => tx.addIssues(planIssue(q, m.state.issues, q.map((z) => z.id), { date: '2026-12-26', note: 'y' }))); eq(plan(m).clouds.length, 3, 'issued again: the clouds of the last revision stay'); }
  const b2 = new Md.Model(Md.readModel(m.toJSON()).state); m.change('mv', (tx) => tx.updateMember(m.state.members[4].id, { start: [6000, 6000, 3900], end: [6000, 12000, 3900] })); const z = plan(m); ok(z.clouds.some((c) => c.key === 'part:' + m.state.members[4].id) && z.clouds.some((c) => c.key.endsWith('.' + m.state.members[4].id)) && !z.clouds.some((c) => c.key.endsWith('.' + m.state.members[3].id)), 'one beam lowered: its cloud, and not that of the other: ' + z.clouds.map((c) => c.key)); ok(b2.state.issues.some((q) => Object.keys(q.parts || {}).some((k) => k.startsWith('note:tos'))), 'kept in the file');
  for (const [k, q] of m.state.members.slice(0, 2).entries()) m.change('b' + k, (tx) => tx.updateMember(q.id, { start: [q.start[0], q.start[1], 3900], end: [q.end[0], q.end[1], 3900] })); const y = plan(m); ok(y.clouds.some((c) => c.key === 'note:tos.mm'), 'another general level: the note has a cloud');
}
// ---- 8. the table of places says that its levels are the line's ----
{
  const m = model((tx) => { beam(tx, 'W16x26', [0, 0, 4000], [6000, 0, 4000]); beam(tx, 'W14x22', [0, 6000, 4000], [6000, 6000, 4000], { position: 'middle' }); }), t = set(m, { places: true }).filter((s) => s.kind === 'assembly').map((s) => words(s).find((q) => / on site /.test(q))); eq(t.map((q) => /levels of its line/.test(q)).sort(), [false, true], 'only where the line is not the top: ' + t);
}
// ---- 9. the ground for later words ----
{
  const m = model((tx) => [0, 6000, 12000].forEach((y) => beam(tx, 'W16x26', [0, y, 4000], [6000, y, 4000]))), x = look(m), row = x.marks.assemblies[0], [a, b, c] = row.ids; eq(wordLines(placeWords(x, row, () => 'the same')), ['the same'], 'alike: one note without places'); eq(wordLines(placeWords(x, row, () => '')), [], 'nothing to say');
  const l = wordLines(placeWords(x, row, (id) => (id === b ? 'left' : 'right'))); ok(l.length === 2 && /^2 at .*: right$/.test(l[0]) && /^1 at .*: left$/.test(l[1]) && /\+4000/.test(l[0]) && a && c, 'by place, the most first: ' + l); eq(wordLines(placeWords(x, row, (id) => (id === b ? 'left' : ''))).length, 1, 'only those with something to say');
  const many = look(model((tx) => { for (let i = 0; i < 40; i++) beam(tx, 'W16x26', [0, i * 1000, 4000], [6000, i * 1000, 4000]); })), p = placeWords(many, many.marks.assemblies[0], (id) => (id === many.marks.assemblies[0].ids[0] ? 'x' : 'y')); eq(p[0].at.split(', ').length, 39, 'every place, none left out');
  for (const [name, q] of Object.entries(models)) { const z = look(q), g = boltJoints(z), n = g.flatMap((j) => j.bolts); ok(n.length === z.built.bolts.length && new Set(n).size === n.length, name + ': every bolt in one group'); ok(new Set(g.map((j) => j.key)).size === g.length && JSON.stringify(g.map((j) => [j.key, j.pieces])) === JSON.stringify(boltJoints(look(q)).map((j) => [j.key, j.pieces])), name + ': the same names again'); ok(g.every((j) => !j.conn || j.bolts.every((h) => h.conn === j.conn)), name + ': a connection\'s bolts together'); }
  const s = boltJoints(look(models.shed)), loose = s.filter((j) => !j.conn); ok(loose.length && loose.every((j) => j.pieces.length > 1 && j.bolts.every((h) => j.bolts.length < 2 || j.bolts.some((k) => k !== h && Math.hypot(...h.head.map((v, i) => v - k.head[i])) <= 1000))), 'a shed\'s: ' + loose.length + ' groups by what they hold');
  const far = look(model((tx) => { const h = [100, 200, 3000]; const ids = [beam(tx, 'W12x26', [0, 0, 3000], [4000, 0, 3000]), beam(tx, 'W12x26', [0, 0, 3000 + 310.4], [4000, 0, 3000 + 310.4])]; for (const x of h) { tx.addHole(ids[0], { face: 'top', x, y: 40, d: 22 }); tx.addHole(ids[1], { face: 'bottom', x, y: 40, d: 22 }); tx.addBolt({ d: 20, length: 60, grade: 'A325', head: [x, 40, 2980], axis: [0, 0, 1] }); } tx.addBolt({ d: 20, length: 60, grade: 'A325', head: [9000, 9000, 0], axis: [0, 0, 1] }); })), g = boltJoints(far); ok(g.some((j) => j.key === 'none' && j.bolts.length === 1), 'one through nothing by itself: ' + g.map((j) => j.key + ' ' + j.bolts.length)); if (g.length === 3) eq(g.map((j) => j.bolts.length), [2, 1, 1], 'more than a meter apart: two groups');
}
console.log('detailcraft says tos: ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
