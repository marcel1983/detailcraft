#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0
 * test-detailcraft-hatplate-ui.mjs — the form of a plate on a column with nothing over it (conn-hat-ui.js, conn-props-ui.js, conn-add-ui.js): the settings shown for each choice, what is
 * said of the columns that take none, the slope taken from a beam, a level or a named plane, the unit, the words and help in three languages, the picture, and its sheets.
 * A stand-in page, invented models only. Run: node bin/test-detailcraft-hatplate-ui.mjs. Exit 0 = pass.
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { connKit } from '../lib/conn-kit.mjs';

// ---- a page small enough for the block ----
class Node {
  constructor(tag) { this.tagName = String(tag).toUpperCase(); this.children = []; this.dataset = {}; this.style = {}; this.attrs = {}; this.on = {}; this.own = ''; this.classList = { add() {}, remove() {}, toggle() {}, contains: () => false }; }
  addEventListener(k, f) { (this.on[k] ||= []).push(f); }
  click() { for (const f of this.on.click || []) f({ type: 'click', target: this, preventDefault() {}, stopPropagation() {} }); this.onclick?.({}); }
  setAttribute(k, v) { this.attrs[k] = String(v); }
  append(...c) { for (const x of c) if (x instanceof Node) this.children.push(x); else this.own += String(x); }
  prepend(...c) { this.children.unshift(...c); }
  get textContent() { return this.own + this.children.map((c) => c.textContent).join(' '); }
  set textContent(v) { this.children = []; this.own = String(v); }
  *walk() { for (const c of this.children) { yield c; yield* c.walk(); } }
}
globalThis.document = { createElement: (t) => new Node(t), createElementNS: (_, t) => new Node(t), createTextNode: (s) => { const n = new Node('#text'); n.own = String(s); return n; }, addEventListener() {}, querySelector: () => null, querySelectorAll: () => [], body: new Node('body'), documentElement: new Node('html') };
globalThis.Node = Node; globalThis.HTMLElement = Node; globalThis.window = { addEventListener() {}, dispatchEvent() {}, localStorage: { getItem: () => null, setItem() {} } };

const K = await connKit('hatplate-ui'), { L, ok, same, near, model, problems, sheets, lang } = K;
const APP = process.env.DETAILCRAFT_APP || path.join(path.dirname(fileURLToPath(import.meta.url)), '../public_html/assets/apps/detailcraft/dev');
const { t } = await K.load('i18n.js'), Kinds = await K.load('conn-kinds.js'), Ui = await K.load('conn-hat-ui.js'), { mountConnAdd } = await K.load('conn-add-ui.js'), { mountConnProps } = await K.load('conn-props-ui.js'), Agents = await K.load('agents.js'), Plane = await K.load('plane-list.js'), Icons = await K.load('tool-icons.js'), Rcp = await K.load('rc-place.js'), Cons = await K.load('constructability.js');
const col = (profile, x = 0, o = {}) => ({ type: 'column', profile, start: [x, 0, 0], end: [x, 0, 4000], rotation: 0, position: 'middle', ...o }), beam = (profile, start, end, o = {}) => ({ type: 'beam', profile, start, end, position: 'top', ...o });
const all = (nodes) => [nodes].flat(9).filter((n) => n instanceof Node).flatMap((n) => [n, ...n.walk()]), find = (nodes, key) => all(nodes).find((n) => key in n.dataset);
const r1 = (v) => String(Math.round(v * 10) / 10), mm = (v) => String(Math.round(v));

/** The window's side of a model: what the modules of the page are given. */
function page(m) {
  const said = [], ST = { model: m, sel: null, multi: [], picked: [] }; let undone = 0;
  const now = () => { ST.built = L.build(m.state); ST.marks = K.marks(ST.built); }; now();
  const edit = (label, fn) => { try { const r = m.change(label, fn); undone++; now(); return r === undefined ? true : r; } catch (e) { said.push(e.message); return null; } };
  const lists = [], selectIn = (choices, value, on) => { const n = new Node('select'); Object.assign(n, { choices, value, set: (v) => { n.value = v; on(v); } }); lists.push(n); return n; }, field = (label, input) => { const l = new Node('label'); l.own = label; return [l, input]; };
  const ctx = { ST, edit, print: (s) => said.push(s), refresh: now, selected: () => ST.picked, field, selectIn, mm, r1, awaitMember: (ids, fn) => { ST.wait = { ids, fn }; } };
  return { ST, ctx, said, lists, last: () => said[said.length - 1], edits: () => undone, block: (id) => { lists.length = 0; return Ui.hatSlopeBlock(ctx, m.connection(id)); } };
}

// ---- the settings that are shown ----
{ const shown = (profile, params) => { const c = { type: 'hatplate', column: 'm1', params: { ...L.DEFAULTS_OF.hatplate, boltStd: 1, ...params } }; return Object.keys(c.params).filter((k) => !Kinds.hidden(c, c.params, k, { c, profile: () => L.getProfile(profile) })); }, first = ['hpT', 'hpOver', 'weld', 'hpAt', 'hpMode'];
  same(shown('W10x33', {}), [...first, 'hpNx', 'plateGrade'], 'an open section: no hole, no slope and no bolt length'); same(shown('HSS6x6x1/4', {}), [...first, 'hpVent', 'hpNx', 'plateGrade'], 'a tube: the vent');
  same(shown('W10x33', { hpMode: 1 }), [...first, 'hpNx', 'plateGrade'], 'as the end cut: nothing to type'); same(shown('W10x33', { hpMode: 2 }), [...first, 'hpUnit', 'hpSlope', 'hpTo', 'hpBack', 'hpNx', 'plateGrade'], 'given here: the slope'); ok(shown('W10x33', { hpMode: 2, hpTo: 4 }).includes('hpDir'), 'at an angle: the angle');
  ok(shown('HSS6x6x1/4', { hpVent: 20 }).includes('hpVentX') && shown('W10x33', { hpVent: 20 }).includes('hpVent'), 'a vent: its place, and on an open section it can be taken off');
  same(shown('W10x33', { hpNx: 2, hpNy: 2 }).filter((k) => /^hp[NSH]/.test(k) && k !== 'hpSlope'), ['hpNx', 'hpNy', 'hpSx', 'hpSy', 'hpHole'], 'bolt holes: how many, how far apart, how wide'); ok(!shown('W10x33', { hpNx: 1, hpNy: 2 }).includes('hpSx'), 'one row has no spacing along'); }

// ---- the unit is changed, not the plate ----
{ const c = { type: 'hatplate', params: { hpUnit: 0, hpSlope: 10 } }; near(Kinds.kindAsk(c, 'sets', c.params, 'hpUnit', 1).hpSlope, 17.632698, 1e-5, 'degrees to percent'); same(Kinds.kindAsk(c, 'sets', c.params, 'hpSlope', 5), null, 'any other setting is only itself'); same(Kinds.kindAsk(c, 'sets', c.params, 'hpNx', 2.5), null, 'a count is not made into another one'); same(Kinds.kindAsk(c, 'sets', { hpUnit: 0, hpSlope: 89.9 }, 'hpUnit', 1), { no: t('hatplate.err.percent', { a: '89.9' }) }, 'too steep for a percent: why'); }
// the panel itself
{ const { m, out } = model((tx) => { const c = tx.addMember(col('HSS6x6x1/4')); return { c, j: tx.addConnection(L.newOne(tx.s, { type: 'hatplate', column: c, params: { hpMode: 2, hpSlope: 10 } })) }; }), P = page(m), box = {}, label = (k) => L.paramLabel('hatplate', k), input = (value, on) => { const n = new Node('input'); n.value = value; n.set = on; return n; };
  const ctx = { ...P.ctx, field: (l, n) => { box[l] = n; return [n]; }, numIn: input, textIn: input, selectIn: (o, v, on) => { const n = input(v, on); n.choices = o; return n; }, renderProps() {}, connRules: { block: () => [] }, applySimilar() {}, deleteSelection() {}, openMitre() {} }, props = mountConnProps(ctx), draw = () => props.connProps(m.connection(out.j)), at = () => m.connection(out.j).params;
  ok(find(draw(), 'hatFrom') && find(draw(), 'hatBeam'), 'the panel has the block that takes the slope from a beam or a plane'); find(draw(), 'hatBeam').click(); ok(P.ST.wait, 'and its button awaits a click'); ok(/mountConnProps\(\{[^;]*awaitMember: \(ids, fn\) => editUi\.awaitMember\(ids, fn\)/.test(fs.readFileSync(path.join(APP, 'detailcraft.js'), 'utf8')), 'which the window gives it');
  box[label('hpUnit')].set('1'); near(at().hpSlope, 17.632698, 1e-5, 'to percent in the panel: the number too'); same(at().hpUnit, 1, 'and the unit'); draw(); box[label('hpUnit')].set('0'); near(at().hpSlope, 10, 1e-5, 'and back');
  draw(); box[label('hpSlope')].set(89.9); draw(); const was = JSON.stringify(at()); box[label('hpUnit')].set('1'); same([JSON.stringify(at()), P.last()], [was, t('hatplate.err.percent', { a: '89.9' })], 'too steep for a percent: nothing is changed, and why'); draw(); box[label('hpNx')].set(2.5); same([at().hpNx, P.last()], [0, t('model.err.count', { name: label('hpNx') })], 'half a hole is refused, and why'); draw(); box[label('hpNx')].set(3); same(at().hpNx, 3, 'three are taken'); }

// ---- added on several columns, and why not on the others ----
{ const { m, out } = model((tx) => { const a = tx.addMember(col('W10x33')), b = tx.addMember(col('HSS6x6x1/4', 3000)), c = tx.addMember(col('W10x33', 6000)), over = tx.addMember(beam('W12x26', [6000, -2000, 4300], [6000, 2000, 4300])); return { a, b, c, over }; }), P = page(m), add = mountConnAdd(P.ctx), kind = Kinds.kindOfType('hatplate'), hats = () => m.state.connections.filter((q) => q.type === 'hatplate');
  P.ST.picked = [out.a, out.b, out.c, out.over].map((id) => ({ kind: 'member', id })); add.addOffered(kind);
  same(hats().map((q) => q.column), [out.a, out.b], 'two of the three columns'); same(P.edits(), 1, 'in one step'); const mark = P.ST.marks.partMark.get(out.over), why = P.last();
  ok(why.startsWith(t('hatplate.added', { n: 2 })) && why.includes(P.ST.marks.asmMark.get(out.c) + ': ') && why.includes(t('hatplate.err.beam', { beam: mark })), 'and the reason for the third, with the marks', why); ok(!why.includes(t('hatplate.err.type')), 'the beam picked with them is not spoken of', why);
  P.ST.picked = [{ kind: 'member', id: out.a }, { kind: 'member', id: out.c }]; add.addOffered(kind); same([hats().length, P.edits()], [2, 1], 'nothing more to add'); ok(P.last().includes(t('hatplate.err.taken')) && P.last().includes(t('conn.offer.more', { n: 1 })), 'the first reason, and how many more', P.last());
  P.ST.picked = [{ kind: 'member', id: out.over }]; add.addOffered(kind); ok(P.last().includes(t('hatplate.err.type')), 'a beam: change its type', P.last());
  m.undo(); same(hats().length, 0, 'one undo takes both off'); }

// the plate shortens its column, and the marks are given again: the reason names the column by its new one
{ const { m, out } = model((tx) => ({ a: tx.addMember(col('W12x50')), b: tx.addMember(col('W12x50', 6000, { end: [6000, 0, 3995] })), over: tx.addMember(beam('W12x26', [6000, -2000, 4305.388], [6000, 2000, 4305.388])) })), P = page(m), before = P.ST.marks.asmMark.get(out.b); P.ST.picked = [out.a, out.b].map((id) => ({ kind: 'member', id })); mountConnAdd(P.ctx).addOffered(Kinds.kindOfType('hatplate'));
  const now = P.ST.marks.asmMark.get(out.b); ok(now !== before, 'its mark is another now', now); ok(P.last().includes(now + ': ') && !P.last().includes(before + ': '), 'and the one that is said', P.last()); }
// an assistant is told why
{ const { m, out } = model((tx) => ({ c: tx.addMember(col('W10x33')), over: tx.addMember(beam('HSS8x4x1/4', [0, -2000, 4203.2], [0, 2000, 4203.2])) })), run = Agents.detailTools({ model: () => m, built: () => L.build(m.state), marks: () => K.marks(L.build(m.state)), selected: () => [], busy: () => null }).find((x) => x.name === 'connection_add').run; let e = ''; try { run({ type: 'hatplate', members: [out.c] }); } catch (x) { e = x.message; } ok(e.includes(t('hatplate.err.beam-over', { beam: out.over })), 'by the assistant\'s tool too', e); }
// the end of a part in the view: a length that 32 bit numbers do not hold is still found
{ const src = fs.readFileSync(path.join(APP, 'view3d.js'), 'utf8').replace(/\r\n/g, '\n'), a = src.indexOf('function cutEnds('), cut = new Function('endX', src.slice(a, src.indexOf('\n}\n', a) + 2) + ' return cutEnds;')(L.endX), z = Float32Array.from([0, 989.647238, 500]), pos = { count: 3, getX: () => 10, getY: () => 0, getZ: (i) => z[i], setZ: (i, v) => { z[i] = v; } };
  cut({ attributes: { position: pos }, computeVertexNormals() {} }, { length: 989.647238, endCuts: { start: null, end: { x0: 980, ku: 0.5, kv: 0 } } }); same([...z], [0, 985, 500], 'its cut end is moved to the plane, and nothing else'); }

// ---- the slope from a beam or a plane ----
{ const { m, out } = model((tx) => { const c = tx.addMember(col('HSS6x6x1/4')), b = tx.addMember(beam('W12x26', [-3000, 900, 4000], [3000, 900, 3400])); return { c, b, j: tx.addConnection(L.newOne(tx.s, { type: 'hatplate', column: c })) }; }), P = page(m), at = () => m.connection(out.j).params;
  let B = P.block(out.j); same([P.lists[0].value, 'disabled' in find(B, 'hatPlane').attrs], ['', true], 'no plane is in use: nothing is chosen'); same(P.lists[0].choices.length, 1 + m.state.levels.length, 'the levels');
  find(B, 'hatBeam').click(); same(P.ST.wait.ids, [out.c], 'a click is awaited, and the column itself will not do'); const U = Rcp.beamUnder(m.state, P.ST.built, { kind: 'member', id: out.b }); P.ST.wait.fn(out.b);
  same([at().hpMode, at().hpAt, at().hpTo], [2, 0, 0], 'given here, the plate\'s top, down toward +X'); near(at().hpSlope, Math.atan(0.1) * 180 / Math.PI, 1e-4, 'the slope of the beam'); ok(P.last().includes(t('hatplate.from.fixed')) && P.last().includes(r1(at().hpSlope) + '°'), 'it is said, and that it does not follow', P.last());
  { const p = P.ST.built.byId.get(out.j + '.plate'), f = p.frame, n = f.v[2] > 0 ? f.v : L.mul(f.v, -1), top = L.add(L.mul(L.add(p.start, p.end), 0.5), L.mul(n, p.profile.t / 2)); near(L.dot(L.sub(top, U.P.o), U.P.n), 0, 0.01, 'the plate\'s top is against the beam\'s underside'); near(L.dot(n, U.P.n), 1, 1e-6, 'and lies as it does'); }
  same(P.edits(), 1, 'one step'); m.undo(); same(at().hpMode, 0, 'and one undo');
  const Z = m.state.levels.length; m.change('levels', (tx) => { tx.s.levels = [...tx.s.levels, { name: 'Cut', z: 3500 }]; tx.s.workPlanes = [{ id: 'p1', name: 'Roof', o: [0, 0, 3800], u: [1, 0, 0], n: [0, -Math.sin(0.2), Math.cos(0.2)] }, { id: 'p2', name: 'Wall', o: [0, 0, 0], u: [1, 0, 0], n: [0, 1, 0] }]; });
  B = P.block(out.j); P.lists[0].set('l:Cut'); ok(!find(B, 'hatPlane').disabled, 'a level is chosen'); find(B, 'hatPlane').click(); same([at().hpSlope, at().hpBack], [0, 500], 'level, 500 below'); ok(!P.last().includes(t('hatplate.from.fixed')), 'the panel says the rest', P.last()); same(P.lists[0].choices.length, Z + 4, 'the named planes too');
  B = P.block(out.j); P.lists[0].set('p1'); find(B, 'hatPlane').click(); near(at().hpSlope, 0.2 * 180 / Math.PI, 1e-4, 'a named plane'); same(at().hpTo, 3, 'down toward −Y');
  const was = JSON.stringify(at()); for (const [k, key] of [['p2', 'hatplate.err.steep'], ['l:' + m.state.levels.find((l) => l.z < 1).name, 'hatplate.err.nothing']]) { P.block(out.j); B = P.block(out.j); P.lists[0].set(k); find(B, 'hatPlane').click(); same(JSON.stringify(at()), was, k + ': nothing is changed'); ok(P.last().includes(t(key, { a: '90', max: '60', min: '50' }).slice(0, 12)), k + ': and why', P.last()); }
  find(B, 'hatBeam').click(); m.change('gone', (tx) => tx.removeConnections([out.j])); P.ST.wait.fn(out.b); same(P.last(), t('conn.err.part-missing'), 'the plate was deleted while a click was awaited'); same(Ui.hatSlopeBlock(P.ctx, { type: 'capplate' }), [], 'no other connection has the block'); }
{ const s = { model: { state: { levels: [{ name: 'A', z: 100 }], workPlanes: [] } }, workPlane: { key: 'z:0', P: {} } }; same(Plane.planeIn(s), 'l:A', 'the plane in use is a level'); same(Plane.planeOf(s, 'l:B'), { why: 'gone' }, 'a level that is gone'); }

// ---- its sheets, and what the checks say of a plain one ----
for (const [what, profile, params, cuts] of [['a W on a slope', 'W10x33', { hpMode: 2, hpSlope: 15 }], ['a W with its end cut', 'W10x33', { hpMode: 1 }, true], ['a tube with a vent', 'HSS6x6x1/4', { hpMode: 2, hpSlope: 15, hpTo: 2, hpVent: 25 }], ['a double angle', '2L4x4x1/2x3/8', {}], ['a double angle on a slope', '2L4x4x1/2x3/8', { hpMode: 2, hpSlope: 10 }], ['an angle', 'L4x4x1/2', {}]]) {
  const { m, out } = model((tx) => { const c = tx.addMember(col(profile)); if (cuts) tx.addCut(c, { kind: 'skew', end: 'end', web: 15, flange: 0 }); return { c, j: tx.addConnection(L.newOne(tx.s, { type: 'hatplate', column: c, params })) }; });
  const set = sheets(m, what), sh = set.sheets.find((s) => s.kind === 'assembly'), b = L.build(m.state), k = K.marks(b), text = sh.items.filter((i) => i.k === 'text').map((i) => i.s); same(problems(b), [], what + ': nothing to say');
  ok(text.includes(k.partMark.get(out.j + '.plate')), what + ': the plate is in the list of its column\'s sheet'); ok(sh.welds.length >= 1, what + ': its weld has a symbol', JSON.stringify(sh.welds));
  same(Cons.constructability(m.state, b).filter((q) => q.code === 'cons.weldaccess').length, 0, what + ': no torch has to go into the tube');
  if (profile === '2L4x4x1/2x3/8') { const x = sh.welds.map((w) => w.x), span = sh.items.filter((i) => i.k === 'path' && i.vw === 'front' && !i.dim).flatMap((i) => i.pts.map((p) => p[0])), far = Math.max(...span), near0 = Math.min(...span); ok(x.every((v) => v > near0 + (far - near0) * 0.9), what + ': the welds of both angles are told at the plate', JSON.stringify(x) + ' of ' + near0 + ' to ' + far); }
}

for (const [profile, round] of [['2L4x4x1/2x3/8', false], ['2L4x4x1/2x2', true]]) { const { m, out } = model((tx) => { const c = tx.addMember(col(profile)); return { c, j: tx.addConnection(L.newOne(tx.s, { type: 'hatplate', column: c })) }; }), b = L.build(m.state), k = K.marks(b); k.footingMark = new Map(); same(b.welds.map((w) => w.whereKey), Array(2).fill('hatplate.weld.' + (round ? 'column' : 'pair')), profile + ': its welds say where they are');
  const said = t('hatplate.weld.pair').slice(1); for (const [layout, typ] of [['plain'], ['stacked'], ['plain', true], ['stacked', true]]) { if (typ) m.change('s', (tx) => tx.setSheetSetup({ sheetGen: 3, says: ['typ'] })); const sh = L.drawingSet(m.state, b, k, { date: '2026-12-01', layout }).sheets.find((s) => s.kind === 'assembly'), text = sh.items.filter((i) => i.k === 'text').map((i) => i.s).join(' '); same(text.includes(said), !round, profile + ', ' + layout + ': the sheet says that there is none between the two');
    const X = sh.items.filter((i) => i.k === 'path' && !i.dim && /front|stack:F/.test(i.vw || '')).flatMap((i) => i.pts.map((p) => p[0])), lo = Math.min(...X), hi = Math.max(...X); ok(sh.welds.length && sh.welds.every((w) => w.x > lo + (hi - lo) * 0.8), profile + ', ' + layout + (typ ? ', alike once' : '') + ': both are told at the plate', JSON.stringify(sh.welds.map((w) => w.x)) + ' of ' + lo + ' to ' + hi); } }

// ---- words, help and picture ----
const read = (f) => fs.readFileSync(path.join(APP, f), 'utf8'), words = Object.fromEntries(['en', 'es-MX', 'es-ES'].map((l) => [l, JSON.parse(read('lang/' + l + '.json'))]));
{ const own = Object.keys(words.en).filter((k) => /hatplate|\.hp(at|mode|unit|to)\./.test(k)); ok(own.length > 70, 'its words'); for (const l of ['es-MX', 'es-ES']) for (const k of own) ok(words[l][k] !== undefined, l + ': ' + k); for (const k of own) ok(words.en['@context'][k], 'context of ' + k);
  ok(!JSON.stringify(own.map((k) => words['es-ES'][k])).includes('columna'), 'es-ES says pilar'); ok(!/chapa|pilar/.test(JSON.stringify(own.map((k) => words['es-MX'][k]))), 'es-MX says placa and columna'); }
for (const f of ['beams-on-top', 'not-built-yet', 'whats-new']) { const h = crypto.createHash('sha256').update(read('help/' + f + '.md').replace(/\r\n/g, '\n')).digest('hex').slice(0, 8); for (const l of ['es-MX', 'es-ES']) ok(read('help/' + l + '/' + f + '.md').includes('from: ' + h), l + ' ' + f + ': of this English page'); }
for (const [l, name, no] of [['en', 'en', 'No strength is worked out'], ['es-MX', 'es-MX', 'No se calcula la resistencia'], ['es-ES', 'es-ES', 'No se calcula la resistencia']]) { const page = read('help/' + (l === 'en' ? '' : name + '/') + 'beams-on-top.md'), said = [...page.matchAll(/\{\{ui:([^}]+)\}\}/g)].map((q) => q[1]), vals = new Set(Object.values(words[l]).filter((v) => typeof v === 'string')); ok(page.includes(no), l + ': the help says that no strength is worked out'); for (const s of said) ok(vals.has(s), l + ': a name in the help is on the screen', s); }
ok(Icons.ICONS.hatplate?.length === 2 && Icons.iconCss().includes('bi-dc-hatplate'), 'its picture');
lang('en'); K.done();
