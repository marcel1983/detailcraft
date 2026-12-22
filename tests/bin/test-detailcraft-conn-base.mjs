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
  const { m, out, b } = pat({ rodPattern: 4 }, { rods: [{ x: 230, y: 100 }, { x: 230, y: -100 }, { x: -230, y: 0 }, { x: 'a', y: 1 }] }); same(rodsOf(b), [[230, 100], [230, -100], [-230, 0]].map(([x, y]) => [x, b.byId.get(out.col).frame.u[1] * y]), 'as typed; what cannot be read is left out');
  ok(problems(pat({ rodPattern: 4 }).b).some((x) => /No rods/.test(x)), 'none typed yet: it says so');
  ok(problems(pat({ rodPattern: 3, rodN: 8, rodCircle: 580 }).b).some((x) => /runs off the plate/.test(x)), 'too near the edge');
  ok(problems(pat({ rodPattern: 1, rodNx: 3, rodNy: 1, sx: 200 }).b).some((x) => /from the column steel/.test(x)), 'through the column');
  same(L.readPlaces('1, 2; 3 4\n5,6'), [{ x: 1, y: 2 }, { x: 3, y: 4 }, { x: 5, y: 6 }], 'places typed as text'); ok(L.readPlaces('1, 2; 3') === null && L.readPlaces('1,2;1,2') === null && L.readPlaces('a,b') === null && L.readPlaces('0,0,5', true) === null && L.readPlaces('', true).length === 0, 'a line that cannot be read is refused whole');
  kept(m, 'typed rods');
  m.change('turn the rods', (tx) => tx.updateConnection(out.bp, { rodPattern: 1 })); m.undo(); same(m.connection(out.bp).params.rodPattern, 4, 'undone');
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
// ---- the anchor sheet and the check ----
{
  const { m } = model((tx) => { [['W10x49', { ...big, sx: 450, sy: 300 }], ['W10x49', { ...big, sx: 450, sy: 300, rodPattern: 4 }, { rods: [[225, 150], [-225, 150], [225, -150], [-225, -150]].map(([x, y]) => ({ x, y })) }], ['W10x49', { ...big, rodPattern: 3, rodN: 8, rodCircle: 500, bpRound: 1, rodTurn: 22.5 }], ['W14x68', { ...big, rodPattern: 2, rodNx: 3, rodNy: 3, sx: 250, sy: 250 }, { holes: [{ x: 125, y: 200, d: 60 }, { x: -125, y: -200, d: 60 }] }]].forEach(([p, q, extra], i) => column(p, q, extra ? { extra } : {}, [i * 5000, 0, 0])(tx)); });
  const set = sheets(m, 'four kinds of plate', ['anchor']), an = set.sheets.find((x) => x.kind === 'anchor'), pats = an.rods.plates.slice(1).map((r) => r[2]); ok(new Set(pats).size === 3, 'the same rods, typed or not, are one pattern; others their own', pats.join()); same(an.rods.count, 4 + 4 + 8 + 8, 'every rod is counted');
  ok(an.items.some((i) => i.k === 'text' && /8 rods on a/.test(i.s)) && an.items.some((i) => i.k === 'text' && /2 grout holes/.test(i.s)), 'the circle and the grout holes are said');
  for (const l of ['es-MX', 'es-ES', 'is']) { K.lang(l); const b = L.build(m.state); same(b.parts.length, L.build(m.state).parts.length, 'built in ' + l); sheets(m, 'in ' + l, ['anchor']); } K.lang('en');
  const why = (params, extra) => { const { m: q, out } = model(column('W10x49', { ...big, sx: 450, sy: 300, boltClass: '8.8', plateGrade: 'S275', ...params }, extra ? { extra } : {})); return L.jointDesc(q.state, q.connection(out.bp), L.build(q.state)); };
  same([why({ bpRound: 1, rodPattern: 3 }).why, why({ rodPattern: 1, rodNx: 3, sx: 200 }).why], ['round', 'rods'], 'the EN 1993-1-8 check says what it does not know'); ok(!['round', 'rods'].includes(why({ rodPattern: 4 }, { rods: [[225, 150], [-225, 150], [225, -150], [-225, -150]].map(([x, y]) => ({ x, y })) }).why), 'four rods typed in the usual places are checked as ever');
}
K.done();
