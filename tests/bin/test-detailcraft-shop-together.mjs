#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-shop-together.mjs — the production, the versions and the shop's server, together: what a comparison says of pieces already cut or shipped; the status when a version comes back,
 * whole or in part; the shop's log when two copies are merged; the production through the server with each right and by phase; the server's history against the comparison, going back there, a copy
 * joined after both marked the same pieces. Made-up models only. DOM-free.   node bin/test-detailcraft-shop-together.mjs
 */
import path from 'node:path';
import fs from 'node:fs';
import os from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';
const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), HERE = fs.existsSync(path.join(REPO, '..', 'server')) ? path.join(REPO, '..') : path.join(REPO, '..', '..');
const app = (f) => import(pathToFileURL(path.join(HERE, 'app', f)).href), srv = (f) => import(pathToFileURL(path.join(HERE, 'server', f)).href), strings = (l) => JSON.parse(fs.readFileSync(path.join(HERE, 'app/lang', l + '.json'), 'utf8'));
(await app('i18n.js')).init({ strings: strings('en') });
const Md = await app('model.js'), { build } = await app('build.js'), Mk = await app('marks.js'), { markOpts } = await app('mark-rules.js'), { sampleModel } = await app('sample.js'), St = await app('prod-state.js'), Rec = await app('prod-rec.js'), Pt = await app('prod-part.js'), Ld = await app('load-list.js');
const Di = await app('cmp-diff.js'), Mm = await app('cmp-made.js'), Ou = await app('cmp-out.js'), Wo = await app('cmp-words.js'), Sh = await app('cmp-shop.js'), Ve = await app('ver-rec.js'), Ba = await app('ver-back.js'), Me = await app('cmp-merge.js'), { createLive } = await app('live.js'), { LiveClient, pack, unpack } = await app('live-client.js'), { Room } = await srv('room.mjs'), { Store } = await srv('store.mjs');
let pass = 0, fail = 0; const ok = (c, m, x) => { if (c) pass++; else { fail++; console.log('FAIL ' + m + (x !== undefined ? ' — ' + JSON.stringify(x)?.slice(0, 600) : '')); } }, eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m, [a, b]);
const made = (state) => { const built = build(state), marks = Mk.markParts(built, markOpts(state)); marks.footingMark = Mk.markFootings(state.footings, markOpts(state)); return { state, built, marks }; };
const shop = (m) => { const S = made(m.state), pieces = St.piecesOf(m.state, S.built, S.marks), revs = St.revsOf(m.state); return { ...S, pieces, revs, prog: St.progress(m.state, pieces, revs, S.marks), homes: Pt.boltHomes(m.state, S.built, pieces) }; };
const copy = (m) => { const c = new Md.Model(); c.load(m.toJSON()); c.takeIdBlock?.(); return c; }, say = (m, ids, st, more = {}) => { const c = shop(m); return m.change('mark', (tx) => (St.mark(tx, c, ids, st, { d: '2026-03-02', by: 'Ana', ...more }), true)); }, off = (m, ids, st) => { const c = shop(m); m.change('off', (tx) => (St.takeBack(tx, c, ids, st), true)); };
const put = (m, state) => m.change('back', (tx) => { Ba.putState(tx, Ba.checked(state, Md.readModel, Md.VERSION_LAST)); return true; }), stagesOf = (m, id) => [...St.entryOf(shop(m).prog, id).st.keys()];
const truck = (m, ids, name = 'Truck 1') => { let id; m.change('load', (tx) => { id = Ld.putLoad(tx, { ...Rec.LOAD_START, L: 14000, name, items: ids.map((q, i) => ({ id: q, x: 0, y: i * 400, m: '', s: '' })) }); return true; }); const c = shop(m); m.change('send', (tx) => (Ld.sendLoad(tx, c, id, { d: '2026-03-04', by: 'Ana' }), true)); return id; };

// ---- a comparison, and what was made ----
{
  const m = sampleModel(), old = copy(m).state, b = shop(m).pieces.filter((p) => p.mark === 'B1').map((p) => p.id), col = shop(m).pieces.find((p) => p.type === 'column').id;
  say(m, b, ['cut', 'welded']); say(m, [col], ['drawn', 'issued']); truck(m, [b[0]]);
  m.change('x', (tx) => { tx.updateMember(b[0], { profile: 'W16x31' }); tx.updateMember(b[1], { profile: 'W16x31' }); tx.removeMembers([b[2]]); tx.updateMember(col, { material: 'A36' }); return true; });
  const B = made(m.state), A = made(old), R = Di.compareModels(A, B), G = Mm.madeGroups(R, B); eq(R.rows.filter((r) => r.list === 'settings').length, 0, 'the production is no difference of the model');
  eq([G.get(b[0])?.k, G.get(b[1])?.k, G.get('-' + b[2])?.k, G.has(col)], ['old', 'old', 'gone', false], 'made before the change, and gone; only on paper is not made'); eq([G.get(b[0]).stage, G.get(b[0]).load, G.get(b[1]).stage], ['shipped', 'Truck 1', 'welded'], 'how far, and on which truck');
  ok(/Shipped.*Truck 1.*2026-03-04.*check the steel/.test(Mm.sayMade(G.get(b[0]), m.state)), 'in words', Mm.sayMade(G.get(b[0]), m.state));
  const C = { R, W: Wo.mountWords(R, A, B), again: Sh.reissue(R, A, B), issued: [], made: G, madeState: m.state, from: 'a', to: 'b' }, T = Ou.compareTables(C), ch = T.find((x) => x.key === 'changes'); ok(ch.rows[0].at(-1) === 'In the shop' && ch.rows.every((r) => r.length === ch.rows[0].length) && ch.rows.some((r) => /Truck 1/.test(r.at(-1))), 'and in the reports'); ok(Ou.comparePages(T, { title: 't' }).length > 0 && Ou.compareCsv(T).includes('Truck 1'), 'PDF and CSV');
  const plain = Ou.compareTables({ ...C, made: Mm.madeGroups(R, made(sampleModel().state)) }).find((x) => x.key === 'changes'); eq(plain.rows[0].length, 8, 'without a production the table is as it was');
  // made after the change: right
  const c = shop(m); m.change('ok', (tx) => (St.stillGood(tx, c, [b[1]], {}), true)); eq(Mm.madeGroups(R, made(m.state)).get(b[1]).k, 'ok', 'looked at: still good'); off(m, [b[1]], ['cut', 'welded']); say(m, [b[1]], ['cut']); eq(Mm.madeGroups(R, made(m.state)).get(b[1]).k, 'same', 'cut again: as it is now');
  // against a model of somebody else: a piece that is gone there is not one of ours
  const other = copy(m); other.state.uid = '0123456789abcdef'; const O = made(other.state), RP = Di.compareModels(A, O, { way: 'place' }); ok(![...Mm.madeGroups(RP, O).keys()].some((k) => k[0] === '-'), 'paired by place: nothing is said of the other model\'s pieces');

  // ---- bringing it back ----
  const w = copy(m), before = JSON.stringify(Rec.PROD_KEYS.map((k) => w.state[k])), version = await Ve.packVersion(old), { state } = await Ve.openVersion(version, Md.readModel); ok(!Rec.PROD_KEYS.some((k) => k in state) && !Rec.PROD_KEYS.some((k) => k in JSON.parse(Ve.bodyOf(m.state))), 'a version does not hold the production');
  const next = Ba.planWhole(w.state, state), u = Mm.undoes(shop(w), made(next)); eq([u.lost.length, u.good.length], [1, 2], 'told before: one cut for the new form is wrong then, two are right again'); put(w, next);
  eq(JSON.stringify(Rec.PROD_KEYS.map((k) => w.state[k])), before, 'whole: the shop\'s records stay'); { const c = shop(w); eq([c.prog.gone.length, c.prog.check.map((x) => x.p.id), St.has(c.prog, b[0], 'shipped'), St.has(c.prog, b[2], 'welded')], [0, [b[1]], true, true], 'the piece that came back has its status, the one cut for the other form is to check'); eq(c.state.loads[0].snap.rows.length, 1, 'the truck that left is as it was'); }
  w.undo(); eq(JSON.stringify(Rec.PROD_KEYS.map((k) => w.state[k])), before, 'and after undo'); eq(shop(w).prog.gone.length, 1, 'the piece is gone again');
  const p = copy(m), RR = Di.compareModels(A, made(p.state)), rows = RR.rows.filter((r) => r.list === 'members' && r.was === b[2]), plan = Ba.planPicked(p.state, A.state, rows, { ...RR.match, rows: RR.rows }, (x) => x + 99999); put(p, plan.state); eq([shop(p).prog.gone.length, stagesOf(p, b[2])], [0, ['cut', 'welded']], 'one piece alone: under its number, with its status');
  const cp = copy(m); cp.state.copyOf = { project: '0123456789abcdef', q: 7 }; ok(!('copyOf' in JSON.parse(Ve.bodyOf(cp.state))) && Ba.planWhole(cp.state, { ...state, copyOf: { project: 'f'.repeat(16), q: 1 } }).copyOf.q === 7, 'nor where a copy is from');
}

// ---- two copies merged ----
{
  const m = sampleModel(), b = shop(m).pieces.filter((p) => p.mark === 'B1').map((p) => p.id); say(m, b, ['cut']); const start = copy(m).state, x = copy(m), y = copy(m);
  say(x, [b[0]], ['welded']); say(y, [b[1]], ['welded']); y.change('lot', (tx) => { tx.s.lots = [{ id: Rec.newId(tx, [], 'lot'), name: 'North', ids: b }]; return true; }); let r = Me.merge3(start, x.state, y.state); eq([r.asks.length, r.state.prodLog.length, r.state.lots.length], [0, 3, 1], 'other pieces: both go in, nothing to ask');
  { const z = copy(x); put(z, r.state); eq([stagesOf(z, b[0]), stagesOf(z, b[1])], [['cut', 'welded'], ['cut', 'welded']], 'and the status has both'); }
  off(x, [b[2]], ['cut']); say(y, [b[2]], ['cut', 'welded']); off(y, [b[3]], ['cut']); r = Me.merge3(start, x.state, y.state); eq(r.asks.map((q) => q.why), [], 'taken back by one, further by the other: when it comes out the same, nothing is asked');
  const x2 = copy(m), y2 = copy(m); off(x2, [b[2]], ['cut']); { const c = shop(y2); y2.change('p', (tx) => (tx.updateMember(b[2], { material: 'A36' }), true)); void c; } off(y2, [b[2]], ['cut']); say(y2, [b[2]], ['cut']); r = Me.merge3(start, x2.state, y2.state); eq([r.open, r.asks.map((q) => [q.why, q.pieces.map((p) => [p.id, p.mine, p.theirs])])], [1, [['order', [[b[2], [], ['cut']]]]]], 'cut or not: asked');
  for (const [side, want] of [['mine', []], ['theirs', ['cut']]]) { const q = Me.merge3(start, x2.state, y2.state, new Map([['order:prodLog', side]])), z = copy(x2); eq(q.open, 0, side + ': decided'); put(z, q.state); eq(stagesOf(z, b[2]), want, side + ' has the last word'); }
  // the same new piece in both, and a stage one deleted that the other used
  const beam = { type: 'beam', profile: 'W12x26', material: 'A992', position: 'middle', rotation: 0, start: [0, 9000, 3000], end: [5000, 9000, 3000], phase: 1 }, x3 = copy(m), y3 = copy(m), add = (q) => { let id; q.change('a', (tx) => { const r = tx.addMember(beam); id = r?.id || r; return true; }); return id; }, ix = add(x3), iy = add(y3); ok(ix !== iy, 'two numbers for one beam', [ix, iy]); say(y3, [iy], ['cut', 'painted']); truck(y3, [iy], 'Truck 9');
  x3.change('st', (tx) => { tx.s.prodStages = Rec.stagesOf(tx.s).filter((s) => s.id !== 'painted').map((s) => ({ ...s })); return true; }); r = Me.merge3(start, x3.state, y3.state, new Map([['twice:' + ix + ':' + iy, 'mine']])); eq(r.open, 0, 'mine is taken'); { const z = copy(x3); put(z, r.state); eq([stagesOf(z, ix), shop(z).prog.gone.length, z.state.loads[0].snap.rows[0].id], [['cut', 'painted', 'shipped'], 0, ix], 'what was done of theirs is done of it, and it is on the truck'); ok(z.state.prodStages.some((s) => s.id === 'painted'), 'the stage that is used is there again'); }
  const big = Me.merge3(start, x3.state, x3.state); eq(big.asks.length, 0, 'a copy with itself');
}

// ---- through the server ----
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'dc-shop-')), settle = async () => { for (let i = 0; i < 6; i++) await new Promise((r) => setTimeout(r, 12)); }; let K = 0;
const ALL = ['detail', 'issue', 'status', 'unlock', 'manage'], who = (name, rights = ALL, phases = null) => ({ id: name.toLowerCase().padEnd(16, '0'), name, rights, phases });
function newRoom(text, dir = path.join(TMP, 'p' + ++K)) { if (text) Store.make(dir, text, { by: 'Ana' }); const lines = new Map(), R = new Room(new Store(dir), { send: (c, m) => lines.get(c)?.(m), all: (m, x) => { for (const [k, f] of lines) if (k !== x) f(m); }, drop: (c) => lines.get(c)?.drop?.() }); R.open(); R.lines = lines; R.dir = dir; return R; }
async function person(R, w) {
  const m = new Md.Model(Md.starterState('own')), live = createLive(() => m), says = [], refused = [];
  const transport = (h) => { const id = 'k' + ++K; let open = true; const f = (msg) => { const b = pack(msg); queueMicrotask(() => { if (open) h.message(b); }); }; f.drop = () => { if (!open) return; open = false; R.lines.delete(id); if (R.conns.has(id)) R.leave(id); h.close('gone', 1012); }; R.lines.set(id, f); queueMicrotask(() => h.open()); return { send: (b) => { if (!open) return; const x = unpack(b); if (x.t === 'hello') R.join(id, w, x.b); else R.message(id, x); }, close: () => f.drop() }; };
  const c = new LiveClient({ adapter: live, transport, name: w.name, proof: { t: 'x' } }); c.on('warn', (b) => says.push(b)); c.on('refused', (r) => refused.push(r)); live.bind(c); c.connect(); await settle();
  return { m, live, c, refused, why: () => says.filter((x) => x.dc === 'why').at(-1), says };
}
{
  const m = sampleModel(), P = shop(m).pieces, two = P[0].id; m.change('ph', (tx) => { tx.s.phases = [{ n: 1, name: 'One' }, { n: 2, name: 'Two' }]; tx.updateMember(two, { phase: 2 }); return true; });
  const R = newRoom(m.toJSON()), boss = await person(R, who('Ana')), det = await person(R, who('Dan', ['detail'])), sh = await person(R, who('Sol', ['status'])), iss = await person(R, who('Iris', ['issue'])), look = await person(R, who('Lou', [])), one = await person(R, who('Pat', ['status', 'detail'], [1]));
  const n = () => R.model.state.prodLog?.length || 0, same = (p) => p.live.hash() === R.live.hash(), all = [boss, det, sh, iss, look, one], ids = P.filter((p) => p.id !== two && p.phase === 1 && p.type === 'beam').map((p) => p.id);
  say(sh.m, ids.slice(0, 2), ['cut']); await settle(); ok(n() === 1 && all.every(same), 'who has the shop\'s right marks a piece, and all see it', [n(), sh.refused]); eq(stagesOf(look.m, ids[0]), ['cut'], 'also who may only look');
  for (const [p, name] of [[det, 'detail'], [iss, 'issue']]) { say(p.m, [ids[2]], ['cut']); await settle(); ok(n() === 1 && p.refused.length === 1 && p.why().right === 'status' && same(p), name + ' alone may not: it is put back and said why', p.why()); }
  say(look.m, [ids[2]], ['cut']); await settle(); ok(n() === 1 && same(look), 'nor who may only look');
  sh.m.change('x', (tx) => (tx.updateMember(ids[0], { profile: 'W16x31' }), true)); await settle(); ok(sh.why()?.right === 'detail' && same(sh), 'and the shop does not change the steel');
  { const id = truck(sh.m, [ids[0]]); await settle(); ok(R.model.state.loads?.[0]?.snap?.rows.length === 1 && all.every(same), 'a load planned and sent'); const c = shop(sh.m); sh.m.change('got', (tx) => (Ld.receive(tx, c, id, { d: '2026-03-05' }), true)); await settle(); eq(stagesOf(boss.m, ids[0]), ['cut', 'shipped', 'received'], 'and received'); }
  det.m.change('lot', (tx) => { tx.s.lots = [{ id: Rec.newId(tx, [], 'lot'), name: 'L', ids }]; return true; }); await settle(); ok(!R.model.state.lots && same(det), 'a lot needs the shop\'s right too');
  say(one.m, [ids[2]], ['cut']); await settle(); ok(n() === 4 && !one.refused.length, 'by phase: his own', [n(), one.refused]); say(one.m, [two], ['cut']); await settle(); ok(n() === 4 && one.why()?.code === 'phase' && one.why().phase === 2 && same(one), 'another phase: put back', one.why());
  det.m.change('x', (tx) => (tx.updateMember(ids[0], { profile: 'W16x31' }), true)); await settle(); ok(shop(sh.m).prog.check.some((x) => x.p.id === ids[0]) && all.every(same), 'a piece changed after it was shipped is to check in every window');
  // versions with a name
  const keep = async (p, name, more = {}) => { const text = await Ve.packVersion(p.m.state); p.m.change('keep', (tx) => { Ve.addVersion(tx, { name, date: '2026-03-06 10:00', n: { members: 1, conns: 1, kg: 1 }, ...more }, text, p.m.refFiles); return true; }); await settle(); }, N = () => R.model.state.versions?.length || 0;
  await keep(det, 'Dan 1'); await keep(one, 'Pat 1'); ok(N() === 2 && all.every((p) => p.m.refFiles.has(R.model.state.versions[0].hash)), 'who details keeps versions, also with one phase, and all have what is in them', [N(), one.why()]); await keep(iss, 'Issue A', { issue: true }); eq(N(), 3, 'who issues keeps one with the issue'); await keep(sh, 'Sol'); ok(N() === 3 && sh.why().right === 'detail', 'the shop does not'); one.m.change('d', (tx) => { Ve.removeVersion(tx, tx.s.versions[0].id); return true; }); await settle(); ok(N() === 3 && one.why().code === 'whole', 'with one phase nobody takes one away', one.why());
  // the server's history and the comparison
  const q0 = R.q, at = R.roll('auto', who('Ana')); eq(at, q0, 'a version of the server'); boss.m.change('x', (tx) => { tx.removeMembers([ids[1]]); tx.updateMember(ids[2], { profile: 'W18x35' }); return true; }); say(sh.m, [ids[3]], ['cut']); await settle(); ok(all.every(same), 'work goes on');
  const old = new Md.Model(); old.load(R.fileAt(q0)); const C = Di.compareModels(made(old.state), made(boss.m.state)), mem = C.rows.filter((r) => r.list === 'members' && !r.only && r.changes.some((c) => c.k === 'profile') || r.list === 'members' && r.state !== 'changed').map((r) => [r.state, r.id || r.was]).sort(); eq([C.match.way, mem], ['ids', [['changed', ids[2]], ['gone', ids[1]]].sort()], 'its file compared with the model: what was done since, and nothing else'); const J = R.edits(q0); eq(J.map((e) => e.by), ['Sol', 'Ana'], 'as its history says, with who did it'); const GG = Mm.madeGroups(C, made(boss.m.state)); eq([GG.get('-' + ids[1])?.k, GG.get(ids[2])?.k], ['gone', 'old'], 'and what was already cut of it');
  ok(!C.rows.some((r) => r.list === 'settings'), 'the shop\'s work is not told as a change of the model', C.rows.filter((r) => r.list === 'settings').map((r) => r.id));
  // going back there
  const log = JSON.stringify(R.model.state.prodLog), vers = N(); ok(R.goBack(q0, who('Ana')), 'back to it'); await new Promise((r) => setTimeout(r, 1500)); await settle(); eq([JSON.stringify(R.model.state.prodLog) === log, N(), R.model.state.loads.length], [true, vers, 1], 'the model is that of then; what the shop did since, the truck and the versions stay'); const back = Di.compareModels(made(old.state), made(R.model.state)); eq(back.rows.length, 0, 'no difference with that version'); ok(all.every((p) => p.c.status === 'live' && same(p)), 'in every window', all.map((p) => p.c.status)); eq(stagesOf(sh.m, ids[3]), ['cut'], 'what was cut since is cut'); ok(St.has(shop(sh.m).prog, ids[1], 'cut'), 'the beam that came back is cut, as it was');
  ok(R.goBack(q0, who('Ana'), true) && (R.model.state.prodLog.length < JSON.parse(log).length), 'when asked, that goes back too', R.model.state.prodLog.length);
  for (const p of all) p.c.leave(); const again = newRoom(null, R.dir); eq(again.live.hash(), R.live.hash(), 'and the server starts with the same');
}
{ // a copy taken away: both marked the same piece
  const m = sampleModel(), b = shop(m).pieces.filter((p) => p.mark === 'B1').map((p) => p.id); say(m, b, ['cut']); const R = newRoom(m.toJSON()), boss = await person(R, who('Ana')), away = new Md.Model(); away.load(R.takeCopy(who('Ana'), '0123456789abcdef')); away.takeIdBlock?.(); ok(away.state.copyOf.q === R.q, 'a copy');
  off(boss.m, [b[0]], ['cut']); say(boss.m, [b[0]], ['issued']); await settle(); off(away, [b[0]], ['cut']); say(away, [b[0], b[1]], ['cut', 'painted']); { const text = await Ve.packVersion(away.state); away.change('k', (tx) => { Ve.addVersion(tx, { name: 'On the road', date: '2026-03-06 10:00', n: { members: 1, conns: 1, kg: 1 } }, text, away.refFiles); return true; }); }
  const plan = R.plan(away.toJSON(), undefined, who('Ana'), '0123456789abcdef'); const S = plan.clashes.filter((c) => c.why === 'status'); ok(S.length >= 1 && plan.clashes.length === S.length && S.every((c) => c.can && c.what.list === 'prodLog'), 'whose word is the last is asked', plan.clashes); eq(JSON.parse(S[0].theirs), ['issued'], 'with what the project says');
  const mine = Object.fromEntries(S.map((c) => [c.id, 'mine'])), look = R.look(plan.id, mine, who('Ana')); eq(look.refused, [], 'the copy\'s can go in'); const r = R.join3(plan.id, {}, R.q, who('Ana'), 'join'); ok(r.done, 'the project\'s stays', r); await settle(); eq([stagesOf(boss.m, b[0]), stagesOf(boss.m, b[1])], [['issued'], ['cut', 'painted']], 'of that piece; of the other the copy\'s goes in'); ok(boss.live.hash() === R.live.hash() && R.model.state.versions?.length === 1 && !!R.text(R.model.state.versions[0].hash), 'with its version and what it holds');
  const p2 = R.plan(away.toJSON(), undefined, who('Ana'), '0123456789abcdef'); eq(p2.things, 0, 'joined again: nothing twice'); boss.c.leave();
}
{ // and the copy's word taken
  const m = sampleModel(), b = shop(m).pieces.filter((p) => p.mark === 'B1').map((p) => p.id); say(m, b, ['cut']); const R = newRoom(m.toJSON()), boss = await person(R, who('Ana')), away = new Md.Model(); away.load(R.takeCopy(who('Ana'), '0123456789abcdef')); away.takeIdBlock?.(); off(boss.m, [b[0]], ['cut']); await settle(); say(away, [b[0], b[1]], ['cut', 'painted']); off(away, [b[0], b[1]], ['cut']);
  const plan = R.plan(away.toJSON(), undefined, who('Ana'), '0123456789abcdef'), take = Object.fromEntries(plan.clashes.map((c) => [c.id, 'mine'])), l = R.look(plan.id, take, who('Ana')); eq(l.refused, [], 'taken: it fits'); const r = R.join3(plan.id, take, R.q, who('Ana'), 'join'); await settle(); eq([r.done, stagesOf(boss.m, b[0]), stagesOf(boss.m, b[1])], [true, ['painted'], ['painted']], 'and is the last word');
  boss.c.leave();
}
{ // the words are there in the three languages
  const L = ['en', 'es-MX', 'es-ES'].map(strings), used = ['app/cmp-made.js', 'app/cmp-central.js', 'app/cmp-merge-ui.js', 'app/ver-ui.js', 'server/web/project.js'].flatMap((f) => [...fs.readFileSync(path.join(HERE, f), 'utf8').matchAll(/\b(?:t|tr)\('([a-z][\w.-]+[a-z\d])'/g)].map((x) => x[1])); eq(used.filter((k) => !L.every((l) => l[k])), [], 'every word');
}
fs.rmSync(TMP, { recursive: true, force: true }); console.log(`${fail ? 'FAILED' : 'passed'}: ${pass} ok, ${fail} failed`); process.exit(fail ? 1 : 0);
