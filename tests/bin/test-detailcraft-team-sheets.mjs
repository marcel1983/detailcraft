#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/** Drawing sheets and their marks issued in a project of the shop's server by who has only a zone or a phase of it (server/sheet-owners.mjs, app/central-rights.js): whose pieces a sheet is of is told by the server, also when
 *  the window says something else. Made-up models.
 *  Run: node bin/test-detailcraft-team-sheets.mjs */
import { newRoom, person, who, ok, done, beam, column, cast, go, settle, same, why, Md, app, bring, openAt, open } from '../lib/room-kit.mjs';
const Z = await app('zones.js'), { build } = await app('build.js'), Mk = await app('marks.js'), Mr = await app('mark-rules.js'), Is = await app('issues.js'), Km = await app('kept-marks.js'), Dw = await app('drawings.js'), Sh = await app('shop.js'), { refuseEarly } = await app('central-early.js'), Ps = await app('part-sheets.js');
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m, [a, b]), box = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], zone = (id, name, pts) => ({ id, ...Z.cleanZone({ name, pts, z: null, edge: 0 }).zone, id });
const A = zone('zn-1', 'North', box(-1000, -1000, 12000, 9000)), B = zone('zn-2', 'South', box(12000.5, -1000, 26000, 9000)), by = (name, zones, o = {}) => ({ ...who(name, ['detail', 'issue']), kinds: null, zones: zones.map((z) => z.id), places: zones, ...o }), P = (name, phases) => ({ ...who(name, ['detail', 'issue'], phases), kinds: null });
const add = (p, v) => ({ o: 'add', path: p.split('/'), id: v.id, v }), put = (p, v) => ({ o: 'put', path: p.split('/'), v }), del = (p, id) => ({ o: 'del', path: p.split('/'), id });
let N = 100; const raw = async (p, ops) => { const n = p.c.n + ++N; p.says.length = 0; p.R.message(p.line, { t: 'edit', n, b: { label: 'by hand', ops: [].concat(ops), touched: [], seen: p.R.q } }); await settle(); const w = why(p); return w && w.n === n ? w.code : 'in'; };
/** North, phase 1: two W16X31 and a W12X26. South, of the phase that is asked for: two W18X35 and a W21X44. The columns are alike; each phase has marks of its own. */
function site(two = 1) {
  const m = new Md.Model(Md.starterState('Site')), id = {}; go(m, (tx) => {
    id.n1 = tx.addMember(beam({ start: [0, 0, 4000], end: [6000, 0, 4000] })); id.n2 = tx.addMember(beam({ start: [0, 3000, 4000], end: [6000, 3000, 4000] })); id.n3 = tx.addMember(beam({ profile: 'W12X26', start: [0, 6000, 4000], end: [6000, 6000, 4000] }));
    id.s1 = tx.addMember(beam({ profile: 'W18X35', phase: two, start: [15000, 0, 4000], end: [21000, 0, 4000] })); id.s2 = tx.addMember(beam({ profile: 'W18X35', phase: two, start: [15000, 3000, 4000], end: [21000, 3000, 4000] }));
    id.s3 = tx.addMember(beam({ profile: 'W21X44', phase: two, start: [15000, 6000, 4000], end: [21000, 6000, 4000] })); id.cn = tx.addMember(column(0, 0)); id.cs = tx.addMember(column(15000, 0, { phase: two })); id.fn = tx.addFooting({ x: 0, y: 0 }); id.fs = tx.addFooting({ x: 15000, y: 0, L: 2000, phase: two }); id.wall = tx.addRc(cast(3000, 1500));
  }); return { m, id };
}
const look = (state) => { const built = build(state), o = Mr.markOpts(state), marks = Mk.markParts(built, o); marks.footingMark = Mk.markFootings(state.footings, o); return { built, marks }; };
const sets = (state) => { const { built, marks } = look(state); return { marks, built, shop: Sh.shopSet(built, marks, { state, model: 'x', date: '2026-12-25', issues: state.issues }), dwg: Dw.drawingSet(state, built, marks, { date: '2026-12-25' }) }; };
/** As the windows do it. */
function issue(p, of, pick) { const s = sets(p.m.state), set = s[of], l = Is.planIssue(set.sheets, p.m.state.issues, set.sheets.filter(pick).map((x) => x.id), { date: '2026-12-25', plain: set.plain() }), ids = new Set(l.map((x) => x.sheet)), kept = Km.keptFrom(s.marks, p.m.state.footings, set.sheets.filter((x) => ids.has(x.id))); go(p.m, (tx) => { tx.addIssues(l); tx.keepMarks(kept); }); return l.map((x) => x.sheet); }
const tried = async (p, of, pick) => { p.says.length = 0; const l = issue(p, of, pick); await settle(); if (!l.length) return 'none'; const w = why(p); return w ? w.code : 'in'; }, is = (s) => (x) => x.id === s;
const rec = (sheet, number, o = {}) => ({ id: sheet + '|A', sheet, number, rev: 'A', date: '2026-12-25', note: '', hash: 'AABBCCDD', ...o });

for (const [name, me, he, code] of [['a zone', by('Ann', [A]), by('Bob', [B]), 'zone'], ['a phase', P('Ann', [1]), P('Bob', [2]), 'phase']]) {
  const one = name === 'a zone', { m, id } = site(one ? 1 : 2), R = newRoom(m.toJSON()), a = await person(R, me), b = await person(R, he), { marks } = look(m.state), mk = (k) => marks.partMark.get(id[k]), am = (k) => marks.asmMark.get(id[k]); refuseEarly(a.c, { model: () => a.m, me: () => a.who, why: (n, w) => a.says.push({ dc: 'why', n, ...w }) });
  eq([mk('n1'), mk('n3') === mk('n1'), mk('s1') === mk('n1'), mk('cn') === mk('cs')], [mk('n2'), false, false, one], name + ': the marks are what the test needs');
  eq([await tried(a, 'shop', is('shop:' + mk('n3'))), await tried(a, 'shop', is('shop:' + mk('n1'))), await tried(b, 'shop', is('shop:' + mk('s1')))], ['in', 'in', 'in'], name + ': the part drawings of what is his'); ok(same(a, b, R) && R.model.state.issues.length === 3 && R.model.state.keptMarks.length > 0, 'all have it, with the marks kept', R.model.state.issues);
  eq([await tried(a, 'shop', is('shop:' + mk('cs'))), await tried(b, 'shop', is('shop:' + mk('cn')))], [code, code], name + ': one that counts a piece of the other side is not his'); ok(same(a, b, R) && why(b), 'and is put back');
  eq([await tried(a, 'dwg', is('assembly:' + am('n1'))), await tried(a, 'dwg', is('assembly:' + am('cs')))], ['in', code], name + ': assembly drawings the same');
  // plans and elevations are of what is on them
  const lv = m.state.levels.map((l) => 'plan:' + l.name), plan = lv.find((s) => sets(m.state).dwg.sheets.some(is(s))); ok(!!plan, 'there is a plan', lv); eq(await tried(a, 'dwg', is(plan)), code, name + ': a plan with the other side on it');
  // a window made by hand
  const st = R.model.state, k = st.keptMarks.find((x) => x.id === 'part:' + mk('n1')), form = (q) => Km.keptFrom(marks, []).find((x) => x.id === 'part:' + mk(q)).s, sN = form('n1'), sS = form('s3'), own = { ['part:' + id.n1]: 'AABBCCDD' }, h = R.live.hash(); ok(!!k && !!sN && !!sS, 'its prints');
  const lies = {
    'a sheet of the other side that says it is of hers': add('issues', { ...rec('shop:' + mk('s1'), mk('s1'), { parts: own }), rev: 'B', id: 'shop:' + mk('s1') + '|B' }),
    'the same with her number on it': add('issues', { ...rec('shop:' + mk('s1'), mk('n1'), { parts: own }), rev: 'B', id: 'shop:' + mk('s1') + '|B' }),
    'her sheet with the number of the other side': add('issues', { ...rec('shop:' + mk('n1'), mk('s1'), { parts: own }), rev: 'B', id: 'shop:' + mk('n1') + '|B' }),
    'her sheet that says it covers the other part': add('issues', { ...rec('shop:' + mk('n1'), mk('n1'), { parts: own, covers: [mk('n1'), mk('s1')] }), rev: 'B', id: 'shop:' + mk('n1') + '|B' }),
    'an assembly of the other side': add('issues', rec('assembly:' + am('s1'), 'A-' + am('s1'), { parts: own })),
    'a mark nobody has': add('issues', rec('shop:zz99', 'zz99', { parts: own })),
    'a plan that names only hers': add('issues', rec(plan, 'GA-01', { parts: own })),
    'a plan that is not there': add('issues', rec('plan:Nowhere', 'GA-01', { parts: own })),
    'the anchors': add('issues', rec('anchor:1', 'GA-09', { parts: own })), 'a sheet of parts that is not there': add('issues', rec('parts:7', 'PS-1', { parts: own, covers: [mk('n1')] })),
    'the mark of the other side kept for her piece': add('keptMarks', { id: 'part:' + mk('cs'), m: mk('cs'), p: 1, s: sN, ids: [id.n1] }),
    'a new mark kept with the form of the other side': add('keptMarks', { id: 'part:b77', m: 'b77', p: one ? 1 : 2, s: sS, ids: [id.n1] }),
    'her kept mark given the form of the other side': [put('keptMarks/#part:' + mk('n1') + '/s', sS), put('keptMarks/#part:' + mk('n1') + '/p', one ? 1 : 2)], 'the kept mark of the other side let go': del('keptMarks', 'part:' + mk('s1')), 'their issue taken away': del('issues', 'shop:' + mk('s1') + '|A'), 'their issue changed': put('issues/#shop:' + mk('s1') + '|A/note', 'x'),
    'a sheet of hers and one of theirs together': [add('issues', { ...rec('shop:' + mk('n1'), mk('n1')), rev: 'B', id: 'shop:' + mk('n1') + '|B' }), add('issues', { ...rec('shop:' + mk('s1'), mk('s1')), rev: 'B', id: 'shop:' + mk('s1') + '|B' })],
  };
  for (const [what, op] of Object.entries(lies)) { const r = await raw(a, op); ok([code, 'whole', 'invalid'].includes(r), name + ', by hand: ' + what, r); if (R.live.hash() !== h) { ok(false, 'nothing went in: ' + what); break; } }
  eq([await raw(a, add('issues', { ...rec('shop:' + mk('n1'), mk('n1')), rev: 'B', id: 'shop:' + mk('n1') + '|B' })), await raw(a, put('issues/#shop:' + mk('n1') + '|B/note', 'x')), await raw(a, del('issues', 'shop:' + mk('n1') + '|B'))], ['in', 'in', 'in'], name + ': an honest one by hand, changed, and taken away');
  { // her own part drawing under the number of a plan: it is said of her sheet only. The plan's own revision, what the shop goes by and what the others see of theirs stay as they were; and a number is what it is after cleaning
    const Pr = await app('prod-state.js'), z = await person(R, who('Zed')); eq(await tried(z, 'dwg', is(plan)), 'in', name + ': the plan is issued'); const seen = () => { const st = R.model.state, s = sets(st), { by, gone, check } = Pr.progress(st, Pr.piecesOf(st, s.built, s.marks), Pr.revsOf(st), s.marks), revs = Pr.revsOf(st), kiss = Is.revsByNumber(st.issues), marks = [...new Set([...s.marks.partMark.values(), ...[...s.marks.asmMark.values()].map((x) => 'A-' + x)])].filter((x) => x !== mk('n1')); return JSON.stringify([[...Is.sheetStatus(s.dwg.sheets, st.issues)], Is.sheetLog(st.issues, plan), marks.map((x) => [x, revs.get(x), kiss.get(x)]), [...by], gone, check, st.keptMarks]); }, no = R.model.state.issues.find((x) => x.sheet === plan).number, was = seen();
    const mine = { ...rec('shop:' + mk('n1'), no), rev: 'C', id: 'shop:' + mk('n1') + '|C' }; ok(/^GA-/.test(no) && await raw(a, add('issues', mine)) === 'in', name + ': hers under the number of a plan'); eq(seen(), was, name + ': and nothing of the plan or of the other side is another one'); eq(await raw(a, del('issues', mine.id)), 'in', 'taken away');
    for (const n of [' ' + mk('s1'), mk('s1') + ' ', mk('s1') + '\u0000', 'A-' + am('s1') + ' ', mk('s1') + ' '.repeat(40) + 'x']) { const h2 = R.live.hash(), r = await raw(a, add('issues', { ...mine, number: n })), got = R.model.state.issues.find((x) => x.id === mine.id); if (r === 'in') await raw(a, del('issues', mine.id)); ok([code, 'whole', 'invalid'].includes(r) && R.live.hash() === h2, name + ': the other side\'s number with something around it: ' + JSON.stringify(n), [r, got?.number]); }
    { const r = await raw(a, add('issues', { ...mine, number: mk('n1'), covers: [mk('n1'), ' ' + mk('s1')] })); if (r === 'in') await raw(a, del('issues', mine.id)); ok(r !== 'in', name + ': the same in what it covers', r); }
    { const r = await raw(a, add('issues', { ...mine, number: '\u200b' + mk('s1') })); ok(r !== 'in' || seen() === was, name + ': one that only looks like it is another number, and changes nothing', r); if (r === 'in') await raw(a, del('issues', mine.id)); }
    await raw(z, del('issues', R.model.state.issues.find((x) => x.sheet === plan).id)); z.end();
  }
  // without the right, and with it for everything
  const c = await person(R, { ...me, id: 'c'.repeat(16), name: 'Eve', rights: ['detail'] }), z = await person(R, who('Zoe')); eq([await tried(c, 'shop', is('shop:' + mk('n1'))), await tried(z, 'shop', is('shop:' + mk('cn'))), await tried(z, 'dwg', is(plan))], ['none', 'in', 'in'], name + ': who has the whole job issues the rest'); for (const p of [a, b, c, z]) p.end();
}

{ // a plan with only his on it; concrete on a plan
  const { m, id } = site(); go(m, (tx) => tx.updateMember(id.s1, { start: [15000, 0, 9000], end: [21000, 0, 9000] })); go(m, (tx) => tx.updateMember(id.s2, { start: [15000, 3000, 9000], end: [21000, 3000, 9000] })); go(m, (tx) => { tx.removeMembers([id.cs, id.s3]); tx.removeFootings([id.fs]); tx.setLevels?.([{ name: 'Low', z: 4000 }, { name: 'High', z: 9000 }]); });
  if (m.state.levels.length >= 2 && m.state.levels.some((l) => l.name === 'High')) { const R = newRoom(m.toJSON()), a = await person(R, by('Ann', [A])); eq([await tried(a, 'dwg', is('plan:Low')), await tried(a, 'dwg', is('plan:High'))], ['in', 'zone'], 'a plan with only hers on it is hers'); eq([await tried(a, 'dwg', is('elevation:x:1')), sets(m.state).dwg.sheets.some(is('elevation:x:1'))], ['in', true], 'an elevation too'); a.end(); } else ok(false, 'levels', m.state.levels);
}

{ // several parts on one sheet
  const { m, id } = site(), pl = (x, y, w, o = {}) => ({ type: 'plate', profile: 'PL10x' + w, material: 'A36', position: 'middle', rotation: 0, start: [x, y, 5000], end: [x + 300, y, 5000], phase: 1, ...o }); go(m, (tx) => { id.p1 = tx.addMember(pl(1000, 1000, 100)); id.p2 = tx.addMember(pl(1000, 2000, 120)); id.q1 = tx.addMember(pl(16000, 1000, 140)); id.q2 = tx.addMember(pl(16000, 2000, 160)); });
  const { marks, built } = look(m.state), mk = (k) => marks.partMark.get(id[k]), num = (n, l) => ({ id: 'ps' + n, number: 'PS-' + n, parts: l.map((k) => id[k]), forms: l.map((k) => marks.print('shop', id[k])) }); void built;
  go(m, (tx) => { for (const x of [num(1, ['p1', 'p2']), num(2, ['p1', 'q1'])]) { const { id: _, ...r } = x; tx.setSheetRecord('partSheets', r); } }); const recs = m.state.partSheets || []; ok(recs.length === 2, 'two sheets of parts', recs); const on = recs.map((r) => Ps.marksOn(r, m.state, marks));
  const R = newRoom(m.toJSON()), a = await person(R, by('Ann', [A])), sh = (i, covers) => add('issues', rec('parts:' + recs[i].id, recs[i].number, { covers })); eq([on[0].length, on[1].length, await raw(a, sh(1, [mk('p1')])), await raw(a, sh(0, [mk('p1'), mk('q2')])), await raw(a, sh(0, [mk('p1'), mk('p2')]))], [2, 1, 'zone', 'zone', 'in'].map((v, i) => (i === 1 ? on[1].length : v)), 'by its record and by what it says it covers'); a.end();
}

{ // a copy with issues brought back
  const { m, id } = site(), R = newRoom(m.toJSON()), c = openAt(R.fileAt(R.q)), { marks } = look(m.state), mk = (k) => marks.partMark.get(id[k]); go(c, (tx) => tx.updateMember(id.n3, { name: 'x' })); issue({ m: c }, 'shop', () => true); const r = bring(R, c.toJSON(), by('Ann', [A]), {}, R.q), got = R.model.state.issues.map((x) => x.sheet).sort();
  eq(got, ['shop:' + mk('n1'), 'shop:' + mk('n3')].sort(), 'only what is of her part comes in'); ok(r.l.refused.length > 0 && r.l.refused.every((x) => x.code === 'zone'), 'the rest is named', r.l.refused); eq(R.model.state.keptMarks.map((x) => x.m).sort(), [mk('n1'), mk('n3')].sort(), 'and its marks'); void open;
}

{ // how long it holds the others
  const m = new Md.Model(Md.starterState('Big')); go(m, (tx) => { for (let i = 0; i < 4000; i++) tx.addMember(beam({ profile: i % 2 ? 'W16X31' : 'W18X35', start: [i % 2 * 15000 + i % 40 * 100, (i / 40 | 0) * 60, 4000], end: [i % 2 * 15000 + i % 40 * 100 + 5000, (i / 40 | 0) * 60, 4000] })); });
  const R = newRoom(m.toJSON()), { marks } = look(m.state), k = marks.partMark.get(m.state.members[0].id), t = performance.now(), Ann = by('Ann', [zone('zn-1', 'N', box(-1000, -1000, 14000, 9000))]), w = R._decide(null, [add('issues', rec('shop:' + k, k))], [], 0, Ann), first = performance.now() - t, t2 = performance.now(), w2 = R._decide(null, [add('issues', rec('shop:' + k, k))], [], 0, Ann), then = performance.now() - t2, t3 = performance.now(), w3 = R._decide(null, [put('members/#' + m.state.members[0].id + '/rotation', 90)], [], 0, Ann), plain = performance.now() - t3;
  eq([w, w2, w3], [null, null, null], 'it goes in'); ok(first < 6000 && then < 4000, 'without a long wait', [first, then]); console.log(`  a sheet issued in 4,000 members by who has a zone: ${Math.round(first)} ms the first time, then ${Math.round(then)}; any other edit ${Math.round(plain)}`);
}
done('team-sheets');
