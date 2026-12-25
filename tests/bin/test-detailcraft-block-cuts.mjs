#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0
 * test-detailcraft-block-cuts.mjs — cuts of any shape (block-cut.js): notches, copes at an angle in plan, corners, openings, flat cuts at two angles, the hole
 * under a branch, on every section: the surface left is closed and is the same steel by three ways of working it out, a cut turned over or mirrored is
 * the same cut, what a file may hold is checked, and every output has it.
 * Run: node bin/test-detailcraft-block-cuts.mjs. Exit 0 = pass.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const APP = process.env.DETAILCRAFT_APP || path.join(ROOT, 'public_html/assets/apps/detailcraft/dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href);
const strings = JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8'));
(await load('i18n.js')).init({ strings });
const [Q, K, P, G, Step, SS, Solid, Shape, Tube, NcF, Nc, Pl] = await Promise.all(['part-cuts.js', 'block-cut.js', 'profiles.js', 'geom.js', 'step-part.js', 'step-solid.js', 'solidview.js', 'nc-shape.js', 'nc-tube.js', 'nc-file.js', 'nc1.js', 'plate.js'].map(load));
let pass = 0, fail = 0;
const ok = (c, name, extra = '') => { if (c) pass++; else { fail++; console.log('  FAIL ' + name + (extra !== '' ? ': ' + extra : '')); } };
const near = (a, b, tol, name) => ok(Math.abs(a - b) <= tol, name, a + ' is not ' + b);
const same = (a, b, name) => ok(JSON.stringify(a) === JSON.stringify(b), name, JSON.stringify(a) + ' is not ' + JSON.stringify(b));

/** A closed surface's volume, and what is left of its area vectors (none, when it is closed). */
function measure(part) {
  const S = Q.shellOf(part), open = [0, 0, 0]; let v = 0;
  const tri = (a, b, c) => { const n = G.cross(G.sub(b, a), G.sub(c, a)); v += G.dot(a, n) / 6; n.forEach((q, i) => { open[i] += q; }); };
  for (const s of S.sides) for (const q of Q.sideTriangles(s)) tri(...q);
  for (const c of S.caps) for (const l of c.loops) for (let i = 1; i + 1 < l.length; i++) if (c.dir > 0) tri(l[0], l[i], l[i + 1]); else tri(l[0], l[i + 1], l[i]);
  return { v, open: Math.max(...open.map(Math.abs)) };
}
const area = (loops) => loops.reduce((s, l, k) => s + (k ? -1 : 1) * Math.abs(l.reduce((t, p, i) => { const q = l[(i + 1) % l.length]; return t + p[0] * q[1] - q[0] * p[1]; }, 0)) / 2, 0);
const bare = (profile, cuts, more = {}) => ({ id: 'p', type: 'beam', profile, profileName: profile.name, material: 'A36', length: 1000, cuts, holes: [], voff: 0, endCuts: null, frame: { o: [0, 0, 0], x: [1, 0, 0], u: [0, 1, 0], v: [0, 0, 1], len: 1000 }, ...more });
const make = (f, p) => { const r = K.blockOf(f, p); if (!r.cut) console.log('  no cut', JSON.stringify(f), p.name, r.error); return r.cut; };
const NAMES = { I: 'W10X22', C: 'C8X11.5', L: 'L4X4X1/4', T: 'WT5X11', RHS: 'HSS6X4X1/4', CHS: 'HSS6.625X0.280' };
const SECTIONS = Object.entries(NAMES).map(([k, n]) => [k, P.getProfile(n)]);
for (const [k, sizes] of [['LC', { d: 200, bf: 70, c: 20, t: 2, ri: 3 }], ['Z', { d: 200, bf: 70, c: 20, t: 2, ri: 3 }]]) SECTIONS.push([k, P.getProfile(k + '200', [P.cleanCustom({ name: k + '200', kind: k, ...sizes, lipA: 90 }).profile])]);

/** Is there steel at (u, v) of the section at x? */
const steel = (part, x, u, v) => Q.sectionAt(part, x).some((g) => Pl.inPolygon([u, v], g[0]) && !g.slice(1).some((h) => Pl.inPolygon([u, v], h)));
/** The outlines of an NC file against the steel itself, tried at many places of every wall. */
const refused = [];
function ncAgrees(part, what) {
  const p = part.profile, round = p.kind === 'CHS', S = round ? Tube.unrolled(part) : Shape.shapeOf(part, { move: true }); if (K.cutFault(part)) { ok(!!S.why, what + ': nothing left somewhere, refused'); return; } if (S.key === 'carve-part') { refused.push(what); return; } if (S.why) { ok(false, what + ': outlines', S.why); return; }
  let bad = 0, n = 0; const inn = (c, q) => Pl.inPolygon(q, Pl.tessellate(c.pts)) && !c.inner.some((l) => Pl.inPolygon(q, Pl.tessellate(l)));
  const edge = (c, q) => [c.pts, ...c.inner].some((l) => { const w = Pl.tessellate(l); return w.some((a, i) => { const b = w[(i + 1) % w.length], d = [b[0] - a[0], b[1] - a[1]], L2 = d[0] ** 2 + d[1] ** 2 || 1, k = Math.max(0, Math.min(1, ((q[0] - a[0]) * d[0] + (q[1] - a[1]) * d[1]) / L2)); return Math.hypot(q[0] - a[0] - d[0] * k, q[1] - a[1] - d[1] * k) < (round ? 6 : 1.2) + (c.lean ? 12 : 0); }); });
  for (let x = 3.3; x < part.length; x += part.length / 97) {
    if (round) { for (let a = 0.03; a < 6.28; a += 0.11) { const u = -(p.D / 2 - 0.3) * Math.cos(a), v = (p.D / 2 - 0.3) * Math.sin(a), y = S.yAt(u, v), c = S.contours[0], q = [x - S.x0, y]; if (edge(c, q)) continue; n++; if (inn(c, q) !== steel(part, x, u, v)) bad++; } continue; }
    for (const F of Shape.facesOf(p)) { const c = S.contours.find((k) => k.face === F.face), bend = p.kind === 'RHS' ? p.ro + 1 : p.kind === 'L' ? p.t + 1 : (p.tf || 0) + (p.r || 0) + 1; for (let k = 0.5; k < 14; k++) { const y = F.w * k / 14; if (F.web && p.kind !== 'T' ? y < bend || y > F.w - bend : p.kind === 'RHS' ? y < bend || y > F.w - bend : p.kind === 'T' && F.web ? y < bend : false) continue; const at = F.at(y), q = [x - S.x0, y]; if (edge(c, q)) continue; const into = p.kind === 'I' && F.web || p.kind === 'T' && F.web ? [0, 0] : [Math.abs(Math.abs(at[0]) - p.width / 2) < 1e-6 && (F.face === 'v' || F.face === 'h' || p.kind === 'L' && F.face === 'u') && p.kind !== 'T' && !(p.kind === 'L' && F.face === 'v') ? -Math.sign(at[0]) * 0.3 : 0, 0]; if (!into[0] && !(p.kind === 'I' && F.web || p.kind === 'T' && F.web)) into[1] = -Math.sign(at[1]) * 0.3; n++; if (inn(c, q) !== steel(part, x, at[0] + into[0], at[1] + into[1])) bad++; } }
  }
  ok(n > 300 && bad === 0, what + ': NC outlines are the steel', bad + ' of ' + n);
  const f = NcF.ncFile(part, { order: '1', mark: 'B1', count: 1 }); if (f.why) { ok(false, what + ': NC file', f.why); return; }
  const back = Nc.readNc1(f.text); ok(!back.error && !back.why, what + ': read back');
}
for (const [kind, p] of SECTIONS) {
  if (!p) { ok(false, 'a section of kind ' + kind); continue; }
  const H = p.depth, W = p.width, A = area(p.loops);
  const sets = {
    'a notch from the top': [{ form: 'notch', end: 'start', look: 'u', edge: 'high', length: 100, depth: H * 0.3 }],
    'a sloped notch with a radius': [{ form: 'notch', end: 'end', look: 'u', edge: 'low', length: 150, depth: H * 0.2, depthIn: H * 0.4, r: 10 }],
    'a notch from the side': [{ form: 'notch', end: 'end', look: 'v', edge: 'high', length: 80, depth: W * 0.4 }],
    'a cope at an angle in plan': [{ form: 'skewed', end: 'start', look: 'v', long: 200, short: 60, side: '+', deep: H * 0.3 }],
    'a corner': [{ form: 'corner', end: 'end', look: 'v', edge: 'low', along: 90, across: W * 0.45 }],
    'an opening': [{ form: 'opening', look: 'u', x: 500, y: H * 0.5, length: 120, width: H * 0.3, r: 12 }],
    'an outline': [{ form: 'outline', look: 'v', pts: [[300, W * 0.3], [420, -5], [420, W * 0.6], [360, W * 0.45], [300, W * 0.6]], side: '-', deep: H * 0.25 }],
    'a flat cut at two angles': [{ form: 'plane', end: 'start', web: 30, flange: -40, reach: 90 }],
    'three that meet': [{ form: 'notch', end: 'start', look: 'u', edge: 'high', length: 100, depth: H * 0.3 }, { form: 'notch', end: 'start', look: 'v', edge: 'low', length: 60, depth: W * 0.3 }, { form: 'plane', end: 'start', web: -20, flange: 0, reach: 20 }],
  };
  for (const [name, forms] of Object.entries(sets)) {
    const cuts = forms.map((f) => make(f, p)); if (cuts.some((c) => !c)) { ok(false, kind + ': ' + name); continue; }
    const part = bare(p, cuts), m = measure(part), gone = Q.removedVolume(part), what = kind + ', ' + name;
    ok(m.open < (kind === 'CHS' && cuts.length > 1 ? 15 : 1), what + ': closed', m.open);
    near(m.v, A * 1000 - gone, 2 + gone * 2e-3, what + ': the surface and the weight agree');
    const made = Step.partSolid(part), v = SS.volumeOf(made.facets);
    const whole = SS.volumeOf(Step.partSolid(bare(p, [])).facets), ratio = whole / (A * 1000);
    near(whole - v, gone * ratio, 40 + gone * (kind === 'CHS' ? 0.02 : 0.03), what + ': the true solid too');
    ok(gone > 10, what + ': something is gone', gone);
    if (kind !== 'LC' && kind !== 'Z') ncAgrees(part, what);
    try { const B = Step.partBrep(part); ok(!B.flat, what + ': true faces'); ok(B.brep.solids.length === 1, what + ': one piece', B.brep.solids.length); } catch (e) { ok(false, what + ': a solid', e.message); }
  }
}
// ---- through a model ----
const [M, B, Mk, Net, Ifc, IfcIn, Rb, W, Shop, Small, End, Tr, Clip, Older, Usd, Drw, Live] = await Promise.all(['model.js', 'build.js', 'marks.js', 'net-weight.js', 'ifc.js', 'ifc-import.js', 'rebar.js', 'ifc/api.js', 'shop.js', 'small-part.js', 'end-cut.js', 'transform.js', 'clipboard.js', 'older-copy.js', 'usd-detailcraft.js', 'drawings.js', 'live.js'].map(load));
void Small;
const model = (f) => { const m = new M.Model(); m.change('x', f); return m; };
const LIP = [P.cleanCustom({ name: 'LC200', kind: 'LC', d: 200, bf: 70, c: 20, t: 2, ri: 3 }).profile];
const all = (name) => { const p = P.getProfile(name, LIP), H = p.depth, W = p.width; return [{ form: 'notch', end: 'start', look: 'u', edge: 'high', length: 100, depth: Math.round(H * 0.3), r: 10 }, { form: 'corner', end: 'end', look: 'v', edge: 'low', along: 60, across: Math.round(W * 0.4) }, { form: 'opening', look: 'u', x: 700, y: Math.round(H * 0.4), length: 80, width: Math.round(H * 0.25), side: '-', deep: 0 }].map((f) => make(f, p)); };
const names = [...Object.values(NAMES), 'LC200'];
const big = model((tx) => { tx.addProfile(LIP[0]); names.forEach((n, i) => { const a = tx.addMember({ type: 'beam', profile: n, start: [0, i * 1000, 3000], end: [1500, i * 1000, 3000 + i * 50] }); for (const c of all(n)) tx.addCut(a, c); }); });
{
  const text = big.toJSON(); same(JSON.parse(text).version, 16, 'file version 16'); const re = new M.Model(); re.load(text); same(re.state.members.map((m) => m.cuts), big.state.members.map((m) => m.cuts), 'read again as it was'); same(re.toJSON(), text, 'and written the same');
  const plain = model((tx) => { const a = tx.addMember({ type: 'beam', profile: 'W10X22', start: [0, 0, 0], end: [2000, 0, 0] }); tx.addCut(a, { kind: 'cope', end: 'start', side: 'top', length: 80, depth: 40 }); }); ok(JSON.parse(plain.toJSON()).version < 15, 'a model without them is written as before'); ok(Live.SCHEMA >= 12, 'live sharing 12');
  const built = B.build(big.state); same(built.problems.map((q) => q.text), [], 'nothing to say'); ok(/16|cannot read notches/.test(Older.olderModel(big, { built, marks: Mk.markParts(built) }).why || ''), 'no copy for 0.10, and why');
  // what a file may hold
  for (const [bad, what] of [[{ kind: 'block', look: 'u', side: '', pts: [[0, 0], [10, 0]], x: 5 }, 'two points'], [{ kind: 'block', look: 'u', side: '', pts: [[0, 0], [100, 0], [0, 50], [100, 50]], x: 5 }, 'lines that cross'], [{ kind: 'block', look: 'u', side: '', pts: Array.from({ length: 60 }, (_, k) => [100 * Math.cos(k / 10), 100 * Math.sin(k / 10)]), x: 5 }, 'too many points'], [{ kind: 'block', look: 'w', side: '', pts: [[0, 0], [100, 0], [100, 50]], x: 5 }, 'an unknown side'], [{ kind: 'block', look: 'u', side: '', pts: [[0, 0], [100, 0], [100, NaN]], x: 5 }, 'no number'], [{ kind: 'block', look: 'u', side: '', pts: [[5, 0], [100, 0], [100, 50]], end: 'start' }, 'not at the end'], [{ kind: 'block', look: 'u', side: '', pts: [[0, 0, 80], [100, 0], [100, 50], [0, 50]], x: 0 }, 'a radius with no room'], [{ kind: 'plane', end: 'start', web: 0, flange: 0, reach: 10 }, 'a square plane'], [{ kind: 'plane', end: 'start', web: 89, flange: 0, reach: 10 }, 'too flat a plane'], [{ kind: 'bore', d: 0, x: 5, at: 0 }, 'a hole of 0'], [{ kind: 'bore', d: 50, x: 5, at: 0, angle: 5 }, 'too flat a hole']]) same(Q.cleanPartCut(bad), null, 'left out: ' + what);
  const file = JSON.parse(text); file.members[0].cuts.push({ id: 999001, kind: 'block', look: 'u', side: '', pts: 'x' }, { id: 999002, kind: '<img>', pts: [] }); const dirty = new M.Model(); dirty.load(JSON.stringify(file)); same(dirty.state.members[0].cuts.length, 3, 'what is wrong in a file is left out');
  // undo
  const id = big.state.members[0].id, n = big.state.members[0].cuts.length; big.change('off', (tx) => tx.removeCut(id, big.state.members[0].cuts[0].id)); same(big.state.members[0].cuts.length, n - 1, 'removed'); big.undo(); same(big.state.members[0].cuts.length, n, 'and back');
  // weights and marks
  for (const p of built.parts) { near(p.weight - Net.netWeight(p), Q.removedVolume(p) * P.STEEL_DENSITY * 1e-9, 0.02, p.profileName + ': the net weight is less by the cuts'); }
}
{   // the mark: the same piece however it is turned, another for another cut, the left hand kept from the right one
  const f = (o) => make({ form: 'notch', end: 'start', look: 'u', edge: 'high', length: 100, depth: 60, ...o }, P.getProfile('W10X22')), one = (tx, y, cuts, turn) => { const a = tx.addMember({ type: 'beam', profile: 'W10X22', start: turn ? [2000, y, 0] : [0, y, 0], end: turn ? [0, y, 0] : [2000, y, 0] }); for (const c of cuts) tx.addCut(a, c); };
  const side = (o) => make({ form: 'corner', end: 'start', look: 'v', edge: 'high', along: 60, across: 40, side: '+', deep: 50, ...o }, P.getProfile('W10X22')), L = 2000;
  const m = model((tx) => { one(tx, 0, [f()]); one(tx, 1, [f({ end: 'end' })], true); one(tx, 2, [f({ length: 103 })]); one(tx, 3, [f({ edge: 'low' })]); one(tx, 4, []); one(tx, 5, [side()]); one(tx, 6, [side({ edge: 'low' })]); one(tx, 7, [Q.turnPartCut(side(), { L, rev: true, fu: true, fv: false })]); });
  const k = Mk.markParts(B.build(m.state)), mk = m.state.members.map((q) => k.partMark.get(q.id));
  ok(mk[0] === mk[1] && mk[0] === mk[3], 'one mark for a beam turned round or over', mk.join()); ok(mk[2] !== mk[0] && mk[4] !== mk[0], 'another for another cut', mk.join()); ok(mk[5] !== mk[6], 'left hand and right hand apart', mk.join()); ok(mk[5] === mk[7], 'the same one turned about itself', mk.join());
}
{   // turned over in every way it is the same cut: a point is gone here when the turned point is gone there
  for (const [kind, p] of SECTIONS) for (const f of [{ form: 'notch', end: 'start', look: 'u', edge: 'high', length: 100, depth: 30, depthIn: 50 }, { form: 'skewed', end: 'end', look: 'v', long: 150, short: 40, side: '+', deep: 30 }, { form: 'outline', look: 'v', side: '-', deep: 25, pts: [[300, 30], [420, 5], [420, 50]] }, { form: 'plane', end: 'start', web: 25, flange: 35, reach: 60 }, ...(kind === 'CHS' ? [{ bore: { kind: 'bore', d: 60, x: 300, at: 40, angle: 60, offset: 12 } }] : [])]) {
    const c = f.bore ? Q.cleanPartCut(f.bore) : make(f, p), a = bare(p, [c]);
    for (const [rev, fu, fv] of [[true, true, false], [false, true, true], [true, false, true], [false, true, false], [true, false, false]]) {
      const b = bare(p, [Q.turnPartCut(c, { L: 1000, rev, fu, fv })]); let bad = 0, hit = 0;
      for (let x = 7; x < 1000; x += 31) for (let u = -0.49; u < 0.5; u += 0.14) for (let v = -0.49; v < 0.5; v += 0.14) { const g = Q.inSlot(a, x, u * p.width, v * p.depth), h = Q.inSlot(b, rev ? 1000 - x : x, (fu ? -1 : 1) * u * p.width, (fv ? -1 : 1) * v * p.depth); if (g) hit++; if (!!g !== !!h) bad++; }
      ok(hit > 0 && !bad, kind + ' ' + (f.form || 'bore') + ' turned ' + [rev, fu, fv].map(Number).join(''), bad + ' of ' + hit);
    }
  }
}
{   // copy and mirror
  const id = big.state.members[2].id, was = big.state.members[2].cuts.map(({ id: _i, ...c }) => c); big.change('paste', (tx) => Clip.pasteInto(tx, Clip.readClip(JSON.parse(JSON.stringify(Clip.copyClip(big.state, [{ kind: 'member', id }]).clip))), [0, 9000, 0])); same(big.state.members.at(-1).cuts.map(({ id: _i, ...c }) => c), was, 'copied with it'); big.undo();
}
{   // IFC out and back in
  const api = new W.IfcAPI(); await api.Init(); const built = B.build(big.state), text = Ifc.writeIfc(big.state, built, Object.assign(Mk.markParts(built), { footingMark: new Map() }), Rb.bendingSchedule([]), { now: new Date('2026-12-13T00:00:00Z') });
  same((text.match(/IFCOPENINGELEMENT\([^;]*'Cut'/g) || []).length, 3 * names.length, 'an opening for each cut'); ok(!/[(,]-?(NaN|undefined)/.test(text), 'no number missing');
  const r = await IfcIn.importIfc(W, api, new TextEncoder().encode(text)), b2 = B.build(r.state), say = (p) => Q.slotsOf(p).map((c) => c.kind + JSON.stringify(Q.cutForm(c, (v, step = 0.1) => Math.round(v / step) * step + 0))).sort();
  built.parts.forEach((p, i) => { same(say(b2.parts[i]), say(p), p.profileName + ': read back, the same cuts'); near(Net.netWeight(b2.parts[i]), Net.netWeight(p), 0.05, p.profileName + ': the same net weight'); });
  // the words beside an opening that is another one are not believed
  const lie = text.replace(/'\{"kind":"block","look":"u","side":"-"[^']*'/g, (q) => q.replace('"x":700', '"x":500')); ok(lie !== text, 'changed'); const r3 = await IfcIn.importIfc(W, api, new TextEncoder().encode(lie)); ok(r3.state.members.every((m) => !m.cuts.some((c) => c.kind === 'block' && c.x === 500)), 'words that do not fit the opening are not believed');
}
{   // what the lists and the other formats say of them
  const built = B.build(big.state), marks = Mk.markParts(built), [Kiss, Xo, Sp, Cm] = await Promise.all(['kiss.js', 'xch-out.js', 'nest-splice.js', 'cmp-merge.js'].map(load)); void Cm;
  const k = Kiss.kissFile(big.state, built, marks, {}), text = typeof k === 'string' ? k : k.text; ok((text.match(/^L,Copes,.*Notch at start/gm) || []).length >= 1 && !/NaN|undefined/.test(text), 'KISS has a labor line for an end notch', text.slice(0, 300));
  same(Xo.outItems(built, marks, {}).left.cuts.length > 0, true, 'SDNF and CIS/2 say which go without them');
  const p = built.parts[0], z = Sp.spliceZones(built, [p.id], 20); for (const s of Q.slotsOf(p).map((c) => Q.shapeOfCut(c, p))) ok(z.every(([a, b]) => b <= s.x0 - 19.9 || a >= s.x1 + 19.9), 'no shop splice at a cut');
}
{   // drawings
  const built = B.build(big.state), marks = Mk.markParts(built), texts = (d) => d.items.filter((q) => q.k === 'text').map((q) => q.s);
  for (const p of built.parts) { const d = Shop.shopDrawing(p, { mark: 'b1', count: 1 }), s = texts(d); ok(s.some((q) => /notch 100/.test(q)) && s.some((q) => /Opening 80/.test(q)) && s.some((q) => /cut by the outline/.test(q)), p.profileName + ': the drawing says its cuts', s.join(' ; ').slice(0, 300)); ok(['100', '660'].every((v) => s.includes(v)), p.profileName + ': and their places', s.join(' ; ').slice(0, 300)); ok(d.items.every((q) => (q.pts || [[q.x ?? 0, q.y ?? 0]]).flat().every(Number.isFinite)), p.profileName + ': no number missing'); }
  const usd = String(Usd.steelUsd(built, marks, {}).data); ok(usd.length > 5000 && !/NaN/.test(usd), 'and in USD'); void End; void Tr; void Drw; void Solid;
}
{   // a file that has no place for a cut is not written without it
  const { ncWhy } = await load('nc-file.js'), Z = P.cleanCustom({ name: 'Z200', kind: 'Z', d: 200, bf: 70, c: 20, t: 2, ri: 3, lipA: 50 }).profile, F = P.cleanCustom({ name: 'FB12x150', kind: 'FLAT', b: 150, t: 12 }).profile, all = [...LIP, Z, F], why = (prof, cut) => { const m = new M.Model(); let id; m.change('a', (tx) => { for (const q of all) tx.addProfile(q); id = tx.addMember({ type: 'beam', profile: prof, start: [0, 0, 0], end: [1800, 0, 0], position: 'middle' }); if (cut) tx.addCut(id, cut); }); return ncWhy(B.build(m.state).byId.get(id)); };
  for (const prof of ['LC200', 'Z200']) { const prf = P.getProfile(prof, all); ok(!why(prof), prof + ': plain, it has a file'); ok(/notches or openings/.test(why(prof, K.blockOf({ form: 'notch', end: 'end', look: 'u', edge: 'high', length: 90, depth: 30, r: 0 }, prf).cut)), prof + ' with a notch: refused, and why'); ok(/cope/.test(why(prof, { kind: 'cope', end: 'end', side: 'top', length: 80, depth: 30 })), prof + ' with a cope: refused'); }
  ok(!why('FB12x150') && /cope/.test(why('FB12x150', { kind: 'cope', end: 'end', side: 'top', length: 80, depth: 30 })), 'a flat bar with a cope: refused');
}
same(refused, ['RHS, a flat cut at two angles'], 'refused for a cut that stops inside a wall');
console.log((fail ? 'FAIL ' : 'ok ') + pass + ' checks' + (fail ? ', ' + fail + ' failed' : ''));
process.exit(fail ? 1 : 0);
