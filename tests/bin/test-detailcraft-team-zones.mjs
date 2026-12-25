#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/** Rights by zone in a project of the shop's server (app/zone-shape.js, zones.js, central-rights.js, central-quick.js, central-early.js; server/room.mjs, near.mjs, history.mjs): what a zone is, what lies in it with values
 *  worked out by hand, each way over a border also with a client made by hand, live, undo, copies, taking back, going back, who gives what, the history by zone, and how long an edit takes. Made-up models.
 *  Run: node bin/test-detailcraft-team-zones.mjs */
import { newRoom, person, who, ok, done, beam, column, cast, go, settle, same, why, Md, app, srv, PID, bring, openAt, open, ALL, K } from '../lib/room-kit.mjs';
const Z = await app('zones.js'), Rt = await app('central-rights.js'), Q = await app('central-quick.js'), { refuseEarly } = await app('central-early.js'), { whyText } = await app('central.js'), { nearText, mayText } = await app('central-words.js'), P = await app('plantsteel/plantsteel.js'), { zonePlan, reachOf } = await srv('zone-list.mjs');
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m, [a, b]), box = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
const zone = (id, name, pts, o = {}) => ({ id, ...Z.cleanZone({ name, pts, z: null, ...o }).zone, id }), A = zone('zn-1', 'North', box(0, 0, 12000, 6000)), B = zone('zn-2', 'South', box(12000, 0, 24000, 6000));
const by = (name, zones, rights = ['detail'], o = {}) => ({ ...who(name, rights), kinds: null, zones: zones.map((z) => z.id), places: zones, ...o });
const put = (p, v) => ({ o: 'put', path: p.split('/'), v }), add = (p, v) => ({ o: 'add', path: p.split('/'), id: v.id, v }), del = (p, id) => ({ o: 'del', path: p.split('/'), id });
let N = 100; const raw = async (p, ops, body = {}) => { const n = p.c.n + ++N; p.says.length = 0; p.R.message(p.line, { t: 'edit', n, b: { label: 'by hand', ops: [].concat(ops), touched: [], seen: p.R.q, ...body } }); await settle(); const w = why(p); return w && w.n === n ? w.code + (w.left ? ':left' : '') : 'in'; };

{ // what a zone may be
  const w = (o) => Z.cleanZone({ name: 'N', pts: box(0, 0, 5000, 5000), ...o }).why || 'ok';
  eq([w({}), w({ name: ' \u202e ' }), w({ name: 5 }), w({ pts: [[0, 0], [1, 1]] }), w({ pts: null }), w({ pts: Array.from({ length: 13 }, (_, i) => [i * 1000, i * i * 1000]) }), w({ pts: [[0, 0], [5000, 0], ['5000', 5000]] }), w({ pts: [[0, 0], [NaN, 0], [5, 5]] }), w({ pts: [[0, 0], [2e6, 0], [0, 5000]] }), w({ pts: [[0, 0], [0, 0], [5000, 0], [0, 5000]] }), w({ pts: [[0, 0], [10000, 0], [10000, 10000], [5000, 2000], [0, 10000]] }), w({ pts: box(0, 0, 900, 900) }), w({ z: [3000, 0] }), w({ z: [0] }), w({ edge: -1 }), w({ edge: 2001 }), w({ edge: 0 })],
    ['ok', 'name', 'name', 'corners', 'corners', 'corners', 'number', 'number', 'number', 'same', 'inward', 'small', 'heights', 'heights', 'edge', 'edge', 'ok'], 'refused with the reason');
  eq(Z.cleanZone({ name: 'x', pts: [[0, 0], [5000, 5000], [5000, 0], [0, 5000]] }).zone.pts.length, 4, 'corners in any order'); ok(Z.covered([zone('zn-9', 'x', [[0, 0], [5000, 5000], [5000, 0], [0, 5000]])], [[[100, 2500, 0], [4900, 2500, 0]]]), 'make the same shape'); eq(Z.readZones([A, A, null, { id: 'zn-3' }, { ...B, id: 'x' }, B]).map((z) => z.id), ['zn-1', 'zn-2'], 'those that are sound, once'); eq(Z.readZones('x'), [], 'or none');
}

{ // by hand: what lies in A and in B
  const s = Md.starterState('x'), at = (zones, a, b, z = 0) => Z.covered(zones, Z.placeIn(s, 'members', beam({ start: [...a, z], end: [...b, z] })));
  eq([at([A], [6000, 0], [18000, 0]), at([B], [6000, 0], [18000, 0]), at([A, B], [6000, 0], [18000, 0])], [false, false, true], 'a beam over the border: only for who has both');
  eq([at([A], [12000, 6000], [12000, 6000.001]), at([B], [12000, 6000], [12000, 6001])], [true, true], 'a column on the border is in both'); eq([at([A], [0, 6000], [0, 12000]), at([A], [0, 0], [12300, 0]), at([A], [0, 0], [12302, 0]), at([A], [-299, 0], [100, 0])], [false, true, false, true], 'with 300 mm of edge');
  const low = zone('zn-3', 'Low', A.pts, { z: [0, 4000] }), far = zone('zn-4', 'Far', box(18000, 0, 24000, 6000)); eq([at([low], [0, 0], [6000, 0], 4300), at([low], [0, 0], [6000, 0], 4400), at([low], [0, 0], [6000, 0], -301)], [true, false, false], 'between heights'); eq(at([A, far], [6000, 0], [20000, 0]), false, 'a gap between two zones is not covered'); eq(at([], [0, 0], [1, 1]), false, 'no zones, nothing');
  const foot = (o) => Z.covered([A], Z.placeIn(s, 'footings', { x: 0, y: 0, L: 1800, B: 1800, top: 0, rotation: 0, ...o })); eq([foot({}), foot({ x: -400 }), foot({ L: 9000 }), foot({ L: 9000, x: 5000 }), foot({ L: 1500, B: 5000, y: 3000 }), foot({ L: 5000, B: 1500, y: 3000 }), foot({ L: 5000, B: 1500, y: 3000, rotation: 90 })], [true, false, false, true, true, false, true], 'a footing is where its column is; a long one goes by its axis');
  // a plate by its corners, a bent beam by its curve
  const plate = { type: 'plate', profile: 'PL10x3000', material: 'A36', position: 'middle', rotation: 0, start: [0, 5900, 0], end: [6000, 5900, 0] }; eq([Z.covered([A], Z.placeIn(s, 'members', plate)), Z.covered([A], Z.placeIn(s, 'members', { ...plate, start: [0, 4000, 0], end: [6000, 4000, 0] }))], [false, true], 'a wide plate whose axis is inside but whose edge is not');
  const arc = beam({ start: [0, 5000, 0], end: [12000, 5000, 0], curve: { rise: 3000 } }), lines = Z.placeIn(s, 'members', arc); ok(lines === null || !Z.covered([A], lines) || lines.every((l) => l[0][1] <= 6300), 'a bent one goes by its curve or by nothing', lines?.length);
  eq([Z.placeIn(s, 'members', beam({ start: null })), Z.placeIn(s, 'members', beam({ start: [0, NaN, 0] })), Z.placeIn(s, 'something', { id: 'x' })], [null, null, null], 'what has no place cannot be told');
}

/** Two bays each side of x = 12,000: columns at every 6 m, beams along both rows, some joints. */
function hall() {
  const m = new Md.Model(Md.starterState('Hall')), id = {}; go(m, (tx) => { for (let i = 0; i < 5; i++) for (const y of [0, 6000]) id['c' + i + (y ? 'b' : 'a')] = tx.addMember(column(i * 6000, y)); for (let i = 0; i < 4; i++) for (const y of [0, 6000]) id['b' + i + (y ? 'b' : 'a')] = tx.addMember(beam({ start: [i * 6000, y, 4000], end: [(i + 1) * 6000, y, 4000] }));
    id.over = tx.addMember(beam({ start: [6000, 3000, 4000], end: [18000, 3000, 4000] })); id.j0 = tx.addConnection({ type: 'sheartab', beam: id.b0a, end: 'start', column: id.c0a }); id.j1 = tx.addConnection({ type: 'sheartab', beam: id.b1a, end: 'end', column: id.c2a }); id.j2 = tx.addConnection({ type: 'sheartab', beam: id.b2a, end: 'start', column: id.c2a }); id.jx = tx.addConnection({ type: 'sheartab', beam: id.b3a, end: 'start', column: id.c3a });
    id.fa = tx.addFooting({ x: 0, y: 0 }); id.fb = tx.addFooting({ x: 24000, y: 0 }); id.ra = tx.addRc(cast(3000, 3000)); id.rb = tx.addRc(cast(21000, 3000)); }); return { m, id };
}
const M = (R, id) => R.model.state.members.find((x) => x.id === id);

{ // in a window: said before it is sent; and by hand on the line
  const { m, id } = hall(), R = newRoom(m.toJSON()), ann = await person(R, by('Ann', [A])), bob = await person(R, by('Bob', [B])), all = await person(R, who('Cy'));
  const seen = R.q, tried = async (p, f) => { p.says.length = 0; go(p.m, f); await settle(); const w = why(p); return w ? w.code + (w.left ? ':left' : '') + (w.of ? ':' + w.of : '') : 'in'; };
  eq([await tried(ann, (tx) => tx.updateMember(id.b0b, { profile: 'W18X35' })), await tried(ann, (tx) => tx.updateMember(id.b3b, { profile: 'W18X35' })), await tried(ann, (tx) => tx.updateMember(id.over, { profile: 'W18X35' })), await tried(ann, (tx) => tx.addMember(beam({ start: [0, 3000, 4000], end: [6000, 3000, 4000] }))), await tried(ann, (tx) => tx.addMember(beam({ start: [6000, 1000, 4000], end: [18000, 1000, 4000] }))), await tried(ann, (tx) => tx.removeMembers([id.b2b]))], ['in', 'zone', 'zone', 'in', 'zone', 'zone'], 'inside, outside, across, new, new across, deleted'); ok(same(ann, R), 'what was refused is put back');
  eq([await tried(ann, (tx) => tx.updateMember(id.b1b, { start: [6000, 6000, 4000], end: [18000, 6000, 4000] })), await tried(ann, (tx) => tx.updateMember(id.b0b, { start: [15000, 1000, 4000], end: [17000, 1000, 4000] })), await tried(bob, (tx) => tx.updateMember(id.b0b, { start: [15000, 1000, 4000], end: [17000, 1000, 4000] }))], ['zone:left', 'zone:left', 'zone'], 'made longer over the border, moved to the other zone, and fetched from there');
  eq([await tried(ann, (tx) => tx.addConnection({ type: 'sheartab', beam: id.b1b, end: 'start', column: id.c1b })), await tried(ann, (tx) => tx.addConnection({ type: 'sheartab', beam: id.over, end: 'start', column: id.c1b })), await tried(ann, (tx) => tx.removeConnections([id.j1])), await tried(ann, (tx) => tx.removeConnections([id.jx])), await tried(bob, (tx) => tx.removeConnections([id.j2]))], ['in', 'zone', 'in', 'zone', 'in'], 'joints: both pieces inside; one of them across; on the column at the border from either side');
  eq([await tried(ann, (tx) => tx.removeFootings([id.fb])), await tried(ann, (tx) => tx.updateFooting ? tx.updateFooting(id.fa, { x: 100 }) : null), await tried(ann, (tx) => tx.removeRc([id.rb])), await tried(ann, (tx) => tx.addRc(cast(9000, 0)))], ['zone', 'in', 'zone', 'in'], 'footings and concrete');
  const w = (go(ann.m, (tx) => tx.updateMember(id.b3b, { rotation: 5 }), 'Turn'), await settle(), why(ann)), text = whyText(w, 'Turn'); ok(text.includes('W16X31') && text.includes('North') && !/[{}]/.test(text), 'in words: what, which piece, whose zone', text);
  // the same lies on the line
  const hash = R.live.hash(), c = M(R, id.c4a), tries = [[del('members', id.b3b), add('members', { ...M(R, id.b3b), id: id.b3b })], [put('members/#' + id.b3b + '/start', [0, 0, 4000]), put('members/#' + id.b3b + '/end', [6000, 0, 4000])], put('members', []), { o: 'ord', path: ['members'], v: [id.b3b] }, put('grids', { ...R.model.state.grids, name: 'x' }), put('levels', []), add('members/#' + c.id + '/holes', { id: 'h1', face: 'web', x: 100, y: 0, d: 22 }), [put('members/#' + id.b0a + '/rotation', 5), put('members/#' + id.c4a + '/rotation', 5)], put('connections/#' + id.jx + '/params', {}), put('connections/#' + id.j0 + '/column', id.c3a), put('something/#x/y', 1), put('members/#' + id.b0a + '/start', [NaN, 0, 0]), add('members', { ...M(R, id.b0a), id: 'm900001', start: [0, 0, null] })], got = []; for (const o of tries) got.push(await raw(ann, o));
  ok(!got.includes('in'), 'made again under its number, brought in, a list, an order, lines, levels, a hole, beside something allowed, another joint, a piece that is nowhere', got); ok(R.live.hash() === hash, 'nothing went in');
  // asked in the window before it goes
  const p = await person(R, by('Dan', [A])), whys = []; refuseEarly(p.c, { model: () => p.m, me: () => p.who, why: (n, b) => whys.push(b) }); const n0 = () => p.R.q;
  const q = n0(); p.says.length = 0; go(p.m, (tx) => tx.updateMember(id.b3b, { profile: 'W21X44' })); await settle(); eq([whys.map((x) => x.code), n0() - q, p.says.filter((x) => x.dc === 'why').length, same(p, R), p.c.pending.length], [['zone'], 0, 0, true, 0], 'the window says it itself, puts it back, and the server never hears of it');
  go(p.m, (tx) => tx.updateMember(id.b0a, { profile: 'W21X44' })); await settle(); eq([whys.length, n0() - q, same(p, R)], [1, 1, true], 'what is inside goes'); p.m.undo(); await settle(); eq([M(R, id.b0a).profile, same(p, R)], ['W16X31', true], 'and undo of it');
  // his zone changes while he works
  go(p.m, (tx) => tx.updateMember(id.b0a, { profile: 'W21X44' })); await settle(); const other = by('Dan', [B]); R.setWho(p.line, other); p.who = other; p.m.undo(); await settle(); eq([M(R, id.b0a).profile, whys.at(-1).code, same(p, R)], ['W21X44', 'zone', true], 'undo after the zone was taken from him stays out');
  // no line: said all the same
  p.off(); go(p.m, (tx) => tx.updateMember(id.b0a, { rotation: 90 })); await settle(); eq([p.c.pending.length, whys.length], [0, 3], 'without a connection too'); void seen; await p.on(); for (const x of [ann, bob, all, p]) x.end();
}

{ // phases and kinds beside zones, and none
  const { m, id } = hall(), s = m.state, L = (w, ops) => Rt.limitWhy(w, [].concat(ops), s, s)?.code || 'in', b = put('members/#' + id.b0a + '/name', 'x');
  eq([L(by('a', [A]), b), L(by('a', [A], ['detail'], { phases: [2] }), b), L(by('a', [A], ['detail'], { kinds: ['joints'] }), b), L(by('a', [B], ['detail'], { phases: [1], kinds: ['members'] }), b), L({ ...by('a', []), zones: ['zn-7'] }, b), L({ zones: [], phases: null, kinds: null }, b)], ['in', 'phase', 'kind', 'zone', 'zone', 'zone'], 'every limit counts; a zone that is not there, and none, hold nothing');
  eq([L(by('a', [A]), add('topics', { id: 't1' })), L(by('a', [A]), put('topics', [])), L(by('a', [A]), put('sheetSetup/x', 1)), L(by('a', [A]), put('profiles/#x/name', 'y'))], ['in', 'whole', 'whole', 'whole'], 'notes one by one are free; sheets, profiles and lists are of the whole job');
  // a loose bar has a place
  const st = { ...s, rc: { ...s.rc, loose: [{ id: 'lb1', at: [3000, 3000, 0] }] } }; ok(['in', 'whole'].includes(Rt.limitWhy(by('a', [A]), [put('rc/loose/#lb1/mark', 'x')], st, st)?.code || 'in'), 'a loose bar goes by where it is, or by nothing'); ok(Rt.limitWhy(by('a', [B]), [put('rc/loose/#lb1/mark', 'x')], st, st), 'and is not free');
  // plant steel by all its pieces
  const rec = P.clean({ ...P.defaults('rack'), origin: [0, 0, 0] }), g = P.build(rec); const mm = new Md.Model(Md.starterState('R')), pid = go(mm, (tx) => tx.addPlant({ rec, phase: 1 }, g.members).id), big = zone('zn-5', 'Big', box(-3e4, -3e4, 6e4, 6e4)); const at = (z) => Rt.limitWhy(by('a', [z], ['detail']), [put('plant/#' + pid + '/name', 'x')], mm.state, mm.state)?.code || 'in'; eq([at(big), at(zone('zn-6', 'Small', box(0, 0, 1500, 1500)))], ['in', 'zone'], 'a rack is wholly inside or not');
}

{ // people: what is kept, and who gives what
  const old = Rt.keepRights({ rights: ['detail'], phases: [1], kinds: null }), kept = Rt.keepRights({ rights: ['detail'], phases: null, kinds: null, zones: ['zn-1', 'zn-1', 'x', 5] });
  eq([old, kept, Rt.readRights(kept)], [{ rights: ['detail'], phases: [1] }, { rights: [], phases: [], v: 2, may: { rights: ['detail'], phases: null, kinds: null, zones: ['zn-1'] } }, { rights: ['detail'], phases: null, kinds: null, zones: ['zn-1'] }], 'without zones as before; with them a server from before lets him look'); eq(Rt.readRights(Rt.keepRights({ rights: ['detail'], phases: null, kinds: null, zones: [] })).zones, [], 'none stays none');
  const w = (z, r = ['detail', 'manage'], o = {}) => ({ rights: r, phases: null, kinds: null, ...(z ? { zones: z } : {}), ...o }), G = (me, a, b) => Rt.hisToGive(me, a, b) && Rt.mayGive(me, a, b), me = w(['zn-1', 'zn-2']);
  eq([G(me, null, w(['zn-1'], ['detail'])), G(me, null, w(null, ['detail'])), G(me, null, w(['zn-3'], ['detail'])), G(me, w(['zn-3'], ['detail']), w(['zn-1'], ['detail'])), G(me, w(null, ['detail']), null), G(me, w(['zn-1'], ['detail']), null), G(w(null), w(null, ['detail']), w(['zn-3'], ['detail'])), G(w(null, ['manage']), w(['zn-1'], ['detail']), w(null, ['detail'])), G(w(null, ['manage']), w(null, ['detail']), w(['zn-1'], ['detail']))], [true, false, false, false, false, true, true, false, true], 'only in his zones, both what one had and what one gets; nobody lifts a limit to what he has not');
  ok(mayText(by('a', [A])).includes('North'), 'said in the window', mayText(by('a', [A])));
}

{ // going back, taking back, a copy brought back
  const { m, id } = hall(), R = newRoom(m.toJSON()), q0 = R.q, file = m.toJSON(), a = await person(R, who('Ana')), g = (w) => { try { R.goBack(q0, w); return 'in'; } catch (e) { return e.code; } }; go(a.m, (tx) => tx.updateMember(id.b3b, { profile: 'W18X35' })); await settle(); eq(g(by('Zed', [A], ALL)), 'zones', 'going back is of the whole job');
  // a copy: 300 new inside, 700 outside
  const c = openAt(R.fileAt ? R.fileAt(R.q) : file); go(c, (tx) => { for (let i = 0; i < 1000; i++) { const x = i < 300 ? 500 : 13000; tx.addMember(beam({ start: [x, 10 * i % 5900, 100 * i], end: [x + 3000, 10 * i % 5900, 100 * i] })); } }); const t = performance.now(), B1 = bring(R, c.toJSON(), by('Zed', [A]), {}, R.q), ms = performance.now() - t, left = B1.l.refused || [];
  eq([R.model.state.members.length - M0(m), left.length, B1.l.left ?? null], [300, 700, null], '300 of 1,000 come in, and those left out are named'); ok(left.every((r) => r.code === 'zone' && r.piece?.id && r.zones[0] === 'North'), 'as outside of his zone', left[0]); ok(ms < 6000, 'without a long wait', Math.round(ms)); console.log('  copy with 700 outside and 300 inside: ' + Math.round(ms) + ' ms');
  // the joint he brings goes by the beam he brings
  const d = openAt(R.fileAt(R.q)); go(d, (tx) => { const nb = tx.addMember(beam({ start: [0, 3000, 4000], end: [6000, 3000, 4000] })), nc = tx.addMember(column(0, 3000)); tx.addConnection({ type: 'sheartab', beam: nb, end: 'start', column: nc }); const x = tx.addMember(beam({ start: [18000, 3000, 4000], end: [24000, 3000, 4000] })), y = tx.addMember(column(18000, 3000)); tx.addConnection({ type: 'sheartab', beam: x, end: 'start', column: y }); }); const n = R.model.state.members.length, k = R.model.state.connections.length; bring(R, d.toJSON(), by('Zed', [A]), {}, R.q); eq([R.model.state.members.length - n, R.model.state.connections.length - k], [2, 1], 'a joint between two new pieces comes with them inside, and stays out with them outside'); a.end();
}
function M0(m) { return m.state.members.length; }

{ // taking back: his own, after his zone went to somebody else, and one of a copy with both
  const { m, id } = hall(), R = newRoom(m.toJSON()), w = by('Ann', [A]), a = await person(R, w), q = []; for (const [x, r] of [[id.b0a, 90], [id.b1b, 90]]) { go(a.m, (tx) => tx.updateMember(x, { rotation: r })); await settle(); q.push(R.q); }
  const take = async (qs, me) => { const l = await R.back.plan(qs, me, 'Taken back: {who} ({n})'), r = R.join3(l.id, {}, R.q, me, 'x', 1e6); return [r?.done === true, l.refused.map((x) => [x.code, x.piece?.id, x.zones?.[0]])]; }, first = zone('zn-8', 'First', box(0, 0, 6000, 6000));
  eq([await take(q, by('Ann', [first])), M(R, id.b0a).rotation, M(R, id.b1b).rotation], [[true, [['zone', id.b1b, 'First']]], 0, 90], 'what is still hers goes back, the other stays and is named'); eq(await take([q[1]], w), [true, []], 'and with the zone it goes'); eq(M(R, id.b1b).rotation, 0, 'back'); let c = ''; try { await take([q[0]], by('Bob', [B])); } catch (e) { c = e.code; } ok(c && M(R, id.b0a).rotation === 0, 'not what somebody else did', c); a.end();
}

{ // the fast answer is the slow one
  const { m, id } = hall(), s = m.state, w = by('a', [A]), ops = [put('members/#' + id.b0a + '/profile', 'W18X35')], before = JSON.stringify(s), copy = Q.lightCopy(s, [...ops, del('members', id.b3b), put('rc/settings/x', 1)]); (await app('live.js')).putSteps(copy, [...ops, del('members', id.b3b)]); ok(JSON.stringify(s) === before, 'a light copy leaves the model as it is'); ok(copy.members.find((x) => x.id === id.b0a).profile === 'W18X35' && !copy.members.some((x) => x.id === id.b3b) && copy.connections === s.connections, 'and has the change');
  const G = [{ key: 'a', ops }, { key: 'b', ops: [put('members/#' + id.b3b + '/profile', 'W18X35')] }, { key: 'c', ops: [put('issues', [])] }], r = Q.sortOut(w, G, s); eq([r.stay.map((g) => g.key), r.refused.map((x) => [x.key, x.why.code])], [['a'], [['c', 'right'], ['b', 'zone']]], 'each by itself');
  // one refused for what another does: the beam goes away in b, the hole in it in a
  const H = [{ key: 'move', ops: [put('members/#' + id.b0b + '/start', [15000, 0, 4000]), put('members/#' + id.b0b + '/end', [18000, 0, 4000])] }, { key: 'turn', ops: [put('members/#' + id.b0b + '/rotation', 90)] }]; eq(Q.sortOut(w, H, s).stay.map((g) => g.key), ['turn'], 'what is refused only for another refused one is looked at again');
  ok(Q.sortOut(w, [{ key: 'x', ops: [put('members/#nobody/deep/#er', 1)] }, { key: 'a', ops }], s).stay.some((g) => g.key === 'a'), 'what cannot be told is left to the whole check');
}

{ // the joint that follows is said to who works on the other side
  const { m, id } = hall(), R = newRoom(m.toJSON()); go(R.model, () => {}, 'x'); const C = zone('zn-3', 'Middle', box(0, 0, 11000, 6000), { edge: 0 }), ann = await person(R, by('Ann', [zone('zn-4', 'West', box(0, 0, 9000, 6000), { edge: 0 })])), bob = await person(R, by('Bob', [A])), eve = await person(R, by('Eve', [B])); void C;
  R.near.people = [{ id: ann.who.id, zones: ann.who.places }, { id: bob.who.id, zones: [A] }, { id: eve.who.id, zones: [B] }];
  // b0b joined to a column out of West: make one
  const all = await person(R, who('Cy')); const nb = go(all.m, (tx) => { const x = tx.addMember(beam({ start: [6000, 2000, 4000], end: [9000, 2000, 4000] })), y = tx.addMember(column(9100, 2000)); tx.addConnection({ type: 'sheartab', beam: x, end: 'end', column: y }); return x; }); await settle();
  const near = (p) => p.says.filter((x) => x.dc === 'near'); go(ann.m, (tx) => tx.updateMember(nb, { profile: 'W18X35' })); await settle(); eq([near(bob).length, near(eve).length, near(ann).length, near(all).length], [1, 0, 0, 0], 'Bob is told, nobody else'); const tx1 = nearText(near(bob)[0])[0]; ok(tx1.includes('Ann') && tx1.includes('W18X35') && tx1.includes('W10X49'), 'who, what and what it reaches', tx1);
  go(ann.m, (tx) => tx.updateMember(nb, { profile: 'W16X31' })); await settle(); eq(near(bob).length, 1, 'once for some minutes'); K.now += 11 * 60e3; go(ann.m, (tx) => tx.updateMember(nb, { name: 'x' })); await settle(); eq(near(bob).length, 1, 'a name says nothing'); go(ann.m, (tx) => tx.updateMember(nb, { rotation: 0, profile: 'W18X35' })); await settle(); eq(near(bob).length, 2, 'and later again');
  bob.end(); await settle(); K.now += 11 * 60e3; go(ann.m, (tx) => tx.updateMember(nb, { profile: 'W16X31' })); await settle(); const again = await person(R, by('Bob', [A])); await settle(); eq(near(again).length, 1, 'who was not in hears it when he comes'); for (const p of [ann, eve, all, again]) p.end();
}

{ // the history by zone
  const { m, id } = hall(), R = newRoom(m.toJSON()), a = await person(R, who('Ana')), e = async (f) => { go(a.m, f); await settle(3); return R.q; };
  const q1 = await e((tx) => tx.updateMember(id.b0b, { profile: 'W18X35' })), q2 = await e((tx) => tx.updateMember(id.b3b, { profile: 'W18X35' })), q3 = await e((tx) => tx.updateMember(id.over, { profile: 'W18X35' })), q4 = await e((tx) => tx.updateMember(id.b0b, { start: [15000, 5000, 4000], end: [17000, 5000, 4000] })), q5 = await e((tx) => tx.removeMembers([id.b3b])), q6 = await e((tx) => tx.updateLevel ? 0 : 0); void q6;
  const find = async (o) => { const out = []; let before = null; for (let i = 0; i < 40; i++) { const r = await R.history.find({ most: 50, before, ...o }); out.push(...r.rows.map((x) => x.q)); before = r.next; if (before === null || before === undefined) break; } return out.filter((q) => q >= q1).sort((x, y) => x - y); };
  eq([await find({ zone: A }), await find({ zone: B }), await find({ zone: B, phase: 1 }), await find({ zone: B, phase: 2 }), await find({})], [[q1, q3, q4], [q2, q3, q4, q5], [q2, q3, q4, q5], [], [q1, q2, q3, q4, q5]], 'what touched a zone before or after; one that moved over is in both'); a.end();
}

{ // the numbers of the page are the gate's
  const { m } = hall(), s = m.state, p = zonePlan(s, [A, B]), r = reachOf(s, [by('Ann', [A]), by('Bob', [B]), { ...who('Cy'), kinds: null }, by('No', [A], ['status'])]);
  const count = (z) => ['members', 'footings', 'rc/elements'].flatMap((l) => (l === 'rc/elements' ? s.rc.elements : s[l]).map((x) => [l, x])).filter(([l, x]) => !Rt.limitWhy(by('x', [z]), [put(l + '/#' + x.id + '/name', '')], s, s)).length;
  eq([r[by('Ann', []).id].n, r[by('Bob', []).id].n, r[who('Cy').id].n, r[by('No', []).id].n], [count(A), count(B), p.pieces, 0], 'counted as the gate would let them'); eq([count(A), p.zones.map((z) => z.n), p.none, p.across.length], [12, [12, 12], 1, 1], 'by hand: 6 columns, 4 beams, a footing and a concrete column each side; one beam is in none');
  const lined = Z.lineUp(s, A), moved = JSON.parse(JSON.stringify(s)); eq(Z.movedOff(s, lined), 0, 'on its lines'); ok(p.lines.length > 0 && p.points.length > 0 && p.grids.length === 1, 'the lines for the plan'); if (lined.on?.some(Boolean)) { moved.grids.x.forEach((l) => { l.at += 100; }); ok(Z.movedOff(moved, lined) > 0, 'a line moved away'); }
}

{ // how long an edit takes with 4,000 members
  const m = new Md.Model(Md.starterState('Big')); go(m, (tx) => { for (let i = 0; i < 4000; i++) tx.addMember(beam({ start: [i % 40 * 600, (i / 40 | 0) * 60, 4000], end: [i % 40 * 600 + 500, (i / 40 | 0) * 60, 4000] })); }); const R = newRoom(m.toJSON()), s = R.model.state, ids = s.members.filter((x) => x.end[0] < 12000).slice(0, 60).map((x) => x.id), many = Array.from({ length: 20 }, (_, i) => zone('zn-' + (i + 10), 'z' + i, box(i * 600, 0, i * 600 + 1200, 9000)));
  const W = [who('Ana'), by('Ann', [A]), by('Ann', many)], T = W.map(() => []), G = W.map(() => []), mid = (l) => l.sort((a, b) => a - b)[l.length >> 1]; let bad = 0;
  ids.forEach((id, i) => W.forEach((w, k) => { const ops = [put('members/#' + id + '/rotation', i + k)]; let t = performance.now(); if (R._decide(null, ops, [], 0, w)) bad++; T[k].push(performance.now() - t); t = performance.now(); Rt.limitWhy(w, ops, s, s); G[k].push(performance.now() - t); }));   // by turns, so that a busy computer slows all alike
  const [t0, t1, t2] = T.map(mid), g = G.map(mid); ok(!bad && g[1] < 10 && g[2] < 10, 'a zone costs an edit almost nothing', [bad, t0, t1, t2, g]); console.log(`  an edit in 4,000 members: ${[t0, t1, t2].map((x) => x.toFixed(2)).join(' / ')} ms without zones / with one / with twenty; of that the question itself ${g.map((x) => x.toFixed(2)).join(' / ')}`);
  const t = performance.now(), n = reachOf(s, [by('Ann', many)]); const ms = performance.now() - t; ok(Object.values(n)[0].n > 1000 && ms < 1500, 'and the count of a person too', [n, ms]); void open;
}
done('team-zones');
