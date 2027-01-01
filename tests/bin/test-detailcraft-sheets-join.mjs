#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-sheets-join.mjs — where the sheets in the IFC file, the sheets in the clash check and the mesh of slabs by points meet the rest of the app: one key for a piece in all of them, an issue that finds its surface, the
 * versions of files and copies, the copy for an older build, the rules on the screen, the mesh of a slab by points in its panel, and the words. Invented examples only.
 *   node bin/test-detailcraft-sheets-join.mjs [--build dev]
 */
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { Node } from './small-page.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), arg = (k) => { const i = process.argv.indexOf(k); return i < 0 ? null : process.argv[i + 1]; };
const APP = process.env.DETAILCRAFT_APP || path.join(ROOT, 'public_html/assets/apps/detailcraft', arg('--build') || 'dev'), load = (f) => import(pathToFileURL(path.join(APP, f)).href), I = await load('i18n.js'), t = I.t;
const LANGS = ['en', 'es-MX', 'es-ES'], words = Object.fromEntries(LANGS.map((l) => [l, JSON.parse(fs.readFileSync(path.join(APP, 'lang', l + '.json'), 'utf8'))])); I.init({ strings: words.en });
let pass = 0, fail = 0;
const say = (v) => String(typeof v === 'string' ? v : JSON.stringify(v)).slice(0, 500), ok = (c, m, x = '') => { if (c) pass++; else { fail++; console.log('FAIL ' + m + (x === '' ? '' : ' — ' + say(x))); } };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m, say(a) + ' vs ' + say(b)), part = async (name, fn) => { try { await fn(); } catch (e) { ok(false, name + ': ' + String(e.stack).split('\n').slice(0, 5).join(' | ')); } };
const Md = await load('model.js'), { build } = await load('build.js'), { putGen } = await load('gen-make.js'), { coversMade } = await load('cover/cover-build.js'), { putSheets } = await load('cover/form-sheets.js'), Rd = await load('rc-detail.js'), Ds = await load('cover/deck-supports.js'), Ci = await load('cover/cover-ifc.js'), { ourPieces } = await load('clash-mesh.js'), Ru = await load('clash-rules.js'), { writeIfc, guidFor, guidSeed } = await load('ifc.js'), Mk = await load('marks.js'), Rb = await load('rebar.js'), Bf = await load('bcf-from.js'), Cl = await load('clipboard.js'), Ol = await load('older-copy.js'), Lv = await load('live.js'), Rc = await load('rc-ui.js'), Cf = await load('clash-follow-ui.js');
const L6 = [[0, 0], [6000, 0], [6000, 2000], [4000, 2000], [4000, 4000], [0, 4000]], MESH = { type: { dL: 8, dC: 8, pL: 200, pC: 200, length: 4800, width: 2400 } }, SLAB = { kind: 'slab', x: 0, y: 0, z: 3000, t: 150, outline: L6, cover: { top: 25, bot: 25 } };
const look = (m) => { const b = build(m.state); b.covers = coversMade(m.state, b); b.rc = Rd.rcBuild(m.state); return b; }, fresh = (fn) => { const m = new Md.Model({ ...Md.starterState('Job'), uid: '0123456789abcdef' }); if (fn) m.change('a', fn); return m; }, version = (m) => JSON.parse(m.toJSON()).version, slabs = (m) => m.state.rc.elements;
const hall = (more) => fresh((tx) => { const id = putGen(tx, { rec: { kind: 'portal', bays: '2x6000', ends: 'both' }, tr: I.t }).id; putSheets(tx, id, { on: { roof: true, side: true, end: true }, trims: true, gutters: true, fields: { t: 0.5 } }); more?.(tx); });

const decked = (m, k) => { const w = Ds.deckFor(m.state, look(m), slabs(m)[k].id, { shape: 'C3' }); m.change('deck', (tx) => tx.addCover(w)); return m; };
await part('one key for a piece', () => {
  const m = decked(hall((tx) => { tx.addRc({ ...SLAB, meshPts: true, mesh: { bottom: MESH } }); tx.addRc({ kind: 'slab', x: 40000, y: 0, z: 3000, L: 6000, B: 6000, t: 150 }); }), 1), b = look(m), marks = Mk.markParts(b), base = guidSeed(m.state);
  const txt = writeIfc(m.state, b, marks, Rd.mergeSchedule(Rb.bendingSchedule([]), b.rc), { now: new Date(0) }), ids = (re) => [...txt.matchAll(re)].map((x) => x[1]).sort(), file = ids(/IFC(?:COVERING|PIPESEGMENT|PLATE)\('([^']{22})',\$,[^;]*?'(?:ROOF SHEET|WALL SHEET|SKYLIGHT SHEET|STEEL DECK|TRIM|GUTTER|DOWNSPOUT)'/g);
  const mine = ourPieces(m.state, b).list.filter((p) => p.ref.kind === 'cover'), keys = Ci.coverKeys(m.state, b); eq(mine.map((p) => p.guid).sort(), file, 'the clash check and the IFC file name the same pieces'); eq(keys.map(([k]) => guidFor(base + k)).sort(), file, 'and so does the list of keys'); ok(file.length > 60 && new Set(file).size === file.length, 'many, each once', file.length);
  eq(Ci.coverParts({ state: m.state, built: b }), file.length, 'the count that is said'); const I2 = Bf.idsOf(m, b); ok(mine.every((p) => { const r = I2.refOf(p.guid); return r?.ref?.kind === 'cover' && r.id === p.ref.id; }), 'an issue about one finds its surface'); ok(ids(/IFCGROUP\('([^']{22})'/g).every((g) => I2.refOf(g)?.kind === 'cover'), 'and one about its group');
  const wire = ourPieces(m.state, b).list.filter((p) => p.key.startsWith('rcmesh')); ok(wire.length > 1 && wire.every((p) => I2.refOf(p.guid)?.kind === 'rc' && txt.includes(p.guid)), 'mesh is not in the file: an issue about it names its slab');
});

await part('versions', () => {
  const m = fresh((tx) => tx.addRc(SLAB)), bare = m.toJSON(), was = version(m); eq([Md.VERSION_LAY, Md.VERSION_LAST >= 75, Md.NOT_HERE.includes(74) || Md.VERSION_LAST > 75], [75, true, true], 'the number of this step'); ok(was < 73, 'a slab by points with bars keeps its number', was);
  const id = slabs(m)[0].id; m.change('mesh', (tx) => tx.updateRc(id, { mesh: { bottom: MESH }, meshPts: true })); eq(version(m), 75, 'mesh laid by points: 75'); const back = new Md.Model(Md.readModel(m.toJSON()).state); eq(back.toJSON(), m.toJSON(), 'read and written, the same'); ok(slabs(back)[0].meshPts === true, 'still laid');
  m.change('bars', (tx) => tx.updateRc(id, { mesh: { bottom: null } })); eq([version(m), 'meshPts' in slabs(m)[0]], [was, false], 'bars again: its old number, and nothing is left of it'); m.undo(); m.undo(); eq(m.toJSON(), bare, 'undone, every byte');
  let why = ''; try { m.change('x', (tx) => tx.updateRc(id, { mesh: { bottom: MESH } })); } catch (e) { why = e.message; } eq(why, t('rc.draw.err.outline-mesh'), 'mesh alone is refused with the way to lay it');
  const half = new Md.Model({ ...m.state, rc: { ...m.state.rc, elements: [{ ...slabs(m)[0], mesh: { bottom: MESH } }] } }); ok(version(half) < 73 && !Rd.rcBuild(half.state).items[0].res.info.mesh, 'an old record with an outline and mesh keeps its number and its bars', version(half));
  const rules = (list) => { const q = hall(), v = version(q); q.change('r', (tx) => Ru.setRules(tx, list(q))); return [v, version(q), q]; }; { const [v, now] = rules((q) => Ru.firstRules(q.state)); eq(now, v, 'the rules to start with are not written'); } { const [, now, q] = rules(() => [...Ru.DEFAULT_RULES, ...Ru.COVER_RULES].slice(1)); eq(now, 75, 'a written rule about sheets: 75'); eq(new Md.Model(Md.readModel(q.toJSON()).state).state.clashRules.length, Ru.DEFAULT_RULES.length + Ru.COVER_RULES.length - 1, 'all of them come back'); }
  ok(Lv.SCHEMA >= 71, 'a build that does not know it is not let in to a live session', Lv.SCHEMA); for (const v of Md.NOT_HERE.filter((n) => n > 70)) { let no = false; try { Md.readModel(JSON.stringify({ ...JSON.parse(bare), version: v })); } catch { no = true; } ok(no, 'a file ' + v + ' is refused'); }
});

await part('copy and paste', () => {
  const m = fresh((tx) => { tx.addRc({ ...SLAB, mesh: { bottom: MESH }, meshPts: true }); tx.addRc({ ...SLAB, y: 20000 }); }), [a, b] = slabs(m), copy = (e) => { const c = Cl.copyClip(m.state, [{ kind: 'rc', id: e.id }]); return c?.clip || c; }, c = copy(a), to = fresh();
  eq([c.version, copy(b).version < 11], [Cl.CLIP_LAY, true], 'the number of the copy'); to.change('p', (tx) => { Cl.pasteInto(tx, Cl.readClip(JSON.stringify(c))); return true; }); ok(slabs(to)[0].meshPts && version(to) === 75, 'pasted with its mesh laid'); let why = ''; try { Cl.readClip(JSON.stringify({ ...c, version: 11 })); } catch (e) { why = e.message; } if (Cl.CLIP_NOT_HERE?.includes(11)) eq(why, t('clip.err.newer'), 'one of the other branch is refused');
});

await part('a copy for an older build', () => {
  const m = hall((tx) => Ru.setRules(tx, [...Ru.DEFAULT_RULES, ...Ru.COVER_RULES].slice(1))), b = look(m), r = Ol.olderModel(m, { built: b, marks: Mk.markParts(b) }); ok(!r.why && !r.model.state.covers, 'the surfaces stay out', r.why); eq(r.model.state.clashRules, Ru.DEFAULT_RULES.slice(1).map((q) => ({ ...q })), 'and the rules that name them'); ok(version(r.model) < 66, 'an old number', version(r.model));
});

await part('the rules on the screen', () => {
  const show = (m) => { const ST = { model: m, built: look(m), reportTab: 'clashes' }, ctx = { ST, root: document.body, print() {}, renderReport() {}, hiddenPhases: new Set(), author: () => '', numIn: () => new Node('input'), edit: (l, fn) => { m.change(l, fn); return true; } }, ui = Cf.mountClashFollow(ctx), root = new Node('div'); root.append(...ui.panel()); return { root, again: () => root.replaceChildren(...ui.panel()), lists: () => [...root.querySelectorAll('[data-rule-b]')].map((s) => [...s.querySelectorAll('option')].map((o) => o.value)) }; };
  const plain = show(fresh((tx) => tx.addRc(SLAB))); ok(plain.lists().length && plain.lists().every((l) => !l.includes('sheeting')), 'without sheets nobody is asked about them'); eq(plain.root.querySelector('[data-rule-cover]'), null, 'and there is no button for them');
  const m = hall(), q = show(m); ok(q.lists().every((l) => Ru.COVER_GROUPS.every((g) => l.includes(g))), 'with sheets their four groups are in the lists'); eq(q.root.querySelector('[data-rule-cover]'), null, 'the first rules have them'); ok(q.root.textContent.includes(t('clash.group.sheeting')), 'in words');
  m.change('own', (tx) => Ru.setRules(tx, Ru.DEFAULT_RULES.slice(0, 3))); q.again(); const b = q.root.querySelector('[data-rule-cover]'); ok(b, 'a project with rules of its own gets the button'); b.click(); eq(m.state.clashRules.length, 3 + Ru.COVER_RULES.length, 'which adds them'); q.again(); eq(q.root.querySelector('[data-rule-cover]'), null, 'once');
});

await part('mesh in the panel of a slab by points', () => {
  const panel = (m, id) => { const boxes = {}, edits = [], root = new Node('div'); let rb; const again = () => { rb = Rd.rcBuild(m.state); }, mark = (k, v, set) => { boxes[k] = { v, set }; const n = new Node('input'); n.setAttribute('id', k); return n; }; again();
    const ui = Rc.mountRc({ getModel: () => m, rb: () => rb, schedule: () => Rd.mergeSchedule(Rb.bendingSchedule([]), rb), edit: (l, fn) => { edits.push(l); let r; m.change(l, (tx) => { r = fn(tx); return true; }); again(); show(); return r ?? true; }, print() {}, select() {}, rerender() {}, barLabel: String, shapeCode: String, numIn: (v, set, o) => mark(o?.id, v, set), textIn: (v, set, o) => mark(o?.id, v, set), selectIn: (l, v, set, o) => mark(o?.id, v, set), check: (v, set, o) => mark(o?.id, v, set), field: (l, x) => { const b = new Node('label'); b.append(l); return [b, x]; }, deleteSelection() {}, phase: () => 1 });
    const show = () => { for (const k of Object.keys(boxes)) delete boxes[k]; root.replaceChildren(...[ui.props(slabs(m).find((e) => e.id === id))].flat(9).filter(Boolean)); }; show(); return { boxes, root, edits }; };
  const m = fresh((tx) => tx.addRc(SLAB)), id = slabs(m)[0].id, P = panel(m, id); ok(P.boxes['dc-rc-mesh-bottom-mode']?.v === 'bars' && P.boxes['dc-rc-mesh-top-mode'], 'both layers can have mesh', Object.keys(P.boxes).filter((k) => /mesh/.test(k)));
  P.boxes['dc-rc-mesh-bottom-mode'].set('mesh'); eq([slabs(m)[0].meshPts, !!slabs(m)[0].mesh.bottom], [true, true], 'Mesh lays it, in one step'); const plan = P.root.querySelector('[data-rc-mesh-plan]'); ok(plan, 'its plan is there'); const shapes = [...plan.walk()].filter((n) => n.tagName === 'PATH').map((n) => n.getAttribute('d')); eq(shapes.length, 1 + Rd.rcBuild(m.state).items[0].res.info.mesh[0].pieces.length, 'the outline of the slab and of each piece'); eq(shapes[0].split('L').length, 6, 'with its six corners');
  P.boxes['dc-rc-mesh-bottom-length'].set(6000); eq([slabs(m)[0].mesh.bottom.type.length, slabs(m)[0].meshPts], [6000, true], 'its fields change it'); P.boxes['dc-rc-mesh-bottom-mode'].set('bars'); ok(!slabs(m)[0].mesh && !slabs(m)[0].meshPts, 'Bars takes it off');
  const old = new Md.Model({ ...m.state, rc: { ...m.state.rc, elements: [{ ...slabs(m)[0], mesh: { bottom: MESH } }] } }), Q = panel(old, id), b = Q.root.querySelector('[data-rc-mesh-lay]'); ok(b && Q.root.textContent.includes(t('rc.chk.outline-mesh')), 'an old record says that its mesh is not laid, with a button'); eq(Q.root.querySelector('[data-rc-mesh-plan]'), null, 'no plan'); b?.click(); eq([slabs(old)[0].meshPts, Q.edits], [true, [t('rc.mesh.lay-points')]], 'the button lays it'); ok(Q.root.querySelector('[data-rc-mesh-plan]'), 'and there is its plan');
  const d = decked(fresh((tx) => tx.addRc(SLAB)), 0), D = panel(d, slabs(d)[0].id); ok(D.root.querySelector('[data-rc-mesh-deck]') && !D.boxes['dc-rc-mesh-bottom-mode'] && D.boxes['dc-rc-mesh-top-mode'], 'over steel deck only the top layer takes mesh, and it says why');
  const w = fresh((tx) => tx.addRc({ kind: 'wall', a: [0, 0], b: [5000, 0], z0: 0, z1: 3000, t: 200, tops: [3000, 4000] })), W = panel(w, slabs(w)[0].id); ok(!Object.keys(W.boxes).some((k) => /rc-mesh/.test(k)), 'a wall with a sloped top is offered none, as before');
});

await part('words', () => {
  const keys = ['clash.rule.add-cover', 'clash.through', ...Ru.COVER_GROUPS.map((g) => 'clash.group.' + g), ...['covers', 'deck-solid', 'level-covers'].map((k) => 'ifcout.note.' + k), 'ifcimp.rep.covers', 'ifcimp.cover.points', ...['version', 'record', 'twice'].map((k) => 'ifcimp.why.cover-' + k), 'usd.steel.not_in.sheets', 'rc.mesh.lay-points', ...['cut-edge', 'sliver', 'deck-bottom', 'deck-low'].map((k) => 'rc.chk.mesh-' + k), 'rc.chk.outline-mesh'];
  for (const l of LANGS) { eq(keys.filter((k) => !words[l][k]), [], 'every word is in ' + l); for (const k of keys) { const v = words[l][k], forms = typeof v === 'string' ? [v] : [v.one, v.other], need = (s) => (s.match(/\{\w+\}/g) || []).sort().join(), en = words.en[k]; ok(forms.every((s) => need(s) === need(typeof en === 'string' ? en : en.other)), l + ' ' + k + ' has the same places to fill', forms); } } eq(keys.filter((k) => !words.en['@context'][k] && k !== 'rc.chk.outline-mesh'), [], 'and its context');
});

console.log(`test-detailcraft-sheets-join: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
