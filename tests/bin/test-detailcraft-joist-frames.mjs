#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-joist-frames.mjs: beams over the columns of a building with joists on them (gen-portal-joist.js, gen-portal-cross.js): both ways round, bought and of the shop, are sound and free
 * of clashes, a file gives the same back, a bought joist is one piece in the lists, and what cannot be made or is not checked is said.   node tests/bin/test-detailcraft-joist-frames.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), APP = path.join(ROOT, 'public_html/assets/apps/detailcraft/dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
const I = await load('i18n.js'); I.init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) }); const tr = I.t;
const { Model, starterState, VERSION_JOISTS } = await load('model.js'), { build } = await load('build.js'), { putGen, dropGen, genLosses } = await load('gen-make.js'), { buildGen, cleanRec } = await load('gen-kinds.js'), { buildOpts } = await load('gen-opts.js'), { clashCheck } = await load('clash.js'), { getProfile } = await load('profiles.js'), { checkPortal } = await load('portal-check.js'), { readJoist, joistLines, cleanJoist } = await load('joist-shape.js'), { markParts } = await load('marks.js'), { piecesFromMarks } = await load('nest.js'), { constructability } = await load('constructability.js');
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL ' + m); } }, near = (a, b, e, m) => ok(Math.abs(a - b) <= e, `${m}: ${a}, not ${b}`);
const base = { kind: 'portal', build: 'joist', roof: 'gable', spans: '12000', bays: '2x6000', girt: '8CS2.5x070', girts: '1500 2x1500' }, put = (m, rec, more = {}) => m.change('p', (tx) => putGen(tx, { rec: { ...base, ...rec }, tr, ...more })), J = (m) => JSON.stringify({ ...m.state, seq: 0 });
/** The same text, with numbers no farther apart than the rounding of a weld's place. */
const same = (a, b) => { const N = /-?\d+\.\d+/g, x = a.match(N) || [], y = b.match(N) || []; return a.replace(N, '#') === b.replace(N, '#') && x.every((v, i) => Math.abs(v - y[i]) <= 0.002); };
const said = (rec) => { const r = cleanRec({ ...base, ...rec }); return buildGen(r, buildOpts(starterState(), r, (n) => getProfile(n, []))); }, codes = (rec) => said(rec).problems.map((q) => q.code), refused = (rec, code) => ok(said(rec).problems.some((q) => q.hard && q.code === code), code + ' is told: ' + codes(rec)), tells = (rec, code, yes = true) => ok(codes(rec).includes(code) === yes, code + (yes ? ' is told: ' : ' is not told: ') + codes(rec)), keyed = (r, k) => r.members.filter((q) => k.test(q.key || ''));
const LH = { jname: '28LH08', raf: 'W18x97', jtop: 'L3x3x1/4', jbot: 'L3x3x1/4' }, X = { jrun: 'across', spans: '2x9000' };

const CASES = { plain: {}, 'three spans': { spans: '3x9000' }, 'made in the shop': { jby: 'shop', bays: '6000' }, 'one slope, out past the wall': { roof: 'mono', spans: '2x9000', can: 1200 }, 'the ridge over a column, end walls, struts': { spans: '2x9000', ends: 'both', strut: 'W8x18', wb: '1' }, 'long span joists, moment frame': { ...LH, jfix: 'weld', can: 1500, wm: '2', ends: 'front' }, 'steep, over the ends': { slope: 30, over: 600 }, 'no plates, no bridging': { jstab: false, jbr: 0 },
  'across': { ...X, wb: '1' }, 'across, made in the shop, sloping, all around': { ...X, slope: 25, jby: 'shop', can: 1200, over: 600 }, 'across, one slope, spliced': { ...X, ...LH, roof: 'mono', spans: '2x9000', slope: 5, bays: '3x6000', wm: '1' }, 'across, welded, turned': { ...X, jfix: 'weld', angle: 30, origin: [1000, 2000, 500] } };
for (const [name, rec] of Object.entries(CASES)) {
  const m = new Model(starterState()); let r; try { r = put(m, rec); } catch (e) { ok(false, name + ': ' + e.message); continue; }
  const b = build(m.state), cl = clashCheck(m.state, b).clashes; ok(!b.problems.length, name + ': sound: ' + b.problems.map((q) => q.text).slice(0, 2)); ok(b.parts.every((p) => p.profile.loops.length && p.profile.mass > 0), name + ': every part has a shape to draw and to compare'); ok(!cl.length, name + ': no clash: ' + JSON.stringify(cl[0] || '').slice(0, 160));
  const s = J(m), q = put(m, m.gen(r.id).rec, { id: r.id, keep: true }); ok(!q.added && !q.removed && same(J(m), s) && !genLosses(m.state, m.gen(r.id)).changed.length, name + ': made again it is the same');
  const text = m.toJSON(), back = new Model(starterState()); back.load(text); ok(JSON.parse(text).version >= VERSION_JOISTS && JSON.stringify(back.state.gens[0].rec) === JSON.stringify(m.state.gens[0].rec) && JSON.stringify(back.state.members) === JSON.stringify(m.state.members), name + ': opened with nothing lost');
  ok(said(rec).problems.every((p) => tr('gen.prob.' + p.code) !== 'gen.prob.' + p.code), name + ': all is said in words');
  m.change('d', (tx) => dropGen(tx, r.id)); ok(!m.state.members.length, name + ': taken away');
}
{ // along the building: where the steel is
  const r = said({ can: 1000 }), raf = getProfile('W12x26', []), beams = keyed(r, /^f1\.R\d$/), js = keyed(r, /^J1\.\d+\.1$/), c = keyed(r, /^f1\.C1$/)[0], rows = r.stats.layout.rows.filter((q) => q.q === 0); void raf;
  ok(beams.length === 2 && Math.min(beams[0].start[0], beams[0].end[0]) < c.start[0] - 1000, 'the beam goes on past the wall'); ok(js.length === rows.length && js.every((q) => Math.abs(q.start[2] - q.end[2]) < 1e-6), 'a level joist on each place');
  ok(rows.some((q) => Math.abs(q.x - c.start[0]) < 1), 'one of them over the column'); ok(rows.slice(1).every((q, i) => Math.abs(q.s - rows[i].s) <= 1500.01), 'no farther apart than asked');
  ok(r.stats.joists === r.stats.layout.rows.length * 2 && r.stats.clear < 6000, 'they are counted'); ok(r.members.every((q) => !q.joist || q.joist.name === '18K4'), 'each has its name');
}
{ // across it
  const r = said({ ...X, slope: 10 }), beams = keyed(r, /^N\d\.\d$/), js = keyed(r, /^J1\.\d+$/); ok(beams.length === 6 || beams.length === 3, 'a beam over each line of columns: ' + beams.length); ok(beams.every((q) => q.start[2] === q.end[2] && q.start[0] === q.end[0]), 'level, along the building');
  ok(js.length === 9 && js.every((q) => Math.abs((q.end[2] - q.start[2]) / (q.end[0] - q.start[0]) - 0.1) < 1e-3), 'the joists have the slope of the roof'); ok([0, 6000, 12000].every((y) => r.stats.layout.joists.includes(y)), 'one at each frame');
  const cuts = said({ ...X, bays: '4x6000' }).conns?.filter((q) => q.type === 'splice') || []; ok(!cuts.length || cuts.length % 3 === 0, 'all lines are spliced alike');
  for (const rec of [X, { ...X, slope: 20 }]) { const m = new Model(starterState()); put(m, { ...rec, bays: '6000' }); const l = constructability(m.state, build(m.state)).filter((q) => /access/.test(q.code)); ok(!l.length, 'there is room for the wrench and the torch: ' + JSON.stringify(l[0] || '').slice(0, 200)); }
}
{ // a bought joist in the lists
  const m = new Model(starterState()); put(m, { bays: '6000', jkg: 11 }); const b = build(m.state), marks = markParts(b), js = m.state.members.filter((q) => q.joist), rows = marks.parts.filter((q) => q.bought && q.type !== 'plate'), n = rows.reduce((a, q) => a + q.count, 0);
  ok(js.length && n === js.length, 'one piece each: ' + n + ' of ' + js.length); ok(!marks.parts.some((q) => /^ROD/.test(q.profile)), 'their bars are not listed'); const len = Math.hypot(...[0, 1, 2].map((i) => js[0].end[i] - js[0].start[i])) / 1000; near(rows[0].unitWeight, 11 * len, 0.6, 'the weight is the supplier\'s');
  const cut = piecesFromMarks(marks, b); ok(cut.length && !cut.some((q) => /^2L/.test(q.profile || q.name || '')), 'none is cut from a bar'); const seats = b.parts.filter((p) => /\.seat\d/.test(p.id)); ok(seats.length && seats.every((p) => p.bought && p.within), 'their seats come with them'); ok(!b.welds.some((w) => w.between?.some((id) => /\.seat\d/.test(String(id))) && !w.field), 'and no shop weld of theirs is ours');
}
{ // what is said
  tells({}, 'joist-weak'); tells({}, 'joist-bought-kg'); tells({ jkg: 10 }, 'joist-bought'); tells({ jby: 'shop' }, 'joist-bought-kg', false); tells({ jstab: false }, 'joist-no-stab'); tells({ jbr: 0 }, 'joist-no-bridge'); tells({ bays: '12500', jfix: 'weld' }, 'joist-far'); tells({ bays: '19000', jname: '40LH12' }, 'joist-tandem'); tells({ spans: '2x9000' }, 'joist-stab-ridge'); tells({ raf: 'W12x14' }, 'joist-bearing');
  tells(X, 'joist-side'); tells({ ...X, ends: 'both' }, 'joist-ends'); tells({ ...X, rb: '1' }, 'joist-no-rafter'); tells({ ...X, can: 900 }, 'joist-ext'); tells({ ...X, slope: 25 }, 'joist-seat-deep'); tells({}, 'joist-side', false);
  refused({ jname: 'nothing' }, 'joist-name'); refused({ jtop: 'W8x31' }, 'joist-angle'); refused({ jtop: 'L3x3x1/4' }, 'joist-seat'); refused({ jby: 'shop', jd: 200, jtop: 'L2-1/2x2-1/2x1/4', jbot: 'L2-1/2x2-1/2x1/4', jseat: 80 }, 'joist-shallow'); refused({ roof: 'duo', spans: '2x12000' }, 'joist-duo'); refused({ girts: '1500 4x1100' }, 'joist-girt'); refused({ jbs: 'W8x31' }, 'joist-bridge');
  refused({ jrun: 'across' }, 'joist-ridge'); refused({ ...X, roof: 'duo' }, 'joist-ridge'); refused({ ...X, slope: 45 }, 'joist-steep'); refused({ ...X, spans: '2x1600' }, 'joist-short-across'); refused({ col: 'HSS8x8x3/8' }, 'portal-i');
}
{ // the shape
  ok(readJoist(' 18k4 ')?.d === 457.2 && readJoist('24LH06').seat === 127 && readJoist('60DLH18').seat === 191 && readJoist('52DLH12').seat === 127 && readJoist('32LH250/125').seat === 127 && readJoist('52DLH12').series === 'LH' && !readJoist('W8x31') && !readJoist('4K1'), 'its name is read');
  const L = joistLines({ d: 450, w: 19, p: 600, s0: 100, s1: 5900 }, { depth: 50 }, { depth: 50 }); ok(L.webs.length === 2 * L.bots.length && L.tops[0] === 100 && L.tops[L.tops.length - 1] === 5900, 'its bars go from end to end');
  const good = { name: '18K4', bot: 'L2x2x3/16', d: 457, w: 19, p: 600, s0: 100, s1: 5900, b0: 300, b1: 5700 }; ok(cleanJoist(good, 6000) && !cleanJoist({ ...good, s1: 7000 }, 6000) && !cleanJoist({ ...good, d: 'x' }) && !cleanJoist(null), 'a file is read with care');
}
ok(checkPortal(cleanRec({ ...base, check: {} }), {}, { profileOf: (n) => getProfile(n, []) }).why === 'joist', 'strength is not looked at, and it says so');
{ const r = cleanRec({ ...base, build: 'rolled' }); ok(!('jby' in r) && !('jrun' in r), 'other frames say nothing of joists'); }
console.log(`joist-frames: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
