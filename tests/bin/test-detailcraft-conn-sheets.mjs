#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0
 * test-detailcraft-conn-sheets.mjs — what the drawings say of connections: a slot from the assembly's own zero, the setting plate sent ahead, the grout in the anchor plan, and the
 * clouds of a sheet that lost a part.
 * Run: node bin/test-detailcraft-conn-sheets.mjs. Exit 0 = pass.
 */
import { connKit } from '../lib/conn-kit.mjs';
const K = await connKit('sheets'), { L, ok, same, near, model, marks } = K, { load } = K, I = await load('issues.js'), E = await load('erection.js'), Sh = await load('shop.js'), SJ = await load('conn-shear.js');
const drawn = (m, b = L.build(m.state)) => L.drawingSet(m.state, b, marks(b), { date: '2026-01-01' }).sheets, words = (s) => s.items.filter((i) => i.k === 'text').map((i) => i.s), sheet = (m, id) => drawn(m).find((s) => s.id === id), num = (v) => String(Math.round(v * 10) / 10);
const post = (params, o = {}) => model((tx) => { const c = tx.addMember({ type: 'column', profile: o.profile || 'W10X49', material: 'A992', start: [0, 0, 0], end: [0, 0, 5000] }); if (o.up) tx.updateMember(c, { start: [0, 0, 5000], end: [0, 0, 0] }); const bp = params && tx.addConnection(L.newOne(tx.s, { type: 'baseplate', column: c, params, ...(o.extra ? { extra: o.extra } : {}) })); return { c, bp, more: o.more?.(tx, c) }; });

// ---- a slot through a tube column: on the column's assembly it is counted from the assembly's zero, as every dimension there ----
for (const tp of [0, 25, 40]) {
  const { m, out } = post(tp ? { tp } : null, { profile: 'HSS10X10X1/2', more: (tx, c) => { const b = tx.addMember({ type: 'beam', profile: 'W16X40', material: 'A992', start: [0, 0, 3000], end: [6000, 0, 3000] }); return tx.addConnection(L.newOne(tx.s, { type: 'sheartab', beam: b, end: 'start', column: c, params: { tubeWay: 2 } })); } });
  const b = L.build(m.state), col = b.byId.get(out.c), cut = col.cuts.find((c) => c.kind !== 'cope'), plate = b.parts.find((p) => p.conn === out.more && p.profile.kind === 'PL'), said = words(sheet(m, 'assembly:C1')).join(' ').replace(/\s+/g, ' ').match(/its middle ([\d.]+) from the start/);
  ok(cut && said, 'slot ' + tp + ': there is one, and a note'); near(+said[1], (plate.start[2] + plate.end[2]) / 2, 1, 'slot ' + tp + ': its middle, from the underside of the base plate at 0');
  const shop = Sh.shopSet(b, marks(b), { state: m.state, date: '2026-01-01' }).sheets.find((s) => s.id === 'shop:' + marks(b).partMark.get(out.c)), own = (words(shop).join(' ').replace(/\s+/g, ' ').match(/its middle ([\d.]+) from the start/) || []); near(+said[1] - +own[1], tp, 1, 'slot ' + tp + ': on the part drawing from the cut end');
}
// ---- the setting plate is set and grouted before the column comes ----
{
  const { m, out } = post({ level: 2, levelT: 6, grout: 25, tp: 25 }), b = L.build(m.state), k = marks(b), set = b.byId.get(out.bp + '.set'), asm = sheet(m, 'assembly:C1'), t = words(asm).join('\n');
  same([k.asmOf.get(set.id), k.asmOf.get(out.bp + '.plate')], [set.id, out.c], 'a piece of its own; the base plate is the column\'s'); ok(!t.includes('PL6x400') && !t.includes(k.partMark.get(set.id)), 'it is not on the column\'s sheet'); ok(t.includes('5000') && !t.includes('5006'), 'nor in its length'); ok(drawn(m).some((s) => s.id === 'assembly:' + k.asmMark.get(set.id)), 'it has a sheet of its own');
  const seq = E.sequence(m.state, b, k).map((x) => x.id); ok(seq.indexOf(set.id) < seq.indexOf(out.c), 'and goes before the column', seq); near(set.start[2], -3, 0.01, 'it lies under the base plate');
  m.change('phase', (tx) => { tx.updateMember(out.c, { phase: 2 }); }); same(L.build(m.state).byId.get(set.id).phase, 2, 'in the phase of its column');
}
// ---- the grout: in the anchor plan with the top of the concrete, and in what the rods' length is made of ----
for (const grout of [0, 40]) {
  const { m, out } = post({ grout, tp: 25, embed: 450, projection: 100 }), b = L.build(m.state), s = sheet(m, 'anchor'), rows = s.rods.plates, rod = b.bolts.find((x) => x.conn === out.bp), t = words(s);
  near(rod.length, 575 + grout, 0.01, 'rod length'); same(t.some((q) => /embedment \+ grout \+ plate \+ projection/.test(q)), grout > 0, 'grout ' + grout + ': in the note'); same(rows[0].length, grout ? 8 : 6, 'grout ' + grout + ': two columns more, only where there is any'); if (grout) same(rows[1].slice(-3), ['+25', '40', '-40'], 'top of plate, grout, top of concrete');
}
// ---- the grout holes' dimensions run through no figure ----
{
  const { m } = post({ tp: 25, length: 900, width: 900, sx: 700, sy: 700 }, { extra: { holes: [{ x: 225, y: 0, d: 60 }, { x: -225, y: 0, d: 60 }] } }), s = sheet(m, 'anchor'), texts = s.items.filter((i) => i.k === 'text' && ['900', '700', '450', '225'].includes(i.s) && !i.rot), lines = s.items.filter((i) => i.k === 'path' && i.pts.length === 2 && Math.abs(i.pts[0][0] - i.pts[1][0]) < 0.01);
  ok(texts.length >= 4, 'figures', texts.length); for (const q of texts) { const w = q.s.length * q.h * 0.55, x = q.align === 'center' ? q.x : q.align === 'right' ? q.x - w / 2 : q.x + w / 2; ok(!lines.some((l) => Math.abs(l.pts[0][0] - x) < w / 2 - 0.2 && Math.min(l.pts[0][1], l.pts[1][1]) < q.y + 0.3 && Math.max(l.pts[0][1], l.pts[1][1]) > q.y + q.h - 0.3), 'no line through ' + q.s); }
}
// ---- the next revision of a sheet that lost a part, or whose list, notes or length are others ----
{
  const { m, out } = post({ level: 0, tp: 25 }, { more: (tx, c) => { const b = tx.addMember({ type: 'beam', profile: 'W12X26', material: 'A992', start: [0, 0, 3000], end: [6000, 0, 3000] }); return tx.addConnection(L.newOne(tx.s, { type: 'sheartab', beam: b, end: 'start', column: c })); } }), issue = () => { const sh = drawn(m); m.change('issue', (tx) => tx.addIssues(I.planIssue(sh, m.state.issues, sh.map((s) => s.id), { date: '2026-01-01' }))); }, keys = (id) => sheet(m, id).clouds.map((c) => c.key.replace(/^note:say\.\w+\.\w+\./, '')).sort();
  issue(); same([keys('assembly:C1'), keys('anchor')], [[], []], 'as issued: no clouds'); const was = structuredClone(m.state.issues);
  m.change('less', (tx) => tx.updateConnection(out.bp, { tp: 20 })); ok(keys('anchor').includes('plates') && keys('assembly:C1').includes('part:' + out.bp + '.plate') && !keys('assembly:C1').includes('list'), 'a thinner plate: the plate, and the anchor plan\'s table', [keys('assembly:C1'), keys('anchor')]); m.undo(); same(keys('assembly:C1'), [], 'back as it was: none');
  m.change('longer', (tx) => tx.updateMember(out.c, { end: [0, 0, 5100] })); same(keys('assembly:C1'), ['part:' + out.c, 'part:' + out.c], 'a longer column: the column, no cloud on every word', keys('assembly:C1')); m.undo();
  m.change('off', (tx) => tx.removeConnections([out.more])); ok(keys('assembly:C1').includes('list'), 'a part taken off: the list it is gone from', keys('assembly:C1')); m.undo();
  m.change('old', (tx) => { for (const x of tx.s.issues) if (x.parts) for (const k of Object.keys(x.parts)) if (k.startsWith('note:say.')) delete x.parts[k]; }); same(keys('assembly:C1'), [], 'issued before the words had prints: nothing is guessed');
  m.change('off', (tx) => tx.removeConnections([out.more])); ok(keys('assembly:C1').includes('list'), 'but a part that is gone is known', keys('assembly:C1')); m.undo(); m.undo();
  m.change('grout', (tx) => tx.updateConnection(out.bp, { grout: 30 })); ok(keys('anchor').includes('plates'), 'grout alone, in no part: the anchor plan\'s table has the cloud', keys('anchor')); m.undo();
  const first = m.state.issues.find((x) => x.sheet === 'assembly:C1'); ok(Object.keys(first.parts).some((k) => k.startsWith('note:say.')), 'the prints are kept with the issue, through the model\'s own reading', Object.keys(first.parts));
}
// ---- a plate through the column for beams of 4 and 3 bolts: each end's rows by themselves ----
const beams = (tx, c, l) => l.map(([x, W]) => tx.addMember({ type: 'beam', profile: W, material: 'A992', start: [0, 0, 3000], end: [x, 0, 3000] })), shops = (m, b) => Sh.shopSet(b, marks(b), { state: m.state, date: '2026-01-01' }).sheets, column = (tx, W) => tx.addMember({ type: 'column', profile: W, material: 'A992', start: [0, 0, 0], end: [0, 0, 5000] });
{
  const { m, out } = model((tx) => { const c = column(tx, 'HSS10X10X1/2'), [a] = beams(tx, c, [[6000, 'W24X76'], [-6000, 'W16X40']]); tx.addConnection(L.newOne(tx.s, { type: 'sheartab', beam: a, end: 'start', column: c, params: { tubeWay: 1, rows: 4 } })); SJ.makeThrough(tx, SJ.planThrough(tx.s, new Set([c]))); return { c }; });
  const b = L.build(m.state), plate = b.parts.find((p) => p.conn && p.holes.length === 7), t = words(shops(m, b).find((s) => s.id === 'shop:' + marks(b).partMark.get(plate.id)));
  ok(t.includes('3 @ 75 = 225'), 'four at 75 over the plate', t.slice(0, 20)); same(t.filter((q) => q === '75').length, 3, 'three at 75 under it (and its last edge)'); ok(!t.some((q) => /@ 37/.test(q)), 'never one row of the two');
}
// ---- a doubler's groove welds are along the column, its symbol points there ----
for (const turned of [0, 90]) {
  const { m } = model((tx) => { const c = tx.addMember({ type: 'column', profile: 'W14X90', material: 'A992', start: [0, 0, 0], end: [0, 0, 5000], rotation: turned }), g = turned * Math.PI / 180, b = tx.addMember({ type: 'beam', profile: 'W21X50', material: 'A992', start: [0, 0, 3000], end: [6000 * Math.cos(g), 6000 * Math.sin(g), 3000] }); return { id: tx.addConnection(L.newOne(tx.s, { type: 'endplate', beam: b, end: 'start', column: c, params: { dblT: 10, cstSides: 2 } })) }; });
  const b = L.build(m.state), w = b.welds.find((q) => q.whereKey === 'stiff.weld.doubler-side'); ok(w, 'a doubler with groove welds'); const d = b.byId.get(w.between.find((i) => /\.db/.test(i))), at = Sh.weldSpot(d, b.byId.get(w.between.find((i) => i !== d.id)), w), p = L.toWorld(d.frame, at.x, at.y, 0);
  ok(Math.hypot(p[0], p[1]) > d.profile.width / 2 - 1, turned + ': at an edge along the column, not at an end over its middle', p.map(Math.round)); near(p[2], (d.start[2] + d.end[2]) / 2, 1, 'half way up');
}
// ---- two angles back to back are called what they are where they are drawn as one ----
{
  const { m, out } = model((tx) => { const c = column(tx, 'W10X49'), br = tx.addMember({ type: 'brace', profile: '2L4X4X3/8X1/2', material: 'A36', start: [0, 0, 1000], end: [3000, 0, 4000] }); return { c, br }; }), b = L.build(m.state), k = marks(b), name = b.byId.get(out.br).pair, asm = k.asmMark.get(out.br);
  same(name, '2L4x4x3/8x1/2', 'the member\'s name'); ok(words(sheet(m, 'elevation:y:A')).some((q) => q.includes(asm + ' ' + name)), 'on the elevation'); const t = words(sheet(m, 'assembly:' + asm)); ok(t.some((q) => q.includes(name) && /no attached parts/.test(q)), 'and its assembly, the second angle no attached part of it', t.filter((q) => /L4/.test(q))); ok(t.includes('L4x4x3/8'), 'the list has each angle as it is cut');
}
// ---- the size of the tab's weld on a detail stands clear of the lines of the column's far flange ----
for (const W of ['W8X31', 'W10X49', 'W12X65', 'W14X90', 'W24X76']) {
  const { m } = model((tx) => { const c = column(tx, W), [b] = beams(tx, c, [[6000, 'W21X50']]); return { id: tx.addConnection(L.newOne(tx.s, { type: 'moment', beam: b, end: 'start', column: c, params: { flangeJoin: 1, weld: 7 } })) }; }), s = sheet(m, 'field:1'), figs = s.items.filter((i) => i.k === 'text' && i.s === '7' && i.h === 2), up = s.items.filter((i) => i.k === 'path' && i.pts.length === 2 && Math.abs(i.pts[0][0] - i.pts[1][0]) < 0.01 && Math.abs(i.pts[0][1] - i.pts[1][1]) > 20);
  ok(figs.length === 2 && up.length >= 3, W + ': the figures and the lines', [figs.length, up.length]); ok(figs.every((f) => !up.some((l) => l.pts[0][0] > f.x - 1.6 && l.pts[0][0] < f.x + 0.2)), W + ': no flange line through them');
}
K.done();
