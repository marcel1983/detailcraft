#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-walls-joined.mjs — a curved concrete wall (rc/wall-arc.js) and walls of block (mas/) in one project: the versions of the file, the session and the clipboard, undo, copying, two windows at once, a copy
 * brought back, comparing, the lists, what the pointer, a window and a zone find, the clash check, the IFC file and back, the older copy, and a concrete code that is not known. Invented examples only.
 *   node bin/test-detailcraft-walls-joined.mjs [--build dev]
 * And confined walls (mas/confined.js) with both: the highest number, and one that is made confined in a copy.
 * The curved one: R 4000 at the center line, a quarter of a circle, 250 thick, 3000 high, a door of 900 x 2100. The one of block: 5990 long, 9000 to the north of it.
 */
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { Node } from './small-page.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), bi = process.argv.indexOf('--build');
const APP = process.env.DETAILCRAFT_APP || path.join(ROOT, 'public_html/assets/apps/detailcraft', bi >= 0 ? process.argv[bi + 1] : 'dev'), load = (f) => import(pathToFileURL(path.join(APP, f)).href), I = await load('i18n.js'), t = I.t;
I.init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
process.env.HISTORY_VERIFY = '1';
let pass = 0, fail = 0;
const say = (v) => String(typeof v === 'string' ? v : JSON.stringify(v)).slice(0, 600), ok = (c, m, x = '') => { if (c) pass++; else { fail++; console.log('FAIL ' + m + (x === '' ? '' : ' — ' + say(x))); } };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m, say(a) + ' vs ' + say(b)), near = (a, b, m, tol = 0.05) => ok(Math.abs(a - b) <= tol, m, `${a} vs ${b}`);
const part = async (name, fn) => { try { await fn(); } catch (e) { ok(false, name + ': ' + String(e.stack).split('\n').slice(0, 5).join(' | ')); } }, thrown = (f) => { try { f(); return null; } catch (e) { return e.message; } };
const copy = (x) => JSON.parse(JSON.stringify(x)), plain = (x) => JSON.stringify(x, (k, v) => (v instanceof Map ? [...v] : v instanceof Set ? [...v] : v));
const Md = await load('model.js'), Lv = await load('live.js'), Cl = await load('clipboard.js'), Cj = await load('central-join.js'), Cd = await load('cmp-diff.js'), Cw = await load('cmp-words.js'), Ol = await load('older-copy.js'), Ru = await load('clash-rules.js'), { runNow } = await load('clash-run.js'), { build } = await load('build.js'), Mk = await load('marks.js'), Rd = await load('rc-detail.js'), Rb = await load('rebar.js'), Li = await load('mas/mas-list.js'), D = await load('drawings.js'), Pu = await load('rc-place-ui.js'), Ui = await load('rc-ui.js'), Gw = await load('gwall.js');

const C = 8000 * Math.SQRT1_2, H = 4000 * (1 - Math.SQRT1_2), CROWN = [C / 2, H], DOOR = { at: 2000, sill: 0, w: 900, h: 2100 }, ARC = (o = {}) => ({ kind: 'wall', name: 'M-1', a: [0, 0], b: [C, 0], rise: H, z0: 0, z1: 3000, t: 250, cover: 40, faces: 2, u: { bar: '#4', s: 300 }, v: { bar: '#5', s: 300 }, open: [DOOR], ...o });
const BLOCK = (o = {}) => ({ a: [0, 9000], b: [5990, 9000], z0: 0, z1: 2400, piece: { l: 390, h: 190, t: 120 }, open: [{ kind: 'window', at: 1990, sill: 800, w: 1210, h: 1200 }], ...o });
/** A project with these walls: arcs, then those of block. */
const site = (arcs = [ARC()], blocks = [BLOCK()]) => { const m = new Md.Model({ ...Md.emptyState('x'), uid: '0123456789abcdef' }), a = [], w = []; m.change('levels', (tx) => tx.setLevels([{ name: 'Ground', z: 0 }, { name: 'Roof', z: 3000 }])); if (arcs.length) m.change('arc', (tx) => { for (const q of arcs) a.push(tx.addRc(q)); }); if (blocks.length) m.change('block', (tx) => { for (const q of blocks) w.push(tx.addMasonry(q)); }); return { m, a, w, arc: (i = 0) => m.state.rc.elements.find((e) => e.id === a[i]), block: (i = 0) => m.state.masonry?.find((e) => e.id === w[i]) }; };
const ver = (m) => JSON.parse(m.toJSON()).version, full = (state) => { const built = build(state); built.rc = Rd.rcBuild(state); const marks = Mk.markParts(built); marks.footingMark = Mk.markFootings(state.footings || []); return { state, built, marks, schedule: Rd.mergeSchedule(Rb.bendingSchedule([]), built.rc) }; }, refs = (S) => [{ kind: 'rc', id: S.a[0] }, { kind: 'masonry', id: S.w[0] }];

await part('the file', () => {
  const none = site([], []), A = site([ARC()], []), B = site([], [BLOCK()]), S = site(); ok(ver(none.m) < 76, 'without them as before', ver(none.m)); eq([ver(B.m), ver(A.m), ver(S.m), Md.VERSION_LAST], [76, 77, 77, 78], 'block 76, curved 77, both the higher; 78 is that of confined ones');
  const r = new Md.Model(), said = r.load(S.m.toJSON()).warnings; eq(said, [], 'opens without a word'); eq(r.toJSON(), S.m.toJSON(), 'and is saved the same'); eq([r.state.rc.elements, r.state.masonry], [S.m.state.rc.elements, S.m.state.masonry], 'with both walls');
  for (const v of [Md.VERSION_LAST + 1, ...Md.NOT_HERE]) ok(thrown(() => Md.readModel({ ...JSON.parse(S.m.toJSON()), version: v })), 'version ' + v + ' is refused'); ok(!Md.NOT_HERE.some((v) => v === 76 || v === 77), 'neither of the two is');
  const both = S.m.toJSON(); S.m.change('d', (tx) => tx.removeMasonry([S.w[0]])); eq([ver(S.m), S.m.toJSON().includes('"masonry"')], [77, false], 'without the block the curved one still says so'); S.m.undo(); eq(S.m.toJSON(), both, 'undone'); S.m.change('d', (tx) => tx.updateRc(S.a[0], { rise: 0 })); eq(ver(S.m), 76, 'and made straight, the block does');
  S.m.change('d', (tx) => tx.removeMasonry([S.w[0]])); ok(ver(S.m) < 76, 'with neither it is as before', ver(S.m));
});

await part('undo and redo', () => {
  const S = site(), at = [S.m.toJSON()], go = (fn) => { S.m.change('x', fn); at.push(S.m.toJSON()); }; go((tx) => tx.updateRc(S.a[0], { rise: 900 })); go((tx) => tx.updateMasonry(S.w[0], { z1: 3000 })); go((tx) => { tx.updateRc(S.a[0], { bend: 'shop' }); tx.updateMasonry(S.w[0], { bond: 'stack' }); });
  for (const i of [2, 1, 0]) { S.m.undo(); eq(S.m.toJSON(), at[i], 'step ' + i + ' back'); } for (const i of [1, 2, 3]) { S.m.redo(); eq(S.m.toJSON(), at[i], 'step ' + i + ' again'); }
});

await part('copied and pasted', () => {
  const S = site(), clip = (r) => Cl.copyClip(S.m.state, r), v = (r) => clip(r).clip.version, [ra, rw] = refs(S); eq([v([rw]), v([ra]), v([ra, rw])], [13, 14, 14], 'block 13, curved 14, both the higher'); const made = clip([ra, rw]), read = Cl.readClip(JSON.stringify(made.clip)); eq([...Cl.notHeld(made.clip, read)], [], 'nothing of it is lost on the way');
  eq([13, 15, 16].map((n) => thrown(() => Cl.readClip(JSON.stringify({ ...clip([rw]).clip, version: n }))) === null), [true, true, false], 'a newer one is refused'); let out; S.m.change('p', (tx) => { out = Cl.pasteInto(tx, read, [0, 20000, 0]); }); eq(out.refs.map((r) => r.kind).sort(), ['masonry', 'rc'], 'both are pasted');
  const a = S.m.state.rc.elements.at(-1), w = S.m.state.masonry.at(-1); near(a.rise, H, 'with its curve', 1e-5); eq([a.a[1], w.a[1], w.open, w.piece], [20000, 29000, S.block().open, S.block().piece], 'at their places, with their openings'); ok(Cl.clipSegments(read).length > 14, 'and seen while they are placed');
  const before = S.m.toJSON(); S.m.change('cut', (tx) => Cl.removeRefs(tx, [ra, rw])); eq([S.m.state.rc.elements.length, S.m.state.masonry.length], [1, 1], 'cut'); S.m.undo(); eq(S.m.toJSON(), before, 'and back');
});

await part('two windows at once', () => {
  eq(Lv.SCHEMA, 75, 'one number for all'); const S = site(), open = () => new Md.Model(copy(S.m.state)), steps = (fn) => { const m = open(); m.change('x', fn); return Lv.stepsBetween(S.m.state, m.state); }, rc = (p) => (tx) => tx.updateRc(S.a[0], p), mas = (p) => (tx) => tx.updateMasonry(S.w[0], p);
  const go = (...sets) => { const m = open(), L = Lv.createLive(() => m), no = sets.map((ops) => { const why = L.validate(copy(ops)); if (!why) L.apply(copy(ops), 'remote'); return why; }); return { no, m, L, arc: m.state.rc.elements[0], block: m.state.masonry[0] }; };
  const one = go(steps(rc({ rise: 900 })), steps(mas({ z1: 3000 }))); eq([one.no, one.arc.rise, one.block.z1], [[null, null], 900, 3000], 'one bends the curved wall, the other raises the block: both are in'); eq(go(steps(mas({ z1: 3000 })), steps(rc({ rise: 900 }))).m.toJSON(), one.m.toJSON(), 'in the other order too');
  eq(go(steps(rc({ b: [C + 500, 0] })), steps(rc({ rise: 900 }))).no, [null, 'invalid'], 'two about one curve: the second is asked again'); eq(go(steps(mas({ z1: 3000 })), steps(mas({ name: 'N' }))).no, [null, null], 'a height and a name of the block: both');
  const step = steps((tx) => { tx.updateRc(S.a[0], { rise: 900 }); tx.updateMasonry(S.w[0], { piece: { l: 240, h: 60, t: 120 } }); }), all = new Md.Model(copy(S.m.state)); all.change('x', (tx) => { tx.updateRc(S.a[0], { rise: 900 }); tx.updateMasonry(S.w[0], { piece: { l: 240, h: 60, t: 120 } }); });
  const X = go(), back = X.L.invert(copy(step)); eq(X.L.validate(copy(step)), null, 'both in one step'); X.L.apply(copy(step), 'remote'); eq(X.m.toJSON(), all.toJSON(), 'give the same file'); eq(X.L.validate(copy(back)), null, 'and it can be taken back'); X.L.apply(copy(back), 'undo'); eq(X.m.toJSON(), S.m.toJSON(), 'to what it was');
  const made = Lv.stepsBetween(site([], []).m.state, S.m.state), e = new Md.Model(copy(site([], []).m.state)), L = Lv.createLive(() => e); eq(L.validate(copy(made)), null, 'both made by one'); L.apply(copy(made), 'remote'); eq([e.state.rc.elements, e.state.masonry], [S.m.state.rc.elements, S.m.state.masonry], 'are with the other');
});

await part('a copy that is brought back', () => {
  const S = site(), with_ = (fn) => { const m = new Md.Model(copy(S.m.state)); m.change('x', fn); return m.state; }, rc = (p) => (tx) => tx.updateRc(S.a[0], p), mas = (p) => (tx) => tx.updateMasonry(S.w[0], p), plan = (a, b) => Cj.joinPlan(copy(S.m.state), with_(a), with_(b));
  const P = plan(rc({ rise: 900 }), mas({ z1: 3000 })); eq(P.clashes, [], 'each another wall: nothing is asked'); ok(P.groups.length > 0, 'and it comes in'); const Q = plan((tx) => { rc({ rise: 900 })(tx); mas({ z1: 2600 })(tx); }, (tx) => { rc({ b: [C + 500, 0] })(tx); mas({ z1: 3000 })(tx); }); eq(Q.clashes.length, 2, 'both walls in both: one question for each', Q.clashes);
});

await part('compared', () => {
  const S = site(), old = full(copy(S.m.state)); S.m.change('x', (tx) => { tx.updateRc(S.a[0], { rise: 900 }); tx.updateMasonry(S.w[0], { piece: { l: 290, h: 190, t: 120 } }); }); const now = full(copy(S.m.state)), R = Cd.compareModels(old, now), by = (l) => R.rows.filter((r) => r.list === l); eq([by('rc').length, by('masonry').length, by('rc')[0]?.changes.filter((c) => c.f === 'rise').length], [1, 1, 1], 'one of each, and the rise of the curved one');
  const X = Cw.mountWords(R, old, now), words = R.rows.map((r) => [X.title(r), ...r.changes.map((c) => X.change?.(r, c) ?? '')]); ok(!/undefined|cmp\.f\./.test(JSON.stringify(words)), 'in words', words);
});

await part('the lists', () => {
  const A = full(site([ARC()], []).m.state), B = full(site([], [BLOCK()]).m.state), S = full(site().m.state), rows = (F) => plain(F.schedule.rows); ok(A.schedule.rows.length > 2, 'the curved wall has bars'); eq(rows(S), rows(A), 'the same with the block beside it'); eq(B.schedule.rows.length, 0, 'the block has none'); eq(plain(Li.masonryTables(S)), plain(Li.masonryTables(B)), 'the pieces of the block: the same with the curved one beside it'); eq(Li.wallsOf(S).length, 1, 'which is not counted as one of block');
  const sheets = (F) => D.drawingSet(F.state, F.built, F.marks, { date: 'd' }).sheets, ids = (F, k) => sheets(F).filter((s) => s.kind === k).map((s) => s.id); eq([ids(S, 'masonry'), ids(B, 'masonry').length, ids(A, 'masonry')], [['mas:' + S.state.masonry[0].id], 1, []], 'the drawing of the block is there, and none for the curved one');
});

const flat = (p) => ({ x: p[0] / 10, y: -p[1] / 10, behind: false });
await part('pointer, window and zone', async () => {
  const Sn = await load('snaps.js'), Ws = await load('winsel.js'), Zo = await load('zones.js'), S = site(), F = full(S.m.state), src = Sn.sourcesOf(F.state, F.built, { concrete: true, generic: true }), pick = (x, y) => Sn.catchPoint(src, { ...flat([x, y]), project: flat, pxPerMm: () => 0.1, radius: 8 });
  eq([pick(...CROWN)?.id, pick(...CROWN)?.kind], [S.a[0], 'mid'], 'the middle of the arc is caught'); eq(pick(C / 2, 0), null, 'that of its chord is not'); ok(pick(0, 9000) && Math.hypot(pick(0, 9000).p[0], pick(0, 9000).p[1] - 9000) < 61, 'and the end of the block', pick(0, 9000));
  const items = Ws.selectionItems(F.state, F.built), win = (x0, y0, x1, y1, mode = 'window') => Ws.windowSelect(items, flat, Ws.rectPath(flat([x0, y0]), flat([x1, y1])), mode).map((r) => (r.ref || r).kind).sort(); eq(win(-300, -300, 6300, 9300), ['masonry', 'rc'], 'a window round both takes both'); eq(win(-300, -300, 6300, 1400), ['rc'], 'round the curved one'); eq(win(-300, -300, 6300, 1200), [], 'not where its crown is out'); eq(win(-300, 8800, 6300, 9300), ['masonry'], 'round the block');
  const zone = (x, y) => Zo.cleanZone({ name: 'Z', z: null, edge: 0, pts: [[x - 550, y - 550], [x + 550, y - 550], [x + 550, y + 550], [x - 550, y + 550]].map((p) => p.map(Math.round)) }).zone, arc = Zo.placeIn(F.state, 'rc/elements', S.arc()), block = Zo.placeIn(F.state, 'masonry', S.block()); eq([Zo.touches(zone(...CROWN), arc), Zo.touches(zone(...CROWN), block), Zo.touches(zone(3000, 9000), arc), Zo.touches(zone(3000, 9000), block)], [true, false, false, true], 'each in the zone where it is');
});

await part('an end of the curved wall is drawn to the end of the block', () => {
  const S = site([ARC()], [BLOCK({ a: [C + 1000, 0], b: [C + 6990, 0] })]), ST = { model: S.m, tool: 'select', sel: { kind: 'rc', id: S.a[0] }, multi: [], curPhase: 1, hidden: {} }; ST.view = { mode: '3d', canvas: { clientWidth: 1000, clientHeight: 800, addEventListener() {}, removeEventListener() {} }, hoverNode: null, drawOverlay() {}, updateHover() {}, setSelection() {}, activeNodes: () => [], toScreen: (p) => ({ x: p[0] / 10, y: -p[1] / 10 }), camera: {}, rayPlane: (l) => l.p };
  const opts = { wall: { t: 250, shape: 'line' }, slab: {}, opening: {}, cut: {} }, rcUi = Ui.mountRc({ getModel: () => S.m, phase: () => 1 }), ui = Pu.mountRcPlace({ ST, opts, print() {}, edit: (l, fn) => { S.m.change(l, fn); return true; }, field: (l, i) => [new Node('label'), i], numIn: () => new Node('input'), selectIn: () => new Node('input'), textIn: () => new Node('input'), renderProps() {}, rerender() {}, setTool() {}, setSelection() {}, mm: String, cutWall() {}, trimWall() {}, gridTurn: () => 0, rcMake: (k, g) => rcUi.make(k, g), generic: null });
  const drag = (p) => { const g = ui.grips.list().find((q) => q.part === 'b' && q.i === undefined); ui.grips.begin?.(g); ui.grips.move(g, p); ui.grips.end(g, p); return S.arc().b.map((v) => Math.round(v * 10) / 10); }, want = [Math.round((C + 1000) * 10) / 10, 0]; eq(drag([C + 960, 30, 0]), want, 'near it, it goes to it'); near(Gw.geoOf(S.arc()).R, 4000, 'with its radius', 0.5);
  S.m.undo(); ST.hidden = { off: (k) => k === 'masonry:' + S.w[0] }; ok(drag([C + 960, 30, 0])[0] < C + 980, 'not to one that is hidden', S.arc().b);
});

await part('the clash check', () => {
  const beam = (a, b) => ({ type: 'beam', profile: 'HSS4X4X1/4', start: [...a, 1500], end: [...b, 1500] }), go = (S, ...more) => { if (more.length) S.m.change('p', (tx) => { for (const b of more) tx.addMember(b); }); return runNow({ ...full(S.m.state), rules: Ru.firstRules(S.m.state) }).items; }, own = (l, g) => l.filter((x) => [x.a, x.b].some((p) => p.group === g)).length, arc = ARC({ open: [] }), block = BLOCK({ open: [] });
  const up = (x, y) => beam([x, y - 500], [x, y + 500]), all = go(site([arc], [block]), up(...CROWN), up(3000, 9000)); eq([own(all, 'concrete') > 0, own(all, 'masonry')], [true, 1], 'a pipe through each is found', all.map((x) => [x.a.group, x.b.group])); const clear = go(site([arc], [block]), up(C / 2, 0)); eq([own(clear, 'concrete'), own(clear, 'masonry')], [0, 0], 'one over the middle of the chord is clear of both');
  const cross = (y) => { const S = site([arc], [BLOCK({ open: [], a: [C / 2 - 400, y], b: [C / 2 + 390, y] })]); return runNow({ ...full(S.m.state), rules: Ru.firstRules(S.m.state).map(({ off, ...r }) => r) }).items.filter((x) => [x.a.group, x.b.group].sort().join() === 'concrete,masonry').length; }; ok(cross(H) > 0, 'a wall of block in the arc is found, when that rule is on'); eq(cross(0), 0, 'and not one on its chord');
});

await part('the IFC file', async () => {
  const { writeIfc } = await load('ifc.js'), { importIfc } = await load('ifc-import.js'), WI = await load('ifc/api.js'), api = new WI.IfcAPI(); await api.Init(); const S = site([ARC({ bend: 'shop' })], [BLOCK()]), out = (F) => writeIfc(F.state, F.built, F.marks, F.schedule, { now: new Date('2026-01-01T00:00:00Z') }), F = full(S.m.state), text = out(F), says = text.replace(/\\"/g, '"');
  ok(says.includes('"format":"detailcraft-rc-arc"') && says.includes('"format":"detailcraft-masonry"'), 'each under its own name'); ok(!/undefined|NaN/.test(text.replace(/'[0-9A-Za-z_$]{22}'/g, '')) && out(F) === text, 'whole, and twice the same'); const r = await importIfc(WI, api, new TextEncoder().encode(text)), bare = (l) => (l || []).map(({ id, no, phase, ...w }) => w);
  eq(bare(r.state.rc?.elements), bare(S.m.state.rc.elements), 'the curved one comes back as it was'); eq(bare(r.state.masonry), bare(S.m.state.masonry), 'and the block'); eq([(r.state.genericWalls || []).length, r.state.rc.loose?.length || 0], [0, 0], 'nothing else for them'); eq(ver(new Md.Model(r.state)), 77, 'and its file says so'); eq(full(r.state).schedule.rows.map((w) => [w.mark, w.count, w.length]), F.schedule.rows.map((w) => [w.mark, w.count, w.length]), 'with the same bars');
});

await part('an older program, and a code that is not known', () => {
  const older = (S) => { const F = full(S.m.state); return Ol.olderModel(S.m, { built: F.built, marks: F.marks }); }; eq(older(site()).why, t('file.older.arcs', { n: 1 }), 'the curved one is why there is no copy'); const B = older(site([], [BLOCK()])); ok(B.model && !B.model.state.masonry, 'the block alone stays behind', B.why);
  const S = site(), j = JSON.parse(S.m.toJSON()); j.rc.settings = { ...j.rc.settings, code: 'xyz' }; const r = new Md.Model(); r.load(JSON.stringify(j)); eq([ver(r), JSON.parse(r.toJSON()).rc.settings.code, r.toJSON().includes('"masonry"')], [77, 'xyz', true], 'with both walls it is kept, in the higher number'); near(r.state.rc.elements[0].rise, H, 'and so is the curve', 1e-5);
  const A = site([ARC({ rise: 0 })], []), k = JSON.parse(A.m.toJSON()); k.rc.settings = { ...k.rc.settings, code: 'xyz' }; eq((() => { const q = new Md.Model(); q.load(JSON.stringify(k)); return ver(q); })(), 76, 'with neither, 76');
});
await part('with a confined one', async () => {
  const CONF = (o = {}) => BLOCK({ way: 'confined', conf: { class: 'small' }, open: [], ...o }), S = site([ARC()], [BLOCK(), CONF({ a: [0, 20000], b: [6000, 20000] })]), [ra, rw] = refs(S), rc = { kind: 'masonry', id: S.w[1] }, v = (r) => Cl.copyClip(S.m.state, r).clip.version; eq([ver(S.m), v([ra, rw, rc]), v([ra, rw]), v([ra, rc])], [78, 15, 14, 15], 'the file and what is copied have the highest number of what is in them');
  const r = new Md.Model(); eq(r.load(S.m.toJSON()).warnings, [], 'opens without a word'); eq(r.toJSON(), S.m.toJSON(), 'and is saved the same'); S.m.change('d', (tx) => tx.removeMasonry([S.w[1]])); eq(ver(S.m), 77, 'without it, that of the curved one'); S.m.undo();
  const F = full(S.m.state), A = full(site([ARC()], []).m.state), rows = F.schedule.rows, own = (q) => /M\d/.test(q.mark); ok(rows.some(own) && plain(rows.filter((q) => !own(q))) === plain(A.schedule.rows), 'its bars stand after those of the curved one, which keep their marks', rows.map((q) => q.mark));
  const T = Li.masonryTables(F)[0], { listSheets } = await load('lists-xlsx.js'), Ns = await load('nest.js'), rowsOf = listSheets({ ...F, nest: Ns.nestBars(Ns.piecesFromMarks(F.marks, F.built)), plates: {} }).flatMap((q) => q.rows).map((q) => plain(q)); ok(T.concrete.length > 2 && T.walls.length === 4, 'one list for both kinds, with the concrete of the confined one', T.walls.length); ok(rowsOf.includes(plain([t('mas.list.concrete')])) && rowsOf.some((q) => q.includes(plain(T.concrete[1][0]))), 'in the workbook too', rowsOf.slice(-6));
  // a copy that is brought back
  const base = copy(S.m.state), with_ = (fn) => { const m = new Md.Model(copy(base)); m.change('x', fn); return m.state; }, mas = (i, p) => (tx) => tx.updateMasonry(S.w[i], p), join = (a, b) => { const P = Cj.joinPlan(copy(base), with_(a), with_(b)); return { P, ops: P.groups.flatMap((g) => g.ops) }; }, conf = { way: 'confined', conf: { d: { h: 200 } } };
  const one = join(mas(0, conf), mas(1, { name: 'N' })); eq(one.P.clashes, [], 'made confined in the copy: nothing is asked'); ok(one.ops.some((o) => o.path[2] === 'conf') && one.ops.some((o) => o.path[2] === 'way'), 'and all of it comes in', one.ops);
  eq(join(mas(0, conf), mas(0, { name: 'N' })).P.clashes, [], 'nor when the project gave it a name'); const both = join(mas(1, { conf: { ...base.masonry[1].conf, fc: 25 } }), mas(1, { conf: { ...base.masonry[1].conf, fc: 30 } })); eq(both.P.clashes.length, 1, 'both said how it is confined: one question', both.P.clashes);
  const door = (at) => ({ open: [{ kind: 'door', at, sill: 0, w: 900, h: 2100 }] }), short = join(mas(0, { b: [4000, 9000], open: null }), mas(0, door(4800))); ok(!short.P.clashes.flatMap((c) => c.ops).some((o) => o.path[2] === 'conf'), 'nothing of it is said of a wall that has none');
});
console.log(`walls-joined: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
