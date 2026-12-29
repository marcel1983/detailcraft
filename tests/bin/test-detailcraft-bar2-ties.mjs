#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-bar2-ties.mjs — the crossties of columns and pedestals (app/rc/inner-ties.js): lengths worked by hand, which bars are really held (looked at in 3D, with a measure of its
 * own), that no crosstie stands in a bar, a tie or the cover without a word, that they turn end for end, what the sheets and the file for other programs have of them, and that what has none stays.
 * Run: node tests/bin/test-detailcraft-bar2-ties.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), HERE = fs.existsSync(path.join(REPO, '..', 'server')) ? path.join(REPO, '..') : path.join(REPO, '..', '..');
const load = (f) => import(pathToFileURL(path.join(HERE, 'app', f)).href), strings = (l) => JSON.parse(fs.readFileSync(path.join(HERE, 'app/lang', l + '.json'), 'utf8'));
let pass = 0, fail = 0;
const ok = (c, m, x) => { if (c) pass++; else { fail++; console.log('  FAIL ' + m + (x === undefined ? '' : ': ' + JSON.stringify(x))); } return !!c; }, eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m, a), near = (a, b, m, e = 0.06) => ok(Math.abs(a - b) <= e, m, [a, b]);
const I = await load('i18n.js'); I.init({ strings: strings('en') });
const Md = await load('model.js'), Rd = await load('rc-detail.js'), Rb = await load('rebar.js'), It = await load('rc/inner-ties.js'), { tessellate } = await load('rc/bars.js'), Fr = await load('foot-rec.js'), Fm = await load('foot-more.js'), Sh = await load('rc/sheets.js'), Pdf = await load('pdf.js'), P = await load('paper.js'), Ifc = await load('ifc.js'), Mk = await load('marks.js'), { markOpts } = await load('mark-rules.js'), { build } = await load('build.js');

const model = (els, set, feet = []) => { const m = new Md.Model(Md.emptyState('t')); m.change('x', (tx) => { if (set) tx.setRcSettings(set); for (const e of els) tx.addRc({ kind: 'column', x: 0, y: 0, z0: 0, z1: 3000, ...e }); for (const f of feet) tx.addFooting({ x: 0, y: 0, top: 0, L: 2400, B: 2400, H: 500, ...f }); return true; }); return m; };
const one = (e, set) => Rd.rcBuild(model([e], set).state).items[0], cross = (it) => it.res.groups.filter((g) => g.role === 'cross'), codes = (it) => it.checks.filter((c) => c.status === 'fail').map((c) => c.code), count = (it) => cross(it).reduce((n, g) => n + g.count, 0);
const sq = (w, n, inner, more = {}) => ({ w, d: w, long: { bar: '#8', nw: n, nd: n }, ties: inner ? { inner } : {}, ...more });

{ // 1. by hand: 75 + 75 + the two bends + what is straight between them
  const rc = 2.5 * 9.525, len = (w, both) => { const run = w - 80 - 9.525 - 2 * rc; return 150 + (3 * Math.PI / 4 + (both ? 3 * Math.PI / 4 : Math.PI / 2)) * rc + run; };
  near(len(400), 506.4, 'the sum itself');
  const a = one(sq(400, 3, { k: 'each' })); near(cross(a)[0].length, 506.4, '400 x 400'); eq(cross(a)[0].dims.A, 320, 'outside to outside'); eq([count(a), codes(a)], [30, []], 'one each way at 15 ties');
  near(cross(one(sq(600, 4, { k: 'each' })))[0].length, 706.4, '600 x 600'); const b = one(sq(600, 4, { k: 'each', ends: 135 })); near(cross(b)[0].length, 725.1, '135° at both ends'); eq([cross(b)[0].shape, cross(a)[0].shape], ['X135', 'X'], 'which the list says: both have the same A, B and C');
  eq(count(one(sq(400, 3, { k: 'rule' }))), 0, '112 mm clear: the rule asks for none'); eq([count(one(sq(600, 4, { k: 'rule' }))), count(one(sq(600, 4, { k: 'each' })))], [30, 60], '133 mm: one each way, or two'); eq(count(one(sq(600, 3, { k: 'rule' }))), 30, '212 mm: each');
}
{ // 2. what is said to be held
  const it = one(sq(600, 3)); eq(codes(it).filter((c) => /not-held/.test(c)), ['not-held-far'], 'none: over 150 mm'); ok(/along the width 1; along the depth 1/.test(it.checks.map(Rd.checkText).map((x) => x.text || x).join(' ')), 'which ones');
  eq(codes(one(sq(600, 4))), ['not-held'], 'none, 133 mm: at least every other one'); eq(codes(one(sq(600, 4, { k: 'list', w: [1], d: [2] }))), [], 'one of the two each way is enough'); eq(codes(one(sq(600, 4, { k: 'list', w: [1] }))), ['not-held'], 'not on one side only');
  const small = one({ w: 200, d: 200, long: { bar: '#8', nw: 3, nd: 3 }, ties: { inner: { k: 'each' } } }); eq(small.res.info.held.held, { w: [], d: [] }, 'one that does not fit in the cover holds nothing'); ok(codes(small).includes('cross-fit-cover'), 'and it is said', codes(small));
  const ec = one(sq(600, 4, { k: 'rule' }), { code: 'ec2' }); ok(ec.checks.some((c) => c.id === 'crossties' && c.status === 'ok' && /9\.5\.3 \(6\)/.test(c.clause)) && count(ec) === 60, 'Eurocode 2: bars 158 mm apart are all held'); eq(codes(one(sq(600, 4), { code: 'ec2' })).filter((c) => /not-held/.test(c)), ['not-held-ec'], 'and without ties it is said');
}
/** The least distance between two pieces of line, found by going over one of them closely: not how the app does it. */
const apart = (a, b, c, d) => { let m = 1e9; const v = d.map((x, i) => x - c[i]), vv = v[0] ** 2 + v[1] ** 2 + v[2] ** 2, N = Math.max(1, Math.ceil(Math.hypot(...b.map((x, i) => x - a[i])) / 2)); for (let k = 0; k <= N; k++) { const p = a.map((x, i) => x + (b[i] - x) * k / N), u = p.map((x, i) => x - c[i]), s = Math.max(0, Math.min(1, vv ? (u[0] * v[0] + u[1] * v[1] + u[2] * v[2]) / vv : 0)); m = Math.min(m, Math.hypot(...u.map((x, i) => x - s * v[i]))); } return m; };
const tubes = (groups) => groups.flatMap((g) => g.polys.map((p) => { const q = tessellate(p, g.rc, 8), r = Rb.BARS.get(g.bar).db / 2; return { role: g.role, r, q, lo: [0, 1, 2].map((i) => Math.min(...q.map((v) => v[i])) - r), hi: [0, 1, 2].map((i) => Math.max(...q.map((v) => v[i])) + r) }; }));
const worst = (all) => { let w = 0; for (const c of all.filter((x) => x.role === 'cross')) for (const o of all) { if (o === c || [0, 1, 2].some((i) => c.lo[i] > o.hi[i] || c.hi[i] < o.lo[i])) continue; for (let i = 1; i < c.q.length; i++) for (let j = 1; j < o.q.length; j++) w = Math.max(w, c.r + o.r - apart(c.q[i - 1], c.q[i], o.q[j - 1], o.q[j])); } return w; };
{ // 3. many made-up columns, in 3D: a crosstie stands in nothing, stays in the concrete, and goes round the bar it is said to hold; or it is said not to
  const R = (() => { let s = 4711; return () => (s = (s * 16807) % 2147483647) / 2147483647; })(), pick = (l) => l[Math.floor(R() * l.length)]; let n = 0, fine = 0, said = 0, bared = 0;
  for (let k = 0; k < 40; k++) {
    const e = { w: pick([300, 400, 600, 800]), d: pick([300, 500, 700]), rot: 0, cover: pick([25, 40]), long: { bar: pick(['#5', '#8', '#11']), nw: pick([2, 3, 4, 6]), nd: pick([3, 4, 5]) }, ties: { bar: pick(['#3', '#4']), hook: pick([90, 135]), first: pick([10, 50]), inner: { k: pick(['rule', 'each']), ...(R() < 0.3 ? { ends: 135 } : {}) } }, top: pick(['splice', 'hook', 'straight']), z1: 1500 };
    const it = one(e), all = tubes(it.res.groups), bad = worst(all), fit = codes(it).filter((c) => /^cross-(fit|stack)/.test(c)), h = it.res.info.held; n += count(it);
    if (fit.length) said++; else { fine++; if (!ok(bad < 1.2, 'nothing stands in a crosstie', [bad, e])) break; }
    for (const c of all) if (c.role === 'cross') { if (!ok(c.lo[2] > -0.01 && c.hi[2] < 1500.01 && c.lo[0] > -e.w / 2 && c.hi[0] < e.w / 2, 'in the concrete', e)) break; }
    // a bar that is held has steel of a crosstie on its outer side within a tie's reach, at both faces and at every tie
    const levels = it.res.groups.filter((g) => g.role === 'tie').reduce((s, g) => s + g.count, 0), bars = it.res.groups.filter((g) => g.role === 'long').flatMap((g) => g.polys.map((p) => p[0])), xs = [...new Set(bars.map((p) => Math.round(p[0] * 10) / 10))].sort((a, b) => a - b), face = Math.max(...bars.map((p) => p[1])), db = Rb.BARS.get(e.long.bar).db, q = Rb.BARS.get(e.ties.bar).db;
    const bare = h.top?.n || 0; bared += bare; if (!ok(!!bare === codes(it).includes('cross-top'), 'ties that have none are said', [bare, codes(it), e])) break;
    for (const i of h.held.w) for (const s of [-1, 1]) { const hold = all.filter((c) => c.role === 'cross' && c.q.some((v) => Math.abs(v[0] - xs[i]) < db && Math.abs(v[1] - s * (face + (db + q) / 2)) < 1.5)).length; if (!ok(hold === levels - bare, 'held at every tie but those that are said, on both faces', [i, s, hold, levels, bare, e])) break; }
  }
  ok(n > 800 && fine > 15 && said > 3 && bared > 0, 'enough of all kinds', [n, fine, said, bared]);
}
{ // 4. end for end: at the next tie, and round the section
  const it = one(sq(600, 4, { k: 'each' })), l = it.res.info.cross, from = (q) => { const long = Math.hypot(...q.pts[1].map((v, i) => v - q.pts[2][i])), a = q.pts[0].map((v, i) => v - q.pts[1][i]), b = q.pts[2].map((v, i) => v - q.pts[1][i]); return Math.sign((a[0] * b[0] + a[1] * b[1]) / long > 1 ? 1 : -1) * Math.sign(q.side === 'w' ? b[1] : b[0]); };
  for (const side of ['w', 'd']) for (const i of [1, 2]) { const s = l.filter((q) => q.side === side && q.i === i).sort((a, b) => a.level - b.level).map(from); ok(s.length === 15 && s.every((v, k) => !k || v === -s[k - 1]), 'turned at each next tie', [side, i, s]); }
}
{ // 5. pedestals: the usual ones as they were; chosen ones by the same rules
  const ped = (inner, long = {}, cross = true) => ({ peds: [{ ...structuredClone(Fr.PED_DEFAULTS), w: 600, d: 600, h: 900, long: { ...Fr.PED_DEFAULTS.long, ...long }, ties: { ...Fr.PED_DEFAULTS.ties, cross, ...(inner ? { inner } : {}) } }], starters: { on: false } });
  const bars = (f) => Rb.footingBars(model([], null, [f]).state.footings[0]).filter((g) => /^X/.test(g.shape)), probs = (f) => Rb.footingProblems(model([], null, [f]).state.footings[0]).map((x) => x.text || String(x)).join(' ');
  const strip = (l) => JSON.stringify(l.map((g) => [g.shape, g.count, g.dims, Math.round(g.length * 1e6)])); eq(strip(bars(ped({ k: 'rule' }, { nw: 4, nd: 4 }))), strip(bars(ped(null, { nw: 4, nd: 4 }))), 'by the rule: the usual ones');
  eq(bars(ped(null, { nw: 4, nd: 4 }, false)).length, 0, 'none is none'); ok(/no tie holds/.test(probs(ped({ k: 'list', w: [1] }, { nw: 4, nd: 4 }))), 'a side with none: said', probs(ped({ k: 'list', w: [1] }, { nw: 4, nd: 4 }))); ok(!/no tie holds/.test(probs(ped({ k: 'list', w: [1], d: [1] }, { nw: 4, nd: 4 }))), 'and one each way is enough');
  eq(bars(ped({ k: 'each', ends: 135 }, { nw: 3, nd: 3 }))[0].shape, 'X135', '135° at both ends');
  const p = model([], null, [ped({ k: 'each' }, { nw: 4, nd: 4 })]).state.footings[0].peds[0], h = Fm.pedHeld(p, Fm.pedestal(model([], null, [ped({ k: 'each' }, { nw: 4, nd: 4 })]).state.footings[0], p)); eq(h.held, { w: [1, 2], d: [1, 2] }, 'every bar held');
}
{ // 6. the sheet, the schedule, the file for other programs, and the languages
  const m = model([sq(600, 4, { k: 'each' })]), rb = Rd.rcBuild(m.state), it = rb.items[0], sch = Rd.mergeSchedule(Rb.bendingSchedule([]), rb), row = sch.rows.find((r) => r.shape === 'X'); eq([row.count, row.mark], [60, '3C2'], 'in the schedule');
  const sheet = (e) => { const mm = model([e]), r = Rd.rcBuild(mm.state), s = Rd.mergeSchedule(Rb.bendingSchedule([]), r); return Sh.elementSheet({ el: r.items[0].el, res: r.items[0].res, marks: s.byElement.get(r.items[0].el.id), notes: [], n: 1, total: 1 }, { paper: P.paperOf('a3'), textWidth: Pdf.textWidth, w: (k) => k, model: 'm', ref: 'r', date: 'd', bar: Rd.barOf, barLabel: String, shapeCode: String, scheduleDims: (a, d) => d, codeName: 'c', listNotes: [] }); };
  const text = (s) => JSON.stringify(s); ok(/3C2/.test(text(sheet(sq(600, 4, { k: 'each' })))), 'its mark is on the sheet'); ok(!/cross/.test(text(sheet(sq(600, 4)))), 'and nothing of them where there are none');
  const built = build(m.state); built.rc = rb; const marks = Mk.markParts(built, markOpts(m.state)); marks.footingMark = new Map(); const out = Ifc.writeIfc(m.state, built, marks, sch), ifc = typeof out === 'string' ? out : out.text ?? new TextDecoder().decode(out.bytes || out); ok(/\.LIGATURE\./.test(ifc), 'ligatures for other programs');
  for (const l of ['en', 'es-MX', 'es-ES']) { I.init({ strings: { ...strings('en'), ...strings(l) } }); for (const e of [sq(600, 3), sq(600, 8, { k: 'each' }), sq(200, 3, { k: 'each' })]) { const w = JSON.stringify(one(e).checks.map(Rd.checkText)); ok(!/rc\.chk|\{\w+\}|undefined|null|NaN/.test(w), l + ': the words are whole', w); } } I.init({ strings: strings('en') });
}
{ // 7. what has none is as it was: nothing in the file, and one step to undo
  const m = model([sq(600, 4)]), id = m.state.rc.elements[0].id, was = m.toJSON(); ok(!/inner/.test(was), 'nothing of it in the file'); m.change('x', (tx) => tx.updateRc(id, { ties: { inner: { k: 'each' } } })); eq(Rd.rcBuild(m.state).items[0].res.info.cross.length, 60, 'on'); m.undo(); eq(m.toJSON(), was, 'undone');
  const nw = new Md.Model(Md.emptyState('n')); nw.change('x', (tx) => { tx.setSheetSetup({ sheetGen: 3 }); tx.addRc({ kind: 'column', x: 0, y: 0, z0: 0, z1: 3000 }); return true; }); eq([nw.state.rc.settings.inner, nw.state.rc.elements[0].ties.inner], ['rule', undefined], 'a new project with the newer lists: new columns by the rule; one from elsewhere stays as it comes');
}
{ // 8. hooked at the top and ties close together: the topmost ties have none, and it is said
  const e = (bar, s, top = 'hook') => ({ w: 600, d: 600, long: { bar, nw: 3, nd: 3 }, top, ties: { bar: '#4', s, first: 50, ends: { len: 600, s }, inner: { k: 'each' } } }), at = (it) => new Set(it.res.info.cross.map((q) => q.level)).size, words = (it) => it.checks.filter((c) => c.code === 'cross-top').map((c) => Rd.checkText(c).text || Rd.checkText(c)).join();
  for (const [bar, s, ties, bare] of [['#8', 100, 30, 1], ['#11', 100, 30, 2], ['#11', 150, 21, 1], ['#8', 150, 21, 0]]) { const it = one(e(bar, s)); eq([it.res.info.stations.length, at(it), it.res.info.held.top], [ties, ties - bare, bare ? { n: bare, of: ties } : null], bar + ' at ' + s); eq(codes(it).includes('cross-top'), bare > 0, 'said when there are'); }
  ok(/^The topmost of the 30 ties has/.test(words(one(e('#8', 100)))) && /^The top 2 of 30 ties have/.test(words(one(e('#11', 100)))), 'how many, in words', words(one(e('#11', 100))));
  eq(codes(one(e('#8', 100, 'straight'))).filter((c) => /cross/.test(c)), [], 'straight: at every tie'); eq(codes(one({ ...e('#8', 100), ties: { bar: '#4', s: 100, first: 50 } })).includes('cross-top'), false, 'and nothing of it where none were asked');
}
{ // 9. pedestals with the usual crossties: one that does not fit is a problem too, as the form says it
  const ped = (p) => { const f = model([], null, [{ starters: { on: false }, peds: [{ ...structuredClone(Fr.PED_DEFAULTS), ...p, long: { ...Fr.PED_DEFAULTS.long, ...p.long }, ties: { ...Fr.PED_DEFAULTS.ties, ...p.ties } }] }]).state.footings[0]; return { f, held: Fm.pedHeld(f.peds[0], Fm.pedestal(f, f.peds[0])), said: Rb.footingProblems(f).map((x) => x.text || String(x)).join(' ') }; };
  const e = (inner) => ped({ w: 700, d: 400, h: 900, cover: 40, long: { bar: '#5', nw: 5, nd: 5, join: 'lap' }, ties: { bar: '#4', s: 150, top: 2, low: 0, cross: true, ...(inner ? { inner } : {}) } });
  const usual = e(null); ok(usual.held.fit.d && usual.held.free.d.length, 'this one does not fit', usual.held); ok(/hooks of its #4 crossties/.test(usual.said) && /that no tie holds/.test(usual.said), 'the usual ones: said', usual.said); ok(/hooks of its #4 crossties/.test(e({ k: 'each' }).said), 'as with chosen ones');
  ok(!/crosstie|no tie holds/.test(ped({ w: 600, d: 600, h: 900, long: { nw: 4, nd: 4 } }).said), 'and nothing where they fit'); ok(/Turn the crossties on/.test(ped({ w: 700, d: 400, h: 900, long: { nw: 5, nd: 5 }, ties: { cross: false } }).said), 'none at all: turn them on');
  const R = (() => { let s = 99; return () => (s = (s * 16807) % 2147483647) / 2147483647; })(), pick = (l) => l[Math.floor(R() * l.length)]; let n = 0;
  for (let k = 0; k < 300; k++) { const q = ped({ w: pick([400, 500, 700]), d: pick([400, 500]), h: 900, cover: pick([40, 50]), long: { bar: pick(['#5', '#6', '#8']), nw: pick([3, 4, 5]), nd: pick([2, 4, 5]), join: pick(['one', 'lap']) }, ties: { bar: pick(['#3', '#4']), s: 150 } }), F = q.held.free, bad = F.w.length + F.d.length > 0; if (bad) n++; if (!ok(!bad || /no tie holds|cannot|room/.test(q.said), 'what the form says is in the problems', [q.f.peds[0], q.said])) break; }
  ok(n > 5, 'enough that do not fit', n);
}
{ // 10. the elevation of a column with crossties: what the bars are stands beside it, no line through it; and the shape's name in every choice of codes
  const m = model([{ ...sq(600, 5, { k: 'each' }), z1: 4000 }]), rb = Rd.rcBuild(m.state), it = rb.items[0], sch = Rd.mergeSchedule(Rb.bendingSchedule([]), rb), draw = (paper) => Sh.elementSheet({ el: it.el, res: it.res, marks: sch.byElement.get(it.el.id), notes: [], n: 1, total: 1 }, { paper: P.paperOf(paper), textWidth: Pdf.textWidth, w: (k) => k, model: 'm', ref: 'r', date: 'd', bar: Rd.barOf, barLabel: String, shapeCode: String, scheduleDims: (a, d) => d, codeName: 'c', listNotes: [] });
  for (const paper of ['a4', 'a3', 'a1']) {
    const s = draw(paper), texts = s.items.filter((i) => i.k === 'text' && /^\d+ #\d+ \S+$/.test(i.s)), lines = s.items.filter((i) => i.k === 'path').flatMap((i) => i.pts.slice(1).map((b, k) => [i.pts[k], b])); ok(texts.length === 3, paper + ': ties, crossties and bars', texts.map((x) => x.s));
    for (const x of texts) { const w = Pdf.textWidth(x.s, x.h), x0 = x.align === 'center' ? x.x - w / 2 : x.x, hit = lines.filter(([a, b]) => { for (let k = 0; k <= 200; k++) { const X = a[0] + (b[0] - a[0]) * k / 200, Y = a[1] + (b[1] - a[1]) * k / 200; if (X > x0 && X < x0 + w && Y > x.y && Y < x.y + x.h * 0.7) return true; } return false; }).length; ok(!hit, paper + ': no line through ' + x.s, hit); }
  }
  eq(['dc', 'aci', 'bs8666'].map((c) => Rb.shapeCode('X135', c)), ['X135', 'X135', 'X135'], '135° at both ends has a name in every choice'); eq([Rb.shapeCode('X', 'aci'), Rb.shapeCode('L', 'aci'), Rb.shapeCode('U', 'aci')], ['', '', '2'], 'and the others stay');
}
console.log('detailcraft bar2 ties: ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
