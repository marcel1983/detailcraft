#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-bar6-hoops.mjs — the further closed ties of columns and pedestals (app/rc/hoops.js): lengths worked by hand, which bars they go round, that none stands in a bar, a tie or the
 * cover without a word (looked at in 3D, with a measure of its own), the sheets, the schedule, the file, the other hand, and what is said when they do not fit.
 * Run: node tests/bin/test-detailcraft-bar6-hoops.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), HERE = fs.existsSync(path.join(REPO, '..', 'server')) ? path.join(REPO, '..') : path.join(REPO, '..', '..');
const load = (f) => import(pathToFileURL(path.join(HERE, 'app', f)).href), strings = (l) => JSON.parse(fs.readFileSync(path.join(HERE, 'app/lang', l + '.json'), 'utf8'));
let pass = 0, fail = 0;
const ok = (c, m, x) => { if (c) pass++; else { fail++; console.log('  FAIL ' + m + (x === undefined ? '' : ': ' + JSON.stringify(x))); } return !!c; }, eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m, a), near = (a, b, m, e = 0.15) => ok(Math.abs(a - b) <= e, m, [a, b]);
const I = await load('i18n.js'); I.init({ strings: strings('en') });
const Md = await load('model.js'), Rd = await load('rc-detail.js'), Rb = await load('rebar.js'), Ho = await load('rc/hoops.js'), It = await load('rc/inner-ties.js'), { tessellate } = await load('rc/bars.js'), Fr = await load('foot-rec.js'), Fm = await load('foot-more.js'), Fs = await load('foot-sheet.js'), Sh = await load('rc/sheets.js'), Pdf = await load('pdf.js'), P = await load('paper.js'), Ifc = await load('ifc.js'), Mk = await load('marks.js'), { markOpts } = await load('mark-rules.js'), { build } = await load('build.js'), B2 = await load('bars2.js');

const model = (els, set, feet = []) => { const m = new Md.Model(Md.emptyState('t')); m.change('x', (tx) => { if (set) tx.setRcSettings(set); for (const e of els) tx.addRc({ kind: 'column', x: 0, y: 0, z0: 0, z1: 3000, ...e }); for (const f of feet) tx.addFooting({ x: 0, y: 0, top: 0, L: 2400, B: 2400, H: 500, ...f }); return true; }); return m; };
const one = (e, set) => Rd.rcBuild(model([e], set).state).items[0], of = (it, role) => it.res.groups.filter((g) => g.role === role), codes = (it) => it.checks.filter((c) => c.status === 'fail').map((c) => c.code), H = (w, d, more = {}) => ({ k: 'hoops', w, d, ...more });
const long8 = (d, more = {}) => ({ w: 300, d: 800, long: { bar: '#6', nw: 2, nd: 6 }, ties: { inner: H([], d) }, ...more }), sq = (w, n, inner, more = {}) => ({ w, d: w, long: { bar: '#8', nw: n, nd: n }, ties: inner ? { inner } : {}, ...more });

{ // 1. two by two, the middle one of an odd number alone
  for (const [l, r, c] of [[[], [], []], [[2], [], [2]], [[1, 2], [[1, 2]], []], [[1, 2, 3], [[1, 3]], [2]], [[1, 2, 4, 6], [[1, 2], [4, 6]], []], [[1, 2, 3, 4, 5], [[1, 2], [4, 5]], [3]]]) eq(Ho.ringsOf(l), { rings: r, cross: c }, 'of ' + l);
  for (let n = 0; n < 12; n++) { const l = Array.from({ length: n }, (_, i) => i + 1), turn = l.map((i) => n + 1 - i).reverse(), a = Ho.ringsOf(l), b = Ho.ringsOf(turn); eq(b.rings.map(([i, j]) => [n + 1 - j, n + 1 - i]).reverse(), a.rings, 'the same counted from the other end, ' + n); }
}
{ // 2. by hand. 300 x 800, cover 40, #3, 6 #6 on the long side: bars at (720 - 2 x 9.525 - 19.05)/5 = 136.38; the tie stands a bend's radius, 23.81, off its two bars
  const rc = 2.5 * 9.525, pitch = (720 - 19.05 - 19.05) / 5, a = pitch + 2 * rc, b = 220 - 9.525, len = (x, y) => 2 * (x + y) - 8 * rc + (3 * Math.PI / 2 + 2 * 3 * Math.PI / 4) * rc + 2 * 75; near(len(a, b), 972.9, 'the sum', 0.1);
  const it = one(long8([1, 2, 3, 4])), g = of(it, 'hoop'); eq([g.length, g[0].shape, g[0].count, Math.round(g[0].dims.A), Math.round(g[0].dims.B), Math.round(g[0].dims.C)], [1, 'T', 30, 220, 194, 75], 'two at each of 15 ties, 220 x 194 outside'); near(g[0].length, len(a, b), 'its length'); eq([codes(it), it.res.info.held.held.d], [[], [1, 2, 3, 4]], 'every bar held');
  const five = one({ ...long8([1, 2, 3]), long: { bar: '#6', nw: 2, nd: 5 } }), w = 2 * (720 - 38.1) / 4 + 2 * rc; near(of(five, 'hoop')[0].length, len(w, b), 'round three bars'); eq([of(five, 'hoop')[0].count, of(five, 'cross')[0].count, codes(five)], [15, 15, []], 'and a crosstie on the middle one'); near(of(five, 'cross')[0].length, 150 + 5 * Math.PI / 4 * rc + b - 2 * rc, 'of its own length');
  const s = one(sq(600, 4, H([1, 2], [1, 2]))), p6 = (520 - 19.05 - 25.4) / 3; near(of(s, 'hoop')[0].length, len(p6 + 2 * rc, 520 - 9.525), '600 x 600'); eq([of(s, 'hoop').map((q) => q.count), of(s, 'cross').length, codes(s)], [[30], 0, []], 'one each way, and both the same bar');
}
{ // 3. what the rule of the bars that are not held says with them
  eq(codes(one(sq(600, 4))), ['not-held'], 'none'); eq(codes(one(sq(600, 4, H([1, 2], [])))), ['not-held'], 'one way only'); eq(codes(one({ ...sq(700, 5, H([1, 3], [1, 3])) })), [], 'the one between two that are held, 118 mm clear'); eq(codes(one({ ...sq(1000, 5, H([1, 3], [1, 3])) })).filter((c) => /held/.test(c)), ['not-held-far'], 'and 193 mm: too far');
  const none = one(sq(600, 4, H([], []))); eq([none.res.info.cross.length, codes(none)], [0, ['not-held']], 'chosen, and no bar yet: nothing drawn, and the bars are said');
}
{ // 4. what does not fit is said, and holds nothing
  const n = one({ w: 300, d: 300, long: { bar: '#5', nw: 6, nd: 6 }, ties: { inner: H([1, 2], []) } }); ok(codes(n).includes('hoop-fit-tail') || codes(n).includes('hoop-fit-bar'), 'bars 36 mm apart', codes(n)); eq(n.res.info.held.held.w, [], 'they hold nothing');
  const t2 = one({ w: 900, d: 400, cover: 40, long: { bar: '#5', nw: 14, nd: 2 }, ties: { inner: H([1, 4, 5, 8, 9, 12], []) } }), z = (it) => new Set(it.res.info.cross.filter((q) => q.level === 1).map((q) => q.pts[1][2].toFixed(1))).size; eq([codes(t2).filter((c) => /hoop/.test(c)), z(t2)], [[], 1], 'side by side in one layer'); const q = one({ w: 700, d: 400, long: { bar: '#5', nw: 14, nd: 2 }, ties: { inner: H([1, 4, 5, 8, 9, 12], []) } }); eq(z(q), codes(q).some((c) => /hoop-fit/.test(c)) ? z(q) : 2, 'nearer: in two layers, or said');
  const ec = one(sq(600, 4, H([1, 2], [1, 2])), { code: 'ec2' }); ok(ec.checks.some((c) => c.id === 'crossties' && c.status === 'ok' && /9\.5\.3 \(6\)/.test(c.clause)) && of(ec, 'hoop')[0].count === 30, 'Eurocode 2: drawn, and checked by its own clause');
}
{ // 4b. each reason with its own bars, and neighbors that would fit in two layers get them even when another fault is larger
  const kit = { b: { db: 15.875 }, q: { db: 9.525 }, rc: 23.8, hook: 135, tail: 75 }, at = [-300, -230, -165, -60, 45, 300], S = { side: 'w', half: 150, at }, bars = at.flatMap((x) => [-137, 137].map((y) => ({ x, y, db: 15.875 }))), rings = [[0, 1], [2, 4]];
  const f = Ho.ringFit([[0, 1], [2, 3], [4, 5]], { ...S, at: [-300, -270, -230, -90, -50, 300] }, kit, []); ok(f.all.length === 2 && f.all[0].why === 'tail' && f.why === 'tail' && eq(f.all.map((g) => [g.why, g.bad]), [['tail', [0]], ['tie', [0, 1, 2]]], 'two reasons'), 'the worst first', f);
  const l = Ho.ringLayers([[0, 1], [2, 3], [4, 5]], { ...S, at: [-300, -270, -230, -90, -50, 300] }, kit, []); eq([l.lie, l.f.bad, l.f.all.map((g) => [g.why, g.bad])], [[[0, 2], [1]], [0], [['tail', [0]]]], 'in two layers only the one whose hooks do not fit is lost'); ok(Ho.ringLayers(rings, S, kit, bars).lie.length >= 1, 'whole');
  const e = one({ w: 300, d: 600, long: { bar: '#5', nw: 2, nd: 11 }, ties: { inner: H([], [1, 2, 3, 6]) } }); eq([codes(e).filter((c) => /hoop/.test(c)), e.res.info.held.held.d], [['hoop-fit-tail'], [3, 6]], 'the tie round 1 and 2 only');
}
{ // 4c. where the ties are: the sheet says it when they lie over the outer one
  const it = one({ w: 600, d: 800, long: { bar: '#6', nw: 5, nd: 7 }, ties: { first: 50, inner: H([1, 3], [1, 3, 5]) } }), low = it.res.info.cross.filter((q) => q.level === 0), up = it.res.info.cross.filter((q) => q.level === 1), z = (q) => Math.min(...q.pts.map((p) => p[2])), st = it.res.info.stations; eq([it.res.info.held.over, low.every((q) => z(q) > st[0]), up.every((q) => z(q) < st[1])], [1, true, true], 'over it at the foot, under it above'); eq(one({ ...long8([1, 2, 3, 4]), ties: { first: 150, inner: H([], [1, 2, 3, 4]) } }).res.info.held.over, 0, 'room under the first tie');
  for (const l of ['en', 'es-MX', 'es-ES']) ok(/foot|pie/.test(strings(l)['rc.sheet.note.hoops-over']), l + ': the note');
}
/** The least distance between two pieces of line, found by going over one of them closely: not how the app does it. */
const apart = (a, b, c, d) => { let m = 1e9; const v = d.map((x, i) => x - c[i]), vv = v[0] ** 2 + v[1] ** 2 + v[2] ** 2, N = Math.max(1, Math.ceil(Math.hypot(...b.map((x, i) => x - a[i])) / 2)); for (let k = 0; k <= N; k++) { const p = a.map((x, i) => x + (b[i] - x) * k / N), u = p.map((x, i) => x - c[i]), s = Math.max(0, Math.min(1, vv ? (u[0] * v[0] + u[1] * v[1] + u[2] * v[2]) / vv : 0)); m = Math.min(m, Math.hypot(...u.map((x, i) => x - s * v[i]))); } return m; };
const tubes = (list) => list.map(({ role, bar, pts, rc }) => { const q = tessellate(pts, rc, 8), r = Rb.BARS.get(bar).db / 2; return { role, r, q, lo: [0, 1, 2].map((i) => Math.min(...q.map((v) => v[i])) - r), hi: [0, 1, 2].map((i) => Math.max(...q.map((v) => v[i])) + r) }; });
const worst = (all) => { let w = 0; for (const c of all.filter((x) => x.role === 'hoop' || x.role === 'cross')) for (const o of all) { if (o === c || [0, 1, 2].some((i) => c.lo[i] > o.hi[i] || c.hi[i] < o.lo[i])) continue; for (let i = 1; i < c.q.length; i++) for (let j = 1; j < o.q.length; j++) w = Math.max(w, c.r + o.r - apart(c.q[i - 1], c.q[i], o.q[j - 1], o.q[j])); } return w; };
const own = (all) => { let w = 0; for (const c of all.filter((x) => x.role === 'hoop')) for (let i = 1; i < 10; i++) for (let j = c.q.length - 9; j < c.q.length; j++) w = Math.max(w, 2 * c.r - apart(c.q[i - 1], c.q[i], c.q[j - 1], c.q[j])); return w; };   // its two hooks
{ // 5. many made-up columns, in 3D
  const R = (() => { let s = 2718; return () => (s = (s * 16807) % 2147483647) / 2147483647; })(), pick = (l) => l[Math.floor(R() * l.length)], some = (n) => Array.from({ length: Math.max(0, n - 2) }, (_, i) => i + 1).filter(() => R() < 0.7); let n = 0, fine = 0, said = 0, bared = 0;
  for (let k = 0; k < 36; k++) {
    const nw = pick([2, 4, 5]), nd = pick([4, 5, 6]), e = { w: pick([300, 400, 600, 800]), d: pick([500, 700, 900]), cover: pick([25, 40]), long: { bar: pick(['#5', '#8', '#11']), nw, nd }, ties: { bar: pick(['#3', '#4']), hook: pick([90, 135]), first: pick([10, 50]), inner: H(some(nw), some(nd), R() < 0.3 ? { ends: 135 } : {}) }, top: pick(['splice', 'hook', 'straight']), z1: 1000 };
    const it = one(e), all = tubes(it.res.groups.flatMap((g) => g.polys.map((pts) => ({ role: g.role, bar: g.bar, pts, rc: g.rc })))), bad = worst(all), fit = codes(it).filter((c) => /^(cross|hoop)-(fit|stack)/.test(c)); n += all.filter((x) => x.role === 'hoop').length; if (it.res.info.held.top) bared++;
    if (fit.length) said++; else { fine++; if (!ok(bad < 1.2 && own(all) < 1.5, 'nothing stands in a further closed tie, nor its hooks in each other', [bad, own(all), e])) break; }
    for (const c of all) if (c.role === 'hoop' && !ok(c.lo[2] > -0.01 && c.hi[2] < 1000.01 && (codes(it).length > 0 || [0, 1].every((i) => c.lo[i] > -[e.w, e.d][i] / 2 + e.cover - 0.6 && c.hi[i] < [e.w, e.d][i] / 2 - e.cover + 0.6)), 'inside the cover', [c.lo, c.hi, e])) break;
    // a bar that is held has steel on its outer side, at both faces, at each tie but those that are said to have none
    const bars = it.res.groups.filter((g) => g.role === 'long').flatMap((g) => g.polys.map((p) => p[0])), ys = [...new Set(bars.map((p) => Math.round(p[1] * 10) / 10))].sort((a, b) => a - b), face = Math.max(...bars.map((p) => p[0])), db = Rb.BARS.get(e.long.bar).db, q = Rb.BARS.get(e.ties.bar).db, levels = it.res.info.stations.length - (it.res.info.held.top?.n || 0);
    for (const i of it.res.info.held.held.d) for (const s of [-1, 1]) { const hold = all.filter((c) => (c.role === 'cross' || c.role === 'hoop') && c.q.some((v) => Math.abs(v[1] - ys[i]) < db && Math.abs(v[0] - s * (face + (db + q) / 2)) < 1.5)).length; if (!ok(hold >= levels, 'held at every tie, on both faces', [i, s, hold, levels, e])) break; }
  }
  ok(n > 250 && fine > 12 && said > 2 && bared > 0, 'enough of all kinds', [n, fine, said, bared]);
}
const ped = (inner, long = {}, more = {}) => ({ peds: [{ ...structuredClone(Fr.PED_DEFAULTS), w: 600, d: 600, h: 900, ...more, long: { ...Fr.PED_DEFAULTS.long, ...long }, ties: { ...Fr.PED_DEFAULTS.ties, cross: true, ...more.ties, ...(inner ? { inner } : {}) } }], starters: { on: false } }), foot = (f) => model([], null, [f]).state.footings[0];
{ // 6. pedestals: the same ties; the bars held; in 3D; the usual ones stay
  const f = foot(ped(H([1, 2], [1, 2]), { nw: 4, nd: 4 })), gs = Rb.footingBars(f), g = gs.filter((q) => q.key === 'ph'), levels = gs.find((q) => q.key === 'pt').count; eq(g[0].dims, g[1].dims, 'the same bar both ways'); eq([g.length, g.every((q) => q.count === levels && q.shape === 'T'), gs.some((q) => /^X/.test(q.shape))], [2, true, false], 'one each way at each tie'); ok(!/no tie holds|not held|further|closed ties/.test(Rb.footingProblems(f).map((x) => x.text || String(x)).join(' ')), 'nothing to say', Rb.footingProblems(f).map((x) => x.text));
  const h = Fm.pedHeld(f.peds[0], Fm.pedestal(f, f.peds[0])); eq(h.held, { w: [1, 2], d: [1, 2] }, 'every bar held');
  const R = (() => { let s = 31; return () => (s = (s * 16807) % 2147483647) / 2147483647; })(), pick = (l) => l[Math.floor(R() * l.length)]; let fine = 0;
  for (let k = 0; k < 14; k++) {
    const nw = pick([4, 5]), nd = pick([4, 5, 6]), q = foot(ped(H(Array.from({ length: nw - 2 }, (_, i) => i + 1), pick([[1, 2], [1, 2, 3].slice(0, nd - 2), []])), { nw, nd, bar: pick(['#5', '#6', '#8']) }, { w: pick([600, 800]), d: pick([600, 700]), ties: { bar: pick(['#3', '#4']), hook: pick([90, 135]), top: pick([0, 1, 2]) } })), said = Rb.footingProblems(q).map((x) => x.text || String(x)).join(' ');
    const line = (g2, s) => s.pts || [s.origin, s.origin.map((v, i) => v + s.sDir[i] * g2.length)], all = tubes(Rb.footingBars(q).flatMap((g2) => g2.sets.map((s) => ({ role: g2.key === 'ph' ? 'hoop' : /^p[wd]$/.test(g2.key) ? 'cross' : g2.key, bar: g2.bar, pts: line(g2, s), rc: g2.rc || 0 }))).filter((b) => /hoop|cross|pt/.test(b.role))); if (/hooks of|closed ties|each other/.test(said)) continue; fine++; if (!ok(worst(all) < 1.2, 'nothing stands in another tie', [worst(all), q.peds[0]])) break; }
  ok(fine > 5, 'enough that fit', fine);
  const usual = JSON.stringify(Rb.footingBars(foot(ped(null, { nw: 4, nd: 4 })))); ok(!/ph/.test(usual) && /pw/.test(usual), 'the usual ones are the usual ones'); const small = foot(ped(H([1, 2], []), { nw: 6, nd: 4, bar: '#8' }, { w: 400, d: 600 })); ok(/closed ties/.test(Rb.footingProblems(small).map((x) => x.text || String(x)).join(' ')), 'what does not fit is a problem', Rb.footingProblems(small).map((x) => x.text));
}
{ // 7. the sheets, the schedule, the file for other programs, the languages
  const m = model([long8([1, 2, 3, 4])]), rb = Rd.rcBuild(m.state), it = rb.items[0], sch = Rd.mergeSchedule(Rb.bendingSchedule([]), rb), T = sch.rows.filter((r) => r.shape === 'T'); eq(T.map((r) => r.count).sort(), [15, 30], 'two marks: the outer tie and the inner ones'); const inner = T.find((r) => r.count === 30); ok(/Inner closed ties/.test(JSON.stringify(inner.roles)), 'called what they are', inner.roles);
  const texts = (s) => s.items.filter((i) => i.k === 'text').map((i) => i.s), opt = (paper) => ({ paper: P.paperOf(paper), textWidth: Pdf.textWidth, w: (k) => k, model: 'm', ref: 'r', date: 'd', bar: Rd.barOf, barLabel: String, shapeCode: String, scheduleDims: (a, d) => d, codeName: 'c', listNotes: [] });
  for (const paper of ['a4', 'a3']) { const s = Sh.elementSheet({ el: it.el, res: it.res, marks: sch.byElement.get(it.el.id), notes: [], n: 1, total: 1 }, opt(paper)), said = texts(s).filter((x) => x.endsWith(inner.mark)); ok(said.length === 2, paper + ': its mark at the elevation and at the section', said); const y0 = Math.min(...s.items.filter((i) => i.k === 'path').flatMap((i) => i.pts.map((q) => q[0]))); ok(y0 >= 0, 'on the paper'); }
  const built = build(m.state); built.rc = rb; const marks = Mk.markParts(built, markOpts(m.state)); marks.footingMark = new Map(); const out = Ifc.writeIfc(m.state, built, marks, sch), ifc = typeof out === 'string' ? out : out.text ?? new TextDecoder().decode(out.bytes || out); eq((ifc.match(/IFCREINFORCINGBAR\(/g) || []).length > 0 && /\.LIGATURE\./.test(ifc), true, 'ligatures for other programs');
  for (const l of ['en', 'es-MX', 'es-ES']) {
    I.init({ strings: { ...strings('en'), ...strings(l) } }); const S = strings(l); for (const k of ['bend', 'tail', 'bar', 'tie']) for (const p of ['rc.chk.hoop-fit-', 'foot.warn.ped-hoop-']) ok(S[p + k] && !/undefined|\{(?!n\}|bar|which|mm)/.test(S[p + k]), l + ' ' + p + k);
    for (const e of [long8([1, 2, 3, 4]), { w: 300, d: 300, long: { bar: '#5', nw: 6, nd: 6 }, ties: { inner: H([1, 2], [1, 2]) } }, { w: 600, d: 600, long: { bar: '#11', nw: 4, nd: 4 }, top: 'hook', ties: { bar: '#4', s: 100, ends: { len: 600, s: 75 }, inner: H([1, 2], [1, 2]) } }]) { const w = JSON.stringify(one(e).checks.map(Rd.checkText)); ok(!/rc\.chk|\{\w+\}|undefined|null|NaN/.test(w), l + ': the words are whole', w); }
  } I.init({ strings: strings('en') });
}
{ // 8. the record: a version of its own, back as it was, junk, counted from the other end, the older copy
  const m = model([long8([1, 2, 3, 4])]), j = m.toJSON(), id = m.state.rc.elements[0].id; eq(JSON.parse(j).version, Md.VERSION_BARS3, 'the file version'); const q = new Md.Model(); q.load(j); eq(q.toJSON(), j, 'read as it was saved'); eq(JSON.parse(model([sq(600, 4, { k: 'each' })]).toJSON()).version < Md.VERSION_BARS3, true, 'crossties do not ask for it');
  m.change('y', (tx) => { tx.updateRc(id, { long: { nd: 4 } }); return true; }); eq([m.state.rc.elements[0].ties.inner.d, m.state.rc.elements[0].innerDropped], [[1, 2], 2], 'fewer bars: those that are not there go, and it is counted'); m.undo(); eq(m.toJSON(), j, 'undone');
  eq(It.flipInner(H([1], [1, 2, 4]), 5, 7, true, true), H([3], [2, 4, 5]), 'counted from the other end'); eq(It.cleanInner({ k: 'hoops', w: [1, 1, 'x', 9], d: 'no' }, 4, 4), { inner: { k: 'hoops', w: [1], d: [] }, dropped: 3 }, 'junk');
  ok(/between its corners/.test(B2.withoutBars2(m.state).why), 'no copy for 0.10: it would be another column'); const f = model([], null, [ped(H([1, 2], [1, 2]), { nw: 4, nd: 4 })]); eq(JSON.parse(f.toJSON()).version, Md.VERSION_BARS3, 'a pedestal too');
}
console.log('detailcraft bar6 hoops: ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
