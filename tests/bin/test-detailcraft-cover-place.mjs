#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-cover-place.mjs — sheets of roofs and walls by clicks: which face is under the pointer, points, openings, end laps, dividing (cover/place.js), the bodies that are drawn and clicked (cover/body.js),
 * and the tool and the panel with a stand-in page and view (cover/cover-ui.js). Also: 400 sheets of one surface are laid again in less than 50 ms. Invented examples only.
 *   node bin/test-detailcraft-cover-place.mjs [--build dev]
 */
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { Node, tick } from './small-page.mjs';
window.removeEventListener = () => {}; Node.prototype.showModal = function () { this.open = true; }; Node.prototype.close = function () { this.open = false; this.dispatchEvent({ type: 'close', target: this }); }; Node.prototype.remove = function () { const p = this.parentNode; if (p) { p.kids = p.kids.filter((k) => k !== this); this.parentNode = null; } };
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), arg = (k) => { const i = process.argv.indexOf(k); return i < 0 ? null : process.argv[i + 1]; };
const APP = process.env.DETAILCRAFT_APP || path.join(ROOT, 'public_html/assets/apps/detailcraft', arg('--build') || 'dev'), load = (f) => import(pathToFileURL(path.join(APP, f)).href), I = await load('i18n.js'), t = I.t;
const words = Object.fromEntries(['en', 'es-MX', 'es-ES'].map((l) => [l, JSON.parse(fs.readFileSync(path.join(APP, 'lang', l + '.json'), 'utf8'))])); I.init({ strings: words.en });
let pass = 0, fail = 0;
const say = (v) => String(typeof v === 'string' ? v : JSON.stringify(v)).slice(0, 500), ok = (c, m, x = '') => { if (c) pass++; else { fail++; console.log('FAIL ' + m + (x === '' ? '' : ' — ' + say(x))); } };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m, say(a) + ' vs ' + say(b)), near = (a, b, m, tol = 0.01) => ok([a].flat(3).length === [b].flat(3).length && [a].flat(3).every((v, i) => Math.abs(v - [b].flat(3)[i]) <= tol), m, `${JSON.stringify(a)} vs ${JSON.stringify(b)}`);
const part = async (name, fn) => { try { await fn(); } catch (e) { ok(false, name + ': ' + String(e.stack).split('\n').slice(0, 4).join(' | ')); } };
const Md = await load('model.js'), Ge = await load('gen-make.js'), Bu = await load('build.js'), Fa = await load('cover/faces.js'), Cb = await load('cover/cover-build.js'), Pl = await load('cover/place.js'), Bo = await load('cover/body.js'), Sh = await load('cover/shapes.js'), Ui = await load('cover/cover-ui.js');
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], at = ({ o, u, s }, [a, b], h = 0) => { const n = cross(u, s); return o.map((v, i) => v + u[i] * a + s[i] * b + n[i] * h); };
const ray = (plane, p) => ({ o: at(plane, p, 20000), d: cross(plane.u, plane.s).map((v) => -v) }), mid = (f) => [0, 1].map((k) => f.ring.reduce((q, p) => q + p[k], 0) / f.ring.length);
const FLAT = { o: [0, 0, 5000], u: [1, 0, 0], s: [0, 1, 0] }, lay = (o = {}) => { const m = new Md.Model(Md.starterState('S')), w = { id: 'l1', phase: 1, no: 1, kind: 'roof', shape: 'R101', plane: FLAT, outline: [[0, 0], [12000, 0], [12000, 6000], [0, 6000]], ...o }; return Cb.makeCover(m.state, Bu.build(m.state), w); };

await part('the face under the pointer', () => {
  const m = new Md.Model(Md.starterState('Hall')); m.change('made', (tx) => Ge.putGen(tx, { rec: { kind: 'portal', bays: '2x6000', ends: 'both', purlin: '8CS2.5x070', girt: '8CS2.5x070', doors: 'L1 3000x3000' }, tr: t })); const built = Bu.build(m.state), F = Fa.allFaces(m.state, built), by = Object.fromEntries(F.map((f) => [f.on.face, f]));
  for (const k of ['S1', 'S2', 'R', 'F', 'B']) eq(Pl.faceAt(F, ray(by[k].plane, mid(by[k])))?.face.on.face, k, k + ' is found from outside');
  const through = Pl.faceAt(F, ray(by.L.plane, [mid({ ring: by.L.holes[0] })[0], 1500])); ok(through?.face.on.face !== 'L', 'a door is no wall: what is behind it is meant', through?.face.on.face);
  eq(Pl.faceAt(F, { o: [0, 0, 90000], d: [0, 0, 1] }), null, 'nothing is behind the eye'); eq(new Set(F.map(Pl.faceKey)).size, F.length, 'every face has a name of its own');
  const w = Pl.recordOf(by.S1, { shape: 'R101', t: NaN, label: '', fix: { ends: NaN, field: 4 }, over: { eave: null } }); eq([w.kind, w.on, 't' in w, 'label' in w, w.fix, 'over' in w], ['roof', { gen: F[0].on.gen, face: 'S1' }, false, false, { field: 4 }, false], 'what was not given is not in the record');
  const made = Cb.makeCover(m.state, built, { ...w, id: 'l1' }, by.S1); eq(Pl.taken(by.S1, [made]), 'l1', 'a slope that has sheets is taken'); eq([Pl.taken(by.S2, [made]), Pl.taken(by.L, [made]), Pl.taken(by.S1, [])], [null, null, null], 'and no other');
});

await part('by points', () => {
  const R = Pl.planeThrough([[0, 0, 3000], [6000, 0, 3000], [6000, 4000, 3400], [0, 4000, 3400]]); eq(R.kind, 'roof', 'a slope is a roof'); near(cross(R.plane.u, R.plane.s), [0, -0.0995, 0.995], 'it looks up', 0.001); near(R.plane.s, [0, 0.995, 0.0995], 'the ribs go up the slope', 0.001); near(R.outline[2], [6000, Math.hypot(4000, 400)], 'the points in the plane', 0.01);
  const wall = [[0, 0, 0], [6000, 0, 0], [6000, 0, 4000]]; near(cross(Pl.planeThrough(wall, [0, -9000, 1000]).plane.u, Pl.planeThrough(wall, [0, -9000, 1000]).plane.s), [0, -1, 0], 'a wall looks to where one stands'); near(cross(Pl.planeThrough(wall, [0, 9000, 1000]).plane.u, Pl.planeThrough(wall, [0, 9000, 1000]).plane.s), [0, 1, 0], 'also from the other side'); eq(Pl.planeThrough(wall).kind, 'wall', 'a wall');
  eq(Pl.planeThrough([[0, 0, 0], [1000, 0, 0], [3000, 0, 0]]).why, 'line', 'three in one line fix nothing'); eq(Pl.planeThrough([[0, 0, 0], [6000, 0, 0], [6000, 4000, 0], [0, 4000, 300]]), { why: 'off', vars: { d: 300 } }, 'a point out of the plane is said');
});

await part('what is drawn', () => {
  const m = lay({ open: [{ kind: 'hole', u: 2200, s: 1000, w: 1500, h: 1500 }], outline: [[0, 0], [12000, 0], [12000, 6000], [6000, 8000], [0, 6000]] }), area = (Q) => Math.abs(Q.reduce((q, p, i) => q + p[0] * Q[(i + 1) % 4][1] - Q[(i + 1) % 4][0] * p[1], 0)) / 2;
  near(Bo.facesIn(m.ring, m.holes).reduce((q, Q) => q + area(Q), 0), 12000 * 6000 + 12000 * 2000 / 2 - 1500 * 1500, 'a surface as faces has its area', 1);
  for (const ribs of [false, true]) near(m.laid.pieces.reduce((q, p) => q + Bo.pieceBody(m, p, ribs).reduce((s, Q) => s + area(Q), 0), 0), 12000 * 6000 + 12000 * 2000 / 2 - 1500 * 1500, 'so do its sheets, ribs ' + ribs, 5);
  const p = m.laid.pieces[1]; eq(Bo.pieceAt(m, (p.u0 + p.u1) / 2, 500)?.key, p.key, 'a click finds its sheet'); eq([Bo.pieceAt(m, 3000, 1700), Bo.pieceAt(m, -5, 500), Bo.pieceAt(m, 500, 7900)], [null, null, null], 'not in a hole nor past the edge');
  const F = Bo.foldsOf(Sh.SHAPES.R101, 0, 1008); near(F.reduce((q, [a, , b]) => q + b - a, 0), 1008, 'the folds go over the whole sheet'); near(Math.max(...F.flatMap((f) => [f[1], f[3]])), Sh.SHAPES.R101.depth, 'as high as its ribs'); near(Bo.foldsOf(Sh.SHAPES.R101, 300, 400).at(-1)[2], 400, 'a ripped one is cut');
  const B = Bo.blocksOf(lay({ outline: [[0, 0], [200000, 0], [200000, 6000], [0, 6000]] })); ok(B.length >= 5 && B.every((b) => b.r < 30000), 'neighbours are kept together', B.map((b) => Math.round(b.r)));
});

await part('changes by dragging', () => {
  const m = lay(); near(Object.values(Pl.openingFrom(m, at(FLAT, [3004, 2996]), at(FLAT, [1002, 1001]))), [1000, 1000, 2000, 2000], 'two corners, in any order, on whole centimeters'); eq(Pl.openingFrom(m, at(FLAT, [0, 0]), at(FLAT, [3, 900])).why, 'fit', 'too narrow'); eq(Pl.startAt(m, 1234), { start: 1230, way: 1 }, 'a start line'); eq(Pl.startAt(lay({ start: 'right' }), 0).way, -1, 'the way of laying stays');
  for (const o of [{}, { start: 'right' }, { start: 'middle' }, { start: 3000 }, { start: 5000, way: -1 }]) {
    const w = lay(o), d = Pl.divide(w, 5000), a = lay({ ...o, ...Object.fromEntries(Object.entries(d.patch).map(([k, v]) => [k, v ?? undefined])) }), { id, ...rest } = d.more, b = lay(rest), key = (l) => l.laid.pieces.map((p) => [p.u0, p.u1, p.s0, p.s1].map(Math.round).join()).sort();
    eq([...key(a), ...key(b)].sort(), key(w), 'divided, the sheets are where they were: ' + JSON.stringify(o)); ok(!('no' in d.more) && id === undefined && a.laid.pieces.length && b.laid.pieces.length, 'two surfaces', d);
  }
  const L = Pl.divide(lay({ over: { left: 40, right: 60, eave: 50 }, open: [{ kind: 'hole', u: 500, s: 500, w: 900, h: 900 }, { kind: 'hole', u: 9000, s: 500, w: 900, h: 900 }] }), 5000); eq([L.patch.over, L.more.over], [{ left: 40, eave: 50 }, { right: 60, eave: 50 }], 'no overhang where they meet'); eq([L.patch.open.length, L.more.open.length, L.more.open[0].u], [1, 1, 9000], 'each keeps its openings');
  eq([{}, { start: 'right' }].map((o) => { const d = Pl.divide(lay(o), 5000); return [d.patch.start, d.more.start].map((v) => typeof v); }), [['string', 'number'], ['number', 'string']], 'the side with the start keeps it by its name, so it follows the edge');
  eq(Pl.divide(lay({ outline: [[0, 0], [900, 0], [900, 6000], [0, 6000]] }), 400), { why: 'one' }, 'one sheet is not divided');
});

// ---- the tool, with a view that only gives rays ----
const make = (rec = {}) => {
  const m = new Md.Model(Md.starterState('Hall')), cache = new Map(), said = [], ST = { model: m, tool: 'select', sel: null, multi: [], curPhase: 1, hidden: {}, workspace: null }, shown = { list: [], mark: null, sel: null };
  if (rec) m.change('made', (tx) => Ge.putGen(tx, { rec: { kind: 'portal', spans: '20000', bays: '3x6000', purlin: '8CS2.5x070', girt: '8CS2.5x070', ...rec }, tr: t }));
  const again = () => { ST.built = Bu.build(m.state); ST.built.covers = Cb.coversMade(m.state, ST.built, { cache }); }; again();
  ST.view = { canvas: { clientWidth: 1000, clientHeight: 800 }, ray: (l) => l.ray || { o: [0, 0, 50000], d: [0, 0, -1] }, drawOverlay() {}, updateHover() {}, setSelection() {}, focusPoint(p) { shown.focus = p; }, coverLayer: { show(l) { shown.list = l; }, mark(id, key) { shown.mark = key ? id + '/' + key : null; } } };
  const box = (attrs, set, read) => { const b = new Node('input'); if (attrs?.id) b.setAttribute('id', attrs.id); b.type = (v) => { b.value = v; set(read(v)); }; return b; }; let ui; const panel = new Node('div'), opts = {}, edits = [];
  const ctx = { ST, opts, print: (x) => said.push(x), edit(label, fn) { let r; try { r = m.change(label, fn); } catch (e) { said.push(e.message); return null; } edits.push(label); again(); ui.refreshed(); ctx.renderProps(); return r === undefined ? true : r; }, setTool(k) { ST.tool = k; ui.toolStarted(k); ctx.renderProps(); if (['cover', 'coveropen', 'covercut'].includes(k)) ui.started(); }, deleteSelection() {}, ask: async (q) => { shown.ask = q; return shown.answer; }, root: document.body, restoreFocus() {}, dims: () => ({ units: 'mm' }), storage: () => null, download: async () => true, fileHost: () => ({ openFile: async () => [] }),
    renderProps() { panel.replaceChildren(...(ST.tool !== 'select' ? ui.options() : ST.multi.length > 1 ? ui.many(ST.multi.map((r) => r.id)) : ST.sel?.kind === 'cover' && m.state.covers?.some((w) => w.id === ST.sel.id) ? ui.props(m.state.covers.find((w) => w.id === ST.sel.id)) : [])); },
    setSelection(l) { ST.sel = l[0] || null; ST.multi = l.length > 1 ? l : []; ctx.renderProps(); }, field: (label, input) => { const b = new Node('label'); b.append(label); return [b, input]; }, numIn: (v, set, o) => { const b = box(o, set, (x) => (x === '' ? NaN : Number(x))); b.value = v; return b; }, textIn: (v, set, o) => box(o, set, String), selectIn: (l, v, set, o) => { const b = box(o, set, (x) => x); b.list = l; b.value = v; return b; }, phaseField: () => [], xfBlock: () => [] };
  ui = Ui.mountCover(ctx); const face = (k) => ui.faces.find((f) => f.on.face === k), press = (sel) => { const b = panel.querySelector(sel); if (!b) throw new Error('no ' + sel); b.click(); }, type = (id, v) => { const b = [...panel.walk()].find((q) => q.getAttribute('id') === 'dc-cv-' + id); if (!b) throw new Error('no box ' + id); b.type(v); };
  return { m, ST, ui, said, shown, panel, opts, edits, ctx, press, type, face, over: (k, p) => { const f = face(k); return { ray: ray(f.plane, p || mid(f)) }; }, click: (l) => ST.view.partPick.click(null, l), move: (l) => ST.view.partPick.move(l), last: () => said.at(-1), covers: () => m.state.covers || [] };
};
const enter = (key) => ({ key, preventDefault() {}, target: null });

await part('choose faces and make them', () => {
  const g = make(); g.ctx.setTool('cover'); eq(g.last(), t('app.tool.how.cover'), 'it says what it waits for'); g.move(g.over('S1')); ok(g.last().startsWith(t('cover.face.S', { n: 1 })) && g.ST.view.preview?.length && g.ST.view.previewFill.quads.length, 'the slope lights up and is named', g.last()); g.move({ ray: { o: [0, 0, 90000], d: [0, 0, 1] } }); ok(!g.ST.view.preview, 'and goes out again');
  g.click(g.over('S1')); g.click(g.over('R')); eq(g.ui.chosen.length, 2, 'two faces'); ok(/36 sheets/.test(g.last()) && g.last().includes(t('cover.sum.noweight')), 'how many, and no weight without a thickness', g.last()); eq(g.shown.list.length, 2, 'they are shown before they are made'); g.click(g.over('R')); eq(g.ui.chosen.length, 1, 'a second click lets one go'); g.click(g.over('R'));
  eq(g.covers().length, 0, 'nothing is in the model yet'); g.type('t', 0.5); g.type('max', 6000); g.type('eave', 80); ok(/kg/.test(g.last()), 'with a thickness it has a weight', g.last()); ok(g.ui.key(enter('Enter')), 'Enter is taken'); const [a, b] = g.covers(); eq(g.edits, [t('cover.undo.add')], 'one step for both'); eq([a.on.face, a.t, a.max, a.over, a.lap, b.on.face, b.over, b.lap], ['S1', 0.5, 6000, { eave: 80 }, 200, 'R', undefined, undefined], 'both have what was typed; an overhang and a lap are for the roof');
  ok(a.was?.plane && a.was.outline.length === 4, 'where it was is kept'); eq([g.ST.tool, g.ST.multi.length, g.shown.list.length], ['select', 2, 0], 'the tool ends and both are selected'); g.type('w-t', 0.7); eq(g.covers().map((w) => w.t), [0.7, 0.7], 'several are changed in one step'); eq(g.edits.length, 2, 'one more step');
  g.ctx.setTool('cover'); g.move(g.over('S1')); ok(g.last().includes(t('cover.taken')), 'a slope with sheets is told', g.last()); g.click(g.over('S1')); eq([g.ui.chosen.length, g.last()], [0, t('cover.taken')], 'and not taken twice'); g.click(g.over('S2')); ok(g.ui.key(enter('Backspace')) && !g.ui.chosen.length, 'Backspace lets the last one go'); g.click(g.over('S2')); ok(g.ui.back() && !g.ui.chosen.length && g.ST.tool === 'cover', 'Escape lets all go'); ok(!g.ui.back(), 'the next one leaves the tool');
  const e = make(null); e.ctx.setTool('cover'); eq(e.last(), t('cover.none.at-all'), 'without purlins it says what is missing');
});

await part('a shape without a width, and one of the project', () => {
  const g = make(); g.ctx.setTool('cover'); g.click(g.over('S1')); const free = Object.values(Sh.SHAPES).find((s) => !s.cover && s.form !== 'deck' && s.use.includes('roof')); g.type('shape', free.key); g.type('wide', ''); g.ui.key(enter('Enter')); eq([g.covers().length, g.last()], [0, t('cover.prob.wide')], 'it has to be typed'); g.type('wide', 800); g.ui.key(enter('Enter')); eq([g.covers()[0].wide, g.covers()[0].shape], [800, free.key], 'then it is made');
  ok(!g.panel.querySelectorAll('input').some((b) => b.list?.some(([k]) => Sh.SHAPES[k]?.form === 'deck')), 'steel deck is not offered yet');
  g.ctx.setTool('cover'); g.type('shape', '+'); const win = document.body.children.at(-1); ok(win?.open && win.dataset.spEditor === '', 'another shape: its assistant opens'); eq(g.opts.cover.shape, free.key, 'and nothing is chosen until it is made'); win.close(); let id; g.ctx.edit('own', (tx) => { id = tx.addCoverShape({ name: 'Mine', source: 'Drawing 1', use: ['roof'], form: 'rib', cover: 1000, pitch: 200, depth: 30, top: 25, base: 60, coil: 1220, gauges: [{ label: '26', t: 0.45 }, { label: '24', t: 0.6 }] }); });
  g.type('shape', id); ok(['edit', 'copy', 'off', 'list'].every((k) => g.panel.querySelector('[data-cv-shape-' + k + ']')), 'one of the project can be changed, copied and deleted'); g.click(g.over('S2')); g.type('label', '24'); ok(/kg/.test(g.last()), 'a gauge of its table has its thickness', g.last()); g.type('shape', 'R101'); g.type('shape', id); eq(g.opts.cover.label, '', 'a gauge is not taken along to another shape'); g.type('label', '24'); g.ui.key(enter('Enter')); const w = g.covers().at(-1); eq([w.shape, w.label, w.t], [id, '24', undefined], 'the gauge is kept, not a thickness'); g.ctx.setSelection([{ kind: 'cover', id: w.id }]); g.type('w-gauge', '26'); eq(g.covers().at(-1).label, '26', 'and changed in the panel');
});

await part('by points, on the screen', () => {
  const g = make(null); g.ctx.setTool('cover'); g.press('[data-cv-how="points"]'); eq([g.ST.view.partPick, g.ui.typed()], [null, true], 'now points are asked for'); for (const p of [[0, 0, 4000], [6000, 0, 4000], [6000, 6000, 4000]]) g.ui.click({ p }); g.ui.click({ p: [0, 6000, 4600] }); ok(g.last().includes('600'), 'a point out of the plane is refused', g.last()); g.ui.click({ p: [0, 6000, 4000] }); ok(/6 sheets/.test(g.last()), 'shown while it grows', g.last());
  const lines = (p) => { g.ui.hover({ p }); return JSON.stringify(g.ST.view.preview); }; g.ui.key(enter('Backspace')); ok(lines([1000, 6000, 4000]) !== lines([2000, 6000, 4000]), 'the line follows the pointer'); g.ui.click({ p: [0, 6000, 4000] }); g.ui.click({ p: [0, 0, 4000] }); eq([g.covers().length, g.covers()[0]?.outline.length, g.covers()[0]?.on], [1, 4, undefined], 'a click on the first point closes it');
});

await part('a wall by points looks to where one stood', () => {
  const g = make(null), look = (y) => { g.ST.view.ray = () => ({ o: [3000, y, 2000], d: [0, -Math.sign(y), 0] }); }; g.ctx.setTool('cover'); g.press('[data-cv-how="points"]'); look(-9000); for (const p of [[0, 0, 0], [6000, 0, 0], [6000, 0, 4000], [0, 0, 4000]]) g.ui.click({ p }); const shown = g.shown.list[0].plane; look(9000); g.ui.key(enter('Enter')); const w = g.covers()[0]; near([w.plane.u, w.plane.s], [shown.u, shown.s], 'it is made as it was shown, also when the view was turned'); near(cross(w.plane.u, w.plane.s), [0, -1, 0], 'to the side of the third point');
});

await part('one surface: opening, dividing, laps, start, letting go', () => {
  const g = make(); g.ctx.setTool('cover'); g.click(g.over('S1')); g.type('max', 8000); g.ui.key(enter('Enter')); const id = g.covers()[0].id, made = () => g.ST.built.covers.get(id), on = (u, s) => ({ ray: ray(made().plane, [u, s]) }), u0 = Math.min(...made().ring.map((p) => p[0])), rec = () => g.covers().find((w) => w.id === id);
  g.press('[data-cv-open]'); eq(g.ST.tool, 'coveropen', 'an opening'); g.click(on(u0 + 2000, 2000)); g.click(on(u0 + 4000, 4000)); eq(rec().open?.map(({ kind, s, w, h }) => [kind, s, w, h]), [['hole', 2000, 2000, 2000]], 'by two corners; in a roof it is no door'); g.ui.back(); eq([g.ST.tool, g.ST.sel?.id], ['select', id], 'Escape goes back to it');
  const s0 = Math.min(...made().ring.map((p) => p[1])), shown = (k) => Number([...g.panel.walk()].find((q) => q.getAttribute('id') === 'dc-cv-op0-' + k).value); near([shown('u'), shown('s')], [2000, 2000 - s0], 'its place is told from the left edge and from the eave', 6); g.type('op0-u', 3000); g.type('op0-s', 1500); near([rec().open[0].u, rec().open[0].s], [u0 + 3000, s0 + 1500], 'and typed from there', 0.1); g.type('op0-w', ''); eq(rec().open[0].w, 2000, 'an empty box changes nothing'); g.press('[data-cv-open-off]'); ok(!rec().open, 'and it is taken out');
  const J = g.ui.grips.list().find((q) => q.part === 'joint'), sup = made().supports.map((q) => q.s), to = sup[sup.findIndex((s) => Math.abs(s - J.j.s) < 1) - 1]; g.ui.grips.begin(J); ok(g.ui.grips.move(J, at(made().plane, [J.j.u, to + 300])), 'an end lap is dragged'); g.ui.grips.end(J); ok(rec().joints && made().laid.joints.every((j) => Math.abs(j.s - to) < 1), 'it goes to the nearest support', [to, made().laid.joints[0]]);
  const was = JSON.stringify(rec().joints), K = g.ui.grips.list().find((q) => q.part === 'joint'); g.ui.grips.begin(K); g.ui.grips.move(K, at(made().plane, [K.j.u, sup[0]])); g.ui.grips.end(K); eq([JSON.stringify(rec().joints), g.last()], [was, t('cover.joint.no')], 'where a sheet would be too long it does not go'); g.press('[data-cv-joints]'); ok(!rec().joints && Math.abs(made().laid.joints[0].s - J.j.s) < 1, 'a button puts it back');
  const S = g.ui.grips.list().find((q) => q.part === 'start'); g.ui.grips.begin(S); g.ui.grips.move(S, at(made().plane, [u0 + 500, 0])); g.ui.grips.end(S); near(rec().start, Math.round((u0 + 500) / 10) * 10, 'the start line is dragged'); eq(g.last(), t('cover.v.start.at', { u: '500' }), 'and told from the left edge'); g.m.undo(); g.ctx.edit('x', () => 1); eq(rec().start, 'left', 'undone');
  const n = made().laid.pieces.length; g.ui.picked({ kind: 'cover', id }, '3.1'); ok(g.panel.querySelector('[data-cv-sheet="3.1"]') && g.shown.mark === id + '/3.1', 'a clicked sheet shows its data'); g.press('[data-cv-divide]'); g.click(on(u0 + 7000, 1500)); eq([g.covers().length, [...g.ST.built.covers.values()].reduce((q, m) => q + m.laid.pieces.length, 0)], [2, n], 'divided, with as many sheets');
  g.ctx.setSelection([{ kind: 'cover', id }]); const p0 = made().laid.pieces.map((p) => at(made().plane, [p.u0, p.s0])); g.press('[data-cv-points]'); ok(!rec().on && rec().plane, 'free from the building'); near(made().laid.pieces.map((p) => at(made().plane, [p.u0, p.s0])).slice(0, 5), p0.slice(0, 5), 'it stays where it was', 0.1);
});

await part('what belongs to one shape does not stay with another', () => {
  const g = make(); g.ctx.setTool('cover'); g.type('shape', 'PBR'); g.click(g.over('S1')); g.click(g.over('S2')); g.ui.key(enter('Enter')); const [a, b] = g.covers().map((w) => w.id), rec = (id) => g.covers().find((w) => w.id === id), of = (id) => g.ST.built.covers.get(id);
  eq([rec(a).fix, rec(a).lap], [{ ends: 6, field: 3, screw: '#12-14 x 1-1/4 in', stitchScrew: '1/4-14 x 7/8 in' }, 152], 'what the papers of this shape say'); g.ctx.setSelection([{ kind: 'cover', id: a }]); g.type('w-t', 0.5); g.type('w-kg', 4.4); near(of(a).metre, 4.4, 'a typed weight'); g.type('w-fix-field', 5);
  g.type('w-shape', 'R101'); eq([rec(a).kg, rec(a).lap, rec(a).fix], [undefined, 200, { field: 5 }], 'its weight, its lap and its screws go; what a person typed stays'); near(of(a).metre, 1.219 * 0.5 * 7.85, 'the weight is that of the new shape', 0.001);
  g.type('w-kg', 4); g.type('w-t', 0.6); eq(rec(a).kg, undefined, 'a typed weight was of the thickness it had'); near(of(a).metre, 1.219 * 0.6 * 7.85, 'so it is worked out again', 0.001); g.type('w-screw', ' #12-14 x 7/8 in '); g.type('w-stitchScrew', '1/4-14 x 7/8 in'); eq(rec(a).fix, { field: 5, screw: '#12-14 x 7/8 in', stitchScrew: '1/4-14 x 7/8 in' }, 'the screws can be typed'); g.type('w-screw', ''); eq('screw' in rec(a).fix, false, 'and taken away');
  const n = g.edits.length; g.ctx.setSelection([a, b].map((id) => ({ kind: 'cover', id }))); g.type('w-shape', 'R72'); eq([a, b].map((id) => [rec(id).shape, rec(id).lap, rec(id).fix?.ends]), [['R72', 200, undefined], ['R72', 200, undefined]], 'several at once, each from what it had'); eq(g.edits.length, n + 1, 'in one step');
});

await part('a door stays open when a part of its wall is let go', () => {
  const g = make({ doors: 'R2 3000x3000' }), rec = () => g.covers().find((w) => w.id === id); g.ctx.setTool('cover'); g.click(g.over('R', [mid(g.face('R'))[0], 4500])); g.ui.key(enter('Enter')); const id = g.covers()[0].id, made = () => g.ST.built.covers.get(id); eq(made().holes.length, 1, 'the wall has a door'); const r = Pl.divide(made(), made().clear[0][1][0] + 2500); g.ctx.edit('x', (tx) => { tx.editCover(id, r.patch); return tx.addCover({ ...r.more, phase: 1 }); });
  g.ctx.setSelection([{ kind: 'cover', id }]); const was = made().laid.pieces.map((p) => [p.key, Math.round(p.len)]); ok(made().holes.length === 1, 'so has this part of it'); g.press('[data-cv-points]'); eq([rec().on, rec().open?.length], [undefined, 1], 'its door is its own now'); eq(made().laid.pieces.map((p) => [p.key, Math.round(p.len)]), was, 'with the same sheets');
});

await part('a surface whose drawing was issued', async () => {
  const g = make(); g.ctx.setTool('cover'); g.click(g.over('S1')); g.ui.key(enter('Enter')); const id = g.covers()[0].id, rec = () => g.covers()[0], box = () => [...g.panel.walk()].find((q) => q.getAttribute('id') === 'dc-cv-w-start'), p = g.ST.built.covers.get(id).laid.pieces[0];
  g.ui.picked({ kind: 'cover', id }, p.key); ok(g.panel.querySelector(`[data-cv-sheet="${p.key}"]`).textContent.includes('RS1'), 'a clicked sheet says its mark'); g.ui.showSheet({ id, key: '3.1' }); ok(g.shown.mark === id + '/3.1' && g.last().includes('RS1'), 'a mark of the lists goes to its sheet', g.last());
  g.shown.ask = null; g.type('w-start', 'right'); await tick(); eq([rec().start, g.shown.ask], ['right', null], 'before that nobody is asked'); g.m.state.issues = [{ sheet: 'cover:' + id, number: 'SH-01', rev: 'A' }]; g.shown.answer = 'cancel'; g.type('w-start', 'left'); await tick(); ok(g.shown.ask?.text === t('cover.issued.text') && rec().start === 'right', 'then it asks, and a no leaves it', rec().start);
  g.shown.answer = 'go'; g.type('w-start', 'left'); await tick(); eq(rec().start, 'left', 'a yes moves it'); g.shown.ask = null; g.type('w-t', 0.6); await tick(); eq([rec().t, g.shown.ask], [0.6, null], 'the rest is changed without a question');
  const S = g.ui.grips.list().find((q) => q.part === 'start'), u0 = Math.min(...g.ST.built.covers.get(id).ring.map((q) => q[0])); g.shown.answer = 'cancel'; g.ui.grips.begin(S); g.ui.grips.move(S, at(g.ST.built.covers.get(id).plane, [u0 + 500, 0])); g.ui.grips.end(S); await tick(); ok(g.shown.ask && rec().start === 'left', 'dragging it asks too', rec().start);
});

await part('the longest sheet of a shape of the project', async () => {
  const g = make(); let k; g.ctx.edit('own', (tx) => { k = tx.addCoverShape({ name: 'Mine', source: 'Leaflet 1', form: 'rib', cover: 1000, pitch: 250, depth: 35, top: 30, base: 80, lapped: 1, maxLen: 7500 }); }); g.ctx.setTool('cover'); g.click(g.over('S1')); g.ui.key(enter('Enter')); const id = g.covers()[0].id, rec = () => g.covers()[0], max = () => g.ST.built.covers.get(id).rules.max; g.ctx.setSelection([{ kind: 'cover', id }]);
  g.type('w-max', 6000); g.type('w-max', ''); eq(rec().max, 6000, 'with a shape that does not say it, an empty box changes nothing'); g.ctx.edit('to it', (tx) => tx.editCover(id, { shape: k })); eq(max(), 6000, 'what the surface says goes first'); g.type('w-max', ''); eq([rec().max, max()], [undefined, 7500], 'an empty box follows the shape again');
});

await part('what its shape says is in the panel', () => {
  const g = make(), base = { source: 'Leaflet 1', use: ['roof'] }, add = (o) => { let k; g.ctx.edit('own', (tx) => { k = tx.addCoverShape({ ...base, ...o }); }); return k; }, says = () => g.panel.querySelector('[data-cv-data]')?.textContent;
  const wave = add({ name: 'Wave', form: 'wave', cover: 1050, pitch: 210, depth: 42, sideLap: 80, gauges: [{ label: '26', t: 0.45, span: 1200 }, { label: '24', t: 0.6 }], maxSpan: 1800 }), seam = add({ name: 'Pan', form: 'seam', cover: 400, depth: 50, seam: 90, clips: { n: 2, kind: 'sliding', screws: 3 } }), bare = add({ name: 'Bare', form: 'seam', cover: 400, depth: 50, seam: 180 }), old = add({ name: 'Old', form: 'wave', cover: 798, pitch: 76, depth: 18, lapped: 1.5 });
  g.ctx.setTool('cover'); g.click(g.over('S1')); g.ui.key(enter('Enter')); const id = g.covers()[0].id, to = (o) => { g.ctx.edit('to', (tx) => tx.editCover(id, o)); g.ctx.setSelection([{ kind: 'cover', id }]); return says(); }; g.ctx.setSelection([{ kind: 'cover', id }]);
  eq([to({ shape: wave, t: 0.45, label: '26' }), to({ t: 0.6, label: '24' })], ['5 waves in the cover width, 210 mm apart. Side lap 80 mm. Supports up to 1,200 mm apart, as its supplier says.', '5 waves in the cover width, 210 mm apart. Side lap 80 mm. Supports up to 1,800 mm apart, as its supplier says.'], 'waves, lap, and the limit of the gauge or of the shape');
  eq(to({ shape: seam, label: null }), 'Seam closed at 90°. Clips: 2 per support, sliding, 3 screws in each.', 'a seam and its clips'); eq(to({ shape: bare }), 'Seam closed at 180°.', 'clips nobody gave are not made up'); eq(to({ shape: old }), 'Side lap 114 mm.', 'half a wave is no number of waves');
});

await part('problems, and a building that goes', async () => {
  const g = make(); g.ctx.setTool('cover'); g.click(g.over('S1')); g.click(g.over('R')); g.ui.key(enter('Enter')); eq(g.ui.problems(), [], 'a good roof has none'); const id = g.covers()[0].id; g.ctx.setSelection([{ kind: 'cover', id }]); g.type('w-max', 1000); const P = g.ui.problems(); eq([P.length, P[0].code, P[0].severity, P[0].about[0].id], [1, 'cover.reach', 'error', id], 'one line for all sheets that are too long'); ok(P[0].text.includes('1,000'), 'in words', P[0].text);
  g.ctx.setSelection([]); ok(g.ui.showProblem(P[0]) && g.ST.sel.id === id && g.shown.mark && g.shown.focus, 'a click goes to the sheet', g.shown.mark); ok(!g.ui.showProblem({ id: 'cover:l999:reach:' }), 'one that is gone goes nowhere');
  const all = g.m.state.members.map((q) => ({ kind: 'member', id: q.id })), roof = g.covers().map((w) => w.id); eq(g.ui.standOn(all), roof, 'with all the steel both lose what they stand on'); eq(g.ui.standOn(all.slice(1)), [], 'while some is left they do not'); eq(g.ui.standOn([...all, { kind: 'cover', id }]), roof.slice(1), 'one that is deleted too is not asked for'); eq(g.ui.onGen(g.m.state.gens[0].id), roof, 'the sheets on a form');
  g.shown.answer = 'keep'; eq(await g.ui.askGone(roof), 'keep', 'it asks'); ok(g.shown.ask.text.includes('2') && g.shown.ask.buttons.length === 3, 'with three answers', g.shown.ask); g.shown.ask = null; await g.ui.askGone([]); eq(g.shown.ask, null, 'not without sheets'); await tick();
});

await part('a form that lets its steel go', () => {
  const g = make(); g.ctx.setTool('cover'); g.click(g.over('S1')); g.ui.key(enter('Enter')); const gen = g.m.state.gens[0].id, id = g.covers()[0].id, spots = () => g.ST.built.covers.get(id).laid.pieces.map((p) => at(g.ST.built.covers.get(id).plane, [p.u0, p.s0])), was = spots(), n = g.ST.built.covers.get(id).supports.length;
  g.ctx.edit('go', (tx) => { g.ui.loosen(tx, g.ui.onGen(gen)); return Ge.dropGen(tx, gen, { steel: false }); }); const m = g.ST.built.covers.get(id); ok(!g.covers()[0].on && !m.lost && !m.problems.length, 'the sheets are not lost', m.problems.slice(0, 2)); eq(m.supports.length, n, 'the same purlins hold them'); near(spots(), was, 'where they were', 0.1);
});

await part('words', () => {
  const src = fs.readFileSync(path.join(APP, 'cover/cover-ui.js'), 'utf8'), keys = new Set([...src.matchAll(/'((?:cover|app|rc|gwall)\.[\w.-]*[\w-])'/g)].map((q) => q[1])); for (const k of ['S', 'L', 'R', 'F', 'B', 'steel.roof', 'steel.wall']) keys.add('cover.face.' + k); for (const k of ['what', 'reach', 'short', 'joint-off', 'narrow', 'bare', 'check', 'lost', 'shape', 'wide', 'slope', 'lap', 'twice']) keys.add('cover.prob.' + k); for (const k of ['door', 'window', 'hole', 'skylight']) keys.add('cover.v.open.' + k);
  for (const k of ['cover', 'coveropen', 'covercut']) keys.add('app.props.place.' + k).add('app.tool.how.' + k); const no = [...keys].filter((k) => ['en', 'es-MX', 'es-ES'].some((l) => words[l][k] === undefined)); eq(no, [], 'every text is there in the three languages');
});

await part('speed', () => {
  const m = new Md.Model(Md.starterState('S')), built = Bu.build(m.state), w = { id: 'l1', phase: 1, no: 1, kind: 'roof', shape: 'R101', plane: FLAT, outline: [[0, 0], [403200, 0], [403200, 6000], [0, 6000]] }, ms = []; let n = 0; for (let i = 0; i < 9; i++) { const a = performance.now(); n = Cb.makeCover(m.state, built, { ...w, t: 0.5 + i / 100 }).laid.pieces.length; ms.push(performance.now() - a); } ms.sort((a, b) => a - b); console.log(`  ${n} sheets laid again in ${ms[4].toFixed(1)} ms`); ok(n === 400 && ms[4] < 50, 'one surface of 400 sheets in less than 50 ms', ms[4]);
});

console.log(`test-detailcraft-cover-place: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
