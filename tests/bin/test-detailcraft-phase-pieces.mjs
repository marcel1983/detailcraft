#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-phase-pieces.mjs — phases with concrete, stairs, forms and loose bolts: the count in the list is what Remove counts, several concrete
 * elements take a phase at once, the messages name what changed, a move that cannot be done is told, and the workbook of a project with no steel.
 * A stand-in page, invented models only.
 *   node bin/test-detailcraft-phase-pieces.mjs [--build dev]
 */
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const bi = process.argv.indexOf('--build');
const APP = path.join(ROOT, 'public_html/assets/apps/detailcraft', bi >= 0 ? process.argv[bi + 1] : 'dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href), words = (l) => JSON.parse(fs.readFileSync(path.join(APP, 'lang', l + '.json'), 'utf8'));
let pass = 0, fail = 0;
const eq = (a, b, m) => { if (JSON.stringify(a) === JSON.stringify(b)) pass++; else { fail++; console.log('FAIL ' + m + ' — ' + JSON.stringify(a) + ' vs ' + JSON.stringify(b)); } }, ok = (c, m) => eq(!!c, true, m);

class Node {
  constructor(tag) { this.tagName = String(tag).toUpperCase(); this.children = []; this.dataset = {}; this.style = {}; this.attrs = {}; this.on = {}; this.own = ''; this.classList = { add() {}, remove() {}, toggle() {}, contains: () => false }; }
  addEventListener(k, f) { (this.on[k] ||= []).push(f); }
  setAttribute(k, v) { this.attrs[k] = String(v); }
  removeAttribute(k) { delete this.attrs[k]; }
  append(...c) { for (const x of c) if (x instanceof Node) this.children.push(x); else this.own += String(x); }
  get textContent() { return this.own + this.children.map((c) => c.textContent).join(' '); }
  querySelectorAll() { return []; }
}
globalThis.Node = Node; globalThis.HTMLElement = Node;
globalThis.document = { createElement: (t) => new Node(t), createElementNS: (_, t) => new Node(t), addEventListener() {}, querySelector: () => null, querySelectorAll: () => [], body: new Node('body'), documentElement: new Node('html') };
globalThis.window = { addEventListener() {}, dispatchEvent() {}, confirm: () => true, localStorage: { getItem: () => null, setItem() {} } };

const I = await load('i18n.js'); I.init({ strings: words('en') });
const Md = await load('model.js'), { build } = await load('build.js'), Mk = await load('marks.js'), Rb = await load('rebar.js'), Rd = await load('rc-detail.js'), Lx = await load('lists-xlsx.js'), Ns = await load('nest.js'), Ms = await load('rc/mesh.js'), Ph = await load('phase-use.js').catch(() => ({}));
const { mountToolOptions } = await load('tool-options-ui.js'), { mountXf } = await load('xf-ui.js'), { mountExports } = await load('export-ui.js'), { moveXf } = await load('transform.js');
const fresh = (fn) => { const m = new Md.Model(Md.emptyState('Pieces')); m.change('made', fn); return m; };
const threw = (fn) => { try { fn(); return ''; } catch (e) { return e.message; } };
const COL = (x, phase) => ({ kind: 'column', x, y: 0, z0: 0, z1: 3000, phase }), WALL = (phase) => ({ kind: 'wall', a: [0, 6000], b: [5000, 6000], z0: 0, z1: 3000, phase }), SLAB = (phase, more = {}) => ({ kind: 'slab', x: 0, y: 0, z: 0, L: 6000, B: 4000, t: 200, phase, ...more });
const BEAM = (y, more = {}) => ({ type: 'beam', profile: 'W12x26', material: 'A992', start: [0, y, 3000], end: [6000, y, 3000], ...more });
const refs = (m) => [...m.state.members.map((x) => ({ kind: 'member', id: x.id })), ...m.state.footings.map((x) => ({ kind: 'footing', id: x.id })), ...m.state.stairs.map((x) => ({ kind: 'stair', id: x.id })), ...(m.state.rc?.elements || []).map((x) => ({ kind: 'rc', id: x.id }))];

// what the list says of a phase is what Remove says
{
  const m = fresh((tx) => { tx.addPhase('Frame'); tx.addPhase('Walls'); tx.addPhase('None'); tx.addMember(BEAM(0)); tx.addFooting({ x: 0, y: 0, top: 0, L: 1500, B: 1500, H: 400, phase: 2 }); tx.addMember(BEAM(3000, { phase: 2 })); for (const e of [COL(0, 3), WALL(3), SLAB(3)]) tx.addRc(e); });
  const n = (k) => Ph.phaseCount?.(m.state, k);
  eq([1, 2, 3, 4].map(n), [1, 2, 3, 0], 'pieces of each phase, concrete among them');
  eq(threw(() => m.change('x', (tx) => tx.removePhase(3))), 'Phase 3 still has 3 parts: put them in another phase first.', 'Remove says the same three');
  eq(threw(() => m.change('x', (tx) => tx.removePhase(4))), '', 'an empty one goes');
  m.change('x', (tx) => tx.setPhaseOf(refs(m).filter((r) => r.kind === 'rc'), 2)); eq([n(2), n(3)], [5, 0], 'moved to phase 2'); eq(threw(() => m.change('x', (tx) => tx.removePhase(3))), '', 'and then phase 3 goes too');
  // a stair and a loose bolt hold a phase as well
  m.change('x', (tx) => { const p = tx.addPhase(); tx.addStair({ x: 0, y: 0, z: 0, dir: 0, rise: 3000, phase: p }); tx.addBolt({ d: 20, length: 60, grade: 'A325', kind: 'BOLT', head: [0, 0, 0], axis: [0, 0, 1], phase: p }); });
  const p = m.state.phases.at(-1).n; eq([n(p), /still has 2 parts/.test(threw(() => m.change('x', (tx) => tx.removePhase(p))))], [2, true], 'a stair and a bolt');
  // a form or a platform is its members; with none of them there it still holds the phase, as Remove has always had it
  const S = (members, plant, gens) => ({ ...m.state, members, footings: [], stairs: [], bolts: [], rc: null, plant, gens });
  const made = (id, phase) => [{ id: 'm1', phase, gen: id + ':a' }, { id: 'm2', phase, gen: id + ':b' }];
  eq(Ph.phaseCount?.(S(made('w1', 2), [{ id: 'w1', phase: 2 }], []), 2), 2, 'a platform with two members is two pieces'); eq(Ph.phaseCount?.(S(made('z1', 1), [], [{ id: 'z1', phase: 2 }]), 2), 1, 'a form whose members went elsewhere is one');
  const src = fs.readFileSync(path.join(APP, 'detailcraft.js'), 'utf8'); ok(/tr\('phase\.count', \{ n: phaseCount\(s, p\.n\) \}\)/.test(src), 'the list of phases uses it'); ok(/setPhaseOf\(own, n\)\)\) print\(tr\('phase\.set', \{ what: whatText\(countKinds\(own\)\)/.test(src), 'and the message names all of them');
}

// several concrete elements selected together
{
  const m = fresh((tx) => { tx.addPhase('Frame'); for (const e of [COL(0, 1), COL(4000, 1), WALL(2)]) tx.addRc(e); tx.addStair({ x: 0, y: 0, z: 0, dir: 0, rise: 3000, phase: 2 }); tx.addMember(BEAM(0, { phase: 2 })); }), asked = [];
  const ctx = new Proxy({ ST: { model: m, built: build(m.state), multi: [] }, opts: {}, phaseField: (r, v) => { asked.push([r.length, v]); return []; }, manyEditor: () => [], plateUi: { multiAssembly: () => [] }, xfBlock: () => [], kg: String }, { get: (o, k) => (k in o ? o[k] : () => []) });
  const { multiProps } = mountToolOptions(ctx), all = refs(m), rc = all.filter((r) => r.kind === 'rc'), see = (list) => { asked.length = 0; ctx.ST.multi = list; multiProps(); return asked[0] || null; };
  eq(see(rc.slice(0, 2)), [2, 1], 'two columns of one phase: the field, with that phase'); eq(see(rc), [3, null], 'of two phases: it varies'); eq(see([...rc.slice(2), ...all.filter((r) => r.kind === 'stair' || r.kind === 'member')]), [3, 2], 'with a stair and a beam of the same phase');
  eq(see([rc[0], all.find((r) => r.kind === 'member')]), [2, null], 'a column and a beam of another phase'); eq(see([{ kind: 'conn', id: 'j1' }, { kind: 'conn', id: 'j2' }]), null, 'connections alone have none of their own');
  m.change('x', (tx) => tx.setPhaseOf(rc, 2)); eq(m.state.rc.elements.map((e) => e.phase), [2, 2, 2], 'one step puts them all there'); m.undo(); eq(m.state.rc.elements.map((e) => e.phase), [1, 1, 2], 'one undo brings them back');
}

// the messages: what changed, and what could not move
{
  const said = [], m = fresh((tx) => { for (const e of [COL(0, 1), COL(4000, 1)]) tx.addRc(e); tx.addStair({ x: 0, y: 0, z: 0, dir: 0, rise: 3000 }); tx.addMember(BEAM(0)); tx.addMember(BEAM(3000)); tx.addFooting({ x: 0, y: 0, top: 0, L: 1500, B: 1500, H: 400 }); });
  const xf = mountXf({ print: (s) => said.push(s), edit: (l, f) => { const r = m.change(l, f); return r === undefined ? true : r; }, setSelection() {}, setTool() {}, field: () => [], numIn: () => new Node('input'), selectIn: () => new Node('select'), ROW_START: '', mm: String, awaitMember() {}, settings: { conns: true }, get model() { return m; } });
  const what = (c) => { try { return xf.whatText(c); } catch { return 'threw'; } };
  eq([{ members: 1 }, { members: 2, footings: 1 }, { rc: 1 }, { stairs: 1 }, { members: 2, footings: 1, stairs: 1, rc: 3 }, {}].map(what), ['1 member', '2 members and 1 footing', '1 concrete element', '1 stair', '2 members, 1 footing, 1 stair and 3 concrete elements', ''], 'names every kind');
  eq(Ph.countKinds?.([...refs(m), { kind: 'conn', id: 'j1' }, { kind: 'picture', id: 'p1' }]), { members: 2, footings: 1, stairs: 1, rc: 2 }, 'counted from the selection');
  const all = refs(m), rc = all.filter((r) => r.kind === 'rc'), go = (r, keep = false) => { said.length = 0; const was = m.version; xf.runXf(r, moveXf(1000, 0, 0), keep, { kind: 'move', d: [1000, 0, 0] }); return [said.join('|'), m.version !== was]; };
  const m0 = m.state.rc.elements.length; eq(go(rc), ['Moved 2 concrete elements by x 1000, y 0, z 0 mm. Ctrl+Z undoes it.', true], 'concrete alone moves (test-detailcraft-rc-move.mjs)'); eq(go(rc, true), ['Copied 2 concrete elements x 1000, y 0, z 0 mm away. Ctrl+Z undoes it.', true], 'and is copied'); eq(m.state.rc.elements.length, m0 + 2, 'two more'); m.undo(); m.undo();
  const [t2, did] = go(all.filter((r) => r.kind !== 'member')); ok(did && t2.startsWith('Moved 1 footing, 1 stair and 2 concrete elements by x 1000, y 0, z 0 mm. '), 'a footing, a stair and the concrete move together: ' + t2); eq(m.state.rc.elements.map((e) => e.x), [1000, 5000], 'the columns went once');
  eq(go(all.filter((r) => r.kind === 'member'))[0].startsWith('Moved 2 members by x 1000, y 0, z 0 mm. '), true, 'steel reads as it did'); ok(!said[0].includes('concrete'), 'with nothing more');
  ok(xf.xfBlock(rc).length > 0 && xf.xfBlock(all).length > 0, 'concrete has the form to move, alone or with the rest'); eq(xf.xfBlock([{ kind: 'conn', id: 'j1' }]).length, 0, 'a connection has none');
  for (const l of ['es-MX', 'es-ES']) { I.init({ strings: words(l), fallback: words('en') }); ok(/^2 (elementos de concreto|elementos de hormigón)$/.test(what({ rc: 2 })) && !/^\S+$/.test(go(rc)[0]) && !/stayed/.test(go(rc)[0]), 'in ' + l); } I.init({ strings: words('en') });
}

// the workbook of a project with no steel
{
  const look = (m) => { const built = build(m.state), rcb = Rd.rcBuild(m.state); built.rc = rcb; const marks = Mk.markParts(built, {}), schedule = Rd.mergeSchedule(Rb.bendingSchedule(m.state.footings), rcb); return { model: m, built, marks, schedule, rcb }; };
  const save = async (m) => { const said = [], files = [], L = look(m); await mountExports({ ...L, print: (s) => said.push(s), safeName: () => 'P', download: async (n, b) => { files.push([n, b.size > 1000]); return true; }, nestResult: () => Ns.nestBars(Ns.piecesFromMarks(L.marks)), ask() {}, settings: { dims: null } }).exportXlsx(); return [files, said.join('|'), L]; };
  const [files, said, L] = await save(fresh((tx) => { tx.addPhase('Up'); tx.addFooting({ x: 0, y: 0, top: 0, L: 1500, B: 1500, H: 400 }); tx.addRc(COL(0, 2)); }));
  eq([files, said], [[['P lists.xlsx', true]], 'Workbook downloaded (1 list).'], 'footings and concrete only: saved');
  const sheets = Lx.listSheets({ state: L.model.state, built: L.built, marks: L.marks, schedule: L.schedule, nest: Ns.nestBars(Ns.piecesFromMarks(L.marks)) }), kg = L.schedule.rows.reduce((s, r) => s + r.totalWeight, 0);
  eq(sheets.map((s) => s.name), ['Weight by phase', 'Notes'], 'the weights by phase and the notes'); ok(Math.abs(sheets[0].rows.at(-1).at(-1) - kg) < 0.06 && kg > 100, 'with the bars of the bending schedule');
  const sheet = { type: { ...Ms.SHEET_EXAMPLE }, ...Ms.MESH_EXAMPLE }; eq((await save(fresh((tx) => tx.addRc(SLAB(1, { mesh: { bottom: sheet, top: sheet } })))))[0].length, 1, 'a slab of welded mesh too: its notes tell the weight');
  eq((await save(fresh(() => {}))).slice(0, 2), [[], 'Nothing to export yet.'], 'an empty model: nothing, as before'); eq((await save(fresh((tx) => tx.addMember(BEAM(0)))))[0].length, 1, 'steel as before');
}

console.log(`phase-pieces: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
