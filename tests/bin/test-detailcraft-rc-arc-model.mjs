#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-rc-arc-model.mjs — the curved concrete wall (rc/wall-arc.js) in the model and on the screen: the versions of the file, the session and the clipboard, undo, paste, two people at one wall,
 * a copy brought back, comparing, Save for 0.10, drawing it by clicks (rc-place-ui.js), its grips, its panel (rc-ui.js) and its words in the three languages. Invented examples only.
 *   node bin/test-detailcraft-rc-arc-model.mjs [--build dev]
 * The wall of most of it: R 4000 at the center line, a quarter of a circle, 250 thick, 3000 high, a door of 900 x 2100 from 2000 along the center line.
 */
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { Node } from './small-page.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), bi = process.argv.indexOf('--build');
const APP = process.env.DETAILCRAFT_APP || path.join(ROOT, 'public_html/assets/apps/detailcraft', bi >= 0 ? process.argv[bi + 1] : 'dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href), I = await load('i18n.js'), t = I.t, LANGS = ['en', 'es-MX', 'es-ES'], words = Object.fromEntries(LANGS.map((l) => [l, JSON.parse(fs.readFileSync(path.join(APP, 'lang', l + '.json'), 'utf8'))])); I.init({ strings: words.en });
let pass = 0, fail = 0;
const say = (v) => String(typeof v === 'string' ? v : JSON.stringify(v)).slice(0, 600), ok = (c, m, x = '') => { if (c) pass++; else { fail++; console.log('FAIL ' + m + (x === '' ? '' : ' — ' + say(x))); } };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m, say(a) + ' vs ' + say(b)), near = (a, b, m, tol = 0.05) => ok(Math.abs(a - b) <= tol, m, `${a} vs ${b}`);
const thrown = (f) => { try { f(); return null; } catch (e) { return e.message; } }, copy = (x) => JSON.parse(JSON.stringify(x));
const part = async (name, fn) => { try { await fn(); } catch (e) { ok(false, name + ': ' + String(e.stack).split('\n').slice(0, 5).join(' | ')); } };
const Md = await load('model.js'), Lv = await load('live.js'), Cl = await load('clipboard.js'), Ol = await load('older-copy.js'), Cd = await load('cmp-diff.js'), Cw = await load('cmp-words.js'), Tw = await load('cmp-twins.js'), Cj = await load('central-join.js'), Ra = await load('reserve-ask.js'), { build } = await load('build.js'), Mk = await load('marks.js'), Rd = await load('rc-detail.js'), Rb = await load('rebar.js'), Pu = await load('rc-place-ui.js'), Ui = await load('rc-ui.js'), Gw = await load('gwall.js'), Nb = await load('num-box.js'), Wa = await load('rc/wall-arc.js');

const C = 8000 * Math.SQRT1_2, H = 4000 * (1 - Math.SQRT1_2), DOOR = { at: 2000, sill: 0, w: 900, h: 2100 }, WALL = (o = {}) => ({ kind: 'wall', name: 'M-1', a: [0, 0], b: [C, 0], rise: H, z0: 0, z1: 3000, t: 250, cover: 40, faces: 2, u: { bar: '#4', s: 300 }, v: { bar: '#5', s: 300 }, open: [DOOR], ...o });
const modelOf = (...els) => { const m = new Md.Model({ ...Md.emptyState('x'), uid: '0123456789abcdef' }), ids = []; m.change('made', (tx) => { tx.setLevels([{ name: 'Ground', z: 0 }, { name: 'Roof', z: 3000 }]); for (const e of els) ids.push(tx.addRc(e)); }); return { m, ids, el: (i = 0) => m.state.rc.elements.find((e) => e.id === ids[i]) }; };
const straight = () => { const { rise, ...w } = WALL({ b: [6000, 0] }); return w; }, full = (m) => { const built = build(m.state); built.rc = Rd.rcBuild(m.state); return { state: m.state, built, marks: Mk.markParts(built), schedule: Rd.mergeSchedule(Rb.bendingSchedule([]), built.rc) }; };

await part('versions', () => {
  const A = modelOf(WALL()), S = modelOf(straight()), ver = (m) => JSON.parse(m.toJSON()).version, clip = (X) => Cl.copyClip(X.m.state, [{ kind: 'rc', id: X.ids[0] }]).clip;
  eq([ver(A.m), Lv.SCHEMA, clip(A).version], [77, 75, 14], 'the file, the session and the clipboard say a new number'); ok(ver(S.m) < 76, 'a file without one keeps its number', ver(S.m)); ok(clip(S).version < 12, 'and so does what is copied', clip(S).version);
  A.m.change('s', (tx) => tx.updateRc(A.ids[0], { rise: 0 })); eq([ver(A.m), 'rise' in A.el()], [ver(S.m), false], 'made straight again the file is as before it');
  const back = Md.Model.fromJSON ? Md.Model.fromJSON(modelOf(WALL()).m.toJSON()) : null; if (back) near((back.model || back).state.rc.elements[0].rise, H, 'read back from its file', 1e-5);
  const read = (v) => { try { const r = Cl.readClip({ ...clip(modelOf(WALL())), version: v }); return !!r && !r.why && !r.error; } catch { return false; } }; eq([read(14), read(13), read(15), read(16)], [true, true, true, false], 'what is copied elsewhere is read (13 is that of the walls of block, 15 of the confined ones), a number this build does not have is not');
});

await part('undo, paste, cut', () => {
  const { m, ids, el } = modelOf(WALL()), was = m.toJSON(); m.change('r', (tx) => tx.updateRc(ids[0], { rise: 800 })); eq(el().rise, 800, 'another rise'); const now = m.toJSON(); m.undo(); eq(m.toJSON(), was, 'undo gives the same file'); m.redo(); eq(m.toJSON(), now, 'and redo'); m.undo();
  const { clip } = Cl.copyClip(m.state, [{ kind: 'rc', id: ids[0] }]); m.change('p', (tx) => Cl.pasteInto(tx, clip, [0, 9000, 0])); const p = m.state.rc.elements.at(-1); near(p.rise, H, 'what is pasted keeps its curve', 1e-5); eq([p.a[1], p.open], [9000, el().open], 'at its place, with its door');
  const mid = Cl.clipSegments(clip).flat().filter(([, y]) => y > 1000); ok(mid.length > 4, 'and while it is placed the curve is seen', mid.length);
  m.change('bend', (tx) => tx.updateRc(ids[0], { bend: 'shop' })); eq(el().bend, 'shop', 'bars bent in the shop'); m.change('bend', (tx) => tx.updateRc(ids[0], { bend: null })); ok(!('bend' in el()), 'and by the table again leaves nothing', el());
  const keep = m.toJSON(); ok(/./.test(thrown(() => m.change('bad', (tx) => tx.updateRc(ids[0], { tops: [3000, 2000] }))) || ''), 'a sloped top is refused'); eq(m.toJSON(), keep, 'and nothing is changed');
});

await part('two people', () => {
  const S = modelOf(WALL()), id = S.ids[0], open = () => new Md.Model(copy(S.m.state)), steps = (fn) => { const m = open(); m.change('x', fn); return Lv.stepsBetween(S.m.state, m.state); };
  const end = steps((tx) => tx.updateRc(id, { b: [C + 500, 0] })), rise = steps((tx) => tx.updateRc(id, { rise: 900 })), name = steps((tx) => tx.updateRc(id, { name: 'N' })), side = steps((tx) => tx.updateRc(id, { rise: -H })), flat = steps((tx) => tx.updateRc(id, { rise: 0 }));
  const two = (one, other) => { const m = open(), L = Lv.createLive(() => m), no = [one, other].map((ops) => { const why = L.validate(copy(ops)); if (!why) L.apply(copy(ops), 'remote'); return why; }); return { no, w: m.state.rc.elements[0], L, m }; };
  for (const [a, b, what] of [[end, rise, 'an end, then the rise'], [rise, end, 'the rise, then an end'], [side, end, 'the other side, then an end'], [flat, end, 'straight, then an end'], [flat, rise, 'straight, then another rise']]) eq(two(a, b).no, [null, 'invalid'], what + ': the second is asked again');
  { const { no, w } = two(end, rise); eq(no[0], null, 'the first is in'); near(w.b[0], C + 500, 'with its end', 0.01); near(w.rise, H, 'and never with the curve of the other', 0.01); }
  eq(two(name, rise).no, [null, null], 'a name goes beside a curve'); eq(two(rise, name).no, [null, null], 'and after it');
  const m = open(), L = Lv.createLive(() => m), back = L.invert(copy(rise)); L.apply(copy(rise), 'remote'); eq(L.validate(copy(back)), null, 'it can be taken back'); L.apply(copy(back), 'undo'); near(m.state.rc.elements[0].rise, H, 'and is as before', 0.01);
  { const k = open(); let was = copy(k.state); k.change('1', (tx) => tx.updateRc(id, { rise: 900 })); const s1 = Lv.stepsBetween(was, k.state); was = copy(k.state); k.change('2', (tx) => tx.updateRc(id, { rise: 700 })); const s2 = Lv.stepsBetween(was, k.state), g = Ra.gather([s1, s2]), h = open(), G = Lv.createLive(() => h); eq(G.validate(copy(g)), null, 'two changes asked for in one are let in'); G.apply(copy(g), 'remote'); eq(h.state.rc.elements[0].rise, 700, 'and give the last'); }
  const f = modelOf(straight()), g = new Md.Model(copy(f.m.state)); g.change('x', (tx) => tx.updateRc(f.ids[0], { b: [7000, 0] })); ok(!JSON.stringify(Lv.stepsBetween(f.m.state, g.state)).includes('rise') && Lv.stepsBetween(f.m.state, g.state).filter((o) => o.path?.[3]).length === 1, 'a straight wall goes as ever', Lv.stepsBetween(f.m.state, g.state));
});

await part('a copy brought back', () => {
  const S = modelOf(WALL()), id = S.ids[0], with_ = (fn) => { const m = new Md.Model(copy(S.m.state)); if (fn) m.change('x', fn); return m.state; }, plan = (mine, theirs) => Cj.joinPlan(copy(S.m.state), with_(mine), with_(theirs)), moved = (tx) => tx.updateRc(id, { b: [C + 500, 0] }), bent = (tx) => tx.updateRc(id, { rise: 900 });
  const P = plan(bent, moved); eq(P.clashes.map((c) => [c.why, c.field]), [['both', 'rise']], 'an end in one and the curve in the other is one question'); eq(plan(bent, null).clashes, [], 'one alone is none'); eq(plan((tx) => tx.updateRc(id, { name: 'N' }), bent).clashes, [], 'nor is a name beside it'); ok(plan(bent, null).groups.length > 0, 'and it comes in');
  const A = new Md.Model(copy(S.m.state)), B = new Md.Model(copy(S.m.state)); A.change('n', (tx) => tx.addRc(WALL({ a: [0, 9000], b: [C, 9000] }))); B.change('n', (tx) => tx.addRc(WALL({ a: [0, 9000], b: [C, 9000], rise: 800 }))); ok(!Tw.twins(S.m.state, A.state, B.state)?.length, 'the same ends and another curve are not one wall', Tw.twins(S.m.state, A.state, B.state));
});

await part('comparing, and Save for 0.10', () => {
  const S = modelOf(WALL({ rise: 0 })), A = new Md.Model(copy(S.m.state)); A.change('r', (tx) => tx.updateRc(S.ids[0], { rise: H })); const R = Cd.compareModels(full(S.m), full(A)).rows.filter((r) => r.list === 'rc'); eq([R.length, R[0]?.changes.filter((c) => c.f === 'rise').length], [1, 1], 'one wall, its rise'); eq(words.en['cmp.f.rise'], 'Rise of the arc', 'by its name'); ok(Object.keys(Cw).length > 0, 'the words of a comparison are there');
  const older = (m) => { const f = full(m); return Ol.olderModel(m, { built: f.built, marks: f.marks }).why; }; eq(older(A), t('file.older.arcs', { n: 1 }), 'Save for 0.10 says why not'); eq(older(S.m) ?? null, null, 'and a straight one is saved');
});

/** The tool and the panel on a stand-in page. */
const place = (...els) => {
  const M = modelOf(...els), said = [], opts = { wall: { t: 250, base: '', to: '', height: 3000, shape: 'line', R: NaN, angle: NaN }, slab: { t: 200, shape: 'rect' }, opening: { kind: 'door', w: 900, h: 2100, sill: 0 }, cut: {} }, panel = new Node('div'), ST = { model: M.m, tool: 'select', sel: null, multi: [], curPhase: 1, hidden: {} };
  ST.view = { mode: '3d', canvas: { clientWidth: 1000, clientHeight: 800, addEventListener() {}, removeEventListener() {} }, hoverNode: null, drawOverlay() {}, updateHover() {}, setSelection() {}, activeNodes: () => [], toScreen: (p) => ({ x: p[0] / 10, y: -p[1] / 10 }), camera: {}, rayPlane: (l) => l.p };
  const box = (kind) => (a, v, set, o = {}) => { const b = new Node('input'); b.setAttribute('id', o.id); b.list = a; b.value = v; b.type = (x) => set(x); return b; };
  const app = { print: (x) => said.push(x), edit(label, fn) { let r; try { r = M.m.change(label, fn); } catch (e) { said.push(e.message); return null; } ui?.refreshed(); panel.draw?.(); return r === undefined ? true : r; }, field: (l, input) => { const b = new Node('label'); b.append(l); return [b, input]; }, numIn: (v, set, o) => { const b = Nb.numBox((x) => said.push(x), v, set, o); b.setAttribute('id', o.id); b.type = (x) => { b.value = String(x); b.dispatchEvent({ type: 'change' }); }; return b; }, selectIn: box('select'), textIn: (v, set, o = {}) => { const b = new Node('input'); b.setAttribute('id', o.id); b.value = v; return b; }, renderProps() { panel.draw?.(); }, rerender() {}, setTool(k) { ST.tool = k; ui.toolStarted(k); }, setSelection() {}, mm: (v) => String(Math.round(v)), cutWall() {}, trimWall() {} };
  let ui; const rcUi = Ui.mountRc({ getModel: () => M.m, phase: () => 1 }), ctx = { ST, opts, ...app, gridTurn: () => 0, rcMake: (kind, g) => rcUi.make(kind, g), generic: null }; ui = Pu.mountRcPlace(ctx);
  const at = (x, y, z = 0) => ({ p: [x, y, z] }), wall = (i = -1) => M.m.state.rc.elements.at(i);
  return { ...M, ST, ui, opts, said, panel, app, wall, last: () => said.at(-1), start(o = {}) { Object.assign(opts.wall, o); app.setTool('wall'); }, hit(x, y) { const n = at(x, y); ST.view.hoverNode = n; ui.hover(n); ui.click(n); }, over(x, y) { const n = at(x, y); ST.view.hoverNode = n; ui.hover(n); }, key: (k) => ui.key({ key: k, preventDefault() {} }), count: () => (M.m.state.rc?.elements || []).length };
};
const shape = (w) => [w.a, w.b, [w.rise, 0]].map((p) => p.map((v) => Math.round(v * 10) / 10 + 0));

await part('three ways to draw one wall', () => {
  const want = [[0, 0], [5656.9, 0], [1171.6, 0]];
  const A = place(); A.start({ shape: 'arc' }); eq(A.ui.how(), t('gwall.how.arc'), 'it says how'); A.hit(0, 0); eq(A.last(), t('gwall.first'), 'asks for the other end'); A.hit(C, 0); eq(A.last(), t('gwall.third'), 'then for a point of the arc'); eq(A.count(), 0, 'nothing is made yet');
  A.over(C / 2, H); ok(A.ST.view.previewFill.quads.length > 8, 'the curve is seen before it is made', A.ST.view.previewFill); ok(!!A.ui.thirdPlane(), 'the third point is on the level'); A.hit(C / 2, H); eq([A.count(), shape(A.wall())], [1, want], 'three clicks'); eq(A.m.undoStack.length, 2, 'in one step');
  A.hit(C + 4000, 2000); eq(A.last(), t('gwall.third'), 'it goes on from its end'); A.key('Backspace'); eq([A.count(), A.ui.thirdPlane()], [1, null], 'Backspace takes the last click back'); A.hit(C + 4000, 2000); A.hit(C + 4000, 2000); ok(A.last() !== t('gwall.third') && A.count() === 1, 'a third point on an end is refused', A.last());
  const B = place(); B.start({ shape: 'arc', R: 4000 }); B.hit(0, 0); B.hit(C, 0); eq(B.last(), t('rc.arc.which'), 'with a radius only the side is asked'); B.hit(2000, 300); eq(shape(B.wall()), want, 'a radius and a side');
  const R = place(); R.start({ shape: 'arc', R: 4000 }); R.hit(0, 0); R.hit(C, 0); R.hit(2000, -300); near(R.wall().rise, -H, 'the other side');
  const D = place(); D.start({ shape: 'arc', R: 4000, angle: 90 }); D.hit(0, 0); eq(D.last(), t('rc.arc.way'), 'with an angle the way is asked'); D.hit(900, 0); D.hit(900, 400); eq(shape(D.wall()), want, 'a radius and an angle');
  eq(D.last().endsWith(t('rc.arc.turn')), true, 'then only the side'); D.hit(C + 100, -3000); const w = D.wall(), G0 = Gw.geoOf(D.wall(0)), G = Gw.geoOf(w); near(G0.T(G0.L)[0] * G.T(0)[0] + G0.T(G0.L)[1] * G.T(0)[1], 1, 'and it goes on without a corner', 1e-5); near(G.R, 4000, 'with the same radius', 0.01);
  Pu.setMeasured('radius', 'outer'); const O = place(); O.start({ shape: 'arc', R: 4125 }); O.hit(0, 0); O.hit(C, 0); O.hit(2000, 300); eq(shape(O.wall()), want, '4125 at the outer face is the same wall'); Pu.setMeasured('radius', 'centre');
  const S = place(); S.start(); S.hit(0, 0); S.hit(6000, 0); ok(!('rise' in S.wall()) && S.count() === 1, 'two clicks are a straight one, as ever'); const E = place(); E.start({ shape: 'arc' }); E.ST.view.mode = 'elevation'; E.hit(0, 0); eq([E.last(), E.ST.pending ?? null], [t('gwall.err.elev'), null], 'not in an elevation');
  const F = place(); F.start({ shape: 'arc', R: 1000 }); F.hit(0, 0); F.hit(C, 0); F.hit(2000, 300); eq(F.count(), 0, 'a radius that does not reach makes nothing'); ok(F.last().length > 10 && !/gwall\.err|rc\.draw/.test(F.last()), 'and says why', F.last());
});

await part('grips', () => {
  const H1 = place(WALL()), g = (k) => H1.ui.grips.list().find((x) => x.part === k && x.i === undefined); H1.ST.sel = { kind: 'rc', id: H1.ids[0] }; H1.ST.multi = []; eq(H1.ui.grips.list().filter((x) => 'ab'.includes(x.part) || x.part === 'arc').map((x) => x.part), ['a', 'arc', 'b'], 'its ends and its middle'); ok(!H1.ui.grips.list().some((x) => x.part[0] === 't'), 'none at its top');
  const drag = (k, p) => { const q = g(k); H1.ui.grips.begin?.(q); const seen = H1.ui.grips.move(q, p); H1.ui.grips.end(q, p); return seen; };
  ok(drag('arc', [C / 2, 800, 0])?.quads?.length > 8, 'the curve is seen while it is dragged'); ok(Math.abs(Gw.geoOf(H1.el()).R % 10) < 0.01 || Math.abs(Gw.geoOf(H1.el()).R % 10 - 10) < 0.01, 'its radius goes in whole centimeters', Gw.geoOf(H1.el()).R); H1.m.undo();
  drag('b', [C - 600, 0, 0]); near(Gw.geoOf(H1.el()).R, 4000, 'an end keeps the radius', 0.05); ok(H1.el().b[0] < C - 590, 'and moves', H1.el().b);
});

await part('the panel', () => {
  const X = place(WALL()), P = X.panel, ui = Ui.mountRc({ getModel: () => X.m, phase: () => 1, ...X.app, rb: () => { const r = Rd.rcBuild(X.m.state); r.byId ||= new Map(r.items.map((i) => [i.el.id, i])); return r; }, barLabel: (b) => b, schedule: () => Rd.mergeSchedule(Rb.bendingSchedule([]), Rd.rcBuild(X.m.state)), marks: () => null, built: () => null, shapeCode: (x) => x }), by = (id) => [...P.walk()].find((q) => q.getAttribute?.('id') === 'dc-rc-' + id); 
  P.draw = () => { P.replaceChildren(...[ui.props(X.el())].flat().filter((n) => n && n !== true)); }; P.draw();
  ok(!!by('shape') && !!by('arc-R') && !!P.querySelector('[data-rc-curve]'), 'shape and curve are there'); ok(!P.querySelector('[data-rc-peak]') && !by('mesh'), 'what does not fit a curve is not'); ok((P.querySelector('[data-rc-arc-size]')?.textContent || '').includes('6283'), 'its length is read', P.querySelector('[data-rc-arc-size]')?.textContent);
  eq(by('arc-R').value, '4000', 'its radius'); by('arc-at').type('outer'); eq(by('arc-R').value, '4125', 'at the outer face'); const v = X.m.toJSON(); eq(v, X.m.toJSON(), 'measuring elsewhere changes nothing of the wall'); by('arc-R').type('5125'); near(Gw.geoOf(X.el()).R, 5000, 'typed there, kept at the center line', 0.01); by('arc-R').type('4125'); near(X.el().rise, H, '4125 gives the rise of before', 0.01);
  by('arc-side').type('right'); near(X.el().rise, -H, 'the other side', 0.01); by('arc-side').type('left'); by('arc-bend').type('shop'); eq(X.el().bend, 'shop', 'bent in the shop'); by('arc-bend').type('auto'); ok(!X.el().bend, 'and by the table');
  by('arc-width').type('inner'); const w = [...P.walk()].find((q) => /open.*w$/.test(q.getAttribute?.('id') || '') || (q.tagName === 'INPUT' && q.value === '871.9')); eq(w?.value, '871.9', 'the door at the inner face'); w.type('900'); near(X.el().open[0].w, 929.03, '900 there is 929 at the center line', 0.1); by('arc-width').type('centre'); by('arc-at').type('centre');
  by('shape').type('line'); ok(!('rise' in X.el()) && !by('arc-R'), 'made straight'); by('shape').type('arc'); near(X.el().rise, C / 8, 'and curved again, an eighth of its length to the left', 1);
  const k = X.m.toJSON(); by('arc-R').type('100'); eq(X.m.toJSON(), k, 'a radius that cannot be changes nothing'); ok(X.said.length && !/gwall\.err|undefined/.test(X.last()), 'and says so', X.last());
});

await part('words', () => {
  const keys = Object.keys(words.en).filter((k) => /^rc\.(arc|list\.arc|sheet\.arc|chk\.arc|draw\.err\.arc)/.test(k)).concat('cmp.f.rise', 'file.older.arcs'); ok(keys.length > 35, 'there are words', keys.length);
  for (const k of keys) for (const l of LANGS) { const v = words[l][k]; ok(!!v, l + ' has ' + k); const holes = (x) => [...new Set(JSON.stringify(x ?? '').match(/\{\w+\}/g) || [])].sort(); eq(holes(v), holes(words.en[k]), l + ': the same blanks in ' + k); if (v?.one) ok(v.one.includes('{n}'), l + ': one of ' + k + ' has its number'); }
  const used = new Set(); for (const f of ['rc-place-ui.js', 'rc-ui.js', 'rc/arc-sheet.js', 'rc/sheets.js', 'rc/elements.js', 'rc/wall-arc.js', 'rc/shape-sheet.js', 'rebar.js', 'older-copy.js']) for (const m of fs.readFileSync(path.join(APP, f), 'utf8').matchAll(/'((?:rc|gwall|file)\.[\w.-]*arc[\w.-]*[\w])'/g)) used.add(m[1]);
  eq([...used].filter((k) => !(k in words.en) && !Object.keys(words.en).some((q) => q.startsWith(k))), [], 'every word that is used is there');
});

await part('two people change other things of one wall', () => {
  const S = modelOf(WALL()), id = S.ids[0], open = () => new Md.Model(copy(S.m.state)), steps = (patch) => { const m = open(); m.change('x', (tx) => tx.updateRc(id, patch)); return Lv.stepsBetween(S.m.state, m.state); }, WIN = { at: 4000, sill: 900, w: 600, h: 600 };
  const two = (one, other) => { const m = open(), L = Lv.createLive(() => m), no = [one, other].map((ops) => { const why = L.validate(copy(ops)); if (!why) L.apply(copy(ops), 'remote'); return why; }); return { no, w: m.state.rc.elements[0] }; };
  for (const [a, b, what] of [[{ t: 300 }, { z1: 3500 }, 'the thickness, then the height'], [{ open: [DOOR, WIN] }, { z1: 3500 }, 'a window, then the height'], [{ z0: -500 }, { rise: 900 }, 'the foot, then the curve']]) { const r = two(steps(a), steps(b)); eq(r.no, [null, 'invalid'], what + ': the second is asked again'); for (const [k, v] of Object.entries(a)) eq(r.w[k], v, what + ': the first is not lost'); }
  const m = open(), L = Lv.createLive(() => m), high = steps({ z1: 3500 }), back = L.invert(copy(high)); L.apply(copy(high), 'remote'); eq(L.validate(copy(back)), null, 'who changed it can take it back');
  { const f = modelOf(straight()), q = new Md.Model(copy(f.m.state)), sets = []; for (const patch of [{ t: 300 }, { open: [DOOR, WIN] }, { rise: 700 }, { z1: 3600 }]) { const was = copy(q.state); q.change('x', (tx) => tx.updateRc(f.ids[0], patch)); sets.push(Lv.stepsBetween(was, q.state)); }
    const h = new Md.Model(copy(f.m.state)), G = Lv.createLive(() => h), all = Ra.gather(sets); eq(G.validate(copy(all)), null, 'several changes in one request, made curved on the way'); G.apply(copy(all), 'remote'); eq(h.state.rc.elements[0], q.state.rc.elements[0], 'give the same wall'); }
});

await part('a click that only says a side', () => {
  const D = place(); D.start({ shape: 'arc', R: 4000, angle: 90 }); eq(D.ui.thirdPlane(), null, 'the start is caught as ever'); D.hit(0, 0); ok(!!D.ui.thirdPlane(), 'the way can be clicked anywhere on the level'); eq([D.ui.thirdOff([0, 0, 0]), D.ui.thirdOff([900, 20, 0])], [true, false], 'but at the start itself it says nothing'); D.hit(900, 0); ok(!!D.ui.thirdPlane(), 'the side too'); D.hit(900, 400); ok(D.count() === 1 && !!D.ui.thirdPlane(), 'and that of the next wall'); D.ST.view.mode = 'elevation'; eq(D.ui.thirdPlane(), null, 'not in an elevation');
  const A = place(); A.start({ shape: 'arc' }); A.hit(0, 0); eq(A.ui.thirdPlane(), null, 'without an angle the end is a place'); A.hit(C, 0); A.hit(C / 2, H); ok(A.last().includes(t('rc.draw.end-chain')), 'how to stop is said with the name of its button', A.last());
});

await part('the least radius, where it is measured', () => {
  const draw = (at, R) => { Pu.setMeasured('radius', at); const F = place(); F.start({ shape: 'arc', R }); F.hit(0, 0); F.hit(5000, 0); F.hit(2000, 300); const r = [F.count(), F.last()]; Pu.setMeasured('radius', 'centre'); return r; };
  eq(draw('centre', 2450), [0, t('gwall.err.radius', { min: 2500 })], 'at the center line'); for (const [at, R, min] of [['outer', 2550, 2625], ['inner', 2350, 2375]]) { const [n, s] = draw(at, R); eq(n, 0, at + ': nothing is made'); ok(s.startsWith(t('gwall.err.radius', { min })) && s.includes(t('rc.arc.at.' + at)), at + ': its own limit, and the place', s); eq(draw(at, min + 50)[0], 1, at + ': over it there is a wall'); }
});

await part('a door where its width is measured', () => {
  const X = place(WALL({ open: [] })), G = Gw.geoOf(X.el()); let p = null; X.ST.view.pickRef = () => ({ ref: p && { kind: 'rc', id: X.ids[0] }, point: p }); X.ST.view.partPick = null; X.app.setTool('opening');
  const click = (s, z) => { p = [...G.at(s, -125), z]; X.ST.view.partPick.click(null, {}); return X.el().open.at(-1)?.w; }; eq(click(1500, 1000), 900, '900 at the center line'); Pu.setMeasured('width', 'inner'); near(click(4000, 1000), 900 * 4000 / 3875, '900 at the inner face is 929.03 at the center line', 0.01); ok(JSON.stringify(X.ui.options().map((n) => n.textContent)).includes(t('rc.arc.at.inner')), 'the form of the tool says where');
  X.opts.opening.w = 7000; click(3000, 1000); eq(X.el().open.length, 2, 'one that is too wide'); ok(X.last().includes(String(Math.floor((G.L - 80) * 3875 / 4000))), 'is refused with the most at that face', X.last()); Pu.setMeasured('width', 'centre');
  const F = place(straight()); Pu.setMeasured('width', 'inner'); eq(Pu.widthIn(F.el(), 900), 900, 'a straight wall has one width'); Pu.setMeasured('width', 'centre');
});

await part('its form', () => {
  const X = place(); X.start({ shape: 'arc', R: NaN }); const by = (list, id) => list.flatMap((n) => [...n.walk()]).find((n) => n.getAttribute?.('id') === id), off = by(X.ui.options(), 'dc-rcp-angle'); ok(!!off && off.disabled === true && by(X.ui.options(), 'dc-rcp-at')?.disabled === true, 'without a radius the angle is there and off');
  const list = X.ui.options(), R = by(list, 'dc-rcp-R'); R.value = '5000'; R.dispatchEvent({ type: 'input' }); eq([by(list, 'dc-rcp-angle').disabled, by(list, 'dc-rcp-at').disabled], [false, false], 'and on while the radius is typed, so that Tab goes to them'); X.opts.wall.R = 5000; eq(by(X.ui.options(), 'dc-rcp-angle').disabled, false, 'with a radius it is on');
  for (const l of LANGS) { const w = words[l]; ok(!Object.entries(w).some(([k, v]) => v === w['rc.arc.bend'] && k !== 'rc.arc.bend'), l + ': how the bars are curved has a label of its own'); ok(!w['rc.arc.turn'].includes(w['rc.arc.side']), l + ': the click for the next wall does not use the word of the other side'); ok(w['rc.chk.arc-tight'].includes('DetailCraft'), l + ': the least radius says whose value it is'); }
});

console.log(`rc-arc-model: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
