#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-stair-check-model.mjs — what is said for the strength check of a stair, in a model: stored only when it was asked for, cleaned, undone, shared, copied, mirrored, compared, merged;
 * its report in three languages without a missing word, as PDF and CSV; a report without a sketch is the same file as before. DOM-free.
 *   node bin/test-detailcraft-stair-check-model.mjs
 */
import path from 'node:path';
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), APP = path.join(ROOT, 'public_html/assets/apps/detailcraft/dev'), load = (f) => import(pathToFileURL(path.join(APP, f)).href), words = (l) => JSON.parse(fs.readFileSync(path.join(APP, 'lang', l + '.json'), 'utf8'));
const I18n = await load('i18n.js'); I18n.init({ strings: words('en') });
const Md = await load('model.js'), { build } = await load('build.js'), Mk = await load('marks.js'), Mr = await load('mark-rules.js'), Cl = await load('clipboard.js'), Live = await load('live.js'), Di = await load('cmp-diff.js'), Me = await load('cmp-merge.js'), { olderModel } = await load('older-copy.js'), Tr = await load('transform.js');
const { defaults2, clean2, mirror2 } = await load('steelstair/stair-rec.js'), { build2 } = await load('steelstair/stair-make.js'), { checkDefaults, cleanCheck, WIND_DEFAULTS, SEIS_DEFAULTS, CHECK_FIELDS } = await load('steelstair/stair-check-rec.js'), { getProfile } = await load('profiles.js'), { rodProfile } = await load('rod-section.js'), { checkStair } = await load('stair-check/check.js'), Rp = await load('stair-check/report.js'), { reportPdf } = await load('frame/frame-pdf.js');
let pass = 0, fail = 0; const ok = (c, m, x = '') => { if (c) pass++; else { fail++; console.log('  FAIL ' + m + (x !== '' ? ' — ' + x : '')); } }, tidy = (v) => (Array.isArray(v) ? v.map(tidy) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, tidy(v[k])])) : v), eq = (a, b, m) => ok(JSON.stringify(tidy(a)) === JSON.stringify(tidy(b)), m, String(JSON.stringify(a)).slice(0, 300) + ' not ' + String(JSON.stringify(b)).slice(0, 300));
const start = () => new Md.Model(Md.starterState('Made-up stairs')), profileOf = (n) => getProfile(n, []) || rodProfile(n), look = (m) => { const built = build(m.state), marks = Mk.markParts(built, Mr.markOpts(m.state)); marks.footingMark = Mk.markFootings(m.state.footings, {}); return { state: m.state, built, marks }; };
const full = { ...checkDefaults('work'), method: 'ASD', wind: { ...WIND_DEFAULTS, v: 55 }, seis: { ...SEIS_DEFAULTS, dp: 18 } }, geom = (m) => JSON.stringify(build(m.state).parts.map((p) => [p.id, p.profileName, p.start, p.end, p.weight]));

console.log('stored');
const m = start(); let id; m.change('s', (tx) => { id = tx.addStair({ ...defaults2(), storeys: [{ rise: 3400 }] }); });
{
  ok(!('check' in m.stair(id)) && !/"check"/.test(JSON.stringify(JSON.parse(m.toJSON()).stairs)), 'never asked for: nothing is stored'); const before = m.toJSON(), g0 = geom(m);
  m.change('c', (tx) => tx.updateStair(id, { check: full })); eq(m.stair(id).check, cleanCheck(full), 'what was said is kept'); eq(geom(m), g0, 'no steel is changed by it'); const q = new Md.Model(); eq(q.load(m.toJSON()).warnings || [], [], 'opens without a word'); eq(q.stair(id).check, m.stair(id).check, 'and is the same'); eq(JSON.parse(m.toJSON()).version, 15, 'file 15');
  m.change('c', (tx) => tx.updateStair(id, { width: 1250 })); eq(m.stair(id).check, cleanCheck(full), 'another change leaves it'); m.undo(); m.undo(); eq(m.toJSON().replace(/"(updated|saved)[^,]*,/g, ''), before.replace(/"(updated|saved)[^,]*,/g, ''), 'undone: the file as it was'); m.redo(); ok(m.stair(id).check, 'redone');
  ok(/turns, landings and storeys/.test(olderModel(m, look(m)).why || ''), 'no copy for 0.10: said');
}
{ // files are not trusted
  for (const x of [null, 3, 'x', [], undefined]) eq(cleanCheck(x), undefined, 'nothing from ' + JSON.stringify(x)); eq(cleanCheck({ evil: 1, method: '<b>', use: {}, guard: 7, anchor: [], top: 1 }), checkDefaults(), 'what it does not know is the usual value');
  const put = (p, v) => { const c = structuredClone(full), [a, b] = p.split('.'); if (b) c[a][b] = v; else c[a] = v; return c; };
  for (const [k, lo, hi] of CHECK_FIELDS) { for (const v of [lo - 1, hi * 10 + 1, 'x', {}, true, 1e999]) eq(cleanCheck(put(k, v)), undefined, `${k} ${v}: no check on a number nobody gave`); const c = cleanCheck(put(k, String(hi))); ok(c && JSON.stringify(c).includes(String(hi)), k + ': its largest is taken'); }
  eq(Object.getPrototypeOf(cleanCheck(JSON.parse('{"__proto__":{"q":1},"wind":{"__proto__":{"v":1}}}'))), Object.prototype, 'no trick with the prototype'); eq(cleanCheck(cleanCheck(full)), cleanCheck(full), 'cleaned twice it is the same');
  const f = JSON.parse(m.toJSON()); f.stairs[0].check.q = 1e9; const q = new Md.Model(); q.load(JSON.stringify(f)); eq([q.state.stairs.length, q.state.stairs[0].check], [1, undefined], 'a file with a wrong number: the stair opens, not checked');
}
{ // copied, mirrored, shared, compared, merged
  const clip = Cl.copyClip(m.state, [{ kind: 'stair', id }]).clip; m.change('p', (tx) => Cl.pasteInto(tx, clip, [0, 20000, 0])); eq(m.state.stairs[1].check, m.stair(id).check, 'copied with it'); eq(clean2({ ...m.stair(id), ...mirror2(m.stair(id)) }).stair.check, m.stair(id).check, 'mirrored: the same loads'); ok(typeof Tr.transformRefs === 'function', 'moved by the same tool as every stair');
  const a = start(), b = start(), la = Live.createLive(() => a), lb = Live.createLive(() => b), wire = []; la.bind({ c: 1, on() {}, localChange: (s) => wire.push(s), undoStack: [], redoStack: [], pending: [], canUndo: () => false, canRedo: () => false });
  const send = (f) => { let r; a.change('c', (tx) => { r = f(tx); }); const { ops } = wire.pop(); eq(lb.validate(ops), null, 'let through'); lb.apply(ops, 'remote'); return r; }; const s = send((tx) => tx.addStair({ ...defaults2(), storeys: [{ rise: 3400 }] })); send((tx) => tx.updateStair(s, { check: full })); eq(b.stair(s), a.stair(s), 'the other person has it');
  const s0 = start(); let t1, t2; s0.change('s', (tx) => { t1 = tx.addStair({ ...defaults2(), storeys: [{ rise: 3400 }] }); t2 = tx.addStair({ ...defaults2(), storeys: [{ rise: 3400 }], y: 9000 }); }); const x = new Md.Model(), y = new Md.Model(); x.load(s0.toJSON()); y.load(s0.toJSON()); x.change('x', (tx) => tx.updateStair(t1, { check: full })); y.change('y', (tx) => tx.updateStair(t2, { check: checkDefaults('home') }));
  ok(Di.compareModels(look(s0), look(x)).rows.length > 0, 'compared: the change is told'); const g = Me.merge3(s0.state, x.state, y.state); eq([g.asks.length, g.state.stairs[0].check.method, g.state.stairs[1].check.use], [0, 'ASD', 'home'], 'merged: what both said');
}

console.log('the concrete round the anchors');
{
  const { cleanSites } = await load('steelstair/anchor-rec.js'), { defaultJoints } = await load('steelstair/stair-joint-rec.js'), { railDefaults } = await load('steelstair/rail-rec.js'), { propose } = await load('stair-check/propose.js'), Rp = await load('stair-check/report.js');
  eq(cleanSites({ floor: { ha: 250, ex: 200, ey: -1, edges: { xp: 3 }, shear: 'rods' }, wall: 3, roof: {}, __x: 1 }), { floor: { ha: 250, ex: 200 } }, 'only what a place can have'); eq([cleanSites([]), cleanSites({}), cleanCheck({ anc: 'x' }).anc], [null, null, undefined], 'or nothing');
  const site = { ha: 250, ex: 300, ey: 150 }, make = (o, j = {}, c = {}) => { const rec = clean2({ ...defaults2(), storeys: [{ rise: 3400 }], joints: { ...defaultJoints(), head: 'conc', ...j }, check: { ...checkDefaults(), ...c }, ...o }).stair; return { rec, res: checkStair(rec, build2(rec, { profileOf }), { profileOf }) }; }, row = (r, id, st) => r.res.rows.filter((q) => q.id === id && (!st || q.status === st)), H = { ...defaults2().hold };
  const none = make({ hold: { ...H, kind: 'posts' } }), all = { floor: site, wall: { ...site, ey: 100 }, over: site, rail: { ...site, ey: 75 } }; ok(none.res.rows.some((q) => q.why === 'breakout') && !none.res.anchors && none.res.confirm.includes('breakout'), 'not given: not checked, and it is said');
  const posts = make({ hold: { ...H, kind: 'posts' } }, {}, { anc: all }); ok(!posts.res.rows.some((q) => q.why === 'breakout') && row(posts, 'aciBreakV', 'ok').length && row(posts, 'aciPry').length && posts.res.anchors.floor.rods.length >= 2 && !posts.res.confirm.includes('breakout') && posts.res.confirm.includes('anc'), 'feet and posts: checked');
  const some = make({ hold: { ...H, kind: 'posts' } }, {}, { anc: { floor: site } }); ok(some.res.rows.some((q) => q.why === 'breakout') && row(some, 'aciBreakV').length, 'the place that was not given is still not checked');
  const walls = make({ hold: { ...H, kind: 'brackets' } }, {}, { anc: all }), near = make({ hold: { ...H, kind: 'brackets' } }, {}, { anc: { ...all, wall: { ...site, ey: 500 } } }); ok(row(walls, 'aciBreakN').length && walls.res.rows.some((q) => q.place === 'wallPlate' && q.id === 'bend' && q.status !== 'not-checked') && walls.res.anchors.wall, 'wall plates: the concrete and the plate'); ok(row(near, 'aciBreakV')[0].ratio < row(walls, 'aciBreakV')[0].ratio, 'nearer the edge it holds less');
  ok(make({ hold: { ...H, kind: 'hangers' } }, { hang: 'conc' }, { anc: all }).res.anchors.over, 'plates that hang from a slab'); ok(make({ hold: { ...H, kind: 'posts' } }, {}, { anc: all, method: 'ASD' }).res.rows.some((q) => q.why === 'aci-asd'), 'ASD: not checked, and why');
  const rail = make({ rail: { ...railDefaults(), hole: 'guard' }, opening: { a: -295, c: -640, l: 3860, w: 2640, slab: 150, edge: 13, shaft: false }, storeys: [{ rise: 3000 }, { rise: 3000 }] }, {}, { anc: all }); ok(rail.res.anchors?.rail && row(rail, 'aciBreakN').some((q) => q.family === 'guards'), 'base plates of a railing: ' + Object.keys(rail.res.anchors || {}));
  const weak = make({ hold: { ...H, kind: 'brackets' } }, { embed: 60, anchor: 12 }, { anc: { ...all, wall: { ha: 600, ex: 600, ey: 600 } }, addLand: 9 }), P = await propose(weak.rec, { profileOf, build: (r) => build2(r, { profileOf }), names: () => [] }); ok(P.changes.some((c) => c.path === 'joints.embed' && c.to > 60), 'deeper anchors are proposed: ' + JSON.stringify(P.changes.map((c) => [c.path, c.from, c.to])));
  for (const l of ['en', 'es-MX', 'es-ES']) { I18n.init({ strings: words(l) }); for (const r of [posts, walls, rail]) for (const set of ['si', 'us']) { const T = JSON.stringify(Rp.stairTables({ rec: r.rec, res: r.res, t: I18n.t, set, date: '2026-01-02', name: 'S' })); ok(!/(stair\.chk|aisc|anc)\.[\w-]+[.\w-]*"|NaN|undefined|Infinity|\{\w+\}/.test(T), l + ' ' + set + ': every word of the anchors', (/.{30}((stair\.chk|aisc|anc)\.[\w-]+[.\w-]*"|NaN|undefined|Infinity|\{\w+\})/.exec(T) || [''])[0]); } } I18n.init({ strings: words('en') });
  const mm = start(); let k; mm.change('s', (tx) => { k = tx.addStair({ ...defaults2(), storeys: [{ rise: 3400 }] }); }); const v0 = JSON.parse(mm.toJSON()).version; mm.change('c', (tx) => tx.updateStair(k, { check: { ...checkDefaults(), anc: { floor: site } } })); eq([v0 < 16, JSON.parse(mm.toJSON()).version, mm.stair(k).check.anc], [true, 16, { floor: { ha: 250, ex: 300, ey: 150 } }], 'a file of version 16 only with it'); const again = new Md.Model(); again.load(mm.toJSON()); eq(again.stair(k).check.anc, mm.stair(k).check.anc, 'and read again');
}

console.log('the report');
{
  const shapes = [{}, { sides: 1, stringer: 'HSS12x6x3/8', tread: { ...defaults2().tread, kind: 'plate', t: 10 } }, { hold: { ...defaults2().hold, kind: 'hangers' } }, { hold: { ...defaults2().hold, kind: 'brackets' } }, { hold: { ...defaults2().hold, kind: 'posts', brace: 'all' } }, { tread: { ...defaults2().tread, kind: 'pan' } }, { storeys: [{ rise: 3000 }, { rise: 3000 }], floors: true }], got = shapes.map((o) => { const rec = clean2({ ...defaults2(), ...o }).stair, set = o.sides ? full : checkDefaults(); return { rec: { ...rec, check: set }, res: checkStair(rec, build2(rec, { profileOf }), { profileOf, set }) }; });
  const en = words('en'), keys = Object.keys(en).filter((k) => k.startsWith('stair.chk.')); ok(keys.length > 200, 'its texts are there', keys.length); const holes = (s) => (String(s).match(/\{\w+\}/g) || []).sort().join();
  for (const l of ['en', 'es-MX', 'es-ES']) {
    const w = words(l); eq(keys.filter((k) => !w[k]), [], l + ': no text is missing'); eq(keys.filter((k) => holes(w[k]) !== holes(en[k])), [], l + ': the same places to fill'); I18n.init({ strings: w });
    for (const { rec, res } of got) { ok(res.ok, 'worked out'); for (const set of ['si', 'us']) { const o = { rec, res, t: I18n.t, set, date: '2026-01-02', name: 'ST1' }, T = Rp.stairTables(o), all = JSON.stringify(T); ok(!/stair\.chk\.|aisc\.\w+\.|NaN|undefined|Infinity|\{\w+\}/.test(all), l + ' ' + set + ': every word and number', (all.match(/.{40}(stair\.chk\.|aisc\.\w+\.|NaN|undefined|Infinity|\{\w+\}).{40}/) || [])[0]); const pdf = Rp.stairPdf(o); ok(pdf.bytes.length > 5000 && String.fromCharCode(...pdf.bytes.slice(0, 5)) === '%PDF-', l + ': a PDF'); eq(pdf.missing, 0, l + ': every letter is in its font'); }
      const csv = Rp.stairCsv({ rec, res, t: I18n.t, set: 'si', date: '', name: '=1+1' }); ok(!/(^|\n)"?[=@]/.test(csv), 'no cell starts a formula'); ok(csv.includes(I18n.t('aisc.aid')), 'the CSV says what it is'); }
    const t = I18n.t, v = Rp.verdict(got[5].res, t); ok(v !== t('stair.chk.v.ok') && String(v).length > 20, l + ': what is open is in the answer', v);
  }
}
{ // the table writer it shares: without a sketch, byte for byte what it wrote before
  const T = [{ title: 'Made-up', head: ['Item', 'Value'], rows: Array.from({ length: 70 }, (_, i) => ['row ' + i, String(i * 1.5)]), numeric: [1] }], r = reportPdf(T, { title: 'Report', sub: 'x', paper: 'a4', page: (n, a) => n + '/' + a, continued: '(more)' }); eq(createHash('sha256').update(r.bytes).digest('hex').slice(0, 16), '3d35e103608b84b7', 'a report without a sketch is the same file');
}
console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
