#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-stud-rules.mjs — what is said of the studs of a beam under a slab on steel deck (cover/stud-rules.js). Each limit on both its sides, by hand. Invented floors only.
 *   node bin/test-detailcraft-stud-rules.mjs [--build dev]
 *
 * The 3 x 12 deck: a low rib every 304.8, 152.4 wide on average, 76.2 deep: a 19 mm stud is in it while it is no more than 76.2 - 9.5 = 66.7 from its middle.
 */
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), arg = (k) => { const i = process.argv.indexOf(k); return i < 0 ? null : process.argv[i + 1]; };
const APP = process.env.DETAILCRAFT_APP || path.join(ROOT, 'public_html/assets/apps/detailcraft', arg('--build') || 'dev'), load = (f) => import(pathToFileURL(path.join(APP, f)).href), I = await load('i18n.js');
I.init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
let pass = 0, fail = 0;
const say = (v) => String(typeof v === 'string' ? v : JSON.stringify(v)).slice(0, 700), ok = (c, m, x = '') => { if (c) pass++; else { fail++; console.log('FAIL ' + m + (x === '' ? '' : ' — ' + say(x))); } }, eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m, say(a) + ' vs ' + say(b));
const part = async (name, fn) => { try { await fn(); } catch (e) { ok(false, name + ': ' + String(e.stack).split('\n').slice(0, 4).join(' | ')); } };
const Md = await load('model.js'), Bu = await load('build.js'), Cb = await load('cover/cover-build.js'), Ds = await load('cover/deck-supports.js'), Sr = await load('cover/stud-ribs.js');

const Z = 4000, P = 304.8, L = 9144, S0 = { d: 19, length: 114.3, rows: 1, every: 1, off: 0, aside: 0, e1: 75, e2: 75 }, built = (m) => { const b = Bu.build(m.state); b.covers = Cb.coversMade(m.state, b); return b; };
function floor({ slabs = [[0, 6096]], y0 = 0, B = L, t = 165.1, o = {}, slab = {}, start = null, along = null, deck = true } = {}) {
  const m = new Md.Model(Md.emptyState('Studs')), id = { s: [], d: [] };
  m.change('steel', (tx) => { const b = (a, c) => tx.addMember({ type: 'beam', profile: 'W16x31', position: 'top', start: [...a, Z], end: [...c, Z] }); b([0, 0], [0, L]); id.b = b([3048, 0], [3048, L]); b([6096, 0], [6096, L]); if (along !== null) id.g = b([0, 10 * P - along], [3048, 10 * P - along]); for (const [a, c] of slabs) id.s.push(tx.addRc({ kind: 'slab', x: (a + c) / 2, y: y0 + B / 2, z: Z + t, L: c - a, B, t, bot: { on: false }, ...slab })); });
  if (deck) id.s.forEach((s, i) => { const w = Ds.deckFor(m.state, built(m), s, { shape: 'C3', label: '22', dir: 0, ...o, ...(start?.[i] !== undefined ? { start: start[i] } : {}) }); m.change('deck', (tx) => id.d.push(tx.addCover(w))); }); return { m, id };
}
const over = (S, id) => { const b = built(S.m); return Sr.deckOver(S.m.state, b.byId.get(id), { covers: b.covers }); }, put = (S, spec = {}, id = S.id.b) => { const r = Sr.ribStuds(over(S, id), { ...S0, ...spec }); S.m.change('studs', (tx) => tx.updateMember(id, { studs: r.studs })); return S; }, old = (S, studs, id = S.id.b) => { S.m.change('studs', (tx) => tx.updateMember(id, { studs: { d: 19, length: 114.3, mode: 'uniform', spacing: 300, slab: 'perp', ...studs } })); return S; };
const rules = (S, id = S.id.b) => Sr.studState(S.m.state, built(S.m), id).problems, whys = (S, id) => rules(S, id).map((p) => p.why), one = (S, why, id) => rules(S, id).find((p) => p.why === why)?.vars, ends = { y0: -1000, B: L + 2000, start: [-L, -L] };   // a slab that goes on past the beam: no free edge near

await part('a beam with all in order', () => { eq(whys(put(floor(ends))), [], 'nothing is said'); eq(whys(floor(ends)), [], 'nor of one without studs'); eq(whys(old(floor({ ...ends, deck: false }), { slab: 'solid' })), [], 'nor of a slab without deck'); eq(whys(old(floor({ ...ends, deck: false }), { slab: 'perp', length: 300 })), [], 'whatever the studs are'); });
await part('sizes', () => {
  eq([rules(put(floor(ends), { length: 100 }))], [[{ why: 'over-deck', vars: { is: 23.8, min: 38 } }]], '100 on a deck of 76.2'); eq(one(put(floor({ ...ends, t: 120 })), 'cover'), { is: 5.7, min: 13 }, 'slab of 120'); eq(whys(put(floor({ ...ends, t: 127 }))).filter((w) => w === 'cover'), [], '12.7 is half an inch');
  const typed = (v) => { const S = floor({ ...ends, t: 200, o: {} }); S.m.change('shape', (tx) => { const id = tx.addCoverShape({ name: 'Own', source: 'A paper', use: ['deck'], form: 'deck', cover: 900, pitch: 300, depth: v.depth, ...(v.top ? { top: v.top, base: v.base } : {}) }); tx.editCover(S.id.d[0], { shape: id }); }); return put(S, { length: 150 }); };
  eq(one(typed({ depth: 90 }), 'deep'), { is: 90, max: 76.2 }, 'a deck of 90'); eq(one(typed({ depth: 75 }), 'deep'), undefined, '75 is not'); eq(one(typed({ depth: 60, top: 250, base: 260 }), 'narrow'), { is: 45, min: 50 }, 'a low rib of 45'); eq(one(typed({ depth: 60, top: 240, base: 250 }), 'narrow'), undefined, 'of 55');
});
await part('how far apart', () => {
  eq(one(put(floor({ ...ends, t: 101.6 }), { every: 3, length: 76 }), 'apart'), { is: 914.4, max: 812.8, t: 101.6 }, 'every third rib in a slab of 101.6'); eq(one(put(floor(ends), { every: 3 }), 'apart'), undefined, 'in 165.1 it may'); eq(one(put(floor(ends), { want: 10 }), 'apart'), { is: 1219.2, max: 914.4, t: 165.1 }, 'ten on the whole beam');
  const S = put(floor({ ...ends, slab: { open: [{ x: 0, y: -1000, w: 1000, h: 1500 }] } })); eq(whys(S).filter((w) => w === 'apart'), [], 'an opening between two is no gap'); eq(built(S.m).problems.filter((p) => /900 mm/.test(p.text)).length, 0, 'and it is told once'); eq(one(old(floor({ ...ends, t: 101.6 }), { spacing: 850 }), 'apart').max, 812.8, 'of an old layout too');
});
await part('the edge of the slab', () => {
  const S = put(floor({ B: 29 * P + 150 })); eq(one(S, 'free'), { is: 150, min: 200, n: 1 }, 'the slab ends 150 after the last stud'); S.m.change('light', (tx) => tx.setRcSettings({ lambda: 0.85 })); eq(one(S, 'free').min, 250, 'lightweight: 250'); eq(one(put(floor({ B: 29 * P + 205 })), 'free'), undefined, '205');
});
await part('the edge of an opening', () => {   // it begins at 3000 of the beam; the ribs before it are at 2743.2 and 9 x 304.8
  const S = (h, o = {}, studs = {}) => one(put(floor({ ...ends, slab: { open: [{ x: 0, y: 3000 + h / 2 - L / 2, w: 1000, h, ...o }] } }), studs), 'free');
  eq(S(600), { is: 57.6, min: 200, n: 1 }, '600 long: the next one is at 12 x 304.8'); eq(S(620), { is: 37.6, min: 200, n: 1 }, '620'); eq(S(440), undefined, '440: 217.6 on one side and 256.8 on the other'); eq(S(460), { is: 197.6, min: 200, n: 1 }, '460: 197.6');
  eq(S(600, { x: 500 + 12 }), undefined, 'beside the row of studs: none looks at it'); eq(S(600, { x: 500 + 9 }), { is: 57.6, min: 200, n: 1 }, 'and where the width of a stud meets it, one does'); eq(S(600, { x: 500 + 12 }, { rows: 2, gage: 76 }), { is: 57.6, min: 200, n: 1 }, 'of a pair the one on that side');
});
await part('not in the concrete', () => {
  const S = put(floor({ ...ends, slabs: [[0, 6096]] }), { rows: 2, gage: 76 }); eq(one(S, 'air'), undefined, 'inside'); const el = S.m.state.rc.elements[0].id; S.m.change('less', (tx) => tx.updateRc(el, { x: 1524, L: 3048 })); eq(rules(S).find((p) => p.why === 'air'), { why: 'air', vars: { n: 58 - 29 }, do: 'adjust' }, 'the slab ends on the middle of the beam now: one of each pair is out'); S.m.change('less', (tx) => tx.updateRc(el, { x: 1507, L: 3014 })); eq(one(S, 'air'), { n: 58 }, 'and then all of them: those at 3010 are 9.5 wide to each side');
  const O = floor({ ...ends, slab: { open: [{ x: 12 + 500, y: 0, w: 1000, h: 2000 }] } }); O.m.change('studs', (tx) => tx.updateMember(O.id.b, { studs: { ...S0, mode: 'ribs', rows: 2, gage: 76, at: Array.from({ length: 29 }, (_, i) => ({ x: (i + 1) * P })) } })); eq(one(O, 'air'), { n: 7 }, 'an opening 12 from the middle: 7 stand in it'); const G = floor({ y0: 10 * P - 20, B: 3000, along: 0 }); old(G, { slab: 'parallel', rows: 2, gage: 76, e1: 250, e2: 250 }, G.id.g); eq(one(G, 'air', G.id.g), { n: 9 }, 'of a beam along the ribs too');
});
await part('an old layout on a deck', () => {
  const S = old(floor(ends)), was = JSON.stringify(S.m.state.members), text = S.m.toJSON(); eq(one(S, 'high'), { n: 18 }, '30 studs at 300 from 150: 12 are in a low rib'); eq(rules(S).find((p) => p.why === 'high').do, 'ribs', 'and can be put in the ribs'); eq([JSON.stringify(S.m.state.members), S.m.toJSON()], [was, text], 'nothing of it changed'); eq(built(S.m).studs.get(S.id.b).at.length, 30, 'and all 30 are there');
  eq(one(old(floor(ends), { slab: 'solid' }), 'way'), { slab: 'perp' }, 'solid is not what is there');
});
await part('both sides', () => {
  const S = put(floor({ ...ends, slabs: [[0, 3048], [3048, 6096]], start: [-L, -L + 100] }), { aside: 0 }), q = rules(S).find((p) => p.why === 'line'); eq([q.vars.d, q.do, q.note], [100, 'line', true], '100 apart: a place in each, and it is said'); ok(!whys(S).includes('high') && !whys(S).includes('lost'), 'and they are in both');
  const T = put(floor(ends)); T.m.change('two', (tx) => tx.updateMember(T.id.b, { studs: { ...T.m.state.members[1].studs } })); const J = (aside) => one(put(floor({ ...ends, slabs: [[0, 3048], [3048, 6096]] }), { aside }), 'joint'); eq([J(0), J(38)], [{ n: 29, min: 33.3 }, undefined], 'on the butt joint, and 38 beside it');
});
await part('the deck changed, or is gone', () => {
  const S = put(floor(ends)), s = S.m.state.covers[0].start; S.m.change('line', (tx) => tx.editCover(S.id.d[0], { start: s - 100 })); const q = rules(S).find((p) => p.why === 'changed'); eq([q.vars, q.do], [{ same: 0, moved: 29, gone: 0, more: 1 }, 'adjust'], 'what would be otherwise'); eq(one(S, 'high'), { n: 29 }, 'and they are on high ribs'); S.m.change('del', (tx) => tx.removeCovers(S.id.d)); eq(whys(S), ['no-deck'], 'no deck there now');
});
await part('along the ribs', () => {
  const S = (along, studs = {}) => old(floor({ along }), { slab: 'parallel', spacing: 300, ...studs }, undefined); const g = (along, studs) => { const F = floor({ ...ends, along }); return old(F, { slab: 'parallel', e1: 250, e2: 250, ...studs }, F.id.g); }, row = (along, studs) => { const F = g(along, studs); return one(F, 'row', F.id.g); };
  eq(row(66), undefined, '66 from the middle: in'); eq(row(68), { n: 9, off: 68 }, '68: out'); eq([row(28, { rows: 2, gage: 76 }), row(30, { rows: 2, gage: 76 })?.n], [undefined, 9], 'two at 76: 28 in, at 30 one of each pair out'); const F = g(68); eq(rules(F, F.id.g).find((p) => p.why === 'row').do, 'shift', 'the start line can be moved');
  const N = floor({ ...ends, along: 0, o: { shape: 'C15' } }); old(N, { slab: 'parallel', rows: 2, gage: 76, length: 76.2, e1: 250, e2: 250 }, N.id.g); eq(one(N, 'narrow-row', N.id.g), { is: 53.3, min: 126 }, 'a pair in a rib of 53.3');
  const E = floor({ y0: 10 * P - 30, B: 3000, along: 0 }); old(E, { slab: 'parallel', e1: 250, e2: 250 }, E.id.g); eq(one(E, 'side', E.id.g), { is: 20.5, min: 25 }, 'the slab ends 30 beside the row'); void S;
});
await part('a part without deck', () => { const S = floor(ends); S.m.change('half', (tx) => { const w = S.m.state.covers[0], v = w.was.outline.map((p) => p[0]), a = Math.min(...v), b = Math.max(...v), s = w.was.outline.map((p) => p[1]), lo = Math.min(...s), hi = Math.max(...s), mid = (a + b) / 2; tx.editCover(w.id, { outline: [[a, lo], [mid, lo], [mid, hi], [a, hi]] }); }); put(S); const q = rules(S).find((p) => p.why === 'part-solid'); eq([q.vars.len, q.note], [4572, true], 'half of the beam'); eq(S.m.state.members.find((m) => m.id === S.id.b).studs.at.length, 14, 'has no studs: 16 to 29 of its ribs have'); });

console.log(`stud rules: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
