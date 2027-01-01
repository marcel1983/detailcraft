#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-confined-sheet.mjs — the drawing of a confined wall (mas/confined-sheet.js): its scale and sheets on three papers, what is on the view, its sections, details, tables and notes, in three languages; no word over another, over a line or off the sheet; what its number of the model depends on. Invented examples only.
 *   node bin/test-detailcraft-confined-sheet.mjs [--build dev]
 */
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), arg = (k) => { const i = process.argv.indexOf(k); return i < 0 ? null : process.argv[i + 1]; };
const APP = process.env.DETAILCRAFT_APP || path.join(ROOT, 'public_html/assets/apps/detailcraft', arg('--build') || 'dev'), load = (f) => import(pathToFileURL(path.join(APP, f)).href), I = await load('i18n.js'), t = I.t;
const read = (l) => JSON.parse(fs.readFileSync(path.join(APP, `lang/${l}.json`), 'utf8')), LANGS = Object.fromEntries(['en', 'es-MX', 'es-ES'].map((l) => [l, { ...read('en'), ...read(l) }])), speak = (l) => I.init({ locale: l, strings: LANGS[l] }); speak('en');
let pass = 0, fail = 0;
const say = (v) => String(typeof v === 'string' ? v : JSON.stringify(v)).slice(0, 700), ok = (c, m, x = '') => { if (c) pass++; else { fail++; console.log('FAIL ' + m + (x === '' ? '' : ' — ' + say(x))); } }, eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m, say(a) + ' vs ' + say(b));
const part = async (name, fn) => { try { await fn(); } catch (e) { ok(false, name + ': ' + String(e.stack).split('\n').slice(0, 4).join(' | ')); } };
const D = await load('drawings.js'), Cs = await load('mas/confined-sheet.js'), Co = await load('mas/confined.js'), { checkMasonry } = await load('mas/mas-rec.js'), Rd = await load('rc-detail.js'), Bu = await load('build.js'), Mk = await load('marks.js'), { sampleModel } = await load('sample.js'), { withDims, lenText } = await load('dim-style.js');

const P = { l: 390, h: 190, t: 120 }, CONF = { class: 'general', k: { along: 150, bar: '#3', n: 4, tie: '1/4', cover: 15 }, d: { h: 150, bar: '#3', n: 4, tie: '1/4' }, fc: 20, fy: 420 };
const wall = (o = {}, conf = {}) => { const { id = 'i1', no = 1, ...x } = o, r = checkMasonry({ a: [0, 0], b: [6000, 0], z0: 0, z1: 2700, piece: P, joint: 10, head: 10, bond: 'running', start: 'a', ...x, way: 'confined', conf: { ...CONF, ...conf } }); if (!r.ok) throw new Error(JSON.stringify(r)); return { id, no, phase: 1, ...r.w }; };
const W = wall(), WIN = wall({ open: [{ kind: 'window', at: 2000, sill: 900, w: 1200, h: 1200 }] }), W2 = wall({ id: 'i2', no: 2, b: [0, 4000] }), LONG = wall({ b: [20000, 0] }), TEE = wall({ id: 'i2', no: 2, a: [3000, 0], b: [3000, 4000] }), ACROSS = wall({ id: 'i2', no: 2, a: [3000, -2000], b: [3000, 2000] }), LINE = wall({ id: 'i2', no: 2, a: [6000, 0], b: [10000, 0] });
const FULL = wall({ open: [{ kind: 'door', at: 1000, sill: 0, w: 900, h: 2100 }, { kind: 'window', at: 3500, sill: 1000, w: 1500, h: 1100 }, { kind: 'hole', at: 2700, sill: 1400, w: 200, h: 200 }], waste: { pieces: 5, mortar: 10 }, mortar: 20 }, { class: undefined, k: { ...CONF.k, lapAt: 'all' }, edge: 'toothed', foot: { into: 400, hook: 90 } });
const BRICK = wall({ piece: { l: 240, h: 60, t: 120 } }, { class: 'small', k: { ...CONF.k, lapAt: 'half' }, edge: 'wire', off: [3000] });
const sheets = (w, paper = 'A3', all = [w], more = {}) => { const state = { masonry: all, ...more }; return D.withSheet({ paper, scale: null }, () => Cs.confinedSheets(D.KIT, state, { rc: Rd.rcBuild(state) }, w, 0)); };
const texts = (s) => s.S.items.filter((i) => i.k === 'text'), said = (s) => texts(s).map((i) => i.s).join(' ').replace(/\s+/g, ' '), look = (l) => l.map((s) => [s.id, s.number, s.scale]), allSaid = (l) => l.map(said).join(' ');

await part('the scale and the sheets', () => {
  eq(look(sheets(W, 'A1')), [['mas:i1', 'MW-01', '1:20']], 'A1: one sheet'); eq(look(sheets(W, 'A3')), [['mas:i1', 'MW-01', '1:25'], ['mas:i1:2', 'MW-01.2', '1:10']], 'A3: the view, then sections and details');
  const a4 = look(sheets(W, 'A4')); eq(a4[0], ['mas:i1', 'MW-01', '1:50'], 'A4: 1:50'); ok(a4.length >= 3, 'A4: three or more', a4); eq(a4.map((s) => s[1]), a4.map((_, k) => 'MW-01' + (k ? '.' + (k + 1) : '')), 'numbers of its own, in order');
  const l = sheets(LONG, 'A3'), views = l.filter((s) => s.scale === '1:50'); ok(views.length >= 2, '20 m on A3: in parts at 1:50', look(l)); ok(views.slice(0, -1).every((s, k) => said(s).includes(t('mas.dwg.match.right', { no: l[k + 1].number })) && s.S.items.some((i) => i.dash?.length === 4)), 'each says where it goes on, with a match line');
  const C = Co.confinedOf(LONG, [LONG]), mids = C.ks.map((k) => (k.x0 + k.x1) / 2), lengths = views.map((s) => s.S.dims.filter((q) => q.dir === 'h' && q.view === 'masonry').map((q) => q.value)); let at = 0; for (const [k, v] of lengths.entries()) { const far = Math.max(...v); at += far; if (k < lengths.length - 1) ok(mids.some((m) => Math.abs(m - at) < 1), 'cut at the middle of a castillo', [at, mids]); } eq(at, 20000, 'the parts add up to the wall');
});

await part('the view', () => {
  const s = sheets(W, 'A1')[0], C = Co.confinedOf(W, [W]), words = texts(s).map((i) => i.s), dims = s.S.dims.filter((q) => q.view === 'masonry'), has = (dir, v) => dims.filter((q) => q.dir === dir && q.value === v).length;
  eq([words.filter((x) => x === 'K-1').length >= 6, words.filter((x) => x === 'D-1').length >= 4], [true, true], 'each castillo on elevation and plan, each dala on the elevation', words.filter((x) => /^[KD]-/.test(x)));
  eq([has('h', 2775), has('h', 2925), has('h', 6000), has('v', 2400), has('v', 2700)], [2, 2, 1, 1, 1], 'clear runs, centres, and the whole'); eq(words.filter((x) => /^\d+$/.test(x)).filter((x) => +x <= 12).length >= 12, true, 'the numbers of the courses');
  const z = C.ks[0].zones.filter((q) => q.why !== 'dala').map((q) => t('mas.conf.dwg.zone', { n: q.n, s: String(Math.round(q.s * 10) / 10) })); ok(z.every((q) => words.includes(q)), 'the ties beside one castillo', z); ok(z.length === 3, 'two ends and between', z);
  const level = s.S.items.filter((i) => i.k === 'path' && i.w === 0.1 && i.vw === 'masonry' && i.pts.length === 2 && Math.abs(i.pts[0][1] - i.pts[1][1]) < 1e-9 && Math.abs(i.pts[1][0] - i.pts[0][0]) > 5.9), up = new Set(level.map((i) => i.pts[0][1].toFixed(3))); eq(up.size, new Set(C.ks[0].ties).size, 'a line for each tie at its place'); const y = [...up].map(Number).sort((a, b) => a - b); eq(y.slice(1).map((v) => Math.round((v - y[0]) * 20)), C.ks[0].ties.slice(1).map((v) => Math.round(v - C.ks[0].ties[0])), 'to scale');
  const win = sheets(WIN, 'A1'), w = allSaid(win); for (const x of ['1200 x 1200', t('mas.dwg.sill', { z: '900' }), t('mas.dwg.head', { z: '2100' })]) ok(w.includes(x), 'the window: ' + x); ok(w.includes('29 kN'), 'and the steel of lintel and sill'); ok(!allSaid(sheets(W, 'A1')).includes('29 kN'), 'not without an opening');
  const lap = sheets(FULL, 'A1'), C2 = Co.confinedOf(FULL, [FULL]); ok(allSaid(lap).includes(t('mas.conf.dwg.lap', { l: lenText(C2.ks[0].laps[0].z1 - C2.ks[0].laps[0].z0) })), 'a lap with its length'); ok(allSaid(lap).includes(t('mas.conf.dwg.lap.rule')), 'as a proposal');
  const shared = sheets(W2, 'A1', [W, W2]); ok(shared[0].S.items.some((i) => i.dash?.join() === '2,1'), 'the castillo of the other wall is dashed'); ok(allSaid(shared).includes(t('mas.conf.dwg.shared', { names: t('mas.name.n', { n: 1 }) })), 'and the note says whose it is', allSaid(shared).slice(-900));
});

await part('sections, details and tables', () => {
  const l = sheets(W, 'A1'), s = allSaid(l); for (const x of ['K-1', 'D-1']) ok(s.includes(t('mas.conf.dwg.section', { type: x }) + ' 1:10'), 'a section of ' + x);
  for (const x of ['4 #3 3M1', '4 #3 3M2', '1/4" 2M1', '0.146', '0.200', '0.346', '13.32 m²', '144', t('mas.conf.dwg.foot.none'), t('mas.conf.dwg.lap.none')]) ok(s.includes(x), x, s.slice(0, 1500)); ok(!s.includes(t('mas.conf.dwg.corner')), 'no opening, no corner of one'); eq(l[0].S.items.filter((i) => i.k === 'circle').length, 8, 'four bars in each section');
  for (const [k, v] of Object.entries({ L: W2, T: TEE, X: ACROSS, line: LINE })) { const a = allSaid(sheets(W, 'A1', [W, v])), b = allSaid(sheets(v, 'A1', [W, v])); ok(a.includes(t('mas.conf.dwg.crossing.' + k, { a: t('mas.name.n', { n: 1 }), b: t('mas.name.n', { n: 2 }) })), 'detail of a crossing, ' + k); ok(b.includes(t('mas.conf.dwg.crossing.' + k, { a: t('mas.name.n', { n: 2 }), b: t('mas.name.n', { n: 1 }) })), 'and on the drawing of the other wall, ' + k); }
  const f = allSaid(sheets(FULL, 'A1')); for (const k of ['corner', 'edge', 'types']) ok(f.includes(t('mas.conf.dwg.' + k)), k); ok(f.includes(t('mas.conf.dwg.foot', { into: '400' })) && !f.includes(t('mas.conf.dwg.foot.none')), 'the foot as it was given'); ok(f.includes(t('mas.conf.dwg.door')), 'a door that cuts the dala');
});

/** Words on words, off the sheet, or with a line through them. Leaders and lines that end at a word are made so that they stop before it. */
function faults(s, paper) {
  return D.withSheet({ paper, scale: null }, () => {
    const T = texts(s).map((i) => [i, D.KIT.textBox(i.s, i.x, i.y, i.h, i)]), { w: pw, h: ph } = D.KIT.SHEET, A = D.KIT.area(), hit = [];
    T.forEach(([a, p], i) => { if (p.x0 < 10 || p.x1 > pw - 10 || p.y0 < A.y0 - 0.5 || p.y1 > ph - 10) hit.push('out: ' + a.s); for (let j = 0; j < i; j++) { const [b, q] = T[j], e = 0.4; if (q.x0 + e < p.x1 - e && p.x0 + e < q.x1 - e && q.y0 + e < p.y1 - e && p.y0 + e < q.y1 - e) hit.push(a.s + ' on ' + b.s); } });
    for (const i of s.S.items) { if (i.k !== 'path') continue; const L = i.closed ? [...i.pts, i.pts[0]] : i.pts; if (L.some((p) => p[0] < 9.9 || p[0] > pw - 9.9 || p[1] < 9.9 || p[1] > ph - 9.9)) hit.push('a line off the sheet'); for (const [a, p] of T) { const B = { x0: p.x0 + 0.7, x1: p.x1 - 0.7, y0: p.y0 + 0.9, y1: p.y1 - 0.9 }; if (B.x1 <= B.x0 || B.y1 <= B.y0) continue; for (let k = 1; k < L.length; k++) if (cuts(L[k - 1], L[k], B)) { hit.push('a line through ' + a.s); break; } } }
    return [...new Set(hit)];
  });
}
function cuts(a, b, B) { let lo = 0, hi = 1; for (const [k, m, n] of [[0, B.x0, B.x1], [1, B.y0, B.y1]]) { const d = b[k] - a[k]; if (Math.abs(d) < 1e-9) { if (a[k] <= m || a[k] >= n) return false; continue; } const s = (m - a[k]) / d, e = (n - a[k]) / d; lo = Math.max(lo, Math.min(s, e)); hi = Math.min(hi, Math.max(s, e)); } return hi - lo > 1e-9; }

await part('what it says, and where', () => {
  const set = { W: [W], WIN: [WIN], corner: [W, W2], other: [W2, W], tee: [TEE, W], LONG: [LONG], FULL: [FULL], BRICK: [BRICK] }, flat = (x) => x.replace(/\s+/g, ' ');
  for (const l of Object.keys(LANGS)) { speak(l); for (const paper of ['A1', 'A3', 'A4']) for (const [k, all] of Object.entries(set)) {
    const list = sheets(all[0], paper, all), where = `${k}, ${paper}, ${l}`, whole = flat(allSaid(list)); ok(!whole.includes(flat(t('mas.dwg.nobars'))), where + ': it has bars'); ok(!/strong enough|\bsafe\b|\bOK\b|Type I|Tipo I\b|seguro|\bmas\.[a-z]|\{[a-z]+\}|undefined|NaN/.test(whole), where + ': every word is there, and none that says too much', whole.match(/.{20}(strong enough|\bsafe\b|\bOK\b|Type I|Tipo I\b|seguro|\bmas\.[a-z.]+|\{[a-z]+\}|undefined|NaN).{20}/)?.[0]);
    list.forEach((s, n) => { const a = flat(said(s)), cls = all[0].conf.class; for (const q of [t('mas.limits'), 'NTC-M 2023', t('mas.conf.dwg.code.copy'), t('mas.conf.dwg.class.' + (cls || 'none'))]) ok(a.includes(flat(q)), `${where}, ${n + 1}: ${q.slice(0, 40)}`, a.slice(0, 300)); eq(faults(s, paper), [], `${where}, ${n + 1}: no word on another, on a line or off the sheet`); });
  } } speak('en');
  withDims({ units: 'ftin' }, () => { for (const paper of ['A1', 'A3', 'A4']) for (const all of [[WIN], [W, W2], [FULL]]) sheets(all[0], paper, all).forEach((s, n) => eq(faults(s, paper), [], `feet and inches, ${paper}, ${n + 1}`)); ok(/\d'-/.test(allSaid(sheets(W, 'A1'))), 'in feet'); });
  const none = allSaid(sheets(W)), known = allSaid(sheets(W, 'A3', [W], { codes: { masonry: 'ntcm-2023' } })), odd = allSaid(sheets(W, 'A3', [W], { codes: { masonry: 'xyz' } })); eq([none, known, odd].map((x) => x.includes(t('mas.conf.dwg.code.none'))), [true, false, false], 'nobody chose a code'); ok(odd.includes(t('mas.conf.dwg.code.unknown', { name: 'xyz' })), 'one that is not known is said');
  const thin = wall({}, { k: { ...CONF.k, s: 200 } }); ok(/(Does not meet|does not meet)/.test(allSaid(sheets(thin, 'A1'))), 'what does not meet the norm is on the sheet'); ok(!/oes not meet/.test(allSaid(sheets(W, 'A1'))), 'and nothing when all does', allSaid(sheets(W, 'A1')).match(/.{60}oes not meet.{40}/)?.[0]);
});

await part('the number of the model', async () => {
  const ref = (w, all, codes) => Cs.confinedRef({ masonry: all, ...(codes ? { codes } : {}) }, {}, w), far = wall({ id: 'i3', no: 3, a: [0, 9000], b: [6000, 9000] }), moved = wall({ id: 'i2', no: 2, a: [3000, 0], b: [3000, 4000] });
  ok(ref(W, [W, W2]) !== ref(W, [W, moved]), 'another wall that meets it moves'); eq(ref(W, [W, far]), ref(W, [W, wall({ id: 'i3', no: 3, a: [0, 9500], b: [6000, 9500] })]), 'one far from it does not count'); ok(ref(W, [W]) !== ref(W, [W], { masonry: 'ntcm-2023' }), 'nor the code when it is chosen'); eq(Cs.confinedRef({ masonry: [W2] }, { whole: { state: { masonry: [W, W2] } } }, W2), ref(W2, [W, W2]), 'a part of the job sees the whole of it');
  const m = sampleModel(), full = (state) => { const built = Bu.build(state); built.rc = Rd.rcBuild(state); const marks = Mk.markParts(built); marks.footingMark = Mk.markFootings(state.footings); return D.drawingSet(state, built, marks, { date: '2026-12-24' }).sheets; }, strip = ({ id, no, phase, ...w }) => w, plain = { ...strip(W), way: undefined, conf: undefined, a: [0, 9000], b: [6000, 9000] };
  const key = (l) => l.map((s) => [s.id, s.number, s.hash, s.ref]), bare = key(full(JSON.parse(JSON.stringify(m.state)))); let ids; m.change('w', (tx) => { ids = [strip(W), JSON.parse(JSON.stringify(plain))].map((w) => tx.addMasonry(w)); }); const a = full(m.state); eq(key(a).slice(0, bare.length), bare, 'every other drawing stays'); eq([...new Set(a.slice(bare.length).map((s) => s.id.split(':')[1]))], ids, 'last, by wall');
  const Dw = await load('dwgout.js'), conf = a.filter((s) => s.id.split(':')[1] === ids[0]); ok(conf.length && conf.every((s) => { const x = JSON.stringify(Dw.sheetDxf(s, { layers: 'dc' })); return x.includes('DC-MASONRY') && !/NaN|undefined/.test(x); }), 'each of its sheets goes out as a DXF, on the layer of masonry');
  const b = key(full({ ...m.state, codes: { masonry: 'ntcm-2023' } })), now = key(a), own = (l, id) => l.filter((s) => s[0].split(':')[1] === id); eq(b.slice(0, bare.length), bare, 'a masonry code gives no steel sheet another number'); ok(JSON.stringify(own(b, ids[0])) !== JSON.stringify(own(now, ids[0])), 'but the confined wall'); eq(own(b, ids[1]), own(now, ids[1]), 'and not the one of pieces');
});
await part('what the workshop reads', () => {
  const DEEP = wall({ piece: { ...P, t: 150 }, z1: 3000, b: [7000, 0] }, { k: { along: 200, bar: '#4', n: 6, tie: '#3', cover: 15, lapAt: 'half' }, d: { h: 250, bar: '#4', n: 6, tie: '#3' }, foot: { into: 400, hook: 180 } }), TALL = wall({ z1: 7000, b: [5000, 0] }, { k: { ...CONF.k, lapAt: 'all' } });
  for (const [n, w] of [['full', FULL], ['window', WIN], ['deep', DEEP], ['brick', BRICK]]) { const st = { masonry: [w] }, marks = [...new Set(Rd.rcBuild(st).schedule.rows.map((r) => r.mark))]; for (const p of ['A1', 'A3', 'A4']) { const s = allSaid(sheets(w, p)); eq(marks.filter((m) => !new RegExp('\\b' + m + '\\b').test(s)), [], n + ', ' + p + ': each mark of the schedule is on the sheets'); } }
  const s = allSaid(sheets(FULL, 'A3')); ok(s.includes(t('mas.conf.dwg.at.open', { z: lenText(850), n: 2 })) && s.includes(t('mas.conf.dwg.at', { z: lenText(2550) })), 'a dala of each kind has its row and its height'); ok(s.includes(t('mas.conf.dwg.fill.under', { h: '50', n: 3 })), 'mortar under opening 3, not over the last course'); ok(!/over the last course|sobre la última/.test(s), 'and only there');
  ok(s.includes(t('mas.conf.dwg.steel.plain', { fy: 210 })) && !allSaid(sheets(DEEP, 'A3')).includes(t('mas.conf.dwg.steel.plain', { fy: 210 })), 'ties of 1/4 in. are named only where there are some'); ok(allSaid(sheets(DEEP, 'A3')).includes(t('mas.conf.dwg.hooks.180')) && !s.includes(t('mas.conf.dwg.hooks.180')), 'the hook of 180° too');
  ok(s.includes(t('mas.conf.dwg.first', { d: lenText(50) })), 'where the first tie is'); ok(/First the lower bond beam\. Then the wall/.test(s), 'the order of the work'); ok(allSaid(sheets(W, 'A3', [W, W2])).includes(t('mas.conf.dwg.ends', { l: lenText(6060) })), 'a corner goes past the length of the wall'); ok(!allSaid(sheets(W, 'A3')).includes('from face to face'), 'not where there is none');
  for (const p of ['A3', 'A4']) for (const [n, w] of [['tall', TALL], ['full', FULL], ['deep', DEEP]]) { const l = sheets(w, p), C = Co.confinedOf(w, [w]), word = t('mas.conf.dwg.lap', { l: lenText(C.ks[0].laps[0].z1 - C.ks[0].laps[0].z0) }); ok(l.some((q) => texts(q).some((i) => i.s === word)) || allSaid(l).includes(word), n + ', ' + p + ': the lap has its length'); }
  for (const [n, w] of [['tall', TALL], ['full', FULL], ['deep', DEEP], ['brick', BRICK]]) for (const p of ['A1', 'A3', 'A4']) for (const q of sheets(w, p)) { const m = +q.scale.split(':')[1], l = Co.confinedOf(w, [w]).ks[0].laps[0], long = (l.z1 - l.z0) / m, cols = new Map(); for (const i of q.S.items) if (i.k === 'path' && i.w === 0.35 && i.pts.length === 2 && Math.abs(i.pts[0][0] - i.pts[1][0]) < 0.01 && Math.abs(i.pts[0][1] - i.pts[1][1]) <= long + 0.02) { const k = i.pts[0][0].toFixed(2), y = i.pts.map((v) => v[1]), c = cols.get(k) || cols.set(k, [Infinity, -Infinity]).get(k); c[0] = Math.min(c[0], ...y); c[1] = Math.max(c[1], ...y); }   // words cut these lines
    for (const i of texts(q).filter((x) => /^lap \d/.test(x.s))) ok([...cols].some(([k, [a, b]]) => b - a > long - 0.1 && i.y > a + long / 5 && i.y < b - long / 5 && Math.abs(i.x - k) < 10), n + ', ' + p + ': the word of a lap stands beside it', [i.x, i.y, [...cols]]); }
});

await part('words of the checks', async () => {
  const Wo = await load('mas/confined-words.js'), bad = wall({ z1: 3600 }, { k: { ...CONF.k, s: 250 }, fc: 15 }), C = Co.confinedOf(bad, [bad]), of = (id) => Wo.checkText(C.checks.find((c) => c.id === id && c.status === 'not'), [bad]);
  for (const [l, most, least] of [['en', /25 at most/, /20 MPa at least/], ['es-MX', /25 como máximo/, /20 MPa como mínimo/], ['es-ES', /25 como máximo/, /20 MPa como mínimo/]]) { speak(l); ok(most.test(of('slender')), l + ': at most', of('slender')); ok(least.test(of('concrete')), l + ': at least', of('concrete')); } speak('en');
});
console.log(`test-detailcraft-confined-sheet: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
