#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-audit2-ui.mjs — what a panel keeps when another file is opened, the limits of a file, live sessions (what the host lets in,
 * the pictures, undo in a class room), lists in the drawings' units, and small things of the window. A stand-in page, invented models only.
 *   node bin/test-detailcraft-audit2-ui.mjs [--build dev]
 */
import path from 'node:path';
import fs from 'node:fs';
import { register } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const bi = process.argv.indexOf('--build');
const APP = path.join(ROOT, 'public_html/assets/apps/detailcraft', bi >= 0 ? process.argv[bi + 1] : 'dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL ' + m); } };
const part = async (name, fn) => { try { await fn(); } catch (e) { ok(false, name + ': ' + String(e.stack).slice(0, 400)); } };

// ---- a page small enough for the panels: elements, their events and textContent ----
class Node {
  constructor(tag) { this.tagName = String(tag).toUpperCase(); this.children = []; this.dataset = {}; this.style = {}; this.attrs = {}; this.on = {}; this.own = ''; this.classList = { add() {}, remove() {}, toggle() {}, contains: () => false }; }
  addEventListener(k, f) { (this.on[k] ||= []).push(f); }
  removeEventListener() {}
  dispatchEvent(e) { for (const f of this.on[e.type] || []) f(e); return true; }
  click() { this.dispatchEvent({ type: 'click', target: this, preventDefault() {}, stopPropagation() {} }); }
  setAttribute(k, v) { this.attrs[k] = String(v); if (k === 'value') this.value = String(v); if (k.startsWith('data-')) this.dataset[k.slice(5).replace(/-(.)/g, (_, c) => c.toUpperCase())] = String(v); }
  removeAttribute(k) { delete this.attrs[k]; }
  append(...c) { for (const x of c) if (x instanceof Node) this.children.push(x); else this.own += String(x); }
  prepend(...c) { this.children.unshift(...c.filter((x) => x instanceof Node)); }
  replaceChildren(...c) { this.children = []; this.own = ''; this.append(...c); }
  get textContent() { return this.own + this.children.map((c) => c.textContent).join(' '); }
  set textContent(v) { this.children = []; this.own = String(v); }
  *walk() { for (const c of this.children) { yield c; yield* c.walk(); } }
  querySelectorAll(s) { const tags = s.split(',').map((x) => x.trim().toUpperCase()); return [...this.walk()].filter((n) => tags.includes(n.tagName)); }
  querySelector(s) { return this.querySelectorAll(s)[0] || null; }
  focus() {}
}
globalThis.document = { createElement: (t) => new Node(t), createElementNS: (_, t) => new Node(t), addEventListener() {}, querySelector: () => null, querySelectorAll: () => [], body: new Node('body'), documentElement: new Node('html') };
globalThis.Node = Node; globalThis.HTMLElement = Node;
globalThis.window = { addEventListener() {}, dispatchEvent() {}, confirm: () => true, localStorage: { getItem: () => null, setItem() {} } };
const all = (nodes) => [nodes].flat(9).filter((n) => n instanceof Node).flatMap((n) => [n, ...n.walk()]);
const find = (nodes, key) => all(nodes).find((n) => key in n.dataset);

const VENDOR = pathToFileURL(path.join(ROOT, 'public_html/assets/vendor')).href;   // the class room's sealing, as the page's import map has it
register('data:text/javascript,' + encodeURIComponent(`export async function resolve(s, c, n) { if (s === 'three') return { url: '${VENDOR}/three/current/three.module.js', format: 'module', shortCircuit: true }; const m = /^@noble\\/(\\w+)\\/(.*)$/.exec(s); return m ? { url: '${VENDOR}/noble-' + m[1] + '/2.4.0/' + m[2], format: 'module', shortCircuit: true } : n(s, c); }`));

(await load('i18n.js')).init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const { Model, starterState } = await load('model.js'), { build } = await load('build.js'), { markParts } = await load('marks.js');
const { createLive } = await load('live.js'), { LiveClient, unpack } = await load('live-client.js');
const FTIN = { units: 'ftin' };
const beam = (y = 0, o = {}) => ({ type: 'beam', profile: 'W12x26', start: [0, y, 3000], end: [3000, y, 3000], ...o });
const model = (n = 0, name = 'M') => { const m = new Model(starterState(name)); if (n) m.change('beams', (tx) => { for (let i = 0; i < n; i++) tx.addMember(beam(i * 1000)); }); return m; };
const frameModel = () => { const m = new Model(starterState('F')); m.change('f', (tx) => { tx.addMember({ type: 'column', profile: 'W12x50', start: [0, 0, 0], end: [0, 0, 4000] }); tx.addMember({ type: 'beam', profile: 'W16x26', start: [0, 0, 3000], end: [6000, 0, 3000] }); }); return m; };

// ---- another file ----
await part('analysis', async () => {
  const { mountAnalysis } = await load('analysis-ui.js');
  let m = frameModel(), told = null;
  const a = mountAnalysis({ getModel: () => m, getBuilt: () => build(m.state), getView: () => null, edit: (l, f) => m.change(l, f), selected: () => [], select() {}, print() {}, rerender() {}, download: async () => true, safeName: () => 'x', setProblems: (l) => { told = l; }, setBreakProblems() {}, label: (i) => i });
  await a.run();
  ok(a.result, 'the frame is analyzed');
  m = frameModel(); a.fileOpened?.();
  ok(!a.result && Array.isArray(told ?? []) && !(told || []).length, 'and keeps nothing of the last one');
});
await part('autopilot', async () => {
  const { mountAutopilot } = await load('autopilot-ui.js');
  let m = frameModel(), picked = [{ kind: 'member', id: m.state.members[1].id }];
  const again = new Model(); again.load(m.toJSON());   // the same ids, another model
  const P = mountAutopilot({ getModel: () => m, edit: (l, f) => m.change(l, f), print() {}, selected: () => picked, rerender() {}, setProblems() {}, label: (i) => i });
  const box = () => all(P.panel()).find((n) => n.tagName === 'INPUT' && n.attrs.type !== 'checkbox' && n.type !== 'checkbox');
  const load0 = box().value; box().value = '45'; { const b = box(); b.value = '45'; b.dispatchEvent({ type: 'change', target: b }); }
  ok(box().value === '45', 'a load typed in the Autopilot stays: ' + box().value);
  m = again; picked = [];
  ok(box().value === load0, 'not in another file: ' + box().value);
});

// ---- what a file may hold ----
await part('limits', () => {
  const j = JSON.parse(model(1).toJSON());
  j.levels = Array.from({ length: 230 }, (_, i) => ({ name: 'L' + i, z: i * 100 }));
  j.members[0].holes = Array.from({ length: 2005 }, (_, i) => ({ id: 'h' + (i + 100), face: 'web', x: 100 + i, y: 0, d: 10 }));
  const r = new Model().load(JSON.stringify(j));
  ok(r.cut === true && /35 things more/.test(r.warnings[0]), 'levels and holes past the limits are told too: ' + r.warnings[0]);
});
await part('phases', () => {
  const m = model(1); let n = 0;
  m.change('p', (tx) => { const id = m.state.members[0].id; tx.addPhase?.({ n: 7, name: 'Seven' }); tx.addBolt({ d: 20, grade: 'A325', kind: 'BOLT', from: [500, 0, 3000], to: [500, 0, 3060], head: [500, 0, 3000], axis: [0, 0, 1], length: 60, grip: 40, parts: [id], phase: 7 }); });
  n = m.state.bolts?.[0]?.phase;
  let said = ''; try { m.change('d', (tx) => tx.removePhase(7)); } catch (e) { said = e.message; }
  ok(n === 7 && said, 'a phase that loose bolts are in is not deleted: ' + n + ' ' + said);
  const j = JSON.parse(m.toJSON()); j.phases = j.phases.filter((p) => p.n !== 7); const r = new Model(); r.load(JSON.stringify(j));
  ok(r.state.phases.some((p) => p.n === 7), 'and it is listed when only they are in it');
});
await part('templates', async () => {
  const { MAX_TEMPLATES } = await load('conn-templates.js'), { ENDPLATE_DEFAULTS } = await load('connections.js'), { mountConnTemplates } = await load('conn-templates-ui.js'), { el } = await load('ui-util.js');
  const m = model(), T = (name) => ({ type: 'endplate', name, params: { ...ENDPLATE_DEFAULTS } }), said = [];
  m.change('t', (tx) => { for (let i = 0; i < MAX_TEMPLATES; i++) tx.addTemplate(T('a' + i)); });
  const ctx = { ST: { model: m, marks: { partMark: new Map() } }, print: (x) => said.push(x), edit: (l, f) => { try { return m.change(l, f); } catch (e) { said.push('no: ' + e.message); return null; } }, field: (x, i) => [i], textIn: () => el('input', { value: 'one more' }), selectIn: () => el('select', { value: 'project' }), renderProps() {}, label: (k) => k, r1: (x) => x, download() {}, fileHost: {} };
  const box = mountConnTemplates(ctx).templateBlock([{ id: 'j1', type: 'endplate', params: { ...ENDPLATE_DEFAULTS } }]);
  const name = all(box).find((n) => n.tagName === 'INPUT'); if (name) name.value = 'one more';
  for (const s of all(box).filter((n) => n.tagName === 'SELECT')) s.value = 'project';
  find(box, 'tplSave').click();
  ok(said.length === 1 && said[0].includes(String(MAX_TEMPLATES)), 'a full list says so, and not that it was saved: ' + said.join(' | '));
  // a used name: asked first
  const q = model(), told = [], asked = []; let answer = 'cancel';
  q.change('t', (tx) => tx.addTemplate({ ...T('Std'), params: { ...T('Std').params, rows: 5 } }));
  const with3 = { ...ctx, ST: { model: q }, print: (x) => told.push(x), edit: (l, f) => { q.change(l, f); return true; }, ask: async (o) => { asked.push(o); return answer; } }, rows = () => q.state.connTemplates.map((x) => x.name + x.params.rows).join();
  const press = async (name, params) => { const b = mountConnTemplates(with3).templateBlock([{ id: 'j1', type: 'endplate', params: { ...ENDPLATE_DEFAULTS, ...params } }]), i = all(b).find((n) => 'tplName' in n.dataset); i.value = name; i.dispatchEvent({ type: 'input', target: i }); find(b, 'tplSave').click(); await new Promise((r) => setTimeout(r, 0)); };
  await press('STD', { rows: 3 }); ok(asked.length === 1 && rows() === 'Std5' && /Std/.test(asked[0].text) && /Std/.test(told.at(-1)), 'a used name: asked, and cancel keeps the old one (' + rows() + ' ' + told.join(' | ') + ')');
  answer = 'yes'; await press('Std', { rows: 3 }); ok(asked.length === 2 && rows() === 'Std3', 'yes replaces it (' + rows() + ')');
  await press('Std', { rows: 3 }); ok(asked.length === 2 && rows() === 'Std3', 'the same settings again: no question');
  await press('Other', { rows: 4 }); ok(asked.length === 2 && rows() === 'Std3,Other4', 'a new name: no question (' + rows() + ')');
  const { templateFileText } = await load('conn-templates.js'), text = templateFileText([T('Std'), T('New')].map((x) => ({ ...x, params: { ...x.params, rows: 6 } })));
  with3.fileHost = { openFile: async () => [{ text: async () => text }] };
  const fromFile = async () => { find(mountConnTemplates(with3).templateBlock([{ id: 'j1', type: 'endplate', params: { ...ENDPLATE_DEFAULTS } }]), 'tplFileLoad').click(); await new Promise((r) => setTimeout(r, 5)); };
  answer = 'cancel'; await fromFile(); ok(asked.length === 3 && rows() === 'Std3,Other4', 'a file with a used name: asked once, cancel loads nothing (' + rows() + ')');
  answer = 'keep'; await fromFile(); ok(rows() === 'Std3,Other4,New6', 'keep: only the new one comes in (' + rows() + ')');
  answer = 'yes'; await fromFile(); ok(rows().split(',').sort().join() === 'New6,Other4,Std6', 'yes: the file has the last word (' + rows() + ')');
});
await part('connect all', async () => {   // the tab: the count, and what waits for the person before the proposals
  const { mountAutopilot } = await load('autopilot-ui.js'), m = new Model(starterState('A'));
  m.change('a', (tx) => { tx.addMember({ type: 'column', profile: 'W10x49', start: [0, 0, 0], end: [0, 0, 4000] }); tx.addMember({ type: 'beam', profile: 'HSS8x4x1/4', start: [0, 0, 3500], end: [6000, 0, 3500] }); });
  const a = mountAutopilot({ getModel: () => m, edit: (l, f) => m.change(l, f), print() {}, selected: () => [], rerender() {}, label: (id) => id }), nodes = a.panel(), lines = find(nodes, 'autoTable').children[1].children.map((r) => r.textContent);
  ok(/connection: 1\. Free ends: 1\./.test(find(nodes, 'autoCount').textContent) && !find(nodes, 'autoNone'), 'counted: ' + find(nodes, 'autoCount').textContent);
  ok(lines.length === 3 && /m2/.test(lines[0]) && /HSS8x4x1\/4/.test(lines[0]) && /Base plate/.test(lines[1]) && /Free end/.test(lines[2]) && !lines.some((x) => /auto\./.test(x)), 'the rows: ' + lines.join(' | '));
  ok(a.problems().length === 1, 'a free end is no problem');
});
await part('cranes', async () => {
  const { cleanSetup, freeCraneId } = await load('erection.js');
  const ids = cleanSetup({ cranes: [{ id: 'c1' }, { id: 'c2' }, { id: 'c2' }] }).cranes.map((c) => c.id);
  ok(new Set(ids).size === 3 && ids[0] === 'c1' && ids[1] === 'c2', 'each crane has an id of its own: ' + ids);
  ok(freeCraneId([{ id: 'c2' }]) !== 'c2', 'also one added after another was deleted');
});

// ---- live sessions ----
const wire = (L) => { const sent = [], c = { c: 1, adapter: L, undoStack: [], redoStack: [], pending: [], on() {}, localChange: (s) => sent.push(s), undo: () => false, redo: () => false, canUndo: () => false, canRedo: () => false }; L.bind(c); L.onLocalChange((s) => sent.push(s)); return { sent, c }; };
await part('host', () => {
  const m = frameModel(), L = createLive(() => m), id = m.state.members[0].id; wire(L);
  const was = JSON.stringify(m.state);
  for (const [n, op] of [['no end point', { o: 'put', path: ['members', '#' + id, 'end'], v: null }], ['a text for a number', { o: 'put', path: ['members', '#' + id, 'end'], v: ['a', 0, 0] }], ['a list that is none', { o: 'put', path: ['members'], v: 5 }], ['a name of the language', { o: 'put', path: ['__proto__', 'spoiled'], v: 'yes' }]]) {
    let r; try { r = L.validate([op]); } catch (e) { r = 'threw ' + e.message; }
    ok(r === 'invalid', 'the host refuses ' + n + ': ' + r);
  }
  L.apply([{ o: 'put', path: ['__proto__', 'spoiled'], v: 'yes' }], 'remote');
  ok(!('spoiled' in {}) && JSON.stringify(m.state) === was, 'nothing outside the model is written'); delete Object.prototype.spoiled;
});
await part('honest edits', () => {
  const m = frameModel(), L = createLive(() => m), { sent } = wire(L), h = frameModel(), H = createLive(() => h); H.load(L.snapshot()); wire(H);
  const [c, b] = m.state.members.map((x) => x.id); let j;
  const edits = [(tx) => tx.addMember(beam(4000)), (tx) => tx.updateMember(b, { end: [6100.123456, 0, 3000], name: 'B one' }), (tx) => { j = tx.addConnection({ type: 'endplate', beam: b, end: 'start', column: c, params: {} }); }, (tx) => tx.updateConnection(j, { thickness: 16 }),
    (tx) => tx.addHole(b, { face: 'web', x: 900, y: 10.5, d: 22 }), (tx) => tx.addCut(b, { kind: 'cope', end: 'end', side: 'top', length: 100, depth: 40, r: 13 }), (tx) => tx.addProfile({ name: 'BUILT1', kind: 'I', d: 300, bf: 200, tf: 12, tw: 8, r: 0 }), (tx) => tx.addFooting({ column: c }), (tx) => tx.addStair({ gen: 1, x: 0, y: 9000, z: 0, rise: 3000, stringer: 'PL12x250', endCuts: 'floor' }),
    (tx) => { tx.s.erection = { cranes: [{ id: 'c1', name: '', at: [0, -8000], chart: [] }] }; }, (tx) => tx.removeMembers([c])];
  edits.forEach((f, i) => {
    const n = sent.length; try { m.change('e' + i, f); } catch (e) { ok(false, 'edit ' + i + ' itself: ' + e.message); return; }
    for (const s of sent.slice(n)) { const r = H.validate(s.ops); ok(!r, 'an ordinary edit is let in: ' + i + ' ' + r); H.apply(s.ops, 'remote'); }
    ok(L.hash() === H.hash(), 'and both hold the same after edit ' + i);
  });
});
const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
await part('pictures', () => {
  const place = (m) => m.change('pic', (tx) => { (tx.s.pictures ||= []).push({ id: 'i900', name: 'plan', hash: m.pictureSrcs.put(PNG), x: 0, y: 0, z: 0, px: [1, 1], mmPerPx: 10, opacity: 0.5 }); });
  const saved = (m) => { const r = new Model(); r.load(m.toJSON()); return (r.state.pictures || []).length; };
  const a = model(); place(a); const A = createLive(() => a), b = model(), B = createLive(() => b); B.load(A.snapshot());
  ok(saved(b) === 1, 'who joins can save the reference pictures too');
  const c = model(), C = createLive(() => c), { sent } = wire(C), d = model(), D = createLive(() => d); D.load(C.snapshot()); place(c);
  for (const s of sent) { ok(!D.validate(s.ops), 'a picture placed during the session is let in'); D.apply(s.ops, 'remote'); }
  ok(saved(d) === 1, 'and arrives with its image');
  ok(!('texts' in unpack(A.snapshot({ lean: true }))) && 'texts' in unpack(A.snapshot()), 'a small copy goes without');
});
await part('class room', async () => {
  const lc = await load('live-classroom.js'), m = model(), L = createLive(() => m);
  const c = new LiveClient({ transport: { open() {}, send() {}, close() {} }, adapter: L, name: 'a', role: 'host' }); c.c = 1; c.role = 'host'; L.bind(c);
  const room = lc.attachClassroom(c, { el: null }, { ui: false, timers: { set: () => 0, clear() {} } }), r = await room.api.start();
  ok(r?.ok && room.api.mode === 'host', 'a class room starts');
  m.change('beam', (tx) => tx.addMember(beam()));
  ok(m.canUndo && m.undo() === 'beam' && !m.state.members.length, 'the teacher can undo in the file of their own');
  ok(m.canRedo && m.redo() === 'beam' && m.state.members.length === 1, 'and redo');
  ok(!c.pending.length, 'and shares none of it');
});
await part('own steps', () => {
  const m = model(1), L = createLive(() => m), copy = model(), T = createLive(() => copy); T.load(L.snapshot());
  const { sent, c } = wire(L); c.adapter = { ownSteps: true };
  m.change('one', (tx) => tx.addMember(beam(5000))); m.undo(); m.redo(); m.undo();
  for (const s of sent) T.apply(s.ops, 'remote');
  ok(sent.length === 4 && T.hash() === L.hash() && copy.state.members.length === 1, 'a student\'s undo reaches the copy the teacher looks at');
});

// ---- the drawings' units ----
await part('units', async () => {
  const R = await load('report.js'), W = await load('weld-list.js'), { bomTables } = await load('marks.js'), S = await load('schedule.js').catch(() => null);
  const m = frameModel(); m.change('j', (tx) => tx.addConnection({ type: 'endplate', beam: m.state.members[1].id, end: 'start', column: m.state.members[0].id, params: {} }));
  const b = build(m.state), k = markParts(b, {}), rep = R.phaseReport(m.state, b, k, S?.schedule?.(m.state, b) || { rows: [], bars: [], total: 0 });
  const mm = R.reportCsv(rep, { units: 'mm' }), ft = R.reportCsv(rep, FTIN);
  ok(/mm/.test(mm) && !/\bft\b|lb/.test(mm) && mm === R.reportCsv(rep), 'the weight report in millimeters stays as it was');
  ok(/lb/.test(ft) && !/\bmm\b|\bkg\b|m²/.test(ft), 'in feet and inches: pounds, square feet: ' + ft.slice(0, 200));
  const rows = W.weldRows(m.state, b, k), wf = W.weldCsv(rows, FTIN);
  ok(rows.length && !/\bmm\b/.test(wf) && /["']/.test(wf), 'the weld list too: ' + wf.slice(0, 160));
  ok(W.weldCsv(rows, { units: 'mm' }) === W.weldCsv(rows) && /mm/.test(W.weldCsv(rows)), 'which stays in millimeters otherwise');
  ok(bomTables(k, b.bolts).parts.some((r) => r[1] === 'Column'), 'the parts list names the kinds of part: ' + bomTables(k, b.bolts).parts.map((r) => r[1]));
});

// ---- the window ----
await part('locked member', async () => {
  const { mountMemberProps } = await load('member-props-ui.js'), { el } = await load('ui-util.js');
  const m = model(1), b = build(m.state), id = m.state.members[0].id, said = [];
  m.change('l', (tx) => tx.setLocked([id], true));
  const input = () => el('input', {}), ST = { model: m, built: b, marks: markParts(b, {}), settings: {} };
  const known = { ST, print: (x) => said.push(x), edit: (l, f) => m.change(l, f), field: (x, i) => [i], numIn: input, textIn: input, selectIn: () => el('select', {}), phaseField: () => [], profileOptions: () => [], materialOptions: () => [], positionOptions: [], ROW_START: [], xfBlock: () => [], r1: (x) => x, mm: String, commitBoxes: () => true };
  const P = mountMemberProps(new Proxy(known, { get: (o, k) => (k in o ? o[k] : k === 'plateUi' ? new Proxy({}, { get: () => () => [] }) : () => null) }));
  const btns = () => all((P.memberProps || Object.values(P)[0])(m.member(id))).filter((n) => n.tagName === 'BUTTON');
  const shop = btns().find((n) => /shop drawing/i.test(n.textContent)), del = btns().find((n) => /delete/i.test(n.textContent));
  ok(shop && !shop.disabled && del?.disabled, 'a locked member: its shop drawing opens, it is not deleted');
  m.change('u', (tx) => tx.setLocked([id], false)); m.change('h', (tx) => { tx.addHole(id, { face: 'web', x: 900, y: 0, d: 22 }); });
  btns(); const x = btns().find((n) => n.attrs['aria-label'] === 'Remove hole' || /remove.*hole/i.test(n.attrs['aria-label'] || ''));
  x?.click(); ok(!m.member(id).holes.length && said.length === 1, 'deleting a hole is told: ' + said);
});
await part('3D view', async () => {   // view3d.js needs three and a canvas: its two small rules, run from the same code
  const src = fs.readFileSync(path.join(APP, 'view3d.js'), 'utf8');
  const { hardware } = await import(pathToFileURL(path.join(APP, 'bolt-size.js')).href), nums = new Function('hardware', (/const BOLT_NUMS = .*\n/.exec(src)?.[0] || '') + /function boltNumbers\(bolts\) \{[\s\S]*?\n\}/.exec(src)[0] + ' return boltNumbers;')(hardware);
  const bolt = { head: [0, 0, 0], axis: [0, 0, 1], d: 20, length: 90, grip: 30 };
  ok(String([...nums([bolt])]) !== String([...nums([{ ...bolt, grip: 45 }])]), 'a nut that moved along its bolt is drawn again');
  const sync = new Function('return function ' + /syncLevelLabels\(\) \{[\s\S]*?\n  \}/.exec(src)[0])();
  const labels = [0, 3000, 6000].map((z) => ({ isSprite: true, userData: { levelZ: z }, visible: true })), root = { traverse: (f) => labels.forEach(f) };
  sync.call({ mode: 'plan', modeOpts: { level: { z: 3000 } }, root });
  ok(labels.map((l) => +l.visible).join() === '0,1,0', 'a plan shows the label of its own level only');
  sync.call({ mode: '3d', modeOpts: {}, root }); ok(labels.every((l) => l.visible), 'the 3D view all of them');
});

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
