#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0
 * test-detailcraft-sections.mjs — tees, cold-formed channels and Zs, the MC, M and HP rows, and changing or removing a custom profile. DOM-free.
 *
 *   node bin/test-detailcraft-sections.mjs
 *
 * The rows themselves are cross-checked one by one in test-detailcraft.mjs (area, weight, outline); here: the tables against each other
 * (a WT is half its W), the kinds through the model, marks, mirror, drawings, NC, IFC, KISS, analysis, clash and connections. Made-up members only.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const APP = path.join(ROOT, 'public_html/assets/apps/detailcraft/dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
(await load('i18n.js')).init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) });
const Pr = await load('profiles.js'), Md = await load('model.js'), { build } = await load('build.js'), Mk = await load('marks.js'), G = await load('geom.js');
const Nc = await load('nc1.js'), Sh = await load('shop.js'), Dw = await load('drawings.js'), Ks = await load('kiss.js'), Tf = await load('transform.js'), Cl = await load('clash.js'), An = await load('analysis.js'), Pu = await load('purlin.js');
const { writeIfc } = await load('ifc.js'), { importIfc } = await load('ifc-import.js'), W = await load('ifc/api.js'), Fm = await load('frame/frame-model.js');
const api = new W.IfcAPI(); await api.Init();

let pass = 0, fail = 0;
const ok = (c, name, extra = '') => { if (c) pass++; else { fail++; console.log('  FAIL ' + name + (extra !== '' ? ' — ' + extra : '')); } };
const near = (a, b, t = 1e-6) => Math.abs(a - b) <= t;
const says = (fn) => { try { fn(); return ''; } catch (e) { return e.message; } };
const section = (s) => console.log('\n' + s);
const IN = 25.4;

const make = (fn) => { const m = new Md.Model(Md.emptyState('T')); m.change('x', fn); return m; };
const beam = (tx, profile, o = {}) => tx.addMember({ type: 'beam', profile, material: 'A36', position: 'middle', start: [0, 0, 3000], end: [2000, 0, 3000], ...o });
const T1 = { name: 'Tee 150', kind: 'T', d: 150, bf: 200, tw: 10, tf: 15, r: 0 };
const C1 = { name: 'C 200 cold', kind: 'LC', d: 200, bf: 75, c: 20, t: 2.5, ri: 5 };
const Z1 = { name: 'Z 200 cold', kind: 'Z', d: 200, bf: 75, c: 22, lipA: 50, t: 2.5, ri: 5 };

// ---------------------------------------------------------------------------
section('Tables');
{
  const p = (n) => Pr.getProfile(n);
  let off = 0, halves = 0;
  for (const wt of [...Pr.CATALOG.values()].filter((q) => q.family === 'WT')) {
    const [d, w] = wt.name.slice(2).split('x').map(Number), par = p('W' + 2 * d + 'x' + 2 * w);
    if (!par) { off++; console.log('  no parent for ' + wt.name); continue; }
    halves++;
    if (!near(wt.d, par.d / 2, 0.11 * IN) || !near(wt.bf, par.bf, 0.051 * IN) || !near(wt.tw, par.tw, 0.0051 * IN) || !near(wt.tf, par.tf, 0.0051 * IN) || Math.abs(wt.areaPub / (par.areaPub / 2) - 1) > 0.012) { off++; console.log('  ' + wt.name + ' is not half of ' + par.name); }
  }
  ok(halves === 289 && off === 0, 'every WT is half of the W it is cut from: depth, area, and the same web and flange', halves + ' / ' + off);
  ok([...Pr.CATALOG.values()].filter((q) => q.family === 'W').length === 289, 'and every W has its WT');
  const n = {}; for (const q of Pr.CATALOG.values()) n[q.family] = (n[q.family] || 0) + 1;
  ok(n.MC === 40 && n.M === 16 && n.HP === 22 && n.MT === 14 && n.ST === n.S && n.CS === 85 && n.STUD === 99 && n.TRACK === 143 && n.ZS === 60 && n.ZU === 30, 'the other new families have all the rows of their tables', JSON.stringify(n));
  ok(p('MC18x58').kind === 'C' && p('HP12X53').kind === 'I' && p('M12.5x12.4').kind === 'I' && p('wt5x15').kind === 'T' && p('800S162-54').kind === 'LC' && p('8ZS2.25x105').kind === 'Z', 'the new names resolve in any case, MC as a channel, M and HP as I-shapes');
  const g = Pr.catalogGroups();
  ok(['MC', 'M', 'HP', 'WT', 'MT', 'ST', 'CS', 'STUD', 'TRACK', 'ZS', 'ZU'].every((f) => g.some((x) => Pr.CATALOG.get(x.names[0].toUpperCase()).family === f && x.label)), 'the picker lists every new family');
  ok(g.reduce((s, x) => s + x.names.length, 0) === Pr.CATALOG.size, 'and the whole catalog is in it');
  // the outline of a tee: flange on top, the stem down the middle
  const t = p('WT5x15'), L = t.loops[0], bot = L.filter((q) => near(q[1], -t.d / 2)), top = L.filter((q) => near(q[1], t.d / 2));
  ok(bot.length === 2 && near(Math.abs(bot[0][0]), t.tw / 2) && top.length === 2 && near(Math.abs(top[0][0]), t.bf / 2), 'a tee has its flange at +v and its stem at −v');
  const z = p('8ZS2.25x105'), low = z.loops[0].filter((q) => q[1] < -z.d / 2 + 1e-6), hi = z.loops[0].filter((q) => q[1] > z.d / 2 - 1e-6);
  ok(Math.min(...low.map((q) => q[0])) > 0 && Math.max(...hi.map((q) => q[0])) < 0, 'a Z has its bottom flange at +u and its top one at −u');
  ok(z.loops[0].every(([u, v]) => z.loops[0].some(([a, b]) => near(a, -u, 1e-6) && near(b, -v, 1e-6))), 'and is the same half a turn about its axis');
  ok(near(z.width, 2 * z.bf - z.t + 2 * (z.c * Math.cos(50 * Math.PI / 180)), 3), 'its lips reach out past the flanges', z.width.toFixed(1));
}

// ---------------------------------------------------------------------------
section('Custom shapes');
{
  const c = (p, o) => Pr.cleanCustom({ ...p, ...o });
  const t = Pr.getProfile('Tee 150', [c(T1).profile]), l = Pr.getProfile('C 200 cold', [c(C1).profile]), z = Pr.getProfile('Z 200 cold', [c(Z1).profile]);
  ok(near(t.area, 200 * 15 + 135 * 10), 'a welded tee: area of its two plates');
  // by hand: straight flats and quarter bends at the mid-line radius 6.25
  const flat = (200 - 15) + 2 * (75 - 15) + 2 * (20 - 7.5), arc = 4 * Math.PI / 2 * 6.25;
  ok(near(l.area, 2.5 * (flat + arc), 1e-6), 'a lipped channel: area = thickness × developed width', l.area + ' vs ' + 2.5 * (flat + arc));
  ok(near(l.width, 75, 1e-6) && near(l.depth, 200, 1e-6) && near(Pr.shoelace(l.loops[0]) / l.area, 1, 0.01) && near(Pr.shoelace(z.loops[0]) / z.area, 1, 0.01), 'and its outline has that size and area');
  const flatOnly = Pr.getProfile('x', [c(C1, { name: 'x', c: 0, ri: 0 }).profile]);
  ok(near(flatOnly.width, 75, 1e-6) && flatOnly.loops[0].length < 40 && near(flatOnly.area, 2.5 * (197.5 + 2 * 73.75 - 4 * 1.25 + 2 * Math.PI / 2 * 1.25), 1e-6), 'no lip and a sharp inside corner are allowed');
  ok(near(Pr.getProfile('Z', [c(Z1, { name: 'Z', lipA: 90, c: 20 }).profile]).area, l.area, 1e-6), 'a Z with square lips has the area of the channel of the same sizes');
  for (const [o, re, base] of [[{ c: 5 }, /lip is too short/, C1], [{ c: 110 }, /too long/, C1], [{ bf: 6 }, /bends do not fit/, C1], [{ lipA: 20 }, /30°/, Z1], [{ t: 0 }, /positive/, C1], [{ ri: undefined }, /from 0 to 5000/, C1], [{ tw: 250 }, /do not fit/, T1], [{ tf: 150 }, /do not fit/, T1], [{ r: 100 }, /fillet/, T1]]) {
    const r = c(base, o); ok(!r.ok && re.test(r.error), base.kind + ' ' + JSON.stringify(o) + ' is refused with its reason', r.error);
  }
  for (const p of [t, l, z]) { const d = Pr.describe(p); ok(d.length >= 6 && d.every((r) => r[0] && !r[0].startsWith('prof.') && r[1] !== undefined && !/NaN|undefined/.test(r[1])), p.kind + ': its properties in words', JSON.stringify(d)); }
  ok(Pr.holeFaces(t).join() === 'web,top' && Pr.holeFaces(l).join() === 'web,top,bottom' && Pr.holeFaces(z).join() === 'web,top,bottom', 'a tee is drilled in its stem and its flange');
}

// ---------------------------------------------------------------------------
section('Changing and removing a custom profile');
{
  const m = make((tx) => { tx.addProfile(T1); tx.addProfile(C1); beam(tx, 'C 200 cold'); });
  const names = () => m.state.profiles.map((p) => p.name).join();
  ok(/used by 1 member/.test(says(() => m.change('r', (tx) => tx.removeProfile('c 200 COLD')))) && names() === 'Tee 150,C 200 cold', 'one that a member uses is not removed', says(() => m.change('r', (tx) => tx.removeProfile('c 200 COLD'))));
    m.change('e', (tx) => tx.updateProfile('C 200 cold', { ...C1, t: 3 })); ok(m.state.profiles[1].t === 3, 'its sizes can be changed: the member has them too'); m.undo(); ok(m.state.profiles[1].t === 2.5, 'and undone');
  m.change('e', (tx) => tx.updateProfile('Tee 150', { ...T1, name: 'Tee 160', d: 160 }));
  ok(names() === 'Tee 160,C 200 cold' && m.state.profiles[0].d === 160, 'an unused one takes new sizes and a new name, in its place');
  ok(/already a profile/.test(says(() => m.change('e', (tx) => tx.updateProfile('Tee 160', { ...T1, name: 'C 200 cold' })))) && /catalog name/.test(says(() => m.change('e', (tx) => tx.updateProfile('Tee 160', { ...T1, name: 'W12x26' })))), 'not the name of another, nor of the catalog');
  ok(/do not fit/.test(says(() => m.change('e', (tx) => tx.updateProfile('Tee 160', { ...T1, name: 'Tee 160', tw: 300 })))) && m.state.profiles[0].tw === 10, 'nor sizes that make no section; the old one stays');
  m.undo(); ok(names() === 'Tee 150,C 200 cold' && m.state.profiles[0].d === 150, 'undo brings the old sizes back');
  m.redo(); m.change('r', (tx) => tx.removeProfile('Tee 160')); ok(names() === 'C 200 cold', 'removed');
  m.undo(); ok(names() === 'Tee 160,C 200 cold', 'and undone');
  ok(/no longer in the model/.test(says(() => m.change('r', (tx) => tx.removeProfile('nothing')))), 'one that is not there is said');
  m.change('d', (tx) => tx.removeMembers([m.state.members[0].id])); m.change('r', (tx) => tx.removeProfile('C 200 cold')); ok(names() === 'Tee 160', 'once its member is gone it can go');
  ok(Md.usedProfiles({ members: [], stairs: [{ gen: { stringer: 'My C' } }], connections: [{ params: { angle: 'L9' } }] }).has('MY C'), 'a profile a stair or a connection names is in use too');
  const wood = make((tx) => tx.addProfile({ name: 'P', kind: 'FLAT', b: 200, t: 40, density: 500 }));
  wood.change('e', (tx) => tx.updateProfile('P', { name: 'P', kind: 'FLAT', b: 220, t: 40 })); ok(wood.state.profiles[0].density === 500 && wood.state.profiles[0].b === 220, 'a density it had is kept');
  // together: the host refuses an edit of a profile that a member placed meanwhile uses
  {
    const { createLive } = await load('live.js');
    const host = make((tx) => { tx.addProfile(T1); tx.addProfile(C1); }), L = createLive(() => host), P = (d) => Pr.cleanCustom({ ...T1, d }).profile, was = host.state.profiles[0];
    const put = [{ o: 'put', path: ['profiles', '#Tee 150', 'd'], v: 160 }], del = [{ o: 'del', path: ['profiles'], id: 'Tee 150' }];
    const free = [L.validate(put), L.validate(del)];
    host.change('b', (tx) => beam(tx, 'Tee 150'));
    ok(was.d === 150 && P(160).d === 160 && free.join() === ',' && L.validate(put) === null && L.validate(del) === 'invalid', 'live: a change is taken, also of one that a member uses; a removal only while the profile is free', JSON.stringify([free, L.validate(put), L.validate(del)]));
  }
  {
    const { createLive } = await load('live.js');
    const host = make((tx) => { tx.addProfile(T1); beam(tx, 'Tee 150'); }), L = createLive(() => host);
    ok(L.validate([{ o: 'put', path: ['profiles', '#Tee 150', 'name'], v: 'TEE 150' }, { o: 'put', path: ['profiles', '#TEE 150', 'd'], v: 300 }]) === null && L.validate([{ o: 'put', path: ['profiles', '#Tee 150', 'name'], v: 'Tee 151' }]) === 'invalid', 'live: its name in other letters is the same name, members find it in any case; another name would leave them without it');
  }
  // saved and opened again
  const all = make((tx) => { for (const p of [T1, C1, Z1]) { tx.addProfile(p); beam(tx, p.name); } }), re = new Md.Model(Md.readModel ? Md.readModel(JSON.parse(JSON.stringify(all.state))).state : JSON.parse(JSON.stringify(all.state)));
  ok(JSON.stringify(re.state.profiles) === JSON.stringify(all.state.profiles) && re.state.members.length === 3, 'a file with the new shapes opens as it was saved');
}

// ---------------------------------------------------------------------------
section('Marks and mirror');
/** The steel of a part as points: its outline at both ends and each hole's middle, in the world. */
const steel = (m) => { const out = []; for (const p of build(m.state).parts) { for (const x of [0, p.length]) for (const [u, v] of p.profile.loops[0]) out.push(G.toWorld(p.frame, x, u, v, p.voff)); for (const h of p.holes) out.push(Dw.holeGeom(p, h).c); } return out; };
for (const [name, custom] of [['WT8x25', null], ['8ZS2.75x085', null], ['1000S250-68', null], ['Tee 150', T1], ['C 200 cold', C1], ['Z 200 cold', Z1], ['MC10x22', null], ['HP10x42', null]]) {
  for (const position of ['middle', 'top']) {
    const m = make((tx) => { if (custom) tx.addProfile(custom); const id = beam(tx, name, { rotation: 20, position, end: [2000, 700, 3300] }); tx.addHole(id, { face: 'web', x: 300, y: 12, d: 14 }); tx.addHole(id, { face: 'top', x: 500, y: name.includes('Z') ? -30 : 20, d: 14 }); });
    const pts = steel(m), xf = Tf.mirrorXf([0, 0], [1000, 400]), want = pts.map((p) => Tf.applyPt(xf, p));
    m.change('mirror', (tx) => Tf.transformRefs(tx, m.state, [{ kind: 'member', id: m.state.members[0].id }], xf));
    const got = steel(m), miss = Math.max(...want.map((p) => Math.min(...got.map((q) => G.dist(p, q)))));
    ok(got.length === want.length && miss < 0.02, name + ' ' + position + ': the mirrored piece is the mirror image, holes and all', miss.toFixed(3));
  }
}
{
  // two pieces that are one turned over: a tee end for end, a Z half a turn about its axis, a lipped channel end for end toe side kept
  const two = (profile, custom, a, b) => { const m = make((tx) => { if (custom) tx.addProfile(custom); for (const [i, hs] of [a, b].entries()) { const id = beam(tx, profile, { start: [0, i * 1000, 0], end: [2000, i * 1000, 0] }); for (const h of hs) tx.addHole(id, h); } }); return Mk.markParts(build(m.state)).parts.length; };
  const w = (x, y) => ({ face: 'web', x, y, d: 14 }), f = (face, x, y) => ({ face, x, y, d: 14 });
  ok(two('WT8x25', null, [w(300, 10), f('top', 200, 30)], [w(1700, 10), f('top', 1800, -30)]) === 1, 'a tee turned end for end is the same mark');
  ok(two('WT8x25', null, [w(300, 10)], [w(300, -10)]) === 2, 'a tee is not the same upside down');
  ok(two('8ZS2.75x085', null, [w(300, 10), f('top', 200, -30)], [w(300, -10), f('bottom', 200, 30)]) === 1, 'a Z turned half round is the same mark');
  ok(two('8ZS2.75x085', null, [w(300, 10)], [w(1700, 10)]) === 2, 'a Z is not the same end for end');
  ok(two('C 200 cold', C1, [w(300, 10)], [w(1700, -10)]) === 1 && two('C 200 cold', C1, [w(300, 10)], [w(1700, 10)]) === 2, 'a cold-formed channel turns over as a rolled one');
}

// ---------------------------------------------------------------------------
section('NC files');
{
  const part = (profile, custom, fn = () => {}) => { const m = make((tx) => { if (custom) tx.addProfile(custom); fn(tx, beam(tx, profile)); }); return build(m.state).parts[0]; };
  const t = part('Tee 150', T1, (tx, id) => { tx.addHole(id, { face: 'web', x: 300, y: -20, d: 18 }); tx.addHole(id, { face: 'top', x: 400, y: 60, d: 22 }); });
  ok(Nc.ncRefusal(t) === null, 'a tee is written');
  const txt = Nc.writeNc1(t, { order: '1', mark: 'T1', count: 1 }), L = txt.split('\r\n'), head = L.slice(2, 26).map((s) => s.trim());
  ok(head[7] === 'T' && head.slice(8, 14).join() === '2000.00,150.00,200.00,15.00,10.00,0.00', 'its header: code T, length, height, flange width, flange and stem', head.slice(7, 14).join());
  const ak = L.map((s, i) => (s === 'AK' ? L.slice(i + 1, i + 6) : null)).filter(Boolean), sizes = ak.map((r) => r[0].trim()[0] + ' ' + Math.max(...r.map((s) => Number(s.slice(3 + 12, 3 + 24)))));
  ok(sizes.join() === 'v 200,u 150', 'the flange is face v, the stem face u', sizes.join());
  const bo = L.slice(L.indexOf('BO') + 1, L.indexOf('BO') + 3).map((s) => s.trim().split(/\s+/).join(' '));
  ok(bo[0].startsWith('u 300.00 95.00 18.00') && bo[1].startsWith('v 400.00 40.00 22.00'), 'holes from the flange\'s outside and from the behind edge', bo.join(' | '));
  const si = L[L.indexOf('SI') + 1].trim().split(/\s+/); ok(si[0] === 'v' && (Number(si[2]) + 10 <= 95 || Number(si[2]) >= 105), 'the part mark is beside the stem', si.join(' '));
  const cop = part('Tee 150', T1, (tx, id) => tx.addCut(id, { kind: 'cope', end: 'start', side: 'top', length: 80, depth: 30 })), ct = Nc.writeNc1(cop, { order: '1', mark: 'T2', count: 1 });
  ok(/AK\r\n  v {7}80\.00/.test(ct) && Nc.ncRefusal(cop) === null, 'a cope in its flange shortens the flange', ct.split('\r\n').slice(26, 32).join('|'));
  ok(/lips and bend radius/.test(Nc.ncRefusal(part('C 200 cold', C1))) && /lips and bend radius/.test(Nc.ncRefusal(part('8ZS2.25x105'))) && /lips and bend radius/.test(Nc.ncRefusal(part('800T200-54'))), 'cold-formed channels and Zs are refused with the reason');
  ok(Nc.writeNc1(part('MC10x22'), { order: '1', mark: 'a', count: 1 }).split('\r\n')[9].trim() === 'U' && Nc.writeNc1(part('HP10x42'), { order: '1', mark: 'a', count: 1 }).split('\r\n')[9].trim() === 'I', 'MC is written as a channel, HP as an I-shape');
}

{
  // a hole where the section has no steel: said, and never drilled somewhere else
  const holed = (n, holes) => { const m = make((tx) => { const id = beam(tx, 'W12x26'); for (const h of holes) tx.addHole(id, h); }); m.change('p', (tx) => tx.updateMember(m.state.members[0].id, { profile: n })); const b = build(m.state); return { p: b.parts[0], told: b.problems.some((q) => /has no steel/.test(q.text)) }; };
  const low = { face: 'bottom', x: 300, y: 30, d: 18 }, t = holed('WT8x25', [low]), w = holed('W12x50', [low]), l = holed('L6x6x1/2', [{ ...low, face: 'top' }]);
  ok(t.told && /has no steel/.test(Nc.ncRefusal(t.p) || ''), "a beam that became a tee: its bottom-flange hole is not drilled in the flange", Nc.ncRefusal(t.p));
  ok(l.told && /has no steel/.test(Nc.ncRefusal(l.p) || '') && !w.told && Nc.ncRefusal(w.p) === null, 'an angle has no top flange; an I-shape keeps the hole');
  ok(!holed('8ZS2.75x085', [{ face: 'top', x: 300, y: -30, d: 14 }, { face: 'bottom', x: 300, y: 30, d: 14 }]).told && holed('8ZS2.75x085', [{ face: 'top', x: 300, y: 30, d: 14 }]).told, "a hole on the side a Z's flange does not reach is said");
}

// ---------------------------------------------------------------------------
section('Drawings');
for (const [name, custom, want] of [['WT8x25', null, 2], ['Tee 150', T1, 2], ['C 200 cold', C1, 2], ['8ZS2.25x105', null, 2], ['8ZU1.25x060', null, 2], ['MC10x22', null, 0], ['HP10x42', null, 0]]) {
  const m = make((tx) => { if (custom) tx.addProfile(custom); const id = beam(tx, name); tx.addHole(id, { face: 'web', x: 300, y: 10, d: 14 }); tx.addHole(id, { face: 'top', x: 500, y: name.includes('Z') ? -15 : 20, d: 14 }); const pl = tx.addMember({ type: 'plate', profile: 'PL10x100', material: 'A36', start: [500, -60, 3000], end: [500, 60, 3000] }); tx.setAttach([pl], id, 6); });
  const b = build(m.state), marks = Object.assign(Mk.markParts(b), { footingMark: new Map() }), p = b.parts[0];
  ok(Sh.shopRefusal(p) === null, name + ': has a part drawing');
  const s = Sh.shopDrawing(p, { mark: 'b1', count: 1 }), str = JSON.stringify(s);
  ok(!/NaN|null,null/.test(str), name + ': its part drawing has no broken numbers');
  const words = [...str.matchAll(/"((?:[^"\\]|\\.)*)"/g)].map((q) => q[1]);
  const flange = words.some((q) => /in the flange$/.test(q)), stem = words.some((q) => /in the stem$/.test(q));
  ok(p.profile.kind === 'T' ? flange && stem : !flange && !stem, name + ': the hole list calls a tee\'s faces by their names');
  if (custom === T1) { const at = (re) => s.items.find((q) => q.k === 'text' && re.test(q.s)), el = at(/^Elevation/), top = at(/^Flange, seen/); ok(el && top && Math.abs(el.y - top.y) > 60, 'a tee wider than deep: the flange view stays clear of the elevation', JSON.stringify([el?.y, top?.y])); }
  if (Pr.isBent(p.profile)) ok(words.some((q) => q.includes('R = ')) && words.some((q) => /^lip /.test(q)) === p.profile.c > 0, name + ': its section says the bend radius and the lip');
  if (p.profile.kind === 'T') ok(words.some((q) => /^Flange, seen from above/.test(q)) && !words.some((q) => /bottom flange|bottom-flange/.test(q)), name + ': no word of a bottom flange');
  if (name === '8ZS2.25x105') {
    ok(words.includes('flange 57.2') && words.includes('t = 2.67   R = 4.76'), 'a Z says its flange width (the section is dimensioned over the lips) and its gauge to hundredths', words.filter((q) => /flange|t =/.test(q)).join('|'));
    const inch = JSON.stringify(Sh.shopDrawing(p, { mark: 'b1', count: 1, dims: { units: 'ftin' } })); ok(/turned 50°/.test(inch) && /t = 0\.105/.test(inch), 'in feet and inches the lip still turns 50 degrees and the gauge is in thousandths', inch.match(/"(lip|t =)[^,]*/g)?.join());
  }
  for (const layout of ['classic', 'stacked']) {
    const set = Dw.drawingSet(m.state, b, marks, { layout }).sheets; ok(set.length > 0 && !/NaN/.test(JSON.stringify(set)), name + " " + layout + ": the drawing set is made", set.length);
  }
  ok(Pr.edgeLines(p.profile, 'front').length === (p.profile.kind === 'T' ? 1 : want) && Pr.edgeLines(p.profile, 'top').length === (p.profile.kind === 'LC' ? 1 : want), name + ': its long lines');
}

// ---------------------------------------------------------------------------
section('IFC and KISS');
{
  const list = [['WT8x25', null], ['MT5x4.5', null], ['ST6x25', null], ['800S162-54', null], ['800T200-54', null], ['8ZS2.25x105', null], ['8ZU1.25x060', null], ['MC10x22', null], ['HP10x42', null], ['M8x6.5', null], ['Tee 150', T1], ['C 200 cold', C1], ['Z 200 cold', Z1], ['Bare', { ...C1, name: 'Bare', c: 0 }]].filter(([n, c]) => c || Pr.getProfile(n));
  ok(list.length === 14, 'the sizes of this test are in the catalog', list.map((x) => x[0]).join());
  const m = make((tx) => list.forEach(([n, c], i) => { if (c) tx.addProfile(c); const id = beam(tx, n, { rotation: 15, position: i % 2 ? 'top' : 'middle', start: [0, i * 1000, 3000], end: [2000, i * 1000, 3200] }); if (i % 3 === 0) { tx.addHole(id, { face: 'web', x: 300, y: 5, d: 14 }); tx.addHole(id, { face: 'top', x: 500, y: /Z/.test(n) ? -20 : 15, d: 12 }); } }));
  const b = build(m.state), marks = Object.assign(Mk.markParts(b), { footingMark: new Map() }), txt = writeIfc(m.state, b, marks, null, { now: new Date('2026-01-01T00:00:00Z') }), ifc = typeof txt === 'string' ? txt : txt.text;
  ok(/IFCTSHAPEPROFILEDEF\(\.AREA\.,'WT8x25',#\d+,[\d.]+,[\d.]+,[\d.]+,[\d.]+,[\d.]+,\$,\$,\$,\$\)/i.test(ifc) && /IFCCSHAPEPROFILEDEF\(\.AREA\.,'C 200 cold',#\d+,200\.,75\.,2\.5,20\.,5\.\)/i.test(ifc), 'a tee and a lipped channel are IFC\'s own profiles');
  const r = await importIfc(W, api, new TextEncoder().encode(ifc));
  ok(r.state.members.length === list.length, 'every part comes back', JSON.stringify(r.report.notConverted));
  const A = b.parts, B = build(r.state).parts;
  for (const [i, p] of A.entries()) {
    const q = B.find((x) => Math.abs(x.start[1] - p.start[1]) < 200) || {};
    ok(q.profileName === p.profileName && q.profile.kind === p.profile.kind && near(q.length, p.length, 0.1), p.profileName + ': the same profile and length', q.profileName);
    const o = (x) => x.profile.loops[0].map(([u, v]) => G.toWorld(x.frame, 0, u, v, x.voff)), miss = q.profile ? Math.max(...o(p).map((a) => Math.min(...o(q).map((c) => G.dist(a, c))))) : Infinity;
    ok(miss < 0.05, p.profileName + ': in the same place, the same way round', miss.toFixed(3));
    ok(JSON.stringify((q.holes || []).map((h) => [h.face, Math.round(h.x), Math.round(h.y), h.d]).sort()) === JSON.stringify(p.holes.map((h) => [h.face, Math.round(h.x), Math.round(h.y), h.d]).sort()), p.profileName + ': with its holes', JSON.stringify(q.holes));
  }
  const ks = (n) => Ks.kissShape(Pr.getProfile(n), false).join(' ');
  ok(ks('WT8x25') === 'WT 8X25' && ks('MC10x22') === 'MC 10X22' && ks('HP10x42') === 'HP 10X42' && ks('ST6x25') === 'ST 6X25' && ks('M8x6.5') === 'M 8X6.5' && ks('W12x26') === 'W 12X26' && ks('S12x35') === 'S 12X35', 'KISS: each US shape under its own letters', ks('WT8x25'));
  ok(ks('800S162-54') === 'MI 800S162-54', 'KISS: a cold-formed one as miscellaneous');
}

{
  // the lists and the 3D export: every new kind with its own weight and solid
  const { steelUsd } = await load('usd-detailcraft.js'), Ns = await load('nest.js');
  const names = ['WT8x25', '800S162-54', '8ZS2.25x105', 'MC10x22', 'HP10x42'], m = make((tx) => names.forEach((n, i) => beam(tx, n, { start: [0, i * 1000, 0], end: [2000, i * 1000, 0] }))), b = build(m.state), marks = Object.assign(Mk.markParts(b), { footingMark: new Map() });
  ok(marks.parts.length === 5 && names.every((n) => { const r = marks.parts.find((q) => q.profile === n); return r && near(r.unitWeight, Pr.getProfile(n).mass * 2, 0.01); }), 'parts list: each with its published weight', JSON.stringify(marks.parts.map((q) => [q.profile, q.unitWeight])));
  const cut = JSON.stringify(Ns.nestBars(Ns.piecesFromMarks(marks, b), {})); ok(names.every((n) => cut.includes('"' + n + '"')) && !/NaN/.test(cut), 'cut list: a bar for each');
  const usd = String(steelUsd(b, marks).data); ok((usd.match(/def Mesh/g) || []).length >= 5 && !/NaN|undefined/.test(usd), 'USD: a solid for each', (usd.match(/def Mesh/g) || []).length);
}

// ---------------------------------------------------------------------------
section('Analysis');
{
  const s = (n, custom = []) => { const p = Pr.getProfile(n, custom); return { p, s: Fm.sectionOf({ ...p, loops: Pr.outline(p, 16) }) }; };
  // published Ix, Iy (in⁴) and J: AISC Manual 16th ed. Table 1-8 (WT5x15: 9.28, 8.35, J 0.310); AISI 2002 Table I-1 (12CS4x105: 47.5, 4.27, J 0.00808) and I-4 (12ZS3.25x105: Ix2 2.18, Iy2 46.2, J 0.00769)
  for (const [n, a, b, J, tol] of [['WT5x15', 9.28, 8.35, 0.310, 0.02], ['12CS4x105', 47.5, 4.27, 0.00808, 0.01], ['12ZS3.25x105', 46.2, 2.18, 0.00769, 0.01]]) {
    const { s: q } = s(n), k = IN ** 4, got = [q.Iy / k, q.Iz / k].sort((x, y) => y - x);
    ok(Math.abs(got[0] / a - 1) < tol && Math.abs(got[1] / b - 1) < tol, n + ': moments of inertia as published', got.map((v) => v.toFixed(3)).join());
    ok(Math.abs(q.J / k / J - 1) < (n.startsWith('WT') ? 0.25 : 0.01), n + ': torsion constant', (q.J / k).toFixed(5) + ' vs ' + J);
  }
}

{
  // a cantilever of each: solved with its own section, and left "not checked" by the design checks; HP and M are checked as W
  const Fd = await load('frame/frame-design.js');
  const shape = (n, c) => { const m = make((tx) => { if (c) tx.addProfile(c); const k = tx.addMember({ type: 'column', profile: n, material: 'A36', start: [0, 0, 0], end: [0, 0, 3000] }); tx.addConnection({ type: 'baseplate', column: k }); }); const f = An.frameOf(m.state, An.ANALYSIS_DEFAULTS()), q = (f.model || f.frame).sections[0]; return { A: q.A, area: Pr.getProfile(n, m.state.profiles).area, shape: Fd.shapeOf(q) }; };
  for (const [n, c] of [['WT8x25', null], ['MC10x22', null], ['C 200 cold', C1], ['Z 200 cold', Z1]]) { const q = shape(n, c); ok(Math.abs(q.A / q.area - 1) < 0.02 && q.shape === null, n + ': in the frame with its area, with no shape for the design checks', JSON.stringify(q)); }
  ok(shape('HP10x42').shape?.bf > 250 && shape('M8x6.5').shape !== null, 'HP and M go to the design checks as I-shapes');
}

// ---------------------------------------------------------------------------
section('Clash and connections');
{
  const over = (n, c, dv) => { const m = make((tx) => { if (c) tx.addProfile(c); beam(tx, n); tx.addMember({ type: 'plate', profile: 'PL10x40', material: 'A36', start: [900, dv[0], 3000 + dv[1]], end: [1100, dv[0], 3000 + dv[1]] }); }); return Cl.clashCheck(m.state, build(m.state)).clashes.length; };
  ok(over('Tee 150', T1, [50, 0]) === 0 && over('Tee 150', T1, [0, 0]) === 1 && over('Tee 150', T1, [50, 70]) === 1, 'clash check: a plate beside a tee\'s stem is clear, one through the stem or the flange is not');
  ok(over('C 200 cold', C1, [0, 0]) === 0 && over('C 200 cold', C1, [-37, 0]) === 1 && over('Z 200 cold', Z1, [40, 60]) === 0 && over('Z 200 cold', Z1, [0, 60]) === 1, 'and inside a cold-formed channel or beside a Z there is room');
}
{
  const roof = (n, c, o = {}, params = {}) => {
    const m = make((tx) => { if (c) tx.addProfile(c); const p = Pr.getProfile(n, c ? [Pr.cleanCustom(c).profile] : []); const s = beam(tx, 'W12x26', { start: [0, 0, 3000], end: [0, 4000, 3000], position: 'top' }); const u = beam(tx, n, { start: [-1000, 2000, 3000 + p.depth / 2], end: [1000, 2000, 3000 + p.depth / 2], ...o }); tx.addConnection({ type: 'purlin', purlin: u, support: s, params }); });
    const b = build(m.state); return { m, b, c: m.state.connections[0], pr: b.problems.map((q) => q.text), clash: Cl.clashCheck(m.state, b).clashes.length };
  };
  for (const [n, c, o] of [['8CS2.5x105', null, {}], ['8CS2.5x105', null, { rotation: 180 }], ['8ZS2.25x105', null, {}], ['8ZS2.25x105', null, { rotation: 180 }], ['Z 200 cold', Z1, {}], ['MC8x18.7', null, {}]]) {
    const r = roof(n, c, o, { height: 150, edge: 60, pitch: 60 }), plate = r.b.parts.find((p) => p.conn), pu = r.b.parts.find((p) => p.profileName === n);
    ok(r.b.parts.some((p) => p.conn) && r.clash === 0 && pu.holes.length > 0, n + JSON.stringify(o) + ': a purlin cleat, clear of the section', r.clash + ' ' + r.pr.join(' | '));
    ok(pu.holes.every((h) => h.face === 'web' && Math.abs(h.y) < pu.profile.depth / 2), n + ': its holes in the web', JSON.stringify(plate?.profileName));
    ok(Pu.purlinCrossings(r.m.state).length === 1, n + ': is found as a purlin');
  }
  const high = roof('8ZS2.25x105', null, {}, { height: 200, edge: 60, pitch: 60 }); ok(high.pr.some((q) => /under the Z/.test(q)), 'a plate taller than the room under a Z\'s flange is said', high.pr.join(' | '));
  const m = make((tx) => { const s = beam(tx, 'WT8x25', { start: [0, 0, 3000], end: [0, 4000, 3000], position: 'top' }); const u = beam(tx, 'HSS4x4x1/4', { start: [-1000, 2000, 3050.8], end: [1000, 2000, 3050.8] }); tx.addConnection({ type: 'purlin', purlin: u, support: s }); });
  ok(build(m.state).problems.some((q) => /The beam under it must be/.test(q.text)), 'a tee under a purlin is refused in words');
}
{
  const gus = (n, c, dir, rot = 0) => {
    const m = make((tx) => { if (c) tx.addProfile(c); const s = tx.addMember({ type: 'column', profile: n, material: 'A36', start: [0, 0, 0], end: [0, 0, 6000], rotation: rot }); const f = dir.map((v) => v * 2500); const b = tx.addMember({ type: 'brace', profile: 'PL12x100', material: 'A36', start: [0, 0, 3000], end: [f[0], f[1], 5000] }); const pr = { ref: s }; for (let r = 0; r < 360; r += 90) { tx.updateMember(b, { rotation: r }); } tx.addConnection({ type: 'gusset', support: s, brace: b, end: 'start' }); return pr; });
    let best = null;
    for (const r of [0, 90]) { m.change('r', (tx) => tx.updateMember(m.state.members[1].id, { rotation: r })); const b = build(m.state), t = b.problems.map((q) => q.text); if (!t.some((q) => /Turn the brace/.test(q))) best = { b, t, m }; }
    return best;
  };
  const col = G.frame([0, 0, 0], [0, 0, 6000], 0), V = col.v, U = col.u, no = /Not built: a gusset joins a tee/;
  const made = (r) => r && r.b.parts.some((p) => p.role && p.conn) && !r.t.some((q) => no.test(q));
  ok(made(gus('Tee 150', T1, V)) && !made(gus('Tee 150', T1, V.map((n) => -n))) && gus('Tee 150', T1, V.map((n) => -n)).t.some((q) => no.test(q)), 'a gusset stands on the outside of a tee\'s flange, not on the edge of its stem');
  const st = gus('Tee 150', T1, U); ok(made(st) && Cl.clashCheck(st.m.state, st.b).clashes.length === 0, 'and on the side of its stem, up to it', st.t.join(' | '));
  ok(made(gus('C 200 cold', C1, U.map((n) => -n))) && !made(gus('C 200 cold', C1, U)) && !made(gus('Z 200 cold', Z1, U)), 'on the back of a cold-formed channel only, never on a Z');
  ok(made(gus('MC10x22', null, U)) && made(gus('HP10x42', null, U)), 'MC and HP take one as C and W do');
}
{
  const bp = (n, c) => { const m = make((tx) => { if (c) tx.addProfile(c); const s = tx.addMember({ type: 'column', profile: n, material: 'A36', start: [0, 0, 0], end: [0, 0, 3000] }); tx.addConnection({ type: 'baseplate', column: s, params: { stiffeners: 2 } }); }); const b = build(m.state); return { n: b.parts.length, t: b.problems.map((q) => q.text).join(' | ') }; };
  ok(/No stiffeners on Tee 150/.test(bp('Tee 150', T1).t) && bp('Tee 150', T1).n === 2 && /No stiffeners on C 200/.test(bp('C 200 cold', C1).t) && bp('HP10x42').n === 4 && bp('MC10x22').n >= 3, 'a base plate goes under each; stiffeners only where there is a flange and web for them', bp('MC10x22').t + bp('MC10x22').n);
  const tab = (n) => { const m = make((tx) => { const c = tx.addMember({ type: 'column', profile: 'HP12x53', material: 'A36', start: [0, 0, 0], end: [0, 0, 6000] }); const b = beam(tx, n, { start: [0, 0, 3000], end: [3000, 0, 3000], position: 'middle' }); tx.addConnection({ type: 'sheartab', column: c, beam: b, end: 'start' }); }); const b = build(m.state); return b.problems.filter((q) => q.hard).map((q) => q.text).join() || String(b.parts.length); };
  ok(tab('MC10x22') === tab('C10x15.3') && Number(tab('MC10x22')) > 2, 'a shear tab takes an MC beam as it takes a C, on an HP column', tab('MC10x22'));
  ok(/need an I-shape or channel beam/.test(tab('WT8x25')) && /need an I-shape or channel beam/.test(tab('8ZS2.25x105')), 'and refuses a tee or a Z in words', tab('WT8x25'));
}

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
