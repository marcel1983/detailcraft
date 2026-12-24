#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0
 * test-detailcraft-sj-splice.mjs — splices welded on site and with end plates (conn-splice.js): I-shapes and tubes, upright, level and sloped, of equal and different size.
 * Run: node bin/test-detailcraft-sj-splice.mjs. Exit 0 = pass.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const APP = process.env.DETAILCRAFT_APP || path.join(ROOT, 'public_html/assets/apps/detailcraft/dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
(await load('i18n.js')).init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const { joints } = await import('../lib/sj-check.mjs');
const X = await joints(load), { ok, same, near, pieces, said, bad, K, G, B, Tpl, M } = X;
const S = await load('nc1.js'), P = await load('prep-draw.js');

const ways = [['column', 'end', 'start', 0], ['column', 'end', 'end', 0], ['column', 'start', 'start', 90], ['beam', 'end', 'start', 0], ['beam', 'start', 'end', 0], [35, 'end', 'start', 0], [120, 'end', 'end', 0]];
const gap = (b, x) => { const p = b.byId.get(x.a), q = b.byId.get(x.b), ends = (r) => [r.start, r.end]; return Math.min(...ends(p).flatMap((e) => ends(q).map((f) => G.len(G.sub(e, f))))); };

/** One piece is beveled, the upper one of a post, so that the angle of its bevel is the angle of the groove the symbol gives. → what its sheet says */
const one = (r, x, name) => { const [p, q] = ['a', 'b'].map((k) => r.byId.get(x[k])), cut = [p, q].filter((k) => k.endBevels), top = (k) => Math.max(k.start[2], k.end[2]); same(cut.length, 1, name + ': one piece is beveled'); if (Math.abs(p.frame.x[2]) > 0.5) ok(top(cut[0]) === Math.max(top(p), top(q)), name + ': the upper one'); return P.endBevelRows(cut[0]).join(); };

// ---- welded ----
for (const [along, a, b, rot] of ways) for (const [p1, p2] of [['W14x90', 'W14x90'], ['W14x90', 'W14x90']].slice(0, 1).concat([['W12x65', 'W12x65']])) for (const root of [0, 6]) {
  const o = { along, a, b, rot }, x = pieces(p1, p2, { spWay: 1, spRoot: root, spDepth: 10, spThroat: 7 }, o), r = x.build(), name = ['welded', p1, along, a, b, root].join(' ');
  bad(r, x.m, name, { welds: 2, bolts: 12 }); near(gap(r, x), root, 1e-6, name + ': the pieces stand the root opening apart');
  ok(r.welds.every((w) => w.kind === 'pjp' && w.groove.root === root), name + ': two groove welds'); one(r, x, name);
  same(r.parts.filter((q) => q.conn).length, 2, name + ': the web plates only'); ok(!r.problems.length, name + ': nothing to say', said(r, x.c[0]).join());
}
for (const [p1, p2] of [['HSS8X8X3/8', 'HSS8X8X3/8'], ['HSS8X8X3/8', 'HSS8X8X1/4'], ['HSS6X4X1/4', 'HSS6X4X1/4'], ['HSS8.625X0.322', 'HSS8.625X0.322']]) for (const [along, a, b, rot] of ways) {
  const x = pieces(p1, p2, { spWay: 1, spRoot: 3, spDepth: 4, spThroat: 3 }, { along, a, b, rot }), r = x.build(), name = ['welded tube', p1, p2, along, a, b].join(' ');
  bad(r, x.m, name, { welds: 1, bolts: 0 }); near(gap(r, x), 3, 1e-6, name + ': the root opening'); ok(r.welds[0].allRound && r.welds[0].length > 300, name + ': all round'); ok(/all round: 45° bevel/.test(one(r, x, name)), name + ': the bevel is on its sheet');
}
{
  const no = (x, re, name) => { const r = x.build(); ok(re.test(said(r, x.c[0]).join()) && !r.bolts.length && !r.welds.length && !r.parts.some((q) => q.conn), name, said(r, x.c[0]).join()); };
  no(pieces('W14x90', 'W12x65', { spWay: 1 }), /do not meet/, 'other depths are not welded edge to edge'); no(pieces('W14x90', 'W14x90', { spWay: 1 }, { rotB: 90 }), /turned the same way/, 'nor turned'); no(pieces('W14x90', 'HSS8X8X3/8', { spWay: 1 }), /joins two I-shapes/, 'nor of another kind');
  no(pieces('W14x90', 'W14x90', { spWay: 1 }, { apart: 6 }), /6 mm apart/, 'nor farther apart than the root'); no(pieces('HSS8X8X3/8', 'HSS6X6X3/8', { spWay: 1 }), /do not meet/, 'nor two tubes of different size');
  const w = (p, re, name) => { const x = pieces('W14x90', 'W14x90', { spWay: 1, ...p }); ok(said(x.build(), x.c[0]).some((s) => re.test(s)), name, said(x.build(), x.c[0]).join()); };
  w({ spDepth: 40 }, /flange's thickness/, 'a bevel deeper than the flange'); w({ spDepth: 6, spThroat: 9 }, /effective throat/, 'a throat over its bevel'); w({ spBevel: 5 }, /Bevel angles/, 'a bevel too steep');
  const y = pieces('W14x90', 'W14x90', { spWay: 1 }), k = Object.assign(X.Mk.markParts(y.build()), { footingMark: new Map() }), f = X.Drw.drawingSet(y.m.state, y.build(), k, {}).sheets.find((q) => q.kind === 'field'); ok(/PENDING/.test(JSON.stringify(f.items)) && /Welded splice/.test(JSON.stringify(f.items)), 'a weld without its size is PENDING on the site detail');
  same(Object.keys(pieces('W14x90', 'W14x90').m.state.connections[0].params).filter((q) => q.startsWith('sp')), [], 'a new splice of two equal I-shapes is as before'); ok(JSON.parse(pieces('W14x90', 'W14x90', { boltStd: 0 }).m.toJSON()).version < M.VERSION_CONN, 'and so is its file');
}

// ---- the flanges welded through ----
for (const [along, a, b, rot] of ways) for (const [p1, p2, more] of [['W14x90', 'W14x90', {}], ['W12x65', 'W12x65', { spRoot: 10, spBevel: 30 }], ['W24x76', 'W24x76', { barWeld: 6 }]]) {
  const x = pieces(p1, p2, { spWay: 3, ...more }, { along, a, b, rot }), r = x.build(), name = ['welded through', p1, along, a, b].join(' '), root = more.spRoot || 6, post = along === 'column' || along === 35 || along === 120, w = r.welds.filter((q) => q.kind === 'cjp');
  bad(r, x.m, name, { welds: more.barWeld ? 4 : 2 }); near(gap(r, x), root, 1e-6, name + ': the root opening'); ok(!r.problems.length, name + ': nothing to say', said(r, x.c[0]).join());
  ok(w.length === 2 && w.every((q) => q.groove.bar && q.groove.root === root), name + ': two welds on backing bars'); same(['a', 'b'].map((k) => r.byId.get(x[k]).cuts.filter((c) => c.kind === 'access').length), [2, 2], name + ': two access holes in each web');
  const bars = r.parts.filter((q) => /\.bar[12]$/.test(q.id)); same(bars.length, 2, name + ': two bars'); if (along === 'beam') ok(w.every((q) => q.open[2] > 0.9) && /toward the top flange/.test(one(r, x, name)), name + ': on a beam both are welded from above'); else if (post) { one(r, x, name); if (along === 'column') ok(Math.abs(G.dot(w[0].open, w[1].open) + 1) < 1e-9, name + ': on a post both from outside'); }
  // each bar lies on the inside (or, under a beam's lower flange, the outside) of both flanges
  for (const q of bars) for (const k of ['a', 'b']) ok(X.H.gapTo(r.byId.get(x[k]), G.toWorld(q.frame, q.length / 2, 0, 0, 0)) < q.profile.t / 2 + q.profile.b / 2 + 0.01, name + ': the bar reaches both pieces');
}
{ const w = (a, b, p, re, name) => { const x = pieces(a, b, { spWay: 3, ...p }); ok(said(x.build(), x.c[0]).some((s) => re.test(s)), name, said(x.build(), x.c[0]).join()); };
  w('HSS8X8X3/8', 'HSS8X8X3/8', {}, /cannot be bent/, 'a tube with a bar too thick for its corners'); w('W14x90', 'W14x90', { holeH: 12 }, /J1.6/, 'a low access hole'); w('W14x90', 'W14x90', { holeH: 40, webH: 285 }, /between the access holes/, 'web plates in the way of the holes'); w('W14x90', 'W14x90', { spRoot: 3 }, /usual pairs/, 'a root too narrow'); w('W12x26', 'W12x26', { holeH: 140 }, /do not fit/, 'holes that meet'); }

// ---- end plates ----
const EP = [['W14x90', 'W14x90', {}, 8], ['W14x90', 'W14x90', { spExt: 80, spRows: 4 }, 8], ['W14x90', 'W12x65', {}, 8], ['W24x76', 'W16x57', { spRows: 4 }, 8], ['HSS8X8X3/8', 'HSS8X8X3/8', {}, 4], ['HSS8X8X3/8', 'HSS6X6X3/8', { spRows: 3 }, 6], ['HSS6X4X1/4', 'HSS6X4X1/4', {}, 4], ['HSS8.625X0.322', 'HSS8.625X0.322', {}, 6], ['HSS8.625X0.322', 'HSS6.625X0.280', { spRows: 4 }, 8]];
for (const [p1, p2, params, bolts] of EP) for (const [along, a, b, rot] of ways) {
  const x = pieces(p1, p2, { spWay: 2, ...params }, { along, a, b, rot }), r = x.build(), name = ['end plates', p1, p2, JSON.stringify(params), along, a, b].join(' ');
  bad(r, x.m, name, { welds: 2, bolts }); near(gap(r, x), 32, 1e-6, name + ': the pieces stand two plates apart');
  const plates = r.parts.filter((q) => q.conn); same(plates.map((q) => q.attachTo).sort(), [x.a, x.b].sort(), name + ': a plate goes with each piece');
  ok(r.welds.every((w) => w.allRound), name + ': welded all round');
}
for (const apart of [0, 20, 32]) { const x = pieces('W14x90', 'W14x90', { spWay: 2 }, { apart }), r = x.build(); bad(r, x.m, 'end plates ' + apart + ' mm apart', { bolts: 8 }); near(gap(r, x), 32, 1e-6, 'the gap is taken up by the plates'); }
{
  same(pieces('HSS8X8X3/8', 'HSS8X8X3/8').m.state.connections[0].params.spWay, 2, 'a new splice of tubes starts with end plates'); same(pieces('W24x76', 'W14x90').m.state.connections[0].params.spWay, 2, 'and one whose fillers would be too thick'); same(pieces('W14x90', 'W12x65').m.state.connections[0].params.spWay, undefined, 'and where fillers do it, bolted plates');
  const no = (x, re, name) => { const r = x.build(); ok(re.test(said(r, x.c[0]).join()) && !r.bolts.length && !r.parts.some((q) => q.conn), name, said(r, x.c[0]).join()); };
  no(pieces('W14x90', 'W14x90', { spWay: 2 }, { rotB: 90 }), /turned to each other/, 'turned pieces are refused'); no(pieces('W14x90', 'W14x90', { spWay: 2 }, { apart: 45 }), /45 mm apart/, 'and too far apart'); no(pieces('HSS8X8X3/8', 'HSS8X8X3/8', { spWay: 2, spExt: 0 }), /go outside it/, 'and no room for the bolts'); no(pieces('W14x90', 'HSS8X8X3/8', { spWay: 2 }), /two I-shapes/, 'and two kinds');
  const w = (a, b, p, re, name) => { const x = pieces(a, b, { spWay: 2, ...p }); ok(said(x.build(), x.c[0]).some((s) => re.test(s)), name, said(x.build(), x.c[0]).join()); };
  w('W14x90', 'W14x90', { spGauge: 45 }, /mm from the steel/, 'bolts at the web are said'); w('W14x90', 'W14x90', { spWidth: 200 }, /200 mm wide/, 'a narrow plate'); w('W14x90', 'W14x90', { spExt: 80, spRows: 2 }, /fewer than three rows/, 'rows'); w('HSS8X8X3/8', 'HSS8X8X3/8', { spExt: 40, spRows: 2 }, /from an edge/, 'too small a plate at a tube');
  // the command finds them; two sizes only when both are picked
  const x = pieces('HSS8X8X3/8', 'HSS6X6X3/8'); x.m.change('no', (tx) => tx.removeConnections(x.c)); const free = (ids) => K.kindOfType('splice').free(x.m.state, ids).length; same([free([x.a, x.b]), free(null)], [1, 0], 'two sizes are spliced when both are picked, not found alone');
  const y = pieces('HSS8X8X3/8', 'HSS8X8X3/8'), plan = Tpl.planUse(y.m.state, Tpl.templateFromConn({ type: 'splice', params: K.DEFAULTS_OF.splice }, 'x'), y.c); same(plan.set[0]?.params.spWay, 2, 'a template with bolted plates turns to end plates at tubes', JSON.stringify(plan).slice(0, 200));
}
await X.rounds('welded splice', () => pieces('W14x90', 'W14x90', { spWay: 1, spDepth: 10, spThroat: 8 }));
await X.rounds('welded splice of a beam', () => Object.assign(pieces('W12x65', 'W12x65', { spWay: 1, spRoot: 3 }, { along: 'beam' })));
await X.rounds('flanges welded through', () => pieces('W14x90', 'W14x90', { spWay: 3 }));
await X.rounds('flanges welded through, a beam', () => Object.assign(pieces('W16x57', 'W16x57', { spWay: 3, barWeld: 6 }, { along: 'beam' })));
await X.rounds('welded tubes', () => Object.assign(pieces('HSS8X8X3/8', 'HSS8X8X3/8', { spWay: 1, spDepth: 6, spThroat: 5 }), { other: { spDepth: 7 } }));
await X.rounds('end plates', () => pieces('W14x90', 'W12x65', { spWay: 2, spExt: 80 }));
await X.rounds('end plates of round tubes', () => pieces('HSS8.625X0.322', 'HSS8.625X0.322'));
await X.rounds('end plates of a sloped tube', () => pieces('HSS8X8X3/8', 'HSS6X6X3/8', {}, { along: 35 }));
X.end();
