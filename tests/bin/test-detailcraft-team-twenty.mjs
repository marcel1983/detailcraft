#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/** Twenty made-up people on one project of the shop's server (server/room.mjs): steel, joints, concrete, grid lines and levels, lines that are cut and come back, and copies that were away for days with the
 *  numbers of an older program. Every thing somebody added is there at the end, on its own pieces, or he was told why not. Run: node bin/test-detailcraft-team-twenty.mjs [seed] */
import { Md, ok, done, settle, who, beam, column, cast, newRoom, person, same, go, openAt, bring, PID, K } from '../lib/room-kit.mjs';
const seed = Number(process.argv[2]) || 7; let s0 = seed; const rnd = () => { s0 = (s0 + 0x6d2b79f5) | 0; let x = Math.imul(s0 ^ (s0 >>> 15), 1 | s0); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return ((x ^ (x >>> 14)) >>> 0) / 2 ** 32; }, pick = (l) => l[Math.floor(rnd() * l.length)];
const m0 = new Md.Model(Md.starterState('Shop')); go(m0, (tx) => { for (let i = 0; i < 20; i++) { tx.addMember(beam({ start: [0, i * 2000, 4000], end: [6000, i * 2000, 4000] })); tx.addRc(cast(i * 3000, -5000)); } });
const R = newRoom(m0.toJSON()), S = () => R.model.state, P = [], N = 20; for (let i = 0; i < N; i++) P.push(await person(R, who('Person' + (i + 1))));
let tag = 0; const added = new Map(), shared = S().members.map((m) => m.id), cols = S().rc.elements.map((e) => e.id);
/** One thing nobody else makes: found again by its y, its x or its name. A bay is a beam on its own column with the joint between them. */
function add(m, by, i) {
  const y = 100000 + ++tag * 100, kind = ['bay', 'rc', 'level', 'grid'][i % 4]; added.set(y, { kind, by, p: m });
  if (kind === 'bay') go(m, (tx) => { const c = tx.addMember(column(0, y)), b = tx.addMember(beam({ start: [0, y, 4000], end: [6000, y, 4000] })); tx.addConnection({ type: 'sheartab', beam: b, end: 'start', column: c }); }, 't' + y);
  else if (kind === 'rc') go(m, (tx) => tx.addRc(cast(0, y)), 't' + y); else if (kind === 'level') go(m, (tx) => tx.setLevels([...m.state.levels, { name: 'T' + y, z: y }]), 't' + y); else go(m, (tx) => { const g = structuredClone(m.state.grids); g.x.push({ label: 'G' + tag, at: y }); tx.setGrids(g); }, 't' + y);
}
const there = (y, { kind }, st = S()) => (kind === 'bay' ? (() => { const b = st.members.find((m) => m.type === 'beam' && m.start[1] === y), c = st.members.find((m) => m.type === 'column' && m.start[1] === y), j = b && st.connections.find((q) => q.beam === b.id); return !!b && !!c && j?.column === c.id; })() : kind === 'rc' ? st.rc.elements.some((e) => e.y === y) : kind === 'level' ? st.levels.some((l) => l.z === y) : st.grids.x.some((g) => g.at === y));
// four take a copy away; two of them in a program that counts on in the file, from one and the same file
const T = R.takeCopy(who('Away1'), PID), away = [[openAt(T, true), 'Away1'], [openAt(T, true), 'Away2'], [openAt(R.takeCopy(who('Away3'), PID)), 'Away3'], [openAt(R.takeCopy(who('Away4'), PID)), 'Away4']];
let mine = 0, over = 0;
for (let round = 0; round < 12; round++) {
  for (const p of P) { if (!p.cut && rnd() < 0.15) p.off(); else if (p.cut && rnd() < 0.5) await p.on(); }
  for (const [i, p] of P.entries()) {
    if (rnd() < 0.6) add(p.m, 'p' + i, round + i);
    if (rnd() < 0.5) p.m.change('own', (tx) => tx.updateRc(cols[i], { w: 400 + 10 * ++mine % 900 }));
    if (rnd() < 0.3) { const id = pick(shared); if (p.m.state.members.some((m) => m.id === id)) p.m.change('all', (tx) => tx.updateMember(id, { profile: pick(['W18X35', 'W21X44', 'W24X55', 'W12X26']) })); }
    if (rnd() < 0.04) { p.m.undo(); for (const [y, a] of added) if (a.p === p.m && !there(y, a, p.m.state)) a.undone = true; }
    if (rnd() < 0.3) await settle(1);
  }
  for (const [k, [m, by]] of away.entries()) if (rnd() < 0.7) add(m, by, round + k); K.now += 6 * 3600e3; await settle(3);
  if (round === 5 || round === 11) for (const [m, by] of away) { const x = bring(R, m.toJSON(), who(by)); await settle(2); ok(x.r?.done, 'a copy is joined while the others work: ' + by, x.l?.need || x.l?.refused); ok(x.l.refused.length === 0 && x.l.clashes.length === 0, 'and nothing of it is left out: ' + by, [x.l.refused.slice(0, 3), x.l.clashes.slice(0, 3)]); }
}
for (const p of P) if (p.cut) await p.on(); for (let i = 0; i < 60 && P.some((p) => p.c.pending.length || !same(p, R)); i++) await settle(10);   // a line tries again after two seconds at most
ok(P.every((p) => same(p, R)), 'twenty windows and the server are the same', P.filter((p) => !same(p, R)).length); ok(P.every((p) => !p.c.pending.length), 'nothing waits', P.map((p) => [p.cut, p.c.status, p.c.pending.length, p.c.retryMs]).filter((x) => x[2]));
const lost = [...added].filter(([y, a]) => !there(y, a)), told = lost.filter(([y, a]) => a.undone || P.find((q) => q.m === a.p)?.refused.some((r) => r.label === 't' + y));
ok(told.length === lost.length && lost.length < 12, 'every thing added is there on its own pieces, but what its maker undid', [lost.length, lost.slice(0, 5).map(([y, a]) => [y, a.kind, a.by]), added.size]); ok(added.size > 100, 'there was work', added.size);
const y = new Map(S().members.map((m) => [m.id, m.start[1]])); ok(S().connections.every((c) => y.get(c.beam) === y.get(c.column) && y.has(c.beam)), 'no joint is on the piece of another person'); const ids = [...S().members, ...S().connections, ...S().rc.elements].map((x) => x.id); ok(new Set(ids).size === ids.length, 'no number twice');
for (const p of P) over += p.says.filter((x) => x.dc === 'over').length; ok(!Md.readModel(R.model.toJSON()).warnings.length, 'a sound file', Md.readModel(R.model.toJSON()).warnings);
R.store.close(); const X = newRoom(null, {}, R.dir); ok(X.live.hash() === R.live.hash() && X.q === R.q, 'the server started again has it all');
console.log(`seed ${seed}: ${added.size} things by ${N} people and ${away.length} copies, ${lost.length} undone, ${over} told, ${R.q} edits`);
done('team-twenty');
