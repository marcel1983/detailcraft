#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0
 * test-detailcraft-splice-cjp.mjs — splices welded through beside those of two even I-shapes (conn-splice-cjp.js): two sizes with a sloped weld and shims, webs, tubes on a ring, channels.
 * Run: node bin/test-detailcraft-splice-cjp.mjs. Exit 0 = pass.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const APP = process.env.DETAILCRAFT_APP || path.join(ROOT, 'public_html/assets/apps/detailcraft/dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
(await load('i18n.js')).init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const { joints } = await import('../lib/sj-check.mjs');
const X = await joints(load), { ok, same, near, pieces, said, bad, G, B, H } = X;
const P = await load('prep-draw.js'), Nc = await load('nc-file.js');
const ways = [['column', 'end', 'start', 0], ['column', 'start', 'end', 90], ['beam', 'end', 'start', 0], ['beam', 'start', 'start', 0], [35, 'end', 'end', 0]];
const no = (x, re, name) => { const r = x.build(); ok(re.test(said(r, x.c[0]).join()) && !r.bolts.length && !r.welds.length && !r.parts.some((q) => q.conn), name, said(r, x.c[0]).join()); };
const gap = (b, x) => { const p = b.byId.get(x.a), q = b.byId.get(x.b), ends = (r) => [r.start, r.end]; return Math.min(...ends(p).flatMap((e) => ends(q).map((f) => G.len(G.sub(e, f))))); };
/** How far a point is off a part's steel. */
const off = (p, q) => H.gapTo(p, q);

// ---- two sizes ----
for (const [p1, p2] of [['W14x90', 'W14x120'], ['W14x132', 'W14x109'], ['W18x50', 'W18x60']]) for (const [along, a, b, rot] of ways) for (const spWeb of [0, 1]) {
  const x = pieces(p1, p2, { spWay: 3, spStep: 1, ...(spWeb ? { spWeb } : {}) }, { along, a, b, rot }), r = x.build(), name = ['two sizes', p1, p2, along, a, b, spWeb].join(' '), A = r.byId.get(x.a), C = r.byId.get(x.b), da = A.profile, db = C.profile;
  bad(r, x.m, name, { welds: spWeb ? 3 : 2 }); near(gap(r, x), 6, 1e-6, name + ': the root opening'); same(r.bolts.length > 0, !spWeb, name + ': the web is bolted or welded'); ok(!said(r, x.c[0]).some((s) => /shim|machined/.test(s)), name + ': nothing to say of shims', said(r, x.c[0]).join());
  const up = along !== 'column', outs = Math.abs(da.d - db.d) / 2, inn = Math.abs(da.d / 2 - da.tf - db.d / 2 + db.tf), shims = r.parts.filter((q) => /\.shim[12]$/.test(q.id)), want = [inn, up ? outs : inn].filter((v) => v > 1.6).length;
  same(shims.length, want, name + ': the shims'); same(r.welds.filter((w) => w.zone).map((w) => w.groove.step || 0), [outs, up ? inn : outs].map((v) => (v > 1.6 ? Math.round(v * 10) / 10 : 0)), name + ': the step each weld slopes over');
  // each bar has steel, or a shim, against it on both sides of the root
  for (const bar of r.parts.filter((q) => /\.bar[12]$/.test(q.id))) { const n = bar.frame.v, t2 = bar.profile.t / 2, way = A.frame.x, c = G.toWorld(bar.frame, bar.length / 2, 40, 0, 0), side = (s) => { const c0 = G.toWorld(bar.frame, bar.length / 2 + 40, 0, 0, 0); return [1, -1].map((k) => G.add(c0, G.add(G.mul(way, s * 8), G.mul(n, k * (t2 + 0.3))))); };
    for (const s of [1, -1]) ok(side(s).some((q) => [A, C, ...shims].some((m) => off(m, q) < 1.4)), name + ': the bar bears on both sides'); }
  same(JSON.parse(x.m.toJSON()).version, 16, name + ': file version 16');
}
no(pieces('W14x90', 'W14x120', { spWay: 3 }), /Two sizes/, 'without it two sizes are refused as before, and told how'); no(pieces('W14x90', 'W14x193', { spWay: 3, spStep: 1 }), /1 in 2.5/, 'a step too great for the groove'); { const x = pieces('W14x90', 'W14x120', { spWay: 3, spStep: 1 }, { along: 'beam' }); x.m.change('top', (tx) => { tx.updateMember(x.a, { position: 'top' }); tx.updateMember(x.b, { position: 'top' }); }); no(x, /middles on one line/, 'two sizes with their tops level'); }
no(pieces('W24x76', 'W16x57', { spWay: 3, spStep: 1 }), /at most/, 'two depths');
// ---- webs ----
for (const [along, a, b, rot] of ways) { const x = pieces('W14x90', 'W14x90', { spWay: 3, spWeb: 1 }, { along, a, b, rot }), r = x.build(), name = 'web welded ' + [along, a, b].join(' '), w = r.welds.find((q) => !q.zone); bad(r, x.m, name, { welds: 3, bolts: 0 }); ok(w && w.kind === 'cjp' && !w.groove.bar && w.length > 200, name + ': the web too'); const rows = [x.a, x.b].flatMap((k) => P.endBevelRows(r.byId.get(k))); ok(rows.length === 2 && /Web at x/.test(rows.join()), name + ': its bevel is told', rows.join(' | ')); }
// ---- tubes on a ring ----
for (const [p, bar] of [['HSS8X8X3/8', 5], ['HSS10X6X3/8', 5], ['HSS8.625X0.322', 6], ['HSS12.750X0.500', 6]]) for (const [along, a, b, rot] of ways) {
  const x = pieces(p, p, { spWay: 3, barT: bar }, { along, a, b, rot }), r = x.build(), name = ['tube', p, along, a, b].join(' '), A = r.byId.get(x.a), C = r.byId.get(x.b), k = A.profile, R = r.parts.find((q) => /\.ring$/.test(q.id));
  bad(r, x.m, name, { welds: 1, bolts: 0 }); near(gap(r, x), 6, 1e-6, name + ': the root opening'); ok(!said(r, x.c[0]).length, name + ': nothing to say', said(r, x.c[0]).join()); ok(r.welds[0].allRound && r.welds[0].groove.bar, name + ': all round, on a ring');
  const inside = k.kind === 'CHS' ? Math.PI * (k.D - 2 * k.t - bar) : 2 * (k.h + k.b - 4 * k.t - 4 * (k.ro - k.t)) + 2 * Math.PI * (k.ro - k.t - bar / 2); near(R.length, inside, 1, name + ': as long as the middle of the wall it lines');
  // it lies against the walls of both pieces, all the way round
  const O = G.toWorld(A.frame, a === 'end' ? A.length : 0, 0, 0, A.voff || 0), L = await load('bend.js'); let worst = 0, in1 = 0;
  for (let i = 0; i <= 40; i++) for (const s of [-1, 1]) { const f0 = L.formed(R.bends, bar / 2 * 1, R.length * i / 40), g0 = L.formed(R.bends, -bar / 2, R.length * i / 40), pts = [f0, g0].map(([v, xx]) => G.toWorld(R.frame, xx, s * (R.profile.b / 2 - 2), v, 0)); const d = Math.min(...pts.map((q) => Math.min(off(A, q), off(C, q)))); worst = Math.max(worst, d); }
  ok(worst < 1.7, name + ': against the walls', worst); ok(/all round/.test([x.a, x.b].flatMap((q) => P.endBevelRows(r.byId.get(q))).join()), name + ': the bevel is told');
}
no(pieces('HSS8X8X3/8', 'HSS8X8X3/8', { spWay: 3, barT: 10 }), /cannot be bent/, 'a ring too thick for the corners'); no(pieces('HSS8X8X1/2', 'HSS8X8X1/4', { spWay: 3, barT: 4 }), /walls of the two tubes/, 'walls of two sizes'); no(pieces('HSS8X8X3/8', 'HSS6X6X3/8', { spWay: 3, barT: 5 }), /do not meet/, 'tubes of two sizes');
// ---- channels ----
for (const [along, a, b, rot] of ways.filter((q) => q[1] !== q[2])) { const x = pieces('C10x20', 'C10x20', {}, { along, a, b, rot }), r = x.build(), name = 'channels ' + [along, a, b].join(' '); same(x.m.connection(x.c[0]).params.spWay, 3, name + ': welded to begin with'); bad(r, x.m, name, { welds: 1, bolts: 0 }); near(gap(r, x), 2, 1e-6, name + ': the root'); ok(/back of the web/.test([x.a, x.b].flatMap((q) => P.endBevelRows(r.byId.get(q))).join()), name + ': the bevel is told'); }
no(pieces('C10x20', 'C10x20', {}, { rotB: 180 }), /turned the same way/, 'toes to the other side'); no(pieces('C10x20', 'C10x30', {}), /same size and thickness/, 'two channels');
// ---- what the check says ----
{ const C = await load('aisc/check.js'); for (const [p, q] of [['HSS8X8X3/8', { spWay: 3, barT: 5 }], ['C10x20', {}], ['W14x90', { spWay: 3, spWeb: 1 }]]) { const x = pieces(p, p, q), r = C.checkJoint(x.m.state, x.m.state.connections.at(-1), x.build(), { N: 100 }); same(r.summary.status, 'not-checked', p + ': not checked'); ok(r.rows.some((w) => w.why === 'cjp-all'), p + ': and why'); } }
// two sizes checked: a thin filler is no part that J3.6 holds together, each web is torn at its own thickness from its near end, and the lesser depth takes the moment
{ const C = await load('aisc/check.js'); for (const [p, q, o] of [['W16x50', 'W16x36', { spWay: 3, spStep: 1 }], ['W16x50', 'W16x36', {}], ['W16x36', 'W16x50', {}], ['W16x50', 'W16x50', { spWay: 3 }]]) {
  const x = pieces(p, q, o, { along: 'beam' }), b = x.build(), name = [p, q, o.spWay ? 'welded' : 'bolted'].join(' '), r = C.checkJoint(x.m.state, x.m.state.connections.at(-1), b, { V: 60, M: 90 }), get = (id, pl) => r.rows.find((w) => w.id === id && w.place === pl), v = (w, k) => w.inputs.find((i) => i[0] === k)[1];
  same(said(b, x.c[0]).filter((s) => /J3\.6/.test(s)), [], name + ': nothing of a filler’s edges and spacing'); ok(!r.rows.some((w) => w.why === 'problem'), name + ': no problem keeps it from being checked'); if (!o.spStep) same(r.summary.status, 'ok', name + ': checked');
  const least = Math.min(...[x.a, x.b].map((id) => { const k = b.byId.get(id).profile; return (k.d - 3 * (22 + 25.4 / 16)) * k.tw; })); near(v(get('shearRupture', 'beam-web'), 'A_{nv}'), least, 1, name + ': the thinner web');
  if (o.spWay) { const w = get('blockShear', 'beam-web'), tw = Math.min(...[x.a, x.b].map((id) => b.byId.get(id).profile.tw)); near(v(w, 'A_{nt}'), (75 + 40 - 1.5 * (22 + 25.4 / 16)) * tw, 1, name + ': torn out at its near end'); ok(w.available < 600e3, name + ': the web’s block shear', w.available); }
} }
await X.rounds('two sizes', () => pieces('W14x90', 'W14x120', { spWay: 3, spStep: 1 }));
await X.rounds('two sizes, the web too', () => ({ ...pieces('W14x90', 'W14x120', { spWay: 3, spStep: 1, spWeb: 1 }, { along: 'beam' }), other: { barT: 8 } }));
await X.rounds('tubes on a ring', () => ({ ...pieces('HSS8X8X3/8', 'HSS8X8X3/8', { spWay: 3, barT: 5 }), other: { barT: 4 } }));
await X.rounds('round tubes on a ring', () => ({ ...pieces('HSS8.625X0.322', 'HSS8.625X0.322', { spWay: 3, barT: 6 }, { along: 35 }), other: { barT: 5 } }));
await X.rounds('channels', () => ({ ...pieces('C10x20', 'C10x20', {}, { along: 'beam' }), other: { spRoot: 3 } }));
// web plates without a thickness, as a hand-made file or a script can ask: no crash, and it is said
for (const webT of [0, null, -5]) for (const spWay of [0, 1, 3]) { const x = pieces('W16x50', 'W16x50', { spWay, webT }, { along: 'beam' }); let b = null; try { b = x.build(); } catch (e) { ok(false, `web plates of ${webT}, way ${spWay}: ${e.message}`); } if (b) { ok(said(b, x.c[0]).length > 0, `web plates of ${webT}, way ${spWay}: said`); if (process.env.SAY) console.log(webT, spWay, said(b, x.c[0])); } }
X.end();
