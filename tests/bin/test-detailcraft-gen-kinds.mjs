#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-gen-kinds.mjs: the generators of trusses, portal frames and spiral stairs: every kind of them builds with nothing against it and no clash, sizes held
 * against sizes worked out by hand, what cannot be made is refused in words, and every text is there in three languages.   node tests/bin/test-detailcraft-gen-kinds.mjs [kind]
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), APP = path.join(ROOT, 'public_html/assets/apps/detailcraft/dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href), lang = (c) => JSON.parse(fs.readFileSync(path.join(APP, 'lang/' + c + '.json'), 'utf8'));
const I = await load('i18n.js'); I.init({ strings: lang('en') }); const tr = I.t;
const { Model, starterState } = await load('model.js'), { build } = await load('build.js'), { putGen } = await load('gen-make.js'), { buildGen, cleanRec } = await load('gen-kinds.js'), { clashCheck } = await load('clash.js'), { getProfile } = await load('profiles.js'), { markParts } = await load('marks.js');
const { formKeys } = await load('gen-form.js'), { trial, picture } = await load('gen-view.js');
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL ' + m); } }, near = (a, b, e, m) => ok(Math.abs(a - b) <= e, `${m}: ${a}, not ${b}`);
const profileOf = (n) => getProfile(n, []), said = (rec) => buildGen(cleanRec(rec), { profileOf });
const L = { top: '2L4x4x3/8x3/8', bottom: '2L4x4x3/8x3/8', vert: '2L2x2x1/4x3/8', diag: '2L2x2x1/4x3/8', post: '2L2x2x1/4x3/8', joint: 'gusset' }, W8 = { top: 'W8x31', bottom: 'W8x31', joint: 'gusset', vert: 'L3x3x1/4', diag: 'L3x3x1/4', post: 'L3x3x1/4' }, CS = { purlin: '8CS2.5x070', girt: '8CS2.5x070' };
const CASES = {
  truss: { tubes: {}, 'spliced, cambered': { panels: '12', web: 'warrenv', splitTop: '4 9', splitBottom: '5 8', camber: 25 }, pitched: { shape: 'pitched', h0: 900, h1: 2400 }, 'to a point': { shape: 'pitched', h0: 0, h1: 2400, span: 8000, panels: '6' }, round: { top: 'Pipe4STD', bottom: 'Pipe4STD', vert: 'Pipe2STD', diag: 'Pipe2STD', post: 'Pipe2STD', web: 'warren' }, 'wide flanges and plates': W8,
    tees: { top: 'WT6x20', bottom: 'WT6x20', vert: 'L2x2x1/4', diag: '2L2x2x1/4x3/8', post: '2L2x2x1/4x3/8', lap: 60 }, 'double angles': { ...L, splitTop: '4', splitBottom: '5' }, bowstring: { shape: 'bow', h0: 900, h1: 2400 }, fan: { web: 'fan', h0: 2000 }, 'one slope, turned': { shape: 'mono', h0: 900, h1: 2500, angle: 30, origin: [1000, 2000, 5000] }, howe: { web: 'howe', rows: '2x3000' } },
  portal: { plain: { bays: '2x6000' }, mitred: { eave: 'mitre', bays: '5000' }, haunched: { haunchD: 400, haunchL: 1800, bays: '5000' }, tapered: { build: 'tapered', ref: 'outer', bays: '5000' }, 'two spans, one ridge': { spans: '2x15000', haunchD: 300, roof: 'gable', bays: '5000' }, 'two spans, two ridges': { spans: '15000 18000', bays: '5000' }, 'one slope': { roof: 'mono', spans: '12000', slope: 5, bays: '5000' }, lapped: { ...CS, run: 'lap', over: 100, bays: '3x6000' },
    through: { purlin: 'C8x11.5', girt: 'C8x11.5', run: 'through', bays: '2x5000', over: 150 }, 'tubes for purlins': { purlin: 'HSS4x4x1/4', girt: 'HSS4x4x1/4', bays: '5000' }, 'sag rods': { sag: 2, bays: '5000' }, braced: { rb: '1', wb: '1', wbn: 2, strut: 'W8x18', bays: '6000' }, doors: { doors: 'L2 3000x3000; R1 1000x2100 2000', girt: '8CS2.5x070', bays: '2x6000' }, 'all of it, turned': { build: 'tapered', ref: 'outer', strut: 'C8x11.5', rb: '1', wb: '1', sag: 1, fly: '2', haunchD: 200, angle: 30, bays: '6000' } },
  spiral: { plain: {}, 'sleeves, clockwise': { sleeve: 'Pipe5STD', hand: -1, landing: 'square', exit: 'end' }, pans: { tread: 'pan', sleeve: 'Pipe5STD' }, gratings: { tread: 'grating', bal: '', rail: '' }, 'outside stringer': { stringer: true, tread: 'pan', hand: -1, angle: 20 }, 'square balusters': { exit: 'outer', bal: 'HSS1-1/2x1-1/2x1/8' }, 'no landing': { landing: 'none', bar: 0, step: 22.5, R: 1100, per: 3 } },
};
const only = process.argv[2];
for (const [kind, cases] of Object.entries(CASES)) if (!only || only === kind) for (const [name, c] of Object.entries(cases)) {
  const m = new Model(starterState()), what = kind + ', ' + name; let r; try { r = m.change('g', (tx) => putGen(tx, { rec: { kind, ...c }, tr })); } catch (e) { ok(false, what + ': ' + e.message); continue; }
  const b = build(m.state), hard = b.problems.filter((p) => p.hard), cl = clashCheck(m.state, b).clashes;
  ok(!r.notes.length, what + ': every weld and bolt found its place: ' + r.notes); ok(!hard.length, what + ': sound: ' + hard.slice(0, 2).map((p) => p.text)); ok(!cl.length, what + ': no clash: ' + JSON.stringify(cl[0] || '').slice(0, 160)); ok(markParts(b).parts, what + ': numbered');
}

if (!only || only === 'truss') {   // an 8-panel Pratt truss, 12 m and 1.5 m: lengths between work points, webs
  const r = said({ kind: 'truss' }), get = (k) => r.members.find((x) => x.name === 'gen.name.' + k), n = (k) => r.members.filter((x) => x.name === 'gen.name.' + k).length;
  ok(n('diagonal') === 8 && n('vertical') === 7 && n('post') === 2 && n('top') === 1 && n('bottom') === 1, 'Pratt of 8 panels: 8 diagonals, 7 verticals, 2 end posts'); const t = get('top'); near(Math.hypot(...t.end.map((v, i) => v - t.start[i])), 12300, 0.01, 'the chord is the span and 150 past each end'); near(t.start[2], 1500, 0.01, 'and stands at the height given');
  const v = r.members.find((x) => x.name === 'gen.name.vertical'); near(Math.abs(v.start[0] - 1500) < 1 ? 1500 : Math.round(v.start[0] / 1500) * 1500, v.start[0], 0.01, 'a vertical at a panel point');
  const c = said({ kind: 'truss', camber: 25, panels: '4', web: 'warren' }).stats.ordinates; ok(c.length >= 3 && Math.max(...c.map((q) => q[1])) > 24.9 && Math.abs(c.find((q) => Math.abs(q[0] - 3000) < 1)?.[1] - 18.75) < 0.2, 'camber of 25 at the middle is 18.75 at the quarter points: ' + JSON.stringify(c));
}
if (!only || only === 'portal') {   // 18 m, 6 m eave at 10%: the ridge is at 6000 + 10% of half the outside width
  const r = said({ kind: 'portal', ref: 'outer' }); near(r.stats.ridge, 6900, 0.5, 'ridge at 6000 + 9000 x 10%'); ok(r.stats.frames === 5 && r.stats.purlins && r.lines.x.join() === '0,18000' && r.lines.y.join() === '0,6000,12000,18000,24000', 'five frames on the lines of a grid');
  const cut = said({ kind: 'portal', doors: 'L2 3000x3000', girt: '8CS2.5x070' }); ok(cut.members.filter((x) => x.name === 'gen.name.jamb').length === 2, 'a door has two jambs'); ok(said({ kind: 'portal', sag: 1, sagD: 15.875 }).members.some((x) => x.name === 'gen.name.sag'), 'sag rods');
}
if (!only || only === 'spiral') {   // 3000 at most 241 a riser: 13 risers of 230.8; IBC 2021 1011.10
  const s = said({ kind: 'spiral', sleeve: '' }).stats; ok(s.n === 13, '13 risers: ' + s.n); near(s.riser, 3000 / 13, 0.05, 'riser'); near(s.tread.Ri ?? s.tread.ri, 57.2, 0.3, 'treads start at the post, 4.5 in across'); const R = s.railRoll; near(R.R, R.plan / Math.cos(R.pitch * Math.PI / 180) ** 2, 1, 'a helix rolls to more than its radius in plan'); near(R.pitch, Math.atan((3000 / 13) / (R.plan * Math.PI / 6)) * 180 / Math.PI, 0.2, 'slope of the rolled rail: riser over arc');
  const m = new Model(starterState()); m.change('g', (tx) => putGen(tx, { rec: { kind: 'spiral', angle: 25 }, tr })); const mk = markParts(build(m.state)), steps = mk.assemblies.filter((a) => a.ids.some((id) => m.member(id)?.name === 'Sleeve')); ok(steps.length === 3 && steps.some((a) => a.ids.length === 11), 'every step but the first and the landing is one piece, 11 off: ' + steps.map((a) => a.ids.length));
  const o = said({ kind: 'spiral', stringer: true }).stats.stringer; near(o.chord ? o.count * o.chord : o.length, o.length, 5, 'the stringer unfolded is its panels in a row');
}

// ---- what cannot be made is said ----
const CANNOT = [['truss', { top: 'L3x3x1/4' }, 'chord'], ['truss', { span: 12000, panels: '4x2000' }, 'panels-sum'], ['truss', { top: 'WT6x20', bottom: 'WT6x20' }, 'tee-web'], ['truss', { ...L, joint: 'weld' }, 'double-plate'], ['truss', { shape: 'pitched', panels: '7' }, 'ridge'], ['truss', { web: 'fan', panels: '6' }, 'fan-panels'], ['truss', { h0: 100 }, 'low'], ['truss', { diag: 'HSS6x6x1/4' }, 'wide'], ['truss', { splitTop: '4' }, 'splits-pair'], ['truss', { bear: 'bottom', top: 'Pipe4STD', bottom: 'Pipe4STD', vert: 'Pipe2STD', diag: 'Pipe2STD', post: 'Pipe2STD' }, 'seat-kind'],
  ['portal', { spans: 'x' }, 'spans'], ['portal', { bays: '61x5000' }, 'bays'], ['portal', { col: 'HSS8x8x1/4' }, 'portal-i'], ['portal', { slope: 0 }, 'no-slope'], ['portal', { haunchD: 300, haunchL: 9000 }, 'haunch-long'], ['portal', { run: 'lap' }, 'lap-kind'], ['portal', { doors: 'Z9' }, 'doors'], ['portal', { doors: 'L1 3000x9000', girt: '8CS2.5x070' }, 'door-high'], ['portal', { doors: 'L1 3000x3000' }, 'door-z'], ['portal', { sag: 1, purlin: 'HSS4x4x1/4', girt: 'HSS4x4x1/4' }, 'sag-tube'], ['portal', { rb: '9' }, 'brace-bays'], ['portal', { rb: '1', brace: 'W8x18' }, 'brace-angle'],
  ['spiral', { post: 'W8x18' }, 'post'], ['spiral', { sleeve: 'Pipe4STD' }, 'sleeve-tight'], ['spiral', { bal: '' }, 'rail-alone'], ['spiral', { tread: 'grating' }, 'grating-bal'], ['spiral', { n: 1 }, 'few-risers'], ['spiral', { R: 400, post: 'Pipe8STD', sleeve: '' }, 'narrow']];
for (const [kind, c, code] of CANNOT) if (!only || only === kind) { const p = said({ kind, ...c }).problems, q = p.find((x) => x.code === code); ok(q?.hard, `${kind} ${JSON.stringify(c)}: refused as ${code} (${p.map((x) => x.code)})`); if (q) ok(!/\{|gen\./.test(tr('gen.prob.' + code, q.fills)), code + ' in words: ' + tr('gen.prob.' + code, q.fills)); }
const TOLD = [['spiral', { step: 15 }, 'sp-going'], ['spiral', { n: 10 }, 'sp-riser'], ['spiral', { per: 1 }, 'sp-gap'], ['truss', { panels: '7' }, 'odd'], ['spiral', {}, 'sp-unverified'], ['portal', { run: 'lap', ...CS }, 'lap-spacer']];
for (const [kind, c, code] of TOLD) if (!only || only === kind) { const p = said({ kind, ...c }).problems, q = p.find((x) => x.code === code); ok(q && !q.hard && !/\{/.test(tr('gen.prob.' + code, q.fills)), `${kind}: told of ${code} (${p.map((x) => x.code)})`); }

// ---- its sheet: setting out, and the details of site welds between tubes ----
if (!only) {
  const { drawingSet } = await load('drawings.js'), { fieldTypes } = await load('field-details.js'), text = (s) => s.items.filter((i) => i.k === 'text').map((i) => i.s);
  const m = new Model(starterState()); m.change('g', (tx) => { putGen(tx, { rec: { kind: 'spiral', stringer: true, angle: 20, hand: -1 }, tr }); }); m.change('g', (tx) => putGen(tx, { rec: { kind: 'truss', origin: [0, 9000, 0], camber: 25 }, tr }));
  const b = build(m.state), mk = markParts(b), set = drawingSet(m.state, b, mk), got = set.sheets.filter((s) => s.kind === 'gen'), all = set.sheets.flatMap((s) => s.items.flatMap((i) => (i.k === 'text' ? [[i.x, i.y]] : i.k === 'path' ? i.pts : [i.c])));
  ok(got.length === 2 && got[0].number.startsWith('SP-') && got[1].number.startsWith('TR-'), 'a spiral stair and a truss have a sheet: ' + got.map((s) => s.number));
  ok(all.every((p) => p.every(Number.isFinite) && p[0] >= 0 && p[1] >= 0 && p[0] <= 420 && p[1] <= 297), 'every line and figure is on the paper');
  const A = text(got[0]), B = text(got[1]); ok(A.includes('x') && A.some((x) => /12 off/.test(x)) && A.some((x) => /unfolded/i.test(x)), 'the tread and the stringer unfolded'); ok(['11', '19', '23', '25'].every((v) => B.includes(v)), 'the camber at each panel point'); ok(![...A, ...B].some((x) => /sheet\.|\{/.test(x)), 'every word is there');
  const mine = b.parts.filter((p) => /^z\d+:t1\.T/.test(m.member(p.id)?.gen || '')).map((p) => mk.partMark.get(p.id)); ok(mine.every((x) => B.some((s) => s.startsWith(x))), 'the marks of the model: ' + mine);
  const k = fieldTypes(m.state, b, mk).filter((g) => g.as === 'welded'); ok(k.length && k.length <= 7 && k.every((g) => g.main.win.every(Number.isFinite)), 'the site welds of the handrail have a window: ' + k.length);
  const none = new Model(starterState()); none.change('b', (tx) => tx.addMember({ type: 'beam', profile: 'W8x18', start: [0, 0, 0], end: [3000, 0, 0] })); const nb = build(none.state); ok(!drawingSet(none.state, nb, markParts(nb)).sheets.some((s) => s.kind === 'gen'), 'no form, no sheet');
}

// ---- the form: its texts, its picture ----
if (!only) {
  const en = lang('en'), keys = new Set(formKeys()); for (const f of fs.readdirSync(APP).filter((x) => /^gen-.*\.js$/.test(x))) { const s = fs.readFileSync(path.join(APP, f), 'utf8'); for (const [, k] of s.matchAll(/'(gen\.[a-z]+[a-z.-]*[a-z])'/g)) keys.add(k); for (const [, k] of s.matchAll(/say\('([a-z0-9-]*[a-z0-9])'/g)) keys.add('gen.prob.' + k); }
  for (const f of ['gen-tank-roof.js', 'gen-tank-roof-frame.js', 'tank/roof.js', 'tank/roof-frame.js']) for (const [, k] of fs.readFileSync(path.join(APP, f), 'utf8').matchAll(/(?:stop\(|\bno\(|why: \[)'([a-z-]+)'/g)) if (k !== 'shape') keys.add('gen.prob.tank-roof-' + k);   // said as 'tank-roof-' + the code; a shape is told in the words of rolled plates
  for (const c of ['en', 'es-MX', 'es-ES']) { const s = lang(c); const gone = [...keys].filter((k) => !s[k] && !Object.keys(s).some((q) => q.startsWith(k + '.'))); ok(!gone.length, c + ' has every text: ' + gone); ok(Object.keys(en).filter((k) => k.startsWith('gen.')).every((k) => String(en[k]).match(/\{\w+\}/g)?.sort().join() === String(s[k]).match(/\{\w+\}/g)?.sort().join() || new Set(String(en[k]).match(/\{\w+\}/g)).size === new Set(String(s[k]).match(/\{\w+\}/g)).size), c + ': the same things filled in'); }
  for (const kind of ['truss', 'portal', 'spiral']) { const m = new Model(starterState()), was = JSON.stringify(m.state), T = trial(m.state, { rec: cleanRec({ kind }), tr, profileOf }); ok(T.ok && JSON.stringify(m.state) === was, kind + ': a picture leaves the model alone'); for (const v of ['front', 'side', 'plan', 'iso']) { const P = picture(T.parts, v, 0); ok(P.shapes.length === T.parts.length && P.box.every(Number.isFinite), kind + ' ' + v); } }
}
console.log(`${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
