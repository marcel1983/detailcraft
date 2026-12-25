#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-footing-laps.mjs — the mats of a footing lapped by the stock length (app/foot-more.js lapPlan): every piece inside the cover and no longer than
 * the stock, every lap whole, whatever the bar, the stock and the footing; what is said when it cannot be done; the bars that are not a mat's; the ties of a pedestal
 * that would stand in each other; the staggered laps of a concrete element. Invented examples only.
 *   Run: node bin/test-detailcraft-footing-laps.mjs
 */
import { connKit } from '../lib/conn-kit.mjs';
const K = await connKit('footing laps'), { L, ok, same, near, load } = K;
const R = await load('rebar.js'), F = await load('foot-rec.js'), Mo = await load('foot-more.js'), Sh = await load('foot-sheet.js'), Mk = await load('marks.js'), Laps = await load('rc/laps.js'), El = await load('rc/elements.js'), { t } = await load('i18n.js'), { paperOf } = await load('paper.js'), Pdf = await load('pdf.js');
const foot = (o = {}) => { const r = R.cleanFooting({ ...R.FOOTING_DEFAULTS, concrete: '28 MPa', ...o, mat: { ...R.FOOTING_DEFAULTS.mat, ...(o.mat || {}) }, starters: { ...R.FOOTING_DEFAULTS.starters, on: false, ...(o.starters || {}) } }); if (!r.ok) throw new Error(r.error); return { id: 'f1', ...r.footing }; };
const texts = (f) => R.footingProblems(f).map((p) => p.text).join(' | '), PED = (o = {}) => ({ ...structuredClone(F.PED_DEFAULTS), ...o });

/** What is wrong with the mats' bars as they are placed: the first fault, or ''. */
function faults(f) {
  const c = f.mat.cover, bars = R.footingBars(f), at = (k) => (/x$/.test(k) ? 0 : 1);
  for (const m of Mo.matsOf(f)) {
    const p = Mo.lapPlan(f, m), way = at(m.key), half = (way ? f.B : f.L) / 2 - c, runs = [];
    for (const g of bars.filter((q) => q.key === m.key)) {
      if (p.at && g.length > f.lap.stock + 0.01) return `${m.key}: a piece of ${g.length}`;
      for (const s of g.sets) { const l = R.barPolyline(g, s, 4).map((v) => v[way]), ends = [s.origin[way], s.origin[way] + s.sDir[way] * g.dims.A].sort((a, b) => a - b); if (Math.max(...l) > half + 0.1 || Math.min(...l) < -half - 0.1) return `${m.key}: past the cover by ${Math.max(Math.max(...l) - half, -half - Math.min(...l)).toFixed(0)}`; runs.push({ y: s.origin[1 - way], ends }); }
    }
    if (!p.at) { if (runs.length !== m.n) return m.key + ': not whole'; continue; }
    if (runs.length !== p.at[0].length * m.n + m.n) return m.key + ': pieces missing';
    if (p.at[0].length > 1 && p.at[0][1] - p.at[0][0] < p.len) return m.key + ': three bars at one place';
    const edge = m.leg > 0 ? m.b.bendD / 2 + m.b.db : 0, [a, b] = p.at;
    for (const l of p.at) if (l[0] - p.len / 2 < edge - 0.5 || l[l.length - 1] + p.len / 2 > m.A - edge + 0.5) return m.key + ': a lap on a bend';
    if (p.apart && (b[0] - a[0] < 1.3 * p.len - 0.5 || (a[1] && a[1] - b[0] < p.len - 0.5))) return m.key + ': laps beside each other';
    for (const i of [0, 1]) { const ps = Mo.cutRun(f, m, p, i); if (ps[0].s !== 0 || Math.abs(ps[ps.length - 1].e - m.A) > 0.01 || ps.some((q, k) => k && Math.abs(ps[k - 1].e - q.s - p.len) > 0.01)) return m.key + ': a lap of another length'; }
  }
  return '';
}
{ // the cases that came out through the concrete
  const top = (bar, L, concrete, stock = 6000) => foot({ L, B: 2000, H: 1000, concrete, mat: { barX: bar }, upper: { barX: bar, sX: 250, barY: '#5', sY: 250 }, lap: { stock, len: 0 } });
  for (const [bar, L, conc, stock] of [['#8', 6500, '3000 psi'], ['#8', 6500, '21 MPa'], ['#9', 6500, '28 MPa'], ['#10', 8000, '28 MPa'], ['#11', 12000, '28 MPa'], ['#11', 6000, '21 MPa'], ['#7', 4500, '28 MPa', 3000]]) { const f = top(bar, L, conc, stock); same(faults(f), '', `${bar}, ${L} long, ${conc}, stock ${stock || 6000}`); }
  // #8 top in 21 MPa: 420 · 1.3 / (1.7 √21) · 25.4 = 1780, class B 2314 → 2325. One lap in 6350 leaves no room for another 3025 further along: all at one place, in the middle, and told
  const f = top('#8', 6500, '21 MPa'), m = Mo.matsOf(f)[2], p = Mo.lapPlan(f, m); same([p.len, p.apart, p.at], [2325, false, [[3175], [3175]]], 'the lap in the middle of each bar'); ok(/#8: the bars are too short to set the laps .* at one place/.test(texts(f)), 'and told: ' + texts(f));
  const no = foot({ L: 12000, H: 1000, concrete: '21 MPa', mat: { barX: '#11' }, lap: { stock: 3000, len: 0 } }); same([faults(no), Mo.lapPlan(no, Mo.matsOf(no)[0]).at], ['', null], 'a lap nearly as long as the stock is not made'); ok(/#11 bars cannot be cut from a stock length of 3000 mm/.test(texts(no)), 'and said: ' + texts(no));
}
{ // every bar, stock, strength and many lengths; and at random with all else
  let n = 0, lapped = 0, beside = 0, bad = []; const look = (f) => { n++; const w = faults(f), P = Mo.matsOf(f).map((m) => Mo.lapPlan(f, m)); if (P.some((p) => p.at)) lapped++; if (P.some((p) => p.at && !p.apart)) beside++; if (w) bad.push(w + ' ' + JSON.stringify([f.L, f.B, f.concrete, f.mat, f.lap])); const say = texts(f); for (const p of P) if (p.over && !p.at && !/cannot be cut|too large for a lap|cannot be worked out/.test(say)) bad.push('not said ' + say); };
  for (const bar of ['#4', '#6', '#8', '#9', '#11', 'H12', 'H20', 'H32', 'H40']) for (const stock of [3000, 6000, 9000, 12000]) for (const concrete of ['21 MPa', '35 MPa']) for (const hooks of [true, false]) for (let L = 2900; L < 30000; L = L * 1.07 + 31) look(foot({ L, B: 2000, H: 1200, concrete, mat: { barX: bar, hooks }, lap: { stock, len: 0 } }));
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, one = (l) => l[Math.floor(rnd() * l.length)], bars = [...R.BARS.keys()].slice(1);
  for (let i = 0; i < 400; i++) { let f; try { f = foot({ L: 1500 + rnd() * 20000, B: 1500 + rnd() * 12000, H: 500 + rnd() * 1200, rotation: 0, concrete: one(['3000 psi', '28 MPa', 'C30/37']), band: rnd() < 0.3, mat: { barX: one(bars), barY: one(bars), sX: 150 + rnd() * 200, sY: 150 + rnd() * 200, hooks: rnd() < 0.7 }, ...(rnd() < 0.6 ? { upper: { barX: one(bars), sX: 200, barY: one(bars), sY: 260 } } : {}), lap: { stock: one([3000, 6000, 9000, 12000]), len: one([0, 0, 0, 700]) } }); } catch { continue; } look(f); }
  same(bad.slice(0, 3), [], `${n} footings, ${lapped} with laps, ${beside} with all of them at one place`); ok(lapped > 1000 && beside > 50 && beside < lapped / 2, 'both ways were tried', [lapped, beside]);
}
{ // H bars: the lap counts on how many are lapped at one place: EN 1992-1-1 Table 8.3, α6 = √(ρ1 / 25)
  const f = (L) => foot({ L, H: 800, mat: { barX: 'H20', sX: 200 }, lap: { stock: 6000, len: 0 } }), q = (L) => { const x = f(L); return Mo.lapPlan(x, Mo.matsOf(x)[0]); }, far = q(9000), n = Mo.matsOf(f(9000))[0].n; ok(far.apart, 'set apart'); const tight = foot({ L: 9000, H: 800, concrete: 'C20/25', mat: { barX: 'H32', sX: 200 }, upper: { barX: 'H32', sX: 200, barY: 'H20', sY: 200 }, lap: { stock: 6000, len: 0 } }), p = Mo.lapPlan(tight, Mo.matsOf(tight)[2]); ok(p.at && !p.apart, 'no room to'); near(p.req, Mo.lapOf(tight, 'H32', { clear: Mo.matsOf(tight)[2].clear, top: true, pct: 100 }).req, 0.01, 'all lapped at one place: the longer lap');
  near(far.req, Mo.lapOf(f(9000), 'H20', { clear: Mo.matsOf(f(9000))[0].clear, pct: 100 * Math.ceil(n / 2) / n }).req, 0.01, 'of an odd number one more than half');
}
{ // what the sheet and the notes say
  const { m } = K.model((tx) => { tx.addFooting({ x: 0, y: 0, top: 0, L: 6500, B: 2000, H: 1000, concrete: '3000 psi', starters: { on: false }, mat: { barX: '#5' }, upper: { barX: '#8', sX: 250, barY: '#5', sY: 250 }, lap: { stock: 6000, len: 0 } }); }), b = L.build(m.state), marks = Mk.markParts(b); marks.footingMark = Mk.markFootings(m.state.footings);
  for (const [lang, apart, beside] of [['en', /bottom mat #5 \d+ mm;.*different places/, /top mat #8 2350 mm;.*at one place/], ['es-MX', /parrilla inferior #5 \d+ mm;.*van alternados/, /parrilla superior #8 2350 mm;.*en un mismo lugar/]]) {
    K.lang(lang); const o = { paper: paperOf('A3'), textWidth: Pdf.textWidth, w: (k, v) => t(k, v), model: 'M', ref: 'r', date: 'd', bar: (n) => R.BARS.get(n), barLabel: (x) => x, shapeCode: (x) => x, scheduleDims: (s, d) => R.scheduleDims(s, d) }, [k] = Sh.footingKinds({ state: m.state, built: b, marks, schedule: R.bendingSchedule(m.state.footings) }), say = Sh.footingSheet(k, o).items.filter((i) => i.k === 'text').map((i) => i.s).join(' ');
    ok(apart.test(say) && beside.test(say), lang + ': each mat as it is: ' + say.slice(-700)); ok(!/varilla sí/.test(say), 'no words that can be read the other way round');
  }
  K.lang('en');
}
{ // with the laps on, the bars that have none of their own and are longer than the stock are told
  const said = (o) => { const { m } = K.model((tx) => tx.addFooting({ x: 0, y: 0, top: 0, L: 4000, B: 4000, H: 800, concrete: '28 MPa', starters: { on: false }, lap: { stock: 6000, len: 0 }, ...o })); return L.build(m.state).problems.map((p) => p.text).join(' | '); }, long = { bar: '#8', nw: 5, nd: 5, join: 'lap', lap: 0 };
  ok(/no lap of its own \(Pedestal ties\) is 65\d\d mm, more than the stock length of 6000/i.test(said({ peds: [PED({ w: 1700, d: 1700, h: 900 })] })), 'the ties of a wide pedestal', said({ peds: [PED({ w: 1700, d: 1700, h: 900 })] })); ok(/no lap of its own \(.*\) is 6950 mm/.test(said({ peds: [PED({ w: 900, d: 900, h: 7000, long })] })), 'the bars over the starters');
  ok(/no lap of its own/.test(said({ starters: { on: true, projection: 5000 }, H: 2000 })), 'starters'); ok(!/no lap of its own/.test(said({ peds: [PED({ w: 900, d: 900 })] })), 'none that fits'); const one = said({ peds: [PED({ w: 900, d: 900, h: 7000, long: { ...long, join: 'one' } })] }); ok(/Pedestal 1: its bars are 7\d\d\d mm long/.test(one) && !/no lap of its own/.test(one), 'one word for bars in one piece', one);
}
{ // the ties of a pedestal: 6 of #5 within 125 mm of the top are 8.65 mm apart
  const ped = (ties, o = {}) => texts(foot({ L: 2400, B: 2400, peds: [PED({ long: { bar: '#7', nw: 3, nd: 3, join: 'one', lap: 0 }, ...o, ties: { ...F.PED_DEFAULTS.ties, ...ties } })] }));
  ok(/stand in each other\. Two rounds are 8\.6 mm apart.* need 47\.6 mm/.test(ped({ bar: '#5', top: 6 })), 'in each other: ' + ped({ bar: '#5', top: 6 })); ok(/stand in each other/.test(ped({ bar: '#5', top: 3 })), 'the crossties of one in the next'); ok(!/stand in each other|clear between two/.test(ped({})), 'as they begin: ' + ped({})); ok(/only 1\d mm clear between two/.test(ped({ top: 3, cross: false })), 'too close: ' + ped({ top: 3, cross: false }));
  ok(/stand in each other/.test(ped({ top: 1 }, { h: 135 })), 'the first over the footing and the one at the top of a low pedestal: ' + ped({ top: 1 }, { h: 135 }));
  ok(/stand in each other/.test(ped({ bar: 'H16', top: 6 }, { long: { bar: 'H25', nw: 3, nd: 3, join: 'one', lap: 0 } })), 'H bars too');
}
{ // the panel
  const Ui = await load('foot-more-ui.js'), el = (tag, attrs, ...kids) => ({ tag, attrs, kids: kids.flat(9), addEventListener() {} }), ui = { el, field: (l, n) => el('label', {}, l, n), numIn: () => el('input', {}), selectIn: () => el('select', {}), check: () => el('input', {}), print() {}, barGroups: () => [], label: (x) => x, state: () => ({ members: [], connections: [] }), fy: () => 420, stock: () => 6000, sheet() {} }, all = (n) => (typeof n === 'string' ? n : (n?.kids || []).map(all).join(' ')), say = (f) => Ui.mountFootMore(ui).form(f, () => {}).map(all).join(' ');
  const none = say(foot({ L: 6500, concrete: "f'c 280 kg/cm2", lap: { stock: 12000, len: 0 } })); ok(/No bar of the mats is longer than the stock/.test(none) && !/#5 0\b/.test(none), 'no lap of 0: ' + none.slice(-400)); ok(/does not say the strength/.test(say(foot({ L: 14000, concrete: "f'c 280 kg/cm2", lap: { stock: 6000, len: 0 } }))), 'why there is none');
  const both = say(foot({ L: 6500, H: 1000, concrete: '3000 psi', mat: { barX: '#8' }, upper: { barX: '#8', sX: 250, barY: '#5', sY: 250 }, lap: { stock: 6000, len: 0 } })); ok(/bottom mat #8 1800 /.test(both) && /top mat #8 2350 /.test(both), 'each mat with its own', both.slice(-600));
}
{ // the same places in concrete elements: a staggered lap past the end of the bars is told; at equal steps and where there is room nothing changes
  const plan = Laps.cleanLapPlan({ mode: 'stagger' }), run = (o, i = 0) => Laps.planRun({ x0: 0, x1: 6350, stock: 6000, lapL: 2325, h0: 330, h1: 330, plan, index: i, n: 8, pieces: El.pieces, ...o });
  for (const i of [0, 1]) { const r = run({}, i), out = r.issues.find((q) => q.code === 'lap-past'); ok(out && out.len > 100 && r.pieces.some((p) => p.s < -100 || p.e > 6450), 'told, as it is drawn', r); } same(run({ x1: 14000, lapL: 800, h0: 0, h1: 0 }).issues, [], 'room: nothing'); same(run({ plan: Laps.cleanLapPlan(null) }).issues.filter((q) => q.code === 'lap-past'), [], 'equal steps: nothing');
  ok(/reaches 171 mm past the end/.test(t('rc.chk.lap-past', { role: 'Bottom', at: 992, len: 171 })), 'in words');
}
K.done();
