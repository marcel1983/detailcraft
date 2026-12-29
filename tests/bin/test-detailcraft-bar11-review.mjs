#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-bar11-review.mjs — what reviewers found in the beams of moment frames (app/rc/seismic-beam.js, app/rc-frame.js): what holds a beam and what only stands on it or beside it, pedestals of footings, strengths at the
 * faces with bars that are not anchored or a slab at the side, laps that do fit, stirrups where a lap comes into a zone, and what a button says of the beams it does not change.
 * Run: node tests/bin/test-detailcraft-bar11-review.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), HERE = fs.existsSync(path.join(REPO, '..', 'server')) ? path.join(REPO, '..') : path.join(REPO, '..', '..');
const load = (f) => import(pathToFileURL(path.join(HERE, 'app', f)).href), strings = (l) => JSON.parse(fs.readFileSync(path.join(HERE, 'app/lang', l + '.json'), 'utf8'));
let pass = 0, fail = 0;
const ok = (c, m, x) => { if (c) pass++; else { fail++; if (fail < 40) console.log('  FAIL ' + m + (x === undefined ? '' : ': ' + JSON.stringify(x))); } return !!c; }, eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m, a);
const I = await load('i18n.js'), say = (l) => I.init({ strings: { ...strings('en'), ...strings(l) } }); say('en');
const Md = await load('model.js'), Rd = await load('rc-detail.js'), Fr = await load('rc-frame.js'), Fo = await load('foot-rec.js'), Rb = await load('rebar.js');
const SP = { fc: 28, fy: 420, frame: 'special' }, FIT = { ...SP, fit: 'x' }, HK = { ends: { top: 'hook', bot: 'hook' } }, none = () => ({ n: 0, changed: 0 });
const C = (x, o = {}) => ({ kind: 'column', name: 'C' + x, x, y: 0, z0: 0, z1: 3000, w: 400, d: 400, ...o }), B = (a, b, o = {}) => ({ kind: 'beam', name: 'B', a: [a, 0, 3000], b: [b, 0, 3000], w: 300, h: 600, ...o });
const model = (els, set = SP, foots = []) => { const m = new Md.Model(Md.emptyState('t')); m.change('x', (tx) => { tx.setRcSettings(set); for (const f of foots) tx.addFooting(f); for (const e of els) tx.addRc(e); return true; }); return m; };
const see = (st, name = 'B') => Rd.rcBuild(st.state || st).items.find((i) => i.el.name === name), made = (...a) => see(model(...a));
const chk = (it, code) => it.checks.find((c) => c.code === code), stat = (it, code) => chk(it, code)?.status, asks = (it) => it.checks.filter((c) => c.ask).map((c) => c.code), fails = (it) => [...new Set(it.checks.filter((c) => /^fr-/.test(c.code) && c.status === 'fail').map((c) => c.code))];
const parts = (it) => it.res.info.frame.parts.map((p) => [Math.round(p.from), Math.round(p.to), ...p.ends]), words = (it) => it.checks.map((c) => Rd.checkText(c)).join('\n');

// ---- a button says "no check of the frame fails" only when none does, in any beam or column
{
  const els = [0, 6000, 12000, 18000].map((x) => C(x)).concat([C(0, { name: 'D0', y: 6000 }), C(2000, { name: 'D2', y: 6000 }), B(0, 18000, HK), B(0, 2000, { name: 'B2', a: [0, 6000, 3000], b: [2000, 6000, 3000], stir: { ends: { len: 1200, s: 75 }, s: 100 } })]), m = model(els, FIT), lab = Rd.rcBuild(m.state).labels;
  const r = Fr.zonesNext(m.state, null, 'beam'), w = Fr.zonesWords(m.state, r, none, lab); eq(r.list.map((q) => lab.get(q.id)), ['B'], 'only one beam changes'); eq(fails(see(m, 'B2')).includes('fr-b-span'), true, 'the other one is too short'); ok(!/no check of the frame fails\./.test(w), 'and that is not hidden', w); ok(/B2/.test(w), 'it is named'); ok(/C0|D0/.test(w), 'and the columns that fail');
  const c = Fr.zonesNext(m.state, null), wc = Fr.zonesWords(m.state, c, none, lab); ok(c.list.length > 0 && /B2/.test(wc) && !/After this no check of the frame fails/.test(wc), 'the button of the columns names the beams', wc);
  for (const l of ['es-MX', 'es-ES']) { say(l); const t = Fr.zonesWords(m.state, r, none, lab); ok(!t.includes(I.t('rc.fr.left.none')) && /B2/.test(t) && !/\{|undefined/.test(t), l, t); } say('en');
  const good = { ...B(0, 6000, { ...HK, stir: { ends: { len: 1200, s: 125 }, s: 200 } }), frame: 'special' }, one = model([C(0, { w: 900, d: 900, frame: 'none' }), C(6000, { w: 900, d: 900, frame: 'none' }), good], { fc: 28, fy: 420 }), q = Fr.zonesNext(one.state, null, 'beam'); ok(/After this no check of the frame fails/.test(Fr.zonesWords(one.state, q, none, new Map())), 'and says it when it is so', Fr.zonesWords(one.state, q, none, new Map()));
}
// ---- laps that do fit are found
{
  const S = { ...FIT, stock: 9000 }, m = model([0, 9000, 15000, 17500, 23500].map((x) => C(x, { w: 300, d: 300 })).concat(B(0, 25108, { ...HK, h: 400, top: { bar: '#8', n: 2 }, bot: { bar: '#5', n: 3 } })), S), id = see(m).el.id, r = Fr.beamLapNext(m.state, id); ok(!r.why, 'every lap has a place', r);
  if (!r.why) { const it = see(r.next); eq(fails(it).filter((c) => /lap-(joint|zone)/.test(c)), [], 'none in a joint or zone'); eq(it.checks.filter((c) => ['stock', 'lap-long', 'lap-out', 'lap-past'].includes(c.code) && c.status !== 'ok').map((c) => c.code), [], 'no piece over the stock'); ok(Math.max(...it.res.groups.filter((g) => ['top', 'bot'].includes(g.role)).map((g) => g.length)) <= 9000, 'by its length'); }
  // against trying places one by one, every 50 mm
  let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, pick = (l) => l[Math.floor(rnd() * l.length)]; let refused = 0, found = 0;
  for (let i = 0; i < (Number(process.env.BEAMS) || 60); i++) {
    const xs = [0]; while (xs.length < 4 + Math.floor(rnd() * 3)) xs.push(xs.at(-1) + 2500 + Math.round(rnd() * 13) * 500); const L = xs.at(-1) + (rnd() < 0.4 ? Math.round(rnd() * 2000) : 0), h = pick([400, 500]);
    const g = model(xs.map((x) => C(x, { w: 300, d: 300 })).concat(B(0, L, { h, ends: { top: pick(['hook', 'straight']), bot: pick(['hook', 'straight']) }, top: { bar: pick(['#5', '#8']), n: 2 }, bot: { bar: pick(['#5', '#7']), n: 3 } })), { ...S, stock: pick([9000, 12000]) }), b = see(g), n = Fr.beamLapNext(g.state, b.el.id); if (['laps', 'same'].includes(n.why)) continue;
    if (!n.why) { found++; eq(fails(see(n.next)).filter((c) => /lap-(joint|zone)/.test(c)), [], i + ' free'); continue; } refused++;
    const short = (role) => { const q = b.res.laps.find((l) => l.role === role); return q ? Math.min(...see({ ...g.state, rc: { ...g.state.rc, elements: g.state.rc.elements.map((e) => (e.id === b.el.id ? { ...e, lapPlan: { mode: 'at', at: [Math.round((xs[0] + xs[1]) / 2)], free: [], draw: 'side' } } : e)) } }).res.laps.filter((l) => l.role === role).map((l) => l.provided)) : 0; }, lap = Math.max(short('top'), short('bot')), stock = g.state.rc.settings.stock, F = b.res.info.frame, bars = b.res.info, bad = (c) => F.supports.some((s) => c - lap / 2 < s.t1 + 2 * h && c + lap / 2 > s.t0 - 2 * h);
    const leg = (role) => { const p = b.res.groups.filter((q) => q.role === role && q.shape !== 'S').map((q) => q.length)[0]; return p && b.el.ends[role] === 'hook' ? 500 : 0; }, x0 = Math.min(bars.top.x0, bars.bot.x0), x1 = Math.max(bars.top.x1, bars.bot.x1), hook = Math.max(leg('top'), leg('bot'));   // 500: more than any of these hooks is long
    let at = new Set([null]), done = false; for (let k = 0; k < 12 && at.size && !done; k++) { const next = new Set(); for (let c = Math.ceil(x0 / 50) * 50; c < x1; c += 50) { if (c - lap / 2 < x0 || c + lap / 2 > x1 || bad(c)) continue; for (const p of at) if (p === null ? c + lap / 2 - x0 + hook <= stock : c - p >= lap && c - p + lap <= stock) { next.add(c); break; } } at = next; done = [...at].some((c) => x1 - c + lap / 2 + hook <= stock); }
    ok(!done, i + ' refused though places are free', [xs, L, h, lap, stock]);
  }
  ok(found > 5 && refused > 3, 'both happen', [found, refused]);
}
// ---- what stands on the end of a beam does not hold it
{
  const up = (x) => made([C(4000), C(8000), C(x, { name: 'PLANT', z0: 3000, z1: 6000 }), B(0, 8000)], FIT); eq(parts(up(0)), parts(up(500)), 'a column on the end is as one a little further in'); ok(chk(up(0), 'fr-b-above')?.vars.names === 'PLANT' && chk(up(0), 'fr-b-tip'), 'said', words(up(0))); eq(parts(up(0))[0], [0, 3800, false, true], 'a cantilever');
  eq(parts(made([C(0, { z1: 2400 }), C(0, { name: 'U', z0: 2400, z1: 6000 }), C(6000), B(0, 6000)])), [[200, 5800, true, true]], 'a column in two lengths that meet under the beam holds it'); eq(chk(made([C(0, { z1: 2400 }), C(0, { name: 'U', z0: 2400, z1: 6000 }), C(6000), B(0, 6000)]), 'fr-b-low'), undefined, 'and does not end under its top');
  eq(parts(made([C(0), C(0, { name: 'U', z0: 3000, z1: 6000 }), C(6000), B(0, 6000)])), [[200, 5800, true, true]], 'one over the other'); eq(parts(made([C(0, { name: 'U', z0: 3000, z1: 6000 }), C(0), C(6000), B(0, 6000)])), [[200, 5800, true, true]], 'in the other order');
}
// ---- strengths at the faces: bars that are not anchored, at the top too
{
  const big = [C(0, { w: 700, d: 700 }), C(6000, { w: 700, d: 700 })], T = { top: 'straight', bot: 'hook' }, it = made([...big, B(0, 6000, { ends: T })]); eq([stat(it, 'fr-b-face'), stat(it, 'fr-b-along'), asks(it).filter((c) => /face/.test(c))], [undefined, undefined, ['fr-b-face-anchors-top']], 'top bars not anchored: no strength is given'); ok(/top bars/i.test(Rd.checkText(chk(it, 'fr-b-face-anchors-top'))), 'said which');
  eq(asks(made([C(0, { w: 1500 }), C(6000, { w: 700, d: 700 }), B(0, 6000, { ends: T })])).filter((c) => /face/.test(c)), ['fr-b-face-anchor-top'], 'at one end'); eq(asks(made([...big, B(0, 6000, { ends: { top: 'straight', bot: 'straight' } })])).filter((c) => /face/.test(c)), ['fr-b-face-anchors-both'], 'neither of them');
  eq(stat(made([...big, B(0, 6000, { ends: T, top: { bar: '#8', n: 3 }, bot: { bar: '#5', n: 3 } })]), 'fr-b-face'), 'fail', 'too little at the bottom fails all the same'); eq([stat(made([...big, B(0, 6000, HK)]), 'fr-b-face'), stat(made([...big, B(0, 6000, HK)]), 'fr-b-along')], ['ok', 'ok'], 'all of them hooked');
  const tip = (L) => made([C(0, { w: 900, d: 900 }), C(6000, { w: 900, d: 900 }), B(0, L, { ends: { top: 'straight', bot: 'straight' }, a: [-3000, 0, 3000] })]); eq(asks(tip(6950)).filter((c) => /face/.test(c)), ['fr-b-face-anchor-both'], 'a cantilever too short for its bars'); eq(asks(tip(9000)).filter((c) => /face/.test(c)), [], 'and one long enough');
}
// ---- a slab that only touches the side of the beam
{
  const at = (y, o = {}) => made([C(0, { w: 900, d: 900 }), C(6000, { w: 900, d: 900 }), B(0, 6000, HK), { kind: 'slab', name: 'S', x: 3000, y, L: 6000, B: 2000, z: 3000, t: 150, ...o }]); for (const y of [1150, -1150, 1145, 1151]) eq([asks(at(y)).includes('fr-b-face-slab'), stat(at(y), 'fr-b-face')], [true, undefined], 'a slab at ' + y); eq(stat(at(1300), 'fr-b-face'), 'ok', 'one 150 mm away is not of it'); eq(stat(at(0, { x: 7000 + 5, L: 2000 }), 'fr-b-face'), 'ok', 'nor one past its end');
}
// ---- a lap that begins inside a zone: its stirrups count too
{
  const m = model([0, 5000, 10000, 15000].map((x) => C(x)).concat(B(0, 15000, { ...HK, h: 500, top: { bar: '#8', n: 2 }, stir: { ends: { len: 1200, s: 125 }, s: 200 } })), { ...FIT, stock: 9000 }), id = see(m).el.id, a = Fr.beamLapNext(m.state, id), st = a.why ? m.state : a.next, z = Fr.zonesNext(st, null, 'beam'), it = see(z.next); ok(!a.why, 'laps placed', a.why); eq(fails(it).filter((c) => /lap-s|b-s$/.test(c)), [], 'after both buttons no stirrup is too far over a lap'); ok(z.list[0]?.set.some((q) => q.key === 'ends-lap' && q.to === 100), 'the zones come to 100', z.list[0]); ok(/lap/.test(Fr.zonesWords(st, z, none, new Map()).split('\n')[2]), 'and it says why'); eq(Fr.zonesNext(z.next, null, 'beam').edits, [], 'a second time nothing');
}
// ---- pedestals of footings
{
  const foot = { ...Rb.FOOTING_DEFAULTS, x: 6000, y: 0, L: 1500, B: 1500, H: 400, top: 2300, starters: { ...Rb.FOOTING_DEFAULTS.starters, on: false }, peds: [{ ...Fo.PED_DEFAULTS, x: 0, y: 0, w: 400, d: 400, h: 700 }] }, it = made([C(0), B(0, 6000)], SP, [foot]); eq(parts(it), [[200, 5800, true, true]], 'a pedestal holds its end'); ok(!chk(it, 'fr-b-tip') && chk(it, 'fr-b-ped'), 'said', words(it)); eq(chk(it, 'fr-b-sup')?.vars.mm, 200, 'with the length of support for the stirrups'); eq(it.checks.filter((c) => c.code === 'fr-b-zone').length, 1, 'its zones are looked at');
  eq(parts(made([C(0), B(0, 6000)], SP, [{ ...foot, rotation: 45, x: 6000 }])).map((p) => p[1]), [Math.round(6000 - 200 * Math.SQRT2)], 'turned with its footing'); eq(parts(made([C(0), B(0, 6000)], SP, [{ ...foot, top: 1000 }])), [[200, 6000, true, false]], 'one far under it does not'); const two = made([B(0, 6000, { a: [0, 0, 3000] })], SP, [foot, { ...foot, x: 0 }]); eq(parts(two), [[200, 5800, true, true]], 'a tie beam between two'); for (const l of ['en', 'es-MX', 'es-ES']) { say(l); ok(!/\{|undefined/.test(words(two) + words(it)) && !/length was given|longitud se/.test(Rd.checkText(two.checks.find((c) => c.id === 'fr-b-spans'))), l, Rd.checkText(two.checks.find((c) => c.id === 'fr-b-spans'))); } say('en');
}
// ---- one rule for the columns at the ends and those between
{
  const row = (y, o, b = {}) => made([0, 6000, 12000].map((x) => C(x, { y, ...o })).concat(B(0, 12000, b)), FIT), off = row(190, {}); eq([parts(off), chk(off, 'fr-b-side')?.vars.names], [[], 'C0, C6000, C12000'], 'under less than two thirds: none of them'); ok(!chk(off, 'fr-b-tip'), 'and no cantilever is made of it');
  const wide = row(0, { w: 300, d: 300 }, { w: 900 }); eq([wide.res.info.frame.parts.length, wide.checks.filter((c) => c.code === 'fr-b-past' && c.status === 'fail').length, chk(wide, 'fr-b-side')], [2, 3, undefined], 'a beam wider than its columns, all of each under it: supports, and too wide past each'); ok(chk(wide, 'fr-b-thru')?.vars.names === 'C6000', 'its stirrups do not stop there: said', words(wide));
  eq(row(50, {}).res.info.frame.parts.length, 2, 'a little off its axis: supports'); eq(parts(made([C(0, { y: 190 }), C(6000), C(12000), B(0, 12000)], FIT))[0], [0, 5800, false, true], 'one end only');
}
console.log((fail ? 'FAILED ' + fail + ' of ' : 'ok ') + (pass + fail) + ' checks'); process.exit(fail ? 1 : 0);
