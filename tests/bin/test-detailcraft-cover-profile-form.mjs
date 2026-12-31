#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-cover-profile-form.mjs — what is typed in the window of a sheet profile while it is half done (cover/shape-form.js), its drawings with one scale (cover/shape-draw.js), the boxes in millimetres and in feet and inches
 * (cover/unit-box.js), the table of legs (cover/legs-ui.js) and the words of a refusal in both units (cover/cover-words.js). Invented examples only.
 *   node bin/test-detailcraft-cover-profile-form.mjs [--build dev]
 */
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { Node } from './small-page.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), arg = (k) => { const i = process.argv.indexOf(k); return i < 0 ? null : process.argv[i + 1]; };
const APP = process.env.DETAILCRAFT_APP || path.join(ROOT, 'public_html/assets/apps/detailcraft', arg('--build') || 'dev'), load = (f) => import(pathToFileURL(path.join(APP, f)).href), I = await load('i18n.js'), t = I.t;
I.init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
let pass = 0, fail = 0;
const say = (v) => String(typeof v === 'string' ? v : JSON.stringify(v)).slice(0, 500), ok = (c, m, x = '') => { if (c) pass++; else { fail++; console.log('FAIL ' + m + (x === '' ? '' : ' — ' + say(x))); } };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m, say(a) + ' vs ' + say(b)), near = (a, b, m, tol = 0.01) => ok(Math.abs(a - b) <= tol, m, a + ' vs ' + b), part = async (name, fn) => { try { await fn(); } catch (e) { ok(false, name + ': ' + String(e.stack).split('\n').slice(0, 4).join(' | ')); } };
const Fo = await load('cover/shape-form.js'), Dr = await load('cover/shape-draw.js'), Sh = await load('cover/shapes.js'), Le = await load('cover/legs.js'), Ub = await load('cover/unit-box.js'), Lu = await load('cover/legs-ui.js'), Wo = await load('cover/cover-words.js'), D = await load('dim-style.js');
const RIB = { ...Fo.newDraft(), name: 'Mine', source: 'Leaflet 1', cover: 1000, pitch: 250, depth: 35, top: 30, base: 80 }, THREE = [[50, 53.13], [40, 0], [50, -53.13], [150, 0], [50, 53.13], [40, 0], [50, -53.13], [150, 0], [50, 53.13], [40, 0], [50, -53.13]];

await part('a copy of the waves of the program', () => {
  const d = Fo.fromShape(Sh.SHAPES.C78), m = Sh.measuresOf(Fo.drawable(d).shape); eq(d.lapped, 1, 'it laps one'); near(m.lap, 68.6, 'so its total width is more than it covers: 13 x 67.8 less 812.8', 0.01); near(m.coil / m.ribs, 83.19, 'and its flat sheet has all 13 waves', 0.05); eq(Fo.fromShape({ key: 'l1', form: 'wave', name: 'A', source: 'B', cover: 836, pitch: 76, depth: 18 }).lapped, undefined, 'one of the project stays as it is');
  const { lapsScene } = Dr, o = { len: String, say: (k) => k }, both = (lapped, cover) => { const l = lapsScene({ form: 'wave', cover, pitch: 76, depth: 18, lapped }, o).items.filter((q) => q.k === 'line'); return ['sheet', 'other'].map((c) => l.filter((q) => q.c === c)[1].pts); };
  for (const [lapped, cover] of [[1, 836], [2, 760]]) { const [a, b] = both(lapped, cover), at = (P, x) => { const i = P.findIndex((p, k) => k && p[0] >= x); if (i < 1) return null; const [p, q] = [P[i - 1], P[i]]; return p[1] + (q[1] - p[1]) * (x - p[0]) / (q[0] - p[0]); }, x0 = b[0][0] + 1, x1 = a.at(-1)[0] - 1, gap = [0.1, 0.4, 0.7, 0.95].map((k) => at(b, x0 + (x1 - x0) * k) - at(a, x0 + (x1 - x0) * k)); ok(gap.every((g) => Math.abs(g - 6) < 1), 'with ' + lapped + ' lapped, one sheet lies on the other all along', gap); }
});

await part('a draft', () => {
  const n = Fo.lookAt(Fo.newDraft()); eq(n.lacks.map((q) => [q.k, q.fold]), ['name', 'cover', 'pitch', 'depth', 'source'].map((k) => [k, 'main']), 'what is missing, and where'); eq(Fo.lookAt({ ...RIB, use: [] }).lacks, [{ k: 'use', fold: 'keep' }], 'its use is folded away'); eq([n.shape, n.wrong, n.ready], [null, null, false], 'nothing is wrong yet');
  const r = Fo.lookAt(RIB); eq([r.ready, r.shape.name, r.shape.drawn, r.shape.lapped], [true, 'Mine', true, 1], 'a whole one is ready'); eq(Fo.lookAt({ ...RIB, name: '', source: '' }).shape?.cover, 1000, 'its sizes are looked at before it has a name'); ok(!Fo.lookAt({ ...RIB, source: '' }).ready, 'without a source it is not ready');
  eq((({ why, fold }) => [why, fold])(Fo.lookAt({ ...RIB, base: 20 }).wrong), ['rib', 'sizes'], 'a wrong rib is told in its fold'); eq(Fo.lookAt({ ...RIB, laps: [{ from: null, lap: null }, { from: 5, lap: 200 }, { from: 5, lap: 100 }] }).wrong.vars.n, 3, 'the line as it stands on the screen');
  eq(Fo.rawOf({ ...RIB, laps: [{ from: null, lap: '' }], gauges: [{ label: '', t: null, kg: null }], fix: { ends: null }, printed: { wide: NaN }, coil: null, junk: 1 }), { name: 'Mine', source: 'Leaflet 1', form: 'rib', lapped: 1, use: ['roof', 'wall'], cover: 1000, pitch: 250, depth: 35, top: 30, base: 80, drawn: true }, 'empty lines and boxes are left out'); eq(Fo.rawOf({ ...RIB, top: null }).drawn, undefined, 'no flat sheet from ribs nobody gave');
  const x = Fo.lookAt({ ...Fo.newDraft(), form: 'free', lapped: null, legs: [[100, 0], [50, 120], [80, -60], [30, 180], [90, 100]] }); ok(['cross', 'back', 'fold'].includes(x.wrong?.why) && x.wrong.fold === 'sizes', 'legs that cross are told before the rest is typed', x.wrong);
});

await part('what is copied', () => {
  eq([Fo.fromShape(Sh.SHAPES.R101).source, Fo.fromShape({ ...Fo.lookAt(RIB).shape, key: 'l1' }).source, Fo.fromShape({ ...Fo.lookAt(RIB).shape, key: '' }).source], ['', 'Leaflet 1', 'Leaflet 1'], 'the paper of the program is not that of the copy; one of one\'s own keeps its own');
  const back = Fo.lookAt(Fo.fromShape(Sh.shapeOf('l1', [{ ...Fo.lookAt(RIB).shape, id: 'l1' }]))).shape; eq(back, Fo.lookAt(RIB).shape, 'one that is opened and saved is the same');
});

await part('what is missing is drawn, and said', () => {
  const a = Fo.drawable(Fo.newDraft()); eq([...a.guessed].sort(), ['cover', 'depth', 'pitch'], 'three sizes are made up'); ok(Sh.shapeProfile(a.shape).pts.length > 8, 'it can be drawn'); eq(Fo.drawable(RIB).guessed, [], 'nothing is made up of a whole one'); eq(Fo.drawable({ ...RIB, pitch: 1e9, depth: -4 }).guessed.sort(), ['depth', 'pitch'], 'a size that cannot be is not drawn'); { const n = (o) => { const { shape, guessed } = Fo.drawable({ ...Fo.newDraft(), depth: 25, ...o }); return [Sh.countOf(shape), guessed]; }; eq([n({ cover: 1050 }), n({ cover: 1050, count: 5.5 }), n({ cover: 1050, count: 6 })], [[5, ['pitch']], [5, ['pitch']], [6, []]], 'without a whole number of ribs an example with a whole one is drawn'); }
  eq(Fo.drawable({ form: 'free', legs: [] }).guessed[0], 'legs', 'no legs yet'); eq(Fo.drawable({ form: 'free', legs: [[50, 90], [null, 0], [80, 0]], sideLap: 5 }).shape.legs, [[50, 90]], 'up to the first leg that is not whole'); for (const legs of [[['x', 0]], [[1e9, 0]], [null], [[50, 999]]]) ok(Fo.drawable({ form: 'free', legs }).guessed.includes('legs'), 'odd legs do no harm');
});

await part('from one kind to another', () => {
  const f = Fo.withForm(RIB, 'free'), m = Sh.measuresOf(Fo.lookAt(f).shape); near(m.wide, 1080, 'the legs of a ribbed one are as wide', 0.5); near(m.cover, 1000, 'and cover the same', 0.5); eq(m.ribs, 5, 'with its ribs'); eq(Fo.withForm(Fo.newDraft(), 'free').legs, [], 'without sizes there are no legs');
  const b = Fo.withForm({ ...f, cover: null, pitch: null, depth: null }, 'rib'); near(b.pitch, 250, 'and back: the spacing', 0.5); near(b.cover, 1000, 'the cover', 0.5); eq((({ lapped, sideLap }) => [lapped, sideLap])(Fo.withForm({ ...RIB, form: 'deck', lapped: 0, cover: 900, pitch: 300, top: 120, base: 180 }, 'free')), [null, 0], 'a deck side by side stays so'); eq(Fo.withForm(Fo.withSide(RIB, { ribs: 2 }), 'free').lapped, 2, 'two ribs stay two'); ok(Fo.withForm(RIB, 'deck').use.includes('deck'), 'a deck is for a deck'); eq(Fo.withForm(RIB, 'nothing'), RIB, 'there are four kinds');
});

await part('the side lap by ribs', () => {
  const wide = (d) => Sh.measuresOf(Fo.lookAt(d).shape).wide, two = Fo.withSide(RIB, { ribs: 2 }); eq([two.cover, two.lapped, wide(two) - wide(RIB)], [1000, 2, 250], 'one more rib lapped: the cover stays and the sheet is one spacing wider'); eq([Fo.lapsOf(RIB), Fo.lapsOf({ ...RIB, lapped: 3 }), Fo.lapsOf({ ...RIB, lapped: 1.5 }), Fo.lapsOf({ ...RIB, form: 'deck', lapped: 0 })], [[1, 2], [1, 2, 3], [1, 2], [0, 1]], 'what can be chosen: one, two, and what it has; never half of one');
  const f = { ...Fo.newDraft(), name: 'F', source: 'Leaflet', form: 'free', legs: THREE }; eq(Fo.lapsOf(f), [1, 2], 'three ribs: one or two'); near(Sh.measuresOf(Fo.lookAt(f).shape).cover, 500, 'cover of a free one', 0.1); near(Sh.measuresOf(Fo.lookAt(Fo.withLap({ ...f, sideLap: 5 }, 2)).shape).cover, 250, 'with two', 0.1);
  eq(Fo.weightsOf({ gauges: [{ t: 0.5 }, { t: null }, { t: 0 }] }, 1000), [3.925, null, null], 'weights by the flat sheet: 1 m by 0.5 mm of steel'); eq(Fo.weightsOf({ gauges: [{ t: 0.5 }] }, null), [null], 'without a width there is none');
});

await part('the drawing has one scale', () => {
  const o = { len: String, say: (k, v) => k + (v?.d ? ' ' + v.d : ''), laps: [{ from: 5, lap: 300 }] }, texts = (s) => s.items.filter((q) => q.k === 'text').map((q) => q.s);
  for (const [name, d] of [['ribbed', RIB], ['wavy', { ...RIB, form: 'wave', pitch: 100 }], ['deck', { ...RIB, form: 'deck', top: 60, base: 90 }], ['free', { form: 'free', legs: THREE, lapped: 1 }]]) {
    const { shape } = Fo.drawable(d), s = Dr.sectionScene(shape, o), whole = s.items.find((q) => q.c === 'sheet').pts, P = Sh.shapeProfile(shape).pts, box = (l) => [0, 1].map((k) => Math.max(...l.map((p) => p[k])) - Math.min(...l.map((p) => p[k]))), [a, b] = [box(whole), box(P)]; near(a[0] / b[0], a[1] / b[1], name + ': as much across as up', 0.002);
    const all = [...s.items, ...Dr.lapsScene(shape, o).items]; ok(all.every((q) => (q.k === 'text' ? [q.x, q.y] : q.pts.flat()).every(Number.isFinite)), name + ': every point is a number'); ok(s.items.every((q) => (q.k === 'text' ? [[q.x, q.y]] : q.pts).every(([x, y]) => x >= 0 && x <= s.w && y >= 0 && y <= s.h)), name + ': nothing is out of the picture');
    const m = Sh.measuresOf(shape), dims = s.items.filter((q) => q.c === 'dim' && q.k === 'line' && Math.abs(q.pts[0][1] - q.pts[1][1]) < 0.01), left = Math.min(...whole.map((p) => p[0])), right = Math.max(...whole.map((p) => p[0])); ok(dims.some((q) => Math.abs(q.pts[0][0] - left) < 0.1 && Math.abs(q.pts[1][0] - right) < 0.1), name + ': the total width goes from edge to edge'); ok(texts(s).includes('total ' + m.wide), name + ': it is written');
    ok(Dr.thumbScene(shape).items.length > 0, name + ': a small one');
  }
  const L = Dr.lapsScene(Fo.drawable(RIB).shape, o); eq([texts(L).includes('lap 80'), texts(L).includes('cover.rib 1000'), texts(L).includes('from 300')], [true, true, true], 'the laps are written'); ok(texts(Dr.lapsScene(Fo.drawable(RIB).shape, { ...o, laps: [] })).includes('end.none'), 'no end lap yet');
  const g = Fo.drawable(Fo.newDraft()), n = texts(Dr.sectionScene(g.shape, { ...o, guessed: g.guessed })); eq(n, ['whole', 'part'], 'a size that is made up is not written'); const mk = Dr.sectionScene({ form: 'free', legs: THREE, lapped: 1 }, { ...o, mark: 9 }); eq(mk.items.filter((q) => q.c === 'mark' && q.k === 'line').length, 2, 'the leg one works at is marked in both'); ok(mk.items.some((q) => q.c === 'mark' && q.s === '9'), 'with its number');
  eq(Dr.cutTo([[0, 0], [10, 0], [10, 5], [20, 5]], 5, 15), [[[5, 0], [10, 0], [10, 5], [15, 5]]], 'a part of a line');
});

const type = (i, v) => { i.value = v; i.dispatchEvent({ type: 'change', target: i }); };
await part('boxes in both units', () => {
  const mm = Ub.unitsOf({ units: 'mm' }), ft = Ub.unitsOf({ units: 'ftin' }); eq([mm.len(1008), ft.len(25.4), ft.len(600)], ['1008', '1"', '23.622"'], 'lengths; what is no sixteenth is not rounded in silence'); eq([ft.read('1.5', 'len').value, ft.read('25mm', 'len').value, ft.read("2'", 'len').value, mm.read('12', 'len').value].map((v) => Math.round(v * 1000) / 1000), [38.1, 25, 609.6, 12], 'a bare number is in inches there'); ok(!mm.read('abc').ok, 'a word is no number'); eq([mm.label('Depth'), ft.label('Depth'), ft.label('Weight', 'kg')], ['Depth, mm', 'Depth, in', 'Weight, lb/ft'], 'the name says the unit');
  let got = 'none', bad = ''; const i = ft.box(914.4, (v) => { got = v; }, { min: 100, max: 2000, label: 'Cover', wrong: (s) => { bad = s; } }), was = i.value; type(i, was); eq(got, 'none', 'what was not touched is not set again'); type(i, '500'); ok(got === 'none' && bad.includes('Cover'), 'too much is refused', bad); type(i, '40'); eq(got, 1016, 'inches are kept in millimetres'); type(i, ''); eq(got, null, 'it may be empty'); near(ft.read(ft.kg(4), 'kg').value, 4, 'a weight goes to pounds by the foot and back', 0.001); near(Number(ft.kg(1.4882)), 1, 'one pound by the foot', 0.001);
});

await part('the table of legs', () => {
  let legs = [[50, 90], [80, 0]], seen = null, bad = ''; const U = Ub.unitsOf({ units: 'mm' }), show = () => Lu.legsTable({ legs, U, set: (l) => { legs = l; }, pick: (n) => { seen = n; }, wrong: (s) => { bad = s; }, many: true }), box = (n, k) => show().querySelectorAll('input')[(n - 1) * 2 + k], press = (s) => show().querySelector(s).click();
  type(box(2, 0), '120'); eq(legs, [[50, 90], [120, 0]], 'a length'); type(box(1, 1), '-45'); eq(legs[0], [50, -45], 'an angle'); type(box(1, 0), '99999999'); ok(bad && legs[0][0] === 50, 'one too long is refused', bad); press('[data-leg-add="1"]'); eq([legs.length, legs[1], seen], [3, [null, null], 2], 'one in between'); press('[data-leg-off="2"]'); eq(legs, [[50, -45], [120, 0]], 'and out again');
  press('[data-leg-flip]'); eq(legs, [[50, 45], [120, 0]], 'upside down'); press('[data-leg-turn]'); eq(legs, [[120, 0], [50, -45]], 'right to left'); press('[data-leg-repeat]'); eq(legs.length, 4, 'twice'); legs = Array.from({ length: Le.LEGS.most }, () => [10, 0]); const full = show(); ok(full.querySelector('[data-leg-more]').disabled && full.querySelector('[data-leg-repeat]').disabled, 'there is a most');
});

await part('why not, in both units', () => {
  const r = Sh.checkShape({ ...Fo.rawOf(RIB), depth: 9999 }); eq(r.why, 'depth', 'too high'); const say2 = (units) => D.withUnits({ units }, () => Wo.shapeWhy(r)); ok(/mm/.test(say2('mm')), 'in millimetres', say2('mm')); ok(!/mm/.test(say2('ftin')) && /"/.test(say2('ftin')), 'in inches', say2('ftin')); ok(!/lb/.test(Wo.figureWhy({ k: 'kg', is: 4, said: 5, label: '26' })) && /lb/.test(D.withUnits({ units: 'ftin' }, () => Wo.figureWhy({ k: 'kg', is: 4, said: 5, label: '26' }))), 'a weight too');
});
await part('how many ribs or waves are in the cover', () => {
  const N = { ...Fo.newDraft(), name: 'W', source: 'Leaflet', form: 'wave', cover: 1050, count: 5, depth: 42, lapped: null, total: 1130 }, r = Fo.lookAt(N); eq([r.ready, r.shape?.pitch, r.shape?.sideLap, r.shape?.lapped], [true, 210, 80, undefined], '1050 with 5 waves and 1130 in all: 210 each, lap 80', r.wrong); eq(Fo.sideOf(N), { by: 'total', n: null, total: 1130, lap: 80 }, 'the side lap as it is asked for');
  const d = Fo.newDraft(); eq([d.laps, d.fix.stitch, d.minSlope, d.maxSpan], [[{ from: 0, lap: 200 }], 500, undefined, undefined], 'what is there to begin with; no slope and no spacing is assumed'); eq(Fo.lookAt({ ...d, count: 5 }).lacks.map((q) => [q.k, q.fold]), [['name', 'main'], ['cover', 'main'], ['depth', 'main'], ['source', 'main']], 'the number does for the pitch');
  const one = Fo.withSide(N, { ribs: 1 }), q = Fo.lookAt(one).shape; eq([q.lapped, q.sideLap, Fo.sideOf(one)], [1, undefined, { by: 'ribs', n: 1, total: 1260, lap: 210 }], 'or by waves: the cover stays, the total follows'); eq(Fo.lookAt(Fo.withSide(N, { total: null })).lacks.map((x) => x.k), ['total'], 'a total width that is empty is missing');
  const c = Fo.withCover(one, 1020), n7 = Fo.withCount(c, 7); eq([Fo.ribsIn(c), Fo.lookAt(c).shape.pitch, Fo.lookAt(n7).ready], [5, 204, true], 'another cover keeps the number; 1020 / 7 is whole'); eq(Math.round(Sh.countOf(Fo.lookAt(n7).shape) * 1e6) / 1e6, 7, 'seven'); { const back = Fo.fromShape(Sh.shapeOf('l1', [{ ...Fo.lookAt(n7).shape, id: 'l1' }])); eq([Fo.ribsIn(back) > 6.99, Fo.lookAt(back).shape, Fo.lookAt(Fo.withCover(back, 1050)).shape.pitch], [true, Fo.lookAt(n7).shape, 150], 'opened again it is the same, and still seven'); }
  eq([[6.4, 'count'], [0, 'count'], [-3, 'count']].map(([n]) => Fo.lookAt(Fo.withCount(one, n)).wrong?.why), ['count', 'count', 'count'], 'not a whole number');
  { const back = Fo.fromShape(Sh.shapeOf('l1', [{ ...r.shape, id: 'l1' }])); eq([back.total, Fo.lookAt(back).shape], [1130, r.shape], 'the total width comes back, and nothing changes'); }
});

await part('an old one that ends at half a wave', () => {
  const old = { key: 'l1', id: 'l1', name: 'Old', source: 'Leaflet', form: 'wave', cover: 798, pitch: 76, depth: 18, lapped: 1.5, use: ['roof'] }, d = Fo.fromShape(old), r = Fo.lookAt(d); eq([r.wrong?.why, r.wrong?.vars, r.wrong?.fold, r.ready, r.shape], ['half', { n: 10.5, a: 10, b: 11 }, 'main', false, null], 'it is told, and not saved as it is'); eq([d.cover, d.pitch, d.lapped], [798, 76, 1.5], 'and not changed in silence'); eq(Fo.wholesOf(d).map((q) => q.n), [10, 11], 'the nearest whole numbers');
  const wide = 798 + 1.5 * 76, of = (n, keep) => { const s = Fo.lookAt(Fo.mended(d, n, keep)).shape, m = s && Sh.measuresOf(s); return s && [s.cover, Math.round(s.pitch * 1000) / 1000, s.lapped ?? null, Math.round(m.wide * 100) / 100]; };
  eq([of(10), of(11), of(10, 'pitch'), of(11, 'pitch')], [[798, 79.8, null, wide], [798, 72.545, null, wide], [760, 76, 2, wide], [836, 76, 1, wide]], 'with this cover, or with these waves; the sheet is as wide as it was'); eq([Fo.withCount(d, 11), Fo.withCover(d, 836)].map((q) => { const s = Fo.lookAt(q).shape; return [s?.cover, s?.lapped ?? null, Math.round(Sh.measuresOf(s).wide * 100) / 100]; }), [[798, null, wide], [836, 1, wide]], 'typed in its box it is put right the same way'); { const n = { ...Fo.newDraft(), form: 'wave', cover: 1050, count: 10.5, depth: 18 }; eq([Fo.wholesOf(n).map((q) => q.n), Fo.mended(n, 10).lapped, Fo.mended(n, 10).total, Fo.ribsIn(Fo.mended(n, 10))], [[10, 11], 1, undefined, 10], 'of a number that was just typed only the number changes'); }
  ok(/10.5/.test(Wo.shapeWhy(r.wrong)) && !/cover\.|\{/.test(Wo.shapeWhy(r.wrong)), 'in words', Wo.shapeWhy(r.wrong));
});

await part('a standing seam, and what is folded away', () => {
  const s = Fo.withForm({ ...RIB, cover: 400, laps: [{ from: 0, lap: 200 }], fix: { ends: 5, stitch: 500, screw: '#12' } }, 'seam'), r = Fo.lookAt(s); eq([r.ready, r.shape?.seam, r.shape?.clips, r.shape?.laps, r.shape?.fix, r.shape?.pitch, r.shape?.lapped, r.shape?.drawn], [true, 180, { n: 1, kind: 'fixed', screws: 2 }, undefined, { screw: '#12' }, undefined, undefined, undefined], 'only what it has', r.wrong);
  const b = Fo.withForm(s, 'rib'); eq([b.pitch, b.fix.ends, b.laps.length, Fo.lookAt({ ...b, cover: 1000 }).shape], [250, 5, 1, Fo.lookAt({ ...RIB, laps: [{ from: 0, lap: 200 }], fix: { ends: 5, stitch: 500, screw: '#12' } }).shape], 'changed back, nothing that was typed is lost'); eq(Fo.lookAt(Fo.fromShape({ ...r.shape, key: 'l1' })).shape, r.shape, 'opened and saved it is the same');
  const w = (o) => { const q = Fo.lookAt({ ...RIB, ...o }).wrong; return q && [q.why, q.fold]; }; eq([w({ top: 90 }), w({ laps: [{ from: 0, lap: -5 }] }), w({ minSlope: 900 }), w({ fix: { ends: 900 } }), w({ maxLen: 1 }), w({ maxSpan: 1 }), w({ gauges: [{ label: '26', t: -1 }] })], [['rib', 'sizes'], ['lap', 'laps'], ['slope', 'laps'], ['screws', 'fix'], ['maxlen', 'limits'], ['span', 'limits'], ['gauge', 'main']], 'where in the window each is put right'); eq(Fo.lookAt({ ...s, clips: { n: 99, kind: 'fixed', screws: 2 } }).wrong?.fold, 'fix', 'the clips too');
  eq(Fo.lookAt({ ...RIB, maxSpan: 1500, gauges: [{ label: '26', t: 0.45, kg: null, span: 1200 }] }).shape?.gauges, [{ label: '26', t: 0.45, span: 1200 }], 'the spacing of a gauge is kept');
  const o = { len: String, say: (k, v) => k + (v?.d ? ' ' + v.d : '') + (v?.n ? ' ' + v.n : '') }, texts = (p) => p.items.filter((q) => q.k === 'text').map((q) => q.s), P = Dr.profileScene(Fo.drawable({ ...RIB, form: 'wave', cover: 1050, count: 5, pitch: null, depth: 42, lapped: null, total: 1130 }).shape, o); eq(['cover.wave 1050 5', 'total 1130', 'lap 80', 'same-side'].filter((x) => !texts(P).includes(x)), [], 'the drawing of the one screen'); { const y = P.items.filter((q) => q.k === 'line' && ['sheet', 'other'].includes(q.c)).map((q) => q.pts[0][1] - Math.min(...q.pts.map((p) => p[1]))); ok(P.items.every((q) => (q.k === 'text' ? [q.x, q.y] : q.pts.flat()).every(Number.isFinite)), 'every point is a number', y); }
  const Z = Dr.profileScene(Fo.drawable(s).shape, o); ok(texts(Z).includes('seam') && texts(Z).includes('cover 400') && Z.items.every((q) => (q.k === 'text' ? [q.x, q.y] : q.pts.flat()).every(Number.isFinite)), 'and of a standing seam', texts(Z)); eq(Fo.drawable(Fo.withForm(Fo.newDraft(), 'seam')).guessed.sort(), ['cover', 'depth'], 'its sizes that are missing');
});
console.log(`test-detailcraft-cover-profile-form: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
