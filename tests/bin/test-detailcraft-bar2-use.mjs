#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-bar2-use.mjs — what a person meets of the bars, second block: a project with only concrete reaches the window of how the sheets are written, there and back; a pedestal whose crossties were
 * chosen bar by bar takes an answer to its box; ties that were left out can be accepted and are not copied; a name of the steel that is too long is refused and belongs to one fy; the words of every change;
 * the lists sent stand in one order everywhere; the check of bars with no tie says a number. Made-up models only.   node tests/bin/test-detailcraft-bar2-use.mjs
 */
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), HERE = fs.existsSync(path.join(REPO, '..', 'server')) ? path.join(REPO, '..') : path.join(REPO, '..', '..');
const load = (f) => import(pathToFileURL(path.join(HERE, 'app', f)).href), strings = (l) => JSON.parse(fs.readFileSync(path.join(HERE, 'app/lang', l + '.json'), 'utf8'));
let pass = 0, fail = 0; const shape = (v) => JSON.stringify(v) ?? 'undefined', ok = (c, m, x = '') => { if (c) pass++; else { fail++; console.log('  FAIL ' + m + (x === '' ? '' : ' — ' + (typeof x === 'string' ? x : shape(x)).slice(0, 500))); } return !!c; }, eq = (a, b, m) => ok(shape(a) === shape(b), m, shape(a).slice(0, 300) + ' vs ' + shape(b).slice(0, 300));

// a page that is not there: enough of it for the forms and the windows
let active = null;
class Node {
  constructor(tag) { this.tagName = String(tag).toUpperCase(); this.kids = []; this.dataset = {}; this.style = {}; this.attrs = {}; this.on = {}; this.own = ''; this.className = ''; this.up = null; this.open = false; this.checked = false; this.hidden = false; this.classList = { add() {}, remove() {}, toggle() {}, contains: () => false }; }
  addEventListener(k, f) { (this.on[k] ||= []).push(f); }
  fire(k) { for (const f of [...this.on[k] || []]) f({ target: this, preventDefault() {}, stopPropagation() {} }); }
  setAttribute(k, v) { this.attrs[k] = v; if (k === 'value') this.value = v; }
  append(...c) { for (const x of c) if (x instanceof Node) { x.up = this; this.kids.push(x); } else this.own += String(x); }
  replaceChildren(...c) { this.kids = []; this.own = ''; this.append(...c); }
  before(...c) { const l = this.up.kids, i = l.indexOf(this); for (const x of c) x.up = this.up; l.splice(i, 0, ...c); }
  remove() { if (this.up) this.up.kids = this.up.kids.filter((x) => x !== this); this.up = null; }
  get textContent() { return this.own + this.kids.map((c) => c.textContent).join(' '); }
  set textContent(v) { this.kids = []; this.own = String(v); }
  *walk() { for (const c of this.kids) { yield c; yield* c.walk(); } }
  querySelector(s) { return [...this.walk()].find((n) => (s[0] === '.' ? n.className.split(' ').includes(s.slice(1)) : n.tagName === s.toUpperCase())) || null; }
  focus() { active = this; }
  showModal() { this.open = true; }
  close() { this.open = false; this.fire('close'); }
}
globalThis.Node = Node; globalThis.document = { createElement: (t) => new Node(t), createElementNS: (_, t) => new Node(t), documentElement: { lang: 'en' }, get activeElement() { return active; } }; globalThis.requestAnimationFrame = () => 0;
const has = (root, key, v) => [root].flat(9).filter((n) => n instanceof Node).flatMap((n) => [n, ...n.walk()]).filter((n) => key in n.dataset && (v === undefined || n.dataset[key] === v));

const I = await load('i18n.js'); I.init({ strings: strings('en') });
const Md = await load('model.js'), { build } = await load('build.js'), Mk = await load('marks.js'), { markOpts } = await load('mark-rules.js'), Rd = await load('rc-detail.js'), Rb = await load('rebar.js'), Fr = await load('foot-rec.js'), B2 = await load('bars2.js'), Bl = await load('bar-list-rec.js'), Sc = await load('rc/schedule.js');
const Ui = await load('sheet-gen-ui.js'), Ru = await load('rc-ui.js'), Fu = await load('foot-more-ui.js'), Di = await load('cmp-diff.js'), Wo = await load('cmp-words.js'), Me = await load('cmp-merge.js'), Jo = await load('central-join.js'), Lv = await load('live.js'), Cw = await load('central-words.js');
const go = (m, fn) => { let r; m.change('x', (tx) => { r = fn(tx); return true; }); return r; }, said = (fn) => { try { fn(); return ''; } catch (e) { return e.message; } }, copy = (m) => new Md.Model(structuredClone(m.state)), open = (j) => { const r = Md.readModel(typeof j === 'string' ? j : JSON.stringify(j)); return Object.assign(new Md.Model(r.state), { said: r.warnings.map(String) }); };
const COL = (x, more = {}) => ({ kind: 'column', x, y: 0, z0: 0, z1: 3000, ...more }), foot = (x, more = {}) => ({ x, y: 0, top: 0, L: 2400, B: 2000, H: 500, ...more }), PED = (more = {}) => ({ ...structuredClone(Fr.PED_DEFAULTS), ...more });
const concrete = () => { const m = new Md.Model(Md.emptyState('Concrete only')); go(m, (tx) => { for (const x of [0, 5000, 10000]) { tx.addRc(COL(x)); tx.addFooting(foot(x)); } }); return m; };
const look = (m) => { const s = m.state, built = build(s), marks = Mk.markParts(built, markOpts(s)); marks.footingMark = Mk.markFootings(s.footings, markOpts(s)); return { state: s, built, marks }; };

{ // 1. a project with only concrete: the window of the reinforcement drawings has the way to the newer lists, and back
  const m = concrete(), root = new Node('main'), printed = [], ctx = { get model() { return m; }, get built() { return build(m.state); }, get marks() { return look(m).marks; }, print: (s) => printed.push(s) };
  const edit = (label, fn) => { let r = null; m.change(label, (tx) => { r = fn(tx); return r; }); return r; }, gen = Ui.mountSheetGen({ ctx, root, edit, draw: () => [], after() {}, dialogs: [] });
  const rb = () => Rd.rcBuild(m.state), sch = () => Rd.mergeSchedule(Rb.bendingSchedule(m.state.footings, B2.barWays(m.state)), rb()), nil = () => [];
  const rc = Ru.mountRc({ getModel: () => m, built: () => build(m.state), marks: () => look(m).marks, rb, schedule: sch, edit, print: (s) => printed.push(s), paper: () => 'a3', cadLayers: () => 'dc', barLabel: String, shapeCode: String, scheduleDims: (s, d) => d, numIn: nil, textIn: nil, selectIn: nil, field: nil, drawList() {}, remember() {}, restoreFocus() {}, root, safeName: () => 'x', ...(gen.join ? { sheetGen: () => gen } : {}) });
  rc.openSheets(null); const dlg = rc.dialog, line = () => has(dlg, 'sheetGen')[0], button = () => has(dlg, 'sheetGenOpen')[0], act = (k) => has(root, 'sheetGenDo', k)[0]?.fire('click');
  if (ok(line() && button() && !line().hidden, 'the reinforcement drawings have the line and its button')) {
    ok(/older way/.test(line().textContent), 'and it says that they are written the older way', line().textContent);
    button().fire('click'); act('go'); eq(m.state.sheetSetup.sheetGen, 3, 'one press: the sheets and the lists of bars the newer way'); eq(has(root, 'sheetGenDlg').length, 0, 'the window is closed'); ok(active?.tagName === 'SELECT', 'and the keys go to the drawings\' window, so an undo is its own');
    ok(!/older/.test(line().textContent) && /How the sheets are written/.test(button().textContent), 'the way back stays there', line().textContent);
    button().fire('click'); act('bars-back'); eq(m.state.sheetSetup.sheetGen, 2, 'one step back'); ok(/lists of bars are still/.test(line().textContent), 'said', line().textContent);
    button().fire('click'); act('back'); ok(!m.state.sheetSetup?.sheetGen, 'and to the older way'); m.undo(); eq(m.state.sheetSetup.sheetGen, 2, 'undone');
    dlg.close(); rc.openSheets({ footing: m.state.footings[0].id }); eq(has(rc.dialog, 'sheetGen').length, 1, 'opened again: one line'); rc.dialog.close(); gen.sync();
  }
}
{ // the choice for new columns shows what a new column gets, also before the project has any concrete; none can be chosen there and holds
  const m = new Md.Model(Md.emptyState('New')); go(m, (tx) => tx.setSheetSetup({ sheetGen: 3 })); const nil = () => [], edit = (label, fn) => { let r = null; m.change(label, (tx) => { r = fn(tx) ?? true; return r; }); return r; }; let seen = {};
  const rc = Ru.mountRc({ getModel: () => m, built: () => build(m.state), marks: () => look(m).marks, rb: () => Rd.rcBuild(m.state), schedule: nil, edit, print() {}, paper: () => 'a3', barLabel: String, shapeCode: String, scheduleDims: (s, d) => d, numIn: nil, textIn: nil, check: nil, selectIn: (o, v, set, { id } = {}) => { if (id) seen[id] = { v, set }; return []; }, field: nil, drawList() {}, remember() {}, restoreFocus() {}, root: new Node('main'), safeName: () => 'x' });
  const shown = () => { seen = {}; rc.panel(); return seen['dc-rc-inner-new']; };
  eq([!!m.state.rc, shown()?.v], [false, 'rule'], 'a new project: by the rule, as its first column gets them'); shown().set(''); eq([m.state.rc.settings.inner ?? null, shown().v], [null, ''], 'none: kept, and shown'); m.undo(); eq(shown().v, 'rule', 'undone');
  go(m, (tx) => tx.setSheetSetup({ sheetGen: null })); eq(shown().v, '', 'the lists the older way: none');
}
{ // 2 and 3. the pedestals of a footing in its panel
  const el = (await load('ui-util.js')).el, m = concrete(), id = m.state.footings[0].id, F = () => m.state.footings[0], printed = [];
  const field = (label, x) => [Object.assign(new Node('label'), { own: label }), x], box = (v, fn) => { const i = new Node('input'); i.checked = !!v; i.tick = () => fn(!v); return i; };
  const ui = Fu.mountFootMore({ el, field, numIn: () => new Node('input'), selectIn: (o, v, fn) => Object.assign(new Node('select'), { value: v, options: o.map((x) => x[0]), pick: fn }), check: box, print: (s) => printed.push(s), barGroups: () => [], label: String, state: () => m.state, fy: () => 420, stock: () => 12000, sheet() {} });
  const form = () => ui.form(F(), (patch) => { try { go(m, (tx) => tx.updateFooting(id, patch)); return true; } catch { return null; } }), all = () => form().flat(9).flatMap((n) => [n, ...n.walk()]), cross = () => { const l = all(), i = l.findIndex((n) => n.own === I.t('foot.f.cross')); return l[i + 1]; }, warn = () => Rb.footingProblems(F()).map(String).join() + shape(Rb.footingProblems(F()));
  const put = (peds) => go(m, (tx) => tx.updateFooting(id, { peds }));
  put([PED({ ties: { ...Fr.PED_DEFAULTS.ties, inner: { k: 'each' } } })]); eq(cross().value, 'each', 'crossties chosen bar by bar: said'); cross().pick(''); eq([F().peds[0].ties.cross, F().peds[0].ties.inner], [false, undefined], 'off is off'); m.undo(); eq(F().peds[0].ties.inner, { k: 'each' }, 'in one step that can be undone'); m.redo(); cross().pick('rule'); eq([F().peds[0].ties.cross, F().peds[0].ties.inner], [true, undefined], 'and on again: the usual ones');
  put([PED({ long: { ...Fr.PED_DEFAULTS.long, nw: 5, nd: 5 }, ties: { ...Fr.PED_DEFAULTS.ties, inner: { k: 'list', w: [1, 3] } } })]); put([{ ...F().peds[0], long: { ...F().peds[0].long, nw: 3, nd: 3 } }]); eq([F().peds[0].ties.inner, F().peds[0].innerDropped], [{ k: 'list', w: [1], d: [] }, 1], 'one is left out');
  ok(/left out/.test(warn()), 'and it is said'); const yes = has(form(), 'footPedInnerOk')[0]; const before = F().peds[0];
  has(form(), 'footPedAdd')[0].fire('click'); eq([F().peds.length, F().peds[1]?.innerDropped, F().peds[0].innerDropped], [2, undefined, 1], 'a new pedestal lost nothing'); m.undo(); eq(F().peds, [before], 'taken back');
  if (ok(yes, 'there is a way to accept what is left')) { yes.fire('click'); eq([F().peds[0].innerDropped, F().peds[0].ties.inner], [undefined, { k: 'list', w: [1], d: [] }], 'the warning goes, the ties stay'); ok(!/left out/.test(warn()) && !has(form(), 'footPedInnerOk').length, 'and so does the button'); }
  // under a column with a larger plate the new pedestal has other bars: those named in the other one are not taken for them
  const s = structuredClone(m.state); s.members.push({ id: 'm900', type: 'column', profile: 'W10x33', material: 'A992', start: [800, 0, 0], end: [800, 0, 4000], rotation: 0, position: 'middle' }); s.connections.push({ id: 'c900', type: 'baseplate', column: 'm900', params: { length: 700, width: 700 } }); const p = Fu.newPed(s, F()); ok(p.long.nw !== 3 && !p.ties.inner && p.ties.cross, 'other bars, the usual crossties', p); ok(F().peds[0].ties.inner, 'and the first one is as it was');
  // the same for a column
  const c = m.state.rc.elements[0].id; go(m, (tx) => tx.updateRc(c, { long: { nw: 5, nd: 5 }, ties: { inner: { k: 'list', w: [1, 3] } } })); go(m, (tx) => tx.updateRc(c, { long: { nw: 3 } })); const C = () => m.state.rc.elements[0]; eq(C().innerDropped, 1, 'a column: one is left out');
  const rc = Ru.mountRc({ getModel: () => m, rb: () => Rd.rcBuild(m.state), schedule: () => Rd.mergeSchedule(Rb.bendingSchedule(m.state.footings), Rd.rcBuild(m.state)), edit: (l, fn) => { m.change(l, fn); return true; }, print() {}, barLabel: String, shapeCode: String, numIn: () => new Node('input'), textIn: () => new Node('input'), selectIn: () => new Node('select'), field, deleteSelection() {} });
  const b = has(rc.props(C()), 'rcInnerOk')[0]; if (ok(b, 'a column has the button too')) { b.fire('click'); eq([C().innerDropped, C().ties.inner], [undefined, { k: 'list', w: [1], d: [] }], 'accepted'); ok(!has(rc.props(C()), 'rcInnerOk').length, 'and gone'); }
}
{ // the record of a new element, the same from the form and from clicks; and the button that divides a wall
  const m = concrete(), nil = () => new Node('input'), cut = [], app = (more) => Ru.mountRc({ getModel: () => m, rb: () => Rd.rcBuild(m.state), schedule: () => Rd.mergeSchedule(Rb.bendingSchedule(m.state.footings), Rd.rcBuild(m.state)), edit: (l, fn) => { let r; m.change(l, (tx) => { r = fn(tx); return true; }); return r; }, print() {}, select() {}, rerender() {}, barLabel: String, shapeCode: String, numIn: nil, textIn: nil, selectIn: nil, field: (l, x) => [x], deleteSelection() {}, ...more }), ui = app({ cutWall: (id) => cut.push(id), phase: () => 3 });
  const W = { a: [0, 0], b: [5000, 0], z0: 0, z1: 3000, t: 250 }, Sl = { x: 2500, y: 2000, L: 5000, B: 4000, z: 3000, t: 200 };
  eq([ui.make('wall', W), ui.make('slab', Sl)], [{ ...W, kind: 'wall', phase: 3 }, { ...Sl, kind: 'slab', phase: 3 }], 'only its shape and the phase: the usual bars are the model\'s'); eq(app({}).make('wall', W).phase, 1, 'phase 1 when none is said');
  // what the form gives
  go(m, (tx) => tx.setLevels([{ name: 'L1', z: 0 }, { name: 'L2', z: 3500 }])); go(m, (tx) => tx.setGrids({ x: [{ label: '1', at: 0 }, { label: '2', at: 5000 }], y: [{ label: 'A', at: 0 }, { label: 'B', at: 4000 }] })); const form = { x1: '1', y1: 'A', x2: '2', y2: 'B', lv: m.state.levels[0].name, lv2: m.state.levels[1]?.name }, was = document.getElementById; document.getElementById = (id) => (form[id.slice(10)] === undefined ? null : { value: form[id.slice(10)] });
  const rec = (id) => { const { id: _, ...e } = m.state.rc.elements.find((x) => x.id === id); return e; }, z = m.state.levels.map((l) => l.z);
  const byForm = (kind) => { ui.startAdd(kind); const n = m.state.rc.elements.length; has(ui.panel(), 'rcAddGo')[0].fire('click'); eq(m.state.rc.elements.length, n + 1, kind + ' added'); return rec(m.state.rc.elements.at(-1).id); }, byClick = (kind, g) => rec(go(m, (tx) => tx.addRc(ui.make(kind, g))));
  for (const code of ['aci', 'ec2']) { go(m, (tx) => tx.setRcSettings({ code, inner: 'rule' })); eq(byForm('wall'), byClick('wall', { a: [0, 0], b: [5000, 4000], z0: z[0], z1: z[1], t: 250 }), code + ': a wall'); eq(byForm('slab'), byClick('slab', { ...Sl, z: z[0] }), code + ': a slab'); eq(byForm('column'), byClick('column', { x: 0, y: 0, z0: z[0], z1: z[1], w: 400, d: 400 }), code + ': a column'); const b = byForm('beam'); eq([b.bot.bar, b.phase], [code === 'ec2' ? 'H20' : '#7', 3], code + ': a beam'); eq(m.state.rc.elements.at(-3).ties.inner, { k: 'rule' }, 'and the ties between the corners of a column'); }
  document.getElementById = was;
  const wall = m.state.rc.elements.find((x) => x.kind === 'wall'), slab = m.state.rc.elements.find((x) => x.kind === 'slab'); has(ui.props(wall), 'rcCut')[0].fire('click'); eq(cut, [wall.id], 'the button says which wall'); eq([has(ui.props(slab), 'rcCut').length, has(app({}).props(wall), 'rcCut').length], [0, 0], 'none for a slab, none where the tool is missing');
}
{ // 4. a name that is too long is refused and said, never cut
  const m = concrete(), long = 'ASTM A706 Grade 60 weldable, heat by heat, as in order 114'; const why = said(() => go(m, (tx) => tx.setRcSettings({ grade: long }))); ok(/40 characters/.test(why), 'refused, and why', why); ok(!m.state.rc?.settings?.grade, 'nothing is kept of it');
  go(m, (tx) => tx.setRcSettings({ grade: 'x'.repeat(39) + '\u{1f529}' })); eq([...m.state.rc.settings.grade.name].length, 40, 'forty characters are forty, whatever they are'); eq(open(m.toJSON()).state.rc.settings, m.state.rc.settings, 'and read back whole');
  for (const [name, g] of Object.entries({ long: { name: long, fy: 420 }, half: { name: 'A\ud83d', fy: 420 }, 'no fy': { name: 'A' }, text: 'A706', number: 5, empty: { name: ' ', fy: 420 } })) { const j = JSON.parse(m.toJSON()); j.rc.settings.grade = g; const o = open(j); ok(!('grade' in o.state.rc.settings) && o.said.some((w) => /Name of the steel/.test(w)), name + ': left out of a file, and said', o.said); }
  const row = (x = {}) => ({ m: '401', k: 'A1'.repeat(8), b: '#4', s: 'L', d: { A: 1000, B: 200 }, L: 1150.5, n: 12, ...x }); ok(/300/.test(said(() => go(m, (tx) => Bl.addBarList(tx, { at: '2026-12-24', note: 'n'.repeat(301), rows: [row()] })))), 'nor is the note of a list cut'); const two = 'A'.repeat(40) + ', fy 550'; eq(Bl.cleanBarList({ no: 1, at: '2026-12-24', rows: [row({ g: two })] }).rec.rows[0].g, two, 'two steels of one mark are both in a list');
}
{ // 5. a name belongs to the fy it was given for
  const m = concrete(); go(m, (tx) => tx.setRcSettings({ grade: 'ASTM A706 Gr 60' })); eq(m.state.rc.settings.grade, { name: 'ASTM A706 Gr 60', fy: 420 }, 'kept with its fy');
  const grades = (s) => [...new Set(Rd.rcBuild(s).schedule.rows.map((r) => r.grade))]; eq(grades(m.state), ['ASTM A706 Gr 60'], 'the rows have it'); const base = copy(m);
  go(m, (tx) => tx.setRcSettings({ fy: 550 })); eq(grades(m.state), ['fy 550'], 'another fy: not the name of the old one'); go(m, (tx) => tx.setRcSettings({ fy: 420 })); eq(grades(m.state), ['ASTM A706 Gr 60'], 'and back');
  go(m, (tx) => tx.setRcSettings({ fy: 550, grade: 'ASTM A615 Gr 80' })); eq(m.state.rc.settings.grade, { name: 'ASTM A615 Gr 80', fy: 550 }, 'both at once'); eq(Sc.steelName(m.state.rc.settings, 420), 'fy 420', 'a footing of another fy says its own');
  const none = concrete(), a = copy(none), b = copy(none); go(a, (tx) => tx.setRcSettings({ grade: 'ASTM A706 Gr 60' })); go(b, (tx) => tx.setRcSettings({ fy: 550 }));
  const r = Me.merge3(structuredClone(none.state), structuredClone(a.state), structuredClone(b.state)); eq([r.asks.length, grades(r.state)], [0, ['fy 550']], 'two people, merged: no row has a name that is not its own');
  const p = Jo.joinPlan(none.state, a.state, b.state), t = copy(b); Lv.putSteps(t.state, p.groups.flatMap((g) => g.ops)); eq([p.clashes.length, t.state.rc.settings.grade.fy, grades(t.state)], [0, 420, ['fy 550']], 'and joined on the server');
  void base;
}
{ // 6 and 7. every change in words, in the three languages
  const m = concrete(), c = m.state.rc.elements[0].id; go(m, (tx) => tx.updateRc(c, { long: { nw: 5, nd: 5 }, ties: { inner: { k: 'list', w: [1, 3], d: [2] } } })); const a = copy(m), old = look(a);
  go(m, (tx) => { tx.setRcSettings({ grade: 'ASTM A706 Gr 60', barStock: { '*': [6000, 12000] }, barCut: { kerf: 5, extra: 10, keep: 800 }, hookR: 'auto', fc: 35, coating: 'epoxy', lambda: 0.75, lapClass: 'A' }); tx.setSheetSetup({ planConcrete: true, sheetGen: 3 }); tx.updateRc(c, { ties: { inner: { k: 'list', w: [1], d: [] } } }); });
  const now = look(m), R = Di.compareModels(old, now), row = (id) => R.rows.find((r) => r.id === id || r.was === id);
  for (const l of ['en', 'es-MX', 'es-ES']) {
    I.init({ strings: { ...strings('en'), ...strings(l) } }); document.documentElement.lang = l; const W = Wo.mountWords(R, old, now), S = W.changes(row('rc')), P = W.changes(row('sheetSetup')), T = W.changes(R.rows.find((r) => r.list === 'rc'));
    eq([S.length, P.length, T.length], [8, 2, 2], l + ': one line for each'); ok([...S, ...P, ...T].every((x) => x.includes('→') && !/[{}]|\b(true|false|null|undefined|epoxy|barStock|barCut|hookR|lapClass|planConcrete|sheetGen|inner)\b/.test(x)), l + ': in words', [...S, ...P, ...T]);
    eq(new Set(T.map((x) => x.split(':')[0])).size, 2, l + ': which face is which'); ok(S.some((x) => x.includes('ASTM A706 Gr 60 (fy 420)')), l + ': the name with its fy');
    for (const [f, list] of [['planConcrete', 'sheetSetup'], ['sheetGen', 'sheetSetup'], ['innerDropped', 'rc/elements']]) ok(Cw.FIELD(f, list) && Cw.FIELD(f, list) !== f, l + ' ' + f + ': the server has a word', Cw.FIELD(f, list)); eq(new Set([null, 2, 3].map((v) => Cw.plainly(v, 'sheetGen'))).size, 3, l + ': and for each way'); ok(!/^\d$/.test(Cw.plainly(2, 'sheetGen')), l + ': no bare number');
  }
  I.init({ strings: strings('en') }); document.documentElement.lang = 'en';
  // only the loose bars, or another setting of the sheets: said as such
  const q = copy(a); q.state.sheetSetup = { v: 1, paper: 'a2' }; const Q = Di.compareModels(old, look(q)); eq(Wo.mountWords(Q, old, look(q)).changes(Q.rows.find((r) => r.id === 'sheetSetup')), ['Changed'], 'another setting of the sheets, as before');
}
{ // 8. the lists sent: the same order for everybody, however they came together
  const send = (m, mark, at) => go(m, (tx) => Bl.addBarList(tx, { at, rows: [{ m: mark, k: 'A1'.repeat(8), b: '#4', s: 'L', d: { A: 1000, B: 200 }, L: 1150.5, n: 12 }] })), marks = (s) => s.barLists.map((l) => l.rows[0].m).join('');
  const base = concrete(); send(base, 'A', '2026-12-20'); const theirs = copy(base), mine = copy(base); send(theirs, 'X', '2026-12-23'); send(mine, 'Y', '2026-12-24');
  mine.state.barLists[1].id = 'bl-77';   // the server gives what comes in a number of its own (cmp-renumber.js)
  const p = Jo.joinPlan(base.state, mine.state, theirs.state), joined = copy(theirs); Lv.putSteps(joined.state, p.groups.flatMap((g) => g.ops)); eq(p.clashes.length, 0, 'nothing to ask'); eq(marks(joined.state), 'AXY', 'joined'); const mr = Me.merge3(structuredClone(base.state), structuredClone(mine.state), structuredClone(theirs.state)); eq(marks(mr.state), 'AXY', 'merged, one way'); eq(marks(Me.merge3(structuredClone(base.state), structuredClone(theirs.state), structuredClone(mine.state)).state), 'AXY', 'and the other');
  const j = JSON.parse(joined.toJSON()); j.barLists.reverse(); eq(marks(open(j).state), 'AXY', 'and read from a file that has them another way'); go(joined, (tx) => Bl.dropBarList(tx, 'bl-77')); eq(marks(joined.state), 'AX', 'the last one sent is the one that can be taken back');
}
{ // 9. the bars of a column with no tie: a number, never the name of one
  const text = (nw, w = 600) => { const m = new Md.Model(Md.emptyState('C')); go(m, (tx) => tx.addRc(COL(0, { w, d: w, long: { nw, nd: nw } }))); const it = Rd.rcBuild(m.state).items[0]; return it.checks.filter((c) => c.id === 'crossties').map(Rd.checkText).join(); };
  for (const l of ['en', 'es-MX', 'es-ES']) { I.init({ strings: { ...strings('en'), ...strings(l) } }); for (let n = 2; n <= 8; n++) ok(!/[{}]|null|Infinity/.test(text(n)), l + ', ' + n + ' bars on a face', text(n)); ok(/\b3\b/.test(text(5)) && /\b2\b/.test(text(4, 400)), l + ': how many stand between the corners', text(5)); ok(/150/.test(text(3)), l + ': one bar: its distance', text(3)); eq([text(2), text(3, 350)], ['', ''], l + ': and none to say'); }
}
console.log('detailcraft bar2 use: ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
