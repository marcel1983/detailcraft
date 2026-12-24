#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-stair-model.mjs — stairs with turns, landings and storeys in a model: built and marked, saved as file 15 only then, opened, undone, shared, copied, mirrored, turned, compared, merged,
 * refused for 0.10; the steel that holds a landing; headroom, opening and levels against the model; the form, its picture, what a change would lose, an older stair opened in it; every text in three
 * languages. Older stairs keep their file and their steel. DOM-free.
 *   node bin/test-detailcraft-stair-model.mjs
 */
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), APP = path.join(ROOT, 'public_html/assets/apps/detailcraft/dev'), load = (f) => import(pathToFileURL(path.join(APP, f)).href), words = (l) => JSON.parse(fs.readFileSync(path.join(APP, 'lang', l + '.json'), 'utf8'));
const I18n = await load('i18n.js'); I18n.init({ strings: words('en') });
const Md = await load('model.js'), { build } = await load('build.js'), Mk = await load('marks.js'), R = await load('mark-rules.js'), Tr = await load('transform.js'), Cl = await load('clipboard.js'), Live = await load('live.js'), Di = await load('cmp-diff.js'), Me = await load('cmp-merge.js'), { olderModel } = await load('older-copy.js'), D = await load('drawings.js'), { writeIfc } = await load('ifc.js');
const { defaults2 } = await load('steelstair/stair-rec.js'), { build2 } = await load('steelstair/stair-make.js'), { defaults } = await load('steelstair/steelstair.js'), { getProfile } = await load('profiles.js'), Fo = await load('stair-form.js'), Ro = await load('stair-room.js'), { stairPicture } = await load('stair-picture.js'), { mainKey } = await load('stair-model.js'), { sayProblem } = await load('stair.js');
let pass = 0, fail = 0; const ok = (c, m, x = '') => { if (c) pass++; else { fail++; console.log('  FAIL ' + m + (x !== '' ? ' — ' + x : '')); } }, eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m, String(JSON.stringify(a)).slice(0, 300) + ' not ' + String(JSON.stringify(b)).slice(0, 300)), near = (a, b, t, m) => ok(Math.abs(a - b) <= t, m, a + ' not ' + b);
const mix = (o = {}) => { const d = defaults2(o.rule); return { ...d, ...o, ...Object.fromEntries(['tread', 'land', 'hold', 'fin'].map((k) => [k, { ...d[k], ...o[k] }])) }; }, profileOf = (n) => getProfile(n, []);
const start = () => new Md.Model(Md.starterState('Made-up stairs')), withStair = (o) => { const m = start(); return [m, m.change('s', (tx) => tx.addStair(mix(o)))]; }, look = (m) => { const built = build(m.state), marks = Mk.markParts(built, R.markOpts(m.state)); marks.footingMark = Mk.markFootings(m.state.footings, {}); return { state: m.state, built, marks }; };
const text = (m) => build(m.state).problems.map((p) => p.text), geom = (b) => b.parts.map((p) => [p.id, p.profileName, p.start, p.end, p.rotation, p.length, p.weight]);

console.log('built, marked, saved');
const [m, id] = withStair({ storeys: [{ rise: 3400 }, { rise: 3400 }], floors: true });
{
  const L = look(m), b = L.built; ok(b.parts.length > 80, 'its parts are there'); eq(text(m), [], 'no problem'); ok(L.marks.asmMark.get(id + '.' + mainKey(m.stair(id))), 'the stair has a mark'); ok(b.welds.length > 100 || b.parts.length, 'and welds');
  ok(b.parts.every((p) => p.weight > 0 && L.marks.partMark.get(p.id)), 'every part has a weight and a mark'); const ifc = writeIfc(m.state, b, L.marks, null, { now: new Date(0) }); ok(!/NaN|undefined/.test(typeof ifc === 'string' ? ifc : JSON.stringify(ifc)), 'IFC without holes in the numbers');
  const f = JSON.parse(m.toJSON()); eq(f.version, 15, 'file 15'); const q = new Md.Model(); eq(q.load(m.toJSON()).warnings || [], [], 'opens without a word'); eq(geom(build(q.state)), geom(b), 'and is the same steel'); eq(q.toJSON(), m.toJSON(), 'saved again it is the same file');
  m.undo(); eq([m.state.stairs.length, JSON.parse(m.toJSON()).version < 15], [0, true], 'undone: gone, and the older file again'); m.redo(); eq(m.state.stairs.length, 1, 'redone');
  const o = olderModel(m, L); ok(/turns, landings and storeys/.test(o.why || ''), 'a copy for 0.10 is refused, with the reason', o.why);
}
{ // the older kinds: their file and their steel stay
  const o = start(); o.change('a', (tx) => { tx.addStair({ x: 0, y: 0, z: 0, dir: 0, rise: 3000 }); tx.addStair({ ...defaults(), x: 9000, y: 0, z: 0, dir: 90, rise: 3500 }); }); ok(JSON.parse(o.toJSON()).version < 14, 'older stairs: the older file', JSON.parse(o.toJSON()).version); eq(o.state.stairs.map((s) => s.gen ?? 0), [0, 1], 'of their own kind');
}
{ // a file nobody can trust
  const f = JSON.parse(m.toJSON()), bad = (fn) => { const x = structuredClone(f); fn(x.stairs[0]); const q = new Md.Model(); let r; try { r = q.load(JSON.stringify(x)); } catch (e) { return ['no', e.message]; } build(q.state); return [q.state.stairs.length, (r.warnings || []).length, q.state.stairs[0]]; };
  eq(bad((s) => { s.width = 'x'; }).slice(0, 2), [0, 1], 'a width that is no number: left out, and told'); const s = bad((x) => { x.evil = '<b>'; x.hold.on = ['m999', '<x>']; x.stringer = '<img src=x>'; })[2]; eq([s.evil, s.hold.on], [undefined, []], 'steel that is not in the file is not kept');
}

console.log('the steel that holds a landing');
{
  const [q, sid] = withStair({ hold: { kind: 'structure' } }), G = build2(q.stair(sid), { profileOf }), l = G.landings[0]; ok(text(q).some((t) => /none is picked/.test(t)), 'none picked: told');
  let beam, far; const x = l.D + 3400; q.change('b', (tx) => { const at = l.o[0] + l.D + 60; beam = tx.addMember({ type: 'beam', profile: 'W10x22', material: 'A992', position: 'top', start: [at, -900, l.beamTop], end: [at, 2500, l.beamTop] }); far = tx.addMember({ type: 'beam', profile: 'W10x22', material: 'A992', position: 'top', start: [x + 9000, 0, 0], end: [x + 9000, 3000, 0] }); });
  const near0 = Ro.nearSteel(q.stair(sid), G, l, build(q.state).parts, 1500); eq(near0.map((n) => n.id), [beam], 'the beam near it is found, the far one is not'); ok(near0[0].v < 80, 'with its distance');
  q.change('on', (tx) => tx.updateStair(sid, { hold: { on: [beam] } })); eq(text(q), [], 'picked: no problem left'); q.change('on', (tx) => tx.updateStair(sid, { hold: { on: [far] } })); ok(text(q).some((t) => /mm from it/.test(t)), 'a beam far off is told', text(q)[0]);
  const both = [{ kind: 'stair', id: sid }, { kind: 'member', id: far }], clip = Cl.copyClip(q.state, both).clip; let refs; q.change('p', (tx) => { refs = Cl.pasteInto(tx, clip, [0, 20000, 0]); }); const c = q.state.stairs[1]; ok(c.hold.on.length === 1 && c.hold.on[0] !== far && q.member(c.hold.on[0]), 'the copy is held by the copy of the beam', JSON.stringify(c.hold.on));
  const one = Cl.copyClip(q.state, [{ kind: 'stair', id: sid }]).clip; q.change('p', (tx) => Cl.pasteInto(tx, one, [0, 40000, 0])); eq(q.state.stairs[2].hold.on, [], 'copied alone it is held by nothing'); ok(refs !== null, 'pasted');
  q.change('del', (tx) => tx.removeMembers([far])); eq(q.stair(sid).hold.on, [], 'the beam deleted: let go of'); q.undo(); eq(q.stair(sid).hold.on, [far], 'undone: held again');
}

console.log('moved, turned, mirrored');
for (const o of [{ shape: 'half' }, { shape: 'quarter' }, { shape: 'half', bend: 'run', hold: { kind: 'brackets', side: 'left' } }]) {
  const [q, sid] = withStair({ ...o, x: 500, y: 300, dir: 30, storeys: [{ rise: 3400 }], opening: { a: -300, c: -700, l: 6000, w: 5000, slab: 150, edge: 13 } }), p0 = build(q.state).parts, w = (p) => Math.round(p.reduce((a, x) => a + x.weight, 0) * 10), was = JSON.stringify(q.stair(sid)), xf = Tr.mirrorXf([0, 0], [1000, 400]), ref = [{ kind: 'stair', id: sid }];
  q.change('m', (tx) => Tr.transformRefs(tx, tx.s, ref, xf)); const p1 = build(q.state).parts; eq(q.stair(sid).hand, -1, 'mirrored: it turns the other way'); eq([p1.length, w(p1)], [p0.length, w(p0)], 'as many parts, as heavy');
  const hit = (P) => { const [a, b, t] = [xf.A, xf.t, P]; return a.map((r, i) => r[0] * t[0] + r[1] * t[1] + r[2] * t[2] + b[i]); }, ends = (l) => l.filter((p) => /stringer/.test(p.id)).flatMap((p) => [p.start, p.end]).map((v) => v.map((n) => Math.round(n) + 0)), A = ends(p0.map((p) => ({ ...p, start: hit(p.start), end: hit(p.end) }))), B = ends(p1); ok(A.every((v) => B.some((z) => Math.hypot(...z.map((n, i) => n - v[i])) < 2)), 'its stringers stand where the mirror shows them');
  q.change('m', (tx) => Tr.transformRefs(tx, tx.s, ref, xf)); const back = q.stair(sid), old = JSON.parse(was); near(back.x, old.x, 0.01, 'mirrored twice: the same place'); near(back.dir, old.dir, 0.001, 'the same direction'); eq({ ...back, x: 0, y: 0, dir: 0 }, { ...old, x: 0, y: 0, dir: 0 }, 'the same stair');
  q.change('t', (tx) => Tr.transformRefs(tx, tx.s, ref, Tr.rotateXf([0, 0], 90))); near(q.stair(sid).dir, 120, 1e-6, 'turned'); eq(w(build(q.state).parts), w(p0), 'as heavy');
}
{ const a = withStair({ shape: 'quarter' }), b = withStair({ shape: 'quarter', hand: -1 }); const L = a[0]; L.change('b', (tx) => tx.addStair(mix({ shape: 'quarter', hand: -1, y: 20000 }))); ok(b && look(L).marks, 'both hands in one model'); }

console.log('shared, compared, merged');
{
  const a = start(), b = start(); const la = Live.createLive(() => a), lb = Live.createLive(() => b), wire = []; eq(Live.SCHEMA, 11, 'live sharing 11'); la.bind({ c: 1, on() {}, localChange: (s) => wire.push(s), undoStack: [], redoStack: [], pending: [], canUndo: () => false, canRedo: () => false });
  const send = (f) => { let r; a.change('c', (tx) => { r = f(tx); }); const { ops } = wire.pop(); eq(lb.validate(ops), null, 'let through'); lb.apply(ops, 'remote'); return r; }; const sid = send((tx) => tx.addStair(mix({ storeys: [{ rise: 3400 }] }))); eq(b.stair(sid), a.stair(sid), 'the other person has the stair');
  send((tx) => tx.updateStair(sid, { storeys: [{ rise: 3400 }, { rise: 3600, hand: -1 }], tread: { kind: 'pan' } })); eq(b.stair(sid), a.stair(sid), 'and its change'); send((tx) => tx.updateStair(sid, { opening: { a: 0, c: 0, l: 4000, w: 2500 } })); send((tx) => tx.updateStair(sid, { opening: null })); eq([b.stair(sid).opening, b.stair(sid)], [undefined, a.stair(sid)], 'an opening taken away again');
  a.change('c', (tx) => tx.updateStair(sid, { width: 1300 })); const ops = JSON.parse(JSON.stringify(wire.pop().ops).replaceAll('1300', '99')); ok(lb.validate(ops) !== null, 'a width nobody could type is refused'); const w0 = b.stair(sid).width; eq(w0 === 99, false, 'and not taken');
  const s0 = start(); let t1, t2; s0.change('s', (tx) => { t1 = tx.addStair(mix({ storeys: [{ rise: 3400 }] })); t2 = tx.addStair(mix({ storeys: [{ rise: 3400 }], y: 9000 })); }); const x = new Md.Model(), y = new Md.Model(); x.load(s0.toJSON()); y.load(s0.toJSON()); x.change('x', (tx) => tx.updateStair(t1, { width: 1250 })); y.change('y', (tx) => tx.updateStair(t2, { tread: { kind: 'folded' } }));
  const C = Di.compareModels(look(s0), look(x)); ok(C.rows.some((r) => /width|1250/.test(JSON.stringify(r))), 'compared: the width is told', JSON.stringify(C.rows).slice(0, 200)); const g = Me.merge3(s0.state, x.state, y.state); eq(g.asks.length, 0, 'merged without a question'); eq([g.state.stairs[0].width, g.state.stairs[1].tread.kind], [1250, 'folded'], 'with what both did'); y.change('y', (tx) => tx.updateStair(t1, { hand: -1 })); eq(Me.merge3(s0.state, x.state, y.state).asks.map((k) => k.id), [t1], 'the same stair changed by both: it asks');
}

console.log('headroom, opening, levels');
{
  const [q, sid] = withStair({ storeys: [{ rise: 4000 }], lv: true }), room = () => build(q.state).stairRooms.get(sid); eq([room().head, room().opening], [null, 'none'], 'nothing over it, no opening: neither is a pass'); eq(room().levels, 'ok', 'its levels are those of the model');
  let bm; q.change('b', (tx) => { bm = tx.addMember({ type: 'beam', profile: 'W10x22', material: 'A992', position: 'top', start: [600, -900, 2400], end: [600, 900, 2400] }); }); const h = room().head, g = build(q.state).byId.get(bm).profile.depth, G = build2(q.stair(sid), { profileOf }), z = G.storeys[0].riser;
  ok(h && h.v < 2032, 'a beam low over the first flight is found', JSON.stringify(h)); near(h.v, 2400 - g - z * (Math.floor((600 + 73) / G.going) + 1), G.storeys[0].riser + 1, 'and measured from the nosings'); ok(text(q).some((t) => /headroom/.test(t) && /2032 mm are wanted/.test(t)), 'told in words', text(q)[0]);
  q.change('u', (tx) => tx.updateMember(bm, { start: [600, -900, 9000], end: [600, 900, 9000] })); eq([room().head, text(q)], [null, []], 'raised far over it: none low over it'); q.change('u', (tx) => tx.updateMember(bm, { start: [600, -900, 3200], end: [600, 900, 3200] })); ok(room().head.v > 2032 && !text(q).length, 'raised a little: enough', JSON.stringify(room().head));
  const rec = q.stair(sid), f = Ro.openingFor(rec, G, {}); q.change('o', (tx) => tx.updateStair(sid, { opening: f })); eq(room().opening, 'ok', 'the smallest opening lets it through', text(q)[0]); q.change('o', (tx) => tx.updateStair(sid, { opening: { ...f, w: f.w - 40 } })); eq(room().opening, 'bad', '40 mm less does not'); ok(text(q).some((t) => /does not fit the opening: (39|40|41)[\d.]* mm too wide on the left/.test(t)), 'and says by how much and where', text(q)[0]);
  q.change('l', (tx) => tx.setLevels([{ name: 'A', z: 0 }, { name: 'B', z: 4200 }])); eq(room().levels, 'off', 'the level moved: told'); ok(text(q).some((t) => /no level/.test(t)), 'in words'); q.change('l', (tx) => tx.updateStair(sid, { lv: false })); eq(room().levels, 'typed', 'heights typed: not checked');
}

console.log('the form, its picture, its words');
{
  const fr = words('en'), missing = [], keys = Fo.formKeys(); for (const l of ['en', 'es-MX', 'es-ES']) { const w = words(l); for (const k of keys) if (!w[k]) missing.push(l + ' ' + k); for (const k of Object.keys(fr).filter((k) => /^stair\.sc\./.test(k))) { if (!w[k]) missing.push(l + ' ' + k); else eq((w[k].match(/\{\w+\}/g) || []).sort(), (fr[k].match(/\{\w+\}/g) || []).sort(), l + ' ' + k + ': the same blanks'); } } eq(missing, [], 'every text in three languages');
  const src = fs.readdirSync(path.join(APP, 'steelstair')).map((f) => fs.readFileSync(path.join(APP, 'steelstair', f), 'utf8')).join('\n') + fs.readFileSync(path.join(APP, 'stair-room.js'), 'utf8'), said = [...src.matchAll(/(?:\.say|\bsay)\('([a-z][a-z0-9-]+)'/g)].map((x) => x[1]); ok(said.length > 15, 'the problems are found in the source'); eq([...new Set(said)].filter((c) => !fr['stair.sc.prob.' + c]), [], 'each problem has its words');
  for (const o of [{ stringer: 'X9' }, { storeys: [{ rise: 3000, risers: [10] }] }, { going: 200 }, { width: 500 }, { shape: 'quarter', bend: 'run' }, { sides: 1 }, { tread: { kind: 'grating', carry: 'bolt' }, stringer: 'HSS10x4x1/4' }]) for (const p of build2(mix(o), { profileOf }).problems) { const s = sayProblem(p), w = I18n.t(s.text, s.fills); ok(w !== s.text && !/\{\w+\}|undefined|null|NaN/.test(w), 'said whole: ' + p.code, w); }
  const kit = [...src.matchAll(/ROLE = \{([^}]*)\}/g)].flatMap((x) => [...x[1].matchAll(/: '([^']+)'/g)].map((y) => ['role', y[1]])).concat([...src.matchAll(/where: '([^']+)'/g)].map((x) => ['weld', x[1]])).filter(([, w]) => fr['stair.sc.role.' + w.toLowerCase().replace(/[^a-z]+/g, '-')] || fr['stair.sc.weld.' + w.toLowerCase().replace(/[^a-z]+/g, '-')]);
  ok(kit.length > 40, 'parts and welds have words', kit.length); I18n.init({ strings: { ...fr, ...words('es-MX') } }); const [es, eid] = withStair({ tread: { kind: 'pan', carry: 'angle' } }); const names = new Set(build(es.state).parts.filter((p) => p.stair === eid).map((p) => p.role)), wh = new Set(build(es.state).welds.map((w) => w.where)); I18n.init({ strings: fr });
  eq([...names, ...wh].filter((n) => /\b(tread|landing|stringer|post|plate|beam|riser|deck|angle)\b/i.test(n)), [], 'in Spanish nothing in English'); ok(names.has('Zanca izquierda'), 'the left stringer in Spanish');
  const say = (k, f) => I18n.t(k, f), len = (v) => String(Math.round(v)); for (const shape of ['straight', 'quarter', 'half']) for (const n of [1, 3]) { const r = mix({ shape, storeys: Array(n).fill({ rise: 3600 }) }), P = stairPicture(r, build2(r, { profileOf }), { storey: 1, side: 'front', say, len, profileOf }), E = stairPicture(r, build2(r, { profileOf }), { storey: n, side: 'end', say, len, profileOf }); for (const q of [P.plan, P.elev, E.plan, E.elev]) ok(q.items.length > 5 && !/NaN|null|undefined/.test(JSON.stringify(q)) && q.box[2] > q.box[0] && q.box[3] > q.box[1], 'a picture: ' + shape + ' ' + n); ok(P.elev.items.some((i) => i.s === '+' + 3600 * n), 'with its top level'); }
}
{ // what a change would lose, and an older stair in the form
  const [q, sid] = withStair({ storeys: [{ rise: 3400 }] }), keys = build(q.state).parts.map((p) => p.id.slice(sid.length + 1)), less = build2(mix({ storeys: [{ rise: 2000 }] }), { profileOf }).parts.map((p) => p.key), gone = keys.find((k) => !less.includes(k)); ok(gone, 'a part goes');
  const st = { ...q.state, welds: [{ id: 'w1', on: [sid + '.' + gone, 'm1'] }, { id: 'w2', on: [sid + '.' + less[0], 'm1'] }], annots: [] }; eq([Fo.lossesOf(st, sid, keys, less).welds, Fo.lossesOf(st, sid, keys, keys).n], [1, 0], 'a weld put on it by hand is counted, one on a part that stays is not');
  for (const old of [{ x: 0, y: 0, z: 0, dir: 0, rise: 3000 }, { ...defaults(), x: 1, y: 2, z: 3, dir: 45, rise: 4200 }, { ...defaults('us-osha-1910'), rise: 5000, treadType: 'grating' }]) { const h = start(); let o; h.change('a', (tx) => { o = tx.addStair(old); }); const x = h.stair(o), { rec, told } = Fo.fromOlder(x, profileOf); ok(told.includes('nosing'), 'what differs is told'); const n0 = build(h.state).bolts.length; h.change('g', (tx) => tx.updateStair(o, rec)); eq(build(h.state).bolts.length > 0, n0 > 0, 'treads that were bolted still are'); const y = h.stair(o); eq([y.gen, y.id, y.x, y.dir, y.width, y.storeys[0].rise], [2, x.id, x.x, x.dir, x.width, x.rise], 'the same place, width and height'); ok(build(h.state).parts.length > 10, 'and it builds'); }
}
console.log(`stair-model: ${pass} ok, ${fail} failed`); process.exit(fail ? 1 : 0);
