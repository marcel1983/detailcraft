#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-edge-sheet.mjs — studs and pour stops on the plan of a steel deck (cover/edge-draw.js, deck-sheet.js): [n] at each beam, the marks of the stops, the section through each kind of edge, the lists; no word over another and no line
 * through one on any paper, in both units and three languages; and that a floor without them is drawn as it was. By keys and numbers. Invented floors only.
 *   node bin/test-detailcraft-edge-sheet.mjs [--build dev]
 */
import path from 'node:path';
import fs from 'node:fs';
import { register } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), arg = (k) => { const i = process.argv.indexOf(k); return i < 0 ? null : process.argv[i + 1]; };
const APP = process.env.DETAILCRAFT_APP || path.join(ROOT, 'public_html/assets/apps/detailcraft', arg('--build') || 'dev'), load = (f) => import(pathToFileURL(path.join(APP, f)).href), I = await load('i18n.js'), t = I.t;
register('data:text/javascript,' + encodeURIComponent(`export async function resolve(s, c, n) { return s === 'three' ? { url: '${pathToFileURL(path.join(ROOT, 'public_html/assets/vendor')).href}/three/current/three.module.js', format: 'module', shortCircuit: true } : n(s, c); }`));
const LANGS = ['en', 'es-MX', 'es-ES'], words = Object.fromEntries(LANGS.map((l) => [l, JSON.parse(fs.readFileSync(path.join(APP, 'lang', l + '.json'), 'utf8'))])), speak = (l) => I.init({ locale: l, strings: { ...words.en, ...words[l] } }); I.init({ strings: words.en });
let pass = 0, fail = 0;
const say = (v) => String(typeof v === 'string' ? v : JSON.stringify(v)).slice(0, 700), ok = (c, m, x = '') => { if (c) pass++; else { fail++; console.log('FAIL ' + m + (x === '' ? '' : ' — ' + say(x))); } };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m, say(a) + ' vs ' + say(b));
const part = async (name, fn) => { try { await fn(); } catch (e) { ok(false, name + ': ' + String(e.stack).split('\n').slice(0, 5).join(' | ')); } };
const Md = await load('model.js'), Bu = await load('build.js'), Cb = await load('cover/cover-build.js'), Ds = await load('cover/deck-supports.js'), Dd = await load('cover/deck-sheet.js'), Sh = await load('cover/shapes.js'), Dr = await load('drawings.js'), Mr = await load('marks.js'), Nm = await load('numbering.js'), Pdf = await load('pdf.js'), Sr = await load('cover/stud-ribs.js'), Sp = await load('cover/stop-plate.js'), Kc = await load('cover/marks.js');
const BAY = 9144, T = 165.1, Z = 4000, OVER = 150;
const built = (m) => { const b = Bu.build(m.state); b.covers = Cb.coversMade(m.state, b); return b; }, setOf = (m, o = {}, b = built(m)) => Dr.drawingSet(m.state, b, (Nm.markParts || Mr.markParts)(b), o), plans = (S) => S.sheets.filter((s) => s.id.startsWith('deck:')), texts = (s) => s.items.filter((i) => i.k === 'text').map((i) => i.s), all = (L) => L.flatMap(texts);
/** nx by ny bays, one slab over all of them or over each, a deck on each slab whose ribs cross the beams along y; girders along x. */
function floor({ nx = 1, ny = 1, slabs = 1, over = OVER, step = 3048, stops = [{ edge: 'all' }], studs = {}, open = [], deck = {}, plates = false } = {}) {
  const m = new Md.Model(Md.starterState('Deck')), ids = [], beams = [], W = nx * BAY, L = ny * BAY; m.change('made', (tx) => {
    const line = (a, b, p = 'W16x31') => tx.addMember({ type: 'beam', profile: p, position: 'top', start: [...a, Z - T], end: [...b, Z - T] }); for (let j = 0; j < ny; j++) for (let k = 0; k <= Math.round(W / step); k++) beams.push(line([k * step, j * BAY], [k * step, (j + 1) * BAY])); for (let j = 0; j <= ny; j++) for (let i = 0; i < nx; i++) line([i * BAY, j * BAY], [(i + 1) * BAY, j * BAY], 'W21x44');
    for (let i = 0; i < slabs; i++) { const a = i ? W * i / slabs : -over, b = i === slabs - 1 ? W + over : W * (i + 1) / slabs; ids.push(tx.addRc({ kind: 'slab', x: (a + b) / 2, y: L / 2, z: Z, L: b - a, B: L + 2 * over, t: T, bot: { on: false }, ...(i || !open.length ? {} : { open }) })); }
  });
  for (const id of ids) { const w = Ds.deckFor(m.state, built(m), id, { shape: 'C3', label: '22', t: Sh.thicknessOf(Sh.shapeOf('C3'), '22'), ...deck }); m.change('deck', (tx) => tx.addCover({ ...w, ...(stops ? { deck: { ...w.deck, stops } } : {}) })); }
  if (studs) m.change('studs', (tx) => Sr.putStuds(tx, beams, built(m), { choices: studs })); if (plates) { const b = built(m); m.change('plates', (tx) => { for (const made of b.covers.values()) Sp.makePlates(tx, made, null, { t: 9.5 }); }); } return m;
}
const HOLE = [{ x: 1000, y: -1500, w: 900, h: 900 }];
const SCENES = {
  bay: () => floor({ studs: { rows: 2, want: 40, gage: 76 } }),
  hole: () => floor({ nx: 2, open: HOLE, stops: [{ edge: 'all' }, { edge: 'holes' }, { edge: 'c1', gauge: '12' }] }),
  three: () => floor({ nx: 3, ny: 2, slabs: 3, studs: { rows: 2, want: 47, gage: 76 }, over: 200 }),
  plate: () => floor({ over: 300, stops: [{ edge: 'all', kind: 'plate' }], plates: true }),
  many: () => floor({ nx: 2, ny: 1, stops: [{ edge: 'all' }, { edge: 'c0', gauge: '10', lip: 40 }, { edge: 'c1', kind: 'plate' }, { edge: 'c2', gauge: '12', leg: 60 }, { edge: 'c3', kind: 'none' }, { edge: 'holes', gauge: '16' }], open: HOLE }),
  thin: () => floor({ nx: 2, step: 1524, studs: { rows: 1 } }),
  mixed: () => { const m = floor({ nx: 2, studs: { rows: 2, want: 40, gage: 76 } }); m.change('others', (tx) => m.state.members.filter((q) => q.studs).forEach((q, i) => { if (i % 3) tx.updateMember(q.id, { studs: i % 3 === 1 ? { ...q.studs, d: 16, length: 127 } : { ...q.studs, toward: 'start' } }); })); return m; },
};
const PAPERS = ['A1', 'A3', 'A4'];

const width = (i) => Pdf.textWidth(i.s, i.h, i.bold);
function corners(i, by = 0) { const w = width(i), a = i.rot || 0, c = Math.cos(a), s = Math.sin(a), d = i.align === 'center' ? -w / 2 : i.align === 'right' ? -w : 0; return [[d - by, -0.15 * i.h - by], [d + w + by, -0.15 * i.h - by], [d + w + by, 0.72 * i.h + by], [d - by, 0.72 * i.h + by]].map(([u, v]) => [i.x + u * c - v * s, i.y + u * s + v * c]); }
function over(s) { const L = s.items.filter((i) => i.k === 'text' && i.s.trim()).map((i) => [i.s, corners(i)]), out = []; for (let i = 0; i < L.length; i++) for (let j = 0; j < i; j++) if (Dd.meets(L[i][1], L[j][1])) out.push(L[i][0] + ' / ' + L[j][0]); return out; }
const offSheet = (s) => s.items.filter((i) => i.k === 'text' && corners(i).some(([x, y]) => x < 10 || y < 10 || x > s.w - 10 || y > s.h - 10)).map((i) => i.s);
/** Does a line of the drawing go through the letters of a word? A box drawn in by 0.15 mm, so that one that touches is none. */
function struck(s, want = () => true) {
  const L = s.items.filter((i) => i.k === 'text' && i.s.trim() && want(i)).map((i) => [i.s, corners(i, -0.15)]), P = s.items.filter((i) => i.k === 'path').flatMap((i) => [...i.pts.slice(1).map((p, k) => [i.pts[k], p]), ...(i.closed ? [[i.pts.at(-1), i.pts[0]]] : [])]), out = [];
  for (const [w, q] of L) for (const [a, b] of P) { const x = Math.min(...q.map((p) => p[0])), X = Math.max(...q.map((p) => p[0])), y = Math.min(...q.map((p) => p[1])), Y = Math.max(...q.map((p) => p[1])); if (Math.max(a[0], b[0]) < x || Math.min(a[0], b[0]) > X || Math.max(a[1], b[1]) < y || Math.min(a[1], b[1]) > Y) continue; const l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 1e-6) continue; const n = [-(b[1] - a[1]) / l * 0.01, (b[0] - a[0]) / l * 0.01], z = [[a[0] + n[0], a[1] + n[1]], [b[0] + n[0], b[1] + n[1]], [b[0] - n[0], b[1] - n[1]], [a[0] - n[0], a[1] - n[1]]]; if (Dd.meets(q, z)) { out.push(w); break; } } return out;
}

if (process.env.SHOTS) {   // pictures, for who looks at them: [[scene, paper, units, language, which sheet]]
  const esc = (x) => x.replace(/&/g, '&amp;').replace(/</g, '&lt;'); for (const [name, paper, units, l, n] of JSON.parse(process.env.SHOTS)) {
    speak(l); const P = plans(setOf(SCENES[name](), { paper, dims: { units } })), s = P[n]; if (!s) { console.log('none', name, P.length); continue; } const y = (v) => (s.h - v).toFixed(2), body = s.items.map((i) => (i.k === 'text' ? `<text transform="translate(${i.x} ${y(i.y)}) rotate(${-(i.rot || 0) * 180 / Math.PI})" font-size="${i.h}" font-family="Arial" ${i.bold ? 'font-weight="bold" ' : ''}text-anchor="${{ center: 'middle', right: 'end' }[i.align] || 'start'}">${esc(i.s)}</text>` : i.k === 'circle' ? `<circle cx="${i.c[0]}" cy="${y(i.c[1])}" r="${i.r}" stroke="#000" stroke-width="${i.w}" fill="${i.fill ? '#000' : 'none'}"/>` : i.k === 'path' ? `<path d="M${i.pts.map((p) => p[0].toFixed(2) + ' ' + y(p[1])).join('L')}${i.closed ? 'Z' : ''}" stroke="#000" stroke-width="${i.w}" fill="${i.fill ? '#000' : 'none'}"${i.dash ? ` stroke-dasharray="${i.dash.join(' ')}"` : ''}/>` : '')).join('');
    const k = Math.min(4.4, 1900 / s.w), f = [name, paper, units, l, n].join('-'); fs.writeFileSync(path.join(process.env.OUT, f + '.html'), `<body style="margin:0;background:#fff"><svg xmlns="http://www.w3.org/2000/svg" width="${s.w * k}" height="${s.h * k}" viewBox="0 0 ${s.w} ${s.h}">${body}</svg>`); console.log(f, P.length, s.scale, Math.ceil(s.w * k), Math.ceil(s.h * k)); } process.exit(0);
}

await part('what is on it', () => {
  const m = SCENES.bay(), b = built(m), [s] = plans(setOf(m, { paper: 'A1' }, b)), L = texts(s), K = Kc.coverMarks(m.state, b).stops; ok(L.filter((x) => x.startsWith('[40]')).length >= 2, '40 on each beam', L.filter((x) => x.startsWith('['))); ok(L.some((x) => /^\[40\] 10x2, 20x1$/.test(x)), 'and how many ribs have two', L.filter((x) => x.startsWith('['))); ok(L.join(' ').includes(t('deck.plan.studs.how').slice(0, 30)), 'what the figure means is said');
  ok(K.length > 0 && K.every((k) => L.some((x) => x.startsWith(k.mark + '  ' + k.gauge + ' ga  '))), 'each stop with its mark, gauge and overhang', L.filter((x) => x.startsWith('PS'))); ok(K.every((k) => s.coverMarks.includes(k.mark)), 'whose marks are kept when it is issued', s.coverMarks); ok(L.some((x) => x.startsWith(t('deck.plan.d.edge'))), 'a section through the edge'); ok(L.includes(t('clist.stops')), 'and their list'); ok(s.dims.some((d) => d.view === 'deck:edge'), 'with its dimensions', s.dims.map((d) => d.view));
  ok(L.every((x) => !/undefined|NaN|\$\{|\{\w+\}|^(deck|cdwg|clist|cover|stop|studs)\.[a-z]/.test(x)) && s.items.every((i) => (i.pts || [i.c || [i.x, i.y]]).flat().every(Number.isFinite)), 'no word and no place is missing', L.filter((x) => /undefined|NaN|\{|^(deck|cdwg|clist|cover|stop)\./.test(x)));
  const P = plans(setOf(SCENES.plate(), { paper: 'A1' })); ok(all(P).some((x) => x.startsWith(t('stop.kind.plate'))), 'bent plate is said by its name', all(P).filter((x) => /late/.test(x))); const M = plans(setOf(SCENES.many(), { paper: 'A1' })); eq(all(M).filter((x) => x.startsWith(t('deck.plan.d.edge') + '  ')).length <= 4, true, 'four sections at the most');
});
await part('where in the rib, and beams that do not have the same', () => {
  const m = floor({ studs: {} }), B = m.state.members.filter((q) => q.profile === 'W16x31'), sheet = () => plans(setOf(m, { paper: 'A1' }))[0], foot = (s) => { const k = s.items.find((i) => i.k === 'text' && i.s.startsWith(t('deck.plan.d.slab'))), P = s.items.filter((i) => i.k === 'path' && i.closed && i.pts.length === 8 && i.pts.every(([x, y]) => x > k.x && x < k.x + 75 && y < k.y && y > k.y - 50))[0].pts.map((p) => p[0]), low = s.items.filter((i) => i.k === 'path' && i.w === 0.45 && i.pts.every(([x, y]) => x > k.x && x < k.x + 75 && y < k.y && y > k.y - 50)).filter((i) => Math.abs(i.pts[0][1] - i.pts[1][1]) < 1e-6).map((i) => i.pts).sort((a, b) => a[0][1] - b[0][1]), y0 = low[0][0][1], c = (Math.min(...P) + Math.max(...P)) / 2, L = low.filter((q) => Math.abs(q[0][1] - y0) < 1e-6).flat().map((p) => p[0]).filter((x) => Math.abs(x - c) < 14); return c - (Math.min(...L) + Math.max(...L)) / 2; };
  const s = sheet(), L = texts(s).join(' '); eq(B[1].studs.off, 32, '32 beside the middle is proposed'); ok(L.includes('32 from the middle of the rib') && L.includes('nearer end'), 'the sheet says how far and to which side', texts(s).filter((x) => /Stud|rib/.test(x))); ok(Math.abs(foot(s) - 3.2) < 0.3, 'and the section at 1:10 has it there', foot(s)); ok(!texts(s).some((x) => /^\[\d+\] [A-Z]/.test(x)) && !L.includes('[n] A'), 'all alike: no letters');
  m.change('one', (tx) => tx.updateMember(B[1].id, { studs: { ...B[1].studs, d: 16, length: 127 } })); m.change('end', (tx) => tx.updateMember(B[2].id, { studs: { ...B[2].studs, toward: 'end' } })); const q = sheet(), T = texts(q), all1 = T.join(' '); eq(T.filter((x) => /^\[\d+\]/.test(x)).map((x) => x.split(' ')[1]).sort(), ['A', 'A', 'B', 'C'], 'each beam has the letter of its studs'); ok(['[n] A: Stud 19 x 115', '[n] B: Stud 16 x 127', '[n] C: Stud 19 x 115', 'toward the top of the plan'].every((x) => all1.includes(x)), 'and the sheet says what each is', T.filter((x) => /\[n\]|plan/.test(x)));
  const two = floor({ studs: { rows: 2, gage: 76 }, step: BAY }), P = plans(setOf(two, { paper: 'A1' }))[0]; ok(texts(P).join(' ').replace(/\s+/g, ' ').includes('76 between two in one rib'), 'two side by side: how far apart', texts(P).filter((x) => /Stud/.test(x)));
});
/** The low ribs in the sections through the edges whose ribs go along them: [[from, to]] in mm from the end of the deck, here the edge of the slab, inward. */
const edgesOf = (L) => L.flatMap((s) => s.items.filter((i) => i.k === 'text' && i.s.startsWith(t('deck.plan.d.edge'))).map((h) => { const k = Number(/1:(\d+)/.exec(h.s)[1]), on = s.items.filter((i) => i.k === 'path' && i.pts.every(([x, y]) => x > h.x - 3 && x < h.x + 76 && y < h.y && y > h.y - 46)), edge = Math.max(...on.filter((i) => i.w === 0.4).flatMap((i) => i.pts.map((p) => p[0]))), P = on.filter((i) => i.w === 0.4).map((i) => i.pts.map(([x, y]) => [(edge - x) * k, y])), low = Math.min(...P.flat().map((p) => p[1])); return P.length < 2 ? null : P.filter((q) => q.every((p) => Math.abs(p[1] - low) < 0.01)).map((q) => q.map((p) => p[0]).sort((a, b) => a - b)); }).filter((q) => q?.length));
await part('the ribs in the section of an edge are where they are', () => {
  const PITCH = 304.8, FLAT = 65, seen = new Set(); for (const by of [0, 76, 152.4, 230]) {
    const m = floor({ studs: null }), w = m.state.covers[0]; m.change('line', (tx) => tx.editCover(w.id, { start: w.start + by })); const b = built(m), D = edgesOf(plans(setOf(m, { paper: 'A1' }, b))), { rules, plane: P } = b.covers.get(w.id); ok(D.length >= 1, by + ': drawn', D);
    // the middles of the low ribs, from the start line of the sheets, to 3 mm, for the end of the deck is looked for in steps of 2: the line of them, and the two edges along the ribs at y = -150 and 9294
    const mids = (y, k) => { const u = (y - P.o[1]) * P.u[1], c = k * P.u[1]; return Array.from({ length: 9 }, (_, i) => i - 4).map((i) => { const near = Math.round((u - rules.start) / PITCH); return (rules.start + (near + i) * PITCH - u) / c; }); }, real = [mids(-OVER, 1), mids(BAY + OVER, -1)];
    for (const ribs of D) { const last = Math.max(...ribs.flat()), off = (v, c) => Math.abs(v - c); seen.add(ribs.flat().map(Math.round).join()); ok(real.some((l) => ribs.every(([p, e]) => l.some((c) => p > c - FLAT - 3 && e < c + FLAT + 3)) && l.filter((c) => c > 3 && c < last - 3).every((c) => ribs.some(([p, e]) => Math.min(off(p, c), off(e, c)) < 3))), by + ': the folds are at those of the sheets', [ribs, real.map((l) => l.filter((v) => v > -200 && v < 500))]); }
  }
  ok(seen.size >= 4, 'another start line, another section', [...seen]); ok(all(plans(setOf(floor({ studs: null }), { paper: 'A1' }))).filter((x) => x === t('cdwg.rough')).length >= 4, 'and it is said that the shape of the rib is indicative');
});
await part('what stands is counted, and no weld where there is no beam', () => {
  const m = floor({ studs: { rows: 2, want: 40, gage: 76, clear: true } }), [, b] = m.state.members.filter((q) => q.studs), x = b.studs.at[2].x; m.change('post', (tx) => tx.addMember({ type: 'column', profile: 'HSS4x4x1/4', start: [3048, x, Z - T], end: [3048, x, Z + 2000] })); const L = all(plans(setOf(m, { paper: 'A1' }))).filter((v) => /^\[\d+\] /.test(v)); ok(L.includes('[38] 9x2, 20x1') && L.includes('[40] 10x2, 20x1'), 'two left out: in neither number', L); for (const v of L) eq(v.split(' ').slice(1).reduce((n, q) => { const [r, k] = q.replace(',', '').split('x').map(Number); return n + r * k; }, 0), Number(/\d+/.exec(v)[0]), v + ' adds up');
  const H = all(plans(setOf(floor({ stops: [{ edge: 'holes' }], open: [{ x: -1500, y: 0, w: 900, h: 900 }], studs: null }), { paper: 'A1' }))); ok(H.includes(t('deck.plan.edge.loose')) && H.some((v) => v.includes('no beam under')), 'an opening with no beam: the section says that', H.filter((v) => /beam|weld/.test(v))); ok(!H.some((v) => /^weld |welds hold/.test(v)), 'and no weld', H.filter((v) => /weld/.test(v)));
});
await part('a floor without them is as it was', () => {
  const plain = floor({ stops: null, studs: null }), m = floor({ stops: null, studs: null }), b0 = plans(setOf(plain, { paper: 'A3' })); m.change('old', (tx) => { for (const q of m.state.members.filter((x) => x.profile === 'W16x31')) tx.updateMember(q.id, { studs: { d: 19, length: 100, rows: 1, gage: 0, mode: 'uniform', spacing: 300, e1: 150, e2: 150, where: 'field', slab: 'perp' } }); }); const b1 = plans(setOf(m, { paper: 'A3' }));
  eq(b1.map((s) => s.items.length), b0.map((s) => s.items.length), 'studs by distance are not told of, as before'); ok(!all(b0).some((x) => /^\[\d+\]|^PS/.test(x)), 'and no mark'); m.change('one', (tx) => Sr.putStuds(tx, [m.state.members.find((x) => x.profile === 'W16x31').id], built(m), {})); ok(all(plans(setOf(m, { paper: 'A1' }))).filter((x) => /^\[\d+\]/.test(x)).length >= 4, 'with one beam in the ribs all are told', all(plans(setOf(m, { paper: 'A1' }))).filter((x) => /^\[/.test(x)));
});
await part('no word over another, no line through a word', () => {
  for (const [name, make] of Object.entries(SCENES)) { const m = make(), b = built(m), N = [...b.studs.values()].filter((q) => q.member).length; for (const l of name === 'bay' || name === 'many' ? LANGS : ['en']) { speak(l); for (const paper of PAPERS) for (const units of ['mm', 'ftin']) {
    const P = plans(setOf(m, { paper, dims: { units } }, b)), id = [name, paper, units, l].join(' '), A = all(P); eq(P.flatMap((s) => over(s).map((x) => s.number + ' ' + x)), [], id + ': none over another'); eq(P.flatMap(offSheet), [], id + ': none beside the paper'); eq(P.flatMap((s) => struck(s, (i) => /^\[\d+\]|^PS\d|%|ga\b/.test(i.s) || i.s.startsWith(t('stop.kind.plate'))).map((x) => s.number + ' ' + x)), [], id + ': no line through a mark or a number');
    const told = A.filter((x) => /^\[\d+\]/.test(x)).length, listed = A.filter((x) => /  \[\d+\]/.test(x)).reduce((v, x) => v + Number(/\((\d+)\)$/.exec(x)?.[1] || 1), 0); ok(told + listed >= N, id + ': no beam is left out', [told, listed, N]); ok(Kc.coverMarks(m.state, b).stops?.every((k) => A.some((x) => x === k.mark || x.startsWith(k.mark + '  '))) ?? name === 'plate', id + ': nor a stop', A.filter((x) => x.startsWith('PS')));
  } } } speak('en');
});

console.log(`\ntest-detailcraft-edge-sheet: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
