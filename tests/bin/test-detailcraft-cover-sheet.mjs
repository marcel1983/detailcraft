#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-cover-sheet.mjs — the drawings to lay the sheets of roofs and walls by (cover/cover-sheet.js): true lengths on a slope, equal neighbours together, the details that a surface has and no others, the
 * shape of a rib that is only indicative, every paper and unit, and that no other drawing of the job changes. Invented examples only.
 *   node bin/test-detailcraft-cover-sheet.mjs [--build dev]
 */
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), arg = (k) => { const i = process.argv.indexOf(k); return i < 0 ? null : process.argv[i + 1]; };
const APP = process.env.DETAILCRAFT_APP || path.join(ROOT, 'public_html/assets/apps/detailcraft', arg('--build') || 'dev'), load = (f) => import(pathToFileURL(path.join(APP, f)).href), I = await load('i18n.js'), t = I.t;
const words = Object.fromEntries(['en', 'es-MX', 'es-ES'].map((l) => [l, JSON.parse(fs.readFileSync(path.join(APP, 'lang', l + '.json'), 'utf8'))])); I.init({ strings: words.en });
let pass = 0, fail = 0;
const say = (v) => String(typeof v === 'string' ? v : JSON.stringify(v)).slice(0, 500), ok = (c, m, x = '') => { if (c) pass++; else { fail++; console.log('FAIL ' + m + (x === '' ? '' : ' — ' + say(x))); } };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m, say(a) + ' vs ' + say(b)), near = (a, b, m, tol = 0.01) => ok(Math.abs(a - b) <= tol, m, `${a} vs ${b}`);
const part = async (name, fn) => { try { await fn(); } catch (e) { ok(false, name + ': ' + String(e.stack).split('\n').slice(0, 4).join(' | ')); } };
const Md = await load('model.js'), Ge = await load('gen-make.js'), Bu = await load('build.js'), Fa = await load('cover/faces.js'), Cb = await load('cover/cover-build.js'), Pl = await load('cover/place.js'), Cs = await load('cover/cover-sheet.js'), Mk = await load('cover/marks.js'), Dr = await load('drawings.js'), Mr = await load('marks.js'), Nm = await load('numbering.js'), Sc = await load('scope.js'), Kc = await load('cover/marks.js');
const built = (m) => { const b = Bu.build(m.state); b.covers = Cb.coversMade(m.state, b); return b; }, marksOf = (b) => (Nm.markParts || Mr.markParts)(b), setOf = (m, o = {}, b = built(m)) => Dr.drawingSet(m.state, b, marksOf(b), o), covers = (S) => S.sheets.filter((s) => s.kind === 'cover'), texts = (s) => s.items.filter((i) => i.k === 'text').map((i) => i.s);
const hall = (rec = {}, more = {}, which = () => true) => { const m = new Md.Model(Md.starterState('Hall')); m.change('made', (tx) => Ge.putGen(tx, { rec: { kind: 'portal', spans: '24000', bays: '3x6000', eave: 5000, slope: 10, ends: 'both', purlin: '8CS2.5x070', girt: '8CS2.5x070', doors: 'L1 3000x3000', ...rec }, tr: t }));
  m.change('cover', (tx) => { for (const f of Fa.allFaces(m.state, Bu.build(m.state)).filter(which)) tx.addCover({ ...Pl.recordOf(f, { shape: 'R101', t: 0.49, label: '26', max: 8000, over: { eave: f.kind === 'roof' ? 50 : null }, fix: { ends: 7, field: 4, stitch: 600, screw: '#12-14' } }), ...more }); }); return m; };
await part('the mark of a sheet beside a door', () => {
  const m = new Md.Model(Md.starterState('Hall')); m.change('made', (tx) => Ge.putGen(tx, { rec: { kind: 'portal', spans: '24000', bays: '5x6000', eave: 6000, slope: 10, ends: 'both', purlin: '8CS2.5x070', girt: '8CS2.5x070', doors: 'L1 3000x3000' }, tr: t })); m.change('c', (tx) => { for (const f of Fa.allFaces(m.state, Bu.build(m.state))) tx.addCover(Pl.recordOf(f, { shape: 'R101', t: 0.49 })); });
  const S = covers(setOf(m))[2], span = (P, k) => { const v = P.map((p) => p[k]); return [Math.min(...v), Math.max(...v)]; }, door = S.items.map((i) => i.k === 'path' && i.closed && i.pts.length === 4 && [span(i.pts, 0), span(i.pts, 1)]).find((q) => q && Math.abs(q[0][1] - q[0][0] - 15) < 0.01 && Math.abs(q[1][1] - q[1][0] - 15) < 0.01), beside = S.items.filter((i) => i.k === 'text' && i.rot && /^WS\d+$/.test(i.s));
  ok(door && beside.length >= 3, 'the door and the marks are drawn', [door, beside.length]); eq(beside.filter((i) => i.x > door[0][0] - 1 && i.x - 2 < door[0][1] + 1 && i.y - 2 < door[1][1] && i.y + 2 > door[1][0]).map((i) => i.s), [], 'no mark is written over the door');
});

const flat = (o = {}) => { const m = new Md.Model(Md.starterState('S')); m.change('made', (tx) => tx.addCover({ phase: 1, kind: 'roof', shape: 'R101', plane: { o: [0, 0, 5000], u: [1, 0, 0], s: [0, 0.8, 0.6] }, outline: [[0, 0], [10500, 0], [10500, 6000], [0, 6000]], t: 0.49, ...o })); return m; };
const Fp = await load('frame/frame-pdf.js');
const keysOf = (m, k) => { const b = built(m); return Cs.detailsOf(b.covers.get(m.state.covers[k].id)).map((d) => d.key); };

await part('one drawing for each surface', () => {
  const m = hall(), S = covers(setOf(m)); eq(S.map((s) => s.number), ['SH-01', 'SH-02', 'SH-03', 'SH-03.2', 'SH-04', 'SH-05', 'SH-06'], 'a series of their own; what has no room goes to a second one'); eq(S.filter((s) => !/:2$/.test(s.id)).map((s) => s.id), m.state.covers.map((w) => 'cover:' + w.id), 'known by the surface');
  const A = S[0], b = built(m), P = b.covers.get(m.state.covers[0].id), K = Mk.coverMarks(m.state, b), T = texts(A); eq(A.coverMarks, [...new Set(P.laid.pieces.map((p) => K.of.get(Mk.pieceId(P, p))))].sort(), 'it says which marks it shows'); for (const k of A.coverMarks) ok(T.some((s) => s === k || s.endsWith(' x ' + k)), k + ' is written on the sheets'); ok(T.includes(t('cover.note')), 'nobody has checked the wind, and it says so'); ok(T.includes(t('cdwg.first')), 'where one begins');
  const v = (x) => A.dims.some((d) => Math.abs(d.value - x) < 1.01), e = P.laid.pieces.filter((p) => p.col === 1).sort((p, q) => p.row - q.row); ok(e.length > 1 && v(e[0].s1 - e[1].s0) && v(200), 'the end lap has its dimension', A.dims); ok(v(18000), 'the whole width'); ok(!texts(S[0]).some((s) => /undefined|NaN|cdwg\.|\$\{/.test(s)) && A.items.every((i) => (i.pts || [i.c || [i.x, i.y]]).flat().every(Number.isFinite)), 'no word and no place is missing');
});

await part('true lengths, square on', () => {
  const m = flat(), [A] = covers(setOf(m)), n = Number(A.scale.split(':')[1]), xs = A.items.filter((i) => i.k === 'path' && i.closed && i.w === 0.5 && i.vw === 'cover').map((i) => i.pts)[0], w = Math.max(...xs.map((p) => p[0])) - Math.min(...xs.map((p) => p[0])), h = Math.max(...xs.map((p) => p[1])) - Math.min(...xs.map((p) => p[1]));
  near(w * n, 10500, 'as wide as it is', 0.5); near(h * n, 6000, 'and as long as it is along the slope, not as in plan (4800)', 0.5); ok(texts(A).some((s) => s.includes('75')) && A.dims.some((d) => d.value === 6000), 'the slope is told');
  const { of } = Mk.coverMarks(m.state, built(m)), G = Cs.layoutOf(built(m).covers.get('l1') || [...built(m).covers.values()][0], of); eq(G.groups.map((g) => [g.mark, g.n]), [['RS1', 10], ['RS2', 1]], 'equal neighbours are together'); eq(G.columns.map((c) => [c.n, Math.round(c.wide)]), [[10, 1008], [1, 420]], 'and so are the columns'); ok(texts(A).includes('10 x RS1') && texts(A).some((s) => s.startsWith('10 x 1008 = ')), 'on the drawing', texts(A).slice(0, 40));
  const D = flat({ open: [{ kind: 'door', u: 4032, s: 0, w: 1008, h: 2000 }] }), H = covers(setOf(D))[0], g = Cs.layoutOf([...built(D).covers.values()][0], Mk.coverMarks(D.state, built(D)).of).groups; eq(g.map((q) => q.n), [4, 5, 1, 1], 'an opening parts them'); ok(texts(H).some((s) => s.includes('1008 x 2000')) && [4032, 1008, 2000].every((v) => H.dims.some((d) => d.value === v)), 'with its size and its place');
  for (const [kind, s] of [['window', 1000], ['door', 1000], ['hole', 0]]) { const said = texts(covers(setOf(flat({ open: [{ kind, u: 2016, s, w: 4032, h: 3000 }] })))[0]); eq(['window', 'door', 'hole'].filter((k) => said.includes(t('cover.v.open.' + k))), [kind], 'called what the person said, wherever it is: ' + kind); }
  const Y = flat({ start: 3000 }), Q = covers(setOf(Y))[0]; ok([3000, 7500].every((v) => Q.dims.some((d) => d.value === v)), 'a start line inside has its dimensions', Q.dims);
});

await part('what is done to each sheet, in the table', () => {
  const list = (S) => { const A = S.items.filter((i) => i.k === 'text' && i.vw === 'cover:list'); return A.length ? A : S.items.filter((i) => i.k === 'text'); };
  const A = list(covers(setOf(flat()))[0]), row = (k) => { const m = A.find((i) => i.s === k); return A.filter((i) => Math.abs(i.y - m.y) < 0.01).map((i) => i.s); };
  ok(row('RS2').includes('ripped to width') && !row('RS1').includes('ripped to width'), 'the last one is ripped, the whole ones are not', [row('RS1'), row('RS2')]);
  for (const l of ['en', 'es-MX', 'es-ES']) { I.init({ locale: l, strings: { ...words.en, ...words[l] } });
    const S = covers(setOf(flat({ open: [{ kind: 'door', u: 9000, s: 0, w: 1300, h: 2000 }] })))[0], Q = list(S), edge = Math.max(...S.items.flatMap((i) => (i.pts || []).map((p) => p[0])));
    ok(Q.some((i) => i.s.includes(t('clist.cut.notch'))) && Q.every((i) => i.align === 'right' || i.x + Fp.textWidth(i.s, i.h || 2.2) < edge + 0.5), l + ': long words stay on the sheet', Q.map((i) => i.s)); }
  I.init({ strings: words.en });
  const wave = texts(covers(setOf(flat({ shape: 'C78', wide: 812.8 })))[0]); ok(wave.some((s) => /^Waves every /.test(s)) && !wave.some((s) => /^Ribs every /.test(s)), 'a wavy sheet has waves', wave.filter((s) => /every/.test(s)));
});

await part('only the details that are there', () => {
  const m = hall(); eq(keysOf(m, 0), ['side', 'screws', 'endlap', 'eave', 'ridge', 'gable'], 'a roof'); eq(keysOf(m, 2), ['side', 'screws', 'base', 'top', 'corner', 'head', 'jamb'], 'a wall with a door'); eq(keysOf(m, 3), ['side', 'screws', 'base', 'top', 'corner'], 'one without'); eq(keysOf(m, 4), ['side', 'screws', 'base', 'corner'], 'a gable has no level top');
  eq(keysOf(flat(), 0), ['side', 'gable'], 'nothing holds this one and nobody gave the screws'); eq(keysOf(flat({ outline: [[0, 0], [1008, 0], [1008, 6000], [0, 6000]] }), 0), ['gable'], 'one sheet has no side lap'); eq(keysOf(hall({}, { max: 12500 }, (f) => f.kind === 'roof'), 0).includes('endlap'), false, 'no end lap without one'); ok(keysOf(hall({}, { ends: 'butt' }, (f) => f.kind === 'roof'), 0).includes('butt'), 'butted sheets have a joint');
  for (const [start, k, way] of [[undefined, 2], ['right', 2], [-4000, 2], ['right', 0], [-4000, 0], [4000, 2, -1], [4000, 0, -1]]) { const Z = covers(setOf(hall({}, { start, way }))).filter((s) => s.number.startsWith('SH-0' + (k + 1))), of = (v) => Z.flatMap((s) => s.items.filter((i) => i.k === 'path' && i.vw === 'cover:' + v && i.w === 0.4)); for (const v of k ? ['corner', 'jamb'] : ['gable']) ok(of(v).length === 1 && of(v)[0].pts.length > 2 && Math.max(...of(v)[0].pts.map((p) => p[0])) - Math.min(...of(v)[0].pts.map((p) => p[0])) > 20, v + ' has its sheet, laid from ' + start, of(v)); }
  const S = covers(setOf(m)), T = S.map(texts); ok(T[0].includes(t('cdwg.s.endlap.roof', { d: '200' })) && !T[2].some((s) => s.includes('sealant')), 'the size of the lap is that of the record'); ok(T[0].includes(t('cdwg.s.over', { d: '50' })), 'so is the overhang');
  ok(T[0].includes(t('cdwg.rough')), 'no two makers print this rib: it is indicative'); const own = flat({ shape: 'C78', wide: 812.8 }), W = texts(covers(setOf(own))[0]); ok(W.includes(t('cdwg.s.side.wave')) && !W.includes(t('cdwg.rough')), 'one that they do print is not', W);
  const b = built(m), made = b.covers.get(m.state.covers[0].id), sup = made.supports[0], C = b.byId.get(sup.id) || b.byId.get(sup.ids?.[0]); ok(!!C?.profile?.loops?.length, 'the detail has the section of the purlin'); const lap = S[0].items.filter((i) => i.vw === 'cover:endlap' && i.closed && i.pts.length === C.profile.loops[0].length); ok(lap.length >= 1, 'with all of its folds', [lap.length, C.profile.loops[0].length]);
  const plain = texts(covers(setOf(hall({}, { fix: {} })))[0]); ok(plain.includes(t('cdwg.fix.none')) && !plain.includes(t('cdwg.d.screws')), 'screws that nobody gave are asked for'); ok(texts(covers(setOf(hall({}, { t: undefined })))[0]).some((s) => s.includes(t('cdwg.no-t'))), 'so is the thickness'); ok(texts(covers(setOf(hall({}, { max: 1200 })))[0]).includes(t('cdwg.problems')), 'one with problems says so');
});

await part('every paper, block and unit', () => {
  const m = hall(), b = built(m); for (const paper of ['A4', 'A3', 'A2', 'A1', 'ANSI-B', 'ARCH-D']) for (const o of [{}, { block: 'side' }, { dims: { units: 'ftin' } }]) {
    const S = covers(setOf(m, { paper, ...o }, b)), what = paper + ' ' + JSON.stringify(o); ok(S.length >= 6, what + ': a drawing for each', S.length); const out = S.flatMap((s) => s.items.flatMap((i) => (i.k === 'path' ? i.pts : i.k === 'circle' ? [i.c] : [[i.x, i.y]])).filter(([x, y]) => !(x >= 5 && y >= 5 && x <= s.w - 5 && y <= s.h - 5)).map((p) => [s.number, ...p.map(Math.round)])); eq(out.slice(0, 4), [], what + ': nothing is outside the frame');
    const keys = new Set(S.flatMap((s) => s.items.map((i) => i.vw)).filter((v) => /^cover:(side|screws|endlap|eave|ridge|gable|base|top|corner|head|jamb)$/.test(v || ''))); eq(keys.size, 11, what + ': with every detail, on one drawing or on the next');
  }
  const long = hall({ bays: '10x6000' }, {}, (f) => f.on.face === 'R' || f.on.face === 'L'), tight = covers(setOf(long)).flatMap(texts); ok(tight.includes('2 x 1500') && !tight.includes('2 x 1500 = 3000') && tight.includes('59 x 1008 = 59472'), 'the sum of equal steps is written only where it has room', tight.filter((s) => / x /.test(s)));
  const a4 = covers(setOf(m, { paper: 'A4' }, b)); ok(a4.some((s) => /:2$/.test(s.id) && s.number === 'SH-01.2'), 'what has no room goes to a second one', a4.map((s) => s.number)); ok(texts(covers(setOf(m, { dims: { units: 'ftin' } }, b))[0]).some((s) => /\d'/.test(s)), 'in feet when the drawings are');
});

/** The box of what is written, smaller by pad on each side, and whether a line goes through it. The turn of a text is in radians. */
const boxOf = (i, pad = 0.05) => { const w = Fp.textWidth(i.s, i.h, i.bold), c = Math.cos(i.rot || 0), n = Math.sin(i.rot || 0), x = i.align === 'center' ? -w / 2 : i.align === 'right' ? -w : 0, P = [[x, 0], [x + w, 0], [x + w, i.h * 0.72], [x, i.h * 0.72]].map(([u, v]) => [i.x + u * c - v * n, i.y + u * n + v * c]), at = (k) => P.map((p) => p[k]); return [Math.min(...at(0)) + pad, Math.max(...at(0)) - pad, Math.min(...at(1)) + pad, Math.max(...at(1)) - pad]; };
const through = (a, b, q) => { let lo = 0, hi = 1; for (const k of [0, 1]) { const d = b[k] - a[k], m = q[2 * k], n = q[2 * k + 1]; if (Math.abs(d) < 1e-9) { if (a[k] <= m || a[k] >= n) return false; continue; } const s = (m - a[k]) / d, e = (n - a[k]) / d; lo = Math.max(lo, Math.min(s, e)); hi = Math.min(hi, Math.max(s, e)); } return hi - lo > 1e-9; };
const linesOf = (i) => (i.closed ? [...i.pts, i.pts[0]] : i.pts).slice(1).map((q, k) => [i.pts[k], q]);
/** What cannot be read in the view and in the table: a text on a text, or a line through one. */
const unread = (s) => { const mine = (i) => i.vw === 'cover' || i.vw === 'cover:list', T = s.items.filter((i) => i.k === 'text' && i.s && mine(i)).map((i) => [i.s, boxOf(i), boxOf(i, 0.2)]), L = s.items.filter((i) => i.k === 'path' && mine(i)).flatMap(linesOf), out = []; T.forEach(([a, q, r], k) => { for (const [b, z] of T.slice(k + 1)) if (q[0] < z[1] && q[1] > z[0] && q[2] < z[3] && q[3] > z[2]) out.push(s.number + ': ' + a + ' / ' + b); if (L.some(([x, y]) => through(x, y, r))) out.push(s.number + ': a line through ' + a); }); return out; };
const Sk = await load('cover/sky.js'), Tb = await load('cover/trim-build.js'), DOORS = 'L1 3600x4200; L2 900x900 +1200; L3 1500x1200 +1000; L4 1000x2100; R1 4000x4000; R3 1800x1200 +1500; R4 1800x1200 +1500; F1 3000x3000; B1 1200x1000 +1200';
/** With openings in the four walls, skylights in both slopes and trims on every edge. */
const full = (doors, more = {}, rec = {}) => { const m = hall({ spans: '18000', bays: '4x6000', eave: 6000, doors, ...rec }, { max: null, ...more }), b = built(m); m.change('o', (tx) => { for (const w of m.state.covers) { const M = b.covers.get(w.id); if (M.kind === 'roof') tx.editCover(w.id, { open: Sk.skyEvenly(M, { every: 4, first: 2, spans: [3, 5] }).open }); } }); const P = Tb.proposeTrims(built(m).covers); m.change('p', (tx) => tx.putCovers(new Map([...P].map(([id, trims]) => [id, { ...m.state.covers.find((w) => w.id === id), trims }])))); return m; };
const first = (m, o, b) => covers(setOf(m, o, b)).filter((s) => !/:\d+$/.test(s.id));

await part('everything can be read on the sheets with openings and skylights', () => {
  for (const [name, m] of [['all', full(DOORS)], ['from the right', full(DOORS, { start: 'right' })], ['laid from inside', full(DOORS, { start: 5000, max: 4000 })]]) for (const l of name === 'all' ? ['en', 'es-MX', 'es-ES'] : ['es-MX']) {
    I.init({ locale: l, strings: { ...words.en, ...words[l] } }); const b = built(m); for (const paper of ['A1', 'A3', 'A4']) for (const units of ['mm', 'ftin']) {
      const S = first(m, { paper, dims: { units } }, b), what = [name, l, paper, units].join(' '); eq(S.length, 6, what); eq(S.flatMap(unread).slice(0, 6), [], what + ': no text on another and no line through one'); ok(S.every((s) => s.items.every((i) => i.k !== 'text' || (boxOf(i)[0] > 5 && boxOf(i)[1] < s.w - 5))), what + ': nothing beside the paper');
      for (const s of S.slice(2)) { const M = b.covers.get(s.id.slice(6)), T = s.items.filter((i) => i.k === 'text' && i.vw === 'cover'), n = T.filter((i) => ['door', 'window'].some((k) => i.s.startsWith(t('cover.v.open.' + k)))).length; eq(n, M.clear.length, what + ' ' + s.number + ': each opening says what it is'); }
    }
  }
  I.init({ strings: words.en });
});
await part('a long building on a small paper', () => { const m = full(DOORS, {}, { bays: '8x6000' }), b = built(m); for (const units of ['mm', 'ftin']) eq(first(m, { paper: 'A4', dims: { units } }, b).flatMap(unread).slice(0, 6), [], 'A4 ' + units); });

const bays = (n) => ['L', 'R'].flatMap((k) => Array.from({ length: n }, (_, i) => `${k}${i + 1} 1500x1200 +1000`)).join('; '), lit = (m, o) => { const b = built(m); m.change('o', (tx) => { for (const w of m.state.covers) { const M = b.covers.get(w.id); if (M.kind === 'roof') tx.editCover(w.id, { open: Sk.skyEvenly(M, { every: 4, first: 2, ...o }).open }); } }); return m; };
await part('dense ones on a small paper: nothing over another, and what has no room is told', () => {
  for (const [name, m, papers, lost] of [['a low slope', lit(full('', {}, { roof: 'mono', spans: '12000', bays: '5x6000' }), { spans: [3] }), ['A4'], false], ['a window in each bay', lit(full(bays(6), {}, { spans: '24000', bays: '6x6000' }), { spans: [3] }), ['A4'], false], ['two rows, from the right', lit(full(bays(6), { start: 'right', max: 6000 }, { spans: '24000', bays: '6x6000' }), { spans: [3, 5] }), ['A4'], false], ['laid from inside', full(bays(6), { start: 5000 }, { spans: '24000', bays: '6x6000' }), ['A4'], false], ['60 m', lit(full(bays(10), {}, { spans: '40000', bays: '10x6000' }), { spans: [4] }), ['A3', 'A4'], true]]) {
    const b = built(m), { of } = Mk.coverMarks(m.state, b); let told = 0; for (const paper of papers) for (const units of ['mm', 'ftin']) for (const s of first(m, { paper, dims: { units } }, b)) {
      const M = b.covers.get(s.id.slice(6)); if (!M.clear.length && !M.laid.pieces.some((p) => p.sky)) continue; const what = [name, paper, units, s.number].join(' '); eq(unread(s).slice(0, 4), [], what + ': all of it can be read');
      const view = new Map(), T = s.items.filter((i) => i.k === 'text' && i.vw === 'cover'), note = T.length && s.items.filter((i) => i.k === 'text' && i.vw === 'cover:list' && i.bold).map((i) => i.s).join(' '), head = t('cdwg.no-room', { list: '#' }).split('#')[0], has = note.includes(head), G = Cs.layoutOf(M, of).groups; told += has ? 1 : 0; for (const i of T) view.set(i.s, (view.get(i.s) || 0) + 1); const list = has ? note.slice(note.indexOf(head) + head.length) : '';
      for (const [k, n] of Map.groupBy(G, (g) => (g.n > 1 ? g.n + ' x ' : '') + g.mark)) { const miss = n.length - (view.get(k) || 0); ok(!miss || (miss > 1 ? list.includes(k + ' (' + miss + ')') : list.includes(k)), what + ': ' + k + ' is on the view, or in the note', [miss, list]); }
      const total = T.filter((i) => i.s === (units === 'mm' ? String(Math.round(Math.max(...M.laid.pieces.map((p) => p.s1)) - Math.min(...M.laid.pieces.map((p) => p.s0)))) : '')); if (units === 'mm') ok(total.length >= 1, what + ': the whole height is there');
      const circles = s.items.filter((i) => i.k === 'circle' && !i.fill && i.r > 2); ok(!T.some((i) => i.dim && circles.some((c) => { const q = boxOf(i), x = Math.max(q[0], Math.min(c.c[0], q[1])), y = Math.max(q[2], Math.min(c.c[1], q[3])); return Math.hypot(x - c.c[0], y - c.c[1]) < c.r; })), what + ': no figure lies in the name of a grid line');
    }
    eq(told > 0, lost, name + ': the note is there only when it is needed');
  }
});
await part('the height over an opening can be read', () => { for (const doors of ['L1 3000x3000', 'L2 3000x1200 +1000']) for (const units of ['mm', 'ftin']) for (const paper of ['A1', 'A3']) { const m = hall({ doors }), S = covers(setOf(m, { paper, dims: { units } })).filter((s) => s.number.startsWith('SH-03')), I1 = S.flatMap((s) => s.items.filter((i) => i.vw === 'cover:head')), T = I1.filter((i) => i.k === 'text' && i.dim), L = I1.filter((i) => i.k === 'path' && !i.closed).flatMap(linesOf); ok(T.length > 0 && T.every((i) => !L.some(([a, b]) => through(a, b, boxOf(i, 0.1)))), [doors, units, paper].join(' ') + ': no line through the figure', T.map((i) => i.s)); } });

await part('each figure is at its own span', () => {
  const m = full('L2 1500x1200 +1000; L1 3000x3000; R2 1800x1200 +1000; F1 1500x1200 +1000'), b = built(m), S = first(m, { paper: 'A3' }, b), figs = (s, dir) => { const L = s.items.filter((i) => i.dimRec && i.vw === 'cover' && (dir === 'v') === (Math.abs(i.pts[0][0] - i.pts[1][0]) < 1e-6)); return L.map((i) => { const id = i.dim[0], T = s.items.filter((q) => q.k === 'text' && q.dim?.includes(id)), led = s.items.filter((q) => q.k === 'path' && q.w === 0.13 && !q.dimRec && q.dim?.includes(id) && Math.abs(q.pts[0][dir === 'v' ? 0 : 1] - i.pts[0][dir === 'v' ? 0 : 1]) < 1e-6); return { i, T, led }; }); };
  for (const s of [...S, ...first(m, { paper: 'A4' }, b)].filter((s) => s.number !== 'SH-06').concat(first(full(DOORS), { paper: 'A3' }))) for (const dir of ['v', 'h']) for (const { i, T, led } of figs(s, dir)) {
    const k = dir === 'v' ? 1 : 0, lo = Math.min(i.pts[0][k], i.pts[1][k]), hi = Math.max(i.pts[0][k], i.pts[1][k]); eq(T.length, 1, s.number + ': one figure'); const q = boxOf(T[0]), inside = q[2 * k] >= lo && q[2 * k + 1] <= hi; if (T[0].y < Math.min(...s.items.filter((z) => z.vw === 'cover' && z.w === 0.5).flatMap((z) => z.pts.map((p) => p[1]))) - 5 && dir === 'h') continue;   // the widths of the sheets under it
    ok(led.length ? led.length === 1 && led[0].pts[0][k] > lo && led[0].pts[0][k] < hi : inside && Math.abs((k ? T[0].x : T[0].y) - i.pts[0][1 - k]) < 2, s.number + ': ' + T[0].s + ' stands in its span, or has a line to it');
  }
  const [, , W3, W4, W5] = S, t3 = texts(W3); for (const v of ['32', '768', '732', '532', '968', '1000', '1200', '800']) ok(t3.includes(v), v + ' is there'); ok(W4.items.some((i) => i.s === 'Window 1800 x 1200') && W3.items.some((i) => i.s === 'Window 1500 x 1200') && !texts(W4).includes('1800 x 1200'), 'led outside it is still a window');
  const w = W5.items.find((i) => i.s === '1500 x 1200'), o = W5.items.find((i) => i.k === 'path' && i.w === 0.5 && i.closed && Math.abs(Math.abs(i.pts[1][0] - i.pts[0][0]) - 15) < 0.01), y = o.pts.map((p) => p[1]), q = boxOf(w); ok(q[2] > Math.min(...y) + 1 && q[3] < Math.max(...y) - 1, 'the size is clear of the sill', [q, y]);
});

await part('no other drawing changes', () => {
  const m = hall(); m.change('off', (tx) => tx.removeCovers(m.state.covers.map((w) => w.id))); const A = setOf(m); m.undo(); const B = setOf(m), rest = B.sheets.filter((s) => s.kind !== 'cover'); ok(A.sheets.length > 10 && !covers(A).length, 'a job without sheets has none of these'); eq(rest.map((s) => [s.id, s.number, s.hash]), A.sheets.map((s) => [s.id, s.number, s.hash]), 'the drawings of the steel are the same, with the same numbers'); eq(B.ref, A.ref, 'and the same model ref');
  const refOf = (s) => texts(s).filter((x) => /^[0-9A-F]{8}$/.test(x))[0], C = covers(B); ok(refOf(C[0]) && refOf(C[0]) !== B.ref, 'the ref of these is also of the sheets', [refOf(C[0]), B.ref]);
  m.change('one', (tx) => { const w = m.state.covers[2]; tx.editCover(w.id, { fix: { ...w.fix, field: 5 } }); }); const D = covers(setOf(m)); eq(D.map((s, i) => s.hash === C[i].hash), [true, true, false, true, true, true, true], 'a change of one surface changes its drawing alone'); ok(refOf(D[0]) !== refOf(C[0]), 'and the ref');
  const b = built(m), kept = Kc.keptCovers(m.state, b, [D[0]]); eq(kept.map((k) => k.m), D[0].coverMarks, 'an issued drawing keeps the marks on it');
  const P = { scope: { k: 'picked' }, state: { covers: [m.state.covers[1]] }, marks: { assemblies: [], parts: [] }, built: b }; eq(Sc.sheetsOfScope(P, setOf(m).sheets, []).map((s) => s.number), ['SH-02'], 'a part of the job has the drawings of its own surfaces');
});

await part('sheets that hang on nothing, and some that cannot be laid', () => {
  const m = flat(), S = setOf(m); eq(covers(S).length, 1, 'by points, without any steel'); eq(covers(setOf(flat({ shape: 'C78' }))).length, 0, 'a shape whose width is still to be typed has no drawing');
});

await part('words', () => {
  const src = fs.readFileSync(path.join(APP, 'cover/cover-sheet.js'), 'utf8'), keys = new Set([...src.matchAll(/'((?:cdwg|clist|cover|xlsx|sheet)\.[\w.-]*[\w-])'/g)].map((q) => q[1])); for (const k of ['side', 'screws', 'endlap', 'butt', 'eave', 'valley', 'base', 'low', 'ridge', 'high', 'top', 'gable', 'corner', 'head', 'jamb']) keys.add('cdwg.d.' + k); for (const k of ['ends', 'field', 'edge', 'side', 'pattern', 'on', 'by', 'none']) keys.add('cdwg.fix.' + k); for (const k of ['mark', 'len', 'wide', 'n', 'cuts']) keys.add('cdwg.h.' + k);
  for (const k of ['cover.view', 'cover.list', 'cover.v.open']) keys.delete(k); eq([...keys].filter((k) => ['en', 'es-MX', 'es-ES'].some((l) => words[l][k] === undefined)), [], 'every text is there in the three languages');
});

console.log(`test-detailcraft-cover-sheet: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
