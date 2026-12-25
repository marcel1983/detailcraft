#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-bar6-hooks.mjs — the factors ψr and ψo of the hooks at the ends of the beams (app/rc/hook-factors.js): lengths worked by hand, what is measured and what decides, that a project
 * which does not use them keeps its lengths, what a change of them says first, and what a new project starts with.
 * Run: node tests/bin/test-detailcraft-bar6-hooks.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), HERE = fs.existsSync(path.join(REPO, '..', 'server')) ? path.join(REPO, '..') : path.join(REPO, '..', '..');
const load = (f) => import(pathToFileURL(path.join(HERE, 'app', f)).href), strings = (l) => JSON.parse(fs.readFileSync(path.join(HERE, 'app/lang', l + '.json'), 'utf8'));
let pass = 0, fail = 0;
const ok = (c, m, x) => { if (c) pass++; else { fail++; console.log('  FAIL ' + m + (x === undefined ? '' : ': ' + JSON.stringify(x))); } return !!c; }, eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m, a), near = (a, b, m, e = 0.06) => ok(Math.abs(a - b) <= e, m, [a, b]);
const I = await load('i18n.js'); I.init({ strings: strings('en') });
const Md = await load('model.js'), Rd = await load('rc-detail.js'), Hk = await load('rc-hooks.js'), { hookDevelop } = await load('rc/anchorage.js');
const AUTO = { hookR: 'auto', hookO: 'auto' };
const model = (o = {}) => { const m = new Md.Model(Md.emptyState('t')); m.change('x', (tx) => {
  tx.setRcSettings({ hookR: null, hookO: null, ...o.set }); const c = { kind: 'column', z0: 0, z1: 4000, w: 400, d: 400, ...o.col }; if (!o.free) for (const x of [0, 6000]) tx.addRc({ ...c, x, y: o.off || 0 });
  tx.addRc({ kind: 'beam', a: [0, 0, o.z ?? 4000], b: [6000, 0, o.z ?? 4000], w: 300, h: 600, top: { bar: o.bar || '#6', n: o.n || 2 }, ...(o.free ? { sup: [400, 400] } : {}), ...o.beam }); return true; }); return m; };
const beam = (o) => Rd.rcBuild(model(o).state).items.at(-1), top = (it) => it.res.anchors.find((a) => a.role === 'top' && a.end === 0), said = (it) => Rd.checkText(it.checks.find((c) => c.id === 'anchor:top:0')), state = (it) => it.checks.find((c) => c.id === 'anchor:top:0').status;

{ // 1. the table, by hand: 420 × ψr × ψo × 0.8667 / (23 × √28) × 19.05^1.5
  const b = { db: 19.05, area: 284 }, L = (r, o, x = {}) => hookDevelop(b, { fc: 28, fy: 420, confinedHook: r, inCore: o, ...x }).value, hand = (r, o) => 420 * r * o * (28 / 105 + 0.6) / (23 * Math.sqrt(28)) * 19.05 ** 1.5;
  for (const [r, o, v] of [[1.6, 1.25, 497.4], [1, 1.25, 310.9], [1.6, 1, 397.9], [1, 1, 248.7]]) { near(hand(r, o), v, 'the sum'); near(L(r === 1, o === 1), v, 'ψr ' + r + ', ψo ' + o); }
  near(L(false, false, { fc: 41 }), 474.2, '41 MPa as before'); near(L(false, false, { fc: 41, table: true }), 469.7, 'with the table, which changes at 42'); near(L(false, false, { fc: 42, table: true }), L(false, false, { fc: 42 }), 'from there on the same', 1e-9);
}
{ // 2. the beam to start with: 2 #6 in 300 mm, #3 stirrups, 40 of cover, in a column of 400
  const was = beam(), a = beam({ set: AUTO }); near(top(was).req, 497.4, 'not asked for: as always'); eq([state(was), top(was).why], ['fail', undefined], 'and nothing new in it');
  near(top(a).req, 248.7, 'found from the drawing'); near(top(a).provided, 350.5, '400 - 40 - 9.5'); eq(state(a), 'ok', 'it passes'); eq(top(a).why, { r6: 114.3, o6: 114.3, rs: 181.9, r: 'apart', os: 99.5, o: 'core' }, 'what was measured');
  eq(a.res.groups.map((g) => [g.role, g.count, g.polys]), was.res.groups.map((g) => [g.role, g.count, g.polys]), 'the bars are the same'); ok(/ψr 1\.0: .*181\.9.*114\.3\. ψo 1\.0: .*99\.5.*60/.test(said(a)), 'said with its numbers', said(a));
  const four = beam({ set: AUTO, n: 4 }); near(top(four).req, 397.9, '4 #6: 60.6 mm apart'); eq([state(four), top(four).why.r, top(four).why.rs], ['fail', 'close', 60.6], 'fails'); ok(/not counted/.test(said(four)), 'and says what is not counted');
}
{ // 3. what decides ψo
  const why = (o) => { const w = top(beam({ set: AUTO, ...o })).why; return [w.o, w.os]; };
  eq(why({ free: true }), ['none', undefined], 'a support typed, no column: not known'); eq(why({ col: { w: 400, d: 300 } }), ['near', 49.5], 'a column as wide as the beam: under 60'); eq(why({ off: 40 }), ['near', 59.5], 'the beam to one side'); eq(why({ off: 39 }), ['core', 60.5], 'one millimeter less');
  eq(why({ off: 39, col: { cover: 60 } }), ['near', 60.5], 'the ties stand further in: outside the core'); eq(why({ bar: '#3', off: 39, col: { cover: 60 } })[0], 'six', 'but 6 db is enough for a thin bar'); eq(why({ col: { rot: 10 } })[0], 'turned', 'a turned column is not measured'); eq(why({ col: { rot: 90 } })[0], 'core', 'a quarter turn is square'); eq(why({ col: { z1: 3800 } })[0], 'none', 'a column that ends under the beam bars does not hold them');
  const m = model({ set: AUTO }); m.change('y', (tx) => { for (const x of [0, 6000]) tx.addRc({ kind: 'column', x, y: 0, z0: 4000, z1: 7000, w: 400, d: 300 }); return true; }); eq(top(Rd.rcBuild(m.state).items[2]).why.o, 'core', 'the narrower column on top does not count: the hook goes down'); 
}
{ // 3b. the ties of the column on the other two sides: the hook stands so far from the far face as the beam's own cover puts it
  const far = (o) => { const a = top(beam({ set: AUTO, ...o })); return [a.why.o, a.why.of, a.why.ot, Math.round(a.req * 10) / 10]; }, deep = { w: 350, d: 400, cover: 75, ties: { bar: '#4' } };
  eq(far({ col: deep }), ['out', 49.5, 87.7, 310.8], 'in the cover of the far face: 40 + 9.5 against 75 + 12.7'); const b = beam({ set: AUTO, col: deep }); eq(state(b), 'fail', 'and 300.5 mm is not enough'); ok(/ψo 1\.25: .*49\.5 mm.*87\.7 mm.*99\.5 mm.*114\.3/.test(said(b)), 'said with its numbers', said(b));
  eq(far({ col: { cover: 50 }, beam: { cover: 25 } })[0], 'out', '25 of cover in a column of 50'); eq(far({ col: { ...deep, w: 400, d: 350, rot: 90 } })[0], 'out', 'the same column a quarter turned'); eq(far({ col: { ...deep, rot: 180 } })[0], 'out', 'and half');
  eq(far({ col: { ...deep, d: 500 } }), ['six', undefined, undefined, 248.7], '149.5 at the side: more than 6 db, wherever the ties are'); eq(far({ col: deep, beam: { cover: 80 } })[0], 'core', 'the beam with more cover than the column: inside');
  const ends = beam({ set: AUTO, col: deep }).res.anchors.filter((a) => a.hooked); ok(ends.length > 1 && ends.every((a) => a.why.o === 'out') && ends.some((a) => a.end), 'at both ends, bars of both faces', ends.map((a) => a.why));
  const { coreAt } = await load('rc/hook-factors.js'), C = { kind: 'column', x: 0, y: 0, z0: 0, z1: 3000, rot: 0, w: 400, d: 400, cover: 40, ties: { bar: '#3' } }, q = { ends: [[-150, 0, 2000]], z: [1800, 2000], ey: [0, 1, 0], into: [1, 0, 0], db: 20, tie: () => 10 }, at = (l, o) => { const r = coreAt(l, { ...q, ...o }); return r && [r.side, r.far, r.tied]; };
  eq(at([C]), [190, 50, 50], 'to the far face'); eq(at([C], { ends: [[150, 0, 2000]] }), [190, 30, 50], 'a hook near the face of the beam: its inner side counts'); for (const l of [[C, { ...C, cover: 60 }], [{ ...C, cover: 60 }, C]]) eq(at(l), [190, 50, 70], 'of two columns there, the one that says least'); eq(at([{ ...C, bars: 'imported' }])[2], null, 'bars read from a file');
  const { hookFactors } = await load('rc/hook-factors.js'); eq(hookFactors({ ...AUTO }, { db: 20, n: 2, spacing: 200, core: { side: 99, far: 99, tied: null, turned: false } }).why.o, 'file', 'and it is said that the place of its ties is not known');
}
{ // 4. given by hand, one only, large bars, the other code
  const one = beam({ set: { hookR: 'one', hookO: 'one' }, n: 4 }); near(top(one).req, 248.7, 'given'); ok(/ψr 1\.0: set by the project, not measured\. ψo 1\.0: set by the project, not measured/.test(said(one)), 'and says so', said(one));
  const half = beam({ set: { hookR: 'auto' } }); near(top(half).req, 310.9, 'one of them alone'); eq(top(half).why.o, 'old', 'the other stays');
  for (const v of ['auto', 'one']) { const w = top(beam({ set: { hookR: v, hookO: v }, bar: 'H40', beam: { w: 700 }, col: { w: 900, d: 900 } })); eq([w.why.r, w.why.o, w.terms.ψr, w.terms.ψo], ['big', 'big', 1.6, 1.25], 'larger than No. 36: never 1.0, ' + v); }
  eq(top(beam({ set: AUTO, bar: '#11', beam: { w: 700 }, col: { w: 900, d: 900 } })).why.r, 'apart', '#11 is No. 36'); const ec = beam({ set: { ...AUTO, code: 'ec2' } }); eq([top(ec).why, top(ec).req === top(beam({ set: { code: 'ec2' } })).req], [undefined, true], 'EN 1992-1-1 has no such factors');
}
{ // 5. what a change says first; the way back; a new project
  const m = model(), list = Hk.hookChange(m.state, AUTO, Rd.anchorsWith), lab = Rd.rcLabels(m.state.rc); const hooked = Rd.rcBuild(m.state).items.at(-1).res.anchors.filter((a) => a.hooked).length; eq([list.length, hooked > 0], [hooked, true], 'every hook'); const q = list.find((x) => x.role === 'top' && !x.end); eq([Math.round(q.was), Math.round(q.now), Math.round(q.has * 10) / 10], [497, 249, 350.5], 'with its lengths');
  eq(Hk.hookChange(m.state, { hookR: null }, Rd.anchorsWith), [], 'no change, nothing to say'); eq(Hk.hookChange(Md.emptyState('t'), AUTO, Rd.anchorsWith), [], 'nor without concrete');
  for (const l of ['en', 'es-MX', 'es-ES']) { I.init({ strings: { ...strings('en'), ...strings(l) } }); const w = Hk.changeWords(Array(9).fill(q), lab); ok(/497/.test(w) && w.split('\n').length === 11 && !/rc\.hook|\{\w+\}|undefined|NaN/.test(w), l + ': whole words', w); for (const r of ['one', 'big', 'single', 'apart', 'close', 'old']) for (const o of ['one', 'big', 'none', 'turned', 'core', 'six', 'near', 'out', 'file', 'old']) { const x = Hk.hookWords({ r, o, rs: 1, r6: 2, os: 3, o6: 4, of: 5, ot: 6 }); if (/rc\.hook|\{\w+\}/.test(x)) ok(false, l, x); } } I.init({ strings: strings('en') });
  const was = m.toJSON(); m.change('s', (tx) => { tx.setRcSettings(AUTO); return true; }); ok(JSON.parse(m.toJSON()).version === JSON.parse(was).version || JSON.parse(m.toJSON()).version < Md.VERSION_BARS3, 'no version of its own: older builds keep the choice and take the larger values'); m.undo(); eq(m.toJSON(), was, 'undone');
  const { newSetup } = await load('sheet-says.js'), e = Md.emptyState('t'), n = new Md.Model({ ...e, sheetSetup: newSetup(e.sheetSetup) }); eq(Hk.hookSettings(n.state), AUTO, 'what the lists show'); n.change('b', (tx) => { tx.addRc({ kind: 'beam', a: [0, 0, 0], b: [5000, 0, 0] }); return true; }); eq(Hk.hookSettings(n.state), AUTO, 'is what it gets');
}
console.log('detailcraft bar6 hooks: ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
