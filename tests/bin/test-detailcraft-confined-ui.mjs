#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-confined-ui.mjs — castillos and dalas on the screen (mas/confined-ui.js, mas/confined-edit.js) on a stand-in page: the choice in the tool and in the panel, a plain wall made confined and back, castillos and dalas put in,
 * moved and taken out by number, by a click and by their grips, the crossing of two walls, what goes with an end and an opening that move, and what Problems says to do. Invented walls only.
 *   node bin/test-detailcraft-confined-ui.mjs [--build dev]
 */
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { Node } from './small-page.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), arg = (k) => { const i = process.argv.indexOf(k); return i < 0 ? null : process.argv[i + 1]; };
const APP = process.env.DETAILCRAFT_APP || path.join(ROOT, 'public_html/assets/apps/detailcraft', arg('--build') || 'dev'), load = (f) => import(pathToFileURL(path.join(APP, f)).href), I = await load('i18n.js'), t = I.t;
const LANG = (l) => JSON.parse(fs.readFileSync(path.join(APP, 'lang/' + l + '.json'), 'utf8')); I.init({ strings: LANG('en') });
let pass = 0, fail = 0;
const say = (v) => String(typeof v === 'string' ? v : JSON.stringify(v)).slice(0, 600), ok = (c, m, x = '') => { if (c) pass++; else { fail++; console.log('FAIL ' + m + (x === '' ? '' : ' — ' + say(x))); } }, eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m, say(a) + ' vs ' + say(b));
const part = async (name, fn) => { try { await fn(); } catch (e) { ok(false, name + ': ' + String(e.stack).split('\n').slice(0, 5).join(' | ')); } };
const Md = await load('model.js'), Ui = await load('mas/mas-ui.js'), Ed = await load('mas/confined-edit.js'), Co = await load('mas/confined.js'), Cw = await load('mas/confined-words.js'), Ml = await load('mas/mas-list.js'), { confWith } = await load('mas/confined-ui.js');

/** As in test-detailcraft-masonry-ui.mjs: a plan at 10 mm a pixel, boxes that hold a value, one step of undo for each edit. In 3D a place of the view is a place of the model. */
function place() {
  const m = new Md.Model(Md.emptyState('Walls')), said = [], edits = [], panel = new Node('div'), opts = { opening: { kind: 'door', w: 900, h: 2100, sill: 0 } };
  const ST = { model: m, tool: 'select', sel: null, multi: [], curPhase: 1, hidden: { off: () => false }, workspace: null, settings: { genericWalls: true }, inForce: { dims: { units: 'mm' } }, pending: null };
  ST.view = { mode: 'plan', modeOpts: { level: { z: 0 } }, hiddenPhases: new Set(), camera: { isOrthographicCamera: true, top: 4, bottom: -4, zoom: 1 }, activeNodes: () => [], canvas: { getBoundingClientRect: () => ({ height: 800, width: 1000, left: 0, top: 0 }) }, drawOverlay() {}, depthOf: () => 1, rayPlane: (l) => l, toScreen: (p) => ({ x: p[0] / 10, y: p[1] / 10 }), pickRef: (l) => ({ ref: m.state.masonry?.length ? { kind: 'masonry', id: m.state.masonry[0].id } : null, point: l }) };
  const box = (o, set, read) => { const b = new Node('input'); if (o?.id) b.setAttribute('id', o.id); b.type = (v) => { b.value = v; set(read(v)); }; return b; }; let ui;
  const ctx = { ST, opts, print: (x) => said.push(x), act: (k) => { if (k === 'undo') undo(); }, deleteSelection() {}, setTool(k) { ST.tool = k; ST.view.partPick = null; if (k !== 'select') ST.sel = null; ui.toolStarted(k); ctx.renderProps(); if (k === 'mwall' || k === 'mtie') ui.started(); },
    edit(label, fn) { let r; try { r = m.change(label, fn); } catch (e) { said.push(e.message); return null; } edits.push(label); ui.refreshed(); ctx.renderProps(); return r === undefined ? true : r; },
    renderProps() { const w = m.state.masonry?.find((x) => x.id === ST.sel?.id); panel.replaceChildren(...(ST.tool === 'mwall' || ST.tool === 'mtie' ? ui.options() : w ? ui.props(w) : [])); },
    setSelection(l) { ST.sel = l[0] || null; ST.multi = l.length > 1 ? l : []; ctx.renderProps(); }, field: (label, input) => { const b = new Node('label'); b.append(label); return [b, input]; }, numIn: (v, set, o) => { const b = box(o, set, (x) => (x === '' ? NaN : Number(x))); b.value = v; return b; }, textIn: (v, set, o) => { const b = box(o, set, String); b.value = v; return b; }, selectIn: (l, v, set, o) => { const b = box(o, set, (x) => x); b.list = l; b.value = v; return b; }, phaseField: () => [], xfBlock: () => [] };
  const undo = () => { m.undo(); ui.refreshed(); ctx.renderProps(); }; ui = Ui.mountMasonry(ctx); const by = (id) => [...panel.walk()].find((q) => q.getAttribute?.('id') === id), need = (b, what) => { if (!b) throw new Error('no ' + what); return b; };
  const H = { m, ST, ui, said, edits, panel, opts, ctx, undo, by, last: () => said.at(-1), walls: () => m.state.masonry || [], set: (id, v) => need(by(id), id).type(v), press: (q) => need(panel.querySelector(q), q).click(), text: (q) => panel.querySelector(q)?.textContent || '', all: (q) => panel.querySelectorAll(q), click: (x, y) => ui.click({ p: [x, y, 0] }), pick(id) { ctx.setTool('select'); ctx.setSelection([{ kind: 'masonry', id }]); },
    tick(id, on) { const b = need(by(id), id); b.checked = on; b.dispatchEvent({ type: 'change', target: b }); }, tie: (p) => { need(ST.view.partPick, 'what picks walls').click(null, p); } };
  return H;
}
const P = { l: 390, h: 190, t: 120 }, one = (o = {}, conf = {}) => { const H = place(); let id; H.m.change('w', (tx) => { id = tx.addMasonry({ a: [0, 0], b: [6000, 0], z0: 0, z1: 2700, piece: P, ...o, ...(conf ? { way: 'confined', conf } : {}) }); }); H.pick(id); H.edits.length = H.said.length = 0; const w = () => H.walls().find((x) => x.id === id), C = () => Co.confinedOf(w(), H.walls()); return Object.assign(H, { id, w, C, ks: () => C().ks.map((k) => Math.round(k.x)), why: () => C().ks.map((k) => k.why) }); };

await part('chosen before the wall is drawn', () => {
  const H = place(), bytes = H.m.toJSON(); H.ctx.setTool('mwall'); eq(H.by('dc-mw-conf').checked, false, 'a wall of pieces alone at first'); ok(H.panel.textContent.includes(t('mas.nobars')), 'which has no bars'); ok(!H.by('dc-mw-k-along'), 'and nothing of castillos is asked'); H.tick('dc-mw-conf', true);
  eq(['class', 'k-along', 'k-n', 'k-bar', 'd-h', 'd-n', 'd-bar'].map((k) => H.by('dc-mw-' + k)?.value), ['', 150, '4', '#3', 150, '4', '#3'], 'class, castillo and dala, with first values'); ok(H.text('[data-mas-class]') === t('mas.conf.class.none'), 'no class is taken for granted'); ok(!H.panel.querySelector('[data-mas-conf-more]').open && H.by('dc-mw-k-tie'), 'the rest is folded'); ok(!H.panel.textContent.includes(t('mas.nobars')) && H.panel.textContent.includes(t('mas.limits')), 'it is not said that it has no bars');
  H.set('dc-mw-class', 'small'); ok(H.text('[data-mas-class]').includes('250'), 'what a small building is', H.text('[data-mas-class]')); H.set('dc-mw-k-along', 200); H.set('dc-mw-d-bar', '#4'); H.click(0, 0); H.click(6000, 0); eq([H.walls()[0].way, H.walls()[0].conf.class, H.walls()[0].conf.k.along, H.walls()[0].conf.d.bar], ['confined', 'small', 200, '#4'], 'and the wall has it'); H.click(6000, 4000); eq(H.walls()[1].way, 'confined', 'the next one too'); H.undo(); H.undo(); eq(H.m.toJSON(), bytes, 'undone, the file is the one of before');
  H.ui.back(); H.tick('dc-mw-conf', false); H.tick('dc-mw-conf', true); eq(H.by('dc-mw-k-along').value, 200, 'what was typed is not lost'); H.tick('dc-mw-conf', false); H.click(0, 9000); H.click(3000, 9000); eq(H.walls()[0].way, undefined, 'without it, a wall as before');
});

await part('a plain wall made confined, and back', () => {
  const H = one({}, null), was = H.m.toJSON(); H.tick('dc-mwp-conf', true); eq([H.w().way, H.edits, H.last()], ['confined', [t('mas.conf.undo.way')], t('mas.conf.on')], 'one step'); eq(H.ks(), [75, 3000, 5925], 'with castillos at the ends and one between'); H.set('dc-mwp-k-bar', '#4'); H.set('dc-mwp-class', 'general'); H.set('dc-mwp-k-s', 150); H.set('dc-mwp-k-s', ''); eq([H.w().conf.k.bar, H.w().conf.class, H.w().conf.k.s], ['#4', 'general', undefined], 'its boxes; an empty one is worked out');
  H.set('dc-mwp-foot', 400); eq(H.w().conf.foot, { into: 400 }, 'foot'); H.set('dc-mwp-foot-hook', '90'); eq(H.w().conf.foot, { into: 400, hook: 90 }, 'with its hook'); H.set('dc-mwp-foot', ''); eq(H.w().conf.foot, undefined, 'and without'); H.set('dc-mwp-class', ''); eq(H.w().conf.class, undefined, 'nobody says the class');
  const conf = H.w().conf; H.tick('dc-mwp-conf', false); eq([H.w().way, H.w().conf, H.last()], [undefined, undefined, t('mas.conf.off')], 'back to pieces alone'); eq(H.edits.at(-1), t('mas.conf.undo.way'), 'in one step'); eq(H.m.toJSON(), was, 'the file is the one of before'); H.tick('dc-mwp-conf', true); eq(H.w().conf, conf, 'and again with what it had');
  eq(confWith({ k: { s: 5 }, fc: 20 }, 'k.s', NaN), { k: {}, fc: 20 }, 'no number: the value is left out');
});

await part('by number', () => {
  const H = one(); eq(H.all('[data-mas-k]').length, 3, 'its three castillos'); eq(H.all('[data-mas-d]').length, 2, 'its two dalas'); ok(H.text('[data-mas-ks]').includes(t('mas.conf.at.end')) && H.text('[data-mas-ks]').includes(t('mas.conf.at.between')), 'and why each is there'); ok(!H.by('dc-mwp-at-k0') && H.by('dc-mwp-at-k1'), 'only the one between has a box for its place');
  H.press('[data-mas-add="k"]'); eq(H.last(), t('mas.conf.add.none'), 'no number, no castillo'); H.by('dc-mwp-add-k').type(2000); H.press('[data-mas-add="k"]'); eq([H.w().conf.at, H.last(), H.edits.at(-1)], [[2000], t('mas.conf.done.in', { what: t('mas.conf.one.k'), at: '2000' }), t('mas.conf.undo.in')], 'added'); ok(H.why().includes('hand'), 'by hand', H.why());
  const n = H.edits.length; for (const [x, by] of [[20, 'end'], [5990, 'end'], [2050, 'k']]) { H.by('dc-mwp-add-k').type(x); H.press('[data-mas-add="k"]'); eq(H.edits.length, n, x + ': there is no room, nothing is stored'); ok(H.last().includes(t('mas.conf.by.' + by)), 'and why', H.last()); }
  const i = H.C().ks.findIndex((k) => k.why === 'hand'); H.set('dc-mwp-at-k' + i, 1800); eq([H.w().conf.at, H.last()], [[1800], t('mas.conf.done.move', { what: t('mas.conf.one.k'), at: '1800' })], 'moved'); H.press('[data-mas-take="k@1800"]'); eq([H.w().conf.at, H.ks()], [undefined, [75, 3000, 5925]], 'taken out: nothing of it stays');
  H.press('[data-mas-take="k@3000"]'); eq([H.w().conf.off, H.ks()], [[3000], [75, 5925]], 'the one between too'); ok(H.panel.textContent.includes('6.2.1.1.a'), 'what does not meet the norm is said with its clause'); ok(H.text('[data-mas-notes]').includes(t('mas.conf.do.removed')) && H.text('[data-mas-notes]').includes(t('mas.conf.do.k-space')), 'and what to do', H.text('[data-mas-notes]')); H.press('[data-mas-bring="3000"]'); eq([H.w().conf.off, H.ks()], [undefined, [75, 3000, 5925]], 'and it comes back');
  H.by('dc-mwp-at-k1').type(2600); eq([H.w().conf.at, H.ks()], [[2600], [75, 2600, 5925]], 'the one between moved: it is one by hand, and no other is needed');
  H.by('dc-mwp-add-d').type(1400); H.press('[data-mas-add="d"]'); eq([H.w().conf.levels, H.C().ds.map((d) => d.why)], [[1400], ['floor', 'hand', 'roof']], 'a dala'); H.by('dc-mwp-add-d').type(2600); H.press('[data-mas-add="d"]'); eq(H.w().conf.levels, [1400], 'none where there is no room'); ok(H.last().includes(t('mas.conf.by.top')) || H.last().includes(t('mas.conf.by.d')), 'and why', H.last()); H.press('[data-mas-take="d@1400"]'); eq(H.w().conf.levels, undefined, 'taken out'); eq(H.all('[data-mas-take]').filter((b) => b.dataset.masTake[0] === 'd').length, 0, 'those at foot and top cannot be');
  const met = H.panel.querySelector('[data-mas-meets]').querySelectorAll('li'); ok(met.length > 5 && met.every((l) => /NTC-M 2023/.test(l.textContent)), 'what meets, each with the norm'); ok(H.text('[data-mas-code]').includes(t('mas.conf.dwg.code.copy')), 'and once that the text is not the official copy'); ok(!/strong enough|safe/i.test(H.panel.textContent), 'nothing says that it is strong enough');
});

await part('by a click', () => {
  const H = one(); H.ctx.setTool('mtie'); eq([H.last(), H.ui.how()], [t('app.tool.how.mtie'), t('app.tool.how.mtie')], 'the tool says what to click'); H.ST.view.partPick.move([2004, 0, 0]); ok(H.ST.view.preview?.length, 'the place shows before'); H.tie([2004, 0, 0]); eq(H.w().conf.at, [2000], 'a click on a wall puts one in, in whole centimetres'); H.tie([2010, 10, 0]); eq(H.w().conf.at, undefined, 'a click on it takes it out'); H.tie([3000, 0, 0]); eq(H.w().conf.off, [3000], 'also one that the norm wants'); H.tie([2990, 0, 0]); eq(H.w().conf.off, undefined, 'and a click at its place brings it back'); ok(H.last().includes(t('mas.conf.done.back', { what: t('mas.conf.one.k'), at: '3000' })), 'which is said', H.last());
  H.tie([75, 0, 0]); eq(H.w().conf.off, [75], 'an end too'); H.undo(); const n = H.edits.length; H.tie([3000, 5000, 0]); eq([H.edits.length, H.last()], [n, t('mas.conf.no.wall')], 'beside every wall: nothing'); H.set('dc-mt-what', 'd'); eq(H.last(), t('mas.conf.how.d'), 'dalas'); H.tie([1000, 0, 0]); eq(H.last(), t('mas.conf.no.flat'), 'not in a plan');
  H.ST.view.mode = '3d'; H.tie([1000, 0, 1300]); eq(H.w().conf.levels, [1150], 'at the top of a course: 150 and 5 of 200'); H.tie([1000, 0, 1200]); eq(H.w().conf.levels, undefined, 'and out'); H.tie([1000, 0, 100]); eq([H.w().conf.levels, H.last().includes(t('mas.conf.at.floor'))], [undefined, true], 'the one at the foot stays, and why');
  const Q = one({}, null); Q.ctx.setTool('mtie'); Q.tie([1000, 0, 0]); eq([Q.edits.length, Q.last()], [0, t('mas.conf.no.plain')], 'a wall without them says where they are chosen'); eq(H.ui.key({ key: 'Enter', preventDefault() {}, target: null }), false, 'no key is taken');
});

await part('door and window', () => {
  const H = one({ open: [{ kind: 'door', at: 1000, sill: 0, w: 900, h: 2100 }, { kind: 'window', at: 3600, sill: 900, w: 1200, h: 1200 }] }); eq(H.why().filter((x) => x === 'open').length, 4, 'a castillo at each side'); H.by('dc-mwp-add-k').type(1400); H.press('[data-mas-add="k"]'); ok(H.last().includes(t('mas.conf.by.open', { n: 1 })), 'none in the door', H.last()); eq(H.w().conf.at, undefined, 'nor stored'); ok(H.text('[data-mas-ds]').includes(t('mas.conf.rim', { n: 3 })), 'the dalas of the openings go with them', H.text('[data-mas-ds]'));
  H.press('[data-mas-take="k@1975"]'); eq(H.w().conf.off, [1975], 'one of a side taken out'); ok(H.C().checks.some((c) => c.id === 'removed'), 'is said'); H.set('dc-mwp-op0-at', 1200); eq([H.w().open[0].at, H.w().conf.off], [1200, [2175]], 'and stays out when the door moves'); ok(!H.C().ks.some((k) => Math.abs(k.x - 2175) < 2), 'there is none there'); H.undo(); eq([H.w().open[0].at, H.w().conf.off], [1000, [1975]], 'one step for both');
});

await part('what was put in by hand stays where it is', () => {
  const w = { ...one({}, { at: [2000], off: [75, 5925] }).w() }, x = (p) => { const k = Ed.kept(w, p); return [k.conf?.at, k.conf?.off]; }; eq(x({ a: [-1000, 0], b: [6000, 0] }), [[3000], [75, 6925]], 'the end a moved 1 m out: 2000 is 3000 from it now, and what is at an end stays at it'); eq(x({ b: [7000, 0] }), [[2000], [75, 6925]], 'the end b'); eq(x({ name: 'x' }), [undefined, undefined], 'nothing for a name');
  const H = one({}, { at: [2000] }), g = H.ui.grips.list().find((q) => q.part === 'a'); H.ui.grips.begin(g); H.ui.grips.move(g, [-1000, 0, 0]); H.ui.grips.end(g); eq([H.w().a, H.w().conf.at], [[-1000, 0], [3000]], 'with its grip, in one step'); H.undo(); eq(H.w().conf.at, [2000], 'undone');
});

await part('grips', () => {
  const H = one({}, { at: [2000] }), L = H.ui.grips.list(), k = L.filter((g) => g.part === 'k'); eq(k.map((g) => Math.round(g.p[0])), H.C().ks.filter((q) => q.why !== 'end').map((q) => Math.round(q.x)), 'those that can be moved'); const g = k.find((q) => q.key === 'k@2000'); H.ui.grips.begin(g); ok(H.ui.grips.move(g, [2504, 0, 0])?.length, 'it shows where it goes'); eq(H.last(), t('mas.conf.now', { what: t('mas.conf.one.k'), at: '2500' }), 'and says it'); H.ui.grips.end(g); eq([H.w().conf.at, H.edits.at(-1)], [[2500], t('mas.conf.undo.move')], 'let go');
  const q = H.ui.grips.list().find((x) => x.key === 'k@2500'), n = H.edits.length; H.ui.grips.begin(q); eq(H.ui.grips.move(q, [10, 0, 0]), null, 'not over the one at the end'); H.ui.grips.end(q); eq([H.edits.length, H.w().conf.at], [n, [2500]], 'nothing is done');
  const T = one({ z1: 3600 }, { levels: [1350] }); T.ST.view.mode = '3d'; const d = T.ui.grips.list().find((x) => x.part === 'd'); T.ui.grips.begin(d); T.ui.grips.move(d, [1000, 0, 1900]); T.ui.grips.end(d); eq(T.w().conf.levels, [1750], 'a dala goes from course to course: 150 and 8 of 200'); ok(!one({}, null).ui.grips.list().some((x) => x.key), 'none on a wall of pieces alone');
});

await part('two walls that cross', () => {
  const H = one(); let id2; H.m.change('w', (tx) => { id2 = tx.addMasonry({ a: [3000, -2000], b: [3000, 2000], z0: 0, z1: 2700, piece: P, way: 'confined', conf: {} }); }); H.ctx.renderProps(); eq(H.why()[1], 'cross', 'one castillo of both'); H.press('[data-mas-take="k@3000"]'); ok(H.last().includes(t('mas.conf.both', { names: H.walls().map((w) => t('mas.name.n', { n: w.no })).join(', ') })), 'taken out, it says of which walls it was', H.last()); const V = () => Co.confinedOf(H.walls()[1], H.walls()); eq([H.w().conf.off, V().shared.length], [[3000], 0], 'neither has it'); H.undo(); eq(V().shared.length, 1, 'undone, both have it');
  H.by('dc-mwp-add-k').type(1500); H.pick(id2); ok(!(H.by('dc-mwp-add-k').value > 0), 'a number typed for a wall is not kept for the next one'); ok(H.text('[data-mas-ks]').includes(H.C().ks[1].type), 'its type too', H.text('[data-mas-ks]')); ok(H.text('[data-mas-ks]').includes(t('mas.conf.of', { name: t('mas.name.n', { n: 1 }) })), 'in the other wall it says whose it is', H.text('[data-mas-ks]')); H.press(`[data-mas-take="${V().shared[0].id}"]`); eq([H.walls()[0].conf.off, H.walls()[1].conf.off], [[3000], undefined], 'taken out there, the one that has it says so');
});

await part('Problems', () => {
  const H = one({}, { k: { along: 100 }, off: [3000] }), L = H.ui.problems(), all = L.map((p) => p.text).join('\n'); ok(L.length > 3 && L.every((p) => p.about.length), 'each leads to its wall'); ok(all.includes('6.2.1.1.b') && all.includes(t('mas.conf.do.k-size')), 'clause and what to do', all); ok(all.includes(t('mas.conf.do.no-class')) && all.includes(t('mas.conf.do.foot')), 'what the engineer has to give');
  for (const l of ['en', 'es-MX', 'es-ES']) {
    I.init({ strings: LANG(l) }); const ids = ['thick', 'slender', 'k-space', 'k-size', 'k-wall', 'd-size', 'd-wall', 'd-space', 'concrete', 'steel-k', 'steel-d', 'tie-k', 'tie-d', 'tie-end', 'tie-lap', 'tie-fit', 'tie-fit-d', 'bar-most', 'bar-most-d', 'cover', 'clear', 'clear-d', 'lap-place', 'lap-short', 'lap-short-d', 'lap-dala', 'open-hit', 'open-jamb', 'open-room', 'removed', 'end-room', 'level-room', 'level-cut', 'foot', 'no-class', 'cross', 'off-none', 'hook-room']; ok(ids.every((id) => !/mas\.conf/.test(Cw.checkDo({ id, status: ['foot', 'no-class', 'cross', 'off-none', 'hook-room'].includes(id) ? 'note' : 'not' }))), l + ': each has its words', ids.filter((id) => /mas\.conf/.test(Cw.checkDo({ id, status: 'not' }))));
    eq(Cw.checkDo({ id: 'thick', status: 'meets' }), '', l + ': nothing for what meets'); const own = Object.entries(LANG(l)).filter(([k]) => k.startsWith('mas.')).map(([, v]) => JSON.stringify(v)).join(' '); if (l === 'es-MX') ok(!/hueco/i.test(own), 'es-MX says abertura, never hueco', own.match(/.{30}hueco.{20}/i)?.[0]); ok(!/suficiente|strong enough|\bsafe\b|segur[oa]/i.test(own), l + ': no word says that a wall is strong enough', own.match(/.{20}(suficiente|strong enough|\bsafe\b|segur[oa]).{20}/i)?.[0]);
  } I.init({ strings: LANG('en') });
});

await part('hidden, and its list', () => {
  const H = one(); H.ctx.setTool('mtie'); H.ST.hidden.off = () => true; H.tie([2000, 0, 0]); eq(H.last(), t('mas.conf.no.wall'), 'a hidden wall is not picked'); const T = Ml.masonryTables({ state: H.m.state, built: null }, { by: 'all', dims: { units: 'mm' } }); ok(T[0].concrete?.length > 2, 'the list has the concrete of its castillos and dalas', Object.keys(T[0]));
});

console.log(`test-detailcraft-confined-ui: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
