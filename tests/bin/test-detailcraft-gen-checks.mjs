#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-gen-checks.mjs: the steel of many forms put to the checks a shop would make: nothing runs into anything (the rules of the clash check), every bolt goes
 * through its holes, both sides of thin plates are welded, equal columns have one mark, plates are of thicknesses that are sold; and where the pieces land on a grid.
 *   node tests/bin/test-detailcraft-gen-checks.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), APP = path.join(ROOT, 'public_html/assets/apps/detailcraft/dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href), maybe = (f) => load(f).catch(() => ({}));
const I = await load('i18n.js'); I.init({ strings: JSON.parse(fs.readFileSync(path.join(APP, 'lang/en.json'), 'utf8')) }); const tr = I.t;
const { Model, starterState } = await load('model.js'), { build } = await load('build.js'), { putGen, genLosses } = await load('gen-make.js'), { buildGen, cleanRec } = await load('gen-kinds.js'), { getProfile } = await load('profiles.js'), { markParts } = await load('marks.js');
const { runNow } = await load('clash-run.js'), { DEFAULT_RULES } = await load('clash-rules.js'), { gridRead } = await load('gen-grid.js'), { gridsFromSpacings } = await load('model.js'), { planSheet } = await load('drawings.js');
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL ' + m); } };
const profileOf = (n) => getProfile(n, []), RULES = DEFAULT_RULES.filter((q) => ['steel-steel', 'bolts-steel', 'twice-steel'].includes(q.id));
const make = (rec, before = null) => { const m = new Model(starterState()); if (before) m.change('b', before); const r = m.change('g', (tx) => putGen(tx, { rec, tr })), b = build(m.state); return { m, r, b, marks: markParts(b, {}) }; };
const hits = ({ m, b, marks }) => runNow({ state: m.state, built: b, marks, rules: RULES }).items;
const clean = (what, rec, before) => {
  let x; try { x = make(rec, before); } catch (e) { ok(false, what + ': made (' + e.message + ')'); return null; }
  const h = hits(x), hard = x.b.problems.filter((p) => p.hard); ok(!h.length, `${what}: nothing runs into anything (${h.length}: ${h.slice(0, 3).map((i) => i.rule + ' ' + (i.a.name || '') + ' / ' + (i.b.name || '')).join('; ')})`); ok(!hard.length, `${what}: the program has nothing against it (${[...new Set(hard.map((p) => p.text))].slice(0, 2)})`); return x;
};
const of = (x, key) => x.m.state.members.filter((q) => new RegExp('^z\\d+:' + key + '$').test(q.gen || ''));

// ---- knees: bolts in their holes, welds on both sides, stiffeners once, plates that are sold ----
const P = { kind: 'portal', bays: '2x6000', purlin: '', girt: '' };
for (const [what, rec] of [
  ['rolled', P], ['haunch 400', { ...P, haunchD: 400 }], ['haunch 300, no base plate', { ...P, haunchD: 300, base: false }], ['two spans', { ...P, spans: '2x15000' }], ['two spans, haunches', { ...P, spans: '2x15000', haunchD: 300 }], ['one slope', { ...P, roof: 'mono' }], ['one ridge over two spans', { ...P, spans: '2x12000', roof: 'gable', haunchD: 300 }],
  ['tapered', { ...P, build: 'tapered' }], ['tapered, eave struts', { ...P, build: 'tapered', strut: 'W8x18' }], ['mitred, wide flange struts', { ...P, eave: 'mitre', strut: 'W8x18' }], ['mitred steep, channel struts', { ...P, eave: 'mitre', slope: 40, strut: 'C8x11.5' }],
  ['all of it', { kind: 'portal', bays: '3x6000', haunchD: 400, strut: 'W8x18', fly: '2', rb: '1', wb: '1', sag: 1, doors: 'R2 3000x3000', purlin: 'C8x11.5', girt: 'C8x11.5' }],
]) {
  const x = clean('portal, ' + what, rec); if (!x) continue;
  const plates = x.m.state.members.filter((q) => q.type === 'plate').map((q) => profileOf(q.profile)?.t ?? Number(/^PL([\d.]+)x/.exec(q.profile)?.[1])); ok(plates.every((t) => Math.abs(t - Math.round(t)) < 1e-6), `portal, ${what}: plates of whole millimeters (${[...new Set(plates)]})`);
}
{
  const x = make({ kind: 'portal', bays: '5x6000', haunchD: 300, strut: 'W8x18', fly: '2' }), cols = new Set(of(x, 'f\\d+\\.C\\d').map((q) => x.marks.asmMark?.get(q.id) ?? x.marks.partAsm?.get(q.id))), rafs = new Set(of(x, 'f\\d+\\.R1[ab]').map((q) => x.marks.asmMark?.get(q.id)));
  ok(cols.size <= 3 && !cols.has(undefined), 'twelve columns of a shed, both walls: three marks at most (first, middle and last frame): ' + [...cols]); ok(rafs.size <= 3 && !rafs.has(undefined), 'and twelve rafters: ' + [...rafs]);
}
{
  const x = make({ ...P, purlin: '8ZS2.75x070' }), one = of(x, 'f1\\.R1a\\.p1')[0] || x.m.state.members.find((q) => q.attach && /R1a/.test(q.gen || '') && /p/.test(q.gen.split('.').pop()));
  const cleats = x.m.state.members.filter((q) => q.name === 'Cleat'), n = (id) => x.m.state.welds.filter((w) => w.on.some((p) => p.split('.')[0] === id)).length;
  ok(cleats.length > 10 && cleats.every((q) => n(q.id) === 2), 'a cleat 6 mm thick is welded on both of its sides (' + [...new Set(cleats.map((q) => n(q.id)))] + ')'); void one;
}
{ const say = (rec) => buildGen(cleanRec({ kind: 'portal', ...rec }), { profileOf }).problems.filter((p) => p.hard).map((p) => p.code).join(); ok(say({ slope: 1 }) === 'flat-ridge' && !say({ slope: 1, haunchD: 300 }) && !say({ slope: 1, roof: 'mono' }) && !say({ slope: 1.2 }), 'a ridge too flat to be mitred is refused, and only that'); ok(!make({ ...P, slope: 1.2 }).b.problems.some((p) => p.hard), 'just over it the joint is made'); }

// ---- trusses with a small slope ----
for (const angle of [0, 90, 33]) for (const h1 of [1200, 1300, 1400]) clean(`truss 900 to ${h1}, turned ${angle}`, { kind: 'truss', shape: 'mono', span: 6000, panels: '4', h0: 900, h1, angle });

// ---- trusses whose chord bends, and ones with splices ----
const T = { kind: 'truss' }, W8 = { ...T, top: 'W8x31', bottom: 'W8x31', diag: 'L3x3x1/4', vert: 'L3x3x1/4', post: 'L3x3x1/4', joint: 'gusset' };
for (const [what, rec] of [
  ['pitched', { ...W8, shape: 'pitched', h0: 1500, h1: 2500 }], ['pitched, welded webs', { ...W8, shape: 'pitched', h0: 1500, h1: 2500, bolted: false }], ['bow', { ...W8, shape: 'bow', h0: 900, h1: 2300, span: 16000 }], ['pitched fan', { ...W8, shape: 'pitched', web: 'fan', h0: 1100, h1: 2100 }], ['steep', { ...W8, shape: 'pitched', web: 'howe', h0: 1500, h1: 4000 }],
  ['bow of tubes', { ...W8, top: 'HSS5x5x1/4', bottom: 'HSS5x5x1/4', shape: 'bow', web: 'warren', h0: 900, h1: 2300, span: 16000 }], ['row, turned, with splices', { ...W8, shape: 'pitched', h0: 1500, h1: 2500, angle: 37, rows: '3000', splitTop: '3 6', splitBottom: '3 6' }], ['bow of channels', { ...W8, top: 'C8x11.5', bottom: 'C8x11.5', diag: 'C4x5.4', vert: 'C4x5.4', post: 'C4x5.4', shape: 'bow', h0: 900, h1: 2300, span: 16000 }],
  ['bow of welded tubes, spliced', { ...T, shape: 'bow', h0: 0, h1: 3000, span: 16000, splitTop: '2', splitBottom: '3' }],
]) clean('truss, ' + what, rec);
for (const p of ['WT4x9', 'WT5x11', 'WT7x24', 'WT9x30']) for (const w of ['L2x2x1/4', '2L2x2x1/4x3/8']) {
  const x = clean(`chords ${p}, webs ${w}`, { ...T, top: p, bottom: p, vert: w, diag: w, post: w, joint: 'gusset' }); if (!x) continue; const ts = [...new Set(x.m.state.members.filter((q) => q.name === 'Gusset').map((q) => q.profile.split('x')[0]))];
  ok(ts.length && ts.every((q) => /^PL(6|8|10|12)$/.test(q)) && !x.r.notes.length, `chords ${p}, webs ${w}: plates that are sold, every weld put in (${ts} ${x.r.notes})`);
}
{ const x = make({ ...T, shape: 'bow', h0: 800, h1: 3000, span: 16000, splitTop: '2 7', splitBottom: '3 6' }), [a, b] = [of(x, 'T2')[0], of(x, 'T3')[0]], d = (m) => (m.end[2] - m.start[2]) / (m.end[0] - m.start[0]); ok(Math.abs(d(a) - d(b)) < 0.004, 'a bow is straight from panel point to panel point also past a splice'); }
{ const soft = (rec) => make(rec).b.problems.map((p) => p.text); ok(!soft({ ...W8, bolted: false }).some((q) => /fillet/.test(q)), 'the fillets of thin webs are no bigger than their edge takes'); ok(!soft({ ...T, shape: 'pitched', h0: 0, h1: 2500, web: 'warren', panels: '4', span: 8435, top: 'Pipe5STD', bottom: 'Pipe5STD', diag: 'Pipe2STD', vert: 'Pipe2STD', post: 'Pipe2STD' }).length, 'a tube on one of its own size is not wider than it'); }

// ---- ends joined to the columns that stand there ----
const col = (profile, x, y, rotation = 0, h = 6000) => (tx) => tx.addMember({ type: 'column', profile, material: 'A992', start: [x, y, 0], end: [x, y, h], rotation, position: 'middle' }), all = (...f) => (tx) => f.forEach((q) => q(tx));
const AUTO = { ...T, ends: 'auto', origin: [0, 0, 3000] }, L2 = { top: '2L4x4x3/8x3/8', bottom: '2L4x4x3/8x3/8', vert: '2L2x2x1/4x3/8', diag: '2L2x2x1/4x3/8', post: '2L2x2x1/4x3/8', joint: 'gusset' }, WT = { top: 'WT6x20', bottom: 'WT6x20', vert: 'L2x2x1/4', diag: '2L2x2x1/4x3/8', post: '2L2x2x1/4x3/8', joint: 'gusset' };
for (const [cn, turn] of [['W14x48', 0], ['W14x48', 90], ['HSS8x8x3/8', 0]]) for (const [what, rec] of Object.entries({ tubes: {}, 'wide flanges': { ...W8 }, channels: { top: 'C8x11.5', bottom: 'C8x11.5' }, tees: WT, 'double angles': L2, 'one slope': { shape: 'mono', h0: 1500, h1: 2300 }, 'four bolts': { endN: 4 }, pipes: { top: 'Pipe5STD', bottom: 'Pipe5STD', vert: 'Pipe2STD', diag: 'Pipe2STD', post: 'Pipe2STD' } })) {
  const x = clean(`${what} to ${cn} turned ${turn}`, { ...AUTO, ...rec, ends: 'auto' }, all(col(cn, 0, 0, turn), col(cn, 12000, 0, turn))); if (!x) continue;
  const fins = x.m.state.members.filter((q) => q.name === 'Fin plate'), cols = x.m.state.members.filter((q) => q.type === 'column').map((q) => q.id), W = x.m.state.welds, B = x.m.state.bolts;
  ok(fins.length === 4 && fins.every((f) => cols.includes(f.attach) && W.some((w) => w.on.includes(f.id) && w.on.includes(f.attach))) && B.length >= 4 * (rec.endN || 2) && !x.r.notes.length, `${what} to ${cn} turned ${turn}: four fins welded on the columns, ${B.length} bolts, nothing to add (${x.r.notes})`);
}
{
  const x = make({ ...AUTO, angle: 90, rows: '3000' }, all(col('W14x48', 0, 0, 90), col('W14x48', 0, 12000, 90), col('W14x48', -3000, 0, 90))); ok(x.r.notes.length === 1 && /-3000, 12000/.test(x.r.notes[0]), 'a column that is not there is told with its place: ' + x.r.notes);
  const y = make(AUTO, all(col('W14x48', 0, 0, 30), col('W14x48', 12000, 0, 0, 4000))); ok(y.r.notes.some((n) => /askew/.test(n)) && y.r.notes.some((n) => /does not reach/.test(n)), 'a column askew and one too low too');
  const { m, r } = make(AUTO, all(col('W14x48', 0, 0), col('W14x48', 12000, 0))), s = JSON.stringify(m.state.members), q = m.change('g', (tx) => putGen(tx, { id: r.id, rec: m.gen(r.id).rec, tr, keep: true })); ok(!q.added && !q.removed && JSON.stringify(m.state.members) === s, 'made again it is the same');
  const { dropGen } = await load('gen-make.js'), Tf = await load('transform.js'), ids = m.state.members.filter((z) => z.gen).map((z) => ({ kind: 'member', id: z.id }));
  const far = m.change('m', (tx) => Tf.transformRefs(tx, tx.s, ids, Tf.moveXf(0, 5000, 0))), fins = () => m.state.members.filter((z) => z.name === 'Fin plate'); ok(far.notes.some((n) => n.key === 'gen.note.unbolted' && n.n === 8) && fins().every((z) => !z.attach) && !build(m.state).problems.some((p) => p.hard), 'moved away from its columns, the welds to them come out and it is said ' + JSON.stringify(far.notes) + fins().map((z) => z.attach) + build(m.state).problems.filter((p) => p.hard).map((p) => p.text).slice(0, 2)); const lost = genLosses(m.state, m.gen(r.id)); ok(!lost.changed.length && !lost.gone.length, 'and that is not taken for a change by hand (' + JSON.stringify([...lost.changed, ...lost.gone].slice(0, 2)) + ')');
  m.change('m', (tx) => Tf.transformRefs(tx, tx.s, ids, Tf.moveXf(0, -5000, 0))); m.change('g', (tx) => putGen(tx, { id: r.id, rec: m.gen(r.id).rec, tr, keep: true })); ok(fins().every((z) => z.attach) && !hits({ m, b: build(m.state), marks: markParts(build(m.state), {}) }).length, 'back and made again, it is joined again');
  m.change('d', (tx) => dropGen(tx, r.id)); ok(m.state.members.length === 2 && !m.state.welds?.length && !m.state.bolts?.length, 'deleted, the columns stay and nothing of it is left on them');
}

// ---- bearing plates ----
const beam = (profile, d, top, a = [0, -2000], b = [0, 2000]) => (tx) => tx.addMember({ type: 'beam', profile, material: 'A992', start: [...a, top - d / 2], end: [...b, top - d / 2], rotation: 0, position: 'middle' });
{
  const S = { ...T, bear: 'bottom' }, under = -(63.5 + 12), x = clean('bearing plates on wide flanges', S, all(beam('W12x26', 310.4, under), beam('W12x26', 310.4, under, [12000, -2000], [12000, 2000]))); ok(x && x.m.state.bolts.length === 8 && !x.r.notes.length, 'both plates bolted with the sizes it starts with: ' + x?.m.state.bolts?.length + ' ' + x?.r.notes);
  const say = (...a) => make(...a).r.notes.join(' '); ok(/50/.test(say(S, beam('W12x26', 310.4, under - 50))) && /W12x26/.test(say(S, beam('W12x26', 310.4, under - 50))), 'a beam 50 mm too low is told as that'); ok(/HSS8x8x3\/8.*tube/.test(say(S, beam('HSS8x8x3/8', 203.2, under))), 'no bolts into a tube'); ok(/web/.test(say({ ...S, seatX: 40 }, beam('W12x26', 310.4, under))), 'nor into the web of the beam, and it says what fits');
  const hard = (rec) => buildGen(cleanRec(rec), { profileOf }).problems.filter((p) => p.hard); ok(hard({ ...S, seatG: 90, seatW: 150 })[0]?.code === 'seat-chord' && hard({ ...S, seatG: 90, seatW: 150 })[0].fills.g === '180', 'bolts under the chord are refused, with the least that works');
}

// ---- spiral stairs: balusters, rail, cap ----
for (const [what, rec] of Object.entries({ 'as it starts': {}, 'step 27.5, three to a tread': { step: 27.5, per: 3 }, 'the other hand': { step: 27.5, per: 3, hand: -1 }, 'step 20': { step: 20, per: 3 }, 'pans in a stringer': { step: 36, per: 4, stringer: true, tread: 'pan' }, 'narrow, in a stringer': { step: 36, per: 4, stringer: true, R: 1100 }, 'narrower': { step: 45, per: 4, stringer: true, R: 900 } })) {
  const x = clean('spiral, ' + what, { kind: 'spiral', ...rec }); if (!x) continue; ok(!x.r.notes.length, `spiral, ${what}: every weld is put in (${x.r.notes})`);
  const cap = x.m.state.members.find((q) => q.name === 'Cap plate'), post = of(x, 'post')[0]; ok(cap && Number(cap.profile.split('x')[1]) > profileOf(post.profile).D && x.m.state.welds.some((w) => w.on.includes(cap.id) && w.on.includes(post.id)), `spiral, ${what}: the cap covers the post and is welded to it (${cap?.profile})`);
}

// ---- the round bars a form brings ----
{
  const x = make({ ...P, purlin: '8CS2.5x070', sag: 1, sagD: 17 }), { dropGen } = await load('gen-make.js'), has = () => x.m.state.profiles.map((p) => p.name).join(); ok(has() === 'ROD 17', 'its rods have a section'); x.m.change('g', (tx) => putGen(tx, { id: x.r.id, rec: { ...x.m.gen(x.r.id).rec, sagD: 19 }, tr, keep: true })); ok(has() === 'ROD 19', 'of another size, the first one goes: ' + has());
  x.m.change('d', (tx) => dropGen(tx, x.r.id)); ok(!has(), 'deleted, it goes with them: ' + has());
  { const y = make({ ...P, purlin: '8CS2.5x070', sag: 1, sagD: 17 }), { Model } = await load('model.js'), back = new Model(); back.load(y.m.toJSON()); ok(JSON.stringify(back.state.gens) === JSON.stringify(y.m.state.gens) && back.state.gens[0].sections?.join() === 'ROD 17', 'saved and opened, a form still knows the section it brought'); back.change('g', (tx) => dropGen(tx, back.state.gens[0].id, true)); ok(!back.state.profiles?.length, 'and it goes with the steel: ' + (back.state.profiles || []).map((p) => p.name)); }
  {   // the section of a form's rods with another name and size: the form still knows its rods, and the section is the person's from then on
    const y = make({ ...P, purlin: '8CS2.5x070', sag: 1, sagD: 17 }), { genLosses } = await load('gen-make.js'), gen = () => y.m.state.gens[0], rods = () => y.m.state.members.filter((q) => q.profile === 'Our rod').length;
    y.m.change('p', (tx) => tx.updateProfile('ROD 17', { name: 'Our rod', kind: y.m.state.profiles[0].kind, D: 18, t: y.m.state.profiles[0].t })); const l = genLosses(y.m.state, gen());
    ok(rods() > 0 && !l.changed.length && !l.gone.length && !gen().sections, 'renamed: its rods follow, and none counts as changed by hand: ' + JSON.stringify([rods(), l.changed.slice(0, 2), l.gone.length, gen().sections]));
    let said = ''; try { y.m.change('r', (tx) => tx.removeProfile('Our rod')); } catch (e) { said = e.message; } ok(/used by \d+ members/.test(said), 'and it cannot be removed while they use it: ' + said);
  }
  const X = await load('xch-in.js'), table = X.sectionTable([{ kind: 'member', section: 'ROD 16', start: [0, 0, 0], end: [1000, 0, 0] }, { kind: 'member', section: 'ROD 1x', start: [0, 0, 0], end: [1000, 0, 0] }], []), rod = table.find((r) => r.name === 'ROD 16'); ok(rod.to === 'ROD 16' && rod.own?.D === 16 && table.find((r) => r.name === 'ROD 1x').how === 'none', 'and a file that names one brings it back');
}

// ---- on a grid ----
{
  const m = new Model(starterState()); m.change('g', (tx) => tx.setGrids(gridsFromSpacings('1 2 3 4 5 6', '6000 6000 6000 6000 7000', 'A B', '18000')));
  for (const on of [':x', ':y']) {
    const r = gridRead(m.state, on), lines = on === ':y' ? m.state.grids.x : m.state.grids.y; const rec = cleanRec({ kind: 'portal', ...r, on, ...(on === ':y' ? { doors: 'L2 3000x3000', girt: 'C8x11.5' } : {}) }), res = buildGen(rec, { profileOf }), a = rec.angle * Math.PI / 180;
    const at = res.lines.y.map((y) => (on === ':y' ? rec.origin[0] - Math.sin(a) * y : rec.origin[1] + Math.cos(a) * y)); ok(at.every((v, i) => Math.abs(v - lines[i].at) < 0.01), on + ': the first bay of the form is the first of the grid (' + at.map(Math.round) + ')');
    if (on === ':y') { const jambs = res.members.filter((q) => q.name === 'gen.name.jamb'); ok(jambs.length === 2 && jambs.every((q) => q.start[0] > 6000 && q.start[0] < 12000), 'a door in bay 2 is between lines 2 and 3 (' + jambs.map((q) => q.start[0]) + ')'); }
  }
  const N = await maybe('gen-names.js'); if (N.namesOf) {
    const r = gridRead(m.state, ':y'), q = m.change('p', (tx) => putGen(tx, { rec: { kind: 'portal', ...r, on: ':y', doors: 'L2 3000x3000', girt: 'C8x11.5' }, tr })), rec = m.gen(q.id).rec, l = N.namesOf(m.state, rec, q), d = N.doorsAt(m.state, rec, q);
    ok(l.filter((z) => z.kind === 'bay').map((z) => z.text).join() === '1,2,3,4,5' && l.filter((z) => z.kind === 'grid').map((z) => z.text).join() === '1,2,3,4,5,6' && l.filter((z) => z.kind === 'wall').map((z) => z.text).join() === 'L (B),R (A)', 'the picture has the bays, the walls and the grid lines: ' + l.map((z) => z.text)); ok(d.length === 1 && d[0].from === '2' && d[0].to === '3' && d[0].line === 'B', 'and says where the door is');
  } else ok(false, 'names in the picture');
}
{
  for (const angle of [0, 90, 180, 270]) { const x = make({ ...P, spans: '9000 12000', grid: true, angle }), g = x.m.state.grids, ats = (angle % 180 ? g.y : g.x).map((l) => l.at), rec = x.m.gen(x.r.id).rec; ok(!x.m.state.moreGrids && g.x.length === (angle % 180 ? 3 : 3) && Math.abs(ats[ats.length - 1] - ats[0]) === 21000 && !rec.grid && x.r.told?.some((q) => /grid/i.test(q)), `turned ${angle}: the starting grid nothing used gives its place, and it is said`); if (rec.on) ok(gridRead(x.m.state, rec.on).spans === '9000 12000', 'and the form stands on it'); }
  const y = make({ ...P, grid: true }, (tx) => tx.addMember({ type: 'column', profile: 'W10x33', material: 'A992', start: [0, 0, 0], end: [0, 0, 3000], rotation: 0, position: 'middle' })); ok(y.m.state.moreGrids?.length === 1 && y.m.state.grids.x.length === 3 && y.m.state.grids.x[2].at === 12000, 'with other steel in the model its grid stays');
  const z = make({ ...P, grid: true, angle: 20 }); ok(z.m.state.moreGrids?.length === 1, 'and frames askew get a grid of their own');
}

// ---- a plan of the roof ----
{
  const x = make({ kind: 'portal' }), lv = x.m.state.levels.find((l) => l.name === 'Roof'); ok(lv && x.r.told?.some((q) => /Roof/.test(q)), 'a level is added at the roof, and it is said'); const S = lv && planSheet(x.m.state, x.b, x.marks, lv, 3);
  ok(S, 'with a plan'); const n = x.m.state.levels.length; x.m.change('again', (tx) => putGen(tx, { id: x.r.id, rec: x.m.gen(x.r.id).rec, tr, keep: true })); ok(x.m.state.levels.length === n, 'made again, there is one'); x.m.undo(); x.m.undo(); ok(x.m.state.levels.length === 2 && !x.m.state.members.length, 'Undo takes it back with the frames');
  ok(make({ kind: 'portal', level: false }).m.state.levels.length === 2, 'not when it is not wanted');
}

// ---- pieces that left the form ----
{
  const x = make({ kind: 'portal', bays: '2x6000' }), { m } = x, id = x.r.id, pur = m.state.members.filter((q) => /:p/.test(q.gen || '') || q.name === 'Purlin').map((q) => q.id); ok(pur.length > 5, 'purlins to change');
  m.change('hand', (tx) => { for (const q of pur) tx.updateMember(q, { material: 'A992' }); }); m.change('go', (tx) => putGen(tx, { id, rec: m.gen(id).rec, tr, keep: true }));
  const rec = cleanRec({ ...m.gen(id).rec, slope: 14 }), l = genLosses(m.state, m.gen(id), buildGen(rec, { profileOf })); ok(l.behind?.length === pur.length, `the ones that would be left behind are told before (${l.behind?.length} of ${pur.length})`); ok(!genLosses(m.state, m.gen(id), buildGen(m.gen(id).rec, { profileOf })).behind?.length, 'and none when nothing moves');
  const q = m.change('go', (tx) => putGen(tx, { id, rec, tr, keep: true })); ok(q.notes.some((n) => n.includes(String(pur.length)) && /stay/.test(n)), 'and after'); m.undo();
  m.change('go', (tx) => putGen(tx, { id, rec, tr, keep: false, back: true })); const now = m.state.members.filter((z) => z.name === 'Purlin'); ok(now.length === pur.length && now.every((z) => z.gen) && !hits({ m, b: build(m.state), marks: markParts(build(m.state), {}) }).length, 'asked for, they are made again with the rest');
}

// ---- the form says it before the steel is in the model ----
{
  const { lookInto } = await maybe('gen-clash.js'), { trial } = await load('gen-view.js'); const ask = (rec) => { const T = trial(starterState(), { rec: cleanRec(rec), tr, profileOf }), g = lookInto(T); for (;;) { const r = g.next(); if (r.done) return r.value; } };
  if (lookInto) { ok(ask({ kind: 'truss' }).n === 0, 'a truss with nothing against it'); const r = ask({ kind: 'portal', spans: '10000 14000', roof: 'gable', slope: 5, rb: '1', fly: '2', run: 'through', bays: '2x6000' }); ok(r.n > 0 && r.first.every(Boolean), 'fly braces in the way of the roof bracing are told: ' + r.n + ' ' + r.first); } else ok(false, 'the form looks for clashes');
}
console.log(`${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
