#!/usr/bin/env node
/* SPDX-License-Identifier: Apache-2.0 */
/**
 * test-detailcraft-group6-together.mjs — rolled members, what was built apart, together: one made-up model with an arch, a curved beam in plan, one turned 45 degrees, an S in one piece, a piece with
 * straight ends, a tube and a channel in a helix and an arc given by its rise, with connections, base plates, a welded plate, holes, copes and purlins on them. The same length, radius and weight told by
 * the lists, the sheets, the NC file, IFC, USD, KISS and the analysis; clash, frame and strength; saved, opened, undone, mirrored, issued, shared, compared, merged, and a copy for 0.10. DOM-free.
 *   node bin/test-detailcraft-group6-together.mjs [--save file]
 */
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), APP = path.join(ROOT, 'public_html/assets/apps/detailcraft/dev'), load = (f) => import(pathToFileURL(path.join(APP, f)).href), words = (l) => JSON.parse(fs.readFileSync(path.join(APP, 'lang/' + l + '.json'), 'utf8'));
const I18n = await load('i18n.js'), speak = (l) => I18n.init({ strings: { ...words('en'), ...(l === 'en' ? {} : words(l)) } }); speak('en');
const Md = await load('model.js'), { build } = await load('build.js'), Mk = await load('marks.js'), R = await load('mark-rules.js'), Sp = await load('curve-shape.js'), F = await load('curve-form.js'), Rd = await load('roll-data.js'), Cn = await load('connections.js'), Pu = await load('purlin.js'), G = await load('geom.js'), Hw = await load('hand-welds.js'), { rolledPoint } = await load('curve.js'), Tr = await load('transform.js');
const D = await load('drawings.js'), Sh = await load('shop.js'), Iss = await load('issues.js'), Rp = await load('report.js'), Nc = await load('nc1.js'), Ru = await load('clash-rules.js'), { runNow } = await load('clash-run.js'), It = await load('clash-items.js'), A = await load('analysis.js'), FF = await load('curve-check/from-frame.js'), Set_ = await load('curve-check/settings.js');
const { writeIfc } = await load('ifc.js'), { importIfc } = await load('ifc-import.js'), W = await load('ifc/api.js'), { steelUsd } = await load('usd-detailcraft.js'), { kissFile } = await load('kiss.js'), { outItems } = await load('xch-out.js'), { writeStep } = await load('step-write.js'), Live = await load('live.js'), Di = await load('cmp-diff.js'), Me = await load('cmp-merge.js'), { olderModel } = await load('older-copy.js');

let pass = 0, fail = 0; const ok = (c, m, extra = '') => { if (c) pass++; else { fail++; console.log('  FAIL ' + m + (extra !== '' ? ' — ' + extra : '')); } }, shape = (v) => JSON.stringify(v) ?? 'undefined', eq = (a, b, m) => ok(shape(a) === shape(b), m, shape(a).slice(0, 500) + ' vs ' + shape(b).slice(0, 300)), near = (a, b, tol, m) => ok(Math.abs(a - b) <= tol, m, a + ' / ' + b);
const RAD = Math.PI / 180, runs = (...r) => ({ kind: 'runs', runs: r }), bend = (R_, a, axis = 'weak', side = 1) => ({ R: R_, a, axis, side }), helix = (R_, turn, H, axis = 'weak', side = 1) => ({ kind: 'helix', R: R_, turn, H, axis, side });
const look = (m) => { const built = build(m.state), o = R.markOpts(m.state), marks = Mk.markParts(built, o); marks.footingMark = Mk.markFootings(m.state.footings, o); return { state: m.state, built, marks }; };

/** The model, step by step as a person makes it: the pieces, the columns at their ends, what is found to join, what comes in along them. */
function made() {
  const m = new Md.Model(Md.starterState('Made-up canopy')), id = {}, at = (k, s) => { const L = Sp.lineOfMember(m.member(id[k])); return L.at(L.dev * s); };
  m.change('pieces', (tx) => {
    const put = (profile, c, p, X = [1, 0, 0], V = [0, 0, 1]) => tx.addMember({ type: 'beam', profile, material: /^HSS/.test(profile) ? 'A500 Gr. B/C' : 'A992', position: 'middle', ...(c.kind === 'helix' ? F.helixAt(c, p, X) : Sp.placeAt(c, p, X, V)), curve: c }), a = 15 * RAD;
    id.arch = put('W12x40', runs(bend(12000, 30, 'strong')), [0, 0, 4000], [Math.cos(a), 0, Math.sin(a)], [-Math.sin(a), 0, Math.cos(a)]);
    id.ends = put('W16x26', runs({ L: 900 }, bend(9000, 40), { L: 900 }), [0, 6000, 4000]); id.level = put('W12x26', runs(bend(8000, 45)), [0, 14000, 4000]);
    id.turned = put('W12x26', runs(bend(8000, 45)), [14000, 0, 4000], [1, 0, 0], [0, -Math.SQRT1_2, Math.SQRT1_2]); id.s = put('HSS6x6x3/8', runs({ L: 1000 }, bend(3000, 60), bend(3000, 60, 'weak', -1), { L: 500 }), [14000, 8000, 4000]);
    id.tube = put('HSS4.000x0.250', helix(1500, 270, 3200), [26000, 0, 0]); id.chan = put('C12x20.7', helix(1500, 180, 2600, 'weak', -1), [26000, 8000, 0]);
    id.old = tx.addMember({ type: 'beam', profile: 'W12x26', material: 'A992', position: 'middle', start: [14000, 14000, 4000], end: [20000, 14000, 4000], curve: { rise: 400, axis: 'strong' } });
    tx.addHole(id.turned, { face: 'web', x: 2000, y: 40, d: 22 }); tx.addHole(id.s, { face: 'web', x: 2500, y: 0, d: 18 }); tx.addHole(id.chan, { face: 'web', x: 1800, y: -30, d: 18 }); tx.addHole(id.old, { face: 'web', x: 1500, y: 0, d: 22 });
    tx.addCut(id.turned, { kind: 'cope', end: 'end', side: 'top', length: 150, depth: 40 });
  });
  m.change('columns', (tx) => { for (const k of ['arch', 'ends', 'level']) for (const e of ['start', 'end']) { const q = Sp.seenAt(m.member(id[k]), e), d = G.sub(q.end, q.start), p = m.member(id[k])[e]; id['c' + k + e] = tx.addMember({ type: 'column', profile: 'W10x49', material: 'A992', start: [p[0], p[1], 0], end: [p[0], p[1], 5000], rotation: Math.round(Math.atan2(d[1], d[0]) / RAD * 1e4) / 1e4 }); } });
  const found = Cn.findBeamEnds(m.state);
  m.change('joints', (tx) => { for (const j of found) tx.addConnection({ type: j.beam === id.level ? 'sheartab' : 'endplate', beam: j.beam, end: j.end, column: j.column }); for (const k of Object.keys(id)) if (k[0] === 'c' && k !== 'chan') tx.addConnection({ type: 'baseplate', column: id[k], params: {} }); });
  m.change('what comes in', (tx) => {
    [0.3, 0.7].forEach((s, i) => { const q = at('level', s), b = tx.addMember({ type: 'beam', profile: 'W10x22', material: 'A992', position: 'middle', start: q.p, end: q.p.map((v, j) => v - q.u[j] * 2500) }); id['in' + i] = b; tx.addConnection({ type: 'sheartab', beam: b, end: 'start', column: id.level }); });
    const up = (12 * 25.4 + 8 * 25.4) / 2; id.purlins = [0.2, 0.5, 0.8].map((s) => { const q = at('arch', s), o = q.p.map((v, j) => v + q.v[j] * (up - 0.75)); return tx.addMember({ type: 'beam', profile: 'C8x11.5', material: 'A36', position: 'middle', start: o.map((v, j) => v - q.u[j] * 1500), end: o.map((v, j) => v + q.u[j] * 1500) }); });
    const q = at('ends', 0.5), o = q.p.map((v, j) => v - q.u[j] * 3.175), e = o.map((v, j) => v - q.u[j] * 60); id.fin = tx.addMember({ type: 'plate', profile: 'PL10x200', material: 'A36', position: 'middle', start: o, end: e, rotation: Math.round(Sp.rotationTo(o, e, q.x) * 1e4) / 1e4 });
  });
  return { m, id, found };
}
const { m, id, found } = made(), CURVED = ['arch', 'ends', 'level', 'turned', 's', 'tube', 'chan', 'old'];

console.log('found, joined, welded');
eq(found.map((j) => j.end), Array(3).fill(['start', 'end']).flat(), 'both ends of the three beams are found at their columns');
{ // purlins on an arch: each one square to the slope where it lies
  const t = Pu.turnedCrossings(m.state, id.purlins); eq(t.map((q) => [q.support, q.rot]), [[id.arch, -9], [id.arch, 9]], 'the two on the slopes are told the Rotation that is missing'); m.change('turn', (tx) => { for (const q of t) tx.updateMember(q.purlin, { rotation: q.rot }); });
  const free = Pu.freeCrossings(m.state, id.purlins); eq(free.map((q) => [q.support, Math.abs(q.gap) < 1]), Array(3).fill([id.arch, true]), 'the three are found on the arch'); m.change('cleats', (tx) => { for (const { purlin, support } of free) tx.addConnection({ type: 'purlin', purlin, support }); }); eq(Pu.freeCrossings(m.state, id.purlins).length, 0, 'once');
  const M = look(m), arch = M.built.byId.get(id.arch), cleats = M.built.parts.filter((p) => p.conn && m.state.connections.find((c) => c.id === p.conn)?.type === 'purlin'); eq(cleats.length, 3, 'three cleats');
  for (const p of cleats) { const f = Rd.spotOn(arch, p.start); near(Math.abs(f.v ?? f.off ?? NaN), arch.profile.depth / 2, 0.5, 'its foot is on the top of the arch ' + shape(f)); }
}
{ const { built } = look(m), a = built.byId.get(id.ends), f = built.byId.get(id.fin), s = Hw.seams(a, f, {}); ok(s.length > 0, 'the plate touches the curved web'); if (s.length) m.change('weld', (tx) => { tx.setAttach([id.fin], id.ends, 0); tx.addWeld({ on: [a.id, f.id], at: s[0].at, type: 'fillet', size: 6, sides: 'both' }); }); }
const M = look(m), text = (() => { const q = new Md.Model(); q.load(m.toJSON()); return q.toJSON(); })(), P = Object.fromEntries(CURVED.map((k) => [k, M.built.byId.get(id[k])]));
if (process.argv[2] === '--save') fs.writeFileSync(process.argv[3], text);
eq(M.built.problems.map((p) => p.text).filter((q) => !/curves \d mm away|less than the bolt's diameter|^The tab .* is deeper than/.test(q)), [], 'no other problem than the ones to look at');
eq(JSON.parse(text).version, 14, 'the newest file');

console.log('the same length, radius and weight everywhere');
const info = { date: '2026-01-01', paper: 'A3' }, setOf = (q, L = look(q), more = {}) => { const i = { ...info, state: q.state, issues: q.state.issues, ...more }; return [...D.drawingSet(q.state, L.built, L.marks, i).sheets, ...Sh.shopSet(L.built, L.marks, { ...i, model: 'Made-up canopy' }).sheets]; };
const sheets = setOf(m, M), said = (s) => s.items.filter((i) => i.k === 'text').map((i) => i.s).join('\n'), ifc = String(writeIfc(m.state, M.built, M.marks, null, { now: new Date('2026-01-01T00:00:00Z') }));
const settings = (more = {}) => A.cleanAnalysis({ ...A.ANALYSIS_DEFAULTS((k) => k), ...more }), frame = A.frameOf(m.state, settings()), kiss = kissFile(m.state, M.built, M.marks, { date: new Date('2026-01-01T00:00:00Z') }).text, rep = Rp.phaseReport(m.state, M.built, M.marks, null);
void rep;
for (const k of CURVED) {
  const p = P[k], L = Sp.lineOfMember(m.member(id[k])), cut = Rp.cutLength(p), d = Rd.rollFigures(p), mark = M.marks.partMark.get(p.id), mine = sheets.filter((s) => s.id.startsWith('shop:' + mark)), T = mine.map(said).join('\n');
  near(d.dev, cut, 0.01, k + ': the drawing\'s figures and the cut list have one length'); near(p.weight, p.profile.mass * cut / 1000, 1e-6, k + ': weighed by it'); if (!['arch', 'ends', 'level'].includes(k)) near(cut, L.dev, 0.01, k + ': the length of its line (nothing is cut back)'); else ok(cut < L.dev && cut > L.dev - 300, k + ': cut back at its columns', cut + ' of ' + L.dev);
  ok(mine.length && T.includes(String(Math.round(cut))), k + ': the length on its sheet', mark);
  const own = m.member(id[k]).curve, radii = own.kind === 'helix' ? [own.R] : own.kind ? own.runs.filter((r) => r.R).map((r) => r.R) : [Rd.rollFigures(p).runs[0].R]; for (const r of radii) ok(T.includes(String(Math.round(r))), k + ': the radius on its sheet: ' + r);
  ok(mine.some((s) => (s.marks || []).some((q) => q.view === 'rolled') || /:r1$/.test(s.id)), k + ': the piece as rolled is drawn');
  const line = kiss.split('\n').find((l) => l.startsWith('D,') && l.includes(',' + cut.toFixed(2) + ',')); ok(line && /rolled/.test(line), k + ': the length in KISS, and that it is rolled');
  let nc = null, why = null; try { why = Nc.ncRefusal(p); if (!why) nc = Nc.writeNc1(p, { order: 'X', drawing: '1', phase: '1', mark, qty: 1 }); } catch (e) { why = e.message; } const body = typeof nc === 'string' ? nc : nc?.text ?? nc?.data ?? ''; ok(why || new RegExp('^ +' + cut.toFixed(2).replace('.', '\\.') + '(,|\\s|$)', 'm').test(body), k + ': the length in the NC file', why || body.split('\n').slice(0, 14).join('|'));
  near(frame.bent.get(id[k])?.W.dev, L.dev, 1e-6, k + ': the analysis follows its line'); ok(ifc.includes(`'DevelopedLength'`), 'IFC has the developed length');
}
const props = (k) => { const x = ifc.split('\n'), i = x.findIndex((l) => l.includes(`'DevelopedLength'`) && l.includes(Rp.cutLength(P[k]).toFixed(1).slice(0, -2))); return i >= 0; }; for (const k of CURVED) ok(props(k), k + ': its developed length in IFC');
ok(!sheets.some((s) => /undefined|NaN|\[object/.test(said(s))), 'no bad word on a sheet', sheets.filter((s) => /undefined|NaN|\[object/.test(said(s))).map((s) => s.id).join());
eq(sheets.filter((s) => s.items.some((i) => (i.k === 'text' ? [[i.x, i.y]] : i.k === 'path' ? i.pts : i.c ? [i.c] : []).some((p) => !(p[0] > -1 && p[1] > -1 && p[0] < (s.w || 420) + 1 && p[1] < (s.h || 297) + 1)))).map((s) => s.id), [], 'all of it on the paper');
{ const plans = sheets.filter((s) => !/^(shop|assembly):/.test(s.id)).map(said).join('\n'); for (const r of ['8000', '9000', '3000']) ok(new RegExp('R ?' + r).test(plans), 'the plans say the radius ' + r); }

console.log('clash');
{ const r = runNow({ ...M, rules: Ru.rulesOf(m.state) }), bad = r.items.filter((x) => ['steel-steel', 'bolts-steel', 'twice-steel', 'twice-bolts'].includes(x.rule)); eq(bad.map((x) => [x.rule, x.a.part, x.b.part, x.d]), [], 'none of the pieces and their joints runs into another');
  const q = new Md.Model(); q.load(text); const L = Sp.lineOfMember(q.member(id.s)), a = L.at(L.dev / 2), mid = L.F.o ? q.member(id.s) : null; void mid; q.change('post', (tx) => tx.addMember({ type: 'column', profile: 'HSS4x4x1/4', start: [a.p[0], a.p[1], 3000], end: [a.p[0], a.p[1], 5000] })); ok(runNow({ ...look(q), rules: Ru.rulesOf(q.state) }).items.some((x) => x.rule === 'steel-steel'), 'a post through the S is one'); }

console.log('files');
{
  const api = new W.IfcAPI(); await api.Init(); await load('rmod-bool.js').then((x) => x.ready?.()); const r = await importIfc(W, api, new TextEncoder().encode(ifc)), s = r.state, B = build(s);
  for (const k of CURVED.filter((q) => q !== 'old')) { const w = m.member(id[k]), q = s.members.filter((x) => x.profile === w.profile && x.curve?.kind === w.curve.kind).find((x) => Math.abs(Rp.cutLength(B.byId.get(x.id)) - Rp.cutLength(P[k])) < 0.1); ok(q, k + ': comes back from IFC, as long as it went'); if (q) { near(B.byId.get(q.id).weight, P[k].weight, 0.01, k + ': as heavy'); const at = [0.1, 0.5, 0.9].map((f) => rolledPoint(P[k], P[k].length * f, 0, 0)), is = B.byId.get(q.id), there = [0.1, 0.5, 0.9].map((f) => rolledPoint(is, is.length * f, 0, 0)); ok(at.every((v, i) => G.len(G.sub(v, there[i])) < 0.2), k + ': where it was', shape([at[1], there[1]])); eq(is.holes.length, P[k].holes.length, k + ': its holes'); } }
  eq(r.report.notConverted || [], [], 'nothing of it left out'); const o = s.members.filter((x) => x.curve && !CURVED.some((k) => k !== 'old' && m.member(id[k]).profile === x.profile)); void o;
  ok(s.members.some((x) => x.curve && !x.curve.kind && Math.abs(x.curve.rise - 400) < 0.01), 'the arc by its rise is one again');
  const usd = steelUsd(M.built, M.marks, { format: 'usda' }).data; ok((typeof usd === 'string' ? usd : new TextDecoder().decode(usd)).length > 1e5, 'USD'); const st = writeStep(M.built, M.marks, { name: 'x' }); eq(st.report.failed, [], 'every piece is a closed solid in STEP');
  const out = outItems(M.built, M.marks); eq(out.left.rolled.length, CURVED.length, 'SDNF and CIS/2 leave them out and say how many');
}

console.log('analysis and strength');
{
  const base = Object.keys(id).filter((k) => k[0] === 'c' && k !== 'chan'); void base; const q = new Md.Model(); q.load(text);
  const held = (x, e) => ({ at: x[e], fix: Array(6).fill(true) }), ends = [...['turned', 's', 'tube', 'chan', 'old'].flatMap((k) => ['start', 'end'].map((e) => held(q.member(id[k]), e))), ...id.purlins.flatMap((p) => ['start', 'end'].map((e) => held(q.member(p), e))), held(q.member(id.in0), 'end'), held(q.member(id.in1), 'end')]; const set = (curved) => settings({ supports: ends, cases: [{ id: 'D', name: 'D', kind: 'dead', selfWeight: 1, loads: [{ type: 'udl', member: id.arch, dir: 'Z', w: -5 }] }], combos: [{ id: 'S', name: '1.4D', factors: [{ case: 'D', f: 1.4 }], limit: 'strength', clause: 'ASCE 7-22 2.3.1' }], ...(curved ? { curved } : {}) });
  const go = (c) => { q.change('a', (tx) => { tx.s.analysis = set(c); }); const r = A.analyse(q.state, q.state.analysis); return { r, k: r.sol.ok === false ? null : FF.checkRolled(q.state, r.frame, r.sol) }; };
  const one = go(null); ok(one.r.sol.ok !== false, 'the whole model is solved', shape(one.r.sol.error)); if (one.k) {
    eq(one.k.members.map((x) => x.id).sort(), CURVED.map((k) => id[k]).sort(), 'every rolled member is looked at'); ok(one.k.members.every((x) => x.res.summary.status !== 'ok'), 'and none reads as checked while something is not said');
    const L = Sp.lineOfMember(q.member(id.arch)).dev, two = go(Set_.setHeld({ full: true }, id.arch, { start: true, end: true, at: [0.2, 0.5, 0.8].map((f) => f * L), feet: 'pinned' }, L)); const a = two.k.members.find((x) => x.id === id.arch).res; ok(a.rows.some((x) => x.id === 'archOut' && x.status !== 'not-checked'), 'the arch held by its purlins is checked', shape(a.rows.filter((x) => x.status === 'not-checked').map((x) => [x.id, x.why])));
    // a copy for 0.10 and what is not in it
    const s = new Md.Model(); s.load(q.toJSON()); eq(JSON.parse(q.toJSON()).version, 14, 'kept in the file'); eq(shape(s.state.analysis.curved), shape(q.state.analysis.curved), 'and read back');
    s.change('straight', (tx) => tx.removeMembers(CURVED.filter((k) => k !== 'old').map((k) => id[k]))); const o = olderModel(s, look(s)); ok(!o.why && !o.model.state.analysis?.curved && o.curved === true, 'a copy without them can go to 0.10, and says what stayed behind', shape([o.why, o.curved]));
  }
}
ok(/several runs or to a helix/.test(olderModel(m, M).why || ''), 'the model itself cannot, and says why');

console.log('saved, undone, mirrored');
{
  const q = new Md.Model(), told = q.load(text); eq([told.warnings, q.toJSON() === text], [[], true], 'saved and opened: the same file'); const s2 = setOf(q); eq(s2.map((s) => [s.id, s.hash]), sheets.map((s) => [s.id, s.hash]), 'and the same sheets');
  const was = shape(q.state.members); q.change('m', (tx) => Tr.transformRefs(tx, tx.s, [...q.state.members.map((x) => ({ kind: 'member', id: x.id }))], Tr.mirrorXf([0, -5000], [1000, -5000]))); const L = look(q); eq(L.built.problems.length, M.built.problems.length, 'mirrored whole: no new problem'); for (const k of CURVED) near(Rp.cutLength(L.built.byId.get(id[k])), Rp.cutLength(P[k]), 0.01, k + ': as long, mirrored');
  { const hit = runNow({ ...L, rules: Ru.rulesOf(q.state) }).items.filter((x) => x.rule === 'steel-steel' || x.rule === 'bolts-steel'); ok(hit.every((x) => [x.a.part, x.b.part].includes(id.level) && Math.abs(x.d) < 5), 'nor clash, but the curved web that leans on its two flat tabs, which the problems list tells', shape(hit.map((x) => [x.a.part, x.b.part, x.d]))); } q.undo(); eq(shape(q.state.members), was, 'undone');
  const c = new Md.Model(); c.load(text); let nid; c.change('c', (tx) => { const { id: _, ...rest } = structuredClone(c.member(id.chan)); nid = tx.addMember({ ...rest, start: rest.start.map((v, i) => v + (i === 0 ? 9000 : 0)), end: rest.end.map((v, i) => v + (i === 0 ? 9000 : 0)) }); }); c.change('m', (tx) => Tr.transformRefs(tx, tx.s, [{ kind: 'member', id: nid }], Tr.mirrorXf([34000, 0], [34000, 1000]))); const K = look(c); ok(K.marks.partMark.get(nid) !== K.marks.partMark.get(id.chan), 'a helical channel and its mirror image have two marks');
}

console.log('issued, shared, compared, merged');
{
  const q = new Md.Model(); q.load(text); const now = () => setOf(q), all = now(); q.change('i', (tx) => tx.addIssues(Iss.planIssue(all, q.state.issues, all.map((s) => s.id), { date: '2026-01-02', note: 'For fabrication' }))); const S0 = Iss.sheetStatus(now(), q.state.issues); eq([...S0].filter(([, s]) => !s.issued || s.changed).slice(0, 3), [], 'all issued');
  const c2 = runs(bend(7000, 45 * 8 / 7)), at0 = q.member(id.turned); q.change('r', (tx) => tx.updateMember(id.turned, { curve: c2, ...Sp.placeAt(c2, at0.start, [1, 0, 0], [0, -Math.SQRT1_2, Math.SQRT1_2]) })); const S = Iss.sheetStatus(now(), q.state.issues), chg = [...S].filter(([, s]) => s.changed).map(([s]) => s); ok(chg.some((s) => s.startsWith('shop:' + M.marks.partMark.get(id.turned))) && !chg.some((s) => s.startsWith('shop:' + M.marks.partMark.get(id.s))), 'another radius: its sheets show as changed, not those of the others', shape(chg));
  const a = new Md.Model(), b = new Md.Model(); a.load(text); b.load(text); const la = Live.createLive(() => a), lb = Live.createLive(() => b), wire = []; la.bind({ c: 1, on() {}, localChange: (s) => wire.push(s), undoStack: [], redoStack: [], pending: [], canUndo: () => false, canRedo: () => false });
  const send = (f) => { a.change('c', f); const { ops } = wire.pop(); eq(lb.validate(ops), null, 'let through'); lb.apply(ops, 'remote'); }; send((tx) => tx.updateMember(id.turned, { curve: c2, ...Sp.placeAt(c2, at0.start, [1, 0, 0], [0, -Math.SQRT1_2, Math.SQRT1_2]) })); send((tx) => { tx.s.analysis = settings({ curved: { method: 'ASD' } }); }); eq([shape(b.member(id.turned)), shape(b.state.analysis?.curved)], [shape(a.member(id.turned)), shape({ method: 'ASD' })], 'the other person has the new radius and the method');
  const start = new Md.Model(), x = new Md.Model(), y = new Md.Model(); for (const z of [start, x, y]) z.load(text); x.change('x', (tx) => tx.updateMember(id.turned, { curve: c2, ...Sp.placeAt(c2, at0.start, [1, 0, 0], [0, -Math.SQRT1_2, Math.SQRT1_2]) })); y.change('y', (tx) => tx.updateMember(id.tube, { material: 'A53 Gr. B' })); y.change('y', (tx) => tx.addHole(id.s, { face: 'web', x: 4000, y: 0, d: 18 }));
  const C = Di.compareModels(look(start), look(x)), row = C.rows.find((r) => (r.id || r.was) === id.turned); ok(row && /curve/.test(shape(row)), 'compared: the new radius is told', shape(row).slice(0, 300)); const r = Me.merge3(start.state, x.state, y.state); eq(r.asks.length, 0, 'merged without a question'); const g = (k) => r.state.members.find((z) => z.id === id[k]); eq([g('turned').curve, g('tube').material, g('s').holes.length], [x.member(id.turned).curve, y.member(id.tube).material, 2], 'with what both did'); { const z = new Md.Model(); eq(z.load(JSON.stringify({ ...r.state, version: 14, app: 'detailcraft' })).warnings, [], 'and it opens'); }
}

console.log('in Spanish');
for (const l of ['es-MX', 'es-ES']) { speak(l); const S = setOf(m).map(said).join('\n'); ok(!/undefined|NaN|\[object|curve\.[a-z]|roll\.[a-z]/.test(S), l + ': no bad word'); ok(/[Rr]adio/.test(S) && /[Cc]uerda/.test(S) && /[Ff]lecha/.test(S), l + ': radius, chord and rise'); ok(!/\b(developed length|chord|rise|bender|string)\b/i.test(S), l + ': nothing in English', (S.match(/.{0,40}\b(developed length|chord|rise|bender|string)\b.{0,40}/i) || [''])[0]); }

console.log(`\ndetailcraft group 6 together: ${pass} passed, ${fail} failed`); void It;
process.exit(fail ? 1 : 0);
