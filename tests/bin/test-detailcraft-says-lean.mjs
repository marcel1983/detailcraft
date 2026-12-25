#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-says-lean.mjs: what the words 'spots', 'side' and 'face' say of the cases that are not plain: columns that lean, drawn from the foot or from the head; braces, on a grid line and off it;
 * a plate that something else hangs on beside a beam's end; columns of an equal angle, a square tube or a square bar with nothing on them. By hand.   node tests/bin/test-detailcraft-says-lean.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const HERE = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.resolve(HERE, '..'), APP = path.join(ROOT, 'public_html/assets/apps/detailcraft/dev');
const load = (f) => import(pathToFileURL(path.join(APP, f)).href), text = (l) => JSON.parse(fs.readFileSync(path.join(APP, 'lang/' + l + '.json'), 'utf8')), I = await load('i18n.js'), EN = text('en'), speak = (l) => I.init({ strings: l === 'en' ? EN : { ...EN, ...text(l) }, locale: l });
speak('en');
const Md = await load('model.js'), { build } = await load('build.js'), Mk = await load('marks.js'), { markOpts } = await load('mark-rules.js'), D = await load('drawings.js'), P = await load('plate-side.js'), F = await load('column-faces.js'), { toWorld, dot } = await load('geom.js'), { boltedHoles } = await load('bolt-limits.js');
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; if (fail < 40) console.log('  FAIL ' + m); } }, eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m + ': ' + JSON.stringify(a) + ' not ' + JSON.stringify(b));
const look = (m) => { const built = build(m.state); return { state: m.state, built, marks: Mk.markParts(built, markOpts(m.state)) }; }, set = (m, o = {}, x = look(m)) => D.drawingSet(m.state, x.built, x.marks, { date: '2026-12-25', paper: 'A1', ...o }).sheets, words = (s) => s.items.filter((q) => q.k === 'text').map((q) => q.s);
const row = (l, at) => at.map((v, i) => ({ label: l[i], at: v })), GRIDS = { x: row('123', [0, 6000, 12000]), y: row('AB', [0, 7000]) };
const model = (says, fn) => { const m = new Md.Model(Md.starterState('x')); m.state.grids = structuredClone(GRIDS); m.change('made', fn); m.change('s', (tx) => tx.setSheetSetup({ sheetGen: 2, says })); return m; };
const off = (s) => s.dims.filter((d) => d.view === 'off-grid').map((d) => d.value).sort((a, b) => a - b), sheet = (l, id) => l.find((s) => s.id === id), LEAN = /^These lean or are curved/, OUT = /^Off the grid lines/;
const column = (tx, a, b, back = false, o = {}) => tx.addMember({ type: 'column', profile: 'W12x50', start: back ? b : a, end: back ? a : b, ...o }), corner = (tx) => column(tx, [0, 0, 0], [0, 0, 5000]);

// ---- 1. a column that leans: on each plan where it passes that level, whichever end it was drawn from, and the plan says so ----
for (const back of [false, true]) for (const [dx, foot, head] of [[1000, [1500, 4500], [2300, 3700]], [30, [1500, 4500], [1524, 4476]], [-400, [1500, 4500], [1180, 4820]]]) {
  const what = 'leans ' + dx + (back ? ' from its head' : ''), l = set(model(['spots'], (tx) => { corner(tx); column(tx, [1500, 2000, 0], [1500 + dx, 2000, 5000], back); }));
  for (const [id, x] of [['plan:Level 1', foot], ['plan:Level 2', head]]) { eq(off(sheet(l, id)), [...x, 2000, 5000].sort((a, b) => a - b), what + ', ' + id); const n = words(sheet(l, id)).filter((q) => LEAN.test(q)); ok(n.length === 1 && n[0].includes('A+2000/1+' + x[0]), what + ', ' + id + ': said, with its place there: ' + n); }
  const e = sheet(set(model(['spots'], (tx) => { corner(tx); column(tx, [1500, 0, 0], [1500 + dx, 0, 5000], back); })), 'elevation:y:A'); eq(off(e), [1500, 1500 + dx].sort((a, b) => a - b), what + ': its two ends on the elevation');
}
{ const l = set(model(['spots'], (tx) => { corner(tx); column(tx, [1500, 2000, 0], [1500, 2000, 5000]); })); ok(!l.some((s) => words(s).some((q) => LEAN.test(q))), 'plumb: nothing of that'); eq(off(sheet(l, 'plan:Level 2')), [1500, 2000, 4500, 5000], 'plumb: as it was'); }
{ const l = set(model(['spots'], (tx) => { corner(tx); column(tx, [1500, 2000, 0], [3500, 2000, 5000]); })); const all = l.filter((s) => s.kind === 'plan').map(off); ok(all.some((q) => q.includes(1500) && q.includes(2500)), 'so much that a plan shows it lying: both its ends: ' + JSON.stringify(all)); }   // 3500 is 2500 from line 2
{ const l = set(model(['spots'], (tx) => { corner(tx); column(tx, [1500, 2000, 0], [1500, 2000, 5000], false, { curve: { rise: 200, axis: 'strong' } }); })), s = sheet(l, 'plan:Level 1'); ok(words(s).some((q) => LEAN.test(q)), 'rolled: said'); eq(off(s), [1500, 2000, 4500, 5000], 'rolled: at its foot'); }
{ const m = model(['spots'], (tx) => { corner(tx); column(tx, [1500, 40, 0], [1560, 40, 5000], true); }), s = sheet(set(m, { paper: 'A4' }), 'plan:Level 1'), n = words(s).filter((q) => OUT.test(q)); ok(n.length === 1 && /A\+40\/1\+1500\./.test(n[0]), 'no room: its place at this level: ' + n);
  const e = sheet(set(model(['spots'], (tx) => { for (const x of [0, 6000, 12000]) column(tx, [x, 0, 0], [x, 0, 5000]); column(tx, [40, 0, 0], [70, 0, 5000]); }), { paper: 'A4' }), 'elevation:y:A'), k = words(e).filter((q) => OUT.test(q)); ok(k.length === 1 && /A\/1\+40 – A\/1\+70\./.test(k[0]), 'no room on an elevation: both ends: ' + k); }
// round a center
{ const m = model(['spots'], (tx) => { tx.putGrid({ name: 'R', kind: 'radial', at: [-15000, 0], turn: 90, x: row(['R1', 'R2', 'R3'], [0, 60, 120]), y: row(['T', 'U'], [3000, 7000]) }); });
  m.change('c', (tx) => column(tx, [-15000, 6000, 0], [-15000, 5000, 5000], true)); const l = set(m); eq([off(sheet(l, 'plan:Level 1')), off(sheet(l, 'plan:Level 2'))], [[1000], [1800]], 'on a ray, leaning in: where it passes each level'); }

// ---- 2. a brace that rises: on the elevation of its line; off every line on the plan ----
const brace = (tx, a, b) => tx.addMember({ type: 'brace', profile: 'L4x4x1/4', start: a, end: b });
for (const back of [0, 1]) {
  const ends = [[1500, 0, 0], [4400, 0, 4000]], l = set(model(['spots'], (tx) => { corner(tx); brace(tx, ends[back], ends[1 - back]); })); eq(off(sheet(l, 'elevation:y:A')), [1500, 1600], 'on line A: its ends on the elevation'); eq(off(sheet(l, 'plan:Level 2')), [], 'and nothing on the plan');
  const mid = set(model(['spots'], (tx) => { corner(tx); brace(tx, ...ends.map((p) => [p[0], 2500, p[2]])); })); const say = words(sheet(mid, 'plan:Level 2')).filter((q) => /^Braces that rise/.test(q)); eq(off(sheet(mid, 'plan:Level 2')), [], 'between the lines: nothing drawn'); ok(say.length === 1 && say[0].includes('A+2500/1+1500–2−1600.'), 'no elevation need show it: its place in words: ' + say);
}
{ const l = set(model(['spots'], (tx) => { corner(tx); column(tx, [6000, 0, 0], [6000, 0, 5000]); brace(tx, [0, 0, 0], [6000, 0, 4000]); })); eq(l.filter((s) => ['plan', 'elevation'].includes(s.kind)).map(off).flat(), [], 'from crossing to crossing: nothing'); }
// the ends are those of the lines in the model, not of the steel cut for its joints
for (const [type, profile] of [['gusset', 'L4x4x1/4'], ['gusset', '2L4x4x1/4x3/8']]) { const l = set(model(['spots'], (tx) => { const c = [0, 6000].map((x) => column(tx, [x, 0, 0], [x, 0, 5000])), b = tx.addMember({ type: 'brace', profile, start: [0, 0, 500], end: [6000, 0, 4500] }); for (const [end, support] of [['start', c[0]], ['end', c[1]]]) tx.addConnection({ type, brace: b, end, support, params: {} }); })); eq([off(sheet(l, 'elevation:y:A')), words(sheet(l, 'plan:Level 2')).filter((q) => /^(Braces|Off)/.test(q))], [[], []], 'to the columns with gussets, ' + profile + ': nothing'); }
{ const m = model(['spots'], (tx) => { corner(tx); const c = column(tx, [1500, 2000, 0], [2500, 2000, 5000]); tx.addConnection({ type: 'baseplate', column: c, params: {} }); }), s = sheet(set(m), 'plan:Level 1'); eq(off(s), [1500, 2000, 4500, 5000], 'on a base plate: where its line meets the level'); }
{ const l = set(model(['spots'], (tx) => { corner(tx); tx.addMember({ type: 'brace', profile: '2L4x4x1/4x3/8', start: [0, 0, 4000], end: [6000, 0, 4000] }); tx.addMember({ type: 'brace', profile: '2L4x4x1/4x3/8', start: [0, 2500, 4000], end: [6000, 2500, 4000] }); })); eq(off(sheet(l, 'plan:Level 2')), [2500, 4500], 'a double angle: its line, not the middle of one of the two'); }
// without the word: as it was
{ const m = model([], (tx) => { corner(tx); column(tx, [2500, 2000, 5000], [1500, 2000, 0]); brace(tx, [1500, 0, 0], [4500, 0, 4000]); }); eq(set(m).filter((s) => ['plan', 'elevation'].includes(s.kind)).map(off).flat(), [], 'not ticked: none'); }

// ---- 3. a sign only where the plate holds the beam: not for what hangs on its web near an end that something else holds, or that is free ----
{
  const W = 7.5 / 2 + 5, bolted = (tx, id, sd, x, owner, z0 = 4000) => { const cut = x - build(tx.s).byId.get(id).frame.o[0]; const p = tx.addMember({ type: 'plate', profile: 'PL10x120', start: [x, sd * W, z0 - 60], end: [x, sd * W, z0 + 60], position: 'middle', rotation: 90, attach: owner, weld: 6 }); for (const z of [-30, 30]) { tx.addHole(id, { face: 'web', x: cut, y: z, d: 22 }); tx.addHole(p, { face: 'top', x: 60 + z, y: 0, d: 22 }); tx.addBolt({ d: 20, length: 50, grade: 'A325', head: [x, sd * (W + 5), z0 + z], axis: [0, -sd, 0] }); } };
  const made = (joint, sd, dir) => { let id; const m = model(['side'], (tx) => { const c = tx.addMember({ type: 'column', profile: 'W14x68', start: [0, 0, 0], end: [0, 0, 6000] }); id = tx.addMember({ type: 'beam', profile: 'W16x36', start: [0, 0, 4000], end: [6000, 0, 4000], position: 'middle' }); if (joint) tx.addConnection({ type: joint, beam: id, end: 'start', column: c, params: {} }); const b = tx.addMember({ type: dir[2], profile: 'L4x4x1/4', start: [440, sd * (W + 60), 4000], end: [440 + dir[0], sd * dir[1], 4000], position: 'middle' }); bolted(tx, id, sd, joint ? 440 : 280, b); }); return { m, id, x: look(m) }; };
  for (const sd of [1, -1]) for (const dir of [[0, 3000, 'brace'], [2000, 2000, 'brace'], [-2000, 2500, 'brace'], [0, 3000, 'beam']]) {
    const e = made('endplate', sd, dir), n = sd + ' ' + dir; eq(boltedHoles(e.x.built, () => true).filter((h) => h.part.id === e.id && h.h.face === 'web').length, 2, n + ': it is bolted'); eq(P.webSides(e.x).get(e.id), undefined, 'held by an end plate, a brace on its web: ' + n); ok(!set(e.m).some((s) => words(s).some((q) => /^Short line, L or T|held from one side/.test(q))), 'and nothing on the plan: ' + n);
    const f = made(null, sd, dir); eq(P.webSides(f.x).get(f.id), undefined, 'a free end, a brace on its web: ' + n);
    const t = made('sheartab', sd, dir), q = P.webSides(t.x).get(t.id), u = P.webSides(made('sheartab', -sd, dir).x).get(t.id); ok(q?.length === 1 && q[0].kind === 'PL', 'its own single plate still has its sign, the brace on this side or the other: ' + JSON.stringify(q)); eq(u, q, 'the same one: ' + n);
  }
  // a girder with a free end, and near it a beam whose end plate is bolted to its web
  let g; const m = model(['side'], (tx) => { g = tx.addMember({ type: 'beam', profile: 'W16x36', start: [0, 0, 4000], end: [6000, 0, 4000], position: 'middle' }); const b = tx.addMember({ type: 'beam', profile: 'W12x26', start: [150, W + 5, 4000], end: [150, 4000, 4000], position: 'middle' }); bolted(tx, g, 1, 150, b); }); eq(P.webSides(look(m)).get(g), undefined, 'the end plate of a beam it carries');
  // and one held by a plate on a column by hand is
  for (const sd of [1, -1]) { let id; const h = model(['side'], (tx) => { const c = tx.addMember({ type: 'column', profile: 'W14x68', start: [0, 0, 0], end: [0, 0, 6000] }); id = tx.addMember({ type: 'beam', profile: 'W16x36', start: [220, 0, 4000], end: [6000, 0, 4000], position: 'middle' }); const p = tx.addMember({ type: 'plate', profile: 'PL10x200', start: [278, sd * W, 3850], end: [278, sd * W, 4150], position: 'middle', rotation: 90, attach: c, weld: 6 }); for (const z of [-75, 75]) { tx.addHole(id, { face: 'web', x: 80, y: z, d: 22 }); tx.addHole(p, { face: 'top', x: 150 + z, y: 22, d: 22 }); tx.addBolt({ d: 20, length: 50, grade: 'A325', head: [300, sd * (W + 5), 4000 + z], axis: [0, -sd, 0] }); } }), q = P.webSides(look(h)).get(id); ok(q?.length === 1 && Math.sign(q[0].dir[1]) === sd, 'held by hand: ' + JSON.stringify(q)); }
}

// ---- 4. columns with nothing on them whose section has more sides alike: laid by steel, every way it says and no way left out ----
{
  const H = 4000, round = (v) => Math.round(v * 10) / 10 + 0, whole = (v) => Math.round(v) + 0;
  /** The section of a column seen from above with A at the right: its corners, sorted. over: seen from under it. */
  const seen = (p, A, over = 1) => { const B = [-A[1] * over, A[0] * over, 0], c = p.profile.loops[0].map(([u, v]) => { const w = toWorld(p.frame, H / 2, u, v, 0), d = [w[0] - p.start[0], w[1] - p.start[1], 0]; return [whole(dot(d, A)), whole(dot(d, B))]; }); return JSON.stringify(c.sort((a, b) => a[0] - b[0] || a[1] - b[1])); };
  for (const [profile, count] of [['L4x4x1/4', 1], ['L6x4x3/8', 1], ['HSS6x6x1/4', 4], ['HSS8x4x1/4', 2], ['PL50x50', 4], ['PL50x100', 2], ['W12x50', 2]]) for (const lead of [0, 1]) {
    const m = model(['face'], (tx) => { let n = 0; for (const r of [0, 90, 180, 270, 30]) for (const back of [0, 1]) { const x = 3000 * n++; column(tx, [x, 0, 0], [x, 0, H], !!(back ^ lead), { profile, rotation: r }); } }), x = look(m);
    for (const r of x.marks.assemblies) { const q = F.columnFaces(x, r); ok(!!q, profile + ': has faces'); if (!q) continue; const first = x.built.byId.get(r.ids[0]), sees = first.frame.v, base = seen(first, sees);
      for (const id of r.ids) { const p = x.built.byId.get(id), ways = q.of.get(id).ways || [], dirs = [p.frame.u, p.frame.v].flatMap((d) => [d, d.map((v) => -v)]), stand = dirs.filter((d) => seen(p, d) === base), real = stand.length ? stand : dirs.filter((d) => seen(p, d, -1) === base);   // an unequal angle drawn from the other end can only be on its head
        eq(ways.length, count, profile + ' ' + lead + ' ' + id + ': ways'); eq(ways.map((d) => d.map(round).join()).sort(), real.map((d) => d.map(round).join()).sort(), profile + ' ' + lead + ' ' + id + ': where A looks'); } }
  }
}
// ---- 5. the notes in three languages stay in the frame ----
for (const l of ['en', 'es-MX', 'es-ES']) { speak(l); const m = model(['dir', 'end', 'face', 'tos', 'spots', 'side'], (tx) => { corner(tx); for (let i = 0; i < 9; i++) column(tx, [700 + 900 * i, 2000, 0], [900 + 900 * i, 2000, 5000], i % 2 > 0); }); for (const paper of ['A4', 'A3', 'A1']) { const all = set(m, { paper }), s = all.find((q) => q.kind === 'plan'); ok(words(s).some((q) => /(3 more|3 más)/.test(q)), l + ' ' + paper + ': how many more'); for (const q of s.items) if (q.k === 'text') ok(q.x > 9.5 && q.x < s.w - 9.5 && q.y > 9.5 && q.y < s.h - 9.5, l + ' ' + paper + ': in the frame: ' + q.s); } } speak('en');
console.log((fail ? 'FAILED ' : 'ok ') + pass + ' passed, ' + fail + ' failed'); process.exit(fail ? 1 : 0);
