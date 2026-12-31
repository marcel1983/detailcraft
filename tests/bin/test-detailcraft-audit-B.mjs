#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-audit-B.mjs — editing, saving and the panels: weld preparations that follow their edge, number boxes that refuse,
 * messages that only say "saved" when it was, the copy of recovered work. The panels run on a very small stand-in for the page (Node below).
 *   node bin/test-detailcraft-audit-B.mjs [--build dev]
 */
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const bi = process.argv.indexOf('--build');
const APP = path.join(ROOT, 'public_html/assets/apps/detailcraft', bi >= 0 ? process.argv[bi + 1] : 'dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);

// ---- a very small page: elements, listeners, attributes and the few selectors the panels use ----
class Node extends EventTarget {
  constructor(tag) { super(); this.tagName = tag.toUpperCase(); this.children = []; this.attrs = {}; this.dataset = {}; this.style = {}; this.parentElement = null; this.className = ''; this.hidden = false; this.disabled = false; this.checked = false; this.open = false; this.text = ''; this._value = null; }
  setAttribute(k, v) { this.attrs[k] = String(v); if (k.startsWith('data-')) this.dataset[k.slice(5).replace(/-(\w)/g, (_, c) => c.toUpperCase())] = String(v); }
  getAttribute(k) { return this.attrs[k] ?? null; }
  removeAttribute(k) { delete this.attrs[k]; }
  hasAttribute(k) { return k in this.attrs; }
  get value() { return this._value ?? (this.tagName === 'SELECT' ? (this.children.find((c) => c.selected) || this.children[0])?.value : this.attrs.value) ?? ''; }
  set value(v) { this._value = String(v); }
  get id() { return this.attrs.id || ''; }
  set id(v) { this.attrs.id = v; }
  get textContent() { return this.text + this.children.map((c) => c.textContent).join(''); }
  set textContent(v) { this.children = []; this.text = String(v); }
  append(...list) { for (const c of list) { const n = c instanceof Node ? c : Object.assign(new Node('#text'), { text: String(c) }); n.remove(); n.parentElement = this; this.children.push(n); } }
  appendChild(c) { this.append(c); return c; }
  prepend(c) { this.append(c); this.children.unshift(this.children.pop()); }
  replaceChildren(...list) { this.children = []; this.text = ''; this.append(...list); }
  remove() { if (this.parentElement) this.parentElement.children = this.parentElement.children.filter((x) => x !== this); this.parentElement = null; }
  focus() { document.activeElement = this; }
  click() { this.dispatchEvent(new Event('click')); }
  matches(sel) {
    return sel.split(',').some((s) => {
      const m = /^([a-z0-9]*)((?:\[[^\]]+\])*)$/i.exec(s.trim());
      if (!m || (m[1] && m[1].toUpperCase() !== this.tagName)) return false;
      return [...m[2].matchAll(/\[([\w-]+)(?:="([^"]*)")?\]/g)].every(([, k, v]) => { const got = this.attrs[k] ?? (k.startsWith('data-') ? this.dataset[k.slice(5).replace(/-(\w)/g, (_, c) => c.toUpperCase())] : undefined); return got !== undefined && (v === undefined || got === v); });
    });
  }
  closest(sel) { for (let n = this; n; n = n.parentElement) if (n.matches(sel)) return n; return null; }
  querySelectorAll(sel) { return this.children.flatMap((c) => [...(c.matches(sel) ? [c] : []), ...c.querySelectorAll(sel)]); }
  querySelector(sel) { return this.querySelectorAll(sel)[0] || null; }
}
globalThis.document = Object.assign(new EventTarget(), { createElement: (t) => new Node(t), body: new Node('body'), activeElement: null, visibilityState: 'visible' });
document.querySelector = (s) => document.body.querySelector(s);

(await load('i18n.js')).init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const { t } = await load('i18n.js');
const Md = await load('model.js'), { build } = await load('build.js'), Pl = await load('plate.js');
const Nb = await load('num-box.js'), Sf = await load('save-file.js');
const { el } = await load('ui-util.js');
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL ' + m); } };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m}: ${JSON.stringify(a)} vs ${JSON.stringify(b)}`);
const throws = (fn, m) => { try { fn(); ok(false, m + ': did not throw'); } catch (e) { return e; } };
/** One group of checks; an exception in it is one failure and the rest go on. */
const part = async (name, fn) => { try { await fn(); } catch (e) { fail++; console.log(`FAIL ${name}: ${e.stack.split('\n').slice(0, 3).join(' | ')}`); } };
const tick = (ms = 0) => new Promise((r) => { setTimeout(r, ms); });

/** Two columns, a beam between them and a plate 1000 × 200 lying apart from them. */
function frame() {
  const m = new Md.Model(Md.starterState('Test'));
  const id = m.change('frame', (tx) => ({
    a: tx.addMember({ type: 'column', profile: 'HEB200', start: [0, 0, 0], end: [0, 0, 4000] }),
    b: tx.addMember({ type: 'column', profile: 'HEB200', start: [6000, 0, 0], end: [6000, 0, 4000] }),
    c: tx.addMember({ type: 'beam', profile: 'IPE300', start: [0, 0, 4000], end: [6000, 0, 4000] }),
    p: tx.addMember({ type: 'plate', profile: 'PL20x200', material: 'S355', start: [0, 3000, 0], end: [1000, 3000, 0] }),
  }));
  return { m, ...id };
}
/** What the panels take from start(): fields, boxes and an edit that says why it was refused. */
function page(m) {
  const said = [], ST = { model: m, sel: null, multi: [], settings: { conns: true } };
  const rebuild = () => { ST.built = build(m.state); ST.marks = { partMark: new Map(), asmMark: new Map(), parts: [] }; };
  const print = (s) => said.push(String(s));
  let n = 0;
  return {
    ST, said, print, rebuild, opts: {}, ui: {}, mm: String, ROW_START: 'r', renderProps() {}, setTool() {},
    edit: (label, fn) => { try { const r = m.change(label, fn); return r === undefined ? true : r; } catch (e) { print(e.message); return null; } },
    field: (label, input) => { if (!input.id) input.id = 'f' + ++n; return [el('label', { for: input.id }, label), input]; },
    numIn: (v, set, o) => Nb.numBox(print, v, set, o),
    selectIn: (list, v, set, o = {}) => { const s = el('select', { id: o.id }, ...list.map(([k, x]) => { const q = el('option', { value: k }, x); q.selected = k === v; return q; })); s.addEventListener('change', () => set(s.value)); return s; },
    materialOptions: () => [['S355', 'S355']], safeName: () => 'Test',
    get model() { return m; }, get settings() { return ST.settings; }, get built() { return ST.built; }, get marks() { return ST.marks; },
  };
}
const type = (box, text) => { box.value = text; };
const send = (form) => { const e = new Event('submit', { cancelable: true }); form.dispatchEvent(e); };

// ---- a weld preparation stays on its edge ----
await part('preparations follow', async () => {
  const G = { type: 'bevel', angle: 30, land: 2, gap: 2, side: 'near' };
  const plate = (edges, outline) => { const f = frame(); if (outline) f.m.change('o', (tx) => tx.updateMember(f.p, { outline: { pts: outline } })); f.m.change('g', (tx) => { for (const e of edges) tx.addPrep(f.p, { ...G, edge: e }); }); return f; };
  const loopOf = (f) => { const q = f.m.member(f.p); return q.outline?.pts || Pl.rectOutline(Math.hypot(...[0, 1, 2].map((i) => q.end[i] - q.start[i])), Number(q.profile.split('x')[1])).pts; };
  /** The two ends of every edge with a preparation, on the plate as it lies in the model (it runs along x from y = 3000). */
  const at = (f) => (f.m.member(f.p).preps || []).map((g) => { const l = loopOf(f), q = f.m.member(f.p), w = (p) => [Math.round(q.start[0] + p[0]), Math.round(q.start[1] - 3000 + p[1])]; return [w(l[g.edge]), w(l[(g.edge + 1) % l.length])]; });
  const set = (f, pts) => f.m.change('pts', (tx) => tx.updateMember(f.p, { outline: { pts } }));
  const R = [[0, -100], [1000, -100], [1000, 100], [0, 100]];

  let f = plate([2]);   // the long far edge
  let r = set(f, [[0, -100], [840, -100], [1000, -20], [1000, 100], [0, 100]]);
  eq(at(f), [[[1000, 100], [0, 100]]], 'a corner cut elsewhere: the bevel stays on the long edge');
  ok(r === undefined, 'nothing lost, nothing said');
  set(f, R);
  eq(at(f), [[[1000, 100], [0, 100]]], 'and when that corner is taken away again');
  f.m.undo(); f.m.undo();
  eq(f.m.member(f.p).preps.map((g) => g.edge), [2], 'undo puts the edge number back');

  f = plate([0]);
  set(f, [[0, -100], [500, -100], [1000, -100], [1000, 100], [0, 100]]);
  eq(at(f), [[[0, -100], [500, -100]], [[500, -100], [1000, -100]]], 'a corner added on the beveled edge: both halves keep it');
  ok(new Set(f.m.member(f.p).preps.map((g) => g.id)).size === 2, 'each half has its own id');
  set(f, [[0, -100], [500, -160], [1000, -100], [1000, 100], [0, 100]]);
  eq(at(f), [[[0, -100], [500, -160]], [[500, -160], [1000, -100]]], 'pulling that corner out keeps both');
  set(f, loopOf(f).filter((_, i) => i !== 1));
  eq(at(f), [[[0, -100], [1000, -100]]], 'taking it away leaves one');

  f = plate([1], [[0, -100], [840, -100], [1000, -20], [1000, 100], [0, 100]]);   // the bevel on the cut corner
  r = set(f, R);
  eq([at(f), r, 'preps' in f.m.member(f.p)], [[], { lostPreps: 1 }, false], 'the beveled edge is gone: so is its bevel, and it is told');

  f = plate([1, 3]);
  set(f, [[0, -100], [1400, -100], [1400, 100], [0, 100]]);
  eq(at(f), [[[1400, -100], [1400, 100]], [[0, 100], [0, -100]]], 'a longer rectangle: the ends keep their bevels');
  f = plate([3]);
  set(f, [[-200, -100], [1000, -100], [1000, 100], [-200, 100]]);
  eq(at(f), [[[-200, 100], [-200, -100]]], 'a plate that grows to the other side too');
  f = plate([2]);
  set(f, [[840, -100], [1000, -20], [1000, 100], [0, 100], [0, -100]]);
  eq(at(f), [[[1000, 100], [0, 100]]], 'the same steel listed from another corner');
  f = plate([2]);
  set(f, [[0, -100], [0, 100], [1000, 100], [1000, -20], [840, -100]]);
  eq(at(f), [[[1000, 100], [0, 100]]], 'and listed the other way round');
  f = plate([2]);
  r = set(f, [[0, -300], [500, -350], [900, -300]]);
  eq([at(f), r], [[], { lostPreps: 1 }], 'another shape altogether: no edge to stay on');
  f = plate([2]);
  set(f, [[0, -100], [1000, -100], [1000, 100, 0.2], [0, 100]]);
  eq(f.m.member(f.p).preps.map((g) => g.edge), [2], 'the beveled edge made an arc');

  // a mirror gives the outline and the preparations together: turned once, not twice
  const { transformRefs, mirrorXf } = await load('transform.js');
  f = plate([1], [[0, -100], [840, -100], [1000, -20], [1000, 100], [0, 100]]);
  const len = (q) => { const l = q.outline.pts, g = q.preps[0], a = l[g.edge], b = l[(g.edge + 1) % l.length]; return Math.round(Math.hypot(b[0] - a[0], b[1] - a[1])); };
  const before = len(f.m.member(f.p));
  f.m.change('mirror', (tx) => transformRefs(tx, tx.s, [{ kind: 'member', id: f.p }], mirrorXf([0, 0], [0, 1])));
  eq(len(f.m.member(f.p)), before, 'a mirrored plate keeps its bevel on the cut corner');
});

// ---- no countersink on a slot ----
await part('countersink', async () => {
  const f = frame(), P = page(f.m), { mountPrepUi } = await load('prep-ui.js');
  const [h, s] = f.m.change('holes', (tx) => [tx.addHole(f.p, { face: 'plate', x: 200, y: 0, d: 18 }), tx.addHole(f.p, { face: 'plate', x: 500, y: 0, d: 18, slot: { run: 30, a: 0 } })]);
  const e = throws(() => f.m.change('c', (tx) => tx.setHoleCone(f.p, s, { D: 28, angle: 90, side: 'near' })), 'a slot with a countersink');
  eq(e?.message, t('prep.err.cone-slot'), 'says why');
  f.m.change('c', (tx) => tx.setHoleCone(f.p, h, { D: 28, angle: 90, side: 'near' }));
  ok(f.m.member(f.p).holes[0].cone, 'a round hole still takes one');
  P.rebuild();
  const blocks = mountPrepUi(P).memberBlocks(f.m.member(f.p), P.ST.built.byId.get(f.p));
  eq(blocks[1].querySelectorAll('option').map((o) => o.getAttribute('value')).filter((v) => v === h || v === s), [h], 'the panel offers only the round hole');
});

// ---- the model's own sections ----
await part('own sections', async () => {
  const { sizeBasePlate, propose } = await load('autopilot.js');
  const own = { name: 'OWN500', kind: 'I', d: 500, bf: 500, tw: 20, tf: 30, r: 0 };
  const mk = (profile, add) => { const m = new Md.Model(Md.starterState('S')); m.change('m', (tx) => { if (add) tx.addProfile(own); tx.addMember({ type: 'column', profile, start: [0, 0, 0], end: [0, 0, 4000] }); }); return m; };
  const m = mk('OWN500', true), bp = propose(m.state).items.find((i) => i.type === 'baseplate' || i.conn?.type === 'baseplate');
  ok(bp, 'a base plate is proposed for a column of an own section');
  eq((bp.params || bp.conn?.params)?.length, sizeBasePlate(m.state.members[0], m.state.profiles).length, 'sized from that section');

  const { mountFoundation } = await load('foundation-ui.js'), { getProfile } = await load('profiles.js');
  const said = [], K = 6;
  const fid = m.change('f', (tx) => tx.addFooting({ x: 0, y: 0, top: 0, L: 2000, B: 2000, H: 500 }));
  const reactions = new Float64Array(K); reactions[2] = 1e5;
  const result = { frame: { model: { nodes: [{ id: 'n1', x: 0, y: 0, z: 0 }], supports: [{ node: 'n1' }], combos: [] } }, sol: { results: { 'case:1': { name: 'D', reactions } } } };
  const mount = (size) => mountFoundation({ getModel: () => m, edit: (l, fn) => m.change(l, fn), print: (s) => said.push(s), rerender() {}, select() {}, label: () => 'F1', analysisResult: () => result, profileSize: size });
  const take = (ui) => { const box = el('div', {}, ...ui.panel()); box.querySelector('[data-fnd-take]').click(); };
  take(mount(() => null));
  ok(!m.state.foundation?.loads?.[fid], 'a column of unknown size: no loads with a made-up size');
  eq(said.at(-1), t('fnd.err.nosize', { list: 'F1' }), 'and it says which footing');
  take(mount((n) => { const p = getProfile(n, m.state.profiles); return p ? [Math.round(p.width), Math.round(p.depth)] : null; }));
  eq([m.state.foundation.loads[fid][0].cx, m.state.foundation.loads[fid][0].cy], [500, 500], 'a known one: its own size');
  ok(!fs.readdirSync(APP).some((x) => x.endsWith('.js') && /state\.customProfiles/.test(fs.readFileSync(path.join(APP, x), 'utf8'))), 'nothing reads the sections under a name the model does not have');
});

// ---- number boxes and forms ----
await part('boxes', async () => {
  const said = [], got = [];
  const box = (o) => Nb.numBox((s) => said.push(s), 3, (v) => got.push(v), o);
  const put = (b, v) => { type(b, v); b.dispatchEvent(new Event('change')); };
  const kerf = box({ min: 0, max: 20 });
  put(kerf, '-20');
  eq([got, kerf.getAttribute('aria-invalid'), said.at(-1)], [[], 'true', t('app.num.range', { min: '0', max: '20' })], 'below the range: refused and told');
  put(kerf, '21'); eq(got, [], 'above it');
  put(kerf, '0'); put(kerf, '20');
  eq([got, kerf.getAttribute('aria-invalid')], [[0, 20], null], 'the limits themselves are fine');
  put(box({ min: 5 }), '4'); eq(said.at(-1), t('app.num.min', { min: '5' }), 'only a least value');
  put(box({ max: 5 }), '6'); eq(said.at(-1), t('app.num.max', { max: '5' }), 'only a greatest value');
  put(box({}), '-20'); eq(got.at(-1), -20, 'no limits: any number');
  const left = Nb.numBox((s) => said.push(s), NaN, (v) => got.push(v), { min: 0, empty: true }); eq(left.value, '', 'a box that may be empty shows no 0 for no number');
  put(left, '-1'); eq(left.getAttribute('aria-invalid'), 'true', 'and refuses the same'); put(left, ''); eq([Number.isNaN(got.at(-1)), left.getAttribute('aria-invalid')], [true, null], 'and takes no number'); const n = got.length; put(box({}), ''); eq(got.length, n, 'any other box does not');
  const src = fs.readFileSync(path.join(APP, 'detailcraft.js'), 'utf8');
  ok(/setN\(\{ kerf: v \}\), \{ min: 0, max: 20 \}/.test(src) && /setN\(\{ trim: v \}\), \{ min: 0, max: 500 \}/.test(src), 'the cut list gives its limits to the box');

  // Move: a box that cannot be read stops the whole move
  const f = frame(), P = page(f.m), { mountXf } = await load('xf-ui.js');
  P.setSelection = () => {};
  const xf = mountXf(P).xfBlock([{ kind: 'member', id: f.a }])[0];
  const move = xf.querySelector('[data-xf-move]'), boxes = move.querySelectorAll('input');
  type(boxes[0], '500'); send(move);
  eq(f.m.member(f.a).start, [500, 0, 0], 'a move with good numbers');
  type(boxes[0], '1,200'); type(boxes[1], '100'); send(move);
  eq(f.m.member(f.a).start, [500, 0, 0], 'a number that cannot be read: nothing moves');
  ok(document.activeElement === boxes[0], 'the box to correct has the focus');
  // a box that is not shown does not stop it
  const turn = xf.querySelector('[data-xf-axis]'), hidden = turn.querySelectorAll('input').find((i) => i.id === 'dc-xfax10');
  type(hidden, 'x'); const v = f.m.version; send(turn);
  ok(f.m.version > v, 'a box that is not shown is left out');

  // copies of a selection with concrete in it: the concrete goes with the steel (test-detailcraft-rc-move.mjs)
  const g = frame(), Q = page(g.m), told = []; let sel = null; g.m.change('wall', (tx) => { tx.addRc({ kind: 'wall', a: [0, 9000], b: [5000, 9000], z0: 0, z1: 3000 }); });
  const X = mountXf(Object.create(Q, { setSelection: { value: (r) => { sel = r; } }, print: { value: (s) => told.push(s) } })), refs = [{ kind: 'member', id: g.a }, { kind: 'rc', id: g.m.state.rc.elements[0].id }], n0 = g.m.state.members.length;
  const { moveXf } = await load('transform.js'); X.runXf(refs, moveXf(1000, 0, 0), true, { kind: 'move', d: [1000, 0, 0] });
  eq([g.m.state.members.length - n0, g.m.state.rc.elements.length, sel.some((r) => r.kind === 'rc'), told.at(-1).includes(t('app.count.rc', { n: 1 }))], [1, 2, true, true], 'a copy by moving: the member and the wall, both told');
  send(X.xfBlock(refs)[0].querySelector('[data-xf-array]'));
  eq([g.m.state.members.length - n0, g.m.state.rc.elements.length, sel.some((r) => r.kind === 'rc'), told.at(-1).includes(t('app.count.rc', { n: 1 }))], [4, 5, true, true], 'an array of three: the same');
});

// ---- take apart, whatever was drawn first ----
await part('take apart', async () => {
  const m = new Md.Model(Md.starterState('S')), { mountPlateUi } = await load('plate-ui.js');
  const [p, b] = m.change('x', (tx) => { const q = tx.addMember({ type: 'plate', profile: 'PL10x100', start: [0, 0, 0], end: [200, 0, 0] }), w = tx.addMember({ type: 'beam', profile: 'IPE300', start: [0, 0, 0], end: [3000, 0, 0] }); tx.setAttach([q], w, 6); return [q, w]; });
  const P = page(m); P.rebuild(); P.setSelection = () => {};
  const box = el('div', {}, ...mountPlateUi(P).assemblyProps(m.member(b)));
  box.querySelectorAll('button').find((x) => x.textContent === t('asm.apart')).click();
  ok(!m.member(p).attach, 'the plate drawn before its beam comes off');
});

// ---- Cut, Select all, phases ----
await part('cut', async () => {
  const f = frame(), P = page(f.m), { mountClipboard } = await load('clipboard-ui.js');
  const pic = f.m.change('pic', (tx) => tx.addPicture({ name: 'p', hash: f.m.pictureSrcs.put('data:image/png;base64,iVBORw0KGgo='), px: [10, 10], mmPerPx: 1, x: 0, y: 0, z: 0, opacity: 1 }));
  let sel = [{ kind: 'member', id: f.c }, { kind: 'picture', id: pic }];
  const keep = Object.create(P, { renderBar: { value() {} }, selected: { value: () => sel }, setSelection: { value: (r) => { sel = r; } },
    deleteRefs: { value: (refs, label) => { const ids = (k) => refs.filter((r) => r.kind === k).map((r) => r.id); sel = []; return P.edit(label, (tx) => { tx.removeMembers(ids('member')); tx.removePictures(ids('picture')); }); } } });
  const clip = mountClipboard(keep);
  clip.cutSelection();
  ok(!f.m.member(f.c), 'the beam is cut');
  ok(f.m.picture(pic), 'the picture, which was not copied, stays');
  eq(sel, [{ kind: 'picture', id: pic }], 'still selected');
  ok(P.said.at(-1).endsWith(t('app.cut.stayed', { n: 1 })), 'and it is told');
  eq(clip.countText({ members: 2, rc: 1, rcbars: 2, pictures: 3 }), '2 members, 1 concrete element, 2 loose bars, 3 pictures', 'everything Select all takes is named');
  const st = { members: [{ id: 'm1', phase: 2 }], footings: [], stairs: [], connections: [], rc: { elements: [{ id: 'r1', phase: 3 }], loose: [{ id: 'x1' }] }, pictures: [{ id: 'i1' }] };
  eq([['member', 'm1'], ['rc', 'r1'], ['rcbar', 'x1'], ['picture', 'i1']].map(([kind, id]) => Md.refPhase(st, { kind, id })), [2, 3, 0, 0], 'concrete has its own phase; loose bars and pictures have none');
});

// ---- saving ----
await part('saving', async () => {
  const f = frame(); f.m.markSaved();
  f.m.change('a', (tx) => tx.setName('One'));
  let done; const sent = [];
  const slow = { save: (o) => { sent.push(o); return new Promise((r) => { done = r; }); } };
  let job = Sf.writeModel(slow, f.m, { target: null, name: 'x' });
  f.m.change('b', (tx) => tx.setName('Two'));
  done({ ok: true }); await job;
  ok(f.m.dirty, 'an edit made while the file was written is not saved');
  ok(/One/.test(sent[0].data) && !/Two/.test(sent[0].data), 'the file has what was sent');
  job = Sf.writeModel(slow, f.m, {}); done({ ok: false, cancelled: true }); await job;
  ok(f.m.dirty, 'a cancelled save marks nothing');
  job = Sf.writeModel(slow, f.m, {}); done({ ok: true }); await job;
  ok(!f.m.dirty, 'with no edit meanwhile it is saved');

  const { getHost } = await load('host.js');
  const said = [], desk = { version: 1, saveDialog: async () => null, writeFile: async () => {} };
  const h = getHost({ app: 'test-b', desktop: desk, assistants: false, recentList: false, storage: null });
  const dl = async () => Sf.saved(await h.download('text', 'a.csv', 'text/csv'), (s) => said.push(s));
  eq([await dl(), said.length], [false, 0], 'the window closed: not saved, and no error');
  desk.saveDialog = async () => '/x/a.csv'; desk.writeFile = async () => { throw new Error('disk full'); };
  eq([await dl(), said.at(-1)], [false, t('file.save.failed', { error: 'disk full' })], 'a failed write is said');
  desk.saveDialog = async () => { throw new Error('no window'); };
  ok(!(await dl()) && /no window/.test(said.at(-1)), 'it never rejects');
  desk.saveDialog = async () => '/x/a.csv'; desk.writeFile = async () => {};
  ok(await dl(), 'written');
  ok(Sf.saved(undefined, () => {}), 'a host that answers nothing has saved it');
});
await part('exports', async () => {
  const f = frame(), P = page(f.m), { mountExports, hasSolid } = await load('export-ui.js');
  P.rebuild();
  let answer = false; const files = [];
  const X = mountExports(Object.assign(P, { download: async (name) => { files.push(name); return answer; }, nestResult: () => ({ groups: [], totals: {} }), ask: async () => null }));
  await X.exportCutDxf();
  Object.defineProperty(P, 'schedule', { value: { rows: [{ mark: '1', bar: '#4', shape: '00', dims: { a: 1000 }, count: 1, length: 1000, totalLength: 1000, mass: 1, unitWeight: 1, totalWeight: 1, roles: [] }] } });
  P.ST.settings.shapeCodes = 'dc'; P.ST.settings.barNames = 'imperial';
  const n = P.said.length;
  await X.exportBending();
  eq([files.length, P.said.length], [1, n], 'not saved: no message');
  answer = true; await X.exportBending();
  eq(P.said.at(-1), t('app.export.bending', { n: 1 }), 'saved: told');
  const none = { built: { parts: [] }, model: { state: { footings: [] } }, rcb: { items: [], loose: [] } };
  eq([hasSolid(none), hasSolid({ ...none, model: { state: { footings: [{}] } } }), hasSolid({ ...none, rcb: { items: [{}], loose: [] } })], [false, true, true], 'footings or concrete alone can go in an IFC');
});

// ---- recovered work keeps a copy ----
await part('recover', async () => {
  const { Autosave, memoryStore } = await load('app-autosave.js');
  for (const [answer, left] of [[false, 1], [undefined, 0], [true, 0]]) {
    const store = memoryStore(); let live = ['s1'];
    const mk = (session) => new Autosave({ app: 'x', store, session, alive: async () => live, delay: 1, maxWait: 1, start: false });
    const d = mk('s1').doc({ id: 'open', name: 'Work', snapshot: () => ({ data: { text: 'abc' } }) });
    d.changed(); await d.save(); live = ['s2'];
    const two = mk('s2'), list = await two.orphans();
    const over = two.offer({ list, onRecover: async () => answer });
    document.body.querySelector('[data-autosave-recover]').click();
    await over;
    eq((await two.records()).length, left, `onRecover → ${answer}: old copies left`);
  }
  const src = fs.readFileSync(path.join(APP, 'detailcraft.js'), 'utf8');
  ok(/refreshAutosave\(\);\s*return adoc\.save\(\);/.test(src), 'recovered work gets its own copy before the old one goes');
});

// ---- undo told to Studio, past the number of steps the stack keeps ----
await part('undo report', async () => {
  const { mountUndoHook } = await load('undo-hook.js');
  const m = new Md.Model(Md.starterState('S')), told = [];
  const win = { dispatchEvent: (e) => told.push(e.detail.data) };
  const { rep } = mountUndoHook({ getModel: () => m, win });
  for (let i = 1; i <= 205; i++) m.change('step ' + i, (tx) => tx.setName('N' + i));
  eq([told.length, m.undoStack.length], [205, 200], 'every step is told, also past the limit');
  eq(rep.onMessage('undo.probe').step, told.at(-1).step, 'the last one is on top');
  const old = told[199].step;
  eq([rep.onMessage('undo.run', { step: old }).ok, m.state.name], [false, 'N205'], 'an older step is not undone in place of the last');
  eq([rep.onMessage('undo.run', { step: told[204].step }).ok, m.state.name], [true, 'N204'], 'the last one is');
  m.undo(); m.redo();
  eq(rep.onMessage('undo.run', { step: told.at(-1).step }).ok, true, 'and after an undo and redo by hand');
  const n = told.length; m.change('nothing', () => {}); eq(told.length, n, 'an edit that changes nothing is no step');
});

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
