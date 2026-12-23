#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0
 * test-detailcraft-conn-base.mjs — base plates (conn-base.js) and the footing they stand on (base-footing.js): every rod pattern, round plates, leveling,
 * grout holes, stiffeners on tubes and pipes, the lug and its pocket; turned, mirrored, copied, split, saved; what is said of a footing that does not fit;
 * the anchor sheet, the EN check, IFC. A base plate with none of it stays as it was (the golden test has those too).
 * Run: node bin/test-detailcraft-conn-base.mjs. Exit 0 = pass.
 */
import { connKit } from '../lib/conn-kit.mjs';
const K = await connKit('conn-base'), { L, S, ok, same, near, model, problems, sound, everywhere, kept, ifc, sheets, refused } = K;
const column = (profile, params = {}, more = {}, at = [0, 0, 0]) => (tx) => { const col = tx.addMember({ type: 'column', profile, start: at, end: [at[0], at[1], at[2] + 3000] }); return { col, bp: tx.addConnection({ type: 'baseplate', column: col, params: { ...params }, ...more }) }; };
const big = { length: 600, width: 600, sx: 200, sy: 240, embed: 400, grout: 40, projection: 90 };
const rodsOf = (b) => b.bolts.filter((x) => x.kind === 'ANCHORBOLT').map((x) => x.head.slice(0, 2).map((v) => Math.round(v * 10) / 10 + 0));

// ---- as it was ----
{
  const plain = L.build(model(column('W14x68')).m.state), four = L.build(model(column('W14x68', { rodPattern: 0, bpRound: 0 })).m.state);
  same(four.parts.map((p) => [p.id, p.profileName, p.holes]), plain.parts.map((p) => [p.id, p.profileName, p.holes]), 'told the usual, it is the usual');
  const { m, out } = model(column('W14x68', { rodPattern: 0, level: 0 })); ok(!('rodPattern' in m.connection(out.bp).params) && JSON.parse(m.toJSON()).version < 8, 'and its file has nothing new');
}
// ---- patterns ----
const pat = (params, extra) => { const { m, out } = model(column('W10x49', { ...big, ...params }, extra ? { extra } : {})); return { m, out, b: L.build(m.state) }; };
{
  same(rodsOf(pat({ rodPattern: 1, rodNx: 3, rodNy: 3, sx: 200, sy: 200 }).b).length, 9, 'rows of three by three: nine');
  const ring = rodsOf(pat({ rodPattern: 2, rodNx: 3, rodNy: 3, sx: 220, sy: 220 }).b); same(ring.length, 8, 'round the outside: eight'); ok(!ring.some((q) => q.every((v) => v === 0)), 'none in the middle');
  same(rodsOf(pat({ rodPattern: 1, rodNx: 2, rodNy: 1, sx: 420, sy: 0 }).b), [[-210, 0], [210, 0]], 'two in line with the web');
  const c = rodsOf(pat({ rodPattern: 3, rodN: 6, rodCircle: 500, rodTurn: 30 }).b); ok(c.length === 6 && c.every(([x, y]) => Math.abs(Math.hypot(x, y) - 250) < 0.1), 'six on a circle'); near(c[0][0], 216.5, 0.1, 'the first one turned');
  const { m, out, b } = pat({ rodPattern: 4 }, { rods: [{ x: 230, y: 100 }, { x: 230, y: -100 }, { x: -230, y: 0 }, { x: 'a', y: 1 }] }); same(rodsOf(b), [[230, 100], [230, -100], [-230, 0]], 'as typed; what cannot be read is left out');
  ok(problems(pat({ rodPattern: 4 }).b).some((x) => /No rods/.test(x)), 'none typed yet: it says so');
  ok(problems(pat({ rodPattern: 3, rodN: 8, rodCircle: 580 }).b).some((x) => /runs off the plate/.test(x)), 'too near the edge');
  ok(problems(pat({ rodPattern: 1, rodNx: 3, rodNy: 1, sx: 200 }).b).some((x) => /from the column steel/.test(x)), 'through the column');
  same(L.readPlaces('1, 2; 3 4\n5,6'), [{ x: 1, y: 2 }, { x: 3, y: 4 }, { x: 5, y: 6 }], 'places typed as text'); ok(L.readPlaces('1, 2; 3') === null && L.readPlaces('1,2;1,2') === null && L.readPlaces('a,b') === null && L.readPlaces('0,0,5', true) === null && L.readPlaces('', true).length === 0, 'a line that cannot be read is refused whole');
  kept(m, 'typed rods');
  m.change('turn the rods', (tx) => tx.updateConnection(out.bp, { rodPattern: 1 })); m.undo(); same(m.connection(out.bp).params.rodPattern, 4, 'undone');
}
// ---- which way the places go: x along the depth, y to its left seen from above, whichever way the column was drawn ----
{
  const at = { rods: [{ x: 250, y: 200 }, { x: -250, y: 200 }, { x: 100, y: -280 }], holes: [{ x: 0, y: 250, d: 60 }, { x: -200, y: -250, d: 60 }] }, wide = { ...big, length: 700, width: 700, rodPattern: 4 };
  const col = (profile, down, rotation, params, extra) => { const { m, out } = model((tx) => { const c = tx.addMember({ type: 'column', profile, start: [0, 0, down ? 3000 : 0], end: [0, 0, down ? 0 : 3000], rotation }); return { col: c, bp: tx.addConnection({ type: 'baseplate', column: c, params, ...(extra ? { extra } : {}) }) }; }); return { m, out, b: L.build(m.state) }; };
  const holesAt = (b, id) => { const p = b.byId.get(id), n = p.holes.filter((h) => h.d === 60); return n.map((h) => { const w = L.toWorld(p.frame, h.x, h.y, 0, p.voff || 0); return [Math.round(w[0]) + 0, Math.round(w[1]) + 0]; }).sort(); };
  for (const profile of ['W10x49', 'C10x20', 'HSS8X8X1/2']) for (const down of [false, true]) {
    const r = col(profile, down, 0, wide, at), v = r.b.byId.get(r.out.col).frame.v, turn = ([x, y]) => [Math.round(v[0] * x - v[1] * y) + 0, Math.round(v[1] * x + v[0] * y) + 0];
    same(rodsOf(r.b).map((q) => q.map(Math.round)), at.rods.map((q) => turn([q.x, q.y])), profile + (down ? ', drawn from the top' : '') + ': rods where they were typed'); same(holesAt(r.b, r.out.bp + '.plate'), at.holes.map((q) => turn([q.x, q.y])).sort(), 'and the grout holes');
    const c = rodsOf(col(profile, down, 0, { ...wide, rodPattern: 3, rodN: 3, rodCircle: 560, rodTurn: 30 }).b); near(c[0][1], 140, 0.1, profile + ': the first rod on a circle counter-clockwise'); near(c[1][0], -242.5, 0.1, 'and the next one on from it');
    sound(r.m, profile + ' uneven rods' + (down ? ' from the top' : ''));
  }
  {   // stiffeners stay on their side of an uneven section, and what is said of a rod is of that rod
    for (const down of [false, true]) { const r = col('C10x20', down, 0, { ...big, stiffeners: 4, stiffTip: 60, sx: 480, sy: 480 }); sound(r.m, 'a stiffened channel' + (down ? ' from the top' : '')); same(problems(r.b), [], 'nothing to say'); const p = r.b.byId.get(r.out.col), F = p.frame, web = p.profile.tw / 2 - p.profile.bf / 2, s1 = r.b.byId.get(r.out.bp + '.st1'); near(s1.start[1], F.u[1] * web, 0.1, 'its stiffener is in line with the web'); }
    for (const down of [false, true]) { const r = col('C10x20', down, 0, { ...big, rodPattern: 4 }, { rods: [{ x: 230, y: 100 }, { x: 0, y: 55 }, { x: 0, y: -55 }] }), back = r.b.byId.get(r.out.col).frame.u[1] < 0 ? '0, 55' : '0, -55', said = problems(r.b).filter((x) => /column steel/.test(x)); ok(said.length === 1 && said[0].includes(back + ' is'), 'the rod behind a channel\'s web is the one said to be near it', back + ': ' + said.join()); }
  }
  // mirrored: every rod and hole at the image of where it was, whatever the section
  for (const profile of ['W10x49', 'C10x20', 'L4X4X1/2', 'L6X4X1/2', 'HSS8X8X1/2']) for (const [how, xf] of [['across x', L.mirrorXf([0, 0, 0], [0, 1000, 0])], ['aslant', L.mirrorXf([0, 0, 0], [1000, 400, 0])]]) for (const down of [false, true]) for (const [what, params, extra] of [['typed', wide, at], ['on a circle', { ...wide, rodPattern: 3, rodN: 3, rodCircle: 560, rodTurn: 20 }], ['in rows', { ...wide, rodPattern: 2, rodNx: 2, rodNy: 3, sx: 480, sy: 200, length: 600, width: 560 }]]) {
    const r = col(profile, down, 0, params, extra), img = ([x, y]) => { const q = xf.A.map((row, i) => row[0] * x + row[1] * y + xf.t[i]); return [Math.round(q[0]) + 0, Math.round(q[1]) + 0]; }, sorted = (l) => l.map(String).sort(), want = sorted(r.b.bolts.map((b) => img(b.head))), wh = sorted(r.b.byId.get(r.out.bp + '.plate').holes.map((h) => { const p = r.b.byId.get(r.out.bp + '.plate'), w = L.toWorld(p.frame, h.x, h.y, 0, p.voff || 0); return img(w); }));
    r.m.change('mirror', (tx) => L.transformRefs(tx, r.m.state, [{ kind: 'member', id: r.out.col }], xf)); const b = L.build(r.m.state), p = b.byId.get(r.out.bp + '.plate'), off = (a, c) => a.every((q, i) => { const [u, v] = q.split(',').map(Number); return c.some((e) => { const [g, h] = e.split(',').map(Number); return Math.abs(u - g) <= 1 && Math.abs(v - h) <= 1; }); });
    ok(off(want, sorted(b.bolts.map((q) => [Math.round(q.head[0]), Math.round(q.head[1])]))), profile + ' ' + what + ' mirrored ' + how + (down ? ', from the top' : '') + ': the rods at their images', want.join(' ') + ' | ' + sorted(b.bolts.map((q) => q.head.slice(0, 2).map(Math.round))).join(' '));
    ok(off(wh, sorted(p.holes.map((h) => L.toWorld(p.frame, h.x, h.y, 0, p.voff || 0).slice(0, 2).map(Math.round)))), 'and the holes of the plate');
  }
}
// ---- rods and the shear lug, washers, close stiffeners ----
{
  const say = (params, extra, profile = 'W10x49') => problems(pat2(profile, params, extra)), pat2 = (profile, params, extra) => L.build(model(column(profile, { ...big, length: 700, width: 700, ...params }, extra ? { extra } : {})).m.state), has = (l, re, what) => ok(l.some((x) => re.test(x)), what, l.join(' / ')), not = (l, re, what) => ok(!l.some((x) => re.test(x)), what, l.join(' / '));
  const side = { holes: [{ x: 300, y: 0, d: 60 }, { x: -300, y: 0, d: 60 }] }, lug = { lugD: 150, lugW: 300, lugT: 25, lugTurn: 1, rodPattern: 2, rodNx: 3, rodNy: 2, sx: 200, sy: 300 };
  same(say(lug, side).filter((x) => /runs through the shear lug/.test(x)).length, 2, 'two rods through the lug are said, each');
  has(say({ lugD: 150, lugW: 500, lugT: 25, rodPattern: 4 }, { rods: [{ x: 200, y: 0 }, { x: -200, y: 0 }] }, 'W8x31'), /runs through the shear lug/, 'along the depth too'); has(say({ lugD: 150, lugW: 500, lugT: 25, sx: 400, sy: 20 }, null, 'W8x31'), /runs through the shear lug/, 'and with the four rods there always were');
  has(say({ ...lug, lugW: 260 }, side), /from the shear lug/, 'a rod whose hole is over the lug\'s weld'); not(say({ ...lug, lugW: 180 }, side), /shear lug/, 'clear of it');
  for (const level of [0, 1]) (level ? has : not)(say({ ...lug, lugW: 244, rodD: 24, hole: 40, level }, side), /from the shear lug/, 'a leveling nut needs more room: ' + level);
  has(say({ rodPattern: 1, rodNx: 2, rodNy: 5, sx: 450, sy: 60, washers: 1 }), /overlap each other/, 'plate washers over each other'); not(say({ rodPattern: 1, rodNx: 2, rodNy: 5, sx: 450, sy: 120, washers: 1 }), /overlap/, 'clear of each other'); has(say({ sx: 500, sy: 60, washers: 1 }), /overlap each other/, 'four rods the same');
  has(say({ rodPattern: 4, washers: 1 }, { rods: [{ x: 230, y: 230 }, { x: -230, y: 230 }], holes: [{ x: 280, y: 280, d: 60 }] }), /rod hole or its washer/, 'a washer\'s corner over a grout hole');
  has(say({ stiffeners: 4, stiffT: 12, stiffTwo: 8, sx: 500, sy: 500 }, null, 'HSS8X8X1/2'), /do not fit side by side/, 'two stiffeners inside each other'); has(say({ stiffeners: 4, stiffT: 12, stiffTwo: 14, sx: 500, sy: 500 }, null, 'HSS8X8X1/2'), /do not fit side by side/, 'or with no room to weld'); not(say({ stiffeners: 4, stiffT: 12, stiffTwo: 80, sx: 500, sy: 500 }, null, 'HSS8X8X1/2'), /side by side/, 'apart');
}
// ---- everywhere, sound ----
for (const [what, profile, params, extra] of [
  ['eight round a W', 'W14x68', { ...big, rodPattern: 2, rodNx: 3, rodNy: 3, sx: 250, sy: 250, stiffeners: 0 }],
  ['typed, not alike on both sides', 'W10x49', { ...big, rodPattern: 4, washers: 1, washerWeld: 6 }, { rods: [{ x: 230, y: 150 }, { x: 230, y: -100 }, { x: -230, y: 60 }], holes: [{ x: 150, y: 220, d: 60 }, { x: -150, y: -220, d: 60 }] }],
  ['a round plate under a pipe, stiffened all round', 'HSS6.625X0.280', { ...big, bpRound: 1, rodPattern: 3, rodN: 6, rodCircle: 460, rodTurn: 30, stiffN: 6, stiffTip: 50, stiffClip: 15, level: 1 }],
  ['two on each wall of a tube', 'HSS6X6X3/8', { ...big, stiffeners: 4, stiffTwo: 80, stiffTip: 40, stiffClip: 20, sx: 480, sy: 480, level: 2 }],
  ['a lug across, with its pocket', 'W14x68', { ...big, lugD: 150, lugW: 200, lugT: 25, lugTurn: 1, sx: 480, sy: 400 }, { holes: [{ x: 0, y: 200, d: 60 }, { x: 0, y: -200, d: 60 }] }],
  ['a channel', 'C10x20', { ...big, rodPattern: 1, rodNx: 2, rodNy: 2, sx: 420, sy: 300, stiffeners: 4, stiffTip: 60 }],
]) {
  const { m } = everywhere(what, column(profile, params, extra ? { extra } : {}));
  const b = L.build(m.state); same(problems(b), [], what + ': nothing to say'); kept(m, what); await ifc(m, what); sheets(m, what);
}
{   // leveling
  const nut = L.build(model(column('W10x49', { ...big, sx: 450, sy: 300, level: 1 })).m.state), none = L.build(model(column('W10x49', { ...big, sx: 450, sy: 300 })).m.state);
  same([L.hardwareOf(nut.bolts[0]), L.hardwareOf(none.bolts[0])], [{ nuts: 2, washers: 2 }, { nuts: 1, washers: 1 }], 'a leveling nut and washer more on each rod');
  ok(problems(L.build(model(column('W10x49', { ...big, sx: 450, sy: 300, level: 1, grout: 15 })).m.state)).some((x) => /leveling nut/.test(x)), 'not room enough in the grout');
  const set = L.build(model(column('W10x49', { ...big, sx: 450, sy: 300, level: 2 })).m.state), p = set.parts.find((x) => /Setting/.test(x.role)); ok(p && p.loose && p.holes.length === 4, 'a setting plate, loose, with its holes');
  const w = L.build(model(column('W10x49', { ...big, sx: 450, sy: 300, washers: 1, washerWeld: 6 })).m.state).welds.filter((x) => x.size === 6 && x.field && x.allRound); same(w.length, 4, 'the washers welded on site');
}
{   // what goes with a copy, a split column, a mirror, and what does not
  const at = { rods: [{ x: 230, y: 150 }, { x: 230, y: -100 }, { x: -230, y: 60 }] }, { m, out } = model(column('W10x49', { ...big, rodPattern: 4 }, { extra: at }));
  const f = m.change('f', (tx) => { const id = tx.addFooting({ L: 1500, B: 1500, H: 600, x: 0, y: 0, top: -40, starters: { on: false } }); tx.setConnFields(out.bp, { extra: { ...at, footing: id } }); return id; });
  same(L.build(m.state).problems, [], 'on its footing, nothing to say'); kept(m, 'tied');
  const clip = L.copyClip(m.state, [{ kind: 'member', id: out.col }, { kind: 'footing', id: f }]).clip, alone = L.copyClip(m.state, [{ kind: 'member', id: out.col }]).clip;
  m.change('paste', (tx) => L.pasteInto(tx, L.readClip(JSON.stringify(clip)), [4000, 0, 0])); m.change('paste', (tx) => L.pasteInto(tx, L.readClip(JSON.stringify(alone)), [8000, 0, 0]));
  const [, two, three] = m.state.connections; ok(two.extra.footing && two.extra.footing !== f && m.state.footings.some((x) => x.id === two.extra.footing), 'a copy stands on the copy of the footing'); same([three.extra.footing, three.extra.rods], [undefined, at.rods], 'copied without it, on none, its rods the same');
  same(L.templateFields(m.connection(out.bp)).extra, at, 'a template keeps the rods, not the footing');
  const s = m.change('split', (tx) => L.splitMembers(tx, [out.col], { kind: 'distance', x: 1200 })); same(m.connection(out.bp).column, s.pieces[0], 'split: with the lower piece'); m.change('join', (tx) => L.joinMembers(tx, s.pieces)); ok(m.connection(out.bp) && !problems(L.build(m.state)).length, 'and joined again');
  m.change('no footing', (tx) => tx.removeFootings([f])); same(m.connection(out.bp).extra, at, 'the footing gone, so is the tie'); m.undo(); same(m.connection(out.bp).extra.footing, f, 'undone, it is back');
  const raw = JSON.parse(m.toJSON()); raw.footings = []; const back = new L.Model(); back.load(JSON.stringify(raw)); ok(!back.state.connections[0].extra.footing, 'a file that names a footing it has not: the tie is dropped');
}
// ---- against the footing ----
const on = (params, foot, extra = {}) => { const { m, out } = model(column('W10x49', { ...big, sx: 450, sy: 300, ...params }, { extra })); const id = m.change('f', (tx) => { const q = tx.addFooting({ L: 1500, B: 1500, H: 600, x: 0, y: 0, top: -40, ...foot, starters: { on: false, ...(foot?.starters || {}) } }); tx.setConnFields(out.bp, { extra: { ...extra, footing: q } }); return q; }); return { m, id, ...out, says: problems(L.build(m.state)) }; };
{
  const says = (r, re, what) => ok(r.says.some((x) => re.test(x)), what, r.says.join(' / '));
  same(on({}, {}).says, [], 'a footing that fits');
  says(on({}, { top: -100 }), /60 mm lower/, 'too low'); says(on({}, { top: 0 }), /40 mm higher/, 'too high');
  says(on({}, { L: 500 }), /runs off the footing/, 'the plate past it'); says(on({}, { x: 5000 }), /does not stand on/, 'elsewhere');
  says(on({ embed: 700 }, {}), /come out of the bottom/, 'rods through it'); says(on({ embed: 540 }, {}), /above the bottom/, 'rods in its cover'); says(on({ length: 600 }, { L: 610, H: 600, mat: { cover: 75 } }), /mm to the side/, 'rods near its side');
  says(on({ embed: 540 }, { mat: { sX: 55, sY: 55, cover: 40 } }), /rods? runs? into the footing/, 'rods on its bars');
  says(on({}, { starters: { on: true, nx: 2, ny: 2 } }), /up into the base plate/, 'starters under the plate');
  says(on({ lugD: 150, lugW: 200, lugT: 25 }, {}), /no pocket for it/, 'a lug and no pocket');
  const holes = { holes: [{ x: 0, y: 200, d: 60 }, { x: 0, y: -200, d: 60 }] }, p = on({ lugD: 150, lugW: 200, lugT: 25, lugPocket: 40 }, {}, holes), b = L.build(p.m.state), P = b.footings[0].pockets?.[0];
  same(p.says, [], 'a pocket that fits'); ok(P && P.long === 280 && P.wide === 105 && Math.abs(P.top + 40) < 1e-6 && Math.abs(P.top - P.bottom - 150) < 1e-6, 'its size: the lug and 40 round it', JSON.stringify(P));
  const [text] = await ifc(p.m, 'a pocket'); ok(/Shear lug pocket/.test(text), 'the pocket is an opening in IFC'); sheets(p.m, 'a pocket', ['anchor']);
  says(on({ lugD: 560, lugW: 200, lugT: 25, lugPocket: 40 }, {}, holes), /deep in a footing/, 'a pocket too deep'); says(on({ lugD: 560, lugW: 200, lugT: 25, lugPocket: 40 }, {}, holes), /runs? through the shear lug pocket/, 'bars through it');
  const { m, out } = model(column('W10x49', { ...big, lugD: 150, lugW: 200, lugT: 25, lugPocket: 40, sx: 450, sy: 300 }, { extra: holes })); ok(problems(L.build(m.state)).some((x) => /tie the base plate/.test(x)), 'a pocket and no footing: none is invented'); same(m.state.footings, [], 'none at all');
  const r = on({}, { x: 60, y: -20, top: -100 }), to = L.settled(r.m.state, r.m.connection(r.bp)); same(to, { x: 0, y: 0, top: -40 }, 'where the footing would go'); same(r.m.state.footings[0].x, 60, 'and it stays until told'); r.m.change('set', (tx) => tx.updateFooting(r.id, to)); same([problems(L.build(r.m.state)), L.settled(r.m.state, r.m.connection(r.bp))], [[], null], 'then all is well');
  r.m.change('untie', (tx) => tx.setConnFields(r.bp, { extra: undefined })); same(L.freeTies(r.m.state).map((q) => q.footing), [r.id], 'one footing under it: it can be tied'); r.m.change('two', (tx) => tx.addFooting({ L: 900, B: 900, H: 300, x: 0, y: 0, top: -1500 })); same(L.freeTies(r.m.state), [], 'two: which one is for the user to say');
  same(L.segGap([0, 0, 0], [10, 0, 0], [5, 3, 4], [5, 3, -4]), 3, 'crossing segments'); near(L.segGap([0, 0, 0], [10, 0, 0], [13, 4, 0], [20, 4, 0]), 5, 1e-9, 'ends');
}
// ---- what the drawings say of it ----
{
  const holes = { holes: [{ x: 110, y: 200, d: 60 }, { x: -90, y: -210, d: 60 }] }, text = (set, kinds) => set.sheets.filter((x) => !kinds || kinds.includes(x.kind)).flatMap((x) => x.items.filter((i) => i.k === 'text').map((i) => i.s)).join('\n'), num = (sh, v) => sh.dims.some((d) => Math.abs(d.value - v) < 0.6);
  const grid = (m, rotation = 0) => m.change('levels', (tx) => { tx.updateMember(m.state.members[0].id, { rotation }); });
  for (const rotation of [0, 90, 30]) {
    const { m } = on({ lugD: 150, lugW: 200, lugT: 25, lugPocket: 40, level: 1 }, {}, holes); grid(m, rotation); const set = sheets(m, 'pocket, nuts and holes at ' + rotation, ['anchor', 'plan', 'assembly']), an = set.sheets.filter((x) => x.kind === 'anchor'), s = text({ sheets: an });
    ok(/pocket 280 x 105, 150 deep/.test(s.replace(/\n\s+/g, ' ')), 'the pocket\'s size and depth', s); ok(/leveling nut/.test(s), 'the leveling nuts'); for (const v of [110, 90, 200, 210]) ok(an.some((x) => num(x, v)), rotation + '°: a grout hole is dimensioned: ' + v);
    ok(/leveling nut/.test(text(set, ['assembly'])), 'and on the column\'s own sheet');
    const plan = set.sheets.find((x) => x.kind === 'plan'); ok(plan && /pocket 280 x 105 x 150 deep, bottom at -190/.test(text({ sheets: [plan] })), 'the footing on the plan has its pocket, with the level of its bottom', plan ? text({ sheets: [plan] }) : 'no plan');
  }
  {
    const { m, bp } = on({ lugD: 150, lugW: 200, lugT: 25, lugPocket: 40 }, {}, holes), print = () => { const b = L.build(m.state), k = L.markParts(b); k.footingMark = L.markFootings(m.state.footings, {}); return L.drawingSet(m.state, b, k, { date: '2026-12-01' }).sheets; }, one = print(); m.change('deeper', (tx) => tx.updateConnection(bp, { lugD: 200 })); const two = print();
    const f = (l) => l.find((x) => x.kind === 'plan').prints['footing:' + m.state.footings[0].id]; ok(f(one) && f(one) !== f(two), 'a deeper pocket is a change of the footing on the plan'); near(L.footingVolume(m.state.footings[0]) - L.footingVolume(m.state.footings[0], L.build(m.state).footings[0].pockets), 0.28 * 0.105 * 0.2, 1e-9, 'the concrete without the pocket');
  }
  {   // footings alike but for their pockets are not one mark; the same one turned half round is
    const { m } = model((tx) => { [[150, 0], [200, 0], [150, 180], [0, 0], [150, 90]].forEach(([lugD, rotation], i) => { const f = tx.addFooting({ L: 1500, B: 1500, H: 600, x: i * 5000, y: 0, top: -40, starters: { on: false } }), c = tx.addMember({ type: 'column', profile: 'W10x49', start: [i * 5000, 0, 0], end: [i * 5000, 0, 3000], rotation }); tx.addConnection({ type: 'baseplate', column: c, params: { ...big, sx: 450, sy: 300, lugD, lugW: 200, lugT: 25, lugPocket: 40 }, extra: { ...holes, footing: f } }); }); });
    const b = L.build(m.state), k = [...L.markFootings(m.state.footings, { pits: L.pocketForms(b.footings) }).values()]; same(k, ['F1', 'F2', 'F1', 'F3', 'F4'], 'footings are marked by their pockets too'); same([...L.markFootings(m.state.footings).values()], ['F1', 'F1', 'F1', 'F1', 'F1'], 'without pockets as ever');
  }
  const set = sheets(model(column('W10x49', { ...big, sx: 450, sy: 300, level: 2, washers: 1, washerWeld: 6 })).m, 'a setting plate', ['anchor']), s = text(set, ['anchor']); ok(/setting plate p\w+/i.test(s) && /washers welded/.test(s), 'the setting plate by its mark, the washers\' weld', s);
}
// ---- the footing and the column part ways ----
{
  const { m, col, bp, id } = on({}, {}), tie = (o) => m.change('tie', (tx) => tx.setConnFields(bp, { extra: { ...m.connection(bp).extra, footingAt: L.standsAt(m.state, m.connection(bp), id), ...o } })), said = () => problems(L.build(m.state)).filter((x) => /when they were tied/.test(x));
  tie(); same([m.connection(bp).extra.footingAt, said()], [{ x: 0, y: 0 }, []], 'together'); kept(m, 'tied with its place');
  const go = (refs, xf) => m.change('move', (tx) => L.transformRefs(tx, m.state, refs, xf)), both = [{ kind: 'member', id: col }, { kind: 'footing', id }];
  go([both[0]], L.moveXf(200, 0, 0)); ok(/200 mm/.test(said()[0] || ''), 'the column moved alone: said', said().join()); tie(); same(said(), [], 'kept there: an uneven footing is nobody\'s fault');
  for (const [how, xf] of [['moved', L.moveXf(500, 300, 0)], ['turned', L.rotateXf([100, 0, 0], 35)], ['mirrored', L.mirrorXf([0, 0, 0], [1000, 400, 0])]]) { go(both, xf); same(said(), [], 'both ' + how + ': still together'); }
  go([both[1]], L.moveXf(0, 50, 0)); ok(/50 mm/.test(said()[0] || ''), 'the footing moved alone: said');
}
// ---- the anchor sheet and the check ----
{
  const { m } = model((tx) => { [['W10x49', { ...big, sx: 450, sy: 300 }], ['W10x49', { ...big, sx: 450, sy: 300, rodPattern: 4 }, { rods: [[225, 150], [-225, 150], [225, -150], [-225, -150]].map(([x, y]) => ({ x, y })) }], ['W10x49', { ...big, rodPattern: 3, rodN: 8, rodCircle: 500, bpRound: 1, rodTurn: 22.5 }], ['W14x68', { ...big, rodPattern: 2, rodNx: 3, rodNy: 3, sx: 250, sy: 250 }, { holes: [{ x: 125, y: 200, d: 60 }, { x: -125, y: -200, d: 60 }] }]].forEach(([p, q, extra], i) => column(p, q, extra ? { extra } : {}, [i * 5000, 0, 0])(tx)); });
  const set = sheets(m, 'four kinds of plate', ['anchor']), an = set.sheets.find((x) => x.kind === 'anchor'), pats = an.rods.plates.slice(1).map((r) => r[2]); ok(new Set(pats).size === 3, 'the same rods, typed or not, are one pattern; others their own', pats.join()); same(an.rods.count, 4 + 4 + 8 + 8, 'every rod is counted');
  const words = set.sheets.filter((x) => x.kind === 'anchor').flatMap((x) => x.items); ok(words.some((i) => i.k === 'text' && /8 rods on a/.test(i.s)) && words.some((i) => i.k === 'text' && /2 grout holes/.test(i.s)), 'the circle and the grout holes are said');
  for (const l of ['es-MX', 'es-ES', 'is']) { K.lang(l); const b = L.build(m.state); same(b.parts.length, L.build(m.state).parts.length, 'built in ' + l); sheets(m, 'in ' + l, ['anchor']); } K.lang('en');
  const why = (params, extra) => { const { m: q, out } = model(column('W10x49', { ...big, sx: 450, sy: 300, boltClass: '8.8', plateGrade: 'S275', ...params }, extra ? { extra } : {})); return L.jointDesc(q.state, q.connection(out.bp), L.build(q.state)); };
  same([why({ bpRound: 1, rodPattern: 3 }).why, why({ rodPattern: 1, rodNx: 3, sx: 200 }).why], ['round', 'rods'], 'the EN 1993-1-8 check says what it does not know'); ok(!['round', 'rods'].includes(why({ rodPattern: 4 }, { rods: [[225, 150], [-225, 150], [225, -150], [-225, -150]].map(([x, y]) => ({ x, y })) }).why), 'four rods typed in the usual places are checked as ever');
}
K.done();
