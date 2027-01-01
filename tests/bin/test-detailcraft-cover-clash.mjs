#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-cover-clash.mjs — the sheets, trims, gutters and downspouts of roofs, walls and decks in the clash check (cover/cover-clash.js): whole buildings give nothing that is not there, and what is put through a sheet
 * on purpose is found; what touches or presses it from one side is not; what holds it is never told; how few pairs come as far as the ribs; and a project without sheets, which stays as it was. Invented examples only.
 *   node bin/test-detailcraft-cover-clash.mjs [--build dev]
 */
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), arg = (k) => { const i = process.argv.indexOf(k); return i < 0 ? null : process.argv[i + 1]; };
const APP = process.env.DETAILCRAFT_APP || path.join(ROOT, 'public_html/assets/apps/detailcraft', arg('--build') || 'dev'), load = (f) => import(pathToFileURL(path.join(APP, f)).href), I = await load('i18n.js');
I.init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
let pass = 0, fail = 0;
const say = (v) => String(typeof v === 'string' ? v : JSON.stringify(v)).slice(0, 500), ok = (c, m, x = '') => { if (c) pass++; else { fail++; console.log('FAIL ' + m + (x === '' ? '' : ' — ' + say(x))); } };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m, say(a) + ' vs ' + say(b)), near = (a, b, m, tol = 0.0001) => ok(Math.abs(a - b) <= tol, m, `${a} vs ${b} (tol ${tol})`);
const part = async (name, fn) => { try { await fn(); } catch (e) { ok(false, name + ': ' + String(e.stack).split('\n').slice(0, 4).join(' | ')); } };
const Md = await load('model.js'), { build } = await load('build.js'), { putGen } = await load('gen-make.js'), { coversMade } = await load('cover/cover-build.js'), { putSheets } = await load('cover/form-sheets.js'), { rcBuild } = await load('rc-detail.js'), De = await load('cover/deck.js'), Cc = await load('cover/cover-clash.js'), { pieceId } = await load('cover/marks.js'), { pointAt } = await load('cover/cover-rec.js');
const Ru = await load('clash-rules.js'), { ourPieces } = await load('clash-mesh.js'), { runNow } = await load('clash-run.js'), It = await load('clash-items.js'), { solid } = await load('clash-dist.js'), { readRefModel } = await load('rmod-read.js'), { sampleModel } = await load('sample.js'), { markParts } = await load('marks.js');
const look = (m) => { const b = build(m.state); b.covers = coversMade(m.state, b); if (m.state.rc) b.rc = rcBuild(m.state); return b; };
const hall = (rec = {}, want = {}, more) => { const m = new Md.Model({ ...Md.starterState('Hall'), uid: '0123456789abcdef' }); m.change('b', (tx) => { const id = putGen(tx, { rec: { kind: 'portal', bays: '4x6000', ends: 'both', ...rec }, tr: I.t }).id; putSheets(tx, id, { on: { roof: true, side: true, end: true }, trims: true, gutters: true, fields: { t: 0.5 }, ...want }); more?.(tx); }); return { m, b: look(m) }; };
const again = (H, fn) => { const m = new Md.Model(JSON.parse(JSON.stringify(H.m.state))); m.change('x', fn); return { m, b: look(m) }; };
const run = (H, rules = Ru.firstRules(H.m.state), more = {}) => runNow({ state: H.m.state, built: H.b, rules, ...more }), COVERS = Ru.COVER_RULES.filter((r) => !r.off), sheets = (H) => [...H.b.covers.values()].reduce((s, c) => s + c.laid.pieces.length, 0), told = (q) => q.items.map((x) => x.a.key + '~' + x.b.key);
const R = (a, b, gap = 5, kind = 'touch') => ({ id: 'r', kind, a, b, gap }), tube = (tx, start, end, profile = 'HSS4x4x1/4') => tx.addMember({ type: 'beam', profile, position: 'middle', start, end });
const BOX = [[0, 1, 2], [0, 2, 3], [4, 6, 5], [4, 7, 6], [0, 4, 5], [0, 5, 1], [1, 5, 6], [1, 6, 2], [2, 6, 7], [2, 7, 3], [3, 7, 4], [3, 4, 0]], corners = ([a, b, c], [d, e, f]) => [[a, b, c], [d, b, c], [d, e, c], [a, e, c], [a, b, f], [d, b, f], [d, e, f], [a, e, f]];
const box = (lo, hi) => { const S = solid(corners(lo, hi).flat(), BOX.flat()); return { key: 'box', group: 'ref', box: { lo, hi }, solid: () => S }; };
const H0 = hall(), steelRule = [R('sheets', 'steel')];

await part('buildings', () => {
  const F = { rolled: [H0, 138], tapered: [hall({ build: 'tapered' }), 0], trusses: [hall({ build: 'truss' }), 0], 'two spans': [hall({ spans: '2x15000' }), 212], 'braced, haunched': [hall({ rb: '1', wb: '1', sag: 1, haunchD: 300 }), 0], 'doors and a window': [hall({ girt: '8CS2.5x070', purlin: '8CS2.5x070', doors: 'L2 4000x4200; R1 1000x2100; R3 1200x900+1200; F1 3000x3000' }), 0] };
  for (const [k, [H, n]] of Object.entries(F)) { const q = run(H, COVERS); eq(told(q), [], k + ': nothing'); if (n) eq(sheets(H), n, k + ': sheets'); ok(q.checked.find((c) => c.rule === 'sheets-steel').near > 100, k + ': looked at', q.checked); }
  const c = run(hall({ can: 1500 }), COVERS); eq(c.items.length, 10, 'a canopy: its ten brackets go through the wall'); ok(c.items.every((x) => x.through && x.d === 0), 'and say so');
});

await part('put in on purpose', () => {
  const up = again(H0, (tx) => tube(tx, [5000, 3100, 5000], [5000, 3100, 8000])), q = run(up, COVERS); eq(q.items.length, 2, 'a tube up through the roof, at the lap of two sheets'); ok(q.items.every((x) => x.through), 'through');
  for (const x of q.items) { near(x.at[0], 5000, 'where: along', 60); near(x.at[1], 3100, 'across', 60); ok(x.at[2] > 6300 && x.at[2] < 6800, 'at the roof', x.at); }
  eq(run(again(H0, (tx) => tube(tx, [5000, 1000, 6450], [5000, 5000, 6450])), COVERS).items.length, 0, 'one that touches from below');
  eq(run(again(H0, (tx) => tube(tx, [-400, 1000, 3000], [-400, 5000, 3000])), COVERS).items.length, 5, 'one along the wall, in it');
  const slab = run(again(H0, (tx) => tx.addRc({ kind: 'slab', x: 7500, y: 12000, z: 3000, L: 17000, B: 25000, t: 150 })), COVERS), by = (r) => slab.checked.find((c) => c.rule === r).found; eq([by('sheets-concrete'), by('gutters-concrete')], [59, 4], 'a floor out through the walls');
  const col = run(again(H0, (tx) => tx.addRc({ kind: 'column', x: 5000, y: 3100, z0: 0, z1: 9000, w: 400, d: 400 })), COVERS); ok(col.items.length >= 1 && col.items.every((x) => x.rule === 'sheets-concrete'), 'a concrete column up through the roof', told(col));
  const pipe = { r: { id: 'rm-1', name: 'pipe.obj', kind: 'obj', mark: 'x', hash: '', k: 1, up: 'z', b: [0, 0, 0], p: [0, 0, 0], q: [0, 0, 0, 1], opacity: 1 }, flat: readRefModel(new TextEncoder().encode('o Pipe\n' + corners([4900, 3050, 4000], [5000, 3150, 9000]).map((p) => 'v ' + p.join(' ') + '\n').join('') + BOX.map((f) => 'f ' + f.map((i) => i + 1).join(' ') + '\n').join(''))) };
  const r = run(H0, COVERS, { models: [pipe] }); ok(r.items.length >= 1 && r.items.every((x) => x.rule === 'sheeting-ref' && x.through), 'a pipe of another trade', told(r));
  const c = run(up, [R('sheets', 'steel', 30, 'clear')]); ok(c.items.length >= 2, 'as a clearance it is found too', c.checked);
});

await part('a sheet and a block', () => {
  const flat = (legs) => { const m = new Md.Model(Md.emptyState('Flat')); m.change('a', (tx) => { const shape = tx.addCoverShape({ name: 'Folded', source: 'A paper', use: ['roof'], form: 'free', lapped: 1, legs }); tx.addCover({ kind: 'roof', plane: { o: [0, 0, 0], u: [1, 0, 0], s: [0, 1, 0] }, outline: [[0, 0], [1000, 0], [1000, 3000], [0, 3000]], shape, t: 0.5, over: { eave: 0, ridge: 0, side: 0 } }); }); const H = { m, b: look(m) }; return ourPieces(m.state, H.b).list.find((p) => p.sheet); };
  const meets = (p, lo, hi) => !!Cc.sheetMeets(p, box(lo, hi), R('sheets', 'ref')), F = flat([[40, 0], [30, 90], [60, 0], [30, -90], [170, 0], [30, 90], [60, 0], [30, -90], [170, 0], [30, 90], [60, 0], [30, -90], [40, 0]]), [a, b] = [F.box.lo, F.box.hi], z = a[2], x = a[0] + 160;   // in the middle of a flat part 170 wide, between ribs of 30
  eq([-3, 4, 6].map((h) => meets(F, [x, 1000, z - 20], [x + 50, 1100, z + h])), [false, false, true], 'under it, 4 over it, 6 over it'); eq([-4, -6].map((h) => meets(F, [x, 1000, z + h], [x + 50, 1100, z + 20])), [false, true], 'and from above');
  eq([meets(F, [b[0] - 4, 1000, z - 20], [b[0] + 50, 1100, z + 20]), meets(F, [b[0] - 8, 1000, z - 20], [b[0] + 50, 1100, z + 20])], [false, true], 'at its side: 4 in, 8 in'); eq([meets(F, [x, b[1] - 4, z - 20], [x + 50, b[1] + 50, z + 20]), meets(F, [x, b[1] - 8, z - 20], [x + 50, b[1] + 50, z + 20])], [false, true], 'and at its end');
  const row = {}; Cc.sheetMeets(F, box([x, 1000, z + 30], [x + 50, 1100, z + 60]), R('sheets', 'ref'), row); eq(row.ribs, 0, 'what is away from it does not come as far as the folds');
  near(F.size[3], (b[0] - a[0] + Math.round((b[0] - a[0]) / 270) * 60) * (b[1] - a[1]) * 0.5, 'its volume is its area by its thickness', 100000); ok(!F.open, 'and it is not said to be torn');
});

await part('what is meant to touch', () => {
  const list = ourPieces(H0.m.state, H0.b).list, s = list.find((p) => p.group === 'sheets' && p.wall), roof = list.find((p) => p.group === 'sheets' && !p.wall), part = list.find((p) => p.group === 'members' && s.on.has(p.member)), bare = list.find((p) => p.group === 'members' && ![...H0.b.covers.values()].some((c) => c.supports.some((q) => (q.ids || [q.id]).includes(p.member))));
  eq([Cc.meantToMeet(s, part, H0.b), Cc.meantToMeet(part, s, H0.b), Cc.meantToMeet(s, bare, H0.b), Cc.meantToMeet(s, roof, H0.b), Cc.meantToMeet(s, { group: 'footings', box: part.box }, H0.b)], [true, true, false, true, false], 'its girts, and other surfaces');
  const plate = (t) => { const foot = s.box.lo[2], box = { lo: [s.box.lo[0], s.box.lo[1], foot - 1], hi: [s.box.hi[0], s.box.hi[1], foot + t] }, id = [...H0.b.byId.values()].find((p) => p.attachTo)?.id; return Cc.meantToMeet(s, { group: 'plates', part: id, member: 'none', box }, H0.b); }; eq([plate(10), plate(25), plate(30)], [true, true, false], 'a base plate at the foot of a wall: 10, 25 and 30 over it');
  const gutter = list.find((p) => p.group === 'gutters'); ok(!Cc.meantToMeet(gutter, part, H0.b), 'a gutter has no such thing');
});

await part('deck', () => {
  const floor = (slab = {}, dir = 0) => { const m = new Md.Model({ ...Md.emptyState('Deck'), uid: '0123456789abcdef' }); let s; m.change('a', (tx) => { for (const x of [0, 3048, 6096, 9144]) tx.addMember({ type: 'beam', profile: 'W16x31', position: 'top', start: [x, 0, 3834.9], end: [x, 9144, 3834.9] }); s = tx.addRc({ kind: 'slab', x: 4572, y: 4572, z: 4000, L: 9144, B: 9144, t: 165.1, bot: { on: false }, ...slab }); }); m.change('d', (tx) => { const F = De.slabFace(m.state.rc.elements.find((e) => e.id === s), { deck: { dir } }); tx.addCover({ kind: 'deck', on: { slab: s }, was: { plane: F.plane, outline: F.ring }, shape: 'C3', t: 0.749, label: '22', deck: { dir } }); }); return { m, b: look(m) }; };
  const D = floor(), rules = [R('sheets', 'steel'), { ...R('sheets', 'concrete'), id: 'c' }]; for (const [k, H] of [['along', D], ['across', floor({}, 90)], ['by points', floor({ x: 0, y: 0, outline: [[0, 0], [9144, 0], [7144, 9144], [0, 9144]] })]]) { const q = run(H, rules); eq(told(q), [], k + ': on its beams and in its slab'); ok(q.checked.every((c) => c.near > 0), 'they were near', q.checked); }
  const other = run(again(D, (tx) => tube(tx, [4500, 4000, 3600], [4500, 4000, 4300])), rules); ok(other.items.length >= 1 && other.items.every((x) => x.through), 'a post up through it', told(other));
  const up = (type, more = {}) => again(D, (tx) => { for (const [x, y] of [[4500, 4000], [1500, 7000]]) tx.addMember({ type, profile: 'W10x49', position: 'middle', start: [x, y, 0], end: [x, y, 8000], ...more }); }), COL = run(up('column'), [...rules, Ru.DEFAULT_RULES.find((r) => r.id === 'steel-concrete')]); eq(COL.items.filter((x) => x.a.sheet || x.b.sheet).length, 0, 'the columns of steel that go on up are not told: the deck is cut round them'); eq(COL.items.length, 2, 'the slab still tells each of them, as before', told(COL));
  ok(run(up('brace'), rules).items.length >= 2, 'the same steel that is no column is'); const onRoof = run(again(H0, (tx) => tx.addMember({ type: 'column', profile: 'W10x49', position: 'middle', start: [5000, 3100, 0], end: [5000, 3100, 9000] })), steelRule); ok(onRoof.items.length >= 1, 'and so is a column up through a roof', told(onRoof));
  const two = run(again(D, (tx) => tx.addRc({ kind: 'column', x: 4500, y: 4000, z0: 0, z1: 6000, w: 300, d: 300 })), rules); ok(two.items.length >= 1, 'the concrete of something else is told', told(two));
});

await part('one piece for each element, with the key of its GlobalId', () => {
  const list = ourPieces(H0.m.state, H0.b, { marks: markParts(H0.b) }).list.filter((p) => p.ref?.kind === 'cover'), want = []; for (const m of H0.b.covers.values()) { want.push(...m.laid.pieces.map((p) => 'cover' + pieceId(m, p)), ...m.trims.filter((q) => q.n).map((q) => 'cover' + m.id + '.' + q.key)); for (const g of m.gutters || []) { g.parts.forEach((_, i) => want.push('cover' + m.id + '.' + g.key + '/' + (i + 1))); for (const d of g.downs) d.legs.forEach((_, i) => want.push('cover' + m.id + '.' + d.key + '/' + (i + 1))); } }
  const keys = list.map((p) => p.key); eq(new Set(keys).size, keys.length, 'none twice'); const w = new Set(want), k = new Set(keys); eq([...w].filter((q) => !k.has(q)).concat([...k].filter((q) => !w.has(q))), [], 'the same set'); ok(list.every((p) => p.name && p.mark), 'each has its name and its mark', list.find((p) => !p.name || !p.mark)?.key);
  for (const p of list.filter((q, i) => i % 9 === 0)) { const { pos } = p.mesh(); let out = 0; for (let i = 0; i < pos.length; i++) out = Math.max(out, p.box.lo[i % 3] - pos[i], pos[i] - p.box.hi[i % 3]); ok(out < 0.01, p.key + ': its body is in its box', out); }
  const g = run(H0, [R('gutters', 'gutters')]); eq(g.items.length, 0, 'the parts of a gutter are not told of each other');
});

await part('two thousand sheets', () => {
  const B = hall({ spans: '24000', bays: '30x6000', h: 7000 }, { fields: { t: 0.5, shape: 'PBR', max: 6000 } }), q = run(B, steelRule), c = q.checked[0]; ok(sheets(B) > 2000, 'so many', sheets(B)); eq([q.items.length, c.ribs], [0, 0], 'no pair comes as far as the ribs'); ok(c.near > 5000, 'of those that are near', c);
});

await part('rules', () => {
  const S = sampleModel(), built = build(S.state), first = Ru.firstRules(S.state); eq(first.filter((r) => Ru.COVER_GROUPS.includes(r.a) || Ru.COVER_GROUPS.includes(r.b)), [], 'without sheets nobody is asked about them'); ok(!ourPieces(S.state, built).list.some((p) => Ru.COVER_GROUPS.includes(p.group)), 'and there are no such pieces');
  const f = Ru.firstRules(H0.m.state); ok(Ru.COVER_RULES.every((r) => f.some((q) => q.id === r.id)), 'with sheets they are there'); eq(Ru.COVER_RULES.filter((r) => r.off).map((r) => r.id), ['sheets-bolts', 'trims-steel', 'trims-bolts', 'sheets-generic'], 'and these are off'); eq(Ru.cleanRules(Ru.COVER_RULES).list.length, Ru.COVER_RULES.length, 'each is a good rule');
  eq([Ru.usesCoverRules(H0.m.state), Ru.usesCoverRules({ clashRules: [Ru.COVER_RULES[0]] }), Ru.usesCoverRules({ clashRules: Ru.DEFAULT_RULES })], [false, true, false], 'a file says so only when they are stored');
  const q = run(again(H0, (tx) => tube(tx, [5000, 3100, 5000], [5000, 3100, 8000])), steelRule).items[0]; ok(/clash\.through|through the sheet/.test(It.sayWhat(q)), 'words in place of a depth', It.sayWhat(q));
});

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
