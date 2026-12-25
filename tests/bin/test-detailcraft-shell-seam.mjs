#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-shell-seam.mjs: a plate rolled until it closes on itself: its seam is a weld like the others, in the model, the weld list and on its drawings; and what else the
 * sheets of formed plates have to say: a top that stands off to the side, the size of a pipe's opening, a twisted plate from its end.   node tests/bin/test-detailcraft-shell-seam.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), APP = path.join(ROOT, 'public_html/assets/apps/detailcraft/dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href), words = (l) => JSON.parse(fs.readFileSync(path.join(APP, 'lang/' + l + '.json'), 'utf8'));
const I = await load('i18n.js'); I.init({ strings: words('en') });
const { Model } = await load('model.js'), { build } = await load('build.js'), { markParts } = await load('marks.js'), { shopSet, shopWeldText } = await load('shop.js'), { drawingSet } = await load('drawings.js'), { putGen } = await load('gen-make.js');
const { cleanHandWeld } = await load('hand-welds.js'), { weldRows } = await load('weld-list.js'), T = await load('transform.js'), { writeIfc } = await load('ifc.js'), { compareModels } = await load('cmp-diff.js').catch(() => ({}));
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL ' + m); } }, near = (a, b, e, m) => ok(Math.abs(a - b) <= e, `${m}: ${a} against ${b}`);
const put = (rec) => { const m = new Model(); m.change('g', (tx) => putGen(tx, { rec: { kind: 'shell', ...rec }, tr: I.t })); return m; }, all = (s) => s.items.filter((i) => i.k === 'text').map((i) => i.s).join(' | ');
const sheets = (m) => { const b = build(m.state), k = markParts(b), weld = (p) => { const w = b.welds.find((x) => x.between.includes(p.id)); return w ? shopWeldText(w) : ''; }; return { b, k, asm: drawingSet(m.state, b, k, { date: '2026-01-01' }).sheets.find((s) => s.kind === 'assembly'), part: shopSet(b, k, { state: m.state, model: 'x', date: '2026-01-01', weld }).sheets.find((s) => b.byId.get(s.partId).shell) }; };
const isSelf = (w) => w.between[0] === w.between[1];

for (const [name, rec, n] of [['cylinder', { shape: 'cylinder', d0: 600, h: 800 }, 1], ['cone', { shape: 'cone' }, 1], ['cone turned', { shape: 'cone', seam: 40 }, 1], ['two courses', { shape: 'cone', courses: 2, plates: 1 }, 2], ['rectangle to round', { shape: 'rect' }, 1], ['no bevel', { shape: 'cone', bev: 0, t: 6 }, 1]]) {
  const m = put(rec), { b, k, asm, part } = sheets(m), own = b.welds.filter(isSelf); ok(own.length === n && !b.problems.length, `${name}: ${own.length} seams welded, nothing against them ` + b.problems.map((p) => p.text));
  const p = b.byId.get(own[0].between[0]), e = p.shell.edges.s0, L = Math.hypot(...[0, 1].map((i) => p.shell.flat(e.sB, 1)[i] - p.shell.flat(e.sA, 0)[i])); near(own[0].length, L, L * 0.01, name + ': as long as the seam'); ok(own[0].kind === 'cjp', name + ': complete penetration');
  const rows = weldRows(m.state, b, k).filter((r) => r.parts === k.partMark.get(p.id)); ok(rows.length >= 1 && rows[0].length > 0, name + ': in the weld list, by its one mark');
  for (const [what, s] of [['part', part], ['assembly', asm]]) ok(/CJP/.test(all(s)) && s.marks.some((q) => q.kind === 'weld') && !/undefined|NaN|hweld\.|shell\./.test(all(s)), `${name}: its symbol on the ${what} sheet`);
  ok(/weld its own seam/.test(all(part)) && !/not in the weld list/.test(all(part)) && /with itself/.test(all(asm)), name + ': and in words'); ok(!/, *(\||$)/.test(all(part).split(' | ').filter((q) => /^Weld/.test(q)).join('|')), name + ': no comma left over');
}
{ const m = put({ shape: 'cone', joint: 'none' }), { b, part } = sheets(m); ok(!b.welds.length && /not in the weld list/.test(all(part)), 'with no weld asked: none, and the drawing says so'); }
{ const m = put({ shape: 'cone', plates: 2 }), b = build(m.state); ok(b.welds.length === 2 && !b.welds.some(isSelf), 'in two plates: two seams, none with itself'); }
// ---- kept, undone, copied, mirrored ----
{
  const m = put({ shape: 'ecc', ey: 100, c1: 10 }), text = m.toJSON(), q = new Model(); q.load(text); ok(q.toJSON() === text && build(q.state).welds.some(isSelf), 'saved and read again, the same');
  const refs = m.state.members.map((x) => ({ kind: 'member', id: x.id })); m.change('m', (tx) => T.transformRefs(tx, tx.s, refs, T.mirrorXf([5000, 0], [5000, 1000]))); let b = build(m.state); ok(b.welds.filter(isSelf).length === 1 && !b.problems.length, 'mirrored: still on its seam ' + b.problems.map((p) => p.text));
  m.change('r', (tx) => T.transformRefs(tx, tx.s, refs, T.rotateXf([0, 0], 30))); b = build(m.state); ok(b.welds.filter(isSelf).length === 1 && !b.problems.length, 'turned: too'); m.undo(); m.undo(); ok(m.toJSON() === text, 'and back');
  ok(!/NaN|undefined/.test(writeIfc(m.state, build(m.state), markParts(build(m.state)), []).replace(/'[0-9A-Za-z_$]{22}'/g, '')), 'IFC is written');   // an identifier is 22 letters by chance: it can hold "NaN"
}
// ---- a weld of a part with itself is only that ----
{
  const m = put({ shape: 'cone' }), w = m.state.welds[0], line = w.at.pts; ok(cleanHandWeld(w), 'read'); ok(!cleanHandWeld({ ...w, at: { kind: 'edge', part: w.on[0], loop: 0, edge: 0, from: 0, to: null, v: 1 } }), 'an edge of a flat plate with itself is not');
  const s = structuredClone(m.state); s.welds[0].at.pts = line.map(([x, u, v]) => [x, -u, -v]); let b = build(s); ok(!b.welds.length && b.problems.some((p) => p.hard && /with itself/.test(p.text)), 'away from the seam: not made, and said');
  const c = structuredClone(m.state); const q = c.members.find((x) => x.shell); q.shell.to = 300; b = build(c); ok(!b.welds.length && b.problems.some((p) => p.hard), 'the plate does not close any more: not made, and said');
}
// ---- what stands off to the other side ----
{
  const { asm } = sheets(put({ shape: 'ecc', ex: 200, ey: 250 })), w = all(asm); ok(/off center over the whole height by 200 \(toward 0°\) and 250 \(toward 90°\)/.test(w), 'an eccentric cone: both offsets in words'); ok(asm.dims.some((d) => Math.abs((d.value ?? d.v ?? 0) - 450) < 1.5) || /\b450\b/.test(w), 'and measured from the side');
  ok(!/off center/.test(all(sheets(put({ shape: 'cone' })).asm)), 'a straight cone says nothing of it'); const two = all(sheets(put({ shape: 'ecc', ex: 0, ey: 250, courses: 2 })).asm); ok(/by 0 \(toward 0°\) and 250 \(toward 90°\)/.test(two), 'in two courses: over the whole height');
  ok(/\b920\b/.test(all(sheets(put({ shape: 'rect' })).asm)), 'a rectangle to round: the other side of the rectangle too');
}
// ---- the opening is not the pipe ----
{ const w = all(sheets(put({ shape: 'cylinder', d0: 1200, noz: '90 500 HSS4.500x0.237 150' })).part); ok(/Opening A: 116\.3 across/.test(w) && /clearance/.test(w) && !/pipe of 116/.test(w), 'an opening: its own size, with its clearance'); }
// ---- a twisted plate from its end ----
for (const turn of [45, -120, 400]) { const { part, asm } = sheets(put({ shape: 'twist', w: 200, h: 2000, turn, lim: 5 })); for (const [k, s] of [['part', part], ['assembly', asm]]) { const l = s.items.filter((i) => i.k === 'path' && i.vw === (k === 'part' ? 'along' : 'side') && !i.dim); ok(l.length > 3 && l.length < 12 && all(s).includes(Math.abs(turn) + '°'), `twisted ${turn}°, ${k}: its end in a few lines, with the angle: ${l.length}`); } }
console.log(`shell-seam: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
