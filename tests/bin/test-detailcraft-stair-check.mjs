#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-stair-check.mjs — the strength check of a stair (app/stair-check/*.js) against numbers worked out by hand, each written out beside its test: loads of ASCE 7-22, a stringer, treads,
 * a base plate, railing posts, vibration, the bend of a stringer, bracing by the treads, a splice; what is not covered is never a pass; larger sizes. DOM-free.
 *   node bin/test-detailcraft-stair-check.mjs
 */
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), APP = path.join(ROOT, 'public_html/assets/apps/detailcraft/dev'), load = (f) => import(pathToFileURL(path.join(APP, f)).href);
const { clean2, defaults2 } = await load('steelstair/stair-rec.js'), { build2 } = await load('steelstair/stair-make.js'), { checkDefaults, SEIS_DEFAULTS, WIND_DEFAULTS } = await load('steelstair/stair-check-rec.js'), { getProfile, CATALOG, isLegacyName } = await load('profiles.js'), { rodProfile } = await load('rod-section.js');
const { checkStair, FAMILIES } = await load('stair-check/check.js'), Lo = await load('stair-check/loads.js'), M = await load('stair-check/members.js'), W = await load('stair-check/walk.js'), Gd = await load('stair-check/guard.js'), X = await load('stair-check/section.js'), P = await load('stair-check/propose.js'), Sv = await load('stair-check/solve.js');
let pass = 0, fail = 0; const ok = (c, m, x = '') => { if (c) pass++; else { fail++; console.log('  FAIL ' + m + (x !== '' ? ' — ' + x : '')); } }, eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m, JSON.stringify(a) + ' not ' + JSON.stringify(b)), near = (a, b, share, m) => ok(Math.abs(a - b) <= Math.abs(b) * share, m, a + ' not ' + b);
const profileOf = (n) => getProfile(n, []) || rodProfile(n), rec = (o = {}) => { const d = defaults2(), r = clean2({ ...d, ...o, ...Object.fromEntries(['tread', 'land', 'hold'].map((k) => [k, { ...d[k], ...o[k] }])) }); if (!r.ok) throw Error(r.error); return r.stair; };
const check = (o = {}, set = {}, touch) => { const r = rec(o), G = build2(r, { profileOf }); touch?.(G); return { r, G, res: checkStair(r, G, { profileOf, set: { ...checkDefaults(), ...set } }) }; }, row = (res, fam, id, place) => res.rows.find((q) => q.family === fam && q.id === id && (!place || q.place === place));
const steel = { fy: 248.2, fu: 400 };

console.log('loads, ASCE 7-22');
{ // wind 40 m/s, exposure C, 10 m up: Kz = 2.41 (10/750)^(2/9.8) = 0.9985; q = 0.613 × 0.9985 × 1600 = 979 Pa; with a fifth of the face solid Cf = 1.8: p = 0.979 × 0.85 × 0.85 × 1.8 = 1.274 kPa
  const w = Lo.windOf({ v: 40, exp: 'C', kzt: 1 }, 10, 0.2); near(w.kz, 0.9985, 1e-3, 'Kz'); near(w.q, 0.9793, 1e-3, 'q'); near(w.p, 1.2736, 1e-3, 'p'); eq(Lo.windOf({ v: 10, exp: 'C', kzt: 1 }, 10, 0.2).p, 0.77, 'never under 0.77 kPa (16 psf)');
  // SDS 1, Ip 1.5, halfway up: Hf = 1 + 2.5 × 0.5 = 2.25; Fp/Wp = 0.4 × 1 × 1.5 × 2.25 / 1.3 × 1 / 1.5 = 0.692; on the ground 0.4 × 1.5 / 1.5 = 0.40, less than the least, 0.3 × 1.5 = 0.45
  const s = { ...SEIS_DEFAULTS, z: 5, h: 10 }; near(Lo.seismicOf(s).fp, 0.6923, 1e-3, 'Fp half way up'); near(Lo.seismicOf({ ...s, z: 0 }).fp, 0.45, 1e-9, 'Fp on the ground: the least'); near(Lo.seismicOf({ ...s, z: 10, car: 4 }).fp, 2.4, 1e-9, 'and the most, 1.6 × 1.5'); near(Lo.seismicOf(s).ev, 0.2, 1e-9, 'Ev = 0.2 SDS');
  eq(Lo.driftOf({ ...s, dp: 20, ie: 1.25 }), { dpi: 25, slot: 25, free: 37.5 }, 'drift 20 × 1.25; free end 1.5 times'); eq(Lo.driftOf({ ...s, dp: 4 }), { dpi: 4, slot: 13, free: 25 }, 'and never under 13 and 25 mm');
  eq(Lo.combosOf('LRFD', {}).map((c) => Lo.comboText(c.f)), ['1.4D', '1.2D + 1.6L', '1.2D + L + N', '0.9D + N'], 'LRFD'); eq(Lo.combosOf('ASD', {}).map((c) => Lo.comboText(c.f)), ['D', 'D + L', 'D + 0.7N', 'D + 0.75L + 0.525N', '0.6D + 0.7N'], 'ASD');
  const all = Lo.combosOf('LRFD', { wind: {}, seis: {} }).map((c) => Lo.comboText(c.f)); eq(all.slice(4), ['1.2D + L + W', '0.9D + W', '1.2D + L + Eh + Ev', '0.9D + Eh − Ev'], 'with wind and earthquake');
}

console.log('one flight, by hand');
const one = { shape: 'straight', storeys: [{ rise: 2800, risers: [16] }], width: 1200, going: 280, tread: { kind: 'folded', t: 6 } };
{ // 15 goings of 280: 4200 in plan; ends 4325 apart in plan, 2703 in height, 5100 along the slope (32°). Live: 4.79 × 1.2 × 4.2 = 24.1 kN
  const { res } = check(one); ok(res.ok, 'it is worked out'); near(res.frame.weight.L, 24140, 0.01, 'live load 24.1 kN');
  // Weight: treads 0.79 kPa × 5.04 m² = 3.99 kN; stringers 22.8 kg/m × 10.2 m = 2.28 kN; two railings 0.58 kN/m × 4.2 = 2.44 kN: 8.7 kN
  near(res.frame.weight.D, 8710, 0.02, 'weight 8.7 kN');
  // One stringer: M = W L / 8 = (1.2 × 4.33 + 1.6 × 12.04) × 4.325 / 8 = 13.2 kN·m; C10x15.3: Zx = 15.8 in³ → φMn = 0.9 × 248.2 × 259.6e3 = 58.0 kN·m
  const b = row(res, 'stringers', 'bend', 'strong'); near(b.required, 13.23e6, 0.04, 'moment of the stringer'); near(b.available, 58.0e6, 0.01, 'and its strength');
  // sag: 5 (W cos) L³ cos / 384 E I = 5 × 12042 × 0.848² × 5100³ / (384 × 199948 × 27.81e6) = 2.69 mm; limit 4325/360 = 12.0
  const s = row(res, 'stringers', 'sag', 'live'); near(s.required, 2.69, 0.04, 'sag'); near(s.available, 12.01, 0.005, 'its limit');
  near(row(res, 'stringers', 'shear', 'strong').available, 207500, 0.01, 'φVn = 0.9 × 0.6 × 248.2 × 254 × 6.1');
  const set = { ...checkDefaults(), method: 'ASD' }, a = checkStair(rec(one), build2(rec(one), { profileOf }), { profileOf, set }), ba = row(a, 'stringers', 'bend', 'strong'); near(ba.required, (4.33 + 12.04) * 4.325 / 8 * 1e6, 0.04, 'ASD: D + L'); near(ba.available, 248.2 * 259.6e3 / 1.67, 0.01, 'ASD: Mn / 1.67');
  // statics: all that goes down at the supports is what was put on it, in every combination of 1.4D (the first two)
  const up = [0, 1].map((i) => { const F = res.frame, idx = new Map(F.model.nodes.map((n, k) => [n.id, k])); return F.holds.reduce((t, h) => t + res.sol.res[i].reactions[6 * idx.get(h.node) + 2], 0); }); for (const v of up) near(v, 1.4 * res.frame.weight.D, 0.002, 'the supports take the whole weight');
}

console.log('treads');
{ // flat plate 6 × 320, 1120 from stringer to stringer. I = 320 × 6³ / 12 = 5760. Single load 1.33 kN: 1330 × 1120³ / (48 × 199948 × 5760) = 33.8 mm, spread 27.3; limit 1120 / 360 = 3.11
  const { res } = check(), s = row(res, 'treads', 'sag'), b = row(res, 'treads', 'bend'); near(s.required, 33.8, 0.003, 'sag of a flat tread'); near(s.available, 3.11, 0.002, 'its limit'); eq(s.status, 'fail', 'it fails');
  near(b.available, 0.9 * 248.2 * 320 * 36 / 4, 0.002, 'φMn = 0.9 Fy b t² / 4'); near(b.required, 1.6 * 1330 * 1120 / 4 + 1.2 * 0.3 * 1120 ** 2 / 8, 0.03, '1.6 P L / 4 and the weight'); eq(res.summary.status, 'fail', 'and so does the stair');
}

console.log('posts and their bases');
{ // base plate: φc 0.85 fc A1 = 0.65 × 0.85 × 21 × 210² = 511.7 kN; 4 anchors of 16 mm
  const { res } = check(); near(row(res, 'bases', 'bearing', 'concrete').available, 511700, 0.001, 'concrete under the plate'); eq(row(res, 'bases', 'anchor', 'concrete').status, 'not-checked', 'breakout is not worked out'); ok(res.confirm.includes('breakout'), 'and told to the engineer');
}

console.log('bend of a stringer, bracing by the treads, combined forces');
{ near(M.kinkForce(20e6, 243, 30), 42604, 1e-3, '2 × 20e6 / 243 × sin 15°'); eq(M.interact({ N: 30, Mx: 40, My: 10, Pc: 100, Mcx: 100, Mcy: 50 }).eq, 'H1-1a', 'over 0.2'); near(M.interact({ N: 30, Mx: 40, My: 10, Pc: 100, Mcx: 100, Mcy: 50 }).v, 0.3 + 8 / 9 * 0.6, 1e-9, '0.3 + 8/9 (0.4 + 0.2)'); near(M.interact({ N: 10, Mx: 40, My: 10, Pc: 100, Mcx: 100, Mcy: 50 }).v, 0.65, 1e-9, '0.05 + 0.6');
  // βT = 1.333 × 3.6 × 3076 / (8 × 199948 × 956528) × (5.48e6)² = 2.90e5; βsec = 3.3 E / ho × 1.5 ho tw³ / 12 = 1.868e7; a tread 14 × 320, 1327 apart: 6 E I / s = 6.62e7 N·mm
  const S = X.sectionFor(profileOf('C10x15.3'), steel), q = M.ladder({ S, Mr: 5.48e6, L: 3076, n: 8, width: 1327, tread: { d: 320, t: 14 }, method: 'LRFD', step: 340 }), v = Object.fromEntries(q.inputs.map(([k, x]) => [k, x])); near(v['\\beta_T'], 2.898e5, 0.01, 'βT'); near(v['\\beta_{sec}'], 1.868e7, 0.01, 'βsec'); near(q.has, 6.615e7, 0.01, 'what a tread gives'); eq(q.ok, true, 'enough');
  eq(M.ladder({ S, Mr: 5.48e6, L: 3076, n: 8, width: 1327, tread: { d: 320, t: 1 }, method: 'LRFD', step: 340 }).ok, false, 'a thin sheet does not hold');
}

console.log('vibration');
{ // f = π/2 √(g E I / (W L³)) = 1.5708 √(9806.65 × 199948 × 50e6 / (50000 × 6000³)) = 4.733 Hz
  const f = W.frequency({ I: 50e6, W: 50000, L: 6000 }); near(f, 4.733, 1e-3, 'frequency');
  // a/g = 0.62 e^(−0.29 × 4.733) × 0.7 × 747.3 × 0.85² / (0.01 × 50000) × (1 − e⁻¹) = 0.0751
  near(W.accel({ f, W: 50000, cos: 0.85, beta: 0.01, way: 'normal' }).a, 0.0751, 2e-3, 'acceleration'); const { res } = check(); eq(row(res, 'walk', 'walk', 'plumb').status, 'ok', 'the usual stair is over 5 Hz'); ok(!row(res, 'walk', 'walk', 'rapid') && res.assume.includes('walk-normal'), 'running is told as not looked at'); ok(row(check({}, { rapid: true }).res, 'walk', 'walk', 'rapid'), 'and looked at when asked');
}

console.log('railings');
{ near(Gd.railMoment({ P: 890, w: 0.73, L: 1200 }), 267000, 1e-9, '890 × 1200 / 4'); near(Gd.railMoment({ P: 890, w: 0.73, L: 4000 }), 1460000, 1e-9, '0.73 × 4000² / 8'); near(Gd.postForce({ P: 890, w: 0.73, trib: 1500 }), 1095, 1e-9, '0.73 × 1500'); near(Gd.webWidth({ N: 48.26, k: 22.15, tf: 11.07, bf: 66.04 }), 461.5, 1e-3, '48.3 + 5 (22.15 − 5.54 + 66.04)');
  // a line of two posts Pipe1-1/2STD (Z = 6905, I = 121343), 1070 high, on the top flange of the C10x15.3, weld 5 mm: M = 1.6 × 890 × 1070 = 1.524e6
  const line = (G) => { const key = G.flights[0].main, part = (k, profileName, length) => ({ key: k, group: 'rail-1', profileName, material: 'A53 Gr B', length, start: [0, 0, 0], end: [length, 0, 0] }); G.parts.push(part('rpost1', 'Pipe1-1/2STD', 1070), part('rpost2', 'Pipe1-1/2STD', 1070), part('rtop1', 'Pipe1-1/2STD', 1200)); for (const k of ['rpost1', 'rpost2']) G.welds.push({ between: [key, k], size: 5, length: 150, where: 'rail post to stair' }); G.railing = { runs: [{ posts: [0, 1200], postKeys: ['rpost1', 'rpost2'], groups: [0], bays: [] }], groups: [{ group: 'rail-1', main: 'rtop1' }], hands: [] }; };
  const { res } = check({ rail: undefined }, {}, line), at = (id, place) => row(res, 'guards', id, place); near(at('bend', 'post').required, 1.524e6, 1e-3, 'moment of the post'); near(at('bend', 'post').available, 0.9 * 241.3 * 6905, 3e-3, 'φMp = 0.9 × 241.3 × 6905');
  near(at('sag', 'post').required, 890 * 1070 ** 3 / (3 * 199948 * 121343), 2e-3, 'P h³ / 3EI = 15.0 mm'); near(at('sag', 'post').available, 17.83, 1e-3, 'h / 60'); near(at('weld', 'postFoot').required, 1.524e6 / (Math.PI * 24.13 ** 2 * 5 * 0.7071), 0.05, 'weld: M / (π r² t) = 236 MPa'); eq(at('weld', 'postFoot').status, 'fail', 'over the 217 MPa it has');
  near(at('bend', 'web').available, 0.9 * 248.2 * 461.5 * 6.096 ** 2 / 4, 0.005, 'web of the channel: 0.9 Fy b tw² / 4 = 0.96 kN·m'); eq(at('bend', 'web').status, 'fail', 'not enough'); ok(res.confirm.includes('post-stiff'), 'the stiffener is told'); eq(at('twist', 'postHost').status, 'not-checked', 'the twist of the stringer is told as not checked'); eq(row(check().res, 'guards', 'guard').status, 'not-checked', 'no railing: said');
}

console.log('sections');
{ const S = X.sectionFor(profileOf('C10x15.3'), steel); near(X.bend(S, 'x', { Lb: 0 }).Rn, 248.2 * 259.6e3, 0.005, 'Mp'); ok(X.bend(S, 'x', { Lb: 6000 }).Rn < 0.5 * 248.2 * 259.6e3, 'a long unheld channel has less than half'); near(X.tense(X.sectionFor(profileOf('L3x3x1/4'), steel)).Rn, 248.2 * 929, 0.02, 'Fy Ag');
  near(X.thread(X.sectionFor(rodProfile('ROD 20'), { fy: 248, fu: 400 })).Rn, 0.75 * 400 * Math.PI * 100, 1e-3, 'a threaded rod: 0.75 Fu Ab'); }

console.log('every shape: said, never a false pass');
{
  const cases = [{}, { shape: 'quarter' }, { shape: 'straight', storeys: [{ rise: 4000, flights: 2 }] }, { bend: 'run' }, { sides: 1, stringer: 'HSS12x6x3/8', tread: { kind: 'plate', t: 10 } }, { sides: 1, stringer: 'W12x26', tread: { kind: 'plate', t: 10 } }, { stringer: 'PL12x300' }, { hold: { kind: 'hangers' } }, { hold: { kind: 'brackets' } }, { hold: { kind: 'posts', brace: 'all' } }, { tread: { kind: 'grating' } }, { tread: { kind: 'pan' } }, { storeys: [{ rise: 3000 }, { rise: 3000 }], floors: true }];
  for (const o of cases) for (const method of ['LRFD', 'ASD']) { const { res } = check(o, { method, wind: { ...WIND_DEFAULTS }, seis: { ...SEIS_DEFAULTS, dp: 20 } }), n = JSON.stringify(o) + ' ' + method; if (!ok(res.ok, n + ' is worked out', JSON.stringify(res.why)) && !res.ok) continue;
    ok(res.rows.every((r) => r.status === 'not-checked' ? r.why && r.ratio === null : Number.isFinite(r.ratio) && r.ratio >= 0), n + ': every row has a number or a reason', JSON.stringify(res.rows.find((r) => r.status !== 'not-checked' && !Number.isFinite(r.ratio)))); ok(!res.rows.some((r) => r.why === 'number'), n + ': no number is missing', JSON.stringify(res.rows.filter((r) => r.why === 'number').map((r) => [r.family, r.id, r.place]))); ok(res.summary.status !== 'ok' && res.summary.open > 0, n + ': what is open keeps it from passing'); ok(res.families.every((f) => FAMILIES.includes(f.key)), n + ': known groups'); }
  const pan = check({ tread: { kind: 'pan' } }).res; ok(pan.rows.some((r) => r.family === 'treads' && r.why === 'fill') && pan.confirm.includes('fill'), 'a filled pan is told'); ok(check({ tread: { kind: 'grating' } }).res.rows.some((r) => r.why === 'maker'), 'grating: its maker'); eq(check({ hold: { kind: 'none' } }).res.why?.code, 'loose', 'a landing held by nothing has no numbers');
  const left = row(check({ hand: 1 }).res, 'stringers', 'bend', 'strong').ratio, right = row(check({ hand: -1 }).res, 'stringers', 'bend', 'strong').ratio; near(left, right, 1e-3, 'both hands alike');
  ok(check({}, { q: 9.58 }).res.rows.find((r) => r.family === 'stringers' && r.id === 'bend').required > 1.5 * check().res.rows.find((r) => r.family === 'stringers' && r.id === 'bend').required, 'twice the live load is felt');
  const no = check({}, { seis: { ...SEIS_DEFAULTS } }).res; ok(no.rows.some((r) => r.why === 'no-drift') && no.confirm.includes('seis'), 'without a drift it is told');
}

console.log('larger sizes');
{
  const names = (w) => { const f = CATALOG.get(w.toUpperCase())?.family; return [...CATALOG.values()].filter((p) => p.family === f && !isLegacyName(p.name)).map((p) => p.name); }, build = (r) => build2(r, { profileOf }), go = (o) => { const r = { ...rec(o), check: checkDefaults() }, was = JSON.stringify(r); return P.propose(r, { profileOf, build, names }).then((q) => { eq(JSON.stringify(r), was, 'the stair given is not touched'); return q; }); };
  const a = await go({}); eq(a.changes.map((c) => c.path), ['tread.t'], 'only the treads'); ok(a.changes[0].to > a.changes[0].from && a.left.length === 0 && a.res.summary.fails === 0 || a.left.length === 0, 'nothing is left over 1'); ok(33.8 * (6 / a.changes[0].to) ** 3 <= 3.11 * 1.001, 'the plate is thick enough by hand'); ok(33.8 * (6 / (a.changes[0].to - 2)) ** 3 > 3.11, 'and not thicker than needed'); eq(a.rec.stringer, 'C10x15.3', 'what is enough stays'); ok(a.kg[1] > a.kg[0], 'the weight is told');
  const w = await go({ ...one, stringer: 'C6x8.2', storeys: [{ rise: 3600, risers: [20] }], width: 1500 }); ok(w.changes.some((c) => c.path === 'stringer') && profileOf(w.rec.stringer).depth >= profileOf('C6x8.2').depth, 'a weak stringer grows', JSON.stringify(w.changes)); ok(clean2(w.rec).ok, 'and the stair is one that can be stored');
  const L = (path, was, need) => P.larger(path, was, { sag: 1, str: 1, ...need }, { profileOf, names, material: 'A36' }); eq([L('tread.t', 6, { sag: 8 }), L('tread.bolt', 12, { str: 1.5 }), L('hold.hanger', 'ROD 16', { str: 1.5 }), L('rail.bar', 'PL12x12', { sag: 1.3 })], [12, 16, 'ROD 20', 'PL14x14'], 'plates, bolts, rods, square bars'); eq(L('tread.t', 40, {}), null, 'no larger one: null');
}

console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
