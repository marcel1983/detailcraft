#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-tank-open-area.mjs — the area of reinforcement of the openings of a tank (tank/open-area.js, tank-open-area.js, tank/open-area-words.js) against figures worked by hand from API 650, 13th ed., 5.7.2: what the hole takes
 * away, the shell to spare, the pad, the neck, the forces and the welds; what is asked with corrosion, in the test and in an earthquake; openings whose zones meet; the pads that are proposed; and what cannot be known, which is never a pass.
 *   node bin/test-detailcraft-tank-open-area.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), APP = process.env.TANK_APP || path.join(ROOT, 'public_html/assets/apps/detailcraft/dev'), app = (f) => import(pathToFileURL(path.join(APP, f)).href);
const I = await app('i18n.js'), say = (l) => I.init({ strings: JSON.parse(fs.readFileSync(path.join(APP, `lang/${l}.json`), 'utf8')), locale: l }); say('en');
const A = await app('tank/open-area.js'), { cleanRec, buildGen } = await app('gen-kinds.js'), { getProfile } = await app('profiles.js'), { tankOfSample } = await app('sample-tank.js'), { failsOf } = await app('tank-data.js'), { tankTables } = await app('tank/report.js'), { sizeOf } = await app('tank/openings.js'), { openRow, okText } = await app('tank/open-words.js');
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL ' + m); } }, near = (a, b, e, m) => ok(Math.abs(a - b) <= e, `${m}: ${a} against ${b}`), eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m}: ${JSON.stringify(a)} against ${JSON.stringify(b)}`);
const S0 = tankOfSample(), { chairs, quake, open, ...BARE } = S0, op = (tag, kind, size, z, at, o = {}) => ({ tag, kind, size, z, at, proj: null, pad: 'auto', ...o });
// 20 m by 12 m, full of water to 12 m: at the first course td = 4.9 × 20.008 × (12 - 0.3) / Sd, tt the same with St; the diameter is that of the middle of the plate, 20 008
const TANK = (mat = 'A36', more = {}, t = 8) => ({ ...BARE, dia: 20000, courses: [t, 7, 6, 6, 6].map((q) => ({ h: 2400, t: q, mat })), bottom: { ...BARE.bottom, beyond: 120 }, ...more });
const plan = (base, list, more = {}) => { const rec = cleanRec({ ...base, open: { list, ...more } }); if (!rec) throw new Error('not read'); return { rec, r: buildGen(rec, { profileOf: getProfile }) }; }, of = (p, tag) => p.r.stats.open.find((q) => q.tag === tag), told = (p) => failsOf(p.rec, p.r, I.t).map((x) => x.join(': ')).join(' | ');
const cas = (q, id) => q.area.cases.find((c) => c.id === id);

console.log('one: a manhole of 600 whose pad is too thin');
{
  const p = plan(TANK(), [op('M1', 'man', '600', 900, 70, { own: { pt: 4 } })]), q = of(p, 'M1'), c = cas(q, 'liquid'), D = p.r.stats.D / 1000, td = 4.9 * D * 11.7 / 160, tt = 4.9 * D * 11.7 / 171;
  near(c.t, td, 1e-6, 'td, 7.17 mm'); near(c.need, 623 * td, 0.01, 'the hole takes 4466'); near(c.shell, 623 * (8 - td), 0.01, 'the shell has 518 to spare'); near(c.pad, (2 * 623 - 613) * 4, 0.01, 'the pad of 1255 counts to 1246: 2532'); near(c.neck, 2 * 6 * (4 * 6 + 8), 0.01, 'the neck of 6 mm: 384'); near(c.short, 623 * td - 623 * (8 - td) - 2532 - 384, 0.01, '1033 are missing');
  near(cas(q, 'test').need, 623 * tt, 0.01, 'and for the test 4179'); eq(q.area.ok, false, 'it fails'); near(q.area.fails[0].short, c.short, 1e-9, 'with the larger of the two'); eq(q.area.worst.id, 'liquid', 'by the liquid');
  // by hand T = (4466.4 - 517.6 - 384) / 633 = 5.63 mm: the next plate has 6
  eq(q.better, [{ pd: 1255, pt: 6, by: 'thick' }], 'a pad of 6 mm would do, and no wider one of 4'); ok(/1032 mm² are missing.*A pad of 1255 mm x 6 mm would do/.test(told(p)), 'and it is said: ' + told(p)); eq(of(plan(TANK(), [op('M1', 'man', '600', 900, 70, { own: { pt: 6 } })]), 'M1').area.ok, true, 'and it does'); eq(of(plan(TANK(), [op('M1', 'man', '600', 900, 70, { own: { pt: 5 } })]), 'M1').area.ok, false, 'one of 5 does not'); eq(p.rec.open.list[0].own.pt, 4, 'what was typed stays');
  // the welds, for one side of the upright line through the center
  const arc = 1255 * Math.acos(623 / 1255), W = Object.fromEntries(c.welds.map((w) => [w.id, w])); near(arc, 1319.4, 0.1, 'the fillet outside the lines that touch the hole'); near(W.pad.force, 160 * 2532, 1, 'Fp = 405 kN'); near(W.pad.holds, 0.707 * 4 * 0.6 * 160 * arc + 0.707 * 6 * 0.6 * 160 * Math.PI * 609.6 / 2, 1, 'W1 + W2 = 748 kN'); near(W.neck.force, 160 * 384, 1, 'Fn = 61 kN');
  near(W.neck.holds, (0.707 * 6 * 0.6 + 0.875 * 0.7 * 8) * 160 * Math.PI * 304.8, 1, 'W2 + W3 = 1141 kN'); near(W.wall.force, 160 * 2532 - 0.707 * 4 * 0.6 * 160 * arc, 1, 'what is left for the neck: 47 kN'); near(W.wall.holds, 0.8 * 0.875 * 160 * 6 * Math.PI * (609.6 - 6) / 2, 1, 'W4 = 637 kN'); near(W.both.holds, 0.707 * 4 * 0.6 * 160 * arc + 0.6125 * 160 * 8 * Math.PI * 304.8, 1, 'W1 + W3 = 1109 kN'); ok(c.welds.every((w) => w.ok), 'all of them hold');
}
console.log('two: a nozzle without a pad, in a stronger steel and with corrosion');
{
  const L = { ...BARE.liquid, ca: 1 }, p = plan(TANK('A573-70', { liquid: L }, 10), [op('N1', 'noz', '8', 500, 20, { pad: 'no' })]), q = of(p, 'N1'), c = cas(q, 'liquid'), D = p.r.stats.D / 1000, td = 4.9 * D * 11.7 / 193 + 1, Sn = 35 * 6.894757 * 2 / 3;   // A53 Gr B, 35 and 60 ksi: two thirds of Fy are less than two fifths of Fu
  near(q.size0.hole, 222, 1e-9, 'without a pad the hole fits the neck closer: 219.1 + 3'); near(c.t, td, 1e-6, '5.94 and 1 of corrosion'); near(c.need, 222 * td, 0.01, 'the hole takes 1542'); near(c.shell, 222 * (10 - td), 0.01, 'the shell has 678'); near(c.f, Sn / 193, 1e-4, 'the neck counts for 0.83'); near(c.neck, 2 * 11.7 * (4 * 11.7 + 9) * Sn / 193, 0.5, 'what is left of it when corroded: 1088'); eq(c.pad, 0, 'no pad'); eq(c.ok, true, 'enough');
  const t = cas(q, 'test'); near(t.neck, 2 * 12.7 * (4 * 12.7 + 10) * (60 * 6.894757 * 3 / 7) / 208, 0.5, 'in the test all of it, with the stresses of the test'); near(t.need, 222 * 4.9 * D * 11.7 / 208, 0.01, 'and no corrosion'); eq(q.area.ok, true, 'it complies without a pad'); ok(!/without a pad/.test(told(p)), 'and is no fault: ' + told(p)); near(q.area.free, c.neck / (td - (10 - td)), 0.01, 'the largest hole so');
  const w = c.welds.find((x) => x.id === 'neck'); near(w.force, 193 * c.neck * c.need / (c.shell + c.neck), 2, 'the neck carries its part of the whole'); near(w.holds, (0.707 * 6 * 0.6 + 0.6125 * 9) * Sn * Math.PI * 219.1 / 2, 60, 'by the weaker of the two steels');
}
console.log('three: US units, a nozzle of 12 in. with its pad');
{
  const p = plan(TANK('A36', { units: 'us', dia: 60 * 304.8, given: { ...BARE.given } }, 7.9375), [op('N1', 'noz', '12', 700, 20)]), q = of(p, 'N1'), c = cas(q, 'liquid'), D = p.r.stats.D / 304.8, H = 12000 / 304.8, td = 2.6 * D * (H - 1) / 23200; near(c.t / 25.4, td, 1e-5, 'td in inches');
  const S = q.size0, Dp = S.hole / 25.4, t = 0.3125, T = S.pad.t / 25.4, tn = S.tn / 25.4; near(c.need / 645.16, Dp * td, 1e-3, 'asked, in²'); near((c.shell + c.pad + c.neck) / 645.16, Dp * (t - td) + (Math.min(S.pad.d / 25.4, 2 * Dp) - S.pad.bore / 25.4) * T + 2 * tn * (4 * tn + t), 2e-3, 'and what there is'); eq(q.area.ok, true, 'enough');
  const T1 = tankTables(p.r.stats.calc, { t: I.t }), st = T1.find((x) => x.title === 'Openings: area of reinforcement, step by step'); ok(st && st.rows.some((r) => r.some((v) => / in²$/.test(v))) && !st.rows.some((r) => r.some((v) => /mm²/.test(v))), 'the report in inches');
}
console.log('four: Annex A, an earthquake, and the least of what is asked');
{
  const p = plan(TANK('A36', { method: 'appA', E: 0.85 }, 12), [op('N1', 'noz', '8', 500, 20)]), q = of(p, 'N1'), D = p.r.stats.D / 1000; eq(q.area.cases.map((c) => c.id), ['liquid'], 'one stress, one case'); near(cas(q, 'liquid').t, 4.9 * D * 11.7 / (0.85 * 145), 1e-5, 'by the thickness of Annex A'); near(cas(q, 'liquid').base, 145, 1e-9, 'with its stress'); const thickPad = of(plan(TANK('A36', { method: 'appA', E: 0.85 }, 12), [op('N1', 'noz', '8', 500, 20, { own: { pt: 14 } })]), 'N1'); eq([thickPad.area.ok, thickPad.area.fails.map((f) => f.id)], [false, ['thick']], 'a pad over 13 mm is no plate of Annex A'); ok(thickPad.better.length === 1 && thickPad.better[0].pt <= 13, 'another is proposed');
  const s = plan({ ...S0, open: undefined }, open.list), e = s.r.stats.calc.quake.courses[0].hoop, m = of(s, 'M1'); near(cas(m, 'quake').t, e.s / e.most * 8, 1e-6, 'in an earthquake what its hoop stress takes of the plate'); eq(cas(m, 'quake').welds, null, 'and its welds are nobody\'s'); ok(s.r.stats.calc.open.some((o) => o.id === 'open-quake') && !s.r.stats.calc.open.some((o) => o.id === 'open-area'), 'which stays in the list'); eq(m.bare, true, 'the plate would do alone');
  eq(of(plan(TANK(), [op('N1', 'noz', '2', 300, 20), op('C1', 'cpl', '2', 600, 40)]), 'N1').area.asked, false, 'NPS 2 asks for none'); eq(of(plan(TANK(), [op('C1', 'cpl', '3', 600, 40)]), 'C1').area.asked, true, 'a coupling of 3 does');
}
console.log('zones that meet, seams, and what is not known');
{
  const gap = (deg, o = { pad: 'no' }, t = 8) => plan(TANK('A36', {}, t), [op('N1', 'noz', '8', 500, 20, o), op('N2', 'noz', '8', 500, 20 + deg, o)]), a = of(gap(2.4), 'N1'), b = of(gap(4), 'N1'), arc = 2.4 * Math.PI / 180 * (10008 - 0) ; near(a.area.limit.h, arc / 2, 0.5, 'each takes half of what is between them'); eq(b.area.limit, null, 'farther than that nothing is shared'); near(a.area.cases[0].shell, (2 * a.area.limit.h - 222) * (8 - a.area.cases[0].t), 0.1, 'less of the shell counts');
  const S = sizeOf(op('N', 'noz', '8', 500, 0, { pad: 'no' }), { code: 'api650-13', t: 8 }), pl = (needs, t = 8, CA = 0) => [{ z0: 0, z1: 600, t, CA, needs }, { z0: 600, z1: 3000, t: 6, CA, needs: { liquid: 4, test: 4, quake: null } }], x = { S, z: 500, plates: pl({ liquid: 7, test: 6, quake: null }), i: 0, Sd: 160, St: 171, fy: 250, fu: 400, neck: { fy: 241, fu: 413 }, most: null, limit: null };
  const u = A.areaOf(x).cases[0]; near(u.shell, (111 + 0) * (8 - 7) + 0 + (722 - 611) * (6 - 4), 1e-6, 'over a level seam each course gives what it has: 111 × 1 below, 111 × 2 above'); const tight = A.areaOf({ ...x, limit: { h: 150, with: 'N9' } }), alone = A.areaOf({ ...x, limit: null, S: { ...S, tn: 4 } }); ok(tight.cases[0].shell < u.shell, 'and a neighbor takes some'); eq(alone.ok, false, 'a thin neck is not enough');
  const N = A.areaOf({ ...x, S: { ...S, tn: 6 }, plates: [{ z0: 0, z1: 3000, t: 8, CA: 0, needs: { liquid: 4.5, test: 4, quake: null } }], limit: { h: 130, with: 'N9' } }); eq([N.ok, N.why], [null, 'near'], 'enough alone and not with its neighbor: nobody said it');
  eq(A.areaOf({ ...x, neck: { fy: 170, fu: 330 } }).neckWhy, 'weak', 'a neck of a steel far weaker counts for nothing'); eq(A.areaOf({ ...x, neck: { fy: 170, fu: 330 } }).cases[0].neck, 0, 'nothing'); near(A.areaOf({ ...x, neck: { fy: 180, fu: 340 } }).cases[0].f, Math.min(120, 136) / 160, 1e-9, 'one a little weaker counts for its part');
  const P = { ...S, pad: { d: 480, t: 25, bore: 222 }, weld: { neck: 6, pad: 5, back: 18 } }, w = A.areaOf({ ...x, S: P, plates: [{ z0: 0, z1: 3000, t: 5, CA: 0, needs: { liquid: 5, test: 5, quake: null } }], Sd: 160 }); ok(w.cases[0].ok, 'area there is'); const F = 160 * 222 * 5 * (444 - 222) * 25 / ((444 - 222) * 25 + 2 * 12.7 * 55.8); near(w.cases[0].Fp, F, 5, 'the force through a thick pad is that of the hole, and not of the pad');
  eq(A.areaOf({ ...x, neck: null }).why, null, 'an unknown neck: ' + A.areaOf({ ...x, neck: null }).ok); const nk = A.areaOf({ ...x, neck: null, plates: [{ z0: 0, z1: 3000, t: 8, CA: 0, needs: { liquid: 3, test: 3, quake: null } }] }); eq([nk.ok, nk.neckWhy], [true, 'steel'], 'with plate to spare it is not needed');
  for (const g of [{ G: null }]) { const p = plan(TANK('A36', { liquid: { ...BARE.liquid, ...g } }), [op('N1', 'noz', '4', 900, 20), op('N2', 'noz', '8', 500, 65, { pad: 'no' })]), n1 = of(p, 'N1'), n2 = of(p, 'N2'); eq([n1.area.by, n1.area.ok], ['plate', true], 'without a calculation the pad of the table is enough for the whole plate'); near(n1.area.cases[0].need, 128 * 8, 1e-9, '128 × 8'); eq([n2.area.ok, n2.area.why], [null, 'load'], 'and without a pad it is not known'); ok(/without a pad/.test(told(p)), 'and said'); eq(openRow(n2, 'si', I.t).ok, false, 'never a pass'); }
  const q = of(plan(TANK('A36', { code: 'awwa-d100-21' }), [op('N1', 'noz', '4', 900, 20, { own: { od: 114.3, tn: 8.56, pd: 305, pt: 8, fd: 230, ft: 24, bc: 190, n: 8, hole: 19, w: 6 }, proj: 175 })]), 'N1'); eq(q?.area, undefined, 'another standard: nothing worked out'); eq(q && openRow(q, 'si', I.t).ok, null, 'not checked');
}
console.log('what is written, in three languages');
for (const l of ['en', 'es-MX', 'es-ES']) {
  say(l); const p = plan(TANK(), [op('M1', 'man', '600', 900, 70, { own: { pt: 4 } }), op('N1', 'noz', '8', 500, 20, { pad: 'no' }), op('N2', 'noz', '8', 500, 40, { pad: 'no' }), op('C1', 'cpl', '1', 500, 100)]), T = tankTables(p.r.stats.calc, { t: I.t }), text = JSON.stringify(T) + told(p); ok(!/gen\.tank|\{[a-z]+\}|undefined|NaN/.test(text), l + ': every word is there ' + (text.match(/.{30}(gen\.tank|\{[a-z]+\}|undefined|NaN).{30}/) || [''])[0]); const st = T.find((x) => x.title === I.t('gen.tank.area.steps')); ok(st.rows.some((r) => r[0] === 'N1, N2'), l + ': those alike once');
  ok(st.rows.some((r) => r[4] === '623 × 7.1691' || r[4].startsWith('623 × ')), 'with the figures'); ok(okText(openRow(of(p, 'N1'), 'si', I.t), I.t) === I.t('gen.tank.openui.ok.yes'), l + ': the ones that comply say so');
}
console.log('the sizes by family, and the short table of the form');
{
  const { familyRows } = await app('tank-open-table.js'), { SIZES, sizeOf } = await app('tank/openings.js'), { areaBrief } = await app('tank/open-area-words.js');
  for (const kind of ['man', 'noz', 'cpl']) { const { keys, rows } = familyRows(kind, { t: 8 }); eq(rows.map((r) => r.size), SIZES[kind], kind + ': every size'); ok(rows.every((r) => r.cells.length === keys.length && !/NaN|undefined|null/.test(r.cells.join())), kind + ': every cell');
    for (const [i, size] of SIZES[kind].entries()) { const q = sizeOf({ kind, size, pad: 'auto', proj: null }, { code: 'api650-13', t: 8, CA: 0 }), at = (k) => rows[i].cells[keys.indexOf(k)]; eq([at('od'), at('hole'), at('low'), at('pd')].map((v) => (v === '-' ? null : Number(v))), [q.od, q.hole, q.low, q.pad?.d ?? null], `${kind} ${size}: what is made when it is put in`); } }
  const L = [{ tag: 'B1', area: { asked: true, ok: false, free: 100, worst: { id: 'liquid', ok: false, need: 1000, shell: 100, pad: 200, neck: 50, has: 350, lack: 650, parts: [] } } }, { tag: 'S1', area: { asked: false } }], b = areaBrief(L, 'si', I.t); eq(b.rows.map((r) => [r.tag, r.ok, r.cells.length]), [['B1', false, b.head.length]], 'only those that ask for reinforcement'); ok(b.title.includes('mm²') && b.rows[0].cells.includes('1000') && b.notes.length === 1, 'its unit is in the title');
}
{   // a pad of 3 mm that is not enough: what is proposed is never thinner than the 5 mm the table of pads begins with
  const { open: o0, ...B0 } = tankOfSample(), { chairs: c0, quake: q0, ...C0 } = B0, rec = cleanRec({ ...C0, dia: 22000, open: { list: [{ tag: 'M1', kind: 'man', size: '600', z: 900, at: 70, own: { pt: 3 } }] }, bottom: { ...C0.bottom, beyond: 120 } }), q = buildGen(rec, { profileOf: getProfile }).stats.open[0];
  eq(q.area.ok, false, '3 mm is not enough'); ok(q.better.length > 0 && q.better.every((b) => b.pt >= 4.99), 'pads of 5 mm or more: ' + JSON.stringify(q.better));
}
console.log(`tank-open-area: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
