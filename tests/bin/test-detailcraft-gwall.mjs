#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-gwall.mjs — generic walls (gwall.js): shapes with volumes by hand, what is refused, the file, dividing, moving, copying, groups, phases, two windows at once, versions, the older copy, the pointer. Invented examples only.
 *   node bin/test-detailcraft-gwall.mjs [--build dev]
 */
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), arg = (k) => { const i = process.argv.indexOf(k); return i < 0 ? null : process.argv[i + 1]; };
const APP = process.env.DETAILCRAFT_APP || path.join(ROOT, 'public_html/assets/apps/detailcraft', arg('--build') || 'dev'), load = (f) => import(pathToFileURL(path.join(APP, f)).href), I = await load('i18n.js'), t = I.t;
const words = JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')); I.init({ strings: words });
process.env.HISTORY_VERIFY = '1';
let pass = 0, fail = 0;
const say = (v) => String(typeof v === 'string' ? v : JSON.stringify(v)).slice(0, 600), ok = (c, m, x = '') => { if (c) pass++; else { fail++; console.log('FAIL ' + m + (x === '' ? '' : ' — ' + say(x))); } };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m, say(a) + ' vs ' + say(b)), near = (a, b, m, tol = 1e-6) => ok(Math.abs(a - b) <= tol, m, `${a} vs ${b}`);
const thrown = (f) => { try { f(); return null; } catch (e) { return e.message; } };
const part = async (name, fn) => { try { await fn(); } catch (e) { ok(false, name + ': ' + String(e.stack).split('\n').slice(0, 4).join(' | ')); } };
const copy = (x) => JSON.parse(JSON.stringify(x));
const Md = await load('model.js'), Gw = await load('gwall.js'), Bu = await load('build.js'), Mk = await load('marks.js'), Rd = await load('rc-detail.js');
const WALL = (o = {}) => ({ type: 'existing', a: [0, 0], b: [4000, 0], z0: 0, z1: 3000, t: 100, ...o });
/** Of a closed body: what it holds, in m3, and whether every edge is used once each way. */
function held(w, tol = 0.5) {
  const { pos, idx } = Gw.meshOf(w, tol), P = (i) => pos.slice(3 * i, 3 * i + 3), e = new Map(); let v = 0;
  for (let i = 0; i < idx.length; i += 3) { const [a, b, c] = [0, 1, 2].map((k) => P(idx[i + k])); v += a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0]); for (let k = 0; k < 3; k++) { const p = idx[i + k], q = idx[i + (k + 1) % 3]; e.set(p + '>' + q, (e.get(p + '>' + q) || 0) + 1); } }
  return { m3: v / 6e9, closed: [...e].every(([k, n]) => n === 1 && e.get(k.split('>').reverse().join('>')) === 1) };
}
const Ge = await load('gwall-edit.js'), Gr = await load('groups.js'), Cl = await load('clipboard.js'), Ar = await load('array.js'), Lv = await load('live.js'), T = await load('transform.js'), Ol = await load('older-copy.js'), Pu = await load('phase-use.js'), Rt = await load('central-rights.js'), Vh = await load('view-hidden.js');
const Di = await load('cmp-diff.js'), Me = await load('cmp-merge.js'), Ba = await load('ver-back.js'), Wo = await load('cmp-words.js'), Zo = await load('zones.js');
const reopen = (m) => { const n = new Md.Model(), r = n.load(m.toJSON()); return Object.assign(n, { said: r.warnings }); };
const madeOf = (state) => { const built = Bu.build(state), marks = Mk.markParts(built); marks.footingMark = Mk.markFootings(state.footings); return { state, built, marks }; };
function site() {
  const m = new Md.Model({ ...Md.emptyState('Hall'), uid: '0123456789abcdef' }), id = {};
  m.change('made', (tx) => { id.a = tx.addMember({ type: 'column', profile: 'W12x50', start: [0, 0, 0], end: [0, 0, 4000] }); id.b = tx.addMember({ type: 'beam', profile: 'W16x26', start: [0, 0, 4000], end: [6000, 0, 4000] }); id.f = tx.addFooting({ x: 0, y: 0, top: 0, L: 1500, B: 1500, H: 400 }); id.r = tx.addRc({ kind: 'column', name: 'C-1', x: 12000, y: 0, z0: 0, z1: 4000, w: 400, d: 400 }); });
  return { m, id };
}
const add = (m, ...l) => { let ids; m.change('w', (tx) => { ids = l.map((x) => tx.addGeneric(x)); }); return ids; }, of = (m, id) => m.state.genericWalls?.find((w) => w.id === id), W = (id) => ({ kind: 'gwall', id });

await part('shapes, by hand', () => {
  const v = (o, m3, what, tol = 1e-9) => { const r = Gw.checkGeneric(WALL(o)); ok(r.ok, what + ': is a wall', r); if (!r.ok) return; const h = held(r.w); ok(h.closed, what + ': closed'); near(h.m3, m3, what + ': m3', tol); return r.w; };
  v({}, 1.2, '4 x 3 x 0.1');
  v({ side: 'left' }, 1.2, 'to a side');
  v({ tops: [3000, 2000], z1: undefined }, 1.0, 'sloped: 4 x 2.5 x 0.1');
  v({ tops: [3000, 2000], open: [{ kind: 'door', at: 500, sill: 0, w: 900, h: 2000 }, { kind: 'window', at: 2000, sill: 900, w: 1000, h: 900 }] }, 0.73, 'less 0.9 x 2 x 0.1 and 1 x 0.9 x 0.1');
  v({ tops: [3000, 3000, 2000, 3500] }, 1.3, 'with a peak: 4 x 3.25 x 0.1');
  // an arc: 4000 between its ends, 1000 deep: R = (2000^2 + 1000^2) / 2000 = 2500, half its angle asin(0.8)
  const L = 2 * 2500 * Math.asin(0.8), arc = v({ rise: 1000 }, L * 3 * 0.1 / 1000, 'an arc: its length x 3 x 0.1', 1e-3); near(Gw.geoOf(arc).L, 4636.476, 'its length', 1e-3); near(Gw.radiusOf(arc), 2500, 'its radius');
  // the body to the outside of it: the middle at R 2550
  const out = v({ rise: 1000, side: 'left' }, 2 * 2550 * Math.asin(0.8) * 3 * 0.1 / 1000, 'to its outside', 1e-3); near(Gw.geoOf(out).L, 2 * 2550 * Math.asin(0.8), 'is longer'); near(Gw.radiusOf(out), 2500, 'the clicked line is the same');
  v({ rise: 1000, tops: [3000, 2000], open: [{ kind: 'door', at: 1000, sill: 0, w: 900, h: 2000 }] }, (L * 2.5 / 1000 - 1.8) * 0.1, 'an arc with a slope and a door', 1e-3);
  for (const s of [0, 700, L / 2, L]) { const p = Gw.pointAt(arc, s, 30), q = Gw.sOf(arc, p); near(q.s, s, 'there and back', 1e-6); near(q.off, 30, 'and beside it', 1e-6); }
});

await part('what is not a wall', () => {
  const why = (o) => Gw.checkGeneric(WALL(o)).why, keys = new Set();
  eq([why({ t: 5 }), why({ t: 2001 }), why({ b: [50, 0] }), why({ z1: 50 }), why({ z1: 70000 }), why({ rise: 2000 }), why({ a: [0, NaN] }), why({ tops: [3000, 50] }), why({ rise: 1990, side: 'right', t: 2000, b: [2000, 0] })], ['t', 't', 'short', 'height', 'tall', 'half', 'what', 'top-low', 'half'], 'and why');
  eq([why({ z1: 1e9 }), why({ tops: [3000, 1e9] }), why({ z0: 1e9, z1: 1e9 + 3000 }), why({ z1: 'x' }), why({ z1: Infinity })], ['tall', 'tall', 'far', 'what', 'what'], 'a number that is far too large is told as that');
  eq(why({ open: [{ kind: 'door', at: 0, sill: 0, w: 900, h: 2000 }] }), 'fit', 'an opening at its end'); eq(why({ open: [{ kind: 'door', at: 3100, sill: 0, w: 900, h: 2000 }] }), 'fit', 'and past it'); eq(why({ open: [{ kind: 'door', at: 500, sill: 0, w: 900, h: 2951 }] }), 'fit', 'and too high'); eq(why({ open: [{ kind: 'door', at: 500, sill: 0, w: 900, h: 2950 }] }), undefined, '50 under the top is enough');
  eq(why({ open: [{ kind: 'door', at: 500, sill: 0, w: 900, h: 2000 }, { kind: 'door', at: 1440, sill: 0, w: 900, h: 2000 }] }), 'fit', 'two that are 40 apart');
  for (const w of ['what', 't', 'short', 'height', 'tall', 'most', 'fit', 'tops', 'top-low', 'peak-at', 'peak-low', 'steep', 'vertical', 'radius', 'inner', 'half', 'line', 'large', 'overlap', 'gone', 'many', 'far']) keys.add(Ge.sayWhy({ why: w })[0]); for (const w of ['short', 'opening', 'peak']) keys.add(Ge.sayWhy({ why: w }, true)[0]);
  eq([...keys].filter((k) => !(k in words)), [], 'each refusal has its words'); eq(Gw.cleanGeneric({ ...WALL(), type: '<b>', name: 'x\u202ey\n', extra: 1 }), { type: 'other', name: 'x y', a: [0, 0], b: [4000, 0], z0: 0, z1: 3000, t: 100 }, 'only what is known of an untrusted one');
});

await part('the record and the file', () => {
  const S = site(), { m } = S, before = m.toJSON(), v = JSON.parse(before).version, now = () => JSON.parse(m.toJSON()).version;
  ok(!before.includes('genericWalls'), 'a model without them does not know them'); const [w] = add(m, WALL({ name: 'Old wall' })); eq(of(m, w), { id: w, phase: 1, no: 1, type: 'existing', name: 'Old wall', a: [0, 0], b: [4000, 0], z0: 0, z1: 3000, t: 100 }, 'the record'); eq(now(), Md.VERSION_GENERIC, 'the file asks for a build that knows them'); eq([Md.VERSION_GENERIC, Md.VERSION_LAST >= 63], [63, true], 'version 63');
  const n = reopen(m); eq(n.said, [], 'opened without a word'); eq(n.state.genericWalls, m.state.genericWalls, 'as it was');
  m.change('x', (tx) => tx.updateGeneric(w, { t: 200, open: [{ kind: 'door', at: 1000, sill: 0, w: 900, h: 2100 }] })); eq([of(m, w).t, of(m, w).open.length, of(m, w).name], [200, 1, 'Old wall'], 'changed'); eq(thrown(() => m.change('x', (tx) => tx.updateGeneric(w, { b: [1500, 0] }))), t('gwall.err.fit', { n: 1 }), 'an opening that no longer fits stops it'); eq(of(m, w).b, [4000, 0], 'and nothing changed');
  eq(thrown(() => m.change('x', (tx) => tx.updateGeneric('c99', { t: 1 }))), t('gwall.err.gone'), 'one that is gone'); eq(thrown(() => m.change('x', (tx) => tx.addGeneric(WALL({ t: 1 })))), t('gwall.err.t', { min: 10, max: 2000 }), 'too thin');
  m.change('x', (tx) => tx.removeGeneric([w])); ok(!('genericWalls' in m.state), 'the last one takes the list with it'); eq(now(), v, 'and the version'); for (let i = 0; i < 3; i++) m.undo(); eq(m.toJSON(), before, 'undone: the very same file');
  const j = JSON.parse(before); j.genericWalls = [{ id: 'c1', ...WALL() }, { id: 'c1', ...WALL({ a: [0, 9000], b: [4000, 9000] }) }, { id: 'c3', ...WALL({ t: -1 }) }, 7]; const r = Md.readModel(j); eq(r.state.genericWalls.length, 2, 'of a spoiled file, what can be read'); ok(new Set(r.state.genericWalls.map((x) => x.id)).size === 2, 'each with its own id'); ok(r.warnings.includes(t('model.warn.gwall', { n: 2 })), 'and it is said', r.warnings);
  m.change('x', (tx) => { tx.addGeneric(WALL()); for (let i = 1; i < 2000; i++) tx.addGeneric(WALL({ a: [0, 500 * i], b: [4000, 500 * i] })); }); eq(thrown(() => m.change('x', (tx) => tx.addGeneric(WALL()))), t('gwall.err.many', { n: 2000 }), '2000 and no more');
});

await part('a short number to call it by', () => {
  // a file that is opened gives new things ids of 16 digits (model.js takeIdBlock): the name has to stay short, also there
  const { m } = site(), says = (w, s = m.state) => Gw.nameOf(w, t, s.genericWalls), said = (n) => t('gwall.name.n', { n, type: t('gwall.type.existing') }), [a, b] = add(m, WALL(), WALL({ a: [0, 9000], b: [4000, 9000] })), n = reopen(m); let c;
  n.change('x', (tx) => { tx.s.seq = 5169253386813441; c = tx.addGeneric(WALL({ a: [0, 20000], b: [4000, 20000] })); }); ok(c.length > 12, 'an id with many digits', c);
  eq(n.state.genericWalls.map((w) => says(w, n.state)), ['1', '2', '3'].map(said), 'one, two, three'); n.change('x', (tx) => tx.removeGeneric([b])); eq(n.state.genericWalls.map((w) => says(w, n.state)), ['1', '3'].map(said), 'the rest keep theirs when one goes');
  let r; n.change('x', (tx) => { r = tx.splitGeneric(a, 2000); }); eq(r.ids.map((i) => of(n, i).no), [1, 4], 'the second part gets the next one'); n.change('x', (tx) => tx.updateGeneric(a, { t: 200 })); eq(of(n, a).no, 1, 'a change leaves it');
  const old = JSON.parse(m.toJSON()); for (const w of old.genericWalls) delete w.no; eq(Md.readModel(old).state.genericWalls.map((w) => w.no), [1, 2], 'a file without them gets them');
  const twins = { genericWalls: [{ id: 'c1', no: 1, type: 'existing' }, { id: 'c9', no: 1, type: 'existing' }] }; eq(twins.genericWalls.map((w) => says(w, twins)), [said('1'), said('1 (2)')], 'two of one number are told apart'); eq(Gw.cleanGeneric(WALL({ no: 'x' })).no, undefined, 'only a number is one');
});

await part('what is said when it is pasted', async () => {
  const had = globalThis.document; globalThis.document = { addEventListener() {} }; let said = '';
  try {
    const { mountClipboard } = await load('clipboard-ui.js'), { m } = site(), [w] = add(m, WALL()), refs = [W(w)], clip = Cl.readClip(copy(Cl.copyClip(m.state, refs).clip)), edit = (label, fn) => m.change(label, fn);
    const ui = mountClipboard({ ui: {}, selected: () => refs, print: (s) => { said = s; }, edit, renderBar() {}, setTool() {}, setSelection() {}, deleteRefs() {}, mm: String, model: m, settings: { conns: true, offset: [500, 0, 0] }, tool: 'select' }), one = t('app.count.gwall', { n: 1 });
    ui.pasteClipAt(clip, [0, 5000, 0], 'at', { node: 'A/1' }); ok(said.includes(one), 'at a point', said); ui.pasteClipAt(clip, [0, 0, 0], 'in-place'); ok(said.includes(one), 'in the same place', said); ui.duplicate(); ok(said.includes(one), 'duplicated', said); eq(m.state.genericWalls.map((q) => q.no), [1, 2, 3, 4], 'each with its own number');
  } finally { if (had === undefined) delete globalThis.document; else globalThis.document = had; }
});

await part('found in the search box', async () => {
  const F = await load('find-box.js'), { m } = site(), ids = add(m, WALL({ type: 'facade', name: 'Glass facade, by others' }), WALL({ a: [0, 5000], b: [4000, 5000] }), WALL({ type: 'other', a: [0, 6000], b: [4000, 6000] }), WALL({ type: 'facade', a: [0, 7000], b: [4000, 7000] })), look = (s, text) => { const r = F.find(F.indexOf(s), text); return [r.refs.map((q) => q.id), r.bad]; };
  eq(look(m.state, 'glass facade, by others'), [[ids[0]], []], 'by its whole name, with a comma in it'); eq(look(m.state, '"Glass facade, by others"'), [[ids[0]], []], 'as the list of the box writes it'); eq(look(m.state, 'facade'), [[ids[0], ids[3]], []], 'by its type'); eq(look(m.state, 'existing'), [[ids[1]], []], 'existing alone'); eq(look(m.state, 'other'), [[ids[2]], []], 'and other');
  m.change('p', (tx) => { tx.addPhase('Existing'); tx.setPhaseOf([W(ids[2])], 2); }); eq(look(m.state, 'existing'), [[ids[2]], []], 'a phase of that name comes first'); eq(look(m.state, 'existing wall'), [[ids[1]], []], 'and the two words are the type');
});

await part('divided', () => {
  const { m, id } = site(), [w] = add(m, WALL({ name: 'N', tops: [3000, 2000], open: [{ kind: 'door', at: 500, sill: 0, w: 900, h: 2000 }, { kind: 'window', at: 2600, sill: 900, w: 1000, h: 600 }] })), all = held(of(m, w)).m3; m.change('g', (tx) => Gr.createGroup(tx, [W(w), { kind: 'member', id: id.a }], 'East'));
  eq(thrown(() => m.change('x', (tx) => tx.splitGeneric(w, 1400))), t('gwall.err.opening', { at: 500 }), 'not at a door'); let r; m.change('x', (tx) => { r = tx.splitGeneric(w, 2000); }); const [p, q] = r.ids.map((i) => of(m, i));
  eq([p.b, q.a, p.tops, q.tops, q.open[0].at, q.name], [[2000, 0], [2000, 0], [3000, 2500], [2500, 2000], 600, 'N'], 'two walls of it'); near(held(p).m3 + held(q).m3, all, 'that hold what it held', 1e-9); eq(Gr.groupsOf(m.state)[0].refs.map((x) => x.id).sort(), [id.a, ...r.ids].sort(), 'both in its group');
  const c = Gw.checkGeneric(WALL({ rise: -800, side: 'left' })).w, L = Gw.geoOf(c).L, s = Gw.splitGeneric(c, 1500); ok(s.ok, 'an arc is divided', s); near(Gw.geoOf(s.first).L, 1500, 'at 1500 along it', 1e-3); near(Gw.geoOf(s.second).L, L - 1500, 'and the rest', 1e-3); near(Gw.radiusOf(s.second), Gw.radiusOf(c), 'with its radius', 1e-2);
});

await part('moved, turned, mirrored, in rows, copied', () => {
  const { m, id } = site(), [w, c] = add(m, WALL({ side: 'left', open: [{ kind: 'door', at: 500, sill: 0, w: 900, h: 2000 }] }), WALL({ a: [0, 5000], b: [4000, 5000], rise: 700, side: 'right' })), was = copy(m.state.genericWalls), refs = [W(w), W(c)]; m.change('g', (tx) => Gr.createGroup(tx, refs, 'Rear'));
  const go = (xf) => { let r; m.change('t', (tx) => { r = T.transformRefs(tx, m.state, refs, xf); }); return r; };
  go(T.moveXf(100, 200, 300)); eq([of(m, w).a, of(m, w).b, of(m, w).z0, of(m, w).z1], [[100, 200], [4100, 200], 300, 3300], 'moved'); go(T.moveXf(-100, -200, -300)); eq(m.state.genericWalls, was, 'and back');
  go(T.rotateXf([0, 0, 0], 90)); eq([of(m, w).b, of(m, w).side, of(m, c).rise], [[0, 4000], 'left', 700], 'turned a quarter'); near(Gw.pointAt(of(m, w), 950)[1], 950, 'the door goes with it'); go(T.rotateXf([0, 0, 0], -90)); eq(m.state.genericWalls, was, 'and back');
  const mir = T.mirrorPlaneXf([0, 0, 0], [0, 1, 0]); const body = Gw.pointAt(of(m, w), 500, 0); go(mir); eq([of(m, w).side, of(m, c).rise, of(m, c).side], ['right', -700, 'left'], 'mirrored: what was left is right'); near(Gw.pointAt(of(m, w), 500, 0)[1], -body[1], 'its body is on the other side'); near(held(of(m, c)).m3, held(was[1]).m3, 'and holds the same', 1e-9); go(mir); eq(m.state.genericWalls, was, 'mirrored twice it is as it was');
  const clip = Cl.copyClip(m.state, refs); eq([clip.counts.generic, clip.clip.version], [2, Cl.CLIP_GENERIC], 'copied'); const read = Cl.readClip(copy(clip.clip)); let out; m.change('p', (tx) => { out = Cl.pasteInto(tx, read, [0, 20000, 0]); }); eq(out.refs.map((r) => r.kind), ['gwall', 'gwall'], 'pasted'); eq(m.state.genericWalls.length, 4, 'four'); eq(Gr.groupsOf(m.state).map((g) => g.refs.length), [2, 2], 'a group of the copies too'); eq(Cl.clipSegments(read).length > 20, true, 'its lines for the pointer');
  eq(Cl.copyClip(m.state, [{ kind: 'member', id: id.a }]).clip.version, 1, 'a clip without walls is what it was'); ok(!('generic' in Cl.copyClip(m.state, [{ kind: 'member', id: id.a }]).counts), 'and its counts');
  ok(T.ghostLines(m.state, refs, [0, 0, 0]).length > 20, 'a ghost'); ok(T.selectionCenter(m.state, refs).every(Number.isFinite), 'a middle');
  const had = m.state.genericWalls.length; let sum; m.change('a', (tx) => { sum = Ar.arrayInto(tx, Cl.readClip(copy(Cl.copyClip(m.state, [W(w)]).clip)), Ar.arrayXfs(3, { d: [0, 0, 5000] })); }); eq([m.state.genericWalls.length - had, sum.generic ?? null], [3, 3], 'three more in a row'); eq(m.state.genericWalls.slice(-3).map((q) => q.z0), [5000, 10000, 15000], 'each 5000 over the one before');
});

await part('phases, what is hidden, who may', () => {
  const { m } = site(), [w] = add(m, WALL({ phase: 3 })); eq(of(m, w).phase, 3, 'its phase'); eq(Pu.samePhase(m.state, [W(w)]).length ?? 0, 0, 'none other in it'); ok(Pu.phaseCount(m.state, 3) !== 0, 'counted in it'); eq(Pu.countKinds([W(w)]), { members: 0, footings: 0, stairs: 0, rc: 0, generic: 1 }, 'by its kind'); m.change('p', (tx) => tx.setPhaseOf([W(w)], 2)); eq(of(m, w).phase, 2, 'to another phase');
  const ops = Lv.stepsBetween(reopen(site().m).state, m.state); eq([...Rt.rightsNeeded(ops)], ['detail'], 'for who may detail'); ok(Zo.placeIn(m.state, 'genericWalls', of(m, w))?.length > 0, 'a zone knows where it is');
});

await part('two windows at once', () => {
  const S = site(), [w] = add(S.m, WALL({ open: [{ kind: 'door', at: 500, sill: 0, w: 900, h: 2000 }] })), open = () => { const m = new Md.Model(); m.load(S.m.toJSON()); return m; }, A = open(), B = open(), sent = [[], []];
  const L = [A, B].map((m) => Lv.createLive(() => m)); L.forEach((l, i) => l.bind({ c: i + 1, undoStack: [], redoStack: [], pending: [], on() {}, localChange: (s) => sent[i].push(s), undo: () => false, redo: () => false, canUndo: () => false, canRedo: () => false }));
  const give = (from, to) => { const l = sent[from].splice(0); for (const s of l) { const no = L[to].validate(s.ops); ok(!no, 'let in', no); L[to].apply(copy(s.ops), 'remote'); } return l; };
  ok(Lv.SCHEMA >= 60, 'a build that does not know them is not let in'); const start = copy(B.state.genericWalls);
  A.change('t', (tx) => tx.updateGeneric(w, { t: 200 })); const [s] = give(0, 1); eq(s.ops.filter((o) => o.path?.length === 3).length, 9, 'its whole shape goes together', s.ops); eq(B.state.genericWalls, A.state.genericWalls, 'the other has it'); L[1].apply(copy(s.inverse), 'remote'); eq(B.state.genericWalls, start, 'undone there'); L[1].apply(copy(s.ops), 'remote');
  A.change('n', (tx) => tx.updateGeneric(w, { name: 'North' })); const [n] = give(0, 1); eq(n.ops.filter((o) => o.path?.length === 3).map((o) => o.path[2]), ['name'], 'a name goes alone');
  // one makes it shorter, the other puts a window at its far end: the last one holds, whole
  A.change('s', (tx) => tx.updateGeneric(w, { b: [2000, 0] })); B.change('o', (tx) => tx.updateGeneric(w, { open: [{ kind: 'window', at: 2800, sill: 900, w: 1000, h: 1000 }] })); const a = sent[0].splice(0), b = sent[1].splice(0); for (const x of a) L[1].apply(copy(x.ops), 'remote'); for (const x of b) { L[1].apply(copy(x.ops), 'remote'); L[0].apply(copy(x.ops), 'remote'); }
  eq(A.state.genericWalls, B.state.genericWalls, 'both have the same'); ok(Gw.cleanGeneric(of(A, w)), 'and it is a wall'); eq(reopen(A).said, [], 'the file opens without a word');
  A.change('d', (tx) => tx.removeGeneric([w])); give(0, 1); ok(!B.state.genericWalls?.length, 'deleted in both'); eq(B.toJSON().includes('genericWalls'), false, 'with no list left');
  const more = [{ o: 'add', path: ['genericWalls'], id: 'c50', at: 0, v: { id: 'c50', phase: 1, ...WALL() } }]; eq(L[0].validate(more), null, 'a wall is'); eq(L[0].where(more).box, [0, -50, 4000, 50], 'and the others see where'); eq(L[0].validate([{ o: 'put', path: ['genericWalls'], v: 7 }]), 'invalid', 'nonsense is not let in'); eq(L[0].validate([{ o: 'add', path: ['genericWalls'], id: 'c50', at: 0, v: { id: 'c50', phase: 1, ...WALL({ t: -4 }) } }]), 'invalid', 'nor a wall that is none');
});

await part('divided by one while another changes it', async () => {
  const S = site(), [w] = add(S.m, WALL()), Jo = await load('central-join.js'), open = () => { const m = new Md.Model(); m.load(S.m.toJSON()); return m; }, spans = (s) => (s.genericWalls || []).map((q) => [q.a[0], q.b[0], q.t]).sort((p, q) => p[0] - q[0]);
  /** Each does something at the same moment; the first one is there before the second, as with who opened the session. → what is left, and was the second one refused */
  const both = (one, two) => { const A = open(), B = open(), H = open(), sent = [[], []], L = [A, B].map((m) => Lv.createLive(() => m)), host = Lv.createLive(() => H); L.forEach((l, i) => l.bind({ c: i + 1, undoStack: [], redoStack: [], pending: [], on() {}, localChange: (s) => sent[i].push(s), undo: () => false, redo: () => false, canUndo: () => false, canRedo: () => false }));
    A.change('1', (tx) => one(tx, A)); B.change('2', (tx) => two(tx, B)); const said = sent.flat().map((s) => { const no = host.validate(copy(s.ops)); if (!no) host.apply(copy(s.ops), 'remote'); return no; }); return { H, host, sent: sent.flat(), said, left: spans(H.state) }; };
  const cut = (s) => (tx) => tx.splitGeneric(w, s), set = (patch) => (tx) => tx.updateGeneric(w, patch), halves = [[0, 2000, 100], [2000, 4000, 100]];
  for (const [name, two] of [['thickness', set({ t: 200 })], ['height', set({ z1: 2500 })], ['a door', set({ open: [{ kind: 'door', at: 2500, sill: 0, w: 900, h: 2000 }] })], ['another division', cut(3000)]]) { const r = both(cut(2000), two); eq([r.said, r.left], [[null, 'invalid'], halves], name + ' of a wall divided meanwhile: refused, and no wall over another'); }
  eq(both(set({ t: 200 }), cut(2000)).said, [null, null], 'the other way round both go in'); eq(both(set({ t: 200 }), cut(2000)).left, halves, 'the wall as the one who divided it saw it'); eq(both(set({ t: 200 }), set({ z1: 2500 })).said, [null, null], 'and two changes that leave its length');
  const r = both(cut(2000), (tx) => tx.updateGeneric(w, { name: 'N' })); eq(r.said, [null, null], 'a name goes in'); eq(r.host.validate(copy(r.sent[0].inverse)), null, 'the division can be taken back'); r.host.apply(copy(r.sent[0].inverse), 'remote'); eq(spans(r.H.state), [[0, 4000, 100]], 'and it is one wall');
  const A = open(), two = both(() => {}, () => {}); A.change('1', set({ b: [3000, 0] })); const first = Lv.stepsBetween(S.m.state, A.state), was = copy(A.state); A.change('2', set({ t: 200 })); eq(two.host.validate([...first, ...Lv.stepsBetween(was, A.state)]), null, 'several edits in one, each made on the one before');
  // a copy that is brought back: divided there, and shortened or divided in the project
  for (const line of [{}, { rise: 800 }]) { const Q = site(), [k] = add(Q.m, WALL(line)), base = copy(Q.m.state), mine = reopen(Q.m), theirs = reopen(Q.m); mine.change('c', (tx) => { tx.s.seq = 5000; tx.splitGeneric(k, 2000); }); theirs.change('c', (tx) => tx.splitGeneric(k, 3000)); const p = Jo.joinPlan(base, mine.state, theirs.state); eq([p.clashes.length, p.groups.filter((g) => g.key.startsWith('genericWalls')).length], [1, 0], 'one question for the wall and its new part', p.clashes.map((c) => c.id)); eq(p.clashes[0]?.ops.some((o) => o.o === 'add'), true, 'and the part goes with the answer'); }
  const Q = site(), [k] = add(Q.m, WALL()), base = copy(Q.m.state), mine = reopen(Q.m), theirs = reopen(Q.m); mine.change('c', (tx) => tx.updateGeneric(k, { t: 200 })); theirs.change('c', (tx) => tx.updateGeneric(k, { open: [{ kind: 'door', at: 500, sill: 0, w: 900, h: 2000 }] })); eq(Jo.joinPlan(base, mine.state, theirs.state).clashes, [], 'nothing is asked about what the copy did not change');
});

await part('an undo when somebody divided the wall meanwhile', async () => {
  const K = await import(pathToFileURL(path.join(ROOT, 'lib/room-kit.mjs')).href), J = JSON.stringify, base = (o) => { const m = new K.Md.Model(K.Md.starterState('Hall')); let k; m.change('w', (tx) => { k = tx.addGeneric(WALL({ b: [6000, 0], ...o })); }); return [m.toJSON(), k]; };
  const G = (x) => (x.model || x.m).state.genericWalls || [], spans = (x) => G(x).map((w) => [Math.round(w.a[0]), Math.round(w.b[0])]).sort((p, q) => p[0] - q[0] || p[1] - q[1]), inside = (x) => { const l = G(x).filter((w) => w.a[1] < 4000).map((w) => [w.a[0], w.b[0]]); return l.some((p, i) => l.some((q, j) => j < i && Math.min(p[1], q[1]) - Math.max(p[0], q[0]) > 1)); };   // all on one line, from left to right
  /** Two at one project: what each does, one after another ('A' or 'B', and what), then the undo of A. sent: B divides while the undo of A is on the way. */
  const run = async (what, steps, want, { o = {}, by = true, race = null } = {}) => {
    const [text, w] = base(o), R = K.newRoom(text), P = { A: await K.person(R, K.who('Ana')), B: await K.person(R, K.who('Ben')) }, skipped = []; for (const p of Object.values(P)) p.c.on('undo-skipped', (r) => skipped.push(r.reason));
    for (const [p, fn] of steps) { if (fn === 'undo' || fn === 'redo') P[p].m[fn](); else P[p].m.change('x', (tx) => fn(tx, w, P[p].m)); await K.settle(3); }
    if (race) { P.B.m.change('x', (tx) => race(tx, w, P.B.m)); P.A.m.undo(); await K.settle(); }
    ok(!inside(R), what + ': no wall over another', spans(R)); eq(spans(R), want, what); ok(K.same(P.A, R) && K.same(P.B, R), what + ': all have the same'); if (by) { eq(skipped.length, 1, what + ': it was said'); if (race) eq([K.why(P.A)?.code, K.why(P.A)?.by], ['changed', 'Ben'], what + ': with the reason, and who'); } else eq(skipped, [], what + ': nothing in the way');
    P.A.end(); P.B.end();
  };
  const last = (m) => m.state.genericWalls.at(-1).id, first = (m) => m.state.genericWalls[0].id, again = (tx, w) => { tx.removeGeneric([w]); tx.addGeneric(WALL({ b: [6000, 0] })); }, cut = (s) => (tx, w, m) => tx.splitGeneric(first(m), s), halves = [[0, 2000], [2000, 6000]];
  await run('replaced', [['A', again], ['B', cut(2000)], ['A', 'undo']], halves);
  await run('replaced, an arc', [['A', (tx, w) => { tx.removeGeneric([w]); tx.addGeneric(WALL({ b: [6000, 0], rise: 900 })); }], ['B', cut(3000)], ['A', 'undo']], [[0, 2823], [2823, 6000]], { o: { rise: 900 } });
  await run('replaced, both at once', [['A', again]], halves, { race: cut(2000) });
  await run('divided, and a part of it divided again', [['A', cut(2000)], ['B', (tx, w, m) => tx.splitGeneric(last(m), 2000)], ['A', 'undo']], [[0, 2000], [2000, 4000], [4000, 6000]]);
  await run('made shorter, and the rest a wall of its own', [['A', (tx, w) => tx.updateGeneric(w, { b: [3000, 0] })], ['A', (tx) => tx.addGeneric(WALL({ a: [3000, 0], b: [6000, 0] }))], ['B', (tx, w, m) => tx.splitGeneric(last(m), 1000)], ['A', 'undo'], ['A', 'undo']], [[0, 3000], [4000, 6000]]);
  await run('replaced by one elsewhere', [['A', (tx, w) => { tx.removeGeneric([w]); tx.addGeneric(WALL({ a: [0, 5000], b: [6000, 5000] })); }], ['B', cut(2000)], ['A', 'undo']], [[0, 6000], [2000, 6000]], { by: false });
  await run('alone, there and back', [['A', again], ['A', cut(2000)], ['A', 'undo'], ['A', 'undo'], ['A', 'redo'], ['A', 'redo'], ['A', 'undo'], ['A', 'undo']], [[0, 6000]], { by: false });
  await run('divided alone, undone and done again', [['A', cut(2000)], ['A', 'undo'], ['A', 'redo']], halves, { by: false });
  { // one that stood in another before comes back beside it, as it was
    const [text, w] = base(), R = K.newRoom(text), a = await K.person(R, K.who('Ana')); a.m.change('x', (tx) => tx.addGeneric(WALL({ a: [1000, 0], b: [3000, 0], t: 200 }))); a.m.change('x', (tx) => tx.removeGeneric([w])); await K.settle(3); a.m.undo(); await K.settle(3); eq(spans(R), [[0, 6000], [1000, 3000]], 'what somebody put over another himself'); a.m.undo(); await K.settle(3); eq(spans(R), [[0, 6000]], 'one step more'); a.m.redo(); await K.settle(3); eq(spans(R), [[0, 6000], [1000, 3000]], 'and once more'); ok(K.same(a, R), 'the same'); a.end(); }
  // a copy brought back: both divided the wall, or one of them only made it shorter
  const bring = async (what, o, mine, theirs, take, want) => {
    const [text, w] = base(o), R = K.newRoom(text), a = await K.person(R, K.who('Ana')), m = K.openAt(R.takeCopy(K.who('Ben'), K.PID)); K.go(m, (tx) => mine(tx, w)); a.m.change('x', (tx) => theirs(tx, w)); await K.settle(3);
    const l = R.plan(m.toJSON(), null, K.who('Ben'), K.PID), all = Object.fromEntries(l.clashes.map((c) => [c.id, take])), seen = R.look(l.id, all, K.who('Ben')), r = R.join3(l.id, all, R.q, K.who('Ben'), 'joined'); await K.settle(3);
    eq([l.clashes.length, seen.refused.length, !!r.done], [1, 0, true], what + ': one question, all goes in'); eq(spans(R), want, what); ok(!inside(R), what + ': no wall over another', spans(R)); eq(seen.gone, take === 'mine' ? 1 : 0, what + ': it says beforehand what goes out'); ok(K.same(a, R), what + ': the same in the window'); a.end();
  };
  const at = (s) => (tx, w) => tx.splitGeneric(w, s);
  await bring('both divided, mine', {}, at(2000), at(3000), 'mine', halves); await bring('both divided, theirs', {}, at(2000), at(3000), 'theirs', [[0, 3000], [3000, 6000]]); await bring('both divided at one place, mine', {}, (tx, w) => { tx.splitGeneric(w, 2000); tx.updateGeneric(w, { b: [1900, 0] }); }, at(2000), 'mine', [[0, 1900], [2000, 6000]]);
  await bring('shorter here, divided there, mine', {}, (tx, w) => tx.updateGeneric(w, { b: [5000, 0] }), at(3000), 'mine', [[0, 5000]]);
  fs.rmSync(K.TMP, { recursive: true, force: true });
});

await part('versions, comparing and merging', () => {
  const { m, id } = site(), [w, x] = add(m, WALL(), WALL({ a: [0, 9000], b: [4000, 9000] })), old = madeOf(copy(m.state)); m.change('g', (tx) => { tx.updateGeneric(w, { t: 200, type: 'masonry' }); tx.removeGeneric([x]); tx.addGeneric(WALL({ a: [0, 20000], b: [4000, 20000] })); });
  const now = madeOf(copy(m.state)), R = Di.compareModels(old, now), rows = R.rows.filter((r) => r.list === 'genericWalls'); eq(rows.map((r) => r.state).sort(), ['added', 'changed', 'gone'], 'what became of each'); eq(R.rows.length, 3, 'and nothing else changed', R.rows.map((r) => r.list)); ok(!rows.some((r) => r.shop || r.asm || r.erect), 'no work for the shop or the site');
  const X = Wo.mountWords(R, old, now), all = rows.map((r) => [X.title(r), ...r.changes.map((c) => X.change?.(r, c) ?? '')]); ok(!/undefined|gwall\./.test(JSON.stringify(all)), 'in words', all);
  const back = Ba.checked(Ba.planPicked(m.state, old.state, rows, { ...R.match, rows: R.rows }, (p) => p + '9' + Math.floor(Math.random() * 1e6)).state, Md.readModel, Md.VERSION_LAST); eq(back.genericWalls.map((q) => [q.a, q.t, q.type]).sort(), old.state.genericWalls.map((q) => [q.a, q.t, q.type]).sort(), 'picked, they are as they were');
  const S = site(), [k] = add(S.m, WALL()), start = copy(S.m.state), A = reopen(S.m), B = reopen(S.m); A.change('x', (tx) => { tx.updateGeneric(k, { name: 'A' }); tx.addGeneric(WALL({ a: [0, 7000], b: [3000, 7000] })); }); B.change('x', (tx) => tx.addGeneric(WALL({ a: [0, 8000], b: [3000, 8000] }))); const own = Me.ownNumbers(start, A.state, B.state, { build: null }), M = Me.merge3(start, A.state, own.state);
  eq([M.open, M.state.genericWalls.length, new Set(M.state.genericWalls.map((q) => q.id)).size, M.state.genericWalls.find((q) => q.id === k).name], [0, 3, 3, 'A'], 'two copies of one job, put together'); ok(!Md.readModel({ ...M.state, version: Md.VERSION_LAST }).warnings.length, 'it opens'); ok(id.a, 'made');
});

await part('the copy for an older version', () => {
  const { m, id } = site(); m.change('r', (tx) => tx.removeRc([id.r])); const bare = copy(m.state); add(m, WALL()); const was = m.toJSON(), q = madeOf(m.state), o = Ol.olderModel(m, { built: q.built, marks: q.marks }); ok(o.model && !Gw.usesGeneric(o.model.state), 'is without them', o.why); eq(o.model?.state.members, bare.members, 'with every piece'); eq(m.toJSON(), was, 'and the model stays as it is');
});

await part('with the pointer', () => {
  const w = { id: 'c1', ...Gw.checkGeneric(WALL()).w }, d = Ge.openingOn(w, [2000, 0, 0], { kind: 'door', w: 900, h: 2100, sill: 0, inPlan: true }); ok(d.ok && d.open.kind === 'door' && d.open.w === 900, 'a door where it was clicked', d); eq(Ge.fitOn(w, { at: 10, sill: 0, w: 3950, h: 2000 }).why !== undefined, true, 'one that does not fit'); const k = Ge.gripsOn({ ...w, open: [d.open] }); eq(k.filter((g) => g.i === 0).length, 5, 'five grips of an opening'); eq(k.filter((g) => g.i === undefined).map((g) => g.part), ['a', 'b', 't0', 't1'], 'its ends and its top');
  const e = Ge.dragEndOn(w, 'b', [5000, 0, 0]); eq(e.patch.b, [5000, 0], 'an end is dragged'); eq(Ge.wallOn([w], [1000, 20, 0], {})?.id, 'c1', 'the wall under a point'); eq(Ge.wallOn([w], [1000, 900, 0], {}), null, 'and none');
  // a concrete wall of 200 with a generic one of 100 against its face: y 0 is the middle of the generic one, the concrete from 50 to 250
  const rc = { kind: 'wall', a: [0, 150], b: [4000, 150], z0: 0, z1: 3000, t: 200, open: [] }, on = (y) => Ge.wallOn([w], [1000, y, 0], { reach: 200, beside: rc })?.id ?? null; eq([on(0), on(40), on(-90), on(60), on(150), on(300)], ['c1', 'c1', 'c1', null, null, null], 'beside a concrete wall the nearer one has the point'); near(Ge.cutOn(w, [1990, 10, 0]).s, 2000, 'divided at its middle');
});
console.log(`test-detailcraft-gwall: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
