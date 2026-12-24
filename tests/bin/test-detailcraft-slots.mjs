#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0
 * test-detailcraft-slots.mjs — oversize and slotted holes in the plates of any connection, the tightening of the bolts and the washers over such holes (conn-slots.js).
 * Run: node bin/test-detailcraft-slots.mjs. Exit 0 = pass.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const APP = process.env.DETAILCRAFT_APP || path.join(ROOT, 'public_html/assets/apps/detailcraft/dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
(await load('i18n.js')).init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const { joints } = await import('../lib/sj-check.mjs');
const X = await joints(load), { ok, same, near, pieces, post, said, bad, G, B, M, Tr, Tpl } = X;
const Slots = await load('conn-slots.js'), F = await load('fasteners.js'), Older = await load('older-copy.js');

const model = (rows, type, row) => { const m = new M.Model(), x = { m, c: [] }; m.change('x', (tx) => { const ids = rows.map((r) => tx.addMember({ position: 'middle', ...r })); x.ids = ids; x.c.push(tx.addConnection(X.K.newOne(tx.s, { type, ...row(ids) }))); }); x.build = () => B.build(m.state); return x; };
const brace = (params, { flat = false } = {}) => model([{ type: 'column', profile: 'W10x49', start: [0, 0, 0], end: [0, 0, 4000] }, { type: 'brace', profile: 'L4x4x3/8', start: flat ? [0, 0, 2000] : [0, 0, 1000], end: [2500, 0, 3500], rotation: 0 }], 'gusset', ([s, b]) => ({ brace: b, end: 'start', support: s, params }));
const corner = (params, layout = 'corner', profile = 'L4x4x3/8') => model([{ type: 'column', profile: 'W12x65', start: [0, 0, 0], end: [0, 0, 5000] }, { type: 'beam', profile: 'W16x40', start: [0, 0, 3000], end: [5000, 0, 3000] }, { type: 'brace', profile, start: [0, 0, 3000], end: [2200, 0, 5200] }], 'bracing', ([c, b, d]) => ({ layout, column: c, beam: b, braces: [{ id: d, end: 'start' }], params }));
const base = (params) => model([{ type: 'column', profile: 'W10x49', start: [0, 0, 0], end: [0, 0, 4000] }], 'baseplate', ([c]) => ({ column: c, params }));
const over = (params) => { const m = new M.Model(), x = { m, c: [] }; m.change('x', (tx) => { const g = tx.addMember({ type: 'beam', profile: 'W24x76', start: [0, -3000, 3000], end: [0, 3000, 3000], position: 'top' }), a = tx.addMember({ type: 'beam', profile: 'W16x40', start: [-4000, 0, 3000], end: [0, 0, 3000], position: 'top' }), b = tx.addMember({ type: 'beam', profile: 'W16x40', start: [0, 0, 3000], end: [4000, 0, 3000], position: 'top' });
  tx.addConnection({ type: 'sheartab', beam: a, end: 'end', column: g }); tx.addConnection({ type: 'sheartab', beam: b, end: 'start', column: g }); x.c.push(tx.addConnection({ type: 'beamplate', a, aEnd: 'end', b, bEnd: 'start', girder: g, params })); }); x.build = () => B.build(m.state); return x; };
const FP = new Set(['flange plates', 'moment web', 'beam to beam']), IN34 = (g, make) => { const n = KINDS.find((k) => k[1] === make || (!make && k[2] === g && k[0] === IN34.now))?.[0]; return { ...(n === 'beam to beam' ? {} : { boltD: 19.05, hole: 20.6375 }), ...(FP.has(n) ? { fpD: 19.05, fpHole: 20.6375 } : {}) }; };
const EP = { width: 200, tp: 20 }, S3 = { shTight: 3 };
/** Every kind with its groups: [name, make(params), group, how many of the plate's holes, how many of the piece's]. */
const KINDS = [
  ['end plate', (p) => post('W12x65', [[0, 0, { ...EP, ...p }, 'W16x40']], { type: 'endplate' }), 'sh'],
  ['splice flanges', (p) => pieces('W14x90', 'W14x90', p), 'shf'], ['splice web', (p) => pieces('W14x90', 'W14x90', p, { along: 'beam' }), 'shw'],
  ['splice end plates', (p) => pieces('W14x90', 'W14x90', { spWay: 2, ...p }, { along: 'beam' }), 'sh'],
  ['flange plates', (p) => post('W14x90', [[0, 0, p, 'W18x50']], { type: 'moment' }), 'shf'], ['moment web', (p) => post('W14x90', [[0, 0, p, 'W18x50']], { type: 'moment' }), 'shw'],
  ['beam to beam', over, 'shf'], ['gusset', (p) => brace(p), 'sh'], ['bracing', (p) => corner(p), 'sh'],
];
const T = { over: [23.8125, 0], short: [20.6375, 4.7625], long: [20.6375, 26.9875] };   // 3/4 in.
const slots = (b) => b.parts.flatMap((p) => p.holes.filter((h) => !p.washer).map((h) => ({ p, h })));
const dirOf = (p, h) => { const a = h.slot.a * Math.PI / 180, c = h.face === 'web' ? p.frame.v : p.frame.u; return G.add(G.mul(p.frame.x, Math.cos(a)), G.mul(c, Math.sin(a))); };
for (const [name, make, g] of KINDS) {
  IN34.now = name;
  const std = make({ ...IN34(g) }), b0 = std.build(); std.m.change('old', (tx) => { for (const c of tx.s.connections) delete c.params.boltStd; }); ok(!b0.parts.some((p) => p.washer) && JSON.parse(std.m.toJSON()).version < 16, name + ': standard holes are an older file, with no washers');
  for (const [n, kind] of [[1, 'over'], [2, 'short'], [3, 'long']]) for (const side of [0, 1]) for (const dir of kind === 'over' ? [0] : [0, 1, 2]) {
    const x = make({ ...IN34(g), ...S3, [g + 'Kind']: n, [g + 'In']: side, [g + 'Dir']: dir, [g + 'Ang']: dir === 2 ? 30 : 0 }), b = x.build(), what = [name, kind, side, dir].join(' ');
    const mine = slots(b).filter(({ h }) => Math.abs(h.d - T[kind][0]) < 0.01 && Math.abs((h.slot?.run || 0) - T[kind][1]) < 0.01), plain = slots(b).filter((q) => !mine.some((r) => r.h === q.h));
    ok(mine.length > 0 && mine.every(({ p, h }) => h.conn === x.c[0]), what + ': made', mine.length); ok(plain.every(({ h }) => !h.slot), what + ': the others are round');
    ok(mine.every(({ p }) => side === 0 ? !p.member || name === 'gusset' && !p.member : name === 'gusset' || name === 'bracing' ? p.member : name === 'splice end plates' ? /\.eb$/.test(p.id) : !!p.member), what + ': in the piece asked for', mine.map((q) => q.p.id).join());
    same(slots(b).length, slots(b0).length, what + ': as many holes as before'); same(b.bolts.length, b0.bolts.length, what + ': as many bolts');
    const w = b.parts.filter((p) => p.washer), out = mine.length; ok(kind === 'long' && !(name === 'splice web' && side) ? w.length > 0 : !w.length, what + ': plate washers only over long slots', w.length);
    ok(b.bolts.every((q) => (q.std ? Math.abs(q.length / 6.35 - Math.round(q.length / 6.35)) < 0.01 : q.length % 5 === 0) && q.length >= q.grip + (q.pack?.head || 0) + (q.pack?.nut || 0) + 0.8 * q.d), what + ': the bolts are long enough');
    for (const q of w) { const near0 = b.bolts.filter((k) => G.len(G.sub(k.head, G.toWorld(q.frame, q.length / 2, 0, 0, 0))) < 400 && k.pack); ok(near0.length > 0, what + ': a bolt has it'); ok(q.length >= T.long[0] + T.long[1] + 19, what + ': it covers the slot wherever the bolt is', q.length); }
    const txt = said(b, x.c[0]).filter((s) => /slip critical/.test(s)); same(txt, [], what + ': slip critical bolts may have it');
    const again = new M.Model(); again.load(x.m.toJSON()); const flat = (m) => m.state.connections.map((c) => JSON.stringify(Object.entries(c.params).sort())); same(flat(again), flat(x.m), what + ': saved and opened'); same(JSON.parse(x.m.toJSON()).version, 16, what + ': file version 16');
  }
}
// ---- what the Specification does not allow ----
{ const w = (make, p, re, name) => { const x = make({ ...IN34(p.shfKind ? 'shf' : 'sh', make), ...p }); const l = said(x.build(), x.c[0]); ok(re ? l.some((s) => re.test(s)) : !l.some((s) => /J3\.3/.test(s)), name, l.join(' | ')); }, of = (n) => KINDS.find((k) => k[0] === n)[1];
  w(of('gusset'), { shKind: 1 }, /J3\.3\(d\)/, 'oversize needs slip critical'); w(of('gusset'), { shKind: 1, shTight: 2 }, /J3\.3\(d\)/, 'pretensioned is not enough'); w(of('gusset'), { shKind: 2 }, /J3\.3\(e\)/, 'a slot along the brace'); w(of('gusset'), { shKind: 2, shDir: 1 }, null, 'a slot across it is fine'); w(of('gusset'), { shKind: 2, shDir: 2, shAng: 85 }, null, 'nearly across too'); w(of('gusset'), { shKind: 2, shDir: 2, shAng: 60 }, /J3\.3\(e\)/, 'at 60 degrees not');
  w(of('splice flanges'), { shfKind: 3 }, /J3\.3\(e\)/, 'a long slot along a flange plate'); w(of('end plate'), { shKind: 3 }, /J3\.3\(e\)/, 'a long slot up an end plate, where the shear goes');
  w(of('gusset'), { shTight: 3, grade: 'A307' }, /no pretension/, 'A307 bolts have no pretension'); w(of('gusset'), { shKind: 2, shDir: 1, boltD: 9 }, /has no oversize or slotted/, 'a bolt that is not in the table'); w(of('end plate'), { shTight: 3, shKind: 3, boltL: 50 }, /too short: 50 mm.*of washers over the slots/, 'a typed length that does not take the washers'); }
// ---- washers: RCSC Table 6.1 ----
{ const row = (p) => { const x = brace({ boltD: 19.05, hole: 20.6375, ...S3, bracePitch: 120, ...p }), b = x.build(); return b.bolts[0]; };
  const s = row({ shKind: 2 }), t = row({ shKind: 2, shIn: 1 }), o = row({ shKind: 3 }), big = row({ shKind: 2, grade: 'A490', boltD: 28.575, hole: 31.75 }), bigL = row({ shKind: 3, grade: 'A490', boltD: 28.575, hole: 31.75, bracePitch: 150 });
  same([F.hardwareOf(s).washers + F.hardwareOf(t).washers, F.hardwareOf(o).washers], [3, 1], 'a washer under the head when the slot is there, the usual one at the nut'); ok(o.pack.head + o.pack.nut === 8, 'a plate washer 8 mm (5/16 in.) thick'); ok(big.thick === 1 && F.fastenerRows([big]).some((r) => r.item === 'washer-thick' && r.count === 1), 'over 1 in. of Group 150: a thick one'); ok(bigL.pack.head + bigL.pack.nut >= 10, 'and a 10 mm plate washer with a hardened one'); }
// ---- a base plate ----
{ const x = base({ rodD: 25.4, hole: 46, shbL: 90, washers: 1, washerSize: 110, washerT: 12, sx: 340, sy: 280, length: 520, width: 460 }), b = x.build(), pl = b.byId.get(x.c[0] + '.plate'); ok(pl.holes.length === 4 && pl.holes.every((h) => h.slot?.run === 44 && h.d === 46 && Math.abs(G.dot(dirOf(pl, h), pl.frame.x)) > 0.999), 'the rods have slots along the plate', JSON.stringify(pl.holes)); ok(!said(b, x.c[0]).some((s) => /cover/.test(s)), 'covered', said(b, x.c[0]).join());
  const no = base({ shbL: 90 }), sm = base({ shbL: 90, washers: 1, washerSize: 75, washerT: 10 }), sh = base({ shbL: 20 }); ok(/J9/.test(said(no.build(), no.c[0]).join()), 'no plate washers'); ok(/do not cover/.test(said(sm.build(), sm.c[0]).join()), 'small ones'); ok(said(sh.build(), sh.c[0]).length > 0 && !sh.build().parts.some((p) => p.holes.some((h) => h.slot)), 'a slot no longer than the hole'); }
// ---- shear tabs: their own slots get washers once the tightening is said ----
{ const x = post('W12x65', [[0, 0, { boltD: 19.05, hole: 20.6375, slot: 47.6, pitch: 90, shTight: 1 }, 'W16x40']]), y = post('W12x65', [[0, 0, { boltD: 19.05, hole: 20.6375, slot: 47.6, pitch: 90 }, 'W16x40']]); same([x.build().parts.filter((p) => p.washer).length, y.build().parts.filter((p) => p.washer).length], [3, 0], 'plate washers over a tab\'s long slots'); }
// ---- the angle goes with the steel ----
for (const [name, make, g] of KINDS) for (const side of [0, 1]) for (const [k, xf] of Object.entries({ mirror: Tr.mirrorXf([0, 0], [0, 1]), 'mirror at 45': Tr.mirrorXf([0, 0], [1, 1]), turn: Tr.rotateXf([0, 0, 0], 200) })) {
  IN34.now = name; const x = make({ ...IN34(g), ...S3, [g + 'Kind']: 2, [g + 'In']: side, [g + 'Dir']: 2, [g + 'Ang']: 25 }), dirs = (b) => slots(b).filter(({ h }) => h.slot).map(({ p, h }) => { const s = B.build ? G.toWorld(p.frame, h.x, h.face === 'web' ? 0 : h.y, h.face === 'web' ? h.y : 0, p.voff || 0) : 0; return [s, dirOf(p, h)]; }), was = dirs(x.build()), refs = x.m.state.members.map((q) => ({ kind: 'member', id: q.id }));
  x.m.change(k, (tx) => Tr.transformRefs(tx, x.m.state, refs, xf)); const now = dirs(x.build());
  ok(was.length > 0 && was.length === now.length && was.every(([p, d]) => { const q = Tr.applyPt(xf, p), e = Tr.applyDir(xf, d); return now.some(([r, f]) => G.len(G.sub(r, q)) < 30 && Math.abs(G.dot(e, f)) > 0.9999); }), [name, side, k].join(' ') + ': the slots are where their image is', JSON.stringify(x.m.state.connections.at(-1).params[g + 'Ang'] ?? null));
}
// ---- files, templates, an older build ----
{ const x = brace({ shKind: 2, shDir: 1 }), j = JSON.parse(x.m.toJSON()); Object.assign(j.connections[0].params, { shKind: 7, shIn: -1, shDir: 1.5, shAng: 400, shTight: 'x' }); const y = new M.Model(); y.load(JSON.stringify(j)); same(Object.keys(y.state.connections[0].params).filter((k) => /^sh/.test(k)), [], 'values that make no sense are left out');
  const tp = Tpl.templateFromConn(x.m.state.connections[0], 'A'), f = Tpl.templateFileText([tp]); same([JSON.parse(f).version, Tpl.readTemplateFile(f).list[0].params.shKind], [4, 2], 'a template keeps them'); ok(JSON.parse(Tpl.templateFileText([{ ...tp, params: { tp: 10 } }])).version < 4, 'one without them is as before');
  const r = Older.olderModel(x.m, { built: x.build(), marks: {} }); ok(/oversize or slotted/.test(r.why || ''), 'Save for 0.10 says why not', r.why); }
// ---- the strength check ----
{ const C = await load('aisc/check.js'), run = (x, force, design = {}) => { const c = x.m.state.connections.at(-1), b = x.build(); return C.checkJoint(x.m.state, { ...c, design }, b, force); }, row = (r, id, place) => r.rows.find((q) => q.id === id && (!place || q.place === place)), why = (r) => r.rows.filter((q) => q.status === 'not-checked').map((q) => q.why), SA = { slip: { class: 'A' } }, H34 = { boltD: 19.05, hole: 20.6375 };
  const G2 = (p) => brace({ ...H34, bracePitch: 90, ...p }), N = { N: 60 };
  // Table J3.1: 3/4 in. Group 120, Tb 28 kips; J3-4 with class A: 0.30 × 1.13 × Tb, φ 1.00, 0.85, 0.70 by J3.9
  const Tb = 28 * 4448.2216, s = (p) => { const q = row(run(G2({ shTight: 3, ...p }), N, SA), 'boltSlip'); return [q.phi, Math.round(q.Rn / 3)]; }, want = Math.round(0.3 * 1.13 * Tb);
  same([s({}), s({ shKind: 1 }), s({ shKind: 2 }), s({ shKind: 2, shDir: 1 }), s({ shKind: 3, shDir: 1 })], [[1, want], [0.85, want], [0.85, want], [1, want], [0.7, want]], 'slip by kind of hole and direction');
  // tearout: the clear distance is shorter by half of what the slot adds along the force; J3-6e and f for a long slot square to it
  const br = (p, d) => row(run(G2(p), N, d || {}), 'boltBearing', 'gusset'), eqs = [br({}), br({ shKind: 3, shDir: 1 })].map((q) => q.eq); ok(/6[ac]/.test(eqs[0]) && /6[ef]/.test(eqs[1]), 'a long slot across: J3-6e, f', eqs.join());
  ok(br({ shTight: 3, shKind: 3, tp: 6 }, SA).Rn < br({ shTight: 3, tp: 6 }, SA).Rn, 'a slot along leaves less in front of the bolt');
  ok(why(run(G2({ shKind: 2 }), N)).includes('hole-slip') && why(run(G2({ shKind: 1 }), N)).includes('hole-slip') && !why(run(G2({ shKind: 2, shDir: 1 }), N)).includes('hole-slip'), 'what needs slip critical bolts is not checked without them');
  ok(why(run(G2({ shTight: 3 }), N)).includes('slip-class') && why(run(G2({ shTight: 1 }), N, SA)).includes('slip-snug') && !row(run(G2({ shTight: 1 }), N, SA), 'boltSlip')?.Rn, 'the class and the tightening go together');
  const ep = (p) => post('W12x65', [[0, 0, { ...EP, ...H34, ...p }, 'W16x40']], { type: 'endplate' }); ok(why(run(ep({ shKind: 2, shTight: 2 }), { V: 50, N: 40 })).includes('pulled-slot') && !why(run(ep({ shTight: 2 }), { V: 50, N: 40 })).includes('pulled-slot'), 'prying over slots is not checked'); ok(why(run(ep({ shTight: 1, grade: 'A490' }), { N: 40 })).includes('snug-pull') && !why(run(ep({ shTight: 1 }), { N: 40 })).includes('snug-pull'), 'snug tight bolts pulled');
  const rods = (F, L = 90) => why(run(base({ rodD: 25.4, hole: 46, shbL: L, washers: 1, washerSize: 110, washerT: 12, sx: 340, sy: 280, length: 520, width: 460 }), F, { fc: 28 })).includes('rod-slots'); same([rods({ N: -300 }), rods({ N: -300, V: 20 }), rods({ N: 20 }), rods({ V: 20 }, 0)], [false, true, true, false], 'slots at the rods');
}
// ---- through every edit, the sheets, IFC, NC ----
const sized = { 'moment web': { weld: 6, fpWeld: 8 } };
for (const [name, make, g] of KINDS.filter(([n]) => ['end plate', 'splice web', 'moment web', 'gusset'].includes(n))) { IN34.now = name; await X.rounds(name, () => make({ ...IN34(g), ...S3, ...sized[name], [g + 'Kind']: name === 'gusset' ? 3 : 2, [g + 'Dir']: 1, ...(name === 'gusset' ? { bracePitch: 90 } : {}) })); }
X.end();
