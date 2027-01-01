#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-deck-sheet.mjs — the plan of the steel deck of a floor (cover/deck-sheet.js): one for each floor with numbers of its own, its bands, arrows, openings and tables, no word over another on any paper, in both
 * units and three languages, what is not checked on every sheet, and that no other drawing changes. And what the 3D view adds to a deck (cover/cover-view.js). By keys and numbers. Invented floors only.
 *   node bin/test-detailcraft-deck-sheet.mjs [--build dev]
 */
import path from 'node:path';
import fs from 'node:fs';
import { register } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), arg = (k) => { const i = process.argv.indexOf(k); return i < 0 ? null : process.argv[i + 1]; };
const APP = process.env.DETAILCRAFT_APP || path.join(ROOT, 'public_html/assets/apps/detailcraft', arg('--build') || 'dev'), load = (f) => import(pathToFileURL(path.join(APP, f)).href), I = await load('i18n.js'), t = I.t;
register('data:text/javascript,' + encodeURIComponent(`export async function resolve(s, c, n) { return s === 'three' ? { url: '${pathToFileURL(path.join(ROOT, 'public_html/assets/vendor')).href}/three/current/three.module.js', format: 'module', shortCircuit: true } : n(s, c); }`));
const LANGS = ['en', 'es-MX', 'es-ES'], words = Object.fromEntries(LANGS.map((l) => [l, JSON.parse(fs.readFileSync(path.join(APP, 'lang', l + '.json'), 'utf8'))])), speak = (l) => I.init({ locale: l, strings: { ...words.en, ...words[l] } }); I.init({ strings: words.en });
let pass = 0, fail = 0;
const say = (v) => String(typeof v === 'string' ? v : JSON.stringify(v)).slice(0, 700), ok = (c, m, x = '') => { if (c) pass++; else { fail++; console.log('FAIL ' + m + (x === '' ? '' : ' — ' + say(x))); } };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m, say(a) + ' vs ' + say(b)), near = (a, b, m, tol = 0.01) => ok(Math.abs(a - b) <= tol, m, `${a} vs ${b}`);
const part = async (name, fn) => { try { await fn(); } catch (e) { ok(false, name + ': ' + String(e.stack).split('\n').slice(0, 5).join(' | ')); } };
const Md = await load('model.js'), Bu = await load('build.js'), Cb = await load('cover/cover-build.js'), Ds = await load('cover/deck-supports.js'), Dd = await load('cover/deck-sheet.js'), Sh = await load('cover/shapes.js'), Dr = await load('drawings.js'), Mr = await load('marks.js'), Nm = await load('numbering.js'), Kc = await load('cover/marks.js'), Pdf = await load('pdf.js'), Cv = await load('concrete-volume.js'), Cl = await load('cover/cover-list.js'), Pl = await load('cover/place.js');
const BAY = 9144, T = 165.1, Z = 4000;
const built = (m) => { const b = Bu.build(m.state); b.covers = Cb.coversMade(m.state, b); return b; }, marksOf = (b) => (Nm.markParts || Mr.markParts)(b), setOf = (m, o = {}, b = built(m)) => Dr.drawingSet(m.state, b, marksOf(b), o), plans = (S) => S.sheets.filter((s) => s.id.startsWith('deck:')), texts = (s) => s.items.filter((i) => i.k === 'text').map((i) => i.s), all = (L) => L.flatMap(texts);
/** A floor of slabs [x, y, L, B, more], each with a deck and beams across its x, every `step`; all turned together by `rot` about 0, 0. */
function floor(list, { rot = 0, step = 3048, deck = {}, grid = true } = {}) {
  const m = new Md.Model(grid ? Md.starterState('Deck') : Md.emptyState('Deck')), c = Math.cos(rot * Math.PI / 180), s = Math.sin(rot * Math.PI / 180), R = (x, y) => [x * c - y * s, x * s + y * c], ids = []; m.change('made', (tx) => {
    for (const [x, y, L, B, { z = Z, along = false, own = {}, slab = {} } = {}] of list) {
      const t1 = slab.t || T, line = (a, b, p = 'W16x31') => tx.addMember({ type: 'beam', profile: p, position: 'top', start: [...R(...a), z - t1], end: [...R(...b), z - t1] }); const n = Math.round((along ? B : L) / step); for (let k = 0; k <= n; k++) { const v = (along ? B : L) * k / n; if (along) line([x, y + v], [x + L, y + v]); else line([x + v, y], [x + v, y + B]); }
      const [px, py] = R(x + L / 2, y + B / 2); ids.push([tx.addRc({ kind: 'slab', x: px, y: py, z, L, B, t: t1, rot, bot: { on: false }, ...slab }), own]);
    } });
  for (const [id, own] of ids) { const w = Ds.deckFor(m.state, built(m), id, { shape: 'C3', label: '22', t: Sh.thicknessOf(Sh.shapeOf('C3'), '22'), ...deck, ...own }); m.change('deck', (tx) => tx.addCover(w)); } return m;
}
const SCENES = {
  bay: () => floor([[0, 0, BAY, BAY]]),
  two: () => floor([[0, 0, BAY, BAY], [BAY, 0, 7600, BAY, { along: true }]], { deck: { max: 7620, deck: { pattern: '36/4', support: 'weld', sideEvery: 914.4, side: 'screw' } } }),
  L: () => floor([[0, 0, 12000, 10000, { slab: { L: undefined, B: undefined, outline: [[-6000, -5000], [6000, -5000], [6000, 0], [0, 0], [0, 5000], [-6000, 5000]], open: [{ x: -2000, y: -2500, w: 1200, h: 1200 }, { x: 3500, y: -2000, w: 600, h: 600 }, { x: -3500, y: 2500, w: 200, h: 200 }] }, own: { deck: { treats: [{ x: -2000, y: -2500, treat: 'framed', note: 'L3x3 all round' }, { x: 3500, y: -2000, treat: 'bars' }] } } }]], { step: 3000 }),
  joists: () => floor([[0, 0, 12192, BAY, { slab: { t: 127 }, own: { shape: 'C15' } }]], { step: 610 }),
  turned: () => floor([[2000, 1000, BAY, BAY]], { rot: 30 }),
  askew: () => floor([[0, 0, BAY, BAY], [BAY, 0, BAY, 6000]], { rot: 17 }),
  cut: () => floor([[0, 0, BAY, BAY, { slab: { open: [{ x: -777, y: 1234, w: 1210, h: 1010 }] } }], [BAY, 0, BAY, BAY, { slab: { open: [{ x: 1000, y: -2000, w: 900, h: 600 }] } }]]),
  turnedcut: () => floor([[2000, 1000, BAY, BAY, { slab: { open: [{ x: -777, y: 1234, w: 1210, h: 1010 }] } }]], { rot: 30 }),
};
const PAPERS = ['A1', 'A3', 'A4'];

/** The boxes of two words, each turned as it is: do they meet? */
function corners(i) { const w = Pdf.textWidth(i.s, i.h, i.bold), a = i.rot || 0, c = Math.cos(a), s = Math.sin(a), d = i.align === 'center' ? -w / 2 : i.align === 'right' ? -w : 0; return [[d, -0.15 * i.h], [d + w, -0.15 * i.h], [d + w, 0.72 * i.h], [d, 0.72 * i.h]].map(([u, v]) => [i.x + u * c - v * s, i.y + u * s + v * c]); }
function over(s) { const L = s.items.filter((i) => i.k === 'text' && i.s.trim()).map((i) => [i.s, corners(i)]), out = []; for (let i = 0; i < L.length; i++) for (let j = 0; j < i; j++) if (Dd.meets(L[i][1], L[j][1])) out.push(L[i][0] + ' / ' + L[j][0]); return out; }
const offSheet = (s) => s.items.filter((i) => i.k === 'text' && corners(i).some(([x, y]) => x < 10 || y < 10 || x > s.w - 10 || y > s.h - 10)).map((i) => i.s);

await part('one for each floor', () => {
  const m = floor([[0, 0, BAY, BAY], [BAY, 0, BAY, BAY, { z: Z + 20 }], [0, 0, BAY, BAY, { z: 8000 }]]), b = built(m), F = Dd.floorsOf(m.state, b), ids = m.state.covers.map((w) => w.id); eq(F.map((f) => [f.id, f.ids]), [['deck:' + ids[0], [ids[0], ids[1]]], ['deck:' + ids[2], [ids[2]]]], 'two at 20 apart are one floor'); near(F[0].z, Z - T, 'at the underside');
  const S = setOf(m, { paper: 'A1' }), P = plans(S); eq(P.map((s) => [s.id, s.number, s.kind]), [[F[0].id, 'DP-01', 'cover'], [F[1].id, 'DP-02', 'cover']], 'from the bottom up'); eq(S.sheets.slice(-2).map((s) => s.id), P.map((s) => s.id), 'after every other'); ok(!S.sheets.some((s) => s.id.startsWith('cover:')), 'and on no sheet of their own besides');
  eq(Dd.floorsOf(m.state, Bu.build(m.state)), [], 'nothing where no sheets were laid'); eq(Dd.floorsOf(Md.emptyState('x'), built(new Md.Model(Md.emptyState('x')))), [], 'nor in an empty job');
});

await part('level or on a slope', () => {
  const m = new Md.Model(Md.emptyState('S')), put = (rise) => { const l = Math.hypot(1, rise); return { kind: 'deck', shape: 'B', label: '22', plane: { o: [0, 0, 5000], u: [0, -1, 0], s: [1 / l, 0, rise / l] }, outline: [[0, 0], [9000, 0], [9000, 6000], [0, 6000]] }; }; let a, c, d; m.change('x', (tx) => { a = tx.addCover(put(0)); c = tx.addCover({ ...put(0.05), plane: { ...put(0.05).plane, o: [20000, 0, 5000] } }); d = tx.addCover({ kind: 'roof', shape: 'R101', plane: { o: [0, 30000, 5000], u: [1, 0, 0], s: [0, 0.8, 0.6] }, outline: [[0, 0], [5000, 0], [5000, 4000], [0, 4000]] }); });
  const S = setOf(m); eq(plans(S).map((s) => s.id), ['deck:' + a], 'the level one'); eq(S.sheets.filter((s) => s.id.startsWith('cover:')).map((s) => s.id.split(':')[1]).filter((v, i, q) => q.indexOf(v) === i), [c, d], 'the one on a slope of 5 % and the roof stay as they were'); ok(!all(plans(S)).some((s) => s.startsWith(t('deck.plan.concrete'))), 'no concrete is told of where there is none');
});

await part('what is on it', () => {
  const m = SCENES.bay(), b = built(m), [s, ...more] = plans(setOf(m, { paper: 'A1' }, b)), T1 = texts(s), { rows } = Kc.coverMarks(m.state, b); eq(more.length, 0, 'one sheet'); ok(T1.includes('DK1  10 @ 914'), 'equal sheets as one band', T1); ok(T1.includes('L = 9144'), 'and how long they are'); eq(s.coverMarks, rows.map((k) => k.mark), 'its marks');
  const scale = Number(s.scale.split(':')[1]), P = s.items.filter((i) => i.vw === 'deck' && i.k === 'path' && i.w === 0.5 && i.pts.length === 2), xs = P.flatMap((i) => i.pts.map((p) => p[0])), ys = P.flatMap((i) => i.pts.map((p) => p[1])); near((Math.max(...xs) - Math.min(...xs)) * scale, BAY, 'as wide as it is', 1); near((Math.max(...ys) - Math.min(...ys)) * scale, BAY, 'and as high', 1); ok(scale <= 200, 'to 1:200 at most', scale);
  ok([9144].every((v) => s.dims.some((d) => d.value === v)) && T1.includes('3 x 3048 = 9144') && T1.includes('10 x 914 = 9144'), 'both chains: across the ribs, and along them by its beams', s.dims); ok(T1.some((x) => x.endsWith(t('cdwg.thick', { t: m.state.covers[0].t }))), 'its thickness', T1.filter((x) => /C3/.test(x)));
  const sec = s.dims.filter((d) => d.view === 'deck:slab').map((d) => d.value); eq(sec.sort((p, q) => p - q), [76, 89, 165], 'the section: deck, concrete over it, all of it'); const list = T1.filter((x) => /m³/.test(x)); ok(list.some((x) => x.includes(Cv.concreteVolumes(m.state, b, null).rows.find((r) => r.kind === 'slab').net.toFixed(2))), 'the concrete is that of the lists', list); ok(T1.includes('694.0'), 'and the weight', T1.filter((x) => /^\d+\.\d$/.test(x)));
  ok(T1.every((x) => !/undefined|NaN|\$\{|\{\w+\}|^(deck|cdwg|clist|cover)\.[a-z]/.test(x)) && s.items.every((i) => (i.pts || [i.c || [i.x, i.y]]).flat().every(Number.isFinite)), 'no word and no place is missing', T1.filter((x) => /undefined|NaN|\{|^(deck|cdwg|clist|cover)\./.test(x)));
  const L = texts(plans(setOf(SCENES.L(), { paper: 'A1' }))[0]); for (const w of ['1200 x 1200', '600 x 600', '200 x 200', t('deck.treat.framed'), t('deck.treat.bars'), 'L3x3 all round', t('deck.plan.untreated')]) ok(L.includes(w), 'an opening says ' + w, L);
  const J = SCENES.two(), jb = built(J), js = plans(setOf(J, { paper: 'A1' }, jb))[0], n = [...jb.covers.values()].map((q) => q.fix); for (const f of n) ok(all([js]).some((x) => x.endsWith(': ' + f.support.n)) && all([js]).some((x) => x.endsWith(': ' + f.side.n)), 'the fasteners are those of the lists', n); ok(js.dims.some((d) => d.view === 'deck:butt'), 'joints have a section');
  const R = plans(setOf(floor([[0, 0, BAY, 9200]], {}), { paper: 'A1' })); ok(all(R).includes(t('deck.plan.ripped', { w: '666' })) && all(R).includes('56'), 'a strip of 56 lies over two ribs of its neighbour: 666 wide', all(R).filter((x) => /56|666/.test(x)));
  const N = plans(setOf(floor([[0, 0, BAY, BAY]], { deck: { shape: 'L25', label: undefined, t: 0.76 } }), { paper: 'A1' })); ok(all(N).includes(t('cdwg.rough')) && all(N).includes(t('cover.none')), 'a rib that nobody prints is indicative, and its weight is not given', all(N));
});

await part('no word over another', () => {
  for (const [name, make] of Object.entries(SCENES)) { const m = make(), b = built(m); for (const l of LANGS) { speak(l); for (const paper of PAPERS) for (const units of ['mm', 'ftin']) {
    const P = plans(setOf(m, { paper, dims: { units } }, b)), id = [name, paper, units, l].join(' '); ok(P.length > 0 && P.every((s) => s.paper === paper), id + ': drawn'); const bad = P.flatMap((s) => over(s).map((x) => s.number + ' ' + x)); eq(bad, [], id + ': none over another'); eq(P.flatMap(offSheet), [], id + ': none beside the paper');
    ok(P.every((s) => texts(s).join(' ').replace(/ +/g, ' ').includes(t('deck.unchecked').split(' ').slice(0, 3).join(' '))), id + ': what is not checked is on each', P.map((s) => s.number)); eq(all(P).join(' ').includes(t('deck.nofix').split(' ').slice(0, 3).join(' ')), name !== 'two', id + ': fastening not given, only where it is so');
  } } } speak('en');
});

await part('where an opening is', () => {
  for (const [name, n] of [['cut', 2], ['turnedcut', 1]]) for (const paper of ['A1', 'A3']) { const P = plans(setOf(SCENES[name](), { paper })), V = all(P); for (const v of ['3190', '1210', '4744', '5301', '1010', '2833']) ok(V.filter((x) => x === v).length === 1, [name, paper, v].join(' ') + ': from the edge of the deck to its edges', V.filter((x) => /^\d{3,}$/.test(x))); if (n === 2) for (const v of ['5122', '900', '3122', '2272', '600', '6272']) ok(V.includes(v), paper + ' ' + v + ': of the other deck too', V.filter((x) => /^\d{3,}$/.test(x))); }
  const bay = plans(setOf(SCENES.bay(), { paper: 'A1' }))[0]; eq(bay.dims.filter((d) => d.view === 'deck').map((d) => d.value), [9144, 9144], 'without openings no chain is added');
});
/** The triangles of the start line: 2.4 wide. */
const marks = (s) => s.items.filter((i) => i.k === 'path' && i.fill && i.pts.length === 3 && Math.abs(Math.hypot(i.pts[1][0] - i.pts[2][0], i.pts[1][1] - i.pts[2][1]) - 2.4) < 0.01).length, saysIt = (s, k) => texts(s).join(' ').replace(/ +/g, ' ').includes(t(k));
await part('the start line is told of where it is', () => {
  const beside = () => { const m = floor([[0, 0, BAY, BAY]]); let id; m.change('b', (tx) => { for (let k = 0; k <= 3; k++) tx.addMember({ type: 'beam', profile: 'W16x31', position: 'top', start: [BAY + k * 3048, -500, Z - T], end: [BAY + k * 3048, 8500, Z - T] }); id = tx.addRc({ kind: 'slab', x: BAY * 1.5, y: 4000, z: Z, L: BAY, B: 9000, t: T, bot: { on: false } }); }); const w = Ds.deckFor(m.state, built(m), id, { shape: 'C3', label: '22' }); m.change('d', (tx) => tx.addCover(w)); return m; };
  for (const [name, make] of Object.entries({ ...SCENES, beside })) for (const paper of PAPERS) for (const s of plans(setOf(make(), { paper }))) { const id = [name, paper, s.number].join(' '); eq(saysIt(s, 'deck.plan.start'), marks(s) > 0, id + ': the sentence is where a triangle is'); if (/: /.test(s.title) && s.title.endsWith(t('deck.plan.lists', { level: '§' }).split('§: ')[1])) eq(saysIt(s, 'deck.plan.way'), false, id + ': the lists have no arrow'); }
  const m = beside(), M = [...built(m).covers.values()]; eq([M[1].w.start, Math.min(...M[1].ring.map((p) => p[0]))], [-9144, -8500], 'the line of the first lies beside the second'); eq(marks(plans(setOf(m, { paper: 'A1' }))[0]), 2, 'each has its triangle'); eq(plans(setOf(m, { paper: 'A4' })).map(marks), [0, 1, 1, 0], 'on its own sheet, and none on the key plan or the lists');
});
await part('beams along the ribs, and a deck on no steel', () => {
  const m = SCENES.two(); m.change('s', (tx) => { for (const y of [0, BAY]) tx.addMember({ type: 'beam', profile: 'W16x31', position: 'top', start: [0, y, Z - T], end: [BAY, y, Z - T] }); }); ok(all(plans(setOf(m, { paper: 'A1' }))).join(' ').includes(t('deck.plan.along', { n: 2 })), 'beside the number of fasteners'); ok(!all(plans(setOf(SCENES.two(), { paper: 'A1' }))).some((x) => x.includes(t('deck.plan.along', { n: 2 }).slice(2, 20))), 'only where there are some');
});
/** A roof deck on level beams that step up by this slope, with an opening. */
const sloped = (slope, deck = {}, open = { w: 1800, h: 1900, treat: 'framed', note: 'L3x3x1/4' }) => { const m = new Md.Model(Md.starterState('Roof')), q = Math.hypot(1, slope); m.change('b', (tx) => { for (let i = 0; i < 6; i++) tx.addMember({ type: 'beam', profile: 'W16x31', position: 'top', start: [0, i * 1500, 4000 + i * 1500 * slope], end: [9000, i * 1500, 4000 + i * 1500 * slope] }); for (const x of [0, 9000]) tx.addMember({ type: 'beam', profile: 'W16x31', position: 'top', start: [x, 0, 4000], end: [x, 7500, 4000 + 7500 * slope] }); tx.addCover({ kind: 'deck', shape: 'B', label: '22', t: 0.749, deck, plane: { o: [0, 0, 4000], u: [1, 0, 0], s: [0, 1 / q, slope / q] }, outline: [[0, 0], [9000, 0], [9000, 7500 * q], [0, 7500 * q]], open: [{ kind: 'hole', u: 3000, s: 3000, ...open }] }); }); return m; };
await part('one on a slope says as much', () => {
  const on = (m, o = {}) => setOf(m, { paper: 'A3', ...o }).sheets.filter((s) => s.id.startsWith('cover:')), flat = (L) => all(L).join(' ').replace(/ +/g, ' '), deck = { places: [0, 300, 600, 914.4], support: 'weld', side: 'screw', sideEvery: 600 };
  for (const l of LANGS) { speak(l); const m = sloped(0.02, deck), L = on(m), T1 = flat(L), M = [...built(m).covers.values()][0]; for (const [k, v] of [['deck.unchecked'], ['cdwg.fix.pattern', { p: '0, 300, 600, 914' }], ['deck.plan.every', { d: '600' }], ['deck.treat.framed'], ['deck.plan.count', { what: t('clist.use.support'), n: M.fix.support.n }], ['deck.plan.along', { n: 2 }]]) ok(T1.includes(t(k, v)), l + ': ' + k, all(L)); ok(T1.includes('L3x3x1/4'), l + ': the note of the opening'); ok(!T1.includes(t('cdwg.fix.side', { d: '600' })) && !T1.includes(t('cover.note')) && !T1.includes(t('cdwg.fix.none')), l + ': nothing of a roof of sheets'); eq([L.flatMap(over), L.flatMap(offSheet)], [[], []], l + ': no word over another'); } speak('en');
  ok(flat(on(sloped(0.02))).includes(t('deck.nofix')) && flat(on(sloped(0.02, {}, { w: 300, h: 300 }))).includes(t('deck.plan.untreated')), 'what nobody gave is said to be so'); const tag = (o) => on(sloped(0.02, deck, o)).map((s) => s.hash)[0]; ok(tag({ w: 1800, h: 1900, treat: 'framed' }) !== tag({ w: 1800, h: 1900, treat: 'bars' }), 'another treatment is another drawing');
  for (const slope of [0.005, 0.0095]) { const s = plans(setOf(sloped(slope, deck), { paper: 'A1' }))[0], dash = s.items.filter((i) => i.vw === 'deck' && i.k === 'path' && i.w === 0.18 && i.dash); ok(new Set(dash.flatMap((i) => i.pts).filter((p, j, q) => j % 2 === 0 && Math.abs(q[j][1] - q[j + 1][1]) < 0.01).map((p) => p[1].toFixed(1))).size >= 6, slope * 100 + ' %: all its beams are on the plan, the last ones too'); }
});

await part('an opening in the middle of the only strip', () => {
  for (const [L, B, w, h] of [[6000, BAY, 1200, 1200], [BAY, BAY, 1200, 1200], [6000, 8000, 1500, 1500], [BAY, BAY, 5200, 5200]]) for (const units of ['mm', 'ftin']) for (const paper of ['A4', 'A3']) { const P = plans(setOf(floor([[0, 0, L, B, { slab: { open: [{ x: 0, y: 0, w, h }] } }]]), { paper, dims: { units } })), id = [L, B, w, paper, units].join(' '); ok(P.length > 0, id + ': it is drawn'); eq([P.flatMap(over), P.flatMap(offSheet)], [[], []], id + ': no word over another'); }
});
await part('what a line to a strip says', () => {
  // 9429 wide: the last strip has 285 left, less than one rib, so the sheet goes back two ribs: 285 + 609.6 = 894.6 wide
  const m = floor([[0, 0, BAY, BAY + 285]]), P = plans(setOf(m, { paper: 'A1' })), T1 = all(P), d = t('deck.plan.over', { d: '610' }); ok(T1.some((x) => x.includes(t('deck.plan.ripped', { w: '895' })) && x.includes(d)), 'a strip that lies over its neighbour says so', T1.filter((x) => /895|610/.test(x)));
  const Cl1 = Cl.coverTables({ state: m.state, built: built(m) })[0].notes; ok(Cl1.some((x) => x === t('clist.note.deck-over', { list: 'DK2' })), 'and the list of sheets names it', Cl1); ok(!Cl.coverTables({ state: SCENES.bay().state, built: built(SCENES.bay()) })[0].notes.some((x) => x.includes('DK')), 'only where there is one');
  const F = all(plans(setOf(m, { paper: 'A1', dims: { units: 'ftin' } }))); ok(F.some((x) => x.includes('0.0295"')) && !F.some((x) => /\d mm\b/.test(x)), 'in feet and inches nothing is in millimetres', F.filter((x) => /\d mm\b|0\.02/.test(x)));
});
await part('welds are not bought', () => {
  const m = SCENES.two(), b = built(m), X = { state: m.state, built: b }, T0 = Cl.coverTables(X)[0], row = (w) => T0.screws.find((r) => r[0] === t('deck.fix.' + w)); eq([row('weld')[3], row('weld')[2] === row('weld')[4]], ['0', true], 'no spares for a weld'); ok(Number(row('screw')[3]) > 0, 'there are for the screws', row('screw')); eq([T0.fixing, T0.screws[0][0]], [t('clist.fasteners'), t('clist.s.fastener')], 'and they are not called screws');
  ok(T0.notes.includes(t('deck.unchecked')) && !T0.notes.includes(t('cover.note')), 'of a floor it is not said that nobody checked the wind', T0.notes);
});
await part('two parts of one slab', () => {
  const m = floor([[0, 0, BAY, BAY, { slab: { open: [{ x: 0, y: 0, w: 1200, h: 1000 }] } }]]), M = [...built(m).covers.values()][0], r = Pl.divide(M, M.laid.pieces.find((p) => p.notches.length).u1); m.change('d', (tx) => { tx.editCover(M.id, r.patch); tx.addCover(r.more); }); eq(all(plans(setOf(m, { paper: 'A1' }))).filter((x) => x === '1200 x 1000').length, 1, 'the opening that the cut goes through has its words once');
});
await part('the small arrows of a band', () => {
  for (const [name, make] of Object.entries(SCENES)) for (const paper of ['A4', 'A3']) for (const s of plans(setOf(make(), { paper }))) { const heads = s.items.filter((i) => i.k === 'path' && i.fill && i.closed && i.vw === 'deck' && i.pts.length === 3), W1 = s.items.filter((i) => i.k === 'text' && i.s.trim()).map((i) => [i.s, corners(i)]); const bad = heads.flatMap((h) => W1.filter(([, c]) => h.pts.some((p) => inQuad(c, p))).map(([x]) => x)); eq(bad, [], [name, paper, s.number].join(' ') + ': no word over an arrow'); }
});
function inQuad(Q, p) { const d = [0, 1, 2, 3].map((i) => { const a = Q[i], b = Q[(i + 1) % 4]; return (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]); }); return d.every((v) => v > 1e-6) || d.every((v) => v < -1e-6); }

await part('each paper', () => {
  const on = (m, paper) => plans(setOf(m, { paper })).map((s) => [s.number, s.scale]), two = SCENES.two(), bay = SCENES.bay(); eq([on(bay, 'A1').length, on(two, 'A1').length], [1, 1], 'A1: one sheet'); ok(Number(on(bay, 'A3')[0][1].split(':')[1]) <= 100, 'A3: to 1:100', on(bay, 'A3')); eq(on(bay, 'A4').map((q) => q[0]), ['DP-01', 'DP-01.2'], 'A4: the plan, and tables and sections on their own'); const A = plans(setOf(two, { paper: 'A4' })); eq(A.slice(0, 3).map((s) => s.coverMarks.length > 0), [false, true, true], 'A4, two decks: a key plan, then each alone', A.map((s) => [s.number, s.title])); ok(A.length >= 4, 'then the lists');
  const big = floor([[0, 0, 30000, 24000], [30000, 0, 30000, 24000]], { step: 3000 }), B = plans(setOf(big, { paper: 'A3' })); ok(B.length >= 4 && B[0].coverMarks.length === 0, 'A3, too large for 1:100: a key plan', B.map((s) => [s.number, s.scale])); eq([...new Set(B.flatMap((s) => s.coverMarks))].sort(), Kc.coverMarks(big.state, built(big)).rows.map((k) => k.mark).sort(), 'all its marks are on them'); eq(new Set(B.map((s) => s.number)).size, B.length, 'each has its number');
  // what has no place is named
  const tiny = plans(setOf(floor([[0, 0, 60000, 30000]], { step: 1500 }), { paper: 'A4' })), lost = all(tiny).join(' '); eq(tiny.flatMap(over), [], 'a large floor on A4'); ok(lost.includes(t('cdwg.no-room', { list: '§' }).split('§')[0].trim().split(' ').slice(0, 3).join(' ')) || all(tiny).some((x) => x.startsWith('DK1  ')), 'it is written, or named in the note');
});

await part('no other drawing changes', () => {
  const m = SCENES.two(), all1 = setOf(m), b = Bu.build(m.state), bare = new Md.Model({ ...m.state, covers: undefined }), old = Dr.drawingSet(bare.state, b, marksOf(b), {}), rest = all1.sheets.filter((s) => !s.id.startsWith('deck:')); eq(rest.map((s) => [s.id, s.number, s.hash]), old.sheets.map((s) => [s.id, s.number, s.hash]), 'the same numbers and the same sheets as without decks');
});

await part('it follows the slab', () => {
  const m = SCENES.bay(); m.change('r', (tx) => tx.addCover({ kind: 'roof', shape: 'R101', plane: { o: [0, 30000, 5000], u: [1, 0, 0], s: [0, 0.8, 0.6] }, outline: [[0, 0], [5000, 0], [5000, 4000], [0, 4000]] })); const refs = () => setOf(m).sheets.map((s) => [s.id, s.hash, texts(s).filter((x) => /\b[0-9A-F]{8}\b/.test(x)).join()]), a = refs(), el = m.state.rc.elements[0]; m.change('g', (tx) => tx.updateRc(el.id, { t: el.t + 20, z: el.z + 20 })); const b = refs(), other = a.filter(([id], i) => a[i][1] !== b[i][1]).map(([id]) => id);
  eq(other, ['deck:' + m.state.covers[0].id], 'a thicker slab, its underside where it was: only the plan of its deck is another'); ok(a.at(-1)[2] && a.at(-1)[2] !== b.at(-1)[2], 'and so is its ref', [a.at(-1), b.at(-1)]);
});

await part('issued marks stay', () => {
  const m = SCENES.bay(), S = plans(setOf(m, { paper: 'A1' })), kept = Kc.keptCovers(m.state, built(m), S); eq(kept.map((k) => k.m), ['DK1'], 'the plan keeps its marks'); m.change('keep', (tx) => { tx.s.keptMarks = [...(tx.s.keptMarks || []), ...kept]; });
  const was = m.state.covers[0]; m.change('more', (tx) => { const id = tx.addRc({ kind: 'slab', x: 40000, y: 6000, z: Z, L: 12000, B: BAY, t: T, bot: { on: false } }); tx.addCover({ ...Ds.deckFor(m.state, built(m), was.on.slab, { shape: 'C3', label: '22', t: was.t }), on: { slab: id }, start: 0 }); }); const of = Kc.coverMarks(m.state, built(m)).rows.map((k) => [k.mark, k.len]); eq(of.find((q) => q[0] === 'DK1'), ['DK1', 9144], 'longer sheets, which would come first, get another', of); ok(of.length > 1, 'there are more', of);
});

await part('the studs of a beam stay', () => {
  const m = SCENES.bay(), deck = m.state.covers[0], beam = m.state.members[1].id, same = () => JSON.stringify(m.state.members); m.change('s', (tx) => tx.updateMember(beam, { studs: { d: 19, length: 125, rows: 1, mode: 'uniform', spacing: 300, e1: 150, e2: 150 } })); ok(!!m.state.members.find((x) => x.id === beam).studs, 'it has studs'); const was = same(); m.change('d', (tx) => tx.removeCovers([deck.id])); eq(same(), was, 'when the deck goes'); m.undo(); eq(same(), was, 'and when it comes');
});

await part('in the view', async () => {
  const THREE = await import('three'), { CoverLayer } = await load('cover/cover-view.js'), m = SCENES.bay(); m.change('r', (tx) => tx.addCover({ kind: 'deck', shape: 'B', label: '22', plane: { o: [0, 30000, 5000], u: [0, -1, 0], s: [1, 0, 0] }, outline: [[0, 0], [9000, 0], [9000, 6000], [0, 6000]] }));
  const mats = Object.fromEntries(['pick', 'cover', 'pickLine', 'edge', 'pickGlass', 'markFill', 'markLine'].map((k) => [k, new THREE.Material()])), view = { scene: new THREE.Scene(), mats, selection: [], built: built(m), hiddenPhases: new Set(), off: null, render() {} }, L = new CoverLayer(view, 0.001); L.sync(); const [a, b] = m.state.covers.map((w) => L.items.get(w.id)), z = (it) => new THREE.Vector3(0, 0, 0).applyMatrix4(it.group.matrix).z;
  near(z(a), Z - T, 'under a slab the sheets begin where the concrete does'); near(z(b), 5005, 'others a little off the steel, as always'); eq([a.arrow.visible, b.arrow.visible], [false, false], 'no arrow until it is selected'); view.selection = [{ kind: 'cover', id: a.made.id }]; L.lit(); eq([a.arrow.visible, b.arrow.visible, a.arrow.material === mats.pickLine], [true, false, true], 'then it says which way the ribs go');
  const p = a.arrow.geometry.getAttribute('position'), v = [0, 1].map((i) => new THREE.Vector3().fromBufferAttribute(p, i).applyMatrix4(a.group.matrix)); near(Math.abs(v[1].x - v[0].x), BAY * 0.6, 'along them', 1); near(v[1].y - v[0].y, 0, 'and not across', 0.01); L.show([b.made]); ok(L.shown[0].arrow.visible, 'a preview has one at once'); L.show([]);
});

await part('in good time', () => {
  const m = floor([[0, 0, 30480, 30480, { slab: { open: Array.from({ length: 40 }, (_, i) => ({ x: -13000 + (i % 8) * 3600, y: -10000 + Math.floor(i / 8) * 4800, w: 300, h: 300 })) } }]], { rot: 37, step: 3048, grid: false }), b = built(m), [f] = Dd.floorsOf(m.state, b), t0 = performance.now(), S = Dr.withSheet({ paper: 'A1' }, () => Dd.deckSheets(Dr.KIT, m.state, b, f, 0)), ms = performance.now() - t0; ok(S.length >= 1 && ms < 4000, '30 x 30 m, turned, 40 openings', Math.round(ms));
});

console.log(`test-detailcraft-deck-sheet: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
