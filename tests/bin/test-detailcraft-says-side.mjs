#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-says-side.mjs: the words 'side' (plate-side.js: which side of a beam's web its single plate, angle or tee is on) and 'spots' (off-grid.js: how far from the grid what is on no
 * line stands) of sheet-says.js. The side is proved by a measure of its own, from the corners of the steel in the model, and by where the sign is on the paper: beams in every direction, drawn from
 * either end, upside down, mirrored, sloping, on oblique and round grids. The distances are proved by hand and by the place of the pieces.   node tests/bin/test-detailcraft-says-side.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { sheetModels } from '../lib/sheet-models.mjs';
const HERE = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.resolve(HERE, '..'), APP = path.join(ROOT, 'public_html/assets/apps/detailcraft/dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href), text = (l) => JSON.parse(fs.readFileSync(path.join(APP, 'lang/' + l + '.json'), 'utf8')), I = await load('i18n.js'), EN = text('en'), speak = (l) => I.init({ strings: l === 'en' ? EN : { ...EN, ...text(l) }, locale: l });
speak('en');
const Md = await load('model.js'), { build } = await load('build.js'), Mk = await load('marks.js'), { markOpts } = await load('mark-rules.js'), D = await load('drawings.js'), P = await load('plate-side.js'), Tr = await load('transform.js'), G = await load('grids.js'), { worldCorners } = await load('plate.js');
const { crowd } = await load('sheet-crowd.js'), { planIssue, sheetStatus } = await load('issues.js'), { textWidth } = await load('pdf.js'), { rolledPoint } = await load('curve.js'), { toWorld } = await load('geom.js');
const OUT = /\((\d+)\): .*\. (?:See|Vea) /;
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; if (fail < 40) console.log('  FAIL ' + m); } }, eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m + ': ' + JSON.stringify(a) + ' not ' + JSON.stringify(b));
const look = (m) => { const built = build(m.state); return { state: m.state, built, marks: Mk.markParts(built, markOpts(m.state)) }; }, set = (m, o = {}, x = look(m)) => D.drawingSet(m.state, x.built, x.marks, { date: '2026-12-25', ...o }).sheets, words = (s) => s.items.filter((q) => q.k === 'text').map((q) => q.s);
const put = (m, x) => { m.change('s', (tx) => tx.setSheetSetup(x)); return m; }, SIDE = { sheetGen: 2, says: ['side'] }, SPOTS = { sheetGen: 2, says: ['spots'] }, model = (fn, setup = SIDE) => { const m = new Md.Model(Md.starterState('x')); m.change('made', fn); return setup ? put(m, setup) : m; };
const plan = (m, o, x) => set(m, o, x).find((s) => s.id === 'plan:Level 2'), RAD = Math.PI / 180, dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0), sub = (a, b) => a.map((v, i) => v - b[i]), mid = (l) => l[0].map((_, i) => l.reduce((s, q) => s + q[i], 0) / l.length);

/** My own measure: the side of the beam's web the plates of a joint are on, from the corners of the steel: 1 to the left of a → b seen from above, -1 to the right, 0 when they are on both. */
function measured(x, id, conn, a, b) {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = [-(b[1] - a[1]) / l, (b[0] - a[0]) / l, 0], web = x.built.byId.get(id), k = web.profile;
  const o = k.kind === 'C' ? mid(k.loops[0].filter(([u]) => u < -k.width / 2 + k.tw + 0.01).map(([u]) => toWorld(web.frame, 0, u, 0, web.voff))) : worldCorners(web).length ? mid(worldCorners(web)) : web.frame.o;   // the middle of the web: of a channel, its back
  const s = x.built.parts.filter((p) => p.conn === conn && p.id !== id && ['PL', 'L', 'T'].includes(p.profile.kind)).map((p) => dot(sub(mid(worldCorners(p)), o), n)).filter((v) => Math.abs(v) > 2).map(Math.sign); return new Set(s).size === 1 ? s[0] : 0;
}
/** The signs of a plan as they are on the paper: { c: the middle of the line, model mm, foot: toward which side its foot goes, bar }. */
function signs(s) {
  const v = s.views.find((q) => q.id === 'plan'), back = ([x, y]) => [(x - v.ax) / v.bx, (y - v.ay) / v.by], out = [], lines = s.items.filter((q) => q.k === 'path' && q.w === 0.5 && q.pts.length === 2 && !q.dash);
  for (const q of lines) { const [a, b] = q.pts, l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (Math.abs(l - 3.2) > 1e-6) continue; const f = lines.find((r) => r !== q && Math.hypot(...r.pts[0].map((w, i) => w - a[i])) < 0.51 && Math.hypot(r.pts[1][0] - r.pts[0][0], r.pts[1][1] - r.pts[0][1]) < 2.1); out.push({ a: back(a), c: back([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]), kind: !f ? 'PL' : Math.hypot(...f.pts[0].map((w, i) => w - a[i])) < 0.01 ? 'L' : 'T' }); }
  return out;
}
/** For each end { id, conn, end, a, b } of a model (a: the held end, b: the other): the engine's side and the sign on the paper are the ones measured. */
function prove(m, ends, what, o = {}) {
  const x = look(m), sides = P.webSides(x), s = plan(m, { paper: 'A1', ...o }, x), all = signs(s); let n = 0, none = 0;
  for (const e of ends) {
    const { a, b } = e, want = measured(x, e.id, e.conn, a, b), got = (sides.get(e.id) || []).find((q) => q.end === e.end), l = Math.hypot(b[0] - a[0], b[1] - a[1]), d = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], left = (p) => -p[0] * d[1] + p[1] * d[0], along = (p) => p[0] * d[0] + p[1] * d[1], name = what + ' ' + e.end + ' ' + JSON.stringify([a, b].map((q) => q.map(Math.round)));
    if (e.none) { ok(!got, name + ': no single plate: ' + JSON.stringify(got)); continue; }
    ok(want !== 0, name + ': measured'); ok(got && Math.sign(left(got.dir)) === want && Math.abs(left(got.dir)) > 0.99, name + ': the side in the model: ' + JSON.stringify(got) + ' not ' + want); if (e.kind) eq(got?.kind, e.kind, name + ': its kind');
    const near = all.filter((q) => { const r = [q.c[0] - a[0], q.c[1] - a[1]]; return along(r) > 0 && along(r) < l / 2 && Math.abs(left(r)) < 500; }); ok(near.length < 2, name + ': one sign on the plan: ' + near.length); if (near.length !== 1) { none++; continue; } n++;
    const r = [near[0].c[0] - a[0], near[0].c[1] - a[1]]; ok(Math.sign(left(r)) === want, name + ': on the side of the plate'); eq(near[0].kind, e.kind || near[0].kind, name + ': drawn as what it is'); ok(along([near[0].a[0] - a[0], near[0].a[1] - a[1]]) < along(r), name + ': its foot toward the support');
  }
  const said = words(s).map((q) => OUT.exec(q)).filter(Boolean).map((q) => +q[1])[0] || 0; eq(said, none, what + ': those without a sign are said'); ok(n >= ends.filter((e) => !e.none).length * (/mirrored/.test(what) ? 0 : 0.6), what + ': most are drawn: ' + n + ' of ' + ends.length);
  return { x, s, n };
}

if (process.env.TIMES) console.log(Math.round(process.uptime()));
// ---- 1. every way of drawing it, in every direction ----
const KINDS = { tab: ['sheartab', {}, 'PL'], 'tab, turned to the other side': ['sheartab', { flip: 1 }, 'PL'], angle: ['clipangle', { sides: 1 }, 'L'], 'angle welded to the web': ['clipangle', { sides: 1, webWeld: 1 }, 'L'], tee: ['tee', {}, 'T'], 'tee, turned': ['tee', { flip: 1 }, 'T'], 'tee welded': ['tee', { webWeld: 1, flip: 1 }, 'T'] };
/** A beam from a girder, going out along `deg`, drawn from there or from its far end, with its section the right way up or half round. */
function spoke(tx, i, deg, { back = false, over = false, kind = 'tab', profile = 'W16x36', L = 3000, z = 4000, at = [0, 0] }) {
  const c = Math.cos(deg * RAD), s = Math.sin(deg * RAD), o = at, a = [o[0], o[1], z], b = [o[0] + L * c, o[1] + L * s, z], g = tx.addMember({ type: 'beam', profile: 'W24x76', start: [o[0] + 900 * s, o[1] - 900 * c, z], end: [o[0] - 900 * s, o[1] + 900 * c, z], position: 'middle' });
  const id = tx.addMember({ type: 'beam', profile, start: back ? b : a, end: back ? a : b, position: 'middle', rotation: over ? 180 : 0 }), [type, params, k] = KINDS[kind], end = back ? 'end' : 'start', conn = tx.addConnection({ type, beam: id, end, column: g, params }); return { id, conn, end, a, b, kind: k };
}
const only = (m, l) => l.map((e) => ({ ...e, conn: m.state.connections.find((c) => c.beam === e.id && c.end === e.end).id }));
for (const kind of Object.keys(KINDS)) for (const profile of !kind.startsWith('tab') ? ['W16x36'] : ['W16x36', 'C12x20.7']) {
  let l = []; const m = model((tx) => { let i = 0; for (const deg of [0, 90, 180, 270, 37, 143.5, 211, 300]) for (const [back, over] of !kind.startsWith('tab') ? [[false, false], [true, false]] : [[false, false], [true, false], [false, true], [true, true]]) { l.push(spoke(tx, i, deg, { kind, back, over, profile, at: [(i % 8) * 8000, Math.floor(i / 8) * 8000] })); i++; } });
  l = only(m, l); const x = look(m), bad = l.filter((e) => !x.built.parts.some((p) => p.conn === e.conn)); ok(bad.length === 0, kind + ' ' + profile + ': made: ' + x.built.problems.slice(0, 2).map((p) => p.text)); prove(m, l.filter((e) => !bad.includes(e)), kind + ' ' + profile);
  if ((kind === 'tab' || kind === 'angle') && profile === 'W16x36') {   // mirrored in a line: a joint is made again by its settings, and the sign tells the side its plate then is on
    for (const xf of [Tr.mirrorXf([0, 0], [1000, 0]), Tr.mirrorXf([0, 0], [700, 400])]) { const q = new Md.Model(structuredClone(m.state)), refs = q.state.members.map((k) => ({ kind: 'member', id: k.id })); q.change('m', (tx) => Tr.transformRefs(tx, tx.s, refs, xf)); prove(q, l.map((e) => ({ ...e, a: Tr.applyPt(xf, e.a), b: Tr.applyPt(xf, e.b) })), kind + ' ' + profile + ', mirrored');
    }
  }
}
if (process.env.TIMES) console.log(Math.round(process.uptime()));
// ---- 2. what has none: plates on both sides, an end plate, a stiffener; and what the bolts of a beam that crosses say ----
{
  let l; const m = model((tx) => { l = []; const g = tx.addMember({ type: 'beam', profile: 'W24x76', start: [0, -3000, 4000], end: [0, 9000, 4000], position: 'middle' }), c = tx.addMember({ type: 'column', profile: 'W14x68', start: [9000, 0, 0], end: [9000, 0, 6000] });
    const beam = (y, type, params, sup = g, end = 'start') => { const id = tx.addMember({ type: 'beam', profile: 'W16x36', start: [0, y, 4000], end: [sup === c ? 9000 : 4000, y, 4000], position: 'middle' }); tx.addConnection({ type, beam: id, end, column: sup, params }); return id; };
    const a = beam(3000, 'clipangle', { sides: 2 }), b = beam(0, 'endplate', {}, c, 'end'), d = beam(6000, 'sheartab', {}); tx.addMember({ type: 'plate', profile: 'PL10x60', start: [2000, 36, 3850], end: [2000, 36, 4150], position: 'middle', rotation: 0, attach: b, weld: 6 }); l.push([a, null], [b, null], [d, 'PL'], [g, null]); });
  const x = look(m), s = P.webSides(x); for (const [id, k] of l) eq(s.get(id)?.map((q) => q.kind) || null, k && [k], 'only the tab: ' + id); eq(signs(plan(m)).length, 1, 'one sign'); ok(words(plan(m)).some((q) => /^Short line, L or T/.test(q)), 'and what it means');
  const none = model((tx) => tx.addMember({ type: 'beam', profile: 'W16x36', start: [0, 0, 4000], end: [4000, 0, 4000] })); ok(!words(plan(none)).some((q) => /Short line|no room here/.test(q)), 'nothing to say: nothing said');
}
if (process.env.TIMES) console.log(Math.round(process.uptime()));
// ---- 3. put in by hand: a plate bolted to the web and welded to a column; a plate that only stiffens ----
{
  const by = (sd, stiff) => { let id; const m = model((tx) => { const c = tx.addMember({ type: 'column', profile: 'W14x68', start: [0, 0, 0], end: [0, 0, 6000], position: 'middle' }), w = 7.5 / 2 + 5; id = tx.addMember({ type: 'beam', profile: 'W16x36', start: [220, 0, 4000], end: [5000, 0, 4000], position: 'middle' });
      const p = tx.addMember({ type: 'plate', profile: 'PL10x200', start: [278, sd * w, 3850], end: [278, sd * w, 4150], position: 'middle', rotation: 90, attach: stiff ? id : c, weld: 6 }); if (!stiff) for (const z of [-75, 0, 75]) { tx.addHole(id, { face: 'web', x: 80, y: z, d: 22 }); tx.addHole(p, { face: 'top', x: 150 + z, y: 22, d: 22 }); tx.addBolt({ d: 20, length: 50, grade: 'A325', head: [300, sd * (w + 5), 4000 + z], axis: [0, -sd, 0] }); } }); return { m, id }; };
  for (const sd of [1, -1]) { const { m, id } = by(sd), q = P.webSides(look(m)).get(id); ok(q?.length === 1 && q[0].end === 'start' && q[0].kind === 'PL' && Math.sign(q[0].dir[1]) === sd, 'by hand, ' + sd + ': ' + JSON.stringify(q)); const z = signs(plan(m, { paper: 'A3' })); ok(z.length ? z.length === 1 && Math.sign(z[0].c[1]) === sd : words(plan(m, { paper: 'A3' })).some((q) => OUT.test(q)), 'and its sign, or that there is no room for it'); }
  { const { m, id } = by(1, true); eq(P.webSides(look(m)).get(id), undefined, 'a plate welded flat on the web that holds nothing else'); }
}
if (process.env.TIMES) console.log(Math.round(process.uptime()));
// ---- 4. sloping beams, a turned and a round grid, a beam lying on its side ----
{
  let l = []; const m = model((tx) => { tx.putGrid({ name: 'W', kind: 'rect', at: [20000, 0], turn: 30, cross: 90, x: [0, 6000, 12000].map((at, i) => ({ label: '1' + i, at })), y: [0, 8000].map((at, i) => ({ label: 'PQ'[i], at })) }); tx.putGrid({ name: 'R', kind: 'radial', at: [-15000, 4000], turn: 90, x: [0, 60, 120, 180].map((at, i) => ({ label: 'R' + i, at })), y: [3000, 7000].map((at, i) => ({ label: 'TU'[i], at })) }); });
  const [, W, R] = G.gridsOf(m.state), at = (g, a, b, z = 4000) => [...G.gridPoint(g, a, b), z];
  m.change('b', (tx) => { const J = (a, b, flip, back) => { const d = sub(b, a), n = Math.hypot(d[0], d[1]), u = [-d[1] / n, d[0] / n], g = tx.addMember({ type: 'beam', profile: 'W24x76', start: [a[0] - 900 * u[0], a[1] - 900 * u[1], a[2]], end: [a[0] + 900 * u[0], a[1] + 900 * u[1], a[2]], position: 'middle' }), id = tx.addMember({ type: 'beam', profile: 'W16x36', start: back ? b : a, end: back ? a : b, position: 'middle' }), end = back ? 'end' : 'start'; tx.addConnection({ type: 'sheartab', beam: id, end, column: g, params: { flip } }); l.push({ id, end, a, b, kind: 'PL' }); };
    J(at(W, 6000, 2000), at(W, 9000, 2000), 0, false); J(at(W, 6000, 5000), at(W, 9000, 5000), 1, true); J(at(W, 1000, 8000), at(W, 1000, 4000), 0, true); for (const [i, s] of [20, 80, 140].entries()) J(at(R, s, 7000), at(R, s, 4000), i % 2, i > 0); J([0, 0, 4000], [4000, 0, 4600], 0, false); J([0, 3000, 4000], [-4000, 3000, 4500], 1, true); });
  prove(m, only(m, l), 'on turned and round grids, and sloping'); 
  // rolled in plan: the side its joint was made on, bolted or welded, whichever way it bulges and from whichever end it was drawn
  for (const type of ['sheartab', 'clipangle']) for (const webWeld of type === 'clipangle' ? [0, 1] : [0]) for (const rise of [600, -600]) for (const back of [0, 1]) {
    let id; const q = model((tx) => { const g = tx.addMember({ type: 'beam', profile: 'W24x76', start: [0, -2000, 4000], end: [0, 2000, 4000] }), e = [[0, 0, 4000], [6000, 0, 4000]]; id = tx.addMember({ type: 'beam', profile: 'W16x36', start: e[back], end: e[1 - back], curve: { rise, axis: 'weak' } }); tx.addConnection({ type, beam: id, end: back ? 'end' : 'start', column: g, params: { sides: 1, webWeld } }); }), x = look(q);
    const y = mid(x.built.parts.filter((p) => p.conn && p.id !== id && ['PL', 'L'].includes(p.profile.kind)).flatMap(worldCorners))[1], r = P.webSides(x).get(id), z = signs(plan(q)); ok(r?.length === 1 && Math.abs(y) > 5 && Math.sign(r[0].dir[1]) === Math.sign(y), 'rolled, ' + [type, webWeld, rise, back] + ': ' + JSON.stringify(r) + ' ' + y); ok(z.length ? z.length === 1 : words(plan(q)).some((w) => OUT.test(w)), 'its sign or that there is no room');
  }
  { let id; const lie = model((tx) => { const g = tx.addMember({ type: 'column', profile: 'W14x68', start: [0, 0, 0], end: [0, 0, 6000] }); id = tx.addMember({ type: 'beam', profile: 'W16x36', start: [220, 0, 4000], end: [5000, 0, 4000], position: 'middle', rotation: 90 }); const p = tx.addMember({ type: 'plate', profile: 'PL10x200', start: [278, -150, 4000 + 8.75], end: [278, 150, 4000 + 8.75], position: 'middle', rotation: 0, attach: g, weld: 6 }); void p; tx.addHole(id, { face: 'web', x: 80, y: 0, d: 22 }); tx.addHole(p, { face: 'top', x: 150, y: -22, d: 22 }); tx.addBolt({ d: 20, length: 50, grade: 'A325', head: [300, 0, 4013.75], axis: [0, 0, -1] }); }), q = P.webSides(look(lie)).get(id); if (q) { ok(Math.abs(q[0].dir[2]) > 0.9, 'its plate is over the web: ' + JSON.stringify(q)); const s = plan(lie); ok(!signs(s).length && words(s).some((w) => /^Beam ends held from one side with no room here for their sign \(1\)/.test(w)), 'on its side: said, not drawn: ' + words(s).filter((w) => /sign/.test(w))); } else ok(false, 'the plate over a web that lies flat'); }
}
if (process.env.TIMES) console.log(Math.round(process.uptime()));
// ---- 5. the distances: by hand, and none lost ----
const beam = (tx, a, b, o = {}) => tx.addMember({ type: 'beam', profile: 'W16x26', start: a, end: b, position: 'top', ...o }), grids = (m) => { m.state.grids = { x: [0, 6000, 12000].map((at, i) => ({ label: String(i + 1), at })), y: [0, 7000].map((at, i) => ({ label: 'AB'[i], at })) }; return m; };
{
  const has = (s, v) => s.dims.filter((d) => d.view === 'off-grid' && d.value === v).length, off = (s) => s.dims.filter((d) => d.view === 'off-grid').map((d) => d.value).sort((a, b) => a - b), S0 = (fn, o = { paper: 'A1' }) => plan(grids(model(fn, SPOTS)), o);
  const frame = (tx) => { for (const y of [0, 7000]) beam(tx, [0, y, 4000], [12000, y, 4000]); }; eq(off(S0(frame)), [], 'on its lines: nothing');
  eq(off(S0((tx) => { frame(tx); beam(tx, [0, 2100, 4000], [6000, 2100, 4000]); })), [2100, 4900], 'one between two lines'); eq(off(S0((tx) => { frame(tx); beam(tx, [6000, 2100, 4000], [0, 2100, 4000]); })), [2100, 4900], 'from its other end'); eq(off(S0((tx) => { frame(tx); beam(tx, [0, 7800, 4000], [6000, 7800, 4000]); })), [800], 'past the last line');
  eq(off(S0((tx) => tx.addMember({ type: 'column', profile: 'W12x50', start: [1500, 2500, 0], end: [1500, 2500, 5000] }))), [1500, 2500, 4500, 4500], 'a column, both ways');
  eq(off(S0((tx) => { frame(tx); beam(tx, [1000, 0, 4000], [6000, 3000, 4000]); })), [1000, 3000], 'askew: each end that is off a line');
  // one that leans a little is not given one figure: its two ends
  eq(off(S0((tx) => { frame(tx); beam(tx, [0, 2000, 4000], [6000, 2090, 4000]); })), [2000, 2090], 'leans 90 mm: its two ends'); { const m = grids(model((tx) => { frame(tx); beam(tx, [0, 2000, 4000], [6000, 2090, 4000]); }, { sheetGen: 2 })); m.change('g', (tx) => tx.putGrid({ name: 'W', kind: 'rect', at: [90000, 0], turn: 30, cross: 90, x: [{ label: 'z', at: 0 }, { label: 'y', at: 9 }], y: [{ label: 'w', at: 0 }, { label: 'v', at: 9 }] })); eq(off(plan(m, { paper: 'A1' })), [2045, 4955], 'a project with further grids and without the word: as it was'); }
  // rolled lying level: the middle of its line is not where its steel is: its ends
  eq(off(S0((tx) => { frame(tx); beam(tx, [0, 2000, 4000], [6000, 2000, 4000], { curve: { rise: 600, axis: 'weak' } }); })), [2000, 2000], 'rolled: its two ends');
  // too near a line for this scale: said in words with its place, not left out without a word
  { const s = S0((tx) => { frame(tx); beam(tx, [0, 40, 4000], [6000, 40, 4000]); }, { paper: 'A4' }); ok(!has(s, 40) && words(s).some((q) => /^Off the grid lines, with no room here for the distance: \S+ A\+40\/1–2\./.test(q)), '40 mm from line A: ' + words(s).filter((q) => /^Off/.test(q))); }
  { const s = S0((tx) => { frame(tx); for (let i = 1; i < 10; i++) beam(tx, [0, 40 + i, 4000], [6000, 40 + i, 4000], { profile: 'W12x' + [14, 16, 19, 22, 26, 30, 35, 40, 45][i - 1] }); }, { paper: 'A3' }); ok(words(s).some((q) => /; and 3 more\. Use a larger sheet/.test(q)), 'nine of them: how many more: ' + words(s).filter((q) => /^Off/.test(q))); }
  { const m = model(frame, SPOTS); m.state.grids = { x: [{ label: '1', at: 0 }], y: [] }; ok(words(plan(m)).some((q) => /^Distances to the grid are not given/.test(q)), 'lines one way only: said'); }
  // a column off the lines on an elevation
  { const m = grids(model((tx) => { for (const x of [0, 6000, 7700]) tx.addMember({ type: 'column', profile: 'W12x50', start: [x, 0, 0], end: [x, 0, 5000] }); }, SPOTS)), s = set(m, { paper: 'A1' }).find((q) => q.id === 'elevation:y:A'); eq(off(s), [1700, 4300], 'on the elevation too'); }
  // a round and a turned grid: every figure is the distance measured square to the line
  const m = model((tx) => tx.putGrid({ name: 'W', kind: 'rect', at: [20000, 0], turn: 30, cross: 90, x: [0, 6000].map((at, i) => ({ label: '1' + i, at })), y: [0, 8000].map((at, i) => ({ label: 'PQ'[i], at })) }), SPOTS), W = G.gridsOf(m.state)[1], at = (a, b) => [...G.gridPoint(W, a, b), 4000]; m.change('b', (tx) => beam(tx, at(0, 1730), at(6000, 1730))); const d = Math.abs(dot(sub(at(3000, 1730), at(0, 0)), [-Math.sin(30 * RAD), Math.cos(30 * RAD), 0])); eq([off(plan(m, { paper: 'A1' })), Math.round(d)], [[1730, 6270], 1730], 'on a turned grid');
}
if (process.env.TIMES) console.log(Math.round(process.uptime()));
// ---- 6. every model there is: measured, nothing over a word, the levels as they are, and without the words the same sheet ----
{
  const models = await sheetModels(load); let drawn = 0, out = 0; const box = (q) => { const w = textWidth(q.s, q.h, q.bold), x0 = q.align === 'center' ? q.x - w / 2 : q.align === 'right' ? q.x - w : q.x; return [x0, q.y, x0 + w, q.y + q.h * 0.72]; };
  for (const [name, m] of Object.entries(models)) {
    const x = look(m), sides = P.webSides(x);
    for (const [id, l] of sides) for (const q of l) { const p = x.built.byId.get(id), c = m.state.connections.find((k) => (k.beam === id || k.a === id || k.b === id) && x.built.parts.some((r) => r.conn === k.id)), f = p.curve ? rolledPoint : null; if (f || !c || c.type === 'splice' || !c.beam) continue; const a = q.end === 'start' ? p.start : p.end, b = q.end === 'start' ? p.end : p.start, own = m.state.connections.find((k) => k.beam === id && k.end === q.end); if (!own) continue; const n = [-(b[1] - a[1]), b[0] - a[0], 0]; eq(Math.sign(dot(n, q.dir)), measured(x, id, own.id, a, b), name + ' ' + id + ' ' + q.end + ': the side measured'); }
    for (const paper of name !== 'joint frame' && sides.size ? ['A4', 'A3'] : ['A3']) {
      put(m, { sheetGen: 2, says: ['tos'] }); const a = set(m, { paper }), only = a.filter((s) => s.kind === 'plan'); put(m, { sheetGen: 2, says: ['tos', 'side'] }); const b = set(m, { paper }).filter((s) => s.kind === 'plan');
      for (const [i, s] of b.entries()) { const was = only[i]; eq(crowd(s), crowd(was), name + ' ' + paper + ' ' + s.id + ': no more words over words'); const lv = (z) => z.items.filter((q) => q.k === 'text' && q.mk).map((q) => [q.s, q.x, q.y].join()); eq(lv(s), lv(was), name + ' ' + paper + ' ' + s.id + ': the marks and levels are where they were');
        const v = s.items.filter((q) => q.k === 'path' && q.w === 0.5 && !q.dash && q.pts.length === 2 && !was.items.some((r) => r.k === 'path' && JSON.stringify(r.pts) === JSON.stringify(q.pts))), T = s.items.filter((q) => q.k === 'text' && !q.rot).map(box); drawn += v.length; for (const q of v) { const xs = q.pts.map((r) => r[0]), ys = q.pts.map((r) => r[1]); ok(!T.some((t) => Math.min(...xs) < t[2] && Math.max(...xs) > t[0] && Math.min(...ys) < t[3] && Math.max(...ys) > t[1]), name + ' ' + paper + ' ' + s.id + ': a sign on a word'); }
        const n = words(s).map((q) => OUT.exec(q)).filter(Boolean); if (n[0]) out += +n[0][1]; }
      put(m, { sheetGen: 2, says: ['tos', 'spots'] }); for (const s of set(m, { paper }).filter((q) => ['plan', 'elevation'].includes(q.kind))) { ok(crowd(s) <= crowd(a.find((q) => q.id === s.id)), name + ' ' + paper + ' ' + s.id + ': the distances do not fill it: ' + crowd(s) + ' from ' + crowd(a.find((q) => q.id === s.id))); }
      if (name === 'joint frame') continue; put(m, { sheetGen: 2, says: ['tos'] }); eq(set(m, { paper }).map((s) => s.id + s.hash), a.map((s) => s.id + s.hash), name + ' ' + paper + ': unticked, as it was');
    }
    put(m, { sheetGen: null, says: null });
  }
  console.log('  signs in the models: ' + drawn + ' lines, ' + out + ' without room');
}
if (process.env.TIMES) console.log(Math.round(process.uptime()));
// ---- 7. issued sheets, clouds, approval, the languages, a crowded plan ----
{
  const made = () => model((tx) => { const g = tx.addMember({ type: 'beam', profile: 'W24x76', start: [0, -3000, 4000], end: [0, 6000, 4000], position: 'top' }); for (const y of [0, 3000]) tx.addConnection({ type: 'sheartab', beam: tx.addMember({ type: 'beam', profile: 'W16x36', start: [0, y, 4000], end: [4000, y, 4000], position: 'top' }), end: 'start', column: g, params: {} }); }, { sheetGen: 2 }), m = made();
  const issue = (d) => { const l = set(m); m.change('i', (tx) => tx.addIssues(planIssue(l, m.state.issues || [], l.map((s) => s.id), { date: d, note: 'x' }))); }; issue('2026-12-25'); ok(![...sheetStatus(set(m), m.state.issues).values()].some((q) => q.changed), 'issued: as it was'); put(m, { says: ['side'] }); const keys = () => plan(m).clouds.map((c) => c.key); eq(keys().filter((k) => /note:side$/.test(k)).length, 1, 'ticked: a cloud at what the sign means: ' + keys()); issue('2026-12-26');
  const c = m.state.connections[1]; m.change('f', (tx) => tx.updateConnection(c.id, { flip: 1 })); eq(keys().filter((k) => /side_/.test(k)).length, 1, 'the plate went to the other side: a cloud at its sign: ' + keys()); m.undo(); eq(keys().filter((k) => /side_/.test(k)).length, 0, 'and back');
  ok(!set(m, { approval: true }).filter((s) => s.kind === 'approval').some((s) => signs({ ...s, views: s.views.map((v) => ({ ...v, id: 'plan' })) }).length || words(s).some((q) => /Short line/.test(q))), 'not on the sheets for approval');
  const tight = model((tx) => { const g = tx.addMember({ type: 'beam', profile: 'W24x76', start: [0, -3000, 4000], end: [0, 60000, 4000], position: 'top' }); for (let i = 0; i < 60; i++) tx.addConnection({ type: 'sheartab', beam: tx.addMember({ type: 'beam', profile: 'W12x26', start: [0, i * 260, 4000], end: [2500, i * 260, 4000], position: 'top' }), end: 'start', column: g, params: {} }); }, { sheetGen: 2, says: ['tos', 'side'] });
  for (const l of ['en', 'es-MX', 'es-ES']) { speak(l); for (const paper of ['A4', 'letter', 'A3', 'A1']) { const s = plan(tight, { paper }), n = signs(s).length, said = words(s).map((q) => OUT.exec(q)).filter(Boolean).map((q) => +q[1])[0] || 0; eq(n + said, 60, l + ' ' + paper + ': drawn and said are all of them (' + n + ')'); for (const q of s.items) if (q.k === 'text' && !q.rot) { const b = box2(q); ok(b[0] > 9.9 && b[2] < s.w - 9.9 && b[1] > 9.9 && b[3] < s.h - 9.9, l + ' ' + paper + ': in the frame: ' + q.s.slice(0, 50)); } } } speak('en');
  function box2(q) { const w = textWidth(q.s, q.h, q.bold), x0 = q.align === 'center' ? q.x - w / 2 : q.align === 'right' ? q.x - w : q.x; return [x0, q.y, x0 + w, q.y + q.h]; }
}
// ---- 8. every word ticked, on small sheets: the notes over the drawing are over no other words ----
{
  const models = await sheetModels(load);
  for (const l of ['en', 'es-MX', 'es-ES']) { speak(l); for (const name of ['shed', 'girders, sheartab', 'sample']) for (const paper of ['A4', 'letter', 'A3']) {
    const m = put(models[name], { sheetGen: 2, says: ['dir', 'end', 'face', 'tos', 'spots', 'side'] }); for (const s of set(m, { paper }).filter((q) => ['plan', 'elevation'].includes(q.kind))) {
      const T = s.items.filter((q) => q.k === 'text' && !q.rot && q.h === 2 && q.s.length > 45 || q.k === 'text' && q.bold && q.h === 3.5).map((q) => { const w = textWidth(q.s, q.h, q.bold), x0 = q.align === 'right' ? q.x - w : q.x; return [x0, q.y, x0 + w, q.y + q.h, q.s]; });
      for (const [i, a] of T.entries()) { ok(a[0] > 9.8 && a[2] < s.w - 9.8 && a[3] < s.h - 9.8, name + ' ' + paper + ': in the frame: ' + a[4]); for (const b of T.slice(i + 1)) ok(a[0] >= b[2] || a[2] <= b[0] || a[1] >= b[3] || a[3] <= b[1], l + ' ' + name + ' ' + paper + ' ' + s.id + ': over each other: ' + a[4].slice(0, 40) + ' | ' + b[4].slice(0, 40)); }
    } } } speak('en');
}
console.log((fail ? 'FAILED ' : 'ok ') + pass + ' passed, ' + fail + ' failed'); process.exit(fail ? 1 : 0);
