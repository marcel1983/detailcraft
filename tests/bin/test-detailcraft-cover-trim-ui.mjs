#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-cover-trim-ui.mjs — the trims of roof and wall sheets on the screen: the part of the panel with the button, the edges and the one that is open (cover/trim-ui.js), the window of an own one (cover/trim-own-ui.js),
 * the drawing of a section (cover/trim-draw.js), and the bodies that are drawn and clicked (cover/trim-body.js, cover/cover-view.js). With a stand-in page and view. Invented examples only.
 *   node bin/test-detailcraft-cover-trim-ui.mjs [--build dev]
 */
import path from 'node:path';
import fs from 'node:fs';
import { register } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { Node, tick } from './small-page.mjs';
window.removeEventListener = () => {}; Node.prototype.showModal = function () { this.open = true; }; Node.prototype.close = function () { this.open = false; this.dispatchEvent({ type: 'close', target: this }); }; Node.prototype.remove = function () { const p = this.parentNode; if (p) { p.kids = p.kids.filter((k) => k !== this); this.parentNode = null; } };
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), arg = (k) => { const i = process.argv.indexOf(k); return i < 0 ? null : process.argv[i + 1]; };
const APP = process.env.DETAILCRAFT_APP || path.join(ROOT, 'public_html/assets/apps/detailcraft', arg('--build') || 'dev'), load = (f) => import(pathToFileURL(path.join(APP, f)).href), VENDOR = pathToFileURL(path.join(ROOT, 'public_html/assets/vendor')).href;
register('data:text/javascript,' + encodeURIComponent(`export async function resolve(s, c, n) { return s === 'three' ? { url: '${VENDOR}/three/current/three.module.js', format: 'module', shortCircuit: true } : n(s, c); }`));
const I = await load('i18n.js'), t = I.t, words = JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')); I.init({ strings: words });
let pass = 0, fail = 0;
const say = (v) => String(typeof v === 'string' ? v : JSON.stringify(v)).slice(0, 500), ok = (c, m, x = '') => { if (c) pass++; else { fail++; console.log('FAIL ' + m + (x === '' ? '' : ' — ' + say(x))); } }, eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m, say(a) + ' vs ' + say(b));
const part = async (name, fn) => { try { await fn(); } catch (e) { ok(false, name + ': ' + String(e.stack).split('\n').slice(0, 4).join(' | ')); } };
const Md = await load('model.js'), Ge = await load('gen-make.js'), Bu = await load('build.js'), Fa = await load('cover/faces.js'), Cb = await load('cover/cover-build.js'), Pl = await load('cover/place.js'), Ui = await load('cover/cover-ui.js'), Tr = await load('cover/trims.js'), Tb = await load('cover/trim-build.js'), Dr = await load('cover/trim-draw.js'), Bo = await load('cover/trim-body.js'), Ow = await load('cover/trim-own-ui.js');
const THREE = await import('three'), { CoverLayer } = await load('cover/cover-view.js'), MM = 0.001;

// ---- a building with its sheets, and the panel with a stand-in page ----
const make = (rec = {}) => {
  const m = new Md.Model(Md.starterState('Hall')), cache = new Map(), said = [], ST = { model: m, tool: 'select', sel: null, multi: [], curPhase: 1, hidden: {}, workspace: null }, shown = { list: [], mark: null, sel: null };
  if (rec) m.change('made', (tx) => Ge.putGen(tx, { rec: { kind: 'portal', spans: '20000', bays: '3x6000', purlin: '8CS2.5x070', girt: '8CS2.5x070', ...rec }, tr: t }));
  const again = () => { ST.built = Bu.build(m.state); ST.built.covers = Cb.coversMade(m.state, ST.built, { cache }); }; again();
  ST.view = { canvas: { clientWidth: 1000, clientHeight: 800 }, ray: (l) => l.ray || { o: [0, 0, 50000], d: [0, 0, -1] }, drawOverlay() {}, updateHover() {}, setSelection() {}, focusPoint(p) { shown.focus = p; }, coverLayer: { show(l) { shown.list = l; }, mark(id, key) { shown.mark = key ? id + '/' + key : null; } } };
  const box = (attrs, set, read) => { const b = new Node('input'); b.setAttribute('type', 'text'); if (attrs?.id) b.setAttribute('id', attrs.id); b.type = (v) => { b.value = v; set(read(v)); }; return b; }; let ui; const panel = new Node('div'), opts = {}, edits = [];
  const ctx = { ST, opts, print: (x) => said.push(x), edit(label, fn) { let r; try { r = m.change(label, fn); } catch (e) { said.push(e.message); return null; } edits.push(label); again(); ui.refreshed(); ctx.renderProps(); return r === undefined ? true : r; }, setTool(k) { ST.tool = k; ui.toolStarted(k); ctx.renderProps(); if (['cover', 'coveropen', 'covercut'].includes(k)) ui.started(); }, deleteSelection() {}, ask: async (q) => { shown.ask = q; return shown.answer; }, root: document.body, restoreFocus() {}, dims: () => ({ units: shown.units || 'mm' }), storage: () => null, download: async () => true, fileHost: () => ({ openFile: async () => [] }),
    renderProps() { panel.replaceChildren(...(ST.tool !== 'select' ? ui.options() : ST.multi.length > 1 ? ui.many(ST.multi.map((r) => r.id)) : ST.sel?.kind === 'cover' && m.state.covers?.some((w) => w.id === ST.sel.id) ? ui.props(m.state.covers.find((w) => w.id === ST.sel.id)) : [])); },
    setSelection(l) { ST.sel = l[0] || null; ST.multi = l.length > 1 ? l : []; ctx.renderProps(); }, field: (label, input) => { const b = new Node('label'); b.append(label); return [b, input]; }, numIn: (v, set, o) => { const b = box(o, set, (x) => (x === '' ? NaN : Number(x))); b.value = v; return b; }, textIn: (v, set, o) => box(o, set, String), selectIn: (l, v, set, o) => { const b = box(o, set, (x) => x); b.list = l; b.value = v; return b; }, phaseField: () => [], xfBlock: () => [] };
  ui = Ui.mountCover(ctx);
  return { m, ST, ui, said, shown, panel, edits, ctx, press: (sel) => { const b = panel.querySelector(sel); if (!b) throw new Error('no ' + sel); b.click(); }, last: () => said.at(-1), covers: () => m.state.covers || [] };
};
/** The same with sheets on every face, and what these tests ask of it. */
const hall = (o = {}) => {
  const H = make({ spans: undefined, bays: '2x6000', ends: 'both', doors: 'L1 3000x3000', ...o }), { m, ctx, panel } = H; ctx.edit('sheets', (tx) => { for (const f of Fa.allFaces(m.state, H.ST.built)) if (f.kind !== 'deck') tx.addCover({ ...Pl.recordOf(f, { shape: 'R101', t: 0.5 }), phase: 1 }); return true; }); H.edits.length = 0;
  const w = (face) => m.state.covers.find((q) => q.on.face === face), all = () => [...panel.walk()], by = (id) => all().find((q) => q.getAttribute?.('id') === 'dc-tr-' + id);
  return Object.assign(H, { w, by, sel: (face) => ctx.setSelection([{ kind: 'cover', id: w(face).id }]), unfold() { const d = panel.querySelector('[data-tr-edges]'); d.open = true; d.dispatchEvent({ type: 'toggle', target: d }); }, box: (id, v) => { const b = by(id); if (!b) throw new Error('no box ' + id); if (typeof b.type === 'function') { b.type(v); return; } b.value = v === null ? '' : String(v); b.dispatchEvent({ type: 'change', target: b }); }, made: (face) => H.ST.built.covers.get(w(face).id), rec: (face, edge) => w(face).trims?.find((q) => q.edge === edge), text: (sel) => panel.querySelector(sel)?.textContent || '' });
};

await part('one button for the whole building', () => {
  const H = hall(); H.sel('S1'); eq(H.panel.querySelectorAll('[data-tr-row]').length, 0, 'closed, the edges are not worked out'); ok(H.text('[data-tr-edges]').includes('(0)'), 'it says there are none', H.text('[data-tr-edges]')); H.unfold();
  eq(H.panel.querySelectorAll('[data-tr-row]').map((r) => r.dataset.trRow), ['ridge', 'eave', 'left', 'right'], 'the edges of a slope'); ok(H.text('[data-tr-edges]').includes(t('trim.proposal')), 'it says the sizes are a proposal');
  H.press('[data-tr-put]'); eq(H.edits, [t('trim.undo.put')], 'one step'); const n = H.covers().reduce((s, w) => s + (w.trims || []).length, 0); ok(n >= 12 && H.last().startsWith(t('trim.put.done', { n })), 'it says how many', H.last()); ok(H.covers().every((w) => w.trims?.length || H.made(w.on.face).trims !== undefined), 'every surface was looked at');
  eq(H.w('S1').trims.find((q) => q.edge === 'ridge'), { edge: 'ridge', trim: 'cap' }, 'only what was chosen is stored'); eq(H.w('S2').trims.some((q) => q.edge === 'ridge'), false, 'a shared edge has one'); ok(H.panel.querySelector('[data-tr-put]').disabled && H.text('[data-tr-edges]').includes(t('trim.put.none')), 'then the button is off and says why');
  H.m.undo(); eq(H.covers().some((w) => w.trims), false, 'one undo takes them all off');
});

await part('only this surface, and what was there stays', () => {
  const H = hall(); H.sel('S1'); H.unfold(); H.box('kind-eave', 'none'); eq(H.rec('S1', 'eave'), { edge: 'eave', trim: 'none' }, '"none" is a decision'); H.press('[data-tr-put-one]'); eq(H.covers().filter((w) => w.trims).length, 1, 'only this one'); eq(H.rec('S1', 'eave').trim, 'none', 'what was decided is not asked again');
  H.press('[data-tr-put]'); ok(H.last().includes(t('trim.put.had', { n: 3 })), 'those that had one are said', H.last()); eq(H.rec('S1', 'eave').trim, 'none', 'nor by the other button');
});

await part('edge by edge', () => {
  const H = hall(); H.sel('S1'); H.unfold(); const k = H.by('kind-ridge'); eq(k.list.map((q) => q[0]), ['', 'none', 'cap', 'capRib', '+'], 'what fits a ridge'); eq(k.value, '', 'nothing is decided');
  H.box('kind-ridge', 'cap'); eq([H.edits.length, H.rec('S1', 'ridge')], [1, { edge: 'ridge', trim: 'cap' }], 'one is chosen'); ok(H.last().includes('TR1') && H.last().includes(t('trim.edge.ridge')), 'it says what it makes', H.last()); ok(H.panel.querySelector('[data-tr-detail]') && H.panel.querySelector('svg'), 'and it is open with its drawing');
  H.box('leg-1', 150); eq(H.rec('S1', 'ridge').size, [150, 225], 'a leg of its own length'); H.box('leg-1', null); eq(H.rec('S1', 'ridge').size, undefined, 'an empty box is the proposal again'); H.box('leg-1', 150); H.box('leg-1', 225); eq(H.rec('S1', 'ridge').size, undefined, 'and so is the same number'); const before = H.edits.length; H.box('leg-1', 225); eq(H.edits.length, before, 'what changes nothing is no step');
  H.box('hem-0', 12); eq(H.rec('S1', 'ridge').hem, [12, 0], 'a hem'); ok(H.made('S1').trims[0].flat === 462, 'is in the flat width', H.made('S1').trims[0].flat); H.box('finish', 'Zincalume'); H.box('leg-2', 200); H.box('every', 300); ok(H.text('[data-tr-facts]').includes(t('trim.screws')), 'screws are counted when their spacing is known');
  H.box('lap', 40); H.box('lap', 50); eq(H.rec('S1', 'ridge').lap, undefined, 'the proposed lap is not stored'); const s = JSON.stringify(H.w('S1')); H.box('stock', 300); H.box('lap', 200); ok(H.last() === t('trim.err.lap') && H.rec('S1', 'ridge').lap === undefined, 'a lap longer than half a piece is refused', H.last()); H.m.undo(); H.ctx.edit('x', () => true); eq(JSON.stringify(H.w('S1')), s, 'as it was');
  H.box('kind-ridge', 'capRib'); eq(H.rec('S1', 'ridge'), { edge: 'ridge', trim: 'capRib', finish: 'Zincalume', every: 300 }, 'another kind: its own sizes, the same sheet'); ok(H.text('[data-tr-detail]').includes(t('trim.rough')) && H.text('[data-tr-facts]').includes(t('cover.none')) && !H.by('leg-1') && !H.by('stock'), 'with ribs: no legs, and what is not known is said');
  H.press('[data-tr-off="ridge"]'); eq(H.w('S1').trims, undefined, 'taken off, nothing is left of it'); ok(H.last().includes(t('trim.undecided')), 'it says so', H.last());
});

await part('the other side of a ridge', () => {
  const H = hall(); H.sel('S1'); H.unfold(); H.press('[data-tr-put]'); H.sel('S2'); const r = H.panel.querySelector('[data-tr-row="ridge"]'); ok(r.textContent.includes(t('trim.k.cap')) && r.textContent.includes('TR1') && !r.querySelector('[data-tr-off]') && !H.by('kind-ridge'), 'it says what is there, and nothing to choose twice', r.textContent);
  H.press('[data-tr-go]'); eq([H.ST.sel.id, H.panel.querySelector('.dc-tr-row.is-on')?.dataset.trRow], [H.w('S1').id, 'ridge'], 'a way to it');
  H.sel('S1'); H.box('kind-ridge', 'none'); H.sel('S2'); eq(H.by('kind-ridge').value, 'none', 'none there is none here');
});

await part('a click, a problem, a mark', () => {
  const H = hall(); H.sel('S1'); H.unfold(); H.press('[data-tr-put]'); const id = H.w('S1').id, q = H.made('S1').trims.find((x) => x.edge === 'eave'); H.ctx.setSelection([{ kind: 'cover', id }]); H.ui.picked({ kind: 'cover', id }, q.key); eq(H.panel.querySelector('.dc-tr-row.is-on')?.dataset.trRow, 'eave', 'a click opens its edge'); ok(H.last().includes(t('trim.edge.eave')) && H.last().includes('TR2') && H.last().includes('12'), 'and says what it is', H.last());
  const p = H.ui.problems().find((x) => /:t\./.test(x.id)); ok(p, 'a corner that is not reached is a problem'); if (p) { H.ui.showProblem(p); const [, at, , key] = p.id.split(':'); ok(H.ST.sel.id === at && key.startsWith('t.' + H.panel.querySelector('.dc-tr-row.is-on')?.dataset.trRow + '.') && H.shown.mark === at + '/' + key && H.shown.focus, 'it goes to its edge', [p.id, H.shown.mark]); ok(H.panel.querySelector('.dc-tr-row.is-bad')?.textContent.includes(t('cover.prob.trim-reach', { gap: 'X' }).split('X')[0]), 'which is marked, and says what is wrong', H.panel.querySelector('.dc-tr-row.is-bad')?.textContent); ok(p.text.includes(': ' + t('trim.edge.' + /:t\.([a-z.]+)\.\d+$/.exec(p.id)[1]) + ': '), 'the problem names its edge', p.text); }
  H.ui.showSheet({ id, key: 't.ridge.1.2' }); ok(H.panel.querySelector('.dc-tr-row.is-on')?.dataset.trRow === 'ridge' && H.shown.mark === id + '/t.ridge.1' && H.last().includes('TR1'), 'a mark of a list: its run', [H.shown.mark, H.last()]);
});

await part('a trim of one’s own', async () => {
  const H = hall(), ed = () => document.body.querySelector('[data-tr-editor]'), at = (id) => [...ed().walk()].find((q) => q.getAttribute?.('id') === 'dc-tr-' + id), type = (id, v) => { const b = at(id); b.value = String(v); b.dispatchEvent({ type: 'input', target: b }); b.dispatchEvent({ type: 'change', target: b }); }, later = () => new Promise((r) => setTimeout(r, 5)); H.sel('S1'); H.unfold(); H.box('kind-eave', 'drip'); H.edits.length = 0;
  H.press('[data-tr-own-from]'); ok(ed(), 'a window'); ok(at('name').value !== t('trim.k.drip') && at('name').value.startsWith(t('trim.k.drip')), 'a name that is not that of the table', at('name').value); type('l-l2', 80); await later(); ed().querySelector('[data-tr-save]').click(); eq(H.edits, [t('trim.undo.own')], 'kept in one step'); const o = H.m.state.trimShapes[0]; ok(!ed() && o.legs[1][0] === 80 && o.follow === 2 && H.rec('S1', 'eave').trim === o.id, 'and it is at the edge', [o, H.rec('S1', 'eave')]);
  eq(H.by('kind-eave').list.find((q) => q.group)?.items, [[o.id, o.name]], 'it is in the list'); H.press('[data-tr-own-edit]'); ok(ed().textContent.includes(t('trim.own.uses', { n: 1 })), 'where it is used is said'); ed().querySelector('[data-tr-delete]').click(); ok(ed() && ed().querySelector('[data-tr-msg]').textContent === t('trim.err.used', { n: 1 }), 'one in use is not deleted');
  type('name', ''); ed().querySelector('[data-tr-save]').click(); ok(ed() && ed().querySelector('[data-tr-msg]').textContent, 'it needs a name'); H.shown.answer = 'cancel'; ed().querySelector('[data-tr-cancel]').click(); await tick(); ok(ed(), 'not closed without a question'); H.shown.answer = 'yes'; ed().querySelector('[data-tr-cancel]').click(); await tick(); await later(); eq([!!ed(), H.m.state.trimShapes[0].name], [false, o.name], 'closed, and as it was');
  H.m.undo(); eq([H.m.state.trimShapes?.length || 0, H.rec('S1', 'eave').trim], [0, 'drip'], 'one undo for both'); H.ctx.edit('x', () => true); H.box('kind-eave', '+'); ok(ed() && H.rec('S1', 'eave').trim === 'drip', 'a new one: nothing changes yet'); ed().querySelector('[data-tr-cancel]').click(); await tick(); ok(!ed(), 'nothing typed, nothing asked');
  const a = [100, 0], b = [60, -90], c = [12, -45]; eq([Ow.followed(2, [a, b, c], [c, a, b, c]), Ow.followed(2, [a, b, c], [a, b]), Ow.followed(3, [a, b, c], [b, c]), Ow.followed(2, [a, b, c], [a, c]), Ow.followed(0, [a, b], [a])], [3, 2, 2, 0, 0], 'the leg that follows the edge stays the same one');
});

await part('in feet and inches', () => { const H = hall(); H.shown.units = 'ftin'; H.sel('S1'); H.unfold(); H.box('kind-ridge', 'cap'); ok(!/\d mm/.test(H.text('[data-tr-edges]')), 'no millimeters are left', H.text('[data-tr-facts]')); ok(/″|"/.test(H.text('[data-tr-facts]')), 'inches'); });

await part('the drawing', () => {
  const draw = (o = {}) => Dr.trimScene([[100, 0], [60, -90], [12, -45]], { len: String, say: (k) => k, ...o }), s = draw({ seat: 'over', hem: [0, 12] }), T = s.items.filter((i) => i.k === 'text').map((i) => i.s); for (const x of ['100', '60', '12', '90°', '135°']) ok(T.includes(x), 'it has ' + x, T); ok(s.items.every((i) => (i.k === 'text' ? [[i.x, i.y]] : i.pts).every(([x, y]) => x >= 0 && y >= 0 && x <= s.w && y <= s.h)), 'nothing is out of it'); eq(Dr.trimScene([[null, 0]], { len: String, say: String }), null, 'a leg without a length is not drawn');
  const side = (o) => s2(o).pts, s2 = (o) => draw(o).items.find((i) => i.c === 'other'); ok(JSON.stringify(side({})) !== JSON.stringify(side({ back: true })), 'the painted side of a J strip is the other one');
  const lip = [[20, 50], [225, 0], [225, -11.4], [20, -60]], slope = (o) => { const i = Dr.trimScene(lip, { len: String, say: (k) => k, seat: 'over', ...o }).items.find((q) => q.c === 'ext'), [p, q] = i.pts; return Math.round(Math.atan2(p[1] - q[1], q[0] - p[0]) * 180 / Math.PI) + 0; }; eq([slope({ bend: 3 }), slope({ bend: 3, tilt: 6 })], [0, 6], 'the sheet lies along the long leg, not along the lip before it');
});

await part('the bodies', () => {
  const H = hall(); H.sel('S1'); H.unfold(); H.press('[data-tr-put]'); for (const w of H.covers()) { const M = H.made(w.on.face); for (const q of M.trims) { const b = Bo.trimBody(q, M.shape?.depth || 0, 0); ok(b.faces.length && b.faces.flat(2).every(Number.isFinite), w.on.face + ' ' + q.key + ' has a body'); } }
  const mats = Object.fromEntries(['pick', 'cover', 'trim', 'pickLine', 'edge', 'pickGlass', 'markFill', 'markLine'].map((k) => [k, new THREE.Material()])), view = { scene: new THREE.Scene(), mats, selection: [], built: H.ST.built, hiddenPhases: new Set(), off: null, render() {} }, L = new CoverLayer(view, MM); L.sync(); const it = L.items.get(H.w('S1').id), kept = it.bent?.group; eq([...it.bent.by.keys()].sort(), ['t.eave.1', 't.left.1', 't.ridge.1', 't.right.1'], 'one for each trim'); L.sync(); ok(L.items.get(H.w('S1').id).bent.group === kept, 'not made again for nothing');
  const q = H.made('S1').trims.find((x) => x.edge === 'ridge'), c = q.a.map((v, i) => ((v + q.b[i]) / 2) * MM), hit = L.pick(new THREE.Ray(new THREE.Vector3(c[0], c[1], c[2] + 5), new THREE.Vector3(0, 0, -1))); ok(hit?.key === 't.ridge.1' && hit.ref.id === H.w('S1').id, 'a click from above finds the ridge cap', hit);
  view.selection = [{ kind: 'cover', id: H.w('S1').id }]; L.lit(); L.mark(H.w('S1').id, 't.ridge.1'); ok(L.spot && L.marked.key === 't.ridge.1', 'it stands out'); view.hiddenPhases = new Set([1]); L.sync(); eq(L.items.size, 0, 'hidden with the phase of its surface'); view.hiddenPhases = new Set(); view.off = (k) => k === 'cover:' + H.w('S1').id; L.sync(); eq(L.items.has(H.w('S1').id), false, 'and with the surface'); view.off = null;
  H.ctx.edit('off', (tx) => { for (const w of H.covers()) if (w.trims) tx.editCover(w.id, { trims: null }); return true; }); view.built = H.ST.built; L.sync(); ok(!L.items.get(H.w('S1').id).bent?.by?.size, 'taken off, they are gone');
});

await part('the sheets come to the trims', () => {
  const H = hall(); H.sel('S1'); H.unfold(); ok(!H.panel.querySelector('[data-tr-reach]'), 'without trims there is no such button'); H.press('[data-tr-put]'); const n = H.covers().reduce((s, w) => s + H.made(w.on.face).problems.filter((p) => p.why === 'trim-reach').length, 0); ok(n > 0 && H.last().endsWith(t('trim.reach.n', { n })), 'the proposal says that some do not reach', H.last()); H.edits.length = 0;
  H.press('[data-tr-reach]'); eq([H.edits, H.covers().flatMap((w) => H.made(w.on.face).problems.filter((p) => p.why === 'trim-reach')).length], [[t('trim.undo.reach')], 0], 'one press, one step, and all do'); ok(!H.panel.querySelector('[data-tr-short]'), 'then it goes'); H.m.undo(); ok(H.covers().every((w) => !w.over || !Object.keys(w.over).length) && H.covers().some((w) => w.trims), 'one undo: the sheets as they were, the trims stay');
});

await part('what the title counts, and a valley', () => {
  const H = hall({ doors: 'L1 3000x3000; L2 3000x3000' }), w = H.covers().find((q) => Tb.edgesNow(H.ST.built.covers).seats.has(q.id + '/head')); H.ctx.setSelection([{ kind: 'cover', id: w.id }]); H.unfold(); H.box('kind-jamb', 'jamb'); eq([H.made(w.on.face).trims.length, H.by('sum').textContent], [4, t('trim.title', { n: 1 })], 'four jambs are one edge');
  const V = hall({ bays: '2x6000', spans: '20000, 20000' }), v = V.covers().find((q) => Tb.edgesNow(V.ST.built.covers).seats.has(q.id + '/valley')); ok(v, 'two spans have a valley'); V.ctx.setSelection([{ kind: 'cover', id: v.id }]); V.unfold(); const R = () => V.panel.querySelector('[data-tr-row="valley"]'); ok(R().textContent.includes(t('trim.valley')) && /Valley, 12/.test(R().textContent), 'a level valley needs a gutter, and has its length', R().textContent); V.press('[data-tr-put]'); ok(V.panel.querySelector('[data-tr-valley]') && !V.rec(v.on.face, 'valley'), 'it gets no trim by itself');
  V.box('kind-valley', 'valley'); ok(V.rec(v.on.face, 'valley')?.trim === 'valley' && V.made(v.on.face).trims.some((q) => q.edge === 'valley') && V.panel.querySelector('[data-tr-detail="valley"]')?.querySelector('svg'), 'one that is asked for is made, with its section'); V.m.change('g', (tx) => tx.editCover(v.id, { trims: null, drains: [{ edge: 'valley', form: 'box' }] })); V.ctx.edit('x', () => true); ok(R() && !V.panel.querySelector('[data-tr-valley]'), 'with its gutter there is nothing to say');
});

await part('with the keyboard', async () => {
  const H = hall(), later = () => new Promise((r) => setTimeout(r, 5)), at = () => document.activeElement?.getAttribute?.('id'); document.body.append(H.panel); H.sel('S1'); H.unfold(); eq(H.panel.querySelectorAll('button').filter((b) => Object.keys(b.attrs).some((k) => k.startsWith('data-tr-')) && !b.getAttribute('id')).length, 0, 'every button has a name of its own'); H.by('put').focus(); H.press('[data-tr-put]'); await later(); eq(at(), 'dc-tr-sum', 'when the button is off, one goes on from the top of the part'); ok(!H.by('put') || H.by('put').disabled, 'it is off');
  H.by('open-ridge').click(); H.by('off-ridge').focus(); H.by('off-ridge').click(); await later(); eq(at(), 'dc-tr-sum', 'and when it is gone'); const row = H.panel.querySelector('[data-tr-row="eave"]'); row.querySelector('button').dispatchEvent({ type: 'focusin', bubbles: true }); ok(H.ST.view.preview?.length > 0, 'an edge lights up in the model when one comes to it'); row.querySelector('button').dispatchEvent({ type: 'focusout', bubbles: true }); ok(!H.ST.view.preview?.length, 'and goes out');
  H.by('open-eave').click(); const red = () => H.panel.querySelector('svg').children.filter((q) => q.getAttribute('class') === 'dc-sp-mark').length; eq(red(), 0, 'no leg is picked'); H.by('leg-2').dispatchEvent({ type: 'focus' }); ok(red() > 0, 'the leg of the box one is in stands out'); H.by('leg-2').dispatchEvent({ type: 'blur' }); eq(red(), 0, 'and no longer'); H.panel.remove();
});

await part('the painted side goes along', async () => {
  const H = hall(), ed = () => document.body.querySelector('[data-tr-editor]'), at = (id) => [...ed().walk()].find((q) => q.getAttribute?.('id') === 'dc-tr-' + id), dashes = (n) => n.querySelector('svg').children.filter((q) => q.getAttribute('class') === 'dc-sp-other').map((q) => q.getAttribute('points')); const w = H.covers().find((q) => Tb.edgesNow(H.ST.built.covers).seats.has(q.id + '/base')); H.ctx.setSelection([{ kind: 'cover', id: w.id }]); H.unfold(); H.box('kind-base', 'jstart'); const was = dashes(H.panel);
  H.press('[data-tr-own-from]'); ok(at('back')?.checked, 'one’s own from a J strip begins with its painted side'); const a = dashes(ed()); at('back').checked = false; at('back').dispatchEvent({ type: 'change', target: at('back') }); ok(JSON.stringify(dashes(ed())) !== JSON.stringify(a), 'the drawing follows the box'); at('back').checked = true; at('back').dispatchEvent({ type: 'change', target: at('back') }); ed().querySelector('[data-tr-save]').click(); eq(H.m.state.trimShapes[0].back, true, 'it is kept'); eq(dashes(H.panel), was, 'and the drawing of the edge is what it was');
  H.press('[data-tr-own-edit]'); at('back').checked = false; at('back').dispatchEvent({ type: 'change', target: at('back') }); ed().querySelector('[data-tr-save]').click(); eq(H.m.state.trimShapes[0].back, undefined, 'taken off, nothing is left of it');
});

await part('the sizes in the drawing have room', () => {
  for (const k of Object.keys(Tr.TRIMS)) for (const turn of [11.4, 84.3, 90]) { const q = Tr.legsOf({ trim: k }, turn, 38); if (!q) continue; const T1 = Dr.trimScene(q.legs, { len: (v) => String(Math.round(v * 10) / 10), say: (x) => t('trim.d.' + x), seat: 'over' }).items.filter((i) => i.k === 'text'), box = (i) => { const w = i.s.length * 7.2, x = i.at === 'middle' ? i.x - w / 2 : i.at === 'end' ? i.x - w : i.x; return [x, x + w, i.y - 10, i.y]; }, B = T1.filter((i) => i.s !== t('trim.d.sheet')).map(box); ok(!B.some((a, i) => B.slice(i + 1).some((b) => a[0] < b[1] && a[1] > b[0] && a[2] < b[3] && a[3] > b[2])), k + ' at ' + turn + ': no size over another', T1.map((i) => i.s)); }
  for (const [k, turn, bend, legs] of [['cap', 11.4], ['drip', 84.3], ['rake', 90], ['corner', 90], ['lips', 11.4, 3, [[20, 50], [225, 0], [225, -11.4], [20, -60]]]]) { const I = Dr.trimScene(legs || Tr.legsOf({ trim: k }, turn, 38).legs, { len: String, say: (x) => t('trim.d.' + x), seat: 'over', bend }).items, L = I.filter((i) => i.k === 'line').flatMap((i) => i.pts.slice(1).map((p, j) => [i.pts[j], p])); eq(I.filter((i) => i.k === 'text' && /^[\d.]+°?$/.test(i.s) && L.some(([a, b]) => Dr.hits(a, b, { x0: i.x - i.s.length * 3.3, x1: i.x + i.s.length * 3.3, y0: i.y - 9, y1: i.y }))).map((i) => i.s), [], k + ': no size on a line'); }
});

console.log(`test-detailcraft-cover-trim-ui: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
