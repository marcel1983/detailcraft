#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-tank-edition.mjs — a tank to API 650, 13th edition, in the model: what a new tank starts with and what the form offers (tank-rec.js, tank-form.js); the change from the 10th edition in words
 * (tank-edition.js); file version 28 and what it does not do to other files; live sharing, comparison, joining, copy, turn, undo; and the laps of the bottom at the edge, 300 mm apart, measured on the welds made.
 *   node tests/bin/test-detailcraft-tank-edition.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), HERE = fs.existsSync(path.join(REPO, '..', 'server')) ? path.join(REPO, '..') : path.join(REPO, '..', '..'), app = (f) => import(pathToFileURL(path.join(HERE, 'app', f)).href), words = (l) => JSON.parse(fs.readFileSync(path.join(HERE, `app/lang/${l}.json`), 'utf8'));
const I = await app('i18n.js'); I.init({ strings: words('en') });
const { Model, readModel, VERSION_LAST } = await app('model.js'), { build } = await app('build.js'), { markParts } = await app('marks.js'), { putGen } = await app('gen-make.js'), { cleanRec, buildGen } = await app('gen-kinds.js'), R = await app('tank-rec.js'), F = await app('tank-form.js'), { editionWords } = await app('tank-edition.js'), { getProfile } = await app('profiles.js');
const Live = await app('live.js'), Me = await app('cmp-merge.js'), Di = await app('cmp-diff.js'), { mountWords } = await app('cmp-words.js'), T = await app('transform.js'), Cb = await app('clipboard.js'), { olderModel } = await app('older-copy.js');
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL ' + m); } }, eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m}: ${JSON.stringify(a)?.slice(0, 500)} against ${JSON.stringify(b)?.slice(0, 500)}`), throws = (f) => { try { f(); return ''; } catch (e) { return e.message || 'x'; } };
const profileOf = (n) => getProfile(n), put = (m, rec, more = {}) => m.change('g', (tx) => putGen(tx, { rec, tr: I.t, ...more })), N = 'api650-13', O = 'api650-10', look = (state) => { const b = build(state), k = markParts(b); return { state, built: b, marks: k }; };
const T12 = (o = {}, t = null) => cleanRec({ kind: 'tank', code: N, dia: 12000, liquid: { G: 1, ca: 0 }, courses: [1, 2, 3, 4].map(() => ({ h: 1800, t, mat: 'A36' })), stock: { l: 6000, w: 1830, trimL: 10, trimW: 10 }, ...o }), code = (o, c) => ({ ...structuredClone(o), code: c }), version = (m) => JSON.parse(m.toJSON()).version;

// ---- what is offered ----
{
  eq(R.newTank().code, N, 'a new tank starts with the 13th edition'); eq(R.TANK_DEFAULTS.code, 'none', 'a record without a code is still read as one without a standard'); eq(cleanRec({ kind: 'tank', dia: 5000, courses: [{ h: 1800, t: 6, mat: 'A36' }] }).code, 'none', 'and nobody gives it one');
  const field = F.TANK_FIELDS.flatMap((g) => g.fields).find((f) => f[0] === 'code'), list = (r) => field[2].offer(F.openTank(r)); eq(list(R.newTank()), [N, 'awwa-d100-21', 'none'], 'the 10th is not offered to a new tank'); eq(list(T12({ code: 'awwa-d100-21' })), [N, 'awwa-d100-21', 'none'], 'nor to one of another standard'); eq(list(T12({ code: O })), [N, O, 'awwa-d100-21', 'none'], 'one calculated with it keeps it');
  const d = F.openTank(T12({ code: O })); eq(cleanRec(F.closeTank(d)), T12({ code: O }), 'opened and closed it is still of the 10th'); d.code = N; eq(cleanRec(F.closeTank(d)), T12(), 'changed, only the code is another');
}
// ---- the change in words, and nothing silent ----
for (const l of ['en', 'es-MX', 'es-ES']) {
  I.init({ strings: words(l) }); const say = (o, t = null) => editionWords(T12({ ...o, code: O }, t), T12(o, t), profileOf), clean = (list, m) => ok(list.length && !list.some((s) => /gen\.|undefined|NaN|\{|…/.test(s)), `${l} ${m}: ${list.join(' | ')}`);
  const a = say({ bottom: { kind: 'butt' } }), b = say({ bottom: { kind: 'butt', beyond: 35 } }, 4.7625), c = say({}, 8), none = say({ liquid: { G: null, ca: null } }), rim = say({ dia: 20000, courses: [1, 2, 3, 4, 5].map(() => ({ h: 2400, t: 6.6858, mat: 'A573-70' })), bottom: { kind: 'butt', groove: 'v' } }); for (const [q, m] of [[a, 'left open'], [b, 'typed'], [c, 'same'], [none, 'without figures'], [rim, 'zone']]) clean(q, m);
  if (l === 'en') { eq(a.slice(0, 4), ['Course 1, thickness: before 3/16 in. (4.76 mm), now 1/4 in. (6.35 mm)', 'Outside fillet, shell to bottom: before 5 mm, now 7 mm', 'Inside fillet, shell to bottom: before 5 mm, now 7 mm', 'Bottom past the shell: before 33, now 52'].map((s, i) => (i ? a[i] : s)), 'the first course is thicker'); ok(a.length === 5 && /33.*52/.test(a[3]) && /^Bottom: before \d+ plates, now \d+/.test(a[4]), 'and what hangs on it: ' + a.join(' | ')); ok(b.length === 2 && /^No longer enough\. Course 1/.test(b[0]) && /50 mm/.test(b[1]), 'typed measures stay and are told: ' + b.join(' | ')); ok(c.length === 1 && /stay the same/.test(c[0]), 'nothing changes: said'); }
}
I.init({ strings: words('en') });
// ---- what the change does to the plates of the bottom and to the warnings, and faults of both editions with other figures ----
const lapT = (dia, l, w, inside, o = {}) => T12({ dia, courses: [1, 2, 3, 4].map(() => ({ h: 1200, t: 8, mat: 'A36' })), stock: { l, w, trimL: 10, trimW: 10 }, bottom: { kind: 'lap', t: 6.35 }, ring: { t: 8, mat: 'A36', inside, outside: 60 }, foot: { in: 8, out: 8 }, ...o });
{
  const words2 = (r) => editionWords(code(r, O), r, profileOf), cut = (r) => JSON.stringify(buildGen(r, { profileOf }).members.map((q) => [q.key, q.loop, q.profile])), told = [];
  for (const r of [lapT(12500, 2440, 1220, 800, { bottom: { kind: 'lap', t: 8 } }), lapT(14000, 6000, 1830, 800), lapT(15500, 6000, 1830, 800), lapT(15000, 2440, 1220, 800, { bottom: { kind: 'lap', t: 8 } }), lapT(12000, 6000, 1830, 800), lapT(9000, 6000, 1830, 700)]) {
    const a = buildGen(code(r, O), { profileOf }), b = buildGen(r, { profileOf }), say = words2(r), n = [a.stats.bottom.n, b.stats.bottom.n], same = cut(r) === cut(code(r, O)), quiet = /stay the same/.test(say[0]); told.push(quiet); ok(quiet ? same : say.length > 0, `${r.dia}: silent only when every plate is the same: ${say.join(' | ')}`); ok(same || say.some((q) => (n[0] === n[1] ? /^Bottom: \d+ plates as before, but/ : new RegExp(`^Bottom: before ${n[0]} plates, now ${n[1]}\\.`)).test(q)), `${r.dia}: ${n.join(' to ')} plates told: ${say.join(' | ')}`);
    for (const c of ['tank-lap-rim', 'tank-three', 'tank-sliver']) if (b.problems.some((p) => p.code === c) && !a.problems.some((p) => p.code === c)) ok(say.some((q) => q === 'New warning. ' + I.t('gen.prob.' + c, b.problems.find((p) => p.code === c).fills)), `${r.dia}: its new warning ${c} is told`);
  }
  ok(told.includes(true) && told.includes(false), 'both kinds are among them');
  const thin = T12({ dia: 20000, stock: { l: 12000, w: 2440, trimL: 10, trimW: 10 }, courses: [5.6, 6, 6, 6, 6].map((t, i) => ({ h: 2400, t, mat: i ? 'A36' : 'E 355 C' })) }), say = words2(thin); ok(say.length === 1 && /^It was a fault already/.test(say[0]) && /Before: Course 1: .*0\.3 mm \(liquid\).*Now: Course 1: .*0\.5 mm \(liquid\)/.test(say[0]), 'short in both, by more in the new one: ' + say.join(' | '));
}
// ---- the distance between places of three plates is that of the plates, not that along the edge; and what one layout keeps the other does not lose ----
{
  /** The least distance inside between such places, from the joints: of neighbouring rows, and from the edge of the lap on the annular plates; the lap taken off as the form does. */
  const inner = (r, res) => { const A = res.stats.bottom.at; let d = Infinity; A.forEach((q, i) => { for (const x of A[i + 1]?.xs || []) for (const y of q.xs) d = Math.min(d, Math.abs(x - y)); }); return d - r.bottom.over; };
  for (const [dia, l, w, inside] of [[6250, 2440, 1220, 600], [6500, 2440, 1220, 750], [7250, 2440, 1220, 1100], [18250, 2440, 1220, 900], [12000, 2440, 1220, 600], [13750, 3000, 1500, 620]]) {
    const r = lapT(dia, l, w, inside), res = buildGen(r, { profileOf }), b = res.stats.bottom, d = inner(r, res); ok(b.apart <= d + 0.01 && b.apart >= 300 && !res.problems.some((p) => p.code === 'tank-three'), `${dia} with ${inside}: ${b.apart} told, ${d} between joints, no false warning`);
  }
  const lay = (rec) => { const p = buildGen(rec, { profileOf }), b = p.stats.bottom; return Math.max(0, 300 - b.apart) + Math.max(0, 300 - (b.rim ?? 300)); }; ok(lay(lapT(17000, 2440, 1220, 620)) < 40, 'what cannot be kept is short by little: ' + lay(lapT(17000, 2440, 1220, 620)));
}
// ---- the file ----
const m = new Model(); put(m, T12({ bottom: { kind: 'lap' }, ring: { mat: 'A36' } })); const text = m.toJSON(), id = m.state.gens[0].id;
{
  eq([version(m), VERSION_LAST >= 28], [28, true], 'file version 28'); const back = new Model(); back.load(text); ok(back.toJSON() === text, 'opened and saved it is the same'); m.undo(); ok(version(m) < 22, 'undone, the file is as old as it was'); m.redo(); eq(version(m), 28, 'and again');
  const o = new Model(); put(o, T12({ code: O })); eq(version(o), 22, 'a tank of the 10th is written as before'); eq(o.state.gens[0].rec.code, O, 'with its code'); const g = o.state.gens[0]; put(o, code(g.rec, N), { id: g.id, keep: true }); eq([version(o), o.state.gens[0].rec.code], [28, N], 'changed: version 28'); o.undo(); eq([version(o), o.state.gens[0].rec.code], [22, O], 'one step back: the 10th');
  const here = new Set(Object.entries(await app('model.js')).filter(([k]) => /^VERSION_/.test(k) && k !== 'VERSION_LAST').map(([, v]) => v)); for (const v of [25, 26, 27, VERSION_LAST + 1]) if (!here.has(v)) ok(throws(() => readModel({ ...JSON.parse(text), version: v })), `version ${v} is refused, not read in part`);
  for (const c of ['api650-12', 'API650-13', '13', ['api650-13'], {}]) ok(R.cleanTank({ ...T12(), code: c }) === null, 'not read: ' + JSON.stringify(c)); ok(olderModel(m, look(m.state)).why, 'no copy for 0.10: ' + olderModel(m, look(m.state)).why);
}
// ---- sharing, comparison, joining, copy, turn ----
{
  ok(Live.SCHEMA >= 25, 'live sharing 25'); const s = new Model(); put(s, T12({ code: O }, 8)); const start = s.toJSON(), a = new Model(), b = new Model(); a.load(start); b.load(start); const la = Live.createLive(() => a), lb = Live.createLive(() => b), wire = []; la.bind({ c: 1, on() {}, localChange: (x) => wire.push(x), undoStack: [], redoStack: [], pending: [], canUndo: () => false, canRedo: () => false });
  const g = a.state.gens[0].id; put(a, code(a.gen(g).rec, N), { id: g, keep: true }); const ops = wire.pop().ops; ok(lb.validate(ops) === null, 'let through: ' + lb.validate(ops)); lb.apply(ops, 'remote'); eq(b.gen(g), a.gen(g), 'the other has it'); ok(la.hash() === lb.hash(), 'both the same');
  const A = look(s.state), B = look(a.state), D = Di.compareModels(A, B), says = mountWords(D, A, B).changes(D.rows.find((q) => q.list === 'gens')); ok(says.some((x) => /10th ed.*13th ed/.test(x)), 'in words: ' + says.join(' | '));
  const y = new Model(); y.load(start); y.change('b', (tx) => tx.addMember({ type: 'beam', profile: 'W12x19', start: [0, 9000, 0], end: [3000, 9000, 0] })); const r = Me.merge3(s.state, a.state, y.state); ok(!r.asks.length && r.state.gens[0].rec.code === N, 'joined with a beam of another');
  const w = new Model(); w.load(text); const refs = w.state.members.map((q) => ({ kind: 'member', id: q.id })), clip = Cb.readClip(JSON.parse(JSON.stringify(Cb.copyClip(w.state, refs).clip))); w.change('p', (tx) => Cb.pasteInto(tx, clip, [20000, 0, 0])); eq(w.state.gens.map((q) => q.rec.code), [N, N], 'a copy is of the same edition'); w.change('t', (tx) => T.transformRefs(tx, tx.s, refs, T.rotateXf([0, 0, 0], 40))); eq([w.gen(id).rec.code, Math.round(w.gen(id).rec.angle)], [N, 40], 'turned too');
}
// ---- the laps at the edge of a bottom on annular plates (5.1.5.4.2): at least 300 mm between their fillets, from the welds themselves ----
{
  /** The least stretch of the edge between two straight fillets of the bottom that run out at it, and how many run out. */
  const rim = (res) => { const W = res.welds.filter((w) => w.type === 'fillet' && /^[EH]/.test(w.key) && w.path.length === 2 && Math.abs(w.path[0][2] - w.path[1][2]) < 1), far = Math.max(...W.flatMap((w) => w.path.map((p) => Math.hypot(p[0], p[1])))), at = W.flatMap((w) => w.path).filter((p) => Math.hypot(p[0], p[1]) > far - 25).map((p) => Math.atan2(p[1], p[0])).sort((a, b) => a - b); return { n: at.length, d: Math.min(...at.map((a, i) => (i ? a - at[i - 1] : a + 2 * Math.PI - at.at(-1)) * far)) }; };
  let kept = 0, told = 0; for (const D of [6000, 8000, 9500, 12000, 15000, 17000, 20000]) for (const [l, w] of [[6000, 1830], [2440, 1220], [12000, 2440]]) { if (D > 18000 && l === 2440) continue;   // more plates round than a tank may have
    const r = T12({ dia: D, bottom: { kind: 'lap', t: 6 }, ring: { t: 8, mat: 'A36' }, stock: { l, w, trimL: 10, trimW: 10 }, courses: [1, 2, 3, 4].map(() => ({ h: Math.min(1800, w - 30), t: 8, mat: 'A36' })) }), res = buildGen(r, { profileOf }), says = res.problems.filter((p) => p.code === 'tank-lap-rim'); if (res.problems.some((p) => p.hard)) { ok(false, `${D} ${l}: ` + JSON.stringify(res.problems.filter((p) => p.hard))); continue; }
    if (says.length) told++; else kept++; const q = rim(res); ok(says.length ? q.d < 320 : q.d >= 300, `${D} on ${l} x ${w}: ${Math.round(q.d)} mm between ${q.n} laps${says.length ? ', told' : ''}`);
  }
  console.log(`  laps at the edge: ${kept} layouts keep the 300 mm, ${told} say that they do not`); ok(kept > told, 'most of them keep it');
  const old = buildGen(T12({ code: O, bottom: { kind: 'lap', t: 6 }, ring: { t: 8 } }, 8), { profileOf }); ok(old.stats.bottom.rim === undefined && !old.problems.some((p) => p.code === 'tank-lap-rim'), 'the 10th edition does not ask for it'); const near = buildGen(T12({ bottom: { kind: 'lap', t: 6 }, ring: { t: 8, inside: 200, mat: 'A36' } }, 8), { profileOf }); ok(near.problems.some((p) => p.code === 'tank-lap-rim'), 'a lap 200 mm from the shell is told');
}
console.log(`tank-edition: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
