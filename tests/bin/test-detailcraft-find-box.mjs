#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/* test-detailcraft-find-box.mjs: the words of the selection box (find-box.js): kinds, profiles, marks, materials, levels, phases and lengths, one by one and together, and what is offered while typing. No browser. */
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const APP = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'public_html/assets/apps/detailcraft/dev'), { indexOf, find, suggest } = await import(pathToFileURL(path.join(APP, 'find-box.js')));
await import(pathToFileURL(path.join(APP, 'conn-all.js')));
let pass = 0, fail = 0; const ok = (v, what) => { if (v) pass++; else { fail++; console.error('FAIL ' + what); } };

const M = (id, type, profile, a, b, more = {}) => ({ id, type, profile, material: 'A992', start: a, end: b, phase: 1, ...more });
const state = {
  levels: [{ name: 'Nivel 1', z: 0 }, { name: 'Nivel 2', z: 4000 }, { name: 'Azotea', z: 8000 }], phases: [{ n: 1, name: '' }, { n: 2, name: 'Ampliación' }],
  members: [M('c1', 'column', 'W12x50', [0, 0, 0], [0, 0, 4000]), M('c2', 'column', 'W12x50', [6000, 0, 4000], [6000, 0, 8000], { phase: 2 }), M('c3', 'column', 'W120x5', [9000, 0, 0], [9000, 0, 4000]), M('b1', 'beam', 'W16x26', [0, 0, 4000], [6000, 0, 4000]), M('b2', 'beam', 'W16x31', [0, 0, 8000], [9000, 0, 8000], { phase: 2 }), M('b3', 'beam', 'W16x26', [0, 5000, 3700], [3000, 5000, 3700]),
    M('d1', 'brace', 'L4x4x3/8', [0, 0, 0], [6000, 0, 4000], { material: 'A36' }), M('p1', 'plate', 'PL10x200', [0, 0, 4000], [300, 0, 4000], { material: 'A36' })],
  footings: [{ id: 'f1', x: 0, y: 0, top: -300, L: 1500, B: 1500, H: 400, concrete: "4000 psi" }], stairs: [], connections: [{ id: 'k1', type: 'baseplate', column: 'c1' }, { id: 'k2', type: 'endplate', beam: 'b1' }],
  rc: { elements: [{ id: 'r1', kind: 'column', name: 'C-9', phase: 1 }, { id: 'r2', kind: 'wall', phase: 1 }, { id: 'r3', kind: 'slab', phase: 2 }] },
};
const marks = { partMark: new Map([['b1', 'B1'], ['b2', 'B2'], ['b3', 'b1'], ['c1', 'C1'], ['c2', 'C2'], ['p1', 'P1']]), asmMark: new Map([['A', 'A36'], ['B', 'V7']]), asmOf: new Map([['c1', 'A'], ['b1', 'B']]), footingMark: new Map([['f1', 'F1']]), rcLabel: new Map([['r2', 'M1']]) };
const words = { kinds: { 'member:beam': ['Viga', 'Trabe'], 'member:column': ['Columna'], 'member:brace': ['Contraviento'], 'member:plate': ['Placa'], footing: ['Zapata'], stair: ['Escalera'], 'rc:beam': ['Viga de concreto'], 'rc:column': ['Columna de concreto'], 'rc:slab': ['Losa'], 'rc:wall': ['Muro'], conn: ['Conexión'], 'conn:baseplate': ['Placas base'], 'conn:endplate': ['Placas de extremo'], steel: ['Acero'], concrete: ['Concreto'] },
  keys: { level: ['nivel'], phase: ['fase'], length: ['largo', 'longitud'], mark: ['marca'], profile: ['perfil'], material: ['material'] } };
const X = indexOf(state, { marks, words, rcBox: (e) => (e.kind === 'slab' ? [3850, 4000] : [0, 4000]), connPhase: () => 1 });
const is = (text, want, opt) => { const r = find(X, text, opt), got = r.refs.map((x) => x.id).sort().join(); ok(got === want.split(' ').filter(Boolean).sort().join(), `"${text}" → ${got} (${r.bad.join('|')}), not ${want}`); return r; };

// one word
is('W16x26', 'b1 b3'); is('w16X26', 'b1 b3'); is('W16', 'b1 b2 b3'); is('W12', 'c1 c2'); is('W12*', 'c1 c2 c3'); is('W1', 'c1 c2 c3 b1 b2 b3'); is('*x26', 'b1 b3');
is('B2', 'b2'); is('B1', 'b1'); is('b1', 'b3'); is('V7', 'b1'); is('F1', 'f1'); is('M1', 'r2'); is('C-9', 'r1');
is('A992', 'c1 c2 c3 b1 b2 b3'); is('viga', 'b1 b2 b3'); is('vigas', 'b1 b2 b3'); is('TRABES', 'b1 b2 b3'); is('beams', 'b1 b2 b3'); is('zapata', 'f1'); is('muros', 'r2'); is('losa', 'r3');
is('columna', 'c1 c2 c3 r1'); is('columna de concreto', 'r1'); is('columnas concreto', 'r1'); is('concrete column', 'r1'); is('columna acero', 'c1 c2 c3'); is('concreto', 'f1 r1 r2 r3');
is('placa base', 'k1'); is('placas de extremo', 'k2'); is('placa', 'p1'); is('conexiones', 'k1 k2'); is('conexion', 'k1 k2');
// surfaces of sheets: one that is made with the shape of a deck is found as a deck, by the words of the trade
{ const cov = (id, shape) => ({ id, phase: 1, kind: 'roof', shape, plane: { o: [0, 0, 5000], u: [1, 0, 0], s: [0, 1, 0] }, outline: [[0, 0], [3000, 0], [3000, 3000], [0, 3000]] }), Y = indexOf({ ...state, covers: [cov('q1', 'l1'), cov('q2', 'R101')], coverShapes: [{ id: 'l1', name: 'Floor 60', source: 'Leaflet', form: 'deck', cover: 900, pitch: 300, depth: 60 }] }, { marks, words }), of = (s) => find(Y, s).refs.map((r) => r.id).sort().join(); ok(['steel deck', 'steeldeck', 'Steel Deck'].every((s) => of(s) === 'q1'), 'a deck is found as steel deck and as steeldeck', of('steel deck') + '/' + of('steeldeck')); ok(of('sheeting') === 'q1,q2', 'both are sheets'); }
// a mark that is also a material: both, or the one asked for
is('A36', 'c1 d1 p1'); is('marca A36', 'c1'); is('material A36', 'd1 p1');
// level, phase, length
is('nivel 2', 'b1 b3 c2 p1 r3 k2'); is('Nivel 2', 'b1 b3 c2 p1 r3 k2'); is('level 2', 'b1 b3 c2 p1 r3 k2'); is('azotea', 'b2'); is('nivel azotea', 'b2'); is('viga nivel 2', 'b1 b3'); is('viga en el nivel 2', 'b1 b3'); is('columna nivel 1', 'c1 c3 r1');
is('fase 2', 'c2 b2 r3'); is('ampliacion', 'c2 b2 r3'); is('columna W12 fase 1', 'c1'); is('W12 fase 2 columna', 'c2');
is('viga largo > 5000', 'b1 b2'); is('viga largo>6000', 'b2'); is('viga >= 6m', 'b1 b2'); is('viga largo 3000', 'b3'); is('viga largo 2500-6000', 'b1 b3'); is('viga largo <= 3000', 'b3');
// or; what says nothing
is('B2, C1', 'b2 c1'); is('muro, zapata,', 'r2 f1'); { const r = is('viga xyz', ''); ok(r.bad.join() === 'xyz', 'the word that says nothing is told'); } { const r = is('B2, xyz', 'b2'); ok(r.bad.join() === 'xyz', 'and the rest still counts'); }
ok(find(X, '').empty && find(X, '  , ').empty && find(X, '*').n === 0, 'nothing typed, nothing found'); is('viga fase', 'b1 b2 b3'); is('nivel 9', ''); is('largo > x', ''); is('"nivel 2"', '');
// a phase that is not shown
is('viga', 'b1 b3', { hidden: new Set([2]) }); is('viga fase 2', 'b2', { hidden: new Set([2]) });

// while typing
const S = (t, o) => suggest(X, t, o), line = (l) => l.map((s) => `${s.label}/${s.facet}/${s.n}`).join(' | ');
{ const l = S('W16'); ok(line(l) === 'W16x26/profile/2 | W16x31/profile/1', 'W16: ' + line(l)); }
{ const l = S('A36'); ok(l.some((s) => s.facet === 'asm' && s.n === 1 && s.text === 'marca A36') && l.some((s) => s.facet === 'material' && s.n === 2 && s.text === 'material A36'), 'A36, both ways: ' + line(l)); }
{ const l = S('placa b'); ok(l[0]?.label === 'placas base' && l[0].n === 1, 'placa b: ' + line(l)); }
{ const l = S('col'); ok(l[0].label.startsWith('columna') && l.some((s) => s.label === 'columna de concreto' && s.n === 1), 'col: ' + line(l)); }
{ const l = S('viga '); ok(l.some((s) => s.text === 'viga W16x26' && s.n === 2) && !l.some((s) => s.label === 'acero') && !l.some((s) => s.label === 'W12x50'), 'viga …: only what narrows: ' + line(l)); }
{ const l = S('viga fase '); ok(l.every((s) => s.facet === 'phase') && l.length === 2, 'viga fase …: ' + line(l)); }
{ const l = S('B2, C'); ok(l.length && l.every((s) => s.text.startsWith('B2, ')), 'after a comma: ' + l.map((s) => s.text).join(' | ')); }
ok(S('zzz').length === 0 && S('viga zzz ').length === 0, 'nothing that the model has not');
for (const t of ['W', 'v', 'n', 'f', '', 'columna ', 'A', 'viga W16x26 ', 'p', 'viga n']) for (const s of S(t, { limit: 40 })) { const r = find(X, s.text); if (!(r.n === s.n && !r.bad.length)) ok(false, `"${t}" offers "${s.text}" (${s.facet}) with ${s.n}, and finds ${r.n} ${r.bad}`); else pass++; }

// names of several words, values with spaces, singular and plural
{ const s2 = { levels: [{ name: 'Planta baja', z: 0 }, { name: 'Techo de oficinas', z: 4000 }, { name: 'Primera planta alta', z: 8000 }], phases: [{ n: 1, name: 'Nave norte vieja' }, { n: 2, name: '' }], footings: [], stairs: [], rc: { elements: [{ id: 'w', kind: 'wall', phase: 1 }] }, connections: [{ id: 'k', type: 'baseplate', column: 'a' }],
    members: [M('a', 'column', 'IPE 300', [0, 0, 0], [0, 0, 4000], { material: 'A572 Gr 50' }), M('b', 'beam', 'IPE300A', [0, 0, 4000], [3000, 0, 4000], { material: 'A572 Gr 42', phase: 2 }), M('c', 'beam', 'PL1.5x100', [0, 0, 8000], [6000, 0, 8000], { material: 'A36' }), M('d', 'beam', 'PL15x100', [0, 0, 8000], [4500, 0, 8000], { material: 'A36' })] };
  const Y = indexOf(s2, { words: { ...words, kinds: { ...words.kinds, 'conn:baseplate': ['Clip angles'] } }, marks: { partMark: new Map([['a', 'C1'], ['k.p', 'p7'], ['b', 'B4']]), asmMark: new Map([['a', 'C1']]), asmOf: new Map([['a', 'a']]), rcLabel: new Map([['w', 'Muro 2']]) }, rcBox: () => [0, 4000], built: { byId: new Map(), parts: [{ id: 'a', member: 'a' }, { id: 'k.p', conn: 'k' }] } });
  const f = (t, want, o) => { const r = find(Y, t, o), g = r.refs.map((x) => x.id).sort().join(); ok(g === want, `"${t}" → ${g} (${r.bad.join('|')}), not ${want}`); };
  f('nivel planta baja', 'a,k,w'); f('nivel Techo de oficinas', 'b'); f('nivel primera planta alta', 'c,d'); f('viga nivel primera planta alta PL15x100', 'd'); f('nivel del techo de oficinas', 'b'); f('fase nave norte vieja', 'a,c,d,k,w'); f('nivel planta alta', '');
  f('A572 Gr. 50', 'a'); f('A572 Gr 50', 'a'); f('A572 Gr.50', 'a'); f('A572', 'a,b'); f('material A572 Gr. 42', 'b'); f('columna A572 Gr. 50', 'a'); f('A572 Gr. 50 columna', 'a'); f('IPE 300', 'a'); f('IPE300', 'a'); f('perfil IPE 300', 'a'); f('viga IPE 300', ''); f('IPE 3', ''); f('PL1.5x100', 'c'); f('PL15x100', 'd'); f('PL 15 x 100', 'd'); f('Muro 2', 'w'); f('W* A36', '');
  f('p7', 'k'); f('marca p7', 'k'); f('C1', 'a'); f('clip angle', 'k'); f('clip angles', 'k'); f('Clip Angle p7', 'k'); f('columnas', 'a');
  f('3000-5000', 'a,b,d'); f('viga 3000-5000', 'b,d'); f('4-6m', 'a,c,d'); f('6m', ''); f('largo 6 m', 'c'); f('> 4 m', 'c,d'); f('viga largo >= 4.5 m PL15x100', 'd'); f('largo 6000 mm', 'c'); f('largo 6 A36', '');
  for (const t of ['n', 'p', 't', 'nivel ', 'viga ', 'A5', 'A572 G', 'IPE', 'clip', 'viga nivel ', 'fase ', '']) for (const s of suggest(Y, t, { limit: 40 })) { const r = find(Y, s.text); ok(r.n === s.n && !r.bad.length, `"${t}" offers "${s.text}" (${s.facet}) with ${s.n}, and finds ${r.n} ${r.bad}`); } }

// the box itself, on a page just large enough for it
{ const fs = await import('node:fs'), load = (n) => import(pathToFileURL(path.join(APP, n))); (await load('i18n.js')).init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')), locale: 'en' });
  class Node extends EventTarget {
    constructor(tag) { super(); Object.assign(this, { tagName: tag, attrs: {}, dataset: {}, children: [], hidden: false, disabled: false, value: '', maxLength: -1, tabIndex: 0, title: '', text: '' }); }
    get ownerDocument() { return document; } get textContent() { return this.text + this.children.map((c) => c.textContent).join(''); } set textContent(v) { this.children = []; this.text = String(v); }
    setAttribute(k, v) { this.attrs[k] = v; } removeAttribute(k) { delete this.attrs[k]; } append(...l) { for (const c of l) this.children.push(c instanceof Node ? c : Object.assign(new Node('#text'), { text: String(c) })); }
    replaceChildren(...l) { this.children = []; this.text = ''; this.append(...l); } contains(n) { return n === this || this.children.some((c) => c.contains(n)); } all() { return [this, ...this.children.flatMap((c) => c.all())]; }
    focus() { document.activeElement = this; this.dispatchEvent(new Event('focus')); } blur() { document.activeElement = null; } select() {} scrollIntoView() {} click() { if (!this.disabled) this.dispatchEvent(new Event('click')); }
  }
  const store = new Map(); Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) } }); globalThis.document = { activeElement: null, createElement: (t) => new Node(t) };
  const { mountFindBox } = await load('find-box-ui.js'), { spanOf } = await load('show-refs.js'), stage = new Node('section'); let sel = [], at = null, box = null;
  const ST = { model: { state, version: 1 }, built: null, marks, tool: 'select', settings: {}, hidden: Object.assign(new Set(), { version: 0 }), offNow: () => null, view: { setSelection() {}, focusPoint: (p) => { at = p; } } };
  box = mountFindBox({ ST, stage, selected: () => sel, setSelection: (r) => { sel = r; box?.picked(); }, setTool() {}, print() {}, hiddenPhases: new Set() });
  const input = stage.all().find((n) => n.attrs.id === 'dc-find' || n.id === 'dc-find'), button = (k) => stage.all().find((n) => n.tagName === 'button' && n.dataset.find === k), got = () => sel.map((r) => r.id).sort().join(' '), key = (k) => input.dispatchEvent(Object.assign(new Event('keydown', { cancelable: true }), { key: k }));
  const type = async (t) => { input.focus(); input.value = t; input.dispatchEvent(new Event('input')); await new Promise((r) => setTimeout(r, 120)); };
  ok(input.attrs.spellcheck === 'false' || input.spellcheck === false, 'no spelling is checked in the box');
  await type('footing'); key('Enter'); await type('brace'); key('Enter'); ok(got() === 'd1', 'Enter again takes its place: ' + got()); button('add').click(); ok(got() === 'd1 f1', 'Add right after Enter: to what was selected before it: ' + got());
  await type('plate'); key('Enter'); const one = got(); await type('W12'); button('add').click(); ok(got() === ['c1', 'c2', ...one.split(' ')].sort().join(' '), 'Add after another search: to what is selected now: ' + got());
  await type('footing, concrete'); let threw = null; try { spanOf(state, [{ kind: 'footing', id: 'f1' }, { kind: 'rc', id: 'r1' }]); } catch (e) { threw = e; } ok(!threw, 'a concrete element that cannot be built does not stop Show: ' + threw); at = null; button('show').click(); ok(at && at.every(Number.isFinite), 'and what has a place is shown'); }
// a large model answers at once
{ const big = { ...state, connections: [], members: Array.from({ length: 8000 }, (_, i) => M('m' + i, i % 3 ? 'beam' : 'column', 'W' + (8 + (i % 20) * 2) + 'x' + (20 + (i % 50)), [i, 0, 4000], [i, 6000, 4000 + (i % 3 ? 0 : 4000)])) }, t0 = performance.now(), Y = indexOf(big, { marks, words }), t1 = performance.now(); find(Y, 'viga W16 nivel 2'); suggest(Y, 'viga W1'); const t2 = performance.now(); ok(t1 - t0 < 1500 && t2 - t1 < 600, `8000 members: ${Math.round(t1 - t0)} ms to read, ${Math.round(t2 - t1)} ms to answer`); console.log(`  8000 members: read ${Math.round(t1 - t0)} ms, answer ${Math.round(t2 - t1)} ms`); }

console.log(`find box: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
