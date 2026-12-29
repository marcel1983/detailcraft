#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-grids-out.mjs — what leaves a model with further grids and named planes: plans, elevations, anchor plan, notes and sections held on
 * those lines, the IFC file and back, targets of trim, the copy for 0.10; and that a model without them has the same sheets and files.
 *   node bin/test-detailcraft-grids-out.mjs [--verbose]
 */
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const APP = path.join(ROOT, 'public_html/assets/apps/detailcraft/dev');
const VERBOSE = process.argv.includes('--verbose');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
(await load('i18n.js')).init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const G = await load('grids.js'), Md = await load('model.js'), D = await load('drawings.js'), E = await load('elevations.js'), Gd = await load('grid-draw.js'), A = await load('sheet-anchor.js'), N = await load('note-pick.js'), Uv = await load('user-views.js'), O = await load('grids-older.js'), Em = await load('edit-members.js'), Wp = await load('work-plane.js');
const { build } = await load('build.js'), { markParts } = await load('marks.js'), { sampleModel } = await load('sample.js'), { writeIfc } = await load('ifc.js'), { importIfc } = await load('ifc-import.js'), Rb = await load('rebar.js'), IW = await load('ifc/api.js'), Ctx = await load('sheet-context.js');
const api = new IW.IfcAPI(); await api.Init();

let pass = 0, fail = 0;
const ok = (c, m, extra = '') => { if (c) { pass++; if (VERBOSE) console.log('  ok   ' + m); } else { fail++; console.log('  FAIL ' + m + (extra ? ' — ' + extra : '')); } };
const section = (s) => console.log('\n' + s);
const row = (labels, at) => labels.map((label, i) => ({ label, at: at[i] }));
const near = (a, b, tol = 0.02) => a.length === b.length && a.every((v, i) => Math.abs(v - b[i]) <= tol);
const SK = { name: 'S', kind: 'rect', at: [0, 12000], turn: 0, cross: 70, x: row(['1', '2', '3'], [0, 6000, 12000]), y: row(['C', 'D'], [0, 6000]) };
const WING = { name: 'W', kind: 'rect', at: [16000, 3000], turn: 30, cross: 90, x: row(['11', '12', '13'], [0, 6000, 12000]), y: row(['P', 'Q'], [0, 8000]) };
const TANK = { name: 'R', kind: 'radial', at: [-14000, 3500], turn: 90, x: row(['R1', 'R2', 'R3', 'R4'], [0, 45, 90, 180]), y: row(['T', 'U'], [4000, 8000]) };
const at = (g, a, b, z) => [...G.gridPoint(g, a, b), z];
function big() {
  const m = sampleModel();
  m.change('g', (tx) => { for (const g of [WING, SK, TANK]) tx.putGrid(g); tx.putPlane({ name: 'Roof', o: [0, 0, 4000], u: [1, 0, 0], n: [0, -0.1, 1], sheet: true }); tx.putPlane({ name: 'Quiet', o: [0, 0, 0], u: [1, 0, 0], n: [0, -1, 0] }); });
  const [, W, S, R] = G.gridsOf(m.state), pick = (type) => { const { id, ...r } = m.state.members.find((x) => x.type === type); return r; }, col = pick('column'), beam = pick('beam'), bp = m.state.connections.find((c) => c.type === 'baseplate').params;
  m.change('steel', (tx) => {
    const add = (t0, a, b) => { const r = tx.addMember({ ...t0, start: a, end: b }); return r?.id ?? r; };
    for (const [g, xs, ys] of [[W, [0, 6000, 12000], [0, 8000]], [S, [0, 6000, 12000], [0, 6000]], [R, [0, 45, 90, 180], [4000, 8000]]]) for (const x of xs) {
      for (const y of ys) tx.addConnection({ type: 'baseplate', column: add(col, at(g, x, y, 0), at(g, x, y, 4000)), params: bp });
      add(beam, at(g, x, ys[0], 4000), at(g, x, ys[1], 4000));
    }
  });
  return m;
}
const made = (m) => { const built = build(m.state), marks = markParts(built); return { built, marks, set: D.drawingSet(m.state, built, marks, { date: 'x' }) }; };
const words = (s) => s.items.filter((i) => i.k === 'text').map((i) => i.s);

const M = big(), { built, marks, set } = made(M), byId = (id) => set.sheets.find((s) => s.id === id), ids = set.sheets.map((s) => s.id), [, W, S, R] = G.gridsOf(M.state);
section('plans');
{
  const s = byId('plan:Level 1'), say = words(s);
  ok(['1', 'A', '11', 'P', 'S-1', 'S-C', 'R1', 'T', 'U'].every((l) => say.includes(l)), 'every grid has its bubbles', say.slice(0, 40).join('|'));
  ok(['45°', '90°', 'R 4000', 'R 8000', '8000', '7000'].every((l) => say.includes(l)), 'spacings, angles and radii');
  ok(say.some((l) => l === 'Grid W: P/11 is at x 16000, y 3000 from A/1, turned 30°') && say.some((l) => /Grid S: .* its lines at 70° to each other/.test(l)) && say.some((l) => /Grid R: its center is at x −14000/.test(l)), 'where each is set out from', say.filter((l) => /^Grid/.test(l)).join(' | '));
  const v = s.views.find((q) => q.id === 'plan'), c = A.toPaper(v, A.toView(v, at(W, 6000, 8000, 0))), rays = s.items.filter((i) => i.k === 'path' && i.pts.length === 2);
  ok(rays.some(({ pts: [p, q] }) => { const L = Math.hypot(q[0] - p[0], q[1] - p[1]), d = Math.abs((q[0] - p[0]) * (c[1] - p[1]) - (q[1] - p[1]) * (c[0] - p[0])) / L, k = ((c[0] - p[0]) * (q[0] - p[0]) + (c[1] - p[1]) * (q[1] - p[1])) / L / L; return d < 0.01 && k > 0 && k < 1 && Math.abs(Math.abs(Math.atan2(q[1] - p[1], q[0] - p[0])) - Math.PI * 2 / 3) < 0.01 || (d < 0.01 && Math.abs(Math.abs(Math.atan2(q[1] - p[1], q[0] - p[0])) - Math.PI / 3) < 0.01); }), 'a turned line runs through its crossing');
  const inFrame = s.items.every((i) => (i.k === 'path' ? i.pts : i.k === 'circle' ? [[i.c[0] - i.r, i.c[1] - i.r], [i.c[0] + i.r, i.c[1] + i.r]] : [[i.x, i.y]]).every(([x, y]) => x >= 9.9 && x <= s.w - 9.9 && y >= 9.9 && y <= s.h - 9.9));
  ok(inFrame, 'all of it is inside the frame');
  const rings = s.items.filter((i) => i.k === 'circle' && Math.abs(i.r - 4) < 0.01).map((i) => i.c); let close = 0; rings.forEach((p, i) => rings.slice(i + 1).forEach((q) => { if (Math.hypot(p[0] - q[0], p[1] - q[1]) < 7.9) close++; }));
  ok(!close, 'no bubble on another', String(close));
}
section('grids and levels');
{
  const m = sampleModel(), n = m.state.levels.map((l) => l.name); m.change('g', (tx) => { tx.putGrid({ ...WING, levels: [n[0]] }); });
  const s = made(m).set.sheets, p = (l) => words(s.find((q) => q.id === 'plan:' + l));
  ok(p(n[0]).includes('11') && !p(n[1]).includes('11') && p(n[1]).includes('A'), 'a grid is only on the plans of its levels');
  const s0 = made(sampleModel()).set.sheets.find((q) => q.id === 'plan:' + n[1]), s1 = s.find((q) => q.id === 'plan:' + n[1]), plain = (q) => JSON.stringify(q.items.filter((i) => !(i.k === 'text' && /^[0-9A-F]{8}$/.test(i.s)) && !/of \d+/.test(i.s || '')));
  ok(plain(s0) === plain(s1), 'a plan where only the first grid stands is drawn as ever');
  m.change('g', (tx) => tx.setGridLevels([n[1]])); const q = made(m).set.sheets;
  ok(!words(q.find((x) => x.id === 'plan:' + n[0])).includes('A') && !words(q.find((x) => x.id === 'elevation:y:A')).includes(n[0]), 'and so is the first one, when it is told its levels');
}
section('elevations');
{
  const [w, s] = [W.id, S.id];
  ok(ids.includes(`elevation:${w}:y:P`) && ids.includes(`elevation:${w}:x:12`) && ids.includes(`elevation:${s}:x:2`) && ids.includes(`elevation:${R.id}:x:R1`) && !ids.some((i) => i.includes(':y:T')), 'of each straight line and ray, not of a ring');
  const p = byId(`elevation:${w}:x:12`), say = words(p);
  ok(p.title === 'Elevation on grid 12' && say.includes('P') && say.includes('Q') && say.includes('8000') && say.includes('4000') && !say.includes('A') && say.some((l) => /P is at the left/.test(l)), 'its own crossing lines, spacing and levels', say.join('|').slice(0, 300));
  ok(p.scale === '1:50', 'steel of other grids beyond its ends does not make it small', p.scale);
  const roof = set.sheets.find((q) => q.title === 'Elevation on plane Roof'), rs = words(roof);
  ok(roof && !ids.some((i) => set.sheets.find((q) => q.id === i).title.includes('Quiet')) && ['1', '2', '3', 'A', 'B'].every((l) => rs.includes(l)), 'of a named plane when it asks for one, with the lines that pass it');
  const slope = rs.filter((l) => l === '3517').length === 2; ok(slope, 'along the slope: 2 × 3500 on the plan are 3517 each', rs.filter((l) => /^\d+$/.test(l)).join());
  const appr = D.drawingSet(M.state, built, marks, { date: 'x', approval: true }).sheets; ok(appr.some((q) => q.id === `approval:elevation:${w}:x:12`), 'and for approval');
  ok(E.elevationOf(M.state, `${R.id}:y:T`) === null && E.elevationOf(M.state, 'p999') === null && E.elevationOf(M.state, 'a9:x:1') === null, 'a ring or a thing that is gone has none');
}
section('anchor plan');
{
  const s = byId('anchor'), say = words(s);
  ok(['Q/12', 'S-D/S-2', 'U/R2', 'A/1'].every((l) => say.includes(l)), 'columns are named by their own grid');
  ok(say.includes('9830') && say.includes('6883') && say.includes('10000'), 'both diagonals of a skew bay, one of a square bay');
  ok(say.some((l) => /S-C\/S-1 to S-D\/S-3: 15141; S-C\/S-3 to S-D\/S-1: 11435/.test(l)), 'corner to corner both ways');
  ok(new Set(say.filter((l) => /^BP\d+$/.test(l))).size === 1, 'equal plates are one pattern however they are turned');
  const d = Gd.bayDiagonals(S); ok(Math.abs(d.overall.d - Math.hypot(12000 + 6000 * Math.cos(70 * Math.PI / 180), 6000 * Math.sin(70 * Math.PI / 180))) < 0.01 && Gd.bayDiagonals(R) === null, 'the figures');
}
section('notes and sections held on a further grid');
{
  const ctx = { state: M.state, built, marks }, s = byId('plan:Level 1'), v = s.views.find((q) => q.id === 'plan'), c = A.toPaper(v, A.toView(v, at(W, 6000, 8000, 0)));
  const g = N.anchorAs('grid', s, [c[0] + 1, c[1] + 1], ctx);
  ok(g?.anchor.g === W.id && g.anchor.x === '12' && g.anchor.y === 'Q' && near(g.at, c), 'a note takes the turned crossing', JSON.stringify(g?.anchor));
  ok(G.anchorSays(M.state, g.anchor) === '12-Q', 'and says it');
  const a0 = N.anchorAs('grid', s, A.toPaper(v, A.toView(v, [6000, 7000, 0])), ctx); ok(!a0.anchor.g && a0.anchor.x === '2' && a0.anchor.y === 'B', 'the first grid as ever');
  const e = byId(`elevation:${W.id}:x:12`), ev = e.views.find((q) => q.id === 'elevation'), ep = A.toPaper(ev, A.toView(ev, at(W, 6000, 8000, 1500))), eg = N.anchorAs('grid', e, ep, ctx);
  ok(eg?.anchor.g === W.id && eg.anchor.y === 'Q' && near([eg.anchor.z], [1500], 5), 'on an elevation too, at its height', JSON.stringify(eg));
  const m = new Md.Model(structuredClone(M.state)); m.change('n', (tx) => tx.setSheetRecord('annots', { sheet: s.id, kind: 'leader', view: 'plan', anchor: g.anchor, ends: [g.anchor], off: [10, 10], text: 'here' }));
  const back = Md.readModel(m.toJSON()); ok(back.state.annots[0].anchor.g === W.id && JSON.parse(m.toJSON()).version === 10, 'kept in the file');
  m.change('g', (tx) => tx.dropGrid(W.id)); const r = A.resolveAnchor(g.anchor, 'plan', s.views, { ...ctx, state: m.state }); ok(!r.ok && r.why === 'grid', 'with the grid gone it says so');
  const uctx = { ...ctx, kit: D.KIT, recs: Ctx.recordsOf(M.state, marks) }, mid = A.toPaper(ev, A.toView(ev, at(W, 6000, 4000, 4000))), rec = Uv.newSection(e, 'elevation', [[mid[0], mid[1] - 60], [mid[0], mid[1] + 20]], 1, { name: 'A' }, uctx);
  ok(rec && rec.kind === 'section', 'a section can be cut on such an elevation');
  const saved = Uv.newSaved(null, { ...E.elevationOf(M.state, `${W.id}:y:P`), o: [0, 0, 0] }, { name: 'V', near: E.elevationOf(M.state, `${W.id}:y:P`).at + 500 }, uctx);
  const m2 = new Md.Model(structuredClone(M.state)); m2.change('v', (tx) => { tx.setSheetRecord('userViews', { ...rec, on: null }); tx.setSheetRecord('userViews', { ...saved, on: null }); });
  const s2 = made(m2).set.sheets.filter((q) => q.id.startsWith('views:')), say = s2.flatMap(words); ok(s2.length && say.includes('11') && say.includes('12') && say.includes('13'), 'a view on a turned line shows the lines it meets', say.join('|').slice(0, 300));
}
section('trim to a further line or a named plane');
{
  const m = new Md.Model(structuredClone(M.state)); let id; m.change('b', (tx) => { const r = tx.addMember({ type: 'beam', profile: 'W12x26', start: at(W, 1000, 2000, 3000), end: at(W, 5000, 2000, 3000) }); id = r?.id ?? r; });
  m.change('t', (tx) => Em.trimMembers(tx, [id], { kind: 'grid', key: `${W.id}:x:12` })); const x = m.state.members.find((q) => q.id === id);
  ok(near(x.end, at(W, 6000, 2000, 3000), 0.05), 'the end reaches the turned line', JSON.stringify(x.end));
  let why = ''; try { m.change('t', (tx) => Em.trimMembers(tx, [id], { kind: 'grid', key: 'a99:x:1' })); } catch (e) { why = e.message; } ok(why, 'a line that is gone is refused');
}
section('IFC and back');
{
  const out = (m) => { const b = build(m.state); return writeIfc(m.state, b, markParts(b), Rb.bendingSchedule([]), { now: new Date('2026-01-01T00:00:00Z') }); }, text = out(M);
  ok((text.match(/=IFCGRID\(/g) || []).length === 4 && text.includes('.RADIAL.') && text.includes('.IRREGULAR.') && out(M) === text, 'one grid each, the same file each time');
  const back = async (tx) => (await importIfc(IW, api, new TextEncoder().encode(tx))), r = await back(text), g = r.state.moreGrids || [];
  ok(JSON.stringify(g.map(({ id, ...q }) => q)) === JSON.stringify(M.state.moreGrids.map(({ id, ...q }) => q)), 'they come back as they were', JSON.stringify(g).slice(0, 400));
  ok(JSON.stringify(r.state.grids) === JSON.stringify(M.state.grids) && r.report.grids === 5 + 5 + 5 + 6, 'the first one too', String(r.report.grids));
  const strange = text.replace(/=IFCPROPERTYSINGLEVALUE\('Definition'.*?\);\n/g, "=IFCPROPERTYSINGLEVALUE('Other',$,IFCTEXT('x'),$);\n"), f = (await back(strange)).state, pts = (G1) => G1.x.flatMap((a) => G1.y.map((b) => a.label + b.label + G.gridPoint(G1, a.at, b.at).map(Math.round).join())).sort().join('|');
  ok(f.moreGrids?.length === 3 && M.state.moreGrids.every((q, i) => { const w = G.gridsOf(M.state)[i + 1], h = f.moreGrids[i]; return pts({ ...q, x: q.x.map((l) => ({ ...l, label: w.pre + l.label })), y: q.y.map((l) => ({ ...l, label: w.pre + l.label })) }) === pts(h); }), 'from another program, read from the lines alone', JSON.stringify(f.moreGrids).slice(0, 500));
  const lying = text.replace(/"at":\[16000,3000\]/, '"at":[99000,3000]'), l = (await back(lying)).state; ok(l.moreGrids[0].at[0] === 16000, 'a definition that does not match the lines is not believed', JSON.stringify(l.moreGrids[0].at));
  const full = sampleModel(); full.change('g', (tx) => tx.putGrid({ name: 'O', kind: 'radial', at: [30000, 0], turn: 0, x: row(['a', 'b', 'c', 'd'], [0, 90, 180, 270]), y: row(['q'], [5000]) }));
  const o = (await back(out(full).replace(/'Definition'/g, "'Other'"))).state.moreGrids[0]; ok(o.kind === 'radial' && o.x.length === 4 && o.y[0].at === 5000 && near(o.at, [30000, 0]), 'a round one of one ring', JSON.stringify(o));
  const straight = sampleModel(); straight.change('g', (tx) => tx.putGrid({ ...WING, turn: 0 })); const q = (await back(out(straight))).state; ok(q.moreGrids?.length === 1 && q.grids.x.length === 3, 'a further one square to the first stays its own');
}
section('a copy for 0.10');
{
  const m = new Md.Model(structuredClone(M.state)); m.change('n', (tx) => { tx.setSheetRecord('annots', { sheet: 'plan:Level 1', kind: 'leader', view: 'plan', anchor: { t: 'grid', g: W.id, x: '12', y: 'Q', z: 0 }, ends: [], off: [10, 10], text: 'here' }); tx.setSheetRecord('annots', { sheet: 'plan:Level 1', kind: 'note', view: 'plan', anchor: { t: 'grid', x: '2', y: 'B', z: 0 }, off: [10, 10], text: 'stays' }); });
  const r = O.withoutGrids(m.state), j = JSON.parse(r.model.toJSON());
  ok(r.grids === 3 && r.planes === 2 && r.notes === 1 && !('moreGrids' in j) && !('workPlanes' in j) && j.version <= 10 && j.annots.length === 1, 'says how much it leaves out', JSON.stringify([r.grids, r.planes, r.notes, j.version]));
  ok(JSON.stringify(j.members) === JSON.stringify(JSON.parse(m.toJSON()).members) && O.withoutGrids(sampleModel().state) === null, 'the steel is as it was; nothing to do for another model');
}
section('a model that uses none of it');
{
  const m = sampleModel(), a = JSON.stringify(made(m).set.sheets), j = m.toJSON();
  m.change('g', (tx) => { tx.putGrid(WING); tx.putPlane({ name: 'x', o: [0, 0, 0], u: [1, 0, 0], n: [0, 0, 1] }); }); m.change('g', (tx) => { tx.dropGrid(m.state.moreGrids[0].id); tx.dropPlane(m.state.workPlanes[0].id); });
  const strip = (s) => s.replace(/"s":"[0-9A-F]{8}"/g, '""').replace(/"ref":"[0-9A-F]{8}"/g, '""');
  ok(strip(JSON.stringify(made(m).set.sheets)) === strip(a), 'its sheets are the same after a grid came and went');
  ok(JSON.parse(m.toJSON()).version === JSON.parse(j).version, 'and its file version');
}

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
