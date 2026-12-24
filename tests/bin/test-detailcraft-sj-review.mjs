#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0
 * test-detailcraft-sj-review.mjs — what the review of the shear joints and splices found: a button for every command of the Connect menu, web welds as long as the plate lies on the web, bent plates and
 * plates through tubes on the assembly drawings, one plate for two depths, advice that can be built, tees on two sides, small groove welds, the EN check of a joint that is not there, a label.
 * Run: node bin/test-detailcraft-sj-review.mjs. Exit 0 = pass.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const APP = process.env.DETAILCRAFT_APP || path.join(ROOT, 'public_html/assets/apps/detailcraft/dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href), read = (f) => fs.readFileSync(path.join(APP, f), 'utf8');
(await load('i18n.js')).init({ strings: JSON.parse(read('lang/en.json')) });
const { joints } = await import('../lib/sj-check.mjs');
const X = await joints(load), { ok, near, same, post, girder, pieces, said, bad, sheets, labels, G, H, K, M, B } = X;
const Sh = await load('conn-shear.js'), J = await load('joint-check.js'), C = await load('connections.js'), { mul, add, sub, dot } = G;
const problems = (x) => x.build().problems.map((p) => p.text), items = (x, id, o) => sheets(x.m, o).find((s) => s.id === id).items, words = (l) => l.filter((i) => i.k === 'text').map((i) => String(i.s));
const has = (l, ...figs) => figs.every((f) => words(l).includes(String(f)));

// ---- every command of the Connect menu has a button to press ----
{
  const ui = read('ui.inc'), cmds = [...read('input-detailcraft.js').matchAll(/M\('data-connect-menu', '([\w-]+)'\)/g)].map((q) => q[1]), offered = new Set(K.offeredKinds().map((k) => k.type)), menu = ui.slice(ui.indexOf("'connect' => ["), ui.indexOf("'output' => ["));
  { const order = K.connectOrder(), page = [...menu.matchAll(/^ +\['([\w-]+)', Lang/gm)].map((q) => q[1]), last = ['similar', 'boltlengths', 'ownlist', 'ownsave', 'ownapart'], own = [...order.filter((k) => page.includes(k)), ...last]; same(page, own, 'the page lists its connection commands in the one order'); same([...new Set(order)].length, order.length, 'each once'); ok([...offered].every((k) => order.includes(k)) && cmds.every((k) => last.includes(k) || order.includes(k)), 'none left out', order.join()); }
  ok(cmds.length > 8, 'the menu\'s commands'); same(cmds.filter((k) => !menu.includes(`['${k}',`) && !offered.has(k)), [], 'each has its button');
}

// ---- a weld on the web is as long as the plate lies on it ----
/** How much of the piece's edge at height z lies on the beam's web, measured along the web's face in steps. from, to: out of the member's end along the beam. */
function onWeb(b, beam, sg, pt, dir, from, to) {
  const P = b.byId.get(beam), d = 0.25; let n = 0;
  for (let s = from + d / 2; s < to; s += d) if (H.gapTo(P, add(pt(s), mul(P.frame.u, sg * (P.profile.tw / 2 - 0.01)))) < 1e-6) n++;
  return n * d;
}
for (const deg of [-45, -30, -12, 5, 20, 30, 45]) for (const bentCut of [0, 1]) for (const start of [true, false]) for (const [dz, p] of [[150, {}], [0, { rows: 2 }]]) {
  const x = girder('W24x76', 'W12x26', dz, 'clipangle', { webWeld: 1, caSkew: 1, bentCut, gWeb: Math.abs(deg) > 20 ? 110 : 75, ...p }, { deg, start }), b = x.build(), name = 'bent plates ' + [deg, bentCut, start, dz].join(' '), web = b.welds.filter((w) => w.between[0] === x.beams[0]);
  same(web.length, 2, name + ': two welds to the web'); ok(!b.problems.some((q) => q.hard), name + ': made', problems(x).join());
  for (const w of web) {
    const q = b.byId.get(w.between[1]), { at, angle, r } = q.bends.list ? q.bends.list[0] : q.bends[0], T = q.profile.t, zone = (r + T / 2) * Math.abs(angle) * Math.PI / 180, flat = at - zone / 2, F = q.frame, B0 = b.byId.get(x.beams[0]), sg = Math.sign(dot(sub(F.o, B0.frame.o), B0.frame.u)), L = q.profile.width || q.profile.b;
    const edge = (z) => onWeb(b, x.beams[0], sg, (s) => { const c = add(F.o, mul(F.x, s)), l = G.toLocal(B0.frame, c, B0.voff); return add(G.toWorld(B0.frame, l.x, 0, l.v, B0.voff), [0, 0, z]); }, null, 0, flat);
    near(w.length, L + edge(L / 2 - 1) + edge(1 - L / 2), 2, name + ': the weld to ' + w.between[1]);
  }
}
{ const x = girder('W24x76', 'W12x26', 150, 'clipangle', { webWeld: 1, caSkew: 1, gWeb: 40 }, { deg: 45 }), b = x.build(); ok(problems(x).some((s) => /reaches too little of the beam's web/.test(s)), 'a plate that ends before the beam begins is said', problems(x).join()); ok(b.welds.filter((w) => w.between[0] === x.beams[0]).every((w) => w.length > 200), 'and is not welded to the air');
  const need = Number(problems(x).map((s) => /at least ([\d.]+) mm/.exec(s)?.[1]).filter(Boolean).pop()); x.m.change('n', (tx) => tx.updateConnection(x.c[0], { gWeb: need })); ok(!problems(x).some((s) => /too little of the beam/.test(s)) && x.build().welds.filter((w) => w.between[0] === x.beams[0]).length === 2, 'with the figure it asks for both are welded', need + ': ' + problems(x).join()); }
for (const [type, more, deep] of [['clipangle', { angle: 'L5x3-1/2x3/8', sides: 1 }, 127], ['tee', { tee: 'WT6x20' }, null]]) for (const rise of [0, 400, -400, 1500, -1500]) for (const plumb of [0, 1]) for (const start of [true, false]) {
  const x = post('W14x90', [[0, rise, { webWeld: 1, ...more }]], { type, start }); if (plumb) x.m.change('cut', (tx) => tx.addCut(x.beams[0], { kind: 'plumb', end: start ? 'start' : 'end' }));
  const b = x.build(), name = [type, 'on a slope', rise, plumb ? 'cut plumb' : '', start].join(' '), w = b.welds.find((q) => q.between[0] === x.beams[0]), q = b.byId.get(w.between[1]), B0 = b.byId.get(x.beams[0]), face = b.byId.get(x.col).profile.d / 2, D = deep || q.profile.d, z = [q.start[2], q.end[2]], sg = Math.sign(dot(sub(q.start, B0.frame.o), B0.frame.u));
  const edge = (h) => onWeb(b, x.beams[0], sg, (s) => { const c = [face + s, 0, h], l = G.toLocal(B0.frame, c, B0.voff); return G.toWorld(B0.frame, l.x, 0, l.v, B0.voff); }, null, 0, D);
  near(w.length, Math.abs(z[1] - z[0]) + edge(Math.max(...z) - 0.5) + edge(Math.min(...z) + 0.5), 2, name);
}

// ---- the assembly drawings: a plate through a tube, a plate round a round tube, bent plates ----
for (const o of [{}, { layout: 'stacked' }, { sections: true }]) for (const [deg, flip] of [[0, 0], [90, 1], [180, 0], [270, 1]]) {
  const x = post('HSS8X8X3/8', [[deg, 0, { tubeWay: 2, flip }]]), l = items(x, 'assembly:C1', o), name = 'through-plate ' + deg + JSON.stringify(o); ok(has(l, 20, 115, 203), name + ': how far it stands out of either wall', words(l).join());
  same(labels({ items: l }), [], name + ': no label on another');
}
for (const [deg, a] of [[35, 35], [150, null], [200, null], [-60, null]]) { const x = post('HSS8.625X0.322', [[deg]]), l = items(x, 'assembly:C1'), t = words(l); ok(t.some((s) => /^\d+(\.\d)?°$/.test(s)) && t.some((s) => /° round from the top of the front view/.test(s)), 'round tube ' + deg + ': the plate has its angle', t.join()); if (a) ok(t.includes(a + '°'), 'round tube: the angle is right', t.filter((s) => /°/.test(s)).join()); }
{ const x = post('HSS8.625X0.322', [[0]]), y = post('W12x65', [[0]]); ok(!words(items(y, 'assembly:C1')).some((s) => /°/.test(s)), 'a plate square to an I column has none'); ok(sheets(x.m).length > 3, 'one on the axis is drawn'); }
for (const deg of [25, -25]) {
  const x = girder('W24x76', 'W12x26', 0, 'clipangle', { rows: 2 }, { deg }), b = x.build(), l = items(x, 'assembly:B1'), P = b.byId.get(x.beams[0]), tips = [];
  for (const q of b.parts.filter((p) => p.conn)) for (const leg of X.Drw.bentLegs?.(q) || []) for (const c of leg) tips.push(G.toLocal(P.frame, c, P.voff).x);
  const flat = b.parts.filter((p) => p.conn).flatMap((q) => [q.start, q.end]).map((c) => G.toLocal(P.frame, c, P.voff).x), over = (a) => Math.round(Math.max(P.length, ...a) - Math.min(0, ...a));
  ok(tips.length && has(l, over(tips)), 'bent plates ' + deg + ': the length over all is of the bent shape', over(tips) + ' in ' + words(l).join());
  ok(!has(l, over(flat)), 'bent plates ' + deg + ': not of the flat one', over(flat)); ok(words(l).some((s) => /drawn here as it stands/.test(s)), 'and a note says so'); ok(!words(l).some((s) => /drawn flat/.test(s)), 'no note that it is flat');
}

// ---- one plate for two beams of different depth ----
for (const [a, b, tube] of [['W18x50', 'W14x22', 'HSS8X8X3/8'], ['W14x22', 'W18x50', 'HSS8X8X3/8'], ['W21x44', 'W14x22', 'HSS8.625X0.322'], ['W12x26', 'W14x22', 'HSS8X8X3/8']]) {
  const x = post(tube, [[0, 0, {}, a], [180, 0, {}, b]]), plan = Sh.planThrough(x.m.state, new Set([x.col])), name = 'one plate for ' + a + ' and ' + b; x.m.change('t', (tx) => Sh.makeThrough(tx, plan));
  bad(x.build(), x.m, name, { bolts: 6, welds: 2 }); ok(!problems(x).some((s) => /flat part|deeper than/.test(s)), name + ': it lies on the flat of both webs', problems(x).join()); same(plan.tall, [], name + ': it fits');
  same(plan.moves.length, /W12/.test(a) ? 0 : 1, name + ': only one group is moved, and only if it must'); same(Sh.planThrough(x.m.state, new Set([x.col])).moves, [], name + ': nothing left to move');
}
{ const x = post('HSS8X8X3/8', [[0, 0, { rows: 4 }, 'W18x50'], [180, 0, { rows: 4 }, 'W12x26']]), plan = Sh.planThrough(x.m.state, new Set([x.col])); x.m.change('t', (tx) => Sh.makeThrough(tx, plan)); same([plan.tall.length, plan.moves.length], [1, 0], 'what fits at no height is told and nothing is moved'); ok(problems(x).some((s) => /shared with \w+ goes [\d.]+ mm past/.test(s)), 'and the joint says so', problems(x).join()); }
{ const x = post('W14x90', [[0, 0, { ev: 60 }]]); ok(problems(x).some((s) => /goes [\d.]+ mm past the flat part/.test(s)) && !problems(x).some((s) => /deeper than/.test(s)), 'a tab that is too high is not called too deep', problems(x).join()); ok(problems(post('W14x90', [[0, 0, { rows: 4 }]])).some((s) => /deeper than/.test(s)), 'one that is too deep is'); }

// ---- the advice about shared bolts gives a joint that can be made ----
const told = (x) => x.build().problems.filter((p) => /1926\.756/.test(p.text)), clean = (x, name) => { same(told(x).length, 0, name + ': no longer said'); ok(!problems(x).some((s) => /cannot both|holes? .*apart/.test(s)), name + ': no bolts in each other\'s way', problems(x).join()); };
for (const [type, p] of [['clipangle', {}], ['endplate', { epWay: 1, tp: 10, weld: 6, rows: 3 }], ['tee', {}], ['endplate', { rows: 3 }]]) for (const side of [0, 1]) {
  const make = () => post('W14x90', [[90, 0, p, 'W18x50'], [270, 0, p, 'W18x50']], { type }), x = make(), text = told(x)[0]?.text || '', e = Number(/changed by ([\d.]+) mm/.exec(text)?.[1]), name = type + JSON.stringify(p) + ' ' + side; ok(text, name + ': said', problems(x).join());
  const set = (q) => { const y = make(); y.m.change('a', (tx) => tx.updateConnection(y.c[side], q)); return y; };
  if (type === 'endplate' && !p.epWay) { ok(!e && /two rows more or two fewer/.test(text), name + ': what cannot be moved is not told to be', text); clean(set({ rows: 5, pitch: 75 }), name + ', two rows more'); clean(set({ rows: 1 }), name + ', two fewer'); continue; }
  near(e, 37.5, 1e-9, name + ': half a row'); for (const ev of [e, -e]) { clean(set({ rows: 4, ev }), name + ', one row more'); clean(set({ rows: 2, ev }), name + ', one fewer'); } clean(set({ rows: 5 }), name + ', two more');
}

// ---- tees on the two sides of a web ----
for (const g of ['W24x76', 'W18x50', 'W16x31']) for (const start of [true, false]) { const x = girder(g, 'W12x26', 0, 'tee', { rows: 2 }, { start, far: {} }), b = x.build(); same(b.bolts.filter((q) => !q.shop).length, 4, 'tees on both sides of a ' + g + ': the four bolts of the girder are of both'); ok(!problems(x).some((s) => /cannot both/.test(s)), 'and fit', problems(x).join()); bad(b, x.m, 'tees on both sides of a ' + g); }
same(girder('W24x76', 'W12x26', 0, 'tee', { rows: 2 }).m.state.connections[0].params.flip, 0, 'a tee alone stands where it did');

// ---- welded splices: AISC 360-22 Tables J2.1 and J2.3 ----
{
  const say = (p, q = ['W14x90', 'W14x90']) => problems(pieces(...q, { spWay: 1, ...p })).join('|');
  ok(/under the 6 mm that AISC 360-22 Table J2\.3/.test(say({ spDepth: 4, spThroat: 2 })), 'a throat under the smallest', say({ spDepth: 4, spThroat: 2 })); ok(!/J2\.3/.test(say({ spDepth: 9, spThroat: 6 })), 'the smallest itself is enough');
  ok(/less 3 mm \(7 mm\)/.test(say({ spDepth: 10, spThroat: 10 })), '45 degrees and the whole depth'); ok(!/J2\.1/.test(say({ spDepth: 10, spThroat: 7 })), 'less 3 mm nothing is said'); ok(!/J2\.1/.test(say({ spDepth: 10, spThroat: 10, spBevel: 60 })), 'nor at 60 degrees');
  ok(/bevel of 20° is not in/.test(say({ spDepth: 10, spThroat: 9, spBevel: 20 })), 'a bevel the table has not'); ok(!/J2\./.test(say({})), 'one still to be sized is only pending'); ok(/J2\.3/.test(say({ spDepth: 4, spThroat: 1 }, ['HSS8X8X3/8', 'HSS8X8X3/8'])), 'tubes too');
  const x = pieces('W14x90', 'W14x90', { spWay: 1, spDepth: 4, spThroat: 2 }); x.m.change('en', (tx) => { tx.s.analysis = { ...(tx.s.analysis || {}), design: { ...(tx.s.analysis?.design || {}), code: 'en' } }; }); ok(!/AISC/.test(problems(x).join()), 'under an EN design code no AISC table is asked for', problems(x).join());
  const tube = say({}, ['HSS8X8X3/8', 'HSS6X6X3/8']); ok(/two tubes are/.test(tube) && !/filler|bolted/.test(tube), 'two tube sizes are told what there is for them', tube); ok(/fillers/.test(say({}, ['W14x90', 'W12x65'])), 'two I-shapes as before');
}

// ---- the EN check of a joint that was refused ----
{
  const EN = { boltClass: '8.8', grade: '8.8', plateGrade: 'S355' }, make = (col, p) => { const x = post(col, [[0, 0, { ...EN, ...p }]]); x.m.change('g', (tx) => { for (const id of [x.col, x.beams[0]]) tx.updateMember(id, { material: 'S355' }); }); const b = x.build(), c = x.m.connection(x.c[0]); return [J.checkOne(x.m.state, c, b, { VEd: 50 }), b, x]; };
  const [no, b] = make('HSS8X8X3/8', { tubeWay: 0 }); same([b.bolts.length, no.checked, no.skip, no.why], [0, false, 'geometry', 'notBuilt'], 'a tab that is not built is not checked'); ok(JSON.parse(read('lang/en.json'))['frame.joint.geo.notbuilt'], 'and there are words for why');
  const [yes] = make('W14x90', {}); ok(yes.checked && yes.ok, 'one that is built is', JSON.stringify(yes).slice(0, 200));
}

// ---- the label of two columns of bolts ----
{
  const L = C.paramLabel; ok(L && !/each side/.test(L('sheartab', 'webCols')) && !/each side/.test(L('clipangle', 'webCols')), 'a tab and an angle have no two sides', L?.('sheartab', 'webCols')); ok(/each side/.test(L('splice', 'webCols')), 'a splice has'); same(L('sheartab', 'pitch'), C.PARAM_LABELS.pitch, 'the others as they are'); same(L(undefined, 'pitch'), C.PARAM_LABELS.pitch, 'and with no kind');
  for (const l of ['en', 'es-MX', 'es-ES']) ok(!/each side|cada lado/.test(JSON.parse(read('lang/' + l + '.json'))['sj.param.tab-cols'] || 'each side'), l + ': the label'); ok(!/PARAM_LABELS/.test(read('conn-props-ui.js')), 'the panel asks by kind');
}
X.end();
