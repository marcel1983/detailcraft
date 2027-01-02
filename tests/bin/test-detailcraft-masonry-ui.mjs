#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-masonry-ui.mjs — walls of block or brick on the screen (mas/mas-ui.js) on a stand-in page: drawn by clicks, the chain, its panel with what avoids the cuts, doors and windows, its grips, made from a generic wall, its
 * problems; that it is found, selected by a window, caught by the snaps and hidden. Invented walls only.
 *   node bin/test-detailcraft-masonry-ui.mjs [--build dev]
 */
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { Node } from './small-page.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), arg = (k) => { const i = process.argv.indexOf(k); return i < 0 ? null : process.argv[i + 1]; };
const APP = process.env.DETAILCRAFT_APP || path.join(ROOT, 'public_html/assets/apps/detailcraft', arg('--build') || 'dev'), load = (f) => import(pathToFileURL(path.join(APP, f)).href), I = await load('i18n.js'), t = I.t;
I.init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
let pass = 0, fail = 0;
const say = (v) => String(typeof v === 'string' ? v : JSON.stringify(v)).slice(0, 600), ok = (c, m, x = '') => { if (c) pass++; else { fail++; console.log('FAIL ' + m + (x === '' ? '' : ' — ' + say(x))); } }, eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m, say(a) + ' vs ' + say(b));
const part = async (name, fn) => { try { await fn(); } catch (e) { ok(false, name + ': ' + String(e.stack).split('\n').slice(0, 5).join(' | ')); } };
const Md = await load('model.js'), Ui = await load('mas/mas-ui.js'), Ws = await load('winsel.js'), Sn = await load('snaps.js'), Vh = await load('view-hidden.js'), Fb = await load('find-box.js'), { advise } = await load('mas/mas-lay.js');

/** The program round it, small: a plan seen from above at 10 mm a pixel, boxes that hold a value, and one step of undo for each edit. */
function place({ units = 'mm' } = {}) {
  const m = new Md.Model(Md.emptyState('Walls')), said = [], edits = [], panel = new Node('div'), opts = { opening: { kind: 'door', w: 900, h: 2100, sill: 0 } }, hidden = new Set();
  const ST = { model: m, tool: 'select', sel: null, multi: [], curPhase: 1, hidden: { off: (k) => hidden.has(k) }, workspace: null, settings: { genericWalls: true }, inForce: { dims: { units } }, pending: null };
  ST.view = { mode: 'plan', modeOpts: { level: { z: 0 } }, hiddenPhases: new Set(), camera: { isOrthographicCamera: true, top: 4, bottom: -4, zoom: 1 }, activeNodes: () => [], canvas: { getBoundingClientRect: () => ({ height: 800, width: 1000, left: 0, top: 0 }) }, drawOverlay() {}, depthOf: () => 1, rayPlane: (l) => l, toScreen: (p) => ({ x: p[0] / 10, y: p[1] / 10 }) };
  const box = (o, set, read) => { const b = new Node('input'); if (o?.id) b.setAttribute('id', o.id); b.type = (v) => { b.value = v; set(read(v)); }; return b; }; let ui;
  const ctx = { ST, opts, print: (x) => said.push(x), act: (k) => { if (k === 'undo') undo(); }, deleteSelection() {}, setTool(k) { ST.tool = k; ui.toolStarted(k); ctx.renderProps(); if (k === 'mwall') ui.started(); },
    edit(label, fn) { let r; try { r = m.change(label, fn); } catch (e) { said.push(e.message); return null; } edits.push(label); ui.refreshed(); ctx.renderProps(); return r === undefined ? true : r; },
    renderProps() { const w = m.state.masonry?.find((x) => x.id === ST.sel?.id), g = ST.sel?.kind === 'gwall' && m.state.genericWalls?.find((x) => x.id === ST.sel.id); panel.replaceChildren(...(ST.tool === 'mwall' ? ui.options() : w && ST.sel.kind === 'masonry' ? ui.props(w) : g ? ui.detail(g) : [])); },
    setSelection(l) { ST.sel = l[0] || null; ST.multi = l.length > 1 ? l : []; ctx.renderProps(); }, field: (label, input) => { const b = new Node('label'); b.append(label); return [b, input]; }, numIn: (v, set, o) => { const b = box(o, set, (x) => (x === '' ? NaN : Number(x))); b.value = v; return b; }, textIn: (v, set, o) => { const b = box(o, set, String); b.value = v; return b; }, selectIn: (l, v, set, o) => { const b = box(o, set, (x) => x); b.list = l; b.value = v; return b; }, phaseField: () => [], xfBlock: () => [] };
  const undo = () => { m.undo(); ui.refreshed(); ctx.renderProps(); };
  ui = Ui.mountMasonry(ctx); const by = (id) => [...panel.walk()].find((q) => q.getAttribute?.('id') === id), need = (b, what) => { if (!b) throw new Error('no ' + what); return b; };
  return { m, ST, ui, said, edits, panel, opts, ctx, hidden, undo, by, last: () => said.at(-1), walls: () => m.state.masonry || [], set: (id, v) => need(by(id), id).type(v), press: (q) => need(panel.querySelector(q), q).click(), text: (q) => panel.querySelector(q)?.textContent || '', all: (q) => panel.querySelectorAll(q), click: (x, y) => ui.click({ p: [x, y, 0] }), key: (k) => ui.key({ key: k, preventDefault() {}, target: null }), pick(id, kind = 'masonry') { ctx.setTool('select'); ctx.setSelection([{ kind, id }]); } };
}
const one = (L = 2780, o = {}) => { const H = place(); let id; H.m.change('w', (tx) => { id = tx.addMasonry({ a: [0, 0], b: [L, 0], z0: 0, z1: 2400, piece: { l: 390, h: 190, t: 120 }, ...o }); }); H.pick(id); H.edits.length = 0; return Object.assign(H, { id, w: () => H.walls().find((x) => x.id === id) }); };

await part('drawn by clicks', () => {
  const H = place(), bytes = H.m.toJSON(); H.ctx.setTool('mwall'); eq(H.last(), t('app.tool.how.mwall'), 'the tool says what to click'); eq([H.by('dc-mw-piece').value, H.by('dc-mw-joint').value, H.by('dc-mw-head').value], ['block15', 10, 10], 'a first piece with its joints'); ok(H.panel.querySelector('[data-mas-proposal]'), 'its size is to be verified'); ok(!H.by('dc-mw-l'), 'and not asked for'); ok(!H.panel.querySelector('[data-mas-end]'), 'nothing to end yet');
  H.click(0, 0); eq(H.last(), t('gwall.first'), 'the other end'); eq(H.edits.length, 0, 'the first click makes nothing'); H.ui.hover({ p: [3000, 0, 0] }); ok(H.ST.view.preview?.length, 'the wall is shown before the click'); H.click(3000, 0); eq(H.walls().map((w) => [w.a, w.b, w.z0, w.z1, w.piece.t, w.bond, w.phase]), [[[0, 0], [3000, 0], 0, 3000, 143, 'running', 1]], 'the second makes the wall'); eq(H.edits, [t('mas.undo.add')], 'one step'); ok(H.last().endsWith(t('gwall.next')), 'and the chain goes on', H.last());
  H.click(3000, 4000); eq(H.walls()[1].a, [3000, 0], 'from where the last one ended'); H.key('Backspace'); eq([H.walls().length, H.last()], [1, t('gwall.next')], 'Backspace takes it back'); H.click(3000, 2000); H.undo(); eq(H.walls().length, 1, 'undo too'); H.click(3000, 5000); eq(H.walls()[1].a, [3000, 0], 'the next one starts where the undone one did');
  H.click(0, 0); eq(H.walls().length, 3, 'back at the first point'); ok(H.last().includes(t('mas.corners')) && H.last().endsWith(t('rc.draw.chain-end')), 'it is closed, and says that the corners are not worked out', H.last()); ok(!H.ui.back(), 'no chain is left');
  for (let k = 0; k < 3; k++) H.undo(); eq(H.m.toJSON(), bytes, 'all undone, the file is the one of before');
  H.click(0, 0); H.press('[data-mas-back]'); eq(H.last(), t('app.place.cancelled'), 'a button lets go of the first point'); H.click(0, 0); H.click(2000, 0); H.press('[data-mas-end]'); eq(H.last(), t('rc.draw.chain-end'), 'and one ends the chain'); H.click(0, 0); H.click(5, 0); eq(H.walls().length, 1, 'a wall with no length is refused'); ok(H.last() && H.last() !== t('gwall.first'), 'with the reason', H.last());
});

await part('the panel of a confined wall says nothing that is not so', () => {
  const H = one(6000, { z1: 2700, way: 'confined', conf: { class: 'small' }, open: [{ kind: 'hole', at: 1000, sill: 930, w: 300, h: 300 }] }), s = H.text('[data-mas-said]'); ok(s.includes('12') && !s.includes('14'), 'its courses are those between its dalas', s); ok(!H.panel.textContent.includes(t('mas.nobars')), 'not that it has no bars'); eq([H.all('[data-mas-len]').map((q) => q.dataset.masLen), H.all('[data-mas-sill]').length], [['5630', '6030'], 0], 'the lengths at which no piece is cut are those with its castillos: 2 runs of 2590 or 2790, and 3 x 150');
  H.set('dc-mwp-name', 'Store'); eq([H.w().name, H.w().way, H.w().conf.class], ['Store', 'confined', 'small'], 'and it stays confined when it is edited');
});

await part('what is typed before', () => {
  const H = place(); H.ctx.setTool('mwall'); H.set('dc-mw-joint', 12); H.set('dc-mw-piece', 'other'); ok(H.by('dc-mw-l') && H.by('dc-mw-from'), 'another size is typed'); eq(H.by('dc-mw-t').value, 143, 'from the one that was chosen'); H.set('dc-mw-l', 300); H.set('dc-mw-h', 200); H.set('dc-mw-t', 200); H.set('dc-mw-from', 'Example maker'); ok(!H.panel.querySelector('[data-mas-proposal]'), 'what was typed is not a proposal');
  H.set('dc-mw-height', 2500); H.set('dc-mw-bond', 'stack'); H.set('dc-mw-name', 'Yard'); H.set('dc-mw-start', 'at'); H.set('dc-mw-at', 100); H.set('dc-mw-waste', 5); H.click(0, 0); H.click(4000, 0); const w = H.walls()[0];
  eq([w.piece, w.joint, w.head, w.bond, w.z1, w.name, w.start, w.waste], [{ l: 300, h: 200, t: 200, from: 'Example maker' }, 12, 10, 'stack', 2500, 'Yard', 100, { pieces: 5, mortar: 0 }], 'all of it is in the wall'); H.click(4000, 3000); eq(H.walls()[1].name, undefined, 'the name was of that one only');
  const Q = place(); Q.ctx.setTool('mwall'); Q.set('dc-mw-head', 15); Q.set('dc-mw-piece', 'block12'); eq(Q.by('dc-mw-head').value, 15, 'a joint that was typed stays with another piece');
  const U = place({ units: 'ftin' }); U.ctx.setTool('mwall'); ok(U.by('dc-mw-piece').list[0][0] !== 'block15' && /"/.test(U.by('dc-mw-piece').list[0][1]), 'in feet and inches the pieces of there stand first', U.by('dc-mw-piece').list[0]);
});

await part('its panel', () => {
  const H = one(2780); ok(H.text('[data-mas-said]').includes('12'), 'the courses and pieces are said', H.text('[data-mas-said]')); const b = H.all('[data-mas-len]').map((q) => q.dataset.masLen); eq(b, ['2590', '2790'], 'the lengths that need no cut: 2780 is between 13 and 14 half modules'); ok(H.text('[data-mas-fit]').includes('2590 mm') && H.text('[data-mas-fit]').includes('2790 mm'), 'and what is said of them', H.text('[data-mas-fit]')); eq(H.w().b, [2780, 0], 'nothing is done by itself');
  H.press('[data-mas-len="2790"]'); eq([H.w().b, H.edits, H.last()], [[2790, 0], [t('mas.undo.edit')], t('mas.fit.done', { l: '2790' })], 'one click, one step'); eq(H.all('[data-mas-len]').length, 0, 'then nothing is offered'); H.undo(); eq(H.w().b, [2780, 0], 'undone');
  H.set('dc-mwp-piece', 'block12'); eq([H.w().piece.key, H.w().piece.t], ['block12', 120], 'another piece'); H.set('dc-mwp-bond', 'stack'); eq(H.w().bond, 'stack', 'bond'); H.set('dc-mwp-height', 2600); eq([H.w().z0, H.w().z1], [0, 2600], 'height'); H.set('dc-mwp-z0', 100); eq([H.w().z0, H.w().z1], [100, 2700], 'its foot goes with its top'); H.set('dc-mwp-name', 'Store'); eq(H.w().name, 'Store', 'name'); H.set('dc-mwp-start', 'b'); eq(H.w().start, 'b', 'where course 1 begins'); H.set('dc-mwp-waste', 7); eq(H.w().waste, { pieces: 7, mortar: 0 }, 'waste'); H.set('dc-mwp-waste', ''); eq(H.w().waste, undefined, 'and none'); eq(H.edits.length, 9, 'each is a step of its own');
  const n = H.edits.length; H.set('dc-mwp-len', 20); eq([H.edits.length, H.w().b[0]], [n, 2780], 'a length that cannot be is refused'); ok(H.last().length > 5, 'with the reason', H.last());
  const J = one(Array.from({ length: 200 }, (_, k) => 2700 + k).find((L) => { const A = advise({ a: [0, 0], b: [L, 0], z0: 0, z1: 2400, piece: { l: 390, h: 190, t: 120 }, joint: 10, head: 10, bond: 'running', start: 'a' }); return A.cut && A.head !== null; })); if (J.panel.querySelector('[data-mas-head]')) { const j = +J.panel.querySelector('[data-mas-head]').dataset.masHead; J.press('[data-mas-head]'); ok(Math.abs(J.w().head - j) < 0.06 && !J.all('[data-mas-len]').length, 'the joint that avoids the cuts is taken', J.w().head); } else ok(false, 'a joint is offered where one avoids the cuts', J.panel.textContent);
  ok(H.panel.textContent.includes(t('mas.nobars')), 'it says that no reinforcement is defined'); ok(H.ui.describe(H.id).includes('Store'), 'and the status line names it', H.ui.describe(H.id));
});

await part('what is said when something typed is not what is kept', () => {
  const H = one(2780); H.set('dc-mwp-start', 'at'); H.set('dc-mwp-at', 1000); eq([H.w().start, H.last()], [200, t('mas.start.same', { m: '400', a: '1000', b: '200' })], 'a place past the first piece is the same as a nearer one'); H.set('dc-mwp-at', 150); eq([H.w().start, H.last()], [150, t('mas.changed')], 'a near one is kept'); eq(H.text('[data-mas-fit]'), t('mas.fit.start'), 'where course 1 begins elsewhere no length is offered, and why');
  const D = one(5990, { open: [{ kind: 'door', at: 1000, sill: 0, w: 900, h: 2000 }] }); D.set('dc-mwp-op0-at', 20); eq([D.w().open[0].at, D.last().startsWith(t('gwall.pushed'))], [50, true], 'an opening too near the end is moved in, and that is said', D.last());
});

await part('a button that is gone leaves the focus in the box of what it changed', async () => {
  // as in the program: with the focus in the panel it is drawn a moment after the change, and the button is gone only then
  const H = one(2780), draw = H.ctx.renderProps, moment = () => new Promise((r) => setTimeout(r, 5)); document.getElementById = (id) => H.by(id) || null;
  const press = async (q) => { const b = H.panel.querySelector(q); b.focus(); H.ctx.renderProps = () => setTimeout(draw, 0); b.click(); await moment(); H.ctx.renderProps = draw; return document.activeElement?.getAttribute('id') ?? null; };
  eq(await press('[data-mas-len="2790"]'), 'dc-mwp-len', 'a length'); H.m.change('o', (tx) => tx.updateMasonry(H.id, { open: [{ kind: 'window', at: 1000, sill: 850, w: 900, h: 1050 }] })); H.ctx.renderProps(); eq(await press('[data-mas-open-at]'), 'dc-mwp-op0-at', 'a joint'); eq(await press('[data-mas-sill]'), 'dc-mwp-op0-sill', 'a sill'); eq(await press('[data-mas-top]'), 'dc-mwp-op0-h', 'a head'); delete document.getElementById;
});

await part('a percentage is refused without a word about lengths', async () => {
  const { numBox } = await load('num-box.js'), said = [], b = numBox((s) => said.push(s), 5, () => said.push('set'), { min: 0, max: 50, empty: true, plain: true }); const type = (v) => { b.value = v; b.dispatchEvent({ type: 'change', target: b }); }; type('x5'); eq(said.splice(0), [t('app.num.bad')], 'x5'); type('60'); eq(said.splice(0), [t('app.num.range', { min: '0', max: '50' })], '60'); type('2*3'); eq(said, ['set'], 'a calculation is read');
  const src = fs.readFileSync(path.join(APP, 'mas/mas-ui.js'), 'utf8'); eq(src.split('plain: true').length - 1, 2, 'the boxes of waste and of mortar are such boxes');
});

await part('the switch of the general plans, in a project with these walls only', async () => {
  const P = Node.prototype; P.before ??= function (x) { const k = this.parentNode.kids; k.splice(k.indexOf(this), 0, x); x.parentNode = this.parentNode; }; P.remove ??= function () { const k = this.parentNode.kids; k.splice(k.indexOf(this), 1); this.parentNode = null; }; P.showModal ??= () => {}; P.close ??= function () { this.dispatchEvent({ type: 'close', target: this }); };
  const Sg = await load('sheet-gen-ui.js'), Bu = await load('build.js'), Mk = await load('marks.js'), H = one(2780), look = (m) => { const root = new Node('div'), d = new Node('dialog'), foot = new Node('div'), built = Bu.build(m.state), marks = Mk.markParts(built); foot.className = 'dc-dlg-foot'; d.append(foot); Sg.mountSheetGen({ ctx: { model: m, built, marks }, root, edit: (l, fn) => m.change(l, fn), draw: () => [], after() {}, dialogs: [d] }).open(); return root; };
  const b = look(H.m).querySelector('[data-sheet-gen-do="gwalls-off"]'); ok(b, 'it is offered'); b?.click(); eq(H.m.state.sheetSetup?.genericWalls, false, 'and takes them off'); ok(look(H.m).querySelector('[data-sheet-gen-do="gwalls"]'), 'then it brings them back'); ok(!look(new Md.Model(Md.emptyState('Bare'))).querySelector('[data-sheet-gen-do="gwalls-off"]'), 'without such walls it is not there');
});

await part('doors and windows', () => {
  const H = one(5990), at = (p) => H.ui.over(p, null); H.ctx.setTool('opening'); eq(at([2000, 3000, 0]), null, 'no wall there'); const g = at([2000, 0, 0]); ok(g?.mas && g.w.id === H.id, 'the wall under the pointer'); ok(H.ui.openShown(g), 'the door is shown before'); H.ui.openDo(g); eq(H.w().open.map((o) => [o.kind, o.sill, o.w, o.h]), [['door', 0, 900, 2100]], 'a door'); eq([H.edits, H.last()], [[t('rc.undo.opening')], t('mas.open.done')], 'one step');
  H.opts.opening = { kind: 'window', w: 1200, h: 1200, sill: 900 }; H.ui.openDo(at([4200, 0, 0])); eq(H.w().open.length, 2, 'a window'); H.ui.openDo(at([4300, 0, 0])); eq(H.w().open.length, 2, 'not one over another'); ok(H.ui.inHole([2000, 0, 0]) !== undefined, 'a click in it goes through');
  H.pick(H.id); eq(H.all('[data-mas-opening]').length, 2, 'both are in the panel'); const from = H.w().open[0].at, b = H.panel.querySelector('[data-mas-open-at]'); if (b) { const to = +b.dataset.masOpenAt; b.click(); ok(Math.abs(H.w().open.find((o) => o.kind === 'door').at - to) < 0.06 && to !== from, 'it goes to a joint', H.w().open); } else ok(false, 'a joint is offered', from);
  H.set('dc-mwp-op0-w', 1000); eq(H.w().open[0].w, 1000, 'another width'); const s = JSON.stringify(H.w().open); H.set('dc-mwp-op0-w', 9000); eq(JSON.stringify(H.w().open), s, 'wider than the wall: refused');
});

await part('the grips', () => {
  const H = one(2790); let l = H.ui.grips.list(); eq(l.map((g) => g.part).sort(), ['a', 'b'], 'in plan, its ends'); ok(l.every((g) => g.mw), 'marked as its own'); const b = l.find((g) => g.part === 'b'); H.ui.grips.begin(b); ok(H.ui.grips.move(b, [3190, 0, 0])?.length, 'the wall is shown'); ok(H.last().includes('3190'), 'with its length', H.last()); eq(H.w().b, [2790, 0], 'not done yet'); H.ui.grips.end(b); eq([H.w().b, H.edits.length], [[3190, 0], 1], 'let go: one step');
  H.ST.view.mode = '3d'; l = H.ui.grips.list(); const top = l.find((g) => g.part === 't'); ok(top, 'in 3D the top too'); H.ui.grips.begin(top); H.ui.grips.move(top, [1400, 0, 2590]); H.ui.grips.end(top); eq(H.w().z1, 2600, 'it stays at the top of a course: 13 of 200'); H.ui.grips.begin(top); H.ui.grips.move(top, [1400, 0, 9000]); H.ui.grips.cancel(); eq(H.w().z1, 2600, 'let go with Esc: nothing'); H.ui.grips.begin(top); H.undo(); H.ui.grips.move(top, [1400, 0, 3000]); H.ui.grips.end(top); eq(H.w().z1, 2400, 'changed meanwhile: nothing is done'); H.ctx.setTool('mwall'); eq(H.ui.grips.list(), [], 'none while a tool is on');
});

await part('made from a generic wall', () => {
  const H = place(); let id; H.m.change('g', (tx) => { id = tx.addGeneric({ type: 'masonry', a: [0, 0], b: [6000, 0], z0: 0, z1: 3000, t: 150, side: 'left', name: 'Yard', phase: 3, open: [{ kind: 'door', at: 1000, sill: 0, w: 900, h: 2100 }] }); }); H.m.change('gr', (tx) => tx.addGroup?.({ name: 'Store', refs: [{ kind: 'gwall', id }] })); const bytes = H.m.toJSON(), g = H.m.state.genericWalls[0];
  H.pick(id, 'gwall'); eq(H.by('dc-gwp-piece').value, 'block15', 'a piece of about its thickness is offered'); H.edits.length = 0; H.press('[data-mas-detail]'); const w = H.walls()[0]; eq([w.a, w.b, w.z0, w.z1, w.side, w.name, w.phase, w.open, w.piece.t], [g.a, g.b, 0, 3000, 'left', 'Yard', 3, g.open, 143], 'ends, heights, side, name, phase and door stay; its thickness is that of the piece');
  eq([H.m.state.genericWalls?.length || 0, H.edits.length, H.ST.sel], [0, 1, { kind: 'masonry', id: w.id }], 'the generic one is gone, in one step, and the new one is selected'); ok(H.last().includes(t('mas.detail.thick', { a: '150', b: '143' })), 'the thickness is said', H.last()); if (H.m.state.groups?.length) ok(JSON.stringify(H.m.state.groups[0]).includes(w.id), 'it is in the group'); H.undo(); eq(H.m.toJSON(), bytes, 'one undo gives the bytes of before');
  let c; H.m.change('c', (tx) => { c = tx.addGeneric({ type: 'masonry', a: [0, 5000], b: [6000, 5000], rise: 800, z0: 0, z1: 3000, t: 150 }); }); H.pick(c, 'gwall'); ok(H.panel.querySelector('[data-mas-detail]').disabled, 'a curved one: the button is off'); eq(H.text('[data-mas-why]'), t('mas.err.curved'), 'with the reason');
  let q; H.m.change('q', (tx) => { q = tx.addGeneric({ type: 'masonry', a: [0, 9000], b: [6000, 9000], z0: 0, z1: 3000, t: 400 }); }); H.pick(q, 'gwall'); ok(H.panel.querySelector('[data-mas-detail]').disabled, 'of no piece as thick as that: it is asked which'); H.set('dc-gwp-piece', 'block20'); ok(!H.panel.querySelector('[data-mas-detail]').disabled, 'then it can be done');
});

await part('found, selected, caught, hidden, and its problems', () => {
  const H = one(2780, { name: 'Yard' }), s = H.m.state, key = 'masonry:' + H.id, mine = (l) => l.some((i) => (i.ref || i).kind === 'masonry');
  ok(mine(Ws.selectionItems(s, { parts: [], bolts: [] })), 'a window selects it'); ok(!mine(Ws.selectionItems(s, { parts: [], bolts: [] }, null, (k) => k === key)), 'not while it is hidden'); ok(Vh.allKeys(s).has(key), 'it is one of the things that can be hidden');
  const X = Fb.indexOf(s); eq(Fb.find(X, 'Yard').refs, [{ kind: 'masonry', id: H.id }], 'the box finds its name');
  const near = (o) => JSON.stringify(Sn.sourcesOf(s, { parts: [], bolts: [] }, o)).includes('2780'); ok(near({ generic: true }), 'its ends are caught'); ok(!near({ generic: true, off: (k) => k === key }), 'not while it is hidden');
  const P = one(2780, { z1: 2450 }); const l = P.ui.problems(); ok(l.every((p) => p.code.startsWith('masonry.') && p.severity === 'warning' && p.about.every((a) => a.kind === 'masonry' && a.label)), 'each problem names its wall', l); eq(new Set(l.map((p) => p.id)).size, l.length, 'and has an id of its own'); P.hidden.add('masonry:' + P.id); eq([P.ui.grips.list(), P.ui.over([1000, 0, 0], null)], [[], null], 'a hidden one has no grips and takes no door');
});

console.log(`test-detailcraft-masonry-ui: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
