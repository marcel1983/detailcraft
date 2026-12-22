#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0
 * test-detailcraft-user-views.mjs — the sections, details and saved views a person asks for (user-views.js): what a cut shows, how it follows the
 * steel, where it goes, its marks, and the tool that draws them.
 *
 *   node bin/test-detailcraft-user-views.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const APP = path.join(ROOT, 'public_html/assets/apps/detailcraft/dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
const words = (l) => JSON.parse(fs.readFileSync(path.join(APP, 'lang/' + l + '.json'), 'utf8'));
const I18n = await load('i18n.js');
I18n.init({ strings: words('en') });
const Md = await load('model.js'), { build } = await load('build.js'), { markParts, markFootings } = await load('marks.js'), Dw = await load('drawings.js'), Sh = await load('shop.js'), { sampleModel } = await load('sample.js'), Is = await load('issues.js');
const Uv = await load('user-views.js'), Cx = await load('sheet-context.js'), { partSolid, viewOf } = await load('solidview.js'), Ns = await load('node-sections.js');
let pass = 0, fail = 0;
const ok = (c, name, extra = '') => { if (c) pass++; else { fail++; console.log('  FAIL ' + name + (extra !== '' ? ' — ' + extra : '')); } };
const same = (a, b, name) => ok(JSON.stringify(a) === JSON.stringify(b), name, (JSON.stringify(a) + ' for ' + JSON.stringify(b)).slice(0, 500));
const near = (a, b, tol, name) => ok(Math.abs(a - b) <= tol, name, a + ' for ' + b);

const showcase = (name) => { const m = new Md.Model(); m.load(fs.readFileSync([path.join(ROOT, 'fixtures/showcase'), path.join(ROOT, '../fixtures/showcase')].map((d) => path.join(d, 'detailcraft-' + name + '.detailcraft.json')).find((f) => fs.existsSync(f)), 'utf8')); return m; };
const made = (state) => { const b = build(state), k = markParts(b, { kept: state.keptMarks }); k.footingMark = markFootings(state.footings, {}); return [b, k]; };
const setOf = (state, o = {}, [b, k] = made(state)) => Dw.drawingSet(state, b, k, { date: '2026-01-01', ...o });
const shopOf = (state, o = {}, [b, k] = made(state)) => Sh.shopSet(b, k, { state, model: state.name, date: '2026-01-01', issues: state.issues, ...o });
const ctxOf = (state, [b, k] = made(state)) => ({ state, built: b, marks: k, recs: Cx.recordsOf(state, k), kit: Dw.KIT });
const put = (m, rec, label = 'view') => { let id; m.change(label, (tx) => { id = tx.setSheetRecord('userViews', rec); }); return id; };
const get = (set, id) => set.sheets.find((s) => s.id === id);
const P = (v, fx, fy) => [v.box.x0 + (v.box.x1 - v.box.x0) * fx, v.box.y0 + (v.box.y1 - v.box.y0) * fy];
const inside = (it, b, m = 0.05) => (it.k === 'path' ? it.pts : it.k === 'circle' ? [it.c] : [[it.x, it.y]]).every(([x, y]) => x >= b.x0 - m && x <= b.x1 + m && y >= b.y0 - m && y <= b.y1 + m);
const texts = (s, vw) => s.items.filter((it) => it.k === 'text' && it.vw === vw).map((it) => it.s);
/** The area of what a cut goes through, by its hatching (mm2). */
const areaOf = (v, p, gap = 0.5) => Uv.hatchCut(Uv.cutOf(partSolid(p), v), gap).reduce((s, [a, b]) => s + Math.hypot(b[0] - a[0], b[1] - a[1]), 0) * gap * Math.SQRT1_2;
const steelOf = (state) => { const [b] = made(state); return b; };

// the sample: a beam W16x26 with an end plate each end, columns W12x50
const BEAM = 'assembly:B1';
const start = () => { const m = sampleModel(), mk = made(m.state), set = setOf(m.state, {}, mk), sheet = get(set, BEAM), v = (id, s = sheet) => s.views.find((q) => q.id === id); return { m, mk, set, sheet, v, c: ctxOf(m.state, mk) }; };
const cutBeam = (x = 0.5, o = {}, dir = 1) => { const q = start(), F = q.v('front'); return { ...q, rec: Uv.newSection(q.sheet, 'front', [P(F, x, 1.2), P(F, x, -0.2)], dir, { name: 'A', depth: 300, scale: 10, on: BEAM, onOwn: q.sheet.own, ...o }, q.c) }; };

// ---- 1. a known section ----
{
  const { m, rec, c } = cutBeam(), v = Uv.resolveView(rec, c), beam = v.parts[0], q = beam.profile;
  same([v.ok, v.parts.length, beam.profileName], [true, 1, 'W16x26'], 'the cut at the middle of the beam shows the beam alone');
  near(v.win[1] - v.win[0], q.width + 2, 0.01, 'as wide as it is'); near(v.win[3] - v.win[2], q.depth + 2, 0.01, 'and as deep');
  near(areaOf(v, beam), q.area, q.area * 0.01, 'its hatched area is the section\'s');
  const cut = Uv.cutOf(partSolid(beam), v).flat(), size = (k) => Math.max(...cut.map((p) => p[k])) - Math.min(...cut.map((p) => p[k]));
  near(size(0), q.width, 0.01, 'the cut line is as wide as the flange'); near(size(1), q.depth, 0.01, 'and as deep as the beam');
  same([v.near, v.far], [0, -300], 'it is seen to its depth');
  const end = Uv.resolveView(cutBeam(0.01, { depth: 0 }, -1).rec, c); ok(end.ok && end.parts.some((p) => p.profile.kind === 'PL'), 'looking to the near end, with no depth, the end plate is behind the cut');
  // on the sheet
  put(m, rec); const s = get(setOf(m.state), BEAM), view = s.views.find((x) => x.id === 'uv:' + m.state.userViews[0].id);
  ok(view && !s.orphans, 'it is drawn on its sheet');
  near(view.box.x1 - view.box.x0 - 4, (q.width + 2) / 10, 0.01, 'at its scale'); same(texts(s, view.id)[0].includes('b1'), true, 'the beam has its mark'); ok(texts(s, view.id).includes('Section A–A   1:10') && texts(s, view.id).includes('300 deep'), 'its title, scale and depth', texts(s, view.id).join('|'));
  ok(texts(s, 'front').filter((x) => x === 'A').length === 2, 'and the letter at both ends of the cut');
  ok(s.items.filter((it) => it.vw === view.id && it.k === 'path').every((it) => inside(it, view.box)), 'its lines stay in its window');
}

// ---- 2. nothing beyond its depth ----
{
  const m = sampleModel(), mk = made(m.state), set = setOf(m.state, {}, mk), plan = get(set, 'plan:Level 2'), V = plan.views[0], c = ctxOf(m.state, mk);
  const at = (depth, dir = 1) => Uv.resolveView(Uv.newSection(plan, 'plan', [P(V, 0.3, 1.02), P(V, 0.3, -0.02)], dir, { name: 'B', depth, on: 'views:1' }, c), c);
  const all = at(0), some = at(1000);
  ok(all.parts.length > some.parts.length && all.parts.some((p) => p.role === 'Column'), 'a section of the building shows the columns behind it');
  same(some.parts.filter((p) => p.role === 'Column').length, 0, 'and with a depth of 1000 those farther than that are left out');
  const solid = some.parts.map(partSolid), r = viewOf(solid, { o: some.o, R: some.R, U: some.U, N: some.N, win: some.win, near: 0, far: -1000, step: 20 }), z = r.lines.length;
  ok(z > 0, 'the beams cut are there');
  // a long beam behind the cut is shown to the depth and no farther: cut it along its length
  const f = get(set, BEAM), F = f.views.find((q) => q.id === 'top'), long = Uv.resolveView(Uv.newSection(f, 'top', [P(F, 0.2, 0.5), P(F, 0.8, 0.5)], 1, { name: 'C', depth: 20 }, c), c);
  ok(long.ok && long.win[1] - long.win[0] < 5000, 'a cut along a beam is as long as its line', JSON.stringify(long.win));
  const flat = viewOf([partSolid(long.parts[0])], { o: long.o, R: long.R, U: long.U, N: long.N, win: long.win, near: 0, far: -20, step: 5 }).cut.length;
  ok(flat > 0, 'and shows the web');
  const deep = long.parts[0], half = deep.profile.width / 2;
  const levels = (far) => viewOf([partSolid(deep)], { o: long.o, R: long.R, U: long.U, N: long.N, win: long.win, near: 0, far, step: 5 }).lines.length;
  ok(levels(-half - 5) > levels(-20), 'the edges of the flange, past the depth, only with a greater one');
}

// ---- 3. it follows the steel, and its name stays ----
{
  const { m, rec } = cutBeam(0.25), id = put(m, rec), x0 = rec.c.p[0], cutX = (s) => { const c = ctxOf(s); const v = Uv.resolveView(s.userViews[0], c); return v.a?.[0]; };
  near(cutX(m.state), x0, 0.5, 'the cut is where it was drawn');
  const set = setOf(m.state), mark = (s) => s.items.find((it) => it.k === 'text' && it.vw === 'front' && it.s === 'A');
  ok(mark(get(set, BEAM)), 'its mark is on the front view');
  // plates come and go: the name of the section is its own
  const beam = m.state.members.find((x) => x.id === 'm7');
  m.change('stiffener', (tx) => tx.setAttach([-1, 1].map((k) => tx.addMember({ type: 'plate', profile: 'PL10x60', position: 'middle', start: [3000, k * 36, 3620], end: [3000, k * 36, 3980], rotation: 90 })), beam.id, 6));
  const own = m.state.userViews[0]; same([own.id, own.name], [id, 'A'], 'a new plate changes neither its name nor its number');
  const s2 = setOf(m.state, { sections: true }).sheets.find((s) => s.own === beam.id);
  ok(s2 && s2.views.some((v) => v.id === 'uv:' + id), 'the drawing still has it', JSON.stringify(s2?.orphans || null));
  ok(!s2.views.some((v) => v.id === 'sec:A') && s2.views.some((v) => v.id === 'sec:B'), 'and its own lettered sections start after A', s2.views.map((v) => v.id).join(' '));
  // a heavier beam: the cut goes out with it
  const was = Uv.resolveView(own, ctxOf(m.state)), L0 = Math.hypot(was.b[0] - was.a[0], was.b[1] - was.a[1]);
  m.change('profile', (tx) => tx.updateMember(beam.id, { profile: 'W24x76' })); const v = Uv.resolveView(m.state.userViews[0], ctxOf(m.state)), L1 = Math.hypot(v.b[0] - v.a[0], v.b[1] - v.a[1]);
  same(v.parts[0].profileName, 'W24x76', 'a cut shows the beam there is now'); near(L1 - L0, v.parts[0].profile.depth - was.parts[0].profile.depth, 1, 'and is as much longer as the beam is deeper');
  // undo, the file, and a colleague
  m.undo(); same(Uv.resolveView(m.state.userViews[0], ctxOf(m.state)).parts[0].profileName, 'W16x26', 'undo'); m.undo(); m.undo(); ok(!m.state.userViews, 'and it was never there'); m.redo(); same(m.state.userViews[0].id, id, 'redo');
  const back = Md.readModel(m.toJSON()); same(back.state.userViews, m.state.userViews, 'the file keeps it as it is'); same(back.warnings.length, 0, 'without a word');
  same(get(setOf(back.state), BEAM).hash, get(setOf(m.state), BEAM).hash, 'and it is drawn the same');
}
{
  const { createLive } = await load('live.js'), { m, rec } = cutBeam(), other = new Md.Model(JSON.parse(JSON.stringify(m.state))), A = createLive(() => m), B = createLive(() => other), wire = [];
  A.bind({ c: 1, on() {}, localChange: (s) => wire.push(s), undoStack: [], redoStack: [], pending: [], canUndo: () => false, canRedo: () => false });
  put(m, rec); same(B.validate(wire[0].ops), null, 'a colleague gets it'); B.apply(wire[0].ops, 'remote');
  same(get(setOf(other.state), BEAM).hash, get(setOf(m.state), BEAM).hash, 'and has the same drawing');
}

// ---- 4. what it was on goes ----
{
  const { m, rec, sheet, v, c } = cutBeam(), F = v('front');
  put(m, rec); put(m, Uv.newDetail(sheet, 'front', P(F, 0.98, 0.5), 10, { name: '1', scale: 5, on: 'views:1' }, c));
  const plan = get(setOf(m.state), 'plan:Level 2'), PV = plan.views[0]; put(m, Uv.newSection(plan, 'plan', [P(PV, 0.3, 1.02), P(PV, 0.3, -0.02)], 1, { name: 'B', on: 'views:1' }, ctxOf(m.state)));
  same(m.state.userViews[2].c.t, 'grid', 'a cut across the building holds on to a grid line');
  const g = m.state.userViews[2].c.x, at = Uv.resolveView(m.state.userViews[2], ctxOf(m.state)).a[0], line = m.state.grids.x.find((q) => q.label === g);
  const moved = JSON.parse(JSON.stringify(m.state)); moved.grids.x.find((q) => q.label === g).at += 500; near(Uv.resolveView(moved.userViews[2], ctxOf(moved)).a[0], at + 500, 0.01, 'and goes with it');
  const less = JSON.parse(JSON.stringify(m.state)); less.grids.x = less.grids.x.filter((q) => q.label !== g); const D = get(setOf(less), 'views:1'); ok(line && D.orphans?.some((o) => o.id === m.state.userViews[2].id), 'without that line it is not drawn, and the sheet says so', JSON.stringify(D.orphans));
  // the beams of this kind go, all of them
  const beams = made(m.state)[1].assemblies.find((a) => a.mark === 'B1').ids; m.change('gone', (tx) => tx.removeMembers(beams));
  const set = setOf(m.state), page = get(set, 'views:1');
  ok(m.state.userViews.length === 3, 'the records stay when their beams go'); { const cx = ctxOf(m.state); same(m.state.userViews.map((x) => Uv.homeless(x, cx)), [true, false, false], 'one whose sheet went with them is known'); } ok(page && page.orphans?.some((o) => o.list === 'userViews' && o.id === m.state.userViews[1].id && o.why === 'sheet'), 'the detail says that its sheet is gone', JSON.stringify(page?.orphans));
  ok(!page.items.some((it) => it.vw === 'uv:' + m.state.userViews[1].id), 'and is not drawn'); m.undo(); ok(!get(setOf(m.state), 'views:1').orphans, 'undo brings it back');
  // a file changed by hand: views cut in one another
  const loop = JSON.parse(JSON.stringify(m.state)); loop.userViews[0].src.view = 'uv:' + loop.userViews[1].id; loop.userViews[1].src.view = 'uv:' + loop.userViews[0].id;
  ok(get(setOf(loop), 'views:1').orphans.length >= 1, 'two cut in each other are both left out');
}

// ---- 5. details, saved views, sheets of their own ----
{
  const { m, sheet, v, c } = start(), F = v('front'), base = setOf(m.state).sheets.length;
  const d = put(m, Uv.newDetail(sheet, 'front', P(F, 0.98, 0.5), 10, { name: '1', scale: 5, on: 'views:1' }, c)), box = put(m, Uv.newDetail(sheet, 'end:start', P(v('end:start'), 0.5, 0.7), 8, { name: '2', scale: 2, on: 'views:2', shape: 'rect' }, c));
  const r = m.state.userViews[0]; same([r.c.t, r.shape], ['part', 'circle'], 'a detail holds on to the part under its middle');
  const top = { R: [1, 0, 0], U: [0, 1, 0], N: [0, 0, 1] }, S = Math.SQRT1_2, iso = { R: [S, S, 0], U: [-0.5 * S, 0.5 * S, Math.sqrt(0.75)], N: [S * Math.sqrt(0.75), -S * Math.sqrt(0.75), 0.5] };
  const p1 = put(m, Uv.newSaved(null, top, { name: 'Roof', on: 'views:1', scale: 100, near: 4500, depth: 1000 }, c)), p2 = put(m, Uv.newSaved(null, iso, { name: 'From the yard', on: 'views:1', scale: 200 }, c)), p3 = put(m, Uv.newSaved(sheet, iso, { name: 'Beam', on: 'views:2', scale: 50 }, c));
  const set = setOf(m.state), D1 = get(set, 'views:1'), D2 = get(set, 'views:2');
  same([set.sheets.length, D1.number, D2.number, set.sheets.at(-1).id], [base + 2, 'D-01', 'D-02', 'views:2'], 'two sheets of their own come last, numbered');
  ok(!D1.orphans && !D2.orphans, 'all of it fits', JSON.stringify([D1.orphans, D2.orphans]));
  same(D1.views.map((q) => q.id).sort(), ['uv:' + d, 'uv:' + p1, 'uv:' + p2].sort(), 'each on its sheet'); same(D2.views.map((q) => q.id).sort(), ['uv:' + box, 'uv:' + p3].sort(), 'and the others on theirs');
  const boxes = [...D1.views, ...D2.views].map((q) => q.box); ok(D1.views.every((a, i) => D1.views.every((b, j) => i === j || a.box.x1 <= b.box.x0 || b.box.x1 <= a.box.x0 || a.box.y1 <= b.box.y0 || b.box.y1 <= a.box.y0)) && boxes.length === 5, 'none on another');
  const q = D1.views.find((x) => x.id === 'uv:' + d), mid = [(q.box.x0 + q.box.x1) / 2, (q.box.y0 + q.box.y1) / 2], rad = (q.box.x1 - q.box.x0) / 2 - 2;
  ok(D1.items.filter((it) => it.vw === q.id && it.k === 'path' && it.w >= 0.3).every((it) => it.pts.every((p) => Math.hypot(p[0] - mid[0], p[1] - mid[1]) < rad + 0.05)), 'the lines of a detail end at its circle');
  const front = get(set, BEAM); ok(texts(front, 'front').includes('1') && texts(front, 'front').includes('D-01'), 'its circle on the assembly has its number and the sheet it is on');
  ok(texts(D1, q.id).some((x) => x === 'From A-B1'), 'and the detail where it is from', texts(D1, q.id).join('|'));
  const roof = Uv.resolveView(m.state.userViews.find((x) => x.id === p1), ctxOf(m.state)); ok(roof.parts.length && roof.parts.every((p) => p.frame) && roof.far === 3500, 'a plan of one\'s own is cut where asked');
  // one record less: the numbers of the others stay
  m.change('del', (tx) => tx.dropSheetRecords('userViews', [d, p1, p2])); const left = setOf(m.state); ok(!get(left, 'views:1') && get(left, 'views:2').number === 'D-02', 'a sheet keeps its number when another goes');
  // no sheet named: D-01; and the names given next
  const x = put(m, Uv.newDetail(sheet, 'front', P(F, 0.5, 0.5), 10, { name: '3', scale: 10 }, c)); ok(get(setOf(m.state), 'views:1').views.some((q) => q.id === 'uv:' + x), 'one on no sheet is on D-01');
  same([Uv.nextName('detail', m.state), Uv.nextName('section', m.state), Uv.nextName('section', m.state, { views: [{ id: 'sec:A' }] })], ['1', 'A', 'B'], 'the next names');
  same(Uv.findSheet({ ...m.state.userViews[0], id: 'v0' }, ctxOf(m.state), { paper: 'A3' }), 'views:1', 'the first with room');
}

// ---- 6. its place, dimensions and a view in a view ----
{
  const { m, rec } = cutBeam(0.5, { at: [330, 90] }), id = put(m, rec), vw = 'uv:' + id, s = get(setOf(m.state), BEAM), v = s.views.find((q) => q.id === vw);
  near(v.box.x0 + v.mid[0], 330, 0.01, 'it is where it was put'); near(v.box.y0 + v.mid[1], 90, 0.01, 'both ways');
  const sn = s.adjust.snaps.filter((q) => q.view === vw); ok(sn.length > 8, 'its corners can be measured', sn.length);
  const xs = sn.map((q) => q.m[0]), lo = sn[xs.indexOf(Math.min(...xs))], hi = sn[xs.indexOf(Math.max(...xs))];
  const key = '+' + vw + '|h|a|b'; m.change('dim', (tx) => tx.setDimEdit({ sheet: BEAM, own: s.own, key, add: { view: vw, dir: 'h', a: lo.m, b: hi.m, off: 10 } }));
  const s2 = get(setOf(m.state), BEAM), g = s2.adjust.groups.find((q) => q.key === key); ok(g && !g.hidden, 'a dimension can be added in it'); near(Number(g?.label), 140, 1, 'and reads the flange\'s width');
  const ft = get(setOf(m.state, { dims: { units: 'ftin' } }), BEAM); ok(texts(ft, vw).some((t) => /"/.test(t)) && !texts(ft, vw).some((t) => /300/.test(t)), 'in feet and inches when the sheet is', texts(ft, vw).join('|'));
  // a detail of the section
  const c = ctxOf(m.state), d = put(m, Uv.newDetail(s2, vw, P(s2.views.find((q) => q.id === vw), 0.5, 0.95), 6, { name: '1', scale: 2, on: 'views:1' }, c)), set = setOf(m.state);
  ok(get(set, 'views:1').views.some((q) => q.id === 'uv:' + d) && texts(get(set, BEAM), vw).includes('D-01'), 'a detail of the section itself, with its mark in it');
  m.change('del', (tx) => tx.dropSheetRecords('userViews', [id])); same(get(setOf(m.state), 'views:1').orphans?.map((o) => o.why), ['view'], 'and nothing to hold on to when the section goes');
}

// ---- 7. a part's own drawing, issuing, papers and languages ----
{
  const m = sampleModel(), mk = made(m.state), shop = shopOf(m.state, {}, mk), s = shop.sheets.find((q) => q.id === 'shop:c1'), v = s.views.find((q) => q.id === 'part'), c = ctxOf(m.state, mk);
  put(m, Uv.newSection(s, 'part', [P(v, 0.5, 1.2), P(v, 0.5, -0.2)], 1, { name: 'A', scale: 10, depth: 100, on: s.id, onOwn: s.own }, c)); put(m, Uv.newDetail(s, 'part', P(v, 0.95, 0.9), 8, { name: '1', scale: 5, on: 'views:1' }, c));
  const s2 = shopOf(m.state).sheets.find((q) => q.id === 'shop:c1'); ok(!s2.orphans && s2.views.some((q) => q.id.startsWith('uv:')), 'a part drawing has its section', JSON.stringify(s2.orphans));
  ok(texts(s2, 'part').includes('D-01') && setOf(m.state).sheets.at(-1).views.length === 1, 'and a detail of it is on a sheet of the set');
  // issued, then changed: a cloud round the view and round its mark
  const issue = (sheet) => { const list = Is.planIssue([sheet], m.state.issues, [sheet.id], { date: '2026-01-02' }); m.change('issue', (tx) => tx.addIssues(list)); };
  issue(s2); const s3 = shopOf(m.state).sheets.find((q) => q.id === 'shop:c1'); same([s3.rev, (s3.clouds || []).length, s3.hash === s2.hash], ['A', 0, true], 'an issued sheet is as it was issued');
  const id = m.state.userViews[0].id; m.change('scale', (tx) => tx.setSheetRecord('userViews', { ...m.state.userViews[0], scale: 5 }));
  const s4 = shopOf(m.state).sheets.find((q) => q.id === 'shop:c1'); ok(s4.hash !== s2.hash, 'a change of the view is a change of the sheet'); ok(s4.clouds.some((q) => q.key === 'note:uv:' + id) && !s4.clouds.some((q) => q.key === 'note:cut:' + id), 'with a cloud round the view and not its cut', JSON.stringify(s4.clouds));
  ok(Is.planIssue([s4], m.state.issues, [s4.id], { date: '2026-01-03' })[0].parts['note:uv:' + id], 'which the next issue keeps');
  // paper
  for (const paper of ['A1', 'A4', 'ANSI-B', 'A3-P']) for (const block of ['corner', 'side']) { const all = [...setOf(m.state, { paper, block }).sheets, ...shopOf(m.state, { paper, block }).sheets]; ok(all.every((q) => q.items.every((it) => JSON.stringify(it).indexOf('null,null') < 0)) && all.filter((q) => q.views?.some((x) => x.id.startsWith('uv:')) || q.orphans).length === 2, 'on ' + paper + ' ' + block); }
  for (const l of ['es-MX', 'es-ES']) { I18n.init({ strings: words(l) }); const t = texts(shopOf(m.state).sheets.find((q) => q.id === 'shop:c1'), 'uv:' + id); ok(t.some((q) => q.startsWith('Sección A–A')), l, t.join('|')); }
  I18n.init({ strings: words('en') });
  // the files
  const { toPdf } = await load('pdf.js'), Dx = await load('dwgout.js'), { writeDwg } = await load('dwg/write.js'), D = setOf(m.state).sheets.at(-1);
  ok((await toPdf([s4, D], { title: 't' })).bytes.length > 3000, 'PDF'); const dxf = Dx.sheetDxf(D, { title: D.title }).text; ok(/Detail 1/.test(dxf) && !/NaN|undefined/.test(dxf), 'DXF'); ok(writeDwg(Dx.sheetModel(D, { title: D.title }), { version: 'AC1015' }).bytes.length > 3000, 'DWG');
}
{
  // an office's own title block, and the stacked layout: the mark goes to the view that is there
  const { m, rec } = cutBeam(), id = put(m, rec), s = setOf(m.state, { layout: 'stacked', paper: 'A1' }).sheets.find((q) => q.id === BEAM);
  ok(s.views.some((v) => v.id === 'stack:F') && texts(s, 'stack:F').filter((x) => x === 'A').length === 2 && s.views.some((v) => v.id === 'uv:' + id), 'on the stacked drawing the cut is marked on its front row', JSON.stringify(s.orphans));
  const kept = await load('kept-marks.js'), sheets = setOf(m.state).sheets.filter((q) => q.id === BEAM); ok(JSON.stringify(kept.keptFrom(made(m.state)[1], m.state.footings, sheets)).includes('B1'), 'the marks it shows are kept with an issue');
}
same([0, 7, 26].map(Ns.letterOf), ['A', 'H', 'AA'], 'the letters of the sections');

// ---- 8. solidview.js: the depth and the grid of its faces change nothing else ----
{
  const parts = steelOf(sampleModel().state).parts, solids = parts.map(partSolid), look = { o: [0, 0, 0], R: [1, 0, 0], U: [0, 0, 1], N: [0, -1, 0], win: [-1e4, 2e4, -1e4, 1e4], step: 50 };
  const a = viewOf(solids, { ...look, near: 1e5 }), b = viewOf(solids, { ...look, near: 1e5, far: -1e5 }); same(a.lines.length, b.lines.length, 'a depth past everything changes nothing'); const top = { ...look, U: [0, 1, 0], N: [0, 0, 1], near: 1e5 }; ok(viewOf(solids, { ...top, far: 2000 }).lines.length < viewOf(solids, top).lines.length, 'a nearer one leaves out what is behind');
}

// ---- 9. the largest model ----
{
  const m = showcase('site-three-frames'), mk = made(m.state), c = ctxOf(m.state, mk), R = [0, 1, 0], U = [0, 0, 1], N = [1, 0, 0];
  const xs = mk[0].parts.map((p) => p.frame.o[0]), mid = (Math.min(...xs) + Math.max(...xs)) / 2;
  const time = (rec) => { const t = performance.now(), s = { ...m.state, userViews: [{ ...rec, id: 'v1' }] }, cc = ctxOf(s, mk), n = Uv.resolveView(s.userViews[0], cc).parts?.length; let items = 0, lost = null; Dw.withSheet({ paper: 'A1', block: 'corner' }, () => { const [p] = Uv.extraSheets(cc); Uv.drawUserViews(p, cc); items = p.S.items.length; lost = p.S.orphans[0]?.why; }); return { ms: Math.round(performance.now() - t), n, items, lost }; };
  const all = time(Uv.newSaved(null, { R, U, N }, { name: 'S', on: 'views:1', near: mid }, c)), slice = time(Uv.newSaved(null, { R, U, N }, { name: 'S', on: 'views:1', near: mid, depth: 3000 }, c));
  console.log('  site-three-frames, ' + mk[0].parts.length + ' parts: a section with ' + all.n + ' parts in ' + all.ms + ' ms, one 3 m deep with ' + slice.n + ' in ' + slice.ms + ' ms');
  ok(all.n > 5000 && all.items > 1000 && !all.lost && all.ms < 8000, 'a section of the whole site is drawn in seconds', JSON.stringify(all)); ok(slice.n > 10 && slice.n < all.n && !slice.lost && slice.ms < 5000, 'and a slice of it', JSON.stringify(slice));
}

// ---- 10. what a printed sheet must not do: show too much, lose a hole, run off the paper, overprint, or point to a sheet that is not there ----
{
  const m = sampleModel(), mk = made(m.state), set = setOf(m.state, {}, mk), c = ctxOf(m.state, mk), el = set.sheets.find((s) => s.kind !== 'assembly' && s.views.some((v) => v.id === 'elevation' || /^elev/.test(s.id))), V = el.views[0];
  const beam = mk[0].parts.find((p) => p.profileName === 'W16x26' && V.ids.has(p.id)), o = beam.frame.o, x = beam.frame.x, mid = [0, 1, 2].map((k) => o[k] + x[k] * beam.length / 2), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const at = (q) => [V.ax + (dot(q, V.R) - dot(V.o, V.R)) * V.bx, V.ay + (dot(q, V.U) - dot(V.o, V.U)) * V.by], [px, py] = at(mid);
  const short = Uv.resolveView({ ...Uv.newSection(el, V.id, [[px, py + 6], [px, py - 6]], 1, { name: 'S', on: null, depth: 500 }, c), id: 'v1' }, c);
  same(short.parts?.filter((p) => p.profileName === 'W16x26').length, 1, 'a short cut about one beam of an elevation leaves the frame behind out');
  const long = Uv.resolveView({ ...Uv.newSection(el, V.id, [[px, V.box.y1 + 3], [px, V.box.y0 - 3]], 1, { name: 'L', on: null }, c), id: 'v2' }, c);
  ok(long.parts.filter((p) => p.profileName === 'W16x26').length > 1, 'one across the building shows all of it');
}
{
  const { m, sheet, v, c } = start(), F = v('front'), [px, py] = P(F, 0.02, 0.5);
  const oval = Uv.ringOn({ bx: 0.01, by: 0.1, box: { x0: 0, y0: 0, x1: 100, y1: 40 } }, [50, 20], 500); same([oval.rx, oval.ry], [5, 24], 'a ring on a view with two scales ends just past the steel');
  same(Uv.ringOn({ bx: 0.1, by: 0.1, box: { x0: 0, y0: 0, x1: 100, y1: 40 } }, [50, 20], 500), { rx: 50, ry: 50 }, 'with one scale it is a circle');
  near(Uv.reachIn({ bx: 0.04, by: 0.1 }, [4, 0]), 100, 1e-9, 'a reach dragged along the length is measured by the scale of the length'); near(Uv.reachIn({ bx: 0.04, by: 0.1 }, [0, 4]), 40, 1e-9, 'and one across it by the other');
  const id = put(m, Uv.newDetail(sheet, 'front', [px, py], [0, 25], { name: '1', on: 'views:1' }, c)), dash = (s, vw) => s.items.filter((i) => i.vw === vw && i.k === 'path' && i.dash).length, d = get(setOf(m.state), 'views:1');
  ok(dash(d, 'uv:' + id) >= 8, 'a detail of a beam end has the holes of its end plate, seen from the side', dash(d, 'uv:' + id));
  const hit = []; const q = d.items.filter((i) => i.k === 'text' && i.vw === 'uv:' + id).map((i) => [Dw.KIT.textBox(i.s, i.x, i.y, i.h, i), i.s]); q.forEach(([a, s], i) => q.slice(i + 1).forEach(([b, t]) => { if (Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0) > 0.2 && Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0) > 0.2) hit.push(s + ' / ' + t); })); same(hit, [], 'no text of it over another');
}
{   // small scale: the marks that have no room are counted
  const m = sampleModel(), id = put(m, Uv.newSaved(null, { R: [1, 0, 0], U: [0, 0, 1], N: [0, -1, 0] }, { name: 'All', on: 'views:1', scale: 200 }, ctxOf(m.state))), s = get(setOf(m.state), 'views:1'), q = s.items.filter((i) => i.k === 'text' && i.vw === 'uv:' + id && !/^\d+$/.test(i.s)).map((i) => [Dw.KIT.textBox(i.s, i.x, i.y, i.h, i), i.s]);
  const marks = q.filter(([, s]) => / (W|HSS)\d/.test(s)), over = marks.filter(([a], i) => marks.slice(i + 1).some(([b]) => Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0) > 0.2 && Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0) > 0.2)); same([marks.length > 0, over.map(([, s]) => s)], [true, []], 'marks are not printed over each other');
}
{   // the sheet it was put on is gone, and one that does not fit
  const q = cutBeam(0.5, { on: 'assembly:C1', onOwn: 'gone' }), id = put(q.m, { ...q.rec, on: 'assembly:ZZ', onOwn: 'zz' }), s = get(setOf(q.m.state), BEAM);
  same([texts(s, 'front').filter((x) => x === 'A').length, (s.orphans || []).find((o) => o.id === id)?.why], [0, 'on'], 'no arrow to a sheet that is not there, and the reason is told');
  const r = cutBeam(0.5, { scale: 1, depth: 100 }); put(r.m, r.rec); const t = get(setOf(r.m.state), BEAM); same([texts(t, 'front').filter((x) => x === 'A').length, t.orphans?.[0]?.why, JSON.stringify(t.items).includes('note:cut:') || (t.regions || []).some((x) => /^note:cut:/.test(x.key))], [0, 'room', false], 'nor to a view that did not fit on its own sheet');
}

console.log(`${pass} ok, ${fail} failed`);
process.exit(fail ? 1 : 0);
